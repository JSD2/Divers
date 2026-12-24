#!/usr/bin/env python3
"""Mains gantées et avant-bras de la vue subjective, posés sur le fusil. Source : MakeHuman / MPFB2 (CC0).
Usage : python3 -I mains.py <anny/data/mpfb2> <fusil.json> <sortie.js>   (fusil.json : sommets du fusil dans son repère de jeu)"""
import sys, json, gzip, base64
import numpy as np
D, FUS, OUT = sys.argv[1:4]
V = []; G = {}; g = None
for l in open(D + '/3dobjs/base.obj'):
    if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): g = l.split()[1]
    elif l.startswith('f '): G.setdefault(g, []).append([int(x.split('/')[0]) - 1 for x in l.split()[1:]])
V = np.array(V)
for n, k in (('macrodetails/caucasian-male-young', 1), ('macrodetails/universal-male-young-averagemuscle-averageweight', .6), ('macrodetails/universal-male-young-maxmuscle-averageweight', .4)):
    for l in gzip.open(f'{D}/targets/{n}.target.gz', 'rt'):
        p = l.split()
        if len(p) == 4 and p[0] != '#': V[int(p[0])] += k * np.array([float(x) for x in p[1:]])
J = {k: V[sorted({a for f in v for a in f})].mean(0) for k, v in G.items() if k.startswith('joint')}
rig = json.load(open(D + '/rigs/standard/rig.game_engine.json')); W = json.load(open(D + '/rigs/standard/weights.game_engine.json'))['weights']; names = list(rig); ix = {n: i for i, n in enumerate(names)}
M = np.zeros((len(V), len(names)))
for i, n in enumerate(names):
    for v, w in W.get(n, []): M[v, i] = w
M /= np.maximum(M.sum(1, keepdims=True), 1e-9)
b_ = V[sorted({a for f in G['body'] for a in f})]; S = 1.8 / (b_[:, 1].max() - b_[:, 1].min()); V = V * S; J = {k: v * S for k, v in J.items()}
def bout(b, e):
    c = rig[b][e]
    if 'cube_name' in c: return J[c['cube_name']].copy()
    if 'vertex_index' in c: return V[c['vertex_index']].copy()
    if 'vertex_indices' in c: return V[c['vertex_indices']].mean(0)
    d = c['default_position']; return np.array([d[0], d[2], -d[1]]) * 10 * S
unit = lambda a: np.asarray(a, float) / np.linalg.norm(a)
def axe(a, t):
    a = unit(a); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
# ---- encombrement du fusil : section par tranches de 5 mm
F = json.load(open(FUS)); noms = F.pop('noms'); corps = [v for k, v in F.items() if k.startswith('3_')][0]
fp = np.array(corps['p']).reshape(-1, 3); fi = np.array(corps['i']).reshape(-1, 3); rs = np.random.RandomState(1); T = fp[fi]; ar = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1); c = rs.choice(len(T), 260000, p=ar / ar.sum()); u, v = rs.rand(2, 260000); q = u + v > 1; u[q], v[q] = 1 - u[q], 1 - v[q]
PF = T[c, 0] + u[:, None] * (T[c, 1] - T[c, 0]) + v[:, None] * (T[c, 2] - T[c, 0])
vox = {}; h = .003
from collections import defaultdict
occ = set(); cols = defaultdict(list)
for p in PF: cols[(int(np.floor(p[2] / .004)), int(np.floor(p[1] / .004)))].append(p[0])
ext = {k: (min(x), max(x)) for k, x in cols.items()}
def dedans(P, m):  # sommets enfoncés de plus de m dans le fusil
    n = 0
    for p in P:
        e = ext.get((int(np.floor(p[2] / .004)), int(np.floor(p[1] / .004))))
        if e and e[0] + m < p[0] < e[1] - m: n += 1
    return n
