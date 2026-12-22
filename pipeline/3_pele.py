from pathlib import Path
import pickle
import re
import numpy as np
from scipy import sparse
from scipy.spatial import cKDTree

S = str(Path(__file__).resolve().parent) + "/trabalho/"
parts, SEG, J, NAIL = pickle.load(open(S + "skinned.pkl", "rb"))
ID = {n: i for i, n in enumerate(SEG)}
NS = len(SEG)
print(parts[0].keys())
bones = [p for p in parts if p["layer"] == "osso" and "seg" in p]
Bp = np.vstack([p["v"] for p in bones])
Bs = np.concatenate([np.full(len(p["v"]), p["seg"]) for p in bones])
A = lambda *k: [ID[s + x] for s in "RL" for x in k]
HAND = [i for i, n in enumerate(SEG) if n[1:] == "hand" or re.match(r"[RL]f\d", n)]
ARM = A("hum", "fore") + HAND
GIR = A("clav", "scap")
LEG = A("thigh", "shank", "foot")
TR = [ID[x] for x in ("pelvis", "lumbar", "thorax", "neck", "head")]
RULE = [
    (r"(adductor|opponens|flexor brevis|abductor) pollicis", A("fore") + HAND),
    (r"hallucis", A("shank", "foot")),
    (r"pronator teres", A("hum", "fore")),
    (
        r"biceps brachii|coracobrach|triceps brachii|brachialis|(brachial|basilic|cephalic|humeral|collateral).*(vein|artery)|(vein|artery).*brach",
        A("scap", "hum", "fore") + HAND,
    ),
    (r"deltoid", A("clav", "scap", "hum")),
    (r"teres|spinatus|subscapularis", A("scap", "hum")),
    (
        r"iliocostalis|longissimus|spinalis|intercost|multifid|serratus posterior|quadratus lumb|semispin|splenius|rotator|levator.*cost|oblique|rectus abd|transversus abd",
        TR,
    ),
    (r"serratus anterior|rhomboid|levator scap", TR[2:4] + A("scap")),
    (r"trapezius", TR[2:] + GIR),
    (r"latissimus", TR[:3] + A("hum", "scap")),
    (r"pectoralis major", [ID["thorax"]] + A("clav", "hum")),
    (r"pectoralis minor", [ID["thorax"]] + A("scap")),
    (r"Loincloth", TR[:2] + A("thigh")),
]


def adj(p):
    v, f = p["v"], p["f"]
    u, inv = np.unique(np.round(v / 2e-4).astype(int), axis=0, return_inverse=True)
    inv = inv.ravel()
    n = len(u)
    e = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
    e = inv[e]
    e = np.vstack([e, e[:, ::-1]])
    M = sparse.csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n))
    M.data[:] = 1
    d = np.asarray(M.sum(1)).ravel()
    d[d == 0] = 1
    return inv, n, sparse.diags(1 / d) @ M


def smooth(p, W, k, mask=None):
    inv, n, M = adj(p)
    c = np.bincount(inv, minlength=n)
    X = np.zeros((n, NS))
    np.add.at(X, inv, W)
    X /= c[:, None]
    m = (
        np.ones(n)
        if mask is None
        else np.minimum.reduceat(mask[np.argsort(inv, kind="stable")], np.r_[0, np.cumsum(c)[:-1]])
    )
    m = (m * 0.6)[:, None]
    for _ in range(k):
        X = X * (1 - m) + (M @ X) * m
    return X[inv]


def allow(p, W, ok, rows=None):
    rows = np.ones(len(W), bool) if rows is None else rows
    m = np.zeros(NS, bool)
    m[ok] = 1
    w = W[rows] * m
    s = w.sum(1)
    b = np.isin(Bs, ok)
    t = cKDTree(Bp[b])
    bad = s < 0.25
    if bad.any():
        w[bad] = 0
        w[np.where(bad)[0], Bs[b][t.query(p["v"][rows][bad])[1]]] = 1
        s = w.sum(1)
    W[rows] = w / s[:, None]


