/* Le snowboardeur. Repère local : l'avant de la planche vers -z, le buste regarde +x.
   Le corps est une seule surface (champ de distance polygonisé) déformée par des os. */
const J0 = { // articulations au repos
  pel: [0, .93, 0], che: [0, 1.40, 0], nek: [0, 1.52, 0],
  shL: [0, 1.385, -.18], elL: [0, 1.16, -.405], wrL: [0, .955, -.61], haL: [0, .87, -.69],
  shR: [0, 1.385, .18], elR: [0, 1.16, .405], wrR: [0, .955, .61], haR: [0, .87, .69],
  hiL: [0, .90, -.095], knL: [.02, .49, -.135], anL: [0, .09, -.165],
  hiR: [0, .90, .095], knR: [.02, .49, .135], anR: [0, .09, .165]
};
const BONES = [['pel', 'che'], ['che', 'nek'], ['shL', 'elL'], ['elL', 'wrL'], ['wrL', 'haL'], ['shR', 'elR'], ['elR', 'wrR'], ['wrR', 'haR'], ['hiL', 'knL'], ['knL', 'anL'], ['hiR', 'knR'], ['knR', 'anR'], ['anL', 'ftL'], ['anR', 'ftR'], ['bas', 'pel']];
J0.bas = [0, .80, 0]; J0.ftL = [0, 0, -.165]; J0.ftR = [0, 0, .165];

const RETOURNE = new THREE.Matrix4().makeRotationX(Math.PI); // os de la cheville : y vers le bas
function boneMatrix(a, b, ref, out) {
  const Y = boneMatrix.y.subVectors(b, a).normalize(), X = boneMatrix.x.copy(ref).addScaledVector(Y, -ref.dot(Y)).normalize(), Z = boneMatrix.z.crossVectors(X, Y);
  return out.makeBasis(X, Y, Z).setPosition(a);
}
boneMatrix.x = new V3(); boneMatrix.y = new V3(); boneMatrix.z = new V3();

const TENUES = [ // veste, empiècement, pantalon, cou, casque, écran du masque
  { jacket: [.86, .30, .055], jacket2: [.93, .90, .84], pants: [.075, .095, .13], buff: [.05, .12, .2], cas: 0xeef1f3, ver: 0xd8702c, peau: [.76,.49,.36], cheveu: [.10,.05,.025], barbe: 0.3, long: 0, haut: 0, gant: [.055,.060,.070], botte: [.62,.63,.64] },
  { jacket: [.55, .03, .05], jacket2: [.08, .08, .1], pants: [.55, .53, .48], buff: [.1, .1, .1], cas: 0x16181c, ver: 0x4aa3c7, peau: [.42,.22,.13], cheveu: [.012,.010,.010], barbe: 0.55, long: 0, haut: 1, gant: [.05,.05,.055], botte: [.30,.02,.03] },
  { jacket: [.03, .20, .52], jacket2: [.80, .84, .88], pants: [.04, .045, .06], buff: [.6, .05, .06], cas: 0xc4212a, ver: 0xc9a13a, peau: [.70,.44,.33], cheveu: [.42,.25,.09], barbe: 0.0, long: 1, haut: 0, gant: [.30,.31,.33], botte: [.05,.10,.22] },
  { jacket: [.04, .30, .20], jacket2: [.75, .62, .10], pants: [.16, .11, .07], buff: [.7, .6, .3], cas: 0xe6b422, ver: 0x7a4bb0, peau: [.20,.095,.05], cheveu: [.010,.008,.008], barbe: 0.35, long: 0, haut: 0, gant: [.20,.12,.05], botte: [.05,.05,.055] },
  { jacket: [.66, .10, .33], jacket2: [.18, .05, .20], pants: [.70, .72, .75], buff: [.2, .05, .2], cas: 0xf2f2f2, ver: 0x35b28f, peau: [.68,.42,.32], cheveu: [.20,.06,.02], barbe: 0.0, long: 1, haut: 1, gant: [.05,.03,.06], botte: [.62,.62,.64] },
  { jacket: [.70, .72, .74], jacket2: [.04, .045, .055], pants: [.60, .13, .03], buff: [.03, .03, .03], cas: 0x2c5fa8, ver: 0xd04a35, peau: [.60,.35,.24], cheveu: [.16,.10,.05], barbe: 0.45, long: 0, haut: 0, gant: [.04,.045,.05], botte: [.50,.12,.03] }
];
const CORPS = {}; // une seule sculpture par finesse, les couleurs sont posées par le tissu
function bodyGeometry(h) {
  // [a, b, rayon a, rayon b, os]
  const j = k => J0[k], C = [
    [[.0, 1.30, -.085], [.0, 1.30, .085], .135, .135, 0], [[.015, 1.08, -.06], [.015, 1.08, .06], .135, .135, 0], [[0, .87, -.075], [0, .87, .075], .150, .150, 14], [[0, .97, -.065], [0, .97, .065], .140, .140, 14],
    [[0, 1.42, -.05], [0, 1.42, .05], .085, .085, 1], [[0, 1.42, 0], [.01, 1.53, 0], .08, .068, 1], [[-.105, 1.445, -.065], [-.105, 1.445, .065], .056, .056, 1, .02], [[-.10, 1.45, -.07], [.035, 1.462, -.082], .040, .024, 1, .02], [[-.10, 1.45, .07], [.035, 1.462, .082], .040, .024, 1, .02], [[0, 1.46, 0], [.004, 1.56, 0], .086, .080, 1, .02], // capuche repliée, col
    [j('shL'), j('elL'), .083, .070, 2], [j('elL'), j('wrL'), .071, .056, 3],
    [j('shR'), j('elR'), .083, .070, 5], [j('elR'), j('wrR'), .071, .056, 6],
    [j('hiL'), j('knL'), .108, .086, 8], [j('knL'), [0, .20, -.160], .084, .097, 9], [j('hiR'), j('knR'), .108, .086, 10], [j('knR'), [0, .20, .160], .084, .097, 11]
  ].map(([a, b, ra, rb, o, k = .035]) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; return { a, d, l: d[0] ** 2 + d[1] ** 2 + d[2] ** 2, ra, rb, o, k }; });
  const cap = (c, x, y, z) => { const X = x - c.a[0], Y = y - c.a[1], Z = z - c.a[2], t = clamp((X * c.d[0] + Y * c.d[1] + Z * c.d[2]) / c.l, 0, 1); return Math.hypot(X - c.d[0] * t, Y - c.d[1] * t, Z - c.d[2] * t) - lerp(c.ra, c.rb, t); };
  const sac = (x, y, z) => { let d = boite(x + .172 - .10 * (y - 1.22), y - 1.225, z, .058, .165, .108 - .05 * Math.max(0, y - 1.22), .048); d = smin(d, boite(x + .228, y - 1.165, z, .026, .082, .078, .024), .014); return d + .0016 * noise(y * 40, z * 40 + x * 30) + .003 * Math.exp(-(((Math.abs(z) - .070) / .006) ** 2)); };
  const sdf = (x, y, z) => {
    let d = 1; for (const c of C) { const e = cap(c, x, y, z), k = c.k, h = clamp(.5 + .5 * (d - e) / k, 0, 1); d = lerp(d, e, h) - k * h * (1 - h); }
    const az = Math.abs(z);
    if (d < .07) { // plis du tissu : diagonaux, plus marqués aux articulations
      const arm = smooth(.2, .3, az), kn = (1 - arm) * (Math.exp(-((y - .46) ** 2) * 70) + 1.3 * Math.exp(-((y - .19) ** 2) * 190) + .6 * Math.exp(-((y - .84) ** 2) * 80)) + arm * (Math.exp(-((az - .4) ** 2) * 90) + .8 * Math.exp(-((az - .57) ** 2) * 240));
      const s = y * 17 + az * 10 * (1 - arm) - x * 9 + 2.4 * noise(y * 5, z * 6 + x * 5), cr = 1 - Math.abs(2 * noise(s, x * 5 + z * 4) - 1);
      d += (.004 + .011 * kn) * (.62 - cr * cr) + .0025 * noise(y * 34, z * 25 + x * 21);
      if (az < .26) d -= .013 * smooth(.768, .776, y) - .004 * Math.exp(-((y - .79) ** 2) * 9000); // la veste recouvre le pantalon, ourlet épais
      if (az < .12 && x > -.09) d = Math.max(d, y - 1.548 + .30 * Math.max(0, x)); // col ouvert
    }
    d = Math.max(d, .118 - y - .06 * Math.max(0, -x)); // bas de pantalon coupé net
    return smin(d, sac(x, y, z), .010);
  };
  const DS = [], SI = [], SW = [], m = maille(sdf, [-.33, .06, -.72], [.24, 1.63, .72], h, (x, y, z) => {
    const D = new Array(15).fill(1); for (const p of C) D[p.o] = Math.min(D[p.o], cap(p, x, y, z)); const q = sac(x, y, z), autre = Math.min(...D) - .013; DS.push(q - autre); D[0] = Math.min(D[0], q); const mn = Math.min(...D);
    const mou = Math.abs(z) < .2 && y > .78 && y < 1.4 ? .036 : .017, W = D.map((d, b) => [Math.exp(-(d - mn) / mou), b]).sort((a, b) => b[0] - a[0]).slice(0, 4), sum = W.reduce((s, w) => s + w[0], 0);
    if (q < autre + .01) { SW.push(1, 0, 0, 0); SI.push(0, 0, 0, 0); } else for (const w of W) { SW.push(w[0] / sum); SI.push(w[1]); }
  });
  const g = m.g; g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); g.setAttribute('info', new THREE.Float32BufferAttribute(DS.flatMap((d, i) => [d, m.AO[i]]), 2)); return g;
}

