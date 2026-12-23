#!/usr/bin/env python3
"""Ajoute le corps humain à ../assets3.js. Source : MakeHuman / MPFB2 (CC0), tel que fourni dans le paquet PyPI « anny ».
Usage : python3 -I humain.py <anny/data/mpfb2> <assets3 animaux> <sortie>"""
import sys, json, gzip, base64
import numpy as np
D, SRC, OUT = sys.argv[1:4]
V = []; G = {}; g = None
for l in open(D + '/3dobjs/base.obj'):
    if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): g = l.split()[1]
    elif l.startswith('f '): G.setdefault(g, []).append([int(x.split('/')[0]) - 1 for x in l.split()[1:]])
V = np.array(V)
def cible(n, k):
    for l in gzip.open(f'{D}/targets/{n}.target.gz', 'rt'):
        p = l.split()
        if len(p) == 4 and p[0] != '#': V[int(p[0])] += k * np.array([float(x) for x in p[1:]])
cible('macrodetails/caucasian-male-young', 1); cible('macrodetails/universal-male-young-averagemuscle-averageweight', .55); cible('macrodetails/universal-male-young-maxmuscle-averageweight', .45)
J = {k: V[sorted({a for f in v for a in f})].mean(0) for k, v in G.items() if k.startswith('joint')}
rig = json.load(open(D + '/rigs/standard/rig.game_engine.json')); W = json.load(open(D + '/rigs/standard/weights.game_engine.json'))['weights']; names = list(rig)
M = np.zeros((len(V), len(names)))
for i, n in enumerate(names):
    for v, w in W.get(n, []): M[v, i] = w
M /= np.maximum(M.sum(1, keepdims=True), 1e-9)
def tete(b, e='head'):
    c = rig[b][e]
    if 'cube_name' in c: return J[c['cube_name']].copy()
    if 'vertex_index' in c: return V[c['vertex_index']].copy()
    if 'vertex_indices' in c: return V[c['vertex_indices']].mean(0)
    d = c['default_position']; return np.array([d[0] * 10, d[2] * 10, -d[1] * 10])
