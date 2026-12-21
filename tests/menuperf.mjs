// أداء القوايم (MENU_PLAN قسم 2 و7): السلاح 3D بيلف في الرئيسية واختيار السلاح، واللوبي، والرسم بيقف لما الماتش يبدأ ولما الصفحة تتخبّى.
// node tests/menuperf.mjs [url]     KIND=webkit: الأرقام للعلم بس (من غير تبطيء)     SLOW=4     DPR=2     SECS=10     WARM=3     ONLY=home,loadout,lobby
// «عالي» = Pace.level 0 مثبّت. «خفيف» = Pace.level 2 مثبّت (نص الفريمات وبدون انعكاس، وده اللي الكود بيعمله على الموبايل البطيء: js/ui/pace.js). «تلقائي» = Pace على طبيعته.
// الأرقام: raf = كادرات requestAnimationFrame في الثانية، drawn = كادرات السلاح اللي اترسمت فعلًا (armory.drawn)، p95 لزمن الكادر، وفوق33 نسبة الكادرات اللي زمنها أكبر من 33ms.
// النجاح زي الخطة: عالي drawn >= 60 أو خفيف drawn >= 30 (تسامح 2 كادر في الثانية لتذبذب الساعة)، والرسم بيقف. الصوت مكتوم والكاميرا وهمية. كله محاكاة على الماك.
import { open, quit } from './lib.mjs';
import { PeerServer } from 'peer';
const KIND = process.env.KIND || 'chromium', SLOW = KIND === 'webkit' ? 1 : +(process.env.SLOW || 4), DPR = +(process.env.DPR || 2), SECS = +(process.env.SECS || 10), WARM = +(process.env.WARM || 3), PORT = +(process.env.PORT || 9231);
const base = process.argv[2] || 'http://127.0.0.1:8080', ONLY = (process.env.ONLY || 'home,loadout,lobby').split(','), TOL = 2;
let bad = 0; const ok = (c, m, v) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', m, v === undefined ? '' : JSON.stringify(v)); return c; };
const errs = [], sleep = ms => new Promise(r => setTimeout(r, ms)), f1 = x => +x.toFixed(1);
const sv = PeerServer({ port: PORT, path: '/', host: '127.0.0.1' });

// عدّاد WebGL contexts: كل canvas بيعمل webgl مرة واحدة بيتعدّ
function ctxCount() {
  const g = HTMLCanvasElement.prototype.getContext, seen = new WeakSet(); window.__gl = 0;
  HTMLCanvasElement.prototype.getContext = function (k, ...a) { const c = g.call(this, k, ...a); if (c && /webgl/.test(k) && !seen.has(this)) { seen.add(this); window.__gl++; } return c; };
}
async function page(extra = '') {
  const { b, c } = await open(KIND, { w: 844, h: 390, dpr: DPR }); await c.addInitScript(ctxCount); await c.addInitScript(() => { try { localStorage.setItem('dn-nick', 'سلمى'); } catch { } }); const p = await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', e => errs.push(e.message));
  await p.goto(`${base}/?debug&ps=127.0.0.1:${PORT}${extra}`); await p.waitForFunction(() => window.__dn && document.documentElement.classList.contains('ready') && __dn.ui.armory.cur?.t === 1, null, { timeout: 90000 }).catch(() => { }); return { b, c, p };
}
const gun3d = p => p.waitForFunction(() => document.body.classList.contains('gun3d') && __dn.ui.armory.cur?.t === 1, null, { timeout: 60000 });
// معايرة: حلقة JS ثابتة قبل وبعد التبطيء، عشان نتأكد إن الـ4x اشتغلت فعلًا
const spin = p => p.evaluate(() => { const t = performance.now(); let x = 0; for (let i = 0; i < 3e7; i++) x += i % 7; return performance.now() - t; });
async function throttle(c, p, rate) { if (KIND === 'webkit') return null; const before = await spin(p), s = await c.newCDPSession(p); await s.send('Emulation.setCPUThrottlingRate', { rate }); await s.send('Performance.enable'); const after = await spin(p); console.log(`NUM تبطيء ${rate}x: حلقة ثابتة ${f1(before)}ms -> ${f1(after)}ms (x${f1(after / before)})`); return s; }
const metrics = async s => !s ? {} : Object.fromEntries((await s.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));

