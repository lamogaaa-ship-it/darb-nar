// CAM2.crop (EYE_SPRINT 3-و): كادر الطلقة من غير ما تكلفته تعتمد على دقة الكاميرا، والقصّة الصغيرة من أعلى دقة.
// الكاميرا أعرض من 1280 والمتصفح فيه VideoFrame: { lo: الكادر كله متصغّر لعرض 1280 (المعامل k)، hi: مربع بالدقة الأصلية حوالين العلامة (ضلعه HI × ارتفاع الكادر، عند hx,hy) }،
// والاتنين من VideoFrame واحد (نفس الكادر بالظبط: من غيره lo وhi ممكن ييجوا من كادرين، و79 بكسل فرق في لفّة 90°/ث). غير كده: ImageBitmap للكادر كله زي النهارده بالحرف.
// الإحداثيات كلها فضلت بكسل الكادر الأصلي (vw, vh). بيانات بس (مفيش دوال)، فبتتبعت للعامل بـpostMessage وtransfer.
import { within } from '../lens.js';
export const HI = .5, LO = 1280;
// تمن grab لسطر «انسخ النتيجة» (camRead): المسار (vf: VideoFrame واحد لـlo وhi، full: الكادر كله)، وعدد مرات new VideoFrame رمى (الحكم بيرجع 0.8 زي القديم)، وآخر 64 زمن بالمللي. أرقام بس، مفيش معرّف جهاز
export const GRAB = { vf: 0, full: 0, vffail: 0, ms: [] }; try { globalThis.__camGrab = GRAB; } catch { } /* camera.js بيقراه من هنا من غير import ثابت (أول فتحة من غير frame.js) */
const took = (t0, way) => { GRAB[way]++; GRAB.ms.push(performance.now() - t0); if (GRAB.ms.length > 64) GRAB.ms.shift(); };
// الفحص الذاتي للقصّ (مرة واحدة، لما العين تبدأ وcrop مفتوح). WebKit بيتجاهل مكان القصّة لما المصدر VideoFrame (createImageBitmap بمستطيل وdrawImage بتسع أرقام) وبيرجّع الكادر كله مضغوط من غير أي خطأ.
// مابنخمّنش بنوع المتصفح: كادر صناعي 64×32 كل بكسل فيه بيقول مكانه ← VideoFrame ← القصّة ← قراية الركنين. نفس العيب بيظهر على VideoFrame من لوحة ومن بيانات خام ومن فيديو، وبكل الصيغ (اتقاس على WebKit الماك)
// way: rect = المستطيل سليم · shift = المستطيل معطوب، وبنرسم الكادر كله بإزاحة على لوحة بمقاس القصّة · none = مفيش طريقة اتأكدت، فالكادر كله من <video> زي crop المقفول · null = الفحص لسه ماخلصش (= none لحد ما يخلص)
export const CUT = { way: null, bad: 0, size: 0, run: null };
let CV = null, CX = null;
const WAYS = {
  rect: (fr, m, W, H) => W === m.w && H === m.h ? createImageBitmap(fr, m.sx, m.sy, m.w, m.h) : createImageBitmap(fr, m.sx, m.sy, m.w, m.h, { resizeWidth: W, resizeHeight: H }),
  shift: (fr, m, W, H, vw, vh) => { if (!CV) { CV = new OffscreenCanvas(W, H); CX = CV.getContext('2d', { alpha: false }); } if (CV.width !== W) CV.width = W; if (CV.height !== H) CV.height = H;
    const kx = W / m.w, ky = H / m.h; CX.drawImage(fr, -m.sx * kx, -m.sy * ky, vw * kx, vh * ky); return CV.transferToImageBitmap(); },
};
export const cut = (fr, m, W, H, vw, vh) => WAYS[CUT.way](fr, m, W, H, vw, vh);
export const checkCut = () => CUT.run ||= check().catch(() => 'none').then(w => CUT.way = w);
async function check() {
  if (typeof VideoFrame !== 'function' || typeof OffscreenCanvas !== 'function') return 'none';
  const W = 64, H = 32, C = new OffscreenCanvas(W, H), x = C.getContext('2d'), im = x.createImageData(W, H); for (let i = 0; i < W * H; i++) im.data.set([i % W * 4, (i / W | 0) * 8, 128, 255], i * 4); x.putImageData(im, 0, 0);
  const R = new OffscreenCanvas(32, 16), r = R.getContext('2d', { willReadFrequently: true }), near = (a, b) => Math.abs(a - b) <= 4;   /* 4 بكسل: المضغوط بيبعد 27 */
  const right = async (go, m, w, h) => { let b = null; try { b = await within(Promise.resolve(go()), 1500); if (b.width !== w || b.height !== h) return false; r.clearRect(0, 0, 32, 16); r.drawImage(b, 0, 0);
    return [[0, 0], [w - 1, h - 1]].every(([i, j]) => { const d = r.getImageData(i, j, 1, 1).data; return near(d[0] / 4, m.sx + (i + .5) * m.w / w - .5) && near(d[1] / 8, m.sy + (j + .5) * m.h / h - .5); }); } catch { return false; } finally { b?.close(); } };
  const fr = new VideoFrame(C, { timestamp: 0 }), m = { sx: 32, sy: 8, w: 16, h: 16 };
  try { if (!await right(() => createImageBitmap(fr, { resizeWidth: 32, resizeHeight: 16, resizeQuality: 'medium' }), { sx: 0, sy: 0, w: W, h: H }, 32, 16)) { CUT.bad = 1; return 'none'; }   /* lo */
    for (const way of ['rect', 'shift']) { if (await right(() => WAYS[way](fr, m, 16, 16, W, H), m, 16, 16) && await right(() => WAYS[way](fr, m, 8, 8, W, H), m, 8, 8)) return way; CUT.bad = 1; } return 'none'; } finally { fr.close(); }
}
export const cutSay = () => `القصّ: ${CUT.way === null ? 'لسه مااتفحصش' : CUT.way === 'rect' ? 'سليم' : CUT.way === 'shift' ? 'معطوب، بديل الإزاحة' : CUT.bad ? 'معطوب، بديل الكادر كله' : 'مااتفحصش، بديل الكادر كله'}${CUT.size ? ` (كادر بمقاس مختلف ${CUT.size})` : ''}`;
export async function grab(v) { const t0 = performance.now(), r = await grab1(v); took(t0, r?.lo ? 'vf' : 'full'); return r; }
async function grab1(v) {
  const vw = v.videoWidth, vh = v.videoHeight; if (vw <= LO || typeof VideoFrame !== 'function') return createImageBitmap(v); if (!WAYS[CUT.way]) { checkCut(); return createImageBitmap(v); } // Safari قبل 16.4: الكادر كله زي النهارده
  const s = Math.round(vh * HI), hx = Math.round((vw - s) / 2), hy = Math.round((vh - s) / 2); let fr = null, lo = null, hi = null;
  try { try { fr = new VideoFrame(v); } catch (e) { GRAB.vffail++; throw e; } if (fr.displayWidth && (fr.displayWidth !== vw || fr.displayHeight !== vh)) { CUT.size++; return createImageBitmap(v); }   /* كادر ملفوف: القصّة هتطلع من مكان غلط */ lo = await createImageBitmap(fr, { resizeWidth: LO, resizeHeight: Math.round(vh * LO / vw), resizeQuality: 'medium' }); hi = await cut(fr, { sx: hx, sy: hy, w: s, h: s }, s, s, vw, vh); }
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
