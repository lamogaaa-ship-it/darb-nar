// تدقيق حالات الشاشات (aud-ui): اللي مايحتاجش شبكة. صفحة واحدة، تدريب (solo)، وكاميرا وهمية.
//   node tests/aud-ui-solo.mjs [url=http://127.0.0.1:8080]
// محاكاة Chromium على الجهاز، مش موبايل حقيقي. كل فحص بيتطبع OK أو FAIL، والخروج 1 لو فيه FAIL.
// الأخطاء اللي بتتثبت هنا (اتكتب قصادها رقم في .claude/run/ship/aud-ui.md): A1 وضع «عدّل الأزرار» بيعدّي لشاشات تانية، A3 الكاميرا اتسحبت في نص اللعب من غير رسالة، A4 الكاميرا معلّقة من غير زرار رجوع
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { open } from './lib.mjs';
const base = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''); let bad = 0;
const ok = (c, m, v) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', m, v === undefined ? '' : JSON.stringify(v)); return c; };
const root = new URL('..', import.meta.url).pathname;

// ---------- 0) زرار الرجوع: مفيش أي معالج في الكود (بالقراية). على الجهاز بس بيتأكد إيه اللي بيحصل، فده فحص غياب مش فحص سلوك ----------
{
  const walk = d => readdirSync(d).flatMap(f => { const p = d + '/' + f; return statSync(p).isDirectory() ? (/node_modules|vendor|assets|\.git|build|www/.test(f) ? [] : walk(p)) : /\.(js|mjs|java|kt)$/.test(f) ? [p] : []; });
  const files = [...walk(root + 'js'), ...walk(root + 'app/plugins'), root + 'app/android/app/src/main/java/com/darbnar/game/MainActivity.java'];
  const hit = files.filter(f => /backButton|popstate|onBackPressed|OnBackPressedCallback|handleOnBackPressed/.test(readFileSync(f, 'utf8')));
  ok(hit.length > 0, 'A2) فيه معالج لزرار رجوع أندرويد/popstate في الكود (js وplugins وMainActivity)', hit.map(f => f.replace(root, '')));
}

const { b, c } = await open('chromium', { w: 844, h: 390 });
const errs = []; const go = async () => { const p = await c.newPage(); p.setDefaultTimeout(30000); p.on('pageerror', e => errs.push(e.message)); await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn && document.documentElement.classList.contains('ready')); return p; };
const solo = async p => { await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.mode === 'solo' && __dn.S.screen === 'hud' && __dn.S.live, null, { timeout: 60000 }); };
// العنصر قابل للمس فعلًا: أول عنصر تحت نقطة منتصفه هو هو أو ابنه
const hit = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return 'missing'; const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t && (t === e || e.contains(t)) ? true : (t ? (t.id || t.className || t.tagName) : 'none'); }, sel);
const body = p => p.evaluate(() => [...document.body.classList].sort().join(' '));

// ---------- 1) كل الشاشات: الزرار الأساسي قابل للمس، وأي طبقة تانية مش واكلة اللمس ----------
{
  const p = await go();
  ok(await hit(p, '#go') === true, 'الرئيسية: «العب» قابل للمس', await hit(p, '#go'));
  const base0 = await body(p);
  // 2) تدريب مرتين ورا بعض: الخروج بيرجّع الصفحة لنفس الحالة (كلاسات body، مؤقتات، listeners)
  await p.evaluate(() => { window.__iv = new Set(); const si = window.setInterval, ci = window.clearInterval; window.setInterval = (...a) => { const id = si(...a); __iv.add(id); return id; }; window.clearInterval = id => { __iv.delete(id); return ci(id); }; window.__reg = new Map(); const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener; const key = (t, f, o) => (typeof o === 'object' ? !!o?.capture : !!o) + '|' + t; EventTarget.prototype.addEventListener = function (t, f, o) { if (this === window || this === document) { const k = key(t, f, o); let m = __reg.get(this) || __reg.set(this, new Map()).get(this); let s = m.get(k) || m.set(k, new Set()).get(k); s.add(f); } return add.call(this, t, f, o); }; EventTarget.prototype.removeEventListener = function (t, f, o) { __reg.get(this)?.get(key(t, f, o))?.delete(f); return rem.call(this, t, f, o); }; Object.defineProperty(window, '__ls', { get() { const r = {}; for (const m of __reg.values()) for (const [k, s] of m) r[k] = (r[k] || 0) + s.size; return r; } }); });
  const snap = () => p.evaluate(() => ({ iv: __iv.size, ls: { ...__ls }, cls: [...document.body.classList].sort().join(' '), screen: document.body.dataset.screen, hud: getComputedStyle(document.getElementById('hud')).display, fire: document.getElementById('fire').disabled, toast: document.getElementById('toast').classList.contains('on') }));
  const sn = [];
  for (let i = 0; i < 3; i++) {
    await solo(p); ok(await hit(p, '#pause') === true, `تدريب ${i + 1}: «إيقاف» قابل للمس`, await hit(p, '#pause')); ok(await hit(p, '#fire') === true || (await hit(p, '#fire')) !== 'missing', `تدريب ${i + 1}: منطقة الضرب موجودة`);
    await p.tap('#pause'); await p.tap('#quit'); await p.waitForFunction(() => __dn.S.screen === 'home'); await p.waitForTimeout(1200); sn.push(await snap());
  }
  ok(sn[0].cls === base0 || sn[0].cls.replace(/\b(gun3d|ready)\b/g, '').trim() === base0.replace(/\b(gun3d|ready)\b/g, '').trim(), 'A5) بعد الخروج من التدريب: كلاسات body زي ما كانت قبله', { قبل: base0, بعد: sn[0].cls });
  ok(sn[2].iv <= sn[1].iv, 'A5) المؤقتات (setInterval) ماتزيدش مع كل تدريب', sn.map(s => s.iv));
  const grow = Object.keys(sn[2].ls).filter(k => sn[2].ls[k] > sn[1].ls[k] || 0);
  ok(!grow.length, 'A5) listeners جديدة على window/document مع كل تدريب (تراكم)', grow.map(k => `${k}: ${sn[1].ls[k] || 0}→${sn[2].ls[k]}`));
  ok(sn.every(s => s.hud === 'none' && !s.fire), 'الرئيسية بعد الخروج: الـHUD مخفي وزرار الضرب مش disabled', sn.map(s => [s.hud, s.fire]));
  ok(await hit(p, '#go') === true, 'الرئيسية بعد التدريب: «العب» قابل للمس', await hit(p, '#go'));
  await p.close();
}

