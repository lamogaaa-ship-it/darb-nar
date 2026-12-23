// ألوان اللاعب (WHO_PLAN 3، هـ1): بدل البصمة اللي على شبكة نقط الهيكل، لحد 5 ألوان من بكسلات لبسه نفسها، والمقارنة بـ«كام في المية من اللبس الباين ليه لون عند اللاعب».
// ورا EYE2.who. مقفول = الحكم زي 0.9.2 بالحرف (who.js بيتحمّل بس، ومحدش بيناديه).
// الملف ده حسابات بس، من غير متصفح: نفسه بيشتغل في الـworker (sample) وفي الصفحة (الباقي) وفي node (tests/who/tune.mjs بيعيد القرار من الأرقام).
// الحدود (WHO_PLAN 0): أرقام بس. مفيش جلد ولا شعر (أصناف multiclass، وفي الدرجة الخفيفة دواير حوالين الراس والإيدين). مفيش صورة بتطلع من الجهاز: الألوان بتتبعت جوه البصمة (sig.pal) زي البصمة القديمة، وبتتمسح معاها آخر الماتش (net.js end).
//
// الشكل:  كل بكسل = [a/L، b/L، ¼ log(L ÷ وسيط نور القصّة)] في OKLab، من الكادر الأصلي قبل التفتيح، ومن غير balance(). الغامق قوي والرمادي (نوع اللون ضوضاء) بيتحطوا على محور الرمادي: الفاتح والغامق بس.
// اللاعب: pal = { v, dev, all: [[fa, fb, fl, w] ×5], up: [...×4], low: [...×4], rgb: [[r, g, b, w] ×4], n, k }. all لكل اللبس، وup وlow لو الهيكل قال فين الوسط وقت التصوير. rgb: متوسط البكسلات الحقيقي لكل لون (الكارت في اللوبي)
// الطلقة:  التفسير = كام في المية من بكسلات اللبس الباينة جوه الصندوق قريبة (tol) من لون عند اللاعب. الحضور = كام من ألوان اللاعب (بوزنها) باين، لما الجسم كله باين.
import { EYE2 } from './flags.js';
import { focalOf } from '../lens.js';
import { Belief, BEL } from './belief.js';   // هـ2: الاعتقاد على التتبع (WHO_PLAN 4.1 لـ4.3 والقسم 5)
import { validPal, alike, PAL } from './pal.js'; export { validPal, alike };
let TEXM = null, texLoading = null; const texDist = (v, pal) => TEXM ? TEXM.texDist(v, pal) : (texLoading ||= import('./tex.js').then(m => TEXM = m), null);   // هـ10 (EYE2.tex): مسافة خامة اللبس عن كل لاعب، جوه c.tx   // اللوبي وبداية الصفحة بياخدوهم من pal.js من غير ما ينزّلوا الملف ده
// ?who=1|0 و?aim=1|0 اتنقلوا لـflags.js (eyeWant)، وبيشتغلوا في التدريب والخاص بس

export const WHO = {
  stride: 2,                 // الـworker بياخد بكسل من كل 2×2 من القصّة (256)، فالعدد ×4 = بكسلات القصّة
  cap: 2000,                 // أقصى بكسلات في الحكم الواحد على الصفحة (بالتساوي): الخطأ في النسبة حوالي نقطة
  grey: .08, black: .08, chroma: .025,   // محور الرمادي: نوع اللون (هيبوت a,b ÷ L) أقل من grey، أو هيبوت a,b نفسه أقل من chroma (ضوضاء الغامق)، أو L أقل من black
  floor: .015,               // أقل L في النسبة. 0.05 كانت بتبوّظ الأسود في ربع النور (L بينزل من 0.06 لـ0.04)
  bg: 'mul',                 // الخلفية في بكسل اللبس: 'mul' = صنف 0 من الكبير (الخطة)، 'sel' = الماسك الصغير (need) والكبير بيشيل الشعر والجلد بس. مقاس (h1-mix): زي mul تقريبًا، فمفيش سبب نغيّر
  need: 128, views: [0, 51, 128],   // بكسل اللبس (أصناف الكبير) لازم الماسك الصغير يقول «شخص» بالقدر ده (من 255): الستارة اللازقة في الدراع بتعدّي لبس من غيره. مقاس: 128 أحسن من 0 و51 (h1-full2)
  k: 5, kz: 4, drop: .08,    // ألوان اللاعب: لحد k (وفوق وتحت لحد kz)، واللي أقل من drop بيتشال
  get tol() { return PAL.tol; }, set tol(v) { PAL.tol = v; }, tols: [.08, .1, .12, .15, .18],   // القرب (.08، رقمه في pal.js عشان alike في اللوبي). الخطة .12، والمقاس .08. tols: اللي بيتسجّل للتظبيط (tests/who/tune.mjs)
  min: 150, lots: 1500,      // بكسلات القصّة: أقل من min اللون ساكت. «ولا واحد» محتاج lots
  clear: .55, gap: .3, pres: 0,   // واضح: التفسير، وفرقه عن التاني (rank e)، والحضور لو الجسم كله باين. الخطة .6/.3/.5، والمقاس .55 و0 للحضور
  pub: 'old', priv: 'top', amin: .5,   // ساكت في العام: old = حكم 0.9.2 (و«مش معانا» بتبقى unsure)، قرار المدير لأن الضايع والغريب الاتنين أحسن من 0.9.2. unsure = الخطة (الضايع 75%). agree = 0.9.2 لو اللون موافق وبيفسّر amin (الغريب 3 و5% بس الضايع أوحش). off: زي agree، وحكم 0.9.2 لو اللون off
  rank: 'l', lgap: .5, lmate: .5, pgap: .02, tolL: .2, twGap: 1,   // tolL: سماح الفاتح لوحده ورا EYE2.lum (texpairs: نور المشهد ×0.5/×2 «واضح» 0% ← 78..80%)   // twGap (alike): بين توأمين «واضح» محتاج فرق ×twGap. ×3 كسب على نص الروسترات بس (seq.mjs --half: نص 0 full 11.9←4.8، نص 1 3.9←4.4)، فمقفول (1)   // الترتيب: 'e' بالتفسير (الخطة) أو 'l' بالشبه بأوزان الألوان (المقاس أحسن: الأسود فوق ورمادي تحت مش زي الأسود كله). lgap: فرق واضح، lmate: فرق الخصم عن الزميل، pgap: ساكت في الخاص الأعلى لازم يسبق بالقدر ده
  none: .1,                  // ولا واحد: أعلى تفسير تحت ده، ولبس كتير باين، وكل اللاعبين متصوّرين كويس. الخطة .35، والمقاس .1 (.35 كانت بتقول «مش معانا» على لاعبين في نور مختلف)
  dark: 30,                  // luma القصّة قبل التفتيح: تحتها اللون مابيتحسبش
  head: 1.4, hand: .3, top: .15,   // الدرجة الخفيفة (من غير أصناف): دايرة الراس × نص قطرها، والإيد (من المعصم) × طول الجذع، ومن غير هيكل: أول top من الصندوق
  hip: .52,                  // من غير هيكل وصندوق الشخص كامل: الوسط على النسبة دي من فوق
  wide: 1.25,                // ألوان جاية من موبايل تاني: السماح أوسع، ومابتقولش «ولا واحد»
  enroll: 6000, good: 600,   // أقصى بكسلات في k-means التصوير، وأقل بكسلات لكل لقطة عشان اللاعب يتحسب «متصوّر كويس»
  aim: 'auto',               // هـ7 «ضرب متسامح» (WHO 11.1): 'auto' = متسامح في المكان الخاص ودقيق في العام (الخطة)، 'loose' دايمًا، 'strict' = القاعدة الأساسية دايمًا. det.aimMode بيغلبه (إعداد صاحب الغرفة لما الواجهة والبروتوكول ييجوا)
  h2: true, learn: 400,      // هـ2: القرار من الاعتقاد على التتبع (belief.js) بدل verdict. false = هـ1 بالحرف. learn: ألوان التتبع اللي تحت العلامة بتتحدّث من ماسك التسخين كل كده بالكتير
};
const LIN = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2)), cbrt = Math.cbrt;
export const DEV = Math.floor(Math.random() * 2 ** 30);   // الموبايل ده (رقم عشوائي للجلسة، مش هوية): «الألوان دي أنا اللي صوّرتها؟»

