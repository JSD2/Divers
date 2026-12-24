/* Le surfeur : corps en lycra et short, tête nue, mains et pieds nus, planche de surf.
   Il reprend le squelette et les postures de Rider ; seule l'enveloppe change. */
const visageNu = (x, y, z) => {
  const a = Math.abs(z); let d = visage(x + .45 * Math.max(0, x - .100), y, z), L = LAB;
  d = smin(d, ell(x - .083, y - .1285, a - .030, .011, .0055, .023), .009); if (y > .1255 && y < .1325 && a > .011 && a < .050 && x > .06) L = 'sourcil';
  d = smax(d, -ell(x - .099, y - .1115, a - .031, .012, .0088, .0165), .006); // orbites
  const o = Math.hypot(x - .0765, y - .1115, a - .031) - .0133, p = Math.max(o - .0014, y > .1074 && y < .1130 ? 1 : -1); // globe et paupières
  if (o < d) { L = (y - .1115) ** 2 + (a - .0305) ** 2 < .0000230 ? 'iris' : 'oeil'; d = o; } if (p < d) { L = y > .1115 ? 'cil' : 'peau'; d = p; }
  const e = Math.max(ell(x + .006, y - .095, a - .080, .019, .030, .012), -ell(x - .002, y - .097, a - .092, .010, .018, .010)); if (e < d) L = 'joue'; d = smin(d, e, .006); // oreilles
  LAB = L; return d;
};
const chevNus = long => (x, y, z) => { // cheveux mouillés, plaqués en mèches
  LAB = 'cheveu'; const an = Math.atan2(z, x + .03), m = .0010 * noise(an * 30, y * 20);
  const a = Math.abs(z), bas = lerp(.178 + 1.6 * z * z - .010 * noise(z * 60, 3), .040, smooth(.050, -.030, x + .10 * Math.max(0, a - .06))); let d = smax(crane(x, y, z) - .0035, bas + .006 - y, .004);
  if (long) for (const q of [-1, 0, 1]) { const w = q * .034; d = smin(d, seg(x, y, z, [-.060, .10, w], [-.105, -.02, w * 1.2], .034, .026), .018); d = smin(d, seg(x, y, z, [-.105, -.02, w * 1.2], [-.112, -.115, w * 1.35], .026, .010), .014); }
  return d + m;
};
const mainNue = p => (x, y, z) => {
  const q = z * p; LAB = 'peau'; let d = boite(x, y - .040, q, .038, .043, .0135, .013);
  for (let i = 0; i < 4; i++) { const X = -.029 + i * .0193, L = [.78, .95, 1, .92][i], T = [[X, .076, 0], [X * 1.12, .076 + .036 * L, .003], [X * 1.2, .076 + .062 * L, .011], [X * 1.22, .076 + .080 * L, .021]]; for (let k = 0; k < 3; k++) d = smin(d, seg(x, y, q, T[k], T[k + 1], .0092 - k * .0009), k ? .002 : .006); }
  const T = [[.026, .012, .004], [.050, .044, .012], [.056, .076, .020]]; for (let k = 0; k < 2; k++) d = smin(d, seg(x, y, q, T[k], T[k + 1], .0125 - k * .002), .008);
  return smin(d, smax(seg(x, y, q, [0, -.10, 0], [0, .015, 0], .024, .027), -.035 - y, .010), .014);
};
const piedNu = (x, y, z) => {
  LAB = 'peau'; let d = smin(ell(x + .002, y - .002, z, .038, .040, .033), ell(x + .032, y + .056, z, .034, .036, .030), .03); // cheville, talon
  d = smin(d, seg(x, y * 1.1, z * .80, [0, -.045, 0], [.105, -.082, 0], .036, .021), .03);
  for (let i = 0; i < 5; i++) { const w = -.030 + i * .0152, l = [.020, .029, .034, .037, .040][i], r = [.0085, .0085, .009, .0095, .013][i]; d = smin(d, seg(x, y, z, [.100, -.078, w], [.116 + l, -.081, w * 1.08], r), .004); }
  d = smin(d, ell(x, y - .002, Math.abs(z) - .030, .012, .012, .010), .012); return Math.max(d, -.0905 - y);
};
Object.assign(FORMES, { visageNu: [visageNu, [-.12, -.13, -.11], [.15, .26, .11]], chevNu0: [chevNus(0), [-.14, .02, -.12], [.12, .28, .12]], chevNu1: [chevNus(1), [-.17, -.15, -.12], [.12, .28, .12]], mainL: [mainNue(-1), [-.08, -.09, -.06], [.09, .18, .06]], mainR: [mainNue(1), [-.08, -.09, -.06], [.09, .18, .06]], piedNu: [piedNu, [-.09, -.10, -.07], [.19, .16, .07]] });