// مرحلة التثبيت: high/light/auto
const PIN = (p, mode) => p.evaluate(m => { const a = __dn.ui.armory; if (m === 'auto') return; a.pace.step = () => true; a.pace.level = m === 'light' ? 2 : 0; a.dirty = true; }, mode);

// يقيس SECS ثانية بعد WARM تسخين. drive: دالة بتشتغل في نفس الوقت (سحب الصباع)
async function measure(c, p, s, drive) {
  await p.waitForTimeout(WARM * 1000); const m0 = await metrics(s), t0 = Date.now();
  const run = p.evaluate(secs => new Promise(done => {
    const a = __dn.ui.armory, r = __dn.ui.armory.r, g = [], d0 = a.drawn, y0 = a.yaw, f0 = r.info.render.frame; let js = 0, n = 0, rj = 0, yl = y0, turn2 = 0; const fr = a.frame.bind(a), rr = r.render.bind(r);
    a.frame = (...x) => { const t = performance.now(); const v = fr(...x); js += performance.now() - t; return v; }; r.render = (...x) => { const t = performance.now(); rr(...x); rj += performance.now() - t; n++; };
    let last = performance.now(); const T = last; (function f() { const now = performance.now(); turn2 += Math.abs(a.yaw - yl); yl = a.yaw; g.push(now - last); last = now; now - T < secs * 1000 ? requestAnimationFrame(f) : (a.frame = fr, r.render = rr, done({ g, dt: now - T, drawn: a.drawn - d0, yaw: turn2, level: a.pace.level, js, rj, renders: n, frames: r.info.render.frame - f0 })); })();
  }), SECS);
  if (drive) await drive(SECS * 1000); const o = await run, m1 = await metrics(s), g = o.g.slice(1).sort((x, y) => x - y), sec = o.dt / 1000;
  const d = k => (m1[k] - m0[k]) / sec * 100 || 0;   // نسبة من وقت الحائط
  return { raf: f1(g.length / sec), drawn: f1(o.drawn / sec), p95: f1(g[Math.floor(g.length * .95)]), p50: f1(g[g.length >> 1]), over33: f1(g.filter(x => x > 33.4).length / g.length * 100), level: o.level, yaw: f1(o.yaw),
    cpu: { task: f1(d('TaskDuration')), script: f1(d('ScriptDuration')), layout: f1(d('LayoutDuration')), style: f1(d('RecalcStyleDuration')), armoryFrameJs_ms: f1(o.js / Math.max(1, o.drawn)), renderCall_ms: f1(o.rj / Math.max(1, o.renders)) } };
}
// سحب بالصباع ورايح جاي على العنصر (لمس حقيقي عن طريق CDP)
const swipe = (p, c, sel) => KIND === 'webkit' ? null : async ms => {
  const s = await c.newCDPSession(p), r = await p.evaluate(sel => { const b = document.querySelector(sel).getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height * .45, w: b.width }; }, sel), T = Date.now() + ms, tp = (type, x) => s.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: r.y, id: 1 }] }); let dir = 1;
  while (Date.now() < T) { let x = r.x - dir * 80; await tp('touchStart', x); for (let i = 0; i < 14 && Date.now() < T; i++) { x += dir * 12; await tp('touchMove', x); await sleep(16); } await tp('touchEnd'); await sleep(120); dir = -dir; }
};
const fmt = (n, k, m) => console.log(`NUM ${n.padEnd(8)} ${k.padEnd(6)} raf=${m.raf} drawn=${m.drawn} p50=${m.p50}ms p95=${m.p95}ms over33=${m.over33}% level=${m.level}${m.yaw ? ' turn=' + m.yaw : ''} | cpu% task=${m.cpu.task} js=${m.cpu.script} layout=${m.cpu.layout} style=${m.cpu.style} frameJs=${m.cpu.armoryFrameJs_ms}ms renderCall=${m.cpu.renderCall_ms}ms`);
const table = {};

