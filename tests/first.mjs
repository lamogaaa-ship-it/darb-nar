// أول دقيقة للاعب الجديد (SHIP 3.7، docs/standards/first-minute.md): لاعب جديد (تخزين فاضي) من أول فتحة لحد آخر التعليم بلمسات حقيقية،
// والتخطّي، ورفض الكاميرا، ورفض الحركة (iPhone)، والرجوع من الخلفية، واللاعب القديم، ونتيجة التدريب وأحسن رقم، وقسم «العلامة» في الإعدادات.
// node tests/first.mjs [url]   SIZE=WxH,...   KIND=webkit   PART=path,skip,old,cam,motion,bg,best,reticle   MEASURE=1 بيطبع NUM من غير حكم   OUT=فولدر لقطات
// محاكاة Chromium أو WebKit على الجهاز، مش موبايل حقيقي. الكاميرا وهمية (tests/lib.mjs).
import { open } from './lib.mjs';
const base = process.argv[2] || 'http://127.0.0.1:8080', KIND = process.env.KIND || 'chromium', out = process.env.OUT, MEASURE = !!process.env.MEASURE;
const PART = new Set((process.env.PART || 'path,skip,old,legacy,cam,motion,bg,best,result,reticle').split(',')), errs = [];
const SIZES = (process.env.SIZE || '568x320,667x375,844x390,910x390,932x430').split(',').map(s => s.split('x').map(Number)), ONE = process.env.ONE || '844x390';
let bad = 0; const ok = (c, m, v) => { if (!c) bad++; console.log(c ? 'OK  ' : MEASURE ? 'NOT ' : 'FAIL', m, v === undefined ? '' : JSON.stringify(v)); return c; }, num = o => console.log('NUM ' + JSON.stringify(o));
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';

// لاعب جديد: بيمسح اللي lib.mjs بيحطه (الإنذار والتلميحات)، إلا لو الرابط فيه keep
async function fresh([w, h], { ua, init, arg, keep, url = '' } = {}) {
  const { b, c } = await open(KIND, { w, h, ui: 'clean', ua }); await c.addInitScript(() => { if (!location.search.includes('keep')) for (const k of ['dn-warned', 'dn-hints', 'dn-tutor', 'dn-primed-cam', 'dn-primed-motion', 'dn-best', 'dn-v15']) try { localStorage.removeItem(k); } catch { } });
  if (init) await c.addInitScript(init, arg); const p = await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(`${base}/?debug${keep ? '&keep' : ''}${url}`); await p.waitForFunction(() => window.__dn?.gun.gun, null, { timeout: 90000 }); await p.waitForTimeout(600); return { b, c, p };
}
const scr = p => p.evaluate(() => document.body.dataset.screen);
const step = p => p.evaluate(() => __dn.ui.tutor.step);
const waitStep = (p, k, t = 30000) => p.waitForFunction(k => __dn.ui.tutor.step === k, k, { timeout: t });
const touch = (p, sel, moves, { hold = 0 } = {}) => p.evaluate(async ({ sel, moves, hold }) => {
  const el = document.querySelector(sel), r = el.getBoundingClientRect(); let x = r.left + r.width / 2, y = r.top + r.height / 2; const ev = (t, X, Y) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 41, pointerType: 'touch', isPrimary: true, clientX: X, clientY: Y })), sl = ms => new Promise(f => setTimeout(f, ms));
  ev('pointerdown', x, y); await sl(16); for (const [dx, dy] of moves) { x += dx; y += dy; ev('pointermove', x, y); await sl(16); } if (hold) await sl(hold); ev('pointerup', x, y);
}, { sel, moves, hold });
const swipe = (p, sel, dx, dy, n = 6) => touch(p, sel, Array.from({ length: n }, () => [dx / n, dy / n]));
// شاشات الإذن اللي بتظهر (الحركة لو المتصفح بيسأل، والكاميرا): بنضغط زرارها الواحد، ونرجّع أنواعها. بتقف عند «مقفولة» أو لما التعليم يظهر
async function primes(p, onCam) {
  const ks = [];
  for (let i = 0; i < 4; i++) {
    await p.waitForFunction(() => document.body.dataset.screen === 'prime' || (document.getElementById('tut') && !document.getElementById('tut').hidden), null, { timeout: 90000 }); const k = await p.evaluate(() => document.body.dataset.screen === 'prime' ? document.getElementById('prime').dataset.k : '');
    if (!k || k === 'denied') break; ks.push(k); if (k === 'cam' && onCam) await onCam(); await p.tap('#pr-go'); await p.waitForTimeout(250);
  } return ks;
}

