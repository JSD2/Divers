#!/usr/bin/env python3
"""Mains gantées et avant-bras de la vue subjective, posés sur le fusil. Source : MakeHuman / MPFB2 (CC0).
Usage : python3 -I mains.py <anny/data/mpfb2> <fusil.json> <sortie.js> [dossier où scipy est installé]   (fusil.json : sommets du fusil dans son repère de jeu)
La prise est calculée : on cherche la pose où paume, pulpes et pouce touchent le fusil sans le traverser ni se croiser."""
import os, sys, json, gzip, base64
os.environ.setdefault('OMP_NUM_THREADS', '1'); os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
from multiprocessing import Pool
sys.path += sys.argv[4:5]
import numpy as np
from scipy.ndimage import distance_transform_edt, map_coordinates, binary_closing
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation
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
# distance signée au fusil, sur une grille de 2,5 mm (chaque ligne en x est remplie entre ses bords)
PAS = .0025; LO = np.array([-.12, -.22, -.42]); DIM = np.array([96, 140, 340]); occ = np.zeros(DIM, bool)
for k_, q in F.items():
    if k_.startswith('3_'): PT = PF
    else: PT = np.array(q['p']).reshape(-1, 3)
    if PT[:, 1].min() > .03: continue
    g_ = np.floor((PT - LO) / PAS).astype(int); g_ = g_[((g_ >= 0) & (g_ < DIM)).all(1)]; lig = {}
    for a, b, c_ in g_:
        e = lig.get((b, c_)); lig[b, c_] = (min(a, e[0]), max(a, e[1])) if e else (a, a)
    if k_.startswith('3_'):
        for (b, c_), (a0_, a1_) in lig.items(): occ[a0_:a1_ + 1, b, c_] = True
