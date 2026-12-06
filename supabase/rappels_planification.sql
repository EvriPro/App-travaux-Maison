-- HomeSoon : déclenche l'envoi des notifications du matin.
-- Toutes les 15 minutes entre 4 h et 8 h (heure UTC, soit 5 h–9 h à Bruxelles en hiver, 6 h–10 h en été) :
-- la fonction « rappels » n'envoie qu'à partir de 7 h 30 (Bruxelles), et une seule fois par jour.
-- Remplace ADRESSE_DU_PROJET et SECRET_CRON avant de lancer (le secret est le même que CRON_SECRET de la fonction).
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('homesoon-rappels') where exists (select 1 from cron.job where jobname = 'homesoon-rappels');
select cron.schedule('homesoon-rappels', '*/15 4-8 * * *', $$
  select net.http_post(
    url := 'ADRESSE_DU_PROJET/functions/v1/rappels',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'SECRET_CRON'),
    body := '{}'::jsonb
  );
$$);
