// Reads the packed character files made by scripts/build_people.py.
import { T } from './core.js';
export async function loadMesh(url) {
  const b = await fetch(url).then(r => { if (!r.ok) throw Error(url); return r.json(); }).then(s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer), L = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, L))), n = h.n; let o = 4 + L;
  const P = new Int16Array(b, o, n * 3); o += n * 6; const N = new Int8Array(b, o, n * 3); o += n * 3; const C = new Uint8Array(b, o, n * 3); o += n * 3; const K = new Uint8Array(b, o, n); o += n; const J = new Uint8Array(b, o, n * 4); o += n * 4; const W = new Uint8Array(b, o, n * 4); o += n * 4; o += o % 2;
  const g = new T.BufferGeometry(), p = new Float32Array(n * 3), c = new Float32Array(n * 3), k = new Float32Array(n), q = new T.Color();
  for (let i = 0; i < n * 3; i++) p[i] = P[i] * h.s; for (let i = 0; i < n; i++) { q.setRGB(C[i * 3] / 255, C[i * 3 + 1] / 255, C[i * 3 + 2] / 255, T.SRGBColorSpace); c[i * 3] = q.r; c[i * 3 + 1] = q.g; c[i * 3 + 2] = q.b; k[i] = K[i]; }
  g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(N.slice(), 3, true)); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setAttribute('aKind', new T.BufferAttribute(k, 1));
  g.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(J), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W.slice(), 4, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(b, o, h.m * 3), 1));
  return { geo: g, bones: h.bones, h: h.h };
}
