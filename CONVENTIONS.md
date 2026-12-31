# HomeSoon — conventions d'interface

## Pour qui, pour quoi

Des personnes **perdues** dans leur chantier de construction ou de rénovation. L'app organise à leur place et répond à quatre questions :
1. Qu'est-ce qu'on fait cette semaine, et qui fait quoi ? → **Ma semaine**
2. On en est où, pièce par pièce ? → **Pièces** (tâches et achats ensemble)
3. Combien ça coûte ? → **Budget**
4. Quand aura-t-on fini ? → la date de fin, qui **se recale toute seule** quand on prend du retard, sans culpabiliser.
5. Qu'y a-t-il dans ma maison, et quand l'entretenir ? → **Ma maison** (le carnet de la maison, au niveau de la maison, pas d'un chantier)

Toute nouvelle idée doit répondre mieux à l'une de ces questions ; sinon, on ne la fait pas.

Pour que les menus restent cohérents, toute l'interface suit la même hiérarchie et les mêmes mots.

À l'écran (et dans les réponses de l'assistant), on dit toujours **HomeSoon**, jamais « l'app » ni « l'application ».

La mascotte et l'assistant s'appellent **SoonAi** (petit robot blanc tout rond, casque jaune, visage vert sur écran ; volontairement ni masculin ni féminin depuis le 30 déc. 2026 : pas de vêtements, de cheveux ni de carrure). Il parle à la première personne, tutoie, encourage. Sur l'accueil du chantier (onglet SoonAi), il est en entier (`mascotAssis`) : assis sur sa caisse à outils bleue, bande orange sur le corps, la liste du jour sur les genoux ; ses bras suivent la situation (coucou, réfléchit, tend sa liste, bravo, aïe). Partout ailleurs (bulle en bas à droite, explications), la tête seule (`mascot`). Les comptes créés avant le 31 déc. 2026 voient une seule fois l’ancien SoonAi se transformer (`assets/js/mue.js`, à revoir avec `#mue`).

Les personnes qui travaillent sur les chantiers (avec leurs heures) s'appellent les **Homies** : « Tes Homies », « + Un Homie ». « Personne » au sens de « nobody » reste tel quel (« personne n'est désigné »).

**Piliers** : le *cadre* (chantiers, pièces, Homies et leurs heures, étapes) et le *contenu* (tâches, achats, lien tâche → fournitures). Tout le reste (planning, dates, budget probable…) est calculé, jamais stocké à part.

## Hiérarchie des objets (du général au particulier)

1. **Chantier** — ex. « Maison »
2. **Pièce** — ex. « Cuisine »
3. **Tâche** — ce qu'il faut faire
4. Attributs d'une tâche, toujours dans cet ordre :
   **Personne** · **Catégorie** · **Durée** · **Date** · (Achat & budget · Note)

Les **achats** sont des tâches particulières (catégorie « Achat »), rattachées à une pièce.

## Où cet ordre s'applique

| Endroit | Ordre |
|---|---|
| Fil d'Ariane | Mes chantiers / Chantier |
| Onglets du projet | SoonAi · Ma semaine · Pièces · Budget · Réglages |
| Réglages | 1. Le chantier · 2. Les pièces · 3. Les Homies et leurs heures · notifications · SoonAi |
| Fiche d'une tâche | Tâche · Pièce · Personne · Durée, puis « Plus de détails » (Catégorie, Date imposée, À commencer à partir du, Achat attendu, Temps passé, Achat & budget, Note) |
| Liste des tâches | groupée par Pièce ; colonnes Tâche · Personne · Durée · Date |
| Recherche (suggestions, étiquettes) | Pièce · Tâche · Personne · Catégorie |
| Menu ▾ | Filtres · Regrouper par (Pièce · Personne · Catégorie) · Favoris |
| Barre de sélection | Déplacer vers une pièce · Attribuer à une personne · Marquer faites · Supprimer |
| Export CSV | Chantier · Pièce · Tâche · Personne · Catégorie · Durées · … |

Exception assumée : le **planning** est regroupé par **Personne** par défaut, parce qu'il répond à « qui fait quoi, quand ».

## Vocabulaire

- **Personne** (jamais « Qui », « Assigné », « Responsable ») ; les personnes du foyer sont les **Homies**
- **Chantier** (jamais « Projet » à l’écran), **Pièce**, **Tâche**, **Catégorie**, **Durée**, **Le jour où ça doit être fait** (jour fixé), **Pas avant le**, **N’importe qui**, **Un artisan**
- **Réglages** (jamais « Paramètres », « Configuration »)
- **Étape** à l'écran (jamais « catégorie »), **pour** dans le lien achat → tâche (jamais « débloque »)
- Bouton principal d'une page : « + Nouvelle tâche » / « + Nouvel achat » / « + Nouveau chantier »

## Couleurs

