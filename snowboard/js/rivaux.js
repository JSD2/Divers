/* Le cross : cinq adversaires pilotés par l'ordinateur, contacts et coups.
   Un rival hérite de `jeu` : même physique, même corps, mais ses propres commandes. */
const NIVEAUX = { // vitesse, envie de frapper (par seconde), dégâts, élastique
  facile: { fac: 1.22, tuck: .10, rage: .35, mal: .24 }, normal: { fac: 1.06, tuck: .40, rage: 1, mal: .33 }, dur: { fac: .97, tuck: .75, rage: 1.9, mal: .42 }
};
const NOMS = ['Zélie', 'Marco', 'Ingrid', 'Noa', 'Tomas'];

function rival(i) {
  const r = Object.create(jeu); r.joueur = false; r.nom = NOMS[i]; r.id = i; r.inp = { steer: 0, pitch: 0, jump: false };
  for (const k of ['p', 'v', 'n', 'up', 'tumble']) r[k] = new V3(); r.disc = i % 2 ? 'snow' : 'ski';
  r.rider = new Rider(jeu.s, { ski: r.disc === 'ski', tenue: TENUES[i + 1], h: .026 }); r.rider.setEnv(jeu.monde.env); r.trace = new Trace(jeu.s, 260);
  r.arrivee = function () { this.fini = true; this.tps = this.chrono; };
  r.montre = function (dt) { // les rivaux loin de la caméra ne sont ni animés ni dessinés
    const z = jeu.p.z - this.p.z, on = z > -14 && z < 170; this.rider.g.visible = on; if (!on) return; this.dessine(dt); if (jeu.cam.position.distanceTo(this.p) < 2.7) this.rider.g.visible = false; // ne pas boucher la vue
    if (jeu.gel <= 0 && z < 60) this.effets(dt);
  };
  r.pense = function (dt) {
    const N = NIVEAUX[jeu.niv], d = -this.p.z, vit = this.v.length(), w = pisteW(d), ec = d + jeu.p.z; // avance sur le joueur
    if ((this.idee -= dt) < 0) { this.idee = 1.2 + Math.random() * 2.2; this.voie = (Math.random() * 2 - 1) * .62; this.chasse = Math.random() < N.rage * .6 && Math.abs(ec) < 9; }
    let voie = this.voie; if (this.chasse && Math.abs(ec) < 9) voie = clamp((jeu.p.x - pisteX(-jeu.p.z)) / w, -.8, .8);
    // coupe légèrement à l'intérieur du virage
    const la = 9 + vit * .75, D = d + la, s = CX ? Math.sin((d + la) * .022) : 0; voie = clamp(voie - s * .22, -.8, .8);
    const a = Math.atan2(pisteX(D) + voie * w - this.p.x, la);
    this.inp.steer = this.sol ? clamp((a - this.pente(d)) / 1.28, -1, 1) : 0; this.inp.pitch = this.sol ? N.tuck * this.forme : 0;
    this.fac = N.fac * (1 + clamp(ec * .006, -.16, .30)); // élastique : personne ne s'envole, personne n'est semé
    if (this.cd <= 0 && !this.crash && !this.fini && this.sol) { const t = this.cible(); if (t && this.chrono > 3 && !(t === jeu && jeu.garde > 0) && Math.random() < N.rage * dt * (t === jeu ? 1.5 : .6)) this.frappe(); }
  };
  return r;
}

