// «سطر ساتر» في judge (مكتب القياس، offline من خام ppza، محاكاة على الماك): لو الماسكين الاتنين تحت `no` على النقطة نفسها (raw.tiny: قرص 3% من الجذع) والدليل الوحيد على جسم هو المتوقع (aim) أو الهيكل بس (pose) = miss نهائي.
//   node tools/eye-sat.mjs <res.json> [--tsv=aim-shots.tsv]
import { readFileSync, writeFileSync } from 'fs';
import { ROOT, P0, verdict, model, REC, at } from './eye-core.mjs';
const file = process.argv[2], arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, R = JSON.parse(readFileSync(file));
const PC = Object.fromEntries(JSON.parse(readFileSync(ROOT + '/tests/data/coco/pixel/cases.json')).map(c => [c.id, c])), CC = Object.fromEntries(JSON.parse(readFileSync(ROOT + '/tests/data/coco/cases.json')).map(c => [c.id, c])), DEG = JSON.parse(readFileSync(ROOT + '/tests/data/eye-out/deg-tune.json'));
const cats = r => PC[r.id]?.people.find(p => p.n === r.n)?.cats || [];
const GR = { الباينين: r => r.k === 'body' && cats(r).includes('all'), الجزء: r => r.k === 'body' && cats(r).includes('part'), اللازق: r => r.k === 'ring', البعيد: r => r.k === 'far', الموبايل: r => r.k === 'phone' };
const on = f => f.split(',').reduce((o, k) => (o[k] = true, o), {}), PPZ = on('pair,zoom'), PPZA = on('pair,zoom,aim');
const tiny = r => { const t = r.h[0][3]?.tiny; return t ? [t.sel ?? 0, t.mul ?? null] : null; };
// طريق الإصابة: aim | pose | غيره (ablation)
const pathOf = (r, f) => { const raw = r.h[0][3]; if (!raw?.box) return 'fixed'; const no = k => { const o = { ...f }; for (const x of k) o[x] = false; return verdict(r, o, P0, 0)[0] === 'hit'; }; if (f.aim && !no(['aim'])) return 'aim'; const l = verdict(r, { pair: false, zoom: false, aim: false }, P0, 0)[1]; return no(['aim', 'zoom', 'pair']) ? (l === 'pose' ? 'pose' : 'rule:' + l) : f.zoom && !no(['aim', 'zoom']) ? 'zoom' : 'pair'; };
const run = (f, NO) => (r) => { const v = model(r, f, P0, 0); if (v !== 'hit' || NO == null) return v; const p = pathOf(r, f); if (p !== 'aim' && p !== 'pose') return v; const t = tiny(r); return t && t[0] < NO && (t[1] === null || t[1] < NO) ? 'miss' : v; };
const pct = (L, g) => L.length ? (L.filter(r => g(r) === 'hit').length / L.length * 100).toFixed(1) : '-';
console.log(`سطر ساتر على ${file.split('/').pop()} · محاكاة على الماك، مش موبايل\nالإعداد\tno\tالباينين\tالجزء\tاللازق\tالبعيد\tالموبايل\tاتشال من غلط aim (لازق+بعيد)\tخسرنا صح (جزء+باينين+موبايل)`);
for (const [nm, f] of [['ppza', PPZA], ['ppz', PPZ]]) for (const NO of [null, .05, .1, .2, .3]) {
  const g = run(f, NO), base = run(f, null), cells = Object.values(GR).map(fn => pct(R.filter(fn), g)); let removed = 0, lost = 0;
  for (const r of R) { if (g(r) === base(r)) continue; if (r.k === 'ring' || r.k === 'far') removed++; else if (GR.الباينين(r) || GR.الجزء(r) || GR.الموبايل(r)) lost++; }
  console.log(`${nm}\t${NO ?? 'مقفول'}\t${cells.join('\t')}\t${removed}\t${lost}`);
}
// aim-shots.tsv: كل طلقة aim غيّر حكمها (ppza قصاد ppz)
const CAT = j => j <= 4 ? 'face' : j === 9 || j === 10 ? 'hand' : j >= 13 ? 'legs' : 'other', near = (c, n, x, y, all) => { let b = [1e18, null]; for (const p of c?.people || []) { if (!all && p.n !== n) continue; for (let j = 0; j < 17; j++) { if (!(p.k[j * 3 + 2] > 0)) continue; const d = (p.k[j * 3] - x) ** 2 + (p.k[j * 3 + 1] - y) ** 2; if (d < b[0]) b = [d, j]; } } return b[1]; };
const hd = ['id', 'n', 'نوع', 'خانة', 'بُعد_درجة', 'مسافة_م', 'صح؟', 'sel_قرص', 'mul_قرص', 'sel_نقطة', 'mul_نقطة', 'fine_sel', 'fine_mul', 'صندوق', 'هيكل_واسع', 'هيكل_عميق', 'عدد_هياكل', 'luma', 'u', 'ضعيف_lo', 'طريق', 'fall', 'مستوى'];
const rows = []; for (const r of R) { const a = model(r, PPZA, P0, 0), b = model(r, PPZ, P0, 0); if (a === b) continue; const raw = r.h[0][3] || {}, t = tiny(r) || [], j = near(CC[r.id], r.n, r.x, r.y, r.k === 'ring' || r.k === 'far'), good = r.k === 'body' || r.k === 'phone' ? a === 'hit' : a !== 'hit', cell = r.k === 'body' ? CAT(j) + (cats(r).includes('part') ? '+جزء' : '') : r.k === 'ring' ? 'ring:' + (j <= 4 ? 'راس' : j === 9 || j === 10 ? 'إيد' : 'باقي') : r.k;
  rows.push([r.id, r.n, r.k, cell, DEG[[r.id, r.n, r.k, r.d, r.x, r.y].join('/')] ?? '', r.d, good ? 'صح' : 'غلط', raw.sel?.[1] ?? '', raw.mul?.[1] ?? '', t[0] ?? '', t[1] ?? '', raw.fine?.sel?.[1] ?? '', raw.fine?.mul?.[1] ?? '', raw.box ? 1 : 0, raw.wide ?? '', raw.deep ?? '', raw.np ?? '', raw.luma ?? '', raw.u ?? '', raw.lo ?? '', pathOf(r, PPZA), r.fall ?? '', r.h[0][5] ?? ''].join('\t')); }
const out = [hd.join('\t'), ...rows].join('\n'); if (arg('tsv')) { writeFileSync(arg('tsv'), out); console.log(`aim-shots: ${rows.length} طلقة حكمها اتغيّر بـaim (صح ${rows.filter(x => x.includes('\tصح\t')).length}، غلط ${rows.filter(x => x.includes('\tغلط\t')).length}) ← ${arg('tsv')}`); }
