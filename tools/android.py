"""Prépare l'app Android de HomeSoon (Play Store), qui affiche le site en plein écran (TWA, Bubblewrap).

Écrit :
  android/twa-manifest.json   la configuration lue par Bubblewrap (bubblewrap update / build)
  .well-known/assetlinks.json  la preuve que l'app Android et le site appartiennent à la même personne
                               (seulement si au moins une empreinte est donnée)

Exemples :
  python3 tools/android.py --domaine app.homesoon.be
  python3 tools/android.py --domaine app.homesoon.be --empreinte AA:BB:...  --empreinte CC:DD:...
  python3 tools/android.py --domaine app.homesoon.be --version 2

--domaine    le nom de domaine où HomeSoon est servi à la racine (pas github.io : il faut pouvoir
             publier /.well-known/assetlinks.json à la racine du domaine).
--paquet     l'identifiant de l'app sur le Play Store. Par défaut, le domaine à l'envers
             (app.homesoon.be → be.homesoon.app). NE PLUS LE CHANGER une fois l'app publiée.
--empreinte  empreinte SHA-256 d'une clé de signature (répéter l'option pour en mettre plusieurs) :
             celle de la clé d'importation (bubblewrap fingerprint / keytool) ET celle de la clé
             de signature de Google Play (Play Console › Test et publication › Intégrité de l'app).
--version    numéro de version (entier, +1 à chaque envoi sur le Play Store).
"""
import argparse, json, os, re, sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FP = re.compile(r'^([0-9A-F]{2}:){31}[0-9A-F]{2}$')


def paquet_par_defaut(domaine):
    parts = [re.sub(r'[^a-z0-9_]', '_', p) for p in domaine.lower().split('.') if p]
    parts = [('_' + p if p[0].isdigit() else p) for p in reversed(parts)]
    return '.'.join(parts) if len(parts) > 1 else 'be.homesoon.app'


def verifier(domaine, paquet, empreintes, version):
    err = []
    if not re.fullmatch(r'(?=.{4,253}$)([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}', domaine):
        err.append(f'domaine invalide : {domaine!r} (ex. app.homesoon.be, sans https:// ni chemin)')
    if domaine.endswith('github.io'):
        err.append('github.io ne permet pas de publier /.well-known/assetlinks.json : il faut un domaine à toi')
    if not re.fullmatch(r'[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+', paquet):
        err.append(f'identifiant de paquet invalide : {paquet!r} (ex. be.homesoon.app)')
    for e in empreintes:
        if not FP.match(e):
            err.append(f'empreinte invalide : {e!r} (32 paires hexadécimales séparées par « : »)')
    if version < 1:
        err.append('la version doit être un entier ≥ 1')
    return err


def twa_manifest(domaine, paquet, empreintes, version):
    web = json.load(open(os.path.join(R, 'manifest.webmanifest'), encoding='utf-8'))
    base = f'https://{domaine}/'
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
        'startUrl': '/',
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
    a.add_argument('--domaine', required=True)
    a.add_argument('--paquet')
    a.add_argument('--empreinte', action='append', default=[])
    a.add_argument('--version', type=int, default=1)
    a.add_argument('--dossier', default=R, help=argparse.SUPPRESS)  # pour les tests
    o = a.parse_args(argv)
    domaine = o.domaine.strip().lower().removeprefix('https://').rstrip('/')
    paquet = o.paquet or paquet_par_defaut(domaine)
    empreintes = [e.strip().upper() for e in o.empreinte]
    err = verifier(domaine, paquet, empreintes, o.version)
    if err:
        print('\n'.join('Erreur : ' + e for e in err), file=sys.stderr)
        return 2
    os.makedirs(os.path.join(o.dossier, 'android'), exist_ok=True)
    with open(os.path.join(o.dossier, 'android', 'twa-manifest.json'), 'w', encoding='utf-8') as f:
        json.dump(twa_manifest(domaine, paquet, empreintes, o.version), f, ensure_ascii=False, indent=2)
        f.write('\n')
    print(f'android/twa-manifest.json écrit ({paquet}, https://{domaine}/, version {o.version})')
    if empreintes:
        os.makedirs(os.path.join(o.dossier, '.well-known'), exist_ok=True)
        with open(os.path.join(o.dossier, '.well-known', 'assetlinks.json'), 'w', encoding='utf-8') as f:
            json.dump(assetlinks(paquet, empreintes), f, indent=2)
            f.write('\n')
        print(f'.well-known/assetlinks.json écrit ({len(empreintes)} empreinte(s))')
    else:
        print('Pas d’empreinte : .well-known/assetlinks.json n’est pas écrit (relance avec --empreinte quand tu as ta clé).')
    return 0


if __name__ == '__main__':
    sys.exit(main())
