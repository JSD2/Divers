'use strict';
// Végétation, sol et image finale, à partir des photos et maillages d'assets.js.

// brume : moins dense en altitude, jamais totalement opaque
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix', 'fogFactor *= .93;\n gl_FragColor.rgb = mix');
// les ombres s'estompent au bord de la zone calculée au lieu de s'y couper net
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace('return shadow;', 'vec2 eb = abs(shadowCoord.xy - .5); return mix(shadow, 1., smoothstep(.36, .49, max(eb.x, eb.y)));');

// ---------- Décodage ----------
const bytes = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
function unpack(q) {
  const g = new THREE.BufferGeometry(), f = (s, T, k) => { const a = new T(bytes(s)), o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] / k; return o; };
  g.setAttribute('position', new THREE.BufferAttribute(f(q.p, Int16Array, q.k || 8000), 3)); g.setAttribute('normal', new THREE.BufferAttribute(f(q.n, Int8Array, 127), 3)); g.setAttribute('uv', new THREE.BufferAttribute(f(q.u, Int16Array, q.uk || 1024), 2));
  g.setIndex(new THREE.BufferAttribute(q.v < 65536 ? new Uint16Array(bytes(q.i)) : new Uint32Array(bytes(q.i)), 1)); return g;
}
const IMG = {}, AVG = {};
async function loadAssets() {
  await Promise.all(Object.entries(ASSETS.img).map(([k, u]) => new Promise((r, j) => { const i = new Image(); i.onload = () => { IMG[k] = i; r(); }; i.onerror = j; i.src = u; })));
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  const pixels = (im, s = im.width) => { c.width = c.height = s; x.clearRect(0, 0, s, s); x.drawImage(im, 0, 0, s, s); return x.getImageData(0, 0, s, s); };
  const lin = v => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  const photo = (k, im = IMG[k], srgb = true) => { const t = new THREE.Texture(im); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; TEX[k] = t; const d = pixels(im, 64).data, a = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let q = 0; q < 3; q++) a[q] += lin(d[i + q]) / 4096; AVG[k] = new THREE.Vector3(...a); };
  // feuillages : pixels transparents remplis de la teinte moyenne ; variante en luminance pour les teintes de saison
  const leaf = (k, im, gray, gain = 1) => {
    const I = pixels(im), d = I.data, n = I.width, o = new Uint8Array(d.length), a = [0, 0, 0, 0]; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { a[0] += d[i]; a[1] += d[i + 1]; a[2] += d[i + 2]; a[3]++; } for (let q = 0; q < 3; q++) a[q] /= a[3]; const L = .3 * a[0] + .59 * a[1] + .11 * a[2];
    for (let y = 0; y < n; y++) for (let i = 0; i < n; i++) { const s = (y * n + i) * 4, t = ((n - 1 - y) * n + i) * 4, u = d[s + 3] > 110; let p = u ? [d[s], d[s + 1], d[s + 2]] : a; if (gray) { const l = clamp((.3 * p[0] + .59 * p[1] + .11 * p[2]) / L * 178, 0, 255); p = [l, l, l]; } o[t] = p[0]; o[t + 1] = p[1]; o[t + 2] = p[2]; o[t + 3] = Math.min(255, d[s + 3] * gain); }
    const t = new THREE.DataTexture(o, n, n); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; TEX[k] = t;
  };
  leaf('f_pin', IMG.f_pine, false, 1.2); leaf('f_pinG', IMG.f_pine, true, 1.2); leaf('f_chene', IMG.f_oak, false, 1.2); leaf('f_cheneG', IMG.f_oak, true, 1.2); leaf('f_frene', IMG.f_ash, false, 1.2); leaf('f_freneG', IMG.f_ash, true, 1.2); leaf('f_tremble', IMG.f_aspen, false, 1.2); leaf('touffe', IMG.touffe, true, 1.5);
  for (const k of ['herbe', 'terre', 'chene', 'pin', 'roche', 'planche', 'neige', 'falaise', 'beton', 'litiere', 'aiguilles', 'chemin', 'tole', 'sable']) if (IMG[k]) photo(k); for (const k of ['terreN', 'cheneN', 'pinN', 'rocheN', 'falaiseN', 'plancheN', 'litiereN', 'toleN', 'herbeN']) if (IMG[k]) photo(k, IMG[k], false);
  for (const k of Object.keys(ASSETS.ciels)) { const t = TEX['ciel_' + k] = new THREE.Texture(IMG['ciel_' + k]); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
  for (const k in IMG) if (k.startsWith('fusil_')) { photo(k, IMG[k], !/_(arm|n)$/.test(k)); TEX[k].flipY = false; }
  for (const k of ['planche', 'plancheN']) TEX[k].repeat.setScalar(.5);
  const T = ASSETS.trees; TREES.pin1 = tri(T.pin1); TREES.pin2 = tri(T.pin2); TREES.chene = tri(T.chene); TREES.frene = tri(T.frene); TREES.tremble = tri(T.tremble); TREES.buisson = tri(T.buisson); ROCKS.push(...ASSETS.rocks.map(unpack)); function tri(a) { return a.map(q => ({ b: unpack(q.b), l: unpack(q.l) })); }
}
const TREES = {}, ROCKS = [];

