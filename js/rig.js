// Cinemática do modelo: posição anatômica <-> posição na cruz.
// Cada segmento gira em torno da sua articulação; punhos e pés ficam presos aos pregos
// e cotovelos/joelhos são resolvidos por cinemática inversa.
(function (root) {
  const D = Math.PI / 180;
  const V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: (a) => Math.hypot(a[0], a[1], a[2]),
    norm: (a) => {
      const l = Math.hypot(a[0], a[1], a[2]) || 1;
      return [a[0] / l, a[1] / l, a[2] / l];
    },
    mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  };
  // quatérnios [x,y,z,w]
  const Q = {
    id: [0, 0, 0, 1],
    ax: (x, y, z, deg) => {
      const s = Math.sin((deg * D) / 2);
      return [x * s, y * s, z * s, Math.cos((deg * D) / 2)];
    },
    mul: (a, b) => [
      a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
      a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
      a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
    ],
    inv: (a) => [-a[0], -a[1], -a[2], a[3]],
    rot: (q, v) => {
      const u = [q[0], q[1], q[2]],
        c = V.cross(u, v),
        c2 = V.cross(u, c);
      return [
        v[0] + 2 * (q[3] * c[0] + c2[0]),
        v[1] + 2 * (q[3] * c[1] + c2[1]),
        v[2] + 2 * (q[3] * c[2] + c2[2]),
      ];
    },
    arc: (a, b) => {
      a = V.norm(a);
      b = V.norm(b);
      const c = V.cross(a, b),
        w = 1 + V.dot(a, b),
        l = Math.hypot(c[0], c[1], c[2], w);
      return l < 1e-6 ? [1, 0, 0, 0] : [c[0] / l, c[1] / l, c[2] / l, w / l];
    },
    slerp0: (b, t) => {
      if (b[3] < 0) b = b.map((x) => -x);
      const th = Math.acos(Math.min(1, b[3])),
        s = Math.sin(th);
      if (s < 1e-5) return b;
      const k = Math.sin(t * th) / s;
      return [b[0] * k, b[1] * k, b[2] * k, Math.cos(t * th)];
    },
  };
  const CROSS = { H: 2.4, W: 1.8, sw: 0.19, sd: 0.15, ph: 0.19, pd: 0.15, front: -0.15 }; // metros: stipes, patibulum (Fig. 2) e seção adotada

  function Rig(data) {
    const J = data.J,
      N = data.nail,
      seg = data.seg,
      ix = {};
    seg.forEach((s, i) => (ix[s] = i));
    const par = {};
    par.pelvis = null;
    par.lumbar = 'pelvis';
    par.thorax = 'lumbar';
    par.neck = 'thorax';
    par.head = 'neck';
    for (const s of 'RL') {
      par[s + 'clav'] = 'thorax';
      par[s + 'scap'] = s + 'clav';
      par[s + 'hum'] = s + 'scap';
      par[s + 'fore'] = s + 'hum';
      par[s + 'hand'] = s + 'fore';
      for (let k = 0; k < 5; k++) {
        par[s + 'f' + k + '1'] = s + 'hand';
        if (k) {
          par[s + 'f' + k + '2'] = s + 'f' + k + '1';
          par[s + 'f' + k + '3'] = s + 'f' + k + '2';
        } else par[s + 'f03'] = s + 'f01';
      }
      par[s + 'thigh'] = 'pelvis';
      par[s + 'shank'] = s + 'thigh';
      par[s + 'foot'] = s + 'shank';
    }
    const L = (a, b) => V.len(V.sub(J[a], J[b])),
      zs = CROSS.front;
    const armL = L('Rhum', 'Rfore') + L('Rfore', 'Rhand'),
      wristY = CROSS.H + CROSS.ph / 2,
      A0 = 25;
    let anchor = null;

    function trunk(r) {
      // globais do tronco e cintura escapular, com a pelve em sua posição anatômica
      const G = {},
        P = {};
      const mix = (a, b) => a + (b - a) * r;
      G.pelvis = Q.ax(1, 0, 0, mix(-3, 0));
      G.lumbar = Q.ax(1, 0, 0, mix(4, 1));
      G.thorax = Q.ax(1, 0, 0, mix(12, 4));
      G.neck = Q.mul(Q.ax(0, 0, 1, mix(5, 1)), Q.ax(1, 0, 0, mix(27, 6)));
      G.head = Q.mul(Q.ax(0, 1, 0, mix(-8, 0)), Q.mul(Q.ax(0, 0, 1, mix(11, 2)), Q.ax(1, 0, 0, mix(43, 4))));
      for (const [s, g] of [
        ['R', -1],
        ['L', 1],
      ]) {
        G[s + 'clav'] = Q.mul(G.thorax, Q.ax(0, 0, g, mix(26, 14)));
        G[s + 'scap'] = Q.mul(G.thorax, Q.ax(0, 0, g, mix(40, 30)));
      }
      P.pelvis = J.pelvis.slice();
      for (const n of [
        'lumbar',
        'thorax',
        'neck',
        'head',
        'Rclav',
        'Rscap',
        'Rhum',
        'Lclav',
        'Lscap',
        'Lhum',
        'Rthigh',
        'Lthigh',
      ]) {
        const p = par[n];
        P[n] = V.add(P[p], Q.rot(G[p], V.sub(J[n], J[p])));
      }
      return { G, P };
    }
    function ik(a, c, l1, l2, pole) {
      // articulação intermediária
      let d = V.sub(c, a),
        D0 = V.len(d);
      const u = V.norm(d),
        dd = Math.min(D0, (l1 + l2) * 0.9995),
        x = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd),
        h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
      const w = V.norm(V.sub(pole, V.mul(u, V.dot(pole, u))));
      return V.add(a, V.add(V.mul(u, x), V.mul(w, h)));
    }
    function footG(s) {
      const d = V.sub(N[s + 'foot'], J[s + 'foot']),
        yaw = -Math.atan2(d[0], d[2]) / D,
        g = s === 'R' ? 1 : -1;
      return Q.mul(Q.ax(0, 0, 1, g * 17), Q.mul(Q.ax(1, 0, 0, s === 'R' ? 103 : 90), Q.ax(0, 1, 0, yaw)));
    }
    function setup() {
      const { P } = trunk(0),
        sh = P.Lhum,
        sx = Math.abs(sh[0]);
      // alcance do braço quase estendido; desconta a distância do ombro à madeira em profundidade
      const alc = armL * 0.992,
        subida = alc * Math.sin(A0 * D),
        fundo = sh[2] - (zs + 0.034),
        lado = Math.sqrt(alc * alc - subida * subida - fundo * fundo);
      const rootY = wristY - subida - sh[1];
      const wrist = {
        R: [-(sx + lado), wristY, zs + 0.034],
        L: [sx + lado, wristY, zs + 0.034],
      };
      // pés: o esquerdo contra o stipes, o direito por cima, um só prego
      const hipY = P.Lthigh[1] + rootY,
        foot = {},
        nailY = hipY - 0.79;
      let z = zs + 0.003;
      for (const s of ['L', 'R']) {
        const G = footG(s),
          b = N[s + 'footbot'],
          t = N[s + 'foottop'];
        foot[s] = { G, p: V.sub([0, nailY, z], Q.rot(G, V.sub(b, J[s + 'foot']))) };
        z = V.add(foot[s].p, Q.rot(G, V.sub(t, J[s + 'foot'])))[2] + 0.004;
      }
      anchor = { rootY, wrist, foot, nailY, footTop: z };
    }
    setup();

    // t: 0 = em pé, 1 = na cruz · r: 0 = corpo cedido, 1 = corpo erguido
    function pose(t, r) {
      const T = trunk(r),
        G = T.G,
        P = T.P,
        dy = anchor.rootY + 0.105 * r,
        up = [0, dy, 0];
      for (const k in P) P[k] = V.add(P[k], up);
      const info = {};
      for (const [s, g] of [
        ['R', -1],
        ['L', 1],
      ]) {
        const sh = P[s + 'hum'],
          w = anchor.wrist[s],
          el = ik(sh, w, L(s + 'hum', s + 'fore'), L(s + 'fore', s + 'hand'), [0, -1, 0.35]);
        const base = Q.mul(G.thorax, Q.ax(0, 0, g, 92));
        G[s + 'hum'] = Q.mul(Q.arc(Q.rot(base, V.sub(J[s + 'fore'], J[s + 'hum'])), V.sub(el, sh)), base);
        P[s + 'fore'] = el;
        G[s + 'fore'] = Q.mul(
          Q.arc(Q.rot(G[s + 'hum'], V.sub(J[s + 'hand'], J[s + 'fore'])), V.sub(w, el)),
          G[s + 'hum'],
        );
        P[s + 'hand'] = w;
        const hb = Q.ax(0, 0, g, 90);
        G[s + 'hand'] = Q.mul(Q.arc(Q.rot(hb, V.sub(J[s + 'f21'], J[s + 'hand'])), [g, 0.16, 0.1]), hb);
        info[s + 'ang'] = Math.asin((w[1] - sh[1]) / V.len(V.sub(w, sh))) / D;
        for (let k = 0; k < 5; k++) {
          const H = G[s + 'hand'],
            f = k ? [-38 - 4 * k, -52, -34] : [-14, 0, -24];
          if (k) {
            G[s + 'f' + k + '1'] = Q.mul(H, Q.ax(1, 0, 0, f[0]));
            G[s + 'f' + k + '2'] = Q.mul(H, Q.ax(1, 0, 0, f[0] + f[1]));
            G[s + 'f' + k + '3'] = Q.mul(H, Q.ax(1, 0, 0, f[0] + f[1] + f[2]));
          } else {
            const a = Q.mul(H, Q.ax(0, -g, 0, 22));
            G[s + 'f01'] = Q.mul(a, Q.ax(1, 0, 0, f[0]));
            G[s + 'f03'] = Q.mul(a, Q.ax(1, 0, 0, f[0] + f[2]));
          }
        }
        const hip = P[s + 'thigh'],
          F = anchor.foot[s],
          kn = ik(hip, F.p, L(s + 'thigh', s + 'shank'), L(s + 'shank', s + 'foot'), [g * 0.22, 0, 1]);
        G[s + 'thigh'] = Q.arc(V.sub(J[s + 'shank'], J[s + 'thigh']), V.sub(kn, hip));
        P[s + 'shank'] = kn;
        G[s + 'shank'] = Q.mul(
          Q.arc(Q.rot(G[s + 'thigh'], V.sub(J[s + 'foot'], J[s + 'shank'])), V.sub(F.p, kn)),
          G[s + 'thigh'],
        );
        P[s + 'foot'] = F.p;
        G[s + 'foot'] = F.G;
        info[s + 'knee'] =
          180 -
          Math.acos(Math.max(-1, Math.min(1, V.dot(V.norm(V.sub(hip, kn)), V.norm(V.sub(F.p, kn)))))) / D;
      }
      // interpolação para a posição anatômica pelos ângulos locais
      const g = {},
        p = {},
        out = new Float32Array(seg.length * 8);
      for (const n of seg) {
        const q = par[n];
        if (!q) {
          g[n] = Q.slerp0(G[n], t);
          p[n] = V.mix(J[n], P[n], t);
        } else {
          g[n] = Q.mul(g[q], Q.slerp0(Q.mul(Q.inv(G[q]), G[n]), t));
          p[n] = V.add(p[q], Q.rot(g[q], V.sub(J[n], J[q])));
        }
        const i = ix[n],
          R = g[n],
          T0 = V.sub(p[n], Q.rot(R, J[n])),
          d = Q.mul([T0[0] / 2, T0[1] / 2, T0[2] / 2, 0], R);
        for (let k = 0; k < 4; k++) {
          out[i * 8 + k] = R[k];
          out[i * 8 + 4 + k] = d[k];
        }
      }
      return { dq: out, G: g, P: p, info };
    }
    const at = (ps, n, x) => V.add(ps.P[n], Q.rot(ps.G[n], V.sub(x, J[n])));
    function skin(dq, x, b, w) {
      const r = [0, 0, 0, 0],
        d = [0, 0, 0, 0],
        o = b[0] * 8;
      for (let k = 0; k < 4; k++) {
        if (!w[k]) continue;
        const i = b[k] * 8,
          s =
            dq[i] * dq[o] + dq[i + 1] * dq[o + 1] + dq[i + 2] * dq[o + 2] + dq[i + 3] * dq[o + 3] < 0
              ? -w[k]
              : w[k];
        for (let j = 0; j < 4; j++) {
          r[j] += dq[i + j] * s;
          d[j] += dq[i + 4 + j] * s;
        }
      }
      const l = Math.hypot(...r);
      for (let j = 0; j < 4; j++) {
        r[j] /= l;
        d[j] /= l;
      }
      const tr = Q.mul(d, Q.inv(r));
      return V.add(Q.rot(r, x), [2 * tr[0], 2 * tr[1], 2 * tr[2]]);
    }
    return { pose, at, skin, anchor, J, N, ix, armL };
  }
  // decodifica anatomia.bin (deltas em planos de bytes)
  function decode(buf, meta) {
    const nv = meta.nv,
      nf = meta.nf;
    let o = 0;
    const un = (n, k, sc, C) => {
      const out = new C(n * k);
      for (let c = 0; c < k; c++) {
        let a = 0;
        for (let i = 0; i < n; i++) {
          const z = buf[o + i] | (buf[o + n + i] << 8);
          a += z & 1 ? -(z + 1) / 2 : z / 2;
          out[i * k + c] = a * sc;
        }
        o += 2 * n;
      }
      return out;
    };
    const by = (n, k, C) => {
      const out = new C(n * k);
      for (let c = 0; c < k; c++) {
        for (let i = 0; i < n; i++) out[i * k + c] = buf[o + i];
        o += n;
      }
      return out;
    };
    const pos = un(nv, 3, 1e-4, Float32Array),
      oct = by(nv, 2, Int8Array),
      bi = by(nv, 4, Uint8Array),
      bw = by(nv, 4, Uint8Array),
      rel = un(nf * 3, 1, 1, Uint32Array);
    const nor = new Int8Array(nv * 4);
    for (let i = 0; i < nv; i++) {
      let x = oct[i * 2] / 127,
        y = oct[i * 2 + 1] / 127,
        z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) {
        const X = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1);
        y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1);
        x = X;
      }
      const l = 127 / Math.hypot(x, y, z);
      nor[i * 4] = x * l;
      nor[i * 4 + 1] = y * l;
      nor[i * 4 + 2] = z * l;
    }
    const pid = new Uint16Array(nv),
      parts = [];
    let v = 0,
      f = 0;
    meta.parts.forEach((p, i) => {
      parts.push({
        i,
        en: p[0],
        pt: p[1],
        layer: meta.layers[p[2]],
        v0: v,
        nv: p[3],
        f0: f,
        nf: p[4],
        recon: !!p[5],
      });
      pid.fill(i, v, v + p[3]);
      for (let k = f * 3; k < (f + p[4]) * 3; k++) rel[k] += v;
      v += p[3];
      f += p[4];
    });
    return { pos, nor, bi, bw, idx: rel, pid, parts };
  }
  const api = { Rig, decode, V, Q, CROSS };
  if (typeof module !== 'undefined') module.exports = api;
  else root.RIG = api;
})(typeof self !== 'undefined' ? self : this);
