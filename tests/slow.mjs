// اللعبة على نت بطيء ونت بيقطع: كل شاشة بتاخد قد إيه، واللاعب بيشوف إيه وهو مستني. محاكاة، مش شبكة موبايل حقيقية.
// الإبطاء من proxy قدام السيرفر مش من المتصفح: إبطاء CDP مابيمشيش على ملفات الـworker، فبيطلّع أرقام أحسن من الحقيقة.
// node tests/slow.mjs [url]   KBS=400 (كيلوبايت في الثانية)   OUT=فولدر اللقطات   ONLY=first,wait,data,invite,save,solo,cut,stall,one,retry
//   first: لمسة على طول من غير استنى   wait: WiFi و20 ثانية في الرئيسية الأول   data: المتصفح مابيقولش نوع الشبكة (زي Safari) أو داتا   invite: رابط دعوة   save: WiFi بـ«توفير البيانات»
//   BASE=رابط نسخة مرجعية: فحص «wait» بيقيس الجديد والمرجع بالتبادل (ROUNDS=2 لكل واحد) والجديد مايبقاش أبطأ بأكتر من 0.3 ثانية. من غير BASE: حد ثابت 8.5 ثانية (تقريبي، الماك نفسه بيتذبذب حوالي 0.3). LAG_EYE=ms بيأخّر ملفات العين في الجديد بس (للتجربة العكسية)
//   solo: التدريب مابينزّلش العين   cut: النت قطع ورجع   stall: النت اتعلّق من غير error   one: ملف واحد فشل والباقي كمّل   retry: الكشف فشل مرة واشتغل
process.env.PLAYWRIGHT_BROWSERS_PATH = '0';
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
const { chromium } = await import('playwright'), wait = ms => new Promise(ok => setTimeout(ok, ms));
const NEW = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), BASE = process.env.BASE?.replace(/\/$/, ''), LAG = +(process.env.LAG_EYE || 0); let up = NEW; const kbs = +(process.env.KBS || 400), out = process.env.OUT, only = process.env.ONLY?.split(','), errs = [], all = {}; let bad = 0;
const ok = (c, m) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', m); return c; };
// خط واحد مشترك لكل الملفات بسرعة kbs، وتأخير 150ms لكل طلب، والنصوص مضغوطة زي GitHub Pages. net.mode: 'ok' | 'cut' (بيقفل) | 'stall' (معلّق)
async function proxy() {
  const net = { mode: 'ok', drop: null, eye: 0, mixed: 0, sent: 0, files: new Map(), free: 0 }, live = new Set(), pass = async o => { while (net.mode === 'stall' && !o.destroyed) await wait(100); if (net.mode === 'cut') o.destroy(); };
  const srv = createServer(async (q, o) => {
    const isEye = EYE.includes(q.url.split('?')[0]); live.add(o); if (isEye) net.eye++; o.on('close', () => { live.delete(o); if (isEye) net.eye--; });
    try {
      await pass(o); if (o.destroyed) return; if (isEye && LAG && up === NEW) await wait(LAG); const r = await fetch(up + q.url), type = r.headers.get('content-type') || 'application/octet-stream', f = q.url.split('?')[0]; let body = Buffer.from(await r.arrayBuffer()); const h = { 'content-type': type, 'cache-control': 'max-age=600' };
      if (/text|json|javascript|svg|wasm/.test(type)) { body = gzipSync(body); h['content-encoding'] = 'gzip'; } h['content-length'] = body.length; await wait(150); o.writeHead(r.status, h);
      for (let i = 0; i < body.length; i += 16384) { await pass(o); const part = body.subarray(i, i + 16384), now = Date.now(); net.free = Math.max(net.free, now) + part.length / 1024 / kbs * 1000; await wait(net.free - now); if (o.destroyed) return; if (!o.write(part)) await Promise.race([new Promise(k => o.once('drain', k)), new Promise(k => o.once('close', k))]); net.sent += part.length; if (net.eye && /\/audio\/|fx\.webp/.test(f)) net.mixed += part.length; if (net.drop === f && i > 6e5) { net.drop = null; o.destroy(); return; } net.files.set(f, (net.files.get(f) || 0) + part.length); } o.end();
    } catch { o.destroy(); }
  }); await new Promise(k => srv.listen(0, '127.0.0.1', k));
  net.url = `http://127.0.0.1:${srv.address().port}/?debug`; net.cut = () => { net.mode = 'cut'; for (const o of live) o.destroy(); }; net.close = () => { net.mode = 'ok'; srv.closeAllConnections(); srv.close(); }; return net;
}
const EYE = ['/assets/models/pose_landmarker_lite.task', '/vendor/mediapipe/vision_wasm_internal.wasm'], eyeMB = net => +(EYE.reduce((s, f) => s + (net.files.get(f) || 0), 0) / 1e6).toFixed(2), sec = a => +((Date.now() - a) / 1000).toFixed(1);
// متصفح جديد بكاش فاضي لكل حالة
async function run(name, fn, init, force, query = '') {
  if (only && !only.includes(name) && !force) return; console.log('--', name); const net = await proxy(), t = all[name] = {}, b = await chromium.launch({ channel: 'chromium', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--mute-audio', '--use-angle=metal', '--enable-gpu'] });
  try {
    const c = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, permissions: ['camera'] }); if (init) await c.addInitScript(init); const p = await c.newPage(); p.setDefaultTimeout(240000); p.on('pageerror', e => errs.push(`${name}: ${e.message}`));
    const shot = n => out && p.screenshot({ path: `${out}/${name}_${n}.jpg`, quality: 75, type: 'jpeg' }), a = Date.now(); await p.goto(net.url + query, { waitUntil: 'commit' }); await p.waitForSelector('#go-solo', { state: 'visible' }); t['الرئيسية ظهرت (ث)'] = sec(a); const s0 = Date.now();
    await p.waitForFunction(() => document.documentElement.classList.contains('ready')); t['الزراير شغّالة (ث)'] = sec(a); await fn({ p, c, net, t, shot, a, s0 });
  } catch (e) { errs.push(`${name}: ${e.message.split('\n')[0]}`); } finally { await b.close(); net.close(); }
}
const wifi = `Object.defineProperty(Navigator.prototype, 'connection', { get: () => (__C) });`.replace('__C', JSON.stringify({ type: 'wifi', effectiveType: '4g', saveData: false })), conn = o => `Object.defineProperty(Navigator.prototype, 'connection', { get: () => (${JSON.stringify(o)}) });`;
const lab = async p => { await p.tap('#go-set'); await p.tap('#go-lab'); if (await p.locator('#okwarn').isVisible().catch(() => false)) await p.tap('#okwarn'); }, detecting = p => p.waitForFunction(() => __dn.S.mode === 'lab' && __dn.eye.map && __dn.eye.ms > 0);
const load = p => p.evaluate(() => { const l = document.getElementById('load'), on = getComputedStyle(l).display !== 'none'; return { on, pct: on ? document.getElementById('lo-bar').getAttribute('aria-valuenow') : null, text: on ? l.innerText.replace(/\s+/g, ' ').trim() : '', again: on && !document.getElementById('lo-again').hidden }; });

