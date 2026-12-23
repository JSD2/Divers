/* Le snowboardeur. Repère local : l'avant de la planche vers -z, le buste regarde +x.
   Le corps est une seule surface (champ de distance polygonisé) déformée par des os. */
const J0 = { // articulations au repos
  pel: [0, .93, 0], che: [0, 1.40, 0], nek: [0, 1.52, 0],
  shL: [0, 1.385, -.18], elL: [0, 1.16, -.405], wrL: [0, .955, -.61], haL: [0, .87, -.69],
  shR: [0, 1.385, .18], elR: [0, 1.16, .405], wrR: [0, .955, .61], haR: [0, .87, .69],
  hiL: [0, .90, -.095], knL: [.02, .49, -.135], anL: [0, .09, -.165],
  hiR: [0, .90, .095], knR: [.02, .49, .135], anR: [0, .09, .165]
};
const BONES = [['pel', 'che'], ['che', 'nek'], ['shL', 'elL'], ['elL', 'wrL'], ['wrL', 'haL'], ['shR', 'elR'], ['elR', 'wrR'], ['wrR', 'haR'], ['hiL', 'knL'], ['knL', 'anL'], ['hiR', 'knR'], ['knR', 'anR'], ['anL', 'ftL'], ['anR', 'ftR']];
J0.ftL = [0, 0, -.165]; J0.ftR = [0, 0, .165];

function boneMatrix(a, b, ref, out) {
  const Y = boneMatrix.y.subVectors(b, a).normalize(), X = boneMatrix.x.copy(ref).addScaledVector(Y, -ref.dot(Y)).normalize(), Z = boneMatrix.z.crossVectors(X, Y);
  return out.makeBasis(X, Y, Z).setPosition(a);
}
boneMatrix.x = new V3(); boneMatrix.y = new V3(); boneMatrix.z = new V3();