function corpsSurf(h) { // même méthode que bodyGeometry, sans vêtements d'hiver
  const j = k => J0[k], C = [
    [[.0, 1.315, -.085], [.0, 1.315, .085], .112, .112, 0], [[.0, 1.10, -.052], [.0, 1.10, .052], .102, .102, 0], [[-.005, .90, -.066], [-.005, .90, .066], .116, .116, 14], [[0, 1.0, -.052], [0, 1.0, .052], .104, .104, 14],
    [[0, 1.42, -.05], [0, 1.42, .05], .062, .062, 1], [[-.005, 1.42, 0], [.004, 1.57, 0], .064, .053, 1], [[.052, 1.335, -.062], [.050, 1.325, -.085], .066, .060, 0], [[.052, 1.335, .062], [.050, 1.325, .085], .066, .060, 0],
    [j('shL'), [0, 1.27, -.297], .064, .050, 2], [[0, 1.27, -.297], j('elL'), .050, .039, 2], [j('elL'), [0, 1.075, -.487], .041, .042, 3], [[0, 1.075, -.487], j('wrL'), .042, .027, 3],
    [j('shR'), [0, 1.27, .297], .064, .050, 5], [[0, 1.27, .297], j('elR'), .050, .039, 5], [j('elR'), [0, 1.075, .487], .041, .042, 6], [[0, 1.075, .487], j('wrR'), .042, .027, 6],
    [j('hiL'), [.012, .68, -.118], .096, .078, 8], [[.012, .68, -.118], j('knL'), .078, .056, 8], [j('knL'), [-.006, .345, -.145], .055, .058, 9], [[-.006, .345, -.145], [0, .085, -.165], .058, .033, 9],
    [j('hiR'), [.012, .68, .118], .096, .078, 10], [[.012, .68, .118], j('knR'), .078, .056, 10], [j('knR'), [-.006, .345, .145], .055, .058, 11], [[-.006, .345, .145], [0, .085, .165], .058, .033, 11]
  ].map(([a, b, ra, rb, o]) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; return { a, d, l: d[0] ** 2 + d[1] ** 2 + d[2] ** 2, ra, rb, o }; });
  const cap = (c, x, y, z) => { const X = x - c.a[0], Y = y - c.a[1], Z = z - c.a[2], t = clamp((X * c.d[0] + Y * c.d[1] + Z * c.d[2]) / c.l, 0, 1); return Math.hypot(X - c.d[0] * t, Y - c.d[1] * t, Z - c.d[2] * t) - lerp(c.ra, c.rb, t); };
  // torse : coupe en ellipse, dont la largeur, l'épaisseur et le centre suivent la hauteur
  const PR = [[.80, .120, .092, -.006], [.87, .164, .112, -.012], [.94, .163, .113, -.012], [1.02, .146, .100, -.002], [1.09, .139, .096, .004], [1.17, .149, .104, .004], [1.26, .168, .116, .002], [1.34, .176, .118, -.002], [1.40, .160, .100, -.008], [1.45, .100, .074, -.010], [1.49, .060, .058, -.008]];
  const torse = (x, y, z) => {
    const Y = clamp(y, .80, 1.4899); let i = 0; while (Y > PR[i + 1][0]) i++; const A = PR[i], B = PR[i + 1], t = (Y - A[0]) / (B[0] - A[0]), m = q => { const p = PR[Math.max(0, i - 1)][q], n = PR[Math.min(PR.length - 1, i + 2)][q]; return A[q] + .5 * t * (B[q] - p + t * (2 * p - 5 * A[q] + 4 * B[q] - n + t * (3 * (A[q] - B[q]) + n - p))); };
    const W = m(1), D = m(2), X = x - m(3), q = Math.hypot(X / D, z / W), r = Math.hypot(X / D / D, z / W / W); let d = r < 1e-6 ? -D : q * (q - 1) / r; const h = y - Y; return h ? Math.hypot(Math.max(d, 0), h) + Math.min(d, 0) * .2 : d;
  };
  const sdf = (x, y, z) => {
    const az = Math.abs(z), k = .022; let d = torse(x, y, z), b = 1;
    d = smin(d, seg(x, y, az, [-.012, 1.50, .030], [-.006, 1.418, .150], .036, .040), .03); // trapèzes
    d = smin(d, ell(x - .070, y - 1.305, az - .078, .046, .062, .078), .035); d = smin(d, ell(x + .078, y - 1.27, az - .095, .040, .110, .062), .04); // pectoraux, dorsaux
    d = smin(d, ell(x + .070, y - .875, az - .080, .064, .080, .074), .04); // fessiers
    for (const c of C) if (c.o) { const e = cap(c, x, y, z); if (e < b + .1) b = smin(b, e, k); }
    b = smin(b, seg(x, y, az, [.004, 1.392, .176], [.004, 1.300, .262], .068, .048), .03); b = smin(b, seg(x, y, az, [.018, 1.262, .305], [.016, 1.19, .375], .040, .036), .02); // deltoïde, biceps
    b = smin(b, seg(x, y, az, [-.030, .385, .138], [-.024, .27, .150], .050, .036), .03); b = smin(b, seg(x, y, az, [.048, .72, .110], [.040, .57, .128], .058, .044), .03); // mollet, quadriceps
    b = smin(b, ell(x - .040, y - .487, az - .135, .030, .034, .032), .018); // rotule
    d = smin(d, b, .034);
    if (d < .07) {
      d += .006 * Math.exp(-((az / .016) ** 2)) * smooth(-.02, -.08, x) * smooth(.96, 1.05, y) * smooth(1.46, 1.36, y); // sillon du dos
      const s = (y - 1.385) * -.70 + (az - .18) * .71, bras = az > .185 && (y > 1.0 || az > .30), qc = Math.hypot(x + .004, z * .92);
      if (y > .885 && (bras ? s < .215 : y < 1.37 || qc > .074)) { // maillot de compétition, un peu ample : plis en biais, bords francs
        const bo = bras ? smooth(.215, .205, s) : smooth(.885, .893, y) * (y > 1.37 ? smooth(.074, .080, qc) : 1), am = bras ? .0045 + .004 * smooth(.08, .2, s) : .004 + .009 * smooth(1.12, .93, y);
        const p = 1 - Math.abs(noise(y * 21 + az * 13 + x * 5, z * 6 - y * 5 + x * 7)), v = 1 - Math.abs(noise(y * 34 - z * 16, x * 12 + 3 * z)); d -= bo * (am + (.0060 * p * p + .0028 * v * v) * (.35 + .65 * smooth(1.32, 1.08, y) + (bras ? .3 : 0)));
      } else if (az < .27 && y < .90) { const p = 1 - Math.abs(noise(Math.atan2(x, az - .115) * 2.2, y * 4 + z * 5)); d -= (.007 + .015 * smooth(.80, .56, y) + .007 * p * p) * smooth(.545, .551, y); } // short
      else d += .0008 * noise(y * 30, z * 26 + x * 20);
    }
    return Math.max(d, .050 - y);
  };
  const SI = [], SW = [], m = maille(sdf, [-.24, .02, -.70], [.22, 1.56, .70], h, (x, y, z) => {
    const D = new Array(15).fill(1); for (const p of C) if (p.o && p.o !== 14 && p.o !== 1) D[p.o] = Math.min(D[p.o], cap(p, x, y, z));
    const T = torse(x, y, z) - .012, mn = Math.min(T, ...D), mou = y > 1.05 ? .017 : y > .74 ? .026 : .015, W = D.map((d, b) => [d < 1 ? Math.exp(-(d - mn) / mou) : 0, b]), t = Math.exp(-(T - mn) / mou), ba = smooth(1.20, .90, y), co = smooth(1.39, 1.50, y); // la colonne se courbe du bassin au cou
    W[14][0] = t * ba; W[1][0] = t * co; W[0][0] = t * (1 - ba) * (1 - co); W.sort((a, b) => b[0] - a[0]); W.length = 4; const s = W.reduce((q, w) => q + w[0], 0); for (const w of W) { SW.push(w[0] / s); SI.push(w[1]); }
  });
  const g = m.g; g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); g.setAttribute('info', new THREE.Float32BufferAttribute(m.AO.flatMap(a => [1, a]), 2)); return g;
}

