// انتشار الرشّة مايعتمدش على سرعة الفريم (عدالة بين موبايل ضعيف وسريع في نفس الأوضة). node بس، حتمي.
// بيشغّل حلقة main.js بالكود الحقيقي (js/cone.js autoStep ثم settle كل فريم). قبل s17 كانت طلقة في الفريم بالكتير والـbloom بيقل بـdt المقصوص عند 50 مللي، فكان بيقع.
// 3 ثواني ضرب متواصل بكل سلاح (من غير ذخيرة تخلص) على أنماط فريمات: ثابت 60 و30 و20 و15 و10، وتهنيجات: فريم 120 أو 250 مللي كل نص ثانية وباقي الفريمات 16.7.
// بيطبع: أقصى انتشار ÷ الأصلي (w.spread)، وأقصى انتشار ÷ نفسه على 60 فريم ثابتة، وعدد الطلقات. العيب: النسبة لـ60 فريم > 1.05 في أي حالة (موبايل أبطأ ياخد انتشار أوسع من الأسرع).
// node tests/bloom-fps.mjs   (BASE=1 يطبع الجدول من غير ما يفشل)
import { WEAPONS, LOOT_GUNS, BLOOM } from '../js/weapons.js'; import { fire, autoStep, settle } from '../js/cone.js';
const PAT = { '60': () => 1000 / 60, '30': () => 1000 / 30, '20': () => 50, '15': () => 1000 / 15, '10': () => 100, 'تهنيجة 120': i => i % 30 === 29 ? 120 : 1000 / 60, 'تهنيجة 250': i => i % 30 === 29 ? 250 : 1000 / 60 };
function spray(w, frame, secs = 3) {   // الكود الحقيقي (js/cone.js fire وautoStep وsettle) زي main.js، بعد s17
  const S = { bloom: 0, next: 0, hold: true }; let now = 1000, i = 0, t = 0, max = 0, n = 0;
  const shoot = (at, chain) => { const sp = fire(S, w, at, chain, false); if (sp == null) return false; max = Math.max(max, sp); n++; return true; };
  shoot(now, false); while (t < secs * 1000) { const ms = frame(i++); now += ms; t += ms; const dt = Math.min(.05, ms / 1000); if (w.auto) autoStep(S, w, now, shoot); else shoot(now, false); settle(S, w, now, dt); }
  return { max, n };
}
BLOOM.holdMs = 0; const rows = {}, bad = [];
for (const w of [...WEAPONS, ...LOOT_GUNS]) { const base = spray(w, PAT['60']); for (const [k, f] of Object.entries(PAT)) { const r = spray(w, f), vs = r.max / base.max; (rows[w.id] ||= {})[k] = `${(r.max / w.spread).toFixed(2)}× (${vs.toFixed(2)}) ${r.n}ط`; if (vs > 1.05) bad.push(`${w.id} على «${k}»: أقصى انتشار ${vs.toFixed(3)}× من نفسه على 60 فريم (الأصلي ${(r.max / w.spread).toFixed(2)}×، الطلقات ${r.n} قصاد ${base.n})`); } }
console.log('أقصى انتشار ÷ الأصلي (النسبة لـ60 فريم) عدد الطلقات في 3 ث:'); console.table(rows);
console.log(bad.length ? `${process.env.BASE ? 'INFO' : 'FAIL'} ${bad.length}\n` + bad.join('\n') : 'PASS bloom-fps'); process.exit(bad.length && !process.env.BASE ? 1 : 0);
