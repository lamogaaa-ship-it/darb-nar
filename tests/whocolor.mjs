// ألوان اللاعب (js/eye/who.js، WHO هـ1) من غير متصفح: بكسلات متولّدة بالحساب، والنور بيتغيّر بالضرب والصبغة. node tests/whocolor.mjs
import { WHO, sample, ground, pick, palette, explain, decide, verdict, validPal, alike, kmeans } from '../js/eye/who.js';
let bad = 0; const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const LIN = v => Math.pow(v / 255, 2.2), SRGB = v => Math.max(0, Math.min(255, Math.round(Math.pow(Math.max(0, v), 1 / 2.2) * 255)));
// قصّة 256: خلفية رمادي، وشخص في النص: فوق لون top وتحت لون low. light = [ضرب لكل قناة]. بترجّع px وماسك ونور الأوضة
function scene(top, low, light = [1, 1, 1], seed = 1, bg = [150, 150, 150], noise = 3) {
  const W = 256, H = 256, px = new Uint8ClampedArray(W * H * 4), mask = new Uint8Array(W * H), r = mulberry(seed);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, on = x > 90 && x < 166 && y > 30 && y < 240, c = !on ? bg : y < 130 ? top : low; mask[i] = on ? 255 : 0;
    for (let k = 0; k < 3; k++) px[i * 4 + k] = SRGB(LIN(c[k] + (r() - .5) * 2 * noise) * light[k]); px[i * 4 + 3] = 255;
  }
  // نور الأوضة من نفس الصورة مصغّرة (الخلفية برّه الصندوق)
  const s = 8, w = W / s, h = H / s, d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 4; k++) d[(y * w + x) * 4 + k] = px[((y * s) * W + x * s) * 4 + k];
  return { px, mask, ref: ground(d, w, h, { x0: 90, y0: 30, x1: 166, y1: 240 }, W, H) };
}
const map = { sx: 0, sy: 0, k: 1 }, box = { x0: 90, y0: 30, x1: 166, y1: 240 }, body = { hip: 130 };
const shotOf = (top, low, light, seed, part = box) => { const s = scene(top, low, light, seed), w = sample(s.px, 256, 256, s.mask, 'mul', s.ref); return pick(w, map, part, body); };
const enroll = (top, low) => palette([1, 2, 3, 4].map(i => shotOf(top, low, [1, 1, 1], i)), 7);
const RED = [190, 40, 40], NAVY = [25, 35, 80], BLACK = [12, 12, 14], WHITE = [235, 235, 232], YEL = [220, 190, 40], DENIM = [60, 80, 120];
const A = enroll(RED, DENIM), B = enroll(YEL, BLACK), C = enroll(WHITE, BLACK), D = enroll(BLACK, BLACK);
check('ألوان اللاعب: شكل سليم وأرقام بس', [A, B, C, D].every(validPal) && A.all.length >= 2 && A.rgb.length <= 4, A.all.length);
check('مربعات اللوبي: الأحمر الحقيقي من غير تعديل (في حدود الضوضاء)', A.rgb.some(c => Math.abs(c[0] - 190) < 12 && Math.abs(c[1] - 40) < 12 && Math.abs(c[2] - 40) < 12), A.rgb);
const t = WHO.tols.indexOf(WHO.tol), e = (v, P) => explain(v, P).e[t];
for (const [name, light] of [['نفس النور', [1, 1, 1]], ['دافي وأضلم', [.45 * 1.25, .45, .45 * .7]], ['بارد وأفتح', [1.6 * .85, 1.6, 1.6 * 1.2]], ['ربع النور', [.25 * 1.1, .25, .25 * .9]]]) {
  const v = shotOf(RED, DENIM, light, 9); check(`${name}: نفس اللبس بيتفسّر بألوانه (≥ 80%) ومش بألوان التاني (≤ 20%)`, e(v, A) >= .8 && e(v, B) <= .2, [e(v, A), e(v, B)]);
}
{ const v = shotOf(WHITE, BLACK, [.25, .25, .25], 5), w = shotOf(BLACK, BLACK, [.25, .25, .25], 5); check('أبيض وأسود (محور الرمادي): بيتفرقوا في ربع النور كمان', e(v, C) >= .8 && e(v, D) <= .6 && e(w, D) >= .8, [e(v, C), e(v, D), e(w, D)]); }
{ const v = shotOf(RED, DENIM, [1, 1, 1], 11, { x0: 90, y0: 30, x1: 166, y1: 80 }); check('الجزء الصغير (أول الصدر بس): بيتفسّر بألوان فوق', v.n >= WHO.min && e(v, A) >= .8, [v.n, e(v, A)]); }
check('k-means ثابت: نفس البكسلات = نفس الألوان', JSON.stringify(enroll(RED, DENIM)) === JSON.stringify(A));
check('لبسكم شبه بعض: الأحمر والأحمر أيوه، والأحمر والأصفر لأ', alike(A, enroll(RED, DENIM)) >= .6 && alike(A, B) < .6, [alike(A, B)]);
check('validPal بيرفض الغلط', ![{ ...A, all: [] }, { ...A, rgb: [[300, 0, 0, 1]] }, { ...A, v: 2 }, { ...A, all: [[0, 0, 'x', 1]] }].some(validPal));
check('k-means: أقل من 30 بكسل = مفيش ألوان', kmeans(new Float32Array(60), 5).length === 0);
// القرار: المنطق بحدود الخطة (الحدود المقاسة متجربة تحت)
const TUNED = { ...WHO }; Object.assign(WHO, { rank: 'e', clear: .6, gap: .3, pres: .5, none: .35, pub: 'unsure', priv: 'top', pgap: 0 });
const c = (id, x, p = 1) => ({ id, e: WHO.tols.map(() => x), p: WHO.tols.map(() => p), own: true, good: true });
const dd = (n, L, o = {}) => ({ n, luma: 100, body: false, miss: 0, c: L, t, ...o });
check('واضح: 0.9 قصاد 0.2', decide(dd(2000, [c('a', .9), c('b', .2)])).v === 'clear');
check('قليل (أقل من 150) أو ضلمة: اللون مايتحسبش', decide(dd(100, [c('a', .9), c('b', .1)])).v === 'off' && decide(dd(5000, [c('a', .9)], { luma: 10 })).v === 'off');
check('ولا واحد: لبس كتير ومحدش بيفسّره', decide(dd(5000, [c('a', .1), c('b', .05)])).v === 'none');
check('الدليل الضعيف عمره ما يقول «مش معانا»: لبس قليل، أو لاعب ألوانه ناقصة، أو جاية من موبايل تاني', decide(dd(600, [c('a', .1), c('b', .05)])).v === 'quiet' && decide(dd(5000, [c('a', .1)], { miss: 1 })).v === 'quiet' && decide(dd(5000, [{ ...c('a', .1), own: false }, c('b', .1)])).v === 'quiet');
check('الجسم كله باين: الحضور لازم 50%', decide(dd(5000, [c('a', .9, .3), c('b', .1)], { body: true })).v !== 'clear' && decide(dd(5000, [c('a', .9, .8), c('b', .1)], { body: true })).v === 'clear');
const R = { a: {}, b: {}, me: { self: true } }, D2 = dd(800, [c('a', .5), c('b', .3), c('me', .55)]), k = decide(D2);
check('ساكت في العام = unsure، حتى لو 0.9.2 قال لاعب', k.v === 'quiet' && verdict(k, { status: 'enemy', id: 'a' }, 'public', R, false, D2).status === 'unsure');
check('ساكت في الخاص = أعلى لاعب (مش أنا)، بقفل place', JSON.stringify(verdict(k, { status: 'unsure' }, 'private', R, false, D2)) === JSON.stringify({ status: 'enemy', id: 'a', lock: 'place' }));
check('off في الخاص: حكم 0.9.2، و«مش معانا» بتبقى «مش متأكد»', verdict({ v: 'off' }, { status: 'stranger' }, 'private', R, false, D2).status === 'unsure' && verdict({ v: 'off' }, { status: 'enemy', id: 'b' }, 'private', R, false, D2).id === 'b');
check('واضح على صورتي = مراية، وعلى زميل = ally', verdict({ v: 'clear', id: 'me' }, { status: 'enemy' }, 'private', R, false, D2).status === 'mirror' && verdict({ v: 'clear', id: 'b' }, { status: 'enemy' }, 'private', { ...R, b: { ally: true } }, false, D2).status === 'ally');
check('فرق: الأعلى خصم والزميل قريب منه = unsure', verdict(k, { status: 'enemy' }, 'private', { ...R, b: { ally: true } }, false, D2).status === 'unsure');
{ const T = { ...WHO, pub: 'agree', priv: 'agree', amin: .4 }, Dq = dd(800, [c('a', .5), c('b', .3)]), kq = decide(Dq, T);
  check('agree في العام: 0.9.2 بيفضل لو اللون موافق، وunsure لو مش موافق أو التفسير قليل', verdict(kq, { status: 'enemy', id: 'a' }, 'public', R, false, Dq, T).id === 'a' && verdict(kq, { status: 'enemy', id: 'b' }, 'public', R, false, Dq, T).status === 'unsure' && verdict(kq, { status: 'enemy', id: 'a' }, 'public', R, false, Dq, { ...T, amin: .6 }).status === 'unsure');
  check('agree في الخاص: 0.9.2 سمّى حد تاني = unsure', verdict(kq, { status: 'enemy', id: 'b' }, 'private', R, false, Dq, T).status === 'unsure' && verdict(kq, { status: 'unsure' }, 'private', R, false, Dq, T).id === 'a');
  const Dt = dd(800, [c('a', .5), c('b', .5)]); check('متعادلين: محدش بيتختار بالترتيب', verdict(decide(Dt), { status: 'unsure' }, 'private', R, false, Dt).status === 'unsure'); }
Object.assign(WHO, TUNED);
{ const L = (id, x) => ({ ...c(id, x), l: WHO.tols.map(() => Math.log(x + 1e-4)) }), D1 = dd(2000, [L('a', .9), L('b', .2)]), D0 = dd(5000, [L('a', .05), L('b', .02)]);
  check('الحدود المقاسة (rank l): واضح، وولا واحد، والتعادل unsure', decide(D1).v === 'clear' && decide(D0).v === 'none' && verdict(decide(dd(800, [L('a', .5), L('b', .5)])), { status: 'unsure' }, 'private', R, false, dd(800, [L('a', .5), L('b', .5)])).status === 'unsure'); }
process.exit(bad ? 1 : 0);
