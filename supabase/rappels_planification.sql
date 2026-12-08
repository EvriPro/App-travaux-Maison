-- HomeSoon : déclenche l'envoi des notifications du matin.
-- Toutes les 15 minutes entre 4 h et 8 h (heure UTC, soit 5 h–9 h à Bruxelles en hiver, 6 h–10 h en été) :
-- la fonction « rappels » n'envoie qu'à partir de 7 h 30 (Bruxelles), et une seule fois par jour.
-- Le secret partagé entre la tâche planifiée et la fonction est créé ici, dans le coffre de la base (vault) :
-- rien à recopier à la main. Remplace seulement ADRESSE_DU_PROJET (ex. https://xxxx.supabase.co). Peut être relancé.
create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$ begin
  if not exists (select 1 from vault.secrets where name = 'homesoon_cron') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'homesoon_cron', 'Secret de la tâche planifiée des notifications HomeSoon');
  end if;
end $$;

-- Lue par la fonction « rappels » (avec la clé service_role) pour reconnaître la tâche planifiée.
create or replace function public.secret_cron() returns text
language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'homesoon_cron'
$$;
revoke all on function public.secret_cron() from public, anon, authenticated;
grant execute on function public.secret_cron() to service_role;

select cron.unschedule('homesoon-rappels') where exists (select 1 from cron.job where jobname = 'homesoon-rappels');
select cron.schedule('homesoon-rappels', '*/15 4-8 * * *', $$
  select net.http_post(
    url := 'ADRESSE_DU_PROJET/functions/v1/rappels',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'homesoon_cron')),
    body := '{}'::jsonb
  );
$$);
