// نسخة المعمل بس (s/walk-lab): js/loot/walk.js على s/walk@f7788a0 بالظبط ما عدا سطر الـimport وسطر DETECTOR. اللعبة على main مابتستوردهاش (js/lab/ برّه الـimportmap). اتشال لما s/walk يدخل main.
// عدّاد الخطوات 2 للإنزال (w18/loot). نفس واجهة Steps (js/loot/steps.js)، والعدّ من «وقت المشي» مش من نطّات منفردة (نتيجة إسلام التانية، 22 ديسمبر):
//   - gait: الإشارة الرأسية (بعد التنعيم) بتتراجع كل 40 مللي في نافذة 2.5 ثانية. «ماشي» = النافذة دورية (autocorrelation ≥ rho عند أول قمة، ومدتها خطوة 0.4 لـ1.25 ثانية،
//     ومش أسرع: قمة قبل 0.4 = هزّ)، والسعة في حدود المشي، والأفقي÷الرأسي في حدوده (هزّة رأسية صافية من غير مشي أفقي = لأ، ولفّ في المكان = لأ)، وآخر خطوة لسه فيها نطّ.
//     وإنت ماشي: الخطوات = الوقت ÷ مدة الخطوة. أول ما المشي يتأكد: النافذة كلها بتتحسب مرة واحدة (اللي مشيته قبل التأكيد مابيضيعش).
//     ده اللي بيعدّي المشي البطيء جوه البيت وإنت بتصوّب وبتلف (نطّات ضعيفة ومتلخبطة)، وبيرفض الهزّ (سعة كبيرة أو مش دوري أو رأسي صافي).
//   - مفيش شرط اتجاه ولا بوصلة خالص: الحساب كله من التسارع (والجايرو لو موجود: الجاذبية بتلف معاه في Steps). من غير جايرو بيشتغل.
//   - cand: كل نطّة محتملة (حتى الضعيفة وغير المنتظمة) بتتعد لوحدها، فالصندوق في الرسم يقرّب شوية مع أول حركة. مش خطوة مؤكدة.
//   - moving/go: الموبايل بيتحرك حركة مشي، وgo = من نص ثانية متواصلة. الصندوق بيقرّب بالراحة بيها طول ما العلامة عليه. مش بيزوّد خطوات.
//   - stuck: بيتحرك من أكتر من 2.5 ثانية ومفيش ولا نطّة: الواجهة تقول «خطّي أوضح».
//   - gait: null = العدّ القديم بالنطّات (نطّتين ورا بعض = مشي)، زي ما كان لحد 025a793.
//   - مراجعة 16 (قرار المدير: اللي ماشي فعلًا يوصل دايمًا، والهزّ مقبول لحد مستوى 0.9.2):
//     لفّ الموبايل بيتقسم بالمحور: حوالين الجاذبية (تصويب يمين وشمال ولفّة جسم) مسموح دايمًا، والعمودي عليها (الرسغ) حده rot وبيكبر لـrotW لما الإيقاع منتظم.
//     لفّة الناصية: لما كشف المشي متأكد (أو كان من أقل من نافذة) الحد spinGo. الاحتياطي fb: 3ث من غير خطوة والحركة مشي = خطوة كل 1.5ث.
//     النطّات قبل التأكيد: أفقي÷رأسي ≤ 2.5، إيقاع منتظم، ومش في نافذة «مش دورية خالص» (perB).
// الأرقام متظبّطة على إشارات متولّدة مطابقة لسطور تشخيص إسلام (tests/walk.mjs). ده تقريب لحد ما الملف الخام ييجي (tools/steps-replay.mjs عليه هو الحكم).
import { Steps, STEP } from './steps2.js';   // نسخة المعمل (js/lab/steps2.js = js/loot/steps.js على s/walk@f7788a0): اللعبة المنشورة مابتلمسهاش
export const DETECTOR = 'ب (f7788a0)';   // علامة الكاشف في سطر النسخة والملف (أ = e1bec1f/c4c35a1 اللي اتنشر في معمل 3 الأول)