const TENUES = [ // veste, empiècement, pantalon, cou, casque, écran du masque
  { jacket: [.86, .30, .055], jacket2: [.93, .90, .84], pants: [.075, .095, .13], buff: [.05, .12, .2], cas: 0xeef1f3, ver: 0xd8702c },
  { jacket: [.55, .03, .05], jacket2: [.08, .08, .1], pants: [.55, .53, .48], buff: [.1, .1, .1], cas: 0x16181c, ver: 0x4aa3c7 },
  { jacket: [.03, .20, .52], jacket2: [.80, .84, .88], pants: [.04, .045, .06], buff: [.6, .05, .06], cas: 0xc4212a, ver: 0xc9a13a },
  { jacket: [.04, .30, .20], jacket2: [.75, .62, .10], pants: [.16, .11, .07], buff: [.7, .6, .3], cas: 0xe6b422, ver: 0x7a4bb0 },
  { jacket: [.66, .10, .33], jacket2: [.18, .05, .20], pants: [.70, .72, .75], buff: [.2, .05, .2], cas: 0xf2f2f2, ver: 0x35b28f },
  { jacket: [.70, .72, .74], jacket2: [.04, .045, .055], pants: [.60, .13, .03], buff: [.03, .03, .03], cas: 0x2c5fa8, ver: 0xd04a35 }
];
const FIXES = { glove: [.03, .032, .037], boot: [.045, .045, .05], sole: [.35, .35, .36], zip: [.1, .1, .1] }, CORPS = {};
function corps(h, tenue) { // une seule sculpture par finesse, recolorée pour chacun
  const c = CORPS[h] ||= bodyGeometry(h), g = c.g.clone(), C = { ...FIXES, ...tenue }; g.setAttribute('color', new THREE.Float32BufferAttribute(c.L.flatMap(k => C[k]), 3)); return g;
}
function bodyGeometry(h) {
  // [a, b, rayon a, rayon b, os]
  const j = k => J0[k], C = [
    [[.0, 1.30, -.085], [.0, 1.30, .085], .135, .135, 0], [[.015, 1.08, -.06], [.015, 1.08, .06], .135, .135, 0], [[0, .87, -.075], [0, .87, .075], .150, .150, 0],
    [[0, 1.42, -.05], [0, 1.42, .05], .085, .085, 1], [[0, 1.42, 0], [.01, 1.53, 0], .08, .068, 1], [[-.115, 1.42, -.06], [-.115, 1.42, .06], .062, .062, 1],
    [j('shL'), j('elL'), .083, .070, 2], [j('elL'), j('wrL'), .071, .056, 3], [[0, .945, -.62], [.01, .855, -.70], .05, .046, 4], [[0, .93, -.635], [.07, .875, -.655], .024, .022, 4],
    [j('shR'), j('elR'), .083, .070, 5], [j('elR'), j('wrR'), .071, .056, 6], [[0, .945, .62], [.01, .855, .70], .05, .046, 7], [[0, .93, .635], [.07, .875, .655], .024, .022, 7],
    [j('hiL'), j('knL'), .108, .086, 8], [j('knL'), [0, .20, -.158], .086, .094, 9], [j('hiR'), j('knR'), .108, .086, 10], [j('knR'), [0, .20, .158], .086, .094, 11],
    [[-.06, .055, -.165], [.13, .045, -.165], .062, .056, 12], [[-.02, .06, -.165], [-.01, .2, -.162], .066, .072, 12], [[-.06, .055, .165], [.13, .045, .165], .062, .056, 13], [[-.02, .06, .165], [-.01, .2, .162], .066, .072, 13]
  ].map(([a, b, ra, rb, o]) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; return { a, d, l: d[0] ** 2 + d[1] ** 2 + d[2] ** 2, ra, rb, o }; });
  const cap = (c, x, y, z) => { const X = x - c.a[0], Y = y - c.a[1], Z = z - c.a[2], t = clamp((X * c.d[0] + Y * c.d[1] + Z * c.d[2]) / c.l, 0, 1); return Math.hypot(X - c.d[0] * t, Y - c.d[1] * t, Z - c.d[2] * t) - lerp(c.ra, c.rb, t); };
  const sdf = (x, y, z) => {
    let d = 1; for (const c of C) { const e = cap(c, x, y, z), k = .035, h = clamp(.5 + .5 * (d - e) / k, 0, 1); d = lerp(d, e, h) - k * h * (1 - h); }
    if (y > .16 && d < .06) { // plis du tissu : diagonaux, plus marqués aux articulations
      const az = Math.abs(z), arm = smooth(.2, .3, az), kn = Math.exp(-((y - .47) ** 2) * 60) + Math.exp(-((y - .22) ** 2) * 120) + Math.exp(-((az - .4) ** 2) * 90) * arm + .5 * Math.exp(-((y - 1.0) ** 2) * 60);
      const s = y * 15 + az * 9 * (1 - arm) - x * 6 + 2 * noise(y * 5, z * 6 + x * 5);
      d += (.0035 + .0085 * kn) * noise(s, x * 5 + z * 4) + .003 * noise(y * 34, z * 25 + x * 21);
      if (az < .24) { d += .010 * Math.exp(-((y - .775) ** 2) * 5000); for (const q of [1.02, 1.16, 1.29]) d += .005 * Math.exp(-((y - q) ** 2) * 9000); }
    }
    return d;
  };
  const o = [-.26, -.03, -.79], n = [.56, 1.65, 1.6].map(v => Math.ceil(v / h)), S = new Float32Array(n[0] * n[1] * n[2]), id = (i, k, l) => (l * n[1] + k) * n[0] + i;
  for (let l = 0; l < n[2]; l++) for (let k = 0; k < n[1]; k++) for (let i = 0; i < n[0]; i++) S[id(i, k, l)] = sdf(o[0] + i * h, o[1] + k * h, o[2] + l * h);
  const vid = new Int32Array(S.length).fill(-1), P = [], N = [], L = [], SI = [], SW = [], I = [];
  for (let l = 0; l < n[2] - 1; l++) for (let k = 0; k < n[1] - 1; k++) for (let i = 0; i < n[0] - 1; i++) {
    let m = 0, cx = 0, cy = 0, cz = 0, c = 0; const v = [];
    for (let q = 0; q < 8; q++) { v[q] = S[id(i + (q & 1), k + (q >> 1 & 1), l + (q >> 2))]; if (v[q] < 0) m |= 1 << q; }
    if (!m || m === 255) continue;
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b) && (v[a] < 0) !== (v[a | b] < 0)) { const t = v[a] / (v[a] - v[a | b]); cx += (a & 1) + (b === 1 ? t : 0); cy += (a >> 1 & 1) + (b === 2 ? t : 0); cz += (a >> 2) + (b === 4 ? t : 0); c++; }
    const x = o[0] + (i + cx / c) * h, y = o[1] + (k + cy / c) * h, z = o[2] + (l + cz / c) * h, e = .006;
    vid[id(i, k, l)] = P.length / 3; P.push(x, y, z);
    const g = new V3(sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)).normalize(); N.push(g.x, g.y, g.z);
    const D = new Array(14).fill(1); for (const p of C) D[p.o] = Math.min(D[p.o], cap(p, x, y, z)); const mn = Math.min(...D);
    if (y > .26) D[12] = D[13] = 1; // la botte ne tire pas le pantalon
    const W = D.map((d, b) => [Math.exp(-(d - mn) / .017), b]).sort((a, b) => b[0] - a[0]).slice(0, 4), sum = W.reduce((s, w) => s + w[0], 0);
    for (const w of W) { SW.push(w[0] / sum); SI.push(w[1]); }
    const b = W[0][1], az = Math.abs(z); let col = 'pants';
    if (b >= 12 || (y < .19 && az < .3)) col = y < .018 ? 'sole' : 'boot'; else if (b === 4 || b === 7) col = 'glove';
    else if (y > .775 && (b < 8 || y > .8)) { col = 'jacket'; if (az < .24 && y > 1.285 && b < 7) col = 'jacket2'; if ((b === 2 || b === 5) && az < .30) col = 'jacket2'; if (Math.abs(z - .0) < .008 && x > .05 && y < 1.5) col = 'zip'; if (y > 1.505) col = 'buff'; if ((b === 3 || b === 6) && az > .56) col = 'glove'; }
    L.push(col);
  }
  const p = q => new V3(P[q * 3], P[q * 3 + 1], P[q * 3 + 2]), quad = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; const f = p(b).sub(p(a)).cross(p(c).sub(p(a))).add(p(c).sub(p(a)).cross(p(d).sub(p(a)))); let o = 0; for (const q of [a, b, c, d]) o += f.x * N[q * 3] + f.y * N[q * 3 + 1] + f.z * N[q * 3 + 2]; if (o > 0) I.push(a, b, c, a, c, d); else I.push(a, c, b, a, d, c); };
  for (let l = 1; l < n[2] - 1; l++) for (let k = 1; k < n[1] - 1; k++) for (let i = 1; i < n[0] - 1; i++) {
    const s = S[id(i, k, l)] < 0;
    if (s !== S[id(i + 1, k, l)] < 0) quad(vid[id(i, k, l)], vid[id(i, k - 1, l)], vid[id(i, k - 1, l - 1)], vid[id(i, k, l - 1)]);
    if (s !== S[id(i, k + 1, l)] < 0) quad(vid[id(i, k, l)], vid[id(i - 1, k, l)], vid[id(i - 1, k, l - 1)], vid[id(i, k, l - 1)]);
    if (s !== S[id(i, k, l + 1)] < 0) quad(vid[id(i, k, l)], vid[id(i - 1, k, l)], vid[id(i - 1, k - 1, l)], vid[id(i, k - 1, l)]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); g.setIndex(I); return { g, L };
}

