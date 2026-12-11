"""Corbeille, copie de la nuit, foyer (retirer, quitter), journal d'erreurs, invitation confirmée (Postgres local qui imite Supabase).
Préparer : shim.sql, foyers.sql, storageshim.sql, rappels_photos.sql, notifications_fuseau.sql, securite_fiabilite.sql."""
import subprocess,sys
A='00000000-0000-0000-0000-0000000000a7';B='00000000-0000-0000-0000-0000000000b7';C='00000000-0000-0000-0000-0000000000c7';X='00000000-0000-0000-0000-0000000000d7'
def q(sql,user=None,role='authenticated'):
    pre="" if role is None else f"select set_config('request.jwt.claim.sub','{user or ''}',false); set role {role};"
    p=subprocess.run(['psql','-h','/tmp','-p','5499','-U','postgres','-qtA','-v','ON_ERROR_STOP=1','-c',pre+sql],capture_output=True,text=True)
    return p.returncode==0,(p.stdout.strip().splitlines() or [''])[-1],p.stderr.strip()
res=[]
def check(n,c,info=''):c=bool(c);res.append(c);print(('  ok  ' if c else 'FAIL  ')+n+('' if c else f'  [{info}]'))
def su(sql):return q(sql,None,None)
su(f"truncate public.foyers cascade; truncate homesoon_prive.sauvegardes; delete from public.erreurs; delete from auth.users where id in ('{A}','{B}','{C}','{X}'); insert into auth.users(id,email) values ('{A}','sa@test.be'),('{B}','sb@test.be')")
fa=q("select mon_foyer()",A)[1];fb=q("select mon_foyer()",B)[1]
# --- corbeille
q(f"insert into docs(foyer_id,collection,id,data) values ('{fa}','tasks','t1','{{\"titre\":\"Poser le parquet\"}}'),('{fa}','tasks','t2','{{\"titre\":\"Peindre\"}}')",A)
check('supprimer une tâche',q("delete from docs where id='t1'",A)[0])
check('la tâche supprimée est dans la corbeille du foyer',q("select data->>'titre' from corbeille where id='t1'",A)[1]=='Poser le parquet')
check('un autre foyer ne voit pas cette corbeille',q("select count(*) from corbeille",B)[1]=='0')
check('on ne peut pas glisser quelque chose dans la corbeille',not q(f"insert into corbeille(foyer_id,collection,id,data) values ('{fa}','tasks','zz','{{}}')",A)[0])
check('un autre foyer ne peut pas vider cette corbeille',q("delete from corbeille",B)[0] and su("select count(*) from corbeille")[1]=='1')
check('remettre la tâche : elle sort de la corbeille',q(f"insert into docs(foyer_id,collection,id,data) values ('{fa}','tasks','t1','{{\"titre\":\"Poser le parquet\"}}')",A)[0] and su("select count(*) from corbeille")[1]=='0')
q("delete from docs where id='t2'",A)
check('vider un élément de sa corbeille',q("delete from corbeille where id='t2'",A)[0] and su("select count(*) from corbeille")[1]=='0')
# --- copie de la nuit
check('l’app ne peut pas lancer la copie de la nuit',not q("select entretien_nuit()",A)[0])
check('l’app ne peut pas lire les copies',not q("select count(*) from homesoon_prive.sauvegardes",A)[0])
su("insert into public.erreurs(user_id,ou,message,quand) values (null,'vieux','x',now()-interval '40 days')")
q("delete from docs where id='t1'",A);su("update corbeille set supprime_le=now()-interval '31 days'")
ok,_,e=su("select entretien_nuit()")
check('copie de la nuit faite (toutes les fiches de tous les foyers)',ok and su("select count(*) from homesoon_prive.sauvegardes where jour=current_date")[1]==su("select count(*) from docs")[1],e)
check('relancer la copie le même jour ne double rien',su("select entretien_nuit()")[0] and su("select count(*) from homesoon_prive.sauvegardes where jour=current_date")[1]==su("select count(*) from docs")[1])
check('ménage : corbeille de plus de 30 jours et vieilles erreurs effacées',su("select count(*) from corbeille")[1]=='0' and su("select count(*) from erreurs where ou='vieux'")[1]=='0')
# --- foyer
q("select inviter('sc@test.be')",A)
su(f"insert into auth.users(id,email,email_confirmed_at) values ('{C}','sc@test.be',null)")
check('invitation : rien tant que l’adresse n’est pas confirmée',su(f"select count(*) from membres where user_id='{C}'")[1]=='0' and su("select count(*) from invitations")[1]=='1')
su(f"update auth.users set email_confirmed_at=now() where id='{C}'")
check('invitation : adresse confirmée, la personne la voit mais ne rejoint pas d’office',q("select mon_foyer()",C)[1] not in ('',fa) and q("select count(*) from mes_invitations()",C)[1]=='1')
check('invitation : la personne accepte et rejoint le foyer',q(f"select accepter_invitation('{fa}')",C)[0] and q("select mon_foyer()",C)[1]==fa)
check('la liste du foyer montre les 2 personnes, avec leur adresse',q("select string_agg(email||':'||role||':'||moi,',') from membres_du_foyer()",A)[1]=='sa@test.be:proprio:true,sc@test.be:membre:false')
check('un autre foyer ne voit pas ces personnes',q("select count(*) from membres_du_foyer()",B)[1]=='1')
check('un simple membre ne peut retirer personne',not q(f"select retirer_membre('{A}')",C)[0])
check('B ne peut pas retirer quelqu’un du foyer de A',not q(f"select retirer_membre('{C}')",B)[0])
check('le propriétaire ne se retire pas lui-même',not q(f"select retirer_membre('{A}')",A)[0])
su(f"insert into public.abonnements(endpoint,foyer_id,personne,p256dh,auth,user_id) values ('https://fcm.googleapis.com/fcm/send/c','{fa}','','p','a','{C}')")
ok,_,e=q(f"select retirer_membre('{C}')",A)
check('le propriétaire retire C',ok,e)
fc=q("select mon_foyer()",C)[1]
check('C n’a plus accès aux chantiers de A, et reçoit un foyer vide à lui',fc and fc!=fa and q("select count(*) from docs",C)[1]=='0' and q("select role from membres",C)[1]=='proprio')
check('les notifications de C pour le foyer de A sont coupées',su("select count(*) from abonnements where endpoint='https://fcm.googleapis.com/fcm/send/c'")[1]=='0')
check('un non connecté ne peut rien faire',not q("select membres_du_foyer()",None,'anon')[0] and not q(f"select retirer_membre('{C}')",None,'anon')[0] and not q("select quitter_foyer()",None,'anon')[0])
q("select inviter('sx@test.be')",A)
check('un simple membre ne peut pas annuler une invitation',q("delete from invitations",C)[0] and su("select count(*) from invitations")[1]=='1')
check('le propriétaire annule son invitation',q("delete from invitations where email='sx@test.be'",A)[0] and su("select count(*) from invitations")[1]=='0')
check('seul dans son foyer : rien à quitter',not q("select quitter_foyer()",B)[0])
q("select inviter('sx@test.be')",A);su(f"insert into auth.users(id,email) values ('{X}','sx@test.be')");q(f"select accepter_invitation('{fa}')",X)
ok,_,e=q("select quitter_foyer()",A)
check('le propriétaire quitte son foyer : l’autre membre devient propriétaire et garde tout',ok and su(f"select role from membres where user_id='{X}'")[1]=='proprio' and q("select count(*) from docs",X)[1]==su(f"select count(*) from docs where foyer_id='{fa}'")[1],e)
check('celui qui part a un foyer neuf et vide',q("select mon_foyer()",A)[1] not in ('',fa) and q("select count(*) from docs",A)[1]=='0')
# --- journal d'erreurs
check('HomeSoon note une erreur',q("insert into erreurs(ou,message) values ('enregistrement','Failed to fetch')",B)[0])
check('personne ne relit le journal depuis l’app',not q("select count(*) from erreurs",B)[0])
check('on ne peut pas écrire une erreur au nom d’un autre',not q(f"insert into erreurs(user_id,ou,message) values ('{A}','x','y')",B)[0])
check('un non connecté ne peut rien noter',not q("insert into erreurs(ou,message) values ('x','y')",None,'anon')[0])
check('message trop long refusé',not q("insert into erreurs(ou,message) values ('x',repeat('a',600))",B)[0])
# --- suppression de compte : rien ne part à la corbeille d'un foyer effacé
ok,_,e=q("select supprimer_mon_compte()",A)
check('suppression de compte toujours possible (corbeille comprise)',ok and su(f"select count(*) from corbeille c left join foyers f on f.id=c.foyer_id where f.id is null")[1]=='0',e)
print(f"\n{sum(res)}/{len(res)} tests réussis");sys.exit(0 if all(res) else 1)
