// تمن CAM2.crop في سطر «انسخ النتيجة» (camRead): node tests/camgrabline.mjs
// المسار (vf = VideoFrame واحد لـlo وhi، full = الكادر كله: مفيش VideoFrame أو كاميرا ≤ 1280 أو resize متجاهَل)، وعدد مرات new VideoFrame رمى، وزمن grab p50/p95 وعدد العيّنات. من غير أي معرّف جهاز
globalThis.location = { search: '' }; globalThis.document = { getElementById: () => ({ videoWidth: 1920, videoHeight: 1080 }) };
let bad = 0; const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
const C = await import(new URL('../js/camera.js', import.meta.url));
ok('camera.js مافيهوش import ثابت لـframe.js (أول فتحة)', !/^import[^\n]*frame\.js/m.test((await import('node:fs')).readFileSync(new URL('../js/camera.js', import.meta.url), 'utf8')));
ok('crop مفتوح وframe.js لسه ماتحمّلش: grab -', (C.CAM2.crop = true, / grab -$/.test(C.camRead())), C.camRead()); C.CAM2.crop = false;
const F = await import(new URL('../js/eye/frame.js', import.meta.url));
const img = (w, h) => ({ width: w, height: h, close() { } }); let throwVF = false;
globalThis.VideoFrame = class { constructor() { if (throwVF) throw new DOMException('no frame', 'InvalidStateError'); } close() { } };
globalThis.createImageBitmap = async (s, ...a) => a.length >= 4 ? img(a[2], a[3]) : a[0]?.resizeWidth ? img(a[0].resizeWidth, a[0].resizeHeight) : img(1920, 1080);
ok('crop مقفول ومفيش طلقة: السطر زي ما هو بالحرف', C.camRead() === 'cam 1920x1080 keys none', C.camRead()); C.CAM2.crop = true;
ok('قبل أي طلقة: grab -', / grab -$/.test(C.camRead()), C.camRead().slice(-30));
const V = { videoWidth: 1920, videoHeight: 1080 }; for (let i = 0; i < 5; i++) await F.grab(V);
throwVF = true; for (let i = 0; i < 2; i++) { try { await F.grab(V); } catch { } } throwVF = false;
await F.grab({ videoWidth: 1280, videoHeight: 720 });
const line = C.camRead(), m = line.match(/ grab (\S+) n(\d+) p50 ([\d.]+)ms p95 ([\d.]+)ms vffail (\d+)/);
ok('السطر: المسار وعدد العيّنات والزمن وفشل VideoFrame', !!m && m[1] === 'vf5/full1' && m[2] === '6' && m[5] === '2', line.slice(line.indexOf(' grab')));
ok('مفيش معرّف جهاز (userAgent وغيره)', !/Mozilla|Android|iPhone|deviceId|label/i.test(line));
// قيم غريبة في globalThis.__camGrab (سكريبت من نفس الأصل): السطر أرقام وكلمات ثابتة بس، ومن غير رمي
{ const keep = globalThis.__camGrab, LINE = /^cam 1920x1080 keys none grab vf\d+\/full\d+ n\d+ p50 (\d+(\.\d)?|-)ms p95 (\d+(\.\d)?|-)ms vffail \d+$/;
  for (const g of [{ vf: '<b>x</b>', full: {}, vffail: 'abc', ms: ['x', NaN, 12, 14] }, { vf: 1, full: 0, vffail: 0, ms: 'zz' }, { vf: Infinity, full: -0, vffail: null, ms: null }, 'str', 7]) {
    globalThis.__camGrab = g; let r; try { r = C.camRead(); } catch (e) { r = 'THREW ' + e; }
    ok(`__camGrab غريب ${JSON.stringify(g)}: السطر بشكله`, r === 'cam 1920x1080 keys none' + (C.CAM2.crop ? ' grab -' : '') || LINE.test(r), r); }
  globalThis.__camGrab = { vf: 2, full: '<b>x</b>', vffail: 'abc', ms: ['x', NaN, -5, 12, 14] }; C.CAM2.crop = true;
  ok('الزمن من 12 و14 بس، والعدّ من الأرقام بس', C.camRead().endsWith(' grab vf2/full0 n2 p50 14ms p95 14ms vffail 0'), C.camRead()); globalThis.__camGrab = keep; }
console.log(bad ? 'FAIL ' + bad : 'ALL OK'); process.exit(+!!bad);
