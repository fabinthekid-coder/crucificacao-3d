from pathlib import Path
import json
import gzip
import struct
import re
import sys
import time
import os
import numpy as np
from scipy.spatial import cKDTree, ConvexHull
from scipy import sparse
import fast_simplification as fs

S = str(Path(__file__).resolve().parent) + "/"
D = S + "node_modules/@dagno/anatomy-model/model/"
T0 = time.time()


def log(*a):
    print("%.1fs" % (time.time() - T0), *a, flush=True)


A = json.load(open(D + "atlas.json"))
CH = [gzip.open(D + c["gzip"], "rb").read() for c in A["chunks"]]
PT = {}
b = S + "node_modules/abussola-med-models/detail/"
for k in ("muscles", "organs", "skeleton", "vessels", "joints", "nerves", "skeleton-extra"):
    for x in json.load(open(b + k + "-catalog.json")):
        PT[x["key"]] = x["pt"]


def raw(p):
    c = CH[p["chunk"]]
    n = p["vertexCount"]
    v = np.frombuffer(c, "<f4", n * 3, p["positions"]).reshape(-1, 3).astype(float)
    f = np.frombuffer(c, "<u4", p["indexCount"], p["indices"]).reshape(-1, 3).astype(int)
    return v, f


def weld(v, f, tol=1e-5):
    q = np.round(v / tol).astype(np.int64)
    u, i, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    f = inv[f]
    f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
    return v[i], f


def compact(v, f):
    u, inv = np.unique(f, return_inverse=True)
    return v[u], inv.reshape(-1, 3)


def deci(v, f, target):
    v, f = weld(v, f)
    if len(f) > target:
        v, f = fs.simplify(v.astype(np.float32), f.astype(np.int32), target_count=int(target))
        v = v.astype(float)
        f = f.astype(int)
    return compact(v, f)


def normals(v, f):
    n = np.zeros_like(v)
    c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3):
        np.add.at(n, f[:, k], c)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


MUS_IN_SK = r"fibularis|tibialis|levator scapulae|subscapularis|iliotibial"
XM = r"papillary|(inferior|superior|medial|lateral) rectus|(inferior|superior) oblique$|(inferior|superior) oblique muscle|levator palpebrae|uvular|arytenoid|crico|vocalis|genioglossus|hyoglossus|veli|anal |perineal|coccygeus|puborect|palat|aryepi|rotator|intertransvers|interspinal|levatores|geniohyoid|mylohyoid|transversus thoracis|adductor minimus"
AR = r"aorta$|arch of aorta|brachiocephalic|common carotid|subclavian artery|axillary artery|(right|left) brachial artery|radial artery$|ulnar artery$|palmar arch|palmar arterial arch|palmar digital|common iliac|external iliac|femoral artery$|popliteal artery|tibial artery$|dorsalis pedis|plantar arch|arcuate|plantar metatarsal|lateral plantar|medial plantar|osterior intercostal arter|internal thoracic|runk of .*coronary|interventricular branch|ulmonary trunk|(right|left) pulmonary artery$|princeps|anterior interosseous|celiac trunk|dorsal carpal branch"
VE = r"vena cava|brachiocephalic vein|internal jugular|subclavian vein|axillary vein|basilic|cephalic vein|brachial vein|common iliac vein|external iliac vein|(right|left) femoral vein|popliteal vein|great saphenous|radial vein|ulnar vein|tibial vein|dorsal venous (arch|network)"
XA = r"lateral circumflex|deep femoral|circumflex"
parts = []


def add(name, pt, layer, v, f, src="atlas", **k):
    parts.append(dict(en=name, pt=pt, layer=layer, v=v, f=f, src=src, **k))


