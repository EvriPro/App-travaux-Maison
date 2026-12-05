# HomeSoon — conventions d'interface

Pour que les menus restent cohérents, tout l'interface suit la même hiérarchie et les mêmes mots.

## Hiérarchie des objets (du général au particulier)

1. **Projet** — ex. « Maison »
2. **Pièce** — ex. « Cuisine »
3. **Tâche** — ce qu'il faut faire
4. Attributs d'une tâche, toujours dans cet ordre :
   **Personne** · **Catégorie** · **Durée** · **Date** · (Achat & budget · Note)

Les **achats** sont des tâches particulières (catégorie « Achat »), rattachées à une pièce.

## Où cet ordre s'applique

| Endroit | Ordre |
|---|---|
| Fil d'Ariane | Mes projets / Projet |
| Onglets du projet | Tableau de bord · Tâches · Achats & budget · Réglages (on consulte → on fait → on achète → on configure) |
| Réglages | 1. Le projet · 2. Les pièces · 3. Les personnes et leurs heures |
| Fiche d'une tâche | Tâche · Pièce · Personne · Durée, puis « Plus de détails » (Catégorie, Date imposée, À commencer à partir du, Achat attendu, Temps passé, Achat & budget, Note) |
| Liste des tâches | groupée par Pièce ; colonnes Tâche · Personne · Durée · Date |
| Recherche (suggestions, étiquettes) | Pièce · Tâche · Personne · Catégorie |
| Menu ▾ | Filtres · Regrouper par (Pièce · Personne · Catégorie) · Favoris |
| Barre de sélection | Déplacer vers une pièce · Attribuer à une personne · Marquer faites · Supprimer |
| Export CSV | Projet · Pièce · Tâche · Personne · Catégorie · Durées · … |

Exception assumée : le **planning** est regroupé par **Personne** par défaut, parce qu'il répond à « qui fait quoi, quand ».

## Vocabulaire

- **Personne** (jamais « Qui », « Assigné », « Responsable »)
- **Pièce**, **Tâche**, **Catégorie**, **Durée**, **Date imposée**, **À commencer à partir du**
- **Réglages** (jamais « Paramètres », « Configuration »)
- Bouton principal d'une page : « + Nouvelle tâche » / « + Nouvel achat » / « + Nouveau projet »

## Couleurs

- Interface claire et sobre (blanc, gris), police Inter seule
- Laiton foncé : bouton principal et élément actif uniquement
- Rouge : en retard / bloqué · Ambre : en attente, à vérifier · Vert : fait
- Une couleur par personne (bleu, violet, sarcelle, orange), dans l'ordre des Réglages
