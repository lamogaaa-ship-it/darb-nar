// حارس «track عايش من غير فريمات» (EYE_SPRINT 3-و، js/camera.js). محاكاة على الماك، مش موبايل.
//   node tests/camstuck.mjs http://127.0.0.1:8080
// الكاميرا الوهمية بتنجح في 1080 (أو 60): none = ولا فريم من الأول، stop = فريمات ثانية وتقف (الاتنين: 720 على 30 شغّالة، والسبب في camRead).
// ومايتقفلش: slow (أول فريم بعد 4.5 ثانية)، freeze (الصفحة اتجمّدت 5 ثواني زي الخلفية)، mute (انقطاع مؤقت 3.5 ثانية). والمفاتيح مقفولة: طلب واحد حتى من غير فريمات (dead720).
import { open } from './lib.mjs';
const url = process.argv[2] || 'http://127.0.0.1:8080'; let bad = 0;
const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };

function stuck(kind) {
  if (typeof MediaDevices === 'undefined') return; window.__gum = [];
  MediaDevices.prototype.getUserMedia = async c => {
    const v = c.video || {}, big = (v.width?.ideal || 0) > 1280 || (v.frameRate?.ideal || 0) > 30, n = window.__gum.push(`${v.width?.ideal}x${v.height?.ideal}@${v.frameRate?.ideal}`);
    const cv = document.createElement('canvas'); cv.width = Math.min(1920, v.width?.ideal || 1280); cv.height = Math.min(1080, v.height?.ideal || 720); const x = cv.getContext('2d');
    const draw = () => { if (window.__pause) return; x.fillStyle = '#b9c4c9'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#333'; x.fillRect(cv.width * .45, cv.height * .2, cv.width * .1, cv.height * .6); x.fillStyle = `hsl(${performance.now() / 10 % 360},50%,50%)`; x.fillRect(0, 0, 20, 20); };
    const s = cv.captureStream(30), t = s.getVideoTracks()[0], stop = t.stop.bind(t); let id = 0; const run = () => { draw(); id = setInterval(draw, 33); };
    if (kind === 'dead720') { }                                            // ولا فريم في أي مقاس
    else if (!big || kind === 'freeze' || kind === 'mute') run();          // سليمة
    else if (kind === 'stop') { run(); setTimeout(() => clearInterval(id), 1200); }
    else if (kind === 'slow') setTimeout(run, 4500);                       // أول فريم بعد 4.5 ثانية وبعدها سليمة
    if (kind === 'mute' && n === 1) { Object.defineProperty(t, 'muted', { get: () => !!window.__mut }); setTimeout(() => { window.__mut = window.__pause = true; t.dispatchEvent(new Event('mute')); setTimeout(() => { window.__mut = window.__pause = false; t.dispatchEvent(new Event('unmute')); }, 3500); }, 2000); }
    t.stop = () => { clearInterval(id); stop(); }; t.getCapabilities = () => ({ width: { min: 1, max: 1920 }, height: { min: 1, max: 1080 }, frameRate: { min: 1, max: 60 } }); t.getSettings = () => ({ width: cv.width, height: cv.height, frameRate: 30 });
    t.applyConstraints = async () => { }; return s;
  };
}

const ON = '&cam2=hd,fast,tune', live = (p, w) => p.waitForFunction(w => { const v = document.getElementById('cam'); return v.videoWidth === w && v.readyState >= 2 && !v.paused; }, w, { timeout: 12000 }).then(() => true, () => false);
const fps = p => p.evaluate(() => new Promise(r => { const v = document.getElementById('cam'); let n = 0; const f = () => { n++; v.requestVideoFrameCallback(f); }; v.requestVideoFrameCallback(f); setTimeout(() => r(n), 1500); }));
const info = p => p.evaluate(async () => ({ gum: __gum, read: (await import('/js/camera.js')).camRead() }));
for (const [kind, q] of [['none', ON], ['stop', ON], ['slow', ON], ['freeze', ON], ['mute', ON], ['dead720', ''], ['ok720', '']]) {
  const { b, c } = await open('chromium'); await c.addInitScript(stuck, kind);
  try {
    const p = await c.newPage(); p.setDefaultTimeout(60000); await p.goto(`${url}/?debug${q}`); await p.waitForFunction(() => window.__dn); await p.evaluate(() => { __dn.pc.off = true; });
    if (await p.locator('#go-set').count()) await p.tap('#go-set'); await p.tap('#go-lab'); await p.waitForFunction(() => __dn.S.mode === 'lab', null, { timeout: 15000 }).catch(() => { });
    const t0 = Date.now();
    if (kind === 'none' || kind === 'stop') { const ok = await live(p, 1280), ms = Date.now() - t0, f = ok ? await fps(p) : 0, g = await info(p);
      check(`${kind}: 1080 من غير فريمات = 720 على 30 شغّالة، وسبب النزول في سطر النتيجة`, ok && f > 10 && /1280x720@30/.test(g.gum.at(-1)) && /حارس/.test(g.read), { ok, ms, f, ...g }); }
    if (kind === 'slow') { await p.waitForTimeout(9000); const f = await fps(p), g = await info(p), w = await p.evaluate(() => cam.videoWidth);
      check('slow: أول فريم بعد 4.5 ثانية = مابتتقفلش (مهلة الفريم الأول 6)', g.gum.length === 1 && w === 1920 && f > 10, { w, f, ...g }); }
    if (kind === 'freeze') { await live(p, 1920); const s = await c.newCDPSession(p); await s.send('Page.setWebLifecycleState', { state: 'frozen' }); await new Promise(r => setTimeout(r, 5000)); await s.send('Page.setWebLifecycleState', { state: 'active' }); await p.waitForTimeout(4000);
      const g = await info(p), w = await p.evaluate(() => cam.videoWidth); check('freeze: الصفحة اتجمّدت 5 ثواني (زي الخلفية) ورجعت = مابتتقفلش', g.gum.length === 1 && w === 1920, { w, ...g }); }
    if (kind === 'mute') { await live(p, 1920); await p.waitForTimeout(9000); const g = await info(p), w = await p.evaluate(() => cam.videoWidth);
      check('mute: انقطاع مؤقت 3.5 ثانية وهي كبيرة = بترجع كبيرة (مفيش 720 للأبد)', !g.gum.some(x => /^1280/.test(x)) && w === 1920, { w, ...g }); }
    if (kind === 'dead720') { await p.waitForTimeout(9000); const g = await info(p); check('dead720: المفاتيح مقفولة وولا فريم = طلب واحد (مفيش حارس ولا حلقة)', g.gum.length === 1 && g.gum[0] === '1280x720@30', g); }
    if (kind === 'ok720') { const ok = await live(p, 1280), f = ok ? await fps(p) : 0, g = await info(p); check('ok720: المفاتيح مقفولة = طلب 0.9 واحد', ok && g.gum.length === 1 && g.gum[0] === '1280x720@30' && f > 10, { f, ...g }); }
  } catch (e) { check(kind + ' ' + q, false, e.message.split('\n')[0]); }
  finally { await b.close(); }
}
console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
