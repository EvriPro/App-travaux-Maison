"""Notifications et photos : chacun ne voit et ne touche que son foyer (Postgres local qui imite Supabase)."""
import subprocess,sys
A='00000000-0000-0000-0000-0000000000a1';B='00000000-0000-0000-0000-0000000000b1'
def q(sql,user=None,role='authenticated'):
    pre="" if role is None else f"select set_config('request.jwt.claim.sub','{user or ''}',false); set role {role};"
    p=subprocess.run(['psql','-h','/tmp','-p','5499','-U','postgres','-qtA','-v','ON_ERROR_STOP=1','-c',pre+sql],capture_output=True,text=True)
    return p.returncode==0,(p.stdout.strip().splitlines() or [''])[-1],p.stderr.strip()
su=lambda s:q(s,None,None)
res=[]
def check(n,c,info=''):c=bool(c);res.append(c);print(('  ok  ' if c else 'FAIL  ')+n+('' if c else f'  [{info}]'))
su(f"delete from storage.objects; delete from public.rappels; delete from public.abonnements; delete from auth.users where id in ('{A}','{B}'); insert into auth.users(id,email) values ('{A}','ra@test.be'),('{B}','rb@test.be')")
fa=q("select foyer_id from membres",A)[1];fb=q("select foyer_id from membres",B)[1]
check('deux foyers distincts',fa and fb and fa!=fb)
# abonnements
check('A s’abonne pour son foyer',q(f"insert into abonnements(endpoint,foyer_id,personne,p256dh,auth) values ('https://fcm.googleapis.com/fcm/send/a','{fa}','Alex','k','s')",A)[0])
check('l’abonnement de A est bien à A',su("select user_id from abonnements where endpoint='https://fcm.googleapis.com/fcm/send/a'")[1]==A)
check('B ne voit pas l’abonnement de A',q("select count(*) from abonnements",B)[1]=='0')
check('B ne peut pas s’abonner au foyer de A',not q(f"insert into abonnements(endpoint,foyer_id,p256dh,auth) values ('https://fcm.googleapis.com/fcm/send/b','{fa}','k','s')",B)[0])
check('B ne peut pas se faire passer pour A',not q(f"insert into abonnements(endpoint,user_id,foyer_id,p256dh,auth) values ('https://fcm.googleapis.com/fcm/send/b2','{A}','{fb}','k','s')",B)[0])
q("delete from abonnements",B)
check('B ne peut pas supprimer l’abonnement de A',su("select count(*) from abonnements")[1]=='1')
check('un visiteur non connecté ne voit aucun abonnement',not q("select count(*) from abonnements",None,'anon')[0])
# rappels
check('A prépare le rappel de demain',q(f"insert into rappels(foyer_id,personne,jour,titre,corps) values ('{fa}','Alex',current_date+1,'2 h de chantier','Poser les plinthes')",A)[0])
check('A ne peut pas créer un rappel déjà marqué envoyé',not q(f"insert into rappels(foyer_id,personne,jour,titre,envoye_le) values ('{fa}','Alex',current_date+2,'x',now())",A)[0])
check('A met à jour le rappel (même jour, même personne)',q(f"insert into rappels(foyer_id,personne,jour,titre,corps) values ('{fa}','Alex',current_date+1,'3 h de chantier','Poncer') on conflict (foyer_id,personne,jour) do update set titre=excluded.titre,corps=excluded.corps",A)[0] and su("select titre from rappels")[1]=='3 h de chantier')
check('B ne voit pas les rappels de A',q("select count(*) from rappels",B)[1]=='0')
check('B ne peut pas écrire un rappel dans le foyer de A',not q(f"insert into rappels(foyer_id,jour,titre) values ('{fa}',current_date,'pirate')",B)[0])
q("update rappels set titre='pirate'",B);q("delete from rappels",B)
check('B ne peut ni modifier ni effacer les rappels de A',su("select titre from rappels")[1]=='3 h de chantier')
check('le bilan du lundi s’enregistre avec le rappel',q(f"insert into rappels(foyer_id,personne,jour,titre,bilan_titre,bilan_corps) values ('{fa}','Alex',current_date+1,'3 h de chantier','Bravo Alex !','Poncer') on conflict (foyer_id,personne,jour) do update set bilan_titre=excluded.bilan_titre,bilan_corps=excluded.bilan_corps",A)[0] and su("select bilan_titre from rappels")[1]=='Bravo Alex !')
check('un bilan trop long est refusé',not q(f"update rappels set bilan_corps=repeat('x',1001) where foyer_id='{fa}'",A)[0])
# photos
su("insert into storage.buckets(id,name) values ('photos','photos') on conflict do nothing")
check('A range une photo dans son foyer',q(f"insert into storage.objects(bucket_id,name) values ('photos','{fa}/t1/1.jpg')",A)[0])
check('A voit sa photo',q("select count(*) from storage.objects",A)[1]=='1')
check('B ne voit pas la photo de A',q("select count(*) from storage.objects",B)[1]=='0')
check('B ne peut pas déposer une photo dans le foyer de A',not q(f"insert into storage.objects(bucket_id,name) values ('photos','{fa}/t1/2.jpg')",B)[0])
check('une photo hors dossier de foyer est refusée',not q("insert into storage.objects(bucket_id,name) values ('photos','vrac.jpg')",A)[0])
q("delete from storage.objects",B)
check('B ne peut pas effacer la photo de A',su("select count(*) from storage.objects")[1]=='1')
check('un visiteur non connecté ne voit aucune photo',q("select count(*) from storage.objects",None,'anon')[1] in ('0',''))
# suppression du compte
ok,_,e=q("select supprimer_mon_compte()",A)
check('A supprime son compte : abonnements et rappels effacés',ok and su("select count(*) from abonnements")[1]=='0' and su("select count(*) from rappels")[1]=='0',e)
q("select supprimer_mon_compte()",B)
print(f"\n{sum(res)}/{len(res)} tests réussis");sys.exit(0 if all(res) else 1)
