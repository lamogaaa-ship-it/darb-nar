// CAM2.expo (js/cine/expo.js): تعريض قصير وقت اللعب. محاكاة على الماك، مش موبايل.
//   node tests/camexpo.mjs http://127.0.0.1:8080   ONLY=bright,mid,dim,blind,ios,off,turn
// الكاميرا الوهمية: في continuous السطوع = اللي الأوتوماتيك اختاره (L). في manual السطوع = L × (التعريض × ISO) ÷ (تعريض الأوتوماتيك × ISO بتاعه)، خطي.
// المطلوب: نور كويس = تعريض ≤ 4 مللي والكادر الخام (قياس CamTune.light) مابيغمقش أكتر من 5%. ضلمة = يفضل أوتوماتيك. جهاز مابيقولش زمنه = الحلقة توصل للهدف.
// iOS (مفيش exposure في caps) والمفتاح مقفول = ولا constraint تعريض. الخروج من اختبار الكشف = continuous. نور المكان اتضاعف = الحلقة ترجّع السطوع.
import { open } from './lib.mjs';
const url = process.argv[2] || 'http://127.0.0.1:8080', only = (process.env.ONLY || 'bright,mid,dim,blind,ios,off,turn').split(','); let bad = 0;
const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };

function fake(o) {
  if (typeof MediaDevices === 'undefined') return; try { localStorage.setItem('dn-warned', '1'); } catch { } window.__adv = []; window.__scene2 = 1;
  const lin = y => Math.pow(y / 255, 2.2), srgb = l => 255 * Math.pow(Math.min(1, l), 1 / 2.2);
  MediaDevices.prototype.getUserMedia = async c => {
    const v = c.video || {}, cv = document.createElement('canvas'); cv.width = Math.min(1920, v.width?.ideal || 1280); cv.height = Math.min(1080, v.height?.ideal || 720); const x = cv.getContext('2d');
    const st = { frameRate: Math.min(60, v.frameRate?.ideal || 30), exposureMode: 'continuous', exposureTime: o.t0, iso: o.i0, focusMode: 'continuous', whiteBalanceMode: 'continuous' };
    const draw = () => { let l = lin(o.L) * (st.exposureMode === 'manual' ? st.exposureTime * st.iso / (o.t0 * o.i0) : 1) * (st.exposureMode === 'manual' ? window.__scene2 : 1); const g = srgb(l) | 0; x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = `rgb(${g * .7 | 0},${g * .7 | 0},${g * .7 | 0})`; x.fillRect(cv.width * .4, cv.height * .2, cv.width * .2, cv.height * .6); };
    const id = setInterval(draw, 33); draw(); const s = cv.captureStream(30), t = s.getVideoTracks()[0], stop = t.stop.bind(t); t.stop = () => { clearInterval(id); stop(); };
    const caps = { width: { min: 1, max: 1920 }, height: { min: 1, max: 1080 }, frameRate: { min: 1, max: 60 }, focusMode: ['continuous', 'manual'], whiteBalanceMode: ['continuous', 'manual'], colorTemperature: { min: 2850, max: 7000, step: 50 }, exposureCompensation: { min: -2, max: 2, step: 1 / 3 } };
    if (!o.ios) Object.assign(caps, { exposureMode: ['continuous', 'manual'], exposureTime: { min: 1, max: 1250, step: 1 }, iso: { min: 50, max: 6400, step: 1 } }); else { for (const k of ['focusMode', 'exposureCompensation', 'colorTemperature']) delete caps[k]; }
    t.getCapabilities = () => caps; t.getSettings = () => { const r = { ...st, width: cv.width, height: cv.height }; if (o.blind || o.ios) { delete r.exposureTime; delete r.iso; } return r; };
    t.applyConstraints = async c => { if (c.width) { cv.width = Math.min(1920, c.width.ideal); cv.height = Math.min(1080, c.height.ideal); st.frameRate = Math.min(60, c.frameRate?.ideal || 30); } for (const a of c.advanced || []) { if ('exposureMode' in a || 'exposureTime' in a || 'iso' in a) window.__adv.push(JSON.stringify(a)); if (o.ios && ('exposureMode' in a)) throw new DOMException('no', 'OverconstrainedError'); Object.assign(st, a); } draw(); };
    return s;
  };
}
const S = { bright: { L: 120, t0: 100, i0: 100 }, mid: { L: 110, t0: 160, i0: 400 }, dim: { L: 70, t0: 330, i0: 1600 }, blind: { L: 115, t0: 120, i0: 200, blind: true }, ios: { L: 115, t0: 100, i0: 100, ios: true }, off: { L: 120, t0: 100, i0: 100 }, turn: { L: 120, t0: 100, i0: 100 } };
for (const k of only) {
  const o = S[k], { b, c } = await open('chromium'); await c.addInitScript(fake, o);
  try {
    const p = await c.newPage(); p.setDefaultTimeout(60000); await p.goto(`${url}/?debug&cam2=${k === 'off' ? 'hd,fast,tune' : 'hd,fast,expo,panel'}`); await p.waitForFunction(() => window.__dn); await p.evaluate(() => { __dn.pc.off = true; });
    if (await p.locator('#go-set').count()) await p.tap('#go-set'); await p.tap('#go-lab'); await p.waitForFunction(() => __dn.S.mode === 'lab', null, { timeout: 20000 }).catch(() => { });
    await p.waitForFunction(() => __dn.cine.camq?.light, null, { timeout: 15000 }).catch(() => { });
    const auto = await p.evaluate(() => __dn.cine.camq.light?.mean); await p.waitForTimeout(k === 'blind' || k === 'turn' ? 9000 : 6000);
    const r = await p.evaluate(() => { const q = __dn.cine.camq; return { on: q.x?.on, t: q.x?.t / 10, iso: q.x?.iso, why: q.x?.why, mean: q.light?.mean, adv: __adv, read: q.read?.() }; }), drop = auto ? 1 - r.mean / auto : null;
    if (k === 'bright' || k === 'mid') check(`${k}: تعريض ≤ 4 مللي والكادر الخام مابيغمقش (${auto} ← ${r.mean})`, r.on && r.t <= 4 && Math.abs(drop) <= .05, { auto, ...r });
    if (k === 'dim') check(`dim: ضلمة = أوتوماتيك (مفيش manual)`, !r.on && r.why === 'dark' && !r.adv.some(a => /manual/.test(a)), r);
    if (k === 'blind') check(`blind: الجهاز مابيقولش زمنه = الحلقة توصل للهدف ±12% (${auto} ← ${r.mean})`, r.on && Math.abs(drop) <= .12 && r.t <= 4, { auto, ...r });
    if (k === 'ios') check(`ios: مفيش exposure في caps = ولا constraint تعريض`, !r.on && r.why === 'none' && r.adv.length === 0, r);
    if (k === 'off') check(`off: المفتاح مقفول = ولا constraint تعريض`, !r.on && r.adv.length === 0, r);
    if (k === 'turn') { await p.evaluate(() => { window.__scene2 = 2.2; }); await p.waitForTimeout(800); const hot = await p.evaluate(() => __dn.cine.camq.light.mean); await p.waitForTimeout(5000); const r2 = await p.evaluate(() => ({ mean: __dn.cine.camq.light.mean, iso: __dn.cine.camq.x.iso, t: __dn.cine.camq.x.t / 10 }));
      check(`turn: نور المكان ×2.2 = الـISO بينزل والسطوع يرجع للهدف ±12% (${auto} ← ${hot} ← ${r2.mean})`, r.on && r2.iso < r.iso * .7 && Math.abs(1 - r2.mean / auto) <= .12, { auto, hot, iso0: r.iso, ...r2 }); } // hot للمعلومة: الحلقة بتلحق في أقل من ثانية
    if (k === 'bright') { await p.tap('#pause'); await p.tap('#quit'); await p.waitForTimeout(2500); const a = await p.evaluate(() => ({ last: __adv.at(-1), cam: document.getElementById('cam').srcObject?.getVideoTracks()[0]?.readyState || 'stopped' })); check('bright: الخروج = continuous (أو الكاميرا اتقفلت خالص)', /continuous/.test(a.last || '') || a.cam !== 'live', a); }
    if (k === 'bright') console.log('read:', r.read);
  } catch (e) { check(k, false, e.message.split('\n')[0]); }
  finally { await b.close(); }
}
console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
