// steps.html بأحداث devicemotion متولّدة (محاكاة)، من مسار فرعي زي GitHub Pages.  node tests/steps.mjs [chromium|webkit] [--shots=<dir>]
// بيقيس: الإذن (iOS بيسأل)، إن الصفحة مابتطلبش كاميرا ولا شبكة، والعدّ جنب بعض، والنسخ والملف (gzip) بيتقروا ويتعدّوا تاني بنفس الأرقام، والشكل نضيف على 390×844 بالطول.
// قرايات الحساس الحقيقية (معدّلها وجايروها ومشي الناس) مابتتقاسش هنا: دي شغل steps.html على موبايل حقيقي.
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize } from 'node:path'; import { fileURLToPath } from 'node:url'; import { gunzipSync } from 'node:zlib';
import { open } from './lib.mjs'; import { signal } from './sig.mjs'; import { Steps } from '../js/loot/steps.js'; import { Walk } from '../js/loot/walk.js';
const kind = process.argv[2]?.startsWith('--') ? 'chromium' : process.argv[2] || 'chromium', shots = process.argv.find(a => a.startsWith('--shots='))?.slice(8), ROOT = fileURLToPath(new URL('..', import.meta.url)), BASE = '/darb-nar/'; let bad = 0;
const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.woff2': 'font/woff2' };
const srv = createServer(async (q, r) => { const p = new URL(q.url, 'http://x').pathname; if (!p.startsWith(BASE)) { r.writeHead(404); return r.end(); } try { const f = normalize(join(ROOT, p.slice(BASE.length))); if (!f.startsWith(ROOT)) throw 0; const b = await readFile(f); r.writeHead(200, { 'content-type': TYPE[extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const origin = `http://127.0.0.1:${srv.address().port}`;
const still = s => ({ kind: 'still', s });
const SIG = {
  walk: signal([still(1), { kind: 'walk', f: 1.8, A: 2.2, n: 10 }, still(1)], { seed: 21, hz: 60 }),
  house: signal([still(1), { kind: 'walk', f: 1.0, A: 1.0, n: 5 }, { kind: 'walk', f: 1.0, A: 1.0, n: 5, turn: 80 }, still(1)], { seed: 22, hz: 60 }),
  spin: signal([still(1), { kind: 'spin', w: 90, f: 1.6, A: 1.0, s: 10 }], { seed: 23, hz: 60 }),
  shake: signal([still(1), { kind: 'shake', f: 4, S: 15, s: 5 }], { seed: 24, hz: 60 }),
  still: signal([still(8)], { seed: 25, hz: 60 }),
};
const NOGYRO = Object.fromEntries(Object.entries(SIG).map(([k, v]) => [k, { ...v, samples: v.samples.map(s => [s[0], s[1], s[2], s[3], null]) }]));
const count = (C, sig) => { const s = new C(); let n = 0; for (const [t, x, y, z, r] of sig.samples) n += s.push(t + 1e4, x, y, z, r); return n; };

// iOS: بيسأل إذن. أندرويد: مفيش requestPermission
async function page(cfg = {}) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await c.addInitScript(cfg => {
    window.__cams = 0; MediaDevices.prototype.getUserMedia = async () => { window.__cams++; throw new DOMException('no', 'NotAllowedError'); }; window.__asked = 0;
    if (cfg.ios) window.DeviceMotionEvent.requestPermission = async () => { window.__asked++; return cfg.deny ? 'denied' : 'granted'; };
    if (cfg.noShare) { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }); Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); }
    if (cfg.share) { Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true }); Object.defineProperty(navigator, 'share', { value: async d => { window.__shared = d.files.map(f => [f.name, f.size, f.type]); }, configurable: true }); }
    // أحداث حساس بتوقيت اللي إحنا عايزينه (الوقت الحقيقي مايهمّش): ساعة الحساس = e.timeStamp
    window.__feed = (samples, touches = []) => { let ti = 0; const ev = (type, t) => { const e = new Event(type); Object.defineProperty(e, 'timeStamp', { value: t }); return e; };
      for (const [t, x, y, z, r] of samples) { const T = t + 1e4; while (ti < touches.length && touches[ti] + 1e4 <= T) window.dispatchEvent(ev('pointerdown', touches[ti++] + 1e4)); const e = ev('devicemotion', T); e.accelerationIncludingGravity = { x, y, z }; e.rotationRate = r ? { alpha: r.alpha, beta: r.beta, gamma: r.gamma } : null; e.interval = 16; window.dispatchEvent(e); } };
  }, cfg);
  const p = await c.newPage(); p.setDefaultTimeout(20000); p.errs = []; p.reqs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'error' && p.errs.push(m.text())); p.on('request', r => p.reqs.push(r.url())); p.on('response', r => r.status() >= 400 && p.errs.push(r.status() + ' ' + r.url()));
  await p.goto(origin + BASE + 'steps.html'); await p.waitForFunction(() => window.__steps && !document.getElementById('go').disabled); return p;
}
const { b } = await open(kind); await b.contexts()[0]?.close();
const shot = (p, n) => shots && p.screenshot({ path: `${shots}/steps-${kind}-${n}.png`, fullPage: true });
const begin = async p => { await p.tap('#go'); await p.waitForFunction(() => __steps.S.perm); await p.evaluate(() => __feed(Array.from({ length: 60 }, (_, i) => [i * 1000 / 60, 0, 0, 9.81, { alpha: 0, beta: 0, gamma: 0 }]))); await p.waitForSelector('#steps:not([hidden])'); };
const rec = async (p, id, samples, touches = []) => { await p.tap(`#s-${id} .go`); await p.waitForSelector(`#s-${id} .go.stop`, { timeout: 8000 }); await p.evaluate(([s, t]) => __feed(s, t), [samples.samples, samples.touches || []]); await p.tap(`#s-${id} .go.stop`); await p.waitForSelector(`#s-${id} .truth:not([hidden])`); };
const nums = (p, id) => p.evaluate(id => { const d = __steps.done[id]; return d && { cur: d.cur, new: d.new }; }, id);

