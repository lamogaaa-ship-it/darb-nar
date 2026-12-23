// الرئيسية واللوبي وبداية الماتش بالأرقام (docs/standards/menu-lobby-start.md، SHIP 3.5). كل رقم بيتطبع NUM {...} للجدول (قبل/بعد).
// node tests/menu.mjs [url]   SIZE=WxH,...   KIND=webkit   PART=home,lobby,move,feel,start,panel   MEASURE=1 بيطبع الأرقام بس من غير ما يحكم   OUT=فولدر لقطات
// محاكاة Chromium أو WebKit على الجهاز، مش موبايل حقيقي.
import { open } from './lib.mjs';
const base = process.argv[2] || 'http://127.0.0.1:8080', KIND = process.env.KIND || 'chromium', out = process.env.OUT, MEASURE = !!process.env.MEASURE;
const PART = new Set((process.env.PART || 'home,lobby,move,feel,start,panel').split(',')), errs = [];
const SIZES = (process.env.SIZE || '568x320,667x375,844x390,910x390,932x430').split(',').map(s => s.split('x').map(Number));
let bad = 0; const ok = (c, m, v) => { if (!c) bad++; console.log(c ? 'OK  ' : MEASURE ? 'NOT ' : 'FAIL', m, v === undefined ? '' : JSON.stringify(v)); return c; }, num = o => console.log('NUM ' + JSON.stringify(o));
const pct = (x, t) => Math.round(x / t * 1000) / 10, between = (x, a, b) => x >= a && x <= b;
const { b, c } = await open(KIND, { w: 844, h: 390 }), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun, null, { timeout: 60000 });
await p.waitForFunction(() => document.body.classList.contains('gun3d'), null, { timeout: 60000 }).catch(() => { });
const settle = async () => { await p.evaluate(async () => { for (const a of document.getAnimations()) try { a.finish(); } catch { } }); await p.waitForTimeout(80); };
// الأرقام اللي بتتقاس من الصفحة. نفس الدوال للاختبار وللجدول
await p.evaluate(() => {
  window.__texts = (root, skip = '') => { const o = []; for (const e of document.querySelectorAll(root + ' *')) { if (skip && e.matches(skip)) continue; const r = e.getBoundingClientRect(), s = getComputedStyle(e); if (!r.width || s.visibility === 'hidden' || s.display === 'none' || +s.opacity < .05 || e.closest('[hidden]')) continue; const t = [...e.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).map(n => n.textContent.trim()).join(''); if (t) o.push({ s: (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '')), t: t.slice(0, 14), px: Math.round(parseFloat(s.fontSize) * 10) / 10 }); } return o; };
  window.__touch = root => [...document.querySelectorAll(root)].filter(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && s.visibility !== 'hidden' && s.pointerEvents !== 'none' && !e.closest('[hidden]') && +s.opacity > .05; });
});
const home = async () => { await p.evaluate(() => { for (const i of ['play', 'me-sheet', 'settings']) { const e = document.getElementById(i); if (e) e.hidden = true; } localStorage.removeItem('dn-last'); document.body.dataset.screen = 'home'; }); await p.evaluate(() => __dn.ui.armory?.home?.()); await settle(); };
const weapon = () => p.evaluate(async () => { const a = __dn.ui.armory; a.home(); const t0 = performance.now(); while (performance.now() - t0 < 6000) { a.touched = performance.now(); if (a.cur?.t === 1 && !a.back0 && !a.moving && !a.old.length) break; await new Promise(r => setTimeout(r, 50)); } __dn.frame(performance.now()); const q = a.bounds(); return q && { l: q.l, r: q.r, t: q.t, b: q.b, key: a.key.intensity, rim: a.rim.intensity, env: a.scene.environmentIntensity }; });

