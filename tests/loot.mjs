// اللوت من غير متصفح: عدّاد الخطوات على إشارات متولّدة بالكود، واتجاه الإنزال والفتح عند اللاعب، وحَكَم الإنزال جوه Room الحقيقي.  node tests/loot.mjs
// الإشارات محاكاة (مشي بطيء وعادي وسريع، وقوف، لفّ في المكان، هزّ، وجري). الرقم الحقيقي من موبايل حقيقي.
import { Steps, STEP } from '../js/loot/steps.js';
let bad = 0; const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };

// ---------- الإشارات ----------
import { signal } from './sig.mjs';
const count = (sig, o) => { const s = new Steps(o); let n = 0, states = new Set(); for (const [t, ax, ay, az, rot] of sig.samples) { n += s.push(t, ax, ay, az, rot); states.add(s.state); } return { n, states, s }; };
const still = s => ({ kind: 'still', s });

// ---------- عدّاد الخطوات ----------
const CASES = [
  ['مشي بطيء', { kind: 'walk', f: 1.3, A: 1.0 }],
  ['مشي عادي', { kind: 'walk', f: 1.8, A: 2.2 }],
  ['مشي سريع', { kind: 'walk', f: 2.2, A: 3.5 }],
];
const RATES = [50, 60, 100], SEEDS = 12, report = {};
for (const [name, w] of CASES) for (const n of [4, 8, 15, 20]) {
  let worst = 0, sum = 0, runs = 0, fails = 0;
  for (const hz of RATES) for (let seed = 1; seed <= SEEDS; seed++) { const sig = signal([still(1.5), { ...w, n }, still(2)], { seed: seed * 101 + n + hz, hz }), { n: got } = count(sig), e = Math.abs(got - sig.truth); worst = Math.max(worst, e); sum += e; runs++; if (e > Math.max(1, Math.floor(n / 10))) fails++; }
  (report[name] ||= []).push(`${n}: أسوأ ${worst} متوسط ${(sum / runs).toFixed(2)}`); check(`${name} ${n} خطوات (${runs} مرة، ${RATES.join('/')} هرتز): الخطأ خطوة في كل 10 بالكتير`, !fails, { worst, mean: +(sum / runs).toFixed(2), fails });
}
{ let worst = 0, runs = 0; for (const hz of RATES) for (let seed = 1; seed <= SEEDS; seed++) { const sig = signal([still(1), { kind: 'walk', f: 1.7, A: 2, n: 6 }, still(3), { kind: 'walk', f: 1.9, A: 2.4, n: 6 }, still(1)], { seed, hz }); worst = Math.max(worst, Math.abs(count(sig).n - 12)); runs++; } check('مشي ووقف ومشي (6 + 6)', worst <= 1, { worst, runs }); }
{ let worst = 0; for (let seed = 1; seed <= SEEDS; seed++) { const sig = signal([still(1), { kind: 'walk', f: 1.8, A: 2.2, n: 10 }, still(1)], { seed, gyro: false }); worst = Math.max(worst, Math.abs(count(sig).n - 10)); } check('مشي من غير جايرو', worst <= 1, worst); }
{ let worst = 0; for (let seed = 1; seed <= SEEDS; seed++) { const sig = signal([still(1), { kind: 'walk', f: 1.8, A: 2.2, n: 15, turn: 12 }, still(1)], { seed }); worst = Math.max(worst, Math.abs(count(sig).n - 15)); } check('مشي في قوس خفيف (12 درجة في الثانية) بيتعد', worst <= 1, worst); }
const zero = (name, parts, want = null) => { let most = 0, st = new Set(); for (const hz of RATES) for (let seed = 1; seed <= SEEDS; seed++) { const c = count(signal(parts, { seed: seed * 7 + hz, hz })); most = Math.max(most, c.n); for (const x of c.states) st.add(x); } (report.zero ||= []).push(`${name}: ${most}`); check(`${name}: مفيش خطوات`, most === 0 && (!want || st.has(want)), { most, states: [...st] }); };
zero('وقوف 30 ثانية', [still(30)]);
zero('لفّ في المكان 90 درجة/ث', [still(1), { kind: 'spin', w: 90, f: 1.6, A: 1.0, s: 10 }], 'spin');
zero('لفّ في المكان 45 درجة/ث بخطوات صغيرة', [still(1), { kind: 'spin', w: -45, f: 1.5, A: 1.5, s: 12 }], 'spin');
zero('هزّ لجنب 4 هرتز', [still(1), { kind: 'shake', f: 4, S: 15, s: 6 }], 'shake');
zero('هزّ لجنب 2 هرتز', [still(1), { kind: 'shake', f: 2, S: 12, s: 6 }], 'shake');
zero('هزّ لفوق وتحت 5 هرتز', [still(1), { kind: 'shake', f: 5, S: 12, s: 6, axis: 'up' }]);
zero('هزّ لفوق وتحت 2 هرتز قوي', [still(1), { kind: 'shake', f: 2, S: 14, s: 6, axis: 'up' }], 'run');
zero('جري', [still(1), { kind: 'run', f: 2.8, A: 8, n: 20 }], 'run');
{ const c = count(signal([still(1), { kind: 'walk', f: 1.8, A: 2.2, n: 8 }, { kind: 'run', f: 2.8, A: 8, n: 10 }, { kind: 'walk', f: 1.8, A: 2.2, n: 8 }, still(1)], { seed: 3 })); check('مشي ثم جري ثم مشي: الجري بس اللي مابيتعدش', Math.abs(c.n - 16) <= 2 && c.states.has('run'), c.n); }
console.log('    أرقام العدّاد (محاكاة):', JSON.stringify(report));


