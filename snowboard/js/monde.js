/* Le monde : relief, neige, forêt, montagnes, ciel, remontée mécanique.
   Repère : la pente descend vers -z ; d = -z est la distance parcourue. */
const V3 = THREE.Vector3;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* Bruit de gradient 2D */
const PERM = (() => { const r = rng(7), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; } return new Uint8Array([...p, ...p]); })();
const GX = [], GY = []; for (let i = 0; i < 16; i++) { GX.push(Math.cos(i * Math.PI / 8)); GY.push(Math.sin(i * Math.PI / 8)); }
function noise(x, y) {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, a = X & 255, b = Y & 255;
  const g = (i, j, u, v) => { const h = PERM[PERM[(a + i) & 255] + ((b + j) & 255)] & 15; return GX[h] * u + GY[h] * v; };
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  return 1.5 * lerp(lerp(g(0, 0, fx, fy), g(1, 0, fx - 1, fy), u), lerp(g(0, 1, fx, fy - 1), g(1, 1, fx - 1, fy - 1), u), v);
}

/* ---------- Relief ---------- */
let FR = false; // freeride : face rocheuse, sans piste
let CX = false; // parcours de cross : sinueux, étroit, virages relevés, bosses
const axe = d => LI.axe[0] * Math.sin(d * .0035 + LI.axe[2]) + LI.axe[1] * Math.sin(d * .0081 + 2 + LI.axe[2]) - 20;
const pisteX = d => axe(d) + (CX ? 20 * smooth(50, 170, d) * Math.sin(d * .022) : 0);
const pisteW = d => FR ? 34 : CX ? 12 : LI.large[0] + LI.large[1] * Math.sin(d * .006);
const liftX = d => CX ? axe(d) - 46 : axe(d) - pisteW(d) - 10.5;
function crossH(o, d) {
  const w = 12, a = Math.abs(o), s = Math.sin(d * .022), ext = o * Math.sign(s) / w; // côté extérieur du virage
  let y = 2.3 * Math.abs(s) * smooth(60, 170, d) * smooth(.2, 1.05, ext) * (1 - smooth(w + 2, w + 12, a)) + .7 * Math.exp(-(((a - w - 1) / 1.6) ** 2));
  const k = Math.floor((d - 318) / 190), q = d - 318 - k * 190; // trois bosses entre deux tremplins
  if (k >= 0 && q < 45) y += .32 * (1 - Math.cos(q / 15 * 2 * Math.PI)) * (1 - smooth(w - 3, w, a));
  return y;
}
/* Lacs gelés : la pente s'interrompt sur un replat parfaitement horizontal, puis reprend */
const LAC = { d: 1000, every: 1520, ramp: 30, plat: 110, rx: 44, rz: 60 };
const lacK = d => Math.max(0, Math.round((d - LAC.d) / LAC.every));
const lacD = k => LAC.d + k * LAC.every, lacX = k => axe(lacD(k)) + 22;
function pli(d) { // distance « utile » : figée pendant la traversée du replat
  const q = d - (LAC.d - LAC.plat / 2 - LAC.ramp); if (q < 0) return d;
  const k = Math.floor(q / LAC.every), r = LAC.ramp, L = LAC.plat, e = q - k * LAC.every, I = t => t * t * t * (1 - t / 2);
  return d - k * (L + r) - (e < r ? r * I(e / r) : e < r + L ? r / 2 + e - r : e < 2 * r + L ? r / 2 + L + (e - r - L) - r * I((e - r - L) / r) : L + r);
}
const profil = d => { const s = pli(d); return -s * (FR ? LI.pente + .16 : LI.pente) + 14 * Math.sin(s * .0045) + 5 * Math.sin(s * .013 + 1); };
const lacY = k => profil(lacD(k));
const rive = (k, a) => 1 + .16 * noise(Math.cos(a) * 1.7 + k * 9 + 3, Math.sin(a) * 1.7);
function lacR(x, d) { // 1 sur la rive, moins à l'intérieur
  const k = lacK(d), v = (d - lacD(k)) / LAC.rz; if (Math.abs(v) > 1.9) return 9; const u = (x - lacX(k)) / LAC.rx; return Math.hypot(u, v) / rive(k, Math.atan2(v, u));
}
const surGlace = (x, d) => lacR(x, d) < .97;
const plaque = (x, d) => FR ? 0 : smooth(LI.plaque, LI.plaque + .20, noise(x / 6 + 50 + LI.o, d / 17)) * smooth(-1, -4, Math.abs(x - pisteX(d)) - pisteW(d)) * smooth(60, 110, d);
function base(x, z) {
  const d = -z, R = lacR(x, d), k = R < 1.5 ? 1 - smooth(1, 1.5, R) : 0;
  return k === 1 ? lacY(lacK(d)) : k ? lerp(versant(x, z), lacY(lacK(d)), k) : versant(x, z);
}
/* Face de freeride : éperons rocheux qui dessinent des couloirs, barres à sauter percées de passages enneigés */
const barre = k => { const K = k + LI.o, d = 175 + k * 118 + (hash(K, 21) - .5) * 26; return { d, h: Math.min(7, 2.7 + k * .4) * (.62 + .55 * hash(K, 22)), non: k < 0 || Math.abs(d - lacD(lacK(d))) < 155, c: [(hash(K, 23) - .5) * 46, (hash(K, 24) - .5) * 46] }; };
const ligne = d => 13 * Math.sin(d * .017) + 6 * Math.sin(d * .041 + 1); // l'itinéraire le plus sûr
const levre = (k, b, x) => b.d + 8 * noise(x / 15 + k * 5, k * 3.3) + 1.3 * noise(x / 2.7, k * 1.7);
const passage = (b, o) => smooth(2.6, 5.6, Math.min(Math.abs(o - b.c[0]), Math.abs(o - b.c[1])));
function faceH(x, d, o) {
  const deb = smooth(45, 110, d) * smooth(85, 140, Math.abs(d - lacD(lacK(d)))); if (!deb) return 0;
  const rb = smooth(-.02, .24, noise(o / 17 + 3 + LI.o, d / 62 + 20)) * smooth(4.5, 9.5, Math.abs(o - ligne(d))); let y = rb ? rb * (5.2 + 2.6 * noise(x / 6, d / 9) + 1.1 * noise(x / 2.2, d / 3)) : 0;
  const k0 = Math.floor((d - 175) / 118); for (let k = k0; k <= k0 + 1; k++) { const b = barre(k); if (b.non || Math.abs(d - b.d) > 62) continue; const e = d - levre(k, b, x), f = e < 0 ? smooth(-46, -1, e) : 1 - smooth(0, 1.5 + .25 * b.h, e); if (f) y += b.h * passage(b, o) * f; }
  return y * deb;
}
function versant(x, z) {
  const d = -z;
  let y = profil(d);
  const o = x - pisteX(d), u = Math.abs(o) - pisteW(d);
  y += .33 * noise(x / 30 + LI.o, d / 30); if (LI.murs && u > 0) y += falaise(x, d, o, u);
  if (CX) y += crossH(o, d);
  if (FR) { y += faceH(x, d, o) + .5 * noise(x / 9, d / 11); if (u > 0) { const t = smooth(0, 18, u); const fi = 1 - smooth(40, 95, u); y += t * (.40 * u + 13 * (1 - Math.abs(2 * noise(x / 34 + 9, d / 46))) * smooth(4, 34, u) + fi * (4 * (1 - Math.abs(2 * noise(x / 11, d / 13))) + 1.2 * noise(x / 4, d / 5))); } return y; }
  if (u > 0) {
    const t = smooth(0, 16, u);
    y += t * (2.6 * noise(x / 23 + 9, d / 27) + .75 * noise(x / 8, d / 9 + 40) + .8);
    if (LI.murs) return y; if (LI.mont === 1) return y + .07 * u * smooth(0, 30, u) + 2.2 * noise(x / 40, d / 44) * smooth(10, 40, u); if (LI.mont === 2) return y + (.18 * u + 11 * (noise(x / 40 + 5, d / 48) + .25) + 2.4 * noise(x / 13, d / 15)) * smooth(4, 60, u);
    y += o < 0 ? .30 * u * smooth(0, 30, u) + 6 * smooth(40, 160, u) * (noise(x / 70, d / 70) + .3)
               : -.10 * u * smooth(10, 60, u) - .0009 * u * u;
  }
  return y;
}
const KICK = { first: 240, every: 190, len: 10, half: 3.6, h: 1.75 };
function kicker(k) { const d = KICK.first + k * KICK.every; return { d, non: FR || Math.abs(d - lacD(lacK(d))) < 95, x: pisteX(d) + (CX ? 0 : (hash(k + LI.o, 3) - .5) * 14 * LI.porte) }; }
function kickH(x, d) {
  const k = Math.round((d - KICK.first + KICK.len / 2) / KICK.every); if (k < 0) return 0;
  const c = kicker(k); if (c.non) return 0; const s = (d - c.d + KICK.len) / KICK.len, w = Math.abs(x - c.x);
  if (s <= 0 || s > 1 || w > KICK.half) return 0;
  return KICK.h * s * s * smooth(KICK.half, KICK.half - .8, w);
}
const GLACE = .05, ground = (x, z) => base(x, z) + (surGlace(x, -z) ? GLACE : kickH(x, -z));
function normalAt(x, z, out, f = ground) {
  const e = .35;
  return out.set(f(x - e, z) - f(x + e, z), 2 * e, f(x, z - e) - f(x, z + e)).normalize();
}