/* Cheveux : un millier de mèches plates, plaquées en arrière par l'eau */
const naissance = (x, z) => { const a = Math.abs(z); return lerp(.180 + 1.2 * z * z, .030, smooth(.056, -.030, x + .10 * Math.max(0, a - .06))); };
function meches() {
  const r = rng(12), P = [], N = [], U = [], C = [], T = [], I = [], n = 8, g = new V3(), e = .002, grad = p => g.set(crane(p.x + e, p.y, p.z) - crane(p.x - e, p.y, p.z), crane(p.x, p.y + e, p.z) - crane(p.x, p.y - e, p.z), crane(p.x, p.y, p.z + e) - crane(p.x, p.y, p.z - e)).normalize();
  for (let q = 0, essais = 0; q < 1500 && essais < 12000; essais++) {
    const d = new V3(r() * 2 - 1, r() * 1.7 - .7, r() * 2 - 1); if (d.lengthSq() > 1 || d.lengthSq() < .05) continue; d.normalize(); let a = 0, b = .2; for (let i = 0; i < 14; i++) { const c = (a + b) / 2; crane(d.x * c, .125 + d.y * c, d.z * c) < 0 ? a = c : b = c; }
    const p = d.multiplyScalar(a); p.y += .125; if (p.y < naissance(p.x, p.z) + .004 * r()) continue; q++;
    const haut = .006 + .013 * r(), l = (.010 + .007 * r()), w = .0035 + .0045 * r(), vr = (r() - .5) * .5, ph = r() * 6.3, cl = .65 + .7 * r(), fl = r() < .14 ? .012 : 0, V0 = P.length / 3, f = new V3(), s = new V3();
    for (let i = 0; i <= n; i++) {
      const t = i / n; grad(p); const nn = g.clone(), ar = smooth(.03, -.075, p.x); f.set(-1 + .8 * ar, -.18 - .95 * ar - .35 * smooth(.055, .08, Math.abs(p.z)), Math.sign(p.z) * .10 + vr + .28 * Math.sin(ph + t * 5) * (.3 + t)); f.addScaledVector(nn, -f.dot(nn)).normalize(); s.crossVectors(f, nn);
      const L = w * (1 - .75 * t * t) * (i ? 1 : .6); for (const k of [-1, 1]) { P.push(p.x + s.x * L * k, p.y + s.y * L * k, p.z + s.z * L * k); const m = nn.clone().addScaledVector(s, k * .55).normalize(); N.push(m.x, m.y, m.z); U.push(k * .5 + .5, t); const c = cl * (.55 + .75 * t); C.push(c, c * (.98 - .03 * t), c * (.96 - .10 * t)); T.push(f.x, f.y, f.z); }
      p.addScaledVector(f, l); const but = haut * Math.sin(Math.min(1, t * 3 + .15) * 1.57) + fl * t * t; p.addScaledVector(grad(p), but - crane(p.x, p.y, p.z));
    }
    for (let i = 0; i < n; i++) { const a = V0 + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const G = new THREE.BufferGeometry(); for (const [k, v, d] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3], ['fil', T, 3]]) G.setAttribute(k, new THREE.Float32BufferAttribute(v, d)); G.setIndex(I); return G;
}
const FIBRES = () => { const t = canvasTex(64, 256, (c, w, h) => { c.clearRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 46; i++) { const x = 5 + r() * (w - 10), v = 120 + r() * 135 | 0, y = r() * h * .30; c.strokeStyle = `rgb(${v},${v},${v})`; c.lineWidth = 1.2 + r() * 2.4; c.beginPath(); c.moveTo(x, h); c.quadraticCurveTo(x + (r() - .5) * 8, h * .5, lerp(x, w / 2, .5), y); c.stroke(); } }); return t; };
/* Lumière qui diffuse sous la peau : l'ombre commence par du rouge */
const SOUSPEAU = `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS>0
      {float nl=dot(normal,directionalLights[0].direction);reflectedLight.directDiffuse+=PEAU*diffuseColor.rgb*directionalLights[0].color*vec3(.20,.045,.018)*RECIPROCAL_PI*smoothstep(-.45,.02,nl)*smoothstep(.55,.0,nl);}
      #endif
`;

