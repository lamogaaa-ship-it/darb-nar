// نسخة المعمل بس (s/walk-lab): js/loot/steps.js على s/walk@e1bec1f بالظبط (ومااتغيّرش لحد f7788a0). js/loot/steps.js على main (اللعبة المنشورة 0.9.2) مااتغيّرش.
// عدّاد الخطوات للإنزال (PLAY_PLAN 5.1). دالة صافية من غير DOM: قراية التسارع (مع الجاذبية) ولفّة الجايرو لو موجودة، والناتج خطوات بس.
// الفكرة: التسارع الرأسي (على اتجاه الجاذبية) بيطلع وينزل مرة مع كل خطوة. النقطة العالية بعد نقطة واطية = خطوة محتملة.
// الخطوة بتتحسب لما 4 ورا بعض يبقوا منتظمين، وساعتها الأربعة بيتحسبوا مرة واحدة. بعدها كل خطوة منتظمة بتتحسب على طول.
// مابيتحسبش: الهزّ (أسرع من 3.6 في الثانية، أو أفقي أكتر من رأسي، أو لفّة الموبايل نفسه سريعة)، الجري (نطّة كبيرة أو إيقاع سريع وقوي)، واللفّ في المكان (الجسم لفّ أكتر من 45 درجة في ثانية ونص).
// الأرقام متظبّطة على إشارات متولّدة بالكود (tests/loot.mjs). ده محاكاة، والرقم الحقيقي من موبايل حقيقي.
// الاتجاهات: iPhone بيقلب إشارة التسارع عن Android. الحساب كله بالنسبة للجاذبية المقاسة من نفس الإشارة، فالقلب مالوش أثر.
// المدخل بيتظبط هنا بس (Steps وWalk): (1) الساعة: Safari بيدّي e.timeStamp بدقة 1 مللي (WebKit Performance::timeResolution) ووقت ما الحدث اتعمل،
// فقرايتين ورا بعض ممكن يطلعوا بنفس الوقت: دي قراية بعد اللي قبلها بمللي، مش «الساعة رجعت». (2) الجايرو: alpha حوالين x، beta حوالين y، gamma حوالين z
// (المواصفة الحالية، وWebKit وChromium الاتنين بيبعتوا كده بالدرجة/ث). التسارع m/s² في الاتنين (WebKit بيضرب في 9.80665).

export const STEP = {
  grav: .8,          // ثواني: متوسط الجاذبية
  smooth: .035,      // ثواني: تنعيم مرتين (حوالي 3 هرتز)، فرعشة الإيد (8 لـ12 هرتز) بتختفي
  hi: .35, lo: -.25, // m/s²: النطّة لازم تعدّي فوق hi بعد ما الإشارة نزلت تحت lo
  amp: .8,           // m/s²: أقل فرق بين العالي والواطي
  run: 12,           // m/s²: فرق أكبر من كده = جري أو هزّ عنيف
  fast: [.39, 6.5],  // إيقاع أسرع من 0.39 ثانية للخطوة مع فرق أكبر من 6.5 = جري. وطول ما هو بيجري: 0.45 و4.5، عشان مايرجعش يتعد في نص الجري
  minDt: .28,        // ثواني: أسرع من كده مش خطوة (3.6 في الثانية)
  maxDt: 1.5,        // ثواني: أبطأ من كده = وقف، والعدّ بيبدأ من الأول
  ratio: 2.5,        // طاقة أفقية أكبر من الرأسية بالنسبة دي = هزّ
  rot: 250,          // درجة/ثانية: الموبايل نفسه بيلف حوالين نفسه أسرع من كده = هزّ
  spin: [45, 1.5],   // درجات في ثواني: الجسم لفّ أكتر من كده = لفّ في المكان
  need: 4,           // خطوات منتظمة ورا بعض قبل أول عدّ
  even: .5,          // الفرق بين مدّة خطوتين ورا بعض: نص المدة بالكتير
  gyroG: true,       // الجاذبية بتلف مع الجايرو (dg/dt = -ω×g) قبل المتوسط: الموبايل بيصوّب ويلف، فالجاذبية ماتدخلش في «الأفقي». false = متوسط بس (زي 0.9.2)
};

const k = (dt, tau) => 1 - Math.exp(-dt / tau);

