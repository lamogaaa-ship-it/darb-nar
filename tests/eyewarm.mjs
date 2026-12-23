// تسخين العين في أول الماتش (s18 بند 1). محاكاة على الماك: كاميرا وهمية وعروسة مرسومة، دويل خاص عند الحَكَم وخصم وهمي، مش موبايل.
//   python3 .claude/slot.py timing node tests/eyewarm.mjs [url]     SLOW=1|4  LOBBY=ثواني في اللوبي قبل «ابدأ» (8)  LIVE=ثواني بعد «اضرب!» (30)  PORT  N=تكرار (1)
// بيقيس على الخيط الرئيسي (PerformanceObserver longtask وفرق requestAnimationFrame): long tasks بالمللي في الثانية، وعدد الفريمات > 33 و> 50 مللي،
// في 3 فترات: اللوبي، والعدّ (من رسالة start لحد S.live)، وأول LIVE ثانية من الماتش (كل 5 ثواني لوحدهم كمان). ومعاها إمتى كل موديل اتركّب (have) والكشف في الثانية.
// الهدف (s18): أول 30 ثانية long tasks ≤ 20 مللي/ث، وصفر فريم > 50 على ×1.
import { open } from './lib.mjs';
import { PeerServer } from 'peer';
const url = process.argv.find(a => a.startsWith('http')) || 'http://127.0.0.1:8080', E = (k, d) => process.env[k] ?? d, SLOW = +E('SLOW', 1), LOBBY = +E('LOBBY', 8), LIVE = +E('LIVE', 30), N = +E('N', 1);
const scene = `if (location.protocol.startsWith('http')) import(location.origin + '/js/eye-core.js').then(({ mannequin }) => { const part = (shirt, jean) => { const c = document.createElement('canvas'); c.width = 200; c.height = 384; mannequin(c.getContext('2d'), 200, 384, { shirt, jean }); return c; }, A = part('#3a6fb0', '#2b2f3a'), B = part('#b0453a', '#3a3a3a');
  window.__scene = (x, W, H) => { x.fillStyle = '#b9c4c9'; x.fillRect(0, 0, W, H); x.drawImage(A, 45, 0, 110, 384, 10, H * .2, 230, 800); const k = 1004.6 * 1.7 / 11 / 340; x.drawImage(B, 45, 25, 110, 340, W / 2 - 55 * k, H / 2 - 130 * k, 110 * k, 340 * k); }; });
  window.__lt = []; window.__fr = []; try { new PerformanceObserver(l => { for (const e of l.getEntries()) __lt.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch { }
  { let last = 0; const f = t => { if (last) __fr.push([t, t - last]); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); }`;
