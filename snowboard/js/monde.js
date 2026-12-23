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
let CX = false; // parcours de cross : sinueux, étroit, virages relevés, bosses
const axe = d => 45 * Math.sin(d * .0035) + 22 * Math.sin(d * .0081 + 2) - 20;
const pisteX = d => axe(d) + (CX ? 20 * smooth(50, 170, d) * Math.sin(d * .022) : 0);
const pisteW = d => CX ? 12 : 17 + 4 * Math.sin(d * .006);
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
const profil = d => { const s = pli(d); return -s * .30 + 14 * Math.sin(s * .0045) + 5 * Math.sin(s * .013 + 1); };
const lacY = k => profil(lacD(k));
const rive = (k, a) => 1 + .16 * noise(Math.cos(a) * 1.7 + k * 9 + 3, Math.sin(a) * 1.7);
function lacR(x, d) { // 1 sur la rive, moins à l'intérieur
  const k = lacK(d), v = (d - lacD(k)) / LAC.rz; if (Math.abs(v) > 1.9) return 9; const u = (x - lacX(k)) / LAC.rx; return Math.hypot(u, v) / rive(k, Math.atan2(v, u));
}
const surGlace = (x, d) => lacR(x, d) < .97;
const plaque = (x, d) => smooth(.36, .56, noise(x / 6 + 50, d / 17)) * smooth(-1, -4, Math.abs(x - pisteX(d)) - pisteW(d)) * smooth(60, 110, d);
function base(x, z) {
  const d = -z, R = lacR(x, d), k = R < 1.5 ? 1 - smooth(1, 1.5, R) : 0;
  return k === 1 ? lacY(lacK(d)) : k ? lerp(versant(x, z), lacY(lacK(d)), k) : versant(x, z);
}
function versant(x, z) {
  const d = -z;
  let y = profil(d);
  const o = x - pisteX(d), u = Math.abs(o) - pisteW(d);
  y += .33 * noise(x / 30, d / 30);
  if (CX) y += crossH(o, d);
  if (u > 0) {
    const t = smooth(0, 16, u);
    y += t * (2.6 * noise(x / 23 + 9, d / 27) + .75 * noise(x / 8, d / 9 + 40) + .8);
    y += o < 0 ? .30 * u * smooth(0, 30, u) + 6 * smooth(40, 160, u) * (noise(x / 70, d / 70) + .3)
               : -.10 * u * smooth(10, 60, u) - .0009 * u * u;
  }
  return y;
}
const KICK = { first: 240, every: 190, len: 10, half: 3.6, h: 1.75 };
function kicker(k) { const d = KICK.first + k * KICK.every; return { d, non: Math.abs(d - lacD(lacK(d))) < 95, x: pisteX(d) + (CX ? 0 : (hash(k, 3) - .5) * 14) }; }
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
    CIEL = this.U = { t: { value: 0 }, grain: { value: grainTexture() }, sunDir: { value: new V3() }, sunC: { value: new THREE.Color() }, haze: { value: new THREE.Color() }, zen: { value: new THREE.Color() }, cloud: { value: 0 } };
    GRAIN.value = this.U.grain.value;
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    const s = this.sun.shadow; s.mapSize.set(2048, 2048); Object.assign(s.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 420 }); s.bias = -.0006; s.normalBias = .05; s.radius = 3;
    this.hemi = new THREE.HemisphereLight(); scene.add(this.sun, this.sun.target, this.hemi);
    scene.fog = new THREE.FogExp2(0xffffff, .001);
    this.chunks = new Map(); this.free = []; this.lastFill = new V3(1e9, 0, 0);
    this.makeSky(); this.makeMountains(); this.makeSnow(); this.makeTrees(); this.makeProps(); this.makeLift(); this.makeLac(); this.makeFlakes();
    this.ambiance('beau');
  }

  parcours(cx) { // change de tracé : tout le relief est refait
    if (cx === CX) return; CX = cx; KICK.half = cx ? 8.5 : 3.6;
    for (const c of this.chunks.values()) { c.mesh.visible = false; this.free.push(c); } this.chunks.clear(); this.pyl.clear(); this.lastFill.x = 1e9; for (const K of this.kicks) K.k = -1;
  }
  ambiance(name) {
    const A = this.A = AMBIANCES[name], U = this.U;
    U.sunDir.value.set(...A.sun).normalize(); U.sunC.value.set(A.sunC); U.haze.value.set(A.haze); U.zen.value.set(A.zen); U.cloud.value = A.cloud;
    this.sun.color.set(A.sunC); this.sun.intensity = A.sunI; this.hemi.color.set(A.sky); this.hemi.groundColor.set(A.gnd); this.hemi.intensity = A.hemi;
    this.scene.fog.color.set(A.haze); this.scene.fog.density = A.fog; this.renderer.toneMappingExposure = A.exp;
    this.flakes.visible = true; this.flakeU.snow.value = A.snow; this.mount.visible = !A.snow;
    this.shadowMat.opacity = A.snow ? .10 : .42;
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
      fragmentShader: `varying vec3 v;uniform vec3 sunDir,sunC,haze,zen;uniform float cloud,t;uniform sampler2D grain;
      float n(vec2 p){return texture2D(grain,p).a;}
      void main(){vec3 d=normalize(v);float h=max(d.y,0.),s=max(dot(d,sunDir),0.);
        vec3 c=mix(haze,zen,1.-exp(-h*3.4));
        c+=sunC*(pow(s,6.)*.10+pow(s,60.)*.28+pow(s,900.)*1.6)*(1.-cloud*.6);
        c+=sunC*smoothstep(.99985,.99995,s)*20.*(1.-step(.95,cloud));
        vec2 p=d.xz/(h+.22);p+=t*.0006;
        float f=n(p*.045*vec2(1.,2.3))*.5+n(p*.11*vec2(1.,1.7)+.3)*.28+n(p*.27)*.14+n(p*.6)*.08;
        float k=smoothstep(.60-cloud*.2,.86-cloud*.18,f)*smoothstep(.02,.2,h)*.75;
        c=mix(c,mix(haze,vec3(1.),.55)+sunC*pow(s,4.)*.35,k*(1.-step(.95,cloud)));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
    this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.scene.add(this.sky);
  }

  /* ---------- Chaîne de montagnes et mer de nuages ---------- */
  makeMountains() {
    const A = 560, R = 84, pos = new Float32Array((A + 1) * R * 3), idx = [];
    const ridge = (x, y) => { let s = 0, a = 1, w = 1, f = 1; for (let i = 0; i < 7; i++) { let n = 1 - Math.abs(noise(x * f + i * 17, y * f - i * 9)); n *= n; s += n * a * w; w = clamp(n * 1.7, 0, 1); a *= .43; f *= 2.05; } return s; };
    for (let j = 0; j < R; j++) for (let i = 0; i <= A; i++) {
      const a = (i % A) / A * Math.PI * 2, r = 1500 * Math.pow(4.4, j / (R - 1)), x = Math.sin(a) * r, z = -Math.cos(a) * r, k = (j * (A + 1) + i) * 3;
      const env = smooth(1500, 3600, r) * (1 - .35 * smooth(5200, 6600, r));
      const h = -780 + env * (ridge(x / 2900 + 3, z / 2900 + 8) * 900 - 120) + env * 520 * noise(x / 3000, z / 3000 + 5);
      pos[k] = x; pos[k + 1] = h; pos[k + 2] = z;
      if (j && i) { const c = j * (A + 1) + i, b = c - A - 1; idx.push(b - 1, c - 1, b, b, c - 1, c); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    this.mount = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: false, uniforms: this.U,
      vertexShader: 'varying vec3 p,n;void main(){p=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p,n;uniform vec3 sunDir,sunC,haze,zen;uniform sampler2D grain;uniform float t;
      void main(){vec3 N=normalize(n);if(N.y<0.)N=-N;
        vec4 a=texture2D(grain,p.xz*.0011),b=texture2D(grain,vec2(p.x+p.z*.6,p.y*1.1-p.z*.5)*.0036),c=texture2D(grain,p.xz*.0055);
        N=normalize(N+vec3(a.r-.5,0.,a.g-.5)*.9+vec3(c.r-.5,0.,c.g-.5)*.7);
        float snow=smoothstep(.50,.66,N.y+(b.a-.5)*.45+(a.a-.5)*.2);
        vec3 rock=mix(vec3(.10,.105,.125),vec3(.27,.25,.245),b.a);
        vec3 alb=mix(rock,vec3(.90,.93,.97),snow);
        float l=max(dot(N,sunDir),0.);l*=smoothstep(-.05,.25,dot(normalize(n)*sign(n.y),sunDir)+.1);
        vec3 col=alb*(sunC*l*1.05+mix(haze,zen,.55)*.42);
        float dist=length(p.xz);
        vec3 H=mix(haze,zen,.16);
        col=mix(col,H,1.-exp(-dist*.000165));
        float m=texture2D(grain,p.xz*.00022+t*.0004).a+texture2D(grain,p.xz*.0009-t*.0006).a*.4;
        float sea=1.-smoothstep(-520.,-120.,p.y-(m-.7)*330.);
        vec3 cl=mix(haze,vec3(1.),.4)*(.82+.25*m);
        col=mix(col,mix(cl,haze,smoothstep(1800.,5200.,dist)),sea);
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
      Object.assign(sh.uniforms, { grain: this.U.grain, sunDir: this.U.sunDir, sunC: this.U.sunC, haze: this.U.haze, zen: this.U.zen });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 piste;varying vec3 vP;varying vec3 vW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=piste;vW=position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vP;varying vec3 vW;uniform sampler2D grain;uniform vec3 sunDir,sunC,haze,zen;float gEdge,gRut,gGl;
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
          diffuseColor.rgb*=.94+.12*(texture2D(grain,vW.xz*.006).a);`)
        .replace('#include <emissivemap_fragment>', `
          vec3 vd=normalize(cameraPosition-vW);
          vec3 nv=normalize(normal),rv=reflect(-normalize(vViewPosition),nv);float ry=(vec4(rv,0.)*viewMatrix).y;
          float ff=.05+.95*pow(1.-clamp(dot(nv,normalize(vViewPosition)),0.,1.),4.);
          totalEmissiveRadiance+=mix(haze,zen,1.-exp(-max(ry,0.)*2.6))*ff*gGl*.85;
          float dv=length(vViewPosition);vec3 Hs=normalize(vd+sunDir);
          totalEmissiveRadiance+=sunC*(cristaux(vW.xz,Hs,70.)*5.*exp(-dv*.16)+cristaux(vW.xz+3.7,Hs,22.)*3.2*exp(-dv*.05)+cristaux(vW.xz+9.1,Hs,7.)*2.*exp(-dv*.018)*smoothstep(6.,16.,dv))*(1.-gGl);
          totalEmissiveRadiance+=sunC*vec3(.75,.88,1.)*pow(max(dot(-vd,sunDir),0.),5.)*.10*diffuseColor.rgb;   // lumière qui traverse la neige à contre-jour`);
    };
    // Colonnes serrées sur la piste, espacées au loin
    this.cols = []; for (let o = 0; o < 30; o += 1) this.cols.push(o); for (let o = 30, s = 1.2; o < 420; o += s, s *= 1.09) this.cols.push(o);
    this.cols = [...this.cols.slice(1).map(v => -v).reverse(), ...this.cols];
  }
  buildChunk(i) {
    const L = 48, rows = 36, C = this.cols, nc = C.length, n = (rows + 1) * nc;
    const c = this.free.pop() || (() => {
      const g = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['piste', 3]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s));
      const ix = []; for (let r = 0; r < rows; r++) for (let k = 0; k < nc - 1; k++) { const a = r * nc + k, b = a + nc; ix.push(a, a + 1, b, a + 1, b + 1, b); }
      g.setIndex(ix); const m = new THREE.Mesh(g, this.snowMat); m.receiveShadow = true; this.scene.add(m); return { mesh: m };
    })();
    const g = c.mesh.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, Q = g.attributes.piste.array, t = new V3();
    for (let r = 0, v = 0; r <= rows; r++) {
      const d = i * L + r * L / rows, px = pisteX(d), w = pisteW(d);
      for (let k = 0; k < nc; k++, v++) {
        const x = px + C[k]; P[v * 3] = x; P[v * 3 + 1] = base(x, -d); P[v * 3 + 2] = -d;
        normalAt(x, -d, t, base); N[v * 3] = t.x; N[v * 3 + 1] = t.y; N[v * 3 + 2] = t.z; Q[v * 3] = C[k]; Q[v * 3 + 1] = Math.abs(C[k]) - w; Q[v * 3 + 2] = plaque(x, d);
      }
    }
    for (const k of ['position', 'normal', 'piste']) g.attributes[k].needsUpdate = true;
    g.computeBoundingSphere(); c.mesh.visible = true;
    // Végétation et rochers, toujours identiques pour un même tronçon
    const R = rng(i * 31 + 977); c.trees = []; c.rocks = [];
    for (let k = 0; k < 150; k++) {
      const d = (i + R()) * L, side = R() < .55 ? -1 : 1, u = 5 + Math.pow(R(), 1.35) * 150, o = side * (pisteW(d) + u), x = pisteX(d) + o, clump = noise(x / 38, d / 38);
      const keep = R(), s = .62 + R() * .75, a = R() * 6.28, tint = .8 + R() * .35;
      if (clump < -.12 + (u < 16 ? .28 : 0) || keep > .85) continue;
      if (Math.abs(x - liftX(d)) < 6.5 || lacR(x, d) < 1.22) continue;   // couloir du télésiège
      if (d < 40 && u < 25 || CX && u < 9) continue;
      c.trees.push({ x, z: -d, y: base(x, -d) - .25, s, a, tint });
    }
    for (let k = 0; k < 7; k++) {
      const d = (i + R()) * L, side = R() < .5 ? -1 : 1, u = 7 + R() * 70, x = pisteX(d) + side * (pisteW(d) + u), s = .5 + R() * R() * 2.4, a = R() * 6;
      if (Math.abs(x - liftX(d)) < 6.5 || lacR(x, d) < 1.15) continue;
      c.rocks.push({ x, z: -d, y: base(x, -d) - s * .22, s, a });
    }
    return c;
  }

  /* ---------- Sapins ---------- */
  makeTrees() {
    const branch = canvasTex(256, 256, (c, W, H) => { // x : du tronc vers la pointe ; y : 0 arête centrale, H bord
      const r = rng(5); c.lineCap = 'round';
      const twig = (x, y, len, ang, snow) => {
        for (let i = 0; i < len; i += 1.6) {
          const px = x + Math.cos(ang) * i, py = y + Math.sin(ang) * i, l = 13 * (1 - i / len * .55);
          for (const s of [-1, 1]) { const b = ang + s * (.75 + r() * .4); c.strokeStyle = `hsl(${128 + r() * 34},${22 + r() * 18}%,${8 + r() * 13}%)`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); c.stroke(); }
        }
        if (snow) for (let i = 3; i < len * .93; i += 4) { if (r() < .22) continue; const px = x + Math.cos(ang) * i, py = y + Math.sin(ang) * i, q = (5 + r() * r() * 15) * (1 - i / len * .45); const l = 84 + r() * 14; c.fillStyle = `hsla(212,28%,${l}%,.95)`; c.beginPath(); c.ellipse(px + r() * 14 - 7, py + r() * 14 - 7, q * 1.1, q * .85, r() * 3, 0, 7); c.fill(); }
      };
      for (let x = 14; x < W - 40; x += 13) twig(x, 4, (H - 30) * (1 - x / W * .72) * (.75 + r() * .25), 1.05 + r() * .25, r() < .66);
      twig(0, 4, W - 14, .02, true);
    });
    const P = [], N = [], T = [], C = [], I = [], r = rng(3), H = 11;
    const quad = (a, b, c, d, ua, ub, cen, tone) => { // a,b sur l'arête ; c,d au bord
      const k = P.length / 3; for (const [p, u, v] of [[a, ua, 1], [b, ub, 1], [c, ua, 0], [d, ub, 0]]) { P.push(p.x, p.y, p.z); const n = new V3(p.x - cen.x, 0, p.z - cen.z).normalize().multiplyScalar(.75).add(new V3(0, .75, 0)).normalize(); N.push(n.x, n.y, n.z); T.push(u, v); const q = tone * (.55 + .45 * u); C.push(q, q, q); }
      I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    };
    const layers = 21;
    for (let l = 0; l < layers; l++) {
      const f = l / (layers - 1), y = .9 + f * (H - 1.7), len = (2.55 * Math.pow(1 - f, .82) + .34), nb = f > .9 ? 4 : f > .6 ? 5 : 6;
      for (let b = 0; b < nb; b++) {
        const a = (b + r() * .55) / nb * 6.283 + l * 1.9, L = len * (.78 + r() * .34), dir = new V3(Math.cos(a), 0, Math.sin(a)), sd = new V3(-dir.z, 0, dir.x);
        const dr = lerp(.52, -.25, f * f) * L, wd = L * .52 + .1, y0 = y + r() * .25, pt = (t, s) => new V3(dir.x * L * t + sd.x * wd * s, y0 - dr * t * t * .9 - Math.abs(s) * wd * .55 + (t > .7 ? .07 * L : 0), dir.z * L * t + sd.z * wd * s);
        for (const s of [-1, 1]) for (const [t0, t1] of [[0, .55], [.55, 1]]) quad(pt(t0, 0), pt(t1, 0), pt(t0, s), pt(t1, s), t0, t1, { x: 0, z: 0 }, .75 + .25 * f);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
    const sway = this.U.t, leaf = new THREE.MeshLambertMaterial({ map: branch, vertexColors: true, alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide });
    // double face : garder la même normale des deux côtés pour un éclairage doux
    leaf.onBeforeCompile = sh => { sh.uniforms.vt = sway; sh.vertexShader = 'uniform float vt;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3].x+instanceMatrix[3].z;transformed.xz+=vec2(sin(vt*1.4+ph),cos(vt*1.1+ph))*.0035*position.y*(.4+.12*position.y);\n#endif'); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
    const trunk = new THREE.CylinderGeometry(.05, .2, H - 1, 7); trunk.translate(0, (H - 1) / 2 - .2, 0);
    const bark = new THREE.MeshLambertMaterial({ color: 0x3a2c22 });
    this.NT = 150; this.leafI = new THREE.InstancedMesh(g, leaf, this.NT); this.trunkI = new THREE.InstancedMesh(trunk, bark, this.NT);
    for (const m of [this.leafI, this.trunkI]) { m.castShadow = true; m.frustumCulled = false; this.scene.add(m); } this.leafI.receiveShadow = true;

    // Silhouette lointaine : le vrai sapin photographié dans une texture
    const rt = new THREE.WebGLRenderTarget(256, 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 });
    const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-3, 3, 11.6, -.4, .1, 30); cam.position.set(0, 0, 12);
    const t1 = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: branch, vertexColors: true, alphaTest: .42, side: THREE.DoubleSide })); sc.add(t1, new THREE.Mesh(trunk, new THREE.MeshBasicMaterial({ color: 0x3a2c22 })));
    const old = new THREE.Color(), oa = this.renderer.getClearAlpha(); this.renderer.getClearColor(old); this.renderer.setClearColor(0x2a3a38, 0); this.renderer.setRenderTarget(rt); this.renderer.render(sc, cam); this.renderer.setRenderTarget(null); this.renderer.setClearColor(old, oa);
    const card = new THREE.BufferGeometry(), p = [], n = [], u = [], ix = [];
    for (const a of [0, 1.05, 2.1]) { const k = p.length / 3, x = Math.cos(a) * 3, z = Math.sin(a) * 3; p.push(-x, -.4, -z, x, -.4, z, -x, 11.6, -z, x, 11.6, z); for (let i = 0; i < 4; i++) n.push(0, .8, .2); u.push(0, 0, 1, 0, 0, 1, 1, 1); ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    card.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); card.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); card.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); card.setIndex(ix);
    const far = new THREE.MeshLambertMaterial({ map: rt.texture, alphaTest: .38, alphaToCoverage: true, color: 0xb4bcc0, side: THREE.DoubleSide }); far.onBeforeCompile = leaf.onBeforeCompile;
    this.NF = 1900; this.farI = new THREE.InstancedMesh(card, far, this.NF); this.farI.frustumCulled = false; this.scene.add(this.farI);
    // Ombres portées des sapins lointains, plaquées sur la neige
    const sg = new THREE.PlaneGeometry(6, 12); sg.translate(0, 5.6, 0); sg.rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({ map: rt.texture, color: 0x000000, transparent: true, opacity: .4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.shadowMat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb=vec3(.10,.17,.33);diffuseColor.a*=texture2D(map,vMapUv).a;'); };
    this.shadI = new THREE.InstancedMesh(sg, this.shadowMat, this.NF); this.shadI.frustumCulled = false; this.shadI.renderOrder = 1; this.scene.add(this.shadI);
  }

  /* ---------- Rochers, jalons, tremplins ---------- */
  makeProps() {
    const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, v = new V3(), col = [];
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + .34 * noise(v.x * 1.3 + 5, v.y * 1.3 + v.z * 1.7) + .15 * noise(v.x * 3.4 + v.z * 2, v.y * 3.4 + 2) + .05 * noise(v.x * 9, v.y * 9 + v.z * 7); v.multiplyScalar(k); v.y *= .72; p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); const nn = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const s = smooth(.42, .72, nn.getY(i) + .25 * noise(p.getX(i) * 4, p.getZ(i) * 4)), q = .16 + .09 * noise(p.getX(i) * 6, p.getY(i) * 6); col.push(lerp(q * 1.05, .9, s), lerp(q, .93, s), lerp(q * .98, .98, s)); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.rockI = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), 130);
    // jalons de piste bleue : mât et disque
    const pole = new THREE.CylinderGeometry(.03, .03, 2, 6); pole.translate(0, 1, 0);
    const top = new THREE.CylinderGeometry(.034, .034, .4, 6); top.translate(0, 1.82, 0);
    const disc = new THREE.CylinderGeometry(.2, .2, .03, 20); disc.rotateX(Math.PI / 2); disc.translate(0, 1.5, .04);
    const mk = (geo, c, n) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: c, roughness: .6 }), n); return m; };
    this.poleI = mk(pole, 0x1d4f9e, 60); this.topI = mk(top, 0xf26a1b, 60); this.discI = mk(disc, 0x1459b8, 60);
    for (const m of [this.rockI, this.poleI, this.topI, this.discI]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); }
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

  /* ---------- Télésiège ---------- */
  makeLift() {
    const steel = new THREE.MeshStandardMaterial({ color: 0x79838c, roughness: .5, metalness: .6 }), dark = new THREE.MeshStandardMaterial({ color: 0x1c2126, roughness: .7 });
    const T = new THREE.CylinderGeometry(.22, .34, 13, 14); T.translate(0, 5.5, 0); const B = new THREE.BoxGeometry(6.4, .3, .34); B.translate(0, 11.8, 0);
    const W = new THREE.BoxGeometry(.18, .3, 2.6); this.NP = 12;
    this.towI = new THREE.InstancedMesh(T, steel, this.NP); this.barI = new THREE.InstancedMesh(B, steel, this.NP); this.whI = new THREE.InstancedMesh(W, dark, this.NP * 2);
    const hang = new THREE.CylinderGeometry(.035, .035, 2.6, 6); hang.translate(0, -1.3, 0);
    const seat = new THREE.BoxGeometry(2.1, .1, .5); seat.translate(0, -2.75, 0); const back = new THREE.BoxGeometry(2.1, .55, .07); back.translate(0, -2.42, .27);
    const foot = new THREE.CylinderGeometry(.025, .025, 1.9, 6); foot.rotateZ(Math.PI / 2); foot.translate(0, -3.25, -.35);
    this.NC = 60; this.chairI = [[hang, steel], [seat, dark], [back, dark], [foot, steel]].map(([g, m]) => new THREE.InstancedMesh(g, m, this.NC));
    this.cable = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x20262b })); this.cable.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.NP * 2 * 8 * 6), 3)); this.cable.frustumCulled = false; this.scene.add(this.cable);
    for (const m of [this.towI, this.barI, this.whI, ...this.chairI]) { m.castShadow = true; m.frustumCulled = false; this.scene.add(m); }
    this.pyl = new Map();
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
  fill(cx, cz) {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new V3(), s = new V3(), c = new THREE.Color(), n = new V3(), X = new V3(), Y = new V3(), Z = new V3(), S = this.U.sunDir.value;
    const all = []; for (const k of this.chunks.values()) for (const t of k.trees) { t.q = (t.x - cx) ** 2 + (t.z - cz) ** 2; if (t.z < cz + 40) all.push(t); }
    all.sort((a, b) => a.q - b.q); let a = 0, f = 0; const near = this.quality ? 62 : 42;
    for (const t of all) {
      M.compose(p.set(t.x, t.y, t.z), q.setFromEuler(e.set(0, t.a, 0)), s.set(t.s, t.s, t.s)); c.setScalar(t.tint);
      if (a < this.NT && t.q < near * near) { this.leafI.setMatrixAt(a, M); this.leafI.setColorAt(a, c); this.trunkI.setMatrixAt(a++, M); }
      else if (f < this.NF) {
        this.farI.setMatrixAt(f, M); this.farI.setColorAt(f, c);
        normalAt(t.x, t.z, n, base); Z.copy(S).addScaledVector(n, -S.dot(n)); const l = Math.min(Z.length() / Math.max(S.dot(n), .12), 3); Z.normalize(); X.crossVectors(n, Z);
        M.makeBasis(X.multiplyScalar(t.s), Y.copy(n), Z.multiplyScalar(t.s * l)); M.setPosition(t.x + n.x * .1, t.y + .3, t.z + n.z * .1); this.shadI.setMatrixAt(f++, M);
      }
    }
    this.leafI.count = this.trunkI.count = a; this.farI.count = f; this.shadI.count = f;
    let r = 0; for (const k of this.chunks.values()) for (const o of k.rocks) if (r < 130) { M.compose(p.set(o.x, o.y, o.z), q.setFromEuler(e.set(0, o.a, 0)), s.setScalar(o.s)); this.rockI.setMatrixAt(r++, M); } this.rockI.count = r;
    let b = 0; const d0 = Math.max(0, Math.floor((-cz - 25) / 30));
    for (let i = d0; i < d0 + 26; i++) for (const sd of [-1, 1]) { const d = i * 30 + 8, x = pisteX(d) + sd * (pisteW(d) + .6); M.makeTranslation(x, base(x, -d) - .15, -d); for (const m of [this.poleI, this.topI, this.discI]) m.setMatrixAt(b, M); b++; }
    for (const m of [this.poleI, this.topI, this.discI]) m.count = b;
    const kk = Math.max(0, Math.ceil((-cz - KICK.first - 15) / KICK.every)); for (let i = 0; i < 3; i++) { const want = kk + i, K = this.kicks[want % 3]; if (K.k !== want) this.placeKick(K, want); }
    const p0 = this.p0 = Math.floor((-cz - 60) / 72), C = this.cable.geometry.attributes.position, A1 = new V3(); let v = 0, w = 0;
    for (let i = 0; i < this.NP; i++) {
      const o = this.pylon(p0 + i); M.makeTranslation(o.x, o.y, o.z); this.towI.setMatrixAt(i, M); this.barI.setMatrixAt(i, M);
      for (const sd of [-1, 1]) { M.makeTranslation(o.x + sd * 2.9, o.y + 12.05, o.z); this.whI.setMatrixAt(w++, M); for (let j = 0; j < 8; j++) { this.cableAt(p0 + i + j / 8, sd, A1); C.setXYZ(v++, A1.x, A1.y, A1.z); this.cableAt(p0 + i + (j + 1) / 8 - 1e-6, sd, A1); C.setXYZ(v++, A1.x, A1.y, A1.z); } }
    }
    C.needsUpdate = true;
    for (const m of [this.leafI, this.trunkI, this.farI, this.shadI, this.rockI, this.poleI, this.topI, this.discI, this.towI, this.barI, this.whI]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  update(pos, cam, dt, time, budget = 1) {
    this.U.t.value = time; const L = 48, i0 = Math.floor((-pos.z - 60) / L), n = this.A.snow ? 9 : 17;
    let changed = false; for (const [i, c] of this.chunks) if (i < i0 || i >= i0 + n) { c.mesh.visible = false; this.free.push(c); this.chunks.delete(i); changed = true; }
    for (let i = i0; i < i0 + n && budget > 0; i++) if (!this.chunks.has(i)) { this.chunks.set(i, this.buildChunk(i)); budget--; changed = true; }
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