export class Steps {
  constructor(o = {}) { this.o = { ...STEP, ...o }; this.total = 0; this.reset(); }
  // بيرجع لحالة البداية من غير ما يمسح الإجمالي
  reset() { Object.assign(this, { t: null, g: null, g0: null, eh0: 0, s1: 0, s2: 0, ev: 0, eh: 0, er: 0, arm: false, up: false, top: -Infinity, topT: 0, low: 0, last: null, lastDt: null, run: 0, walking: false, state: 'still', yaw: 0, yl: [] }); }
  // t مللي. a: accelerationIncludingGravity بالـm/s². r: rotationRate بالدرجة/ثانية { alpha (حوالين x), beta (y), gamma (z) } أو null.
  // بيرجع عدد الخطوات اللي اتحسبت دلوقتي (0 في أغلب القرايات، ولحد 4 مرة واحدة أول ما المشي يتأكد)
  push(t, ax, ay, az, r = null) {
    if (![t, ax, ay, az].every(Number.isFinite)) return 0;
    const o = this.o;
    if (this.t !== null && t <= this.t && this.t - t < 500) t = this.t + 1;   // نفس الوقت أو لورا شوية (Safari): بعد اللي قبلها بمللي
    if (this.t !== null && (t <= this.t || t - this.t > 500)) { const tot = this.total; this.reset(); this.total = tot; }   // الساعة رجعت أو الحساس وقف (الصفحة كانت ورا)
    const dt = this.t === null ? 0 : Math.min(.1, (t - this.t) / 1000); this.t = t;
    if (!this.g) { this.g = [ax, ay, az]; this.g0 = [ax, ay, az]; return 0; }
    const g = this.g, kg = k(dt, o.grav), okR = r && Number.isFinite(r.alpha) && Number.isFinite(r.beta) && Number.isFinite(r.gamma);
    if (okR && o.gyroG && dt > 0) { const D = Math.PI / 180 * dt, wx = r.alpha * D, wy = r.beta * D, wz = r.gamma * D, [x, y, z] = g; g[0] = x - (wy * z - wz * y); g[1] = y - (wz * x - wx * z); g[2] = z - (wx * y - wy * x); } g[0] += (ax - g[0]) * kg; g[1] += (ay - g[1]) * kg; g[2] += (az - g[2]) * kg;
    const gn = Math.hypot(g[0], g[1], g[2]) || 1, ux = g[0] / gn, uy = g[1] / gn, uz = g[2] / gn;
    const lx = ax - g[0], ly = ay - g[1], lz = az - g[2], v = lx * ux + ly * uy + lz * uz, h2 = Math.max(0, lx * lx + ly * ly + lz * lz - v * v);
    const ks = k(dt, o.smooth); this.s1 += (v - this.s1) * ks; this.s2 += (this.s1 - this.s2) * ks; const s = this.s2;
    const ke = k(dt, .6); this.ev += (v * v - this.ev) * ke; this.eh += (h2 - this.eh) * ke;
    // الأفقي بالجاذبية من غير جايرو كمان (eh0): الأقل فيهم هو الأقرب للحقيقة (لو الجايرو مش متطابق مع التسارع، زي إشارة متولّدة أو حساس بايظ، الجاذبية اللي بتلف بتطلّع أفقي وهمي)
    { const q = this.g0; q[0] += (ax - q[0]) * kg; q[1] += (ay - q[1]) * kg; q[2] += (az - q[2]) * kg; const qn = Math.hypot(q[0], q[1], q[2]) || 1, mx = ax - q[0], my = ay - q[1], mz = az - q[2], vq = (mx * q[0] + my * q[1] + mz * q[2]) / qn; this.eh0 += (Math.max(0, mx * mx + my * my + mz * mz - vq * vq) - this.eh0) * ke; }
    if (okR) {
      // rotationRate: alpha حوالين x، وbeta حوالين y، وgamma حوالين z. اللفّة حوالين الجاذبية = الجسم بيلف. والباقي = الموبايل بيتهزّ
      const w = r.alpha * ux + r.beta * uy + r.gamma * uz, all = Math.hypot(r.alpha, r.beta, r.gamma), side = Math.sqrt(Math.max(0, all * all - w * w));
      this.er += (side - this.er) * k(dt, .3); this.yaw += w * dt; this.yl.push([t, this.yaw]); while (this.yl.length > 2 && t - this.yl[1][0] > o.spin[1] * 1000) this.yl.shift();
    }
    // نطّة: واطية (arm) ثم عالية (up) ثم نزلت تحت الصفر = خطوة محتملة عند أعلى نقطة
    if (s < o.lo) { if (!this.arm) this.low = s; this.arm = true; this.low = Math.min(this.low, s); }
    if (this.arm && !this.up && s > o.hi) { this.up = true; this.top = s; this.topT = t; }
    if (this.up) { if (s > this.top) { this.top = s; this.topT = t; } if (s < 0) { const amp = this.top - this.low, at = this.topT; this.arm = this.up = false; this.low = 0; this.top = -Infinity; return this.candidate(at, amp); } }
    if (this.last !== null && t - this.last > o.maxDt * 1000 && this.state !== 'still') { this.state = 'still'; this.walking = false; this.run = 0; }
    return 0;
  }
  // الجسم لفّ كام درجة في آخر ثانية ونص (من الجايرو بس)
  spun() { const L = this.yl; return L.length < 2 ? 0 : Math.abs(L[L.length - 1][1] - L[0][1]); }
  candidate(t, amp) {
    const o = this.o; if (amp < o.amp) return 0;
    const dt = this.last === null ? null : (t - this.last) / 1000; this.last = t;
    const r = this.state === 'run', bad = amp > o.run || (dt !== null && dt < (r ? .45 : o.fast[0]) && amp > o.fast[1] * (r ? .7 : 1)) ? 'run'
      : (dt !== null && dt < o.minDt) || this.eh > o.ratio * this.ev || this.er > o.rot ? 'shake'
      : this.spun() > o.spin[0] ? 'spin' : null;
    if (bad) { this.state = bad; this.walking = false; this.run = 0; this.lastDt = null; return 0; }
    // أول خطوة بعد وقفة، أو الإيقاع اتغيّر فجأة: العدّ المنتظم يبدأ من الأول
    if (dt === null || dt > o.maxDt || (this.lastDt !== null && Math.abs(dt - this.lastDt) > o.even * this.lastDt)) { this.walking = false; this.run = 1; this.lastDt = dt !== null && dt <= o.maxDt ? dt : null; this.state = 'still'; return 0; }
    this.lastDt = dt; this.state = 'walk';
    if (this.walking) { this.total++; return 1; }
    if (++this.run < o.need) return 0;
    this.walking = true; const n = this.run; this.run = 0; this.total += n; return n;
  }
}
