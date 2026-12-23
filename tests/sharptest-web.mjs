// اختبار الحدّة في متصفح حقيقي (Chromium وWebKit): فيديو مصنّع (ضوضاء من canvas.captureStream، مفيش أي صورة حقيقية) وجيرو مصنّع (devicemotion).
// بيتشغّل من الطابور بس: python3 .claude/slot.py heavy node tests/sharptest-web.mjs   (ONLY=chromium أو webkit)
// السيرفر جوه الاختبار (static على بورت فاضي)، والصفحة متولّدة في الذاكرة. PW_ROOT = فولدر فيه node_modules/playwright (الافتراضي tests/ نفسه).
// بيتأكد من: الخانات مترتبة (ثابت > 3..15 > 15..45 > >45) مع بلور حركة أكبر في اللف الأسرع، فريمات > 20، المسار (rvfc أو raf)، التعليمة اتشالت،
// ومفيش localStorage ولا console ولا طلب شبكة غير ملفات الصفحة. وبيطبع السطر وكلفة الكادر.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
process.env.PLAYWRIGHT_BROWSERS_PATH = '0';
const root = new URL('..', import.meta.url).pathname, pw = createRequire(join(process.env.PW_ROOT || new URL('.', import.meta.url).pathname, 'x.js'))('playwright');
const only = (process.env.ONLY || 'chromium,webkit').split(','); let bad = 0;
const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };

const PAGE = `<!doctype html><meta charset=utf-8><body style="margin:0;background:#000"><video id=v autoplay muted playsinline style="width:320px"></video><script type=module>
let ls = 0; const S = Storage.prototype; for (const k of ['setItem', 'getItem', 'removeItem']) { const o = S[k]; S[k] = function (...a) { ls++; return o.apply(this, a); }; }
let logs = 0; for (const k of ['log', 'info', 'warn', 'debug']) { const o = console[k]; console[k] = (...a) => { logs++; o(...a); }; }
const W = 1280, H = 720, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
// ملمس ضوضاء ثابت (مولّد بالبذرة) 2×2 بكسل، ووميض سطوع صغير بيتبدّل كل كادر (عشان كشف الكادر المكرر في مسار rAF يشتغل، وبيتشال مع المتوسط في σ)، والبلور = نفس الملمس مترسوم n مرة بإزاحة أفقية (بلور حركة)
let s = 7; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const T = document.createElement('canvas'); T.width = W; T.height = H; const tx = T.getContext('2d'); for (let y = 0; y < H; y += 2) for (let i = 0; i < W; i += 2) { const g = 60 + r() * 140 | 0; tx.fillStyle = 'rgb(' + g + ',' + g + ',' + g + ')'; tx.fillRect(i, y, 2, 2); }
window.__smear = 0; let f = 0;
setInterval(() => { const n = window.__smear | 0, j = 0; f++; x.globalAlpha = 1; x.drawImage(T, j, 0); if (n > 0) for (let k = 1; k <= n; k++) { x.globalAlpha = 1 / (k + 1); x.drawImage(T, j + k - n / 2, 0); } x.globalAlpha = .06; x.fillStyle = f & 1 ? '#fff' : '#000'; x.fillRect(0, 0, W, H); }, 33);
const v = document.getElementById('v'); v.srcObject = c.captureStream(30); await v.play().catch(() => {});
window.__go = async (still, total) => {
  while (!v.videoWidth) await new Promise(r => setTimeout(r, 50));
  const { runSharpTest } = await import('/js/cine/sharptest.js'), plan = [[1, 0], [10, 2], [30, 6], [90, 14]];
  const kids = document.body.children.length, t0 = performance.now(), gy = setInterval(() => { const el = performance.now() - t0, k = el < still ? 0 : 1 + (Math.floor((el - still) / 1000) % 3); window.__smear = plan[k][1]; const e = new Event('devicemotion'); e.rotationRate = { alpha: plan[k][0], beta: 0, gamma: 0 }; dispatchEvent(e); }, 16);
  const res = await runSharpTest({ cam: { v } }, { still, total }); clearInterval(gy);
  return { ...res, ls, logs, left: document.body.children.length - kids };
};
</script>`;
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html' }, reqs = [];
const srv = createServer(async (q, a) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname); reqs.push(u);
  if (u === '/__sharp.html') { a.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return a.end(PAGE); }
  const p = normalize(join(root, u)); if (!p.startsWith(root) || !/^\/js\//.test(u)) { a.writeHead(404); return a.end(); }
  try { const b = await readFile(p); a.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); a.end(b); } catch { a.writeHead(404); a.end(); }
});
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${srv.address().port}/__sharp.html`;

for (const kind of only) {
  const b = await (kind === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })), pg = await b.newPage({ viewport: { width: 915, height: 412 } }), errs = [];
  pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  reqs.length = 0; await pg.goto(url); const r = await pg.evaluate(() => window.__go(3000, 12000)); await b.close();
  console.log(`  [${kind}] ${r.line}`);
  const v = r.bins.map(x => x.v);
  check(`${kind}: الخانات مترتبة (ثابت > 3..15 > 15..45 > >45)`, v.every(Number.isFinite) && v[0] > v[1] && v[1] > v[2] && v[2] > v[3], { v, n: r.bins.map(x => x.n) });
  check(`${kind}: فريمات > 20 والمسار`, r.fps > 20 && ['rvfc', 'raf'].includes(r.path) && r.src === 'gyro', [r.fps, r.fpsMin, r.path, r.src]);
  check(`${kind}: σ الحبيبات رقم (الصفحة بتضيف وميض صغير بس، مش ضوضاء)`, r.grain != null, r.grain);
  check(`${kind}: التعليمة اتشالت، ومفيش localStorage ولا console ولا أخطاء`, r.left === 0 && r.ls === 0 && r.logs === 0 && !errs.length, { left: r.left, ls: r.ls, logs: r.logs, errs });
  check(`${kind}: مفيش طلبات غير الصفحة والموديول`, reqs.every(u => u === '/__sharp.html' || u === '/js/cine/sharptest.js' || /favicon/.test(u)), reqs);
  console.log(`  [${kind}] كلفة الكادر p50 ${r.cost} مللي، كادرات ${r.frames}، مكرر ${r.dups}، الوقت ${r.time}، σ ${r.grainMax ? 'حد أعلى' : 'بالجيرو'}`);
}
srv.close(); console.log(bad ? `\n${bad} FAIL` : '\nكله OK'); process.exit(bad ? 1 : 0);