// ---------- الرئيسية ----------
if (PART.has('home')) for (const [w, h] of SIZES) {
  await p.setViewportSize({ width: w, height: h }); await home(); const tag = `${w}x${h}`;
  const m = await p.evaluate(() => { const g = document.getElementById('go').getBoundingClientRect(), t = __touch('#home button:not(#show),#home input,#home a[href]'); return { go: { w: g.width, h: g.height }, n: t.map(e => e.id || e.textContent.trim().slice(0, 8)), small: t.filter(e => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height) < 43.5).map(e => e.id), txt: __texts('#home', '#show') }; });
  const wp = await weapon(); await settle(); await p.waitForTimeout(500); if (out && [667, 844, 910].includes(w)) await p.screenshot({ path: `${out}/home_${tag}.jpg`, type: 'jpeg', quality: 85 });
  const wh = wp && wp.b - wp.t, ww = wp && wp.r - wp.l, face = m.go.w - 18;
  const mode = m.txt.filter(x => x.s === 'span' || /go-/.test(x.s)), minMode = Math.min(...m.txt.filter(x => /^(span|#go)/.test(x.s) && !/^small/.test(x.s)).map(x => x.px)), minAll = Math.min(...m.txt.map(x => x.px));
  num({ part: 'home', size: tag, goH: pct(m.go.h, h), goW: pct(face, w), touch: m.n.length, wH: wh && pct(wh, h), wW: wh && pct(ww, w), minAll, tiny: m.txt.filter(x => x.px < 12).map(x => x.s + ':' + x.px).join(' ') });
  ok(between(pct(m.go.h, h), 9, Math.max(13, 4450 / h)), `${tag} الرئيسية: «العب» 9 لـ13% من الارتفاع (على الشاشات القصيرة أقل لمسة 44px بتغلب)`, pct(m.go.h, h));
  ok(between(pct(face, w), 20, 27), `${tag} الرئيسية: «العب» 20 لـ27% من العرض`, pct(face, w));
  ok(m.n.length <= 6, `${tag} الرئيسية: عناصر اللمس 6 بالكتير`, m.n);
  ok(!m.small.length, `${tag} الرئيسية: كل لمسة 44px`, m.small);
  const wide = w / h >= 2; ok(wp && between(pct(wh, h), wide ? 55 : 43, 85), `${tag} الرئيسية: السلاح ${wide ? '55' : '43 (16:9: 55 محتاجة 74% من العرض وتركب على الأوضاع)'} لـ85% من الارتفاع`, wp && pct(wh, h));
  ok(wp && between(pct(ww, w), 40, 66), `${tag} الرئيسية: طول السلاح مش فوق 65% من العرض`, wp && pct(ww, w));
  ok(minMode >= 18, `${tag} الرئيسية: أسامي الأوضاع و«العب» 18px أو أكتر`, minMode);
  ok(minAll >= 12, `${tag} الرئيسية: أصغر كلام 12px`, m.txt.filter(x => x.px < 12));
  if (w === 844) {
    ok(wp && wp.key > 0 && wp.rim > 0 && wp.env > 0, 'الرئيسية: إضاءة السلاح 3 طبقات (أساسي وحافة وبيئة/انعكاس)', wp && { key: wp.key, rim: wp.rim, env: wp.env });
    // الميل: السلاح بيتحرك قليل مع ميل الموبايل، وبيقف مع «حركة أقل»
    const mv = async calm => { await p.evaluate(c => { document.body.classList.toggle('calm', c); const T = __dn.ui.menu.tilt; T.x = 0; T.y = 0; }, calm); await p.waitForTimeout(250); const a = await p.evaluate(() => { __dn.frame(performance.now()); const q = __dn.ui.armory.bounds(); return q.l; }); await p.evaluate(() => { const T = __dn.ui.menu.tilt; T.x = .22; T.y = .2; }); await p.waitForTimeout(500); const z = await p.evaluate(() => { __dn.frame(performance.now()); const q = __dn.ui.armory.bounds(); return q.l; }); await p.evaluate(() => { document.body.classList.remove('calm'); }); return Math.abs(z - a); };
    const moves = await mv(false), still = await mv(true); num({ part: 'home', tilt: Math.round(moves * 10) / 10, calm: Math.round(still * 10) / 10 });
    ok(moves >= 1, 'الرئيسية: السلاح بيتحرك مع ميل الموبايل', moves); ok(still < .5, 'الرئيسية: «حركة أقل» بتوقف الميل', still);
  }
}

// ---------- اللوبي ----------
const lobbySetup = () => p.evaluate(async () => {
  const { EYE2 } = await import(new URL('js/eye/flags.js', location.href).href), N = ['سلمى', 'عبدالرحمن المصري', 'Maximilian Smith', '🔥ملك النار🔥🇪🇬', 'نور', 'كريم', 'منى', 'يوسف'], G = ['kaser', 'saqr', 'dabbour', 'hoga'];
  window.__lob = async o => {
    for (const i of ['play', 'me-sheet']) document.getElementById(i).hidden = true; EYE2.place = true;
    const list = N.slice(0, o.n).map((name, i) => ({ id: i ? 'p' + i : 'host', name, slot: i, team: i % 2, mark: '', ready: i % 3 !== 2, away: 0, rec: false, sigs: {}, kit: { main: G[i % 4], side: 'ladgha', kit: 'smoke', vest: 'mid', helmet: true } }));
    const r = { list, id: o.guest ? 'p1' : 'host', isHost: !o.guest, up: true, left: null, code: '48213', phase: 'lobby', mode: o.mode || 'ffa', duel: !!o.duel, place: o.n > 2 ? 'public' : 'private', rules: { swap: true }, players: {}, sigOf: () => null, send() { } };
    document.getElementById('room').hidden = false; __dn.ui.lobby.link('https://example.com/?r=48213', () => { }); __dn.compass.on = false; __dn.ui.lobby.draw(r); document.body.dataset.screen = 'lobby'; await new Promise(f => requestAnimationFrame(f)); window.__room = r;
  };
});
if (PART.has('lobby')) {
  await lobbySetup();
  for (const [w, h] of SIZES) {
    await p.setViewportSize({ width: w, height: h }); const tag = `${w}x${h}`;
    for (const [nm, o] of [['فرق', { n: 8, mode: 'teams' }], ['ضيف', { n: 8, mode: 'teams', guest: true }]]) {
      await p.evaluate(o => __lob(o), o); await settle();
      const m = await p.evaluate(() => {
        const L = [...document.querySelectorAll('#plist li.lp')].map(e => e.getBoundingClientRect()), R = e => e?.getBoundingClientRect(), q = R(document.getElementById('qr')), rd = [...document.querySelectorAll('#plist .rdy')].map(e => ({ w: R(e).width, h: R(e).height, o: +getComputedStyle(e).opacity, on: e.parentElement.classList.contains('on') })),
          nm = [...document.querySelectorAll('#plist .nm')].map(e => ({ px: parseFloat(getComputedStyle(e).fontSize), len: e.textContent.trim().length })), c0 = getComputedStyle(document.querySelector('.lp.t0')).borderColor, c1 = getComputedStyle(document.querySelector('.lp.t1')).borderColor;
        return { ch: L.map(r => r.height), cw: L.map(r => r.width), qr: q && { w: q.width, h: q.height, in: q.top >= -.5 && q.bottom <= innerHeight + .5 }, rd, nm, c0, c1, txt: __texts('#lobby', '#plist .nm bdi,.tm h3 b'), code: parseFloat(getComputedStyle(document.getElementById('code')).fontSize) };
      });
      const hh = Math.min(...m.ch), ww = Math.min(...m.cw), short = m.nm.filter(x => x.len <= 8).map(x => x.px), minTxt = Math.min(...m.txt.map(x => x.px));
      num({ part: 'lobby', size: tag, who: nm, cardH: pct(hh, h), cardW: pct(ww, w), qr: m.qr && Math.round(m.qr.w), qrIn: m.qr?.in, rdy: Math.round(Math.min(...m.rd.map(x => x.w))), nameMin: Math.min(...short), minTxt, tiny: m.txt.filter(x => x.px < 12).map(x => x.s + ':' + x.px).join(' ') });
      const spill = await p.evaluate(() => [...document.querySelectorAll('#lobby button')].filter(e => e.getBoundingClientRect().width && e.scrollWidth > e.clientWidth + 2).map(e => `${e.id || e.textContent.trim().slice(0, 10)} ${e.scrollWidth}/${e.clientWidth}`));
      ok(!spill.length, `${tag} اللوبي (${nm}): مفيش نص بيفيض من زرار`, spill);
      if (nm === 'فرق') {
        ok(between(pct(hh, h), 12, 14), `${tag} اللوبي: الكارت 12 لـ14% من الارتفاع`, pct(hh, h));
        ok(w < 760 || between(pct(ww, w), 33, 36), `${tag} اللوبي: عرض الكارت 33 لـ36% من العرض`, pct(ww, w));
        const nmin = w >= 800 ? 18 : 15; ok(Math.min(...short) >= nmin, `${tag} اللوبي: الأسامي القصيرة ${nmin}px أو أكتر (تحت 800 عرض: 15، الكارت أضيق من 213px)`, short.slice(0, 3));
        ok(m.code >= 18, `${tag} اللوبي: رقم الغرفة 18px أو أكتر`, m.code);
      }
      ok(m.qr && m.qr.w >= 120 && m.qr.h >= 120 && m.qr.in, `${tag} اللوبي (${nm}): الـQR 120pt أو أكتر وكله جوه الشاشة`, m.qr);
      ok(minTxt >= 12, `${tag} اللوبي (${nm}): أصغر كلام 12px`, m.txt.filter(x => x.px < 12));
      ok(Math.min(...m.rd.map(x => x.w)) >= 24 && Math.min(...m.rd.map(x => x.h)) >= 24, `${tag} اللوبي (${nm}): علامة «جاهز» 24px أو أكتر`, m.rd.slice(0, 2));
      ok(m.rd.some(x => x.on && x.o >= .9) && m.rd.some(x => !x.on && x.o > .05 && x.o <= .6), `${tag} اللوبي (${nm}): حالة «جاهز» وحالة «لسه» باينتين مختلفتين`, m.rd.slice(0, 3));
      ok(m.c0 !== m.c1, `${tag} اللوبي (${nm}): كروت الفرق بألوان الفرق`, [m.c0, m.c1]);
      if (out && nm === 'فرق' && (w === 568 || w === 667 || w === 844 || w === 910)) await p.screenshot({ path: `${out}/lobby_${tag}.jpg`, type: 'jpeg', quality: 85 });
    }
  }
  // الـQR: لمسة تكبّره ملو الشاشة، ولمسة ترجّعه
  for (const [w, h] of [[844, 390], [568, 320]]) {
    await p.setViewportSize({ width: w, height: h }); await p.evaluate(() => __lob({ n: 4, mode: 'teams' })); await settle();
    await p.tap('#qr'); await p.waitForTimeout(450); const big = await p.evaluate(() => { const e = document.getElementById('qr-big'), r = e?.querySelector('svg')?.getBoundingClientRect(); return e && !e.hidden && r ? { w: r.width, h: r.height } : null; });
    ok(big && Math.min(big.w, big.h) >= Math.min(w, h) * .75, `${w}x${h} الـQR: لمسة تكبّره (75% من الشاشة على الأقل)`, big);
    await p.tap('#qr-big').catch(() => { }); await p.waitForTimeout(450); ok(await p.evaluate(() => { const e = document.getElementById('qr-big'); return !e || e.hidden || !e.getBoundingClientRect().width; }), `${w}x${h} الـQR: لمسة تانية ترجّعه`);
  }
  // النت والموبايل النايم: رسالة باينة، وتتشال لوحدها
  await p.setViewportSize({ width: 844, height: 390 }); await p.evaluate(() => __lob({ n: 4, mode: 'teams' })); await settle();
  await p.evaluate(() => dispatchEvent(new Event('offline'))); await p.waitForTimeout(250);
  const off = await p.evaluate(() => { const e = document.getElementById('lb-net'); return e && !e.hidden && e.getBoundingClientRect().width ? e.textContent.trim() : null; });
  ok(off && /النت/.test(off), 'اللوبي: النت اتقطع: رسالة باينة', off);
  await p.evaluate(() => dispatchEvent(new Event('online'))); await p.waitForTimeout(2600);
  ok(await p.evaluate(() => { const e = document.getElementById('lb-net'); return !e || e.hidden || !e.getBoundingClientRect().width; }), 'اللوبي: النت رجع: الرسالة اتشالت');
  const seen = await p.evaluate(async () => { let n = 0; const d = __dn.ui.lobby.draw; __dn.ui.lobby.onwake = () => n++; Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); await new Promise(r => setTimeout(r, 300)); const e = document.getElementById('lb-net'); return { n, shown: !!e && !e.hidden && !!e.getBoundingClientRect().width, t: e?.textContent.trim() }; });
  ok(seen.n === 1 && seen.shown, 'اللوبي: الموبايل صحي من النوم: بيحدّث وبيقول', seen);
}

// ---------- الانتقالات ----------
if (PART.has('move')) {
  await p.setViewportSize({ width: 844, height: 390 }); await home();
  const d = await p.evaluate(() => { const s = e => getComputedStyle(e), ms = v => Math.max(...v.split(',').map(x => parseFloat(x) * (x.includes('ms') ? 1 : 1000))), L = [...document.querySelectorAll('#hall>div')].map(e => ms(s(e).transitionDuration)), o = [...document.querySelectorAll('#hall img')].map(e => ms(s(e).transitionDuration)), n = [...document.querySelectorAll('#home nav button,.cta')].map(e => ms(s(e).transitionDuration)); return { hall: Math.max(...L), img: Math.max(...o, 0), btn: Math.max(...n) }; });
  num({ part: 'move', ...d }); ok(d.hall >= 150 && d.hall <= 300 && d.img <= 300, 'الانتقال بين الشاشات 150 لـ300ms', d);
  await p.evaluate(() => document.body.classList.add('calm')); const z = await p.evaluate(() => { const ms = v => Math.max(...v.split(',').map(x => parseFloat(x) * (x.includes('ms') ? 1 : 1000))); return Math.max(...[...document.querySelectorAll('#hall>div')].map(e => ms(getComputedStyle(e).transitionDuration))); }); ok(z === 0, '«حركة أقل» بتشيل الانتقال', z); await p.evaluate(() => document.body.classList.remove('calm'));
  // السلاح نفسه بيتنقل من الرئيسية للتجهيز: مابيختفيش ولا بيتبدّل في النص
  await weapon(); const trace = await p.evaluate(async () => { const a = __dn.ui.armory, T = []; const t0 = performance.now(); document.getElementById('show').click(); while (performance.now() - t0 < 700) { await new Promise(r => requestAnimationFrame(r)); const q = a.bounds(), g = document.body.classList.contains('gun3d'); T.push({ t: Math.round(performance.now() - t0), w: q && Math.round(q.r - q.l), cx: q && Math.round((q.l + q.r) / 2), cy: q && Math.round((q.t + q.b) / 2), on: g, op: +getComputedStyle(document.getElementById('gl')).opacity }); } return T; });
  const gone = trace.filter(x => !x.w || x.w < 40 || x.op < .9), xs = trace.map(x => x.cx).filter(Boolean), span = Math.max(...xs) - Math.min(...xs);
  num({ part: 'move', frames: trace.length, gone: gone.length, travel: span }); ok(!gone.length, 'السلاح بيتنقل من الرئيسية للتجهيز من غير ما يختفي', gone.slice(0, 3));
  await p.evaluate(() => { document.body.dataset.screen = 'home'; });
}

// ---------- الصوت والهزّة والضغطة ----------
if (PART.has('feel')) {
  await p.setViewportSize({ width: 844, height: 390 }); await home();
  await p.evaluate(() => { window.__v = []; navigator.vibrate = x => { __v.push(x); return true; }; window.__snd = 0; const f = __dn.ui.feel; if (f) f.sound = () => { __snd++; }; document.body.dataset.buzz = '1'; });
  const hit = async sel => { await p.evaluate(() => { __v.length = 0; __snd = 0; }); await p.tap(sel).catch(() => { }); await p.waitForTimeout(120); const r = await p.evaluate(() => ({ v: __v.length, s: __snd })); await p.evaluate(() => { for (const i of ['play', 'me-sheet', 'settings']) document.getElementById(i).hidden = true; document.body.dataset.screen = 'home'; }); await p.waitForTimeout(450); return r; };
  for (const sel of ['#go-duel', '#go-teams', '#go-set', '#go']) { const r = await hit(sel); ok(r.v >= 1 && r.s >= 1, `${sel}: هزّة وصوت مع الضغطة`, r); }
  await p.evaluate(() => { document.body.dataset.buzz = '0'; }); const r0 = await hit('#go-ffa'); ok(r0.v === 0 && r0.s >= 1, 'مفتاح الاهتزاز مقفول: صوت من غير هزّة', r0);
  await p.evaluate(() => { document.body.dataset.buzz = '1'; });
  // الضغطة تبان في أقل من 100ms
  const press = await p.evaluate(async () => { const e = document.getElementById('go'), a = getComputedStyle(e).transform; const r = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.x + 20, clientY: r.y + 20, pointerId: 9, pointerType: 'touch' })); await new Promise(f => setTimeout(f, 90)); const z = getComputedStyle(e).transform; e.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: r.x + 20, clientY: r.y + 20, pointerId: 9, pointerType: 'touch' })); const m = e.matches(':active'); return { a, z, down: e.classList.contains('down') || m || z !== a }; });
  ok(press.down, 'الرئيسية: «العب» بتتغيّر شكلها في أقل من 100ms', press);
}