// ---------- 1) الرئيسية واختيار السلاح ----------
for (const scr of ONLY.filter(x => x !== 'lobby')) for (const mode of ['high', 'light', 'auto', ...KIND === 'webkit' ? [] : ['drag-high', 'drag-light']]) {
  const drag = mode.startsWith('drag'), k = drag ? mode.slice(5) : mode, { b, c, p } = await page();
  if (scr === 'loadout') { await p.evaluate(() => __dn.ui.loadout.open('main')); }
  await gun3d(p).catch(() => ok(false, `${scr}: السلاح 3D ما ظهرش`)); const s = await throttle(c, p, SLOW); await PIN(p, k);
  const m = await measure(c, p, s, drag ? swipe(p, c, scr === 'home' ? '#show' : '#ld-stage') : null); (table[scr] ||= {})[mode] = m; fmt(scr, mode, m);
  if (drag) ok(m.yaw > SECS / 3, `${scr} ${mode}: السلاح لفّ فعلًا مع السحب`, m.yaw);
  await b.close();
}
// شروط الخطة
if (KIND !== 'webkit') for (const scr in table) {
  const T = table[scr], hi = T.high.drawn >= 60 - TOL, lo = T.light.drawn >= 30 - TOL;
  ok(hi || lo, `${scr}: عالي >= 60 أو خفيف >= 30`, { high: T.high.drawn, light: T.light.drawn, high_raf: T.high.raf, light_raf: T.light.raf });
  ok(T.light.raf >= 30 - TOL, `${scr}: الصفحة نفسها (raf) في الخفيف >= 30`, T.light.raf); if (T['drag-light']) ok(T['drag-light'].drawn >= 30 - TOL, `${scr}: وإنت بتلف بالصباع في الخفيف >= 30`, T['drag-light'].drawn);
}

// ---------- 2) اللوبي (مفيش رسم 3D فيه: الكانفاس بيتمسح بس) ----------
if (ONLY.includes('lobby')) {
  const { b, c, p } = await page(); await p.tap('#go-duel'); await p.tap('#mk'); await p.waitForFunction(() => __dn.room?.list?.length === 1 && __dn.S.screen === 'lobby'); const s = await throttle(c, p, SLOW);
  const d0 = await p.evaluate(() => ({ drawn: __dn.ui.armory.drawn, cur: !!__dn.ui.armory.cur })); const m = await measure(c, p, s); fmt('lobby', 'n/a', m); table.lobby = m;
  const d1 = await p.evaluate(() => ({ drawn: __dn.ui.armory.drawn, cur: !!__dn.ui.armory.cur }));
  ok(d1.drawn === d0.drawn && !d1.cur, 'اللوبي: مفيش سلاح 3D بيترسم ولا موديل في الذاكرة', { d0, d1 }); if (KIND !== 'webkit') ok(m.raf >= 30 - TOL && m.drawn === 0, 'اللوبي: الصفحة >= 30 raf', m.raf); await b.close();
}

