// حكم الضرب في الرشّة (SHIP 3.3، مراجعة 2): الانتشار اللي كل طلقة بتاخده لازم يفضل زي 0.9.2 بالحرف في الوضع الافتراضي (BLOOM.holdMs = 0).
// اللفة القديمة منسوخة من 450abda:js/main.js (سطر 163 و465) قصاد اللفة الجديدة اللي بتقرا من js/cone.js وjs/weapons.js، لرشّة 30 طلقة لكل سلاح على خطوة فريم 16.7 و33 و50 مللي.
// FIRE.acc (s17): على false لازم = القديم بالحرف، وعلى true على 60 فريم = القديم للأسلحة اللي فترتها مضاعف صحيح للفريم.
// وكمان العلامة: اللي بتورّيه في آخر فريم قبل الطلقة ≥ الانتشار الحقيقي للطلقة دي، ومش أكبر منه بأكتر من فريم واحد من الـbloom.
// node tests/bloom.mjs        (node بس، مفيش متصفح)
import { WEAPONS, LOOT_GUNS, BLOOM, FIRE } from '../js/weapons.js';
import { spreadOf, fire, autoStep, settle, bloomNext } from '../js/cone.js';
const bad = [], rows = {};
// 450abda:js/main.js بالحرف (الطلقة: الانتشار بالـbloom وبعدين يزيد. الفريم: الطلقة الأوتوماتيك وبعدين النقص)
function old(w, dtMs, n) {
  const S = { bloom: 0, next: 0, ads: false }, out = []; let now = 1000;
  const shoot = now => { if (now < S.next) return; S.next = now + 60000 / w.rpm; const spread = w.spread * (S.ads ? .45 : 1) * (1 + S.bloom); S.bloom = Math.min(w.bloom.max, S.bloom + w.bloom.add); out.push(spread); };
  while (out.length < n) { now += dtMs; const dt = Math.min(.05, dtMs / 1000); shoot(now); S.bloom = Math.max(0, S.bloom - dt * (w.bloom.back || 5)); }
  return out;
}
// اللفة الجديدة: الكود الحقيقي من js/cone.js (fire، autoStep، settle، bloomNext) زي main.js frame. الأوتوماتيك ماسك الزرار، والنص آلي ضغطة كل فريم.
// ومعاها اللي العلامة بتورّيه آخر الفريم (bloomNext)
function now2(w, dtMs, n) {
  const S = { bloom: 0, next: 0, ads: false, hold: true }, out = [], shown = []; let now = 1000, view = 0;
  const shoot = (now, chain) => { const sp = fire(S, w, now, chain, S.ads); if (sp == null) return false; out.push(sp); shown.push(view); return true; };
  while (out.length < n) { now += dtMs; const dt = Math.min(.05, dtMs / 1000); if (w.auto) autoStep(S, w, now, shoot); else shoot(now, false); settle(S, w, now, dt); view = spreadOf(w, S.ads, bloomNext(S, w, now, dt)); }
  return { out, shown };
}
// FIRE.acc = false لازم = 0.9.2 بالحرف على أي خطوة فريم. وFIRE.acc = true على 60 فريم = القديم للأسلحة اللي فترتها مضاعف صحيح للفريم (100ms = 6 فريمات)
const whole = w => Math.abs(60000 / w.rpm / (1000 / 60) - Math.round(60000 / w.rpm / (1000 / 60))) < 1e-6;
const ACC = FIRE.acc;
for (const acc of [false, true]) for (const hold of [0, 180]) {
  BLOOM.holdMs = hold; FIRE.acc = acc;
  for (const w of [...WEAPONS, ...LOOT_GUNS]) for (const dt of [1000 / 60, 1000 / 30, 50]) {
    const a = old(w, dt, 30), { out: b, shown } = now2(w, dt, 30), k = `${w.id} ${Math.round(dt)}ms`;
    if (!hold && (!acc || (Math.round(dt) === 17 && whole(w)))) { const d = Math.max(...a.map((v, i) => Math.abs(v - b[i]))); if (d > 1e-9) bad.push(`${k} acc ${acc}: الانتشار اتغيّر عن 0.9.2 بـ${d}`); }
    // العلامة قبل كل طلقة (من التانية): مش أصغر من الطلقة، ومش أكبر منها بأكتر من فريم bloom
    for (let i = 1; i < b.length; i++) { const lo = b[i] - 1e-12, hi = b[i] + w.spread * w.bloom.back * Math.min(.05, dt / 1000) + 1e-12; if (shown[i] < lo || shown[i] > hi) { bad.push(`${k} acc ${acc} hold ${hold}: العلامة ${shown[i].toFixed(5)} والطلقة ${i + 1} ${b[i].toFixed(5)}`); break; } }
    const grow = Math.max(...b) / w.spread; (rows[w.id] ||= {})[`${acc ? 'acc' : 'قديم'} ${hold} ${Math.round(dt)}ms`] = +grow.toFixed(3);
  }
}
BLOOM.holdMs = 0; FIRE.acc = ACC;
console.log('أقصى انتشار في 30 طلقة ÷ الأصلي (holdMs، خطوة الفريم):'); console.table(rows);
console.log(bad.length ? `FAIL ${bad.length}\n` + bad.slice(0, 40).join('\n') : 'PASS bloom'); process.exit(bad.length ? 1 : 0);
