// إيدين بجوانتي ماسكة السلاح: هندسة بالكود بس، كل إيد Mesh واحدة بألوان على الرؤوس.
// المقاسات بالمتر في إحداثيات السلاح: -z ناحية الماسورة، +y فوق، +x يمين.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), rad = Math.PI / 180, at = (p, d, k) => p.clone().addScaledVector(d, k), mix = (a, b, t) => a.clone().lerp(b, t);
const col = h => new THREE.Color(h), GLOVE = col('#2d3238'), PAD = col('#434a52'), BACK = col('#383e45'), HOT = col('#ff5a1f'), SLEEVE = col('#4a4f48'), FOLD = col('#3c413b');
const skin = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .78, metalness: .04 });
// طول عُقل كل صباع، من السبابة للخنصر، ومكانه على عرض الكف
const FING = [[.043, .026, .021], [.047, .029, .022], [.044, .027, .021], [.035, .021, .019]], W = .0215;

class Shape {
  constructor() { this.p = []; this.c = []; }
  tri(a, b, c, k) { for (const v of [a, b, c]) { this.p.push(v.x, v.y, v.z); this.c.push(k.r, k.g, k.b); } }
  // أنبوبة على مسار: كل حلقة {p مركز, w نص العرض, t نص التخانة, k لون القطعة اللي بعدها}، وside اتجاه العرض
  tube(rings, side, n = 8, sq = .55) {
    const loops = rings.map((r, i) => {
      const a = rings[Math.max(0, i - 1)].p, b = rings[Math.min(rings.length - 1, i + 1)].p, d = (r.d || b.clone().sub(a)).clone().normalize(), s = at(r.s || side, d, -(r.s || side).dot(d)).normalize(), u = d.clone().cross(s);
      return Array.from({ length: n }, (_, j) => { const q = (j + .5) / n * Math.PI * 2, f = v => Math.sign(v) * Math.abs(v) ** sq; return at(at(r.p, s, f(Math.cos(q)) * r.w), u, f(Math.sin(q)) * r.t); });
    });
    for (let i = 0; i < loops.length - 1; i++) for (let j = 0; j < n; j++) { const a = loops[i], b = loops[i + 1], m = (j + 1) % n, k = rings[i].k; this.tri(a[j], a[m], b[m], k); this.tri(a[j], b[m], b[j], k); }
    const cap = (l, k, f) => { for (let j = 1; j < n - 1; j++) f ? this.tri(l[0], l[j + 1], l[j], k) : this.tri(l[0], l[j], l[j + 1], k); };
    cap(loops[0], rings[0].k, true); cap(loops.at(-1), rings.at(-1).k, false);
  }
  // صباع: مفاصله نقط، وكل مفصل حلقتين عشان الكسرة تبان
  finger(pts, w, t, side, tip = GLOVE) {
    const R = [{ p: pts[0], w, t: t * 1.05, k: GLOVE }], n = pts.length - 1;
    for (let i = 1; i < n; i++) { const a = pts[i].clone().sub(pts[i - 1]), b = pts[i + 1].clone().sub(pts[i]), e = Math.min(a.length(), b.length()) * .24, g = 1 - i * .05; a.normalize(); b.normalize(); R.push({ p: at(pts[i], a, -e), w: w * g, t: t * g, k: PAD }, { p: at(pts[i], b, e), w: w * g, t: t * g, k: i === n - 1 ? tip : GLOVE }); }
    R.push({ p: mix(pts[n - 1], pts[n], .72), w: w * .88, t: t * .84, k: tip }, { p: pts[n], w: w * .5, t: t * .42, k: tip }); this.tube(R, side);
  }
  geo(o) {
    const g = new THREE.BufferGeometry(), a = new Float32Array(this.p); for (let i = 0; i < a.length; i += 3) { a[i] -= o.x; a[i + 1] -= o.y; a[i + 2] -= o.z; }
    g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3)); g.computeVertexNormals(); return g;
  }
}
// محيط المقبض بعد ما نزوّد عليه نص تخانة الصباع. الزاوية 0 ضهر المقبض، وبتزيد في اتجاه لفة الصوابع.
function wrap(h, sd, off, C, B, X) {
  const N = 120, pts = Array.from({ length: N }, (_, i) => { const q = i / N * Math.PI * 2, f = v => Math.sign(v) * Math.abs(v) ** .62; return at(at(C, B, f(Math.cos(q)) * (h.hd + off)), X, f(Math.sin(q)) * (h.hw + off) * sd); });
  const p = i => pts[((Math.round(i) % N) + N) % N];
  return { p: deg => p(deg / 360 * N), back(deg, l) { let i = Math.round(deg / 360 * N); const o = p(i); for (let g = 0; g < N * .2 && p(i).distanceTo(o) < l; g++) i--; return i / N * 360; }, walk(deg, lens, dir = 1) { let i = Math.round(deg / 360 * N); const out = [p(i)]; for (const l of lens) { let g = 0; while (p(i).distanceTo(out.at(-1)) < l && g++ < N * .45) i += dir; out.push(p(i)); } return out; } };
}
// h: p [y,z] مركز المسكة، t ميل المقبض بالدرجات (0 واقف، 90 على طول الماسورة)، hw/hd نص العرض والعمق،
//    s مقاس الإيد، k زاوية مفاصل الكف، w الرسغ، e الكوع، tr الزناد [y,z]، th الإبهام [زاوية البداية، ميله على طول المقبض، اتجاهه]، tu رفعته
function hand(h, sd) {
  const S = new Shape(), s = h.s, t = h.t * rad, A = V(0, Math.cos(t), -Math.sin(t)), B = V(0, Math.sin(t), Math.cos(t)), X = V(1, 0, 0), C = V(h.x || 0, h.p[0], h.p[1]), w = W * s, r = .0098 * s;
  const ring = wrap(h, sd, r * .92, C, B, X), wr = V(...h.w), el = V(...h.e), K = h.k, K0 = ring.back(K, r * 1.5); // أول الصباع داخل جوه الكف عشان مايبانش فاصل
  FING.forEach((L, i) => {
    const up = (1.5 - i) * w, l = L.map(v => v * s), k0 = at(ring.p(K0), A, up);
    if (!i && h.tr) {
      // السبابة: من مفصلها لحد الزناد، والعقلة الأخيرة داخلة قدامه
      const T = V(sd * -.004 * s, h.tr[0], h.tr[1] - r * .9), D = V(sd * (h.tw || .012) + sd * r * .9, h.tr[0] + .001, h.tr[1] - r * .5), d = D.clone().sub(k0), m = d.length(), a = l[0] * .92, b = l[1], x = Math.max(m * .3, Math.min(m * .7, (m * m + a * a - b * b) / (2 * m))), y = Math.min(.013 * s, Math.sqrt(Math.max(.00002, a * a - x * x)));
      const o = at(X.clone().multiplyScalar(sd), d.normalize(), -sd * d.x).normalize(); S.finger([k0, at(at(k0, d, x), o, y), D, T], w * .47, r, A, PAD);
    } else S.finger(ring.walk(K0, l).map(p => at(p, A, up * (h.sp || 1))), w * (i === 3 ? .43 : .48), r * (i === 3 ? .92 : 1), A);
  });
  // الكف: من صف المفاصل للرسغ، ملفوف على ضهر المقبض
  const out = wrap(h, sd, r * 1.35, C, B, X), kn = at(out.p(K - 6), A, -w * .05), pm = mix(out.p(K - (h.pa || 48)), mix(kn, wr, .5), h.pm ?? .35), f = el.clone().sub(wr).normalize(), hl = mix(pm, wr, .55), nx = kn.clone().sub(pm).normalize();
  S.tube([{ p: at(kn, nx, r * .5), w: w * 1.86, t: r * .95, k: BACK }, { p: at(kn, nx, -r * .9), w: w * 1.98, t: r * 1.3, k: BACK }, { p: pm, w: w * 1.92, t: r * 1.65, k: GLOVE }, { p: hl, w: w * 1.62, t: r * 1.85, k: GLOVE }, { p: wr, w: w * 1.3, t: r * 1.95, k: GLOVE, d: f }, { p: at(wr, f, .012 * s), w: w * 1.28, t: r * 1.95, k: GLOVE, d: f }], A, 10, .6);
  // بروز برتقاني على ضهر الكف
  const no = nx.clone().cross(A).normalize(); if (no.dot(pm.clone().sub(C)) < 0) no.negate();
  const b0 = at(mix(kn, pm, .12), no, r * 1.1), b1 = at(mix(kn, pm, .62), no, r * 1.35); S.tube([{ p: b0, w: w * 1.5, t: r * .42, k: HOT }, { p: b1, w: w * 1.2, t: r * .42, k: HOT }], A, 8, .4);
  // الإبهام: لحمته من الرسغ، وبعدين بيلف عكس الصوابع
  const [ta, td, dir = -1] = h.th, tp = ring.walk(ta, [.034 * s, .027 * s], dir).map((p, i) => at(p, A, w * 1.35 + (h.tu || 0) * s + i * td * .03 * s)), th = at(mix(wr, pm, .5), no, -r * .7);
  S.tube([{ p: at(th, A, w * .5), w: r * 1.5, t: r * 1.2, k: GLOVE }, { p: mix(at(th, A, w * .9), tp[0], .6), w: r * 1.7, t: r * 1.45, k: GLOVE }, { p: tp[0], w: r * 1.35, t: r * 1.25, k: GLOVE }, { p: mix(tp[0], tp[1], .3), w: r * 1.2, t: r * 1.1, k: GLOVE }], A, 8);
  S.finger(tp, w * .52, r * 1.12, A, PAD);
  // الشريط والكُم: الكُم طويل عشان آخره مايبانش في الشاشة
  const L = el.clone().sub(wr).length(), c = (d, q, k) => ({ p: at(wr, f, d), w: q * s, t: q * .86 * s, k, d: f });
  S.tube([c(.006 * s, .0315, HOT), c(.022 * s, .0325, HOT)], A, 10, .75);
  S.tube([c(.02 * s, .036, FOLD), c(.036 * s, .041, SLEEVE), c(.1 * s, .042, FOLD), c(.112 * s, .046, SLEEVE), c(L * .62, .05, FOLD), c(L * .65, .055, SLEEVE), c(L * 1.35, .06, SLEEVE)], A, 10, .85);
  const m = new THREE.Mesh(S.geo(pm), skin); m.position.copy(pm); m.userData.home = pm.clone(); m.frustumCulled = false; m.name = sd > 0 ? 'hand-r' : 'hand-l'; return m;
}
export function makeHands(w) { const g = new THREE.Group(); g.name = 'hands'; g.add(g.userData.r = hand(w.grip, 1), g.userData.l = hand(w.hold, -1)); return g; }

