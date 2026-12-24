/* La vague et son décor.
   Repère : la vague avance vers -x (la plage) et déferle le long de -z. On se place dans son mouvement :
   x = 0 est l'aplomb de la crête et c'est l'eau qui défile vers +x, monte la face et passe par-dessus.
   La forme est une table P(rang, u) où u = (z - zone de déferlement) / H. L'affichage et la physique lisent la même table. */
const cle = (T, u) => { let i = 0; if (u <= T[0][0]) return T[0][1]; while (i < T.length - 1 && u > T[i + 1][0]) i++; if (i === T.length - 1) return T[i][1]; const a = T[i], b = T[i + 1], q = T[i - 1] || a, r = T[i + 2] || b, L = b[0] - a[0], t = (u - a[0]) / L, m = (p, n) => { const s0 = (a[1] - q[1]) / ((a[0] - q[0]) || 1), s1 = (b[1] - a[1]) / L, s2 = (r[1] - b[1]) / ((r[0] - b[0]) || 1), f = (x, y) => x * y <= 0 ? 0 : 2 * x * y / (x + y); return p ? f(s1, s2) : f(s0, s1); }, m0 = m(0), m1 = m(1); return a[1] * (2 * t ** 3 - 3 * t * t + 1) + b[1] * (-2 * t ** 3 + 3 * t * t) + L * (m0 * (t ** 3 - 2 * t * t + t) + m1 * (t ** 3 - t * t)); };
const VA = 34, VF = 64, VO = 22, VC = 22, VB = 18, VN = VA + VF + VO + VC + VB, VE = VA + VF - 1; // devant, face, lèvre, crête, dos
const PHI = [[[-200, 18], [-60, 28], [-25, 40], [-12, 52], [-6, 62], [-3, 74], [-1.2, 90], [0, 122], [.7, 185], [1.4, 230], [2.6, 250]], [[-200, 18], [-60, 30], [-25, 43], [-12, 55], [-6, 69], [-3, 84], [-1.2, 108], [0, 150], [.8, 205], [1.6, 255], [2.5, 312], [3.2, 322]]];
const HAU = [[-400, .10], [-90, .30], [-40, .60], [-18, .88], [-7, 1], [0, 1.03], [3, 1]], LAR = [[[-200, 6], [-60, 4], [-25, 3], [-12, 2.3], [-6, 1.75], [-2, 1.25], [0, 1.0], [3, .7]], [[-200, 6], [-60, 4], [-25, 2.9], [-12, 2.05], [-6, 1.38], [-2, .86], [0, .66], [3, .62]]];
const FIN = [1.2, 6.4], MOU = [[1, .80], [4, .70], [10, .55], [30, .38], [80, .16], [200, .02]];
function tranche(u, h, X, Y, F, o) { // une coupe de la vague ; h = 0 mur, 1 creuse
  const R = Math.PI / 180, fe = cle(PHI[h], u) * R, H = cle(HAU, u), a = cle(LAR[h], u), b = H / (1 - Math.cos(Math.min(fe, Math.PI))), a2 = .86, x0 = -a * Math.sin(Math.min(fe, Math.PI / 2)), uc = FIN[h], k = smooth(uc, uc + 2.3, u), m = cle(MOU, u);
  const put = (i, x, y, f) => { X[o + i] = x; Y[o + i] = y; F[o + i] = f; }, creux = x => -.10 * H * Math.exp(-(((x - x0) / 1.5) ** 2)) * (1 - k);
  const P = (f, e) => { const s = Math.sin(f), c = Math.cos(f); let x = x0 + (f > Math.PI ? a2 : a) * s, y = b * (1 - c); if (e) { x += e * s; y -= e * c; } return [x - .10 * h * Math.max(0, y - .5) * smooth(-3, 0, u), y]; };
  const dep = smooth(1.7, 2.8, u) * smooth(120, 20, u);
  for (let i = 0; i < VA; i++) { const q = (VA - i) * .07, x = x0 - q * (1 + .22 * q) * 1.0 - .0009 * Math.exp((VA - i) * .40); put(i, x, creux(x), Math.max(dep * smooth(1.35, .15, Math.abs(x + 1.25)) * .95, k * smooth(4.2 + Math.min(4, u * .12), .4, -1.6 - x) * .95, .10 * smooth(-14, -2, u))); }
  for (let i = 0; i < VF; i++) { const t = i / (VF - 1), [x, y] = P(fe * t); put(VA + i, x, y + (t * fe < 1.57 ? creux(x) : creux(x0 + a) * 0), Math.max(smooth(.80, 1, t) * smooth(-3.2, -.4, u) * .80, smooth(.30, 0, t) * smooth(1.2, 2.8, u) * .85, .13 + .13 * smooth(-14, -1, u) * (1 - .5 * t))); }
  const tours = fe > Math.PI ? fe - Math.PI : 0, S = P(Math.min(fe, Math.PI), .15 * smooth(150 * R, 200 * R, fe)), pe = Math.atan2(b * Math.sin(Math.min(fe, 1.55)), a * Math.cos(Math.min(fe, 1.55))), an = lerp(pe, .16, smooth(45, 95, fe / R)), mg = 1.25, B = [S[0] + 1.75, .74 * H], n1 = tours ? VO : 0, n2 = VO + VC - n1;
  for (let i = 0; i < n1; i++) { const w = i / n1, [x, y] = P(fe - tours * w, .015 + .135 * Math.pow(w, .7)); put(VA + VF + i, x, y, (.95 - .75 * w) * smooth(-2.5, 0, u)); }
  for (let i = 0; i < n2; i++) { const t = (i + (n1 ? 0 : .5)) / n2, t2 = t * t, t3 = t2 * t, x = S[0] * (2 * t3 - 3 * t2 + 1) + B[0] * (3 * t2 - 2 * t3) + mg * Math.cos(an) * (t3 - 2 * t2 + t) + 1.5 * (t3 - t2), y = S[1] * (2 * t3 - 3 * t2 + 1) + B[1] * (3 * t2 - 2 * t3) + mg * Math.sin(an) * (t3 - 2 * t2 + t) - .50 * H * 1.1 * (t3 - t2); put(VA + VF + n1 + i, x, y, Math.max(.30 * smooth(-2, .5, u) * (1 - t), .08)); }
  for (let i = 0; i < VB; i++) { const q = .16 * (i + 1) + .0035 * Math.exp((i + 1) * .70), x = B[0] + q; put(VN - VB + i, x, B[1] * Math.exp(-q / 1.7), Math.max(.55 * smooth(1.5, 6, u) * smooth(200, 30, u) * Math.exp(-q / 9), .06)); }
  if (k > 0) for (let i = 0; i < VN; i++) { // après l'effondrement : bourrelet de mousse
    let x, y, f = .98; const xf = -2.0; if (i < VA) { x = X[o + i] + (xf - x0); y = 0; f = F[o + i]; } else if (i <= VE) { const t = (i - VA) / (VF - 1); x = xf + 1.15 * t; y = m * (1 - (1 - t) ** 2.6); } else if (i < VN - VB) { const t = (i - VE) / (VO + VC); x = xf + 1.15 + 2.6 * t; y = m * (1 - .38 * t * t); f = .98 - .45 * t * smooth(6, 14, u); } else { x = X[o + i]; y = m * .62 * Math.exp(-(x - .6 - 1.15) / 2.2) * (x > 1.75 ? 1 : 1); y = Math.min(y, m * .62); f = Math.max(F[o + i], .5 * Math.exp(-(x - 1.7) / 5)); }
    X[o + i] = lerp(X[o + i], x, k); Y[o + i] = lerp(Y[o + i], y, k); F[o + i] = lerp(F[o + i], f * smooth(260, 60, u), k);
  }
}

