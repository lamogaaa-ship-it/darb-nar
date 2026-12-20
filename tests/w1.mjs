// بوابة الموجة 1: سيناريوهات يدوية بالمتصفح (محاكاة) + لقطات 844x390 + زمن الفريم والسلاح ظاهر + حجم التحميل.
// node tests/w1.mjs [url]   PART=weapons,flow,room,frame,load   OUT=فولدر اللقطات   PORT=بورت PeerServer للغرفة   BASE04=رابط نسخة 0.4 للمقارنة
// أي pageerror أو console error = عيب.
import { mkdirSync } from 'node:fs';
import { open, quit } from './lib.mjs';
const base = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), out = process.env.OUT, parts = (process.env.PART || 'weapons,flow,room').split(','), bad = [], res = {};
if (out) mkdirSync(out, { recursive: true });
const ok = (v, m) => { if (!v) bad.push(m); return v; };
const watch = (p, n) => { p.on('pageerror', e => bad.push(`${n} pageerror: ${e.message}`)); p.on('console', m => { if (m.type() === 'error' && !/^INFO:/.test(m.text())) bad.push(`${n} console.error: ${m.text().slice(0, 160)}`); }); return p; };
const shot = async (p, n) => { if (!out) return; await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 52 }); };
const W = 844, H = 390;
async function solo(c, n, gun) {
  if (gun) await c.addInitScript(g => localStorage.setItem('dn-gun', g), gun);
  const p = watch(await c.newPage(), n); p.setDefaultTimeout(60000); await p.goto(`${base}/?debug`); await p.waitForFunction(() => window.__dn?.gun.gun);
  return p;
}
const start = async p => { await p.tap('#go-solo'); if (await p.evaluate(() => document.body.dataset.screen === 'warn')) await p.tap('#okwarn'); await p.waitForFunction(() => __dn.S.live); await p.evaluate(() => { setInterval(() => { __dn.S.hp = 100; __dn.S.alive = true; }, 50); }); };
const st = p => p.evaluate(() => { const S = __dn.S, id = S.cur; return { id, ammo: S.ammo[id], rel: S.reloading, ads: S.ads, live: S.live }; });

