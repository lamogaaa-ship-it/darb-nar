// أخطاء وقت التشغيل (js/errlog.js) وflags.json (js/flags.js) على متصفح حقيقي. node tests/crash.mjs [رابط]
// خطأ متعمّد في نص ماتش ← الكارت بالعربي والرجوع للرئيسية شغّالين والسجل فيه الحدث. وفقد WebGL. وflags: ملف بيقفل ميزة، وملف باظ، ونسخة قديمة.
import { open as open0, expectFail } from './lib.mjs';
// الأخطاء اللي الاختبار بيرميها عمدًا، وflags.json وهو بيتكسر عمدًا: مش «خطأ كونسول غير متوقع»
const INTENDED = /خطأ متعمّد للاختبار|^تاني \||^وعد اتكسر|^خطأ فريم متكرر|^على الرئيسية|^من غير تخزين|ResizeObserver loop completed|^منع \||^Object \||127\.0\.0\.1:\d+\/flags\.json/;
const open = async (...a) => { const r = await open0(...a); expectFail(r.c, INTENDED); return r; };
const base = process.argv[2] || 'http://127.0.0.1:8080', out = process.env.OUT; let bad = 0;
const ok = (cond, msg, v) => { if (!cond) bad++; console.log(cond ? 'OK  ' : 'FAIL', msg, v === undefined ? '' : JSON.stringify(v)); return cond; };
const FLAGS = { v: 1, off: ['eye.pixel', 'eye.place'], min: '0', note: '' };
const go = async (c, { flags, q = '', status = 200, keep = false } = {}) => {
  const p = await c.newPage(); if (!keep) await p.addInitScript(() => { try { localStorage.removeItem('dn-flags'); } catch { } }); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.route('**/flags.json', r => flags === undefined ? r.continue() : flags === null ? r.abort() : r.fulfill({ status, contentType: 'application/json', body: typeof flags === 'string' ? flags : JSON.stringify(flags) }));
  await p.goto(base + '/?debug' + q); await p.waitForFunction(() => window.__dn?.gun.gun); return p;
};
const solo = async p => { await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.live); };

