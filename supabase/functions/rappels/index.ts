// HomeSoon : envoi des notifications du matin.
//
// Deux façons de l'appeler :
//  1. Par la tâche planifiée de Supabase (pg_cron), toutes les 15 minutes, avec l'en-tête « x-cron-secret ».
//     Chaque appareil reçoit le rappel de son jour à l'heure qu'il a choisie (7 h 30 par défaut), dans son propre
//     fuseau horaire (colonnes fuseau et heure de la table abonnements), une seule fois par jour.
//     Le lundi, le bilan de la semaine passée (colonnes bilan_titre et bilan_corps, voir bilan_semaine.sql) part en même
//     temps, dans une notification à part.
//  2. Par HomeSoon, avec la connexion de la personne (bouton « M'envoyer un essai ») : elle envoie tout de suite
//     un essai sur les appareils de cette personne, et rien aux autres.
//
// Secrets à définir dans Supabase (Edge Functions > Secrets) :
//   Tous facultatifs : VAPID_PUBLIC et VAPID_PRIVATE (sinon lues dans le coffre de la base, voir notifications_cles.sql),
//   VAPID_SUBJECT (adresse de contact, ex. mailto:contact@exemple.be ; sinon l'adresse du site). CRON_SECRET est facultatif : sans lui, le secret vient du coffre de la base (voir rappels_planification.sql).
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement par Supabase.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

const HEURE = "07:30"; // heure d'envoi par défaut, dans le fuseau de l'appareil
const FUSEAU = "Europe/Brussels"; // fuseau par défaut (anciens abonnements)
const RETARD_MAX = 180; // minutes : passé l'heure choisie + 3 h (fonction en panne…), on n'envoie plus le rappel du jour

/** Date (AAAA-MM-JJ) et heure (HH:MM) dans un fuseau horaire, été comme hiver. */
export function enZone(tz: string, d = new Date()) {
  let f: Intl.DateTimeFormat;
  try {
    f = new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
  } catch { return enZone(FUSEAU, d); }
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  return { jour: `${p.year}-${p.month}-${p.day}`, heure: `${p.hour === "24" ? "00" : p.hour}:${p.minute}` };
}
const minutes = (h: string) => { const [a, b] = h.split(":").map(Number); return a * 60 + b; };
const heureOk = (h: unknown) => typeof h === "string" && /^\d{2}:\d{2}$/.test(h) ? h : HEURE;
const enLettres = (h: string) => { const [a, b] = h.split(":").map(Number); return `${a} h${b ? " " + String(b).padStart(2, "0") : ""}`; };

type Abo = { endpoint: string; p256dh: string; auth: string; foyer_id: string; personne: string; user_id: string; fuseau?: string | null; heure?: string | null; dernier_envoi?: string | null };

