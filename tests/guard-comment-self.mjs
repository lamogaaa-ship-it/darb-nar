// اختبار الحارس نفسه: node tests/guard-comment-self.mjs
// لازم يمسك التلات تعليقات اللي بلعت كود فعلًا في 23 ديسمبر (الأول والتاني سطور بالحرف من git، التالت معاد تركيبه من وصف المراجع لأنه اتصلّح قبل الـcommit)،
// ولازم يعدّي 6 تعليقات نثر عربي فيها أقواس وعلامات (سطور بالحرف من الشجرة e358797).
import { bad } from './guard-comment.mjs';
let n = 0; const ok = (name, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', name, v); if (!c) n++; };
const MUST = [
  ['e/wear@17a48f0 who.js:296', "  const G = (await Promise.all(grabs)).filter(Boolean), of = need => palette(G.map(g => pick(g.w, g.map, g.B.box, EYE2.tex ? { ...g.B, ok: true } : g.B, 0, 0, WHO.cap, need))), pal = of(WHO.need);   // ok لخامة ج-عين (texPal لسه مش متوصّل) if (!pal || !sig) return sig;"],
  ['e/alike@d0286e5 who.js:206', "  last.d = null; last.ol = old?.lock ?? null; if (!old || old.why || !h?.box) return old;   // ol: قفل 0.9.2 لكل طلقة، حتى من غير ألوان (القياس، مراجعة Fable بند 8) const src = wearOf(P); if (!src) return recall(old, null, det, h.box, P.at); const t0 = performance.now();   // من غير ألوان: الاعتقاد المخزّن (هـ2) أو 0.9.2"],
  ['e/parts: تعيين بسيط P.ext = ...; (معاد تركيبه)', "  const T = { ...P.ext };   // الصوت التالت: زمن التشغيل والمهلة لكل طلقة (للقياس بس، مش للحكم) P.ext = { ...P.ext, tri: P.triLog };"],
  ['نداء بسيط fn(x); في آخر تعليق', 'let a = 1;   // سبب هنا وبعدين بلع نداء reset(this, a);'],
];
const FINE = [
  "// ومتوصّل طول ما فيه تسجيل واحد على الأقل، وبعدها بيتفصل (مفيش شغل زيادة). مابيغيّرش اللي بيتسمع. null لو السياق لسه ماتعملش. stop() مرة واحدة لكل listen()",
  "// موبايل مابيقدرش يفتح 1080 (NotReadableError/OverconstrainedError) بيرجع لـ720 على 30. tag بيتحط على الـtrack بـopened()",
  "  // الغطا (aLid = 1)",
  "  // فيه موديل طاير ومحتاج update() وrender()",
  "  // القتلة مكان الطلقة بس (من غير رسم على الجسم): نبضة أكبر شوية من ضربة الراس، ومابتعدّيش حلقتها (150*s). العلامة في النص والرقم والوقفة من kill()",
  "  // io من main.js: { fx, cine, eye, anchors, sfx, S, show, home, toast, banner, lobbyUI, forget, heading, aimCam, worldAt, room(), join(code) }",
];
for (const [name, s] of MUST) ok('لازم يتمسك: ' + name, bad(s).length === 1);
FINE.forEach((s, i) => ok('لازم يعدّي: نثر ' + (i + 1), bad(s).length === 0, s.trim().slice(0, 60)));
console.log(n ? 'FAIL ' + n : 'OK الكل'); process.exit(n ? 1 : 0);
