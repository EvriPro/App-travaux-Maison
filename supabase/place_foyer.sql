-- HomeSoon : une place maximale par foyer (17 déc. 2026, tests exploratoires n° 2).
-- À lancer APRÈS invitations_accord.sql. Peut être relancé sans risque. N'efface aucune donnée existante.
--
-- Ce que les tests ont montré (base locale) : un seul compte pouvait écrire 57 Mo en une requête (300 fiches de 200 Ko),
-- donc remplir en quelques secondes les 500 Mo de l'offre gratuite, partagés par TOUS les foyers (HomeSoon ne pourrait
-- plus rien enregistrer pour personne). Pareil pour les photos (1 Go pour tout le monde), les rappels et les appareils
-- abonnés aux notifications. La copie de la nuit (14 jours) multipliait encore la place prise.
--
--  1. Fiches (docs) + corbeille : 5 Mo et 5 000 fiches au plus par foyer (un vrai foyer en utilise bien moins de 1 Mo).
--     Un compteur tenu à jour à chaque écriture (homesoon_prive.place) : rapide, et juste même avec deux écritures en même temps.
--     Il est tenu APRÈS l'écriture (triggers « after ») : un « upsert » qui finit en modification n'est compté qu'une fois.
--     La corbeille ne bloque jamais une suppression : quand elle déborde, ses plus vieilles fiches partent.
--  2. Photos : 300 par foyer, 2 Mo chacune (HomeSoon les réduit à environ 0,5 Mo avant l'envoi).
--  3. Rappels du matin : 2 000 lignes par foyer ; appareils abonnés aux notifications : 10 par compte.
--  4. Le ménage de la nuit recompte la place de chaque foyer (au cas où).

create schema if not exists homesoon_prive;
revoke all on schema homesoon_prive from public, anon, authenticated;

-- 1. Fiches et corbeille ----------------------------------------------------------------------------------
create table if not exists homesoon_prive.place (
  foyer_id uuid primary key references public.foyers(id) on delete cascade,
  octets bigint not null default 0,      -- fiches + corbeille, mesurées en texte (même mesure à l'ajout et au retrait)
  fiches integer not null default 0      -- fiches (sans la corbeille)
);
revoke all on homesoon_prive.place from public, anon, authenticated;

create or replace function homesoon_prive.place_max_octets() returns bigint language sql immutable as $$ select 5242880::bigint $$;
create or replace function homesoon_prive.place_max_fiches() returns integer language sql immutable as $$ select 5000 $$;

-- Ajoute (ou retire) de la place à un foyer ; renvoie la place prise ensuite.
create or replace function homesoon_prive.place_ajouter(f uuid, o bigint, n integer)
returns homesoon_prive.place language plpgsql security definer set search_path = '' as $$
declare p homesoon_prive.place;
begin
  if f is null or not exists (select 1 from public.foyers where id = f) then return null; end if;
  insert into homesoon_prive.place as x (foyer_id, octets, fiches) values (f, greatest(o, 0), greatest(n, 0))
    on conflict (foyer_id) do update set octets = greatest(x.octets + o, 0), fiches = greatest(x.fiches + n, 0)
    returning * into p;
  return p;
end $$;

create or replace function public.docs_place() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p homesoon_prive.place; t_new bigint; t_old bigint;
begin
  t_new := case when tg_op <> 'DELETE' then coalesce(octet_length(new.data::text), 0) + octet_length(new.id) end;
  t_old := case when tg_op <> 'INSERT' then coalesce(octet_length(old.data::text), 0) + octet_length(old.id) end;
  if tg_op = 'DELETE' then
    perform homesoon_prive.place_ajouter(old.foyer_id, -t_old, -1);
    return null;
  end if;
  if tg_op = 'UPDATE' and old.foyer_id is distinct from new.foyer_id then
    perform homesoon_prive.place_ajouter(old.foyer_id, -t_old, -1);
    p := homesoon_prive.place_ajouter(new.foyer_id, t_new, 1);
  elsif tg_op = 'UPDATE' then
    p := homesoon_prive.place_ajouter(new.foyer_id, t_new - t_old, 0);
  else
    p := homesoon_prive.place_ajouter(new.foyer_id, t_new, 1);
  end if;
  -- Seules les écritures faites depuis HomeSoon (une personne connectée) sont limitées, et seulement si elles grossissent.
  if auth.uid() is not null and p is not null and (tg_op = 'INSERT' or t_new > t_old or old.foyer_id is distinct from new.foyer_id) then
    if p.fiches > homesoon_prive.place_max_fiches() then
      raise exception 'Ton foyer a atteint le nombre maximal de fiches (%). Supprime ce qui ne sert plus, puis vide la corbeille.', homesoon_prive.place_max_fiches()
        using errcode = '54000';
    end if;
    if p.octets > homesoon_prive.place_max_octets() then
      -- d'abord faire de la place dans la corbeille (ses plus vieilles fiches), puis seulement refuser
      perform homesoon_prive.corbeille_faire_place(new.foyer_id);
      if (select octets from homesoon_prive.place where foyer_id = new.foyer_id) > homesoon_prive.place_max_octets() then
        raise exception 'Ton foyer a atteint sa place maximale (5 Mo). Supprime ce qui ne sert plus, puis vide la corbeille.'
          using errcode = '54000';
      end if;
    end if;
  end if;
  return null;
end $$;

create or replace function public.corbeille_place() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    perform homesoon_prive.place_ajouter(old.foyer_id, -(coalesce(octet_length(old.data::text), 0) + octet_length(old.id)), 0);
    return null;
  end if;
  perform homesoon_prive.place_ajouter(new.foyer_id, coalesce(octet_length(new.data::text), 0) + octet_length(new.id), 0);
  perform homesoon_prive.corbeille_faire_place(new.foyer_id);   -- la corbeille déborde : ses plus vieilles fiches partent
  return null;
end $$;

-- La corbeille déborde : ses plus vieilles fiches partent (jamais les fiches en service).
create or replace function homesoon_prive.corbeille_faire_place(f uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r record; reste bigint;
begin
  select octets - homesoon_prive.place_max_octets() into reste from homesoon_prive.place where foyer_id = f;
  if reste is null or reste <= 0 then return; end if;
  for r in select collection, id, supprime_le, coalesce(octet_length(data::text), 0) + octet_length(id) as t
           from public.corbeille where foyer_id = f order by supprime_le loop
    exit when reste <= 0;
    delete from public.corbeille where foyer_id = f and collection = r.collection and id = r.id and supprime_le = r.supprime_le;
    reste := reste - r.t;
  end loop;
end $$;

revoke execute on function homesoon_prive.place_ajouter(uuid, bigint, integer), homesoon_prive.corbeille_faire_place(uuid),
  public.docs_place(), public.corbeille_place() from public, anon, authenticated;

drop trigger if exists docs_place on public.docs;
create trigger docs_place after insert or update or delete on public.docs for each row execute function public.docs_place();
drop trigger if exists corbeille_place on public.corbeille;
create trigger corbeille_place after insert or delete on public.corbeille for each row execute function public.corbeille_place();
drop trigger if exists corbeille_apres_ajout on public.corbeille;

-- Recompter tout (à l'installation et chaque nuit)
create or replace function homesoon_prive.place_recompter() returns void
language sql security definer set search_path = '' as $$
  insert into homesoon_prive.place (foyer_id, octets, fiches)
  select f.id,
    coalesce((select sum(coalesce(octet_length(d.data::text), 0) + octet_length(d.id)) from public.docs d where d.foyer_id = f.id), 0)
      + coalesce((select sum(coalesce(octet_length(c.data::text), 0) + octet_length(c.id)) from public.corbeille c where c.foyer_id = f.id), 0),
    (select count(*) from public.docs d where d.foyer_id = f.id)
  from public.foyers f
  on conflict (foyer_id) do update set octets = excluded.octets, fiches = excluded.fiches
$$;
revoke execute on function homesoon_prive.place_recompter() from public, anon, authenticated;
select homesoon_prive.place_recompter();

-- 2. Photos : 300 par foyer, 2 Mo chacune -------------------------------------------------------------------
update storage.buckets set file_size_limit = 2097152 where id = 'photos';

create or replace function public.photos_place_ok(dossier text) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select count(*) from storage.objects o
          where o.bucket_id = 'photos' and (storage.foldername(o.name))[1] = dossier) < 300
$$;
revoke all on function public.photos_place_ok(text) from public, anon;
grant execute on function public.photos_place_ok(text) to authenticated;

drop policy if exists "photos : ajout" on storage.objects;
create policy "photos : ajout" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos'
    and (storage.foldername(name))[1] in (select f::text from public.mes_foyers() f)
    and public.photos_place_ok((storage.foldername(name))[1]));

-- 3. Rappels et appareils abonnés ------------------------------------------------------------------------------
create or replace function public.rappels_limite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null
     and not exists (select 1 from public.rappels where foyer_id = new.foyer_id and personne = new.personne and jour = new.jour)
     and (select count(*) from public.rappels where foyer_id = new.foyer_id) >= 2000 then
    raise exception 'Trop de rappels pour ce foyer.' using errcode = '54000';
  end if;
  return new;
end $$;
revoke execute on function public.rappels_limite() from public, anon, authenticated;
drop trigger if exists rappels_limite on public.rappels;
create trigger rappels_limite before insert on public.rappels for each row execute function public.rappels_limite();

create or replace function public.abonnements_limite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null
     and not exists (select 1 from public.abonnements where endpoint = new.endpoint)
     and (select count(*) from public.abonnements where user_id = new.user_id) >= 10 then
    raise exception 'Trop d’appareils abonnés aux notifications pour ce compte : désactive-les sur un ancien appareil.' using errcode = '54000';
  end if;
  return new;
end $$;
revoke execute on function public.abonnements_limite() from public, anon, authenticated;
drop trigger if exists abonnements_limite on public.abonnements;
create trigger abonnements_limite before insert on public.abonnements for each row execute function public.abonnements_limite();
create index if not exists abonnements_user on public.abonnements(user_id);

-- 4. Ménage de la nuit : en plus, recompter la place de chaque foyer ---------------------------------------------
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
  delete from public.invitations where created_at < now() - interval '14 days';
  delete from public.foyers f where f.created_at < now() - interval '1 day'
    and not exists (select 1 from public.membres m where m.foyer_id = f.id);
  perform homesoon_prive.place_recompter();
end $$;
revoke execute on function public.entretien_nuit() from public, anon, authenticated;
