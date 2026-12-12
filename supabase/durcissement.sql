-- HomeSoon : corrections trouvées par les tests exploratoires du 11 déc. 2026 (voir supabase/tests/rls_exploratoire.py).
-- À lancer APRÈS securite_fiabilite.sql. Peut être relancé sans risque. N'efface aucune donnée existante.
--  1. Droits trop larges hérités de Supabase (TRUNCATE, TRIGGER, REFERENCES, écritures inutiles) retirés.
--  2. Tailles maximales : fiches, rappels, abonnements, nom du foyer, invitations.
--  3. Notifications : seulement vers les vrais services de notification (Google, Mozilla, Apple, Microsoft),
--     et une heure d'envoi qui existe (pas 29:59).
--  4. Deux membres qui suppriment leur compte (ou quittent) au même moment ne laissent plus un foyer sans
--     personne, dont les données ne seraient plus jamais effacées. Le ménage de la nuit efface ces foyers.
--  5. Journal d'erreurs : 50 messages par heure et par compte au plus.
--  6. SoonAi : 60 demandes par jour et par compte au plus (compteur appelé par la fonction rapid-action).

-- 1. Droits ----------------------------------------------------------------------------------
-- Supabase donne par défaut TOUS les droits aux comptes connectés ; les règles (RLS) les filtrent, sauf TRUNCATE
-- qui les ignore. On ne garde que ce dont HomeSoon a besoin.
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;
revoke insert, delete on public.foyers from authenticated;
revoke update on public.foyers from authenticated;
grant update (nom) on public.foyers to authenticated;
revoke insert, update, delete on public.membres from authenticated;
revoke insert, update on public.invitations from authenticated;
revoke all on public.foyers, public.membres, public.invitations, public.docs, public.abonnements,
  public.rappels, public.corbeille, public.erreurs from anon;

-- 2 et 3. Tailles et formats --------------------------------------------------------------------
do $$
declare c record;
begin
  for c in select * from (values
    ('docs', 'docs_collection_courte', 'check (length(collection) between 1 and 40)'),
    ('docs', 'docs_id_court', 'check (length(id) between 1 and 100)'),
    ('docs', 'docs_taille_max', 'check (pg_column_size(data) <= 262144)'),              -- 256 Ko par fiche (la plus grosse fait < 1 Ko)
    ('rappels', 'rappels_tailles', 'check (length(titre) <= 200 and length(corps) <= 1000 and length(personne) <= 80)'),
    ('abonnements', 'abonnements_tailles', 'check (length(personne) <= 80 and length(p256dh) <= 200 and length(auth) <= 100)'),
    ('abonnements', 'abonnements_service_push', 'check (length(endpoint) <= 1000 and endpoint ~ ''^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/'')'),
    ('foyers', 'foyers_nom_court', 'check (length(trim(nom)) between 1 and 80)'),
    ('invitations', 'invitations_email_court', 'check (length(email) <= 254)')
  ) v(t, n, d) loop
    if not exists (select 1 from pg_constraint where conname = c.n) then
      execute format('alter table public.%I add constraint %I %s', c.t, c.n, c.d);
    end if;
  end loop;
  -- Heure d'envoi : 00:00 à 23:59 (l'ancienne règle acceptait 29:59, qui n'arrive jamais).
  if exists (select 1 from pg_constraint where conname = 'abonnements_heure_format'
             and pg_get_constraintdef(oid) like '%[0-2][0-9]%') then
    alter table public.abonnements drop constraint abonnements_heure_format;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'abonnements_heure_format') then
    alter table public.abonnements add constraint abonnements_heure_format check (heure ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
  end if;
end $$;

-- Au plus 20 invitations en attente par foyer (évite qu'un compte serve à réserver des adresses en masse).
create or replace function public.inviter(adresse text) returns text
language plpgsql security definer set search_path = public as $$
declare f uuid; u uuid;
begin
  select foyer_id into f from public.membres where user_id = auth.uid() and role = 'proprio' order by created_at limit 1;
  if f is null then raise exception 'Seul le propriétaire du foyer peut inviter.'; end if;
  adresse := lower(trim(coalesce(adresse, '')));
  if length(adresse) > 254 or adresse !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Adresse e-mail invalide.'; end if;
  if (select count(*) from public.invitations where foyer_id = f) >= 20 then
    raise exception 'Trop d’invitations en attente : annule celles qui ne servent plus.';
  end if;
  select id into u from auth.users where lower(email) = adresse;
  if u is not null and exists(select 1 from public.membres where user_id = u) then
    raise exception 'Cette personne a déjà un compte HomeSoon.';
  end if;
  insert into public.invitations(foyer_id, email, invite_par) values (f, adresse, auth.uid()) on conflict do nothing;
  return 'invite';
end $$;
revoke all on function public.inviter(text) from public, anon;
grant execute on function public.inviter(text) to authenticated;

-- 4. Départs en même temps ------------------------------------------------------------------------
-- Chaque fonction verrouille d'abord les foyers concernés (toujours dans le même ordre) : la seconde attend la
-- première, puis voit la situation à jour.
create or replace function public.verrouiller_mes_foyers(u uuid) returns void
language sql security definer set search_path = '' as $$
  select null from public.foyers where id in (select foyer_id from public.membres where user_id = u) order by id for update
$$;
revoke execute on function public.verrouiller_mes_foyers(uuid) from public, anon, authenticated;

create or replace function public.supprimer_mon_compte() returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); f uuid; h uuid;
begin
  if u is null then raise exception 'Non connecté.'; end if;
  perform public.verrouiller_mes_foyers(u);
  for f in select foyer_id from public.membres where user_id = u loop
    if not exists(select 1 from public.membres where foyer_id = f and user_id <> u) then
      delete from public.foyers where id = f;                          -- dernier membre : le foyer et ses données partent
    elsif not exists(select 1 from public.membres where foyer_id = f and role = 'proprio' and user_id <> u) then
      select user_id into h from public.membres where foyer_id = f and user_id <> u order by created_at limit 1;
      update public.membres set role = 'proprio' where foyer_id = f and user_id = h;
    end if;
  end loop;
  delete from auth.users where id = u;
end $$;

create or replace function public.quitter_foyer() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); f uuid; h uuid;
begin
  if u is null then raise exception 'Non connecté.'; end if;
  perform public.verrouiller_mes_foyers(u);
  f := public.mon_foyer();
  if f is null then raise exception 'Tu ne fais partie d’aucun foyer.'; end if;
  if not exists (select 1 from public.membres where foyer_id = f and user_id <> u) then
    raise exception 'Tu es seul dans ce foyer : il n’y a personne à quitter.';
  end if;
  if public.est_proprio(f) and not exists (select 1 from public.membres where foyer_id = f and role = 'proprio' and user_id <> u) then
    select user_id into h from public.membres where foyer_id = f and user_id <> u order by created_at limit 1;
    update public.membres set role = 'proprio' where foyer_id = f and user_id = h;
  end if;
  delete from public.membres where foyer_id = f and user_id = u;
  delete from public.abonnements where foyer_id = f and user_id = u;
  perform public.foyer_neuf(u);
