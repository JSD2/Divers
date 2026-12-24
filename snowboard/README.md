# Grand Versant

Jeu de snowboard, de ski et de surf 3D dans le navigateur, piloté au doigt, en inclinant le téléphone ou au clavier.
Trois modes : course chronométrée, freeride dans une face rocheuse (couloirs à suivre, barres à sauter), et cross contre cinq adversaires avec des coups.
Aucune installation ni compilation : servir ce dossier en HTTPS et ouvrir `index.html`.
Les navigateurs ne donnent accès aux capteurs de mouvement qu'en HTTPS (ou sur `localhost`).

- `js/monde.js` : relief, neige, face rocheuse du freeride, montagnes, ciel
  (le lac gelé, au kilomètre 1, est un vrai miroir : la scène est rendue une seconde fois par une caméra symétrique)
- `js/foret.js` : arbres, rochers, chalets et télésiège
- `js/rider.js` : corps, articulations et matériel du snowboardeur et du skieur
- `js/jeu.js` : capteurs, physique, caméra, neige projetée, son, rendu réaliste, interface
- `js/pieces.js` : casque, masque, visage, gants et chaussures sculptés
- `js/rivaux.js` : mode cross, adversaires, contacts et coups
- Surf : maintenir « Ramer » (Maj) puis toucher « Debout » (espace) au bon moment ; les fenêtres sont dans `DEP`, en tête de `js/surf.js`
- L’inclinaison demande un vrai navigateur (Safari, Chrome) : l’app Claude ne transmet pas les capteurs
- `js/lieux.js` : les cartes. Quatre montagnes (Alpes, Laponie, Glacier, Canyon) et quatre spots (Lagon, Landes, Irlande, Namibie) ; ajouter une entrée et un bouton suffit pour en créer une autre
- `js/surfeur.js` : le surfeur (peau, lycra, short, visage) et sa planche
- `js/vague.js` : la vague et son décor. Une table donne la forme du rouleau ; l'affichage et la physique lisent la même
- `js/surf.js` : surf, tubes, figures, notes sur 10, compétition en trois vagues ou session libre
- `js/three.min.js` : three.js r160 (licence MIT)

| | Téléphone incliné | Tactile | Clavier |
|---|---|---|---|
| Tourner | pencher à gauche ou à droite | glisser le doigt | flèches gauche, droite |
| Accélérer, freiner | basculer vers l'avant, vers soi | glisser vers le haut, le bas | flèches haut, bas |
| Sauter (maintenir pour charger) | toucher l'écran | bouton Saut | espace |
| Grab en l'air | maintenir le doigt | maintenir Saut | maintenir espace |
| Rotation en l'air | pencher fort | glisser | flèches |
| Frapper (cross) | bouton Coup | bouton Coup | X |
| Pousser (consomme du souffle) | bouton Pousser | bouton Pousser | Maj |

En surf : droite pour monter vers la lèvre, gauche pour redescendre, bas (ou basculer vers soi) pour ralentir et se laisser rattraper par le tube.
Près de la lèvre, Saut fait décoller. Pousser relance la planche.