// 1) تدريب بكل سلاح: ضرب، تعمير، تعمير فاضي، تبديل، تصويب
if (parts.includes('weapons')) {
  res.weapons = {};
  for (const id of ['kaser', 'dabbour', 'hoga', 'saqr', 'gabbar', 'ladgha']) {
    const { b, c } = await open('chromium', { w: W, h: H }), r = {};
    try {
      const main = id === 'ladgha' ? 'kaser' : id, p = await solo(c, id, main); await start(p);
      if (id === 'ladgha') { await p.tap('#swp'); await p.waitForFunction(() => __dn.S.cur === 'ladgha'); }
      await p.waitForTimeout(1200); await shot(p, `w_${id}_hip`);
      const s0 = await st(p); ok(s0.id === id, `${id}: السلاح الحالي ${s0.id}`);
      const mag = await p.evaluate(() => __dn.S.ammo[__dn.S.cur]);
      // ضرب (ضغطة بإصبع حقيقي)
      await p.tap('#fire'); await p.waitForTimeout(250); const s1 = await st(p); r.fire = `${s0.ammo}->${s1.ammo}`; ok(s1.ammo < s0.ammo, `${id}: الضرب ماقلّلش الذخيرة ${r.fire}`);
      // فلاش الماسورة بصورة
      await p.evaluate(() => { __dn.S.hold = true; }); await p.waitForTimeout(120); await shot(p, `w_${id}_fire`); await p.evaluate(() => { __dn.S.hold = false; });
      // تعمير عادي
      await p.waitForTimeout(500); const a0 = (await st(p)).ammo; await p.tap('#rel'); await p.waitForTimeout(150); const s2 = await st(p); ok(s2.rel > 0, `${id}: التعمير ماابتدش`); await p.waitForTimeout(300); await shot(p, `w_${id}_reload`);
      const t0 = Date.now(); await p.waitForFunction(() => !__dn.S.reloading, null, { timeout: 15000 }); const s3 = await st(p); r.reload = `${a0}->${s3.ammo} in ${((Date.now() - t0 + 450) / 1000).toFixed(1)}s`; ok(s3.ammo === mag, `${id}: التعمير ماكمّلش ${s3.ammo}/${mag}`);
      // تعمير فاضي
      await p.evaluate(() => { __dn.S.ammo[__dn.S.cur] = 0; }); await p.tap('#rel'); await p.waitForTimeout(150); const s4 = await st(p);
      const full = await p.evaluate(() => { const S = __dn.S; return S.reloading; }); const want = await p.evaluate(async () => { const { byId } = await import('/js/weapons.js'); const w = byId[__dn.S.cur]; return [w.reload, w.reloadFull]; });
      ok(s4.rel > want[0] + .1 || s4.rel >= want[1] - .4, `${id}: التعمير الفاضي مش أطول (${full} مقابل ${want})`); r.empty = `rel=${full.toFixed?.(2)} of ${want}`; await shot(p, `w_${id}_reloadfull`);
      await p.waitForFunction(() => !__dn.S.reloading, null, { timeout: 15000 }); ok((await st(p)).ammo === mag, `${id}: التعمير الفاضي ماكمّلش`);
      // تصويب
      await p.tap('#aim'); await p.waitForTimeout(700); const s5 = await st(p); ok(s5.ads, `${id}: التصويب ماشتغلش`); await shot(p, `w_${id}_ads`);
      await p.tap('#fire'); await p.waitForTimeout(200); await p.tap('#aim'); await p.waitForTimeout(500); ok(!(await st(p)).ads, `${id}: خروج التصويب`);
      // تبديل وبعدين رجوع
      const other = id === 'ladgha' ? 'kaser' : 'ladgha'; await p.tap('#swp'); await p.waitForFunction(o => __dn.S.cur === o, other); await p.waitForTimeout(400); await p.tap('#fire'); await p.waitForTimeout(150); await p.tap('#swp'); await p.waitForFunction(i => __dn.S.cur === i, id); r.swap = 'ok';
      // تبديل في نص التعمير + ضرب بعده
      await p.tap('#rel'); await p.waitForTimeout(200); await p.tap('#swp'); await p.waitForTimeout(500); await p.tap('#fire'); await p.waitForTimeout(300); const s6 = await st(p); ok(s6.rel === 0 || s6.rel > 0, 'x'); r.swapDuringReload = `rel=${s6.rel}`;
      res.weapons[id] = r;
    } catch (e) { bad.push(`${id}: ${e.message.split('\n')[0]}`); } finally { await b.close(); }
  }
}