// ---------- Matériaux ----------
// bords de feuillage adoucis par le multi-échantillonnage : supprime le fourmillement
const A2C = `{ float w=max(fwidth(diffuseColor.a),.0001); diffuseColor.a=clamp((diffuseColor.a-alphaTest)/w+.5,0.,1.); if(diffuseColor.a<.02) discard; }`;
const MIP = (n) => `#include <map_fragment>\n { vec2 q=vMapUv*${n}.; float ml=max(0.,.5*log2(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q))))); diffuseColor.a*=1.+ml*.13; }`;
const NOFLIP = THREE.ShaderChunk.normal_fragment_begin.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;');
const sunU = { d: { value: V3() }, c: { value: new THREE.Color() } };
const BACKLIGHT = '\n totalEmissiveRadiance+=diffuseColor.rgb*sunC*(.05+.3*pow(max(dot(normalize(-vViewPosition),normalize((viewMatrix*vec4(sunD,0.)).xyz)),0.),4.));';
function leafMat(map, amp) {
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: .38, side: THREE.DoubleSide, alphaToCoverage: true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uT: U.t, uWind: U.wind, sunD: sunU.d, sunC: sunU.c });
    s.vertexShader = 'uniform float uT;uniform vec2 uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { vec3 ip=instanceMatrix[3].xyz; float k=length(uWind)*${amp}*position.y; float ph=uT*1.5+ip.x*.13+ip.z*.17; transformed.x+=k*(sin(ph)+.3*sin(uT*3.1+position.x*22.+position.y*13.)); transformed.z+=k*.7*cos(ph*.8+position.z*17.); }
      #endif`);
    s.fragmentShader = '#undef OPAQUE\nuniform vec3 sunD,sunC;\n' + s.fragmentShader.replace('#include <map_fragment>', MIP(512)).replace('#include <alphatest_fragment>', A2C).replace('#include <normal_fragment_begin>', NOFLIP).replace('#include <emissivemap_fragment>', BACKLIGHT);
  };
  m.customProgramCacheKey = () => 'leaf' + amp; return m;
}

