// اللعبة على نت بطيء: كل شاشة بتاخد قد إيه، واللاعب بيشوف إيه وهو مستني. محاكاة، مش شبكة موبايل حقيقية.
// الإبطاء من proxy قدام السيرفر مش من المتصفح: إبطاء CDP مابيمشيش على ملفات الـworker، فبيطلّع أرقام أحسن من الحقيقة.
// node tests/slow.mjs [url]   KBS=400 (كيلوبايت في الثانية)   OUT=فولدر اللقطات
process.env.PLAYWRIGHT_BROWSERS_PATH = '0';
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
const { chromium } = await import('playwright'), wait = ms => new Promise(ok => setTimeout(ok, ms));
const up = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), kbs = +(process.env.KBS || 400), out = process.env.OUT, errs = [], t = {}; let free = 0, sent = 0;
// خط واحد مشترك لكل الملفات بسرعة kbs، وتأخير 150ms لكل طلب، والنصوص مضغوطة زي GitHub Pages
const srv = createServer(async (q, o) => {
  try {
    const r = await fetch(up + q.url), type = r.headers.get('content-type') || 'application/octet-stream'; let body = Buffer.from(await r.arrayBuffer()); const h = { 'content-type': type, 'cache-control': 'max-age=600' };
    if (/text|json|javascript|svg|wasm/.test(type)) { body = gzipSync(body); h['content-encoding'] = 'gzip'; } h['content-length'] = body.length; await wait(150); o.writeHead(r.status, h);
    for (let i = 0; i < body.length; i += 16384) { const part = body.subarray(i, i + 16384), now = Date.now(); free = Math.max(free, now) + part.length / 1024 / kbs * 1000; await wait(free - now); if (o.destroyed) return; o.write(part); sent += part.length; } o.end();
  } catch (e) { o.destroy(); }
}); await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const url = `http://127.0.0.1:${srv.address().port}/?debug`;
const b = await chromium.launch({ channel: 'chromium', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--mute-audio', '--use-angle=metal', '--enable-gpu'] });
try {
  const c = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, permissions: ['camera'] }), p = await c.newPage(); p.setDefaultTimeout(240000); p.on('pageerror', e => errs.push(e.message));
  const shot = n => out && p.screenshot({ path: `${out}/${n}.jpg`, quality: 70, type: 'jpeg' }), sec = a => +((Date.now() - a) / 1000).toFixed(1);
  // الكلام والعناصر اللي بتقول للاعب إن فيه تحميل: نسبة، progress، أو كلمة تحميل ظاهرة
  const told = () => p.evaluate(() => { const v = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && +s.opacity > .1; }; return [...document.querySelectorAll('progress,[role=progressbar],body *')].filter(e => (e.matches('progress,[role=progressbar]') || !e.children.length && /تحميل|بيحمّل|بيجهز|بيجهّز|استنى|\d+\s*[%٪]/.test(e.textContent)) && v(e)).map(e => e.id || e.textContent.trim().slice(0, 40)).slice(0, 4); });
  let a = Date.now(); await p.goto(url, { waitUntil: 'commit' }); await p.waitForSelector('#go-solo', { state: 'visible' }); t['الرئيسية ظهرت'] = sec(a); await p.waitForFunction(() => window.__dn?.gun.gun); t['الرئيسية والسلاح'] = sec(a); await shot('home'); t['نزل لحد الرئيسية (MB)'] = +(sent / 1e6).toFixed(2); const s0 = sent;
  a = Date.now(); await p.tap('#go-lab'); if (await p.locator('#okwarn').isVisible().catch(() => false)) await p.tap('#okwarn');
  const ready = p.waitForFunction(() => __dn.S.mode === 'lab' && __dn.eye.map && __dn.eye.ms > 0).then(() => { t['أول كشف جاهز'] = sec(a); });
  await p.waitForTimeout(4000); t['بيشوف إيه بعد 4 ثواني'] = await told(); await shot('wait'); await ready; t['نزل لأول كشف (MB)'] = +((sent - s0) / 1e6).toFixed(2); await shot('lab');
  a = Date.now(); await p.tap('#quit'); await p.tap('#go-lab'); await p.waitForFunction(() => __dn.S.mode === 'lab' && __dn.eye.map); t['تاني مرة'] = sec(a);
} catch (e) { errs.push('test: ' + e.message.split('\n')[0]); } finally { await b.close(); srv.closeAllConnections(); srv.close(); }
console.log(JSON.stringify({ kbs, t, errs }, null, 1)); process.exit(errs.length ? 1 : 0);
