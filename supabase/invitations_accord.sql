-- HomeSoon : une invitation se propose, elle ne s'impose plus (11 déc. 2026, décidé avec l'utilisateur).
-- À lancer APRÈS durcissement.sql. Peut être relancé sans risque. N'efface aucune donnée existante.
--  1. À l'inscription, chacun reçoit son propre foyer. Une invitation en attente n'y fait plus entrer d'office
--     (sinon quelqu'un qui connaît ton adresse pourrait t'inviter avant ton inscription et voir tout ce que tu y mets).
--  2. HomeSoon montre l'invitation : « Rejoindre » (accepter_invitation) ou « Non merci » (refuser_invitation).
--  3. Une invitation est valable 14 jours ; la renvoyer remet le compteur à zéro. Le ménage de la nuit efface les vieilles.

-- 1. Inscription : son propre foyer, toujours -------------------------------------------------------------
create or replace function public.nouveau_compte() returns trigger
language plpgsql security definer set search_path = 'public' as $$
declare f uuid;
begin
  if new.email_confirmed_at is null then return new; end if;                              -- pas encore confirmée : on attend
  if exists (select 1 from public.membres where user_id = new.id) then return new; end if;  -- déjà un foyer
  insert into public.foyers(nom) values ('Mon foyer') returning id into f;
  insert into public.membres(foyer_id, user_id, role) values (f, new.id, 'proprio');
  return new;
end $$;
revoke execute on function public.nouveau_compte() from public, anon, authenticated;

-- 2. Inviter : renvoyer une invitation la prolonge de 14 jours ---------------------------------------------
create or replace function public.inviter(adresse text) returns text
language plpgsql security definer set search_path = public as $$
declare f uuid; u uuid;
begin
  select foyer_id into f from public.membres where user_id = auth.uid() and role = 'proprio' order by created_at limit 1;
  if f is null then raise exception 'Seul le propriétaire du foyer peut inviter.'; end if;
  adresse := lower(trim(coalesce(adresse, '')));
  if length(adresse) > 254 or adresse !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Adresse e-mail invalide.'; end if;
  if (select count(*) from public.invitations where foyer_id = f and email <> adresse) >= 20 then
    raise exception 'Trop d’invitations en attente : annule celles qui ne servent plus.';
  end if;
  select id into u from auth.users where lower(email) = adresse;
  if u is not null and exists(select 1 from public.membres where user_id = u and foyer_id = f) then
    raise exception 'Cette personne fait déjà partie de ton foyer.';
  end if;
  insert into public.invitations(foyer_id, email, invite_par) values (f, adresse, auth.uid())
    on conflict (foyer_id, email) do update set created_at = now(), invite_par = excluded.invite_par;
  return 'invite';
end $$;
revoke all on function public.inviter(text) from public, anon;
grant execute on function public.inviter(text) to authenticated;

-- 3. Mes invitations (celles reçues à mon adresse confirmée, de moins de 14 jours) ---------------------------
create or replace function public.mes_invitations()
returns table (foyer_id uuid, foyer text, par text, expire date)
language sql stable security definer set search_path = '' as $$
  select i.foyer_id, f.nom, coalesce(p.email::text, ''), (i.created_at + interval '14 days')::date
  from public.invitations i
  join public.foyers f on f.id = i.foyer_id
  join auth.users moi on moi.id = auth.uid() and moi.email_confirmed_at is not null and lower(moi.email) = i.email
  left join auth.users p on p.id = i.invite_par
  where i.created_at > now() - interval '14 days'
    and not exists (select 1 from public.membres m where m.foyer_id = i.foyer_id and m.user_id = auth.uid())
  order by i.created_at desc
$$;

-- Rejoindre : on quitte son foyer actuel s'il n'y a personne d'autre (il est alors effacé avec ce qu'il contient).
create or replace function public.accepter_invitation(f uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); mail text; g uuid;
begin
  if u is null then raise exception 'Non connecté.'; end if;
  select lower(email) into mail from auth.users where id = u and email_confirmed_at is not null;
  if mail is null or not exists (select 1 from public.invitations where foyer_id = f and email = mail
                                 and created_at > now() - interval '14 days') then
    raise exception 'Cette invitation n’existe plus : demande à la personne de t’inviter de nouveau.';
  end if;
  perform public.verrouiller_mes_foyers(u);
  perform 1 from public.foyers where id = f for update;
  for g in select foyer_id from public.membres where user_id = u and foyer_id <> f loop
    if exists (select 1 from public.membres where foyer_id = g and user_id <> u) then
      raise exception 'Tu fais partie d’un foyer avec d’autres personnes : quitte-le d’abord (Mon foyer › Quitter ce foyer).';
    end if;
    delete from public.foyers where id = g;
  end loop;
  insert into public.membres(foyer_id, user_id, role) values (f, u, 'membre') on conflict do nothing;
  delete from public.invitations where email = mail;
end $$;

create or replace function public.refuser_invitation(f uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.invitations i using auth.users u
  where u.id = auth.uid() and i.foyer_id = f and i.email = lower(u.email)
$$;

revoke all on function public.mes_invitations(), public.accepter_invitation(uuid), public.refuser_invitation(uuid) from public, anon;
grant execute on function public.mes_invitations(), public.accepter_invitation(uuid), public.refuser_invitation(uuid) to authenticated;

-- 4. Ménage de la nuit : en plus, les invitations de plus de 14 jours ----------------------------------------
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
end $$;
revoke execute on function public.entretien_nuit() from public, anon, authenticated;
