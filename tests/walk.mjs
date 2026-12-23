// عدّاد الخطوات على شكل iOS. نتيجة إسلام الأولى (iPhone iOS 18.7 Safari): مشي 10 حالي 0 ومقترح 2. التانية (المعمل بيشخّص نفسه): الساعة سليمة (7640 قراية، 0 بنفس الوقت)،
// العادي 7/7، البطيء جوه البيت وهو بيلفّ ويصوّب 10 → حالي 0 ومقترح 6، الهزّ 0 → مقترح 5. القسم (و) بيقيس شروط القبول على إشارات متولّدة شبه سطور التشخيص دي.
// ده تقريب لحد ما الملف الخام ييجي: ساعتها tools/steps-replay.mjs عليه هو الحكم.
// إشارات «فيزيائية» متولّدة (tests/walk-sig.mjs): محاكاة على الماك، مش موبايل. السبب الحقيقي بيتحسم من سطر «تشخيص» في steps.html والملف الخام.
//   node tests/walk.mjs
import { Steps } from '../js/loot/steps.js'; import { Walk, WALK, diagnose, diagLine } from '../js/loot/walk.js'; import { phys } from './walk-sig.mjs'; import { signal } from './sig.mjs';
let bad = 0; const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
const st = s => ({ kind: 'still', s }), WALK10 = [st(1), { kind: 'walk', f: 1.8, Av: 2.2, n: 10 }, st(1)], SLOW10 = [st(1), { kind: 'walk', f: 1.0, Av: 1.0, n: 10 }, st(1)];
const feed = (C, sig, o) => { const s = new C(o); let n = 0; for (const [t, x, y, z, r] of sig.samples) n += s.push(t, x, y, z, r); return { n, s }; };
// العدّاد زي ما كان في 0.9.2: أي قراية بنفس الوقت أو أقدم = «الساعة رجعت» فبيصفّر كل حاجة، والجايرو بالترتيب القديم (beta=x، gamma=y، alpha=z)
const old = C => class extends C { constructor(o = {}) { super({ gyroG: false, ...o }); } push(t, ax, ay, az, r = null) { if (this.t !== null && t <= this.t) { const tot = this.total, c = this.cand, w = this.why; this.reset(); Object.assign(this, { total: tot }); if (c !== undefined) this.cand = c; if (w) this.why = w; } return super.push(t, ax, ay, az, r && { alpha: r.beta, beta: r.gamma, gamma: r.alpha }); } };
const OldSteps = old(Steps), OldWalk = old(Walk), NOFB = { gait: null };   // NOFB: Walk زي 0.9.2 (من غير كشف المشي)
const mean = (f, seeds = 20) => { let s = 0; for (let seed = 1; seed <= seeds; seed++) s += f(seed); return s / seeds; };

