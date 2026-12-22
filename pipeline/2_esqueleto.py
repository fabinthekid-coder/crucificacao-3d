from pathlib import Path
import pickle
import json
import re
import gzip
import struct
import time
import numpy as np
from scipy.spatial import cKDTree
from scipy import sparse

S = str(Path(__file__).resolve().parent) + "/"
T0 = time.time()


def log(*a):
    print("%.1fs" % (time.time() - T0), *a, flush=True)


parts, LM = pickle.load(open(S + "trabalho/parts.pkl", "rb"))
B = {p["en"]: p for p in parts}


def V(n):
    return B[n]["v"]


# ---------- segmentos
SEG = ["pelvis", "lumbar", "thorax", "neck", "head"]
FN = ["thumb", "index finger", "middle finger", "ring finger", "little finger"]
for s in "RL":
    SEG += [s + x for x in ("clav", "scap", "hum", "fore", "hand")]
    for k in range(5):
        SEG += [f"{s}f{k}{j}" for j in ((1, 3) if k == 0 else (1, 2, 3))]
    SEG += [s + x for x in ("thigh", "shank", "foot")]
ID = {n: i for i, n in enumerate(SEG)}
NS = len(SEG)
log("segmentos", NS)


def bone_seg(n):
    l = n.lower()
    s = "R" if "right" in l else "L" if "left" in l else ""
    if re.search("hip bone|sacrum|coccy", l):
        return "pelvis"
    if "lumbar" in l:
        return "lumbar"
    if "thoracic" in l or re.search(r"\brib$|costal cart|sternum|manubrium|xiphoid", l):
        return "thorax"
    if re.search("cervical|^atlas|^axis|of axis|hyoid|thyroid cart|cricoid", l):
        return "neck"
    if l == "intervertebral disk":
        return None
    if "clavicle" in l:
        return s + "clav"
    if "scapula" in l:
        return s + "scap"
    if "humerus" in l:
        return s + "hum"
    if re.search("radius|ulna$", l):
        return s + "fore"
    if re.search("scaphoid|lunate|triquet|pisiform|trapez|capitate|hamate|metacarp", l):
        return s + "hand"
    if "phalanx" in l and "toe" not in l:
        k = [i for i, f in enumerate(FN) if f in l][0]
        j = {"proximal": 1, "middle": 2, "distal": 3}[l.split()[0]]
        return f"{s}f{k}{j}"
    if "femur" in l:
        return s + "thigh"
    if re.search("tibia$|fibula$", l):
        return s + "shank"
    if re.search("patella", l):
        return s + "thigh"
    if re.search("talus|calcan|navicular|cuboid|cuneiform|metatars|toe|sesamoid", l):
        return s + "foot"
    return "head"


bones = [p for p in parts if p["layer"] == "osso"]
for p in bones:
    g = bone_seg(p["en"])
    if g is None:
        y = p["v"][:, 1].mean()
        g = "lumbar" if y < 1.17 else "thorax" if y < 1.43 else "neck"
    p["seg"] = ID[g]
    if g[-4:] in ("hand", "foot", "high") and False:
        pass
c = {}
for p in bones:
    c.setdefault(SEG[p["seg"]], []).append(p["en"])
print({k: len(v) for k, v in c.items()})
print("head:", [x for x in c["head"] if "tooth" not in x])


# ---------- juntas (espaço anatômico)
def ext(v, ax, sgn, n=25):
    return v[np.argsort(-sgn * v[:, ax])][:n]


def sphere(v):
    A = np.c_[2 * v, np.ones(len(v))]
    x = np.linalg.lstsq(A, (v**2).sum(1), rcond=None)[0]
    return x[:3], np.sqrt(x[3] + x[:3] @ x[:3])


