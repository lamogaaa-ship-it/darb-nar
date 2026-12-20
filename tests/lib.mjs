// أدوات مشتركة: متصفح مكتوم الصوت، وكاميرا وهمية بترسم على canvas (بتشتغل في WebKit كمان).
process.env.PLAYWRIGHT_BROWSERS_PATH = '0';
const pw = await import('playwright');
// ui: مستوى الشاشة اللي الاختبار بيبدأ بيه. الاختبارات القديمة بتدوس زراير باسمها فبتشتغل على «كامل»، واللي بيختبر «نضيف» بيطلبه
export async function open(kind = 'chromium', { w = 915, h = 412, ua, ui = 'full', hints = false } = {}) {
  const b = await (kind === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ channel: 'chromium', args: ['--mute-audio', '--disable-features=WebRtcHideLocalIpsWithMdns', '--use-angle=metal', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] }));
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, userAgent: ua }); await c.addInitScript(fakeCam); await c.addInitScript(([ui, hints]) => { try { if (!localStorage.getItem('dn-ui')) localStorage.setItem('dn-ui', JSON.stringify({ level: ui })); if (!hints && !localStorage.getItem('dn-hints')) localStorage.setItem('dn-hints', 'all'); } catch { } }, [ui, hints]); return { b, c };
}
// window.__scene(ctx, W, H, t) بيرسم الكادر. الافتراضي العروسة المرسومة بالكود.
function fakeCam() {
  try { localStorage.setItem('dn-warned', '1'); } catch { } window.__cams = 0;
  MediaDevices.prototype.getUserMedia = async () => {
    window.__cams++; const c = document.createElement('canvas'); c.width = 720; c.height = 1280; const x = c.getContext('2d'); let draw = window.__scene;
    if (!draw) { const r = await fetch('/js/eye-core.js'); const { mannequin } = r.ok && await import(location.origin + '/js/eye-core.js') || {}; draw = (x, W, H, t) => { x.save(); x.fillStyle = '#b9c4c9'; x.fillRect(0, 0, W, H); if (mannequin) mannequin(x, W, H); x.restore(); }; }
    const id = setInterval(() => (window.__scene || draw)(x, 720, 1280, performance.now()), 33); draw(x, 720, 1280, 0);
    const s = c.captureStream(30), t = s.getVideoTracks()[0], stop = t.stop.bind(t); t.stop = () => { clearInterval(id); stop(); }; return s;
  };
}
export async function lab(c, url, q = '') { const p = await c.newPage(); p.setDefaultTimeout(60000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'warning' && /worker eye|failed/.test(m.text()) && p.errs.push(m.text())); await p.goto(`${url}/?debug${q}`); await p.waitForFunction(() => window.__dn); if (await p.locator('#go-set').count()) await p.tap('#go-set'); await p.tap('#go-lab'); /* 0.6 مالهاش زرار إعدادات، وperf بيقارن بيها */ await p.waitForFunction(() => __dn.S.mode === 'lab' && __dn.eye.map && __dn.eye.at > 0); return p; }
// الخروج من اللعب: الإيقاف وبعده خروج
export const quit = async p => { await p.tap('#pause'); await p.tap('#quit'); };
