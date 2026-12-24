'use strict';
// Décor : bruit, textures générées, relief, végétation, ciel, eau, constructions.

const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

function makeNoise(seed) {
  const r = rng(seed), P = new Uint8Array(512), V = new Float32Array(256);
  for (let i = 0; i < 256; i++) { P[i] = i; V[i] = r() * 2 - 1; }
  for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0, t = P[i]; P[i] = P[j]; P[j] = t; }
  for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  // bruit de valeurs, périodique si « per » est fourni
  const n = (x, y, per = 256) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const m = k => ((k % per) + per) % per & 255;
    const a = m(xi), b = m(xi + 1), c = m(yi), d = m(yi + 1);
    return lerp(lerp(V[P[P[a] + c]], V[P[P[b] + c]], u), lerp(V[P[P[a] + d]], V[P[P[b] + d]], u), v);
  };
  const fbm = (x, y, o = 4, per) => { let s = 0, a = .5, k = 1; for (let i = 0; i < o; i++) { s += a * n(x * k, y * k, per ? per * k : 256); a *= .5; k *= 2; } return s; };
  return { n, fbm };
}

// ---------- Accumulateur de géométrie ----------
class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.m = new THREE.Matrix4(); }
  get count() { return this.p.length / 3; }
  v(p, n, u, v, c) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(c.r, c.g, c.b); }
  // tube organique : anneaux [y, z, rx, ry] dans le plan de symétrie, x fixe
  loft(rings, { x = 0, top = '#888', bot = top, seg = 14, sub = 4, uv = 3 } = {}) {
    top = new THREE.Color(top); bot = new THREE.Color(bot);
    const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    const R = [], L = rings.length;
    for (let i = 0; i < L - 1; i++) for (let s = 0; s < sub; s++) {
      const q = [rings[Math.max(0, i - 1)], rings[i], rings[i + 1], rings[Math.min(L - 1, i + 2)]];
      R.push([0, 1, 2, 3].map(k => { const w = cr(q[0][k], q[1][k], q[2][k], q[3][k], s / sub); return k > 1 ? Math.max(.002, w) : w; }));
    }
    R.push(rings[L - 1]);
    const first = R[0], last = R[R.length - 1];
    R.unshift([first[0], first[1], .001, .001]); R.push([last[0], last[1], .001, .001]);
    const base = this.count, c = new THREE.Color(); let len = 0;
    for (let i = 0; i < R.length; i++) {
      const a = R[i < 2 ? 0 : i >= R.length - 2 ? i - 2 : i - 1], b = R[i < 2 ? i + 2 : Math.min(R.length - 1, i + 1)], r = R[i];
      let ty = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(ty, tz) || 1; ty /= tl; tz /= tl;
      if (i) len += Math.hypot(r[0] - R[i - 1][0], r[1] - R[i - 1][1]);
      const uy = tz, uz = -ty, cap = i === 0 ? -1 : i === R.length - 1 ? 1 : 0;
      for (let j = 0; j <= seg; j++) {
        const th = j / seg * TAU, cs = Math.cos(th), sn = Math.sin(th);
        const pos = V3(x + cs * r[2], r[0] + uy * sn * r[3], r[1] + uz * sn * r[3]);
        const nn = cap ? V3(0, ty * cap, tz * cap) : V3(cs / r[2], uy * sn / r[3], uz * sn / r[3]).normalize();
        c.copy(bot).lerp(top, smooth(-.75, .1, nn.y * .7 + sn * .3 * uy));
        this.v(pos.applyMatrix4(this.m), nn.transformDirection(this.m), j / seg * uv, len * uv, c);
      }
    }
    for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < seg; j++) {
      const a = base + i * (seg + 1) + j, b = a + seg + 1;
      this.i.push(a, a + 1, b, b, a + 1, b + 1);
    }
    this.fix(base); return this;
  }
  // oriente les faces ajoutées depuis « base » selon leurs normales
  fix(base) {
    const p = this.p, n = this.n, I = this.i, A = V3(), B = V3(), C = V3(), N = V3();
    let k = I.length; while (k >= 3 && I[k - 1] >= base) k -= 3;
    for (; k < I.length; k += 3) {
      const [a, b, c] = [I[k], I[k + 1], I[k + 2]];
      A.fromArray(p, a * 3); B.fromArray(p, b * 3).sub(A); C.fromArray(p, c * 3).sub(A); B.cross(C);
      N.set(n[a * 3] + n[b * 3] + n[c * 3], n[a * 3 + 1] + n[b * 3 + 1] + n[c * 3 + 1], n[a * 3 + 2] + n[b * 3 + 2] + n[c * 3 + 2]);
      if (B.dot(N) < 0) { I[k + 1] = c; I[k + 2] = b; }
    }
  }
  // géométrie three.js quelconque, colorée
  add(g, m, col, uvs = 1) {
    const base = this.count, M = this.m.clone(); if (m) M.multiply(m);
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, c = new THREE.Color(col);
    const nm = new THREE.Matrix3().getNormalMatrix(M);
    for (let i = 0; i < P.count; i++) this.v(V3().fromBufferAttribute(P, i).applyMatrix4(M), V3().fromBufferAttribute(N, i).applyMatrix3(nm).normalize(), U ? U.getX(i) * uvs : 0, U ? U.getY(i) * uvs : 0, c);
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(base + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(base + i);
    g.dispose(); return this;
  }
  box(x, y, z, w, h, d, col = '#fff', rx = 0, ry = 0, rz = 0, uvm = .5) {
    const g = new THREE.BoxGeometry(w, h, d), U = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) U.setXY(f * 4 + i, U.getX(f * 4 + i) * dims[f][0] * uvm, U.getY(f * 4 + i) * dims[f][1] * uvm);
    return this.add(g, trs(x, y, z, rx, ry, rz), col);
  }
  cyl(x, y, z, r0, r1, h, col = '#fff', rx = 0, ry = 0, rz = 0, seg = 12) { return this.add(new THREE.CylinderGeometry(r1, r0, h, seg), trs(x, y, z, rx, ry, rz), col, 1); }
  // tube droit entre deux points
  rod(a, b, r0, r1, col, seg = 6) {
    const d = b.clone().sub(a), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize());
    return this.add(new THREE.CylinderGeometry(r1, r0, l, seg), new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), q, V3(1, 1, 1)), col);
  }
  // carte texturée : origine, axe long, axe large, normale imposée
  card(o, a, b, n, col) {
    const base = this.count, c = new THREE.Color(col);
    for (const [s, t] of [[-.5, 0], [.5, 0], [-.5, 1], [.5, 1]]) this.v(o.clone().addScaledVector(a, t).addScaledVector(b, s), n, s + .5, t, c);
    this.i.push(base, base + 1, base + 2, base + 2, base + 1, base + 3); return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
    f('position', this.p, 3); f('normal', this.n, 3); f('uv', this.u, 2); f('color', this.c, 3); g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}
