// ملفات عين اللعبة (حوالي 8.8 ميجا وهي نازلة): بتتنزّل في كاش المتصفح بنسبة حقيقية، قبل ما eye.load يطلبها.
//   eyeFiles.warm()            في الخلفية بعد ما الرئيسية تظهر. مابيشتغلش مع «توفير البيانات» ولا جوه التطبيق (الملفات هناك أصلًا)
//   eyeFiles.hold(true|false)  يوقف التنزيل ويكمّله من نفس مكانه، عشان مايزاحمش حاجة اللاعب مستنيها
//   await eyeFiles.need()      يكمّل اللي ناقص دلوقتي. بيرمي error لو النت قطع، والمرة الجاية بيكمّل الملفات اللي ماخلصتش بس
//   eyeFiles.pct, got, total   0..1، وبايت
// ليه مش بنسيب eye.load ينزّل لوحده: مالوش نسبة، وبيقفل بعد 45 ثانية ويبدأ من الأول بطريقة أبطأ لو النت بطيء.
import { platform } from '../platform.js';

const root = new URL('../../', import.meta.url), MP = 'vendor/mediapipe/', STALL = 10000, RETRY = 20000;
// نفس فحص MediaPipe: الأجهزة القديمة من غير SIMD بتاخد ملف تاني
const simd = (() => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch { return false; } })();
// [الملف، حجمه الحقيقي، حجمه وهو نازل مضغوط]. الأحجام بتتراجع قصاد الملفات نفسها في tests/ui.mjs
export const FILES = [
  ...(simd ? [[MP + 'vision_wasm_internal.js', 204284, 49807], [MP + 'vision_wasm_internal.wasm', 9574032, 2913128]] : [[MP + 'vision_wasm_nosimd_internal.js', 204137, 49769], [MP + 'vision_wasm_nosimd_internal.wasm', 9448638, 2907801]]),
  [MP + 'vision_bundle.mjs', 137689, 39757], ['assets/models/pose_landmarker_lite.task', 5777746, 5777746],
];
const files = FILES.map(([url, raw, net]) => ({ url, raw, net, got: 0, done: false })), total = files.reduce((s, f) => s + f.net, 0), wait = ms => new Promise(r => setTimeout(r, ms));
let running = null, gate = null, wanted = false, tries = 0;

// الكلام بيتقري ويترمي: المهم إنه يعدّي كله عشان يدخل الكاش
async function pull(f, signal, tick, priority) {
  f.got = 0; const r = await fetch(new URL(f.url, root), { signal, priority }); if (!r.ok) throw new Error(`${f.url} ${r.status}`); tick();
  for (const rd = r.body.getReader(); ;) { if (gate) await gate.p; const { done, value } = await rd.read(); if (done) break; f.got += value.length; tick(); }
  f.done = true;
}
function run(priority) {
  return running ||= (async () => {
    const ac = new AbortController(); let beat = performance.now(), stall = false; const tick = () => { beat = performance.now(); };
    const dog = setInterval(() => { if (gate) tick(); else if (performance.now() - beat > STALL) { stall = true; ac.abort(); } }, 500);   // نت معلّق من غير error
    // مع بعض عشان النت مايفضاش، والموديل (الكبير) أولويته أقل: لو النت قطع، اللي خلص بيفضل في الكاش ومابيتنزّلش تاني
    try {
      const rs = await Promise.allSettled(files.filter(f => !f.done).map(f => pull(f, ac.signal, tick, f.url.endsWith('.task') ? 'low' : priority).catch(e => { ac.abort(); throw e; }))), bad = rs.find(r => r.status === 'rejected');
      if (bad) { for (const f of files) if (!f.done) f.got = 0; throw stall ? Object.assign(new Error('stall'), { stall }) : bad.reason; }
    } finally { clearInterval(dog); running = null; }
  })();
}

export const eyeFiles = {
  total, get got() { return files.reduce((s, f) => s + (f.done ? f.net : f.net * Math.min(.995, f.got / f.raw)), 0); },
  get pct() { return this.got / total; }, get done() { return platform.app || files.every(f => f.done); },
  warm() {
    if (wanted || platform.app || navigator.connection?.saveData) return; wanted = true; addEventListener('online', () => { tries = 0; again(); }); again();
  },
  hold(on) { if (on && !gate) { let ok; const p = new Promise(r => ok = r); gate = { p, ok }; } else if (!on && gate) { gate.ok(); gate = null; } },
  async need() {
    this.hold(false);
    for (let i = 0; !this.done; i++) try { await run('high'); } catch (e) { if (i || e.stall || !navigator.onLine) throw e; await wait(700); }   // اتعلّق = استنى كفاية خلاص، قول للاعب
  },
  // النت شغّال أصلًا؟ عشان نفرّق بين «النت قطع» و«المتصفح مش بيعرف»
  async reachable() { if (platform.app) return true; try { return (await fetch(new URL('js/ui/version.js', root), { cache: 'no-store', signal: AbortSignal.timeout?.(6000) })).ok; } catch { return false; } },
};
function again() { if (!eyeFiles.done && !running) run('low').catch(() => { if (++tries < 4) setTimeout(again, RETRY); }); }
