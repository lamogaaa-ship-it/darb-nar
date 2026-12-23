// فحص ثابت من غير build (SHIP 3.8): tsc --checkJs على js/ بإعداد متساهل (tests/tsconfig.json)، ويوقّع على الأصناف الخطيرة بس:
//   اسم مش معرّف (2304/2552)، import ناقص (2307)، تصدير مش موجود من موديول (2305/2724)، خاصية مش موجودة على موديول (2339 على typeof import)، وعدد باراميترات غلط (2554/2555).
// الباقي (2339 على كائنات بتتبني بالتدريج، والأنواع) ضوضاء JS، مش بتوقّع. القايمة المسموحة في tests/static-allow.json: كل بند فيه الملف والكود والنص اللي في السطر وسببه.
//   node tests/static.mjs          ALL=1 يطبع كل الأصناف الخطيرة حتى المسموحة      node tests/static.mjs --selftest   = اختبار الاختبار على tests/static-fixture
import { spawnSync } from 'node:child_process'; import { readFileSync, existsSync } from 'node:fs'; import { fileURLToPath } from 'node:url'; import { resolve, dirname } from 'node:path';
const here = p => fileURLToPath(new URL(p, import.meta.url)), DANGER = new Set([2304, 2552, 2307, 2305, 2724, 2554, 2555]);
export function run(project) {
  const tsc = here('./node_modules/typescript/bin/tsc'); if (!existsSync(tsc)) { console.log('FAIL typescript مش متسطّب في tests/ (npm i -D typescript)'); process.exit(1); }
  const r = spawnSync('node', [tsc, '-p', project], { encoding: 'utf8', maxBuffer: 64e6, cwd: dirname(project) }), all = [];
  for (const l of (r.stdout + r.stderr).split('\n')) { const m = /^(.+?)\((\d+),(\d+)\): error TS(\d+): (.*)$/.exec(l); if (m) all.push({ file: m[1], line: +m[2], col: +m[3], code: +m[4], msg: m[5] }); }
  const where = d => { const abs = resolve(dirname(project), d.file); let t = ''; try { t = readFileSync(abs, 'utf8').split('\n')[d.line - 1]?.slice(d.col - 1, d.col + 39) ?? ''; } catch { } return { ...d, abs, text: t }; };
  const mine = all.filter(d => !/(^|\/)(vendor|node_modules)\//.test(d.file)).map(where), danger = mine.filter(d => DANGER.has(d.code) || (d.code === 2339 && /typeof import\(/.test(d.msg)));
  return { all: all.length, mine: mine.length, danger };
}
if (process.argv.includes('--selftest')) {
  const { danger } = run(here('./static-fixture/tsconfig.json')); let bad = 0; const t = (n, c) => { console.log(c ? 'OK  ' : 'FAIL', n); if (!c) bad++; };
  t('اسم مش معرّف', danger.some(d => d.code === 2304 || d.code === 2552)); t('import لملف مش موجود', danger.some(d => d.code === 2307)); t('تصدير مش موجود من موديول', danger.some(d => d.code === 2305 || d.code === 2724)); t('عدد باراميترات غلط', danger.some(d => d.code === 2554)); t('خاصية مش موجودة على موديول', danger.some(d => d.code === 2339));
  t('السطر السليم ماوقّعش', !danger.some(d => d.line === 7)); process.exit(bad ? 1 : 0);
}
const { all, mine, danger } = run(here('./tsconfig.json'));
const allow = JSON.parse(readFileSync(here('./static-allow.json'), 'utf8')), used = new Set(), left = danger.filter(d => { const i = allow.findIndex(a => d.file.endsWith(a.file) && a.code === d.code && d.text.startsWith(a.text)); if (i < 0) return true; used.add(i); return false; });
console.log(`tsc: ${all} تشخيص (${mine} في js/)، منهم ${danger.length} من الأصناف الخطيرة، ${danger.length - left.length} مسموحة بسبب، و${left.length} عيوب`);
if (process.env.ALL) for (const d of danger) console.log('  ', d.file, d.line, 'TS' + d.code, d.text.slice(0, 40));
const stale = allow.filter((_, i) => !used.has(i)); for (const s of stale) console.log('FAIL بند مسموح ماعادش بيحصل (امسحه):', s.file, s.code, s.text);
for (const d of left) console.log('FAIL', `${d.file.replace('../', '')}:${d.line}:${d.col} TS${d.code} ${d.msg.slice(0, 140)}`);
console.log(left.length || stale.length ? 'فشل' : 'كله عدّى'); process.exit(left.length || stale.length ? 1 : 0);
