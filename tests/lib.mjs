// أدوات مشتركة: متصفح مكتوم الصوت، وكاميرا وهمية بترسم على canvas (بتشتغل في WebKit كمان).
process.env.PLAYWRIGHT_BROWSERS_PATH = '0';
const pw = await import('playwright');
export async function open(kind = 'chromium', { w = 412, h = 915, ua } = {}) {
  const b = await (kind === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ channel: 'chromium', args: ['--mute-audio', '--disable-features=WebRtcHideLocalIpsWithMdns', '--use-angle=metal', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] }));
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, userAgent: ua }); await c.addInitScript(fakeCam); return { b, c };
}
// window.__scene(ctx, W, H, t) بيرسم الكادر. الافتراضي العروسة المرسومة بالكود.
function fakeCam() {
  localStorage.setItem('dn-warned', '1'); window.__cams = 0;
  MediaDevices.prototype.getUserMedia = async () => {
    window.__cams++; const c = document.createElement('canvas'); c.width = 720; c.height = 1280; const x = c.getContext('2d'); let draw = window.__scene;
    if (!draw) { const r = await fetch('/js/eye-core.js'); const { mannequin } = r.ok && await import(location.origin + '/js/eye-core.js') || {}; draw = (x, W, H, t) => { x.save(); x.fillStyle = '#b9c4c9'; x.fillRect(0, 0, W, H); if (mannequin) mannequin(x, W, H); x.restore(); }; }
    const id = setInterval(() => (window.__scene || draw)(x, 720, 1280, performance.now()), 33); draw(x, 720, 1280, 0);
    const s = c.captureStream(30), t = s.getVideoTracks()[0], stop = t.stop.bind(t); t.stop = () => { clearInterval(id); stop(); }; return s;
  };
}
export async function lab(c, url, q = '') { const p = await c.newPage(); p.setDefaultTimeout(60000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'warning' && /worker eye|failed/.test(m.text()) && p.errs.push(m.text())); await p.goto(`${url}/?debug${q}`); await p.waitForFunction(() => window.__dn); await p.tap('#go-lab'); await p.waitForFunction(() => __dn.S.mode === 'lab' && __dn.eye.map && __dn.eye.at > 0); return p; }
