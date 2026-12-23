// حدّة الكاميرا المعروضة (EYE_SPRINT 3-و، المصدر 2 و3 و4). محاكاة على الماك، مش موبايل.
//   node tests/camsharp.mjs http://127.0.0.1:8080   SCREENS=a,b,c,d  CAMS=720,1080,720hd  STATES=2,2c,1c,1,0  SCENE=bright,dark,darkn  PERF=b  OUT=فولدر
// STATES: الدرجة، وc = مع CAM2.crisp (حدّة الكاميرا على q=1، والتنضيف في الضلمة على q=2). PERF=<شاشة>: زمن الفريم على q=1 وq=1c بخنق ×4 و×6 (رقم زمني: الحمل يتكتب جنبه)
// الكاميرا الوهمية بترسم «مخطط» (خطوط رأسية بأدوار ثابتة من عرض المشهد) على لوحة 1920، وبعدين بتصغّرها لمقاس الكاميرا المطلوب (زي الحساس: 720 بيشوف تفاصيل أقل من 1080).
// لكل خانة: لقطة الشاشة بالبكسل الحقيقي (deviceScaleFactor)، ومتوسط الأعمدة في الشريط، وتباين كل مجموعة ÷ تباين المجموعة العريضة = MTF المعروض.
// الأدوار بوحدة «بكسل من مشهد عرضه 1920»: 2 = أدق خط 1080 يقدر يشيله، 3 = أدق خط 720 (1280) يقدر يشيله تقريبًا.
// low: نفس الدور 4 بتباين ±5 من 255 بس (نقشة قماش في نور قليل): بيقيس التنضيف (uClean) لوحده.
import { open } from './lib.mjs';
import { mkdirSync, writeFileSync } from 'fs';
const url = process.argv[2] || 'http://127.0.0.1:8080', out = process.env.OUT; if (out) mkdirSync(out, { recursive: true });
const SCR = { a: [844, 390, 3], b: [915, 412, 2.625], c: [740, 360, 2], d: [640, 360, 1.5] };
const screens = (process.env.SCREENS || 'a,b,c,d').split(','), cams = (process.env.CAMS || '720,1080').split(','), scenes = (process.env.SCENE || 'bright').split(','), extra = process.env.EXTRA || '';
export const P = [2, 2.5, 3, 4, 6, 8, 32], BAND = [.28, .40];

