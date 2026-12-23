// بينسخ ملفات اللعبة لـapp/www، ومعاها ملحقات السلاح من assets-private/kit لو موجودة (للتطبيق بس، من غيرها التطبيق كامل بشكل الرابط)، بيوحّد رقم النسخة في المنصتين، وبعدها cap sync.
// الاستخدام: node tools/app/sync.mjs [android|ios] [--no-cap] [--with-attachments | --no-attachments]
// الملحقات (مناظير وليزر، CuiGames): قرار إسلام 22 ديسمبر 2026: تدخل التطبيق. الافتراضي: بالملحقات.
// --no-attachments أو DN_ATTACHMENTS=0 يبني من غيرها (اختيار بس). --with-attachments مقبول وماله أثر (الافتراضي).
import { PRIVATE, home } from './apponly.mjs';
import { cp, rm, mkdir, readFile, writeFile, readdir, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join, dirname, basename, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), APP = join(ROOT, 'app'), WWW = join(APP, 'www');
const TAKE = ['index.html', 'torch.html', 'steps.html', 'space.html', 'css', 'js', 'assets', 'vendor', 'licenses', 'flags.json'];
const args = process.argv.slice(2), only = args.find(a => a === 'android' || a === 'ios');
const withKit = !args.includes('--no-attachments') && process.env.DN_ATTACHMENTS !== '0';
const keep = f => { const b = basename(f); return !b.startsWith('.') && !b.endsWith('.md'); };

await rm(WWW, { recursive: true, force: true }); await mkdir(WWW, { recursive: true });
for (const n of TAKE) await cp(join(ROOT, n), join(WWW, n), { recursive: true, filter: keep });

// صفحة «حدّث WebView» (server.errorPath في capacitor.config.json): بتظهر بدل شاشة فاضية لو WebView أقدم من الحد
await cp(join(APP, 'shell/webview-old.html'), join(WWW, 'webview-old.html'));

// الملحقات: ملفاتها مكان assets/kit والـmanifest مكان الفاضي. لو ناقص ملف من المكتوبين: من غير ملحقات خالص، عشان التطبيق مايطلبش ملف مش موجود
const kit = join(home(dirname(fileURLToPath(import.meta.url))), 'kit'), list = await readFile(join(kit, 'manifest.js'), 'utf8').catch(() => null); let extra = 0;
if (!withKit) console.log('الملحقات مقفولة باختيارك (--no-attachments أو DN_ATTACHMENTS=0): التطبيق من غير مناظير وليزر');
else if (list) {
  const urls = [...list.matchAll(/"url": "assets\/kit\/([a-z]+\.glb)"/g)].map(m => m[1]), got = await Promise.all(urls.map(f => readFile(join(kit, f)).catch(() => null)));
  if (urls.length && got.every(b => b?.includes(PRIVATE))) { await mkdir(join(WWW, 'assets/kit'), { recursive: true }); await Promise.all(urls.map((f, i) => writeFile(join(WWW, 'assets/kit', f), got[i]))); await writeFile(join(WWW, 'js/viewmodel/manifest-kit.js'), list); extra = urls.length; }
  else console.warn('assets-private/kit ناقصة ملفات، فالبناء من غير ملحقات. شغّل node tools/assets/kit.mjs');
}
console.log(extra ? `ملحقات التطبيق: ${extra} ملف من assets-private` : withKit ? 'من غير ملحقات التطبيق (assets-private/kit مش موجودة)' : 'من غير ملحقات التطبيق (باختيارك)');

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
// أندرويد: build.gradle بيقرا version.js بنفسه (من غير ما حد يشغّل sync). iOS: Safari 16.4 هو أقل نسخة بتشغّل importmap بتاع اللعبة (Capacitor 9 نفسه بيقبل 16.0)
await edit(join(APP, 'ios/App/App.xcodeproj/project.pbxproj'), [[/IPHONEOS_DEPLOYMENT_TARGET = [^;]+;/g, 'IPHONEOS_DEPLOYMENT_TARGET = 16.4;'], [/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${code};`], [/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${v};`]]);

const mb = (await Promise.all(all.map(f => stat(f)))).reduce((s, x) => s + x.size, 0) / 1e6;
console.log(`app/www جاهز: ${all.length} ملف، ${mb.toFixed(1)}MB، نسخة ${v} (${code})`);

if (!args.includes('--no-cap')) {
  const r = spawnSync(process.execPath, [join(APP, 'node_modules/@capacitor/cli/bin/capacitor'), 'sync', ...(only ? [only] : [])], { cwd: APP, stdio: 'inherit', env: { ...process.env, CAP_TELEMETRY_DISABLED: '1' } });
  process.exit(r.status ?? 1);
}