// ---------- اللاعب: الاتجاه والعدّاد والفتح (drop.js) ----------
import { Loot } from '../js/loot/drop.js';
import { DROPS, BOXES, GIFTS, POWERS, VESTS } from '../js/gear.js';
const feed = (L, sig) => { for (const [t, ax, ay, az, rot] of sig.samples) L.motion(t, { x: ax, y: ay, z: az }, rot); };
const client = (deg = 95, ok = true) => { let clk = 0; const sent = [], ev = [], hd = { ok, deg }; const L = new Loot({ send: m => sent.push(m), me: () => 'b', heading: () => hd, clock: () => clk }); for (const n of ['drop', 'step', 'here', 'run', 'open', 'taken']) L.on(n, e => ev.push([n, e])); return { L, sent, ev, hd, tick: ms => clk += ms, of: n => ev.filter(e => e[0] === n).map(e => e[1]) }; };
const walkSig = (n, seed = 5) => signal([still(1), { kind: 'walk', f: 1.8, A: 2.2, n }, still(1)], { seed });
{ const c = client(); c.L.hear({ t: 'start' }); c.L.hear({ t: 'drop', id: 'l1', hd: 90, steps: 4, tier: 'rare' }); c.L.hold(true); check('قبل ما يوصل: مفيش فتح', !c.sent.length);
  feed(c.L, walkSig(7)); const v = c.L.view(); check('ماشي في الاتجاه (5 درجات): 4 خطوات ووصل، والزيادة مابتتعدش', v.walked === 4 && v.left === 0 && v.state === 'here' && c.of('here').length === 1 && c.of('drop')[0].first === true, v);
  c.L.hold(true); c.L.hold(true); check('العلامة على الصندوق: open مرة واحدة بخطواته', c.sent.length === 1 && JSON.stringify(c.sent[0]) === JSON.stringify({ t: 'open', id: 'l1', steps: 4, on: true }), c.sent);
  c.L.hear({ t: 'open', id: 'l1', by: 'b', on: true, ms: 2000 }); c.tick(1000); check('الحَكَم بدأ الفتح: الشريط في النص', c.L.view().state === 'open' && c.L.view().open === .5, c.L.view());
  c.L.hear({ t: 'hp', id: 'b', hp: 80, sh: 0, from: 'c', dmg: 20 }); check('اتضرب وهو بيفتح: الفتح اتقطع عنده على طول', c.L.view().state === 'here' && c.of('open').at(-1).why === 'hit');
  c.L.hold(true); check('ثانية قبل المحاولة الجاية', c.sent.length === 1); c.tick(1100); c.L.hold(false); c.L.hold(true); c.L.hear({ t: 'open', id: 'l1', by: 'b', on: true, ms: 2000 });
  c.L.hear({ t: 'taken', id: 'l1', by: 'b', what: 'double' }); const k = c.of('taken')[0]; check('اتاخد: ليّا، ومدة القوة من gear.js', k.mine && k.what === 'double' && k.ms === POWERS.double.ms && c.L.view().state === 'taken' && c.L.view().open === 1, k);
  c.L.hear({ t: 'taken', id: 'l1', by: 'b', what: 'double' }); check('اتاخد وصلت مرتين لنفس الصندوق: الهدية مرة واحدة', c.of('taken').length === 1, c.of('taken').length);
  c.L.hear({ t: 'drop', id: 'l2', hd: 10, steps: 3, tier: 'common' }); check('التاني مش first، وstart بيرجّعها', c.of('drop')[1].first === false && (c.L.hear({ t: 'start' }), c.L.hear({ t: 'drop', id: 'l3', hd: 0, steps: 2, tier: 'common' }), c.of('drop')[2].first === true)); }
{ const c = client(200); c.L.hear({ t: 'drop', id: 'l1', hd: 90, steps: 4, tier: 'common' }); feed(c.L, walkSig(8)); const s = c.of('step'); check('البوصلة غلطانة (110 درجة): الخطوات بتتعد برضه من غير شرط اتجاه', c.L.view().walked === 4 && c.L.view().state === 'here' && s.length > 0 && s.every(e => e.ok), c.L.view()); }
{ const c = client(0, false); c.L.hear({ t: 'drop', id: 'l1', hd: 90, steps: 4, tier: 'common' }); feed(c.L, walkSig(5)); check('من غير بوصلة: بيتعد في أي اتجاه، وdir فاضي', c.L.view().state === 'here' && c.L.view().dir === null && !c.L.facing()); }
{ const c = client(); c.L.hear({ t: 'drop', id: 'l1', hd: 90, steps: 8, tier: 'common' }); feed(c.L, signal([still(1), { kind: 'run', f: 2.8, A: 8, n: 12 }, still(2)], { seed: 4 })); const r = c.of('run'); check('بيجري: العدّاد واقف، run اتقال وبعدين اتشال', c.L.view().walked === 0 && r[0]?.on === true && r.at(-1)?.on === false, r); }
{ const c = client(); c.L.hear({ t: 'drop', id: 'l1', hd: 90, steps: 2, tier: 'common' }); feed(c.L, walkSig(4)); c.L.hold(true); c.L.hear({ t: 'open', id: 'l1', by: 'b', on: true, ms: 2000 }); c.L.hear({ t: 'drop', id: 'l1', hd: 90, steps: 2, tier: 'common' }); check('رجع بعد قطع النت: نفس الصندوق بخطواته، والفتح اتقطع', c.L.view().state === 'here' && c.L.view().walked === 2); }

