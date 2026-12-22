import base64
from pathlib import Path
import pickle
import json
import re
import gzip
import sys
import numpy as np
from scipy.spatial import cKDTree

S = str(Path(__file__).resolve().parent) + "/"
parts, SEG, J, NAIL = pickle.load(open(S + "trabalho/skinned4.pkl", "rb"))
B = {p["en"]: p for p in parts}
rng = np.random.default_rng(1)


def samp(p, d=0.0007, mx=60000):
    v, f = p["v"], p["f"]
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    ar = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2
    n = min(mx, int(ar.sum() / d**2) + 50)
    i = rng.choice(len(f), n, p=ar / ar.sum())
    r = np.sqrt(rng.random((n, 1)))
    s = rng.random((n, 1))
    return a[i] * (1 - r) + b[i] * r * (1 - s) + c[i] * r * s


# ponto radiocárpico: na linha articular rádio–escafóide/semilunar
for s, Sd in (("R", "Right"), ("L", "Left")):
    a, b, r = [samp(B[f"{Sd} {x}"], 0.0005) for x in ("scaphoid", "lunate", "radius")]
    d, i = cKDTree(b).query(a)
    k = d.argmin()
    x = (a[k] + b[i[k]]) / 2
    top = max(q[abs(q[:, 0] - x[0]) < 0.003][:, 1].max() for q in (a, b))
    q = r[(abs(r[:, 0] - x[0]) < 0.004)]
    bot = q[:, 1].min()
    NAIL[s + "radio"] = np.array([x[0], (top + bot) / 2, x[2]])
    print(s, "radiocarpica", NAIL[s + "radio"], "fenda mm", (bot - top) * 1000)
for s, Sd in (("R", "Right"), ("L", "Left")):  # fossa do escafóide: centro do contato rádio-escafóide
    a, r = [samp(B[f"{Sd} {x}"], 0.0005) for x in ("scaphoid", "radius")]
    d, i = cKDTree(r).query(a)
    m = d < d.min() + 0.0012
    x = (a[m] + r[i[m]]).mean(0) / 2
    NAIL[s + "fossa"] = x
    print(s, "fossa escafóide", x, "contato mm", d.min() * 1000, m.sum())
HALF = 4.0  # mm, meia-largura da haste 8 mm
KEY = [
    "median nerve",
    "ulnar nerve",
    "radial nerve",
    "radial artery",
    "ulnar artery",
    "flexor pollicis longus",
    "flexor carpi radialis",
    "flexor digitorum superficialis",
    "flexor digitorum profundus",
    "palmaris longus",
    "extensor digitorum",
]
M = {"punho": {}}
for opt in ("destot", "radio", "fossa"):
    M["punho"][opt] = {}
    for s, Sd in (("R", "Right"),):
        ax = NAIL[s + opt]
        for k in KEY + ["scaphoid", "lunate", "capitate", "hamate", "triquetral", "radius", "ulna"]:
            n = f"{Sd} {k}"
            if n not in B:
                print("falta", n)
                continue
            q = samp(B[n])
            q = q[abs(q[:, 2] - ax[2]) < 0.05]
            d = np.linalg.norm(q[:, :2] - ax[:2], axis=1).min() * 1000 if len(q) else None
            M["punho"][opt][k] = None if d is None else round(d, 1)
    print(opt, {k: v for k, v in M["punho"][opt].items()})


# pé
def rays(p, o, d):
    v, f = p["v"], p["f"]
    a = v[f[:, 0]]
    e1 = v[f[:, 1]] - a
    e2 = v[f[:, 2]] - a
    h = np.cross(d, e2)
    det = (e1 * h).sum(1)
    ok = abs(det) > 1e-14
    inv = 1 / np.where(ok, det, 1)
    s = o - a
    u = (s * h).sum(1) * inv
    q = np.cross(s, e1)
    w = (q @ d) * inv
    t = (e2 * q).sum(1) * inv
    m = ok & (u >= 0) & (w >= 0) & (u + w <= 1) & (t > 1e-6)
    return np.sort(t[m])


M["pe"] = {}
for s, Sd in (("R", "Right"), ("L", "Left")):
    o = NAIL[s + "foot"]
    t = rays(B["Skin"], o + [0, 0.2, 0], np.array([0, -1.0, 0]))
    y = o[1] + 0.2 - t
    print(Sd, "pele no eixo do pé", y)
    top, bot = y[y < 0.12].max(), y[y < 0.12].min()
    M["pe"][s] = round((top - bot) * 1000, 1)
    NAIL[s + "foottop"] = np.array([o[0], top, o[2]])
    NAIL[s + "footbot"] = np.array([o[0], bot, o[2]])
    r = {}
    for p in parts:
        if (
            p["layer"] in ("osso", "art", "vei", "ner")
            and p["v"][:, 1].min() < 0.1
            and p["v"][:, 0].mean() * (-1 if s == "R" else 1) > 0
        ):
            q = samp(p, 0.001, 20000)
            d = np.hypot(q[:, 0] - o[0], q[:, 2] - o[2]).min() * 1000
            if d < 12:
                r[p["en"]] = round(d, 1)
    print(sorted(r.items(), key=lambda x: x[1]))
    M["pe"][s + "near"] = r