function cam([sc, MAXW]) {
  if (typeof MediaDevices === 'undefined') return;
  try { localStorage.setItem('dn-warned', '1'); localStorage.setItem('dn-primed-cam', '1'); localStorage.setItem('dn-primed-motion', '1'); localStorage.setItem('dn-tutor', '1'); } catch { }
  const [L, A] = sc.startsWith('dark') ? [30, 22] : [120, 70], NZ = sc === 'darkn' ? 6 : 0, P = [2, 2.5, 3, 4, 6, 8, 32], G = P.length + 1;
  // المشهد مرة واحدة على 1920×1080: خلفية، وشريط مجموعات، ومجموعة low (±5)
  const M = document.createElement('canvas'); M.width = 1920; M.height = 1080; const m = M.getContext('2d'); m.fillStyle = `rgb(${L},${L},${L})`; m.fillRect(0, 0, 1920, 1080);
  const y0 = .28 * 1080, y1 = .40 * 1080, slot = 1920 * .84 / G;
  const bars = (gi, per, amp) => { const x0 = 1920 * .08 + gi * slot + slot * .1, x1 = x0 + slot * .8; for (let x = x0; x < x1; x += per) { m.fillStyle = `rgb(${L + amp},${L + amp},${L + amp})`; m.fillRect(x, y0, per / 2, y1 - y0); m.fillStyle = `rgb(${L - amp},${L - amp},${L - amp})`; m.fillRect(x + per / 2, y0, per / 2, y1 - y0); } };
  P.forEach((per, i) => bars(i, per, A)); bars(P.length, 4, 5);
  window.__chart = { L, A };
  const caps = { width: { min: 1, max: MAXW }, height: { min: 1, max: MAXW * 9 / 16 }, frameRate: { min: 1, max: 60 }, exposureMode: ['continuous', 'manual'], exposureTime: { min: 1, max: 1000, step: 1 }, iso: { min: 50, max: 3200, step: 1 }, focusMode: ['continuous', 'manual'], whiteBalanceMode: ['continuous', 'manual'], exposureCompensation: { min: -2, max: 2, step: 1 / 3 } };
  window.__gum = [];
  MediaDevices.prototype.getUserMedia = async c => {
    const v = c.video || {}; window.__gum.push(JSON.stringify(v)); const cv = document.createElement('canvas'); cv.width = Math.min(MAXW, v.width?.ideal || 1280); cv.height = Math.min(MAXW * 9 / 16, v.height?.ideal || 720); const x = cv.getContext('2d');
    // darkn: نفس المشهد الضلمة + ضوضاء حساس (ISO عالي) مستقلة كل فريم، ±NZ تقريبًا (مجموع عشوائيين). 8 فريمات متجهّزة على مقاس الكاميرا، بتلف
    let FR = null; const build = () => { FR = { k: cv.width, f: [] }; for (let n = 0; n < 8; n++) { const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height; const ox = o.getContext('2d'); ox.imageSmoothingEnabled = true; ox.imageSmoothingQuality = 'high'; ox.drawImage(M, 0, 0, o.width, o.height); const id = ox.getImageData(0, 0, o.width, o.height), d = id.data; for (let i = 0; i < d.length; i += 4) { const e = (Math.random() + Math.random() - 1) * NZ * 1.2; d[i] += e; d[i + 1] += e; d[i + 2] += e; } ox.putImageData(id, 0, 0); FR.f.push(o); } };
    let fi = 0; const draw = () => { if (NZ) { if (FR?.k !== cv.width) build(); x.drawImage(FR.f[fi++ % 8], 0, 0); return; } x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(M, 0, 0, cv.width, cv.height); };
    const id = setInterval(draw, 33); draw(); const s = cv.captureStream(30), t = s.getVideoTracks()[0], stop = t.stop.bind(t); t.stop = () => { clearInterval(id); stop(); };
    const st = { frameRate: Math.min(60, v.frameRate?.ideal || 30), exposureMode: 'continuous', exposureTime: 333, iso: 400, focusMode: 'continuous', whiteBalanceMode: 'continuous' };
    t.getCapabilities = () => caps; t.getSettings = () => ({ ...st, width: cv.width, height: cv.height });
    t.applyConstraints = async c => { (window.__applied ||= []).push(JSON.stringify(c)); if (c.width) { cv.width = Math.min(MAXW, c.width.ideal); cv.height = Math.min(MAXW * 9 / 16, c.height.ideal); draw(); st.frameRate = Math.min(60, c.frameRate?.ideal || 30); } for (const a of c.advanced || []) Object.assign(st, a); };
    return s;
  };
}

// ثبات الفريم (مراجعة e/cam): لقطتين ورا بعض بفرق ~150 مللي على مشهد ثابت بضوضاء. في حتة مسطّحة (تحت المخطط): px = متوسط |فرق| لكل بكسل، وblk = متوسط |فرق| متوسطات مربعات 8×8 (رعشة الحبيبات الكبيرة اللي بتبان)
async function flick(p, a, b, w, h, dpr) {
  return p.evaluate(async ({ a, b, w, h, dpr }) => {
    const rd = async s => { const m = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob()), c = new OffscreenCanvas(m.width, m.height), x = c.getContext('2d'); x.drawImage(m, 0, 0); return { d: x.getImageData(0, 0, m.width, m.height).data, W: m.width }; };
    const A = await rd(a), B = await rd(b), W = A.W, Y = (d, i) => .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2];
    const v = document.getElementById('cam'), vw = v.videoWidth, vh = v.videoHeight, f = Math.max(w / vw, h / vh) * (__dn.cine.zoom || 1), sx = u => (w / 2 + (u - .5) * vw * f) * dpr, sy = u => (h / 2 + (u - .5) * vh * f) * dpr;
    const x0 = Math.max(0, Math.round(sx(.15))), x1 = Math.min(w * dpr, Math.round(sx(.85))), y0 = Math.round(sy(.5)), y1 = Math.min(h * dpr - 8, Math.round(sy(.8)));
    let px = 0, n = 0, blk = 0, nb = 0, mean = 0;
    for (let y = y0; y + 8 <= y1; y += 8) for (let x = x0; x + 8 <= x1; x += 8) { let sa = 0, sb = 0; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const k = ((y + j) * W + x + i) * 4, ya = Y(A.d, k), yb = Y(B.d, k); sa += ya; sb += yb; px += Math.abs(ya - yb); n++; } blk += Math.abs(sa - sb) / 64; nb++; mean += sa / 64; }
    return { px: +(px / n).toFixed(2), blk: +(blk / nb).toFixed(2), mean: Math.round(mean / nb) };
  }, { a: a.toString('base64'), b: b.toString('base64'), w, h, dpr });
}

