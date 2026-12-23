// نور الموبايل عند الحَكَم: مين ينوّر وإمتى، ومين شافه، والضربة المعلّقة. أرقام بس، والأوقات مدد مش ساعة جهاز.
// كله مقفول طول ما EYE2.beam في js/eye/flags.js مقفول: ولا رسالة ولا حقل زيادة على الشبكة.
import { flag, heading, int, isNum, num, oneOf } from './limits.js';

export const BEAM = { every: 1000, in: 150, ms: 250 };   // نبضة واحدة في الثانية للغرفة كلها، ربع ثانية، وبتبدأ بعد 150 مللي من وصول الرسالة
export const LOCK_MS = 3000, MAX_AGE = 1500, KEEP = 6000;
export const SAFETY = { min: 6, ratio: .7 };              // صمّام الأمان: كشّاف بيتشاف أقل من 70% بيتعامل كأنه مش موجود
const FACING = 60;
const turn = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);

export const litOf = m => ({ lit: flag(m.lit) === true, calm: flag(m.calm) === true });
// مين ينوّر للطالب hd: الحي اللي كشّافه شغّال ومش في دخان. الأولى اللي بوصلته باصّة ناحية الطالب، وبعدها اللي بقاله كتير ماينوّرش
export function pick(p, hd, list, now) {
  const L = list.filter(q => q !== p && q.alive && !q.away && now >= q.hidden && q.lit && !q.dim); if (!L.length) return null;
  const face = q => hd != null && q.sw?.hd != null && turn(q.sw.hd, hd + 180) <= FACING ? 0 : 1;
  return L.sort((a, b) => face(a) - face(b) || (a.beamAt || 0) - (b.beamAt || 0))[0];
}
// رد اللي اتفرّج: شاف النقطة ولا لأ، إزاحتها عن العلامة بالدرجات، قوتها، والتأخير كمدة
export function cleanSaw(m) {
  const slot = int(m.slot, 0, 1e9), ok = flag(m.ok); if (slot === null || ok === null) return null; if (!ok) return { slot, ok };
  const [dx, dy, k, dt] = [num(m.dx, -45, 45), num(m.dy, -45, 45), num(m.k, 0, 1), num(m.dt, 0, 1000)]; return [dx, dy, k, dt].includes(null) ? null : { slot, ok, dx, dy, k, dt };
}
// نتيجة نبضة: حد رد، وحد شافها. بترجع dim الجديدة
export function tally(q, seen) { const b = q.bt ||= { n: 0, ok: 0 }; b.n++; if (seen) b.ok++; return q.dim = b.n >= SAFETY.min && b.ok / b.n < SAFETY.ratio; }
export const median = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : null;

// مين قال إن ده الخصم: النور، لبسه، قاعدة، نوع المكان (غرفة private بس)، أو استمرار التتبع. آخر اتنين مالهمش دعوة بمفتاح النور
export const LOCKS = ['beam', 'look', 'rule', 'place', 'track'], FREE_LOCKS = ['place', 'track'], TWO_LOCKS = ['see', 'mem'];   // TWO_LOCKS: PROTO 7 (two.js بيتحمّل ورا المفتاح بس، فمش مستورد من هنا)
// حقول الضربة المعلّقة. null = الضربة مرفوضة. glow: النور شغّال؟ مقفول: كلام النور (beam وslot وage) بيتتجاهل زي ما كان
// two: PROTO 7 (net7، js/rules/two.js): 'see' و'mem' مسموحين، والضربة المعلّقة بتتقبل من غير النور وعمرها في m.two.age. مقفول = زي ما كان بالحرف
export function cleanLock(m, glow = true, two = false) {
  if (m.lock != null && !oneOf(m.lock, two ? [...LOCKS, ...TWO_LOCKS] : LOCKS)) return null; if (!glow && !two) return { lock: oneOf(m.lock, FREE_LOCKS), slot: null, age: 0 };
  if (m.age != null && (!isNum(m.age) || m.age < 0 || m.age > MAX_AGE)) return null;
  if (!glow) { const lock = oneOf(m.lock, [...FREE_LOCKS, ...TWO_LOCKS]), a = TWO_LOCKS.includes(lock) ? m.two?.age : null; if (a != null && (!isNum(a) || a < 0 || a > MAX_AGE)) return null; return { lock, slot: null, age: a ?? 0 }; }   // العمر من two لـ'see'/'mem' بس: ضربة place/look/track فيها two.age = age 0 زي النهارده (وضع التسجيل مابيغيّرش ضرر)
  return { lock: m.lock ?? null, slot: int(m.slot, 0, 1e9), age: m.age ?? 0 };
}
// نفس الطلقة مرتين: وقت ضربها الفعلي قريب من طلقة اتحسبت. fired: أوقات الطلقات المحسوبة للاعب. late: الضربة معلّقة (age > 0، at = now - age) فهي اللي بتتكرر (جت مباشرة وبعدها معلّقة، أو اتبعتت تاني). المباشرة at بتاعها لحظة الوصول: ضربتين شرعيتين في نفس النبضة at واحد، فمابتترفضش (fireGate هو حد المعدّل)، بس بتتسجّل
export function onceOnly(p, at, gap, late = true) { const f = p.fired ||= []; if (late && f.some(t => Math.abs(t - at) < gap * .5)) return false; f.push(at); if (f.length > 32) f.shift(); return true; }
export const askOf = m => heading(m.hd);