const CIELG = `uniform vec4 uSil;vec3 cielD(vec3 d){float h=max(d.y,0.),s=max(dot(d,sunDir),0.);vec3 c=mix(haze,zen,1.-exp(-h*3.4));c+=sunC*(pow(s,6.)*.10+pow(s,60.)*.28+pow(s,700.)*2.5)*(1.-cloud*.6);
  float a=atan(d.x,-d.z),cr=(.05+.035*sin(a*5.+1.)+.018*sin(a*13.)+.008*sin(a*37.))*smoothstep(.35,-.25,a)*smoothstep(-3.,-2.4,a)*uSil.w;c=mix(c,mix(haze*.55,uSil.rgb,.55),smoothstep(cr+.008,cr-.008,d.y)*step(.001,cr)*.85);return c;}\n`;
const AMBIANCES_MER = {
  beau: { sun: [-.42, .66, -.46], sunC: 0xfff0d8, sunI: 3.4, sky: 0x9ccbf2, gnd: 0x2f8f9a, hemi: 1.25, haze: 0xbfdcec, zen: 0x1558b4, fog: .00022, cloud: .35, exp: 1.06, eau: [.004, .085, .125], tur: [.02, .46, .44] },
  couchant: { sun: [.50, .17, -.85], sunC: 0xffa257, sunI: 3.6, sky: 0x9aa0d0, gnd: 0x4a5f78, hemi: .85, haze: 0xf0b890, zen: 0x344a90, fog: .00030, cloud: .62, exp: 1.0, eau: [.012, .075, .125], tur: [.07, .37, .44] },
  neige: { sun: [-.3, .85, -.2], sunC: 0xe2e8ec, sunI: 1.0, sky: 0xc5d0d8, gnd: 0x54707a, hemi: 1.7, haze: 0xb4c0c8, zen: 0x8593a0, fog: .0011, cloud: 1, exp: .95, eau: [.012, .055, .068], tur: [.06, .26, .25] }
};

