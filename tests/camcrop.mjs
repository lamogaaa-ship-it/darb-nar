// CAM2.crop (EYE_SPRINT 3-و) من غير متصفح: node tests/camcrop.mjs
// 1) blit بتختار المصدر صح (الكادر العادي زي ما هو، جوه hi = بالدقة الأصلية، بره hi ولو ببكسل = كله من lo بالمعامل k).
// 2) padded (اللي parts.js والقصّة والهيكل بيعدّوا منه) شغّالة على { lo, hi } من غير drawImage على object مش صورة.
// 3) العامل: m.bmp بنوعيه (ImageBitmap و{ lo, hi }) بيتقفل مرة واحدة، بعد ما run/scan يخلصوا حتى لو Promise (سطري await).
// 4) مفيش مستهلك للـbmp جوه العين بيرسم منه بـdrawImage مباشر (لازم blit أو padded): فحص نص على js/eye/*.js وjs/eye-core.js.
import { readFileSync, readdirSync } from 'fs';
let bad = 0; const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
const { blit, moves, shut, grab, view } = await import(new URL('../js/eye/frame.js', import.meta.url));
// كانفاس وهمي: بيسجّل drawImage، وبيرمي TypeError زي المتصفح لو المصدر مش صورة (مالوش width)
const ctx = () => { const calls = []; return { calls, drawImage(src, ...a) { if (!src || typeof src.width !== 'number') throw new TypeError('not an image'); calls.push([src.tag, ...a.map(v => Math.round(v * 100) / 100)]); } }; };
const img = (tag, width, height) => ({ tag, width, height, closed: 0, close() { this.closed++; } });
const F = () => ({ lo: img('lo', 1280, 720), hi: img('hi', 540, 540), k: 1280 / 1920, hx: 690, hy: 270 });
let x = ctx(); blit(x, img('full', 1920, 1080), 10, 20, 30, 40, 0, 0, 30, 40); ok('عادي: drawImage زي ما هو', x.calls[0]?.join() === 'full,10,20,30,40,0,0,30,40', x.calls);
x = ctx(); blit(x, F(), 700, 300, 100, 100, 0, 0, 64, 64); ok('جوه hi: من القصّة الأصلية بإزاحتها', x.calls[0]?.join() === 'hi,10,30,100,100,0,0,64,64', x.calls);
x = ctx(); blit(x, F(), 690, 270, 540, 540, 0, 0, 64, 64); ok('hi بالظبط على الحدود: من hi', x.calls[0]?.[0] === 'hi', x.calls);
x = ctx(); blit(x, F(), 690, 270, 541, 540, 0, 0, 64, 64); ok('بكسل واحد بره hi: القصّة كلها من lo (×k)', x.calls[0]?.join() === `lo,460,180,360.67,360,0,0,64,64`, x.calls);
x = ctx(); blit(x, F(), 0, 0, 1920, 1080, 0, 0, 48, 27); ok('الكادر كله (room): من lo', x.calls[0]?.join() === 'lo,0,0,1280,720,0,0,48,27', x.calls);
const f = F(); ok('moves: الاتنين يتنقلوا', moves(f).length === 2 && moves(img('a', 1, 1)).length === 1 && moves(null).length === 0);
shut(f); ok('shut: الاتنين اتقفلوا', f.lo.closed === 1 && f.hi.closed === 1);
// grab بـVideoFrame وcreateImageBitmap مزيّفين: (أ) عادي، (ب) متصفح بيتجاهل resizeWidth، (ج) lo أو hi اترفض، (د) مفيش VideoFrame (Safari < 16.4)
const fakeCIB = ({ ignore = false, fail = -1, vf = true } = {}) => { const made = [], frames = []; let n = 0;
  globalThis.VideoFrame = vf ? class { constructor(v) { this.v = v; this.closed = 0; frames.push(this); } close() { this.closed++; } } : undefined;
  globalThis.createImageBitmap = async (src, ...a) => { const i = n++; if (i === fail) throw new Error('boom'); const v = src.v || src, o = a.length >= 4 ? img('hi', a[2], a[3]) : a[0]?.resizeWidth && !ignore ? img('lo', a[0].resizeWidth, a[0].resizeHeight) : img(a.length ? 'lo' : 'full', v.videoWidth, v.videoHeight); o.from = src.v ? 'frame' : 'video'; made.push(o); return o; }; return { made, frames }; };
