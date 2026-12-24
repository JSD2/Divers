/* Les lieux : quatre montagnes et quatre spots de surf. Chaque carte règle le relief, le tracé, la végétation,
   la roche et les lumières ; monde.js et vague.js lisent la carte courante dans LI et SP. */
const LIEUX = {
  alpes: { nom: 'Alpes', phrase: 'Forêt et chalets, piste classique.', pente: .30, axe: [45, 22, 0], large: [17, 4], porte: 1, plaque: .36, o: 0, lac: 1000, tremplin: 1.75, alt: 2840, arbres: { pas: 150, seuil: -.12, keep: .85, bord: 5 }, chalet: true, lift: true, roche: [0, 0, 0, 0], barre: 'Barre rocheuse', bloc: 'un rocher', mont: 0, neigeM: 0, foretM: 1, mer: 1 },
  laponie: { nom: 'Laponie', phrase: 'Piste étroite dans la forêt serrée, pente douce.', pente: .26, axe: [34, 26, 1.7], large: [11.5, 2], porte: .55, plaque: .44, o: 37.3, lac: 820, tremplin: 1.6, alt: 1180, arbres: { pas: 235, seuil: -.42, keep: .97, bord: 2.6, sapin: true }, chalet: true, lift: false, roche: [0, 0, 0, 0], barre: 'Barre rocheuse', bloc: 'un rocher', mont: 1, neigeM: .10, foretM: 3, mer: 0,
    couchant: 'Aurore', amb: { beau: { sun: [-.86, .30, -.40], sunC: 0xffdcb4, sunI: 3.5, haze: 0xd6d9e6, zen: 0x3a6fb4, sky: 0xa5bfe6, cloud: .25, fog: .0011 }, couchant: { sun: [-.50, .42, -.62], sunC: 0xa9c4ff, sunI: 2.0, sky: 0x5d86c8, gnd: 0x6d86b4, hemi: 1.0, haze: 0x35598a, zen: 0x081230, fog: .0010, cloud: .12, exp: 1.22, aurore: 1 } } },
  glacier: { nom: 'Glacier', phrase: 'Haute altitude, très raide, séracs et glace vive.', pente: .37, axe: [62, 16, 4.1], large: [24, 6], porte: 1.35, plaque: .20, o: 71.9, lac: 1180, tremplin: 2.2, alt: 3980, arbres: { pas: 0, seuil: 1, keep: 0, bord: 5 }, chalet: false, lift: false, roche: [.30, .66, .88, .88], barre: 'Mur de glace', bloc: 'un sérac', mont: 2, neigeM: .03, foretM: 0, mer: 1,
    amb: { beau: { sun: [-.80, .42, -.42], sunI: 3.6, sky: 0x7fb0f0, hemi: 1.05, zen: 0x0f3f92, haze: 0xb4d0ee, cloud: .15, fog: .0006, exp: 1.0 } } },
  canyon: { nom: 'Canyon', phrase: 'Neige entre des falaises rouges, tracé sinueux.', pente: .31, axe: [40, 30, 2.6], large: [15, 3], porte: .8, plaque: .40, o: 113.1, lac: 1e9, tremplin: 1.9, alt: 2520, arbres: { pas: 60, seuil: .02, keep: .6, bord: 4 }, chalet: false, lift: false, roche: [1.0, .36, .15, .92], barre: 'Barre rouge', bloc: 'un rocher', mont: 3, neigeM: -.20, foretM: .5, mer: 0, murs: true,
    amb: { beau: { sunC: 0xffeed2, haze: 0xd9d2cc, zen: 0x2760b0, gnd: 0xd8b8a2, cloud: .22 }, couchant: { haze: 0xf0a988, sunC: 0xff9850 } } }
};
let LI = LIEUX.alpes;
/* Falaises du canyon : trois marches de grès de part et d'autre de la piste */
function falaise(x, d, o, u) {
  const c = Math.sign(o) * 31, e = u - 12 - 7 * noise(d / 44 + c, c) - 2.2 * noise(d / 9, c + 3), m = (a, l, h) => h * smooth(a, a + l, e + 1.3 * noise(d / 3.4, a + c));
  return .16 * Math.min(u, 14) + (m(0, 5.5, 13) + m(19, 6, 19) + m(44, 8, 27)) * (.80 + .45 * noise(d / 90 + 4, c)) + .10 * Math.max(0, e - 60);
}