for s_, Sd in (("R", "Right"), ("L", "Left")):
    for opt in ("destot", "radio", "fossa"):
        o = NAIL[s_ + opt]
        t = rays(B["Skin"], np.array([o[0], o[1], 0.3]), np.array([0, 0, -1.0]))
        z = 0.3 - t
        print(s_, opt, "pele z", z)
        NAIL[s_ + opt + "F"] = np.array([o[0], o[1], z.max()])
        NAIL[s_ + opt + "B"] = np.array([o[0], o[1], z.min()])
        M["punho"][opt]["esp" + s_] = round((z.max() - z.min()) * 1000, 1)
    # Yehohanan: prego lateral no calcâneo
    c = samp(B[Sd + " calcaneus"])
    g = -1 if s_ == "R" else 1
    q = np.array([c[:, 0].mean(), c[:, 1].mean() + 0.002, c[:, 2].mean() - 0.006])
    t = rays(B["Skin"], q + [g * 0.3, 0, 0], np.array([-g * 1.0, 0, 0]))
    x = q[0] + g * 0.3 - g * t
    NAIL[s_ + "calc"] = np.array([x[np.argmax(x * g)], q[1], q[2]])
    NAIL[s_ + "calcIn"] = np.array([np.sort(x * g)[::-1][3] * g, q[1], q[2]])
    print("calcâneo x pele", x)
# pontos de suor (esquemático)
sk = B["Skin"]
q = samp(sk, 0.002, 60000)
ear = B["External ear"]["v"]
m = (q[:, 1] > 1.525) & (q[:, 1] < 1.70) & (q[:, 2] > 0.035) & (abs(q[:, 0]) < 0.072)
q = q[m]
keep = []
for x in q[rng.permutation(len(q))]:
    if all(np.linalg.norm(x - k) > 0.0085 for k in keep):
        keep.append(x)
SW = [[round(float(k), 4) for k in x] for x in keep]
print("suor", len(SW))
# coroa: anel sobre a pele
R_ = []
for a in np.linspace(0, 2 * np.pi, 49)[:-1]:
    d = np.array([np.sin(a), 0, np.cos(a)])
    c = np.array([0, 1.652 - 0.028 * (-np.cos(a)), -0.02])
    t = rays(sk, c, d)
    r = t[t < 0.2].max() if (t < 0.2).any() else 0.09
    R_.append([round(float(k), 4) for k in c + d * (r + 0.006)])
# lança
rc = samp(B["Cavity of right ventricle"])
tgt = rc.mean(0)
r5, r6 = samp(B["Right fifth rib"]), samp(B["Right sixth rib"])
best = None
for x in (-0.085, -0.095, -0.105, -0.112):
    a = r5[(abs(r5[:, 0] - x) < 0.004) & (r5[:, 2] > 0)]
    b = r6[(abs(r6[:, 0] - x) < 0.004) & (r6[:, 2] > 0)]
    if not len(a) or not len(b):
        continue
    m = np.array([x, (a[:, 1].min() + b[:, 1].max()) / 2, (a[:, 2].mean() + b[:, 2].mean()) / 2])
    d = tgt - m
    L = np.linalg.norm(d)
    d /= L
    o = m - d * 0.12
    hits = []
    for p in parts:
        if p["layer"] in ("pano",):
            continue
        if p["en"] in ("Hair of head", "Eyebrow"):
            continue
        lo, hi = p["v"].min(0) - 0.01, p["v"].max(0) + 0.01
        t = rays(p, o, d)
        if len(t):
            hits.append(
                (
                    round((t[0] - 0.12) * 1000, 1),
                    p["en"],
                    p["layer"],
                    [round((k - 0.12) * 1000, 1) for k in t],
                )
            )
    hits.sort()
    sk = [h for h in hits if h[1] == "Skin"][0]
    e = sk[3]
    ent = max([k for k in e if k < 0] or [e[0]])
    print("\nx", x, "gap mm", (a[:, 1].min() - b[:, 1].max()) * 1000, "entrada pele", ent)
    print([(round(h[0] - ent, 1), h[1]) for h in hits if h[0] < L * 1000 + 5 and h[0] >= ent - 1])
    if x == -0.095:
        M["lanca"] = dict(
            entry=[round(float(k), 5) for k in o + d * (0.12 + ent / 1000)],
            dir=[round(float(k), 5) for k in d],
            alvo=[round(float(k), 5) for k in tgt],
            hits=[(round(h[0] - ent, 1), h[1], h[2]) for h in hits if ent - 1 <= h[0] < L * 1000 + 5],
        )
