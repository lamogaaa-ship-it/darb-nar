// تصليحات s25 (واجهة): كل بند ليه فحص بيقع على الكود القديم.
//   node tests/s25.mjs [url]     محاكاة Chromium على الجهاز، مش موبايل حقيقي.
// 1) loading.hang: كاميرا بتردّ متأخر بعد «كمّل من غير كاميرا» ماتقفلش زرار «رجوع» بتاع شاشة تحميل تانية
// 2) «جرّب تاني» في شريط الكاميرا: لو cam.start معلّقة، الزرار مايفضلش رمادي (مهلة 8 ثواني ورسالة)
// 3) مراقب data-screen: كتابة بنفس القيمة ماتقفلش الإعدادات
// 4) ورقة الإيقاف: أونلاين شفافة ≈50%، لوحدك 70%
// 5) back.js بعد bfcache (pageshow persisted): الاعتراض بيتسلّح تاني
// 6) --glass-blur مايشتغلش على اللوحات المعتمة، والرئيسية زي ما هي
import { open } from './lib.mjs';
const base = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''); let bad = 0; const errs = [];
const ok = (c, m, v) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', m, v === undefined ? '' : JSON.stringify(v)); return c; };
const { b, c } = await open('chromium', { w: 844, h: 390, ui: 'clean' });
const go = async init => { const p = await c.newPage(); p.setDefaultTimeout(40000); p.on('pageerror', e => errs.push(e.message)); if (init) await p.addInitScript(init); await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun && document.documentElement.classList.contains('ready'), null, { timeout: 90000 }); await p.waitForTimeout(500); await p.touchscreen.tap(3, 3); await p.waitForTimeout(150); return p; };
const solo = async p => { await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.mode === 'solo' && __dn.S.screen === 'hud' && __dn.S.live, null, { timeout: 90000 }); await p.waitForTimeout(300); };

// ---------- 1) hang متأخرة ----------
{
  const p = await go();
  const r = await p.evaluate(async () => {
    const L = __dn.ui.loading, $ = i => document.getElementById(i), tick = ms => new Promise(r => setTimeout(r, ms));
    let late; const slow = new Promise(r => late = r);
    L.show('كاميرا'); const h = L.hang(slow, { skip: true, ms: 150 }); await tick(300);
    const shown = !$('lo-back').hidden && !$('lo-skip').hidden; $('lo-skip').click(); const v = await h;   // اللاعب كمّل من غير كاميرا
    L.hide(); L.show('غرفة'); const f = L.fail('النت قطع'); await tick(50);   // شاشة تحميل تانية: «رجوع» ظاهر وليه معالج
    late(true); await tick(100);   // الكاميرا القديمة ردّت متأخر
    const still = !$('lo-back').hidden; $('lo-back').click(); const res = await Promise.race([f, tick(500).then(() => 'dead')]);
    return { shown, v, still, res };
  });
  ok(r.shown && r.v === 'skip', '1) hang: «رجوع» و«كمّل من غير كاميرا» ظهروا والتخطّي رجّع skip', r);
  ok(r.still && r.res === 'back', '1) hang: كاميرا قديمة ردّت متأخر ماقفلتش «رجوع» بتاع شاشة تحميل تانية', r);
  await p.close();
}

// ---------- 2) جرّب تاني مع كاميرا معلّقة ----------
{
  const p = await go(() => { if (typeof MediaDevices === 'undefined') return; const g = MediaDevices.prototype.getUserMedia; MediaDevices.prototype.getUserMedia = function (a) { return window.__hang ? new Promise(() => { }) : window.__deny ? Promise.reject(new DOMException('x', 'NotAllowedError')) : g.call(this, a); }; });
  await solo(p);
  await p.evaluate(() => { window.__deny = true; const t = __dn.cam.v.srcObject.getVideoTracks()[0]; t.stop(); t.dispatchEvent(new Event('ended')); });
  await p.waitForFunction(() => !document.getElementById('camlost').hidden, null, { timeout: 15000 });
  await p.evaluate(() => { window.__deny = false; window.__hang = true; }); await p.evaluate(() => document.getElementById('camretry').click());
  await p.waitForTimeout(10500);
  const r = await p.evaluate(() => ({ dis: document.getElementById('camretry').disabled, toast: document.getElementById('toast')?.textContent || '', lost: !document.getElementById('camlost').hidden }));
  ok(!r.dis && r.lost, '2) «جرّب تاني» والكاميرا معلّقة: الزرار رجع يتدعس بعد المهلة والشريط لسه موجود', r);
  ok(/مابتردّش|تطبيق تاني|مفتوحة/.test(r.toast), '2) ورسالة بتقول إن الكاميرا مابتردّش', r.toast);
  await p.close();
}

