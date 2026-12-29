# L'Écran du MJ (dev)

Application de séance pour MJ (PWA installable, pensée pour une tablette Android en paysage).

**Ce dépôt contient uniquement du code.** Aucune fiche de campagne, aucun texte, nom ou lien de musique tiré des notes du MJ, aucun texte ni image des livres.
Les données arrivent par un import (notes Obsidian, zip ou **paquet d'épisode** `.json`). Elles sont gardées dans un dépôt GitHub **privé** du MJ, ou dans la mémoire du navigateur s'il n'en a pas, et ne doivent jamais être versées ici (voir `.gitignore`).

## Ce qu'il y a
- `index.html`, `css/`, `js/`, `sw.js`, `manifest.webmanifest` : l'appli (version 1).
  - `js/analyse.js` lit les notes Obsidian selon les conventions du MJ (citations = à lire, `[[Nom]] : « … »` = réplique, `### Si : …` = branche, `**MUSIQUE** : …`, `**COMBAT** : n × [[Fiche]]`, `**Ensuite** →`, 🔒, `## MJ seulement`, tables `Attaques (d6)`).
  - `js/musique.js` isole tout ce qui touche à YouTube : ouvre la playlist de l'ambiance dans l'application YouTube, à côté ; Silence ; écran allumé.
  - `js/sons.js` joue les bruits et les ambiances (Web Audio), `js/banques.js` en donne la liste. Fichiers dans `sons/`, sources et licences dans `sons/SOURCES.txt`.
  - `js/experience.js` : les dix questions d'expérience de fin de séance et ce que le journal en sait, sans affichage.
  - `js/fil.js` lit le fil de la campagne dans les notes (`type: légende`, `type: artefact`, `**Prochain geste** : …`, `**Visages** : …`, `**Signe** : …`), sans affichage.
  - `js/schema.js` : le schéma de l'épisode (cases, liens et placement de la carte mentale), sans affichage.
  - `js/relance.js` : « Ça cale », le choix des trois relances d'une scène et les amorces, sans affichage.
  - `js/etoffer.js` : « Étoffer », la réserve de détails et de questions par type de lieu (textes inventés), sans affichage. La partie `## Étoffer` d'une scène passe avant.
  - `js/carnet.js` : ce qui naît en séance (idées gardées, promesses) et le texte envoyé vers le carnet du MJ par le partage Android, sans affichage.
  - `js/blessures.js` : blessures critiques des PJ (lecture d'une note `type: blessures`, une table au D66 par titre ; délais, Soins, guérison, séquelles), sans affichage.
  - `js/lieux.js` : bouton « Improviser », onglets Lieu et Trésor (réserve de textes inventés ; trésors lus dans une note `type: trésors`, un tableau au D66 par titre : « Simples, sur quelqu'un », « De valeur, dans une cachette », « Précieux… », « Étrangetés »), sans affichage. Les lieux gardés sont dans la campagne (`camp.lieux`).
  - `js/fort.js` : le fort des joueurs (note `type: fort` avec un tableau des habitants ; experts, chantiers, Menace, assauts, dessin), règles sans affichage. L'état est dans la campagne (`camp.fort`).
  - `js/calendrier.js` : date du jeu, fêtes, échéances, journaux de tous les épisodes à la suite et roue de l'année. Le jour est celui du voyage (`camp.voyage.jour`) ; `camp.cal` dit où il tombe dans l'année. `camp.journaux` garde le journal des épisodes supprimés, `camp.entre` ce qui arrive hors séance.
  - `js/histoire.js` : l'histoire des PJ (une note `type: pj` par PJ : Atout, Terrible secret, Relations, Réputation, chacun avec ses `(mots : …)`), et l'endroit de la scène où la rappeler, sans affichage. Ce qui est joué est dans le journal.
  - `js/zip.js` lit un `.zip` sur l'appareil, sans bibliothèque.
  - `js/images.js` garde les images citées par l'épisode (`![[plan.png|Titre 🔒]]`) dans la base du navigateur (IndexedDB), allégées, avec une vignette.
  - `js/app.js` : les écrans (accueil, séance, route, fiche, combat, rencontre, musiques, journal, expérience, bilan, « Précédemment », vérification).
  - `js/coffre.js` : le coffre en ligne (voir plus bas). Il a la même interface que `localStorage`, que l'appli n'appelle plus directement pour les données.
  - `js/relecture.js` : mode « Relire » (remarques sur un passage ou sur la scène). Le texte de l'épisode n'est jamais modifié : les remarques vont à côté, dans `remarques/<id de l'épisode>` (coffre : `dev/remarques/<id>.json`, un tableau), gardées hors ligne puis fusionnées par `id`, le `maj` le plus récent l'emporte. Une remarque traitée reçoit `traitee: true` et un `maj` plus récent : elle disparaît de l'écran.
  - `js/canal.js` : site de dev ou site stable. Les deux partagent la mémoire du navigateur, chacun a son préfixe.
- `outils/publier.mjs` : fabrique la copie stable (`node outils/publier.mjs <dossier>`), à verser dans le dépôt du site stable après accord du MJ.
- `outils/coffre.mjs` : lit et écrit un épisode dans une copie du coffre en ligne (`liste`, `sortir`, `deposer`, `chat`). `chat` pose le lien de la discussion Claude de l'épisode (champ `chat` du paquet) : une petite bulle l'ouvre, en haut de la route. L'appli l'affiche sans import, même pendant une séance, dont rien n'est perdu.
- `outils/fabriquer-paquet.mjs` : fabrique un paquet à partir du dossier d'un épisode et des dossiers de fiches.
- `tests/essai.js` : essai de bout en bout en tablette (1280 × 800) et téléphone (390 × 844), avec un paquet donné par `PAQUET=…`.
- `tests/indices.js` : indices, but et présents, avec un épisode inventé.
- `tests/liens.js` : un lien `[[Nom]]` dans chaque sorte de bloc ne casse pas son cadre, en deux tailles d'écran (épisode inventé, et réel si `PAQUET=…`).
- `tests/coffre.js` : coffre en ligne avec un faux GitHub en mémoire (branchement, deux appareils, coupure, copie de secours, images, clé refusée), épisodes inventés.
- `tests/import.js` : import d'un dossier, d'un zip ou de fichiers, fiches manquantes, avec un coffre inventé (et un épisode réel si `PAQUET=…`).
- `tests/images.js` : images et plans (import, vignettes, vue en grand, plan à côté du texte, portrait, manques, sauvegarde, hors ligne), en trois tailles d'écran (épisode et images inventés).
- `tests/confort.js` : sauvegarde et restauration, recherche dans le texte, colonne de droite dégagée du lecteur, changements à la réimportation (épisode inventé, et réel si `PAQUET=…`).
- `tests/campagne.js` : promesses, indices reportés, horloges, états et rappel dans la scène, sur deux épisodes inventés.
- `tests/fil.js` : légendes, factions, objets et déguisements (lecture, onglets, rappel, journal, épisode supprimé), en quatre tailles d'écran (campagne inventée).
- `tests/schema.js` : carte mentale (liens lus, cases séparées, lecteur dégagé, filtres, zoom, fiche), en quatre tailles d'écran (épisode inventé, et réel si `PAQUET=…`).
- `tests/blessures.js` : blessures critiques (table, règles, saisie, combat, voyage, rappels), en quatre tailles d'écran (groupe et table inventés).
- `tests/fort.js` : le fort (note, règles, mille campagnes au hasard, puis tout l'écran), en quatre tailles d'écran à la fois (fort et groupe inventés).
- `tests/calendrier.js` : calendrier (règles, date, temps qui passe, échéances, fêtes, journaux de plusieurs épisodes, recherche, hors séance), en quatre tailles d'écran (campagne inventée).
- `tests/canal.js` : site stable et site de dev côte à côte, données et copies hors ligne séparées.
- `tests/lieux.js` : lieu et trésor improvisés (réserve, note de trésors, garder, recherche, bilan, reprise), en quatre tailles d'écran (épisode et table inventés).
- `tests/voyage.js` : règles du voyage, puis tableau du groupe, jets, incidents, réserves et fin de journée, en cinq tailles d'écran (groupe et tables inventés).
- `tests/rencontres.js` : tables par terrain (lecture, table entière, déjà tirées, combat prérempli, table de l'épisode, import des adversaires), en cinq tailles d'écran (tables inventées).
- `tests/regles.js` : aide-mémoire (contenu, colonne, recherche, bouton du combat), en trois tailles d'écran (épisode inventé).
- `tests/experience.js` : fin de séance (réponses proposées par le journal, absents, totaux, bilan, reprise), en quatre tailles d'écran (groupe inventé).
- `tests/combat.js` : cartes, tour en cours, dégâts, attaque, états et bruits du combat, en trois tailles d'écran (épisode inventé).
- `tests/recits.js` : phrases à raconter en combat (coup, hors combat, attaque), en trois tailles d'écran (épisode inventé).
- `tests/relance.js` : « Ça cale » (sources, branches, morts, remplaçants, journal, reprise), en quatre tailles d'écran (épisode inventé, et réel si `PAQUET=…`).
- `tests/histoire.js` : histoire des PJ (lecture des notes, mots reconnus, repères, « Joué », Fin de séance, Réputation), en quatre tailles d'écran (groupe et épisode inventés, et réel si `PAQUET=…`).
- `tests/carnet.js` : « Étoffer » et envoi de ce qui est né en séance, en quatre tailles d'écran à la fois (épisode inventé, et réel si `PAQUET=…`).
- `tests/chat.js` : bulle vers la discussion Claude de l'épisode (lien, sans lien, mauvais lien, réimport, outil du coffre), en trois tailles d'écran (épisode inventé).
- `tests/relecture.js` : mode « Relire », en trois tailles d'écran (épisode inventé ; `PAQUET=…` pour un vrai).
- `tests/bandeau.js` : bandeau du bas et volet des ambiances, en trois tailles d'écran (épisode inventé).
- `tests/navigateur.js` : ouvre le navigateur des essais ; sur téléphone, les outils rangés derrière « Plus » y sont atteints tout seuls.
- `tests/essai-sons.js` : essai des sons (tiroir, combat, volumes, hors ligne), avec le même paquet.
- `tests/essai-precedemment.js` : essai du « Précédemment » (séances séparées, cadenas, récit collé), avec le même paquet.
- `test/` : la page de test v0 (musique et dossier).
- `test/lecteur-youtube.js` : l'ancien lecteur intégré, gardé pour `test/sons.html`.
- `test/musique.html` : essai de la musique ouverte dans YouTube, à côté de l'appli (départ, bruits, silence).
- `polices/` : Uncial Antiqua (grands titres), Alegreya, Alegreya Sans (licence SIL OFL, fichiers `OFL-*.txt`), pour marcher hors ligne.

## Fabriquer un paquet
```
node outils/fabriquer-paquet.mjs --episode "Épisode N" --dossier "<coffre>/…/Épisode N" \
  --fiches "<coffre>/Général" --boite "<coffre>/…/00.À compléter - Écran du MJ.md" --pj "Nom1,Nom2" --sortie episode-n.json
```
L'appli sait aussi importer directement les notes `.md` : un dossier entier (celui de l'épisode ou tout le coffre), le même en `.zip`, ou des fichiers choisis. Elle garde l'épisode, les fiches qu'il cite (`Analyse.citees`, la même règle que l'outil) et le fil de la campagne (`Fil.concerne`), et propose d'ajouter celles qui manquent. Sans fiche de route, elle reconnaît les scènes (`Analyse.estScene`) et en fait une provisoire, gardée dans l'appli seulement. Les tables qui ne sont pas propres à un épisode (rencontres, incidents, blessures) suivent au prochain épisode importé, avec leurs adversaires.

## Coffre en ligne
Dépôt privé `ecran-mj-donnees` du compte du MJ, ouvert par une clé limitée à ce dépôt (droit « Contents » en écriture), une par appareil. Le site de dev écrit dans `dev/`, le stable dans `stable/`.
- Un fichier par donnée (`paquets`, `paquet/<id>`, `etat/<id>`, `campagne`, `dernier`, `musique`, `verrou`), les images dans `images/<id>/`, et dans `a-part/` ce qui n'a pas pu être fusionné.
- Chaque envoi est un seul commit, refusé si le coffre a changé entre-temps : l'appli relit, puis recommence.
- `verrou` dit quel appareil joue. S'il change de main, l'autre passe en lecture seule.
- Pendant une séance, l'épisode ouvert est copié sous `…/secours/` et ses images dans IndexedDB ; tout est effacé une fois la séance rangée. La clé et le volume des sons restent sur l'appareil.
- `?local` ouvre l'appli sans coffre (utilisé par les essais).

## Sauvegarde (sans coffre)
« Tout sauvegarder » (accueil et fin de séance) télécharge un seul fichier `.json` : tout ce que l'appli garde sous `ecran-mj/` dans la mémoire du navigateur, sauf les répétitions, et les images des épisodes. « Restaurer une sauvegarde » le relit, le vérifie, demande confirmation, puis remet ses épisodes comme ils étaient. Ce fichier contient les notes du MJ : il ne doit jamais être versé ici.

## Règles
- L'appli n'écrit jamais dans le coffre. Le bilan se copie en Markdown.
- Hors ligne, tout marche sauf la musique. L'état de la séance est enregistré à chaque geste.
