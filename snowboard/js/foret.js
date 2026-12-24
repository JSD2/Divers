/* Forêt, rochers, chalets et remontées : tout est dessiné par le code.
   Quatre arbres (épicéa chargé, épicéa élancé, jeune sapin, mélèze nu) partagent un atlas ;
   au loin ils deviennent des silhouettes photographiées avec leur relief, donc éclairées par le vrai soleil. */
function fusion(liste) { // assemble des volumes colorés : [géométrie, couleur, option de neige sur le dessus]
  const P = [], N = [], C = [];
  for (const [g0, c, nv = 0] of liste) { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal, q = new THREE.Color(c); for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); const k = nv && n.getY(i) > .6 ? nv : 0; C.push(lerp(q.r, .90, k), lerp(q.g, .93, k), lerp(q.b, .98, k)); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
const bx = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.BoxGeometry(w, h, d).applyMatrix4(new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(1, 1, 1)));
const tub = (a, b, r, n = 7, r2 = r) => { const A = new V3(...a), B = new V3(...b), d = new V3().subVectors(B, A), g = new THREE.CylinderGeometry(r2, r, d.length(), n); g.applyMatrix4(new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()), new V3(1, 1, 1))); return g; };

/* Atlas 2 x 2 : rameau d'aiguilles, coussin de neige, rameau nu, écorce */
function atlasForet() {
  return canvasTex(1024, 1024, c => {
    const r = rng(5), S = 512; c.lineCap = 'round';
    const cellule = (x, y, f) => { c.save(); c.beginPath(); c.rect(x * S, y * S, S, S); c.clip(); c.translate(x * S, y * S); f(); c.restore(); };
    const trait = (x, y, a, l, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); };
    const plan = []; for (let x = 16; x < S - 60; x += 27) plan.push([x, 2, (S - 40) * (1 - x / S * .74) * (.74 + r() * .26), .92 + r() * .28, r()]); // mêmes rameaux pour les aiguilles et la neige
    cellule(0, 0, () => {
      const rameau = (x, y, len, ang, prof) => {
        trait(x, y, ang, len, prof ? 2 : 3.4, '#4a3526');
        for (let i = 2; i < len; i += 1.9) { const f = i / len, px = x + Math.cos(ang) * i, py = y + Math.sin(ang) * i, l = (prof ? 13 : 16) * (1 - f * .4);
          for (const s of [-1, 1]) { const jeune = f > .82 ? 9 : 0; trait(px, py, ang + s * (.62 + r() * .5), l * (.75 + r() * .4), 1.25, `hsl(${112 + r() * 46},${11 + r() * 15}%,${18 + r() * 15 + jeune}%)`); if (r() < .26) trait(px, py, ang + s * (.5 + r() * .5), l * .8, 1.1, `hsla(205,30%,${72 + r() * 20}%,.75)`); } }
        if (prof < 1) for (let i = 34; i < len * .88; i += 34 + r() * 16) for (const s of [-1, 1]) if (r() < .8) rameau(x + Math.cos(ang) * i, y + Math.sin(ang) * i, (len - i) * .34 + 14, ang + s * .72, prof + 1);
      };
      for (const [x, y, l, a] of plan) rameau(x, y, l, a, 0); rameau(0, 3, S - 16, .01, 0);
    });
    cellule(1, 0, () => { // neige : un coussin au centre, des doigts le long des rameaux
      const lobe = (x, y, q, l) => { const g = c.createRadialGradient(x, y - q * .2, q * .1, x, y, q); g.addColorStop(0, `hsl(210,30%,${l}%)`); g.addColorStop(.72, `hsl(211,36%,${l - 3}%)`); g.addColorStop(1, `hsl(213,42%,${l - 12}%)`); c.fillStyle = g; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); };
      for (const [x, y, len, ang, h] of plan) { if (h < .16) continue; const m = len * (.55 + h * .36); for (let i = m; i > 0; i -= 5) { const f = i / m; lobe(x + Math.cos(ang) * i + r() * 8 - 4, y + Math.sin(ang) * i + r() * 8 - 4, (10 + 17 * (1 - f)) * (.75 + r() * .5), 91 + r() * 6); } }
      for (let x = S - 34; x > -10; x -= 6) lobe(x, 2 + r() * 10, (15 + 46 * (1 - x / S)) * (.8 + r() * .35), 95 + r() * 4);
      c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1500; i++) { const x = r() * S, y = 90 + r() * (S - 90); trait(x, y, .9 + r() * .8, 7 + r() * 9, 1.3, '#000'); } c.globalCompositeOperation = 'source-over';
    });
    cellule(0, 1, () => { // mélèze en hiver : bois nu, bourgeons, givre sur le dessus
      const brin = (x, y, len, ang, w, p) => { let a = ang, X = x, Y = y; for (let i = 0; i < len; i += 7) { const n = 7; trait(X, Y, a, n, w * (1 - i / len * .7), `hsl(${24 + r() * 12},${26 + r() * 14}%,${19 + r() * 13}%)`); trait(X, Y - w * .55, a, n, w * .55, `rgba(232,239,248,${r() < .72 ? .92 : 0})`); X += Math.cos(a) * n; Y += Math.sin(a) * n; a += (r() - .5) * .16; if (r() < .5) { c.fillStyle = '#7d5e38'; c.beginPath(); c.arc(X, Y, 2.1, 0, 7); c.fill(); } if (p < 2 && r() < .34) brin(X, Y, (len - i) * (.32 + r() * .3), a + (r() < .5 ? -1 : 1) * (.6 + r() * .4), w * .6, p + 1); } };
      for (let x = 20; x < S - 50; x += 40) brin(x, 2, (S - 60) * (1 - x / S * .7) * (.6 + r() * .4), .85 + r() * .4, 4, 0); brin(0, 4, S - 14, .015, 8, 0);
    });
    cellule(1, 1, () => { // écorce : plaques verticales, lichen, neige plaquée par le vent
      c.fillStyle = '#4b3d33'; c.fillRect(0, 0, S, S);
      for (let i = 0; i < 2600; i++) { const x = r() * S, y = r() * S, w = 4 + r() * 11, h = 12 + r() * 44, l = 17 + r() * 20; c.fillStyle = `hsl(${20 + r() * 14},${12 + r() * 12}%,${l}%)`; c.beginPath(); c.roundRect(x, y, w, h, 3); c.fill(); c.fillStyle = 'rgba(16,11,9,.75)'; c.fillRect(x + w, y + 2, 1.6, h); c.fillRect(x, y + h, w, 1.6); }
      for (let i = 0; i < 90; i++) { c.fillStyle = `hsla(${80 + r() * 30},18%,${44 + r() * 14}%,.4)`; c.beginPath(); c.arc(r() * S, r() * S, 2 + r() * 8, 0, 7); c.fill(); }
      for (let i = 0; i < 520; i++) { const x = Math.abs(r() + r() - 1) * 120, q = 3 + r() * 15; c.fillStyle = `hsla(210,30%,${86 + r() * 10}%,.9)`; c.beginPath(); c.ellipse(x, r() * S, q * .7, q * 1.7, 0, 0, 7); c.fill(); }
    });
  });
}
const ESSENCES = [ // hauteur, étages, rayon, exposant du port, branches, retombée, part de neige
  { H: 11, et: 21, R: 2.55, ex: .82, nb: 6, ch: .50, nv: .92 }, { H: 11.4, et: 25, R: 1.60, ex: .62, nb: 5, ch: .86, nv: .74 },
  { H: 7.6, et: 15, R: 1.95, ex: .92, nb: 7, ch: .34, nv: .98 }, { H: 11, et: 19, R: 2.35, ex: .70, nb: 4, ch: .10, nv: .40, nu: true }
];
function arbre(E, gr) {
  const P = [], N = [], T = [], C = [], I = [], r = rng(gr), H = E.H, up = new V3(0, 1, 0);
  const som = (p, n, cx, cy, u, v, t, bleu = 0) => { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); T.push((cx + .012 + .976 * u) / 2, 1 - (cy + .012 + .976 * v) / 2); C.push(t * (1 - bleu), t * (1 - bleu * .45), t); return P.length / 3 - 1; };
  const face = (a, b, c, d) => I.push(a, c, b, b, c, d);
  for (let l = 0; l < E.et; l++) {
    const f = l / (E.et - 1), y = H * .075 + f * (H * .925 - .75), len = E.R * Math.pow(1 - f, E.ex) + .30, nb = f > .9 ? 3 : f > .6 ? Math.max(3, E.nb - 1) : E.nb;
    for (let b = 0; b < nb; b++) {
      if (E.nu && r() < .22) continue;
      const a = (b + r() * .6) / nb * 6.283 + l * 1.9, L = len * (.66 + r() * .5), dir = new V3(Math.cos(a), 0, Math.sin(a)), sd = new V3(-dir.z, 0, dir.x), ch = lerp(E.ch, E.nu ? -.45 : -.30, f * f) * L, wd = L * (E.nu ? .42 : .50) + .10, y0 = y + (r() - .5) * .34, vr = (r() - .5) * .5;
      const pt = (t, s, h = 0) => new V3(dir.x * L * t + sd.x * wd * s, y0 - ch * t * t * .95 - Math.abs(s) * wd * .48 + s * wd * vr * .4 + (t > .7 ? .08 * L : 0) + h, dir.z * L * t + sd.z * wd * s);
      const dome = p => new V3(p.x, 0, p.z).normalize().multiplyScalar(.78).add(new V3(0, .62, 0)).normalize(), ton = t => (.34 + .66 * t) * (.74 + .26 * f);
      for (const s of [-1, 1]) { const G = [0, .5, 1].map(t => [0, s].map(q => { const p = pt(t, q); return som(p, dome(p), 0, E.nu ? 1 : 0, t, Math.abs(q), ton(t)); })); for (let i = 0; i < 2; i++) face(G[i][0], G[i + 1][0], G[i][1], G[i + 1][1]); }
      if (!E.nu) { const G = [.12, .92].map(t => [0, 1].map(q => { const p = pt(t, 0, -q * .30 * L); return som(p, dome(p), 0, 0, t, q * .8, ton(t) * (1 - .3 * q)); })); face(G[0][0], G[1][0], G[0][1], G[1][1]); } // rameaux pendants
      if (r() < E.nv * 1.3) { const ep = (.035 + .05 * L) * (E.nu ? .5 : 1), la = E.nu ? .22 : .70 + r() * .22, G = [-1, 0, 1].map(q => [.03, .5, .97].map(t => { const p = pt(t, q * la, .02 + ep * (1 - Math.abs(q)) * (t > .9 ? .3 : 1)), n = new V3().copy(up).addScaledVector(sd, q * .75).addScaledVector(dir, .18 + .35 * t).normalize(); return som(p, n, 1, 0, t, Math.abs(q), (.66 + .34 * t) * (.86 + .14 * f), .10 * (1 - t)); }));
        for (let k = 0; k < 2; k++) for (let i = 0; i < 2; i++) face(G[k][i], G[k][i + 1], G[k + 1][i], G[k + 1][i + 1]); }
    }
  }
  const n = 8, hs = 7, rayon = t => (.20 * (1 - t) + .018) * (H / 11) + .16 * Math.exp(-t * 26), R0 = P.length / 3; // tronc
  for (let j = 0; j <= hs; j++) for (let i = 0; i <= n; i++) { const t = (j / hs) ** 1.5, a = i / n * 6.283, q = rayon(t), nn = new V3(Math.cos(a), .08, Math.sin(a)); som(new V3(nn.x * q, -.3 + t * (H - .5), nn.z * q), nn.normalize(), 1, 1, i / n, j % 2, .62 + .3 * t); }
  for (let j = 0; j < hs; j++) for (let i = 0; i < n; i++) { const a = R0 + j * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  const M0 = P.length / 3; for (let j = 0; j < 3; j++) for (let i = 0; i <= 12; i++) { const a = i / 12 * 6.283, q = [.16, .55, 1.25][j] * (H / 11) * (1 + .14 * Math.sin(a * 3 + gr)); som(new V3(Math.cos(a) * q, [.62, .42, .02][j], Math.sin(a) * q), new V3(Math.cos(a) * .4, 1, Math.sin(a) * .4).normalize(), 1, 0, .03 + .02 * (i % 2), .01 + .01 * j, [.72, .88, 1][j], [.12, .05, 0][j]); } // neige accumulée au pied
  for (let j = 0; j < 2; j++) for (let i = 0; i < 12; i++) { const a = M0 + j * 13 + i; I.push(a, a + 1, a + 13, a + 1, a + 14, a + 13); }
  const g = new THREE.BufferGeometry(); for (const [k, v, q] of [['position', P, 3], ['normal', N, 3], ['uv', T, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, q)); g.setIndex(I); return g;
}

Monde.prototype.makeTrees = function () {
  const map = atlasForet(), geo = ESSENCES.map((E, i) => arbre(E, 3 + i * 7)), U = this.U; map.anisotropy = 4;
  const vent = 'float ph=instanceMatrix[3].x+instanceMatrix[3].z;transformed.xz+=vec2(sin(vt*1.4+ph),cos(vt*1.1+ph))*.0032*position.y*(.4+.12*position.y);transformed.y+=sin(vt*2.3+ph+position.x*2.)*.010*length(position.xz);\n';
  const leaf = new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide });
  leaf.onBeforeCompile = sh => { sh.uniforms.vt = U.t; sh.uniforms.sD = U.sunDir; sh.uniforms.sC = U.sunC;
    sh.vertexShader = 'uniform float vt;varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n' + vent + 'vWp=(instanceMatrix*vec4(transformed,1.)).xyz;\n#endif');
    sh.fragmentShader = 'uniform vec3 sD,sC;varying vec3 vWp;\n' + sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
        vec3 oe=normalize(cameraPosition-vWp);float bl=smoothstep(.35,.7,min(diffuseColor.r,diffuseColor.b));diffuseColor.rgb*=mix(1.,.50,smoothstep(.15,-.45,oe.y));`) // dessous des branches à l'ombre
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=sC*diffuseColor.rgb*pow(max(dot(-oe,sD),0.),4.)*mix(vec3(.10,.16,.03),vec3(.16,.20,.26),bl)*1.4;`); }; // contre-jour
  this.NT = 90; this.arbI = geo.map(g => { const m = new THREE.InstancedMesh(g, leaf, this.NT); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); return m; });

  // Silhouettes lointaines : 4 essences, 2 profils, couleur et relief
  const R = this.renderer, photo = mat => {
    const rt = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 }), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-3.2, 3.2, 11.8, -.4, .1, 30); cam.position.set(0, 0, 12); rt.texture.anisotropy = 4;
    const m = new THREE.Mesh(geo[0], mat), old = new THREE.Color(), oa = R.getClearAlpha(), ac = R.autoClear; sc.add(m); R.getClearColor(old); R.setClearColor(mat.isShaderMaterial ? 0x80c0c0 : 0x5d6b6a, 0); R.setRenderTarget(rt); R.clear(); R.autoClear = false;
    for (let v = 0; v < 2; v++) for (let i = 0; i < 4; i++) { m.geometry = geo[i]; m.rotation.y = v * 2.1 + .4; rt.viewport.set(i * 256, v * 512, 256, 512); rt.scissor.set(i * 256, v * 512, 256, 512); rt.scissorTest = true; R.setRenderTarget(rt); R.render(sc, cam); }
    R.autoClear = ac; R.setRenderTarget(null); R.setClearColor(old, oa); return rt.texture;
  };
  const coul = photo(new THREE.MeshBasicMaterial({ map, vertexColors: true, alphaTest: .42, side: THREE.DoubleSide, toneMapped: false }));
  const reli = photo(new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: map } }, vertexShader: 'varying vec2 u;varying vec3 n;void main(){u=uv;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D map;varying vec2 u;varying vec3 n;void main(){if(texture2D(map,u).a<.42)discard;gl_FragColor=vec4(normalize(n)*.5+.5,1.);}' }));
  const card = new THREE.PlaneGeometry(6.4, 12.2); card.translate(0, 5.7, 0); const sg = new THREE.PlaneGeometry(6.4, 12.2); sg.translate(0, 5.7, 0); sg.rotateX(-Math.PI / 2);
  this.NF = 2700; this.cel = new THREE.InstancedBufferAttribute(new Float32Array(this.NF * 3), 3); card.setAttribute('cel', this.cel); sg.setAttribute('cel', this.cel);
  const uvc = 'attribute vec3 cel;\n', uvv = '#include <uv_vertex>\nvMapUv=vec2((cel.z>0.?uv.x:1.-uv.x)+cel.x,uv.y+cel.y)*vec2(.25,.5);';
  const far = new THREE.MeshLambertMaterial({ map: coul, alphaTest: .36, alphaToCoverage: true, side: THREE.DoubleSide });
  far.onBeforeCompile = sh => { sh.uniforms.reli = { value: reli };
    sh.vertexShader = uvc + 'varying vec3 vR,vF;varying float vS;\n' + sh.vertexShader.replace('#include <uv_vertex>', uvv).replace('#include <begin_vertex>', `vec3 oc=vec3(cameraPosition.x-instanceMatrix[3].x,0.,cameraPosition.z-instanceMatrix[3].z);vF=normalize(oc);vR=vec3(vF.z,0.,-vF.x);vS=cel.z;vec3 transformed=vR*position.x+vec3(0.,position.y,0.);`); // la silhouette se tourne vers l'œil
    sh.fragmentShader = 'uniform sampler2D reli;varying vec3 vR,vF;varying float vS;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'vec4 tx=texture2D(map,vMapUv);vec2 dt=fwidth(vMapUv)*1024.;tx.a*=(1.+.28*max(0.,log2(max(dt.x,dt.y))))*step(fract(vMapUv.y*2.),.965)*step(.006,fract(vMapUv.y*2.));diffuseColor*=tx;') // les mipmaps amincissent : on compense
      .replace('#include <normal_fragment_begin>', 'vec3 nb=texture2D(reli,vMapUv).xyz*2.-1.;vec3 nw=vR*nb.x*vS+vec3(0.,nb.y,0.)+vF*nb.z;vec3 normal=normalize((viewMatrix*vec4(nw,0.)).xyz);vec3 nonPerturbedNormal=normal;'); };
  this.farI = new THREE.InstancedMesh(card, far, this.NF); this.farI.frustumCulled = false; this.scene.add(this.farI);
  this.shadowMat = new THREE.MeshBasicMaterial({ map: coul, color: 0x000000, transparent: true, opacity: .4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  this.shadowMat.onBeforeCompile = sh => { sh.vertexShader = uvc + sh.vertexShader.replace('#include <uv_vertex>', uvv); sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb=vec3(.10,.17,.33);diffuseColor.a*=texture2D(map,vMapUv).a*step(fract(vMapUv.y*2.),.965)*step(.006,fract(vMapUv.y*2.));'); };
  this.shadI = new THREE.InstancedMesh(sg, this.shadowMat, this.NF); this.shadI.frustumCulled = false; this.shadI.renderOrder = 1; this.scene.add(this.shadI);
};

/* ---------- Rochers : blocs taillés par des plans de fracture ---------- */
function bloc(gr) {
  const r = rng(gr), F = [...Array(17)].map(() => { const n = new V3(r() * 2 - 1, r() * 1.6 - .7, r() * 2 - 1).normalize(); return [n, .62 + r() * .42]; }), g = new THREE.IcosahedronGeometry(1, 9), p = g.attributes.position, v = new V3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let R = 1.25; for (const [n, d] of F) { const k = v.dot(n); if (k > .05) R = smin(R, d / k, .05); } R *= 1 + .05 * noise(v.x * 4 + gr, v.y * 5 + v.z * 4) + .03 * noise(v.x * 11, v.y * 14 + v.z * 9); v.multiplyScalar(R); p.setXYZ(i, v.x, v.y * .78, v.z); }
  const h = new Map(), key = i => [0, 1, 2].map(k => Math.round(p.array[i * 3 + k] * 1e4)).join(); g.computeVertexNormals(); const n = g.attributes.normal; // lisse les sommets confondus
  for (let i = 0; i < p.count; i++) { const k = key(i), a = h.get(k) || h.set(k, new V3()).get(k); a.x += n.getX(i); a.y += n.getY(i); a.z += n.getZ(i); } for (let i = 0; i < p.count; i++) { const a = h.get(key(i)); v.copy(a).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g;
}
Monde.prototype.matRoche = function () {
  const m = new THREE.MeshStandardMaterial({ roughness: .92 });
  m.onBeforeCompile = sh => { sh.uniforms.grain = this.U.grain; sh.uniforms.uRo = this.U.uRo;
    sh.vertexShader = 'varying vec3 vW,vN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(instanceMatrix*vec4(position,1.)).xyz;vN=normalize(mat3(instanceMatrix)*normal);');
    sh.fragmentShader = 'varying vec3 vW,vN;uniform sampler2D grain;float gH;\n' + ROCHE + sh.fragmentShader.replace('#include <color_fragment>', `
      float a=tri(.33),b=tri(1.1),c=tri(4.),hr;vec3 ro=roche(a,b,c,hr);
      float ne=smoothstep(.40,.56,vN.y+(b-.5)*.55+(c-.5)*.22);gH=hr*(1.-ne)+ne*(.06+b*.02);diffuseColor.rgb=mix(ro,vec3(.90,.93,.98),ne);`)
      .replace('#include <normal_fragment_maps>', 'vec3 sX=dFdx(-vViewPosition),sY=dFdy(-vViewPosition),r1=cross(sY,normal),r2=cross(normal,sX);float dt=dot(sX,r1);vec2 dH=clamp(vec2(dFdx(gH),dFdy(gH)),-.05,.05);normal=normalize(abs(dt)*normal-sign(dt)*(dH.x*r1+dH.y*r2));'); };
  return m;
};

/* ---------- Chalets d'alpage ---------- */
const ROCHE = `vec4 tri4(float e){vec3 b=abs(vN);b*=b;b/=b.x+b.y+b.z;vec4 X=texture2D(grain,vW.yz*e),Y=texture2D(grain,vW.xz*e),Z=texture2D(grain,vW.xy*e);vec2 x=X.rg-.5,y=Y.rg-.5,z=Z.rg-.5;return vec4(vec3(0.,x)*b.x+vec3(y.x,0.,y.y)*b.y+vec3(z,0.)*b.z,X.a*b.x+Y.a*b.y+Z.a*b.z);}
  float tri(float e){vec3 b=abs(vN);b/=b.x+b.y+b.z;return texture2D(grain,vW.yz*e).a*b.x+texture2D(grain,vW.xz*e).a*b.y+texture2D(grain,vW.xy*e).a*b.z;}
  uniform vec4 uRo;vec3 roche(float a,float b,float c,out float h){float st=texture2D(grain,vec2(vW.y*.42+vW.x*.10+a*.22,.3)).a,s2=texture2D(grain,vec2(vW.y*1.7+a*.5,.7)).a,fi=smoothstep(.055,.0,abs(b-.5))*smoothstep(.64,.40,a);
    float ma=tri(.031);vec3 r=mix(vec3(.075,.077,.088),vec3(.33,.325,.325),clamp(a*.45+st*.75+s2*.30-.32+(ma-.5)*.5,0.,1.))*(.66+.68*c);r=mix(r,vec3(.27,.19,.135),.34*smoothstep(.54,.70,ma+(a-.5)*.4));r=mix(r,vec3(.35,.37,.24),.4*smoothstep(.68,.78,b)*smoothstep(.1,.6,vN.y));float lu=dot(r,vec3(.33));r=mix(r,(lu*1.7+.10+.30*st*step(uRo.z,uRo.x))*uRo.rgb*(uRo.z>uRo.x?1.25:.92),uRo.w);h=a*.10+s2*.07+b*.05+c*.014-fi*.04;return r*(1.-.72*fi);}\n`;
const chalet = k => { const d = 455 + k * 610, o = pisteW(d) + (CX ? 30 : 27); return { d, x: pisteX(d) + o, a: -.5 + .5 * hash(k, 9), non: Math.abs(d - lacD(lacK(d))) < 130 }; };
Monde.prototype.makeChalet = function () {
  const L = [], bois = i => ['#5d4029', '#6b4a2e', '#543824', '#74522f'][i % 4], lw = 7, pr = 5.4, rl = .13;
  L.push([bx(lw + .3, 1.6, pr + .3, 0, .1, 0), '#77736c']); for (let i = 0; i < 46; i++) { const q = rng(i + 50), s = i % 2 ? 1 : -1; L.push([bx(.4 + q() * .5, .2 + q() * .2, .1, (q() - .5) * lw, .1 + q() * .7, s * (pr / 2 + .16)), ['#8d8880', '#615d57', '#9b958a'][i % 3]]); }
  for (let i = 0; i < 10; i++) { const y = .98 + i * rl * 1.86; for (const s of [-1, 1]) { L.push([tub([-lw / 2 - .3, y, s * pr / 2], [lw / 2 + .3, y, s * pr / 2], rl, 8), bois(i + (s > 0))]); L.push([tub([s * lw / 2, y + rl * .9, -pr / 2 - .3], [s * lw / 2, y + rl * .9, pr / 2 + .3], rl, 8), bois(i + 2)]); } }
  for (let i = 0; i < 8; i++) { const w = pr * (1 - (i + .3) / 8.6), y = .98 + 10 * rl * 1.86 + i * .235; for (const s of [-1, 1]) L.push([bx(.16, .23, w, s * lw / 2, y, 0), bois(i)]); }
  const pe = Math.atan2(2.15, pr / 2), lt = 4.35; for (const s of [-1, 1]) { const cy = 4.42, cz = s * 1.72; L.push([bx(lw + 1.7, .14, lt, 0, cy, cz, s * pe), '#3d2b1e']); L.push([bx(.14, .3, lt, lw / 2 + .85, cy - .05, cz, s * pe), '#4a3423']); L.push([bx(.14, .3, lt, -lw / 2 - .85, cy - .05, cz, s * pe), '#4a3423']);
    const n = new THREE.BoxGeometry(lw + 1.8, .52, lt + .16, 26, 2, 14), p = n.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), b = Math.min(1, (lw / 2 + .9 - Math.abs(x)) * 2.4, (lt / 2 + .08 - Math.abs(z)) * 2.4 + (z * s < 0 ? 1 : 0)); if (y > 0) p.setY(i, y * (.45 + .55 * Math.sqrt(Math.max(0, b))) + .07 * noise(x * .8, z * .9 + s * 5)); else p.setY(i, y + .03); p.setZ(i, z + (y > 0 ? 0 : 0) + .05 * noise(x * 1.7, y * 3)); }
    n.applyMatrix4(new THREE.Matrix4().makeRotationX(s * pe)); n.translate(0, cy + .30, cz + s * .16); n.computeVertexNormals(); L.push([n, '#e9eff8']); }
  L.push([bx(.8, 2.1, .8, -1.9, 5.75, -.9), '#7d776d'], [bx(1, .14, 1, -1.9, 6.82, -.9), '#5c574f'], [bx(.95, .26, .95, -1.9, 7.02, -.9), '#eef3fa']);
  for (const s of [-1, 1]) for (const x of s > 0 ? [-2.1, 2.1] : [-1.2, 1.7]) { L.push([bx(1.16, 1.16, .16, x, 2.15, s * (pr / 2 + .12)), '#d9cdb8']); for (const q of [-1, 1]) L.push([bx(.5, 1.12, .07, x + q * .85, 2.15, s * (pr / 2 + .17)), '#7d2f22']); L.push([bx(1.4, .16, .3, x, 1.56, s * (pr / 2 + .22)), '#edf2f9']); }
  L.push([bx(1.06, 1.95, .16, 0, 1.75, pr / 2 + .12), '#38261a'], [bx(1.9, .12, 1.5, 0, .75, pr / 2 + .8), '#5a432f', .9]);
  for (let i = 0; i < 34; i++) L.push([tub([lw / 2 + .2, .95 + (i / 9 | 0) * .23, -2 + (i % 9) * .25], [lw / 2 + 1.05, .95 + (i / 9 | 0) * .23, -2 + (i % 9) * .25], .12, 7), ['#8a6a45', '#76583a', '#a3825a'][i % 3]]); // bûches
  L.push([bx(1.1, .22, 2.5, lw / 2 + .62, 2.0, -1), '#edf2f9']);
  const V = fusion([...[-2.1, 2.1].map(x => [bx(.92, .92, .05, x, 2.15, pr / 2 + .2), '#fff']), ...[-1.2, 1.7].map(x => [bx(.92, .92, .05, x, 2.15, -pr / 2 - .2), '#fff'])]);
  this.fenetre = new THREE.MeshStandardMaterial({ color: 0x1a2026, roughness: .1, metalness: .4, emissive: 0xffa040, emissiveIntensity: .25 });
  this.chaI = [[fusion(L), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88 })], [V, this.fenetre]].map(([g, m]) => { const q = new THREE.InstancedMesh(g, m, 3); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; this.scene.add(q); return q; });
};

