// تصحيح ألوان الطلقة تحت «الكشّاف التكتيكي» (CAM2.torch) من غير تصوير تاني: البصمة اتاخدت في نور الأوضة، والكشّاف أبيض بارد ومركّز على الشخص أكتر من الخلفية.
// نفس الشخص (نفس التتبّع) كام كادر قبل التنوير وبعده = نسبة نور لكل قناة، للشخص وللخلفية. بعدها ألوان أي طلقة والكشّاف منوّر بتتقسم على النسبة، متظبطة بالمسافة (الشدة 1/م²).
// مفيش هوية هنا خالص: النور واحد على كل الناس، فتتبّع غلط مايسمّمش بصمة حد. أرقام بس: مفيش صورة بتتخزن، ومفيش حاجة بتتبعت.
//   const f = new TorchFix(at => منوّر؟)   f.see(w, tid, dist, at) من كل ماسك فيه لبس (who.js learn)   f.fix(w, dist, at) → w نفسه (مطفي) أو نسخة متصحّحة، أو null = منوّر ولسه مفيش نسبة (الحكم من الاستمرار: recall)
export const FIX = { pre: 2500, settle: 300, post: 2500, n: 3, min: 200, keep: 60000, lo: .2, up: 4, black: .5 };   // black: ضوضاء الضلمة بترفع الأسود (السالب بيتقص على صفر)، فاللبس الغامق كان بيطلع أفتح من بصمته: بيتشال نص درجة من 255 بعد القسمة (e/torch-wire، على 6 م). 0 = من غيره. pre/post: أبعد كادر قبل/بعد التنوير (مللي). settle: التعريض بيهدى. n: كام زوج. min: أقل بكسلات. keep: النسبة بتفضل صالحة لنفس الأوضة. lo/up: حدود
const M1 = [[.4122, .5363, .0815], [.2119, .6807, .1074], [.0883, .2817, .63]], M2 = [[.2105, .7936, -.0041], [1.978, -2.4286, .4506], [.0259, .7828, -.8087]];   // نفس أرقام lab() في who.js
const inv = m => { const [[a, b, c], [d, e, f], [g, h, i]] = m, D = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g); return [[e * i - f * h, c * h - b * i, b * f - c * e], [f * g - d * i, a * i - c * g, c * d - a * f], [d * h - e * g, b * g - a * h, a * e - b * d]].map(r => r.map(v => v / D)); };
const I1 = inv(M1), I2 = inv(M2), mul = (m, x, y, z) => m.map(r => r[0] * x + r[1] * y + r[2] * z), rgbOf = (L, a, b) => { const q = mul(I2, L, a, b); return mul(I1, q[0] ** 3, q[1] ** 3, q[2] ** 3); }, labOf = (r, g, b) => { const q = mul(M1, r, g, b); return mul(M2, Math.cbrt(q[0]), Math.cbrt(q[1]), Math.cbrt(q[2])); };
const mid = L => { const s = [...L].sort((a, b) => a - b); return s[s.length >> 1]; }, lum = v => v[0] * .3 + v[1] * .6 + v[2] * .1;
// متوسط خطي لبكسلات اللبس من غير المحروق
export function meanOf(w) { const m = [0, 0, 0]; let n = 0; for (let j = 0; j < w.n; j++) { if (w.q && w.q[j] < 128 || Math.max(w.rgb[j * 3], w.rgb[j * 3 + 1], w.rgb[j * 3 + 2]) > 249) continue; const c = rgbOf(w.f[j * 3], w.f[j * 3 + 1], w.f[j * 3 + 2]); for (let k = 0; k < 3; k++) m[k] += c[k]; n++; } return n >= FIX.min ? m.map(v => Math.max(1e-4, v / n)) : null; }
const down = v => v > 0 ? Math.max(0, v ** (1 / 2.2) - FIX.black / 255) ** 2.2 : 0;
export class TorchFix {
  constructor(lit) { this.lit = lit; this.wipe(); }
  wipe() { this.off = []; this.pairs = []; this.k = null; this.was = false; this.onAt = -1e9; }
  see(w, tid, dist, at) {
    if (this.lit(at) === 'mid') return;   // انتقال: لا «قبل» ولا «بعد»
    const lit = !!this.lit(at); if (lit && !this.was) { this.onAt = at; this.pairs = []; } this.was = lit; if (!w?.n || !w.bg || tid == null || !(dist > 0) || lit && (at - this.onAt < FIX.settle || at - this.onAt > FIX.post || this.pairs.length >= FIX.n)) return;
    const p = meanOf(w); if (!p) return; if (!lit) { this.off = [...this.off, { p, bg: w.bg, tid, at }].slice(-FIX.n); return; }
    const L = this.off.filter(o => o.tid === tid && this.onAt - o.at < FIX.pre), a = L[L.length - 1 - this.pairs.length % Math.max(1, L.length)]; if (!a) return;
    const bg = w.bg.map((v, c) => v / a.bg[c]); this.pairs.push({ bg, rel: p.map((v, c) => v / a.p[c] / bg[c]), dist }); const G = f => [0, 1, 2].map(c => mid(this.pairs.map(q => f(q)[c]))); this.k = { bg: G(q => q.bg), rel: G(q => q.rel), dist: mid(this.pairs.map(q => q.dist)), at };
  }
  gains(dist, at) { const k = this.k; if (!k || at - k.at > FIX.keep) return null; const s = dist > 0 ? Math.min(FIX.up, (k.dist / dist) ** 2) : 1, m = lum(k.bg); return k.bg.map((v, c) => Math.max(FIX.lo, v / m * (1 + (k.rel[c] - 1) * s))); }
  fix(w, dist, at) {
    const lit = this.lit(at); if (!w?.n || !lit) return w; if (lit === 'mid') return null; const g = this.gains(dist, at); if (!g) return null; const f = new Float32Array(w.f.length); for (let j = 0; j < w.n; j++) { const c = rgbOf(w.f[j * 3], w.f[j * 3 + 1], w.f[j * 3 + 2]), q = labOf(down(c[0] / g[0]), down(c[1] / g[1]), down(c[2] / g[2])); f[j * 3] = q[0]; f[j * 3 + 1] = q[1]; f[j * 3 + 2] = q[2]; } return { ...w, f };
  }
}
