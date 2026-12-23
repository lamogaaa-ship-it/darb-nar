// CAM2.crop (EYE_SPRINT 3-و): كادر الطلقة من غير ما تكلفته تعتمد على دقة الكاميرا، والقصّة الصغيرة من أعلى دقة.
// الكاميرا أعرض من 1280 والمتصفح فيه VideoFrame: { lo: الكادر كله متصغّر لعرض 1280 (المعامل k)، hi: مربع بالدقة الأصلية حوالين العلامة (ضلعه HI × ارتفاع الكادر، عند hx,hy) }،
// والاتنين من VideoFrame واحد (نفس الكادر بالظبط: من غيره lo وhi ممكن ييجوا من كادرين، و79 بكسل فرق في لفّة 90°/ث). غير كده: ImageBitmap للكادر كله زي النهارده بالحرف.
// الإحداثيات كلها فضلت بكسل الكادر الأصلي (vw, vh). بيانات بس (مفيش دوال)، فبتتبعت للعامل بـpostMessage وtransfer.
export const HI = .5, LO = 1280;
// تمن grab لسطر «انسخ النتيجة» (camRead): المسار (vf: VideoFrame واحد لـlo وhi، full: الكادر كله)، وعدد مرات new VideoFrame رمى (الحكم بيرجع 0.8 زي القديم)، وآخر 64 زمن بالمللي. أرقام بس، مفيش معرّف جهاز
export const GRAB = { vf: 0, full: 0, vffail: 0, ms: [] }; try { globalThis.__camGrab = GRAB; } catch { } /* camera.js بيقراه من هنا من غير import ثابت (أول فتحة من غير frame.js) */
const took = (t0, way) => { GRAB[way]++; GRAB.ms.push(performance.now() - t0); if (GRAB.ms.length > 64) GRAB.ms.shift(); };
export async function grab(v) { const t0 = performance.now(), r = await grab1(v); took(t0, r?.lo ? 'vf' : 'full'); return r; }
async function grab1(v) {
  const vw = v.videoWidth, vh = v.videoHeight; if (vw <= LO || typeof VideoFrame !== 'function') return createImageBitmap(v); // Safari قبل 16.4: الكادر كله زي النهارده
  const s = Math.round(vh * HI), hx = Math.round((vw - s) / 2), hy = Math.round((vh - s) / 2); let fr = null, lo = null, hi = null;
  try { try { fr = new VideoFrame(v); } catch (e) { GRAB.vffail++; throw e; } lo = await createImageBitmap(fr, { resizeWidth: LO, resizeHeight: Math.round(vh * LO / vw), resizeQuality: 'medium' }); hi = await createImageBitmap(fr, hx, hy, s, s); }
  catch (e) { lo?.close(); hi?.close(); throw e; } finally { fr?.close(); } // غلط = نفس رمية createImageBitmap العادية، ومفيش حاجة تفضل مفتوحة
  // متصفح بيتجاهل resizeWidth: lo بيرجع بالمقاس الكامل. k من المقاس الفعلي، ولو lo مش أصغر = هو الكادر كله زي النهارده (من غير hi)، عشان blit ماتاخدش منطقة غلط من غير خطأ ظاهر
  if (lo.width > LO || lo.width >= vw) { hi.close(); return lo; }
  return { lo, hi, k: lo.width / vw, hx, hy };
}
export const moves = F => F?.lo ? [F.lo, F.hi] : F ? [F] : [];
export const shut = F => { if (!F) return; if (F.lo) { F.lo.close(); F.hi.close(); } else F.close?.(); };
// المصدر مرة واحدة لكل قصّة (sx, sy, w, h بكسل الكادر الأصلي): جوه hi = منه، وإلا من lo. القصّة لو عدّت حدود hi ولو ببكسل بتتاخد كلها من lo (أنعم)، مش نصها من هنا ونصها من هنا.
// padded بتاخد view مرة للقصّة كلها، فشرايط الحافة (بكسل واحد) والجسم من نفس المصدر. hi واسع (نص ارتفاع الكادر) حوالين العلامة، اللي القصص الصغيرة بتبقى عندها.
export const view = (F, sx, sy, w, h) => !F?.lo ? F : sx >= F.hx && sy >= F.hy && sx + w <= F.hx + F.hi.width && sy + h <= F.hy + F.hi.height ? { via: F.hi, k: 1, ox: F.hx, oy: F.hy } : { via: F.lo, k: F.k, ox: 0, oy: 0 };
// drawImage(F, sx, sy, w, h, X, Y, W, H) بإحداثيات الكادر الأصلي. F: ImageBitmap (= drawImage بالحرف)، أو { lo, hi } (بتختار لكل نداء)، أو view.
// أي حد بيرسم من bmp الطلقة جوه العين (padded، room، parts.js عن طريق padded) لازم يعدّي من هنا: tests/camcrop.mjs بيمنع drawImage مباشر على الـbmp.
export function blit(x, F, sx, sy, w, h, X, Y, W, H) {
  if (F.lo) F = view(F, sx, sy, w, h); if (!F.via) return x.drawImage(F, sx, sy, w, h, X, Y, W, H);
  const k = F.k; x.drawImage(F.via, (sx - F.ox) * k, (sy - F.oy) * k, w * k, h * k, X, Y, W, H);
}
