'use strict';
const $ = id => document.getElementById(id);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('affut.' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('affut.' + k, JSON.stringify(v)); } catch (e) { } } };
const fr = (n, d = 0) => n.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const G9 = 9.81, BASE_FOV = 62, EYE = [1.68, 1.05, .42], STANCES = ['Debout', 'Accroupi', 'Couché'];

const renderer = new THREE.WebGLRenderer({ canvas: $('vue'), antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NoToneMapping; Post.init(); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(BASE_FOV, 1, .22, 9000); scene.add(camera); camera.rotation.order = 'YXZ';
const hud = $('viseur'), hx = hud.getContext('2d'); let W = 1, H = 1, pr = 1, maxPr = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2);
initTextures();

const player = { pos: V3(), yaw: 0, pitch: 0, stance: 0, eyeH: EYE[0], speed: 0, vel: V3(), hp: 100, breath: 1, tired: 0, holding: false, eye() { return V3(this.pos.x, this.pos.y + this.eyeH, this.pos.z); } };
const G = window.Affut = {
  scene, player, wind: V3(), windBase: V3(), state: 'menu', animals: [], humans: [], plates: [], relays: [], bullets: [], parts: [], located: 0, time: 0, scale: 1,
  puff(at, col, size, n) { for (let i = 0; i < n; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.puff, color: col, transparent: true, opacity: .75, depthWrite: false })); m.position.copy(at); m.scale.setScalar(size * .3); scene.add(m); this.parts.push({ m, t: 0, life: .5 + Math.random() * .9, s: size * (.7 + Math.random()), v: V3((Math.random() - .5) * size * 3, Math.random() * size * 4, (Math.random() - .5) * size * 3) }); } },
  // minuterie en temps de jeu : suit la pause et le ralenti
  queue: [], later(f, ms) { this.queue.push([this.time + ms / 1000, f]); }, runQueue() { const q = this.queue.filter(x => x[0] <= this.time); if (q.length) { this.queue = this.queue.filter(x => x[0] > this.time); for (const x of q) x[1](); } },
  blood(p) { if (this.decals.length > 260) return; const s = .07 + Math.random() * .13, m = new THREE.Mesh(bloodG, bloodM), x = p.x + (Math.random() - .5) * .5, z = p.z + (Math.random() - .5) * .5; m.position.set(x, world.height(x, z) + .025, z); m.scale.setScalar(s); m.rotation.x = -Math.PI / 2; scene.add(m); this.decals.push(m); }, decals: [],
};
const bloodG = new THREE.CircleGeometry(1, 9), bloodM = new THREE.MeshLambertMaterial({ color: '#5a1212', polygonOffset: true, polygonOffsetFactor: -2 });
let world, mission, mode = store.get('mode', 'chasse'), diff = store.get('diff', 'assiste'), weapon = WEAPONS.r308, rifle, env, bulletCamOn = store.get('ralenti', true);
const pick = store.get('choix', {}), gunPick = store.get('armes', { sniper: 'r308', chasse: 'r300', stand: 'r308' });
const S = { ads: 0, aim: false, bino: false, zoom: 6, elev: 0, wind: 0, ammo: 0, reserve: 0, cycle: 0, reload: 0, range: 0, rangeT: 0, rangeOn: null, rangeDir: null, rangeFlash: 0, recoil: 0, recoilV: 0, kick: 0, swayX: 0, swayY: 0, shake: 0, cam: null, t: 0, log: [], step: 0, heart: 0 };

// ---------- Balistique ----------
const bV = V3(), bR = V3();
function flight(b, dt, wind, g = G9) { bR.copy(b.v).sub(wind); const k = weapon.k * bR.length(); b.v.addScaledVector(bR, -k * dt); b.v.y -= g * dt; b.p.addScaledVector(b.v, dt); b.t += dt; }
let zeroPitch = 0;
function solve(d, cross = 0, pitch = 0) {
  const b = { p: V3(), v: V3(0, Math.sin(zeroPitch), -Math.cos(zeroPitch)).multiplyScalar(weapon.v0), t: 0 }, w = V3(cross, 0, 0), g = G9 * Math.cos(pitch); while (-b.p.z < d && b.t < 5) flight(b, .002, w, g);
  return { up: -b.p.y / d * 1000, left: b.p.x / d * 1000, t: b.t, v: b.v.length() };
}
function setWeapon(w) { weapon = w; zeroPitch = 0; const s = solve(100); zeroPitch = s.up / 1000; if (rifle) camera.remove(rifle); rifle = buildRifle(w); camera.add(rifle); S.zoom = w.zoom[0] + (w.zoom[1] - w.zoom[0]) * .5 | 0; }
function crossWind() { return G.wind.x * Math.cos(player.yaw) - G.wind.z * Math.sin(player.yaw); }
const actors = () => [...G.animals, ...G.humans, ...G.plates, ...G.relays];
function trace(a, b) { let h = world.hitStatic(a, b); for (const o of actors()) { if (!o.alive && !(o instanceof Plate)) continue; const q = o.hitTest(a, b); if (q && (!h || q.t < h.t)) h = q; } return h; }

function fire() {
  if (G.state !== 'jeu' || S.cam || S.bino || S.cycle > 0 || S.reload > 0) return; if (!S.ammo) { Snd.dry(); toast('Chargeur vide : rechargez', 1.5); return; }
  S.ammo--; S.shots++; S.cycle = S.ammo ? 1.25 : .4; Snd.shot(weapon.recul); G.later(() => S.ammo && Snd.bolt(), 420);
  camera.updateMatrixWorld(); const el = zeroPitch + S.elev / 1000, az = S.wind / 1000, spread = S.ads > .9 ? .00008 : .012, d = V3(Math.sin(az) + (Math.random() - .5) * spread, Math.sin(el) + (Math.random() - .5) * spread, -Math.cos(el)).normalize().transformDirection(camera.matrixWorld);
  const b = { p: camera.getWorldPosition(V3()), v: d.multiplyScalar(weapon.v0), t: 0, from: player.eye(), prev: V3() }; b.start = b.p.clone(); G.bullets.push(b);
  // prédiction pour la caméra au ralenti
  if (bulletCamOn && S.ads > .9) { const q = { p: b.p.clone(), v: b.v.clone(), t: 0 }, prev = V3(); let hit = null; while (q.t < 2.8 && !hit) { prev.copy(q.p); for (let i = 0; i < 4; i++) flight(q, .003, G.wind); hit = trace(prev, q.p); } if (hit && hit.actor && !(hit.actor instanceof Plate) && b.p.distanceTo(q.p) > 90) { b.mesh = bulletMesh(); scene.add(b.mesh); S.cam = { b, total: q.t, hold: 0 }; } }
  S.recoilV = weapon.recul * (player.stance === 2 ? .75 : player.stance === 1 ? .95 : 1.25); S.kick = 1; player.breath = Math.max(0, player.breath - .06);
  const mz = b.p.clone().addScaledVector(d.clone().normalize(), 1.1); if (S.ads < .5) G.puff(mz, '#d8d2c6', .3, 4);
  for (const a of G.animals) { const ds = a.pos.distanceTo(player.pos); if (a.alive && ds < 650) G.later(() => { if (a.alive && G.animals.includes(a)) { if (ds < 330 || Math.random() < .5) a.scare(player.pos, .9); else { a.state = 'alerte'; a.wait = 6; a.alarm = .7; } } }, ds / 343 * 1000 + 250 + Math.random() * 500); }
  if (G.humans.length) { const far = player.pos.distanceTo(S.lastPos || V3(1e4)) > 28; G.located = clamp((far ? G.located * .4 : G.located) + (mission.dist > 500 ? .24 : .3) * (watched() ? 1 : .35), 0, 1); S.lastPos = player.pos.clone(); }
}
function bulletMesh() { const g = new Geo(); g.loft([[0, -.016, .0039, .0039], [0, 0, .0039, .0039], [0, .008, .0034, .0034], [0, .017, .0008, .0008]], { top: '#b8733a', seg: 16 }); const m = new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .8, roughness: .32, envMap: env.texture })); m.scale.setScalar(5); return m; }
function updateBullets(dt) {
  for (let i = G.bullets.length - 1; i >= 0; i--) {
    const b = G.bullets[i]; let left = dt, done = false;
    while (left > 1e-6 && !done) {
      b.prev.copy(b.p); let u = Math.min(left, .012), n = Math.ceil(u / .003); left -= u; for (let k = 0; k < n; k++) flight(b, u / n, G.wind);
      const h = trace(b.prev, b.p);
      if (h) { done = true; const at = b.prev.clone().lerp(b.p, h.t), dist = b.start.distanceTo(at), sp = b.v.length(), info = { at, dist, t: b.t, v: sp, e: .5 * weapon.m / 1000 * sp * sp }; b.p.copy(at); S.lastInfo = info;
        if (h.actor) { S.hits++; Snd.impact(h.actor instanceof Animal || h.actor instanceof Human ? 'chair' : h.zone, dist); h.actor.hit(h.zone, info); if (h.actor.alive && h.actor instanceof Animal) { toast(`${h.actor.S.nom} blessé, pas encore compté : tirez à nouveau`, 5, true); objectives(); } }
        else { Snd.impact(h.kind, dist); const c = { terre: world.B.snow === 1 ? '#eef2f6' : world.B.dirt, eau: '#dfe9ee', tronc: '#8a6a48', bois: '#a78a62', beton: '#c8c4ba', metal: '#ffcf8a', toile: '#8d8a68' }[h.kind]; G.puff(at, c, h.kind === 'terre' || h.kind === 'eau' ? .55 : .3, 7); splash(at, dist); }
        for (const o of G.humans) if (o.alive && o.pos.distanceTo(at) < 75) G.later(() => G.humans.includes(o) && o.alert(), 700 + Math.random() * 1500);
      } else if (b.t > 4 || Math.abs(b.p.x) > 1500 || Math.abs(b.p.z) > 1500) done = true;
    }
    if (b.mesh) { b.mesh.position.copy(b.p); b.mesh.lookAt(b.p.clone().add(b.v)); b.mesh.rotateZ(b.t * 900); }
    if (done) { G.bullets.splice(i, 1); if (b.mesh) scene.remove(b.mesh); if (S.cam && S.cam.b === b) { S.cam.hold = 1.7; S.cam.at = b.p.clone(); } }
  }
}
// l'observateur annonce l'écart par rapport à la cible la plus proche
function splash(at, dist) {
  let best = null, bd = 9; for (const o of actors()) { if (!o.alive) continue; const c = o.center ? o.center() : o.pos, d = c.distanceTo(at); if (d < bd) { bd = d; best = c; } } if (!best || diff !== 'assiste') return;
  const e = player.eye(), t = best.clone().sub(e), a = at.clone().sub(e), dy = (a.y / Math.hypot(a.x, a.z) - t.y / Math.hypot(t.x, t.z)) * 1000, dx = -ang(Math.atan2(a.x, a.z) - Math.atan2(t.x, t.z)) * 1000, q = [];
  if (Math.abs(dy) > .15) q.push(`${fr(Math.abs(dy), 1)} ${dy > 0 ? 'trop haut' : 'trop bas'}`); if (Math.abs(dx) > .15) q.push(`${fr(Math.abs(dx), 1)} trop à ${dx > 0 ? 'droite' : 'gauche'}`); if (q.length) toast('Observateur : ' + q.join(', ') + ' (mrad)', 4);
}

