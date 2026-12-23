// ألوان اللاعب: الجزء الخفيف اللي اللوبي وبداية الصفحة محتاجينه (EYE2.who). باقي who.js (14KB مضغوط) وbelief.js بيتحمّلوا مع الحكم بالبكسل (sharp.js) مش مع أول الصفحة.
// على نت 400KB/ث (tests/slow.mjs) كل KB في أول الصفحة بيأخّر جاهزية الكشف، لأن ملفات العين بتنزل على نفس الخط.
export const PAL = { tol: .08 };   // القرب بين لونين في Lab (WHO.tol هو نفس الرقم ده)
// ألوان جاية من الشبكة: أرقام بس، بالطول الصح
const color = (a, m) => Array.isArray(a) && a.length === m && a.every(Number.isFinite);
const list = (a, max, m = 4) => Array.isArray(a) && a.length <= max && a.every(c => color(c, m));
export const validPal = p => !!p && typeof p === 'object' && p.v === 1 && Number.isFinite(p.dev) && list(p.all, 5) && p.all.length > 0 && list(p.up, 4) && list(p.low, 4) && list(p.rgb, 4) && p.rgb.every(c => c.slice(0, 3).every(v => v >= 0 && v <= 255)) && Number.isFinite(p.n) && Number.isFinite(p.k);
// اللوبي: ألوان A بتتفسّر بألوان B قد إيه (بوزنها)
export function alike(A, B, tol = PAL.tol) { if (!validPal(A) || !validPal(B)) return 0; return A.all.reduce((s, c) => s + (B.all.some(q => Math.hypot(c[0] - q[0], c[1] - q[1], c[2] - q[2]) < tol) ? c[3] : 0), 0); }
// التصوير في main.js (grab وseal) من غير import ثابت لـwho.js. وقت التصوير (اللوبي) who.js بيكون اتحمّل مع sharp.js (eye.early)، فالـimport بيرجع على طول
const who = () => import('./who.js');
export const grab = (...a) => who().then(m => m.grab(...a));
export const seal = (...a) => who().then(m => m.seal(...a));
