// خاصية alike (مكتب القياس): لكل طلقة في التسلسلات، حكم(alike) ∈ { حكم(من غير alike)، مش متأكد، ولا حد }. ممنوع «لاعب X» يبقى «لاعب Y».
// node tests/who/prop.mjs off.json on.json   (الاتنين من tests/who/seq.mjs --dump، بنفس الأمر غير --alike)
// بيطبع: المخالفات (X ← Y، والـ«مش متأكد ← لاعب» لوحدها كاستثناء)، وتمن القاعدة: كام % من الضربات الصح من غيرها ضاعت. exit 1 لو فيه X ← Y
import { readFileSync } from 'fs';
const [A, B] = process.argv.slice(2).map(f => JSON.parse(readFileSync(f, 'utf8'))), on = new Map(B.map(x => [x.sid, x])), who = x => x.st === 'hit' || x.st === 'ally' || x.st === 'down' ? x.st + ':' + (x.id ?? '') : null;
let bad = 0, fix = 0, up = 0, n = 0, right0 = 0, lost = 0; const ex = {};
for (const a of A) { const b = on.get(a.sid); if (!b) continue; n++; const wa = who(a), wb = who(b);
  if (a.st === 'hit' && a.id === a.q) { right0++; if (!(b.st === 'hit' && b.id === b.q)) lost++; }
  if (wb && wb !== wa) { if (wa && b.id === b.q && b.st === 'hit') { fix++; continue; } if (wa) { bad++; const k = `${a.q} ${a.role}/${b.why}: من غير ${wa} ، معاها ${wb}`; ex[k] = (ex[k] || 0) + 1; } else up++; } }
console.log(`طلقات ${n}: «لاعب X بقى لاعب Y غلط» ${bad}، «غلط بقى صح» ${fix} (استثناء)، «مش متأكد بقى لاعب» ${up} (استثناء: alike حسم اللي ماكانش محسوم)، والضربات الصح اللي ضاعت ${(lost / Math.max(1, right0) * 100).toFixed(1)}% (${lost} من ${right0})`);
for (const [k, v] of Object.entries(ex).sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log('  ', v, k);
process.exit(bad ? 1 : 0);