function planche(L = 1.86, W = .485, E = .062) { // z < 0 vers le nez ; y = 0 sous la planche, au niveau des dérives
  const n = 64, m = 28, P = [], T = [], I = [], zn = -1.22;
  for (let i = 0; i <= n; i++) {
    const t = i / n, z = zn + t * L, a = clamp(t, .0005, 1), w = W / 2 * Math.pow(Math.sin(Math.PI * Math.min(.5, a * .86 + .01) ), .72) * (t > .56 ? 1 - .42 * ((t - .56) / .44) ** 2.3 : 1) * (t > .965 ? Math.sqrt(Math.max(0, 1 - ((t - .965) / .035) ** 2 * .75)) : 1), e = E * Math.pow(Math.sin(Math.PI * clamp(.06 + t * .88, 0, 1)), .55), ro = .135 * Math.max(0, 1 - t / .62) ** 2.4 + .045 * Math.max(0, (t - .68) / .32) ** 2;
    for (let k = 0; k <= m; k++) { const q = k / m * 6.2832, c = Math.cos(q), s = Math.sin(q), x = Math.sign(c) * Math.pow(Math.abs(c), .62) * w, y = (s > 0 ? Math.pow(s, .80) * .58 : -Math.pow(-s, .55) * .42) * e + .42 * e; P.push(x, y + ro - .026, z); T.push(s >= 0 ? (x / W + .5) * .5 : .5 + (x / W + .5) * .5, 1 - t); }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i * (m + 1) + k, b = a + m + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function derive(h, l) { const f = new THREE.Shape(); f.moveTo(0, 0); f.bezierCurveTo(.02, -h * .5, l * .55, -h * .95, l * 1.25, -h); f.bezierCurveTo(l * 1.05, -h * .6, l * .85, -h * .3, l, 0); const g = new THREE.ExtrudeGeometry(f, { depth: .004, bevelEnabled: true, bevelSize: .002, bevelThickness: .0015, bevelSegments: 1, curveSegments: 10 }); g.rotateY(-Math.PI / 2); return g; }

const TENUE_SURF = { jacket: [.62, .035, .030], jacket2: [.86, .85, .81], pants: [.016, .028, .044], cas: 0, ver: 0, buff: [0, 0, 0], peau: [.62, .355, .235], cheveu: [.12, .065, .028], barbe: .28, long: 1, gant: [0, 0, 0], botte: [0, 0, 0] };
/* Équipe un Rider pour la vague ; appelé par son constructeur */
function equipeSurf(R, I, add, mat, inv) {
  R.combi = { value: 0 }; const t = TENUE_SURF, M = matieres(t); Object.assign(M, { sourcil: [t.cheveu.map((v, i) => lerp(v * .5, t.peau[i], .10)), .7], oeil: [[.80, .79, .76], .12], iris: [[.022, .035, .040], .08], cil: [t.peau.map(v => v * .62), .5], cheveu: [t.cheveu.map(v => v * .40), .75], peau: [t.peau, .46], barbe: [M.barbe[0], .5] });
  const dossard = canvasTex(1024, 512, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; const F = '"Barlow Condensed",sans-serif'; c.font = '700 62px ' + F; c.fillText('GRAND LARGE', 256, 92); c.font = '700 330px ' + F; c.fillText('7', 256, 380); c.font = '700 74px ' + F; c.fillText('GRAND LARGE', 768, 190); c.font = '700 120px ' + F; c.fillText('7', 660, 330); });
  const peau = new THREE.MeshStandardMaterial({ roughness: .5, envMapIntensity: .75, side: THREE.DoubleSide }); R.mats.push(peau); peau.shadowSide = THREE.BackSide;
  peau.onBeforeCompile = sh => {
    const cu = v => ({ value: new THREE.Color(...v) }); Object.assign(sh.uniforms, { grain: GRAIN, dos: { value: dossard }, uCombi: R.combi, cJ: cu(t.jacket), cK: cu(t.jacket2), cP: cu(t.pants), cS: cu(t.peau), uPli: R.pli, uHan: R.hanche });
    sh.vertexShader = 'attribute vec2 info;varying vec2 vI;varying vec3 vB;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=position;vI=info;');
    sh.fragmentShader = 'varying vec2 vI;varying vec3 vB;uniform sampler2D grain,dos;uniform vec3 cJ,cK,cP,cS;float PEAU=0.;uniform vec4 uPli;uniform float uHan,uCombi;float gR=.4,gH=0.;\n' + sh.fragmentShader.replace('#include <color_fragment>', `
      float az=abs(vB.z),dv=length(vViewPosition),s=dot(vec2(vB.y-1.385,az-.18),vec2(-.70,.71)),br=smoothstep(.17,.20,az)*step(1.,vB.y);vec2 fa=vec2(vB.x+vB.z,vB.y);float g1=texture2D(grain,fa*1.3).a,g2=texture2D(grain,fa*7.).a;
      #define TR(d,l) (1.-smoothstep(l-.0012,l+.0012,abs(d)))
      // peau, un peu plus rouge aux articulations, veinée de bruit
      vec3 p=cS*(.86+.26*g1);p=mix(p,p*vec3(1.18,.80,.74),.5*(exp(-(vB.y-.49)*(vB.y-.49)*400.)*step(vB.y,.6)+exp(-(s-.318)*(s-.318)*500.)*br));gR=mix(.50,.30,smoothstep(.45,.7,g1));
      // maillot de compétition : une couleur, un numéro, coutures et ourlets
      float bra=step(.185,az)*max(step(1.,vB.y),step(.30,az)),qc=length(vec2(vB.x+.004,vB.z*.92)),col=step(1.37,vB.y)*(1.-bra),ly=mix(step(.889,vB.y),1.-step(.2105,s),bra)*(1.-col*(1.-step(.0725,qc)));vec3 l=cJ;vec2 du=vec2(vB.z,vB.y-1.075)/vec2(.27,.27);du.x=vB.x<0.?du.x+.5:.5-du.x;
      if(du.x>0.&&du.x<1.&&du.y>0.&&du.y<1.&&bra<.5)l=mix(l,cK,texture2D(dos,vec2(du.x*.5+(vB.x<0.?0.:.5),du.y)).a*.92);
      float cou=TR(s-.018,.0014)*step(1.2,vB.y)*step(.12,az)+TR(vB.x-.004,.0012)*step(.10,az)*(1.-bra)+TR(s-.196,.0012)*bra+TR(vB.y-.904,.0012)*(1.-bra)+TR(qc-.0905,.0012)*col;l*=1.-.40*min(cou,1.);l=mix(l,l*.55,(1.-smoothstep(.0885,.0897,qc))*col);
      float ri=1.-abs(2.*texture2D(grain,vec2(vB.z*.8+vB.y*.9,vB.y*1.7-vB.x)).a-1.),mo=smoothstep(.35,.75,texture2D(grain,vec2(vB.z*.7+vB.x,vB.y*.5)).a+.25*smoothstep(1.2,.9,vB.y));gH+=ly*(.0011*ri*ri*(.5+uHan)-.0010*min(cou,1.));l*=mix(1.,.62,mo); // tissu trempé par plaques
      // short uni, une bande claire sur le côté
      float sh=step(vB.y,.889)*step(.548,vB.y);vec3 q=cP*(.8+.5*g1);q=mix(q,cK*.75,TR(vB.x+.004,.011)*step(.13,az));q=mix(q,cJ,TR(vB.x+.004,.004)*step(.13,az));q*=1.-.45*(TR(vB.y-.563,.0014)+TR(vB.x-.024,.0012)*step(.13,az));
      float pl=1.-abs(2.*texture2D(grain,vec2(vB.z*1.6+vB.x*1.4,vB.y*.7)).a-1.);gH+=sh*.005*pl*pl;
      float co=uCombi*(1.-col);p=mix(p,vec3(.016,.017,.020)*(1.-.5*TR(vB.x-.004,.0012)-.4*TR(vB.y-.47,.0014)),co);gR=mix(gR,.62,co); // combinaison en néoprène pour l'eau froide
      vec3 te=mix(p,l,ly);gR=mix(gR,mix(.72,.46,mo),ly);te=mix(te,q,sh);gR=mix(gR,.62,sh);PEAU=(1.-ly)*(1.-sh)*(1.-co);te=mix(te,vec3(.02),TR(vB.y-.165,.022)*step(0.,vB.z)*step(vB.y,.3)); // attache du leash
      diffuseColor.rgb=te*vI.y;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR*(.75+.5*g2),.12,1.);').replace('#include <lights_fragment_end>', SOUSPEAU)
      .replace('#include <normal_fragment_maps>', `vec3 sX=dFdx(-vViewPosition),sY=dFdy(-vViewPosition),r1=cross(sY,normal),r2=cross(normal,sX);float dt=dot(sX,r1)*faceDirection;vec2 dH=clamp(vec2(dFdx(gH),dFdy(gH)),-.004,.004);normal=normalize(abs(dt)*normal-sign(dt)*(dH.x*r1+dH.y*r2));`);
  };
  const b = R.body = new THREE.SkinnedMesh(CORPS.surf ||= corpsSurf(.0100), peau); b.bindMode = 'detached'; b.bind(new THREE.Skeleton(R.bones, inv), new THREE.Matrix4()); b.castShadow = b.receiveShadow = true; b.frustumCulled = false; I.add(b);
  const dur = matPiece({ value: 0 }, 0); R.mats.push(dur); const H = R.head = new THREE.Group(); H.matrixAutoUpdate = false; I.add(H);
  const oeil = matPiece({ value: 0 }, 0), base0 = oeil.onBeforeCompile; R.mats.push(oeil); oeil.onBeforeCompile = sh => { base0(sh); sh.fragmentShader = 'float PEAU=1.;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', SOUSPEAU).replace('roughnessFactor=vM.x;', `roughnessFactor=vM.x;
      vec3 e=vec3(vB.x-.0765,vB.y-.1115,abs(vB.z)-.031);float ro=length(e),ri=length(e.yz-vec2(-.0004,-.0008)),on=1.-smoothstep(.0142,.0149,ro);vec3 ic=mix(vec3(.13,.075,.035),vec3(.035,.020,.012),smoothstep(.0034,.0058,ri))*(.7+.6*fract(sin(floor(atan(e.y,e.z)*14.))*43.7));ic=mix(vec3(.004),ic,smoothstep(.0019,.0024,ri));vec3 oc=mix(ic,vec3(.62,.58,.54)*(1.-.4*smoothstep(.007,.012,length(e.yz))),smoothstep(.0056,.0064,ri));diffuseColor.rgb=mix(diffuseColor.rgb,oc*(.45+.55*smoothstep(.0052,.0015,e.y)),on);roughnessFactor=mix(roughnessFactor,.10,on);PEAU=1.-on;
      `); };
  const T = new THREE.Group(); T.scale.setScalar(.94); H.add(T); add(T, piece('visageNu', .0037, M), oeil); add(T, piece('chevNu0', .0048, M), dur);
  const cr = new THREE.MeshStandardMaterial({ map: FIBRES(), vertexColors: true, color: new THREE.Color(...t.cheveu.map(v => v * 1.5)), roughness: .62, envMapIntensity: .55, alphaTest: .42, side: THREE.DoubleSide }); R.mats.push(cr);
  cr.onBeforeCompile = sh => { // reflet étiré en travers des mèches
    sh.vertexShader = 'attribute vec3 fil;varying vec3 vF;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=normalize(normalMatrix*fil);');
    sh.fragmentShader = 'varying vec3 vF;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS>0
      {vec3 F=normalize(vF),Dl=directionalLights[0].direction,hv=normalize(Dl+normalize(vViewPosition));float a=dot(F,hv),b=dot(normalize(F+normal*.12),hv),nl=smoothstep(-.1,.5,dot(normal,Dl));reflectedLight.directSpecular+=directionalLights[0].color*nl*(.035*pow(max(0.,1.-a*a),90.)+diffuseColor.rgb*.30*pow(max(0.,1.-b*b),24.));}
      #endif
`); };
  add(T, CORPS.meches ||= meches(), cr);
  const oeil2 = matPiece({ value: 0 }, 0), base2 = oeil2.onBeforeCompile; R.mats.push(oeil2); oeil2.onBeforeCompile = sh => { base2(sh); sh.fragmentShader = 'float PEAU=1.;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', SOUSPEAU); };
  const os = n => { const k = new THREE.Group(); k.matrixAutoUpdate = false; I.add(k); add(k, piece(n, .0040, M), oeil2); return k; }; R.mains = ['mainL', 'mainR'].map(os); R.bottes = [0, 1].map(() => os('piedNu'));
  const art = canvasTex(1024, 1024, (c, W, h) => { // pont à gauche, dessous à droite
    c.fillStyle = '#f4f1e8'; c.fillRect(0, 0, W, h); const o = '#e2571c', b = '#0f3a4a';
    for (const x0 of [0, 512]) { c.save(); c.beginPath(); c.rect(x0, 0, 512, h); c.clip(); c.translate(x0, 0); for (let i = 0; i < 5; i++) { c.fillStyle = [b, '#1f7f8c', '#f0b23a', o, '#f4f1e8'][i]; c.beginPath(); const y = 0 + (x0 ? 620 : 700) + i * 44; c.moveTo(0, h); c.lineTo(0, y + 60); c.quadraticCurveTo(256, y - 110, 512, y + 60); c.lineTo(512, h); c.fill(); } c.fillStyle = 'rgba(40,30,20,.35)'; c.fillRect(255, 0, 2.5, h); c.restore(); }
    c.fillStyle = b; c.font = '700 86px "Barlow Condensed",sans-serif'; c.textAlign = 'center'; c.save(); c.translate(256 + 28, 380); c.rotate(-Math.PI / 2); c.fillText('GRAND LARGE', 0, 0); c.restore();
    c.fillStyle = '#1b2023'; c.fillRect(140, 815, 232, 150); c.strokeStyle = '#3a4248'; c.lineWidth = 3; for (let y = 822; y < 965; y += 9) { c.beginPath(); c.moveTo(140, y); c.lineTo(372, y); c.stroke(); } c.clearRect(0, 0, 0, 0); // coussin arrière
    const r = rng(5); for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(255,255,255,${.12 + r() * .3})`; c.beginPath(); c.arc(130 + r() * 250, 430 + r() * 370, 2 + r() * 5, 0, 7); c.fill(); } // wax
  }); art.flipY = false;
  const B = R.board = new THREE.Group(); R.g.add(B); const g = planche(), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); add(B, g, mat({ map: art, roughness: .16, envMapIntensity: .9 }));
  const mf = mat({ color: 0x14353f, roughness: .3, envMapIntensity: .8 }); for (const [x, z, h, a] of [[-.135, .20, .115, .06], [.135, .20, .115, -.06], [0, .36, .110, 0]]) { const f = add(B, derive(h, .105), mf); f.position.set(x, -.012, z); f.rotation.y = a * 1.6; f.rotation.z = a * 2; }
  const le = add(B, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, .045, .60], [.10, .05, .66], [.16, .05, .50], [.12, .07, .43], [.045, .10, .385]].map(p => new V3(...p))), 24, .0035, 6), mat({ color: 0x20262a, roughness: .4 })); le.castShadow = false; R.ec = .315;
}

/* À plat ventre pour ramer, puis redressement : k = 1 couché, 0 debout */
function allonge(P, k, t, up, face, rame) {
  const Q = { pel: [0, .165, .30], che: [0, .27, -.13], nek: [0, .345, -.255], hiL: [-.09, .15, .33], hiR: [.09, .15, .33], knL: [-.10, .10, .74], knR: [.10, .10, .74], anL: [-.08, .13, 1.12], anR: [.08, .13, 1.12], shL: [-.175, .27, -.17], shR: [.175, .27, -.17] };
  for (const q in Q) P[q].lerp(new V3(...Q[q]), k);
  for (const [q, s, f] of [['L', -1, 0], ['R', 1, Math.PI]]) { // moulinets de rame (la main avance au-dessus de l'eau et tire dessous), ou mains à plat sur le pont pour se lever
    const a = f - t * 6.2, w = new V3(s * (.36 + .04 * Math.cos(a)), .22 + .27 * Math.sin(a), -.30 - .42 * Math.cos(a)).lerp(new V3(s * .19, .06, -.16), 1 - rame), S = P['sh' + q], el = new V3(), wr = new V3();
    Rider.prototype.limb(S, w, .3182, .2901, new V3(s * .8, .9, .3), el, wr); P['el' + q].lerp(el, k); P['wr' + q].lerp(wr, k); const d = new V3().subVectors(P['wr' + q], P['el' + q]).normalize(); if (rame < .5) d.lerp(new V3(0, -.1, -1), .8 * k).normalize(); P['ha' + q].copy(P['wr' + q]).addScaledVector(d, .117);
  }
  P.ftL.copy(P.anL).add(new V3(0, -.09, 0).lerp(new V3(0, -.02, .09), k)); P.ftR.copy(P.anR).add(new V3(0, -.09, 0).lerp(new V3(0, -.02, .09), k));
  up.lerp(new V3(0, .25, -1), k).normalize(); face.lerp(new V3(0, -1, -.25), k); face.addScaledVector(up, -face.dot(up)).normalize();
}