// ---------- عدّاد الخطوات 2 (walk.js) والصندوق اللي مابيبعدش (w18/loot) ----------
import { Walk, CREEP } from '../js/loot/walk.js';
const feedC = (C, sig, o) => { const s = new C(o); let n = 0, ti = 0; for (const [t, x, y, z, r] of sig.samples) { while (ti < sig.touches.length && sig.touches[ti] <= t) { const tt = sig.touches[ti++]; s.touch?.(tt); } n += s.push(t, x, y, z, r); } return { n, s }; };
{ const rep2 = {}; for (const [name, w] of CASES) for (const n of [2, 4, 8, 15, 20]) {
    let worst = 0, runs = 0, fails = 0; for (const hz of [50, 60, 100, 200]) for (let seed = 1; seed <= SEEDS; seed++) { const sig = signal([still(1.5), { ...w, n }, still(2)], { seed: seed * 103 + n + hz, hz }), e = Math.abs(feedC(Walk, sig).n - sig.truth); worst = Math.max(worst, e); runs++; if (e > Math.max(1, Math.floor(n / 10))) fails++; }
    (rep2[name] ||= []).push(`${n}: أسوأ ${worst}`); check(`العدّاد 2 · ${name} ${n} خطوات (${runs} مرة، 50 لـ200 هرتز): الخطأ خطوة في كل 10 بالكتير`, !fails, { worst, fails }); }
  console.log('    أرقام العدّاد 2 (محاكاة):', JSON.stringify(rep2)); }
const slow = (name, parts, n, tol = 1) => { let worst = 0, mean = 0, runs = 0; for (const hz of [50, 100, 200]) for (const gyro of [true, false]) for (let seed = 1; seed <= 6; seed++) { const sig = signal(parts, { seed: seed * 17 + hz, hz, gyro }), e = Math.abs(feedC(Walk, sig).n - n); worst = Math.max(worst, e); mean += e; runs++; } check(`العدّاد 2 · ${name}: الخطأ ${tol} بالكتير (من غير جايرو كمان)`, worst <= tol, { worst, mean: +(mean / runs).toFixed(2), runs }); };
slow('مشي بطيء جوه البيت (0.8 خطوة في الثانية)', [still(1), { kind: 'walk', f: .8, A: .9, n: 10 }, still(1)], 10);
slow('إيقاع متلخبط (تشتّت 40%)', [still(1), { kind: 'walk', f: 1.4, A: 1.6, n: 12, jit: .4 }, still(1)], 12, 2);
slow('مشي بلفّة ناصية 80 درجة في الثانية', [still(1), { kind: 'walk', f: 1.3, A: 1.4, n: 5 }, { kind: 'walk', f: 1.3, A: 1.4, n: 5, turn: 80 }, still(1)], 10);
{ const sig = signal([still(1), { kind: 'walk', f: 1.5, A: 1.5, n: 1 }, still(2)], { seed: 3 }), one = feedC(Walk, sig); check('خطوة واحدة: مش مؤكدة لوحدها، بس اتحسبت نطّة محتملة', one.n === 0 && one.s.cand === 1, [one.n, one.s.cand]);
  const two = feedC(Walk, signal([still(1), { kind: 'walk', f: 1.5, A: 1.5, n: 2 }, still(2)], { seed: 3 })); check('خطوتين: الاتنين اتعدّوا (البداية من التانية مش الرابعة)', two.n === 2, two.n); }
const zero2 = (name, parts, want = null, ok = 0) => { let most = 0, st = new Set(); for (const hz of [50, 100, 200]) for (const gyro of [true, false]) for (let seed = 1; seed <= 6; seed++) { const c = feedC(Walk, signal(parts, { seed: seed * 7 + hz, hz, gyro })); most = Math.max(most, c.n); st.add(c.s.state); } check(`العدّاد 2 · ${name}: مفيش خطوات`, most <= ok && (!want || st.has(want) || !gyroless(want)), { most }); };
const gyroless = () => false;
zero2('وقوف 30 ثانية', [still(30)]);
zero2('هزّ لجنب 4 هرتز', [still(1), { kind: 'shake', f: 4, S: 15, s: 6 }]);
zero2('هزّ لفوق وتحت 5 هرتز', [still(1), { kind: 'shake', f: 5, S: 12, s: 6, axis: 'up' }]);
zero2('جري', [still(1), { kind: 'run', f: 2.8, A: 8, n: 20 }]);
zero2('إيد بتتحرك 3 م/ث²', [still(1), { kind: 'fidget', A: 3, s: 30 }]);
zero2('تصويب بالميل 25 درجة', [still(1), { kind: 'tilt', f: 1, th: 25, s: 20 }]);
{ let most = 0; for (const hz of [50, 100, 200]) for (let seed = 1; seed <= 6; seed++) most = Math.max(most, feedC(Walk, signal([still(1), { kind: 'spin', w: 90, f: 1.6, A: 1.0, s: 10 }], { seed, hz })).n); check('العدّاد 2 · لفّ في المكان 90 درجة/ث (بالجايرو): مفيش خطوات', most === 0, most); }
{ let most = 0, old = 0; for (const [f, S] of [[2, 3], [3, 8], [2, 8]]) for (const hz of [50, 100, 200]) for (let seed = 1; seed <= 6; seed++) { const sig = signal([still(1), { kind: 'tap', f, S, s: 20 }], { seed, hz }); most = Math.max(most, feedC(Walk, sig).n); old = Math.max(old, feedC(Steps, sig).n); } check('العدّاد 2 · لمس الشاشة (2 لـ3 في الثانية): لمسة مش خطوة', most === 0, { walk: most, steps_القديم: old }); }
{ const m = (n, jit = .05) => feedC(Walk, signal([still(1), { kind: 'walk', f: 1.8, A: 2.2, n: 12, jit }, { kind: 'tap', f: 2, S: 3, s: 3 }, { kind: 'walk', f: 1.8, A: 2.2, n: 12, jit }, still(1)], { seed: 5 })).n; check('مشي ولمس في النص: بيعدّ المشي بس (24 ±2)', Math.abs(m() - 24) <= 2, m()); }
// السرعة نسبي لـSteps في نفس التشغيلة (الماك المحمّل بيقلب الرقم المطلق: مراجعة 16)، الوسيط من 3. الرقم بالميكروثانية مطبوع للمعلومة بس
{ const sig = signal([still(1), { kind: 'walk', f: 1.8, A: 2.2, n: 400 }], { seed: 9, hz: 200 }), T = C => { const s = new C(); const T0 = process.hrtime.bigint(); for (const [t, x, y, z, r] of sig.samples) s.push(t, x, y, z, r); return Number(process.hrtime.bigint() - T0) / 1000 / sig.samples.length; };
  T(Walk); T(Steps); const R = [0, 1, 2].map(() => { const a = T(Walk), b = T(Steps); return [a / b, a]; }).sort((x, y) => x[0] - y[0])[1]; check('سرعة العدّاد 2: أبطأ من Steps بـ8 مرات بالكتير (نسبي)', R[0] <= 8, { ratio: +R[0].toFixed(1), us: +R[1].toFixed(2) }); }