const SPOTS = {
  lagon: { nom: 'Lagon', phrase: 'Récif corallien, tubes réguliers.', cyc: [13, 6.5], creux: 1, mur: .12, vif: 1, taille: 1, combi: 0, fond: [1, 1, 1], sil: [.03, .07, .04, 1], relief: 0 },
  landes: { nom: 'Landes', phrase: 'Banc de sable et pinède, sections courtes et rapides.', cyc: [10, 4.6], creux: 1, mur: 0, vif: 1.04, taille: .95, combi: 1, fond: [1.9, 1.05, .62], sil: [.03, .055, .035, .30], relief: 1,
    amb: { beau: { eau: [.014, .080, .088], tur: [.09, .36, .27], zen: 0x2f6fbe, haze: 0xcbdce6, cloud: .5 }, couchant: { eau: [.020, .070, .090], tur: [.13, .34, .30] } } },
  irlande: { nom: 'Irlande', phrase: 'Eau froide sous les falaises, vagues lourdes et longs tubes.', cyc: [15, 5.4], creux: 1, mur: .30, vif: 1.02, taille: 1.12, combi: 1, fond: [.35, .42, .42], sil: [.035, .045, .040, 2.2], relief: 2,
    amb: { beau: { sun: [.34, .62, -.52], eau: [.006, .052, .066], tur: [.035, .30, .25], zen: 0x3c70ad, haze: 0xc2ced8, sky: 0xa6c0da, cloud: .55, sunI: 3.2 }, couchant: { eau: [.008, .050, .075], tur: [.05, .29, .30] } } },
  namibie: { nom: 'Namibie', phrase: 'Désert et dunes : des tubes qui n’en finissent pas.', cyc: [21, 5.2], creux: 1, mur: .15, vif: 1.05, taille: .92, combi: 1, fond: [1.5, .85, .50], sil: [.42, .22, .10, .95], relief: 3,
    amb: { beau: { sun: [.30, .55, -.50], eau: [.012, .070, .092], tur: [.07, .38, .34], zen: 0x3f78b8, haze: 0xe4d3bf, sunC: 0xffecd0, cloud: .12, fog: .00030 }, couchant: { haze: 0xf2a878 } } }
};
let SP = SPOTS.lagon;

/* Relief des massifs lointains : a = hauteur au point (x, z), à r mètres de nous */
const MONTS = [
  (x, z, r, R) => { const e = smooth(1500, 3600, r) * (1 - .35 * smooth(5200, 6600, r)); return -780 + e * (R(x / 2900 + 3, z / 2900 + 8) * 900 - 120) + e * 520 * noise(x / 3000, z / 3000 + 5); },
  (x, z, r, R) => { const e = smooth(1300, 3000, r); return -330 + e * (330 * noise(x / 1500 + 7, z / 1500) + 190 * noise(x / 620, z / 620 + 3) + 60 * noise(x / 210, z / 210) + 175) + 120 * smooth(4200, 6400, r) * R(x / 3600, z / 3600); }, // collines arrondies
  (x, z, r, R) => { const e = smooth(1500, 2900, r) * (1 - .2 * smooth(5200, 6600, r)); return -780 + e * (R(x / 2500 + 21, z / 2500 + 40) * 1230 - 60) + e * 480 * noise(x / 2700 + 9, z / 2700); }, // aiguilles
  (x, z, r, R) => { const e = smooth(1300, 2300, r), q = 1.7 * noise(x / 1150 + 5, z / 1150 + 60) + .5 * noise(x / 380, z / 380) + .12 * noise(x / 90, z / 90), m = smooth(.10, .20, q) * 250 + smooth(.42, .50, q) * 190 + smooth(.72, .78, q) * 120; return -300 + e * (m + 60 * noise(x / 240, z / 240) + 90); } // mesas
];

