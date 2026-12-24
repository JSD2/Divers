/* Le jeu : capteurs, physique, caméra, traces, gerbes de neige, son, affichage. */
const $ = id => document.getElementById(id), G = 9.81;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('versant.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('versant.' + k, JSON.stringify(v)); } catch { } } };

/* ---------- Pilotage ---------- */
const input = {
  steer: 0, pitch: 0, jump: false, keys: {}, touch: null, motion: false, raw: 0, rawP: 0, zeroP: null, zeroS: 0, seen: 0, seenO: 0, sens: 1,
  // Vecteur « haut » exprimé dans le repère de l'écran : insensible à la façon de tenir le téléphone
  onOri(e) {
    if (e.beta == null || e.gamma == null) return;
    const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
    input.seenO = performance.now(); input.haut(-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g));
  },
  haut(x, y, z) {
    const a = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180, sx = x * Math.cos(a) - y * Math.sin(a), sy = x * Math.sin(a) + y * Math.cos(a);
    input.seen = performance.now(); input.raw = Math.asin(clamp(-sx, -1, 1)); input.rawP = Math.atan2(z, sy); if (input.zeroP === null) input.calibrate();
  },
  calibrate() { input.zeroP = input.rawP; input.zeroS = clamp(input.raw, -.2, .2); },
  read(dt) {
    let s = 0, p = 0; const K = input.keys;
    if (input.motion) {
      const r = (input.raw - input.zeroS) / (.44 / input.sens), a = Math.max(0, Math.abs(r) - .05); s = Math.sign(r) * Math.min(1, Math.pow(a, 1.15));
      let q = input.rawP - input.zeroP; q = Math.atan2(Math.sin(q), Math.cos(q)); p = clamp(Math.sign(q) * Math.max(0, Math.abs(q) - .16) / .32, -1, 1);
    }
    if (input.touch) { s = clamp((input.touch.x - input.touch.x0) / (Math.min(innerWidth, 700) * .24), -1, 1); p = clamp((input.touch.y0 - input.touch.y - 30) / 90, 0, 1) - clamp((input.touch.y - input.touch.y0 - 30) / 90, 0, 1); }
    if (K.ArrowLeft || K.KeyA || K.KeyQ) s = -1; if (K.ArrowRight || K.KeyD) s = 1; if (K.ArrowUp || K.KeyW || K.KeyZ) p = 1; if (K.ArrowDown || K.KeyS) p = -1;
    const k = 1 - Math.exp(-dt * (input.motion ? 14 : 6)); input.steer += (s - input.steer) * k; input.pitch += (p - input.pitch) * k;
  }
};
let motionPerm = null; // autorisation demandée par la page hôte, quand il y en a une
window.claude?.use?.('permissions').then(p => motionPerm = p).catch(() => { });
const enCadre = (() => { try { return self !== top; } catch { return true; } })(), iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
// Secours : certains navigateurs livrent l'accéléromètre mais pas l'orientation
input.onAcc = e => { const g = e.accelerationIncludingGravity; if (!g || g.x == null || performance.now() - input.seenO < 400) return; const s = (iOS ? -1 : 1) / (Math.hypot(g.x, g.y, g.z) || 1), k = .18, G = input.g ||= [g.x * s, g.y * s, g.z * s]; G[0] += (g.x * s - G[0]) * k; G[1] += (g.y * s - G[1]) * k; G[2] += (g.z * s - G[2]) * k; input.haut(...G); };
async function enableMotion() { // renvoie '' si tout va bien, sinon l'explication à afficher
  const app = 'Aucun signal des capteurs. L’app Claude ne les transmet pas : il faut ouvrir le jeu dans Safari ou Chrome.';
  const O = window.DeviceOrientationEvent, M = window.DeviceMotionEvent; if (!O && !M) return 'Cet appareil n’a pas de capteur de mouvement.'; if (!isSecureContext) return 'Les capteurs exigent une adresse en https.';
  const ask = async () => { let r = 'granted'; for (const E of [M, O]) if (E?.requestPermission) r = await E.requestPermission(); return r; };
  let hote = null, res = null; try { hote = await motionPerm?.state?.('motion'); } catch { } hote = hote?.state ?? hote;
  if (motionPerm?.request && hote !== 'granted' && hote !== 'unavailable') { try { await motionPerm.request(['motion']); } catch { return 'L’accès aux mouvements a été refusé sur cette page. Rechargez-la et acceptez la demande.'; } }
  try { res = await ask(); } catch { res = 'geste'; }
  addEventListener('deviceorientation', input.onOri); addEventListener('devicemotion', input.onAcc); const t = performance.now();
  while (performance.now() - t < 1300) { await new Promise(r => setTimeout(r, 60)); if (input.seen > t) return ''; }
  removeEventListener('deviceorientation', input.onOri); removeEventListener('devicemotion', input.onAcc);
  if (hote === 'unavailable') return app;
  if (res === 'geste') return enCadre && !motionPerm ? app : 'Touchez encore une fois « Inclinaison » pour confirmer.';
  if (res === 'denied') return iOS ? 'Safari a refusé l’accès aux mouvements. Fermez l’onglet, rouvrez le lien, puis choisissez « Autoriser ».' : 'Accès refusé. Dans Chrome : Paramètres du site, Capteurs de mouvement, Autoriser.';
  return app;
}

/* ---------- Rendu réaliste : éblouissement, flou de vitesse, étalonnage ---------- */
class Rendu {
  constructor(r) {
    this.r = r; const T = (n, d) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: n, depthBuffer: d }); this.a = T(4, true); this.b = T(0, false); this.c = T(0, false); this.d = T(0, false); this.e = T(0, false);
    const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', M = (f, U) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 u;' + f, uniforms: U, depthTest: false, depthWrite: false });
    this.bright = M('uniform sampler2D t;uniform vec2 p;void main(){vec3 s=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,mod(float(i),2.)*2.-1.);vec3 c=min(texture2D(t,u+o*p).rgb,vec3(12.));float l=max(c.r,max(c.g,c.b));s+=c*smoothstep(.95,2.2,l);}gl_FragColor=vec4(s*.25,1.);}', { t: { value: null }, p: { value: new THREE.Vector2() } });
    this.blur = M('uniform sampler2D t;uniform vec2 p;void main(){vec3 s=texture2D(t,u).rgb*.196;s+=(texture2D(t,u+p*1.41).rgb+texture2D(t,u-p*1.41).rgb)*.297;s+=(texture2D(t,u+p*3.29).rgb+texture2D(t,u-p*3.29).rgb)*.095;s+=(texture2D(t,u+p*5.2).rgb+texture2D(t,u-p*5.2).rgb)*.010;gl_FragColor=vec4(s,1.);}', { t: { value: null }, p: { value: new THREE.Vector2() } });
    this.fin = M(`uniform sampler2D t,b1,b2;uniform float v,n;uniform vec2 c;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 q=u-c;float r=length(q*vec2(1.,.85)),m=smoothstep(.16,.62,r)*v;vec3 s=vec3(0.);float j=h(gl_FragCoord.xy+n)-.5;
        if(m>.001){for(int i=0;i<8;i++)s+=texture2D(t,u-q*m*.085*((float(i)+j)/8.)).rgb;s/=8.;}else s=texture2D(t,u).rgb;
        s+=texture2D(b1,u).rgb*.30+texture2D(b2,u).rgb*.42;
        gl_FragColor=vec4(s,1.);
        #include <tonemapping_fragment>
        vec3 g=gl_FragColor.rgb;float l=dot(g,vec3(.2126,.7152,.0722));
        g=mix(vec3(l),g,1.10);g=mix(g,g*g*(3.-2.*g),.34);g*=mix(vec3(.965,.99,1.05),vec3(1.025,1.005,.975),smoothstep(.1,.8,l));
        g*=1.-.30*smoothstep(.45,.95,length((u-.5)*vec2(1.,1.05)));
        gl_FragColor.rgb=max(g,0.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=j*.012;}`, { t: { value: this.a.texture }, b1: { value: this.c.texture }, b2: { value: this.e.texture }, v: { value: 0 }, n: { value: 0 }, c: { value: new THREE.Vector2(.5, .5) } });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.fin); this.q.frustumCulled = false; this.cam = new THREE.Camera(); this.sc = new THREE.Scene(); this.sc.add(this.q);
  }
  size(w, h) { this.a.setSize(w, h); const S = (t, k) => t.setSize(Math.max(2, w / k | 0), Math.max(2, h / k | 0)); S(this.b, 4); S(this.c, 4); S(this.d, 16); S(this.e, 16); }
  pass(m, src, dst, x = 0, y = 0) { this.q.material = m; if (src) { m.uniforms.t.value = src.texture; m.uniforms.p.value.set(x / src.width, y / src.height); } this.r.setRenderTarget(dst); this.r.render(this.sc, this.cam); }
  dessine(s, cam, v, t) {
    const r = this.r; r.setRenderTarget(this.a); r.render(s, cam); r.shadowMap.autoUpdate = false;
    this.pass(this.bright, this.a, this.b, 1, 1); this.pass(this.blur, this.b, this.c, 1, 0); this.pass(this.blur, this.c, this.b, 0, 1); this.pass(this.blur, this.b, this.c, .6, .6);
    this.pass(this.blur, this.c, this.d, 2, 0); this.pass(this.blur, this.d, this.e, 0, 1); this.pass(this.blur, this.e, this.d, 1, 0); this.pass(this.blur, this.d, this.e, 0, 1);
    this.fin.uniforms.v.value = v; this.fin.uniforms.n.value = t % 7; this.pass(this.fin, null, null); r.shadowMap.autoUpdate = true;
  }
}

