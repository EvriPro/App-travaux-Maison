"""Tests de HomeSoon, sur des données d'exemple (jamais la base réelle).
Lancer : python3 tests/run.py   (nécessite playwright + chromium)
La page est servie avec fake.js à la place de Supabase ; W (window.W) enregistre ce qui aurait été écrit."""
import os,re,sys,tempfile,json
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(HERE)
src=open(os.path.join(ROOT,'index.html'),encoding='utf-8').read()
src=re.sub(r'<script src="https://cdn\.jsdelivr\.net/npm/@supabase/supabase-js@2"></script>','<script src="fake.js"></script>',src)
src=re.sub(r'<link[^>]*fonts\.googleapis[^>]*>','',src)
page_path=os.path.join(HERE,'_page.html');open(page_path,'w',encoding='utf-8').write(src)
U='file://'+page_path
NOW="2026-12-05T10:00:00"
res=[]
def check(name,cond,info=''):
    res.append((name,bool(cond),info));print(('  ok  ' if cond else 'FAIL  ')+name+(f'  [{info}]' if info and not cond else ''))
def nw(pg):return pg.evaluate('window.W.length')
def new(b,w=1200,h=1000,scheme='light'):
    pg=b.new_page(viewport={'width':w,'height':h},color_scheme=scheme);pg.clock.install(time=NOW)
    errs=[];pg.on('pageerror',lambda x:errs.append(str(x)));pg.errs=errs;return pg
