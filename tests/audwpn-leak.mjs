// audwpn: تسريب وresize بعدّ حتمي (متصفح، chromium، ماتش تدريب). 3 ماتشات ورا بعض، في كل واحد 1500 طلقة + 30 تبديل + 20 قنبلة.
// بيقارن بعد الماتش 2 وبعد الماتش 3: renderer.info.memory (geometries/textures) وprograms وعدد عناصر DOM وعدد الـlisteners المسجّلة (addEventListener اتغلّف في addInitScript).
// وبعدها resize وسط الماتش 568×320 ↔ 932×430 ↔ طولي 320×568: الكاميرا والنسبة والفوهة جوه الشاشة.
// من غير AUDWPN_OPEN=1: بيعدّي وبيطبع «مفتوح: N».  slot heavy: node tests/audwpn-leak.mjs http://127.0.0.1:8752
import { open } from './lib.mjs';
const url = process.argv[2] || 'http://127.0.0.1:8752', OPEN = process.env.AUDWPN_OPEN === '1', found = [];
const check = (n, ok, v) => { if (!ok) found.push(n); console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const { b, c } = await open('chromium', { w: 915, h: 412 });
await c.addInitScript(() => { const live = new WeakMap(); let n = 0, ids = 0; const id = t => t.__aid ||= ++ids, add = EventTarget.prototype.addEventListener, rm = EventTarget.prototype.removeEventListener;
  const key = (t, type, f, o) => id(t) + '|' + type + '|' + (typeof f === 'function' ? (f.__fid ||= ++ids) : f && (f.__fid ||= ++ids)) + '|' + (typeof o === 'boolean' ? o : !!o?.capture);
  const S = new Map(); EventTarget.prototype.addEventListener = function (type, f, o) { if (f) { const k = key(this, type, f, o); if (!o?.once) S.set(k, (this.id || this.nodeName || this.constructor.name) + ':' + type); } return add.call(this, type, f, o); };
  EventTarget.prototype.removeEventListener = function (type, f, o) { if (f) S.delete(key(this, type, f, o)); return rm.call(this, type, f, o); }; window.__listeners = () => [...S.values()].filter(v => !/^WakeLockSentinel/.test(v)).length; /* sentinel جديد كل ماتش وبيتشال مع الـGC: مش تسريب */ window.__lmap = () => { const m = {}; for (const v of S.values()) m[v] = (m[v] || 0) + 1; return m; }; });
const p = await c.newPage(); p.setDefaultTimeout(120000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
await p.addInitScript(`localStorage.setItem('dn-nick', 'سلمى'); localStorage.setItem('dn-gun', 'gabbar');`);   // LMG: أكبر موديل وسخونة
await p.goto(`${url}/?debug`); await p.waitForFunction(() => window.__dn);
const startMatch = async () => { await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.live && __dn.S.screen === 'hud' && __dn.gun.gun); await p.waitForTimeout(800); };
const G = () => __dn.fx.r.info.memory.geometries;
const play = () => p.evaluate(async () => {
  __dn.drones.blind = 1e9; /* الدرونات ما تضربش: bolt بيتعمل له geometry جديد كل طلقة، وده بيتفحص لوحده تحت */
  const ph = {}, G = () => __dn.fx.r.info.memory.geometries; ph.start = G();
  const S = __dn.S, raf = () => new Promise(r => requestAnimationFrame(r)), key = code => dispatchEvent(new KeyboardEvent('keydown', { code })) || dispatchEvent(new KeyboardEvent('keyup', { code })), W = () => __dn.THREE && null;
  const { byId } = await import('/js/weapons.js'); let shots = 0;
  for (let i = 0; i < 1500; i++) { const w = byId[S.cur]; S.ammo[S.cur] = w.mag; S.next = 0; S.reloading = 0; S.overheated = false; S.heat = 0; S.alive = true; key('Space'); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); shots++; if (i % 40 === 39) await raf(); }
  ph.shots = G();
  for (let i = 0; i < 30; i++) { key('KeyQ'); await raf(); await new Promise(r => setTimeout(r, 40)); }
  ph.swaps = G();
  for (let i = 0; i < 20; i++) { S.frag = 3; S.next = 0; key('KeyG'); await raf(); await new Promise(r => setTimeout(r, 60)); }
  await new Promise(r => setTimeout(r, 2500)); ph.nades = G(); window.__ph = ph; return shots;
});
const snap = () => p.evaluate(() => { const i = __dn.fx.r.info; return { geo: i.memory.geometries, tex: i.memory.textures, prog: i.programs.length, dom: document.getElementsByTagName('*').length, lis: window.__listeners(), nades: __dn.fx.nades.length, arms: __dn.fx.arms.size, pool: __dn.fx.P.live }; });
const snaps = [];
for (let m = 1; m <= 3; m++) { await startMatch(); const shots = await play(); const s = await snap(); s.map = await p.evaluate(() => window.__lmap()); snaps.push(s); console.log('ماتش', m, shots, JSON.stringify({ ...s, map: undefined }), 'geo بالمراحل', JSON.stringify(await p.evaluate(() => window.__ph))); await p.evaluate(() => __dn.home()); await p.waitForTimeout(1200); }
const a = snaps[1], d = snaps[2]; { const df = {}; for (const k of new Set([...Object.keys(a.map), ...Object.keys(d.map)])) if ((a.map[k] || 0) !== (d.map[k] || 0)) df[k] = [a.map[k] || 0, d.map[k] || 0]; console.log('فرق الـlisteners ماتش2→3:', JSON.stringify(df)); } for (const k of ['geo', 'tex', 'lis']) check(`تسريب ${k}: الماتش 3 = الماتش 2`, a[k] === d[k], { m2: a[k], m3: d[k] });
check('dom: الماتش 3 = الماتش 2 (±2: توست/شريحة بتتعمل وبتتشال بالتوقيت)', Math.abs(a.dom - d.dom) <= 2, { m2: a.dom, m3: d.dom });
check('programs: الماتش 3 ≤ الماتش 2 + 1 (shader بيتجمّع أول استخدام)', d.prog <= a.prog + 1, { m2: a.prog, m3: d.prog });
check('مفيش قنابل عالقة بعد الماتش', d.nades === 0 && d.arms === 0, d); check('مفيش أخطاء صفحة', !p.errs.length, p.errs);
// طلقات الدرونات (js/drones.js bolt): كل طلقة geometry×2 وmaterial×2 جديدة، وبتتشال من المشهد من غير dispose
await startMatch();
{ const r = await p.evaluate(async () => { const D = __dn.drones, raf = () => new Promise(r => requestAnimationFrame(r)), g = () => __dn.fx.r.info.memory.geometries; D.blind = 1e9; for (let i = 0; i < 100 && !D.list[0]; i++) await new Promise(r => setTimeout(r, 100)); await new Promise(r => setTimeout(r, 600)); for (let i = 0; i < 3; i++) await raf(); const d = D.list[0]; if (!d) return null; D.bolt(d); for (let i = 0; i < 4; i++) await raf(); await new Promise(r => setTimeout(r, 2800)); const a = g();
    for (let i = 0; i < 200; i++) D.bolt(d); for (let i = 0; i < 4; i++) await raf(); const mid = g(); await new Promise(r => setTimeout(r, 3000)); return { before: a, mid, after: g(), shots: D.shots.length }; });
  check('طلقات الدرونات: بعد ما 200 bolt يتشالوا من المشهد الـgeometries ترجع (مفيش تسريب)', r && r.shots === 0 && r.mid <= r.before && r.after <= r.before, r); }
