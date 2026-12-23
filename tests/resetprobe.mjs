// تشخيص حالة done في القرد على WebKit: نفس تجهيز monkey (سياق جديد في نفس المتصفح ← غرفة ← p1 وهمي ← start) K مرة، مع تتبّع begin/end/handle عند الحَكَم.
// node tests/resetprobe.mjs [url]   BROWSER=webkit   K=12   PORT=9934
import { launch, ctx, page, host, till, scr, sleep } from './chaoslib.mjs';
import { PeerServer } from 'peer';
const base = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), BR = process.env.BROWSER || 'chromium', K = +(process.env.K || 12), PORT = +(process.env.PORT || 9934), Q = `/?debug&ps=127.0.0.1:${PORT}`;
const sv = PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }); const B = await launch(BR); let bad = 0;
for (let i = 1; i <= K; i++) {
  const c = await ctx(B, { tag: 'probe' }), p = await page(c, base + Q); await host(p);
  const r = await p.evaluate(() => { const r = __dn.room, T = window.__tr = []; const w = (k) => { const f = r[k].bind(r); r[k] = (...a) => { const o = f(...a); T.push([k, a[0]?.t || a[0] || '', r.phase, r.enough?.()]); return o; }; }; for (const k of ['begin', 'end', 'drop']) w(k);
    const h = r.handle.bind(r); r.handle = (id, m) => { T.push(['handle', id, m?.t, r.phase, r.enough()]); return h(id, m); };
    r.add('p1', 'كريم'); r.players.p1.gun = 'kaser'; const before = { phase: r.phase, enough: r.enough(), n: r.list.length, keys: Object.keys(r.players), id: r.id }; r.handle('host', { t: 'start' }); return { before, after: { phase: r.phase, enough: r.enough(), n: r.list.length } }; });
  const ok = await till(p, () => __dn.S.mode === 'duel' && __dn.S.screen === 'hud', null, 20000);
  const tr = await p.evaluate(() => ({ tr: window.__tr, phase: __dn.room?.phase, scr: __dn.S.screen, n: __dn.room?.list?.length })).catch(e => ({ err: e.message }));
  console.log(ok ? 'OK  ' : 'FAIL', i, JSON.stringify(r), ok ? '' : JSON.stringify(tr)); if (!ok) bad++;
  await c.close().catch(() => { });
}
console.log(bad ? 'FAIL' : 'OK  ', `${K - bad} من ${K}`); await B.close(); sv.close?.(); process.exit(bad ? 1 : 0);
