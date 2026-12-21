// الكاميرا بأعلى جودة (js/cine/cam.js، CINE_PLAN س1). محاكاة على الماك، مش موبايل.
//   node tests/cam.mjs http://127.0.0.1:8080   ONLY=logic,same,perf   OUT=فولدر الصور
//   logic: كاميرا وهمية بتحترم المقاس، بإعدادات Android وiPhone وجهاز بيرفض كل حاجة (Chromium وWebKit). الجهاز اللي بيرفض مابيفتحش أكبر من 720 كمان.
//     وأول getUserMedia بياخد مقاس CAM2 على طول (مرة واحدة بتنجح، ومفيش applyConstraints بالمقاس بعدها)، ومن غير ?cam2 بياخد ASK بتاع 0.9 بالحرف
//   same وperf: كاميرا Chromium الوهمية من ملف MJPEG ‏1920×1080 (STILL وMOVE)، فالكادر جاي من مسار الكاميرا الحقيقي مش من الصفحة.
//   perf بالتبادل وبإبطاء المعالج SLOW مرات: شغّله لوحده (slot.py timing)
import { open } from './lib.mjs';
import { mkdirSync } from 'fs';
const url = process.argv[2] || 'http://127.0.0.1:8080', only = (process.env.ONLY || 'logic').split(','), out = process.env.OUT; let bad = 0; if (out) mkdirSync(out, { recursive: true });
const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const pw = await import('playwright');