- Charte du 29 déc. 2026, « bleu nuit et jaune chantier » (maquettes : ergonomie/charte-v3/ dans les fichiers du projet) ; elle remplace la terre cuite du 12 déc.
- Police : Nunito partout (`--ft` titres, épais 800 ; `--fb` texte), fichier dans assets/fonts (aucune police chargée depuis Google)
- Bleu (`--yel`, le nom vient d'une ancienne charte) : bouton principal et élément actif uniquement ; le chantier choisi et l'onglet actif sont en bleu, jamais en noir
- Bandeau du haut bleu nuit (`--top`), texte blanc, logo jaune (`--logo`)
- Barres d'avancement en jaune chantier (`--jaune`), jamais du jaune pour un texte sur fond clair ; liens et repères secondaires en bleu (`--acc2`) ; le vert reste pour « fait »
- Fond gris très clair un peu froid, traits gris bleuté, texte bleu-noir ; pas de crème ni de terre cuite
- Arrondis : cartes 16 px avec un bord fin et une ombre très légère (`--sh`, `--sh2`), boutons et champs 12 px (10 px pour les petits), pastilles rondes
- Étiquettes en minuscules dans une petite pastille teintée (`--tint`), jamais en MAJUSCULES
- Rouge : en retard / bloqué · Ambre : en attente, à vérifier · Vert : fait
- Une couleur par personne (bleu, violet, sarcelle, orange, framboise, olive, brun, indigo), dans l'ordre des Réglages

## Repères visuels des concepts

Chaque concept a une seule pastille, la même sur tous les écrans, et un clic mène toujours à ce qu'elle désigne.

| Concept | Pastille | Clic |
| --- | --- | --- |
| Pièce | icône maison, fond gris | ouvre la pièce |
| Achat | icône chariot, contour ambre en pointillés (vert une fois reçu) | ouvre la fiche de l'achat |
| Personne | rond de sa couleur avec ses initiales | ouvre ses heures dans Réglages |
| Tâche | pastille carrée | ouvre la fiche de la tâche |

**Un achat est un ticket** (28 déc. 2026, `TICKET_ON` dans base.js, vrai partout ; `false` ramène l'ancien aspect) : talon avec son icône, pointillés et encoches (`.tkt`, `tkCl(a)`, `tkTal(a)`). La forme dit « achat » et ne change jamais ; la couleur dit où il en est : ambre à acheter, bleu commandé, vert reçu. Partout où un achat est une ligne ou une carte (Ma semaine, Pièces, Budget). Une tâche ou un artisan n'a jamais cette forme.

Liens entre concepts :
- un cadenas (fermé, ouvert) marque le lien « achat → tâche » : « Commander … pour pouvoir … » ;
- dans une pièce, sous chaque tâche : une ligne par achat (« À acheter : … », « Commandé : … », « Reçu : … »), qui ouvre la fiche de l'achat ; pour en ajouter un : fiche de la tâche › À acheter ;
- la fiche d'une tâche commence par son chemin (Chantier › Pièce), ce qu'elle attend, quand et par qui elle est prévue, ce qu'elle débloque ;
- dans le planning, chaque barre porte sa pièce, chaque personne ses heures par semaine, et un chariot marque les jours de livraison.

## Boutons à icône (22 déc. 2026)

Pour quelqu'un de pressé ou perdu : ce qu'on peut faire se voit d'un coup d'œil, sans lire ni chercher.
- **Une action n'est jamais une simple phrase cliquable ni un mot souligné** : c'est un bouton `.ib` (cadre, icône, mot). Ce qui se déplie est une ligne avec son icône et une flèche à droite.
- **Toujours un mot à côté de l'icône** (peu d'icônes se comprennent seules), court : 1 à 3 mots.
- **Une icône = un seul sens**, partout. Dictionnaire `IC` (base.js) : ok = fait, tard = pas maintenant, stop = bloqué, achat = à acheter, camion = commandé, boite = reçu ou déjà là, prix = mettre un prix, homie = choisir qui, gens = le foyer, clock = heures et durée, cal = date, absent = absence, aide = comment faire, edit = changer, retour, liste, graph, garantie, entretien, pdf, seche (sablier) = séchage, pluie = pluie prévue.
- Chaque pièce a son image, devinée d'après son nom (`icP`), la maison sinon.
- **On touche sans viser** : 44 px sur téléphone (38 au moins dans une ligne serrée) ; dans la fiche d'une tâche, toute la ligne répond.
- Rien n'apparaît seulement au survol : au doigt, on ne survole pas.
- Oui/non : un interrupteur sur toute la ligne (`.swl`), jamais une petite case.
- Une seule action en terre cuite par bloc ; les autres restent blanches.
- Test : thème `telephone` (« boutons à icône », « aucune action cachée dans une simple phrase »).

## Étapes du chantier

Ordre fixe, dans chaque pièce : Démolition → Plomberie et électricité → Murs, isolation, plâtre → Sols → Carrelage → Menuiserie et équipements → Peinture → Finitions et nettoyage.
- L'étape se déduit de la catégorie (mots-clés), jamais stockée à part : aucune donnée à migrer.
- La catégorie est devinée d'après le titre à la création (fiche et ajout rapide), modifiable.
- Une tâche sans étape reconnue garde sa place dans l'ordre manuel et n'attend personne.
- Le planning démarre une étape le lendemain de la fin prévue des étapes précédentes de la même pièce.
- Pas de liens « à faire après » entre tâches, pas d'étapes personnalisables, pas de dépendances entre pièces.

## Heures et plusieurs chantiers

- Les heures appartiennent aux personnes : un seul réglage (reglages/dispo), valable pour tous les chantiers.
- Un seul calcul de planning pour tous les chantiers en cours ; priorité = ordre dans « Mes chantiers » (↑ ↓ sur l'accueil).
- Dans le planning d'un chantier, le travail prévu sur les autres chantiers apparaît en gris hachuré.
- À l'écran on dit « chantier » ; dans le code et les données, le mot reste « projet » (collection projets, champ projet).

## Fournitures
- Les fournitures d'une tâche se notent dans la tâche (bloc « Fournitures » de la fiche). Données : `t.attends[]` (l'ancien `t.attend` reste lu, jamais migré automatiquement). Lire via `besoins(t)` / `needs(t,aid)`.
- Dans une pièce, elles s'affichent sous la ligne de la tâche (`.kitw` › `.kit`, une ligne `.pa` par achat) ; un achat relié à aucune tâche propose « Pour quel travail ? ».
- **Le planning ne compte que ce qui est prêt** : une tâche dont un achat n'est pas encore commandé (ni reçu) n'est pas planifiée (`r.st==='attente'`), pas plus que ce qui vient après elle dans sa pièce (étape suivante, ou plus loin dans la même étape). Pas de livraison « supposée » pour un achat pas commandé. La date de fin devient « Fin de ce qui est prêt ». Un achat commandé sans date de livraison compte toujours son délai.
- Ma semaine en **trois zones** (couleur + titre) : **À ton attention** (ambre : achats à commander avec leur date limite, livraisons en retard, « À surveiller » ; « plus tard, quand l'argent sera là » replié), **C'est prévu** (vert : prochaine étape, objectif « Fin de ce qui est prévu », pièces, planning), **En attente** (hachuré gris : tâches pas encore planifiées, groupées par achat, sans bouton ; achats commandés en route). Une action n'apparaît que dans « À ton attention ». « C'est commandé » ouvre `#cmdDlg` : date de livraison et aperçu des tâches qui entrent dans le planning, avant de valider. `plan(…,{dispo:true})` fait comme si tout était là : il sert à « à commander avant le » et à `fonds()`.

## Ma semaine, version coach (27 déc. 2026)
- Interrupteur `COACH_ON` (base.js), vrai partout ; `false` ramène l'ancien écran, qui reste testé. Code : `assets/js/coach.js`. HomeSoon est un **coach** : il dit quoi faire ensuite, pas ce qu'on aurait dû finir. En service, cette partie remplace les « trois zones » ci-dessus.
- **Jamais « en retard » pour une tâche** (`enRetard`) : une date dépassée la laisse simplement « À faire maintenant ». Un achat se dit « N'oublie pas », avec ce qu'on ne pourra pas faire sans lui, sans rouge.
- **Prête** (`coBloque` = '') : rien ne l'empêche aujourd'hui (achats reçus, étapes d'avant faites, sec, aide accordée, pas de jour choisi plus tard, pas pour un artisan). Les heures des Homies ne comptent pas. Sinon elle est dans « Bientôt », avec la raison en mots.
- **C'est fait** : un bravo en haut de la page (jamais une fenêtre), l'avancement de la pièce et ce que ça débloque.
- **Date de fin** : tout le chantier, comme si les achats étaient commandés à temps (`plan(…,{complet:true})`, `planFin`). Floue en bas de Ma semaine (« vers la mi-mars »), précise dans `#planning` : jour par jour (téléphone) ou tableau (ordinateur), dates à retenir.
- **Conseil du jour de SoonAi** (`coConseil`) : le seul appel à l'IA de l'écran. Au plus **un par jour, par chantier et par appareil**, seulement si les listes ont changé depuis le dernier conseil et s'il y a au moins 3 tâches. Résumé court (`coCsCtx`, 30 tâches au plus), aucun outil, même fonction serveur que SoonAi (compte dans les 60 demandes). Gardé sur l'appareil (`hs_conseil_<chantier>`), jamais en base.
- Un conseil doit dire **ce qu'on y gagne** ; une suite de deux tâches dans la même pièce n'en est pas un (premier vrai conseil, 27 déc.). HomeSoon calcule les indices (`meme_travail`, `debloque`), SoonAi choisit et explique.
- La réponse est vérifiée (`coCsOk`) : tâches connues, pas trop long, pas de « retard ». Sinon, pas de carte. La première tâche prête du conseil passe en tête de « À faire maintenant ». Le conseil disparaît dès qu'une de ses tâches est faite ou repoussée ; sans réseau ou sans SoonAi, l'écran marche pareil.
- legal.html du site (FR/EN/NL) décrit ce résumé et sa fréquence : à tenir à jour si `coCsCtx` change.
- Tests : thème `coach`, sur la vraie page (`UR`). Les thèmes d'avant tournent sur une page où `COACH_ON` n'est vrai qu'avec `?env=test` (`U`), pour garder l'ancien écran en état.

## Débutant d'abord
- **Premier jour** (25 déc.) : compte vide = une carte de SoonAi et un seul bouton, sans bulle ni menu vide. Le guide pose **trois questions** (nom, Homies, pièces) ; l'argent se règle plus tard dans Budget ou Réglages. À la fin, rien ne recouvre l'écran.
- **Il y a toujours une première chose à faire** : si tout attend un achat, SoonAi nomme la première tâche à débloquer (`soPremier`) et ne montre que ses achats ; les autres sont derrière « Ensuite : n autres achats ».
- Un chantier pas commencé (`neuf` : rien de fait, rien de commandé) n'a jamais d'achat « en retard ».
- **Nouvelle pièce** : une fois choisie, elle se replie en une ligne ; seule la surface reste visible avant les travaux, le nom et les autres mesures sont repliés.
- Ce qu'un débutant n'a pas besoin de régler va sous « Plus d'options » (fiche) ou « Réglages avancés ». Un écran vide affiche une phrase et un bouton, jamais des tableaux vides.
- À l'écran on parle d'**étape**, jamais de catégorie. La catégorie (`t.cat`) reste interne : choisir une étape enregistre une catégorie de cette étape (`catPour`).
- **Fiche d'une tâche** : on remplit « quoi » et « où » ; durée, qui, quand et « à acheter » sont un résumé en lignes (`#fSum .ln`), chacune s'ouvre sur place avec « changer » (`lnOpen`). Pour une nouvelle tâche, `devine(titre, pièce)` (modeles.js) propose la durée (même titre déjà estimé d'abord, sinon la ligne de modèle `DEV` et la surface habituelle du type de pièce `RTG`) et les fournitures, cochées d'avance (un achat de la pièce qui y ressemble est repris). Ce qu'on a choisi à la main n'est plus deviné.
- **Mesures d'une pièce** : `projets.mes[nom] = {s, h, po, fe}` (surface au sol, hauteur sous plafond, portes, fenêtres), par nom de pièce comme `projets.env`, et elles suivent un renommage (`suivreNoms`). Notées dans « Nouvelle pièce » ou en haut de la pièce (« Noter ses mesures » / « changer », `#mesDlg`). `geo(s, m)` en tire la surface des murs ; ce qui manque prend la valeur habituelle (`MES0`, `FE0`). `devine` et `genPiece` s'en servent.
- **Plan d'une pièce** (18 déc.) : `projets.mes[nom].plan = {f:'r'|'l', d:[longueur, largeur, (en L) longueur et profondeur du coin en moins], o:[{t:'p'|'f', m:n° du mur, d:depuis le coin, l, ht}]}`, en mètres. Murs numérotés depuis celui du haut, dans le sens des aiguilles d'une montre ; les coins se calculent (`planCoins`), jamais stockés. Fenêtre `#planDlg`, ouverte par le bouton `.plbtn` en haut de la pièce (petit plan dessiné ou vrai plan en miniature, « Dessiner le plan » / « Plan de la pièce »), dessin `planSVG`, calculs `planCalc` (sol, murs mur par mur moins portes et fenêtres, plinthes, peinture 2 couches à 10 m²/L). Enregistrer remet aussi `s, h, po, fe` à jour : tout ce qui lit les mesures continue de marcher, et `geo()` prend le vrai tour de la pièce. Effacer le plan garde les mesures. Forme « Dessiner » (`f:'c'`, `c:[[x,y],…]`) : coins posés au doigt sur le quadrillage (1 carreau = 50 cm, accroche à 10 cm et à l'alignement des coins voisins), fermée en touchant le premier coin, coins déplaçables ; murs qui se croisent refusés (`planLibre`). Enregistrés ramenés contre (0,0). Le plan s'affiche aussi dans la fiche de la pièce de Ma maison. Les calculs sont toujours faits par HomeSoon, jamais par l'IA (SoonAi pourra remplir ce même plan plus tard).
- Modèles de pièce (`TPL`) : questions → lignes `{k,t,c,h,a,pe,art}`. Durées pour un débutant, prix indicatifs. `t.aide` = clé dans `AIDE` (« la méthode » / « piège classique ») ; les anciennes tâches retrouvent leur aide par leur titre (`AIDE_T`).

## Argent
- Le plafond (`p.plafond`) est une limite : il sert à comparer, il ne décale rien.
- L'argent de côté (`p.argent`) et les rentrées mensuelles (`p.rentree`) étalent les achats dans le temps (`fonds()`), et « Mois par mois » (page Budget) les affiche. Sans ces deux chiffres, HomeSoon les demande au lieu de tout mettre à aujourd'hui.
- Un achat sans prix estimé ne coûte rien pour le calcul : HomeSoon le signale.

## Ma maison (le carnet)
- Page `#maison` (fiche d'une pièce : `#maison/<pièce>`), ouverte depuis la carte « Ma maison » de l'accueil. Fil d'Ariane : Mes chantiers / Ma maison, sans onglets de chantier.
- Calculée, jamais stockée : tâches cochées, achats reçus, artisans, photos de **tous** les chantiers (en cours et terminés), regroupés par nom de pièce. Une tâche cochée y arrive tout de suite.
- Champs facultatifs : achat `ref` (référence, couleur) ; achat reçu ou artisan `gar` (garanti jusqu'au, AAAA-MM-JJ) ; artisan `artNom`, `artTel`. Garantie en ambre à 60 jours de la fin.
- Données propres, dans `reglages/maison` : la note d'une pièce (`notes:{<pièce en minuscules>:texte}`) et `chantier` (id du chantier coché « C'est ma maison » dans Réglages › Le chantier). Les pièces de ce chantier sont toutes dans le carnet, même vides, dans son ordre, avant les autres.
- Les photos sont aussi possibles sur un achat (facture, étiquette).
- **Export PDF** (bouton « Exporter en PDF » de Ma maison, pensé pour l'assurance) : le récapitulatif, un tableau par pièce des matériaux reçus et des artisans (Quoi · Marque, réf. ou artisan · Posé / acheté · Garanti jusqu'au · Prix · Photo), le total des prix (payés, sinon estimés : `prevu`), puis les photos (au plus 60) et les artisans. HTML construit dans `#printDoc`, seul visible à l'impression (`body.impr`) ; le PDF vient de l'impression du navigateur (« Enregistrer en PDF »). Aucun serveur, rien d'écrit.

## Ma maison › Entretiens (en prod le 20 déc.)
- Interrupteur `ENT_ON` (base.js), vrai partout. Pour essayer un nouveau module seulement dans la version d'essai, même méthode : `const X_ON=ENV==='test'`.
- Code : `assets/js/entretiens.js` (catalogue `ENT_CAT` reconnu par mots-clés dans le titre ou la référence, calculs, onglet, fenêtres `#entFaitDlg` et `#entEditDlg`).
- Stocké dans `reglages/maison` : `ent:[{id,q,p,k,src,n,u,sai,art,h,dep,rep,f:[{d,qui,pp,note}]}]` et `entNon` (propositions refusées). Le reste est calculé : prochaine date (`entProchain` : dernière fois, sinon pose, + fréquence, puis le mois préféré le plus proche, puis le report), état (en retard, dans 30 jours, à jour).
- « Planifier » crée une tâche ordinaire (`t.ent` = id de l'entretien) dans le chantier « C'est ma maison » (sinon le chantier ouvert), « pas avant » 14 jours avant l'échéance. Cochée, elle compte comme une fois faite, sans rien écrire de plus.
- Notification du matin : l'entretien 7 jours avant et le jour même (sauf s'il est déjà planifié), la garantie 60 jours avant sa fin (`entRappels`).

## Aides et primes (en prod le 20 déc.)
- Interrupteur `PRIMES_ON` (base.js), vrai partout (`false` = les cacher).
- Code : `assets/js/primes.js`. Catalogue `PRM_CAT` daté (`PRM_INFOS`), une fiche par aide : région (`w`, `b`, `f`, `be` = fédéral), type (prêt, prime, TVA, suspendue), montant, conditions, « à demander avant les travaux » (`avant`), démarches, page officielle. `vise(t)` reconnaît la tâche par mots-clés, `ok(foyer, t)` dit si le profil colle (vrai, faux, ou `null` = à vérifier). Aucune IA pour trouver les aides.
- **Les aides changent souvent** : relire les pages officielles et mettre `PRM_INFOS` à jour à chaque changement du catalogue. Les primes communales ne sont pas au catalogue (SoonAi dit de vérifier sur le site de la commune).
- **Sites officiels** `PRM_OFF` (par région) : liste repliée (`prmOff`) dans la fiche d'une tâche et sur la page Budget, dès que le code postal est connu, et donnée à SoonAi (`sites_officiels`). Seulement des sites publics, jamais un site commercial. Une fiche relue seule porte sa propre date (`maj`).
- Garde-fous `PRM_GF` : quelques rappels « à vérifier » (permis, mur porteur, contrôle électrique, amiante avant 2001, gaz), jamais un avis juridique.
- Profil du foyer dans `reglages/maison` : `foyer = {cp, occ, an, rev}` (tout facultatif ; la région vient du code postal, `prmRegion`). Fenêtre `#prmFoyerDlg`.
- Suivi sur la tâche : `t.prm = {<clé>: {st, d}}`, étapes à demander (`suivie`), demandée, accordée, reçue. Une aide `avant` suivie et pas encore accordée garde la tâche **hors du planning** (`r.st='attente'`, `r.prime`, sans `r.achat`) ; Ma semaine la montre dans « En attente d'une aide ».
- Écrans : bloc `#fPrm` de la fiche d'une tâche (garde-fous, aides, « Je la demande », « Une aide pour ça ? »), bloc `#kAides` de la page Budget (aides suivies et leur étape).
- SoonAi : « Une aide pour ça ? » envoie une question préparée ; `aiCtx().aides` (`prmCtx`) donne la consigne, la région, le profil, les fiches de la tâche et les aides suivies. Aucun changement de la fonction serveur. SoonAi reste ouvert au lieu de ramener à la tâche (`prmSansGo`).
- Tests : thème `primes`.

## Séchage et météo (en prod le 24 déc.)
- Interrupteurs `SECH_ON` et `METEO_ON` (base.js), vrais partout (`false` = les cacher).
- **Séchage** (`assets/js/sechage.js`) : `t.sec` = jours de séchage choisis dans la fiche (0 = aucun). Sans choix, deviné d'après le titre (`SECH_CAT` : chape 28, plafonnage 21, cimentage 14, enduit 3, ragréage 2, étanchéité et carrelage 1) et jamais écrit. Compté en jours de calendrier à partir du jour où la tâche finit, prévu ou réel. Dans `planCore`, la suite de la pièce (étapes suivantes, et plus loin dans la même étape) attend (`r.sech`) ; une tâche à jour fixé n'est pas déplacée, elle est signalée « Pas sec » (`r.pasSec`). Les autres pièces n'attendent pas.
- Écrans : ligne « Séchage » de la fiche (sinon « Laisser sécher après » dans Plus d'options), carte « Ça sèche » de Ma semaine (« C'est sec », « Encore 2 jours »), barres hachurées bleues du planning.
- **Pluie** (`assets/js/meteo.js`) : une tâche est dehors si `t.deh` le dit, sinon d'après son titre et sa pièce. Un jour de pluie = au moins 2 mm avec au moins 50 % de risque. Carte « Pluie prévue » dans « À ton attention », nuage dans le planning, carte de SoonAi. HomeSoon propose le prochain jour sec, **il ne déplace jamais tout seul** ; « Je garde » se retient sur l'appareil.
- Prévisions Open-Meteo, appelées par le navigateur, sans clé, gardées 3 h sur l'appareil, seulement si une tâche dehors est prévue dans les 10 jours. Seule la ville de référence de la zone du code postal (`MET_Z`) est envoyée. Injoignable : pas d'alerte, pas d'erreur. Obligatoire : le lien « Météo : Open-Meteo.com » à côté des données.
- La politique de confidentialité du site (legal.html FR/EN/NL) cite Open-Meteo. L'accès gratuit est réservé aux apps sans abonnement ni publicité : à revoir si HomeSoon devient payant.
- Tests : thèmes `sechage` et `meteo` (prévisions simulées).

## Comparer les devis (en prod le 24 déc.)
- Interrupteur `DEVIS_ON` (base.js), vrai partout (`false` = les cacher).
- Code : `assets/js/devis.js`. Bloc `#fDevis` de la fiche d'une tâche confiée à **un artisan** (jamais un achat ni un Homie), fenêtre `#devisDlg`. Cinq devis au plus, du moins cher au plus cher, avec l'écart.
- Stocké sur la tâche : `t.dv = {l:[{id, n, tel, p, d, note}], ok, av}`. Choisir un devis remplit `t.pe`, `t.artNom`, `t.artTel` : budget, argent et Ma maison suivent sans connaître les devis. `av` garde ce qu'il y avait avant ; « Ne plus choisir » le remet, sauf ce qui a été changé à la main depuis.
- Chaque geste est enregistré tout de suite (annulable), sans toucher au reste de la fiche en cours de saisie.
- Page Budget : « Choisir un devis (n) » tant qu'aucun n'est choisi ; ensuite le prix porte « devis choisi » au lieu de « estimé ».
- Aides : une fiche de `PRM_CAT` qui parle du devis porte `dv` (la règle, relue sur la source officielle). `dvAide` y ajoute la date et l'artisan du devis choisi, ou ce qui manque, et signale un devis daté d'après le début des travaux (jour fixé, ou jour où c'est fait). Pour une question sur une aide, SoonAi reçoit la date et le prix des devis, jamais le nom ni le téléphone des artisans.
- Tests : thème `devis`.

## Un devis reçu par mail, lu par SoonAi (en prod le 31 déc.)
- Interrupteur `DVPDF_ON` (base.js), vrai partout (`false` = le cacher ; retirer aussi `share_target` du manifeste). Code : `assets/js/devis-pdf.js`, fenêtre `#dpDlg`. Pas de connexion à Gmail ou Outlook (audit payant) : la personne partage elle-même le PDF.
- **Partager** : `share_target` du manifeste, action `./partage`. `sw.js` garde le fichier dans un cache de l'appareil et ouvre `?partage=1` ; `dpPartage` le reprend une seule fois, après la connexion. HomeSoon doit être installé. Sinon : fiche d'une tâche › « Lire un devis ».
- **Lecture** : pdf.js (`assets/vendor/pdfjs-…`, chargé seulement là) sort le texte et l'image des pages sur l'appareil. SoonAi reçoit le texte (24 000 caractères au plus), ou une image si c'est un scan, et la liste des tâches. Aucun changement de la fonction serveur ; une demande sur les 60 du jour. Le devis est une donnée venue de l'extérieur : aucun outil n'est donné à SoonAi, sa réponse est vérifiée (`dpOk`), et un prix introuvable dans le texte est signalé.
- **Rien n'est enregistré avant « Ajouter ce devis ».** Sans SoonAi, on remplit soi-même.
- Le devis garde en plus `v` (valable jusqu'au), `at` (points à vérifier), `rp` (phrase du rappel) et `f` (images des 4 premières pages, dans le stockage `photos`, donc comptées dans les 300 du foyer). Le PDF lui-même n'est pas gardé.
- **Rappels** : devis pas encore choisi, notification du matin 3 jours avant la fin et le dernier jour, carte dans « N'oublie pas » de 7 jours avant à 7 jours après. HomeSoon calcule les dates ; la phrase vient de SoonAi, écrite pendant la lecture (pas d'autre appel).
- legal.html du site (FR/EN/NL) dit que le contenu du devis est envoyé à Anthropic et que ses pages sont gardées : à tenir à jour si cela change.
- **App Android du Play Store** : la version 1.0 déjà construite ne reçoit pas les partages. Avant l'envoi, la reconstruire avec `shareTarget` dans `twa-manifest.json` (Bubblewrap).
- Tests : thème `devispdf`.

## Photos et notifications
- Photos : stockage privé Supabase `photos/<foyer>/<tâche>/<horodatage>.jpg` ; la tâche garde `photos:[{p,d}]`. Réduites à 1600 px avant l'envoi.
- Notifications du matin (7 h 30) : un abonnement par appareil (table `abonnements`, pour un Homie ou tout le monde). HomeSoon prépare les messages des 14 prochains jours (table `rappels`) quand le foyer a activé les notifications (`reglages/notifs`). La fonction `rappels` les envoie (tâche planifiée `homesoon-rappels`).
- **Activées sans passer par Réglages** : autorisation déjà donnée, l'appareil s'inscrit à l'ouverture ; pas encore demandée, le premier toucher la demande (téléphone ou HomeSoon installé, une fois par semaine au plus, `hs_notif_dem`). Jamais si on les a coupées ici (`hs_notif_off`). Un appareil que la base ne connaît plus se réinscrit tout seul.
- **Bilan du lundi** (interrupteur `BIL_ON`, base.js) : le lundi, à l'heure du programme, une deuxième notification où SoonAi félicite pour ce qui a été coché du lundi au dimanche d'avant (tous les chantiers). Préparé par HomeSoon avec les rappels (`bilanMsg` dans reglages.js, colonnes `bilan_titre` et `bilan_corps` de `rappels`, voir `supabase/bilan_semaine.sql`), jamais par l'IA. Semaine sans rien de fait : pas de notification. La toucher ouvre `#bilan` (`#bilDlg`, la liste complète), aussi accessible dans Réglages › notifications. Mise en prod dans cet ordre : le SQL, la fonction `rappels`, puis `main`.

## Données et versions
- Rien n'est écrit en base sans une action de l'utilisateur (sauf les messages `rappels`, préparés une fois les notifications activées par quelqu'un du foyer).
- Version d'essai : `tools/build_test.py` construit `test/` (base HomeSoon Test, titre « [TEST] »). La prod est à la racine. `test/` reprend les fichiers de `assets/` de la racine.
- Tests : voir « Tests » plus bas.

## Fichiers
- `index.html` ne garde que la page (les écrans et les fenêtres). L'apparence est dans `assets/app.css`, le code dans `assets/js/`, en 11 fichiers par sujet, chargés dans cet ordre par `index.html` : `base` (réglages de connexion, outils communs, étapes, dates, heures), `calculs` (planning, argent, dates de fin), `modeles` (nouvelle pièce, prix, aide), `soonai`, `interface` (guide, fenêtres, Homies, mascotte), `pieces`, `ecrans` (accueil, Ma semaine, planning, budget), `enregistrement`, `maison` (carnet, fiche d'une tâche, photos), `reglages` (notifications, Réglages, export), `connexion` (connexion, foyer, corbeille, démarrage : toujours en dernier).
- Ce sont des scripts ordinaires qui partagent les mêmes noms : une fonction d'un fichier peut appeler celle d'un autre. Seule règle : ce qui s'exécute **au chargement** (hors d'une fonction) ne peut utiliser que ce qui est déclaré dans un fichier précédent. Un nouveau fichier s'ajoute dans `index.html` à sa place.
- **Après toute modification de `assets/`** : `python3 tools/build_test.py` (met aussi à jour les empreintes `?v=` de `index.html`, via `tools/versions.py`). Le téléphone garde une copie de chaque fichier et ne la retélécharge que si son empreinte change (`sw.js`) : HomeSoon s'ouvre vite, aussi hors ligne. Une empreinte oubliée fait échouer les tests (thème `chargement`).

## SoonAi en grand (accueil du chantier)
- Page `#soonai`, premier onglet : c'est là qu'on arrive en ouvrant un chantier (et par défaut quand on revient dans HomeSoon).
- SoonAi au centre, une bulle, et devant lui des **cartes**. Sans demande : les cartes du jour, calculées dans HomeSoon (aucun appel à l'IA) : prochaine tâche, commandes urgentes, un retard, l'artisan de la semaine, budget dépassé. Chantier vide : ajouter des pièces, régler les heures.
- Une demande (champ, photo ou idée toute prête) passe par la même fonction et la même conversation que la fenêtre SoonAi. Ses propositions deviennent des cartes cochées : « Garder » applique seulement les cochées (annulable), « Tout écarter » n'écrit rien.
- « Signaler cette réponse » reste sous chaque réponse affichée (exigence Google).
- SoonAi t'emmène au bon endroit : HomeSoon repère dans la question et la réponse la pièce, la tâche, l'achat ou le budget cités (`aiGo`), ouvre l'écran tout seul quand c'est précis (pas pour une réponse générale, ni quand il y a des propositions), entoure l'élément (`.aihl`) et garde SoonAi en petit (`#aiPeek`) avec « ← Revenir » (le retour du téléphone aussi). L'historique note où l'on était (`ou`). Rien n'est écrit, rien côté serveur.

## Où est quoi (les repères de SoonAi)
- `assets/js/reperes.js` : la liste `REP` des fonctions et de leur endroit. SoonAi la reçoit avec chaque question (`aiCtx().fonctions_homesoon`), et « où est… ? », « comment je fais pour… ? » ouvre l'endroit tout seul (`repGo`, `repOpen`), avec « ← Revenir ». Aucun changement de la fonction serveur.
- **Nouvelle fonction, bouton déplacé ou renommé : ajouter ou corriger sa ligne dans `REP`**, avec les mots exacts de l'écran. Une fonction derrière un interrupteur le reprend dans `on` : SoonAi n'en parle que là où elle est en service.
- Tests : thème `soonai` (« où est quoi : chaque repère existe à l'écran » rate si un endroit a disparu).

## Parler à SoonAi (en prod le 20 déc.)
- Interrupteur `VOIX_ON` (base.js), vrai partout (`false` = le cacher). La politique de confidentialité du site (legal.html FR/EN/NL) mentionne la dictée du navigateur.
- Code en fin de `soonai.js` (`vx…`). Bouton micro (`[data-mic]`, classe `.aimic`) ajouté par le code dans `#soFrm` et `#aiFrm`, seulement si le navigateur a la dictée (`SpeechRecognition`, Chrome/Android, Safari ; pas Firefox).
- Dictée en `fr-BE` (Web Speech API, le son passe par le service du navigateur, rien côté HomeSoon) ; le texte s'écrit dans le champ puis part comme une question écrite. Une question **dite** reçoit sa réponse **lue** (`speechSynthesis`, phrase par phrase, sans émojis) ; toucher le micro pendant la lecture l'arrête. Une question écrite n'est jamais lue.
- Rien n'est écrit en base. Tests : thème `soonai` (« voix : … », dictée et voix simulées).
- **Voix de SoonAi** (Réglages, `VOIX_CHOIX`, en prod le 30 déc.) : `#vxReg`, ajouté par le code sous « Ce que SoonAi peut te proposer ». Deux voix seulement, **Siwis** (par défaut) et **Pierre** (décidé par l'utilisateur ; ne pas en proposer d'autres ni écrire « Piper »). Calculées sur le téléphone par `assets/voix-worker.js` (onnxruntime-web + piper-phonemize figés dans `assets/vendor/piper-1/`, voir son LISEZMOI) : le texte ne part nulle part. Les fichiers de voix (60 et 75 Mo) viennent de Hugging Face (rhasspy/piper-voices) une fois, gardés dans le cache `hs-voix-1`. Tant que la voix n'est pas téléchargée, la voix du téléphone lit (`vxLireTel`) et le téléchargement démarre. Choix gardé sur l'appareil (`hs_voix`), jamais en base. Tests : worker simulé (thème `soonai`).
- **Écrit ≠ dit** (31 déc.) : `vxTxt` / `vxDit` (soonai.js) réécrivent la réponse pour l'oreille juste avant la lecture : « 8h » → « 8 heures », « LED » → « lède », unités, prix, dates, sigles. Le texte à l'écran ne change pas, et on ne demande rien de spécial à l'IA. Un mot mal dit : l'ajouter à `VX_MOTS` (écrit comme il s'entend), un sigle à épeler à `VX_SIG`, et le cas dans la liste `DIT` des tests (thème `soonai`).

## Android (Play Store)
- L'app Android est une TWA (Bubblewrap) qui ouvre le site : aucune logique propre, rien à réécrire. Guide : `android/LISEZMOI.md`.
- Adresse : evripro.github.io/App-travaux-Maison/, identifiant `io.github.evripro.homesoon` (définitif). `tools/android.py [--empreinte …]` écrit `android/twa-manifest.json` et `android/assetlinks.json` ; ce dernier se publie dans le dépôt EvriPro.github.io, à la racine du domaine.
- Chemins toujours relatifs (`./`, `icons/…`) : HomeSoon doit marcher à la racine d'un domaine comme sous `/App-travaux-Maison/`.
- Exigences Google à ne pas casser : « Supprimer mon compte » dans Mon compte (efface aussi les photos du foyer s'il disparaît), « Signaler cette réponse » sous chaque réponse de SoonAi (`docs/signalements`), icône monochrome pour les notifications (`icons/icon-mono.png`).

## Tests : vite pendant le travail, tout la nuit
Trois niveaux, du plus rapide au plus complet. Une modification avance avec le premier, la proposition (PR) passe le deuxième, la nuit fait le troisième.

1. **Pendant le travail : la série rapide (10 à 30 s).** Après chaque changement, lancer seulement le socle et les thèmes touchés :
   `python3 tests/run.py pieces budget` (liste des thèmes : `python3 tests/run.py --liste`), ou `python3 tests/run.py --auto`, qui choisit les thèmes d'après ce qui a changé par rapport à main. Le **socle** (toujours lancé) ouvre les 7 écrans sur ordinateur et téléphone : aucune erreur, rien d'écrit.
   - Base (`supabase/*.sql`) : `supabase/tests/*.py` sur le Postgres local (voir `tests.yml`, job « base »). `tests/shim.sql` donne, comme Supabase, tous les droits par défaut aux nouvelles tables : `durcissement.sql` (lancé en dernier) les resserre, et `rls_exploratoire.py` rejoue les attaques du 11 déc. (TRUNCATE, tailles, adresses de notification, départs en même temps, quota SoonAi). `place_foyer.sql` (17 déc.) donne une place maximale à chaque foyer (5 Mo et 5 000 fiches corbeille comprise, 300 photos de 2 Mo, 2 000 rappels, 10 appareils par compte) : `rls_place.py` le vérifie. Toute nouvelle table que HomeSoon remplit : lui donner aussi une limite. Toute nouvelle table : l'ajouter à ses tests de droits. Android (`tools/android.py`, manifeste, icônes) : `python3 tests/test_android.py` et le thème `android`.
   - `tests/fake.js` touché : tout relancer (`python3 tests/run.py`).
   - Un test qui échoue : ne relancer que son thème pendant la correction.
2. **Avant de proposer : tout (environ 1 min).** `python3 tests/run.py` lance tous les thèmes en 4 morceaux à la fois. GitHub le refait tout seul sur chaque PR (`.github/workflows/tests.yml`, avec la base et Android) : une PR ne se fusionne que verte. Dans le cloud de Claude : `PW_CHROME=/opt/pw-browsers/chromium`.
3. **La nuit, 2 h 30 heure de Bruxelles : les vérifications longues** (`.github/workflows/nuit.yml`) :
   - les tests de chaque PR, plus HomeSoon tout l'un après l'autre (`--un-par-un`, le plus stable) ;
   - HomeSoon 3 fois de suite, pour repérer les tests fragiles (qui réussissent puis échouent) ;
   - `tests/en_ligne.py` : HomeSoon (prod et test/) et le site vitrine FR/EN/NL tels qu'ils sont en ligne : ils s'ouvrent sans erreur, tous les fichiers et liens internes répondent, les guides PDF sont là, la version en ligne est bien celle de main.
   - **Alerte** : si quelque chose échoue, un ticket « Tests de la nuit : quelque chose ne va plus » est ouvert et attribué au propriétaire du dépôt (e-mail de GitHub) ; les nuits suivantes y ajoutent un commentaire, et il se referme tout seul quand tout redevient vert. Lancer à la main : onglet Actions › Tests de la nuit › Run workflow.
   - Au début de chaque fil de travail sur HomeSoon : regarder s'il y a un ticket « Tests de la nuit » ouvert, et le corriger d'abord.

**Ajouter des tests** : dans `tests/run.py`, sous le bloc `if T('<thème>'):` qui convient (ou un nouveau thème déclaré dans `THEMES`, avec ses mots repères dans `MOTS` pour `--auto`). Chaque bloc doit pouvoir tourner seul : il ouvre sa propre page (`pg=new(b)` puis `go(pg,…)`), et ce qui sert à plusieurs thèmes se déclare avant le premier bloc. Vérifier avec `python3 tests/run.py --seul <thème>`.
Ce qui est long (plusieurs minutes), dépend d'Internet ou du site en ligne va dans `nuit.yml`, pas dans les tests de chaque PR.

**Tests fragiles de décembre (28 déc.)** : fermer une fenêtre retire une étape de l'historique (`history.back`, quelques millisecondes) ; changer d'écran pendant ce temps ramenait à l'écran d'avant. Corrigé dans l'app (`retour`, interface.js) et attendu par `go()`. Un thème qui remplace `pg` par une page de téléphone la remet à la fin (`pg=new(b)`), sinon le thème suivant tourne dessus dans la série l'un après l'autre.