/* ---------- Télésiège ---------- */
Monde.prototype.makeLift = function () {
  const ac = '#8b959d', no = '#20252a', T = [[tub([0, -1, 0], [0, 12, 0], .36, 16, .24), ac], [bx(1.5, .9, 1.5, 0, -.1, 0), '#9b9a96', 1], [bx(6.6, .30, .38, 0, 11.8, 0), ac, 1], [bx(6.4, .10, .30, 0, 11.98, 0), '#eef3fa'], [bx(.72, .5, .04, 0, 3.2, .36), '#f2c21c'], [tub([-3, 11.7, 0], [0, 10.4, 0], .07), ac], [tub([3, 11.7, 0], [0, 10.4, 0], .07), ac]];
  for (let y = 1; y < 11.4; y += .42) T.push([bx(.42, .035, .035, 0, y, -.44 + y * .010), ac]); for (const s of [-1, 1]) T.push([tub([s * .21, .8, -.44], [s * .21, 11.5, -.33], .02, 5), ac]);
  for (const s of [-1, 1]) { T.push([bx(.10, .16, 2.7, s * 2.9 + .14, 11.98, 0), ac], [bx(.9, .05, 2.4, s * 2.9 - s * .75, 12.3, 0), ac, 1], [tub([s * 2.15, 12.3, -1.2], [s * 2.15, 13.1, -1.2], .025, 5), ac], [tub([s * 2.15, 12.3, 1.2], [s * 2.15, 13.1, 1.2], .025, 5), ac], [tub([s * 2.15, 13.1, -1.2], [s * 2.15, 13.1, 1.2], .025, 5), ac]); for (let i = 0; i < 6; i++) { const w = new THREE.CylinderGeometry(.17, .17, .1, 14); w.rotateZ(Math.PI / 2); w.translate(s * 2.9, 11.86, -1.15 + i * .46); T.push([w, no]); } }
  const S = [[tub([0, .06, 0], [0, -.5, .02], .05), ac], [bx(.12, .2, .34, 0, 0, 0), no], [tub([0, -.5, .02], [0, -1.7, .34], .042), ac], [tub([-1.05, -1.72, .34], [1.05, -1.72, .34], .038), ac]];
  for (const s of [-1, 1]) S.push([tub([s * 1.05, -1.72, .34], [s * 1.08, -2.75, .30], .034), ac], [tub([s * 1.08, -2.75, .30], [s * 1.08, -2.80, -.24], .034), ac], [tub([s * 1.0, -2.05, .28], [s * 1.0, -2.45, -.32], .022), no], [tub([s * .62, -2.45, -.34], [s * .62, -3.22, -.42], .020), no], [bx(.46, .035, .10, s * .62, -3.22, -.42), no]); S.push([tub([-1.0, -2.45, -.34], [1.0, -2.45, -.34], .028), no]);
  for (let i = 0; i < 4; i++) { const x = -.78 + i * .52; S.push([bx(.47, .10, .50, x, -2.75, .0, .06), '#6a7883'], [bx(.44, .04, .46, x, -2.68, .0, .06), '#edf2f9'], [bx(.47, .62, .08, x, -2.36, .30, .14), '#6a7883'], [bx(.40, .03, .10, x, -2.04, .345), '#e9eff8']); }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .25 }); this.NP = 12; this.NC = 60;
  this.towI = new THREE.InstancedMesh(fusion(T), mat, this.NP); this.chairI = [new THREE.InstancedMesh(fusion(S), mat, this.NC)];
  this.cable = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x20262b })); this.cable.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.NP * 2 * 8 * 6), 3)); this.cable.frustumCulled = false; this.scene.add(this.cable);
  for (const m of [this.towI, ...this.chairI]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); } this.pyl = new Map();
};

