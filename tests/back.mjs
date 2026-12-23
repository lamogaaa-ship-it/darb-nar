// زرار الرجوع (أندرويد/popstate) وقفل الطبقات المؤقتة (SHIP aud-ui): history.back() في كل شاشة وطبقة.
//   node tests/back.mjs [url]     KIND=webkit
// القاعدة: الرجوع بيقفل أعلى طبقة مفتوحة (QR، تعديل الأزرار، الإعدادات، الشرح، اللوحات)، ومن شاشة فرعية بيرجع للي قبلها، وجوه الماتش بيفتح تأكيد
// «تخرج من الماتش؟» (مايخرجش على طول)، ومن الرئيسية بيسيب السلوك الافتراضي (back() بترجّع false). التطبيق (Capacitor backButton) بينادي window.__dn.ui.back() نفسها.
// محاكاة Chromium أو WebKit على الجهاز، مش موبايل حقيقي.
import { open } from './lib.mjs';
const base = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), KIND = process.env.KIND || 'chromium'; let bad = 0; const errs = [];
const ok = (c, m, v) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', m, v === undefined ? '' : JSON.stringify(v)); return c; };
const { b, c } = await open(KIND, { w: 844, h: 390, ui: 'clean' });
const go = async (init) => { const p = await c.newPage(); p.setDefaultTimeout(40000); p.on('pageerror', e => errs.push(e.message)); if (init) await p.addInitScript(init); await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun && document.documentElement.classList.contains('ready'), null, { timeout: 90000 }); await p.waitForTimeout(500); await p.touchscreen.tap(3, 3); await p.waitForTimeout(150); return p; };   // أول لمسة بتفعّل حالة history (كروم بيتخطّى اللي من غير تفاعل)
const st = p => p.evaluate(() => ({ screen: document.body.dataset.screen, edit: document.body.classList.contains('edit'), settings: !document.getElementById('settings').hidden, sheet: !document.getElementById('sheet').hidden, sheetT: document.getElementById('sh-t').textContent, play: !document.getElementById('play').hidden, me: !document.getElementById('me-sheet').hidden, qr: !document.getElementById('qr-big').hidden, armed: history.state?.dn === 1, len: history.length }));
// الرجوع بالمتصفح (زي زرار أندرويد على الويب) وبعدها استنى الحدث يتعالج
const hist = async p => { await p.evaluate(() => history.back()); await p.waitForTimeout(450); return st(p); };
const solo = async p => { await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.mode === 'solo' && __dn.S.screen === 'hud' && __dn.S.live, null, { timeout: 90000 }); await p.waitForTimeout(300); };
const has = p => p.evaluate(() => typeof window.__dn?.ui?.back === 'function');

// ---------- 1) الرئيسية: مفيش حاجة تتقفل ----------
{ const p = await go(); ok(await has(p), 'back() متصدّرة على __dn.ui (التطبيق بينادي عليها)');
  ok(await p.evaluate(() => __dn.ui.back()) === false, 'الرئيسية: back() بترجّع false (مفيش حاجة تتقفل، التطبيق يسيب الافتراضي)');
  ok((await st(p)).armed === true, 'الرئيسية: حالة الرجوع متفعّلة بعد أول لمسة'); await p.close(); }

// ---------- 2) الطبقات فوق الرئيسية ----------
for (const [name, openIt, key] of [['الإعدادات', p => p.tap('#go-set'), 'settings'], ['لوحة «العب مع صحابك»', p => p.tap('#go'), 'play'], ['كارتك', p => p.evaluate(() => document.getElementById('st-me').click()), 'me']]) {
  const p = await go(); await openIt(p); await p.waitForTimeout(400); const a = await st(p);
  if (!ok(a[key] === true && a.screen === 'home', `${name}: اتفتحت`, a)) { await p.close(); continue; }
  const r = await hist(p); ok(r[key] === false && r.screen === 'home' && r.armed, `${name}: history.back() قفلها وفضلنا في الرئيسية والرجوع لسه متفعّل`, r);
  await openIt(p); await p.waitForTimeout(300); ok(await p.evaluate(() => __dn.ui.back()) === true && (await st(p))[key] === false, `${name}: back() قفلتها ورجّعت true`); await p.close();
}
// QR الكبير (في اللوبي): بيتقفل بالرجوع قبل أي حاجة
{ const p = await go(); await p.evaluate(() => { __dn.ui.loadout.go('lobby'); document.getElementById('qr-big').hidden = false; }); await p.waitForTimeout(300);
  const r = await hist(p); ok(r.qr === false && r.screen === 'lobby', 'QR الكبير: الرجوع قفله الأول وفضلنا في اللوبي', r);
  const r2 = await hist(p); ok(r2.screen === 'home', 'اللوبي: الرجوع التاني رجّع للرئيسية', r2); await p.close(); }

