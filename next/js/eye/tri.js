// «الصوت التالت» (المسار أ، EYE2.tri): الإصابة المتسامحة (PIX.tri.on من pair/zoom/aim) مابتتحسبش غير لو DeepLab-v3 شايف person ≥ PIX.tri.min على القرص،
// على نفس قصّة الصندوق بتاعة الماسكين (bodyCut، من الكادر قبل التفتيح)، زي سبر مكتب القياس (tools/eye-deeplab.py وeye-dl.mjs، aim-curve 5 و6).
// كسول: judge بيرجّع { tri: 'ask' } بس لو مفيش ولا نقطة إصابة دقيقة، فالطلقة الدقيقة مابتستناش ولا مللي. هنا بنسأل worker العين (القصّة متشالة هناك بـP.tid) ونعيد settle.
// كل طلقات نفس الـplate بتستنى نفس السؤال (P.triP): سؤال واحد وخريطة واحدة. settle بعد الرد لو رمى = done(null) (الطلقة مابتتعلّقش)
// من غير تالت (light، الموديل مش متركّب أو محظور أو نايم، مهلة، غلط): P.tri = false، فـpair زي النهارده وzoom/aim لأ (= pp). السبب في P.ext.tri.why: tri / tri-late / tri-off. أرقام بس، مفيش صورة بتطلع
import { PIX } from './pix.js';
import { disc, triR } from './pixel.js';
const ask = async (cue, P, st) => {
  st.ask++; const t = performance.now(); let r = null; try { r = await cue.det.ask({ t: 'sharp', triOf: P.tid, wait: PIX.tri.wait }, [], PIX.tri.wait + 40, 'tri stuck'); } catch { r = { tri: false, why: 'tri-late' }; }
  const ok = r?.tri instanceof Uint8Array, ms = Math.round(performance.now() - t); P.tri = ok ? r.tri : false; P.triWhy = ok ? null : r?.why || 'tri-off';
  st.ms.push(ms); if (st.ms.length > 300) st.ms.shift(); P.triLog = { ms, nn: r?.ms ?? null, ...r?.off && { off: r.off }, ...P.warm && { warm: 1 } };  /* warm: الـplate تسخين (للخام) */ P.ext = { ...P.ext, tri: P.triLog };   // نفس الأوبجكت اللي triGate بيكمّله (path, v, why)
};
export async function triAsk(cue, s, P) {
  const st = triStat(cue);
  await (P.triP ||= ask(cue, P, st));
  try {
    if (P.tri && P.triLog.at == null) { const X = P.vw / 2 + s.o.x + s.pts[0].x, Y = P.vh / 2 + s.o.y + s.pts[0].y; const v = d => Math.round(disc(P.tri, P.map, X, Y, d) * 100) / 100; Object.assign(P.triLog, { at: v(s.r), p15: v(triR(P, .15)), p25: v(triR(P, .25)) }); }   // قيمة التالت على أول نقطة لأول طلقة: at قرص الطلقة، وp15/p25 القرصين المرشّحين (A وB)، حتى لو الحكم اتحدد من طريق تاني (للإعادة offline ومقارنة السبر)
    cue.settle(s, P);
  } catch (e) { console.warn(e); s.done(null); return; }
  if (P.warm) st.warm++;   // طلقة سألت على plate تسخين (مع fast دي الأغلبية)
  const why = P.triLog.why; if (why === 'tri-late') st.late++; else if (why === 'tri-off') { st.off++; if (P.triLog.off === 'nap') st.nap++; else if (P.triLog.off === 'gone') st.gone++; } else if (why === 'tri') st.no++; else st.yes++;
}
const triStat = cue => cue.stat.tri ||= { ask: 0, yes: 0, no: 0, late: 0, off: 0, nap: 0, gone: 0, warm: 0, ms: [] };
// لسطر التجربة: «التالت: سأل، وافق، رفض، اتأخر، مش موجود، زمن p50/p95»
export function triLine(st) { if (!st) return ''; const L = [...st.ms].sort((a, b) => a - b), q = p => L.length ? L[Math.min(L.length - 1, Math.floor(L.length * p))] : '-'; return `، التالت: سأل ${st.ask} وافق ${st.yes} رفض ${st.no} اتأخر ${st.late} مش موجود ${st.off} (نايم ${st.nap || 0} قصّة راحت ${st.gone || 0}) تسخين ${st.warm || 0}، p50 ${q(.5)} وp95 ${q(.95)} مللي`; }
