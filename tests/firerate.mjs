// معدل الضرب والانتشار مايعتمدوش على سرعة الفريم (SHIP s17، عدالة بين موبايل قديم وجديد في نفس الأوضة). node بس، حتمي.
// بيشغّل الكود الحقيقي (js/cone.js fire وautoStep وsettle) زي main.js: الضغطة بتطلّع طلقة على طول (fire.down)، وبعدين كل فريم autoStep ثم settle.
// لكل سلاح أوتوماتيك، 3 ثواني ماسك الزرار على 144 و60 و45 و30 و20 و15 و10 فريم ثابت، وتهنيجة 120 و250 مللي كل نص ثانية، وفريمات متذبذبة ببذرة ثابتة:
//  (أ) عدد الطلقات اللي ميعادها في أول 3 ثواني (فريمها، أو ميعادها الاسمي لو طلعت تعويض في فريم بعده) = floor(3000 / الفترة) + 1 بفرق ±1. (ب) الانتشار طلقة بطلقة = نموذج الزمن المتصل (الفترة الاسمية) بفرق ≤1%، وأقصاه ÷ الأصلي ≤1.05.
//  (ج) مفيش أكتر من طلقتين في فريم. (د) بعد وقفة (سيبت الزرار، تعمير، فريم > 250 مللي) مفيش دفعة تعويض: أول طلقة فورية والباقي بالفترة.
// node tests/firerate.mjs     (OLD=1: نفس الجدول بالسلوك القديم FIRE.acc = false، للمقارنة)
import { WEAPONS, LOOT_GUNS, BLOOM, FIRE, bloomReal, damage } from '../js/weapons.js';
import { spreadOf, fire, autoStep, settle } from '../js/cone.js';
if (process.env.OLD) FIRE.acc = false;
BLOOM.holdMs = 0; const bad = [], rows = {}, EPS = 1e-6, say = (ok, m) => { if (!ok) bad.push(m); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const jitter = () => { const a = []; seed = 7; for (let i = 0; i < 2000; i++) a.push(8 + rnd() * 50); return i => a[i % a.length]; };
const PAT = { '144': () => 1000 / 144, '60': () => 1000 / 60, '45': () => 1000 / 45, '30': () => 1000 / 30, '20': () => 50, '15': () => 1000 / 15, '10': () => 100,
  'تهنيجة 120': i => i % 30 === 29 ? 120 : 1000 / 60, 'تهنيجة 250': i => i % 30 === 29 ? 250 : 1000 / 60, 'متذبذب': jitter() };
// محاكاة: frames(i) مللي للفريم i. events: { at: مللي من البداية، hold?: true/false، reload?: مللي }. بيرجّع الطلقات { at: وقت الفريم، sp، frame }
function run(w, frames, ms, events = []) {
  const S = { bloom: 0, next: 0, hold: false, reloading: 0 }, shots = []; let now = 1000, i = 0, rel = 0; const t0 = now, ev = [...events];
  const shoot = (n, chain) => { if (S.reloading) return false; const sp = fire(S, w, n, chain, false); if (sp == null) return false; shots.push({ at: n - t0, t: S.last - t0, sp, frame: i }); return true; };
  const press = n => { S.hold = true; shoot(n, false); };   // main.js fire.down
  press(now);
  while (now - t0 < ms) {
    now += frames(i); i++;
    while (ev.length && ev[0].at <= now - t0) { const e = ev.shift(); if (e.hold === false) S.hold = false; if (e.hold === true) press(t0 + e.at); if (e.reload) { S.reloading = 1; rel = t0 + e.at + e.reload; } }
    if (S.reloading && now >= rel) S.reloading = 0;
    autoStep(S, w, now, shoot); settle(S, w, now, Math.min(.05, frames(i - 1) / 1000));
  }
  return shots;
}
// نموذج الزمن المتصل: الطلقة k عند k × الفترة، والـbloom بيقل بالزمن الحقيقي
function model(w, n) { const I = 60000 / w.rpm, out = []; let b0 = 0; for (let k = 0; k < n; k++) { const b = k ? bloomReal(w, b0, I) : 0; out.push(spreadOf(w, false, b)); b0 = Math.min(w.bloom.max, b + w.bloom.add); } return out; }
const autos = [...WEAPONS, ...LOOT_GUNS].filter(w => w.auto);
for (const w of autos) {
  const I = 60000 / w.rpm, want = Math.floor(3000 / I) + 1;
  for (const [k, f] of Object.entries(PAT)) {
    const s = run(w, f, 3300).filter(x => x.t <= 3000 + EPS), m = model(w, s.length), per = {};
    for (const x of s) per[x.frame] = (per[x.frame] || 0) + 1;
    const most = Math.max(...Object.values(per)), off = Math.max(...s.map((x, j) => Math.abs(x.sp - m[j]) / m[j])), top = Math.max(...s.map(x => x.sp)) / w.spread;
    say(Math.abs(s.length - want) <= 1, `${w.id} «${k}»: ${s.length} طلقة والمفروض ${want}±1`);
    say(off <= .01, `${w.id} «${k}»: الانتشار بعيد عن الزمن المتصل ${(off * 100).toFixed(1)}%`);
    say(top <= 1.05, `${w.id} «${k}»: أقصى انتشار ${top.toFixed(2)}× الأصلي`);
    say(most <= 2, `${w.id} «${k}»: ${most} طلقات في فريم واحد`);
    (rows[w.id] ||= {})[k] = `${s.length} ط ${Math.round(60000 * (s.length - 1) / s[s.length - 1].at)}rpm ${top.toFixed(2)}×`;
  }
  // (د) الوقفات على 60 فريم: أول طلقة بعد الوقفة فورية، والطلقات الخمسة اللي بعدها بالفترة (مفيش اتنين في فريم، ومفيش أقرب من الفترة ناقص فريم)
  const f60 = () => 1000 / 60, after = (s, from, name) => {
    const a = s.filter(x => x.at >= from - EPS).slice(0, 6); if (a.length < 6) return say(false, `${w.id} ${name}: الضرب ماكملش (${a.length})`);
    say(a[0].at - from <= 1000 / 60 + EPS, `${w.id} ${name}: أول طلقة بعد ${(a[0].at - from).toFixed(0)} مللي`);
    for (let j = 1; j < a.length; j++) { say(a[j].frame !== a[j - 1].frame, `${w.id} ${name}: دفعة تعويض (طلقتين في فريم بعد الوقفة)`); say(a[j].at - a[j - 1].at >= I - 1000 / 60 - EPS, `${w.id} ${name}: طلقتين بينهم ${(a[j].at - a[j - 1].at).toFixed(0)} مللي (الفترة ${I.toFixed(0)})`); }
  };
  after(run(w, f60, 2500, [{ at: 1000, hold: false }, { at: 1200, hold: true }]), 1200, 'سيب الزرار 200 مللي');
  after(run(w, f60, 2500, [{ at: 1000, hold: false }, { at: 1000 + I * 1.5, hold: true }]), 1000 + I * 1.5, 'سيب الزرار فترة ونص');
  after(run(w, f60, 4000, [{ at: 800, reload: 1500 }]).filter(x => x.at > 800), 2300, 'تعمير');
  { const fr = i => i === 60 ? 400 : 1000 / 60, s = run(w, fr, 2500), at = 1000 + 400 - 1000 / 60 + 1000 / 60 * 0; after(s, s.find(x => x.frame === 61)?.at ?? at, 'فريم 400 مللي'); say(s.filter(x => x.frame === 61).length === 1, `${w.id} فريم 400 مللي: ${s.filter(x => x.frame === 61).length} طلقات فيه`); }
}
// جدول المعدل الفعلي وزمن القتل (لاعب 100 دم، جسم، 10 متر، من غير درع)، من نفس المحاكاة: قبل = FIRE.acc false، بعد = true. TTK = وقت الطلقة القاتلة من أول طلقة
const ttk = {}, acc0 = FIRE.acc;
for (const w of autos) { const d = damage(w, 'body', 10, 1), n = Math.ceil(100 / d), r = ttk[w.id] = { rpm: w.rpm, 'ضرر': d, 'طلقات': n };
  for (const [acc, tag] of [[false, 'قبل'], [true, 'بعد']]) for (const fps of [60, 30]) { FIRE.acc = acc; const s = run(w, () => 1000 / fps, 3000).filter(x => x.at <= 3000 + EPS); r[`${fps} ${tag} rpm`] = Math.round(60000 * (s.length - 1) / s[s.length - 1].at); r[`TTK ${fps} ${tag}`] = Math.round(s[n - 1].at); } }
FIRE.acc = acc0;
console.log(`FIRE.acc = ${FIRE.acc}. طلقات 3 ث، المعدل الفعلي، أقصى انتشار ÷ الأصلي:`); console.table(rows); console.log('المعدل الفعلي وزمن القتل بالمللي (قبل = طلقة في الفريم بالكتير، فالفترة بتتقرّب لفوق لأقرب فريم):'); console.table(ttk);
console.log(bad.length ? `FAIL ${bad.length}\n` + bad.slice(0, 30).join('\n') : 'PASS firerate'); process.exit(bad.length ? 1 : 0);