/* ---------- Son : vent, carre, chocs ---------- */
const son = {
  ctx: null, on: store.get('son', true),
  start() {
    if (this.ctx) return this.ctx.resume(); const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A(), n = c.sampleRate * 3, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; l = .86 * l + .14 * w; d[i] = l * 1.7 + w * .25; }
    this.buf = b; this.out = c.createGain(); this.out.gain.value = this.on ? .8 : 0; this.out.connect(c.destination);
    const v = (type, f, q) => { const s = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = Math.random(); s.loopEnd = 3; F.type = type; F.frequency.value = f; F.Q.value = q; g.gain.value = 0; s.connect(F).connect(g).connect(this.out); s.start(); return { F, g }; };
    const mer = v('lowpass', 480, .4); this.mer = (g, f) => { this.set(mer.g.gain, g); this.set(mer.F.frequency, f); };
    this.wind = v('bandpass', 400, .6); this.glide = v('highpass', 2600, .3); this.carve = v('bandpass', 1300, .5);
  },
  set(x, k) { x.setTargetAtTime(k, this.ctx.currentTime, .06); },
  update(v, skid, air, powder) { if (!this.ctx) return; const s = v / 25; this.set(this.wind.g.gain, Math.min(.9, s * s * .75)); this.set(this.wind.F.frequency, 260 + s * 620); this.set(this.glide.g.gain, air ? 0 : Math.min(.16, s * .13) * (1 - powder * .6)); this.set(this.carve.g.gain, air ? 0 : Math.min(1, skid) * Math.min(1, s * 1.8) * .75); this.set(this.carve.F.frequency, jeu.glace > .5 ? 2900 : powder ? 560 : 1000 + s * 900); },
  hit(a, f) { if (!this.ctx) return; const c = this.ctx, s = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = this.buf; F.type = 'lowpass'; F.frequency.value = f; g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(.001, t + .4); s.connect(F).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + .45); },
  toggle() { this.on = !this.on; store.set('son', this.on); if (this.ctx) this.set(this.out.gain, this.on ? .8 : 0); return this.on; }
};

