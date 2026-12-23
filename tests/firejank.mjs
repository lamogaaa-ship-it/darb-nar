// فريمات فوق 25 مللي تحت ضرب متواصل، ومين أخد الوقت في كل فريم طويل. ماتش بخصم مرسوم (foe)، معالج أبطأ 4 مرات. محاكاة على الماك، مش موبايل.
// كل لفة متصفح جديد، فأول طلقة هي أول طلقة بجد (الـshaders والأصوات والخانات لسه ماتعملتش في الماتش ده).
//   node tests/firejank.mjs url1 [url2 ...]     (بالتبادل، RUNS لفات)
//   SIDE=1: الخصم على جنب والعلامة على الحيطة (كل الطلقات طايشة على سطح). ورابط|زيادة: نفس السيرفر بزيادة، زي http://127.0.0.1:8311|&surf=1
//   MIN=1.5 (أقل جزء بيتكتب بالمللي)  TRACE=مسار (trace لكل لفة)  GUN=kaser  SECS=10  SLOW=4  RUNS=3  PORT=9311  Q=&surf=1 (زيادة على الرابط)  AIM=off (العلامة برّه الخصم = كل الطلقات طايشة)
import { open, foe, settled } from './lib.mjs'; import { PeerServer } from 'peer';
const urls = process.argv.slice(2).map(u => u.replace(/\/$/, '')), PORT = +(process.env.PORT || 9311), GUN = process.env.GUN || 'kaser', SECS = +(process.env.SECS || 10), SLOW = +(process.env.SLOW || 4), RUNS = +(process.env.RUNS || 3), XQ = process.env.Q || '', AIM = process.env.AIM || 'on';
PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }); const res = {}, bad = [], SIDE = process.env.SIDE === '1';
const SCENE = () => { window.__bg = '#8a5a32'; window.__dx = 0; import(location.origin + '/js/eye-core.js').then(m => { window.__scene = (x, W, H) => { x.fillStyle = window.__bg; x.fillRect(0, 0, W, H); const u = H / 384; x.save(); x.translate(window.__dx * W, 0); x.beginPath(); x.rect(W / 2 - 70 * u, 0, 140 * u, H); x.clip(); m.mannequin(x, W, H); x.restore(); }; }).catch(() => { }); };
for (let r = 0; r < RUNS; r++) for (const u of urls) {
  const [U, UQ = ''] = u.split('|'), { b, c } = await open('chromium', { w: 844, h: 390, ui: 'clean' }); await c.addInitScript(() => localStorage.setItem('dn-nick', 'سلمى')); if (SIDE) await c.addInitScript(SCENE); const p = await c.newPage(); p.setDefaultTimeout(60000); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => /fx (rehearse|atlas|surf)/.test(m.text()) && errs.push(m.text()));
  try {
    await p.goto(`${U}/?debug&ps=127.0.0.1:${PORT}${XQ}${UQ}`); await foe(p); await settled(p); if (SIDE) await p.evaluate(() => { window.__dx = .4; return new Promise(r => setTimeout(r, 1500)); });
    await p.evaluate(async ({ gun, aim }) => { const D = __dn, { byId } = await import('/js/weapons.js'); D.room.rules.heal = false; D.S.main = D.S.cur = gun; D.S.ammo[gun] = byId[gun].mag; await D.gun.set(byId[gun]); for (const q of [D.room.players.p1, D.room.list.find(q => q.id === 'p1')]) q.hp = 1e6; /* الخصم مابيموتش: ضرب متواصل على جسم ظاهر طول القياس */ }, { gun: GUN, aim: AIM });
    const s = await c.newCDPSession(p); await s.send('Emulation.setCPUThrottlingRate', { rate: SLOW }); await p.waitForTimeout(1500);
    const TR = process.env.TRACE && `${process.env.TRACE}-${r}-${urls.indexOf(u)}.json`, ev = []; if (TR) { s.on('Tracing.dataCollected', d => ev.push(...d.value)); await s.send('Tracing.start', { categories: 'devtools.timeline,v8,v8.execute,blink,gpu,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.frame,disabled-by-default-v8.cpu_profiler,blink.user_timing', transferMode: 'ReportEvents' }); }
    const m = await p.evaluate(({ secs, aim, min }) => new Promise(ok => {
      const D = __dn, parts = {}, cur = {}, wrap = (o, k, name) => { const f = o?.[k]; if (typeof f !== 'function') return; o[k] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { cur[name] = (cur[name] || 0) + performance.now() - t; } }; };
      const r = D.gun.r; for (const [o, ks, n] of [[D.fx, ['frame', 'back', 'front', 'render', 'update', 'muzzle', 'tracer', 'hit', 'kill', 'impact', 'surf'], 'fx'], [D.fx, ['drawNums', 'drawMark', 'motes', 'drawArcs', 'drawSeal', 'drawArms', 'drawWarns', 'pass'], 'fx'], [D.fx.P, ['step'], 'fx.P'], [D.fx.lens, ['step'], 'fx.lens'], [D.fx.B, ['end'], 'fx.B'], [D.fx.F, ['end'], 'fx.F'], [D.fx.hits, ['fire', 'step', 'add'], 'fx.hits'], [D.cine, ['begin', 'end', 'kick', 'pulse'], 'cine'], [D.gun, ['fire', 'render', 'update', 'motion'], 'gun'], [D.eye, ['step', 'shoot'], 'eye'], [D.eye.cue, ['fire'], 'cue'], [D.ui.cards, ['update'], 'cards'], [D.sfx, ['gun', 'hit', 'head', 'killShot', 'shield', 'thud'], 'sfx'], [D.ui.reticle, ['mark', 'why', 'aim'], 'ret'], [r, ['compile'], 'gl'], [D.room, ['send'], 'net']]) for (const k of ks) wrap(o, k, n + '.' + k);
      if (aim === 'off') { D.eye.shoot = () => null; if (D.eye.cue) D.eye.cue.fire = () => false; }
      const g = [], long = []; let last = performance.now(), shots = 0, first = 0, ammo = D.S.ammo[D.S.cur]; const t0 = last; let held = false;
      (function f() {
        const n = performance.now(), dt = n - last; last = n; const a = D.S.ammo[D.S.cur]; if (a < ammo) { shots += ammo - a; if (!first) { first = n; performance.mark('shot0'); } } ammo = a;
        if (held) { g.push(dt); if (dt > 25) performance.mark('long ' + dt.toFixed(1)), long.push({ at: +(n - first).toFixed(0), dt: +dt.toFixed(1), shots, parts: Object.fromEntries(Object.entries(cur).filter(([, v]) => v > min).sort((x, y) => y[1] - x[1]).map(([k, v]) => [k, +v.toFixed(1)])) }); }
        for (const k in cur) { parts[k] = (parts[k] || 0) + cur[k]; delete cur[k]; }
        if (!held && n - t0 > 800) { held = true; dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); }
        if (n - t0 < secs * 1000 + 800) requestAnimationFrame(f); else { dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); ok({ g, long, t0: performance.timeOrigin + first, shots, parts: Object.fromEntries(Object.entries(parts).sort((x, y) => y[1] - x[1]).slice(0, 14).map(([k, v]) => [k, +v.toFixed(0)])) }); }
      })();
    }), { secs: SECS, aim: AIM, min: +(process.env.MIN || 1.5) });
    if (TR) { const done = new Promise(k => s.once('Tracing.tracingComplete', k)); await s.send('Tracing.end'); await done; (await import('node:fs')).writeFileSync(TR, JSON.stringify({ traceEvents: ev })); }
    const R = res[u] ||= { g: [], long: [], shots: [], parts: [] }; R.g.push(...m.g); R.long.push(m.long); R.shots.push(m.shots); R.parts.push(m.parts);
    if (errs.length) bad.push(u + ': ' + errs.slice(0, 2).join(' | '));
  } catch (e) { bad.push(u + ': ' + e.message.split('\n')[0]); } finally { await b.close(); }
}
const q = (a, p) => +a[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(1);
for (const u in res) { const R = res[u], g = R.g.sort((a, b) => a - b); console.log(JSON.stringify({ u, side: SIDE, gun: GUN, slow: SLOW, aim: AIM, n: g.length, over25: g.filter(x => x > 25).length, per_run: R.long.map(l => l.length), p50: q(g, .5), p95: q(g, .95), max: +g[g.length - 1].toFixed(1), shots: R.shots, long: R.long, parts: R.parts })); }
if (bad.length) console.log(JSON.stringify({ bad })); process.exit(bad.length ? 1 : 0);