// resize وسط ماتش رابع
const probe = () => p.evaluate(() => { const g = __dn.gun, W = innerWidth, H = innerHeight, m = g.point('muzzle'); g.update(.016); return { W, H, aspect: +g.cam.aspect.toFixed(3), want: +(W / H).toFixed(3), fov: g.cam.fov, size: g.size, fxw: __dn.fx.w, fxh: __dn.fx.h, res: __dn.fx.res.value.toArray(), scope: g.scope.u.res.value.toArray(), muzzle: m && [Math.round(m.x), Math.round(m.y)], hp: g.hold.position.toArray().map(v => +v.toFixed(3)) }; });
for (const [w, h] of [[568, 320], [932, 430], [320, 568], [932, 430]]) {
  await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(900); const r = await probe();
  check(`resize ${w}×${h}: aspect وFOV ومقاس gun وfx وscope اتحدّثوا`, Math.abs(r.aspect - r.want) < .01 && r.fov === (w < h ? 62 : 46) && r.size[0] === w && r.size[1] === h && r.fxw === w && r.fxh === h && r.res[0] === w && r.scope[0] === w, r);
  check(`resize ${w}×${h}: الفوهة جوه الشاشة والموضع محدود`, r.muzzle && r.muzzle[0] >= 0 && r.muzzle[0] <= w && r.muzzle[1] >= 0 && r.muzzle[1] <= h && r.hp.every(Number.isFinite), r.muzzle);
}
check('مفيش أخطاء صفحة بعد resize', !p.errs.length, p.errs);
await b.close(); console.log(`مفتوح: ${found.length}${found.length ? '\n - ' + found.join('\n - ') : ''}`); process.exit(OPEN && found.length ? 1 : 0);
