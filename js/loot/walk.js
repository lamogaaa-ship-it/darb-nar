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
  reset() { super.reset(); Object.assign(this, { pend: 0, cand: this.cand || 0, moving: false, go: false, stuck: false, mv: 0, pt: null, es: 0, tt: -Infinity, taps: this.taps || 0 }); }
  // لمسة على الشاشة (نزلة أو رفعة صباع) في الوقت t بنفس ساعة الحساس: النطّة اللي حواليها لمسة مش خطوة
  touch(t) { this.tt = t; }
  push(t, ax, ay, az, r = null) {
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
    const o = this.o; if (amp < o.soft) return 0;
    if (t - this.tt > -o.tap[0] && t - this.tt < o.tap[1]) { this.taps++; return 0; }
    const dt = this.last === null ? null : (t - this.last) / 1000; this.last = t;
    const r = this.state === 'run', fast = dt !== null && dt < (r ? .45 : o.fast[0]) && amp > o.fast[1] * (r ? .7 : 1);
    const bad = amp > o.run || fast ? 'run'
      : (dt !== null && dt < o.minDt) || this.eh > o.ratio * this.ev || this.er > o.rot ? 'shake'
      : this.spun() > (this.walking ? o.spinWalk : o.spin[0]) ? 'spin' : null;
    if (bad) { this.state = bad; this.walking = false; this.pend = 0; this.lastDt = null; return 0; }
    this.cand++; this.state = 'walk';
    const cont = dt !== null && dt <= o.maxDt;
    if (this.walking) { if (cont) { this.total++; return 1; } this.walking = false; this.pend = 0; }
    if (amp < o.amp) return 0;                       // ضعيفة: بتقرّب بس، ومابتبدّيش عدّ
    this.pend = cont && this.pend > 0 ? this.pend + 1 : 1;
    if (this.pend < o.need) return 0;
    this.walking = true; const n = this.pend; this.pend = 0; this.total += n; return n;
  }
}