// ---------- الـworker: بكسلات اللبس من القصّة ----------
// px: بكسلات القصّة الأصلية قبل التفتيح (RGBA، W×H). mask: Uint8Array W×H، 128 أو أكتر = لبس (kind 'mul') أو شخص (kind 'sel'). ref: نور الأوضة من ground (أو null = وسيط القصّة)
// بيرجّع { f: [L, a, b] لكل بكسل, xy: مكانه في القصّة, rgb, scene: النور اللي الفاتح والغامق بيتنسب له, kind, s: الخطوة }
export function sample(px, W, H, mask, kind, ref = null, aux = null, s = WHO.stride) {
  let scene = ref; if (!(scene > 0)) { const L0 = []; for (let i = 0; i < W * H; i += 37) { const k = i * 4; L0.push(lab(LIN[px[k]], LIN[px[k + 1]], LIN[px[k + 2]])[0]); } L0.sort((a, b) => a - b); scene = L0[L0.length >> 1]; } scene = Math.max(.05, scene || .05);
  let n = 0; for (let y = 0; y < H; y += s) for (let x = 0; x < W; x += s) if (mask[y * W + x] >= 128) n++;
  const f = new Float32Array(n * 3), xy = new Uint8Array(n * 2), rgb = new Uint8Array(n * 3), q8 = new Uint8Array(n); let j = 0;
  for (let y = 0; y < H; y += s) for (let x = 0; x < W; x += s) {
    if (mask[y * W + x] < 128) continue; const k = (y * W + x) * 4, q = block(px, W, H, x, y, s);   // متوسط المربع (s×s) في الخطي: الضوضاء بتقل للنص
    f[j * 3] = q[0]; f[j * 3 + 1] = q[1]; f[j * 3 + 2] = q[2]; xy[j * 2] = Math.min(255, x); xy[j * 2 + 1] = Math.min(255, y); rgb[j * 3] = px[k]; rgb[j * 3 + 1] = px[k + 1]; rgb[j * 3 + 2] = px[k + 2]; q8[j] = aux ? aux[y * W + x] : 255; j++;
  }
  return { f, xy, rgb, q: q8, n, scene, kind, s, W, H };   // q: الماسك الصغير على نفس البكسل
}
// نور الأوضة: وسيط L للكادر كله (صورة صغيرة) برّه صندوق الشخص. وسيط القصّة كان بيتغيّر مع اللي جواها: قصّة الرجلين كلها بنطلون غامق (0.06 قصاد 0.65 للجسم كله)، والقريب قوي كله لبس فالأسود والأبيض بيبقوا زي بعض
// d: ImageData صغيرة (w×h) للكادر، box بكسل الكادر وvw. لو اللي برّه الصندوق أقل من 10%: الكادر كله
export function ground(d, w, h, box, vw, vh) {
  const kx = w / vw, ky = h / vh, e = .1, b = box && [(box.x0 - (box.x1 - box.x0) * e) * kx, (box.y0 - (box.y1 - box.y0) * e) * ky, (box.x1 + (box.x1 - box.x0) * e) * kx, (box.y1 + (box.y1 - box.y0) * e) * ky], out = [], all = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = (y * w + x) * 4, L = lab(LIN[d[k]], LIN[d[k + 1]], LIN[d[k + 2]])[0]; all.push(L); if (!b || x + .5 < b[0] || x + .5 > b[2] || y + .5 < b[1] || y + .5 > b[3]) out.push(L); }
  const L = out.length >= all.length * .1 ? out : all; L.sort((a, c) => a - c); return L[L.length >> 1];
}
function block(px, W, H, x0, y0, s) {
  let r = 0, g = 0, b = 0, n = 0; for (let y = y0; y < Math.min(H, y0 + s); y++) for (let x = x0; x < Math.min(W, x0 + s); x++) { const k = (y * W + x) * 4; r += LIN[px[k]]; g += LIN[px[k + 1]]; b += LIN[px[k + 2]]; n++; }
  return lab(r / n, g / n, b / n);
}
function lab(r, g, b) {
  const l = cbrt(.4122 * r + .5363 * g + .0815 * b), m = cbrt(.2119 * r + .6807 * g + .1074 * b), s = cbrt(.0883 * r + .2817 * g + .63 * b);
  return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s];
}
// اللون النسبي لبكسل واحد
export function feat(L, a, b, scene, o = WHO) {
  const l = Math.max(L, o.floor), c = Math.hypot(a, b), grey = l < o.black || c < o.chroma || c / l < o.grey; return [grey ? 0 : a / l, grey ? 0 : b / l, .25 * Math.log(l / scene)];
}

// ---------- الصفحة: البكسلات اللي تخص شخص واحد ----------
// w: نتيجة sample، وmap: مكان القصّة في الكادر (sx, sy, k). box: صندوق الشخص بكسل الكادر { x0, y0, x1, y1 }. dx, dy: إزاحة الكادر ده عن كادر الصندوق (ماسك أقدم)
// body: { hip: y بكسل الكادر أو null, skip: [[x, y, r]] دواير بكسل الكادر (الراس والإيدين في الدرجة الخفيفة) }
// need: أقل قيمة للماسك الصغير (أصناف الكبير بس). بيرجّع { F: Float32Array 3 لكل بكسل, Z: 0 مش معروف، 1 فوق، 2 تحت, n: بكسلات القصّة (×الخطوة²), idx: أماكنها في w }
export function pick(w, map, box, body = {}, dx = 0, dy = 0, cap = WHO.cap, need = WHO.need) {
  if (!w?.n || !map || !box) return null; const L = [], skip = body.skip || [], hip = body.hip ?? null, ok = body.ok ? new Uint8Array(w.n) : null; need = w.kind === 'mul' ? need : 0;   // ok (لما body.ok): بكسلات اللبس اللي عدّت الصندوق والدواير قبل cap (جيران الخامة في tex.js، ج-عين)
  for (let j = 0; j < w.n; j++) {
    if (w.q && w.q[j] < need) continue; const X = map.sx + (w.xy[j * 2] + .5) * map.k - dx, Y = map.sy + (w.xy[j * 2 + 1] + .5) * map.k - dy; if (X < box.x0 || X > box.x1 || Y < box.y0 || Y > box.y1) continue;
    let out = false; for (const [cx, cy, r] of skip) if ((X - cx) ** 2 + (Y - cy) ** 2 < r * r) { out = true; break; } if (!out) { L.push(j, hip == null ? 0 : Y < hip ? 1 : 2); if (ok) ok[j] = 1; }
  }
  const m = L.length / 2, step = Math.max(1, m / cap), N = Math.min(m, Math.ceil(m / step)), F = new Float32Array(N * 3), Z = new Uint8Array(N), idx = new Uint32Array(N);
  for (let i = 0; i < N; i++) { const q = Math.min(m - 1, Math.floor(i * step)), j = L[q * 2]; const v = feat(w.f[j * 3], w.f[j * 3 + 1], w.f[j * 3 + 2], w.scene); F[i * 3] = v[0]; F[i * 3 + 1] = v[1]; F[i * 3 + 2] = v[2]; Z[i] = L[q * 2 + 1]; idx[i] = j; }
  return ok ? { F, Z, idx, n: m * w.s * w.s, w, ok } : { F, Z, idx, n: m * w.s * w.s, w };   // ok بس لما body.ok (tex.js ورا EYE2.tex): غير كده صفر تخصيص وناتج pick بالحرف
}

