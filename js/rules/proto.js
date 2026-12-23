// رقم بروتوكول الغرف. أي تغيير في معنى رسالة أو حقل إجباري يرفع الرقم.
// 0.4 ماكانتش بتبعت v خالص، فبتترفض من غير ما تعلّق الغرفة.
export const PROTO = 6;
// PROTO 7 (هـ4 وهـ8، js/rules/two.js): الشهادة والحكم من الطرفين وألوان الضيف. بيتفتح بس لو net7 (EYE2.sense أو EYE2.two) في net.js، يعني نسخة التجربة /next/.
// مقفول = 6 بالحرف. 6 و7 مايدخلوش غرفة واحدة: الرفض بـfull {why:'version', v}
export const PROTO7 = 7;
export const protoOf = on => on ? PROTO7 : PROTO;
export const VERSION_WHY = 'version';
export const helloOk = (m, v = PROTO) => !!m && Number.isInteger(m.v) && m.v === v;