const V = (w, h) => ({ videoWidth: w, videoHeight: h });
let K = fakeCIB(), g = await grab(V(1920, 1080)); ok('grab 1080: lo 1280 وhi 540² من VideoFrame واحد، والـframe اتقفل', g.lo?.width === 1280 && Math.abs(g.k - 1280 / 1920) < 1e-9 && g.hi.width === 540 && g.hx === 690 && g.hy === 270 && K.frames.length === 1 && K.frames[0].closed === 1 && K.made.every(o => o.from === 'frame'), { k: g.k, frames: K.frames.length });
K = fakeCIB(); g = await grab(V(1280, 720)); ok('grab 720: ImageBitmap عادي زي النهارده (من غير VideoFrame)', !g.lo && g.width === 1280 && K.made.length === 1 && !K.frames.length);
K = fakeCIB({ vf: false }); g = await grab(V(1920, 1080)); ok('grab من غير VideoFrame: الكادر كله زي النهارده', !g.lo && g.width === 1920 && K.made.length === 1);
K = fakeCIB({ ignore: true }); g = await grab(V(1920, 1080)); ok('grab وresize متجاهَل: الكادر كله عادي من غير hi، وhi اتقفل', !g.lo && g.width === 1920 && K.made.find(o => o.tag === 'hi')?.closed === 1, { w: g.width });
for (const fail of [0, 1]) { K = fakeCIB({ fail }); let err = null; try { await grab(V(1920, 1080)); } catch (e) { err = e.message; } ok(`grab و${fail ? 'hi' : 'lo'} اترفض: الغلط طالع، واللي اتعمل اتقفل، والـframe اتقفل`, err === 'boom' && K.made.every(o => o.closed === 1) && K.frames[0].closed === 1, { err, closed: K.made.map(o => o.closed) }); }
// padded: من غير موديلات (eye-core بيحمّل vision_bundle، فبنقرا الدالة نصّها ونحقن blit)
const core = readFileSync(new URL('../js/eye-core.js', import.meta.url), 'utf8'), pd = core.slice(core.indexOf('export function padded'), core.indexOf('\nexport function mannequin')).replace('export ', '');
const padded = new Function('blit', 'view', pd + '\nreturn padded;')(blit, view);
for (const [name, m] of [['جوه', { sx: 800, sy: 300, w: 300, h: 300, vw: 1920, vh: 1080 }], ['طالعة بره الكادر', { sx: -100, sy: -50, w: 600, h: 600, vw: 1920, vh: 1080 }]]) {
  x = ctx(); let err = null; try { padded(x, F(), m, 256, 256); } catch (e) { err = e.message; } ok(`padded على { lo, hi } (${name}): مفيش TypeError`, !err && x.calls.length >= 1, err || x.calls.map(c => c[0]));
}
{ x = ctx(); padded(x, F(), { sx: 680, sy: 300, w: 300, h: 300, vw: 1920, vh: 1080 }, 256, 256); ok('padded: القصّة بتعدّي حدود hi = كلها من lo (مصدر واحد للقصّة)', x.calls.length >= 1 && x.calls.every(c => c[0] === 'lo'), x.calls.map(c => c[0])); }
{ x = ctx(); padded(x, F(), { sx: 700, sy: 280, w: 520, h: 520, vw: 1920, vh: 1080 }, 256, 256); ok('padded: جوه hi = كلها من hi', x.calls.every(c => c[0] === 'hi'), x.calls.map(c => c[0])); }
// parts.js (المسار أ) بيرسم بـpadded(…, DRAW): لازم DRAW يبقى undefined (= الافتراضي blit) أو blit، وإلا { lo, hi } هيرمي TypeError والحكم يقع لـ0.8 بصمت
{ const P = readFileSync(new URL('../js/eye/parts.js', import.meta.url), 'utf8'), m = P.match(/const DRAW = ([\w.]+)/), uses = /padded\([^)]*DRAW\)/.test(P); ok(`parts.js: DRAW = ${m?.[1]} (undefined أو blit) وكل قصّة من padded`, !!m && ['undefined', 'blit'].includes(m[1]) && uses && !/\.drawImage\(\s*(F|bmp)\b/.test(P), m?.[1]); }
{ x = ctx(); let err = null; try { padded(x, F(), { sx: 800, sy: 300, w: 300, h: 300, vw: 1920, vh: 1080 }, 256, 256, undefined); } catch (e) { err = e.message; } ok('padded(…, undefined) زي parts.js = blit', !err && x.calls[0]?.[0] === 'hi', err || x.calls); }
// العامل (نفس طريقة tests/eyeworker.mjs)
const src = readFileSync(new URL('../js/eye-worker.js', import.meta.url), 'utf8');
function boot() { const out = [], self = { postMessage: (r, move) => out.push({ r, move }) }; const api = new Function('self', src + '\n;return { msg: m => onmessage({ data: m }), set: e => { eyes = e; pixel = true; } };')(self); return { out, ...api }; }
const wait = ms => new Promise(r => setTimeout(r, ms));
for (const kind of ['bitmap', 'lo+hi']) for (const lazy of [false, true]) {
  const w = boot(), B = kind === 'bitmap' ? img('full', 1920, 1080) : F(), n = () => B.lo ? B.lo.closed + B.hi.closed : B.closed; let atDone = null;
  w.set({ lost: () => [], run: () => lazy ? wait(25).then(() => { atDone = n(); return { box: 1 }; }) : (atDone = n(), { box: 1 }), scan: () => lazy ? wait(15).then(() => ({ boxes: [1] })) : { boxes: [1] } });
  await w.msg({ t: 'sharp', id: 1, bmp: B }); const s = w.out.find(o => o.r.t === 'sharp');
  ok(`sharp ${kind} ${lazy ? 'Promise' : 'عادي'}: اتقفل مرة، بعد run`, s && atDone === 0 && (B.lo ? B.lo.closed === 1 && B.hi.closed === 1 : B.closed === 1), { atDone, closed: n() });
  const C = kind === 'bitmap' ? img('full', 1, 1) : F(); await w.msg({ t: 'scan', id: 2, bmp: C }); ok(`scan ${kind} ${lazy ? 'Promise' : 'عادي'}: اتقفل`, C.lo ? C.lo.closed === 1 && C.hi.closed === 1 : C.closed === 1);
}
// كل drawImage في ملفات العين: المصدر لازم يبقى من القايمة دي (كانفاس داخلي أو قصّة جاهزة من الصفحة)، وإلا يعدّي من blit/padded
const OK_SRC = { 'parts-worker.js': ['doll'], 'eye-core.js': ['src', 'this.c'], 'models.js': ['bmp'], 'frame.js': ['F', 'F.via'] }; // parts-worker doll: العروسة المرسومة للاختبار، مش كادر. eye-core src: core.run (رسالة run بقصّة جاهزة من detect/cue). models bmp: scan() بقصّة ASK×ASK من الصفحة، مش grab. frame: blit نفسها
const WHY = { 'models.js:bmp': /scan\(bmp, m\)|bmp\.lo \? blit\(/ }; // room: المقفول = drawImage(bmp, 0, 0, w, h) بالحرف
const files = [['eye-core.js', '../js/eye-core.js'], ...readdirSync(new URL('../js/eye/', import.meta.url)).filter(f => f.endsWith('.js')).map(f => [f, '../js/eye/' + f])];
for (const [f, p] of files) { const lines = readFileSync(new URL(p, import.meta.url), 'utf8').split('\n'); lines.forEach((L, i) => { for (const m of L.matchAll(/\.drawImage\(\s*([\w.]+)/g)) { const a = m[1], allow = (OK_SRC[f] || []).includes(a) && (!WHY[`${f}:${a}`] || WHY[`${f}:${a}`].test(L)); if (!allow) ok(`${f}:${i + 1} drawImage(${a}) مباشر: لازم blit أو padded (CAM2.crop)`, false); } }); }
ok(`فحص drawImage على ${files.length} ملف`, true);
console.log(bad ? 'FAIL ' + bad : 'ALL OK'); process.exit(+!!bad);