// ---------- التصوير: ألوان اللاعب من كذا لقطة ----------
const rand = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const d2 = (F, i, c) => (F[i * 3] - c[0]) ** 2 + (F[i * 3 + 1] - c[1]) ** 2 + (F[i * 3 + 2] - c[2]) ** 2, D2 = d2;
// k-means++ بعشوائي ثابت (نفس اللقطات = نفس الألوان)، و3 محاولات. بيرجّع [{ c, w, j: أماكن بكسلاته }] مترتّبة بالوزن، من غير الأقل من drop
export function kmeans(F, k, drop = WHO.drop, seed = 7) {
  const n = F.length / 3; k = Math.min(k, Math.floor(n / 30)); if (k < 1) return [];
  let best = null; const r = rand(seed), lab = new Uint8Array(n);
  for (let t = 0; t < 3; t++) {
    const i0 = Math.min(n - 1, Math.floor(r() * n)), C = [Array.from(F.subarray(i0 * 3, i0 * 3 + 3))], D = new Float32Array(n).fill(Infinity);
    while (C.length < k) { let s = 0; for (let i = 0; i < n; i++) { D[i] = Math.min(D[i], d2(F, i, C[C.length - 1])); s += D[i]; } let u = r() * s, i = 0; for (; i < n - 1 && (u -= D[i]) > 0; i++); C.push(Array.from(F.subarray(i * 3, i * 3 + 3))); }
    let sse = 0;
    for (let it = 0; it < 20; it++) {
      const S = C.map(() => [0, 0, 0, 0]); sse = 0;
      for (let i = 0; i < n; i++) { let b = 0, e = Infinity; for (let c = 0; c < C.length; c++) { const v = d2(F, i, C[c]); if (v < e) { e = v; b = c; } } lab[i] = b; sse += e; const q = S[b]; q[0] += F[i * 3]; q[1] += F[i * 3 + 1]; q[2] += F[i * 3 + 2]; q[3]++; }
      let moved = 0; for (let c = 0; c < C.length; c++) if (S[c][3]) { const nc = [S[c][0] / S[c][3], S[c][1] / S[c][3], S[c][2] / S[c][3]]; moved += Math.hypot(nc[0] - C[c][0], nc[1] - C[c][1], nc[2] - C[c][2]); C[c] = nc; } if (moved < 1e-4) break;
    }
    if (!best || sse < best.sse) best = { sse, C: C.map(c => [...c]), lab: lab.slice() };
  }
  const out = best.C.map((c, i) => ({ c, w: 0, j: [] })); for (let i = 0; i < n; i++) { out[best.lab[i]].w++; out[best.lab[i]].j.push(i); }
  const kept = out.filter(o => o.w / n >= drop), sum = kept.reduce((s, o) => s + o.w, 0) || 1; for (const o of kept) o.w /= sum; return kept.sort((a, b) => b.w - a.w);
}
const r3 = v => Math.round(v * 1000) / 1000;
// shots: [pick(...)] لقطة لكل واحدة (فيها Z لو الهيكل قال فين الوسط). بيرجّع pal أو null
export function palette(shots, dev = DEV, o = WHO) {
  shots = shots.filter(s => s?.F?.length); if (!shots.length) return null; const at = []; for (const s of shots) for (let i = 0; i < s.F.length / 3; i++) at.push(s, i);
  const m = at.length / 2, step = Math.max(1, m / o.enroll), F = [], Z = [], RGB = [];
  for (let q = 0; q < m / step; q++) { const g = Math.min(m - 1, Math.floor(q * step)), s = at[g * 2],   /* min: m/step بالـfloat ممكن يعدّي enroll بلفّة (m = 8256) */ i = at[g * 2 + 1], j = s.idx[i]; F.push(s.F[i * 3], s.F[i * 3 + 1], s.F[i * 3 + 2]); Z.push(s.Z[i]); RGB.push(s.w.rgb[j * 3], s.w.rgb[j * 3 + 1], s.w.rgb[j * 3 + 2]); }
  const K = kmeans(Float32Array.from(F), o.k, o.drop); if (!K.length) return null;
  const zone = z => { const G = []; for (let i = 0; i < Z.length; i++) if (Z[i] === z) G.push(F[i * 3], F[i * 3 + 1], F[i * 3 + 2]); return G.length / 3 >= 150 ? kmeans(Float32Array.from(G), o.kz, o.drop).map(q => [...q.c.map(r3), r3(q.w)]) : []; };
  const rgb = K.slice(0, 4).map(q => { const m = [0, 0, 0]; for (const i of q.j) for (let c = 0; c < 3; c++) m[c] += LIN[RGB[i * 3 + c]]; return [...m.map(v => Math.round(Math.pow(v / q.j.length, 1 / 2.2) * 255)), r3(q.w)]; });   // المتوسط في الخطي، من غير أي تعديل
  const per = shots.map(s => s.n).sort((a, b) => a - b);
  return { v: 1, dev, all: K.map(q => [...q.c.map(r3), r3(q.w)]), up: zone(1), low: zone(2), rgb, n: Math.round(per[per.length >> 1]), k: shots.filter(s => s.n >= o.good).length };
}
// validPal وalike في pal.js (خفيف، للوبي وبداية الصفحة)، وهنا بيتعادوا من غير تغيير

// ---------- الطلقة: التفسير والحضور لكل لاعب ----------
// v: pick(...)، pal: ألوان اللاعب. بيرجّع { e: [التفسير عند كل tols], p: [الحضور عند كل tols], l: [الشبه بأوزان الألوان عند كل tols] }
// l: متوسط log(Σ وزن اللون × e^(−مسافة²/2tol²)) على البكسلات. التفسير بيعدّ «قريب من أي لون»، فالأسود فوق ورمادي تحت = أسود فوق وأسود تحت. l بيفرّق بالأوزان
export function explain(v, pal, wide = 1, o = WHO, only = null) {
  // tolL (مراجعة د بند 12): سماح الفاتح/الغامق (المحور التالت ¼ln(L/scene)) لوحده، لأن نور الخلفية بيزقّه كله (scene ×2 = 0.17 > السماح 0.08). null = نفس tol (النهارده)
  const wl = EYE2.lum && o.tolL > 0 ? (o.tol / o.tolL) ** 2 : 1, d2 = wl === 1 ? D2 : (F, i, c) => (F[i * 3] - c[0]) ** 2 + (F[i * 3 + 1] - c[1]) ** 2 + wl * (F[i * 3 + 2] - c[2]) ** 2;
  const n = v.F.length / 3, useL = !only || o.rank === 'l', T = (only ?? o.tols).map(t => t * wide), hit = T.map(() => 0), lik = T.map(() => 0), zoned = pal.up.length && pal.low.length, near = pal.all.map(() => T.map(() => 0)), D = new Float64Array(5);
  for (let i = 0; i < n; i++) {
    const z = v.Z[i], P = zoned && z === 1 ? pal.up : zoned && z === 2 ? pal.low : pal.all; let e = Infinity; for (let c = 0; c < P.length; c++) { const q = D[c] = d2(v.F, i, P[c]); if (q < e) e = q; } e = Math.sqrt(e);
    if (useL) for (let t = 0; t < T.length; t++) { const k = -.5 / (T[t] * T[t]); let s = 0; for (let c = 0; c < P.length; c++) s += P[c][3] * Math.exp(D[c] * k); lik[t] += Math.log(s + 1e-4); }
    let a = Infinity, b = 0; for (let c = 0; c < pal.all.length; c++) { const q = d2(v.F, i, pal.all[c]); if (q < a) { a = q; b = c; } } a = Math.sqrt(a);
    for (let t = 0; t < T.length; t++) { if (e < T[t]) hit[t]++; if (a < T[t]) near[b][t]++; }
  }
  // الحضور: لون عند اللاعب «باين» لو ربع نصيبه المتوقع على الأقل قريب منه
  return { e: hit.map(h => r3(h / Math.max(1, n))), p: T.map((_, t) => r3(pal.all.reduce((s, c, k) => s + (near[k][t] / Math.max(1, n) >= c[3] / 4 ? c[3] : 0), 0))), l: lik.map(q => r3(q / Math.max(1, n))) };
}

