'use strict';
// Animaux et personnages articulés : maillages d'assets3.js, allures, pelage, tenue de l'arme.

const typed = (s, T) => new T(bytes(s)), geoCache = {};
function skinGeo(q, color) {
  const g = new THREE.BufferGeometry(), p = typed(q.p, Int16Array), n = typed(q.n, Int8Array), P = new Float32Array(p.length), N = new Float32Array(n.length); for (let i = 0; i < p.length; i++) { P[i] = p[i] / q.k; N[i] = n[i] / 127; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(typed(q.si, Uint8Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(typed(q.sw, Uint8Array), 4, true)); g.setIndex(new THREE.BufferAttribute(typed(q.i, Uint16Array), 1)); if (color) color(g); return g;
}
function skinned(geo, mat, parent, skel, r, y) { const m = new THREE.SkinnedMesh(geo, mat); m.boundingSphere = new THREE.Sphere(V3(0, y, 0), r); m.receiveShadow = true; parent.add(m); m.bind(skel, new THREE.Matrix4()); return m; }

// ---------- Animaux ----------
const FURLEN = { cerf: .015, biche: .013, chevreuil: .013, sanglier: .042, renard: .024, chamois: .02, loup: .027 };
const RESTUV = 'vec3 an=abs(vN0); vec2 uvR=an.x>max(an.y,an.z)?vP0.zy:an.y>an.z?vP0.xz:vP0.xy;';
function strandTex() { if (strand) return strand; const S = 256, d = new Uint8Array(S * S * 4), r = rng(4); for (let i = 0; i < S * S; i++) { d[i * 4] = r() * 255; d[i * 4 + 1] = 150 + r() * 105; d[i * 4 + 3] = 255; } strand = new THREE.DataTexture(d, S, S); strand.wrapS = strand.wrapT = THREE.RepeatWrapping; strand.magFilter = THREE.LinearFilter; strand.minFilter = THREE.LinearMipmapLinearFilter; strand.generateMipmaps = true; strand.anisotropy = 4; strand.needsUpdate = true; return strand; }
function coatMats(kind) {
  const len = FURLEN[kind], dens = (kind === 'sanglier' ? .75 : 1.35).toFixed(2), head = 'attribute float aF;varying vec3 vP0,vN0;varying float vL;\n', vary = '\n vP0=position;vN0=normal;vL=aF;', tone = `${RESTUV} vec4 b1=texture2D(tN,uvR*1.3+vN0.xz*.05), b2=texture2D(tN,uvR*vec2(5.,2.6)); diffuseColor.rgb*=mix(1.,(.74+.52*b1.g)*(.8+.4*b2.g),step(.01,vL));`;
  return MATS['robe' + kind] ??= (() => {
    const a = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88 }), f = new THREE.MeshLambertMaterial({ vertexColors: true, alphaTest: .3, alphaToCoverage: true });
    a.onBeforeCompile = s => { s.uniforms.tN = { value: TEX.noise }; s.vertexShader = head + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + vary); s.fragmentShader = 'varying vec3 vP0,vN0;varying float vL;uniform sampler2D tN;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + tone); }; a.customProgramCacheKey = () => 'robe';
    f.onBeforeCompile = s => {
      s.uniforms.tN = { value: TEX.noise }; s.uniforms.tS = { value: strandTex() }; s.vertexShader = 'attribute float aS;varying float vS;\n' + head + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + vary + `\n vS=aS; float fl=${len.toFixed(4)}*aF; transformed+=normal*fl*aS*(1.-.4*aS); transformed.z-=fl*aS*.85; transformed.y-=fl*aS*aS*.55;`);
      s.fragmentShader = '#undef OPAQUE\nvarying float vS,vL;varying vec3 vP0,vN0;uniform sampler2D tN,tS;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n if(vL<.02)discard;\n' + tone + `vec4 st=texture2D(tS,uvR*${dens}); float tk=st.r*.78+b2.r*.32; diffuseColor.rgb*=(.86+.95*vS)*(.8+.5*st.g); diffuseColor.a=.5+(tk-vS*.93-.03)*3.;`).replace('#include <alphatest_fragment>', 'if(diffuseColor.a<.3)discard; diffuseColor.a=smoothstep(.3,.7,diffuseColor.a);');
    }; f.customProgramCacheKey = () => 'poil' + kind; return [a, f];
  })();
}
function beastGeo(kind) {
  return geoCache[kind] ??= (() => {
    const q = ASSETS.betes[kind], base = skinGeo(q, g => { const c = typed(q.c, Uint8Array), n = c.length / 4, C = new Float32Array(n * 3), F = new Float32Array(n); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) C[i * 3 + k] = (c[i * 4 + k] / 255) ** 2; F[i] = c[i * 4 + 3] / 100; } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aF', new THREE.BufferAttribute(F, 1)); });
    const fur = new THREE.InstancedBufferGeometry(), N = LITE ? 8 : 14, a = new Float32Array(N); for (const k in base.attributes) fur.setAttribute(k, base.attributes[k]); fur.setIndex(base.index); fur.setDrawRange(0, q.nf * 3); for (let i = 0; i < N; i++) a[i] = (i + 1) / N; fur.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 1)); fur.instanceCount = N; return [base, fur];
  })();
}
const CLIPS = {}; const clipsOf = src => CLIPS[src] ??= Object.fromEntries(Object.entries(ASSETS.clips[src]).map(([k, c]) => [k, { ...c, Q: typed(c.q, Int16Array) }]));
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), UP = V3(0, 1, 0);

