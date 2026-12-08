// HomeSoon : envoi des notifications du matin.
//
// Deux façons de l'appeler :
//  1. Par la tâche planifiée de Supabase (pg_cron), toutes les 15 minutes entre 6 h et 9 h (heure de Bruxelles),
//     avec l'en-tête « x-cron-secret ». Elle envoie, à partir de 7 h 30, les rappels du jour pas encore envoyés.
//  2. Par HomeSoon, avec la connexion de la personne (bouton « M'envoyer un essai ») : elle envoie tout de suite
//     un essai sur les appareils de cette personne, et rien aux autres.
//
// Secrets à définir dans Supabase (Edge Functions > Secrets) :
//   Tous facultatifs : VAPID_PUBLIC et VAPID_PRIVATE (sinon lues dans le coffre de la base, voir notifications_cles.sql),
//   VAPID_SUBJECT (ex. mailto:confirmationappsoon@gmail.com). CRON_SECRET est facultatif : sans lui, le secret vient du coffre de la base (voir rappels_planification.sql).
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

const HEURE = "07:30"; // heure d'envoi, à Bruxelles

/** Date (AAAA-MM-JJ) et heure (HH:MM) à Bruxelles, été comme hiver. */
export function bruxelles(d = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("fr-BE", {
      timeZone: "Europe/Brussels", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hour12: false,
    }).formatToParts(d).map((x) => [x.type, x.value]),
  );
  return { jour: `${p.year}-${p.month}-${p.day}`, heure: `${p.hour === "24" ? "00" : p.hour}:${p.minute}` };
}

type Abo = { endpoint: string; p256dh: string; auth: string; foyer_id: string; personne: string; user_id: string };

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
    return code === 404 || code === 410 ? "perime" : "erreur";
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
  webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT") || "mailto:confirmationappsoon@gmail.com", pub, priv);
  const { jour, heure } = bruxelles();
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
      const { data: r } = await db.from("rappels").select("titre,corps")
        .eq("foyer_id", a.foyer_id).eq("personne", a.personne).eq("jour", jour).neq("titre", "").maybeSingle();
      const st = await pousser(a, {
        title: r ? `Essai · ${r.titre}` : "HomeSoon : les notifications marchent",
        body: r ? r.corps : `Tu recevras ton programme chaque matin à ${HEURE.replace(":", " h ")}.`,
        url: "./#bord", tag: "homesoon-essai",
      });
      if (st === "perime") await db.from("abonnements").delete().eq("endpoint", a.endpoint);
      if (st === "ok") envoyes++;
    }
    return json({ envoyes });
  }

  // --- 1. Envoi du matin (tâche planifiée) ---
  if (heure < HEURE && !body.force) return json({ envoyes: 0, info: `Trop tôt (${heure}).` });
  const { data: rs, error } = await db.from("rappels").select("*").eq("jour", jour).is("envoye_le", null).neq("titre", "");
  if (error) return json({ erreur: error.message }, 500);
  let envoyes = 0, perimes = 0;
  for (const r of rs || []) {
    const { data: abos } = await db.from("abonnements").select("*").eq("foyer_id", r.foyer_id).eq("personne", r.personne);
    for (const a of (abos || []) as Abo[]) {
      const st = await pousser(a, { title: r.titre, body: r.corps, url: "./#bord", tag: `homesoon-${jour}` });
      if (st === "ok") envoyes++;
      if (st === "perime") { perimes++; await db.from("abonnements").delete().eq("endpoint", a.endpoint); }
    }
    await db.from("rappels").update({ envoye_le: new Date().toISOString() })
      .eq("foyer_id", r.foyer_id).eq("personne", r.personne).eq("jour", r.jour);
  }
  // ménage : les rappels de plus de 30 jours
  await db.from("rappels").delete().lt("jour", new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10));
  return json({ jour, rappels: rs?.length || 0, envoyes, perimes });
});
