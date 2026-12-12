"""Tests exploratoires de la base (11 déc. 2026) : ce qu'un compte malveillant ou deux actions en même temps
pourraient faire. Sur le Postgres local qui imite Supabase, jamais sur la prod. Chaque test protège une faille corrigée
dans durcissement.sql (ou vérifie qu'une attaque essayée reste bloquée)."""
import subprocess,sys,threading,time
A='00000000-0000-0000-0000-00000000000a';B='00000000-0000-0000-0000-00000000000b';C='00000000-0000-0000-0000-00000000000c';D='00000000-0000-0000-0000-00000000000d'
def q(sql,user=None,role='authenticated'):
    pre="" if user is None and role is None else f"select set_config('request.jwt.claim.sub','{user or ''}',false); set role {role};"
    p=subprocess.run(['psql','-h','/tmp','-p','5499','-U','postgres','-qtA','-v','ON_ERROR_STOP=1','-c',pre+sql],capture_output=True,text=True)
    return p.returncode==0,(p.stdout.strip().splitlines() or [''])[-1],p.stderr.strip()
def su(sql):return q(sql,None,None)
res=[]
def check(n,c,info=''):c=bool(c);res.append(c);print(('  ok  ' if c else 'FAIL  ')+n+('' if c else f'  [{info}]'))
def ok(sql,u=A):return q(sql,u)[0]
def refuse(sql,u=A):return not q(sql,u)[0]
def depart():
    su("truncate public.foyers cascade; truncate public.erreurs; delete from public.soonai_compteur; delete from auth.users")
    su(f"insert into auth.users(id,email) values ('{A}','a@test.be'),('{B}','b@test.be')")
    return su(f"select foyer_id from membres where user_id='{A}'")[1],su(f"select foyer_id from membres where user_id='{B}'")[1]
fa,fb=depart()

# --- Droits : TRUNCATE ignore les règles (RLS) et effacerait les données de TOUS les foyers
for t in ['docs','membres','foyers','invitations','abonnements','rappels','corbeille','erreurs']:
    check(f'un compte connecté ne peut pas vider toute la table {t} (TRUNCATE)',refuse(f"truncate public.{t} cascade",B))
check('un compte connecté ne peut pas poser de déclencheur (TRIGGER)',refuse("create trigger x before insert on public.docs for each row execute function public.docs_corbeille()",B))
check('un membre ne peut pas se donner le rôle de propriétaire',refuse(f"update membres set role='proprio' where user_id='{B}'",B) or su(f"select role from membres where user_id='{B}'")[1]=='proprio')
check('un membre ne peut pas créer un foyer à la main',refuse("insert into foyers(nom) values ('x')",B))
check('le propriétaire ne peut changer que le nom du foyer (pas son identifiant)',refuse(f"update foyers set id=gen_random_uuid() where id='{fb}'",B) and refuse(f"update foyers set created_at=now() where id='{fb}'",B))
check('le propriétaire peut toujours renommer son foyer',ok(f"update foyers set nom='Chez nous' where id='{fb}'",B))
check('nom de foyer vide ou géant refusé',refuse(f"update foyers set nom='   ' where id='{fb}'",B) and refuse(f"update foyers set nom=repeat('x',500) where id='{fb}'",B))
check('un visiteur non connecté ne peut rien lire',all(not q(f"select 1 from public.{t} limit 1",None,'anon')[0] for t in ['docs','membres','foyers','invitations','abonnements','rappels','corbeille','erreurs','soonai_compteur']))
check('un compte connecté ne peut pas appeler les fonctions internes',all(refuse(f"select public.{f}") for f in ["entretien_nuit()","foyer_neuf('"+A+"')","verrouiller_mes_foyers('"+B+"')"]))

# --- Tailles : un seul compte ne doit pas pouvoir remplir la base (offre gratuite : 500 Mo pour tout le monde)
check('fiche de 1 Mo refusée',refuse(f"insert into docs(foyer_id,collection,id,data) values ('{fa}','tasks','gros',jsonb_build_object('t',repeat(md5(random()::text),40000)))"))
check('fiche normale (≈ 50 Ko) acceptée',ok(f"insert into docs(foyer_id,collection,id,data) values ('{fa}','tasks','moyen',jsonb_build_object('t',repeat(md5(random()::text),1500)))"))
check('identifiant de fiche géant refusé',refuse(f"insert into docs(foyer_id,collection,id,data) values ('{fa}','tasks',repeat('i',5000),'{{}}')"))
check('identifiant ou collection vides refusés',refuse(f"insert into docs(foyer_id,collection,id,data) values ('{fa}','tasks','','{{}}')") and refuse(f"insert into docs(foyer_id,collection,id,data) values ('{fa}','','x','{{}}')"))
check('texte de notification géant refusé',refuse(f"insert into rappels(foyer_id,personne,jour,titre,corps) values ('{fa}','',current_date,'x',repeat('y',50000))"))
check('notification normale acceptée',ok(f"insert into rappels(foyer_id,personne,jour,titre,corps) values ('{fa}','',current_date,'Ton programme','Poser les plinthes (2 h)')"))
check('invitation : adresse géante refusée',refuse(f"select inviter(repeat('a',300)||'@x.be')"))
ok_inv=all(ok(f"select inviter('p{i}@x.be')") for i in range(20))
check('invitation : 20 en attente acceptées, la 21e refusée',ok_inv and refuse("select inviter('p99@x.be')"),su(f"select count(*) from invitations where foyer_id='{fa}'"))
su("delete from invitations")

