// خامة ونقشة اللبس (WHO_PLAN 11.4، هـ10، مسار ج-عين). ورا EYE2.tex، ومابتشتغلش غير جوه who (EYE2.who).
// المشكلة: اتنين لابسين لون قريب (أسود وأسود، سترة برتقاني وسترة برتقاني) ألوانهم بتفسّر بعض، فاللون لوحده مابيفرّقش. الخامة دليل تاني: سادة / مخطط / كاروهات / منقوش.
// الطريقة (من غير تعلّم ولا شبكة عصبية): فرق لوغاريتم الإضاءة بين بكسل لبس وجيرانه على نفس شبكة العينات (who.sample: كل 2 بكسل من القصّة) = gradient نسبي، فضرب النور كله بيتشال.
//   لكل لون من ألوان اللاعب: k التباين المحلي (وسيط |∇ log Y|)، s قوة الخطوط (الهارمونيك التاني لاتجاه الـgradient بوزن مربع الشدة = coherence زي structure tensor)،
//   q الكاروهات (الهارمونيك الرابع)، o اتجاه الخطوط (cos 2θ: +1 خطوط رأسية، −1 أفقية). ومعاهم a: نفس الأرقام للبس كله.
// الحدود (WHO_PLAN 0): بكسلات اللبس اللي who.pick اختارها بس (من غير وش ولا جلد ولا شعر). أرقام بس، جوه البصمة (pal.tx)، وبتتمسح معاها آخر الماتش. مفيش صورة بتطلع.
// الملف حسابات بس: بيشتغل في الصفحة وفي node (tests/tex.mjs وtests/who/texpairs.mjs).
import { alike, validPal } from './pal.js';

export const TEX = {
  min: 40,        // أقل بكسلات (على الشبكة) للون عشان ليه خامة. أقل من كده: ساكت
  floor: .02,     // أقل L (OKLab) في اللوغاريتم: الغامق قوي ضوضاء
  near: .2,       // بكسل بيتنسب للون اللاعب الأقرب لو المسافة أقل من كده (feat، زي who.explain)
  gate: .7,       // الخامة بتدخل بس لما نسبة تفسير المرشح للأعلى ≥ gate (لبس قريب)
  sd: [.05, .15, .15, .5],   // المقياس لكل رقم في المسافة: k، s، q، o (o مضروب في قوة الخطوط)
  gamma: 1, cap: Math.log(4),   // الدليل: ×exp(−gamma × فرق المسافة)، محدود ×1/4..×4
  mutual: .6,     // «لبسكم شبه بعض»: كل واحد بيفسّر التاني 60% أو أكتر
  apart: 1.5,     // ... إلا لو مسافة الخامة بينهم أكبر من كده (الخامة بتفرّق)
};

