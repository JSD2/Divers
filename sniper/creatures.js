'use strict';
// Animaux, personnages, cibles et arme : maillages générés + comportements.

const LITE = coarse;
const SPECIES = {
  cerf:     { nom: 'Cerf',      H: 1.02, L: .74, rx: .215, ry: .27, neck: .62, nr: [.17, .1], up: .95, head: .4, hr: .09, ear: .19, tail: .13, top: '#6f5138', bot: '#94795c', leg: '#5d412b', mane: '#4d3423', antler: 1, v: 12, kg: 180 },
  biche:    { nom: 'Biche',     H: .92, L: .66, rx: .18, ry: .235, neck: .56, nr: [.12, .07], up: .92, head: .35, hr: .075, ear: .2, tail: .13, top: '#7d6045', bot: '#c0a27c', leg: '#6d4e34', v: 12.5, kg: 100 },
  chevreuil:{ nom: 'Chevreuil', H: .6, L: .43, rx: .125, ry: .155, neck: .36, nr: [.08, .05], up: 1.0, head: .22, hr: .055, ear: .14, tail: .03, top: '#7b5f45', bot: '#ad9474', leg: '#5f4733', antler: .33, rump: 1, v: 12, kg: 25 },
  sanglier: { nom: 'Sanglier',  H: .62, L: .66, rx: .2, ry: .29, neck: .2, nr: [.23, .17], up: -.05, head: .47, hr: .135, ear: .12, tail: .2, top: '#2f2822', bot: '#463a30', leg: '#231d19', boar: 1, v: 10, kg: 85 },
  renard:   { nom: 'Renard',    H: .33, L: .29, rx: .075, ry: .085, neck: .14, nr: [.06, .05], up: .55, head: .19, hr: .05, ear: .085, tail: .42, top: '#a4612f', bot: '#e0d2c0', leg: '#33241c', dog: 1, v: 10, kg: 7 },
  chamois:  { nom: 'Chamois',   H: .66, L: .46, rx: .15, ry: .19, neck: .34, nr: [.1, .065], up: .95, head: .23, hr: .06, ear: .11, tail: .07, top: '#4a3a2d', bot: '#6b5644', leg: '#2b211a', horn: 1, mask: 1, v: 11.5, kg: 35 },
  loup:     { nom: 'Loup',      H: .62, L: .47, rx: .125, ry: .15, neck: .26, nr: [.13, .1], up: .5, head: .28, hr: .08, ear: .1, tail: .4, top: '#77716a', bot: '#b3aa9c', leg: '#a2998b', dog: 1, v: 12, kg: 38 },
};
const MATS = {};
function mats() {
  if (MATS.fur) return MATS; const M = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, ...o });
  MATS.fur = M({ map: TEX.fur }); MATS.cloth = M({ map: TEX.camo }); MATS.plain = M({ roughness: .75 }); MATS.steel = M({ roughness: .42, metalness: .75 }); MATS.walnut = M({ map: TEX.wood, roughness: .5 }); return MATS;
}
function mesh(geo, mat, parent, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo.build(), mat); m.castShadow = m.receiveShadow = true; m.position.set(x, y, z); parent.add(m); return m; }
function pivot(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
// pelage : coquilles superposées percées de mèches
const FUR = LITE ? 9 : 16; let strand;
function furry(geo, parent, len, comb = .7) {
  const src = geo.build(), base = new THREE.Mesh(src, mats().fur); base.castShadow = base.receiveShadow = true; parent.add(base);
  if (!strand) { const S = 256, d = new Uint8Array(S * S * 4), r = rng(4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = (y * S + x) * 4; d[k] = r() * 255; d[k + 1] = 150 + r() * 105; d[k + 3] = 255; } strand = new THREE.DataTexture(d, S, S); strand.wrapS = strand.wrapT = THREE.RepeatWrapping; strand.magFilter = THREE.LinearFilter; strand.minFilter = THREE.LinearMipmapLinearFilter; strand.generateMipmaps = true; strand.anisotropy = 4; strand.needsUpdate = true; }
  const g = new THREE.InstancedBufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); const a = new Float32Array(FUR); for (let i = 0; i < FUR; i++) a[i] = (i + 1) / FUR; g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 1)); g.instanceCount = FUR;
  const m = MATS['p' + len + comb] ??= (() => { const q = new THREE.MeshLambertMaterial({ vertexColors: true, map: strand, alphaTest: .5, alphaToCoverage: true }); q.onBeforeCompile = s => { s.uniforms.tN = { value: TEX.noise }; s.vertexShader = 'attribute float aS;varying float vS;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vS=aS; transformed+=normal*${len.toFixed(4)}*aS*(1.-.35*aS); transformed.y-=${(len * .55).toFixed(4)}*aS*aS; transformed.z-=${(len * comb).toFixed(4)}*aS;`); s.fragmentShader = '#undef OPAQUE\nvarying float vS;uniform sampler2D tN;\n' + s.fragmentShader.replace('#include <map_fragment>', `vec4 st=texture2D(map,vMapUv*vec2(1.6,1.1)); vec4 cl=texture2D(tN,vMapUv*vec2(.9,.45)); float tk=st.r*.8+cl.r*.3; diffuseColor.rgb*=(.75+1.25*vS)*(.72+.5*st.g)*(.8+.4*cl.g); diffuseColor.a=.5+(tk-vS*.93-.03)*3.;`).replace('#include <alphatest_fragment>', 'if(diffuseColor.a<.3)discard; diffuseColor.a=smoothstep(.3,.7,diffuseColor.a);'); }; q.customProgramCacheKey = () => 'fur' + len + comb; return q; })();
  const f = new THREE.Mesh(g, m); f.receiveShadow = true; f.boundingSphere = src.boundingSphere; f.frustumCulled = false; f.visible = false; parent.add(f); return f;
}
const ang = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };

// intersection segment / ellipsoïde axé (centre c, rayons r) dans un repère local
function segEllipsoid(a, b, c, r) {
  const ax = (a.x - c.x) / r.x, ay = (a.y - c.y) / r.y, az = (a.z - c.z) / r.z, dx = (b.x - a.x) / r.x, dy = (b.y - a.y) / r.y, dz = (b.z - a.z) / r.z;
  const A = dx * dx + dy * dy + dz * dz, B = ax * dx + ay * dy + az * dz, C = ax * ax + ay * ay + az * az - 1, D = B * B - A * C; if (D < 0 || A === 0) return -1;
  const s = Math.sqrt(D), t = (-B - s) / A; return t >= 0 && t <= 1 ? t : C < 0 ? 0 : -1;
}

class Actor {
  constructor(G, x, z) { this.G = G; this.g = new THREE.Group(); this.pos = this.g.position; this.pos.set(x, G.world.height(x, z), z); this.yaw = 0; this.ph = Math.random() * 9; this.t = 0; this.alive = true; this.fall = 0; G.scene.add(this.g); this._i = new THREE.Matrix4(); }
  // zones : [nom, centre local, rayons, objet porteur]. Priorité à l'ordre du tableau.
  hitTest(a, b) {
    if (this.pos.distanceTo(a) > 4 + a.distanceTo(b) + 2) return null; this.g.updateMatrixWorld(true); let first = null, zone = null;
    for (const [n, c, r, o] of this.zones) { this._i.copy(o.matrixWorld).invert(); const t = segEllipsoid(a.clone().applyMatrix4(this._i), b.clone().applyMatrix4(this._i), c, r); if (t >= 0) { zone ??= n; if (first === null || t < first) first = t; } }
    return zone ? { t: first, zone, actor: this } : null;
  }
  turn(to, rate, dt) { const d = ang(to - this.yaw); this.yaw += clamp(d, -rate * dt, rate * dt); return Math.abs(d); }
  advance(v, dt) {
    const w = this.G.world, nx = this.pos.x + Math.sin(this.yaw) * v * dt, nz = this.pos.z + Math.cos(this.yaw) * v * dt; this.pos.x = clamp(nx, -HALF + 12, HALF - 12); this.pos.z = clamp(nz, -HALF + 12, HALF - 12);
    const t = w.trunkNear(this.pos.x, this.pos.z, .45); if (t) { const dx = this.pos.x - t.x, dz = this.pos.z - t.z, d = Math.hypot(dx, dz) || 1, k = t.r + .47; this.pos.x = t.x + dx / d * k; this.pos.z = t.z + dz / d * k; }
    this.pos.y = w.height(this.pos.x, this.pos.z);
  }
  center() { return this.pos.clone().setY(this.pos.y + this.mid); }
  remove() { this.G.scene.remove(this.g); this.g.traverse(o => o.geometry && o.geometry.dispose()); }
}

class Animal extends Actor {
  constructor(G, kind, x, z, herd) {
    super(G, x, z); const S = this.S = SPECIES[kind]; this.kind = kind; this.herd = herd; this.ph0 = Math.random() * 6; this.mid = S.H; this.yaw = Math.random() * TAU; this.scale = .93 + Math.random() * .14; this.g.scale.setScalar(this.scale);
    this.state = 'broute'; this.wait = 2 + Math.random() * 8; this.alarm = 0; this.nUp = S.up; this.nGoal = S.up; this.hYaw = 0; this.v = 0; this.goal = null; this.wound = 0; this.build(S); this.pose(0, 0);
    this.points = S.antler === 1 ? 2 * (4 + Math.random() * 4 | 0) : 0;
  }
  get label() { return this.S.nom + (this.points ? ` ${this.points} cors` : ''); }
  build(S) {
    const M = mats(), F = S.boar ? .05 : S.dog ? .038 : S.mask ? .024 : .016 * Math.sqrt(S.H), furs = this.furs = [], { H, L, rx, ry } = S, col = { top: S.top, bot: S.bot }; const body = this.body = pivot(this.g, 0, H, 0);
    const prof = S.boar ? [[-1, .3, .3, -.1], [-.88, .68, .66, -.02], [-.55, .92, .86, 0], [-.1, .98, .95, .02], [.35, 1.02, 1.08, .06], [.7, .98, 1.02, .05], [.98, .8, .74, 0]] : [[-1, .3, .32, .05], [-.9, .72, .7, .03], [-.62, .96, .93, .02], [-.15, .95, .88, -.02], [.3, 1.02, 1.0, -.02], [.65, .9, 1.02, .02], [.92, .62, .78, .08], [1.05, .3, .42, .14]];
    const b = new Geo().loft(prof.map(p => [p[3] * ry * 2, p[0] * L, p[1] * rx, p[2] * ry]), { ...col, seg: 18, sub: 4 });
    if (S.tail > .3) b.loft([[ry * .4, -L * .92, .03, .03], [ry * .1, -L - S.tail * .35, .055, .055], [-ry * .5, -L - S.tail * .7, .06, .06], [-ry * .9, -L - S.tail, .012, .012]], { top: S.top, bot: S.bot, seg: 8 });
    else b.loft([[ry * .55, -L * .93, .028, .028], [ry * .2, -L - S.tail * .3, .026, .026], [-ry * .1, -L - S.tail * .5, .01, .01]], { ...col, seg: 6, sub: 2 });
    if (S.rump || S.antler === 1 || S.nom === 'Biche') b.add(new THREE.SphereGeometry(1, 12, 8), trs(0, ry * .12, -L * .82).scale(V3(rx * .72, ry * .68, L * .2)), S.rump ? '#e9e0d0' : '#cdb48c');
    if (S.boar) for (let i = 0; i < 26; i++) { const z = lerp(-.3, .95, i / 25) * L, y = ry * (1.02 - .3 * ((z / L - .4) ** 2)) + .02; b.rod(V3(0, y - .03, z), V3((i % 3 - 1) * .015, y + .06, z - .05), .012, .002, '#1c1714', 4); }
    furs.push(furry(b, body, F)); this.neck = pivot(body, 0, S.boar ? .02 : ry * .42, L * (S.boar ? .84 : .8)); const [n0, n1] = S.nr;
    const nk = new Geo().loft([[-n0 * .35, -n0 * .7, n0 * .85, n0 * 1.15], [-n0 * .1, S.neck * .2, n0 * .8, n0 * 1.08], [0, S.neck * .6, lerp(n0, n1, .62), lerp(n0, n1, .5) * 1.1], [0, S.neck, n1, n1 * 1.05], [0, S.neck + n1 * .4, n1 * .7, n1 * .7]], { top: S.mane || S.top, bot: S.mane || S.bot, seg: 14 }); furs.push(furry(nk, this.neck, S.mane ? .05 : F * 1.1));
    this.head = pivot(this.neck, 0, n1 * .15, S.neck); const hl = S.head, r = S.hr, hd = new Geo();
    hd.loft(S.boar ? [[.01, -r * .7, r * .7, r * .9], [.02, r * .2, r * .95, r * 1.1], [0, hl * .4, r * .72, r * .8], [-.03, hl * .72, r * .43, r * .48], [-.035, hl * .95, r * .36, r * .38], [-.035, hl, r * .36, r * .36]] : [[0, -r * .8, r * .6, r * .7], [.005, 0, r * .95, r * 1.05], [0, hl * .3, r * .88, r * .92], [-r * .16, hl * .6, r * .55, r * .6], [-r * .26, hl * .86, r * .42, r * .44], [-r * .3, hl, r * .25, r * .27]], { top: S.mask ? '#d9c7a4' : S.top, bot: S.bot, seg: 14 });
    hd.add(new THREE.SphereGeometry(1, 10, 8), trs(0, S.boar ? -.035 : -r * .2, hl * .985).scale(V3(r * (S.boar ? .37 : .26), r * (S.boar ? .37 : .2), r * .16)), S.boar ? '#4b3a35' : '#17120f');
    for (const s of [-1, 1]) {
      hd.add(new THREE.SphereGeometry(r * .17, 10, 8), trs(s * r * (S.boar ? .74 : .82), r * .28, hl * .2), '#0c0806');
      const e = S.ear, th = S.dog ? .25 : S.boar ? .55 : .95, E = V3(s * Math.sin(th), Math.cos(th), -.25).normalize(), o = V3(s * r * .6, r * .6, -r * .15), q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), E);
      hd.add(new THREE.SphereGeometry(1, 10, 8), new THREE.Matrix4().compose(o.clone().addScaledVector(E, e * .5), q, V3(e * .24, e * .56, e * .1)), S.top); hd.add(new THREE.SphereGeometry(1, 8, 6), new THREE.Matrix4().compose(o.clone().addScaledVector(E, e * .5).add(V3(0, 0, e * .06)), q, V3(e * .15, e * .42, e * .07)), S.dog ? '#2a1d16' : '#c9b195');
      if (S.mask) hd.add(new THREE.SphereGeometry(1, 8, 6), trs(s * r * .72, r * .1, hl * .42).scale(V3(r * .22, r * .3, hl * .4)), '#2a1f18');
      if (S.boar) hd.rod(V3(s * r * .36, -.05, hl * .72), V3(s * r * .56, .015, hl * .76), .011, .003, '#e8dfc8', 5);
      if (S.horn) { let p = V3(s * .022, r * .8, .02); for (const d of [[.004, .07, .015], [.008, .06, .005], [.012, .035, -.025], [.006, -.012, -.035]]) { const n = p.clone().add(V3(s * d[0], d[1], d[2])); hd.rod(p, n, .012, .01, '#1b1613', 6); p = n; } }
      if (S.antler) this.antler(hd, s, S.antler, r);
    }
    const hs = new Geo(); hs.loft(S.boar ? [[.01, -r * .7, r * .7, r * .9], [.02, r * .2, r * .95, r * 1.1], [0, hl * .4, r * .72, r * .8], [-.03, hl * .72, r * .43, r * .48]] : [[0, -r * .8, r * .6, r * .7], [.005, 0, r * .95, r * 1.05], [0, hl * .3, r * .88, r * .92], [-r * .16, hl * .6, r * .55, r * .6]], { top: S.mask ? '#d9c7a4' : S.top, bot: S.bot, seg: 14 }); mesh(hd, M.fur, this.head); const hf = furry(hs, this.head, F * .4); furs.push(hf);
    // pattes : hanche + jarret
    this.legs = []; const lu = H * .5, ll = H * .5, k = H < .4 ? .75 : 1;
    for (const [s, f] of [[1, 1], [-1, 1], [1, 0], [-1, 0]]) {
      const hip = pivot(this.g, s * rx * .55, H, f ? L * .6 : -L * .68), u = new Geo(), w = rx * (S.boar ? .5 : .52);
      u.loft(f ? [[ry * .1, 0, w * .75, ry * .62], [-ry * .6, 0, w * .75, ry * .5], [-lu * .72, .01, w * .4, w * .5], [-lu, 0, w * .27, w * .3]] : [[ry * .2, .02, w * .8, ry * .8], [-ry * .5, .03, w * .8, ry * .72], [-lu * .68, -.01, w * .42, w * .62], [-lu, -L * .12, w * .25, w * .32]], { top: S.top, bot: S.leg, seg: 10 }); furs.push(furry(u, hip, F * .5, .2));
      const kn = pivot(hip, 0, -lu, f ? 0 : -L * .12), l = new Geo(); l.loft([[.01, 0, w * .25, w * .3], [-ll * .35, f ? 0 : .015, w * .16, w * .19], [-ll * .8, f ? 0 : .03, w * .15, w * .17], [-ll * .92, f ? .012 : .045, w * .2, w * .22]].map(a => [a[0], a[1], Math.max(a[2], .011 * k), Math.max(a[3], .012 * k)]), { top: S.leg, seg: 8 });
      l.loft([[-ll * .9, f ? .01 : .04, w * .2, w * .24], [-ll, f ? .03 : .06, w * .25, w * .34]], { top: '#15100d', seg: 8, sub: 1 }); mesh(l, M.fur, kn); this.legs.push({ hip, kn, f, s });
    }
    const z = this.zones = [
      ['coeur', V3(0, -ry * .22, L * .42), V3(rx * .62, ry * .5, L * .27), body], ['tete', V3(0, 0, hl * .32), V3(r * 1.05, r * 1.15, hl * .62), this.head], ['cou', V3(0, 0, S.neck * .5), V3(lerp(n0, n1, .5), lerp(n0, n1, .5) * 1.1, S.neck * .55), this.neck],
      ['epaule', V3(0, 0, L * .5), V3(rx, ry, L * .42), body], ['corps', V3(0, 0, -L * .15), V3(rx, ry * .97, L * .95), body]];
    for (const l of this.legs) { z.push(['patte', V3(0, -lu * .5, 0), V3(w0(rx), lu * .55, .07), l.hip]); z.push(['patte', V3(0, -ll * .5, .01), V3(.03, ll * .5, .035), l.kn]); }
    function w0(r) { return r * .3; }
  }
  antler(g, s, k, r) {
    const c = '#8a7356', tip = '#d8c9a8'; let p = V3(s * r * .4, r * .75, -.02); g.rod(p, p.clone().add(V3(s * .005, .03 * k, 0)), .03 * Math.sqrt(k), .025 * Math.sqrt(k), c, 8);
    const seg = [[.1, .16, -.1], [.13, .2, -.08], [.06, .22, .02], [-.02, .16, .08]]; let w = .021;
    seg.forEach((d, i) => {
      if (k < 1 && i > 2) return; const n = p.clone().add(V3(s * d[0] * k * (k < 1 ? .35 : 1), d[1] * k * (k < 1 ? 1.4 : 1), d[2] * k)); const w2 = w * .8; g.rod(p, n, w * Math.sqrt(k), w2 * Math.sqrt(k), c, 7);
      const T = k < 1 ? (i === 1 ? [[0, .06, .1]] : []) : [[[.03, .1, .26]], [[.03, .1, .2]], [[.02, .12, .17], [.12, .13, .0]], [[.08, .1, -.05], [-.06, .12, .04]]][i];
      for (const t of T) { const m = p.clone().add(V3(s * t[0] * .5, t[1] * .25, t[2] * .6 * (k < 1 ? .5 : 1))); g.rod(p, m, w2 * .8 * Math.sqrt(k), w2 * .55 * Math.sqrt(k), c, 6); g.rod(m, p.clone().add(V3(s * t[0], t[1] * (k < 1 ? .8 : 1), t[2] * (k < 1 ? .5 : 1))), w2 * .55 * Math.sqrt(k), .003, tip, 6); }
      p = n; w = w2;
    });
  }
  fur(d) { const v = d < (LITE ? 14 : 34); if (v !== this.furOn) { this.furOn = v; for (const f of this.furs) f.visible = v; } }
  pose(v, dt) {
    const S = this.S, run = smooth(2, 7, v), fr = v < .05 ? 0 : lerp(1.15, 1.5, run) * TAU / (S.H * lerp(1.5, 4.4, run)) * v / 1.5; this.ph += fr * dt; const amp = v < .05 ? 0 : lerp(.38, .85, run);
    for (const l of this.legs) {
      const off = run > .5 ? (l.f ? 0 : 2.5) + (l.s > 0 ? .45 : 0) : (l.f ? (l.s > 0 ? 0 : Math.PI) : (l.s > 0 ? 1.7 : 1.7 + Math.PI)), q = this.ph + off, k = Math.max(0, Math.cos(q));
      l.hip.rotation.x = -Math.sin(q) * amp; l.kn.rotation.x = (l.f ? 1 : 1) * k * amp * (l.f ? 1.5 : 1.25);
    }
    this.body.position.y = S.H + Math.abs(Math.sin(this.ph)) * .02 * S.H + run * Math.sin(this.ph + .6) * .09 * S.H; this.body.rotation.x = run * Math.sin(this.ph) * .1;
    this.nUp = lerp(this.nUp, this.nGoal, 1 - Math.exp(-dt * 2.6)); this.neck.rotation.set(-this.nUp - this.body.rotation.x, this.hYaw * .5, 0); this.head.rotation.set(this.nUp * (S.boar ? .7 : .93) + (this.nUp < 0 && !S.boar ? .75 : .22), this.hYaw * .5, 0);
  }
  scare(from, k = 1) {
    if (!this.alive) return; const first = this.state !== 'fuit'; this.state = 'fuit'; const a = Math.atan2(this.pos.x - from.x, this.pos.z - from.z) + (Math.random() - .5) * .9, d = (170 + Math.random() * 170) * k; this.goal = { x: clamp(this.pos.x + Math.sin(a) * d, -690, 690), z: clamp(this.pos.z + Math.cos(a) * d, -690, 690) }; this.wait = 30; this.alarm = 1;
    if (first) for (const o of this.G.animals) if (o !== this && o.herd === this.herd && o.alive && o.state !== 'fuit') this.G.later(() => o.alive && this.G.animals.includes(o) && o.scare(from, k), 150 + Math.random() * 600);
  }
  hit(zone, info) {
    if (!this.alive) return; this.zone ??= zone; this.info ??= info; this.G.puff(info.at, '#6b2019', .35, 5);
    if (zone === 'tete' || zone === 'cou') return this.die();
    this.shots = (this.shots || 0) + 1; const life = zone === 'coeur' ? 1.6 + Math.random() * 2.4 : zone === 'epaule' ? 4 + Math.random() * 4 : zone === 'corps' ? 24 + Math.random() * 14 : 70; this.bleed = Math.min(this.bleed ?? 1e9, this.shots > 1 ? Math.min(life, 6) : life); this.scare(this.G.player.pos, zone === 'corps' ? .6 : 1); this.drop = 0;
  }
  die() { if (!this.alive) return; this.alive = false; this.side = Math.random() < .5 ? 1 : -1; this.v0 = this.v; this.G.onAnimalDown(this); }
  sense(dt) {
    const G = this.G, p = G.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz); if (d > 420) { this.alarm = Math.max(0, this.alarm - dt * .05); return; }
    let r = 0; const st = [1, .55, .22][p.stance], mv = p.speed > 3 ? 2.6 : p.speed > .2 ? 1.25 : .32, facing = Math.cos(ang(Math.atan2(dx, dz) - this.yaw)) > -.35 ? 1 : .15, cover = lerp(1, .4, G.world.forest(p.pos.x, p.pos.z));
    if (this.sees === undefined || (this.seeT = (this.seeT || 0) - dt) < 0) { this.seeT = .8; const c = this.center(), e = p.eye(); this.sees = d < 330 && G.world.clear(c, e) && !G.world.veiled(c, e); }
    if (this.sees) r += st * mv * facing * cover * (110 / Math.max(d, 12)) ** 2 * .09;
    r += (p.speed > 3 ? 1 : p.speed > .3 ? .22 * st : 0) * (55 / Math.max(d, 8)) ** 2 * .3;
    const w = G.wind, wl = Math.hypot(w.x, w.z); if (wl > .4) { const c = -(w.x * dx + w.z * dz) / (wl * d); if (c > .82 && d < 230) { r += (c - .82) * 5 * (120 / Math.max(d, 25)) ** 1.5 * .07; this.smell = true; } else this.smell = false; }
    this.alarm = clamp(this.alarm + (r - .045) * dt, 0, 1.2);
  }
  update(dt) {
    const S = this.S, W = this.G.world;
    if (!this.alive) { if (this.fall < 1) { this.fall = Math.min(1, this.fall + dt * 1.9); const f = this.fall * this.fall * (3 - 2 * this.fall); this.advance((this.v0 || 0) * (1 - this.fall), dt); this.g.rotation.set(0, this.yaw, this.side * f * 1.5, 'YXZ'); this.pos.y += f * S.rx * .75 * this.scale; for (const l of this.legs) { l.hip.rotation.x = lerp(l.hip.rotation.x, l.f ? -.35 : .3, dt * 4); l.kn.rotation.x = lerp(l.kn.rotation.x, .5, dt * 4); } this.neck.rotation.x = lerp(this.neck.rotation.x, -.25, dt * 5); this.head.rotation.x = lerp(this.head.rotation.x, .3, dt * 5); } return; }
    this.sense(dt); this.wait -= dt; let v = 0;
    if (this.bleed !== undefined) { this.bleed -= dt; this.drop -= dt; if (this.drop < 0 && this.zone !== 'patte') { this.drop = .35; this.G.blood(this.pos); } if (this.bleed < 0) return this.die(); }
    if (this.state !== 'fuit') { if (this.alarm >= 1) this.scare(this.G.player.pos); else if (this.alarm > .38 && this.state !== 'alerte') { this.state = 'alerte'; this.wait = 4 + Math.random() * 4; } }
    if (this.state === 'fuit' || this.state === 'marche') {
      const flee = this.state === 'fuit', gx = this.goal.x - this.pos.x, gz = this.goal.z - this.pos.z, d = Math.hypot(gx, gz); let to = Math.atan2(gx, gz);
      const ax = this.pos.x + Math.sin(this.yaw) * 9, az = this.pos.z + Math.cos(this.yaw) * 9; if (W.height(ax, az) < W.waterY + .3) to = this.yaw + 1.6;
      const t = W.trunkNear(this.pos.x + Math.sin(this.yaw) * 3.5, this.pos.z + Math.cos(this.yaw) * 3.5, 1); if (t) to = this.yaw + (ang(Math.atan2(t.x - this.pos.x, t.z - this.pos.z) - this.yaw) > 0 ? -.8 : .8);
      this.turn(to, flee ? 2.6 : 1.1, dt); v = flee ? S.v * (this.zone && this.zone !== 'coeur' ? .55 : 1) * (this.zone === 'corps' ? .7 : 1) : .55 + S.H * .55; this.nGoal = S.up * (flee ? .62 : .8); this.hYaw = lerp(this.hYaw, 0, dt * 3);
      if (d < 5 || this.wait < 0) { this.state = flee ? 'alerte' : 'broute'; this.wait = flee ? 9 : 6 + Math.random() * 14; if (flee) this.alarm = .5; }
    } else if (this.state === 'alerte') { this.nGoal = S.up * 1.12; const p = this.G.player.pos; this.hYaw = lerp(this.hYaw, clamp(ang(Math.atan2(p.x - this.pos.x, p.z - this.pos.z) - this.yaw), -1.3, 1.3) * (this.alarm > .6 ? 1 : .6 * Math.sin(this.t * .8)), dt * 2.5); if (this.wait < 0) { if (this.alarm < .45) this.state = 'broute'; this.wait = 5; } }
    else { // broute
      const up = Math.sin(this.t * .33 + this.ph0) > .35; this.nGoal = up ? S.up : S.boar ? -.55 : S.dog ? S.up * .3 : -1.02; this.hYaw = lerp(this.hYaw, up ? Math.sin(this.t * .7) * .6 : Math.sin(this.t * 1.3) * .15, dt * 2);
      if (this.wait < 0) { const L = this.G.animals.find(o => o.herd === this.herd && o.alive), base = L && L !== this ? L.pos : this.pos, R = L && L !== this ? 14 : 55; for (let i = 0; i < 12; i++) { const x = clamp(base.x + (Math.random() - .5) * 2 * R, -640, 640), z = clamp(base.z + (Math.random() - .5) * 2 * R, -640, 640); if (W.height(x, z) > W.waterY + .8 && (W.forest(x, z) < .5 || i > 9)) { this.goal = { x, z }; this.state = 'marche'; this.wait = 40; break; } } this.wait = Math.max(this.wait, 5); }
    }
    this.t += dt; this.v = lerp(this.v, v, 1 - Math.exp(-dt * (v > this.v ? 3 : 4))); if (this.v > .03) this.advance(this.v, dt); this.pose(this.v, dt);
    const sl = Math.atan2(W.height(this.pos.x + Math.sin(this.yaw) * S.L, this.pos.z + Math.cos(this.yaw) * S.L) - W.height(this.pos.x - Math.sin(this.yaw) * S.L, this.pos.z - Math.cos(this.yaw) * S.L), 2 * S.L); this.g.rotation.set(-sl * .85, this.yaw, 0, 'YXZ');
  }
}