def normales(P, F):
    N = np.zeros_like(P)
    for f in F:
        for j in range(1, len(f) - 1):
            c = np.cross(P[f[j]] - P[f[0]], P[f[j + 1]] - P[f[0]])
            for a in (f[0], f[j], f[j + 1]): N[a] += c
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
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
lisse = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
DOIGTS = ['index', 'middle', 'ring', 'pinky']
def main(c, pose):
    n = lambda k: k + '_' + c; H = {b: bout(b, 'head') for b in names if b.endswith('_' + c)}; H['bout'] = 0
    w0 = H[n('hand')]; f0 = unit(H[n('middle_01')] - w0); t0 = H[n('index_01')] - H[n('pinky_01')]; t0 = unit(t0 - f0 * (t0 @ f0)); n0 = np.cross(f0, t0)
    # la paume regarde du côté où se replient les bouts de doigts
    if n0 @ (bout(n('middle_03'), 'tail') - H[n('middle_01')]) < 0: n0 = -n0
    f1 = unit(pose['doigts']); n1 = np.array(pose['paume'], float); n1 = unit(n1 - f1 * (n1 @ f1)); t1 = np.cross(n1, f1) if np.cross(n0, f0) @ t0 > 0 else np.cross(f1, n1)
    R0 = np.column_stack([f1, n1, t1]) @ np.column_stack([f0, n0, t0]).T; p0 = np.array(pose['poignet'], float)
    bras = unit(pose['bras']); a0 = unit(H[n('lowerarm')] - w0)
    # avant-bras : direction imposée, torsion partagée avec la main
    a1 = R0 @ a0; x = np.cross(a1, bras); Ra = axe(x, np.arctan2(np.linalg.norm(x), a1 @ bras)) @ R0
    curl = np.cross(f0, n0); ang = {n(d + '_0' + str(i)): 0. for d in DOIGTS for i in (1, 2, 3)}
    par = {n('hand'): None}
    for d in DOIGTS + ['thumb']:
        for i in (1, 2, 3): par[n(f'{d}_0{i}')] = n(f'{d}_0{i-1}') if i > 1 else n('hand')
    def rot():
        R = {n('hand'): R0, n('lowerarm'): Ra}; P = {n('hand'): p0, n('lowerarm'): p0 + Ra @ (H[n('lowerarm')] - w0)}
        for d in DOIGTS + ['thumb']:
            for i in (1, 2, 3):
                b = n(f'{d}_0{i}'); q = par[b]; L = np.eye(3)
                if d == 'thumb':
                    e = pose['pouce'][i - 1]; dirp = unit((H.get(n(f'thumb_0{i+1}')) if i < 3 else bout(b, 'tail')) - H[b]); ax = unit(np.cross(dirp, n0)); L = axe(ax, e[0]) @ axe(n0, e[1])
                else:
                    if i == 1: L = axe(n0, pose['ecart'][DOIGTS.index(d)])
                    L = L @ axe(curl, ang[b])
                R[b] = R[q] @ L; P[b] = P[q] + R[q] @ (H[b] - H[q])
        return R, P
    os_ = [n('lowerarm'), n('hand')] + [n(f'{d}_0{i}') for d in DOIGTS + ['thumb'] for i in (1, 2, 3)]; ii = [ix[b] for b in os_]
    def deforme(P, X):
        R, Q = rot(); O = np.zeros_like(P); s = X[:, ii].sum(1); 
        for b, i in zip(os_, ii): O += X[:, i:i + 1] * ((P - H[b]) @ R[b].T + Q[b])
        return O / np.maximum(s, 1e-9)[:, None]
    ux = -a0; along = lambda P: (P - w0) @ ux  # >0 vers les doigts
    keep = (M[:, ii].sum(1) > .5) & (along(V) > -.13)
    f = [q for q in G['body'] if all(keep[a] for a in q)]; P, X, f = compact(V, M, f); P, X, f = catmull(P, X, f)
    N = normales(P, f); s = along(P); P = P + N * (.0013 + .0042 * lisse(-.01, -.04, s) - .003 * lisse(-.075, -.09, s))[:, None]
    # fermeture phalange par phalange jusqu'au contact
    main_ = X[:, ix[n('hand')]]
    for k, d in enumerate(DOIGTS):
        for i in (1, 2, 3):
            b = n(f'{d}_0{i}'); sel = X[:, [ix[n(f'{d}_0{j}')] for j in range(i, 4)]].sum(1) > .6; own = X[sel]; lim = pose['max'][k][i - 1]; a = pose['min'][k][i - 1]
            while a < lim:
                ang[b] = a + .06
                if dedans(deforme(P[sel], own), .0015) > 3: break
                a += .06
            ang[b] = a
    print(c, {k: round(v, 2) for k, v in ang.items()})
    Y = deforme(P, X); NY = normales(Y, f); R, Q = rot(); print('bouts', {d: (Q[n(d + '_03')]).round(3).tolist() for d in DOIGTS + ['thumb']}, 'enfoncés', dedans(Y, .003), 'coude', Q[n('lowerarm')].round(3))
    # dos en tissu, paume, pouce et patte de serrage en cuir : champ continu, la limite (0,5) et sa couture sont tracées dans le matériau
    dosp = N @ n0; g = .5 + (dosp + .12) * 1.6
    pb = X[:, [ix[n('thumb_0' + str(i))] for i in (1, 2, 3)]].sum(1); g = np.maximum(g, .5 + (pb - .5) * .7); g = np.clip(np.maximum(np.minimum(g, .5 + (s + .034) / .012), .5 + (.0095 - np.abs(s + .05)) / .012), 0, 1)
    fing = X[:, [ix[n(f'{d}_0{i}')] for d in DOIGTS for i in (1, 2, 3)]].sum(1); pliure = np.exp(-((fing - .5) / .2) ** 2) * (dosp > 0)
    col = np.ones((len(Y), 3)) * (1 - .25 * pliure)[:, None]; col[:, 1] = g; Y = Y + NY * (.0008 * lisse(.45, .6, g))[:, None]
    gant = (Y, NY, col, f)
    # manche, prise sur l'enveloppe des vêtements
    X2 = M; k2 = (M[:, ii].sum(1) > .55) & (along(V) < -.03) & (M[:, ix[n('lowerarm')]] + M[:, ix[n('hand')]] > .55); f2 = [q for q in G['helper-tights'] if all(k2[a] for a in q)]; P2, X2, f2 = compact(V, M, f2)
    for _ in range(2): P2, X2, f2 = catmull(P2, X2, f2)
    N2 = normales(P2, f2); s2 = along(P2); an = np.arctan2((P2 - w0) @ n0, (P2 - w0) @ t0); r2 = np.random.RandomState(7)
    pli = np.sin(s2 * 150 + 1.3 * np.sin(an * 2 + 1) + 2 * np.sin(s2 * 40)) * .5 + np.sin(s2 * 85 - an * 3) * .5 + .4 * np.sin(s2 * 260 + an * 2); fr = .45 + .55 * lisse(-.2, -.06, s2)
    bord = lisse(-.078, -.07, s2); P2 = P2 + N2 * (.0125 + .0035 * pli * fr * (1 - bord) + .0022 * bord)[:, None]; Y2 = deforme(P2, X2); NY2 = normales(Y2, f2)
    c2 = np.ones((len(Y2), 3)) * (1 - .22 * lisse(.0, -1.2, pli) * fr - .35 * lisse(.0016, .0006, np.abs(s2 + .071)))[:, None]
    return dict(gant=gant, manche=(Y2, NY2, c2, f2))