// الصندوق في الرسم: near (الخطوات الفاضلة بالكسر) عمره ما بيزيد. دي نفس القاعدة اللي fx/loot.js بيمشي بيها (البُعد = max(NEAR, near × STEP) ومابيرجعش لورا)
const nearRun = (parts, { steps = 12, seed = 5, hz = 60, gyro = true, mark = undefined, touches = true } = {}) => {
  const c = client(95, true); if (mark !== undefined) c.L.mark = () => mark; c.L.hear({ t: 'drop', id: 'l1', hd: 90, steps, tier: 'common' }); const sig = signal(parts, { seed, hz, gyro }); let ti = 0, was = steps, grow = 0, first = null, n = 0;
  for (const [t, ax, ay, az, rot] of sig.samples) { while (touches && ti < sig.touches.length && sig.touches[ti] <= t) c.L.steps.touch(sig.touches[ti++]); c.L.motion(t, { x: ax, y: ay, z: az }, rot); const v = c.L.view(), near = v.state === 'walk' ? v.near : 0; grow = Math.max(grow, near - was); was = near; n++; if (first === null && near < steps) first = t; }
  return { grow, near: was, c, first, walked: c.L.view().walked, steps: c.L.steps };
};
{ const set = {
    'مشي عادي 12 خطوة': [still(1), { kind: 'walk', f: 1.8, A: 2.2, n: 12 }, still(1)], 'مشي ضعيف جدًا (مابيتعدش)': [still(1), { kind: 'walk', f: 1.5, A: .22, n: 12 }, still(2)], 'إيقاع متلخبط': [still(1), { kind: 'walk', f: 1.2, A: 1.4, n: 12, jit: .5 }, still(1)],
    'هزّ': [still(1), { kind: 'shake', f: 4, S: 15, s: 6 }], 'جري': [still(1), { kind: 'run', f: 2.8, A: 8, n: 20 }], 'لفّ في المكان': [still(1), { kind: 'spin', w: 90, f: 1.6, A: 1, s: 10 }], 'لمس': [still(1), { kind: 'tap', f: 3, S: 8, s: 10 }], 'إيد بتتحرك': [still(1), { kind: 'fidget', A: 2, s: 20 }], 'وقوف': [still(30)],
    'مشي ثم جري ثم وقوف ثم مشي': [still(1), { kind: 'walk', f: 1.8, A: 2.2, n: 4 }, { kind: 'run', f: 2.8, A: 8, n: 8 }, still(3), { kind: 'walk', f: 1.8, A: 2.2, n: 4 }] };
  let worst = 0, bad2 = []; for (const [name, parts] of Object.entries(set)) for (const hz of [50, 100, 200]) for (const gyro of [true, false]) for (const mark of [undefined, true, false]) { const r = nearRun(parts, { hz, gyro, mark, seed: hz + 3 }); worst = Math.max(worst, r.grow); if (r.grow > 1e-9) bad2.push(name); }
  check('«أقصى زيادة في البُعد المترسوم وانت ماشي» = 0 (9 حالات × 3 معدّلات × جايرو وبدونه × العلامة عليه/مش عليه/مش معروفة)', worst === 0, { worst, bad: [...new Set(bad2)] });
  const r = nearRun(set['مشي ضعيف جدًا (مابيتعدش)'], { mark: true }); check('مشي مابيتعدش: الصندوق قرّب شوية (تقريب بالحركة/النطّات) وماوصلش ومافيش خطوة اتبعتت', r.walked === 0 && r.near < 12 && r.near >= 12 - CREEP.cap - 1e-9, { near: +r.near.toFixed(2), walked: r.walked });
  // التقريب بالحركة لوحده (من غير نطّات محتملة): Walk متبدّل بحركة ثابتة، عشان الاختبار مايتوقفش على إشارة بعينها
  const creep = (mark, secs = 6, mv = true) => { const c = client(95, true); if (mark !== undefined) c.L.mark = () => mark; c.L.hear({ t: 'drop', id: 'l1', hd: 90, steps: 12, tier: 'common' }); const w = c.L.steps; let was = 12, grow = 0; for (let t = 0; t < secs * 1000; t += 16) { w.push = () => 0; w.moving = w.go = mv; w.cand = 0; c.L.motion(t, { x: 0, y: 0, z: 9.8 }, null); const n = c.L.view().near; grow = Math.max(grow, n - was); was = n; } return { near: was, grow, walked: c.L.view().walked }; };
  const on = creep(true), off = creep(false), unk = creep(undefined), idle = creep(true, 6, false); check('تقريب بالحركة والعلامة عليه (أو مش معروفة): بالراحة لحد 0.8 خطوة وبيقف، ومابيزيدش', Math.abs(on.near - (12 - CREEP.cap)) < 1e-9 && Math.abs(unk.near - (12 - CREEP.cap)) < 1e-9 && on.grow === 0 && on.walked === 0, { on: on.near, unk: unk.near });
  check('العلامة مش عليه، أو الموبايل ساكت: مابيقرّبش خالص', off.near === 12 && idle.near === 12, { off: off.near, idle: idle.near });
  const st = creep(true, .5); check('بالراحة: نص ثانية حركة = أقل من نص خطوة', 12 - st.near > 0 && 12 - st.near < .3, 12 - st.near);
  const q = nearRun([still(30)], { mark: true }); check('واقف ساكت 30 ثانية والعلامة عليه: مابيقرّبش (ضجيج الحساس في المحاكاة أعلى من الحقيقي)', q.near === 12, q.near);
  const ever = (parts, hz, seed) => { const w = new Walk(); let e = false; for (const [t, x, y, z, r] of signal(parts, { seed, hz }).samples) { w.push(t, x, y, z, r); e ||= w.stuck; } return e; };
  { let normal = 0, weak = 0, runs = 0; for (const hz of [50, 100, 200]) for (let seed = 1; seed <= 6; seed++) { runs++; if (ever([still(1), { kind: 'walk', f: 1.8, A: 2.2, n: 14 }, still(1)], hz, seed)) normal++; if (ever([still(1), { kind: 'walk', f: 1.5, A: .22, n: 14 }], hz, seed)) weak++; } check('«كبّر خطوتك»: عمرها ما بتظهر وإنت بتمشي عادي، وبتظهر مع حركة نطّ ضعيفة جدًا من غير خطوات', normal === 0 && weak > 0, { normal, weak, runs }); }
  const j = nearRun(set['إيقاع متلخبط'], { mark: undefined }); check('إيقاع متلخبط 12 خطوة: بيقرّب ووصل (نفس عدد الخطوات ±2)', j.near <= 2 && Math.abs(j.walked - 12) <= 2, { near: +j.near.toFixed(2), walked: j.walked });
  const e = nearRun([still(1), { kind: 'walk', f: 1.8, A: 2.2, n: 6 }, still(1)], { steps: 10 }); check('أول حركة: بيقرّب قبل ما العدّ يتأكد (من أول نطّة)، والعدّ بيبدأ بعد أول ثانية ونص', e.first !== null && e.first < 1000 + 1500 && e.near < 10 - 4, { firstMs: Math.round(e.first), near: +e.near.toFixed(2) }); }
{ const c = client(); c.L.hear({ t: 'drop', id: 'l1', hd: 0, steps: 3, tier: 'common' }); c.L.mark = () => false; check('العلامة على الصندوق من الشاشة: mark=false بتغلب البوصلة حتى لو بتبص ناحيته', !c.L.facing()); c.L.mark = () => true; c.hd.deg = 180; check('mark=true بتغلب البوصلة (180 درجة بعيد): العلامة عليه', c.L.facing()); c.L.mark = () => null; c.hd.deg = 10; check('mark=null (مفيش رسم): بيرجع للبوصلة', c.L.facing()); c.L.mark = null; c.hd.ok = false; check('ولا mark ولا بوصلة: لأ', !c.L.facing()); }
{ const c = client(0, false); c.L.hear({ t: 'drop', id: 'l1', hd: 0, steps: 5, tier: 'common' }); let a = 0; const w = signal([still(1), { kind: 'walk', f: 1.8, A: 2.2, n: 5 }, still(1)], { seed: 2 }); for (const [t, x, y, z, r] of w.samples) { c.L.motion(t, { x, y, z }, r); const v = c.L.view(); if (v.dir !== null) a++; } check('من غير بوصلة وبعدّاد 2: وصل، dir فاضي طول الوقت', c.L.view().state === 'here' && a === 0); }

