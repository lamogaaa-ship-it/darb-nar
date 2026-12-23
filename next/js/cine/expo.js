// CAM2.expo (EYE_SPRINT 3-و): تعريض قصير وقت اللعب، عشان الكادر مايتمطّش مع اللفّة. بيتحمّل مع js/cine/cam.js، وبيشتغل بس لو الجهاز بيظهّر
// exposureMode: 'manual' و exposureTime و iso في getCapabilities() (W3C Image Capture: ‏Chrome على Android من 72). iOS وFirefox مابيظهّروهمش = ولا constraint (السلوك الحالي بالحرف).
// القاعدة: التعريض لحد GOAL، والـISO بيعوّض لحد ما **سطوع الكادر الخام يفضل زي ما الأوتوماتيك اختاره** (target = متوسط النور لحظة الدخول). الكادر اللي رايح للعين مابيغمقش.
// الـISO له سقف (CAP): لو اتلمس، التعريض بيطول لحد مدة الفريم. ولو حتى كده مش كفاية (أوضة ضلمة) = نرجع continuous: الأوتوماتيك أحسن هناك (بيقدر يقلّل الفريمات).
// الوحدة: exposureTime بوحدة 100 ميكروثانية (spec)، فـ40 = ‏4 مللي. الحلقة كل STEP مللي على قياس النور 32×18 اللي CamTune بيعمله، وبخطوة محدودة.
// برّه الماتش واختبار الكشف، أو مع أي رفض، أو track جديد: continuous تاني، والفوكس continuous بيتأكّد.
// noise (0..1): قد إيه الـISO عِلي عن 400. التلوين (js/cine/index.js) بيقلّل حبيبات الفيلم المضافة بيه لحد 60%، عشان الحساس نفسه بقى فيه حبيبات. والسطوع المعروض بيتظبط لوحده في room.js (gain).
export const EXPO = { goal: 40, cap: 1600, step: 500, quiet: 900, band: .12, min: 60, max: 150, hold: 6000, back: .85 };
// hold وback: هسترة. بعد «ضلمة» مفيش محاولة تانية قبل hold مللي (أو track جديد)، والرجوع لـmanual محتاج الـISO المطلوب ≤ السقف × back. من غيرها النور اللي على الحد بيقلّب manual/continuous كل ثانية
const lin = y => Math.pow(Math.max(1, y) / 255, 2.2);

