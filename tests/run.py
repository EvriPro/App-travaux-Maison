"""Tests de HomeSoon, sur des données d'exemple (jamais la base réelle).
La page est servie avec fake.js à la place de Supabase ; W (window.W) enregistre ce qui aurait été écrit.

Lancer (nécessite playwright + chromium) :
  python3 tests/run.py                      tout, en 4 morceaux lancés en même temps (le plus rapide)
  python3 tests/run.py pieces budget        le socle + les thèmes nommés (série rapide, pendant le travail)
  python3 tests/run.py --auto               le socle + les thèmes touchés par les changements par rapport à main
  python3 tests/run.py --un-par-un          tout, l'un après l'autre (série de la nuit, la plus stable)
  python3 tests/run.py --liste              les thèmes
Méthode complète : CONVENTIONS.md, « Tests »."""
import os,re,sys,tempfile,json,subprocess,time
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(HERE)
THEMES={
 'socle':'chaque écran s’ouvre sans erreur et sans rien écrire (toujours lancé)',
 'accueil':'Mes chantiers, heures partagées, Tes Homies, liens du site',
 'semaine':'Ma semaine : prochaine étape, date de fin, « je rattrape »',
 'coach':'Ma semaine, version coach : ce qui est prêt, N’oublie pas, Bientôt, bravo, page Planning (version d’essai)',
 'tickets':'achats en forme de ticket : Ma semaine, Pièces, Budget',
 'planning':'planning : glisser, attribuer, achats non commandés, artisan',
 'pieces':'Pièces : tâches, fiche, fournitures, nouvelle pièce, modèles',
 'budget':'Budget : prix, enveloppes, imprévus, argent disponible',
 'reglages':'Réglages : Homies, pièces, étapes',
 'soonai':'SoonAi : assistant, mascotte, photo, bilan, signaler, en grand, « t’emmène »',
 'nouveau':'compte vide, guide de création, inscription',
 'telephone':'téléphone, mode sombre, ergonomie mobile',
 'foyer':'foyers, Mon foyer, invitations',
 'notifications':'notifications du matin',
 'photos':'photos des tâches',
 'maison':'Ma maison (le carnet)',
 'entretiens':'Ma maison › Entretiens : propositions, prochaine date, C’est fait, Planifier',
 'primes':'Aides et primes : profil du foyer, aides d’une tâche, suivi, tâche en attente de l’accord, SoonAi',
 'sechage':'temps de séchage : la suite attend, fiche, « Ça sèche », barres du planning',
 'meteo':'alerte pluie : tâches dehors, jour sec proposé, code postal, hors ligne',
 'devis':'Comparer les devis d’un artisan : ajouter, choisir, prix prévu, date reprise par les aides',
 'devispdf':'Devis PDF lu par SoonAi : partage depuis un mail, lecture, tâche proposée, rappels',
 'correctifs':'bugs déjà corrigés (revues et tests exploratoires) : à ne pas voir revenir',
 'android':'Play Store : manifeste, icônes, fichiers servis',
 'fiabilite':'corbeille, modifications en même temps, journal d’erreurs',
 'chargement':'fichiers de HomeSoon : tous présents, empreintes à jour, copie sur le téléphone (hors ligne)',
}
# Mots qui, dans les lignes changées de index.html, assets/app.css et assets/js/*.js, désignent un thème (pour --auto)
MOTS={
 'accueil':r'accueil|addProj|data-card|hWeek|pdn|mLegal|mSite',
 'semaine':r'#bord|wNext|wFin|wRooms|rattrape|surv',
 'coach':r'coach|COACH_|conseil|\bco[A-Z]|enRetard|planFin|complet',
 'tickets':r'TICKET_|\btk[A-Zcot]|\.pa\b',
 'planning':r'gantt|gPer|planif|plan\(|attrib|lMenu|__art',
 'pieces':r'pcard|#list|kitw|fFour|qadd|roomFrm|rmTypes|TPL|AIDE|openDlg|fCtx|#taches|planDlg|planSVG|planCalc|geo\(',
 'budget':r'achats|shop|prDlg|prix|kEst|tFoot|data-env|fonds\(|plafond|rentree|argent',
 'reglages':r'reglages|sFrm|rFrm|eFrm|regAv|etapes|hmDlg|dFrm',
 'soonai':r'soonai|SoonAi|VOIX_|vx[A-Z]|aimic|aiBtn|aiDlg|aiLog|aiGo|aiPeek|rep[A-Z]|REP|soStage|soSug|mascotte|assist',
 'nouveau':r'welcome|gDlg|gStep|newproj|signup|inscri',
 'telephone':r'@media|max-width|dark|sombre',
 'foyer':r'foyer|membre|invit',
 'notifications':r'notif|abonnement|rappels|push',
 'photos':r'photo',
 'maison':r'maison|mNote|carnet|garantie|gar\b',
 'entretiens':r'entretien|ENT_|data-ent|entDlg|entFait|entEdit|maisonReg',
 'primes':r'prm|PRM_|PRIMES_|primes|fPrm|kAides|pfCp',
 'sechage':r'sech|SECH_|fSec|wSech|DR\b',
 'meteo':r'met[A-Z]|METEO_|MET_|deh[A-Z]|dehors|fDeh|wPluie|gMeteo|pluie',
 'devis':r'devis|DEVIS_|dv[A-Z]|fDevis',
 'devispdf':r'devis|DVPDF_|\bdp[A-Z]|dvdoc|dvlire|partage',
 'fiabilite':r'corb|conflit|updated_at|_vu|ERR|erreurs',
}
args=[a for a in sys.argv[1:]]
if '--liste' in args:
    for k,v in THEMES.items():print(f'  {k:<14}{v}')
    sys.exit(0)
inconnus=[a for a in args if not a.startswith('--') and a not in THEMES]
if inconnus:sys.exit(f'thème inconnu : {", ".join(inconnus)} (voir --liste)')
CHOIX=set(a for a in args if a in THEMES)
if '--auto' in args:
    def git(*c):return subprocess.run(['git',*c],cwd=ROOT,capture_output=True,text=True).stdout
    base=git('merge-base','HEAD','origin/main').strip() or 'origin/main'
    fichiers=set(git('diff','--name-only',base).split())|set(git('diff','--name-only').split())|set(x[3:] for x in git('status','--porcelain').splitlines())
    tout=False
    for f in fichiers:
        if f in('tests/fake.js','tests/fake_vide.js') or f.startswith('assets/vendor'):tout=True
        if f in('manifest.webmanifest','sw.js','.well-known/assetlinks.json') or f.startswith('icons/'):CHOIX.add('android')
        if f in('index.html','sw.js','tools/versions.py','tools/build_test.py') or f.startswith('assets/'):CHOIX.add('chargement')
    code=[f for f in fichiers if f=='index.html' or f=='assets/app.css' or (f.startswith('assets/js/') and f.endswith('.js'))]
    if code:
        lignes='\n'.join(l[1:] for l in git('diff','-U0',base,'--',*code).splitlines()+[f'+{l}' for f in code if f not in git('ls-files',f) for l in open(os.path.join(ROOT,f),encoding='utf-8')] if l[:1] in '+-' and l[:3] not in('+++','---'))
        for k,r in MOTS.items():
            if re.search(r,lignes):CHOIX.add(k)
    if 'tests/run.py' in fichiers:  # les thèmes dont les tests ont changé
        for l in git('diff','-U30',base,'--','tests/run.py').splitlines():
            m=re.search(r"if T\('(\w+)'\)",l)
            if m:CHOIX.add(m.group(1))
    if tout:CHOIX=set(THEMES)
    print('Thèmes choisis d’après les changements :',', '.join(sorted(CHOIX|{'socle'})) if CHOIX else 'aucun (socle seulement)')
SEUL='--seul' in args       # utilisé par le mode « tout en même temps » : pas de socle ajouté
if CHOIX and not SEUL:CHOIX.add('socle')
TOUT=not CHOIX
def T(nom):return TOUT or nom in CHOIX
# --- plusieurs thèmes : en morceaux lancés en même temps, chaque morceau est ce même fichier lancé avec --seul
if not SEUL and '--un-par-un' not in args and (TOUT or len(CHOIX)>2):
    from concurrent.futures import ThreadPoolExecutor
    t0=time.time();N=int(os.environ.get('TESTS_EN_MEME_TEMPS','4'))
    def lance(k):return k,subprocess.run([sys.executable,os.path.abspath(__file__),'--seul',k],capture_output=True,text=True)
    # les thèmes les plus longs d'abord, pour finir ensemble
    ordre=['soonai','nouveau','pieces','correctifs','budget','foyer','telephone','maison','planning','notifications','reglages','semaine','accueil','photos','fiabilite','socle','android']
    ordre+=[k for k in THEMES if k not in ordre]
    ordre=[k for k in ordre if T(k)]
    ok=tot=0;rate=[]
    with ThreadPoolExecutor(N) as ex:
        for k,r in ex.map(lance,ordre):
            print(f'── {k}');o=r.stdout.rstrip();print(o.rsplit('\n',1)[0].rstrip() if re.search(r'\d+/\d+ tests réussis[^\n]*$',o) else o)  # sans la ligne du total ; si le thème a planté, garder sa dernière ligne
            m=re.search(r'(\d+)/(\d+) tests réussis',r.stdout)
            if m:ok+=int(m.group(1));tot+=int(m.group(2))
            if r.returncode or not m:
                rate.append(k)
                if not m:print(r.stderr[-3000:])
    print(f'\n{ok}/{tot} tests réussis en {time.time()-t0:.0f} s'+(f' — à revoir : {", ".join(rate)}' if rate else ''))
    sys.exit(1 if rate else 0)
from playwright.sync_api import sync_playwright
src=open(os.path.join(ROOT,'index.html'),encoding='utf-8').read()
src=re.sub(r'<script src="assets/vendor/supabase-js-[\d.]+\.js"></script>','<script src="fake.js"></script>',src)
assert '<script src="fake.js"></script>' in src,'balise de la bibliothèque Supabase introuvable dans index.html'
src=re.sub(r'<link[^>]*fonts\.googleapis[^>]*>','',src)
src=re.sub(r'(src|href)="assets/',r'\1="../assets/',src)   # la page d'essai est écrite dans tests/ : les fichiers de HomeSoon sont un dossier plus haut
# Deux pages d'essai : la vraie (UR), comme en prod, et celle des thèmes d'avant (U), où COACH_ON n'est vrai qu'avec ?env=test.
# Elle garde testé l'ancien écran « Ma semaine », pour pouvoir y revenir avec COACH_ON=false.
reel=src
base_js=open(os.path.join(ROOT,'assets/js/base.js'),encoding='utf-8').read();ancien,n_=re.subn(r'const COACH_ON=[^;]+;',"const COACH_ON=ENV==='test';",base_js);assert n_==1,'COACH_ON introuvable dans base.js'
src,n_=re.subn(r'<script src="\.\./assets/js/base\.js[^"]*"></script>',lambda m:'<script>'+ancien+'</script>',src);assert n_==1,'balise de base.js introuvable'
SUF=f'_{os.getpid()}' if SEUL else ''   # un fichier par morceau quand plusieurs tournent en même temps
page_path=os.path.join(HERE,f'_page{SUF}.html');open(page_path,'w',encoding='utf-8').write(src)
vide_path=os.path.join(HERE,f'_vide{SUF}.html');open(vide_path,'w',encoding='utf-8').write(src.replace('<script src="fake.js"></script>','<script src="fake_vide.js"></script>'))
reel_path=os.path.join(HERE,f'_reel{SUF}.html');open(reel_path,'w',encoding='utf-8').write(reel)
U='file://'+page_path;UR='file://'+reel_path;UV='file://'+vide_path
import atexit;atexit.register(lambda:[os.path.exists(f) and os.remove(f) for f in(page_path,vide_path,reel_path)])  # même si un test plante
NOW="2026-12-05T10:00:00"
res=[]
def check(name,cond,info=''):
    res.append((name,bool(cond),info));print(('  ok  ' if cond else 'FAIL  ')+name+(f'  [{info}]' if info and not cond else ''))
def nw(pg):return pg.evaluate('window.W.length')
def new(b,w=1200,h=1000,scheme='light'):
    pg=b.new_page(viewport={'width':w,'height':h},color_scheme=scheme);pg.clock.install(time=NOW)
    pg.route('https://api.open-meteo.com/**',lambda r:r.abort())  # jamais la vraie météo pendant les tests
    errs=[];pg.on('pageerror',lambda x:errs.append(str(x)));pg.errs=errs;return pg
