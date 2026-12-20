// هندسة: مصفوفات بسيطة { pos, nrm, uv, j, w, idx }، دمج وتخفيف وكاتم Bolt-Action.
import { MeshoptSimplifier } from 'meshoptimizer';
await MeshoptSimplifier.ready;
export const empty = () => ({ pos: [], nrm: [], uv: [], j: [], w: [], idx: [] });
export function merge(list) { const o = empty(); for (const g of list) { const b = o.pos.length / 3; for (const k of ['pos', 'nrm', 'uv', 'j', 'w']) for (const v of g[k]) o[k].push(v); for (const i of g.idx) o.idx.push(i + b); } return o; }
export function compact(g) { const m = new Map(), o = empty(), n = g.pos.length / 3, J = g.j.length / n; for (const i of g.idx) { let k = m.get(i); if (k === undefined) { k = m.size; m.set(i, k); for (let c = 0; c < 3; c++) { o.pos.push(g.pos[i * 3 + c]); o.nrm.push(g.nrm[i * 3 + c]); } o.uv.push(g.uv[i * 2], g.uv[i * 2 + 1]); for (let c = 0; c < J; c++) { o.j.push(g.j[i * J + c]); o.w.push(g.w[i * J + c]); } } o.idx.push(k); } return o; }
export function simplify(g, tris, err = .02, flags = []) {
  if (g.idx.length / 3 <= tris) return g; const n = g.pos.length / 3, at = new Float32Array(n * 5); for (let i = 0; i < n; i++) { at.set([g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2], g.uv[i * 2], g.uv[i * 2 + 1]], i * 5); }
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(g.idx), new Float32Array(g.pos), 3, at, 5, [.3, .3, .3, .6, .6], null, tris * 3, err, flags); return compact({ ...g, idx: [...idx] });
}
// قطع متصلة حسب مكان الرؤوس
export function islands(g) {
  const n = g.pos.length / 3, p = Int32Array.from({ length: n }, (_, i) => i), f = i => { while (p[i] !== i) i = p[i] = p[p[i]]; return i; }, K = new Map(); for (let i = 0; i < n; i++) { const k = [0, 1, 2].map(c => Math.round(g.pos[i * 3 + c] * 2e4)).join(); if (K.has(k)) p[f(i)] = f(K.get(k)); else K.set(k, i); }
  for (let i = 0; i < g.idx.length; i += 3) { p[f(g.idx[i + 1])] = f(g.idx[i]); p[f(g.idx[i + 2])] = f(g.idx[i]); }
  const out = new Map(); for (let i = 0; i < g.idx.length; i += 3) { const r = f(g.idx[i]); if (!out.has(r)) out.set(r, []); out.get(r).push(g.idx[i], g.idx[i + 1], g.idx[i + 2]); } return [...out.values()];
}
// كاتم من تصميمنا: مضلّع 10 أضلاع بحلقات وطوق. ملفوف حوالين محور الماسورة، الـUV جوه box (u0,v0,u1,v1)
export function silencer({ x, y, z, len, r, box, joint }) {
  const o = empty(), S = 10, prof = [[0, .52], [.015, .62], [.05, .62], [.055, .92], [.075, 1], [.2, 1], [.215, .88], [.245, .88], [.26, 1], [.72, 1], [.735, .9], [.765, .9], [.78, 1], [.955, 1], [1, .8], [1, .3], [.93, .28]];
  for (let i = 0; i < prof.length - 1; i++) for (let s = 0; s < S; s++) {
    const a = prof[i], b = prof[i + 1], q = k => (k + .5) / S * Math.PI * 2, P = ([t, k], w) => [x + Math.cos(w) * r * k, y + Math.sin(w) * r * k, z - t * len], A = P(a, q(s)), B = P(a, q(s + 1)), C = P(b, q(s + 1)), D = P(b, q(s)), m = q(s + .5), dz = (b[0] - a[0]) * len, dr = (b[1] - a[1]) * r, l = Math.hypot(dz, dr) || 1, n = [Math.cos(m) * dz / l, Math.sin(m) * dz / l, dr / l];
    const k = o.pos.length / 3, U = w => box[0] + (box[2] - box[0]) * w, V = t => box[1] + (box[3] - box[1]) * t; o.pos.push(...A, ...B, ...C, ...D); for (let c = 0; c < 4; c++) { o.nrm.push(...n); o.j.push(joint, 0, 0, 0); o.w.push(1, 0, 0, 0); } o.uv.push(U(s / S), V(a[0]), U((s + 1) / S), V(a[0]), U((s + 1) / S), V(b[0]), U(s / S), V(b[0])); o.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  return o;
}