function trs(x, y, z, rx = 0, ry = 0, rz = 0, s = 1) { return new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V3(s, s, s)); }

// ---------- Textures ----------
const TEX = {};
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
// feuillage : les pixels transparents gardent la teinte moyenne (pas de liseré noir)
function leafTex(w, h, base, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const d = x.getImageData(0, 0, w, h), o = new Uint8Array(w * h * 4), b = new THREE.Color(base).getRGB({}, THREE.SRGBColorSpace);
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
    const s = (y * w + i) * 4, t = ((h - 1 - y) * w + i) * 4, a = d.data[s + 3];
    o[t] = a > 90 ? d.data[s] : b.r * 255; o[t + 1] = a > 90 ? d.data[s + 1] : b.g * 255; o[t + 2] = a > 90 ? d.data[s + 2] : b.b * 255; o[t + 3] = a;
  }
  const t = new THREE.DataTexture(o, w, h); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function initTextures() {
  const S = 512, N = makeNoise(7), M = makeNoise(99), d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, k = (y * S + x) * 4;
    d[k] = clamp(128 + 230 * N.fbm(u * 64, v * 64, 3, 64), 0, 255);
    d[k + 1] = clamp(128 + 230 * M.fbm(u * 16, v * 16, 4, 16), 0, 255);
    d[k + 2] = clamp(128 + 230 * N.fbm(u * 4 + 9, v * 4, 5, 4), 0, 255);
    d[k + 3] = clamp(255 * (1 - 2.6 * Math.abs(M.fbm(u * 8, v * 8, 5, 8))), 0, 255);
  }
  const t = TEX.noise = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true;
  const r = rng(5);
  TEX.fur = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#cfcfcf'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const x = r() * w, y = r() * h, g = 150 + r() * 105 | 0; c.strokeStyle = `rgba(${g},${g},${g},.45)`; c.beginPath(); c.moveTo(x, y); c.lineTo(x + r() * 4 - 2, y + 5 + r() * 8); c.stroke(); }
  });
  TEX.camo = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#c4c4bc'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 130; i++) { const g = [90, 140, 215][i % 3]; c.fillStyle = `rgba(${g},${g},${g - 14},.75)`; c.beginPath(); const x = r() * w, y = r() * h; for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, q = 7 + r() * 17; c.lineTo(x + Math.cos(a) * q * 1.5, y + Math.sin(a) * q); } c.fill(); }
    for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(0,0,0,${r() * .12})`; c.fillRect(r() * w, r() * h, 2, 1); }
  });
  TEX.wood = canvasTex(256, 256, (c, w, h) => {
    for (let p = 0; p < 8; p++) {
      const g = 165 + r() * 60 | 0; c.fillStyle = `rgb(${g},${g - 6},${g - 14})`; c.fillRect(0, p * 32, w, 32);
      for (let i = 0; i < 60; i++) { c.strokeStyle = `rgba(40,25,10,${r() * .22})`; const y = p * 32 + r() * 32; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(80, y + r() * 6 - 3, 160, y + r() * 6 - 3, w, y); c.stroke(); }
      c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(0, p * 32, w, 2);
    }
  });
  TEX.concrete = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#c9c7c1'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const g = r() * 255 | 0; c.fillStyle = `rgba(${g},${g},${g},.09)`; c.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 4); }
    for (let i = 0; i < 26; i++) { const x = r() * w; const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(50,45,35,.2)'); g.addColorStop(1, 'rgba(50,45,35,0)'); c.fillStyle = g; c.fillRect(x, 0, 3 + r() * 9, h * r()); }
  });
  TEX.bark = canvasTex(128, 256, (c, w, h) => {
    c.fillStyle = '#9a9088'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1300; i++) { const g = r() * 170 | 0; c.strokeStyle = `rgba(${g},${g * .92},${g * .85},.4)`; c.lineWidth = 1 + r() * 3; const x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + r() * 6 - 3, y + 10 + r() * 30); c.stroke(); }
  });
  TEX.needle = leafTex(256, 256, '#4d6640', (c, w, h) => {
    const twig = (x, y, a, l, n) => {
      const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; c.strokeStyle = '#4a3a28'; c.lineWidth = n ? 4 : 2; c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
      for (let i = 0; i < l * 1.5; i++) { const t = i / l / 1.5, px = lerp(x, ex, t), py = lerp(y, ey, t), g = 78 + r() * 62; for (const s of [-1, 1]) { const b = a + s * (.5 + r() * .7); c.strokeStyle = `rgb(${g * .74 | 0},${g | 0},${g * .55 | 0})`; c.lineWidth = 2; c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(b) * (11 + r() * 7), py + Math.sin(b) * (11 + r() * 7)); c.stroke(); } }
      if (n) for (let i = 1; i < 9; i++) for (const s of [-1, 1]) { const t = i / 9; twig(lerp(x, ex, t), lerp(y, ey, t), a + s * .85, (1 - t * .8) * l * .42, 0); }
    };
    twig(w / 2, h - 2, -Math.PI / 2, h * .88, 1);
  });
  TEX.leaf = leafTex(256, 256, '#9a9a90', (c, w, h) => {
    for (let i = 0; i < 430; i++) {
      const a = r() * TAU, q = Math.sqrt(r()) * 104, x = w / 2 + Math.cos(a) * q, y = h / 2 + Math.sin(a) * q, g = 130 + r() * 115 | 0;
      c.save(); c.translate(x, y); c.rotate(r() * TAU); c.fillStyle = `rgb(${g},${g * .98 | 0},${g * .86 | 0})`; c.beginPath(); c.moveTo(0, -11); c.bezierCurveTo(9, -5, 7, 7, 0, 11); c.bezierCurveTo(-7, 7, -9, -5, 0, -11); c.fill(); c.strokeStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.moveTo(0, -10); c.lineTo(0, 11); c.stroke(); c.restore();
    }
  });
  TEX.grass = leafTex(256, 128, '#a8a890', (c, w, h) => {
    for (let i = 0; i < 95; i++) {
      const x = 14 + r() * (w - 28), l = h * (.3 + r() * .65) * (1 - .62 * Math.pow(Math.abs(x / w * 2 - 1), 1.6)), b = (r() - .5) * 46, g = 130 + r() * 120 | 0, gr = c.createLinearGradient(0, h, 0, h - l);
      gr.addColorStop(0, `rgb(${g * .5 | 0},${g * .5 | 0},${g * .42 | 0})`); gr.addColorStop(1, `rgb(${g},${g},${g * .8 | 0})`); c.fillStyle = gr;
      c.beginPath(); c.moveTo(x - 2.6, h); c.quadraticCurveTo(x - 1, h - l * .6, x + b, h - l); c.quadraticCurveTo(x + 3, h - l * .55, x + 2.6, h); c.fill();
    }
  });
  TEX.puff = canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.5, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
}

// ---------- Ambiances ----------
const BIOMES = {
  automne: { fall: 1, gA: '#5b5c2e', gB: '#8a7d4c', litter: '#6a4c30', rock: '#7f7a70', dirt: '#6f5a41', snow: 0, blade: ['#6f7236', '#a89663'], leaves: ['#a8641f', '#b98a35', '#8a4a22', '#7f8038', '#96702c', '#6d7434'], needle: '#c3d3aa', zenith: '#4d7fb5', horizon: '#d6cdbf', sun: '#ffd9a0', sunI: 4, el: 21, az: 252, hemi: 2.3, ground: '#6b5a3c', fog: .00062, cloud: .5, mixP: .42 },
  alpin: { gA: '#3f5323', gB: '#6f783f', litter: '#4d4027', rock: '#8a877f', dirt: '#77674e', snow: .12, blade: ['#4c6428', '#8a8f4e'], leaves: ['#64803a', '#7c9147', '#55702f'], needle: '#cfe0b8', zenith: '#3f7bc0', horizon: '#cbdbe4', sun: '#fff0d6', sunI: 4, el: 48, az: 58, hemi: 2.1, ground: '#5c5f3e', fog: .00042, cloud: .42, mixP: .8 },
  hiver: { gA: '#75705a', gB: '#958d72', litter: '#4c4033', rock: '#7b7a79', dirt: '#8a8075', snow: 1, blade: ['#8d8160', '#b7ab86'], leaves: ['#7d5f43', '#8a6f52'], needle: '#d9e8dc', zenith: '#7f9fc0', horizon: '#c3ced8', sun: '#ffe6c8', sunI: 2.7, el: 22, az: 305, hemi: 1.7, ground: '#b9c2cc', fog: .00085, cloud: .62, mixP: .93 },
  crepuscule: { fall: 1, gA: '#4f5a30', gB: '#7c7442', litter: '#523b26', rock: '#77716b', dirt: '#6d5a46', snow: .06, blade: ['#5d6733', '#93875a'], leaves: ['#96622c', '#a98238', '#6f7736', '#7a4a26'], needle: '#c6d6b4', zenith: '#3e5788', horizon: '#e8b08a', sun: '#ffbd86', sunI: 4.6, el: 11, az: 302, hemi: 2.7, ground: '#5d4c42', fog: .0006, cloud: .58, mixP: .65 },
  // arbres : densité des bois ; loin : forêt des collines hors carte ; herbe : couvert herbeux ; brousse : buissons hors forêt ; sol : texture du terrain nu
  aride: { sol: 'sable', arbres: .07, loin: .03, herbe: .3, brousse: 1, rochers: 1.7, gA: '#a98357', gB: '#b9824f', litter: '#8f6a45', rock: '#b0764c', dirt: '#b48a5c', caillou: '#c98f63', snow: 0, blade: ['#8f8350', '#c9b27c'], leaves: ['#7d7c48', '#94894f', '#6d7040'], needle: '#c6c890', zenith: '#3f78b8', horizon: '#e0c9a6', sun: '#ffeccb', sunI: 4.7, el: 44, az: 118, hemi: 2, ground: '#9a7350', fog: .00034, cloud: .1, mixP: .9 },
  lande: { arbres: .09, loin: .05, brousse: 1, rochers: 1.4, gA: '#4d4a2a', gB: '#6d5b41', litter: '#4a3a28', rock: '#74746f', dirt: '#54483a', caillou: '#a3a5a0', snow: 0, blade: ['#6a6632', '#97805a'], leaves: ['#7a5370', '#6a4a5e', '#86616f', '#565c34'], needle: '#b7c4a4', zenith: '#78838f', horizon: '#aeb4b6', sun: '#e6e8ea', sunI: 3.1, el: 38, az: 40, hemi: 3.7, ground: '#6a6650', fog: .00095, cloud: .9, mixP: .95 },
  aube: { gA: '#445a2b', gB: '#6d7a40', litter: '#54412b', rock: '#85807a', dirt: '#6d5b45', snow: 0, blade: ['#577032', '#9aa05c'], leaves: ['#6f8a3c', '#88993f', '#5c7634'], needle: '#cbdcb2', zenith: '#6a93bf', horizon: '#f0cfa6', sun: '#ffd09a', sunI: 3.7, el: 13, az: 76, hemi: 2.4, ground: '#5f5c40', fog: .00145, cloud: .4, mixP: .7 },
  nuit: { gA: '#6b6a64', gB: '#85827a', litter: '#3f3a36', rock: '#6d7076', dirt: '#77746f', snow: 1, blade: ['#a7a38f', '#c9c4ae'], leaves: ['#6a5a4c', '#75685a'], needle: '#cfdce4', zenith: '#33476b', horizon: '#5c7090', sun: '#b9ccff', sunI: 2.3, el: 30, az: 72, hemi: 1.9, ground: '#7484a0', fog: .00055, cloud: .1, mixP: .93, nuit: 1 },
};

const U = { t: { value: 0 }, wind: { value: new THREE.Vector2(1, 0) } };
const MAP = 1600, HALF = MAP / 2;
const GN = 320, CELL = MAP / GN;
const coarse = matchMedia('(pointer:coarse)').matches;

class World {
  constructor(cfg) {
    this.cfg = cfg; const B = this.B = BIOMES[cfg.biome]; this.group = new THREE.Group(); this.r = rng(cfg.seed);
    this.N = makeNoise(cfg.seed); this.trunks = new Map(); this.boxes = []; this.waterY = -1e4;
    this.buildHeights(); this.buildTerrain(B); this.buildSky(B); this.buildLight(B); this.buildFlora(B); this.buildGrass(B);
    if (this.lake) this.buildWater();
    if (cfg.camp && cfg.camp.build) this.buildCamp(cfg.camp);
  }
  raw(x, z) {
    const N = this.N, d = Math.hypot(x, z);
    let h = 95 * (this.cfg.relief ?? 1) * N.fbm(x / 430 + 3, z / 430, 3) + 16 * N.fbm(x / 95, z / 95 + 5, 3) + 1.5 * N.n(x / 19, z / 19);
    const m = smooth(700, 3000, d); if (m > 0) { const wx = x + 260 * N.fbm(x / 700 + 9, z / 700, 3), wz = z + 260 * N.fbm(x / 700, z / 700 + 31, 3); let rd = 0, a = .55, k = 1, w = 1; for (let i = 0; i < 6; i++) { const v = N.n(wx / 1350 * k + 40, wz / 1350 * k + 11); let q = 1.08 - Math.sqrt(v * v + (i ? .0016 : .012)) * 1.9; q = Math.max(0, q); q *= q * w; w = clamp(q * 1.7, 0, 1); rd += q * a; a *= .48; k *= 2.07; } h += m * (60 + 640 * rd) * (this.cfg.monts ?? 1); }
    // plateaux étagés : paliers séparés par des falaises
    const s = this.cfg.paliers; if (s) { const t = h / s, f = Math.floor(t); h = lerp(h, (f + smooth(.42, .72, t - f)) * s, .88); }
    return h;
  }
  shaped(x, z) {
    let h = this.raw(x, z); const c = this.cfg.camp, p = this.cfg.perch, L = this.lake;
    if (c) {
      h = lerp(h, this.campH, smooth(c.r * 1.9, c.r * .95, Math.hypot(x - c.x, z - c.z)));
      const dx = c.x - p.x, dz = c.z - p.z, D = Math.hypot(dx, dz), ux = dx / D, uz = dz / D, t = (x - p.x) * ux + (z - p.z) * uz, lat = Math.abs((x - p.x) * uz - (z - p.z) * ux);
      h = lerp(h, this.perchH, smooth(70, 9, Math.hypot(x - p.x, z - p.z)));
      if (t > 1 && t < D) { const f = t / D, cap = lerp(this.perchH, this.campH, f) - Math.min(6, t * .16) * smooth(1, .82, f), hw = 9 + f * (c.r + 14); h = lerp(h, c.fill ? cap : Math.min(h, cap), smooth(hw * 1.8, hw, lat)); }
    }
    if (L) h = lerp(h, L.h - 7, smooth(L.r * 1.55, L.r * .55, Math.hypot(x - L.x, z - L.z) + 26 * this.N.n(x / 40, z / 40)));
    return h;
  }
  buildHeights() {
    const c = this.cfg.camp; if (c) { this.campH = this.raw(c.x, c.z) * .3; this.perchH = this.campH + this.cfg.perch.rise; }
    if (this.cfg.lake) { const l = this.lake = { ...this.cfg.lake }; let m = 1e9; for (let i = 0; i < 48; i++) for (const k of [.6, 1, 1.4, 1.75]) m = Math.min(m, this.raw(l.x + Math.cos(i / 48 * TAU) * l.r * k, l.z + Math.sin(i / 48 * TAU) * l.r * k)); l.h = m; this.waterY = m - 1.2; }
    const H = this.H = new Float32Array((GN + 1) ** 2); for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) H[j * (GN + 1) + i] = this.shaped(i * CELL - HALF, j * CELL - HALF);
  }
  height(x, z) {
    const fx = clamp((x + HALF) / CELL, 0, GN - .001), fz = clamp((z + HALF) / CELL, 0, GN - .001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, W = GN + 1, H = this.H;
    const a = H[j * W + i], b = H[j * W + i + 1], c = H[(j + 1) * W + i], d = H[(j + 1) * W + i + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  slope(x, z) { return Math.hypot(this.height(x + 3, z) - this.height(x - 3, z), this.height(x, z + 3) - this.height(x, z - 3)) / 6; }
  // densité de forêt 0..1
  forest(x, z) {
    const N = this.N, c = this.cfg.camp, p = this.cfg.perch; let f = smooth(-.12, .16, N.fbm(x / 210 + 60, z / 210 + 31, 3) + (this.cfg.wood || 0));
    if (c) {
      f *= smooth(c.r * 1.05, c.r * 1.6, Math.hypot(x - c.x, z - c.z)); f *= smooth(9, 26, Math.hypot(x - p.x, z - p.z));
      const dx = c.x - p.x, dz = c.z - p.z, D = Math.hypot(dx, dz), t = ((x - p.x) * dx + (z - p.z) * dz) / D, lat = Math.abs((x - p.x) * dz - (z - p.z) * dx) / D;
      if (t > -4 && t < D) { const hw = 7 + t / D * (c.r + 4); f *= smooth(hw, hw * 1.35, lat); }
    } else f *= smooth(14, 55, Math.hypot(x - p.x, z - p.z));
    if (this.height(x, z) < this.waterY + 1.2) f = 0;
    return f * smooth(.95, .6, this.slope(x, z)) * (this.B.arbres ?? 1);
  }
  buildTerrain(B) {
    const W = GN + 1, pos = new Float32Array(W * W * 3), nor = new Float32Array(W * W * 3), f = new Float32Array(W * W), H = this.H, idx = [], v = V3();
    const tex = new Float32Array(W * W * 4);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, x = i * CELL - HALF, z = j * CELL - HALF; pos.set([x, H[k], z], k * 3);
      v.set(H[j * W + Math.max(0, i - 1)] - H[j * W + Math.min(GN, i + 1)], 2 * CELL, H[Math.max(0, j - 1) * W + i] - H[Math.min(GN, j + 1) * W + i]).normalize(); nor.set([v.x, v.y, v.z], k * 3);
      f[k] = this.forest(x, z);
      const c = this.cfg.camp, bare = c && !c.fill ? smooth(c.r * 1.15, c.r * .8, Math.hypot(x - c.x, z - c.z)) : 0;
      let g = (1 - f[k] * .75) * smooth(.84, .92, v.y) * (1 - bare * .93) * smooth(this.waterY + .3, this.waterY + 2, H[k]); if (B.snow === 1) g *= .4; g *= B.herbe ?? 1;
      tex.set([H[k], g, 0, 1], k * 4);
      if (i < GN && j < GN) idx.push(k, k + W, k + 1, k + 1, k + W, k + W + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aF', new THREE.BufferAttribute(f, 1)); g.setIndex(idx);
    const t = this.hTex = new THREE.DataTexture(tex, W, W, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true;
    const mat = this.groundMat(B), m = new THREE.Mesh(g, mat); m.receiveShadow = true; this.group.add(m);
    // montagnes lointaines : grille resserrée au centre
    const F = coarse ? 170 : 260, G = F + 1, P2 = [], f2 = [], I2 = [], co = i => { const s = i / F * 2 - 1; return Math.sign(s) * (Math.abs(s) * 900 + Math.abs(s) ** 3 * 5600); };
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = co(i), z = co(j), e = Math.max(Math.abs(x), Math.abs(z)); P2.push(x, this.raw(x, z) - (e < HALF - 6 ? 60 : e < HALF + 30 ? 1.5 : 0), z); f2.push(smooth(-.2, .1, this.N.fbm(x / 210 + 60, z / 210 + 31, 3)) * .8 * (B.loin ?? 1)); if (i < F && j < F) { const k = j * G + i; if (Math.max(Math.abs(co(i)), Math.abs(co(i + 1))) < HALF - 60 && Math.max(Math.abs(co(j)), Math.abs(co(j + 1))) < HALF - 60) continue; I2.push(k, k + G, k + 1, k + 1, k + G, k + G + 1); } }
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); g2.setAttribute('aF', new THREE.Float32BufferAttribute(f2, 1)); g2.setIndex(I2); g2.computeVertexNormals(); this.group.add(new THREE.Mesh(g2, mat));
  }
  buildSky(B) {
    const e = B.el * Math.PI / 180, a = B.az * Math.PI / 180; this.sunDir = V3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a));
    // panorama photographié, tourné pour que son soleil tombe sur celui de la scène
    const P = this.photo = ASSETS.ciels[this.cfg.biome], hz = this.hz = new THREE.Color(...P.hz).lerp(new THREE.Color(B.horizon), .25);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uS: { value: this.sunDir }, uC: { value: new THREE.Color(B.sun) }, uH: { value: hz }, uA: { value: new THREE.Vector2(P.u, a) }, tS: { value: TEX['ciel_' + this.cfg.biome] } },
      vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `uniform vec3 uS,uC,uH;uniform vec2 uA;uniform sampler2D tS;varying vec3 vD;
        void main(){vec3 d=normalize(vD);float s=max(dot(d,uS),0.); float el=asin(clamp(d.y,0.,1.))/1.5707963;
          vec3 c=texture2D(tS,vec2(uA.x-(atan(d.x,d.z)-uA.y)/6.2831853,clamp(el,.004,.998))).rgb; float l=dot(c,vec3(.333)); c*=1.+1.6*l*l*l*l;
          c=mix(uH,c,smoothstep(-.01,.11,d.y)); c+=uC*(.12*pow(s,12.)+.35*pow(s,90.)+7.*smoothstep(.99982,.99995,s)); gl_FragColor=vec4(c,1.); }` });
    const m = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), this.skyMat); m.frustumCulled = false; m.renderOrder = -10; this.group.add(m); this.sky = m;
    this.fog = new THREE.FogExp2(hz, B.fog);
  }
  buildLight(B) {
    const s = this.sun = new THREE.DirectionalLight(B.sun, B.sunI); s.castShadow = true; s.shadow.mapSize.setScalar(coarse ? 2048 : 4096); s.shadow.bias = -.0004; s.shadow.normalBias = .06; s.shadow.radius = 1.6;
    const hl = new THREE.HemisphereLight(new THREE.Color(B.zenith).lerp(new THREE.Color(B.horizon), .55), B.ground, B.hemi); this.group.add(s, s.target, hl); this.lights = [s, hl]; this.shadowAt(V3(), 64);
  }
  addTrunk(x, z, rad, h, crown = 0) { const k = (x >> 3) + ',' + (z >> 3); let l = this.trunks.get(k); if (!l) this.trunks.set(k, l = []); l.push({ x, z, r: rad, y: this.height(x, z) + h, crown }); }
  trunkNear(x, z, d) { const a = x >> 3, b = z >> 3; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const l = this.trunks.get((a + i) + ',' + (b + j)); if (l) for (const t of l) if (Math.hypot(t.x - x, t.z - z) < d + t.r) return t; } return null; }
  buildWater() {
    const L = this.lake, m = this.water = new THREE.MeshStandardMaterial({ color: '#1d3230', roughness: .06, metalness: .35, transparent: true, opacity: .93 });
    m.onBeforeCompile = s => {
      s.uniforms.uT = U.t; s.uniforms.tN = { value: TEX.noise };
      s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = 'uniform float uT;uniform sampler2D tN;varying vec3 vW;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', `
        { vec2 a=vW.xz/9.+uT*vec2(.012,.007),b=vW.zx/23.-uT*vec2(.006,.009); float e=.012; 
          float h=texture2D(tN,a).g+texture2D(tN,b).g,hx=texture2D(tN,a+vec2(e,0.)).g+texture2D(tN,b+vec2(0.,e)).g,hz=texture2D(tN,a+vec2(0.,e)).g+texture2D(tN,b+vec2(e,0.)).g;
          float far=1./(1.+length(cameraPosition-vW)*.012); normal=normalize((viewMatrix*vec4(normalize(vec3((h-hx)*.8*far,1.,(h-hz)*.8*far)),0.)).xyz); }`);
    };
    const me = new THREE.Mesh(new THREE.CircleGeometry(L.r * 1.75, 64), m); me.rotation.x = -Math.PI / 2; me.position.set(L.x, this.waterY, L.z); this.group.add(me);
  }

  // ---------- Constructions ----------
  buildCamp(c) {
    const g = { bois: new Geo(), beton: new Geo(), metal: new Geo(), toile: new Geo() }, W = this;
    const at = (x, z) => V3(c.x + x, W.height(c.x + x, c.z + z), c.z + z);
    const api = {
      solid(x, z, w, h, d, ry, kind, y0 = 0) { const p = at(x, z); W.boxes.push({ x: p.x, y: p.y + y0 + h / 2, z: p.z, hw: w / 2, hh: h / 2, hd: d / 2, c: Math.cos(ry), s: Math.sin(ry), kind }); },
      place(x, z, ry) { const p = at(x, z), m = trs(p.x, p.y, p.z, 0, ry); for (const k in g) g[k].m.copy(m); },
      cabin(x, z, w, d, ry, mat = 'bois', col = '#8a6b4c') {
        api.place(x, z, ry); const h = 2.9, G = g[mat];
        G.box(0, h / 2 - .3, 0, w, h + .6, d, col); g.beton.box(0, -.3, 0, w + .3, 1, d + .3, '#8d8a84');
        const a = .5, L = (w / 2 + .5) / Math.cos(a), rh = Math.sin(a) * L; for (const s of [-1, 1]) g.metal.box(s * (w / 4 + .22), h + rh / 2 - .1, 0, L, .12, d + 1, '#5b5650', 0, 0, -s * a);
        for (const s of [-1, 1]) for (let i = 0; i < 20; i++) { const f = 1 - i / 20; G.box(0, h + i * (rh - .3) / 20 + .1, s * (d / 2 - .08), w * f - .1, (rh - .3) / 20 + .02, .14, col); }
        g.bois.box(0, 1.05, d / 2 + .04, 1.05, 2.1, .1, '#4c3a29'); for (const s of [-1, 1]) { g.metal.box(s * w * .3, 1.6, d / 2 + .02, 1.1, .9, .08, '#1c2429'); g.bois.box(s * w * .3, 1.6, d / 2 + .05, 1.25, .08, .1, '#d6cbb8'); g.bois.box(s * w * .3, 2.08, d / 2 + .05, 1.25, .1, .12, '#d6cbb8'); g.bois.box(s * w * .3, 1.12, d / 2 + .05, 1.3, .1, .16, '#d6cbb8'); }
        g.metal.cyl(w * .28, h + 1.3, -d * .2, .14, .14, 1.8, '#3c3a38'); api.solid(x, z, w, h + rh * .6, d, ry, mat);
      },
      tent(x, z, ry, col = '#7b7a58') {
        api.place(x, z, ry); const a = .92, L = 3.1; for (const s of [-1, 1]) g.toile.box(s * 1.0, 1.18, 0, L, .05, 5.4, col, 0, 0, -s * a);
        for (let i = 0; i < 7; i++) g.toile.box(0, .18 + i * .34, -2.5, 3.7 * (1 - i / 7.2), .36, .05, col); g.bois.cyl(0, 1.2, 2.6, .05, .05, 2.5, '#5a4633'); api.solid(x, z, 2.6, 1.7, 5, ry, 'toile');
      },
      tower(x, z) {
        api.place(x, z, 0); const h = 6.4, w = 1.5; for (const a of [-1, 1]) for (const b of [-1, 1]) { g.bois.box(a * w, h / 2 + .9, b * w, .2, h + 2.6, .2, '#6d543c'); }
        for (const s of [-1, 1]) { g.bois.box(0, h * .3, s * w, 4.2, .1, .1, '#6d543c', 0, 0, .8 * s); g.bois.box(0, h * .7, s * w, 4.2, .1, .1, '#6d543c', 0, 0, -.8 * s); g.bois.box(s * w, h * .5, 0, .1, .1, 4.4, '#6d543c', .9, 0, 0); g.bois.box(0, h + .6, s * (w + .1), 3.3, .8, .08, '#7d6248'); g.bois.box(s * (w + .1), h + .6, 0, .08, .8, 3.3, '#7d6248'); }
        g.bois.box(0, h, 0, 3.4, .16, 3.4, '#7d6248'); g.metal.box(0, h + 2.3, 0, 4, .12, 4, '#55504a', .12, 0, 0); for (let i = 0; i < 16; i++) g.bois.box(-w - .25, i * .4 + .2, 0, .06, .06, .6, '#5a4633'); for (const s of [-1, 1]) g.bois.box(-w - .25, h / 2, s * .3, .08, h, .08, '#5a4633');
        api.solid(x, z, 3.3, .2, 3.3, 0, 'bois', h - .1); return h + .08;
      },
      crates(x, z, ry, n = 3) { api.place(x, z, ry); const p = [[0, 0, 0], [1.15, 0, .1], [.5, 1, 0], [-1.2, 0, .2]]; for (let i = 0; i < n; i++) { const [a, b, d] = p[i], col = ['#8f7a52', '#6f7350', '#9a8460'][i % 3]; g.bois.box(a, b + .5, d, 1, 1, 1, col); for (const s of [-1, 1]) for (const u of [-1, 1]) g.bois.box(a + s * .46, b + .5, d + u * .5, .12, 1.02, .06, '#5e4d36'); } api.solid(x + .1 * Math.cos(ry), z, 3, 1, 1.1, ry, 'bois'); },
      sandbags(x, z, ry, L = 3.4) { api.place(x, z, ry); for (let j = 0; j < 4; j++) for (let i = 0; i < L / .55; i++) g.toile.add(new THREE.SphereGeometry(.32, 8, 6), trs(-L / 2 + .3 + i * .55 + (j % 2) * .27, .15 + j * .24, (i % 2) * .05).scale(V3(1, .52, .75)), ['#9c8b67', '#8d7d5b', '#a5946f'][(i + j) % 3]); api.solid(x, z, L, 1, .5, ry, 'terre'); },
      drums(x, z) { api.place(x, z, 0); for (const [a, b, col] of [[0, 0, '#5a6b48'], [.7, .1, '#7a3b2a'], [.3, .65, '#5a6b48']]) { g.metal.cyl(a, .45, b, .3, .3, .9, col, 0, 0, 0, 16); for (const y of [.02, .3, .6, .88]) g.metal.cyl(a, y, b, .315, .315, .03, col, 0, 0, 0, 16); } api.solid(x + .3, z + .2, 1.3, .9, 1.2, 0, 'metal'); },
      mast(x, z, h = 16) { api.place(x, z, 0); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; g.metal.rod(V3(Math.cos(a) * .7, 0, Math.sin(a) * .7), V3(Math.cos(a) * .15, h, Math.sin(a) * .15), .05, .03, '#a7aaad'); for (let k = 0; k < h; k++) { const w = q => lerp(.7, .15, q / h), b = (i + 1) / 3 * TAU; g.metal.rod(V3(Math.cos(a) * w(k), k, Math.sin(a) * w(k)), V3(Math.cos(b) * w(k + 1), k + 1, Math.sin(b) * w(k + 1)), .02, .02, k % 4 < 2 ? '#b5472f' : '#d8d8d4', 4); } g.metal.rod(V3(0, h * .8, 0), V3(Math.cos(a + .5) * 8, 0, Math.sin(a + .5) * 8), .012, .012, '#777', 3); } g.metal.cyl(0, h + 1.2, 0, .03, .02, 2.6, '#c9ccd0'); g.metal.add(new THREE.SphereGeometry(.9, 18, 8, 0, TAU, 0, .9), trs(0, h * .72, .5, 1.9), '#d5d8d9'); },
      truck(x, z, ry, col = '#5f6647') {
        api.place(x, z, ry); const M = g.metal, T = g.toile; M.box(0, .85, 0, 1.9, .3, 6.2, '#35352f'); M.box(0, 1.55, 2.2, 2.2, 1.1, 1.3, col); M.box(0, 2.3, 1.95, 2.1, .8, 1.1, col); M.box(0, 2.3, 2.52, 1.8, .6, .06, '#1b252b'); for (const s of [-1, 1]) { M.box(s * 1.06, 2.3, 1.95, .04, .55, .75, '#1b252b'); M.cyl(s * .75, 1.3, 2.88, .16, .16, .1, '#efe9d2', Math.PI / 2); }
        M.box(0, 1.25, 3.05, 2.2, .3, .25, '#35352f'); M.box(0, 1.3, -1.1, 2.3, .5, 3.9, col); T.box(0, 2.3, -1.1, 2.25, 1.6, 3.8, '#75745a'); T.box(0, 3.14, -1.1, 1.9, .14, 3.75, '#75745a');
        for (const zz of [2.1, -.6, -2]) for (const s of [-1, 1]) { M.cyl(s * .95, .52, zz, .52, .52, .34, '#1f1e1c', 0, 0, Math.PI / 2, 20); M.cyl(s * 1.13, .52, zz, .24, .24, .04, '#6d6c60', 0, 0, Math.PI / 2, 12); } api.solid(x, z, 2.3, 3.1, 6.2, ry, 'metal');
      },
      fence(pts) { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 3.2); for (const k in g) g[k].m.identity(); let pr = null; for (let j = 0; j <= n; j++) { const p = at(lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)); g.bois.cyl(p.x, p.y + .7, p.z, .07, .06, 1.7, '#6b5844', 0, 0, 0, 6); if (pr) for (const y of [.45, .85, 1.25]) g.metal.rod(V3(pr.x, pr.y + y, pr.z), V3(p.x, p.y + y, p.z), .012, .012, '#8b8883', 3); pr = p; } } },
      wall(x, z, w, h, ry) { api.place(x, z, ry); g.beton.box(0, h / 2 - .2, 0, w, h + .4, .5, '#a8a49b'); g.beton.box(0, h + .05, 0, w + .1, .12, .62, '#8f8b83'); api.solid(x, z, w, h, .5, ry, 'beton'); },
      ruin(x, z, ry) { api.place(x, z, ry); const r = W.r; for (const [a, b, w, q] of [[0, -3, 7, 0], [-3.5, 0, 6, Math.PI / 2], [3.5, -.8, 4.4, Math.PI / 2]]) { let u = -w / 2; while (u < w / 2) { const s = .8 + r() * .6, h = 1.4 + r() * 2.4, cx = a + Math.cos(q) * (u + s / 2), cz = b + Math.sin(q) * (u + s / 2); g.beton.box(cx, h / 2 - .3, cz, q ? .5 : s, h + .6, q ? s : .5, '#99938a'); u += s; } } const C = Math.cos(ry), S = Math.sin(ry), t = (a, b) => [x + a * C + b * S, z - a * S + b * C]; api.solid(...t(0, -3), 7, 1.7, .5, ry, 'beton'); api.solid(...t(-3.5, 0), .5, 1.7, 6, ry, 'beton'); api.solid(...t(3.5, -.8), .5, 1.7, 4.4, ry, 'beton'); },
      g, at,
    };
    c.build(api);
    const lum = k => { const a = AVG[k]; return new THREE.Color(.78 / a.x, .78 / a.y, .78 / a.z); }, M = { bois: { map: TEX.planche, normalMap: TEX.plancheN, color: lum('planche'), roughness: .9 }, beton: { map: TEX.beton, color: lum('beton'), roughness: .95 }, metal: { map: TEX.tole, normalMap: TEX.toleN, color: lum('tole'), roughness: .6, metalness: .3 }, toile: { map: TEX.fur, roughness: 1, side: THREE.DoubleSide } };
    for (const k in g) if (g[k].count) { const m = new THREE.Mesh(g[k].build(), new THREE.MeshStandardMaterial({ vertexColors: true, ...M[k] })); m.castShadow = m.receiveShadow = true; this.group.add(m); (this.stdMats ??= []).push(m.material); }
  }

  // Segment a→b contre le décor : renvoie {t, kind} ou null
  hitStatic(a, b) {
    let best = null; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz), set = (t, kind) => { if (t >= 0 && t <= 1 && (!best || t < best.t)) best = { t, kind }; };
    const n = Math.max(1, Math.ceil(L / 2.5)); let ph = a.y - this.height(a.x, a.z);
    for (let i = 1; i <= n; i++) { const t = i / n, x = a.x + dx * t, y = a.y + dy * t, z = a.z + dz * t, h = y - this.height(x, z); if (h < 0) { set((i - 1 + (ph > 0 ? ph / (ph - h) : 0)) / n, 'terre'); break; } ph = h; }
    if (a.y > this.waterY && b.y <= this.waterY) { const t = (this.waterY - a.y) / dy, x = a.x + dx * t, z = a.z + dz * t; if (this.lake && Math.hypot(x - this.lake.x, z - this.lake.z) < this.lake.r * 1.75) set(t, 'eau'); }
    for (const o of this.boxes) {
      const lx = a.x - o.x, lz = a.z - o.z, p = [lx * o.c - lz * o.s, a.y - o.y, lx * o.s + lz * o.c], d = [dx * o.c - dz * o.s, dy, dx * o.s + dz * o.c], h = [o.hw, o.hh, o.hd]; let t0 = 0, t1 = 1, ok = true;
      for (let k = 0; k < 3; k++) { if (Math.abs(d[k]) < 1e-9) { if (Math.abs(p[k]) > h[k]) { ok = false; break; } continue; } let u = (-h[k] - p[k]) / d[k], v = (h[k] - p[k]) / d[k]; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) { ok = false; break; } }
      if (ok) set(t0, o.kind);
    }
    const hl = Math.hypot(dx, dz), seen = new Set();
    if (hl > 1e-6) for (let s = 0; ; s += 6) {
      const t = Math.min(1, s / hl), i = (a.x + dx * t) >> 3, j = (a.z + dz * t) >> 3;
      for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const k = (i + u) + ',' + (j + v); if (seen.has(k)) continue; seen.add(k); const l = this.trunks.get(k); if (l) for (const c of l) { const ox = a.x - c.x, oz = a.z - c.z, B = (ox * dx + oz * dz) / hl, C = ox * ox + oz * oz - c.r * c.r, D = B * B - C; if (D > 0) { const q = (-B - Math.sqrt(D)) / hl; if (q >= 0 && a.y + dy * q < c.y) set(q, 'tronc'); } } }
      if (t >= 1) break;
    }
    return best;
  }
  clear(a, b) { return !this.hitStatic(a, b); }
  // Ce que le regard ne traverse pas mais que la balle traverse : feuillages et buissons, sur les 100 derniers mètres avant le tireur (e).
  veiled(a, e) {
    const L = a.distanceTo(e), p = V3();
    for (let s = .6; s < Math.min(L, 100); s += s < 16 ? .8 : 2.5) {
      p.copy(e).lerp(a, s / L); const cx = p.x >> 3, cz = p.z >> 3;
      for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (const c of this.trunks.get((cx + u) + ',' + (cz + v)) || []) { if (!c.crown || c.crown < 0 && this.B.snow === 1) continue; const h = Math.abs(c.crown), k = (p.y - c.y + h * .8) / h, w = c.crown > 0 ? (k > .1 && k < 1 ? .17 * (1.05 - k) : 0) : (k > .35 && k < 1 ? .24 : 0); if (Math.hypot(p.x - c.x, p.z - c.z) < w * h) return true; }
    }
    if (this.B.snow !== 1) for (const b of this.props[0].list) { const d = Math.hypot(b.x - e.x, b.z - e.z); if (d > 9) continue; const ux = (a.x - e.x) / L, uz = (a.z - e.z) / L, t = (b.x - e.x) * ux + (b.z - e.z) * uz; if (t > 0 && Math.abs((b.x - e.x) * uz - (b.z - e.z) * ux) < b.s * .5 && e.y + (a.y - e.y) * t / L < b.y + b.s * .75) return true; }
    return false;
  }
  dispose() { const s = new Set(); this.group.traverse(o => { if (o.geometry) s.add(o.geometry); if (o.material) s.add(o.material); if (o.isInstancedMesh) o.dispose(); }); s.forEach(x => x.dispose()); this.hTex.dispose(); this.flora.dispose(); this.sun.shadow.dispose(); }
}
