// models.html (قياس زمن الموديلات) على الماك: كاميرا وهمية، وبعدين من غير كاميرا. محاكاة بمتصفح الماك، مش موبايل: الأرقام هنا أرقام الماك.
//   node tests/models.mjs [chromium|webkit] [--shots=<dir>] [--full]   (--full: 30 كشف مش 5)
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize } from 'node:path'; import { fileURLToPath } from 'node:url';
import { open } from './lib.mjs';
const kind = process.argv[2]?.startsWith('--') ? 'chromium' : process.argv[2] || 'chromium', shots = process.argv.find(a => a.startsWith('--shots='))?.slice(8), FULL = process.argv.includes('--full'), ROOT = fileURLToPath(new URL('..', import.meta.url)), BASE = '/darb-nar/'; let bad = 0;
const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : typeof v === 'string' ? v : JSON.stringify(v)); if (!c) bad++; };
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.tflite': 'application/octet-stream', '.task': 'application/octet-stream' }, sent = [];
const srv = createServer(async (q, r) => { const p = new URL(q.url, 'http://x').pathname; if (!p.startsWith(BASE)) { r.writeHead(404); return r.end(); } try { const f = normalize(join(ROOT, p.slice(BASE.length))); if (!f.startsWith(ROOT)) throw 0; const b = await readFile(f); sent.push(p.slice(BASE.length)); r.writeHead(200, { 'content-type': TYPE[extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const origin = `http://127.0.0.1:${srv.address().port}`;
const { b } = await open(kind); await b.contexts()[0]?.close();
async function page({ cam = true, pre } = {}) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await c.addInitScript(() => { window.__cams = 0; });
  if (cam) await c.addInitScript(() => { MediaDevices.prototype.getUserMedia = async () => { window.__cams++; const c = document.createElement('canvas'); c.width = 720; c.height = 1280; const x = c.getContext('2d'); const id = setInterval(() => { x.fillStyle = '#8a9aa6'; x.fillRect(0, 0, 720, 1280); x.fillStyle = '#2d3a55'; x.fillRect(260, 500, 200, 400); x.fillStyle = '#d9a984'; x.beginPath(); x.arc(360, 440, 60, 0, 7); x.fill(); }, 33); const s = c.captureStream(30), t = s.getVideoTracks()[0], st = t.stop.bind(t); t.stop = () => { clearInterval(id); st(); }; t.getSettings = () => ({ facingMode: 'environment' }); return s; }; });
  else await c.addInitScript(() => { MediaDevices.prototype.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError'); }; });
  if (pre) await c.addInitScript(pre);
  const p = await c.newPage(); p.setDefaultTimeout(60000); p.errs = []; p.reqs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/^INFO:/.test(m.text()) && p.errs.push(m.text())); p.on('request', r => p.reqs.push(r.url()));
  await p.goto(origin + BASE + 'models.html' + (FULL ? '' : '?quick')); p.val = () => p.inputValue('#text'); return p;
}
const shot = (p, n) => shots && p.screenshot({ path: `${shots}/models-${kind}-${n}.png`, fullPage: true });
const finish = p => p.waitForFunction(() => /^خلصنا/.test(document.getElementById('now').textContent) || !document.getElementById('fail').hidden, null, { timeout: 280000 });
const jobs = {
  async 'بالكاميرا'() {
    const p = await page(); ok('الصفحة فيها زرار واحد للبدء', await p.isVisible('#go') && !await p.isVisible('#res')); await shot(p, 'start');
    await p.tap('#go'); await finish(p); const t = await p.val(); await shot(p, 'result'); if (process.argv.includes('--print')) console.log(t);
    ok('الكاميرا اتطلبت مرة واحدة', await p.evaluate(() => window.__cams) === 1);
    ok('الكارت بالعربي فيه المستوى', /المستوى: (كامل|خفيف|قديم)/.test(t), t.match(/المستوى: \S+/)?.[0]);
    ok('فيه نوع المتصفح والنسخة', /المتصفح: .+/.test(t) && /ضرب نار \d+\.\d+/.test(t));
    ok('الموديلات الأربعة ليها أزمنة p50 وp95', ['efficientdet_lite0', 'selfie_segmenter', 'selfie_multiclass_256x256', 'pose_landmarker_lite'].every(m => new RegExp(m + '.*p50 \\d+ · p95 \\d+').test(t)));
    ok('السلسلة في worker واحد وفي اتنين', /أربعة في worker واحد: p50/.test(t) && /اتنين worker.*p50/.test(t));
    ok('مفيش أخطاء في الكارت', !/أخطاء:/.test(t), t.match(/أخطاء:.*/)?.[0]);
    ok('الصورة من الكاميرا الخلفية', /الكاميرا الخلفية/.test(t));
    const db = await p.evaluate(() => Object.entries(localStorage).map(([k, v]) => [k, v.length])); ok('المحفوظ أرقام بس (صغير)', db.every(([k, n]) => n < 8000), db);
    await p.reload(); ok('النتيجة بتفضل بعد الريفريش', /المستوى:/.test(await p.val()));
    await p.tap('#heat'); await p.waitForFunction(() => /الحرارة.*\n.*ث: p50/.test(document.getElementById('text').value) && document.getElementById('heat').textContent.includes('جزء اختياري'), null, { timeout: 120000 }); const h = await p.val(); ok('الحرارة بتسجّل نص دقيقة نص دقيقة', /5ث: p50 \d+/.test(h) && /الأول \d+ms/.test(h), h.match(/الحرارة[\s\S]*/)?.[0]);
    return p;
  },
  async 'من غير كاميرا'() {
    const p = await page({ cam: false }); await p.tap('#go'); await finish(p); const t = await p.val(); await shot(p, 'nocam');
    ok('صورة مرسومة والسبب مكتوب', /صورة مرسومة من غير كاميرا \(NotAllowedError\)/.test(t)); ok('المستوى لسه بيطلع', /المستوى: (كامل|خفيف|قديم)/.test(t)); return p;
  },
  async 'الصفحة اتقفلت في النص'() {
    const p = await page({ cam: false, pre: () => { if (!localStorage.getItem('dn-models')) localStorage.setItem('dn-models', JSON.stringify({ done: null, running: true, at: 'GPU: selfie_multiclass_256x256', heat: null })); } });
    const t = await p.val(); ok('بتقول وقفت فين', /وقفت.*GPU: selfie_multiclass_256x256/.test(t), t); await shot(p, 'crashed'); return p;
  },
};
const only = process.argv.find(a => a.startsWith('--only='))?.slice(7);
for (const [n, f] of Object.entries(jobs)) { if (only && n !== only) continue; try { const p = await f(); ok(`${n}: من غير أخطاء`, !p.errs.length, p.errs.slice(0, 3)); const out = p.reqs.filter(u => !u.startsWith(origin + BASE) && !u.startsWith('blob:') && !u.startsWith('data:')); ok(`${n}: مفيش طلب بره الموقع`, !out.length, out.slice(0, 3)); } catch (e) { ok(`${n}: وقع`, false, e.message.split('\n')[0]); } }
ok('الرئيسية واللعب مابيحمّلوش الموديلات الجديدة (مش في قايمة الكود)', !(await readFile(join(ROOT, 'js/ui/eyefiles.js'), 'utf8')).match(/efficientdet|selfie_/) && !(await readFile(join(ROOT, 'index.html'), 'utf8')).match(/efficientdet|selfie_|models\.html/));
await b.close(); srv.close(); console.log(bad ? 'فشل ' + bad : 'كله عدّى', kind); process.exit(bad ? 1 : 0);
