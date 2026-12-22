// عدّاد الخطوات 2 للإنزال (w18/loot). نفس واجهة Steps (js/loot/steps.js) بس مظبوط على المشي الحقيقي جوه البيت:
//   - العدّ بيبدأ من التانية (need:2) مش الرابعة، ومن غير شرط إيقاع منتظم: أي خطوتين ورا بعض في حدود 2.1 ثانية = مشي.
//   - مفيش شرط اتجاه ولا بوصلة خالص: الحساب كله من التسارع (والجايرو لو موجود). من غير جايرو بيشتغل.
//   - cand: كل نطّة محتملة (حتى الضعيفة وغير المنتظمة) بتتعد لوحدها، فالصندوق في الرسم يقرّب شوية مع أول حركة. مش خطوة مؤكدة.
//   - moving/go: الموبايل بيتحرك حركة مشي (مش هزّ ولا جري ولا لفّ في المكان)، وgo = من نص ثانية متواصلة. الصندوق بيقرّب بالراحة بيها طول ما العلامة عليه. مش بيزوّد خطوات.
//   - stuck: بيتحرك من أكتر من 2.5 ثانية ومفيش ولا نطّة: الواجهة تقول «خطّي أوضح».
// الهزّ والجري واللفّ في المكان بيفضلوا مرفوضين، بنفس حدود Steps (ما عدا اللفّ وإنت ماشي فعلًا: لفّة ناصية مش لفّ في المكان).
// الأرقام أرقام بداية متظبّطة على إشارات متولّدة (tests/loot.mjs). الرقم الحقيقي من تسجيلات موبايل حقيقي (steps.html).
import { Steps, STEP } from './steps.js';

export const WALK = {
  ...STEP,
  need: 2,          // نطّتين ورا بعض = مشي. العدّ بيتأخر لحد التانية بس
  amp: .6,          // m/s²: أقل فرق بين العالي والواطي لنطّة تتأكّد (Steps: 0.8). تحتها وفوق soft: بتقرّب بس
  soft: .45,        // m/s²: أقل نطّة تتعد «محتملة» (التقريب في الرسم بس)
  tap: [100, 400],  // مللي: نطّة جت بعد لمسة على الشاشة بالمدة دي (قبلها 100، وبعدها 400) = لمسة مش خطوة
  maxDt: 2.1,       // ثواني: أبطأ من كده = وقف. جوه البيت الخطوة بتطوّل
  spinWalk: 150,    // درجات في ثواني ونص: لفّة ناصية وإنت ماشي مش لفّ في المكان
  bounce: .02,      // (m/s²)²: طاقة النطّ الرأسي بعد التنعيم اللي تتعد «بيتحرك» (للتقريب وللتلميح). رعشة الإيد وضجيج الحساس أقل منها (محاكاة بضجيج أعلى من الحقيقي: 0.012 لـ0.002)، ومشي عادي 0.05 لـ0.8
  hold: .5,         // ثواني حركة متواصلة قبل ما التقريب بالحركة يبدأ
  idle: 2.5,        // ثواني حركة من غير نطّة محتملة = stuck
};
// التقريب في الرسم (drop.js): نطّة محتملة بتديه cand من الخطوة، والحركة بتديه rate خطوة في الثانية، ومايعدّيش cap من الخطوة من غير خطوة مؤكدة
export const CREEP = { cand: .5, rate: .45, cap: .8 };

