// نسخة من اللعبة الحالية على v/<رقم>/ قبل ما تتنشر نسخة جديدة، عشان لو النسخة الجديدة باظت نرجع للي قبلها برابط ثابت:
//   https://lamogaaa-ship-it.github.io/darb-nar/v/0.9.2/   (نفس الملفات النسبية، فالصفحة بتشتغل من أي فولدر)
// الاستخدام:  node tools/app/snapshot.mjs [--keep=3] [--force] [--dry]
//   --keep=N  يسيب آخر N نسخة بس في v/ (الافتراضي 3) ويمسح الأقدم. بيمسح جوه v/ بس وأسامي فولدرات أرقام بس.
//   --force   يكتب فوق نسخة بنفس الرقم (من غير ده بيرفض: النسخة المنشورة مابتتغيّرش)
//   --dry     يحسب الحجم ويقول هيعمل إيه من غير ما يكتب حاجة
// مابينشرش ولا بيعمل commit: الخطوات في app/RELEASE.md. الحجم: لوحدها ≈ 58MB (الموديلات 28MB وvendor 20MB)، لكن git بيخزّن الملف اللي ماتغيّرش مرة واحدة، فالمستودع بيكبر بالفرق بس. الموقع المنشور بيكبر 58MB لكل نسخة محفوظة.
import { cp, rm, mkdir, readdir, stat, readFile, writeFile } from 'node:fs/promises';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TAKE = ['index.html', 'torch.html', 'steps.html', 'space.html', 'css', 'js', 'assets', 'vendor', 'licenses'];   // نفس اللي بيدخل التطبيق (tools/app/sync.mjs)
const keepFile = f => { const b = basename(f); return !b.startsWith('.') && !b.endsWith('.md'); };
const NUM = /^\d+(\.\d+){0,2}$/, cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
const size = async p => { const s = await stat(p); return s.isDirectory() ? (await Promise.all((await readdir(p)).map(n => size(join(p, n))))).reduce((a, b) => a + b, 0) : s.size; };

export async function snapshot({ root, out = root, take = TAKE, keep = 3, force = false, dry = false, version } = {}) {
  const v = version || /VERSION\s*=\s*'([\d.]+)'/.exec(await readFile(join(root, 'js/ui/version.js'), 'utf8'))?.[1];
  if (!v || !NUM.test(v)) throw new Error('رقم النسخة مش مفهوم: ' + v);
  const V = join(out, 'v'), dest = join(V, v), have = await readdir(V).catch(() => []), log = [];
  if (have.includes(v) && !force) throw new Error(`v/${v}/ موجودة. النسخة المنشورة مابتتغيّرش (--force لو انت متأكد)`);
  let bytes = 0; for (const n of take) bytes += await size(join(root, n)).catch(() => 0);
  log.push(`v/${v}/ ← ${take.length} عنصر، ${(bytes / 1e6).toFixed(1)}MB`);
  const all = [...new Set([...have.filter(n => NUM.test(n)), v])].sort(cmp), drop = all.slice(0, Math.max(0, all.length - keep)).filter(n => n !== v);
  if (!dry) {
    await rm(dest, { recursive: true, force: true }); await mkdir(dest, { recursive: true });
    for (const n of take) { if (!await stat(join(root, n)).catch(() => 0)) { if (['index.html', 'js', 'css'].includes(n)) throw new Error('ناقص ' + n); continue; } await cp(join(root, n), join(dest, n), { recursive: true, filter: keepFile }); }
    for (const n of drop) await rm(join(V, n), { recursive: true, force: true });
    const now = all.filter(n => !drop.includes(n)).reverse(); await writeFile(join(V, 'index.json'), JSON.stringify({ current: v, versions: now }) + '\n');
  }
  if (drop.length) log.push(`${dry ? 'هيتمسح' : 'اتمسح'} الأقدم من آخر ${keep}: ${drop.join(', ')}`);
  return { version: v, bytes, drop, kept: all.filter(n => !drop.includes(n)), log };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), root = join(dirname(fileURLToPath(import.meta.url)), '../..'), keep = +(a.find(x => x.startsWith('--keep='))?.slice(7) ?? 3);
  if (!Number.isInteger(keep) || keep < 1) { console.error('--keep لازم رقم صحيح من 1'); process.exit(2); }
  try { const r = await snapshot({ root, keep, force: a.includes('--force'), dry: a.includes('--dry') }); console.log(r.log.join('\n')); console.log(a.includes('--dry') ? '(تجربة بس: ماتكتبش حاجة)' : 'جاهزة. ماتنشرتش: الخطوات في app/RELEASE.md'); }
  catch (e) { console.error(e.message); process.exit(1); }
}