// ---------- القرار (WHO_PLAN 3.4، وهـ1 جوه القرار الحالي) ----------
// d: { n, luma, body: الجسم كله باين؟, miss: لاعبين من غير ألوان, c: [{ id, e, p, own, good, self }] } وo الأرقام. بيرجّع { v: 'clear' | 'none' | 'quiet' | 'off', id: أعلى لاعب, top, gap }
// off: اللون مايتحسبش (قليل أو ضلمة). quiet: ساكت. clear: واضح على id. none: ولا واحد
const key = (c, o, t) => o.rank === 'l' ? c.l?.[t] ?? -99 : c.e[t];
// حكم اللون من غير الضيوف (الظل في belief.js: ضمان «alike بيقلّل بس»). null لو مفيش ضيوف
const kNo = (d, t) => d?.c?.some(c => c.guest) ? decide({ ...d, c: d.c.filter(c => !c.guest), gtw: null }, WHO, t) : null;
export function decide(d, o = WHO, t = o.tols.indexOf(o.tol)) {
  if (!d || d.n < o.min || d.luma >= 0 && d.luma < o.dark || !d.c.length) return { v: 'off' };
  const S = [...d.c].sort((a, b) => key(b, o, t) - key(a, o, t)), [a, b] = S, top = a.e[t], gap = key(a, o, t) - (b ? key(b, o, t) : -99), most = Math.max(...d.c.map(c => c.e[t]));
  const tw = EYE2.alike && b && d.R?.[a.self ? 'me' : a.id]?.tw?.has(b.self ? 'me' : b.id) ? o.twGap : 1;   // alike: الأول والتاني توأم في الروستر = «واضح» محتاج فرق أكبر (لون واضح غلط بيقفل التتبع غلط)
  if (top >= o.clear && gap >= (o.rank === 'l' ? o.lgap : o.gap) * tw && (!d.body || a.p[t] >= o.pres)) return a.guest ? (d.place === 'private' && d.miss || d.gtw?.get(a.id)?.size && d.c.some(c => !c.guest && d.gtw.get(a.id).has(c.self ? 'me' : c.id)) ? { v: 'quiet', id: null, top, gap, guest: true } : { v: 'none', guest: true, top, gap }) : { v: 'clear', id: a.id, top, gap };   // ضيف شبه لاعب (twinsOf) = ساكت من غير pin   // ضيف (مش بيلعب) بيفسّر أحسن بوضوح = ولا واحد
  if (d.n >= o.lots && most < o.none && !d.miss && d.c.every(c => c.self || c.own && c.good)) return { v: 'none', top, gap };   // كل اللاعبين (مش أنا) متصوّرين كويس بالموبايل ده
  return { v: 'quiet', id: gap > 1e-9 && !a.guest ? a.id : null, top, gap };   // متعادلين: مفيش أعلى (الترتيب مايختارش حد، ومفيش ضرر بالقرعة)
}
// القرار ده بيتحوّل لحكم اللعبة. old: حكم 0.9.2 على نفس الطلقة. place: 'private' أو 'public'. R: { id: { ally, down, self } }. duel: مكان خاص لاتنين (أي حد قدامي هو الخصم)
// واضح = enemy بقفل look. ولا واحد = stranger. ساكت أو off: في العام unsure، وفي الخاص أعلى لاعب (لو اللون اتحسب)، وإلا حكم 0.9.2 من غير «مش معانا»
export function verdict(k, old, place, R, duel, d, o = WHO) {
  const as = (id, lock) => { const r = R[id] || {}; return r.self ? { status: 'mirror', id } : r.down ? { status: 'down', id } : r.ally ? { status: 'ally', id } : { status: 'enemy', id, lock }; };
  if (k.v === 'clear') return as(k.id, 'look');
  if (k.v === 'none') return { status: 'stranger' };
  const soft = old.status === 'stranger' ? { ...old, status: 'unsure' } : old;   // الدليل الضعيف عمره ما يقول «مش معانا»
  const oid = old.who?.id ?? old.ally?.id ?? old.id ?? null, named = oid != null && /^(enemy|ally|down)$/.test(old.status);
  // أعلى لاعب (مش أنا) لو بيسبق اللي بعده فعلًا. فرق: الأعلى خصم والزميل الأعلى قريب منه = مفيش
  const best = () => {
    if (k.v === 'off') return null; const S = d.c.filter(c => !R[c.id]?.self).sort((a, b) => key(b, o, d.t) - key(a, o, d.t)), a = S[0]; if (!a || a.e[d.t] <= 0) return null;
    if (S[1] && key(a, o, d.t) - key(S[1], o, d.t) <= Math.max(1e-9, o.pgap)) return null;
    const mate = S.find(c => !!R[c.id]?.ally !== !!R[a.id]?.ally); if (mate && (o.rank === 'l' ? key(a, o, d.t) - key(mate, o, d.t) < o.lmate : mate.e[d.t] > a.e[d.t] / 2)) return null;
    return a;
  };
  // العام: ساكت = unsure (الخطة). agree: حكم 0.9.2 بيفضل لو اللون بيقول نفس اللاعب (مفيش حد تاني بيفسّر أحسن منه)
  if (place !== 'private') { if (old.status === 'mirror') return old; if (o.pub === 'old') return soft; if (o.pub === 'off' && k.v === 'off' && named) return old; if ((o.pub === 'agree' || o.pub === 'off') && named) { const a = best(); if (a && a.id === oid && a.e[d.t] >= o.amin) return old; } return { status: 'unsure' }; }
  if (k.v === 'off' || duel) return soft;
  const a = best(); if (!a) return k.v === 'quiet' && d.c.some(c => !R[c.id]?.self && c.e[d.t] > 0) ? { status: 'unsure' } : soft;
  if (o.priv === 'agree' && named && oid !== a.id) return { status: 'unsure' };   // agree: اللون و0.9.2 مختلفين على اسم = مش متأكد
  return as(a.id, 'place');
}

