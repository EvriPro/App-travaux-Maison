"""Tests de tools/android.py (configuration de l'app Android et assetlinks.json).
Lancer : python3 tests/test_android.py"""
import json, os, subprocess, sys, tempfile, unittest
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, 'tools')); import android  # noqa: E402
FP = ':'.join(['AB'] * 32); FP2 = ':'.join(['0c'] * 32)


def lance(*args):
    d = tempfile.mkdtemp()
    r = subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'android.py'), '--dossier', d, *args], capture_output=True, text=True)
    return r, d


class Android(unittest.TestCase):
    def test_paquet_par_defaut(self):
        self.assertEqual(android.paquet_par_defaut('app.homesoon.be'), 'be.homesoon.app')
        self.assertEqual(android.paquet_par_defaut('homesoon.be'), 'be.homesoon')
        self.assertEqual(android.paquet_par_defaut('mon-site.fr'), 'fr.mon_site')
        self.assertEqual(android.paquet_par_defaut('evripro.github.io'), 'io.github.evripro.homesoon')

    def test_github_io_par_defaut(self):
        r, d = lance()
        self.assertEqual(r.returncode, 0, r.stderr)
        m = json.load(open(os.path.join(d, 'android', 'twa-manifest.json')))
        self.assertEqual((m['packageId'], m['host'], m['startUrl']), ('io.github.evripro.homesoon', 'evripro.github.io', '/App-travaux-Maison/'))
        self.assertEqual(m['fullScopeUrl'], 'https://evripro.github.io/App-travaux-Maison/')
        self.assertEqual(m['iconUrl'], 'https://evripro.github.io/App-travaux-Maison/icons/icon-512.png')
        self.assertEqual(m['webManifestUrl'], 'https://evripro.github.io/App-travaux-Maison/manifest.webmanifest')

    def test_fichier_suivi_a_jour(self):
        r, d = lance()
        self.assertEqual(open(os.path.join(d, 'android', 'twa-manifest.json')).read(),
                         open(os.path.join(ROOT, 'android', 'twa-manifest.json')).read(),
                         'android/twa-manifest.json pas à jour : relancer python3 tools/android.py')

    def test_twa_manifest(self):
        r, d = lance('--domaine', 'https://App.HomeSoon.be/', '--chemin', '/', '--version', '3')
        self.assertEqual(r.returncode, 0, r.stderr)
        m = json.load(open(os.path.join(d, 'android', 'twa-manifest.json')))
        self.assertEqual((m['packageId'], m['host'], m['startUrl']), ('be.homesoon.app', 'app.homesoon.be', '/'))
        self.assertEqual((m['appVersionCode'], m['appVersion']), (3, '1.2'))
        self.assertTrue(m['enableNotifications'])
        for k in ['iconUrl', 'maskableIconUrl', 'monochromeIconUrl']:
            self.assertTrue(m[k].startswith('https://app.homesoon.be/icons/'), m[k])
            self.assertTrue(os.path.exists(os.path.join(ROOT, m[k].split('.be/')[1])), m[k])
        self.assertFalse(os.path.exists(os.path.join(d, 'android', 'assetlinks.json')))

    def test_assetlinks(self):
        r, d = lance('--domaine', 'app.homesoon.be', '--paquet', 'be.homesoon.twa', '--empreinte', FP, '--empreinte', FP2)
        self.assertEqual(r.returncode, 0, r.stderr)
        a = json.load(open(os.path.join(d, 'android', 'assetlinks.json')))
        self.assertEqual(a[0]['relation'], ['delegate_permission/common.handle_all_urls'])
        self.assertEqual(a[0]['target'], {'namespace': 'android_app', 'package_name': 'be.homesoon.twa', 'sha256_cert_fingerprints': [FP, FP2.upper()]})

    def test_refus(self):
        for args in (['--chemin', '/a b/'], ['--domaine', 'app.homesoon.be', '--empreinte', 'AB:CD'],
                     ['--domaine', 'pas un domaine'], ['--domaine', 'app.homesoon.be', '--paquet', 'Be.Home-Soon'],
                     ['--domaine', 'app.homesoon.be', '--version', '0']):
            r, d = lance(*args)
            self.assertEqual(r.returncode, 2, args)
            self.assertFalse(os.path.exists(os.path.join(d, 'android')), args)


if __name__ == '__main__':
    unittest.main()
