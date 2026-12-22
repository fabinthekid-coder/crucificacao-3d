from pathlib import Path
import pickle
import re
import numpy as np
from scipy import ndimage as nd

S = str(Path(__file__).resolve().parent) + "/trabalho/"
parts, SEG, J, NAIL = pickle.load(open(S + "skinned3.pkl", "rb"))
parts = [p for p in parts if p.get("tag") != "lat"]
B = {p["en"]: p for p in parts}
ID = {n: i for i, n in enumerate(SEG)}


def dens(p, k=4):
    v, f = p["v"], p["f"]
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    return np.vstack(
        [v] + [a + (b - a) * i / k + (c - a) * j / k for i in range(k + 1) for j in range(k + 1 - i)]
    )


ver = {}
for p in parts:
    if p["layer"] == "osso" and re.search("vertebra", p["en"], re.I):
        ver[p["en"]] = p["v"][np.argmin(p["v"][:, 2] - 0 * p["v"][:, 1])]
sp = np.array(sorted([v for v in ver.values() if v[1] < 1.27 and v[1] > 0.93], key=lambda v: -v[1]))
print("processos espinhosos", len(sp), sp[0].round(3), sp[-1].round(3))
Z0 = -0.02
for s, Sd in (("R", "Right"), ("L", "Left")):
    g = -1 if s == "R" else 1
    und = [
        p
        for p in parts
        if (p["layer"] == "osso" and re.search(r"\brib\b|vertebra|hip bone|sacrum|scapula", p["en"], re.I))
        or (
            p["layer"] == "mus"
            and re.search(
                "serratus|iliocost|longissimus|spinalis|oblique|ntercostal|multifid|teres major|infraspin",
                p["en"],
                re.I,
            )
        )
    ]
    Q = np.vstack([dens(p) for p in und])
    K = np.vstack([dens(B["Skin"])])
    K = K[(abs(K[:, 0]) < 0.175)]

    def rmap(Q, fn):
        Q = Q[(Q[:, 0] * g > -0.004)]
        ph = np.degrees(np.arctan2(Q[:, 0] * g, -(Q[:, 2] - Z0)))
        r = np.hypot(Q[:, 0], Q[:, 2] - Z0)
        m = (ph > -3) & (ph < 125) & (Q[:, 1] > 0.9) & (Q[:, 1] < 1.4)
        i = ((ph[m] + 3) / 2).astype(int)
        j = ((Q[m, 1] - 0.9) / 0.006).astype(int)
        M = np.full((64, 84), np.nan)
        R = r[m]
        o = np.argsort(R if fn == "max" else -R)
        M[i[o], j[o]] = R[o]
        bad = np.isnan(M)
        idx = nd.distance_transform_edt(bad, return_distances=False, return_indices=True)
        return M[tuple(idx)]

    MU = nd.gaussian_filter(nd.maximum_filter(rmap(Q, "max"), 3), 2.0)
    MK = nd.gaussian_filter(rmap(K, "max"), 1)
    MR = np.minimum(MU + 0.0035, MK - 0.003)
    il = B[f"{Sd} hip bone"]["v"]
    bk = il[(il[:, 2] < J["pelvis"][2] + 0.03)]
    cr = np.array(
        [
            bk[abs(bk[:, 0] * g - x) < 0.006][np.argmax(bk[abs(bk[:, 0] * g - x) < 0.006][:, 1])]
            for x in (0.05, 0.065, 0.08, 0.095)
        ]
    )
    O = np.vstack([sp, [[0.03 * g, sp[-1][1] + 0.004, sp[-1][2] + 0.012]], cr])
    O = np.array(
        [
            np.interp(
                np.linspace(0, 1, 40),
                np.r_[0, np.cumsum(np.linalg.norm(np.diff(O, axis=0), axis=1))]
                / np.linalg.norm(np.diff(O, axis=0), axis=1).sum(),
                O[:, k],
            )
            for k in range(3)
        ]
    ).T
    O = nd.gaussian_filter1d(O, 1.5, axis=0, mode="nearest")
    h = B[f"{Sd} humerus"]["v"]
    ins = lambda y: (lambda w: w[np.argmax(w[:, 2] - 0.7 * w[:, 0] * g)])(h[abs(h[:, 1] - y) < 0.006])
    i0, i1 = ins(1.345), ins(1.305)
    print(Sd, "inserção", i0.round(3), i1.round(3))
    nu, nv = 40, 34
    P = np.zeros((nu, nv, 3))
    for a in range(nu):
        u = a / (nu - 1)
        o = O[a]
        p0 = max(1.0, np.degrees(np.arctan2(o[0] * g, -(o[2] - Z0))))
        yA = 1.292 - 0.022 * u
        pA = 82
        I = i1 * (1 - u) + i0 * u
        for b in range(nv):
            v = b / (nv - 1)
            t = min(1, v / 0.78)
            ph = p0 + (pA - p0) * t
            y = o[1] + (yA - o[1]) * (t ** (1.0 + 0.25 * u))
            i = np.clip((ph + 3) / 2 - 0.5, 0, 63)
            j = np.clip((y - 0.9) / 0.006 - 0.5, 0, 83)
            r = nd.map_coordinates(MR, [[i], [j]], order=1)[0]
            q = np.array([r * np.sin(np.radians(ph)) * g, y, Z0 - r * np.cos(np.radians(ph))])
            if v > 0.78:
                w = (v - 0.78) / 0.22
                q = q * (1 - w) + I * w
                q[1] += 0.004 * np.sin(np.pi * w)
            P[a, b] = q
    P = nd.gaussian_filter(P, (1, 1.6, 0), mode="nearest")
    du = np.gradient(P, axis=0)
    dv = np.gradient(P, axis=1)
    N = np.cross(du, dv)
    N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-9
    c = np.array([0, 1.15, Z0])
    if ((P - c) * N).sum() < 0:
        N = -N
    vv = np.linspace(0, 1, nv)
    th = 0.0008 + 0.0034 * np.sin(np.pi * np.clip(vv, 0.0, 1)) ** 0.7
    ed = np.minimum(1, np.minimum(np.arange(nu), nu - 1 - np.arange(nu)) / 3)
    T = (th[None] * (0.25 + 0.75 * ed[:, None]))[..., None]
    V = np.vstack([(P + N * T).reshape(-1, 3), (P - N * T * 0.5).reshape(-1, 3)])
    n = nu * nv
    id = np.arange(n).reshape(nu, nv)
    a, b, c_, d = id[:-1, :-1].ravel(), id[1:, :-1].ravel(), id[1:, 1:].ravel(), id[:-1, 1:].ravel()
    F = np.vstack([np.c_[a, b, c_], np.c_[a, c_, d]])
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    F = F if (fn * N.reshape(-1, 3)[F[:, 0]]).sum() > 0 else F[:, ::-1]
    bd = np.r_[id[0, :], id[1:, -1], id[-1, -2::-1], id[-2:0:-1, 0]]
    e = np.roll(bd, -1)
    F = np.vstack([F, F[:, ::-1] + n, np.c_[bd, bd + n, e], np.c_[e, bd + n, e + n]])
    W = np.zeros((len(V), len(SEG)), np.float32)
    y = V[:, 1]
    vt = np.tile(vv, (nu, 1)).ravel()
    vt = np.r_[vt, vt]
    wh = np.clip((vt - 0.62) / 0.38, 0, 1)
    wh = wh * wh * (3 - 2 * wh)
    lo = np.clip((1.15 - y) / 0.10, 0, 1)
    pe = np.clip((1.04 - y) / 0.07, 0, 1)
    tr = 1 - wh
    W[:, ID[s + "hum"]] = wh
    W[:, ID["pelvis"]] = tr * pe
    W[:, ID["lumbar"]] = tr * (1 - pe) * lo
    W[:, ID["thorax"]] = tr * (1 - pe) * (1 - lo)
    parts.append(
        dict(
            en=f"{Sd} latissimus dorsi",
            pt="Latíssimo do dorso " + ("direito" if g < 0 else "esquerdo"),
            layer="mus",
            v=V,
            f=F,
            src="recon",
            W=W,
            tag="lat",
        )
    )
pickle.dump((parts, SEG, J, NAIL), open(S + "skinned4.pkl", "wb"))
