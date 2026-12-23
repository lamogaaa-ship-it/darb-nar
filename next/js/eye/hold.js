// المسار (هـ، WHO_PLAN 11.3، مراجعة Fable design-review.md): العلامة عقد. ورا EYE2.hold (مقفول = sharp.js زي ما هو بالحرف).
// العقد = حكم محفوظ بيتصرف: hot() لما تقول «هتتحسب» والعلامة معروضة كده، الوعد {الماسك P، مكان العلامة عليه، الوقت} بيتحفظ في حلقة ثابتة الحجم.
// الضغطة في خلال keep مللي من وعد، والعلامة دلوقتي (بإزاحة الجيرو) على بُعد deg درجة بالكتير من مكانه على نفس P، ونفس التتبّع والهوية لسه تحت العلامة = إصابة على P نفسه، قبل الرجوع لـ0.8. كل وعد لطلقة واحدة.
// النافذة بالزاوية وللماضي بس: 0.45° = بداية اللازق (0.7°) ناقص المغناطيس (0.25°)، فماتقدرش تحسب لازق ولا بعيد. المنطقة والهوية بتتحسب وقت الضغط.
// الأرقام بداية مننا ومتقاسة في tests/hold.mjs (محاكاة على الماك، مش موبايل).
import { focalOf } from '../lens.js';
export const HOLD = {
  keep: 150,     // عمر الوعد المعروض (مللي)
  deg: .45,      // أبعد العلامة عن مكان الوعد (درجة)
  ring: 8,       // عدد الوعود المحفوظة
  lit: 340,      // المعروض لحد ما reticle.shown() يوصل: الإطفاء فوري، والإشعال بعد lit من آخر تغيير (مسار الواجهة، e/reticle)
  clean: 400,    // بند 6 (أ): أقدم ماسك نضيف (مسحته على الهدف تحت PIX.fall.blur) يتحكم عليه وقت الهزّة، بإزاحة الجيرو وحركة الهدف
  wait: 0,       // (برّه البُنا الأول، بند 6ب) استنا فريم أنضف بعد الضغطة. 0 = مقفول
  tick: 8,
};
const RAD = Math.PI / 180;
// العلامة معروضة «هتتحسب» دلوقتي؟ من الواجهة لو وفّرت det.shown() = { sure, at }، وإلا نفس قاعدتها هنا
export function shown(s, v, t) {
  const u = s.det.shown?.(); if (u) return u.sure === 'count';
  const L = s.lit ||= { on: false, at: -1e9 }; if (v && !L.on && t - L.at >= HOLD.lit) { L.on = true; L.at = t; } else if (!v && L.on) { L.on = false; L.at = t; } return L.on && v;
}
// hot() قالت v: لو معروضة، الوعد بيتحفظ (من غير تخصيص: الحلقة متخصّصة مرة)
export function vow(s, v, t) {
  if (!shown(s, v, t)) return false; const P = s.plate, R = s.ring ||= Array.from({ length: HOLD.ring }, () => ({ at: -1e9, P: null, x: 0, y: 0, tid: null, who: null, used: false })), o = s.offInto(P.at, s.hV ||= { x: 0, y: 0 }), q = R[s.ri = ((s.ri ?? -1) + 1) % R.length];
  q.at = t; q.P = P; q.x = P.vw / 2 + o.x; q.y = P.vh / 2 + o.y; q.tid = s.hE?.T?.tid ?? null; q.who = s.det.aim?.who?.id ?? s.det.aim?.ally?.id ?? null; q.used = false; s.vowAt = t; return true;   // التتبّع والهوية اللي اتوعد عليهم (honor بيشترطهم)
}
// وعد ساري للضغطة دي: الأحدث اللي عمره ≤ keep والعلامة دلوقتي على بُعد ≤ deg من مكانه على نفس الماسك
export function kept(s, t) {
  const R = s.ring; if (!R) return null; let best = null;
  for (const q of R) { if (!q.P?.box || q.used || t - q.at > HOLD.keep || t < q.at || best && q.at < best.at) continue; const P = q.P, o = s.offInto(P.at, s.hK ||= { x: 0, y: 0 }), e = Math.hypot(P.vw / 2 + o.x - q.x, P.vh / 2 + o.y - q.y); if (e <= HOLD.deg * RAD * focalOf(P.vw, P.vh)) best = q; }
  return best;
}
// سطر التجربة (trial): أرقام بس. «اتصرفت» = الوعد، «نضيف» = ماسك من قبل الهزّة، «مفيش حكم» = الهزّة من غير دليل كفاية (بند 7)
export function line(s) {
  const v = s.stat.vow || { n: 0, hit: 0 }, k = s.stat.kept || {}, q = (L, p) => { if (!L?.length) return 0; const a = [...L].sort((x, y) => x - y); return Math.round(a[Math.min(a.length - 1, Math.floor(a.length * p))]); }, m = s.stat.sm || [[], []];
  return `، العقد: وعود ${s.stat.vows || 0}، ضغطات بعد وعد ${v.n} (اتصرفت ${k.vow || 0}، اتكسرت ${v.n - v.hit})، الهزّة: نضيف ${k.clean || 0} ومفيش حكم ${k.none || 0}، مسحة الجيرو عند الضغط p50 ${q(m[0], .5)} وp95 ${q(m[0], .95)} وقبلها بـ100 مللي p50 ${q(m[1], .5)} وp95 ${q(m[1], .95)} بكسل`;
}