// ---------- Événements de partie ----------
const ZONES = { coeur: ['cœur-poumons', 100], epaule: ['épaule', 80], cou: ['cou', 75], tete: ['tête', 70], corps: ['abdomen', 40], patte: ['patte', 20], torse: ['torse', 100], jambe: ['jambe', 60], bras: ['bras', 60] };
function record(txt, pts, info, bad) { S.score += pts; S.log.push({ txt, pts, bad, det: info ? `${fr(info.dist)} m · ${fr(info.t, 2)} s de vol · ${fr(info.e)} J` : '' }); toast(`${txt}${info ? ` à ${fr(info.dist)} m` : ''} · ${pts >= 0 ? '+' : ''}${pts}`, 4.5, bad); objectives(); }
G.onAnimalDown = a => {
  const z = ZONES[a.zone] || ZONES.corps, left = mission.plan && mission.plan[a.kind] ? mission.plan[a.kind] - (S.bag[a.kind] || 0) : 0; S.bag[a.kind] = (S.bag[a.kind] || 0) + 1;
  if (left > 0) record(`${a.label}, ${z[0]}`, z[1] + Math.round(a.info.dist / 5) + a.points * 5, a.info), toast(`Mort : ${a.label}, ${z[0]} · compté ${S.bag[a.kind]}/${mission.plan[a.kind]}`, 5); else { S.faults++; record(`${a.label} hors plan de chasse`, -150, a.info, true); if (S.faults >= 2) return finish(false, 'Permis suspendu : deux animaux tirés hors plan de chasse.'); }
  if (Object.keys(mission.plan).every(k => (S.bag[k] || 0) >= mission.plan[k])) finish(true, 'Plan de chasse réalisé.', 3.5);
};
G.onHumanDown = h => {
  if (h.R.civil) { record('Civil touché', -500, h.info, true); return finish(false, 'Un civil a été touché.', 2); } const z = ZONES[h.zone]; record(`${h.R.nom}, ${z[0]}`, (h.cible || mission.but === 'tous' ? 150 : 30) + (h.zone === 'tete' ? 50 : 0) + Math.round(h.info.dist / 5), h.info);
  if (mission.but === 'tous' ? G.humans.every(x => !x.alive) : h.cible) finish(true, 'Objectif atteint.', 3);
};
G.onEscape = h => { if (h.gone) return; h.gone = true; h.g.visible = false; finish(false, 'L’officier a pris la fuite.', 1); };
G.onRelay = r => { record(`${r.label} hors service`, 150 + Math.round(r.info.dist / 5), r.info); if (G.relays.every(x => !x.alive)) finish(true, 'Le relais est muet.', 3); };
G.onPlate = (p, info) => { const c = info.off / (p.r * 100), pts = c < .33 ? 100 : c < .7 ? 70 : 50; const k = p.done ? 5 : Math.round(pts * (p.move ? 1.5 : 1)); p.done = true; record(`${p.label}, à ${fr(info.off)} cm du centre`, k, info); if (G.plates.every(x => x.done)) finish(true, 'Toutes les plaques ont sonné.', 3); };
// Repérage : il monte quand un garde vous voit bouger, il retombe vite à couvert et lentement si vous restez couché sans bouger.
const watched = () => G.humans.some(h => { if (!h.alive || !h.R.gun) return false; h.look4(); return h.seeLow || h.seeHigh; });
function spotting(dt) {
  if (!G.humans.length) return; const seen = G.humans.some(h => h.alive && h.R.gun && (h.state === 'alerte' || h.state === 'duel' || h.state === 'bouge') && h.sees); S.hidden = seen ? 0 : (S.hidden || 0) + dt;
  const move = player.speed > .4, r = !seen ? -.14 : player.stance === 2 && !move ? -.03 : [.05, .025, .012][player.stance] * (move ? 2 : 1) * clamp(350 / mission.dist, .5, 1.3); if (r < 0 || seen) G.located = clamp(G.located + r * dt, seen && r < 0 && G.humans.some(h => h.role === 'tireur' && h.alive) ? Math.min(G.located, .45) : 0, 1);
}
G.enemyShot = h => {
  const e = player.eye(), a = h.pos.clone().add(V3(0, h.kneel > .5 ? 1.05 : 1.55, 0)), d = a.distanceTo(e), pan = Math.sin(ang(Math.atan2(-(a.x - e.x), -(a.z - e.z)) - player.yaw)) * -.8, sn = h.role === 'tireur'; h.shotT = 9; const mz = a.clone().add(V3(Math.sin(h.yaw) * 1.05, .1, Math.cos(h.yaw) * 1.05)); G.puff(mz, '#d8d2c6', 1.5, 7);
  { const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.puff, color: new THREE.Color(14, 9, 4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); f.position.copy(mz); f.scale.setScalar(1.3); scene.add(f); G.parts.push({ m: f, t: 0, life: .13, s: 1.6, v: V3() }); }
  G.later(() => { if (G.state !== 'jeu') return; Snd.farShot(d, pan); S.shake = .5; const p = (sn ? .5 : .2) * [1, .7, .38][player.stance] * (player.speed > 2 ? .4 : 1) * (diff === 'assiste' ? .7 : 1); const now = player.eye(); if (world.clear(a, now) && !world.veiled(a, now) && Math.random() < p) { player.hp -= sn ? 40 : 22; S.shake = 1.4; $('choc').style.opacity = .75; toast('Vous êtes touché : suivez la flèche rouge, couchez-vous ou changez de place', 3, true); if (player.hp <= 0) finish(false, 'Vous avez été mis hors de combat.', .6); } else { G.puff(e.clone().add(V3((Math.random() - .5) * 5, -player.eyeH, (Math.random() - .5) * 5 - 1)), '#8a7656', .4, 5); toast('Tir adverse dans votre direction', 2, true); } }, d / 850 * 1000);
};
function finish(ok, why, delay = 0) { if (S.ending) return; S.ending = { ok, why, t: delay + (S.cam ? 1.5 : 0) }; }
function showEnd() {
  const e = S.ending; G.state = 'fin'; unlock(); if (e.ok) { S.score += S.ammo + S.reserve > 0 ? 10 * (S.ammo + S.reserve) : 0; if (diff === 'realiste') S.score = Math.round(S.score * 1.5); }
  const lost = G.animals.filter(a => a.alive && a.zone).length; if (lost) { S.score -= 60 * lost; S.log.push({ txt: `${lost} animal blessé non retrouvé`, pts: -60 * lost, bad: true, det: '' }); }
  const rec = store.get('scores', {}), k = scoreKey(mission), best = rec[k] ?? 0; if (e.ok && S.score > best) { rec[k] = S.score; store.set('scores', rec); }
  $('finTitre').textContent = e.ok ? (mode === 'chasse' ? 'Belle sortie' : 'Mission réussie') : e.quit ? 'Fin de sortie' : 'Échec'; $('finTexte').textContent = e.why; $('finScore').textContent = fr(S.score); $('finPrec').textContent = S.shots ? fr(S.hits / S.shots * 100) + ' %' : '–'; $('finTirs').textContent = S.shots; $('finRecord').textContent = fr(Math.max(best, e.ok ? S.score : 0));
  $('finListe').replaceChildren(...S.log.map(l => { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'), s = document.createElement('small'); a.textContent = l.txt; b.textContent = (l.pts > 0 ? '+' : '') + l.pts; s.textContent = l.det; if (l.bad) li.className = 'mal'; a.append(s); li.append(a, b); return li; })); show('fin');
}
// Animaux touchés mais encore vivants : ils ne comptent qu'une fois morts.
const hurt = () => G.animals.filter(a => a.alive && a.zone); let hurtT = 0, hurtN = 0;
function objectives() {
  let r; if (mission.plan) r = Object.entries(mission.plan).map(([k, n]) => [`${SPECIES[k].nom} ${Math.min(S.bag[k] || 0, n)}/${n}`, (S.bag[k] || 0) >= n]); else if (mission.plaques) r = [[`Plaques touchées ${G.plates.filter(p => p.done).length}/${G.plates.length}`, false]]; else if (mission.but === 'tous') r = [[`${mission.objectif} (${G.humans.filter(h => !h.alive).length}/${G.humans.length})`, false]]; else if (mission.but === 'relais') r = [[`${mission.objectif} (${G.relays.filter(h => !h.alive).length}/3)`, false]]; else r = [[mission.objectif, false]];
  $('buts').replaceChildren(...r.map(([t, d]) => { const li = document.createElement('li'); li.textContent = t; if (d) li.className = 'ok'; return li; }), ...hurt().map(a => { const li = document.createElement('li'); li.className = 'blesse'; li.textContent = `${a.S.nom} blessé` + (diff === 'assiste' ? ` à ${fr(Math.round(a.pos.distanceTo(player.pos) / 5) * 5)} m` : ' : suivez le sang'); return li; })); $('points').textContent = fr(S.score) + ' pts';
}
let toastT = 0; function toast(t, s = 3, bad) { const e = $('message'); e.textContent = t; e.className = bad ? 'mal on' : 'on'; toastT = s; }

// ---------- Chargement ----------
function clear() { G.queue = []; for (const a of actors()) a.remove(); G.animals = []; G.humans = []; G.plates = []; G.relays = []; for (const b of G.bullets) if (b.mesh) scene.remove(b.mesh); G.bullets = []; for (const p of G.parts) scene.remove(p.m); G.parts = []; for (const d of G.decals) scene.remove(d); G.decals = []; }
function setWorld(cfg) {
  if (world && world.cfg === cfg) return; if (world) { scene.remove(world.group); world.dispose(); } world = G.world = new World(cfg); scene.add(world.group); scene.fog = world.fog;
  const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(), k = world.sky.clone(); s.add(k); if (env) env.dispose(); env = pm.fromScene(s, 0, .1, 100); scene.environment = null; pm.dispose(); if (world.water) { world.water.envMap = env.texture; world.water.envMapIntensity = 1.1; } MATS.steel.envMap = env.texture; MATS.steel.envMapIntensity = .8; MATS.steel.needsUpdate = true; for (const k in MATS) if (MATS[k].metalLit || k === 'verre') MATS[k].envMap = env.texture; for (const m of [MATS.fur, MATS.cloth, MATS.plain, MATS.walnut, ...(world.stdMats || [])]) { m.envMap = env.texture; m.envMapIntensity = .45; m.needsUpdate = true; }
}
function spawnFauna(m, minD = 130) {
  const r = Math.random, P = m.world.perch; let herd = 0;
  const seen = new Set(), eye = V3(P.x, world.height(P.x, P.z) + 1.65, P.z), sight = (x, z, h) => world.clear(eye, V3(x, world.height(x, z) + h, z));
  for (const f of m.faune) { herd++; let x, z, i = 0;
    // la première harde de chaque espèce du plan de chasse est visible dès le départ, devant le chasseur
    if (m.plan && m.plan[f[0]] && !seen.has(f[0])) { seen.add(f[0]); const k = seen.size - 1; let best = null, bs = 1e9; for (let t = 0; t < 260; t++) { const w = t / 260, a = [-.25, .3, -.6, .65][k % 4] * (1 - w) + (r() - .5) * (.4 + w * 1.3), d = 105 + k * 20 * (1 - w) + r() * (80 + w * 110); x = P.x - Math.sin(a) * d; z = P.z - Math.cos(a) * d; if (world.height(x, z) < world.waterY + 1 || world.slope(x, z) > .55 || world.forest(x, z) > .3 || world.trunkNear(x, z, 3)) continue; let br = 0; for (let q = 6; q < d - 2; q += 3) if (world.trunkNear(P.x + (x - P.x) * q / d, P.z + (z - P.z) * q / d, 3)) br++; const c = Math.min(br, 4) * 1.5 + (sight(x, z, .5) ? 0 : sight(x, z, 1.1) ? 3 : 9) + world.forest(x, z) * 3; if (c < bs) { bs = c; best = [x, z]; if (c < .4) break; } } if (best) { [x, z] = best; i = -1; } }
    if (i >= 0) do { x = (r() - .5) * 1100; z = (r() - .5) * 1100; i++; } while (i < 500 && (Math.hypot(x - P.x, z - P.z) < minD || Math.hypot(x - P.x, z - P.z) > 300 + i * 1.2 || world.height(x, z) < world.waterY + 1.5 || world.slope(x, z) > .5 || world.forest(x, z) > .45)); for (let q = 0; q < f.length; q += 2) for (let n = 0; n < f[q + 1]; n++) { let a = x, b = z; if (n || q) for (let t = 0; t < 14; t++) { a = x + (r() - .5) * 24; b = z + (r() - .5) * 24; if (world.height(a, b) > world.waterY + .8 && !world.trunkNear(a, b, 1) && (i >= 0 || sight(a, b, .8))) break; } G.animals.push(new Animal(G, f[q], a, b, herd)); } }
}
function begin(m) {
  mission = m; clear(); setWorld(m.world); setWeapon(WEAPONS[m.arme && !gunPick['_' + m.id] ? m.arme : gunPick[mode]]);
  const P = m.world.perch, a = Math.random() * TAU; Object.assign(player, { yaw: 0, pitch: -.05, stance: m.plan ? 0 : 2, hp: 100, breath: 1, tired: 0, speed: 0 }); player.pos.set(P.x, world.height(P.x, P.z), P.z); player.eyeH = EYE[player.stance]; player.vel.set(0, 0, 0);
  const wv = m.vent * (.6 + Math.random() * .7); G.windBase.set(Math.cos(a) * wv, 0, Math.sin(a) * wv); if (m.plan) { G.windBase.set((Math.random() - .5) * wv, 0, wv * .8); }
  Object.assign(S, { ads: 0, aim: false, bino: false, elev: 0, wind: 0, ammo: weapon.mag, reserve: m.balles - weapon.mag, cycle: 0, reload: 0, range: 0, rangeT: 0, rangeOn: null, rangeDir: null, rangeFlash: 0, recoil: 0, recoilV: 0, cam: null, t: 0, log: [], score: 0, shots: 0, hits: 0, bag: {}, faults: 0, ending: null, lastPos: null, hidden: 0, out: 0, brame: 6 }); G.located = m.id === 's3' ? .5 : 0;
  if (m.faune) spawnFauna(m); const c = m.world.camp; if (m.humains) G.humans = campHumans(c, m.humains).map(h => new Human(G, h)); if (m.relais) G.relays = m.relais.map((p, i) => new Relay(G, { x: c.x + p[0], z: c.z + p[1], nom: 'Boîtier ' + 'ABC'[i] }));
  if (m.plaques) G.plates = m.plaques.map(([d, x, r, move]) => new Plate(G, { x: P.x + x, z: P.z - d, r, move, y: Math.max(1.1, r + .7), dist: d, sign: String(d), nom: move ? `Plaque mobile ${d} m` : `Plaque ${d} m` }));
  objectives(); $('arme').textContent = weapon.nom; toast(m.brief, 7); G.state = 'jeu'; show('');
}
function start(m) { Snd.init(); show('attente'); $('attenteNom').textContent = m.nom; lock(); setTimeout(() => { try { begin(m); renderer.compile(scene, camera); } catch (e) { console.error(e); show('menu'); G.state = 'menu'; } }, 60); }

// ---------- Menu ----------
function show(id) { for (const k of ['menu', 'pause', 'fin', 'attente', 'aide']) $(k).hidden = k !== id; document.body.dataset.etat = id || 'jeu'; }
const INTRO = { sniper: 'Missions de tir à longue distance', chasse: 'Approche à pied, espèces autorisées, bracelets', stand: 'Entraînement sans pression' };
const cartePick = store.get('cartes', {}), scoreKey = (m, k = m.carte) => m.id + diff + (k ? '@' + k : '');
// Vignettes des paysages ; seules les missions à camp fixe laissent choisir la carte.
function menuCartes(m) {
  const box = $('cartes'); $('blocCartes').hidden = !!m.plan; if (m.plan) return m; const sel = CARTES[cartePick[m.id]] ? cartePick[m.id] : m.world.biome, sc = store.get('scores', {});
  box.replaceChildren(...Object.entries(CARTES).map(([k, c]) => { const b = document.createElement('button'), n = document.createElement('strong'), s = document.createElement('span'), rec = sc[scoreKey(m, k === m.world.biome ? undefined : k)]; n.textContent = c.nom; s.textContent = rec ? `Record ${fr(rec)}` : c.heure; b.append(n, s); if (ASSETS.vignettes[k]) b.style.backgroundImage = `linear-gradient(#0000 20%,#0b1511d9 78%),url(${ASSETS.vignettes[k]})`; b.setAttribute('aria-pressed', k === sel); b.onclick = () => { cartePick[m.id] = k; store.set('cartes', cartePick); const y = $('menu').scrollTop; menu(); $('menu').scrollTop = y; }; return b; }));
  return surCarte(m, sel);
}
function menu() {
  const sc = store.get('scores', {}); for (const b of $('modes').children) b.setAttribute('aria-pressed', b.dataset.m === mode); $('intro').textContent = INTRO[mode]; const L = MISSIONS[mode], cur = L.find(m => m.id === pick[mode]) || L[0];
  $('missions').replaceChildren(...L.map(m => { const b = document.createElement('button'); b.setAttribute('aria-pressed', m === cur); const n = document.createElement('strong'), l = document.createElement('span'), d = document.createElement('em'); n.textContent = m.nom; const v = surCarte(m, cartePick[m.id]), s = sc[scoreKey(v)]; l.textContent = v.lieu; d.textContent = s ? `Record ${fr(s)}` : mode === 'chasse' ? `${Object.values(m.plan).reduce((a, b) => a + b)} bracelets` : mode === 'stand' ? '9 plaques' : `${m.dist} m`; b.append(n, d, l); b.onclick = () => { pick[mode] = m.id; store.set('choix', pick); menu(); }; return b; }));
  $('brief').textContent = cur.brief; const g = cur.arme && !gunPick['_' + cur.id] ? cur.arme : gunPick[mode]; $('armes').replaceChildren(...(mode === 'chasse' ? ['r300', 'r7x64'] : ['r308', 'r338']).map(k => { const b = document.createElement('button'), w = WEAPONS[k], n = document.createElement('strong'), s = document.createElement('span'); n.textContent = w.nom; s.textContent = w.desc; b.append(n, s); b.setAttribute('aria-pressed', k === g); b.onclick = () => { gunPick[mode] = k; if (cur.arme) gunPick['_' + cur.id] = 1; store.set('armes', gunPick); menu(); }; return b; }));
  for (const b of $('niveaux').children) b.setAttribute('aria-pressed', b.dataset.n === diff); $('niveauTexte').textContent = diff === 'assiste' ? 'Cibles signalées, point de visée corrigé après télémétrie, tremblement réduit' : 'Repérage aux jumelles ou au départ du coup, balistique et vent à lire vous-même. Score × 1,5'; $('ralenti').checked = bulletCamOn; const go = menuCartes(cur); $('jouer').onclick = () => start(go);
}
for (const b of $('modes').children) b.onclick = () => { mode = b.dataset.m; store.set('mode', mode); menu(); };
for (const b of $('niveaux').children) b.onclick = () => { diff = b.dataset.n; store.set('diff', diff); menu(); };
$('ralenti').onchange = e => { bulletCamOn = e.target.checked; store.set('ralenti', bulletCamOn); }; let helpFrom = 'menu'; for (const k of ['aideMenu', 'aidePause']) $(k).onclick = () => { helpFrom = k === 'aideMenu' ? 'menu' : 'pause'; show('aide'); }; $('aideRetour').onclick = () => show(helpFrom);
$('volume').oninput = $('volume2').oninput = e => { $('volume').value = $('volume2').value = e.target.value; Snd.setVol(+e.target.value); store.set('vol', +e.target.value); }; Snd.vol = $('volume').value = $('volume2').value = store.get('vol', .8); Snd.vol = +Snd.vol;
$('sens').value = store.get('sens', 1); $('sens').oninput = e => store.set('sens', +e.target.value);
function poster() {
  G.state = 'menu'; clear(); mission = MISSIONS.chasse[0]; setWorld(mission.world); G.windBase.set(2, 0, 1); if (rifle) rifle.visible = false; const L = world.lake; let best = null;
  // cadre : un cerf au bord de l'étang, soleil de côté
  for (let i = 0; i < 400; i++) { const a = i * 2.399, q = L.r * (1 + (i % 9) * .06), x = L.x + Math.cos(a) * q, z = L.z + Math.sin(a) * q, y = world.height(x, z), dy = y - world.waterY; if (dy < .7 || dy > 3 || world.slope(x, z) > .3 || world.trunkNear(x, z, 3)) continue; const dx = Math.cos(a), dz = Math.sin(a), cx = x + dx * 9, cz = z + dz * 9; if (world.trunkNear(cx, cz, 3)) continue; const k = -(dx * world.sunDir.x + dz * world.sunDir.z), s = -Math.abs(k - .45) - Math.abs(world.height(cx, cz) - y) * .25 - (world.clear(V3(cx, world.height(cx, cz) + 1.3, cz), V3(x, y + 1, z)) ? 0 : 5); if (!best || s > best.s) best = { s, x, z, cx, cz, dx, dz }; }
  const b = best || { x: 0, z: 300, cx: 0, cz: 309, dx: 0, dz: 1 }, f = Math.atan2(b.dx, b.dz); menuCam = { ...b, y: world.height(b.cx, b.cz) + 1.25 }; const st = new Animal(G, 'cerf', b.x, b.z, 1); st.yaw = f - 1.05; st.statue = 1; G.animals.push(st);
  for (const [k, u, v] of [['biche', 8, -5], ['biche', 11, 3], ['biche', 14, -1]]) { const x = b.x - b.dx * v * .3 + b.dz * u, z = b.z - b.dz * v * .3 - b.dx * u; if (world.height(x, z) > world.waterY + .3) G.animals.push(new Animal(G, k, x, z, 1)); } player.pos.set(9e3, 0, 9e3); player.stance = 0;
}
let menuCam;

// ---------- Commandes ----------
const keys = {}; let locked = false, noLock = coarse, drag = null;
function lock() { if (noLock || document.pointerLockElement) return; try { const p = $('vue').requestPointerLock(); if (p && p.catch) p.catch(() => noLock = true); } catch (e) { noLock = true; } }
function unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
document.addEventListener('pointerlockerror', () => { noLock = true; }); document.addEventListener('pointerlockchange', () => { const l = !!document.pointerLockElement; if (locked && !l && G.state === 'jeu') pause(); locked = l; });
function pause() { if (G.state !== 'jeu') return; G.state = 'pause'; for (const k in keys) keys[k] = false; S.aim = coarse ? S.aim : false; unlock(); show('pause'); } function resume() { if (G.state !== 'pause') return; G.state = 'jeu'; show(''); lock(); }
function look(dx, dy) { if (G.state !== 'jeu' || S.cam) return; const k = .0021 * (+$('sens').value) * Math.tan(camera.fov * Math.PI / 360) / Math.tan(BASE_FOV * Math.PI / 360); player.yaw -= dx * k; player.pitch = clamp(player.pitch - dy * k, -1.35, 1.35); }
const setStance = s => { player.stance = s; Snd.step(1.5); }, toggleScope = v => { if (S.reload > 0) return; S.bino = false; S.aim = v ?? !S.aim; }, toggleBino = () => { S.aim = false; S.bino = !S.bino; Snd.click(); }, zoomBy = d => { const z = weapon.zoom, n = clamp(S.zoom + d * (S.zoom >= 10 ? 1 : .5), z[0], z[1]); if (n !== S.zoom) { S.zoom = n; Snd.click(); } };
function reload() { if (S.reload > 0 || S.ammo >= weapon.mag || !S.reserve || S.cam) return; S.aim = false; S.reload = 2.3; Snd.mag(); }
// Télémètre : accroche la cible la plus proche du centre de l'image (tolérance liée au champ de vision), sinon mesure le décor.
function range() {
  if (S.cam) return skipCam(); const o = camera.getWorldPosition(V3()), d = camera.getWorldDirection(V3()), a = aimed(Math.max(.004, camera.fov * Math.PI / 180 * .07), true), h = a ? null : trace(o, o.clone().addScaledVector(d, 1700)), dist = a ? a.center().distanceTo(o) : h ? h.t * 1700 : 0, bt = $('tRange'); Snd.click();
  S.rangeOn = a; S.range = dist; S.rangeT = dist ? 45 : 0; S.rangeFlash = 1; S.rangeDir = a ? a.center().sub(o).normalize() : d; S.rangePitch = Math.asin(S.rangeDir.y); hudT = 0; bt.textContent = dist ? `${fr(dist)} m` : 'Trop loin'; bt.classList.add('lu'); clearTimeout(range.id); range.id = setTimeout(() => { bt.textContent = 'Distance'; bt.classList.remove('lu'); }, 1600);
  if (dist) toastT = Math.min(toastT, .01); else toast('Télémètre : rien à moins de 1 700 m dans cette direction', 2.5);
}
// la mesure suit la cible accrochée et s'efface dès qu'on vise nettement ailleurs
function followRange(dt) {
  S.rangeFlash = Math.max(0, S.rangeFlash - dt * 1.6); if (!(S.rangeT > 0) || S.cam) return; const o = player.eye(), a = S.rangeOn; if (a) { const c = a.center().sub(o); S.range = c.length(); S.rangeDir = c.normalize(); S.rangePitch = Math.asin(S.rangeDir.y); }
  if (S.rangeDir && camera.getWorldDirection(V3()).angleTo(S.rangeDir) > Math.max(.045, camera.fov * Math.PI / 180 * .3)) S.rangeT = 0;
}
function aimed(tol, live) { const o = camera.getWorldPosition(V3()), d = camera.getWorldDirection(V3()); let b = null, bs = 1; for (const a of actors()) { if (live && !a.alive && !(a instanceof Plate)) continue; const c = a.center().sub(o), l = c.length(), an = c.normalize().angleTo(d), lim = tol + 1.1 / l; if (an < lim && an / lim < bs && world.clear(o, a.center().add(V3(0, .1, 0)))) { bs = an / lim; b = a; } } return b; }
addEventListener('keydown', e => {
  if (e.repeat && !/^Arrow/.test(e.code)) return; if (G.state === 'pause' && (e.key === 'Escape' || e.key.toLowerCase() === 'p')) return resume(); if (G.state !== 'jeu') return; keys[e.code] = true; const k = e.key.toLowerCase();
  if (/^Arrow|Space|Tab/.test(e.code) || e.altKey) e.preventDefault();
  if (k === 'p' || k === 'escape') pause(); else if (k === 'c') setStance(player.stance === 1 ? 0 : 1); else if (k === 'x') setStance(player.stance === 2 ? 0 : 2); else if (k === 'r') reload(); else if (k === 'e' || e.code === 'Space') range(); else if (k === 'b') toggleBino(); else if (k === 'f') toggleScope(); else if (k === 't') $('table').hidden ? table() : $('table').hidden = true; else if (k === 'g') { S.elev = S.wind = 0; Snd.click(); }
  else if (e.code === 'Enter') fire(); else if (e.code === 'ArrowUp') { S.elev = Math.min(25, S.elev + .1); Snd.click(); } else if (e.code === 'ArrowDown') { S.elev = Math.max(-2, S.elev - .1); Snd.click(); } else if (e.code === 'ArrowRight') { S.wind = Math.min(10, S.wind + .1); Snd.click(); } else if (e.code === 'ArrowLeft') { S.wind = Math.max(-10, S.wind - .1); Snd.click(); }
});
addEventListener('keyup', e => keys[e.code] = false); addEventListener('blur', () => { if (G.state === 'jeu' && !coarse) pause(); });
$('vue').addEventListener('mousedown', e => { if (G.state !== 'jeu') return; if (S.cam) { skipCam(); return; } if (!locked && !noLock) return lock(); if (e.button === 2) toggleScope(); else if (e.button === 0) { if (locked) fire(); else drag = { x: e.clientX, y: e.clientY, m: 0 }; } });
addEventListener('mousemove', e => { if (locked) look(e.movementX, e.movementY); else if (drag) { drag.m += Math.abs(e.movementX) + Math.abs(e.movementY); look(-e.movementX * 1.6, -e.movementY * 1.6); } }); addEventListener('mouseup', () => { if (drag && drag.m < 5) fire(); drag = null; });
addEventListener('contextmenu', e => { if (G.state === 'jeu') e.preventDefault(); }); $('vue').addEventListener('wheel', e => { e.preventDefault(); if (S.ads > .5) zoomBy(e.deltaY < 0 ? 1 : -1); }, { passive: false });
// tactile
const stick = { x: 0, y: 0, id: null }; let lookId = null, lx = 0, ly = 0;
$('vue').addEventListener('touchstart', e => { e.preventDefault(); if (S.cam) return skipCam(); for (const t of e.changedTouches) if (t.clientX < innerWidth * .36 && stick.id === null) { Object.assign(stick, { id: t.identifier, ox: t.clientX, oy: t.clientY }); } else if (lookId === null) { lookId = t.identifier; lx = t.clientX; ly = t.clientY; } }, { passive: false });
$('vue').addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === stick.id) { stick.x = clamp((t.clientX - stick.ox) / 55, -1, 1); stick.y = clamp((t.clientY - stick.oy) / 55, -1, 1); } else if (t.identifier === lookId) { look((t.clientX - lx) * 2.6, (t.clientY - ly) * 2.6); lx = t.clientX; ly = t.clientY; } }, { passive: false });
for (const ev of ['touchend', 'touchcancel']) $('vue').addEventListener(ev, e => { for (const t of e.changedTouches) { if (t.identifier === stick.id) Object.assign(stick, { id: null, x: 0, y: 0 }); if (t.identifier === lookId) lookId = null; } });
// « click » en secours, si le navigateur n'a pas transmis le contact
const tap = (id, f) => { let last = -1e4; const go = e => { e.preventDefault(); const n = performance.now(); if (e.type === 'click' && n - last < 900) return; last = n; if (G.state === 'jeu') f(); }; $(id).addEventListener('pointerdown', go); $(id).addEventListener('click', go); }; tap('tTir', () => fire()); tap('tLunette', () => toggleScope()); tap('tJumelles', () => toggleBino()); tap('tRange', () => range()); tap('tPose', () => setStance((player.stance + 1) % 3)); tap('tCharge', () => reload()); tap('tPlus', () => zoomBy(2)); tap('tMoins', () => zoomBy(-2)); tap('tPause', () => pause()); tap('tSouffle', () => keys.touch = true); for (const e of ['pointerup', 'pointercancel', 'pointerleave']) $('tSouffle').addEventListener(e, () => keys.touch = false);
$('reprendre').onclick = resume; $('recommencer').onclick = $('rejouer').onclick = () => start(mission); $('quitter').onclick = () => { S.ending = { ok: false, quit: true, why: 'Sortie interrompue.' }; showEnd(); }; $('retourMenu').onclick = () => { show('menu'); poster(); menu(); };
function table() { const c = crossWind(); $('tableCorps').replaceChildren(...[100, 200, 300, 400, 500, 600, 700, 800, 900, 1000].map(d => { const s = solve(d, 4), tr = document.createElement('tr'); for (const x of [d, fr(Math.max(0, s.up), 1), fr(s.left, 1), fr(s.t, 2)]) { const td = document.createElement('td'); td.textContent = x; tr.append(td); } return tr; })); $('table').hidden = false; }
function skipCam() { if (S.cam && S.cam.hold > 0) S.cam.hold = Math.min(S.cam.hold, .05); }

