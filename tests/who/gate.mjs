// جدول البوابة (مكتب القياس) من dump اتنين لـseq.mjs (من غير alike، وبيها، بنفس الأمر و--notes): لكل (عدد اللاعبين، أ/ب)
// لاعب غلط ÷ كل الطلقات [95% bootstrap على الأشخاص]، ÷ المحسوم، مش متأكد، وتمن القاعدة: كام % من الضربات الصح من غيرها ضاعت. محاكاة على الماك، صور ثابتة
import { readFileSync } from 'fs';
const [A, B] = process.argv.slice(2, 4).map(f => JSON.parse(readFileSync(f, 'utf8'))), on = new Map(B.map(x => [x.sid, x])), pc = (a, b) => b ? (a / b * 100).toFixed(1) : '-';
const bad = x => x.st === 'hit' && x.id !== x.q, good = x => x.st === 'hit' && x.id === x.q;
const ci = L => { const G = new Map(); for (const x of L) { const a = G.get(x.q) || [0, 0]; a[1]++; if (bad(x)) a[0]++; G.set(x.q, a); } const V = [...G.values()], r = (a => () => (a = a * 1664525 + 1013904223 >>> 0) / 4294967296)(7), S = [];
  for (let b = 0; b < (V.length ? 2000 : 0); b++) { let s = 0, m = 0; for (let i = 0; i < V.length; i++) { const v = V[Math.floor(r() * V.length)]; s += v[0]; m += v[1]; } S.push(m ? s / m * 100 : 0); } S.sort((a, b) => a - b); return S.length ? `[${S[Math.floor(S.length * .025)].toFixed(1)}-${S[Math.floor(S.length * .975)].toFixed(1)}]` : ''; };
const row = L => { const w = L.filter(bad).length, ok = L.filter(good).length, d = L.filter(x => x.st === 'hit').length; return `غلط ${pc(w, L.length).padStart(5)} ${ci(L).padEnd(12)} ÷محسوم ${pc(w, d).padStart(5)}  مش متأكد ${pc(L.length - d, L.length).padStart(5)}  صح ${pc(ok, L.length).padStart(5)}`; };
console.log(process.argv[4] || '', '(محاكاة على الماك، صور ثابتة، تعريف (ب) = أزواج NOTES)');
for (const [n, f] of [['3 (أ)', x => x.N === 3 && !x.alike], ['3 (ب)', x => x.N === 3 && x.alike], ['4 (أ)', x => x.N === 4 && !x.alike], ['4 (ب)', x => x.N === 4 && x.alike], ['4 كله', x => x.N === 4]]) {
  const L0 = A.filter(f), L1 = L0.map(x => on.get(x.sid)).filter(Boolean), r0 = L0.filter(good), lost = r0.filter(x => !good(on.get(x.sid) || {})).length;
  console.log(`${n} طلقات ${String(L0.length).padStart(4)}\n   من غير: ${row(L0)}\n   بيها:   ${row(L1)}   تمن القاعدة: ${pc(lost, r0.length)}% من الصح ضاع`); }
