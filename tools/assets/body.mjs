// جسم اللاعب لمنظور ورا الكتف: كتاف وضهر وراس بطاقية وسماعة وشنطة. متولّد كله من معادلات (SDF)، مفيش أصل خارجي.
// المقاسات بالمتر، الأصل عند أسفل الرقبة، وشّه ناحية -z. الألوان على الرؤوس (COLOR_0)، من غير صور.
import { THREE } from './rig.mjs';
export const V = (x, y, z) => new THREE.Vector3(x, y, z), mixc = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), rgb = h => new THREE.Color(h).toArray(), sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
export const ell = (p, c, r) => { const x = (p.x - c[0]) / r[0], y = (p.y - c[1]) / r[1], z = (p.z - c[2]) / r[2], k0 = Math.hypot(x, y, z), k1 = Math.hypot(x / r[0], y / r[1], z / r[2]); return k1 ? k0 * (k0 - 1) / k1 : -Math.min(...r); };
export const cap = (p, a, b, r, r2 = r) => { const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], px = p.x - a[0], py = p.y - a[1], pz = p.z - a[2], t = Math.max(0, Math.min(1, (px * ax + py * ay + pz * az) / (ax * ax + ay * ay + az * az))); return Math.hypot(px - ax * t, py - ay * t, pz - az * t) - (r + (r2 - r) * t); };
export const box = (p, c, b, r) => { const x = Math.abs(p.x - c[0]) - b[0] + r, y = Math.abs(p.y - c[1]) - b[1] + r, z = Math.abs(p.z - c[2]) - b[2] + r; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r; };
const C = { coat: rgb('#4b5038'), vest: rgb('#262b30'), pack: rgb('#3b4233'), dark: rgb('#1d2125'), cap: rgb('#2d3338'), hot: rgb('#ff5a1f'), web: rgb('#14171a') };
// كل قطعة: المسافة ولونها
const fold = p => Math.sin(p.y * 46 + Math.sin(p.x * 19 + p.z * 13) * 1.9) * .0035 * sm(.02, .16, Math.abs(p.x)) ;
const parts = [
  [p => { const m = { x: Math.abs(p.x), y: p.y, z: p.z }; let d = box(p, [0, -.3, .005], [.172, .27, .098], .085); d = smin(d, ell(m, [.07, -.13, -.02], [.12, .13, .105]), .06); d = smin(d, cap(m, [.03, -.005, .012], [.17, -.055, .004], .058, .064), .05); d = smin(d, cap(m, [.18, -.062, 0], [.205, -.13, 0], .068, .062), .05); return d + fold(p); }, () => C.coat],
  [p => { let d = box(p, [0, -.285, .006], [.158, .185, .116], .05); const m = { x: Math.abs(p.x), y: p.y, z: p.z }; d = smin(d, cap(m, [.1, -.14, .098], [.1, .012, .04], .03), .02); d = smin(d, cap(m, [.1, .012, .04], [.1, -.06, -.088], .03), .02); return d; }, p => Math.abs(p.x) > .07 && Math.abs(p.x) < .125 && p.y > -.11 ? C.web : (Math.abs((p.y + 2) % .052 - .026) < .006 ? mixc(C.vest, C.web, .8) : C.vest)],
  [p => smin(box(p, [0, -.25, .165], [.112, .145, .062], .04), box(p, [0, -.31, .228], [.082, .062, .022], .018), .018), p => { if (Math.abs(p.y + .115) < .008 && p.z > .12) return C.hot; if (Math.abs(Math.abs(p.x) - .062) < .011) return C.web; return Math.abs(p.y + .243) < .0035 && p.z > .2 ? C.web : C.pack; }],
  [p => { let d = cap(p, [0, -.03, .005], [0, .075, -.012], .062, .056); d = smin(d, box(p, [0, .012, .0], [.072, .036, .068], .034), .03); return d - Math.sin(p.y * 190) * .0012; }, () => C.dark],
  [p => ell(p, [0, .155, -.022], [.08, .112, .098]), p => C.dark],
  [p => { let d = ell(p, [0, .18, -.018], [.0885, .1, .106]); d = Math.max(d, .135 - p.y - (p.z + .02) * .12); d = smin(d, Math.max(ell(p, [0, .152, -.018], [.0955, .1, .112]), Math.abs(p.y - .152 + (p.z + .02) * .12) - .021), .012); return d - Math.sin(Math.atan2(p.x, p.z + .018) * 46) * .0011; }, p => Math.abs(p.x) < .017 && p.z > .06 && Math.abs(p.y - .142) < .011 ? C.hot : C.cap],
  [p => { const m = { x: Math.abs(p.x), y: p.y, z: p.z }; const cup = Math.max(Math.hypot((p.y - .125) * .92, p.z + .012) - .044, Math.abs(m.x - .097) - .019) - .006; const bow = Math.max(Math.abs(Math.hypot(p.x, (p.y - .135) * .86) - .104) - .006, Math.abs(p.z + .012) - .013, .13 - p.y) - .003; return Math.min(cup, bow); }, p => Math.abs(p.x) > .111 && Math.abs(p.y - .125) < .026 && Math.abs(p.z + .012) < .0085 ? C.hot : C.web],
];
const sdf = p => { let b = 9, i = 0; for (let k = 0; k < parts.length; k++) { const d = parts[k][0](p); if (d < b) { b = d; i = k; } } return [Math.max(b, -.5 - p.y), i]; };