const ROLES = {
  sentinelle: { nom: 'Sentinelle', coat: '#6c7048', pants: '#5b5c42', hat: 'casque', gun: 1 },
  garde:      { nom: 'Garde', coat: '#5c5a50', pants: '#48463f', hat: 'casque', gun: 1 },
  officier:   { nom: 'Officier au béret rouge', coat: '#3c4034', pants: '#33342c', hat: 'beret', long: 1 },
  civil:      { nom: 'Technicien civil', coat: '#d98a2b', pants: '#33475c', hat: 'chantier', civil: 1 },
  tireur:     { nom: 'Tireur adverse', coat: '#c9ccc8', pants: '#b9bcb6', hat: 'capuche', gun: 1, long: 1 },
};
class Human extends Actor {
  constructor(G, o) { super(G, 0, 0); Object.assign(this, { i: 0, wait: 1 + Math.random() * 3, state: 'patrouille', shootT: 3, v: 0, kneel: 0, aim: 0, base: 0, ...o }); this.R = ROLES[o.role]; this.mid = 1.2; const p = o.path[0]; this.pos.set(p[0], this.gy(p[0], p[1]), p[1]); this.yaw = o.yaw ?? Math.random() * TAU; this.build(this.R); this.pose(0); }
  gy(x, z) { return this.G.world.height(x, z) + this.base; }
  get label() { return this.R.nom; }
  build(R) {
    const M = mats(), b = this.root = pivot(this.g, 0, 0, 0), T = this.torso = pivot(b, 0, .93, 0), t = new Geo(), skin = '#b98d6f', c = R.coat;
    t.loft([[R.long ? -.42 : -.12, 0, .2, .15], [-.05, 0, .175, .125], [.12, 0, .165, .12], [.32, .01, .2, .135], [.44, 0, .212, .13], [.525, -.01, .165, .095], [.58, -.01, .07, .07]], { top: c, seg: 16 }); if (!R.civil) t.box(0, .3, .115, .3, .26, .09, '#4a4b38'); t.loft([[-.03, 0, .182, .132], [.03, 0, .182, .132]], { top: '#2b261f', seg: 16, sub: 1 }); if (R.civil) for (const y of [.12, .3]) t.loft([[y, .005, .195, .137], [y + .05, .005, .2, .14]], { top: '#e8e6d0', seg: 16, sub: 1 }); if (R.gun) t.box(0, .28, -.19, .3, .4, .16, '#55573f'); mesh(t, R.civil ? M.plain : M.cloth, T);
    const H = this.headP = pivot(T, 0, .6, .01), h = new Geo(); h.loft([[-.06, -.01, .055, .055], [.02, 0, .058, .065], [.06, .012, .07, .088], [.13, .008, .079, .1], [.2, 0, .074, .092], [.245, -.01, .035, .05]], { top: skin, seg: 14 }); h.add(new THREE.SphereGeometry(.018, 6, 5), trs(0, .11, .11), skin); for (const s of [-1, 1]) h.add(new THREE.SphereGeometry(.0115, 6, 5), trs(s * .031, .14, .094), '#1a1512'); mesh(h, M.plain, H);
    const k = new Geo(), dome = (r, y, col, a = 1.75, sx = 1, sz = 1.15) => k.add(new THREE.SphereGeometry(r, 18, 10, 0, TAU, 0, a), trs(0, y, 0).scale(V3(sx, 1, sz)), col);
    if (R.hat === 'casque') { dome(.118, .15, '#5a5c42'); k.cyl(0, .13, 0, .128, .12, .025, '#5a5c42', 0, 0, 0, 18); } if (R.hat === 'chantier') { dome(.115, .16, '#f0ede2', 1.6); k.cyl(0, .16, .03, .14, .13, .015, '#f0ede2', 0, 0, 0, 18); }
    if (R.hat === 'beret') k.add(new THREE.SphereGeometry(.13, 18, 10), trs(.03, .215, -.005, 0, 0, -.22).scale(V3(1.08, .36, 1.12)), '#b3121d'); if (R.hat === 'capuche') { dome(.13, .12, c, 2.1); k.loft([[-.08, -.02, .11, .1], [.06, -.03, .115, .11]], { top: c, seg: 14 }); } mesh(k, M.plain, H);
    this.arms = []; for (const s of [-1, 1]) { const sh = pivot(T, s * .186, .455, 0), a = new Geo(); a.loft([[.055, 0, .045, .055], [-.02, 0, .068, .072], [-.2, 0, .052, .056], [-.29, 0, .045, .048]], { top: c, seg: 10 }); mesh(a, R.civil ? M.plain : M.cloth, sh); const el = pivot(sh, 0, -.28, 0), f = new Geo(); f.loft([[.02, 0, .046, .049], [-.12, 0, .043, .045], [-.24, 0, .033, .034]], { top: c, seg: 10 }); f.loft([[-.23, 0, .03, .034], [-.29, .01, .036, .042], [-.345, .015, .018, .026]], { top: R.civil ? skin : '#2f2c26', seg: 8 }); mesh(f, R.civil ? M.plain : M.cloth, el); this.arms.push({ sh, el, s }); }
    this.legs = []; for (const s of [-1, 1]) { const hip = pivot(b, s * .095, .93, 0), a = new Geo(); a.loft([[.03, 0, .09, .11], [-.1, 0, .09, .105], [-.3, .01, .07, .078], [-.45, .01, .056, .062]], { top: R.pants, seg: 10 }); mesh(a, M.cloth, hip); const kn = pivot(hip, 0, -.45, .01), f = new Geo(); f.loft([[.02, 0, .056, .062], [-.14, -.012, .056, .064], [-.32, 0, .045, .048]], { top: R.pants, seg: 10 }); f.loft([[-.28, 0, .05, .054], [-.4, 0, .046, .055], [-.44, .02, .05, .09], [-.475, .045, .05, .135]], { top: '#221c17', seg: 10, sub: 2 }); mesh(f, M.cloth, kn); this.legs.push({ hip, kn, s }); }
    if (R.gun) { this.gun = pivot(T, .02, .22, .2); const g = new Geo(); g.box(0, 0, 0, .045, .075, .34, '#2a2a28'); g.box(0, -.035, -.27, .04, .1, .24, '#3a3026'); g.cyl(0, .012, .36, .012, .01, .42, '#1e1e1d', Math.PI / 2); g.box(0, -.12, .06, .03, .17, .06, '#222'); g.box(0, .005, .24, .05, .05, .22, '#3a3026'); g.cyl(0, .07, .02, .024, .024, .24, '#1a1a1a', Math.PI / 2); mesh(g, M.plain, this.gun); }
    this.zones = [['tete', V3(0, .12, 0), V3(.1, .15, .12), H], ['torse', V3(0, .24, 0), V3(.215, .34, .16), T], ['corps', V3(0, 0, 0), V3(.18, .22, .15), T]]; for (const l of this.legs) this.zones.push(['jambe', V3(0, -.2, 0), V3(.085, .28, .1), l.hip], ['jambe', V3(0, -.2, 0), V3(.06, .28, .08), l.kn]); for (const a of this.arms) this.zones.push(['bras', V3(0, -.14, 0), V3(.06, .2, .065), a.sh], ['bras', V3(0, -.15, 0), V3(.045, .2, .05), a.el]);
  }
  pose(dt) {
    const v = this.v, run = smooth(1.6, 4, v), a = v < .05 ? 0 : lerp(.45, .85, run); this.ph += v * dt * lerp(4.1, 2.9, run); const k = this.kneel, q = this.aim, idle = Math.sin(this.t * 1.3) * .012;
    for (const l of this.legs) { const p = this.ph + (l.s > 0 ? 0 : Math.PI), w = 1 - k; l.hip.rotation.x = -Math.sin(p) * a * w + k * (l.s > 0 ? -.12 : -1.45); l.kn.rotation.x = (Math.max(0, Math.cos(p)) * a * 1.35 + .04) * w + k * 1.55; }
    this.root.position.y = -k * .43 + Math.abs(Math.sin(this.ph)) * .03 * (v > .05); this.torso.rotation.set(run * .18 + k * .08 + idle, 0, 0);
    if (this.gun) { for (const m of this.arms) { m.sh.rotation.set(lerp(m.s > 0 ? -.25 : -.75, m.s > 0 ? -.95 : -1.45, q), 0, lerp(m.s > 0 ? -.12 : .32, m.s > 0 ? .1 : .33, q), 'YXZ'); m.el.rotation.set(lerp(-1.35, m.s > 0 ? -1.5 : -.25, q), 0, lerp(m.s > 0 ? -.55 : .5, m.s > 0 ? -.35 : 0, q)); } this.gun.position.set(lerp(.02, .11, q), lerp(.2, .52, q), lerp(.21, .3, q)); this.gun.rotation.set(lerp(.62, 0, q), lerp(1.0, 0, q), 0, 'YXZ'); }
    else for (const m of this.arms) { m.sh.rotation.set(Math.sin(this.ph + (m.s > 0 ? Math.PI : 0)) * -a * .8 + (this.role === 'officier' && v < .1 ? .3 : 0), 0, m.s * .1); m.el.rotation.set(-.25 - run * .9 - (this.work ? .7 + .4 * Math.sin(this.t * 3 + m.s) : 0), 0, 0); }
    this.headP.rotation.y = v < .1 && !q ? Math.sin(this.t * .45 + this.ph) * .7 : 0;
  }
  hit(zone, info) { if (!this.alive) return; this.zone = zone; this.info = info; this.alive = false; this.back = Math.random() < .6 ? -1 : 1; this.G.puff(info.at, '#6d625a', .3, 4); this.G.onHumanDown(this); }
  alert() { if (!this.alive || this.state === 'alerte' || this.state === 'fuite') return; this.state = this.exit ? 'fuite' : this.R.civil ? 'fuite' : 'alerte'; this.wait = this.exit ? 1.5 + Math.random() : Math.random() * 1.2; this.i = 0; this.shootT = 3.5 + Math.random() * 4; this.lostT = 0; }
  // Regard réel du soldat, debout ou accroupi : relief, murs, caisses, troncs, feuillages et buissons l'arrêtent.
  look4() { const w = this.G.world, e = this.G.player.eye(), at = y => { const a = V3(this.pos.x, this.pos.y + y, this.pos.z); return w.clear(a, e) && !w.veiled(a, e); }; this.seeLow = at(1.05); this.seeHigh = at(1.55); this.seeT = .3 + Math.random() * .1; }
  get sees() { return this.kneel > .5 ? this.seeLow : this.seeHigh; }
  goTo(x, z, v, dt) { const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz); if (d < .35) { this.v = lerp(this.v, 0, dt * 8); return true; } this.turn(Math.atan2(dx, dz), 5, dt); this.v = lerp(this.v, v, dt * 4); const s = Math.min(this.v * dt, d); this.pos.x += dx / d * s; this.pos.z += dz / d * s; this.pos.y = this.gy(this.pos.x, this.pos.z); return false; }
  update(dt) {
    this.t += dt; const G = this.G, p = G.player.pos;
    if (!this.alive) { if (this.fall < 1) { this.fall = Math.min(1, this.fall + dt * 1.7); const f = this.fall ** 2; this.g.rotation.set(this.back * f * 1.52, this.yaw, 0, 'YXZ'); this.pos.y = this.gy(this.pos.x, this.pos.z) + f * .13; this.root.position.y = lerp(this.root.position.y, 0, dt * 3); for (const l of this.legs) { l.hip.rotation.x = lerp(l.hip.rotation.x, -.15 * l.s, dt * 5); l.kn.rotation.x = lerp(l.kn.rotation.x, .3 + .15 * l.s, dt * 5); } for (const m of this.arms) m.sh.rotation.z = lerp(m.sh.rotation.z, m.s * 1.1, dt * 5); } return; }
    if (this.R.gun && (this.seeT = (this.seeT ?? 0) - dt) < 0) this.look4();
    this.wait -= dt; const face = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); let kn = 0, am = 0;
    if (this.state === 'patrouille') { const q = this.path[this.i]; if (this.goTo(q[0], q[1], 1.25, dt) && this.wait < 0) { if (this.path.length > 1) { this.i = (this.i + 1) % this.path.length; this.wait = 4 + Math.random() * 7; } } else if (this.v < .1 && this.look !== undefined) this.turn(this.look, 2, dt); if (this.v > .5) this.wait = Math.max(this.wait, 3); }
    else if (this.state === 'fuite') { if (this.wait < 0) { const q = (this.exit || this.hide || this.path)[this.i]; if (q && this.goTo(q[0], q[1], this.exit ? 2.7 : 4, dt)) { if (this.i < (this.exit || this.hide || this.path).length - 1) this.i++; else if (this.exit) G.onEscape(this); else kn = 1; } } else this.v = lerp(this.v, 0, dt * 6); }
    else if (this.state === 'alerte') {
      if (this.wait < 0) { const c = this.cover, there = !c || this.goTo(c[0], c[1], 4.2, dt); if (there) { this.v = lerp(this.v, 0, dt * 8); this.turn(face, 3, dt); const vu = this.seeLow || this.seeHigh; this.lostT = vu ? 0 : (this.lostT || 0) + dt;
        // Sans ligne de vue il ne tire pas ; au bout d'un moment il sort et cherche un autre poste. S'il ne voit que debout, il se lève et s'expose.
        if (vu) this.shootT -= dt; else this.shootT = Math.max(this.shootT, 2.5); kn = !vu || this.seeLow && !this.stand || this.shootT > 1.6 ? 1 : 0; am = vu && this.shootT < 2.2 ? 1 : .4;
        if (this.shootT < 0) { if (this.kneel > .5 && !this.seeLow || this.kneel <= .5 && !this.seeHigh) this.shootT = .4; else { this.shootT = 3 + Math.random() * 4; if (G.located > .75) G.enemyShot(this); } }
        if (this.lostT > 9 && !this.base && this.path.length > 1) { this.lostT = 0; this.cover = this.path[Math.random() * this.path.length | 0]; } } }
    } else if (this.state === 'duel') { kn = 1; am = 1; this.turn(face, 2, dt); if (this.seeLow || this.shootT > 2) this.shootT -= dt; this.lostT = this.seeLow ? 0 : (this.lostT || 0) + dt; if (this.lostT > 9) { this.lostT = 0; this.after = .01; } if (this.shootT < 0 && this.seeLow && G.located > .4) { G.enemyShot(this); this.shootT = this.rate || 13; this.after = 1.5; } if (this.after > 0 && (this.after -= dt) <= 0) { const s = this.path; let n; do n = Math.random() * s.length | 0; while (n === this.i); this.i = n; this.state = 'bouge'; } }
    else if (this.state === 'bouge') { const q = this.path[this.i]; if (this.goTo(q[0], q[1], 3.4, dt)) this.state = 'duel'; }
    this.kneel = lerp(this.kneel, this.v > .6 ? 0 : kn, 1 - Math.exp(-dt * 5)); this.aim = lerp(this.aim, am, 1 - Math.exp(-dt * 4)); this.g.rotation.set(0, this.yaw, 0, 'YXZ'); this.pose(dt);
  }
}

