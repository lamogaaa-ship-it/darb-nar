// audwpn: طلقات الدرونات (js/drones.js bolt) وdt شاذ على gun.update: عدّ الـgeometries ثابت بعد 200 طلقة (متصفح، chromium، ماتش تدريب واحد). slot heavy:
// node tests/audwpn-bolt.mjs http://127.0.0.1:8752
import { open, expectFail } from './lib.mjs';
const url = process.argv[2] || 'http://127.0.0.1:8752', found = [];
const check = (n, ok, v) => { if (!ok) found.push(n); console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const { b, c } = await open('chromium'); expectFail(c, /dabbour/); const p = await c.newPage(); p.setDefaultTimeout(60000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
await p.addInitScript(`localStorage.setItem('dn-nick', 'سلمى'); localStorage.setItem('dn-gun', 'kaser');`);
await p.goto(`${url}/?debug`); await p.waitForFunction(() => window.__dn); await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.live && __dn.S.screen === 'hud' && __dn.gun.gun); await p.waitForTimeout(800);
const r = await p.evaluate(async () => { const D = __dn.drones, raf = () => new Promise(r => requestAnimationFrame(r)), g = () => __dn.fx.r.info.memory.geometries, wait = ms => new Promise(r => setTimeout(r, ms)); D.blind = 1e9;
  for (let i = 0; i < 100 && !D.list[0]; i++) await wait(100); await wait(600); for (let i = 0; i < 3; i++) await raf(); const d = D.list[0]; if (!d) return null;
  D.bolt(d); for (let i = 0; i < 4; i++) await raf(); await wait(2800); const before = g(); // الأولى بتسجّل الـgeometry المشتركة مرة واحدة
  for (let i = 0; i < 200; i++) D.bolt(d); for (let i = 0; i < 4; i++) await raf(); const mid = g(); await wait(3000); return { before, mid, after: g(), shots: D.shots.length }; });
check('بعد 200 طلقة درون: الـgeometries ثابتة (مفيش geometry جديدة لكل طلقة)', r && r.shots === 0 && r.mid === r.before && r.after === r.before, r); // gun.update مع dt سالب أو NaN (أول فريم): ads والتبديل مايتحرّكوش
{ const r = await p.evaluate(() => { const g = __dn.gun; g.adsTo = 1; g.ads = .3; g.swap = .5; const out = []; for (const dt of [-.5, NaN]) { g.update(dt); out.push([g.ads, g.swap]); } return out; });
  check('gun.update(dt سالب/NaN): ads وswap ثابتين', r.every(([a, w]) => a === .3 && w === .5), r); }
// equip: التبديل لسلاح موديله مش واصل (الجديد والقديم): S.cur والذخيرة والاسم يفضلوا للمعروض (kaser)، مش للي فشل
{ const q = await c.newPage(); q.setDefaultTimeout(60000); q.errs = []; q.on('pageerror', e => q.errs.push(e.message)); await q.route(/dabbour/, r => r.abort('connectionreset'));
  await q.addInitScript(`localStorage.setItem('dn-nick', 'سلمى'); localStorage.setItem('dn-gun', 'kaser');`); await q.goto(`${url}/?debug`); await q.waitForFunction(() => window.__dn); await q.tap('#go-solo'); await q.waitForFunction(() => __dn.S.live && __dn.S.screen === 'hud' && __dn.gun.gun); await q.waitForTimeout(800);
  const r = await q.evaluate(async () => { const S = __dn.S, { byId } = await import('/js/weapons.js'); S.main = 'dabbour'; S.ammo.dabbour = byId.dabbour.mag; S.ammo.kaser = 7; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ' })); const first = S.cur; await new Promise(r => setTimeout(r, 3500));
    return { first, cur: S.cur, w: __dn.gun.w?.id, mounted: __dn.gun.gun?.userData.w.id, ammo: document.getElementById('ammo').textContent, mag: document.getElementById('magz').textContent, want: byId.kaser.mag }; });
  check('equip: السلاح الجديد فشل: S.cur وgun.w والمعروض kaser', r.first === 'dabbour' && r.cur === 'kaser' && r.w === 'kaser' && r.mounted === 'kaser', r); check('equip: الذخيرة والخزنة في الـHUD بتاعة المعروض', r.ammo === '7' && r.mag === String(r.want), r); check('equip: مفيش أخطاء صفحة', !q.errs.length, q.errs); await q.close(); }
check('مفيش أخطاء صفحة', !p.errs.length, p.errs);
await b.close(); console.log(found.length ? 'FAIL\n - ' + found.join('\n - ') : 'PASS audwpn-bolt'); process.exit(found.length ? 1 : 0);
