// بينسخ ملفات اللعبة لـapp/www، بيوحّد رقم النسخة في المنصتين، وبعدها cap sync.
// الاستخدام: node tools/app/sync.mjs [android|ios] [--no-cap]
import { cp, rm, mkdir, readFile, writeFile, readdir, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join, dirname, basename, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), APP = join(ROOT, 'app'), WWW = join(APP, 'www');
const TAKE = ['index.html', 'torch.html', 'css', 'js', 'assets', 'vendor', 'licenses'];
const args = process.argv.slice(2), only = args.find(a => a === 'android' || a === 'ios');
const keep = f => { const b = basename(f); return !b.startsWith('.') && !b.endsWith('.md'); };

await rm(WWW, { recursive: true, force: true }); await mkdir(WWW, { recursive: true });
for (const n of TAKE) await cp(join(ROOT, n), join(WWW, n), { recursive: true, filter: keep });

// ممنوع أي كود أو موديل يتحمّل من برّه (Apple 2.5.2): أي script أو import أو fetch برابط كامل بيوقّف البناء.
const files = async d => (await Promise.all((await readdir(d, { withFileTypes: true })).map(e => e.isDirectory() ? files(join(d, e.name)) : join(d, e.name)))).flat();
const all = await files(WWW), bad = [];
const REMOTE = /(?:src|from|import\s*\(|importScripts\s*\(|fetch\s*\(|new\s+Worker\s*\(|url\s*\()\s*=?\s*["'`]?\s*(?:https?:)?\/\/[a-z0-9]/gi;
for (const f of all.filter(f => /\.(m?js|html|css)$/.test(f))) {
  const t = (await readFile(f, 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  for (const m of t.matchAll(REMOTE)) bad.push(relative(WWW, f) + ': ' + t.slice(m.index, m.index + 90).replace(/\s+/g, ' '));
}
if (bad.length) { console.error('فيه تحميل من برّه التطبيق:\n' + bad.join('\n')); process.exit(1); }

// رقم النسخة مصدره js/ui/version.js. رقم البناء بيتحسب منه: 0.5 → 500، 0.5.3 → 503، 1.2 → 10200
const v = /VERSION\s*=\s*'([\d.]+)'/.exec(await readFile(join(ROOT, 'js/ui/version.js'), 'utf8'))?.[1];
if (!v) { console.error('مالقيتش رقم النسخة في js/ui/version.js'); process.exit(1); }
const [a, b = 0, c = 0] = v.split('.').map(Number), code = a * 10000 + b * 100 + c;
const edit = async (f, pairs) => { const t = await readFile(f, 'utf8').catch(() => null); if (t == null) return; let n = t; for (const [re, s] of pairs) { if (!re.test(n)) throw new Error('مالقيتش ' + re + ' في ' + f); n = n.replace(re, s); } if (n !== t) await writeFile(f, n); };
await edit(join(APP, 'android/app/build.gradle'), [[/versionCode \d+/, `versionCode ${code}`], [/versionName "[^"]*"/, `versionName "${v}"`]]);
await edit(join(APP, 'ios/App/App.xcodeproj/project.pbxproj'), [[/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${code};`], [/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${v};`]]);

const mb = (await Promise.all(all.map(f => stat(f)))).reduce((s, x) => s + x.size, 0) / 1e6;
console.log(`app/www جاهز: ${all.length} ملف، ${mb.toFixed(1)}MB، نسخة ${v} (${code})`);

if (!args.includes('--no-cap')) {
  const r = spawnSync(process.execPath, [join(APP, 'node_modules/@capacitor/cli/bin/capacitor'), 'sync', ...(only ? [only] : [])], { cwd: APP, stdio: 'inherit', env: { ...process.env, CAP_TELEMETRY_DISABLED: '1' } });
  process.exit(r.status ?? 1);
}
