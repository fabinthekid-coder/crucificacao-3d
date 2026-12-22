from pathlib import Path
import pickle
import numpy as np
import fast_simplification as fs
from scipy import ndimage as nd
from scipy.spatial import cKDTree, Delaunay
from skimage.measure import marching_cubes

S = str(Path(__file__).resolve().parent) + "/trabalho/"
parts, SEG, J, NAIL = pickle.load(open(S + "skinned2.pkl", "rb"))
parts = [p for p in parts if p.get("tag") != "pul"]
B = {p["en"]: p for p in parts}


def samp(p, d=0.002):
    v = p["v"]
    f = p["f"]
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    o = [v]
    n = np.ceil(np.maximum(np.linalg.norm(b - a, axis=1), np.linalg.norm(c - a, axis=1)).max() / d).astype(
        int
    )
    n = min(max(n, 2), 14)
    for i in range(n + 1):
        for j in range(n + 1 - i):
            o.append(a + (b - a) * i / n + (c - a) * j / n)
    q = np.vstack(o)
    return q[np.unique(np.round(q / 0.0018).astype(int), axis=0, return_index=True)[1]]


h = 0.0025
HV = [
    "Wall of ventricle",
    "Wall of left atrium",
    "Wall of right atrium",
    "Pericardial sac",
    "Trachea",
    "Esophagus",
]
wall = np.vstack(
    [
        samp(p)
        for p in parts
        if (
            p["layer"] == "osso"
            and ("rib" in p["en"].lower() or "sternum" in p["en"].lower() or "costal" in p["en"].lower())
        )
        or "ntercostal" in p["en"]
    ]
)
ver = np.vstack(
    [samp(p) for p in parts if p["layer"] == "osso" and "thoracic vertebra" in p["en"].lower()]
    + [samp(B[k]) for k in HV]
    + [
        samp(p)
        for p in parts
        if p["layer"] in ("art", "vei")
        and any(
            k in p["en"].lower()
            for k in ("aort", "vena cava", "pulmonary trunk", "brachiocephalic", "subclavian")
        )
    ]
)
dia = samp(B["Diaphragm"], 0.0015)
per = Delaunay(B["Pericardial sac"]["v"])
for s, Sd in (("right", "Right"), ("left", "Left")):
    t = samp(B[Sd + " lung"], 0.0015)
    g = -1 if s == "right" else 1
    lo = np.array([-0.14 if g < 0 else -0.012, 1.07, -0.115])
    hi = np.array([0.012 if g < 0 else 0.15, 1.47, 0.115])
    n = ((hi - lo) / h).astype(int)
    G = np.stack(np.meshgrid(*[lo[k] + h * np.arange(n[k]) for k in range(3)], indexing="ij"), -1)
    P = G.reshape(-1, 3)
    d = cKDTree(t).query(P, distance_upper_bound=0.05)[0].reshape(n)
    m = np.isfinite(d) & (d < 0.032)
    m = (
        nd.distance_transform_edt(np.pad(m, 1))[1:-1, 1:-1, 1:-1] * h > 0.021
    )  # fecho morfológico, folga de ~11 mm
    # perfil interno da caixa torácica por nível
    c = t.mean(0)
    th = np.arctan2(P[:, 2] - c[2], P[:, 0] - c[0]).reshape(n)
    r = np.hypot(P[:, 0] - c[0], P[:, 2] - c[2]).reshape(n)
    ok = np.zeros(n, bool)
    A = 48
    prof = np.full((n[1], A), np.nan)
    for j in range(n[1]):
        y = lo[1] + j * h
        w = wall[(abs(wall[:, 1] - y) < 0.009) & ((wall[:, 0] * g) > -0.01)]
        if len(w) < 30:
            continue
        a = ((np.arctan2(w[:, 2] - c[2], w[:, 0] - c[0]) + np.pi) / (2 * np.pi) * A).astype(int) % A
        R = np.hypot(w[:, 0] - c[0], w[:, 2] - c[2])
        for k in np.unique(a):
            prof[j, k] = np.percentile(R[a == k], 4)
    # ápice: limita acima da 1.a costela
    fill = np.where(np.isnan(prof), 0.2, prof)
    fill = nd.minimum_filter(fill, (3, 1))
    fill = nd.gaussian_filter(fill, (1.5, 0.8), mode=("nearest", "wrap"))
    jj = np.arange(n[1])[None, :, None]
    k = ((th + np.pi) / (2 * np.pi) * A).astype(int) % A
    ok = r < fill[np.broadcast_to(jj, n), k] - 0.002
    dv = cKDTree(ver).query(P, distance_upper_bound=0.004)[0].reshape(n)
    dd = cKDTree(dia).query(P, distance_upper_bound=0.0035)[0].reshape(n)
    top = np.full((n[0], n[2]), -9.0)
    q = ((dia - lo) / h).round().astype(int)
    q = q[(q >= 0).all(1) & (q < n).all(1)]
    np.maximum.at(top, (q[:, 0], q[:, 2]), lo[1] + q[:, 1] * h)
    top = nd.grey_closing(top, 7)
    ab = G[..., 1] > top[:, None, :] + 0.0025
    inn = (per.find_simplex(P) >= 0).reshape(n)
    liv = cKDTree(samp(B["Liver"])).query(P, distance_upper_bound=0.004)[0].reshape(n)
    m = m & ok & ~np.isfinite(dv) & ~np.isfinite(dd) & ab & ~inn & ~np.isfinite(liv)
    m = nd.binary_opening(m, iterations=2)
    l, _ = nd.label(m)
    m = l == np.bincount(l.ravel())[1:].argmax() + 1
    m = nd.binary_fill_holes(m)
    vol = m.sum() * h**3 * 1000
    V, F, _, _ = marching_cubes(nd.gaussian_filter(np.pad(m, 2).astype(float), 1.1), 0.5)
    V = (V - 2) * h + lo
    V, F = fs.simplify(
        V.astype(np.float32), F.astype(np.int32)[:, ::1], target_reduction=max(0, 1 - 4200 / len(F))
    )
    a, b, cc = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    vv = np.einsum("ij,ij->i", a, np.cross(b, cc)).sum() / 6
    if vv < 0:
        F = F[:, ::-1]
    print(
        s,
        "vol L %.2f" % vol,
        V.min(0).round(3),
        V.max(0).round(3),
        len(F),
        "folga média à parede mm",
        np.percentile(cKDTree(wall).query(V)[0] * 1000, [1, 10, 50]).round(1),
    )
    W = np.zeros((len(V), len(SEG)), np.float32)
    W[:, SEG.index("thorax")] = 1
    parts.append(
        dict(
            en=Sd + " lung surface",
            pt="Pulmão " + ("direito" if g < 0 else "esquerdo"),
            layer="pul",
            v=V.astype(float),
            f=F,
            src="recon",
            W=W,
            tag="pul",
        )
    )
    B[Sd + " lung"]["pt"] = "Árvore brônquica " + ("direita" if g < 0 else "esquerda")
    B[Sd + " lung"]["name0"] = 1
for s in ("Right", "Left"):
    B[s + " lung"]["en"] = s + " bronchial tree"
pickle.dump((parts, SEG, J, NAIL), open(S + "skinned3.pkl", "wb"))
