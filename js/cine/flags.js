// مفاتيح التسجيل (CINE_PLAN س3، الأقسام 4.1 لـ4.3 و4.6). كلها false = 0.9.1 بالحرف: js/cine/clip.js مابيتحمّلش، ومفيش MediaRecorder ولا captureStream ولا زرار.
// rec: «سجّل» (كليب بأعلى جودة) و«صورة» و«لقطاتك» آخر الماتش. back: آخر 15 ثانية في الخلفية (على q = 2 بس) و«احفظ اللقطة» والقتلات المميزة لوحدها.
// mp4: mp4 حتى برّه Safari لو المتصفح بيدعمه (للتجربة على Android: واتساب مابيقبلش webm).
// للتجربة: ‎?clip=1 (rec وback)، أو ‎?clip=rec، أو ‎?clip=rec,back,mp4. مفتاح مايتفتحش افتراضيًا غير لما يتجرّب على iPhone وAndroid (4.7).
export const CLIP = { rec: false, back: false, mp4: false };
try { const s = new URLSearchParams(location.search).get('clip'); if (s) for (const k of Object.keys(CLIP)) if (s === '1' ? k !== 'mp4' : s.split(',').includes(k)) CLIP[k] = true; } catch { }
export const ON = CLIP.rec || CLIP.back;