async function pousser(abo: Abo, msg: { title: string; body: string; url: string; tag: string }) {
  try {
    await webpush.sendNotification(
      { endpoint: abo.endpoint, keys: { p256dh: abo.p256dh, auth: abo.auth } },
      JSON.stringify(msg),
      { TTL: 6 * 3600, urgency: "normal" },
    );
    return "ok";
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) return "perime";
    console.error("notification refusée", code ?? String(e).slice(0, 200)); // visible dans le journal de la fonction (sans l'adresse de l'appareil)
    return "erreur";
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erreur: "POST seulement" }, 405);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  // Clés VAPID : secrets de la fonction s'ils existent, sinon celles du coffre de la base (fonction cles_vapid()).
  let pub = Deno.env.get("VAPID_PUBLIC"), priv = Deno.env.get("VAPID_PRIVATE");
  if (!pub || !priv) {
    const { data } = await db.rpc("cles_vapid");
    pub = data?.public ?? undefined; priv = data?.private ?? undefined;
  }
  if (!pub || !priv) return json({ erreur: "Clés VAPID manquantes." }, 500);
  webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT") || "https://evripro.github.io/homesoon/", pub, priv);
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* corps vide */ }

  // --- 2. Essai demandé par une personne connectée ---
  // La tâche planifiée envoie « x-cron-secret » : soit le secret CRON_SECRET de la fonction, soit celui gardé dans le
  // coffre de la base (vault, « homesoon_cron »), lu par la fonction secret_cron(), réservée à service_role.
  const recu = req.headers.get("x-cron-secret") || "";
  const cron = Deno.env.get("CRON_SECRET");
  let estCron = !!cron && recu === cron;
  if (!estCron && recu) {
    const { data } = await db.rpc("secret_cron");
    estCron = typeof data === "string" && data.length >= 32 && recu === data;
  }
  if (!estCron) {
    const jeton = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = await db.auth.getUser(jeton);
    if (!u?.user) return json({ erreur: "Connexion requise." }, 401);
    const { data: abos } = await db.from("abonnements").select("*").eq("user_id", u.user.id);
    if (!abos?.length) return json({ envoyes: 0, info: "Aucun appareil abonné pour ce compte." });
    const ici = body.endpoint ? abos.filter((a: Abo) => a.endpoint === body.endpoint) : abos;
    let envoyes = 0;
    for (const a of (ici.length ? ici : abos) as Abo[]) {
      const { jour } = enZone(a.fuseau || FUSEAU);
      const { data: r } = await db.from("rappels").select("titre,corps")
        .eq("foyer_id", a.foyer_id).eq("personne", a.personne).eq("jour", jour).neq("titre", "").maybeSingle();
      const st = await pousser(a, {
        title: r ? `Essai · ${r.titre}` : "HomeSoon : les notifications marchent",
        body: r ? r.corps : `Tu recevras ton programme chaque matin à ${enLettres(heureOk(a.heure))}.`,
        url: "./#bord", tag: "homesoon-essai",
      });
      if (st === "perime") await db.from("abonnements").delete().eq("endpoint", a.endpoint);
      if (st === "ok") envoyes++;
    }
    return json({ envoyes });
  }

  // --- 1. Envoi du matin (tâche planifiée) ---
  // Chaque appareil, dans son fuseau : à partir de son heure (et jusqu'à 3 h après), le rappel de son jour, une fois.
  // Par paquets de 1000 : Supabase ne renvoie jamais plus de 1000 lignes d'un coup. Sans cela, au-delà de 1000 appareils
  // abonnés, certains ne recevaient plus rien (et un compte qui en inscrivait beaucoup pouvait en priver les autres).
  const abos: Abo[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await db.from("abonnements").select("*").order("endpoint").range(de, de + 999);
    if (error) return json({ erreur: error.message }, 500);
    abos.push(...((data || []) as Abo[]));
    if (!data || data.length < 1000) break;
  }
  let envoyes = 0, perimes = 0, rappels = 0, erreurs = 0;
  const forcer = !!body.force;
  for (const a of abos) {
    const { jour, heure } = enZone(a.fuseau || FUSEAU), h = heureOk(a.heure);
    if (a.dernier_envoi === jour) continue;
    const ecart = minutes(heure) - minutes(h);
    if (!forcer && (ecart < 0 || ecart > RETARD_MAX)) continue;
    // « * » : marche aussi tant que les colonnes du bilan n'existent pas encore dans la base.
    const { data: r } = await db.from("rappels").select("*")
      .eq("foyer_id", a.foyer_id).eq("personne", a.personne).eq("jour", jour).maybeSingle();
    if (!r || (!r.titre && !r.bilan_titre)) continue;
    rappels++;
    let st = "ok";
    if (r.bilan_titre) st = await pousser(a, { title: r.bilan_titre, body: r.bilan_corps, url: "./#bilan", tag: `homesoon-bilan-${jour}` });
    if (r.titre && st === "ok") st = await pousser(a, { title: r.titre, body: r.corps, url: "./#bord", tag: `homesoon-${jour}` });
    if (st === "perime") { perimes++; await db.from("abonnements").delete().eq("endpoint", a.endpoint); continue; }
    // Refusé par le service de notifications : rien n'est noté, le passage suivant (15 minutes) réessaie, jusqu'à 3 h après l'heure choisie.
    // Si le bilan était déjà passé, il porte la même étiquette (tag) : il remplace le premier au lieu de s'ajouter.
    if (st === "erreur") { erreurs++; continue; }
    envoyes++;
    await db.from("abonnements").update({ dernier_envoi: jour }).eq("endpoint", a.endpoint);
    await db.from("rappels").update({ envoye_le: new Date().toISOString() })
      .eq("foyer_id", a.foyer_id).eq("personne", a.personne).eq("jour", jour);
  }
  // ménage : les rappels de plus de 30 jours
  await db.from("rappels").delete().lt("jour", new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10));
  return json({ rappels, envoyes, perimes, erreurs });
});
