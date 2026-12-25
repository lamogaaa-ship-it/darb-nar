// الوصلة بعد القطع القصير: الأرقام والمفتاح. القرار نفسه في net.js.
export { HOST_SLEEP, KEEP_SIG, LINK } from './servers.js';   // المفتاح مع ICE في ملف واحد: flagbind.js بيربط الاتنين من import واحد، وقايمة ملفات index.html ماتتغيّرش
// وصلة لسه ماقالتش hello عند صاحب الغرفة: حد كلي من الـoffer، و2 لكل معرّف (اللعبة بتفتح وصلة واحدة لكل معرّف)، و40 في المجموع
// 40: الغرفة 8 لاعبين + 2 تصوير، والرجوع 4 محاولات بالكتير في 20 ث وكل واحدة بمعرّف جديد. فلو نت الغرفة كله قطع مفيش لاعب بيطرد لاعب. اللي بيملا بمعرّفات جديدة محتاج أكتر من 40 في وقت دخول لاعب عشان يطرده
export const WAIT_ALL = 20000, MAX_WAIT = 40, PER_PEER = 2, SILENT = 2000;
// مين يمشي لما السقف يتملي: فتحت وساكتة من 2 ث (اللاعب بيقول hello أول ما تفتح)، وبعدها الأقدم اللي مافتحتش، وبعدها الأقدم. o: ساعة الفتح
export const evict = (W, now) => W.find(x => x.o != null && now - x.o > SILENT) || W.find(x => x.o == null) || W[0];
// سطر التشخيص: أنواع من القوايم دي بس. أي حاجة تانية (عنوان، رقم) بتبقى «؟»، فمفيش IP يعدّي من هنا
const CAND = ['host', 'srflx', 'prflx', 'relay'], NETP = ['udp', 'tcp', 'tls'], ICES = ['new', 'checking', 'connected', 'completed', 'failed', 'disconnected', 'closed'], of = (v, L) => L.includes(v) ? v : '؟';
// getStats ← «مباشر (host/srflx) udp» أو «relay (relay/srflx) tls»، أو فاضي لو مفيش زوج مختار. WebKit مابيقولش selectedCandidatePairId
export function pathOf(stats) {
  const S = [...stats?.values?.() || []], g = i => S.find(x => x.id === i) || {}, tr = S.find(x => x.type === 'transport' && x.selectedCandidatePairId), p = tr ? g(tr.selectedCandidatePairId) : S.find(x => x.type === 'candidate-pair' && x.state === 'succeeded' && (x.nominated || x.selected)); if (!p?.localCandidateId) return '';
  const l = g(p.localCandidateId), r = g(p.remoteCandidateId), a = of(l.candidateType, CAND), b = of(r.candidateType, CAND); return `${a === 'relay' || b === 'relay' ? 'relay' : 'مباشر'} (${a}/${b}) ${of(a === 'relay' && l.relayProtocol || l.protocol, NETP)}`;
}
export const answered = pc => !!pc?.remoteDescription, linked = pc => ['connected', 'completed'].includes(pc?.iceConnectionState);
export const failLine = pc => `ردّ=${answered(pc) ? 'نعم' : 'لأ'}، ice=${of(pc?.iceConnectionState, ICES)}، مرشّحات=${[...new Set([...String(pc?.localDescription?.sdp || '').matchAll(/ typ (host|srflx|prflx|relay)\b/g)].map(m => m[1]))].join() || 'ولا واحد'}`;
export const MUTE = 4000;         // مفيش ولا نبضة 4 ثواني (النبضة الفاضية كل ثانية): الوصلة مقطوعة
export const AWAY_PLAY = 20000;   // بيستنوه قد إيه في الماتش
export const HOLD_LOBBY = 60000;  // وفي اللوبي اللاعب بيفضل يحاول قد إيه وهو صاحي (بعت الرابط على واتساب ورجع)
export const AWAY_LOBBY = HOLD_LOBBY + MUTE + 1000;   // ومكانه محجوز عند صاحب الغرفة طول المدة دي
export const AWAY_SUM = 60000;    // ومجموع غيابه في الماتش الواحد، عشان القطع مايبقاش مخبأ
// KEEP_SIG: الخارج بيفضل محفوظ عند الحَكَم 5 دقايق (اللي خرج أول الماتش مايدخلش قبل ما يخلص: 180 + 20 إحماء + 4 = 204 ث، والباقي للوبي)، و8 بالكتير والأقدم بيمشي
export const SEAT_MS = 300000, SEAT_MAX = 8, SEAT_EACH = 15000;   // SEAT_EACH: «لسه في الغرفة» بتتكتب كل 15 ث، عشان الـ5 دقايق تبدأ من آخر خروج حتى لو الصفحة اتقفلت فجأة
export const BUSY_EACH = 10000, BUSY_MS = 25000;   // «بيتصوّر دلوقتي»: المصوّر بيجدّدها كل 10 ث، ومن غير تجديد 25 ث (اتنين ضاعوا) بتتمسح
// HOST_SLEEP. HOST_WAIT: الضيف بيستنى صاحب الغرفة قد إيه بعد القطع. SLEPT: صفحة الحَكَم وقفت أكتر من كده = نامت. WAKE_WAIT: بعد الصحيان الماتش بيفضل واقف لحد ما الكل يرجع، وده الحد. WAKE_MIN: وأقل حاجة، عشان ضربات وقت النوم اللي متكوّمة في الوصلة تتساب
// HOLD_SUM: مجموع التجميد في الماتش الواحد (النوم مايبقاش زرار إيقاف). RESOCK: صحي ومحدش خبّط في المدة دي = وصلة سيرفر التعارف ميتة من غير ما تقول، فبتتجدّد
export const HOST_WAIT = 90000, SLEPT = 3000, WAKE_WAIT = 8000, WAKE_MIN = 300, HOLD_SUM = 180000, RESOCK = 1500;
export const BACK_SAFE = 1500;    // حماية لحظة الرجوع، لحد ما يشوف قدامه
export const BACK_GAP = 10000, BACK_MAX = 6;   // الحماية دي مرة كل 10 ثواني بالكتير، و6 مرات في الماتش: ماتش 3 دقايق = واحدة كل نص دقيقة، وقطع حقيقي (النت بيقع كل 20 ثانية) مغطّى، وبعدها بيرجع من غير حماية. من غير كده: بوصلة جديدة كل 1.4 ثانية = حماية 1.5 ثانية متجدّدة (AWAY_SUM مابيمسكهاش: غيابه صفر تقريبًا)
// الحماية دي من حقه دلوقتي؟ بتسجّل المنحة (backAt وbackN، بيتصفّروا مع begin). غير كده الرجوع بيحصل عادي من غير درع
export function backGrant(p, now) { if ((p.backAt != null && now - p.backAt < BACK_GAP) || (p.backN || 0) >= BACK_MAX) return false; p.backAt = now; p.backN = (p.backN || 0) + 1; return true; }
export const TRY = 5000, AGAIN = 700;   // كل محاولة رجوع، والفاصل بينهم
export const TRY_MAX = 10000;   // LINK.tell: صاحب الغرفة ردّ والطريق لسه بيفتح: وصلته بتفضل عايشة لحد هنا جنب المحاولات اللي بعدها (طريق 6 ث كان بيقع في كلهم). المحاولات نفسها في مواعيدها
export const gapOf = (n, play) => play ? AGAIN : Math.min(5000, AGAIN * 2 ** n);   // في اللوبي المحاولات بتباعد: 0.7 ثم 1.4 ثم 2.8 ثم كل 5 ثواني
// سبب القفل أو الرفض: كود من القايمة دي وبس. bye صاحب الغرفة خرج، away مابيردّش، gone المكان راح
export const WHY = ['bye', 'away', 'gone', 'full', 'playing', 'version'];
// مفتاح سري لكل لاعب، بيعرفه هو والحَكَم بس. من غيره محدش يقدر ياخد مكان حد بمعرّفه (المعرّف بيوصل للكل)
export function newKey() { const a = new Uint8Array(12); globalThis.crypto.getRandomValues(a); return Array.from(a, v => v.toString(16).padStart(2, '0')).join(''); }
export const isKey = k => typeof k === 'string' && /^[0-9a-f]{24}$/.test(k);
export const keyOk = (p, k) => typeof k === 'string' && k.length === 24 && p.key === k;
export const tooLong = (p, now, play) => { const t = now - p.away; return t > (play ? AWAY_PLAY : AWAY_LOBBY) || (play && (p.gone || 0) + t > AWAY_SUM); };
