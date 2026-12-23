// الوصلة بعد القطع القصير: الأرقام والمفتاح. القرار نفسه في net.js.
export const MUTE = 4000;         // مفيش ولا نبضة 4 ثواني (النبضة الفاضية كل ثانية): الوصلة مقطوعة
export const AWAY_PLAY = 20000;   // بيستنوه قد إيه في الماتش
export const HOLD_LOBBY = 60000;  // وفي اللوبي اللاعب بيفضل يحاول قد إيه وهو صاحي (بعت الرابط على واتساب ورجع)
export const AWAY_LOBBY = HOLD_LOBBY + MUTE + 1000;   // ومكانه محجوز عند صاحب الغرفة طول المدة دي
export const AWAY_SUM = 60000;    // ومجموع غيابه في الماتش الواحد، عشان القطع مايبقاش مخبأ
export const BACK_SAFE = 1500;    // حماية لحظة الرجوع، لحد ما يشوف قدامه
export const BACK_GAP = 10000, BACK_MAX = 6;   // الحماية دي مرة كل 10 ثواني بالكتير، و6 مرات في الماتش: ماتش 3 دقايق = واحدة كل نص دقيقة، وقطع حقيقي (النت بيقع كل 20 ثانية) مغطّى، وبعدها بيرجع من غير حماية. من غير كده: بوصلة جديدة كل 1.4 ثانية = حماية 1.5 ثانية متجدّدة (AWAY_SUM مابيمسكهاش: غيابه صفر تقريبًا)
// الحماية دي من حقه دلوقتي؟ بتسجّل المنحة (backAt وbackN، بيتصفّروا مع begin). غير كده الرجوع بيحصل عادي من غير درع
export function backGrant(p, now) { if ((p.backAt != null && now - p.backAt < BACK_GAP) || (p.backN || 0) >= BACK_MAX) return false; p.backAt = now; p.backN = (p.backN || 0) + 1; return true; }
export const TRY = 5000, AGAIN = 700;   // كل محاولة رجوع، والفاصل بينهم
export const gapOf = (n, play) => play ? AGAIN : Math.min(5000, AGAIN * 2 ** n);   // في اللوبي المحاولات بتباعد: 0.7 ثم 1.4 ثم 2.8 ثم كل 5 ثواني
// سبب القفل أو الرفض: كود من القايمة دي وبس. bye صاحب الغرفة خرج، away مابيردّش، gone المكان راح
export const WHY = ['bye', 'away', 'gone', 'full', 'playing', 'version'];
// مفتاح سري لكل لاعب، بيعرفه هو والحَكَم بس. من غيره محدش يقدر ياخد مكان حد بمعرّفه (المعرّف بيوصل للكل)
export function newKey() { const a = new Uint8Array(12); globalThis.crypto.getRandomValues(a); return Array.from(a, v => v.toString(16).padStart(2, '0')).join(''); }
export const isKey = k => typeof k === 'string' && /^[0-9a-f]{24}$/.test(k);
export const keyOk = (p, k) => typeof k === 'string' && k.length === 24 && p.key === k;
export const tooLong = (p, now, play) => { const t = now - p.away; return t > (play ? AWAY_PLAY : AWAY_LOBBY) || (play && (p.gone || 0) + t > AWAY_SUM); };
