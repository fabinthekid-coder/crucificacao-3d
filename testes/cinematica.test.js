// Confere os dados, a pose e as medidas citadas no README. Não precisa de navegador.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const RIG = require('../js/rig.js');

const ler = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'dados', f), 'utf8'));
const meta = ler('anatomia.json');
const malha = zlib.gunzipSync(Buffer.concat(ler('malha.json').map((t) => Buffer.from(t, 'base64'))));
const D = RIG.decode(malha, meta);
const rig = RIG.Rig(meta);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function posar(t, r) {
  const { dq } = rig.pose(t, r);
  const q = new Float32Array(meta.nv * 3);
  for (let i = 0; i < meta.nv; i++) {
    const pesos = [...D.bw.subarray(i * 4, i * 4 + 4)].map((x) => x / 255);
    q.set(rig.skin(dq, [...D.pos.subarray(i * 3, i * 3 + 3)], D.bi.subarray(i * 4, i * 4 + 4), pesos), i * 3);
  }
  return q;
}

test('a malha decodificada bate com o catálogo', () => {
  assert.equal(D.parts.length, 820);
  assert.equal(D.parts.reduce((s, p) => s + p.nv, 0), meta.nv);
  assert.equal(D.idx.length, meta.nf * 3);
  assert.ok(D.idx.every((i) => i < meta.nv));
});

test('toda estrutura tem nome em português', () => {
  assert.deepEqual(D.parts.filter((p) => !p.pt).map((p) => p.en), []);
});

test('em pé, o corpo fica na posição original do atlas', () => {
  const q = posar(0, 0);
  let maior = 0;
  for (let i = 0; i < q.length; i++) maior = Math.max(maior, Math.abs(q[i] - D.pos[i]));
  assert.ok(maior < 1e-4, `desvio de ${maior} m`);
});

test('punhos e pés não saem dos pregos enquanto o corpo sobe e desce', () => {
  const ref = rig.pose(1, 0);
  for (const r of [0, 0.25, 0.5, 0.75, 1]) {
    const p = rig.pose(1, r);
    for (const s of ['Rhand', 'Lhand', 'Rfoot', 'Lfoot'])
      assert.ok(dist(p.P[s], ref.P[s]) < 0.002, `${s} deslocou em r=${r}`);
    for (const s of ['R', 'L']) {
      const n = rig.at(p, s + 'foot', meta.nail[s + 'foot']);
      assert.ok(Math.abs(n[0]) < 0.003, `prego do pé ${s} fora do centro: ${n[0]}`);
    }
  }
});

test('nenhuma malha se rasga na pose da cruz', () => {
  const q = posar(1, 0);
  const lado = (a, i, j) => dist(a.subarray(i * 3, i * 3 + 3), a.subarray(j * 3, j * 3 + 3));
  const ruins = [];
  for (const p of D.parts) {
    let pior = 0;
    for (let k = p.f0 * 3; k < (p.f0 + p.nf) * 3; k += 3)
      for (let e = 0; e < 3; e++) {
        const i = D.idx[k + e];
        const j = D.idx[k + ((e + 1) % 3)];
        pior = Math.max(pior, lado(q, i, j) - lado(D.pos, i, j));
      }
    if (pior > 0.12) ruins.push(`${p.pt}: ${(pior * 100).toFixed(1)} cm`);
  }
  assert.deepEqual(ruins, []);
});

test('medidas dos punhos citadas no README', () => {
  const { fossa, destot } = meta.med.punho; // mm do eixo; a haste tem 4 mm de meia-largura
  assert.ok(fossa['median nerve'] < 4 && fossa['flexor pollicis longus'] < 4);
  assert.ok(fossa['radial artery'] - 4 > 8);
  assert.ok(destot['median nerve'] - 4 > 6 && destot['flexor pollicis longus'] - 4 > 6);
});

test('medidas da lança e dos pés citadas no README', () => {
  const h = Object.fromEntries(meta.med.lanca.hits.map(([mm, nome]) => [nome, mm]));
  assert.ok(h['Right lung surface'] < h['Pericardial sac']);
  assert.ok(h['Pericardial sac'] < h['Wall of ventricle']);
  assert.ok(Math.abs(h['Wall of ventricle'] - 120) < 6);
  assert.ok(Math.abs(meta.med.pe.R + meta.med.pe.L - 95) < 3);
});