rig = dict(
    seg=SEG,
    J={k: [round(float(x), 5) for x in v] for k, v in J.items()},
    nail={k: [round(float(x), 5) for x in v] for k, v in NAIL.items()},
    med=M,
    suor=SW,
    coroa=R_,
)
# ---------- empacotar
LAY = ["pele", "mus", "lig", "osso", "art", "vei", "ner", "org", "pul", "pano"]
parts.sort(key=lambda p: LAY.index(p["layer"]))


def morton(c):
    q = ((c - c.min(0)) / (np.ptp(c, axis=0).max() + 1e-9) * 1023).astype(np.int64)
    r = np.zeros(len(c), np.int64)
    for b in range(10):
        for k in range(3):
            r |= ((q[:, k] >> b) & 1) << (3 * b + k)
    return r


P_, N_, BI, BW, IX, meta = [], [], [], [], [], []
for p in parts:
    v, f, W = p["v"], p["f"], p["W"]
    f = f[np.argsort(morton(v[f].mean(1)))]
    u, first = np.unique(f.ravel(), return_index=True)
    o = u[np.argsort(first)]
    mp = np.zeros(len(v), int)
    mp[o] = np.arange(len(o))
    v, W, f = v[o], W[o], mp[f]
    n = np.zeros_like(v)
    c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    [np.add.at(n, f[:, k], c) for k in range(3)]
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    top = np.argsort(-W, axis=1)[:, :4]
    w = np.take_along_axis(W, top, 1)
    w = np.where(w < 0.012, 0, w)
    w /= w.sum(1, keepdims=True)
    q = np.floor(w * 255).astype(int)
    q[:, 0] += 255 - q.sum(1)
    top = np.where(q > 0, top, 0)
    l1 = n / np.maximum(abs(n).sum(1, keepdims=True), 1e-9)
    xy = l1[:, :2].copy()
    m = l1[:, 2] < 0
    sg = np.where(xy >= 0, 1, -1)
    xy[m] = ((1 - abs(l1[:, :2][:, ::-1])) * sg)[m]
    P_.append(np.round(v * 1e4).astype(int))
    N_.append(np.round(xy * 127).astype(int))
    BI.append(top)
    BW.append(q)
    IX.append(f)
    meta.append(
        [
            p["en"],
            p["pt"]
            or {
                "Skin": "Pele",
                "Hair of head": "Cabelo",
                "Eyebrow": "Sobrancelhas",
                "External ear": "Orelhas",
            }[p["en"]],
            LAY.index(p["layer"]),
            len(v),
            len(f),
            1 if p["src"] == "recon" else 0,
        ]
    )


def pl(x):  # delta+zigzag+planos de bytes
    x = np.asarray(x)
    out = []
    for k in range(x.shape[1]):
        d = np.diff(np.r_[0, x[:, k]])
        z = np.where(d >= 0, 2 * d, -2 * d - 1)
        out += [z & 255, (z >> 8) & 255]
    return np.concatenate(out).astype(np.uint8)


VX = np.vstack(P_)
NM = np.vstack(N_)
bi = np.vstack(BI)
bw = np.vstack(BW)
ix = np.vstack(IX)
assert ix.max() < 32768 * 1, ix.max()
streams = [
    pl(VX),
    (NM & 255).astype(np.uint8).T.ravel(),
    bi.astype(np.uint8).T.ravel(),
    bw.astype(np.uint8).T.ravel(),
    pl(ix.reshape(-1, 1)),
]
rig.update(parts=meta, layers=LAY, nv=len(VX), nf=len(ix))
body = b"".join(s.tobytes() for s in streams)
gz = gzip.compress(body, 9, mtime=0)
n = 57 * 1024
OUT = Path(S).parent / "dados"
json.dump(
    [base64.b64encode(gz[i : i + n]).decode() for i in range(0, len(gz), n)],
    open(OUT / "malha.json", "w"),
    indent=0,
)
json.dump(rig, open(OUT / "anatomia.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(
    "\nverts",
    len(VX),
    "tris",
    len(ix),
    "bin",
    len(gz) / 1e6,
    "MB; raw",
    len(body) / 1e6,
    "json",
    len(open(OUT / "anatomia.json").read()) / 1e3,
    "kB",
    [len(gzip.compress(s.tobytes(), 6)) // 1000 for s in streams],
)