// ---------- بداية الماتش ----------
if (PART.has('start')) {
  await p.setViewportSize({ width: 844, height: 390 }); await home();
  const has = await p.evaluate(async () => { try { const m = await import(new URL('js/ui/start.js', location.href).href); return Object.keys(m); } catch (e) { return String(e.message).slice(0, 80); } });
  ok(Array.isArray(has) && has.includes('startSeq'), 'بداية الماتش: ملف js/ui/start.js فيه startSeq', has);
  if (Array.isArray(has) && has.includes('startSeq')) {
    const run = (wait, o = {}) => p.evaluate(async ({ wait, o }) => {
      const { startSeq } = await import(new URL('js/ui/start.js', location.href).href), T = [], t0 = performance.now(), snap = ev => { const g = id => document.getElementById(id), c = g('go-card'), n = g('go-count'); T.push({ ev, t: Math.round(performance.now() - t0), card: !!c && !c.hidden && c.getBoundingClientRect().width > 0 ? c.textContent.replace(/\s+/g, ' ').trim() : '', cnt: !!n && !n.hidden && n.getBoundingClientRect().width > 0 ? n.textContent.trim() : '' }); };
      const id = setInterval(() => snap('tick'), 50); const done = new Promise(res => startSeq.run({ wait, mode: 'teams', place: 'public', goal: 10, ...o, onGo: () => { snap('go'); T.go = performance.now() - t0; }, onTick: n => T.push({ ev: 'n', n, t: Math.round(performance.now() - t0) }) })); await new Promise(r => setTimeout(r, wait + 1700)); clearInterval(id); return { T, go: T.go };
    }, { wait, o });
    const a = await run(4000), nums = a.T.filter(x => x.ev === 'tick' && /^[123]$/.test(x.cnt)), first = k => nums.find(x => x.cnt === k)?.t, shout = a.T.find(x => x.ev === 'tick' && /اضرب/.test(x.cnt))?.t;
    num({ part: 'start', wait: 4000, card: a.T.find(x => x.card)?.t, three: first('3'), two: first('2'), one: first('1'), go: Math.round(a.go), shout });
    ok(a.T.some(x => /دويل|فرق|الكل/.test(x.card) && /10/.test(x.card)), 'بداية الماتش: كارت الطور والهدف بيظهر', a.T.find(x => x.card));
    ok(first('3') != null && first('2') != null && first('1') != null, 'بداية الماتش: عدّ 3 و2 و1', [first('3'), first('2'), first('1')]);
    ok(first('3') != null && Math.abs((first('2') - first('3')) - 1000) < 150 && Math.abs((first('1') - first('2')) - 1000) < 150, 'بداية الماتش: كل رقم ثانية', [first('3'), first('2'), first('1')]);
    ok(a.go >= 3900 && a.go <= 4150, '«اضرب!» عند نهاية المهلة بالظبط (الضرب بيتفتح هنا)', a.go);
    ok(shout != null && shout >= 3850 && shout <= 4250, 'بداية الماتش: «اضرب!» باينة', shout);

    // الكارت يتصغّر لشريط فوق وقت العدّ، ومايغطّيش الرقم ولا دايرة العلامة (SHIP 3.7 أ.1)
    for (const [w, h] of [[568, 320], [844, 390], [932, 430]]) {
      await p.setViewportSize({ width: w, height: h });
      const r = await p.evaluate(async () => {
        const { startSeq } = await import(new URL('js/ui/start.js', location.href).href), g = id => document.getElementById(id), sleep = ms => new Promise(r => setTimeout(r, ms)), R = e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
        const hit = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t, out = {}; document.body.dataset.mode = 'duel';
        startSeq.run({ wait: 4000, mode: 'teams', place: 'public', goal: 10, onGo: () => { } });
        await sleep(500); const c = g('go-card'); out.full = { bar: c.classList.contains('tbar'), w: R(c).w };
        await sleep(1700); out.n2 = g('go-count').textContent.trim(); const bar = R(c), n = g('go-count'), fs = parseFloat(getComputedStyle(n).fontSize), dig = { left: innerWidth / 2 - .35 * fs, right: innerWidth / 2 + .35 * fs, top: innerHeight / 2 - .4 * fs, bottom: innerHeight / 2 + .4 * fs }, cx = g('cross')?.getBoundingClientRect();
        out.bar = { is: c.classList.contains('tbar'), vis: !c.hidden, r: bar, inside: bar.l >= 0 && bar.r <= innerWidth && bar.t >= 0 && bar.b <= innerHeight, px: Math.min(...[...c.querySelectorAll('#go-mode,#go-place,#go-goal')].map(e => parseFloat(getComputedStyle(e).fontSize))), txt: c.textContent.replace(/\s+/g, ' ') };
        out.dig = dig; out.overDigit = hit(bar, { l: dig.left, r: dig.right, t: dig.top, b: dig.bottom }); out.overCross = !!cx && cx.width > 0 && hit(bar, { l: cx.left, r: cx.right, t: cx.top, b: cx.bottom });
        await sleep(1500); out.at3 = { vis: !c.hidden, bar: c.classList.contains('tbar') }; await sleep(1000); out.go = { vis: !c.hidden, count: g('go-count').textContent.trim() }; startSeq.stop(); document.body.dataset.mode = ''; return out;
      });
      ok(r.full.bar === false && r.full.w > 250, `${w}x${h} بداية الماتش: أول ثانية كارت كامل`, r.full);
      ok(r.bar.is && r.bar.vis && r.bar.inside && r.bar.px >= 14 && /دويل|فرق|الكل/.test(r.bar.txt) && /10/.test(r.bar.txt) && r.bar.r.h < 50, `${w}x${h} بداية الماتش: وقت العدّ الكارت بقى شريط فوق (سطر واحد، جوه الشاشة، كلام ≥14px)`, r.bar);
      ok(!r.overDigit && !r.overCross, `${w}x${h} بداية الماتش: الشريط مايغطّيش الرقم ولا دايرة العلامة`, { d: r.overDigit, c: r.overCross, bar: r.bar.r, dig: r.dig });
      ok(r.at3.vis && r.at3.bar && !r.go.vis, `${w}x${h} بداية الماتش: الشريط بيفضل لحد «اضرب!» وبعدها بيختفي`, [r.at3, r.go]);
    }

    // حواف: الرجوع من الخلفية في نص العدّ، والدخول المتأخر، وقطع الاتصال عند «اضرب!». الساعة بتتزحزح (performance.now) عشان نقلّد المؤقتات اللي اتأخرت في الخلفية
    const edge = (kind, extra) => p.evaluate(async ({ kind, extra }) => {
      const { startSeq } = await import(new URL('js/ui/start.js', location.href).href), orig = performance.now.bind(performance); let off = 0; performance.now = () => orig() + off;
      const R = { go: [], tick: [], seen: [], lost: 0 }, g = id => document.getElementById(id), txt = () => { const n = g('go-count'); return n && !n.hidden ? n.textContent.trim() : ''; }, id = setInterval(() => { const t = txt(); if (t && R.seen[R.seen.length - 1] !== t) R.seen.push(t); }, 20), sleep = ms => new Promise(r => setTimeout(r, ms)); let alive = true;
      try {
        startSeq.run({ wait: kind === 'late' ? -300 : kind === 'cut' ? 1500 : 4000, mode: 'ffa', place: 'public', goal: 10, live: () => alive, onGo: l => R.go.push(!!l), onTick: (n, s) => R.tick.push([n, !!s]), onLost: () => R.lost++ });
        if (kind === 'bg') { await sleep(250); off = extra; document.dispatchEvent(new Event('visibilitychange')); R.now = txt(); await sleep(60); R.now2 = txt(); await sleep(Math.max(0, 4300 - extra - 400) + 1300); }
        else if (kind === 'late') await sleep(1500);
        else if (kind === 'cut') { await sleep(1000); alive = false; await sleep(900); R.shown = txt() || (g('go-card') && !g('go-card').hidden ? 'card' : ''); R.on = startSeq.on; }
        R.end = txt(); R.card = g('go-card') && !g('go-card').hidden;
      } finally { clearInterval(id); startSeq.stop(); performance.now = orig; }
      return R;
    }, { kind, extra });
    { const r = await edge('bg', 1800); ok(r.now === '2' && r.go.length === 1 && r.go[0] === false && r.seen.includes('اضرب!'), 'بداية الماتش: رجوع من الخلفية في نص العدّ: العدّ يكمّل من الوقت الصح (2) و«اضرب!» مرة واحدة', r); }
    { const r = await edge('bg', 4400); ok(r.now === 'اضرب!' && r.go.length === 1 && r.go[0] === false, 'بداية الماتش: رجع بعد «اضرب!» بـ0.4 ثانية: «اضرب!» تظهر والضرب يتفتح مرة واحدة', r); }
    { const r = await edge('bg', 6500); ok(r.now === '' && r.go.length === 1 && r.go[0] === true && !r.seen.includes('اضرب!'), 'بداية الماتش: رجع بعد ثانية من «اضرب!»: الضرب يتفتح من غير «اضرب!» ولا صوت', r); }
    { const r = await edge('late'); ok(r.go.length === 1 && r.go[0] === true && !r.seen.length && !r.tick.length && !r.card, 'بداية الماتش: دخول متأخر (الماتش شغّال): مفيش عدّ ولا «اضرب!» ولا كارت، والضرب بيتفتح من غير صوت', r); }
    { const r = await edge('cut'); ok(r.lost === 1 && r.go.length === 0 && !r.shown && r.on === false, 'بداية الماتش: الاتصال قطع قبل «اضرب!»: كله اتصفّر ومفيش فتح ضرب', r); }
  }
}

