// رقم بروتوكول الغرف. أي تغيير في معنى رسالة أو حقل إجباري يرفع الرقم.
// 0.4 ماكانتش بتبعت v خالص، فبتترفض من غير ما تعلّق الغرفة.
export const PROTO = 6;
export const VERSION_WHY = 'version';
export const helloOk = m => !!m && Number.isInteger(m.v) && m.v === PROTO;
