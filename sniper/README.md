# Affût, tir et chasse

Jeu 3D de tir de précision en vue subjective, jouable dans le navigateur et hors ligne : ouvrir `index.html`.

- **Sniper** : quatre missions (sentinelles, officier parmi des civils, duel de tireurs, relais radio à 820 m).
- **Chasse** : deux territoires, approche à pied, plan de chasse par espèce ; les animaux voient, entendent et sentent.
- **Stand de tir** : neuf plaques de 100 à 1 000 m, dont une mobile.

La balle est simulée pas à pas : gravité, traînée, vent variable, temps de vol, réglage à 100 m, tourelles en mrad.
La table balistique (touche T) est calculée avec le même modèle. Dérive gyroscopique, altitude et force de Coriolis ne sont pas simulées.

| Fichier | Rôle |
| --- | --- |
| `world.js` | relief, végétation, ciel, eau, camps |
| `creatures.js` | animaux, personnages, cibles, armes |
| `audio.js` | sons synthétisés |
| `missions.js` | scénarios (le fichier à modifier pour en ajouter) |
| `game.js` | balistique, règles, commandes, affichage |
| `three.min.js` | Three.js 0.160 (licence MIT) |

## Rendu et ressources

| Fichier | Rôle |
| --- | --- |
| `nature.js` | Forêt à trois niveaux de détail, herbe, sol, image finale (halo, contraste, netteté) |
| `assets.js` | Arbres, rochers, écorces et feuillages, produits par `outils/bake.js` |
| `assets2.js` | Ciels, sols, matériaux et fusil, produits par `outils/photos.py` |

Crédits : arbres et textures de [ez-tree](https://github.com/dgreenheck/ez-tree), MIT, © 2024 Daniel Greenheck ; ciels, sols, matériaux et fusil de [Poly Haven](https://polyhaven.com), CC0 ; moteur [three.js](https://threejs.org), MIT.
