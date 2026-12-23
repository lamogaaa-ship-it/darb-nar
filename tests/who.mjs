// محاكي الأدلة (WHO_PLAN 8، هـ2): سيناريوهات مكتوبة للاستمرار وآخر مكان ومش في مكانين والضربة المعلّقة، على js/eye/belief.js نفسه (اللي who.js بيناديه في اللعبة).
//   node tests/who.mjs
// من غير متصفح ولا صور: الأدلة أرقام (اللون: واضح / ولا واحد / ساكت / بين بين بشبه l، والتتبع بالـtid، والمكان ببكسل الكادر وجيرو محاكي). ده بيثبت القواعد، مش دقة الكشف.
// كل سيناريو: الطلقة الصح بتتحسب على اللاعب الصح، ومفيش طلقة بتتحسب على لاعب غلط، والضعيف عمره ما يقول «مش معانا».
import { Belief, BEL } from '../js/eye/belief.js';
let bad = 0, n = 0, wrong = 0, shots = 0; const ok = (name, c, v = '') => { n++; console.log(c ? 'OK  ' : 'FAIL', name, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
const F = 1000, still = () => ({ x: 0, y: 0 });   // بعد بؤري ببكسل الكادر، وموبايل ثابت (الجيرو بيقول مفيش لفّة)
const deg = a => Math.tan(a * Math.PI / 180) * F;
// الطلقة: لون (k) وأرقام l لكل لاعب. quiet = بين بين، off = مفيش لون (إيد، وش، ضلمة)
const room = (ids, place = 'private', o = {}) => ({ place, R: Object.fromEntries(ids.map(id => [id, { ally: !!o.ally?.includes(id), down: !!o.down?.includes(id) }])) });
const col = (v, id, l = {}) => ({ k: { v, id }, d: { n: v === 'off' ? 80 : 2000, t: 0, c: Object.keys(l).map(id => ({ id, l: [l[id]], e: [.5] })) } });
function shoot(B, r, tid, now, pos, c = col('off'), old = null, want = undefined) {
  const v = B.judge({ ...r, tid, now, pan: (a, b) => still(), f: F, pos, d: c.d, k: c.k, old }); shots++;
  if (want !== undefined && (v.status === 'enemy' || v.status === 'ally') && v.id !== want) wrong++; return v;
}
const at = (a, dist = 3, size = 80) => ({ x: 640 + deg(a), y: 360, size, dist });
const S = (v) => v.status + (v.id ? ':' + v.id : '') + '/' + v.why;

// 1) طلّة من ورا باب: A اتعرّف وهو باين (لون واضح)، استخبى، وبعد ثانية ونص إيده بانت جنب الباب (تتبع جديد، مفيش لون)
{
  const B = new Belief(), r = room(['A', 'B']); B.see([{ tid: 1, ...at(0) }], 0); let v = shoot(B, r, 1, 100, at(0), col('clear', 'A'), null, 'A'); ok('طلّة: وهو باين، لون واضح = A', v.status === 'enemy' && v.id === 'A', S(v));
  B.see([{ tid: 1, ...at(0) }], 900); B.see([], 1000);
  B.see([{ tid: 2, ...at(6, 3.2) }], 2500); v = shoot(B, r, 2, 2500, at(6, 3.2), col('off'), null, 'A'); ok('طلّة: الإيد بعد 1.5 ثانية على 6° = A (آخر مكان)', v.status === 'enemy' && v.id === 'A' && v.why === 'mem', S(v));
  const C = new Belief(); C.see([{ tid: 1, ...at(0) }], 0); shoot(C, r, 1, 100, at(0), col('clear', 'A')); C.see([], 1000); C.see([{ tid: 2, ...at(25) }], 2500); v = shoot(C, r, 2, 2500, at(25), col('off'), null, 'A'); ok('طلّة بعيد (25°، برّه 15°): معلّقة، مش A ولا B بالقرعة', v.status === 'pend', S(v));
  const D = new Belief(); D.see([{ tid: 1, ...at(0) }], 0); shoot(D, r, 1, 100, at(0), col('clear', 'A')); D.see([], 1000); D.see([{ tid: 2, ...at(5) }], 7500); v = shoot(D, r, 2, 7500, at(5), col('off'), null, 'A'); ok('طلّة بعد 7.5 ثانية (أكتر من 6): الذاكرة خلصت = معلّقة', v.status === 'pend', S(v));
  const E = new Belief(); E.see([{ tid: 1, ...at(0) }], 0); shoot(E, r, 1, 100, at(0), col('clear', 'A')); E.see([], 1000); E.see([{ tid: 2, ...at(5) }], 4500); v = shoot(E, r, 2, 4500, at(5), col('off'), null, 'A'); ok('طلّة بعد 4.5 ثانية: الوزن نازل بس لسه A', v.status === 'enemy' && v.id === 'A', S(v));
  const G = new Belief(); G.see([{ tid: 1, ...at(0) }], 0); shoot(G, r, 1, 100, at(0), col('clear', 'A')); G.see([], 1000); G.see([{ tid: 2, ...at(5, 8) }], 2000); v = shoot(G, r, 2, 2000, at(5, 8), col('off'), null, 'A'); ok('طلّة بس على 8 متر بدل 3: البُعد مش شبهه = معلّقة', v.status === 'pend', S(v));
  // من غير جيرو: مانعرفش الموبايل لفّ قد إيه، فالذاكرة مابتتحسبش
  const H = new Belief(); H.see([{ tid: 1, ...at(0) }], 0); shoot(H, r, 1, 100, at(0), col('clear', 'A')); H.see([], 1000); H.see([{ tid: 2, ...at(5) }], 2000); v = H.judge({ ...r, tid: 2, now: 2000, pan: () => null, f: F, pos: at(5), d: col('off').d, k: col('off').k, old: null }); ok('طلّة من غير جيرو: مفيش ذاكرة = معلّقة', v.status === 'pend', S(v));
  // الموبايل لفّ 20° والشخص فضل مكانه: الإيد على 20° في الكادر الجديد بس على نفس الاتجاه في العالم
  const K = new Belief(); K.see([{ tid: 1, ...at(0) }], 0); shoot(K, r, 1, 100, at(0), col('clear', 'A')); K.see([], 1000); v = K.judge({ ...r, tid: 3, now: 2000, pan: () => ({ x: -deg(20), y: 0 }), f: F, pos: at(-20), d: col('off').d, k: col('off').k, old: null }); ok('طلّة والموبايل لفّ 20°: نفس الاتجاه في العالم = A', v.status === 'enemy' && v.id === 'A', S(v));
}
// 2) اتنين جنب بعض: A وB مقفولين على تتبعين. لون بين بين مايل للغلط مايقلبش القفل، وشخص تالت بينهم مايتحسبش على حد منهم (مش في مكانين)
{
  const B = new Belief(), r = room(['A', 'B']); B.see([{ tid: 1, ...at(-2) }, { tid: 2, ...at(2) }], 0); shoot(B, r, 1, 50, at(-2), col('clear', 'A')); shoot(B, r, 2, 60, at(2), col('clear', 'B'));
  B.see([{ tid: 1, ...at(-2) }, { tid: 2, ...at(2) }], 200); let v = shoot(B, r, 1, 220, at(-2), col('quiet', null, { A: -1.4, B: -1.1 }), null, 'A'); ok('جنب بعض: A مقفول، ولون بين بين مايل لـB = لسه A', v.id === 'A' && v.why === 'keep', S(v));
  v = shoot(B, r, 2, 230, at(2), col('off'), null, 'B'); ok('جنب بعض: B مقفول ومفيش لون (إيده) = B', v.id === 'B', S(v));
  B.see([{ tid: 1, ...at(-2) }, { tid: 2, ...at(2) }, { tid: 3, ...at(0) }], 300); v = shoot(B, r, 3, 310, at(0), col('off')); ok('جنب بعض: شخص تالت بينهم، A وB شايفينهم في مكان تاني = مش هم (معلّقة)', v.status === 'pend', S(v));
  const r3 = room(['A', 'B', 'C']); v = shoot(B, r3, 3, 320, at(0), col('off'), null, 'C'); ok('جنب بعض بـ3 لاعبين: التالت = C (الوحيد اللي مش في مكان تاني)', v.status === 'enemy' && v.id === 'C', S(v));
  // التتبع اتبدّل (اتنين عدّوا جنب بعض): لون واضح جديد بيغلب القفل
  v = shoot(B, r, 1, 400, at(-2), col('clear', 'B')); ok('التتبع اتبدّل: لون واضح جديد (B) بيغلب قفل A', v.id === 'B' && v.why === 'look', S(v));
}
// 3) لاعب قعد: نفس التتبع، الصندوق بقى قصير وفوق النص مستخبي ورا كنبة. مفيش لون كفاية
{
  const B = new Belief(), r = room(['A', 'B']); B.see([{ tid: 7, ...at(1) }], 0); shoot(B, r, 7, 50, at(1), col('clear', 'A'));
  for (let t = 100; t <= 3000; t += 100) B.see([{ tid: 7, ...at(1, 3, 50) }], t); let v = shoot(B, r, 7, 3000, at(1, 3, 50), col('off'), null, 'A'); ok('قعد: بعد 3 ثواني على نفس التتبع = A', v.id === 'A' && v.why === 'keep', S(v));
  v = shoot(B, r, 7, 3010, at(1, 3, 50), col('quiet', null, { A: -2.5, B: -2.3 }), null, 'A'); ok('قعد: لون ضعيف متعادل = لسه A', v.id === 'A', S(v));
}
// 4) غريب معدّي
{
  const B = new Belief(), pub = room(['A', 'B'], 'public'); B.see([{ tid: 9, ...at(3) }], 0); let v = shoot(B, pub, 9, 50, at(3), col('none')); ok('غريب في العام: «ولا واحد» = مش لاعب', v.status === 'stranger', S(v));
  B.see([{ tid: 9, ...at(4) }], 500); v = shoot(B, pub, 9, 520, at(4), col('off'), { status: 'enemy', id: 'A' }); ok('غريب في العام: بعدها بنص ثانية جزء منه بس (مفيش لون)، و0.9.2 قال A = لسه مش لاعب (الاستمرار)', v.status === 'stranger', S(v));
  const P = new Belief(), pr = room(['A', 'B']); P.see([{ tid: 4, ...at(-6) }], 0); v = shoot(P, pr, 4, 50, at(-6), col('quiet', null, { A: -2.2, B: -2.2 })); ok('غريب في الخاص، لون متعادل: معلّقة (مفيش ضرر بالقرعة)', v.status === 'pend', S(v));
  v = shoot(P, pr, 4, 80, at(-6), col('none')); ok('غريب في الخاص، لبس كتير مش شبه حد: «مش لاعب» حتى في الخاص', v.status === 'stranger', S(v));
  const Q = new Belief(); Q.see([{ tid: 4, ...at(-6) }], 0); v = shoot(Q, pub, 4, 50, at(-6), col('off'), { status: 'stranger' }); ok('العام: الدليل الضعيف (0.9.2 قال «مش معانا» من غير لون) = مش «مش معانا»', v.status !== 'stranger', S(v));
}
// 5) لاعب قلع الجاكيت: نفس التتبع اتقفل على A بلون واضح، وبعدين لبس كتير مش شبه ألوانه
{
  const B = new Belief(), r = room(['A', 'B']); B.see([{ tid: 3, ...at(0) }], 0); shoot(B, r, 3, 50, at(0), col('clear', 'A'));
  for (let t = 100; t <= 2000; t += 100) B.see([{ tid: 3, ...at(0) }], t); let v = shoot(B, r, 3, 2000, at(0), col('none'), null, 'A'); ok('قلع الجاكيت: «ولا واحد» على تتبع مقفول = لسه A', v.id === 'A' && v.why === 'keep', S(v));
  v = shoot(B, r, 3, 2100, at(0), col('quiet', null, { A: -3, B: -1.5 }), null, 'A'); ok('قلع الجاكيت: لون بين بين مايل لـB = لسه A', v.id === 'A', S(v));
}
// 6) الضربة المعلّقة: متعادلين وقت الطلقة، ولون التسخين حسمها قبل hang = تتحسب، وبعده = «مش متأكد مين»
{
  const B = new Belief(), r = room(['A', 'B']); B.see([{ tid: 5, ...at(0) }], 0); const q = { ...r, tid: 5, now: 100, pan: () => still(), f: F, pos: at(0), ...col('quiet', null, { A: -1.8, B: -1.8 }), old: null };
  let v = B.judge(q); ok('معلّقة: متعادلين = pend', v.status === 'pend', S(v));
  B.judge({ ...q, now: 500, ...col('clear', 'A') }); v = B.judge({ ...q, now: 600, L: v.L }, BEL, false); ok('معلّقة: لون التسخين (واضح A) بعد 400ms = A', v.status === 'enemy' && v.id === 'A', S(v));
  const C = new Belief(); C.see([{ tid: 5, ...at(0) }], 0); let w = C.judge(q); w = C.judge({ ...q, now: 100 + BEL.hang, L: w.L }, BEL, false); ok('معلّقة: مفيش دليل جه في 1200ms = لسه pend (who.again بيحوّلها «مش متأكد مين»)', w.status === 'pend', S(w));
}
// 7) فرق: أعلى خصم قصاد أعلى زميل
{
  const B = new Belief(), r = room(['A', 'B', 'M'], 'private', { ally: ['M'] }); B.see([{ tid: 1, ...at(0) }], 0);
  let v = shoot(B, r, 1, 50, at(0), col('quiet', null, { A: -1.5, B: -2.6, M: -1.55 })); ok('فرق: خصم وزميل قريبين = معلّقة (مفيش ضرر على زميل ولا بالقرعة)', v.status === 'pend', S(v));
  const C = new Belief(); C.see([{ tid: 1, ...at(0) }], 0); v = shoot(C, r, 1, 50, at(0), col('quiet', null, { A: -1.2, B: -2.6, M: -2.4 }), null, 'A'); ok('فرق: الخصم أرجح من الزميل بكتير = A', v.status === 'enemy' && v.id === 'A', S(v));
}
// 8) الذاكرة بتتمسح برّه الماتش
{ const B = new Belief(), r = room(['A', 'B']); B.see([{ tid: 1, ...at(0) }], 0); shoot(B, r, 1, 50, at(0), col('clear', 'A')); B.wipe(); ok('wipe: مفيش تتبع ولا ذاكرة', B.T.size === 0 && B.mem.size === 0); }
// 9) هـ7: لاعب متوقع في حدود 3° (تتبع مقفول أو آخر مكان)، وبعيد عنه لأ
{
  const B = new Belief(), r = room(['A', 'B']), pl = [{ id: 'A' }, { id: 'B' }]; B.see([{ tid: 1, ...at(0) }], 0); shoot(B, r, 1, 50, at(0), col('clear', 'A'));
  const box = { tid: 1, x0: 600, x1: 680, y0: 200, y1: 560 }; let e = B.expected(640 + deg(1.5) + 40, 360, 100, F, [box], pl, 'private', () => still()); ok('هـ7: تتبع مقفول على A، والعلامة على 1.5° من صندوقه = متوقع', e?.id === 'A', e);
  e = B.expected(640 + deg(6) + 40, 360, 100, F, [box], pl, 'private', () => still()); ok('هـ7: 6° من صندوقه = مش متوقع', !e, e);
  const C = new Belief(); C.see([{ tid: 1, ...at(0) }], 0); e = C.expected(640, 360, 100, F, [box], pl, 'private', () => still()); ok('هـ7: تتبع من غير قفل بـلاعبين اتنين (البداية 49%) = مش متوقع', !e, e);
  const D = new Belief(), duel = [{ id: 'A' }]; D.see([{ tid: 1, ...at(0) }], 0); e = D.expected(640, 360, 100, F, [box], duel, 'private', () => still()); ok('هـ7: دويل خاص (أي حد قدامي هو الخصم) = متوقع', e?.id === 'A', e);
  // EYE2.aim لوحده (من غير who): الاعتقاد عمره ما بيشوف تتبع (see) ولا لون، فـ«متوقع» = الدويل الخاص بس
  const N0 = new Belief(); e = N0.expected(640, 360, 100, F, [box], duel, 'private', () => still()); ok('aim لوحده: دويل خاص من غير أي تاريخ = متوقع', e?.id === 'A' && e.by === 'prior', e);
  e = N0.expected(640, 360, 100, F, [box], pl, 'private', () => still()); ok('aim لوحده: لاعبين اتنين من غير تاريخ = مش متوقع', !e, e);
  e = N0.expected(640, 360, 100, F, [box], duel, 'public', () => still()); ok('aim لوحده: دويل في مكان عام = مش متوقع', !e, e);
  B.see([], 2000); e = B.expected(640 + deg(1), 360, 2500, F, [], pl, 'private', () => still()); ok('هـ7: آخر مكان A من 0.5 ثانية على 1° = متوقع', e?.id === 'A' && e.by === 'mem', e);
  e = B.expected(640 + deg(1), 360, 5500, F, [], pl, 'private', () => still()); ok('هـ7: آخر مكان من 3.5 ثانية (أكتر من 3) = مش متوقع', !e, e);
}
ok(`مفيش طلقة على لاعب غلط (${shots} طلقة)`, wrong === 0, wrong);
console.log(`\n${n - bad}/${n}`); process.exit(bad ? 1 : 0);
