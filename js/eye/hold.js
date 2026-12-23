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
  vwin: 5,       // السرعة المتينة (jitter.md): ميل انحدار على آخر vwin كشف (مكان معوَّض بالجيرو) بدل فرق كشفين، في steady/calm بس. 1 = السلوك القديم بالحرف
  vspan: 400,    // أقدم نقطة في الميل (مللي): الموبايل البطيء مايتأخرش عن الحركة الحقيقية
  vkeep: 500,    // المسار المحفوظ (مللي، ≤ 12 نقطة): يغطّي عمر الماسك (ready 400) عشان الإزاحة من وقته
  jit: .02,      // رعشة الكاشف المتوقعة (نسبة من المقاس): آخر فرق > 3√2 × jit = بداية حركة حقيقية (Fable، jitter.md)
  rearm: 340,    // قرار المدير: الوعد = أول طلقة بس. بعد أي طلقة العلامة بتنزل لـ«شايف» ومفيش طلوع لـ«هتتحسب» قبل rearm من آخر طلقة (الرشّاش بالتشتيت العادي)
  lit: 340,      // قاعدة الواجهة (e/reticle): الطلوع مرة كل lit من آخر طلوع، والنزول فوري
  clean: 400,    // بند 6 (أ): أقدم ماسك نضيف (مسحته على الهدف تحت PIX.fall.blur) يتحكم عليه وقت الهزّة، بإزاحة الجيرو وحركة الهدف
  calm: true,    // بند 10: العلامة بتوعد على ماسك عمره ≤ SHARP.ready − keep والشخص واقف في التتبّع، من غير دليل أحدث (sharp calm)
  spread: 'honor',   // 'honor' (الافتراضي): الوعد المصروف بيتحكم بنقطة العلامة من غير تشتيت. 'cone': العلامة توعد بس لو مخروط التشتيت كله على الجسم، والطلقة بتشتّت عادي (قرار إسلام في التجربة)
  cap: 2,        // الماسك النضيف بس (بند 6أ، مش calm ولا honor): أقصى إزاحة (درجة) بينه وبين مكان العلامة وقت الضغطة (لفّة + حركة الهدف)
  wait: 0,       // (برّه البُنا الأول، بند 6ب) استنا فريم أنضف بعد الضغطة. 0 = مقفول
  tick: 8,
};
const RAD = Math.PI / 180;
// العلامة هتتعرض «هتتحسب» بعد الفريم ده؟ نفس قاعدة js/ui/reticle.js (e/reticle@b0f4e3e) بالحرف: الإطفاء والنزول فوري، والطلوع (لا شيء←شايف←هتتحسب) مرة كل lit (680 في «وميض أقل») من آخر طلوع.
// hot() بتتنده في detect.sure قبل ما الواجهة ترسم، فده توقّع للي هيترسم بنفس القاعدة، مش قراية. القياس (tests/hold.mjs) بيعدّ الكسر على المعروض نفسه بنسخة من قاعدة الواجهة كل فريم
const RANK = { '': 0, seen: 1, count: 2 };
// الميل (بكسل/مللي) لنقط [at, x, y] بأقل مربعات: الرعشة العشوائية بتتلاشى والحركة بتفضل
export function slope(h) { let n = h.length, ta = 0, xa = 0, ya = 0; for (const p of h) { ta += p[0]; xa += p[1]; ya += p[2]; } ta /= n; xa /= n; ya /= n; let tt = 0, tx = 0, ty = 0; for (const p of h) { const d = p[0] - ta; tt += d * d; tx += d * (p[1] - xa); ty += d * (p[2] - ya); } return tt > 0 ? { x: tx / tt, y: ty / tt } : null; }
// المسار: نقط [at, x, y] جوّه vkeep (≤ 12)، والنقطة الجديدة = آخر نقطة + الإزاحة المعوَّضة بالجيرو (d = null: أول مرة، من المكان نفسه)
export function path(prev, at, x, y, d) { const h = prev && d ? prev.filter(p => at - p[0] <= HOLD.vkeep).slice(-11) : [], l = prev && d ? prev[prev.length - 1] : null; h.push(l ? [at, l[1] + d.x, l[2] + d.y] : [at, x, y]); return h; }
// السرعة المتينة: ميل آخر vwin نقطة جوّه vspan، إلا لو آخر فرق أكبر من 3√2 × jit × المقاس (بداية مشي من كشف واحد) وأسرع من الميل. null لو أقل من 3 نقط
export function robust(h, size) {
  const n = h.length, w = h.filter(p => h[n - 1][0] - p[0] <= HOLD.vspan).slice(-HOLD.vwin); if (w.length < 3) return null; const s = slope(w), a = h[n - 2], b = h[n - 1], dt = b[0] - a[0];
  if (dt > 0 && Math.hypot(b[1] - a[1], b[2] - a[2]) > 3 * Math.SQRT2 * HOLD.jit * size) { const v = { x: (b[1] - a[1]) / dt, y: (b[2] - a[2]) / dt, j: 1 }; if (!s || Math.hypot(v.x, v.y) > Math.hypot(s.x, s.y)) return v; }
  return s;
}
// الإزاحة نفسها (مش سرعة × عمر): متوسط آخر 3 أماكن بعد وقت الماسك ناقص متوسط الأماكن حوالين t0 (وقت الماسك)، من غير ما يتداخلوا.
// null (يرجع للقديم) لو المسار مايغطّيش t0، أو مفيش كشفين بعد الكشف اللي جنب الماسك: متوسط متداخل كان بيبلع القفزة (مراجعة 8c2f5d5 بند 1)
export function since(h, t0) {
  if (!h || h.length < 3 || h[0][0] > t0 + 25) return null; const n = h.length; let i = 0; for (let j = 1; j < n; j++) if (Math.abs(h[j][0] - t0) < Math.abs(h[i][0] - t0)) i = j;
  const b0 = Math.max(i + 2, n - 3); if (b0 >= n) return null;
  const m = (a, b) => { let x = 0, y = 0; for (let j = a; j < b; j++) { x += h[j][1]; y += h[j][2]; } return { x: x / (b - a), y: y / (b - a) }; }, A = m(Math.max(0, i - 1), Math.min(i + 2, b0)), B = m(b0, n);
  return { x: B.x - A.x, y: B.y - A.y };
}
// للعين (detect.js follow/see) من غير import ستاتيك: sharp.js بيدّيها det.cue.vpath. [مسار، rv] أو null لو hold مقفول أو vwin ≤ 1
export function vpath(prev, at, x, y, d, size) { if (HOLD.vwin <= 1) return null; const h = path(prev, at, x, y, d); return [h, robust(h, size)]; }
// وعد مصروف (honor): رشّة وقعت على ساتر أو برّه (مش hit) بترجع لحكم نقطة العلامة z() لو هو hit. نقطة العلامة نفسها ساتر أو برّه = الحكم زي ما هو (الوعد مابيقلبش ساتر لإصابة). [الحكم، رجع؟]
export function pick(h, vow, z) { const bad = x => !x || !!x.cover || x.why === 'cover' || !!x.result && x.result !== 'hit';   /* judge الحقيقي: { cover: true, hits: 0 } (pixel.js) */ if (!vow || HOLD.spread === 'cone' || !bad(h)) return [h, false]; const q = z(); return q && !bad(q) ? [q, true] : [h, false]; }
export const rest = () => globalThis.document?.body?.classList.contains('calm') ? 2 * HOLD.rearm : HOLD.rearm;   // «وميض أقل»: الضعف زي lit
export function shown(s, v, t) {
  const U = s.det.shown?.();   // الواجهة لو اتوصّلت (main.js: det.shown = reticle.shown): اللي معروض دلوقتي قبل رسم الفريم ده، والطلوع بنفس القاعدة من آخر طلوع (up لو موجود، وإلا at)
  if (U) { if (!v) return false; if (U.sure === 'count') return true; const up = Math.max(U.up ?? U.at ?? -1e9, s.shotAt ?? -1e9); return t - up >= (globalThis.document?.body?.classList.contains('calm') ? 2 * HOLD.lit : HOLD.lit); }
  const L = s.lit ||= { sure: '', at: 0, up: -1e9 }, u = v ? 'count' : s.det.people?.length ? 'seen' : '', lit = globalThis.document?.body?.classList.contains('calm') ? 2 * HOLD.lit : HOLD.lit;
  if (u !== L.sure) { const up = RANK[u] > RANK[L.sure]; if (!up || t - L.up >= lit) { L.sure = u; L.at = t; if (up) L.up = t; } }
  return L.sure === 'count';
}
// hot() قالت v: لو معروضة، الوعد بيتحفظ (من غير تخصيص: الحلقة متخصّصة مرة)
export function vow(s, v, t) {
  if (!shown(s, v, t)) return false; const P = s.plate, R = s.ring ||= Array.from({ length: HOLD.ring }, () => ({ at: -1e9, P: null, x: 0, y: 0, tid: null, who: null, used: false })), o = s.offInto(P.at, s.hV ||= { x: 0, y: 0 }), q = R[s.ri = ((s.ri ?? -1) + 1) % R.length];
  q.at = t; q.P = P; q.x = P.vw / 2 + o.x; q.y = P.vh / 2 + o.y; q.tid = s.hE?.T?.tid ?? null; q.who = s.det.aim?.who?.id ?? s.det.aim?.ally?.id ?? null; q.used = false; s.vowAt = t; return true;   // التتبّع والهوية اللي اتوعد عليهم (honor بيشترطهم)
}
// وعد ساري للضغطة دي: الأحدث اللي عمره ≤ keep والعلامة دلوقتي على بُعد ≤ deg من مكانه على نفس الماسك
export function kept(s, t, quiet) {
  const R = s.ring; if (!R) return null; let best = null, used = false;
  for (const q of R) { if (!q.P?.box || t - q.at > (s.keepNow?.() ?? HOLD.keep) || t < q.at || best && q.at < best.at) continue; const P = q.P, o = s.offInto(P.at, s.hK ||= { x: 0, y: 0 }), e = Math.hypot(P.vw / 2 + o.x - q.x, P.vh / 2 + o.y - q.y); if (e <= HOLD.deg * RAD * focalOf(P.vw, P.vh)) { if (q.used) used = true; else best = q; } }
  if (!best && used && !quiet) { const k = s.hs(); k.used = (k.used || 0) + 1; }   // ضغطة على وعد اتصرف قبل كده (آلي): سبب صريح
  return best;
}
// سطر التجربة (trial): أرقام بس. «اتصرفت» = الوعد، «نضيف» = ماسك من قبل الهزّة، «مفيش حكم» = الهزّة من غير دليل كفاية (بند 7)
export function line(s) {
  const v = s.stat.vow || { n: 0, hit: 0 }, k = s.stat.kept || {}, q = (L, p) => { if (!L?.length) return 0; const a = [...L].sort((x, y) => x - y); return Math.round(a[Math.min(a.length - 1, Math.floor(a.length * p))]); }, m = s.stat.sm || [[], []];
  return `، العقد: وعود ${s.stat.vows || 0}، ضغطات بعد وعد ${v.n} (اتصرفت ${k.vow || 0}، اتكسرت ${v.n - v.hit})، وعود مااتصرفتش: اتصرف قبلها ${k.used || 0} والتتبّع ضاع ${k.lost || 0} والهوية ${k.who || 0} واتحرك ${k.moved || 0} والكاشف ساكت ${k.blind || 0} ورشّة ${k.rearm || 0}، الرشّ رجع بالوعد ${k.spr || 0}، الهزّة: نضيف ${k.clean || 0} ومفيش حكم ${k.none || 0}، مسحة الجيرو عند الضغط p50 ${q(m[0], .5)} وp95 ${q(m[0], .95)} وقبلها بـ100 مللي p50 ${q(m[1], .5)} وp95 ${q(m[1], .95)} بكسل`;
}