// ---------- Forêt : maillage détaillé, simplifié, puis image ----------
class Flora {
  constructor(world, B) {
    this.world = world; this.list = []; this.kinds = {}; this.disp = []; const snow = B.snow === 1, fall = B.fall, add = (k, src, map, tint, bark, barkN, bare, jit) => {
      const d = this.kinds[k] = { i: Object.keys(this.kinds).length, lod: [], rx: 0 }, bm = new THREE.MeshStandardMaterial({ map: TEX[bark], normalMap: TEX[barkN], vertexColors: true, roughness: .95 }), lm = leafMat(TEX[map], '.012'); this.disp.push(bm, lm);
      TREES[src].forEach((q, li) => { const b = q.b.clone(), l = q.l.clone(), r = rng(8); paint(b, () => [.8, .78, .75]); let rx = 0; const P = l.attributes.position, N = l.attributes.normal, n = P.count, C = new Float32Array(n * 3), cy = src.startsWith('pin') ? null : .62, c = new THREE.Color(), t = new THREE.Color(tint), w = new THREE.Color('#e9eef4'); for (let i = 0; i < n; i++) rx = Math.max(rx, Math.hypot(P.getX(i), P.getZ(i)));
        for (let i = 0; i < n; i += 4) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), R = Math.hypot(x, z), cr = cy ? rx : rx * (1.12 - y) + .02, o = clamp(R / cr, 0, 1), ao = lerp(.34, 1.08, smooth(.05, .95, cy ? Math.max(o, (y - .45) * 1.6) : o)) * (.82 + r() * .3); c.copy(t).offsetHSL((r() - .5) * jit, 0, (r() - .5) * .06); if (snow && r() < .5) c.lerp(w, .9).multiplyScalar(1.25); for (let k = i; k < i + 4; k++) { C.set([c.r * ao, c.g * ao, c.b * ao], k * 3); const v = V3(P.getX(k), (P.getY(k) - (cy ?? P.getY(k) - .06)) * 1.1, P.getZ(k)).normalize(); v.y += .3; v.lerp(V3().fromBufferAttribute(N, k), .22).normalize(); N.setXYZ(k, v.x, v.y, v.z); } } l.setAttribute('color', new THREE.BufferAttribute(C, 3)); d.rx = Math.max(d.rx, rx);
        const cap = li ? (LITE ? 260 : 700) : (LITE ? 24 : 70), ms = [new THREE.InstancedMesh(b, bm, cap)]; if (!bare) ms.push(new THREE.InstancedMesh(l, lm, cap)); for (const m of ms) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0; m.setColorAt(0, new THREE.Color('#fff')); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); world.group.add(m); this.disp.push(m.geometry); } if (ms[1]) ms[1].instanceColor.setUsage(THREE.DynamicDrawUsage); d.lod.push({ ms, cap, n: 0 }); });
    };
    const paint = (g, f) => { const n = g.attributes.position.count, C = new Float32Array(n * 3); for (let i = 0; i < n; i++) C.set(f(i), i * 3); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); };
    add('pin1', 'pin1', snow ? 'f_pinG' : 'f_pin', snow ? '#5f7a5c' : fall ? '#a9b083' : '#b9c79c', 'pin', 'pinN', false, .03); add('pin2', 'pin2', snow ? 'f_pinG' : 'f_pin', snow ? '#6a8060' : fall ? '#b0ad7c' : '#a8bd92', 'pin', 'pinN', false, .03);
    add('chene', 'chene', fall ? 'f_cheneG' : 'f_chene', fall ? '#fff' : '#a9b38a', 'chene', 'cheneN', snow, .03); add('frene', 'frene', fall ? 'f_freneG' : 'f_frene', fall ? '#fff' : '#b7c295', 'chene', 'cheneN', snow, .03); add('tremble', 'tremble', fall || snow ? 'f_tremble' : 'f_freneG', fall ? '#d8c39a' : '#7d9348', 'chene', 'cheneN', snow, .04);
    this.atlas();
  }
  // 8 vues de chaque essence, dessinées une fois au chargement
  atlas() {
    const K = Object.keys(this.kinds), n = K.length, s = LITE ? 128 : 256, W = s * 8, H = s * 1.5 * n, rt = this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4, samples: 4 }), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-.5, .5, 1.02, -.01, -5, 5), R = renderer; sc.matrixWorldAutoUpdate = true;
    const old = R.getClearColor(new THREE.Color()), oa = R.getClearAlpha(), ac = R.autoClear, tm = R.toneMapping; R.toneMapping = THREE.NoToneMapping; R.setClearColor(0, 0); R.autoClear = false; R.setRenderTarget(rt); R.clear();
    K.forEach((k, j) => { const d = this.kinds[k], L = d.lod[0].ms, w = Math.max(d.rx * 1.04, .16); d.w = w; cam.left = -w; cam.right = w; cam.updateProjectionMatrix(); const g = new THREE.Group(); for (const m of L) { const q = new THREE.MeshBasicMaterial({ map: m.material.map, vertexColors: true, alphaTest: m === L[1] ? .3 : 0, side: THREE.DoubleSide }); g.add(new THREE.Mesh(m.geometry, q)); } sc.add(g); for (let v = 0; v < 8; v++) { g.rotation.y = -v / 8 * TAU; rt.viewport.set(v * s, j * s * 1.5, s, s * 1.5); rt.scissor.copy(rt.viewport); rt.scissorTest = true; R.setRenderTarget(rt); R.render(sc, cam); } sc.remove(g); g.children.forEach(c => c.material.dispose()); });
    rt.scissorTest = false; rt.viewport.set(0, 0, W, H); R.setRenderTarget(null); R.setClearColor(old, oa); R.autoClear = ac; R.toneMapping = tm; R.setRenderTarget(rt); R.setRenderTarget(null);
    const cap = this.cap = LITE ? 7000 : 20000, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); g.setIndex([0, 1, 2, 2, 1, 3]);
    this.aP = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.aQ = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); this.aC = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); for (const a of [this.aP, this.aQ, this.aC]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', this.aP); g.setAttribute('aQ', this.aQ); g.setAttribute('aC', this.aC); g.instanceCount = 0;
    const m = new THREE.MeshLambertMaterial({ map: rt.texture, alphaTest: .4, alphaToCoverage: true });
    m.onBeforeCompile = q => { Object.assign(q.uniforms, { sunD: sunU.d, sunC: sunU.c });
      q.vertexShader = 'attribute vec4 aP;attribute vec3 aQ,aC;varying vec3 vC;\n' + q.vertexShader.replace('#include <beginnormal_vertex>', `vec3 tc=normalize(vec3(cameraPosition.x-aP.x,0.,cameraPosition.z-aP.z)); vec3 rt=vec3(tc.z,0.,-tc.x); vec3 objectNormal=normalize(rt*position.x*.9+tc*.65+vec3(0.,.35+position.y*.35,0.));`)
        .replace('#include <uv_vertex>', `#include <uv_vertex>\n { float a=atan(cameraPosition.x-aP.x,cameraPosition.z-aP.z)-aQ.y; float v=mod(floor(a/6.2831853*8.+.5),8.); vMapUv=vec2((v+mix(.004,.996,uv.x))/8.,(aQ.x+mix(.002,.998,uv.y))/${n}.); vC=aC; }`)
        .replace('#include <begin_vertex>', 'vec3 transformed=aP.xyz+rt*position.x*aQ.z*aP.w+vec3(0.,(position.y*1.03-.01)*aP.w,0.);');
      q.fragmentShader = '#undef OPAQUE\nvarying vec3 vC;uniform vec3 sunD,sunC;\n' + q.fragmentShader.replace('#include <map_fragment>', `{ vec4 t=texture2D(map,vMapUv); vec2 q=vMapUv*vec2(${W}.,${H}.); float ml=max(0.,.5*log2(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q))))); diffuseColor=vec4(t.rgb/max(t.a,.02)*vC,t.a*(1.+ml*.06)); }`).replace('#include <alphatest_fragment>', A2C).replace('#include <normal_fragment_begin>', NOFLIP).replace('#include <emissivemap_fragment>', BACKLIGHT); };
    m.customProgramCacheKey = () => 'imp' + n + W; const me = this.imp = new THREE.Mesh(g, m); me.frustumCulled = false; me.receiveShadow = true; this.world.group.add(me); this.disp.push(m, g);
  }
  plant(k, x, y, z, h, ry, col) { const d = this.kinds[k]; this.list.push({ d, x, y, z, h, ry, c: new THREE.Color(col), m: new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V3(h, h, h)), l: 2 }); }
  // Niveau de détail de chaque arbre : fonction de la distance et du grossissement seulement, jamais de la direction regardée.
  // Les places de modèles détaillés sont réparties par secteur angulaire, au plus proche d'abord.
  rank(cam, half, zoom, A, B) {
    const L = this.rk ??= { x: 1e9, z: 0, zoom: 0, A: 0 }; if (Math.hypot(cam.x - L.x, cam.z - L.z) < 1.5 && Math.abs(zoom / L.zoom - 1) < .04 && A === L.A) return; Object.assign(L, { x: cam.x, z: cam.z, zoom, A });
    const nb = Math.max(1, Math.floor(TAU / Math.min(TAU, 2.6 * half))), sh = Math.min(nb, 2), S = {}; for (const t of this.list) t.dd = Math.hypot(t.x - cam.x, t.y + t.h * .5 - cam.y, t.z - cam.z); const o = this.near ??= this.list.slice(); o.sort((a, b) => a.dd - b.dd);
    for (const t of o) { const e = t.dd / zoom, b = Math.min(nb - 1, Math.floor((Math.atan2(t.x - cam.x, t.z - cam.z) + Math.PI) / TAU * nb)), c = (S[t.d.i] ??= [new Uint16Array(nb), new Uint16Array(nb)]); let l = e < A * (t.l === 0 ? 1.12 : 1) ? 0 : e < B * (t.l <= 1 ? 1.12 : 1) ? 1 : 2; if (l === 0 && c[0][b] >= t.d.lod[0].cap / sh) l = 1; if (l === 1 && c[1][b] >= t.d.lod[1].cap * .8 / sh) l = 2; if (l < 2) c[l][b]++; t.l = l; }
  }
  update(cam, dir, half, zoom, focus, far) {
    for (const k in this.kinds) for (const l of this.kinds[k].lod) l.n = 0; let n = 0; const P = this.aP.array, Q = this.aQ.array, C = this.aC.array, cone = Math.cos(Math.min(1.5, half * 1.25 + .06)), A = (LITE ? 20 : 38) * lodQ, B = (LITE ? 60 : 125) * lodQ; this.rank(cam, half, zoom, A, B);
    for (const t of this.list) {
      const dx = t.x - cam.x, dz = t.z - cam.z, dy = t.y + t.h * .5 - cam.y, d = Math.hypot(dx, dy, dz), an = Math.acos(clamp((dx * dir.x + dy * dir.y + dz * dir.z) / d, -1, 1)) - Math.min(1.5, half * 1.25), see = d < 40 || an < t.h * .7 / d, nearF = far ? an < 45 / d : (t.x - focus.x) ** 2 + (t.z - focus.z) ** 2 < 8100; if (!see && !nearF) continue;
      let l = t.l; if (!see && l < 1) l = 1; if (l === 0 && t.d.lod[0].n >= t.d.lod[0].cap) l = 1; if (l === 1 && t.d.lod[1].n >= t.d.lod[1].cap) l = 2;
      if (l < 2) { const L = t.d.lod[l], i = L.n++; for (const m of L.ms) { t.m.toArray(m.instanceMatrix.array, i * 16); } if (L.ms[1]) t.c.toArray(L.ms[1].instanceColor.array, i * 3); }
      else if (n < this.cap && see) { P[n * 4] = t.x; P[n * 4 + 1] = t.y; P[n * 4 + 2] = t.z; P[n * 4 + 3] = t.h; Q[n * 3] = t.d.i; Q[n * 3 + 1] = t.ry; Q[n * 3 + 2] = t.d.w; t.c.toArray(C, n * 3); n++; }
    }
    for (const k in this.kinds) for (const l of this.kinds[k].lod) for (const m of l.ms) { m.count = l.n; m.visible = l.n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    this.imp.geometry.instanceCount = n; this.aP.needsUpdate = this.aQ.needsUpdate = this.aC.needsUpdate = true;
  }
  dispose() { this.rt.dispose(); this.disp.forEach(d => d.dispose()); }
}