function boardGeometry(top, L = 1.56, kw = 1) { // planche avec lignes de cotes, spatules relevées
  const n = 60, m = 8, P = [], T = [], I = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n * 2 - 1, z = t * L / 2, a = Math.abs(t), tip = a > .8 ? Math.sqrt(Math.max(0, 1 - ((a - .8) / .2) ** 2)) : 1, w = (.122 + .022 * (a / .8) ** 2 * (a < .8 ? 1 : (1 / (a / .8) ** 2))) * Math.max(tip, .02) * kw, y = .11 * Math.max(0, (a - .74) / .26) ** 2 + (top ? .011 : 0);
    for (let k = 0; k <= m; k++) { const u = k / m * 2 - 1; P.push(u * w, y, z); T.push((u * w / kw / .145 + 1) / 2, i / n); }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i * (m + 1) + k, b = a + m + 1; top ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, a + 1, b, a + 1, b + 1, b); }
  if (!top) { const s = P.length / 3; for (let i = 0; i <= n; i++) for (const k of [0, m]) { const q = (i * (m + 1) + k) * 3; for (const h of [0, .011]) { P.push(P[q], P[q + 1] + h, P[q + 2]); T.push(.02, .02); } } for (let i = 0; i < n; i++) for (const k of [0, 2]) { const a = s + i * 4 + k, b = a + 4; I.push(a, b, a + 1, a + 1, b, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}

class Rider {
  constructor(scene, { ski = false, surf = false, tenue = TENUES[0], h = .0135 } = {}) {
    this.ski = ski; this.g = new THREE.Group(); scene.add(this.g); this.mats = [];
    // le buste regarde +x ; à skis on le tourne vers l'avant de la glisse
    const I = this.in = new THREE.Group(); if (ski) I.rotation.y = Math.PI / 2; this.g.add(I);
    const mat = (o) => { const m = new THREE.MeshStandardMaterial(o); this.mats.push(m); return m; };
    const add = (p, geo, m) => { const q = new THREE.Mesh(geo, m); q.castShadow = q.receiveShadow = true; p.add(q); return q; };
    // corps
    this.bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
    const v = k => new V3(...J0[k]), X = new V3(1, 0, 0), inv = BONES.map(([a, b]) => boneMatrix(v(a), v(b), X, new THREE.Matrix4()).invert());
    this.neige = { value: 0 }; this.pli = { value: new THREE.Vector4() }; this.hanche = { value: 0 };
    if (surf) equipeSurf(this, I, add, mat, inv); else {
    const fin = h < .016, cloth = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: .78, envMapIntensity: .55, sheen: .45, sheenRoughness: .5, sheenColor: 0x8fa3b8 }); cloth.shadowSide = THREE.BackSide; this.mats.push(cloth);
    cloth.onBeforeCompile = sh => {
      const cu = v => ({ value: new THREE.Color(...v) }); Object.assign(sh.uniforms, { grain: GRAIN, uN: this.neige, uPli: this.pli, uHan: this.hanche, cJ: cu(tenue.jacket), cK: cu(tenue.jacket2), cP: cu(tenue.pants) });
      sh.vertexShader = 'attribute vec2 info;varying vec2 vI;varying vec3 vB;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=position;vI=info;');
      sh.fragmentShader = `varying vec2 vI;uniform vec3 cJ,cK,cP;uniform vec4 uPli;uniform float uHan;varying vec3 vB;uniform sampler2D grain;uniform float uN;float gCr;
        float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
        float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
        // froissé : les plis se creusent là où l'articulation se ferme
        float froisse(vec3 p,float sac){float az=abs(p.z),br=smoothstep(.20,.26,az)*step(.8,p.y),s=dot(vec2(p.y-1.385,az-.18),vec2(-.70,.71)),t=dot(vec2(p.y-1.385,az-.18),vec2(.71,.70));
          float L=mix(p.y,1.36-s,br),g=step(0.,p.z),ge=mix(uPli.x,uPli.y,g),co=mix(uPli.z,uPli.w,g);
          vec3 q=vec3(p.x*6.,L*14.+p.x*5.*sin(L*7.),mix(p.z,t,br)*7.)+1.5*(n3(p*9.)-.5);
          float a=1.-abs(2.*n3(q)-1.),b=1.-abs(2.*n3(q*vec3(1.8,2.2,1.8)+7.)-1.),c=1.-abs(2.*n3(vec3(p.x*9.,L*34.,p.z*9.)+3.)-1.);a*=a;b*=b;c*=c;
          float jb=1.-br,gn=exp(-(p.y-.47)*(p.y-.47)*60.)*jb*mix(1.,.25+.4*(1.-ge),smoothstep(-.02,.06,p.x)),ta=exp(-(p.y-.84)*(p.y-.84)*45.)*jb,ch=exp(-(p.y-.18)*(p.y-.18)*170.)*jb,cd=exp(-(s-.318)*(s-.318)*90.)*br*mix(1.,.4,smoothstep(.0,.05,-t)),po=exp(-(s-.57)*(s-.57)*300.)*br;
          float am=.34+1.5*gn*(.25+ge)+.9*ta*(.3+uHan)+1.0*ch+1.4*cd*(.3+co)+.8*po;gCr=(1.-a)*am;
          return mix((a*.0105+b*.0045)*am+c*.005*(gn*ge+cd*co+ch*.6),b*.0022,sac);}
      ` + sh.fragmentShader.replace('#include <color_fragment>', `
        float sac=step(vI.x,0.),dv=length(vViewPosition);vec3 pB=vB;float hF=froisse(pB,sac);
        #define TR(d,l) (1.-smoothstep(l-.0012,l+.0012,abs(d)))
        #define CX(a,b,d) smoothstep(-.0012,.0012,min(min((d)-(a),(b)-(d)),1.))
        float az=abs(vB.z),av=step(0.,vB.x),to=step(az,.20),br=smoothstep(.20,.23,az),fin=exp(-dv*.22),hS=0.,ru=1.;
        // ---- veste ----
        vec3 cv=mix(cJ,cK,smoothstep(1.283,1.2855,vB.y)),so=vec3(.03,.032,.036);
        float cou=TR(vB.y-1.284,.0024)+TR(vB.y-.803,.0016)+TR(az-.262+(vB.y-1.3)*.35,.0022)*step(1.05,vB.y)+TR(vB.x+.012,.0018)*step(vB.y,1.28)*step(.8,vB.y)*(1.-br)+TR(vB.y-1.488,.0018)*to;hS-=.0016*min(cou,1.);cv*=1.-.42*min(cou,1.);
        float sZ=vB.y>1.05?1.:1.,zi=TR(vB.z,.0045)*av*to,ra=TR(vB.z,.0165)*av*to;hS+=.0022*ra;cv*=1.-.10*TR(abs(vB.z)-.0165,.0016)*av*to;
        float pd=vB.y-(.93+(az-.1)*.75),po=TR(pd,.0035)*CX(.062,.145,az)*av,pr=TR(pd,.012)*CX(.056,.151,az)*av;hS+=.0018*pr;
        float zp=TR(vB.z+.066,.003)*CX(1.215,1.275,vB.y)*av;
        cv=mix(cv,so*(.7+.9*step(.5,fract(vB.y*190.))),max(zi,max(po,zp)));cv=mix(cv,vec3(.70),TR(vB.y-1.452,.010)*TR(vB.z-.004,.0042)*av);cv=mix(cv,cK,TR(vB.y-.985,.009)*TR(az-.147,.004)*av);
        cv=mix(cv,vec3(.88),CX(.052,.092,vB.z)*TR(vB.y-1.245-.010*abs(sin((vB.z-.05)*150.)),.0032)*av); // petit logo : une crête
        float sm=dot(vec2(vB.y-1.385,az-.18),vec2(-.70,.71));cv=mix(cv,cJ*.55,CX(.555,.60,sm)*br);hS+=.002*CX(.555,.60,sm)*br;
        // ---- pantalon ----
        vec3 pa=cP;float ext=smoothstep(.150,.165,az),jb=1.-step(.775,vB.y);
        float pc=CX(.585,.725,vB.y)*CX(-.055,.055,vB.x)*ext,pt=pc*(1.-CX(.592,.718,vB.y)*CX(-.049,.049,vB.x)),ra2=CX(.690,.728,vB.y)*CX(-.058,.058,vB.x)*ext;hS+=jb*(.003*pc+.003*ra2-.002*pt);pa*=1.-.35*pt;
        float gx=smoothstep(.40,.42,vB.y)*smoothstep(.575,.555,vB.y)*smoothstep(.0,.012,vB.x);pa*=1.-.22*gx;float cp=TR(vB.y-.41,.0018)*step(0.,vB.x)+TR(vB.y-.565,.0018)*step(0.,vB.x)+TR(vB.x-.004,.0018)*step(az,.12)+TR(vB.x+.062,.0018)*ext;pa*=1.-.38*min(cp,1.);hS-=.0014*min(cp,1.)*jb;
        pa=mix(pa,so,smoothstep(.235,.230,vB.y)*smoothstep(.150,.140,az));pa*=1.-.4*TR(vB.y-.150,.002);pa=mix(pa,cJ,TR(vB.y-.600,.006)*TR(vB.x-.03,.010)*ext);
        vec3 te=mix(pa,cv,step(.775,vB.y));
        // ---- bretelles et sac ----
        float bz=az-.108-(1.35-vB.y)*.05,bt=TR(bz,.021)*to*max(av*step(1.00,vB.y),step(1.40,vB.y))*step(vB.y,1.50),bi=TR(bz,.0155)*bt,bp=TR(vB.y-1.215,.0085)*av*step(az,.115);hS+=.0055*bt+.003*bp*(1.-bt);
        te=mix(te,mix(vec3(.022),vec3(.050,.054,.062)*(.8+.4*step(.5,fract(vB.y*90.+vB.z*90.))),bi),bt);te=mix(te,vec3(.03),bp);te=mix(te,vec3(.015),TR(vB.y-1.215,.013)*TR(vB.z,.018)*av);
        vec3 sc=vec3(.046,.052,.062);float sa=TR(az-.052,.008)*step(vB.x,-.10),zs=TR(vB.y-1.315+.6*az*az*8.,.003)+TR(vB.y-1.205+az*az*5.,.003)*step(az,.07);sc=mix(sc,vec3(.018),sa);hS+=.003*sa*sac;sc=mix(sc,cJ*.9,min(zs,1.));sc=mix(sc,cK,TR(vB.y-1.13-.012*abs(sin(vB.z*110.)),.0038)*step(az,.030)*step(vB.x,-.2));
        te=mix(te,sc,sac);
        // trame du tissu, visible de près seulement
        float tr=(.5+.5*sin(vB.y*2100.))*(.5+.5*sin((vB.x+vB.z)*2100.)),ri=max(TR(fract(vB.y*110.)-.5,.06),TR(fract((vB.x+vB.z)*110.)-.5,.06));float vw=clamp(1.-dv*.32,0.,1.);te*=1.-vw*(.08*tr+.03*ri);
        vec2 fa=vec2(vB.x+vB.z,vB.y);te*=.90+.20*texture2D(grain,fa*1.9).a;te*=1.-.30*clamp(gCr,0.,1.3)*(1.-sac*.7);
        diffuseColor.rgb=te*vI.y;
        // neige collée : bas de pantalon, et partout après une chute
        float ne=n3(vB*34.)*.45+n3(vB*90.)*.33+texture2D(grain,fa*6.).a*.22,qt=clamp(.50*smoothstep(.50,.10,vB.y)+uN,0.,.95),gP=smoothstep(1.-qt*.74,1.16-qt*.74,ne+.10+.12*(1.-gCr));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.90,.96),gP*.95);hS+=.004*gP;hF+=hS;`)
       .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.62,sac),.95,gP);')
       .replace('#include <normal_fragment_maps>', `
        vec3 sX=dFdx(-vViewPosition),sY=dFdy(-vViewPosition),r1=cross(sY,normal),r2=cross(normal,sX);float dt=dot(sX,r1)*faceDirection;vec2 dH=clamp(vec2(dFdx(hF),dFdy(hF)),-.005,.005);
        normal=normalize(abs(dt)*normal-sign(dt)*(dH.x*r1+dH.y*r2));`);
    };
    this.body = new THREE.SkinnedMesh(CORPS[h] ||= bodyGeometry(h), cloth); this.body.bindMode = 'detached'; this.body.bind(new THREE.Skeleton(this.bones, inv), new THREE.Matrix4()); this.body.castShadow = this.body.receiveShadow = true; this.body.frustumCulled = false; I.add(this.body);
    // tête
    const H = this.head = new THREE.Group(), M = matieres(tenue), dur = matPiece(this.neige, 0), mou = matPiece(this.neige, .75), pc = fin ? .0062 : .0098; H.matrixAutoUpdate = false; I.add(H); this.mats.push(dur, mou);
    for (const n of ['visage', 'cou' + tenue.haut, 'chev' + tenue.long, 'casque', 'cadre']) add(H, piece(n, n === 'casque' && fin ? .0048 : pc, M), dur).castShadow = n === 'casque' || n === 'chev1';
    const vitre = matEcran(tenue.ver); this.mats.push(vitre); this.lens = add(H, sculpte('ecran', pc).g, vitre); this.lens.castShadow = false;
    // mains et pieds : rigides, posés sur leur os
    const os = (o, n, i) => { const k = new THREE.Group(); k.matrixAutoUpdate = false; o.add(k); add(k, piece(n, pc, M), i ? mou : dur); return k; };
    this.mains = ['L', 'R'].map(q => os(I, 'gant' + q + (ski ? 1 : 0), 0)); this.bottes = [0, 1].map(() => os(I, ski ? 'ski' : 'snow', 1));
    // planche et fixations
    const B = this.board = new THREE.Group(); this.g.add(B);
    const teinte = ['#' + new THREE.Color(...tenue.jacket).getHexString(), '#' + new THREE.Color(...tenue.jacket2).getHexString()], art = canvasTex(256, 1024, (c, W, Hh) => { const g = c.createLinearGradient(0, 0, 0, Hh); g.addColorStop(0, '#0d2238'); g.addColorStop(.55, '#14566f'); g.addColorStop(1, teinte[1]); c.fillStyle = g; c.fillRect(0, 0, W, Hh); const r = rng(8); for (let l = 0; l < 6; l++) { c.fillStyle = ['#1d6f86', '#2f8f9c', '#7fc4c0', '#e8efe6', teinte[0], '#0d2238'][l]; c.beginPath(); c.moveTo(0, Hh); let y = 330 + l * 105; for (let x = 0; x <= W; x += 16) { y += (r() - .5) * 60; c.lineTo(x, y); } c.lineTo(W, Hh); c.fill(); } });
    if (ski) { // deux skis, leurs fixations et les bâtons
      const top = boardGeometry(true, 1.72, .40), bas = boardGeometry(false, 1.72, .40), mt = mat({ map: art, roughness: .25, envMapIntensity: .8 }), mb = mat({ color: 0x15181c, roughness: .35, side: THREE.DoubleSide }), mf = mat({ color: 0x23272c, roughness: .5 }), al = mat({ color: 0xb9c0c6, metalness: .7, roughness: .35 }), po = mat({ color: 0x14171b, roughness: .8 });
      this.skis = [-1, 1].map(s => { const k = new THREE.Group(); B.add(k); add(k, top, mt).position.z = -.08; add(k, bas, mb).position.z = -.08; add(k, new THREE.BoxGeometry(.062, .016, .46), mf).position.set(0, .020, -.03);
        for (const [w, hh, l, y, z, m] of [[.066, .034, .07, .040, -.215, mf], [.050, .020, .045, .064, -.205, al], [.058, .030, .10, .040, .155, mf], [.050, .044, .05, .068, .140, mf], [.030, .012, .085, .088, .175, al]]) { const e = add(k, new THREE.BoxGeometry(w, hh, l), m); e.position.set(0, y, z); if (hh === .012) e.rotation.x = -.30; }
        for (const q of [-1, 1]) { const e = add(k, new THREE.BoxGeometry(.012, .026, .05), al); e.position.set(q * .034, .062, -.185); e.rotation.y = q * .5; } return k; });
      this.batons = [0, 1].map(() => { const k = new THREE.Group(); k.matrixAutoUpdate = false; I.add(k); const t = new THREE.CylinderGeometry(.008, .005, 1.12, 8); t.translate(0, .48, 0); add(k, t, al); const p = new THREE.CylinderGeometry(.017, .015, .13, 10); p.translate(0, -.01, 0); add(k, p, po); const r = new THREE.CylinderGeometry(.04, .025, .012, 14); r.translate(0, .97, 0); add(k, r, po); const to = new THREE.SphereGeometry(.018, 12, 8); to.translate(0, -.078, 0); add(k, to, po); const dr = new THREE.TorusGeometry(.045, .0035, 5, 18); dr.scale(.55, 1, 3); dr.translate(.02, -.035, 0); add(k, dr, po); return k; });
    } else {
    add(B, boardGeometry(true), mat({ map: art, roughness: .22, envMapIntensity: .8 })); add(B, boardGeometry(false), mat({ color: 0x15181c, roughness: .35, side: THREE.DoubleSide }));
    const blk = mat({ color: 0x181b1f, roughness: .55 });
    for (const s of [-1, 1]) {
      const f = new THREE.Group(); f.position.set(0, .012, s * .255); f.rotation.y = s < 0 ? .26 : -.10; B.add(f);
      const pl = add(f, new THREE.BoxGeometry(.25, .022, .12), blk); pl.position.y = .012;
      const hb = add(f, new THREE.CylinderGeometry(.085, .068, .25, 20, 1, true, Math.PI, Math.PI), blk); hb.material = mat({ color: 0x23272c, roughness: .5, side: THREE.DoubleSide }); hb.position.set(-.035, .15, 0); hb.rotation.z = -.16;
add(f, piece('sangles', pc, M), dur).position.y = .113;
    }
    }
    }
    this.surf = surf; this.p = {}; for (const k in J0) this.p[k] = new V3(); this.s = { c: .3, tw: .6, dir: 1, air: 0, grab: 0, tuck: 0, br: 0, heel: 0, toe: 0, flail: 0, ln: 0 };
    this.pose(.016, {}, 0);
  }
  setEnv(e) { for (const m of this.mats) m.envMap = e, m.needsUpdate = true; }
  limb(a, t, l1, l2, pole, mid, end) { // cinématique inverse à deux segments
    const d = new V3().subVectors(t, a), L = clamp(d.length(), .08, l1 + l2 - .004); d.normalize(); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const p = new V3().copy(pole).addScaledVector(d, -pole.dot(d)).normalize(); mid.copy(a).addScaledVector(d, x).addScaledVector(p, h); end.copy(a).addScaledVector(d, L);
  }
  /* Posture. Tout ce qui bouge passe par des ressorts : le corps a une masse, il retarde et dépasse.
     o : crouch, lean (vers l'orteil / la droite > 0), dir (±1), air, grab, tuck, brake, steer, w (rotation), ay, ax, v,
         pousse (départ), att { t, type }, tgt (cible en repère local), stun */
  pose(dt, o, time) {
    const s = this.s, P = this.p, ski = this.ski, k = r => 1 - Math.exp(-dt * r), res = (q, but, K, C) => { const n = dt > .02 ? 3 : 1, h = dt / n; for (let i = 0; i < n; i++) { q.v += ((but - q.x) * K - q.v * C) * h; q.x += q.v * h; } return q.x; };
    s.r ||= { h: { x: 0, v: 0 }, ix: { x: 0, v: 0 }, iz: { x: 0, v: 0 }, tw: { x: 0, v: 0 }, tete: { x: 0, v: 0 }, tetI: { x: 0, v: 0 }, m: [new V3(), new V3()], mv: [new V3(), new V3()], pret: false, ld: 0, pl: 0, plS: 1 };
    const R = s.r, ln = o.lean || 0, st = o.steer || 0;
    s.c += ((o.crouch ?? .3) - s.c) * k(14); s.dir += ((o.dir ?? 1) - s.dir) * k(5); for (const q of ['air', 'grab', 'tuck']) s[q] += ((o[q] || 0) - s[q]) * k(9); s.br += ((o.brake || 0) - s.br) * k(9); s.flail += ((o.stun || 0) - s.flail) * k(o.stun > s.flail ? 20 : 4);
    s.st = (s.st || 0) + (st - (s.st || 0)) * k(7); 
    const dl = (ln - s.ln) / Math.max(dt, .004); s.ln += (ln - s.ln) * k(13); R.ld += (clamp(dl, -6, 6) - R.ld) * k(6); s.toe += (Math.max(0, ln) - s.toe) * k(10); s.heel += (Math.max(0, -ln) - s.heel) * k(10);
    // jambes : amortissent le terrain, se détendent entre deux virages, fléchissent au cœur du virage
    res(R.h, -clamp(o.ay || 0, -30, 40) * .0042, 190, 15); R.h.x = clamp(R.h.x, -.26, .10);
    const passage = Math.exp(-((s.ln / .24) ** 2)) * Math.min(1, Math.abs(R.ld) / 2.2), v = o.v || 0, D = s.dir;
    let c = clamp(s.c + .30 * Math.min(1, Math.abs(s.ln)) - .17 * passage + .22 * s.tuck + .5 * s.grab - R.h.x * 1.6 + .12 * s.flail, -.02, 1.08);
    const vib = s.air < .3 ? Math.min(1, v / 26) * (Math.sin(time * 71) * .0035 + Math.sin(time * 43 + 1) * .003) : 0;

    // coup : armé, détente, contact tenu, retour
    const A = o.att, t = A ? A.t : 9, arme = A ? smooth(0, .12, t) * (1 - smooth(.12, .19, t)) : 0, det = A ? smooth(.115, .185, t) * (1 - smooth(.27, .52, t)) : 0, ep = A && A.type === 2;
    const cote = new V3(), but = o.tgt || null; if (A) { if (but) cote.set(but.x - P.pel.x, 0, but.z - P.pel.z).normalize(); else ski ? cote.set(.3, 0, A.s).normalize() : cote.set(A.s, 0, -.25 * D).normalize(); }
    c = clamp(c + .16 * arme - .10 * det + (ep ? .12 * det : 0), 0, 1.08);

    // poussée au départ : double appui des bâtons, ou coups de reins sur la planche
    const f0 = o.po ? o.po.t / .62 : 2, pu = smooth(.20, .50, f0) * (1 - smooth(.66, 1, f0)), pr = f0 > 1 ? 0 : smooth(0, .17, f0) * (1 - smooth(.24, .46, f0)), pied = o.po && o.po.pied ? smooth(0, .12, f0) * (1 - smooth(.84, 1, f0)) : 0; s.pr = pr; s.pu = pu;
    c = clamp(c + (ski ? .30 * pu - .12 * pr : pied ? .22 * pied : .42 * pr - .26 * pu), 0, 1.08);
    const tangage = res(R.ix, 0, 62, 7.5), roulis = res(R.iz, 0, 62, 7.5), vrille = res(R.tw, 0, 55, 7), inertie = clamp((o.ax || 0) * .006, -.12, .12);

    // ---- bassin, pieds, buste ----
    let up, face, tw;
    if (ski) {
      const l = clamp(s.ln, -.80, .80), sn = Math.sin(l), cs = Math.cos(l), H = .80 - .37 * c, ec = .125 + .02 * Math.abs(sn), av = .075 * sn, leve = s.flail * .16;
      P.anL.set(av, .125 + (roulis > 0 ? leve : 0), -ec); P.anR.set(-av, .125 + (roulis <= 0 ? leve : 0), ec);
      P.pel.set(-.04 - .19 * c - .05 * pu, .125 + H * cs + vib, sn * H * .92 + roulis * .10).addScaledVector(cote, .10 * det - .05 * arme);
      const ph = .24 + .60 * c + .36 * s.tuck + .52 * pu - .14 * pr; tw = -s.st * .16 + .30 * s.br - sn * .30; // buste tourné vers la vallée
      up = new V3(Math.sin(ph), Math.cos(ph), Math.sin(l * .34) - inertie); face = new V3(Math.cos(tw), 0, -Math.sin(tw));
    } else {
      P.anL.set(0, .125, -(this.ec || .255)); P.anR.set(0, .125, this.ec || .255);
      P.pel.set(-.03 - .13 * c + .16 * s.toe - .14 * s.heel + tangage * .08, .955 - .41 * c + vib, .035 * D - .06 * s.tuck * D - .05 * pr * D - .13 * pied * D + roulis * .08).addScaledVector(cote, .11 * det - .05 * arme);
      if (pied) { // pied arrière déchaussé : il se pose devant, puis chasse la neige vers l'arrière
        const q = D > 0 ? P.anR : P.anL, va = smooth(.22, .64, f0); q.lerp(new V3(.27, .10 + .10 * Math.sin(Math.PI * clamp(f0 / .22, 0, 1)) + .12 * smooth(.62, .8, f0), D * lerp(-.08, .56, va)), pied);
      }
      const ph = .10 + .20 * pied + .60 * c + .25 * s.tuck + .24 * s.heel - .26 * s.toe; up = new V3(Math.sin(ph) + inertie, Math.cos(ph), -.10 * D - .12 * s.tuck * D + .10 * pr * D);
      tw = D * (.52 + .25 * s.tuck + .22 * s.heel - .20 * s.toe - .3 * s.br) - .30 * s.st - clamp((o.w || 0) * .11, -.6, .6) * s.air; if (this.surf) { tw += D * (.34 - .30 * s.air); up.z -= .10 * D; P.pel.z -= .03 * D; P.pel.x -= .03 * c; } // le surfeur regarde où il va
      face = new V3(Math.cos(tw), 0, -Math.sin(tw));
    }
    // bras qui frappe et rotation du buste
    let main = 0, phi = 0; if (A) { const lx = Math.cos(tw), lz = -Math.sin(tw), av = cote.x * lx + cote.z * lz, lt = cote.x * lz - cote.z * lx; phi = Math.atan2(lt, av); main = Math.abs(lt) < .35 ? (D > 0 ? 1 : -1) : Math.sign(lt); A.main ||= main; main = A.main; }
    const rot = clamp(phi - main * .75, -1.15, 1.15), dtw = arme * (phi * .25 + main * .55) + det * (ep ? clamp(phi - main * 1.35, -1.2, 1.2) : rot) + vrille; tw += dtw;
    up.addScaledVector(cote, (ep ? .62 : .30) * det - .16 * arme); up.x += tangage; up.z += roulis; up.normalize();
    P.che.copy(P.pel).addScaledVector(up, .47);
    face.set(Math.cos(tw), 0, -Math.sin(tw)).addScaledVector(up, -face.dot(up)).normalize(); face.addScaledVector(up, -face.dot(up)).normalize(); const L = new V3().crossVectors(up, face);
    const bt = ski ? tw * .25 : tw * .42, hl = new V3(-Math.sin(bt), 0, -Math.cos(bt)); // le bassin suit le buste, avec retard
    P.hiL.copy(P.pel).addScaledVector(hl, .095); P.hiR.copy(P.pel).addScaledVector(hl, -.095); P.hiL.y -= .03; P.hiR.y -= .03; if (ski) { P.hiL.y += Math.sin(s.ln) * .03; P.hiR.y -= Math.sin(s.ln) * .03; }
    P.nek.copy(P.che).addScaledVector(up, this.surf ? .095 : .10).addScaledVector(face, this.surf ? .035 + .03 * c : .02);
    P.shL.copy(P.che).addScaledVector(up, -.015).addScaledVector(L, .18); P.shR.copy(P.che).addScaledVector(up, -.015).addScaledVector(L, -.18);
    if (A && !ep) P[main > 0 ? 'shL' : 'shR'].addScaledVector(cote, .07 * det).addScaledVector(up, .02 * det);
    if (ski) { const e = Math.sin(s.ln) * .55; this.limb(P.hiL, P.anL, .4125, .4022, new V3(1, .1, e - .05), P.knL, P.anL); this.limb(P.hiR, P.anR, .4125, .4022, new V3(1, .1, e + .05), P.knR, P.anR); }
    else { const e = .10 * s.toe - .08 * s.heel; this.limb(P.hiL, P.anL, .4125, .4022, new V3(1, .1, -.38 + e), P.knL, P.anL); this.limb(P.hiR, P.anR, .4125, .4022, new V3(1, .1, (this.surf ? -.22 : .34) - e), P.knR, P.anR); }
    P.ftL.copy(P.anL); P.ftR.copy(P.anR); P.ftL.y -= .09; P.ftR.y -= .09;
    this.board.position.set(0, 0, 0); this.board.quaternion.identity();
    if (ski) this.skis.forEach((q, i) => { const a = i ? P.anR : P.anL, l = a.y - .125; q.position.set(a.z, .002 + Math.abs(Math.sin(s.ln)) * .05 + l, -a.x); q.rotation.set(l * 1.4, (i ? -1 : 1) * l * .8, -s.ln * .9); });

    // ---- bras ----
    if (ski) { const sg = Math.sign(s.st); if (Math.abs(s.st) > .22 && sg !== R.plS && s.air < .2 && v > 5) { R.plS = sg; R.pl = .5; } R.pl = Math.max(0, R.pl - dt); } // planter de bâton au déclenchement
    const plante = Math.sin(Math.PI * clamp(R.pl / .5, 0, 1));
    for (const [i, sd] of [[0, 1], [1, -1]]) {
      const q = i ? 'R' : 'L', sh = P['sh' + q], lead = sd * D > 0 ? 1 : 0, T = new V3().copy(sh), pl = plante * (sd === -R.plS ? 1 : 0), f = s.flail;
      if (ski) T.addScaledVector(L, sd * (.17 + .12 * s.air - .09 * s.tuck + .05 * Math.abs(s.ln))).addScaledVector(face, .33 + .14 * s.tuck + .14 * pl + .16 * pr - .62 * pu).addScaledVector(up, -.29 + .12 * s.tuck + .20 * s.air - .07 * pl + .26 * pr - .30 * pu);
      else { // main avant au-dessus de la spatule, main arrière en balancier
        T.addScaledVector(L, sd * (.25 + .12 * s.air - .15 * s.tuck + .05 * Math.abs(s.ln))).addScaledVector(face, .15 + .14 * lead + .10 * s.tuck + .10 * s.heel - .02 * s.toe).addScaledVector(up, -.33 + .27 * s.air + .10 * s.heel + .05 * lead + .12 * s.br);
        T.y -= s.toe * (lead ? .02 : .12); T.addScaledVector(up, pied ? .10 * pied : .30 * pu - .16 * pr).addScaledVector(face, pied ? 0 : .16 * pu - .12 * pr); if (pied) T.z += D * sd * .16 * Math.sin(f0 * 6.28);
      }
      if (this.surf) { // bras ouverts : l'avant montre la route, l'arrière équilibre au-dessus du talon
        const o2 = Math.sin(time * 1.9 + i * 2.1) * .025, S = new V3().copy(sh); if (lead) S.add(new V3(.10 + .10 * s.toe - .16 * s.heel, -.24 - .10 * s.toe + .12 * s.heel + .22 * s.air + o2, -.36 * D)).addScaledVector(L, sd * .12); else S.add(new V3(.12 - .16 * s.toe + .12 * s.heel, -.13 + .10 * s.toe - .10 * s.heel + .24 * s.air - o2, .33 * D)).addScaledVector(L, sd * .16); T.lerp(S, 1 - .8 * s.tuck);
      }
      T.addScaledVector(L, sd * .22 * f).addScaledVector(up, .30 * f); T.x += Math.sin(time * 11 + i * 2.6) * .20 * f; T.y += Math.cos(time * 11 + i * 2.6) * .17 * f; // moulinets pour se rattraper
      if (sd < 0) T.lerp(new V3(.17, .09, .06), s.grab * .95); else T.lerp(new V3().copy(sh).add(new V3(-.15, .32, -.38)), s.grab * .8);
      // la main est une masse au bout d'un ressort
      const m = R.m[i], mv = R.mv[i]; if (!R.pret) { m.copy(T); mv.set(0, 0, 0); } const n = dt > .02 ? 4 : 2, h = dt / n; for (let j = 0; j < n; j++) { mv.x += ((T.x - m.x) * 170 - mv.x * 17) * h; mv.y += ((T.y - m.y) * 170 - mv.y * 17 - clamp(o.ay || 0, -20, 40) * .35) * h; mv.z += ((T.z - m.z) * 170 - mv.z * 17) * h; m.addScaledVector(mv, h); }
      const F = new V3().copy(m); let coude = new V3().copy(face).multiplyScalar(-.7).addScaledVector(L, sd * .75); coude.y -= .7;
      if (A && sd === main) {
        const garde = new V3().copy(sh).addScaledVector(face, .16).addScaledVector(L, sd * .10).addScaledVector(cote, -.10).addScaledVector(up, -.05);
        F.lerp(garde, arme); const cib = but ? new V3().copy(but) : new V3().copy(sh).addScaledVector(cote, .9); const dir = cib.sub(sh); const lg = Math.min(dir.length(), .585); dir.normalize();
        if (ep) F.lerp(new V3().copy(P.che).addScaledVector(face, .19).addScaledVector(up, -.10), Math.max(arme, det)); // épaule : bras replié contre le corps
        else { const e = new V3().copy(sh).addScaledVector(dir, lg); if (A.type === 1) { const arc = Math.sin(Math.PI * smooth(.115, .20, t)) * (t < .2 ? 1 : 0); e.addScaledVector(new V3().crossVectors(dir, up).multiplyScalar(-sd), .22 * arc); coude.addScaledVector(up, .9).addScaledVector(L, sd * .5); } F.lerp(garde, (1 - det) * (t > .12 && t < .19 ? 1 : 0)); F.lerp(e, det); }
        if (t > .19) { m.copy(F); mv.set(0, 0, 0); }
      } else if (A) F.addScaledVector(face, .06 * det).addScaledVector(cote, -.16 * det).addScaledVector(up, .10 * det); // l'autre bras équilibre
      this.limb(sh, F, .3182, .2901, coude, P['el' + q], P['wr' + q]);
      const dir = new V3().subVectors(P['wr' + q], P['el' + q]).normalize().addScaledVector(face, A && sd === main ? 0 : .22).normalize(); P['ha' + q].copy(P['wr' + q]).addScaledVector(dir, .117);
    }
    R.pret = true;
    // ---- tête : reste droite, regarde la sortie du virage, l'adversaire visé, et encaisse ----
    const vt = res(R.tete, 0, 80, 9), vi = res(R.tetI, 0, 80, 9); let hd = ski ? (D < 0 ? 1.5 : 0) - s.st * .42 : tw - dtw + D * (.74 - .25 * s.br) - s.st * .32; if (A) { let e = Math.atan2(-cote.z, cote.x) - hd; e = Math.atan2(Math.sin(e), Math.cos(e)); hd += clamp(e, -1.1, 1.1) * Math.max(arme, det) * .8; } hd += vt;
    this.s.regard = hd; const nu = new V3().copy(up).multiplyScalar(.35).add(new V3(tangage * .6 * vi, 1, 0)); nu.x += vi * cote.x * .5 + tangage * .4; nu.z += roulis * .5 + vi * .4;
    if (o.releve) this.fondu(P, o.releve, o.relQ, up, face); // se relève : on part de la position de chute
    if (o.couche > 0) { allonge(P, o.couche, time, up, face, o.rame ?? 1); const k = o.couche; nu.lerp(new V3(0, .8, -.7), k); this.os(P, up, face, new V3(Math.cos(hd) * (1 - k), -.05, -Math.sin(hd) * (1 - k) - k), nu, [0, 1].map(() => new V3(1, 0, -.1).lerp(new V3(0, -1, -.1), k)), null, new V3(Math.cos(bt), 0, -Math.sin(bt)).lerp(new V3(0, -1, -.1), k)); return; }
    this.os(P, up, face, new V3(Math.cos(hd), -.12 - .25 * pu, -Math.sin(hd)), nu, ski ? [new V3(1, 0, 0), new V3(1, 0, 0)] : this.surf ? [new V3(1, 0, -.42), new V3(1, 0, -.06)] : [new V3(1, 0, -.26), new V3(1, 0, .10)], null, new V3(Math.cos(bt), 0, -Math.sin(bt)));
  }
  choc(sx, f) { // coup reçu, venant d'un côté : le buste part, la tête suit, les bras s'ouvrent
    const R = this.s.r; if (!R) return; const a = this.ski ? R.iz : R.ix; a.v += sx * 4.6 * f; (this.ski ? R.ix : R.iz).v -= 1.6 * f; R.tw.v += (Math.random() < .5 ? -1 : 1) * 4.5 * f; R.tete.v += (this.ski ? -sx : sx * .6) * 7 * f; R.tetI.v += sx * 5 * f; R.h.v -= 1.1 * f;
    for (const m of R.mv) { m.y += 2.2 * f; if (this.ski) m.z -= sx * 2.4 * f; else m.x -= sx * 2.4 * f; }
  }
  fondu(P, k, rel, up, face) { for (const q in P) if (rel[q]) P[q].lerp(new V3().copy(rel[q]).add(P.pel), q === 'pel' ? 0 : k); up.subVectors(P.che, P.pel).normalize(); const l = new V3().subVectors(P.shL, P.shR); face.crossVectors(l, up).normalize(); }
  /* Place les os, la tête et les bâtons à partir des articulations */
  os(P, up, face, look, nuq, pieds, chute, hanche = face) {
    P.bas.copy(up).multiplyScalar(-.55).add(new V3().addVectors(P.knL, P.knR).multiplyScalar(.5).sub(P.pel).normalize().multiplyScalar(.45)).normalize().multiplyScalar(.13).add(P.pel);
    const ski = this.ski, arm = new V3().copy(face).addScaledVector(up, .35), kn = (h, k, a, d) => { const m = new V3().addVectors(P[h], P[a]).multiplyScalar(-.5).add(P[k]); return m.lengthSq() > 4e-4 ? m.normalize().addScaledVector(d, .25) : d; };
    const kl = kn('hiL', 'knL', 'anL', pieds[0]), kr = kn('hiR', 'knR', 'anR', pieds[1]), mains = [arm, arm], refs = [face, face, arm, arm, arm, arm, arm, arm, kl, kl, kr, kr, pieds[0], pieds[1], hanche];
    const bat = ski && ['L', 'R'].map((q, i) => { const s = this.s, R = s.r, pl = R && !chute ? Math.sin(Math.PI * clamp(R.pl / .5, 0, 1)) * ((i ? -1 : 1) === -R.plS ? 1 : 0) : 0, fa = new V3().subVectors(P['wr' + q], P['el' + q]).normalize();
      const d = (chute ? new V3().copy(fa).multiplyScalar(.5).addScaledVector(face, -.6).addScaledVector(up, -.4) : new V3(-.78 + 1.0 * pl + .72 * (s.pr || 0) - .15 * (s.pu || 0), -.66 + .50 * s.tuck + .6 * s.air - .25 * pl, (i ? 1 : -1) * (.14 + .5 * s.flail))).normalize(); refs[i ? 7 : 4] = new V3().copy(d).negate().addScaledVector(face, .02); return d; });
    BONES.forEach(([a, b], i) => boneMatrix(P[a], P[b], refs[i], this.bones[i].matrixWorld));
    const nu = nuq.normalize().multiplyScalar(.1).add(P.nek); boneMatrix(new V3().copy(P.nek).addScaledVector(up, -.015), nu, look, this.head.matrix); this.eye = nu;
    for (const i of [0, 1]) { const m = this.bones[i ? 7 : 4].matrixWorld; this.mains[i].matrix.copy(m); this.bottes[i].matrix.copy(this.bones[12 + i].matrixWorld).multiply(RETOURNE); if (ski) { const e = m.elements, a = new V3(0, .088, i ? .027 : -.027).applyMatrix4(m); boneMatrix(a, new V3().copy(a).add(bat[i]), new V3(e[4], e[5], e[6]), this.batons[i].matrix); } }
    const fl = (a, b, c) => clamp(new V3().subVectors(P[b], P[a]).angleTo(new V3().subVectors(P[c], P[b])) / 1.9, 0, 1); this.pli.value.set(fl('hiL', 'knL', 'anL'), fl('hiR', 'knR', 'anR'), fl('shL', 'elL', 'wrL'), fl('shR', 'elR', 'wrR')); this.hanche.value = clamp((fl('che', 'pel', 'knL') + fl('che', 'pel', 'knR')) * .5, 0, 1);
  }
  /* Affiche la poupée : articulations déjà en coordonnées du monde */
  poupee(Q) {
    const P = this.p; this.g.position.set(0, 0, 0); this.g.quaternion.identity(); this.in.quaternion.identity(); for (const q in Q) if (P[q]) P[q].copy(Q[q].p);
    const up = new V3().subVectors(P.che, P.pel).normalize(), face = new V3().subVectors(P.shL, P.shR).cross(up).normalize(), tete = new V3().subVectors(Q.hed.p, P.nek);
    for (const q of ['L', 'R']) P['ha' + q].subVectors(P['wr' + q], P['el' + q]).normalize().multiplyScalar(.117).add(P['wr' + q]);
    let pieds; if (this.surf) pieds = ['L', 'R'].map(q => { const y = new V3().subVectors(P['kn' + q], P['an' + q]).normalize(), x = new V3().copy(face).addScaledVector(y, -face.dot(y)).normalize(); P['ft' + q].copy(P['an' + q]).addScaledVector(y, -.09); return x; });
    else if (this.ski) {
      pieds = ['L', 'R'].map((q, i) => { const y = new V3().subVectors(P['kn' + q], P['an' + q]).normalize(), x = new V3().copy(face).addScaledVector(y, -face.dot(y)).normalize(), z = new V3().crossVectors(x, y), k = this.skis[i]; P['ft' + q].copy(P['an' + q]).addScaledVector(y, -.09); k.position.copy(P['an' + q]).addScaledVector(y, -.12); k.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(z, y, new V3().copy(x).negate())); return x; });
    } else {
      const z = new V3().subVectors(P.anR, P.anL).normalize(), c = new V3().addVectors(P.anL, P.anR).multiplyScalar(.5), y = new V3().addVectors(P.knL, P.knR).multiplyScalar(.5).sub(c); y.addScaledVector(z, -y.dot(z)).normalize(); const x = new V3().crossVectors(y, z);
      this.board.position.copy(c).addScaledVector(y, -.125); this.board.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); for (const q of ['L', 'R']) P['ft' + q].copy(P['an' + q]).addScaledVector(y, -.09); pieds = [x, x];
    }
    this.os(P, up, face, face, tete, pieds, true); this.g.updateMatrixWorld(true); if (this.s.r) this.s.r.pret = false;
  }
  droit() { if (this.ski) this.in.rotation.set(0, Math.PI / 2, 0); } // retour au repère normal après une chute
}

