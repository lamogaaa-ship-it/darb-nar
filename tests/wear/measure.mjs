// مسار (د) التقاط اللون: دقة مربعات اللوبي على مجموعة الـ17 شخص (tests/data، محلي بس) وتحت تغيير نور بالحساب. محاكاة على الماك، مش موبايل.
//   python3 .claude/slot.py heavy tests/data/.venv/bin/python -I tests/wear/crops.py <root>   (مرة: القصّات والماسكين في tests/data/wear، وبيكمّل من مكان ما وقف)
//   python3 .claude/slot.py heavy node tests/wear/measure.mjs [--json=out.json]
// الطرق: old = الكارت بتاع 0.9.2 (oklab(up) فوق oklab(low) بعد balance، من نقط الهيكل الخام في dump.json). new = who.js palette.rgb. wear = wear.js (رفض اللقطة + swatches).
// حقيقة الأرض (مراجعة Fable بند 6 و7):
//   cam  = بكسلات اللبس اللي الكاميرا شافتها: ماسك «لبس+حاجات» ≥ 0.5 والصغير ≥ 0.5 جوه صندوق الشخص المتعلّم، من الكادر في النور العادي، ومنكمش بكسل،
//          وألوانها في النور ده. أوضاع اللبس = k-means في OKLab (لحد 4، أقل من 8% بيتشال) ووسيط كل وضع. نفس موديل الماسك اللي بيصوّر: مش مستقلة في النور العادي.
//   raw  = مستقلة: وسيط OKLab لبكسلات نقط الهيكل الخام (موديل تاني، قبل balance) في الصدر (mid) والرجلين (low)، بنفس تحويل النور.
//   retest = الكوادر الفردية قصاد الزوجية لنفس الشخص: نفس عدد المربعات، وكل مربع ليه نظير ΔE ≤ 0.03 (ده اللي «صوّر تاني» بيحسّه).
// المقاييس: ok1 = أول مربع ΔE ≤ T من وضع لبس وزنه ≥ 25%. okAll = كل المربعات ليها وضع لبس ΔE ≤ T. cov = % بكسلات اللبس في حدود T من أي مربع.
//   rawHit = الصدر والرجلين كل واحد ليه مربع ΔE ≤ 0.05. rawPure = وزن المربعات اللي ليها رقعة قريبة (≤ 0.05).
// النجاح (المدير): ΔE ≤ 0.05 (و0.03 جنبه) قصاد cam في النور العادي والدافي الخفيف. ربع النور والدافي الضلمة للهوية مش للمربعات.
import { readFileSync, writeFileSync } from 'fs';
import { sample, ground, pick, palette, explain, WHO } from '../../js/eye/who.js';
import { judge, swatches as SW, WEAR } from '../../js/eye/wear.js';
import { signature, average } from '../../js/look.js';