const jobs = {
  async 'أندرويد: من غير إذن، بالجايرو'() {
    const p = await page(); ok('قبل «ابدأ»: مفيش خطوات ولا نتيجة، والتحذير ظاهر', await p.isVisible('#start') && !await p.isVisible('#steps') && !await p.isVisible('#res')); await shot(p, 'start');
    await begin(p); ok('الحساس: المعدّل والجايرو ظاهرين', /60 قراية في الثانية/.test(await p.textContent('#sensor-say')) && /جايرو: أيوه/.test(await p.textContent('#sensor-say')), await p.textContent('#sensor-say')); await shot(p, 'ready');
    for (const id of ['walk', 'house', 'spin', 'shake', 'still']) await rec(p, id, SIG[id]);
    const want = id => ({ cur: count(Steps, SIG[id]), new: count(Walk, SIG[id]) });
    for (const id of ['walk', 'house', 'spin', 'shake', 'still']) { const got = await nums(p, id), w = want(id); ok(`${id}: العدّ في الصفحة زي العدّ في node (حالي ${w.cur}، مقترح ${w.new})`, got.cur === w.cur && got.new === w.new, [got, w]); }
    const w = await nums(p, 'walk'), h = await nums(p, 'house'); ok('مشي عادي: المقترح 10 (±1)، ومشي البيت بلفّة: المقترح أقرب من الحالي', Math.abs(w.new - 10) <= 1 && Math.abs(h.new - 10) <= Math.abs(h.cur - 10) && Math.abs(h.new - 10) <= 2, { w, h });
    const z = ['spin', 'shake', 'still']; ok('لفّ وهزّ ووقوف: ولا خطوة من الاتنين', (await Promise.all(z.map(id => nums(p, id)))).every(x => x.cur === 0 && x.new === 0));
    await p.fill('#s-walk input', '9'); ok('«مشيت فعلًا» بيتغيّر في الجدول والملخص', (await p.inputValue('#text')).includes('الحقيقي 9') && /9/.test(await p.textContent('#table'))); await p.fill('#s-walk input', '10');
    const text = await p.inputValue('#text'); ok('الملخص: الموبايل والمعدّل والجايرو وكل الخطوات الخمسة', /المتصفح: /.test(text) && /60 قراية/.test(text) && /جايرو: أيوه/.test(text) && text.split('\n').filter(l => /^\d\./.test(l)).length === 5, text.split('\n').length);
    await p.evaluate(() => { window.__copied = null; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__copied = t; } }, configurable: true }); }); await p.tap('#copy'); await p.waitForFunction(() => window.__copied); ok('انسخ النتيجة: النص اتنسخ، والزرار قال', (await p.evaluate(() => window.__copied)) === text && /اتنسخت/.test(await p.textContent('#copy')));
    const [dl] = await Promise.all([p.waitForEvent('download'), p.tap('#send')]); const buf = await readFile(await dl.path()), name = dl.suggestedFilename(), json = JSON.parse((name.endsWith('.gz') ? gunzipSync(buf) : buf).toString());
    ok('ابعت الملف (من غير مشاركة): نزل ملف gzip صغير', /^steps-.*\.json\.gz$/.test(name) && buf.length < 400e3, [name, buf.length]);
    ok('الملف: 5 تسجيلات بقرايات خام وجايرو وأوقات، من غير أي حاجة تانية', json.app === 'darb-steps' && json.recs.length === 5 && json.recs.every(r => r.t.length * 3 === r.a.length && r.g && r.g.length === r.a.length) && !JSON.stringify(json).match(/image|video|audio|geo/i), json.recs.map(r => r.t.length));
    ok('الملف: معدّل الحساس والجايرو والشاشة', json.sensor.hz > 50 && json.sensor.gyro === true && json.screen[0] > 0, json.sensor);
    // إعادة العدّ من الملف لازم تدّي نفس أرقام الصفحة
    const replay = (C, r) => { const s = new C(); let n = 0, ti = 0; for (let i = 0; i < r.t.length; i++) { while (ti < r.touch.length && r.touch[ti] <= r.t[i]) { const tt = 1e4 + r.touch[ti++]; s.touch?.(tt); } const g = r.g[i * 3] === null ? null : { alpha: r.g[i * 3] / 10, beta: r.g[i * 3 + 1] / 10, gamma: r.g[i * 3 + 2] / 10 }; n += s.push(1e4 + r.t[i], r.a[i * 3] / 100, r.a[i * 3 + 1] / 100, r.a[i * 3 + 2] / 100, g); } return n; };
    const rp = json.recs.map(r => [r.id, replay(Steps, r), replay(Walk, r), r.cur, r.new]); ok('الملف بيتعدّ تاني بنفس أرقام الصفحة (±1 من تقريب القرايات)', rp.every(([, a, b, c, d]) => Math.abs(a - c) <= 1 && Math.abs(b - d) <= 1), rp);
    await shot(p, 'result'); const wide = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); ok('الشكل على 390×844: مفيش سكرول جنبي', wide[0] <= wide[1], wide);
    ok('كاميرا: ولا طلب', await p.evaluate(() => window.__cams) === 0); return p;
  },
  async 'آيفون: بيسأل إذن، من غير جايرو'() {
    const p = await page({ ios: true, noShare: true }); await p.tap('#go'); await p.waitForFunction(() => __steps.S.perm); ok('إذن الحركة اتطلب مرة واحدة من جوه اللمسة', await p.evaluate(() => window.__asked) === 1);
    await p.evaluate(() => __feed(Array.from({ length: 60 }, (_, i) => [i * 1000 / 60, 0, 0, 9.81, null]))); await p.waitForSelector('#steps:not([hidden])'); ok('من غير جايرو: مكتوب «جايرو: لأ»', /جايرو: لأ/.test(await p.textContent('#sensor-say')), await p.textContent('#sensor-say'));
    await rec(p, 'walk', NOGYRO.walk); const g = await nums(p, 'walk'); ok('مشي 10 من غير جايرو: المقترح 10 (±1)', Math.abs(g.new - 10) <= 1 && g.new === count(Walk, NOGYRO.walk), g);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.tap('#send')]); const json = JSON.parse(gunzipSync(await readFile(await dl.path())).toString()); ok('الملف من غير جايرو: g بـnull', json.recs[0].g === null && json.recs[0].a.length === json.recs[0].t.length * 3);
    await shot(p, 'nogyro'); return p;
  },
  async 'مشاركة الملف وإذن مرفوض'() {
    const p = await page({ ios: true, share: true }); await p.tap('#go'); await p.waitForFunction(() => __steps.S.perm); await p.evaluate(() => __feed(Array.from({ length: 60 }, (_, i) => [i * 1000 / 60, 0, 0, 9.81, null]))); await p.waitForSelector('#steps:not([hidden])');
    await rec(p, 'still', NOGYRO.still); await p.tap('#send'); await p.waitForFunction(() => window.__shared); const sh = await p.evaluate(() => window.__shared); ok('المشاركة: ملف gzip واحد اتبعت للـshare', sh.length === 1 && /\.json\.gz$/.test(sh[0][0]) && sh[0][1] > 100, sh); ok('ورسالة «اتبعت»', /اتبعت/.test(await p.textContent('#send-say')));
    const q = await page({ ios: true, deny: true }); await q.tap('#go'); await q.waitForSelector('#sensor:not([hidden])'); ok('إذن مرفوض: الرسالة واضحة والخطوات مستخبية', /رفضت/.test(await q.textContent('#sensor-say')) && !await q.isVisible('#steps'));
    const r = await page({}); await r.tap('#go'); await r.waitForFunction(() => /مابيبعتش/.test(document.getElementById('sensor-say').textContent), null, { timeout: 8000 }); ok('الحساس ساكت: رسالة https، والخطوات بتظهر برضه', await r.isVisible('#steps'), await r.textContent('#sensor-say'));
    r.errs.length = 0; await shot(r, 'silent'); return [p, q, r];
  },
};
for (const [n, f] of Object.entries(jobs)) { try { const r = await f(), ps = [].concat(r); for (const p of ps) { ok(`${n}: من غير أخطاء`, !p.errs.length, p.errs.slice(0, 3)); const out = p.reqs.filter(u => !u.startsWith(origin + BASE) && !u.startsWith('data:') && !u.startsWith('blob:')); ok(`${n}: مفيش طلب برّه الصفحة`, !out.length, out.slice(0, 3)); } } catch (e) { ok(`${n}: وقع`, false, String(e.message).slice(0, 300)); } }
await b.close(); srv.close(); console.log(bad ? 'فشل ' + bad : 'كله عدّى', kind); process.exit(bad ? 1 : 0);