// ---------- Boucle ----------
function updatePlayer(dt) {
  const p = player, f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) - stick.y, r = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stick.x, m = Math.min(1, Math.hypot(f, r)), shift = keys.ShiftLeft || keys.ShiftRight || keys.touch, scoped = S.ads > .5;
  const run = m > .3 && !scoped && !S.bino && p.stance === 0 && (keys.ShiftLeft || keys.ShiftRight || (stick.id !== null && m > .97)) && p.tired < .95, sp = [run ? 5.2 : 2, 1.25, .5][p.stance] * (scoped ? .45 : 1) * (S.bino ? .5 : 1) * m;
  const a = Math.atan2(r, f), dx = -Math.sin(p.yaw - a), dz = -Math.cos(p.yaw - a); p.vel.x = lerp(p.vel.x, m ? dx * sp : 0, 1 - Math.exp(-dt * 8)); p.vel.z = lerp(p.vel.z, m ? dz * sp : 0, 1 - Math.exp(-dt * 8)); let nx = p.pos.x + p.vel.x * dt, nz = p.pos.z + p.vel.z * dt;
  if (mission.humains || mission.plaques) { const P = mission.world.perch, R = 60, d = Math.hypot(nx - P.x, nz - P.z); if (d > R) { nx = P.x + (nx - P.x) / d * R; nz = P.z + (nz - P.z) / d * R; } } nx = clamp(nx, -740, 740); nz = clamp(nz, -740, 740); if (world.height(nx, nz) < world.waterY - .5) { nx = p.pos.x; nz = p.pos.z; } const t = world.trunkNear(nx, nz, .35); if (t) { const ax = nx - t.x, az = nz - t.z, d = Math.hypot(ax, az) || 1; nx = t.x + ax / d * (t.r + .36); nz = t.z + az / d * (t.r + .36); }
  p.speed = Math.hypot(nx - p.pos.x, nz - p.pos.z) / dt; p.pos.set(nx, world.height(nx, nz), nz); p.eyeH = lerp(p.eyeH, EYE[p.stance], 1 - Math.exp(-dt * 6)); p.tired = clamp(p.tired + (run ? .075 : -.07) * dt, 0, 1);
  if (p.speed > .4) { S.step += p.speed * dt; if (S.step > (run ? 2.1 : 1.45)) { S.step = 0; Snd.step(run ? 1.6 : [1, .5, .3][p.stance]); } }
  const was = p.holding; p.holding = shift && scoped && p.breath > 0 && !p.gasp; if (p.holding !== was && scoped) Snd.breath(p.holding); if (p.holding) { p.breath -= dt / 6.5; if (p.breath <= 0) p.gasp = 2.2; } else { p.breath = Math.min(1, p.breath + dt / 5 * (1 - p.tired * .6)); if (p.gasp) { p.gasp -= dt; if (p.gasp <= 0) p.gasp = 0; } }
  S.heart -= dt; if (S.heart < 0) { S.heart = lerp(.95, .5, p.tired); S.beat = 1; if (p.holding || p.tired > .5) Snd.heart(p.holding ? 1 : .6); } S.beat = Math.max(0, (S.beat || 0) - dt * 5);
  const q = S.t, amp = [2.3, 1.05, .34][p.stance] * (1 + p.tired * 2.2) * (p.holding ? .13 : p.gasp ? 2.1 : 1) * (1 + p.speed * 1.4) * (diff === 'assiste' ? .55 : 1) / 1000; S.amp = lerp(S.amp || amp, amp, 1 - Math.exp(-dt * 3)); S.swayX = S.amp * (Math.sin(q * .83) + .5 * Math.sin(q * 1.9 + 1) + .16 * Math.sin(q * 7.3)); S.swayY = S.amp * (1.15 * Math.sin(q * 1.35) + .45 * Math.sin(q * .61 + 2) + .14 * Math.sin(q * 8.9)) + S.beat * .00009 * (1 + p.tired * 4);
  S.recoil += S.recoilV * dt * .32; S.recoilV *= Math.exp(-dt * 13); S.recoil *= Math.exp(-dt * 3.6); S.kick *= Math.exp(-dt * 9); S.shake *= Math.exp(-dt * 4);
  if (S.cycle > 0) S.cycle -= dt; if (S.reload > 0 && (S.reload -= dt) <= 0) { const n = Math.min(weapon.mag - S.ammo, S.reserve); S.ammo += n; S.reserve -= n; } if (S.rangeT > 0) S.rangeT -= dt;
  S.ads = clamp(S.ads + (S.aim ? 1 : -1) * dt / .24, 0, 1);
}
function updateCamera(dt) {
  if (S.cam) {
    const c = S.cam, b = c.b; camera.near = .12; if (!c.at) { const d = b.v.clone().normalize(), side = V3(-d.z, 0, d.x).normalize(), k = clamp(b.t / c.total, 0, 1), back = lerp(.75, 1.6, k); camera.position.copy(b.p).addScaledVector(d, -back).addScaledVector(side, lerp(.12, .45, k)).add(V3(0, .1 + .12 * k, 0)); const gh = world.height(camera.position.x, camera.position.z) + .12; if (camera.position.y < gh) camera.position.y = gh; camera.lookAt(b.p.clone().addScaledVector(d, 6)); camera.fov = 48; c.d = d; c.side = side; }
    else { c.hold -= dt; const e = c.at.clone().addScaledVector(c.d, -4.6).addScaledVector(c.side, 2.2 + (1.7 - c.hold) * .5); e.y = Math.max(e.y + .5, world.height(e.x, e.z) + .5); camera.position.lerp(e, 1 - Math.exp(-dt * 5)); camera.lookAt(c.at); if (c.hold <= 0) { S.cam = null; } }
    camera.updateProjectionMatrix(); return;
  }
  const e = player.eye(), scoped = S.ads > .92, z = S.zoom * 1.55, bob = Math.sin(S.step * 2.1) * Math.min(1, player.speed / 3) * .03; camera.position.set(e.x, e.y + (S.ads < .5 ? bob : 0), e.z);
  const T = Math.tan(BASE_FOV * Math.PI / 360), f = S.bino ? T / 8 : scoped ? T / z : T / lerp(1, 1.35, S.ads); camera.fov = Math.atan(f) * 360 / Math.PI; camera.near = scoped || S.bino ? 1 : .22; const k = scoped ? 1 : S.bino ? 1.4 : .6, sh = S.shake * .006 * (scoped ? .3 : 1);
  camera.rotation.set(player.pitch + S.swayY * k + S.recoil * (scoped ? .55 : 1) + (Math.random() - .5) * sh, player.yaw + S.swayX * k + (Math.random() - .5) * sh, 0); camera.updateProjectionMatrix();
  if (rifle) { rifle.visible = !scoped && !S.bino && !S.cam; const a = smooth(0, 1, S.ads), rl = S.reload > 0 ? Math.sin(clamp((2.3 - S.reload) / 2.3, 0, 1) * Math.PI) : 0, cy = S.cycle > 0 && S.cycle < .95 && S.ammo ? Math.sin((.95 - S.cycle) / .95 * Math.PI) : 0, mv = Math.min(1, player.speed / 4); rifle.position.set(lerp(.165, 0, a) + Math.cos(S.step * 2.1) * mv * .012, lerp(-.175, -.058, a) - rl * .035 + Math.sin(S.step * 4.2) * mv * .008 - S.swayY * 3, lerp(-.62, -.34, a) + S.kick * .06); rifle.rotation.set(S.kick * .05 + rl * .16 + mv * -.06 + cy * .03, lerp(.035, 0, a) + mv * .25 * (player.speed > 3 ? 1 : 0), rl * .32 + cy * -.12); rifle.bolt.position.z = .1 + cy * .075; rifle.bolt.rotation.z = Math.min(1, cy * 3) * .9; const hb = smooth(0, .45, cy), hr = rifle.hands.r, hl = rifle.hands.l, hm = smooth(0, .5, rl);
    // main droite à la culasse, main gauche au chargeur
    hr.position.set(hb * .032, hb * .042, hb * -.05 + cy * .075); hr.rotation.set(0, 0, hb * -.12); hl.position.set(hm * .01, hm * -.055 - Math.max(0, rl - .6) * .1, hm * .13); }
}
// ---------- Repérage ----------
// Assisté : cibles visibles signalées, et direction de la plus proche si aucune n'est en vue. Réaliste : aux jumelles seulement ; un tireur se trahit toujours par son coup de feu.
const _p = V3(), tri = (x, y, a, s) => { hx.save(); hx.translate(x, y); hx.rotate(a); hx.beginPath(); hx.moveTo(0, s); hx.lineTo(-s * .85, -s * .6); hx.lineTo(s * .85, -s * .6); hx.closePath(); hx.fill(); hx.restore(); };
function wanted() {
  if (mission.plan) { const l = G.animals.filter(a => a.alive && (a.zone || (mission.plan[a.kind] || 0) > (S.bag[a.kind] || 0))); return l; }
  return [...G.humans.filter(h => h.alive && !h.R.civil && (mission.but === 'tous' || h.cible || h.shotT > 0)), ...G.relays.filter(o => o.alive)];
}
function drawMarks() {
  const eye = player.eye(), help = diff === 'assiste', L = wanted(), near = []; let any = false; const cx = W / 2, cy = H / 2, scoped = S.ads > .92, R = Math.min(W, H) * .475; camera.updateMatrixWorld();
  const wound = o => o instanceof Animal && !!o.zone; L.sort((a, b) => (b.shotT > 0) - (a.shotT > 0) || wound(b) - wound(a) || a.pos.distanceTo(eye) - b.pos.distanceTo(eye)); const txt = [];
  for (const o of L) {
    const top = o.center(); top.y += o instanceof Animal ? o.mid * .55 : .75; const d = top.distanceTo(eye); if (!(o.losT > G.time)) { o.losT = G.time + .35 + Math.random() * .2; o.los = world.clear(eye, top) || world.clear(eye, o.center()); }
    near.push([d, o]); const hot = o.shotT > 0; if (!(hot || (o.los && d < 900 && (help || S.bino)))) continue;
    _p.copy(top).project(camera); const x = (_p.x + 1) / 2 * W, y = (1 - _p.y) / 2 * H, on = _p.z < 1 && Math.abs(_p.x) < 1 && Math.abs(_p.y) < 1; if (!on) continue; if (scoped && Math.hypot(x - cx, y - cy) > R * .97) continue; any = true;
    const hit = wound(o), col = hot || hit ? '#ff4326' : '#ffb21f'; hx.shadowColor = 'rgba(0,0,0,.85)'; hx.shadowBlur = 5; hx.fillStyle = col; tri(x, y - 11, 0, hot ? 8 : 6); hx.font = '600 13px "Saira Condensed",sans-serif'; hx.textAlign = 'center'; hx.fillStyle = '#fff'; if ((!scoped || hot || hit) && !txt.some(q => Math.abs(q[0] - x) < 92 && Math.abs(q[1] - y) < 17) && txt.push([x, y])) hx.fillText(`${hit ? o.S.nom + ' blessé' : o instanceof Animal ? o.S.nom : hot ? 'Tireur' : o.R ? o.R.nom.split(' ')[0] : o.label} ${fr(d)} m`, x, y - 24); hx.shadowBlur = 0;
  }
  // Animaux morts : une croix claire et le mot, tant qu'ils sont en vue
  if (help || S.bino) for (const o of G.animals) {
    if (o.alive) continue; const top = o.pos.clone(); top.y += .9; const d = top.distanceTo(eye); if (d > 900) continue; if (!(o.losT > G.time)) { o.losT = G.time + .4; o.los = world.clear(eye, top); } if (!o.los) continue;
    _p.copy(top).project(camera); const x = (_p.x + 1) / 2 * W, y = (1 - _p.y) / 2 * H; if (_p.z >= 1 || Math.abs(_p.x) > 1 || Math.abs(_p.y) > 1 || scoped && Math.hypot(x - cx, y - cy) > R * .97) continue;
    hx.save(); hx.shadowColor = 'rgba(0,0,0,.85)'; hx.shadowBlur = 5; hx.strokeStyle = '#a9e3b4'; hx.lineWidth = 3; hx.lineCap = 'round'; hx.beginPath(); hx.moveTo(x - 5, y - 16); hx.lineTo(x + 5, y - 6); hx.moveTo(x + 5, y - 16); hx.lineTo(x - 5, y - 6); hx.stroke(); hx.font = '600 13px "Saira Condensed",sans-serif'; hx.textAlign = 'center'; hx.fillStyle = '#a9e3b4'; hx.fillText(`${o.S.nom} mort`, x, y + 12); hx.restore();
  }
  // Flèche de guidage : elle montre le geste à faire (tourner à gauche ou à droite, monter ou baisser la visée), par le plus court chemin.
  near.sort((a, b) => wound(b[1]) - wound(a[1]) || a[0] - b[0]); const hot = near.filter(q => q[1].shotT > 0).slice(0, 2), list = hot.length ? hot : help && near.length && wound(near[0][1]) ? [near[0]] : help && !any && near.length ? [near.find(q => q[1].los) || near[0]] : [], side = {};
  for (const [d, o] of list) {
    const c = o.center().sub(eye), a = ang(Math.atan2(-c.x, -c.z) - player.yaw), up = Math.atan2(c.y, Math.hypot(c.x, c.z)) - player.pitch, hv = camera.fov * Math.PI / 360, hh = scoped ? hv : Math.atan(Math.tan(hv) * camera.aspect);
    if (scoped ? Math.hypot(a, up) < hv * .95 : Math.abs(a) < hh * .95 && Math.abs(up) < hv * .95) continue;
    let ux = -a, uy = -up; if (Math.abs(a) > hh * 1.6 || Math.abs(ux) > Math.abs(uy) * 2) { ux = a > 0 ? -1 : 1; uy = 0; } else if (Math.abs(uy) > Math.abs(ux) * 2) { ux = 0; uy = Math.sign(uy); } const l = Math.hypot(ux, uy); ux /= l; uy /= l;
    const key = Math.round(ux) + ',' + Math.round(uy), n = side[key] = (side[key] ?? -1) + 1, rx = scoped ? R * .74 : coarse && W > H ? W * .16 : Math.min(W * .5 - 62, H * .75), ry = scoped ? R * .62 : H * .24, x = cx + ux * rx, y = cy + uy * ry + n * 78, red = o.shotT > 0, k = (performance.now() / 700) % 1, vif = red || wound(o), name = red ? 'Tir' : wound(o) ? o.S.nom + ' blessé' : o instanceof Animal ? o.S.nom : o.R ? o.R.nom.split(' ')[0] : 'Boîtier', deg = Math.abs(a) * 180 / Math.PI;
    hx.save(); hx.shadowColor = 'rgba(0,0,0,.9)'; hx.shadowBlur = 6; hx.strokeStyle = vif ? '#ff4326' : '#ffb21f'; hx.lineWidth = 6; hx.lineCap = hx.lineJoin = 'round'; hx.translate(x, y); hx.rotate(Math.atan2(uy, ux)); for (const j of [0, 1]) { hx.globalAlpha = .55 + .45 * Math.max(0, 1 - Math.abs(k * 2 - j - .3) * 1.6); const p = j * 15 - 12; hx.beginPath(); hx.moveTo(p, -14); hx.lineTo(p + 13, 0); hx.lineTo(p, 14); hx.stroke(); } hx.restore();
    hx.shadowColor = 'rgba(0,0,0,.9)'; hx.shadowBlur = 6; hx.fillStyle = '#fff'; hx.textAlign = 'center'; hx.textBaseline = 'middle'; hx.font = '600 15px "Saira Condensed",sans-serif'; hx.fillText(`${name} ${fr(d)} m`, x, y + 32); hx.font = '500 13px "Saira Condensed",sans-serif'; hx.fillText(uy && !ux ? (uy < 0 ? 'plus haut' : 'plus bas') : deg > 140 ? 'derrière vous' : deg > 12 ? `${ux < 0 ? 'à gauche' : 'à droite'}, ${Math.round(deg / 5) * 5}°` : ux < 0 ? 'à gauche' : 'à droite', x, y + 49); hx.shadowBlur = 0;
  }
  hx.textAlign = 'left';
}
function drawHud() {
  hx.setTransform(pr2, 0, 0, pr2, 0, 0); hx.clearRect(0, 0, W, H); if (G.state !== 'jeu' && G.state !== 'pause' || S.cam) return; const cx = W / 2, cy = H / 2, R = Math.min(W, H) * .475;
  if (S.ads > .92) {
    const ey = clamp(S.recoil * 900, 0, R * .12), ppm = H / 2 / Math.tan(camera.fov * Math.PI / 360) / 1000; hx.fillStyle = '#050606'; hx.beginPath(); hx.rect(0, 0, W, H); hx.arc(cx, cy, R, 0, TAU, true); hx.fill(); const g = hx.createRadialGradient(cx - S.swayX * 5000, cy + ey + S.swayY * 5000, R * .8, cx, cy, R * 1.01); g.addColorStop(0, 'rgba(5,6,6,0)'); g.addColorStop(.7, 'rgba(5,6,6,.35)'); g.addColorStop(1, 'rgba(5,6,6,1)'); hx.fillStyle = g; hx.beginPath(); hx.arc(cx, cy, R, 0, TAU); hx.fill();
    hx.save(); hx.beginPath(); hx.arc(cx, cy, R, 0, TAU); hx.clip(); hx.strokeStyle = hx.fillStyle = 'rgba(8,8,8,.93)'; const line = (a, b, c, d, w) => { hx.lineWidth = w; hx.beginPath(); hx.moveTo(a, b); hx.lineTo(c, d); hx.stroke(); }, o = 10 * ppm;
    line(cx - R, cy, cx - o, cy, 5); line(cx + o, cy, cx + R, cy, 5); line(cx, cy + o * 1.5, cx, cy + R, 5); line(cx - o, cy, cx - ppm * .25, cy, 1.1); line(cx + ppm * .25, cy, cx + o, cy, 1.1); line(cx, cy + ppm * .25, cx, cy + o * 1.5, 1.1); line(cx, cy - ppm * .25, cx, cy - o * .5, 1.1); hx.fillRect(cx - .8, cy - .8, 1.6, 1.6);
    const st = ppm > 26 ? .5 : 1; hx.font = '600 11px "Saira Condensed",sans-serif'; hx.textBaseline = 'middle'; for (let m = st; m <= 15; m += st) { const l = m % 5 === 0 ? 7 : m % 1 === 0 ? 4.5 : 2.5, d = m * ppm; if (ppm < 7 && m % 5) continue; if (m <= 10) { line(cx + d, cy - l, cx + d, cy + l, 1.1); line(cx - d, cy - l, cx - d, cy + l, 1.1); } if (m <= 5) line(cx - l, cy - d, cx + l, cy - d, 1.1); line(cx - l, cy + d, cx + l, cy + d, 1.1); if (m % 1 === 0 && ppm > 13) { for (let w = 1; w <= Math.min(4, m); w++) for (const s of [-1, 1]) hx.fillRect(cx + s * w * ppm - 1, cy + d - 1, 2, 2); } if (m % 2 === 0 && ppm > 9) hx.fillText(m, cx + Math.max(9, Math.min(4, m) * (ppm > 13 ? ppm : 0) + 8), cy + d); }
    if (diff === 'assiste' && S.rangeT > 0) { const q = solve(S.range, crossWind(), S.rangePitch), x = cx + (q.left + S.wind) * ppm, y = cy + (q.up - S.elev) * ppm; hx.strokeStyle = '#ff5a1f'; hx.lineWidth = 2; hx.beginPath(); hx.arc(x, y, 5, 0, TAU); hx.stroke(); hx.fillStyle = '#ff5a1f'; hx.fillRect(x - 1, y - 1, 2, 2); }
    hx.restore(); hx.fillStyle = '#d9ddd6'; hx.font = '600 15px "Saira Condensed",sans-serif'; hx.textAlign = 'center'; hx.shadowColor = '#000'; hx.shadowBlur = 5; hx.fillText(`×${fr(S.zoom, S.zoom % 1 ? 1 : 0)}   Hausse ${fr(S.elev, 1)}   Dérive ${fr(S.wind, 1)} mrad`, cx, cy + R * .9); hx.shadowBlur = 0; hx.textAlign = 'left';
  } else if (S.bino) { const r = Math.min(H * .44, W * .34), o = r * .52; hx.fillStyle = '#050606'; hx.beginPath(); hx.rect(0, 0, W, H); hx.moveTo(cx - o + r, cy); hx.arc(cx - o, cy, r, 0, TAU, true); hx.closePath(); hx.fill('nonzero'); hx.globalCompositeOperation = 'destination-out'; hx.beginPath(); hx.arc(cx + o, cy, r, 0, TAU); hx.arc(cx - o, cy, r, 0, TAU); hx.fill(); hx.globalCompositeOperation = 'source-over'; hx.strokeStyle = 'rgba(255,90,31,.9)'; hx.lineWidth = 1.5; for (const s of [-1, 1]) { hx.beginPath(); hx.moveTo(cx + s * 9, cy - 9); hx.lineTo(cx + s * 14, cy - 9); hx.lineTo(cx + s * 14, cy + 9); hx.lineTo(cx + s * 9, cy + 9); hx.stroke(); } }
  else if (S.ads < .2 && !coarse) { hx.fillStyle = 'rgba(255,255,255,.55)'; hx.fillRect(cx - 1, cy - 1, 2, 2); }
  if (G.state === 'jeu' && !S.ending) drawMarks();
  // boussole
  const w = Math.min(340, W * .42), y = coarse && H < 500 ? 20 : 26; hx.textAlign = 'center'; hx.shadowColor = 'rgba(0,0,0,.7)'; hx.shadowBlur = 4; for (let a = 0; a < 360; a += 15) { const d = ang(a * Math.PI / 180 + player.yaw), x = cx + d / 1.1 * w / 2; if (Math.abs(d) > 1.05) continue; hx.globalAlpha = 1 - Math.abs(d) / 1.15; hx.fillStyle = '#fff'; const n = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SO', 270: 'O', 315: 'NO' }[a]; hx.font = `600 ${n && n.length === 1 ? 17 : 13}px "Saira Condensed",sans-serif`; n ? hx.fillText(n, x, y) : hx.fillRect(x, y - 4, 1, 7); } hx.globalAlpha = 1; hx.shadowBlur = 0; hx.fillStyle = '#ff5a1f'; hx.beginPath(); hx.moveTo(cx - 4, y + 13); hx.lineTo(cx + 4, y + 13); hx.lineTo(cx, y + 18); hx.fill(); hx.textAlign = 'left';
}
let hudT = 0; function updateText(dt) {
  if (toastT > 0 && (toastT -= dt) <= 0) $('message').className = ''; $('choc').style.opacity = Math.max(0, (+$('choc').style.opacity || 0) - dt * .8); if ((hudT -= dt) > 0) return; hudT = .1;
  const v = Math.hypot(G.wind.x, G.wind.z), rel = Math.atan2(G.wind.x * Math.cos(player.yaw) - G.wind.z * Math.sin(player.yaw), -(G.wind.x * -Math.sin(player.yaw) + G.wind.z * -Math.cos(player.yaw)) * -1); $('fleche').style.transform = `rotate(${rel}rad)`; $('vent').textContent = diff === 'assiste' ? fr(v, 1) + ' m/s' : v < 1.5 ? 'faible' : v < 4 ? 'modéré' : 'fort';
  $('balles').textContent = S.ammo; $('reserve').textContent = S.reserve; $('posture').textContent = STANCES[player.stance]; $('souffle').style.width = player.breath * 100 + '%'; $('souffle').parentNode.classList.toggle('bas', player.gasp > 0 || player.breath < .25); $('vie').parentNode.hidden = !G.humans.length; $('vie').style.width = Math.max(0, player.hp) + '%'; $('charge').textContent = S.reload > 0 ? 'Rechargement' : S.cycle > .1 && S.ammo ? 'Culasse' : '';
  let t = ''; if (S.rangeT > 0) { t = `${fr(S.range)} m`; if (S.rangeOn && S.ads < .9 && !S.bino) t = `${S.rangeOn.S ? S.rangeOn.S.nom : S.rangeOn.label} · ${t}`; if (diff === 'assiste') { const q = solve(S.range, crossWind(), S.rangePitch); t += ` · hausse ${fr(Math.max(0, q.up), 1)} · dérive ${fr(Math.abs(q.left), 1)} ${q.left > 0 ? 'à droite' : 'à gauche'}`; } } $('mesure').textContent = t; $('mesure').classList.toggle('lu', S.rangeFlash > 0);
  let id = ''; if (S.bino || (S.ads > .9 && diff === 'assiste')) { const a = aimed(.006); if (a) { id = a.label; if (a instanceof Animal) { const ok = mission.plan && (mission.plan[a.kind] || 0) > (S.bag[a.kind] || 0); id += !a.alive ? ' · mort' : a.zone ? ' · blessé, encore vivant' : (ok ? ' · autorisé' : ' · hors plan') + { broute: '', marche: ' · se déplace', alerte: ' · en alerte', fuit: ' · en fuite' }[a.state]; $('ident').className = ok || !a.alive ? '' : 'mal'; } else $('ident').className = a.R && a.R.civil ? 'mal' : ''; if (S.bino) id += ` · ${fr(a.center().distanceTo(player.eye()))} m`; } } $('ident').textContent = id;
  if (mission.plan) { const n = G.animals.filter(a => a.alive && a.state !== 'fuit' && a.alarm > .3).length; $('alerte').textContent = n ? (G.animals.some(a => a.alive && a.smell && a.alarm > .3) ? 'Votre odeur est portée par le vent' : 'Un animal se méfie') : ''; } else $('alerte').textContent = G.humans.some(h => h.alive && h.state === 'alerte') ? (S.hidden > 1 ? 'À couvert : ils ne vous voient pas' : G.located > .75 ? 'Position repérée' : 'Garde en alerte') : '';
}
let last = 0, acc = 0, frames = 0, birdT = 4;
function tick(now) {
  requestAnimationFrame(tick); const raw = Math.min(.1, (now - last) / 1000 || .016); last = now; step(raw); quality(raw);
}
function step(raw) {
  if (G.state === 'jeu') spotting(Math.min(raw, .05));
  let dt = Math.min(raw, .05); const playing = G.state === 'jeu';
  if (playing && mission.plan && (hurtT -= dt) < 0) { hurtT = .5; const n = hurt().length; if (n || hurtN) objectives(); hurtN = n; }
  if (playing || G.state === 'menu' || G.state === 'fin') {
    G.scale = S.cam && playing ? (S.cam.at ? .4 : S.cam.b.t < .06 ? .06 : S.cam.b.t > S.cam.total - .05 ? .07 : .55) : 1; const w = dt * G.scale; G.time += w; U.t.value = G.time; const gu = 1 + .28 * Math.sin(G.time * .37) + .2 * Math.sin(G.time * .91 + 2) + .12 * Math.sin(G.time * 2.3), tw = .14 * Math.sin(G.time * .21), c = Math.cos(tw), s = Math.sin(tw); G.wind.set((G.windBase.x * c - G.windBase.z * s) * gu, 0, (G.windBase.x * s + G.windBase.z * c) * gu); U.wind.value.set(G.wind.x * .32, G.wind.z * .32);
    G.runQueue(); if (playing) { S.t += dt; if (!S.cam) updatePlayer(dt); updateBullets(w); if (S.ending && (S.ending.t -= dt) <= 0 && !S.cam) return showEnd(); if (!S.ammo && !S.reserve && !G.bullets.length && !S.ending && (S.out += dt) > 4) finish(false, 'Plus de munitions.'); }
    for (const a of G.animals) if (a.statue) { a.t += w; a.nGoal = a.S.up * 1.05; a.hYaw = .75 + Math.sin(a.t * .5) * .25; a.pose(0, w); a.g.rotation.y = a.yaw; } else a.update(w); for (const o of G.humans) { o.update(w); if (o.shotT > 0) o.shotT -= dt; } for (const o of G.plates) o.update(w); for (const o of G.relays) o.update(w);
    for (let i = G.parts.length - 1; i >= 0; i--) { const p = G.parts[i]; p.t += w; if (p.t > p.life) { scene.remove(p.m); p.m.material.dispose(); G.parts.splice(i, 1); continue; } p.v.multiplyScalar(Math.exp(-w * 3)); p.m.position.addScaledVector(p.v, w).addScaledVector(G.wind, w * .35); p.m.scale.setScalar(p.s * (.3 + p.t / p.life)); p.m.material.opacity = .75 * (1 - p.t / p.life); }
    if (playing) { if ((birdT -= dt) < 0) { birdT = 3 + Math.random() * 9; if (world.B.nuit) ; else if (world.B.snow === 1 || Math.random() < .2) Snd.crow(); else Snd.bird(); } Snd.wind(Math.hypot(G.wind.x, G.wind.z)); if (mission.brame && (S.brame -= dt) < 0) { S.brame = 16 + Math.random() * 22; const st = G.animals.filter(a => a.kind === 'cerf' && a.alive); if (st.length) { const a = st[Math.random() * st.length | 0], d = a.pos.distanceTo(player.pos); G.later(() => G.state === 'jeu' && Snd.brame(d, clamp(-Math.sin(ang(Math.atan2(-(a.pos.x - player.pos.x), -(a.pos.z - player.pos.z)) - player.yaw)), -1, 1)), d / 343 * 1000); } } glints(); }
  }
  if (G.state === 'menu' && menuCam) { const m = menuCam, k = Math.sin(performance.now() / 9000) * .7, wide = W / H > 1.15; camera.near = .3; camera.fov = W / H < .8 ? 62 : 42; camera.position.set(m.cx + m.dz * k, m.y, m.cz - m.dx * k); camera.lookAt(m.x + (wide ? -m.dz * 2.5 : 0), world.height(m.x, m.z) + (wide ? 1.55 : W / H < .8 ? -2.2 : 1.2), m.z + (wide ? m.dx * 2.5 : 0)); camera.updateProjectionMatrix(); if (rifle) rifle.visible = false; } else if (playing) { updateCamera(dt); followRange(dt); updateText(dt); }
  render(raw); drawHud();
}
let glintS; function glints() { if (!glintS) { glintS = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.puff, color: '#fff', blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); scene.add(glintS); } const h = G.humans.find(h => h.role === 'tireur' && h.alive); if (!h) return void (glintS.visible = false); const k = h.state === 'duel' && h.aim > .7 ? Math.max(0, Math.sin(G.time * 2.1)) ** 6 : 0, f = (h.flash = Math.max(0, (h.flash || 0) - .016)) > 0; glintS.visible = k > .02 || f; glintS.position.copy(h.pos).add(V3(Math.sin(h.yaw) * .5, h.kneel > .5 ? 1.08 : 1.5, Math.cos(h.yaw) * .5)); glintS.scale.setScalar(f ? 2.6 : .3 + k * 1.1); }
const focus = V3(), dirV = V3(), held = V3(1e9), camR = new THREE.PerspectiveCamera(50, 1, .012, 12); let heldB = 0, heldT = 0, wasFar = false, lodQ = coarse ? .9 : 1, natT = 0, lastP = V3(1e9), lastD = V3(), lastF = 0;
camR.layers.set(1);
// distance du sol dans une direction, bornée à 900 m
const _low = V3(), _side = V3(), _g = V3(), groundAt = (o, d) => { const under = t => { _g.copy(o).addScaledVector(d, t); return _g.y < world.height(_g.x, _g.z); }; let a = 20, b = 20, st = 5; while (b < 900 && !under(b)) { a = b; b += st; st *= 1.05; } if (b >= 900) return 900; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; under(m) ? b = m : a = m; } return b; };
function render(dt = .016) {
  if (!world) return; const far = camera.fov < 30 && !S.cam; camera.updateMatrixWorld(); camera.getWorldDirection(dirV); const cp = camera.getWorldPosition(V3()), T0 = Math.tan(BASE_FOV * Math.PI / 360), Tn = Math.tan(camera.fov * Math.PI / 360), zoom = Math.max(1, T0 / Tn), half = Math.atan(Tn * (far && S.ads > .92 ? Math.min(1, camera.aspect) : far && S.bino ? 1.36 : Math.hypot(1, camera.aspect))); let sz = 72;
  // point visé : conservé tant que le tremblement de la lunette ne l'éloigne pas vraiment
  if (far) {
    const b = groundAt(cp, dirV), low = groundAt(cp, _low.copy(dirV).applyAxisAngle(_side.set(-dirV.z, 0, dirV.x).normalize(), -Math.atan(Tn) * .95)); focus.copy(cp).addScaledVector(dirV, b);
    // zone d'ombres : elle ne se déplace que lorsque le terrain qu'elle couvre sort du champ, puis glisse en douceur
    if (!wasFar) heldB = heldT = b; if (heldT < low - 60 || heldT > b + 90) heldT = b; heldB += (heldT - heldB) * (1 - Math.exp(-dt * 5)); held.copy(cp).addScaledVector(dirV, heldB); held.y = world.height(held.x, held.z); sz = 150; } else { focus.copy(cp); if (S.cam && S.cam.at) focus.copy(S.cam.at); held.copy(focus); }
  world.shadowAt(held, sz); natT -= dt; if (!far) lodQ = scaleQ; const sw = far !== wasFar; wasFar = far; world.gBlade.me.visible = world.gCard.me.visible = !far; world.sCard.me.visible = far;
  if (sw || natT <= 0 || lastP.distanceTo(cp) > .7 || lastD.dot(dirV) < 1 - .02 * half * half || Math.abs(lastF - camera.fov) > .3) { natT = .4; lastP.copy(cp); lastD.copy(dirV); lastF = camera.fov; world.updateNature(cp, dirV, half * 1.1 + .02, zoom, held, far); }
  const g = world.gBlade, c = far ? world.sCard : world.gCard, px = 2 * Tn / rh, prone = player.stance === 2 && G.state === 'jeu'; g.uC.value.set(held.x, held.z); c.uC.value.set(held.x, held.z); g.uK.value.set(prone ? 5 : .6, 0, px * .5, 0); /* à la lunette, l'herbe du premier plan s'efface pour dégager la vue */ c.uK.value.set(far ? Math.min(170, zoom * [13, 19, 26][player.stance]) : prone ? 6 : 1, far ? 0 : 15, 0, c.uK.value.w);
  for (const a of G.animals) a.fur(cp.distanceTo(a.pos) / zoom);
  const R = renderer; R.shadowMap.autoUpdate = true; R.setRenderTarget(Post.rt); R.autoClear = true; if (rifle && rifle.visible) rifle.traverse(o => o.layers.set(1)); camera.layers.set(0); R.render(scene, camera);
  if (rifle && rifle.visible && !far) { world.sky.layers.set(0); for (const l of world.lights) l.layers.enable(1); R.shadowMap.autoUpdate = false; R.autoClear = false; R.clearDepth(); camR.fov = 50; camR.aspect = camera.aspect; camR.updateProjectionMatrix(); camera.matrixWorld.decompose(camR.position, camR.quaternion, camR.scale); camR.updateMatrixWorld(); const bg = scene.fog; scene.fog = null; R.render(scene, camR); scene.fog = bg; R.autoClear = true; }
  Post.out.uniforms.uV.value = S.ads > .9 ? .1 : .55; Post.finish();
}
// La toile garde une taille fixe ; seule l'image intermédiaire change de définition, et uniquement à la baisse.
let pr2 = 1, rh = 1, scaleQ = coarse ? .9 : 1; function resize() { W = innerWidth; H = innerHeight; camera.aspect = W / H; camera.updateProjectionMatrix(); pr = Math.min(maxPr, coarse ? 1.3 : 1.5); renderer.setPixelRatio(pr); renderer.setSize(W, H, false); fit(); pr2 = Math.min(2, devicePixelRatio || 1); hud.width = W * pr2; hud.height = H * pr2; }
function fit() { rh = Math.max(200, H * pr * scaleQ); Post.size(W * pr * scaleQ, rh); }
function quality(dt) { if (document.hidden || dt >= .1 && !slow++) return; acc += dt; frames++; if (acc < 3) return; const f = frames / acc; acc = frames = 0; if (f < 32 && scaleQ > .5) { scaleQ = Math.max(.5, scaleQ * (f < 18 ? .7 : .84)); fit(); if (scaleQ < .75 && world.sun.shadow.mapSize.x > 2048) { world.sun.shadow.mapSize.setScalar(2048); world.sun.shadow.map?.dispose(); world.sun.shadow.map = null; } } } let slow = 0;
addEventListener('resize', resize); resize(); G.S = S; G.step = step; G.begin = m => { mode = Object.keys(MISSIONS).find(k => MISSIONS[k].some(q => q.id === m.id)); begin(m); }; G.solve = solve; G.fire = fire; G.camera = camera; G.renderer = renderer;
loadAssets().then(() => { mats(); poster(); menu(); show('menu'); if (!/[?&]test/.test(location.search)) requestAnimationFrame(tick); }).catch(e => { console.error(e); $('attenteNom').textContent = 'Impossible de démarrer la 3D sur cet appareil'; });