// ---------- 3) الشاشات الفرعية ----------
for (const [name, scr] of [['الشكر', 'credits'], ['التجهيز', 'loadout'], ['النتيجة', 'done'], ['الإنذار', 'warn']]) {
  const p = await go(); await p.evaluate(s => __dn.ui.loadout.go(s), scr); await p.waitForTimeout(300); const a = await st(p);
  const r = await hist(p); ok(a.screen === scr && r.screen === 'home' && r.armed, `${name}: history.back() رجّع للرئيسية`, [a.screen, r.screen, r.armed]); await p.close();
}
// شاشة «ليه» (الكاميرا): الرجوع = «مش دلوقتي»
{ const p = await go(); await p.evaluate(() => { window.__r = 'pending'; __dn.ui.prime.ask('cam', () => 1).then(v => window.__r = typeof v === 'symbol' ? 'cancel' : v); }); await p.waitForTimeout(300);
  const r = await hist(p); ok(await p.evaluate(() => window.__r) === 'cancel' && !(await p.evaluate(() => __dn.ui.prime.on)), 'شاشة «ليه الكاميرا»: الرجوع = «مش دلوقتي»', r); await p.close(); }

// ---------- 4) جوه التدريب: الرجوع بيفتح تأكيد مش بيخرج، وتاني بيكمّل، و«تعديل الأزرار» بتتقفل الأول ----------
{ const p = await go(); const len0 = (await st(p)).len; await solo(p);
  const a = await st(p); ok(a.screen === 'hud' && !a.sheet, 'تدريب: شغّال من غير ورقة', a);
  const r1 = await hist(p); ok(r1.screen === 'hud' && r1.sheet && /تخرج من/.test(r1.sheetT), 'تدريب: الرجوع فتح تأكيد «تخرج من التدريب؟» ومخرجش', r1);
  const r2 = await hist(p); ok(r2.screen === 'hud' && !r2.sheet, 'تدريب: الرجوع على التأكيد = «كمّل»', r2);
  await p.evaluate(() => { document.body.dataset.mode = 'duel'; }); const r3 = await hist(p); ok(r3.sheet && r3.sheetT === 'تخرج من الماتش؟', 'ماتش: التأكيد بيقول «تخرج من الماتش؟»', r3); await p.evaluate(() => { document.body.dataset.mode = 'solo'; });
  await hist(p);   // كمّل
  // تعديل الأزرار
  await p.tap('#pause'); await p.tap('#set'); await p.tap('#st-move'); await p.waitForTimeout(300); const e = await st(p); ok(e.edit, 'تجهيز: وضع «عدّل الأزرار» شغّال', e);
  const r4 = await hist(p); ok(!r4.edit && r4.screen === 'hud' && !r4.settings, 'تعديل الأزرار: الرجوع قفله (ومحفوظ) وفضلنا في اللعب', r4);
  if (!(await hist(p)).sheet) { await p.tap('#pause'); await p.waitForTimeout(200); } await p.tap('#quit'); await p.waitForFunction(() => __dn.S.screen === 'home'); await p.waitForTimeout(500);
  const z = await st(p); ok(z.screen === 'home' && z.armed && z.len === len0, 'الخروج بزرار «خروج»: الرئيسية، والرجوع متفعّل، وعدد حالات history ماكبرش', { ...z, len0 });
  ok(await p.evaluate(() => __dn.ui.back()) === false, 'الرئيسية بعد الخروج: back() بترجّع false'); await p.close(); }

