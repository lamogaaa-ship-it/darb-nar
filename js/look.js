// بصمة اللبس والحسم: ده لاعب معانا، ولا غريب، ولا صورتي في المراية. حسابات بس، من غير متصفح، عشان تتقاس بسهولة.
// العينات: ثلاث مناطق (فوق الصدر، البطن، الرجلين)، كل منطقة قايمة ألوان RGB. light: متوسط لون الخلفية.
const HUES = 12, SHADES = 3, GREYS = 6; export const BINS = HUES * SHADES + GREYS;
const lin = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2)), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const cbrt = Math.cbrt;

// معامل تصحيح لكل قناة: بيشيل لون اللمبة والظلمة، بس مش بالكامل عشان لون الخلفية نفسه مايلخبطش
export function balance(light, { tint = .3, gain = .6 } = {}) {
  if (!light) return [1, 1, 1]; const l = light.map(v => Math.max(v, .002)), y = .3 * l[0] + .6 * l[1] + .1 * l[2];
  const g = Math.pow(clamp(.2 / y, .4, 14), gain); return l.map(v => g * Math.pow(clamp(y / v, .5, 2), tint));
}
const lab = (r, g, b) => { // OKLab: المسافة فيه قريبة من اللي العين بتشوفه
  const l = cbrt(.4122 * r + .5363 * g + .0815 * b), m = cbrt(.2119 * r + .6807 * g + .1074 * b), s = cbrt(.0883 * r + .2817 * g + .63 * b);
  return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s];
};
function part(px, w) {
  const n = px ? px.length / 3 : 0; if (n < 40) return null; const h = new Float32Array(BINS), mean = [0, 0, 0], L = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [l0, a, b] = lab(lin[px[i * 3]] * w[0], lin[px[i * 3 + 1]] * w[1], lin[px[i * 3 + 2]] * w[2]), l = clamp(l0, 0, 1.1); mean[0] += l; mean[1] += a; mean[2] += b; L[i] = l;
    const c = Math.hypot(a, b), col = clamp((c - .025) / .04, 0, 1);
    if (col > 0) { const hu = (Math.atan2(b, a) / (2 * Math.PI) + 1) % 1 * HUES, f = Math.floor(hu) % HUES, q = hu - Math.floor(hu), s = clamp(l / .95 * (SHADES - 1), 0, SHADES - 1.001), sf = Math.floor(s), sq = s - sf; for (const [k, v] of [[f, 1 - q], [(f + 1) % HUES, q]]) { h[k * SHADES + sf] += v * (1 - sq) * col; h[k * SHADES + sf + 1] += v * sq * col; } }
    const g = clamp(l / .95 * (GREYS - 1), 0, GREYS - 1.001), gf = Math.floor(g); h[HUES * SHADES + gf] += (1 - g + gf) * (1 - col); h[HUES * SHADES + gf + 1] += (g - gf) * (1 - col);
  }
  for (let k = 0; k < 3; k++) mean[k] /= n; let sd = 0; for (const l of L) sd += (l - mean[0]) ** 2; // الكاروهات والطباعة بتبان في التفاوت
  return [...mean, Math.sqrt(sd / n), ...Array.from(h, v => v / n)].map(v => +v.toFixed(3));
}
export function signature(s, opt) { const w = balance(s.light, opt), up = part(s.up, w), mid = part(s.mid, w), low = part(s.low, w); return { up: up || mid, mid: mid || up, low }; }
export function average(list) {
  const f = k => { const v = list.map(s => s[k]).filter(Boolean); return v.length >= Math.min(2, list.length) ? v[0].map((_, i) => +(v.reduce((t, a) => t + a[i], 0) / v.length).toFixed(3)) : null; };
  return { up: f('up'), mid: f('mid'), low: f('low') };
}
// البصمة بتيجي من موبايل تاني، فلازم تبقى أرقام بالطول الصح
const row = a => Array.isArray(a) && a.length === BINS + 4 && a.every(Number.isFinite);
export const validSig = s => !!s && row(s.up) && row(s.mid) && (s.low == null || row(s.low));
// فروق جزء واحد: شكل التوزيع، الفاتح والغامق، اللون، والتفاوت
export const FEATS = 4;
export function diff(a, b) { let s = 0; for (let i = 4; i < 4 + BINS; i++) s += Math.sqrt(a[i] * b[i]); return [1 - Math.min(1, s), Math.abs(a[0] - b[0]), Math.hypot(a[1] - b[1], a[2] - b[2]), Math.abs(a[3] - b[3])]; }
// الأوزان متظبطة على نص الأشخاص ومتقاسة على النص التاني (tests/fit.mjs)
export const FIT = { top: [3.28, -4.74, 0, -12.6, -17.77], low: [.71, -3.67, -4.42, 0, -11.62], none: 0 };
const dot = (w, f) => w[0] + f.reduce((t, v, i) => t + v * w[i + 1], 0);
// درجة الشبه: فوق الصفر يعني غالبًا هو، وتحته غالبًا مش هو
export function score(a, b, fit = FIT) { if (!a?.up || !b?.up) return -9; const u = diff(a.up, b.up), m = diff(a.mid, b.mid); return dot(fit.top, u.map((v, i) => (v + m[i]) / 2)) + (a.low && b.low ? dot(fit.low, diff(a.low, b.low)) : fit.none); }
export const similar = (a, b) => 1 / (1 + Math.exp(-score(a, b)));

