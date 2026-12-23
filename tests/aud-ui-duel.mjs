// تدقيق حالات الشاشات (aud-ui): ماتش دويل في صفحة واحدة (صاحب الغرفة حقيقي، والخصم p1 مضاف محليًا زي tests/lib.mjs foe)، وسيرفر إشارة محلي.
//   PORT=9731 node tests/aud-ui-duel.mjs [url=http://127.0.0.1:8080]
// محاكاة Chromium، مش موبايل حقيقي. الأحداث: العدّ، إيقاف، خلفية/رجوع، نهاية ماتش والإعدادات مفتوحة، ماتش تاني وتالت، خروج في العدّ، النت يقطع في اللوبي.
import { PeerServer } from 'peer';
import { open } from './lib.mjs';
const base = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), PORT = +(process.env.PORT || 9731); let bad = 0;
const ok = (c, m, v) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', m, v === undefined ? '' : JSON.stringify(v)); return c; };
const sv = PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }), errs = [];
const { b, c } = await open('chromium', { w: 844, h: 390 }); await c.addInitScript(() => { try { localStorage.setItem('dn-nick', 'سلمى'); } catch { } });
const p = await c.newPage(); p.setDefaultTimeout(40000); p.on('pageerror', e => errs.push(e.message));
await p.addInitScript(() => { window.__iv = new Set(); const si = window.setInterval, ci = window.clearInterval; window.setInterval = (...a) => { const id = si(...a); __iv.add(id); return id; }; window.clearInterval = id => { __iv.delete(id); return ci(id); }; window.__reg = new Map(); const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener; const key = (t, f, o) => (typeof o === 'object' ? !!o?.capture : !!o) + '|' + t; EventTarget.prototype.addEventListener = function (t, f, o) { if (this === window || this === document) { const k = key(t, f, o); let m = __reg.get(this) || __reg.set(this, new Map()).get(this); let s = m.get(k) || m.set(k, new Set()).get(k); s.add(f); } return add.call(this, t, f, o); }; EventTarget.prototype.removeEventListener = function (t, f, o) { __reg.get(this)?.get(key(t, f, o))?.delete(f); return rem.call(this, t, f, o); }; Object.defineProperty(window, '__ls', { get() { const r = {}; for (const m of __reg.values()) for (const [k, s] of m) r[k] = (r[k] || 0) + s.size; return r; } }); });
await p.goto(`${base}/?debug&ps=127.0.0.1:${PORT}`); await p.waitForFunction(() => window.__dn && document.documentElement.classList.contains('ready'));
const hit = (sel) => p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return 'missing'; const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t && (t === e || e.contains(t)) ? true : (t ? (t.id || t.className || t.tagName) : 'none'); }, sel);
const snap = () => p.evaluate(() => ({ iv: __iv.size, ls: { ...__ls }, cls: [...document.body.classList].filter(x => !/^(gun3d)$/.test(x)).sort().join(' '), screen: document.body.dataset.screen }));
const S = () => p.evaluate(() => ({ mode: __dn.S.mode, screen: __dn.S.screen, live: __dn.S.live, alive: __dn.S.alive, hold: __dn.S.hold, seq: !document.getElementById('go-count').hidden || !document.getElementById('go-card').hidden }));
const till = (fn, arg, ms = 30000) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

// ---------- فتح غرفة، خصم محلي، وبداية ----------
await p.tap('#go-duel'); await p.tap('#mk'); await till(() => __dn.room?.code && __dn.S.screen === 'lobby' && !document.getElementById('room').hidden, null, 90000);
ok(await hit('#lb-back') === true, 'اللوبي: «رجوع» قابل للمس', await hit('#lb-back'));
await p.evaluate(() => { const r = __dn.room; r.add('p1', 'كريم'); r.players.p1.gun = 'kaser'; });
const start = async () => { await p.evaluate(() => __dn.room.handle('host', { t: 'start' })); return till(() => __dn.S.mode === 'duel' && __dn.S.screen === 'hud'); };
const base0 = await snap();