export class Expo {
  constructor(tune) { this.k = tune; this.on = false; this.dead = false; this.at = 0; this.target = 0; this.t = 0; this.iso = 0; this.ev = 0; this.why = ''; this.noise = 0; }
  // الجهاز بيقدر؟ (مرة لكل track)
  can() { const c = this.k.caps || {}; return !this.dead && Array.isArray(c.exposureMode) && c.exposureMode.includes('manual') && c.exposureTime?.max > 0 && c.iso?.max > 0; }
  fresh() { this.on = false; this.dead = false; this.t = this.iso = this.ev = this.target = 0; this.why = ''; this.noise = 0; this.darkAt = -1e9; this.sure = false; } // track جديد (CamTune.adopt)
  // كل فريم من CamTune.tick. play: ماتش أو اختبار الكشف والكاميرا شغّالة
  async step(now, play) {
    const K = this.k; if (K.busy || now < K.calm || now - this.at < (this.on ? EXPO.step : EXPO.quiet)) return; this.at = now;
    if (play && !this.on && this.why === 'dark' && now - (this.darkAt ?? -1e9) < EXPO.hold) return; // هسترة: لسه خارجين من «ضلمة»
    if (!play) { if (this.on) await this.off('out'); return; }
    if (!this.can()) { if (!this.why) { this.why = 'none'; K.note('expo', { why: 'none' }); } return; }
    const L = K.light; if (!L) return; const c = K.caps, s = K.t.getSettings?.() || {}, fps = Math.max(24, K.applied?.fps || s.frameRate || 30), frame = 10000 / fps * .95;
    const C = Math.min(EXPO.cap, c.iso.max), lo = Math.max(c.exposureTime.min || 1, 1), hi = Math.min(c.exposureTime.max, frame);
    if (!this.on) { // أول مرة: السطوع اللي الأوتوماتيك اختاره هو الهدف، و(التعريض × ISO) منه لو الجهاز بيقولهم
      this.target = Math.max(EXPO.min, Math.min(EXPO.max, L.mean)); const t0 = +s.exposureTime > 0 ? +s.exposureTime : 0, i0 = +s.iso > 0 ? +s.iso : 0;
      this.ev = t0 && i0 ? t0 * i0 : EXPO.goal * Math.min(C, Math.max(c.iso.min || 50, 400)); this.t0 = t0;
    } else { // الحلقة: نقرّب السطوع للهدف (خطي، مخمّد، خطوة بين النص والضعف)
      const r = lin(this.target) / lin(Math.max(4, L.mean)); if (Math.abs(r - 1) < EXPO.band && L.burn < .2) return; this.ev *= Math.min(2, Math.max(.5, Math.pow(r, .7)));
    }
    let t = Math.max(lo, Math.min(EXPO.goal, hi)), iso = this.ev / t; if (iso > C) { iso = C; t = Math.min(hi, this.ev / C); } iso = Math.max(c.iso.min || 1, Math.min(C, iso));
    const edge = !this.on && this.why === 'dark' ? EXPO.back : 1.05; // راجعين من «ضلمة»: محتاجين هامش
    if (this.ev / t > C * edge || this.t0 && t >= this.t0 * .9 * edge) { this.darkAt = now; if (this.on || this.why !== 'dark') { this.why = 'dark'; await this.off('dark'); } return; } // مفيش مكسب: الأوتوماتيك أحسن
    const st = c.exposureTime.step || 1; t = Math.round(t / st) * st; iso = Math.round(iso);
    if (this.on && Math.abs(t / this.t - 1) < .08 && Math.abs(iso / this.iso - 1) < .08) return;
    const tr = K.t; K.busy = true; const ok = await K.apply({ advanced: [{ exposureMode: 'manual', exposureTime: t, iso }] }); if (tr !== K.t) return; K.busy = false;
    if (!ok) { this.dead = true; this.why = 'refused'; await this.off('refused'); return; }
    const first = !this.on; this.on = true; this.t = t; this.iso = iso; this.why = ''; this.noise = Math.max(0, Math.min(1, Math.log2(iso / 400) / Math.log2(Math.max(800, C) / 400)));
    if (first) { K.note('expo', { t: t / 10, iso, from: this.t0 ? this.t0 / 10 : null, target: this.target }); if (c.focusMode?.includes?.('continuous')) await K.apply({ advanced: [{ focusMode: 'continuous' }] }); }
    K.calm = performance.now() + 250;
  }
  async off(why) {
    const K = this.k, was = this.on, tr = K.t; this.on = false; this.sure = false; this.noise = 0; if (!was || tr?.readyState !== 'live') return; K.busy = true; await K.apply({ advanced: [{ exposureMode: 'continuous' }] }, tr); if ((K.caps?.focusMode || []).includes?.('continuous') && K.t === tr) await K.apply({ advanced: [{ focusMode: 'continuous' }] }, tr); if (K.t === tr) K.busy = false; K.note('expo off', { why }); // track اتبدّل في النص: adopt فكّ busy وده مالوش دعوة بالجديد
  }
  // زمن التعريض الحقيقي بالمللي (للعين بدل PIX.expo = 33)، أو null لو مش معروف
  // التعريض اللي العين تقدر تعتمد عليه: بس و on ومتأكد (sure: اختبار «نص التعريض» في المعايرة، لسه مش مبني = دايمًا null). getSettings() مابتتقريش: لقطة مش حية
  ms() { return this.on && this.sure ? this.t / 10 : null; }
}