J = {}
J["pelvis"] = V("Fifth lumbar vertebra").min(0) * [0, 1, 0] + [0, 0.01, -0.045]
J["lumbar"] = np.array([0, V("Fifth lumbar vertebra")[:, 1].min() + 0.01, -0.04])
J["thorax"] = np.array([0, V("Twelfth thoracic vertebra")[:, 1].min(), -0.045])
J["neck"] = np.array([0, V("First thoracic vertebra")[:, 1].max() - 0.01, -0.045])
J["head"] = np.array([0, V("Atlas")[:, 1].max() - 0.004, -0.03])
for s, Sd, sg in (("R", "Right", -1), ("L", "Left", 1)):
    side = Sd.lower()
    cl = V(Sd + " clavicle")
    J[s + "clav"] = ext(cl, 0, -sg).mean(0)
    J[s + "scap"] = ext(cl, 0, sg).mean(0)
    h = V(Sd + " humerus")
    y1 = h[:, 1].max()
    t = h[(h[:, 1] > y1 - 0.034)]
    med = t[t[:, 0] * sg < np.median(t[:, 0] * sg)]
    cc, r = sphere(med)
    log(s, "cabeça umeral", cc, r)
    J[s + "hum"] = cc
    lo = h[h[:, 1] < h[:, 1].min() + 0.018]
    J[s + "fore"] = np.r_[(lo.max(0)[0] + lo.min(0)[0]) / 2, h[:, 1].min() + 0.012, lo[:, 2].mean()]
    J[s + "hand"] = (V(f"{Sd} lunate").mean(0) + V(f"{Sd} scaphoid").mean(0)) / 2 + [0, 0.004, 0]
    for k, f in enumerate(FN):
        for j, nm in ((1, "Proximal"), (2, "Middle"), (3, "Distal")):
            if k == 0 and j == 2:
                continue
            v = V(f"{nm} phalanx of {side} {f}")
            par = V(f"{Sd} first metacarpal bone") if False else None
            J[f"{s}f{k}{j}"] = v[np.argsort(((v - J[s + "hand"]) ** 2).sum(1))][:12].mean(0)
    fe = V(Sd + " femur")
    t = fe[fe[:, 1] > fe[:, 1].max() - 0.05]
    med = t[t[:, 0] * sg < np.percentile(t[:, 0] * sg, 45)]
    cc, r = sphere(med)
    log(s, "cabeça femoral", cc, r)
    J[s + "thigh"] = cc
    lo = fe[fe[:, 1] < fe[:, 1].min() + 0.03]
    J[s + "shank"] = np.r_[
        (lo[:, 0].max() + lo[:, 0].min()) / 2,
        fe[:, 1].min() + 0.018,
        (lo[:, 2].max() + lo[:, 2].min()) / 2 - 0.004,
    ]
    ta = V(Sd + " talus")
    J[s + "foot"] = np.r_[ta[:, 0].mean(), ta[:, 1].max() - 0.012, ta[:, 2].mean() - 0.006]
# ---------- nós
Bp = np.vstack([p["v"] for p in bones])
Bs = np.concatenate([np.full(len(p["v"]), p["seg"]) for p in bones])
u, i = np.unique(np.c_[np.round(Bp / 0.003).astype(int), Bs], axis=0, return_index=True)
Bp = Bp[i]
Bs = Bs[i]
bt = cKDTree(Bp)
soft = [p for p in parts if p["layer"] != "osso"]
FIX = {"org": ID["thorax"]}
free = [
    p
    for p in soft
    if p["layer"] != "org" or p["en"] in ("Stomach", "Left kidney", "Right kidney", "Esophagus")
]
Xs = np.vstack([p["v"] for p in free])
near = lambda x: Bs[bt.query(x, workers=4)[1]]


def comp(seg):
    n = SEG[seg]
    if n[1:] in ("hum", "fore", "hand") or re.match("[RL]f\d", n):
        return n[0] + "a"
    if n[1:] in ("thigh", "shank", "foot"):
        return n[0] + "l"
    return "t"


CP = np.array([["t", "Ra", "La", "Rl", "Ll"].index(comp(i)) for i in range(NS)])
FG = np.array([int(n[2]) + 1 if re.match("[RL]f\d", n) else 0 for n in SEG])
hs = np.array([n[1:] in ("hand",) or bool(re.match("[RL]f\d", n)) for n in SEG])
ns = near(Xs)
fine = hs[ns]
key = np.where(fine[:, None], np.round(Xs / 0.0025), np.round(Xs / 0.007) + 100000).astype(int)
u, i, inv = np.unique(np.c_[key, CP[ns], FG[ns]], axis=0, return_index=True, return_inverse=True)
inv = inv.ravel()
N = Xs[i]
nn = len(N)
log("nós moles", nn, "ossos", len(Bp))
ALL = np.vstack([N, Bp])
sg = np.r_[near(N), Bs]
cp = CP[sg]
fg = FG[sg]
tr = cKDTree(ALL)
d, j = tr.query(N, k=15, workers=4)
I = np.repeat(np.arange(nn), 14)
Jj = j[:, 1:].ravel()
dd = d[:, 1:].ravel()
ya = ALL[I, 1]
a, b_ = cp[I], cp[Jj]
same = a == b_
arm = lambda c: (c == 1) | (c == 2)
leg = lambda c: (c >= 3)
ok = (
    same
    | ((((a == 0) & arm(b_)) | (arm(a) & (b_ == 0))) & (ya > 1.315))
    | ((((a == 0) & leg(b_)) | (leg(a) & (b_ == 0))) & (ya > 0.80))
    | ((leg(a) & leg(b_)) & (ya > 0.86))
)
ff = (fg[I] > 0) & (fg[Jj] > 0) & (fg[I] != fg[Jj])
ok &= ~ff
W = np.where(ok, 1 / (dd + 0.003) ** 2, 0)
M = sparse.csr_matrix((W, (I, Jj)), shape=(nn, nn + len(Bp)))
D = np.asarray(M.sum(1)).ravel()
iso = D == 0
log("isolados", iso.sum())
D[iso] = 1
M = sparse.diags(1 / D) @ M
Muu = M[:, :nn].tocsr()
Mub = M[:, nn:].tocsr()
Hb = np.zeros((len(Bp), NS), np.float32)
Hb[np.arange(len(Bp)), Bs] = 1
R = (Mub @ Hb).astype(np.float32)
X = np.zeros((nn, NS), np.float32)
X[np.arange(nn), sg[:nn]] = 1
X0 = X.copy()
Muu = Muu.astype(np.float32)
for it in range(260):
    Xn = Muu @ X + R
    Xn[iso] = X0[iso]
    e = abs(Xn - X).max()
    X = Xn