// ---------- 1) ماتش 1: العدّ. إيقاف أثناء العدّ، خلفية/رجوع أثناء العدّ، وبعدها الضرب بيتفتح ----------
ok(await start(), 'ماتش 1 بدأ');
ok((await S()).live === false, 'أثناء العدّ: الضرب مقفول');
await p.tap('#pause'); ok(await p.evaluate(() => !document.getElementById('sheet').hidden), 'إيقاف أثناء العدّ: الورقة ظهرت');
ok(await hit('#resume') === true, 'ورقة الإيقاف: «كمّل» قابل للمس', await hit('#resume')); await p.tap('#resume');
await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(1500);
await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
ok(await till(() => __dn.S.live === true, null, 12000), 'عدّ + خلفية/رجوع: الضرب اتفتح في الآخر');
await p.waitForTimeout(1500); ok(await p.evaluate(() => document.getElementById('go-count').hidden && document.getElementById('go-card').hidden), 'بعد «اضرب!»: العدّ والكارت اتشالوا');
ok(await hit('#pause') === true, 'ماتش: «إيقاف» قابل للمس', await hit('#pause'));

// ---------- 2) النهاية وإنت في «عدّل الأزرار» (الإعدادات من ورقة الإيقاف) ----------
await p.tap('#pause'); await p.tap('#set'); await p.tap('#st-move'); ok(await p.evaluate(() => document.body.classList.contains('edit')), 'تجهيز: وضع التعديل شغّال');
await p.evaluate(() => __dn.room.end()); ok(await till(() => __dn.S.screen === 'done'), 'النهاية وصلت: شاشة النتيجة'); await p.waitForTimeout(600);
const e = await p.evaluate(() => ({ edit: document.body.classList.contains('edit'), bar: !document.getElementById('editbar').hidden, set: !document.getElementById('settings').hidden }));
ok(!e.edit && !e.bar, 'A1) النهاية وإنت في «عدّل الأزرار»: الوضع اتقفل', e);
ok(await hit('#again') === true && await hit('#dhome') === true, 'A1) شاشة النتيجة: «ارجع للغرفة» و«الرئيسية» قابلين للمس', { again: await hit('#again'), dhome: await hit('#dhome') });
if (e.edit) { await p.tap('#ed-ok'); ok(await p.evaluate(() => !document.getElementById('settings').hidden), 'معلومة: «تمام» بيفتح الإعدادات فوق شاشة النتيجة (done)'); await p.tap('#st-close'); }
// نهاية وإنت في الإعدادات العادية (مش التعديل)
// ---------- 3) ماتش 2 وماتش 3: حالة ما بتتنسخش ----------
const cycle = async n => {
  await p.evaluate(() => document.getElementById('again').click()); ok(await till(() => __dn.S.screen === 'lobby'), `ماتش ${n}: «ارجع للغرفة» رجّع اللوبي`);
  ok(await hit('#lb-back') === true, `ماتش ${n}: اللوبي «رجوع» قابل للمس`, await hit('#lb-back'));
  ok(await p.evaluate(() => getComputedStyle(document.getElementById('hud')).display === 'none'), `ماتش ${n}: الـHUD مخفي في اللوبي`);
  ok(await start(), `ماتش ${n} بدأ`); await till(() => __dn.S.live === true, null, 12000); await p.waitForTimeout(1200);
  const s = await p.evaluate(() => ({ feed: document.getElementById('feed').children.length, dead: document.getElementById('hud').classList.contains('dead'), dc: !document.getElementById('dc').hidden, banner: document.getElementById('banner').textContent, edit: document.body.classList.contains('edit'), wheel: document.body.classList.contains('wheel'), dazed: document.body.classList.contains('dazed'), scoped: document.body.classList.contains('scoped'), sheet: !document.getElementById('sheet').hidden, settings: !document.getElementById('settings').hidden, fire: document.getElementById('fire').disabled, hp: document.getElementById('hp').textContent, live: __dn.S.live }));
  ok(!s.dead && !s.dc && !s.edit && !s.wheel && !s.dazed && !s.scoped && !s.sheet && !s.settings && !s.fire && s.live && !s.banner && s.hp === '100', `ماتش ${n}: الـHUD نضيف ومفيش حاجة فاضلة من اللي قبله`, s);
  ok(await hit('#pause') === true, `ماتش ${n}: «إيقاف» قابل للمس`, await hit('#pause'));
  await p.evaluate(() => __dn.room.end()); ok(await till(() => __dn.S.screen === 'done'), `ماتش ${n}: النهاية`);
};
await cycle(2); const mid = await snap(); await cycle(3); const end3 = await snap();
ok(end3.iv <= mid.iv, 'A5) المؤقتات (setInterval) ماتزيدش بين ماتش 2 و3', { 2: mid.iv, 3: end3.iv });
const grow = Object.keys(end3.ls).filter(k => end3.ls[k] > (mid.ls[k] || 0));
ok(!grow.length, 'A5) listeners جديدة على window/document مع كل ماتش (تراكم)', grow.map(k => `${k}: ${mid.ls[k] || 0}→${end3.ls[k]}`));