RAW = {}
for p in A["parts"]:
    n = p["name"]
    s = p["system"]
    L = None
    ratio = 1
    mx = 9999
    mn = 60
    if s == "skeletal":
        if re.search("ingiva|arytenoid cart|corniculate|cuneiform cart|alar", n):
            continue
        if re.search(MUS_IN_SK, n):
            L = "mus"
            ratio = 0.45
            mx = 1600
        elif "tooth" in n:
            L = "osso"
            mx = 110
        else:
            L = "osso"
            ratio = 0.5
            mx = 1500
        if re.search(
            "scaphoid|lunate|triquet|capitate|hamate|pisiform|trapezi|trapezoid|radius|ulna$|metatars|metacarp|phalanx|cuneiform bone|cuboid|navicular|calcan|talus",
            n,
        ):
            ratio = 1
            mx = 1500
        if re.search("rib$|vertebra|clavicle|humerus|femur|tibia|fibula$|patella|costal cart", n):
            ratio = 0.7
            mx = 1500
        if re.search(
            "hip bone|Sacrum|scapula$|parietal|occipital|temporal|sphenoid|Mandible|maxilla|frontal|zygom",
            n,
            re.I,
        ):
            ratio = 0.6
            mx = 2600
    elif s == "muscular":
        if re.search(XM, n):
            continue
        L = "mus"
        ratio = 0.33
        mx = 1500
        if re.search("trapezius|latissimus|rector|longissimus|iliocostalis|spinalis", n):
            mx = 2200
        if "ntercostal" in n:
            mx = 420
        if re.search("Set of|umbrical|nteross", n):
            mx = 500
    elif s == "arterial":
        if (
            not re.search(AR, n, re.I)
            or re.search(XA, n, re.I)
            or re.search("metacarpal|pontine|bronchial|oesoph", n, re.I)
        ):
            continue
        L = "art"
        ratio = 0.5
        mx = 900
        if re.search("intercostal|digital", n):
            mx = 350
    elif s == "venous":
        if not re.search(VE, n, re.I) or re.search(XA, n, re.I):
            continue
        L = "vei"
        ratio = 0.4
        mx = 700
    elif s == "nervous":
        if not re.search("supra-orbital|supratrochlear|(left|right) frontal nerve|ophthalmic", n):
            continue
        L = "ner"
        mx = 300
    elif s == "connective":
        if not re.search("calcaneal tendon|tensor fasc|Linea alba|Interosseous membrane|long plantar", n):
            continue
        L = "mus" if "tensor" in n else "lig"
        ratio = 0.6
        mx = 800
    elif s == "sensory":
        if "retinaculum" in n:
            L = "lig"
        elif n == "External ear":
            L = "pele"
            mx = 1500
        else:
            continue
    elif s == "cardiac":
        if not re.search("^Wall of|^Cavity of right v|^Cavity of left v", n):
            continue
        L = "org"
        ratio = 0.6
        mx = 5000
    elif s == "respiratory":
        if not re.search("^Trachea|main bronchus", n):
            continue
        L = "org"
        mx = 1200
    elif s == "digestive":
        if n not in ("Stomach", "Esophagus"):
            continue
        L = "org"
        mx = 1500
    elif s == "urinary":
        if "kidney" not in n:
            continue
        L = "org"
        mx = 900
    elif s == "lymphatic":
        if n != "Spleen":
            continue
        L = "org"
        mx = 700
    elif s == "integumentary":
        if n in ("Pubic hair", "Lip"):
            continue
        L = "pele"
        mx = {"Skin": 46000, "Eyebrow": 900, "Hair of head": 7000}.get(n, 3000)
    else:
        continue
    v, f = raw(p)
    t = max(mn, min(mx, len(f) * ratio))
    RAW[n] = (v, f)
    v, f = deci(v, f, t)
    if len(f) < 4:
        continue
    add(n, PT.get(p["conceptId"].lower()), L, v, f)
log("atlas parts", len(parts), "tris", sum(len(p["f"]) for p in parts))
# --- pulmoes, figado (open-anatomy-3d, mesma origem)
LU = json.load(open(S + "trabalho/lungs.json"))
for k, (en, pt) in {
    "lung_l": ("Left lung", "Pulmão esquerdo"),
    "lung_r": ("Right lung", "Pulmão direito"),
    "liver": ("Liver", "Fígado"),
}.items():
    v = np.array(LU[k]["v"]).reshape(-1, 3)
    f = np.array(LU[k]["f"]).reshape(-1, 3)
    RAW[en] = (v, f)
    v, f = deci(v, f, 5000)
    add(en, pt, "org", v, f)
    log(en, v.min(0), v.max(0), len(f))


def P(n):
    for p in parts:
        if p["en"] == n:
            return p
    raise KeyError(n)


