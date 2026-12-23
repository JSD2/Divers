/* Le surfeur : corps en lycra et short, tête nue, mains et pieds nus, planche de surf.
   Il reprend le squelette et les postures de Rider ; seule l'enveloppe change. */
const visageNu = (x, y, z) => {
  const a = Math.abs(z); let d = visage(x, y, z), L = LAB;
  d = smin(d, ell(x - .084, y - .129, a - .030, .013, .0065, .023), .008); if (y > .1235 && y < .1335 && a > .011 && a < .050 && x > .06) L = 'sourcil';
  d = smax(d, -ell(x - .099, y - .1115, a - .031, .012, .0088, .0165), .006); // orbites
  const o = Math.hypot(x - .0765, y - .1115, a - .031) - .0133, p = Math.max(o - .0014, y > .1068 && y < .1137 ? 1 : -1); // globe et paupières
  if (o < d) { L = (y - .1115) ** 2 + (a - .0305) ** 2 < .0000230 ? 'iris' : 'oeil'; d = o; } if (p < d) { L = y > .1115 ? 'cil' : 'peau'; d = p; }
  const e = Math.max(ell(x + .006, y - .095, a - .080, .019, .030, .012), -ell(x - .002, y - .097, a - .092, .010, .018, .010)); if (e < d) L = 'joue'; d = smin(d, e, .006); // oreilles
  LAB = L; return d;
};
const chevNus = long => (x, y, z) => { // cheveux mouillés, plaqués en mèches
  LAB = 'cheveu'; const an = Math.atan2(z, x + .03), m = .0022 * Math.sin(an * 38 + 14 * y + 5 * noise(x * 26, z * 26)) + .0045 * noise(x * 60 + y * 20, z * 60);
  const a = Math.abs(z), bas = lerp(.178 + 1.6 * z * z - .010 * noise(z * 60, 3), .040, smooth(.050, -.030, x + .10 * Math.max(0, a - .06))); let d = smax(crane(x, y, z) - .0095 - .004 * smooth(.03, -.05, x), bas - y, .009);
  if (long) for (const q of [-1, 0, 1]) { const w = q * .034; d = smin(d, seg(x, y, z, [-.060, .10, w], [-.105, -.02, w * 1.2], .034, .026), .018); d = smin(d, seg(x, y, z, [-.105, -.02, w * 1.2], [-.112, -.115, w * 1.35], .026, .010), .014); }
  return d + m;
};
const mainNue = p => (x, y, z) => {
  const q = z * p; LAB = 'peau'; let d = boite(x, y - .040, q, .038, .043, .0135, .013);
  for (let i = 0; i < 4; i++) { const X = -.029 + i * .0193, L = [.78, .95, 1, .92][i], T = [[X, .076, 0], [X * 1.12, .076 + .036 * L, .003], [X * 1.2, .076 + .062 * L, .011], [X * 1.22, .076 + .080 * L, .021]]; for (let k = 0; k < 3; k++) d = smin(d, seg(x, y, q, T[k], T[k + 1], .0092 - k * .0009), k ? .002 : .006); }
  const T = [[.026, .012, .004], [.050, .044, .012], [.056, .076, .020]]; for (let k = 0; k < 2; k++) d = smin(d, seg(x, y, q, T[k], T[k + 1], .0125 - k * .002), .008);
  return smin(d, smax(seg(x, y, q, [0, -.10, 0], [0, .015, 0], .034, .027), -.075 - y, .004), .014);
};
const piedNu = (x, y, z) => {
  LAB = 'peau'; let d = smin(seg(x, y, z, [-.004, .13, 0], [-.012, -.02, 0], .044, .036), ell(x + .030, y + .058, z, .036, .034, .031), .02); // cheville, talon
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
    [j('hiL'), [.012, .68, -.118], .096, .078, 8], [[.012, .68, -.118], j('knL'), .078, .056, 8], [j('knL'), [-.006, .345, -.145], .055, .058, 9], [[-.006, .345, -.145], [0, .13, -.163], .058, .037, 9],
    [j('hiR'), [.012, .68, .118], .096, .078, 10], [[.012, .68, .118], j('knR'), .078, .056, 10], [j('knR'), [-.006, .345, .145], .055, .058, 11], [[-.006, .345, .145], [0, .13, .163], .058, .037, 11]
  ].map(([a, b, ra, rb, o]) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; return { a, d, l: d[0] ** 2 + d[1] ** 2 + d[2] ** 2, ra, rb, o }; });
  const cap = (c, x, y, z) => { const X = x - c.a[0], Y = y - c.a[1], Z = z - c.a[2], t = clamp((X * c.d[0] + Y * c.d[1] + Z * c.d[2]) / c.l, 0, 1); return Math.hypot(X - c.d[0] * t, Y - c.d[1] * t, Z - c.d[2] * t) - lerp(c.ra, c.rb, t); };
  const sdf = (x, y, z) => {
    let d = 1; const az = Math.abs(z), k = .028; for (const c of C) { const e = cap(c, x, y, z), q = clamp(.5 + .5 * (d - e) / k, 0, 1); d = lerp(d, e, q) - k * q * (1 - q); }
    if (d < .06) {
      if (az < .27 && y < 1.0) d -= (.011 + .012 * smooth(.80, .56, y)) * smooth(.545, .552, y) * smooth(.955, .945, y) * (1 + .35 * Math.sin(Math.atan2(x, az - .115) * 5 + y * 9)); // short ample
      d -= .004 * Math.exp(-(((az - .02) / .02) ** 2)) * smooth(-.02, -.08, x) * -1 * smooth(1.0, 1.1, y); // sillon du dos
      d += .0012 * noise(y * 26, z * 22 + x * 20);
    }
    return Math.max(d, .085 - y);
  };
  const SI = [], SW = [], m = maille(sdf, [-.24, .05, -.70], [.22, 1.62, .70], h, (x, y, z) => {
    const D = new Array(15).fill(1); for (const p of C) D[p.o] = Math.min(D[p.o], cap(p, x, y, z)); const mn = Math.min(...D), mou = Math.abs(z) < .2 && y > .78 && y < 1.4 ? .032 : .015, W = D.map((d, b) => [Math.exp(-(d - mn) / mou), b]).sort((a, b) => b[0] - a[0]).slice(0, 4), s = W.reduce((q, w) => q + w[0], 0); for (const w of W) { SW.push(w[0] / s); SI.push(w[1]); }
  });
  const g = m.g; g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); g.setAttribute('info', new THREE.Float32BufferAttribute(m.AO.flatMap(a => [1, a]), 2)); return g;
}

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

