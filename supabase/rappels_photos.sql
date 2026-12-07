-- HomeSoon : notifications du matin et photos des travaux.
-- À lancer APRÈS foyers.sql. Peut être relancé sans risque (rien n'est effacé).

-- 1. Notifications ---------------------------------------------------------------
-- Un abonnement = un téléphone (ou un ordinateur) qui a accepté les notifications.
create table if not exists public.abonnements (
  endpoint   text primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  foyer_id   uuid not null references public.foyers(id) on delete cascade,
  personne   text not null default '',          -- le Homie pour qui on envoie ('' = tout le monde)
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
create index if not exists abonnements_foyer on public.abonnements(foyer_id, personne);

-- Le message de chaque jour, préparé par HomeSoon quand quelqu'un du foyer l'ouvre.
create table if not exists public.rappels (
  foyer_id   uuid not null references public.foyers(id) on delete cascade,
  personne   text not null default '',
  jour       date not null,
  titre      text not null,
  corps      text not null default '',
  envoye_le  timestamptz,
  updated_at timestamptz not null default now(),
  primary key (foyer_id, personne, jour)
);
create index if not exists rappels_jour on public.rappels(jour) where envoye_le is null;

alter table public.abonnements enable row level security;
alter table public.rappels enable row level security;

drop policy if exists "abonnements : les miens" on public.abonnements;
create policy "abonnements : les miens" on public.abonnements for select to authenticated
  using (user_id = auth.uid());
drop policy if exists "abonnements : ajout" on public.abonnements;
create policy "abonnements : ajout" on public.abonnements for insert to authenticated
  with check (user_id = auth.uid() and foyer_id in (select public.mes_foyers()));
drop policy if exists "abonnements : modification" on public.abonnements;
create policy "abonnements : modification" on public.abonnements for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and foyer_id in (select public.mes_foyers()));
drop policy if exists "abonnements : suppression" on public.abonnements;
create policy "abonnements : suppression" on public.abonnements for delete to authenticated
  using (user_id = auth.uid());

drop policy if exists "rappels : lecture" on public.rappels;
create policy "rappels : lecture" on public.rappels for select to authenticated
  using (foyer_id in (select public.mes_foyers()));
drop policy if exists "rappels : ajout" on public.rappels;
create policy "rappels : ajout" on public.rappels for insert to authenticated
  with check (foyer_id in (select public.mes_foyers()) and envoye_le is null);
drop policy if exists "rappels : modification" on public.rappels;
create policy "rappels : modification" on public.rappels for update to authenticated
  using (foyer_id in (select public.mes_foyers())) with check (foyer_id in (select public.mes_foyers()));
drop policy if exists "rappels : suppression" on public.rappels;
create policy "rappels : suppression" on public.rappels for delete to authenticated
  using (foyer_id in (select public.mes_foyers()));

grant select, insert, update, delete on public.abonnements, public.rappels to authenticated;
revoke all on public.abonnements, public.rappels from anon;

-- 2. Photos -----------------------------------------------------------------------
-- Rangement privé : photos/<foyer>/<tâche>/<horodatage>.jpg, visibles seulement par le foyer.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "photos : lecture" on storage.objects;
create policy "photos : lecture" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] in (select f::text from public.mes_foyers() f));
drop policy if exists "photos : ajout" on storage.objects;
create policy "photos : ajout" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] in (select f::text from public.mes_foyers() f));
drop policy if exists "photos : suppression" on storage.objects;
create policy "photos : suppression" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] in (select f::text from public.mes_foyers() f));