# --- Notifications : l'adresse d'envoi est appelée par le serveur, elle ne doit viser que les vrais services
ab=lambda e,h='07:30':f"insert into abonnements(endpoint,foyer_id,personne,p256dh,auth,heure) values ('{e}','{fa}','Alex','k','s','{h}')"
for e in ['https://fcm.googleapis.com/fcm/send/abc','https://updates.push.services.mozilla.com/wpush/v2/abc','https://web.push.apple.com/QGx','https://wns2-par02p.notify.windows.com/w/?token=x']:
    check(f'abonnement accepté : {e.split("/")[2]}',ok(ab(e)),q(ab(e))[2])
for e in ['http://fcm.googleapis.com/fcm/send/x','https://169.254.169.254/latest/meta-data/','https://localhost:54321/rest/v1/','https://evil.example/fcm.googleapis.com/','https://fcm.googleapis.com.evil.example/x']:
    check(f'abonnement refusé (le serveur irait appeler {e[:40]}…)',refuse(ab(e)))
check('heure impossible refusée (29:59)',refuse(ab('https://fcm.googleapis.com/fcm/send/h','29:59')))
check('heure 23:45 acceptée',ok(ab('https://fcm.googleapis.com/fcm/send/h2','23:45')))
check('fuseau horaire géant refusé',refuse(f"update abonnements set fuseau=repeat('x',100) where endpoint='https://fcm.googleapis.com/fcm/send/h2'") or su("select length(fuseau) from abonnements where endpoint='https://fcm.googleapis.com/fcm/send/h2'")[1]!='100')

# --- Journal d'erreurs : pas de remplissage infini
for i in range(60):q(f"insert into erreurs(ou,message) values ('test','boucle {i}')",A)
check('journal d’erreurs : au plus 50 messages par heure et par compte',su(f"select count(*) from erreurs where user_id='{A}'")[1]=='50',su("select count(*) from erreurs"))
check('journal d’erreurs : un autre compte peut toujours écrire',ok("insert into erreurs(ou,message) values ('test','ok')",B) and su(f"select count(*) from erreurs where user_id='{B}'")[1]=='1')
check('journal d’erreurs : impossible d’écrire au nom d’un autre',refuse(f"insert into erreurs(user_id,ou,message) values ('{B}','x','y')"))

# --- SoonAi : compteur par compte et par jour
r=[q("select soonai_compter()",A)[1] for _ in range(61)]
check('SoonAi : 60 demandes par jour passent, la 61e est refusée',r[:60]==['t']*60 and r[60]=='f',r[-3:])
check('SoonAi : le compteur d’un compte ne gêne pas les autres',q("select soonai_compter()",B)[1]=='t')
check('SoonAi : un visiteur non connecté est refusé',not q("select soonai_compter()",None,'anon')[0] or q("select soonai_compter()",None,'anon')[1]=='f')
check('SoonAi : personne ne peut remettre son compteur à zéro',refuse(f"delete from soonai_compteur where user_id='{A}'") or su(f"select n from soonai_compteur where user_id='{A}'")[1]=='61')

# --- Deux départs en même temps : le foyer ne doit jamais rester sans personne (données jamais effacées)
def en_meme_temps(u1,f1,u2,f2):
    """u1 lance f1 et garde sa transaction ouverte 1,5 s ; u2 lance f2 pendant ce temps."""
    sql1=f"select set_config('request.jwt.claim.sub','{u1}',false); set role authenticated; begin; select {f1}; select pg_sleep(1.5); commit;"
    t=threading.Thread(target=lambda:subprocess.run(['psql','-h','/tmp','-p','5499','-U','postgres','-qtA','-c',sql1],capture_output=True));t.start()
    time.sleep(0.5);r2=q(f"select {f2}",u2);t.join();return r2
def foyer_avec_C():
    fa,_=depart();q("select inviter('c@test.be')",A);su(f"insert into auth.users(id,email) values ('{C}','c@test.be')");q(f"select accepter_invitation('{fa}')",C);return fa