// نصوص باينة بتتقاطع مع مستطيل حدّ: بنفحص إن مفيش نصين راكبين على بعض (التعليم فوق تلميح قديم مثلًا)
const textClash = (p, sel) => p.evaluate(sel => {
  const box = document.querySelector(sel).getBoundingClientRect(), bad = [], vis = e => { let o = 1; for (let n = e; n && n !== document.documentElement; n = n.parentElement) { const s = getComputedStyle(n); if (s.display === 'none' || s.visibility === 'hidden' || n.hidden) return 0; o *= +s.opacity; } return o; };
  for (const e of document.body.querySelectorAll('*')) {
    if (e.closest(sel) || e.id === 'tut-arr' || /^(SCRIPT|STYLE|CANVAS)$/.test(e.tagName)) continue;
    const own = [...e.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()); if (!own.length || vis(e) < .12) continue;
    const g = document.createRange(); for (const n of own) { g.selectNodeContents(n); const r = g.getBoundingClientRect(); if (!r.width || !r.height) continue; const w = Math.min(r.right, box.right) - Math.max(r.left, box.left), h = Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top); if (w > 2 && h > 2) bad.push((e.id || e.className || e.tagName) + ':' + n.textContent.trim().slice(0, 14)); }
  } return bad;
}, sel);
// كل الأنيميشن خلص (الشاشات بتدخل بـ«up» 220ms والمحتوى شفاف فيها): قبل أي لقطة أو قياس نص
const settle = async p => { await p.evaluate(async () => { await Promise.all(document.getAnimations().map(a => a.finished.catch(() => { }))); }); await p.waitForTimeout(120); };
const words = t => t.trim().split(/\s+/).length;