// ---------- (ب) أنهي سبب بيدّي نمط إسلام ----------
{ // 1. الساعة: Safari بيدّي e.timeStamp بدقة 1 مللي (WebKit Performance::timeResolution = 1ms) ووقت ما الحدث اتعمل في عملية الصفحة، والحركة بتوصلها برسايل IPC: رسالتين ورا بعض = نفس المللي
  const pat = dup => ({ cur: mean(s => feed(OldSteps, phys(WALK10, { seed: s, os: 'ios', dup }), NOFB).n), neu: mean(s => feed(OldWalk, phys(WALK10, { seed: s, os: 'ios', dup }), NOFB).n), cand: mean(s => feed(OldWalk, phys(WALK10, { seed: s, os: 'ios', dup }), NOFB).s.cand),
    slow: mean(s => feed(OldWalk, phys(SLOW10, { seed: s, os: 'ios', dup }), NOFB).n), slowCand: mean(s => feed(OldWalk, phys(SLOW10, { seed: s, os: 'ios', dup }), NOFB).s.cand) });
  const r = Object.fromEntries([0, .02, .04].map(d => [d, Object.fromEntries(Object.entries(pat(d)).map(([k, v]) => [k, +v.toFixed(1)]))]));
  console.log('    0.9.2 على iOS بنسبة قرايات بنفس الوقت (متوسط 20 مرة، مشي 10 وبطيء 10):', JSON.stringify(r));
  ok('من غير قرايات بنفس الوقت: 0.9.2 بيعدّ المشي صح حتى بشكل iOS (الإشارة المقلوبة وinterval بالثواني مالهمش أثر)', Math.abs(r[0].cur - 10) <= .5 && Math.abs(r[0].neu - 10) <= .5, r[0]);
  ok('4% قرايات بنفس الوقت: 0.9.2 بيدّي نمط إسلام (حالي ~0، مقترح ~2 أو أقل، البطيء ~0)', r[.04].cur <= 1 && r[.04].neu <= 3 && r[.04].slow <= 1, r[.04]);
  const fix = d => ({ w: mean(s => Math.abs(feed(Walk, phys(WALK10, { seed: s, os: 'ios', dup: d }), NOFB).n - 10), 10), s: mean(s => Math.abs(feed(Walk, phys(SLOW10, { seed: s, os: 'ios', dup: d }), NOFB).n - 10), 10), c: mean(s => Math.abs(feed(Steps, phys(WALK10, { seed: s, os: 'ios', dup: d })).n - 10), 10) });
  const f = Object.fromEntries([.04, .15, .3].map(d => [d, fix(d)])); ok('بعد التصليح (قراية بنفس الوقت = بعد اللي قبلها بمللي): 4% و15% و30% بيعدّوا 10 (متوسط الخطأ أقل من خطوة، الاتنين)', Object.values(f).every(x => x.w < 1 && x.s < 1 && x.c < 1), f);
  let reset = 0; { const s = new Steps(); for (const [t, x, y, z, r] of phys(WALK10, { seed: 1, os: 'ios' }).samples) s.push(t, x, y, z, r); const was = s.total; s.push(s.t - 2000, 0, 0, 9.8); reset = s.g !== null && s.last === null && s.total === was; } ok('ساعة رجعت فعلًا (أكتر من نص ثانية): لسه بيبدأ من الأول ومابيمسحش الإجمالي', reset);
}
{ // 2. الوحدة: لو التسارع بالـg (1 بدل 9.8). WebKit بيضرب في kGravity=9.80665 وChromium بيبعت m/s²: المصدرين بيقولوا لأ
  const g = phys(WALK10, { seed: 1, os: 'ios', unit: 1 / 9.80665 }), w = feed(OldWalk, g, NOFB); ok('وحدة g: ولا نطّة محتملة في المشي العادي (إسلام: 2)، فمش هو السبب', w.s.cand === 0 && w.n === 0, { n: w.n, cand: w.s.cand });
}
{ // 3. ترتيب الجايرو: المواصفة الحالية وWebKit وChromium: alpha حوالين x، beta حوالين y، gamma حوالين z. العدّاد كان فاكر beta=x وgamma=y وalpha=z (المواصفة القديمة)
  const spin = (hold, C) => mean(s => feed(C, phys([st(1), { kind: 'spin', w: 90, Av: 1.2, f: 1.6, s: 10 }], { seed: s, os: 'ios', hold }), NOFB).n, 6);
  const r = { land: { old: spin('land', OldWalk), now: spin('land', Walk) }, port: { old: spin('port', OldWalk), now: spin('port', Walk) } };
  ok('لفّ في المكان 90°/ث مع نطّ (بالعرض وبالطول): الترتيب القديم بيعدّه خطوات، والمصلّح لأ', r.land.old > 3 && r.land.now === 0 && r.port.now === 0, r);
  const turn = hold => mean(s => Math.abs(feed(Walk, phys([st(1), { kind: 'walk', f: 1.3, Av: 1.4, n: 5 }, { kind: 'walk', f: 1.3, Av: 1.4, n: 5, turn: 80 }, st(1)], { seed: s, os: 'ios', hold }), NOFB).n - 10), 6);
  ok('مشي بلفّة ناصية 80°/ث بالترتيب الصح: لسه بيتعدّ (بالعرض وبالطول)', turn('land') <= 1 && turn('port') <= 1, { land: turn('land'), port: turn('port') });
  ok('مش هو سبب نمط إسلام: المشي من غير لفّ بيتعدّ 10 بالترتيب القديم', mean(s => feed(OldWalk, phys(WALK10, { seed: s, os: 'ios' }), NOFB).n, 6) === 10);
}
{ // 4. الإيد بتميل مع كل خطوة (الجاذبية بتدخل في الأفقي) أو نطّة ضعيفة: بيكسروا البطيء بس، مش المشي العادي، فمش نمط إسلام
  const p = mean(s => feed(OldWalk, phys(WALK10.map(x => x.kind === 'walk' ? { ...x, pitch: 15 } : x), { seed: s, os: 'ios' }), NOFB).n, 6), w = mean(s => feed(OldWalk, phys(WALK10.map(x => x.kind === 'walk' ? { ...x, Av: .8 } : x), { seed: s, os: 'ios' }), NOFB).n, 6);
  ok('ميل الإيد ±15° أو نطّة 0.8: المشي العادي لسه بيتعدّ في 0.9.2 (مش «0 من 10»)', p >= 9 && w >= 9, { pitch: p, weak: w });
  // كشف المشي: ميل الإيد ±5° (≈ أقصى لفّ 60°/ث، زي مشي إسلام العادي 61) ونطّة 0.8
  const p5 = mean(s => feed(Walk, phys(WALK10.map(x => x.kind === 'walk' ? { ...x, pitch: 5 } : x), { seed: s, os: 'ios' })).n, 6), w8 = mean(s => feed(Walk, phys(WALK10.map(x => x.kind === 'walk' ? { ...x, Av: .8 } : x), { seed: s, os: 'ios' })).n, 6);
  ok('وبكشف المشي: ميل ±5° (زي إسلام) ونطّة 0.8 بيتعدّوا', p5 >= 9 && w8 >= 9, { pitch5: p5, weak: w8 });
}

// ---------- (ج) التشخيص بيحسم من النص لوحده ----------
{ const rec = sig => { const t0 = sig.samples[0][0]; return { t: sig.samples.map(s => Math.round(s[0] - t0)), a: sig.samples.flatMap(s => [s[1], s[2], s[3]].map(v => Math.round(v * 100))), g: sig.samples.flatMap(s => s[4] ? [s[4].alpha, s[4].beta, s[4].gamma].map(v => Math.round(v * 10)) : [null, null, null]), touch: [] }; };
  const d1 = diagnose(rec(phys(WALK10, { seed: 2, os: 'ios', dup: .04 }))), d2 = diagnose(rec(phys(WALK10, { seed: 2, os: 'ios', unit: 1 / 9.80665 }))), d3 = diagnose(rec(phys([st(1), { kind: 'shake', f: 4, S: 12, s: 6 }], { seed: 2, os: 'ios' })));
  ok('تشخيص الساعة: «نفس الوقت» بالعدد', d1.why.same > 5 && /نفس الوقت [1-9]/.test(diagLine(d1)), d1.why);
  ok('تشخيص الوحدة: جاذبية 9.8 بالـم/ث² و1 بالـg، والمحور بإشارته (iOS بالعرض: x-)', Math.abs(d1.gm - 9.8) < .3 && Math.abs(d2.gm - 1) < .1 && d1.ax === 'x-', [d1.gm, d2.gm, d1.ax]);
  ok('تشخيص النطّة: وسيط فرق العالي والواطي قريب من المتولّد (2×2.2 ±30%)، والهزّ مرفوض بسبب', Math.abs(d1.p2p - 4.4) < 1.4 && (d3.why.fast + d3.why.side + d3.why.rot + d3.why.run) > 0, { p2p: d1.p2p, shake: d3.why });
  console.log('    مثال:', diagLine(d1)); }

