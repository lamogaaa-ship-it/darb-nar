// الرمي بالسحب (العقد رقم 4): لمس الزرار والسحب منه = مسار ودايرة وقوع، ورفع الصباع = رمي. لمسة سريعة = رمية قدام.
// الرجوع للزرار = إلغاء. كله بالصباع: السحب لفوق أبعد، ولتحت أقرب، ويمين وشمال بيلف الرمية. مالوش دعوة بحركة الموبايل ولا بصباع الضرب.
import * as THREE from 'three';
import { FRAG, FLASH } from '../gear.js';
import { arc, TINT } from './nades.js';
import { BAR, GLOW, RING, TOOTH } from './quads.js';

const START = 16, HOLD = 260, FLOOR = -1.2, MIN = 2.2, MAX = 13, TURN = .62; // بكسل، مللي، متر، متر، متر، راديان
const FAR = { frag: FRAG.far, flash: FLASH.far, smoke: 4 }, RAD = { frag: FRAG.r, flash: FLASH.r, smoke: 1.8 }, GREY = [.72, .70, .67], WHITE = [1, 1, 1];

export class Throw {
  // cam: كاميرا العالم (fx.cam). hand: دالة بترجّع مكان القنبلة على الشاشة {x,y} أو null (gun.hand)
  constructor(fx, { cam = fx.cam, hand } = {}) {
    this.fx = fx; this.cam = cam; this.hand = hand; this.a = null; this.to = new THREE.Vector3(); this.from = new THREE.Vector3(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); this.f = new THREE.Vector3(); this.offs = []; fx.overlays.add(this);
    const stop = () => this.cancel(); this.on(window, 'blur', stop); this.on(document, 'visibilitychange', () => document.hidden && stop());
  }
  on(t, e, fn) { t.addEventListener(e, fn); this.offs.push(() => t.removeEventListener(e, fn)); }
  get live() { return !!this.a && this.a.shown; }
  // kind: اسم أو دالة بترجّعه (المعدّة المختارة). aim:false = بترمي على طول من غير تصويب (الدخان تحت رجلك)
  bind(button, kind, { can = () => true, throw: fire, arm, aim = true } = {}) {
    const off = this.offs.length, K = () => typeof kind === 'function' ? kind() : kind;
    const free = () => aim === true || typeof aim === 'function' && aim();
    this.on(button, 'pointerdown', e => {
      if (this.stale()) this.cancel(); if (this.a || e.button > 0) return; e.preventDefault(); if (!can()) return; const k = K(); if (!free()) { fire?.({ kind: k, to: null, power: 0, quick: true }); return; }
      const r = button.getBoundingClientRect(); this.a = { id: e.pointerId, button, kind: k, fire, can, x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: performance.now(), bx: r.left + r.width / 2, by: r.top + r.height / 2, br: Math.max(r.width, r.height) / 2, left: false, back: false, shown: false }; this.place();
      try { button.setPointerCapture(e.pointerId); } catch { } button.classList.add('down'); arm?.(k);
    });
    this.on(button, 'pointermove', e => {
      const a = this.a; if (!a || a.button !== button || a.id !== e.pointerId) return; a.dx = e.clientX - a.x; a.dy = e.clientY - a.y; const d = Math.hypot(e.clientX - a.bx, e.clientY - a.by);
      if (!a.left && Math.hypot(a.dx, a.dy) > START) a.left = a.shown = true; if (!a.out && d > a.br + 12) a.out = true; a.back = !!a.out && d < a.br + 2; this.place();
    });
    this.on(button, 'pointerup', e => {
      const a = this.a; if (!a || a.button !== button || a.id !== e.pointerId) return; const quick = !a.left; if (a.back || !a.can()) return this.cancel(); if (!quick) { a.dx = e.clientX - a.x; a.dy = e.clientY - a.y; } this.place(); this.a = null; button.classList.remove('down'); this.close(a);
      a.fire?.({ kind: a.kind, to: this.to.clone(), power: Math.min(1, (this.dist - MIN) / (MAX - MIN)), quick, from: this.from.clone() });
    });
    for (const ev of ['pointercancel', 'lostpointercapture']) this.on(button, ev, e => { if (this.a?.button === button && this.a.id === e.pointerId) this.cancel(); }); this.on(button, 'contextmenu', e => e.preventDefault());
    return () => { for (const f of this.offs.splice(off)) f(); };
  }
  // الزرار اتخفى أو اتشال والصباع عليه: مش كل المتصفحات بتبعت lostpointercapture، فبنتأكد بنفسنا عشان الرمية ماتفضلش ماسكة
  stale() { const b = this.a?.button; return !!b && (!b.isConnected || !b.getClientRects().length); }
  close(a) { try { a.button.releasePointerCapture(a.id); } catch { } }
  cancel() { const a = this.a; if (!a) return; this.a = null; a.button.classList.remove('down'); this.close(a); }
  destroy() { this.cancel(); for (const f of this.offs) f(); this.offs.length = 0; this.fx.overlays.delete(this); }
  // مكان الوقوع من السحب. المسافة المتاحة للصباع ناحية حرف الشاشة أقل، فاللفّة بتتوزع عليها: نفس الإحساس للإيد اليمين والشمال
  place() {
    const a = this.a, { w, h } = this.fx, f = this.f.set(0, 0, -1).applyQuaternion(this.cam.quaternion), roomX = Math.max(40, Math.min(h * .55, (a.dx < 0 ? a.x : w - a.x) - 10)), roomY = Math.max(40, Math.min(h * .42, (a.dy < 0 ? a.y : h - a.y) - 10)), far = FAR[a.kind] || 6;
    const yaw = Math.atan2(f.x, -f.z) + Math.max(-1, Math.min(1, a.dx / roomX)) * TURN, up = Math.max(-1, Math.min(1, -a.dy / roomY)); this.dist = up > 0 ? far * Math.pow(MAX / far, up) : far * Math.pow(MIN / far, -up); this.to.set(Math.sin(yaw) * this.dist, FLOOR, -Math.cos(yaw) * this.dist);
    this.from.copy(this.fx.hand(this.hand?.() || null, a.bx < w / 2));
  }
  bar(F, x0, y0, x1, y1, t, c, al) { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); if (l < 1 || l > 900) return; F.put((x0 + x1) / 2, (y0 + y1) / 2, l + t, t, Math.atan2(dy, dx), 0, BAR, t > 5 ? 1.7 : 1.1, 0, 0, 0, 0, c[0], c[1], c[2], al); }
  // بيتنده من fx.frame جوه طبقة الواجهة
  draw(F, now) {
    const a = this.a; if (!a) return; if (this.stale()) return this.cancel(); if (!a.shown) { if (performance.now() - a.t < HOLD) return; a.shown = true; } this.place(); const { fx, s, p } = this, c = a.back ? GREY : TINT[a.kind] || WHITE, al = a.back ? .45 : 1, u = Math.max(.8, Math.min(1.4, fx.h / 412)), N = 26, flow = a.back ? 0 : now / 420 % 1; let px = 0, py = 0, has = false;
    // المسار: شُرط ماشية ناحية الهدف، بتكبر كل ما تقرب منك
    for (let i = 0; i <= N; i++) { const t = Math.min(1, Math.max(0, (i + flow) / N)); arc(this.from, this.to, t, p); const ok = fx.spot(p, s); if (ok && i) { if (has) { const dx = s.x - px, dy = s.y - py; this.bar(F, px + dx * .14, py + dy * .14, px + dx * .74, py + dy * .74, (9.5 - 5 * t) * u, c, al * Math.min(1, (1 - t) * 14 + .25) * Math.min(1, i * .35)); } } px = s.x; py = s.y; has = ok; }
    // الدايرة على الأرض بمنظورها الحقيقي: علامة الوقوع، وحدود التأثير الفعلي
    this.ring(F, RAD[a.kind] || 2, 44, 3.4 * u, c, al * .62, 2, 0); this.ring(F, .62, 20, 5.5 * u, c, al, 1, 0); if (fx.spot(this.to, s)) { const m = fx.k / Math.max(1, this.dist), e = -FLOOR / this.dist, z = m * 1.5 * (1 + .08 * Math.sin(now / 130)); F.put(s.x, s.y, z * 1.5, z * 1.5 * e * 1.5, 0, .35, GLOW, 0, 0, 0, 0, 0, c[0], c[1], c[2], al * .6); this.bar(F, s.x, s.y - 1, s.x, s.y - 26 * u, 4.5 * u, c, al); }
    // المسافة بالمتر جنب العلامة. لو الوقوع تحت الكادر: سهم على الحرف في اتجاهه
    if (!a.back) { const on = fx.spot(this.to, s), m = 34 * u, x = Math.max(fx.w * .12, Math.min(fx.w * .88, on ? s.x : fx.w / 2)), off = !on || s.y > fx.h - 12, y = off ? fx.h - 30 * u : Math.min(fx.h - 22 * u, s.y); if (off) { F.put(x, y + 4 * u, 30 * u, 24 * u, Math.PI / 2, 0, TOOTH, 0, 0, 0, 0, 0, .09, .07, .055, 1); F.put(x, y + 3 * u, 22 * u, 16 * u, Math.PI / 2, 0, TOOTH, 0, 0, 0, 0, 0, c[0], c[1], c[2], 1); } fx.digit(F, x + m, off ? y : y - 14 * u, Math.round(this.dist), 30 * u, WHITE, 1); }
    // حوالين الزرار: طول ما الصباع بعيد، حلقة بتقول «ارجع هنا عشان تلغي»
    if (a.out) { const r = (a.br + 9) * 2 * (a.back ? 1.12 : 1), C = a.back ? WHITE : GREY; F.put(a.bx, a.by, r, r, 0, 0, RING, .1, a.back ? 0 : 10, now / 5000 % 1, .3, 0, C[0], C[1], C[2], a.back ? 1 : .7); if (a.back) { const k = a.br + 26, X = a.bx + k * .72, Y = a.by - k * .72, z = 8 * u; this.bar(F, X - z, Y - z, X + z, Y + z, 5.5 * u, WHITE, 1); this.bar(F, X - z, Y + z, X + z, Y - z, 5.5 * u, WHITE, 1); } }
  }
  ring(F, r, n, t, c, al, skip) { const { fx, s, p, to } = this; let px = 0, py = 0, has = false; for (let i = 0; i <= n; i++) { const a = i / n * 6.28319; p.set(to.x + Math.cos(a) * r, to.y, to.z + Math.sin(a) * r); const ok = fx.spot(p, s); if (ok && has && (skip < 2 || i % 2)) this.bar(F, px, py, s.x, s.y, t, c, al); px = s.x; py = s.y; has = ok; } }
}
