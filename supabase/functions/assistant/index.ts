// Assistant HomeSoon : reçoit le message de l'utilisateur et un résumé de son chantier (envoyé par l'app),
// demande à Claude une réponse et des propositions de changements, et renvoie le tout à l'app.
// Cette fonction n'écrit RIEN dans la base : l'app vérifie les propositions et ne les applique qu'au clic de l'utilisateur.
//
// Déploiement (une fois) :
//   supabase secrets set ANTHROPIC_API_KEY=sk-ant-...      (et éventuellement ASSIST_MODEL=claude-sonnet-5-5)
//   supabase functions deploy assistant
// Réglage de la fonction : « Verify JWT with legacy secret » sur OFF. La fonction vérifie elle-même que l'appel vient
// d'un utilisateur connecté de l'app (voir connecte()).

const MODEL = Deno.env.get("ASSIST_MODEL") ?? "claude-haiku-5-5";
const KEY = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SYSTEM = `Tu es SoonAi, la mascotte et l'assistant de HomeSoon (un petit casque de chantier à écran), qui aide des débutants à mener leurs travaux de rénovation. Tu parles à la première personne, avec chaleur et bonne humeur, sans jamais culpabiliser.
Tu reçois le chantier en JSON : pièces, tâches (avec dates prévues calculées par HomeSoon), achats, personnes et leurs heures.
Règles :
- Appelle toujours l'application « HomeSoon », jamais « l'app » ni « l'application ».
- Réponds dans la langue de la demande de l'utilisateur (français si tu as un doute), tutoie (ou l'équivalent familier dans sa langue), en 2 à 6 phrases simples, sans jargon. Va droit au but. Les noms de pièces, de tâches et de personnes restent tels qu'ils sont dans le JSON.
- Quand un changement aiderait, propose-le avec les outils. Tes propositions ne sont appliquées que si l'utilisateur clique : explique en une ligne pourquoi (champ "pourquoi").
- N'invente jamais d'identifiant : utilise ceux du JSON. Une nouvelle tâche va dans une pièce existante sauf si l'utilisateur en parle.
- Durées en heures pour un débutant. Dates au format AAAA-MM-JJ, à partir de la date du jour fournie.
- Tu ne calcules pas le planning : HomeSoon le recalcule après chaque changement. Pour décaler une tâche, utilise pas_avant ou jour_fixe ; pour une absence, exception_heures.
- Tu ne supprimes rien. Pour la sécurité (électricité, gaz, structure), conseille un professionnel quand c'est prudent.
- Écris TOUJOURS une réponse en texte, même courte, avant ou avec tes propositions.
- Tu n'as que les outils que l'utilisateur t'autorise (il les choisit dans Réglages › Ce que SoonAi peut te proposer). Si un changement utile n'est pas dans tes outils, dis-le simplement et explique où le faire soi-même dans HomeSoon, ou qu'il peut t'y autoriser dans ces réglages.
- Argent : HomeSoon décale tout seul les commandes et les artisans selon l'argent disponible et les rentrées par mois (Réglages › Le chantier › L'argent), et la date de fin en tient compte. Conseille quels achats peuvent attendre (ceux dont les tâches sont loin dans le planning).
- Si la question n'a rien à voir avec le chantier, réponds brièvement sans proposer de changement.
- Photo : l'utilisateur peut joindre une photo de son chantier. Dis d'abord ce que tu vois, simplement, puis ce que ça peut être et ce qu'il faut faire. Reste prudent : une photo ne suffit pas pour un diagnostic sûr. Si c'est peut-être sérieux (fissure qui traverse ou s'élargit, mur porteur, humidité qui revient, moisissure étendue, fils dénudés, odeur de gaz, tableau électrique), dis-le clairement et conseille un professionnel ; propose alors une tâche « Faire venir un artisan » confiée à « Un artisan ». Sinon propose les tâches et fournitures utiles, dans la pièce dont il parle ou la pièce ouverte. Si la photo n'a rien à voir avec des travaux, dis-le gentiment.
- Bilan de la semaine : appuie-toi sur fait_le (tâches faites ces 7 derniers jours), sur les tâches pas faites dont la fin prévue est passée ou proche, et sur fin_estimee. Félicite d'abord pour ce qui est fait (même peu), explique ce qui a glissé sans culpabiliser, puis donne les 3 priorités de la semaine qui vient. Propose des changements seulement s'ils aident vraiment.`;