// ---------- الحَكَم: Room الحقيقي ----------
import { Room, lootKit } from '../js/net.js';
import { DEF_KIT } from '../js/rules/kit.js';
import { absorb } from '../js/rules/referee.js';
import { damage, byId } from '../js/weapons.js';
import * as K from '../js/rules/loot.js';
await lootKit();   // net.js بيحمّل حَكَم اللوت وقت الحاجة (rules.loot). الماتشات هنا متزامنة، فبنحمّله الأول
import { sane } from '../js/rules/limits.js';
let T = 1e6; Date.now = () => T; const realRandom = Math.random; let calls = 0; Math.random = () => { calls++; return realRandom(); };
function match(mode, names, loot = true, area) { const ev = [], r = new Room(m => ev.push(structuredClone(m))); r.isHost = true; r.id = 'host'; const tick0 = r.tick.bind(r); r.tick = () => { for (const k in r.conns) r.seen[k] = T; tick0(); }; for (const n of names) r.add(n, n, null, { rare: 1 }); r.handle('host', { t: 'mode', mode }); if (loot) r.handle('host', { t: 'rules', loot: true, ...area && { area } }); const wire = {}; for (const id of names) if (id !== 'host') { wire[id] = []; r.plug(id, { pid: id, open: true, send(m) { wire[id].push(...(m.t === 'pulse' ? m.m : [m])); }, close() { } }); } T += 1100; r.handle('host', { t: 'start' }); T = r.t0 + 100; r.tick(); return { r, ev, P: r.players, wire, got: (id, t) => { r.box[id].flush(T); for (const k in r.conns) r.seen[k] = T; return wire[id].filter(m => m.t === t); }, last: t => ev.filter(e => e.t === t).at(-1) }; }
const toDrop = x => { T = x.r.lootAt + 1; x.r.tick(); return x.r.lootD; };
{ calls = 0; const x = match('ffa', ['host', 'b', 'c'], false); for (let i = 0; i < 800; i++) { T += 250; x.r.tick(); } x.r.handle('b', { t: 'open', id: 'l1', steps: 4, on: true }); check('من غير لوت: مفيش drop ولا open ولا area، ولا Math.random زيادة', !x.ev.some(m => ['drop', 'open', 'taken'].includes(m.t) || 'area' in m) && calls === 0 && !x.got('b', 'drop').length, calls); }
{ const x = match('ffa', ['host', 'b', 'c'], true, 'flat'); const st = x.ev.find(m => m.t === 'start'); check('اللوت متفتح: start فيها area، وأول صندوق بعد 40 لـ55 ثانية', st.rules.loot === true && st.area === 'flat' && x.r.lootAt - x.r.t0 >= DROPS.first[0] && x.r.lootAt - x.r.t0 <= DROPS.first[1], st.area);
  const d = toDrop(x), gb = x.got('b', 'drop'), dh = x.last('drop'); check('drop وصل للكل بنفس الشكل، والخطوات من مقاس الشقة 4..8', gb.length === 1 && gb[0].id === d.id && dh.id === d.id && gb[0].steps >= 4 && gb[0].steps <= 8 && Object.keys(gb[0]).sort().join() === 'hd,id,steps,t,tier' && !('what' in gb[0]), gb[0]);
  const need = gb[0].steps; x.r.handle('b', { t: 'open', id: d.id, steps: need, on: true }); check('فتح على طول بعد النزول: مرفوض (أسرع من 3 خطوات في الثانية)', !x.P.b.open && x.got('b', 'open').at(-1)?.why === 'fast');
  T += 400; x.r.handle('c', { t: 'open', id: d.id, steps: need - 1, on: true }); check('خطوات أقل من المطلوب: far', !x.P.c.open && x.got('c', 'open').at(-1)?.why === 'far');
  T += need / DROPS.rate * 1000; x.r.handle('c', { t: 'open', id: d.id, steps: 60, on: true }); check('خطوات أكتر من اللي يتمشي في الوقت ده: fast', !x.P.c.open && x.got('c', 'open').at(-1)?.why === 'fast');
  x.r.handle('c', { t: 'open', id: 'zz', steps: need, on: true }); check('صندوق مش موجود: gone', x.got('c', 'open').at(-1)?.why === 'gone');
  d.what = 'plate'; x.P.b.sh = 10; x.r.handle('b', { t: 'open', id: d.id, steps: need, on: true }); check('بعد الوقت الكفاية: الفتح بدأ والكل عرف', x.P.b.open && x.last('open')?.on === true && x.last('open').by === 'b' && x.last('open').ms === DROPS.open);
  T += 1000; x.r.handle('c', { t: 'open', id: d.id, steps: need, on: true }); T += 1100; x.r.tick(); check('أول واحد كمّل ثانيتين خده، والتاني اتقطع عليه', d.by === 'b' && x.last('taken')?.by === 'b' && x.last('taken').what === 'plate' && !x.P.c.open && x.ev.some(m => m.t === 'open' && m.by === 'c' && m.why === 'taken'));
  check('صفيحة الدرع: +25، ورسالة hp', x.P.b.sh === 10 + GIFTS.plate && x.last('hp')?.id === 'b' && x.last('hp').heal === true);
  T += 600; x.r.handle('c', { t: 'open', id: d.id, steps: need, on: true }); check('بعد ما اتاخد: gone', !x.P.c.open && x.got('c', 'open').at(-1)?.why === 'gone'); }
{ const x = match('ffa', ['host', 'b'], true); const d = toDrop(x); check('الافتراضي أوضة: 2..4 خطوات', d.need[0] >= 2 && d.need[0] <= 4, d.need); T += 3000;
  x.r.handle('b', { t: 'open', id: d.id, steps: d.need[0], on: true }); T += 1000; x.r.tick(); x.r.handle('host', { t: 'hit', target: 'b', w: 'kaser', zone: 'body', n: 1, dist: 3 }); check('اتضرب وهو بيفتح: الفتح اتقطع', !x.P.b.open && x.last('open').why === 'hit' && !d.by);
  T += 1200; x.r.handle('b', { t: 'open', id: d.id, steps: d.need[0], on: true }); T += 500; x.r.handle('b', { t: 'shot', w: 'kaser', n: 1 }); check('ضرب وهو بيفتح: اتقطع', !x.P.b.open && x.last('open').why === 'shot');
  T += 500; x.P.b.hidden = T + 5000; x.r.handle('b', { t: 'open', id: d.id, steps: d.need[0], on: true }); check('الفتح بيكشفه من الدخان', x.P.b.hidden === 0 && x.P.b.open); x.r.handle('b', { t: 'open', id: d.id, steps: d.need[0], on: false }); check('ساب: stop', !x.P.b.open && x.last('open').why === 'stop');
  for (const bad of [{ id: '__proto__', steps: 3, on: true }, { id: d.id, steps: 'x', on: true }, { id: d.id, steps: 3, on: 1 }, { id: d.id }, { id: 'l1'.repeat(9), steps: 3, on: true }]) x.r.handle('b', { t: 'open', ...bad }); check('open باظة: مرفوضة من غير ما حاجة تحصل', !x.P.b.open);
  T += 1000; x.r.handle('b', { t: 'open', id: d.id, steps: d.need[0], on: true }); x.got('b', 'drop'); x.r.away(x.P.b, T); check('النت قطع وهو بيفتح: اتقطع', !x.P.b.open && x.last('open').why === 'away'); x.r.back(x.P.b, T); check('ولما رجع خد الصندوق تاني', x.got('b', 'drop').filter(m => m.id === d.id).length === 2); }
{ const x = match('ffa', ['host', 'b'], true); const d = toDrop(x); d.what = 'double'; T += 3000; x.r.handle('host', { t: 'open', id: d.id, steps: d.need[0], on: true }); T += 2100; x.r.tick();
  const B = damage(byId.kaser, 'body', 3), hit = () => x.r.handle('host', { t: 'hit', target: 'b', w: 'kaser', zone: 'body', n: 1, dist: 3 }); x.P.b.sh = 0; hit(); check('ضرر مضاعف: الضربة ×2', x.P.b.hp === 100 - 2 * B, [x.P.b.hp, B]);
  T += POWERS.double.ms; x.P.b.hp = 100; hit(); check('وبعد 15 ثانية رجع عادي', x.P.b.hp === 100 - B);
  d.by = null; d.what = 'scout'; x.P.host.open = null; T += 1000; x.r.lootD = d; x.r.handle('b', { t: 'open', id: d.id, steps: d.need[0], on: true }); T += 2100; x.r.tick(); x.P.host.sees = ['b']; x.P.host.sw = { hd: 30 }; T += 1100; x.r.tick(); check('الكشّاف: radar للي خده', x.got('b', 'radar').length > 0 && x.P.b.scout > T); }
{ const p = { sh: 70, med: 1, frag: 1, tac: 0 }; K.give(p, 'plate', 0); K.give(p, 'med', 0); K.give(p, 'nades', 0); K.give(p, 'mask', 0); check('اللي في الصندوق: الدرع لحد 75، إسعاف، قنبلة ومعدّة، والتمويه مالوش حالة عند الحَكَم', p.sh === VESTS.heavy.sh && p.med === 2 && p.frag === 2 && p.tac === 1 && !('mask' in p), p); }
{ let seq = 0; const r = () => (seq = (seq * 9301 + 49297) % 233280) / 233280, n = {}, w = {}; for (let i = 0; i < 6000; i++) { const t = K.tierOf(r), g = K.giftOf(t, r); n[t] = (n[t] || 0) + 1; w[g] = (w[g] || 0) + 1; } check('الندرة بالأوزان، وكل سلاح نادر بيطلع بنسبة قليلة (حوالي 2.5% من الصناديق)', Math.abs(n.common / 6000 - .6) < .03 && Math.abs(n.epic / 6000 - .1) < .02 && w.double && w.mask && ['sahm', 'zelzal'].every(id => w[id] / 6000 > .01 && w[id] / 6000 < .04), { n, sahm: w.sahm, zelzal: w.zelzal });
  const keep = {}; for (const id of ['sahm', 'zelzal']) { keep[id] = byId[id]; delete byId[id]; } seq = 0; const old = {}; for (let i = 0; i < 6000; i++) old[K.giftOf(K.tierOf(r), r)] = 1; Object.assign(byId, keep); check('صاحب غرفة قديم (أرقام النادر مش في weapons.js عنده): عمره ما بيطلّع نادر', !old.sahm && !old.zelzal && old.double, Object.keys(old)); }
