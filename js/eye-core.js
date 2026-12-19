// قلب الكشف: صورة تدخل، أشخاص بأجزاء جسمهم وبصمة لبسهم تطلع. بيشتغل جوه worker، أو في الصفحة لو الـworker مش متاح.
import { FilesetResolver, PoseLandmarker } from '../vendor/mediapipe/vision_bundle.mjs';

export const LENS = 65 * Math.PI / 180;  // زاوية عدسة الموبايل الأساسية على الضلع الطويل، تقريبية
export const focalOf = (vw, vh) => Math.max(vw, vh) / 2 / Math.tan(LENS / 2);
export const CW = 256;                   // عرض صورة الكشف
const HUES = 12, GREYS = 5, N = HUES + GREYS;
const TORSO_M = .52;                     // متوسط المسافة من الكتف للوسط بالمتر

const inWorker = typeof document === 'undefined';
const makeCanvas = (w, h) => { if (inWorker) return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export class Core {
  constructor() { this.c = makeCanvas(CW, 384); this.x = this.c.getContext('2d', { willReadFrequently: true }); }

  // بيجرّب كارت الشاشة ثم المعالج، وياخد اللي بيشوف صح وأسرع. force: 'GPU' أو 'CPU' للتجربة.
  async load(force) {
    const files = await FilesetResolver.forVisionTasks(new URL('../vendor/mediapipe', import.meta.url).href);
    const make = delegate => PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: new URL('../assets/models/pose_landmarker_lite.task', import.meta.url).href, delegate },
      ...(inWorker ? { canvas: new OffscreenCanvas(1, 1) } : {}),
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
    const t = performance.now(), res = this.lm.detect(this.c); this.px = null;
    const people = res.landmarks.map(l => this.shape(l.map(p => ({ x: p.x * CW, y: p.y * m.H, s: p.visibility ?? 1 })), m)).filter(Boolean);
    for (const o of people) o.sig = this.signature(o);
    return { people, ms: performance.now() - t };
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
  // بصمة اللبس: توزيع ألوان الجزء اللي فوق والجزء اللي تحت
  signature(o) {
    const W = this.c.width, H = this.c.height; this.px ||= this.x.getImageData(0, 0, W, H).data;
    const d = this.px, part = (a, b, half, from, to) => {
      const h = new Float32Array(N); let n = 0; const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      for (let i = 0; i < 18; i++) for (let j = -6; j <= 6; j++) {
        const t = from + (to - from) * i / 17, u = j / 6 * half, x = Math.round(a.x + dx * t + nx * u), y = Math.round(a.y + dy * t + ny * u); if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const k = (y * W + x) * 4, R = d[k] / 255, G = d[k + 1] / 255, B = d[k + 2] / 255, mx = Math.max(R, G, B), mn = Math.min(R, G, B), c = mx - mn, s = mx ? c / mx : 0; n++;
        const col = Math.max(0, Math.min(1, (s - .16) / .16)) * Math.max(0, Math.min(1, (mx - .1) / .12));
        if (col > 0) { let hu = mx === R ? ((G - B) / c + 6) % 6 : mx === G ? (B - R) / c + 2 : (R - G) / c + 4; hu = hu / 6 * HUES; const f = Math.floor(hu), q = hu - f; h[f % HUES] += (1 - q) * col; h[(f + 1) % HUES] += q * col; }
        const g = mx * (GREYS - 1), gf = Math.min(GREYS - 2, Math.floor(g)); h[HUES + gf] += (1 - (g - gf)) * (1 - col); h[HUES + gf + 1] += (g - gf) * (1 - col);
      }
      return n > 60 ? Array.from(h, v => +(v / n).toFixed(4)) : null;
    };
    const knee = { x: (o.p[25].x + o.p[26].x) / 2, y: (o.p[25].y + o.p[26].y) / 2 }, legs = o.p[25].s > .5 && o.p[26].s > .5 && knee.y < H;
    return { up: part(o.sh, o.hip, o.half * .62, .12, .85), low: legs ? part(o.hip, knee, o.half * .6, .25, .9) : null };
  }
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