log("jacobi", it, e)
s = X.sum(1, keepdims=True)
X /= np.maximum(s, 1e-6)
# interpola nos vértices
Wv = X[inv]
dq, jq = cKDTree(N).query(Xs, k=6, workers=4)
same = (cp[:nn][jq] == CP[ns][:, None]) & (fg[:nn][jq] == FG[ns][:, None])
w = np.where(same, 1 / (dq + 0.0015) ** 2, 0)
ws = w.sum(1, keepdims=True)
Wi = np.zeros_like(Wv)
for k in range(6):
    Wi += (w[:, k : k + 1] / np.maximum(ws, 1e-9)).astype(np.float32) * X[jq[:, k]]
Wv = np.where(ws > 0, Wi, Wv)
o = 0
for p in free:
    n = len(p["v"])
    p["W"] = Wv[o : o + n]
    o += n
for p in parts:
    if "W" not in p:
        w = np.zeros((len(p["v"]), NS), np.float32)
        w[:, p.get("seg", FIX["org"])] = 1
        if "patella" in p["en"].lower():
            z = p["en"][0]
            w[:] = 0
            w[:, ID[z + "thigh"]] = 0.5
            w[:, ID[z + "shank"]] = 0.5
        if p["en"].startswith("Intervertebral disk of") and "fifth lumbar" in p["en"]:
            w[:] = 0
            w[:, ID["pelvis"]] = 0.5
            w[:, ID["lumbar"]] = 0.5
        p["W"] = w
# vértebras lombares/cervicais: gradiente para a coluna curvar em vez de quebrar
y0, y1 = J["lumbar"][1], J["thorax"][1]
c0, c1 = J["neck"][1], J["head"][1]
for p in bones:
    g = SEG[p["seg"]]
    y = p["v"][:, 1].mean()
    if g == "lumbar":
        t = np.clip((y - y0) / (y1 - y0), 0, 1)
        w = np.zeros(NS)
        w[ID["pelvis"]] = (1 - t) * 0.5
        w[ID["lumbar"]] = 0.5
        w[ID["thorax"]] = t * 0.5
        p["W"][:] = w
    if g == "neck":
        t = np.clip((y - c0) / (c1 - c0), 0, 1)
        w = np.zeros(NS)
        w[ID["thorax"]] = (1 - t) * 0.5
        w[ID["neck"]] = 0.5
        w[ID["head"]] = t * 0.5
        p["W"][:] = w


# ---------- geometria dos pregos (espaço anatômico)
def closest_gap(names):
    vs = [V(n) for n in names]
    C = np.mean([v.mean(0) for v in vs], 0)
    G = C[:2] + np.stack(
        np.meshgrid(np.linspace(-0.014, 0.014, 57), np.linspace(-0.014, 0.014, 57)), -1
    ).reshape(-1, 2)
    m = np.max([cKDTree(v[:, :2]).query(G)[0] for v in vs], 0)
    g = G[np.argmin(m)]
    return np.r_[g, C[2]], m.min()


NAIL = {}
for s, Sd in (("R", "Right"), ("L", "Left")):
    a, m = closest_gap([f"{Sd} {x}" for x in ("capitate", "hamate", "lunate", "triquetral")])
    NAIL[s + "destot"] = a
    log(s, "destot", a, "raio à borda mais distante mm", m * 1000)
    rd = V(Sd + " radius")
    a, m = closest_gap([f"{Sd} scaphoid", f"{Sd} lunate", f"{Sd} radius"])
    NAIL[s + "radio"] = a
    log(s, "radiocarpico", a, m * 1000)
    m2 = V(Sd + " second metatarsal bone")
    m3 = V(Sd + " third metatarsal bone")
    z = (m2[:, 2].max() + m2[:, 2].min()) / 2 + 0.004
    sl = lambda m: m[abs(m[:, 2] - z) < 0.008].mean(0)
    NAIL[s + "foot"] = (sl(m2) + sl(m3)) / 2
    log(s, "pé", NAIL[s + "foot"])
    m2 = V(Sd + " second metacarpal bone")
    m3 = V(Sd + " third metacarpal bone")
    NAIL[s + "palm"] = (m2.mean(0) + m3.mean(0)) / 2
json.dump(
    dict(
        seg=SEG,
        J={k: [round(float(x), 5) for x in v] for k, v in J.items()},
        nail={k: [round(float(x), 5) for x in v] for k, v in NAIL.items()},
    ),
    open(S + "trabalho/rig.json", "w"),
)
pickle.dump((parts, SEG, J, NAIL), open(S + "trabalho/skinned.pkl", "wb"))
log("ok")
for k in (
    "thorax",
    "neck",
    "head",
    "Rclav",
    "Rscap",
    "Rhum",
    "Rfore",
    "Rhand",
    "Rf11",
    "Rthigh",
    "Rshank",
    "Rfoot",
):
    print(k, J[k].round(3))
