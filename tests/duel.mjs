// ماتش حقيقي بالكود الكامل بين متصفحين: Chromium ضد Chromium بسيرفر PeerJS محلي. محاكاة.
// WebKit بتاع Playwright مابيطلّعش ICE candidates من غير كاميرا حقيقية، فماتش Safari لازم موبايل حقيقي.
// FULL=1 بيكمّل لحد 10 قتلات. رابط https: بيتصل بسيرفر الغرف الحقيقي بتاع اللعبة، لأن صفحة https مابتكلمش السيرفر المحلي.
import { open } from './lib.mjs';
import { PeerServer } from 'peer';
const PORT = +(process.env.PORT || 9123), base = process.argv[2] || 'http://127.0.0.1:8080', out = process.env.OUT, full = !!process.env.FULL, cloud = base.startsWith('https'), sv = cloud ? null : PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }); const errs = []; let code = 0;
const look = o => `window.__paint = ${JSON.stringify(o)}; import(new URL('js/eye-core.js', location.href).href).then(m => window.__scene = (x, W, H) => m.mannequin(x, W, H, window.__paint)).catch(() => { });`;
const A = await open('chromium'), B = await open(process.env.B || 'chromium');
try {
  const mk = async ({ c }, n, sees) => { await c.addInitScript(`if (location.protocol.startsWith('http')) { ${look(sees)} } localStorage.setItem('dn-nick', '${n}');`); const p = await c.newPage(); p.setDefaultTimeout(40000); p.on('pageerror', e => errs.push(n + ': ' + e.message)); return p; };
  const a = await mk(A, 'سلمى', { shirt: '#c22f2f', jean: '#d8d2c4' }), b = await mk(B, 'نور', { shirt: '#2f5f9e', jean: '#2b2f3a' }), q = '?debug' + (cloud ? '' : '&ps=127.0.0.1:' + PORT);
  await a.goto(`${base}/${q}`); await a.tap('#go-duel'); await a.tap('#mk'); await a.waitForFunction(() => __dn.room?.code && document.getElementById('code').textContent); const rc = await a.evaluate(() => __dn.room.code);
  await b.goto(`${base}/${q}&r=${rc}`); await b.tap('#go-duel'); await b.tap('#jf button'); await b.waitForFunction(() => __dn.room?.list?.length === 2); await a.waitForFunction(() => __dn.room.list.length === 2);
  for (const p of [a, b]) { await p.tap('#plist button'); await p.waitForFunction(() => Object.keys(__dn.room.list.find(x => x.id !== __dn.room.id).sigs).length > 0); }
  await b.tap('#ready'); await a.waitForFunction(() => !document.getElementById('start').disabled); await a.tap('#start'); for (const p of [a, b]) await p.waitForFunction(() => __dn.S.live);
  await a.waitForFunction(() => __dn.eye.aim?.who); out && await a.screenshot({ path: out + '/duel.png' });
  const press = p => p.evaluate(() => { __dn.S.hold = true; window.__tap = setInterval(() => { __dn.S.hold = true; }, 200); }), lift = p => p.evaluate(() => { clearInterval(window.__tap); __dn.S.hold = false; }); // زي لاعب حقيقي: بيدوس تاني بعد التعمير
  const t0 = Date.now(); await press(a); await a.waitForFunction(() => __dn.room.list.find(p => p.id === __dn.room.id).kills > 0); await lift(a); console.log('OK   قتلة بعد', Date.now() - t0, 'مللي');
  await b.waitForFunction(() => !__dn.S.alive); await b.waitForFunction(() => __dn.S.alive && __dn.S.hp === 100); console.log('OK   رجوع بعد القتلة');
  await b.waitForTimeout(2100); await press(b); await a.waitForFunction(() => __dn.S.hp < 100); await lift(b); console.log('OK   الضيف ضرب صاحب الغرفة كمان');
  if (full) { await press(a); for (const p of [a, b]) await p.waitForFunction(() => __dn.S.screen === 'done', null, { timeout: 190000 }); console.log('OK   الماتش خلص', await b.evaluate(() => document.getElementById('done').innerText.replace(/\s+/g, ' ')));
    for (const [n, p] of [['صاحب الغرفة', a], ['الضيف', b]]) { const t = await p.evaluate(() => document.getElementById('rep')?.innerText.replace(/\s+/g, ' ') || ''), m = /(\d+) من (\d+) طلقة اتحسبت.*الحَكَم قبل (\d+) من (\d+)/.exec(t); const ok = m && +m[3] <= +m[4] && m[4] === m[2]; if (!ok) code = 1; console.log(ok ? 'OK  ' : 'FAIL', `تقرير ${n}: محلي ${m?.[1]} من ${m?.[2]}، الحَكَم قبل ${m?.[3]} من ${m?.[4]}`, ok ? '' : t); } }
} catch (e) { code = 1; console.log('FAIL', e.message.split('\n')[0], /duel\.mjs:\d+:\d+/.exec(e.stack)?.[0]); for (const { c } of [A, B]) for (const p of c.pages()) console.log(await p.evaluate(() => JSON.stringify({ scr: __dn.S.screen, live: __dn.S.live, toast: document.getElementById('toast').textContent, tip: document.getElementById('tip').textContent, info: __dn.eye.info, n: __dn.eye.people.length, torso: __dn.eye.people[0]?.torso, aim: __dn.eye.aim && [__dn.eye.aim.status, __dn.eye.aim.score, __dn.eye.aim.zone], players: __dn.room?.list?.map(p => [p.id, p.hp, p.kills, Object.keys(p.sigs)]) })).catch(e => e.message)); } finally { if (errs.length) { code = 1; console.log(errs); } await A.b.close(); await B.b.close(); process.exit(code); }