// ---------- 4) ماتش 4: خروج من الماتش أثناء العدّ ----------
await p.evaluate(() => document.getElementById('again').click()); await till(() => __dn.S.screen === 'lobby'); ok(await start(), 'ماتش 4 بدأ');
ok((await S()).seq, 'ماتش 4: العدّ شغّال'); await p.tap('#pause'); await p.tap('#quit'); await till(() => __dn.S.screen === 'home'); await p.waitForTimeout(6500);
const q = await S(); ok(q.mode === '' && q.screen === 'home' && !q.live && !q.seq, 'خروج أثناء العدّ: رجع للرئيسية ومفيش حاجة اتفتحت بعدها', q);
ok(await p.evaluate(() => document.getElementById('go-count').hidden && document.getElementById('go-card').hidden && document.getElementById('sheet').hidden), 'خروج أثناء العدّ: العدّ والكارت والورقة مقفولين');
ok(await hit('#go') === true, 'الرئيسية بعد الخروج: «العب» قابل للمس', await hit('#go'));
const fin = await snap(); ok(fin.iv <= base0.iv + 1, 'A5) بعد الخروج للرئيسية: المؤقتات رجعت لقريب من الأول', { قبل: base0.iv, بعد: fin.iv });
ok(fin.cls === base0.cls || fin.cls.replace(/\bcalm\b/, '').trim() === base0.cls.replace(/\bcalm\b/, '').trim(), 'بعد 4 ماتشات: كلاسات body زي الأول', { قبل: base0.cls, بعد: fin.cls });

// ---------- 5) اللوبي: النت يقطع ويرجع، والموبايل يصحى ----------
await p.tap('#go-duel'); await p.tap('#mk'); ok(await till(() => __dn.room?.code && __dn.S.screen === 'lobby' && !document.getElementById('room').hidden, null, 90000), 'غرفة جديدة بعد الرجوع للرئيسية');
await c.setOffline(true); await p.evaluate(() => dispatchEvent(new Event('offline'))); await p.waitForTimeout(400);
ok(await p.evaluate(() => !document.getElementById('lb-net').hidden), 'النت قطع في اللوبي: الشريحة ظهرت'); ok(await hit('#lb-back') === true, 'النت قاطع: «رجوع» قابل للمس', await hit('#lb-back'));
await c.setOffline(false); await p.evaluate(() => dispatchEvent(new Event('online'))); await p.waitForTimeout(2600);
ok(await p.evaluate(() => document.getElementById('lb-net').hidden), 'النت رجع: الشريحة اتشالت بعد ثانيتين');
await p.tap('#lb-back'); ok(await till(() => __dn.S.screen === 'home'), 'رجوع من اللوبي للرئيسية');

ok(!errs.length, 'مفيش pageerror', errs.slice(0, 5));
await b.close(); sv.close?.(); console.log(bad ? `\n${bad} فحص وقع` : '\nكله تمام'); process.exit(bad ? 1 : 0);