Object.assign(Animal.prototype, {
  build(S) {
    const M = mats(), D = ASSETS.betes[this.kind]; this.D = D; this.C = clipsOf(D.src); this.w = { Idle: 1 }; this.tm = {}; for (const k in this.C) this.tm[k] = Math.random() * this.C[k].d;
    const rq = D.os.map(b => new THREE.Quaternion(...b[3])), bones = this.bones = [], inv = [], hz = {}; this.rest = [];
    D.os.forEach(([n, p, pos], i) => { const b = new THREE.Bone(), P = V3(...pos); b.name = n; if (p < 0) { this.g.add(b); b.position.copy(P); b.quaternion.copy(rq[i]); } else { bones[p].add(b); const iq = rq[p].clone().invert(); b.position.copy(P).sub(V3(...D.os[p][2])).applyQuaternion(iq); b.quaternion.copy(iq.multiply(rq[i])); } bones.push(b); inv.push(new THREE.Matrix4().compose(P, rq[i], V3(1, 1, 1)).invert()); });
    this.body0 = bones[0].position.clone(); const sk = this.skel = new THREE.Skeleton(bones, inv), [g0, g1] = beastGeo(this.kind), [m0, m1] = coatMats(this.kind), r = S.H * 2.4; m0.envMap = env ? env.texture : null; m0.envMapIntensity = .35;
    this.skin = skinned(g0, m0, this.g, sk, r, S.H); this.skin.castShadow = true; this.furs = [skinned(g1, m1, this.g, sk, r, S.H)]; this.furs[0].visible = false;
    // repères alignés sur l'animal au repos, portés par les os : impacts et cornes
    const ix = n => D.os.findIndex(b => b[0] === n), at = n => V3(...D.os[ix(n)][2]), hold = n => hz[n] ??= (() => { const o = new THREE.Object3D(); o.quaternion.copy(rq[ix(n)]).invert(); bones[ix(n)].add(o); return o; })(), T = D.z.tronc, ch = at('Torso2'), H = at('Head'), zf = at('FrontUpperLegL').z, L = this.look = ['Neck1', 'Neck2', 'Neck3', 'Head'].map(n => { const i = ix(n), q = rq[i]; return [i, UP.clone().applyQuaternion(q.clone().invert())]; });
    const z = this.zones = [], add = (n, bone, c, rad) => z.push([n, c.clone().sub(at(bone)), rad, hold(bone)]), tc = V3(...T[0]), th = V3(...T[1]), cc = V3(...D.z.cou[0]), cr = V3(...D.z.cou[1]);
    add('coeur', 'Torso2', V3(0, tc.y - th.y * .18, zf - th.z * .1), V3(th.x * .68, th.y * .55, th.z * .3)); add('tete', 'Head', H.clone().add(V3(0, S.hr * .1, S.head * .32)), V3(S.hr * 1.1, S.hr * 1.25, S.head * .6)); add('cou', 'Neck2', cc, V3(cr.x * .8, cr.y * .85, cr.z * .95));
    add('epaule', 'Torso2', V3(0, tc.y, zf - th.z * .05), V3(th.x, th.y * .95, th.z * .42)); add('corps', 'Torso', tc, V3(th.x, th.y * .95, th.z)); for (const s of 'LR') for (const [a, b, c] of [['FrontUpperLeg', 'FrontLowerLeg', .055], ['FrontLowerLeg', 'FF', .035], ['BackUpperLeg', 'BackLowerLeg', .07], ['BackLowerLeg', 'FFB', .035]]) { const p = at(a + s), q = at(b + s); add('patte', a + s, p.clone().lerp(q, .5), V3(c, Math.abs(p.y - q.y) * .55 + .02, c + Math.abs(p.z - q.z) * .4)); }
    const hd = new Geo(), [tz, tr] = D.z.tete, o = hold('Head'), rr = S.hr;
    if (S.horn) for (const s of [-1, 1]) { let p = V3(s * .02, 0, 0); for (const d of [[.004, .07, .015], [.008, .06, .005], [.012, .035, -.025], [.006, -.012, -.035]]) { const n = p.clone().add(V3(s * d[0], d[1], d[2])); hd.rod(p, n, .011, .009, '#1b1613', 8); p = n; } }
    if (S.antler < 1) for (const s of [-1, 1]) this.antler(hd, s, S.antler, rr); if (S.boar) for (const s of [-1, 1]) { hd.rod(V3(s * .046, 0, 0), V3(s * .06, .02, -.006), .006, .005, '#e4d9bf', 7); hd.rod(V3(s * .06, .02, -.006), V3(s * .06, .04, -.018), .005, .002, '#e4d9bf', 7); }
    if (hd.count) { const m = mesh(hd, M.plain, o); if (S.boar) m.position.set(-H.x, .502 - H.y, .8 - H.z); else m.position.set(tz[0] - H.x, tz[1] + tr[1] - .012 - (S.antler ? rr * .75 : 0) - H.y, tz[2] - tr[2] * .5 - H.z); }
    this.legs = [];
  },
  pose(v, dt) {
    const S = this.S, C = this.C, D = this.D, w = this.w, gal = smooth(2.4, 4.6, v), walk = smooth(.04, .45, v) * (1 - gal), eat = this.alive && this.state === 'broute' && this.nGoal < S.up - .2 && v < .1 ? 1 : 0, dead = this.alive ? 0 : 1, T = { Death: dead, Gallop: gal * (1 - dead), Walk: walk * (1 - dead), Eating: eat * (1 - dead) }; T.Idle = Math.max(0, 1 - T.Death - T.Gallop - T.Walk - T.Eating); let sum = 0;
    for (const k in T) { const r = k === 'Death' || dead ? 9 : k === 'Eating' || eat ? 2.2 : 5; w[k] = lerp(w[k] || 0, T[k], dt ? 1 - Math.exp(-dt * r) : 1); if (w[k] < .004) w[k] = 0; sum += w[k]; }
    const u = D.q * D.ls * this.scale, step = c => c.r * u / c.d; this.tm.Walk += dt * clamp(v / (step(C.Walk) / .62), .5, 2.2); this.tm.Gallop += dt * clamp(v / (step(C.Gallop) / .24), .75, 1.5); this.tm.Idle += dt; this.tm.Eating += dt; if (dead) this.tm.Death = Math.min(C.Death.d * .999, (this.deadT = (this.deadT ?? 0) + dt)); else this.tm.Death = 0;
    const act = Object.keys(C).filter(k => w[k] > 0).map(k => { const c = C[k], x = (this.tm[k] % c.d) / c.d * (c.n - 1), f = Math.min(c.n - 2, Math.floor(x)); return [c, w[k] / sum, f, x - f]; }), B = this.bones, n = B.length;
    let px = 0, py = 0, pz = 0; for (const [c, k, f, t] of act) { const y = c.y; px += k * lerp(y[f * 3], y[f * 3 + 3], t); py += k * lerp(y[f * 3 + 1], y[f * 3 + 4], t); pz += k * lerp(y[f * 3 + 2], y[f * 3 + 5], t); } B[0].position.set(px, py, pz).multiplyScalar(D.q * D.ls).add(this.body0);
    for (let i = 0; i < n; i++) { let a = 0, b = 0, c0 = 0, d = 0; for (const [c, k, f, t] of act) { const Q = c.Q, j = (f * n + i) * 4, h = j + n * 4, s1 = Q[j] * Q[h] + Q[j + 1] * Q[h + 1] + Q[j + 2] * Q[h + 2] + Q[j + 3] * Q[h + 3] < 0 ? -t : t, u0 = 1 - t; const x = Q[j] * u0 + Q[h] * s1, y = Q[j + 1] * u0 + Q[h + 1] * s1, z = Q[j + 2] * u0 + Q[h + 2] * s1, q = Q[j + 3] * u0 + Q[h + 3] * s1, g = a * x + b * y + c0 * z + d * q < 0 ? -k : k; a += x * g; b += y * g; c0 += z * g; d += q * g; } const l = 1 / (Math.hypot(a, b, c0, d) || 1); B[i].quaternion.set(a * l, b * l, c0 * l, d * l); }
    if (!dead) for (const [i, ax] of this.look) B[i].quaternion.multiply(_q.setFromAxisAngle(ax, this.hYaw * .27));
  },
});
{
  const live = Animal.prototype.update; Animal.prototype.update = function (dt) {
    if (this.alive) return live.call(this, dt); if (this.deadT > 2.5) return; this.v = Math.max(0, (this.v0 || 0) * (1 - (this.deadT || 0) / .8)); if (this.v > .05) this.advance(this.v, dt); this.pose(0, dt); this.fall = 1;
  };
  const rm = Actor.prototype.remove; Actor.prototype.remove = function () { if (this.skel) this.skel.dispose(); if (!this.skel) return rm.call(this); this.G.scene.remove(this.g); };
}