Object.assign(World.prototype, {
  buildFlora(B) {
    const r = this.r, q = LITE ? .4 : 1, F = this.flora = new Flora(this, B), snow = B.snow === 1, p = this.cfg.perch, c = this.cfg.camp; let n = 0; const want = 7000 * q, plant = (x, z, y, f, inside) => {
      const pine = this.N.n(x / 90 + 9, z / 90) * .4 + r() < B.mixP, edge = 1 - f * .35, ry = r() * TAU; let k, h, col = '#fff';
      if (pine) { k = r() < .55 ? 'pin1' : 'pin2'; h = (13 + r() * 13) * (r() < .16 ? .45 : 1); col = new THREE.Color().setHSL(.2 + r() * .06, .12, .72 + r() * .2); } else { k = ['chene', 'chene', 'frene', 'tremble'][r() * 4 | 0]; h = (9 + r() * 8) * (r() < .15 ? .5 : 1); col = k === 'tremble' ? new THREE.Color().setScalar(.8 + r() * .3) : B.fall ? new THREE.Color(B.leaves[r() * B.leaves.length | 0]).offsetHSL((r() - .5) * .03, 0, (r() - .5) * .07) : new THREE.Color().setScalar(.75 + r() * .35); }
      F.plant(k, x, y - .12, z, h, ry, col); if (inside) this.addTrunk(x, z, (pine ? .019 : .028) * h, h * .8, pine ? h : -h); };
    const g = new Set(), key = (x, z) => (x / 2.6 | 0) + ',' + (z / 2.6 | 0);
    for (let i = 0; i < 60000 && n < want; i++) { const x = (r() - .5) * (MAP - 10), z = (r() - .5) * (MAP - 10), f = this.forest(x, z); if (r() > f * .95 + (f > 0 && r() < .015 ? .3 : 0)) continue; const k = key(x, z); if (g.has(k)) continue; g.add(k); n++; plant(x, z, this.height(x, z), f, true); }
    // au-delà de la carte : la forêt continue sur les collines
    for (let i = 0, m = 0; i < 60000 && m < 9000 * q; i++) { const a = r() * TAU, d = 800 + r() ** 1.3 * 1500, x = Math.cos(a) * d * 1.05, z = Math.sin(a) * d * 1.05; if (Math.max(Math.abs(x), Math.abs(z)) < HALF + 5) continue; const f = smooth(-.2, .1, this.N.fbm(x / 210 + 60, z / 210 + 31, 3)); if (r() > f * (B.loin ?? 1)) continue; const y = this.raw(x, z), s = Math.hypot(this.raw(x + 6, z) - y, this.raw(x, z + 6) - y) / 6; if (s > .85 || y > 300 + 60 * r()) continue; m++; plant(x, z, y - 1.6, f, false); }
    // buissons et rochers : grandeur réelle, fondus par taille au loin
    this.props = []; const inst = (geo, mat, cap, rng0) => { const m = new THREE.InstancedMesh(geo, mat, cap); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0; m.setColorAt(0, new THREE.Color('#fff')); this.group.add(m); const o = { m, cap, list: [], range: rng0 }; this.props.push(o); return o; }, put = (o, x, z, s, col, dy = 0, tilt = 0) => o.list.push({ x, y: this.height(x, z) + dy, z, s, q: new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - .5) * tilt, r() * TAU, (r() - .5) * tilt)), c: new THREE.Color(col) });
    const bl = TREES.buisson[0].l.clone(), P = bl.attributes.position, C = new Float32Array(P.count * 3), bn = bl.attributes.normal; let mr = 0; for (let i = 0; i < P.count; i++) mr = Math.max(mr, Math.hypot(P.getX(i), P.getZ(i))); for (let i = 0; i < P.count; i++) { const a = lerp(.35, 1.1, clamp(P.getY(i) * .6 + Math.hypot(P.getX(i), P.getZ(i)) / mr * .5, 0, 1)); C.set([a, a, a], i * 3); const v = V3(P.getX(i), P.getY(i) + .2, P.getZ(i)).normalize(); bn.setXYZ(i, v.x, v.y, v.z); } bl.setAttribute('color', new THREE.BufferAttribute(C, 3));
    const bush = inst(bl, leafMat(TEX.f_freneG, '.03'), LITE ? 60 : 220, 120); if (!snow) for (let i = 0, k = 0; i < 12000 && k < 1500 * q; i++) { const x = (r() - .5) * MAP * .96, z = (r() - .5) * MAP * .96, f = this.forest(x, z); if (B.brousse ? this.height(x, z) < this.waterY + .6 || this.slope(x, z) > .6 || Math.hypot(x - p.x, z - p.z) < 9 || c && (Math.hypot(x - c.x, z - c.z) < c.r * 1.1 || Math.abs((x - p.x) * (c.z - p.z) - (z - p.z) * (c.x - p.x)) / Math.hypot(c.x - p.x, c.z - p.z) < 30) || r() > .25 : f < .06 || r() > .2 + (1 - Math.abs(f - .4) * 1.6)) continue; k++; put(bush, x, z, (B.brousse ? .35 : .7) + r() * (B.brousse ? .8 : 1.3), new THREE.Color(B.leaves[r() * B.leaves.length | 0]).lerp(new THREE.Color(B.blade[0]), B.brousse ? .2 : .5), -.05); }
    const rm = new THREE.MeshStandardMaterial({ map: TEX.roche, normalMap: TEX.rocheN, roughness: .95, color: '#fff' }), rs = ROCKS.map(g => inst(g, rm, LITE ? 40 : 110, 240));
    for (let i = 0, k = 0; i < 9000 && k < 620 * (B.rochers || 1); i++) { const x = (r() - .5) * MAP * .96, z = (r() - .5) * MAP * .96; if (Math.hypot(x - p.x, z - p.z) < 12 || c && Math.hypot(x - c.x, z - c.z) < c.r) continue; const near = this.cfg.camp && Math.abs(x - p.x) < 40; if (near && this.slope(x, z) < .3) continue; if (r() > .1 + this.slope(x, z) * 1.2) continue; k++; const s = .25 + r() ** 3 * 2.4; put(rs[k % 3], x, z, s, (B.caillou ? new THREE.Color(B.caillou).multiplyScalar(6.5) : new THREE.Color(3.4, 3.2, 3.05)).multiplyScalar(.8 + r() * .5), -s * .12, .5); }
    this._m = new THREE.Matrix4(); this._u = 0;
  },
  // herbe à la lunette : toutes les parcelles du champ, jusqu'à une distance fixée par le grossissement
  scopeGrass(cam, dir, half, zoom) {
    { const G = this.sCard, R0 = 90;
      // portée telle que le secteur entier tienne toujours dans la réserve de touffes
      const T = G.S / 8, rad = T * .75, room = G.cap * .9 * G.S * G.S / G.n, R = Math.min(R0 * zoom, 750, (Math.sqrt(rad * rad * 4 + 4 * half * room) - 2 * rad) / (2 * half)), a = G.at.array, X = Math.floor(cam.x / T), Z = Math.floor(cam.z / T), k = Math.ceil(R / T), L = [], th = Math.atan2(dir.x, dir.z); G.uK.value.w = R;
      for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) { const x = (X + i + .5) * T, z = (Z + j + .5) * T, dx = x - cam.x, dz = z - cam.z, d = Math.hypot(dx, dz); if (d > R + rad) continue; if (d > rad * 1.5) { if (Math.abs(ang(Math.atan2(dx, dz) - th)) > half + rad / d) continue; const y = this.height(x, z) + .5 - cam.y; if (Math.abs(Math.atan2(y, d) - Math.asin(dir.y)) > half + (rad * .7 + 1) / d) continue; } L.push([d, X + i, Z + j]); }
      L.sort((p, q) => p[0] - q[0]); let n = 0; for (const [, i, j] of L) { const l = G.tiles[(i & 7) * 8 + (j & 7)], ox = (i >> 3) * G.S, oz = (j >> 3) * G.S; if (n + l.length / 4 > G.cap) break; for (let q = 0; q < l.length; q += 4) { const m = n++ * 4; a[m] = l[q] + ox; a[m + 1] = l[q + 1] + oz; a[m + 2] = l[q + 2]; a[m + 3] = l[q + 3]; } }
      G.me.geometry.instanceCount = n; G.at.clearUpdateRanges?.(); G.at.needsUpdate = true;
    }
  },
  updateNature(cam, dir, half, zoom, focus, far) {
    if (far) this.scopeGrass(cam, dir, half, zoom);
    this.flora.update(cam, dir, half, zoom, focus, far); const cs = Math.min(1.5, half * 1.25), M = this._m, s = V3(), p = V3();
    for (const o of this.props) { let n = 0; for (const t of o.list) { const dx = t.x - cam.x, dy = t.y - cam.y, dz = t.z - cam.z, d = Math.hypot(dx, dy, dz), e = d / zoom / (.4 + t.s * .6); if (e > o.range || n >= o.cap) continue; if (d > 25 && Math.acos(clamp((dx * dir.x + dy * dir.y + dz * dir.z) / d, -1, 1)) > cs + 3 / d) continue; s.setScalar(t.s * smooth(1, .8, e / o.range)); M.compose(p.set(t.x, t.y, t.z), t.q, s); M.toArray(o.m.instanceMatrix.array, n * 16); t.c.toArray(o.m.instanceColor.array, n * 3); n++; } o.m.count = n; o.m.visible = n > 0; o.m.instanceMatrix.needsUpdate = true; o.m.instanceColor.needsUpdate = true; }
  },
  // ombre calée sur la grille de texels, dans le repère de la lumière : elle ne « nage » plus
  shadowAt(p, size) {
    const s = this.sun, c = s.shadow.camera, z = this.sunDir, rx = V3(z.z, 0, -z.x).normalize(), uy = V3().crossVectors(z, rx); sunU.d.value.copy(z); sunU.c.value.copy(s.color).multiplyScalar(s.intensity * .3);
    if (c.right !== size) { c.left = c.bottom = -size; c.right = c.top = size; c.near = 1; c.far = 900; c.updateProjectionMatrix(); }
    const t = 2 * size / s.shadow.mapSize.x, a = Math.round(p.dot(rx) / t) * t, b = Math.round(p.dot(uy) / t) * t, d = p.dot(z); s.target.position.set(0, 0, 0).addScaledVector(rx, a).addScaledVector(uy, b).addScaledVector(z, d); s.position.copy(s.target.position).addScaledVector(z, 420);
  },
  buildGrass(B) {
    const HGT = `vec2 HF(vec2 p){vec2 q=clamp((p+${HALF.toFixed(1)})/${CELL.toFixed(3)},0.,${(GN - .01).toFixed(2)});ivec2 i=ivec2(q);vec2 f=q-vec2(i);vec2 a=texelFetch(tH,i,0).rg,b=texelFetch(tH,i+ivec2(1,0),0).rg,c=texelFetch(tH,i+ivec2(0,1),0).rg,d=texelFetch(tH,i+ivec2(1,1),0).rg;return f.x+f.y<=1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}`;
    const make = (S, n, blades, scope = 0) => {
      const s = new THREE.BufferGeometry(), P = [], X = [], I = [], r = rng(77);
      if (blades) for (let b = 0; b < 8; b++) { const a = r() * TAU, d = r() * .2, x = Math.cos(a * 3) * d, z = Math.sin(a * 3) * d, h = .55 + r() * .6, w = .0052 + r() * .004, ln = .1 + r() * .42, k = P.length / 3, ca = Math.cos(a), sa = Math.sin(a); for (let j = 0; j < 4; j++) { const t = j / 3, y = h * (t - ln * .25 * t * t), o = ln * h * t * t; for (const e of j < 3 ? [-1, 1] : [0]) { P.push(x + ca * o, y, z + sa * o); X.push(-sa * e * w * (1 - t * .55), ca * e * w * (1 - t * .55), t, r.v = b / 8); } } I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4, k + 4, k + 3, k + 5, k + 4, k + 5, k + 6); }
      else for (let c = 0; c < 3; c++) { const a = c / 3 * Math.PI, k = P.length / 3; for (const [u, v] of [[-.5, 0], [.5, 0], [-.5, 1], [.5, 1]]) { P.push(Math.cos(a) * u * 1.15, v * 1.05, Math.sin(a) * u * 1.15); X.push(u + .5, v, v, .5); } I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((v, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aX', new THREE.Float32BufferAttribute(X, 4)); g.setIndex(I);
      const o = new Float32Array(n * 4); for (let i = 0; i < n; i++) o.set([r() * S, r() * S, r() * TAU, r()], i * 4); let at = new THREE.InstancedBufferAttribute(o, 4), tiles; const cap = scope || n;
      if (scope) { tiles = Array.from({ length: 64 }, () => []); for (let i = 0; i < n; i++) tiles[Math.min(7, o[i * 4] / S * 8 | 0) * 8 + Math.min(7, o[i * 4 + 1] / S * 8 | 0)].push(...o.subarray(i * 4, i * 4 + 4)); at = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); at.setUsage(THREE.DynamicDrawUsage); } g.setAttribute('aO', at); g.instanceCount = scope ? 0 : n;
      const uC = { value: new THREE.Vector2() }, uK = { value: new THREE.Vector4(0, 0, .0011, 0) }, m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...(blades ? {} : { alphaTest: .35, alphaToCoverage: true }) });
      m.onBeforeCompile = q => {
        Object.assign(q.uniforms, { uC, uK, tH: { value: this.hTex }, tG: { value: TEX.touffe }, uT: U.t, uWind: U.wind, cA: { value: new THREE.Color(B.blade[0]) }, cB: { value: new THREE.Color(B.blade[1]) }, tN: { value: TEX.noise }, sunD: sunU.d, sunC: sunU.c });
        q.vertexShader = `attribute vec4 aO,aX;uniform vec2 uC,uWind;uniform vec4 uK;uniform float uT;uniform sampler2D tH,tN;uniform vec3 cA,cB;varying vec3 vG;varying vec2 vU;\n${HGT}\n` + q.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);').replace('#include <begin_vertex>', `
          vec2 wp=${scope ? 'aO.xy' : `mod(aO.xy-uC+${(S / 2).toFixed(1)},${S.toFixed(1)})-${(S / 2).toFixed(1)}+uC`}; vec2 hg=HF(wp); vec4 gn=textureLod(tN,wp/37.,0.),g2=textureLod(tN,wp/9.,0.); float dc=distance(wp,cameraPosition.xz), rel=${scope ? '.36+.13*smoothstep(.6,1.,dc/uK.w)' : `length(wp-uC)/${S.toFixed(1)}`};
          float sc=(.4+aO.w*.6)*smoothstep(.1,.7,hg.g*(.35+gn.g*.7+g2.g*.4))*(1.-smoothstep(.36,.49,rel))*mix(1.,smoothstep(uK.x*.25,uK.x,dc),step(.01,uK.x))*(.75+.6*gn.b);
          float ca=cos(aO.z),sa=sin(aO.z); vec3 b=position;
          ${blades ? 'float mw=max(1.,uK.z*dc/max(.0045*sc,.0005)); mw=min(mw,4.); b.xz+=aX.xy*mw/max(sc,.2);' : `sc*=smoothstep(uK.y*.7,uK.y,dc+aO.w*uK.y*.2);`}
          vec3 transformed=vec3(b.x*ca-b.z*sa,b.y,b.x*sa+b.z*ca)*sc; float t=aX.z;
          float w=(.45+.55*sin(uT*1.7+wp.x*.23+wp.y*.19)+.2*sin(uT*4.3+aO.z*4.))*.11; transformed.xz+=uWind*w*t*t*sc; transformed+=vec3(wp.x,hg.r-.02,wp.y);
          float dry=clamp(gn.g*.9+(fract(aO.w*7.+aX.w*3.)-.5)*.55+(g2.r-.5)*.3,0.,1.); vG=mix(cA,cB,dry)*mix(.3,1.12,smoothstep(0.,.85,t))*(.8+.4*fract(aO.w*13.+aX.w)); vU=aX.xy;`);
        q.fragmentShader = (blades ? '' : '#undef OPAQUE\n') + 'varying vec3 vG;varying vec2 vU;uniform sampler2D tG;uniform vec3 sunD,sunC;\n' + q.fragmentShader.replace('#include <map_fragment>', blades ? 'diffuseColor.rgb=vG;' : 'vec4 tg=texture2D(tG,vU);{vec2 q=vU*512.; float ml=max(0.,.5*log2(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q))))); diffuseColor=vec4(vG*(.35+tg.r*1.3),tg.a*(1.+ml*.25));}').replace('#include <alphatest_fragment>', blades ? '' : A2C).replace('#include <normal_fragment_begin>', NOFLIP).replace('#include <emissivemap_fragment>', BACKLIGHT);
      };
      m.customProgramCacheKey = () => 'g' + S + blades + !!scope; const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.receiveShadow = true; this.group.add(me); return { me, uC, uK, S, n, at, tiles, cap };
    };
    const q = LITE ? .35 : 1; this.gBlade = make(46, 13000 * q | 0, true); this.gCard = make(170, 17000 * q | 0, false); this.sCard = make(170, 17000 * q | 0, false, 26000 * q | 0); this.sCard.me.visible = false;
  },
  groundMat(B) {
    const m = new THREE.MeshLambertMaterial(), C = s => ({ value: new THREE.Color(s) }), c = this.cfg.camp, T = k => ({ value: TEX[k] }), wood = B.fall ? 'litiere' : 'aiguilles', cliff = TEX.falaise ? 'falaise' : null, snowT = TEX.neige ? 'neige' : null;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { tN: T('noise'), tH1: T(B.sol || 'herbe'), tD: T('terre'), tDn: T('terreN'), tL: T(wood), tR: cliff ? T(cliff) : T('noise'), tS: snowT ? T(snowT) : T('noise'), aH: { value: AVG[B.sol || 'herbe'] }, aD: { value: AVG.terre }, aL: { value: AVG[wood] }, aR: { value: cliff ? AVG[cliff] : V3(.5, .5, .5) }, aS: { value: snowT ? AVG[snowT] : V3(1, 1, 1) }, gA: C(B.gA), gB: C(B.gB), gL: C(B.litter), gR: C(B.rock), gD: C(B.dirt), uSnow: { value: B.snow }, uCamp: { value: c && !c.fill ? V3(c.x, c.z, c.r) : V3(0, 0, -1) }, uW: { value: this.waterY } });
      s.vertexShader = 'attribute float aF;varying float vF;varying vec3 vW;varying vec3 vWN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vF=aF;vW=position;vWN=normal;');
      s.fragmentShader = `uniform sampler2D tN,tH1,tD,tDn,tL,tR,tS;uniform vec3 aH,aD,aL,aR,aS,gA,gB,gL,gR,gD,uCamp;uniform float uSnow,uW;varying float vF;varying vec3 vW;varying vec3 vWN;
        const mat2 RO=mat2(.8,.6,-.6,.8);
        vec3 det(sampler2D t,vec3 a,vec2 p,float s,float k){ vec3 x=texture2D(t,p/s).rgb,y=texture2D(t,RO*p/(s*2.7)+.37).rgb; return mix(x,y,k)/a; }
        float lum(vec3 c){return dot(c,vec3(.33));}\n` + s.fragmentShader
        .replace('#include <map_fragment>', `
          vec2 p=vW.xz; vec4 n1=texture2D(tN,p/2.7), n2=texture2D(tN,p.yx/23.), n3=texture2D(tN,p/171.), n4=texture2D(tN,RO*p/640.); float blend=smoothstep(.3,.7,n2.b);
          vec3 wn=normalize(vWN); float sl=1.-wn.y; vec3 dh=det(tH1,aH,p,1.9,blend), dd=det(tD,aD,p,2.3,blend), dl=det(tL,aL,p,2.6,blend);
          float gm=smoothstep(.28,.72,n3.b*.55+n2.g*.35+n4.b*.3-.08); vec3 col=mix(gA,gB,gm)*mix(vec3(1.),dh,.75)*(.62+.5*n2.b+.22*n1.g); float hgt=lum(dh)*.5;
          vec3 bare=gD*mix(vec3(1.),dd,.85)*(.8+.35*n2.g); float dm=smoothstep(.6,.8,n2.b*.5+n3.g*.5)*.55; if(uCamp.z>0.) dm=max(dm,smoothstep(1.2,.75,distance(p,uCamp.xy)/uCamp.z+(n2.g-.5)*.4)*.95);
          float fm=smoothstep(.12,.62,vF+(n2.g-.5)*.55); vec3 lit=gL*dl*(.7+.35*n2.g)*.8; dm=smoothstep(.3,.7,dm+(lum(dd)-1.)*.18*step(.05,dm)); 
          col=mix(col,lit,fm*.96); hgt=mix(hgt,lum(dl)*.55,fm); col=mix(col,bare,dm); hgt=mix(hgt,lum(dd)*.4,dm);
          float rm=smoothstep(.2,.42,sl+(n2.g-.5)*.1+(n3.g-.5)*.12); vec3 rock=vec3(0.);
          if(rm>.001){ vec3 w=pow(abs(wn),vec3(4.)); w/=w.x+w.y+w.z; ${cliff ? 'vec3 a=texture2D(tR,vW.zy/9.).rgb*w.x+texture2D(tR,vW.xz/9.).rgb*w.y+texture2D(tR,vW.xy/9.).rgb*w.z, b=texture2D(tR,vW.zy/53.).rgb*w.x+texture2D(tR,vW.xz/53.).rgb*w.y+texture2D(tR,vW.xy/53.).rgb*w.z; vec3 dr=mix(a,b,.5)/aR;' : 'vec4 a=texture2D(tN,vW.zy/vec2(23.,9.))*w.x+texture2D(tN,vW.xz/19.)*w.y+texture2D(tN,vW.xy/vec2(23.,9.))*w.z, b=texture2D(tN,vW.zy/vec2(3.7,2.))*w.x+texture2D(tN,vW.xz/3.)*w.y+texture2D(tN,vW.xy/vec2(3.7,2.))*w.z; vec3 dr=vec3(.35+.55*a.g+.4*a.a*b.g+.35*b.r);'} rock=gR*1.1*dr*(.7+.5*n3.g); col=mix(col,rock,rm); hgt=mix(hgt,lum(dr),rm); }
          float sn=uSnow>=1.?smoothstep(.1,.36,1.02-sl*2.-fm*.3-n2.g*.38+n3.b*.2-dm*.25):smoothstep(330.-uSnow*600.,420.-uSnow*600.,vW.y+(n3.g-.5)*160.)*smoothstep(.6,.3,sl);
          col=mix(col,vec3(.78,.83,.9)*(.93+.07*n2.b+.05*n1.r)*${snowT ? 'mix(vec3(1.),texture2D(tS,p/3.1).rgb/aS,.7)' : '1.'},sn); hgt=mix(hgt,n1.g*.25+n2.g*.35,sn);
          float wet=smoothstep(uW+1.6,uW+.1,vW.y); col*=1.-.55*wet; diffuseColor.rgb=col;`)
        // relief fin tiré de la luminance des photos, éteint au loin pour ne pas scintiller
        .replace('#include <normal_fragment_maps>', `{ float fade=smoothstep(.02,.002,length(fwidth(p))); vec2 nm=(texture2D(tDn,p/2.3).xy+texture2D(tDn,RO*p/6.1).xy-1.)*(.55*fade)*(1.-.75*sn); normal=normalize((viewMatrix*vec4(normalize(wn+vec3(nm.x,0.,nm.y)),0.)).xyz); }`);
    };
    return m;
  },
});

// ---------- Image finale ----------
const Post = {
  init() {
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; this.rt = new THREE.WebGLRenderTarget(4, 4, { ...o, samples: 4 }); this.lo = new THREE.WebGLRenderTarget(4, 4, { ...o, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const vs = 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', M = (fs, u) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
    this.down = M('uniform sampler2D t;varying vec2 v;void main(){vec3 c=texture2D(t,v).rgb; gl_FragColor=vec4(c==c?clamp(c,0.,12.):vec3(0.),1.);}', { t: { value: this.rt.texture } });
    this.out = M(`uniform sampler2D t,b;uniform vec2 px;uniform float uV,uE;varying vec2 v;
      vec3 aces(vec3 c){ const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c=A*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081); return clamp(B*c,0.,1.); }
      void main(){ vec3 c=texture2D(t,v).rgb, n=(texture2D(t,v+vec2(px.x,0.)).rgb+texture2D(t,v-vec2(px.x,0.)).rgb+texture2D(t,v+vec2(0.,px.y)).rgb+texture2D(t,v-vec2(0.,px.y)).rgb)*.25; c=max(c+clamp(c-n,-.12*c,.12*c)*.8,0.);
        vec3 g=textureLod(b,v,2.).rgb*.4+textureLod(b,v,3.5).rgb*.35+textureLod(b,v,5.).rgb*.25; c=mix(c,g,.075);
        c=aces(c*uE); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,.9); c=mix(c,c*c*(3.-2.*c),.16); vec2 q=v-.5; c*=1.-uV*dot(q,q)*1.1;
        gl_FragColor=vec4(mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)),1.); gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; }`, { t: { value: this.rt.texture }, b: { value: this.lo.texture }, px: { value: new THREE.Vector2() }, uV: { value: .55 }, uE: { value: 1.55 } });
    this.s = new THREE.Scene(); this.q = new THREE.Mesh(g, this.out); this.q.frustumCulled = false; this.s.add(this.q); this.c = new THREE.Camera();
  },
  size(w, h) { w = Math.max(2, w | 0); h = Math.max(2, h | 0); this.rt.setSize(w, h); this.lo.setSize(w >> 1, h >> 1); this.out.uniforms.px.value.set(1 / w, 1 / h); },
  finish() { const R = renderer; this.q.material = this.down; R.setRenderTarget(this.lo); R.render(this.s, this.c); this.q.material = this.out; R.setRenderTarget(null); R.render(this.s, this.c); },
};
