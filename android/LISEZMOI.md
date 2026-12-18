# HomeSoon sur le Play Store (Android)

L'app Android est une « TWA » : une petite app qui ouvre HomeSoon en plein écran, sans barre d'adresse.
Le code reste celui du site : chaque mise en prod du site met aussi l'app à jour, sans renvoyer l'app sur le Play Store.

Ce dossier ne contient que `twa-manifest.json` (la configuration) et ce guide. Le projet Android que Bubblewrap
génère ici, et surtout la clé `android.keystore`, restent sur ton ordinateur (voir `.gitignore`).
**Garde la clé et son mot de passe en lieu sûr** (gestionnaire de mots de passe + une copie hors de l'ordinateur) :
sans eux, tu ne pourras plus publier de mise à jour.

## 1. L'adresse : evripro.github.io (décidé le 8 déc. 2026)

HomeSoon reste à `https://evripro.github.io/App-travaux-Maison/`. Rien ne change pour les utilisateurs actuels
(même adresse : pas de reconnexion, les notifications continuent).

Google vérifie que l'app et le site appartiennent à la même personne grâce au fichier
`https://evripro.github.io/.well-known/assetlinks.json`, **à la racine du domaine**. Ce fichier ne peut donc pas être
dans ce dépôt (servi sous `/App-travaux-Maison/`) : il est dans le dépôt **EvriPro.github.io** (public), le site
GitHub Pages « utilisateur » servi à la racine. Ce dépôt ne contient que `.well-known/assetlinks.json`, `.nojekyll`
et une page d'accueil qui renvoie vers le site vitrine. `/homesoon/` et `/App-travaux-Maison/` restent servis par
leurs propres dépôts.

## 2. Générer l'app (sur ton ordinateur)

Il faut Node.js. Bubblewrap installe lui-même Java et les outils Android la première fois.

```bash
npm i -g @bubblewrap/cli
cd android                                   # twa-manifest.json est déjà prêt (python3 tools/android.py le regénère)
bubblewrap update --skipVersionUpgrade       # génère le projet Android à partir de twa-manifest.json
bubblewrap build                             # crée la clé android.keystore la 1re fois, puis app-release-bundle.aab
bubblewrap fingerprint generateAssetLinks    # affiche l'empreinte SHA-256 de ta clé
```

L'identifiant de l'app est `io.github.evripro.homesoon`. Il **ne pourra plus changer** une fois l'app envoyée sur le Play Store.

## 3. Prouver que le site et l'app vont ensemble

Dans la Play Console, après le premier envoi : Test et publication › Configuration › **Intégrité de l'app** › Signature de l'app.
Copie les deux empreintes SHA-256 (clé de signature de l'app = celle de Google, clé d'importation = la tienne), puis :

```bash
python3 tools/android.py --empreinte <empreinte Google> --empreinte <empreinte de ta clé>
```

Ça écrit `android/assetlinks.json`. Copie-le dans le dépôt EvriPro.github.io sous `.well-known/assetlinks.json`.
Vérifie ensuite : <https://developers.google.com/digital-asset-links/tools/generator>. Tant que ce fichier n'est pas en ligne,
l'app affiche une barre d'adresse en haut : c'est le signe que la vérification n'est pas encore faite.

Si un jour HomeSoon passe sur un domaine à toi : `python3 tools/android.py --domaine app.homesoon.be --chemin /`
(le site doit alors publier `/.well-known/` : c'est à ça que sert `.nojekyll`), mais l'identifiant de l'app reste le même.

## 4. Chaque nouvelle version de l'app Android

Rarement nécessaire (seulement si l'icône, le nom ou les couleurs changent) :
`python3 tools/android.py --empreinte … --empreinte … --version 2`, puis `bubblewrap update` et `bubblewrap build`.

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
