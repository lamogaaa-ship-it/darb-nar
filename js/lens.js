// ثوابت العدسة وصورة الكشف. ملف صغير لوحده عشان الصفحة ماتحمّلش MediaPipe إلا لما نحتاجه.
export const LENS = 65 * Math.PI / 180;  // زاوية عدسة الموبايل الأساسية على الضلع الطويل، تقريبية
export const focalOf = (vw, vh) => Math.max(vw, vh) / 2 / Math.tan(LENS / 2);
export const CW = 256;                   // عرض صورة الكشف
