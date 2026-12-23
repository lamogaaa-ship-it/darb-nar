// ثوابت العدسة وصورة الكشف. ملف صغير لوحده عشان الصفحة ماتحمّلش MediaPipe إلا لما نحتاجه.
export const LENS = 65 * Math.PI / 180;  // زاوية عدسة الموبايل الأساسية على الضلع الطويل، تقريبية
export const focalOf = (vw, vh) => Math.max(vw, vh) / 2 / Math.tan(LENS / 2);
export const CW = 256;                   // عرض صورة الكشف
// مهلة لقطة الكادر (createImageBitmap): وعد مابيخلصش كان بيسيب العين busy للأبد (aud-eye 2). أطول نداء اتقاس 290 مللي (ماك ×4)، فالمهلة 2 ثانية.
// بعدها الوعد بيترفض فالعين بتفك وبتاخد طريقها الاحتياطي، ولو اللقطة وصلت متأخر بتتقفل
export const BMP_MS = 2000;
export const within = (p, ms = BMP_MS) => { let late = false, k; const out = Promise.race([p, new Promise((_, no) => { k = setTimeout(() => { late = true; no(new Error('bitmap stuck')); }, ms); })]); p.then(b => { clearTimeout(k); if (late) b?.close?.(); }, () => clearTimeout(k)); return out; };