const ROOT = new URL('../..', import.meta.url).pathname, D = ROOT + 'tests/data/', arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
// --wear='{"lite":false}' تجربة بدايل، --lights=normal,warmlite
const OV = { ...WEAR, ...JSON.parse(arg('wear', '{}')) }, swatches = V => SW(V, OV), ONLY = arg('lights', '');
const TS = [.05, .03, .1], idx = JSON.parse(readFileSync(D + 'wear/crops.json')), BIN = readFileSync(D + 'wear/crops.bin'), dump = JSON.parse(readFileSync(D + 'dump.json'));
const LIN = v => Math.pow(v / 255, 2.2), cbrt = Math.cbrt;
const oklab = (r, g, b) => { const l = cbrt(.4122 * r + .5363 * g + .0815 * b), m = cbrt(.2119 * r + .6807 * g + .1074 * b), s = cbrt(.0883 * r + .2817 * g + .63 * b); return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s]; };
const ok8 = c => oklab(LIN(c[0]), LIN(c[1]), LIN(c[2])), dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const N = 256 * 256, lumaOf = d => { let s = 0, n = 0; for (let i = 0; i < d.length; i += 4 * 97) { s += d[i] * .3 + d[i + 1] * .6 + d[i + 2] * .1; n++; } return s / n; };
const med = a => { const q = [...a].sort((x, y) => x - y); return q[q.length >> 1]; };
function rec(r) {
  const o = r.off, rgb = BIN.subarray(o, o + N * 3), cloth = BIN.subarray(o + N * 3, o + N * 4), sel = BIN.subarray(o + N * 4, o + N * 5), sm = BIN.subarray(o + N * 5, o + N * 5 + r.sw * r.sh * 3);
  const px = new Uint8ClampedArray(N * 4); for (let i = 0; i < N; i++) { px[i * 4] = rgb[i * 3]; px[i * 4 + 1] = rgb[i * 3 + 1]; px[i * 4 + 2] = rgb[i * 3 + 2]; px[i * 4 + 3] = 255; }
  const small = new Uint8ClampedArray(r.sw * r.sh * 4); for (let i = 0; i < r.sw * r.sh; i++) { small[i * 4] = sm[i * 3]; small[i * 4 + 1] = sm[i * 3 + 1]; small[i * 4 + 2] = sm[i * 3 + 2]; small[i * 4 + 3] = 255; }
  return { px, cloth, sel, small };
}
// نفس grab: القصّة والماسك الكبير ونور الأوضة، والجسم من الصندوق (الوسط على 0.52)
function shotOf(r, R) {
  const box = { x0: r.box[0], y0: r.box[1], x1: r.box[2], y1: r.box[3] }, ref = ground(R.small, r.sw, r.sh, box, r.vw, r.vh);
  const w = sample(R.px, 256, 256, R.cloth, 'mul', ref, R.sel), h = box.y1 - box.y0, v = pick(w, r.map, box, { hip: box.y0 + h * WHO.hip }, 0, 0, WHO.cap, WHO.need);
  let up = 0, low = 0; if (v) for (const z of v.Z) { if (z === 1) up++; else if (z === 2) low++; } return { v, map: r.map, up, low, luma: lumaOf(R.px) };
}
function gtOf(r, R, R0) {
  const { sx, sy, k } = r.map, [X0, Y0, X1, Y1] = r.pbox, on = new Uint8Array(N);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const X = sx + (x + .5) * k, Y = sy + (y + .5) * k, i = y * 256 + x; if (X >= X0 && X <= X1 && Y >= Y0 && Y <= Y1 && R0.cloth[i] >= 128 && R0.sel[i] >= 128) on[i] = 1; }
  const cam = []; for (let y = 1; y < 255; y += 2) for (let x = 1; x < 255; x += 2) { const i = y * 256 + x; if (on[i] && on[i - 1] && on[i + 1] && on[i - 256] && on[i + 256]) cam.push(ok8([R.px[i * 4], R.px[i * 4 + 1], R.px[i * 4 + 2]])); }
  return cam;
}
function modes(P, k = 4, drop = .08) {
  if (P.length < 30) return []; let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, C = [P[Math.floor(r() * P.length)]];
  while (C.length < k) { const Dd = P.map(p => Math.min(...C.map(c => dE(p, c) ** 2))), t = Dd.reduce((a, b) => a + b, 0); let u = r() * t, i = 0; for (; i < P.length - 1 && (u -= Dd[i]) > 0; i++); C.push(P[i]); }
  const lab = new Int32Array(P.length);
  for (let it = 0; it < 15; it++) { const S = C.map(() => [0, 0, 0, 0]); P.forEach((p, i) => { let b = 0, e = Infinity; C.forEach((c, j) => { const d = dE(p, c); if (d < e) { e = d; b = j; } }); lab[i] = b; S[b][0] += p[0]; S[b][1] += p[1]; S[b][2] += p[2]; S[b][3]++; }); C.forEach((c, j) => { if (S[j][3]) C[j] = [S[j][0] / S[j][3], S[j][1] / S[j][3], S[j][2] / S[j][3]]; }); }
  return C.map((c, j) => { const L = P.filter((_, i) => lab[i] === j); return { w: L.length / P.length, m: [0, 1, 2].map(q => med(L.map(p => p[q]))) }; }).filter(q => q.w >= drop).sort((a, b) => b.w - a.w);
}
// sw: [[L,a,b,w]] بترتيب الكارت
function score(sw, gt, M, raw) {
  if (!sw?.length || !gt.length || !M.length) return null; const o = {}, wt = c => c[3] ?? 1 / sw.length;
  const big = M.filter(q => q.w >= .25), first = Math.min(...(big.length ? big : M.slice(0, 1)).map(q => dE(sw[0], q.m))), each = sw.map(c => Math.min(...M.map(q => dE(c, q.m))));
  for (const T of TS) { let cov = 0; for (const p of gt) if (sw.some(c => dE(p, c) <= T)) cov++; o['ok1_' + T] = first <= T; o['okAll_' + T] = each.every(e => e <= T); o['cov_' + T] = cov / gt.length; }
  o.first = first; o.n = sw.length;
  if (raw?.length) { o.rawHit = raw.every(q => sw.some(c => dE(c, q) <= .05)); o.rawMid = !!raw[0] && sw.some(c => dE(c, raw[0]) <= .05); o.rawLow = !!raw[1] && sw.some(c => dE(c, raw[1]) <= .05); const W = sw.reduce((s, c) => s + wt(c), 0); o.rawPure = sw.reduce((s, c) => s + (raw.some(q => dE(c, q) <= .05) ? wt(c) : 0), 0) / W; o.rawE = Math.max(...raw.map(q => Math.min(...sw.map(c => dE(c, q))))); }
  return o;
}
const same = (A, B) => { if (!A?.length || !B?.length || A.length !== B.length) return false; const U = [...B]; for (const a of A) { let b = -1, e = Infinity; U.forEach((q, i) => { const d = dE(a, q); if (d < e) { e = d; b = i; } }); if (e > .03) return false; U.splice(b, 1); } return true; };
const persons = [...new Set(idx.map(r => r.person))], lights = [...new Set(idx.map(r => r.light))], R0of = new Map(); for (const r of idx) if (r.light === 'normal') R0of.set(r.i, r);
const G = { normal: [[1, 1, 1], 0], warmlite: [[.85 * 1.1, .85, .85 * .85], 0], warm: [[.45 * 1.25, .45, .45 * .7], 0], cool: [[1.6 * .85, 1.6, 1.6 * 1.2], 0], quarter: [[.25 * 1.1, .25, .25 * .9], 0], noise: [[.5, .5, .5], 6], clip: [[2.4, 2.4, 2.4], 0] };
let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const relight = (raw, L) => { const [g, s] = G[L], f = a => a && a.map((v, i) => { const lv = LIN(v) * g[i % 3]; let o = Math.round(Math.pow(Math.min(1, lv), 1 / 2.2) * 255); if (s) o = Math.max(0, Math.min(255, Math.round(o + gauss() * s))); return o; }); return { up: f(raw.up), mid: f(raw.mid), low: f(raw.low), light: raw.light && raw.light.map((v, i) => v * g[i]) }; };
const patch = (L, k) => { const P = []; for (const x of L) { const a = x[k]; if (a) for (let i = 0; i < a.length; i += 3) P.push(ok8([a[i], a[i + 1], a[i + 2]])); } return P.length ? [0, 1, 2].map(q => med(P.map(p => p[q]))) : null; };
const agg = {}, add = (k, s) => { const a = agg[k] ||= { n: 0, miss: 0, L: [] }; if (!s) a.miss++; else { a.n++; a.L.push(s); } }, rows = [];
for (const L of lights.filter(l => !ONLY || ONLY.split(',').includes(l))) for (const p of persons) {
  const recs = idx.filter(r => r.person === p && r.light === L); if (!recs.length) continue;
  const S = recs.map(r => { const R = rec(r), R0 = rec(R0of.get(r.i)); return { ...shotOf(r, R), gt: gtOf(r, R, R0) }; });
  const cam = S.flatMap(s => s.gt), M = modes(cam), raws = (dump[p]?.e?.normal || []).map(x => relight(x, L)), raw = ['mid', 'low'].map(k => patch(raws, k)).filter(Boolean);
  const twelve = Array.from({ length: 12 }, (_, i) => S[i % S.length]), lab4 = q => q?.map(c => [...ok8(c), c[3]]);
  const nrgb = palette(twelve.map(s => s.v).filter(v => v?.idx?.length), 1)?.rgb, sN = score(lab4(nrgb), cam, M, raw); add(`new|${L}`, sN);
  // wear: رفض اللقطة بالـn والـluma والنص الفوقاني (الصندوق والجيرو مش متاحين هنا) والمربعات من المقبول
  const ok = twelve.filter(s => judge({ n: s.v?.n || 0, luma: s.luma, up: s.up, low: s.low }).ok), wsw = ok.length ? swatches(ok) : null;
  const sW = score(lab4(wsw), cam, M, raw); add(`wear|${L}`, sW); const rj = agg[`rej|${L}`] ||= { r: 0, n: 0 }; rj.r += twelve.length - ok.length; rj.n += twelve.length;
  const odd = S.filter((_, i) => i % 2), even = S.filter((_, i) => !(i % 2));
  if (odd.length && even.length) for (const [m, f] of [['wear', X => swatches(X)?.map(ok8)], ['new', X => palette(X.map(s => s.v).filter(v => v?.idx?.length), 1)?.rgb.map(ok8)]]) { const q = agg[`retest|${m}|${L}`] ||= { y: 0, n: 0 }; q.n++; q.y += same(f(odd), f(even)); }
  let oldL = null, sO = null; if (raws.length) { const avg = average(raws.slice(0, 12).map(x => signature(x))); oldL = [avg.up, avg.low].filter(Boolean).map(v => v.slice(0, 3)); sO = score(oldL, cam, M, raw); add(`old|${L}`, sO); }
  // بند 12 (ع2): الفاتح منسوب لنور الخلفية (¼ln(L/scene)). نفس الشخص بخلفية أفتح أو أغمق (scene ×0.5 و×2): ألوانه لسه بتفسّره؟ (WHO.tol)
  if (L === 'normal') { const pal = palette(twelve.map(s => s.v).filter(v => v?.idx?.length), 1), t = [WHO.tol]; if (pal) for (const f of [1, .5, 2]) { const q = agg[`scene×${f}`] ||= { s: 0, n: 0 }; for (const sh of S) { if (!sh.v) continue; const w = { ...sh.v.w, scene: sh.v.w.scene * f }, h = sh.map, v = pick(w, h, { x0: -1e9, y0: -1e9, x1: 1e9, y1: 1e9 }, { hip: null }, 0, 0, WHO.cap, WHO.need); if (!v) continue; q.s += explain(v, pal, 1, WHO, t).e[0]; q.n++; } } }
  rows.push({ p, L, modes: M.map(q => +q.w.toFixed(2)), wear: wsw?.map(c => c.slice(0, 4)), new: nrgb?.map(c => c.slice(0, 4)), old: oldL, cam: M.map(q => [...q.m, q.w]), e: { old: sO?.first, new: sN?.first, wear: sW?.first } });   // أرقام بس (ألوان): للوحة قبل/بعد
}
const pct = x => (100 * x).toFixed(1), mean = (L, f) => L.reduce((s, q) => s + f(q), 0) / Math.max(1, L.length);
console.log('# التقاط اللون: محاكاة على الماك (17 شخص من tests/data، نور بالحساب)، مش موبايل. n = أشخاص');
console.log('# wear:', JSON.stringify(JSON.parse(arg('wear', '{}'))));
console.log('method|light\tn\tmiss\tok1 .05\tok1 .03\tokAll .05\tokAll .03\tcov .05\tok1 .10\trawHit .05\trawPure\tswatches\trawMid\trawLow');
for (const k of Object.keys(agg).filter(k => /^(old|new|wear)\|/.test(k)).sort()) { const a = agg[k], L = a.L; console.log([k, a.n, a.miss, pct(mean(L, q => q['ok1_0.05'])), pct(mean(L, q => q['ok1_0.03'])), pct(mean(L, q => q['okAll_0.05'])), pct(mean(L, q => q['okAll_0.03'])), pct(mean(L, q => q['cov_0.05'])), pct(mean(L, q => q['ok1_0.1'])), pct(mean(L, q => q.rawHit)), pct(mean(L, q => q.rawPure)), mean(L, q => q.n).toFixed(1), pct(mean(L, q => q.rawMid)), pct(mean(L, q => q.rawLow))].join('\t')); }
console.log('\n# الهوية (ع2): متوسط تفسير الشخص بألوانه لما نور الخلفية يتغيّر'); for (const k of Object.keys(agg).filter(k => k.startsWith('scene'))) console.log(k, pct(agg[k].s / agg[k].n) + '%');
console.log('\n# إعادة الاختبار (فردي قصاد زوجي: نفس العدد وكل مربع ΔE ≤ 0.03)، والرفض'); for (const k of Object.keys(agg).filter(k => /^(retest|rej)\|/.test(k)).sort()) { const a = agg[k]; console.log(k, a.y != null ? `${a.y}/${a.n}` : `رفض ${pct(a.r / a.n)}%`); }
const J = arg('json'); if (J) writeFileSync(J, JSON.stringify({ agg: Object.fromEntries(Object.entries(agg).map(([k, a]) => [k, a.L ? { n: a.n, miss: a.miss, ...Object.fromEntries(Object.keys(a.L[0] || {}).map(f => [f, mean(a.L, q => +q[f])])) } : a])), rows }, null, 1));