export class Walk extends Steps {
  constructor(o = {}) { super({ ...WALK, ...o }); }
  // why: النطّات اللي اترفضت بكل سبب (للتشخيص في steps.html بس، مابيأثرش على العدّ). weak: أضعف من soft، soft: بين soft وamp (بتقرّب بس)،
  // tap: لمسة، same/back/hole: قراية بنفس وقت اللي قبلها، أو أقدم منها، أو بعد وقفة أكتر من نص ثانية (Steps بيبدأ من الأول)، run: جري، fast: أسرع من minDt، side: طاقة أفقية أكتر من ratio × الرأسية، rot: لفّة الموبايل أسرع من rot، spin: لفّ في المكان، gap: وقفة قطعت العدّ
  reset() { super.reset(); Object.assign(this, { pend: 0, cand: this.cand || 0, moving: false, go: false, stuck: false, mv: 0, pt: null, es: 0, tt: -Infinity, taps: this.taps || 0, why: this.why || { weak: 0, soft: 0, tap: 0, run: 0, fast: 0, side: 0, rot: 0, spin: 0, gap: 0, same: 0, back: 0, hole: 0 } }); }
  // لمسة على الشاشة (نزلة أو رفعة صباع) في الوقت t بنفس ساعة الحساس: النطّة اللي حواليها لمسة مش خطوة
  touch(t) { this.tt = t; }
  push(t, ax, ay, az, r = null) {
    // الساعة: Safari بيدّي e.timeStamp بدقة 1 مللي ووقت ما الحدث اتعمل، فقرايتين بيوصلوا ورا بعض بيطلعوا بنفس الوقت. Steps كان بيعتبرها «الساعة رجعت» ويصفّر كل حاجة
    // (التسجيل والفلاتر والنطّة اللي في النص). هنا: نفس الوقت أو لورا شوية (أقل من نص ثانية) = القراية بعد اللي قبلها بمللي. لورا أكتر من كده بس = ساعة جديدة
    if (this.t !== null && Number.isFinite(t)) { const w = this.why, p = this.rt ?? this.t; if (t === p) w.same++; else if (t < p) w.back++; else if (t - p > 500) w.hole++; this.rt = t; if (t <= this.t && this.t - t < 500) t = this.t + 1; } else this.rt = t;   // rt: آخر وقت خام (للعدّ بس)
    const n = super.push(t, ax, ay, az, r), o = this.o;
    if (this.t === null) return n;
    const dt = this.pt === null ? 0 : Math.min(.1, (t - this.pt) / 1000); this.pt = t;
    const bad = this.state === 'run' || this.state === 'shake' || this.state === 'spin';
    this.es += (this.s2 * this.s2 - this.es) * (1 - Math.exp(-dt / .6));
    this.moving = !bad && this.es > o.bounce && this.eh <= o.ratio * this.ev + .05 && this.spun() < (this.walking ? o.spinWalk : o.spin[0]);
    this.mv = this.moving ? this.mv + dt : 0;
    this.go = this.mv > o.hold;   // بيتحرك من نص ثانية ورا بعض من غير ما يقف: ده اللي بيقرّب الصندوق (لحظة طاقة شاردة لأ)
    this.stuck = this.mv > o.idle && (this.last === null || t - this.last > o.idle * 1000);
    return n;
  }
  candidate(t, amp) {
    const o = this.o, why = this.why; if (amp < o.soft) { why.weak++; return 0; }
    if (t - this.tt > -o.tap[0] && t - this.tt < o.tap[1]) { this.taps++; why.tap++; return 0; }
    const dt = this.last === null ? null : (t - this.last) / 1000; this.last = t;
    const r = this.state === 'run', fast = dt !== null && dt < (r ? .45 : o.fast[0]) && amp > o.fast[1] * (r ? .7 : 1);
    const bad = amp > o.run || fast ? 'run'
      : (dt !== null && dt < o.minDt) || this.eh > o.ratio * this.ev || this.er > o.rot ? 'shake'
      : this.spun() > (this.walking ? o.spinWalk : o.spin[0]) ? 'spin' : null;
    if (bad) { why[bad === 'shake' ? (dt !== null && dt < o.minDt ? 'fast' : this.eh > o.ratio * this.ev ? 'side' : 'rot') : bad]++; this.state = bad; this.walking = false; this.pend = 0; this.lastDt = null; return 0; }
    this.cand++; this.state = 'walk';
    const cont = dt !== null && dt <= o.maxDt;
    if (this.walking) { if (cont) { this.total++; return 1; } this.walking = false; this.pend = 0; why.gap++; }
    if (amp < o.amp) { why.soft++; return 0; }                      // ضعيفة: بتقرّب بس، ومابتبدّيش عدّ
    this.pend = cont && this.pend > 0 ? this.pend + 1 : 1;
    if (this.pend < o.need) return 0;
    this.walking = true; const n = this.pend; this.pend = 0; this.total += n; return n;
  }
}