// ---------- (و) شروط القبول على أرقام إسلام (محاكاة على الماك، 12 بذرة، شكل iOS) ----------
// كل مشهد متظبط إن سطر «تشخيص» بتاعه يقرب من سطر إسلام (.claude/match.mjs في الـworktree): البطيء أفقي÷رأسي ~2.4 (إسلام 2.65) و17–20 دورة (18)،
// الهزّ مزيج اتجاهات 1.5–2.6 هرتز (المولّد أفقي÷رأسي 1.5–3.7 وإسلام 0.93: أضعف تطابق). القرار: كاشف «ماشي فعلًا» جوه Walk بنفس الواجهة، وgait: null = زي 0.9.2
const SCN = {
  'عادي 10': [st(.6), { kind: 'walk', f: 1.75, Av: 1.5, n: 10, Af: 1.4, Al: 1.0, pitch: 5, aim: [4, .3], jit: .08, kj: .25 }, st(.4)],
  'بطيء جوه البيت 10 (بيلفّ 95° وبيصوّب)': [st(.5), ...[4, 2, 4].map((n, i) => ({ kind: 'walk', f: 1.15, Av: .6, n, h2: 1, Af: 1.0, Al: .9, aim: [9, .35], jit: .15, pitch: 4, kj: .25, ...(i === 1 ? { turn: 95 } : {}) })), st(.6)],
  'أول تجربة 10 (8.4ث)': [st(.8), { kind: 'walk', f: 1.3, Av: .75, n: 10, h2: .6, Af: 1.2, Al: 1.0, aim: [10, .3], jit: .15, pitch: 4 }, st(.4)],
  'لفّ في المكان': [st(.5), { kind: 'spin', w: 100, Av: .25, f: 2.6, s: 7, Hw: .5, tiltW: 4 }],
  'هزّ 6ث': [st(.2), { kind: 'mix', S: 1.6, s: 5.8, f: [1.5, 2.6], rr: 18, big: .2 }],
  'ساكت': [{ kind: 'still', s: 8, drift: .06 }],
};
{ const run = (o, parts, seeds = 12) => { const L = []; for (let s = 1; s <= seeds; s++) L.push(feed(Walk, phys(parts, { seed: s, os: 'ios' }), o).n); return { min: Math.min(...L), max: Math.max(...L), mean: +(L.reduce((a, b) => a + b) / L.length).toFixed(1), le1: L.filter(v => v <= 1).length / L.length }; };
  const OLD = { gait: null, gyroG: false }, before = {}, gyro = {}, after = {}; for (const [k, p] of Object.entries(SCN)) { before[k] = run(OLD, p); gyro[k] = run(NOFB, p); after[k] = run({}, p); }
  const fmt = o => JSON.stringify(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, `${v.min}..${v.max} (${v.mean})`])));
  console.log('    قبل (0.9.2 بالساعة والجايرو المصلّحين: gait: null, gyroG: false):', fmt(before));
  console.log('    الجاذبية بالجايرو بس (gait: null):                          ', fmt(gyro));
  console.log('    بعد (كشف المشي + الجاذبية بالجايرو):                         ', fmt(after));
  const [N, H, F, S, X, Q] = Object.keys(SCN);
  ok('قبل: نمط إسلام بيطلع (البطيء وأول تجربة أقل من 7، والهزّ بيعدّ)، فالاختبارات دي كانت هتقع', before[H].mean < 7 && before[F].mean < 7 && before[X].mean > 1, { slow: before[H], first: before[F], shake: before[X] });
  ok('الجاذبية بالجايرو لوحدها مش كفاية: الهزّ لسه بيعدّ', gyro[X].mean > 1, gyro[X]);
  ok('عادي ≥ 8 من 10 (ومش أكتر من 11)', after[N].min >= 8 && after[N].max <= 11, after[N]);
  ok('بطيء جوه البيت وهو بيلفّ ويصوّب ≥ 7 من 10 (ومش أكتر من 12)', after[H].min >= 7 && after[H].max <= 12, after[H]);
  ok('أول تجربة (10 خطوات، كانت 0): ≥ 8', after[F].min >= 8 && after[F].max <= 12, after[F]);
  ok('لفّ في المكان 0، وساكت 0', after[S].max === 0 && after[Q].max === 0, { spin: after[S], still: after[Q] });
  // قرار المدير (مراجعة 16): اللي ماشي فعلًا لازم يوصل دايمًا، والغش بالهزّ مقبول طول ما هو مش أسوأ من 0.9.2. الحد القديم هنا (≤ 1 في المتوسط) اتساب عشان التصويب العنيف وإنت ماشي
  ok('هزّ 6ث: مش أسوأ من 0.9.2 (المتوسط والأقصى)، و≤ 1.5 في المتوسط', after[X].mean <= before[X].mean && after[X].max <= before[X].max && after[X].mean <= 1.5, { after: after[X], before: before[X] });
  // هزّة المراجع: رأسية منتظمة 1/2/3 هرتز × سعة 1..6، 20 ثانية: صافية، وبإيد بشرية (لفّ 8° وشوية أفقي)، وsig.mjs (جايرو 60°/ث مش متطابق مع التسارع)
  let bob = 0, up = 0; for (const f of [1, 2, 3]) { for (const A of [1, 2, 3, 4, 6]) for (const ex of [{}, { rot: 8, H: .15 }]) for (let seed = 1; seed <= 3; seed++) bob = Math.max(bob, feed(Walk, phys([st(1), { kind: 'bob', f, A, s: 20, ...ex }], { seed, os: 'ios' })).n);
    for (const S of [1, 2, 4, 6]) for (let seed = 1; seed <= 3; seed++) up = Math.max(up, feed(Walk, signal([st(1), { kind: 'shake', f, S, s: 20, axis: 'up' }], { seed })).n); }
  ok('هزّة رأسية منتظمة (1، 2، 3 هرتز × سعة 1..6، 20 ثانية): ≤ 2 (أسوأ حالة)', bob <= 2 && up <= 2, { bob, sigUp: up });
  // الصندوق: 4 خطوات في المشي البطيء جوه البيت بيتوصلوا (0.9.2: أبدًا)
  const box = o => mean(s => { const w = new Walk(o); let k = 0; for (const [t, x, y, z, r] of phys(SCN[H], { seed: s, os: 'ios' }).samples) { k += w.push(t, x, y, z, r); if (k >= 4) return t / 1000; } return 99; }, 6);
  const bx = { now: +box({}).toFixed(1), old: +box(OLD).toFixed(1) }; ok('صندوق 4 خطوات في البطيء جوه البيت: بيتوصل في أقل من 7 ثواني (0.9.2 غالبًا لأ)', bx.now < 7, bx);
  // التشخيص بيقول ليه
  const d = diagnose((sig => { const t0 = sig.samples[0][0]; return { t: sig.samples.map(s => Math.round(s[0] - t0)), a: sig.samples.flatMap(s => [s[1], s[2], s[3]].map(v => Math.round(v * 100))), g: sig.samples.flatMap(s => s[4] ? [s[4].alpha, s[4].beta, s[4].gamma].map(v => Math.round(v * 10)) : [0, 0, 0]) }; })(phys(SCN[X], { seed: 2, os: 'ios' })));
  ok('التشخيص: «مشي X ث، مش مشي: ...» بأسباب الرفض', /مشي [\d.]+ ث، مش مشي: مش دوري \d+/.test(diagLine(d)) && Object.values(d.gw).some(v => v > 0), d.gw);
}
{ // من غير ما يقع اللي كان شغّال: هزّ ولفّ ووقوف ولمس وتصويب بالميل (sig.mjs، 3 معدّلات، بجايرو ومن غيره)، 20 ثانية
  const zero = { 'هزّ لجنب': [st(1), { kind: 'shake', f: 4, S: 15, s: 20 }], 'هزّ لفوق وتحت': [st(1), { kind: 'shake', f: 5, S: 12, s: 20, axis: 'up' }], 'هزّ بالراحة 2 هرتز': [st(1), { kind: 'shake', f: 2, S: 4, s: 20 }], 'لفّ في المكان': [st(1), { kind: 'spin', w: 90, f: 1.6, A: 1, s: 20 }], 'وقوف': [st(30)], 'لمس': [st(1), { kind: 'tap', f: 3, S: 8, s: 20 }], 'تصويب بالميل': [st(1), { kind: 'tilt', f: 1, th: 25, s: 20 }] };
  const got = {}, tap = { gait: 0, bumps: 0 }, fbz = {}; for (const [k, parts] of Object.entries(zero)) for (const hz of [50, 60, 100]) for (const gyro of [true, false]) for (let seed = 1; seed <= 4; seed++) { const sg = signal(parts, { seed: seed * 11 + hz, hz, gyro }), r = feed(Walk, sg), o = feed(Walk, sg, NOFB).n; fbz[k] = (fbz[k] || 0) + r.s.fbn;
    if (k === 'لمس') { tap.gait += r.n; tap.bumps += o; } else got[k] = Math.max(got[k] || 0, gyro || k !== 'لفّ في المكان' ? r.n : r.n - o); }
  // اللفّ من غير جايرو مش بيتفرق عن المشي (0.9.2 بيعدّه زيه بالظبط): هنا كشف المشي مايزوّدش عليه
  // اللمس من غير touch(): النطّات بتعدّه في 0.9.2 كمان (اللعبة بتبعت touch() وtests/loot.mjs بيغطّيه)، فهنا كشف المشي مايزوّدش على النطّات لوحدها (gait: null) في المجموع
  ok('كشف المشي: هزّ ولفّ (بالجايرو) ووقوف وتصويب 0 خطوات، واللمس مايزوّدش على النطّات لوحدها، والاحتياطي 0 فيهم كلهم', Object.values(got).every(v => v === 0) && tap.gait <= tap.bumps && Object.values(fbz).every(v => v === 0), { got, tap, fbz }); }