// كاميرا بتتصرف زي موبايل: المقاس بيتغيّر مع applyConstraints، والإعدادات حسب الجهاز
function fake(P) {
  try { localStorage.setItem('dn-warned', '1'); } catch { } window.__applied = []; window.__gum = []; window.__gumOk = 0;
  const CAPS = {
    android: { width: { min: 1, max: 1920 }, height: { min: 1, max: 1080 }, frameRate: { min: 1, max: 60 }, whiteBalanceMode: ['continuous', 'manual'], colorTemperature: { min: 2850, max: 7000, step: 50 }, exposureMode: ['continuous', 'manual'], exposureCompensation: { min: -2, max: 2, step: 1 / 3 }, focusMode: ['continuous', 'manual'], torch: true, zoom: { min: 1, max: 8, step: .1 } },
    ios: { width: { min: 1, max: 1920 }, height: { min: 1, max: 1080 }, frameRate: { min: 1, max: 60 }, facingMode: ['environment'] },
  }; CAPS.refuse = CAPS.android; const caps = CAPS[P];
  MediaDevices.prototype.getUserMedia = async c => {
    const v = c.video || {}; window.__gum.push(JSON.stringify(v)); if (P === 'refuse' && (v.width?.ideal > 1280 || v.frameRate?.ideal > 30)) throw new DOMException('no', 'NotReadableError'); window.__gumOk++; const cv = document.createElement('canvas'); cv.width = v.width?.ideal || 640; cv.height = v.height?.ideal || 480; const x = cv.getContext('2d'), { mannequin } = await import(location.origin + '/js/eye-core.js');
    const draw = () => { const W = cv.width, H = cv.height; x.fillStyle = '#b9c4c9'; x.fillRect(0, 0, W, H); mannequin(x, W, H); if (window.__tone) { x.fillStyle = `rgba(0,0,0,${window.__tone})`; x.fillRect(0, 0, W, H); } if (window.__sun) { x.fillStyle = '#fff'; x.fillRect(0, 0, W, H * .3); } };
    const id = setInterval(draw, 33); draw(); const s = cv.captureStream(30), t = s.getVideoTracks()[0], stop = t.stop.bind(t); t.stop = () => { clearInterval(id); stop(); };
    const st = { frameRate: 30, whiteBalanceMode: 'continuous', colorTemperature: 4650, exposureCompensation: 0, focusMode: 'continuous' };
    t.getCapabilities = () => caps; t.getSettings = () => P === 'ios' ? { width: cv.width, height: cv.height, frameRate: st.frameRate } : { ...st, width: cv.width, height: cv.height };
    t.applyConstraints = async c => { window.__applied.push(JSON.stringify(c)); if (P === 'refuse') throw new DOMException('no', 'OverconstrainedError'); if (c.width) { cv.width = Math.min(caps.width.max, c.width.ideal); cv.height = Math.min(caps.height.max, c.height.ideal); draw(); st.frameRate = Math.min(caps.frameRate.max, c.frameRate?.ideal || 30); } for (const a of c.advanced || []) Object.assign(st, a); };
    return s;
  };
}
async function labPage(c, q) { const p = await c.newPage(); p.setDefaultTimeout(60000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.goto(`${url}/?debug${q}`); await p.waitForFunction(() => window.__dn); await p.evaluate(() => { __dn.pc.off = true; }); if (await p.locator('#go-set').count()) await p.tap('#go-set'); await p.tap('#go-lab'); await p.waitForFunction(() => __dn.S.mode === 'lab' && __dn.eye.map && __dn.eye.at > 0); return p; }
const size = p => p.evaluate(() => { const v = document.getElementById('cam'); return `${v.videoWidth}x${v.videoHeight}`; });

if (only.includes('logic')) for (const kind of ['chromium', 'webkit']) {
  for (const [P, q] of [['android', ''], ['android', '&cam2=1'], ['ios', '&cam2=1'], ['refuse', '&cam2=1']]) {
    const tag = `${kind} ${P} ${q || 'مقفول'}`, { b, c } = await open(kind); await c.addInitScript(fake, P);
    try {
      const p = await labPage(c, q); await p.waitForFunction(() => __dn.eye.people.length === 1, null, { timeout: 15000 }).catch(() => { });
      if (!q) {
        await p.waitForTimeout(3500); const r = await p.evaluate(() => ({ size: [cam.videoWidth, cam.videoHeight], sized: __applied.filter(a => /width/.test(a)).length, wb: __applied.filter(a => /whiteBalance|exposureComp/.test(a)).length, tip: !!document.getElementById('camtip'), btn: !!document.getElementById('labcam'), log: __dn.cine.camq.log.length }));
        check(`${tag}: المفاتيح مقفولة = زي 0.9 بالحرف (720، ولا constraint، ولا عنصر)`, r.size[0] === 1280 && !r.sized && !r.wb && !r.tip && !r.btn && !r.log, r);
        const g = await p.evaluate(() => ({ asks: __gum.map(x => JSON.parse(x)), ok: __gumOk })); const A = g.asks[0] || {};
        check(`${tag}: getUserMedia مرة واحدة بطلب 0.9 بالحرف (1280×720 على 30، الكاميرا الخلفية)`, g.asks.length === 1 && g.ok === 1 && JSON.stringify(A) === JSON.stringify({ width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }, facingMode: { ideal: 'environment' } }), g);
      } else {
        const want = P === 'refuse' ? '1280x720' : '1920x1080'; await p.waitForFunction(w => `${cam.videoWidth}x${cam.videoHeight}` === w, want, { timeout: 8000 }).catch(() => { });
        check(`${tag}: الدقة اللي اتفتحت ${want}`, await size(p) === want, await size(p));
        await p.waitForFunction(() => __dn.cine.camq.applied?.W > 0, null, { timeout: 8000 }).catch(() => { }); // المقاس صح من أول الفتح، فبنستنى أول fit (بعد 400 مللي من الـtrack) قبل ما نقرا applied
        { const g = await p.evaluate(() => ({ asks: __gum.map(x => JSON.parse(x)), ok: __gumOk, sized: __applied.filter(a => /width/.test(a)), log: __dn.cine.camq.log.filter(e => e.what === 'opened').map(e => [e.asked, e.fell]), applied: __dn.cine.camq.applied })), A = g.asks[0] || {}, Z = g.asks.at(-1) || {};
          const big = A.width?.ideal === 1920 && A.height?.ideal === 1080 && A.frameRate?.ideal === 60 && A.frameRate?.min === 24;
          if (P === 'refuse') check(`${tag}: 1080 اترفضت وقت الفتح = رجعت 720 على 30 (getUserMedia نجح مرة واحدة، ولا applyConstraints بالمقاس)`, big && g.ok === 1 && Z.width?.ideal === 1280 && Z.frameRate?.ideal === 30 && !g.sized.length && g.log.at(-1)?.[1] === '1920x1080@60', g);
          else check(`${tag}: أول getUserMedia بيطلب 1920×1080 على 60 (q=2) ومرة واحدة، ومفيش تغيير مقاس بعد الفتح`, big && g.asks.length === 1 && g.ok === 1 && !g.sized.length && g.applied.open === true, g); }
        if (P !== 'refuse') { const fps = await p.evaluate(() => __dn.cine.camq.applied); check(`${tag}: 60 على q=2 وفريمات ثابتة`, fps.fps === 60 && fps.fixed === true, fps); }
        await p.waitForTimeout(2600); const lk = await p.evaluate(() => ({ lock: __dn.cine.camq.applied.lock, wb: __dn.cine.camq.t.getSettings().whiteBalanceMode, size: [cam.videoWidth, cam.videoHeight] }));
        check(`${tag}: قفل الأبيض بعد ثانيتين ${P === 'android' ? 'مقفول على الحرارة اللي كانت' : P === 'ios' ? 'مش متاح ومن غير ما يقع' : 'اترفض ومن غير ما يقع'}`, P === 'android' ? lk.lock === '4650K' && lk.wb === 'manual' : P === 'ios' ? lk.lock === 'none' : lk.lock === 'refused', lk);
        const seen = await p.evaluate(() => [__dn.eye.people.length, Math.round(__dn.eye.ms)]); check(`${tag}: العين لسه شايفة العروسة`, seen[0] === 1, seen);
        await p.tap('#labcam'); await p.waitForTimeout(700); const txt = await p.evaluate(() => document.getElementById('campanel')?.innerText || ''); check(`${tag}: شاشة «الكاميرا» فيها الدقة والإعدادات والإضاءة`, txt.includes(want.replace('x', '×')) && /توازن الأبيض/.test(txt) && /متوسط \d+ من 255/.test(txt), txt.split('\n').slice(0, 6).join(' | '));
        if (out && kind === 'chromium') await p.screenshot({ path: `${out}/camera-${P}.png` }); await p.tap('#campanel button');
        await p.evaluate(() => { window.__tone = .82; }); const dark = await p.waitForFunction(() => /ضلمة/.test(document.getElementById('camtip')?.textContent) && getComputedStyle(camtip).opacity === '1', null, { timeout: 6000 }).then(() => true, () => false); check(`${tag}: «المكان ضلمة»`, dark, await p.evaluate(() => __dn.cine.camq.light));
        await p.evaluate(() => { window.__tone = .65; window.__sun = true; }); const back = await p.waitForFunction(() => /وش الكاميرا/.test(document.getElementById('camtip')?.textContent), null, { timeout: 6000 }).then(() => true, () => false); check(`${tag}: «النور في وش الكاميرا، لِف»`, back, await p.evaluate(() => __dn.cine.camq.light));
        if (P === 'android') { const ev = await p.waitForFunction(() => __dn.cine.camq.applied.ev < 0, null, { timeout: 6000 }).then(() => true, () => false); check(`${tag}: تعويض تعريض خفيف في النور العالي`, ev, await p.evaluate(() => __dn.cine.camq.applied)); }
        await p.evaluate(() => { window.__tone = 0; window.__sun = false; }); const gone = await p.waitForFunction(() => document.getElementById('camtip') && getComputedStyle(document.getElementById('camtip')).opacity === '0', null, { timeout: 7000 }).then(() => true, () => false); check(`${tag}: الجملة بتختفي لما النور يتصلّح`, gone);
        if (P === 'ios') {
          await p.evaluate(() => { document.body.dataset.q = 0; }); await p.waitForFunction(() => cam.videoWidth === 1280, null, { timeout: 8000 }).catch(() => { }); check(`${tag}: q=0 بترجع 720 (الـ<video> القديم)`, await size(p) === '1280x720', await size(p));
          await p.evaluate(() => { document.body.dataset.q = 2; }); await p.waitForTimeout(3500); check(`${tag}: q=0 سقف لحد آخر الماتش (pace رفعها = تفضل 720)`, await size(p) === '1280x720', await size(p));
        }
        if (P === 'android') {
          await p.evaluate(() => { const c = __dn.cine.camq, T = c.tick.bind(c); c.tick = (n, d, q, o) => T(n, o ? .05 : d, q, o); }); const slow = await p.waitForFunction(() => cam.videoWidth === 1280, null, { timeout: 25000 }).then(() => true, () => false); check(`${tag}: الرسم تحت 30 = بتنزل 60←30 وبعدها 1080←720`, slow, await p.evaluate(() => __dn.cine.camq.log.filter(e => /slow|size/.test(e.what)).map(e => e.what + ' ' + (e.got || e.fps))));
          check(`${tag}: لحظة التغيير في الماتش متعلّمة (busyUntil)`, await p.evaluate(() => __dn.cine.camq.busyUntil > 0), await p.evaluate(() => __dn.cine.camq.busyUntil));
          await p.evaluate(() => { const c = __dn.cine.camq; delete c.tick; document.body.dataset.q = 2; }); await p.waitForTimeout(3500); check(`${tag}: بعد النزول q=2 مابترجّعش 1080 لحد آخر الماتش`, await size(p) === '1280x720', await size(p));
          // رجوع من الخلفية في نص الماتش (نفس revive بتاع visibilitychange، بـforce زي الصورة المتجمدة): بيفتح على السقف اللي نزل (720 على 30) مرة واحدة، من غير applyConstraints بالمقاس بعدها
          const n0 = await p.evaluate(() => ({ g: __gum.length, ok: __gumOk, s: __applied.filter(a => /width/.test(a)).length, t: cam.srcObject.getVideoTracks()[0].id }));
          await p.evaluate(() => __dn.cam.revive(true)); await p.waitForFunction(t => cam.srcObject?.getVideoTracks()[0]?.id !== t && cam.videoWidth > 0, n0.t, { timeout: 8000 }).catch(() => { }); await p.waitForTimeout(1500);
          const n1 = await p.evaluate(() => ({ g: __gum.length, ok: __gumOk, s: __applied.filter(a => /width/.test(a)).length, ask: JSON.parse(__gum.at(-1)), size: [cam.videoWidth, cam.videoHeight], live: cam.srcObject.getVideoTracks().map(t => t.readyState) }));
          check(`${tag}: الرجوع من الخلفية بيفتح مرة واحدة على 720 على 30 (السقف اللي نزل) ومن غير تغيير بعدها`, n1.g - n0.g === 1 && n1.ok - n0.ok === 1 && n1.s === n0.s && n1.ask.width?.ideal === 1280 && n1.ask.frameRate?.ideal === 30 && n1.size[0] === 1280 && n1.live.length === 1, { n0, n1 });
          await p.tap('#pause'); await p.tap('#quit'); await p.waitForFunction(() => __dn.S.screen === 'home'); await p.waitForTimeout(400); const un = await p.evaluate(() => __applied.filter(a => /whiteBalanceMode/.test(a)).at(-1)); check(`${tag}: الأبيض بيرجع أوتوماتيك بعد الخروج`, /continuous/.test(un), un);
        }
      }
      check(`${tag}: من غير errors`, !p.errs.length, p.errs);
    } catch (e) { check(tag, false, e.message.slice(0, 300)); } finally { await b.close(); }
  }
}

