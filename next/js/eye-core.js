// قلب الكشف: صورة تدخل، أشخاص بأجزاء جسمهم وبصمة لبسهم تطلع. بيشتغل جوه worker، أو في الصفحة لو الـworker مش متاح.
import { blit, view } from './eye/frame.js';
import { signature } from './look.js';
import { CW, focalOf } from './lens.js';
import { FilesetResolver, PoseLandmarker } from '../vendor/mediapipe/vision_bundle.mjs';

const TORSO_M = .52;                     // متوسط المسافة من الكتف للوسط بالمتر

const inWorker = typeof document === 'undefined';
const makeCanvas = (w, h) => { if (inWorker) return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// المتصفح بيسيب 4 WebGL contexts بس في الـworker الواحد، والخامس بيموّت واحد قديم من غير أي error (متقاس على WebKit وChromium بتوع الماك).
// فكل موديل ليه كانفاس ثابت بيتعاد استعماله في أي تحميل، وكارت أو معالج: الهيكل هنا، والتلاتة التانيين في js/eye/models.js. ماتعملش context جديد في الـworker.
export const dead = c => !!c?.getContext('webgl2')?.isContextLost();

export class Core {
  constructor() { this.gl = inWorker ? new OffscreenCanvas(1, 1) : undefined; this.c = makeCanvas(CW, 384); this.x = this.c.getContext('2d', { willReadFrequently: true }); }

  // بيجرّب كارت الشاشة ثم المعالج، وياخد اللي بيشوف صح وأسرع. force: 'GPU' أو 'CPU' للتجربة.
  async load(force) {
    const files = await FilesetResolver.forVisionTasks(new URL('../vendor/mediapipe', import.meta.url).href);
    const make = delegate => PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: new URL('../assets/models/pose_landmarker_lite.task', import.meta.url).href, delegate },
      ...(inWorker ? { canvas: this.gl } : {}),
      runningMode: 'IMAGE', numPoses: 3, minPoseDetectionConfidence: .45, minPosePresenceConfidence: .45,
    });
    const tried = []; let lastErr;
    for (const delegate of force ? [force] : ['GPU', 'CPU']) {
      try { const lm = await make(delegate); tried.push({ lm, delegate, ...this.test(lm) }); } catch (e) { lastErr = e; console.warn(delegate + ' failed', e); continue; }
      const t = tried.at(-1); if (t.ok && t.ms < 55) break;
    }
    if (!tried.length) throw lastErr;
    tried.sort((a, b) => b.ok - a.ok || a.ms - b.ms); this.lm = tried[0].lm; for (const t of tried.slice(1)) t.lm.close();
    return this.info = { delegate: tried[0].delegate, ok: tried[0].ok, ms: Math.round(tried[0].ms) };
  }
  // اختبار ذاتي: عروسة مرسومة بالكود لازم الكشف يشوفها. بعض الأجهزة بترجّع نتيجة فاضية من غير أي error.
  test(lm = this.lm) {
    this.fit(384); mannequin(this.x, CW, 384); let ok = false, ms = 0;
    for (let i = 0; i < 3; i++) { const t = performance.now(), l = lm.detect(this.c).landmarks[0]; ms = performance.now() - t; ok = !!l && Math.abs(l[0].x - .5) < .12 && l[23].y - l[11].y > .12; }
    return { ok, ms };
  }
  fit(H) { if (this.c.height !== H) this.c.height = H; }
  // src: صورة القصّة، m: مكانها في كادر الكاميرا
  run(src, m) {
    this.fit(m.H); if (src) this.x.drawImage(src, 0, 0, CW, m.H); else this.x.fillRect(0, 0, CW, m.H);
    const t = performance.now(); this.read(m.H); const people = this.find(m);
    return { people, ms: performance.now() - t, luma: this.luma ?? -1 };   // luma: ضلمة الكادر قبل التفتيح (الحكم بيرجع لـ0.8 في الضلمة)
  }
  // نفس اللي فوق على خطوات، للحكم بالبكسل (js/eye/models.js): القصّة من الكادر كله، ثم القراية والتفتيح، ثم الهيكل
  paint(frame, m) { this.fit(m.H); padded(this.x, frame, m, CW, m.H); }
  read(H) { this.px = this.x.getImageData(0, 0, CW, H).data; this.lift(H); }
  find(m) {
    const res = this.lm.detect(this.c), people = res.landmarks.map(l => this.shape(l.map(p => ({ x: p.x * CW, y: p.y * m.H, s: p.visibility ?? 1 })), m)).filter(Boolean);
    this.light = this.ambient(people); for (const o of people) { const raw = this.samples(o); o.sig = signature(raw); if (this.keep) o.raw = raw; } return people;
  }
  // ضلمة: الصورة اللي رايحة للكشف بس بتتفتّح. البصمة بتتاخد من الأصلية (px).
  lift(H) {
    if (this.noLift) return; const d = this.px; let s = 0, n = 0; for (let i = 0; i < d.length; i += 4 * 97) { s += d[i] * .3 + d[i + 1] * .6 + d[i + 2] * .1; n++; } this.luma = s / n;
    let k = Math.min(5, 105 / Math.max(4, this.luma)); if (k < 1.5) return; const x = this.x; x.globalCompositeOperation = 'lighter';
    while (k > 1.05) { x.globalAlpha = Math.min(1, k - 1); x.drawImage(this.c, 0, 0); k /= 1 + x.globalAlpha; } x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }
  shape(p, m) {
    const ok = i => p[i].s > .4, mid = (a, b) => ({ x: (p[a].x + p[b].x) / 2, y: (p[a].y + p[b].y) / 2 }), D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    if (!(ok(11) || ok(12))) return null;
    const sh = mid(11, 12), hip = mid(23, 24), torso = D(sh, hip), sw = D(p[11], p[12]); if (torso < 5) return null;
    const ears = mid(7, 8), r = Math.max(torso * .23, D(p[7], p[8]) * .72), head = { x: (ears.x + p[0].x) / 2, y: (ears.y + p[0].y) / 2 - r * .15, r };
    const half = Math.max(sw / 2, torso * .28) * 1.18;
    const caps = [[sh, hip, half, 'body']];
    for (const [a, b, k] of [[11, 13, .12], [13, 15, .1], [12, 14, .12], [14, 16, .1], [23, 25, .17], [25, 27, .13], [24, 26, .17], [26, 28, .13]]) if (ok(a) && ok(b)) caps.push([p[a], p[b], torso * k, 'limb']);
    const ys = p.filter(q => q.s > .4).map(q => q.y), xs = p.filter(q => q.s > .4).map(q => q.x);
    const dist = focalOf(m.vw, m.vh) * TORSO_M / (torso * m.k);
    return { p, head, caps, sh, hip, half, torso, dist, hCanvas: Math.max(...ys) - head.y + head.r, box: [Math.min(head.x - r, ...xs), head.y - r * 1.2, Math.max(head.x + r, ...xs), Math.max(...ys)], m };
  }
  // ألوان اللبس من شبكة نقط على الجسم، من غير الدراع اللي قدام الصدر (ماسك الموبايل)
  samples(o) {
    const W = this.c.width, H = this.c.height; const d = this.px, arm = [];
    for (const [a, b] of [[13, 15], [14, 16]]) if (o.p[a].s > .4 && o.p[b].s > .4) { const A = o.p[a], B = o.p[b]; arm.push([A, { x: B.x + (B.x - A.x) * .35, y: B.y + (B.y - A.y) * .35 }]); }
    const near = (x, y) => arm.some(([a, b]) => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a.x - dx * t, y - a.y - dy * t) < o.torso * .11; });
    const part = (a, b, half, from, to, rows) => {
      const out = [], all = [], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      for (let i = 0; i < rows; i++) for (let j = -6; j <= 6; j++) { const t = from + (to - from) * i / (rows - 1), u = j / 6 * half, x = Math.round(a.x + dx * t + nx * u), y = Math.round(a.y + dy * t + ny * u); if (x < 0 || y < 0 || x >= W || y >= H) continue; const k = (y * W + x) * 4; all.push(d[k], d[k + 1], d[k + 2]); if (!near(x, y)) out.push(d[k], d[k + 1], d[k + 2]); }
      return out.length >= 120 ? out : all;
    };
    const knee = { x: (o.p[25].x + o.p[26].x) / 2, y: (o.p[25].y + o.p[26].y) / 2 }, legs = o.p[25].s > .5 && o.p[26].s > .5 && knee.y < H;
    return { up: part(o.sh, o.hip, o.half * .6, .1, .46, 10), mid: part(o.sh, o.hip, o.half * .6, .5, .88, 10), low: legs ? part(o.hip, knee, o.half * .6, .25, .9, 14) : null, light: this.light };
  }
  // متوسط لون الخلفية (خطي) من غير الناس، ده اللي بيقول الإضاءة عاملة إزاي
  ambient(people) {
    const W = this.c.width, H = this.c.height; const d = this.px, s = [0, 0, 0], z = [0, 0, 0]; let n = 0, m = 0;
    for (let y = 4; y < H; y += 8) for (let x = 4; x < W; x += 8) { const k = (y * W + x) * 4, v = [LIN[d[k]], LIN[d[k + 1]], LIN[d[k + 2]]]; m++; for (let c = 0; c < 3; c++) z[c] += v[c]; if (people.some(o => x > o.box[0] - 6 && x < o.box[2] + 6 && y > o.box[1] && y < o.box[3])) continue; n++; for (let c = 0; c < 3; c++) s[c] += v[c]; }
    return n > m * .12 ? s.map(v => v / n) : z.map(v => v / m);
  }
}
const LIN = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2));
// قصّة ممكن تبقى أكبر من الكادر: اللي برّه بيتملي بمدّ آخر صف أو عمود، عشان الموديل مايشوفش حافة سودا ولا صورة قديمة
// d: الرسم (المسار أ). الافتراضي blit (js/eye/frame.js): على ImageBitmap عادي = drawImage بالحرف، وعلى { lo, hi } (CAM2.crop) بيختار المصدر
export function padded(x, src, m, W, H, d = blit) {
  const u = W / m.w, v = H / m.h, l = Math.max(0, -m.sx), t = Math.max(0, -m.sy), w = Math.min(m.vw, m.sx + m.w) - Math.max(0, m.sx), h = Math.min(m.vh, m.sy + m.h) - Math.max(0, m.sy), sx = Math.max(0, m.sx), sy = Math.max(0, m.sy), X = l * u, Y = t * v, w1 = w * u, h1 = h * v;
  if (d === blit) src = view(src, sx, sy, w, h); // CAM2.crop: مصدر واحد للقصّة كلها (شرايط الحافة والجسم). bitmap عادي = هو نفسه
  if (w1 < W - .5) { d(x, src, sx, sy, 1, h, 0, Y, X + 1, h1); d(x, src, sx + w - 1, sy, 1, h, X + w1 - 1, Y, W - X - w1 + 1, h1); } if (h1 < H - .5) { d(x, src, sx, sy, w, 1, X, 0, w1, Y + 1); d(x, src, sx, sy + h - 1, w, 1, X, Y + h1 - 1, w1, H - Y - h1 + 1); }
  d(x, src, sx, sy, w, h, X, Y, w1, h1);
}
export function mannequin(x, W, H, { shirt = '#2f5f9e', jean = '#2b2f3a', skin = '#c99270' } = {}) {
  const u = H / 384, cx = W / 2, line = (c, w, ...p) => { x.strokeStyle = c; x.lineWidth = w * u; x.lineCap = x.lineJoin = 'round'; x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](cx + a * u, b * u)); x.stroke(); };
  const dot = (c, a, b, r, q = r) => { x.fillStyle = c; x.beginPath(); x.ellipse(cx + a * u, b * u, r * u, q * u, 0, 0, 7); x.fill(); };
  x.fillStyle = '#b9c4c9'; x.fillRect(0, 0, W, H); x.fillStyle = '#8f8a80'; x.fillRect(0, 300 * u, W, 84 * u);
  line(jean, 26, [-13, 190], [-16, 268], [-17, 336]); line(jean, 26, [13, 190], [16, 268], [17, 336]); dot('#1a1a1a', -21, 348, 14, 8); dot('#1a1a1a', 21, 348, 14, 8);
  line(skin, 13, [-42, 132], [-50, 172], [-48, 204]); line(skin, 13, [42, 132], [50, 172], [48, 204]); dot(skin, -48, 211, 8, 10); dot(skin, 48, 211, 8, 10);
  line(skin, 17, [0, 76], [0, 96]); line(shirt, 22, [-27, 100], [-40, 138]); line(shirt, 22, [27, 100], [40, 138]);
  x.fillStyle = shirt; x.beginPath(); [[-34, 90], [-12, 84], [12, 84], [34, 90], [30, 196], [-30, 196]].forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](cx + a * u, b * u)); x.fill();
  dot('#2a1d16', 0, 48, 22, 25); dot(skin, 0, 55, 18, 23); dot(skin, -19, 56, 4, 6); dot(skin, 19, 56, 4, 6);
  for (const s of [-1, 1]) { dot('#fff', s * 7, 52, 4, 2.4); dot('#20140e', s * 7, 52, 2, 2.2); line('#2a1d16', 2, [s * 4, 46], [s * 11, 46]); } line('#9c6a4d', 2, [0, 54], [2, 62], [-2, 63]); line('#8a3f38', 2.4, [-6, 69], [6, 69]);
}