// مسار ناعم بيعدي على مفاتيح [وقت, x, y, z, لفة x, لفة z]
function ride(K, q, o) {
  let i = 0; while (i < K.length - 2 && q > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], h = b[0] - a[0], t = Math.min(1, Math.max(0, (q - a[0]) / h)), m = (j, c) => j < 1 || j > K.length - 2 ? 0 : (K[j + 1][c] - K[j - 1][c]) / (K[j + 1][0] - K[j - 1][0]), t2 = t * t, t3 = t2 * t;
  for (let c = 1; c < 6; c++) o[c - 1] = (2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * h * m(i, c) + (3 * t2 - 2 * t3) * b[c] + (t3 - t2) * h * m(i + 1, c);
  return o;
}
const THROW = [[0, 0, 0, 0, 0, 0], [.3, -.06, -.32, .2, .4, 0], [.54, -.12, .09, .06, .45, .15], [.7, -.07, .05, -.12, -.08, .05], [1, 0, 0, 0, 0, 0]], R = [0, 0, 0, 0, 0], T = [0, 0, 0, 0, 0];
// rq/tq: تقدّم التعمير والرمية من 0 لـ1، أو -1 لو مفيش
export function poseHands(g, w, rq, tq) {
  const l = g.userData.l, h = l.userData.home; R.fill(0); T.fill(0);
  if (rq >= 0) { const [x, y, z] = w.magAt, dx = x - h.x, dy = y - h.y, dz = z - h.z; ride([[0, 0, 0, 0, 0, 0], [.17, dx, dy, dz, 0, 0], [.36, dx - .06, dy - .3, dz + .1, .3, 0], [.48, dx - .06, dy - .3, dz + .1, .3, 0], [.62, dx, dy, dz, 0, 0], [.72, dx, dy - .004, dz, 0, 0], [.94, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0]], rq, R); }
  if (tq >= 0) ride(THROW, tq, T);
  const k = tq >= 0 ? 1 - Math.sin(Math.PI * tq) : 1;
  l.position.set(h.x + R[0] * k + T[0], h.y + R[1] * k + T[1], h.z + R[2] * k + T[2]); l.rotation.set(R[3] * k + T[3], 0, R[4] * k + T[4]);
}