SD = (distance_transform_edt(~occ) - distance_transform_edt(occ)) * PAS
def sdf(P): return map_coordinates(SD, ((P - LO) / PAS - .5).T, order=1, mode='nearest')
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
def main(c, pose, essai=0, x_=None):
    n = lambda k: k + '_' + c; H = {b: bout(b, 'head') for b in names if b.endswith('_' + c)}
    w0 = H[n('hand')]; f0 = unit(H[n('middle_01')] - w0); t0 = H[n('index_01')] - H[n('pinky_01')]; t0 = unit(t0 - f0 * (t0 @ f0)); n0 = np.cross(f0, t0)
    if n0 @ (bout(n('middle_03'), 'tail') - H[n('middle_01')]) < 0: n0 = -n0  # la paume regarde du côté où se replient les bouts de doigts
    f1 = unit(pose['doigts']); n1 = np.array(pose['paume'], float); n1 = unit(n1 - f1 * (n1 @ f1)); t1 = np.cross(n1, f1) if np.cross(n0, f0) @ t0 > 0 else np.cross(f1, n1)
    Ri = np.column_stack([f1, n1, t1]) @ np.column_stack([f0, n0, t0]).T; a0 = unit(H[n('lowerarm')] - w0); bras = unit(pose['bras'])
    TOUS = DOIGTS + ['thumb']; CH = {d: [H[n(f'{d}_0{i}')] for i in (1, 2, 3)] + [bout(n(d + '_03'), 'tail')] for d in TOUS}
    def flexion(d):
        a, b = CH[d][0], CH[d][3]; e = unit(b - a); m = n0 if d != 'thumb' else unit(n0 * pose.get('oppo', .55) + (CH['pinky'][0] - CH['index'][0]) / np.linalg.norm(CH['pinky'][0] - CH['index'][0])); m = unit(m - e * (m @ e)); return unit(np.cross(e, m)), m
    FX = {d: flexion(d) for d in TOUS}
    os_ = [n('lowerarm'), n('hand')] + [n(f'{d}_0{i}') for d in TOUS for i in (1, 2, 3)]; ii = [ix[b] for b in os_]
    def rot(x):  # x : translation, rotation, 4 doigts (flexion, écart, flexion, flexion), pouce (3 + 2)
        R0 = axe(x[3:6], np.linalg.norm(x[3:6])) @ Ri if np.linalg.norm(x[3:6]) > 1e-9 else Ri; p0 = np.array(pose['poignet']) + x[:3]
        a1 = R0 @ a0; k = np.cross(a1, bras); Ra = axe(k, np.arctan2(np.linalg.norm(k), a1 @ bras)) @ R0; R = [Ra, R0]; Q = [p0 + Ra @ (H[n('lowerarm')] - w0), p0]
        for j, d in enumerate(TOUS):
            r, o, h = R0, p0, w0
            for i in range(3):
                if d == 'thumb': L = (axe(x[22:25], np.linalg.norm(x[22:25])) if np.linalg.norm(x[22:25]) > 1e-9 else np.eye(3)) if i == 0 else axe(FX[d][0], x[24 + i])
                else: L = axe(n0, x[7 + 4 * j]) @ axe(FX[d][0], x[6 + 4 * j]) if i == 0 else axe(FX[d][0], x[7 + 4 * j + i])
                o = o + r @ (CH[d][i] - h); r = r @ L; h = CH[d][i]; R.append(r); Q.append(o)
        return np.array(R), np.array(Q)
    HH = np.array([H[b] for b in os_])
    def deforme(P, X, RQ):
        R, Q = RQ; w = X[:, ii]; w = w / np.maximum(w.sum(1, keepdims=True), 1e-9); T_ = Q - np.einsum('bki,bi->bk', R, HH); A = (w @ R.reshape(len(R), 9)).reshape(-1, 3, 3); return np.einsum('vki,vi->vk', A, P) + w @ T_
    ux = -a0; along = lambda P: (P - w0) @ ux  # >0 vers les doigts
    keep = (M[:, ii].sum(1) > .5) & (along(V) > -.13)
    f = [q for q in G['body'] if all(keep[a] for a in q)]; P, X, f = compact(V, M, f); P0, X0, f0_ = catmull(P, X, f); N0 = normales(P0, f0_)
    # repère de doigt au repos : u = 1, 2, 3 aux articulations, 4 au bout ; dos et côté en mètres
    def repere(P, X):
        wd = np.array([X[:, [ix[n(f'{d}_0{i}')] for i in (1, 2, 3)]].sum(1) for d in TOUS]); U = np.zeros(len(P)); Do = np.zeros(len(P)); La = np.zeros(len(P)); L1 = np.zeros(len(P)); D_ = np.zeros(len(P), int); best = np.full(len(P), 1e9)
        for j, d in enumerate(TOUS):
            pts = [w0 if d != 'thumb' else CH[d][0] - (CH[d][1] - CH[d][0])] + CH[d]; lg = [np.linalg.norm(b - a) for a, b in zip(pts, pts[1:])]
            for i in range(4):
                e = (pts[i + 1] - pts[i]) / lg[i]; t = (P - pts[i]) @ e / lg[i]; tc = np.clip(t, 0 if i else -9, 1 if i < 3 else 9); o = P - pts[i] - e * (tc * lg[i])[:, None]; dd = np.linalg.norm(o, axis=1) + .05 * (1 - wd[j])
                m = FX[d][1]; m = unit(m - e * (m @ e)); l = np.cross(e, m); k = dd < best; best[k] = dd[k]; U[k] = i + tc[k]; Do[k] = -(o @ m)[k]; La[k] = (o @ l)[k]; D_[k] = j; L1[k] = ((tc - 0) * lg[i] + sum(lg[1:i]) - (lg[0] if i == 0 else 0))[k]
        return U, Do, La, L1, D_, wd
    U, Do, La, L1, Di, wd = repere(P0, X0); isf = wd.max(0) > .5; jf = wd.argmax(0)
    # ---- recherche de la prise
    dedansF = N0 @ n0; pulpe = [np.where(isf & (jf == j) & ((N0 @ FX[d][1]) > .75) & (U > (1.25 if j < 4 else 2.2)))[0] for j, d in enumerate(TOUS)]
    paume = np.where(~isf & (dedansF > .8) & (along(P0) > .015))[0]; tous = np.where(along(P0) > -.02)[0][::4]
    seg = [(j, i) for j in range(5) for i in range(3)]; ray = np.array([[.0098, .0088, .0078], [.0098, .0088, .0078], [.0092, .0083, .0075], [.0083, .0073, .0066], [.0125, .0108, .0095]])
    FL = np.array(pose['flex'], float).ravel(); xr = np.concatenate([np.zeros(6), FL, pose['pouce']]); act = pose['contact']; subs = [q[:: max(1, len(q) // 14)] for q in pulpe]; pm = paume[:: max(1, len(paume) // 40)]
    sel = np.concatenate([tous, *subs, pm]); lim = np.cumsum([len(tous)] + [len(q) for q in subs]); Ps, Xs = P0[sel], X0[sel]
    bas = np.concatenate([[-.05] * 3, [-pose['tour']] * 3] + [[-.15, -.22, .05, .03]] * 4 + [[-1.3] * 3, [-.25, -.35]]); hau = np.concatenate([[.05] * 3, [pose['tour']] * 3] + [[1.5, .22, 1.75, 1.1]] * 4 + [[1.3] * 3, [.9, 1.1]])
    sig = np.concatenate([[.03] * 3, [.45] * 3] + [[.6, .12, .6, .45]] * 4 + [[.55] * 3, [.5, .5]])
    def cout(x):
        R, Q = RQ = rot(x); Y = deforme(Ps, Xs, RQ); d = sdf(Y); e = [np.maximum(.0005 - d[:lim[0]], 0) * 330, (x - xr) / sig * .55]
        for j in range(5): q = d[lim[j]:lim[j + 1]]; e.append(np.clip(q - .001, -.004, .03) * 1000 * act[j] / np.sqrt(len(q)) * .45)
        q = d[lim[5]:]; e.append(np.clip(q - .001, -.004, .025) * 1000 * act[5] / np.sqrt(len(q)) * .6)
        # doigts entre eux : trois points par phalange
        C = []; r_ = []; id_ = []
        for k, (j, i) in enumerate(seg):
            a = Q[2 + k]; b = a + R[2 + k] @ (CH[TOUS[j]][i + 1] - CH[TOUS[j]][i])
            for t in (.2, .55, .9): C.append(a + (b - a) * t); r_.append(ray[j, i]); id_.append(j)
        C = np.array(C); r_ = np.array(r_); id_ = np.array(id_); dd = np.linalg.norm(C[:, None] - C[None], axis=2); k = id_[:, None] < id_[None]; k &= ~((np.arange(45)[:, None] % 9 < 2) & (np.arange(45)[None] % 9 < 2))
        e.append((np.maximum(r_[:, None] + r_[None] - .001 - dd, 0) * 300)[k])
        # flexions voisines cohérentes, dernière phalange liée à la deuxième, poignet peu cassé
        fl = x[6:22].reshape(4, 4); e.append((fl[2:, [0, 2]] - fl[1:-1, [0, 2]]).ravel() * 1.5); e.append((fl[:, 3] - .55 * fl[:, 2]) * 1.5); e.append([max(0, np.arccos(np.clip(R[1][:, :] @ a0 @ bras, -1, 1)) - .5) * 8])
        for nom, cible, pds in pose['cibles']:
            j, i = nom; a = Q[2 + j * 3 + i]; b = a + R[2 + j * 3 + i] @ (CH[TOUS[j]][i + 1] - CH[TOUS[j]][i]); e.append((b - np.array(cible)) * pds)
        return np.concatenate([np.ravel(q) for q in e])
    best = None; rs_ = np.random.RandomState(3)
    x0s = [np.clip(xr + (rs_.randn(len(xr)) * sig * .35 if e else 0), bas + 1e-4, hau - 1e-4) for e in range(4)]
    for x0 in x0s[essai:essai + 1] if x_ is None else []:
        best = least_squares(cout, x0, bounds=(bas, hau), x_scale=sig, max_nfev=40)
    if x_ is None: return best.cost, best.x
    x = x_; RQ = rot(x); Y = deforme(P0, X0, RQ); d = sdf(Y)
    print(c, 'coût', round(.5 * float((cout(x) ** 2).sum()), 1), 'dépl', x[:6].round(3).tolist(), 'flex', x[6:22].reshape(4, 4).round(2).tolist(), 'pouce', x[22:].round(2).tolist()); print('   contact mm', [round(float(np.median(d[q])) * 1000, 1) for q in pulpe], 'paume', round(float(np.median(d[paume])) * 1000, 1), 'enfoncés >2mm', int((d[along(P0) > -.02] < -.002).sum()), 'max', round(-d.min() * 1000, 1))
    # ---- surface : mitaine (tissu, paume en cuir) et doigts nus
    P, X, f = catmull(P0, X0, f0_); N = normales(P, f); s = along(P); U, Do, La, L1, Di, wd = repere(P, X); pw = wd[4]; fw = wd[:4].max(0)
    Lp = [np.linalg.norm(CH[d][1] - CH[d][0]) for d in TOUS]; Lp = np.array(Lp)[Di]; coupe = np.where(Di == 4, L1 - Lp - .017, L1 - Lp * .60); coupe = np.where(wd.max(0) > .3, coupe, -.02)
    nu = np.clip(.5 + coupe / .02, 0, 1); dosp = N @ n0; g = .5 + (dosp + .05) * 1.5; g = np.maximum(g, .5 + (pw - .5) * .5); g = np.clip(np.maximum(np.minimum(g, .5 + (s + .034) / .012), .5 + (.0095 - np.abs(s + .05)) / .012), 0, 1)
    ep = .0016 + .0042 * lisse(-.01, -.04, s) - .003 * lisse(-.075, -.09, s) + .0006 * np.exp(-((coupe + .0022) / .0014) ** 2)
    # plis du tissu : à la racine des doigts et au poignet
    pl = .0006 * np.sin(s * 420 + 2 * np.sin(La * 160)) * np.exp(-((s + .012) / .016) ** 2)
    P = P + N * (ep * (1 - lisse(.0, .0012, coupe)) + pl + .0011 * np.exp(-((U - 1) / .16) ** 2) * (Do > .004) * (Di < 4))[:, None]
    Y = deforme(P, X, RQ); NY = normales(Y, f); deforme_ = deforme; deforme = lambda P, X: deforme_(P, X, RQ)
    col = np.column_stack([np.ones(len(Y)), g, nu, U / 5, np.clip(.5 + Do / .03, 0, 1), np.clip(.5 + La / .03, 0, 1)]); gant = (Y, NY, col, f)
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
# départ de la recherche : poignet (m), directions, flexions (racine, écart, milieu, bout) des quatre doigts, pouce, force des contacts et points à atteindre
POSES = {"r": {"poignet": [0.04, -0.045, 0.205], "doigts": [-0.15, -0.05, -1], "paume": [-1, 0.1, 0.1], "bras": [0.5, -0.55, 0.66], "flex": [[0.5, 0.05, 0.5, 0.3], [0.8, 0, 1.1, 0.6], [0.9, 0, 1.1, 0.6], [1.0, 0, 1.1, 0.6]], "pouce": [0, 0, 0, 0.3, 0.4], "contact": [0.3, 1, 1, 1, 1, 1], "cibles": [[[0, 2], [-0.004, -0.043, 0.062], 250], [[4, 2], [-0.024, -0.004, 0.105], 90]], "tour": 0.7}, "l": {"poignet": [-0.05, -0.06, -0.12], "doigts": [0.6, 0.15, -0.8], "paume": [0.1, 1, 0.1], "bras": [-0.42, -0.55, 0.72], "flex": [[0.6, 0, 0.7, 0.4], [0.7, 0, 0.8, 0.4], [0.8, 0, 0.8, 0.4], [0.9, 0, 0.8, 0.4]], "pouce": [0, 0, 0, 0.1, 0.15], "contact": [1, 1, 1, 1, 1, 1], "cibles": [[[4, 2], [-0.027, 0.006, -0.225], 150], [[1, 2], [0.027, 0.008, -0.21], 100], [[2, 2], [0.027, 0.008, -0.185], 100]], "tour": 0.4}}
ff = np.array(corps['p']).reshape(-1, 3); nf = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); aa = np.linalg.norm(nf, axis=1) / 2; proche = (T.mean(1)[:, 2] > -.35) & (T.mean(1)[:, 2] < .35); of = (T.mean(1)[proche], (nf / np.maximum(aa * 2, 1e-12)[:, None])[proche], aa[proche])
res = {}
b64 = lambda a, t: base64.b64encode(np.asarray(a).astype(t).tobytes()).decode()
def essaie(a): return main(a[0], POSES[a[0]], a[1])
def finit(a):
    c, x = a; m = main(c, POSES[c], 0, x); tout = [of]; res = {}
    for Y, N, col, f in m.values():
        q = np.array([[a[0], a[1], a[2], a[-1]] for a in f]); e1 = Y[q[:, 2]] - Y[q[:, 0]]; e2 = Y[q[:, 3]] - Y[q[:, 1]]; cr = np.cross(e1, e2); A = np.linalg.norm(cr, axis=1) / 2; tout.append((Y[q].mean(1), cr / np.maximum(2 * A, 1e-12)[:, None], A))
    obst = tuple(np.concatenate([t[i] for t in tout]) for i in range(3))
    for k, (Y, N, col, f) in m.items():
        ao = ombre(Y, N, obst); cu = col[:, 1:].copy(); col = np.clip(col[:, :1] * ao[:, None], 0, 1); tr = np.array([t for a in f for t in ([a[0], a[1], a[2]], [a[0], a[2], a[3]])])
        res[k] = dict(v=len(Y), k=40000, p=b64(np.round(Y * 40000), '<i2'), n=b64(np.round(N * 127), 'i1'), c=b64(np.round(np.sqrt(col[:, 0]) * 255), 'u1'), i=b64(tr.ravel(), '<u2'), **({'m': b64(np.round(cu[:, :2] * 255), 'u1'), 'd': b64(np.round(cu[:, 2:] * 65535), '<u2')} if k == 'gant' else {})); print(c, k, len(Y), len(tr), 'ombre', ao.min().round(2), ao.mean().round(2), Y.min(0).round(3), Y.max(0).round(3))
    return res
# quatre départs par main, on garde la meilleure prise ; puis finition
with Pool(4) as pool:
    ess = [(c, e) for c in 'rl' for e in range(4)]; r = pool.map(essaie, ess, 1); mx = [(c, min((q for q, a in zip(r, ess) if a[0] == c), key=lambda q: q[0])[1]) for c in 'rl']; res = dict(zip('rl', pool.map(finit, mx)))
s = '// Mains gantées : outils/mains.py, MakeHuman / MPFB2, CC0\nASSETS.mains = ' + json.dumps(res, separators=(',', ':')) + ';\n'; open(OUT, 'w').write(s); print(round(len(s) / 1e6, 2), 'Mo')
