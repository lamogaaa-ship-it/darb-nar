// tools/release-v.mjs: يجهّز v/<رقم>/ ويبدأ ماتش تدريب منه من مسار فرعي زي GitHub Pages (/darb-nar/v/<رقم>/). node tests/releasev.mjs
// جزء من غير متصفح (الرقم، التحقق، الرفض، الحجم) وجزء على متصفح (الفتح واللعب، وflags.json من جذر الموقع مش من فولدر النسخة).
import { createServer } from 'node:http'; import { readFile, mkdtemp, rm, writeFile, readdir, stat } from 'node:fs/promises'; import { spawnSync } from 'node:child_process';
import { join, extname } from 'node:path'; import { tmpdir } from 'node:os'; import { fileURLToPath } from 'node:url';
import { verify } from '../tools/release-v.mjs'; import { open } from './lib.mjs';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), V = /VERSION\s*=\s*'([\d.]+)'/.exec(await readFile(join(ROOT, 'js/ui/version.js'), 'utf8'))[1];
let bad = 0, total = 0; const check = (n, ok, v) => { total++; if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const out = await mkdtemp(join(tmpdir(), 'relv-')), run = (...a) => spawnSync(process.execPath, [join(ROOT, 'tools/release-v.mjs'), ...a], { encoding: 'utf8' });
try {
  let r = run('9.9.9', `--out=${out}`); check('1) رقم مش نسخة الشجرة: بيرفض ومايكتبش', r.status === 1 && /مش نسخة الشجرة/.test(r.stderr) && !(await stat(join(out, 'v')).catch(() => 0)), r.stderr.slice(0, 80));
  r = run(V, `--out=${out}`, '--dry'); check('2) --dry: بيقول الحجم ومايكتبش', r.status === 0 && /MB/.test(r.stdout) && !(await stat(join(out, 'v')).catch(() => 0)), r.stdout.split('\n')[0]);
  r = run(V, `--out=${out}`); check('3) بيجهّز v/<رقم>/ وبيفحصها وبيقول مانشرتش', r.status === 0 && /جاهزة وسليمة/.test(r.stdout) && /ماتنشرتش/.test(r.stdout), r.stdout.split('\n').slice(-3));
  const D = join(out, 'v', V), top = (await readdir(D)).sort(); check('4) جواها اللعبة بس (index وcss وjs وassets وvendor وlicenses): من غير tests ولا tools ولا app ولا معامل ولا flags.json', JSON.stringify(top) === JSON.stringify(['assets', 'css', 'index.html', 'js', 'licenses', 'vendor']), top);
  check('5) verify: سليمة', (await verify(D, V)).length === 0);
  const idx = await readFile(join(D, 'index.html'), 'utf8'); await writeFile(join(D, 'index.html'), idx.replace('href="css/style.css', 'href="/css/style.css')); check('6) verify: مسار مطلق (/css/...) بيتمسك', (await verify(D, V)).some(x => /مسار مطلق/.test(x)));
  await writeFile(join(D, 'index.html'), idx.replace(`style.css?v=${V}`, 'style.css?v=0.0.1')); check('7) verify: ?v= مش الرقم بيتمسك', (await verify(D, V)).some(x => /\?v=/.test(x)));
  await writeFile(join(D, 'index.html'), idx);
  r = run(V, `--out=${out}`); check('8) نسخة موجودة: بيرفض يكتب فوقها من غير --force', r.status === 1 && /موجودة/.test(r.stderr));
  const size = async p => { const s = await stat(p); return s.isDirectory() ? (await Promise.all((await readdir(p)).map(n => size(join(p, n))))).reduce((a, b) => a + b, 0) : s.size; };
  console.log(`حجم النسخة: ${((await size(D)) / 1e6).toFixed(1)}MB (قياس على الماك: مجموع الملفات)`);

  // ---- متصفح: نفس شكل GitHub Pages. النسخة على /darb-nar/v/<رقم>/ وflags.json على جذر الموقع /darb-nar/ ----
  const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary', '.task': 'application/octet-stream', '.tflite': 'application/octet-stream' };
  // كاميرا الاختبار المزيّفة (tests/lib.mjs) بتحمّل ملفات الكشف من جذر الموقع (/js/eye-core.js وlook وlens وmediapipe): دي من الاختبار مش من اللعبة، فبنخدّمها من نسخة الفولدر وماتتحسبش
  const FAKECAM = /^\/(js\/(eye-core|eye\/frame|look|lens)\.js|vendor\/mediapipe\/)/, log = [], BASE = '/darb-nar/', srv = createServer(async (q, s) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (FAKECAM.test(p)) p = BASE + p.slice(1); else log.push(p); if (!p.startsWith(BASE)) { s.writeHead(404).end(); return; } p = p.slice(BASE.length); if (!p || p.endsWith('/')) p += 'index.html';
    if (/^(js\/(eye-core|eye\/frame|look|lens)\.js|vendor\/mediapipe\/)/.test(p)) p = `v/${V}/${p}`;
    const f = p.startsWith('v/') ? join(out, p) : p === 'flags.json' ? join(ROOT, 'flags.json') : null; const b = f && await readFile(f).catch(() => null); if (!b) { s.writeHead(404).end(); return; }
    s.writeHead(200, { 'content-type': T[extname(p)] || 'application/octet-stream' }).end(b);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${srv.address().port}${BASE}v/${V}/`;
  const { b, c } = await open('chromium', { w: 844, h: 390 });   const p = await c.newPage(); p.setDefaultTimeout(90000); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(url + '?debug'); await p.waitForFunction(() => window.__dn?.gun.gun); check('9) اتفتحت من /darb-nar/v/' + V + '/ والرئيسية ظهرت', await p.evaluate(() => document.body.dataset.screen === 'home' && document.documentElement.classList.contains('ready')));
  await p.tap('#go-solo'); if (await p.evaluate(() => document.body.dataset.screen === 'warn')) await p.tap('#okwarn'); await p.waitForFunction(() => __dn.S.live); check('10) بدأ ماتش تدريب وشغّال', await p.evaluate(() => __dn.S.live && __dn.S.mode === 'solo'));
  await p.evaluate(() => { __dn.S.next = 0; __dn.S.reloading = 0; window.__a = __dn.S.ammo[__dn.S.cur]; }); await p.keyboard.press('Space'); await p.waitForTimeout(250); check('11) والضرب شغّال', await p.evaluate(() => __dn.S.ammo[__dn.S.cur] < window.__a));
  const miss = [...new Set(log.filter(x => !x.startsWith(BASE + 'v/' + V + '/') && x !== BASE + 'flags.json'))], gone = [...new Set(log.filter(x => x.startsWith(BASE + 'v/')))].length;
  check('12) كل الطلبات جوه فولدر النسخة، غير flags.json من جذر الموقع (مش من فولدر النسخة)', miss.length === 0 && log.includes(BASE + 'flags.json') && !log.includes(BASE + `v/${V}/flags.json`), miss.slice(0, 4));
  check('13) مفيش خطأ في الصفحة', errs.length === 0, errs.slice(0, 3)); void gone;
  await b.close(); srv.close();
} finally { await rm(out, { recursive: true, force: true }); }
console.log(bad ? `FAIL ${bad} من ${total}` : `OK   ${total}/${total}`); process.exit(bad ? 1 : 0);
