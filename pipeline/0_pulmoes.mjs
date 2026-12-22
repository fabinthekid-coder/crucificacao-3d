import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const S = new URL('./', import.meta.url).pathname;
import { MeshoptDecoder as D } from 'meshoptimizer';
await D.ready;
const g = fs.readFileSync(S + 'node_modules/open-anatomy-3d/models/anatomy-male.glb');
const n = g.readUInt32LE(12),
  J = JSON.parse(g.subarray(20, 20 + n)),
  B = g.subarray(28 + n);
const out = {};
const T = {
    5120: Int8Array,
    5121: Uint8Array,
    5122: Int16Array,
    5123: Uint16Array,
    5125: Uint32Array,
    5126: Float32Array,
  },
  K = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function acc(i) {
  const a = J.accessors[i],
    bv = J.bufferViews[a.bufferView],
    e = (bv.extensions || {}).EXT_meshopt_compression || (bv.extensions || {}).KHR_meshopt_compression;
  let buf;
  if (e) {
    buf = new Uint8Array(e.count * e.byteStride);
    D.decodeGltfBuffer(
      buf,
      e.count,
      e.byteStride,
      B.subarray(e.byteOffset || 0, (e.byteOffset || 0) + e.byteLength),
      e.mode,
      e.filter,
    );
  } else buf = new Uint8Array(B.subarray(bv.byteOffset, bv.byteOffset + bv.byteLength));
  const C = T[a.componentType],
    k = K[a.type],
    st = (e ? e.byteStride : bv.byteStride) || k * C.BYTES_PER_ELEMENT,
    dv = new Uint8Array(buf),
    r = [];
  for (let q = 0; q < a.count; q++) {
    const o = (a.byteOffset || 0) + q * st,
      s = new C(dv.slice(o, o + k * C.BYTES_PER_ELEMENT).buffer);
    for (let j = 0; j < k; j++)
      r.push(a.normalized ? s[j] / ({ 5120: 127, 5122: 32767 }[a.componentType] || 1) : s[j]);
  }
  return r;
}
for (const d of J.nodes)
  if (['lung_l', 'lung_r', 'liver'].includes(d.name)) {
    const p = J.meshes[d.mesh].primitives[0];
    out[d.name] = {
      v: acc(p.attributes.POSITION).map((x, i) => x * d.scale[i % 3] + d.translation[i % 3]),
      f: acc(p.indices),
    };
  }
fs.writeFileSync(S + 'trabalho/lungs.json', JSON.stringify(out));
console.log(Object.entries(out).map(([k, o]) => k + ' ' + o.v.length / 3 + ' ' + o.f.length / 3));
