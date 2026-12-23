// ماتش تاني بعد شاشة النتيجة، بالمسار الحقيقي من غير أي RESET: غرفة ← دخول الضيف ← «ابدأ» ← ماتش لحد النهاية ← «تاني» ← «ابدأ» تاني... N مرة في نفس الجلسة.
// node tests/again.mjs [url]   N=10 (الماتشات)   HOSTB=chromium|webkit (متصفح صاحب الغرفة، الافتراضي BROWSER أو chromium)   GUESTB=chromium|webkit (الضيف)   PORT=9931   KEEP=1 يكمّل بعد أول وقوع
// WebKit بتاع Playwright مابيوصّلش بـWebKit تاني (ICE): لو الاتنين webkit الضيف مابيدخلش (ده من الأداة، مش من اللعبة؛ شوف lobby.mjs). التجميعة المفيدة: HOSTB=webkit GUESTB=chromium، والعكس.
// الماتش بيتقصّر بإن صاحب الغرفة (الحَكَم الحقيقي) بيستقبل ضربات من نفسه ناحية الضيف زي soak.mjs، والهدف قتلة واحدة. باقي الرحلة (التصوير والجاهز والابدأ والتاني) بالأزرار الحقيقية عند الاتنين.
// لكل لفّة: الماتش بدأ عند الطرفين خلال 20 ث؟ phase وscreen، وسجل رسايل الشبكة (cast/handle عند الحَكَم، apply عند الضيف)، وأخطاء الكونسول. محاكاة على الماك.
import { open } from './lib.mjs';
import { PeerServer } from 'peer';
const PORT = +(process.env.PORT || 9931), base = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), N = +(process.env.N || 10), HB = process.env.HOSTB || process.env.BROWSER || 'chromium', GB = process.env.GUESTB || (HB === 'webkit' ? 'chromium' : (process.env.BROWSER || 'chromium')), KEEP = !!process.env.KEEP, START_MS = 20000;
const sv = PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }), errs = [], laps = []; let code = 0;
const look = o => `window.__paint = ${JSON.stringify(o)}; import(new URL('js/eye-core.js', location.href).href).then(m => window.__scene = (x, W, H) => m.mannequin(x, W, H, window.__paint)).catch(() => { });`;
const A = await open(HB), B = await open(GB), Q = `?debug&ps=127.0.0.1:${PORT}`;
const mk = async ({ c }, n, sees) => { await c.addInitScript(`if (location.protocol.startsWith('http')) { ${look(sees)} } localStorage.setItem('dn-nick', '${n}');`); const p = await c.newPage(); p.setDefaultTimeout(40000); p.on('pageerror', e => errs.push(n + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(n + ' console: ' + m.text().slice(0, 160)); }); return p; };
const tap = (p, sel) => p.tap(sel);
// سجل الشبكة: عند الحَكَم كل cast وكل handle وارد، وعند الضيف كل apply. بيتركّب مرة واحدة بعد ما الغرفة تتفتح
const SPY = isHost => { const r = __dn.room, L = window.__net = [], t0 = performance.now(), keep = new Set(['start', 'end', 'ready', 'sync', 'lobby', 'again', 'mode', 'left', 'welcome', 'kit', 'sig', 'away']), add = (d, m) => { if (m && keep.has(m.t)) L.push([Math.round(performance.now() - t0), d, m.t, m.mid ?? '', m.t === 'ready' ? m.on : m.t === 'sync' ? m.phase : m.rejoin ? 'rejoin' : m.abort ? 'abort:' + m.abort : '']); };
  if (isHost) { const c = r.cast.bind(r), h = r.handle.bind(r); r.cast = (m, e) => { add('cast', m); return c(m, e); }; r.handle = (id, m) => { add('in:' + id.slice(0, 3), m); return h(id, m); }; } else { const a = r.apply.bind(r); r.apply = m => { add('apply', m); return a(m); }; } };