H = {b: tete(b) for b in names}; Tl = {b: tete(b, 'tail') for b in names}
def rotv(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def axe(a, t):
    a = a / np.linalg.norm(a); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
# pose de référence du jeu : bras et jambes à la verticale, doigts repliés
R = {}; P = {}
def monde(b):
    if b in R: return
    p = rig[b].get('parent'); p = p if p in names else None
    if p: monde(p); base = R[p]; P[b] = P[p] + base @ (H[b] - H[p])
    else: base = np.eye(3); P[b] = H[b].copy()
    s = 1 if b.endswith('_l') else -1; k = b[:-2]; R[b] = base
    if k == 'clavicle': R[b] = axe(np.array([0, 0, 1.]), -.1 * s)
    elif k == 'upperarm': R[b] = rotv(H['lowerarm' + b[-2:]] - H[b], np.array([.10 * s, -1, 0]))
    elif k == 'lowerarm': R[b] = rotv(H['hand' + b[-2:]] - H[b], np.array([.0, -1, .04]))
    elif k == 'hand': R[b] = R['lowerarm' + b[-2:]]
    elif k == 'thigh': R[b] = rotv(H['calf' + b[-2:]] - H[b], np.array([.015 * s, -1, 0]))
    elif k == 'calf': R[b] = rotv(H['foot' + b[-2:]] - H[b], np.array([.0, -1, -.03]))
    elif k in ('foot', 'ball'): R[b] = axe(np.array([0, 1., 0]), .06 * s)
    elif k[:-3] in ('index', 'middle', 'ring', 'pinky'):
        h = R['hand' + b[-2:]]; tr = h @ (H['pinky_01' + b[-2:]] - H['index_01' + b[-2:]]); d = base @ (Tl[b] - H[b]); a = tr / np.linalg.norm(tr)
        best = max((axe(a, q) for q in (.95, -.95)), key=lambda r: -(r @ d)[0] * s); R[b] = best @ base
    elif k == 'thumb_02': R[b] = base
for b in names: monde(b)
Q = np.zeros_like(V)
for i, b in enumerate(names): Q += M[:, i:i + 1] * ((V - H[b]) @ R[b].T + P[b])
y0 = Q[sorted({a for f in G['body'] for a in f}), 1].min(); hh = Q[sorted({a for f in G['body'] for a in f}), 1].max(); S = 1.79 / (hh - y0)
conv = lambda p: (np.asarray(p) - [0, y0, P['pelvis'][2]]) * S
Q = conv(Q); JP = {b: conv(P[b]) for b in names}
# os du jeu
OS = ['root', 'torso', 'head', 'shL', 'elL', 'haL', 'shR', 'elR', 'haR', 'hipL', 'knL', 'ftL', 'hipR', 'knR', 'ftR']
def role(n):
    s = n[-2:].upper()[1:]; k = n[:-2]
    if n in ('Root', 'pelvis'): return {'root': 1}
    if n == 'spine_01': return {'root': .55, 'torso': .45}
    if n.startswith('spine') or k == 'clavicle': return {'torso': 1}
    if n == 'neck_01': return {'torso': .45, 'head': .55}
    if n == 'head': return {'head': 1}
    return {{'upperarm': 'sh', 'lowerarm': 'el', 'thigh': 'hip', 'calf': 'kn', 'foot': 'ft', 'ball': 'ft'}.get(k, 'ha') + s: 1}
C = np.zeros((len(names), len(OS)))
for i, n in enumerate(names):
    for o, w in role(n).items(): C[i, OS.index(o)] = w
WG = M @ C; dom = WG.argmax(1); o = {k: i for i, k in enumerate(OS)}
def catmull(P, X, F):
    n = len(P); fp = np.array([P[f].mean(0) for f in F]); fx = np.array([X[f].mean(0) for f in F]); E = {}
    for i, f in enumerate(F):
        for a, b in zip(f, f[1:] + f[:1]): E.setdefault((min(a, b), max(a, b)), []).append(i)
    ei = {}; ep = []; ex = []; aF = [[] for _ in range(n)]; aE = [[] for _ in range(n)]; bd = [[] for _ in range(n)]
    for (a, b), l in E.items():
        ei[a, b] = len(ep); m = (P[a] + P[b]) / 2; ep.append((m + fp[l].mean(0)) / 2 if len(l) == 2 else m); ex.append((X[a] + X[b]) / 2); aE[a].append(m); aE[b].append(m)
        if len(l) != 2: bd[a].append(m); bd[b].append(m)
    for i, f in enumerate(F):
        for a in f: aF[a].append(i)
    N = P.copy()
    for i in range(n):
        if not aF[i]: continue
        if bd[i]: N[i] = P[i] * .5 + np.mean(bd[i], 0) * .5; continue
        k = len(aF[i]); N[i] = (fp[aF[i]].mean(0) + 2 * np.mean(aE[i], 0) + (k - 3) * P[i]) / k
    ne = n + len(F); FF = []; key = lambda a, b: ne + ei[min(a, b), max(a, b)]
    for i, f in enumerate(F):
        for j, a in enumerate(f): FF.append([a, key(a, f[(j + 1) % len(f)]), n + i, key(f[j - 1], a)])
    return np.vstack([N, fp, ep]), np.vstack([X, fx, ex]), FF
def compact(P, X, F):
    u = sorted({a for f in F for a in f}); m = {a: i for i, a in enumerate(u)}; return P[u], X[u], [[m[a] for a in f] for f in F]
def normales(P, F):
    N = np.zeros_like(P)
    for f in F:
        for j in range(1, len(f) - 1):
            c = np.cross(P[f[j]] - P[f[0]], P[f[j + 1]] - P[f[0]])
            for a in (f[0], f[j], f[j + 1]): N[a] += c
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
rs = np.random.RandomState(5); waves = [(rs.normal(size=3) * f, rs.rand() * 6.28) for f in (28, 34, 46, 60, 75)]
def ourlet(P, F, n=14):
    # bords adoucis : chaque sommet du bord glisse vers ses voisins de bord
    E = {}
    for f in F:
        for a, b in zip(f, f[1:] + f[:1]): E[min(a, b), max(a, b)] = E.get((min(a, b), max(a, b)), 0) + 1
    nb = {}
    for (a, b), c in E.items():
        if c == 1: nb.setdefault(a, []).append(b); nb.setdefault(b, []).append(a)
    k = [a for a in nb if len(nb[a]) == 2]; l = np.array([nb[a][0] for a in k]); r = np.array([nb[a][1] for a in k]); P = P.copy()
    for _ in range(n): P[k] = P[k] * .5 + (P[l] + P[r]) * .25
    return P
plis = lambda P, sq: sum(np.sin((P * sq) @ w + p) / (1 + .25 * i) for i, (w, p) in enumerate(waves)) / 3.2
parts = {}
def pack(nom, P, X, F, col=None):
    N = normales(P, F); T = np.array([t for f in F for t in ([f[0], f[1], f[2]], [f[0], f[2], f[3]]) if len(f) == 4 or t[2] != f[-1]]); w = np.sort(X, 1)[:, ::-1][:, :4]; ix = np.argsort(-X, 1)[:, :4]; w = w / w.sum(1, keepdims=True); q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1)
    b = lambda a, t: base64.b64encode(np.asarray(a).astype(t).tobytes()).decode(); parts[nom] = dict(v=len(P), k=16000, p=b(np.round(P * 16000), '<i2'), n=b(np.round(N * 127), 'i1'), si=b(ix, 'u1'), sw=b(q, 'u1'), i=b(T.ravel(), '<u2'), **({'c': b(np.round(np.sqrt(np.clip(col, 0, 1)) * 255), 'u1')} if col is not None else {})); print(nom, len(P), len(T), P.min(0).round(3), P.max(0).round(3))
