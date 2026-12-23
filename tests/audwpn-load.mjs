// audwpn: فشل تحميل الموديلات (متصفح، chromium). الفروض اللي بتتفحص:
//  أ) الجديد فشل والقديم موجود   ب) الجديد والقديم فشلوا (سلاح نادر، زي takeRare: gun.set من غير await)   ج) تبديل سريع والوعود بترجع بترتيب معكوس
//  د) فشل تحميل closet/held/armor (هيئة الخصم): toast مش استثناء، واللعبة تكمّل
// من غير AUDWPN_OPEN=1: بيعدّي دايمًا وبيطبع «مفتوح: N». ورا الاختبار slot heavy. node tests/audwpn-load.mjs http://127.0.0.1:8752
import { open, expectFail, lab, openLook } from './lib.mjs';
const url = process.argv[2] || 'http://127.0.0.1:8752', OPEN = process.env.AUDWPN_OPEN === '1', found = [];
const check = (n, ok, v) => { if (!ok) found.push(n); console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const { b, c } = await open('chromium'); expectFail(c, /weapons\/|viewmodel\/|armor|Failed to fetch/);
const solo = async (setup) => { const p = await c.newPage(); p.setDefaultTimeout(60000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); if (setup) await setup(p); await p.addInitScript(`localStorage.setItem('dn-nick', 'سلمى'); localStorage.setItem('dn-gun', 'kaser');`); await p.goto(`${url}/?debug`); await p.waitForFunction(() => window.__dn); await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.live && __dn.S.screen === 'hud' && __dn.gun.gun); await p.waitForTimeout(800); return p; };
const state = p => p.evaluate(() => { const g = __dn.gun; return { w: g.w?.id, mounted: g.gun?.userData.w.id, next: g.next?.userData.w.id ?? null, crash: !!document.getElementById('dn-crash'), chip: !!document.getElementById('dn-chip') }; });
// أ
{ const p = await solo(p => p.route(/\/v2\/saqr\.glb/, r => r.abort('connectionreset')));
  const r = await p.evaluate(async () => { const { byId } = await import('/js/weapons.js'); let t = null; try { await __dn.gun.set(byId.saqr); } catch (e) { t = String(e.message).slice(0, 50); } await new Promise(r => setTimeout(r, 2500)); return t; });
  const s = await state(p); check('أ) الجديد فشل والقديم موجود: مفيش استثناء', r === null, r); check('أ) gun.w = الموديل المعروض', s.w === s.mounted, s); check('أ) مفيش كارت خطأ ولا أخطاء صفحة', !s.crash && !p.errs.length, p.errs); await p.close(); }
// ب
{ const p = await solo(p => p.route(/\/v2\/sahm\.glb|\/weapons\/kaser\.glb/, r => r.abort('connectionreset')));
  // main.js takeRare: gun.ready(w) ناتجها بيتجاهل، وبعدين equip(id) = gun.set(w) من غير await ولا catch
  await p.evaluate(async () => { const { byId } = await import('/js/weapons.js'); window.__r = await __dn.gun.ready(byId.sahm); window.__set = await __dn.gun.set(byId.sahm); });
  await p.waitForTimeout(5000); const s = await state(p), ready = await p.evaluate(() => window.__r);
  check('ب) gun.ready رجّعت false عند فشل الاتنين', ready === false, ready);
  check('ب) gun.set رجّعت false (مارمتش)', await p.evaluate(() => window.__set) === false);
  check('ب) من غير unhandled rejection (إلا ما اتبلّغ)', !p.errs.length, p.errs);
  check('ب) gun.w = الموديل المعروض (السلاح مااتغيّرش لو التحميل فشل)', s.w === s.mounted, s);
  check('ب) مفيش كارت خطأ للاعب', !s.crash, s); await p.close(); }
// ج
{ const p = await solo(async p => { await p.route(/\/v2\/dabbour\.glb/, async r => { await new Promise(x => setTimeout(x, 2500)); r.continue().catch(() => { }); }); });
  const r = await p.evaluate(async () => { const { byId } = await import('/js/weapons.js'), g = __dn.gun, wait = ms => new Promise(r => setTimeout(r, ms));
    const a = g.set(byId.dabbour); await wait(150); const z = g.set(byId.hoga); await wait(150); const a2 = g.set(byId.dabbour); await Promise.allSettled([a, z, a2]); await wait(2500); return g.gun.userData.w.id; });
  const s = await state(p); check('ج1) A (بطيء) ← B ← A: المعروض في الآخر هو المطلوب (A)', s.mounted === 'dabbour' && s.w === 'dabbour' && !s.next, { r, ...s });
  const r2 = await p.evaluate(async () => { const { byId } = await import('/js/weapons.js'), g = __dn.gun, wait = ms => new Promise(r => setTimeout(r, ms)); await g.set(byId.kaser); await wait(1500);
    const slow = g.set(byId.gabbar); await wait(100); await g.set(byId.kaser); await wait(1500); await slow; await wait(1500); return { w: g.w.id, mounted: g.gun.userData.w.id, next: g.next?.userData.w.id ?? null }; });
  check('ج2) طلب بطيء ثم رجوع لسلاح جاهز: الموديل البطيء مايغلبش (kaser)', r2.mounted === 'kaser' && r2.w === 'kaser' && !r2.next, r2);
  check('ج) مفيش أخطاء صفحة', !p.errs.length, p.errs); await p.close(); }
// د1: ملف هيئة الخصم نفسه مش واصل
{ const p = await lab(c, url); await p.route(/viewmodel\/closet\.js/, r => r.abort('connectionreset'));
  await p.evaluate(() => { __dn.dress(); }).catch(() => { }); const t = await p.evaluate(async () => { try { await __dn.dress(); return null; } catch (e) { return 'رفض'; } });
  await p.tap('#labkit'); await p.waitForTimeout(2500); const s = await p.evaluate(() => ({ dis: document.getElementById('labkit').disabled, toast: document.body.innerText.includes('اللوحة ماحملتش'), frames: __dn.S.screen }));
  check('د1) closet.js مش واصل: الزرار بيتفتح تاني ومفيش استثناء', !s.dis && !p.errs.length, { s, errs: p.errs }); await p.close(); }
// د2: armor.glb وموديلات الإيدين -low مش واصلة وLOOK مفتوح
{ const p = await lab(c, url); await p.route(/armor\.glb|-low\.glb/, r => r.abort('connectionreset'));
  await openLook(p).catch(() => { }); await p.waitForTimeout(4500);
  const f = await p.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(), f = () => { n++; performance.now() - t0 > 1200 ? r(n) : requestAnimationFrame(f); }; f(); }));
  check('د2) armor/held مش واصلين: الحلقة شغّالة ومفيش أخطاء صفحة', f > 10 && !p.errs.length, { f, errs: p.errs }); await p.close(); }
await b.close();
console.log(`مفتوح: ${found.length}${found.length ? '\n - ' + found.join('\n - ') : ''}`); process.exit(OPEN && found.length ? 1 : 0);
