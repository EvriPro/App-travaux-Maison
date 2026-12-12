-- HomeSoon : notifications à l'heure de chaque appareil, et Homies renommés.
-- À lancer APRÈS rappels_photos.sql et rappels_planification.sql. Peut être relancé sans risque.

-- 1. Chaque appareil garde son fuseau horaire et l'heure choisie ; le dernier jour envoyé évite les doublons.
alter table public.abonnements add column if not exists fuseau text not null default 'Europe/Brussels';
alter table public.abonnements add column if not exists heure text not null default '07:30';
alter table public.abonnements add column if not exists dernier_envoi date;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'abonnements_heure_format') then
    alter table public.abonnements add constraint abonnements_heure_format check (heure ~ '^[0-2][0-9]:[0-5][0-9]$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'abonnements_fuseau_court') then
    alter table public.abonnements add constraint abonnements_fuseau_court check (length(fuseau) between 1 and 64);
  end if;
end $$;
-- Les rappels d'aujourd'hui sont déjà partis avec l'ancienne version : pas de second envoi.
update public.abonnements set dernier_envoi = (now() at time zone 'Europe/Brussels')::date
  where dernier_envoi is null and (now() at time zone 'Europe/Brussels')::time >= '07:30';

-- 2. La tâche planifiée tourne toute la journée (toutes les 15 minutes) : chaque appareil a son heure.
select cron.alter_job((select jobid from cron.job where jobname = 'homesoon-rappels'), schedule := '*/15 * * * *')
  where exists (select 1 from cron.job where jobname = 'homesoon-rappels');

-- 3. Un Homie renommé : les appareils du foyer abonnés à son programme suivent le nouveau nom
--    (les abonnements des autres membres ne sont pas modifiables directement, d'où cette fonction).
create or replace function public.renommer_homie(f uuid, ancien text, nouveau text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if f is null or f not in (select public.mes_foyers()) then raise exception 'Foyer inconnu'; end if;
  if coalesce(trim(ancien), '') = '' or coalesce(trim(nouveau), '') = '' or length(nouveau) > 80 then return; end if;
  update public.abonnements set personne = trim(nouveau) where foyer_id = f and lower(trim(personne)) = lower(trim(ancien));
  delete from public.rappels where foyer_id = f and lower(trim(personne)) = lower(trim(ancien)) and jour >= current_date - 1;
end $$;
revoke all on function public.renommer_homie(uuid, text, text) from public, anon;
grant execute on function public.renommer_homie(uuid, text, text) to authenticated;
