-- HomeSoon : bascule de la PROD vers les foyers.
-- À lancer UNE fois, dans le SQL Editor du projet « evri-profetta7@live.be's Project » (To-Do Budget),
-- après avoir fait l'export CSV. Tout se fait d'un bloc : si une ligne échoue, rien n'est changé.
--
-- Ce que fait le script :
--   1. copie de sécurité de toutes vos données dans la table docs_sauvegarde_20261206 ;
--   2. crée votre foyer « Maison » : le compte evri-profetta7@live.be en est propriétaire,
--      tous les autres comptes existants y sont ajoutés comme membres (personne ne perd l'accès) ;
--   3. rattache toutes les lignes existantes à ce foyer ;
--   4. remplace les règles « tout compte connecté voit tout » par « chacun ne voit que son foyer ».

begin;

create extension if not exists pgcrypto;

-- 1. Copie de sécurité (invisible depuis HomeSoon : RLS sans règle) ---------------
create table public.docs_sauvegarde_20261206 as table public.docs;
alter table public.docs_sauvegarde_20261206 enable row level security;
revoke all on public.docs_sauvegarde_20261206 from anon, authenticated;

-- 2. Tables des foyers --------------------------------------------------------------
create table public.foyers (
  id uuid primary key default gen_random_uuid(),
  nom text not null default 'Mon foyer',
  created_at timestamptz not null default now()
);
create table public.membres (
  foyer_id uuid not null references public.foyers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'membre' check (role in ('proprio','membre')),
  created_at timestamptz not null default now(),
  primary key (foyer_id, user_id)
);
create index membres_user on public.membres(user_id);
create table public.invitations (
  foyer_id uuid not null references public.foyers(id) on delete cascade,
  email text not null,
  invite_par uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (foyer_id, email)
);

-- 3. Votre foyer et ses membres -----------------------------------------------------
do $$
declare f uuid; proprio uuid;
begin
  select id into proprio from auth.users where lower(email) = 'evri-profetta7@live.be';
  if proprio is null then raise exception 'Compte evri-profetta7@live.be introuvable : rien n''a été changé.'; end if;
  insert into public.foyers(nom) values ('Maison') returning id into f;
  insert into public.membres(foyer_id, user_id, role) values (f, proprio, 'proprio');
  insert into public.membres(foyer_id, user_id, role, created_at)
    select f, id, 'membre', coalesce(created_at, now()) from auth.users where id <> proprio;
  -- 4. Toutes les lignes existantes appartiennent à ce foyer
  alter table public.docs add column foyer_id uuid;
  execute format('update public.docs set foyer_id = %L', f);
end $$;

alter table public.docs alter column foyer_id set not null;
alter table public.docs add constraint docs_foyer_fk foreign key (foyer_id) references public.foyers(id) on delete cascade;

-- Clé : (foyer, collection, id) à la place de (collection, id)
do $$
declare c text;
begin
  select conname into c from pg_constraint where conrelid = 'public.docs'::regclass and contype = 'p';
  if c is not null then execute format('alter table public.docs drop constraint %I', c); end if;
end $$;
alter table public.docs add primary key (foyer_id, collection, id);

-- 5. Fonctions --------------------------------------------------------------------
create or replace function public.mes_foyers() returns setof uuid
language sql stable security definer set search_path = public as $$
  select foyer_id from public.membres where user_id = auth.uid()
$$;
create or replace function public.est_proprio(f uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.membres where foyer_id = f and user_id = auth.uid() and role = 'proprio')
$$;

-- 6. Règles : on ne voit et ne touche que son foyer -------------------------------
do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'docs' loop
    execute format('drop policy %I on public.docs', p.policyname);
  end loop;
end $$;

alter table public.foyers enable row level security;
alter table public.membres enable row level security;
alter table public.invitations enable row level security;
alter table public.docs enable row level security;

create policy "foyer : lecture" on public.foyers for select to authenticated using (id in (select public.mes_foyers()));
create policy "foyer : renommer" on public.foyers for update to authenticated using (public.est_proprio(id)) with check (public.est_proprio(id));
create policy "membres : lecture" on public.membres for select to authenticated using (foyer_id in (select public.mes_foyers()));
create policy "invitations : lecture" on public.invitations for select to authenticated using (foyer_id in (select public.mes_foyers()));
create policy "docs : lecture" on public.docs for select to authenticated using (foyer_id in (select public.mes_foyers()));
create policy "docs : ajout" on public.docs for insert to authenticated with check (foyer_id in (select public.mes_foyers()));
create policy "docs : modification" on public.docs for update to authenticated using (foyer_id in (select public.mes_foyers())) with check (foyer_id in (select public.mes_foyers()));
create policy "docs : suppression" on public.docs for delete to authenticated using (foyer_id in (select public.mes_foyers()));

revoke all on public.foyers, public.membres, public.invitations, public.docs from anon;
grant select, update on public.foyers to authenticated;
grant select on public.membres, public.invitations to authenticated;
grant select, insert, update, delete on public.docs to authenticated;

-- 7. Nouveaux comptes, invitations, suppression de compte ----------------------------
create or replace function public.nouveau_compte() returns trigger
language plpgsql security definer set search_path = public as $$
declare f uuid; n int := 0;
begin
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
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.nouveau_compte();
revoke all on function public.nouveau_compte() from public, anon, authenticated;

create or replace function public.inviter(adresse text) returns text
language plpgsql security definer set search_path = public as $$
declare f uuid; u uuid;
begin
  select foyer_id into f from public.membres where user_id = auth.uid() and role = 'proprio' limit 1;
  if f is null then raise exception 'Seul le propriétaire du foyer peut inviter.'; end if;
  adresse := lower(trim(adresse));
  if adresse !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Adresse e-mail invalide.'; end if;
  select id into u from auth.users where lower(email) = adresse;
  if u is not null and exists(select 1 from public.membres where user_id = u) then
    raise exception 'Cette personne a déjà un compte HomeSoon.';
  end if;
  insert into public.invitations(foyer_id, email, invite_par) values (f, adresse, auth.uid()) on conflict do nothing;
  return 'invite';
end $$;

create or replace function public.supprimer_mon_compte() returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); f uuid; h uuid;
begin
  if u is null then raise exception 'Non connecté.'; end if;
  for f in select foyer_id from public.membres where user_id = u and role = 'proprio' loop
    if not exists(select 1 from public.membres where foyer_id = f and role = 'proprio' and user_id <> u) then
      select user_id into h from public.membres where foyer_id = f and user_id <> u order by created_at limit 1;
      if h is null then delete from public.foyers where id = f;
      else update public.membres set role = 'proprio' where foyer_id = f and user_id = h; end if;
    end if;
  end loop;
  delete from auth.users where id = u;
end $$;

revoke all on function public.inviter(text), public.supprimer_mon_compte(), public.mes_foyers(), public.est_proprio(uuid) from public, anon;
grant execute on function public.inviter(text), public.supprimer_mon_compte(), public.mes_foyers(), public.est_proprio(uuid) to authenticated;

-- 8. Contrôle final : le nombre de lignes doit être identique à la copie de sécurité
do $$
begin
  if (select count(*) from public.docs) <> (select count(*) from public.docs_sauvegarde_20261206)
     or exists(select 1 from public.docs where foyer_id is null) then
    raise exception 'Contrôle échoué : rien n''a été changé.';
  end if;
end $$;

commit;

-- Résultat à m'envoyer en capture :
select (select count(*) from public.docs) as lignes,
       (select count(*) from public.docs_sauvegarde_20261206) as lignes_sauvegarde,
       (select count(*) from public.foyers) as foyers,
       (select string_agg(u.email || ' (' || m.role || ')', ', ' order by m.role desc) from public.membres m join auth.users u on u.id = m.user_id) as membres;
