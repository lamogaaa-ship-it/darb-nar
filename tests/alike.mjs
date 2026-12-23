// «اتنين لابسين زي بعض» (EYE_SPRINT 3-ج، مسار ج-عين): قاعدة «مش متأكد مين» ورا EYE2.alike، على js/eye/belief.js وjs/eye/who.js recall نفسهم.
//   node tests/alike.mjs            (من غير متصفح ولا صور: الأدلة أرقام)
// المطلوب: لاعب مايموتش بطلقة على حد تاني. اتنين بيفسّروا اللبس زي بعض من غير دليل تاني = معلّقة ثم «مش متأكد مين»، ولبس مختلف بوضوح يفضل يتحسب زي النهارده.
// المفتاح مقفول = نفس سلوك p8/int (السطور اللي عليها «مقفول»).
import { EYE2 } from '../js/eye/flags.js';
import { Belief, BEL, choose, colour } from '../js/eye/belief.js';
import { recall, coin, again, crowd, decide, guestsOf, altOf, twinsOf, same, sameOf, oldGate, WHO } from '../js/eye/who.js';
let bad = 0, n = 0; const ok = (name, c, v = '') => { n++; console.log(c ? 'OK  ' : 'FAIL', name, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
const F = 1000, at = (x = 0) => ({ x: 640 + x, y: 360, size: 80, dist: 3 }), S = v => v.status + (v.id ? ':' + v.id : '') + '/' + v.why;
const room = ids => ({ place: 'private', R: Object.fromEntries(ids.map(id => [id, {}])) });
// لون الطلقة: e التفسير، l الشبه، لكل لاعب. n بكسلات كتير (اللون بيتحسب)
const col = (v, c, id = null) => ({ k: { v, id }, d: { n: 3000, t: 0, c: Object.entries(c).map(([id, [e, l]]) => ({ id, e: [e], l: [l] })) } });
const judge = (B, r, tid, now, c, old = null) => B.judge({ ...r, tid, now, pan: () => ({ x: 0, y: 0 }), f: F, pos: at(), d: c.d, k: c.k, old });

for (const on of [false, true]) {
  EYE2.alike = on; const tag = on ? 'alike' : 'مقفول';
  // 1) اتنين شبه بعض: الاتنين بيفسّروا اللبس (0.82 و0.8)، وفرق الشبه صغير (0.25). على h2-full الفرق ده كان صح 53..61% بس
  let v = judge(new Belief(), room(['A', 'B', 'C']), null, 0, col('quiet', { A: [.82, -1.0], B: [.80, -1.25], C: [.1, -5] }));
  if (on) ok(`${tag}: شبيهين وفرق l صغير = معلّقة (مفيش ضرر)`, v.status === 'pend', S(v)); else ok(`${tag}: شبيهين وفرق l صغير = A (سلوك p8/int)`, v.status === 'enemy' && v.id === 'A', S(v));
  // 2) نفس الشبيهين، و0.9.2 (look.js) قال B بقفل 'place' (الأعلى من غير فرق)
  v = judge(new Belief(), room(['A', 'B', 'C']), null, 0, col('quiet', { A: [.82, -1.1], B: [.81, -1.15], C: [.1, -5] }), { status: 'enemy', id: 'B', lock: 'place' });
  if (on) ok(`${tag}: شبيهين و0.9.2 «الأعلى» = معلّقة`, v.status === 'pend', S(v)); else ok(`${tag}: شبيهين و0.9.2 «الأعلى» = B (صوت ×2)`, v.status === 'enemy' && v.id === 'B', S(v));
  // 3) و0.9.2 متأكد (قفل 'look'): صوته بيتحسب في الاتنين
  v = judge(new Belief(), room(['A', 'B', 'C']), null, 0, col('quiet', { A: [.82, -1.1], B: [.81, -1.15], C: [.1, -5] }), { status: 'enemy', id: 'B', lock: 'look' });
  // على h2-full قفل look.js «متأكد» ماكانش أدق من «الأعلى» بين الشبيهين (تقدير من صفوف score)، فمع alike صوته بيتشال برضه لما اللون مش فارق
  if (on) ok(`${tag}: شبيهين و0.9.2 متأكد (look) = معلّقة برضه`, v.status === 'pend', S(v)); else ok(`${tag}: شبيهين و0.9.2 متأكد (look) = B`, v.status === 'enemy' && v.id === 'B', S(v));
  // 3ب) 0.9.2 قال A ومفيش حد تاني بيفسّر زيه: صوته بيفضل (التمن على اللبس المختلف صفر)
  v = judge(new Belief(), room(['A', 'B', 'C']), null, 0, col('quiet', { A: [.6, -1.6], B: [.3, -1.7], C: [.1, -5] }), { status: 'enemy', id: 'A', lock: 'place' });
  ok(`${tag}: لبس مختلف ولون ضعيف و0.9.2 قال A = A`, v.status === 'enemy' && v.id === 'A', S(v));
  // 4) لبس مختلف بوضوح: التمن لازم يفضل صفر
  v = judge(new Belief(), room(['A', 'B', 'C']), null, 0, col('quiet', { A: [.7, -1.0], B: [.2, -2.6], C: [.1, -4] }));
  ok(`${tag}: لبس مختلف (A بيفسّر 0.7 وB 0.2) = A`, v.status === 'enemy' && v.id === 'A', S(v));
  v = judge(new Belief(), room(['A', 'B', 'C']), null, 0, col('quiet', { A: [.75, -1.0], B: [.45, -1.6], C: [.1, -4] }));
  ok(`${tag}: لبس قريب بس مش شبيه (نسبة 0.6) وفرق l 0.6 = A`, v.status === 'enemy' && v.id === 'A', S(v));
  // 5) الاستمرار: A اتعرف بلون واضح على تتبع 1، وبعدين طلقات على نفس الجسم من غير لون ولا فرق = A. شبيهه B دخل على تتبع 2: طلقته معلّقة مش A
  const B = new Belief(), r = room(['A', 'B', 'C']); B.see([{ tid: 1, ...at() }], 0); judge(B, r, 1, 50, col('clear', { A: [.9, -.6], B: [.85, -.9], C: [.1, -5] }, 'A'));
  for (let t = 100; t <= 1500; t += 100) B.see([{ tid: 1, ...at() }], t);
  v = judge(B, r, 1, 1500, col('quiet', { A: [.8, -1.2], B: [.8, -1.1], C: [.1, -5] })); ok(`${tag}: تتبع مقفول على A، ولون متعادل مع شبيهه = لسه A`, v.status === 'enemy' && v.id === 'A' && v.why === 'keep', S(v));
  B.see([{ tid: 1, ...at() }, { tid: 2, ...at(200) }], 1600); v = judge(B, r, 2, 1600, col('quiet', { A: [.8, -1.1], B: [.8, -1.15], C: [.1, -5] }));
  // مثبّت على B مش pend: A ظاهر على تتبع 1 في نفس اللحظة («مش في مكانين»، busy)، وده دليل تاني مش قرعة، فالشبيه الوحيد الباقي هو B
  ok(`${tag}: الشبيه دخل على تتبع تاني وA مقفول قدامه = B (A مش في مكانين)`, v.status === 'enemy' && v.id === 'B', S(v));
  // 5ب) نفس الكلام بس A مش ظاهر دلوقتي (آخر مرة من 2 ثانية): مفيش دليل تاني = مع alike معلّقة
  const B2 = new Belief(), r2 = { ...r, R: { A: { tw: new Set(['B']) }, B: { tw: new Set(['A']) }, C: { tw: new Set() } } }; B2.see([{ tid: 1, ...at() }], 0); judge(B2, r2, 1, 50, col('clear', { A: [.9, -.6], B: [.85, -.9], C: [.1, -5] }, 'A'));
  B2.see([{ tid: 2, ...at(200) }], 2600); v = judge(B2, r2, 2, 2600, col('quiet', { A: [.8, -1.1], B: [.8, -1.15], C: [.1, -5] }));
  if (on) ok(`${tag}: الشبيه على تتبع تاني وA مش ظاهر (آخر مكان A، وB توأمه) = معلّقة`, v.status === 'pend', S(v)); else ok(`${tag}: الشبيه على تتبع تاني وA مش ظاهر = A (القرعة النهارده)`, v.status === 'enemy', S(v));
  // 5ج) درجتين متساويتين بالظبط
  v = judge(new Belief(), room(['A', 'B', 'C']), null, 0, col('quiet', { A: [.8, -1.1], B: [.8, -1.1], C: [.1, -5] }));
  ok(`${tag}: توأمين بدرجتين متساويتين بالظبط = معلّقة (مفيش ترتيب بيختار)`, v.status === 'pend', S(v));
  // 5د) لاعب من غير ألوان (مش في d.c): التانيين بيتحسبوا عادي، وهو مابيكسبش من غير دليل
  v = judge(new Belief(), room(['A', 'B', 'C']), null, 0, col('quiet', { A: [.7, -1.0], B: [.2, -2.6] }));
  ok(`${tag}: C من غير ألوان ولبس A واضح = مش C`, !(v.status === 'enemy' && v.id === 'C'), S(v));
}

// 7) الشهادة (PROTO 7، iface نسخة 3): شبيهين متعادلين. 'see' بس لو شاهد واحد عدّى، وnc = 1، وفي الخاص
{
  EYE2.alike = true; const tw = col('quiet', { A: [.82, -1.0], B: [.80, -1.1], C: [.1, -5] }), J = (see, nc = 1, place = 'private') => new Belief().judge({ ...room(['A', 'B', 'C']), place, tid: null, now: 0, pan: () => null, f: F, pos: null, d: tw.d, k: tw.k, old: null, see, nc });
  let v = J([{ id: 'A', w: 6 }, { id: 'B', w: 0, why: 'pitch' }]); ok('شهادة: A بس عدّى وnc 1 = A (see)', v.status === 'enemy' && v.id === 'A' && v.why === 'see', S(v));
  v = J([{ id: 'A', w: 6 }, { id: 'B', w: .5 }]); ok('شهادة صارمة: B كمان عدّى (حتى بوزن أقل) = معلّقة (twin)', v.status === 'pend', S(v));
  v = J([{ id: 'A', w: 6 }], 2); ok('شهادة: nc 2 (التوأم جنب بعض) = معلّقة', v.status === 'pend', S(v));
  v = J([{ id: 'A', w: 6 }], null); ok('شهادة: nc مش معروف = معلّقة', v.status === 'pend', S(v));
  v = J([{ id: 'A', w: 6 }], 1, 'public'); ok('شهادة: في العام = مش see', v.why !== 'see', S(v));
  v = J([{ id: 'B', w: 0, why: 'pitch' }]); ok('شهادة: B شايفني بس الميل مش راكب ومفيش غيره = مش B', !(v.status === 'enemy' && v.id === 'B'), S(v));
  v = J(null); ok('من غير شهادة = معلّقة زي ما هي', v.status === 'pend', S(v));
  const d2 = col('quiet', { A: [.7, -1.0], B: [.2, -2.6], C: [.1, -4] }); v = new Belief().judge({ ...room(['A', 'B', 'C']), tid: null, now: 0, pan: () => null, f: F, pos: null, d: d2.d, k: d2.k, old: null, see: [{ id: 'B', w: 6 }], nc: 1 });
  ok('شهادة مابتقلبش قرار اللون لما يكون محسوم (A)', v.status === 'enemy' && v.id === 'A', S(v)); EYE2.alike = false;
}
// 8) الحسم المتأخر (again): تتبع اتراكم عليه لون شبه B (bel)، والمعلّقة اتعادت = مع alike تفضل مستنية ومابتتحسبش B
{
  const R = room(['A', 'B', 'C']), t0 = performance.now(), lean = col('quiet', { A: [.80, -1.6], B: [.82, -1.0], C: [.1, -5] });
  const mk = () => { const B = new Belief(); for (let i = 0; i < 2; i++) judge(B, R, 7, t0 - 3000 + i * 400, lean); return B; };   // تحت عتبة القفل (×8): مايل بس مش مقفول
  const D = { roster: ['A', 'B', 'C'].map(id => ({ id })), close: () => ({ place: 'private' }) }, tw = col('quiet', { A: [.82, -1.0], B: [.80, -1.0], C: [.1, -5] });
  const p = { ...R, tid: 7, pan: () => ({ x: 0, y: 0 }), f: F, pos: at(), d: tw.d, k: tw.k, old: null, until: t0 + 1200 };
  for (const on of [false, true]) { EYE2.alike = on; D.belief = mk(); let v; try { v = again(p, D); } catch (e) { v = { err: String(e) }; }
    ok(`${on ? 'alike' : 'مقفول'}: المعلّقة على تتبع مايل لـB بالتراكم بس`, on ? v === null : v?.status === 'enemy' && v.who?.id === 'B', v); }
  EYE2.alike = false;
}
// 9) nc (iface نسخة 3): الناس اللي مش متعرّف عليهم على نفس البُعد، ومنهم اللي الكاشف فوّته الكادر ده (اتشاف آخر 1.5ث)
{
  const B = new Belief(); B.see([{ tid: 1, x: 0, y: 0, dist: 3 }, { tid: 2, x: 200, y: 0, dist: 3.4 }, { tid: 3, x: 400, y: 0, dist: 8 }], 0); B.pin(4, 'A', 0, { dist: 3 });
  const D = { belief: B, tracks: [{ tid: 1, o: { dist: 3 } }] };
  ok('nc: واحد ظاهر + واحد فاته الكاشف + متعرّف عليه (ممكن قفل غلط) = 3، والبعيد مش محسوب', crowd(D, 500, 3) === 3, crowd(D, 500, 3));
  ok('nc: تتبع من غير بُعد (جسم جزئي) بيتعدّ', crowd({ belief: new Belief(), tracks: [{ tid: 1, o: { dist: 3 } }, { tid: 2, o: {} }] }, 0, 3) === 2);
  ok('nc: تتبعين لنفس الشخص = 2 (مش متأكد، الاتجاه الآمن)', crowd({ belief: new Belief(), tracks: [{ tid: 1, o: { dist: 3 } }, { tid: 9, o: { dist: 3.1 } }] }, 0, 3) === 2);
  ok('nc: بعد 1.5ث اللي فاته الكاشف بيتنسي = 1', crowd(D, 2000, 3) === 1, crowd(D, 2000, 3));
  ok('nc: من غير بُعد = null (مش see)', crowd(D, 500, null) === null);
  const D2 = { belief: new Belief(), tracks: [{ tid: 1, o: { dist: 3 } }, { tid: 2, o: { dist: 4.4 } }] };
  ok('nc: التوأم على 4.4م والهدف 3م (برّه سماح الحَكَم، جوه الضعف) = 2', crowd(D2, 0, 3) === 2, crowd(D2, 0, 3));
}
// 10) الأزواج بس (twinsOf): المنطقة الميتة و«مفيش قرعة» بين اللي «لبسهم شبه بعض» في الروستر. الروستر المختلف = زي النهارده بالظبط
{
  const P = c => ({ v: 1, dev: 1, all: [[...c, 1]], up: [[...c, 1]], low: [[...c, 1]], rgb: [[1, 2, 3, 1]], n: 1000, k: 3 }), red = P([.6, .2, .1]), red2 = P([.61, .2, .1]), blue = P([.5, -.1, -.2]), green = P([.5, -.2, .15]);
  const det = pals => ({ close: () => ({ place: 'private', down: [] }), roster: Object.entries(pals).map(([id, pal]) => ({ id, sig: { pal } })), tracks: [], belief: null });
  EYE2.alike = true; const h = { status: 'enemy', who: { id: 'B' }, lock: 'place', zone: 'body', dist: 3 };
  BEL.alike.coin2 = false; let v = recall(h, null, det({ A: blue, B: red, C: green })); ok('alike (coin2 مقفول): لبس مختلف (مفيش شبيه لـB) = 0.8 زي ما هو', v.status === 'enemy' && v.who?.id === 'B', v);
  v = recall(h, null, det({ A: red2, B: red, C: green })); ok('alike: A شبه B = مش متأكد', v.status === 'unsure', v);
  v = recall(h, null, det({ A: red2, B: blue, C: green })); ok('alike (coin2 مقفول): A شبه C بس مش B = B زي ما هو', v.status === 'enemy' && v.who?.id === 'B', v); BEL.alike.coin2 = true;
  v = recall(h, null, det({ A: blue, B: red, C: green })); ok('البند 1 (c3): المختار مالوش حد شبهه ≥ .3 = حكم 0.9.2 زي ما هو', v.status === 'enemy' && v.who?.id === 'B', v);
  v = recall({ ...h, lock: 'look' }, null, det({ A: red2, B: red, C: green })); ok('البند 1 (c3): المختار ليه حد ≥ .3 = مش متأكد حتى بقفل look', v.status === 'unsure' && v.doubt === 'coin', v);
  v = recall({ ...h, lock: 'look' }, null, det({ A: blue, B: red, C: green })); ok('البند 1: قفل look ومن غير حد ≥ .3 = 0.8 زي ما هو', v.status === 'enemy', v);
  ok('altOf: توأم B في الروستر = [A]، ومن غير توأم = []', JSON.stringify(altOf(det({ A: red2, B: red, C: green }), 'B')) === '["A"]' && altOf(det({ A: blue, B: red, C: green }), 'B').length === 0);
  const tie = col('quiet', { A: [.82, -1.0], B: [.80, -1.3], C: [.1, -5] }), R0 = room(['A', 'B', 'C']);
  const Rt = tw => ({ ...R0, R: Object.fromEntries(Object.keys(R0.R).map(id => [id, { tw: new Set(tw[id] || []) }])) });
  v = judge(new Belief(), Rt({}), null, 0, tie, { status: 'enemy', id: 'A', lock: 'place' }); ok('alike: لون قريب بس الروستر مش شبيه = A (زي مقفول)', v.status === 'enemy' && v.id === 'A', S(v));
  v = judge(new Belief(), Rt({ A: ['B'], B: ['A'] }), null, 0, tie, { status: 'enemy', id: 'A', lock: 'place' }); ok('alike: نفس اللون وA وB شبه بعض = معلّقة', v.status === 'pend', S(v));
  EYE2.alike = false; v = judge(new Belief(), Rt({ A: ['B'], B: ['A'] }), null, 0, tie, { status: 'enemy', id: 'A', lock: 'place' }); ok('مقفول: tw مالوش دعوة = A', v.status === 'enemy' && v.id === 'A', S(v));
}
// 11) الضيف (هـ3، مش بيلعب): بيفسّر أحسن = ولا واحد (مفيش ضرر)، وشبه لاعب = معلّقة، وبعيد = اللاعب
{
  EYE2.alike = true; const G = (c, gl) => { const x = col('quiet', c); x.d.c.push({ id: '#g0', guest: true, e: [gl[0]], l: [gl[1]], p: [1] }); return x; }, R3 = room(['A', 'B', 'C']);
  let x = G({ A: [.3, -3], B: [.2, -3.5], C: [.1, -5] }, [.85, -.8]); let v = judge(new Belief(), R3, null, 0, x); ok('ضيف بيفسّر أحسن بكتير = مش لاعب (مفيش ضرر: معلّقة على «مش لاعب»)', v.status === 'stranger' || v.status === 'pend', S(v));
  x = G({ A: [.82, -1.0], B: [.2, -3.5], C: [.1, -5] }, [.80, -1.1]); x.d.gtw = new Map([['#g0', new Set(['A'])]]); v = judge(new Belief(), R3, null, 0, x, { status: 'enemy', id: 'A', lock: 'place' }); ok('ضيف شبه A (twinsOf) = معلّقة', v.status === 'pend', S(v));
  // مراجعة الكود: 60 كادر ساكت للاعب لبسه قريب من ضيف: التتبع مايتقفلش على «غريب» بالتراكم
  { const Bt = new Belief(); let last; for (let i = 0; i < 60; i++) { const y = G({ A: [.82, -1.0], B: [.2, -3.5], C: [.1, -5] }, [.80, -1.05]); y.d.gtw = new Map([['#g0', new Set(['A'])]]); Bt.see([{ tid: 3, ...at() }], i * 100); last = judge(Bt, R3, 3, i * 100, y); }
    ok('60 كادر ساكت للاعب شبه ضيف: التتبع مااتقفلش على غريب', Bt.T.get(3)?.lock !== '#none' && last.status !== 'stranger', [Bt.T.get(3)?.lock, S(last)]); }
  // لاعب من غير ألوان في الخاص (d.miss) وضيف بيفسّر أحسن من اللي معاهم ألوان = ساكت، مش none
  { const d = { n: 3000, t: 0, place: 'private', miss: 1, gtw: new Map([['#g0', new Set()]]), c: [{ id: 'A', e: [.2, .2, .2], p: [1, 1, 1], l: [-4, -4, -4] }, { id: '#g0', guest: true, e: [.9, .9, .9], p: [1, 1, 1], l: [-.4, -.4, -.4] }] };
    const k = decide(d, WHO, WHO.tols.indexOf(WHO.tol)); ok('ضيف واضح بس فيه لاعب من غير ألوان (الخاص) = ساكت من غير pin', k.v === 'quiet' && k.id == null, k);
    const k2 = decide({ ...d, place: 'public' }, WHO, WHO.tols.indexOf(WHO.tol)); ok('نفس الكلام في العام = none (اللي من غير ألوان مش توأم هناك)', k2.v === 'none', k2); }
  x = G({ A: [.82, -1.0], B: [.2, -3.5], C: [.1, -5] }, [.1, -5]); v = judge(new Belief(), R3, null, 0, x); ok('ضيف لبسه بعيد = A زي من غيره', v.status === 'enemy' && v.id === 'A', S(v));
  const d = { n: 3000, t: 0, c: [{ id: 'A', e: [.3, .3, .3], p: [1, 1, 1], l: [-3, -3, -3] }, { id: '#g0', guest: true, e: [.9, .9, .9], p: [1, 1, 1], l: [-.5, -.5, -.5] }] };
  const k = decide(d, WHO, WHO.tols.indexOf(WHO.tol)); ok('decide: ضيف واضح = none مش clear على لاعب', k.v === 'none' || k.v === 'quiet' && k.id == null, k);
  { const d = { n: 3000, t: 0, c: [{ id: 'A', e: [.9, .9, .9], p: [1, 1, 1], l: [-.4, -.4, -.4] }, { id: 'B', e: [.8, .8, .8], p: [1, 1, 1], l: [-1.2, -1.2, -1.2] }] }, T = WHO.tols.indexOf(WHO.tol);
    ok('decide: فرق 0.8 بين اتنين مش توأم = واضح', decide({ ...d, R: { A: { tw: new Set() }, B: { tw: new Set() } } }, WHO, T).v === 'clear');
    ok('decide: نفس الفرق بين توأمين و twGap 3 = ساكت', decide({ ...d, R: { A: { tw: new Set(['B']) }, B: { tw: new Set(['A']) } } }, { ...WHO, twGap: 3 }, T).v === 'quiet'); }
  ok('guestsOf: شكل room.guests وأرقام بس، والغلط بيتشال', guestsOf({ guests: { p1: { 0: { v: 1, dev: 1, all: [[.5, 0, 0, 1]], up: [[.5, 0, 0, 1]], low: [[.5, 0, 0, 1]], rgb: [[1, 2, 3, 1]], n: 1000, k: 3 }, 1: { bad: 1 } } } }).length === 1);
  { const pl = { v: 1, dev: 1, all: [[.5, 0, 0, 1]], up: [[.5, 0, 0, 1]], low: [[.5, 0, 0, 1]], rgb: [[1, 2, 3, 1]], n: 1000, k: 3 }, SP = { ...pl, all: [[.2, .4, .4, 1]], up: [[.2, .4, .4, 1]], low: [[.2, .4, .4, 1]] };
    ok('guestsOf: قايمة (د) المحلية [{ id, guest, sig }] + room.guests من الشبكة', guestsOf({ guests: [{ id: 'g1', guest: true, sig: { pal: pl } }, { id: 'g2', guest: true, sig: {} }], netGuests: { p1: { 0: pl } }, roster: [{ id: 'p1', sig: { pal: SP } }], close: () => ({ down: [] }) }).length === 2);
    // ضيوف الشبكة (بوابة غش): الخاص بس، المرسل في الروستر، ≤ 2 من كل مرسل، ≤ 4 في المجموع، والأقدم يفضل
    const sg = { sig: { pal: SP } }, P = (o = {}) => ({ roster: [{ id: 'p1', ...sg }, { id: 'p2', ...sg }, { id: 'p3', ...sg }], close: () => ({ down: [{ id: 'p4', ...sg }] }), ...o }), x = { ...pl, all: [[.9, 0, 0, 1]] };
    ok('ضيوف الشبكة في العام = متجاهَلين (المحلي بس)', guestsOf(P({ close: () => null, guests: [{ id: 'g1', pal: pl }], netGuests: { p1: { 0: pl } } })).length === 1);
    ok('ضيوف الشبكة: مرسل مش في الروستر = بيترمي', guestsOf(P({ netGuests: { zz: { 0: pl }, p1: { 0: pl } } })).length === 1);
    ok('ضيوف الشبكة: لاعب واقع مسموح', guestsOf(P({ netGuests: { p4: { 0: pl } } })).length === 1);
    const g3 = guestsOf(P({ netGuests: { p1: { 2: x, 0: pl, 1: pl } } })); ok('ضيوف الشبكة: ≤ 2 من كل مرسل، والأقدم (g الأصغر) يفضل', g3.length === 2 && g3.every(g => g.sig.pal === pl), g3.length);
    ok('ضيوف الشبكة: ≤ 4 في المجموع (أول المرسلين يفضلوا)', guestsOf(P({ netGuests: { p1: { 0: pl, 1: pl }, p2: { 0: pl, 1: pl }, p3: { 0: x } } })).every(g => g.sig.pal === pl) && guestsOf(P({ netGuests: { p1: { 0: pl, 1: pl }, p2: { 0: pl, 1: pl }, p3: { 0: x } } })).length === 4);
    ok('ضيوف الشبكة: بصمة غلط مابتتعدّش في الحد', guestsOf(P({ netGuests: { p1: { 0: {}, 1: pl, 2: pl } } })).length === 2);
    ok('ضيوف الشبكة: ضيف شبه المرسل نفسه = بيترمي (منع غش)', guestsOf(P({ roster: [{ id: 'p1', sig: { pal: pl } }], netGuests: { p1: { 0: pl } } })).length === 0);
    { const c2 = [[.2, .4, .4, .3], [.9, -.3, .3, .7]], sup = { ...SP, all: c2, up: c2, low: c2 };
      ok('ضيوف الشبكة: ضيف = ألوان المرسل + ألوان زيادة = مرفوض (اتجاه واحد كفاية)', guestsOf(P({ netGuests: { p1: { 0: sup } } })).length === 0, guestsOf(P({ netGuests: { p1: { 0: sup } } })).length); }
    ok('ضيوف الشبكة: مرسل من غير ألوان = ضيوفه بتترمي', guestsOf(P({ roster: [{ id: 'p1' }], netGuests: { p1: { 0: pl } } })).length === 0);
    ok('ضيوف الشبكة: المحلي مش داخل في حد الشبكة', guestsOf(P({ guests: [1, 2, 3].map(i => ({ id: 'g' + i, pal: pl })), netGuests: { p1: { 0: pl, 1: pl }, p2: { 0: pl, 1: pl } } })).length === 7);
    ok('guestsOf: wearScan.guestPals() = [{ id, pal }]', guestsOf({ guests: [{ id: 'g1', pal: pl }] }).length === 1); }
  EYE2.alike = false; ok('مقفول: مفيش ضيوف', guestsOf({ guests: { p1: { 0: {} } } }).length === 0);
}
// 12) recall مع اعتقاد وذاكرة للتوأمين (مراجعة الكود بند 1): الذاكرة معلّقة بين A وB جنب بعض = مش متأكد، مش حكم 0.8
{
  const P = c => ({ v: 1, dev: 1, all: [[...c, 1]], up: [[...c, 1]], low: [[...c, 1]], rgb: [[1, 2, 3, 1]], n: 1000, k: 3 });
  for (const on of [false, true]) { EYE2.alike = on;
    const t0 = performance.now(), B = new Belief(), ps = x => ({ x, y: 360, size: 80, dist: 3 }); B.see([{ tid: 1, ...ps(600) }, { tid: 2, ...ps(690) }], t0 - 500); B.pin(1, 'A', t0 - 500, ps(600)); B.pin(2, 'B', t0 - 500, ps(690));
    const o = { dist: 3 }, det = { belief: B, roster: [{ id: 'A', sig: { pal: P([.6, .2, .1]) } }, { id: 'B', sig: { pal: P([.61, .2, .1]) } }], close: () => ({ place: 'private', down: [] }), tracks: [{ tid: 3, ...ps(645), o, at: t0 }], v: { videoWidth: 1280, videoHeight: 720 }, known: () => [] };
    const v = recall({ status: 'enemy', who: { id: 'B' }, lock: 'place', zone: 'body', dist: 3 }, o, det);
    ok(`${on ? 'alike' : 'مقفول'}: recall وذاكرة التوأمين جنب بعض`, on ? v.status === 'unsure' : v.status === 'enemy' && v.who?.id === 'B', v); }
  // 13) again: الشهادة وصلت متأخر جوه الـ1200ms (شاهد واحد، nc = 1) = A بقفل see
  EYE2.alike = true; EYE2.two = true; const R = room(['A', 'B', 'C']), tw = col('quiet', { A: [.82, -1.0], B: [.80, -1.0], C: [.1, -5] }), t0 = performance.now();
  const D = { belief: new Belief(), roster: ['A', 'B', 'C'].map(id => ({ id })), close: () => ({ place: 'private' }), tracks: [{ tid: 7, o: { dist: 3 } }], witness: () => [{ id: 'A', w: 6 }] };
  const p = { ...R, tid: 7, pan: () => ({ x: 0, y: 0 }), f: F, pos: at(), d: tw.d, k: tw.k, old: null, until: t0 + 1200, wt: { at: t0 - 300, dist: 3 } };
  let v = again(p, D); ok('again: شهادة متأخرة جوه 1200ms بتحسم A (see)', v?.status === 'enemy' && v.who?.id === 'A' && v.lock === 'see', v);
  D.tracks.push({ tid: 8, o: { dist: 3.5 } }); v = again(p, D); ok('again: نفس الشهادة وفيه حد تاني على نفس البُعد (nc 2) = لسه مستنية', v === null, v);
  EYE2.two = false; EYE2.alike = false;
}
// 14) العام (settle): حكم 0.9.2 على لاعب ليه توأم ومفيش دليل تاني = معلّقة، ومن غير توأم = حكم 0.9.2 زي النهارده
{
  const tie = col('quiet', { A: [.82, -1.0], B: [.80, -1.0], C: [.1, -5] }), Rp = tw => ({ place: 'public', R: Object.fromEntries(['A', 'B', 'C'].map(id => [id, { tw: new Set(tw[id] || []) }])) });
  for (const on of [false, true]) { EYE2.alike = on;
    let v = judge(new Belief(), Rp({ A: ['B'], B: ['A'] }), null, 0, tie, { status: 'enemy', id: 'A', lock: 'place' });
    ok(`${on ? 'alike' : 'مقفول'}: العام، 0.9.2 قال A وB توأمه`, on ? v.status === 'pend' : v.status === 'enemy' && v.id === 'A', S(v));
    v = judge(new Belief(), Rp({}), null, 0, tie, { status: 'enemy', id: 'A', lock: 'place' }); ok(`${on ? 'alike' : 'مقفول'}: العام من غير توأم = 0.9.2 (A)`, v.status === 'enemy' && v.id === 'A', S(v)); }
  EYE2.alike = false;
}
// 14ب) مراجعة الكود 2: التوأم الزميل، والضيف شبه لاعب، والعام فيه لاعب من غير ألوان
{
  EYE2.alike = true; const tie = col('quiet', { A: [.82, -1.0], B: [.80, -1.0], C: [.1, -5] });
  let v = judge(new Belief(), { place: 'public', R: { A: { tw: new Set(['B']) }, B: { ally: true, tw: new Set(['A']) }, C: { tw: new Set() } } }, null, 0, tie, { status: 'enemy', id: 'A', lock: 'place' });
  ok('عام: زميل توأم لخصم = معلّقة', v.status === 'pend', S(v));
  const P = c => ({ v: 1, dev: 1, all: [[...c, 1]], up: [[...c, 1]], low: [[...c, 1]], rgb: [[1, 2, 3, 1]], n: 1000, k: 3 }), red = [.6, .2, .1];
  const mk = (gp) => ({ close: () => ({ place: 'private', down: [] }), roster: [{ id: 'A', sig: { pal: P(red) } }, { id: 'B', sig: { pal: P([.5, -.1, -.2]) } }], guests: { x: { 0: P(gp) } } });
  const dd = det => ({ n: 3000, t: 0, gtw: twinsOf(det), c: [{ id: 'A', e: [.8, .8, .8], p: [1, 1, 1], l: [-1.4, -1.4, -1.4] }, { id: 'B', e: [.1, .1, .1], p: [1, 1, 1], l: [-5, -5, -5] }, { id: '#g0', guest: true, e: [.9, .9, .9], p: [1, 1, 1], l: [-.4, -.4, -.4] }] }), T = WHO.tols.indexOf(WHO.tol);
  let k = decide(dd(mk([.61, .2, .1])), WHO, T); ok('ضيف شبه لاعب (twinsOf) = ساكت من غير id (مفيش pin)', k.v === 'quiet' && k.id == null, k);
  const B = new Belief(), vg = judge(B, room(['A', 'B']), 5, 0, { d: dd(mk([.61, .2, .1])), k }); ok('ضيف شبه لاعب: التتبع مااتقفلش على «ولا واحد»، والحكم مش ضربة على A', B.T.get(5)?.lock !== '#none' && !(vg.status === 'enemy'), [B.T.get(5)?.lock, S(vg)]);
  k = decide(dd(mk([-.3, .4, .3])), WHO, T); ok('ضيف مختلف بوضوح عن اللاعبين = none', k.v === 'none', k);
  // العام: روستر من غير توأم وفيه لاعب من غير ألوان = نفس ضربات 0.9.2 بالظبط
  const dp = { close: () => null, roster: [{ id: 'A', sig: { pal: P(red) } }, { id: 'B', sig: { pal: P([.5, -.1, -.2]) } }, { id: 'C' }], tracks: [], belief: null };
  const hs = ['A', 'B', 'C'].map(id => ({ status: 'enemy', who: { id }, lock: 'place', zone: 'body', dist: 3 })), same = hs.every(x => JSON.stringify(recall(x, null, dp)) === JSON.stringify(x));
  ok('عام: من غير توأم وفيه لاعب من غير ألوان = نفس ضربات 0.9.2', same);
  EYE2.alike = false;
}
// 15) الدويل (Fable على الشبكة): نفس الطلقات و two مفتوح ومقفول = نفس الضربات بالظبط (ولا place/look/keep بتتحول لـ'see')
{
  const R2 = room(['A']), shots = [col('clear', { A: [.9, -.5] }, 'A'), col('quiet', { A: [.5, -1.5] }), col('off', { A: [.1, -5] }), col('quiet', { A: [.2, -3] })];
  const run = two => { EYE2.alike = true; EYE2.two = two; const B = new Belief(); B.see([{ tid: 1, ...at() }], 0); return shots.map((c, i) => S(B.judge({ ...R2, tid: i % 2 ? 1 : null, now: i * 300, pan: () => ({ x: 0, y: 0 }), f: F, pos: at(), d: c.d, k: c.k, old: { status: 'enemy', id: 'A', lock: 'place' }, ...(two && { see: [{ id: 'A', w: 6 }], nc: 1 }) }))).join(' '); };
  const a = run(false), b = run(true); ok('الدويل: two مفتوح ومقفول = نفس الضربات', a === b && !b.includes('/see'), [a, b]); EYE2.two = false; EYE2.alike = false;
}
// 6) الرجوع لـ0.8 (recall): look.js among في الخاص بيختار الأعلى من غير فرق
{
  const det = (ids, down = []) => ({ close: () => ({ place: 'private', down }), roster: ids.map(id => ({ id })), tracks: [], belief: null });
  const h = (lock, id = 'B') => ({ status: 'enemy', who: { id }, lock, zone: 'body', dist: 3 });
  EYE2.alike = false; let v = recall(h('place'), null, det(['A', 'B'])); ok('مقفول: الرجوع لـ0.8 زي ما هو', v.status === 'enemy' && v.who?.id === 'B', v);
  EYE2.alike = true; v = recall(h('place'), null, det(['A', 'B'])); ok('alike: خصمين و0.9.2 «الأعلى» من غير ذاكرة = مش متأكد مين', v.status === 'unsure' && !v.who && v.zone === 'body', v);
  v = recall(h('look'), null, det(['A', 'B'])); ok('alike (البند 1): لاعبين من غير ألوان في الخاص (شبه الكل) و0.9.2 متأكد (look) = مش متأكد', v.status === 'unsure', v);
  v = recall(h('place'), null, det(['A'])); ok('alike: دويل (خصم واحد) = زي ما هو', v.status === 'enemy' && v.who?.id === 'B', v);
  v = recall(h('place'), null, det(['A'], [{ id: 'B' }])); ok('alike: خصم حي وواحد واقع = مش متأكد', v.status === 'unsure', v);
  v = recall({ status: 'ally', ally: { id: 'A' }, lock: 'place' }, null, det(['A', 'B'])); ok('alike: زميل = زي ما هو (مفيش ضرر)', v.status === 'ally', v);
  ok('alike: الغطا (why) مالوش دعوة', coin({ status: 'enemy', why: 'cover', lock: 'place' }, det(['A', 'B'])) === false);
  ok('alike: العام، لاعبين من غير ألوان = مش توأم (حكم 0.9.2 زي النهارده)', coin(h('place'), { ...det(['A', 'B']), close: () => null }) === false);
  ok('alike: الخاص، لاعبين من غير ألوان = شبه الكل (محافظ)', coin(h('place'), det(['A', 'B'])) === true);
  EYE2.alike = false;
}
// مكتب القياس: alike بيقلّل بس. حكم(alike) ∈ { حكم(من غير alike)، مش متأكد، ولا حد }
{ EYE2.alike = true; const Bx = new Belief(); Bx.base = Object.assign(new Belief(), { shadow: true, decide: () => ({ status: 'enemy', id: 'A', why: 'keep' }) }); Bx.decide = () => ({ status: 'enemy', id: 'B', why: 'bel' });
  let v = Bx.judge({ tid: 1, R: {}, now: 0 }); ok('الضمان: الظل قال A وalike قال B = معلّقة (alike)', v.status === 'pend' && v.why === 'alike', S(v));
  Bx.decide = () => ({ status: 'enemy', id: 'A', why: 'bel' }); v = Bx.judge({ tid: 1, R: {}, now: 0 }); ok('الضمان: نفس اللاعب يعدّي', v.status === 'enemy' && v.id === 'A', S(v));
  Bx.decide = () => ({ status: 'pend' }); v = Bx.judge({ tid: 1, R: {}, now: 0 }); ok('الضمان: مش متأكد يعدّي', v.status === 'pend', S(v));
  Bx.base.decide = () => ({ status: 'pend' }); Bx.decide = () => ({ status: 'enemy', id: 'B' }); v = Bx.judge({ tid: 1, R: {}, now: 0 }); ok('الضمان: الظل مش متأكد وalike قال B = معلّقة', v.status === 'pend', S(v));
  BEL.alike.only = false; v = Bx.judge({ tid: 1, R: {}, now: 0 }); ok('only: false (قياس بس) = من غير ضمان', v.status === 'enemy', S(v)); BEL.alike.only = true;
  ok('same: لاعب تاني = لأ، مش متأكد = آه', !same({ status: 'enemy', who: { id: 'B' } }, { status: 'enemy', who: { id: 'A' } }) && same({ status: 'unsure' }, { status: 'enemy', who: { id: 'A' } }) && same({ status: 'enemy', who: { id: 'A' } }, { status: 'enemy', who: { id: 'A' } }));
  EYE2.alike = false; }
// فجوة k في الظل (مراجعة a85be26): ضيف خلّى k ساكت، والتتبع مقفول على P2، ومن غير ضيوف اللون واضح P1 = المنشور كان هيقول P1. لازم مش P2
{ EYE2.alike = true; const Bk = new Belief(), ps = { x: 100, y: 100, size: 50, dist: 3 }, cc = id => ({ id, e: [.5, .5, .5], p: [1, 1, 1], l: [-1, -1, -1] });
  for (const b of [Bk, Bk.base = Object.assign(new Belief(), { shadow: true })]) { b.see([{ tid: 1, ...ps }], 1000); b.T.get(1).lock = 'P2'; }
  const qk = { tid: 1, R: { P1: {}, P2: {}, me: { self: true } }, d: { n: 3000, t: 0, place: 'private', c: [cc('P1'), cc('P2'), { ...cc('#g0'), guest: true }] }, k: { v: 'quiet', guest: true }, kb: { v: 'clear', id: 'P1' }, place: 'private', now: 1000, old: null, pos: ps, pan: () => ({ x: 0, y: 0 }), f: 1000 };
  const v = Bk.judge(qk); ok('الظل بياخد kb (من غير ضيوف): P2 مايعدّيش لما المنشور كان P1', v.status === 'pend' && v.base?.id === 'P1', S(v)); EYE2.alike = false; }
// مراجعة Fable بند 2: «مش لاعب» و«أنا» مابيتقفلوش بالتراكم في الخاص، والقفل على (البداية + المتجمّع)
{ const run = (on, place = 'private', l = -6) => { EYE2.alike = on; const Bn = new Belief(), ps = { x: 100, y: 100, size: 50, dist: 3 }; let v;
    for (let i = 0; i < 6; i++) { Bn.see([{ tid: 1, ...ps }], i * 400); v = Bn.judge({ tid: 1, R: { A: {}, B: {}, me: { self: true } }, d: { n: 3000, t: 0, c: [{ id: 'A', e: [.2, .2, .2], p: [1, 1, 1], l: [l, l, l] }, { id: 'B', e: [.2, .2, .2], p: [1, 1, 1], l: [l - .5, l - .5, l - .5] }] }, k: { v: 'quiet' }, place, now: i * 400, old: null, pos: ps, pan: () => ({ x: 0, y: 0 }), f: 1000 }); }
    EYE2.alike = false; return [Bn.T.get(1).lock, v.status]; };
  const off = run(false), on = run(true);
  ok('مقفول: ملاحظات ساكتة محدش بيفسّرها = قفل «مش لاعب» (النهارده)', off[0] === '#none', off);
  ok('alike في الخاص: مفيش قفل «مش لاعب» بالتراكم', on[0] !== '#none' && on[1] !== 'stranger', on);
  { const B1 = new Belief(), B2 = new Belief(), L = new Map([['#none', 3], ['A', 0]]), pr = new Map([['#none', 0], ['A', 0]]);
    B1.add(1, L, 0, null, null); B2.add(1, L, 0, null, { pr, priv: true });
    ok('add: من غير pl (العام) «مش لاعب» بيتقفل بالتراكم زي النهارده، وفي الخاص لأ', B1.T.get(1).lock === '#none' && B2.T.get(1).lock == null, [B1.T.get(1).lock, B2.T.get(1).lock]);
    const B3 = new Belief(); B3.add(1, new Map([['A', 2.5]]), 0, null, { pr: new Map([['A', -1.1], ['B', -1.1], ['#none', -3.9]]), priv: true }); ok('add: القفل على البداية + المتجمّع (A ×12 قصاد B)', B3.T.get(1).lock === 'A', B3.T.get(1).lock); }
  const pl = run(true, 'private', -.3); ok('alike: لاعب بيفسّر كويس بيتقفل عادي', pl[0] === 'A', pl); }
// بند 6 (twWin، مقفول افتراضيًا): بين مرشحين twinsOf الحسم ×3
{ EYE2.alike = true; const R = { A: { tw: new Set(['B']) }, B: { tw: new Set(['A']) }, C: { tw: new Set() } }, P = new Map([['A', .6], ['B', .3], ['C', .1]]), o = { ...BEL, ...BEL.alike };
  ok('twWin 0: A ×2 على توأمه = يتحسم (النهارده)', choose(P, R, 'private', o).status === 'enemy');
  ok('twWin 3: A ×2 على توأمه = معلّقة', choose(P, R, 'private', { ...o, twWin: 3 }).status === 'pend');
  ok('twWin 3: A ×2 على غير توأمه = يتحسم', choose(new Map([['A', .6], ['C', .3], ['B', .05]]), R, 'private', { ...o, twWin: 3 }).status === 'enemy'); EYE2.alike = false; }
// مراجعة Fable بند 4: «واضح» من جزء = ساكت، وواضح على لاعب مقفول على تتبع تاني باين = معلّقة
{ const d = (body, place = 'private') => ({ n: 3000, t: 0, body, place, c: [{ id: 'A', e: [.95, .95, .95], p: [.5, .5, .5], l: [-.1, -.1, -.1] }, { id: 'B', e: [.1, .1, .1], p: [0, 0, 0], l: [-6, -6, -6] }] }), T = WHO.tols.indexOf(WHO.tol);
  EYE2.alike = false; ok('مقفول: واضح من جزء = clear (النهارده)', decide(d(false), WHO, T).v === 'clear');
  EYE2.alike = true; const k = decide(d(false), WHO, T); ok('alike: واضح من جزء = ساكت بأعلى لاعب (من غير pin)', k.v === 'quiet' && k.id === 'A' && k.part, k);
  ok('alike: واضح من جسم كامل = clear', decide(d(true), WHO, T).v === 'clear'); ok('alike: واضح من جزء في العام = clear (ساكت هناك = مش متأكد)', decide(d(false, 'public'), WHO, T).v === 'clear');
  const Bb = new Belief(), ps = (x) => ({ x, y: 100, size: 50, dist: 3 }); Bb.see([{ tid: 1, ...ps(100) }, { tid: 2, ...ps(400) }], 1000); Bb.T.get(2).lock = 'A';
  const v = Bb.judge({ tid: 1, R: { A: {}, B: {} }, d: d(true), k: { v: 'clear', id: 'A' }, place: 'private', now: 1000, old: null, pos: ps(100), pan: () => ({ x: 0, y: 0 }), f: 1000 });
  ok('alike: واضح على A وA مقفول على تتبع تاني باين = معلّقة (busy)', v.status === 'pend' && v.why === 'busy', S(v)); EYE2.alike = false; }
// بند 5: كارت اللوبي (sameOf ≥ 0.6) = twinsOf بالظبط، على أزواج عشوائية
{ EYE2.alike = true; const rnd = (a => () => (a = a * 1664525 + 1013904223 >>> 0) / 4294967296)(3), pal = () => { const c = () => [.3 + .4 * rnd(), rnd() * .2 - .1, rnd() * .2 - .1, 1]; const all = [c(), c()]; return { v: 1, dev: 1, all, up: [all[0]], low: [all[1]], rgb: [[1, 2, 3, 1]], n: 1000, k: 2 }; };
  let bad = 0, yes = 0; for (let i = 0; i < 200; i++) { const A = { pal: pal() }, B = { pal: pal() }, T = twinsOf({ roster: [{ id: 'a', sig: A }, { id: 'b', sig: B }], close: () => ({ down: [] }) }); const tw = T.get('a').has('b'); if (tw) yes++; if (tw !== (sameOf(A, B) >= BEL.alike.mutual)) bad++; }
  ok('كارت اللوبي (sameOf) = twinsOf في 200 زوج عشوائي', bad === 0 && yes > 10 && yes < 190, { bad, yes }); EYE2.alike = false; }
// الاستثناء (الظل «مش معانا/مراية» من قفل تراكم): باللون بس (judge). 'strict' = من غير شبيه ومش من جزء. false = مقفول
{ EYE2.alike = true; const mk = () => { const Bx = new Belief(); Bx.base = Object.assign(new Belief(), { shadow: true, decide: () => ({ status: 'stranger', why: 'keep' }) }); Bx.decide = () => ({ status: 'enemy', id: 'A', why: 'bel' }); return Bx; };
  const q = (tw, part) => ({ tid: 1, R: { A: { tw: new Set(tw ? ['B'] : []) }, B: { tw: new Set(tw ? ['A'] : []) } }, now: 0, k: { v: 'quiet', ...part && { part: true } }, d: { body: !part } });
  ok('الافتراضي strict: A ليه شبيه = معلّقة', mk().judge(q(true, false)).status === 'pend');
  { const Bm3 = mk(); Bm3.base.decide = () => ({ status: 'mirror', why: 'keep' }); ok('الظل مراية = معلّقة (برّه الاستثناء)', Bm3.judge(q(false, false)).status === 'pend'); }
  { const Bm4 = mk(); Bm4.base.decide = () => ({ status: 'stranger', why: 'keep', pin: true }); ok('الظل غريب من pin (مش تراكم) = معلّقة', Bm4.judge(q(false, false)).status === 'pend'); }
  BEL.alike.k0 = true; ok('k0 true (طريق اللون): الظل غريب بقفل تراكم وalike A = A', mk().judge(q(true, true)).status === 'enemy');
  BEL.alike.k0 = 'strict'; ok('strict: A ليه شبيه = معلّقة (تاني)', mk().judge(q(true, false)).status === 'pend'); ok('strict: من جزء = معلّقة', mk().judge(q(false, true)).status === 'pend'); ok('strict: من غير شبيه وكامل = A', mk().judge(q(false, false)).status === 'enemy');
  BEL.alike.k0 = false; ok('k0 false: معلّقة', mk().judge(q(false, false)).status === 'pend'); BEL.alike.k0 = 'strict';
  const Bm2 = mk(); Bm2.base.decide = () => ({ status: 'stranger', why: 'bel' }); ok('الظل غريب من غير قفل تراكم = معلّقة (مش استثناء)', Bm2.judge(q(false, false)).status === 'pend'); EYE2.alike = false; }
// بند 3: اللون off (قصّة صغيرة) مابيحسمش لوحده: صوت 0.9.2 مع off بيتحسب بس لو قفل look
{ EYE2.alike = true; const O = { ...BEL, ...BEL.alike }, d = { n: 50, t: 0, c: [{ id: 'A', e: [0], p: [0], l: [-1] }, { id: 'B', e: [0], p: [0], l: [-1] }] };
  const On = { ...O, n3: id => id === 'A', fresh: true };
  ok('off + صوت 0.9.2، تتبع جديد والمختار ليه حد ≥ .3 = مفيش صوت (حتى بقفل look)', !(colour(d, { v: 'off' }, { status: 'enemy', id: 'A', lock: 'look' }, On).get('A') > 0));
  ok('off + صوت 0.9.2، المختار مالوش حد ≥ .3 = بيتحسب', colour(d, { v: 'off' }, { status: 'enemy', id: 'A', lock: 'place' }, { ...On, n3: () => false }).get('A') > 0);
  ok('off + صوت 0.9.2، التتبع فيه دليل متجمّع = بيتحسب', colour(d, { v: 'off' }, { status: 'enemy', id: 'A', lock: 'place' }, { ...On, fresh: false }).get('A') > 0);
  EYE2.alike = false; ok('مقفول: off + place = بيتحسب (النهارده)', colour(d, { v: 'off' }, { status: 'enemy', id: 'A', lock: 'place' }, BEL).get('A') > 0); }
// base0: المعلّقة بتتعاد بعدين، والظل ساعتها ممكن يكون اتغيّر. الحكم لازم يطابق ظل وقت الطلقة
{ EYE2.alike = true; const Bx = new Belief(); Bx.base = Object.assign(new Belief(), { shadow: true, decide: () => ({ status: 'enemy', id: 'B', why: 'mem' }) }); Bx.decide = () => ({ status: 'enemy', id: 'B', why: 'mem' });
  ok('base0: الظل وقت الطلقة A، ودلوقتي الاتنين B = معلّقة', Bx.judge({ tid: 1, R: {}, now: 0, base0: { status: 'enemy', id: 'A' } }).status === 'pend');
  ok('base0: من غير base0 = B (نفس الظل)', Bx.judge({ tid: 1, R: {}, now: 0 }).status === 'enemy'); EYE2.alike = false; }
// مراجعة الكود (05e6df4): في العام البداية مابتدخلش القفل (NONE بدايته 0.5: مع 8 لاعبين وأكتر كان أي تتبع بيتقفل #none من أول add)
{ for (const n of [8, 12, 17]) { const R = Object.fromEntries(Array.from({ length: n }, (_, i) => ['p' + i, {}])), ps = { x: 1, y: 1, size: 9, dist: 3 }, run = on => { EYE2.alike = on; const Bp = new Belief(); Bp.see([{ tid: 1, ...ps }], 0);
      Bp.judge({ tid: 1, R, d: { n: 3000, t: 0, c: Object.keys(R).map(id => ({ id, e: [.5], p: [1], l: [-1] })) }, k: { v: 'quiet' }, place: 'public', now: 0, old: null, pos: ps, pan: () => ({ x: 0, y: 0 }), f: 1000 }); EYE2.alike = false; return Bp.T.get(1).lock ?? null; };
    const a = run(true), b = run(false); ok(`العام ${n} لاعب: مفيش قفل من أول add، ونفس قفل المنشور`, a == null && a === b, [a, b]); } }
// السقف ×4 لـ«مش لاعب»/«أنا» المتجمّع في الخاص (noCap)
{ const Bc = new Belief(); for (let i = 0; i < 5; i++) Bc.add(1, new Map([['#none', 2]]), i, null, { pr: new Map([['#none', 0]]), priv: true, cap: 4 });
  ok('noCap: «مش لاعب» المتجمّع في الخاص لحد ×4', Math.abs(Bc.T.get(1).L.get('#none') - Math.log(4)) < 1e-9, Bc.T.get(1).L.get('#none')); }
// مراجعة الكود (6a33bd0): دويل خاص بـalike = نفس قفل وحكم المنشور بالحرف على تسلسل فيه غريب
{ const R = { p0: {}, me: { self: true } }, ps = { x: 1, y: 1, size: 9, dist: 3 }, run = on => { EYE2.alike = on; const Bd = new Belief(), out = [];
    for (let i = 0; i < 6; i++) { Bd.see([{ tid: 1, ...ps }], i * 400); const v = Bd.judge({ tid: 1, R, d: { n: 3000, t: 0, c: [{ id: 'p0', e: [.2], p: [1], l: [i < 3 ? -1 : -6] }] }, k: { v: i < 3 ? 'quiet' : 'none' }, place: 'private', now: i * 400, old: null, pos: ps, pan: () => ({ x: 0, y: 0 }), f: 1000 }); out.push((Bd.T.get(1).lock ?? '-') + ':' + v.status); }
    EYE2.alike = false; return out.join(' '); };
  const a = run(true), b = run(false); ok('دويل خاص: alike = المنشور بالحرف (قفل وحكم)', a === b, [a, b]); }
// busy في الخاص بس: في العام «لون واضح» على لاعب مقفول على تتبع تاني = ضربة زي المنشور
{ EYE2.alike = true; const Bb = new Belief(), ps = x => ({ x, y: 100, size: 50, dist: 3 }); Bb.see([{ tid: 1, ...ps(100) }, { tid: 2, ...ps(400) }], 1000); Bb.T.get(2).lock = 'A';
  const v = Bb.judge({ tid: 1, R: { A: { tw: new Set() }, B: { tw: new Set() } }, d: { n: 3000, t: 0, body: true, c: [{ id: 'A', e: [.95], p: [.5], l: [-.1] }, { id: 'B', e: [.1], p: [0], l: [-6] }] }, k: { v: 'clear', id: 'A' }, place: 'public', now: 1000, old: null, pos: ps(100), pan: () => ({ x: 0, y: 0 }), f: 1000 });
  ok('busy في العام = ضربة (زي المنشور)', v.status === 'enemy' && v.id === 'A', S(v)); EYE2.alike = false; }
// oldGate (patch sharp-old): نفس قاعدة coin لحكم 0.9.2 اللي مابيعدّيش على recall
{ const P = c => ({ v: 1, dev: 1, all: [[...c, 1]], up: [[...c, 1]], low: [[...c, 1]], rgb: [[1, 2, 3, 1]], n: 1000, k: 3 }), D = (a, b) => ({ close: () => ({ down: [] }), roster: [{ id: 'A', sig: { pal: P(a) } }, { id: 'B', sig: { pal: P(b) } }] }), h = { status: 'enemy', who: { id: 'A' }, lock: 'look' };
  EYE2.alike = true; ok('oldGate: شبه ≥ .3 = مش متأكد (حتى look)', oldGate(h, D([.6, .2, .1], [.61, .2, .1])).status === 'unsure'); ok('oldGate: مختلفين = زي ما هو', oldGate(h, D([.6, .2, .1], [.5, -.2, .15])) === h);
  ok('oldGate: حكم عدّى على الاعتقاد (why) = زي ما هو', oldGate({ ...h, why: 'keep' }, D([.6, .2, .1], [.61, .2, .1])).status === 'enemy'); EYE2.alike = false; ok('oldGate مقفول = زي ما هو', oldGate(h, D([.6, .2, .1], [.61, .2, .1])) === h); }
// who.shot بيشتغل فعلًا (مش syntax بس): طلقة من غير ألوان بترجع حكم 0.9.2 وبتسجّل ol (كان فيه تعليق في نص السطر شال wearOf)
{ const W = await import('../js/eye/who.js'), old = { status: 'enemy', who: { id: 'A' }, lock: 'look' }; let v, err = null;
  try { v = W.shot(old, {}, { box: { x0: 0, y0: 0, x1: 10, y1: 20 } }, {}, { roster: [{ id: 'A' }], close: () => null, tracks: [] }); } catch (e) { err = e.message; }
  ok('who.shot من غير ألوان: مابيقعش ويرجّع 0.9.2', !err && v?.status === 'enemy', err || v); ok('who.shot: ol اتسجّل', W.last.ol === 'look', W.last.ol); }
// 6-أ (مقفول): الشبه بالمنطقة، والمنطقة من v.Z، وshot بياخد R من roomOf (فيه tw)
{ const W = await import('../js/eye/who.js'), P2 = (u, l) => ({ v: 1, dev: 1, all: [[...u, .5], [...l, .5]], up: [[...u, 1]], low: [[...l, 1]], rgb: [[1, 2, 3, 1]], n: 1000, k: 3 });
  const A = P2([.6, .2, .1], [.2, 0, 0]), B = P2([.6, .2, .1], [.9, .3, .3]);
  ok('alikeZ all = alike', W.alikeZ(A, B) === W.alike(A, B)); ok('mutualZ فوق = 1 وتحت = 0', W.mutualZ(A, B, 'up') === 1 && W.mutualZ(A, B, 'low') === 0, [W.mutualZ(A, B, 'up'), W.mutualZ(A, B, 'low')]);
  ok('mutualZ max = الأعلى', W.mutualZ(A, B, 'max') === 1);
  const v = { Z: Uint8Array.from([1, 1, 1, 1, 1, 1, 1, 1, 1, 2]) }; ok('zoneOf مقفول = all', W.zoneOf(v) === 'all'); ok('zoneOf مفتوح: 90% فوق = up', W.zoneOf(v, { ...BEL.alike, zone: true }) === 'up');
  ok('zoneOf مفتوح: نص ونص = all', W.zoneOf({ Z: Uint8Array.from([1, 2, 1, 2]) }, { ...BEL.alike, zone: true }) === 'all');
  EYE2.alike = true; const D = { close: () => ({ place: 'private', down: [] }), roster: [{ id: 'A', sig: { pal: A } }, { id: 'B', sig: { pal: B } }] };
  ok('twinsOf بالمنطقة: فوق توأم، كله لأ', W.twinsOf(D, .6, 'up').get('A').has('B') && !W.twinsOf(D, .6).get('A').has('B')); EYE2.alike = false; }
// who.shot بألوان: R فيه التوائم (roomOf) لما alike مفتوح، زي recall وseq. قبل كده R من غير tw فالاعتقاد كان بيعامل أي اتنين كتوأم
{ const W = await import('../js/eye/who.js'), Wd = 64, H = 128, px = new Uint8ClampedArray(Wd * H * 4); for (let i = 0; i < Wd * H; i++) px.set(i < Wd * H / 2 ? [200, 40, 40, 255] : [30, 30, 120, 255], i * 4);
  const w = W.sample(px, Wd, H, new Uint8Array(Wd * H).fill(255), 'sel'), P = c => ({ v: 1, dev: 1, all: [[...c, 1]], up: [[...c, 1]], low: [[...c, 1]], rgb: [[1, 2, 3, 1]], n: 1000, k: 3 });
  const roster = [{ id: 'A', sig: { pal: P([.6, .2, .1]) } }, { id: 'B', sig: { pal: P([.61, .2, .1]) } }, { id: 'C', sig: { pal: P([.5, -.2, .15]) } }], box = { x0: 0, y0: 0, x1: Wd, y1: H };
  const det = { roster, close: () => ({ place: 'private', down: [] }), known: () => roster, tracks: [], belief: new Belief(), v: { videoWidth: Wd, videoHeight: H } }, who0 = EYE2.who;
  EYE2.alike = true; EYE2.who = true; W.shot({ status: 'enemy', who: { id: 'A' }, lock: 'place' }, { wear: w, map: { sx: 0, sy: 0, k: 1 }, vh: H, vw: Wd, luma: 100, at: 0 }, { box }, { box }, det);
  const R = W.last.d?.R; ok('who.shot بألوان + alike: R فيه tw من twinsOf (A وB توأم، C لأ)', R?.A?.tw?.has('B') && !R.A.tw.has('C') && R.C?.tw?.size === 0, R && Object.fromEntries(Object.entries(R).map(([k, v]) => [k, [...v.tw || []]])));
  EYE2.alike = false; EYE2.who = who0; }
// المراجع (a2ee2c3): طريقين حكم 0.9.2 بيعدّي فيهم من غير بوابة
{ const W = await import('../js/eye/who.js'), C = await import('../js/eye/coin.js'), P = c => ({ v: 1, dev: 1, all: [[...c, 1]], up: [[...c, 1]], low: [[...c, 1]], rgb: [[1, 2, 3, 1]], n: 1000, k: 3 });
  const tw = [{ id: 'A', sig: { pal: P([.6, .2, .1]) } }, { id: 'B', sig: { pal: P([.61, .2, .1]) } }], ap = [{ id: 'A', sig: { pal: P([.6, .2, .1]) } }, { id: 'B', sig: { pal: P([.5, -.2, .15]) } }];
  const D = (roster, priv = true, x = {}) => ({ roster, close: () => priv ? { place: 'private', down: [] } : null, known: () => roster, tracks: [], ...x }), H = () => ({ status: 'enemy', who: { id: 'A' }, lock: 'look', zone: 'body' });
  // (2) who.shot من غير h.box: كان بيرجّع old زي ما هو وبيدخل give(P.tier) من غير بوابة
  EYE2.alike = true; let v = W.shot(H(), { wear: {} }, {}, {}, D(tw)); ok('who.shot من غير box + توأمين + alike = مش متأكد', v?.status === 'unsure' && v.doubt === 'coin', v);
  v = W.shot(H(), { wear: {} }, {}, {}, D(ap)); ok('who.shot من غير box + مختلفين = الحكم زي ما هو', v?.status === 'enemy');
  EYE2.alike = false; let h = H(); ok('who.shot من غير box + alike مقفول = نفس الحكم بالحرف', W.shot(h, { wear: {} }, {}, {}, D(tw)) === h);
  // (1) gate0: البوابة الخفيفة (coin.js، من غير who.js) لـmain.js لما Sharp لسه ماتحمّلش: نفس حكم who.oldGate
  EYE2.alike = true; for (const [name, d, hh] of [['توأمين خاص', D(tw), H()], ['مختلفين خاص', D(ap), H()], ['توأمين عام', D(tw, false), { ...H(), lock: 'place' }], ['توأمين عام look', D(tw, false), H()], ['why', D(tw), { ...H(), why: 'keep' }], ['ally', D(tw), { ...H(), status: 'ally' }]])
    ok('gate0 = who.oldGate: ' + name, JSON.stringify(C.gate0(hh, d)) === JSON.stringify(W.oldGate(hh, d)), [C.gate0(hh, d), W.oldGate(hh, d)]);
  ok('gate0: ضيف محلي شبه A = مش متأكد (محافظ)', C.gate0(H(), D([tw[0], ap[1]], true, { guests: [{ id: 'g', pal: P([.6, .2, .1]) }] })).status === 'unsure');
  ok('gate0: من غير ألوان في الخاص = مش متأكد (شبه الكل)', C.gate0(H(), D([{ id: 'A' }, { id: 'B' }])).status === 'unsure');
  ok('COIN = BEL.alike (near وmutual)', C.COIN.near === BEL.alike.near && C.COIN.mutual === BEL.alike.mutual);
  // shootGate (main.js:195): cue عادي (Sharp لسه ماتحمّلش) = gate0، وSharp = gateOld بتاعه
  const eye0 = { ...D(tw), cue: { on: false } }; ok('shootGate: cue عادي (من غير gateOld) + توأمين = مش متأكد', C.shootGate(H(), eye0).status === 'unsure');
  let used = 0; const eye1 = { ...D(tw), cue: { gateOld: x => { used++; return x; } } }; C.shootGate(H(), eye1); ok('shootGate: Sharp محمّل = gateOld بتاعه', used === 1);
  EYE2.alike = false; h = H(); ok('gate0 + alike مقفول = نفس الحكم بالحرف', C.gate0(h, D(tw)) === h); ok('gate0(null) = null', C.gate0(null, D(tw)) === null);
  ok('shootGate + alike مقفول = نفس الحكم بالحرف (ومابينادي gateOld)', C.shootGate(h, eye1) === h && used === 1); }
// alike مع who بس: لو /next/ (NEXT_EYE) فيه alike لازم يبقى فيه who
{ const { NEXT_EYE } = await import('../js/next.js'); ok('NEXT_EYE: alike ⇒ who', !NEXT_EYE.includes('alike') || NEXT_EYE.includes('who'), NEXT_EYE); }
console.log(`\n${n - bad}/${n}`); process.exit(bad ? 1 : 0);
