-- HomeSoon : clés VAPID des notifications, gardées dans le coffre de la base (vault) plutôt que dans les secrets
-- de la fonction. La fonction « rappels » les lit avec cles_vapid(), réservée à service_role.
-- Créer une paire (ex. npx web-push generate-vapid-keys), coller la clé publique dans index.html (const VAPID)
-- et remplacer CLE_PRIVEE / CLE_PUBLIQUE ci-dessous. Ne jamais committer la clé privée.
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'homesoon_vapid_private') then
    perform vault.create_secret('CLE_PRIVEE', 'homesoon_vapid_private', 'Clé privée VAPID des notifications HomeSoon');
    perform vault.create_secret('CLE_PUBLIQUE', 'homesoon_vapid_public', 'Clé publique VAPID des notifications HomeSoon (la même est dans index.html)');
  end if;
end $$;

create or replace function public.cles_vapid() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'public', (select decrypted_secret from vault.decrypted_secrets where name = 'homesoon_vapid_public'),
    'private', (select decrypted_secret from vault.decrypted_secrets where name = 'homesoon_vapid_private'))
$$;
revoke all on function public.cles_vapid() from public, anon, authenticated;
grant execute on function public.cles_vapid() to service_role;
