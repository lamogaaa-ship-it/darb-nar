// زمن السلاح في الفريم (GunView.update + render) على المعالج، بإبطاء ×1 و×4. محاكاة Chromium، مش موبايل. شغّله من slot.py timing.
// node tests/fpv-perf.mjs url1 [url2 ...]   (بالتبادل، 3 لفات، 600 فريم لكل سلاح × يمين وشمال)
import { open } from './lib.mjs';
const urls = process.argv.slice(2), res = {}, q = (a, p) => +a[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(3);
for (let r = 0; r < 3; r++) for (const u of urls) for (const slow of [1, 4]) {
  const { b, c } = await open('chromium', { w: 844, h: 390 }), p = await c.newPage(); await p.goto(u + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun); await p.tap('#go-solo'); if (await p.evaluate(() => document.body.dataset.screen === 'warn')) await p.tap('#okwarn'); await p.waitForFunction(() => __dn.S.live);
  const s = await c.newCDPSession(p); await s.send('Emulation.setCPUThrottlingRate', { rate: slow });
  const t = await p.evaluate(async () => {
    const { byId } = await import('/js/weapons.js'), g = __dn.gun, S = __dn.S, up = Object.getPrototypeOf(g).update, gl = g.r.getContext(), px = new Uint8Array(4), L = []; g.update = () => { }; g.render = () => { }; const draw = Object.getPrototypeOf(g).render; setInterval(() => { S.hp = 100; S.alive = true; }, 50);
    for (const id of ['kaser', 'gabbar', 'ladgha']) for (const hand of ['right', 'left']) {
      document.body.dataset.hand = hand; S.cur = id; await g.set(byId[id]); for (let i = 0; i < 60; i++) up.call(g, 1 / 60);
      for (let i = 0; i < 600; i++) { if (i % 6 === 0) g.fire(); if (i === 300) g.reload(1.5); g.adsTo = i % 200 < 100 ? 0 : 1; const t0 = performance.now(); up.call(g, 1 / 60); draw.call(g); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); L.push(performance.now() - t0); }
    }
    document.body.dataset.hand = 'right'; return L;
  });
  (res[`${u} ×${slow}`] ||= []).push(...t); await b.close();
}
for (const k in res) { const a = res[k].sort((x, y) => x - y); console.log(JSON.stringify({ u: k, n: a.length, p50: q(a, .5), p95: q(a, .95), p99: q(a, .99) })); }