export const WALK = {
  ...STEP,
  need: 2,          // (gait: null بس) نطّتين ورا بعض = مشي
  amp: .6,          // m/s²: أقل فرق بين العالي والواطي لنطّة «مؤكدة» (gait: null بس). تحتها وفوق soft: بتقرّب بس
  soft: .45,        // m/s²: أقل نطّة تتعد «محتملة» (التقريب في الرسم بس)
  tap: [100, 400],  // مللي: نطّة جت بعد لمسة على الشاشة بالمدة دي (قبلها 100، وبعدها 400) = لمسة مش خطوة
  maxDt: 2.1,       // ثواني: أبطأ من كده = وقف. جوه البيت الخطوة بتطوّل
  spinWalk: 150,    // درجات في ثواني ونص: لفّة ناصية وإنت ماشي (بالنطّات) مش لفّ في المكان
  spinGo: 360,      // درجات في ثواني ونص: لما كشف المشي متأكد إنك ماشي (gOn)، اللفّ لحد كده لفّة ناصية (إسلام: 141° بترتيب المواصفة). اللفّ في المكان مابيوصلش لـgOn أصلًا (أفقي كتير أو نطّة صغيرة)
  fb: [3, 1.5],     // الاحتياطي: 3 ثواني من غير ولا خطوة والموبايل بيتحرك حركة مشي (النافذة دورية ومش هزّ ولا جري ولا لفّ مكان ولا وقف) = خطوة، وبعدها خطوة كل 1.5 ثانية. null = مقفول
  bounce: .02,      // (m/s²)²: طاقة النطّ الرأسي بعد التنعيم اللي تتعد «بيتحرك» (للتقريب وللتلميح)
  hold: .5,         // ثواني حركة متواصلة قبل ما التقريب بالحركة يبدأ
  idle: 2.5,        // ثواني حركة من غير نطّة محتملة = stuck
  gait: {
    hz: 25, win: 2.5,   // النافذة: 25 قراية في الثانية، 2.5 ثانية
    lag: [.4, 1.25],    // ثواني: مدة الخطوة (0.8 لـ2.5 خطوة في الثانية). أول قمة قبل 0.4 = أسرع من المشي (هزّ)
    rho: .45,           // أقل autocorrelation لأول قمة (الورقة: 0.7 للمشي المنتظم بإيد واحدة؛ هنا بتلف وبتصوّب)
    amp: [.7, 9],       // m/s²: سعة النطّة (2√2 × الانحراف المعياري ≈ فرق العالي والواطي). إسلام: عادي 2.8، بطيء 1.5، لفّ مكان 0.4، ساكت 0.1
    hv: [.12, 7],       // الأفقي÷الرأسي (طاقة). تحت = هزّة رأسية صافية، فوق = لفّ في المكان (إسلام 10.8)
    hvTau: .25,         // ث: الجاذبية السريعة للأفقي من غير جايرو (eh1)
    rot: 28,            // درجة/ث: متوسط لفّ الرسغ (العمودي على الجاذبية بس: اللفّ حوالين الجاذبية = تصويب أو لفّة جسم، مسموح دايمًا) في النافذة. أكتر = رسغ بيهزّ
    perB: 1.5,          // أول عدّ بالنطّات (قبل التأكيد) بيستنى لو آخر تقييم «مش دوري» حتى لمدة خطوة لحد perB ثانية، أو «أسرع من المشي» (الهزّ بالإيد متلخبط). null = مقفول
    pre: [2, 2.5],      // قبل ما كشف المشي يتأكد (gOn): النطّات محتاجة pre[0] ورا بعض منتظمين، وأفقي÷رأسي ≤ pre[1] (زي 0.9.2). بعد التأكيد: need وhv[1]
    rotW: 48, rhoW: .6, // لو النافذة دورية بوضوح (أول قمة ≥ rhoW: مشي منتظم، والهزّ بالإيد متلخبط ~0.36) حد لفّ الرسغ بيبقى rotW: تصويب عنيف وإنت ماشي (مراجعة 16: 33..44) مش هزّ
    handS: .5,          // ث: نافذة هزّ الإيد (قصيرة: الهزّ اللي بيبدأ بعد سكون مايتخففش بالسكون)
    keepS: 8,           // بيلف أكتر من spin[0] قبل التأكيد والنافذة دورية: تقييمات منتظمة ورا بعض (دليل أطول، ~1ث) بدل keep. null = اللفّ بيوقّف زي الأول
    whirl: [120, 2],    // لفّ صافي أكتر من 120° في 2ث = لفّ حقيقي (مكان أو ناصية) مش تصويب رايح جاي: يفضل «spin» قبل التأكيد
    cont: 1,            // رجوع لنفس الإيقاع في خلال ثانية: يكمّل العدّ من مكان ما وقف (null = يعدّ النافذة تاني بـlead)
    contC: .5,          // ... والكسر اللي فاضل من قبل الوقفة بالكتير نص خطوة (عشان النطّة اللي كانت جاية ماتتعدّش مرتين)
    contP: 1,           // ... بس لو الإيقاع منتظم أوي (gPer ≥ 1 يعني ρ ≥ rhoW): الضرب والهزّ مابياخدوش الميزة دي
    keepR: 1,           // رجوع لنفس الإيقاع (±15%) بعد وقفة لحظة (recent): تقييمات قبل العدّ
    keep: 4,            // تقييمات ورا بعض بنفس مدة الخطوة (±15%) قبل أول عدّ: الهزّ بيغيّر إيقاعه
    lead: .5,           // أول تأكيد: الخطوات = الوقت اللي فيه نطّ ÷ مدة الخطوة ناقص lead (حافّة النطّ اللي بتتحسب نشاط)
    tail: .45,          // آخر 1.2 خطوة لازم سعتها ≥ النسبة دي من النافذة: المشي وقف = العدّ يقف على طول
    every: 3,           // التقييم كل 3 قرايات من الـ25 (120 مللي)
  },
};
// التقريب في الرسم (drop.js): نطّة محتملة بتديه cand من الخطوة، والحركة بتديه rate خطوة في الثانية، ومايعدّيش cap من الخطوة من غير خطوة مؤكدة
export const CREEP = { cand: .5, rate: .45, cap: .8 };