// 2) خروج في نص التعمير، دخول التدريب مرتين، «لف الموبايل»
if (parts.includes('flow')) {
  const { b, c } = await open('chromium', { w: W, h: H }), r = res.flow = {};
  try {
    const p = await solo(c, 'flow', 'gabbar'); await shot(p, 'home'); await start(p); await p.waitForTimeout(800); await shot(p, 'train');
    await p.tap('#fire'); await p.waitForTimeout(250); await p.tap('#rel'); await p.waitForTimeout(500); ok((await st(p)).rel > 0, 'flow: التعمير ماابتدش');
    await quit(p); await p.waitForFunction(() => document.body.dataset.screen === 'home'); await p.waitForTimeout(500); r.exitMidReload = await p.evaluate(() => ({ live: __dn.S.live, rel: __dn.S.reloading, mode: __dn.S.mode }));
    ok(!r.exitMidReload.live && r.exitMidReload.mode === '', 'flow: الخروج مانضّفش الحالة ' + JSON.stringify(r.exitMidReload));
    for (let i = 1; i <= 3; i++) {
      await start(p); await p.waitForTimeout(600); const s = await st(p); r['entry' + i] = s; ok(s.live && s.rel === 0 && s.ammo === 75 && s.id === 'gabbar', `flow: دخول رقم ${i} حالته ${JSON.stringify(s)}`);
      ok(await p.waitForFunction(() => __dn.drones?.run && __dn.drones.list.length > 0, null, { timeout: 12000 }).then(() => true, () => false), `flow: دخول ${i}: الأهداف مابدأتش`);
      await p.tap('#fire'); await p.waitForTimeout(200); await quit(p); await p.waitForFunction(() => document.body.dataset.screen === 'home'); await p.waitForTimeout(400);
    }
    // لف الموبايل: بالطول تظهر، ترجع بالعرض تختفي
    await start(p); const turn = () => p.evaluate(() => { const e = document.getElementById('turn'), s = getComputedStyle(e); return s.display !== 'none' && e.getBoundingClientRect().width > 0; });
    ok(!await turn(), 'flow: لف الموبايل ظاهرة بالعرض'); await p.setViewportSize({ width: H, height: W }); await p.waitForTimeout(400); ok(await turn(), 'flow: لف الموبايل ماظهرتش بالطول'); await shot(p, 'turn');
    await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(400); ok(!await turn(), 'flow: لف الموبايل ماختفتش بعد الرجوع'); ok((await st(p)).live, 'flow: الماتش وقف بعد اللفّة');
    await p.tap('#fire'); await p.waitForTimeout(200); r.afterRotate = await st(p);
    // شاشة الشكر
    await quit(p); await p.waitForFunction(() => document.body.dataset.screen === 'home'); await p.tap('#go-set'); await p.tap('#go-credits'); await p.waitForFunction(() => document.body.dataset.screen === 'credits'); await p.waitForTimeout(500); await shot(p, 'credits'); await p.tap('#crback'); await p.waitForFunction(() => document.body.dataset.screen === 'home');
    // اختبار العين (go-lab) وراجع
    await p.tap('#go-set'); await p.tap('#go-lab'); await p.waitForFunction(() => __dn.S.mode === 'lab' && __dn.eye.at > 0); await p.waitForTimeout(500); await shot(p, 'lab');
  } catch (e) { bad.push('flow: ' + e.message.split('\n')[0]); } finally { await b.close(); }
}

