// زي GitHub Pages بالظبط: بيقدّم الملفات من git نفسه (مش من الفولدر)، تحت /darb-nar/، وحالة الحروف بتفرق.
// node tests/pages.mjs [ref]   بيفتح الرئيسية والتدريب واختبار الكشف، وبيحسب حجم التحميل. محاكاة، مش موبايل حقيقي.
process.env.PLAYWRIGHT_BROWSERS_PATH = '0';
import { createServer } from 'node:http';
import { execFileSync, spawnSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { extname } from 'node:path';
const { chromium } = await import('playwright');
const ref = process.argv[2] || 'HEAD', git = (...a) => execFileSync('git', a, { maxBuffer: 1 << 28 }), BASE = '/darb-nar/';
const root = git('rev-parse', '--show-toplevel').toString().trim(), files = new Set(git('-C', root, 'ls-tree', '-r', '--name-only', '-z', ref).toString().split('\0'));
// GitHub Pages بيضغط المستودع كله وبيمشي ورا اللينكات: لينك بيشاور على حاجة مش في git بيوقّع النشر كله (حصل في 0.7)
const links = git('-C', root, 'ls-tree', '-r', ref).toString().split('\n').filter(l => /^(120000|160000)/.test(l)).map(l => l.split('\t')[1]);
// flags.json لازم يكون متتبّع في جذر الموقع: اللعبة (حتى من /v/<رقم>/) بتطلبه من نفس الأصل، ومن غيره كل فتحة بتعمل 404 في الكونسول
if (!files.has('flags.json')) { console.log('FAIL flags.json مش متتبّع في git (جذر الموقع)'); process.exit(1); }
if (links.length) { console.log('FAIL لينكات في git بتوقّع نشر GitHub Pages:', links.join('، ')); process.exit(1); }
// رقم النسخة أو قايمة الملفات في الصفحة قديمة = كود قديم مع صفحة جديدة
if ((await import('../tools/preload.mjs')).stale()) { console.log('FAIL بداية الصفحة في index.html قديمة: node tools/preload.mjs'); process.exit(1); }
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.glb': 'model/gltf-binary', '.webmanifest': 'application/manifest+json' };
const bad = [], sent = new Map(); let stage = 'الرئيسية'; const size = {};
// أصول التطبيق بس (assets-private، رخصتها بتمنع النشر): ولا ملف منهم متسجّل، لا باسمه ولا باسم تاني، والـmanifest بتاعهم فاضي
{ const { PRIVATE } = await import('../tools/app/apponly.mjs'), grep = spawnSync('git', ['-C', root, 'grep', '-a', '-l', '-F', PRIVATE, ref], { encoding: 'utf8' }); if (grep.status > 1) bad.push('git grep: ' + grep.stderr.slice(0, 160));
  for (const f of grep.stdout.split('\n').filter(Boolean).map(l => l.slice(ref.length + 1))) if (f !== 'tools/app/apponly.mjs') bad.push('ملف للتطبيق بس متسجّل في git: ' + f);
  for (const f of files) if (/^(assets-private|assets\/kit|app\/www)\//.test(f)) bad.push('فولدر للتطبيق بس متسجّل في git: ' + f);
  if (files.has('js/viewmodel/manifest-kit.js') && !/export const KIT = null;/.test(git('-C', root, 'cat-file', 'blob', `${ref}:js/viewmodel/manifest-kit.js`).toString())) bad.push('manifest-kit.js المتسجّل مش فاضي: ده بتاع التطبيق'); }
const srv = createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/favicon.ico') { r.writeHead(204).end(); return; }
  const f = p === BASE ? 'index.html' : p.startsWith(BASE) ? p.slice(BASE.length) : null;
  if (!f || !files.has(f)) { bad.push(`مش موجود في git: ${p}`); r.writeHead(404).end(); return; }
  let body = git('-C', root, 'cat-file', 'blob', `${ref}:${f}`); const h = { 'content-type': T[extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600' };
  if (/text|json|svg|wasm/.test(h['content-type'])) { body = gzipSync(body); h['content-encoding'] = 'gzip'; }
  if (!sent.has(f)) { sent.set(f, body.length); (size[stage] ||= { files: 0, bytes: 0 }).files++; size[stage].bytes += body.length; }
  r.writeHead(200, h).end(body);
});
await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const url = `http://127.0.0.1:${srv.address().port}${BASE}`;
const b = await chromium.launch({ channel: 'chromium', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--mute-audio', '--use-angle=metal', '--enable-gpu'] });
try {
  const c = await b.newContext({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true, permissions: ['camera'] }), p = await c.newPage(); p.setDefaultTimeout(90000);
  p.on('pageerror', e => bad.push('page: ' + e.message)); p.on('console', m => m.type() === 'error' && !/^INFO:/.test(m.text()) && bad.push('console: ' + m.text().slice(0, 160)));
  await p.goto(url + '?debug'); await p.waitForFunction(() => window.__dn?.gun.gun); await p.waitForLoadState('networkidle');
  stage = 'أول لعب'; await p.tap('#go-solo'); await p.tap('#okwarn');
  // لاعب جديد: شاشات «ليه» (الحركة والكاميرا) بتظهر قبل التدريب وليها زرار «تمام» (js/ui/prime.js، s15). بندوس عليها زي اللاعب
  for (let i = 0; i < 4; i++) { await p.waitForFunction(() => __dn.S.live || document.body.dataset.screen === 'prime'); if (await p.evaluate(() => document.body.dataset.screen !== 'prime')) break; await p.tap('#pr-go'); await p.waitForTimeout(250); }
  await p.waitForFunction(() => __dn.S.live && __dn.drones.list.length > 0); await p.waitForLoadState('networkidle');
  if (await p.locator('#pause').isVisible().catch(() => false)) await p.tap('#pause'); await p.tap('#quit'); stage = 'اختبار الكشف'; await p.tap('#go-set'); await p.tap('#go-lab'); await p.waitForFunction(() => __dn.S.mode === 'lab' && __dn.eye.map && __dn.eye.ms > 0); await p.waitForLoadState('networkidle');
  // الرئيسية واللعب واختبار الكشف مايحمّلوش موديلات القياس الجديدة. وصفحة القياس نفسها بتتفتح من غير ما تنزّلها (بتنزّلها لما حد يدوس «ابدأ القياس»)
  const gameModels = [...sent.keys()].filter(f => /efficientdet|selfie_/.test(f)); if (gameModels.length) bad.push('اللعبة حمّلت موديل قياس: ' + gameModels.join('، '));
  stage = 'صفحة قياس الموديلات'; await p.goto(url + 'models.html'); await p.waitForSelector('#go'); await p.waitForFunction(() => document.documentElement.classList.contains('ready')); await p.waitForLoadState('networkidle');
  if ([...sent.keys()].some(f => /efficientdet|selfie_|\.task$/.test(f) && !/eye|pose/.test(f) && sent.has(f) && f.includes('models/') && f !== 'assets/models/pose_landmarker_lite.task')) bad.push('صفحة القياس نزّلت موديل قبل «ابدأ القياس»');
  console.log('النسخة:', await p.evaluate(async () => (await import('./js/ui/version.js')).VERSION));
} catch (e) { bad.push('test: ' + e.message.split('\n')[0]); } finally { await b.close(); srv.close(); }
let all = 0; for (const k in size) { all += size[k].bytes; console.log(`${k}: ${size[k].files} ملف، ${(size[k].bytes / 1e6).toFixed(2)}MB`); } console.log(`الإجمالي: ${(all / 1e6).toFixed(2)}MB`);
console.log([...sent].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([f, n]) => `  ${(n / 1e6).toFixed(2)}MB ${f}`).join('\n'));
console.log(bad.length ? 'FAIL\n' + [...new Set(bad)].join('\n') : 'OK   كل الملفات موجودة في git بنفس حالة الحروف، ومن غير errors'); process.exit(bad.length ? 1 : 0);
