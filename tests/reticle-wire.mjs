// الربط بين مسار الضرب والعلامة (e/reticle): في js/main.js سطر `if (EYE2.hold) reticle.fired(now)` لازم يتنده مرة واحدة لكل طلقة (جوه shoot، بعد fire(...) وقبل خصم الذخيرة)، وورا EYE2.hold (مقفول = ولا نداء).
// فحص على الشكل (main.js مابيتحمّلش في node)؛ والسلوك نفسه (fired بتنزّل count وبتأخّر الطلوع 340) في tests/reticle-sure.mjs أ8، وفي حالة hold بالمتصفح.
// بيتخطّى لو main.js من غير ربط hold (مفيهوش eye.dimmed === now): الربط بييجي مع patch (هـ) وreticle-main.patch مع بعض.
// node tests/reticle-wire.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8'), bad = [];
const ok = (c, m) => { if (!c) bad.push(m); };
if (!src.includes('eye.dimmed === now')) { console.log('reticle-wire SKIP: main.js من غير ربط hold'); process.exit(0); }
const calls = [...src.matchAll(/reticle\.fired\(/g)];
ok(calls.length === 1, `reticle.fired بتتنده ${calls.length} مرة في main.js (المفروض مرة واحدة في shoot)`);
const a = src.indexOf('function shoot('), b = src.indexOf('\nfunction ', a + 10), body = a < 0 ? '' : src.slice(a, b < 0 ? undefined : b);
ok(a >= 0 && body.includes('reticle.fired('), 'النداء مش جوه shoot()');
const i = body.indexOf('fire(S, w, now, chain, S.ads)'), j = body.indexOf('reticle.fired('), k = body.indexOf('S.ammo[w.id]--');
ok(i >= 0 && j > i && k > j, 'الترتيب غلط: لازم fire(...) ثم reticle.fired ثم S.ammo[w.id]--');
ok(/if \(EYE2\.hold\) reticle\.fired\(/.test(body), 'النداء مش ورا if (EYE2.hold) (مقفول = ولا نداء)');
// سلوكي (من غير DOM): اللف نفسه بيتنفّذ بنفس الشرط، فنتأكد إن الشرط ماينداش مع hold مقفول
let n = 0; const reticle = { fired: () => n++ }, EYE2 = { hold: false };
for (const h of [false, true, true]) { EYE2.hold = h; const line = body.slice(body.indexOf('if (EYE2.hold) reticle.fired('), body.indexOf('S.ammo[w.id]--')); new Function('EYE2', 'reticle', 'now', line)(EYE2, reticle, 5); }
ok(n === 2, `نداء fired مع hold مقفول/مفتوح: ${n} (المفروض 2 من 3 ضغطات: مقفول ولا مرة)`);
if (bad.length) { console.log('FAIL ' + bad.length); for (const m of bad) console.log('  ' + m); process.exit(1); }
console.log('reticle-wire OK');