yy = {k: JP[k][1] for k in JP}; print({k: JP[k].round(3).tolist() for k in ('pelvis', 'spine_02', 'neck_01', 'head', 'upperarm_l', 'lowerarm_l', 'hand_l', 'thigh_l', 'calf_l', 'foot_l', 'ball_l')})
# peau : tête, cou, mains
sel = lambda i: dom[i] in (o['head'], o['haL'], o['haR']) or (dom[i] == o['torso'] and Q[i, 1] > yy['neck_01'] - .06 and abs(Q[i, 0]) < .11)
F = [f for f in G['body'] if all(sel(a) for a in f)]; P_, X_, F = compact(Q, WG, F)
le = Q[sorted({a for f in G['helper-l-eye'] for a in f})].mean(0); lin = lambda h: np.array([((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)]); sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
N_ = normales(P_, F); d = P_ - [0, le[1], le[2]]; x = np.abs(d[:, 0]); col = np.tile(lin('#b58867'), (len(P_), 1)); mixc = lambda c, k: col.__iadd__((lin(c) - col) * np.clip(k, 0, 1)[:, None]); hd = P_[:, 1] > yy['neck_01']
mixc('#a8694f', .5 * hd * sm(.06, .0, np.hypot(x - .045, d[:, 1] + .045)) * (d[:, 2] > -.03)); mixc('#a96a55', hd * .5 * sm(.022, .0, np.hypot(x, d[:, 1] + .035)))
mixc('#7a5a47', hd * .6 * sm(-.05, -.075, d[:, 1]) * (d[:, 2] > -.06) * (P_[:, 1] > yy['head'] - .03)); mixc('#8f5347', hd * .75 * sm(.006, .002, np.abs(d[:, 1] + .073) / 1.4) * sm(.027, .018, x) * (d[:, 2] > 0))
mixc('#6d4a3a', hd * .7 * sm(.02, .008, np.hypot((x - abs(le[0])) * .75, d[:, 1])) * (d[:, 2] > -.02)); mixc('#2c1f17', hd * .85 * sm(.0075, .0035, np.abs(d[:, 1] - .0205 - .1 * (x - .03) * (x < .04))) * sm(.008, .014, x) * sm(.056, .046, x) * (d[:, 2] > -.02))
scalp = sm(.052, .068, d[:, 1] + np.clip(-d[:, 2] - .035, 0, .1) * 1.15); mixc('#2b2019', hd * .92 * scalp); col *= (1 - .3 * np.clip(-N_[:, 1], 0, 1))[:, None]
E = [f for k in ('helper-l-eye', 'helper-r-eye') for f in G[k]]; PE, XE, FE = compact(Q, WG, E); XE[:] = 0; XE[:, o['head']] = 1; ce = np.tile(lin('#cfc8c0'), (len(PE), 1)); r = np.hypot(np.abs(PE[:, 0]) - abs(le[0]), PE[:, 1] - le[1]); fr = PE[:, 2] > le[2]; ce[(r < .0062) & fr] = lin('#3b2c20'); ce[(r < .003) & fr] = lin('#050505')
n = len(P_); pack('peau', np.vstack([P_, PE]), np.vstack([X_, XE]), F + [[a + n for a in f] for f in FE], np.vstack([col, ce]))
# vêtements taillés sur l'enveloppe « tights »
PT, XT, FT = compact(Q, WG, G['helper-tights']); PT, XT, FT = catmull(PT, XT, FT); NT = normales(PT, FT); dT = XT.argmax(1); y = PT[:, 1]; hip, kn, an, sh, el, wr = yy['thigh_l'], yy['calf_l'], yy['foot_l'], yy['upperarm_l'], yy['lowerarm_l'], yy['hand_l']
armv = np.isin(dT, [o[k] for k in ('shL', 'elL', 'haL', 'shR', 'elR', 'haR')]); legs = ~armv
def piece(nom, keep, off, F=FT):
    f = [q for q in F if all(keep[a] for a in q)]; P, X, f = compact(PT + NT * off[:, None], XT, f); pack(nom, ourlet(P, f), X, f)
w = plis(PT, np.array([.8, 1.5, .8])); bosse = lambda c, r: np.exp(-((y - c) / r) ** 2)
sleeve = .011 + .006 * bosse(el, .09) + .005 * bosse(wr + .05, .04); body = .016 + .012 * bosse(hip + .12, .07); ov = np.where(armv, sleeve + w * (.0035 + .005 * bosse(el, .1)), body + w * (.004 + .004 * bosse(hip + .12, .12)))
piece('veste', armv | (y > hip - .13), ov)
op = .014 + .012 * bosse(an + .2, .05) + .008 * bosse(kn, .1) + w * (.004 + .006 * bosse(kn, .1) + .006 * bosse(an + .2, .06)) - .004 * (y > hip); piece('pantalon', legs & (y > an + .1) & (y < hip + .16), op)
piece('bottes', legs & (y < an + .16), .009 + .004 * bosse(an + .15, .02) + .006 * (y < .035))
# gilet sans manches
tors = (np.abs(PT[:, 0]) < abs(JP['upperarm_l'][0]) - .012) & legs; piece('gilet', tors & (y > hip + .1) & (y < yy['neck_01'] + .015), .034 + .004 * w * 0 + .006 * bosse(hip + .16, .05))
# pan de manteau
PS, XS, FS = compact(Q, WG, G['helper-skirt']); PS, XS, FS = catmull(PS, XS, FS); NS = normales(PS, FS); k = (PS[:, 1] > kn + .07) & (PS[:, 1] < hip + .1); f = [q for q in FS if all(k[a] for a in q)]; P2, X2, f = compact(PS + NS * (.022 + .008 * plis(PS, np.array([1.3, .15, 1.3])))[:, None], XS, f); L = X2[:, o['root']] + .45; X2 = X2 * .55; X2[:, o['root']] = L; pack('pan', ourlet(P2, f), X2, f)
hv = Q[[i for i in range(13380) if dom[i] == o['head'] and Q[i, 1] > yy['head'] + .03]]
jo = {k: JP[a].round(4).tolist() for k, a in dict(torso='spine_02', head='head', shL='upperarm_l', elL='lowerarm_l', haL='hand_l', shR='upperarm_r', elR='lowerarm_r', haR='hand_r', hipL='thigh_l', knL='calf_l', ftL='foot_l', hipR='thigh_r', knR='calf_r', ftR='foot_r').items()}; jo['root'] = [0, 0, 0]
H_ = dict(os=OS, j=jo, crane=[hv.min(0).round(4).tolist(), hv.max(0).round(4).tolist()], oeil=le.round(4).tolist(), parts=parts)
s = open(SRC).read().rstrip() + '\n// Corps humain : outils/humain.py, MakeHuman / MPFB2, CC0\nASSETS.humain = ' + json.dumps(H_, separators=(',', ':')) + ';\n'; open(OUT, 'w').write(s); print(round(len(s) / 1e6, 2), 'Mo', H_['crane'], H_['oeil'])