// ---------- السلاح النادر من الصندوق (ARSENAL ت6) ----------
const takeBox = (x, id, what) => { const d = toDrop(x); d.what = what; T += 3000; x.r.handle(id, { t: 'open', id: d.id, steps: d.need[0], on: true }); T += 2100; x.r.tick(); return d; };
{ const x = match('ffa', ['host', 'b', 'c'], true); x.r.handle('b', { t: 'gun', w: 'sahm' }); check('نادر: قبل ما ياخده، رسالة gun بيه مرفوضة', x.P.b.gun === 'kaser');
  takeBox(x, 'b', 'sahm'); const k = x.got('c', 'taken').at(-1); check('نادر: اتاخد، والكل عرف إنه M4، والحَكَم شايله لـb', k?.what === 'sahm' && k.by === 'b' && x.P.b.rare === 'sahm', k);
  x.r.handle('b', { t: 'gun', w: 'sahm' }); check('نادر: بعد ما خده الحَكَم بيقبل التبديل ويقول للكل', x.P.b.gun === 'sahm' && x.got('c', 'gun').at(-1)?.w === 'sahm');
  const hit = (from, to, w, zone = 'body', dist = 3) => x.r.handle(from, { t: 'hit', target: to, w, zone, n: 1, dist });
  T += 1000; x.P.c.sh = 0; x.P.c.hp = 100; hit('b', 'c', 'sahm'); check('نادر: ضربة M4 بأرقامه هو (مش ACR)', x.P.c.hp === 100 - damage(byId.sahm, 'body', 3) && damage(byId.sahm, 'body', 3) !== damage(byId.kaser, 'body', 3), [x.P.c.hp, damage(byId.sahm, 'body', 3)]);
  T += 500; x.P.c.hp = 100; hit('b', 'c', 'kaser'); check('نادر: طلقة بالسلاح القديم وهو ماسك النادر مرفوضة', x.P.c.hp === 100);
  T += 500; x.P.c.hp = 100; hit('b', 'c', 'sahm', 'body', 30); check('نادر: سقوط ضرر M4 على 30 متر من أرقامه', x.P.c.hp === 100 - damage(byId.sahm, 'body', 30), x.P.c.hp);
  x.r.away(x.P.b, T); T += 2000; x.r.back(x.P.b, T); x.P.b.safe = 0; const sy = x.got('b', 'sync').at(-1), sc = (x.r.away(x.P.c, T), x.r.back(x.P.c, T), x.got('c', 'sync').at(-1)); x.P.c.safe = 0; check('نادر: رجع بعد قطع، والـsync بتاعته فيها السلاح النادر (وبتاعة غيره لأ)', sy?.rare === 'sahm' && sc && !('rare' in sc), [sy?.rare, sc && 'rare' in sc]);
  T += 500; x.P.b.hp = 5; x.P.b.sh = 0; hit('c', 'b', 'kaser'); check('نادر: وقع، فالنادر راح وسلاحه عند الحَكَم رجع الأساسي', !x.P.b.alive && x.P.b.rare === null && x.P.b.gun === x.P.b.kit.main, [x.P.b.rare, x.P.b.gun]);
  x.r.handle('b', { t: 'gun', w: 'sahm' }); check('نادر: بعد الوقعة رسالة gun بيه مرفوضة', x.P.b.gun === x.P.b.kit.main);
  T += 9000; x.r.tick(); check('نادر: رجع بالأساسي بتاعه', x.P.b.alive && x.P.b.gun === x.P.b.kit.main && !x.P.b.rare); }
{ const x = match('ffa', ['host', 'b', 'c'], true); takeBox(x, 'b', 'zelzal'); x.r.handle('b', { t: 'gun', w: 'zelzal' }); T += 1000; x.P.c.sh = 50; x.P.c.hp = 100; x.r.handle('b', { t: 'hit', target: 'c', w: 'zelzal', zone: 'body', n: 1, dist: 3 });
  const q = { hp: 100, sh: 50 }; absorb(q, damage(byId.zelzal, 'body', 3), byId.zelzal.shieldK); check('AK-74M: ضرر أعلى وبيكسر الدرع أسرع (shieldK من أرقامه)', x.P.c.hp === q.hp && x.P.c.sh === q.sh && byId.zelzal.dmg > byId.kaser.dmg && byId.zelzal.shieldK > 1, [x.P.c.hp, x.P.c.sh, q]);
  x.r.end(); T += 1100; x.r.handle('host', { t: 'start' }); T += 4100; x.r.tick(); check('ماتش جديد: النادر راح والسلاح من التجهيز', !x.P.b.rare && x.P.b.gun === x.P.b.kit.main); }
{ const x = match('ffa', ['host', 'b', 'c'], true); x.P.c.rareOk = false; takeBox(x, 'c', 'sahm'); const k = x.got('b', 'taken').at(-1); check('لاعب بنسخة قديمة (hello من غير rare): بياخد ضرر مضاعف بدل السلاح اللي مايعرفش يمسكه', k?.what === 'double' && !x.P.c.rare && x.P.c.double > T, k); }

