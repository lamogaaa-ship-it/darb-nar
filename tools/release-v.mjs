// بيجهّز v/<رقم>/ من الشجرة الحالية: نسخة من اللعبة تفضل على https://lamogaaa-ship-it.github.io/darb-nar/v/<رقم>/ للرجوع لو اللي بعدها باظت.
//   node tools/release-v.mjs <رقم> [--out=<فولدر>] [--keep=3] [--force] [--dry]
//   <رقم>   لازم يساوي js/ui/version.js (النسخة اللي في الشجرة هي اللي بتتنسخ، فمفيش «سمّيها بحاجة تانية»)
//   --out   يكتب v/<رقم>/ جوه فولدر تاني بدل جذر المستودع (للتجربة والاختبار)
//   --keep  آخر N نسخة بس تفضل في v/ (الافتراضي 3). --force يكتب فوق نسخة بنفس الرقم. --dry يحسب ومايكتبش.
// بيجهّز بس: مفيش commit ولا push. النشر عند المدير (app/RELEASE.md، «الرجوع لنسخة قديمة»).
// اللي بيتنسخ: اللعبة بس (index.html وcss وjs وassets وvendor وlicenses). مفيش tests ولا tools ولا app ولا صفحات المعامل (torch وsteps وspace وmodels) ولا flags.json:
// النسخة القديمة مابتتحكمش فيها قفلات النسخة الجديدة، وlocalStorage مشترك مع الرابط الأصلي (نفس الـorigin) فمفيش بيانات بتتفصل.
// المسارات نسبية كلها، فالنسخة بتشتغل من أي فولدر. بنفحص النسخة المتجهّزة: مفيش مسار بيبدأ بـ/ ولا رابط للموقع نفسه، وكل ?v= في index.html = الرقم.
import { readFile, readdir, stat } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { snapshot } from './app/snapshot.mjs';

export const TAKE = ['index.html', 'css', 'js', 'assets', 'vendor', 'licenses'];
const walk = async d => (await Promise.all((await readdir(d, { withFileTypes: true })).map(e => e.isDirectory() ? walk(join(d, e.name)) : join(d, e.name)))).flat();
// مسار بيبدأ بـ/ (مش //) جوه src/href/url()/from/import()/fetch()/new URL. (الروابط الكاملة للموقع، زي رابط الدعوة وflags.json بتاع التطبيق، مقصودة)
const ABS = /(?:\b(?:src|href|action|poster)\s*=\s*|url\(\s*|\bfrom\s+|\bimport\s*\(\s*|\bfetch\s*\(\s*|\bnew\s+URL\s*\(\s*)["'`]?\/(?!\/)[\w.-]/;

// بيفحص v/<رقم>/ الجاهزة. بيرجّع قايمة مشاكل (فاضية = سليمة)
export async function verify(dir, v) {
  const bad = [], idx = await readFile(join(dir, 'index.html'), 'utf8').catch(() => null);
  if (idx == null) return ['index.html ناقص'];
  for (const m of idx.matchAll(/\?v=([\w.]+)/g)) if (m[1] !== v) { bad.push(`index.html: ?v=${m[1]} مش ${v}`); break; }
  if (!/<script type="importmap">/.test(idx) || !idx.includes('"three":"./vendor/three.module.min.js"')) bad.push('importmap ناقص أو مش نسبي');
  for (const f of (await walk(dir)).filter(f => /\.(html|css|m?js)$/.test(f) && !f.includes('/vendor/'))) {
    const t = (await readFile(f, 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''), m = ABS.exec(t);
    if (m) bad.push(`${f.slice(dir.length + 1)}: مسار مطلق «${t.slice(m.index, m.index + 60).replace(/\s+/g, ' ')}»`);
  }
  for (const n of ['tests', 'tools', 'app', 'torch.html', 'steps.html', 'space.html', 'models.html', 'flags.json']) if (await stat(join(dir, n)).catch(() => 0)) bad.push(`${n} مايدخلش النسخة`);
  return bad;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), num = a.find(x => !x.startsWith('--')), root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const opt = k => a.find(x => x.startsWith(`--${k}=`))?.slice(k.length + 3), keep = +(opt('keep') ?? 3), out = opt('out') ? resolve(opt('out')) : root;
  if (!num) { console.error('الاستخدام: node tools/release-v.mjs <رقم> [--out=<فولدر>] [--keep=3] [--force] [--dry]'); process.exit(2); }
  if (!Number.isInteger(keep) || keep < 1) { console.error('--keep لازم رقم صحيح من 1'); process.exit(2); }
  const tree = /VERSION\s*=\s*'([\d.]+)'/.exec(await readFile(join(root, 'js/ui/version.js'), 'utf8'))?.[1];
  if (num !== tree) { console.error(`الرقم ${num} مش نسخة الشجرة (${tree}). النسخة اللي في الشجرة هي اللي بتتنسخ: غيّر js/ui/version.js الأول أو اكتب ${tree}`); process.exit(1); }
  try {
    const r = await snapshot({ root, out, take: TAKE, keep, force: a.includes('--force'), dry: a.includes('--dry'), version: num }); console.log(r.log.join('\n'));
    if (a.includes('--dry')) { console.log('(تجربة بس: ماتكتبش حاجة)'); process.exit(0); }
    const bad = await verify(join(out, 'v', num), num); if (bad.length) { console.error('النسخة المتجهّزة فيها مشاكل:\n  ' + bad.join('\n  ')); process.exit(1); }
    console.log(`جاهزة وسليمة (مسارات نسبية، importmap وملفات ?v=${num}). ماتنشرتش ومفيش commit: الخطوات في app/RELEASE.md`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