Object.assign(jeu, {
  tous() { return [jeu, ...jeu.rivaux]; },
  cacheRivaux() { for (const r of this.rivaux) { r.rider.g.visible = false; r.trace.m.visible = false; } this.actifs = false; },
  grille() { // alignement au départ
    if (this.mode !== 'cross') { this.cacheRivaux(); this.gel = 0; return this.depart(); }
    if (!this.rivaux.length) for (let i = 0; i < 5; i++) this.rivaux.push(rival(i));
    const pl = [0, 1, 3, 4, 5]; this.depart((2 - 2.5) * 2.7);
    this.rivaux.forEach((r, i) => { r.fini = false; r.depart((pl[i] - 2.5) * 2.7); r.idee = 1.5; r.voie = (pl[i] - 2.5) / 5; r.forme = .75 + Math.random() * .5; r.chasse = false; r.trace.m.visible = true; });
    this.actifs = true; this.garde = 0; this.gel = 3.4; this.dernier = 9;
  },
  rang() { const c = this.classe(); return c.indexOf(jeu) + 1; },
  classe() { return this.tous().sort((a, b) => a.fini && b.fini ? a.tps - b.tps : a.fini ? -1 : b.fini ? 1 : a.p.z - b.p.z); },
  course(dt) {
    if (!this.actifs) return;
    if (this.gel > 0) { this.gel -= dt; const n = Math.ceil(this.gel); if (n !== this.dernier && n < 4) { this.dernier = n; dire(n > 0 ? String(n) : 'Partez !'); son.hit(n > 0 ? .5 : 1, n > 0 ? 700 : 1500); if (n <= 0) for (const c of this.tous()) c.v.addScaledVector(new V3(0, -.3, -1), 3 + Math.random() * .6); } return; }
    this.garde -= dt; for (const c of this.tous()) { c.cd -= dt; c.hitT -= dt; c.stun -= dt; if (!c.crash) c.eq = Math.min(1, c.eq + dt * .07); }
    for (const r of this.rivaux) { r.pense(dt); r.phys(dt / 2); r.phys(dt / 2); }
    // contacts d'épaule
    const T = this.tous(); for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
      const a = T[i], b = T[j]; if (a.crash || b.crash || Math.abs(a.p.y - b.p.y) > 1.2) continue; const dx = b.p.x - a.p.x, dz = b.p.z - a.p.z, q = Math.hypot(dx, dz * .7); if (q > .85) continue;
      const s = Math.sign(dx || Math.random() - .5), m = (.85 - q) / 2, choc = Math.abs(a.v.x - b.v.x); a.p.x -= s * m; b.p.x += s * m; a.push = -s * Math.max(1.2, choc * .5); b.push = s * Math.max(1.2, choc * .5);
      if (choc > 2.5 && a.stun <= 0 && b.stun <= 0) { for (const c of [a, b]) { c.stun = .35; c.eq -= .10; } if (a === jeu) { son.hit(.5, 300); navigator.vibrate?.(20); } for (const c of [a, b]) if (c.eq <= 0) this.tombe(c, null); }
    }
  },
  cible() { // le plus proche à portée de bras
    let m = null, q = 9; for (const c of jeu.tous()) { if (c === this || c.crash || c.fini) continue; const dx = Math.abs(c.p.x - this.p.x), dz = Math.abs(c.p.z - this.p.z); if (dx < 2.2 && dz < 2 && Math.abs(c.p.y - this.p.y) < 1.3 && dx + dz < q) { q = dx + dz; m = c; } } return m;
  },
  frappe() {
    if (this.etat !== 'jeu' || this.mode !== 'cross' || this.cd > 0 || this.crash || jeu.gel > 0 || this.fini) return; this.cd = this.joueur ? .65 : 1.3; this.hitT = .28;
    const c = this.cible(); if (!c) { this.hitS = this.inp.steer < 0 ? -1 : 1; if (this.joueur) son.hit(.12, 2200); return; }
    const s = Math.sign(c.p.x - this.p.x) || 1, N = NIVEAUX[jeu.niv]; this.hitS = s; c.push = s * 5.5; c.stun = .45; this.push = -s * .8;
    c.eq -= c === jeu ? N.mal : this.joueur ? .42 : .22; for (let i = 0; i < 10; i++) this.spray.emit(c.p.x, c.p.y + 1, c.p.z, c.v.x + (Math.random() - .5) * 4, 1 + Math.random() * 2, c.v.z + (Math.random() - .5) * 4, .05 + Math.random() * .08, .5, .8);
    if (this.joueur || c === jeu) { son.hit(.9, 260); navigator.vibrate?.(c === jeu ? 60 : 25); }
    if (c === jeu) jeu.garde = jeu.niv === 'dur' ? 1.3 : 2.2; // un répit entre deux coups reçus
    if (c.eq <= 0) this.tombe(c, this); else if (c === jeu) dire(`${this.nom} vous frappe`); else if (this.joueur) dire('Touché');
  },
  tombe(c, par) {
    c.eq = 0; if (c === jeu) return c.chute(par ? `${par.nom} vous fait tomber` : 'Déséquilibré'); c.chute(''); if (par === jeu) this.points.call(jeu, 200, `${c.nom} au tapis`);
  }
});
function classement() {
  $('cla').replaceChildren(...jeu.classe().map((c, i) => { const l = document.createElement('li'), a = document.createElement('span'), b = document.createElement('span'); if (c === jeu) l.className = 'moi'; a.textContent = `${i + 1}. ${c.nom}`; b.textContent = c.fini ? temps(c.tps) : 'en course'; l.append(a, b); return l; }));
}
setTimeout(() => jeu.init(), 30);