{ const x = match('teams', ['host', 'b', 'c', 'd'], true, 'open'); x.P.host.kills = 3; const d = toDrop(x), late = x.P.b.team, lead = x.P.host.team; check('الفريق المتأخر أقرب بخطوتين', late !== lead && d.need[late] === d.need[lead] - DROPS.behind && x.got('b', 'drop')[0].steps === d.need[late], d.need); }
{ const x = match('ffa', ['host', 'b'], true); x.r.end(); T += 1100; x.r.handle('b', { t: 'rules', loot: false, area: 'open' }); x.r.handle('host', { t: 'rules', area: 'garden' }); check('الضيف مابيغيّرش، والمقاس الغلط مرفوض', x.r.rules.loot === true && x.r.area === 'room'); x.r.handle('host', { t: 'rules', area: 'open' }); x.r.handle('host', { t: 'rules', loot: false }); const lb = x.last('lobby'); check('صاحب الغرفة: «من غير لوت» في اللوبي، وarea بتختفي', x.r.rules.loot === false && !('area' in lb), lb.rules); }
{ const x = match('ffa', ['host', 'b'], true); const d = toDrop(x); T += 400; let n = 0; for (let i = 0; i < 20; i++) { x.r.handle('b', { t: 'open', id: d.id, steps: 1, on: true }); } n = x.got('b', 'open').length; check('open أكتر من حد LIMITS: الزيادة بتتتجاهل', n <= 5, n);
  const msgs = [x.last('drop'), x.got('b', 'open').at(-1), { t: 'taken', id: d.id, by: 'b', what: 'ammo' }]; check('رسايل اللوت صغيرة وأرقام: sane وأقل من 120 حرف', msgs.every(m => sane(m) && JSON.stringify(m).length < 120), msgs.map(m => JSON.stringify(m).length));
  const c = new Room(() => { }); c.isHost = false; c.list = [{ id: 'b', hp: 100 }]; for (const m of msgs) c.apply(m); check('عند الضيف: رسايل اللوت مابتلمسش قايمة اللاعيبة', c.list.length === 1 && c.list[0].hp === 100); }
{ const x = match('ffa', ['host', 'b'], true); const d = toDrop(x); T += 3000; x.r.handle('b', { t: 'open', id: d.id, steps: d.need[0], on: true }); T = x.r.lootAt + 1; x.r.tick(); const cut = x.got('b', 'open').find(m => m.id === d.id && m.on === false), nd = x.got('b', 'drop').at(-1); check('صندوق جديد نزل وهو بيفتح القديم: open off بسبب gone، وبعدها drop الجديد', !x.P.b.open && cut?.why === 'gone' && cut.by === 'b' && nd.id !== d.id && x.wire.b.indexOf(cut) < x.wire.b.indexOf(nd), cut); }
{ const x = match('ffa', ['host', 'b'], true); const d = toDrop(x); d.what = 'mask'; T += 3000; x.r.handle('b', { t: 'open', id: d.id, steps: d.need[0], on: true }); T += 2100; x.r.tick(); const k = x.got('b', 'taken').at(-1); check('التمويه: taken رايحة للكل (عند الحَكَم واللاعيبة)، والمدة من POWERS', x.last('taken')?.what === 'mask' && k?.what === 'mask' && k.by === 'b' && POWERS.mask.ms === 6000, k); }
Math.random = realRandom;
export { signal, count };
if (process.argv[1]?.endsWith('loot.mjs')) { console.log(bad ? `${bad} فشل` : 'كله تمام'); process.exit(bad ? 1 : 0); }