/* ---------- Placement autour du joueur ---------- */
Monde.prototype.fill = function (cx, cz) {
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new V3(), s = new V3(), c = new THREE.Color(), n = new V3(), X = new V3(), Y = new V3(), Z = new V3(), S = this.U.sunDir.value;
  const all = []; for (const k of this.chunks.values()) for (const L of [k.trees, k.decor]) for (const t of L) { t.q = (t.x - cx) ** 2 + (t.z - cz) ** 2; if (t.z < cz + 40) all.push(t); }
  all.sort((a, b) => a.q - b.q); let a = 0, f = 0; const near = this.quality ? 46 : 28, nb = [0, 0, 0, 0], K = this.cel.array;
  for (const t of all) {
    c.setRGB(t.tint, t.tint * (.97 + .05 * t.tint), t.tint);
    if (a < this.NT && t.q < near * near) { M.compose(p.set(t.x, t.y, t.z), q.setFromEuler(e.set(t.pe * .05, t.a, t.pe * .04)), s.set(t.s, t.s, t.s)); const I = this.arbI[t.v]; I.setMatrixAt(nb[t.v], M); I.setColorAt(nb[t.v]++, c); a++; }
    else if (f < this.NF) {
      M.makeScale(t.s, t.s, t.s); M.setPosition(t.x, t.y, t.z); this.farI.setMatrixAt(f, M); this.farI.setColorAt(f, c); K[f * 3] = t.v; K[f * 3 + 1] = t.a > 3.14 ? 1 : 0; K[f * 3 + 2] = t.a % 1 > .5 ? 1 : -1;
      normalAt(t.x, t.z, n, base); Z.copy(S).addScaledVector(n, -S.dot(n)); const l = Math.min(Z.length() / Math.max(S.dot(n), .12), 3); Z.normalize(); X.crossVectors(n, Z);
      M.makeBasis(X.multiplyScalar(t.s), Y.copy(n), Z.multiplyScalar(t.s * l)); M.setPosition(t.x + n.x * .1, t.y + .3, t.z + n.z * .1); this.shadI.setMatrixAt(f++, M);
    }
  }
  this.arbI.forEach((m, i) => m.count = nb[i]); this.farI.count = this.shadI.count = f; this.cel.needsUpdate = true;
  const nr = [0, 0]; for (const k of this.chunks.values()) for (const L of [k.rocks, k.blocs]) for (const o of L) { const i = o.a * 7 % 2 | 0; if (o.cache || nr[i] >= 150 || o.z > cz + 40) continue; M.compose(p.set(o.x, o.y, o.z), q.setFromEuler(e.set(0, o.a, 0)), s.setScalar(o.s)); this.rockI[i].setMatrixAt(nr[i]++, M); } this.rockI.forEach((m, i) => m.count = nr[i]);
  const k0 = Math.max(0, Math.ceil((-cz - 40 - 455) / 610)); let h = 0; for (let k = k0; k < k0 + 2; k++) { const C = chalet(k); if (C.non || FR || !LI.chalet) continue; M.compose(p.set(C.x, base(C.x, -C.d) - .35, -C.d), q.setFromEuler(e.set(0, C.a - Math.PI / 2, 0)), s.setScalar(1)); for (const m of this.chaI) m.setMatrixAt(h, M); h++; } for (const m of this.chaI) m.count = h;
  let b = 0; const d0 = Math.max(0, Math.floor((-cz - 25) / 30));
  for (let i = d0; i < d0 + 26; i++) for (const sd of [-1, 1]) { const d = i * 30 + 8, x = pisteX(d) + sd * (pisteW(d) + .6); M.makeTranslation(x, base(x, -d) - .15, -d); for (const m of [this.poleI, this.topI, this.discI]) m.setMatrixAt(b, M); b++; }
  for (const m of [this.poleI, this.topI, this.discI]) m.count = FR ? 0 : b; for (const m of [this.towI, this.cable, ...this.chairI]) m.visible = !FR && LI.lift;
  const kk = Math.max(0, Math.ceil((-cz - KICK.first - 15) / KICK.every)); for (let i = 0; i < 3; i++) { const want = kk + i, K = this.kicks[want % 3]; if (K.k !== want) this.placeKick(K, want); }
  const p0 = this.p0 = Math.floor((-cz - 60) / 72), C = this.cable.geometry.attributes.position, A1 = new V3(); let v = 0;
  for (let i = 0; i < this.NP; i++) {
    const o = this.pylon(p0 + i); M.makeTranslation(o.x, o.y, o.z); this.towI.setMatrixAt(i, M);
    for (const sd of [-1, 1]) for (let j = 0; j < 8; j++) { this.cableAt(p0 + i + j / 8, sd, A1); C.setXYZ(v++, A1.x, A1.y, A1.z); this.cableAt(p0 + i + (j + 1) / 8 - 1e-6, sd, A1); C.setXYZ(v++, A1.x, A1.y, A1.z); }
  }
  C.needsUpdate = true;
  for (const m of [...this.arbI, this.farI, this.shadI, ...this.rockI, ...this.chaI, this.poleI, this.topI, this.discI, this.towI]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
};