// ---------- البكسل: gradient نسبي على شبكة العينات ----------
// w: نتيجة who.sample ({ f: [L, a, b] لكل بكسل, xy, s, W, H, n }). الشبكة مرة لكل w، والـgradient بس للبكسلات اللي بتتطلب (≤ WHO.cap)، وبيتحفظ (w.g)
function prep(w) {
  if (w.g) return w.g; const s = w.s || 2, gw = Math.ceil((w.W || 256) / s) + 1, gh = Math.ceil((w.H || 256) / s) + 1, G = new Int32Array(gw * gh).fill(-1), n = w.n, X = new Int16Array(n), Y = new Int16Array(n);
  for (let j = 0; j < n; j++) { const x = Math.round(w.xy[j * 2] / s), y = Math.round(w.xy[j * 2 + 1] / s); X[j] = x; Y[j] = y; G[y * gw + x] = j; }
  return w.g = { G, gw, gh, X, Y, ok: null, V: new Float32Array(n).fill(NaN), gx: new Float32Array(n).fill(NaN), gy: new Float32Array(n).fill(NaN), done: new Uint8Array(n) };
}
// بكسلات اللبس بس: v.ok من who.pick (كل اللي عدّى الصندوق ودواير الوش والإيد قبل التقليل لـcap، patch عند مسار د). الجار اللي برّه (وش، إيد، جلد) مابيدخلش في الفرق.
// من غير v.ok (pick النهارده): زي ما هو. لازم قبل أي grads على w ده (الفرق بيتحفظ)
export function mark(v) { if (!v?.ok || !v.w) return; const g = prep(v.w); if (!g.ok) { g.ok = v.ok; g.done.fill(0); } }
export function grads(w, J) {
  const g = prep(w), { G, gw, gh, X, Y, V, gx, gy, done, ok } = g, f = w.f, lo = TEX.floor;
  const v = j => { let q = V[j]; if (q !== q) q = V[j] = 3 * Math.log(f[j * 3] > lo ? f[j * 3] : lo); return q; };   // log Y ≈ 3 log L (OKLab)
  const at = (x, y) => { if (x < 0 || y < 0 || x >= gw || y >= gh) return -1; const j = G[y * gw + x]; return j >= 0 && (!ok || ok[j]) ? j : -1; };
  for (const j of J) {
    if (done[j]) continue; done[j] = 1; const x = X[j], y = Y[j], l = at(x - 1, y), r = at(x + 1, y), u = at(x, y - 1), d = at(x, y + 1);   // فرق مركزي (أهدى مع الضوضاء)، وأمامي/خلفي على الحافة
    gx[j] = l >= 0 && r >= 0 ? (v(r) - v(l)) / 2 : r >= 0 ? v(r) - v(j) : l >= 0 ? v(j) - v(l) : NaN; gy[j] = u >= 0 && d >= 0 ? (v(d) - v(u)) / 2 : d >= 0 ? v(d) - v(j) : u >= 0 ? v(j) - v(u) : NaN;
  }
  return g;
}
// أرقام الخامة لمجموعة بكسلات (أماكنها في w). بيرجّع [k, s, q, o, n] أو null لو أقل من min. k = متوسط |∇ log Y| (من غير ترتيب: أسرع)
export function desc(w, J, min = TEX.min) {
  const { gx, gy } = grads(w, J); let N = 0, K = 0, M2 = 0, c2 = 0, s2 = 0, c4 = 0, s4 = 0;
  for (const j of J) { const x = gx[j], y = gy[j]; if (!(x === x && y === y)) continue; const m2 = x * x + y * y; N++; if (m2 < 1e-12) continue; K += Math.sqrt(m2); const a = x * x - y * y, b = 2 * x * y; M2 += m2; c2 += a; s2 += b; const ca = a / m2, sb = b / m2; c4 += m2 * (ca * ca - sb * sb); s4 += m2 * 2 * ca * sb; }
  if (N < min) return null; const S = Math.hypot(c2, s2), r = v => Math.round(v * 1000) / 1000;
  return [r(K / N), r(M2 ? S / M2 : 0), r(M2 ? Math.hypot(c4, s4) / M2 : 0), r(S ? c2 / S : 0), N];
}
const d2 = (F, i, c) => (F[i * 3] - c[0]) ** 2 + (F[i * 3 + 1] - c[1]) ** 2 + (F[i * 3 + 2] - c[2]) ** 2;
// بكسلات v (who.pick) لكل لون من ألوان cols ([[fa, fb, fl, w]]): أماكنها في v.w
function split(v, cols) {
  const out = cols.map(() => []), lim = TEX.near * TEX.near;
  for (let i = 0; i < v.F.length / 3; i++) { let b = -1, e = lim; for (let c = 0; c < cols.length; c++) { const q = d2(v.F, i, cols[c]); if (q < e) { e = q; b = c; } } if (b >= 0) out[b].push(v.idx[i]); }
  return out;
}
// نوع الخامة من الأرقام (للعرض والتقرير بس): سادة / مخطط / كاروهات / منقوش
export function kind(t) { if (!t) return null; const [k, s, q] = t; return k < .03 ? 'plain' : s >= .35 ? 'stripe' : q >= .22 && s < .15 ? 'check' : 'print'; }   // للعرض والتقرير بس: القرار بالمسافة على الأرقام نفسها

