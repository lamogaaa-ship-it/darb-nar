// تمايل السلاح مع حركة الموبايل، زي عارض المجسّمات: بيتأخر ورا اللفّة ويلحقها، بيميل مع ميلة الموبايل، وزاوية الرؤية حواليه بتتغيّر شعرة.
// شكل بس: العلامة والضرب والعين مابيعرفوش عنه حاجة. وزن كل سلاح (mass) في جدول js/viewmodel/recoil.js.
import { Quaternion, Vector3 } from 'three';
import { RECOIL, spring } from './recoil.js';
export const LEVEL = { off: 0, light: .45, normal: 1 };
const G = {
  lag: .45, most: .08, near: .42, // كسر من التأخير الحقيقي، وأقصى زاوية (راديان)، وناحية العلامة (شمال وفوق) أقصاها كام من ده
  tilt: .24, lean: .13,      // كسر من ميلة الموبايل الجانبية، وأقصى ميلة
  deep: .3, turn: .1,        // زاوية الرؤية حوالين السلاح: كسر من البُعد عن وضع الراحة، وأقصاها
  back: 2.5, damp: .92,      // الرجوع: دورة في الثانية للوزن 1 (التقيل أبطأ سنة)، وتخميد زي الارتداد. بيرجع في 200–400 مللي من غير ما يعدّي مكانه (F10، tests/sway.mjs)
  home: 1.2,                 // ثواني: وضع الراحة بيلحق الموبايل
  quiet: .03, live: .14,     // راديان في الثانية: تحت الأول رعشة حساس ومابتتحسبش، وفوق التاني حركة كاملة
};
const soft = (x, m) => m * Math.tanh(x / m), len = (x, y, z) => Math.sqrt(x * x + y * y + z * z), smooth = (x, a, b) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const d = new Quaternion(), w = new Quaternion(), side = new Vector3(), cell = () => ({ x: 0, v: 0 });

export class Sway {
  // الناتج: lag[pitch, yaw] تأخير، roll ميلة، deep[pitch, yaw] زاوية الرؤية حوالين السلاح (راديان)، وx,y مشي وتنفّس (متر)
  constructor() { this.level = 'normal'; this.kit = 1; this.p = cell(); this.yw = cell(); this.r = cell(); this.dp = cell(); this.dy = cell(); this.prev = new Quaternion(); this.calm = new Quaternion(); this.rate = [0, 0, 0]; this.seen = false; this.to = [0, 0, 0]; this.walk = this.gait = 0; this.ph = this.t = 0; this.lag = [0, 0]; this.deep = [0, 0]; this.roll = this.x = this.y = this.tip = 0; }
  // كل فريم. q = لفّة الكاميرا في العالم (motion.js)، أو null من غير إذن. walk من 0 لـ1
  motion(q, dt, walk = 0) {
    if (!q || !(dt > 0)) { if (!q) { this.seen = false; this.to.fill(0); this.walk = 0; } return; }
    if (!Number.isFinite(q.x + q.y + q.z + q.w)) return; // الحساس رجّع رقم بايظ: الفريم ده كأنه ماجاش، عشان مايوصلش للنابض
    if (!this.seen) { this.seen = true; this.prev.copy(q); this.calm.copy(q); this.rate.fill(0); }
    d.copy(this.prev).invert().multiply(q); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w); this.prev.copy(q); const vx = 2 * d.x, vy = 2 * d.y, vz = 2 * d.z, size = len(vx, vy, vz), R = this.rate;
    if (size > .5) { this.calm.copy(q); this.rate.fill(0); } // قفزة من الحساس أو رجوع من برّه الصفحة، مش لفّة إيد
    else { const k = 1 - Math.exp(-dt / .05); R[0] += (vx / dt - R[0]) * k; R[1] += (vy / dt - R[1]) * k; R[2] += (vz / dt - R[2]) * k; const g = smooth(len(R[0], R[1], R[2]), G.quiet, G.live); this.p.x -= vx * g; this.yw.x -= vy * g; this.r.x -= vz * g * .35; }
    this.calm.slerp(q, 1 - Math.exp(-dt / G.home)); w.copy(this.calm).invert().multiply(q); if (w.w < 0) w.set(-w.x, -w.y, -w.z, -w.w);
    this.to[0] = soft(-2 * w.x * G.deep, G.turn); this.to[1] = soft(-2 * w.y * G.deep, G.turn); this.to[2] = soft(-Math.asin(Math.max(-1, Math.min(1, side.set(1, 0, 0).applyQuaternion(q).y))) * G.tilt, G.lean);
    this.walk = Math.max(0, Math.min(1, walk || 0)) * (1 - smooth(len(R[0], R[1], R[2]), .8, 2.5)); // اللفّ السريع بيبان للحساس كأنه مشي
  }
  // a تصويب من 0 لـ1، scope = السلاح بمنظار
  update(dt, id, a = 0, scope = false) {
    const m = RECOIL[id]?.mass || 1, f = G.back / m ** .3, want = LEVEL[this.level] ?? 1, lv = want > LEVEL.light && typeof document !== 'undefined' && document.body.classList.contains('calm') ? LEVEL.light : want, k = lv * this.kit * (1 - a * (scope ? .93 : .8));
    if (dt > 0) { spring(this.p, 0, f, G.damp, dt); spring(this.yw, 0, f, G.damp, dt); spring(this.r, this.to[2], f, G.damp, dt); spring(this.dp, this.to[0], f, .85, dt); spring(this.dy, this.to[1], f, .85, dt); this.t += dt; this.gait += (this.walk - this.gait) * (1 - Math.exp(-dt / .35)); this.ph += dt * 5.8 / m ** .2; }
    const G1 = G.lag * m ** .3, most = G.most * m ** .25, s = this.gait * k, b = m ** .5;
    const p = this.p.x * G1, y = this.yw.x * G1; this.lag[0] = soft(p, most * (p > 0 ? G.near : .8)) * k; this.lag[1] = soft(y, most * (y > 0 ? G.near : 1)) * k; this.roll = soft(this.r.x, G.lean * 1.3) * k + Math.sin(this.ph) * .013 * s; this.deep[0] = this.dp.x * k * (this.dp.x > 0 ? G.near : 1); this.deep[1] = this.dy.x * k * (this.dy.x > 0 ? G.near : 1);
    this.x = Math.sin(this.ph) * .008 * b * s + Math.sin(this.t * .83) * .0012 * k; this.y = -Math.abs(Math.sin(this.ph)) * .009 * b * s + Math.sin(this.t * 1.7) * .003 * b * k; this.tip = Math.sin(this.t * 1.7 - .6) * .0025 * k; return this;
  }
}
// مشي من حساس الحركة (تقريبي): طاقة التسارع من غير الجاذبية، منعّمة على نص ثانية. من غير حساس walk = 0
export class Steps {
  constructor() { this.walk = this.e = 0; this.last = 0; }
  // بعد ما إذن الحركة يتقبل
  start() { if (this.on || typeof DeviceMotionEvent === 'undefined') return; this.on = true; addEventListener('devicemotion', e => this.read(e.acceleration)); }
  read(a, now = performance.now()) { if (!a || a.x == null) return; const dt = Math.min(.1, (now - this.last) / 1000); this.last = now; const n = len(a.x, a.y, a.z); if (!Number.isFinite(n)) return; this.e += (Math.min(6, n) - this.e) * (1 - Math.exp(-dt / .5)); this.walk = smooth(this.e, .7, 2.4); }
}