// ---------- (ز) مراجعة 16: أسوأ لاعب ماشي لازم يوصل، والهزّ بأرقامه الحقيقية (محاكاة على الماك، شكل iOS، مش موبايل) ----------
// قرار المدير: اللي ماشي فعلًا يوصل للصندوق دايمًا، والغش بالهزّ مقبول طول ما هو مش أسوأ من 0.9.2. لما يتعارضوا: الرفض بيرتخي
{ const maxRot = sg => sg.samples.reduce((m, s) => s[4] ? Math.max(m, Math.hypot(s[4].alpha, s[4].beta, s[4].gamma)) : m, 0);
  const SLOW = (am, pitch, Av, turn = 95, segs = [4, 2, 4]) => [st(.5), ...segs.map((n, i) => ({ kind: 'walk', f: 1.15, Av, n, h2: 1, Af: 1.0, Al: .9, aim: [am, .35], jit: .15, pitch, kj: .25, ...(i % 2 ? { turn } : {}) })), st(.6)];
  // 1. البطيء جوه البيت بتصويب أعنف. أول اتنين لفّهم الأقصى 160..170 (إسلام 164)، والباقيين مشاهد المراجع (121..153). على 62cc963: 0..11، و2..6 و0..2 في الأعنف
  const RV = { 'لفّ 168..170 (22/6/0.6)': [22, 6, .6, 95], 'لفّ 166..169 (22/8/0.8)': [22, 8, .8, 100], 'مراجع 16/6/0.6': [16, 6, .6, 95], 'مراجع 20/6/0.6': [20, 6, .6, 95], 'مراجع 20/8/1.0': [20, 8, 1, 95] }, res = {}; let good = true, hi = true;
  for (const [k, a] of Object.entries(RV)) { const L = [], R = []; for (let s = 1; s <= 8; s++) { const sg = phys(SLOW(...a), { seed: s, os: 'ios', hz: 59 }); L.push(feed(Walk, sg).n); R.push(Math.round(maxRot(sg))); }
    res[k] = `${L.join(',')} (لفّ ${Math.min(...R)}..${Math.max(...R)})`; good &&= Math.min(...L) >= 7 && Math.max(...L) <= 12; if (k.startsWith('لفّ')) hi &&= Math.min(...R) >= 158 && Math.max(...R) <= 172; }
  ok('بطيء 10 خطوات بتصويب عنيف (لفّ أقصى 160..170 زي إسلام، ومشاهد المراجع): ≥ 7 ومش أكتر من 12 في كل بذرة', good && hi, res);
  // لفّ الرسغ: حوالين الجاذبية (تصويب ولفّة جسم) مسموح دايمًا، والعمودي عليها حده بيكبر بالانتظام (rot لـrotW). الهزّ المنتظم برسغ بيلف 50°/ث (sig.mjs) لسه برّه
  ok('حد لفّ الرسغ: rot < rotW، والتصويب العنيف (عمودي ~33..44) جوه rotW', WALK.gait.rot < WALK.gait.rotW && WALK.gait.rotW < 50, { rot: WALK.gait.rot, rotW: WALK.gait.rotW });
  // 2. لفّة ناصية وهو ماشي: spinWalk (150° في ثانية ونص) بيتعدّى لـspinGo لما كشف المشي متأكد. اللفّ في المكان مابيوصلش لتأكيد
  const turns = {}; for (const turn of [95, 130, 164, 200]) turns[turn] = mean(s => feed(Walk, phys([st(.6), { kind: 'walk', f: 1.75, Av: 1.5, n: 5, pitch: 5 }, { kind: 'walk', f: 1.75, Av: 1.5, n: 10, turn, pitch: 5 }, { kind: 'walk', f: 1.75, Av: 1.5, n: 5, pitch: 5 }, st(.4)], { seed: s, os: 'ios' })).n, 6);
  ok('ماشي 20 خطوة وفي النص لفّة ناصية 95..200°/ث: 18..22 (62cc963: 12..13 عند 130)', Object.values(turns).every(v => v >= 18 && v <= 22), turns);
  // 3. أسوأ لاعب ماشي (مشاهد بند 1 كلها، 24 خطوة بلفّتين) بجايرو 59 هرتز، ومن غير جايرو، و30 هرتز: الصندوق
  const box = {}; let boxOk = true; for (const [k, a] of Object.entries(RV)) for (const [m, po] of [['59', { hz: 59 }], ['بلا جايرو', { gyro: false }], ['30', { hz: 30 }]]) { let t4 = 0, t8 = 0;
    for (let s = 1; s <= 6; s++) { const sg = phys(SLOW(a[0], a[1], a[2], a[3], [6, 3, 6, 3, 6]), { seed: s, os: 'ios', ...po }), w = new Walk(), t0 = sg.samples[0][0]; let n = 0, T4 = 99, T8 = 99;
      for (const [t, x, y, z, r] of sg.samples) { n += w.push(t, x, y, z, r); if (n >= 4 && T4 === 99) T4 = (t - t0) / 1000; if (n >= 8) { T8 = (t - t0) / 1000; break; } } t4 = Math.max(t4, T4); t8 = Math.max(t8, T8); }
    box[`${k} ${m}`] = `${t4.toFixed(1)}/${t8.toFixed(1)}`; boxOk &&= t4 <= 8 && t8 <= 15; }
  ok('أسوأ لاعب ماشي: صندوق الغرفة (4) في ≤ 8ث والشقة (8) في ≤ 15ث (أسوأ بذرة من 6، بجايرو ومن غيره و30 هرتز)', boxOk, box);
  // 4. الاحتياطي (fb): لو كشف المشي والنطّات الاتنين ماعدّوش (هنا مقفولين بالعافية) والحركة مشي = خطوة بعد 3ث وبعدها كل 1.5ث. fb: null بيقفله
  const lock = { gait: { ...WALK.gait, keep: 1e9, pre: [1e9, 2.5] } }, sgF = phys([st(.5), { kind: 'walk', f: 1.15, Av: .8, n: 16, jit: .1, h2: .6 }, st(.3)], { seed: 3, os: 'ios' }), F = feed(Walk, sgF, lock).s, F0 = feed(Walk, sgF, { ...lock, fb: null }).n;
  ok('الاحتياطي: 16 خطوة (14ث) والعدّاد مقفول = 4..8 خطوات احتياطي، ومن غيره 0', F.fbn >= 4 && F.fbn <= 8 && F.total === F.fbn && F0 === 0, { fb: F.fbn, total: F.total, off: F0 });
  // 5. هزّ قطري (رأسي + أفقي H × السعة) بإيقاع منتظم 1.8 هرتز 20ث (36 دورة)، H من 0.5 لـ2 ولفّ ≤ 6°: الرقم الحقيقي، بجايرو ومن غيره
  const diag = { now: 0, game: 0, prop: 0 }; for (const gyro of [true, false]) for (const H of [.5, 1, 2]) for (const rot of [0, 3, 6]) for (let seed = 1; seed <= 2; seed++) { const sg = phys([st(1), { kind: 'bob', f: 1.8, A: 2, s: 20, H, rot }], { seed, os: 'ios', gyro });
    diag.now = Math.max(diag.now, feed(Walk, sg).n); diag.game = Math.max(diag.game, feed(OldSteps, sg).n); diag.prop = Math.max(diag.prop, feed(OldWalk, sg, NOFB).n); }
  console.log('    هزّ قطري 1.8 هرتز 20ث (36 دورة)، H 0.5..2، لفّ ≤6°، أسوأ حالة: الجديد', diag.now, '· 0.9.2 اللعبة', diag.game, '· 0.9.2 المقترح', diag.prop);
  ok('هزّ قطري منتظم: بيتعدّ زي المشي (36..37 في 20ث، 0.9.2: 35)، بس مفيش عدّ مرتين (≤ الدورات + 1)', diag.now <= 37, diag);
  let dbl = 0; for (const f of [1.8, 2.4]) for (const A of [1, 3, 5]) for (const H of [1, 2]) for (let seed = 1; seed <= 2; seed++) dbl = Math.max(dbl, feed(Walk, phys([st(1), { kind: 'bob', f, A, s: 20, H, rot: 6 }], { seed, os: 'ios' })).n - Math.round(f * 20));
  // +2 بالكتير: أول تأكيد بيحسب النافذة بالوقت (حافّة النطّ بتتحسب نشاط، lead 0.5)، والزيادة دي بتحصل مرة واحدة مش مع كل تأكيد
  ok('كشف المشي لما بيتأكد تاني مابيعدّش النافذة مرتين (كانت 85 من 48 دورة في 2.4 هرتز بلفّ 6°): ≤ الدورات + 2', dbl <= 2, { overCycles: dbl });
  // 6. هزّ بالإيد في كل الاتجاهات (mix) 20ث بلفّ رسغ 0..10°: مقارنة بـ0.9.2. اللعبة (Steps) أقل، والمقترح (Walk) زينا تقريبًا
  const M = { now: [], game: [], prop: [] }; for (const fr of [[1.5, 2.6], [1.7, 1.9], [1.8, 1.8]]) for (const rr of [0, 5, 10]) for (let seed = 1; seed <= 6; seed++) { const sg = phys([st(1), { kind: 'mix', S: 1.6, s: 20, f: fr, rr }], { seed, os: 'ios' }); M.now.push(feed(Walk, sg).n); M.game.push(feed(OldSteps, sg).n); M.prop.push(feed(OldWalk, sg, NOFB).n); }
  const sm = L => ({ min: Math.min(...L), max: Math.max(...L), mean: +(L.reduce((a, b) => a + b) / L.length).toFixed(1) }), mx = Object.fromEntries(Object.entries(M).map(([k, L]) => [k, sm(L)]));
  console.log('    هزّ بالإيد 20ث بلفّ 0..10° (54 مرة):', JSON.stringify(mx));
  ok('هزّ بالإيد 20ث بلفّ 0..10°: مش أسوأ من 0.9.2 المقترح في المتوسط (+1 بالكتير)، و≤ 30', mx.now.mean <= mx.prop.mean + 1 && mx.now.max <= 30, mx);
  // 7. tl: اللمسات محدودة (gait: null مابيسجّلش، وبكشف المشي آخر نافذة بس)
  { const a = new Walk(NOFB), b = new Walk(); for (let i = 0; i < 5000; i++) { a.touch(i * 50); b.touch(i * 50); } ok('اللمسات مابتكبرش من غير حد (gait: null = 0، والكاشف آخر 2.5ث بس)', a.tl.length === 0 && b.tl.length <= 51, [a.tl.length, b.tl.length]); }
  // 8. السرعة: نسبي لـSteps في نفس التشغيلة (الماك المحمّل بيغيّر الرقم المطلق)، الوسيط من 3
  { const sg = phys([st(1), { kind: 'walk', f: 1.8, Av: 2, n: 200, pitch: 5, aim: [8, .3] }], { seed: 1, os: 'ios', hz: 120 }), T = C => { const w = new C(); const t0 = process.hrtime.bigint(); for (const [t, x, y, z, r] of sg.samples) w.push(t, x, y, z, r); return Number(process.hrtime.bigint() - t0); };
    T(Walk); T(Steps); const R = [0, 1, 2].map(() => T(Walk) / T(Steps)).sort((a, b) => a - b)[1]; ok('سرعة الكاشف: أبطأ من Steps بـ8 مرات بالكتير (نسبي، مش ميكروثانية)', R <= 8, +R.toFixed(1)); }
}
// ---------- (ح) مراجعة 22: لفّ التصويب قبل أول تأكيد (مولّد المراجع المستقل tests/walk-gen.mjs: مصفوفة اتجاه، محاكاة على الماك، مش موبايل) ----------
{ const G = await import('./walk-gen.mjs');
  const run = (sg, touch = true) => { const w = new Walk(), T = [...sg.touches]; let ti = 0, n = 0; const ev = []; for (const [t, x, y, z, r] of sg.samples) { if (touch) while (ti < T.length && T[ti] <= t) w.touch(T[ti++]); const k = w.push(t, x, y, z, r); if (k > 0) { n += k; ev.push([t, k]); } } return { n, ev, w }; };
  const win20 = ev => { let b = 0, j = 0, s = 0; for (let i = 0; i < ev.length; i++) { s += ev[i][1]; while (ev[i][0] - ev[j][0] > 20000) { s -= ev[j][1]; j++; } b = Math.max(b, s); } return b; };
  // المشاهد التلاتة: ماشي 10 خطوات وبيلف ±43..44° وهو بيصوّب (لفّ أقصى ~150°/ث)، قبل أول تأكيد. c4c35a1: R16b بذرة 7 = 0، R16c 6
  const mk = (c, s, Y) => G.walkScn({ seed: s, n: 10, f: c.f, Av: c.Av, wrist: c.wrist, aim: { yaw: Y, pitch: 8, roll: 4, f: .4 }, jit: .12 });
  const SC = [['R16a', { f: 1.1, Av: .6, wrist: 6 }, 43], ['R16b', { f: .9, Av: .6, wrist: 6 }, 44], ['R16c', { f: 1.2, Av: 1, wrist: 8 }, 43]];
  const bad3 = [], cnt = {}; let box = 0;
  for (const [nm, c, Y] of SC) for (const hold of ['land', 'port']) for (const hz of [60, 30, 120]) { const L = []; for (let s = 1; s <= 8; s++) { const sc = mk(c, s, Y), sg = G.sim(sc, sc.total + .2, { seed: s, os: 'ios', hold, hz }), r = run(sg); L.push(r.n); let k = 0, t4 = 99; for (const [t, q] of r.ev) { k += q; if (k >= 4) { t4 = (t - sg.samples[0][0]) / 1000; break; } } box = Math.max(box, t4); }
    cnt[`${nm} ${hold} ${hz}`] = L.join(','); if (Math.min(...L) < 7 || Math.max(...L) > 12) bad3.push(`${nm} ${hold} ${hz}`); }
  ok('مراجعة 22: ماشي وبيلف وهو بيصوّب قبل أول تأكيد (3 مشاهد × 8 بذور × 60/30/120 هرتز × بالعرض وبالطول): 7..12 من 10 في كل بذرة، وصندوق الغرفة (4) ≤ 8ث', !bad3.length && box <= 8, { bad: bad3, box: +box.toFixed(1), R16b: cnt['R16b land 60'], R16c: cnt['R16c land 30'] });
  // الأمان: 60ث × 6 بذور. السقف = أرقام c4c35a1 (متوسط لكل 20ث / أسوأ نافذة 20ث)، مايزيدش
  const SAFE = [['ساكت', s => G.stillScn(), {}, 0, 0], ['لفّ مكان 90', s => G.spinScn(90), {}, 0, 0], ['لفّ مكان 150', s => G.spinScn(150), {}, 0, 0], ['لفّ مكان 200 (نطّة .6)', s => G.spinScn(200, .6), {}, 0, 0],
    ['ميل 1Hz', s => G.tiltRhythmScn(1.0, 20), {}, 0, 0], ['ميل 1.8Hz', s => G.tiltRhythmScn(1.8, 20), {}, 0, 0], ['ميل 2.4Hz', s => G.tiltRhythmScn(2.4, 20), {}, 0, 0], ['مكتب', s => G.deskScn(s), { tilt: 90, hold: 'port' }, .9, 5],
    ['كرسي .5Hz', s => G.rockScn(.5, 10, 1.0), {}, 0, 0], ['كرسي .7Hz', s => G.rockScn(.7, 12, 1.4), {}, 0, 0], ['تصويب وضرب (لمس)', s => G.shootScn({ seed: s }), { touch: true }, 0, 0],
    ['تصويب وضرب (من غير لمس)', s => G.shootScn({ seed: s }), { touch: false }, 4.3, 16], ['ارتداد قوي', s => G.shootScn({ seed: s, kick: 9, rec: 12, rate: [.25, .7] }), { touch: false }, 18.7, 33],
    ['رشّ 6/ث', s => G.shootScn({ seed: s, burst: 6, kick: 4, rec: 6 }), { touch: false }, .2, 2], ['رشّ 3/ث', s => G.shootScn({ seed: s, burst: 3, kick: 6, rec: 8 }), { touch: false }, .6, 4]];
  const over = {}, all = {};
  for (const [nm, f, o, cm, cw] of SAFE) { let m = 0, wst = 0; for (let s = 1; s <= 6; s++) { const { touch, ...so } = o, r = run(G.sim(f(s), 60, { seed: s, os: 'ios', ...so }), touch !== false); m += r.n / 3 / 6; wst = Math.max(wst, win20(r.ev)); }
    all[nm] = `${m.toFixed(1)}/${wst}`; if (+m.toFixed(1) > cm || wst > cw) over[nm] = all[nm]; }
  ok('مراجعة 22: جدول أمان المراجع (ساكت، لفّ مكان، ميل، مكتب، كرسي، تصويب وضرب) مايزيدش عن c4c35a1', !Object.keys(over).length, Object.keys(over).length ? over : all);
  // لفّ في المكان من غير نطّة مشي = 0. وبنطّة خطوات حقيقية (اللي بيلف بيخطّي) مسموح ≤ نص الدورات (توجيه المدير)
  const sp = {}; let spBad = false; for (const [w, bob] of [[90, 0], [150, 0], [90, 1.2], [150, 1.2]]) { let most = 0; for (let s = 1; s <= 6; s++) most = Math.max(most, run(G.sim(G.spinScn(w, bob), 20, { seed: s, os: 'ios' })).n); sp[`${w}/${bob}`] = most; if (bob ? most > 15 : most > 0) spBad = true; }
  ok('مراجعة 22: لفّ في المكان من غير نطّة = 0، وبنطّة خطوات ≤ نص الدورات (20ث)', !spBad, sp);
  // reset() لازم يصفّر سجل اللفّ (yh بتاع whirl): لفّة 12ث قبل reset والساعة رجعت لورا = السجل القديم بيمنع aimTw، فالماشي بيلف ويصوّب كان بيتعدّ 0 (R16b بذرة 7: 11 → 0)
  const rs = []; for (let s = 1; s <= 8; s++) { const sc = mk(SC[1][1], s, SC[1][2]), sg = G.sim(sc, sc.total + .2, { seed: s, os: 'ios' }), w = new Walk(); for (const [t, x, y, z, r] of G.sim(G.spinScn(150), 12, { seed: s, os: 'ios' }).samples) w.push(t, x, y, z, r); w.reset(); let n = 0; for (const [t, x, y, z, r] of sg.samples) n += w.push(t, x, y, z, r); rs.push([run(sg).n, n]); }
  ok('مراجعة 22ب: بعد reset() (بعد لفّة 12ث) العدّ زي عدّاد جديد بالظبط (R16b، 8 بذور)', rs.every(([a, b]) => a === b), rs.map(x => x.join('/')).join(' ')); }

