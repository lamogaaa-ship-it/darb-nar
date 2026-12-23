// بيفتح اللعبة في Chromium بكاميرا وهمية ويدخل التدريب واختبار الكشف. محاكاة، مش موبايل حقيقي.
// شاشة «ليه الكاميرا» والتعليم بقوا جزء من أول فتحة (SHIP 3.7): الاختبار ده مش بيختبرهم فبيتخطّاهم، والتدريب مالوش drones.
// node tests/live.mjs [url]   (OUT=فولدر الصور)
process.env.PLAYWRIGHT_BROWSERS_PATH = '0';
const { chromium } = await import('playwright');
const url = process.argv[2] || 'http://127.0.0.1:8080/', out = process.env.OUT, errs = [];
const b = await chromium.launch({ channel: 'chromium', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--mute-audio', '--use-angle=metal', '--enable-gpu'] });
try {
  const c = await b.newContext({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true, permissions: ['camera'] }); await c.addInitScript(() => { localStorage.setItem('dn-ui', '{"level":"full"}'); localStorage.setItem('dn-hints', 'all'); for (const k of ['dn-primed-cam', 'dn-primed-motion', 'dn-tutor']) localStorage.setItem(k, '1'); }); const p = await c.newPage(); p.setDefaultTimeout(+(process.env.WAIT || 60000));
  p.on('pageerror', e => errs.push('page: ' + e.message)); p.on('requestfailed', r => errs.push('req: ' + r.url() + ' ' + r.failure()?.errorText));
  p.on('response', r => r.status() >= 400 && errs.push('http: ' + r.status() + ' ' + r.url()));
  const shot = n => out && p.screenshot({ path: `${out}/${n}.png` });
  await p.goto(url + '?debug'); await p.waitForFunction(() => window.__dn?.gun.gun); await shot('home');
  await p.tap('#go-solo'); await p.tap('#okwarn'); await p.waitForFunction(() => __dn.S.live); await shot('solo');
  const solo = await p.evaluate(() => ({ video: document.getElementById('cam').videoWidth, drones: __dn.drones?.list.length ?? null }));
  await p.tap('#pause'); await p.tap('#quit'); await p.tap('#go-set'); await p.tap('#go-lab'); await p.waitForFunction(() => __dn.S.mode === 'lab' && __dn.eye.map && __dn.eye.ms > 0); await shot('lab');
  console.log(JSON.stringify({ url, solo, lab: await p.evaluate(() => ({ mode: __dn.S.mode, detector: __dn.eye.info, map: !!__dn.eye.map })), errs }, null, 1));
} catch (e) { errs.push('test: ' + e.message); console.log(JSON.stringify(errs, null, 1)); } finally { await b.close(); }
process.exit(errs.length ? 1 : 0);
