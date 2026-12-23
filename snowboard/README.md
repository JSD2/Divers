# Grand Versant

Jeu de snowboard 3D dans le navigateur, piloté en inclinant le téléphone (ou au doigt, ou au clavier).
Aucune installation ni compilation : servir ce dossier en HTTPS et ouvrir `index.html`.
Les navigateurs ne donnent accès aux capteurs de mouvement qu'en HTTPS (ou sur `localhost`).

- `js/monde.js` : relief, neige, forêt, montagnes, ciel, télésiège
- `js/rider.js` : corps, articulations et planche du snowboardeur
- `js/jeu.js` : capteurs, physique, caméra, neige projetée, son, interface
- `js/three.min.js` : three.js r160 (licence MIT)

| | Téléphone incliné | Tactile | Clavier |
|---|---|---|---|
| Tourner | pencher à gauche ou à droite | glisser le doigt | flèches gauche, droite |
| Accélérer, freiner | basculer vers l'avant, vers soi | glisser vers le haut, le bas | flèches haut, bas |
| Sauter (maintenir pour charger) | toucher l'écran | bouton Saut | espace |
| Grab en l'air | maintenir le doigt | maintenir Saut | maintenir espace |
| Rotation en l'air | pencher fort | glisser | flèches |