// ---------- (ط) سقف السعة من تسجيلات بشر حقيقية (Oxford Step Counter، CC BY 4.0؛ الداتا نفسها برّه git) ----------
// ماشي بحماس والموبايل في الإيد: نطّة 9..11 م/ث² (Oxford Samsung_Dario_Hard_InHand_1: وسيط 8.6). سقف السعة 9 كان بيرفضه كـ«big» (ب: 277 → 192، 0.9.2: 271).
// بصمة مصنّعة بتعيد الفشل (مولّد المراجع: 20 خطوة 1.9/ث، Av 5..6، بجايرو ومن غيره، 4 بذور)
{ const G = await import('./walk-gen.mjs'), L = [];
  for (const Av of [5, 6]) for (const gyro of [true, false]) for (let s = 1; s <= 4; s++) { const sc = G.walkScn({ seed: s, n: 20, f: 1.9, Av, wrist: 3, jit: .08 }), sg = G.sim(sc, sc.total + .2, { seed: s, os: 'ios', gyro }), w = new Walk(); let n = 0; for (const [t, x, y, z, r] of sg.samples) n += w.push(t, x, y, z, r); L.push(n); }
  ok('حقيقي (ط): ماشي بحماس والموبايل في الإيد (نطّة 9..11 م/ث²، 20 خطوة): 18..22 في كل مرة', L.every(n => n >= 18 && n <= 22), L.join(',')); }