def go(pg,h,u=None):
    # une fenêtre vient d'être fermée : attendre que HomeSoon ait retiré son étape de l'historique (sinon ce retour annule le changement d'écran, cause des tests « fragiles » de décembre)
    try:pg.wait_for_function("()=>typeof HTMLDialogElement==='undefined'||document.querySelector('dialog[open]')||!(history.state&&history.state.dlg)",timeout=3000)
    except Exception:pass
    pg.goto((u or U)+h);pg.reload();pg.wait_for_timeout(450)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('PW_CHROME') or None)
    pg=new(b)
    # Données communes à plusieurs thèmes (un thème doit pouvoir tourner seul)
    INIT_PUSH="""window.FAKE_FOYER={foyer_id:'f-1',role:'proprio'};const mk=()=>({endpoint:'https://push.example/abc',toJSON(){return{endpoint:this.endpoint,keys:{p256dh:'P',auth:'A'}}},unsubscribe:async()=>{sessionStorage.removeItem('sub');window.__SUB=null;window.__DEJA=0;return true}});
      window.__SUB=sessionStorage.getItem('sub')?mk():null;
      window.__REG={pushManager:{getSubscription:async()=>window.__SUB||(window.__SUB=window.__DEJA?mk():null),subscribe:async o=>{window.__KEY=o.applicationServerKey.length;sessionStorage.setItem('sub','1');window.__SUB=mk();return window.__SUB}}};
      Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{getRegistration:async()=>window.__REG,register:async()=>window.__REG,ready:Promise.resolve(window.__REG)}});
      window.PushManager=window.PushManager||function(){};if(!window.Notification)window.Notification=function(){};Notification.requestPermission=async()=>'granted';
      try{Object.defineProperty(Notification,'permission',{configurable:true,get:()=>'default'})}catch(e){} /* certains Chromium sans écran répondent « denied » d'office */"""
    GR="Object.defineProperty(Notification,'permission',{configurable:true,get:()=>'granted'});"
    if T('socle'):
        # --- chargement : aucune écriture
        w=0
        for h in ['#accueil','#bord','#taches','#achats','#reglages']:
            go(pg,h);w+=nw(pg)
        check('aucune écriture au chargement des 5 vues',w==0,w)
        # --- socle : chaque écran s'ouvre sans erreur, sur ordinateur et sur téléphone
        for (lw,lh,nom) in [(1200,1000,'ordinateur'),(390,844,'téléphone')]:
            s=new(b,lw,lh);vides=[]
            for h in ['#soonai','#accueil','#bord','#taches','#achats','#reglages','#maison']:
                go(s,h)
                if not s.inner_text('body').strip():vides.append(h)
            check(f'socle {nom} : les 7 écrans s’ouvrent, sans erreur et sans rien écrire',not s.errs and not vides and nw(s)==0,(s.errs[:1],vides))
            s.close()
    if T('accueil'):
        # --- accueil
        go(pg,'#accueil');check('accueil : cartes projets',pg.locator('[data-card]').count()>=2)
    if T('accueil'):
        # --- heures partagées entre les chantiers
        import re as _re
        over=[]
        for row in pg.eval_on_selector_all('#hWeek .wk','e=>e.map(x=>x.innerText)'):
            m=_re.search(r'([\d,]+) h\s*/\s*([\d,]+) h',row.replace('\n',' '))
            if m and float(m.group(1).replace(',','.'))>float(m.group(2).replace(',','.'))+.01:over.append(row)
        check('chantiers : jamais plus d’heures prévues que d’heures disponibles',not over,over[:1])
        check('accueil : capacité du samedi = heures réelles (9 h), pas doublée','/ 9 h' in pg.inner_text('#hWeek .wk >> nth=0'),pg.inner_text('#hWeek .wk >> nth=0'))
        check('accueil allégé : 3 chiffres en cases, pas de budget ni de flèches sur les cartes, un seul « Ouvrir »',pg.locator('#kpis .kc').count()==3 and 'Budget probable' not in pg.inner_text('#pList') and not pg.is_visible('[data-pdn="p1"]') and pg.locator('#pList .open').count()==1)
        pg.click('#prioBtn');pg.wait_for_timeout(100);check('« Changer l’ordre » montre les flèches de priorité',pg.is_visible('[data-pdn="p1"]'))
        n=nw(pg);pg.click('[data-pdn="p1"]');pg.wait_for_timeout(300)
        check('priorité des chantiers : ↓ échange l’ordre (2 écritures)',nw(pg)==n+2 and pg.inner_text('[data-card] >> nth=0 >> h3')=='Garage')
        pg.click('#toastB');pg.wait_for_timeout(300);check('annuler la priorité',pg.inner_text('[data-card] >> nth=0 >> h3')=='Maison')
        go(pg,'#bord');check('planning : le travail des autres chantiers est visible',pg.locator('#gantt .gb.oth').count()>=1)
        check('vocabulaire : « chantier » partout','projet' not in pg.inner_text('body').lower(),[l for l in pg.inner_text('body').split('\n') if 'projet' in l.lower()][:2])
        go(pg,'#accueil')
        pg.click('#addProj');pg.wait_for_timeout(150);check('« + Nouveau chantier » ouvre le guide',pg.evaluate("document.getElementById('gDlg').open"));pg.keyboard.press('Escape')
        pg.locator('[data-card]').first.click(position={'x':20,'y':20});pg.wait_for_timeout(300);check('carte projet → SoonAi',pg.evaluate('location.hash')=='#soonai')
    if T('semaine'):
        # --- Ma semaine
        go(pg,'#bord')
        check('prochaine étape affichée',pg.inner_text('#wNext .nx h3').strip()!='')
        check('date de fin affichée',re.search(r'\d',pg.inner_text('#wFin .fin')))
        check('objectif : ⓘ « pourquoi cette date » dans la bulle de SoonAi',pg.query_selector('#wFin [data-help="fin"]') is not None and (pg.click('#wFin [data-help="fin"]'),pg.wait_for_timeout(400),'de travail' in pg.inner_text('#hlpT'))[2])
        pg.keyboard.press('Escape');pg.wait_for_timeout(200)
        check('objectif : anneau d’avancement et 3 chiffres clés',pg.locator('#wFin .ring').count()==1 and pg.locator('#wFin .gkpi').count()==3)
        check('avancement par pièce',pg.locator('#wRooms .pg').count()==3)
        check('achats à prévoir : 2 achats',pg.locator('#wBuy li').count()==2)
        check('à surveiller sans doublon bloquée/livraison','BLOQUÉE' not in pg.text_content('#surv').upper() and 'LIVRAISON' not in pg.text_content('#surv').upper())
        check('Ma semaine allégée : « À surveiller », « Et après » et le détail de l’objectif repliés',pg.inner_text('#survN')=='2' and not pg.is_visible('#bAlerts') and not pg.is_visible('#wNext .nxs ul') and not pg.is_visible('#wFin .gkpis') and 'Nouveau' not in pg.inner_text('#wFin') and not pg.is_visible('#gLeg'))
        pg.click('#surv summary');pg.click('#wNext .nxs summary');pg.click('#wFin .gmore summary');pg.wait_for_timeout(100)
        check('un geste les déplie',pg.is_visible('#bAlerts .al') and pg.is_visible('#wNext .nxs ul') and pg.is_visible('#wFin .gkpis'))
        check('pièces : une ligne, nom et pourcentage, la date dans l’infobulle',pg.inner_text('#wRooms .pg[data-goroom="Salon"] small').strip()=='37 %' and 'Prête vers le' in pg.get_attribute('#wRooms .pg[data-goroom="Salon"]','title'))
        check('planning : 2 lignes de personnes',pg.locator('#gantt .gl').count()==2)
        t0=pg.inner_text('#wNext .nx h3').strip()
        pg.click('[data-later]');pg.wait_for_timeout(250)
        check('« pas maintenant » écrit un « à partir du »',nw(pg)==1 and pg.evaluate('W[0].data.debut')=='2026-12-06',pg.evaluate('JSON.stringify(W[0]&&W[0].data.debut)'))
        pg.click('#toastB');pg.wait_for_timeout(250)
        check('annuler remet la tâche',pg.inner_text('#wNext .nx h3').strip()==t0 and not pg.evaluate('(x=>Array.isArray(x)?x[0]:x)(W[W.length-1]).data.debut'))
        n=nw(pg);pg.click('#wNext [data-ck]');pg.wait_for_timeout(250)
        check('« c’est fait » coche la tâche',nw(pg)==n+1 and pg.evaluate('(x=>Array.isArray(x)?x[0]:x)(W[W.length-1]).data.fait')==True)
        pg.click('#toastB');pg.wait_for_timeout(250)
        pg.click('#wNext .nxt');pg.wait_for_timeout(200);check('titre de la prochaine étape ouvre la fiche',pg.evaluate("document.getElementById('dlg').open"))
        check('fiche : encadré de situation',pg.is_visible('#fCtx'));pg.keyboard.press('Escape')
        pg.click('#wRooms .pg[data-goroom="Salon"]');pg.wait_for_timeout(300)
        check('carte pièce → pièce ouverte',pg.evaluate('location.hash')=='#taches' and pg.inner_text('.rh h2')=='Salon')
    if T('tickets'):
        # --- un achat a la forme d'un ticket (TICKET_ON)
        for sch in('light','dark'):
            pg=new(b,360,800,sch);UT=UR
            go(pg,'#bord',UT);check(f'Tickets ({sch}) : Ma semaine, l’achat à commander en ambre',pg.locator('#coOub li.tkt.tkach').count()==1 and pg.locator('#coNow .tkt,#coBie .tkt').count()==0)
            check(f'Tickets ({sch}) : les deux boutons restent dans le ticket',pg.evaluate("[...document.querySelectorAll('#coOub li.tkt button')].every(x=>x.scrollWidth<=x.clientWidth+1&&x.getBoundingClientRect().right<=x.closest('li').getBoundingClientRect().right)"))
            go(pg,'#taches',UT);pg.click('[data-piece="Salon"]');pg.wait_for_timeout(300)
            check(f'Tickets ({sch}) : dans une pièce, l’achat commandé en bleu, jamais les tâches',pg.locator('.pa.tkt.tkcmd').count()==1 and pg.evaluate("[...document.querySelectorAll('.lr.tkt')].every(x=>tasks.find(t=>t.id===x.dataset.id).cat==='Achat')"))
            go(pg,'#achats',UT);check(f'Tickets ({sch}) : dans la liste d’achats, un ticket par achat',pg.locator('#shop .it.tkt').count()==2 and pg.locator('#shop .tkach').count()==1 and pg.locator('#shop .tkcmd').count()==1)
            check(f'Tickets ({sch}) : les trois états sur une ligne, sans texte coupé',pg.evaluate("[...document.querySelectorAll('#shop .tkt .st3 button')].every(x=>x.scrollWidth<=x.clientWidth+1&&x.offsetHeight<=48)&&[...document.querySelectorAll('#shop .tkt .st3')].every(x=>new Set([...x.children].map(y=>y.offsetTop)).size===1)"))
            check(f'Tickets ({sch}) : rien ne dépasse de l’écran, sans erreur',pg.evaluate('document.documentElement.scrollWidth<=innerWidth') and not pg.errs,pg.errs[:1])
            pg.click('#shop .tkcmd [data-sa="recu"]');pg.wait_for_timeout(300);pg.evaluate("st.a='all';render()")
            check(f'Tickets ({sch}) : reçu, il passe au vert',pg.locator('#shop .it.tkok').count()==1)
    if T('coach'):
        # --- Ma semaine, version coach (COACH_ON, version d'essai) : NOW = sam. 5 déc. 2026
        CX="""window.FAKE_EXTRA=[
          {collection:'tasks',id:'q1',data:{projet:'p1',piece:'Chambre',pieceOrdre:0,titre:'Plafonner les murs',cat:'Plâtrerie',min:6,max:6,qui:'Alex',ordre:1,fait:true,faitLe:'2026-11-12'}},
          {collection:'tasks',id:'q2',data:{projet:'p1',piece:'Chambre',pieceOrdre:0,titre:'Peindre les murs',cat:'Peinture',min:4,max:4,qui:'Alex',ordre:2,fait:false}},
          {collection:'tasks',id:'q3',data:{projet:'p1',piece:'Chambre',pieceOrdre:0,titre:'Ranger la chambre',cat:'Finitions',min:1,max:1,qui:'',ordre:3,fait:false}},
          {collection:'tasks',id:'q4',data:{projet:'p1',piece:'Cave',pieceOrdre:5,titre:'Couler la chape',cat:'Sols',min:2,max:2,qui:'Alex',ordre:1,fait:true,faitLe:'2026-12-04'}},
          {collection:'tasks',id:'q5',data:{projet:'p1',piece:'Cave',pieceOrdre:5,titre:'Poser le carrelage au sol',cat:'Carrelage',min:5,max:5,qui:'Alex',ordre:2,fait:false}},
          {collection:'tasks',id:'q6',data:{projet:'p1',piece:'Cave',pieceOrdre:5,titre:'Refaire le tableau électrique',cat:'Électricité',min:8,max:8,qui:'',art:true,ordre:0,fait:false,date:'2026-12-17'}},
          {collection:'tasks',id:'q7',data:{projet:'p1',piece:'Entrée',pieceOrdre:3,titre:'Trier les outils',cat:'',min:1,max:1,qui:'Noa',ordre:9,fait:false,date:'2026-12-01'}}];"""
        BL="id=>coBloque(tasks.find(t=>t.id===id),plan(cur))"
        pg=new(b);pg.add_init_script(CX);go(pg,'#bord')
        check('Ancien écran (COACH_ON=false) : intact, pour pouvoir y revenir',not pg.evaluate('COACH_ON') and pg.locator('#coMain').count()==0 and pg.is_visible('#pCard') and pg.is_visible('#wFin') and 'En retard' in pg.text_content('#bAlerts'))
        go(pg,'#planning');check('Ancien écran : #planning n’ouvre pas de page à part',pg.locator('#coPlan').count()==0 and not pg.errs,pg.errs[:1])
        pg=new(b,390,844);pg.add_init_script(CX);go(pg,'#bord',UR)
        check('Coach : les quatre blocs et la date de fin, plus les anciennes zones',all(pg.is_visible(x) for x in('#coNow','#coOub','#coBie','#coFait','#coEnd')) and not pg.is_visible('#zOk') and not pg.is_visible('#zAtt') and not pg.is_visible('#pCard'))
        check('Coach : une tâche que rien ne bloque est prête, même avec une date dépassée',pg.evaluate(BL,'q2')=='' and pg.evaluate(BL,'q7')=='' and pg.evaluate(BL,'a')=='')
        check('Coach : dit pourquoi c’est débloqué (plafonnage sec)','« Plafonner les murs » est sec' in pg.inner_text('#coNow'),pg.inner_text('#coNow'))
        check('Coach : ce qui bloque, en mots',pg.evaluate(BL,'q3')=='après « Peindre les murs »' and '« Couler la chape » sera sec' in pg.evaluate("(()=>{const x=tasks.find(t=>t.id==='q6');x.fait=true;planMemo.clear();const r=coBloque(tasks.find(t=>t.id==='q5'),plan(cur));x.fait=false;planMemo.clear();return r})()") and pg.evaluate(BL,'c')=='il faut d’abord « Acheter la porte »' and 'livraison de « Pots de peinture »' in pg.evaluate(BL,'i') and 'jour choisi' in pg.evaluate(BL,'q6'),[pg.evaluate(BL,x) for x in('q3','q5','c','i','q6')])
        check('Coach : une tâche n’est jamais à la fois prête et bloquée, aucune ne manque',pg.evaluate("(()=>{const T=tasks.filter(t=>t.cat!=='Achat'&&!t.fait),L=coListes(plan(cur),T);return L.pret.length+L.bientot.length===T.length&&L.pret.every(t=>!L.bientot.some(x=>x.t===t))})()"))
        o=pg.inner_text('#coOub');check('N’oublie pas : l’achat et ce qu’on ne pourra pas faire sans lui','Acheter la porte' in o and 'Sinon, tu ne pourras pas faire « Installer la porte »' in o,o)
        check('Coach : jamais « en retard »',all('retard' not in (go(pg,h,UR),pg.evaluate("document.querySelector('main')?document.querySelector('main').innerText:document.body.innerText"))[1].lower() for h in('#bord','#planning','#accueil','#soonai','#taches','#achats')))
        check('Date de fin : tout le chantier, achats compris',pg.evaluate("(()=>{const T=tasks.filter(t=>t.cat!=='Achat'&&!t.fait),c=plan(cur,{complet:true}).res;return T.every(t=>c.get(t.id).st==='ok')&&finOf(plan(cur,{complet:true}),T).e>=finOf(plan(cur),T).e})()"))
        go(pg,'#bord',UR);check('Coach : rien n’est écrit en regardant',nw(pg)==0)
        pg.evaluate("$('coNow').querySelector('.nxs').open=true");pg.click('#coNow [data-ck="q2"]');pg.wait_for_timeout(300);t=pg.inner_text('#coDit')
        check('C’est fait : bravo, et ce que ça débloque','« Peindre les murs », c’est fait' in t and 'Tu viens de débloquer' in t and 'Ranger la chambre' in t and pg.evaluate("W.flat().pop().data.fait")==True,t)
        pg.click('#toastB');pg.wait_for_timeout(300);check('Bravo : annuler le retire','c’est fait' not in pg.inner_text('#coDit') and pg.evaluate(BL,'q3')!='')
        t0=pg.inner_text('#coNow h3');pg.click('#coNow [data-later]');pg.wait_for_timeout(300)
        check('Pas maintenant : la tâche passe dans Bientôt',pg.inner_text('#coNow h3')!=t0 and t0 in pg.text_content('#coBie'),t0);pg.click('#toastB');pg.wait_for_timeout(200)
        pg.click('#coNow [data-moi="Noa"]');pg.wait_for_timeout(200);check('Coach : filtre par Homie','Peindre les murs' not in pg.text_content('#coNow') and 'Trier les outils' in pg.text_content('#coNow'));pg.click('#coNow [data-moi=""]')
        pg.click('#coOub [data-acmd]');pg.wait_for_timeout(200);check('N’oublie pas : « C’est commandé » ouvre la livraison',pg.evaluate("document.getElementById('cmdDlg').open"));pg.keyboard.press('Escape');pg.wait_for_timeout(300)
        pg.click('#coEnd a');pg.wait_for_timeout(300)
        check('Planning à part : date, jour par jour sur téléphone, dates à retenir',pg.evaluate('location.hash')=='#planning' and 'vers le' in pg.inner_text('#coPlanT') and pg.is_visible('#coJours') and not pg.is_visible('#pCard') and 'Refaire le tableau électrique' in pg.inner_text('#coDates') and not pg.is_visible('#coMain'))
        pg.click('[data-covue="tableau"]');pg.wait_for_timeout(200);check('Planning à part : le tableau reste disponible',pg.is_visible('#gantt .gb[data-drag]') and not pg.is_visible('#coJours'))
        check('Planning à part : pas de débordement sur téléphone',pg.evaluate('document.documentElement.scrollWidth')<=390)
        pg.click('#coPlanT [data-help="finc"]');pg.wait_for_timeout(300);check('Date de fin : le ⓘ explique','de travail' in pg.inner_text('#hlpT'));pg.keyboard.press('Escape');pg.wait_for_timeout(200)
        pg.click('#coPlanT a');pg.wait_for_timeout(300);check('« Ma semaine » ramène au coach',pg.is_visible('#coNow'))
        check('où est quoi (version coach) : chaque repère existe à l’écran',pg.evaluate("repL().filter(r=>r.h==='#planning').every(r=>document.querySelector(r.s))") and pg.evaluate("repL().some(r=>r.h==='#planning')"))
        check('Coach : aucune erreur (téléphone)',not pg.errs,pg.errs[:1])
        pg=new(b,1200,1000);pg.add_init_script(CX);go(pg,'#planning',UR);n=nw(pg)
        check('Planning à part : le tableau d’abord sur ordinateur',pg.is_visible('#gantt') and not pg.is_visible('#coJours'))
        pg.click('#gantt [data-day="2026-12-07"]');pg.wait_for_timeout(200);check('Planning à part : le détail d’un jour s’ouvre',pg.is_visible('#dSec'))
        # conseil du jour de SoonAi : t1 = première tâche prête envoyée, etc.
        FA="window.FAKE_ASSIST=b=>{const c=b.contexte;if(!c.pret)return{texte:'Voilà pourquoi.',propositions:[]};const p=c.pret.find(t=>t.titre==='Poncer le parquet'),q=c.bientot[0];return{texte:'```json\\n'+JSON.stringify({conseil:window.CS||'Ponce le parquet <b>aujourd’hui</b>, la suite sera prête.',taches:window.CI||[p.id,q.id]})+'\\n```',propositions:[]}};"
        pg=new(b,390,844);pg.add_init_script(CX+FA);go(pg,'#bord',UR);pg.wait_for_timeout(300);t=pg.inner_text('#coDit')
        check('Conseil : montré comme du texte, avec ses tâches, et sa tâche passe en tête','Mon conseil du jour'.lower() in t.lower() and 'Ponce le parquet <b>aujourd’hui</b>' in t and pg.locator('#coDit [data-ed]').count()==2 and pg.inner_text('#coNow h3')=='Poncer le parquet',t)
        pg.evaluate("localStorage.removeItem('hs_conseil_p1');render()");pg.wait_for_timeout(200);a=pg.evaluate('AI[0]');check('Conseil : résumé court, sans outil, message entier',a['outils']==[] and len(a['message'])<2000 and 'taches' not in a['contexte'] and len(json.dumps(a['contexte']))<6000 and any('après « Peindre les murs »'==x['raison'] for x in a['contexte']['bientot']),len(json.dumps(a['contexte'])))
        check('Conseil : HomeSoon donne les indices (ce que ça débloque)',next(t for t in a['contexte']['pret'] if t['titre']=='Peindre les murs')['debloque']==['Ranger la chambre'])
        pg2=new(b,390,844);pg2.add_init_script(CX+FA+"FAKE_EXTRA.push({collection:'tasks',id:'q8',data:{projet:'p1',piece:'Bureau',pieceOrdre:6,titre:'Peindre le bureau',cat:'Peinture',min:3,max:3,qui:'Noa',ordre:1,fait:false}});");go(pg2,'#bord',UR);pg2.evaluate("localStorage.removeItem('hs_conseil_p1');render()");pg2.wait_for_timeout(200)
        g=pg2.evaluate('AI[0].contexte.meme_travail');check('Conseil : le même travail prêt dans deux pièces est signalé à SoonAi',any({'Peindre les murs (Chambre)','Peindre le bureau (Bureau)'}<=set(x['taches']) for x in g),g);pg2.close()
        for h in('#achats','#bord','#planning','#bord'):go(pg,h,UR)
        check('Conseil : gardé, un seul appel par jour, rien d’écrit dans le chantier',pg.evaluate('AI.length')==0 and pg.is_visible('.cocs') and nw(pg)==0)
        pg.evaluate("(()=>{const c=JSON.parse(localStorage.getItem('hs_conseil_p1'));c.d='2026-12-04';localStorage.setItem('hs_conseil_p1',JSON.stringify(c))})()");go(pg,'#bord',UR)
        check('Conseil : le lendemain sans changement, pas de nouvel appel',pg.evaluate('AI.length')==0 and pg.is_visible('.cocs'))
        pg.evaluate("(()=>{const c=JSON.parse(localStorage.getItem('hs_conseil_p1'));c.sig='x';localStorage.setItem('hs_conseil_p1',JSON.stringify(c))})()");go(pg,'#bord',UR);pg.wait_for_timeout(200)
        check('Conseil : le lendemain et le chantier a changé, un nouvel appel',pg.evaluate('AI.length')==1)
        pg.click('[data-cocs="plus"]');pg.wait_for_timeout(300);check('Conseil : « Explique-moi » ouvre SoonAi avec la question',pg.is_visible('#aiDlg') and 'conseil du jour' in pg.evaluate('AI[AI.length-1].message') and 'taches' in pg.evaluate('AI[AI.length-1].contexte'))
        pg.evaluate('closeAI()');pg.click('#coNow [data-ck="k"]');pg.wait_for_timeout(200);pg.click('[data-cobrv]');pg.wait_for_timeout(200);check('Conseil : disparaît quand sa tâche est faite, sans nouvel appel',pg.locator('.cocs').count()==0 and pg.evaluate('AI.length')==2)
        check('Conseil : aucune erreur, pas de débordement',not pg.errs and pg.evaluate('document.documentElement.scrollWidth')<=390,pg.errs[:1])
        pg=new(b,390,844);pg.add_init_script(CX+FA);go(pg,'#bord',UR);pg.wait_for_timeout(200);pg.click('[data-cocs="lu"]');pg.wait_for_timeout(200);go(pg,'#bord',UR)
        check('Conseil : « Compris » le range jusqu’au prochain',pg.locator('.cocs').count()==0 and pg.evaluate('AI.length')==0)
        for nom,x in(('une tâche inventée',"window.CI=['t99'];"),('un ton de reproche',"window.CS='Tu es en retard.';")):
            pg=new(b,390,844);pg.add_init_script(CX+x+FA);go(pg,'#bord',UR);pg.wait_for_timeout(200)
            check('Conseil : écarté avec '+nom,pg.locator('.cocs').count()==0 and pg.is_visible('#coNow') and pg.evaluate("JSON.parse(localStorage.getItem('hs_conseil_p1')).t")=='')
        pg=new(b,390,844);pg.add_init_script(CX);go(pg,'#bord',UR);pg.wait_for_timeout(200);pg.evaluate('render()');pg.evaluate('render()');pg.wait_for_timeout(100)
        check('Conseil : SoonAi absent, l’écran marche et un seul essai',pg.evaluate('AI.length')==1 and pg.locator('.cocs,.cocsa').count()==0 and pg.is_visible('#coNow') and not pg.errs)
        pg=new(b);pg.add_init_script(CX+FA);go(pg,'#bord');check('Ancien écran : le conseil n’est jamais appelé',pg.evaluate('AI.length')==0)
        pg=new(b,390,844);pg.add_init_script(CX+INIT_PUSH);go(pg,'#bord',UR);pg.wait_for_timeout(300);check('Coach : la proposition de notifications est toujours là',pg.is_visible('#coNot .nnote [data-non]'))
        for lw in(390,1200):
            pg=new(b,lw,900);pg.add_init_script(CX);w=0
            for h in('#soonai','#accueil','#bord','#planning','#taches','#achats','#reglages','#maison'):go(pg,h,UR);w+=nw(pg)
            check(f'Coach, comme en prod ({lw} px) : tous les écrans s’ouvrent sans erreur et sans rien écrire',pg.evaluate("ENV==='prod'&&COACH_ON") and not pg.errs and w==0 and pg.evaluate('document.documentElement.scrollWidth')<=lw,pg.errs[:1])
        pg=new(b,390,844);pg.goto(UV+'?env=test#bord');pg.reload();pg.wait_for_timeout(500);check('Coach : compte vide, aucune erreur',not pg.errs,pg.errs[:1])
        pg=new(b)  # page neuve d'ordinateur pour les thèmes suivants (série l'un après l'autre)
    if T('planning'):
        # --- planning : glisser une barre
        go(pg,'#bord');n=nw(pg);pg.locator('.gwrap').scroll_into_view_if_needed();pg.wait_for_timeout(200)
        bar=pg.locator('#gantt .gb[data-drag]',has_text='Fabriquer').first;bid=bar.get_attribute('data-gt')
        cell=pg.locator('.gc[data-gd="2026-12-10"][data-gk*=Noa]').first
        bb=bar.bounding_box();cb=cell.bounding_box()
        pg.mouse.move(bb['x']+10,bb['y']+10);pg.mouse.down();pg.mouse.move(bb['x']+40,bb['y']+30,steps=4);pg.mouse.move(cb['x']+cb['width']/2,cb['y']+10,steps=8);pg.mouse.up();pg.wait_for_timeout(300)
        check('glisser-déposer dans le planning',nw(pg)==n+1 and pg.evaluate('(x=>Array.isArray(x)?x[0]:x)(W[W.length-1]).data.qui')=='Noa',pg.evaluate('JSON.stringify(W[W.length-1])'))
        if pg.is_visible('#toastB'):pg.click('#toastB');pg.wait_for_timeout(200)
        c=pg.locator('#gantt .gc[data-gd="2026-12-09"][data-gk*=Alex]');c.click(position={'x':10,'y':c.bounding_box()['height']-8});pg.wait_for_timeout(200)
        check('case vide → nouvelle tâche préremplie',pg.evaluate("document.getElementById('dlg').open") and pg.input_value('#fDebut')=='2026-12-09');pg.keyboard.press('Escape')
        go(pg,'#bord')
        check('planning : tâches sans personne repérées',pg.locator('#gantt .gb.free').count()>=1 and pg.is_visible('#gFree'))
        pg.locator('.gwrap').scroll_into_view_if_needed();fb=pg.locator('#gantt .gb.free').first;fid=fb.get_attribute('data-gt')
        fb.click();pg.wait_for_timeout(200);check('clic sur une tâche sans personne : menu',pg.is_visible('#lMenu'))
        n=nw(pg);pg.click('#lMenu [data-mq="Noa"]');pg.wait_for_timeout(300)
        check('menu : attribuée à Noa',nw(pg)==n+1 and pg.evaluate('(x=>Array.isArray(x)?x[0]:x)(W[W.length-1]).id')==fid and pg.evaluate('(x=>Array.isArray(x)?x[0]:x)(W[W.length-1]).data.qui')=='Noa')
        pg.click('#toastB');pg.wait_for_timeout(300)
        pg.click('[data-attrib]');pg.wait_for_timeout(200);k=pg.locator('#atL .atr').count()
        check('fenêtre « attribuer » : liste des tâches sans personne',pg.evaluate("document.getElementById('atDlg').open") and k>=2,k)
        ks=pg.eval_on_selector_all('#atL .atr select','e=>e.filter(x=>x.value).length')
        n=nw(pg);pg.click('#atFrm .pri');pg.wait_for_timeout(300)
        check('attribution en lot (propositions validées)',nw(pg)==n+1 and len(pg.evaluate('W[W.length-1]'))==ks and all(x['data']['qui'] for x in pg.evaluate('W[W.length-1]')))
        check('plus de barre sans personne dans le planning',pg.locator('#gantt .gb.free').count()==0)
        pg.click('#toastB');pg.wait_for_timeout(300);check('annuler l’attribution en lot',pg.locator('#gantt .gb.free').count()>=1)
        pg.select_option('#gPer','30');pg.wait_for_timeout(200);check('vue mois',pg.locator('#gantt button.gh').count()>=20)
        pg.select_option('#gPer','7')
    if T('pieces'):
        # --- pièces
        go(pg,'#taches');check('cartes des pièces',pg.locator('.pcard[data-piece]').count()==3)
        pg.click('.pcard[data-piece="Cuisine"]');pg.wait_for_timeout(200)
        hs=pg.eval_on_selector_all('#list .rh2 h3','e=>e.map(x=>x.textContent)')
        check('pièce groupée par étape',hs[:1]==['Menuiserie et équipements'],hs)
        check('fourniture affichée sur la ligne de sa tâche (pas de ligne d’achat à part)',pg.locator('#list .lr[data-id="c"] + .kitw .kit .pa').count()==1 and pg.locator('#list .lr[data-id="ach1"]').count()==0)
        pg.click('#list .tt[data-ed="c"]');pg.wait_for_timeout(200);pg.click('#fFour [data-lnc="four"]');pg.wait_for_timeout(100)
        check('fiche › À acheter › « ajouter » : prêt à écrire une fourniture de plus',pg.evaluate("document.activeElement.id")=='fFourIn' and 'Acheter la porte' in pg.inner_text('#fFourL'))
        pg.fill('#fFourIn','Poignée de porte');pg.press('#fFourIn','Enter');pg.wait_for_timeout(100);n=nw(pg);pg.click('#frm .pri');pg.wait_for_timeout(300)
        wl=pg.evaluate('W[W.length-1]')
        check('nouvelle fourniture : achat créé et relié à la tâche (2 lignes en une écriture)',nw(pg)==n+1 and len(wl)==2 and wl[1]['data']['cat']=='Achat' and wl[1]['id'] in wl[0]['data']['attends'] and 'ach1' in wl[0]['data']['attends'],wl if not isinstance(wl,list) else [x['data'].get('attends') for x in wl])
        check('deux fournitures sur la tâche',pg.locator('#list .lr[data-id="c"] + .kitw .kit .pa').count()==2)
        n=nw(pg);pg.fill('.qadd','Peindre le mur du fond');pg.press('.qadd','Enter');pg.wait_for_timeout(300)
        check('ajout rapide : catégorie devinée',nw(pg)==n+1 and pg.evaluate('(x=>Array.isArray(x)?x[0]:x)(W[W.length-1]).data.cat')=='Peinture',pg.evaluate('(x=>Array.isArray(x)?x[0]:x)(W[W.length-1]).data.cat'))
        n=nw(pg);pg.click('#list .ld[data-ld="a"]');pg.fill('.ldin','2-3');pg.press('.ldin','Enter');pg.wait_for_timeout(250)
        check('durée modifiée sur place',nw(pg)==n+1 and pg.evaluate('[(x=>Array.isArray(x)?x[0]:x)(W[W.length-1]).data.min,(x=>Array.isArray(x)?x[0]:x)(W[W.length-1]).data.max]')==[2,3])
        qid=pg.evaluate("W.flat().find(r=>r.data&&r.data.titre==='Peindre le mur du fond').id");pg.click(f'#list .tt[data-ed="{qid}"]');pg.wait_for_timeout(200);pg.evaluate("document.getElementById('bDel').click()");pg.wait_for_timeout(300)
        check('fiche tâche : « Supprimer » supprime vraiment la tâche',not pg.evaluate("document.getElementById('dlg').open") and pg.locator(f'#list .lr[data-id="{qid}"]').count()==0 and pg.evaluate(f"(window.DEL||[]).some(m=>m.id==='{qid}')"))
        check('aucun identifiant en double dans la page',pg.evaluate("(()=>{const c={};for(const e of document.querySelectorAll('[id]'))c[e.id]=(c[e.id]||0)+1;return Object.keys(c).filter(k=>c[k]>1)})()")==[])
        pg.click('#list .tt[data-ed="c"]');pg.wait_for_timeout(200)
        check('fiche : « il te faut avant » l’achat',('Il te faut avant' in pg.inner_text('#fCtx')))
        pg.click('#fCtx .chp.ac');pg.wait_for_timeout(200);check('pastille achat → fiche de l’achat',pg.input_value('#fTitre')=='Acheter la porte')
        pg.click('#fCtx .chp.pc');pg.wait_for_timeout(200);check('pastille pièce ferme la fiche et ouvre la pièce',not pg.evaluate("document.getElementById('dlg').open") and pg.inner_text('.rh h2')=='Cuisine')
        pg.click('#addBtn');pg.wait_for_timeout(150);pg.fill('#fTitre','Poser le parquet')
        check('fiche : étape devinée d’après le titre et expliquée',pg.input_value('#fCat')=='Sols' and 'Sols' in pg.inner_text('#fEtp') and pg.input_value('#fEtpS')=='e3')
        check('fiche : le choix de l’étape est rangé dans « Plus d’options »',not pg.is_visible('#fEtpS') and pg.locator('#fCat').get_attribute('type')=='hidden')
        pg.click('#fEtp [data-chetp]');pg.wait_for_timeout(100);check('« changer » ouvre le choix de l’étape',pg.is_visible('#fEtpS'))
        pg.select_option('#fEtpS','e2');check('étape choisie → catégorie de cette étape','Murs' in pg.inner_text('#fEtp') and pg.input_value('#fCat')=='Isolation',pg.input_value('#fCat'))
        pg.select_option('#fEtpS','e3');check('retour à Sols',pg.input_value('#fCat')=='Sols')
        pg.click('[data-lnc="dur"]');pg.fill('#fMin','3');pg.fill('#fMax','4');n=nw(pg);pg.click('#frm .pri');pg.wait_for_timeout(300)
        check('nouvelle tâche enregistrée dans la pièce',nw(pg)==n+1 and pg.evaluate('(x=>Array.isArray(x)?x[0]:x)(W[W.length-1]).data.piece')=='Cuisine')
        # --- nouvelle pièce : quelle pièce, puis quels travaux
        pg.click('[data-piece=""]');pg.wait_for_timeout(150);pg.click('#addBtn');pg.wait_for_timeout(100)
        check('nouvelle pièce : on choisit d’abord la pièce',pg.locator('#rmTypes button').count()==12 and not pg.is_visible('#rmMore'))
        pg.click('[data-rt="sdb"]');pg.wait_for_timeout(100)
        check('pièce choisie : la liste se replie, les travaux sont là, nom et mesures rangés',not pg.is_visible('#rmTypes') and pg.inner_text('#rmSelN')=='Salle de bain' and pg.is_visible('#rmBr') and pg.is_visible('#rmS') and not pg.is_visible('#rmNom') and not pg.is_visible('#rmH'))
        check('salle de bain : nom et travaux habituels préremplis',pg.input_value('#rmNom')=='Salle de bain' and pg.locator('#rmBr input[data-rb]:checked').count()==6 and pg.input_value('#rmS')=='6')
        n=nw(pg);pg.click('#roomFrm .pri');pg.wait_for_timeout(400);L=pg.evaluate('[...W].reverse().find(Array.isArray)')
        check('salle de bain : tâches et fournitures en une écriture (+ ses mesures)',nw(pg)==n+2 and len(L)>=15 and pg.evaluate("curProj().mes['Salle de bain'].s")==6,len(L))
        hs=pg.eval_on_selector_all('#list .rh2 h3','e=>e.map(x=>x.textContent)')
        check('modèle : étapes dans l’ordre, toutes les fournitures reliées',hs==['Démolition','Plomberie et électricité','Sols','Carrelage','Menuiserie et équipements','Peinture','Finitions et nettoyage'],hs)
        check('modèle : prix indicatifs et quantités',all(x['data']['pe']>0 for x in L if x['data']['cat']=='Achat') and any('m²' in x['data']['titre'] for x in L))
        pg.click('#list .tt >> text=Poser le carrelage');pg.wait_for_timeout(200)
        pg.click('#fAide summary');check('fiche d’une tâche de modèle : aide débutant',pg.is_visible('#fAideT') and 'Piège classique' in pg.inner_text('#fAideT'))
        pg.click('#bCancel')
        pg.click('[data-piece=""]');pg.wait_for_timeout(150);pg.click('#addBtn');pg.click('[data-rt="sdb"]');pg.wait_for_timeout(100)
        check('deuxième salle de bain : nom « Salle de bain 2 »',pg.input_value('#rmNom')=='Salle de bain 2')
        pg.click('#rmCh');pg.click('[data-rt="bureau"]');pg.wait_for_timeout(100)
        check('bureau : pas de carrelage ni de plomberie proposés d’office','Carrelage' not in pg.inner_text('#rmPrev') and 'Plomberie' not in pg.inner_text('#rmPrev') and pg.input_value('#rmNom')=='Bureau')
        t1=pg.inner_text('#rmSum');pg.check('[data-rb="portes"]');pg.wait_for_timeout(100);pg.fill('[data-rq="portes|np"]','2');pg.dispatch_event('[data-rq="portes|np"]','input');pg.wait_for_timeout(100)
        pg.click('[data-rba="peint"][data-v="1"]');pg.wait_for_timeout(100)
        check('bureau : le résumé suit les cases et l’artisan',pg.inner_text('#rmSum')!=t1 and 'Poser les portes' in pg.inner_text('#rmPrev') and 'artisan' in pg.inner_text('#rmPrev').lower(),pg.inner_text('#rmSum'))
        n=nw(pg);pg.click('#roomFrm .pri');pg.wait_for_timeout(400);L=pg.evaluate('[...W].reverse().find(Array.isArray)')
        pm=[x['data'] for x in L if x['data']['titre'] in('Peindre les murs','Peindre le plafond')]
        check('bureau : peinture confiée à un artisan et chiffrée, portes ajoutées',pm and all(x['art'] for x in pm) and sum(x['pe'] for x in pm)>0 and any(x['data']['titre']=='2 portes intérieures avec huisserie' for x in L),pm)
        pg.click('[data-piece=""]');pg.wait_for_timeout(150);pg.click('#addBtn');pg.click('[data-rt="autre"]');pg.fill('#rmNom','Cave');pg.wait_for_timeout(50)
        check('autre : rien de coché, pièce vide annoncée','vide' in pg.inner_text('#rmSum'))
        n=nw(pg);pg.click('#roomFrm .pri');pg.wait_for_timeout(300)
        check('pièce vide : la fiche d’une nouvelle tâche s’ouvre, seules ses mesures sont écrites',pg.evaluate("document.getElementById('dlg').open") and nw(pg)==n+1 and pg.evaluate("W[W.length-1].collection")=='projets');pg.click('#bCancel')
    if T('pieces'):
        # --- nouvelle tâche : HomeSoon devine la durée et les fournitures, résumé en lignes « changer »
        pg=new(b,390,844);go(pg,'#bord');pg.evaluate("openDlg(null)");pg.wait_for_timeout(150)
        check('fiche courte : durée, qui, quand repliés en lignes',not pg.is_visible('#fDurP') and not pg.is_visible('#fWhen') and not pg.is_visible('#fFourIn') and pg.inner_text('#fSumWhen')=='Dès que possible')
        pg.fill('#fTitre','Peindre les murs');pg.select_option('#fPieceS','Salon');pg.wait_for_timeout(100)
        mn,mx=float(pg.input_value('#fMin') or 0),float(pg.input_value('#fMax') or 0)
        check('durée devinée d’après le titre et la pièce',0<mn<=mx and 'modèles' in pg.inner_text('#fSumDurS') and 'h' in pg.inner_text('#fSumDur'),(mn,mx,pg.inner_text('#fSumDurS')))
        sg=pg.locator('#fFourL [data-fs]')
        check('fournitures proposées, cochées d’avance',sg.count()==1 and sg.is_checked() and 'Peinture' in pg.inner_text('#fFourL'),pg.inner_text('#fFourL'))
        pg.click('[data-lnc="dur"]');pg.click('#fDurP [data-dur="2"]');pg.wait_for_timeout(50)
        check('durée choisie : la ligne se referme et suit',not pg.is_visible('#fDurP') and pg.inner_text('#fSumDur')=='2 h' and pg.inner_text('#fSumDurS')=='')
        pg.fill('#fTitre','Peindre le plafond');pg.wait_for_timeout(50)
        check('une durée choisie à la main n’est plus devinée',pg.input_value('#fMin')=='2' and pg.input_value('#fMax')=='2')
        n=nw(pg);pg.click('#frm .pri');pg.wait_for_timeout(300)
        w=pg.evaluate('W[W.length-1]');rows=w if isinstance(w,list) else [w]
        t=[r['data'] for r in rows if r['data']['cat']!='Achat'];a=[r for r in rows if r['data']['cat']=='Achat']
        check('fourniture cochée créée aux achats, avec son prix indicatif, et reliée',nw(pg)==n+1 and len(t)==1 and len(a)==1 and a[0]['data']['pe']>0 and t[0]['attends']==[a[0]['id']],json.dumps(w)[:400])
        pg.evaluate("openDlg(null)");pg.wait_for_timeout(100);pg.fill('#fTitre','Peindre les murs');pg.select_option('#fPieceS','Salon');pg.wait_for_timeout(50)
        sg=pg.locator('#fFourL [data-fs]');check('déjà dans les achats de la pièce : repris, pas doublé',sg.count()==1 and '≈' not in pg.inner_text('#fFourL') and 'nouvelle' not in pg.inner_text('#fFourL'),pg.inner_text('#fFourL'))
        m2=pg.input_value('#fMin')
        sg.first.uncheck();pg.wait_for_timeout(50);n=nw(pg);pg.click('#frm .pri');pg.wait_for_timeout(300)
        w=pg.evaluate('W[W.length-1]');rows=w if isinstance(w,list) else [w]
        check('fourniture décochée : rien de relié',nw(pg)==n+1 and len(rows)==1 and rows[0]['data']['attends']==[],json.dumps(w)[:300])
        pg.evaluate("openDlg(null)");pg.wait_for_timeout(100);pg.fill('#fTitre','Peindre les murs');pg.select_option('#fPieceS','Cuisine');pg.wait_for_timeout(50)
        check('même titre déjà estimé : sa durée passe avant les modèles',pg.input_value('#fMin')==m2 and 'avais prévu pour « Peindre les murs » (Salon)' in pg.inner_text('#fSumDurS'),pg.inner_text('#fSumDurS'))
        pg.fill('#fTitre','Ranger le grenier');pg.wait_for_timeout(50)
        check('titre inconnu : « je ne sais pas », aucune fourniture inventée',pg.input_value('#fMin')=='' and pg.inner_text('#fSumDur')=='Je ne sais pas' and pg.locator('#fFourL [data-fs]').count()==0)
        pg.click('#bCancel');pg.evaluate("openDlg('c')");pg.wait_for_timeout(100)
        check('tâche existante : rien n’est deviné, le résumé montre ses valeurs',pg.inner_text('#fSumT').startswith('Les détails') and pg.locator('#fFourL [data-fs]').count()==0)
        # --- pièce : un menu déroulant avec toutes les pièces du chantier, et « + Nouvelle pièce… »
        pg.click('#bCancel');pg.evaluate("openDlg(null)");pg.wait_for_timeout(100)
        o=pg.evaluate("[...document.querySelectorAll('#fPieceS option')].map(x=>x.value)");rs=pg.evaluate("rooms().map(r=>r.n)")
        check('pièce : menu déroulant avec toutes les pièces du chantier, sans pièce choisie d’avance',pg.input_value('#fPieceS')=='' and o[0]=='' and o[1:-1]==rs and o[-1]=='__new' and not pg.is_visible('#fPieceN'),(o,rs))
        pg.fill('#fTitre','Isoler les combles');pg.select_option('#fPieceS','__new');pg.wait_for_timeout(50)
        check('« + Nouvelle pièce… » ouvre un champ pour la nommer',pg.is_visible('#fPieceN') and pg.evaluate("document.activeElement.id")=='fPieceN')
        pg.fill('#fPieceN','Grenier');n=nw(pg);pg.click('#frm .pri');pg.wait_for_timeout(300)
        w=pg.evaluate('W[W.length-1]');rows=w if isinstance(w,list) else [w]
        check('nouvelle pièce : la tâche y est créée',nw(pg)==n+1 and rows[0]['data']['piece']=='Grenier',json.dumps(w)[:300])
        pg.evaluate("openDlg('c')");pg.wait_for_timeout(100)
        check('tâche existante : sa pièce est choisie dans le menu',pg.input_value('#fPieceS')==pg.evaluate("tasks.find(t=>t.id==='c').piece"));pg.click('#bCancel')
        check('fiche sans erreur',not pg.errs,pg.errs)
    if T('telephone'):
        # --- boutons à icône : une action se voit (une icône et un mot), se touche sans viser, et rien ne dépasse de l'écran
        pg=new(b,390,844);pg.add_init_script("window.FAKE_FOYER={foyer_id:'f-1',role:'proprio'}");mal=[];large=[];lien=[]
        for h in ['#accueil','#soonai','#bord','#taches','#achats','#reglages','#maison','piece']:
            go(pg,'#taches' if h=='piece' else h)
            if h=='piece':pg.locator('.pcard').first.click();pg.wait_for_timeout(200)
            mal+=pg.evaluate("[...document.querySelectorAll('.ib,.sosug button,.hmb button,.nxb button,.sob button,.swl')].filter(e=>e.checkVisibility()&&e.getClientRects().length&&(!e.querySelector('svg')||!e.innerText.trim()||e.getBoundingClientRect().height<36)).map(e=>e.outerHTML.slice(0,90))")
            lien+=pg.evaluate("[...document.querySelectorAll('button.lk,button.lnk')].filter(e=>e.checkVisibility()&&!e.matches('.tt,.glh,.sab .lk')).map(e=>e.innerText)")
            if pg.evaluate('document.documentElement.scrollWidth>innerWidth'):large.append(h)
        check('boutons à icône : une icône, un mot, au moins 36 px',not mal,mal[:3])
        check('aucune action cachée dans une simple phrase',not lien,lien)
        check('téléphone : aucune page plus large que l’écran',not large,large)
        o=new(b);go(o,'#accueil');op=lambda q:o.evaluate("q=>getComputedStyle(document.querySelector(q).closest('.ph')).opacity",q);v1=op('#prioBtn');go(o,'#maison');v2=op('#mPdf');o.close()
        check('ordinateur : « Changer l’ordre » et « Exporter en PDF » se voient (ils étaient transparents)',v1=='1' and v2=='1',(v1,v2))
        go(pg,'#accueil');pg.click('#hHm [data-foyer]');pg.wait_for_timeout(200);check('accueil : « Inviter » ouvre Mon foyer',pg.evaluate("document.getElementById('invDlg').open"));pg.keyboard.press('Escape');pg.wait_for_timeout(200)  # fermer revient d'un cran dans l'historique : attendre avant de changer de page
        go(pg,'#taches');pg.locator('.pcard').first.click();pg.wait_for_timeout(200);pg.locator('#list .tt').first.click();pg.wait_for_timeout(200)
        pg.click('#fSum [data-ln="dur"] .lnk',force=True);check('fiche : toucher la ligne « Durée » l’ouvre, sans viser « changer »',pg.is_visible('#fDurP'));pg.close()
    if T('pieces'):
        # --- mesures des pièces : notées une fois, elles servent aux durées et aux quantités
        pg=new(b,390,844);go(pg,'#taches');pg.click('[data-piece="Salon"]');pg.wait_for_timeout(200)
        check('pièce sans mesures : « Noter ses mesures »','Noter juste ses mesures' in pg.inner_text('.pmes'))
        pg.click('[data-mes]');pg.wait_for_timeout(100);pg.fill('#mS','18');pg.fill('#mH','2.7');pg.fill('#mPo','1');pg.fill('#mFe','2');pg.wait_for_timeout(50)
        check('mesures : surface des murs calculée (portes et fenêtres déduites)','40,8 m² de murs' in pg.inner_text('#mCalc'),pg.inner_text('#mCalc'))
        n=nw(pg);pg.click('#mesFrm .pri');pg.wait_for_timeout(300)
        w=pg.evaluate('W[W.length-1]');w=w[0] if isinstance(w,list) else w
        check('mesures enregistrées avec le chantier',nw(pg)==n+1 and w['collection']=='projets' and w['data']['mes']['Salon']=={'s':18,'h':2.7,'po':1,'fe':2},json.dumps(w)[:300])
        check('pièce : les mesures s’affichent en haut','18 m² · 2,7 m sous plafond · 1 porte · 2 fenêtres' in pg.inner_text('.pmes'),pg.inner_text('.pmes'))
        pg.click('#addBtn');pg.wait_for_timeout(150);pg.fill('#fTitre','Peindre les murs');pg.wait_for_timeout(50)
        mx=float(pg.input_value('#fMax') or 0)
        check('nouvelle tâche : durée et peinture calculées avec les mesures de la pièce','tes mesures de la pièce (18 m²)' in pg.inner_text('#fSumDurS') and 0<mx<10 and 'Peinture 9 L' in pg.inner_text('#fFourL'),(pg.inner_text('#fSumDurS'),mx,pg.inner_text('#fFourL')))
        pg.click('#bCancel');pg.click('[data-mes]');pg.wait_for_timeout(100)
        check('mesures : la fenêtre reprend les valeurs notées',pg.input_value('#mS')=='18' and pg.input_value('#mH')=='2.7' and pg.input_value('#mFe')=='2')
        pg.fill('#mS','');n=nw(pg);pg.click('#mesFrm .pri');pg.wait_for_timeout(300)
        check('surface vidée : mesures effacées','Salon' not in (pg.evaluate("curProj().mes")) and 'Noter juste ses mesures' in pg.inner_text('.pmes'))
        pg.click('[data-piece=""]');pg.wait_for_timeout(150);pg.click('#addBtn');pg.wait_for_timeout(100);pg.click('[data-rt="ch"]');pg.wait_for_timeout(100)
        check('nouvelle pièce : hauteur, portes et fenêtres préremplies',pg.input_value('#rmH')=='2.5' and pg.input_value('#rmPo')=='1' and pg.input_value('#rmFe')=='1')
        pg.click('#rmPlus summary');t0=pg.inner_text('#rmPrev');pg.fill('#rmS','14');pg.fill('#rmH','3');pg.wait_for_timeout(100)
        check('nouvelle pièce : l’aperçu suit les mesures',pg.inner_text('#rmPrev')!=t0)
        pg.click('#roomFrm .pri');pg.wait_for_timeout(400)
        check('nouvelle pièce : ses mesures sont gardées',pg.evaluate("JSON.stringify(curProj().mes['Chambre'])")=='{"s":14,"h":3,"po":1,"fe":1}',pg.evaluate("JSON.stringify(curProj().mes)"))
        check('mesures sans erreur',not pg.errs,pg.errs)
    if T('pieces'):
        # --- plan d'une pièce (18 déc.) : forme, cotes, portes et fenêtres ; HomeSoon calcule, et le plan remplace la « pièce à peu près carrée »
        pg=new(b,390,844);go(pg,'#taches');pg.click('[data-piece="Salon"]');pg.wait_for_timeout(200)
        check('plan : proposé dans une pièce sans mesures',pg.locator('.pmes .plbtn .plico').count()==1)
        pg.click('.pmes [data-plan]');pg.wait_for_timeout(150)
        check('plan : rectangle par défaut, rien de dessiné avant les cotes, une porte prévue',pg.is_visible('#planDlg') and 'on' in pg.get_attribute('#plFormes [data-f="r"]','class') and pg.locator('#plDessin .plsol').count()==0 and pg.locator('.plo').count()==1 and 'Porte 1' in pg.inner_text('#plOuv'))
        n=nw(pg);pg.fill('[data-d="0"]','4.2');pg.fill('[data-d="1"]','3.6');pg.wait_for_timeout(80)
        R=pg.inner_text('#plRes')
        check('plan : dessiné en direct, surfaces calculées (porte déduite)',pg.locator('#plDessin svg .plsol').count()==1 and '15,1 m²' in R and '37,3 m²' in R and '14,8 m' in R and '≈ 8 L' in R,R)
        check('plan : la porte se place toute seule au milieu de son mur',pg.input_value('.plo [data-k="d"]')=='1.69')
        pg.locator('.plhit[data-w="0"]').click(force=True);pg.click('[data-padd="f"]');pg.wait_for_timeout(80)
        check('plan : un mur touché, la fenêtre s’y ajoute, centrée',pg.locator('.plo').count()==2 and pg.locator('#plDessin .plfen').count()==1 and pg.input_value('.plo >> nth=1 >> [data-k="d"]')=='1.5' and pg.locator('#plDessin .plsel').count()==1)
        pg.fill('.plo >> nth=1 >> [data-k="l"]','5');pg.wait_for_timeout(80);pg.click('#plSave');pg.wait_for_timeout(200)
        check('plan : une fenêtre plus large que son mur est refusée, rien d’écrit','dépasse du mur' in pg.inner_text('#plErr') and pg.is_visible('#planDlg') and nw(pg)==n,pg.inner_text('#plErr'))
        pg.fill('.plo >> nth=1 >> [data-k="l"]','1.2');pg.click('#plFormes [data-f="l"]');pg.wait_for_timeout(80)
        check('plan : en L, il faut le coin en moins',pg.locator('#plCotes input').count()==4 and 'quatre cotes' in pg.inner_text('#plErr'))
        pg.fill('[data-d="0"]','6');pg.fill('[data-d="1"]','5');pg.fill('[data-d="2"]','2.2');pg.fill('[data-d="3"]','1.8');pg.wait_for_timeout(80)
        R=pg.inner_text('#plRes')
        check('plan en L : vraie surface et vrais murs (6 murs)','26 m²' in R and '51,8 m²' in R and '21,2 m' in R and pg.locator('#plDessin .plhit').count()==6 and not pg.is_visible('#plErr'),R)
        pg.click('#plSave');pg.wait_for_timeout(300)
        w=pg.evaluate('W[W.length-1]');w=w[0] if isinstance(w,list) else w;M=w['data']['mes']['Salon']
        check('plan : enregistré avec le chantier, mesures remises à jour',nw(pg)==n+1 and w['collection']=='projets' and M['s']==26.04 and M['po']==1 and M['fe']==1 and M['plan']['f']=='l' and M['plan']['d']==[6,5,2.2,1.8] and len(M['plan']['o'])==2,json.dumps(M))
        check('pièce : le plan en petit et ses mesures en haut',pg.locator('.pmes .plbtn .plimg svg').count()==1 and '26 m² · 2,5 m sous plafond · 1 porte · 1 fenêtre' in pg.inner_text('.pmes'),pg.inner_text('.pmes'))
        check('plan : les calculs de HomeSoon prennent la vraie forme',abs(pg.evaluate("geo(26.04,curProj().mes.Salon).murs")-51.81)<.05)
        pg.click('#addBtn');pg.wait_for_timeout(150);pg.fill('#fTitre','Peindre les murs');pg.wait_for_timeout(50)
        check('plan : la peinture d’une nouvelle tâche vient du plan','Peinture 11 L' in pg.inner_text('#fFourL'),pg.inner_text('#fFourL'))
        pg.click('#bCancel');pg.click('.pmes .plbtn');pg.wait_for_timeout(150)
        check('plan : rouvert tel qu’enregistré','on' in pg.get_attribute('#plFormes [data-f="l"]','class') and pg.input_value('[data-d="2"]')=='2.2' and pg.locator('.plo').count()==2 and pg.is_visible('#plDel'))
        n=nw(pg);pg.click('#plDel');pg.wait_for_timeout(300)
        check('plan effacé : les mesures restent',nw(pg)==n+1 and pg.evaluate("JSON.stringify(curProj().mes.Salon)")=='{"s":26.04,"h":2.5,"po":1,"fe":1}' and pg.locator('.pmes .plbtn .plico').count()==1,pg.evaluate("JSON.stringify(curProj().mes.Salon)"))
        pg.evaluate("curProj().mes.Salon.plan={f:'r',d:[4,3],o:[{t:'p',m:2,d:1,l:.83,ht:2.04}]}");pg.goto(U+'#maison/Salon');pg.wait_for_timeout(400)
        check('Ma maison : le plan de la pièce dans sa fiche',pg.locator('#vMaison .mplan svg .plsol').count()==1 and '12 m²' in pg.inner_text('#vMaison .mplan'),pg.inner_text('#vMaison')[:300])
        check('plan sans erreur',not pg.errs,pg.errs)
    if T('pieces'):
        # --- plan dessiné au doigt sur le quadrillage (forme « Dessiner », 18 déc.)
        pg=new(b,390,844);go(pg,'#taches');pg.click('[data-piece="Salon"]');pg.wait_for_timeout(200)
        pg.click('.pmes [data-plan]');pg.wait_for_timeout(150);pg.click('#plFormes [data-f="c"]');pg.wait_for_timeout(100)
        def at(x,y):
            r=pg.locator('#plDessin svg').bounding_box();k=320/pg.evaluate('plZ');return r['x']+(10+k*x)/340*r['width'],r['y']+(10+k*y)/340*r['width']
        check('dessiner : un quadrillage vide et la marche à suivre',pg.locator('#plDessin .plq1').count()>5 and 'au moins 3' in pg.inner_text('#plErr'))
        for pt in [(1,1),(6,1),(6,3.5),(4,3.5),(4.03,5),(1.02,5)]:pg.mouse.click(*at(*pt));pg.wait_for_timeout(50)
        check('dessiner : 6 coins posés, accrochés aux 10 cm et alignés (murs droits)',pg.evaluate('JSON.stringify(plP.c)')=='[[1,1],[6,1],[6,3.5],[4,3.5],[4,5],[1,5]]' and 'premier coin' in pg.inner_text('#plErr'),pg.evaluate('JSON.stringify(plP.c)'))
        n=nw(pg);pg.mouse.click(*at(1,1));pg.wait_for_timeout(100)
        R=pg.inner_text('#plRes')
        check('dessiner : un appui sur le premier coin ferme la pièce, surfaces calculées','17 m²' in R and '17,2 m' in R and not pg.is_visible('#plErr') and pg.locator('#plDessin .plhit').count()==6,R)
        x,y=at(6,3.5);pg.mouse.move(x,y);pg.mouse.down();pg.mouse.move(x+15,y+5,steps=4);pg.mouse.move(*at(6.5,3.5),steps=4);pg.mouse.up();pg.wait_for_timeout(100)
        check('dessiner : un coin glissé, la surface suit',pg.evaluate('JSON.stringify(plP.c[2])')=='[6.5,3.5]' and '17,6 m²' in pg.inner_text('#plRes'))
        x,y=at(6.5,3.5);pg.mouse.move(x,y);pg.mouse.down();pg.mouse.move(*at(2,6),steps=6);pg.mouse.up();pg.wait_for_timeout(100)
        check('dessiner : des murs qui se croisent sont refusés','se croisent' in pg.inner_text('#plErr'))
        pg.click('[data-lib="undo"]');pg.wait_for_timeout(50)
        check('dessiner : « retirer le dernier coin » rouvre la pièce',pg.evaluate('plP.z')==False and 'premier coin' in pg.inner_text('#plErr'))
        x,y=at(2,6);pg.mouse.move(x,y);pg.mouse.down();pg.mouse.move(*at(6.5,3.5),steps=6);pg.mouse.up();pg.mouse.click(*at(1,1));pg.wait_for_timeout(100)
        pg.click('#plSave');pg.wait_for_timeout(300)
        M=pg.evaluate("curProj().mes.Salon")
        check('dessiner : enregistré, coins ramenés contre le bord',nw(pg)==n+1 and M['plan']['f']=='c' and M['plan']['c']==[[0,0],[5,0],[5.5,2.5],[3,2.5],[3,4],[0,4]] and M['s']==17.63,json.dumps(M))
        check('dessiner : le plan en petit dans la pièce',pg.locator('.pmes .plbtn .plimg .plsol').count()==1)
        pg.click('.pmes .plbtn');pg.wait_for_timeout(200)
        check('dessiner : rouvert à sa place sur le quadrillage','on' in pg.get_attribute('#plFormes [data-f="c"]','class') and pg.locator('#plDessin .plpt').count()==6 and '17,6 m²' in pg.inner_text('#plRes'))
        check('dessiner sans erreur',not pg.errs,pg.errs)
    if T('budget'):
        # --- budget
        go(pg,'#achats');check('budget : groupé par pièce par défaut',pg.get_attribute('[data-g=piece]','aria-pressed')=='true')
        pg.click('tr[data-prix="Cuisine"]');pg.wait_for_timeout(200)
        check('fenêtre des prix ouverte',pg.evaluate("document.getElementById('prDlg').open"))
        pg.fill('.prr [data-k=pe]','300');n=nw(pg);pg.click('#prFrm .pri');pg.wait_for_timeout(300)
        check('prix enregistrés en lot',nw(pg)==n+1 and pg.evaluate('W[W.length-1][0].data.pe')==300)
        pg.click('#toastB');pg.wait_for_timeout(300);check('annuler les prix','300' not in pg.inner_text('tr[data-prix="Cuisine"]'))
        rates=pg.evaluate("""async()=>{const att=ms=>new Promise(r=>{const t=performance.now(),f=()=>performance.now()-t>=ms?r():requestAnimationFrame(f);f()});let ko=0;
          for(const ms of[0,1,4,10,20,40]){location.hash='#achats';await att(60);$('prDlg').showModal();await att(60);$('prDlg').close();await att(ms);location.hash='#bord';await att(150);if(location.hash!=='#bord'||$('vBord').hidden)ko++}
          location.hash='#achats';await att(150);return ko}""")
        check('fermer une fenêtre puis changer d’onglet aussitôt : l’onglet choisi reste ouvert',rates==0,rates)
        pg.click('[data-prix="*sans"]');pg.wait_for_timeout(200);check('« sans prix » liste les achats sans prix',pg.locator('#prL .prr').count()>=1);pg.keyboard.press('Escape')
    if T('semaine'):
        # --- je rattrape (rythme réel bas sur les données d'exemple)
        go(pg,'#bord')
        try:pg.wait_for_selector('[data-rattrape]',timeout=8000)  # machine chargée (nuit, 3 passages) : Ma semaine peut s'afficher un peu plus tard
        except Exception:pass
        if pg.query_selector('[data-rattrape]'):
            pg.click('[data-rattrape]');pg.wait_for_timeout(500)
            check('« je rattrape » ouvre Tes Homies avec une journée proposée',pg.evaluate("document.getElementById('hmDlg').open") and pg.locator('#dExc tr').count()>=1);pg.click('#dCancel')
        else:check('« je rattrape » visible quand le rythme est bas',False)
    if T('budget'):
        # --- achats et budget pour débutant
        go(pg,'#bord')
        try:pg.wait_for_function("['à commander aujourd’hui','dès que possible','à commander avant le'].some(x=>document.getElementById('wAtt').innerText.includes(x))",timeout=10000)  # machine chargée : Ma semaine peut s'afficher un peu plus tard
        except Exception:pass
        ok=any(x in pg.inner_text('#wAtt') for x in ('à commander aujourd’hui','dès que possible','à commander avant le'))
        # test fragile sur GitHub (nuits des 17 et 20 déc., PR 45) : si ça rate, dire ce que l'écran montrait pour trouver la cause
        check('achats : date limite de commande',ok,'' if ok else pg.evaluate("JSON.stringify({vue:location.hash,chantier:cur,taches:tasks.length,achats:tasks.filter(isAchat).map(a=>a.id+':'+(a.sa||'')+(a.fait?':fait':'')),wAtt:[$('wAtt').hidden,$('wAtt').innerText.slice(0,200)],wBuy:[$('wBuy').hidden,$('wBuy').innerText.slice(0,200)],fenetres:[...document.querySelectorAll('dialog[open]')].map(d=>d.id),erreurs:pg_errs})".replace('pg_errs',__import__('json').dumps(pg.errs[:3]))))
        check('Ma semaine : budget payé sur budget probable','payés sur' in pg.text_content('#wFin'))
        pg.click('#wBuy [data-sacyc] >> nth=0');pg.wait_for_timeout(300)  # « Livraisons attendues » : commandé → reçu
        check('achat reçu : l’app propose de noter le prix payé','prix payé' in pg.inner_text('#toast') or 'Payé' in pg.inner_text('#toast'))
        go(pg,'#achats');check('budget : imprévus 10 % et budget probable','Imprévus (10 %)' in pg.inner_text('#tFoot') and 'd’imprévus' in pg.inner_text('#kEstS'))
        check('budget : « ces 30 prochains jours »',pg.is_visible('#kSortir'))
        n=nw(pg);pg.fill('input[data-env="Cuisine"]','2500');pg.press('input[data-env="Cuisine"]','Tab');pg.wait_for_timeout(300)
        check('enveloppe d’une pièce enregistrée et comptée',nw(pg)==n+1 and pg.evaluate('(x=>Array.isArray(x)?x[0]:x)(W[W.length-1]).collection')=='projets' and '2 882' in pg.inner_text('#kEst').replace('\u202f',' ').replace('\xa0',' '),pg.inner_text('#kEst'))
    if T('reglages'):
        # --- réglages
        go(pg,'#reglages');check('réglages : Homies résumés en premier, pièces et étapes dans « Réglages avancés » fermé',pg.is_visible('#sFrm') and 'Alex' in pg.inner_text('#rHm') and not pg.is_visible('#rFrm') and not pg.is_visible('#eFrm')
          and pg.evaluate("[...document.querySelectorAll('#vReg form')].map(f=>f.id)[0]")=='sFrm')
        pg.click('#regAv>summary')
        pg.fill('[data-rn="0"]','Cuisine ouverte');n=nw(pg);pg.click('#rFrm .pri');pg.wait_for_timeout(200)
        check('renommer une pièce demande confirmation',pg.evaluate("document.getElementById('cDlg').open") and nw(pg)==n)
        pg.click('#cOk');pg.wait_for_timeout(300);check('renommage écrit après confirmation',nw(pg)==n+1)
        check('renommage : seules les tâches de la pièce renommée sont réécrites',pg.evaluate("(x=>(Array.isArray(x)?x:[x]).every(r=>r.data.piece==='Cuisine ouverte'))(W[W.length-1])"))
        pg.click('#vReg [data-homies]');pg.wait_for_timeout(150);pg.fill('[data-ph="0-5"]','8');n=nw(pg);pg.click('#dFrm .pri');pg.wait_for_timeout(300)
        check('heures enregistrées, communes à tous les chantiers',nw(pg)==n+1 and pg.evaluate('(x=>Array.isArray(x)?x[0]:x)(W[W.length-1]).id')=='dispo')
    if T('reglages'):
        # --- étapes configurables
        go(pg,'#reglages');pg.click('#regAv>summary');check('réglages : 8 étapes proposées',pg.locator('#eList .erow').count()==8)
        pg.fill('[data-en="5"]','Menuiserie');pg.fill('[data-eadd="6"]','Finition');pg.press('[data-eadd="6"]','Enter');pg.wait_for_timeout(100)
        check('ajouter une catégorie la retire de son ancienne étape','Finition' in pg.inner_text('#eList .erow:nth-child(7)') and pg.locator('#eList .erow:nth-child(8) .ecat').count()==0)
        n=nw(pg);pg.click('#eFrm .pri');pg.wait_for_timeout(300)
        check('étapes enregistrées (réglage du projet)',nw(pg)==n+1 and pg.evaluate('(x=>Array.isArray(x)?x[0]:x)(W[W.length-1]).id')=='etapes_p1')
        go2=lambda:(pg.click('#tabT'),pg.wait_for_timeout(200),pg.click('.pcard[data-piece="Cuisine"]'),pg.wait_for_timeout(200))
        go2();hs=pg.eval_on_selector_all('#list .rh2 h3','e=>e.map(x=>x.textContent)')
        check('pièce : nouveau nom d’étape et « Finition » rangée en Peinture',hs[:2]==['Menuiserie','Peinture'],hs)
        pg.click('#tabR');pg.wait_for_timeout(300);pg.evaluate("document.getElementById('regAv').open=true");pg.click('[data-edel="0"]');pg.click('#eAdd');pg.fill('#eList .erow >> nth=-1 >> [data-en]','Nettoyage final');pg.click('#eFrm .pri');pg.wait_for_timeout(300)
        check('supprimer et ajouter une étape',pg.locator('#eList .erow').count()==8 and pg.input_value('#eList .erow >> nth=-1 >> [data-en]')=='Nettoyage final')
        pg.click('#toastB');pg.wait_for_timeout(300);check('annuler les étapes',pg.input_value('[data-en="0"]')=='Démolition')
        check('aucune erreur JavaScript (bureau)',not pg.errs,pg.errs[:2])
        d=new(b,1200,900,'dark')
        for h in ['#accueil','#bord','#taches','#achats','#reglages']:go(d,h)
        check('bureau sombre : aucune erreur',not d.errs,d.errs[:1])
    if T('planning'):
        # --- achats pas encore commandés : la tâche est planifiée après le délai
        go(pg,'#taches');pg.click('.pcard[data-piece="Cuisine"]');pg.wait_for_timeout(200);pg.click('#list .tt[data-ed="c"]');pg.wait_for_timeout(200)
        ctx=pg.inner_text('#fCtx');check('achat non commandé : la tâche attend hors du planning','Pas encore dans le planning' in ctx and 'Acheter la porte' in ctx and 'Prévue' not in ctx,ctx)
        pg.keyboard.press('Escape');pg.wait_for_timeout(200);go(pg,'#taches');pg.click('.pcard[data-piece="Entrée"]');pg.wait_for_timeout(200);pg.click('#list .tt[data-ed="g"]');pg.wait_for_timeout(200)
        # --- artisan
        pg.click('[data-lnc="qui"]');pg.select_option('#fQui','__art');n=nw(pg);pg.click('#frm .pri');pg.wait_for_timeout(300)
        check('fiche : « un artisan » enregistré',nw(pg)==n+1 and pg.evaluate('(x=>Array.isArray(x)?x[0]:x)(W[W.length-1]).data.art')==True and pg.evaluate('(x=>Array.isArray(x)?x[0]:x)(W[W.length-1]).data.qui')=='')
        pg.click('#tabB');pg.wait_for_timeout(400);pg.select_option('#gPer','30');pg.wait_for_timeout(200)
        check('planning : ligne Artisan',any('Artisan' in x for x in pg.eval_on_selector_all('#gantt .gl','e=>e.map(x=>x.textContent)')))
        check('la prochaine étape n’est jamais une tâche d’artisan',pg.inner_text('#wNext .nx h3').strip()!='Poser les plinthes en carrelage')
        pg.select_option('#gPer','7')
        pg.click('#tabA');pg.wait_for_timeout(300)
        check('budget : la tâche d’artisan a sa ligne, sans statut d’achat',pg.locator('#shop .ach.art').count()==1 and 'travail à faire' in pg.inner_text('#shop'))
        pg.click('[data-prix="*sans"]');pg.wait_for_timeout(200);check('fenêtre des prix : l’artisan peut être chiffré',pg.locator('#prL .prart').count()==1)
        pg.fill('#prL .prr:has(.prart) [data-k=pe]','900');n=nw(pg);pg.click('#prFrm .pri');pg.wait_for_timeout(300)
        check('prix de l’artisan enregistré, « dont artisans » au total',nw(pg)==n+1 and 'dont artisans' in pg.inner_text('#tFoot'))
    if T('budget'):
        # --- argent disponible : les commandes attendent l'argent, la date de fin aussi
        go(pg,'#taches');pg.evaluate("openDlg('ach1')");pg.wait_for_timeout(200);pg.evaluate("document.getElementById('fMoreD').open=true")
        pg.fill('#fPe','400');pg.click('#frm .pri');pg.wait_for_timeout(300)
        pg.click('#tabB');pg.wait_for_timeout(300);fin0=pg.inner_text('#wFin .fin')
        pg.click('#tabR');pg.wait_for_timeout(300);pg.fill('#sArg','100');pg.fill('#sRent','100');n=nw(pg);pg.click('#sFrm .pri');pg.wait_for_timeout(300)
        check('argent : enregistré sur le chantier',nw(pg)==n+1 and pg.evaluate('(x=>Array.isArray(x)?x[0]:x)(W[W.length-1]).data.rentree')==100)
        pg.click('#tabB');pg.wait_for_timeout(300);pg.click('#wFin [data-help="fin"]');pg.wait_for_timeout(400);t=pg.inner_text('#hlpT');pg.keyboard.press('Escape')
        check('argent : l’achat en attente dit quand l’argent sera là, la date de ce qui est prêt ne bouge pas',pg.inner_text('#wFin .fin')==fin0 and 'quand l’argent sera là' in pg.text_content('#wAtt'),pg.text_content('#wAtt')[:300])
        pg.click('#tabA');pg.wait_for_timeout(300);check('argent : l’achat se commande quand l’argent sera là','quand l’argent sera là' in pg.inner_text('#shop'))
        pg.click('#tabR');pg.wait_for_timeout(300);pg.fill('#sRent','');pg.click('#sFrm .pri');pg.wait_for_timeout(300)
        pg.click('#tabB');pg.wait_for_timeout(300);check('argent : sans rentrées, ce qui manque est affiché','Il manque environ' in pg.inner_text('#wFin'),pg.inner_text('#wFin'))
        pg.click('#tabR');pg.wait_for_timeout(300);pg.fill('#sArg','');pg.click('#sFrm .pri');pg.wait_for_timeout(300)
        pg.click('#tabB');pg.wait_for_timeout(300);check('argent : vide = comme avant',pg.inner_text('#wFin .fin')==fin0 and 'argent' not in pg.inner_text('#wFin'))
    if T('soonai'):
        # --- assistant : propose, l'utilisateur applique (sa propre page : avant, il reprenait celle, en téléphone, du thème d'avant)
        pg=new(b);go(pg,'#bord');pg.click('#aiBtn');pg.wait_for_timeout(150)
        check('assistant : fenêtre ouverte avec exemples',pg.is_visible('#aiDlg') and pg.locator('#aiEx button').count()==6)
        check('assistant : fenêtre en bas à droite, la page reste utilisable',not pg.is_visible('#aiBtn') and pg.evaluate("(r=>r.right>innerWidth-40&&r.bottom>innerHeight-40)(document.getElementById('aiDlg').getBoundingClientRect())") and pg.locator('dialog[open]').count()==0)
        pg.fill('#aiIn','test');pg.press('#aiIn','Enter');pg.wait_for_timeout(300)
        check('assistant pas déployé : message clair, aucune écriture','pas encore branché' in pg.inner_text('#aiLog'),pg.inner_text('#aiLog'))
        pg.evaluate("""window.FAKE_ASSIST=b=>({texte:'Je décale la porte et je note la poignée.',propositions:[
          {op:'modifier_tache',id:'c',pas_avant:'2026-12-14',qui:'Alex',pourquoi:'La porte arrive plus tard'},
          {op:'ajouter_fourniture',tache_id:'c',titre:'Poignée de porte',prix:25,pourquoi:'Oubliée'},
          {op:'ajouter_tache',piece:'Cuisine',titre:'Réparer la fuite',min:2,max:4,fournitures:[{titre:'Joints',prix:10}],pourquoi:'Urgent'},
          {op:'exception_heures',du:'2026-12-12',au:'2026-12-13',qui:'Noa',h:0,pourquoi:'Absente'},
          {op:'modifier_tache',id:'inconnu',min:3,pourquoi:'x'},
          {op:'supprimer_tache',id:'a'}]})""")
        n=nw(pg);pg.fill('#aiIn','On a pris du retard');pg.press('#aiIn','Enter');pg.wait_for_timeout(300)
        body=pg.evaluate('AI[AI.length-1]')
        check('assistant : le chantier est envoyé (tâches, achats, dates prévues)',body['contexte']['chantier']=='Maison' and any(t['id']=='c' and t['fournitures']==['ach1'] for t in body['contexte']['taches']) and any(a['id']=='ach2' for a in body['contexte']['achats']) and any(t['fin_prevue'] for t in body['contexte']['taches']))
        check('assistant : 4 propositions valables, 2 écartées, rien d’écrit',pg.locator('.aip').count()==4 and '2 propositions écartées' in pg.inner_text('#aiLog') and nw(pg)==n,pg.inner_text('#aiLog'))
        pg.uncheck('.aip >> nth=3');pg.wait_for_timeout(50);check('assistant : décocher une proposition',pg.inner_text('#aiApply')=='Appliquer (3)')
        pg.click('#aiApply');pg.wait_for_timeout(300)
        L=pg.evaluate('W[W.length-1]');ids=[x['id'] for x in L]
        c=[x['data'] for x in L if x['id']=='c'][0]
        check('assistant : appliqué en une écriture (tâche modifiée, fourniture et tâche créées)',nw(pg)==n+1 and len(L)==4 and c['debut']=='2026-12-14' and any(x['data']['titre']=='Joints' for x in L) and len([x for x in L if x['data']['titre']=='Réparer la fuite'][0]['data']['attends'])==1 and c['qui']=='Alex' and len(c['attends'])==2 and any(x['data']['titre']=='Réparer la fuite' for x in L) and pg.is_visible('#aiDlg'),L)
        check('assistant : l’exception décochée n’est pas enregistrée',not any(x.get('id')=='dispo' for w in pg.evaluate('W') for x in (w if isinstance(w,list) else [w])))
        check('assistant : bandeau Annuler','SoonAi' in pg.inner_text('#toast') and pg.is_visible('#toastB'))
        pg.click('#toastB');pg.wait_for_timeout(400)
        ws=pg.evaluate('W.slice(%d)'%(n+1));flat=[x for w in ws for x in (w if isinstance(w,list) else [w])]
        cb=[x for x in flat if x.get('id')=='c']
        check('assistant : annuler remet la tâche et retire les créations',cb and not cb[0]['data'].get('debut') and cb[0]['data']['qui']=='' and pg.locator('#list .tt >> text=Réparer la fuite').count()==0,flat)
    if T('nouveau'):
        # --- compte vide : premier lancement
        v=new(b);v.goto(UV);v.wait_for_timeout(500)
        check('compte vide : SoonAi se présente, aucun projet créé d’office',v.is_visible('.welcome .masc') and v.evaluate('W.length')==0)
        check('compte vide : un seul bouton pour créer, pas de menu vide',not v.is_visible('#addProj') and not v.is_visible('#projSel') and v.locator('[data-newproj]:visible').count()==1)
        v.click('[data-newproj]');v.wait_for_timeout(150)
        check('guide : étape 1 sur 3',v.evaluate("document.getElementById('gDlg').open") and 'Étape 1 sur 3' in v.inner_text('#gStep'))
        v.click('#gNext');v.wait_for_timeout(100);check('guide : le nom est demandé, rien d’écrit','nom' in v.inner_text('#gMsg') and v.evaluate('W.length')==0)
        v.fill('#gNom','Ma maison');v.click('#gNext');v.wait_for_timeout(300)
        check('guide : chantier créé en passant à l’étape 2',v.evaluate('W.length')==1 and 'Étape 2' in v.inner_text('#gStep') and v.input_value('#gPp [data-gps="0"]')=='2' and v.input_value('#gPp [data-gpw="0"]')=='6')
        v.click('#gSkip');v.wait_for_timeout(100);check('guide : passer les heures n’écrit rien',v.evaluate('W.length')==1 and 'Étape 3' in v.inner_text('#gStep') and v.inner_text('#gNext')=='Plus tard' and not v.is_visible('#gSkip'))
        v.click('#gNext');v.wait_for_timeout(400)
        check('guide : fini, on arrive sur SoonAi',not v.evaluate("document.getElementById('gDlg').open") and 'soonai' in v.url and v.evaluate('W.length')==1)
        check('SoonAi, chantier vide : il invite à demander, avec des idées et les pièces',v.is_visible('#vSoon') and 'vide' in v.inner_text('#soStage') and v.locator('#soSug button').count()==3 and v.locator('#soCards [data-newroom2]').count()==1)
        v.click('#tabB');v.wait_for_timeout(300)
        check('projet vide : « Pour démarrer » au lieu des blocs vides',v.is_visible('ol.start') and not v.is_visible('#pCard') and not v.is_visible('#wFin'))
        check('personne par défaut : « Moi »','Moi' in v.inner_text('ol.start'))
        v.click('#tabA');v.wait_for_timeout(300);check('budget vide : explication et bouton au lieu des tableaux vides',v.is_visible('#bVide') and not v.is_visible('#shop') and not v.is_visible('.bud'))
        v.click('#tabB');v.wait_for_timeout(300)
        v.click('#wNext [data-newroom2]');v.wait_for_timeout(300);v.click('[data-rt="sdb"]');v.click('#roomFrm .pri');v.wait_for_timeout(500);v.click('#tabB');v.wait_for_timeout(400)
        check('seul sur le projet : pas de barres « sans personne »',v.locator('#gantt .gb.free').count()==0 and not v.is_visible('#gFree'))
        check('pas d’annonce « Nouveau » sur un projet neuf','Nouveau' not in v.inner_text('#wFin'))
        check('la date de fin compte les tâches qui attendent un achat','bloqu' not in v.inner_text('#wFin') and v.locator('#wBuy li').count()>=3,v.locator('#wBuy li').count())
        check('tout attend un achat : Ma semaine le dit et propose de commander','Rien n’est prêt pour l’instant' in v.inner_text('#wNext') and v.locator('#wAtt .avant [data-acmd]').count()>=1)
        v.locator('#wAtt .avant [data-acmd]').first.click();v.wait_for_timeout(300);v.click('#cmdFrm .pri');v.wait_for_timeout(500)
        check('Ma semaine : « Comment s’y prendre ? » sous la prochaine tâche',v.locator('#wNext .nxa').count()==1,v.inner_text('#wNext')[:200])
        check('compte vide : aucune erreur',not v.errs,v.errs[:1])
    if T('nouveau'):
        # --- guide complet : heures, pièce, budget
        g=new(b);g.goto(UV);g.wait_for_timeout(500);g.click('[data-newproj]');g.wait_for_timeout(150);g.fill('#gNom','Appart');g.click('#gNext');g.wait_for_timeout(300)
        g.fill('#gPp [data-gpn="0"]','Léa');g.fill('#gPp [data-gps="0"]','3');g.click('#gAddP');g.fill('#gPp [data-gpn="1"]','Tom');n=g.evaluate('W.length');g.click('#gNext');g.wait_for_timeout(300)
        d=g.evaluate('(x=>Array.isArray(x)?x[0]:x)(W[W.length-1])')
        check('guide : heures enregistrées pour tous les chantiers',g.evaluate('W.length')==n+1 and d['id']=='dispo' and [p['nom'] for p in d['data']['personnes']]==['Léa','Tom'] and d['data']['personnes'][0]['h']==[3,3,3,3,3,6,6],d)
        g.click('#gAddR');g.wait_for_timeout(200);g.click('[data-rt="sdb"]');g.click('#roomFrm .pri');g.wait_for_timeout(500)
        check('guide : la pièce créée apparaît dans le guide',g.evaluate("document.getElementById('gDlg').open") and 'Salle de bain' in g.inner_text('#gRooms') and g.inner_text('#gNext')=='C’est parti')
        check('guide : budget indicatif d’après les pièces','environ' in g.inner_text('#gBud'))
        g.click('#gNext');g.wait_for_timeout(400);check('guide complet : aucune erreur',not g.errs and not g.evaluate("document.getElementById('gDlg').open"),g.errs[:1])
        t=g.inner_text('#soStage')
        check('premier jour : SoonAi donne la première tâche et ce qu’il faut acheter, sans parler d’heures ni de retard','Démolir l’existant' in t and 'Sacs à gravats' in t and 'heures' not in t and 'retard' not in g.inner_text('#soCards').lower(),t+g.inner_text('#soCards'))
        check('premier jour : un seul achat devant, les autres derrière une ligne',g.locator('#soCards .socd').count()==1 and 'Ensuite : 6 autres achats' in g.inner_text('#soCards .sosuite'),g.inner_text('#soCards'))
        check('premier jour : rien ne recouvre l’écran',not g.is_visible('#hlp') and not g.is_visible('#toast'))
        g.click('#soCards [data-arecu]');g.wait_for_timeout(500)
        check('premier achat « Je l’ai déjà » : la première tâche est à faire',g.locator('#soCards [data-ck]').count()==1 and 'Démolir l’existant' in g.inner_text('#soCards'),g.inner_text('#soCards'))
        g.click('#tabT');g.wait_for_timeout(300)
        check('chantier neuf : aucun achat « en retard » dans la pièce','en retard' not in g.inner_text('#list') and g.locator('#list .kit .pa').count()>=6)
    if T('nouveau'):
        # --- guide sur un compte qui a déjà ses heures : explication du partage
        h=new(b);h.goto(U+'#accueil');h.wait_for_timeout(500);h.click('#addProj');h.wait_for_timeout(150);h.fill('#gNom','Atelier');h.click('#gNext');h.wait_for_timeout(300)
        t=h.inner_text('#gPpTxt')
        check('guide : heures déjà réglées, partagées et expliquées, champs préremplis','partagées entre tous tes chantiers' in t and 'Alex' in t and h.input_value('#gPp [data-gpn="0"]')=='Alex',t)
    if T('accueil'):
        # --- Tes Homies depuis Mes chantiers
        k=new(b);k.goto(U+'#accueil');k.wait_for_timeout(500)
        check('accueil : carte Tes Homies',k.is_visible('#hHm') and 'Alex' in k.inner_text('#hHm') and 'Noa' in k.inner_text('#hHm'))
        k.click('#hHm [data-absence]');k.wait_for_timeout(200)
        check('« Une absence ? » : fenêtre ouverte, une ligne préparée à 0 h',k.evaluate("document.getElementById('hmDlg').open") and k.locator('#dExc tr').count()==1 and k.input_value('#dExc [data-eh="0"]')=='0')
        n=k.evaluate('W.length');k.click('#dFrm .pri');k.wait_for_timeout(300)
        check('absence enregistrée et affichée sur l’accueil',k.evaluate('W.length')==n+1 and not k.evaluate("document.getElementById('hmDlg').open") and 'absent' in k.inner_text('#hHm'),k.inner_text('#hHm'))
    if T('soonai'):
        # --- mascotte : ⓘ et première visite
        q=new(b);q.goto(U+'#reglages');q.wait_for_timeout(500)
        q.click('#vReg [data-help="reglages"]');q.wait_for_timeout(500)
        check('ⓘ : la mascotte arrive avec sa bulle',q.is_visible('#hlp') and 'règle une fois' in q.inner_text('#hlpT') and q.locator('#hlpM svg').count()==1)
        q.click('#hlpOk');q.wait_for_timeout(100);check('« Compris » ferme la bulle',not q.is_visible('#hlp'))
        q.evaluate("openDlg('c')");q.wait_for_timeout(200);q.click('[data-lnc="dur"]');q.click('#dlg [data-help="duree"]');q.wait_for_timeout(400)
        check('ⓘ dans une fiche : la bulle s’affiche au-dessus de la fiche',q.is_visible('#hlp') and q.evaluate("document.getElementById('hlp').parentNode.id")=='dlg')
        q.keyboard.press('Escape');q.wait_for_timeout(100);check('Échap ferme la bulle, pas la fiche',not q.is_visible('#hlp') and q.evaluate("document.getElementById('dlg').open"))
        r=new(b);r.goto(U+'#bord');r.wait_for_timeout(400);r.evaluate("localStorage.removeItem('hs_intro_off');localStorage.removeItem('hs_intro_bord');introFor('bord')");r.wait_for_timeout(1200)
        check('première visite : la mascotte se présente toute seule',r.is_visible('#hlp') and 'Ma semaine' in r.inner_text('#hlpT'))
        r.click('#hlpOk');r.evaluate("introFor('bord')");r.wait_for_timeout(1200);check('… une seule fois',not r.is_visible('#hlp'))
        r.evaluate("localStorage.setItem('hs_intro_off','1')")
        check('mascotte : chaque dessin a son propre découpage',q.evaluate("(()=>{const i=[1,2].map(()=>mascotAssis().match(/clipPath id=.([^\"]+)/)[1]);return i[0]!==i[1]&&mascotAssis('bravo','bravo',3).includes('soCorps')})()"))
        check('mascotte : aucune erreur',not q.errs and not r.errs,(q.errs+r.errs)[:1])
        # --- la mue : l'ancien SoonAi devient le nouveau, une fois, pour les anciens comptes seulement
        m=new(b,390,844);go(m,'#bord');check('mue : pas de date de compte, rien ne s’affiche',not m.evaluate("document.getElementById('mueDlg').open"))
        m.evaluate("mueVoir('2027-01-05T10:00:00Z')");m.wait_for_timeout(900);check('mue : un nouveau compte ne la voit pas',not m.evaluate("document.getElementById('mueDlg').open"))
        m.evaluate("mueVoir('2026-12-20T10:00:00Z')");m.wait_for_timeout(900)
        check('mue : un ancien compte voit d’abord l’ancien SoonAi',m.is_visible('#mueDlg .mueold') and 'surprise' in m.inner_text('#mueH'))
        m.wait_for_function("document.getElementById('mueSc').classList.contains('m3')",timeout=9000)
        check('… puis le nouveau',m.evaluate("getComputedStyle(document.querySelector('.muenew')).opacity")=='1' and m.evaluate("getComputedStyle(document.querySelector('.mueold')).opacity")=='0' and 'toujours moi' in m.inner_text('#mueH'))
        m.click('#mueOk');m.wait_for_timeout(200);m.evaluate("mueVoir('2026-12-20T10:00:00Z')");m.wait_for_timeout(900)
        check('… une seule fois, sans rien écrire en ligne',not m.evaluate("document.getElementById('mueDlg').open") and m.evaluate('W.length')==0 and not m.errs,m.errs[:1])
        go(m,'#mue');m.wait_for_timeout(500);check('#mue : on peut la revoir',m.evaluate("document.getElementById('mueDlg').open") and m.evaluate('location.hash')=='#soonai');m.click('#mueOk')
    if T('telephone'):
        # --- choix visibles et téléphone
        c=new(b);c.goto(U+'#bord');c.wait_for_timeout(500);c.evaluate("openDlg('c')");c.wait_for_timeout(200)
        c.click('[data-lnc="qui"]');pl=c.locator('#fQui + .pills button')
        check('fiche : la personne se choisit en pastilles',pl.count()==4 and pl.nth(0).inner_text()=='N’importe qui',pl.all_inner_texts())
        c.click('#fQui + .pills button >> text=Alex');check('pastille : la valeur suit',c.input_value('#fQui')=='Alex' and 'on' in pl.nth(1).get_attribute('class'))
        c.click('[data-lnc="qui"]');c.select_option('#fQui','__art');c.wait_for_timeout(50);check('menu changé par le code : la pastille suit','on' in pl.nth(3).get_attribute('class'))
        m=new(b,390,844);m.goto(U+'#bord');m.wait_for_timeout(500)
        bb=m.locator('#tabT').bounding_box()
        check('téléphone : onglets en bas de l’écran',bb and bb['y']>760,bb)
        check('téléphone : « + » rond flottant',m.locator('#addBtn').bounding_box()['width']<70)
        m.evaluate("openDlg('c')");m.wait_for_timeout(200);m.evaluate("document.getElementById('fMoreD').open=true")
        m.click('#fEtpS + .pickb button');m.wait_for_timeout(200)
        check('téléphone : menu long = panneau de choix',m.evaluate("document.getElementById('pkDlg').open") and m.locator('#pkL button').count()>=9)
        m.click('#pkL button >> text=7. Peinture');m.wait_for_timeout(150)
        check('panneau de choix : la valeur suit',not m.evaluate("document.getElementById('pkDlg').open") and m.input_value('#fEtpS')=='e6' and 'Peinture' in m.inner_text('#fEtpS + .pickb'))
        check('choix visibles : aucune erreur',not c.errs and not m.errs,(c.errs+m.errs)[:1])
    if T('telephone'):
        # --- mobile et mode sombre
        for sch in ['light','dark']:
            m=new(b,390,844,sch)
            for h in ['#accueil','#bord','#taches','#achats','#reglages']:go(m,h)
            m.goto(U+'#bord');m.wait_for_timeout(400)
            ov=m.evaluate('document.documentElement.scrollWidth>innerWidth+1')
            check(f'mobile {sch} : pas de débordement horizontal, pas d’erreur',not ov and not m.errs,(ov,m.errs[:1]))
    if T('accueil'):
        # --- liens vers le site et les infos légales
        pg=new(b);go(pg,'#accueil')
        check('menu Mon compte : lien Infos légales',pg.get_attribute('#mLegal','href').endswith('/homesoon/legal.html'))
        check('menu Mon compte : lien vers le site',pg.get_attribute('#mSite','href').endswith('/homesoon/'))
        check('écran de connexion : lien Infos légales',pg.locator('#login .lglegal a[href$="legal.html"]').count()==1)
    if T('foyer'):
        # --- foyers : ancienne base (prod actuelle) sans foyer_id, nouvelle base avec
        pg=new(b);go(pg,'#bord')
        check('ancienne base : menu sans « Inviter » ni « Supprimer mon compte »',pg.evaluate("document.getElementById('bInv').hidden&&document.getElementById('bDelMe').hidden"))
        pg.click('[data-later]');pg.wait_for_timeout(250)
        check('ancienne base : écriture sans foyer_id (compatible prod)',nw(pg)==1 and 'foyer_id' not in pg.evaluate('W[0]'))
        LS="window.FAKE_LS={'f-1':[{name:'t1',id:null},{name:'x.jpg',id:'1'}],'f-1/t1':[{name:'a.jpg',id:'2'},{name:'b.jpg',id:'3'}]};"
        pg=new(b);pg.add_init_script("window.FAKE_FOYER={foyer_id:'f-1',role:'proprio'};"+LS);go(pg,'#bord')
        check('nouvelle base : lecture filtrée sur le foyer',pg.evaluate('JSON.stringify(window.EQ)')=='["foyer_id","f-1"]')
        pg.click('[data-later]');pg.wait_for_timeout(250)
        check('nouvelle base : chaque écriture porte le foyer',nw(pg)==1 and pg.evaluate('W[0].foyer_id')=='f-1')
        check('nouvelle base : statut « partagé avec ton foyer »','ton foyer' in pg.evaluate("document.getElementById('sync').textContent"))
        pg.evaluate("document.getElementById('acct').open=true");pg.click('#bInv');pg.fill('#invMail','cass@exemple.be');pg.click('#invFrm .pri');pg.wait_for_timeout(200)
        check('inviter : appelle « inviter » avec l’adresse',pg.evaluate("RPC.filter(r=>r[0]==='inviter').map(r=>JSON.stringify(r)).join()")=='["inviter",{"adresse":"cass@exemple.be"}]',pg.evaluate('JSON.stringify(RPC)'))
        check('inviter : base sans liste du foyer, la fenêtre se ferme comme avant',not pg.evaluate("document.getElementById('invDlg').open"))
        pg.evaluate("document.getElementById('acct').open=true");pg.click('#bDelMe');pg.fill('#delOk','non');pg.click('#delFrm .pri');pg.wait_for_timeout(150)
        check('supprimer mon compte : refusé sans « SUPPRIMER »',pg.evaluate("RPC.filter(r=>r[0]==='supprimer_mon_compte').length")==0 and pg.evaluate("document.getElementById('delDlg').open"))
        pg.fill('#delOk','supprimer');pg.click('#delFrm .pri');pg.wait_for_timeout(200)
        check('supprimer mon compte : appelle « supprimer_mon_compte »',pg.evaluate("RPC.some(r=>r[0]==='supprimer_mon_compte')"))
        check('supprimer mon compte : seul dans le foyer, les photos sont effacées avant le compte',sorted(pg.evaluate('window.RM||[]'))==['f-1/t1/a.jpg','f-1/t1/b.jpg','f-1/x.jpg'],pg.evaluate('window.RM'))
        check('supprimer mon compte : préférences locales oubliées sur cet appareil',pg.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('hs_')).length")==0)
        pg=new(b);pg.add_init_script("window.FAKE_FOYER={foyer_id:'f-1',role:'proprio'};window.FAKE_MEMBRES=[{user_id:'moi'},{user_id:'cass'}];"+LS);go(pg,'#accueil')
        pg.evaluate("document.getElementById('acct').open=true");pg.click('#bDelMe');pg.fill('#delOk','SUPPRIMER');pg.click('#delFrm .pri');pg.wait_for_timeout(200)
        check('supprimer mon compte : un autre Homie garde le foyer, ses photos restent',not pg.evaluate('window.RM') and pg.evaluate("RPC.some(r=>r[0]==='supprimer_mon_compte')"))
        pg=new(b);pg.add_init_script("window.FAKE_FOYER={foyer_id:'f-1',role:'membre'}");go(pg,'#accueil')
        check('simple membre : « Mon foyer » sans pouvoir inviter',not pg.evaluate("document.getElementById('bInv').hidden") and not pg.evaluate("document.getElementById('bDelMe').hidden"))
        pg.evaluate("document.getElementById('acct').open=true");pg.click('#bInv');pg.wait_for_timeout(200)
        check('simple membre : pas de champ d’invitation',not pg.is_visible('#invMail') and not pg.is_visible('#invOk'))
        check('prod : bouton « Créer mon compte » proposé',not pg.evaluate("document.getElementById('lNew').hidden"))
    if T('notifications'):
        # --- notifications du matin (abonnement simulé : pas de vrai service de notifications en local)
        pg=new(b);pg.add_init_script(INIT_PUSH);go(pg,'#bord');pg.wait_for_timeout(300)
        check('notifications : proposées dans Ma semaine',pg.locator('#wNext .nnote [data-non]').count()==1 and '7 h 30' in pg.inner_text('#wNext .nnote'))
        pg.click('#wNext .nnote [data-non]');pg.wait_for_timeout(700)
        rap=pg.evaluate('JSON.stringify(window.RAP||[])')
        check('notifications : abonnement enregistré pour le foyer, avec la clé du serveur',pg.evaluate("(window.RAP||[]).some(x=>x[0]==='abonnements'&&x[1].endpoint==='https://push.example/abc'&&x[1].foyer_id==='f-1'&&x[1].p256dh==='P')") and pg.evaluate('window.__KEY')==65,rap[:300])
        check('notifications : l’abonnement enregistre le fuseau horaire et l’heure (7 h 30 par défaut)',pg.evaluate("(window.RAP||[]).some(x=>x[0]==='abonnements'&&x[1].endpoint&&x[1].fuseau&&x[1].heure==='07:30')"))
        check('notifications : le foyer est marqué « notifications actives »',pg.evaluate("W.some(r=>r.id==='notifs'&&r.data.actif===true)"))
        rows=pg.evaluate("(()=>{const u=(window.RAP||[]).filter(x=>x[0]==='rappels'&&Array.isArray(x[1]));return u.length?u[u.length-1][1]:[]})()")
        check('notifications : 14 jours préparés pour chaque Homie et pour tout le monde',len(rows)==42 and {r['personne'] for r in rows}=={'','Alex','Noa'},len(rows))
        r0=[r for r in rows if r['personne']=='Alex' and r['titre']]
        check('notifications : message lisible (heures + tâches)',bool(r0) and 'de chantier' in r0[0]['titre'] and '(' in r0[0]['corps'],r0[:1])
        check('notifications : un jour sans rien prévu n’envoie rien (titre vide)',all((r['titre']=='')==(r['corps']=='') for r in rows))
        check('notifications : la note de Ma semaine disparaît une fois activées',pg.locator('#wNext .nnote').count()==0)
        try:pg.wait_for_function("sessionStorage.getItem('sub')&&!notif.busy",timeout=15000)  # activation finie avant de recharger (machine lente)
        except Exception:pass
        pg.add_init_script('window.__DEJA=1')  # l'appareil reste abonné après rechargement (en file://, Chromium perd parfois sessionStorage : test fragile de la nuit)
        go(pg,'#reglages')
        try:pg.wait_for_function("document.getElementById('notReg').innerText.includes('Activées')",timeout=15000)
        except Exception:pass
        check('réglages : « Activées sur cet appareil »','Activées sur cet appareil' in pg.inner_text('#notReg'))
        pg.select_option('#notReg [data-npers]','Noa');pg.wait_for_timeout(200)
        check('réglages : changer « pour qui » met l’abonnement à jour',pg.evaluate("(window.RAP||[]).some(x=>x[0]==='abonnements'&&x[1]==='update'&&x[2].personne==='Noa')"))
        check('notifications : à l’ouverture, l’abonnement reprend le fuseau horaire et l’heure de l’appareil',pg.evaluate("(window.RAP||[]).some(x=>x[0]==='abonnements'&&x[1]==='update'&&x[2].fuseau&&x[2].heure==='07:30')"),pg.evaluate("JSON.stringify(window.RAP||[])")[:300])
        pg.select_option('#notReg [data-nheure]','08:00');pg.wait_for_timeout(200)
        check('réglages : choisir l’heure met l’abonnement à jour et l’affiche',pg.evaluate("(window.RAP||[]).some(x=>x[0]==='abonnements'&&x[1]==='update'&&x[2].heure==='08:00')") and '8 h' in pg.inner_text('#notReg'))
        pg.click('#notReg [data-nessai]');pg.wait_for_timeout(300)
        check('réglages : « M’envoyer un essai » appelle la fonction avec cet appareil',pg.evaluate("AI.length&&AI[AI.length-1].endpoint==='https://push.example/abc'"))
        pg.click('#notReg [data-noff]');pg.wait_for_timeout(300)
        check('réglages : désactiver supprime l’abonnement',pg.evaluate("(window.RAP||[]).some(x=>x[0]==='abonnements'&&x[1]==='delete')&&!window.__SUB") and 'Activer les notifications' in pg.inner_text('#notReg'))
    if T('notifications'):
        # --- bilan du lundi : SoonAi félicite pour la semaine passée (NOW = samedi 5 déc. 2026)
        RL="(()=>{const u=(window.RAP||[]).filter(x=>x[0]==='rappels'&&Array.isArray(x[1]));return u.length?u[u.length-1][1]:[]})()"
        pg=new(b);pg.add_init_script(INIT_PUSH+GR+"window.FAKE_EXTRA=[{collection:'tasks',id:'bz',data:{projet:'p1',piece:'Salon',pieceOrdre:2,titre:'Acheter les spots',cat:'Achat',min:0,max:0,qui:'',ordre:9,fait:true,sa:'recu',faitLe:'2026-12-03',pe:40}}]");pg.goto(U+'#bord')  # une seule ouverture : c'est elle qui abonne l'appareil et prépare les messages
        pg.wait_for_timeout(1200)
        rows=pg.evaluate(RL);bi={r['personne']:r for r in rows if r['bilan_titre']}
        check('bilan : préparé pour lundi seulement, pour chaque Homie et pour tout le monde',set(bi)=={'','Alex','Noa'} and {r['jour'] for r in bi.values()}=={'2026-12-07'},[(r['jour'],r['personne'],r['bilan_titre']) for r in bi.values()])
        a=bi.get('Alex',{'bilan_titre':'','bilan_corps':''})
        check('bilan : félicite la personne pour ses tâches de la semaine, et cite le reste du foyer',a['bilan_titre']=='Bravo Alex ! 1 tâche faite la semaine passée' and 'Nettoyage' in a['bilan_corps'] and '2 tâches en tout' in a['bilan_corps'] and 'Reçu : les spots' in a['bilan_corps'] and 'Vieux 3' not in a['bilan_corps'],a)
        t=bi.get('',{'bilan_titre':'','bilan_corps':''})
        check('bilan : « tout le monde » reçoit celui de l’équipe, sans les semaines d’avant','l’équipe ! 2 tâches faites' in t['bilan_titre'] and 'Vieux 3' in t['bilan_corps'] and 'Vieux 2' not in t['bilan_corps'],t)
        # la notification ouvre #bilan : la liste complète de la semaine finie (celle du 23 au 29 nov.)
        pg=new(b);pg.add_init_script(INIT_PUSH);pg.goto(U+'#bilan');pg.wait_for_timeout(800)
        tx=pg.inner_text('#bilDlg')
        check('bilan : la notification ouvre la liste de la semaine passée, sans rien écrire',pg.evaluate("document.getElementById('bilDlg').open&&location.hash")=='#soonai' and 'Vieux 2' in tx and 'Vieux 3' not in tx and 'Vieux 1' not in tx and nw(pg)==0 and not pg.errs,(tx,pg.errs))
        pg.click('#bilOk');pg.wait_for_timeout(200);check('bilan : « Continuer » ferme la fenêtre',not pg.evaluate("document.getElementById('bilDlg').open"))
        pg.evaluate("location.hash='#bilan'");pg.wait_for_timeout(300);check('bilan : HomeSoon déjà ouvert, la notification le montre aussi',pg.evaluate("document.getElementById('bilDlg').open"));pg.click('#bilOk');pg.wait_for_timeout(200)
        go(pg,'#reglages');pg.click('#notReg [data-bilan]');pg.wait_for_timeout(200);check('bilan : aussi dans Réglages',pg.evaluate("document.getElementById('bilDlg').open"))
        # semaine sans rien de coché : aucune notification, aucun reproche
        check('bilan : une semaine vide n’envoie rien',pg.evaluate("JSON.stringify(bilanMsg('2026-08-03',''))")=='["",""]')
        # base pas encore à jour : le programme du matin est enregistré quand même
        check('bilan : sans les nouvelles colonnes, le programme du matin part quand même',pg.evaluate("""(async()=>{const f=sb.from,vu=[];sb.from=n=>n==='rappels'?{upsert:async r=>{vu.push('bilan_titre' in r[0]);return{error:'bilan_titre' in r[0]?{message:"Could not find the 'bilan_corps' column"}:null}}}:f(n);rapSig='';notifsReg={actif:true};await doRappels();sb.from=f;return JSON.stringify(vu)+!!rapSig})()""")=='[true,false]true')
    if T('notifications'):
        # --- activées sans aller dans Réglages : le premier toucher sur téléphone fait la demande
        AB="(window.RAP||[]).filter(x=>x[0]==='abonnements'&&x[1].endpoint).length"
        def tel(plus='',w=390):
            t=new(b,w,844);t.add_init_script(INIT_PUSH+plus);t.goto(U+'#bord');t.wait_for_timeout(900);return t
        t=tel();n0=t.evaluate(AB);t.click('#wNext h2');t.wait_for_timeout(700)
        check('notifications : sur téléphone, le premier toucher inscrit l’appareil',n0==0 and t.evaluate(AB)==1 and 'activées' in t.inner_text('#toast'),t.inner_text('#toast'))
        t=tel("window.__DEM=0;Notification.requestPermission=async()=>{window.__DEM++;return'default'};");t.click('#wNext h2');t.wait_for_timeout(300);t.click('#wNext h2');t.wait_for_timeout(300)
        check('notifications : demande ignorée, pas reposée à chaque toucher ni message',t.evaluate('window.__DEM')==1 and t.evaluate(AB)==0 and not t.is_visible('#toast'))
        t.evaluate("LS.set('hs_notif_dem',String(Date.now()-8*864e5))");t.click('#wNext h2');t.wait_for_timeout(300)
        check('notifications : reposée une semaine plus tard',t.evaluate('window.__DEM')==2)
        t=tel("localStorage.setItem('hs_notif_off','1');");t.click('#wNext h2');t.wait_for_timeout(500)
        check('notifications : coupées ici, le toucher ne les rallume pas',t.evaluate(AB)==0)
        t=tel(w=1200);t.click('#wNext h2');t.wait_for_timeout(500)
        check('notifications : sur ordinateur (pas installé), aucune demande d’office',t.evaluate(AB)==0)
        t=tel();t.click('#wNext .nnote [data-nlater]');t.wait_for_timeout(200);t.click('#wNext h2');t.wait_for_timeout(500)
        check('notifications : « Plus tard » est respecté',t.evaluate(AB)==0)
        t=tel(GR+"window.__DEJA=1;window.FAKE_PERDU=1;");t.wait_for_timeout(500)
        check('notifications : appareil oublié par la base, réinscrit tout seul',t.evaluate(AB)==1 and not t.errs,(t.evaluate('JSON.stringify(window.RAP||[])')[:200],t.errs))
    if T('notifications'):
        # --- le bouton ne reste jamais muet : refus, navigateur qui ne répond pas (Samsung Internet)
        pg=new(b);pg.add_init_script(INIT_PUSH+";Notification.requestPermission=async()=>'denied'");go(pg,'#bord');pg.wait_for_timeout(300)
        pg.click('#wNext .nnote [data-non]');pg.wait_for_timeout(300)
        check('notifications : refusées depuis Ma semaine, un message le dit à l’écran','bloquées' in pg.inner_text('#toastT'))
        pg=new(b);pg.add_init_script(INIT_PUSH+";window.__DELAI=0.02;Object.defineProperty(navigator,'userAgent',{get:()=>'Mozilla/5.0 (Linux; Android 10; K) SamsungBrowser/31.0 Chrome/148.0.0.0 Mobile'});navigator.serviceWorker.ready=new Promise(()=>{})");go(pg,'#reglages');pg.wait_for_timeout(300)
        pg.click('#notReg [data-non]');pg.wait_for_timeout(800)
        check('notifications : navigateur qui ne répond pas, le bouton revient avec un message et l’erreur est notée','Chrome' in pg.inner_text('#notReg') and 'Activer les notifications' in pg.inner_text('#notReg') and pg.evaluate("(window.ERR||[]).some(r=>r.ou==='notifications:sw')"),pg.inner_text('#notReg')[:300])
    if T('notifications'):
        # --- notifications proposées d'office aux nouveaux utilisateurs
        ab="(window.RAP||[]).some(x=>x[0]==='abonnements'&&x[1].endpoint==='https://push.example/abc')"
        g=new(b);g.add_init_script(INIT_PUSH);g.goto(UV);g.wait_for_timeout(500);g.click('[data-newproj]');g.wait_for_timeout(150);g.fill('#gNom','Appart');g.click('#gNext');g.wait_for_timeout(300)
        g.click('#gSkip');g.wait_for_timeout(150)
        check('guide : dernière étape, notifications du matin cochées d’office',g.is_visible('#gNotif') and g.is_checked('#gNotif') and not g.evaluate(ab))
        g.click('#gNext');g.wait_for_timeout(800)
        check('guide : la dernière étape active les notifications de l’appareil',g.evaluate(ab) and not g.evaluate("document.getElementById('gDlg').open"),g.evaluate('JSON.stringify(window.RAP||[])')[:200])
        g=new(b);g.add_init_script(INIT_PUSH);g.goto(UV);g.wait_for_timeout(500);g.click('[data-newproj]');g.wait_for_timeout(150);g.fill('#gNom','Appart');g.click('#gNext');g.wait_for_timeout(300)
        g.click('#gSkip');g.wait_for_timeout(150);g.uncheck('#gNotif');g.click('#gNext');g.wait_for_timeout(600)
        check('guide : case décochée, rien n’est activé',not g.evaluate(ab))
        pg=new(b);pg.add_init_script(INIT_PUSH+GR);pg.goto(U+'#bord');pg.wait_for_timeout(1000)
        check('notifications déjà autorisées sur l’appareil : abonnement d’office',pg.evaluate(ab) and 'couper' in pg.inner_text('#toast'),pg.inner_text('#toast'))
        pg=new(b);pg.add_init_script(INIT_PUSH+GR+"localStorage.setItem('hs_notif_off','1');");pg.goto(U+'#bord');pg.wait_for_timeout(1000)
        check('notifications désactivées ici : pas réactivées d’office',not pg.evaluate(ab))
    if T('photos'):
        # --- photos
        import tempfile
        from PIL import Image
        img=os.path.join(tempfile.gettempdir(),'hs_photo.png');Image.new('RGB',(2400,1800),(180,140,100)).save(img)
        pg=new(b);pg.add_init_script(INIT_PUSH+GR+"localStorage.setItem('hs_notif_off','1');")  # un foyer (les photos en ont besoin)
        go(pg,'#taches');pg.click('.pcard[data-piece="Cuisine"]');pg.wait_for_timeout(250)
        pg.click('#list [data-ck="a"]');pg.wait_for_timeout(300)
        check('photo : proposée en cochant « C’est fait »',pg.is_visible('#toastY') and 'Photo' in pg.inner_text('#toastY'))
        with pg.expect_file_chooser() as fc:pg.click('#toastY')
        fc.value.set_files(img)
        try:pg.wait_for_function("(window.UP||[]).length===1&&W.some(r=>r.id==='a'&&(r.data.photos||[]).length)",timeout=8000)
        except Exception:pass
        pg.wait_for_timeout(200)
        up=pg.evaluate('window.UP||[]')
        check('photo : envoyée réduite, en JPEG, dans le dossier du foyer',len(up)==1 and up[0][0].startswith('f-1/a/') and up[0][1]=='image/jpeg',up)
        check('photo : enregistrée dans la tâche',pg.evaluate("(x=>(x.data.photos||[]).length)(W.filter(r=>r.id==='a').pop())")==1)
        check('photo : 📷 1 sur la ligne et bandeau de la pièce',pg.locator('#list .lr[data-id="a"] .phn').count()==1 and pg.locator('#list .phstrip img').count()==1)
        pg.wait_for_timeout(200);check('photo : miniature affichée',pg.evaluate("!!document.querySelector('#list .phstrip img').getAttribute('src')"))
        pg.click('#list .lr[data-id="a"] .phn');pg.wait_for_timeout(300)
        check('photo : s’ouvre en grand',pg.evaluate("document.getElementById('phDlg').open&&!!document.getElementById('phImg').getAttribute('src')"))
        pg.click('#phDel');pg.wait_for_timeout(150);pg.click('#cOk');pg.wait_for_timeout(300)
        check('photo : suppression (tâche et fichier)',pg.evaluate("(x=>(x.data.photos||[]).length)(W.filter(r=>r.id==='a').pop())")==0 and len(pg.evaluate('window.RM||[]'))==1)
        pg.click('#list .tt[data-ed="b"]');pg.wait_for_timeout(250)
        check('photo : bloc « Photos » dans la fiche d’une tâche',pg.is_visible('#fPhotos') and pg.locator('#fPhotos [data-phadd="b"]').count()==1)
        pg.keyboard.press('Escape')
        pg=new(b);go(pg,'#reglages')
        check('ancienne base sans foyer : pas de réglage de notifications ni de photos',pg.evaluate("document.getElementById('notReg').hidden"))
    if T('nouveau'):
        # --- création de compte (base de test seulement)
        pg=new(b);go(pg,'#accueil')
        pg.evaluate("INSCRIPTION_TEST=1;document.getElementById('lNew').hidden=false;document.body.classList.add('out');document.getElementById('login').hidden=false")
        pg.click('#lNew');pg.wait_for_timeout(100)
        check('créer mon compte : formulaire dédié avec confirmation du mot de passe',pg.is_visible('#newBox') and pg.is_visible('#nPw2') and not pg.is_visible('#loginFrm'))
        pg.fill('#nEmail','neuf@exemple.be');pg.fill('#nPw','motdepasse1');pg.fill('#nPw2','motdepasse2');pg.check('#nOk');pg.click('#nBtn');pg.wait_for_timeout(150)
        check('mots de passe différents : refusé','identiques' in pg.inner_text('#newMsg') and not pg.evaluate('!!window.SIGNUP'))
        pg.fill('#nPw','court');pg.fill('#nPw2','court');pg.click('#nBtn');pg.wait_for_timeout(150)
        check('mot de passe trop court : refusé','8 caractères' in pg.inner_text('#newMsg') and not pg.evaluate('!!window.SIGNUP'))
        pg.fill('#nPw','motdepasse1');pg.fill('#nPw2','motdepasse1');pg.click('#nBtn');pg.wait_for_timeout(250)
        check('compte créé : message « ouvre l’e-mail »',pg.evaluate('window.SIGNUP&&SIGNUP.email')=='neuf@exemple.be' and 'Activer mon compte' in pg.inner_text('#newMsg'))
        check('compte créé : encadré « regarde dans tes spams »',pg.locator('#newMsg .spam').count()==1 and 'spam' in pg.inner_text('#newMsg .spam'))
        pg.click('#nBack');check('« J’ai déjà un compte » revient à la connexion',pg.is_visible('#loginFrm') and not pg.is_visible('#newBox'))
    if T('soonai'):
        # --- SoonAi : ce qu'il peut proposer (réglage personnel)
        pg=new(b);go(pg,'#reglages')
        check('réglages : 5 interrupteurs SoonAi, argent coupé par défaut',pg.locator('[data-aisw]').count()==5 and not pg.is_checked('[data-aisw="argent"]') and pg.is_checked('[data-aisw="taches"]'))
        n=nw(pg);pg.locator('label.sw1:has([data-aisw="achats"])').click();pg.wait_for_timeout(250)
        check('réglages : couper « Achats » enregistre le réglage dans le compte (pas dans le chantier)',nw(pg)==n and pg.evaluate('window.UPD&&UPD.data.soonai.achats')==False and pg.evaluate('UPD.data.soonai.taches')==True)
        pg.evaluate("""window.FAKE_ASSIST=b=>({texte:'ok',propositions:[{op:'statut_achat',id:'ach1',statut:'commande',pourquoi:'x'},{op:'regler_argent',rentrees_par_mois:800,pourquoi:'y'},{op:'marquer_fait',id:'a',pourquoi:'z'}]})""")
        pg.evaluate("openAI()");pg.fill('#aiIn','test');pg.press('#aiIn','Enter');pg.wait_for_timeout(400)
        check('SoonAi : les outils coupés ne sont pas envoyés',pg.evaluate("AI[AI.length-1].outils.includes('marquer_fait')&&!AI[AI.length-1].outils.includes('statut_achat')&&!AI[AI.length-1].outils.includes('regler_argent')"))
        check('SoonAi : une proposition interdite n’est pas affichée',pg.locator('[data-aip]').count()==1)
        pg=new(b);go(pg,'#reglages');pg.locator('label.sw1:has([data-aisw="argent"])').click();pg.wait_for_timeout(250);pg.click('#tabB');pg.wait_for_timeout(300)
        pg.evaluate("""window.FAKE_ASSIST=b=>({texte:'ok',propositions:[{op:'regler_argent',disponible:2000,rentrees_par_mois:800,pourquoi:'y'},{op:'modifier_achat',id:'ach1',prix:450,delai_jours:14,pourquoi:'z'}]})""")
        pg.evaluate("openAI()");pg.fill('#aiIn','argent');pg.press('#aiIn','Enter');pg.wait_for_timeout(400)
        check('SoonAi : propositions argent et achat affichées',pg.locator('[data-aip]').count()==2)
        n=nw(pg);pg.click('#aiApply');pg.wait_for_timeout(500)
        ws=pg.evaluate('JSON.stringify(W.slice(%d))'%n)
        check('SoonAi : argent et achat appliqués (chantier + achat enregistrés)','"rentree":800' in ws and '"argent":2000' in ws and '"del":14' in ws,ws[:200])
    if T('pieces'):
        # --- achats et tâches : « il te faut avant », relier un achat à son travail, « commander avant »
        pg=new(b);go(pg,'#taches');pg.click('.pcard[data-piece="Cuisine"]');pg.wait_for_timeout(300)
        check('pièce : une ligne « À acheter » sous la tâche qui attend un achat',pg.locator('#list .kit .pa').count()==1 and 'À acheter : La porte' in pg.inner_text('#list .kit .pa'),pg.inner_text('#list'))
        pg=new(b);go(pg,'#bord')
        check('Ma semaine : « Commander … pour pouvoir … » avec 2 boutons',pg.locator('#wAtt .avant [data-acmd]').count()>=1 and 'pour pouvoir' in pg.inner_text('#wAtt .avant'))
        check('Ma semaine en trois zones : à ton attention, c’est prévu, en attente (hors planning)',pg.is_visible('#zAtt') and pg.is_visible('#zOk') and pg.is_visible('#zWait') and 'Installer la porte' in pg.inner_text('#zWait .attl') and 'Installer la porte' not in pg.inner_text('#gantt') and 'fin de ce qui est prévu' in pg.inner_text('#wFin').lower())
        n=nw(pg);pg.locator('#wAtt .avant [data-acmd]').first.click();pg.wait_for_timeout(300)
        check('« C’est commandé » : date de livraison et tâches qui entrent dans le planning, rien d’écrit avant de valider',pg.evaluate("document.getElementById('cmdDlg').open") and 'Installer la porte' in pg.inner_text('#cmdP') and nw(pg)==n)
        pg.click('#cmdFrm .pri');pg.wait_for_timeout(300)
        check('« C’est commandé » enregistre l’achat comme commandé, avec sa livraison',nw(pg)==n+1 and pg.evaluate('W[W.length-1].data.sa')=='commande' and bool(pg.evaluate('W[W.length-1].data.liv')) and 'ajoutée' in pg.inner_text('#toast'))
        check('vocabulaire : plus de « débloque »','débloque' not in pg.inner_text('body'))
    if T('entretiens'):
        # --- Ma maison › Entretiens : seulement dans la version d'essai (ENT_ON), calculé sauf ce que la personne décide
        EX='''window.FAKE_EXTRA=[{collection:'tasks',id:'ch1',data:{projet:'p1',piece:'Buanderie',pieceOrdre:5,titre:'Installer la chaudière',cat:'Plomberie',min:0,max:0,qui:'',art:true,artNom:'Chauffage Lemaire',ordre:1,fait:true,faitLe:'2025-09-15'}},
          {collection:'tasks',id:'gt1',data:{projet:'p1',piece:'Façade',pieceOrdre:6,titre:'Poser les gouttières',cat:'Menuiserie',min:4,max:4,qui:'Alex',ordre:1,fait:true,faitLe:'2025-11-10'}},
          {collection:'tasks',id:'ad1',data:{projet:'p1',piece:'Buanderie',pieceOrdre:5,titre:'Adoucisseur',cat:'Achat',min:0,max:0,qui:'',ordre:2,sa:'recu',fait:true,faitLe:'2026-10-01',pe:600}}]'''
        pg=new(b);pg.add_init_script(EX);go(pg,'#maison')
        n=nw(pg)
        check('Entretiens : onglet en prod',pg.evaluate('ENT_ON') and pg.locator('[data-mtab="ent"]').count()==1)
        pg.click('[data-mtab="ent"]');pg.wait_for_timeout(200);tx=pg.inner_text('#vMaison')
        check('Entretiens : propositions d’après le carnet (chaudière, gouttières, adoucisseur)',pg.locator('#vMaison .entpr').count()==3 and 'Entretien de la chaudière' in tx and 'Toute la maison' in tx,tx[:400])
        check('Entretiens : rien n’est écrit en consultant',nw(pg)==n)
        pg.click('[data-entsuiv="ch1"]');pg.wait_for_timeout(300);wl=pg.evaluate('W[W.length-1]')
        check('Entretiens : « Suivre » enregistre dans reglages/maison',wl['collection']=='reglages' and wl['id']=='maison' and wl['data']['ent'][0]['k']=='chaudiere' and wl['data']['ent'][0]['src']=='ch1' and wl['data']['ent'][0]['art'],wl)
        check('Entretiens : prochaine date = pose + 1 an, au mois préféré (sept. 2026) : en retard',pg.locator('#vMaison .entc.retard').count()==1 and 'en retard de 3 mois' in pg.inner_text('#vMaison .entc'),pg.inner_text('#vMaison .entc'))
        check('Entretiens : la carte de l’accueil le signale',pg.evaluate("maisonCarte(),document.getElementById('hMaison').innerText").find('1 entretien en retard')>=0)
        pg.click('#vMaison [data-entfait]');pg.wait_for_timeout(200)
        check('C’est fait : fenêtre ouverte, aujourd’hui, prochaine fois calculée avant de valider',pg.evaluate("document.getElementById('entFaitDlg').open") and pg.input_value('#efD')=='2026-12-05' and 'septembre 2027' in pg.inner_text('#efPrev') and pg.locator('#efQui .on').inner_text()=='Un artisan',pg.inner_text('#efPrev'))
        pg.fill('#efPp','120');pg.click('#entFaitFrm .pri');pg.wait_for_timeout(300);wl=pg.evaluate('W[W.length-1]')
        check('C’est fait : noté avec date, qui et prix, l’entretien repasse à jour',wl['data']['ent'][0]['f'][0]=={'d':'2026-12-05','qui':'Un artisan','pp':120,'note':''} and pg.locator('#vMaison .entc.ok').count()==1 and 'septembre 2027' in pg.inner_text('#vMaison .entc'),wl['data']['ent'][0])
        pg.click('#toastB');pg.wait_for_timeout(300)
        check('C’est fait : « Annuler » revient en arrière',pg.locator('#vMaison .entc.retard').count()==1)
        pg.click('[data-entnon]>>nth=1');pg.wait_for_timeout(300);wl=pg.evaluate('W[W.length-1]')
        check('Non merci : retenu, plus proposé',len(wl['data']['entNon'])==1 and pg.locator('#vMaison .entpr').count()==1,wl['data'].get('entNon'))
        pg.click('#vMaison .entpr [data-entsuiv]');pg.wait_for_timeout(300)
        n=nw(pg);pg.click('#vMaison [data-entplan]>>nth=0');pg.wait_for_timeout(400);wl=pg.evaluate('W[W.length-1]')
        check('Planifier : crée une vraie tâche liée à l’entretien',nw(pg)==n+1 and wl['collection']=='tasks' and wl['data']['ent'] and wl['data']['projet']=='p1' and wl['data']['min']>0,wl)
        check('Planifier : la carte montre la tâche au lieu du bouton',pg.locator('#vMaison .entplan').count()==1 and pg.locator('#vMaison [data-entplan]').count()==1)
        pg.evaluate("(()=>{const t=all.find(x=>x.ent);t.fait=true;t.faitLe='2026-12-05';renderMaison()})()")
        check('Tâche d’entretien cochée = entretien fait (calculé, rien à écrire)',pg.locator('#vMaison .entplan').count()==0 and 'Fait le' in pg.inner_text('#vMaison'),pg.inner_text('#vMaison')[:500])
        pg.click('#vMaison [data-entedit]>>nth=0');pg.wait_for_timeout(200);pg.fill('#eeN','2');pg.click('#entEditFrm .pri');pg.wait_for_timeout(300);wl=pg.evaluate('W[W.length-1]')
        check('Changer : la fréquence est enregistrée',any(e['n']==2 for e in wl['data']['ent']),wl['data']['ent'])
        pg.click('[data-entnew]');pg.wait_for_timeout(200);pg.fill('#eeQ','Vidanger le puits perdu');pg.fill('#eeN','4');pg.select_option('#eeU','a');pg.fill('#eeDern','2024-06-01');pg.click('#entEditFrm .pri');pg.wait_for_timeout(300)
        check('Ajouter à la main : prochaine fois = dernière fois + 4 ans','Vidanger le puits perdu' in pg.inner_text('#vMaison') and 'juin 2028' in pg.inner_text('#vMaison'))
        check('Rappels : 7 jours avant et le jour même',pg.evaluate("(()=>{const e=entList().find(x=>x.q==='Vidanger le puits perdu');return entRappels('2028-05-25').length===1&&entRappels('2028-06-01').length===1&&entRappels('2028-05-26').length===0})()"))
        pg.goto(U+'#taches');pg.wait_for_timeout(400);pg.evaluate("openDlg('ad1')");pg.wait_for_timeout(200)
        check('Fiche : un achat suivi dit son prochain entretien','Entretien suivi' in pg.inner_text('#fCtx'),pg.inner_text('#fCtx'))
        check('Entretiens : aucune erreur',not pg.errs,pg.errs)
    if T('maison'):
        # --- Ma maison : le carnet, calculé à partir des chantiers
        pg=new(b);go(pg,'#accueil')
        check('Ma maison : carte sur l’accueil dès qu’une tâche est faite',pg.is_visible('#hMaison .mhome') and '2 pièces' in pg.inner_text('#hMaison'),pg.inner_text('#hMaison'))
        MX='''window.FAKE_EXTRA=[{collection:'projets',id:'p3',data:{nom:'Salle de bain 2025',ordre:3,archive:true}},
          {collection:'tasks',id:'sb1',data:{projet:'p3',piece:'Salle de bain',pieceOrdre:1,titre:'Carrelage mural',cat:'Carrelage',min:8,max:8,qui:'Alex',ordre:1,fait:true,faitLe:'2025-03-10',photos:[{p:'f/sb1/1.jpg',d:'2025-02-01'},{p:'f/sb1/2.jpg',d:'2025-03-12'}]}},
          {collection:'tasks',id:'sb2',data:{projet:'p3',piece:'Salle de bain',pieceOrdre:1,titre:'Arrivées et évacuations',cat:'Plomberie',min:0,max:0,qui:'',art:true,artNom:'Plomberie Dupont',artTel:'0470 12 34 56',pe:1250,ordre:2,fait:true,faitLe:'2025-02-15',gar:'2027-02-15'}},
          {collection:'tasks',id:'sb3',data:{projet:'p3',piece:'Salle de bain',pieceOrdre:1,titre:'Mitigeur douche',cat:'Achat',min:0,max:0,qui:'',ordre:3,sa:'recu',fait:true,faitLe:'2025-02-20',mag:'Hubo',pe:189,ref:'Grohe 26',gar:'2026-12-20'}},
          {collection:'tasks',id:'sb4',data:{projet:'p3',piece:'Salle de bain',pieceOrdre:1,titre:'Carrelage Marazzi',cat:'Achat',min:0,max:0,qui:'',ordre:4,sa:'recu',fait:true,faitLe:'2025-02-25',mag:'Brico',pe:412,ref:'M7XK'}}]'''
        pg=new(b);pg.add_init_script(MX);go(pg,'#accueil')
        check('Ma maison : la carte compte pièces et garanties, alerte à 60 jours','3 pièces' in pg.inner_text('#hMaison') and '2 garanties en cours' in pg.inner_text('#hMaison') and '1 finit bientôt' in pg.inner_text('#hMaison'),pg.inner_text('#hMaison'))
        n=nw(pg);pg.click('#hMaison .mhome');pg.wait_for_timeout(300)
        check('Ma maison : la page s’ouvre, fil d’Ariane « Mes chantiers / Ma maison », sans onglets de chantier',pg.evaluate('location.hash')=='#maison' and pg.is_visible('#vMaison') and pg.is_visible('#crMa') and not pg.is_visible('#tabs') and not pg.is_visible('#projSel'))
        check('Ma maison : une carte par pièce, tous chantiers confondus (terminés compris)',pg.locator('#vMaison .mcard').count()==3 and 'Salle de bain' in pg.inner_text('#vMaison'),pg.locator('#vMaison .mcard').count())
        check('Ma maison : vocabulaire « chantier », pas de « projet »','projet' not in pg.inner_text('#vMaison').lower())
        pg.click('#vMaison [data-mpiece="Salle de bain"]');pg.wait_for_timeout(300);tx=pg.inner_text('#vMaison')
        check('Ma maison : fiche d’une pièce, avec photos avant / après',pg.evaluate('location.hash')=='#maison/Salle%20de%20bain' and pg.locator('#vMaison .mph .phx').count()==2 and 'Avant' in tx and 'Après' in tx)
        check('Ma maison : travaux faits avec le mois et qui','Carrelage mural' in tx and 'mars 2025' in tx and 'Alex' in tx,tx[:300])
        check('Ma maison : matériaux reçus avec magasin, prix, référence','Brico' in tx and 'réf. M7XK' in tx and '412' in tx)
        check('Ma maison : artisan avec nom et téléphone cliquable','Plomberie Dupont' in tx and pg.get_attribute('#vMaison a[data-tel]','href')=='tel:0470123456')
        check('Ma maison : garantie qui finit bientôt en ambre, avec l’année',pg.locator('#vMaison .gchip.amb').count()==1 and '20 déc. 2026' in pg.inner_text('#vMaison .gchip.amb'))
        check('Ma maison : pas de choix de chantier dans le fil d’Ariane',not pg.is_visible('#projSel+.pills') and not pg.is_visible('#projSel+.pickb'))
        check('Ma maison : rien n’est écrit en consultant',nw(pg)==n)
        pg.fill('#mNote','Robinet d’arrêt derrière la trappe');pg.click('#mNoteS');pg.wait_for_timeout(300)
        wl=pg.evaluate('W[W.length-1]')
        check('Ma maison : la note de la pièce est enregistrée dans les réglages',wl['collection']=='reglages' and wl['id']=='maison' and wl['data']['notes']['salle de bain']=='Robinet d’arrêt derrière la trappe',wl)
        pg.locator('#vMaison [data-mopen="sb3"]').click();pg.wait_for_timeout(300)
        check('Ma maison : une ligne ouvre sa fiche, même d’un chantier terminé',pg.evaluate("document.getElementById('dlg').open") and pg.input_value('#fTitre')=='Mitigeur douche' and pg.input_value('#fRef')=='Grohe 26' and pg.is_visible('#fGar'))
        pg.click('#bCancel');pg.wait_for_timeout(150)
        pg.locator('#vMaison [data-mopen="sb2"]').last.click();pg.wait_for_timeout(300)
        check('fiche artisan : nom et téléphone, pas de référence',pg.is_visible('#fArtN') and pg.input_value('#fArtN')=='Plomberie Dupont' and not pg.is_visible('#fRef'))
        pg.click('#bCancel');pg.wait_for_timeout(150)
        go(pg,'#maison');pg.click('[data-mtab="gar"]');pg.wait_for_timeout(200)
        check('Ma maison : partie Garanties triée par date de fin',pg.locator('#vMaison .mrow').count()==2 and pg.inner_text('#vMaison .mrow >> nth=0').startswith('Mitigeur'))
        go(pg,'#maison/Cuisine')
        check('Ma maison : les tâches cochées d’un chantier en cours y sont déjà','Nettoyage' in pg.inner_text('#vMaison'))
        # --- Export PDF : le récapitulatif (impression du navigateur)
        go(pg,'#maison');n=nw(pg)
        check('Export PDF : bouton « Exporter en PDF » sur Ma maison',pg.is_visible('#mPdf'))
        pg.evaluate("window.__pr=0;window.print=()=>{window.__pr++};0");pg.click('#mPdf');pg.wait_for_function('window.__pr>0',timeout=10000)
        check('Export PDF : l’impression du navigateur est lancée',pg.evaluate('window.__pr')==1,pg.evaluate('window.__pr'))
        rt=pg.evaluate("document.getElementById('printDoc').innerText")
        check('Export PDF : le tableau reprend matériaux et artisans, par pièce','Récapitulatif des travaux et équipements' in rt and 'Salle de bain' in rt and 'Mitigeur douche' in rt and 'Hubo · réf. Grohe 26' in rt and 'Plomberie Dupont' in rt,rt[:400])
        check('Export PDF : garantie et total des prix (payés ou estimés)','20 déc. 2026' in rt and '1851' in rt.replace('\u202f','').replace('\xa0','').replace(' ',''),rt[-500:])
        check('Export PDF : la photo « après » de la pièce et les artisans avec téléphone',pg.locator('#printDoc figure').count()>=1 and '0470 12 34 56' in rt)
        check('Export PDF : à l’écran, rien ne change',not pg.is_visible('#printDoc') and pg.is_visible('#vMaison'))
        pg.emulate_media(media='print')
        check('Export PDF : à l’impression, seul le récapitulatif est visible',pg.is_visible('#printDoc') and not pg.is_visible('#vMaison') and not pg.is_visible('header'))
        pg.emulate_media(media='screen')
        check('Export PDF : rien n’est écrit',nw(pg)==n)
        check('Export PDF : vocabulaire « chantier », pas de « projet »','projet' not in rt.lower())
        pg=new(b);go(pg,'#achats');pg.evaluate("openDlg('ach2')");pg.wait_for_timeout(200)
        check('fiche achat : la garantie n’apparaît qu’une fois reçu',pg.is_visible('#fRef') and not pg.is_visible('#fGar'))
        pg.select_option('#fSt','recu');pg.wait_for_timeout(100);pg.click('#fGar2');pg.fill('#fRef','Levis Lin 7020')
        check('fiche achat : « + 2 ans » remplit la garantie',pg.is_visible('#fGar') and pg.input_value('#fGar')=='2028-12-05',pg.input_value('#fGar'))
        pg.click('#bSave');pg.wait_for_timeout(300);d=pg.evaluate("(W.flat().filter(w=>w&&w.id==='ach2').pop()||{}).data||{}")
        check('fiche achat : référence et garantie enregistrées',d.get('ref')=='Levis Lin 7020' and d.get('gar')=='2028-12-05',{k:d.get(k) for k in('ref','gar')})
        pg=new(b);pg.goto(UV+'#maison');pg.reload();pg.wait_for_timeout(450)
        check('Ma maison : vide, une phrase et pas de tableau',pg.locator('#hMaison .mhome').count()==0)
        MC="window.FAKE_EXTRA=[{collection:'reglages',id:'maison',data:{chantier:'p1'}}]"
        pg=new(b);pg.add_init_script(MC);go(pg,'#maison')
        nm=[x.split('\n')[0] for x in pg.locator('#vMaison .mcard b').all_inner_texts()]
        check('« C’est ma maison » : toutes les pièces du chantier, même vides, dans son ordre',nm==['Cuisine','Salon','Entrée'],nm)
        check('« C’est ma maison » : une pièce vide le dit','Rien de fini' in pg.inner_text('#vMaison [data-mpiece="Entrée"]'))
        pg.click('#vMaison [data-mpiece="Entrée"]');pg.wait_for_timeout(300)
        check('« C’est ma maison » : la fiche d’une pièce vide s’ouvre, avec la note',pg.is_visible('#mNote') and 'Rien de fini dans cette pièce' in pg.inner_text('#vMaison'))
        go(pg,'#reglages')
        check('Réglages : la case « C’est ma maison » est cochée pour ce chantier',pg.is_checked('#sMa'))
        n=nw(pg);pg.uncheck('#sMa');pg.click('#sFrm .pri');pg.wait_for_timeout(300)
        d=pg.evaluate("(W.flat().filter(w=>w&&w.collection==='reglages'&&w.id==='maison').pop()||{}).data")
        check('Réglages : décocher retire le chantier du carnet, sans toucher aux notes',d is not None and 'chantier' not in d,d)
        pg.evaluate("location.hash='#maison'");pg.wait_for_timeout(300)
        check('Ma maison : sans chantier « maison », seules les pièces remplies restent',pg.locator('#vMaison .mcard').count()==2)
        pg=new(b);go(pg,'#reglages')
        check('Réglages : la case est décochée par défaut, rien n’est écrit',not pg.is_checked('#sMa'))
        pg.check('#sMa');pg.click('#sFrm .pri');pg.wait_for_timeout(300)
        d=pg.evaluate("(W.flat().filter(w=>w&&w.collection==='reglages'&&w.id==='maison').pop()||{}).data")
        check('Réglages : cocher enregistre le chantier comme « ma maison »',d=={'chantier':'p1'},d)
    if T('sechage'):
        # --- Temps de séchage (SECH_ON) : NOW = sam. 5 déc. 2026
        SX="""window.FAKE_EXTRA=[
          {collection:'tasks',id:'s1',data:{projet:'p1',piece:'Cave',pieceOrdre:5,titre:'Couler la chape',cat:'Sols',min:2,max:2,qui:'Alex',ordre:1,fait:true,faitLe:'2026-12-04'}},
          {collection:'tasks',id:'s2',data:{projet:'p1',piece:'Cave',pieceOrdre:5,titre:'Poser le carrelage au sol',cat:'Carrelage',min:2,max:2,qui:'Alex',ordre:2,fait:false}},
          {collection:'tasks',id:'s3',data:{projet:'p1',piece:'Grenier',pieceOrdre:0,titre:'Enduire les murs',cat:'Plâtrerie',min:2,max:2,qui:'Noa',ordre:1,fait:false,date:'2026-12-07'}},
          {collection:'tasks',id:'s4',data:{projet:'p1',piece:'Grenier',pieceOrdre:0,titre:'Peindre les murs',cat:'Peinture',min:2,max:2,qui:'Noa',ordre:2,fait:false}},
          {collection:'tasks',id:'s5',data:{projet:'p1',piece:'Grenier',pieceOrdre:0,titre:'Poncer le parquet du haut',cat:'Sols',min:1,max:1,qui:'Alex',ordre:3,fait:false,date:'2026-12-09'}}];"""
        ST="id=>{const r=plan(cur).res.get(id);return r&&r.start}"
        pg=new(b);pg.add_init_script(SX);go(pg,'#bord');n=nw(pg)
        check('Séchage : en prod',pg.evaluate('SECH_ON'))
        check('Séchage : deviné d’après le titre',pg.evaluate("['Couler la chape','Enlever la chape','Plafonner le salon','Enduire les murs','Poncer l’enduit','Peindre les murs','Préparer les murs : reboucher, poncer','Ragréage du sol','Poser le carrelage'].map(x=>sechJ({titre:x,cat:'Sols'}))")==[28,0,21,3,0,0,0,2,1],pg.evaluate("sechJ({titre:'Ragréage du sol',cat:'Sols'})"))
        check('Séchage : une tâche déjà faite retient la suite (chape du 4 déc., 28 jours)',pg.evaluate(ST,'s2')>='2027-01-02' and pg.evaluate("plan(cur).res.get('s2').sech.t.id")=='s1',pg.evaluate(ST,'s2'))
        check('Séchage : une tâche prévue le 7 retient la peinture jusqu’au 11',pg.evaluate(ST,'s4')=='2026-12-11',pg.evaluate(ST,'s4'))
        check('Séchage : un jour fixé pendant le séchage n’est pas déplacé, mais signalé',pg.evaluate(ST,'s5')=='2026-12-09' and 'Pas sec' in pg.evaluate("document.getElementById('bAlerts').textContent"))
        check('Séchage : une autre pièce n’attend pas',pg.evaluate("!plan(cur).res.get('a').sech&&!plan(cur).res.get('d').sech"))
        check('Ça sèche : la chape, la date et la suite',pg.locator('#wSech').is_visible() and all(x in pg.inner_text('#wSech') for x in['Couler la chape','1 janv.','Poser le carrelage']),pg.inner_text('#wSech'))
        check('Planning : barres hachurées de séchage',pg.locator('.gb.sech').count()>=2,pg.locator('.gb.sech').count())
        check('Séchage : rien n’est écrit en regardant',nw(pg)==n)
        pg.click('[data-sechplus]');pg.wait_for_timeout(200)
        check('Encore 2 jours : 30 jours, enregistrés sur la tâche',pg.evaluate("W.flat().pop().data.sec")==30)
        pg.click('[data-sechok]');pg.wait_for_timeout(200)
        check('C’est sec : la suite peut commencer',pg.evaluate("W.flat().pop().data.sec")==0 and pg.evaluate(ST,'s2')<'2026-12-15' and pg.locator('#wSech').is_hidden(),pg.evaluate(ST,'s2'))
        pg.click('#toastB');pg.wait_for_timeout(200);check('C’est sec : annulable',pg.locator('#wSech').is_visible())
        pg.evaluate("openDlg('s4')");pg.wait_for_timeout(100);check('Fiche : dit ce qu’on attend',"quand « Enduire les murs » est sec" in pg.inner_text('#fCtx'),pg.inner_text('#fCtx'))
        pg.evaluate("document.getElementById('dlg').close();openDlg('s3')");pg.wait_for_timeout(100)
        check('Fiche : ligne Séchage, 3 jours devinés',pg.inner_text('#fSumSech')=='3 jours' and 'un enduit' in pg.inner_text('#fSumSechS'),pg.inner_text('#fSumSechS'))
        pg.click('#bSave');pg.wait_for_timeout(200);check('Fiche : ce qui est deviné n’est pas écrit',pg.evaluate("!('sec' in W.flat().pop().data)&&!('deh' in W.flat().pop().data)"))
        pg.evaluate("openDlg('s3')");pg.click('[data-lnc="sec"]');pg.click('#fSechP [data-sec="7"]');pg.click('#bSave');pg.wait_for_timeout(200)
        check('Fiche : 1 semaine choisie, la peinture recule',pg.evaluate("W.flat().pop().data.sec")==7 and pg.evaluate(ST,'s4')=='2026-12-15',pg.evaluate(ST,'s4'))
        pg.evaluate("openDlg('s4')");check('Fiche : sans séchage, la ligne est rangée sous Plus d’options',pg.locator('#fSechL').is_hidden() and not pg.evaluate("document.getElementById('fSechAdd').hidden"))
        pg.evaluate("document.getElementById('fMoreD').open=true");pg.click('#fSechAdd');check('Fiche : « Laisser sécher après » ouvre la ligne',pg.locator('#fSechP').is_visible())
        pg.evaluate("document.getElementById('dlg').close();document.body.insertAdjacentHTML('beforeend','<button id=tck data-ck=s3></button>');document.getElementById('tck').click()");pg.wait_for_timeout(200)
        check('C’est fait : le message dit combien de temps laisser sécher','laisse sécher 1 semaine' in pg.inner_text('#toastT'),pg.inner_text('#toastT'))
        check('Séchage : aucune erreur',not pg.errs,pg.errs)
    if T('meteo'):
        # --- Alerte pluie (METEO_ON) ; prévisions simulées, jamais Open-Meteo
        MX="""window.FAKE_EXTRA=[{collection:'reglages',id:'maison',data:CP},
          {collection:'tasks',id:'m1',data:{projet:'p1',piece:'Extérieur',pieceOrdre:0,titre:'Peindre la façade',cat:'Peinture',min:2,max:2,qui:'Alex',ordre:1,fait:false}},
          {collection:'tasks',id:'m2',data:{projet:'p1',piece:'Garage',pieceOrdre:0,titre:'Peindre les murs',cat:'Peinture',min:1,max:1,qui:'Noa',ordre:1,fait:false}}];"""
        def met(cp="{foyer:{cp:'5000'}}",pluie=(0,1),ko=False,h='#bord'):
            pg=new(b);pg.add_init_script(MX.replace('CP}',cp+'}'));pg.vus=[]
            def rep(r):
                pg.vus.append(r.request.url)
                if ko:return r.abort()
                js=['2026-12-%02d'%(5+i) for i in range(10)]
                r.fulfill(status=200,content_type='application/json',headers={'access-control-allow-origin':'*'},body=json.dumps({'daily':{'time':js,'precipitation_sum':[6 if i in pluie else .3 for i in range(10)],'precipitation_probability_max':[80 if i in pluie else 20 for i in range(10)]}}))
            pg.route('https://api.open-meteo.com/**',rep);go(pg,h);pg.wait_for_timeout(300);return pg
        pg=met();n=nw(pg);tx=pg.inner_text('#wPluie')
        check('Pluie : en prod',pg.evaluate('METEO_ON'))
        check('Pluie : alerte pour la tâche dehors, pas pour celle dedans','Peindre la façade' in tx and 'aujourd’hui' in tx and 'Peindre les murs' not in tx,tx)
        check('Pluie : la source est citée avec un lien, et la région',pg.locator('#wPluie a[href="https://open-meteo.com/"]').count()==1 and 'Namur' in tx)
        check('Pluie : seul un point arrondi part, pas le code postal',len(pg.vus)>=1 and 'latitude=50.5&longitude=4.9' in pg.vus[-1] and '5000' not in pg.vus[-1],pg.vus)
        check('Pluie : marquée dans le planning',pg.locator('.gplu').count()==2 and pg.locator('#gMeteo').is_visible(),pg.locator('.gplu').count())
        check('Pluie : rien n’est écrit ni déplacé tout seul',nw(pg)==n and pg.evaluate("plan(cur).res.get('m1').start")=='2026-12-05')
        v=len(pg.vus);pg.evaluate('render()');pg.wait_for_timeout(200);check('Pluie : prévisions gardées 3 h, pas redemandées',len(pg.vus)==v)
        check('Pluie : compte dans « À ton attention »',pg.locator('#zAtt').is_visible() and pg.locator('#zAttN').inner_text()!='')
        pg.click('[data-metdec]');pg.wait_for_timeout(200);w=pg.evaluate('W.flat().pop()')
        check('Pluie : « Passer au » premier jour sec',w['id']=='m1' and w['data']['debut']=='2026-12-07' and pg.locator('#wPluie').is_hidden(),w)
        pg.click('#toastB');pg.wait_for_timeout(200);check('Pluie : annulable',pg.locator('#wPluie').is_visible())
        pg.click('[data-metok]');pg.wait_for_timeout(200);check('Pluie : « Je garde » fait taire l’alerte',pg.locator('#wPluie').is_hidden())
        pg.evaluate("openDlg('m1')");pg.evaluate("document.getElementById('fMoreD').open=true");check('Fiche : « C’est dehors » deviné',pg.is_checked('#fDeh'))
        pg.click('#fDehL');pg.click('#bSave');pg.wait_for_timeout(200);check('Fiche : « C’est dehors » décoché, enregistré',pg.evaluate("W.flat().pop().data.deh")==False)
        check('Dehors : deviné d’après le titre et la pièce',pg.evaluate("[['Nettoyer les gouttières',''],['Isoler la toiture','Grenier'],['Poser les klinkers','Allée'],['Peindre le plafond','Salon'],['Poncer','Terrasse']].map(x=>dehDevine(...x))")==[True,False,True,False,True])
        pg=met(h='#soonai');check('SoonAi : carte pluie','Pluie prévue' in pg.inner_text('#soCards'),pg.inner_text('#soCards'))
        pg=met(pluie=range(10));check('Pluie toute la semaine : pas de jour proposé','Pas de jour sec' in pg.inner_text('#wPluie') and pg.locator('[data-metdec]').count()==0,pg.inner_text('#wPluie'))
        pg=met(pluie=());check('Temps sec : aucune alerte',pg.locator('#wPluie').is_hidden() and pg.locator('#gMeteo').is_hidden())
        pg=met(ko=True);check('Météo injoignable : aucune alerte, aucune erreur',pg.locator('#wPluie').is_hidden() and not pg.errs,pg.errs)
        pg=met(cp='{}');check('Sans code postal : HomeSoon le demande, sans rien appeler','où est ta maison' in pg.inner_text('#wPluie') and not pg.vus,pg.inner_text('#wPluie'))
        pg.click('#wPluie [data-prmfoyer]');pg.wait_for_timeout(100);pg.fill('#pfCp','5500');pg.click('#prmFoyerFrm .pri');pg.wait_for_timeout(500);check('Code postal noté : l’alerte arrive','Dinant' in pg.inner_text('#wPluie'),pg.inner_text('#wPluie'))
        check('Pluie : aucune erreur',not pg.errs,pg.errs)
    if T('primes'):
        # --- Aides et primes (PRIMES_ON, en prod le 20 déc.), trouvées sans IA, suivies sur la tâche
        EX="""window.FAKE_EXTRA=[{collection:'tasks',id:'pr1',data:{projet:'p1',piece:'Grenier',pieceOrdre:4,titre:'Isoler la toiture',cat:'Isolation',min:16,max:20,qui:'',art:true,ordre:1,fait:false}},
          {collection:'tasks',id:'pr2',data:{projet:'p1',piece:'Salon',pieceOrdre:2,titre:'Agrandir la fenêtre côté rue',cat:'Menuiserie',min:8,max:8,qui:'',art:true,ordre:9,fait:false}},
          {collection:'tasks',id:'pr3',data:{projet:'p1',piece:'Buanderie',pieceOrdre:5,titre:'Installer une pompe à chaleur',cat:'Plomberie',min:8,max:8,qui:'',art:true,ordre:1,fait:false}}];
          window.FAKE_ASSIST=b=>({texte:'Oui, le Rénopack.',propositions:[]});"""
        pg=new(b);pg.add_init_script(EX);go(pg,'#taches');n=nw(pg)
        check('Aides : en prod',pg.evaluate('PRIMES_ON'));pg.evaluate("openDlg('pr1')");pg.wait_for_timeout(200);tx=pg.inner_text('#fPrm')
        check('Aides : sans profil, seulement le fédéral (TVA à 6 %) et l’invitation à donner son code postal',pg.evaluate('PRIMES_ON') and 'TVA à 6 %' in tx and 'Rénopack' not in tx and pg.locator('#fPrm [data-prmfoyer]').count()==1,tx[:300])
        check('Aides : rien n’est écrit en regardant',nw(pg)==n)
        pg.click('#fPrm [data-prmfoyer]');pg.wait_for_timeout(200)
        check('Profil : la fenêtre s’ouvre',pg.evaluate("document.getElementById('prmFoyerDlg').open"))
        pg.fill('#pfCp','5000');pg.wait_for_timeout(50)
        check('Profil : le code postal donne la région',pg.inner_text('#pfLieu')=='Namur, Wallonie',pg.inner_text('#pfLieu'))
        pg.click('#pfOcc [data-v="proprio"]');pg.click('#pfAn [data-v="a1960"]');pg.click('#pfRev [data-v="2"]');pg.click('#prmFoyerFrm .pri');pg.wait_for_timeout(300);wl=pg.evaluate('W[W.length-1]')
        check('Profil : enregistré dans reglages/maison',wl['collection']=='reglages' and wl['id']=='maison' and wl['data']['foyer']=={'cp':'5000','occ':'proprio','an':'a1960','rev':2},wl)
        pg.evaluate("openDlg('pr1')");pg.wait_for_timeout(200);tx=pg.inner_text('#fPrm')
        check('Aides : en Wallonie avec ces revenus, Rénopack (à demander avant) et la TVA, pas le Rénoprêt',all(x in tx for x in['Rénopack','TVA à 6 %','avant','Page officielle']) and 'Rénoprêt' not in tx,tx[:500])
        off=pg.eval_on_selector_all('#fPrm .prmoff a','L=>L.map(a=>a.href)')
        check('Sites officiels : SWCS, Fonds du Logement et Guichets Énergie, repliés',len(off)==3 and 'swcs.be' in off[0] and 'flw.be' in off[1] and 'wallonie.be' in off[2] and not pg.evaluate("document.querySelector('#fPrm .prmoff').open"),off)
        pg.evaluate("document.getElementById('dlg').close();location.hash='#achats'");pg.wait_for_timeout(400)
        check('Budget : les sites officiels sont là même sans aide suivie',pg.locator('#kAides .prmoff').is_visible())
        pg.evaluate("openDlg('pr1')");pg.wait_for_timeout(200)
        check('Garde-fou : maison d’avant 1960 et toiture, l’amiante est rappelé',pg.locator('#fPrm .prmgf').count()==1 and 'amiante' in pg.inner_text('#fPrm .prmgf'))
        pg.click('#fPrm [data-prmsuiv="renopack"]');pg.wait_for_timeout(300);wl=pg.evaluate('W[W.length-1]')
        check('Je la demande : enregistré sur la tâche',wl['collection']=='tasks' and wl['id']=='pr1' and wl['data']['prm']['renopack']['st']=='suivie',wl)
        r=pg.evaluate("(()=>{const r=plan('p1').res.get('pr1');return{st:r.st,k:r.prime&&r.prime.k}})()")
        check('Planning : la tâche attend l’accord de l’aide',r=={'st':'attente','k':'renopack'},r)
        check('Fiche : le suivi et le bouton suivant s’affichent',pg.locator('#fPrm [data-prmnext="renopack"]').count()==1 and 'l’accord de l’aide' in pg.inner_text('#fCtx'),pg.inner_text('#fCtx'))
        pg.evaluate("document.getElementById('dlg').close();location.hash='#bord'");pg.wait_for_timeout(400);tx=pg.inner_text('#wBuy')
        check('Ma semaine : « En attente d’une aide »',not pg.locator('#wBuy').is_hidden() and 'En attente d’une aide' in tx and 'Isoler la toiture' in tx,tx[:300])
        pg.evaluate("location.hash='#achats'");pg.wait_for_timeout(400);tx=pg.inner_text('#kAides')
        check('Budget : les aides suivies, avec leur étape',not pg.locator('#kAides').is_hidden() and 'Rénopack' in tx and 'à demander' in tx,tx[:300])
        pg.click('#kAides [data-prmnext]');pg.wait_for_timeout(300);pg.click('#kAides [data-prmnext]');pg.wait_for_timeout(300);wl=pg.evaluate('W[W.length-1]')
        r=pg.evaluate("plan('p1').res.get('pr1').st")
        check('Accordée : la tâche entre dans le planning',wl['data']['prm']['renopack']['st']=='accordee' and r!='attente','accordee' in pg.inner_text('#kAides').lower() or r)
        pg.click('#toastB');pg.wait_for_timeout(300)
        check('Annuler revient à « demandée »',pg.evaluate("all.find(x=>x.id==='pr1').prm.renopack.st")=='demandee')
        pg.evaluate("openDlg('pr1')");pg.wait_for_timeout(200);pg.click('#fPrm [data-prmask]');pg.wait_for_timeout(400)
        a=pg.evaluate('AI[AI.length-1]');ai=a['contexte']['aides']
        check('Une aide pour ça ? : SoonAi reçoit la question et les fiches du catalogue',pg.evaluate("document.getElementById('aiDlg').hidden")==False and 'Isoler la toiture' in a['message'] and ai['region']=='Wallonie' and any(x['nom']=='Rénopack' for x in ai['pour_la_tache']['aides']) and 'invente' in ai['consigne'] and any('swcs.be' in x['adresse'] for x in ai['sites_officiels']),[pg.evaluate("document.getElementById('aiDlg').hidden"),a['message'],ai['region'],ai['pour_la_tache'] and [x['nom'] for x in ai['pour_la_tache']['aides']]])
        check('SoonAi : la question suivante ne porte plus la fiche de la tâche',pg.evaluate("aiCtx().aides.pour_la_tache")is None)
        px=a['contexte'].get('prix_indicatifs') or {}
        check('SoonAi reçoit le catalogue des prix indicatifs (fournitures et artisans), lisible',any(x['quoi'].startswith('Carrelage') and x['euros']>0 for x in px.get('fournitures',[])) and any(x['quoi'].startswith('Pose de carrelage') for x in px.get('main_d_oeuvre_artisan',[])) and 'indicati' in px.get('consigne','') and all(not x['quoi'].islower() or ' ' in x['quoi'] for x in px['fournitures']+px['main_d_oeuvre_artisan']),px and px.get('fournitures',[])[:3])
        pg.evaluate("closeAI();openDlg('pr2')");pg.wait_for_timeout(200)
        check('Garde-fou : façade, le permis d’urbanisme est rappelé',pg.locator('#fPrm .prmgf').count()==1 and 'permis d’urbanisme' in pg.inner_text('#fPrm .prmgf'))
        pg.evaluate("maisonReg={...maisonReg,foyer:{cp:'9000'}};openDlg('pr3')");pg.wait_for_timeout(200);tx=pg.inner_text('#fPrm')
        check('Flandre : la prime pompe à chaleur, pas le Rénopack',all(x in tx for x in['pompe à chaleur','Gand, Flandre']) and 'Rénopack' not in tx,tx[:300])
        check('Flandre : le prêt Mijn VerbouwLening se demande avant les travaux',pg.evaluate("PRM_CAT.find(c=>c.k==='vbl').avant===true") and 'Mijn VerbouwLening' in tx,tx[:600])
        pg.evaluate("maisonReg={...maisonReg,foyer:{cp:'1000',occ:'proprio'}};openDlg('pr1')");pg.wait_for_timeout(200);tx=pg.inner_text('#fPrm')
        check('Bruxelles : le prêt RENO-BOOST est proposé, Renolution est suspendue et ne se suit pas',all(x in tx for x in['RENO-BOOST','Primes Renolution']) and pg.locator('#fPrm [data-prmsuiv="renoboost"]').count()==1 and pg.locator('#fPrm [data-prmsuiv="renolution"]').count()==0,tx[:600])
        pg.evaluate("maisonReg={...maisonReg,foyer:{cp:'5000',occ:'proprio',an:'n',rev:5}};openDlg('pr3')");pg.wait_for_timeout(200);tx=pg.inner_text('#fPrm')
        check('Maison d’après 2015 : la TVA à 6 % est « à vérifier », pas cachée','TVA à 6 %' in tx and 'Ça dépend de ton profil' in tx and 'Rénopack' not in tx,tx[:400])
        check('Aides : aucune erreur',not pg.errs,pg.errs)
    if T('devis'):
        # --- Comparer les devis d'un artisan (DEVIS_ON, en prod le 24 déc.)
        EX="""window.FAKE_EXTRA=[{collection:'tasks',id:'dv1',data:{projet:'p1',piece:'Grenier',pieceOrdre:4,titre:'Isoler la toiture',cat:'Isolation',min:16,max:20,qui:'',art:true,pe:5000,artNom:'Ancien',artTel:'0400',ordre:1,fait:false}},
          {collection:'reglages',id:'maison',data:{foyer:{cp:'5000',occ:'proprio',an:'a1960',rev:2}}}];"""
        pg=new(b);pg.add_init_script(EX);go(pg,'#taches');pg.evaluate("openDlg('dv1')");pg.wait_for_timeout(200)
        check('Devis : en prod',pg.evaluate("ENV==='prod'&&DEVIS_ON") and pg.locator('#fDevis [data-dvnew]').is_visible());pg.evaluate("document.getElementById('dlg').close()");n=nw(pg)
        T1="all.find(x=>x.id==='dv1')"
        def ajoute(nom,prix,date,tel='',note=''):
            pg.click('#fDevis [data-dvnew]');pg.wait_for_timeout(100);pg.fill('#dvN',nom);pg.fill('#dvP',prix);pg.fill('#dvD',date);pg.fill('#dvTel',tel);pg.fill('#dvNote',note);pg.click('#dvFrm .pri');pg.wait_for_timeout(250)
        pg.evaluate("openDlg('a')");pg.wait_for_timeout(150)
        check('Devis : pas pour la tâche d’un Homie',pg.locator('#fDevis').is_hidden());pg.evaluate("document.getElementById('dlg').close();openDlg('dv1')");pg.wait_for_timeout(200)
        check('Devis : bloc vide avec un bouton, rien d’écrit',pg.locator('#fDevis [data-dvnew]').is_visible() and nw(pg)==n)
        check('Aides : le Rénopack rappelle qu’il faut un devis','Pas encore de devis' in pg.inner_text('#fPrm [data-prmk="renopack"]'))
        pg.evaluate("document.getElementById('fMoreD').open=true");pg.fill('#fNote','note en cours')
        ajoute('Toiture Dupont','8400','2026-12-01','0470 12 34 56','évacuation comprise');ajoute('Martin <b>Toits</b>','7900','2026-12-03');ajoute('Isol Plus','9150.5','2026-11-20')
        d=pg.evaluate("W[W.length-1]");tx=pg.inner_text('#fDevis')
        check('Devis : trois devis enregistrés sur la tâche, prix prévu inchangé',d['id']=='dv1' and len(d['data']['dv']['l'])==3 and d['data']['pe']==5000,d)
        noms=pg.eval_on_selector_all('#fDevis .dvh b','L=>L.map(x=>x.textContent)')
        check('Devis : du moins cher au plus cher, avec l’écart',noms==['Martin <b>Toits</b>','Toiture Dupont','Isol Plus'] and 'le moins cher' in tx and '500' in tx and 'évacuation comprise' in tx,(noms,tx))
        check('Devis : ce qu’on tapait dans la fiche est resté',pg.input_value('#fNote')=='note en cours')
        check('Aides : plusieurs devis, il faut choisir','3 devis notés' in pg.inner_text('#fPrm [data-prmk="renopack"]'))
        pg.click('#fDevis .dvc:nth-child(2) [data-dvok]');pg.wait_for_timeout(250);t=pg.evaluate(T1)
        check('Choisir : prix prévu, nom et téléphone de l’artisan',t['pe']==8400 and t['artNom']=='Toiture Dupont' and t['artTel']=='0470 12 34 56' and pg.input_value('#fPe')=='8400',t)
        tx=pg.inner_text('#fPrm [data-prmk="renopack"]')
        check('Aides : la date du devis choisi est reprise','Devis du' in tx and '1 déc.' in tx and 'Toiture Dupont' in tx,tx)
        pg.click('#bSave');pg.wait_for_timeout(300);t=pg.evaluate(T1)
        check('Enregistrer la fiche garde les devis et le choix',len(t['dv']['l'])==3 and bool(t['dv']['ok']) and t['pe']==8400 and t['note']=='note en cours',t)
        check('Budget : le prix du devis choisi est compté',pg.evaluate("budgetOf('p1').rooms.find(r=>r.n==='Grenier').prevu")==8400)
        pg.evaluate("openDlg('dv1')");pg.wait_for_timeout(150);pg.click('#fDevis .dvc.on [data-dvedit]');pg.wait_for_timeout(100);pg.fill('#dvP','8000');pg.click('#dvFrm .pri');pg.wait_for_timeout(250)
        check('Changer le prix du devis choisi change le prix prévu',pg.evaluate(T1+'.pe')==8000)
        pg.click('#fDevis .dvc:nth-child(1) [data-dvok]');pg.wait_for_timeout(250);t=pg.evaluate(T1)
        check('Changer d’artisan ne garde pas le téléphone du précédent',t['pe']==7900 and t['artTel']=='',t)
        pg.click('#fDevis [data-dvno]');pg.wait_for_timeout(250);t=pg.evaluate(T1)
        check('Annuler le choix remet l’estimation et l’artisan d’avant',t['pe']==5000 and t['artNom']=='Ancien' and t['artTel']=='0400' and not t['dv']['ok'],t)
        pg.evaluate("document.getElementById('dlg').close();location.hash='#achats'");pg.wait_for_timeout(400)
        check('Budget : « Choisir un devis (3) »','Choisir un devis (3)' in pg.inner_text('#shop'));pg.click('#shop [data-dvopen]');pg.wait_for_timeout(250)
        check('Budget : le bouton ouvre la fiche',pg.locator('#fDevis .dvc').count()==3 and pg.locator('#fDevis').is_visible())
        pg.click('#fDevis .dvc:nth-child(1) [data-dvok]');pg.wait_for_timeout(200);pg.click('#fDevis .dvc.on [data-dvedit]');pg.wait_for_timeout(100);pg.click('#dvDel');pg.wait_for_timeout(250);t=pg.evaluate(T1)
        check('Supprimer le devis choisi : le prix d’avant revient',len(t['dv']['l'])==2 and t['pe']==5000 and t['artNom']=='Ancien',t)
        pg.click('#fDevis .dvc:nth-child(1) [data-dvok]');pg.wait_for_timeout(200);pg.evaluate("document.getElementById('dlg').close()");pg.wait_for_timeout(100);pg.click('#toastB');pg.wait_for_timeout(250);t=pg.evaluate(T1)
        check('Annuler (bandeau) défait le choix',t['pe']==5000 and not t['dv']['ok'],t)
        pg.evaluate("window.FAKE_FAIL=true;openDlg('dv1')");pg.wait_for_timeout(150);pg.click('#fDevis .dvc:nth-child(1) [data-dvok]');pg.wait_for_timeout(300)
        check('Enregistrement raté : le choix et le prix reviennent comme avant',pg.evaluate(T1+'.pe')==5000 and pg.locator('#fDevis .dvc.on').count()==0 and pg.input_value('#fPe')=='5000')
        pg.evaluate("window.FAKE_FAIL=false;document.getElementById('dlg').close();"+T1+".date='2026-11-10';openDlg('dv1')");pg.wait_for_timeout(150);pg.click('#fDevis .dvc:nth-child(1) [data-dvok]');pg.wait_for_timeout(250)
        check('Aides : un devis daté d’après le début des travaux est signalé','daté d’après le début' in pg.inner_text('#fPrm [data-prmk="renopack"]'),pg.inner_text('#fPrm [data-prmk="renopack"]'))
        pg.evaluate("document.getElementById('dlg').close();openDlg('a');document.getElementById('fQui').value='__art';fMode()");pg.wait_for_timeout(100);ajoute('Menuiserie Leroy','300','2026-12-04')
        t=pg.evaluate("all.find(x=>x.id==='a')");check('Un devis confirme « Un artisan » choisi dans la fiche',t['art'] and t['qui']=='' and len(t['dv']['l'])==1,t)
        pg.evaluate("document.getElementById('dlg').close();openDlg(null,{piece:'Cuisine',cat:'Menuiserie',art:true})");pg.wait_for_timeout(150)
        check('Nouvelle tâche : les devis viennent après la création','Crée d’abord' in pg.inner_text('#fDevis') and pg.locator('#fDevis button').count()==0)
        check('Devis : aucune erreur',not pg.errs,pg.errs)
    if T('devispdf'):
        # --- Un devis PDF lu par SoonAi (DVPDF_ON, en prod le 31 déc.) : servi en http, comme en ligne (pdf.js et le partage en ont besoin)
        import http.server,threading,functools
        class Muet(http.server.SimpleHTTPRequestHandler):
            def log_message(self,*a):pass
        srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Muet,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
        H=f'http://127.0.0.1:{srv.server_port}/'
        def pdf(lignes):
            tx='BT /F1 12 Tf 50 780 Td 16 TL '+' '.join('('+l.replace('(','').replace(')','')+') Tj T*' for l in lignes)+' ET'
            ob=['<</Type/Catalog/Pages 2 0 R>>','<</Type/Pages/Kids[3 0 R]/Count 1>>','<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',f'<</Length {len(tx)}>>stream\n{tx}\nendstream','<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>']
            o='%PDF-1.4\n';pos=[]
            for i,x in enumerate(ob):pos.append(len(o));o+=f'{i+1} 0 obj{x}endobj\n'
            q=len(o);return (o+f'xref\n0 6\n0000000000 65535 f \n'+''.join(f'{x:010d} 00000 n \n' for x in pos)+f'trailer<</Size 6/Root 1 0 R>>\nstartxref\n{q}\n%%EOF').encode('latin1')
        DV=pdf(['DEVIS 2026-118','Toiture Dupont SRL, 0470 12 34 56','Isolation du toit, laine de bois 24 cm','Total HTVA 7.924,53 EUR  TVA 6 %','Total TVAC 8.400,00 EUR','Date 01/12/2026, valable 8 jours','Acompte 40 % a la commande','Evacuation des dechets non comprise'])
        EX="""window.FAKE_FOYER={foyer_id:'f-1',role:'proprio'};window.FAKE_EXTRA=[{collection:'tasks',id:'dv1',data:{projet:'p1',piece:'Grenier',pieceOrdre:4,titre:'Isoler la toiture',cat:'Isolation',min:16,max:20,qui:'',art:true,pe:5000,ordre:1,fait:false}}];
          window.FREP={devis:true,artisan:'Toiture Dupont',tel:'0470 12 34 56',prix_tvac:8400,date:'2026-12-01',validite_jours:8,compris:'laine de bois 24 cm',travail:'Isoler le toit',tache:'DV1',attention:['Évacuation des déchets <b>non</b> comprise','Acompte de 40 %'],rappel:'Demande si l’évacuation peut être ajoutée.'};
          window.FAKE_ASSIST=b=>{const t=(b.contexte.taches||[]).find(x=>x.titre==='Isoler la toiture');return{texte:'Voici : '+JSON.stringify({...window.FREP,tache:window.FREP.tache==='DV1'&&t?t.id:window.FREP.tache}),propositions:[]}};"""
        UH=H+'tests/'+os.path.basename(reel_path);T1="all.find(x=>x.id==='dv1')"
        def fic(nom='devis.pdf',d=DV,m='application/pdf'):return{'name':nom,'mimeType':m,'buffer':d}
        def lire(pg,f):pg.set_input_files('#dpIn',f)
        LU="()=>!document.querySelector('#dpSai').innerText.includes('Je lis')"
        pg=new(b,390,844);pg.add_init_script(EX);go(pg,'#taches',UH)
        check('Devis PDF : en prod',pg.evaluate("ENV==='prod'&&DVPDF_ON"));pg.evaluate("openDlg('dv1')");pg.wait_for_timeout(200)
        check('Devis PDF : le bouton est là en prod',pg.is_visible('#fDevis [data-dvlire]'))
        go(pg,'#taches',UH+'?env=test');pg.evaluate("openDlg('dv1')");pg.wait_for_timeout(200);n=nw(pg)
        with pg.expect_file_chooser() as fc:pg.click('#fDevis [data-dvlire]')
        fc.value.set_files(fic());pg.wait_for_function(LU,timeout=20000)
        a=pg.evaluate("AI[AI.length-1]")
        check('SoonAi reçoit le texte du PDF, sans image ni outil','Total TVAC 8.400,00' in a['contexte']['document'] and 'image' not in a and a['outils']==[] and len(a['message'])<=2000,a)
        check('SoonAi reçoit seulement la tâche ouverte',len(a['contexte']['taches'])==1)
        v=lambda i:pg.input_value('#'+i)
        check('Les cases sont remplies',(v('dpNom'),v('dpP'),v('dpD'),v('dpV'),v('dpTa'))==('Toiture Dupont','8400','2026-12-01','2026-12-09','dv1'),[v(i) for i in('dpNom','dpP','dpD','dpV','dpTa')])
        check('Points à vérifier affichés, sans code dans la page','<b>non</b>' in pg.inner_text('#dpAt') and 'pas retrouvé' not in pg.inner_text('#dpAt'))
        check('Rien n’est enregistré avant « Ajouter ce devis »',nw(pg)==n and not pg.evaluate('window.UP'))
        pg.click('#dpVue');pg.wait_for_timeout(150);check('Voir le document avant d’enregistrer',pg.locator('#dpvP img').count()==1);pg.click('#dpvDlg .dlx');pg.wait_for_timeout(200)
        check('La fenêtre du devis est restée ouverte',pg.evaluate("document.getElementById('dpDlg').open&&!!dp"))
        pg.click('#dpFrm .pri');pg.wait_for_timeout(500);t=pg.evaluate(T1);q=(t.get('dv') or {'l':[{}]})['l'][0]
        check('Devis enregistré avec sa fin, ses points, son rappel et son document',q.get('p')==8400 and q.get('v')=='2026-12-09' and len(q.get('at',[]))==2 and q.get('rp') and len(q.get('f',[]))==1 and t['pe']==5000,t)
        check('Le document est rangé avec les photos du foyer',pg.evaluate("UP[0][0].startsWith('f-1/dv1/devis-')&&UP[0][1]==='image/jpeg'"),pg.evaluate('window.UP'))
        tx=pg.inner_text('#fDevis');check('La carte du devis : fin de validité, points, document','expire dans 4 jours' in tx and 'Acompte de 40 %' in tx and 'Le document' in tx,tx)
        pg.click('#fDevis [data-dvedit]');pg.wait_for_timeout(100);pg.fill('#dvP','8300');pg.click('#dvFrm .pri');pg.wait_for_timeout(250);q=pg.evaluate(T1+'.dv.l[0]')
        check('« Changer » garde le document et les points',q['p']==8300 and len(q['f'])==1 and len(q['at'])==2 and q['v']=='2026-12-09',q)
        r=pg.evaluate("notifsReg={actif:true},rappelsRows().filter(r=>!r.personne&&/expire/.test(r.corps)).map(r=>[r.jour,r.corps])")
        check('Notification 3 jours avant et le dernier jour, avec la phrase de SoonAi',[x[0] for x in r]==['2026-12-06','2026-12-09'] and all('Demande si l’évacuation' in x[1] for x in r),r)
        pg.evaluate("document.getElementById('dlg').close()");go_=pg.evaluate("location.hash='#bord'");pg.wait_for_timeout(400)
        check('Ma semaine : N’oublie pas, le devis expire','Le devis de Toiture Dupont expire' in pg.inner_text('#coOub'),pg.inner_text('#coOub'))
        pg.click('#coOub [data-dvopen]');pg.wait_for_timeout(250);pg.click('#fDevis [data-dvok]');pg.wait_for_timeout(250)
        check('Une fois choisi, plus de rappel',pg.evaluate("dpFins().length===0&&!rappelsRows().some(r=>/expire/.test(r.corps))"))
        # partagé depuis le mail : tâche proposée par SoonAi, puis nouvelle tâche
        pg.evaluate("document.getElementById('dlg').close()");pg.wait_for_timeout(200)
        pg.evaluate("(async()=>{const c=await caches.open('partage-homesoon-test');await c.put('fichier',new Response('x',{headers:{'x-le':'1'}}))})()")
        pg.goto(UH+'?env=test&partage=1');pg.wait_for_timeout(600);check('Un fichier partagé il y a longtemps est jeté',not pg.evaluate("document.getElementById('dpDlg').open"))
        def partage():
            pg.evaluate("async d=>{const c=await caches.open('partage-homesoon-test');await c.put('fichier',new Response(new Uint8Array(d),{headers:{'content-type':'application/pdf','x-nom':'devis%20%C3%A9t%C3%A9.pdf','x-le':String(Date.now())}}))}",list(DV))
            pg.goto(UH+'?env=test&partage=1');pg.wait_for_function("document.getElementById('dpDlg').open");pg.wait_for_function(LU,timeout=20000)
        partage()
        check('Partagé : SoonAi choisit la bonne tâche',v('dpTa')=='dv1' and 'partage' not in pg.url and len(pg.evaluate("AI[0].contexte.taches"))>5,pg.url)
        pg.reload();pg.wait_for_timeout(600);check('Un partage ne s’ouvre qu’une fois',not pg.evaluate("document.getElementById('dpDlg').open"))
        pg.evaluate("sessionStorage.x=1");pg.add_init_script("FREP.tache='';FREP.prix_tvac='9.999,50'")
        partage();check('Prix introuvable dans le PDF : SoonAi le dit','pas retrouvé ce prix' in pg.inner_text('#dpAt') and v('dpP')=='9999.5',v('dpP'))
        pg.click('#dpFrm .pri');pg.wait_for_timeout(200);check('Sans tâche choisie : pas enregistré, et c’est dit','Choisis la tâche' in pg.inner_text('#dpMsg') and nw(pg)==0)
        pg.evaluate("document.getElementById('dpTa').value='__new';dpNeuf()");check('Nouvelle tâche : le travail lu est proposé',v('dpNt')=='Isoler le toit')
        pg.fill('#dpNp','Grenier');pg.click('#dpFrm .pri');pg.wait_for_timeout(600)
        t=pg.evaluate("all.find(x=>x.titre==='Isoler le toit')");check('Nouvelle tâche d’artisan créée avec son devis, et ouverte',t and t['art'] and t['piece']=='Grenier' and t['pieceOrdre']==4 and len(t['dv']['l'])==1 and pg.evaluate("document.getElementById('dlg').open&&editId")==t['id'],t)
        # quand ça ne marche pas
        pg.evaluate("document.getElementById('dlg').close();window.FAKE_ASSIST_ERR={status:429,error:'Limite du jour atteinte'}");pg.wait_for_timeout(200);lire(pg,fic());pg.wait_for_function(LU,timeout=20000)
        check('Limite du jour : on remplit soi-même, le document est gardé','Remplis les cases' in pg.inner_text('#dpSai') and pg.is_visible('#dpVue'))
        pg.evaluate("window.FAKE_ASSIST_ERR=null");lire(pg,fic('abime.pdf',b'%PDF-1.4 abime'));pg.wait_for_function(LU,timeout=20000)
        check('PDF abîmé : dit simplement','abîmé' in pg.inner_text('#dpSai'),pg.inner_text('#dpSai'))
        lire(pg,fic('scan.pdf',pdf([])));pg.wait_for_function(LU,timeout=20000);a=pg.evaluate("AI[AI.length-1]")
        check('Scan sans texte : SoonAi reçoit l’image',a.get('image',{}).get('media_type')=='image/jpeg' and 'document' not in a['contexte'])
        pg.evaluate("FREP={devis:false}");lire(pg,fic());pg.wait_for_function(LU,timeout=20000);check('Pas un devis : dit simplement','ne ressemble pas' in pg.inner_text('#dpSai'))
        pg.evaluate("document.getElementById('dpDlg').close();window.FAKE_FAIL=true");pg.wait_for_timeout(200)
        pg.evaluate("openDlg('dv1')");pg.evaluate("dpPour='dv1'");lire(pg,fic());pg.wait_for_function(LU,timeout=20000);pg.fill('#dpNom','X');pg.fill('#dpP','10');pg.click('#dpFrm .pri');pg.wait_for_timeout(400)
        check('Enregistrement raté : la fenêtre reste, rien n’est perdu',pg.evaluate("document.getElementById('dpDlg').open") and v('dpNom')=='X' and not pg.evaluate("dvL("+T1+").length"))
        check('Devis PDF : aucune erreur',not pg.errs,pg.errs)
        # le vrai chemin du partage : un formulaire envoyé à test/partage, repris par le service worker
        mt=json.load(open(os.path.join(ROOT,'test','manifest.webmanifest'),encoding='utf-8'));mp=json.load(open(os.path.join(ROOT,'manifest.webmanifest'),encoding='utf-8'))
        check('Manifeste : HomeSoon reçoit les PDF partagés, en prod et en essai','application/pdf' in mp['share_target']['params']['files'][0]['accept'] and mt['share_target']==mp['share_target'])
        for dos,cle,nom in [('test/','partage-homesoon-test','essai'),('','partage-homesoon','prod')]:
            cx=b.new_context();s=cx.new_page();s.goto(H+dos+'index.html');s.evaluate("navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready)");s.wait_for_function("navigator.serviceWorker.controller")
            s.evaluate("a=>{const f=document.createElement('form');f.method='post';f.enctype='multipart/form-data';f.action=a.u;const i=document.createElement('input');i.type='file';i.name=a.n;const d=new DataTransfer();d.items.add(new File([new Uint8Array(a.d)],'devis été.pdf',{type:'application/pdf'}));f.append(i);i.files=d.files;document.body.append(f);f.submit()}",{'u':H+dos+mp['share_target']['action'],'n':mp['share_target']['params']['files'][0]['name'],'d':list(DV)})
            s.wait_for_url('**/'+dos+'?partage=1',timeout=8000)
            g=s.evaluate("async k=>{const r=await(await caches.open(k)).match('fichier');return r&&[decodeURIComponent(r.headers.get('x-nom')),(await r.blob()).size]}",cle)
            check(f'Partage ({nom}) : le fichier attend sur l’appareil, HomeSoon s’ouvre (même avant la connexion)',g==['devis été.pdf',len(DV)],g);cx.close()
        srv.shutdown()
    if T('correctifs'):
        # --- Tests de la nuit du 14 au 18 déc. : sur téléphone, le bandeau « Annuler » était étiré sous la fenêtre SoonAi, impossible à toucher
        pg=new(b,390,844);go(pg,'#bord');pg.click('#aiBtn');pg.wait_for_timeout(150)
        pg.evaluate("toast('Propositions de SoonAi appliquées',()=>{window.__annule=1})");pg.wait_for_timeout(100)
        bt=pg.evaluate("(r=>({t:r.top,h:r.height}))(document.getElementById('toast').getBoundingClientRect())")
        pg.click('#toastB',timeout=3000);pg.wait_for_timeout(100)
        check('téléphone, SoonAi ouvert : « Annuler » en haut, petit, et touchable',bt['t']<60 and bt['h']<90 and pg.evaluate('window.__annule')==1,bt)
    if T('correctifs'):
        # --- Correctifs de la revue du 8 déc.
        PX="window.FAKE_EXTRA=[{collection:'tasks',id:'px',data:{projet:'p1',piece:'Cuisine',pieceOrdre:1,titre:'Démolir l’existant',aide:'demol',cat:'Démolition',min:2,max:2,qui:'',ordre:9,fait:false,photos:[{p:'f/px/1.jpg',d:'2026-12-01'}]}}]"
        pg=new(b);pg.add_init_script(PX);go(pg,'#taches');pg.evaluate("openDlg('px')");pg.wait_for_timeout(200)
        pg.fill('#fTitre','Démolir tout');pg.click('#bSave');pg.wait_for_timeout(300)
        d=pg.evaluate("(W.flat().filter(w=>w&&w.id==='px').pop()||{}).data||{}")
        check('fiche : modifier une tâche garde ses photos et ses conseils',d.get('titre')=='Démolir tout' and len(d.get('photos') or [])==1 and d.get('aide')=='demol',d)
        pg=new(b);go(pg,'#taches');pg.click('[data-piece="Cuisine"]');pg.wait_for_timeout(200);pg.evaluate("window.FAKE_FAIL=true")
        pg.click('[data-ck="a"]');pg.wait_for_timeout(300)
        check('enregistrement raté : la tâche n’apparaît pas cochée',pg.get_attribute('[data-ck="a"]','aria-pressed')=='false' and 'pas pu être enregistré' in pg.inner_text('#toast'),pg.inner_text('#toast'))
        pg.evaluate("openDlg('d')");pg.wait_for_timeout(200);pg.fill('#fTitre','Titre pas enregistré');pg.click('#bSave');pg.wait_for_timeout(300)
        check('enregistrement raté : la fiche modifiée revient comme avant','Titre pas enregistré' not in pg.inner_text('body'))
        LX="window.FAKE_EXTRA=[{collection:'tasks',id:'gx',data:{projet:'p2',piece:'Garage',pieceOrdre:1,titre:'Étagères murales',cat:'Achat',min:0,max:0,qui:'',ordre:2,sa:'commande',liv:'2026-12-05',pe:90}}];"
        pg=new(b);pg.add_init_script(LX+INIT_PUSH);go(pg,'#bord');pg.wait_for_timeout(300);pg.click('#wNext .nnote [data-non]');pg.wait_for_timeout(700)
        rows=pg.evaluate("(()=>{const u=(window.RAP||[]).filter(x=>x[0]==='rappels'&&Array.isArray(x[1]));return u.length?u[u.length-1][1]:[]})()")
        r0=[r for r in rows if r['personne']=='' and r['jour']=='2026-12-05']
        check('notifications : la livraison d’un autre chantier est annoncée',bool(r0) and 'Étagères murales' in r0[0]['corps'],r0[:1])
    if T('correctifs'):
        # --- Bugs trouvés par les tests exploratoires du 8 déc.
        def nav(pg,h):pg.evaluate(f"location.hash='{h}'");pg.wait_for_timeout(350)
        def renomme(pg,old,new):
            nav(pg,'#reglages');pg.evaluate("document.getElementById('regAv').open=true");pg.wait_for_timeout(100)
            [x for x in pg.locator('#rList [data-rn]').all() if x.input_value()==old][0].fill(new)
            pg.click('#rFrm .pri');pg.wait_for_timeout(200);pg.click('#cOk');pg.wait_for_timeout(400)
        pg=new(b);go(pg,'#taches');pg.evaluate("openDlg('d')");pg.wait_for_timeout(200);pg.click('[data-lnc="when"]');pg.click('[data-when="jour"]');pg.fill('#fDate','2027-01-14');pg.click('#bSave');pg.wait_for_timeout(300);nav(pg,'#bord')
        check('dates : l’année est écrite quand ce n’est pas l’année en cours','2027' in pg.inner_text('#wFin') and '2026' not in pg.inner_text('#wNext'),pg.inner_text('#wFin')[:120])
        pg.evaluate("openDlg('d')");pg.wait_for_timeout(200);pg.click('[data-lnc="when"]');pg.fill('#fDate','2099-12-31');pg.click('#bSave');pg.wait_for_timeout(300);nav(pg,'#bord')
        check('dates : très loin, « dans N ans » plutôt que des centaines de mois','ans' in pg.inner_text('#wFin .cd') and 'mois' not in pg.inner_text('#wFin .cd'),pg.inner_text('#wFin .cd'))
        pg=new(b);go(pg,'#achats');e=pg.locator('[data-env="Salon"]');e.fill('3000');e.press('Enter');pg.wait_for_timeout(200);pg.click('body');pg.wait_for_timeout(300)
        pg.evaluate("saveMes('Salon',{s:18,h:2.5,po:1,fe:1})");pg.wait_for_timeout(200)
        renomme(pg,'Salon','Séjour')
        check('renommer une pièce : ses mesures suivent',pg.evaluate("JSON.stringify(curProj().mes)")=='{"Séjour":{"s":18,"h":2.5,"po":1,"fe":1}}',pg.evaluate("JSON.stringify(curProj().mes)"));nav(pg,'#achats');rows=pg.locator('table.rooms tbody tr').all_inner_texts()
        check('renommer une pièce : son enveloppe de budget suit',not any(r.startswith('Salon') for r in rows) and any(r.startswith('Séjour') and '3' in r for r in rows),rows)
        pg=new(b);go(pg,'#maison/Cuisine');pg.fill('#mNote','Robinet sous évier');pg.click('#mNoteS');pg.wait_for_timeout(300)
        renomme(pg,'Cuisine','Cuisine ouverte');nav(pg,'#maison/Cuisine%20ouverte')
        check('renommer une pièce : sa note du carnet suit',pg.locator('#mNote').count()==1 and pg.input_value('#mNote')=='Robinet sous évier')
        pg=new(b);go(pg,'#taches');pg.click('[data-piece="Cuisine"]');pg.wait_for_timeout(200);pg.evaluate("window.FAKE_FAIL=true;openDlg('a')");pg.wait_for_timeout(200);pg.click('#bDel');pg.wait_for_timeout(400)
        check('suppression ratée : la tâche reste à l’écran','Poser les plinthes' in pg.inner_text('#list'))
        PR="[{op:'marquer_fait',id:'ach1'},{op:'modifier_tache',id:'b',jour_fixe:'31/12/2026'},{op:'exception_heures',du:'2026-12-10',h:99}]"
        pg=new(b);go(pg,'#bord');pg.evaluate("window.FAKE_ASSIST=b=>({texte:'Voilà',propositions:"+PR+"})");pg.click('#aiBtn');pg.fill('#aiIn','test');pg.press('#aiIn','Enter');pg.wait_for_timeout(500)
        lab=pg.locator('#aiDlg .aip b').all_inner_texts()
        check('SoonAi : « fait » sur un achat devient « reçu »',any('Acheter la porte' in l and 'reçu' in l for l in lab),lab)
        check('SoonAi : une date mal écrite n’efface pas le jour fixé, plus de 16 h par jour écarté',len(lab)==1,lab)
        pg.click('#aiApply');pg.wait_for_timeout(300);d=pg.evaluate("(W.flat().filter(w=>w&&w.id==='ach1').pop()||{}).data||{}")
        check('SoonAi : l’achat est bien « Reçu »',d.get('sa')=='recu' and d.get('fait'),d)
        pg=new(b);go(pg,'#maison/%E0%A4%A')
        check('adresse « Ma maison » illisible : pas d’erreur',not pg.errs and pg.is_visible('#vMaison'),pg.errs[:1])
    if T('soonai'):
        # --- SoonAi : photo et bilan de la semaine
        import zlib,struct
        def png(w=40,h=30):
            raw=b''.join(b'\x00'+bytes([180,140,90])*w for _ in range(h))
            ch=lambda t,d:struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
            return b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+ch(b'IDAT',zlib.compress(raw))+ch(b'IEND',b'')
        pg=new(b);go(pg,'#bord');pg.evaluate("window.FAKE_ASSIST=b=>({texte:'Je vois une fissure fine.',propositions:[]})");pg.click('#aiBtn');pg.wait_for_timeout(150)
        check('SoonAi : bouton photo et exemples « bilan » et « photo »',pg.locator('#aiFrm .aiph').count()==1 and 'bilan de la semaine' in pg.inner_text('#aiEx') and 'en photo' in pg.inner_text('#aiEx'))
        pg.set_input_files('#aiPh',files=[{'name':'fissure.png','mimeType':'image/png','buffer':png()}]);pg.wait_for_timeout(500)
        check('SoonAi : la photo choisie s’affiche avant l’envoi',pg.is_visible('#aiImg img') and 'Retirer' in pg.inner_text('#aiImg'))
        pg.click('[data-aiimgx]');pg.wait_for_timeout(100)
        check('SoonAi : « Retirer » enlève la photo',not pg.is_visible('#aiImg'))
        pg.set_input_files('#aiPh',files=[{'name':'fissure.png','mimeType':'image/png','buffer':png()}]);pg.wait_for_timeout(500)
        n=nw(pg);pg.click('#aiFrm .pri');pg.wait_for_timeout(400)
        bd=pg.evaluate("(b=>({m:b.message,t:b.image&&b.image.media_type,l:b.image?b.image.data.length:0}))(AI[AI.length-1])")
        check('SoonAi : photo envoyée seule, avec une question par défaut',bd['t']=='image/jpeg' and bd['l']>100 and 'cette photo' in bd['m'],bd)
        check('SoonAi : la photo apparaît dans la conversation, rien n’est écrit',pg.locator('#aiLog .aim.u img').count()==1 and not pg.is_visible('#aiImg') and nw(pg)==n)
        pg.fill('#aiIn','Et ensuite ?');pg.press('#aiIn','Enter');pg.wait_for_timeout(400)
        bd=pg.evaluate("AI[AI.length-1]")
        check('SoonAi : la photo n’est envoyée qu’une fois, l’historique la mentionne','image' not in bd and any('(photo envoyée)' in h['content'] for h in bd['historique']))
        pg=new(b);go(pg,'#bord');pg.evaluate("window.FAKE_ASSIST=b=>({texte:'Bravo !',propositions:[]})");pg.click('#aiBtn');pg.wait_for_timeout(150);pg.click('[data-aibilan]');pg.wait_for_timeout(400)
        bd=pg.evaluate("AI[AI.length-1]");fl=[t for t in bd['contexte']['taches'] if t['fait']]
        check('SoonAi : « bilan de la semaine » envoie la demande et les dates des tâches faites','bilan de la semaine' in bd['message'] and fl and all('fait_le' in t for t in fl),[t.get('fait_le') for t in fl][:3])
    if T('soonai'):
        # --- SoonAi : signaler une réponse (règle Google Play sur les contenus générés par IA)
        pg=new(b);go(pg,'#bord');pg.evaluate("window.FAKE_ASSIST=b=>({texte:'Coupe le courant avant.',propositions:[]})");pg.click('#aiBtn');pg.wait_for_timeout(150)
        pg.fill('#aiIn','Je change une prise ?');pg.keyboard.press('Enter');pg.wait_for_timeout(400)
        check('SoonAi : chaque réponse a « Signaler cette réponse »',pg.locator('#aiLog .aim.a .aisig').count()==1 and pg.locator('#aiLog .aim.u .aisig').count()==0)
        n=nw(pg);pg.click('#aiLog .aisig');pg.wait_for_timeout(300);w=pg.evaluate('W[W.length-1]')
        check('SoonAi : le signalement garde la question et la réponse',nw(pg)==n+1 and w['collection']=='signalements' and w['data']['question']=='Je change une prise ?' and w['data']['reponse']=='Coupe le courant avant.',w)
        check('SoonAi : une réponse signalée ne se signale qu’une fois',pg.is_disabled('#aiLog .aisig') and 'Signalée' in pg.inner_text('#aiLog .aisig'))
        pg.click('#aiLog .aisig',force=True);pg.wait_for_timeout(200);check('SoonAi : pas de second signalement',nw(pg)==n+1)
    if T('android'):
        # --- Play Store : manifeste, icônes, fichiers servis par GitHub Pages
        mf=json.load(open(os.path.join(ROOT,'manifest.webmanifest'),encoding='utf-8'))
        pu={i.get('purpose','any'):i for i in mf['icons']}
        check('manifeste : icônes normale, adaptative et monochrome présentes',all(k in pu and os.path.exists(os.path.join(ROOT,pu[k]['src'])) for k in ['any','maskable','monochrome']),list(pu))
        check('manifeste : start_url et scope relatifs (marche à la racine d’un domaine)',mf['start_url']=='./' and mf['scope']=='./')
        check('notifications : petite icône monochrome (pas un carré blanc sur Android)','icon-mono.png' in open(os.path.join(ROOT,'sw.js'),encoding='utf-8').read())
        check('GitHub Pages : .nojekyll présent (sinon /.well-known/ n’est pas publié)',os.path.exists(os.path.join(ROOT,'.nojekyll')))
    if T('chargement'):
        # --- Fichiers de HomeSoon (11 déc.) : index.html ne garde que la page ; l'apparence est dans assets/app.css,
        # le code dans assets/js/*.js, chargés dans l'ordre. Chaque adresse porte l'empreinte de son contenu (tools/versions.py).
        html=open(os.path.join(ROOT,'index.html'),encoding='utf-8').read()
        refs=re.findall(r'(?:src|href)="(assets/[^"?]+)',html)
        check('fichiers : tout ce que index.html charge existe',refs and all(os.path.exists(os.path.join(ROOT,r)) for r in refs),[r for r in refs if not os.path.exists(os.path.join(ROOT,r))])
        js=sorted(f for f in os.listdir(os.path.join(ROOT,'assets','js')) if f.endswith('.js'))
        check('fichiers : chaque fichier de assets/js est chargé par index.html',all(f'assets/js/{f}' in refs for f in js),[f for f in js if f'assets/js/{f}' not in refs])
        check('fichiers : pas de code ni de style resté dans index.html (hors enregistrement du service worker)',not re.search(r'<style',html) and len(re.findall(r'<script>',html))<=1)
        sys.path.insert(0,os.path.join(ROOT,'tools'));import versions
        check('fichiers : empreintes à jour dans index.html (sinon : python3 tools/versions.py)',versions.a_jour(html)==html)
        tst=open(os.path.join(ROOT,'test','index.html'),encoding='utf-8').read()
        check('version d’essai : test/ reconstruite avec les mêmes fichiers (sinon : python3 tools/build_test.py)',re.findall(r'(?:src|href)="\.\./(assets/[^"]+)',tst)==re.findall(r'(?:src|href)="(assets/[^"]+)',html))
        # copie sur le téléphone : servie par un petit serveur local, comme GitHub Pages
        import http.server,threading,functools,socket
        class Calme(http.server.SimpleHTTPRequestHandler):
            def log_message(self,*a):pass
        srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Calme,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
        UL=f'http://127.0.0.1:{srv.server_address[1]}/'
        ctx=b.new_context();pg=ctx.new_page();errs=[];pg.on('pageerror',lambda x:errs.append(str(x)))
        pg.route('https://**',lambda r:r.abort())   # ni Supabase ni polices : seulement les fichiers de HomeSoon
        pg.goto(UL);pg.evaluate("navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready)");pg.wait_for_timeout(300)
        vus=[];pg.on('response',lambda r:r.url.startswith(UL+'assets/') and vus.append(r.from_service_worker))
        pg.reload();pg.wait_for_timeout(600)
        check('téléphone : au 2e lancement, les fichiers viennent de la copie (sans attendre le réseau)',vus and all(vus),vus)
        ctx.set_offline(True);pg.reload();pg.wait_for_timeout(600)
        check('téléphone : HomeSoon s’ouvre hors ligne (écran de connexion, aucune erreur)',pg.is_visible('#login') and not errs,errs[:1])
        ctx.close();srv.shutdown()
    if T('telephone'):
        # --- ergonomie sur téléphone
        pg=new(b,390,844);go(pg,'#bord')
        r=pg.evaluate("[...document.querySelectorAll('#wNext .nxb button')].map(x=>{const r=x.getBoundingClientRect();return[r.top,r.width]})")
        check('téléphone : « C’est fait » sur toute la largeur, les deux autres côte à côte',len(r)==3 and r[0][1]>r[1][1]*1.8 and abs(r[1][0]-r[2][0])<2,r)
        check('téléphone : « Mon compte » réduit à l’initiale',not pg.is_visible('#acct .acctT') and pg.get_attribute('#acct summary','aria-label')=='Mon compte')
        pg.evaluate('scrollTo(0,0)');pg.wait_for_timeout(100);pg.mouse.wheel(0,600);pg.wait_for_timeout(400)
        check('téléphone : SoonAi s’écarte quand on descend',pg.evaluate("document.body.classList.contains('fabhide')"))
        fb=pg.evaluate("(()=>{const e=document.getElementById('addBtn'),s=getComputedStyle(e),r=e.getBoundingClientRect();return{op:s.opacity,tr:s.transform,x:r.right,y:r.bottom,pe:s.pointerEvents}})()")
        check('téléphone : le « + » reste en bas à droite pendant qu’on défile',fb['op']=='1' and fb['tr']=='none' and fb['pe']!='none' and fb['x']<=390 and fb['y']>600,fb)
        pg.wait_for_timeout(900)
        check('téléphone : ils reviennent quand on s’arrête de défiler',not pg.evaluate("document.body.classList.contains('fabhide')") and pg.is_visible('#aiBtn'))
        pg.mouse.wheel(0,300);pg.wait_for_timeout(100);pg.mouse.wheel(0,-200);pg.wait_for_timeout(100)
        check('téléphone : ils reviennent dès qu’on remonte',not pg.evaluate("document.body.classList.contains('fabhide')"))
        pg.mouse.wheel(0,300);pg.wait_for_timeout(100);pg.click('#tabs a[href="#achats"]');pg.wait_for_timeout(150)
        check('téléphone : ils reviennent quand on change de page',not pg.evaluate("document.body.classList.contains('fabhide')"))
        go(pg,'#bord')
        pg.evaluate('scrollTo(0,document.documentElement.scrollHeight)');pg.wait_for_timeout(400)
        ov=pg.evaluate("""(()=>{const f=document.getElementById('aiBtn').getBoundingClientRect(),v=document.getElementById('vBord');
          const last=[...v.querySelectorAll('*')].filter(e=>e.offsetParent&&e.children.length==0&&e.innerText&&e.innerText.trim()).pop().getBoundingClientRect();
          return{fab:f.top,last:last.bottom,hide:document.body.classList.contains('fabhide')}})()""")
        check('téléphone : en bas de page, rien n’est caché sous SoonAi',not ov['hide'] and ov['last']<=ov['fab'],ov)
        pg.evaluate('scrollTo(0,0)');pg.click('[data-help="recul"]');pg.wait_for_timeout(400);ht=pg.inner_text('#hlpT')
        check('retard : pas de double point après la date','ce serait le' in ht and '..' not in ht,ht[:90]);pg.keyboard.press('Escape');pg.wait_for_timeout(200)
        go(pg,'#taches')
        w=pg.evaluate("document.querySelector('.pcard[data-piece=\"Cuisine\"] .mini').getBoundingClientRect().width")
        check('pièces : la barre d’avancement est visible',w>200,w)
        pc=pg.inner_text('.pcard[data-piece="Cuisine"] .pl1');go(pg,'#bord')
        check('pièces : même pourcentage que « Où en sont les pièces »',pc.split(' %')[0] in pg.inner_text('#wRooms [data-goroom="Cuisine"]'),pc)
        go(pg,'#achats')
        t=pg.evaluate("[...document.querySelectorAll('.bud .kpi')].map(x=>x.getBoundingClientRect().top)")
        check('téléphone : budget, le plafond passe sous les trois chiffres',t[0]>max(t[1:]),t)
        check('budget : « pour » et non « débloque » dans la liste d’achats','débloque' not in pg.inner_text('#shop') and 'pour' in pg.inner_text('#shop'))
    if T('soonai'):
        # --- SoonAi en grand (#soonai) : cartes du jour, propositions à cocher, « Garder » annulable
        pg=new(b,390,844);pg.add_init_script("localStorage.setItem('hs_intro_off','1')");go(pg,'#soonai')
        check('SoonAi : la page est l’accueil du chantier, avec ses cartes du jour',pg.is_visible('#vSoon') and pg.locator('#tabS[aria-current=page]').count()==1 and pg.locator('#soCards .socd').count()>=2 and not pg.is_visible('#aiBtn'))
        check('SoonAi : la prochaine étape en carte, avec « C’est fait »','Poser les plinthes' in pg.inner_text('#soCards') and pg.locator('#soCards [data-ck]').count()==1)
        check('SoonAi : les cartes du jour n’appellent pas l’IA et n’écrivent rien',pg.evaluate('AI.length')==0 and nw(pg)==0)
        check('SoonAi : en entier sur l’accueil, assis sur sa caisse, qui fait coucou',pg.locator('#soStage svg.masc.assis .mwave').count()==1)
        PS="[{op:'ajouter_tache',piece:'Salle de bain',titre:'Démonter la salle de bain',min:10,max:14},{op:'ajouter_tache',piece:'Salle de bain',titre:'Revoir la plomberie',min:6,max:8,fournitures:[{titre:'Tuyaux',prix:60}]},{op:'ajouter_tache',piece:'Salle de bain',titre:'Peindre le plafond',min:4,max:6},{op:'marquer_fait',id:'zzz'}]"
        pg.evaluate("window.FAKE_ASSIST=b=>({texte:'Voici un plan en 3 tâches.',propositions:"+PS+"})")
        pg.fill('#soIn','Refaire la salle de bain');pg.press('#soIn','Enter');pg.wait_for_timeout(600)
        check('SoonAi : la demande part avec le chantier et les outils permis',pg.evaluate('AI.length')==1 and pg.evaluate('AI[0].message')=='Refaire la salle de bain' and 'ajouter_tache' in pg.evaluate('AI[0].outils'))
        check('SoonAi : les propositions valables deviennent des cartes cochées',pg.locator('#soCards label.socd').count()==3 and pg.locator('#soCards input:checked').count()==3,pg.locator('#soCards label.socd').count())
        check('SoonAi : il tend sa liste quand il propose',pg.locator('#soStage svg.assis .mwave').count()==0 and pg.locator('#soStage svg.assis').count()==1)
        check('SoonAi : rien n’est écrit avant « Garder »',nw(pg)==0 and 'Garder ces 3 tâches' in pg.inner_text('#soKeep') and not pg.is_visible('#soFrm'))
        check('SoonAi : « Signaler cette réponse » sous la réponse',pg.locator('#soStage [data-sosig]').count()==1)
        pg.locator('#soCards [data-sop="2"]').click();pg.wait_for_timeout(100)
        check('SoonAi : décocher une carte met à jour le bouton',pg.inner_text('#soKeep')=='Garder ces 2 tâches')
        pg.click('#soKeep');pg.wait_for_timeout(1200)
        ti=pg.evaluate("W.flat().map(w=>w&&(w.data||w)).filter(d=>d&&d.piece==='Salle de bain').map(d=>d.titre)")
        check('SoonAi : « Garder » ajoute seulement les cartes cochées, avec leurs achats',sorted(ti)==sorted(['Démonter la salle de bain','Revoir la plomberie','Tuyaux']),ti)
        check('SoonAi : après « Garder », il est content et l’annulation est proposée','appliqué' in pg.inner_text('#soStage') and pg.is_visible('#toastB') and pg.locator('#soCards label.socd').count()==0)
        pg.click('#toastB');pg.wait_for_timeout(500)
        pg.evaluate("location.hash='#taches'");pg.wait_for_timeout(300)
        check('SoonAi : « Annuler » retire tout ce qui a été ajouté',pg.locator('.pcard[data-piece="Salle de bain"]').count()==0 and pg.locator('.pcard[data-piece="Cuisine"]').count()==1)
        pg.evaluate("location.hash='#soonai'");pg.wait_for_timeout(300)
        pg.evaluate("window.FAKE_ASSIST=b=>({texte:'Rien à changer.',propositions:[{op:'ajouter_tache',piece:'Cuisine',titre:'X',min:1,max:1}]})");pg.fill('#soIn','test');pg.press('#soIn','Enter');pg.wait_for_timeout(500)
        pg.click('#soDrop');pg.wait_for_timeout(200)
        check('SoonAi : « Tout écarter » revient aux cartes du jour sans rien écrire',pg.locator('#soCards label.socd').count()==0 and pg.locator('#soCards [data-ck]').count()==1 and pg.is_visible('#soFrm'))
        pg.click('#soSug button >> nth=0');pg.wait_for_timeout(400)
        check('SoonAi : « Le bilan de ma semaine » envoie la demande de bilan','bilan' in pg.evaluate('AI[AI.length-1].message'))
        check('SoonAi : aucune erreur',not pg.errs,pg.errs[:1])
        pg.evaluate("canWrite=false;render()")
        check('SoonAi : en lecture seule, pas de champ de demande',not pg.is_visible('#soFrm') and pg.locator('#soCards [data-ck]').count()==0)
    if T('correctifs'):
        # --- Correctifs « codé en dur » du 9 déc.
        BIG="window.FAKE_EXTRA=Array.from({length:2500},(_,i)=>({collection:'tasks',id:'z'+i,data:{projet:'p1',piece:i===2499?'Grenier':'Cave',pieceOrdre:9,titre:'T'+i,cat:'Peinture',min:1,max:1,qui:'',ordre:i,fait:true}}))"
        pg=new(b);pg.add_init_script(BIG);go(pg,'#taches');pg.wait_for_timeout(800)
        check('plus de 1 000 lignes : tout est lu, par paquets',pg.evaluate('window.RANGES')>=3 and 'Grenier' in pg.inner_text('#list'),pg.evaluate('window.RANGES'))
        FOY="window.FAKE_FOYER={foyer_id:'f-1',role:'proprio'};"
        pg=new(b);pg.add_init_script(FOY);go(pg,'#reglages');pg.evaluate("localStorage.setItem('hs_notif_pers','Alex')")
        pg.click('#vReg [data-homies]');pg.wait_for_timeout(150);pg.fill('#dRows [data-pn] >> nth=0','Alexandre');pg.click('#dFrm .pri');pg.wait_for_timeout(200)
        if pg.evaluate("document.getElementById('cDlg').open"):pg.click('#cOk');pg.wait_for_timeout(400)
        rpc=pg.evaluate("JSON.stringify(window.RPC||[])")
        check('Homie renommé dans Réglages : ses notifications suivent (foyer et ce téléphone)',pg.evaluate("(window.RPC||[]).some(x=>x[0]==='renommer_homie'&&x[1].ancien==='Alex'&&x[1].nouveau==='Alexandre')") and pg.evaluate("localStorage.getItem('hs_notif_pers')")=='Alexandre',rpc)
        h=new(b);h.add_init_script(FOY);h.goto(U+'#accueil');h.wait_for_timeout(500);h.click('#addProj');h.wait_for_timeout(150);h.fill('#gNom','Atelier');h.click('#gNext');h.wait_for_timeout(300)
        h.fill('#gPp [data-gpn="0"]','Alexandre');h.click('#gNext');h.wait_for_timeout(500)
        q=h.evaluate("W.flat().map(w=>w&&(w.data||w)).filter(d=>d&&d.titre&&d.qui).map(d=>d.qui)")
        check('Homie renommé dans le guide : ses tâches et ses notifications suivent','Alexandre' in q and 'Alex' not in q and h.evaluate("(window.RPC||[]).some(x=>x[0]==='renommer_homie'&&x[1].nouveau==='Alexandre')"),q[:5])
        check('correctifs du 9 déc. : aucune erreur',not pg.errs and not h.errs,(pg.errs+h.errs)[:1])
        # --- Tests exploratoires du 11 déc. : limite SoonAi par compte (60 demandes par jour, voir supabase/durcissement.sql)
        pg=new(b,390,844);go(pg,'#soonai')
        pg.evaluate("window.FAKE_ASSIST_ERR={status:429,error:'Limite du jour atteinte'}")
        pg.fill('#soIn','Où en est la cuisine ?');pg.press('#soIn','Enter');pg.wait_for_timeout(900)
        check('SoonAi : la limite du jour est expliquée (60 demandes, retour demain)','limite de SoonAi pour aujourd’hui' in pg.inner_text('body'))
        pg.evaluate("window.FAKE_ASSIST_ERR={status:429,error:'Trop de demandes'}")
        pg.fill('#soIn','Et le salon ?');pg.press('#soIn','Enter');pg.wait_for_timeout(900)
        check('SoonAi : « très sollicité » reste pour la limite de Claude',  'très sollicité' in pg.inner_text('body'))
        check('limite SoonAi : aucune erreur',not pg.errs,pg.errs[:1])
        # --- Tests exploratoires du 11 déc. : textes piégés (un membre du foyer qui écrit du code dans un nom) et données abîmées
        X='<img src=x onerror=\"window.PWN=(window.PWN||0)+1\">'
        PIEGE="window.FAKE_EXTRA="+json.dumps([
          {'collection':'tasks','id':'x1"><b>','data':{'projet':'p1','piece':'"><svg onload="window.PWN=1">','pieceOrdre':1,'titre':X,'cat':X,'min':2,'max':3,'qui':X,'ordre':1,'notes':X}},
          {'collection':'tasks','id':'x2','data':{'projet':'p1','piece':'Cuisine','titre':"');window.PWN=1;//",'cat':'Achat','qui':'','ordre':2,'magasin':X,'pe':50}},
          {'collection':'reglages','id':'dispo','data':{'personnes':[{'nom':X,'h':[2,2,2,2,2,3,6]},{'nom':'Noa','h':[2,2,2,2,2,6,6]}],'exc':[]}},
          {'collection':'tasks','id':'n1','data':None},{'collection':'tasks','id':'n2','data':[1,2]},
          {'collection':'tasks','id':'n4','data':{'projet':'p1','piece':'Cuisine','titre':'Abîmée','min':'abc','max':-5,'ordre':'x','qui':42,'date':'2026-13-45'}},
          {'collection':'tasks','id':'c1','data':{'projet':'p1','piece':'Salon','titre':'Boucle A','min':1,'max':1,'attend':'c2'}},
          {'collection':'tasks','id':'c2','data':{'projet':'p1','piece':'Salon','titre':'Boucle B','min':1,'max':1,'attend':'c1','cat':'Achat'}},
          {'collection':'tasks','id':'c5','data':{'projet':'p1','piece':'Salon','titre':'Énorme','min':1e9,'max':1e12,'photos':[None,{'p':5},'x']}},
          {'collection':'projets','id':'p3','data':None}])
        pg=new(b);pg.add_init_script(PIEGE)
        for hh in ['#accueil','#bord','#taches','#planning','#achats','#reglages','#soonai','#maison','#maison/'+X]:
            go(pg,hh)
            for sel in ['[data-ed]','[data-pcard]','.pcard']:
                if pg.locator(sel).count():
                    try:pg.locator(sel).first.click(timeout=800);pg.wait_for_timeout(150);pg.keyboard.press('Escape')
                    except Exception:pass
        check('textes piégés : aucun code exécuté, sur aucun écran',pg.evaluate('window.PWN||0')==0)
        check('données abîmées (vides, en boucle, énormes) : aucun écran ne plante',not pg.errs,pg.errs[:2])
    if T('soonai'):
        # --- SoonAi t'emmène au bon endroit : ouvre l'écran, entoure l'élément, « ← Revenir », historique avec les lieux
        pg=new(b,390,844);pg.add_init_script("localStorage.setItem('hs_intro_off','1')");go(pg,'#soonai')
        pg.evaluate("window.FAKE_ASSIST=b=>({texte:'La cuisine avance bien ! Il reste à Poser les plinthes (1 h).',propositions:[]})")
        pg.fill('#soIn','Où en est la cuisine ?');pg.press('#soIn','Enter');pg.wait_for_timeout(1200)
        check('SoonAi montre : une question sur une pièce ouvre la pièce tout seul',pg.evaluate('location.hash')=='#taches' and pg.is_visible('#list') and 'Poser les plinthes' in pg.inner_text('#list'))
        check('SoonAi montre : la tâche dont il parle est entourée',pg.locator('#list .aihl').count()==1 and 'Poser les plinthes' in pg.inner_text('#list .aihl'))
        check('SoonAi montre : la conversation continue en petit, avec « ← Revenir »',pg.is_visible('#aiPeek') and 'plinthes' in pg.inner_text('#aiPkT') and pg.is_visible('#aiPkBack') and not pg.is_visible('#aiBtn'))
        check('SoonAi montre : rien n’est écrit',nw(pg)==0)
        pg.click('#aiPkBack');pg.wait_for_timeout(600)
        check('SoonAi montre : « ← Revenir » ramène à l’accueil SoonAi, avec la réponse et « Ouvrir »',pg.evaluate('location.hash')=='#soonai' and not pg.is_visible('#aiPeek') and 'cuisine' in pg.inner_text('#soStage').lower() and pg.locator('#soCards .sogo [data-aigo]').count()>=1)
        pg.click('#soCards .sogo [data-aigo] >> nth=0');pg.wait_for_timeout(600)
        check('SoonAi montre : « Ouvrir » rouvre la pièce',pg.evaluate('location.hash')=='#taches' and pg.is_visible('#aiPeek'))
        pg.go_back();pg.wait_for_timeout(500)
        check('SoonAi montre : le bouton retour du téléphone revient aussi',pg.evaluate('location.hash')=='#soonai' and not pg.is_visible('#aiPeek'))
        go(pg,'#bord');pg.click('#aiBtn');pg.wait_for_timeout(200)
        pg.evaluate("window.FAKE_ASSIST=b=>({texte:'Acheter la porte : environ 350 €.',propositions:[]})")
        pg.fill('#aiIn','Combien coûte la porte ?');pg.press('#aiIn','Enter');pg.wait_for_timeout(1200)
        check('SoonAi montre : une question d’argent ouvre le budget, l’achat entouré',pg.evaluate('location.hash')=='#achats' and pg.locator('#vAchats .aihl').count()==1 and 'porte' in pg.inner_text('#vAchats .aihl') and not pg.is_visible('#aiDlg'))
        pg.click('#aiPkMore');pg.wait_for_timeout(300)
        check('SoonAi montre : « Continuer » rouvre la conversation, avec les liens',pg.is_visible('#aiDlg') and pg.locator('#aiLog [data-aigo]').count()>=1 and not pg.is_visible('#aiPeek'))
        pg.evaluate("window.FAKE_ASSIST=b=>({texte:'Bravo pour cette semaine : Poser les plinthes, Installer la porte et Nettoyage avancent.',propositions:[]})")
        pg.fill('#aiIn','Fais-moi le bilan');pg.press('#aiIn','Enter');pg.wait_for_timeout(1000)
        check('SoonAi montre : une réponse générale n’ouvre rien toute seule',pg.evaluate('location.hash')=='#achats' and pg.is_visible('#aiDlg'))
        check('SoonAi montre : l’historique dit où l’on était',len(pg.locator('#aiLog .aisep').all_inner_texts())>=1 and 'dans Budget' in pg.inner_text('#aiLog'),pg.locator('#aiLog .aisep').all_inner_texts())
        pg.evaluate("window.FAKE_ASSIST=b=>({texte:'Voici la cuisine.',propositions:[{op:'ajouter_tache',piece:'Cuisine',titre:'Joint silicone',min:1,max:1}]})")
        pg.fill('#aiIn','Ajoute un joint dans la cuisine');pg.press('#aiIn','Enter');pg.wait_for_timeout(1000)
        check('SoonAi montre : avec des propositions, il reste sur ses propositions',pg.is_visible('#aiDlg') and pg.evaluate('location.hash')=='#achats' and pg.locator('#aiDlg .aip').count()==1)
        check('SoonAi montre : aucune erreur',not pg.errs,pg.errs[:1])
        # --- Où est quoi dans HomeSoon (reperes.js) : SoonAi reçoit la liste, HomeSoon ouvre l'endroit
        RX="localStorage.setItem('hs_intro_off','1');window.FAKE_FOYER={foyer_id:'f-1',role:'proprio'};window.FAKE_EXTRA=[{collection:'tasks',id:'rp1',data:{projet:'p1',piece:'Salon',pieceOrdre:2,titre:'Refaire le tableau électrique',cat:'Électricité',min:0,max:0,qui:'',art:true,ordre:9,fait:false}}];"
        def ou(pg,q,h='#bord',rep='Voilà.'):
            go(pg,h);pg.evaluate("t=>{window.FAKE_ASSIST=b=>({texte:t,propositions:[]})}",rep);pg.evaluate("openAI()");pg.fill('#aiIn',q);pg.press('#aiIn','Enter');pg.wait_for_timeout(1000)
        for env in ('','?env=test'):
            pg=new(b,390,844);pg.add_init_script(RX)
            ou(pg,'Ou se trouve le comparateur de devis ?',env+'#achats');v='essai' if env else 'prod'
            f=pg.evaluate("AI[AI.length-1].contexte.fonctions_homesoon");noms=[x['nom'] for x in f['liste']]
            check(f'où est quoi ({v}) : SoonAi reçoit les fonctions, seulement celles en service',('Comparer les devis' in noms)==pg.evaluate('DEVIS_ON') and ('Alerte pluie' in noms)==pg.evaluate('METEO_ON') and 'Corbeille' in noms and all(x['ou'] for x in f['liste']),noms)
            if pg.evaluate('DEVIS_ON'):
                check(f'où est quoi ({v}) : « le comparateur de devis » ouvre la pièce, la tâche d’artisan entourée',pg.evaluate('location.hash')=='#taches' and pg.locator('#list .aihl').count()==1 and 'tableau électrique' in pg.inner_text('#list .aihl') and 'Comparer les devis' in pg.inner_text('#aiPkT'))
                check(f'où est quoi ({v}) : la tâche entourée est visible à l’écran, la page défile encore',pg.evaluate("(()=>{const r=document.querySelector('.aihl').getBoundingClientRect();return getComputedStyle(document.body).position==='static'&&r.top>=0&&r.bottom<=document.querySelector('#aiPeek').getBoundingClientRect().top})()"))
                pg.click('#aiPkBack');pg.wait_for_timeout(500)
                check(f'où est quoi ({v}) : « ← Revenir » ramène au budget',pg.evaluate('location.hash')=='#achats')
            else:check(f'où est quoi ({v}) : une fonction pas en service n’ouvre rien à sa place',pg.evaluate("repGo('ou se trouve le comparateur de devis ?')")is None)
            check(f'où est quoi ({v}) : rien n’est écrit, aucune erreur',nw(pg)==0 and not pg.errs,pg.errs[:1])
        # chaque ligne de la liste mène à un endroit qui existe : ce test rate si un bouton est déplacé sans corriger reperes.js
        pg.add_init_script("window.FAKE_CORB=[]")
        pg.evaluate("openAI()");go(pg,'?env=test#bord');rate=[]
        for k in pg.evaluate("repL().map(r=>r.k)"):
            s0=pg.evaluate("k=>{const r=REP.find(x=>x.k===k),v=r.va?r.va(''):r;repOpen({k:'ecran',id:k,lbl:r.n,q:''},{t:'x'});return v.s||''}",k);pg.wait_for_timeout(420)
            if s0 and not pg.evaluate("s=>!!document.querySelector(s)",s0):rate.append(k)
            elif s0 and k not in('aides','pluie','sechage') and not pg.locator('.aihl').count():rate.append(k+' (pas entouré)')
        check('où est quoi : chaque repère existe à l’écran',not rate,rate)
        lieu=lambda q:pg.evaluate("q=>(repGo(norm(q))||{}).id||''",q)
        for q,k in [('Où est la corbeille ?','corbeille'),('Comment j’invite ma copine ?','foyer'),('Comment inviter quelqu’un ?','foyer'),('Je ne trouve pas les notifications','notifs'),('C’est où les garanties ?','garanties'),('Comparateur de devis','devis'),('Où je peux dessiner le plan de la cuisine ?','plan'),
                    ('Où en est la cuisine ?',''),('Comment poser du carrelage ?',''),('Combien de temps de séchage pour une chape ?',''),('J’ai reçu un devis de 2000 €',''),('Où en est mon planning ?','')]:
            check(f'où est quoi : « {q} » → {k or "rien"}',lieu(q)==k,lieu(q))
        # la petite fenêtre : le texte d'exemple tient dans le champ (il était coupé sur téléphone)
        for w in (390,360):
            pg=new(b,w,800);pg.add_init_script("window.SpeechRecognition=function(){}");go(pg,'#bord');pg.evaluate("openAI()");pg.wait_for_timeout(150)
            check(f'fenêtre SoonAi ({w} px) : le texte d’exemple n’est pas coupé',pg.evaluate("(()=>{const t=document.getElementById('aiIn');t.value=t.placeholder;const ok=t.scrollHeight<=t.clientHeight+1;t.value='';return ok&&!!document.querySelector('#aiFrm .aimic')})()"))
    if T('foyer'):
        # --- Mon foyer : voir, retirer, annuler une invitation, quitter
        FY="window.FAKE_FOYER={foyer_id:'f-1',role:'proprio'};window.FAKE_RPC={membres_du_foyer:()=>[{user_id:'u-moi',email:'alex@exemple.be',role:'proprio',moi:true},{user_id:'u-noa',email:'noa@exemple.be',role:'membre',moi:false}]};window.FAKE_INV=[{email:'sam@exemple.be',created_at:'2026-12-04T10:00:00+00:00'}];"
        pg=new(b);pg.add_init_script(FY);go(pg,'#accueil')
        pg.evaluate("document.getElementById('acct').open=true");pg.click('#bInv');pg.wait_for_timeout(300)
        t=pg.inner_text('#fyList')
        check('mon foyer : les membres et l’invitation en attente sont listés','alex@exemple.be' in t and '(toi)' in t and 'noa@exemple.be' in t and 'Invitation en attente' in t and '18 déc' in t,t)
        check('mon foyer : on ne peut pas se retirer soi-même',pg.locator('#fyList [data-fyout]').count()==1)
        pg.click('#fyList [data-fyout]');pg.wait_for_timeout(150);check('retirer : demande confirmation',pg.evaluate("document.getElementById('cDlg').open") and 'noa@exemple.be' in pg.inner_text('#cM'))
        pg.click('#cOk');pg.wait_for_timeout(300)
        check('retirer : appelle « retirer_membre » pour cette personne',pg.evaluate("RPC.some(r=>r[0]==='retirer_membre'&&r[1].u==='u-noa')"))
        pg.click('#fyList [data-fyinv]');pg.wait_for_timeout(300)
        check('annuler une invitation',pg.evaluate("RPC.some(r=>r[0]==='delete_invitations'&&r[1].email==='sam@exemple.be'&&r[1].foyer_id==='f-1')"))
        check('mon foyer : « Quitter ce foyer » proposé quand on est plusieurs',pg.is_visible('#fyQuit'))
        pg=new(b);pg.add_init_script(FY.replace("role:'proprio'};window.FAKE_RPC","role:'membre'};window.FAKE_RPC"));go(pg,'#accueil')
        pg.evaluate("document.getElementById('acct').open=true");pg.click('#bInv');pg.wait_for_timeout(300)
        check('simple membre : voit le foyer, sans bouton « Retirer » ni invitations',pg.locator('#fyList [data-fyout]').count()==0 and 'sam@exemple.be' not in pg.inner_text('#fyList') and 'noa@exemple.be' in pg.inner_text('#fyList'))
        pg.click('#fyQuit');pg.wait_for_timeout(150);pg.click('#cNo');pg.wait_for_timeout(150)
        check('quitter : rien sans confirmation',not pg.evaluate("RPC.some(r=>r[0]==='quitter_foyer')"))
        check('mon foyer : aucune erreur',not pg.errs,pg.errs[:1])
        # --- Invitation reçue (11 déc.) : elle se propose, on garde son foyer tant qu'on n'a pas dit oui
        IV=("window.FAKE_FOYER={foyer_id:'f-moi',role:'proprio'};window.FAKE_RPC={mes_invitations:()=>sessionStorage.getItem('acc')?[]:[{foyer_id:'f-sam',foyer:'Chez Sam',par:'sam@exemple.be',expire:'2026-12-18'}],"
            "accepter_invitation:a=>{sessionStorage.setItem('acc',a.f);return null},refuser_invitation:a=>{sessionStorage.setItem('ref',a.f);return null}};")
        pg=new(b);pg.add_init_script(IV);go(pg,'#accueil');pg.wait_for_timeout(400)
        m=pg.inner_text('#ivDlg') if pg.evaluate("document.getElementById('ivDlg').open") else ''
        check('invitation reçue : HomeSoon la propose (qui, quel foyer, jusqu’à quand)','sam@exemple.be' in m and 'Chez Sam' in m and '18 déc' in m,m[:200])
        check('invitation reçue : prévient que ses chantiers actuels seront effacés',pg.is_visible('#ivW') and 'effacé' in pg.inner_text('#ivW'))
        pg.click('#ivLater');pg.wait_for_timeout(200)
        check('« Plus tard » : rien n’est accepté ni refusé',not pg.evaluate("document.getElementById('ivDlg').open") and not pg.evaluate("sessionStorage.getItem('acc')||sessionStorage.getItem('ref')"))
        go(pg,'#accueil');pg.wait_for_timeout(400);pg.click('#ivNo');pg.wait_for_timeout(300)
        check('« Non merci » : l’invitation est refusée',pg.evaluate("sessionStorage.getItem('ref')")=='f-sam' and not pg.evaluate("sessionStorage.getItem('acc')"))
        go(pg,'#accueil');pg.wait_for_timeout(400);pg.click('#ivOk');pg.wait_for_timeout(900)
        check('« Rejoindre » : accepte l’invitation et recharge HomeSoon',pg.evaluate("sessionStorage.getItem('acc')")=='f-sam' and not pg.evaluate("document.getElementById('ivDlg').open"))
        h=new(b);h.add_init_script(FY);go(h,'#accueil');h.wait_for_timeout(400)
        check('sans invitation : aucune fenêtre',not h.evaluate("document.getElementById('ivDlg').open"))
        check('invitation reçue : aucune erreur',not pg.errs and not h.errs,(pg.errs+h.errs)[:1])
    if T('soonai'):
        # --- Parler à SoonAi (VOIX_ON, en prod le 20 déc.) : micro → texte → envoi, réponse lue à voix haute. Dictée et voix simulées.
        VX="""window.__SAY=[];window.__REC=null;window.FAKE_DICTEE='ajoute 3 sacs de colle';
          window.SpeechRecognition=function(){window.__REC=this;this.start=()=>{setTimeout(()=>{const d=window.FAKE_DICTEE;
            if(d===null){this.onerror&&this.onerror({error:'not-allowed'})}else if(d){const r=[{transcript:d}];r.isFinal=true;this.onresult({results:[r]})}else{this.onerror&&this.onerror({error:'no-speech'})}
            this.onend()},50)};this.stop=()=>{};this.abort=()=>{}};
          window.SpeechSynthesisUtterance=function(t){this.text=t};
          Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speak:u=>{__SAY.push(u.text);setTimeout(()=>u.onend&&u.onend(),10)},cancel:()=>{window.__CANCEL=(window.__CANCEL||0)+1},getVoices:()=>[{lang:'fr-BE',name:'fr'}],speaking:false}});"""
        pg=new(b,390,844);pg.add_init_script(VX);pg.add_init_script("localStorage.setItem('hs_intro_off','1')");go(pg,'#soonai')
        check('voix : micro à côté du champ, en prod',pg.evaluate('VOIX_ON') and pg.locator('#soFrm [data-mic]').count()==1 and pg.locator('#aiFrm [data-mic]').count()==1)
        pg.evaluate("window.FAKE_ASSIST=b=>({texte:'Je te propose d’ajouter 3 sacs de colle 🧱 (25 €).',propositions:[]})");n=nw(pg)
        pg.click('#soFrm [data-mic]');pg.wait_for_timeout(900)
        check('voix : ce qui est dit part à SoonAi comme une question écrite',pg.evaluate("AI.length&&AI[AI.length-1].message")=='ajoute 3 sacs de colle' and 'sacs de colle' in pg.inner_text('#soStage'))
        say=' '.join(pg.evaluate('__SAY'))
        check('voix : la réponse est lue à voix haute, sans émoji, en euros',' 3 sacs de colle' in say and '🧱' not in say and '25 euros' in say,say)
        check('voix : la langue de la dictée est le français de Belgique, rien n’est écrit',pg.evaluate('__REC.lang')=='fr-BE' and nw(pg)==n)
        pg.fill('#soIn','Et la chape ?');pg.press('#soIn','Enter');pg.wait_for_timeout(700)
        check('voix : une question écrite n’est pas lue',pg.evaluate('AI.length')==2 and ' '.join(pg.evaluate('__SAY'))==say)
        nb=pg.evaluate('__SAY.length');pg.evaluate("window.FAKE_DICTEE=''");pg.click('#soFrm [data-mic]');pg.wait_for_timeout(400)
        check('voix : rien entendu, on le dit et rien ne part',pg.evaluate('AI.length')==2 and 'rien entendu' in pg.inner_text('#toastT'))
        pg.evaluate("window.FAKE_DICTEE=null");pg.click('#soFrm [data-mic]');pg.wait_for_timeout(400)
        check('voix : micro refusé, on explique comment l’autoriser',pg.evaluate('AI.length')==2 and 'micro' in pg.inner_text('#toastT'))
        go(pg,'?env=test#bord');pg.evaluate("window.FAKE_DICTEE='qu’est-ce que je dois commander';window.FAKE_ASSIST=b=>({texte:'Voici :',propositions:[{op:'ajouter_tache',piece:'Cuisine',titre:'Acheter la colle',cat:'Achat',min:1,max:1}]})");pg.click('#aiBtn');pg.wait_for_timeout(200);n=nw(pg)
        pg.click('#aiFrm [data-mic]');pg.wait_for_timeout(900)
        say=' '.join(pg.evaluate('__SAY'))
        check('voix : marche aussi dans la fenêtre SoonAi ; avec des propositions, on dit de regarder l’écran',pg.evaluate("AI[AI.length-1].message")=='qu’est-ce que je dois commander' and 'Regarde l’écran' in say and nw(pg)==n,say)
        check('voix : aucune erreur',not pg.errs,pg.errs[:1])
        # --- Réglages › Voix de SoonAi (VOIX_CHOIX, en prod le 30 déc.) : Siwis (par défaut) ou Pierre, calculées sur le téléphone (worker simulé)
        VV="""window.__W=[];window.__SAYT=[];window.Worker=function(u){window.__WURL=u;const w=this;this.postMessage=m=>{__W.push(m);setTimeout(()=>{
            if(m.op==='a')w.onmessage({data:{op:'a',voix:m.voix,a:false}});
            if(m.op==='prep'){w.onmessage({data:{op:'prog',voix:m.voix,p:.5}});setTimeout(()=>w.onmessage({data:{op:'pret',voix:m.voix}}),30)}
            if(m.op==='dire')w.onmessage({data:{op:'son',id:m.id,pcm:new Float32Array(2205),sr:22050}})},10)}};
          window.SpeechSynthesisUtterance=function(t){this.text=t};
          Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speak:u=>__SAYT.push(u.text),cancel(){},getVoices:()=>[{lang:'fr-BE',name:'fr'}]}});"""
        pg=new(b,390,844);pg.add_init_script(VV);go(pg,'#reglages');pg.wait_for_timeout(300)
        t=pg.inner_text('#vxReg') if pg.locator('#vxReg').count() else ''
        check('voix de SoonAi : seulement Siwis et Pierre, Siwis par défaut, taille à télécharger',pg.locator('#vxReg .vxr').count()==2 and 'Siwis' in t and 'Pierre' in t and 'Piper' not in t and pg.is_checked('#vxReg input[value="siwis"]') and '60 Mo' in t,t[:200])
        check('voix de SoonAi : le calcul de la voix se fait dans un fichier à part (worker)',pg.evaluate('__WURL').endswith('/assets/voix-worker.js'))
        n=nw(pg);pg.click('#vxReg [data-vxe="pierre"]');pg.wait_for_timeout(400)
        check('voix de SoonAi : « Écouter » télécharge la voix puis lit une phrase avec elle',pg.evaluate("__W.some(m=>m.op==='prep'&&m.voix==='pierre')&&__W.some(m=>m.op==='dire'&&m.voix==='pierre')") and 'prête' in pg.inner_text('#vxReg'))
        pg.check('#vxReg input[value="pierre"]');pg.wait_for_timeout(100)
        check('voix de SoonAi : le choix est gardé sur l’appareil, rien n’est écrit en base',pg.evaluate("localStorage.getItem('hs_voix')")=='pierre' and nw(pg)==n)
        pg.evaluate("__W.length=0;vxLire('Bonjour. Ça avance bien !')");pg.wait_for_timeout(300)
        check('voix de SoonAi : SoonAi lit ensuite avec Pierre, phrase par phrase, sans la voix du téléphone',pg.evaluate("__W.filter(m=>m.op==='dire').map(m=>m.voix+':'+m.texte)")==['pierre:Bonjour.','pierre:Ça avance bien !'] and pg.evaluate('__SAYT.length')==0)
        pg.evaluate("__SAYT.length=0;__W.length=0;localStorage.setItem('hs_voix','siwis');vxPret.siwis=false;vxLire('Bonjour.')");pg.wait_for_timeout(200)
        check('voix de SoonAi : pas encore téléchargée, la voix du téléphone lit en attendant et le téléchargement démarre',pg.evaluate('__SAYT')==['Bonjour.'] and pg.evaluate("__W.some(m=>m.op==='prep'&&m.voix==='siwis')"))
        # Ce qui est écrit → ce qui doit être dit (vxTxt) : un mot mal dit se corrige dans VX_MOTS et s'ajoute ici
        DIT=[('On commence à 8h.','On commence à 8 heures.'),('8H30','8 heures 30'),('1h','une heure'),('21 h','vingt et une heures'),('1,5 h','une heure et demie'),('8h-12h','8 heures à 12 heures'),('24h/24','24 heures sur 24'),
          ('2-3 jours','2 à 3 jours'),('6 spots LED','6 spots lède'),('OSB 18 mm','O S B 18 millimètres'),('plaque BA13','plaque B A 13'),('les WC','les vécé'),('15 €/m²','15 euros par mètre carré'),('1.200 €','1200 euros'),('12,50 €','12 euros 50'),
          ('2.5 m de haut','2,5 mètres de haut'),('60x60 cm','60 sur 60 centimètres'),('2 x 25 kg','2 fois 25 kilos'),('le 01/04','le 1er avril'),('14/03/2027','14 mars 2027'),('~2 h','environ 2 heures'),('min. 2 cm','minimum 2 centimètres'),
          ('SoonAi et HomeSoon','Soune A I et Haume Soune'),('PAS avant demain, OK ?','PAS avant demain, OK ?'),('À faire :\n- Poncer (2h)\n- **Peindre**','À faire, Poncer (2 heures). Peindre'),('0478 12 34 56','0478 12 34 56'),('les 2 l’ont dit','les 2 l’ont dit')]
        faux=[(x,d,y) for x,y in DIT for d in [pg.evaluate('t=>vxTxt(t)',x)] if d!=y]
        check('voix de SoonAi : heures, unités, prix, dates et sigles sont réécrits comme ils se disent',not faux,faux)
        check('voix de SoonAi : aucune erreur',not pg.errs,pg.errs[:1])
    if T('fiabilite'):
        # --- Corbeille
        CB="window.FAKE_FOYER={foyer_id:'f-1',role:'proprio'};window.FAKE_CORB=[{collection:'tasks',id:'dz',supprime_le:'2026-12-04T10:00:00+00:00',data:{projet:'p1',piece:'Cuisine',pieceOrdre:1,titre:'Poser la hotte',cat:'Électricité',min:2,max:2,qui:'',ordre:9,fait:false}},{collection:'tasks',id:'a',supprime_le:'2026-12-03T10:00:00+00:00',data:{projet:'p1',piece:'Cuisine',titre:'Poser les plinthes'}}];"
        pg=new(b);pg.add_init_script(CB);go(pg,'#reglages');pg.wait_for_timeout(300)
        t=pg.inner_text('#corbReg') if pg.is_visible('#corbReg') else ''
        check('corbeille : montre ce qui a été supprimé',  'Poser la hotte' in t and 'Cuisine' in t,t)
        check('corbeille : pas ce qui a déjà été remis (annulé)','Poser les plinthes' not in t,t)
        pg.click('#corbReg [data-corb="tasks/dz"]');pg.wait_for_timeout(400)
        check('corbeille : « Remettre » réenregistre la tâche telle quelle',pg.evaluate("W.some(w=>w&&w.id==='dz'&&w.data.titre==='Poser la hotte'&&w.foyer_id==='f-1')") and 'de retour' in pg.inner_text('#toast'))
        check('corbeille : aucune erreur',not pg.errs,pg.errs[:1])
        pg=new(b);go(pg,'#reglages');check('corbeille : cachée sur l’ancienne base (sans foyer)',not pg.is_visible('#corbReg'))
    if T('fiabilite'):
        # --- Fiabilité (9 déc.) : bibliothèque Supabase gardée dans HomeSoon, modifications en même temps, journal d'erreurs
        m=re.search(r'<script src="(assets/vendor/supabase-js-[\d.]+\.js)"></script>',open(os.path.join(ROOT,'index.html'),encoding='utf-8').read())
        check('bibliothèque Supabase : copie figée servie par HomeSoon (pas d’autre site)',m and os.path.exists(os.path.join(ROOT,m.group(1))))
        VX="window.FAKE_EXTRA=[{collection:'tasks',id:'cv',updated_at:'2026-12-04T08:00:00+00:00',data:{projet:'p1',piece:'Cuisine',pieceOrdre:1,titre:'Carreler la crédence',cat:'Carrelage',min:2,max:2,qui:'',ordre:8,fait:false}},{collection:'tasks',id:'cw',updated_at:'2026-12-04T09:00:00+00:00',data:{projet:'p1',piece:'Cuisine',pieceOrdre:1,titre:'Peindre le plafond',cat:'Peinture',min:2,max:2,qui:'',ordre:9,fait:false}}];window.FAKE_CONFLIT=['cv'];"
        pg=new(b);pg.add_init_script(VX);go(pg,'#taches');pg.click('[data-piece="Cuisine"]');pg.wait_for_timeout(200)
        pg.click('[data-ck="cw"]');pg.wait_for_timeout(300)
        w=pg.evaluate("W.filter(x=>x&&x.id==='cw').pop()||null")
        check('même temps : on n’écrit que si la tâche n’a pas changé depuis qu’on l’a lue',w and w.get('_vu')=='2026-12-04T09:00:00+00:00' and w['data'].get('fait') is True,w)
        pg.click('[data-ck="cv"]');pg.wait_for_timeout(500)
        check('même temps : modifiée ailleurs, rien n’est écrasé et on prévient',pg.evaluate("(window.CONFLITS||[]).includes('cv')") and not pg.evaluate("W.some(x=>x&&x.id==='cv')") and 'en même temps' in pg.inner_text('#toast') and pg.get_attribute('[data-ck="cv"]','aria-pressed')=='false',pg.inner_text('#toast'))
        pg.evaluate("window.FAKE_FAIL=true");pg.click('[data-ck="a"]');pg.wait_for_timeout(300)
        check('journal d’erreurs : un enregistrement raté est noté (sans le contenu du chantier)',pg.evaluate("(window.ERR||[]).some(e=>e.ou==='enregistrement'&&/fetch/.test(e.message)&&!('data' in e))"),pg.evaluate("JSON.stringify(window.ERR||[])"))
        check('même temps : aucune erreur',not pg.errs,pg.errs[:1])
    b.close()
ko=[r for r in res if not r[1]]
print(f'\n{len(res)-len(ko)}/{len(res)} tests réussis')
sys.exit(1 if ko else 0)
