# Affût, tir et chasse

Jeu 3D de tir de précision en vue subjective, jouable dans le navigateur et hors ligne : ouvrir `index.html`.

- **Sniper** : quatre missions (sentinelles, officier parmi des civils, duel de tireurs, relais radio à 820 m).
- **Chasse** : sept territoires, approche à pied, plan de chasse par espèce ; les animaux voient, entendent et sentent.
- **Stand de tir** : neuf plaques de 100 à 1 000 m, dont une mobile.

Chaque mission de sniper et le stand se jouent sur huit cartes au choix : alpages, chênaie d’automne, vallée du soir, vallée blanche, gorges arides, lande d’orage, aube brumeuse, nuit de lune. Relief, végétation, lumière et vent changent ; le record est tenu par carte.

En « Assisté », les cibles visibles sont signalées par un repère. En « Réaliste », il faut les chercher aux jumelles ; un tireur adverse se trahit par son coup de feu.

La balle est simulée pas à pas : gravité, traînée, vent variable, temps de vol, réglage à 100 m, tourelles en mrad.
La table balistique (touche T) est calculée avec le même modèle. Dérive gyroscopique, altitude et force de Coriolis ne sont pas simulées.

Un seul fichier à emporter : `python3 outils/compiler.py affut.html` réunit code, images et polices ([Saira](https://fonts.google.com/specimen/Saira), OFL) en une page de 16 Mo, jouable sans connexion.

| Fichier | Rôle |
| --- | --- |
| `world.js` | relief, végétation, ciel, eau, camps |
| `creatures.js` | animaux, personnages, cibles, armes |
| `audio.js` | sons synthétisés |
| `missions.js` | scénarios et cartes (`CARTES` ; le fichier à modifier pour en ajouter) |
| `game.js` | balistique, règles, commandes, affichage |
| `three.min.js` | Three.js 0.160 (licence MIT) |

## Rendu et ressources

| Fichier | Rôle |
| --- | --- |
| `nature.js` | Forêt à trois niveaux de détail, herbe, sol, image finale (halo, contraste, netteté) |
| `assets.js` | Arbres, rochers, écorces et feuillages, produits par `outils/bake.js` |
| `assets2.js` | Ciels, sols, matériaux et fusil, produits par `outils/photos.py` |
| `assets3.js` | Animaux et corps humain articulés, produits par `outils/betes.html` puis `outils/humain.py` |
| `assets4.js` | Ciels, sol aride et vignettes des cartes, produits par `outils/cartes.py` |
| `assets5.js` | Mains en mitaines et avant-bras de la vue subjective (MakeHuman, CC0), produits par `outils/fusil.js` puis `outils/mains.py` (scipy requis), qui calcule la prise au contact du fusil |
| `vivant.js` | Animation des animaux et des personnages, pelage, tenue de l'arme |

Crédits : arbres et textures de [ez-tree](https://github.com/dgreenheck/ez-tree), MIT, © 2024 Daniel Greenheck ; ciels, sols, matériaux et fusil de [Poly Haven](https://polyhaven.com), CC0  ; animaux articulés de [Quaternius](https://quaternius.com), CC0, remodelés par espèce ; corps humain de [MakeHuman](https://static.makehumancommunity.org), CC0 ; moteur [three.js](https://threejs.org), MIT.