await run('first', async ({ p, net, t, shot, a }) => {
  await p.waitForFunction(() => window.__dn?.gun.gun); t['الرئيسية والسلاح (ث)'] = sec(a); t['نزل لحد الرئيسية (MB)'] = +((net.sent - eyeMB(net) * 1e6) / 1e6).toFixed(2); await shot('home'); const s = net.sent;
  const z = Date.now(); await lab(p); const tap = Date.now(); await p.waitForFunction(() => { const v = document.getElementById('lo-bar').getAttribute('aria-valuenow'); return v != null && getComputedStyle(document.getElementById('load')).display !== 'none'; }, null, { polling: 30 }); t['النسبة ظهرت بعد اللمسة (ث)'] = +((Date.now() - tap) / 1000).toFixed(2); ok(Date.now() - tap < 1000, `نسبة حقيقية خلال ثانية من اللمسة (${Date.now() - tap}ms)`);
  // النسبة ماشية مع البايتات: قراءات كل ثانية ونص قصاد اللي السيرفر بعته فعلًا
  const reads = []; for (let i = 0; i < 8; i++) { const l = await load(p); if (!l.on || l.pct == null) break; const real = eyeMB(net) / 8.69 * 100; reads.push([+l.pct, Math.round(real)]); if (i === 2) { t['بيشوف إيه'] = l.text; await shot('wait'); } await p.waitForTimeout(1500); }
  ok(reads.length > 4 && reads.every(([x], i) => !i || x >= reads[i - 1][0]) && reads.every(([x, y]) => Math.abs(x - y) < 9), 'النسبة بتزيد بس، وقريبة من اللي السيرفر بعته: ' + reads.map(r => r.join('/')).join(' '));
  await detecting(p); ok(net.mixed === 0, `الأصوات والمؤثرات مانزلوش وسط ملفات العين (${net.mixed} بايت)`); t['أول كشف جاهز من اللمسة (ث)'] = sec(z); t['نزل لأول كشف (MB)'] = +((net.sent - s) / 1e6).toFixed(2); await shot('lab'); ok(eyeMB(net) < 8.9, `ملفات الكشف نزلت مرة واحدة بس (${eyeMB(net)}MB)`);
  const q = Date.now(); await p.tap('#pause'); await p.tap('#quit'); await lab(p); await p.waitForFunction(() => __dn.S.mode === 'lab' && __dn.eye.map); t['تاني مرة (ث)'] = sec(q);
});
const waited = [], waitFn = who => async ({ p, net, t, shot, s0 }) => {
  await p.waitForTimeout(Math.max(0, 20000 - (Date.now() - s0))); t['نزل من ملفات العين بعد 20 ثانية (MB)'] = eyeMB(net); const z = Date.now(); await lab(p); await shot('tap'); t['بيشوف إيه'] = (await load(p)).text; await detecting(p); const s = t['أول كشف جاهز من اللمسة (ث)'] = sec(z); if (process.env.DUMP) console.log(await p.evaluate(() => performance.getEntriesByType('resource').map(e => `${(e.startTime / 1000).toFixed(2)} ← ${(e.responseEnd / 1000).toFixed(2)}  ${(e.encodedBodySize / 1024).toFixed(0)}KB  ${e.name.split('/').pop()}`).join('\n'))); ok(net.mixed === 0, `الأصوات والمؤثرات مانزلوش وسط ملفات العين (${net.mixed} بايت)`); waited.push([who, s]); ok(eyeMB(net) < 8.9, `ملفات الكشف نزلت مرة واحدة بس (${eyeMB(net)}MB)`);
};
// بالتبادل (جديد، مرجع، مرجع، جديد) عشان أي انجراف في الماك ماياخدش جنب. من غير BASE: حد ثابت تقريبي
const rounds = BASE ? +(process.env.ROUNDS || 2) : 1;
for (let k = 0; k < rounds; k++) for (const who of (k % 2 ? ['base', 'new'] : ['new', 'base'])) { if (who === 'base' && !BASE) continue; up = who === 'new' ? NEW : BASE; await run(who === 'new' ? 'wait' : 'wait-base', waitFn(who), wifi, who === 'base'); }
up = NEW;
if (waited.length && (!only || only.includes('wait'))) {
  const avg = w => { const v = waited.filter(x => x[0] === w).map(x => x[1]); return v.length ? v.reduce((a, b) => a + b) / v.length : NaN; }, n = avg('new');
  if (BASE) { const b = avg('base'); all.waitCompare = { new: waited.filter(x => x[0] === 'new').map(x => x[1]), base: waited.filter(x => x[0] === 'base').map(x => x[1]) }; ok(n - b <= 0.3, `20 ثانية في الرئيسية وبعدها لمسة: الكشف جاهز في ${n.toFixed(1)} ثانية والمرجع ${b.toFixed(1)} (مسموح أبطأ بـ0.3 بالكتير، الفرق ${(n - b).toFixed(2)})`); }
  else ok(n < 8.5, `20 ثانية في الرئيسية وبعدها لمسة: الكشف جاهز في ${n.toFixed(1)} ثانية (الحد 8.5، تقريبي: الماك بيتذبذب حوالي 0.3 ثانية. مرّر BASE=<رابط نسخة مرجعية> لمقارنة نسبية)`);
}
for (const [name, go, label] of [['cut', n => n.cut(), 'النت قطع'], ['stall', n => { n.mode = 'stall'; }, 'النت اتعلّق من غير error']]) await run(name, async ({ p, net, t, shot }) => {
  await p.waitForFunction(() => window.__dn?.gun.gun); await lab(p); await p.waitForFunction(() => +document.getElementById('lo-bar').getAttribute('aria-valuenow') >= 75); go(net); const z = Date.now();
  await p.waitForFunction(() => !document.getElementById('lo-again').hidden && getComputedStyle(document.getElementById('load')).display !== 'none'); t['الرسالة ظهرت بعد (ث)'] = sec(z); const l = await load(p); t['الرسالة'] = l.text; await shot('message'); ok(/النت قطع/.test(l.text) && /جرّب تاني/.test(l.text) && sec(z) < 14, `${label}: رسالة واضحة ومعاها «جرّب تاني» بعد ${sec(z)} ثانية`);
  if (name === 'cut') { await p.tap('#lo-again'); await p.waitForTimeout(300); await p.waitForFunction(() => !document.getElementById('lo-again').hidden); ok(true, 'جرّب تاني والنت لسه قاطع: الرسالة بترجع'); await p.tap('#lo-back'); await p.waitForFunction(() => document.body.dataset.screen === 'home' && !document.getElementById('load').classList.contains('on')); ok(await p.evaluate(() => !document.getElementById('cam').srcObject), '«رجوع»: للرئيسية والكاميرا اتقفلت'); net.mode = 'ok'; await lab(p); }
  else { net.mode = 'ok'; await p.tap('#lo-again'); }
  await detecting(p); ok(true, 'النت رجع: كمّل والكشف اشتغل'); t['نزل من ملفات العين في الآخر (MB)'] = eyeMB(net); ok((net.files.get(EYE[1]) || 0) < 2.95e6, 'الملف اللي كان خلص قبل القطع مانزلش تاني');
});
// الشبكة مش WiFi مؤكدة: مفيش أي تنزيل لوحده، وبيبدأ من أول لمسة على «العب» من غير استنى
for (const [k, init] of [['data', null], ['data-4g', conn({ type: 'cellular', effectiveType: '4g' })], ['data-slow', conn({ type: 'wifi', effectiveType: '2g' })], ['save', conn({ type: 'wifi', effectiveType: '4g', saveData: true })]]) await run(k, async ({ p, net, t }) => {
  await p.waitForFunction(() => window.__dn?.gun.gun); if (init) ok(await p.evaluate(() => navigator.connection.type + navigator.connection.effectiveType + navigator.connection.saveData) === { 'data-4g': 'cellular4gundefined', 'data-slow': 'wifi2gundefined', save: 'wifi4gtrue' }[k], `${k}: الشبكة المتقلّدة واصلة للصفحة`); await p.waitForTimeout(8000); ok(eyeMB(net) === 0, `${k}: 8 ثواني في الرئيسية ومفيش تنزيل لوحده (${eyeMB(net)}MB)`); if (k === 'data-4g' || k === 'data-slow') return;
  if (k === 'data') { await p.tap('#go-duel'); await p.waitForTimeout(3000); ok(eyeMB(net) > .4, `${k}: لمسة «العب» بدأت التنزيل (${eyeMB(net)}MB في 3 ثواني)`); t['بعد 3 ثواني من «العب» (MB)'] = eyeMB(net); }
  else { await lab(p); await p.waitForFunction(() => +document.getElementById('lo-bar').getAttribute('aria-valuenow') >= 5); ok(true, `${k}: وبينزل بنسبة لما يطلبه`); }
}, init, only?.includes('data') && k.startsWith('data'));
await run('invite', async ({ p, net, t }) => { await p.waitForFunction(() => window.__dn?.gun.gun); await p.waitForTimeout(4000); ok(eyeMB(net) > .4, `رابط دعوة: التنزيل بدأ من غير لمس (${eyeMB(net)}MB)`); }, null, false, '&r=48213');
// التدريب: لا بيبدأ التنزيل، ولو كان ماشي على WiFi بيقف، وبيكمّل بعد الرجوع
await run('solo', async ({ p, net, t }) => {
  await p.waitForFunction(() => window.__dn?.gun.gun); await p.waitForTimeout(3000); const z = Date.now(); await p.tap('#go-solo'); if (await p.locator('#okwarn').isVisible().catch(() => false)) await p.tap('#okwarn'); await p.waitForFunction(() => __dn.S.live); t['التدريب بدأ بعد (ث)'] = sec(z); await p.waitForTimeout(3000); const e0 = eyeMB(net); await p.waitForTimeout(8000); const e1 = eyeMB(net);
  ok(e1 - e0 < .05, `WiFi: التنزيل واقف طول التدريب (${e0} ← ${e1}MB في 8 ثواني)`); await p.evaluate(() => document.getElementById('quit').click()); const b = Date.now(); while (eyeMB(net) <= e1 + .5 && Date.now() - b < 15000) await wait(100);   // أقل من مهلة إعادة المحاولة (20 ثانية)، عشان أول محاولة لو فشلت تبان
  t['كمّل بعد الرجوع (ث)'] = sec(b); if (!ok(eyeMB(net) > e1 + .5, `وبيكمّل بعد الرجوع للرئيسية (${e1} ← ${eyeMB(net)}MB في ${sec(b)} ثانية)`)) console.log('     طلبات مفتوحة عند السيرفر:', net.eye, JSON.stringify(await p.evaluate(() => ({ scr: __dn.S.screen, got: __dn.ui.eyeFiles.got, net: performance.getEntriesByType('resource').filter(r => /wasm|task/.test(r.name)).map(r => [r.name.split('/').pop(), Math.round(r.startTime), Math.round(r.responseEnd), r.transferSize]) }))));
}, wifi);
await run('solo-data', async ({ p, net }) => { await p.waitForFunction(() => window.__dn?.gun.gun); await p.tap('#go-solo'); if (await p.locator('#okwarn').isVisible().catch(() => false)) await p.tap('#okwarn'); await p.waitForFunction(() => __dn.S.live); await p.waitForTimeout(8000); ok(eyeMB(net) === 0, `التدريب من غير WiFi: ولا بايت من ملفات العين (${eyeMB(net)}MB)`); }, null, only?.includes('solo'));
// ملف واحد السيرفر وقّعه مرة: الباقي مايتلغيش
await run('one', async ({ p, net }) => { await p.waitForFunction(() => window.__dn?.gun.gun); net.drop = EYE[1]; await lab(p); await detecting(p); ok(net.drop === null && (net.files.get(EYE[0]) || 0) < 5.8e6, `ملف واحد وقع في النص: الموديل مانزلش تاني (${((net.files.get(EYE[0]) || 0) / 1e6).toFixed(2)}MB) والكشف اشتغل من غير رسالة`); });
// الكشف نفسه فشل مرة والسيرفر واصل: محاولة تانية. ولو فشل مرتين: الرسالة والرجوع
await run('retry', async ({ p, t }) => {
  await p.waitForFunction(() => window.__dn?.gun.gun); await p.evaluate(() => { const e = __dn.eye, f = e.load.bind(e); window.__n = 0; e.load = a => ++window.__n < 2 ? Promise.reject(new Error('test')) : f(a); }); await lab(p); await detecting(p); ok(await p.evaluate(() => window.__n) === 2, 'الكشف فشل مرة: حاول تاني لوحده واشتغل');
  await p.tap('#pause'); await p.tap('#quit'); await p.evaluate(() => { window.__n = 0; __dn.eye.load = () => { window.__n++; return Promise.reject(new Error('test')); }; }); await lab(p); await p.waitForFunction(() => document.body.dataset.screen === 'home' && !document.getElementById('load').classList.contains('on') && /ماشتغلش/.test(document.getElementById('toast').textContent)); ok(await p.evaluate(() => window.__n) === 2, 'فشل مرتين: ساعتها بس بيقول المتصفح مش بيدعم');
});
console.log(JSON.stringify({ kbs, all, errs }, null, 1)); process.exit(errs.length || bad ? 1 : 0);