class Vague {
  constructor(scene, r) {
    this.scene = scene; this.r = r; this.H = 3; this.m = 1; this.zc = 0; this.t = 0; scene.fog = new THREE.FogExp2(0xffffff, .0003);
    this.U = { sunDir: { value: new V3(0, 1, 0) }, sunC: { value: new THREE.Color() }, haze: { value: new THREE.Color() }, zen: { value: new THREE.Color() }, cloud: { value: .3 }, aurore: { value: 0 }, uSil: { value: new THREE.Vector4(.03, .07, .04, 1) }, uFond: { value: new V3(1, 1, 1) }, t: { value: 0 }, grain: { value: GRAIN.value } };
    Monde.prototype.makeSky.call(this);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(1024, 1024); Object.assign(s.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: 1, far: 60 }); s.bias = -.0006; s.normalBias = .012; scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x446677, 1); scene.add(this.hemi);
    this.table(); this.makeEau(); this.makeIle(); this.makePlage(); this.rives = [[this.ile, this.plage]];
  }
  table() {
    const u = []; for (let k = 28; k > 0; k--) u.push(-9 - .22 * k - .0105 * Math.exp(k * .41)); for (let x = -9; x < 11; x += .17) u.push(x); for (let k = 1; k <= 22; k++) u.push(11 + .3 * k + .02 * Math.exp(k * .48));
    this.u = u; const n = u.length; this.nc = n; this.T = [0, 1].map(h => { const q = { X: new Float32Array(n * VN), Y: new Float32Array(n * VN), F: new Float32Array(n * VN) }; u.forEach((v, i) => tranche(v, h, q.X, q.Y, q.F, i * VN)); return q; });
  }
  col(u) { let a = 0, b = this.nc - 1; u = clamp(u, this.u[0], this.u[b]); while (b - a > 1) { const m = a + b >> 1; this.u[m] <= u ? a = m : b = m; } return [a, (u - this.u[a]) / (this.u[b] - this.u[a])]; }
  lit(c, f, i, o) { const [A, B] = this.T, m = this.m, k = c * VN + i, l = k + VN; o.x = lerp(lerp(A.X[k], B.X[k], m), lerp(A.X[l], B.X[l], m), f); o.y = lerp(lerp(A.Y[k], B.Y[k], m), lerp(A.Y[l], B.Y[l], m), f); return o; }
  /* Point de la surface au rang s (réel) et à la cote z, avec sa tangente (montante) et sa normale */
  point(s, z, out = {}) {
    const u = (z - this.zc) / this.H, [c, f] = this.col(u), i = clamp(Math.floor(s), 0, VN - 2), g = s - i, a = this.lit(c, f, i, {}), b = this.lit(c, f, i + 1, {}), H = this.H, e = .25, q = (v, j) => { const [k, w] = this.col(v); return this.lit(k, w, j, {}); }, p = q(u - e, i), r = q(u + e, i);
    out.u = u; out.p = (out.p || new V3()).set(lerp(a.x, b.x, g) * H, lerp(a.y, b.y, g) * H, z); out.t = (out.t || new V3()).set(b.x - a.x, b.y - a.y, 0).normalize(); const w = V3a.set((r.x - p.x), (r.y - p.y), 2 * e); out.n = (out.n || new V3()).crossVectors(w, out.t).normalize(); out.s = s; return out;
  }
  /* Rang le plus proche d'un point, cherché autour de s0 (ou partout) */
  proche(p, s0, large = 9) {
    const [c, f] = this.col((p.z - this.zc) / this.H), x = p.x / this.H, y = p.y / this.H, a = {}, b = {}; let best = 1e9, s = 0; const i0 = s0 == null ? 0 : clamp(Math.floor(s0 - large), 0, VN - 2), i1 = s0 == null ? VN - 2 : clamp(Math.ceil(s0 + large), 0, VN - 2); this.lit(c, f, i0, a);
    for (let i = i0; i <= i1; i++) { this.lit(c, f, i + 1, b); const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy + 1e-12), 0, 1), d = (a.x + dx * t - x) ** 2 + (a.y + dy * t - y) ** 2; if (d < best) { best = d; s = i + t; } a.x = b.x; a.y = b.y; }
    this.dist = Math.sqrt(best) * this.H; return s;
  }
  haut(x, z, sous = 1e9) { // hauteur de l'eau à la verticale d'un point : la plus haute surface sous « sous »
    const [c, f] = this.col((z - this.zc) / this.H), a = {}, b = {}, X = x / this.H; let h = -9; this.lit(c, f, 0, a); for (let i = 0; i < VN - 1; i++) { this.lit(c, f, i + 1, b); if ((a.x - X) * (b.x - X) <= 0 && a.x !== b.x) { const y = lerp(a.y, b.y, (X - a.x) / (b.x - a.x)); if (y > h && y * this.H < sous) { h = y; this.rang = i; } } a.x = b.x; a.y = b.y; } return h * this.H;
  }
  sol(x, z) { // première surface rencontrée depuis le large de la plage : le plancher, même dans le tube
    const [c, f] = this.col((z - this.zc) / this.H), a = {}, b = {}, X = x / this.H; this.lit(c, f, 0, a); for (let i = 0; i < VN - 1; i++) { this.lit(c, f, i + 1, b); if (a.x <= X && b.x >= X) return lerp(a.y, b.y, (X - a.x) / (b.x - a.x || 1)) * this.H; a.x = b.x; a.y = b.y; } return 0;
  }
  eauSous(p) { const h = this.haut(p.x, p.z); return h - p.y > .5 * this.H && h > .4 * this.H ? this.sol(p.x, p.z) : h; } // sous la lèvre, l'eau est celle du plancher
  plafond(p) { // distance de la tête à la lèvre qui passe au-dessus ; null hors du tube
    const u = (p.z - this.zc) / this.H; if (u < -.6) return null; const [c, f] = this.col(u), a = {}; let d = 1e9, dessus = false, xl = 1e9; for (let i = VA + (VF >> 1); i <= VE; i++) { this.lit(c, f, i, a); if (a.y * this.H > p.y - .2) d = Math.min(d, Math.hypot(a.x * this.H - p.x, a.y * this.H - p.y)); if (a.y * this.H > p.y && a.x < xl) xl = a.x; } dessus = xl * this.H < p.x - .1; return { d, dessus, u, xl: xl * this.H };
  }
  fond() { return lerp(FIN[0], FIN[1], this.m) + .5; } // u où le tube s'effondre
  vitesse(y) { return Math.sqrt(Math.max(.08 * this.c * this.c, this.c * this.c - 2 * G * Math.max(0, y))); } // l'eau ralentit en montant la face
  get c() { return Math.sqrt(2.3 * G * this.H); }

  makeEau() {
    const n = this.nc, g = new THREE.BufferGeometry(), S = [0, 1].map(h => { const { X, Y, F } = this.T[h], P = new Float32Array(n * VN * 3), Q = new Float32Array(n * VN * 2), N = new Float32Array(n * VN * 3), a = new V3(), b = new V3();
      for (let i = 0; i < n; i++) { let l = 0; const o = i * VN; for (let j = 0; j < VN; j++) { const k = o + j; P[k * 3] = X[k]; P[k * 3 + 1] = Y[k]; P[k * 3 + 2] = this.u[i]; if (j) l += Math.hypot(X[k] - X[k - 1], Y[k] - Y[k - 1]); Q[k * 2] = l; Q[k * 2 + 1] = F[k]; } const l0 = Q[(o + VA) * 2]; for (let j = 0; j < VN; j++) Q[(o + j) * 2] -= l0; }
      for (let i = 0; i < n; i++) for (let j = 0; j < VN; j++) { const k = i * VN + j, A = Math.max(0, i - 1) * VN + j, B = Math.min(n - 1, i + 1) * VN + j, C = i * VN + Math.max(0, j - 1), D = i * VN + Math.min(VN - 1, j + 1); a.set(P[B * 3] - P[A * 3], P[B * 3 + 1] - P[A * 3 + 1], P[B * 3 + 2] - P[A * 3 + 2]); b.set(P[D * 3] - P[C * 3], P[D * 3 + 1] - P[C * 3 + 1], 0); a.cross(b).normalize(); N[k * 3] = a.x; N[k * 3 + 1] = a.y; N[k * 3 + 2] = a.z; }
      return { P, Q, N }; });
    const A = (k, v, s) => g.setAttribute(k, new THREE.BufferAttribute(v, s)); A('position', S[1].P, 3); A('p0', S[0].P, 3); A('normal', S[1].N, 3); A('n0', S[0].N, 3); A('q1', S[1].Q, 2); A('q0', S[0].Q, 2);
    const I = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < VN - 1; j++) { const a = i * VN + j, b = a + VN; I.push(a, b, a + 1, a + 1, b, b + 1); } g.setIndex(I);
    this.uE = { ...this.U, m: { value: 1 }, H: { value: 3 }, zc: { value: 0 }, fl: { value: 0 }, eau: { value: new THREE.Color() }, tur: { value: new THREE.Color() }, den: { value: .0002 }, lace: { value: dentelle() }, o0: { value: new V3() }, o1: { value: new V3() }, b0: { value: new V3() }, b1: { value: new V3() }, amb: { value: new THREE.Color() }, ombre: { value: 1 }, sil: { value: Array.from({ length: 24 }, () => new THREE.Vector4(0, 0, 1e6, 0)) } };
    this.eau = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.uE, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 p0,n0;attribute vec2 q0,q1;uniform float m,H,zc,fl,t;uniform sampler2D grain;varying vec3 vW,vN;varying vec4 vQ;varying float vE;
      void main(){vec3 p=mix(p0,position,m)*H;vec3 n=normalize(mix(n0,normal,m));vec2 q=mix(q0,q1,m);vec3 w=vec3(p.x,p.y,p.z+zc);float s=q.x*H-fl,f=q.y;
        // houle courte au loin, bouillonnement dans la mousse
        float lo=smoothstep(1.6,4.,abs(p.x/H+.4));w.y+=lo*(.20*sin(w.z*.21+s*.33)+.13*sin(w.z*.47-s*.29+t)+.08*sin(w.z*.9+s*.7+t*1.3));
        float ec=smoothstep(.62,.95,f)*smoothstep(-5.,-1.2,-abs(p.x/H+.4));if(ec>0.){float r=s*.35-t*2.2;float a=textureLod(grain,vec2(r,w.z)*.052,0.).a+.6*textureLod(grain,vec2(r*1.1-t*.6,w.z)*.13,0.).a+.35*textureLod(grain,vec2(r,w.z+t*.4)*.31,0.).a;w+=n*ec*H*.17*(a-.72);}
        vE=ec;vW=w;vN=n;vQ=vec4(s,w.z,f,p.y/H);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: `varying vec3 vW,vN;varying vec4 vQ;varying float vE;uniform vec3 sunDir,sunC,haze,zen,eau,tur,o0,o1,b0,b1,amb,uFond;uniform float cloud,t,H,den,ombre,m,zc;uniform vec4 sil[24];uniform sampler2D grain,lace;
      ${CIELG}
      vec2 pente(vec2 p,float e){return texture2D(grain,p*e).rg-.5;}
      float capsule(vec3 p,vec3 a,vec3 b,float r){vec3 d=sunDir,u=b-a,w=p-a;float B=dot(d,u),C=dot(u,u),D=dot(d,w),E=dot(u,w),q=C-B*B,k=clamp((E-B*D)/max(q,.0001),0.,1.);float s=max(0.,dot(a+u*k-p,d));return smoothstep(r*.55-.02,r*1.25+s*.06,length(p+d*s-a-u*k));}
      void main(){vec3 V=cameraPosition-vW;float dist=length(V);V/=dist;vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;
        vec3 T=normalize(cross(vec3(0.,0.,1.),vN)),Z=vec3(0.,0.,1.);vec2 q=vQ.xy;float face=smoothstep(.04,.5,vQ.w),pr=exp(-dist*.020),mo=exp(-dist*.0035);
        // rides : étirées dans le sens où l'eau monte, plus calmes sur la face lisse
        vec2 r=pente(q*vec2(.55,1.)+t*.05,.021)*1.0*mix(.8,1.,mo)+pente(q*vec2(.50,1.)-t*vec2(.12,.07),.075)*.75*mo+(pente(q*vec2(.45,1.1)+t*.16,.24)*.55+pente(q*vec2(.6,1.)-t*.2,.83)*.32)*pr;r*=mix(1.,.62,face);
        // mousse : un voile troué, tiré par le courant
        vec2 lq=q*vec2(.62,1.)+(r*.5);float l1=texture2D(lace,lq*.115).r,l2=texture2D(lace,lq*.37+.3).r,gr=texture2D(grain,q*.018).a,g2=texture2D(grain,q*.9).a;float fo=vQ.z;
        float seuil=1.-fo*(.62+.76*gr),vo=mix(l1,l2,.36);float M=smoothstep(seuil-.10,seuil+.20,vo)*smoothstep(.03,.30,fo);M=max(M,smoothstep(.72,.95,fo+(vo-.5)*.5));
        float sg=0.,sb=0.;for(int i=0;i<23;i++){vec4 A=sil[i],B=sil[i+1];vec2 a=A.xy,b=B.xy,p2=vec2(q.x,q.y),d=b-a;if(abs(p2.y-a.y)>9.)continue;float k=clamp(dot(p2-a,d)/max(dot(d,d),1e-4),0.,1.),e=length(p2-a-d*k),w=mix(A.z,B.z,k),al=mix(A.w,B.w,k);sg=max(sg,al*smoothstep(w,w*.2,e+w*.5*(g2-.5)));sb=max(sb,al*smoothstep(w*2.6,w,e+w*(vo-.5)*2.));}
        M=max(M,max(sg,sb*smoothstep(.45,.8,vo)));M=clamp(M,0.,1.);
        vec3 Nw=normalize(N-T*r.x*1.5*sign(dot(N,vN))-Z*r.y*1.5);float nv=max(dot(Nw,V),.0),F=.02+.98*pow(1.-nv,5.);F*=mix(1.,.75,1.-mo);
        vec3 R=reflect(-V,Nw);vec3 ci=mix(mix(eau*1.6+tur*.12,cielD(vec3(R.x,.03,R.z)),.35),min(cielD(vec3(R.x,max(R.y,.0),R.z)),vec3(1.6)),smoothstep(-.28,.14,R.y));
        // lumière dans l'eau : la crête est mince, le soleil la traverse
        float ha=clamp(vQ.w,0.,1.1),so=max(sunDir.y,0.),tr=pow(max(dot(-V,normalize(sunDir+N*.35)),0.),3.),mi=smoothstep(.35,1.05,ha)*mix(1.,.40,smoothstep(.45,.9,vN.y));float L=dot(sunC,vec3(.33));
        float u0=(vW.z-zc)/H,ds=smoothstep(.15,.9,m)*smoothstep(-.8,1.8,u0)*step(u0,40.)*(1.-smoothstep(-.35,-1.05,vW.x/H-.0))*step(-1.6,vW.x/H)*step(vW.x/H,.35); // intérieur du tube
        vec3 fondC=mix(eau,tur,.18+.62*mi+.12*gr);fondC*=(amb*.55+sunC*(.35+.5*so));fondC+=tur*sunC*(tr*mi*2.1+.16*mi*max(dot(vN,sunDir)*.5+.5,0.));
        // récif vu à travers l'eau peu profonde, devant la vague
        float fl=smoothstep(.30,.0,ha)*pow(nv,1.5)*mo,rf=texture2D(grain,q*.011+r*.02).a*.6+texture2D(grain,q*.043+r*.05).a*.4;vec3 rec=mix(vec3(.05,.13,.12),vec3(.20,.44,.36),smoothstep(.42,.62,rf))*uFond*(amb*.5+sunC*(.2+.6*so));fondC=mix(fondC,rec,fl*.55);
        float om=min(capsule(vW,o0,o1,.24),capsule(vW,b0,b1,.22));om=mix(1.,om,ombre);
        vec3 c=mix(fondC*mix(.62,1.,om),ci,clamp(F,0.,1.));
        vec3 h=normalize(V+sunDir);float sp=pow(max(dot(Nw,h),0.),mix(140.,900.,pr))*mix(1.1,2.2,pr);c+=sunC*sp*om*(1.-ds*.8)*step(0.,dot(N,sunDir)+.35)*(1.-step(.95,cloud));
        // écume : épaisse, granuleuse, éclairée
        vec3 Nf=normalize(N-T*((l1-.5)*.7+r.x*2.4+vE*(g2-.5)*1.2)-Z*((l2-.5)*.7+r.y*2.4));float ep=mix(.80,1.,smoothstep(.3,.8,vo*.6+g2*.4));vec3 fc=(amb*.62+sunC*.85*clamp(dot(Nf,sunDir)*.72+.28,0.,1.)*mix(.55,1.,om))*ep*vec3(.93,.965,.97);fc=mix(fc,fc*.5+tur*L*.10,(1.-M)*.8);
        c=mix(c,fc,M*.96);c*=1.-.50*ds*(1.-.35*smoothstep(4.,1.,u0)*mi);
        // tube : clarté verte filtrée par la lèvre
        c+=tur*sunC*ds*mi*.16*(1.-M);
        float fg=1.-exp(-den*den*dist*dist*3.);vec3 hz=cielD(normalize(vec3(-V.x,.012,-V.z)));c=mix(c,mix(haze,hz,.35),clamp(fg,0.,1.));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); this.eau.frustumCulled = false; this.scene.add(this.eau);
  }
  makeIle() { // relief volcanique lointain, couvert de jungle
    const na = 260, nr = 26, P = [], C = [], I = [], c = new THREE.Color(), ar = (x, y) => 1 - Math.abs(2 * noise(x, y)), hau = (a, r) => { const m = smooth(-3.0, -2.2, a) * smooth(.42, -.35, a), q = (r - 1500) / 3600, x = Math.sin(a) * r / 520, z = Math.cos(a) * r / 520; return m * smooth(0, .75, q) * smooth(1.05, .8, q) * (90 + 620 * ar(x * .8 + 4, z * .8) ** 2 * smooth(.05, .8, q) + 210 * ar(x * 2.3, z * 2.3 + 9) + 60 * ar(x * 6, z * 6)); };
    for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const a = -3.15 + 3.7 * i / na, r = 1500 + 3700 * j / nr, y = hau(a, r); P.push(Math.sin(a) * r, y - 6, -Math.cos(a) * r); const s = Math.abs(hau(a + .012, r) - hau(a - .012, r)) / (.024 * r) + Math.abs(hau(a, r + 60) - hau(a, r - 60)) / 120, n = noise(a * 60, r / 90); c.setRGB(.030, .085, .030).lerp(new THREE.Color(.075, .135, .040), clamp(.5 + n, 0, 1)).lerp(new THREE.Color(.10, .085, .065), smooth(1.1, 1.9, s + n * .5)); C.push(c.r, c.g, c.b); }
    for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + na + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    m.onBeforeCompile = sh => { sh.uniforms.grain = GRAIN; sh.vertexShader = 'varying vec3 vL;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;'); sh.fragmentShader = 'varying vec3 vL;uniform sampler2D grain;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat k=texture2D(grain,vL.xz*.0021+vL.y*.0013).a*.6+texture2D(grain,vL.xz*.009+vL.y*.006).a*.4;diffuseColor.rgb*=.45+1.1*k;'); };
    this.ile = new THREE.Mesh(g, m); this.ile.frustumCulled = false; this.scene.add(this.ile);
  }
  makePlage() { // plage et cocoteraie, qui défilent sur la gauche
    const L = this.LP = 900, g = new THREE.PlaneGeometry(1, L * 3, 10, 90); g.rotateX(-Math.PI / 2); const p = g.attributes.position, C = []; for (let i = 0; i < p.count; i++) { const q = p.getX(i) + .5, z = p.getZ(i), b = 10 * Math.sin(z / L * 6.2832 * 2) + 5 * Math.sin(z / L * 6.2832 * 5); p.setX(i, -330 - 130 * (1 - q) + b); p.setY(i, 5.5 * smooth(1, .1, q) - .9 * smooth(.75, 1, q)); const v = smooth(.62, .5, q); C.push(lerp(.72, .05, v), lerp(.62, .11, v), lerp(.44, .035, v)); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
    this.plage = new THREE.Group(); this.scene.add(this.plage); this.plage.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })));
    const P = [], N = [], K = [], I = [], tri = (a, b, c, k) => { const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); if (n.y < 0) n.negate(); n.y += .5; n.normalize(); for (const q of [a, b, c]) { I.push(P.length / 3); P.push(q.x, q.y, q.z); N.push(n.x, n.y, n.z); K.push(...k); } }, tr = t => new V3(1.6 * t * t, 9 * t, 0);
    for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283, b = (k + 1) / 6 * 6.283, q = (t, a) => tr(t).add(new V3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(.24 - .1 * t)), t = i / 6, u = (i + 1) / 6; tri(q(t, a), q(u, a), q(t, b), [.20, .15, .10]); tri(q(t, b), q(u, a), q(u, b), [.20, .15, .10]); }
    const r = rng(4); for (let f = 0; f < 17; f++) { const a = f / 17 * 6.283 + r() * .3, e = -.1 + r() * .9, l = 3.3 + r() * .9, d = new V3(Math.cos(a), 0, Math.sin(a)), s = new V3(-d.z, 0, d.x), q = t => tr(1).addScaledVector(d, l * t * (1 - .15 * t)).add(new V3(0, e * l * t * .9 - (1.0 + e * .5) * l * t * t * .85, 0)); for (let k = 0; k < 7; k++) { const t = k / 7, u = (k + 1) / 7, w = t => .62 * Math.sin(Math.PI * Math.min(1, t * .9 + .1)) ** .7, cl = [.055 + .03 * r(), .15 + .06 * r(), .035]; for (const c of [-1, 1]) { const D = new V3(0, -.35, 0); tri(q(t), q(u), q(t + .10).addScaledVector(s, c * w(t)).addScaledVector(D, w(t)), cl); } } }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); pg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); pg.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); pg.setIndex(I);
    const n = 170, m = new THREE.InstancedMesh(pg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), n * 3), M = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(); for (let i = 0; i < n; i++) { const z = (i + r()) / n * L, x = -392 - r() ** 1.6 * 55 + 10 * Math.sin(z / L * 6.2832 * 2), s = .8 + r() * .7; q.setFromEuler(E.set((r() - .5) * .2, r() * 6.3, 0)); for (let k = 0; k < 3; k++) { M.compose(new V3(x, 3.6, z - L * 1.5 + k * L), q, new V3(s, s, s)); m.setMatrixAt(i * 3 + k, M); } } m.frustumCulled = false; this.plage.add(m);
  }
  lieu() { // change le décor autour de la vague
    const k = SP.relief; if (!this.rives[k]) { const l = lointain(k), c = cote(k, this.LP); this.scene.add(l, c); this.rives[k] = [l, c]; }
    this.rives.forEach((R, i) => R && R.forEach(o => o.visible = i === k)); [this.ile, this.plage] = this.rives[k]; this.U.uSil.value.set(...SP.sil); this.U.uFond.value.set(...SP.fond);
  }
  ambiance(nom) {
    const A = this.A = { ...AMBIANCES_MER[nom], ...(SP.amb && SP.amb[nom]) }, U = this.U; U.sunDir.value.set(...A.sun).normalize(); U.sunC.value.set(A.sunC).multiplyScalar(nom === 'neige' ? .45 : 1); U.haze.value.set(A.haze); U.zen.value.set(A.zen); U.cloud.value = A.cloud; this.uE.eau.value.setRGB(...A.eau); this.uE.tur.value.setRGB(...A.tur); this.uE.den.value = A.fog * 1.6; this.uE.amb.value.set(A.sky).multiplyScalar({ neige: .75, beau: .62, couchant: 1.05 }[nom]); this.uE.ombre.value = nom === 'neige' ? .3 : 1;
    this.sun.color.set(A.sunC); this.sun.intensity = A.sunI; this.hemi.color.set(A.sky); this.hemi.groundColor.set(A.gnd); this.hemi.intensity = A.hemi; this.scene.fog.color.set(A.haze); this.scene.fog.density = A.fog; this.exp = A.exp;
    const pm = new THREE.PMREMGenerator(this.r), sc = new THREE.Scene(), sky = this.sky.clone(); sky.scale.setScalar(.01); sky.position.set(0, 0, 0); sc.add(sky); const f = new THREE.Mesh(new THREE.CircleGeometry(40, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(...A.tur).multiplyScalar(.7) })); f.rotation.x = -Math.PI / 2; f.position.y = -3; sc.add(f); this.env?.dispose(); this.env = pm.fromScene(sc, .02, .1, 200); pm.dispose();
  }
  update(dt, t, cam, p) {
    this.t = t; const U = this.uE; U.t.value = t; U.fl.value += this.c * dt; U.m.value = this.m; U.H.value = this.H; U.zc.value = this.zc; this.eau.position.set(0, 0, 0); this.sky.position.copy(cam.position); this.ile.position.set(cam.position.x, 0, cam.position.z); this.plage.position.z = Math.round(cam.position.z / this.LP) * this.LP;
    this.sun.target.position.copy(p); this.sun.target.position.y += .9; this.sun.position.copy(this.U.sunDir.value).multiplyScalar(30).add(this.sun.target.position);
  }
}
const V3a = new V3();
function dentelle() { // écume : cellules claires cernées de blanc, à deux échelles, répétables
  const n = 256, D = new Uint8Array(n * n * 4), r = rng(21), G = [16, 36].map(m => ({ m, p: Float32Array.from({ length: m * m * 2 }, () => r()) }));
  const W = ({ m, p }, x, y) => { const X = Math.floor(x * m), Y = Math.floor(y * m); let a = 9, b = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = ((Y + j + m) % m * m + (X + i + m) % m) * 2, d = Math.hypot(X + i + p[k] - x * m, Y + j + p[k + 1] - y * m); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, a = 1 - smooth(0, .42, W(G[0], u, v)), b = 1 - smooth(0, .45, W(G[1], u, v)), i = (y * n + x) * 4; D[i] = 255 * clamp(a * .66 + b * .42, 0, 1); D[i + 1] = D[i + 2] = D[i]; D[i + 3] = 255; }
  const t = new THREE.DataTexture(D, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