// ---------- التصوير: الخامة لكل لون من ألوان اللاعب ----------
// picks: [who.pick(...)] من لقطات التصوير (نفس اللي اتعمل منها pal)، pal: نتيجة who.palette. بيرجّع tx أو null
export function texPal(picks, pal) {
  if (!pal?.all?.length) return null; const per = pal.all.map(() => []), all = [];
  for (const v of picks) { if (!v?.F?.length) continue; mark(v); const S = split(v, pal.all); for (let c = 0; c < S.length; c++) per[c].push([v.w, S[c]]); all.push([v.w, Array.from(v.idx)]); }
  const merge = L => { const D = L.map(([w, J]) => desc(w, J, 1)).filter(Boolean); const n = D.reduce((s, d) => s + d[4], 0); if (n < TEX.min) return null; return [0, 1, 2, 3].map(k => Math.round(D.reduce((s, d) => s + d[k] * d[4], 0) / n * 1000) / 1000).concat(n); };   // متوسط بوزن عدد البكسلات
  const c = per.map(merge), a = merge(all); if (!a) return null; return { v: 1, c: c.map(t => t ? t.slice(0, 4) : null), a: a.slice(0, 4) };
}
// اللي جاي من الشبكة: أرقام بس بالطول الصح
const row = t => Array.isArray(t) && t.length === 4 && t.every(Number.isFinite) && t.every(v => Math.abs(v) <= 10);
export const validTex = (tx, pal) => !!tx && tx.v === 1 && row(tx.a) && Array.isArray(tx.c) && tx.c.length === (pal?.all?.length ?? tx.c.length) && tx.c.every(t => t === null || row(t));

// ---------- الطلقة: بُعد خامة اللي تحت العلامة عن خامة اللاعب ----------
// v: who.pick للطلقة، pal فيه tx. بيرجّع { d: المسافة (0 = نفس الخامة)، n: البكسلات اللي اتقارنت } أو null (ساكت)
const dist = (a, b) => { const S = TEX.sd; return Math.abs(a[0] - b[0]) / S[0] + Math.abs(a[1] - b[1]) / S[1] + Math.abs(a[2] - b[2]) / S[2] + Math.abs(a[3] - b[3]) * Math.min(a[1], b[1]) / S[3]; };
export function texDist(v, pal) {
  const tx = pal?.tx; if (!v?.F?.length || !validTex(tx, pal)) return null; mark(v); const S = split(v, pal.all); let s = 0, n = 0;
  for (let c = 0; c < S.length; c++) { if (!tx.c[c] || S[c].length < TEX.min) continue; const t = desc(v.w, S[c]); if (!t) continue; s += dist(t, tx.c[c]) * t[4]; n += t[4]; }
  if (!n) { const t = desc(v.w, Array.from(v.idx)); if (!t) return null; return { d: Math.round(dist(t, tx.a) * 1000) / 1000, n: t[4], all: true }; }   // مفيش لون كفاية لوحده: الخامة كلها
  return { d: Math.round(s / n * 1000) / 1000, n };
}

// ---------- اللوبي (مسار د): «لبسكم شبه بعض» ----------
// A وB: ألوان لاعبين (pal، ولو فيهم tx الخامة بتتحسب). mutual: أقل الاتنين من «A بتتفسّر بـB» و«B بتتفسّر بـA» (pal.js alike)
// alike: true = اقتراح «لبسكم شبه بعض» (WHO 3.6)، بنفس حكم twinsOf في who.js بالظبط (mutual ≥ BEL.alike.mutual، لون بس). tex بيتقال للمعلومة بس
//   (مراجعة Fable بند 5: الخامة كانت بتشيل التحذير في 12 من 13 زوج شبيه، والقاعدة ماشية بالون بس، فكانت هتشتغل على ناس اللوبي ماحذّرهمش)
export function lookAlike(A, B) {
  if (!validPal(A) || !validPal(B)) return { mutual: 0, tex: null, alike: false }; const mutual = Math.min(alike(A, B), alike(B, A));
  const tex = validTex(A.tx, A) && validTex(B.tx, B) ? Math.round(dist(A.tx.a, B.tx.a) * 100) / 100 : null;
  return { mutual: Math.round(mutual * 100) / 100, tex, alike: mutual >= TEX.mutual };
}
