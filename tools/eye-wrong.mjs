// تقسيمة الغلط بالطريق ومنحنى المقايضة للضرب المتسامح (مكتب القياس، 23 ديسمبر). كله offline من خام hit-game. محاكاة على الماك، مش موبايل.
//   node tools/eye-wrong.mjs paths <res.json> [--eye=part,pair,zoom,aim]     كل إصابة غلط (لازق/بعيد) اتحسبت بأنهي طريق وعلى أنهي بُعد
//   node tools/eye-wrong.mjs curve <res.json> [--json=ملف]                  مسح ثوابت pair/aim/fine: جدول الأعلى جزء اللي بيعدّي البوابة، والتأكيد على النص التاني
// الطريق (ablation بالترتيب): aim (المكان المتوقع) ← zoom (القصّة الصغيرة fine) ← pair ← سطر rule() (both · lone+deep · pose · lone).  «خارج النموذج» = إصابة مسجّلة والنموذج بيقول لأ (مهلة fall/by القديم، جسم غريب...).
// بُعد الغلط عن الجسم بالدرجات: tests/data/eye-out/deg-tune.json (محسوب من ماسكات lab).
import { readFileSync, writeFileSync } from 'fs';
import { pathToFileURL } from 'url';
import { resolve } from 'path';
const A = process.argv.slice(2), cmd = A[0], file = A.find((a, i) => i > 0 && !a.startsWith('--')), arg = (k, d) => A.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
import { ROOT, PX, P0, rule, at, verdict, REC, rec, anchored, model } from './eye-core.mjs';
const EYE = (arg('eye', 'part,pair,zoom,aim')).split(',').reduce((o, k) => (o[k] = true, o), {});
const R = JSON.parse(readFileSync(file)), DEG = JSON.parse(readFileSync(ROOT + '/tests/data/eye-out/deg-tune.json')), key = r => [r.id, r.n, r.k, r.d, r.x, r.y].join('/');
const by = (f, g) => { const o = {}; for (const r of R.filter(f)) { const k = g(r); o[k] = (o[k] || 0) + 1; } return o; };
const wrongs = k => R.filter(r => r.k === k && model(r, EYE, P0, 0) === 'hit');
const bandOf = r => { const e = DEG[key(r)]; return r.k === 'ring' ? (e < 1 ? '0.7..1' : e < 1.5 ? '1..1.5' : '1.5..2') : (e < 6 ? '4..6' : e < 9 ? '6..9' : '9+'); };
const pathOf = r => {
  const raw = r.h[0][3]; if (!raw?.box) return 'خارج النموذج: مفيش صندوق (' + r.h[0][0] + ', fall ' + r.fall + ')';
  if (anchored(r)) return 'خارج النموذج: ' + (r.h[0][5] || '') + ' fall ' + r.fall;
  const no = (k) => { const o = { ...EYE }; for (const x of k) o[x] = false; return verdict(r, o, P0, 0)[0] === 'hit'; };
  const lo = raw.lo != null ? ' +ضعيف' : '';
  if (EYE.aim && !no(['aim'])) return 'aim (المكان المتوقع)' + lo;
  if (EYE.zoom && !no(['aim', 'zoom'])) return 'zoom (fine)' + lo;
  if (EYE.pair && !no(['aim', 'zoom', 'pair'])) return 'pair' + lo;
  return 'rule: ' + verdict(r, { pair: false, zoom: false, aim: false }, P0, 0)[1] + lo;
};
if (cmd === 'paths') {
  console.log(`مفاتيح ${Object.keys(EYE).join('+')} · ${R.length} طلقة · محاكاة على الماك، مش موبايل`);
  // تحقق: rule() بتاعتي = pixel.js rule على كل الطلقات
  { let n = 0, d = 0; for (const r of R) { const raw = r.h[0][3]; if (!raw?.box) continue; const a = verdict(r, { pair: false, zoom: false, aim: false }, P0, 0); PX.PIX.pair = P0.pair; const v = PX.rule(a[3].sel, a[3].mul, raw.wide != null, raw.deep != null, raw.u || 0, a[3].z); n++; if ((v === 'hit') !== (a[0] === 'hit')) d++; } console.log(`تحقق rule: ${n} طلقة، اختلاف ${d}`); }
  for (const k of ['ring', 'far']) {
    const W = wrongs(k), tot = R.filter(r => r.k === k).length; console.log(`\n${k}: ${W.length} إصابة غلط من ${tot} (${(W.length / tot * 100).toFixed(1)}%)`);
    const P = by(r => W.includes(r), pathOf), B = by(r => W.includes(r), r => bandOf(r)), X = {}; for (const r of W) { const c = pathOf(r) + ' | ' + bandOf(r); X[c] = (X[c] || 0) + 1; }
    console.log('بالطريق:', JSON.stringify(P)); console.log('بالبُعد (درجة من الجسم):', JSON.stringify(B)); console.log('طريق × بُعد:', Object.entries(X).sort((a, b) => b[1] - a[1]).map(([a, b]) => `${a} = ${b}`).join(' · '));
  }
} else if (cmd === 'curve') {
  // نص الصور (id زوجي/فردي بالترتيب): نختار على A ونأكّد على B
  const ids = [...new Set(R.map(r => r.id))].sort((a, b) => a - b), half = new Map(ids.map((id, i) => [id, i % 2])), GR = { الباينين: r => r.k === 'body' && cats(r).includes('all'), الجزء: r => r.k === 'body' && cats(r).includes('part'), اللازق: r => r.k === 'ring', البعيد: r => r.k === 'far', الموبايل: r => r.k === 'phone' };
  const CASES = Object.fromEntries(JSON.parse(readFileSync(ROOT + '/tests/data/coco/pixel/cases.json')).map(c => [c.id, c])); function cats(r) { return CASES[r.id]?.people.find(p => p.n === r.n)?.cats || []; }
  const pc = (L, f) => L.length ? L.filter(f).length / L.length * 100 : NaN;
  const grid = []; const pairs = [null, [.5, .3], [.5, .4], [.6, .3], [.6, .4], [.6, .5], [.7, .4], [.7, .5], [.8, .5]], ones = [null, .5, .6, .7, .8, .9], fzs = [null, 0, .6, .7, .8, .9];   // null = المفتاح مقفول
  for (const p of pairs) for (const o of ones) for (const f of fzs) grid.push({ p, o, f });
  const run = (c, sub) => { const on = { pair: !!c.p, aim: c.o !== null, zoom: c.f !== null }, P = { ...P0, ...c.p && { pair: c.p }, ...c.o !== null && { one: c.o } }; const L = Object.fromEntries(Object.entries(GR).map(([g, f]) => { const rows = R.filter(r => f(r) && (sub === undefined || half.get(r.id) === sub)), res = rows.map(r => model(r, on, P, c.f ?? 0) === 'hit'); return [g, { rows, res }]; })); return L; };
  const num = (L, g) => L[g].res.length ? L[g].res.filter(Boolean).length / L[g].res.length * 100 : NaN;
  const ci = (c, g, B = 400) => { const L = run(c)[g], byId = new Map(); L.rows.forEach((r, i) => { const a = byId.get(r.id) || [0, 0]; a[0] += L.res[i] ? 1 : 0; a[1]++; byId.set(r.id, a); }); const V = [...byId.values()]; let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, bs = []; for (let b = 0; b < B; b++) { let a = 0, d = 0; for (let k = 0; k < V.length; k++) { const q = V[Math.floor(rnd() * V.length)]; a += q[0]; d += q[1]; } bs.push(a / d * 100); } bs.sort((a, b) => a - b); return [bs[Math.floor(B * .025)], bs[Math.floor(B * .975) - 1]]; };
  const name = c => `pair ${c.p ? c.p.join('/') : 'off'} · aim ${c.o ?? 'off'} · fine≥${c.f ?? 'off'}`, out = [];
  for (const c of grid) { const all = run(c), a = run(c, 0), b = run(c, 1); out.push({ c, name: name(c), all: Object.fromEntries(Object.keys(GR).map(g => [g, +num(all, g).toFixed(1)])), A: Object.fromEntries(Object.keys(GR).map(g => [g, +num(a, g).toFixed(1)])), B: Object.fromEntries(Object.keys(GR).map(g => [g, +num(b, g).toFixed(1)])) }); }
  const base = out.find(o => o.c.p === null && o.c.o === null && o.c.f === null).all, ppz = out.find(o => JSON.stringify(o.c) === JSON.stringify({ p: [.5, .3], o: null, f: 0 })), ppza = out.find(o => JSON.stringify(o.c) === JSON.stringify({ p: [.5, .3], o: .5, f: 0 }));
  // الأساس هنا «part بس» (المفاتيح كلها مقفولة في النموذج). البوابة: لازق ≤ 6.0 والبعيد ≤ 2.0 (الدقيق)
  const gate = o => o.all.اللازق <= 6.0 && o.all.البعيد <= 2.0, passA = out.filter(o => o.A.اللازق <= 6.0 && o.A.البعيد <= 2.0).sort((x, y) => y.A.الجزء - x.A.الجزء).slice(0, 8), passAll = out.filter(gate).sort((x, y) => y.all.الجزء - x.all.الجزء);
  const fmt = (o, k = 'all') => `${o.name} | ${o[k].الباينين} | ${o[k].الجزء} | ${o[k].اللازق} | ${o[k].البعيد} | ${o[k].الموبايل}`;
  console.log('المرجع: ppz (pair .5/.3 + fine) و ppza (+aim .5):\n' + [ppz, ppza].map(o => fmt(o)).join('\n') + `\n\nمن ${out.length} إعداد، بيعدّوا البوابة على كل الصور: ${passAll.length}. أعلى 8 على النص A (والنص B للتأكيد):`);
  const pass = [];
  for (const o of passA) { const ciR = ci(o.c, 'اللازق'), ciF = ci(o.c, 'البعيد'); pass.push({ ...o, ciR, ciF }); console.log(`${o.name} | A: جزء ${o.A.الجزء} لازق ${o.A.اللازق} بعيد ${o.A.البعيد} | B: جزء ${o.B.الجزء} لازق ${o.B.اللازق} بعيد ${o.B.البعيد} | الكل: جزء ${o.all.الجزء} لازق ${o.all.اللازق} [${ciR.map(v => v.toFixed(1))}] بعيد ${o.all.البعيد} [${ciF.map(v => v.toFixed(1))}] باينين ${o.all.الباينين} موبايل ${o.all.الموبايل}`); }
  const g2 = o => ['A', 'B'].every(h => o[h].اللازق <= 6.0 && o[h].البعيد <= 2.0), both = out.filter(g2).sort((x, y) => Math.min(y.A.الجزء, y.B.الجزء) - Math.min(x.A.الجزء, x.B.الجزء)).slice(0, 6), z = out.filter(o => o.c.f !== null).sort((x, y) => (y.all.اللازق <= 6.0 && y.all.البعيد <= 2.4 ? y.all.الجزء : 0) - (x.all.اللازق <= 6.0 && x.all.البعيد <= 2.4 ? x.all.الجزء : 0)).slice(0, 3);
  console.log('\nبتعدّي البوابة على النصين A وB مع بعض (أعلى 6 بأقل جزء في النصين): ' + out.filter(g2).length + ' إعداد\n' + both.map(o => `${o.name} | A جزء ${o.A.الجزء} لازق ${o.A.اللازق} بعيد ${o.A.البعيد} | B جزء ${o.B.الجزء} لازق ${o.B.اللازق} بعيد ${o.B.البعيد} | الكل ${o.all.الجزء}/${o.all.اللازق}/${o.all.البعيد}`).join('\n') + '\nأعلى إعدادات فيها zoom (بحد بعيد ≤ 2.4 تساهل):\n' + z.map(o => fmt(o)).join('\n'));
  console.log('\nأعلى 5 على كل الصور بتعدّي البوابة:\n' + passAll.slice(0, 5).map(o => fmt(o)).join('\n'));
  if (arg('json')) writeFileSync(arg('json'), JSON.stringify({ grid: out, topA: pass.map(p => ({ name: p.name, c: p.c, A: p.A, B: p.B, all: p.all, ciRing: p.ciR, ciFar: p.ciF })), base }, null, 1));
} else { console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(0, 6).join('\n')); }