def ombre(P, N, obst):  # occlusion par disques, entre la main, la manche et le fusil
    O, ON, A = obst; o = np.zeros(len(P))
    for i in range(0, len(P), 400):
        d = O[None] - P[i:i + 400, None]; r2 = (d ** 2).sum(2) + 1e-7; r = np.sqrt(r2); ce = np.clip((d * N[i:i + 400, None]).sum(2) / r - .05, 0, 1); cs = np.clip((d * ON[None]).sum(2) / r * -1 * -1, -1, 1); o[i:i + 400] = (ce * np.abs(cs) * A[None] / (np.pi * r2 + A[None]) * np.exp(-r / .05)).sum(1)
    return np.clip(1 - 1.15 * o, .22, 1)
# prise : poignet (m), direction des doigts, de la paume et de l'avant-bras, écart, pouce, flexion mini et maxi des phalanges
POSES = {"r": {"poignet": [0.045, 0.01, 0.18], "doigts": [-0.1, -0.52, -0.82], "paume": [-1, -0.1, 0.05], "bras": [0.45, -0.42, 0.78], "ecart": [-0.04, 0.04, 0.02, 0.0], "pouce": [[0.75, -0.1], [0.45, 0], [0.4, 0]], "min": [[0.1, 0.1, 0.05], [0.35, 0.5, 0.3], [0.45, 0.5, 0.3], [0.5, 0.5, 0.3]], "max": [[0.4, 0.35, 0.35], [1.35, 1.3, 0.8], [1.4, 1.1, 0.7], [1.45, 1.0, 0.7]]}, "l": {"poignet": [-0.058, -0.072, -0.115], "doigts": [0.62, 0.1, -0.76], "paume": [-0.05, 1, 0.05], "bras": [-0.45, -0.58, 0.7], "ecart": [-0.04, 0, 0.03, 0.08], "pouce": [[0.1, 0.1], [0.2, 0], [0.25, 0]], "min": [[0.05, 0.1, 0.1], [0.05, 0.1, 0.1], [0.05, 0.1, 0.1], [0.05, 0.1, 0.1]], "max": [[1.2, 1.5, 1.0], [1.2, 1.5, 1.0], [1.2, 0.9, 0.6], [1.1, 0.7, 0.5]]}}
ff = np.array(corps['p']).reshape(-1, 3); nf = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); aa = np.linalg.norm(nf, axis=1) / 2; proche = (T.mean(1)[:, 2] > -.35) & (T.mean(1)[:, 2] < .35); of = (T.mean(1)[proche], (nf / np.maximum(aa * 2, 1e-12)[:, None])[proche], aa[proche])
res = {}
b64 = lambda a, t: base64.b64encode(np.asarray(a).astype(t).tobytes()).decode()
for c in 'rl':
    m = main(c, POSES[c]); tout = [of]
    for Y, N, col, f in m.values():
        q = np.array([[a[0], a[1], a[2], a[-1]] for a in f]); e1 = Y[q[:, 2]] - Y[q[:, 0]]; e2 = Y[q[:, 3]] - Y[q[:, 1]]; cr = np.cross(e1, e2); A = np.linalg.norm(cr, axis=1) / 2; tout.append((Y[q].mean(1), cr / np.maximum(2 * A, 1e-12)[:, None], A))
    obst = tuple(np.concatenate([t[i] for t in tout]) for i in range(3)); res[c] = {}
    for k, (Y, N, col, f) in m.items():
        ao = ombre(Y, N, obst); cu = col[:, 1].copy(); col = np.clip(col * ao[:, None], 0, 1); tr = np.array([t for a in f for t in ([a[0], a[1], a[2]], [a[0], a[2], a[3]])])
        res[c][k] = dict(v=len(Y), k=40000, p=b64(np.round(Y * 40000), '<i2'), n=b64(np.round(N * 127), 'i1'), c=b64(np.round(np.sqrt(col[:, 0]) * 255), 'u1'), i=b64(tr.ravel(), '<u2'), **({'m': b64(np.round(cu * 255), 'u1')} if k == 'gant' else {})); print(c, k, len(Y), len(tr), 'ombre', ao.min().round(2), ao.mean().round(2), Y.min(0).round(3), Y.max(0).round(3))
s = '// Mains gantées : outils/mains.py, MakeHuman / MPFB2, CC0\nASSETS.mains = ' + json.dumps(res, separators=(',', ':')) + ';\n'; open(OUT, 'w').write(s); print(round(len(s) / 1e6, 2), 'Mo')