/* ---------- Gerbes de neige ---------- */
class Spray {
  constructor(scene, monde) {
    const n = this.n = 2400, g = this.g = new THREE.BufferGeometry(); this.i = 0; this.v = new Float32Array(n * 3); this.l = new Float32Array(n); this.L = new Float32Array(n).fill(1); this.s = new Float32Array(n); this.a = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-1e5), 3)); g.setAttribute('q', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    this.u = { map: { value: softTex }, px: { value: 800 }, sunC: monde.U.sunC, haze: monde.U.haze, grain: monde.U.grain };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: 'attribute vec2 q;uniform float px;varying float a,r;void main(){vec4 m=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;a=q.y*smoothstep(.3,1.3,-m.z);r=fract(q.x*917.);gl_PointSize=min(px*q.x/max(-m.z,.2),420.);}',
      fragmentShader: `uniform sampler2D map,grain;uniform vec3 sunC,haze;varying float a,r;void main(){vec2 u=gl_PointCoord;float k=texture2D(map,u).a*a*(.45+1.1*texture2D(grain,u*.22+r).a);if(k<.008)discard;
        vec3 c=mix(haze*vec3(.62,.70,.84),.6+sunC*.55,smoothstep(.85,.15,u.y+(texture2D(grain,u*.3+r).a-.5)*.7));gl_FragColor=vec4(c,min(k,1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); this.m.frustumCulled = false; this.m.renderOrder = 5; scene.add(this.m);
  }
  emit(x, y, z, vx, vy, vz, size, life, alpha) { const i = this.i = (this.i + 1) % this.n, P = this.g.attributes.position.array; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz; this.l[i] = this.L[i] = life; this.s[i] = size; this.a[i] = alpha; }
  update(dt) {
    const P = this.g.attributes.position.array, Q = this.g.attributes.q.array;
    for (let i = 0; i < this.n; i++) { if (this.l[i] <= 0) { Q[i * 2 + 1] = 0; continue; } this.l[i] -= dt; const f = Math.max(0, this.l[i] / this.L[i]), light = this.s[i] > .12, k = Math.exp(-dt * (light ? 2.6 : .7)); for (let c = 0; c < 3; c++) { this.v[i * 3 + c] *= k; } this.v[i * 3 + 1] -= dt * (light ? 1.5 : 7); for (let c = 0; c < 3; c++) P[i * 3 + c] += this.v[i * 3 + c] * dt; Q[i * 2] = this.s[i] * (light ? 1 + (1 - f) * 3.2 : 1); Q[i * 2 + 1] = this.a[i] * Math.min(1, f * 1.6) * Math.min(1, (1 - f) * 12 + .25); }
    this.g.attributes.position.needsUpdate = this.g.attributes.q.needsUpdate = true;
  }
}

/* ---------- Trace laissée dans la neige ---------- */
class Trace {
  constructor(scene, n = 700) {
    this.n = n; const g = this.g = new THREE.BufferGeometry(); this.k = 0; this.last = new V3(1e9, 0, 0); this.cut = true;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6 * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 6 * 4), 4));
    const ix = []; for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) { const a = i * 6 + k, b = ((i + 1) % n) * 6 + k; ix.push(a, a + 1, b, a + 1, b + 1, b); } g.setIndex(ix);
    this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.m.material.onBeforeCompile = sh => { // bords irréguliers, neige brisée au fond de la trace
      sh.uniforms.grain = GRAIN; sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
      sh.fragmentShader = 'varying vec3 vW;uniform sampler2D grain;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat na=texture2D(grain,vW.xz*.9).a,nb=texture2D(grain,vW.xz*3.3).a;diffuseColor.a=clamp(diffuseColor.a*(.55+.9*na)+(nb-.5)*.35*diffuseColor.a,0.,1.);diffuseColor.rgb*=.86+.28*nb;');
    };
    this.m.frustumCulled = false; this.m.renderOrder = 2; scene.add(this.m);
  }
  add(p, side, w, depth, edge, ice) { if (ice) { w *= .4; depth = .30; } // side : vecteur horizontal en travers ; edge : carre engagée (-1..1)
    if (this.last.distanceToSquared(p) < .09) return; this.last.copy(p); const P = this.g.attributes.position.array, C = this.g.attributes.color.array, k = this.k * 6, a = this.cut ? 0 : 1; this.cut = false;
    const sd = jeu.monde.U.sunDir.value, so = clamp((side.x * sd.x + side.z * sd.z) * 1.1, -.8, .8), X = [-w * 1.5, -w, -w * .72, w * .72, w, w * 1.5], T = [[1, 0], [1 - .30 * Math.max(0, so), .60 + .3 * Math.max(0, -edge)], [0, depth * (1 + .5 * Math.max(0, -edge))], [0, depth * (1 + .5 * Math.max(0, edge))], [1 - .30 * Math.max(0, -so), .60 + .3 * Math.max(0, edge)], [1, 0]];
    for (let i = 0; i < 6; i++) { const x = p.x + side.x * X[i], z = p.z + side.z * X[i], q = (k + i) * 3, c = (k + i) * 4, l = T[i][0]; P[q] = x; P[q + 1] = ground(x, z) + .022; P[q + 2] = z; const m = l ? .97 * l : ice ? .95 : 0; C[c] = m || .36; C[c + 1] = m ? Math.min(1, m * 1.03) : .48; C[c + 2] = m ? Math.min(1, m * 1.12) : .68; C[c + 3] = T[i][1] * a; }
    this.k = (this.k + 1) % this.n; const n = this.k * 6; for (let i = 0; i < 6; i++) C[(n + i) * 4 + 3] = 0; // coupe entre la tête et la queue
    for (let i = 0; i < 6; i++) for (let c = 0; c < 3; c++) P[(n + i) * 3 + c] = P[(k + i) * 3 + c];
    this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true;
  }
}

/* ---------- Portes et arrivée ---------- */
const fin = () => jeu.mode === 'cross' ? 1500 : 2200;
class Portes {
  constructor(scene) {
    const pole = new THREE.CylinderGeometry(.016, .016, 1.9, 6); pole.translate(0, .9, 0); const flag = new THREE.PlaneGeometry(.72, .5); flag.translate(0, 1.35, 0);
    this.sets = [0xd3222a, 0x1450b4].map(c => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: .7, side: THREE.DoubleSide }), a = new THREE.InstancedMesh(pole, m, 40), b = new THREE.InstancedMesh(flag, m, 20); for (const q of [a, b]) { q.castShadow = true; q.frustumCulled = false; scene.add(q); } return [a, b]; }); this.i0 = -1;
    const bl = new THREE.MeshStandardMaterial({ color: 0xd9480f, roughness: .6 }), arche = nom => { const A = new THREE.Group(), add = (g, x, y, m = bl) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, 0); o.castShadow = true; A.add(o); };
    for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.75, .85, 6.4, 24), s * 10, 2.6); const tube = new THREE.CylinderGeometry(.75, .75, 20, 24); tube.rotateZ(Math.PI / 2); add(tube, 0, 6);
    const t = canvasTex(1024, 128, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#10222e'; c.font = '700 96px "Barlow Condensed",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(nom, w / 2, h / 2 + 6); }); const s = new THREE.Mesh(new THREE.PlaneGeometry(11, 1.35), new THREE.MeshStandardMaterial({ map: t })); s.position.set(0, 6, .8); A.add(s); scene.add(A); return A; };
    this.arch = arche('ARRIVÉE'); this.dep = arche('DÉPART');
  }
  at(i) { const d = 110 + (i >> 1) * 190 + (i & 1) * 45, sd = (i & 1) ? 1 : -1; return { d, x: pisteX(d) + sd * (3 + hash(i + LI.o, 5) * 5) * LI.porte, c: i & 1 }; }
  update(d, race) {
    const m = jeu.mode; if (this.m !== m || this.li !== LI) { this.li = LI; this.m = m; this.i0 = -1; for (const [A, q] of [[this.arch, fin()], [this.dep, 19]]) A.position.set(pisteX(q), base(pisteX(q), -q), -q); }
    this.arch.visible = m !== 'libre'; this.dep.visible = m === 'cross'; if (m !== 'course') { for (const S of this.sets) for (const q of S) q.count = 0; return; } let i0 = 0; while (this.at(i0).d < d - 12) i0++; if (i0 === this.i0 && race === this.race) return; this.i0 = i0; this.race = race; const M = new THREE.Matrix4(), n = [0, 0];
    for (let i = i0; i < i0 + 8; i++) { const g = this.at(i); if (race && g.d > fin() - 20) break; const [P, F] = this.sets[g.c], j = n[g.c]++; for (const s of [-1, 1]) { const x0 = g.x + s * 4, q = j * 2 + (s > 0); let y = base(x0, -g.d) - .1; for (const e of [-1, 1]) { M.makeTranslation(x0 + e * .36, y, -g.d); P.setMatrixAt(q * 2 + (e > 0), M); } M.makeTranslation(x0, y, -g.d); F.setMatrixAt(q, M); } }
    this.sets.forEach(([P, F], c) => { P.count = n[c] * 4; F.count = n[c] * 2; P.instanceMatrix.needsUpdate = F.instanceMatrix.needsUpdate = true; });
  }
}

/* ---------- Partie ---------- */
const jeu = {
  etat: 'charge', mode: store.get('mode', 'course'), mont: store.get('mont', 'alpes'), spot: store.get('spot', 'lagon'), amb: store.get('amb', 'beau'), vue: 0, t: 0, disc: store.get('disc', 'snow'), cmd: store.get('cmd', 'doigt'), img: store.get('img', 'reel'), modeS: store.get('surf.mode', 'compet'), taille: store.get('surf.taille', 'moyenne'), get mer() { return this.disc === 'surf'; }, niv: store.get('niv', 'normal'), joueur: true, nom: 'Vous', inp: input, rivaux: [], gel: 0,
  p: new V3(), v: new V3(), n: new V3(0, 1, 0), up: new V3(0, 1, 0), th: 0, yaw: 0, stance: 1, lean: 0, sol: true, air: 0, spin: 0, grab: 0, skid: 0, brk: 0, crash: 0, charge: 0, comp: 0, pts: 0, serie: 0, chrono: 0, vmax: 0, porte: 0,
  init() {
    const c = $('c'); let r; try { r = new THREE.WebGLRenderer({ canvas: c, antialias: true, powerPreference: 'high-performance' }); } catch { $('etat').textContent = 'WebGL est indisponible sur ce navigateur : le jeu ne peut pas s’afficher.'; return; }
    this.r = r; r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; this.dprMax = Math.min(devicePixelRatio || 1, 2); this.dpr = this.dprMax;
    this.s = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(62, 1, .15, 9000); this.camP = new V3(); this.look = new V3();
    LI = LIEUX[this.mont] || LIEUX.alpes; this.monde = new Monde(this.s, r); this.monde.quality = 1; this.riders = {}; this.spray = new Spray(this.s, this.monde); this.trace = new Trace(this.s); this.portes = new Portes(this.s); this.choisir(this.disc); this.monde.parcours(this.mode);
    this.ambiance(this.amb); this.size(); addEventListener('resize', () => this.size()); this.depart();
    let n = 0; const step = () => { this.monde.update(this.p, this.cam, 0, 0, 2); n += 2; $('etat').textContent = `Préparation de la montagne… ${Math.min(100, Math.round(n / 18 * 100))} %`; if (n < 18) setTimeout(step, 0); else { this.etat = 'menu'; document.body.dataset.e = 'menu'; if (this.mer) surf.entrer(); last = performance.now(); requestAnimationFrame(frame); } }; step();
  },
  size() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.rendu ||= new Rendu(this.r); this.rendu.size(this.r.domElement.width, this.r.domElement.height); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.fov = w < h ? 74 : 58; if (typeof surf !== 'undefined') surf.size(); },
  choisir(d) { const av = this.mer; this.disc = d; store.set('disc', d); if (d === 'surf') { if (this.rider) return av ? 0 : surf.entrer(); d = 'snow'; } else if (av) surf.sortir(); for (const k in this.riders) this.riders[k].g.visible = false; const neuf = !this.riders[d]; this.rider = this.riders[d] ||= new Rider(this.s, { ski: d === 'ski' }); this.rider.g.visible = true; if (neuf && this.monde.env) this.rider.setEnv(this.monde.env); },
  changeMont(k) { this.mont = k; store.set('mont', k); LI = LIEUX[k] || LIEUX.alpes; this.changeMode(this.mode); this.ambiance(this.amb); this.monde.update(this.p, this.cam, 0, this.t, 2); },
  changeMode(m) { this.mode = m; store.set('mode', m); infos(); this.monde.parcours(m); this.depart(); for (let i = 0; i < 9; i++) this.monde.update(this.p, this.cam, 0, this.t, 2); },
  affiche() { this.monde.reflet(this.cam, [this.spray.m, this.trace.m], this.img === 'reel'); if (this.img === 'reel') this.rendu.dessine(this.s, this.cam, this.etat === 'jeu' && !this.crash ? smooth(9, 30, this.v.length()) : 0, this.t); else this.r.render(this.s, this.cam); },
  ambiance(a) { this.amb = a; store.set('amb', a); this.monde.ambiance(a); if (this.mer) { surf.ambiance(a); if (surf.pret) this.r.toneMappingExposure = surf.o.exp; } for (const r of [...Object.values(this.riders), ...this.rivaux.map(r => r.rider)]) r.setEnv(this.monde.env); this.monde.lastFill.x = 1e9; },
  depart(off = 0) {
    const d = 12, x = pisteX(d) + off; this.p.set(x, ground(x, -d), -d); this.v.set(0, 0, 0); Object.assign(this, { th: 0, yaw: 0, stance: 1, lean: 0, sol: true, air: 0, spin: 0, grab: 0, skid: 0, crash: 0, pts: 0, serie: 0, chrono: 0, vmax: 0, porte: 0, comp: 0, w: 0, lat: 0, glace: 0, lac: false, bar: -1, roche: 0, brV: 0, poudre: 0, charge: 0, grabT: 0, brk: 0, eq: 1, push: 0, pus: null, souffle: 1, att: null, pou: null, rel: 0, relQ: null, vp: null, ay: 0, ax: 0, cd: 0, stun: 0, tps: 0 });
    normalAt(x, -d, this.n); this.up.copy(this.n); this.rider.droit(); this.trace.cut = true; this.trace.g.attributes.color.array.fill(0); this.trace.g.attributes.color.needsUpdate = true; this.camSnap = true;
  },
  relance() { // après une chute : retour au milieu de la piste
    const cx = this.mode === 'cross', d = -this.p.z + .5, w = pisteW(d) - 2.5, x = pisteX(d) + clamp(this.p.x - pisteX(d), -w, w), saut = Math.abs(x - this.p.x) > 5; this.eq = 1; this.push = 0; this.att = null;
    if (this.pou) { this.relQ = {}; const o = this.pou.q.pel.p; for (const k in this.pou.q) this.relQ[k] = this.pou.q[k].p.clone().sub(o); this.rel = this.joueur || this.rider.g.visible ? .75 : 0; this.pou = null; this.rider.droit(); }
    const v0 = clamp(this.v.length(), cx ? 7 : 3.5, 9); this.p.set(x, ground(x, -d), -d); this.th = this.pente(d); this.v.set(Math.sin(this.th) * v0, -1, -Math.cos(this.th) * v0); this.vp = null; this.crash = 0; this.sol = true; this.trace.cut = true; if (saut) this.camSnap = true; this.stance = 1; this.spin = 0; this.lean = this.w = 0; normalAt(x, -d, this.n); this.up.copy(this.n);
  },
  pente(d) { return Math.atan((pisteX(d + 6) - pisteX(d - 6)) / 12) * .75; },
  chute(why, cote = 0) { if (this.crash) return; if (this.etat !== 'menu') this.dessine(.001); this.att = null; this.crash = this.mode === 'cross' ? 1.9 : 2.6; this.serie = 0; if (this.joueur) { son.hit(1, 500); navigator.vibrate?.([60, 40, 90]); dire(why); } const p = this.p; for (let i = 0; i < 90; i++) this.spray.emit(p.x + Math.random() - .5, p.y + .3, p.z + Math.random() - .5, this.v.x * .5 + (Math.random() - .5) * 7, Math.random() * 5, this.v.z * .5 + (Math.random() - .5) * 7, .2 + Math.random() * .4, 1 + Math.random(), .55); this.v.multiplyScalar(why === 'Réception manquée' ? .6 : .15); const s = cote || (Math.random() < .5 ? -1 : 1) * .5; this.pou = new Poupee(this.rider, this.p, this.v, new V3(s, 0, 0), cote ? 6 : 3); this.sol = false; this.rider.neige.value = .30; },
  /* Pousser : bâtons à skis ; à la planche, pied arrière à basse vitesse, flexion-extension ensuite */
  pousse(auto) {
    if (this.etat !== 'jeu' || jeu.gel > 0 || !this.sol || this.crash || this.fini || this.att || this.pus || this.rel > .25 || this.brk || !auto && this.souffle < .15) return;
    this.pus = { t: 0, pied: !this.rider.ski && this.v.length() < 7.5, auto }; if (!auto) this.souffle -= .15; if (this.joueur) son.hit(.16, this.rider.ski ? 1500 : 800);
  },
  elan(dt) {
    this.souffle = Math.min(1, this.souffle + dt * .11); const u = this.pus, v = this.v.length(); if (!u) { if (this.inp.pousse) this.pousse(); else if (v < 3.2) this.pousse(true); return; }
    if (this.crash || !this.sol) { this.pus = null; return; } u.t += dt;
    if (u.t > .15 && u.t < .41) { const dv = (u.auto ? 1.1 : this.rider.ski ? 2.9 : 2.7) * Math.max(.16, 1 - v / 25); this.v.addScaledVector(new V3(Math.sin(this.th), 0, -Math.cos(this.th)).addScaledVector(this.n, -(Math.sin(this.th) * this.n.x - Math.cos(this.th) * this.n.z)).normalize(), dv * dt / .26);
      if (Math.random() < dt * 40) for (const s of this.rider.ski ? [-1, 1] : [1]) this.spray.emit(this.p.x + s * .4, this.p.y + .05, this.p.z + .5, this.v.x * .4, .8 + Math.random(), this.v.z * .4 + 1, .05 + Math.random() * .1, .4, .5); }
    if (u.t > .62) this.pus = null;
  },
  saut() { if (this.sol && !this.crash && this.etat === 'jeu') { this.v.addScaledVector(this.n, 2.7 + this.charge * 1.8); this.decolle(); if (this.joueur) son.hit(.25, 900); } this.charge = 0; },
  decolle() { this.sol = false; this.air = 0; this.spin = 0; this.grabT = 0; this.y0 = this.p.y; this.d0 = -this.p.z; this.trace.cut = true; },
  points(n, t) { if (!this.joueur) return; this.pts += n; dire(`${t}  +${n}`); },
  atterrit(imp) {
    const vd = Math.atan2(this.v.x, -this.v.z), rel = this.th - vd, q = Math.round(rel / Math.PI), err = Math.abs(rel - q * Math.PI), tour = Math.round(Math.abs(this.spin) / Math.PI) * 180;
    if (this.joueur) son.hit(clamp(imp / 9, .15, 1), 420); this.comp = clamp(imp / 9, 0, 1); if (this.joueur && imp > 3) navigator.vibrate?.(25);
    const k = clamp(imp * 6, 4, 60); for (let i = 0; i < k; i++) { const a = Math.random() * 6.28; this.spray.emit(this.p.x + Math.cos(a) * .4, this.p.y + .05, this.p.z + Math.sin(a) * .4, this.v.x * .7 + Math.cos(a) * 2.5, 1 + Math.random() * 2, this.v.z * .7 + Math.sin(a) * 2.5, .14 + Math.random() * .25, .6 + Math.random() * .7, .4); }
    this.sol = true; if (this.air > .35 && (err > .95 || imp > 13)) return this.chute('Réception manquée');
    this.th -= q * Math.PI; if (q & 1) this.stance *= -1;
    if (FR && this.air > .3) { const d = -this.p.z, k0 = Math.round((this.d0 - 175) / 118); for (let k = k0 - 1; k <= k0 + 1; k++) { const b = barre(k), l = levre(k, b, this.p.x); if (!b.non && this.d0 <= l + 2.5 && d > l && passage(b, this.p.x - pisteX(l)) > .6) { const g = this.grabT > .25; this.points(Math.round(b.h * 8 + tour * .12 + (g ? 12 : 0)) * 10, `${FR && LI.mont === 2 ? 'Mur' : 'Barre'} de ${Math.round(b.h)} m${tour ? ', ' + tour + '°' : ''}${g ? ' grab' : ''}`); return; } } }
    if (this.air > .7) { const g = this.grabT > .25; let s = Math.round(this.air * 60 + tour * 1.2 + (g ? 120 : 0)); s = Math.round(s / 10) * 10; this.points(s, `${tour ? tour + '°' : 'Saut'}${g ? ' grab' : ''}, ${this.air.toFixed(1).replace('.', ',')} s`); }
  },
  phys(dt) {
    const p = this.p, v = this.v, st = this.inp.steer, d = -p.z;
    if (this.crash) {
      this.crash -= dt; this.pou.pas(dt); const c = this.pou.q.pel.p; this.pou.vitesse(v); p.set(c.x, Math.max(ground(c.x, c.z), c.y - .5), c.z); const V = v.length(); if (this.pou.sol && V > 2 && Math.random() < V * .05) { const K = ['pel', 'shL', 'shR', 'knL', 'anR'], q = this.pou.q[K[Math.random() * 5 | 0]].p; this.spray.emit(q.x, ground(q.x, q.z) + .1, q.z, v.x * .6 + (Math.random() - .5) * 2, 1 + Math.random() * 1.5, v.z * .6 + (Math.random() - .5) * 2, .2 + Math.random() * .25, .8, .4); }
      if (this.crash <= 0) this.relance(); return;
    }
    const vit = Math.hypot(v.x, v.y, v.z), u = Math.abs(p.x - pisteX(d)) - pisteW(d), lac = surGlace(p.x, d); if (lac && !this.lac && this.joueur && !this.fini) dire('Lac gelé'); this.lac = lac; const gl = this.glace = lac ? 1 : plaque(p.x, d) * .75; this.poudre = lac ? 0 : FR ? .55 * (1 - (this.roche || 0)) : smooth(-.5, 2, u); if (FR && this.joueur && !this.fini) { const k = Math.round((d - 175) / 118), b = barre(k), e = b.d - d; if (!b.non && e > 0 && e < 48 && this.bar !== k) { this.bar = k; dire(`${LI.barre} : ${Math.round(b.h)} m`); } } const hors = this.mode === 'cross' && !lac ? smooth(4, 16, u) : 0; if (hors > .5 && !this.hp && this.joueur && !this.crash) dire('Neige profonde, revenez en piste'); this.hp = hors > .5;
    v.y -= G * dt;
    if (this.sol) {
      solAt(p.x, p.z, this.n); const n = this.n, f = new V3(Math.sin(this.th), 0, -Math.cos(this.th)); f.addScaledVector(n, -f.dot(n)).normalize(); const s = new V3().crossVectors(f, n);
      this.roche = FR && !lac ? smooth(.80, .68, n.y) : 0; const cible = clamp(this.pente(d) + st * 1.28, -1.5, 1.5), wm = Math.min(2.6, (this.rider.ski ? 11.5 : 10.5) * (1 - .30 * gl) / Math.max(vit, 3)), w = clamp((cible - this.th) * 2.6, -wm, wm); this.w = lerp(this.w || 0, w, 1 - Math.exp(-dt * 9)); this.th += this.w * dt;
      this.brk = this.fini ? 1 : this.inp.pitch < -.08 ? -this.inp.pitch : 0; const tuck = Math.max(0, this.inp.pitch);
      let vf = v.dot(f), vs = v.dot(s), vn = v.dot(n); const vs1 = vs * Math.exp(-dt * lerp(8, 5, this.poudre) * (1 - .62 * gl)); vf = Math.sign(vf || 1) * Math.sqrt(vf * vf + .8 * (vs * vs - vs1 * vs1)); vs = vs1;
      const mu = .035 + .42 * this.roche - .025 * gl + (.09 + .14 * hors) * this.poudre + .05 * Math.abs(this.lean), drag = lerp(.0046, .0031, tuck) * (this.fac || 1) + .003 * this.poudre + .014 * hors, dec = mu * G + drag * (lac ? .5 : 1) * vf * vf + this.brk * 7.5 * (1 - .55 * gl); vf = Math.sign(vf) * Math.max(0, Math.abs(vf) - dec * dt); if (this.brk && Math.abs(vf) < .6) vf = 0;
      if (vit < 2.5 && !this.fini && !this.brk) vf += 2.4 * dt; // petite poussée pour repartir
      else if (lac && vf > 0 && vf < 9 && !this.fini && !this.brk) vf += 2.2 * dt; // on patine sur le plat
      v.set(0, 0, 0).addScaledVector(f, vf).addScaledVector(s, vs).addScaledVector(n, Math.min(vn, 0) < 0 ? vn : Math.min(vn, 6));
      this.lat = this.w * vf; if (this.push) { p.x += this.push * dt; this.push *= Math.exp(-dt * 3); } this.lean = lerp(this.lean, clamp(Math.atan(this.lat / G) * 1.12, -.95, .95), 1 - Math.exp(-dt * 8)); this.skid = clamp(Math.abs(this.lat) / 11 + this.brk * 1.1 + Math.abs(vs) * .06, 0, 1.4);
      if (u > 48) v.x -= Math.sign(p.x - pisteX(d)) * (u - 48) * dt * 1.2;
      p.addScaledVector(v, dt); const h = ground(p.x, p.z), gap = p.y - h;
      if (gap > 0 && 2 * gap / (dt * dt) > 7.5 && vit > 4) { this.decolle(); }
      else { p.y = h; solAt(p.x, p.z, n); const mur = -(v.x * n.x + v.z * n.z); if (FR && n.y < .66 && mur > 6.5) return this.chute('Dans la paroi'); v.addScaledVector(n, -v.dot(n));
        if (this.roche > .5 && this.joueur && vit > 3) { if (Math.random() < dt * 14) son.hit(.14 + Math.random() * .12, 900 + Math.random() * 1400); this.secousse = Math.max(this.secousse || 0, .35); } } // ça racle sur le rocher
    } else {
      this.air += dt; const a = Math.max(0, Math.abs(st) - .28) / .72, vd = Math.atan2(v.x, -v.z); let w = Math.sign(st) * a * 7.2; if (!a) { const rel = this.th - vd, e = rel - Math.round(rel / Math.PI) * Math.PI; w = clamp(-e * 4, -2.5, 2.5); }
      this.w = lerp(this.w, w, 1 - Math.exp(-dt * 5)); this.th += this.w * dt; this.spin += this.w * dt; this.lean *= Math.exp(-dt * 5); this.skid = 0; if (this.inp.jump && this.air > .25) this.grabT += dt;
      v.multiplyScalar(1 - .0012 * vit * dt); p.addScaledVector(v, dt); const h = ground(p.x, p.z); if (p.y <= h) { p.y = h; normalAt(p.x, p.z, this.n); const vn = v.dot(this.n); v.addScaledVector(this.n, -vn); this.atterrit(Math.max(0, -vn)); }
    }
    for (const c of this.monde.obstacles(p.z)) { for (const t of c.trees) if (Math.abs(t.z - p.z) < 1 && Math.hypot(t.x - p.x, t.z - p.z) < .32 + .28 * t.s && p.y < t.y + 9 * t.s) return this.chute('Aïe, un sapin'); for (const t of c.rocks) if (Math.hypot(t.x - p.x, t.z - p.z) < t.s * .85 && p.y < t.y + t.s * .6) return this.chute('Aïe, ' + LI.bloc); }
    if (u > 95) { if (this.joueur) dire('Hors limites'); this.relance(); }
    const g = this.portes.at(this.porte); if (this.mode === 'course' && -p.z >= g.d) { this.porte++; if (!this.fini && (this.mode !== 'course' || g.d < fin() - 20)) { if (Math.abs(p.x - g.x) < 4.3) { this.serie++; this.points(50 + 10 * Math.min(this.serie, 10), this.serie > 1 ? `Porte ×${this.serie}` : 'Porte'); } else this.serie = 0; } }
    this.vmax = Math.max(this.vmax, vit); if (!this.fini) this.chrono += dt; if (this.mode !== 'libre' && !this.fini && -p.z > fin()) this.arrivee();
  },
  cle() { return 'record' + (this.mode === 'cross' ? '.cross' : '') + (this.disc === 'ski' ? '.ski' : '') + (LI === LIEUX.alpes ? '' : '.' + this.mont); },
  arrivee() { this.fini = true; this.tps = this.chrono; const k = this.cle(), b = store.get(k, null), neuf = !b || this.chrono < b; if (neuf) store.set(k, this.chrono); $('rT').textContent = temps(this.chrono); $('rP').textContent = this.pts; $('rV').textContent = Math.round(this.vmax * 3.6) + ' km/h'; if (this.mode === 'cross') { const r = this.rang(); $('rH').textContent = r === 1 ? 'Victoire !' : `${r}e sur 6`; } else $('rH').textContent = 'Arrivée'; $('rB').textContent = neuf ? 'Nouveau record personnel' : 'Record : ' + temps(b); setTimeout(() => { if (this.fini) ecran('fin'); }, 2600); },
  effets(dt) {
    const p = this.p, v = this.v, vit = v.length(); if (this.crash || !this.sol) return;
    const vis = this.yaw, f = new V3(Math.sin(vis), 0, -Math.cos(vis)), s = new V3(-f.z, 0, f.x), md = new V3(v.x, 0, v.z).normalize(), across = new V3(-md.z, 0, md.x), wide = lerp(.13, .62, clamp(this.brk + Math.abs(this.lat || 0) * .012, 0, 1));
    if (vit > .4) this.trace.add(p, across, wide, .34 + .22 * this.poudre, clamp(this.lean * 1.4, -1, 1), this.glace > .5);
    const sd = -Math.sign(this.lean || 1), I = this.skid * Math.min(1, vit / 9) + this.poudre * Math.min(1, vit / 12) * .6; let n = (1 - .6 * this.glace) * I * dt * (this.joueur ? 520 : 130); n = Math.floor(n) + (Math.random() < n % 1);
    for (let i = 0; i < n; i++) { const t = (Math.random() - .35) * 1.2, r = Math.random(), big = Math.random() < .36, both = this.poudre > .5 && Math.random() < .4 ? -1 : 1, q = sd * both; this.spray.emit(p.x - f.x * t + s.x * q * -.0 + s.x * -sd * .1, p.y + .06, p.z - f.z * t + s.z * -sd * .1, v.x * (.55 + r * .25) + s.x * q * (1 + r * 4) * (.4 + I), v.y * .4 + (.8 + r * 3) * (.4 + I * .8), v.z * (.55 + r * .25) + s.z * q * (1 + r * 4) * (.4 + I), big ? .18 + r * .30 : .010 + r * r * .055, big ? .5 + r * .8 : .5 + r * .5, big ? .34 + .16 * I : 1); }
  },
  camera(dt) {
    const c = this.cam, p = this.p, v = this.v, vit = v.length(), vd = vit > 1.5 ? Math.atan2(v.x, -v.z) : this.th; let e = vd - (this.camA ?? vd); e = Math.atan2(Math.sin(e), Math.cos(e)); this.camA = this.camSnap ? vd * .6 : (this.camA + e * (1 - Math.exp(-dt * 2.6)));
    const a = this.camA, port = innerWidth < innerHeight; let k = 1 - Math.exp(-dt * 7), T;
    if (this.etat === 'menu') { const q = this.t * .10 + 2.45, R = port ? 6 : 4.2; T = new V3(p.x + Math.sin(q) * R, 0, p.z - Math.cos(q) * R); T.y = Math.max(ground(T.x, T.z) + .55, p.y + .55); this.camP.copy(T); c.position.copy(T); c.up.set(0, 1, 0); const o = port ? 0 : 1.0; c.lookAt(p.x + Math.cos(q) * o, p.y + (port ? -.75 : .95), p.z + Math.sin(q) * o); c.fov = port ? 62 : 48; c.updateProjectionMatrix(); this.camSnap = true; return; }
    this.rider.head.visible = this.rider.body.visible = true;
    if (this.vue === 2 && !this.crash) { // caméra embarquée sur le casque
      const M = this.rider.in.matrixWorld, E = this.rider.eye.clone().add(new V3(0, .12, 0)).applyMatrix4(M); this.rider.head.visible = false; const f = new V3(Math.sin(a), -.5, -Math.cos(a)); c.position.copy(E).addScaledVector(f, .16); c.up.set(Math.cos(a) * Math.sin(this.lean * .5), 1, Math.sin(a) * Math.sin(this.lean * .5)); c.lookAt(E.addScaledVector(f, 6)); this.camP.copy(c.position); c.fov = this.fov + 20; c.updateProjectionMatrix(); return;
    }
    const R = (this.vue ? 7.5 : port ? 4.9 : 4.3) + vit * .035, H = (this.vue ? 3.1 : 1.75); T = new V3(p.x - Math.sin(a) * R, p.y + H + R * .20, p.z + Math.cos(a) * R); T.y = Math.max(T.y, ground(T.x, T.z) + .9);
    if (this.camSnap) { this.camP.copy(T); this.look.copy(p); this.camSnap = false; } this.camP.addScaledVector(v, dt * .94).lerp(T, k); this.camP.y = Math.max(this.camP.y, ground(this.camP.x, this.camP.z) + .6);
    const L = new V3(p.x + Math.sin(a) * 3.5, p.y + .75 - 3.5 * .20, p.z - Math.cos(a) * 3.5); this.look.addScaledVector(v, dt * .94).lerp(L, 1 - Math.exp(-dt * 10));
    c.position.copy(this.camP); const j = (this.sol ? vit * vit * .000022 * (1 + this.skid) : 0) + (this.secousse || 0) * .045; c.position.x += Math.sin(this.t * 47) * j; c.position.y += Math.sin(this.t * 61) * j;
    const rl = this.lean * .16; c.up.set(Math.cos(a) * Math.sin(rl), 1, Math.sin(a) * Math.sin(rl)); c.lookAt(this.look); const F = this.fov + Math.min(vit, 32) * .55; c.fov += (F - c.fov) * (1 - Math.exp(-dt * 3)); c.updateProjectionMatrix();
  },
  dessine(dt) {
    if (this.pou) return this.rider.poupee(this.pou.q);
    const g = this.rider.g; this.up.lerp(this.sol ? this.n : new V3(0, 1, 0).lerp(this.n, .55), 1 - Math.exp(-dt * (this.sol ? 14 : 2))).normalize(); this.comp *= Math.exp(-dt * 5);
    const vit = this.v.length(), menu = this.etat === 'menu', br = this.sol ? this.brk * smooth(0, 3, vit) : 0; this.brV = lerp(this.brV || 0, br * (this.lean < 0 ? -1 : 1), 1 - Math.exp(-dt * 7));
    this.yaw = this.th + this.brV * 1.25 + (menu ? (this.rider.ski ? 2.15 : 1.35) : 0); const f = new V3(Math.sin(this.yaw), 0, -Math.cos(this.yaw)), U = this.up, X = new V3().crossVectors(f, U).normalize(), Z = new V3().crossVectors(X, U); const M = new THREE.Matrix4().makeBasis(X, U, Z); g.quaternion.setFromRotationMatrix(M);
    if (this.stance < 0) g.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), Math.PI));
    // freinage : la carre amont est engagée
    const ln = this.lean * this.stance * (1 - Math.abs(this.brV)) - Math.abs(this.brV) * .38 * Math.sign(this.brV || 1) * this.stance; g.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), this.rider.ski && !this.crash ? 0 : -ln));
    g.position.copy(this.p); g.position.addScaledVector(U, (this.rider.ski ? 0 : Math.sin(Math.abs(ln)) * .125) + (this.sol ? .004 - .03 * (this.poudre || 0) : 0));
    // accélérations ressenties, dans le repère du corps
    this.rider.neige.value = Math.max(this.poudre * .12, this.rider.neige.value - dt * .06);
    const vp = this.vp ||= this.v.clone(), ac = new V3().subVectors(this.v, vp).divideScalar(Math.max(dt, .004)); vp.copy(this.v); const kA = 1 - Math.exp(-dt * 22); this.ay = lerp(this.ay || 0, this.sol ? clamp(ac.dot(U), -20, 60) : -4, kA); this.ax = lerp(this.ax || 0, clamp(ac.dot(X), -15, 15) * this.stance, kA);
    this.rel = Math.max(0, (this.rel || 0) - dt); let tgt = null; const At = this.att; if (At) { g.updateMatrixWorld(true); if (At.c && !At.c.crash) tgt = At.vise = this.rider.in.worldToLocal(new V3(At.c.p.x, At.c.p.y + 1.22, At.c.p.z)); else tgt = At.vise || null; }
    let relQ = null; if (this.rel > 0 && this.relQ) { const q = this.rider.in.getWorldQuaternion(new THREE.Quaternion()).invert(); relQ = {}; for (const k in this.relQ) relQ[k] = this.relQ[k].clone().applyQuaternion(q); }
    this.rider.pose(dt, { crouch: menu ? .16 : clamp(.30 + Math.min(vit, 25) * .006 + this.comp * .8 + (this.inp.jump && this.sol ? .35 : 0) + (this.sol ? 0 : .22), 0, 1), lean: ln, dir: this.stance, air: this.sol ? 0 : 1, grab: !this.sol && this.inp.jump && this.air > .25 ? 1 : 0, tuck: this.sol ? Math.max(0, this.inp.pitch) : 0, brake: Math.abs(this.brV), stun: clamp(this.stun * 1.6, 0, 1), steer: this.inp.steer * this.stance, w: this.w, ay: this.ay, ax: this.ax, v: vit, po: this.pus, att: At ? { __proto__: At, s: At.s * this.stance } : null, tgt, releve: relQ ? smooth(0, .75, this.rel) : 0, relQ }, this.t); g.updateMatrixWorld(true);
  }
};

/* ---------- Affichage ---------- */
const temps = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`;
let direT; function dire(t) { const e = $('msg'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); clearTimeout(direT); direT = setTimeout(() => e.classList.remove('on'), 1700); }
function ecran(e) { jeu.etat = e; document.body.dataset.e = e; }
let hudT = 0; function hud(dt) { if ((hudT -= dt) > 0) return; hudT = .08; $('vit').textContent = Math.round(jeu.v.length() * 3.6); $('chr').textContent = temps(jeu.chrono); $('pts').textContent = jeu.pts; $('souf').style.transform = `scaleX(${jeu.souffle})`; if (jeu.mode === 'cross') { const r = jeu.rang(); $('place').textContent = `${r}${r === 1 ? 'er' : 'e'} / 6`; $('eq').style.transform = `scaleX(${clamp(jeu.eq, 0, 1)})`; if (jeu.etat === 'fin') classement(); } const d = -jeu.p.z; $('alt').textContent = Math.round(LI.alt + base(pisteX(d), -d)) + ' m'; $('prog').style.transform = `scaleX(${jeu.mode !== 'libre' ? clamp(d / fin(), 0, 1) : 0})`; }
let last = 0, acc = 0, slow = 0, cnt = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, .05); if (document.hidden) return;
  if (jeu.etat === 'jeu' || jeu.etat === 'menu' || jeu.etat === 'fin') (jeu.mer ? surf : jeu).avance(dt); if (jeu.etat !== 'charge') (jeu.mer ? surf : jeu).affiche();
  // résolution adaptée à la puissance de l'appareil
  if (raw < .2) { slow += raw; if (++cnt === 45) { const m = slow / cnt; slow = cnt = 0; if (m > .0225 && jeu.dpr > .75) { jeu.dpr = Math.max(.75, jeu.dpr * .85); jeu.size(); } else if (m > .03 && jeu.img === 'reel' && jeu.monde.quality) { jeu.monde.quality = .5; jeu.img = 'fluide'; $('oI').textContent = 'Votre appareil peinait : le rendu est passé en « Fluide ».'; peintImg(); } else if (m > .03 && jeu.monde.quality) { jeu.monde.quality = 0; const s = jeu.monde.sun.shadow; s.mapSize.set(1024, 1024); s.map?.dispose(); s.map = null; } } }
}
jeu.avance = function (dt) {
  if (this.arret > 0) { this.arret -= dt; dt *= .18; } this.secousse = (this.secousse || 0) * Math.exp(-dt * 9);
  this.t += dt; const px = this.r.domElement.height / (2 * Math.tan(this.cam.fov * Math.PI / 360)); this.monde.flakeU.px.value = this.spray.u.px.value = px;
  if (this.etat !== 'menu') { input.read(dt); if (this.fini) input.pitch = -1; if (input.jump && this.sol) this.charge = Math.min(1, this.charge + dt * 1.6); acc += dt; if (this.mode === 'cross') this.course(dt); if (this.gel <= 0) this.elan(dt); while (acc > 0) { if (this.gel <= 0) this.phys(1 / 120); acc -= 1 / 120; } this.effets(dt); hud(dt); }
  this.dessine(dt); this.camera(dt); this.spray.update(dt); if (this.actifs) for (const r of this.rivaux) r.montre(dt); this.portes.update(-this.p.z, this.mode === 'course'); this.monde.update(this.p, this.cam, dt, this.t); son.mer?.(0, 400); son.update(this.crash ? 3 : this.v.length(), this.skid, !this.sol, this.poudre || 0);
};