// ---------- 3) الرسم بيقف ----------
// ctx: عدد WebGL contexts اتعملوا. armory.drawn و armory.cur و renderer.info.render.frame. ساكن الصفحة 1.5 ثانية
const probe = (p, ms = 1500) => p.evaluate(async ms => { const a = __dn.ui.armory, r = a.r, d0 = a.drawn, f0 = r.info.render.frame, gl = window.__gl; await new Promise(k => setTimeout(k, ms)); return { drawn: a.drawn - d0, cur: !!a.cur, env: Object.keys(a.env).length, frames: r.info.render.frame - f0, gl, gl1: window.__gl, lost: r.getContext().isContextLost(), screen: __dn.S.screen }; }, ms);
if (ONLY.includes('stop') || process.env.STOP !== '0') {
  // أ) تدريب solo
  { const { b, c, p } = await page(); await gun3d(p); const home0 = await probe(p, 800); ok(home0.drawn > 20, 'الرئيسية: السلاح بيترسم قبل ما نبدأ', home0);
    await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.screen === 'hud' && __dn.S.mode === 'solo'); await p.waitForTimeout(600); const solo = await probe(p); ok(solo.drawn === 0 && !solo.cur && solo.env === 0, 'solo: رسم القوايم واقف والذاكرة اتنضّفت', solo);
    await quit(p); await p.waitForFunction(() => __dn.S.screen === 'home'); await gun3d(p).catch(() => { }); const back = await probe(p); ok(back.drawn > 20 && back.cur, 'solo ← الرئيسية: رجع يرسم', back); ok(back.gl1 === home0.gl1 && !back.lost, 'solo ← الرئيسية: مفيش WebGL context زيادة', { before: home0.gl1, after: back.gl1 }); await b.close(); }
  // ب) ماتش في غرفة
  { const { b, c, p } = await page(); await gun3d(p); const g0 = (await probe(p, 200)).gl1; await p.tap('#go-duel'); await p.tap('#mk'); await p.waitForFunction(() => __dn.room?.list?.length === 1 && __dn.S.screen === 'lobby');
    const lob = await probe(p, 800); ok(lob.drawn === 0 && !lob.cur, 'اللوبي: رسم القوايم واقف', lob);
    await p.evaluate(() => { const r = __dn.room; r.add('p1', 'كريم'); r.players.p1.gun = 'kaser'; r.handle('host', { t: 'start' }); }); await p.waitForFunction(() => __dn.S.screen === 'hud' && __dn.S.mode === 'duel'); await p.waitForTimeout(600);
    const duel = await probe(p); ok(duel.drawn === 0 && !duel.cur && duel.env === 0, 'ماتش الغرفة: رسم القوايم واقف والذاكرة اتنضّفت', duel);
    await quit(p); await p.waitForFunction(() => __dn.S.screen === 'home'); await gun3d(p).catch(() => { }); const back = await probe(p); ok(back.drawn > 20 && back.cur, 'ماتش ← الرئيسية: رجع يرسم', back); ok(back.gl1 === g0 && !back.lost, 'ماتش ← الرئيسية: مفيش WebGL context زيادة', { before: g0, after: back.gl1 }); await b.close(); }
  // ج) الصفحة اتخبّت: (1) visibilitychange مزيّف، (2) تاب تاني اتفتح فوقها (حقيقي)
  for (const scr of ['home', 'loadout']) { const { b, c, p } = await page(); if (scr === 'loadout') await p.evaluate(() => __dn.ui.loadout.open('main')); await gun3d(p); const vis0 = await probe(p, 600); ok(vis0.drawn > 10, `${scr}: بيرسم وهو باين`, vis0);
    const q = await c.newPage(); await q.goto('about:blank'); await q.bringToFront(); await p.waitForTimeout(400); const real = await probe(p, 1500), st = await p.evaluate(() => document.visibilityState); console.log('NUM', scr, 'تاب تاني فوقها: visibilityState =', st, 'drawn =', real.drawn);
    if (st === 'hidden') ok(real.drawn === 0, `${scr}: حقيقي: الصفحة مخبّية والرسم بيقف`, real); else console.log('NOTE ', scr, 'headless مابيخبّيش التاب: visibilityState فضل', st, '(ما اتقاسش حقيقي)');
    await q.close(); await p.bringToFront();
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(300); const fake = await probe(p, 1500);
    // مفيش فحص صريح لـdocument.hidden في الكود: الوقوف بيعتمد على إن المتصفح بيوقف requestAnimationFrame للتاب المخبّي. فده ملاحظة مش شرط، والحقيقي محتاج موبايل
    console.log(fake.drawn === 0 ? 'OK   ' : 'NOTE ', `${scr}: visibilitychange=hidden مزيّف (من غير ما rAF يقف): drawn=${fake.drawn} في 1.5 ثانية. الكود مافيهوش فحص document.hidden وبيعتمد على المتصفح`);
    await p.evaluate(() => { delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); }); const again = await probe(p, 800); ok(again.drawn > 5, `${scr}: رجع باين: رجع يرسم`, again); await b.close(); }
}
console.log(errs.length ? 'خطأ صفحة: ' + errs.slice(0, 5).join(' | ') : 'مفيش أخطاء صفحة'); console.log(JSON.stringify(table)); console.log(bad ? `FAIL: ${bad}` : 'OK: كل الشروط'); sv.close?.(); process.exit(bad ? 1 : 0);
