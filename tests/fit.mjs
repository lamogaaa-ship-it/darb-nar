// بيظبط أوزان js/look.js على نص الأشخاص بس (tune)، ويقيس الفصل على النص التاني (test).
// node tests/record.mjs tests/data/new.json && node tests/fit.mjs tests/data/new.json
import { readFileSync } from 'fs';
import { signature, average, diff } from '../js/look.js';
const P = JSON.parse(readFileSync(process.argv[2])), raws = w => w.map(r => r.people.find(o => Math.abs((o.sh.x + o.hip.x) / 2 - 128) < o.torso)?.raw).filter(Boolean), D = {}; for (const k in P) { D[k] = { e: {}, t: {} }; for (const l in P[k].e) D[k].e[l] = raws(P[k].e[l]); for (const l in P[k].t) D[k].t[l] = P[k].t[l].map(raws); }
// الخلفية في الصور ثابتة لكل شخص، وفي اللعب بتتغير. بنلخبط لون الخلفية عشان الضبط مايعتمدش عليها زيادة.
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, gs = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd());
const shake = () => { const y = Math.exp(gs() * .45), t = [gs(), gs(), gs()].map(v => y * Math.exp(v * .1)); return r => ({ ...r, light: r.light.map((v, i) => v * t[i]) }); };
const ids0 = Object.keys(D).sort(), ids = ids0, tune = ids.filter((_, i) => i % 2 === 0), test = ids.filter((_, i) => i % 2);
const LT = ['normal', 'warm', 'cool', 'dim', 'dark'];
function pairs(set, opt) {
  seed = 5;  const E = {}, T = []; for (const k of set) { E[k] = {}; for (const l of ['normal', 'dark']) { const z = shake(), g = D[k].e[l].map(r => signature(z(r), opt)).filter(s => s.up); E[k][l] = g.length >= 4 ? average(g) : null; } for (const l of LT) for (const p of D[k].t[l]) { const z = shake(), g = p.slice(1).map(r => signature(z(r), opt)).filter(s => s.up); if (g.length) T.push({ k, l, s: g[0] }, { k, l, s: g.at(-1) }); } }
  const X = []; for (const t of T) for (const k of set) for (const el of t.l === 'dark' ? ['normal', 'dark'] : ['normal']) { const e = E[k][el]; if (!e) continue; const u = diff(e.up, t.s.up), m = diff(e.mid, t.s.mid), lo = e.low && t.s.low ? diff(e.low, t.s.low) : null; X.push({ y: k === t.k ? 1 : 0, l: t.l + (el === 'dark' ? '_same' : ''), f: [1, ...u.map((v, i) => (v + m[i]) / 2), lo ? 1 : 0, ...(lo || [0, 0, 0, 0])] }); } return X;
}
function fit(X) { // انحدار لوجستي، والفروق أوزانها سالبة دايمًا
  const pos = X.filter(x => x.y).length, cp = .5 / pos, cn = .5 / (X.length - pos), w = new Float64Array(10), v = new Float64Array(10), sc = [1, 1, 3, 6, 6, 1, 1, 3, 6, 6];
  for (let it = 0; it < 6000; it++) { const g = new Float64Array(10); for (const x of X) { let z = 0; for (let i = 0; i < 10; i++) z += w[i] * x.f[i] * sc[i]; const e = (1 / (1 + Math.exp(-z)) - x.y) * (x.y ? cp : cn); for (let i = 0; i < 10; i++) g[i] += e * x.f[i] * sc[i]; } for (let i = 0; i < 10; i++) { v[i] = .9 * v[i] - 1.2 * (g[i] + .0006 * w[i]); w[i] += v[i]; if (i % 5 && w[i] > 0) { w[i] = 0; v[i] = 0; } } }
  return Array.from(w, (x, i) => +(x * sc[i]).toFixed(2));
}
const val = (w, x) => x.f.reduce((s, v, i) => s + v * w[i], 0);
function auc(X, w) { const p = X.filter(x => x.y).map(x => val(w, x)), n = X.filter(x => !x.y).map(x => val(w, x)).sort((a, b) => a - b); let s = 0; for (const a of p) { let lo = 0, hi = n.length; while (lo < hi) { const m = lo + hi >> 1; n[m] < a ? lo = m + 1 : hi = m; } s += lo; } return +(s / p.length / n.length).toFixed(4); }
let best; for (const tint of [0, .3, .6, .9]) for (const gain of [0, .3, .6, .9]) { const X = pairs(tune, { tint, gain }), w = fit(X), a = auc(X, w); console.log({ tint, gain, auc_tune: a }); if (!best || a > best.a) best = { a, w, opt: { tint, gain } }; }
const Z = pairs(test, best.opt), by = l => auc(Z.filter(x => x.l === l), best.w); console.log('أحسن اختيار على tune', best.opt, best.a, 'على test', auc(Z, best.w), Object.fromEntries([...new Set(Z.map(x => x.l))].map(l => [l, by(l)])));
console.log('FIT', JSON.stringify({ top: best.w.slice(0, 5), low: best.w.slice(5), none: 0 }));
const X = pairs(tune, best.opt); for (const th of [-1, -.5, 0, .5, 1, 1.5, 2]) { const r = (A, y) => (A.filter(x => x.y === y && val(best.w, x) >= th).length / A.filter(x => x.y === y).length * 100).toFixed(1); console.log('عتبة', th, 'tune نفس الشخص', r(X, 1), 'غيره', r(X, 0)); }