// المسار كله: كل خطوة بتتعمل بلمسة حقيقية، وبنقيس الزمن واللمسات
async function path(size, tag) {
  const { b, p } = await fresh(size); let taps = 0, tapsShot = 0; const t0 = Date.now(), at = () => Math.round((Date.now() - t0) / 100) / 10;
  await p.tap('#go-solo'); taps++; await p.waitForFunction(() => document.body.dataset.screen === 'warn'); ok(true, `${tag} أول مرة: شاشة «قبل ما تضرب» ظهرت`, at());
  await p.tap('#okwarn'); taps++;
  const ks = await primes(p, async () => { const pr = await p.evaluate(() => { const e = document.getElementById('prime'); return { k: e.dataset.k, scr: document.body.dataset.screen, t: document.getElementById('pr-t').textContent, lines: document.querySelectorAll('#pr-p span').length, art: !!document.querySelector('#pr-art svg'), go: document.getElementById('pr-go').getBoundingClientRect().height }; });
    ok(pr.scr === 'prime' && pr.k === 'cam' && pr.lines === 2 && pr.art && pr.go >= 44, `${tag} شاشة «ليه الكاميرا» قبل طلب النظام: سطرين ورسمة وزرار`, pr); if (out) { await settle(p); await p.screenshot({ path: `${out}/prime_${tag}.jpg`, type: 'jpeg', quality: 85 }); } });
  ok(ks.includes('cam') && ks.at(-1) === 'cam', `${tag} شاشات الإذن اللي ظهرت قبل التعليم`, ks); await p.waitForFunction(() => !document.getElementById('tut').hidden, null, { timeout: 90000 }); const tTut = at();
  const w = await p.evaluate(() => ({ say: document.getElementById('tut-t').textContent, skip: document.getElementById('tut-skip').getBoundingClientRect().height, warned: localStorage.getItem('dn-warned') })); ok(words(w.say) <= 6 && w.skip >= 44, `${tag} التعليم ظهر: سطر ≤6 كلمات وتخطّي 44px`, w);
  const ov = await p.evaluate(() => { const r = id => document.getElementById(id).getBoundingClientRect(), t = r('tut-t'), k = r('tut-skip'), c = r('tut'), sc = document.getElementById('tut-t'); return { clash: !(t.right <= k.left || k.right <= t.left || t.bottom <= k.top || k.bottom <= t.top), cut: sc.scrollWidth > sc.clientWidth + 1, inside: c.left >= 0 && c.right <= innerWidth, tw: Math.round(t.width), cw: Math.round(c.width) }; }); ok(!ov.clash && !ov.cut && ov.inside, `${tag} كلام التعليم مش راكب على «تخطّي» ولا مقصوص`, ov);
  await p.waitForTimeout(500); { const c = await textClash(p, '#tut'); ok(!c.length, `${tag} الخطوة look: مفيش نص راكب على شريط التعليم`, c); }
  if (out) { await settle(p); await p.screenshot({ path: `${out}/tut_look_${tag}.jpg`, type: 'jpeg', quality: 85 }); }
  const say = [], clash = async k => { await p.waitForTimeout(450); const c = await textClash(p, '#tut'); ok(!c.length, `${tag} الخطوة ${k}: مفيش نص راكب على شريط التعليم`, c); };
  // 1 لف حواليك (سحب بصباع)
  ok(await step(p) === 'look', `${tag} الخطوة الأولى: لف حواليك`); await swipe(p, '#aim', 130, 0, 8); await waitStep(p, 'hit', 8000); await clash('hit'); say.push(await p.evaluate(() => document.getElementById('tut-t').textContent));
  // 2 اضرب العروسة (لمسة على الضرب)
  const arr = await p.evaluate(() => { const a = document.getElementById('tut-arr'), r = a.getBoundingClientRect(), f = document.getElementById('fire').getBoundingClientRect(); return { vis: !a.hidden, x: Math.round(r.left + r.width / 2), fx: [Math.round(f.left), Math.round(f.right)] }; });
  ok(arr.vis && arr.x >= arr.fx[0] && arr.x <= arr.fx[1], `${tag} السهم باين وعلى زرار الضرب`, arr); await p.tap('#fire'); taps++; tapsShot = taps; const tShot = at(); await waitStep(p, 'ads', 8000);
  // 3 صوّب
  await clash('ads'); say.push(await p.evaluate(() => document.getElementById('tut-t').textContent)); await p.tap('#aim'); taps++; await waitStep(p, 'reload', 8000);
  // 4 عمّر
  await clash('reload'); say.push(await p.evaluate(() => document.getElementById('tut-t').textContent)); await swipe(p, '#fire', 0, 90, 5); await waitStep(p, 'frag', 8000);
  // 5 قنبلة
  await clash('frag'); say.push(await p.evaluate(() => document.getElementById('tut-t').textContent)); await p.tap('#gear'); await p.waitForFunction(() => !__dn.ui.tutor.on, null, { timeout: 10000 });
  const end = await p.evaluate(() => ({ tut: !document.getElementById('tut').hidden, done: localStorage.getItem('dn-tutor'), live: __dn.S.live, list: __dn.drones.list.length })); ok(!end.tut && end.done === '1' && end.live, `${tag} التعليم خلص واتحفظ، واللعب كمّل`, end);
  const all = await p.evaluate(() => document.getElementById('tut') && 0); num({ part: 'path', size: tag, firstShotSec: tShot, tutorShownSec: tTut, tapsToFirstShot: tapsShot, tapsAll: taps });
  ok(tShot <= 30 || KIND === 'webkit' && tShot <= 40, `${tag} من أول لمسة لأول طلقة ≤ 30 ثانية (محاكاة، بعد ما الملفات اتحمّلت)`, tShot); ok(tapsShot <= 3, `${tag} لمسات لحد أول طلقة (تدريب + «تمام» + ضرب، من غير زراير الإذن) ≤ 3`, tapsShot);
  await b.close();
}
if (PART.has('path')) for (const s of SIZES) await path(s, `${s[0]}x${s[1]}`);
// تخطّي
if (PART.has('skip')) {
  const { b, p } = await fresh(ONE.split('x').map(Number)); await p.tap('#go-solo'); await p.tap('#okwarn'); await primes(p); await p.waitForFunction(() => !document.getElementById('tut').hidden, null, { timeout: 90000 });
  const v = await p.evaluate(() => { const k = document.getElementById('tut-skip'); return { vis: k.getBoundingClientRect().width > 0 }; }); await p.tap('#tut-skip'); await p.waitForTimeout(400);
  const r = await p.evaluate(() => ({ tut: !document.getElementById('tut').hidden, on: __dn.ui.tutor.on, saved: localStorage.getItem('dn-tutor'), live: __dn.S.live, scr: document.body.dataset.screen }));
  ok(v.vis && !r.tut && !r.on && r.saved === '1' && r.live && r.scr === 'hud', 'التخطّي: التعليم اتقفل واتحفظ واللعب كمّل', r);
  await p.waitForFunction(() => __dn.drones.list.length > 0 && __dn.drones.wave >= 1, null, { timeout: 20000 }); ok(true, 'بعد التخطّي: الموجة الأولى بدأت'); await b.close();
}
// لاعب قديم: مفيش تعليم ولا إنذار ولا شاشة إذن
// تخزين لاعب 0.9.2 (قبل s15): مفتاح التعليم والإذن والنسخة مش موجودين، والباقي زي ما هو
const OLD = (a = {}) => { for (const k of ['dn-warned', 'dn-hints', 'dn-tutor', 'dn-primed-cam', 'dn-primed-motion', 'dn-best', 'dn-v15']) try { localStorage.removeItem(k); } catch { } for (const [k, v] of Object.entries(a)) try { localStorage.setItem(k, v); } catch { } };
if (PART.has('old')) {
  const { b, p } = await fresh(ONE.split('x').map(Number), { keep: true, init: OLD, arg: { 'dn-warned': '1', 'dn-best': '120' } });
  ok(await p.evaluate(() => localStorage.getItem('dn-tutor') === null && localStorage.getItem('dn-primed-cam') === null && localStorage.getItem('dn-v15') === null), 'لاعب 0.9.2: التخزين مفيهوش dn-tutor ولا dn-primed ولا dn-v15 (زي ما هو فعلًا)');
  await p.tap('#go-solo'); await p.waitForFunction(() => document.body.dataset.screen === 'hud', null, { timeout: 90000 }); await p.waitForTimeout(2500); const r = await p.evaluate(() => ({ tut: !document.getElementById('tut').hidden, on: __dn.ui.tutor.on, warn: document.body.dataset.screen === 'warn', saved: localStorage.getItem('dn-tutor') }));
  ok(!r.tut && !r.on && !r.warn && r.saved === null, 'لاعب 0.9.2 (إنذار وأحسن نتيجة من غير dn-tutor): دخل التدريب على طول من غير تعليم ولا إنذار ولا شاشة إذن', r);
  await p.waitForFunction(() => __dn.drones.list.length > 0, null, { timeout: 20000 }); ok(true, 'لاعب 0.9.2: الموجة الأولى بدأت على طول');
  // «شرح اللعب من الأول» من الإعدادات: بيشتغل حتى للاعب قديم
  await p.evaluate(() => __dn.home()); await p.waitForTimeout(500); await p.tap('#go-set'); await p.tap('#st-tut'); await p.waitForFunction(() => !document.getElementById('tut').hidden, null, { timeout: 60000 }); ok(await step(p) === 'look', '«شرح اللعب من الأول» في الإعدادات: التعليم بدأ تاني (حتى للاعب قديم)'); await b.close();
}
if (PART.has('legacy')) {
  // أحسن نتيجة بس من غير إنذار: برضه قديم (مفيش تعليم)، لكن الإنذار بيظهر
  { const { b, p } = await fresh(ONE.split('x').map(Number), { keep: true, init: OLD, arg: { 'dn-best': '40' } }); await p.tap('#go-solo'); await p.waitForFunction(() => document.body.dataset.screen === 'warn'); await p.tap('#okwarn'); await p.waitForFunction(() => document.body.dataset.screen === 'hud', null, { timeout: 90000 }); await p.waitForTimeout(1500);
    ok(await p.evaluate(() => !__dn.ui.tutor.on && document.getElementById('tut').hidden), 'لاعب عنده أحسن نتيجة بس: الإنذار ظهر ومفيش تعليم'); await b.close(); }
  // iPhone قديم: مفيش شاشة «ليه الحركة» ولا «ليه الكاميرا»، والنظام بيتسأل مباشرة
  { const { b, p } = await fresh(ONE.split('x').map(Number), { ua: IOS, keep: true, init: () => { for (const k of ['dn-hints', 'dn-tutor', 'dn-primed-cam', 'dn-primed-motion', 'dn-best', 'dn-v15']) localStorage.removeItem(k); localStorage.setItem('dn-warned', '1'); window.DeviceOrientationEvent ||= function () { }; DeviceOrientationEvent.requestPermission = async () => { window.__asked = (window.__asked || 0) + 1; return 'granted'; }; } });
    const seen = []; await p.exposeFunction('__seen', k => seen.push(k)); await p.evaluate(() => new MutationObserver(() => { if (document.body.dataset.screen === 'prime') window.__seen(document.getElementById('prime').dataset.k); }).observe(document.body, { attributes: true, attributeFilter: ['data-screen'] }));
    await p.tap('#go-solo'); await p.waitForFunction(() => document.body.dataset.screen === 'hud', null, { timeout: 90000 }); await p.waitForTimeout(800);
    const a = await p.evaluate(() => window.__asked || 0); ok(!seen.length && a >= 1, 'iPhone قديم الإذن: مفيش شاشات «ليه»، والنظام اتسأل مباشرة', { seen, asked: a }); await b.close(); }
  // لاعب جديد (تخزين فاضي) غير القديم: الإنذار والشاشات والتعليم كلهم ظاهرين (مغطّى كمان في path، هنا الفرق القاطع)
  { const { b, p } = await fresh(ONE.split('x').map(Number)); const t = await p.evaluate(() => ({ legacy: __dn.ui.tutor.legacy, seen: __dn.ui.tutor.seen() })); ok(t.legacy === false && t.seen === false, 'تخزين فاضي: لاعب جديد، التعليم لسه ماشافوش', t); await p.tap('#go-solo'); await p.tap('#okwarn'); await primes(p); await p.waitForFunction(() => !document.getElementById('tut').hidden, null, { timeout: 90000 }); ok(true, 'تخزين فاضي: التعليم ظهر'); await b.close(); }
  // أحسن نتيجة بقيم فاسدة في التخزين: صفر، مش Infinity ولا سالب ولا نص
  for (const bad of ['Infinity', '-5', 'abc', 'NaN', '1e999']) {
    const { b, p } = await fresh(ONE.split('x').map(Number), { keep: true, init: OLD, arg: { 'dn-warned': '1', 'dn-tutor': '1', 'dn-primed-cam': '1', 'dn-primed-motion': '1', 'dn-best': bad } });
    await p.waitForTimeout(300); const h = await p.evaluate(() => { __dn.home(); return { sb: document.getElementById('solo-best').textContent, me: document.getElementById('me-best').textContent }; });
    ok(!/Infinity|NaN|-/.test(h.sb + h.me) && (h.sb === '' || h.sb === '0'), `أحسن نتيجة «${bad}» في التخزين: الرئيسية مابتعرضش حاجة غلط`, h);
    await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.live && __dn.drones?.run, null, { timeout: 90000 }); await p.evaluate(() => { const d = __dn.drones; d.score = 50; d.on({ t: 'hurt', dmg: 500, dir: 0 }); }); await p.waitForFunction(() => document.body.dataset.screen === 'done', null, { timeout: 20000 });
    const r = await p.evaluate(() => ({ t: document.getElementById('dtitle').textContent, best: localStorage.getItem('dn-best'), last: document.querySelector('#dlist li:last-child').textContent.replace(/\s+/g, ' ') })); ok(r.t === 'رقم جديد!' && r.best === '50' && !/Infinity|NaN/.test(r.last), `أحسن نتيجة «${bad}»: بتتحسب صفر، وبعد 50 النتيجة «رقم جديد!» والمحفوظ 50`, r); await b.close();
  }
}
// رفض الكاميرا: شاشة بتشرح، وطريق يكمّل من غير كاميرا
if (PART.has('cam')) {
  const { b, p } = await fresh(ONE.split('x').map(Number), { init: () => { if (typeof MediaDevices === 'undefined') return; MediaDevices.prototype.getUserMedia = async () => { throw new DOMException('denied', 'NotAllowedError'); }; } });
  await p.tap('#go-solo'); await p.tap('#okwarn'); await primes(p); await p.waitForFunction(() => document.getElementById('prime')?.dataset.k === 'denied' && document.body.dataset.screen === 'prime', null, { timeout: 60000 });
  const d = await p.evaluate(() => ({ t: document.getElementById('pr-t').textContent, p: document.getElementById('pr-p').textContent, go: document.getElementById('pr-go').textContent, alt: document.getElementById('pr-alt').textContent, altH: document.getElementById('pr-alt').getBoundingClientRect().height }));
  ok(/مقفولة/.test(d.t) && /إعدادات/.test(d.p) && /جرّب/.test(d.go) && /من غير كاميرا/.test(d.alt) && d.altH >= 44, 'رفض الكاميرا: شاشة بتشرح تفتحها منين، وفيها «جرّب تاني» و«كمّل من غير كاميرا»', d); if (out) { await settle(p); await p.screenshot({ path: `${out}/denied.jpg`, type: 'jpeg', quality: 85 }); }
  await p.tap('#pr-alt'); await p.waitForFunction(() => document.body.dataset.screen === 'hud' && !document.getElementById('tut').hidden, null, { timeout: 60000 }); ok(await p.evaluate(() => __dn.S.mode === 'solo' && __dn.S.live), 'رفض الكاميرا: «كمّل من غير كاميرا» دخّل التدريب بخلفية سادة والتعليم شغّال');
  await b.close();
  const o = await fresh(ONE.split('x').map(Number), { init: () => { if (typeof MediaDevices === 'undefined') return; window.__tries = 0; MediaDevices.prototype.getUserMedia = async () => { window.__tries++; throw new DOMException('denied', 'NotAllowedError'); }; } });
  // (العدّاد في الإضافة نفسها: الصفحة بتلف getUserMedia على الـinstance وقت التحميل، فأي تغيير بعدها مابيوصلهاش)
  await o.p.tap('#go-solo'); await o.p.tap('#okwarn'); await primes(o.p); await o.p.waitForFunction(() => document.getElementById('prime')?.dataset.k === 'denied', null, { timeout: 60000 });
  const t0 = await o.p.evaluate(() => window.__tries); await o.p.tap('#pr-go'); await o.p.waitForFunction(t => window.__tries > t && document.getElementById('prime')?.dataset.k === 'denied' && document.body.dataset.screen === 'prime', t0, { timeout: 60000 }); ok(true, 'رفض الكاميرا: «جرّب تاني» بيسأل تاني ويرجع لنفس الشرح من غير ما يقع'); await o.p.keyboard.press('Escape'); await o.p.waitForFunction(() => document.body.dataset.screen === 'home', null, { timeout: 20000 }); ok(true, 'رفض الكاميرا: الرجوع (Escape) بيطلّعه للرئيسية'); await o.b.close();
}
// رفض الحركة (iPhone): شاشتنا الأول بزرار واحد، والنظام مابيتسألش غير بعد الزرار، والرفض مايوقّفش
if (PART.has('motion')) for (const verdict of ['denied', 'granted']) {
  const { b, p } = await fresh(ONE.split('x').map(Number), { ua: IOS, arg: verdict, init: v => { window.DeviceOrientationEvent ||= function () { }; DeviceOrientationEvent.requestPermission = async () => { window.__asked = (window.__asked || 0) + 1; return v; }; } });
  await p.tap('#go-solo'); await p.tap('#okwarn'); await p.waitForFunction(() => document.getElementById('prime')?.dataset.k === 'motion' && document.body.dataset.screen === 'prime', null, { timeout: 30000 });
  const m = await p.evaluate(() => ({ asked: window.__asked || 0, alt: document.getElementById('pr-alt').hidden, lines: document.querySelectorAll('#pr-p span').length, t: document.getElementById('pr-t').textContent }));
  ok(m.asked === 0 && m.alt && m.lines === 2 && /الحركة/.test(m.t), `iPhone (${verdict}): شاشة «ليه الحركة» الأول بزرار واحد، والنظام لسه ماتسألش`, m); if (out && verdict === 'denied') { await settle(p); await p.screenshot({ path: `${out}/prime_motion.jpg`, type: 'jpeg', quality: 85 }); }
  await p.tap('#pr-go'); await p.waitForFunction(() => document.getElementById('prime')?.dataset.k === 'cam' && document.body.dataset.screen === 'prime', null, { timeout: 30000 });
  ok(await p.evaluate(() => window.__asked) === 1, `iPhone (${verdict}): طلب النظام اتنده مرة واحدة من ضغطة الزرار`);
  if (verdict === 'denied') ok(await p.evaluate(() => /من غير إذن الحركة/.test(document.getElementById('toast').textContent)), 'iPhone (رفض): رسالة إنه هيلف بصباعه');
  await primes(p); await p.waitForFunction(() => !document.getElementById('tut').hidden, null, { timeout: 90000 }); ok(await p.evaluate(() => __dn.S.mode === 'solo' && __dn.S.live), `iPhone (${verdict}): التدريب والتعليم اشتغلوا`);
  if (verdict === 'denied') { await swipe(p, '#aim', 130, 0, 8); await waitStep(p, 'hit', 8000); ok(true, 'iPhone (رفض الحركة): اللف بالصباع كمّل التعليم'); }
  await b.close();
}
// الرجوع من الخلفية في نص التعليم: مكانك محفوظ، ومفيش «خلص» غلط
if (PART.has('bg')) {
  const { b, p } = await fresh(ONE.split('x').map(Number)); await p.tap('#go-solo'); await p.tap('#okwarn'); await primes(p); await p.waitForFunction(() => !document.getElementById('tut').hidden, null, { timeout: 90000 }); await swipe(p, '#aim', 130, 0, 8); await waitStep(p, 'hit', 8000);
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(1500);
  await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(800);
  const r = await p.evaluate(() => ({ step: __dn.ui.tutor.step, on: __dn.ui.tutor.on, vis: !document.getElementById('tut').hidden, saved: localStorage.getItem('dn-tutor'), live: __dn.S.live, scr: document.body.dataset.screen })); ok(r.step === 'hit' && r.on && r.vis && r.saved === null && r.live && r.scr === 'hud', 'رجوع من الخلفية في نص التعليم: نفس الخطوة، ومحفوظش إنه خلص', r);
  await p.tap('#fire'); await waitStep(p, 'ads', 8000); ok(true, 'بعد الرجوع: الخطوة اللي بعدها اشتغلت'); await b.close();
}
// نتيجة التدريب وأحسن رقم
if (PART.has('best')) {
  const { b, p } = await fresh(ONE.split('x').map(Number), { keep: true, init: () => { try { localStorage.setItem('dn-warned', '1'); localStorage.setItem('dn-tutor', '1'); localStorage.setItem('dn-primed-cam', '1'); localStorage.setItem('dn-primed-motion', '1'); } catch { } } });
  const die = async score => { await p.waitForFunction(() => __dn.S.live && __dn.drones?.run, null, { timeout: 90000 }); await p.evaluate(s => { const d = __dn.drones; d.score = s; d.nShots = 10; d.hitN = 6; d.on({ t: 'hurt', dmg: 500, dir: 0 }); }, score); await p.waitForFunction(() => document.body.dataset.screen === 'done', null, { timeout: 20000 }); return p.evaluate(() => ({ t: document.getElementById('dtitle').textContent, big: document.getElementById('dbig').textContent, rows: [...document.querySelectorAll('#dlist li')].map(l => l.textContent.replace(/\s+/g, ' ')), best: localStorage.getItem('dn-best') })); };
  await p.tap('#go-solo'); const a = await die(300); ok(a.t === 'رقم جديد!' && a.big === '300' && a.best === '300' && a.rows.length === 5 && /6 من 10/.test(a.rows[2]) && /60%/.test(a.rows[2]), 'نتيجة التدريب: «رقم جديد!» والإصابات والدقة والوقت وأحسن رقم، واتحفظ', a); await settle(p); if (out) { await settle(p); await p.screenshot({ path: `${out}/result_new.jpg`, type: 'jpeg', quality: 85 }); }
  await p.tap('#again'); const c = await die(100); ok(c.t === 'وقعت' && c.best === '300' && /300/.test(c.rows[4]) && !/جديد/.test(c.rows[4]), 'نتيجة أقل: مفيش «رقم جديد»، وأحسن رقم لسه 300', c);
  await p.tap('#dhome'); await p.waitForFunction(() => document.body.dataset.screen === 'home'); const h = await p.evaluate(() => { const e = document.getElementById('solo-best'), s = e.parentElement.getBoundingClientRect(), r = e.getBoundingClientRect(); return { txt: e.textContent, inside: r.left >= s.left - 1 && r.right <= s.right + 1, px: parseFloat(getComputedStyle(e).fontSize) }; });
  ok(h.txt === '300' && h.inside && h.px >= 12, 'زرار التدريب في الرئيسية بيعرض أحسن رقم (300)', h); if (out) { await settle(p); await p.screenshot({ path: `${out}/home_best.jpg`, type: 'jpeg', quality: 85 }); } await b.close();
}
// قسم «العلامة» في الإعدادات
if (PART.has('reticle')) for (const size of [ONE.split('x').map(Number), [568, 320]]) {
  const tag = size.join('x'), { b, p } = await fresh(size, { keep: true, init: () => { try { localStorage.setItem('dn-warned', '1'); localStorage.setItem('dn-tutor', '1'); if (!sessionStorage.__r) { localStorage.removeItem('dn-reticle'); sessionStorage.__r = 1; } } catch { } } });
  await p.tap('#go-set'); await p.waitForFunction(() => !document.getElementById('settings').hidden); await p.locator('#st-ret').scrollIntoViewIfNeeded();
  const g = await p.evaluate(() => { const R = e => e.getBoundingClientRect(), box = document.getElementById('st-ret'), seg = k => [...box.querySelectorAll(`.st-seg[data-k=${k}] button`)], pv = [...box.querySelectorAll('.rt-pv')];
    return { n: { color: seg('color').length, thick: seg('thick').length, dot: seg('dot').length, extra: seg('extra').length }, minH: Math.min(...[...box.querySelectorAll('button')].map(e => R(e).height)), minW: Math.min(...[...box.querySelectorAll('button')].map(e => R(e).width)), pv: pv.map(e => getComputedStyle(e).backgroundColor), reset: !!document.getElementById('rt-reset'), inX: R(box).left >= 0 && R(box).right <= innerWidth, minPx: Math.min(...[...box.querySelectorAll('span,small,button,b')].filter(e => e.textContent.trim() && !e.querySelector('*')).map(e => parseFloat(getComputedStyle(e).fontSize))) }; });
  ok(g.n.color === 6 && g.n.thick === 3 && g.n.dot === 2 && g.n.extra === 3 && g.reset && g.pv.length === 2 && g.pv[0] !== g.pv[1] && g.minH >= 44 && g.minW >= 40 && g.inX && g.minPx >= 12, `${tag} العلامة: 6 ألوان و3 سُمك ونقطة وفتحة ومعاينتين وإعادة، كله ≥44px وكلام ≥12px`, g); if (out) { await settle(p); await p.screenshot({ path: `${out}/reticle_${tag}.jpg`, type: 'jpeg', quality: 85 }); }
  const click = async sel => { await p.locator(sel).scrollIntoViewIfNeeded(); await p.tap(sel); };
  await click('#st-ret [data-k=color] [data-val="#56b4e9"]'); await click('#st-ret [data-k=thick] [data-val="4"]'); await click('#st-ret [data-k=dot] [data-val="false"]'); await click('#st-ret [data-k=extra] [data-val="16"]');
  const s1 = await p.evaluate(() => ({ s: __dn.ui.reticle.getStyle(), pv: [...document.querySelectorAll('#st-ret .rt-x')].map(e => ({ c: getComputedStyle(e).color, w: e.children[0].style.width, u: e.lastChild.style.display })), on: [...document.querySelectorAll('#st-ret .st-seg')].map(e => e.querySelector('.on')?.dataset.val) }));
  ok(s1.s.color === '#56b4e9' && s1.s.thick === 4 && s1.s.dot === false && s1.s.extra === 16 && s1.pv.every(x => x.c === 'rgb(86, 180, 233)' && x.w === '4px' && x.u === 'none') && s1.on.join() === '#56b4e9,4,false,16', `${tag} العلامة: الاختيارات اتطبّقت على العلامة والمعاينتين، واللي مختار باين`, s1);
  const hud = await p.evaluate(() => { const c = document.getElementById('cross'), i = c.querySelector('i'); return { w: i.style.width, g: c.style.getPropertyValue('--g'), col: c.style.color, ls: localStorage.getItem('dn-reticle') }; });
  await p.reload(); await p.waitForFunction(() => window.__dn?.gun.gun, null, { timeout: 90000 }); const s2 = await p.evaluate(() => ({ s: __dn.ui.reticle.getStyle(), w: document.querySelector('#cross>i').style.width })); ok(JSON.stringify(s2.s) === JSON.stringify(s1.s) && s2.w === '4px', `${tag} العلامة: بترجع بعد إعادة الفتح`, [s2, hud]);
  await p.tap('#go-set'); await p.waitForFunction(() => !document.getElementById('settings').hidden); await click('#rt-reset'); const s3 = await p.evaluate(() => __dn.ui.reticle.getStyle()); ok(s3.color === '#ffffff' && s3.thick === 2.5 && s3.dot === true && s3.extra === 0, `${tag} العلامة: «رجّع الافتراضي»`, s3); await b.close();
}