function boardGeometry(top, L = 1.56, kw = 1) { // planche avec lignes de cotes, spatules relevées
  const n = 60, m = 8, P = [], T = [], I = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n * 2 - 1, z = t * L / 2, a = Math.abs(t), tip = a > .8 ? Math.sqrt(Math.max(0, 1 - ((a - .8) / .2) ** 2)) : 1, w = (.122 + .022 * (a / .8) ** 2 * (a < .8 ? 1 : (1 / (a / .8) ** 2))) * Math.max(tip, .02) * kw, y = .11 * Math.max(0, (a - .74) / .26) ** 2 + (top ? .011 : 0);
    for (let k = 0; k <= m; k++) { const u = k / m * 2 - 1; P.push(u * w, y, z); T.push((u * w / kw / .145 + 1) / 2, i / n); }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i * (m + 1) + k, b = a + m + 1; top ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, a + 1, b, a + 1, b + 1, b); }
  if (!top) { const s = P.length / 3; for (let i = 0; i <= n; i++) for (const k of [0, m]) { const q = (i * (m + 1) + k) * 3; for (const h of [0, .011]) { P.push(P[q], P[q + 1] + h, P[q + 2]); T.push(.02, .02); } } for (let i = 0; i < n; i++) for (const k of [0, 2]) { const a = s + i * 4 + k, b = a + 4; I.push(a, b, a + 1, a + 1, b, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}

class Rider {
  constructor(scene, { ski = false, tenue = TENUES[0], h = .0165 } = {}) {
    this.ski = ski; this.g = new THREE.Group(); scene.add(this.g); this.mats = [];
    // le buste regarde +x ; à skis on le tourne vers l'avant de la glisse
    const I = this.in = new THREE.Group(); if (ski) I.rotation.y = Math.PI / 2; this.g.add(I);
    const mat = (o) => { const m = new THREE.MeshStandardMaterial(o); this.mats.push(m); return m; };
    const add = (p, geo, m) => { const q = new THREE.Mesh(geo, m); q.castShadow = q.receiveShadow = true; p.add(q); return q; };
    // corps
    this.bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
    const v = k => new V3(...J0[k]), X = new V3(1, 0, 0), inv = BONES.map(([a, b]) => boneMatrix(v(a), v(b), X, new THREE.Matrix4()).invert());
    const cloth = mat({ vertexColors: true, side: THREE.DoubleSide, roughness: .78, envMapIntensity: .55 });
    cloth.onBeforeCompile = sh => { // trame et froissé du tissu
      sh.uniforms.grain = GRAIN; sh.vertexShader = 'varying vec3 vB;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=position;');
      sh.fragmentShader = 'varying vec3 vB;uniform sampler2D grain;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', `
        vec3 k=abs(normalize(cross(dFdx(vB),dFdy(vB))));vec2 fa=mix(vB.xy,vB.zy,step(k.z,k.x));
        vec2 pli=(texture2D(grain,fa*1.7).rg-.5)*.55+(texture2D(grain,fa*6.).rg-.5)*.28;normal=normalize(normal+vec3(pli,0.));
        diffuseColor.rgb*=.86+.28*texture2D(grain,fa*2.3).a;`);
    };
    this.body = new THREE.SkinnedMesh(corps(h, tenue), cloth); this.body.bindMode = 'detached'; this.body.bind(new THREE.Skeleton(this.bones, inv), new THREE.Matrix4()); this.body.castShadow = this.body.receiveShadow = true; this.body.frustumCulled = false; I.add(this.body);
    // tête, casque, masque
    const H = this.head = new THREE.Group(); H.matrixAutoUpdate = false; I.add(H);
    const skin = add(H, new THREE.SphereGeometry(.105, 24, 18), mat({ color: 0xc58f6e, roughness: .6 })); skin.scale.set(1, 1.18, .88); skin.position.set(.012, .1, 0);
    const buff = add(H, new THREE.SphereGeometry(.112, 24, 14, 0, 6.2832, 1.62, 1.35), mat({ color: new THREE.Color(...tenue.buff), roughness: .9 })); buff.scale.set(1.04, 1.15, .92); buff.position.set(.012, .1, 0);
    const hel = mat({ color: tenue.cas, roughness: .32, envMapIntensity: .9 }), shell = add(H, new THREE.SphereGeometry(.141, 36, 24, 0, 6.2832, 0, 1.72), hel); shell.scale.set(1.12, 1.05, .93); shell.position.set(-.012, .135, 0); shell.rotation.z = .30;
    for (const s of [-1, 1]) { const e = add(H, new THREE.SphereGeometry(.052, 16, 12), mat({ color: 0x1b1f24, roughness: .8 })); e.scale.set(.85, 1.25, .5); e.position.set(-.015, .085, s * .108); }
    for (const s of [-1, 0, 1]) { const e = add(H, new THREE.CapsuleGeometry(.008, .07, 4, 8), mat({ color: 0x15181c, roughness: .7 })); e.rotation.z = Math.PI / 2 - .1; e.position.set(-.03, .287 - Math.abs(s) * .012, s * .05); }
    const strap = add(H, new THREE.CylinderGeometry(.147, .147, .036, 40, 1, true), mat({ color: 0x14171b, roughness: .8, side: THREE.DoubleSide })); strap.scale.set(1.13, 1, .945); strap.position.set(-.012, .137, 0); strap.rotation.z = .06;
    const frame = add(H, new THREE.SphereGeometry(.128, 30, 14, Math.PI - 1.12, 2.24, 1.13, .86), mat({ color: 0x14171b, roughness: .5, side: THREE.DoubleSide })); frame.position.set(.012, .115, 0); frame.scale.set(1.09, 1, .95);
    this.lens = add(H, new THREE.SphereGeometry(.133, 30, 14, Math.PI - .98, 1.96, 1.21, .70), mat({ color: tenue.ver, metalness: 1, roughness: .07, envMapIntensity: 1.7 })); this.lens.position.copy(frame.position); this.lens.scale.copy(frame.scale);
    // planche et fixations
    const B = this.board = new THREE.Group(); this.g.add(B);
    const teinte = ['#' + new THREE.Color(...tenue.jacket).getHexString(), '#' + new THREE.Color(...tenue.jacket2).getHexString()], art = canvasTex(256, 1024, (c, W, Hh) => { const g = c.createLinearGradient(0, 0, 0, Hh); g.addColorStop(0, '#0d2238'); g.addColorStop(.55, '#14566f'); g.addColorStop(1, teinte[1]); c.fillStyle = g; c.fillRect(0, 0, W, Hh); const r = rng(8); for (let l = 0; l < 6; l++) { c.fillStyle = ['#1d6f86', '#2f8f9c', '#7fc4c0', '#e8efe6', teinte[0], '#0d2238'][l]; c.beginPath(); c.moveTo(0, Hh); let y = 330 + l * 105; for (let x = 0; x <= W; x += 16) { y += (r() - .5) * 60; c.lineTo(x, y); } c.lineTo(W, Hh); c.fill(); } });
    if (ski) { // deux skis, leurs fixations et les bâtons
      const top = boardGeometry(true, 1.72, .40), bas = boardGeometry(false, 1.72, .40), mt = mat({ map: art, roughness: .25, envMapIntensity: .8 }), mb = mat({ color: 0x15181c, roughness: .35, side: THREE.DoubleSide }), mf = mat({ color: 0x23272c, roughness: .5 }), al = mat({ color: 0xb9c0c6, metalness: .7, roughness: .35 }), po = mat({ color: 0x14171b, roughness: .8 });
      this.skis = [-1, 1].map(s => { const k = new THREE.Group(); B.add(k); add(k, top, mt).position.z = -.08; add(k, bas, mb).position.z = -.08; for (const [z, l] of [[-.17, .09], [.12, .13]]) add(k, new THREE.BoxGeometry(.07, .06, l), mf).position.set(0, .04, z); return k; });
      this.batons = [0, 1].map(() => { const k = new THREE.Group(); k.matrixAutoUpdate = false; I.add(k); const t = new THREE.CylinderGeometry(.008, .005, 1.12, 8); t.translate(0, .48, 0); add(k, t, al); const p = new THREE.CylinderGeometry(.017, .015, .13, 10); p.translate(0, -.01, 0); add(k, p, po); const r = new THREE.CylinderGeometry(.04, .025, .012, 14); r.translate(0, .97, 0); add(k, r, po); return k; });
    } else {
    add(B, boardGeometry(true), mat({ map: art, roughness: .22, envMapIntensity: .8 })); add(B, boardGeometry(false), mat({ color: 0x15181c, roughness: .35, side: THREE.DoubleSide }));
    const blk = mat({ color: 0x181b1f, roughness: .55 });
    for (const s of [-1, 1]) {
      const f = new THREE.Group(); f.position.set(0, .012, s * .255); f.rotation.y = s < 0 ? .26 : -.10; B.add(f);
      const pl = add(f, new THREE.BoxGeometry(.25, .022, .12), blk); pl.position.y = .012;
      const hb = add(f, new THREE.CylinderGeometry(.085, .068, .25, 20, 1, true, Math.PI, Math.PI), blk); hb.material = mat({ color: 0x23272c, roughness: .5, side: THREE.DoubleSide }); hb.position.set(-.035, .15, 0); hb.rotation.z = -.16;
      for (const [x, y, r] of [[.02, .075, .076], [.105, .05, .062]]) { const t = add(f, new THREE.TorusGeometry(r, .013, 8, 20, Math.PI), mat({ color: 0xd9622b, roughness: .6 })); t.rotation.y = Math.PI / 2; t.scale.z = 1.6; t.position.set(x, y - .02, 0); }
    }
    }
    this.p = {}; for (const k in J0) this.p[k] = new V3(); this.s = { c: .3, tw: .6, dir: 1, air: 0, grab: 0, tuck: 0, br: 0, heel: 0, toe: 0, flail: 0, ln: 0, hit: 0 };
    this.pose(.016, {}, 0);
  }
  setEnv(e) { for (const m of this.mats) m.envMap = e, m.needsUpdate = true; }
  limb(a, t, l1, l2, pole, mid, end) { // cinématique inverse à deux segments
    const d = new V3().subVectors(t, a), L = clamp(d.length(), .08, l1 + l2 - .004); d.normalize(); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const p = new V3().copy(pole).addScaledVector(d, -pole.dot(d)).normalize(); mid.copy(a).addScaledVector(d, x).addScaledVector(p, h); end.copy(a).addScaledVector(d, L);
  }
  /* o : crouch, lean (vers l'orteil > 0), dir (±1), air, grab, tuck, brake, flail */
  pose(dt, o, time) {
    const s = this.s, k = 1 - Math.exp(-dt * 9), k2 = 1 - Math.exp(-dt * 5), P = this.p;
    s.c += ((o.crouch ?? .3) - s.c) * (1 - Math.exp(-dt * 13)); s.dir += ((o.dir ?? 1) - s.dir) * k2; for (const q of ['air', 'grab', 'tuck', 'flail']) s[q] += ((o[q] || 0) - s[q]) * k; s.br += ((o.brake || 0) - s.br) * k;
    const ln = o.lean || 0; s.toe += (Math.max(0, ln) - s.toe) * k; s.heel += (Math.max(0, -ln) - s.heel) * k;
    const c = clamp(s.c + .28 * (s.toe + s.heel) + .22 * s.tuck + .5 * s.grab, 0, 1.05), D = s.dir, w = Math.sin(time * 2.1) * .012, f = s.flail, fl = (a, b) => Math.sin(time * a + b) * f;
    s.ln += (ln - s.ln) * (1 - Math.exp(-dt * 12)); s.hit += ((o.hit || 0) - s.hit) * (1 - Math.exp(-dt * 26));
    if (this.ski) return this.poseSki(P, s, clamp(s.c + .22 * s.tuck + .5 * s.grab, 0, 1.05), D, w, fl, time);
    P.anL.set(.0, .125, -.255); P.anR.set(0, .125, .255); P.ftL.set(0, .035, -.255); P.ftR.set(0, .035, .255);
    const py = .955 - .40 * c + w, px = -.03 - .13 * c + .13 * s.toe - .11 * s.heel;
    P.pel.set(px, py, .03 * D - .05 * s.tuck * D);
    const ph = .10 + .62 * c + .25 * s.tuck + .20 * s.heel - .22 * s.toe + fl(7, 1) * .3, up = new V3(Math.sin(ph), Math.cos(ph), -.10 * D - .12 * s.tuck * D + fl(5, 0) * .3).normalize();
    P.che.copy(P.pel).addScaledVector(up, .47);
    const tw = D * (.50 + .25 * s.tuck + .22 * s.heel - .20 * s.toe) - .3 * s.br * D, face = new V3(Math.cos(tw), 0, -Math.sin(tw)); face.addScaledVector(up, -face.dot(up)).normalize();
    const hipF = new V3(Math.cos(tw * .4), 0, -Math.sin(tw * .4)), hl = new V3(hipF.z, 0, -hipF.x), L = new V3().crossVectors(up, face);
    P.nek.copy(P.che).addScaledVector(up, .10).addScaledVector(face, .02);
    P.shL.copy(P.che).addScaledVector(up, -.015).addScaledVector(L, .18); P.shR.copy(P.che).addScaledVector(up, -.015).addScaledVector(L, -.18);
    P.hiL.copy(P.pel).addScaledVector(hl, .095); P.hiL.y -= .03; P.hiR.copy(P.pel).addScaledVector(hl, -.095); P.hiR.y -= .03;
    this.limb(P.hiL, P.anL, .4125, .4022, new V3(1, .1, -.38), P.knL, P.anL); this.limb(P.hiR, P.anR, .4125, .4022, new V3(1, .1, .38), P.knR, P.anR);
    this.bras(P, s, L, face, up, D, fl, time, false);
  }
  /* À skis : pieds parallèles, hanches vers l'intérieur du virage, buste redressé */
  poseSki(P, s, c, D, w, fl, time) {
    const ln = clamp(s.ln, -.78, .78), sn = Math.sin(ln), cs = Math.cos(ln), py = .125 + (.80 - .36 * c + w) * cs, z = sn * (.80 - .36 * c) * .88;
    P.anL.set(.03 * sn, .125, -.125); P.anR.set(-.03 * sn, .125, .125); P.ftL.copy(P.anL); P.ftR.copy(P.anR); P.ftL.y = P.ftR.y = .035;
    P.pel.set(-.05 - .17 * c, py, z);
    const ph = .22 + .62 * c + .35 * s.tuck + fl(7, 1) * .3, up = new V3(Math.sin(ph), Math.cos(ph), Math.sin(ln * .42) + fl(5, 0) * .3).normalize(); P.che.copy(P.pel).addScaledVector(up, .47);
    const face = new V3(1, 0, -sn * .25 + .5 * s.br); face.addScaledVector(up, -face.dot(up)).normalize(); const L = new V3().crossVectors(up, face);
    P.nek.copy(P.che).addScaledVector(up, .10).addScaledVector(face, .02);
    P.shL.copy(P.che).addScaledVector(up, -.015).addScaledVector(L, .18); P.shR.copy(P.che).addScaledVector(up, -.015).addScaledVector(L, -.18);
    P.hiL.copy(P.pel); P.hiL.z -= .095; P.hiR.copy(P.pel); P.hiR.z += .095; P.hiL.y -= .03; P.hiR.y -= .03;
    this.skis.forEach((k, i) => { const a = i ? P.anR : P.anL; k.position.set(a.z, .002 + Math.abs(sn) * .05, -a.x); k.rotation.z = -ln * .9; });
    this.limb(P.hiL, P.anL, .4125, .4022, new V3(1, .1, sn * .6), P.knL, P.anL); this.limb(P.hiR, P.anR, .4125, .4022, new V3(1, .1, sn * .6), P.knR, P.anR);
    this.bras(P, s, L, face, up, 1, fl, time, true);
  }
  bras(P, s, L, face, up, D, fl, time, ski) {
    // bras : équilibre, ouverts en virage et en l'air
    const hand = (sh, sd, out, end, wr, el) => {
      const lead = sd * D > 0 ? 1 : 0, t = new V3().copy(P[sh]).addScaledVector(L, sd * (.27 + .10 * s.air + .06 * (s.toe + s.heel) - .17 * s.tuck)).addScaledVector(face, .24 + .10 * lead - .06 * s.toe + .12 * s.tuck);
      t.y += -.30 + .24 * s.air + .10 * s.heel + .06 * lead + .05 * Math.sin(time * 1.7 + sd) + .12 * s.br * !ski + fl(9, sd * 2) * .4; t.x += fl(8, sd) * .2;
      if (ski) t.addScaledVector(L, -sd * .07);
      if (sd < 0) t.lerp(new V3(.17, .09, .06), s.grab * .95); else t.lerp(new V3().copy(P[sh]).add(new V3(-.15, .32, -.38)), s.grab * .8);
      // coup : le bras du bon côté part à l'horizontale
      const H = s.hit, bon = ski ? sd * H < 0 : sd * D > 0; if (bon && Math.abs(H) > .02) t.lerp(new V3(ski ? .18 : Math.sign(H) * .62, .02, ski ? Math.sign(H) * .62 : -.12 * D).add(P[sh]), Math.abs(H));
      const pole = new V3().copy(face).multiplyScalar(-.8).addScaledVector(L, sd * .7); pole.y -= .75; this.limb(P[sh], t, .3182, .2901, pole, P[el], P[wr]);
      const dir = new V3().subVectors(P[wr], P[el]).normalize().addScaledVector(face, .25).normalize(); P[end].copy(P[wr]).addScaledVector(dir, .117);
    };
    hand('shL', 1, 0, 'haL', 'wrL', 'elL'); hand('shR', -1, 0, 'haR', 'wrR', 'elR');
    const tw = Math.atan2(-face.z, face.x), kl = new V3(1, 0, ski ? 0 : -.35), kr = new V3(1, 0, ski ? 0 : .2), arm = new V3().copy(face).addScaledVector(up, .35);
    const refs = [face, face, arm, arm, arm, arm, arm, arm, kl, kl, kr, kr, new V3(1, 0, ski ? 0 : -.26), new V3(1, 0, ski ? 0 : .10)];
    BONES.forEach(([a, b], i) => boneMatrix(P[a], P[b], refs[i], this.bones[i].matrixWorld));
    const hd = ski ? (this.s.dir < 0 ? 1.5 : 0) - this.s.ln * .35 : tw + D * (.72 - .25 * s.br), look = new V3(Math.cos(hd), -.10, -Math.sin(hd)), nu = new V3().copy(up).multiplyScalar(.35).add(new V3(0, 1, 0)).normalize().multiplyScalar(.1).add(P.nek);
    const hb = new V3().copy(P.nek).addScaledVector(up, -.015); boneMatrix(hb, nu, look, this.head.matrix); this.eye = nu;
    if (ski) ['L', 'R'].forEach((q, i) => { const a = new V3().copy(P['wr' + q]).lerp(P['ha' + q], .6), H = Math.max(0, i ? s.hit : -s.hit), d = new V3(-.80, -.62 + .50 * s.tuck + .7 * s.air, (i ? 1 : -1) * (.16 + H * 1.4)).normalize(); boneMatrix(a, d.add(a), new V3(.6, 1, 0), this.batons[i].matrix); });
  }
}