const TENUE_SURF = { jacket: [.90, .30, .04], jacket2: [.93, .91, .86], pants: [.02, .10, .16], cas: 0, ver: 0, buff: [0, 0, 0], peau: [.62, .355, .235], cheveu: [.12, .065, .028], barbe: .28, long: 1, gant: [0, 0, 0], botte: [0, 0, 0] };
/* Équipe un Rider pour la vague ; appelé par son constructeur */
function equipeSurf(R, I, add, mat, inv) {
  const t = TENUE_SURF, M = matieres(t); Object.assign(M, { sourcil: [t.cheveu.map(v => v * .55), .7], oeil: [[.80, .79, .76], .12], iris: [[.022, .035, .040], .08], cil: [t.peau.map(v => v * .62), .5], cheveu: [t.cheveu.map(v => v * .62), .46], peau: [t.peau, .34], barbe: [M.barbe[0], .5] });
  const peau = new THREE.MeshPhysicalMaterial({ roughness: .4, envMapIntensity: .7, clearcoat: .35, clearcoatRoughness: .28, side: THREE.DoubleSide }); R.mats.push(peau); peau.shadowSide = THREE.BackSide;
  peau.onBeforeCompile = sh => {
    const cu = v => ({ value: new THREE.Color(...v) }); Object.assign(sh.uniforms, { grain: GRAIN, cJ: cu(t.jacket), cK: cu(t.jacket2), cP: cu(t.pants), cS: cu(t.peau), uPli: R.pli, uHan: R.hanche });
    sh.vertexShader = 'attribute vec2 info;varying vec2 vI;varying vec3 vB;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=position;vI=info;');
    sh.fragmentShader = 'varying vec2 vI;varying vec3 vB;uniform sampler2D grain;uniform vec3 cJ,cK,cP,cS;uniform vec4 uPli;uniform float uHan;float gR=.4,gH=0.;\n' + sh.fragmentShader.replace('#include <color_fragment>', `
      float az=abs(vB.z),dv=length(vViewPosition),s=dot(vec2(vB.y-1.385,az-.18),vec2(-.70,.71)),br=smoothstep(.17,.20,az)*step(1.,vB.y);vec2 fa=vec2(vB.x+vB.z,vB.y);float g1=texture2D(grain,fa*1.3).a,g2=texture2D(grain,fa*7.).a;
      #define TR(d,l) (1.-smoothstep(l-.0012,l+.0012,abs(d)))
      // peau, un peu plus rouge aux articulations, veinée de bruit
      vec3 p=cS*(.86+.26*g1);p=mix(p,p*vec3(1.18,.80,.74),.5*(exp(-(vB.y-.49)*(vB.y-.49)*400.)*step(vB.y,.6)+exp(-(s-.318)*(s-.318)*500.)*br));gR=.36+.2*g2;
      // lycra : manches courtes, empiècement clair, coutures plates
      float ly=step(.935,vB.y)*(1.-smoothstep(.195,.1965,s*br))*(1.-step(1.470,vB.y))*(1.-step(vB.y,1.)*step(.20,az));vec3 l=mix(cJ,cK,smoothstep(1.262,1.264,vB.y+.05*az)*(1.-br));l=mix(l,cP,smoothstep(.150,.1515,s)*br);l=mix(l,cP,TR(vB.y+.05*az-1.248,.010));
      float cou=TR(s-.030,.0016)*step(1.2,vB.y)+TR(vB.x-.004,.0016)*step(.085,az)*(1.-br)+TR(s-.188,.0014)*br+TR(vB.y-1.462,.002);l*=1.-.35*min(cou,1.);l=mix(l,cK,TR(vB.y-1.175-.012*sin(vB.z*70.),.0045)*step(az,.055)*step(0.,vB.x));l=mix(l,cK,TR(vB.y-1.150-.012*sin(vB.z*70.),.0030)*step(az,.055)*step(0.,vB.x));
      float ri=1.-abs(2.*texture2D(grain,vec2(vB.z*1.2+vB.y*.5,vB.y*2.6)).a-1.);gH+=ly*(.0012*ri*ri*(.4+uHan)-.0012*min(cou,1.));
      // short : grand motif de palmes, ourlet, lacet
      float sh=step(vB.y,.948)*step(.546,vB.y);vec3 q=cP;float mo=sin(az*46.+6.*texture2D(grain,fa*.5).a+vB.y*34.)*sin(vB.y*30.-vB.x*36.);q=mix(q,vec3(.10,.42,.42),smoothstep(.15,.22,mo));q=mix(q,cJ,smoothstep(.72,.78,mo));q=mix(q,cK*.9,step(.921,vB.y));q=mix(q,cP*.7,TR(vB.y-.921,.002)+TR(vB.y-.562,.0018)+TR(vB.x-.006,.002)*step(.13,az));q=mix(q,vec3(.85),TR(az-.012-.25*(.93-vB.y),.0028)*step(.88,vB.y)*step(0.,vB.x)*step(vB.y,.935));
      float pl=1.-abs(2.*texture2D(grain,vec2(vB.z*2.2+vB.x*2.,vB.y*.9)).a-1.);gH+=sh*.006*pl*pl;
      vec3 te=mix(p,l,ly);gR=mix(gR,.36,ly);te=mix(te,q,sh);gR=mix(gR,.50,sh);te*=mix(1.,.72+.28*smoothstep(.0,.6,pl),sh*.6);te=mix(te,vec3(.02),TR(vB.y-.165,.022)*step(0.,vB.z)*step(vB.y,.3)); // attache du leash
      diffuseColor.rgb=te*vI.y;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR*(.75+.5*g2),.12,1.);')
      .replace('#include <normal_fragment_maps>', `vec3 sX=dFdx(-vViewPosition),sY=dFdy(-vViewPosition),r1=cross(sY,normal),r2=cross(normal,sX);float dt=dot(sX,r1)*faceDirection;vec2 dH=clamp(vec2(dFdx(gH),dFdy(gH)),-.004,.004);normal=normalize(abs(dt)*normal-sign(dt)*(dH.x*r1+dH.y*r2));`);
  };
  const b = R.body = new THREE.SkinnedMesh(CORPS.surf ||= corpsSurf(.0118), peau); b.bindMode = 'detached'; b.bind(new THREE.Skeleton(R.bones, inv), new THREE.Matrix4()); b.castShadow = b.receiveShadow = true; b.frustumCulled = false; I.add(b);
  const dur = matPiece({ value: 0 }, 0); R.mats.push(dur); const H = R.head = new THREE.Group(); H.matrixAutoUpdate = false; I.add(H);
  const oeil = matPiece({ value: 0 }, 0), base0 = oeil.onBeforeCompile; R.mats.push(oeil); oeil.onBeforeCompile = sh => { base0(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n').replace('roughnessFactor=vM.x;', `roughnessFactor=vM.x;
      vec3 e=vec3(vB.x-.0765,vB.y-.1115,abs(vB.z)-.031);float ro=length(e),ri=length(e.yz-vec2(-.0004,-.0008)),on=1.-smoothstep(.0142,.0149,ro);vec3 ic=mix(vec3(.10,.20,.19),vec3(.030,.055,.055),smoothstep(.0034,.0058,ri))*(.7+.6*fract(sin(floor(atan(e.y,e.z)*14.))*43.7));ic=mix(vec3(.004),ic,smoothstep(.0019,.0024,ri));vec3 oc=mix(ic,vec3(.62,.58,.54)*(1.-.4*smoothstep(.007,.012,length(e.yz))),smoothstep(.0056,.0064,ri));diffuseColor.rgb=mix(diffuseColor.rgb,oc*(.45+.55*smoothstep(.0052,.0015,e.y)),on);roughnessFactor=mix(roughnessFactor,.06,on);
      `); }; add(H, piece('visageNu', .0037, M), oeil); add(H, piece('chevNu' + t.long, .0048, M), dur);
  const os = n => { const k = new THREE.Group(); k.matrixAutoUpdate = false; I.add(k); add(k, piece(n, .0046, M), dur); return k; }; R.mains = ['mainL', 'mainR'].map(os); R.bottes = [0, 1].map(() => os('piedNu'));
  const art = canvasTex(1024, 1024, (c, W, h) => { // pont à gauche, dessous à droite
    c.fillStyle = '#f4f1e8'; c.fillRect(0, 0, W, h); const o = '#e2571c', b = '#0f3a4a';
    for (const x0 of [0, 512]) { c.save(); c.beginPath(); c.rect(x0, 0, 512, h); c.clip(); c.translate(x0, 0); for (let i = 0; i < 5; i++) { c.fillStyle = [b, '#1f7f8c', '#f0b23a', o, '#f4f1e8'][i]; c.beginPath(); const y = 0 + (x0 ? 620 : 700) + i * 44; c.moveTo(0, h); c.lineTo(0, y + 60); c.quadraticCurveTo(256, y - 110, 512, y + 60); c.lineTo(512, h); c.fill(); } c.fillStyle = 'rgba(40,30,20,.35)'; c.fillRect(255, 0, 2.5, h); c.restore(); }
    c.fillStyle = b; c.font = '700 86px "Barlow Condensed",sans-serif'; c.textAlign = 'center'; c.save(); c.translate(256 + 28, 380); c.rotate(-Math.PI / 2); c.fillText('GRAND LARGE', 0, 0); c.restore();
    c.fillStyle = '#1b2023'; c.fillRect(140, 815, 232, 150); c.strokeStyle = '#3a4248'; c.lineWidth = 3; for (let y = 822; y < 965; y += 9) { c.beginPath(); c.moveTo(140, y); c.lineTo(372, y); c.stroke(); } c.clearRect(0, 0, 0, 0); // coussin arrière
    const r = rng(5); for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(255,255,255,${.12 + r() * .3})`; c.beginPath(); c.arc(130 + r() * 250, 430 + r() * 370, 2 + r() * 5, 0, 7); c.fill(); } // wax
  }); art.flipY = false;
  const B = R.board = new THREE.Group(); R.g.add(B); const g = planche(), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); add(B, g, mat({ map: art, roughness: .16, envMapIntensity: .9 }));
  const mf = mat({ color: 0x14353f, roughness: .3, envMapIntensity: .8 }); for (const [x, z, h, a] of [[-.135, .20, .115, .06], [.135, .20, .115, -.06], [0, .36, .110, 0]]) { const f = add(B, derive(h, .105), mf); f.position.set(x, -.012, z); f.rotation.y = a * 1.6; f.rotation.z = a * 2; }
  const le = add(B, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, .045, .60], [.10, .05, .66], [.16, .05, .50], [.12, .07, .43], [.045, .10, .385]].map(p => new V3(...p))), 24, .0035, 6), mat({ color: 0x20262a, roughness: .4 })); le.castShadow = false; R.ec = .335;
}

