'use strict';
// Scénarios. Les positions des camps sont relatives au centre du camp (z positif = vers le tireur).
const campHumans = (c, list) => list.map(h => ({ ...h, ...['path', 'exit', 'hide'].reduce((o, k) => h[k] ? { ...o, [k]: h[k].map(p => [p[0] + c.x, p[1] + c.z]) } : o, {}), cover: h.cover && [h.cover[0] + c.x, h.cover[1] + c.z] }));

const MISSIONS = {
  sniper: [
    {
      id: 's1', nom: 'Avant-poste', lieu: 'Alpages, matin clair', dist: 310, brief: 'Trois sentinelles tiennent le col. Neutralisez-les avant qu’elles ne vous localisent.', balles: 12, vent: 2.4,
      world: { biome: 'alpin', seed: 21, wood: .05, perch: { x: 0, z: 155, rise: 30 }, camp: { x: 0, z: -155, r: 42, build(a) { a.cabin(-13, -9, 8, 6, .25); a.cabin(11, -15, 7, 5.5, -.35, 'beton', '#b7b2a6'); a.tower(22, 2); a.tent(-2, -14, 0); a.crates(-5, 5, .3); a.crates(9, 6, -.4, 4); a.drums(3, -7); a.truck(-24, 1, .7); a.mast(4, -26); a.sandbags(0, 13, 0, 5); a.fence([[-34, 14], [-18, 22], [6, 25], [30, 18], [36, -4]]); } } },
      humains: [{ role: 'sentinelle', path: [[-14, 9], [4, 17], [17, 10]], cover: [-5, 3.6] }, { role: 'sentinelle', path: [[22, 2]], base: 6.48, look: 0, stand: 1 }, { role: 'sentinelle', path: [[-19, -1], [-7, 1]], cover: [9, 4.6], stand: 1 }], but: 'tous', objectif: 'Neutraliser les 3 sentinelles',
    },
    {
      id: 's2', nom: 'Le béret rouge', lieu: 'Scierie, fin d’après-midi', dist: 460, brief: 'Un officier au béret rouge inspecte la scierie, parmi des techniciens civils en orange. Lui seul est visé. Au premier coup manqué, il fuit vers son camion.', balles: 8, vent: 3.6,
      world: { biome: 'crepuscule', seed: 34, wood: .08, perch: { x: 0, z: 230, rise: 44 }, camp: { x: 0, z: -230, r: 48, build(a) { a.cabin(-4, -18, 14, 8, 0); a.cabin(-25, -8, 7, 6, .5); a.crates(-12, 3, .1, 4); a.crates(12, 1, -.2, 4); a.crates(2, 9, .5); a.drums(-20, 6); a.truck(28, -4, -.5); a.truck(20, -17, 1.4, '#7c3b2b'); a.fence([[-38, 16], [-12, 24], [16, 24], [38, 14]]); a.mast(-14, -30, 13); a.wall(12, -13, 9, 2.4, .2); } } },
      humains: [{ role: 'officier', cible: 1, path: [[-6, 5], [6, 4], [14, 6], [-1, -4], [-15, 8]], exit: [[-9, 9], [3, 12], [13, 8], [24.5, 1]] }, { role: 'garde', path: [[-10, 11], [8, 14]], cover: [2, 7.6] }, { role: 'garde', path: [[23, 3], [17, 10]], cover: [12, -.4], stand: 1 }, { role: 'civil', path: [[-14, 5]], look: 2.8, work: 1, hide: [[-16, -22]] }, { role: 'civil', path: [[9.5, 3], [-2, 0]], hide: [[8, -24]] }, { role: 'civil', path: [[-21, 9], [-17, 12]], work: 1, hide: [[-28, -16]] }], but: 'cible', objectif: 'Neutraliser l’officier, aucun civil touché',
    },
    {
      id: 's3', nom: 'Duel dans la neige', lieu: 'Ruines, plein hiver', dist: 540, brief: 'Un tireur adverse vous cherche depuis les ruines. Repérez l’éclat de sa lunette. Il change de position après chaque tir.', balles: 10, vent: 4.4,
      world: { biome: 'hiver', seed: 58, wood: .02, perch: { x: 0, z: 270, rise: 40 }, camp: { x: 0, z: -270, r: 52, build(a) { a.ruin(-22, 0, .2); a.ruin(6, -8, -.3); a.ruin(27, 4, .5); a.wall(-6, 8, 6, 1, .1); a.wall(14, 13, 7, 1.1, -.2); a.sandbags(-32, 14, .3, 4); a.truck(-4, -22, 1.2, '#7d8283'); a.crates(38, 8, .3); } } },
      humains: [{ role: 'tireur', cible: 1, state: 'duel', shootT: 14, rate: 13, path: [[-6, 7], [14, 11.8], [-32, 12.8], [31, 6], [-20, 2]] }], but: 'cible', objectif: 'Neutraliser le tireur adverse',
    },
    {
      id: 's4', nom: 'Le relais', lieu: 'Crête radio, longue distance', dist: 820, brief: 'Trois boîtiers de relais à voyant rouge, à plus de 800 mètres. Objectif purement matériel : prenez votre temps, lisez le vent.', balles: 15, vent: 4.2, arme: 'r338',
      world: { biome: 'alpin', seed: 77, wood: .04, perch: { x: 0, z: 410, rise: 62 }, camp: { x: 0, z: -410, r: 46, build(a) { a.cabin(0, -16, 9, 6, 0, 'beton', '#bcb8ad'); a.mast(-14, -12, 22); a.mast(16, -14, 18); a.fence([[-34, 14], [0, 22], [34, 14]]); a.crates(-22, 2, .4); a.drums(9, -6); } } },
      relais: [[-9, 4], [4, 9], [18, 1]], humains: [], but: 'relais', objectif: 'Mettre hors service les 3 boîtiers',
    },
  ],
  chasse: [
    {
      id: 'c1', nom: 'Brame d’automne', lieu: 'Plaine, étang et chênaie', dist: 200, brief: 'Approchez à bon vent. Bracelets : un cerf, un chevreuil, deux sangliers. Biches et renards sont hors plan de chasse.', balles: 15, vent: 2.2, brame: 1,
      world: { biome: 'automne', seed: 12, wood: -.02, perch: { x: 0, z: 330 }, lake: { x: -120, z: 60, r: 85 } },
      plan: { cerf: 1, chevreuil: 1, sanglier: 2 }, faune: [['cerf', 1, 'biche', 4], ['cerf', 1, 'biche', 3], ['chevreuil', 3], ['chevreuil', 2], ['sanglier', 5], ['sanglier', 3], ['renard', 1]],
    },
    {
      id: 'c2', nom: 'Vallée blanche', lieu: 'Haute vallée enneigée', dist: 280, brief: 'Tirs plus longs, vent plus fort, peu de couvert. Bracelets : deux chamois et un cerf. Le loup est protégé.', balles: 12, vent: 4.6,
      world: { biome: 'hiver', seed: 91, wood: -.05, perch: { x: 40, z: 360 } },
      plan: { chamois: 2, cerf: 1 }, faune: [['chamois', 4], ['chamois', 3], ['cerf', 1, 'biche', 2], ['cerf', 1], ['loup', 2], ['renard', 1]],
    },
  ],
  stand: [
    {
      id: 't1', nom: 'Stand de réglage', lieu: 'De 100 à 1 000 mètres', dist: 1000, brief: 'Neuf plaques d’acier, dont une mobile. L’endroit idéal pour apprendre la chute de la balle et la dérive due au vent.', balles: 40, vent: 3,
      world: { biome: 'alpin', seed: 44, wood: .1, perch: { x: 0, z: 540, rise: 46 }, camp: { x: 0, z: -500, r: 40, fill: 1 } },
      plaques: [[100, -6, .15], [200, 7, .2], [300, -9, .25], [400, 9, .3], [500, -11, .35], [600, 13, .4], [800, -14, .5], [1000, 10, .6], [350, 0, .3, [7, .5]]],
    },
  ],
};