/* ---------- Rivages : une bande de côte qui se répète tous les L mètres ---------- */
const bruitB = (z, L, k, s) => { const a = z / L * 6.28318; return noise(Math.cos(a) * k + s, Math.sin(a) * k + s * 1.7); }; // bruit périodique le long de la côte
const COTES = [null,
  { // Landes : plage, dune, pinède
    x: [-292, -640], h: (x, z, L) => { const q = -x - 320 + 14 * bruitB(z, L, 3, 2); return -1 + 5 * smooth(-20, 45, q) + (13 + 7 * bruitB(z, L, 9, 5)) * smooth(48, 88, q) * (1 - .35 * smooth(95, 140, q)) + 1.4 * noise(x / 12, z / 14) * smooth(40, 70, q) * smooth(L / 2, L / 2 - 40, Math.abs(z)); },
    c: (x, z, h, p, o) => { const v = smooth(9, 14, h + 6 * noise(x / 16, z / 16)) * (1 - p * .8), f = smooth(-425, -455, x); o.setRGB(.62, .50, .33).lerp(TMP.setRGB(.20, .24, .10), v * .75).lerp(TMP.setRGB(.030, .055, .026), f); }, strate: 0, pins: true },
  { // Irlande : falaises de cent vingt mètres coiffées d'herbe
    x: [-300, -900], h: (x, z, L) => { const b = 55 * bruitB(z, L, 2.6, 4) + 20 * bruitB(z, L, 9, 8) + 7 * bruitB(z, L, 30, 3), q = -x - 385 + b, H = 118 + 45 * bruitB(z, L, 2, 11), g = 5 * bruitB(z, L, 60, x * .02); return -4 + (12 + g) * smooth(-55, 0, q) * (1 - smooth(0, 10, q)) + (H * .52 + g) * smooth(-2, 13, q) + H * .48 * smooth(17, 32, q + g) + .10 * Math.max(0, q - 35) + 5 * noise(x / 60, 3); },
    c: (x, z, h, p, o) => { o.setRGB(.21, .195, .175).lerp(TMP.setRGB(.115, .235, .055), smooth(.95, .55, p) * smooth(35, 60, h)); if (h < 5) o.multiplyScalar(.55); }, strate: 1 },
  { // Namibie : dunes géantes jusqu'à la plage
    x: [-296, -1150], h: (x, z, L) => { const q = -x - 330 + 16 * bruitB(z, L, 3, 6), r = (s, k, w) => Math.max(0, 1 - Math.abs(2 * bruitB(z, L, k, s + x * w))) ** 1.6; return -1 + 4 * smooth(-20, 40, q) + smooth(35, 330, q) * (92 * r(3, 1.1, .0030) + 24 * r(9, 2.4, .0050)) + 3 * smooth(60, 160, q) * r(5, 6, .012); },
    c: (x, z, h, p, o) => { o.setRGB(.66, .50, .32).lerp(TMP.setRGB(.62, .25, .085), smooth(4, 26, h)); }, strate: 2, epave: true }
];
const TMP = new THREE.Color();
function cote(k, L) {
  const C = COTES[k], G = new THREE.Group(), nx = 56, nz = 190, P = [], K = [], I = [], X = i => { const t = i / nx; return lerp(C.x[0], C.x[1], .35 * t + .65 * t * t); }, W = []; const o = new THREE.Color();
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) W.push(C.h(X(i), (j / nz - .5) * L, L));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const a = j * (nx + 1) + i, z = (j / nz - .5) * L, x = X(i), h = W[a], j0 = (j + nz - 1) % nz, j1 = (j + 1) % nz, dz = (W[j1 * (nx + 1) + i] - W[j0 * (nx + 1) + i]) / (2 * L / nz), i0 = Math.max(0, i - 1), i1 = Math.min(nx, i + 1), dx = (W[a - i + i1] - W[a - i + i0]) / (X(i1) - X(i0));
    P.push(x, h, z); C.c(x, z, h, Math.hypot(dx, dz), o); K.push(o.r, o.g, o.b); if (i < nx && j < nz) { const b = a + nx + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = matCote(C.strate); for (const q of [-2, -1, 0, 1, 2]) { const s = new THREE.Mesh(g, m); s.position.z = q * L; G.add(s); }
  if (C.pins) { // pins maritimes : tronc nu, houppier en nuages
    const r = rng(9), P2 = [], N2 = [], C2 = [], add = (geo, c) => { const g = (geo.index ? geo.toNonIndexed() : geo); P2.push(...g.attributes.position.array); N2.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) { const s = .75 + .5 * smooth(6, 11, g.attributes.position.getY(i)); C2.push(...c.map(v => v * s)); } };
    const t = new THREE.CylinderGeometry(.16, .30, 8, 6); t.translate(0, 4, 0); add(t, [.34, .22, .15]); for (let i = 0; i < 7; i++) { const b = new THREE.IcosahedronGeometry(1, 1), p = b.attributes.position; for (let j = 0; j < p.count; j++) { const s = 1 + .35 * noise(p.getX(j) * 3 + i * 5, p.getY(j) * 3 + p.getZ(j) * 2); p.setXYZ(j, p.getX(j) * s, p.getY(j) * s, p.getZ(j) * s); } b.computeVertexNormals(); const a = i * 2.4, e = i ? 1.5 : 0; b.scale(1.9 - i * .08, .85, 1.9 - i * .08); b.translate(Math.cos(a) * e, 7.6 + i * .42, Math.sin(a) * e); add(b, [.095, .185, .070]); }
    const pg = new THREE.BufferGeometry(); for (const [k, v] of [['position', P2], ['normal', N2], ['color', C2]]) pg.setAttribute(k, new THREE.Float32BufferAttribute(v, 3));
    const n = 380, im = new THREE.InstancedMesh(pg, new THREE.MeshLambertMaterial({ vertexColors: true }), n * 3), M = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(); for (let i = 0; i < n; i++) { const z = (r() - .5) * L, x = -418 - 75 * r() ** 1.5, s = .9 + r() * .8, y = C.h(x, z, L) - .3; q.setFromEuler(E.set((r() - .5) * .12, r() * 6.3, (r() - .5) * .12)); for (let k = 0; k < 3; k++) { M.compose(new V3(x, y, z + (k - 1) * L), q, new V3(s, s, s)); im.setMatrixAt(i * 3 + k, M); } } im.frustumCulled = false; G.add(im);
  }
  if (C.epave) { // épave rouillée, à demi ensablée
    const s = new THREE.Shape(); s.moveTo(-26, 0); s.lineTo(22, 0); s.lineTo(30, 9.5); s.lineTo(14, 7.5); s.lineTo(-20, 7); s.lineTo(-28, 8); s.closePath(); const R = new THREE.MeshLambertMaterial({ color: 0x5a2c18 }), S = new THREE.MeshLambertMaterial({ color: 0x7a5a48 }), h = new THREE.ExtrudeGeometry(s, { depth: 7, bevelEnabled: true, bevelSize: .8, bevelThickness: 1.6, bevelSegments: 2 }), E = new THREE.Group(), ad = (g, m, x, y, z) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); E.add(q); };
    ad(h, R, 0, -2, -3.5); ad(new THREE.BoxGeometry(9, 6, 6), S, -16, 8, 0); ad(new THREE.BoxGeometry(6, 2.4, 5), S, -16, 12, 0); ad(new THREE.CylinderGeometry(1.1, 1.3, 6, 10), R, -21, 13, 0); ad(new THREE.CylinderGeometry(.18, .28, 15, 6), R, 6, 13, 0); E.rotation.set(.16, 1.25, .05); for (const q of [-1, 0, 1]) { const c = E.clone(); c.position.set(-322, 0, q * L - 170); G.add(c); }
  }
  return G;
}
function matCote(strate) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => { sh.uniforms.grain = GRAIN; sh.vertexShader = 'varying vec3 vL,vM;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;vM=normal;');
    sh.fragmentShader = 'varying vec3 vL,vM;uniform sampler2D grain;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float k=texture2D(grain,vL.xz*.011+vL.y*.007).a*.55+texture2D(grain,vL.xz*.05+vL.y*.03).a*.45,ra=1.-smoothstep(.35,.75,abs(normalize(vM).y));
      ${strate === 1 ? 'float st=texture2D(grain,vec2(vL.y*.030+vL.z*.0012,.3)).a*.6+texture2D(grain,vec2(vL.y*.11,vL.z*.004)).a*.4,ve=texture2D(grain,vec2(vL.z*.045+vL.x*.03,vL.y*.004)).a;diffuseColor.rgb*=mix(1.,(.25+1.35*st)*(.45+1.05*ve),ra);' : strate === 2 ? 'float ri=texture2D(grain,vec2(vL.x*.02+vL.y*.05,vL.z*.10)).a;diffuseColor.rgb*=.86+.28*ri;' : ''}
      diffuseColor.rgb*=.62+.76*k;`); };
  return m;
}
/* Arrière-pays lointain, vu au-dessus du rivage */
function lointain(k) {
  const na = 260, nr = 22, P = [], C = [], I = [], c = new THREE.Color(), ar = (x, y) => Math.max(0, 1 - Math.abs(2 * noise(x, y)));
  const hau = [null, (a, r, q, x, z) => 26 + 24 * noise(x * .7, z * .7) + 95 * Math.exp(-(((a + 1.05) / .22) ** 2)) * smooth(.1, .25, q) * smooth(.7, .3, q), (a, r, q, x, z) => 130 + 190 * ar(x * .45 + 6, z * .45) + 80 * noise(x * 1.8, z * 1.8), (a, r, q, x, z) => 40 + 300 * ar(x * .75 + 2, z * .75) ** 1.7 + 90 * ar(x * 2, z * 2 + 5)][k];
  const H = (a, r) => { const q = (r - 1500) / 3600, x = Math.sin(a) * r / 520, z = Math.cos(a) * r / 520; return smooth(-3.0, -2.5, a) * smooth(.25, -.25, a) * smooth(-.02, .22, q) * smooth(1.05, .8, q) * hau(a, r, q, x, z); };
  for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const a = -3.15 + 3.6 * i / na, r = 1500 + 3700 * j / nr, y = H(a, r); P.push(Math.sin(a) * r, y - 6, -Math.cos(a) * r); if (k === 1) { const s = Math.exp(-(((a + 1.05) / .2) ** 2)) * smooth(25, 55, y); c.setRGB(.030, .058, .034).lerp(TMP.setRGB(.72, .58, .38), s); } else if (k === 2) c.setRGB(.060, .115, .045).lerp(TMP.setRGB(.10, .085, .060), clamp(.5 + noise(a * 40, r / 160), 0, 1)); else c.setRGB(.60, .25, .10).lerp(TMP.setRGB(.70, .36, .16), smooth(100, 300, y)); C.push(c.r, c.g, c.b); }
  for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + na + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, matCote(0)); m.frustumCulled = false; return m;
}