/* ---------- Chute : poupée de chiffon (points reliés par des barres, intégration de Verlet) ---------- */
const TRONC = [['pel', 'che'], ['pel', 'nek'], ['che', 'nek'], ['shL', 'shR'], ['shL', 'che'], ['shR', 'che'], ['shL', 'nek'], ['shR', 'nek'], ['hiL', 'hiR'], ['hiL', 'pel'], ['hiR', 'pel'], ['hiL', 'che'], ['hiR', 'che'], ['shL', 'hiL'], ['shR', 'hiR'], ['shL', 'hiR'], ['shR', 'hiL'], ['nek', 'hed'], ['hed', 'che'], ['hed', 'shL'], ['hed', 'shR']];
const MEMBRES = [['shL', 'elL', .3182], ['elL', 'wrL', .2901], ['shR', 'elR', .3182], ['elR', 'wrR', .2901], ['hiL', 'knL', .4125], ['knL', 'anL', .4022], ['hiR', 'knR', .4125], ['knR', 'anR', .4022]];
const RAYON = { hed: .15, nek: .1, che: .15, pel: .16, shL: .11, shR: .11, hiL: .13, hiR: .13, knL: .09, knR: .09, elL: .07, elR: .07, wrL: .06, wrR: .06, anL: .13, anR: .13 };
class Poupee {
  constructor(rider, p, v, cote, force) { // cote : direction horizontale du choc
    const M = rider.in.matrixWorld, Q = this.q = {}; for (const k in RAYON) Q[k] = { p: k === 'hed' ? new V3().copy(rider.p.nek).addScaledVector(new V3(0, 1, 0), .2).applyMatrix4(M) : rider.p[k].clone().applyMatrix4(M), o: new V3(), r: RAYON[k] };
    const dec = new V3().copy(p).sub(Q.pel.p); dec.y += .72; const loin = dec.length() > 1.2; if (loin) for (const k in Q) Q[k].p.add(dec);
    this.b = [...TRONC.map(([a, b]) => [Q[a], Q[b], Q[a].p.distanceTo(Q[b].p)]), ...MEMBRES.map(([a, b, l]) => [Q[a], Q[b], l])]; if (!rider.ski && !rider.surf) this.b.push([Q.anL, Q.anR, .51]);
    this.mn = [['wrL', 'shL', .22], ['wrR', 'shR', .22], ['anL', 'hiL', .34], ['anR', 'hiR', .34], ['knL', 'knR', .17], ['anL', 'anR', .16], ['elL', 'pel', .2], ['elR', 'pel', .2], ['wrL', 'che', .2], ['wrR', 'che', .2], ['knL', 'che', .34], ['knR', 'che', .34]].map(([a, b, l]) => [Q[a], Q[b], l]);
    const s0 = p.y, av = new V3(v.x, 0, v.z).normalize(), h = 1 / 120; for (const k in Q) { const q = Q[k], y = clamp((q.p.y - s0) / 1.6, 0, 1.2), w = new V3().copy(v).addScaledVector(av, (y - .25) * (2.2 + v.length() * .16)).addScaledVector(cote, (y - .2) * force); w.y += .9 + Math.random() * .6; if (/wr|el/.test(k)) w.add(new V3(Math.random() - .5, Math.random(), Math.random() - .5).multiplyScalar(3)); q.o.copy(q.p).addScaledVector(w, -h); } this.sol = 0; this.reste = 0;
  }
  pas(dt) {
    this.reste += dt; const h = 1 / 120, Q = this.q, d = new V3(); let sol = 0;
    while (this.reste >= h) {
      this.reste -= h; for (const k in Q) { const q = Q[k]; d.subVectors(q.p, q.o).multiplyScalar(.9992); if (d.length() > .45) d.setLength(.45); q.o.copy(q.p); q.p.add(d); q.p.y -= G * h * h; }
      const face = new V3().subVectors(Q.shL.p, Q.shR.p).cross(new V3().subVectors(Q.che.p, Q.pel.p)).normalize();
      for (let i = 0; i < 7; i++) {
        for (const [a, b, l] of this.b) { d.subVectors(b.p, a.p); const n = d.length() || 1e-6; d.multiplyScalar((n - l) / n * .5); a.p.add(d); b.p.sub(d); }
        for (const [a, b, l] of this.mn) { d.subVectors(b.p, a.p); const n = d.length() || 1e-6; if (n < l) { d.multiplyScalar((n - l) / n * .5); a.p.add(d); b.p.sub(d); } }
        for (const [x, y, z] of [['hiL', 'knL', 'anL'], ['hiR', 'knR', 'anR']]) { d.addVectors(Q[x].p, Q[z].p).multiplyScalar(-.5).add(Q[y].p); const e = .02 - d.dot(face); if (e > 0) { Q[y].p.addScaledVector(face, e * .5); Q[x].p.addScaledVector(face, -e * .25); Q[z].p.addScaledVector(face, -e * .25); } } // genou : un seul sens
      }
      if (this.eau) { for (const k in Q) this.eau(Q[k], h); continue; }
      for (const k in Q) { const q = Q[k], y = ground(q.p.x, q.p.z) + q.r * .8; if (q.p.y < y) { const vy = q.p.y - q.o.y; q.p.y = y; q.o.y = y + Math.min(0, vy) * .12; const vx = q.p.x - q.o.x, vz = q.p.z - q.o.z, n = Math.hypot(vx, vz) || 1e-9, mu = /^an/.test(k) ? 1.15 : .62, f = Math.max(0, 1 - mu * G * h * h / n); q.o.x = q.p.x - vx * f; q.o.z = q.p.z - vz * f; sol++; } }
    }
    this.sol = sol;
  }
  vitesse(v) { const q = this.q.pel; return v.subVectors(q.p, q.o).multiplyScalar(120); }
}
