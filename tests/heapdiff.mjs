// فرق heap snapshot: node tests/heapdiff.mjs a.heapsnapshot b.heapsnapshot [N]
// لكل اسم (constructor أو نوع): العدد والحجم في الاتنين، مترتّب بزيادة الحجم. self size بس (مش retained)
import { readFileSync } from 'node:fs';
const read = f => { const j = JSON.parse(readFileSync(f, 'utf8')), M = j.snapshot.meta, F = M.node_fields, nf = F.length, iT = F.indexOf('type'), iN = F.indexOf('name'), iS = F.indexOf('self_size'), T = M.node_types[0], out = new Map(), N = j.nodes;
  for (let i = 0; i < N.length; i += nf) { const t = T[N[i + iT]], name = t === 'object' || t === 'closure' || t === 'native' ? `${t}:${j.strings[N[i + iN]]}`.slice(0, 80) : t, o = out.get(name) || out.set(name, { n: 0, b: 0 }).get(name); o.n++; o.b += N[i + iS]; } return out; };
const [a, b, n = 25] = process.argv.slice(2), A = read(a), B = read(b), keys = new Set([...A.keys(), ...B.keys()]);
const rows = [...keys].map(k => ({ k, dn: (B.get(k)?.n || 0) - (A.get(k)?.n || 0), db: (B.get(k)?.b || 0) - (A.get(k)?.b || 0), n: B.get(k)?.n || 0 })).sort((x, y) => y.db - x.db);
const tot = m => [...m.values()].reduce((s, o) => s + o.b, 0); console.log(`كله: ${(tot(A) / 1048576).toFixed(2)} ← ${(tot(B) / 1048576).toFixed(2)} MB`);
for (const r of rows.slice(0, +n)) console.log(String(r.db).padStart(9), 'B', String(r.dn).padStart(7), 'عدد', String(r.n).padStart(7), r.k);