export const RULE = { min: .8, gap: .8 };
// scores: [{ id, self, s }] متوسط الدرجات عبر اللقطات
export function decide(scores, rule = RULE) {
  if (!scores.length) return { status: 'none', score: 0 };
  const r = [...scores].sort((a, b) => b.s - a.s), [a, b] = r, score = 1 / (1 + Math.exp(-a.s));
  if (a.s < rule.min) return { status: 'stranger', score };
  if (a.self) return { status: 'mirror', score };
  if (b && a.s - b.s < rule.gap) return { status: 'unsure', score };
  return { status: 'enemy', id: a.id, score };
}

// مكان خاص (HIT_PLAN 4.1): كل اللي في الكاميرا لاعبين، فالسؤال «أنهي واحد» مش «لاعب ولا غريب». mate: لو زميل وخصم أقرب لبعض من كده مفيش ضرر
export const CLOSE = { mate: 1.2 };
// players: [{ id, sig, ally, down }] كل الباقيين، الأحياء والواقعين. lit: لبسه متشاف في اللقطة. lock بتقول القرار ده من لبسه ولا من المكان
export function among(scores, players, lit = true, rule = CLOSE) {
  const v = decide(scores); if (v.status === 'mirror' || !players.length) return v;                      // فحص المراية زي 0.8 بالظبط
  const yes = (id, score) => ({ status: 'enemy', id, score, lock: v.status === 'enemy' && v.id === id ? 'look' : 'place' });
  if (players.length === 1 && !players[0].ally) return players[0].down ? { status: 'down', score: v.score } : yes(players[0].id, 1);   // اتنين بس: أي حد قدامي هو الخصم
  if (players.some(p => !p.sig)) return v; if (!lit) return { status: 'unsure', score: 0 };             // حد من غير بصمة، أو لبسه مش باين: مفيش «أقرب» نثق فيه
  const r = players.map(p => ({ p, s: scores.find(q => q.id === p.id)?.s ?? -9 })).sort((a, b) => b.s - a.s), [a] = r, score = 1 / (1 + Math.exp(-a.s));
  if (r.some(q => !q.p.ally !== !a.p.ally && a.s - q.s < rule.mate)) return { status: 'unsure', score }; // أقرب اتنين خصم وزميل: مفيش ضرر
  return a.p.down ? { status: 'down', score } : yes(a.p.id, score);                                      // أقرب اتنين خصوم: الأقرب
}