// autocorrelation لنافذة (من غير المتوسط): أول قمة ≥ rho من lag lo لـhi. بيرجع { L, r } أو null، وfast لو فيه قمة قبل lo
export function period(x, lo, hi, rho, from = Math.max(2, lo >> 1)) {
  const n = x.length; let m = 0; for (let i = 0; i < n; i++) m += x[i]; m /= n;
  const R = L => { let a = 0, b = 0, c = 0; for (let i = 0; i + L < n; i++) { const p = x[i] - m, q = x[i + L] - m; a += p * q; b += p * p; c += q * q; } return b > 0 && c > 0 ? a / Math.sqrt(b * c) : 0; };
  let prev = R(from - 1), cur = R(from);
  for (let L = from; L <= hi; L++) { const next = R(L + 1); if (cur >= rho && cur >= prev && cur >= next) return L < lo ? { L, r: cur, fast: true } : { L, r: cur }; prev = cur; cur = next; }
  return null;
}

export class Walk extends Steps {
  constructor(o = {}) { super({ ...WALK, ...o }); }
  // why: النطّات اللي اترفضت بكل سبب (للتشخيص). weak: أضعف من soft، soft: بين soft وamp، tap: لمسة، same/back/hole: الساعة، run: جري، fast: أسرع من minDt،
  // side: طاقة أفقية أكتر من الحد، rot: لفّة الموبايل أسرع من rot، spin: لفّ في المكان، gap: وقفة قطعت العدّ، hand: النافذة شكلها هزّ إيد (رسغ بيلف، أو سعة كبيرة، أو رأسي صافي).
  // gw: تقييمات «مش ماشي» في كشف المشي بكل سبب: per مش دوري، quick أسرع من المشي، big/small سعة، flat رأسي صافي، wide أفقي كتير، twist رسغ، tail وقف، run/spin، touch لمس، wait بيتأكد
  reset() {
    super.reset();
    const G = this.o.gait, N = G ? Math.round(G.win * G.hz) : 0, F = () => G ? new Float32Array(N) : null;
    Object.assign(this, { pend: 0, cand: this.cand || 0, moving: false, go: false, stuck: false, mv: 0, pt: null, es: 0, tt: -Infinity, taps: this.taps || 0,
      why: this.why || { weak: 0, soft: 0, tap: 0, run: 0, fast: 0, side: 0, rot: 0, spin: 0, spinW: 0, hand: 0, per: 0, gap: 0, even: 0, same: 0, back: 0, hole: 0 },
      gw: this.gw || { per: 0, quick: 0, big: 0, small: 0, flat: 0, wide: 0, twist: 0, tail: 0, run: 0, spin: 0, touch: 0, wait: 0 }, gx: F(), gv: F(), gh: F(), gr: F(),
      gi: 0, gn: 0, gT: null, gk: 0, gOn: false, gs: 0, gL: 0, gP: 0, gOff: null, gHand: null, gHB: null, gHT: -Infinity, gPer: 0, gPr: false, gNP: false, gCarry: 0, gWhy: null, gSecs: this.gSecs || 0, gUp: this.gUp || 0, segG: 0, segC: 0, segT: 0, okT: [], tl: [], fq: 0, g1: null, pt1: null, eh1: 0, fbn: this.fbn || 0 });
  }
  // لمسة على الشاشة (نزلة أو رفعة صباع) في الوقت t بنفس ساعة الحساس: النطّة اللي حواليها لمسة مش خطوة
  touch(t) { this.tt = t; if (!this.o.gait) return; const L = this.tl; L.push(t); while (L.length > 1 && L[0] < t - this.o.gait.win * 1000) L.shift(); }   // tl: لمسات آخر نافذة بس (من غير gait مابتتسجّلش)
  push(t, ax, ay, az, r = null) {
    // الساعة: بنعدّ القرايات اللي بنفس الوقت أو أقدم أو بعد وقفة (للتشخيص). Steps.push بيعتبر نفس الوقت = بعد اللي قبلها بمللي (Safari)
    if (this.t !== null && Number.isFinite(t)) { const w = this.why, p = this.rt ?? this.t; if (t === p) w.same++; else if (t < p) w.back++; else if (t - p > 500) w.hole++; this.rt = t; } else this.rt = t;   // rt: آخر وقت خام
    let n = super.push(t, ax, ay, az, r); const o = this.o;
    if (o.gait?.whirl && this.t !== null) { const L = this.yh || (this.yh = []); if (!L.length || this.t > L[L.length - 1][0]) L.push([this.t, this.yaw]); while (L.length > 2 && this.t - L[1][0] > o.gait.whirl[1] * 1000) L.shift(); } this.noR = !(r && Number.isFinite(r.alpha) && Number.isFinite(r.beta) && Number.isFinite(r.gamma));
    // من غير جايرو: ميل التصويب البطيء (أقل من نص هرتز) بيدخل الجاذبية في «الأفقي». eh1 = الأفقي بجاذبية سريعة (τ hvTau) فالميل البطيء بيطلع منه، والهزّ لجنب (1..3 هرتز) بيفضل فيه
    if (o.gait && this.t !== null && this.g && Number.isFinite(ax + ay + az)) { const q = this.g1 || (this.g1 = [ax, ay, az]), dt1 = this.pt1 === undefined || this.pt1 === null ? 0 : Math.min(.1, (this.t - this.pt1) / 1000), k1 = 1 - Math.exp(-dt1 / o.gait.hvTau), ke = 1 - Math.exp(-dt1 / .6); this.pt1 = this.t;
      q[0] += (ax - q[0]) * k1; q[1] += (ay - q[1]) * k1; q[2] += (az - q[2]) * k1; const g = this.g, gn = Math.hypot(g[0], g[1], g[2]) || 1, mx = ax - q[0], my = ay - q[1], mz = az - q[2], vq = (mx * g[0] + my * g[1] + mz * g[2]) / gn;
      this.eh1 += (Math.max(0, mx * mx + my * my + mz * mz - vq * vq) - this.eh1) * ke; }
    if (this.t === null) return n;
    t = this.t;
    const dt = this.pt === null ? 0 : Math.min(.1, (t - this.pt) / 1000); this.pt = t;
    const bad = this.state === 'run' || this.state === 'shake' || this.state === 'spin';
    this.es += (this.s2 * this.s2 - this.es) * (1 - Math.exp(-dt / .6));
    this.moving = !bad && this.es > o.bounce && Math.min(this.eh, this.eh0) <= this.side() * this.ev + .05 && this.spun() < this.spinLim();
    this.mv = this.moving ? this.mv + dt : 0;
    this.go = this.mv > o.hold;   // بيتحرك من نص ثانية ورا بعض من غير ما يقف: ده اللي بيقرّب الصندوق (لحظة طاقة شاردة لأ)
    this.stuck = this.mv > o.idle && (this.last === null || t - this.last > o.idle * 1000);
    if (o.gait) n += this.gait(t);
    // الاحتياطي: 3 ثواني ولا خطوة اتعدّت والموبايل بيتحرك حركة مشي (آخر تقييم لكشف المشي: دوري ومش هزّ ولا جري ولا لفّ ولا وقف، حتى لو لسه بيتأكد أو الرسغ بيلف)
    // = خطوة، وبعدها خطوة كل 1.5 ثانية طول ما هي مكمّلة. أبطأ من أي مشي حقيقي، بس الصندوق عمره ما يبقى مستحيل. أي خطوة اتعدّت بتصفّره، والحركة لو وقفت بينقص بالضعف
    if (o.fb && o.gait) {
      const ok = !bad && this.gn >= this.gx.length && (this.gWhy === 'ok' || this.gWhy === 'wait') && !this.gHand && this.gPr;
      if (n > 0) this.fq = 0; else if (ok) { this.fq += dt; if (this.fq >= o.fb[0]) { this.fq -= o.fb[1]; this.fbn++; this.total++; this.okT.push(t); if (this.gOn) this.segC++; n = 1; } } else this.fq = Math.max(0, this.fq - 2 * dt);
    }
    return n;
  }
  spinLim() { const o = this.o; return o.gait && this.recent() ? o.spinGo : this.walking ? o.spinWalk : o.spin[0]; }   // أقصى لفّة جسم في ثانية ونص قبل «لفّ في المكان»
  // لفّ التصويب (رايح جاي) مش لفّ مكان: الجسم مالفّش صافي أكتر من whirl[0]° في آخر whirl[1] ث، ونافذة المشي دورية. اللي بيلف في مكانه بيلف في اتجاه واحد فبيفضل مرفوض زي الأول
  aimTw() { const G = this.o.gait, W = G?.whirl, L = this.yh; return !!(G?.keepS && W && this.gPr && L && L.length > 1 && Math.abs(L[L.length - 1][1] - L[0][1]) < W[0]); }
  recent() { return this.gOn || (this.gOff !== null && this.t - this.gOff < this.o.gait.win * 1000); }   // كشف المشي متأكد دلوقتي أو من أقل من نافذة (وقفة لحظة في النص مابتلغيش اللي قبلها)
  side() { return this.o.gait ? this.o.gait.hv[1] : this.o.ratio; }   // أقصى أفقي÷رأسي: مع كشف المشي 7 (المشي البطيء وإنت بتصوّب 2.65 عند إسلام، واللفّ في المكان 10.8)
  // كشف المشي: قراية كل 1/hz في حلقة، والتقييم كل every قرايات. بيرجع الخطوات الزيادة (top-up) اللي النطّات ماعدّتهاش وإنت ماشي فعلًا
  gait(t) {
    const G = this.o.gait, N = this.gx.length, step = 1000 / G.hz; let n = 0;
    if (this.gT === null) this.gT = t;
    while (t - this.gT >= step) {
      this.gT += step; const i = this.gi; this.gx[i] = this.s2; this.gv[i] = this.ev; this.gh[i] = this.noR ? Math.min(this.eh0, this.eh1) : Math.min(this.eh, this.eh0); this.gr[i] = this.er; this.gi = (i + 1) % N; if (this.gn < N) this.gn++;
      if (++this.gk % G.every || this.gn < G.hz >> 1) continue;
      const M = this.gn, x = new Float32Array(M); for (let j = 0; j < M; j++) x[j] = this.gx[(this.gi - M + j + N) % N];
      let m = 0, sv = 0, sh = 0, sr = 0; for (let j = 0; j < M; j++) { const q = (this.gi - M + j + N) % N; m += x[j]; sv += this.gv[q]; sh += this.gh[q]; sr += this.gr[q]; } m /= M; sr /= M;
      let s2 = 0; for (let j = 0; j < M; j++) s2 += (x[j] - m) ** 2; const amp = 2 * Math.SQRT2 * Math.sqrt(s2 / M), hv = sv > 0 ? sh / sv : 99;
      const lo = Math.round(G.lag[0] * G.hz), hi = Math.round(G.lag[1] * G.hz), full = M === N;
      // الانتظام الأول (النافذة كاملة): مشي منتظم بوضوح بيوسّع حد لفّ الرسغ (تصويب عنيف وإنت ماشي)، والهزّ بالإيد متلخبط فبيفضل على الحد الضيق
      const pr = full && amp >= G.amp[0] ? period(x, lo, hi, G.rho) : null; if (full) { this.gPr = !!(pr && !pr.fast); this.gPer = this.gPr ? Math.min(1, Math.max(0, (pr.r - G.rho) / (G.rhoW - G.rho))) : 0; }
      const lim = G.rot + (G.rotW - G.rot) * this.gPer;   // الحد بيكبر بالانتظام: من rot عند rho لـrotW عند rhoW
      // هزّ إيد في آخر نص ثانية: بيوقّف النطّات كمان، مش كشف المشي بس
      { const K = Math.min(M, Math.round(G.hz * G.handS)); let a = 0, b = 0, v = 0, h = 0, w = 0; for (let j = M - K; j < M; j++) { const q = (this.gi - M + j + N) % N; a += x[j]; v += this.gv[q]; h += this.gh[q]; w += this.gr[q]; } a /= K;
        for (let j = M - K; j < M; j++) b += (x[j] - a) ** 2; const A1 = 2 * Math.SQRT2 * Math.sqrt(b / K);
        this.gHand = A1 < G.amp[0] ? null : w / K > lim ? 'twist' : A1 > G.amp[1] ? 'big' : v > 0 && h / v < G.hv[0] ? 'flat' : null; this.gHR = w / K;
        // النطّات قبل ما المشي يتأكد: حد الرسغ الضيق (rot) دايمًا. الحد الواسع لكشف المشي بس (بيستنى keep تقييمات منتظمة)، فالهزّ المنتظم برسغ بيلف مابيتعدّش بالنطّات
        this.gHB = this.gHand || (!this.gOn && A1 >= G.amp[0] && this.gHR > G.rot ? 'twist' : null); if (this.gHB) this.gHT = this.gT; }
      if (!full) continue;
      while (this.okT.length && this.okT[0] < this.gT - G.win * 1000) this.okT.shift();
      while (this.tl.length && this.tl[0] < this.gT - G.win * 1000) this.tl.shift();
      let why = this.state === 'run' ? 'run' : this.state === 'spin' && !this.aimTw() ? 'spin' : this.tl.length >= 2 ? 'touch' : amp < G.amp[0] ? 'small' : this.gHand || (sr > lim ? 'twist' : amp > G.amp[1] ? 'big' : hv < G.hv[0] ? 'flat' : hv > G.hv[1] ? 'wide' : null), P = null;
      if (!why) { if (!pr) why = 'per'; else if (pr.fast) why = 'quick'; else P = pr.L; }
      this.gNP = why === 'quick' || (why === 'per' && !(G.perB && period(x, lo, Math.round(G.perB * G.hz), G.rho)));   // مش دوري خالص (حتى بخطوة أبطأ): أول عدّ بالنطّات يستنى
      if (!why) { const k = Math.min(N, Math.round(P * 1.2)); let a = 0, b = 0; for (let j = N - k; j < N; j++) a += x[j]; a /= k; for (let j = N - k; j < N; j++) b += (x[j] - a) ** 2; if (2 * Math.SQRT2 * Math.sqrt(b / k) < G.tail * amp) why = 'tail'; }
      if (!why && !this.gOn) { this.gs = this.gL && Math.abs(P - this.gL) <= .15 * this.gL ? this.gs + 1 : 1; this.gL = P; if (this.gs < (this.recent() && Math.abs(P / G.hz - this.gP) <= .15 * this.gP ? G.keepR : G.keepS && this.spun() > this.o.spin[0] ? G.keepS : G.keep)) why = 'wait'; }   // رجوع لنفس الإيقاع بعد وقفة لحظة: من غير استنى
      this.gWhy = why || 'ok';
      if (this.dbg) { const q = pr || period(x, lo, hi, -1); this.dbg.push({ why: why || 'ok', sr, hr: this.gHR, lim, amp, hv, r: q?.r, L: q?.L, t: this.gT }); }   // للتشخيص بس (diagnose)
      if (why) { if (why !== 'wait') this.gs = 0; if (this.gOn) { this.gOn = false; this.gOff = this.gT; this.gCarry = Math.min(G.contC ?? 1, Math.max(0, this.segG - this.segC - this.segT)); this.segG = this.segC = this.segT = 0; } this.gw[why]++; continue; }
      const sp = P / G.hz, dtE = G.every / G.hz, same = G.cont && this.recent() && this.gPer >= (G.contP || 0) && this.gT - this.gOff <= G.cont * 1000 && Math.abs(sp - this.gP) <= .15 * this.gP; this.gP = sp;
      if (!this.gOn) {   // أول ما المشي يتأكد: الوقت اللي فيه نطّ فعلًا في النافذة ÷ مدة الخطوة، ناقص اللي اتعدّ فيها (نطّات، وكشف مشي قبل كده، واحتياطي: okT)
        let act = 0; const e = s2 / N; for (let j = 0; j < N; j++) { let w = 0, c = 0; for (let q = Math.max(0, j - (P >> 1)); q <= Math.min(N - 1, j + (P >> 1)); q++) { w += (x[q] - m) ** 2; c++; } if (w / c >= .3 * e) act++; }
        this.gOn = true; this.segG = Math.max(0, act / G.hz / sp - G.lead); this.segC = this.okT.length; this.segT = 0; this.gSecs += act / G.hz;
        // وقفة لحظة (لفّة إيد) ورجع لنفس الإيقاع: يكمّل من مكان ما وقف (الكسر اللي فاضل + مدة الوقفة) بدل ما يعدّ النافذة من الأول، ناقص النطّات اللي اتعدّت في الوقفة
        if (same) { let b = 0; for (const q of this.okT) if (q > this.gOff) b++; this.segG = this.gCarry + (this.gT - this.gOff) / 1000 / sp; this.segC = b; }
      } else { this.segG += dtE / sp; this.gSecs += dtE; }
      const up = Math.floor(this.segG) - this.segC - this.segT; if (up > 0) { this.segT += up; this.gUp += up; n += up; for (let i = 0; i < up; i++) this.okT.push(this.gT); }
    }
    this.total += n; return n;
  }
  candidate(t, amp) {
    const o = this.o, why = this.why; if (amp < o.soft) { why.weak++; return 0; }
    if (t - this.tt > -o.tap[0] && t - this.tt < o.tap[1]) { this.taps++; why.tap++; return 0; }
    const dt = this.last === null ? null : (t - this.last) / 1000; this.last = t;
    const r = this.state === 'run', fast = dt !== null && dt < (r ? .45 : o.fast[0]) && amp > o.fast[1] * (r ? .7 : 1), wide = Math.min(this.eh, this.eh0) > (o.gait && !this.gOn ? o.gait.pre[1] : this.side()) * this.ev;
    const bad = amp > o.run || fast ? 'run'
      : (dt !== null && dt < o.minDt) || wide || this.er > o.rot ? 'shake'
      : this.spun() > this.spinLim() ? 'spin' : o.gait && this.gHB ? 'hand' : o.gait && !this.gOn && !this.walking && this.gNP ? 'per' : null;
    // لفّ قبل التأكيد والنافذة شكلها مشي (دورية): النطّة دي مابتتعدّش، بس الحالة مابتبقاش «لفّ مكان»، فكشف المشي يكمّل ويطلب دليل أطول (keepS). ماشي وبيلف وهو بيصوّب (مراجعة 22)
    const soft = bad === 'spin' && this.aimTw() && (this.gWhy === 'ok' || this.gWhy === 'wait' || this.gWhy === 'spin');
    if (bad) { why[bad === 'shake' ? (dt !== null && dt < o.minDt ? 'fast' : wide ? 'side' : 'rot') : bad === 'spin' && (this.walking || this.gOn) ? 'spinW' : bad]++; this.state = bad === 'hand' ? 'shake' : soft ? this.state : bad; this.walking = false; this.pend = 0; this.lastDt = null; return 0; }
    this.cand++; this.state = 'walk';
    // كشف المشي شغّال ومش متأكد (gOn): النطّات تكمّل بإيقاع منتظم بس (زي 0.9.2: الفرق بين مدّتين ورا بعض even بالكتير). الهزّ بالإيد متلخبط فبيقف، والمشي الحقيقي بيكمّله كشف المشي
    const cont = dt !== null && dt <= o.maxDt, even = !o.gait || this.gOn || this.lastDt === null || !cont || Math.abs(dt - this.lastDt) <= o.even * this.lastDt; this.lastDt = cont ? dt : null; let n = 0;
    if (this.walking) { if (cont && even) n = 1; else { this.walking = false; this.pend = 0; why[cont ? 'even' : 'gap']++; } }
    if (!n) { if (amp < o.amp) { why.soft++; return 0; }
      this.pend = cont && even && this.pend > 0 ? this.pend + 1 : 1;
      if (this.pend < (o.gait && !this.gOn ? o.gait.pre[0] : o.need)) return 0;
      if (o.gait && !this.gOn && (this.gn < o.gait.hz || t - this.gHT < o.gait.win * 1000)) { this.pend = o.need - 1; why.hand++; return 0; }   // أول عدّ بالنطّات: كشف المشي شاف ثانية كاملة، ومفيش فيها هزّ إيد في آخر نافذة
      this.walking = true; n = this.pend; this.pend = 0; }
    this.total += n; if (o.gait) { for (let i = 0; i < n; i++) this.okT.push(t); if (this.gOn) this.segC += n; }
    return n;
  }
}