// Cible acier : plaque ronde ou silhouette suspendue
class Plate extends Actor {
  constructor(G, o) {
    super(G, o.x, o.z); Object.assign(this, o); this.mid = o.y || 1.1; this.alive = true; const M = mats(), y = this.mid, r = o.r, f = new Geo(); f.rod(V3(-r - .15, 0, 0), V3(-r - .15, y + r + .12, 0), .03, .03, '#55504a'); f.rod(V3(r + .15, 0, 0), V3(r + .15, y + r + .12, 0), .03, .03, '#55504a'); f.rod(V3(-r - .2, y + r + .12, 0), V3(r + .2, y + r + .12, 0), .025, .025, '#55504a'); mesh(f, M.plain, this.g);
    this.sw = pivot(this.g, 0, y + r + .12, 0); const p = new Geo(); p.cyl(0, -r - .12, 0, r, r, .025, '#f3efe4', Math.PI / 2, 0, 0, 32); p.cyl(0, -r - .12, .014, r * .33, r * .33, .006, '#e2561b', Math.PI / 2, 0, 0, 24); mesh(p, M.plain, this.sw); this.a = 0; this.va = 0; this.marks = []; this.zones = [['plaque', V3(0, -r - .12, 0), V3(r, r, .03), this.sw]]; this.label = o.nom; this.yaw = 0; if (o.sign) this.panel(o.sign);
  }
  panel(t) { const x = canvasTex(256, 128, c => { c.fillStyle = '#e2561b'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#fff'; c.font = '700 92px "Saira Condensed",Arial Narrow,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 128, 70); }), k = clamp(this.dist / 260, .7, 3.4), m = new THREE.Mesh(new THREE.PlaneGeometry(1.1 * k, .55 * k), new THREE.MeshLambertMaterial({ map: x })); m.position.set(this.r + .8 + k * .6, .35 * k + .5, 0); this.g.add(m); }
  hit(zone, info) { this.va += 5 + Math.random() * 2; const l = this.sw.worldToLocal(info.at.clone()), m = new THREE.Mesh(new THREE.CircleGeometry(clamp(this.r * .09, .012, .05), 12), new THREE.MeshBasicMaterial({ color: '#3b3a38' })); m.position.set(l.x, l.y, .02); this.sw.add(m); this.marks.push(l); info.off = Math.hypot(l.x, l.y + this.r + .12) * 100; this.G.puff(info.at, '#b9b2a6', .25, 5); this.G.onPlate(this, info); }
  update(dt) { this.t += dt; this.va -= (this.a * 38 + this.va * 1.1) * dt; this.a += this.va * dt; this.sw.rotation.x = -this.a * .5; if (this.move) { this.pos.x = this.x + Math.sin(this.t * this.move[1]) * this.move[0]; this.pos.y = this.G.world.height(this.pos.x, this.pos.z); } }
}
// Boîtier de relais radio (objectif matériel)
class Relay extends Actor {
  constructor(G, o) { super(G, o.x, o.z); this.label = o.nom; this.mid = 1.25; const M = mats(), g = new Geo(); g.cyl(0, .5, 0, .06, .06, 1, '#6d6b66'); g.box(0, 1.25, 0, .62, .72, .34, '#c9c5b8'); g.box(0, 1.25, .175, .5, .58, .02, '#a9a597'); g.box(0, 1.42, .19, .22, .12, .01, '#d6a312'); for (let i = 0; i < 5; i++) g.box(0, 1.02 + i * .05, .19, .36, .015, .01, '#55534c'); g.cyl(.2, 1.9, 0, .012, .008, .9, '#ddd'); mesh(g, M.plain, this.g); this.led = new THREE.Mesh(new THREE.SphereGeometry(.03, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff3b1f' })); this.led.position.set(-.18, 1.5, .19); this.g.add(this.led); this.zones = [['boitier', V3(0, 1.25, 0), V3(.36, .42, .22), this.g]]; }
  hit(z, info) { if (!this.alive) return; this.alive = false; this.info = info; this.led.material.color.set('#111'); this.G.puff(info.at, '#ffd9a0', .5, 10); this.G.puff(this.center(), '#4c4844', 1.6, 12); this.G.onRelay(this); }
  update(dt) { this.t += dt; if (this.alive) this.led.visible = this.t % 1.2 < .7; }
}

// ---------- Arme en vue subjective (pointe vers -Z) ----------
const WEAPONS = {
  r308: { nom: 'Bolt .308 Win', court: '.308', v0: 790, k: .00074, m: 11.3, mag: 5, zoom: [4, 16], stock: '#4c5138', recul: 1, desc: 'Polyvalente, recul doux, jusqu’à 700 m' },
  r338: { nom: 'Lourde .338 LM', court: '.338', v0: 895, k: .00048, m: 16.2, mag: 5, zoom: [5, 25], stock: '#8d7c58', recul: 1.6, desc: 'Trajectoire tendue, pour les longues distances' },
  r300: { nom: 'Chasse .300 WM', court: '.300', v0: 940, k: .00072, m: 11.7, mag: 3, zoom: [3, 12], stock: '#8a5a33', wood: 1, recul: 1.35, desc: 'Crosse noyer, légère et rapide' },
  r7x64: { nom: 'Chasse 7×64', court: '7×64', v0: 850, k: .00076, m: 10.5, mag: 4, zoom: [2.5, 10], stock: '#6e4427', wood: 1, recul: .9, desc: 'Classique des forêts françaises' },
};
// Mitaines, doigts nus et manches. Chaque sommet porte sa matière (cuir, peau) et sa place sur le doigt :
// plis d'articulation, ongles et coutures sont dessinés au pixel près dans le matériau.
function handGeo(q) {
  if (q.geo) return q.geo; const g = q.geo = new THREE.BufferGeometry(), f = (s, T, k) => Float32Array.from(new T(bytes(s)), v => v / k), c = f(q.c, Uint8Array, 255), C = new Float32Array(c.length * 3), A = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(a, k)); c.forEach((v, i) => C.fill(v * v, i * 3, i * 3 + 3));
  A('position', f(q.p, Int16Array, q.k), 3); A('normal', f(q.n, Int8Array, 127), 3); A('color', C, 3); if (q.m) { A('aM', f(q.m, Uint8Array, 255), 2); A('aD', f(q.d, Uint16Array, 65535), 3); } g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(q.i)), 1)); return g;
}
const BRUIT = `float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float gs(float x,float s){x/=s;return exp(-x*x);}
float toile(vec3 p,float f){vec3 q=p*f;float k=1.-smoothstep(.5,1.6,length(fwidth(q)));return k*sin(q.x+q.y)*sin(q.z-q.y);}`;
const MAIN = `varying vec2 vM;varying vec3 vD;
// position sur le doigt : u (articulations à 1, 2, 3, bout à 4), dos et côté en millimètres
vec3 lieu(vec3 d){return vec3(d.x*5.,(d.y-.5)*30.,(d.z-.5)*30.);}
float ongle(vec3 l){vec2 q=vec2((l.x-3.70)/.25,l.z/5.6);float e=pow(pow(abs(q.x),3.)+pow(abs(q.y),3.),1./3.);return l.y>0.?1.-e:-1.;}
float plis(vec3 l,vec3 p){float w=.35*(vn(p*420.)-.5),a=0.;
  float dos=smoothstep(1.,5.,l.y),pau=smoothstep(-1.,-5.,l.y);
  for(int i=2;i<4;i++){float x=l.x-float(i),y=x+w*.12+.012*sin(l.z*.9);
    a+=dos*gs(x,.13)*(gs(y,.022)+.8*gs(y-.075,.018)+.8*gs(y+.075,.018)+.5*gs(y-.14,.016)+.5*gs(y+.14,.016));
    a+=(1.-dos)*(gs(y,.026)+.55*gs(y+.07,.02));}
  return a;}
float relief(vec3 p,vec3 d,vec2 m){vec3 l=lieu(d);
  float t=.00016*toile(p,2600.)+.0005*vn(p*190.),b=vn(p*620.),c=.0004*vn(p*260.)+.00022*abs(b*2.-1.)+.0001*vn(p*1500.);
  float g=mix(t,c,smoothstep(.47,.53,m.x))-.0009*gs(m.x-.5,.045);
  float on=smoothstep(0.,.10,ongle(l)),s=-.00055*plis(l,p)+.00010*vn(p*1300.)+.00022*vn(p*330.);
  s=mix(s,.00025,on)-.0005*gs(ongle(l)-.02,.05);
  return mix(g,s,step(.5,m.y));}`;
const MAIN_COUL = `vec3 lu=lieu(vD);float fm=fwidth(vM.x)*.7+.004,km=smoothstep(.5-fm,.5+fm,vM.x),jo=gs(vM.x-.5,.035),pt=gs(vM.x-.6,.016)*step(.4,fract((vG.x+vG.y*.7+vG.z)*260.))*smoothstep(18.,34.,length(vec2(dFdx(vM.x),dFdy(vM.x)))/length(vec2(length(dFdx(vG)),length(dFdy(vG)))));
 vec3 ga=mix(diffuseColor.rgb/vColor,uL,km)*(.78+.44*vn(vG*100.))*(1.-.6*jo);ga=mix(ga,vec3(.30,.27,.19),pt*.7);
 float ou=gs(vM.y-.40,.012);ga*=1.-.45*ou-.35*smoothstep(.47,.5,vM.y);
 float pl=plis(lu,vG),on=ongle(lu),no=smoothstep(0.,.08,on),ro=.55*(gs(lu.x-2.,.2)+gs(lu.x-3.,.16))+.8*smoothstep(3.45,4.,lu.x);
 vec3 pe=mix(vec3(.50,.27,.17),vec3(.56,.21,.145),clamp(ro,0.,1.)*.75)*(.86+.28*vn(vG*150.))*(.93+.14*vn(vG*700.));
 pe=mix(pe,pe*vec3(1.12,1.02,.98),smoothstep(0.,-5.,lu.y));pe*=1.-vec3(.38,.46,.5)*min(1.,pl);
 vec3 nl=mix(vec3(.60,.33,.255),vec3(.70,.55,.44),smoothstep(3.87,3.91,lu.x));nl=mix(nl,vec3(.68,.47,.39),gs(lu.x-3.47,.05)*.6);
 pe=mix(pe,nl,no);pe*=1.-.45*gs(on-.0,.07);
 float ps=smoothstep(.5-fwidth(vM.y),.5+fwidth(vM.y),vM.y);pe*=mix(1.,.55,gs(vM.y-.52,.05));
 diffuseColor.rgb=mix(ga,pe,ps)*vColor;`;
function handMats(hunt) {
  const mk = (id, o, relief, tint, cuir) => MATS[id] ??= (() => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, ...o }), G = !!cuir, rel = G ? 'relief(vG+gX,vD+dX,vM+mX)' : 'relief(vG+gX)', x = a => rel.replace(/X/g, a); m.customProgramCacheKey = () => id;
    m.onBeforeCompile = s => {
      s.uniforms.tC = { value: TEX.camo }; s.uniforms.uL = { value: new THREE.Color(cuir || '#fff') };
      s.vertexShader = 'varying vec3 vG,vGn;' + (G ? 'attribute vec2 aM;attribute vec3 aD;varying vec2 vM;varying vec3 vD;' : '') + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vG=position; vGn=normal;' + (G ? 'vM=aM; vD=aD;' : ''));
      s.fragmentShader = 'varying vec3 vG,vGn;uniform sampler2D tC;uniform vec3 uL;\n' + BRUIT + relief + '\n' + s.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + tint)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (G ? 'roughnessFactor=mix(mix(roughnessFactor,.6,km),mix(.52,.3,no),ps);' : ''))
        .replace('#include <normal_fragment_maps>', `{ vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),gx=dFdx(vG),gy=dFdy(vG),r1=cross(sy,normal),r2=cross(normal,sx);${G ? 'vec3 dx=dFdx(vD),dy=dFdy(vD);vec2 mx=dFdx(vM),my=dFdy(vM);float hg=relief(vG,vD,vM);' : 'float hg=relief(vG);'} float dt=dot(sx,r1); vec3 gr=sign(dt)*((${x('x')}-hg)*r1+(${x('y')}-hg)*r2); normal=normalize(abs(dt)*normal-gr); }`);
    }; return m; })();
  const tis = 'float relief(vec3 p){return .00022*toile(p,2100.)+.0009*vn(p*170.);}';
  return hunt ? { gant: mk('gantC', { color: '#6f6a4c', roughness: .9 }, MAIN, MAIN_COUL, '#5a3c27'), manche: mk('mancheC', { color: '#59603f', roughness: .95 }, tis, 'diffuseColor.rgb*=.8+.4*vn(vG*260.);') }
    : { gant: mk('gantS', { color: '#5d614e', roughness: .9 }, MAIN, MAIN_COUL, '#4b4a3f'), manche: mk('mancheS', { color: '#ffffff', roughness: .95 }, tis, 'vec3 w=pow(abs(normalize(vGn)),vec3(4.));w/=w.x+w.y+w.z; diffuseColor.rgb*=(texture2D(tC,vG.zy*3.).rgb*w.x+texture2D(tC,vG.xz*3.).rgb*w.y+texture2D(tC,vG.xy*3.).rgb*w.z)*vec3(.34,.36,.24);') };
}
// fusil photogrammétrique (Poly Haven, CC0) ; la crosse prend la teinte de l'arme choisie
function buildRifle(W) {
  const M = mats(), g = new THREE.Group(), m = new Geo(), b = g.bolt = pivot(g, 0, .0227, .1), key = W.stock, tint = (n) => MATS['fusil' + n + key] ??= (() => {
    const k = 'fusil_' + n, q = new THREE.MeshStandardMaterial({ map: TEX[k], roughnessMap: TEX[k + '_arm'], metalnessMap: TEX[k + '_arm'], roughness: 1, metalness: 1, normalMap: TEX[k + '_n'], normalScale: new THREE.Vector2(1, -1), envMap: MATS.steel.envMap, envMapIntensity: 1, aoMap: TEX[k + '_arm'], aoMapIntensity: 1 }); q.metalLit = true;
    if (!W.wood && !/acces/.test(n)) { q.onBeforeCompile = s => { s.uniforms.uS = { value: new THREE.Color(key) }; s.fragmentShader = 'uniform vec3 uS;\n' + s.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n { float l=dot(diffuseColor.rgb,vec3(.33)); diffuseColor.rgb=mix(uS*(.55+l*3.2),diffuseColor.rgb,smoothstep(.25,.6,metalnessFactor)); }'); }; q.customProgramCacheKey = () => 'crosse'; } return q; })();
  for (const p of ASSETS.fusil) {
    if (p.nom === 'wrap' && !W.wood) continue; const glass = /glass/.test(p.mat), e = p.g ??= unpack(p), o = new THREE.Mesh(e, glass ? (MATS.verre ??= new THREE.MeshStandardMaterial({ color: '#16243c', roughness: .06, metalness: .8, envMap: MATS.steel.envMap })) : tint(p.mat)), par = /bolt_/.test(p.nom) ? b : g; o.rotation.y = Math.PI / 2;
    o.position.set(0, -.028, -.22).sub(par.position); par.add(o);
  }
  if (!W.wood) { m.cyl(0, .0227, -.85, .014, .014, .11, '#26282a', Math.PI / 2, 0, 0, 20); for (let i = 0; i < 3; i++) m.box(0, .0227, -.825 - i * .026, .031, .009, .009, '#0c0c0c'); mesh(m, M.steel, g); }
  // mains gantées : la droite forme un groupe à part, pour aller manœuvrer la culasse
  const mats2 = handMats(!!W.wood); g.hands = {}; for (const c of 'rl') { const h = g.hands[c] = pivot(g, 0, 0, 0); for (const k of ['gant', 'manche']) h.add(new THREE.Mesh(handGeo(ASSETS.mains[c][k]), mats2[k])); }
  g.traverse(o => { o.castShadow = false; o.frustumCulled = false; }); return g;
}