end $$;

create or replace function public.retirer_membre(u uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare f uuid;
begin
  if auth.uid() is null then raise exception 'Non connecté.'; end if;
  perform public.verrouiller_mes_foyers(auth.uid());
  f := public.mon_foyer();
  if f is null or not public.est_proprio(f) then raise exception 'Seul le propriétaire du foyer peut retirer quelqu’un.'; end if;
  if u = auth.uid() then raise exception 'Pour partir toi-même, choisis « Quitter ce foyer ».'; end if;
  if not exists (select 1 from public.membres where foyer_id = f and user_id = u) then
    raise exception 'Cette personne ne fait pas partie de ton foyer.';
  end if;
  delete from public.membres where foyer_id = f and user_id = u;
  delete from public.abonnements where foyer_id = f and user_id = u;
  perform public.foyer_neuf(u);
end $$;

revoke all on function public.supprimer_mon_compte(), public.quitter_foyer(), public.retirer_membre(uuid) from public, anon;
grant execute on function public.supprimer_mon_compte(), public.quitter_foyer(), public.retirer_membre(uuid) to authenticated;

-- 5. Journal d'erreurs : 50 par heure et par compte, le reste est ignoré sans bruit -----------------
create index if not exists erreurs_qui_quand on public.erreurs(user_id, quand);
create or replace function public.erreurs_limite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.erreurs where user_id = new.user_id and quand > now() - interval '1 hour') >= 50 then
    return null;
  end if;
  return new;
end $$;
revoke execute on function public.erreurs_limite() from public, anon, authenticated;
drop trigger if exists erreurs_limite on public.erreurs;
create trigger erreurs_limite before insert on public.erreurs for each row execute function public.erreurs_limite();

-- 6. SoonAi : compteur de demandes par compte et par jour --------------------------------------------
create table if not exists public.soonai_compteur (
  user_id uuid not null references auth.users(id) on delete cascade,
  jour date not null,
  n int not null default 0,
  primary key (user_id, jour)
);
alter table public.soonai_compteur enable row level security;   -- aucune règle : personne ne le lit ni ne l'écrit directement
revoke all on public.soonai_compteur from anon, authenticated;

-- Appelée par la fonction SoonAi avec la connexion de la personne : compte la demande et dit si elle passe.
create or replace function public.soonai_compter() returns boolean
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); k int;
begin
  if u is null then return false; end if;
  insert into public.soonai_compteur(user_id, jour, n) values (u, current_date, 1)
    on conflict (user_id, jour) do update set n = public.soonai_compteur.n + 1
    returning n into k;
  return k <= 60;
end $$;
revoke all on function public.soonai_compter() from public, anon;
grant execute on function public.soonai_compter() to authenticated;

-- Ménage de la nuit : en plus, les compteurs SoonAi de plus de 7 jours et les foyers restés sans personne.
create or replace function public.entretien_nuit() returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into homesoon_prive.sauvegardes(jour, foyer_id, collection, id, data, updated_at)
    select current_date, foyer_id, collection, id, data, updated_at from public.docs where foyer_id is not null
    on conflict do nothing;
  delete from homesoon_prive.sauvegardes where jour < current_date - 14;
  delete from public.corbeille where supprime_le < now() - interval '30 days';
  delete from public.erreurs where quand < now() - interval '30 days';
  delete from public.soonai_compteur where jour < current_date - 7;
  delete from public.foyers f where f.created_at < now() - interval '1 day'
    and not exists (select 1 from public.membres m where m.foyer_id = f.id);
end $$;
revoke execute on function public.entretien_nuit() from public, anon, authenticated;