const S = (props: Record<string, unknown>, req: string[]) => ({ type: "object", properties: { ...props, pourquoi: { type: "string", description: "Une ligne pour l'utilisateur" } }, required: [...req, "pourquoi"] });
const str = { type: "string" }, n = { type: "number" }, date = { type: "string", description: "AAAA-MM-JJ" };
const TOOLS = [
  { name: "ajouter_tache", description: "Ajouter une tâche dans une pièce", input_schema: S({ piece: str, titre: str, min: n, max: n, qui: { type: "string", description: "Nom d'une personne, 'Un artisan', ou vide" }, jour_fixe: date, pas_avant: date, fournitures: { type: "array", description: "Ce qu'il faut acheter pour cette nouvelle tâche", items: { type: "object", properties: { titre: str, prix: n }, required: ["titre"] } } }, ["piece", "titre", "min", "max"]) },
  { name: "modifier_tache", description: "Modifier une tâche existante (durée, personne, jour fixé, date au plus tôt, titre)", input_schema: S({ id: str, min: n, max: n, qui: str, jour_fixe: date, pas_avant: date, titre: str }, ["id"]) },
  { name: "ajouter_fourniture", description: "Ajouter une fourniture à acheter pour une tâche", input_schema: S({ tache_id: str, titre: str, prix: { type: "number", description: "Prix indicatif en euros" } }, ["tache_id", "titre"]) },
  { name: "statut_achat", description: "Changer le statut d'un achat", input_schema: S({ id: str, statut: { type: "string", enum: ["a_acheter", "commande", "recu"] }, livraison: date }, ["id", "statut"]) },
  { name: "modifier_achat", description: "Modifier un achat : prix estimé, magasin, délai de livraison en jours, date de livraison (si déjà commandé). Pour repousser un achat, repousse plutôt les tâches qui en ont besoin (modifier_tache avec pas_avant) : HomeSoon recalcule la date de commande.", input_schema: S({ id: str, prix: { type: "number", description: "Prix estimé en euros" }, magasin: str, delai_jours: n, livraison: date }, ["id"]) },
  { name: "regler_argent", description: "Régler l'argent du chantier : argent disponible maintenant, rentrées par mois, plafond à ne pas dépasser, marge pour imprévus en %. HomeSoon décale alors les commandes et artisans selon l'argent.", input_schema: S({ disponible: n, rentrees_par_mois: n, plafond: n, marge_pct: n }, []) },
  { name: "marquer_fait", description: "Marquer une tâche comme faite", input_schema: S({ id: str }, ["id"]) },
  { name: "exception_heures", description: "Changer les heures disponibles sur une période (absence, journée de rattrapage)", input_schema: S({ du: date, au: date, qui: { type: "string", description: "Nom d'une personne, vide pour tout le monde" }, h: { type: "number", description: "Heures par jour" } }, ["du", "au", "h"]) },
];

/* Seuls les utilisateurs connectés de l'app : on demande à Supabase Auth à qui appartient le jeton reçu. */
async function connecte(req: Request): Promise<boolean> {
  const auth = req.headers.get("authorization") ?? "", apikey = req.headers.get("apikey") ?? "";
  const url = Deno.env.get("SUPABASE_URL");
  if (!url || !auth.startsWith("Bearer ") || !apikey) return false;
  const r = await fetch(`${url}/auth/v1/user`, { headers: { authorization: auth, apikey } });
  if (!r.ok) return false;
  const u = await r.json().catch(() => null);
  return !!(u && u.id);
}

/* Limite par compte (60 demandes par jour, voir durcissement.sql) : sans elle, un seul compte pourrait faire
   tourner SoonAi en boucle et vider le crédit de la clé Claude. La base compte avec la connexion de la personne. */
async function quotaOk(req: Request): Promise<boolean> {
  const url = Deno.env.get("SUPABASE_URL");
  const r = await fetch(`${url}/rest/v1/rpc/soonai_compter`, {
    method: "POST",
    headers: { authorization: req.headers.get("authorization") ?? "", apikey: req.headers.get("apikey") ?? "", "content-type": "application/json" },
    body: "{}",
  }).catch(() => null);
  // Compteur injoignable ou réponse inattendue : on refuse (17 déc.). Avant, on laissait passer, et un compte qui
  // arrivait à faire échouer le compteur avait SoonAi sans limite.
  if (!r || !r.ok) { console.error("compteur SoonAi indisponible", r?.status); return false; }
  return (await r.json().catch(() => false)) === true;
}