// ---------- التوصيل باللعبة ----------
// آخر حكم (للقياس بس: tests/who/h1.js بيسجّله جنب الطلقة). مفيش حاجة بتتبعت
export const last = { d: null };
const sleep = ms => new Promise(r => setTimeout(r, ms));
// الجسم: الوسط (فوق وتحت)، ودواير الراس والإيدين اللي بتتشال في الدرجة الخفيفة. o: شخص بهيكل (eye-core.shape) أو صندوق بس (boxed)
function bodyOf(o, box, kind, vh) {
  const h = box.y1 - box.y0, w = box.x1 - box.x0, out = { hip: null, skip: [], box };
  if (o && !o.boxed && o.m && o.hip) {
    const m = o.m, X = x => m.sx + x * m.k, Y = y => m.sy + y * m.k; out.hip = Y(o.hip.y);
    if (kind !== 'mul') { out.skip.push([X(o.head.x), Y(o.head.y), Math.max(4, o.head.r * m.k * WHO.head)]); for (const i of [15, 16]) if (o.p?.[i]?.s > .4) out.skip.push([X(o.p[i].x), Y(o.p[i].y), o.torso * m.k * WHO.hand]); }
  } else {
    if (box.y0 > 2 && box.y1 < vh - 2 && h / w > 1.8) out.hip = box.y0 + h * WHO.hip;   // صندوق شخص كامل (زي boxDist)
    if (kind !== 'mul') out.box = { ...box, y0: box.y0 + h * WHO.top };              // من غير هيكل ولا أصناف: الراس من فوق الصندوق
  }
  return out;
}
// الجسم كله باين (الحضور بيتحسب): لبس كتير، وفوق وتحت كل واحد 20% على الأقل
const whole = v => { if (!v || v.n < WHO.lots) return false; let a = 0, b = 0; for (const z of v.Z) { if (z === 1) a++; else if (z === 2) b++; } return a >= v.Z.length * .2 && b >= v.Z.length * .2; };
// اللبس الباين في طلقة: ماسك الحكم نفسه، أو (الكامل من غير الكبير في الحكم ده) أصناف الماسك الكبير اللي قبله
function wearOf(P) {
  if (P.wear?.kind === 'mul' || !P.back?.plate?.wear) return P.wear ? { w: P.wear, map: P.map, dx: 0, dy: 0 } : null;
  return { w: P.back.plate.wear, map: P.back.plate.map, dx: P.back.x, dy: P.back.y };
}
// الحكم بالبكسل (sharp.js settle) لقى إصابة على شخص. old: حكم 0.9.2 على نفس الطلقة ({ who, ally, status, lock, why }). P: الحكم (فيه wear من الـworker). h: نتيجة judge. o: الشخص (هيكل أو صندوق)
// بيرجّع نفس شكل old
export function shot(old, P, h, o, det) {
  last.d = null; if (!old || old.why || !h?.box) return old; const src = wearOf(P); if (!src) return recall(old, null, det, h.box, P.at); const t0 = performance.now();   // من غير ألوان: الاعتقاد المخزّن (هـ2) أو 0.9.2
  const room = det.close(), place = room ? 'private' : 'public', R = {}, roster = det.roster || [];
  for (const r of roster) R[r.id] = { ally: !!r.ally }; for (const r of room?.down || []) R[r.id] = { down: true }; if (det.me?.sig) R.me = { self: true };
  const B = bodyOf(o, h.box, src.w.kind, P.vh), v = pick(src.w, src.map, B.box, EYE2.tex ? { ...B, ok: true } : B, src.dx, src.dy);   // ok: بكسلات اللبس للخامة (tex.js mark)، بس لما tex مفتوح
  const c = [], only = last.views ? null : [WHO.tol], t = only ? 0 : WHO.tols.indexOf(WHO.tol), z0 = (only || WHO.tols).map(() => 0); let miss = 0;   // اللعبة بتحسب السماح المختار بس، والقياس كله
  for (const r of [...det.known(), ...guestsOf(det)]) { const pal = r.sig?.pal; if (!validPal(pal)) { if (!r.self && !r.guest) miss++; continue; } const own = pal.dev === DEV, x = v?.F.length ? explain(v, pal, own ? 1 : WHO.wide, WHO, only) : { e: z0, p: z0, l: z0.map(() => Math.log(1e-4)) }; c.push({ id: r.id, e: x.e, p: x.p, l: x.l, own, good: pal.n >= WHO.good && pal.k >= 2, self: !!r.self, ...r.guest && { guest: true } }); if (EYE2.tex && !r.guest) c.at(-1).pal = pal; }
  texOf(c, v, t);
  const d = { gtw: EYE2.alike && guestsOf(det).length ? twinsOf(det) : null, n: v?.n || 0, luma: Math.round(P.luma ?? -1), kind: src.w.kind, body: whole(v), miss, c, t, place, duel: !!room && roster.length + room.down.length < 2, R };
  if (last.views) {   // القياس بس: نفس الطلقة بكل views، قصاد ألوان التصوير بنفس الـview (sig.palv)
    d.V = WHO.views.map(need => { const q = pick(src.w, src.map, B.box, B, src.dx, src.dy, WHO.cap, need); return { n: q?.n || 0, body: whole(q) }; });
    for (const x of c) { const r = det.known().find(r => r.id === x.id), pv = r.sig.palv || []; const X = WHO.views.map((need, i) => { const q = pick(src.w, src.map, B.box, B, src.dx, src.dy, WHO.cap, need), pal = pv[i]; return pal && q?.F.length ? explain(q, pal) : { e: WHO.tols.map(() => 0), p: WHO.tols.map(() => 0), l: WHO.tols.map(() => Math.log(1e-4)) }; }); x.E = X.map(q => q.e); x.P = X.map(q => q.p); x.L = X.map(q => q.l); x.G = WHO.views.map((_, i) => !!pv[i] && pv[i].n >= WHO.good && pv[i].k >= 2); }
  }
  const k = decide(d, WHO, t), kb = kNo(d, t), O = { status: old.status, id: old.who?.id ?? old.ally?.id, lock: old.lock }; let u, q = null;   // lock: قفل look.js ('look' متأكد، 'place' الأعلى بس). EYE2.alike بيعدّ صوت 0.9.2 بس مع 'look'
  if (WHO.h2) { const C = ctx(det, R, place), T = trackOf(det, h.box, P.at, C.pan); q = { ...C, tid: T?.t.tid ?? null, d, k, ...kb && { kb }, old: O, pos: T ? { x: T.x, y: T.y, size: T.t.size, dist: T.t.o?.dist } : posOf(h.box, o, C.f), ...wit(det, P.at, o?.dist ?? h.dist) }; u = lockOf(bel(det).judge(q), place); }
  else u = verdict(k, O, place, R, d.duel, d);
  last.d = { ...d, k: k.v, old: old.status, oid: O.id ?? null, olock: O.lock ?? null, ms: +(performance.now() - t0).toFixed(2), ...u.why && { why: u.why } }; if (last.keep) last.src = { ...src, box: B.box, hip: B.hip };
  return out(u, old, roster, q);
}
// ---------- هـ2: التوصيل بالاعتقاد (belief.js) ----------
const bel = det => det.belief ||= new Belief();
// الوقت، والبعد البؤري، ولفّة الموبايل بين وقتين (null من غير جيرو أو لفّة أكتر من 60°: الذاكرة مابتتحسبش)، واللاعبين
function ctx(det, R, place) { const v = det.v, f = focalOf(v.videoWidth, v.videoHeight); return { now: performance.now(), f, place, R, pan: (a, b) => { const q = det.drift?.(a, b); return q && q.z < -.5 ? { x: -f * q.x / -q.z, y: f * q.y / -q.z } : null; } }; }
function roomOf(det) { const room = det.close(), place = room ? 'private' : 'public', R = {}; for (const r of det.roster || []) R[r.id] = { ally: !!r.ally }; for (const r of room?.down || []) R[r.id] = { down: true }; if (det.me?.sig) R.me = { self: true };
  if (EYE2.alike) { const T = twinsOf(det); for (const id in R) R[id].tw = T.get(id) || new Set(); } return { place, R }; }