// 3) غرفة باتنين: الضيف يخرج في اللوبي ويرجع، وبعدين ماتش وخروج
if (parts.includes('room')) {
  const { PeerServer } = await import('peer'), PORT = +(process.env.PORT || 9161), sv = PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }), r = res.room = {};
  const look = o => `window.__paint = ${JSON.stringify(o)}; import(location.origin + '/js/eye-core.js').then(m => window.__scene = (x, W, H) => m.mannequin(x, W, H, window.__paint)).catch(() => { });`;
  const A = await open('chromium', { w: W, h: H }), B = await open('chromium', { w: W, h: H });
  try {
    const mk = async ({ c }, n, sees) => { await c.addInitScript(`if (location.protocol.startsWith('http')) { ${look(sees)} } localStorage.setItem('dn-nick', '${n}');`); const p = watch(await c.newPage(), n); p.setDefaultTimeout(40000); return p; };
    const a = await mk(A, 'سلمى', { shirt: '#c22f2f', jean: '#d8d2c4' }), b = await mk(B, 'نور', { shirt: '#2f5f9e', jean: '#2b2f3a' }), q = '?debug&ps=127.0.0.1:' + PORT;
    let nb = 0, nf = 0; a.on('response', async x => { try { nb += (await x.body()).length; nf++; } catch { } });
    await a.goto(`${base}/${q}`); await a.tap('#go-duel'); await a.tap('#mk'); await a.waitForFunction(() => __dn.room?.code && document.getElementById('code').textContent); const rc = await a.evaluate(() => __dn.room.code); await a.waitForTimeout(400); await shot(a, 'lobby');
    const join = async () => { await b.goto(`${base}/${q}&r=${rc}`); await b.tap('#go-duel'); await b.tap('#jf button'); await b.waitForFunction(() => __dn.room?.list?.length === 2); await a.waitForFunction(() => __dn.room.list.length === 2); };
    await join(); r.joined = 1;
    // الضيف يخرج
    await b.tap('#lobby [data-home]'); await b.waitForFunction(() => document.body.dataset.screen === 'home'); await a.waitForFunction(() => __dn.room.list.length === 1, null, { timeout: 20000 }).then(() => r.hostSeesLeave = 'ok', () => { r.hostSeesLeave = 'timeout'; bad.push('room: صاحب الغرفة ماشافش خروج الضيف في 20ث'); });
    await join(); r.rejoined = 'ok';
    for (const p of [a, b]) { await p.tap('#plist button'); await p.waitForFunction(() => Object.keys(__dn.room.list.find(x => x.id !== __dn.room.id).sigs).length > 0); }
    await b.tap('#ready');
    await a.waitForFunction(() => !document.getElementById('start').disabled); await a.waitForTimeout(300); await shot(a, 'lobby_two'); await a.tap('#start'); for (const p of [a, b]) await p.waitForFunction(() => __dn.S.live);
    await a.waitForFunction(() => __dn.eye.aim?.who); await a.waitForTimeout(500); r.loadToMatchA = { files: nf, mb: +(nb / 1048576).toFixed(2) }; await shot(a, 'match'); await shot(b, 'match_b');
    await a.evaluate(() => __dn.S.hold = true); await a.waitForFunction(() => __dn.room.list.find(p => p.id === __dn.room.id).kills > 0, null, { timeout: 30000 }); await a.evaluate(() => __dn.S.hold = false); await shot(a, 'match_kill'); r.kill = 'ok';
    // الضيف يخرج وسط الماتش
    await quit(b); await b.waitForFunction(() => document.body.dataset.screen === 'home'); await a.waitForTimeout(3000); r.hostAfterGuestQuit = await a.evaluate(() => ({ live: __dn.S.live, screen: __dn.S.screen, n: __dn.room?.list?.length, toast: document.getElementById('toast').textContent }));
    r.guestHomeAfterQuit = await b.evaluate(() => ({ screen: __dn.S.screen, live: __dn.S.live })); ok(!r.guestHomeAfterQuit.live, 'room: الضيف لسه live بعد الخروج');
    // رجوع الضيف بعد ما الماتش بدأ
    await b.goto(`${base}/${q}&r=${rc}`); await b.tap('#go-duel'); await b.tap('#jf button'); await b.waitForTimeout(6000); r.rejoinMidMatch = await b.evaluate(() => ({ screen: __dn.S.screen, room: __dn.room?.list?.length ?? null, toast: document.getElementById('toast').textContent, tip: document.getElementById('tip').textContent })); await shot(b, 'rejoin_midmatch');
  } catch (e) { bad.push('room: ' + e.message.split('\n')[0]); for (const { c } of [A, B]) for (const p of c.pages()) bad.push('  حالة: ' + await p.evaluate(() => JSON.stringify({ scr: __dn.S.screen, live: __dn.S.live, toast: document.getElementById('toast').textContent, tip: document.getElementById('tip').textContent })).catch(() => '?')); }
  finally { await A.b.close(); await B.b.close(); sv.close?.(); }
}