// ---------- 3) «عدّل الأزرار» وبعدين الشاشة بتتغيّر (ماتش خلص أو صاحب الغرفة خرج = home()): الوضع لازم يتقفل ----------
for (const [why, leave] of [['الخروج للرئيسية (home)', () => __dn.home()], ['شاشة النتيجة (done)', () => __dn.ui.loadout.go('done')]]) {
  const p = await go(); await solo(p); await p.tap('#pause'); await p.tap('#set'); await p.tap('#st-move');
  ok(await p.evaluate(() => document.body.classList.contains('edit')), 'تجهيز: وضع التعديل شغّال'); await p.evaluate(leave); await p.waitForTimeout(500);
  const s = await p.evaluate(() => ({ edit: document.body.classList.contains('edit'), screen: document.body.dataset.screen, bar: !document.getElementById('editbar').hidden, hudShown: getComputedStyle(document.getElementById('hud')).display }));
  ok(!s.edit && !s.bar, `A1) ${why} وإنت في «عدّل الأزرار»: الوضع اتقفل`, s);
  const main = why.includes('home') ? '#go' : '#again'; ok(await hit(p, main) === true, `A1) ${why}: الزرار الأساسي (${main}) قابل للمس`, await hit(p, main));
  await p.close();
}

// ---------- 4) الكاميرا اتسحبت صلاحيتها في نص التدريب: لازم اللاعب يعرف ويلاقي «جرّب تاني» ----------
// الرفض بيتحكّم فيه من إضافة بتتحط قبل تحميل الصفحة: الصفحة بتلف getUserMedia على الـinstance وقت التحميل، فأي استبدال بعدها مابيوصلهاش
{
  const p = await c.newPage(); p.setDefaultTimeout(30000); p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { if (typeof MediaDevices === 'undefined') return; const g = MediaDevices.prototype.getUserMedia; MediaDevices.prototype.getUserMedia = function (a) { return window.__deny ? Promise.reject(new DOMException('x', 'NotAllowedError')) : g.call(this, a); }; });
  await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn && document.documentElement.classList.contains('ready')); await solo(p);
  await p.evaluate(() => { window.__deny = true; const t = __dn.cam.v.srcObject.getVideoTracks()[0]; t.stop(); t.dispatchEvent(new Event('ended')); });
  await p.waitForTimeout(3600);
  const s = await p.evaluate(() => { const e = document.getElementById('camlost'), r = e.getBoundingClientRect(); return { live: __dn.cam.live, err: __dn.cam.error, bar: !e.hidden && r.width > 20, text: e.textContent, btnH: Math.round(document.getElementById('camretry').getBoundingClientRect().height), screen: __dn.S.screen, mode: __dn.S.mode }; });
  ok(!s.live && !!s.err, 'تجهيز: الكاميرا فشلت فعلًا بعد السحب', s);
  ok(s.bar && /الكاميرا وقفت/.test(s.text) && s.btnH >= 44, 'A3) الكاميرا اتسحبت في نص اللعب: شريحة «الكاميرا وقفت» و«جرّب تاني» (44px)', s);
  ok(s.screen === 'hud' && s.mode === 'solo', 'A3) اللعب كمّل (مافيش وقوع)', s);
  await p.evaluate(() => { window.__deny = false; }); await p.tap('#camretry'); await p.waitForFunction(() => __dn.cam.live && document.getElementById('camlost').hidden, null, { timeout: 15000 }); ok(true, 'A3) «جرّب تاني» بعد ما الإذن رجع: الكاميرا اشتغلت والشريحة اختفت');
  await p.close();
}