// ---------- tools/steps-replay.mjs بيقرا كل أشكال الملف ----------
{ const { load } = await import('../tools/steps-replay.mjs'), { writeFileSync, mkdtempSync } = await import('node:fs'), { gzipSync } = await import('node:zlib'), { tmpdir } = await import('node:os'), { join } = await import('node:path');
  const d = mkdtempSync(join(tmpdir(), 'walk-')), j = { app: 'darb-steps', recs: [] }, s = JSON.stringify(j), f = (n, b) => (writeFileSync(join(d, n), b), join(d, n));
  const got = [f('a.json', s), f('a.json.gz', gzipSync(s)), f('a.txt', s), f('b.txt', 'هاي\nDARBSTEPS1:' + s), f('c.txt', 'DARBSTEPS1Z:' + gzipSync(s).toString('base64').replace(/(.{60})/g, '$1\n'))].map(p => load(p).app);
  ok('steps-replay: .json و.gz و.txt والنص المنسوخ (عادي ومضغوط ومتقسّم سطور)', got.every(x => x === 'darb-steps'), got);
  // «الملف المختصر» بتاع معمل 3 (DARBSTEPS1Z، dec=2، كاشف ب) ملصوق في شات بكلام قبله وبعده: بيتقري، وبيتعدّ بالأربع نسخ (0.9.2 / أ c4c35a1 / ب f7788a0 / الفرع) جنب بعض، وسطر التشخيص فيه لفّ الرسغ بالمحور والرفض والاحتياطي
  const { versions, table } = await import('../tools/steps-replay.mjs'), G = await import('./walk-gen.mjs');
  const sc = G.walkScn({ seed: 7, n: 10, f: .9, Av: .6, wrist: 6, aim: { yaw: 44, pitch: 8, roll: 4, f: .4 }, jit: .12 }), S = G.sim(sc, sc.total + .2, { seed: 7, os: 'ios' }).samples.filter((_, i) => i % 2 === 0), t0 = S[0][0];
  const rec = { id: 'walk', truth: 10, cur: 0, new: 0, secs: 13, t: S.map(q => Math.round(q[0] - t0)), a: S.flatMap(q => [q[1], q[2], q[3]].map(v => Math.round(v * 100))), g: S.flatMap(q => [q[4].alpha, q[4].beta, q[4].gamma].map(v => Math.round(v * 10))), touch: [] };
  const sj = { v: 1, app: 'darb-steps', det: 'ب (f7788a0)', dec: 2, recs: [rec] }, txt = f('d.txt', 'ده الملف المختصر\nDARBSTEPS1Z:' + gzipSync(JSON.stringify(sj)).toString('base64').replace(/(.{76})/g, '$1\n') + '\n\nتمام كده؟');
  const V = await versions(), T = table(load(txt), V), c = T.rows[0].c;   // clone سطحي من غير c4c35a1/f7788a0: العمود «؟» والتست بيكمّل على الفرع
  ok('steps-replay: الملف المختصر بتاع معمل 3 ملصوق في شات، بالأربع نسخ جنب بعض وسطر التشخيص (R16b بذرة 7 مصنوعة: أ 0 → ب ≥ 7)', V.map(v => v.name).join('|') === '0.9.2|أ c4c35a1|ب f7788a0|الفرع' && c.every((x, i) => Number.isInteger(x) || V[i].err) && (V[1].err || c[1] === 0) && (V[2].err || c[2] >= 7) && c[3] >= 7 && /كاشف ب/.test(T.text) && /عمودي عليها \(رسغ\)/.test(T.text) && /احتياطي \d+ خطوة/.test(T.text) && /رفض: /.test(T.text), c); }
console.log(bad ? `${bad} فشل` : 'كله تمام'); process.exit(bad ? 1 : 0);