async function partir() {
  son.start(); const mobile = matchMedia('(pointer:coarse)').matches; let souci = '';
  if (jeu.cmd === 'incl' && !input.motion) { $('go').disabled = true; $('go').textContent = 'Activation des capteurs…'; souci = await enableMotion(); input.motion = !souci; } else if (jeu.cmd !== 'incl') input.motion = false;
  try { if (mobile) { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.(innerWidth > innerHeight ? 'landscape' : 'portrait'); } } catch { }
  try { navigator.wakeLock?.request('screen').catch(() => { }); } catch { }
  $('go').disabled = false; $('go').textContent = 'Démarrer'; document.body.dataset.m = input.motion ? 'motion' : mobile ? 'touch' : 'keys'; nouvelle();
  if (mobile && jeu.mer) aide((souci ? souci + ' ' : '') + 'Maintenez « Ramer » pour prendre de l’élan. Touchez « Debout » quand le curseur passe dans la zone orange.', souci ? 9000 : 6500);
  else if (mobile && !input.motion) aide(souci ? souci + ' En attendant, glissez un doigt pour tourner.' : 'Glissez un doigt à gauche ou à droite pour tourner, vers le haut pour accélérer, vers le bas pour freiner.', 6500);
}
function nouvelle() { if (jeu.mer) { input.zeroP = null; input.steer = input.pitch = 0; if (input.motion) input.calibrate(); return surf.nouvelle(); } jeu.fini = false; jeu.grille(); input.zeroP = null; input.steer = input.pitch = 0; if (input.motion) input.calibrate(); ecran('jeu'); if (jeu.mode !== 'cross') dire(input.motion ? 'Inclinez pour tourner' : 'C’est parti'); }