// ---------- التشخيص (steps.html وtools/steps-replay.mjs) ----------
// تسجيل واحد بشكل ملف المعمل: t مللي من البداية، a تسارع ×100، g لفّ ×10 (alpha, beta, gamma) أو null، touch مللي. بيعيد العدّ بـWalk ويطلّع أرقام تحسم السبب:
// gm: متوسط مقدار الجاذبية أول ثانية (9.8 = م/ث²، 1 = بالـg)، ax: المحور اللي عليه الجاذبية وإشارته (x+ / y- ...: بالعرض ولا بالطول، وiOS مقلوب)،
// cyc/p2p: دورات النطّة الرأسية بعد التنعيم (وسيط وأقصى فرق العالي والواطي)، hv: الطاقة الأفقية ÷ الرأسية (والنسبة من الوقت اللي عدّت فيها حد الهزّ)،
// rot: أقصى سرعة لفّ للموبايل (درجة/ث)، yaw: أقصى لفّة جسم في ثانية ونص (بترتيب المواصفة alpha=x زي العدّاد)، وyawS بالترتيب القديم (beta=x) للمقارنة، gw وgSecs: كشف المشي،
// why: الرفض بكل سبب، وsame/back/hole من الساعة
export function diagnose(r, o = {}) {
  const n = r.t.length, A = i => [r.a[i * 3] / 100, r.a[i * 3 + 1] / 100, r.a[i * 3 + 2] / 100], R = i => r.g && r.g[i * 3] !== null && r.g[i * 3] !== undefined ? { alpha: r.g[i * 3] / 10, beta: r.g[i * 3 + 1] / 10, gamma: r.g[i * 3 + 2] / 10 } : null;
  const w = new Walk(o); w.dbg = []; const m = [0, 0, 0], aw = [], aS = [0, 0], aT = [0, 0], aM = [0, 0]; let aN = 0; let k = 0, ti = 0, cyc = [], lo = Infinity, hi = -Infinity, prevS = 0, sv = 0, sh = 0, over = 0, act = 0, rot = 0, yaw = 0, yawS = 0, yawM = 0, yl = [], pt = null;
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
      yawS += (g.beta * u[0] + g.gamma * u[1] + g.alpha * u[2]) * dt; yl.push([t, yawS]); while (yl.length > 2 && t - yl[1][0] > w.o.spin[1] * 1000) yl.shift();
      yaw = Math.max(yaw, w.spun()); yawM = Math.max(yawM, Math.abs(yl[yl.length - 1][1] - yl[0][1]));
      // لفّ الموبايل مقسوم بالمحور: حوالين الجاذبية (تصويب يمين وشمال ولفّة جسم) والعمودي عليها (الرسغ: ميل لقدام ولورا وعلى الجنب)، متوسط نافذة 2.5ث زي الكاشف
      const wy = Math.abs(g.alpha * u[0] + g.beta * u[1] + g.gamma * u[2]), wp = Math.sqrt(Math.max(0, g.alpha ** 2 + g.beta ** 2 + g.gamma ** 2 - wy * wy));
      aw.push([t, wy, wp]); aS[0] += wy; aS[1] += wp; while (aw.length && t - aw[0][0] > 2500) { const q = aw.shift(); aS[0] -= q[1]; aS[1] -= q[2]; }
      aT[0] += wy; aT[1] += wp; aN++; if (aw.length > 1 && t - aw[0][0] > 2400) { aM[0] = Math.max(aM[0], aS[0] / aw.length); aM[1] = Math.max(aM[1], aS[1] / aw.length); } }
  }
  const med = L => { if (!L.length) return 0; const s = [...L].sort((x, y) => x - y); return s[s.length >> 1]; }, big = cyc.filter(x => x > .1);
  const mean = m.map(v => v / (k || 1)), gm = Math.hypot(...mean), ix = mean.map(Math.abs).indexOf(Math.max(...mean.map(Math.abs)));
  // الكاشف: لفّ الرسغ (°/ث في نص ثانية) وهو ماشي وعند رفض اللفّ، الانتظام (autocorrelation لأول قمة) وهو ماشي وعند «مش دوري»، والإيقاع (خطوة/ث)
  const D = w.dbg, G = w.o.gait, of = k => D.filter(e => e.why === k), num = L => L.filter(Number.isFinite), ok = of('ok'), tw = num(of('twist').map(e => Math.max(e.hr || 0, e.sr)));
  const g3 = G && { rot: `${G.rot}..${G.rotW}`, rho: G.rho, okRot: med(num(ok.map(e => e.hr))), twMed: med(tw), twMax: tw.length ? Math.max(...tw) : 0, rOk: med(num(ok.map(e => e.r))), rPer: med(num(of('per').map(e => e.r))), f: med(num(ok.map(e => G.hz / e.L))) };
  const ax3 = { yaw: aN ? aT[0] / aN : 0, yawMax: aM[0], wr: aN ? aT[1] / aN : 0, wrMax: aM[1], lim: G ? [G.rot, G.rotW] : null, twist: w.gw.twist, spinW: (w.why.spinW || 0) + w.gw.spin, fb: w.fbn || 0 };
  return { ax3, g3, n: w.total, cand: w.cand, gm, ax: 'xyz'[ix] + (mean[ix] >= 0 ? '+' : '-'), gw: { ...w.gw }, gSecs: w.gSecs, cyc: big.length, p2p: med(big), p2pMax: big.length ? Math.max(...big) : 0, hv: sv ? sh / sv : 0, over: act ? over / act : 0, rot, yaw, yawS: yawM, why: { ...w.why } };
}
// سطر التشخيص بالعربي (بيتنسخ مع النتيجة)
export function diagLine(d) {
  const f = (v, p = 1) => Number.isFinite(v) ? (+v.toFixed(p)).toString() : '؟', W = d.why;
  return `   تشخيص: جاذبية ${f(d.gm, 2)} (${d.ax}) · نطّة رأسية ${d.cyc} دورة، وسيط ${f(d.p2p)} وأقصى ${f(d.p2pMax)} م/ث² · أفقي÷رأسي ${f(d.hv, 2)} (فوق حد الهزّ ${f(d.over * 100, 0)}% من الوقت) · لفّ الموبايل أقصى ${f(d.rot, 0)}°/ث · لفّة الجسم ${f(d.yaw, 0)}° (بالترتيب القديم ${f(d.yawS, 0)}°)` + (d.gw ? ` · مشي ${f(d.gSecs)} ث، مش مشي: مش دوري ${d.gw.per}، أسرع ${d.gw.quick}، سعة كبيرة ${d.gw.big}، صغيرة ${d.gw.small}، رأسي صافي ${d.gw.flat}، أفقي ${d.gw.wide}، لفّ رسغ ${d.gw.twist}، وقف ${d.gw.tail}، جري ${d.gw.run}، بيتأكد ${d.gw.wait}` : '')
    + (d.g3 ? ` · الكاشف: لفّ الرسغ وهو ماشي ${f(d.g3.okRot, 0)}°/ث، وعند رفض اللفّ وسيط ${f(d.g3.twMed, 0)} وأقصى ${f(d.g3.twMax, 0)} (الحد ${d.g3.rot})، انتظام وهو ماشي ${f(d.g3.rOk, 2)} وعند «مش دوري» ${f(d.g3.rPer, 2)} (الحد ${d.g3.rho})، إيقاع ${f(d.g3.f)} خطوة/ث` : '')
    + (d.ax3 ? ` · لفّ (متوسط نافذة 2.5ث): حوالين الجاذبية متوسط ${f(d.ax3.yaw, 0)} وأقصى ${f(d.ax3.yawMax, 0)}°/ث، عمودي عليها (رسغ) متوسط ${f(d.ax3.wr, 0)} وأقصى ${f(d.ax3.wrMax, 0)}` + (d.ax3.lim ? ` (الحد ${d.ax3.lim[0]}..${d.ax3.lim[1]})` : '') + ` · رفض لفّ الرسغ ${d.ax3.twist}، لفّة وهو ماشي ${d.ax3.spinW} · احتياطي ${d.ax3.fb} خطوة` : '')
    + ` · ساعة: نفس الوقت ${W.same}، لورا ${W.back}، وقفات ${W.hole} · رفض: ضعيفة ${W.weak}، بين ${W.soft}، لمسة ${W.tap}، أسرع من 3.6/ث ${W.fast}، أفقي ${W.side}، لفّة ${W.rot}، لفّ مكان ${W.spin}، جري ${W.run}، وقفة ${W.gap}، مش منتظمة ${W.even || 0}، هزّ إيد ${W.hand}`;
}
