"""Tests exploratoires n° 2 (17 déc. 2026) : un seul compte ne doit plus pouvoir remplir la base, partagée par tous.
Sur le Postgres local qui imite Supabase, jamais sur la prod. Protège place_foyer.sql."""
import subprocess
A='00000000-0000-0000-0000-00000000000a';B='00000000-0000-0000-0000-00000000000b'
def q(sql,user=None,role='authenticated'):
    pre="" if user is None and role is None else f"select set_config('request.jwt.claim.sub','{user or ''}',false); set role {role};"
    p=subprocess.run(['psql','-h','/tmp','-p','5499','-U','postgres','-qtA','-v','ON_ERROR_STOP=1','-c',pre+sql],capture_output=True,text=True)
    return p.returncode==0,(p.stdout.strip().splitlines() or [''])[-1],p.stderr.strip()
def su(sql):return q(sql,None,None)
res=[]
def check(n,c,info=''):c=bool(c);res.append(c);print(('  ok  ' if c else 'FAIL  ')+n+('' if c else f'  [{info}]'))
def depart():
    su("truncate public.foyers cascade; delete from storage.objects; delete from auth.users")
    su(f"insert into auth.users(id,email,email_confirmed_at) values ('{A}','a@test.be',now()),('{B}','b@test.be',now())")
    return su(f"select foyer_id from membres where user_id='{A}'")[1],su(f"select foyer_id from membres where user_id='{B}'")[1]
fa,fb=depart()
place=lambda f:su(f"select octets||' '||fiches from homesoon_prive.place where foyer_id='{f}'")[1]
vrai=lambda f:su(f"select coalesce(sum(octet_length(data::text)+octet_length(id)),0)||' '||count(*) from docs where foyer_id='{f}'")[1]
GROS=lambda g:f"jsonb_build_object('t',(select string_agg(md5(random()::text||{g}||h),'') from generate_series(1,6000) h))"  # ~200 Ko, incompressible

# --- L'attaque du 17 déc. : 300 fiches de 200 Ko d'un coup (57 Mo) → refusée, rien n'est écrit
r=q(f"insert into docs(foyer_id,collection,id,data) select '{fa}','tasks','x'||g,{GROS('g')} from generate_series(1,300) g",A)
check('300 fiches de 200 Ko d’un coup : refusé',not r[0] and 'place maximale' in r[2],r)
check('… et rien n’a été écrit',su(f"select count(*) from docs where foyer_id='{fa}'")[1]=='0')
# fiche par fiche : on s'arrête vers 5 Mo
n=0
for g in range(40):
    if not q(f"insert into docs(foyer_id,collection,id,data) values ('{fa}','tasks','y{g}',{GROS(g)})",A)[0]:break
    n+=1
check('fiche par fiche : bloqué vers 5 Mo (environ 27 fiches de 190 Ko)',24<=n<=28,n)
check('le compteur suit la réalité',place(fa)==vrai(fa),(place(fa),vrai(fa)))
# grossir une fiche existante : refusé ; la rapetisser : permis
check('grossir une fiche quand c’est plein : refusé',not q(f"update docs set data=data||jsonb_build_object('u',{GROS(99)}) where foyer_id='{fa}' and id='y0'",A)[0])
check('rapetisser une fiche quand c’est plein : permis',q(f"update docs set data='{{\"t\":\"court\"}}' where foyer_id='{fa}' and id='y0'",A)[0])
# supprimer : toujours permis, la corbeille fait de la place toute seule
check('supprimer quand c’est plein : toujours permis',q(f"delete from docs where foyer_id='{fa}' and id in ('y1','y2','y3')",A)[0])
check('… les fiches vont à la corbeille',su(f"select count(*) from corbeille where foyer_id='{fa}'")[1]=='3')
check('… et on peut de nouveau écrire',q(f"insert into docs(foyer_id,collection,id,data) values ('{fa}','tasks','z1','{{\"t\":\"ok\"}}')",A)[0])
ok_tout=q(f"delete from docs where foyer_id='{fa}'",A)[0]
check('tout supprimer quand c’est plein : permis (la corbeille garde les plus récentes)',ok_tout)
c=su(f"select octets from homesoon_prive.place where foyer_id='{fa}'")[1]
check('… et le foyer ne dépasse jamais 5 Mo, corbeille comprise',int(c)<=5242880,c)
check('… compteur juste, corbeille comprise',int(c)==int(su(f"select coalesce(sum(octet_length(data::text)+octet_length(id)),0) from corbeille where foyer_id='{fa}'")[1]))
# l'autre foyer n'est pas touché
check('l’autre foyer écrit normalement',q(f"insert into docs(foyer_id,collection,id,data) values ('{fb}','tasks','b1','{{\"t\":\"ok\"}}')",B)[0])

