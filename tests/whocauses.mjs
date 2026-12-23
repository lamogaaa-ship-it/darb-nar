// أسباب ضياع الطلقات على اللاعب (whostatic raw): node tests/whocauses.mjs --tag=<tag> [--place=private|public|all]
// كل طلقة على لاعب (role=target، لكل الإعدادات) ولازم تتحسب «صح»: الأسباب بالعدد، بالتعريف: air/cover = الحكم بالبكسل ماشافش شخص (مفيش صندوق)، unsure/stranger/mirror = اتلقى وضاع بالهوية، hit غلط = اتحسب على غيره (لبس شبه من pairs.json أو لأ).
import { readFileSync } from 'fs';
const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, ROOT = new URL('..', import.meta.url).pathname;
const R = readFileSync(`${ROOT}tests/whoout/raw/${arg('tag')}.jsonl`, 'utf8').split('\n').filter(Boolean).flatMap(l => JSON.parse(l)).filter(x => x.role === 'target' && (arg('place', 'all') === 'all' || x.place === arg('place')));
const pairs = JSON.parse(readFileSync(ROOT + 'tests/data/pairs.json')), sim = x => x.id && pairs.some(([a, b]) => a === x.q && b === x.id || b === x.q && a === x.id);
const C = {}, add = (k, x) => { (C[k] ||= { n: 0, part: {}, N: {} }).n++; C[k].part[x.part] = (C[k].part[x.part] || 0) + 1; };
for (const x of R) { if (x.st === 'hit' && x.id === x.q) { add('صح', x); continue; }
  if (x.st === 'air') add(x.air === 'mask' ? 'الحكم بالبكسل ماشافش شخص: فيه صندوق والماسك مش شايفه' : x.air === 'box' ? 'الحكم بالبكسل ماشافش شخص: الكاشف لقى شخص بس صندوقه مش على العلامة' : x.air === 'none' ? 'الحكم بالبكسل ماشافش شخص: الكاشف مالقاش ولا شخص في القصّة' : 'مفيش صندوق: الحكم بالبكسل ماشافش شخص', x); else if (x.st === 'cover') add('مفيش صندوق: اتحسبت غطا', x);
  else if (x.st === 'unsure') add('لقاه وقال مش متأكد (تعادل أو دليل ضعيف)', x); else if (x.st === 'stranger') add('لقاه وقال «مش معانا»', x); else if (x.st === 'mirror') add('لقاه وقال «ده إنت»', x);
  else if (x.st === 'hit') add(sim(x) ? 'اتحسب على لاعب غلط، لبسه شبهه (pairs)' : 'اتحسب على لاعب غلط، لبس مختلف', x); else add('تاني: ' + x.st, x); }
console.log(`${arg('tag')} ${arg('place', 'all')}: ${R.length} طلقة على لاعب`);
for (const [k, v] of Object.entries(C).sort((a, b) => b[1].n - a[1].n)) console.log(`${String(v.n).padStart(6)}  ${(v.n / R.length * 100).toFixed(1).padStart(5)}%  ${k}   ${JSON.stringify(v.part)}`);