/* À plat ventre pour ramer, puis redressement : k = 1 couché, 0 debout */
function allonge(P, k, t, up, face, rame) {
  const Q = { pel: [0, .165, .30], che: [0, .27, -.13], nek: [0, .345, -.255], hiL: [-.09, .15, .33], hiR: [.09, .15, .33], knL: [-.10, .10, .74], knR: [.10, .10, .74], anL: [-.08, .13, 1.12], anR: [.08, .13, 1.12], shL: [-.175, .27, -.17], shR: [.175, .27, -.17] };
  for (const q in Q) P[q].lerp(new V3(...Q[q]), k);
  for (const [q, s, f] of [['L', -1, 0], ['R', 1, Math.PI]]) { // moulinets de rame, ou mains à plat sur le pont pour se lever
    const a = t * 6.2 + f, w = new V3(s * (.36 + .04 * Math.cos(a)), .22 + .27 * Math.sin(a), -.30 - .42 * Math.cos(a)).lerp(new V3(s * .19, .06, -.16), 1 - rame), S = P['sh' + q], el = new V3(), wr = new V3();
    Rider.prototype.limb(S, w, .3182, .2901, new V3(s * .8, .9, .3), el, wr); P['el' + q].lerp(el, k); P['wr' + q].lerp(wr, k); const d = new V3().subVectors(P['wr' + q], P['el' + q]).normalize(); if (rame < .5) d.lerp(new V3(0, -.1, -1), .8 * k).normalize(); P['ha' + q].copy(P['wr' + q]).addScaledVector(d, .117);
  }
  P.ftL.copy(P.anL).add(new V3(0, -.09, 0).lerp(new V3(0, -.02, .09), k)); P.ftR.copy(P.anR).add(new V3(0, -.09, 0).lerp(new V3(0, -.02, .09), k));
  up.lerp(new V3(0, .25, -1), k).normalize(); face.lerp(new V3(0, -1, -.25), k); face.addScaledVector(up, -face.dot(up)).normalize();
}