const state = p => p.evaluate(() => { const r = __dn.room, g = id => document.getElementById(id), me = r?.list?.find(q => q.id === r.id); return { scr: __dn.S.screen, mode: __dn.S.mode, live: !!__dn.S.live, phase: r?.phase, mid: r?.mid, n: r?.list?.length, host: !!r?.isHost, up: r ? !!(r.isHost || r.up) : null, enough: r?.enough?.(), start: g('start') && { dis: g('start').disabled, hid: g('start').hidden, why: g('start-n')?.textContent }, ready: g('ready') && { dis: g('ready').disabled, hid: g('ready').hidden, on: g('ready').getAttribute('aria-pressed') }, me: me && { ready: me.ready, away: me.away, out: me.out }, pl: r?.list?.map(q => [q.id.slice(0, 4), q.ready ? 'R' : '-', q.away ? 'away' : '', q.out ? 'out' : '', Object.keys(q.sigs || {}).length]), hp: Object.values(r?.players || {}).map(q => [q.id.slice(0, 4), q.away ? 'away' : '', q.out ? 'out' : '', q.ready ? 'R' : '-']), toast: g('toast')?.classList.contains('on') ? g('toast').textContent : '', net: (window.__net || []).slice(-14) }; }).catch(e => ({ err: e.message.slice(0, 100) }));
const till = (p, fn, arg, ms) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
try {
  const a = await mk(A, 'سلمى', { shirt: '#c22f2f', jean: '#d8d2c4' }), b = await mk(B, 'نور', { shirt: '#2f5f9e', jean: '#2b2f3a' });
  console.log(`صاحب الغرفة ${HB}، الضيف ${GB}، ${N} ماتش، ${base}`);
  await a.goto(base + '/' + Q); await a.tap('#go-duel'); await a.tap('#mk'); await a.waitForFunction(() => __dn.room?.code && document.getElementById('code').textContent); const rc = await a.evaluate(() => __dn.room.code);
  await b.goto(`${base}/${Q}&r=${rc}`); await b.tap('#go-duel'); await b.tap('#jf button');
  if (!await till(b, () => __dn.room?.list?.length === 2, null, 40000)) { console.log('FAIL التجهيز: الضيف ما دخلش الغرفة', JSON.stringify(await state(b))); throw new Error('guest-join'); }
  await a.waitForFunction(() => __dn.room.list.length === 2);
  await a.evaluate(SPY, true); await b.evaluate(SPY, false);
  for (let i = 1; i <= N; i++) {
    const L = { i, ok: false, t: Date.now() }; laps.push(L);
    try {
      // تصوير لبس الباقي (بيتصفّر بعد كل ماتش: net.js end() بيمسح sigs وready) ← «جاهز» ← «ابدأ»
      for (const p of [a, b]) { await tap(p, '#plist button'); }
      for (const p of [a, b]) if (!await till(p, () => { const r = __dn.room; return r.list.length === 2 && Object.keys(r.list.find(x => x.id !== r.id).sigs).length > 0; }, null, 30000)) { L.stage = 'sigs'; throw new Error('التصوير ما كملش'); }
      await tap(b, '#ready'); if (!await till(a, () => !document.getElementById('start').disabled, null, 20000)) { L.stage = 'start-disabled'; throw new Error('«ابدأ» فضل مقفول'); }
      if (i === 1) await a.evaluate(() => { const r = __dn.room; r.warmPick = true; r.rules = { ...r.rules, warm: false }; });
      const t1 = Date.now(); await tap(a, '#start');
      const sa = till(a, () => __dn.S.screen === 'hud' && __dn.S.mode === 'duel', null, START_MS), sb = till(b, () => __dn.S.screen === 'hud' && __dn.S.mode === 'duel', null, START_MS); L.start = [await sa, await sb]; L.startMs = Date.now() - t1;
      if (!L.start[0] || !L.start[1]) { L.stage = 'start'; throw new Error(`الماتش ما بدأش (صاحب الغرفة ${L.start[0]}، الضيف ${L.start[1]})`); }
      // الماتش: هدف قتلة واحدة، وصاحب الغرفة بيضرب الضيف من عنده (الحَكَم الحقيقي)
      await a.evaluate(() => { const r = __dn.room; r.goal = 1; const g = r.list.find(q => q.id !== r.id).id; window.__kill = setInterval(() => { if (r.phase !== 'play') return clearInterval(window.__kill); r.handle(r.id, { t: 'hit', target: g, w: r.players[r.id].kit.main, dist: 3, part: 'chest', hd: 1 }); }, 150); });
      for (const p of [a, b]) if (!await till(p, () => __dn.S.screen === 'done', null, 120000)) { L.stage = 'done'; throw new Error('شاشة النتيجة ما ظهرتش'); }
      await a.waitForTimeout(400); L.done = true;
      // «تاني»: بيرجع للوبي. اللاعب الحقيقي بيدوس الزرار عند الاتنين
      for (const p of [a, b]) { await tap(p, '#again'); }
      for (const p of [a, b]) if (!await till(p, () => __dn.S.screen === 'lobby' && __dn.room?.list?.length === 2, null, 20000)) { L.stage = 'lobby'; throw new Error('الرجوع للوبي ما تمّش'); }
      L.ok = true; console.log('OK  ', 'ماتش', i, `بدأ خلال ${L.startMs}ms`);
    } catch (e) {
      L.err = e.message.split('\n')[0]; code = 1; console.log('FAIL', 'ماتش', i, L.stage || '', L.err);
      for (const [n, p] of [['صاحب الغرفة', a], ['الضيف', b]]) console.log('   ', n, JSON.stringify(await state(p)));
      if (!KEEP) break;
    }
  }
  const ok = laps.filter(l => l.ok).length; console.log(`${ok === N ? 'OK  ' : 'FAIL'} ${ok} من ${N} ماتش اتعادوا (${HB} صاحب غرفة، ${GB} ضيف)`); if (ok !== N) code = 1;
} catch (e) { code = 1; console.log('FAIL', e.message.split('\n')[0]); }
finally { if (errs.length) { console.log('أخطاء الصفحات:', [...new Set(errs)].slice(0, 8)); if (errs.some(e => !/Failed to load resource/.test(e))) code = 1; } console.log('LAPS ' + JSON.stringify(laps.map(l => ({ i: l.i, ok: l.ok, stage: l.stage, startMs: l.startMs, err: l.err })))); await A.b.close().catch(() => { }); await B.b.close().catch(() => { }); sv.close?.(); process.exit(code); }