def go(pg,h):pg.goto(U+h);pg.reload();pg.wait_for_timeout(450)
with sync_playwright() as p:
    b=p.chromium.launch()
    pg=new(b)
    # --- chargement : aucune écriture
    w=0
    for h in ['#accueil','#bord','#taches','#achats','#reglages']:
        go(pg,h);w+=nw(pg)
    check('aucune écriture au chargement des 5 vues',w==0,w)
    # --- accueil
    go(pg,'#accueil');check('accueil : cartes projets',pg.locator('[data-card]').count()>=2)
    pg.click('#addProj');pg.wait_for_timeout(150);check('« + Nouveau projet » ouvre la fenêtre',pg.evaluate("document.getElementById('pDlg').open"));pg.keyboard.press('Escape')
    pg.locator('[data-card]').first.click(position={'x':20,'y':20});pg.wait_for_timeout(300);check('carte projet → Ma semaine',pg.evaluate('location.hash')=='#bord')
    # --- Ma semaine
    go(pg,'#bord')
    check('prochaine étape affichée',pg.inner_text('#wNext .nx h3').strip()!='')
    check('date de fin affichée',re.search(r'\d',pg.inner_text('#wFin .fin')))
    check('« pourquoi cette date »',pg.query_selector('#wFin .why') is not None)
    check('avancement par pièce',pg.locator('#wRooms .pg').count()==3)
    check('achats à prévoir : 2 achats',pg.locator('#wBuy li').count()==2)
    check('à surveiller sans doublon bloquée/livraison','BLOQUÉE' not in pg.inner_text('#surv').upper() and 'LIVRAISON' not in pg.inner_text('#surv').upper())
    check('planning : 2 lignes de personnes',pg.locator('#gantt .gl').count()==2)
    t0=pg.inner_text('#wNext .nx h3').strip()
    pg.click('[data-later]');pg.wait_for_timeout(250)
    check('« pas maintenant » écrit un « à partir du »',nw(pg)==1 and pg.evaluate('W[0].data.debut')=='2026-12-06',pg.evaluate('JSON.stringify(W[0]&&W[0].data.debut)'))
    pg.click('#toastB');pg.wait_for_timeout(250)
    check('annuler remet la tâche',pg.inner_text('#wNext .nx h3').strip()==t0 and not pg.evaluate('W[W.length-1].data.debut'))
    n=nw(pg);pg.click('#wNext [data-ck]');pg.wait_for_timeout(250)
    check('« c’est fait » coche la tâche',nw(pg)==n+1 and pg.evaluate('W[W.length-1].data.fait')==True)
    pg.click('#toastB');pg.wait_for_timeout(250)
    pg.click('#wNext .nxt');pg.wait_for_timeout(200);check('titre de la prochaine étape ouvre la fiche',pg.evaluate("document.getElementById('dlg').open"))
    check('fiche : encadré de situation',pg.is_visible('#fCtx'));pg.keyboard.press('Escape')
    pg.click('#wRooms .pg[data-goroom="Salon"]');pg.wait_for_timeout(300)
    check('carte pièce → pièce ouverte',pg.evaluate('location.hash')=='#taches' and pg.inner_text('.rh h2')=='Salon')
    # --- planning : glisser une barre
    go(pg,'#bord');n=nw(pg);pg.locator('.gwrap').scroll_into_view_if_needed();pg.wait_for_timeout(200)
    bar=pg.locator('#gantt .gb[data-drag]',has_text='Fabriquer').first;bid=bar.get_attribute('data-gt')
    cell=pg.locator('.gc[data-gd="2026-12-10"][data-gk*=Cassandra]').first
    bb=bar.bounding_box();cb=cell.bounding_box()
    pg.mouse.move(bb['x']+10,bb['y']+10);pg.mouse.down();pg.mouse.move(bb['x']+40,bb['y']+30,steps=4);pg.mouse.move(cb['x']+cb['width']/2,cb['y']+10,steps=8);pg.mouse.up();pg.wait_for_timeout(300)
    check('glisser-déposer dans le planning',nw(pg)==n+1 and pg.evaluate('W[W.length-1].data.qui')=='Cassandra',pg.evaluate('JSON.stringify(W[W.length-1])'))
    if pg.is_visible('#toastB'):pg.click('#toastB');pg.wait_for_timeout(200)
    c=pg.locator('#gantt .gc[data-gd="2026-12-09"][data-gk*=Evri]');c.click(position={'x':10,'y':c.bounding_box()['height']-8});pg.wait_for_timeout(200)
    check('case vide → nouvelle tâche préremplie',pg.evaluate("document.getElementById('dlg').open") and pg.input_value('#fDebut')=='2026-12-09');pg.keyboard.press('Escape')
    pg.select_option('#gPer','30');pg.wait_for_timeout(200);check('vue mois',pg.locator('#gantt button.gh').count()>=20)
    pg.select_option('#gPer','7')
    # --- pièces
    go(pg,'#taches');check('cartes des pièces',pg.locator('.pcard[data-piece]').count()==3)
    pg.click('.pcard[data-piece="Cuisine"]');pg.wait_for_timeout(200)
    hs=pg.eval_on_selector_all('#list .rh2 h3','e=>e.map(x=>x.textContent)')
    check('pièce groupée par étape',hs[:1]==['Menuiserie et équipements'],hs)
    check('tâche sous l’achat qu’elle attend',pg.locator('#list .lr.dep').count()==1)
    n=nw(pg);pg.fill('.qadd','Peindre le mur du fond');pg.press('.qadd','Enter');pg.wait_for_timeout(300)
    check('ajout rapide : catégorie devinée',nw(pg)==n+1 and pg.evaluate('W[W.length-1].data.cat')=='Peinture',pg.evaluate('W[W.length-1].data.cat'))
    n=nw(pg);pg.click('#list .ld[data-ld="a"]');pg.fill('.ldin','2-3');pg.press('.ldin','Enter');pg.wait_for_timeout(250)
    check('durée modifiée sur place',nw(pg)==n+1 and pg.evaluate('[W[W.length-1].data.min,W[W.length-1].data.max]')==[2,3])
    pg.click('#list .tt[data-ed="c"]');pg.wait_for_timeout(200)
    check('fiche : « attend » l’achat',('Attend' in pg.inner_text('#fCtx')))
    pg.click('#fCtx .chp.ac');pg.wait_for_timeout(200);check('pastille achat → fiche de l’achat',pg.input_value('#fTitre')=='Acheter la porte')
    pg.click('#fCtx .chp.pc');pg.wait_for_timeout(200);check('pastille pièce ferme la fiche et ouvre la pièce',not pg.evaluate("document.getElementById('dlg').open") and pg.inner_text('.rh h2')=='Cuisine')
    pg.click('#addBtn');pg.wait_for_timeout(150);pg.fill('#fTitre','Poser le parquet')
    check('fiche : catégorie devinée + étape expliquée',pg.input_value('#fCat')=='Sols' and 'Sols' in pg.inner_text('#fEtp'))
    pg.fill('#fMin','3');pg.fill('#fMax','4');n=nw(pg);pg.click('#frm .pri');pg.wait_for_timeout(300)
    check('nouvelle tâche enregistrée dans la pièce',nw(pg)==n+1 and pg.evaluate('W[W.length-1].data.piece')=='Cuisine')
    # --- modèle de pièce
    pg.click('[data-piece=""]');pg.wait_for_timeout(150);pg.click('#addBtn');pg.select_option('#rmTpl','sdb');pg.wait_for_timeout(100)
    n=nw(pg);pg.click('#roomFrm .pri');pg.wait_for_timeout(400)
    check('modèle Salle de bain : 13 lignes en une écriture',nw(pg)==n+1 and len(pg.evaluate('W[W.length-1]'))==13)
    hs=pg.eval_on_selector_all('#list .rh2 h3','e=>e.map(x=>x.textContent)')
    check('modèle : étapes dans l’ordre',hs==['Démolition','Plomberie et électricité','Sols','Carrelage','Menuiserie et équipements','Peinture'],hs)
    # --- budget
    go(pg,'#achats');check('budget : groupé par pièce par défaut',pg.get_attribute('[data-g=piece]','aria-pressed')=='true')
    pg.click('tr[data-prix="Cuisine"]');pg.wait_for_timeout(200)
    check('fenêtre des prix ouverte',pg.evaluate("document.getElementById('prDlg').open"))
    pg.fill('.prr [data-k=pe]','300');n=nw(pg);pg.click('#prFrm .pri');pg.wait_for_timeout(300)
    check('prix enregistrés en lot',nw(pg)==n+1 and pg.evaluate('W[W.length-1][0].data.pe')==300)
    pg.click('#toastB');pg.wait_for_timeout(300);check('annuler les prix','300' not in pg.inner_text('tr[data-prix="Cuisine"]'))
    pg.click('[data-prix="*sans"]');pg.wait_for_timeout(200);check('« sans prix » liste les achats sans prix',pg.locator('#prL .prr').count()>=1);pg.keyboard.press('Escape')
    # --- je rattrape (rythme réel bas sur les données d'exemple)
    go(pg,'#bord')
    if pg.query_selector('[data-rattrape]'):
        pg.click('[data-rattrape]');pg.wait_for_timeout(500)
        check('« je rattrape » propose une journée en Réglages',pg.evaluate('location.hash')=='#reglages' and pg.locator('#dExc tr').count()>=1)
    else:check('« je rattrape » visible quand le rythme est bas',False)
    # --- réglages
    go(pg,'#reglages');check('réglages : 3 blocs',pg.is_visible('#sFrm') and pg.is_visible('#rFrm') and pg.is_visible('#dFrm'))
    pg.fill('[data-rn="0"]','Cuisine ouverte');n=nw(pg);pg.click('#rFrm .pri');pg.wait_for_timeout(200)
    check('renommer une pièce demande confirmation',pg.evaluate("document.getElementById('cDlg').open") and nw(pg)==n)
    pg.click('#cOk');pg.wait_for_timeout(300);check('renommage écrit après confirmation',nw(pg)==n+1)
    pg.fill('[data-ph="0-5"]','8');n=nw(pg);pg.click('#dFrm .pri');pg.wait_for_timeout(300)
    check('heures enregistrées',nw(pg)==n+1)
    check('aucune erreur JavaScript (bureau)',not pg.errs,pg.errs[:2])
    d=new(b,1200,900,'dark')
    for h in ['#accueil','#bord','#taches','#achats','#reglages']:go(d,h)
    check('bureau sombre : aucune erreur',not d.errs,d.errs[:1])
    # --- mobile et mode sombre
    for sch in ['light','dark']:
        m=new(b,390,844,sch)
        for h in ['#accueil','#bord','#taches','#achats','#reglages']:go(m,h)
        m.goto(U+'#bord');m.wait_for_timeout(400)
        ov=m.evaluate('document.documentElement.scrollWidth>innerWidth+1')
        check(f'mobile {sch} : pas de débordement horizontal, pas d’erreur',not ov and not m.errs,(ov,m.errs[:1]))
    b.close()
os.remove(page_path)
ko=[r for r in res if not r[1]]
print(f'\n{len(res)-len(ko)}/{len(res)} tests réussis')
sys.exit(1 if ko else 0)