// كاميرا Chromium الوهمية من ملف: 1920×1080، وطلب 1280×720 بيتصغّر جوه مسار الكاميرا زي الموبايل
async function real(file, w = 1280, h = 720) {
  const b = await pw.chromium.launch({ channel: 'chromium', args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${file}`] });
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, permissions: ['camera'] }); await c.addInitScript(() => { try { localStorage.setItem('dn-warned', '1'); localStorage.setItem('dn-ui', JSON.stringify({ level: 'full' })); localStorage.setItem('dn-hints', 'all'); } catch { } }); return { b, c };
}
const DIR = process.env.CAMDIR || '/tmp/cam';
const ready = async (p, W) => { await p.waitForFunction(W => cam.videoWidth === W, W, { timeout: 30000 }).catch(async () => { throw new Error(`الكاميرا مافتحتش ${W}: ${await p.evaluate(() => cam.videoWidth)}`); }); await p.waitForFunction(() => __dn.eye.people.length > 0, null, { timeout: 30000 }).catch(() => { throw new Error('العين ماشافتش حد'); }); };
const setQ = (p, q) => p.evaluate(q => { const { r } = __dn.gun; document.body.dataset.q = q; r.setPixelRatio([1, 1.6, 2][q]); __dn.size(); }, q);

if (only.includes('same')) { // نفس الكادر الثابت، والعين لازم تطلّع نفس النتيجة على 720 و1080
  const res = {};
  for (const [k, q, W] of [['720', '', 1280], ['1080', '&cam2=hd', 1920]]) {
    const { b, c } = await real(`${DIR}/still.mjpeg`), p = await labPage(c, q); await setQ(p, 2); await ready(p, W);
    res[k] = await p.evaluate(async n => { const E = __dn.eye, L = []; let at = E.at; while (L.length < n) { await new Promise(r => setTimeout(r, 20)); if (E.at === at) continue; at = E.at; const m = E.map; L.push({ ms: E.ms, ci: E.ci, P: E.people.map(o => ({ x0: (m.sx + o.box[0] * m.k) / m.vw, y0: (m.sy + o.box[1] * m.k) / m.vh, x1: (m.sx + o.box[2] * m.k) / m.vw, y1: (m.sy + o.box[3] * m.k) / m.vh, t: o.torso * m.k / m.vh })).sort((a, b) => a.x0 - b.x0) }); } return L; }, 40);
    check(`same ${k}: من غير errors`, !p.errs.length, p.errs); await b.close();
  }
  // نقارن على نفس القصّة (ci) بس: العين بتلف على القصص لوحدها
  const by = L => { const g = {}; for (const r of L) (g[r.ci] ||= []).push(r); return g; }, A = by(res['720']), B = by(res['1080']); let worst = 0, nA = 0, nB = 0, cmp = [];
  for (const ci in A) { if (!B[ci]) continue; const n = L => L.map(r => r.P.length).sort((a, b) => a - b)[L.length >> 1]; const a = n(A[ci]), b2 = n(B[ci]); nA += a; nB += b2; const mean = (L, i, f) => { const v = L.filter(r => r.P.length > i).map(r => r.P[i][f]); return v.reduce((s, x) => s + x, 0) / Math.max(1, v.length); };
    for (let i = 0; i < Math.min(a, b2); i++) for (const f of ['x0', 'y0', 'x1', 'y1']) { const d = Math.abs(mean(A[ci], i, f) - mean(B[ci], i, f)); worst = Math.max(worst, d); } cmp.push({ ci, ناس_720: a, ناس_1080: b2 }); }
  check('same: نفس عدد الناس على كل قصّة', nA === nB && cmp.length > 0, cmp);
  check('same: مكان الناس نفسه (أكبر فرق أقل من 1.5% من الكادر)', worst < .015, { أكبر_فرق_من_الكادر: +(worst * 100).toFixed(2) + '%' });
  const med = L => { const v = L.map(r => r.ms).sort((a, b) => a - b); return Math.round(v[v.length >> 1]); }; console.log(JSON.stringify({ زمن_الكشف_الوسط: { '720': med(res['720']), '1080': med(res['1080']) } }));
}

if (only.includes('perf')) { // زمن الفريم والكشف: 720 (زي 0.9) قصاد 1080 (cam2=hd)، على q=0 وq=2، بالتبادل، وبإبطاء المعالج
  const slow = +(process.env.SLOW || 4), laps = +(process.env.LAPS || 3), secs = +(process.env.SECS || 6), R = {}, at = (a, k) => +a[Math.min(a.length - 1, Math.floor(a.length * k))].toFixed(1);
  for (let r = 0; r < laps; r++) for (const q of (process.env.QS || '2,1,0').split(',').map(Number)) for (const [k, qs, W] of r % 2 ? [['1080', '&cam2=hd', 1920], ['720', '', 1280]] : [['720', '', 1280], ['1080', '&cam2=hd', 1920]]) {
    const { b, c } = await real(`${DIR}/move.mjpeg`), p = await labPage(c, qs); if (W > 1280) await p.evaluate(() => { const c = __dn.cine.camq, g = c.goal.bind(c); c.goal = q => g(Math.max(q, 1)); }); /* q=0 بتفضل 720 في اللعبة: هنا بنجبر 1080 عشان نقيس تمنها */ await setQ(p, q); await ready(p, W); const s = await c.newCDPSession(p); await s.send('Emulation.setCPUThrottlingRate', { rate: slow }); await p.waitForTimeout(2000);
    await p.evaluate(() => { const raf = requestAnimationFrame.bind(window), r = __dn.gun.r, gl = r.getContext(), B = new Uint8Array(4), X = window.__t = { work: [], full: [], sync: false, raf }; window.requestAnimationFrame = f => raf(t => { const a = performance.now(); f(t); if (X.sync) { r.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, B); X.full.push(performance.now() - a); } else X.work.push(performance.now() - a); }); }); await p.waitForTimeout(300);
    const m = await p.evaluate(secs => new Promise(ok => { const X = window.__t, raf = X.raf; X.work.length = 0; const g = [], ms = [], f0 = performance.now(); let last = f0, n = 0, t = __dn.eye.at; (function f() { const now = performance.now(); g.push(now - last); last = now; if (__dn.eye.at !== t) { t = __dn.eye.at; n++; ms.push(__dn.eye.times.at(-1)); } now - f0 < secs * 1000 ? raf(f) : ok({ g, ms, det: n / secs, cine: __dn.cine.stats.ms, size: cam.videoWidth + 'x' + cam.videoHeight }); })(); }), secs);
    Object.assign(m, await p.evaluate(() => new Promise(ok => { const X = window.__t, work = X.work.slice(); X.sync = true; X.full.length = 0; setTimeout(() => ok({ work, full: X.full.slice(3) }), 2500); })));
    const e = R[`q${q} ${k}`] ||= { g: [], ms: [], det: [], work: [], full: [], size: new Set() }; e.g.push(...m.g); e.ms.push(...m.ms); e.det.push(m.det); e.work.push(...m.work); e.full.push(...m.full); e.size.add(m.size); if (p.errs.length) check(`perf q${q} ${k} من غير errors`, false, p.errs); await b.close();
  }
  for (const k of Object.keys(R).sort()) { const up = (a, b) => a - b, e = R[k], g = e.g.sort(up), ms = e.ms.sort(up), W = e.work.sort(up), F = e.full.sort(up); console.log(JSON.stringify({ k, slow, size: [...e.size].join(','), fps: +(1000 * g.length / g.reduce((a, b) => a + b, 0)).toFixed(1), p50: at(g, .5), p95: at(g, .95), work_p95: at(W, .95), full_p50: at(F, .5), full_p95: at(F, .95), over33_pct: +(g.filter(x => x > 33.4).length / g.length * 100).toFixed(2), detect_ms_p50: at(ms, .5), detect_ms_p95: at(ms, .95), detect_per_s: e.det.map(x => +x.toFixed(1)) })); }
}
console.log(bad ? `فشل ${bad}` : 'كله نجح'); process.exit(bad ? 1 : 0);
