-- HomeSoon : sécurité et fiabilité (9 déc. 2026).
-- À lancer APRÈS foyers.sql et notifications_fuseau.sql. Peut être relancé sans risque.
--  1. Corbeille : tout ce qui est supprimé (tâche, achat, chantier, réglage) est gardé 30 jours et peut être remis.
--  2. Copie de chaque nuit de toutes les données, gardée 14 jours, hors de portée de l'app (restauration à la main).
--  3. Foyer : voir qui en fait partie, retirer quelqu'un, annuler une invitation, quitter le foyer.
--  4. Journal d'erreurs : HomeSoon y note ses plantages (message seulement), effacé après 30 jours.
--  5. Invitation : on ne rejoint un foyer qu'une fois son adresse e-mail confirmée.

-- 1. Corbeille ------------------------------------------------------------------
create table if not exists public.corbeille (
  foyer_id uuid not null references public.foyers(id) on delete cascade,
  collection text not null,
  id text not null,
  data jsonb,
  supprime_le timestamptz not null default now(),
  supprime_par uuid,
  primary key (foyer_id, collection, id, supprime_le)
);
alter table public.corbeille enable row level security;
drop policy if exists "corbeille : lecture" on public.corbeille;
create policy "corbeille : lecture" on public.corbeille for select to authenticated
  using (foyer_id in (select public.mes_foyers()));
drop policy if exists "corbeille : suppression" on public.corbeille;
create policy "corbeille : suppression" on public.corbeille for delete to authenticated
  using (foyer_id in (select public.mes_foyers()));
-- Pas d'ajout ni de modification depuis l'app : seule la base remplit la corbeille.
revoke insert, update on public.corbeille from anon, authenticated;
revoke all on public.corbeille from anon;
grant select, delete on public.corbeille to authenticated;

-- Une fiche supprimée part à la corbeille ; une fiche (re)créée en sort.
-- Quand tout un foyer est effacé (suppression de compte), rien ne va à la corbeille.
create or replace function public.docs_corbeille() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.foyer_id is not null and old.data is not null
       and exists (select 1 from public.foyers where id = old.foyer_id) then
      insert into public.corbeille(foyer_id, collection, id, data, supprime_par)
      values (old.foyer_id, old.collection, old.id, old.data, auth.uid())
      on conflict do nothing;
    end if;
    return old;
  end if;
  delete from public.corbeille where foyer_id = new.foyer_id and collection = new.collection and id = new.id;
  return new;
end $$;
revoke execute on function public.docs_corbeille() from public, anon, authenticated;
drop trigger if exists docs_vers_corbeille on public.docs;
create trigger docs_vers_corbeille after delete on public.docs for each row execute function public.docs_corbeille();
drop trigger if exists docs_hors_corbeille on public.docs;
create trigger docs_hors_corbeille after insert on public.docs for each row execute function public.docs_corbeille();

-- 2. Copie de chaque nuit -------------------------------------------------------
-- Dans un schéma que l'app ne peut pas lire (seul l'administrateur y a accès).
create schema if not exists homesoon_prive;
revoke all on schema homesoon_prive from public, anon, authenticated;
create table if not exists homesoon_prive.sauvegardes (
  jour date not null,
  foyer_id uuid not null,
  collection text not null,
  id text not null,
  data jsonb,
  updated_at timestamptz,
  primary key (jour, foyer_id, collection, id)
);

-- Copie du jour + ménage : copies de plus de 14 jours, corbeille et journal d'erreurs de plus de 30 jours.
create or replace function public.entretien_nuit() returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into homesoon_prive.sauvegardes(jour, foyer_id, collection, id, data, updated_at)
    select current_date, foyer_id, collection, id, data, updated_at from public.docs where foyer_id is not null
    on conflict do nothing;
  delete from homesoon_prive.sauvegardes where jour < current_date - 14;
  delete from public.corbeille where supprime_le < now() - interval '30 days';
  delete from public.erreurs where quand < now() - interval '30 days';
end $$;
revoke execute on function public.entretien_nuit() from public, anon, authenticated;