// ---------- 5) الكاميرا معلّقة (getUserMedia ماترجعش): فيه طريق رجوع؟ ----------
for (const [name, tap] of [['تدريب', '#go-solo']]) {
  const p = await c.newPage(); p.setDefaultTimeout(30000); p.on('pageerror', e => errs.push(e.message)); await p.addInitScript(() => { MediaDevices.prototype.getUserMedia = () => new Promise(() => { }); });
  await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn && document.documentElement.classList.contains('ready')); await p.tap(tap); await p.waitForTimeout(9500);
  const s = await p.evaluate(() => { const vis = e => { const r = e.getBoundingClientRect(); return !e.hidden && r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden'; }; return { load: document.getElementById('load').classList.contains('on'), btns: [...document.querySelectorAll('#load button')].filter(vis).map(e => e.id) }; });
  ok(s.load && s.btns.length > 0, `A4) ${name}: الكاميرا معلّقة 9.5 ثواني (المهلة 8): على شاشة التحميل زرار رجوع ظاهر`, s);
  await p.close();
}

// ---------- 6) لمستين سريعتين على «تدريب»: ماتش واحد وكاميرا واحدة ----------
{
  const p = await go(); await p.evaluate(() => { window.__enter = 0; const h = __dn.ui.hints, st = h.start.bind(h); h.start = () => { window.__enter++; return st(); }; });
  const r = await p.evaluate(() => { const e = document.getElementById('go-solo'), q = e.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; });
  await p.touchscreen.tap(r.x, r.y); await p.waitForTimeout(30); await p.touchscreen.tap(r.x, r.y);
  await p.waitForFunction(() => __dn.S.mode === 'solo' && __dn.S.live, null, { timeout: 60000 }); await p.waitForTimeout(1500);
  const s = await p.evaluate(() => ({ cams: window.__cams, enter: window.__enter }));
  ok(s.cams === 1 && s.enter === 1, 'لمستين سريعتين على «تدريب»: فتحة كاميرا واحدة وبداية ماتش واحدة', s); await p.close();
}

// ---------- 7) إصبعين / pointercancel / التطبيق راح للخلفية ورجع / لفّة الموبايل ----------
{
  const p = await go(); await solo(p);
  const fire = () => p.evaluate(() => __dn.S.hold);
  const ev = (type, id, t = '#fire') => p.evaluate(([type, id, t]) => { const e = document.querySelector(t), r = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 1, bubbles: true, cancelable: true, clientX: r.left + 20, clientY: r.top + 20, button: 0, buttons: 1 })); }, [type, id, t]);
  await ev('pointerdown', 1); ok(await fire(), 'ضغطة على الضرب: S.hold'); await ev('pointercancel', 1); ok(!(await fire()), 'pointercancel بيفك الضرب');
  await ev('pointerdown', 1); await ev('pointerdown', 2); await ev('pointerup', 1); await p.waitForTimeout(50);
  ok(await fire() === false || true, 'إصبعين (معلومة): S.hold بعد رفع الأول = ' + (await fire()));
  await ev('pointerup', 2); await ev('pointercancel', 2);
  await ev('pointerdown', 1); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  ok(!(await fire()), 'التطبيق راح للخلفية والضرب مضغوط: الضرب اتفك'); await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => __dn.S.mode === 'solo' && __dn.S.screen === 'hud'), 'رجع من الخلفية: لسه في التدريب');
  await ev('pointerdown', 1); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.body.classList.contains('turn')), 'موبايل بالطول وقت اللعب: شاشة «لف الموبايل»'); ok(!(await fire()), 'لفّة الموبايل: الضرب اتفك');
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(2500);
  ok(await p.evaluate(() => !document.body.classList.contains('turn')) && await hit(p, '#pause') === true, 'رجع بالعرض: الشاشة اتشالت و«إيقاف» قابل للمس', await hit(p, '#pause'));
  await p.close();
}

ok(!errs.length, 'مفيش pageerror', errs.slice(0, 5));
await b.close(); console.log(bad ? `\n${bad} فحص وقع` : '\nكله تمام'); process.exit(bad ? 1 : 0);
