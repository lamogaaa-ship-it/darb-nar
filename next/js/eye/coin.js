// ج-عين «نفس اللبس» (EYE2.alike): مين شبه مين، والضيوف، وقاعدة القرعة لحكم 0.9.2. ملف خفيف (flags وpal بس) عشان main.js يستعمل البوابة (gate0)
// من أول الماتش، حتى لو sharp.js وwho.js لسه ماتحمّلوش أو مش هيتحمّلوا (?pixel=0). who.js بيستورد كل ده وبيدّيه BEL.alike (القيم نفسها، اختبار alike بيتأكد إن COIN = BEL.alike)
import { EYE2 } from './flags.js';
import { validPal, alike, PAL } from './pal.js';
export const COIN = { near: .3, mutual: .6, c3: true, zone: false };
const TW = { key: null, map: null }, TW3 = { key: null, map: null };
// 6-أ (مراجعة Fable بند 6): الشبه بالمنطقة. z: 'all' (اللبس كله، النهارده) أو 'up'/'low' (المنطقة اللي الطلقة شايفاها) أو 'max' (من غير ألوان: الأعلى)
const regOf = (p, z) => (z === 'up' || z === 'low') && p[z]?.length ? p[z] : p.all;
export function alikeZ(A, B, z = 'all') {
  if (z === 'all') return alike(A, B); if (!validPal(A) || !validPal(B)) return 0; if (z === 'max') return Math.max(alike(A, B), alikeZ(A, B, 'up'), alikeZ(A, B, 'low'));
  const a = regOf(A, z), b = regOf(B, z), w = a.reduce((s, c) => s + c[3], 0) || 1; return a.reduce((s, c) => s + (b.some(q => Math.hypot(c[0] - q[0], c[1] - q[1], c[2] - q[2]) < PAL.tol) ? c[3] : 0), 0) / w;
}
export const mutualZ = (A, B, z = 'all') => Math.min(alikeZ(A, B, z), alikeZ(B, A, z));
// الضيوف (هـ3، «صوّر اللي مش بيلعب»، EYE2.alike): det.guests من (د) wearscan = [{ id, guest, sig: { pal } }]، وdet.netGuests = room.guests { [by]: { [g]: pal } }. أرقام بس (validPal)، بتتمسح مع end/close/left.
// بيدخلوا مرشحين «مش لاعب»: لو ضيف بيفسّر أحسن من أي لاعب = ولا واحد (مفيش ضرر)، وبين ضيف ولاعب شبهه نفس المنطقة الميتة
export function guestsOf(det, mu = COIN.mutual) {
  if (!EYE2.alike || !det?.guests && !det?.netGuests) return []; const G = det.guests, loc = !G ? [] : Array.isArray(G) ? G.map(x => x?.sig?.pal ?? x?.pal ?? x) : Object.values(G).flatMap(m => Object.values(m || {}));
  const L = [...loc.filter(validPal), ...netOf(det, mu)];   // guests: قايمة (د) المحلية (wearScan.guestPals: [{ id, pal }])، netGuests: room.guests من الشبكة (PROTO 7) بالحدود
  return L.map((pal, i) => ({ id: '#g' + i, guest: true, sig: { pal } }));
}
// ضيوف الشبكة (بوابة غش: لاعب يبعت «ضيف» ببصمة لبسه هو = توأم = الضربة عليه «مش متأكد» على طول). حزام فوق حزام الحَكَم:
// في الخاص بس، والمرسل by لاعب في الروستر الحالي (أو واقع)، و≤ 2 من كل مرسل و≤ 4 في المجموع، والزيادة بتترمي (الأقدم يفضل: ترتيب الوصول للمرسلين، وg الأصغر). في العام: متجاهَلين
export const GUEST = { per: 2, all: 4 };
function netOf(det, mu = COIN.mutual) {
  const G = det.netGuests, room = G && typeof G === 'object' && !Array.isArray(G) ? det.close?.() : null; if (!room) return [];
  const ok = new Map([...(det.roster || []), ...(room.down || [])].map(r => [r.id, r.sig?.pal])), L = [];
  // ضيف شبه المرسل نفسه = بيترمي (لاعب يبعت بصمة لبسه هو = توأم لنفسه = الضربة عليه «مش متأكد»). ضيف حقيقي شبه المرسل: لاعب تاني يصوّره. المرسل من غير ألوان: ضيوفه بتترمي (مانقدرش نتأكد)
  const self = (P, g) => !validPal(P) || Math.max(alike(P, g), alike(g, P)) >= mu;   // max: ضيف بيغطّي ألوان المرسل وزيادة (اتجاه واحد) مرفوض برضه
  for (const by of Object.keys(G)) { const m = G[by]; if (!ok.has(by) || !m || typeof m !== 'object') continue; let n = 0;
    for (const g of Object.keys(m).sort((a, b) => a - b)) { if (L.length >= GUEST.all) return L; if (n >= GUEST.per) break; if (validPal(m[g]) && !self(ok.get(by), m[g])) { L.push(m[g]); n++; } } }
  return L;
}
export function twinsOf(det, m = COIN.mutual, z = 'all', mu = COIN.mutual) {
  // الضيوف (guestsOf) بنفس مقياس الشبه: ضيف شبه لاعب = توأم (مش «ولا واحد» بثقة). من غير ألوان: في الخاص شبه الكل (محافظ)، وفي العام مش توأم لحد (حكم 0.9.2 زي النهارده، قرار المدير)
  const priv = !!det.close?.(), P = [...det.roster || [], ...det.close?.()?.down || [], ...guestsOf(det, mu)].map(r => [r.id, r.sig?.pal]); if (det.me?.sig) P.push(['me', det.me.sig.pal]);
  const key = (priv ? 'p|' : 'o|') + P.map(([id, p]) => id + (validPal(p) ? ':' + JSON.stringify(p.all) : '-')).join('|');
  const C = m === mu && z === 'all' ? TW : TW3, K = m + '|' + z + '|' + mu + '|' + key; if (C.key === K && C.map) return C.map; const M = new Map(P.map(([id]) => [id, new Set()]));
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const [a, A] = P[i], [b, B] = P[j], ok = validPal(A) && validPal(B);
    if (ok ? mutualZ(A, B, z) >= m : priv) { M.get(a).add(b); M.get(b).add(a); } }
  C.key = K; C.map = M; return M;
}
// ج-عين (EYE2.alike): «مفيش قرعة». look.js among في الخاص بيختار الأعلى درجة من غير فرق (قفل 'place')، وعلى صور ثابتة 38% من الطلقات دي كانت على لاعب غلط (h2-full).
// خاص فيه خصمين أو أكتر، ومفيش قفل ولا آخر مكان، وقفل look.js مش 'look' = «مش متأكد مين» من غير ضرر. الدويل (خصم واحد) زي ما هو
export function coinOf(h, det, o = COIN) {
  if (!EYE2.alike || !h || h.why || h.status !== 'enemy') return false; const room = det.close?.(), id = h.who?.id;
  // الخاص (مراجعة Fable النهائية، البند 1): طلقة من غير ألوان، حكم 0.9.2 لوحده مش دليل حتى بقفل look، لو المختار ليه حد شبهه ≥ near (.3) في الروستر أو الواقعين أو الضيوف.
  //   تحت .3 حكمه زي النهارده (في الثابت 26 ضربة صح من 28). ده بدل «أي روستر فيه خصمين» واستثناء look (غلطتين في المسودة الأولى، اتبنوا في 13e0a75)
  if (room && o.c3) { const n = twinsOf(det, o.near, o.zone ? 'max' : 'all', o.mutual).get(id); return !![...n || []].some(j => j !== 'me'); }
  if (h.lock === 'look') return false; const tw = twinsOf(det, o.mutual, 'all', o.mutual).get(id); if (!tw?.size) return false;   // العام: زي ما كان (توأم ≥ .6، وقفل look بيعدّي)، قرار المدير
  return (det.roster || []).some(r => tw.has(r.id)) || (room?.down || []).some(r => tw.has(r.id));   // التوأم توأم، زميل أو خصم
}
// حكم 0.9.2 اللي بيعدّي من غير recall (sharp.js: give(…,'old') وfire، patch sharp-old): نفس القاعدة
export const doubt = h => ({ ...h, status: 'unsure', who: undefined, ally: undefined, lock: undefined, doubt: 'coin', ...EYE2.two && { guess: h.who?.id ?? h.guess ?? null } });   // guess: أقرب اقتراح للـprobe (iface 4، tell.js)
// الكشّاف (CAM2.torch) وقت كادر at (0 = آخر كشف، اللي حكم 0.9.2 اتبنى عليه): أي قيمة truthy من det.torchLit = مش نور الأوضة (true منوّر، 'mid' انتقال: من إرسال الأمر لحد الرد وشوية). بيرجّع true = لون الكادر مش مفهوم: انتقال، أو منوّر ولسه مفيش نسبة تصحيح (torchfix.js). من غير الكشّاف مفيش الدوال دي = false
const blind = (det, at) => { const f = det?.torchLit ?? det?.torchFix?.lit; if (!f) return false; const t = at || det.at || performance.now(), lit = f(t); return !!lit && (lit === 'mid' || !det.torchFix?.gains(0, t)); };
// حكم 0.9.2 (look.js، بصمة متقرية من الكادر ده) مش دليل على حد وقتها. برّه القاعدة: خاص لاتنين (أي حد قدامي هو الخصم). والنسبة موجودة: 0.9.2 بيفضل زي ما هو (قياس صور، torchalt --wired: لاعب غلط 0 تحت الكشّاف على 1.5 و3 و6 م، وقفله كان بياخد 5..13 من الصح)
export const lampOld = (h, det, at) => { if (!h || h.why || !/^(enemy|ally|down|stranger|mirror)$/.test(h.status) || !blind(det, at)) return false; const room = det.close?.(); return !(room && (det.roster || []).length + (room.down || []).length < 2); };
export const lampDoubt = h => ({ ...doubt({ ...h, who: undefined }), dim: true });   // dim: سبب الواجهة. من غير تخمين (guess): التخمين نفسه من اللون ده
// البوابة لحكم 0.9.2 اللي بيعدّي من غير recall: نفس قاعدة who.coin. o = BEL.alike من who.js (oldGate)، أو COIN لـmain.js قبل ما who.js يتحمّل
export const gate0 = (h, det, o = COIN, at = 0) => lampOld(h, det, at) ? lampDoubt(h) : coinOf(h, det, o) ? doubt(h) : h;
// main.js (طلقة من غير الحكم بالبكسل: الموبايل القديم، أو sharp.js لسه بيتحمّل، أو ?pixel=0): Sharp محمّل = gateOld (بـBEL.alike)، وإلا gate0 هنا. alike مقفول = h زي ما هو
export const shootGate = (h, eye) => !h ? h : lampOld(h, eye) ? lampDoubt(h) : !EYE2.alike ? h : typeof eye?.cue?.gateOld === 'function' ? eye.cue.gateOld(h) : gate0(h, eye);