// alike: مين شبه مين في الروستر، بنفس حكم «لبسكم شبه بعض» في اللوبي (pal.js alike من الناحيتين ≥ BEL.alike.mutual). المنطقة الميتة وشيل صوت 0.9.2 و«مفيش قرعة» بين دول بس،
// فالروستر اللي لبسه مختلف بيفضل زي النهارده بالظبط. لاعب من غير ألوان = شبه الكل (مانقدرش نفرّقه). أرقام بس، بتتحسب مرة لكل روستر
let TW = { key: null, map: null };
// الضيوف (هـ3، «صوّر اللي مش بيلعب»، EYE2.alike): det.guests من (د) wearscan = [{ id, guest, sig: { pal } }]، وdet.netGuests = room.guests { [by]: { [g]: pal } }. أرقام بس (validPal)، بتتمسح مع end/close/left.
// بيدخلوا مرشحين «مش لاعب»: لو ضيف بيفسّر أحسن من أي لاعب = ولا واحد (مفيش ضرر)، وبين ضيف ولاعب شبهه نفس المنطقة الميتة
export function guestsOf(det) {
  if (!EYE2.alike || !det?.guests && !det?.netGuests) return []; const G = det.guests, loc = !G ? [] : Array.isArray(G) ? G.map(x => x?.sig?.pal ?? x?.pal ?? x) : Object.values(G).flatMap(m => Object.values(m || {}));
  const L = [...loc.filter(validPal), ...netOf(det)];   // guests: قايمة (د) المحلية (wearScan.guestPals: [{ id, pal }])، netGuests: room.guests من الشبكة (PROTO 7) بالحدود
  return L.map((pal, i) => ({ id: '#g' + i, guest: true, sig: { pal } }));
}
// ضيوف الشبكة (بوابة غش: لاعب يبعت «ضيف» ببصمة لبسه هو = توأم = الضربة عليه «مش متأكد» على طول). حزام فوق حزام الحَكَم:
// في الخاص بس، والمرسل by لاعب في الروستر الحالي (أو واقع)، و≤ 2 من كل مرسل و≤ 4 في المجموع، والزيادة بتترمي (الأقدم يفضل: ترتيب الوصول للمرسلين، وg الأصغر). في العام: متجاهَلين
export const GUEST = { per: 2, all: 4 };
function netOf(det) {
  const G = det.netGuests, room = G && typeof G === 'object' && !Array.isArray(G) ? det.close?.() : null; if (!room) return [];
  const ok = new Set([...(det.roster || []), ...(room.down || [])].map(r => r.id)), L = [];
  for (const by of Object.keys(G)) { const m = G[by]; if (!ok.has(by) || !m || typeof m !== 'object') continue; let n = 0;
    for (const g of Object.keys(m).sort((a, b) => a - b)) { if (L.length >= GUEST.all) return L; if (n >= GUEST.per) break; if (validPal(m[g])) { L.push(m[g]); n++; } } }
  return L;
}
// alt (Fable على الشبكة): اللاعبين اللي لونهم مايتفرّقش عن id (twinsOf)، يتبعتوا مع الضربة جوه two:{…} (الشكل عند ج-شبكة). الحَكَم بيرد twin لو حد منهم مالوش شهادة مخالفة بوضوح
export const altOf = (det, id) => EYE2.alike && id != null ? [...twinsOf(det).get(id) || []].filter(j => j !== 'me') : [];
export const bystanders = det => guestsOf(det).length;   // للمسار أ (bystander-unsure.patch): main.js eye.bystanders = () => bystanders(eye)
export function twinsOf(det) {
  // الضيوف (guestsOf) بنفس مقياس الشبه: ضيف شبه لاعب = توأم (مش «ولا واحد» بثقة). من غير ألوان: في الخاص شبه الكل (محافظ)، وفي العام مش توأم لحد (حكم 0.9.2 زي النهارده، قرار المدير)
  const priv = !!det.close?.(), P = [...det.roster || [], ...det.close?.()?.down || [], ...guestsOf(det)].map(r => [r.id, r.sig?.pal]); if (det.me?.sig) P.push(['me', det.me.sig.pal]);
  const key = (priv ? 'p|' : 'o|') + P.map(([id, p]) => id + (validPal(p) ? ':' + JSON.stringify(p.all) : '-')).join('|');
  if (TW.key === key && TW.map) return TW.map; const M = new Map(P.map(([id]) => [id, new Set()])), m = BEL.alike.mutual;
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const [a, A] = P[i], [b, B] = P[j], ok = validPal(A) && validPal(B);
    if (ok ? Math.min(alike(A, B), alike(B, A)) >= m : priv) { M.get(a).add(b); M.get(b).add(a); } }
  TW = { key, map: M }; return M;
}
// التتبع (detect.js follow) اللي نصه جوه الصندوق ده وقت at، بعد لفّة الموبايل وحركته. الأقرب لنص الصندوق
function trackOf(det, box, at, pan) {
  let best = null, e = Infinity; const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
  for (const t of det.tracks || []) { if (t.tid == null) continue; const p = pan(t.at, at) || { x: 0, y: 0 }, dt = Math.max(0, Math.min(300, at - t.at)), x = t.x + p.x + (t.vx || 0) * dt, y = t.y + p.y + (t.vy || 0) * dt; if (x < box.x0 || x > box.x1 || y < box.y0 || y > box.y1) continue; const q = Math.hypot(x - cx, y - cy); if (q < e) { e = q; best = { t, x, y }; } }
  return best;
}
const posOf = (box, o, f) => { const dist = o?.dist || 3; return { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2, size: f * .52 / dist, dist }; };
// القفل للحَكَم: في الخاص 'place' (الموجود، PROTO 6)، واللون الواضح 'look'. 'keep' و'mem' هـ4 (القفل الجديد 'mem')، ولحد ما ييجي بيتبعتوا 'place' في الخاص ومن غير قفل في العام
// الشهادة (PROTO 7، EYE2.two أو EYE2.sense): det.witness(at, dist) من main.js = two.js witnesses على room.eyes(at) بميل العلامة وبوصلتها وقت الطلقة. مش موجودة = ساكتة
// wt: وقت الطلقة والبُعد، عشان الضربة المعلّقة تسأل الشهود تاني (شهادة وصلت متأخرة جوه الـ1200ms)
// nc (iface نسخة 3): كام شخص مش متعرّف عليه على نفس البُعد (0.8م أو 30%): max(الصناديق دلوقتي، التتبعات اللي اتشافت آخر 1.5ث) عشان اللي الكاشف فوّته يفضل محسوب (أقل من الحقيقة = ثغرة)
function wit(det, at, dist) { if (!(EYE2.two || EYE2.sense) || typeof det.witness !== 'function') return null; let see = null; try { see = det.witness(at, dist); } catch (e) { console.warn(e); } return { see: Array.isArray(see) ? see : null, nc: crowd(det, at, dist), wt: { at, dist } }; }
// «نفس البُعد» ضعف سماح الحَكَم (iface بند 9، ج-شبكة: البُعد من الصندوق ±30%، بـ×1 التوأم التاني بيطلع برّه ومابيتعدّش = 8.6% غلط، بـ×2 = 2.9%). تمنه «مش متأكد» زيادة لما حد تاني على بُعد قريب
export const CROWD = { near: 1.6, part: .6, mem: 1500 };
export function crowd(det, at, dist) {
  // من غير بُعد (جسم جزئي) = قريب (الاتجاه الآمن). والمتعرّف عليهم بيتعدّوا برضه: قفل غلط على التوأم مايخلّيش nc = 1 (مراجعة الكود بند 2). تتبعين لنفس الشخص = 2 (مش متأكد، مش ثغرة)
  if (!(dist > 0)) return null; const near = d => !(d > 0) || Math.abs(d - dist) <= Math.max(CROWD.near, CROWD.part * Math.max(d, dist));
  const now = (det.tracks || []).filter(t => near(t.o?.dist)).length;
  const was = new Set(); for (const [tid, t] of det.belief?.T || []) if (at - (t.seen ?? -Infinity) <= CROWD.mem && near(t.pos?.dist)) was.add(tid);
  return Math.max(now, was.size);
}
function lockOf(v, place) { const lock = v.why === 'look' ? 'look' : v.why === 'see' ? 'see' : place === 'private' ? 'place' : null; return { ...v, ...(v.status === 'enemy' && lock && { lock }) }; }
// نتيجة الاعتقاد بشكل حكم 0.9.2. المعلّقة: unsure ومعاها pend (sharp.js بيمسكها لحد BEL.hang ويعيدها مع كل كشف)
// أقرب اقتراح للطلقة المعلّقة (EYE2.two، probe): حكم الاعتقاد من غير alike لو لاعب، وإلا حكم 0.8. gwhy 'mem' لو جاي من الذاكرة
const guessOf = (u, old) => { const b = u.base, id = b?.status === 'enemy' ? b.id : old?.who?.id ?? (old?.status === 'enemy' ? old.id : null); return id == null ? null : { guess: id, gwhy: b?.status === 'enemy' && b.why === 'mem' ? 'mem' : null }; };
function out(u, old, roster, q) {
  if (u.status === 'pend') { const g = EYE2.two ? guessOf(u, old) : null; return { status: 'unsure', ...g && g, ...q && BEL.hang > 0 && { pend: { ...q, L: u.L, Lb: u.Lb, until: q.now + BEL.hang, ...g } } }; }
  const oid = old.who?.id ?? old.ally?.id ?? null; if (u.status === old.status && (u.id ?? null) === oid) return u.lock && u.lock !== old.lock ? { ...old, lock: u.lock, ...u.why && { by: u.why } } : old;
  const r = roster.find(q => q.id === u.id); return u.status === 'enemy' ? { status: 'enemy', who: r, lock: u.lock, by: u.why } : u.status === 'ally' ? { status: 'ally', ally: r } : u.status === 'down' ? { status: 'down', id: u.id } : { status: u.status };
}
// الضربة المعلّقة تتعاد (sharp.js بعد كل كشف): الاعتقاد على التتبع ممكن يكون اتقفل من ساعتها (لون التسخين، أو قفل)، أو الوقت خلص = «مش متأكد مين» من غير ضرر
export function again(p, det) {
  // alike: المعلّقة ماتتحسمش بتراكم اللون لوحده ('bel'): لازم دليل جديد (look/keep/see/mem). في التسلسلات (tests/who/seq.mjs) الحسم المتأخر بـ'bel' كان أغلبه غلط بين الشبيهين
  const B = bel(det), now = performance.now(), u = lockOf(B.judge({ ...p, now, ...p.wt && wit(det, p.wt.at, p.wt.dist) }, BEL, false), p.place); if (u.status !== 'pend' && !(EYE2.alike && u.why === 'bel')) return out(u, { status: 'unsure' }, det.roster || [], null);
  return now >= p.until ? { status: 'unsure', ...EYE2.two && p.guess != null && { guess: p.guess, gwhy: p.gwhy } } : null;   // null = لسه مستنية
}
// كل كشف (sharp.js seen): التتبعات اللي شايفينها، وآخر مكان للمقفول منهم. برّه الماتش: الاعتقاد والذاكرة بيتمسحوا (أرقام بس، مفيش صورة)
export function seen(det) {
  if (!det.room?.()) { det.belief?.wipe(); return; } const B = bel(det), L = B.list ||= []; L.length = 0;
  for (const t of det.tracks || []) if (t.tid != null) L.push({ tid: t.tid, x: t.x, y: t.y, size: t.size, dist: t.o?.dist, at: t.at });
  B.see(L, det.at);
}
// ألوان التتبع اللي تحت العلامة من ماسك التسخين (مرتين لتلاتة في الثانية بالكتير، WHO 4.1): نفس حساب الطلقة، ومن غير حكم
export function learn(P, det) {
  if (!WHO.h2 || !P?.box || !P.wear) return; const B = bel(det), t = performance.now(); if (t - (B.learnAt ?? -1e9) < WHO.learn) return; B.learnAt = t;
  const o = (P.people || []).find(q => { const m = q.m, x0 = m.sx + q.box[0] * m.k, x1 = m.sx + q.box[2] * m.k, cx = P.vw / 2; return cx >= x0 && cx <= x1; }) || null;
  const { place, R } = roomOf(det), C = ctx(det, R, place), T = trackOf(det, P.box, P.at, C.pan); if (!T) return; const M = measure(P, P.box, o, det, place, R); if (!M) return;
  B.judge({ ...C, tid: T.t.tid, d: M.d, k: M.k, ...M.kb && { kb: M.kb }, old: null, pos: { x: T.x, y: T.y, size: T.t.size, dist: T.t.o?.dist } });
}
// هـ10 (EYE2.tex): مسافة الخامة (c.tx) بس للمرشحين اللي بيفسّروا اللبس زي الأعلى (BEL.tex.gate)، عشان الزمن. pal مؤقت وبيتشال
function texOf(c, v, t) {
  if (!EYE2.tex) return; const eb = Math.max(0, ...c.map(x => x.e[t] || 0)), near = x => x.pal?.tx && eb > 0 && (x.e[t] || 0) >= BEL.tex.gate * eb, go = v?.F.length && c.filter(near).length >= 2;   // اتنين قريبين على الأقل، وإلا الخامة مالهاش لازمة
  for (const x of c) { const on = go && near(x), pal = x.pal; delete x.pal; if (on) x.tx = texDist(v, pal)?.d ?? null; }
}
// أرقام اللون لشخص في صندوق (زي shot، من غير القياس)
function measure(P, box, o, det, place, R) {
  const src = wearOf(P); if (!src) return null; const B = bodyOf(o, box, src.w.kind, P.vh), v = pick(src.w, src.map, B.box, EYE2.tex ? { ...B, ok: true } : B, src.dx, src.dy), c = []; let miss = 0;
  for (const r of [...det.known(), ...guestsOf(det)]) { const pal = r.sig?.pal; if (!validPal(pal)) { if (!r.self && !r.guest) miss++; continue; } const own = pal.dev === DEV, x = v?.F.length ? explain(v, pal, own ? 1 : WHO.wide, WHO, [WHO.tol]) : { e: [0], p: [0], l: [Math.log(1e-4)] }; c.push({ id: r.id, e: x.e, p: x.p, l: x.l, own, good: pal.n >= WHO.good && pal.k >= 2, self: !!r.self, ...r.guest && { guest: true } }); if (EYE2.tex && !r.guest) c.at(-1).pal = pal; }
  texOf(c, v, 0); const d = { gtw: EYE2.alike && guestsOf(det).length ? twinsOf(det) : null, n: v?.n || 0, luma: Math.round(P.luma ?? -1), body: whole(v), miss, c, t: 0, place, R }; return { d, k: decide(d, WHO, 0), kb: kNo(d, 0) };
}
// هـ7 (WHO 11.1): «اللاعب المتوقع». بيرجّع exp(X, Y) لـpixel.judge (نقطة في كادر الحكم P) أو null = القاعدة الأساسية بالحرف
// متوقع = تتبع درجته الأعلى لاعب بـBEL.expect أو أكتر (قفل، أو آخر مكان، أو دويل خاص)، أو آخر مكان لاعب من أقل من BEL.mem، في حدود BEL.cone درجة من النقطة
export function expect(P, det) {
  const m = det.aimMode || WHO.aim, { place, R } = roomOf(det); if (!(m === 'loose' || m === 'auto' && place === 'private')) return null;
  const at = P.at, B = bel(det), players = Object.keys(R).map(id => ({ id, self: !!R[id].self })); if (!players.some(p => !p.self)) return null; let C = null, L = null;
  const tracks = () => { C = ctx(det, R, place); L = []; for (const t of det.tracks || []) {
    const o = t.o; if (t.tid == null || !o?.m || det.odd?.(o)) continue; const p = C.pan(t.at, at) || { x: 0, y: 0 }, dt = Math.max(0, Math.min(300, at - t.at)), dx = p.x + (t.vx || 0) * dt, dy = p.y + (t.vy || 0) * dt, M = o.m;
    L.push({ tid: t.tid, x0: M.sx + o.box[0] * M.k + dx, y0: M.sy + o.box[1] * M.k + dy, x1: M.sx + o.box[2] * M.k + dx, y1: M.sy + o.box[3] * M.k + dy, pos: { x: t.x + dx, y: t.y + dy, size: t.size, dist: o.dist } });
  } };
  const memo = new Map(); return (X, Y) => { if (!L) tracks(); const k = Math.round(X / 4) + ',' + Math.round(Y / 4); if (!memo.has(k)) memo.set(k, B.expected(X, Y, at, C.f, L, players, place, C.pan)); const e = memo.get(k); if (e) last.exp = e; return !!e; };
}
// الحكم بالبكسل رجع لـ0.8 (ضلمة، هدف سريع، مفيش صندوق): الهوية من الاعتقاد المخزّن على التتبع، ثم آخر مكان (القسم 5). h: حكم 0.8، o: الشخص اللي تحت العلامة (detect.look). مفيش اعتقاد = h زي ما هو
// box وat: صندوق الحكم بالبكسل (الطلقة اللي مالهاش ألوان) بدل o
// ج-عين (EYE2.alike): «مفيش قرعة». look.js among في الخاص بيختار الأعلى درجة من غير فرق (قفل 'place')، وعلى صور ثابتة 38% من الطلقات دي كانت على لاعب غلط (h2-full).
// خاص فيه خصمين أو أكتر، ومفيش قفل ولا آخر مكان، وقفل look.js مش 'look' = «مش متأكد مين» من غير ضرر. الدويل (خصم واحد) زي ما هو
export function coin(h, det) {
  if (!EYE2.alike || !h || h.why || h.status !== 'enemy' || h.lock === 'look') return false; const room = det.close?.() || { down: [] };   // في العام برضه (قرار المدير)
  const tw = twinsOf(det).get(h.who?.id); if (!tw?.size) return false;   // اللي 0.8 اختاره مالوش شبيه في الروستر: حكمه زي النهارده
  return (det.roster || []).some(r => tw.has(r.id)) || (room.down || []).some(r => tw.has(r.id));   // التوأم توأم، زميل أو خصم
}
const doubt = h => ({ ...h, status: 'unsure', who: undefined, ally: undefined, lock: undefined, doubt: 'coin', ...EYE2.two && { guess: h.who?.id ?? h.guess ?? null } });   // guess: أقرب اقتراح للـprobe (iface 4، tell.js)
export function recall(h, o, det, box = null, at = 0) {
  const c = coin(h, det); if (!WHO.h2 || !h || h.why || !det.belief) return c ? doubt(h) : h; const { place, R } = roomOf(det), C = ctx(det, R, place), T = box ? trackOf(det, box, at, C.pan) : null, t = T ? T.t : o && (det.tracks || []).find(q => q.o === o); if (t?.tid == null) return c ? doubt(h) : h;
  const u = lockOf(det.belief.judge({ ...C, tid: t.tid, d: null, k: null, old: { status: h.status, id: h.who?.id ?? h.ally?.id }, pos: { x: T ? T.x : t.x, y: T ? T.y : t.y, size: t.size, dist: t.o?.dist } }, BEL, false), place);
  const run = (u, c) => { if (u.why !== 'keep' && u.why !== 'mem') return c ? doubt(h) : h;   // من غير قفل ولا ذاكرة: حكم 0.8 زي ما هو (ومع alike: من غير قرعة)
    const v = out(u, h, det.roster || [], null); return v.pend || v.status === 'unsure' ? (c ? doubt(h) : h) : { ...h, ...v }; };   // الذاكرة معلّقة (توأمين جنب بعض) = حكم 0.8 من غير قرعة
  const v = run(u, c); if (!EYE2.alike || !u.base) return v;
  // alike بيقلّل بس: لو الحكم من غير alike (نفس الاعتقاد في الظل، ومن غير قرعة) لاعب تاني = مش متأكد. ده اللي كان بيحصل: الذاكرة بقت معلّقة فرجعنا لحكم 0.8 على لاعب تاني
  return same(v, run(lockOf(u.base, place), false)) ? v : doubt(h);
}
// نفس اللاعب أو واحد منهم مش «لاعب» (مش متأكد، غريب، أنا): alike مسموحله يحوّل لاعب لـ«مش متأكد» بس
const idOf = v => v.status === 'enemy' ? 'e:' + (v.who?.id ?? '') : v.status === 'ally' ? 'a:' + (v.ally?.id ?? '') : v.status === 'down' ? 'd:' + (v.id ?? '') : null;
export const same = (on, off) => { const a = idOf(on); return !a || a === idOf(off); };
// التصوير في اللوبي: ألوان الشخص o (هيكل الكشف العادي) من الكادر ده، بنفس الحكم بالبكسل (الماسك الصغير، والكبير لو الموبايل على الدرجة الكاملة، فالتصوير والطلقة بنفس النوع). null = الماسكات لسه ماتركّبتش، والبصمة القديمة بس هي اللي بتتبعت
export async function grab(det, o, opt = {}) {   // opt.mul: لقطة بالكبير للعرض بس (wear.js)، حتى لو الدرجة light
  const c = det.cue, v = det.v; if (!c?.have?.sel || !det.w || !o?.m || !v?.videoWidth) return null;
  const m = o.m, b = o.box, e = o.torso * .25, box = { x0: m.sx + (b[0] - e) * m.k, y0: m.sy + (b[1] - e) * m.k, x1: m.sx + (b[2] + e) * m.k, y1: m.sy + (b[3] + e) * m.k, score: 1 };
  for (let i = 0; det.busy || det.checking || c.fitting; i++) { if (i > 150) return null; await sleep(10); }
  det.busy = true; let r = null;
  // EYE2.wear من غير who: الألوان للكارت بس، فالكبير (لبس وحاجات من غير جلد ولا شعر) على أي درجة لو اتحمّل (التصوير مش مستعجل). who مفتوح: زي ما هو (الكبير على full بس)، عشان التصوير والطلقة يبقوا نفس النوع
  const mul = !!c.have.mul && (opt.mul || c.tier === 'full' || !!EYE2.wear && !EYE2.who);
  try { const bmp = await createImageBitmap(v); r = await det.ask({ t: 'sharp', bmp, vw: v.videoWidth, vh: v.videoHeight, zoom: 1, pts: [{ x: 0, y: 0 }], r: 1, box, mul, pose: false, max: Infinity, smear: 0, who: true }, [bmp], 4000, 'who stuck'); } catch (err) { console.warn(err); } finally { det.busy = false; }
  if (!r?.wear || !r.map) return null; const B = bodyOf(o, box, r.wear.kind, v.videoHeight);
  // n وluma لرفض اللقطة (wear.js judge): بكسلات اللبس في القصّة، ونور القصّة قبل التفتيح
  const q = pick(r.wear, r.map, B.box, B, 0, 0, WHO.cap, WHO.need); let up = 0, low = 0; if (q && B.hip != null) for (const z of q.Z) { if (z === 1) up++; else if (z === 2) low++; }
  // quad: رباعي الجذع والفخدين (الكتفين، الوسط، الركب) بكسل الكادر: بكسلات العرض لما الماسك مش الكبير (الدراعات والرقبة برّه من غير فلتر جلد باللون)
  const P = o.p, ok = i => P?.[i]?.s > .4, quad = [11, 12, 24, 26, 25, 23].every(ok) ? [11, 12, 24, 26, 25, 23].map(i => [m.sx + P[i].x * m.k, m.sy + P[i].y * m.k]) : null;
  return { w: r.wear, map: r.map, B, n: q?.n || 0, up, low, quad, luma: r.luma ?? -1 };
}
// آخر التصوير: البصمة القديمة (للمراية والاحتياطي) ومعاها الألوان. G: نتايج grab
export async function seal(sig, grabs, disp = []) {   // disp: لقطات بالكبير للعرض بس (wear)
  const G = (await Promise.all(grabs)).filter(Boolean), of = need => palette(G.map(g => pick(g.w, g.map, g.B.box, g.B, 0, 0, WHO.cap, need))), pal = of(WHO.need); if (!pal || !sig) return sig;
  // EYE2.wear: مربعات الكارت من wear.js (OKLab، وسيط البكسلات الحقيقية). all/up/low (الهوية) زي ما هم. نفس شكل rgb فـvalidPal مابيتغيّرش
  if (EYE2.wear) {   // المربعات من لقطات الكبير لو فيه، وإلا من لقطات التصوير (والصغير بالرباعي بس)
    const W = await import('./wear.js'), D = (await Promise.all(disp)).filter(g => g?.w?.kind === 'mul'), S = D.length ? D : G.filter(g => g.w.kind === 'mul' || g.quad);   // الخفيف من غير رباعي (الهيكل مش واثق) = الدراعات والرقبة جوه: ماتدخلش
    const q = W.swatches(S.map(g => ({ v: pick(g.w, g.map, g.B.box, g.B, 0, 0, WHO.cap, WHO.need), map: g.map, quad: g.w.kind === 'mul' ? null : g.quad }))); pal.rgb = q?.length ? q : [];   // مفيش لقطة تنفع = من غير مربعات (الكارت «مبدئي») بدل ألوان الهوية اللي فيها الجلد
  }
  return last.views ? { ...sig, pal, palv: WHO.views.map(of) } : { ...sig, pal };   // palv: القياس بس، مابيتبعتش
}