orphelins="select count(*) from foyers f where not exists(select 1 from membres m where m.foyer_id=f.id)"
for f1,f2 in [('supprimer_mon_compte()','supprimer_mon_compte()'),('supprimer_mon_compte()','quitter_foyer()'),('quitter_foyer()','supprimer_mon_compte()'),('quitter_foyer()','quitter_foyer()')]:
    fa=foyer_avec_C();su(f"insert into docs(foyer_id,collection,id,data) values ('{fa}','tasks','t','{{}}')")
    en_meme_temps(A,f1,C,f2)
    check(f'A {f1[:-2]} et C {f2[:-2]} au même moment : aucun foyer sans personne',su(orphelins)[1]=='0',su(orphelins))
fa=foyer_avec_C();en_meme_temps(A,"retirer_membre('"+C+"')",C,'quitter_foyer()')
check('A retire C pendant que C quitte : chacun garde un foyer',su(orphelins)[1]=='0' and su(f"select count(distinct user_id) from membres where user_id in ('{A}','{C}')")[1]=='2')
# Le ménage de la nuit efface un foyer resté sans personne (ancienne faille, données déjà concernées)
fa,_=depart();su(f"insert into foyers(id,nom,created_at) values ('00000000-0000-0000-0000-0000000000ff','Orphelin',now()-interval '3 days')")
su("select public.entretien_nuit()")
check('ménage de la nuit : un vieux foyer sans personne est effacé, les autres restent',su("select count(*) from foyers where id='00000000-0000-0000-0000-0000000000ff'")[1]=='0' and su(f"select count(*) from foyers where id='{fa}'")[1]=='1')

# --- Le reste fonctionne toujours comme avant
fa=foyer_avec_C()
check('après tout ça : le propriétaire supprime son compte, C devient propriétaire',q("select supprimer_mon_compte()",A)[0] and su(f"select role from membres where user_id='{C}'")[1]=='proprio')
check('après tout ça : le dernier membre part, le foyer est effacé',q("select supprimer_mon_compte()",C)[0] and su(f"select count(*) from foyers where id='{fa}'")[1]=='0')
# --- Invitations (11 déc.) : elles se proposent, ne s'imposent plus, et expirent après 14 jours
fa,fb=depart();q(f"select inviter('v@test.be')",A)
su(f"insert into auth.users(id,email) values ('{D}','v@test.be')")
check('invitation glissée avant l’inscription : la personne garde son propre foyer',q("select mon_foyer()",D)[1] not in ('',fa))
ok(f"insert into docs(foyer_id,collection,id,data) values ((select mon_foyer()),'tasks','secret','{{\"titre\":\"à moi\"}}')",D)
check('… et A ne voit rien de ce qu’elle y met',q("select count(*) from docs where id='secret'",A)[1]=='0')
check('elle peut dire « Non merci »',ok(f"select refuser_invitation('{fa}')",D) and q("select count(*) from mes_invitations()",D)[1]=='0')
check('refuser l’invitation d’un autre foyer n’efface rien chez lui',ok(f"select inviter('z@test.be')",B) and ok(f"select refuser_invitation('{fb}')",D) and su("select count(*) from invitations where email='z@test.be'")[1]=='1')
q(f"select inviter('v@test.be')",A);su("update invitations set created_at=now()-interval '15 days' where email='v@test.be'")
check('invitation de plus de 14 jours : plus proposée, plus acceptable',q("select count(*) from mes_invitations()",D)[1]=='0' and refuse(f"select accepter_invitation('{fa}')",D))
check('renvoyer l’invitation la prolonge',ok("select inviter('v@test.be')") and q("select count(*) from mes_invitations()",D)[1]=='1')
su("select public.entretien_nuit()");su("update invitations set created_at=now()-interval '15 days' where email='z@test.be'");su("select public.entretien_nuit()")
check('ménage de la nuit : les invitations de plus de 14 jours sont effacées, les autres restent',su("select count(*) from invitations where email='z@test.be'")[1]=='0' and su("select count(*) from invitations where email='v@test.be'")[1]=='1')
fd=q("select mon_foyer()",D)[1]
check('accepter : on rejoint le foyer et l’ancien foyer, resté seul, est effacé',ok(f"select accepter_invitation('{fa}')",D) and q("select mon_foyer()",D)[1]==fa and su(f"select count(*) from foyers where id='{fd}'")[1]=='0')
check('accepter alors qu’on partage son foyer avec d’autres est refusé (rien n’est effacé)',ok(f"select inviter('a@test.be')",B) and refuse(f"select accepter_invitation('{fb}')",A) and q("select mon_foyer()",A)[1]==fa)
check('une invitation non confirmée ne se voit pas',su("insert into auth.users(id,email,email_confirmed_at) values ('00000000-0000-0000-0000-0000000000e1','w@test.be',null)")[0] and ok("select inviter('w@test.be')") and q("select count(*) from mes_invitations()",'00000000-0000-0000-0000-0000000000e1')[1]=='0')
print(f"\n{sum(res)}/{len(res)} tests réussis");sys.exit(0 if all(res) else 1)