const rival = async () => { const { signature } = await import('./js/look.js'), f = c => Array.from({ length: 360 }, (_, i) => c[i % 3] + i % 7), s = (a, b) => signature({ up: f(a), mid: f(a), low: f(b), light: [.2, .2, .2] }), r = __dn.room; r.add('p2', 'نور'); r.players.p2.sigs.host = s([190, 40, 40], [210, 200, 190]); r.players.host.sigs.p2 = s([40, 150, 70], [120, 80, 40]); r.handle('host', { t: 'place', place: 'private' }); r.lobby(); };
const PORT = +E('PORT', 9187), sv = PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }), rows = [];
for (let n = 0; n < N; n++) {
  const { b, c } = await open('chromium'); await c.addInitScript(scene); await c.addInitScript(`localStorage.setItem('dn-nick', 'سلمى'); localStorage.setItem('dn-gun', 'saqr');`);
  const p = await c.newPage(); p.setDefaultTimeout(120000); const errs = []; p.on('pageerror', e => errs.push('page: ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/^INFO: Created TensorFlow Lite/.test(m.text())) errs.push('console: ' + m.text().slice(0, 160)); });
  await p.goto(`${url}/?debug&ps=127.0.0.1:${PORT}`); const s = await c.newCDPSession(p); if (SLOW > 1) await s.send('Emulation.setCPUThrottlingRate', { rate: SLOW });
  await p.tap('#go-duel'); await p.tap('#mk'); await p.waitForFunction(() => __dn.room?.code && __dn.room.players?.host); await p.evaluate(rival);
  // سجل الموديلات والكشف كل 200 مللي (من اللوبي)
  await p.evaluate(() => { const L = window.__log = [], e = __dn.eye; let k = '', n0 = e.scans || 0; setInterval(() => { const q = e.cue, h = Object.keys(q?.have || {}).sort().join(','), t = performance.now(); if (h !== k || q?.fitting !== L.at(-1)?.fit) { k = h; L.push({ t, have: h, fit: !!q?.fitting, got: Object.keys(q?.got || {}).join(',') }); } }, 200); });
  const t0 = await p.evaluate(() => performance.now()); await p.waitForTimeout(LOBBY * 1000);
  const PROF = E('PROFILE', ''); if (PROF) { await s.send('Profiler.enable'); await s.send('Profiler.setSamplingInterval', { interval: 500 }); await s.send('Profiler.start'); }   // PROFILE=ثواني بعد «اضرب!»: self time لكل دالة في الخيط الرئيسي من «ابدأ»
  const tS = await p.evaluate(() => { __dn.room.handle('host', { t: 'start' }); return performance.now(); }); await p.waitForFunction(() => __dn.S.live, null, { timeout: 60000, polling: 20 }); const tL = await p.evaluate(() => performance.now());
  if (PROF) { await p.waitForTimeout(+PROF * 1000); const { profile: P } = await s.send('Profiler.stop'); const self = new Map(), dt = P.timeDeltas, byId = new Map(P.nodes.map(n => [n.id, n])); for (let i = 0; i < P.samples.length; i++) { const n = byId.get(P.samples[i]), f = n.callFrame, k = `${f.functionName || '(anon)'} ${f.url.split('/').pop().split('?')[0]}:${f.lineNumber + 1}`; self.set(k, (self.get(k) || 0) + (dt[i] || 0) / 1000); }
    console.log('# PROFILE self ms من «ابدأ» لحد', PROF, 'ث بعد «اضرب!»:', JSON.stringify([...self].filter(([k]) => !/^\(idle\)|^\(program\)|^\(garbage/.test(k) || true).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => [k, Math.round(v)]))); }
  await p.waitForTimeout(Math.max(0, LIVE * 1000 + 200 - (+PROF || 0) * 1000)); const tE = tL + LIVE * 1000;
  const R = await p.evaluate(() => ({ lt: __lt, fr: __fr, log: __log, have: Object.keys(__dn.eye.cue?.have || {}), fit: __dn.eye.cue?.stat?.fit, ms: Math.round(__dn.eye.ms || 0) })); await b.close();
  const win = (a, z) => { const sec = (z - a) / 1000, lt = R.lt.filter(([t]) => t >= a && t < z), fr = R.fr.filter(([t]) => t >= a && t < z); return { s: +sec.toFixed(1), long_ms_s: +(lt.reduce((x, [, d]) => x + d, 0) / sec).toFixed(1), long_n: lt.length, max_long: Math.round(Math.max(0, ...lt.map(([, d]) => d))), fr33: fr.filter(([, d]) => d > 33).length, fr50: fr.filter(([, d]) => d > 50).length, max_fr: Math.round(Math.max(0, ...fr.map(([, d]) => d))) }; };
  const row = { n, SLOW, LOBBY, lobby: win(t0, tS), count: win(tS, tL), live30: win(tL, tE), by5: Array.from({ length: Math.ceil(LIVE / 5) }, (_, i) => { const w = win(tL + i * 5000, tL + (i + 1) * 5000); return `${w.long_ms_s}/${w.fr33}/${w.fr50}`; }).join(' '), fits: R.log.map(l => `${((l.t - tL) / 1000).toFixed(1)}s:${l.have || '-'}${l.fit ? '+fit' : ''}`).join(' '), fitMs: R.fit, have: R.have.join(), ms: R.ms, errs };
  rows.push(row); console.log(JSON.stringify(row));
}
try { sv.close?.(); } catch { }
const m = k => +(rows.reduce((a, r) => a + r.live30[k], 0) / rows.length).toFixed(1);
console.log('# الخلاصة (متوسط)', JSON.stringify({ SLOW, LOBBY, N, live_long_ms_s: m('long_ms_s'), live_fr33: m('fr33'), live_fr50: m('fr50'), count_long_ms_s: +(rows.reduce((a, r) => a + r.count.long_ms_s, 0) / rows.length).toFixed(1) }));
const errs = rows.flatMap(r => r.errs); if (errs.length) { console.log('FAIL أخطاء', errs.slice(0, 5)); process.exit(1); }
process.exit(0);