def V(n):
    return RAW[n][0] if n in RAW else P(n)["v"]


def ico(k):
    t = (1 + 5**0.5) / 2
    v = np.array(
        [
            [-1, t, 0],
            [1, t, 0],
            [-1, -t, 0],
            [1, -t, 0],
            [0, -1, t],
            [0, 1, t],
            [0, -1, -t],
            [0, 1, -t],
            [t, 0, -1],
            [t, 0, 1],
            [-t, 0, -1],
            [-t, 0, 1],
        ],
        float,
    )
    f = np.array(
        [
            [0, 11, 5],
            [0, 5, 1],
            [0, 1, 7],
            [0, 7, 10],
            [0, 10, 11],
            [1, 5, 9],
            [5, 11, 4],
            [11, 10, 2],
            [10, 7, 6],
            [7, 1, 8],
            [3, 9, 4],
            [3, 4, 2],
            [3, 2, 6],
            [3, 6, 8],
            [3, 8, 9],
            [4, 9, 5],
            [2, 4, 11],
            [6, 2, 10],
            [8, 6, 7],
            [9, 8, 1],
        ]
    )
    v /= np.linalg.norm(v, axis=1, keepdims=True)
    for _ in range(k):
        m = {}
        vl = list(v)
        nf = []

        def mid(a, b):
            q = (min(a, b), max(a, b))
            if q not in m:
                x = vl[a] + vl[b]
                vl.append(x / np.linalg.norm(x))
                m[q] = len(vl) - 1
            return m[q]

        for a, b_, c in f:
            x, y, z = mid(a, b_), mid(b_, c), mid(c, a)
            nf += [[a, x, z], [b_, y, x], [c, z, y], [x, y, z]]
        v = np.array(vl)
        f = np.array(nf)
    return v, f


# --- pericardio: envoltorio do coracao + 4 mm
H = np.vstack([V("Wall of ventricle"), V("Wall of right atrium"), V("Wall of left atrium")])
hull = ConvexHull(H)
c = H[hull.vertices].mean(0)
d, f = ico(3)
eq = hull.equations
den = d @ eq[:, :3].T
num = -(c @ eq[:, :3].T + eq[:, 3])
r = np.where(den > 1e-9, num / np.where(den > 1e-9, den, 1), np.inf).min(1)
nb = [set() for _ in d]
for a in f:
    for i in range(3):
        nb[a[i]].add(a[(i + 1) % 3])
        nb[a[i]].add(a[(i + 2) % 3])
for _ in range(3):
    r = np.array([0.5 * r[i] + 0.5 * r[list(nb[i])].mean() for i in range(len(r))])
add("Pericardial sac", "Saco pericárdico", "org", c + d * (r + 0.004)[:, None], f, src="recon")


# --- tubos
def spline(P_, n):
    P_ = np.asarray(P_, float)
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P_, axis=0), axis=1) ** 0.5)]
    from scipy.interpolate import CubicSpline, PchipInterpolator

    return PchipInterpolator(t, P_)(np.linspace(0, t[-1], n))


