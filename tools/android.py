"""Prépare l'app Android de HomeSoon (Play Store), qui affiche le site en plein écran (TWA, Bubblewrap).

Écrit :
  android/twa-manifest.json   la configuration lue par Bubblewrap (bubblewrap update / build)
  android/assetlinks.json      la preuve que l'app Android et le site appartiennent à la même personne
                               (seulement si au moins une empreinte est donnée). Google la lit à
                               https://<domaine>/.well-known/assetlinks.json : pour homesoon-app.github.io,
                               ce fichier va dans le dépôt du site (homesoon-app.github.io, à la racine du domaine).

Exemples :
  python3 tools/android.py                                  (homesoon-app.github.io/app/, la config actuelle)
  python3 tools/android.py --domaine app.homesoon.be --chemin /
  python3 tools/android.py --domaine app.homesoon.be --empreinte AA:BB:...  --empreinte CC:DD:...
  python3 tools/android.py --domaine app.homesoon.be --version 2

--domaine    le nom de domaine où HomeSoon est servi (défaut : homesoon-app.github.io).
--chemin     le dossier de HomeSoon sur ce domaine (défaut : /app/, sensible à la casse).
--paquet     l'identifiant de l'app sur le Play Store (défaut : io.github.evripro.homesoon pour github.io,
             sinon le domaine à l'envers : app.homesoon.be → be.homesoon.app). NE PLUS LE CHANGER une fois l'app publiée.
--empreinte  empreinte SHA-256 d'une clé de signature (répéter l'option pour en mettre plusieurs) :
             celle de la clé d'importation (bubblewrap fingerprint / keytool) ET celle de la clé
             de signature de Google Play (Play Console › Test et publication › Intégrité de l'app).
--version    numéro de version (entier, +1 à chaque envoi sur le Play Store).
"""
import argparse, json, os, re, sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FP = re.compile(r'^([0-9A-F]{2}:){31}[0-9A-F]{2}$')


PAQUET = 'io.github.evripro.homesoon'  # choisi avant le changement d'adresse du 30 déc. 2026 ; l'app 1.0 est signée avec


def paquet_par_defaut(domaine):
    if domaine.endswith('.github.io'):
        return PAQUET
    parts = [re.sub(r'[^a-z0-9_]', '_', p) for p in domaine.lower().split('.') if p]
    parts = [('_' + p if p[0].isdigit() else p) for p in reversed(parts)]
    return '.'.join(parts) if len(parts) > 1 else 'be.homesoon.app'


def verifier(domaine, chemin, paquet, empreintes, version):
    err = []
    if not re.fullmatch(r'(?=.{4,253}$)([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}', domaine):
        err.append(f'domaine invalide : {domaine!r} (ex. app.homesoon.be, sans https:// ni chemin)')
    if not re.fullmatch(r'/([A-Za-z0-9._-]+/)*', chemin):
        err.append(f'chemin invalide : {chemin!r} (ex. /app/ ou /)')
    if not re.fullmatch(r'[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+', paquet):
        err.append(f'identifiant de paquet invalide : {paquet!r} (ex. be.homesoon.app)')
    for e in empreintes:
        if not FP.match(e):
            err.append(f'empreinte invalide : {e!r} (32 paires hexadécimales séparées par « : »)')
    if version < 1:
        err.append('la version doit être un entier ≥ 1')
    return err


def twa_manifest(domaine, chemin, paquet, empreintes, version):
    web = json.load(open(os.path.join(R, 'manifest.webmanifest'), encoding='utf-8'))
    base = f'https://{domaine}{chemin}'
    icone = lambda purpose: next(base + i['src'] for i in web['icons'] if i.get('purpose', 'any') == purpose and i['sizes'] == '512x512')
    return {
        'packageId': paquet,
        'host': domaine,
        'name': web['name'],
        'launcherName': web['short_name'],
        'display': 'standalone',
        'themeColor': web['theme_color'],
        'themeColorDark': web['theme_color'],
        'navigationColor': '#ffffff',
        'navigationColorDark': '#121212',
        'navigationDividerColor': '#e2e2e2',
        'navigationDividerColorDark': '#333333',
        'backgroundColor': web['background_color'],
        'enableNotifications': True,  # les notifications du matin s'affichent comme celles d'une app
        'startUrl': chemin,
        'iconUrl': icone('any'),
        'maskableIconUrl': icone('maskable'),
        'monochromeIconUrl': icone('monochrome'),
        'splashScreenFadeOutDuration': 300,
        'signingKey': {'path': './android.keystore', 'alias': 'android'},
        'appVersionCode': version,
        'appVersion': f'1.{version - 1}',  # nom de version affiché sur le Play Store
        'shortcuts': [],
        'generatorApp': 'bubblewrap-cli',
        'webManifestUrl': base + 'manifest.webmanifest',
        'fallbackType': 'customtabs',
        'features': {},
        'alphaDependencies': {'enabled': False},
        'enableSiteSettingsShortcut': True,
        'isChromeOSOnly': False,
        'isMetaQuest': False,
        'fullScopeUrl': base,
        'minSdkVersion': 24,
        'orientation': 'default',
        'fingerprints': [{'name': f'cle{i + 1}', 'value': e} for i, e in enumerate(empreintes)],
        'additionalTrustedOrigins': [],
        'retainedBundles': [],
    }


def assetlinks(paquet, empreintes):
    return [{
        'relation': ['delegate_permission/common.handle_all_urls'],
        'target': {'namespace': 'android_app', 'package_name': paquet, 'sha256_cert_fingerprints': empreintes},
    }]


def main(argv=None):
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('--domaine', default='homesoon-app.github.io')
    a.add_argument('--chemin', default='/app/')
    a.add_argument('--paquet')
    a.add_argument('--empreinte', action='append', default=[])
    a.add_argument('--version', type=int, default=1)
    a.add_argument('--dossier', default=R, help=argparse.SUPPRESS)  # pour les tests
    o = a.parse_args(argv)
    domaine = o.domaine.strip().lower().removeprefix('https://').rstrip('/')
    paquet = o.paquet or paquet_par_defaut(domaine)
    empreintes = [e.strip().upper() for e in o.empreinte]
    chemin = '/' + o.chemin.strip().strip('/') + '/' if o.chemin.strip('/ ') else '/'
    err = verifier(domaine, chemin, paquet, empreintes, o.version)
    if err:
        print('\n'.join('Erreur : ' + e for e in err), file=sys.stderr)
        return 2
    os.makedirs(os.path.join(o.dossier, 'android'), exist_ok=True)
    with open(os.path.join(o.dossier, 'android', 'twa-manifest.json'), 'w', encoding='utf-8') as f:
        json.dump(twa_manifest(domaine, chemin, paquet, empreintes, o.version), f, ensure_ascii=False, indent=2)
        f.write('\n')
    print(f'android/twa-manifest.json écrit ({paquet}, https://{domaine}{chemin}, version {o.version})')
    if empreintes:
        with open(os.path.join(o.dossier, 'android', 'assetlinks.json'), 'w', encoding='utf-8') as f:
            json.dump(assetlinks(paquet, empreintes), f, indent=2)
            f.write('\n')
        print(f'android/assetlinks.json écrit ({len(empreintes)} empreinte(s)) : à publier à https://{domaine}/.well-known/assetlinks.json')
    else:
        print('Pas d’empreinte : assetlinks.json n’est pas écrit (relance avec --empreinte quand tu as ta clé).')
    return 0


if __name__ == '__main__':
    sys.exit(main())