// ---------- 2ب) ضغطتين على «جرّب تاني» والكاميرا معلّقة: camera.js بيجمعهم على فتحة واحدة، ورد الأولى المتأخر بيحلّ الاتنين ----------
{
  const p = await go(() => { if (typeof MediaDevices === 'undefined') return; const g = MediaDevices.prototype.getUserMedia; window.__orig = a => g.call(navigator.mediaDevices, a); MediaDevices.prototype.getUserMedia = function (a) { return window.__hang ? new Promise((res, rej) => (window.__pend ||= []).push({ res, rej })) : window.__deny ? Promise.reject(new DOMException('x', 'NotAllowedError')) : g.call(this, a); }; });
  await solo(p);
  await p.evaluate(() => { window.__deny = true; const t = __dn.cam.v.srcObject.getVideoTracks()[0]; t.stop(); t.dispatchEvent(new Event('ended')); });
  await p.waitForFunction(() => !document.getElementById('camlost').hidden, null, { timeout: 15000 });
  await p.evaluate(() => { window.__deny = false; window.__hang = true; document.getElementById('camretry').click(); });
  await p.waitForFunction(() => !document.getElementById('camretry').disabled, null, { timeout: 15000 });   // المهلة خلصت والزرار رجع
  await p.evaluate(() => { document.getElementById('toast').textContent = ''; document.getElementById('camretry').click(); }); await p.waitForTimeout(300);   // الضغطة التانية
  const n = await p.evaluate(() => window.__pend.length);
  await p.evaluate(async () => { window.__pend[0].res(await window.__orig({ video: true })); });   // الكاميرا اتفتحت أخيرًا
  await p.waitForFunction(() => document.getElementById('camlost').hidden && !document.getElementById('camretry').disabled, null, { timeout: 10000 });
  const r = await p.evaluate(() => ({ toast: document.getElementById('toast').textContent, dis: document.getElementById('camretry').disabled, live: __dn.cam.live }));
  ok(n === 1 && r.live && !/لسه مقفولة/.test(r.toast), '2ب) ضغطتين على «جرّب تاني» والكاميرا معلّقة: فتحة واحدة، والرد المتأخر بيشغّلها من غير رسالة فشل والشريحة بتختفي', { n, ...r });
  await p.close();
}

// ---------- 3) المراقب بيقارن بالقيمة ----------
{
  const p = await go();
  const r = await p.evaluate(async () => {
    const tick = ms => new Promise(r => setTimeout(r, ms)), s = document.getElementById('settings');
    __dn.ui.settings.open(); await tick(60); const open0 = !s.hidden;
    document.body.dataset.screen = document.body.dataset.screen; await tick(80); const same = !s.hidden;   // نفس القيمة
    document.body.dataset.screen = 'credits'; await tick(80); const changed = s.hidden;   // قيمة تانية: لازم يقفل
    document.body.dataset.screen = 'home'; await tick(50);
    return { open0, same, changed };
  });
  ok(r.open0 && r.same, '3) كتابة data-screen بنفس القيمة ماقفلتش الإعدادات', r);
  ok(r.changed, '3) تغيير الشاشة فعلًا بيقفل الإعدادات', r);
  await p.close();
}

// ---------- 4) ورقة الإيقاف أونلاين ----------
{
  const p = await go();
  const r = await p.evaluate(async () => {
    const tick = ms => new Promise(r => setTimeout(r, ms)), a = () => { const m = getComputedStyle(document.getElementById('sheet')).backgroundColor.match(/[\d.]+/g).map(Number); return m.length > 3 ? m[3] : 1; };
    const out = {}; document.body.dataset.screen = 'hud';
    for (const mode of ['solo', 'duel']) { document.body.dataset.mode = mode; __dn.ui.hud.pause(true); await tick(60); out[mode] = +a().toFixed(2); __dn.ui.hud.pause(false); }
    document.body.dataset.screen = 'home'; delete document.body.dataset.mode; return out;
  });
  ok(r.solo >= .65 && r.solo <= .75, '4) ورقة الإيقاف في التدريب زي ما هي (≈70%)', r);
  ok(r.duel >= .45 && r.duel <= .55, '4) وفي الأونلاين (دويل، وفيه الفرق والكل ضد الكل) ≈50%', r);
  await p.close();
}

// ---------- 5) bfcache ----------
{
  const p = await go();
  const r = await p.evaluate(async () => {
    const tick = ms => new Promise(r => setTimeout(r, ms)), before = history.state?.dn === 1;
    history.replaceState(null, '');   // محاكاة الرجوع بالـforward: الحالة المسلّحة راحت
    dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); await tick(80);
    const after = history.state?.dn === 1, len = history.length;
    dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); await tick(80);   // مرة تانية: ماتزودش حالات
    return { before, after, again: history.length === len };
  });
  ok(r.before, '5) مسلّح بعد أول لمسة', r);
  ok(r.after && r.again, '5) pageshow(persisted) بيسلّح تاني ومابيزوّدش حالات لو مسلّح', r);
  await p.close();
}

// ---------- 6) blur ----------
{
  const p = await go();
  const r = await p.evaluate(async () => {
    const tick = ms => new Promise(r => setTimeout(r, ms)), bf = e => { const s = getComputedStyle(e); return s.backdropFilter || s.webkitBackdropFilter || 'none'; };
    const sup = CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)'), out = { sup, panels: {} };
    out.home = [...document.querySelectorAll('#hud .glass,#toast')].map(bf);
    document.body.dataset.screen = 'home';
    for (const id of ['settings', 'play', 'me-sheet', 'sheet']) { const root = document.getElementById(id); root.hidden = false; await tick(60); out.panels[id] = [...root.querySelectorAll('.glass')].concat([root.firstElementChild]).map(bf); root.hidden = true; }
    return out;
  });
  const flat = Object.values(r.panels).flat(), homeBlur = r.home.some(x => x !== 'none');
  ok(!r.sup || (flat.length > 4 && flat.every(x => x === 'none')), '6) اللوحات المعتمة من غير backdrop-filter', r.panels);
  ok(!r.sup || homeBlur, '6) الرئيسية لسه فيها blur (ماتلمسناهاش)', r.home);
  await p.close();
}

ok(errs.length === 0, 'مفيش pageerror', errs);
await b.close(); console.log(bad ? `${bad} فشل` : 'كله تمام'); process.exit(bad ? 1 : 0);