// Normale pour la physique : la rampe est dérivée à la main, sinon la lèvre du tremplin fausse la pente
function solAt(x, z, out) {
  normalAt(x, z, out, base); const d = -z, h = kickH(x, d); if (h <= 0) return out;
  const c = kicker(Math.round((d - KICK.first + KICK.len / 2) / KICK.every)), s = (d - c.d + KICK.len) / KICK.len;
  out.multiplyScalar(1 / out.y); out.z += 2 * h / (s * KICK.len); return out.normalize();
}

/* ---------- Textures calculées ---------- */
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function grainTexture() { // rg : pente du grain de neige, b : paillettes, a : bruit doux
  const n = 256, H = new Float32Array(n * n), r = rng(11), out = new Uint8Array(n * n * 4);
  for (const [cell, amp] of [[2, .22], [4, .35], [8, .5], [16, .7], [32, .9]]) {
    const m = n / cell, g = Float32Array.from({ length: m * m }, () => r() - .5);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const fx = x / cell, fy = y / cell, X = fx | 0, Y = fy | 0, u = smooth(0, 1, fx - X), v = smooth(0, 1, fy - Y), a = (i, j) => g[((Y + j) % m) * m + (X + i) % m];
      H[y * n + x] += amp * lerp(lerp(a(0, 0), a(1, 0), u), lerp(a(0, 1), a(1, 1), u), v);
    }
  }
  const at = (x, y) => H[((y + n) % n) * n + (x + n) % n];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4;
    out[i] = clamp(128 + (at(x - 1, y) - at(x + 1, y)) * 260, 0, 255); out[i + 1] = clamp(128 + (at(x, y - 1) - at(x, y + 1)) * 260, 0, 255);
    out[i + 2] = r() * 255; out[i + 3] = clamp(128 + at(x, y) * 150, 0, 255);
  }
  const t = new THREE.DataTexture(out, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
const softTex = canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });

/* ---------- Ambiances ---------- */
const AMBIANCES = {
  beau:     { sun: [-.72, .62, -.34], sunC: 0xfff1dc, sunI: 3.75, sky: 0x9cc4f2, gnd: 0xc9d8ea, hemi: 1.25, haze: 0xc3d8ec, zen: 0x1d56a8, fog: .00085, cloud: .35, exp: 1.14, snow: 0 },
  couchant: { sun: [-.78, .24, -.58], sunC: 0xffa765, sunI: 3.6, sky: 0x8fa3d8, gnd: 0xb9a9bd, hemi: 1.0, haze: 0xeebfa2, zen: 0x2f4a8c, fog: .0010, cloud: .6, exp: 1.0, snow: 0 },
  neige:    { sun: [-.4, .8, -.3], sunC: 0xe8eef6, sunI: .9, sky: 0xdfe7f0, gnd: 0xc3ccd6, hemi: 2.0, haze: 0xcfd8e1, zen: 0xaab8c6, fog: .0062, cloud: 1, exp: .95, snow: 1 }
};