{ // ---------- 1) خطأ في نص ماتش ----------
  const { b, c } = await open('chromium', { w: 844, h: 390 }); const p = await go(c);
  ok(await p.evaluate(() => !!window.dnErrlog && !document.getElementById('dn-crash')), '1) السجل شغّال، ومفيش كارت قبل أي خطأ');
  await solo(p); await p.evaluate(() => { __dn.S.hold = false; }); const hp = await p.evaluate(() => __dn.S.live);
  const boom = () => p.evaluate(() => setTimeout(() => { throw new Error('خطأ متعمّد للاختبار https://x.test/a.js?r=48213 سلمى@mail.com'); }, 20));
  // أول خطأ وسط ماتش شغّال: شريحة صغيرة مابتاخدش لمس، والضرب لسه شغّال، ومفيش كارت
  const a0 = await p.evaluate(() => __dn.S.ammo[__dn.S.cur]); await boom(); await p.waitForSelector('#dn-chip', { timeout: 5000 });
  const ch = await p.evaluate(() => { const c = document.getElementById('dn-chip'), r = c.getBoundingClientRect(); return { t: c.innerText, pe: getComputedStyle(c).pointerEvents, w: r.width, h: r.height, card: !!document.getElementById('dn-crash') }; });
  ok(/مشكلة صغيرة/.test(ch.t) && ch.pe === 'none' && ch.w < 400 && ch.h < 60 && !ch.card, '1) خطأ وسط الماتش: شريحة صغيرة من غير لمس، ومفيش كارت', ch);
  await p.evaluate(() => { __dn.S.next = 0; __dn.S.reloading = 0; }); await p.keyboard.press('Space'); await p.waitForTimeout(150);
  ok(await p.evaluate(a => __dn.S.live && __dn.S.ammo[__dn.S.cur] < a, a0), '1) والضرب لسه شغّال بعد الخطأ (الطلقة نزّلت الدخيرة)');
  ok(await p.evaluate(() => dnErrlog.log.events().some(e => /خطأ متعمّد/.test(e.m))), '1) والخطأ متسجّل');
  if (out) await p.screenshot({ path: out + '/crash-chip.png' });
  await boom(); await p.waitForTimeout(300); await boom(); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !document.getElementById('dn-crash') && !!document.getElementById('dn-chip')), '1) نفس الخطأ 3 مرات والفريمات شغّالة: شريحة بس، عمره ما بيغطّي لعبة بترسم');
  await p.evaluate(() => { dnErrlog.say('حصلت مشكلة', 'اللعبة اتعطّلت في حاجة صغيرة. ارجع للرئيسية وجرّب تاني، أو كمّل لو شغّالة.'); });
  await p.waitForSelector('#dn-crash', { timeout: 5000 });
  const t = await p.evaluate(() => { const c = document.getElementById('dn-crash'), r = c.getBoundingClientRect(); return { txt: c.innerText, w: r.width, h: r.height, btn: [...c.querySelectorAll('button')].map(b => b.textContent), z: getComputedStyle(c).zIndex, ev: dnErrlog.log.events() }; });
  ok(/حصلت مشكلة/.test(t.txt) && t.btn.includes('ارجع للرئيسية') && t.btn.includes('كمّل'), '1) كارت عربي: «حصلت مشكلة» وزرار «ارجع للرئيسية» و«كمّل»', t.btn);
  ok(t.w >= 844 && t.h >= 390, '1) الكارت ملاّ الشاشة', [t.w, t.h]);
  const e = t.ev.at(-1); ok(e && e.k === 'error' && /خطأ متعمّد/.test(e.m) && e.s === 'hud' && e.v && !/48213|mail\.com|https:/.test(e.m), '1) السجل فيه الحدث: نوع وشاشة (hud) ونسخة، ومن غير رابط ولا كود غرفة ولا إيميل', e);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('dn-errlog')).length === dnErrlog.log.events().length), '1) متخزّن على الموبايل (localStorage)');
  if (out) await p.screenshot({ path: out + '/crash-card.png' });
  await p.tap('#dn-crash button:has-text("كمّل")'); ok(await p.evaluate(() => !document.getElementById('dn-crash') && __dn.S.live), '1) «كمّل» بيشيل الكارت واللعبة لسه شغّالة');
  await p.evaluate(() => setTimeout(() => { throw new Error('تاني'); }, 10)); await p.waitForTimeout(500); ok(await p.evaluate(() => !document.getElementById('dn-crash')), '1) خطأ تاني بعد أقل من 10 ثواني: من غير كارت تاني (مفيش سبام)، بس في السجل', await p.evaluate(() => dnErrlog.log.events().length));
  await p.evaluate(() => { dnErrlog.say('حصلت مشكلة', 'x'); }); await p.tap('#dn-crash button:has-text("ارجع للرئيسية")');
  await p.waitForFunction(() => document.documentElement.classList.contains('ready') && document.body.dataset.screen === 'home' && !document.getElementById('dn-crash') && !!window.__dn?.gun.gun, null, { timeout: 30000 }).catch(() => { });
  ok(await p.evaluate(() => document.body.dataset.screen === 'home' && !document.getElementById('dn-crash')), '1) «ارجع للرئيسية» رجّع الرئيسية (صفحة جديدة، من غير كارت ولا ماتش)');
  ok(await p.evaluate(() => dnErrlog.log.events().some(e => /متعمّد/.test(e.m))), '1) السجل لسه فيه الحدث بعد الرجوع (بيعدّي على إعادة التحميل)');
  const rep = await p.evaluate(() => dnErrlog.report()); ok(/ضرب نار/.test(rep) && /متعمّد/.test(rep) && /\[hud\]/.test(rep) && !/48213|mail\.com/.test(rep), '1) report() نص فيه النسخة والمنصة والأحداث', rep.split('\n').slice(0, 4));
  ok(await p.evaluate(async () => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__copied = t; } }, configurable: true }); return (await dnErrlog.copyReport()) === true && /متعمّد/.test(window.__copied); }), '1) copyReport() بتنسخ للحافظة وبترجع true');
  ok(await p.evaluate(async () => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('منع'); } }, configurable: true }); try { return typeof (await dnErrlog.copyReport()) === 'boolean'; } catch { return false; } }), '1) الحافظة ممنوعة: copyReport بترجع من غير رمي');
  await b.close();
}
{ // ---------- 2) أنواع تانية ----------
  const { b, c } = await open('chromium', { w: 844, h: 390 }); const p = await go(c); await solo(p);
  await p.evaluate(() => { setTimeout(() => Promise.reject(new Error('وعد اتكسر')), 20); });
  await p.waitForSelector('#dn-chip', { timeout: 5000 }); ok(await p.evaluate(() => dnErrlog.log.events().some(e => e.k === 'reject' && /وعد اتكسر/.test(e.m)) && !document.getElementById('dn-crash')), '2) unhandledrejection وسط الماتش: بتتسجّل وبتظهر شريحة بس');
  await p.evaluate(() => { document.getElementById('dn-chip')?.remove(); for (let i = 0; i < 2; i++) setTimeout(() => Promise.reject(new Error('وعد اتكسر')), 20 + i * 5); });
  await p.waitForTimeout(600); ok(await p.evaluate(() => !document.getElementById('dn-crash') && !!document.getElementById('dn-chip')), '2) نفس الرفض 3 مرات والفريمات شغّالة: شريحة بس');
  await p.evaluate(() => document.getElementById('dn-chip')?.remove()); await p.waitForTimeout(100);
  const n = await p.evaluate(() => dnErrlog.log.events().length);
  await p.evaluate(() => { setTimeout(() => { Promise.reject(new DOMException('منع', 'NotAllowedError')); Promise.reject({ type: 'peer-unavailable' }); }, 5); setTimeout(() => { throw new Error('ResizeObserver loop completed with undelivered notifications.'); }, 5); });
  await p.waitForTimeout(600); ok(await p.evaluate(() => !document.getElementById('dn-crash')), '2) إذن مرفوض وكائنات PeerJS وResizeObserver: بتتسجّل من غير كارت', await p.evaluate(n => dnErrlog.log.events().length - n, n));
  ok(await p.evaluate(n => dnErrlog.log.events().length >= n + 3, n), '2) والتلاتة اتسجّلوا');
  await p.evaluate(() => { document.getElementById('dn-crash')?.remove(); window.__lc = document.querySelector('canvas'); });
  await p.evaluate(() => { const cv = document.querySelector('canvas'); cv.dispatchEvent(new Event('webglcontextlost', { cancelable: true })); });
  await p.waitForSelector('#dn-crash', { timeout: 6000 }); const w = await p.evaluate(() => ({ t: document.getElementById('dn-crash').innerText, b: [...document.querySelectorAll('#dn-crash button')].map(x => x.textContent), ev: dnErrlog.log.events().filter(e => e.k === 'webgl').length }));
  ok(/الصورة وقفت/.test(w.t) && w.b.length === 1 && w.b[0] === 'ارجع للرئيسية' && w.ev >= 1, '2) فقد WebGL context: كارت «الصورة وقفت» بزرار الرجوع بس، وفي السجل', w);
  await p.evaluate(() => document.querySelector('canvas').dispatchEvent(new Event('webglcontextrestored'))); ok(await p.evaluate(() => !document.getElementById('dn-crash')), '2) رجع لوحده: الكارت اختفى');
  await p.evaluate(() => { document.querySelector('canvas').dispatchEvent(new Event('webglcontextlost', { cancelable: true })); setTimeout(() => document.querySelector('canvas').dispatchEvent(new Event('webglcontextrestored')), 300); }); await p.waitForTimeout(2600); ok(await p.evaluate(() => !document.getElementById('dn-crash')), '2) رجع في أقل من ثانيتين: مفيش كارت');
  // مهمة طويلة على الخيط الرئيسي (GC، فك موديل، موبايل بطيء): مفيش كارت، والضرب شغّال بعدها
  const shot = async () => { await p.evaluate(() => { __dn.S.next = 0; __dn.S.reloading = 0; window.__a0 = __dn.S.ammo[__dn.S.cur]; }); await p.keyboard.press('Space'); await p.waitForTimeout(200); return p.evaluate(() => __dn.S.ammo[__dn.S.cur] < window.__a0); };
  await p.evaluate(() => { document.getElementById('dn-chip')?.remove(); document.getElementById('dn-crash')?.remove(); });
  await p.evaluate(() => { const t = performance.now(); while (performance.now() - t < 2500); }); await p.waitForTimeout(2500);
  ok(await p.evaluate(() => !document.getElementById('dn-crash')), '2) الخيط اتحبس 2.5 ثانية وسط الماتش: مفيش كارت «اللعبة وقفت»'); ok(await shot(), '2) والضرب شغّال بعدها');
  await p.evaluate(() => { const t = performance.now(); while (performance.now() - t < 6000); }); await p.waitForTimeout(2500);
  ok(await p.evaluate(() => !document.getElementById('dn-crash')), '2) حبس 6 ثواني: لو طلع كارت اتشال لوحده والفريمات رجعت'); ok(await shot(), '2) والضرب شغّال');
  // الحلقة وقفت فعلًا (rAF واقف): كارت بزرار «كمّل» (مش fatal)، وبيتشال لوحده أول ما الفريمات ترجع
  await p.evaluate(() => { window.__raf = window.requestAnimationFrame; window.__q = []; window.requestAnimationFrame = cb => (window.__q.push(cb), 0); });
  await p.waitForSelector('#dn-crash', { timeout: 9000 }).catch(() => { }); const st = await p.evaluate(() => ({ t: document.getElementById('dn-crash')?.innerText || '', b: [...document.querySelectorAll('#dn-crash button')].map(x => x.textContent), ev: dnErrlog.log.events().some(e => /الحلقة وقفت/.test(e.m)) }));
  ok(/اللعبة وقفت/.test(st.t) && st.b.includes('كمّل') && st.b.includes('ارجع للرئيسية') && st.ev, '2) الحلقة وقفت فعلًا: كارت «اللعبة وقفت» فيه «كمّل» وفي السجل', st);
  await p.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__q.splice(0).forEach(cb => window.__raf(cb)); }); const t0 = Date.now();
  await p.waitForFunction(() => !document.getElementById('dn-crash'), null, { timeout: 3000 }).catch(() => { }); ok(await p.evaluate(() => !document.getElementById('dn-crash')) && Date.now() - t0 < 1500, '2) الفريمات رجعت: الكارت اتشال لوحده', Date.now() - t0);
  // pageshow/focus بيصفّروا العدّاد: غياب طويل مايتحسبش وقوف
  ok(await p.evaluate(() => { const a = window.dnErrlog; return typeof a.inMatch === 'function'; }), '2) dnErrlog.inMatch موجودة');
  // reportError (حارس حلقة الفريم): بيعدّي على نفس المسار، وتكراره كل فريم واللعبة بترسم = شريحة
  await p.evaluate(() => { window.__re = setInterval(() => reportError(new Error('خطأ فريم متكرر')), 50); }); await p.waitForTimeout(1500); await p.evaluate(() => clearInterval(window.__re));
  ok(await p.evaluate(() => !document.getElementById('dn-crash') && dnErrlog.log.events().some(e => /خطأ فريم متكرر/.test(e.m)) && !!document.getElementById('dn-chip')), '2) reportError متكرر والفريمات شغّالة: متسجّل وشريحة، من غير كارت');
  await b.close();
}
{ // ---------- 3) على الرئيسية: تسجيل من غير كارت. تخزين مقفول ----------
  const { b, c } = await open('chromium', { w: 844, h: 390 }); const p = await go(c);
  await p.evaluate(() => setTimeout(() => { throw new Error('على الرئيسية'); }, 10)); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !document.getElementById('dn-crash') && dnErrlog.log.events().some(e => /على الرئيسية/.test(e.m) && e.s === 'home')), '3) خطأ على الرئيسية: متسجّل ومن غير كارت (مفيش «ارجع» تفيد)');
  await b.close();
  const o = await open('chromium', { w: 844, h: 390 }); await o.c.addInitScript(() => { const bad = () => { throw new DOMException('مقفول', 'SecurityError'); }; Object.defineProperty(window, 'localStorage', { get: bad }); });
  const q = await o.c.newPage(); const errs = []; q.on('pageerror', e => errs.push(e.message)); await q.goto(base + '/?debug'); await q.waitForFunction(() => window.__dn?.gun.gun, null, { timeout: 60000 }).catch(() => { });
  ok(await q.evaluate(() => !!window.dnErrlog && document.documentElement.classList.contains('ready')), '3) localStorage بيرمي: اللعبة بتفتح والسجل شغّال', errs.slice(0, 2));
  await q.evaluate(() => setTimeout(() => { throw new Error('من غير تخزين'); }, 10)); await q.waitForTimeout(400); ok(await q.evaluate(() => dnErrlog.log.events().some(e => /من غير تخزين/.test(e.m))), '3) والحدث في الذاكرة');
  await o.b.close();
}
{ // ---------- 4) أخطاء قبل ما errlog يتحمّل (boot) ----------
  const { b, c } = await open('chromium', { w: 844, h: 390 }); const p = await c.newPage();
  await p.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => window.dispatchEvent(new ErrorEvent('error', { message: 'قبل التحميل', filename: location.origin + '/x.js' }))); });
  await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun);
  ok(await p.evaluate(() => dnErrlog.log.events().some(e => /قبل التحميل/.test(e.m))), '4) خطأ حصل قبل تحميل السجل اتسحب من طابور boot (dnQ)');
  await b.close();
}
{ // ---------- 5) flags.json ----------
  const { b, c } = await open('chromium', { w: 844, h: 390 });
  let p = await go(c, { flags: FLAGS });
  await p.waitForFunction(() => dnFlags.state.loaded); const a = await p.evaluate(async () => ({ from: dnFlags.state.from, closed: dnFlags.state.closed, fast: (await import('./js/eye/flags.js')).EYE2.pixel, hd: (await import('./js/eye/flags.js')).EYE2.place }));
  ok(a.from === 'net' && a.closed.includes('eye.pixel') && a.fast === false && a.hd === false, '5) ملف بيقفل eye.pixel وeye.place: اتطبّق جوه اللعبة', a);
  const names = await p.evaluate(() => dnFlags.OFF && Object.keys(dnFlags.OFF)); const NAMES = (await import('../js/flags.js')).NAMES;
  ok(NAMES.every(n => names.includes(n)) && names.length === NAMES.length, '5) كل أسماء flags.json متربوطة بمفتاح حقيقي (flagbind.js)', NAMES.filter(n => !names.includes(n)));
  ok(await p.evaluate(() => !document.getElementById('dn-update')), '5) من غير «حدّث اللعبة»'); await p.close();
  p = await go(c, { flags: 'مش json {{' }); await p.waitForFunction(() => dnFlags.state.loaded); ok(await p.evaluate(() => dnFlags.state.from !== 'net' && dnFlags.state.closed.length === 0) && p.errs.length === 0, '5) ملف باظ: القيم المدمجة والصفحة فتحت من غير خطأ', p.errs); await p.close();
  p = await go(c, { flags: { v: 1, off: 7, min: ['x'] } }); await p.waitForFunction(() => dnFlags.state.loaded); ok(await p.evaluate(() => dnFlags.state.closed.length === 0 && !dnFlags.state.need), '5) قيم بنوع غلط: مفيش حاجة اتقفلت'); await p.close();
  p = await go(c, { flags: null }); await p.waitForFunction(() => dnFlags.state.loaded); ok(await p.evaluate(() => dnFlags.state.from !== 'net') && p.errs.length === 0, '5) الجلب فشل (النت): الصفحة فتحت'); await p.close();
  // نسخة محفوظة من الملف السليم بتتطبّق لو النت وقع (لحد 7 أيام)
  p = await go(c, { flags: FLAGS }); await p.waitForFunction(() => dnFlags.state.loaded); await p.close();
  p = await go(c, { flags: null, keep: true }); await p.waitForFunction(() => dnFlags.state.loaded); ok(await p.evaluate(async () => dnFlags.state.from === 'saved' && (await import('./js/eye/flags.js')).EYE2.pixel === false), '5) النت وقع ومعانا نسخة محفوظة: بتتطبّق'); await p.close();
  p = await go(c, { flags: '', status: 404 }); await p.waitForFunction(() => dnFlags.state.loaded); ok(await p.evaluate(() => dnFlags.state.from !== 'net'), '5) 404: المدمجة'); await p.close();
  // min عالي والمنشور على الرابط هو 0.9.2 فعلًا: بيتهمل واللعبة تفتح (ملف غلط مايقفلش الكل)
  p = await go(c, { flags: { v: 1, min: '99.0.0', note: 'غلطة' } }); await p.waitForFunction(() => dnFlags.state.loaded); await p.waitForTimeout(400);
  ok(await p.evaluate(() => !document.getElementById('dn-update') && dnFlags.state.need === false && dnFlags.state.min === '99.0.0'), '5) min: 99.0.0 والنسخة المنشورة 0.9.2: بيتهمل، مفيش «حدّث»'); await p.close();
  p = await go(c, { flags: { v: 1, min: '99.0.0', off: ['eye.pixel'] }, q: '&flags=0' }); await p.waitForTimeout(800);
  ok(await p.evaluate(async () => !window.dnFlags && !document.getElementById('dn-update') && (await import('./js/eye/flags.js')).EYE2.pixel !== false), '5) ?flags=0: الملف مابيتجابش ومفيش حاجة اتقفلت'); await p.close();
  p = await go(c, { flags: { v: 1, min: '99.0.0', off: ['eye.pixel'] } }); await p.waitForFunction(() => dnFlags.state.loaded); await p.close();
  p = await go(c, { flags: null, keep: true, q: '&flags=0' }); await p.waitForTimeout(800); ok(await p.evaluate(async () => !window.dnFlags && (await import('./js/eye/flags.js')).EYE2.pixel !== false), '5) ?flags=0: النسخة المحفوظة (بتقفل eye.pixel) متهمَلة'); await p.close();
  // المنشور أحدث فعلًا (نحاكي version.js بـ99.0.0 على الجلب بس): «حدّث» مرة، ولو رجعت الصفحة وهي لسه قديمة تكمّل من غير حلقة
  const newer = async q => { await q.route('**/js/ui/version.js', r => r.request().resourceType() === 'fetch' ? r.fulfill({ contentType: 'text/javascript', body: "export const VERSION = '99.0.0';" }) : r.continue()); };
  p = await c.newPage(); await newer(p); await p.route('**/flags.json', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ v: 1, min: '99.0.0', note: 'نسخة جديدة نزلت' }) }));
  await p.goto(base + '/?debug'); await p.waitForSelector('#dn-update', { timeout: 8000 }); ok(true, '5) المنشور أحدث فعلًا: كارت «حدّث اللعبة»');
  await p.reload(); await p.waitForFunction(() => window.dnFlags?.state.loaded, null, { timeout: 8000 }); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !document.getElementById('dn-update') && dnFlags.state.need === false), '5) رجعت الصفحة وهي لسه قديمة: من غير كارت (محاولة واحدة بس، مفيش حلقة)'); await p.close();
  p = await c.newPage(); await newer(p); await p.route('**/flags.json', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ v: 1, min: '99.0.0', note: 'نسخة جديدة نزلت' }) })); await p.addInitScript(() => { try { sessionStorage.removeItem('dn-upd'); } catch { } });
  await p.goto(base + '/?debug'); await p.waitForSelector('#dn-update', { timeout: 8000 });
  const u = await p.evaluate(() => { const d = document.getElementById('dn-update'); return { t: d.innerText, btn: [...d.querySelectorAll('button')].map(x => x.textContent), z: +getComputedStyle(d).zIndex }; });
  ok(/حدّث اللعبة/.test(u.t) && /نسخة جديدة نزلت/.test(u.t) && u.btn[0] === 'حمّل من جديد', '5) نسخة أقدم من min: شاشة «حدّث اللعبة» بالملاحظة وزرار', u); if (out) await p.screenshot({ path: out + '/update.png' }); await p.close();
  // الفتح مايتعطّلش لو الرد بطيء
  p = await c.newPage(); await p.route('**/flags.json', async r => { await new Promise(x => setTimeout(x, 9000)); r.abort().catch(() => { }); }); const t0 = Date.now(); await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun); const ms = Date.now() - t0;
  ok(ms < 8000, '5) رد flags بطيء (9 ثواني): اللعبة فتحت من غير ما تستنى', ms); await p.waitForFunction(() => dnFlags.state.loaded, null, { timeout: 8000 }); ok(await p.evaluate(() => dnFlags.state.from !== 'net'), '5) وبعد المهلة: المدمجة'); await p.close();
  await b.close();
}
console.log(bad ? `FAIL ${bad}` : 'OK   كله'); process.exit(bad ? 1 : 0);