// ---------- اللوحات المفتوحة: «مفيش حرف من الشاشة اللي ورا يتقري» ----------
// بنصوّر اللوحة مفتوحة فوق الرئيسية، وبعدين نصوّرها تاني بعد ما نخبّي كل اللي ورا (visibility)، ونقارن البكسل جوه مستطيل اللوحة:
// لو اللوحة معتمة مفيش فرق. الإزاحة المنتظمة للسطوع (لوحة .98 فوق خلفية فاتحة) مش حروف، فبنقيس الانحراف المعياري للفرق (الحروف والأشكال هي اللي بتعمل تباين جوه المستطيل) وأقصى انحراف عن المتوسط (99%).
// بنقيس جوه اللوحة بعيد 14px عن الحرف (الزوايا المدوّرة والظل بيكشفوا الخلفية) وفي المناطق الفاضية من اللوحة بس (البكسل وجيرانه بنفس السطوع في لقطة اللوحة لوحدها)، فحركة الزراير والنصوص جواها ماتأثّرش. الحد: انحراف ≤ 1 و99% ≤ 2 من 255.
// وكمان ألفا الطبقات الغامقة ≥ .93 (بنقيسه من الستايل، مفيش blur لأن بعض الأجهزة مابتعملوش: data-q 0/1).
const bleed = async (a, b, r) => p.evaluate(async ([a, b, r]) => {
  const dec = async s => { const u = Uint8Array.from(atob(s), c => c.charCodeAt(0)), bm = await createImageBitmap(new Blob([u], { type: 'image/png' })), c = new OffscreenCanvas(bm.width, bm.height), x = c.getContext('2d'); x.drawImage(bm, 0, 0); return { d: x.getImageData(0, 0, bm.width, bm.height), k: bm.width / innerWidth }; };
  const A = await dec(a), B = await dec(b), k = A.k, g = 14, x0 = Math.max(0, Math.round((r.x + g) * k)), y0 = Math.max(0, Math.round((r.y + g) * k)), x1 = Math.min(A.d.width, Math.round((r.x + r.w - g) * k)), y1 = Math.min(A.d.height, Math.round((r.y + r.h - g) * k)), L = (d, i) => .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2], df = [];
  for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const i = (y * A.d.width + x) * 4, W = A.d.width * 4, v = L(B.d.data, i); if ([i - 12, i + 12, i - 3 * W, i + 3 * W].every(j => Math.abs(L(B.d.data, j) - v) <= 2)) df.push(L(A.d.data, i) - v); }   // بس البكسلات في منطقة فاضية (جيرانها بنفس لون اللوحة)
  const m = df.reduce((p, q) => p + q, 0) / df.length, sd = Math.sqrt(df.reduce((p, q) => p + (q - m) ** 2, 0) / df.length), ab = df.map(q => Math.abs(q - m)).sort((p, q) => p - q); return { shift: +m.toFixed(2), sd: +sd.toFixed(2), p99: Math.round(ab[Math.floor(ab.length * .99)] || 0), n: df.length };
}, [a, b, r]);
if (PART.has('panel')) for (const [w, h] of SIZES) {
  await p.setViewportSize({ width: w, height: h }); await home(); const tag = `${w}x${h}`;
  const panels = { settings: 'settings', play: 'play', 'me-sheet': 'me-sheet', 'lb-pop': 'lb-pop', sheet: 'sheet' };
  for (const [name, id] of Object.entries(panels)) {
    const info = await p.evaluate(async id => {
      const parse = c => { const m = c.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
      const root = document.getElementById(id); if (!root) return { missing: true };
      for (const i of ['play', 'me-sheet', 'settings', 'lb-pop', 'sheet']) { const e = document.getElementById(i); if (e) e.hidden = i !== id; }
      document.body.dataset.screen = id === 'lb-pop' ? 'lobby' : id === 'sheet' ? 'hud' : 'home';
      await Promise.all(document.getAnimations().map(a => { try { a.finish(); } catch { } return a.finished?.catch(() => { }); })); await new Promise(r => setTimeout(r, 150));
      const card = root.firstElementChild, rc = card.getBoundingClientRect(); let cover = 1; for (const e of [root, card]) cover *= 1 - parse(getComputedStyle(e).backgroundColor).a;
      return { alpha: +(1 - cover).toFixed(3), rect: { x: rc.x, y: rc.y, w: rc.width, h: rc.height } };
    }, id);
    if (info.missing) { ok(false, `${tag} لوحة «${name}»: مش موجودة`); continue; }
    const A = (await p.screenshot({ type: 'png' })).toString('base64');
    await p.addStyleTag({ content: `body *:not(#${id}):not(#${id} *):not(:has(#${id})),canvas{visibility:hidden!important}:has(#${id}){background:none!important}` }).then(async h => { await p.waitForTimeout(150); info.B = (await p.screenshot({ type: 'png' })).toString('base64'); await h.evaluate(e => e.remove()); });
    const d = await bleed(A, info.B, info.rect);
    ok(info.alpha >= .93 && d.n > 100 && d.sd <= 1 && d.p99 <= 2, `${tag} لوحة «${name}»: اللي ورا ماببانش (ألفا ${info.alpha}، انحراف الفرق ${d.sd} و99% ${d.p99} من 255)`, { ...d, alpha: info.alpha });
    await p.evaluate(id => { document.getElementById(id).hidden = true; document.body.dataset.screen = 'home'; }, id);
  }
}
if (errs.length) { console.log('أخطاء الصفحة:', [...new Set(errs)].slice(0, 5)); bad += 0; }
ok(!errs.filter(e => !/net::|favicon|Failed to load resource|WebGL|GPU/i.test(e)).length, 'مفيش pageerror', errs.slice(0, 3));
await b.close(); console.log(bad ? `${bad} فشل` : 'كله تمام'); process.exit(MEASURE ? 0 : bad ? 1 : 0);
