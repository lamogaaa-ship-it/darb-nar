// سلاسة الرسم وقت الكشف. node tests/perf.mjs url1 url2 ... (بالتبادل، 3 لفات). محاكاة بإبطاء المعالج.
// GUNS=kaser,sahm,zelzal: نفس الرابط بالأسلحة دي في الإيد بالتبادل (السلاح النادر قصاد العادي)
import { open, lab } from './lib.mjs';
const urls = process.argv.slice(2), slow = +(process.env.SLOW || 4), res = {}; const q = (a, p) => +a[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(1);
const guns = process.env.GUNS?.split(','), runs = guns ? guns.map(g => [urls[0], g]) : urls.map(u => [u, null]);
for (let r = 0; r < 3; r++) for (const [u0, gun] of runs) {
  const u = gun ? `${u0} ${gun}` : u0, { b, c } = await open('chromium'), p = await lab(c, u0); if (gun) await p.evaluate(async id => { const { byId } = await import('/js/weapons.js'); await __dn.gun.set(byId[id]); }, gun); await p.waitForFunction(() => __dn.eye.people.length); const s = await c.newCDPSession(p); await s.send('Emulation.setCPUThrottlingRate', { rate: slow }); await p.waitForTimeout(1500);
  const m = await p.evaluate(() => new Promise(ok => { const g = []; let last = performance.now(), n = 0, at = __dn.eye.at; const t0 = last; (function f(t) { const now = performance.now(); g.push(now - last); last = now; if (__dn.eye.at !== at) { at = __dn.eye.at; n++; } now - t0 < 6000 ? requestAnimationFrame(f) : ok({ g, det: n / 6 }); })(); }));
  (res[u] ||= { g: [], det: [] }).g.push(...m.g); res[u].det.push(m.det); await b.close();
}
for (const u in res) { const g = res[u].g.sort((a, b) => a - b); console.log(JSON.stringify({ u, slow, frame_p50: q(g, .5), p95: q(g, .95), p99: q(g, .99), janky_pct: +(g.filter(x => x > 25).length / g.length * 100).toFixed(1), detect_per_s: res[u].det.map(x => +x.toFixed(1)) })); }