// كارت نتيجة التدريب على 3 مقاسات: مفيش إعادة تحميل في آخر التدريب، والمحتوى كله باين ومقروء بعد دخول الشاشة (لقطة برتقالي سادة كانت اتاخدت وهو لسه شفاف في أول 220ms)
if (PART.has('result')) for (const size of [[568, 320], [844, 390], [932, 430]]) {
  const tag = size.join('x'), { b, p } = await fresh(size, { keep: true, init: () => { try { for (const k of ['dn-best']) localStorage.removeItem(k); localStorage.setItem('dn-warned', '1'); localStorage.setItem('dn-tutor', '1'); localStorage.setItem('dn-primed-cam', '1'); localStorage.setItem('dn-primed-motion', '1'); } catch { } } });
  let loads = 0; p.on('load', () => loads++); loads = 0;
  await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.live && __dn.drones?.run, null, { timeout: 90000 }); await p.evaluate(() => { const d = __dn.drones; d.score = 300; d.nShots = 10; d.hitN = 6; d.on({ t: 'hurt', dmg: 500, dir: 0 }); }); await p.waitForFunction(() => document.body.dataset.screen === 'done', null, { timeout: 20000 });
  const early = await p.evaluate(() => +getComputedStyle(document.getElementById('dtitle')).opacity);   // معلومة: أول لحظة المحتوى شفاف بحكم الأنيميشن، وده مش عيب
  await settle(p);
  const v = await p.evaluate(() => { const q = id => document.getElementById(id), r = e => e.getBoundingClientRect(), vis = e => { for (let n = e; n && n !== document.documentElement; n = n.parentElement) { const s = getComputedStyle(n); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < .99) return false; } const b = r(e); return b.width > 0 && b.left >= -1 && b.right <= innerWidth + 1 && b.top >= -1 && b.bottom <= innerHeight + 1; };
    const items = [q('dtitle'), q('dbig'), ...q('dlist').children, q('again'), q('dhome')]; const boxes = items.map(r), clash = []; for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], c = boxes[j]; if (Math.min(a.right, c.right) - Math.max(a.left, c.left) > 2 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 2) clash.push([i, j]); }
    return { n: items.length, allVisible: items.every(vis), clash, title: q('dtitle').textContent, minFont: Math.min(...items.map(e => parseFloat(getComputedStyle(e).fontSize))), bg: getComputedStyle(q('done')).backgroundColor }; });
  ok(loads === 0, `${tag} نتيجة التدريب: الصفحة ماعملتش إعادة تحميل في آخر التدريب`, loads);
  ok(v.title === 'رقم جديد!' && v.n === 9 && v.allVisible && !v.clash.length && v.minFont >= 13, `${tag} نتيجة التدريب: «رقم جديد!» والخمس صفوف والزراير كلها باينة وماركبتش على بعض`, { ...v, early });
  const hi = await p.evaluate(() => [...document.querySelectorAll('#dlist li')].map(l => getComputedStyle(l).backgroundColor)); ok(hi.slice(0, 4).every(c => c === hi[0]) && hi[4] !== hi[0], `${tag} الصف المميّز هو «أحسن نتيجة» مش «الموجة»`, hi);
  if (out) { await settle(p); await p.screenshot({ path: `${out}/result_${tag}.jpg`, type: 'jpeg', quality: 85 }); } await b.close();
}
if (errs.length) console.log('أخطاء الصفحة:', [...new Set(errs)].slice(0, 5));
ok(!errs.filter(e => !/net::|favicon|Failed to load resource|WebGL|GPU|denied|NotAllowed/i.test(e)).length, 'مفيش pageerror', errs.slice(0, 3));
console.log(bad ? `${bad} فشل` : 'كله تمام'); process.exit(MEASURE ? 0 : bad ? 1 : 0);
