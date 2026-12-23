/* Pièces sculptées du personnage : casque, masque, visage, tour de cou, cheveux, gants, chaussures.
   Chacune est un champ de distance ; f(x, y, z) rend la distance et note la matière touchée dans LAB. */
let LAB = '', CIEL = null; // CIEL : couleurs du décor, pour le reflet du masque
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (a - b) / k, 0, 1); return lerp(a, b, h) - k * h * (1 - h); }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, a, b, c) => { const p = Math.hypot(x / a, y / b, z / c), q = Math.hypot(x / a / a, y / b / b, z / c / c); return q < 1e-6 ? -Math.min(a, b, c) : p * (p - 1) / q; };
const seg = (x, y, z, a, b, ra, rb = ra) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], X = x - a[0], Y = y - a[1], Z = z - a[2], t = clamp((X * dx + Y * dy + Z * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return Math.hypot(X - dx * t, Y - dy * t, Z - dz * t) - lerp(ra, rb, t); };
const boite = (x, y, z, a, b, c, r) => { const X = Math.abs(x) - a + r, Y = Math.abs(y) - b + r, Z = Math.abs(z) - c + r; return Math.hypot(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) + Math.min(0, Math.max(X, Y, Z)) - r; };

/* Surface d'un champ de distance. sommet(x, y, z) est appelé pour chaque point créé. */
function maille(f, lo, hi, h, sommet, marge = 1) {
  const o = lo, n = hi.map((v, i) => Math.ceil((v - lo[i]) / h)), S = new Float32Array(n[0] * n[1] * n[2]), id = (i, k, l) => (l * n[1] + k) * n[0] + i;
  for (let l = 0; l < n[2]; l += 3) for (let k = 0; k < n[1]; k += 3) for (let i = 0; i < n[0]; i += 3) { // bloc par bloc : on saute le vide
    const d = f(o[0] + (i + 1) * h, o[1] + (k + 1) * h, o[2] + (l + 1) * h), loin = Math.abs(d) > (h * 3.2 + .025) * marge;
    for (let c = l; c < Math.min(l + 3, n[2]); c++) for (let b = k; b < Math.min(k + 3, n[1]); b++) for (let a = i; a < Math.min(i + 3, n[0]); a++) S[id(a, b, c)] = loin ? d : f(o[0] + a * h, o[1] + b * h, o[2] + c * h);
  }
  const vid = new Int32Array(S.length).fill(-1), P = [], N = [], AO = [], I = [], e = Math.min(.006, h * .8);
  for (let l = 0; l < n[2] - 1; l++) for (let k = 0; k < n[1] - 1; k++) for (let i = 0; i < n[0] - 1; i++) {
    let m = 0, cx = 0, cy = 0, cz = 0, c = 0; const v = [];
    for (let q = 0; q < 8; q++) { v[q] = S[id(i + (q & 1), k + (q >> 1 & 1), l + (q >> 2))]; if (v[q] < 0) m |= 1 << q; }
    if (!m || m === 255) continue;
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b) && (v[a] < 0) !== (v[a | b] < 0)) { const t = v[a] / (v[a] - v[a | b]); cx += (a & 1) + (b === 1 ? t : 0); cy += (a >> 1 & 1) + (b === 2 ? t : 0); cz += (a >> 2) + (b === 4 ? t : 0); c++; }
    const x = o[0] + (i + cx / c) * h, y = o[1] + (k + cy / c) * h, z = o[2] + (l + cz / c) * h;
    vid[id(i, k, l)] = P.length / 3; P.push(x, y, z);
    const g = new V3(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize(); N.push(g.x, g.y, g.z);
    let ao = 0; for (const [q, w] of [[.025, .45], [.06, .35], [.12, .20]]) { const r = q * Math.min(1, h * 90); ao += w * clamp(f(x + g.x * r, y + g.y * r, z + g.z * r) / r, 0, 1); } AO.push(.28 + .72 * ao);
    f(x, y, z); sommet(x, y, z);
  }
  const p = q => new V3(P[q * 3], P[q * 3 + 1], P[q * 3 + 2]), quad = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; const F = p(b).sub(p(a)).cross(p(c).sub(p(a))).add(p(c).sub(p(a)).cross(p(d).sub(p(a)))); let s = 0; for (const q of [a, b, c, d]) s += F.x * N[q * 3] + F.y * N[q * 3 + 1] + F.z * N[q * 3 + 2]; if (s > 0) I.push(a, b, c, a, c, d); else I.push(a, c, b, a, d, c); };
  for (let l = 1; l < n[2] - 1; l++) for (let k = 1; k < n[1] - 1; k++) for (let i = 1; i < n[0] - 1; i++) {
    const s = S[id(i, k, l)] < 0;
    if (s !== S[id(i + 1, k, l)] < 0) quad(vid[id(i, k, l)], vid[id(i, k - 1, l)], vid[id(i, k - 1, l - 1)], vid[id(i, k, l - 1)]);
    if (s !== S[id(i, k + 1, l)] < 0) quad(vid[id(i, k, l)], vid[id(i - 1, k, l)], vid[id(i - 1, k, l - 1)], vid[id(i, k, l - 1)]);
    if (s !== S[id(i, k, l + 1)] < 0) quad(vid[id(i, k, l)], vid[id(i - 1, k, l)], vid[id(i - 1, k - 1, l)], vid[id(i, k - 1, l)]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return { g, AO };
}

/* ---------- Tête (x vers l'avant, y vers le haut, origine à la base du cou) ---------- */
const crane = (x, y, z) => { let d = ell(x, y - .125, z, .098, .118, .080); d = smin(d, ell(x - .032, y - .052, z, .070, .062, .056), .03); return smin(d, seg(x, y, z, [-.012, -.07, 0], [-.004, .04, 0], .056), .02); };
const visage = (x, y, z) => {
  const a = Math.abs(z); let d = crane(x, y, z); d = smin(d, ell(x - .066, y - .078, a - .034, .030, .026, .024), .02); d = smin(d, ell(x - .088, y - .010, z, .018, .016, .022), .018); // pommettes, menton
  let n = seg(x, y, z, [.094, .118, 0], [.120, .080, 0], .0085, .0125); n = smin(n, ell(x - .110, y - .076, a - .011, .010, .008, .008), .006); LAB = 'peau'; if (n < d + .004) LAB = 'nez'; d = smin(d, n, .012);
  const l = Math.min(ell(x - .0985, y - .0475, z, .010, .0052, .022), ell(x - .0975, y - .0375, z, .010, .0060, .019)); if (l < d + .001) LAB = 'levre'; d = smin(d, l, .005); d += .0035 * Math.exp(-(((y - .0425) / .0016) ** 2)) * smooth(.024, .018, a) * (x > .07 ? 1 : 0); // bouche fermée
  if (LAB === 'peau') { if (y < .062 && x > -.01) LAB = 'barbe'; if (a > .022 && y > .055 && y < .10 && x > .06) LAB = 'joue'; }
  return d;
};
const tourDeCou = haut => (x, y, z) => { LAB = 'buff'; const top = (haut ? .078 : .006) + .10 * Math.min(0, x), pli = .0032 * Math.sin(y * 210 + 2.2 * Math.sin(Math.atan2(z, x) * 2) + x * 40) + .002 * noise(x * 60, z * 60 + y * 40); return smax(crane(x, y, z) - (haut ? .011 : .014 + .10 * Math.max(0, .02 - y) * .6) + pli, y - top, .006); };
const cheveux = long => (x, y, z) => { LAB = 'cheveu'; const m = .0035 * Math.sin(Math.atan2(z, -x) * 46 + y * 30) * smooth(.14, .02, y); let d = smax(smax(crane(x, y, z) - .016, x + .012, .012), Math.max(y - .09, -.022 - y + .1 * Math.abs(z)), .012); if (long) { const w = .010 * Math.sin(y * 30); d = smin(d, seg(x, y, z, [-.085, .045, 0], [-.135, -.05, w], .026, .030), .02); d = smin(d, seg(x, y, z, [-.135, -.05, w], [-.150, -.19, w * 1.5], .030, .010), .02); } return d + m; };
const coque = (x, y, z) => ell(x + .012, y - .132, z, .157, .148, .131);
const casque = (x, y, z) => {
  const a = Math.abs(z), c = coque(x, y, z), bord = .024 + .035 * smooth(-.02, -.13, x);
  let d = smax(smax(c, -Math.max(.038 - x, y - .171), .010), bord - y, .010); LAB = y < bord + .022 && x < .03 ? 'bas' : 'cas';
  const vi = smax(smax(c - .010, Math.abs(y - .1755) - .0035, .003), .055 - x, .02); if (vi < d) LAB = 'bas'; d = smin(d, vi, .008); // petite visière
  d += .0022 * Math.exp(-(((y - bord - .024) / .0022) ** 2)) * (x < .04 ? 1 : 0) + .0016 * Math.exp(-(((a - .072 - .1 * x * x) / .0022) ** 2)) * smooth(.17, .20, y); // joints de moulage
  let v = 1; for (const [x0, x1, y0, y1, w] of [[.040, .092, .281, .247, .0], [-.105, -.045, .247, .282, .0], [.030, .080, .268, .238, .056], [-.100, -.045, .238, .268, .056], [-.125, -.085, .170, .205, .070]]) v = Math.min(v, seg(x, y, a, [x0, y0, w], [x1, y1, w], .0095)); // aérations
  if (v < .004) LAB = 'fente'; d = smax(d, -v, .005);
  const o = ell(x + .004, y - .072, a - .100, .046, .060, .026); if (o < d) LAB = 'mousse'; d = smin(d, o, .004);
  const s = Math.max(Math.min(coque(x, y, z), o) - .0042, Math.abs(y - .121 + .10 * Math.min(0, x + .05)) - .020, x - .052); if (s < d) LAB = Math.abs(y - .121 + .10 * Math.min(0, x + .05)) < .008 ? 'raie' : 'sangle'; d = Math.min(d, s); // élastique du masque
  const j = Math.min(seg(x, y, a, [.012, .030, .098], [.060, -.004, .052], .0055), seg(x, y, a, [.060, -.004, .052], [.080, -.012, 0], .0055)); if (j < d) LAB = 'sangle'; return Math.min(d, j);
};
const galbe = (x, y, z) => ell(x + .010, y - .118, z, .146, .19, .124), contour = (x, y, z, e) => { const u = Math.abs(Math.atan2(z, x + .01)) * .130, bas = .047 - .020 * Math.exp(-((z / .020) ** 2)), v = y - .117, r = .030, X = u - .118 + r, Y = (v > 0 ? v - .046 : -v - bas) + r; return Math.hypot(Math.max(X, 0), Math.max(Y, 0)) + Math.min(0, Math.max(X, Y)) - r + e; };
const cadre = (x, y, z) => { const g = galbe(x, y, z), m = contour(x, y, z, 0); LAB = g < -.012 ? 'mousse' : 'cadre'; return Math.max(smax(smax(g - .001, m - .004, .005), -(g + .045), .004), -Math.max(-(g + .006), m + .004), .02 - x); };
const ecranM = (x, y, z) => { const g = galbe(x, y, z); LAB = 'ecran'; return smax(smax(g - .0035, contour(x, y, z, .0015), .005), -(g + .010), .003); };

/* ---------- Gant (origine au poignet, y vers les doigts, x côté pouce, paume vers p) ---------- */
const gant = (p, serre) => (x, y, z) => {
  const q = z * p; let d = boite(x, y - .046, q, .043, .044, .019, .017); LAB = q > .008 ? 'cuir' : y > .058 ? 'coque' : 'gant'; if (LAB === 'coque') d -= .003 * smooth(.058, .066, y);
  for (let i = 0; i < 4; i++) { const X = -.0335 + i * .0223, L = [.80, .95, 1, .93][i], r = .0128, T = serre ? [[X, .082, 0], [X, .082 + .033 * L, .012], [X, .106, .043], [X, .080, .052]] : [[X, .082, 0], [X * 1.06, .082 + .036 * L, .006], [X * 1.1, .082 + .064 * L, .020], [X * 1.1, .082 + .080 * L, .036]]; for (let k = 0; k < 3; k++) { const e = seg(x, y, q, T[k], T[k + 1], r - k * .0008); if (e < d) LAB = k === 2 ? 'cuir' : 'gant'; d = smin(d, e, k ? .003 : .005); } }
  const T = serre ? [[.036, .020, .008], [.053, .052, .026], [.030, .080, .058]] : [[.036, .018, .008], [.058, .050, .018], [.060, .084, .030]]; for (let k = 0; k < 2; k++) { const e = seg(x, y, q, T[k], T[k + 1], .0155 - k * .002); if (e < d) LAB = 'gant'; d = smin(d, e, .008); }
  const c = smax(seg(x, y, q, [0, -.10, 0], [0, .02, 0], .043, .039), Math.max(-.045 - y, y - .014), .004) + .0018 * Math.sin(y * 190) * smooth(.0, -.02, y); if (c < d) LAB = 'manchon'; d = smin(d, c, .010);
  const s = smax(boite(x, y - .004, q, .046, .011, .036, .02), -1, .002); if (s < d) LAB = 'sangle'; return Math.min(d, s) + .0010 * noise(x * 120, y * 120 + z * 90);
};
/* ---------- Chaussures (origine à la cheville, semelle à y = -.09, x vers la pointe) ---------- */
const botteSki = (x, y, z) => {
  const a = Math.abs(z), ax = x - .42 * (y + .02), tige = smax(ell(ax + .018, 0, z, .070, 1, .058) - .004 * smooth(.02, .12, y), Math.max(-.05 - y, y - .100), .012);
  let d = boite(x - .036, y + .048 + .10 * Math.max(0, x - .05), z, .140, .036, .049, .030); d = smin(d, tige, .03); LAB = y > .092 ? 'mousse' : 'coqueB';
  const la = smax(d - .0045, Math.max(Math.abs(ax - .040) - .05, a - .018), .006); if (la < d && x > .02 && y > -.03) { LAB = 'accent'; d = la; } // languette
  for (const [Y, X] of [[.066, 0], [.034, 0], [0, .06], [-.022, .098]]) { const t = X ? x - X + .45 * (y - Y) : y - Y + .30 * (x - .05), b = Math.max(d - .0055, Math.abs(t) - .0062, (X ? .5 : .0) * .02 - x, -.065 - y); if (b < d) { d = b; LAB = 'metal'; } } // crochets
  d += .0018 * Math.exp(-(((y - .018 + .3 * x) / .0025) ** 2)) * (x < .06 ? 1 : 0); const s = boite(x - .035, y + .080, z, .152, .010, .034, .004); if (s < d) LAB = 'semelle'; return Math.min(d, s);
};
const botteSnow = (x, y, z) => {
  const a = Math.abs(z), ax = x - .34 * (y + .02), tige = smax(ell(ax + .016, 0, z, .074, 1, .061) - .008 * smooth(.02, .16, y), Math.max(-.05 - y, y - .115), .014);
  let d = boite(x - .034, y + .040 + .09 * Math.max(0, x - .06), z, .136, .042, .052, .036); d = smin(d, tige, .035); d -= .003 * Math.exp(-(((x - .15) / .03) ** 2)); LAB = 'botte'; const g = -.02 - y + .55 * (x - .02), lan = x > .02 && y > -.045 && a < .026;
  if (x > .095 || x < -.055 && y < .06) LAB = 'accent2'; if (lan) { LAB = 'langue'; d -= .003; const t = y * 1.0 - x * .55, m = Math.min(Math.abs((((t + a * .55) / .026) % 1 + 1) % 1 - .5), Math.abs((((t - a * .55) / .026) % 1 + 1) % 1 - .5)); if (m < .16) { LAB = 'lacet'; d -= .0032 * (1 - m / .16); } } else d += .0016 * Math.exp(-(((a - .034) / .002) ** 2)) * (x > 0 ? 1 : 0);
  const s = boite(x - .034, y + .078, z, .145, .013, .055, .008); if (s < d) LAB = y < -.082 ? 'semelle' : 'gomme'; return Math.min(d, s) + .0012 * noise(x * 90, y * 90 + z * 70);
};
const lanieres = (x, y, z) => { const b = botteSnow(x, y, z); let d = 1; for (const [t, w] of [[(y + .004) * .80 - (x - .035) * .60, .019], [(y + .045) * .55 - (x - .112) * .83, .014]]) d = Math.min(d, smax(Math.abs(b - .0065) - .0045, Math.max(Math.abs(t) - w, .005 - x, -.078 - y), .003)); LAB = Math.abs(((x * 60) % 1 + 1) % 1 - .5) < .1 ? 'coqueB' : 'laniere'; const k = boite(x - .058, y - .006, Math.abs(z) - .062, .014, .012, .010, .003); if (k < d) LAB = 'metal'; return Math.min(d, k); };

const LISSE = [[0, 0, 0]]; for (const a of [-.65, .65]) for (const b of [-.65, .65]) for (const c of [-.65, .65]) LISSE.push([a, b, c]); // moyenne autour du point : bords nets, sans dents
const FORMES = {}, SCULPT = {}; // forme et matières, partagées par tous
function sculpte(nom, h) {
  const D = { visage: [visage, [-.12, -.13, -.10], [.15, .26, .10]], cou0: [tourDeCou(false), [-.13, -.13, -.12], [.15, .06, .12]], cou1: [tourDeCou(true), [-.13, -.13, -.12], [.15, .11, .12]], chev0: [cheveux(false), [-.15, -.05, -.12], [.03, .12, .12]], chev1: [cheveux(true), [-.21, -.23, -.12], [.03, .12, .12]], casque: [casque, [-.19, -.04, -.155], [.17, .30, .155]], cadre: [cadre, [-.01, .045, -.15], [.16, .185, .15]], ecran: [ecranM, [-.01, .05, -.15], [.16, .185, .15]],
    gantL0: [gant(-1, false), [-.09, -.10, -.09], [.09, .19, .09]], gantR0: [gant(1, false), [-.09, -.10, -.09], [.09, .19, .09]], gantL1: [gant(-1, true), [-.09, -.10, -.09], [.09, .14, .09]], gantR1: [gant(1, true), [-.09, -.10, -.09], [.09, .14, .09]], ski: [botteSki, [-.14, -.10, -.09], [.21, .20, .09]], snow: [botteSnow, [-.14, -.10, -.09], [.21, .21, .09]], sangles: [lanieres, [-.05, -.10, -.10], [.19, .08, .10]] }[nom] || FORMES[nom];
  const k = nom + h; if (SCULPT[k]) return SCULPT[k]; const L = [], m = maille(D[0], D[1], D[2], h, (x, y, z) => { const q = {}; for (const [a, b, c] of LISSE) { D[0](x + a * h, y + b * h, z + c * h); q[LAB] = (q[LAB] || 0) + 1 / LISSE.length; } L.push(q); }, 1.5); return SCULPT[k] = { ...m, L };
}
/* Couleur, rugosité, métal de chaque matière */
function matieres(t) {
  const c = v => { const q = new THREE.Color(v); return [q.r, q.g, q.b]; }, P = t.peau, m = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), n = [.028, .030, .034];
  return { peau: [P, .5], joue: [m(P, [.70, .20, .15], .26), .48], nez: [m(P, [.75, .20, .14], .30), .42], levre: [m(P, [.50, .10, .10], .35), .6], barbe: [m(P, t.cheveu.map(v => v * .7), t.barbe), .6], cheveu: [t.cheveu, .52], buff: [t.buff, .92], cas: [c(t.cas), .20], bas: [m(c(t.cas), n, .82), .5], fente: [[.008, .008, .010], .9], mousse: [[.022, .023, .026], .95], sangle: [n, .85], raie: [t.jacket, .7], cadre: [[.018, .019, .022], .38],
    gant: [t.gant, .78], cuir: [[.10, .075, .055], .62], coque: [m(t.gant, [.10, .10, .11], .7), .42], manchon: [m(t.gant, [.02, .02, .025], .35), .85], 'liseré': [t.jacket, .8], coqueB: [t.botte, .24], accent: [t.jacket, .32], metal: [[.62, .64, .67], .30, .9], semelle: [[.05, .05, .055], .85], botte: [m(t.botte, n, .55), .72], accent2: [m(t.botte, n, .80), .55], langue: [n, .9], lacet: [[.62, .60, .55], .8], gomme: [[.50, .49, .46], .8], laniere: [m(t.jacket, n, .35), .55] };
}
function piece(nom, h, M) { const c = sculpte(nom, h), g = c.g.clone(); g.setAttribute('color', new THREE.Float32BufferAttribute(c.L.flatMap((q, i) => { const o = [0, 0, 0]; for (const k in q) M[k][0].forEach((v, j) => o[j] += v * q[k] * c.AO[i]); return o; }), 3)); g.setAttribute('mati', new THREE.Float32BufferAttribute(c.L.flatMap(q => { let r = 0, m = 0; for (const k in q) { r += M[k][1] * q[k]; m += (M[k][2] || 0) * q[k]; } return [r, m]; }), 2)); return g; }
function matPiece(neige, qte) { // une seule matière, dont le brillant change d'une zone à l'autre
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: .8 });
  m.onBeforeCompile = sh => {
    sh.uniforms.grain = GRAIN; sh.uniforms.uN = neige; sh.uniforms.uQ = { value: qte }; sh.vertexShader = 'attribute vec2 mati;varying vec2 vM;varying vec3 vB;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=mati;vB=position;');
    sh.fragmentShader = 'varying vec2 vM;varying vec3 vB;uniform sampler2D grain;uniform float uN,uQ;\n' + sh.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      roughnessFactor=vM.x;metalnessFactor=vM.y;float ng=texture2D(grain,vB.xz*3.+vB.y*1.7).a*.6+texture2D(grain,vB.xy*9.).a*.4;roughnessFactor=clamp(roughnessFactor*(.82+.36*ng),.05,1.);
      float gq=uQ*smoothstep(.02,-.09,vB.y)+uN*.7*step(.001,uQ),gn=smoothstep(1.-gq*.6,1.18-gq*.6,ng+.18);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.90,.95),gn);roughnessFactor=mix(roughnessFactor,.95,gn);metalnessFactor*=1.-gn;`);
  };
  return m;
}
function matEcran(teinte) { // le masque reflète le décor : ciel, crêtes, forêt, neige et soleil
  const m = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: .12, metalness: 0, envMapIntensity: .25 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { cV: { value: new THREE.Color(teinte) }, sD: CIEL.sunDir, sC: CIEL.sunC, cH: CIEL.haze, cZ: CIEL.zen });
    sh.fragmentShader = 'uniform vec3 cV,sD,sC,cH,cZ;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `
      vec3 nV=normalize(vNormal),eV=normalize(vViewPosition),rV=reflect(-eV,nV);vec3 R=normalize((vec4(rV,0.)*viewMatrix).xyz);float an=atan(R.x,-R.z),fr=pow(1.-max(dot(nV,eV),0.),3.);
      float cr=.10+.085*sin(an*3.1+.6)+.05*sin(an*7.3+2.)+.022*sin(an*17.)+.010*sin(an*41.),fo=.012+.022*abs(sin(an*31.))+.016*abs(sin(an*73.+1.));
      vec3 ci=mix(cH*1.05,cZ,smoothstep(.0,.65,R.y)),mo=mix(cH,vec3(.62,.70,.82)*(.45+.4*sC/max(max(sC.r,sC.g),sC.b)),.62)*(.72+.35*sin(an*23.+R.y*60.)*.5);
      vec3 ne=mix(vec3(.82,.88,.96),vec3(.20,.27,.40),smoothstep(-.05,-.75,R.y))*(.86+.14*sin(R.x/(abs(R.y)+.06)*9.))*(.55+.45*sC/max(max(sC.r,sC.g),sC.b));
      vec3 co=mix(mo,ci,smoothstep(cr-.012,cr+.012,R.y));co=mix(vec3(.03,.045,.05),co,smoothstep(fo-.006,fo+.006,R.y));co=mix(ne,co,smoothstep(-.012,.004,R.y));
      float te=clamp(vNormal.y*.5+.5,0.,1.);vec3 ir=mix(cV*.42+cV*cV*.35,cV*.75+cV.gbr*.45,smoothstep(.30,1.05,fr*2.2+te*.55)); // traitement miroir, dont la teinte vire avec l'angle
      totalEmissiveRadiance+=co*mix(ir*1.05+.03,vec3(1.),clamp(fr,0.,1.))*(.55+.45*fr);
      float so=max(dot(R,normalize(sD)),0.);totalEmissiveRadiance+=sC*(pow(so,1400.)*14.+pow(so,90.)*.30);`);
  };
  return m;
}