// ---------- Personnages ----------
const TENUE = {
  sentinelle: { veste: ['#8b8a63', 1], pantalon: ['#7f7e5a', 1], gilet: ['#5a5c42', 2], bottes: ['#1d1712', 3], casque: '#4c4e36' },
  garde: { veste: ['#8a8272', 1], pantalon: ['#77705f', 1], gilet: ['#555247', 2], bottes: ['#1a1613', 3], casque: '#45443a' },
  officier: { veste: ['#4d5138', 2], pan: ['#4d5138', 2], pantalon: ['#3c3f2d', 2], bottes: ['#120e0c', 3] },
  civil: { veste: ['#3a4757', 2], gilet: ['#e2661a', 4], pantalon: ['#2c3644', 2], bottes: ['#4a3423', 3] },
  tireur: { veste: ['#e6e8e6', 1], pan: ['#e6e8e6', 1], pantalon: ['#dadddb', 1], bottes: ['#5b5a55', 3], capuche: ['#a9aeac', '#8f9492'] },
  tireurVert: { veste: ['#86855c', 1], pan: ['#86855c', 1], pantalon: ['#7a7a55', 1], bottes: ['#2a2019', 3], capuche: ['#5b5c3e', '#4a4b34'] },
};
function bodyMat() {
  return MATS.corps ??= (() => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }); m.onBeforeCompile = s => { s.uniforms.tN = { value: TEX.noise }; s.uniforms.tC = { value: TEX.camo }; s.vertexShader = 'attribute float aM;varying vec3 vP0,vN0;varying float vM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP0=position;vN0=normal;vM=aM;'); s.fragmentShader = 'varying vec3 vP0,vN0;varying float vM;uniform sampler2D tN,tC;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    ${RESTUV} vec4 n1=texture2D(tN,uvR*3.1), n2=texture2D(tN,uvR*17.); float cl=step(.5,vM);
    if(vM>.5&&vM<1.5){ vec3 w=pow(an,vec3(5.)); w/=w.x+w.y+w.z; diffuseColor.rgb*=1.5*(texture2D(tC,vP0.zy*1.5).rgb*w.x+texture2D(tC,vP0.xz*1.5).rgb*w.y+texture2D(tC,vP0.xy*1.5).rgb*w.z); }
    if(vM>3.5){ float b=step(abs(vP0.y-1.17),.026)+step(abs(vP0.y-1.31),.026)+step(abs(abs(vP0.x)-.115),.021)*step(1.31,vP0.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.64,.62),min(b,1.)); }
    diffuseColor.rgb*=mix(1.,(.78+.44*n1.g)*(.86+.28*n2.g),cl)*mix(.94+.12*n1.g,1.,cl);`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=vM<.5?.58:vM>2.5&&vM<3.5?.5:.96;'); }; m.customProgramCacheKey = () => 'corps'; return m; })();
}
function humanGeo(role) {
  return geoCache[role] ??= (() => {
    const P = ASSETS.humain.parts, L = [['peau', null, 0], ...Object.entries(TENUE[role]).filter(([k]) => P[k]).map(([k, v]) => [k, ...v])], gs = L.map(([k, col, m]) => skinGeo(P[k], g => { const n = P[k].v, C = new Float32Array(n * 3), A = new Float32Array(n).fill(m), c = col ? new THREE.Color(col) : null, src = c ? null : typed(P[k].c, Uint8Array); for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) C[i * 3 + q] = c ? [c.r, c.g, c.b][q] : (src[i * 3 + q] / 255) ** 2; if (role !== 'civil' && role !== 'officier' && !c) { const y = g.attributes.position; for (let i = 0; i < n; i++) if (y.getY(i) < 1.2) { C.set([.035, .032, .026], i * 3); A[i] = 2; } } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aM', new THREE.BufferAttribute(A, 1)); }));
    const out = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color', 'aM', 'skinIndex', 'skinWeight']) { const a = gs.map(g => g.attributes[k]), T = a[0].array.constructor, r = new T(a.reduce((s, x) => s + x.array.length, 0)); let o = 0; for (const x of a) { r.set(x.array, o); o += x.array.length; } out.setAttribute(k, new THREE.BufferAttribute(r, a[0].itemSize, a[0].normalized)); }
    const I = []; let o = 0; for (const g of gs) { for (const i of g.index.array) I.push(i + o); o += g.attributes.position.count; } out.setIndex(I); return out;
  })();
}
// calotte paramétrée : rim(φ) = angle du bord depuis le sommet, φ = 0 vers l'avant
function calotte(g, c, r, rim, col, flare = 0, tilt = 0) {
  const nu = 36, nv = 12, P = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const f = i / nu * TAU, t = j / nv, a = t * rim(f), k = 1 + flare * smooth(.82, 1, t); P.push(Math.sin(f) * Math.sin(a) * r[0] * k, Math.cos(a) * r[1], Math.cos(f) * Math.sin(a) * r[2] * k); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); q.setIndex(I); q.computeVertexNormals(); g.add(q, trs(c[0], c[1], c[2], tilt), col);
}
function rifleMesh(parent) {
  const g = new THREE.Group(); for (const p of ASSETS.fusil) { if (/glass/.test(p.mat)) continue; const k = 'fusil_' + p.mat, m = MATS['arme' + p.mat] ??= (() => { const q = new THREE.MeshStandardMaterial({ map: TEX[k], roughnessMap: TEX[k + '_arm'], metalnessMap: TEX[k + '_arm'], metalness: 1, roughness: 1, normalMap: TEX[k + '_n'], normalScale: new THREE.Vector2(1, -1) }); q.metalLit = true; if (env) q.envMap = env.texture; return q; })(), o = new THREE.Mesh(p.g ??= unpack(p), m); o.rotation.y = -Math.PI / 2; o.position.z = .288; o.castShadow = true; g.add(o); } parent.add(g); return g;
}
const _a = V3(), _b = V3(), _c = V3(), _d = V3();
// bras à deux segments : amène le poignet sur t (repère du torse), coude poussé vers « pole »
function reach(m, t, pole) {
  const S = m.sh.position, a = m.u.length(), b = m.f.length(); _a.copy(t).sub(S); const d = clamp(_a.length(), .12, (a + b) * .995); _a.normalize(); const h = (a * a - b * b + d * d) / (2 * d), r = Math.sqrt(Math.max(0, a * a - h * h)); _b.copy(pole).addScaledVector(_a, -pole.dot(_a)).normalize(); _c.copy(_a).multiplyScalar(h).addScaledVector(_b, r); // coude
  m.sh.quaternion.setFromUnitVectors(_d.copy(m.u).normalize(), _b.copy(_c).normalize()); _d.copy(_a).multiplyScalar(d).sub(_c).normalize().applyQuaternion(_q.copy(m.sh.quaternion).invert()); m.el.quaternion.setFromUnitVectors(_b.copy(m.f).normalize(), _d);
}
const RP = V3(-.55, -1, -.25), LP = V3(.5, -1, -.05);

Object.assign(Human.prototype, {
  build(R) {
    this.tenue = this.role === 'tireur' && this.G.world && this.G.world.B.snow !== 1 ? 'tireurVert' : this.role; const M = mats(), H = ASSETS.humain, J = {}, inv = [], par = { torso: 'root', head: 'torso', shL: 'torso', elL: 'shL', haL: 'elL', shR: 'torso', elR: 'shR', haR: 'elR', hipL: 'root', knL: 'hipL', ftL: 'knL', hipR: 'root', knR: 'hipR', ftR: 'knR' }, bones = H.os.map(n => { const b = J[n] = new THREE.Bone(), p = V3(...H.j[n]); inv.push(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)); if (par[n]) { J[par[n]].add(b); b.position.copy(p).sub(V3(...H.j[par[n]])); } else this.g.add(b); return b; });
    const T = this.torso = J.torso, Hd = this.headP = J.head; this.root = J.root; this.J = J; this.skel = new THREE.Skeleton(bones, inv); const mt = bodyMat(); if (env) { mt.envMap = env.texture; mt.envMapIntensity = .4; } this.skin = skinned(humanGeo(this.tenue), mt, this.g, this.skel, 1.6, .95); this.skin.castShadow = true; const k0 = .97 + Math.random() * .07; this.g.scale.setScalar(k0);
    this.arms = [-1, 1].map(s => { const k = s > 0 ? 'L' : 'R'; return { sh: J['sh' + k], el: J['el' + k], ha: J['ha' + k], s, u: J['el' + k].position.clone(), f: J['ha' + k].position.clone() }; }); this.legs = [-1, 1].map(s => { const k = s > 0 ? 'L' : 'R'; return { hip: J['hip' + k], kn: J['kn' + k], ft: J['ft' + k], s }; });
    const W = TENUE[this.tenue], k = new Geo(), hc = [0, .078, .046], col = W.casque; MATS.coiffe ??= (() => { const m = M.plain.clone(); m.side = THREE.DoubleSide; m.roughness = .7; return m; })();
    const rim = (f, s, b) => f + (s - f) * Math.min(1, (1 - Math.cos(b)) * .85) ;
    if (R.hat === 'casque') { calotte(k, hc, [.12, .118, .146], a => rim(1.3, 1.92, a), col, .07); for (const s of [-1, 1]) { k.rod(V3(s * .1, .05, .03), V3(s * .062, -.045, .085), .004, .004, '#1d1d17', 6); k.rod(V3(s * .062, -.045, .085), V3(0, -.062, .115), .004, .004, '#1d1d17', 6); } }
    if (R.hat === 'chantier') { calotte(k, [0, .092, .046], [.122, .118, .145], () => 1.5, '#efeade'); const b = new THREE.TorusGeometry(.135, .007, 6, 36); k.add(b, trs(0, .1, .052, Math.PI / 2).scale(V3(.95, 1.12, 1)), '#efeade'); k.add(new THREE.SphereGeometry(1, 16, 8), trs(0, .095, .165).scale(V3(.085, .007, .055)), '#efeade'); k.box(0, .2, .04, .025, .016, .17, '#e2dccd'); }
    if (R.hat === 'beret') { k.add(new THREE.SphereGeometry(.118, 24, 14), trs(-.014, .132, .035, -.08, 0, .2).scale(V3(1.12, .42, 1.22)), '#a5101b'); k.add(new THREE.TorusGeometry(.086, .008, 6, 30), trs(0, .115, .05, Math.PI / 2 - .12).scale(V3(1, 1.2, 1)), '#17120f'); k.add(new THREE.CylinderGeometry(.016, .016, .006, 12), trs(.045, .135, .152, Math.PI / 2), '#c8a24b'); }
    if (R.hat === 'capuche') { calotte(k, [0, .062, .03], [.112, .133, .138], a => rim(1.02, 2.5, a), W.capuche[0], .03); k.loft([[-.15, -.03, .115, .1], [-.1, .0, .086, .084], [-.05, .036, .07, .094], [-.012, .046, .072, .103]], { top: W.capuche[1], seg: 18 }); }
    mesh(k, MATS.coiffe, Hd);
    const e = new Geo(), ty = H.j.torso[1]; if (R.gun && !R.long) { for (const x of [-.09, 0, .09]) { e.loft([[1.1 - ty, .205, .036, .02], [1.13 - ty, .208, .038, .024], [1.23 - ty, .208, .038, .024], [1.25 - ty, .2, .036, .02]], { x, top: '#33352a', seg: 12, sub: 2 }); } e.loft([[1.17 - ty, -.19, .12, .055], [1.2 - ty, -.21, .145, .075], [1.4 - ty, -.215, .14, .08], [1.5 - ty, -.19, .115, .055]], { top: '#3f4131', seg: 18 }); for (const s of [-1, 1]) e.loft([[1.06 - ty, .02, .03, .05], [1.16 - ty, .02, .032, .055]], { x: s * .205, top: '#33352a', seg: 12, sub: 2 }); } if (R.long) e.loft([[1.035 - ty, .012, .2, .158], [1.085 - ty, .012, .2, .158]], { top: '#2a1d13', seg: 24, sub: 1 }); if (e.count) mesh(e, M.plain, T);
    if (R.gun) { this.gun = pivot(T, 0, 0, 0); this.gun.rotation.order = 'YXZ'; rifleMesh(this.gun); }
    const z = this.zones = [['tete', V3(0, .06, .04), V3(.1, .15, .13), Hd], ['torse', V3(0, .17, .01), V3(.215, .33, .16), T], ['corps', V3(0, -.12, .01), V3(.19, .2, .16), T]]; for (const l of this.legs) z.push(['jambe', V3(0, -.2, 0), V3(.095, .28, .11), l.hip], ['jambe', V3(0, -.2, 0), V3(.07, .28, .09), l.kn]); for (const a of this.arms) z.push(['bras', V3(0, -.13, 0), V3(.065, .18, .07), a.sh], ['bras', V3(0, -.15, 0), V3(.05, .2, .055), a.el]);
  },
  pose(dt) {
    const v = this.v, run = smooth(1.6, 4, v), a = v < .05 ? 0 : lerp(.42, .85, run), k = this.kneel, q = this.aim, g = this.gun; this.ph += v * dt * lerp(4.1, 2.9, run); const id = Math.sin(this.t * 1.3) * .012, sw = Math.sin(this.ph) * a;
    for (const l of this.legs) { const p = this.ph + (l.s > 0 ? 0 : Math.PI), w = 1 - k, hx = -Math.sin(p) * a * w + k * (l.s > 0 ? -1.4 : -.05), kx = (Math.max(0, Math.cos(p)) * a * 1.3 + .05) * w + k * 1.5; l.hip.rotation.set(hx, 0, l.s * (.03 + k * .1)); l.kn.rotation.x = kx; l.ft.rotation.x = k > .5 && l.s < 0 ? .5 : -(hx + kx) * .8; }
    this.root.position.y = -k * .44 - .012 * (1 - k) + Math.abs(Math.sin(this.ph)) * .025 * (v > .05); this.root.position.x = Math.sin(this.ph) * .015 * (v > .05); this.torso.rotation.set(run * .2 + k * .1 + q * .06 + id, sw * .12 - q * .0, Math.sin(this.ph) * -.02 * (v > .05));
    if (g) { g.position.set(lerp(-.1, -.115, q), lerp(.1, .345, q) + id, lerp(.25, .4, q)); g.rotation.set(lerp(.5, -this.torso.rotation.x, q), lerp(1.0, .02, q), lerp(-.25, 0, q)); g.updateMatrix(); reach(this.arms[0], V3(-.035, -.075, -.075).applyMatrix4(g.matrix), RP); reach(this.arms[1], V3(.035, lerp(-.02, -.07, q), lerp(.17, .24, q)).applyMatrix4(g.matrix), LP); }
    else for (const m of this.arms) { m.sh.rotation.set(Math.sin(this.ph + (m.s > 0 ? Math.PI : 0)) * -a * .75 + (this.role === 'officier' && v < .1 ? .28 : 0) - (this.work ? .45 : 0), 0, m.s * .09); m.el.rotation.set(-.22 - run * .95 - (this.work ? .75 + .35 * Math.sin(this.t * 3 + m.s) : 0) , 0, this.role === 'officier' && v < .1 ? -m.s * .5 : 0); }
    this.headP.rotation.set(q * .16, v < .1 && !q ? Math.sin(this.t * .45 + this.ph) * .6 : 0, q * .16);
  },
});