// ---------- التشخيص (steps.html وtools/steps-replay.mjs) ----------
// تسجيل واحد بشكل ملف المعمل: t مللي من البداية، a تسارع ×100، g لفّ ×10 (alpha, beta, gamma) أو null، touch مللي. بيعيد العدّ بـWalk ويطلّع أرقام تحسم السبب:
// gm: متوسط مقدار الجاذبية أول ثانية (9.8 = م/ث²، 1 = بالـg)، ax: المحور اللي عليه الجاذبية وإشارته (x+ / y- ...: بالعرض ولا بالطول، وiOS مقلوب)،
// cyc/p2p: دورات النطّة الرأسية بعد التنعيم (وسيط وأقصى فرق العالي والواطي)، hv: الطاقة الأفقية ÷ الرأسية (والنسبة من الوقت اللي عدّت فيها حد الهزّ)،
// rot: أقصى سرعة لفّ للموبايل (درجة/ث)، yaw: أقصى لفّة جسم في ثانية ونص بالترتيب اللي العدّاد فاكره (beta=x)، وyawS بترتيب المواصفة والمتصفحات (alpha=x)،
// why: الرفض بكل سبب، وsame/back/hole من الساعة
export function diagnose(r, o = {}) {
  const n = r.t.length, A = i => [r.a[i * 3] / 100, r.a[i * 3 + 1] / 100, r.a[i * 3 + 2] / 100], R = i => r.g && r.g[i * 3] !== null && r.g[i * 3] !== undefined ? { alpha: r.g[i * 3] / 10, beta: r.g[i * 3 + 1] / 10, gamma: r.g[i * 3 + 2] / 10 } : null;
  const w = new Walk(o), m = [0, 0, 0]; let k = 0, ti = 0, cyc = [], lo = Infinity, hi = -Infinity, prevS = 0, sv = 0, sh = 0, over = 0, act = 0, rot = 0, yaw = 0, yawS = 0, yawM = 0, yl = [], pt = null;
  for (let i = 0; i < n; i++) {
    const t = 1e4 + r.t[i], a = A(i), g = R(i);
    if (r.t[i] - r.t[0] <= 1000) { m[0] += a[0]; m[1] += a[1]; m[2] += a[2]; k++; }
    while (r.touch && ti < r.touch.length && r.touch[ti] <= r.t[i]) w.touch(1e4 + r.touch[ti++]);
    w.push(t, a[0], a[1], a[2], g); if (!w.g) continue;
    const s = w.s2; lo = Math.min(lo, s); hi = Math.max(hi, s);
    if (prevS < 0 && s >= 0) { if (hi > lo) cyc.push(hi - lo); lo = Infinity; hi = -Infinity; } prevS = s;
    if (w.ev + w.eh > .01) { sv += w.ev; sh += w.eh; act++; if (w.eh > w.o.ratio * w.ev) over++; }
    if (g) { rot = Math.max(rot, Math.hypot(g.alpha, g.beta, g.gamma));
      const gn = Math.hypot(...w.g) || 1, u = w.g.map(v => v / gn), dt = pt === null ? 0 : Math.min(.1, Math.max(0, (t - pt) / 1000)); pt = t;
      yawS += (g.alpha * u[0] + g.beta * u[1] + g.gamma * u[2]) * dt; yl.push([t, yawS]); while (yl.length > 2 && t - yl[1][0] > w.o.spin[1] * 1000) yl.shift();
      yaw = Math.max(yaw, w.spun()); yawM = Math.max(yawM, Math.abs(yl[yl.length - 1][1] - yl[0][1])); }
  }
  const med = L => { if (!L.length) return 0; const s = [...L].sort((x, y) => x - y); return s[s.length >> 1]; }, big = cyc.filter(x => x > .1);
  const mean = m.map(v => v / (k || 1)), gm = Math.hypot(...mean), ix = mean.map(Math.abs).indexOf(Math.max(...mean.map(Math.abs)));
  return { n: w.total, cand: w.cand, gm, ax: 'xyz'[ix] + (mean[ix] >= 0 ? '+' : '-'), cyc: big.length, p2p: med(big), p2pMax: big.length ? Math.max(...big) : 0, hv: sv ? sh / sv : 0, over: act ? over / act : 0, rot, yaw, yawS: yawM, why: { ...w.why } };
}
// سطر التشخيص بالعربي (بيتنسخ مع النتيجة)
export function diagLine(d) {
  const f = (v, p = 1) => Number.isFinite(v) ? (+v.toFixed(p)).toString() : '؟', W = d.why;
  return `   تشخيص: جاذبية ${f(d.gm, 2)} (${d.ax}) · نطّة رأسية ${d.cyc} دورة، وسيط ${f(d.p2p)} وأقصى ${f(d.p2pMax)} م/ث² · أفقي÷رأسي ${f(d.hv, 2)} (فوق حد الهزّ ${f(d.over * 100, 0)}% من الوقت) · لفّ الموبايل أقصى ${f(d.rot, 0)}°/ث · لفّة الجسم ${f(d.yaw, 0)}° (بترتيب المواصفة ${f(d.yawS, 0)}°)`
    + ` · ساعة: نفس الوقت ${W.same}، لورا ${W.back}، وقفات ${W.hole} · رفض: ضعيفة ${W.weak}، بين ${W.soft}، لمسة ${W.tap}، أسرع من 3.6/ث ${W.fast}، أفقي ${W.side}، لفّة ${W.rot}، لفّ مكان ${W.spin}، جري ${W.run}، وقفة ${W.gap}`;
}
