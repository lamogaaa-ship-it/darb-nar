// منظّم الجودة (js/cine/gov.js) بفريمات مصنوعة، من غير متصفح: node tests/gov.mjs
// كل حالة: زمن الفريم على كل درجة (دالة في الوقت)، وبنتأكد من الدرجة اللي وصلها، وعدد التغييرات في أي دقيقة، ومن غير تأرجح.
const store = { v: null, get() { return this.v; }, set(v) { this.v = v; } };
globalThis.location = { search: '' }; globalThis.localStorage = { getItem: () => null, setItem() { }, removeItem() { } };
const { Gov, GOV } = await import('../js/cine/gov.js');
let bad = 0; const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
// cost(level, t) ← زمن الفريم بالمللي. vsync: لو مش 60 ثابتة بيتقرّب لمضاعفات 16.7 زي الموبايل
function run(cost, secs, o = {}) {
  const g = new Gov({ PX: 2, saved: { v: o.pin ?? null, get() { return this.v; }, set(v) { this.v = v; } }, apply: x => applied.push(x) }), applied = [];
  let t = 1000, last = t; const lv = []; o.before?.(g);
  while (t < secs * 1000 + 1000) {
    const w = cost(g.level, t - 1000) * (1 + (rnd() - .5) * .06); let ms = Math.max(w, o.cap || 0); if (o.vsync !== false) ms = Math.max(16.67, Math.ceil(ms / 16.67 - .08) * 16.67);
    t += ms; g.step(t, t - last, { work: o.work === false ? undefined : w, calm: o.calm ? o.calm(t - 1000) : undefined, on: o.on ? o.on(t - 1000) : true, cover: o.cover ? o.cover(t - 1000) : false, det: o.det ? o.det(g.level, t - 1000) : 20 }); last = t; o.during?.(g, t - 1000); lv.push([t - 1000, g.level]);
  }
  const moves = g.log.filter(e => e.why !== 'pin').map(e => e.t - 1000); let perMin = 0; for (const a of moves) perMin = Math.max(perMin, moves.filter(b => b >= a && b < a + 60000).length);
  return { g, applied, lv, moves: moves.length, perMin, log: g.log.map(e => `${(e.t / 1000 - 1).toFixed(1)}s ${e.from}→${e.to} ${e.why}`), at: s => lv.findLast(x => x[0] <= s * 1000)?.[1] };
}
// موبايل كويس: 60 ثابتة 10 دقايق
{ const r = run(() => 12, 600); check('60 ثابتة: مفيش ولا تغيير', r.moves === 0 && r.g.level === 2, r.log); }
// تقيل على 2، كويس على 1: بينزل بسرعة ويفضل
{ const r = run(l => [14, 15, 31][l], 120); const t = r.log[0] && parseFloat(r.log[0]); check('تقيل: نزل درجة في أقل من 5 ثواني وفضل (المعالج مافيهوش مساحة للطلعة)', r.g.level === 1 && t < 5 && r.moves === 1, r.log); }
// تقيل جدًا (×6): بيوصل لـ0
{ const r = run(l => [30, 40, 55][l], 60); check('تقيل جدًا: وصل لأقل درجة', r.g.level === 0 && r.perMin <= GOV.perMin, r.log); }
// الحمل بيروح (الخنق اتشال بعد 40 ثانية): بيطلع لحد فوق تاني
{ const r = run((l, t) => t < 40000 ? [30, 40, 55][l] : [9, 10, 12][l], 160); check('الحمل راح: رجع لـ2', r.g.level === 2 && r.at(40) === 0 && r.perMin <= GOV.perMin, r.log); }
// تأرجح: 2 تقيلة و1 خفيفة جدًا. الطلعة بتفشل كل مرة، والصبر بيتضاعف
{ const r = run(l => [12, 14, 30][l], 600, { work: false }); check('من غير تأرجح: 3 في الدقيقة بالكتير، و3 طلعات فاشلة وبعدها خلاص', r.perMin <= GOV.perMin && r.moves <= 7 && r.g.level === 1, { moves: r.moves, perMin: r.perMin, log: r.log }); }
// موبايل مقفول على 30 (توفير طاقة): التنزيل مابيفرقش، بيرجع ومابيحاولش تاني
{ const r = run(() => 9, 300, { cap: 33.4 }); check('مقفول على 30 والمعالج فاضي: نزلة ورجعة بس', r.g.level === 2 && r.moves === 2 && r.perMin <= GOV.perMin, r.log); }
// الحمل بيزيد وقت ما بيتأكد (المعالج مشغول فعلًا): التنزيل مايترجعش، ويكمّل لتحت
{ const r = run((l, t) => (t < 4500 ? [20, 22, 26] : [36, 40, 46])[l], 40); check('الحمل زاد وقت التأكد: مارجعش، ووصل لـ0', r.g.level === 0 && !r.g.log.some(e => e.why === 'no-help'), r.log); }
// زي اللي حصل على ×12 في throttle.mjs: الفريمات متلخبطة (16 و33)، وشغل الفريم نفسه قليل لأن الحمل برّه الفريم (العين)، والحمل بيزيد وقت التأكد
{ const r = run((l, t) => Math.sin(t / 37) > -.45 ? 10 : t < 4500 ? 40 : 75, 40, { work: false }); check('حمل برّه الفريم بيزيد وقت التأكد: مارجعش', !r.g.log.some(e => e.why === 'no-help'), r.log); }
// سخونة: المتوسط بيعلى ببطء من 15 لـ21 في 4 دقايق (عمره ما بيعدّي حد التقيل 22)
{ const r = run((l, t) => [10, 12, 15 + 6 * Math.min(1, t / 240000)][l], 300, { vsync: false }); check('سخونة (شاشة متغيرة): نزل بسبب heat قبل حد التقيل، ومابيطلعش على طول', r.g.log[0]?.why === 'heat' && r.g.level < 2 && r.moves <= 3, r.log); }
// سخونة على 60 ثابتة: الفريمات الفايتة بتزيد لحد ما يبقى تقيل. نفس المسار ومن غير تأرجح
{ const r = run((l, t) => [10, 12, 15 + 6 * Math.min(1, t / 240000)][l], 300); check('سخونة على vsync: نزل وفضل تحت', r.g.level < 2 && r.perMin <= GOV.perMin && r.moves <= 3, r.log); }
// التغيير بيستنى لحظة مغطية لحد ثانيتين، ولو جت بدري بيتنفّذ فيها
{ const r = run(l => [14, 15, 25][l], 20, { vsync: false, cover: t => t > 3800 && t < 3900 }); const r2 = run(l => [14, 15, 25][l], 20, { vsync: false }); const a = parseFloat(r.log[0]), b = parseFloat(r2.log[0]); check('اللحظة المغطية: التغيير فيها بدل ما يستنى', a >= 3.8 && a < 3.95 && b > a, [r.log[0], r2.log[0]]); }
// التثبيت من الإعدادات: بيتطبّق على طول، ومفيش تلقائي بعدها، وnull بيرجّع التلقائي
{ const r = run(l => [30, 40, 55][l], 30, { pin: 2 }); check('مثبّتة على 2: تحت حمل تقيل مابتتغيرش', r.g.level === 2 && r.moves === 0); }
{ const r = run(() => 12, 10, { before: g => g.pin(0) }); check('pin(0): اتطبّقت أول فريم', r.applied[0]?.q === 0 && r.applied[0].px === 1.2 && r.g.level === 0 && r.moves === 0, r.applied); }
{ const r = run(() => 8, 60, { pin: 0, during: (g, t) => { if (t > 5000 && g.pinned != null) g.pin(null); } }); check('pin(null): التلقائي رجع وطلع', r.g.level === 2, r.log); }
// pin(2) وبعدها pin(null) قبل أي فريم (اللاعب قلّب بسرعة): الدرجة بتبقى 2 والتلقائي يكمل منها
{ const r = run(() => 8, 3, { before: g => { g.level = 0; g.pin(2); g.pin(null); } }); check('pin(2) ثم pin(null) على طول: الدرجة 2', r.g.level === 2 && r.applied[0]?.q === 2, r.applied); }
// off (الاختبارات): ولا حاجة
{ const r = run(l => [30, 40, 55][l], 30, { before: g => { g.off = true; } }); check('off: مفيش تغيير', r.moves === 0 && !r.applied.length); }
// الكشف الأول: الطلعة لـ2 بتقلل الكشف 30% = رجوع، ومفيش طلعة تانية قريب
{ const r = run(() => 8, 200, { pin: null, before: g => { g.level = 1; }, det: l => l === 2 ? 13 : 19 }); const ups = r.g.log.filter(e => e.why === 'up').length; check('الطلعة قللت الكشف: رجعت، والصبر زاد', r.g.log.some(e => e.why === 'det') && ups <= 3 && r.perMin <= GOV.perMin, r.log); }
// برّه اللعب (القوايم): مابيقيسش، ورجوع للعب بيستنى settle
{ const r = run(l => [30, 40, 55][l], 30, { on: t => t > 20000 }); const t = parseFloat(r.log[0]); check('برّه اللعب: مفيش قياس، وبعد الدخول بيستنى', r.at(19.9) === 2 && t > 21.5, r.log); }
// فريم بعد نوم الصفحة (ثانيتين): مابيتحسبش تقيل
{ const r = run((l, t) => t > 5000 && t < 7000 ? 2000 : 12, 30, { vsync: false }); check('نوم الصفحة: مش تقيل', r.moves === 0, r.log); }
// s24: أول الماتش. «long tasks» = مهام برّه الفريم بتأخّره (زي اللي اتقاس في s12 وs18: حوالي 150 مللي/ث في أول 30ث على ×4، والفريم p95 فوق 45)
// jank(ms, ...offsets): في كل ثانية، الفريم اللي بيعدّي كل offset بياخد ms زيادة. once(at, ms): فريم واحد طويل مرة واحدة
const jank = (ms, ...at) => { let k = -1, i = 0; return t => { const s = Math.floor(t / 1000), o = t % 1000; if (s !== k) { k = s; i = 0; } if (i < at.length && o >= at[i]) { i++; return ms; } return 0; }; };
const once = (at, ms) => { let done = false; return t => !done && t >= at ? (done = true, ms) : 0; };
// (أ) فريم واحد طويل (رجوع من الخلفية أقل من ثانية، أو GC): مايتحسبش حمل. ولو اتكرر كتير يبقى حمل حقيقي
{ const a = once(10000, 700), b = once(70000, 950); const r = run((l, t) => 12 + a(t) + b(t), 120, { cover: t => t % 1500 < 150 }); check('فريم واحد 700 ومرة 950 مللي، واللاعب بيلف كتير (لحظات مغطية): مفيش تنزيل', r.moves === 0 && r.g.level === 2, r.log); }
{ const j = jank(300, 100, 600); const r = run((l, t) => (t > 5000 ? [14, 14, 14][l] + j(t) : 12), 30); check('فريمات 300 مللي مرتين في الثانية (حمل حقيقي): نزل', r.g.level < 2, r.log); }
// (ب) العين لسه بتركّب موديلاتها (eye.cue.calm = false): الهزّة دي مش من الرسم، فمفيش تنزيل ولا طلوع. بس لو تقيل جدًا (أقل من 33 فريم) بينزل برضه
{ const j = jank(50, 100, 400, 700); const r = run((l, t) => 12 + (t < 12000 ? j(t) : 0), 60, { calm: t => t >= 12000 }); check('العين مش هادية 12ث وفيها هزّة 150 مللي/ث: مفيش تنزيل', r.moves === 0 && r.g.level === 2, r.log); }
{ const r = run(l => [30, 40, 55][l], 20, { calm: () => false }); check('العين مش هادية بس الفريم تقيل جدًا (25 فريم): نزل', r.g.level < 2, r.log); }
{ const j = jank(50, 100, 400, 700); const r = run((l, t) => 12 + j(t), 90, { calm: () => false }); check('العين عمرها ما هديت: السماح ليه آخر (45ث) وبعده الهزّة بتتحسب', r.g.level < 2 && parseFloat(r.log[0]) > GOV.excuse / 1000, r.log); }
{ const r = run(() => 8, 120, { before: g => { g.level = 1; }, calm: t => t > 30000 }); const up = r.g.log.find(e => e.why === 'up'); check('العين مش هادية: مفيش طلوع لحد ما تهدى (وبعدها صبر الطلوع كامل)', up && up.t / 1000 - 1 > 30 + GOV.hold / 1000, r.log); }
// (ج) أول 30 ثانية بالشكل اللي اتقاس. «قبل» التسخين: الرسم بيقطّع 150 مللي/ث 30ث والعين بتهدى بعد 10ث = حمل بجد بعد ما العين هديت، فالمنظّم بينزل (مش أعمى).
// «بعد» التسخين: اللي فاضل هزّة العين لحد ما تهدى، وفريم GC واحد 700 مللي في ث 18 = مفيش تنزيل غلط
{ const j = jank(50, 100, 400, 700); const r = run((l, t) => 12 + (t < 30000 ? j(t) : 0), 60, { calm: t => t >= 10000 }); check('أول 30ث «قبل» التسخين (الرسم بيقطّع لحد 30ث): نزل بعد ما العين هديت', r.g.level < 2 && parseFloat(r.log[0]) >= 10, r.log); }
{ const j = jank(50, 100, 400, 700), g = once(18000, 700); const r = run((l, t) => 12 + (t < 10000 ? j(t) : 0) + g(t), 60, { calm: t => t >= 10000 }); check('أول 30ث «بعد» التسخين (هزّة العين لحد 10ث وفريم GC): مفيش تنزيل', r.moves === 0 && r.g.level === 2, r.log); }
console.log(bad ? `فشل ${bad}` : 'كله نجح'); process.exit(bad ? 1 : 0);