def tube(P_, r, seg=7, step=0.006):
    P_ = np.asarray(P_, float)
    L = np.linalg.norm(np.diff(P_, axis=0), axis=1).sum()
    C = spline(P_, max(6, int(L / step)))
    n = len(C)
    for _ in range(3):
        C[1:-1] = 0.5 * C[1:-1] + 0.25 * (C[2:] + C[:-2])
    T = np.gradient(C, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    u = np.cross(T[0], [0.3, 0.2, 1])
    u /= np.linalg.norm(u)
    V_ = []
    rr = np.broadcast_to(np.asarray(r, float), (2,)) if np.ndim(r) else np.array([r, r])
    for i in range(n):
        u = u - T[i] * (u @ T[i])
        u /= np.linalg.norm(u)
        w = np.cross(T[i], u)
        R = rr[0] + (rr[1] - rr[0]) * i / (n - 1)
        for k in range(seg):
            a = 2 * np.pi * k / seg
            V_.append(C[i] + R * (np.cos(a) * u + np.sin(a) * w))
    F = []
    for i in range(n - 1):
        for k in range(seg):
            a = i * seg + k
            b_ = i * seg + (k + 1) % seg
            F += [[a, a + seg, b_], [b_, a + seg, b_ + seg]]
    V_ += [C[0], C[-1]]
    e = len(V_)
    for k in range(seg):
        F += [[e - 2, k, (k + 1) % seg], [e - 1, (n - 1) * seg + (k + 1) % seg, (n - 1) * seg + k]]
    F = np.array(F)[:, ::-1]
    V_ = np.array(V_)
    # orientacao para fora
    nn = normals(V_, F)
    if (nn[: n * seg] * (V_[: n * seg] - np.repeat(C, seg, 0))).sum() < 0:
        F = F[:, ::-1]
    return V_, F


def cat(l):
    o = 0
    v = []
    f = []
    for a, b_ in l:
        v.append(a)
        f.append(b_ + o)
        o += len(a)
    return np.vstack(v), np.vstack(f)


def slc(n, y, h=0.012):
    v = V(n)
    m = abs(v[:, 1] - y) < h
    return v[m].mean(0) if m.any() else None


skin = RAW["Skin"][0]
skinT = cKDTree(skin)
sn = normals(*weld(*RAW["Skin"]))
skw = weld(*RAW["Skin"])[0]
skT = cKDTree(skw)


def onskin(p, inset=0.004):
    d_, i = skT.query(p)
    return skw[i] - sn[i] * inset


LM = {}
for side, sg in (("right", -1), ("left", 1)):
    Sd = side.capitalize()
    lado = {"right": "direito", "left": "esquerdo"}[side]
    lado_a = lado[:-1] + "a"
    X = np.array([sg, 1, 1.0])  # medial = -sg em x
    br = lambda y: slc(f"{Sd} brachial artery", y)
    med = []
    ax = V(f"{Sd} axillary artery")
    axc = ax[np.argsort(ax[:, 1])][:60].mean(0)
    med.append(axc + [sg * 0.0, 0.004, 0.006])
    for y in (1.32, 1.28, 1.24, 1.20, 1.16, 1.12):
        q = br(y)
        if q is not None:
            med.append(q + np.array([-sg * (0.001 + 0.006 * (1.32 - y) / 0.2), 0, 0.006]))
    ds = [n for n in RAW if re.search(side + " flexor digitorum superficialis", n, re.I)]
    dp = [n for n in RAW if re.search(side + " flexor digitorum profundus", n, re.I)]
    if side == "right":
        log("FDS", ds, "FDP", dp)
    for y in (1.06, 1.03, 1.0, 0.97, 0.94, 0.915):
        a = slc(ds[0], y)
        b_ = slc(dp[0], y)
        if a is not None and b_ is not None:
            med.append((a + b_) / 2)
    ret = V(f"Flexor retinaculum of {side} wrist")
    rc = ret.mean(0)
    LM[side + "_ret"] = rc
    med += [
        rc + [sg * 0.003, 0.012, -0.0045],
        rc + [sg * 0.003, -0.004, -0.0055],
        rc + [sg * 0.003, -0.016, -0.004],
    ]
    root = med[-1]
    T = [tube(med, 0.0021)]

    def fing(names):
        return [V(f"{a} of {side} {b_}" if False else a).mean(0) for a in names]

    for k, nm in ((1, "thumb"), (2, "index finger"), (3, "middle finger")):
        mc = V(f"{Sd} " + {1: "first", 2: "second", 3: "third"}[k] + " metacarpal bone")
        pp = V(f"Proximal phalanx of {side} {nm}")
        dpx = V(f"Distal phalanx of {side} {nm}")
        off = np.array([0, 0, 0.011])
        T.append(
            tube(
                [
                    root,
                    (mc.mean(0) * 0.6 + root * 0.4) + off * 0.6,
                    mc[np.argsort(mc[:, 1])][:20].mean(0) + off * 0.9 + [-sg * 0.006, 0, 0],
                    pp.mean(0) + [-sg * 0.007, 0, 0.004],
                    dpx.mean(0) + [-sg * 0.004, 0, 0.004],
                ],
                (0.0012, 0.0007),
                seg=5,
            )
        )
    v, f = cat(T)
    add(f"{Sd} median nerve", f"Nervo mediano {lado}", "ner", v, f, src="recon")
    # ulnar
    hum = V(f"{Sd} humerus")
    lowh = hum[hum[:, 1] < hum[:, 1].min() + 0.03]
    me = lowh[np.argmin(lowh[:, 0] * sg)]
    un = (
        [axc + [-sg * 0.004, -0.004, 0]]
        + [
            br(y)
            + [-sg * (0.004 + 0.05 * (1.32 - y) / 0.2 * 0.35), 0, -0.004 - 0.03 * (1.32 - y) / 0.2 * 0.5]
            for y in (1.30, 1.25, 1.20)
        ]
        + [me + [-sg * 0.003, 0, -0.012]]
    )
    for y in (1.05, 1.0, 0.95, 0.90):
        q = slc(f"{Sd} ulnar artery", y)
        if q is not None:
            un.append(q + [-sg * 0.005, 0, 0])
    pis = V(f"{Sd} pisiform").mean(0)
    un += [pis + [sg * 0.007, 0, 0.003]]
    l5 = V(f"Proximal phalanx of {side} little finger").mean(0)
    un += [(pis + l5) / 2 + [0, 0, 0.008], l5 + [0, 0, 0.007]]
    v, f = tube(un, 0.0017)
    add(f"{Sd} ulnar nerve", f"Nervo ulnar {lado}", "ner", v, f, src="recon")
    # radial (ramo superficial)
    hc = lambda y: slc(f"{Sd} humerus", y, 0.01)
    ra = [
        axc + [0, -0.004, -0.006],
        hc(1.32) + [-sg * 0.012, 0, -0.012],
        hc(1.27) + [0, 0, -0.017],
        hc(1.21) + [sg * 0.016, 0, -0.004],
        hc(1.15) + [sg * 0.018, 0, 0.012],
    ]
    for y in (1.07, 1.02, 0.97, 0.93):
        q = slc(f"{Sd} radial artery", y)
        if q is not None:
            ra.append(q + [sg * 0.006, 0, 0.001])
    rd = V(f"{Sd} radius")
    st = rd[np.argmin(rd[:, 1])]
    m1 = V(f"{Sd} first metacarpal bone").mean(0)
    m2 = V(f"{Sd} second metacarpal bone").mean(0)
    ra += [st + [sg * 0.006, 0.012, -0.004], (m1 + m2) / 2 + [0, 0.01, -0.012], m2 + [0, -0.01, -0.010]]
    v, f = tube(ra, (0.0018, 0.0009))
    add(f"{Sd} radial nerve", f"Nervo radial {lado}", "ner", v, f, src="recon")
    # plexo braquial C5-T1
    vs = [
        "Fifth cervical vertebra",
        "Sixth cervical vertebra",
        "Seventh cervical vertebra",
        "First thoracic vertebra",
        "First thoracic vertebra",
    ]
    sc = V(f"{Sd} subclavian artery")
    o = sc[np.argsort(-sc[:, 0] * sg)][:40].mean(0)
    T = []
    for i, n in enumerate(vs):
        q = V(n)
        st0 = np.array(
            [
                q[:, 0].mean() + sg * 0.018,
                q[:, 1].mean() + (-0.006 if i < 4 else -0.022) + (0.0 if i < 3 else 0.012),
                np.percentile(q[:, 2], 62),
            ]
        )
        T.append(
            tube(
                [
                    st0,
                    st0 + [sg * 0.018, -0.012, 0.002],
                    o + [sg * -0.012, 0.012 - 0.004 * i, -0.004],
                    o + [sg * 0.01, 0.004 - 0.002 * i, -0.002],
                    (o + axc) / 2 + [0, 0, 0.004 - 0.002 * i],
                    axc,
                ],
                (0.0017, 0.0013),
                seg=6,
            )
        )
    v, f = cat(T)
    add(f"{Sd} brachial plexus", f"Plexo braquial {lado} (raízes C5–T1)", "ner", v, f, src="recon")
    # couro cabeludo
    e = V("External ear")
    e = e[e[:, 0] * sg > 0]
    ec = e.mean(0)
    of = V("Occipital bone")
    at = [ec + [-sg * 0.004, -0.012, 0.018]] + [
        onskin(ec + np.array([0, dy, dz]))
        for dy, dz in ((0.0, 0.024), (0.03, 0.026), (0.055, 0.020), (0.08, 0.008))
    ]
    v, f = tube(at, (0.0012, 0.0006), seg=5)
    add(f"{Sd} auriculotemporal nerve", f"Nervo auriculotemporal {lado}", "ner", v, f, src="recon")
    zy = V(f"{Sd} zygomatic bone")
    zc = zy.mean(0)
    zt = [onskin(zc + np.array([sg * 0.02, 0.012, -0.012]), 0.008)] + [
        onskin(zc + np.array([sg * 0.03, dy, dz]))
        for dy, dz in ((0.035, -0.02), (0.055, -0.032), (0.07, -0.045))
    ]
    v, f = tube(zt, (0.0011, 0.0006), seg=5)
    add(f"{Sd} zygomaticotemporal nerve", f"Nervo zigomaticotemporal {lado}", "ner", v, f, src="recon")
    c2 = V("Axis")
    go = [c2.mean(0) + [sg * 0.02, 0, -0.025]] + [
        onskin(np.array([sg * x, y, -0.14]), i)
        for x, y, i in (
            (0.024, 1.555, 0.018),
            (0.026, 1.585, 0.006),
            (0.032, 1.62, 0.004),
            (0.036, 1.655, 0.004),
            (0.036, 1.685, 0.004),
        )
    ]
    v, f = tube(go, (0.0014, 0.0006), seg=5)
    add(f"{Sd} greater occipital nerve", f"Nervo occipital maior {lado} (C2)", "ner", v, f, src="recon")
    lo = [c2.mean(0) + [sg * 0.022, -0.02, -0.01], onskin(np.array([sg * 0.075, 1.53, -0.05]), 0.012)] + [
        onskin(np.array([sg * 0.09, y, z])) for y, z in ((1.565, -0.055), (1.60, -0.062), (1.64, -0.065))
    ]
    v, f = tube(lo, (0.0012, 0.0006), seg=5)
    add(f"{Sd} lesser occipital nerve", f"Nervo occipital menor {lado} (C2–C3)", "ner", v, f, src="recon")
    # pe: fibular profundo e plantares
    dp_ = V(f"{Sd} dorsalis pedis artery")
    o_ = np.argsort(dp_[:, 2])
    cl = [
        dp_[o_[i : i + 25]].mean(0) + [sg * 0.003, 0.001, 0]
        for i in range(0, len(o_) - 25, max(1, (len(o_) - 25) // 5))
    ]
    m1 = V(f"{Sd} first metatarsal bone")
    m2 = V(f"{Sd} second metatarsal bone")
    fr = lambda m: m[np.argsort(-m[:, 2])][:20].mean(0)
    v, f = tube(cl + [(fr(m1) + fr(m2)) / 2 + [0, 0.008, 0]], (0.0012, 0.0007), seg=5)
    add(f"{Sd} deep fibular nerve", f"Nervo fibular profundo {lado}", "ner", v, f, src="recon")
    for lat, ptn in (("lateral", "lateral"), ("medial", "medial")):
        n = [k for k in RAW if k.lower() == f"{side} {lat} plantar artery"]
        if n:
            q = V(n[0])
            o_ = np.argsort(q[:, 2])
            st = max(1, (len(o_) - 20) // 5)
            cl = [q[o_[i : i + 20]].mean(0) + [0, -0.002, 0] for i in range(0, len(o_) - 20, st)]
            v, f = tube(cl, (0.0013, 0.0008), seg=5)
            add(f"{Sd} {lat} plantar nerve", f"Nervo plantar {ptn} {lado}", "ner", v, f, src="recon")


# --- reto abdominal (ausente no atlas)
def front(x, y, inset):
    d_, i = cKDTree(skin[skin[:, 2] > 0.0][:, :2]).query([x, y], k=6)
    return np.median(skin[skin[:, 2] > 0.0][i, 2]) - inset


FT = cKDTree(skin[skin[:, 2] > 0.02][:, :2])
FZ = skin[skin[:, 2] > 0.02][:, 2]
for side, sg in (("Right", -1), ("Left", 1)):
    U = np.linspace(0, 1, 34)
    W = np.linspace(0, 1, 9)
    vv = []
    for back in (0, 1):
        for u in U:
            y = 0.905 + u * (1.225 - 0.905)
            wi = 0.026 + 0.034 * min(1, u * 1.6)
            for w in W:
                x = sg * (0.004 + w * wi)
                dd, ii = FT.query([x, y], k=8)
                z = (FZ[ii] / (dd + 0.004)).sum() / (1 / (dd + 0.004)).sum()
                th = (
                    0.011
                    * np.sin(np.pi * min(max(w, 0.0), 1)) ** 0.5
                    * (1 - 0.55 * max([np.exp(-(((u - k) / 0.018) ** 2)) for k in (0.55, 0.72, 0.88)]))
                )
                vv.append([x, y, z - 0.022 + (th if not back else -0.001)])
    n, m = len(U), len(W)
    F = []
    for i in range(n - 1):
        for j in range(m - 1):
            a = i * m + j
            q = [[a, a + 1, a + m], [a + 1, a + m + 1, a + m]]
            F += q
            F += [[x_[0] + n * m, x_[2] + n * m, x_[1] + n * m] for x_ in q]
    F = np.array(F)
    vv = np.array(vv)
    if normals(vv, F)[: n * m, 2].mean() < 0:
        F = F[:, ::-1]
    add(
        f"{side} rectus abdominis",
        f'Músculo reto do abdome {"direito" if sg<0 else "esquerdo"}',
        "mus",
        vv,
        F,
        src="recon",
    )
# --- perizonio
seg = 96
lv = 22
vv = []
body = skin[(abs(skin[:, 0]) < 0.2)]
hd = V("Right third metacarpal bone")
for i in range(lv):
    y = 1.0 - i * (1.0 - 0.765) / (lv - 1)
    s = body[(abs(body[:, 1] - max(y, 0.80)) < 0.012)]
    s = s[abs(s[:, 0]) < 0.185]
    h = ConvexHull(s[:, [0, 2]])
    hp = s[h.vertices][:, [0, 2]]
    c = np.array([0, hp[:, 1].mean()])
    e = h.equations
    for k in range(seg):
        a = 2 * np.pi * k / seg
        dr = np.array([np.sin(a), np.cos(a)])
        dn = e[:, :2] @ dr
        nu = -(e[:, :2] @ c + e[:, 2])
        r = np.where(dn > 1e-9, nu / np.where(dn > 1e-9, dn, 1), 9).min()
        fold = 0.0035 * np.sin(a * 17 + i * 0.25) * min(1, i / 5) + 0.002 * np.sin(a * 31 - i * 0.4)
        r += 0.010 + fold + 0.004 * (1 - min(1, i / 2))
        q = c + dr * r
        vv.append([q[0], y - 0.012 * np.cos(a * 2) * i / lv - 0.01 * np.sin(a + 0.7) * i / lv, q[1]])
F = []
for i in range(lv - 1):
    for k in range(seg):
        a = i * seg + k
        b_ = i * seg + (k + 1) % seg
        F += [[a, a + seg, b_], [b_, a + seg, b_ + seg]]
vv = np.array(vv)
F = np.array(F)
nn = normals(vv, F)
if (nn * (vv - vv.mean(0)))[:, [0, 2]].sum() < 0:
    F = F[:, ::-1]
add("Loincloth", "Perizônio (pano)", "pano", vv, F, src="recon")
sk = P("Skin")
fc = sk["v"][sk["f"]].mean(1)
keep = ~((abs(fc[:, 0]) < 0.075) & (fc[:, 1] > 0.765) & (fc[:, 1] < 0.95) & (fc[:, 2] > -0.0))
sk["v"], sk["f"] = compact(sk["v"], sk["f"][keep])
log("parts", len(parts), "verts", sum(len(p["v"]) for p in parts), "tris", sum(len(p["f"]) for p in parts))
from collections import Counter

print(
    Counter(p["layer"] for p in parts),
    {l: sum(len(p["f"]) for p in parts if p["layer"] == l) for l in set(p["layer"] for p in parts)},
)
print("sem pt:", [p["en"] for p in parts if not p["pt"]])
import pickle

pickle.dump((parts, LM), open(S + "trabalho/parts.pkl", "wb"))