/* ---------- Interface ---------- */
addEventListener('keydown', e => { if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && jeu.etat === 'jeu') e.preventDefault(); if (e.repeat) return; input.keys[e.code] = 1; if (jeu.etat === 'jeu') { if (e.code === 'Space') appui(); if (e.code === 'KeyX' || e.code === 'KeyF') jeu.mer || jeu.frappe(); if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') input.pousse = true; if (e.code === 'KeyC') vue(); if (e.code === 'KeyR') nouvelle(); } if (e.code === 'Escape' || e.code === 'KeyP') pause(); });
addEventListener('keyup', e => { input.keys[e.code] = 0; if (/^Shift|^KeyE/.test(e.code)) input.pousse = false; if (e.code === 'Space') { input.jump = false; sauter(); } });
const appui = () => { if (jeu.mer && surf.rame) surf.debout(); else input.jump = true; }; // en surf, le même bouton sert d'abord à se lever
let aideT = 0; const aide = (t, ms) => { clearTimeout(aideT); $('aide').textContent = t; $('aide').hidden = false; aideT = setTimeout(() => $('aide').hidden = true, ms); };
const sauter = () => (jeu.mer ? surf : jeu).saut();
const zone = $('c');
zone.addEventListener('pointerdown', e => { if (jeu.etat !== 'jeu') return; if (input.motion) appui(); else if (e.pointerType !== 'mouse' && !input.touch) input.touch = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => { const t = input.touch; if (t && t.id === e.pointerId) { t.x = e.clientX; t.y = e.clientY; } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (input.touch?.id === e.pointerId) input.touch = null; else if (input.motion && input.jump) { input.jump = false; sauter(); } });
$('saut').addEventListener('pointerdown', e => { e.preventDefault(); appui(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('saut').addEventListener(n, () => { if (input.jump) { input.jump = false; sauter(); } });
$('pous').addEventListener('pointerdown', e => { e.preventDefault(); input.pousse = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('pous').addEventListener(n, () => input.pousse = false);
addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('touchmove', e => { if (jeu.etat === 'jeu') e.preventDefault(); }, { passive: false });
const vue = () => { jeu.vue = (jeu.vue + 1) % 3; dire(['Vue rapprochée', 'Vue éloignée', 'Caméra embarquée'][jeu.vue]); };
const pause = () => { if (jeu.etat === 'jeu') { ecran('pause'); son.ctx?.suspend(); } else if (jeu.etat === 'pause') { ecran('jeu'); son.ctx?.resume(); input.calibrate(); } };
const segs = (id, key, fn) => { const paint = () => $(id).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === jeu[key])); $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; fn(b.dataset.v); paint(); }); paint(); return paint; };
segs('amb', 'amb', v => jeu.ambiance(v)); segs('mode', 'mode', v => { jeu.changeMode(v); infos(); }); const peintImg = segs('img', 'img', v => { jeu.img = v; store.set('img', v); $('oI').textContent = ''; });
let essai = 0; const peintCmd = segs('cmd', 'cmd', async v => { // l'essai se fait tout de suite, avec un retour visible
  jeu.cmd = v; store.set('cmd', v); const n = ++essai; if (v !== 'incl') { input.motion = false; if (document.body.dataset.m) document.body.dataset.m = 'touch'; $('oC').textContent = 'Glissez un doigt pour tourner, bouton « Saut » pour sauter.'; return; }
  $('oC').textContent = 'Recherche des capteurs…'; const e = input.motion ? '' : await enableMotion(); if (n !== essai) return; input.motion = !e; if (e) { $('oC').textContent = e; return; }
  document.body.dataset.m = 'motion'; input.calibrate(); $('oC').textContent = 'Capteurs actifs. Penchez le téléphone : le curseur doit suivre.';
});
const options = () => { retour = jeu.etat; ecran('options'); }; let retour = 'menu'; for (const b of document.querySelectorAll('.opt')) b.onclick = options; $('okO').onclick = () => { ecran(retour); if (input.motion) input.calibrate(); };
setInterval(() => { if (jeu.etat === 'options') { $('temoin').hidden = !input.motion; if (input.motion) { input.read(.1); $('bille').style.left = 50 + input.steer * 46 + '%'; } } }, 50);
segs('mont', 'mont', v => { jeu.changeMont(v); infos(); }); segs('disc', 'disc', v => { jeu.choisir(v); infos(); }); segs('niv', 'niv', v => { jeu.niv = v; store.set('niv', v); });
$('coup').addEventListener('pointerdown', e => { e.preventDefault(); jeu.frappe(); });
$('go').onclick = partir; $('bVue').onclick = vue; $('bPause').onclick = pause; $('rep').onclick = pause;
const menu = () => { if (jeu.mer) { surf.depart(); infos(); son.ctx?.resume(); return ecran('menu'); } jeu.fini = false; jeu.depart(); jeu.cacheRivaux(); infos(); jeu.camA = 0; son.ctx?.resume(); ecran('menu'); }; for (const b of document.querySelectorAll('.men')) b.onclick = menu; for (const b of document.querySelectorAll('.re')) b.onclick = () => { son.ctx?.resume(); nouvelle(); };
const sonT = () => $('bSon').textContent = son.on ? 'Couper le son' : 'Activer le son'; $('bSon').onclick = () => { son.toggle(); sonT(); }; sonT();
$('sens').value = input.sens = store.get('sens', 1); $('sens').oninput = e => { input.sens = +e.target.value; store.set('sens', input.sens); };
document.addEventListener('visibilitychange', () => { if (document.hidden && jeu.etat === 'jeu') pause(); });
function infos() { const mer = jeu.mer; document.body.dataset.sport = mer ? 'surf' : 'neige'; $('titre').textContent = mer ? 'Grand Large' : 'Grand Versant'; $('l1').textContent = mer ? 'Notes' : 'Temps'; $('l2').textContent = mer ? 'Meilleur tube' : 'Points'; $('ref').textContent = mer ? 'Reprendre une série' : 'Refaire une descente'; $('tch').textContent = mer ? 'Maj pour ramer, espace pour se lever au bon moment. Ensuite : flèches pour diriger, bas pour ralentir et entrer dans le tube, espace près de la lèvre pour décoller, Maj pour relancer.' : 'Au clavier : flèches, espace pour sauter, Maj pour pousser, X pour frapper, C pour la vue.'; $('pous').textContent = mer ? 'Relancer' : 'Pousser'; $('pous').style.fontSize = mer ? '14px' : ''; $('ciel2').textContent = !mer && LI.couchant || 'Couchant'; $('ciel3').textContent = mer ? 'Gros temps' : 'Neige'; if (mer) { document.body.dataset.mode = 'surf'; if (typeof surf !== 'undefined') surf.infos(); return; } const b = store.get(jeu.cle(), null); document.body.dataset.mode = jeu.mode; $('rec').textContent = LI.phrase + ' ' + (b && jeu.mode !== 'libre' ? 'Record : ' + temps(b) + '.' : { course: '2,2 km jusqu’à l’arrivée.', libre: 'Face sans arrivée : suivez les couloirs ou sautez les barres.', cross: 'Six au départ, 1,5 km, tous les coups sont permis.' }[jeu.mode]); }
