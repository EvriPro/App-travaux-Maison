# HomeSoon sur le Play Store (Android)

L'app Android est une « TWA » : une petite app qui ouvre HomeSoon en plein écran, sans barre d'adresse.
Le code reste celui du site : chaque mise en prod du site met aussi l'app à jour, sans renvoyer l'app sur le Play Store.

Ce dossier ne contient que `twa-manifest.json` (la configuration) et ce guide. Le projet Android que Bubblewrap
génère ici, et surtout la clé `android.keystore`, restent sur ton ordinateur (voir `.gitignore`).
**Garde la clé et son mot de passe en lieu sûr** (gestionnaire de mots de passe + une copie hors de l'ordinateur) :
sans eux, tu ne pourras plus publier de mise à jour.

## 1. Un domaine à toi (une seule fois)

Google vérifie que l'app et le site appartiennent à la même personne grâce au fichier
`https://<domaine>/.well-known/assetlinks.json`. Une adresse `evripro.github.io/App-travaux-Maison/` ne le permet pas.

1. Achète un domaine (ex. `homesoon.be`, une dizaine d'euros par an chez un registraire belge).
2. Chez le registraire, ajoute un enregistrement **CNAME** `app` → `evripro.github.io`.
3. Sur GitHub : dépôt App-travaux-Maison › Settings › Pages › **Custom domain** : `app.homesoon.be`, puis coche **Enforce HTTPS**
   (quelques minutes à quelques heures). L'ancienne adresse github.io redirige alors toute seule vers la nouvelle.
4. Supabase (prod) › Authentication › URL Configuration : **Site URL** = `https://app.homesoon.be/`
   et ajoute `https://app.homesoon.be/**` dans **Redirect URLs** (sinon les liens de connexion par e-mail renvoient à l'ancienne adresse).

À savoir : changer d'adresse, c'est comme changer de site pour le navigateur. Chacun devra se reconnecter une fois
et réactiver les notifications du matin sur son téléphone.

## 2. Générer l'app (sur ton ordinateur)

Il faut Node.js. Bubblewrap installe lui-même Java et les outils Android la première fois.

```bash
npm i -g @bubblewrap/cli
python3 tools/android.py --domaine app.homesoon.be      # écrit android/twa-manifest.json
cd android
bubblewrap update --skipVersionUpgrade                   # génère le projet Android à partir de twa-manifest.json
bubblewrap build                                         # crée la clé android.keystore la 1re fois, puis app-release-bundle.aab
bubblewrap fingerprint generateAssetLinks                # affiche l'empreinte SHA-256 de ta clé
```

L'identifiant de l'app (`be.homesoon.app` par défaut, déduit du domaine) **ne pourra plus changer** une fois l'app publiée.
Pour en choisir un autre : `--paquet be.homesoon.monapp`.

## 3. Prouver que le site et l'app vont ensemble

Dans la Play Console, après le premier envoi : Test et publication › Configuration › **Intégrité de l'app** › Signature de l'app.
Copie les deux empreintes SHA-256 (clé de signature de l'app = celle de Google, clé d'importation = la tienne), puis :

```bash
python3 tools/android.py --domaine app.homesoon.be --empreinte <empreinte Google> --empreinte <empreinte de ta clé>
```

Ça écrit `.well-known/assetlinks.json`. Il part en prod avec le reste du site (fusion dans `main`).
Vérifie ensuite : <https://developers.google.com/digital-asset-links/tools/generator>. Tant que ce fichier n'est pas en ligne,
l'app affiche une barre d'adresse en haut : c'est le signe que la vérification n'est pas encore faite.

## 4. Chaque nouvelle version de l'app Android

Rarement nécessaire (seulement si l'icône, le nom ou les couleurs changent) :
`python3 tools/android.py --domaine app.homesoon.be --empreinte … --version 2`, puis `bubblewrap update` et `bubblewrap build`.

## 5. Ce que Google demande, et où c'est

| Exigence | Où |
| --- | --- |
| Politique de confidentialité | https://evripro.github.io/homesoon/legal.html#confidentialite |
| Supprimer son compte **dans l'app** | Mon compte › Supprimer mon compte (efface aussi les photos si on est seul dans son foyer) |
| Supprimer son compte **depuis le web** (lien demandé dans « Sécurité des données ») | https://evripro.github.io/homesoon/legal.html#suppression |
| Signaler une réponse de l'IA (règle sur les contenus générés par IA) | Sous chaque réponse de SoonAi : « Signaler cette réponse » |
| Accès pour les testeurs de Google | Play Console › Contenu de l'app › Accès à l'app : donner un compte de démonstration (e-mail + mot de passe) |
| 12 testeurs pendant 14 jours | Play Console › Tests › Test fermé, avant de pouvoir demander la publication |

Relire les réponses signalées (Supabase › SQL Editor) :

```sql
select foyer_id, id, data->>'le' as le, data->>'question' as question, data->>'reponse' as reponse
from public.docs where collection = 'signalements' order by data->>'le' desc;
```
