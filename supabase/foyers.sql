-- HomeSoon : un « foyer » par compte, chaque donnée appartient à un foyer.
-- À coller dans le SQL Editor d'un projet NEUF (HomeSoon Test). Ne pas lancer sur la prod :
-- la prod aura son propre script de bascule, qui rattache les données existantes.

create extension if not exists pgcrypto;

-- 1. Tables ------------------------------------------------------------------
create table if not exists public.foyers (
  id uuid primary key default gen_random_uuid(),
  nom text not null default 'Mon foyer',
  created_at timestamptz not null default now()
);

create table if not exists public.membres (
  foyer_id uuid not null references public.foyers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'membre' check (role in ('proprio','membre')),
  created_at timestamptz not null default now(),
  primary key (foyer_id, user_id)
);
create index if not exists membres_user on public.membres(user_id);

create table if not exists public.invitations (
  foyer_id uuid not null references public.foyers(id) on delete cascade,
  email text not null,
  invite_par uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (foyer_id, email)
);

create table if not exists public.docs (
  foyer_id uuid not null references public.foyers(id) on delete cascade,
  collection text not null,
  id text not null,
  data jsonb,
  updated_at timestamptz default now(),
  primary key (foyer_id, collection, id)
);

-- 2. Qui est dans quel foyer (fonction sûre, évite les boucles de règles) ------
create or replace function public.mes_foyers() returns setof uuid
language sql stable security definer set search_path = public as $$
  select foyer_id from public.membres where user_id = auth.uid()
$$;

create or replace function public.est_proprio(f uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.membres where foyer_id = f and user_id = auth.uid() and role = 'proprio')
$$;

-- 3. Règles : on ne voit et ne touche que son foyer -----------------------------
alter table public.foyers enable row level security;
alter table public.membres enable row level security;
alter table public.invitations enable row level security;
alter table public.docs enable row level security;

drop policy if exists "foyer : lecture" on public.foyers;
create policy "foyer : lecture" on public.foyers for select to authenticated
  using (id in (select public.mes_foyers()));
drop policy if exists "foyer : renommer" on public.foyers;
create policy "foyer : renommer" on public.foyers for update to authenticated
  using (public.est_proprio(id)) with check (public.est_proprio(id));

drop policy if exists "membres : lecture" on public.membres;
create policy "membres : lecture" on public.membres for select to authenticated
  using (foyer_id in (select public.mes_foyers()));

drop policy if exists "invitations : lecture" on public.invitations;
create policy "invitations : lecture" on public.invitations for select to authenticated
  using (foyer_id in (select public.mes_foyers()));

drop policy if exists "docs : lecture" on public.docs;
create policy "docs : lecture" on public.docs for select to authenticated
  using (foyer_id in (select public.mes_foyers()));
drop policy if exists "docs : ajout" on public.docs;
create policy "docs : ajout" on public.docs for insert to authenticated
  with check (foyer_id in (select public.mes_foyers()));
drop policy if exists "docs : modification" on public.docs;
create policy "docs : modification" on public.docs for update to authenticated
  using (foyer_id in (select public.mes_foyers())) with check (foyer_id in (select public.mes_foyers()));
drop policy if exists "docs : suppression" on public.docs;
create policy "docs : suppression" on public.docs for delete to authenticated
  using (foyer_id in (select public.mes_foyers()));

-- Rien pour les visiteurs non connectés.
revoke all on public.foyers, public.membres, public.invitations, public.docs from anon;
grant select, update on public.foyers to authenticated;
grant select on public.membres, public.invitations to authenticated;
grant select, insert, update, delete on public.docs to authenticated;

-- 4. À l'inscription : rejoindre le foyer qui t'a invité, sinon créer le tien ----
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
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.nouveau_compte();
revoke all on function public.nouveau_compte() from public, anon, authenticated;

-- 5. Actions appelées depuis HomeSoon -------------------------------------------
-- Inviter quelqu'un dans son foyer (réservé au proprio).
create or replace function public.inviter(adresse text) returns text
language plpgsql security definer set search_path = public as $$
declare f uuid; u uuid;
begin
  select foyer_id into f from public.membres where user_id = auth.uid() and role = 'proprio' limit 1;
  if f is null then raise exception 'Seul le propriétaire du foyer peut inviter.'; end if;
  adresse := lower(trim(adresse));
  if adresse !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Adresse e-mail invalide.'; end if;
  select id into u from auth.users where lower(email) = adresse;
  if u is not null then
    if exists(select 1 from public.membres where user_id = u) then
      raise exception 'Cette personne a déjà un compte HomeSoon.';
    end if;
  end if;
  insert into public.invitations(foyer_id, email, invite_par) values (f, adresse, auth.uid()) on conflict do nothing;
  return 'invite';
end $$;

-- Supprimer son compte. Si d'autres membres restent dans le foyer, le plus ancien
-- devient propriétaire et garde les chantiers ; sinon le foyer et ses données sont effacés.
create or replace function public.supprimer_mon_compte() returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); f uuid; h uuid;
begin
  if u is null then raise exception 'Non connecté.'; end if;
  for f in select foyer_id from public.membres where user_id = u and role = 'proprio' loop
    if not exists(select 1 from public.membres where foyer_id = f and role = 'proprio' and user_id <> u) then
      select user_id into h from public.membres where foyer_id = f and user_id <> u order by created_at limit 1;
      if h is null then
        delete from public.foyers where id = f;
      else
        update public.membres set role = 'proprio' where foyer_id = f and user_id = h;
      end if;
    end if;
  end loop;
  delete from auth.users where id = u;
end $$;

revoke all on function public.inviter(text), public.supprimer_mon_compte() from public, anon;
grant execute on function public.inviter(text), public.supprimer_mon_compte() to authenticated;
revoke all on function public.mes_foyers(), public.est_proprio(uuid) from public, anon;
grant execute on function public.mes_foyers(), public.est_proprio(uuid) to authenticated;

-- 6. Temps réel : HomeSoon se met à jour quand l'autre membre du foyer modifie quelque chose.
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when others then null; end $$;
