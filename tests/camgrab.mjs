// تكلفة أخد الكادر للحكم (CAM2.crop، EYE_SPRINT 3-و). محاكاة على الماك، مش موبايل. RATES=1,4 (خنق المعالج)
//   node tests/camgrab.mjs http://127.0.0.1:8080
// كاميرا وهمية 1920×1080 و1280×720 (canvas captureStream). لكل طريقة: زمن createImageBitmap لحد ما يخلص، وزمن رسمه في قصّة 256 (زي padded في العامل)، والميجا.
//   full: الكادر كله (sharp.js:201 النهارده). small: الكادر كله متصغّر لـ1280×720. crop: قصّة مربعة بالدقة الأصلية حوالين النص (ارتفاع الكادر × .6). small+crop: اقتراح CAM2.crop
import { open } from './lib.mjs';
const url = process.argv[2] || 'http://127.0.0.1:8080', rates = (process.env.RATES || '1,4').split(',').map(Number), N = +(process.env.N || 30);
function cam() {
  if (typeof MediaDevices === 'undefined') return; try { localStorage.setItem('dn-warned', '1'); } catch { }
  MediaDevices.prototype.getUserMedia = async c => { const v = c.video || {}, cv = document.createElement('canvas'); cv.width = Math.min(1920, v.width?.ideal || 1280); cv.height = Math.min(1080, v.height?.ideal || 720); const x = cv.getContext('2d');
    const draw = () => { for (let i = 0; i < 40; i++) { x.fillStyle = `hsl(${(i * 37 + performance.now() / 20) % 360},40%,${30 + i % 5 * 10}%)`; x.fillRect((i * 97) % cv.width, (i * 53) % cv.height, cv.width / 6, cv.height / 5); } };
    const id = setInterval(draw, 33); draw(); const s = cv.captureStream(30), t = s.getVideoTracks()[0], stop = t.stop.bind(t); t.stop = () => { clearInterval(id); stop(); }; t.getCapabilities = () => ({ width: { max: 1920 }, height: { max: 1080 }, frameRate: { max: 60 } }); t.getSettings = () => ({ width: cv.width, height: cv.height, frameRate: 30 }); t.applyConstraints = async () => { }; return s; };
}
const rows = [];
for (const res of [720, 1080]) {
  const { b, c } = await open('chromium'); await c.addInitScript(cam);
  try {
    const p = await c.newPage(); const s = await c.newCDPSession(p); await p.goto(`${url}/?debug${res === 1080 ? '&cam2=hd' : ''}`); await p.waitForFunction(() => window.__dn); await p.evaluate(() => { __dn.pc.off = true; });
    if (await p.locator('#go-set').count()) await p.tap('#go-set'); await p.tap('#go-lab'); await p.waitForFunction(r => document.getElementById('cam').videoHeight === r, res, { timeout: 20000 });
    for (const rate of rates) {
      await s.send('Emulation.setCPUThrottlingRate', { rate });
      const r = await p.evaluate(async N => {
        const v = document.getElementById('cam'), vw = v.videoWidth, vh = v.videoHeight, side = Math.round(vh * .6), sx = (vw - side) / 2, sy = (vh - side) / 2, oc = new OffscreenCanvas(256, 256), x = oc.getContext('2d'), out = {};
        const ways = { full: () => [createImageBitmap(v)], small: () => [vw > 1280 ? createImageBitmap(v, { resizeWidth: 1280, resizeHeight: 720 }) : createImageBitmap(v)], crop: () => [createImageBitmap(v, sx, sy, side, side)], 'small+crop': () => [vw > 1280 ? createImageBitmap(v, { resizeWidth: 1280, resizeHeight: 720 }) : createImageBitmap(v), createImageBitmap(v, sx, sy, side, side)] };
        for (const [k, f] of Object.entries(ways)) {
          const T = [], D = []; let mb = 0;
          for (let i = 0; i < N; i++) { await new Promise(r => requestAnimationFrame(r)); const t0 = performance.now(), B = await Promise.all(f()), t1 = performance.now(); const bm = B.at(-1), kk = bm.width / (B.length > 1 ? side : vw); x.drawImage(bm, (B.length > 1 ? 0 : sx * kk), (B.length > 1 ? 0 : sy * kk), side * kk, side * kk, 0, 0, 256, 256); x.getImageData(0, 0, 1, 1); const t2 = performance.now(); mb = B.reduce((a, q) => a + q.width * q.height * 4, 0) / 1e6; B.forEach(q => q.close()); T.push(t1 - t0); D.push(t2 - t1); }
          const pc = (a, q) => +[...a].sort((m, n) => m - n)[Math.min(a.length - 1, Math.floor(a.length * q))].toFixed(1); out[k] = { mb: +mb.toFixed(2), grab50: pc(T, .5), grab95: pc(T, .95), cut50: pc(D, .5) };
        }
        return { vw, vh, ...out };
      }, N);
      const row = { cam: `${r.vw}x${r.vh}`, cpu: `x${rate}`, ...r }; delete row.vw; delete row.vh; rows.push(row); console.log(JSON.stringify(row));
    }
  } finally { await b.close(); }
}
process.exit(0);