// الصورة (PNG) ← متوسط الأعمدة في الشريط، وتباين كل مجموعة. بيتحسب في الصفحة (فك PNG من غير مكتبة)
async function measure(p, png, w, h, dpr) {
  return p.evaluate(async ({ b64, w, h, dpr, P, BAND }) => {
    const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()), W = bmp.width, H = bmp.height, c = new OffscreenCanvas(W, H), x = c.getContext('2d'); x.drawImage(bmp, 0, 0); const d = x.getImageData(0, 0, W, H).data;
    const v = document.getElementById('cam'), vw = v.videoWidth, vh = v.videoHeight, f = Math.max(w / vw, h / vh) * (__dn.cine.zoom || 1), sx = u => (w / 2 + (u - .5) * vw * f) * dpr, sy = u => (h / 2 + (u - .5) * vh * f) * dpr;
    const ya = Math.round(sy(BAND[0] + .02)), yb = Math.round(sy(BAND[1] - .02)), G = P.length + 1, slot = .84 / G, res = {};
    const Y = (i) => .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2];
    for (let gi = 0; gi < G; gi++) {
      const xa = Math.round(sx(.08 + gi * slot + slot * .2)), xb = Math.round(sx(.08 + gi * slot + slot * .8)), col = [];
      for (let X = xa; X < xb; X++) { let s = 0; for (let yy = ya; yy < yb; yy++) s += Y((yy * W + X) * 4); col.push(s / (yb - ya)); }
      const sorted = [...col].sort((a, b) => a - b), lo = sorted[Math.floor(sorted.length * .1)], hi = sorted[Math.floor(sorted.length * .9)];
      // Laplacian: متوسط |2y - يمين - شمال| على الأعمدة، حدّة خام
      let lap = 0; for (let i = 1; i < col.length - 1; i++) lap += Math.abs(2 * col[i] - col[i - 1] - col[i + 1]); lap /= Math.max(1, col.length - 2);
      res[gi < P.length ? 'p' + P[gi] : 'low'] = { c: (hi - lo) / Math.max(1, hi + lo), amp: +(hi - lo).toFixed(1), lap: +lap.toFixed(2) };
    }
    return { res, vw, vh, f: +f.toFixed(4), shown: Math.round(vw * f * dpr), buf: __dn.cine.r.getPixelRatio(), mode: __dn.cine.mode, q: document.body.dataset.q, phys: [W, H] };
  }, { b64: png.toString('base64'), w, h, dpr, P, BAND });
}