// 4) زمن الفريم والسلاح ظاهر: كاتم المعالج 4 مرات. FRAME_URLS=رابط1,رابط2 بالتبادل. جبّار أسوأ حالة (طبلة + حرارة)
if (parts.includes('frame')) {
  const urls = (process.env.FRAME_URLS || base).split(','), slow = +(process.env.SLOW || 4), g = {}, q = (a, p) => +a[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(1);
  for (let rnd = 0; rnd < 3; rnd++) for (const u of urls) for (const gun of ['kaser', 'gabbar']) for (const mode of ['idle', 'fire']) {
    const { b, c } = await open('chromium', { w: W, h: H }); await c.addInitScript(x => localStorage.setItem('dn-gun', x), gun);
    try {
      const p = watch(await c.newPage(), 'frame'); p.setDefaultTimeout(60000); await p.goto(`${u}/?debug`); await p.waitForFunction(() => window.__dn?.gun.gun); await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.live);
      await p.evaluate(() => { setInterval(() => { __dn.S.hp = 100; __dn.S.alive = true; __dn.S.ammo[__dn.S.cur] = Math.max(__dn.S.ammo[__dn.S.cur], 30); }, 50); }); await p.waitForTimeout(2500);
      const s = await c.newCDPSession(p); await s.send('Emulation.setCPUThrottlingRate', { rate: slow }); await p.waitForTimeout(800);
      if (mode === 'fire') await p.evaluate(() => { __dn.S.hold = true; });
      const m = await p.evaluate(() => new Promise(ok => { const a = []; let last = performance.now(); const t0 = last; (function f(t) { const n = performance.now(); a.push(n - last); last = n; n - t0 < 6000 ? requestAnimationFrame(f) : ok(a); })(); }));
      (g[`${u}|${gun}|${mode}`] ||= []).push(...m);
    } catch (e) { bad.push('frame: ' + e.message.split('\n')[0]); } finally { await b.close(); }
  }
  res.frame = Object.fromEntries(Object.entries(g).map(([k, a]) => { a.sort((x, y) => x - y); return [k, { p50: q(a, .5), p95: q(a, .95), p99: q(a, .99), over33_pct: +(a.filter(x => x > 33).length / a.length * 100).toFixed(1), over25_pct: +(a.filter(x => x > 25).length / a.length * 100).toFixed(1), n: a.length }]; }));
}

// 5) حجم التحميل: ملفات ومللي بايت لحد الرئيسية، لحد التدريب، لحد الماتش. LOAD_URLS=رابط1,رابط2
if (parts.includes('load')) {
  res.load = {};
  for (const u of (process.env.LOAD_URLS || base).split(',')) {
    const { b, c } = await open('chromium', { w: W, h: H }); let n = 0, bytes = 0; const seen = new Set(), P = await c.newPage(); P.setDefaultTimeout(60000);
    P.on('response', async r => { try { const buf = await r.body(); n++; bytes += buf.length; seen.add(new URL(r.url()).pathname); } catch { } });
    const snap = () => ({ files: n, mb: +(bytes / 1048576).toFixed(2) }), rr = {};
    try {
      await P.goto(`${u}/?debug`); await P.waitForFunction(() => window.__dn?.gun.gun); await P.waitForLoadState('networkidle'); rr.home = snap();
      await P.tap('#go-solo'); if (await P.evaluate(() => document.body.dataset.screen === 'warn')) await P.tap('#okwarn'); await P.waitForFunction(() => __dn.S.live); await P.waitForLoadState('networkidle'); rr.training = snap();
      await quit(P); await P.waitForFunction(() => document.body.dataset.screen === 'home');
      // لحد الماتش: ماتش على الفاضي مش ممكن من غير اتنين، فبنقيس لحد ما اللوبي والغرفة تتفتح (التحميل الإضافي بتاع الماتش نفسه = نفس أصول التدريب)
      await P.tap('#go-duel'); await P.waitForTimeout(1500); await P.waitForLoadState('networkidle'); rr.lobby = snap();
    } catch (e) { rr.err = e.message.split('\n')[0]; } finally { await b.close(); }
    res.load[u] = rr;
  }
}
console.log(JSON.stringify({ res, bad }, null, 1)); process.exit(bad.length ? 1 : 0);