# --- Upsert (ce que fait HomeSoon à chaque enregistrement) : compté une seule fois
fa,fb=depart()
for i in range(5):q(f"insert into docs(foyer_id,collection,id,data) values ('{fa}','tasks','u1','{{\"t\":\"v{i}\"}}') on conflict (foyer_id,collection,id) do update set data=excluded.data",A)
check('upsert répété : compté une seule fois',place(fa)==vrai(fa) and place(fa).endswith(' 1'),(place(fa),vrai(fa)))
# changer une fiche de foyer (on fait partie des deux) : chacun son compte
su(f"insert into membres(foyer_id,user_id,role) values ('{fb}','{A}','membre')")
q(f"update docs set foyer_id='{fb}' where foyer_id='{fa}' and id='u1'",A)
check('fiche passée dans un autre foyer : les deux compteurs suivent',place(fa)==vrai(fa) and place(fb)==vrai(fb),(place(fa),place(fb)))
# nombre de fiches : 5 000 au plus
r=q(f"insert into docs(foyer_id,collection,id,data) select '{fa}','tasks','n'||g,'{{}}' from generate_series(1,5001) g",A)
check('plus de 5 000 fiches : refusé',not r[0] and 'nombre maximal' in r[2],r[2][:120])
check('5 000 fiches : permis',q(f"insert into docs(foyer_id,collection,id,data) select '{fa}','tasks','n'||g,'{{}}' from generate_series(1,4999) g",A)[0])
# recompte de la nuit : le même résultat
avant=place(fa);su("update homesoon_prive.place set octets=0,fiches=0");su("select public.entretien_nuit()")
check('le ménage de la nuit recompte juste',place(fa)==avant==vrai(fa),(avant,place(fa)))
# supprimer son compte (foyer effacé) : rien ne reste
su(f"delete from membres where foyer_id='{fb}' and user_id='{A}'");q("select public.supprimer_mon_compte()",B)
check('compte supprimé : son compteur part avec son foyer',su(f"select count(*) from homesoon_prive.place where foyer_id='{fb}'")[1]=='0')
check('le compteur est invisible depuis HomeSoon',not q("select * from homesoon_prive.place",A)[0])

# --- Photos : 300 par foyer, 2 Mo chacune
fa,fb=depart()
check('photos : 2 Mo au plus par photo',su("select file_size_limit from storage.buckets where id='photos'")[1]=='2097152')
su(f"insert into storage.objects(bucket_id,name) select 'photos','{fa}/t/'||g||'.jpg' from generate_series(1,299) g")
check('photos : la 300e passe',q(f"insert into storage.objects(bucket_id,name) values ('photos','{fa}/t/300.jpg')",A)[0])
check('photos : la 301e est refusée',not q(f"insert into storage.objects(bucket_id,name) values ('photos','{fa}/t/301.jpg')",A)[0])
check('photos : l’autre foyer n’est pas touché',q(f"insert into storage.objects(bucket_id,name) values ('photos','{fb}/t/1.jpg')",B)[0])
check('photos : toujours pas dans le foyer d’un autre',not q(f"insert into storage.objects(bucket_id,name) values ('photos','{fb}/t/2.jpg')",A)[0])

# --- Rappels : 2 000 par foyer ; mettre à jour ceux qui existent reste permis
r=q(f"insert into rappels(foyer_id,personne,jour,titre,corps) select '{fa}','p'||g,current_date,'t','c' from generate_series(1,2001) g",A)
check('rappels : plus de 2 000 refusés',not r[0])
check('rappels : 2 000 permis',q(f"insert into rappels(foyer_id,personne,jour,titre,corps) select '{fa}','p'||g,current_date,'t','c' from generate_series(1,2000) g",A)[0])
check('rappels : la mise à jour de ceux qui existent reste permise (upsert de HomeSoon)',
      q(f"insert into rappels(foyer_id,personne,jour,titre,corps) values ('{fa}','p1',current_date,'t2','c') on conflict (foyer_id,personne,jour) do update set titre=excluded.titre",A)[0])

# --- Appareils abonnés aux notifications : 10 par compte
ab=lambda g:f"insert into abonnements(endpoint,foyer_id,personne,p256dh,auth) values ('https://fcm.googleapis.com/fcm/send/{A}-{g}','{fa}','','P','A')"
check('appareils : 10 permis',all(q(ab(g),A)[0] for g in range(10)))
check('appareils : le 11e refusé',not q(ab(10),A)[0])
check('appareils : réabonner un appareil déjà connu reste permis',q(ab(3)+" on conflict (endpoint) do update set heure='08:00'",A)[0])

print(f'\n{sum(res)}/{len(res)} tests réussis');raise SystemExit(0 if all(res) else 1)