for p in parts:
    if p["layer"] in ("osso", "org"):
        continue
    W = p["W"].astype(float)
    y = p["v"][:, 1]
    en = p["en"]
    if en == "Skin":
        nr = p["n"] if "n" in p else None
        if nr is None:
            f = p["f"]
            v = p["v"]
            fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
            nr = np.zeros_like(v)
            [np.add.at(nr, f[:, k], fn) for k in range(3)]
        hb = np.isin(Bs, HAND)
        d, j = cKDTree(Bp[hb]).query(p["v"])
        out = np.einsum("ij,ij->i", nr, p["v"] - Bp[hb][j])
        low = y < 0.90
        lab = np.where((d < 0.034) & (out > 0), 1.0, 0.0)
        inv, n, M = adj(p)
        X = np.bincount(inv, lab, n) / np.bincount(inv, minlength=n)
        for _ in range(10):
            X = 0.4 * X + 0.6 * (M @ X)
        lab = X[inv] > 0.5
        H = low & lab
        T = low & ~lab & (abs(p["v"][:, 0]) < 0.2) & (p["v"][:, 1] < 0.90)
        print("mão", H.sum(), "coxa", T.sum())
        f = p["f"]
        mix = H[f].any(1) & T[f].any(1)
        print("faces de contato removidas", mix.sum())
        p["f"] = f[~mix]
        allow(p, W, TR[:2] + LEG, T)
        allow(p, W, A("fore") + HAND, H)
        # braço x tronco: a pele do braço 'olha' para fora do osso do braço
        from scipy.sparse.csgraph import dijkstra

        zn = (y >= 0.60) & (y < 1.33) & ~H & ~T
        c0 = np.zeros((n, 3))
        np.add.at(c0, inv, p["v"])
        c0 /= np.bincount(inv, minlength=n)[:, None]
        K = (M > 0).tocoo()
        G = sparse.csr_matrix(
            (np.linalg.norm(c0[K.row] - c0[K.col], axis=1) + 1e-6, (K.row, K.col)), shape=(n, n)
        )
        ax = abs(c0[:, 0])
        yy = c0[:, 1]
        d1 = dijkstra(G, indices=np.where((ax > 0.235) & (yy > 0.93) & (yy < 1.1))[0], min_only=True)
        d2 = dijkstra(G, indices=np.where((ax < 0.115) & (yy > 0.8) & (yy < 1.3))[0], min_only=True)
        X = d2 - d1 * 0.8
        l2 = X[inv] > 0
        BR = zn & l2
        TT = zn & ~l2
        print("braço", BR.sum(), "tronco", TT.sum())
        allow(p, W, ARM, BR)
        allow(p, W, TR[:3] + LEG, TT)
        f = p["f"]
        mx = BR[f].any(1) & (TT | T)[f].any(1) & (p["v"][f][:, :, 1].max(1) < 1.27)
        p["f"] = f[~mx]
        print("faces mistas", mx.sum(), np.histogram(p["v"][f[mx]][:, :, 1], 8))
        W = smooth(p, W, 60, np.clip((y - 1.2) / 0.06, 0, 1) * np.clip((1.5 - y) / 0.05, 0, 1))
        W = smooth(p, W, 10, np.clip((y - 0.9) / 0.06, 0, 1))
        W = smooth(p, W, 8, (T | (y < 0.6)).astype(float))
    else:
        for r, ok in RULE:
            if re.search(r, en, re.I):
                allow(p, W, ok)
                break
        if p["layer"] in ("mus", "pano", "lig"):
            W = smooth(p, W, 30 if y.mean() > 0.95 and y.max() > 1.15 else 14 if p["layer"] == "pano" else 5)
        elif p["layer"] in ("art", "vei", "ner"):
            W = smooth(p, W, 40, np.clip((y - 1.12) / 0.1, 0, 1) * np.clip((1.5 - y) / 0.05, 0, 1))
            W = smooth(p, W, 3)
    p["W"] = (W / W.sum(1, keepdims=True)).astype(np.float32)
pickle.dump((parts, SEG, J, NAIL), open(S + "skinned2.pkl", "wb"))