// surface nets: رأس في كل خلية السطح بيعدّي فيها، وبعدين ننزّله على السطح بالظبط. مشتركة مع قطع الحماية (armor.mjs).
// field(p) → [المسافة, رقم الجزء]، paint(رقم الجزء, p) → لون، lo وsize حدود الشبكة بالمتر، h حجم الخلية
export function nets(field, paint, lo, size, h, { ao: AO = [[.015, .4], [.04, .35], [.09, .25]], steps = 2 } = {}) {
  const n = size.map(x => Math.ceil(x / h)), [X, Y, Z] = n, at = (i, j, k) => i + X * (j + Y * k), F = new Float32Array(X * Y * Z), p = V(); for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) F[at(i, j, k)] = field(p.set(lo.x + i * h, lo.y + j * h, lo.z + k * h))[0];
  const id = new Int32Array(F.length).fill(-1), o = { pos: [], nrm: [], col: [], idx: [] }, E = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) E.push([a, a | b]);
  const grad = (p, e = .0015) => { const d = (x, y, z) => field(V(p.x + x, p.y + y, p.z + z))[0]; return V(d(e, 0, 0) - d(-e, 0, 0), d(0, e, 0) - d(0, -e, 0), d(0, 0, e) - d(0, 0, -e)).normalize(); };
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    const c = []; for (let a = 0; a < 8; a++) c.push(F[at(i + (a & 1), j + (a >> 1 & 1), k + (a >> 2))]); if (c.every(v => v > 0) || c.every(v => v <= 0)) continue;
    const s = V(); let m = 0; for (const [a, b] of E) if (c[a] > 0 !== c[b] > 0) { const t = c[a] / (c[a] - c[b]), q = b => V(b & 1, b >> 1 & 1, b >> 2); s.add(q(a).lerp(q(b), t)); m++; } s.multiplyScalar(1 / m).add(V(i, j, k)).multiplyScalar(h).add(lo); for (let t = 0; t < steps; t++) s.addScaledVector(grad(s), -field(s)[0]);
    const g = grad(s), [, w] = field(V(s.x, s.y, s.z)); let ao = 0; for (const [r, q] of AO) ao += q * Math.max(0, Math.min(1, field(s.clone().addScaledVector(g, r))[0] / r)); ao = .28 + .72 * ao; const col = paint(w, s), dust = 1 + .06 * Math.sin(s.x * 310) * Math.sin(s.y * 290) * Math.sin(s.z * 270);
    id[at(i, j, k)] = o.pos.length / 3; o.pos.push(s.x, s.y, s.z); o.nrm.push(g.x, g.y, g.z); o.col.push(...col.map(x => Math.min(1, x * ao * dust)));
  }
  const ax = [1, X, X * Y]; for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) for (let d = 0; d < 3; d++) { const a = at(i, j, k), b = a + ax[d]; if (F[a] > 0 === F[b] > 0) continue; const u = ax[(d + 1) % 3], v = ax[(d + 2) % 3], q = [a, a - u, a - u - v, a - v].map(x => id[x]); if (q.some(x => x < 0)) continue; F[a] <= 0 ? o.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]) : o.idx.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
  return o;
}
export const bodyMesh = (h = .0085) => nets(sdf, (w, s) => parts[w][1](s), V(-.3, -.52, -.16), [.6, .84, .42], h);