// ---------- 5) تغيير الشاشة بيقفل كل طبقة مؤقتة (A1): تعديل الأزرار + ماتش خلص ----------
for (const [why, leave] of [['الخروج للرئيسية', () => __dn.home()], ['شاشة النتيجة', () => __dn.ui.loadout.go('done')]]) {
  const p = await go(); await solo(p); await p.tap('#pause'); await p.tap('#set'); await p.tap('#st-move'); await p.waitForTimeout(300);
  await p.evaluate(leave); await p.waitForTimeout(500); const s = await st(p); const bar = await p.evaluate(() => !document.getElementById('editbar').hidden);
  ok(!s.edit && !bar && !s.settings && !s.sheet, `${why} وإنت في «عدّل الأزرار»: كل الطبقات اتقفلت`, { ...s, bar }); await p.close();
}

// ---------- 6) الكاميرا معلّقة: «رجوع» و«كمّل من غير كاميرا» بعد 8 ثواني، من غير ما تتكتم قبلها ----------
{ const p = await go(() => { if (typeof MediaDevices !== 'undefined') MediaDevices.prototype.getUserMedia = () => new Promise(() => { }); });
  await p.tap('#go-solo'); await p.waitForFunction(() => document.getElementById('load').classList.contains('on'), null, { timeout: 30000 }); await p.waitForTimeout(3500);
  const vis = () => p.evaluate(() => { const v = id => { const e = document.getElementById(id), r = e?.getBoundingClientRect(); return !!e && !e.hidden && r.width > 4 && r.height > 4; }; return { back: v('lo-back'), skip: v('lo-skip'), on: document.getElementById('load').classList.contains('on') }; });
  const early = await vis(); ok(!early.back && !early.skip, 'كاميرا معلّقة 3.5 ثانية: لسه مفيش أزرار (مانستعجلش)', early);
  await p.waitForTimeout(6500); const late = await vis(); ok(late.on && late.back && late.skip, 'كاميرا معلّقة 10 ثواني: «رجوع» و«كمّل من غير كاميرا» ظاهرين', late);
  await p.tap('#lo-skip'); await p.waitForFunction(() => __dn.S.mode === 'solo' && __dn.S.screen === 'hud' && __dn.S.live, null, { timeout: 30000 }); ok(true, '«كمّل من غير كاميرا»: دخل التدريب بخلفية سادة');
  await p.close();
  const q = await go(() => { if (typeof MediaDevices !== 'undefined') MediaDevices.prototype.getUserMedia = () => new Promise(() => { }); });
  await q.tap('#go-solo'); await q.waitForFunction(() => !document.getElementById('lo-back').hidden, null, { timeout: 40000 }); await q.tap('#lo-back'); await q.waitForFunction(() => document.body.dataset.screen === 'home' && !document.getElementById('load').classList.contains('on'), null, { timeout: 20000 });
  ok(true, '«رجوع» على الكاميرا المعلّقة: الرئيسية'); await q.close();
  // الكاميرا ردّت بعد الرجوع: مايتفتحش لعب لوحده
  const r = await go(() => { if (typeof MediaDevices !== 'undefined') { const g = MediaDevices.prototype.getUserMedia; MediaDevices.prototype.getUserMedia = function (a) { return new Promise(res => setTimeout(() => res(g.call(this, a)), 11000)); }; } });
  await r.tap('#go-solo'); await r.waitForFunction(() => !document.getElementById('lo-back').hidden, null, { timeout: 40000 }); await r.tap('#lo-back'); await r.waitForTimeout(4000);
  ok(await r.evaluate(() => document.body.dataset.screen === 'home' && !__dn.cam.live), 'الكاميرا ردّت بعد «رجوع»: لسه في الرئيسية والكاميرا مقفولة', await r.evaluate(() => [document.body.dataset.screen, __dn.cam.live])); await r.close(); }

ok(!errs.filter(e => !/net::|favicon|Failed to load resource|WebGL|GPU/i.test(e)).length, 'مفيش pageerror', errs.slice(0, 3));
await b.close(); console.log(bad ? `\n${bad} فحص وقع` : '\nكله تمام'); process.exit(bad ? 1 : 0);