-- 3. Le foyer : qui en fait partie, retirer, quitter ----------------------------
-- Le foyer « courant » d'un compte est le premier qu'il a rejoint (comme dans l'app).
create or replace function public.mon_foyer() returns uuid
language sql stable security definer set search_path = '' as $$
  select foyer_id from public.membres where user_id = auth.uid() order by created_at limit 1
$$;

create or replace function public.membres_du_foyer()
returns table (user_id uuid, email text, role text, moi boolean)
language sql stable security definer set search_path = '' as $$
  select m.user_id, u.email::text, m.role, m.user_id = auth.uid()
  from public.membres m join auth.users u on u.id = m.user_id
  where m.foyer_id = public.mon_foyer()
  order by m.created_at
$$;

-- Quelqu'un qui n'a plus de foyer en reçoit un neuf, vide, dont il est propriétaire.
create or replace function public.foyer_neuf(u uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare f uuid;
begin
  if not exists (select 1 from public.membres where user_id = u) then
    insert into public.foyers(nom) values ('Mon foyer') returning id into f;
    insert into public.membres(foyer_id, user_id, role) values (f, u, 'proprio');
  end if;
end $$;
revoke execute on function public.foyer_neuf(uuid) from public, anon, authenticated;

create or replace function public.retirer_membre(u uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare f uuid := public.mon_foyer();
begin
  if auth.uid() is null then raise exception 'Non connecté.'; end if;
  if f is null or not public.est_proprio(f) then raise exception 'Seul le propriétaire du foyer peut retirer quelqu’un.'; end if;
  if u = auth.uid() then raise exception 'Pour partir toi-même, choisis « Quitter ce foyer ».'; end if;
  if not exists (select 1 from public.membres where foyer_id = f and user_id = u) then
    raise exception 'Cette personne ne fait pas partie de ton foyer.';
  end if;
  delete from public.membres where foyer_id = f and user_id = u;
  delete from public.abonnements where foyer_id = f and user_id = u;
  perform public.foyer_neuf(u);
end $$;

create or replace function public.quitter_foyer() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); f uuid := public.mon_foyer(); h uuid;
begin
  if u is null then raise exception 'Non connecté.'; end if;
  if f is null then raise exception 'Tu ne fais partie d’aucun foyer.'; end if;
  if not exists (select 1 from public.membres where foyer_id = f and user_id <> u) then
    raise exception 'Tu es seul dans ce foyer : il n’y a personne à quitter.';
  end if;
  -- Le propriétaire qui part passe la main au membre le plus ancien.
  if public.est_proprio(f) and not exists (select 1 from public.membres where foyer_id = f and role = 'proprio' and user_id <> u) then
    select user_id into h from public.membres where foyer_id = f and user_id <> u order by created_at limit 1;
    update public.membres set role = 'proprio' where foyer_id = f and user_id = h;
  end if;
  delete from public.membres where foyer_id = f and user_id = u;
  delete from public.abonnements where foyer_id = f and user_id = u;
  perform public.foyer_neuf(u);
end $$;

revoke execute on function public.mon_foyer() from public, anon;
revoke execute on function public.membres_du_foyer() from public, anon;
revoke execute on function public.retirer_membre(uuid) from public, anon;
revoke execute on function public.quitter_foyer() from public, anon;
grant execute on function public.mon_foyer(), public.membres_du_foyer(), public.retirer_membre(uuid), public.quitter_foyer() to authenticated;

-- Le propriétaire peut annuler une invitation pas encore utilisée.
drop policy if exists "invitations : annulation" on public.invitations;
create policy "invitations : annulation" on public.invitations for delete to authenticated
  using (public.est_proprio(foyer_id));
grant delete on public.invitations to authenticated;

-- 4. Journal d'erreurs ----------------------------------------------------------
create table if not exists public.erreurs (
  n bigint generated always as identity primary key,
  quand timestamptz not null default now(),
  user_id uuid default auth.uid(),
  ou text check (length(ou) <= 60),
  message text check (length(message) <= 500),
  page text check (length(page) <= 40),
  appareil text check (length(appareil) <= 200)
);
alter table public.erreurs enable row level security;
drop policy if exists "erreurs : ajout" on public.erreurs;
create policy "erreurs : ajout" on public.erreurs for insert to authenticated
  with check (user_id = auth.uid());
revoke all on public.erreurs from anon;
revoke select, update, delete on public.erreurs from authenticated;
grant insert on public.erreurs to authenticated;

-- 5. Invitation : rattachement seulement une fois l'adresse confirmée -------------
-- Sinon, quelqu'un qui connaît l'adresse invitée pourrait s'inscrire avec elle (sans pouvoir la confirmer)
-- et bloquer la vraie personne.
create or replace function public.nouveau_compte() returns trigger
language plpgsql security definer set search_path = 'public' as $$
declare f uuid; n int := 0;
begin
  if new.email_confirmed_at is null then return new; end if;              -- pas encore confirmée : on attend
  if exists (select 1 from public.membres where user_id = new.id) then return new; end if;  -- déjà rattaché
  for f in select foyer_id from public.invitations where lower(email) = lower(new.email) loop
    insert into public.membres(foyer_id, user_id, role) values (f, new.id, 'membre') on conflict do nothing;
    n := n + 1;
  end loop;
  delete from public.invitations where lower(email) = lower(new.email);
  if n = 0 then
    insert into public.foyers(nom) values ('Mon foyer') returning id into f;
    insert into public.membres(foyer_id, user_id, role) values (f, new.id, 'proprio');
  end if;
  return new;
end $$;
revoke execute on function public.nouveau_compte() from public, anon, authenticated;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.nouveau_compte();
drop trigger if exists on_auth_user_confirmed on auth.users;
create trigger on_auth_user_confirmed after update of email_confirmed_at on auth.users
  for each row when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.nouveau_compte();

-- 6. Tâche planifiée de la nuit (3 h 15, heure de Bruxelles en hiver) ---------------
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'homesoon-nuit';
    perform cron.schedule('homesoon-nuit', '15 2 * * *', 'select public.entretien_nuit()');
  end if;
end $$;
