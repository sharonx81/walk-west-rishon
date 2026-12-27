// Small geometry toolkit: merged coloured primitives and organic bodies from blended capsules.
import { T, rnd } from './core.js';
/** Collects boxes/cylinders/… with colours into one geometry. extra(name,size): per-part attribute value */
export class Kit {
  constructor() { this.p = []; }
  add(g, col = 0xffffff, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, body = 0) {
    g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1)));
    this.p.push([g, new T.Color(col), body]); return this;
  }
  box(w, h, d, col, x, y, z, rx, ry, rz, b) { return this.add(new T.BoxGeometry(w, h, d), col, x, y, z, rx, ry, rz, b); }
  cyl(r1, r2, h, n, col, x, y, z, rx, ry, rz, b) { return this.add(new T.CylinderGeometry(r1, r2, h, n), col, x, y, z, rx, ry, rz, b); }
  sph(r, col, x, y, z, n = 10, b) { return this.add(new T.SphereGeometry(r, n, n * .7 | 0), col, x, y, z, 0, 0, 0, b); }
  done() {
    let n = 0; for (const [g] of this.p) n += g.attributes.position.count;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), B = new Float32Array(n); let o = 0;
    for (const [g, c, b] of this.p) { const k = g.attributes.position.count; P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); for (let i = 0; i < k; i++) { C[(o + i) * 3] = c.r; C[(o + i) * 3 + 1] = c.g; C[(o + i) * 3 + 2] = c.b; B[o + i] = b; } o += k; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('aBody', new T.BufferAttribute(B, 1)); return g;
  }
}
/** Surface-nets mesh of smoothly blended tapered capsules. parts: [ax,ay,az,bx,by,bz,r1,r2,colour,bone] */
export function blob(parts, h, k = .02, tint, soft = k * .35) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  const ps = parts.map(p => { for (let i = 0; i < 3; i++) { const r = Math.max(p[6], p[7]) + k + h * 2; lo[i] = Math.min(lo[i], p[i] - r, p[i + 3] - r); hi[i] = Math.max(hi[i], p[i] + r, p[i + 3] + r); } const dx = p[3] - p[0], dy = p[4] - p[1], dz = p[5] - p[2]; return { p, dx, dy, dz, l: dx * dx + dy * dy + dz * dz || 1e-9, c: new T.Color(p[8]), b: p[9] | 0 }; });
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / h) + 1), [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz), ds = new Float32Array(ps.length);
  const dist = (x, y, z, all) => { let r = 1e9; for (let i = 0; i < ps.length; i++) { const { p, dx, dy, dz, l } = ps[i], X = x - p[0], Y = y - p[1], Z = z - p[2]; let t = (X * dx + Y * dy + Z * dz) / l; t = t < 0 ? 0 : t > 1 ? 1 : t; const d = Math.hypot(X - dx * t, Y - dy * t, Z - dz * t) - (p[6] + (p[7] - p[6]) * t); if (all) ds[i] = d; const q = Math.max(k - Math.abs(r - d), 0) / k; r = Math.min(r, d) - q * q * k * .25; } return r; };
  for (let z = 0, i = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) F[i] = dist(lo[0] + x * h, lo[1] + y * h, lo[2] + z * h);
  const V = [], I = [], id = new Int32Array(nx * ny * nz).fill(-1), at = (x, y, z) => x + nx * (y + ny * z);
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let c = 0, sx = 0, sy = 0, sz = 0;
    for (let e = 0; e < 12; e++) { const ax = e >> 2, u = e & 1, v = e >> 1 & 1, a = ax ? [ax == 1 ? u : u, ax == 1 ? 0 : v, ax == 1 ? v : 0] : [0, u, v], b = [...a]; b[ax] = 1; const f0 = F[at(x + a[0], y + a[1], z + a[2])], f1 = F[at(x + b[0], y + b[1], z + b[2])]; if (f0 < 0 != f1 < 0) { const t = f0 / (f0 - f1); sx += a[0] + (b[0] - a[0]) * t; sy += a[1] + (b[1] - a[1]) * t; sz += a[2] + (b[2] - a[2]) * t; c++; } }
    if (c) { id[at(x, y, z)] = V.length / 3; V.push(lo[0] + (x + sx / c) * h, lo[1] + (y + sy / c) * h, lo[2] + (z + sz / c) * h); }
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const f = F[at(x, y, z)] < 0;
    if (f != F[at(x + 1, y, z)] < 0) quad(id[at(x, y - 1, z - 1)], id[at(x, y, z - 1)], id[at(x, y, z)], id[at(x, y - 1, z)], f);
    if (f != F[at(x, y + 1, z)] < 0) quad(id[at(x - 1, y, z - 1)], id[at(x - 1, y, z)], id[at(x, y, z)], id[at(x, y, z - 1)], f);
    if (f != F[at(x, y, z + 1)] < 0) quad(id[at(x - 1, y - 1, z)], id[at(x, y - 1, z)], id[at(x, y, z)], id[at(x - 1, y, z)], f);
  }
  const m = V.length / 3, N = new Float32Array(m * 3), C = new Float32Array(m * 3), SI = new Uint16Array(m * 4), SW = new Float32Array(m * 4), e = h * .6, col = new T.Color();
  for (let i = 0; i < m; i++) {
    const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2]; let a = dist(x + e, y, z) - dist(x - e, y, z), b = dist(x, y + e, z) - dist(x, y - e, z), c = dist(x, y, z + e) - dist(x, y, z - e); const l = Math.hypot(a, b, c) || 1; N.set([a / l, b / l, c / l], i * 3);
    dist(x, y, z, 1); const bw = {}; let W = 0; col.setRGB(0, 0, 0);
    ps.forEach((q, j) => { const w = Math.exp(-Math.max(ds[j], -.5 * k) / soft); W += w; col.r += q.c.r * w; col.g += q.c.g * w; col.b += q.c.b * w; bw[q.b] = (bw[q.b] || 0) + w; });
    col.multiplyScalar(1 / W); tint && tint(col, x, y, z); C.set([col.r, col.g, col.b], i * 3);
    const top = Object.entries(bw).sort((p, q) => q[1] - p[1]).slice(0, 4), s = top.reduce((p, q) => p + q[1], 0); top.forEach(([b, w], j) => { SI[i * 4 + j] = +b; SW[i * 4 + j] = w / s; });
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(SW, 4)); g.setIndex(I); return g;
}
const dm = new T.Object3D(), dc = new T.Color();
/** Instances from [{x,y,z,ry,rx,s|sx,sy,sz,c}] */
export function inst(geo, material, list, shadow = true) {
  const m = new T.InstancedMesh(geo, material, Math.max(1, list.length)); m.count = list.length;
  list.forEach((o, i) => { dm.position.set(o.x, o.y || 0, o.z); dm.rotation.set(o.rx || 0, o.ry || 0, 0, 'YXZ'); dm.scale.set(o.sx || o.s || 1, o.sy || o.s || 1, o.sz || o.s || 1); dm.updateMatrix(); m.setMatrixAt(i, dm.matrix); if (o.c !== undefined) m.setColorAt(i, dc.set(o.c)); });
  m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); return m;
}
/** Same, split into square cells so off-screen parts are skipped */
export function cells(geo, material, list, size = 300, shadow = true) {
  const g = new Map(); for (const o of list) { const k = Math.floor(o.x / size) + ',' + Math.floor(o.z / size); g.has(k) || g.set(k, []); g.get(k).push(o); }
  const G = new T.Group(); for (const l of g.values()) G.add(inst(geo, material, l, shadow)); return G;
}
export { rnd };
