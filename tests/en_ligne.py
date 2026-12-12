"""Vérifie ce que les gens voient vraiment, en ligne (lancé chaque nuit par .github/workflows/nuit.yml).
Lit seulement : aucune connexion à un compte, aucune écriture.
  - HomeSoon (prod et version d'essai test/) s'ouvre sans erreur, l'écran de connexion s'affiche,
    tous les fichiers qu'il charge répondent ;
  - la version en ligne est bien celle de main (la dernière mise en ligne est passée) ;
  - manifeste, icônes, service worker et fichiers Android répondent ;
  - le site vitrine (FR, EN, NL), ses pages, ses images et ses guides PDF répondent, ses liens internes aussi.
Lancer : python3 tests/en_ligne.py   (nécessite playwright + chromium et un accès à Internet)"""
import os, sys, json, urllib.request, urllib.parse
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.environ.get('HOMESOON_APP', 'https://evripro.github.io/App-travaux-Maison/')
SITE = os.environ.get('HOMESOON_SITE', 'https://evripro.github.io/homesoon/')
res = []


def check(name, cond, info=''):
    res.append((name, bool(cond)))
    print(('  ok  ' if cond else 'FAIL  ') + name + (f'  [{info}]' if info and not cond else ''))


def statut(url):
    try:
        r = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'homesoon-tests-de-nuit'}), timeout=30)
        return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, b''
    except Exception as e:  # réseau
        return str(e)[:80], b''


def page(b, url, nom):
    """Ouvre une page, renvoie (page, erreurs JavaScript, fichiers en échec)."""
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    errs, rates = [], []
    pg.on('pageerror', lambda x: errs.append(str(x)[:120]))
    hote = urllib.parse.urlparse(url).netloc
    pg.on('response', lambda r: rates.append(f'{r.status} {r.url}') if r.status >= 400 and urllib.parse.urlparse(r.url).netloc == hote else None)
    pg.on('requestfailed', lambda r: rates.append(f'échec {r.url}') if urllib.parse.urlparse(r.url).netloc == hote else None)
    pg.goto(url, wait_until='networkidle', timeout=60000)
    pg.wait_for_timeout(1500)
    return pg, errs, rates


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('PW_CHROME') or None)
    # --- HomeSoon en ligne
    for url, nom in [(APP, 'HomeSoon'), (APP + 'test/', 'HomeSoon (version d’essai)')]:
        pg, errs, rates = page(b, url, nom)
        check(f'{nom} : s’ouvre sans erreur', not errs, errs[:2])
        check(f'{nom} : tous ses fichiers répondent', not rates, rates[:3])
        check(f'{nom} : écran de connexion affiché', pg.is_visible('#login'), pg.inner_text('body')[:120])
        pg.close()
    s, en_ligne = statut(APP)
    local = open(os.path.join(ROOT, 'index.html'), 'rb').read()
    check('la version en ligne est celle de main (dernière mise en ligne passée)', s == 200 and en_ligne == local,
          'différente : GitHub Pages n’a pas publié la dernière version' if s == 200 else s)
    mf = json.load(open(os.path.join(ROOT, 'manifest.webmanifest'), encoding='utf-8'))
    fichiers = ['manifest.webmanifest', 'sw.js'] + [i['src'] for i in mf.get('icons', [])]
    if os.path.exists(os.path.join(ROOT, '.well-known', 'assetlinks.json')):  # seulement une fois l'app Android configurée
        fichiers.append('.well-known/assetlinks.json')
    ko = [f'{f} ({c})' for f in fichiers for c in [statut(APP + f.lstrip('./'))[0]] if c != 200]
    check('manifeste, icônes, service worker : en ligne', not ko, ko[:3])
    # --- site vitrine
    vus, ko_liens = set(), []
    for chemin in ['', 'legal.html', 'en/', 'en/legal.html', 'nl/', 'nl/legal.html']:
        url = SITE + chemin
        pg, errs, rates = page(b, url, chemin)
        check(f'site {chemin or "accueil"} : s’ouvre sans erreur, images et polices chargées', not errs and not rates, (errs + rates)[:3])
        for h in pg.eval_on_selector_all('a[href]', 'e=>e.map(a=>a.href)'):
            h = h.split('#')[0]
            if h.startswith(SITE) and h not in vus:  # liens internes seulement : les sites des autres ne nous regardent pas
                vus.add(h)
                c = statut(h)[0]
                if c != 200:
                    ko_liens.append(f'{c} {h} (depuis {chemin or "accueil"})')
        pg.close()
    check(f'site : tous les liens internes répondent ({len(vus)} vérifiés)', not ko_liens, ko_liens[:3])
    for pdf in ['HomeSoon-guide-utilisation.pdf', 'HomeSoon-user-guide.pdf', 'HomeSoon-handleiding.pdf']:
        s, corps = statut(SITE + pdf)
        check(f'guide {pdf} : en ligne', s == 200 and corps[:4] == b'%PDF', s)
    b.close()
ko = [r for r in res if not r[1]]
print(f'\n{len(res) - len(ko)}/{len(res)} vérifications en ligne réussies')
sys.exit(1 if ko else 0)
