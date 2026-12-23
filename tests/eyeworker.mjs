// js/eye-worker.js من غير متصفح: رد sharp وscan بييجي بعد ما eyes.run/scan تخلص حتى لو رجّعوا Promise (كاشفات الجزء، المسار أ)، والـbmp بيتقفل بعدها، والقيمة العادية زي ما هي.
//   node tests/eyeworker.mjs
import { readFileSync } from 'fs';
let bad = 0; const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
const src = readFileSync(new URL('../js/eye-worker.js', import.meta.url), 'utf8');
// السكربت classic: بيعرّف onmessage على self. بنحقن eyes وpixel من غير تحميل موديلات
function boot() { const out = [], self = { postMessage: (r, move) => out.push({ r, move }) }; const api = new Function('self', src + '\n;return { msg: m => onmessage({ data: m }), set: e => { eyes = e; pixel = true; } };')(self); return { out, ...api }; }
const wait = ms => new Promise(r => setTimeout(r, ms)), bmp = () => ({ closed: 0, close() { this.closed++; } });
const mask = () => new Uint8Array(4);
for (const lazy of [false, true]) {
  const w = boot(), b = bmp(); let done = false, closedAtDone = null;
  w.set({ lost: () => [], run: () => { const r = { sel: mask(), mul: mask(), box: { x0: 1 } }; if (!lazy) { done = true; return r; } return wait(30).then(() => { done = true; closedAtDone = b.closed; return r; }); }, scan: () => lazy ? wait(20).then(() => ({ boxes: [1] })) : { boxes: [1] } });
  await w.msg({ t: 'sharp', id: 7, bmp: b }); const s = w.out.find(o => o.r.t === 'sharp');
  ok(`sharp ${lazy ? 'Promise' : 'قيمة عادية'}: الرد طالع بعد ما run خلصت ومعاه الماسكات`, done && s && s.r.id === 7 && s.r.sel?.length === 4 && s.r.box?.x0 === 1 && s.move.length === 2, s && Object.keys(s.r));
  ok(`sharp ${lazy ? 'Promise' : 'قيمة عادية'}: الـbmp اتقفل مرة واحدة، بعد run`, b.closed === 1 && (!lazy || closedAtDone === 0));
  const b2 = bmp(); await w.msg({ t: 'scan', id: 8, bmp: b2 }); const c = w.out.find(o => o.r.t === 'scan');
  ok(`scan ${lazy ? 'Promise' : 'قيمة عادية'}: الصناديق في الرد والـbmp اتقفل`, c?.r.r?.boxes?.[0] === 1 && b2.closed === 1, c?.r);
}
console.log(bad ? 'FAIL ' + bad : 'كله تمام'); process.exit(+!!bad);