let GRAIN = { value: null }; // partagé avec le tissu des vêtements
class Monde {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    CIEL = this.U = { t: { value: 0 }, grain: { value: grainTexture() }, sunDir: { value: new V3() }, sunC: { value: new THREE.Color() }, haze: { value: new THREE.Color() }, zen: { value: new THREE.Color() }, cloud: { value: 0 }, aurore: { value: 0 }, uRo: { value: new THREE.Vector4() }, uMo: { value: new THREE.Vector3(0, 1, 1) } };
    GRAIN.value = this.U.grain.value;
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    const s = this.sun.shadow; s.mapSize.set(2048, 2048); Object.assign(s.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 420 }); s.bias = -.0006; s.normalBias = .05; s.radius = 3;
    this.hemi = new THREE.HemisphereLight(); scene.add(this.sun, this.sun.target, this.hemi);
    scene.fog = new THREE.FogExp2(0xffffff, .001);
    this.chunks = new Map(); this.free = []; this.lastFill = new V3(1e9, 0, 0);
    this.uFR = { value: 0 }; this.makeSky(); this.makeMountains(); this.makeSnow(); this.makeTrees(); this.makeProps(); this.makeLift(); this.makeLac(); this.makeFlakes();
    this.ambiance('beau');
  }

  parcours(m) { // change de tracé : tout le relief est refait
    const cx = m === 'cross', fr = m === 'libre'; if (cx === CX && fr === FR && this.li === LI) return; if (this.li !== LI) { this.li = LI; LAC.d = LI.lac; KICK.h = LI.tremplin; this.U.uRo.value.set(...LI.roche); this.U.uMo.value.set(LI.neigeM, LI.foretM, LI.mer); this.mount.geometry = this.monts[LI.mont] ||= this.massif(LI.mont); this.lacI = -1; } CX = cx; FR = fr; this.cours = null; this.uFR.value = fr || LI.murs || LI.mont === 2 ? 1 : 0; KICK.half = cx ? 8.5 : 3.6;
    for (const c of this.chunks.values()) { c.mesh.visible = false; this.free.push(c); } this.chunks.clear(); this.pyl.clear(); this.lastFill.x = 1e9; for (const K of this.kicks) K.k = -1;
  }
  ambiance(name) {
    const A = this.A = { ...AMBIANCES[name], ...(LI.amb && LI.amb[name]) }, U = this.U; U.aurore.value = A.aurore || 0;
    U.sunDir.value.set(...A.sun).normalize(); U.sunC.value.set(A.sunC); U.haze.value.set(A.haze); U.zen.value.set(A.zen); U.cloud.value = A.cloud;
    this.sun.color.set(A.sunC); this.sun.intensity = A.sunI; this.hemi.color.set(A.sky); this.hemi.groundColor.set(A.gnd); this.hemi.intensity = A.hemi;
    this.scene.fog.color.set(A.haze); this.scene.fog.density = A.fog; this.renderer.toneMappingExposure = A.exp;
    this.flakes.visible = true; this.flakeU.snow.value = A.snow; this.mount.visible = !A.snow;
    this.shadowMat.opacity = A.snow ? .10 : .42; this.fenetre.emissiveIntensity = name === 'beau' ? .15 : 2.6;
    // reflets : le ciel devient carte d'environnement
    const pm = new THREE.PMREMGenerator(this.renderer), sc = new THREE.Scene(), sky = this.sky.clone(); sky.scale.setScalar(.01); sky.position.set(0, 0, 0); sc.add(sky);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(A.haze).multiplyScalar(.8) })); floor.rotation.x = -Math.PI / 2; floor.position.y = -4; sc.add(floor);
    this.env?.dispose(); this.env = pm.fromScene(sc, .02, .1, 200); pm.dispose();
  }

  /* ---------- Ciel ---------- */
  makeSky() {
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(8000, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.U,
      vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 v;uniform vec3 sunDir,sunC,haze,zen;uniform float cloud,t,aurore;uniform sampler2D grain;
      float n(vec2 p){return texture2D(grain,p).a;}
      void main(){vec3 d=normalize(v);float h=max(d.y,0.),s=max(dot(d,sunDir),0.);
        vec3 c=mix(haze,zen,1.-exp(-h*3.4));
        c+=sunC*(pow(s,6.)*.10+pow(s,60.)*.28+pow(s,900.)*1.6)*(1.-cloud*.6);
        c+=sunC*smoothstep(.99985,.99995,s)*20.*(1.-step(.95,cloud));
        vec2 p=d.xz/(h+.22);p+=t*.0006;
        float f=n(p*.045*vec2(1.,2.3))*.5+n(p*.11*vec2(1.,1.7)+.3)*.28+n(p*.27)*.14+n(p*.6)*.08;
        float k=smoothstep(.60-cloud*.2,.86-cloud*.18,f)*smoothstep(.02,.2,h)*.75;
        c=mix(c,mix(haze,vec3(1.),.55)+sunC*pow(s,4.)*.35,k*(1.-step(.95,cloud)));
        if(aurore>.5){ // étoiles et draperies
          vec2 e=d.xz/(d.y+.35)*70.,ie=floor(e);float r=fract(sin(dot(ie,vec2(127.1,311.7)))*43758.5);c+=vec3(.8,.9,1.)*smoothstep(.13,.0,length(fract(e)-.5))*step(.955,r)*(r-.95)*26.*smoothstep(.05,.3,h);
          float a=atan(d.x,-d.z);for(int i=0;i<3;i++){float f=float(i),b=h-(.13+.13*f+.09*sin(a*(1.7+f*.6)+f*2.2+t*.05)+.07*(n(vec2(a*.12+f*.3,t*.0015))-.5)),ra=n(vec2(a*.9+f*.37+t*.0016,.13+f*.2))*.7+n(vec2(a*3.7-t*.002,.5))*.5,k=smoothstep(-.035,.045,b)*exp(-max(b,0.)*(6.5+f*1.5))*(.25+.75*smoothstep(.40,.80,ra))*(.35+.65*smoothstep(.30,.65,n(vec2(a*.21+f*.4+t*.0007,.71))))*(1.-.22*f);c+=mix(vec3(.05,.95,.42),vec3(.42,.12,.75),smoothstep(.06,.34,b))*k*.62;}}
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
    this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.scene.add(this.sky);
  }

  /* ---------- Chaîne de montagnes et mer de nuages ---------- */
  massif(type) {
    const A = 560, R = 84, pos = new Float32Array((A + 1) * R * 3), idx = [];
    const ridge = (x, y) => { let s = 0, a = 1, w = 1, f = 1; for (let i = 0; i < 7; i++) { let n = 1 - Math.abs(noise(x * f + i * 17, y * f - i * 9)); n *= n; s += n * a * w; w = clamp(n * 1.7, 0, 1); a *= .43; f *= 2.05; } return s; };
    for (let j = 0; j < R; j++) for (let i = 0; i <= A; i++) {
      const a = (i % A) / A * Math.PI * 2, r = 1500 * Math.pow(4.4, j / (R - 1)), x = Math.sin(a) * r, z = -Math.cos(a) * r, k = (j * (A + 1) + i) * 3;
      const h = MONTS[type](x, z, r, ridge);
      pos[k] = x; pos[k + 1] = h; pos[k + 2] = z;
      if (j && i) { const c = j * (A + 1) + i, b = c - A - 1; idx.push(b - 1, c - 1, b, b, c - 1, c); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  makeMountains() {
    this.monts = [this.massif(0)]; this.mount = new THREE.Mesh(this.monts[0], new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: false, uniforms: this.U,
      vertexShader: 'varying vec3 p,n;void main(){p=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p,n;uniform vec3 sunDir,sunC,haze,zen,uMo;uniform vec4 uRo;uniform sampler2D grain;uniform float t;
      void main(){vec3 N=normalize(n);if(N.y<0.)N=-N;
        vec3 N0=N;float az=atan(p.x,p.z);
        // relief fin : arêtes et couloirs creusés dans le sens de la pente
        #define CR(q) (1.-abs(2.*texture2D(grain,q).a-1.))
        #define HM(o) (CR((p.xz+o)*.00042)*150.+CR((p.xz+o).yx*.0011+.3)*58.+CR((p.xz+o)*.0031)*11.)
        float h0=HM(vec2(0.)),e=14.,hx=HM(vec2(e,0.)),hz=HM(vec2(0.,e));float cou=texture2D(grain,vec2(az*5.5,p.y*.00035+.2)).a,cf=texture2D(grain,vec2(az*19.,p.y*.0011)).a;
        vec2 gd=vec2(h0-hx,h0-hz)/e;N=normalize(N+vec3(gd.x,0.,gd.y)*.72);
        vec4 a=texture2D(grain,p.xz*.0011),b=texture2D(grain,vec2(p.x+p.z*.6,p.y*1.1-p.z*.5)*.0036),c=texture2D(grain,vec2(az*40.,p.y*.011));
        float raide=1.-N0.y,snow=smoothstep(.36,.66,N.y*.70+(cou-.5)*.80+(cf-.5)*.42+(b.a-.5)*.14+.165+uMo.x-raide*.14);
        float str=texture2D(grain,vec2(p.y*.0085+a.a*.35,az*1.5)).a;
        vec3 rock=mix(vec3(.075,.080,.098),vec3(.30,.275,.262),clamp(str*.8+b.a*.5-.2,0.,1.))*(.72+.55*c.a);
        rock=mix(rock,(dot(rock,vec3(.33))*1.5+.16*texture2D(grain,vec2(p.y*.006,.4)).a)*uRo.rgb,uRo.w*step(uRo.z,uRo.x));vec3 alb=mix(rock,vec3(.91,.94,.98),snow);
        // forêts accrochées au bas des versants
        float fo=smoothstep(90.,-60.,p.y+(cou-.5)*420.+(a.a-.5)*260.)*smoothstep(.40,.62,texture2D(grain,p.xz*.0085).a+(texture2D(grain,p.xz*.021).a-.5)*.7+.10);fo=clamp(fo*uMo.y,0.,1.);if(uMo.y>2.)fo=max(fo,smoothstep(.30,.50,texture2D(grain,p.xz*.006).a+(b.a-.5)*.5)*smoothstep(260.,60.,p.y));alb=mix(alb,vec3(.045,.075,.080)+.10*texture2D(grain,p.xz*.05).a,fo*.88);
        float l=max(dot(N,sunDir),0.);l*=smoothstep(-.05,.25,dot(N0,sunDir)+.1);float oc=.62+.38*smoothstep(60.,190.,h0);
        vec3 col=alb*(sunC*l*1.16+mix(haze,zen,.62)*.40*oc);
        float dist=length(p.xz);
        vec3 H=mix(haze,zen,.16);
        col=mix(col,H,1.-exp(-dist*.000135));
        float m=texture2D(grain,p.xz*.00022+t*.0004).a+texture2D(grain,p.xz*.0009-t*.0006).a*.4;
        float sea=1.-smoothstep(-520.,-120.,p.y-(m-.7)*330.);
        vec3 cl=mix(haze,vec3(1.),.4)*(.82+.25*m);
        col=mix(col,mix(cl,haze,smoothstep(1800.,5200.,dist)),sea*uMo.z);col=mix(col,H,(1.-uMo.z)*smoothstep(1700.,1450.,dist));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
    this.mount.frustumCulled = false; this.mount.renderOrder = -5; this.scene.add(this.mount);
  }

  /* ---------- Neige ---------- */
  makeSnow() {
    const m = this.snowMat = new THREE.MeshStandardMaterial({ color: 0xf5f8fd, roughness: .82, metalness: 0 });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { grain: this.U.grain, sunDir: this.U.sunDir, sunC: this.U.sunC, haze: this.U.haze, zen: this.U.zen, uFR: this.uFR, uRo: this.U.uRo });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 piste;varying vec3 vP;varying vec3 vW;varying vec3 vN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=piste;vW=position;vN=normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vP;varying vec3 vW;varying vec3 vN;uniform float uFR;uniform sampler2D grain;uniform vec3 sunDir,sunC,haze,zen;float gEdge,gRut,gGl,gRo=0.;
        ${ROCHE}
        vec3 h3(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
        // cristaux : chaque facette ne brille que si elle renvoie le soleil vers l'œil
        vec3 cristaux(vec2 p,vec3 H,float e){vec2 c=floor(p*e);vec3 r=h3(c);vec3 n=normalize(vec3((r.xy-.5)*1.5,1.).xzy);float s=pow(max(dot(n,H),0.),900.);vec2 f=fract(p*e)-.5;return s*smoothstep(.5,.1,length(f))*mix(vec3(1.),vec3(.7+.6*r.x,.75+.5*r.y,.7+.6*r.z),.55);}`)
        .replace('#include <roughnessmap_fragment>', `
          gGl=smoothstep(.25,.75,vP.z+(texture2D(grain,vW.xz*.06).a-.5)*.9)*step(.02,vP.z);   // plaque de glace vive
          float roughnessFactor=mix(roughness,.20,gGl);`)
        .replace('#include <normal_fragment_maps>', `
          float dist=length(vViewPosition);
          float gr=texture2D(grain,vW.xz*.02).a;
          gEdge=smoothstep(.4,-1.2,vP.y+(gr-.5)*3.);          // 1 sur la piste damée
          float near=exp(-dist*.028),mid=exp(-dist*.007);
          vec2 g1=texture2D(grain,vW.xz*.9).rg-.5,g2=texture2D(grain,vW.xz*.17).rg-.5,g3=texture2D(grain,vW.xz*.035).rg-.5;
          vec2 g4=texture2D(grain,vW.xz*4.1).rg-.5;float fin=exp(-dist*.13),motte=texture2D(grain,vW.xz*.47).a;
          vec2 q=g4*.34*fin+g1*.36*near+g2*mix(.55,.20,gEdge)*mid+g3*mix(.55,.14,gEdge);
          float w=vP.x*6.2832/.17,aa=1.-smoothstep(.5,2.6,fwidth(w));   // velours de la dameuse
          float worn=smoothstep(.30,.62,texture2D(grain,vW.xz*.011+.4).a);
          q.x+=cos(w)*.19*aa*gEdge*worn;
          diffuseColor.rgb*=1.-vec3(.17,.12,.06)*aa*gEdge*worn*(.5-.5*sin(w));                    // creux du velours
          diffuseColor.rgb*=1.-vec3(.16,.12,.07)*smoothstep(.56,.34,motte)*near*mix(1.,.45,gEdge);  // creux entre les mottes
          float seam=fract(vP.x/5.2+.5)-.5;gRut=exp(-seam*seam*900.)*gEdge*exp(-dist*.012);
          q.x+=sign(seam)*gRut*.35;
          // traces laissées par les skieurs passés avant nous
          float old=0.;for(int i=0;i<5;i++){float f=float(i),c=(f-2.)*4.6+(2.6+f*.5)*sin(vW.z*(.047+f*.011)+f*2.1);
            for(int j=0;j<2;j++){float T=(vP.x-c-float(j)*(.26+.05*f))/.075,g=exp(-T*T);q.x+=T*g*.55*near*gEdge;old+=g;}}
          diffuseColor.rgb*=1.-.07*min(old,1.)*mid*gEdge;
          // neige sculptée par le vent hors piste
          vec2 vent=texture2D(grain,vec2(vW.x*.10+vW.z*.03,vW.z*.022)).rg-.5;q+=vent*vec2(.75,.3)*(1.-gEdge)*mid;
          q*=1.-.86*gGl;diffuseColor.rgb*=mix(vec3(1.),vec3(.50,.67,.80),gGl);
          normal=normalize(normal+(viewMatrix*vec4(q.x,0.,q.y,0.)).xyz);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.955,.97,.99),gEdge)*(1.-.10*gRut);
          diffuseColor.rgb*=.94+.12*(texture2D(grain,vW.xz*.006).a);
          if(uFR>.5){ // la neige ne tient pas sur le raide : la roche apparaît
            vec4 A=tri4(.057),B=tri4(.31),C=tri4(1.9);float fb=exp(-dist*.004),fc=exp(-dist*.03),a=A.a,b=mix(.5,B.a,fb),c=mix(.5,C.a,fc),hr;vec3 ro=roche(a,b,mix(.5,c,.8),hr);
            gRo=smoothstep(.80,.71,vN.y+(b-.5)*.26+(c-.5)*.09+(a-.5)*.20);normal=normalize(normal+(viewMatrix*vec4(A.xyz*1.7+B.xyz*1.5*fb+C.xyz*.9*fc,0.)).xyz*gRo);diffuseColor.rgb=mix(diffuseColor.rgb,ro,gRo);}`)
        .replace('#include <emissivemap_fragment>', `
          vec3 vd=normalize(cameraPosition-vW);
          vec3 nv=normalize(normal),rv=reflect(-normalize(vViewPosition),nv);float ry=(vec4(rv,0.)*viewMatrix).y;
          float ff=.05+.95*pow(1.-clamp(dot(nv,normalize(vViewPosition)),0.,1.),4.);
          totalEmissiveRadiance+=mix(haze,zen,1.-exp(-max(ry,0.)*2.6))*ff*gGl*.85;
          float dv=length(vViewPosition);vec3 Hs=normalize(vd+sunDir);
          totalEmissiveRadiance+=sunC*(cristaux(vW.xz,Hs,70.)*5.*exp(-dv*.16)+cristaux(vW.xz+3.7,Hs,22.)*3.2*exp(-dv*.05)+cristaux(vW.xz+9.1,Hs,7.)*2.*exp(-dv*.018)*smoothstep(6.,16.,dv))*(1.-gGl)*(1.-gRo);
          totalEmissiveRadiance+=sunC*vec3(.75,.88,1.)*pow(max(dot(-vd,sunDir),0.),5.)*.10*diffuseColor.rgb;   // lumière qui traverse la neige à contre-jour`);
    };
    // Colonnes serrées sur la piste, espacées au loin
    this.cols = []; for (let o = 0; o < 38; o += 1) this.cols.push(o); for (let o = 38, s = 1.2; o < 420; o += s, s *= 1.09) this.cols.push(o);
    this.cols = [...this.cols.slice(1).map(v => -v).reverse(), ...this.cols];
  }
  buildChunk(i) { const g = this.troncon(i); let r; do r = g.next(); while (!r.done); return r.value; }
  *troncon(i) { // calculé par bandes, pour ne jamais bloquer une image
    const L = 48, rows = 48, C = this.cols, nc = C.length, n = (rows + 1) * nc;
    const c = this.free.pop() || (() => {
      const g = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['piste', 3]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s));
      const ix = []; for (let r = 0; r < rows; r++) for (let k = 0; k < nc - 1; k++) { const a = r * nc + k, b = a + nc; ix.push(a, a + 1, b, a + 1, b + 1, b); }
      g.setIndex(ix); const m = new THREE.Mesh(g, this.snowMat); m.receiveShadow = true; m.visible = false; this.scene.add(m); return { mesh: m };
    })();
    const g = c.mesh.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, Q = g.attributes.piste.array, t = new V3();
    for (let r = 0, v = 0; r <= rows; r++) {
      if (r && r % 6 === 0) yield; const d = i * L + r * L / rows, px = pisteX(d), w = pisteW(d);
      for (let k = 0; k < nc; k++, v++) {
        const x = px + C[k]; P[v * 3] = x; P[v * 3 + 1] = base(x, -d); P[v * 3 + 2] = -d;
        normalAt(x, -d, t, base); N[v * 3] = t.x; N[v * 3 + 1] = t.y; N[v * 3 + 2] = t.z; Q[v * 3] = C[k]; Q[v * 3 + 1] = FR ? 9 : Math.abs(C[k]) - w; Q[v * 3 + 2] = plaque(x, d);
      }
    }
    for (const k of ['position', 'normal', 'piste']) g.attributes[k].needsUpdate = true;
    g.computeBoundingSphere(); yield; c.mesh.visible = true;
    // Végétation et rochers, toujours identiques pour un même tronçon
    const R = rng(i * 31 + 977); c.trees = []; c.rocks = [];
    for (let k = 0; k < LI.arbres.pas; k++) {
      const d = (i + R()) * L, side = R() < .55 ? -1 : 1, u = LI.arbres.bord + Math.pow(R(), 1.35) * 150, o = side * (pisteW(d) + u), x = pisteX(d) + o, clump = noise(x / 38, d / 38);
      const keep = R(), s = .62 + R() * .75, a = R() * 6.28, tint = .8 + R() * .35;
      if (clump < LI.arbres.seuil + (u < 16 && !LI.arbres.sapin ? .28 : 0) || keep > LI.arbres.keep || LI.murs && u > 11) continue;
      if (Math.abs(x - liftX(d)) < 6.5 || lacR(x, d) < 1.22) continue;   // couloir du télésiège
      if (d < 40 && u < 25 || CX && u < 9 || FR && (keep > .34 || base(x, -d) > profil(d) + 34)) continue; // en altitude, les arbres se font rares
      c.trees.push({ x, z: -d, y: base(x, -d) - .25, s, a, tint });
    }
    // sous-bois, lisière et forêt lointaine : décor pur, sans collision
    const ess = (x, d, a) => { if (LI.arbres.sapin) return hash(x * .37, d * .61) < .72 ? 0 : 1; const h = hash(x * .37, d * .61), b = noise(x / 60 + 7, d / 60) * .5; return h + b < .44 ? 0 : h + b < .70 ? 1 : h + b < .88 ? 2 : 3; };
    for (const t of c.trees) { t.v = ess(t.x, -t.z); t.pe = hash(t.x, 3) - .5; t.tint = .86 + (t.tint - .8) * .7; }
    c.decor = []; c.blocs = []; const S = rng(i * 53 + 401), libre = (x, d) => Math.abs(x - liftX(d)) > 6.5 && lacR(x, d) > 1.2;
    for (let k = 0; k < (LI.arbres.pas ? 96 : 0); k++) {
      const petit = k < 26, d = (i + S()) * L, side = S() < .5 ? -1 : 1, u = petit ? 3.2 + S() * S() * 40 : 80 + S() * 230, x = pisteX(d) + side * (pisteW(d) + u), h = S(), a = S() * 6.28, z = S();
      if (!libre(x, d) || d < 30 || LI.murs && !petit || noise(x / 38, d / 38) < (petit ? -.05 : -.22) || FR && (!petit || h > .3)) continue;
      c.decor.push({ x, z: -d, y: base(x, -d) - (petit ? .12 : .25), s: petit ? .10 + .22 * h * h : .6 + .7 * h, a, tint: .86 + .22 * z, v: petit ? (h < .3 ? 3 : 2) : ess(x, d), pe: h - .5 });
    }
    for (let k = 0; k < 9; k++) { // barres rocheuses et éboulis
      const d = (i + S()) * L, side = S() < .6 ? -1 : 1, u = 34 + S() * 120, x0 = pisteX(d) + side * (pisteW(d) + u), g = S(); if (noise(x0 / 30 + 60, d / 30) < .12) continue;
      for (let j = 0; j < 5; j++) { const s = (j ? .5 : 1.8) + S() * (j ? 1.4 : 2.6) * g, x = x0 + (S() - .5) * 9 * (j ? 1 : 0), e = d + (S() - .5) * 7 * (j ? 1 : 0); if (libre(x, e)) c.blocs.push({ x, z: -e, y: base(x, -e) - s * .3, s, a: S() * 6 }); }
    }
    for (let k = 0; k < 7; k++) {
      const d = (i + R()) * L, side = R() < .5 ? -1 : 1, u = 7 + R() * 70, x = pisteX(d) + side * (pisteW(d) + u), s = .5 + R() * R() * 2.4, a = R() * 6;
      if (Math.abs(x - liftX(d)) < 6.5 || lacR(x, d) < 1.15) continue;
      c.rocks.push({ x, z: -d, y: base(x, -d) - s * .22, s, a });
    }
    if (LI.mont === 2) for (let k = 0; k < 24; k++) { // chaos de séracs au bord de la piste
      const d = (i + S()) * L, side = S() < .5 ? -1 : 1, u = 7 + S() * S() * 75, x = pisteX(d) + side * (pisteW(d) + u), s = 1.4 + S() * 4.2, a = S() * 6; if (d < 40 || noise(x / 30 + 11, d / 34) < 0 || lacR(x, d) < 1.25 || FR && u < 14) continue;
      c.rocks.push({ x, z: -d, y: base(x, -d) - s * .15, s, a }); for (let j = 0; j < 3; j++) { const e = d + (S() - .5) * s * 3, y = x + (S() - .5) * s * 3, q = s * (.2 + .3 * S()); if (Math.abs(y - pisteX(e)) > pisteW(e) + 4) c.blocs.push({ x: y, z: -e, y: base(y, -e) - q * .2, s: q, a: S() * 6 }); }
    }
    if (FR) { // blocs sur les éperons (dangereux) et au pied des barres (décor)
      for (let k = 0; k < 46; k++) { const d = (i + S()) * L, o = (S() - .5) * 84, x = pisteX(d) + o, g = S(), a = S() * 6; if (d < 70 || lacR(x, d) < 1.4) continue; const h = faceH(x, d, o); normalAt(x, -d, t, base); if (h > 3 && t.y < .9 && Math.abs(o - ligne(d)) > 7) { const s = .45 + g * g * 1.7; c.rocks.push({ x, z: -d, y: base(x, -d) - s * .3, s, a }); } else if (g < .16) c.blocs.push({ x, z: -d, y: base(x, -d) - .12, s: .16 + g, a }); }
    }
    for (let k = Math.max(0, Math.round((i * L - 455) / 610)), n = k + 1; k < n; k++) { const C = chalet(k); if (C.non || FR || !LI.chalet || Math.abs(C.d - i * L) > L * 1.6) continue; const loin = o => Math.hypot(o.x - C.x, o.z + C.d) > 9.5 && !(o.x < C.x && Math.abs(o.z + C.d) < 17); /* dégagé côté piste */ for (const n of ['trees', 'decor', 'rocks', 'blocs']) c[n] = c[n].filter(loin); if (C.d >= i * L && C.d < (i + 1) * L) c.rocks.push({ x: C.x, z: -C.d, y: base(C.x, -C.d), s: 4.6, a: 0, cache: true }); }
    return c;
  }

  /* ---------- Rochers, jalons, tremplins ---------- */
  makeProps() {
    const mr = this.matRoche(); this.rockI = [21, 58].map(k => new THREE.InstancedMesh(bloc(k), mr, 150)); this.makeChalet();
    // jalons de piste bleue : mât et disque
    const pole = new THREE.CylinderGeometry(.03, .03, 2, 6); pole.translate(0, 1, 0);
    const top = new THREE.CylinderGeometry(.034, .034, .4, 6); top.translate(0, 1.82, 0);
    const disc = new THREE.CylinderGeometry(.2, .2, .03, 20); disc.rotateX(Math.PI / 2); disc.translate(0, 1.5, .04);
    const mk = (geo, c, n) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: c, roughness: .6 }), n); return m; };
    this.poleI = mk(pole, 0x1d4f9e, 60); this.topI = mk(top, 0xf26a1b, 60); this.discI = mk(disc, 0x1459b8, 60);
    for (const m of [...this.rockI, this.poleI, this.topI, this.discI]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); }
    // tremplins
    this.kicks = [0, 1, 2].map(() => {
      const nx = 22, ny = 26, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((nx + 1) * (ny + 2) * 3), 3)); geo.setAttribute('piste', new THREE.BufferAttribute(new Float32Array((nx + 1) * (ny + 2) * 3), 3));
      const ix = []; for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } geo.setIndex(ix);
      const m = new THREE.Mesh(geo, this.snowMat); m.castShadow = m.receiveShadow = true;
      const lip = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x1b62c9, roughness: .8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); lip.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(23 * 2 * 3), 3));
      const li = []; for (let i = 0; i < nx; i++) li.push(i, i + 1, i + 23, i + 1, i + 24, i + 23); lip.geometry.setIndex(li); lip.receiveShadow = true;
      this.scene.add(m, lip); return { m, lip, k: -1, nx, ny };
    });
  }
  placeKick(K, k) {
    K.k = k; const c = kicker(k); K.m.visible = K.lip.visible = !c.non; const P = K.m.geometry.attributes.position, Q = K.m.geometry.attributes.piste, L = K.lip.geometry.attributes.position; let v = 0;
    for (let j = 0; j <= K.ny + 1; j++) for (let i = 0; i <= K.nx; i++, v++) {
      const t = Math.min(j / K.ny, 1), d = c.d - KICK.len + t * (KICK.len - .001), x = c.x + (i / K.nx * 2 - 1) * (KICK.half - .001), end = j > K.ny, h = kickH(x, d);
      P.setXYZ(v, x, base(x, -d) + (end ? -.4 : h + (h < .02 ? -.05 : 0)), -d - (end ? .12 : 0)); Q.setXYZ(v, x - pisteX(d), -6, 0);
      if (j === K.ny) { L.setXYZ(i, x, base(x, -d) + h + .012, -d); const e = d - .3; L.setXYZ(i + 23, x, base(x, -e) + kickH(x, e) + .012, -e); }
    }
    for (const g of [K.m.geometry, K.lip.geometry]) { g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); }
    // bandes de bord : l'ordre des sommets est inversé vers l'aval
    Q.needsUpdate = true;
  }

  pylon(i) { let p = this.pyl.get(i); if (!p) { const d = i * 72 + 20, x = liftX(d); p = { x, z: -d, y: base(x, -d) }; this.pyl.set(i, p); } return p; }
  cableAt(s, side, out) { const i = Math.floor(s), t = s - i, a = this.pylon(i), b = this.pylon(i + 1); return out.set(lerp(a.x, b.x, t) + side * 2.9, lerp(a.y, b.y, t) + 12 - 5.2 * t * (1 - t), lerp(a.z, b.z, t)); }

  /* ---------- Lac gelé : miroir plan, fissures, bulles, neige soufflée ---------- */
  makeLac() {
    const n = 96, m = 5, g = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * (m + 1) * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((n + 1) * (m + 1) * 3).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('bord', new THREE.BufferAttribute(new Float32Array((n + 1) * (m + 1)), 1));
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } g.setIndex(ix);
    this.miroir = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.mCam = new THREE.PerspectiveCamera(); this.mMat = { value: new THREE.Matrix4() };
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .14, transparent: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { grain: this.U.grain, mir: { value: this.miroir.texture }, mM: this.mMat });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float bord;uniform mat4 mM;varying float vR;varying vec3 vW;varying vec4 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=bord;vW=position;vM=mM*vec4(position,1.);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying float vR;varying vec3 vW;varying vec4 vM;uniform sampler2D grain,mir;float gN;
        vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
        float fente(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),r=g+h2(i+g)-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}`)
        .replace('#include <color_fragment>', `
          float D=length(vViewPosition),pr=exp(-D*.03);vec3 V=normalize(cameraPosition-vW);vec2 par=V.xz/max(V.y,.18);
          vec4 g1=texture2D(grain,vW.xz*.013),g2=texture2D(grain,vW.xz*.09);vec2 w=(g2.rg-.5)*.6;
          gN=smoothstep(.54,.70,g1.a*.75+texture2D(grain,vW.xz*vec2(.035,.012)+.3).a*.30+(g2.a-.5)*.22);  // congères
          gN=max(gN,smoothstep(.86,.985,vR+(g2.a-.5)*.10));
          float c1=fente(vW.xz*.13+w*.35),c2=fente(vW.xz*.42+w*.5+7.),c3=fente((vW.xz-par*.22)*.13+w*.35);
          float cr=smoothstep(.016,.0,c1)*.85+smoothstep(.030,.0,c2)*.40*pr+smoothstep(.09,.0,c3)*.20;
          vec2 q=(vW.xz-par*.10)*2.6,bi=floor(q);float bu=smoothstep(.16,.10,length(fract(q)-.3-.4*h2(bi)))*step(.72,h2(bi+5.).x)*pr;
          vec3 eau=mix(vec3(.012,.055,.085),vec3(.05,.17,.21),g1.a);
          diffuseColor.rgb=mix(eau+vec3(.55,.68,.74)*cr+vec3(.30,.40,.44)*bu,vec3(.90,.93,.97),gN);diffuseColor.a=1.-smoothstep(.93,.99,vR+(g2.a-.5)*.05);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness+.12*texture2D(grain,vW.xz*.3).a,.85,gN);')
        .replace('#include <normal_fragment_maps>', 'vec2 rp=(texture2D(grain,vW.xz*.21).rg-.5)*.030+(texture2D(grain,vW.xz*1.3).rg-.5)*.030*exp(-length(vViewPosition)*.05);rp+=(texture2D(grain,vW.xz*.6).rg-.5)*.45*gN;normal=normalize((viewMatrix*vec4(rp.x,1.,rp.y,0.)).xyz);')
        .replace('#include <emissivemap_fragment>', `
          vec2 mu=vM.xy/vM.w+rp*vec2(.9,1.6);float F=.05+.95*pow(1.-clamp(V.y,0.,1.),4.2),lo=1.2+2.2*texture2D(grain,vW.xz*.05).a;
          vec3 re=texture2D(mir,mu).rgb*.45+(texture2DLodEXT(mir,mu+vec2(0.,.004),lo).rgb+texture2DLodEXT(mir,mu-vec2(0.,.004),lo).rgb)*.275;
          totalEmissiveRadiance+=re*min(F*1.25,1.)*(1.-gN)*(1.-.45*min(cr,1.));diffuseColor.rgb*=mix(1.-F*.8,1.,gN);`);
    };
    this.lac = new THREE.Mesh(g, mat); this.lac.receiveShadow = true; this.lac.frustumCulled = false; this.lac.visible = false; this.lac.renderOrder = 1; this.lacN = [n, m]; this.lacI = -1; this.scene.add(this.lac);
  }
  poseLac(k) {
    this.lacI = k; const [n, m] = this.lacN, P = this.lac.geometry.attributes.position, B = this.lac.geometry.attributes.bord, y = lacY(k) + GLACE; let v = 0;
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++, v++) { const a = i % n / n * Math.PI * 2, r = [0, .5, .8, .9, .96, 1][j], R = r * rive(k, a); P.setXYZ(v, lacX(k) + Math.cos(a) * R * LAC.rx, y, -(lacD(k) + Math.sin(a) * R * LAC.rz)); B.setX(v, r); } P.needsUpdate = B.needsUpdate = true;
  }
  reflet(cam, cacher, fin) { // la scène vue par une caméra symétrique, sous la glace
    const d = -cam.position.z, k = lacK(d + 40), e = lacD(k) - d; this.lac.visible = e > -75 && e < (this.A.snow ? 260 : 420); if (!this.lac.visible) return; if (this.lacI !== k) this.poseLac(k);
    const y = lacY(k) + GLACE, R = this.renderer, c = this.mCam, D = new V3(), U = new V3(0, 1, 0).applyQuaternion(cam.quaternion); if (cam.position.y < y + .1) return; cam.getWorldDirection(D);
    c.position.set(cam.position.x, 2 * y - cam.position.y, cam.position.z); c.up.set(-U.x, U.y, -U.z); D.y *= -1; c.lookAt(c.position.x + D.x, c.position.y + D.y, c.position.z + D.z); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.mMat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const q = R.domElement, w = Math.max(2, q.width * (fin ? .6 : .34) | 0), h = Math.max(2, q.height * (fin ? .6 : .34) | 0); if (this.miroir.width !== w || this.miroir.height !== h) this.miroir.setSize(w, h);
    const H = [this.lac, this.flakes, this.shadI, ...cacher], V = H.map(o => o.visible); H.forEach(o => o.visible = false); const au = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.setRenderTarget(this.miroir); R.render(this.scene, c); R.setRenderTarget(null); R.shadowMap.autoUpdate = au; H.forEach((o, i) => o.visible = V[i]);
  }

  /* ---------- Flocons et cristaux portés par le vent ---------- */
  makeFlakes() {
    const n = 1500, p = new Float32Array(n * 3), r = rng(21); for (let i = 0; i < n * 3; i++) p[i] = r();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.flakeU = { c: { value: new V3() }, off: { value: new V3() }, vel: { value: new V3() }, snow: { value: 0 }, map: { value: softTex }, px: { value: 800 }, haze: this.U.haze };
    this.flakes = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.flakeU,
      vertexShader: `uniform vec3 c,off;uniform float snow,px;varying float a;void main(){vec3 B=vec3(26.,16.,26.);vec3 p=mod(position*B+off-c,B)-B*.5+c;
        vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float d=-m.z;a=smoothstep(.6,2.,d)*(1.-smoothstep(8.,13.,d))*(snow>.5?.85:step(position.x,.12)*.5);gl_PointSize=px*(snow>.5?.055:.013)/max(d,.3);}`,
      fragmentShader: 'uniform sampler2D map;uniform vec3 haze;varying float a;void main(){float k=texture2D(map,gl_PointCoord).a*a;if(k<.01)discard;gl_FragColor=vec4(vec3(1.),k);\n#include <colorspace_fragment>\n}' }));
    this.flakes.frustumCulled = false; this.flakes.renderOrder = 6; this.scene.add(this.flakes);
  }

  /* ---------- Mise à jour ---------- */
  update(pos, cam, dt, time, budget = 1) {
    this.U.t.value = time; const L = 48, i0 = Math.floor((-pos.z - 60) / L), n = this.A.snow ? 9 : 17;
    let changed = false; for (const [i, c] of this.chunks) if (i < i0 || i >= i0 + n) { c.mesh.visible = false; this.free.push(c); this.chunks.delete(i); changed = true; }
    if (budget === 1) { let i = i0; while (i < i0 + n && this.chunks.has(i)) i++;
      if (i < i0 + n) { if (!this.cours || this.cours.i !== i) this.cours = { i, g: this.troncon(i) }; const q = this.cours.g.next(); if (q.done) { this.chunks.set(i, q.value); this.cours = null; changed = true; } } }
    else for (let i = i0; i < i0 + n && budget > 0; i++) if (!this.chunks.has(i)) { this.chunks.set(i, this.buildChunk(i)); budget--; changed = true; }
    if (changed || this.lastFill.distanceToSquared(pos) > 100) { this.lastFill.copy(pos); this.fill(pos.x, pos.z); }
    this.sky.position.copy(cam.position); this.mount.position.set(cam.position.x, cam.position.y - 40, cam.position.z);
    // ombre calée sur la grille de texels pour ne pas scintiller
    const t = this.sun.target.position, g = 124 / this.sun.shadow.mapSize.x * 4; t.set(Math.round(pos.x / g) * g, Math.round((pos.y - 9) / g) * g, Math.round((pos.z - 34) / g) * g);
    this.sun.position.copy(this.U.sunDir.value).multiplyScalar(200).add(t);
    // sièges
    const M = new THREE.Matrix4(), v = new V3(); let k = 0; const mv = time * .035;
    for (const sd of [-1, 1]) for (let j = 0; j < this.NC / 2; j++) { const o = (sd > 0 ? mv : -mv), s = this.p0 + ((((j * .33 + o - this.p0) % 9.9) + 9.9) % 9.9); this.cableAt(s, sd, v); M.makeRotationY(sd > 0 ? 0 : Math.PI); M.setPosition(v.x, v.y, v.z); for (const m of this.chairI) m.setMatrixAt(k, M); k++; }
    for (const m of this.chairI) m.instanceMatrix.needsUpdate = true;
    const F = this.flakeU; F.c.value.copy(cam.position); F.off.value.x += dt * (1.2 + Math.sin(time * .5)); F.off.value.y -= dt * (this.A.snow ? 1.7 : .35); F.off.value.z += dt * .5;
  }
  obstacles(z) { const i = Math.floor(-z / 48), a = []; for (const k of [i - 1, i, i + 1]) { const c = this.chunks.get(k); if (c) a.push(c); } return a; }
}