let bad0 = 0; const rows = [], perfOn = process.env.PERF || '', states = (process.env.STATES || '2,1c,1,0').split(','); // من فوق لتحت: الكاميرا بتنزل 720 مع q=0 (CamTune: السلّم بينزل بس في الماتش)، زي اللعبة
// الحالات في نفس الصفحة: الدرجة بـpc.pin، وcrisp بيتقلب في الموديول نفسه (CAM2 object واحد). 1c = q=1 مع CAM2.crisp
// الحالة: رقم الدرجة + حروف: c = CAM2.crisp (حدّة)، t = CAM2.crisp = 'texel' (دقة 1÷f وقراية texel)، p = دقة q=1 بتاعة pace لما تنزل (1.2 بدل 1.6)
const setState = (p, st) => p.evaluate(async st => { const m = await import('/js/camera.js'); m.CAM2.crisp = st.includes('t') ? 'texel' : st.includes('c'); const pc = __dn.pc, q = +st[0]; pc.PX = st.includes('p') ? 1.5 : Math.min(devicePixelRatio, 2); pc.pin(q); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); if (!st.includes('t')) pc.apply({ q, px: pc.px(q) }); }, st);
const isC = st => /[ct]/.test(st), base = st => st.replace(/[ct]/g, '');
for (const sc of scenes) for (const s of screens) for (const camRes of cams) {
  const [w, h, dpr] = SCR[s], { b, c } = await open('chromium', { w, h, dpr }); await c.addInitScript(cam, [sc, camRes === '1080' ? 1920 : 1280]);
  try {
    const p = await c.newPage(); p.setDefaultTimeout(60000); const q2 = (camRes === '720' ? '' : '&cam2=hd') + extra;
    await p.goto(`${url}/?debug${q2}`); await p.waitForFunction(() => window.__dn); await p.evaluate(() => { __dn.pc.off = true; });
    if (await p.locator('#go-set').count()) await p.tap('#go-set'); await p.tap('#go-lab'); await p.waitForFunction(() => __dn.S.mode === 'lab', null, { timeout: 20000 }).catch(() => { });
    await p.waitForFunction(r => document.getElementById('cam').videoHeight === r, camRes === '1080' ? 1080 : 720, { timeout: 15000 }).catch(() => { });
    for (const st of states) {
      const q = +st[0]; await setState(p, st);
      await p.waitForFunction(q => q === 0 ? document.body.dataset.q === '0' : __dn.cine.mode === q && __dn.cine.show >= 1, q, { timeout: 15000 }).catch(() => { });
      await p.waitForTimeout(1800); // التعريض والأبيض (room.js) يهدوا، والظهور يخلص
      const png = await p.screenshot(), m = await measure(p, png, w, h, dpr), ref = m.res.p32.c;
      const mtf = Object.fromEntries(Object.entries(m.res).map(([k, v]) => [k, +(v.c / ref).toFixed(3)]));
      const ex = await p.evaluate(() => ({ R: { dark: +__dn.cine.room.dark.toFixed(2), gain: +__dn.cine.room.gain.toFixed(2) }, px: +__dn.cine.r.getPixelRatio().toFixed(4), bufW: __dn.cine.r.domElement.width }));
      const row = { scene: sc, screen: `${w}x${h}@${dpr}`, cam: `${m.vw}x${m.vh}${camRes === '720hd' ? '+hd' : ''}`, q, st, mode: m.mode, bufPx: m.buf, camPxPerScreenPx: +(1 / (m.f * dpr)).toFixed(3), camPxPerBufPx: m.mode ? +(1 / (m.f * m.buf)).toFixed(3) : null, mtf, lowAmp: m.res.low.amp, ...ex };
      if (sc === 'darkn') { await p.waitForTimeout(150); row.flick = await flick(p, png, await p.screenshot(), w, h, dpr); }
      rows.push(row); console.log(JSON.stringify(row));
      if (out) writeFileSync(`${out}/${sc}-${s}-${camRes}-q${st}.png`, png);
      if (perfOn === s && camRes === '720' && sc === scenes[0] && st === states[states.length - 1]) { // شغل الفريم بالتبادل (A B C A B C ...) بخنق ×6: الفرق بين الحالات ≤ 0.5 مللي
        const PS = (process.env.PERFST || '1,1t,1c').split(','), W = {}, cdp = await c.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
        for (let rep = 0; rep < 4; rep++) for (const ps of PS) { await setState(p, ps); await p.waitForTimeout(1200);
          const f = await p.evaluate(() => new Promise(r => { const d = [], w = []; let t = performance.now(); const k = n => { d.push(n - t); t = n; w.push(__dn.cine.stats.ms); if (d.length < 90) requestAnimationFrame(k); else r({ d, w }); }; requestAnimationFrame(k); }));
          (W[ps] ||= { work: [], frame: [] }).work.push(...f.w); W[ps].frame.push(...f.d); }
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        const q = (a, k) => { const b = [...a].sort((x, y) => x - y); return +b[Math.floor(b.length * k)].toFixed(2); }, m = a => +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2);
        for (const ps of PS) { const pr = { perf: `${s} ${camRes} q${ps} x6 alt`, work: m(W[ps].work), workP95: q(W[ps].work, .95), p50: q(W[ps].frame, .5), p95: q(W[ps].frame, .95), dWork: +(m(W[ps].work) - m(W[PS[0]].work)).toFixed(2) }; rows.push(pr); console.log(JSON.stringify(pr)); if (ps !== PS[0]) { const ok = pr.dWork <= .5; if (!ok) bad0++; console.log(ok ? 'OK  ' : 'FAIL', `شغل الفريم q${ps} − q${PS[0]} بخنق ×6: ${pr.dWork} مللي (≤ 0.5)`); } }
      }
    }
  } catch (e) { console.log('ERR', sc, s, camRes, e.message.split('\n')[0]); }
  finally { await b.close(); }
}
if (out) writeFileSync(`${out}/rows${extra ? '-x' : ''}.json`, JSON.stringify(rows, null, 1));
// البوابة: الكاميرا المرسومة جوه #gl (q=1 وq=2) ماتبقاش أنعم من الـ<video> الأصلي (q=0) على نفس الشاشة والكاميرا: MTF عند دور 4 و6 ≥ 90% منه
let bad = bad0; for (const r of rows) { if (r.q !== 1 && r.q !== 2 || !r.mtf) continue; const info = !isC(r.st); /* من غير crisp = «قبل» (0.9.2): بيتطبع ومابيتحسبش */ const z = rows.find(o => o.q === 0 && o.mtf && o.scene === r.scene && o.screen === r.screen && o.cam === r.cam) || rows.find(o => o.q === 0 && o.mtf && o.scene === r.scene && o.screen === r.screen && o.cam.startsWith('1280x720')); if (!z) continue;
  for (const k of ['p4', 'p6']) { const ok = r.mtf[k] >= z.mtf[k] * .9; if (!ok && !info) bad++; console.log(info ? (ok ? 'INFO ok  ' : 'INFO قبل') : ok ? 'OK  ' : 'FAIL', `${r.scene} ${r.screen} ${r.cam} q${r.q} ${k}: ${r.mtf[k]} قصاد q0 ${z.mtf[k]}`); } }
// ثبات الفريم: crisp مايرعشش أكتر من الأكبر بين (نفس الدرجة من غيره، والكاميرا الخام q0) بأكتر من 15%. من غير crisp التنضيف بيمسح الضوضاء والتفاصيل مع بعض (MTF دور 4 = 0.2 في الضلمة)، فالمرجع العادل هو الكاميرا نفسها
for (const r of rows) { if (!r.flick || !isC(r.st)) continue; const same = o => o.flick && o.scene === r.scene && o.screen === r.screen && o.cam === r.cam, z = rows.find(o => same(o) && o.st === base(r.st)), z0 = rows.find(o => same(o) && o.q === 0) || rows.find(o => o.flick && o.q === 0 && o.scene === r.scene && o.screen === r.screen); if (!z && !z0) continue;
  for (const k of ['px', 'blk']) { const ref = Math.max(z?.flick[k] ?? 0, z0?.flick[k] ?? 0), ok = r.flick[k] <= ref * 1.15 + .1; if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', `رعشة ${r.screen} ${r.cam} q${r.st} ${k}: ${r.flick[k]} قصاد ${z?.st} ${z?.flick[k]} وq0 ${z0?.flick[k]}`); } }
console.log(bad ? `FAIL ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