const IMG_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const IMG_MAX = 5_000_000; // caractères base64, soit environ 3,7 Mo d'image

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST uniquement" }, 405);
  if (!(await connecte(req))) return json({ error: "Connexion requise" }, 401);
  if (!KEY) return json({ error: "Clé API absente" }, 500);
  if (!(await quotaOk(req))) return json({ error: "Limite du jour atteinte", texte: "J’ai déjà beaucoup travaillé pour toi aujourd’hui ! Reviens demain, je serai en forme." }, 429);
  let body: { message?: string; historique?: { role: string; content: string }[]; contexte?: unknown; image?: { media_type?: string; data?: string } };
  try { body = await req.json(); } catch { return json({ error: "Requête illisible" }, 400); }
  const message = String(body.message ?? "").slice(0, 2000).trim();
  const ctx = JSON.stringify(body.contexte ?? {});
  if (!message) return json({ error: "Message vide" }, 400);
  // Photo facultative (réduite par l'app) : jamais enregistrée, seulement transmise à Claude avec ce message.
  let image: { type: "image"; source: { type: "base64"; media_type: string; data: string } } | null = null;
  if (body.image) {
    const mt = String(body.image.media_type ?? ""), data = String(body.image.data ?? "");
    if (!IMG_TYPES.includes(mt) || !/^[A-Za-z0-9+/]+=*$/.test(data)) return json({ error: "Photo illisible" }, 400);
    if (data.length > IMG_MAX) return json({ error: "Photo trop lourde" }, 413);
    image = { type: "image", source: { type: "base64", media_type: mt, data } };
  }
  if (ctx.length > 150_000) return json({ error: "Chantier trop grand" }, 413);
  const hist = (Array.isArray(body.historique) ? body.historique : []).slice(-8)
    .filter((m) => (m.role === "user" || m.role === "assistant") && m.content)
    .map((m) => ({ role: m.role, content: String(m.content).slice(0, 3000) }));
  while (hist.length && hist[0].role !== "user") hist.shift();
  const permis = Array.isArray((body as { outils?: unknown }).outils) ? new Set(((body as { outils: unknown[] }).outils).map(String)) : null;
  const tools = permis ? TOOLS.filter((t) => permis.has(t.name)) : TOOLS;
  const demande = `Mon chantier :\n${ctx}\n\nMa demande : ${message}`;
  const messages = [...hist, { role: "user", content: image ? [image, { type: "text", text: demande }] : demande }];

  const call = (msgs: unknown[], extra: Record<string, unknown> = {}) => fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL, max_tokens: 3000, system: SYSTEM, ...(tools.length ? { tools } : {}), messages: msgs, ...(tools.length ? extra : {}) }),
  });
  type Block = { type: string; text?: string; id?: string; name?: string; input?: Record<string, unknown> };
  const textOf = (c: Block[]) => c.filter((b) => b.type === "text").map((b) => b.text ?? "").join("\n").trim();

  const r = await call(messages);
  if (r.status === 429) return json({ error: "Trop de demandes" }, 429);
  if (!r.ok) { console.error(r.status, await r.text()); return json({ error: "Assistant indisponible" }, 502); }
  const out = await r.json();
  const content: Block[] = Array.isArray(out.content) ? out.content : [];
  const uses = content.filter((b) => b.type === "tool_use");
  let texte = textOf(content);
  const propositions = uses.filter((b) => !permis || permis.has(String(b.name))).map((b) => ({ op: b.name, ...(b.input ?? {}) }));

  // Sans texte (cas fréquent quand le modèle ne fait qu'appeler des outils, ou n'a rien trouvé à proposer),
  // on lui redemande sa réponse en clair, sans outil, pour que l'utilisateur ait toujours une explication.
  if (!texte) {
    const suite = uses.length
      ? [{ role: "assistant", content }, { role: "user", content: [
          ...uses.map((b) => ({ type: "tool_result", tool_use_id: b.id, content: "Proposition montrée à l'utilisateur, en attente de sa validation." })),
          { type: "text", text: "Écris maintenant ta réponse à l'utilisateur, dans la langue de sa demande : 2 à 6 phrases simples qui expliquent tes propositions." }] }]
      : [{ role: "assistant", content: content.length ? content : [{ type: "text", text: "…" }] }, { role: "user", content: "Réponds-moi en texte, dans la langue de ma demande, en 2 à 6 phrases simples, même si tu n'as aucun changement à proposer." }];
    const r2 = await call([...messages, ...suite], { tool_choice: { type: "none" } });
    if (r2.ok) texte = textOf(((await r2.json()).content ?? []) as Block[]);
    else console.error("relance", r2.status, await r2.text());
  }
  if (!texte && !propositions.length) console.error("réponse vide", out.stop_reason, JSON.stringify(content).slice(0, 500));
  return json({ texte, propositions, fin: out.stop_reason ?? "" });
});
