-- HomeSoon : le bilan du lundi (SoonAi félicite pour ce qui a été fait la semaine passée).
-- À lancer APRÈS durcissement.sql, et AVANT de redéployer la fonction « rappels ». Peut être relancé sans risque.
-- Le bilan voyage avec le rappel du lundi (même ligne, mêmes règles d'accès) mais part dans sa propre notification.
alter table public.rappels add column if not exists bilan_titre text not null default '';
alter table public.rappels add column if not exists bilan_corps text not null default '';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'rappels_bilan_tailles') then
    alter table public.rappels add constraint rappels_bilan_tailles check (length(bilan_titre) <= 200 and length(bilan_corps) <= 1000);
  end if;
end $$;
-- L'API de Supabase relit tout de suite les colonnes.
notify pgrst, 'reload schema';
