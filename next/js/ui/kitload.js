// اللي أول طلقة محتاجاه، والتبديل لسلاح لسه مانزلش.
//   const k = firstKit(id, { fx, sfx }); await loading.files(k.ready, k)    السلاح والإيدين ونار الماسورة (fx.webp) وصوت السلاح وتعميره. k فيه got وtotal وpct وdone بالبايت. بيرمي لو النت قطع
//   soundsDone(sfx, load)                       وعد: كل الأصوات خلصت. بيرمي لو ناقصة (الطابور بيعيدها لما النت يرجع)
//   swapTo(w, { gun, go, can, held, toast })    جاهز = go() في لحظتها. مش جاهز: اللي في الإيد يفضل، والنسبة على زرار التبديل (أو سطر لو الزرار مش باين)، وgo() أول ما يجهز. النت قطع: السبب مكتوب
import { preload, hasGun } from '../gun.js';
import { pull, track, lead, gunFiles, SOUND_BYTES } from '../gunfiles.js';

const FX = 'assets/fx/fx.webp', wait = ms => new Promise(r => setTimeout(r, ms)), HANG = 12000;
// عدد ملفات الصوت اللي بتنزل قبل غيرها في audio.js run(): الإصابات وبعدها السلاح المختار (tests/loadfast.mjs بيقارنها بـmanifest.json)
// الترتيب هنا ترتيب manifest.json: audio.js بينزّل سلاح ورا سلاح (اللي اتطلبوا، وبعدهم الباقي بالترتيب ده)
export const SOUNDS = { hits: 9, dabbour: 8, gabbar: 8, hoga: 7, kaser: 9, ladgha: 8, saqr: 8 };
let line = null;   // الأسلحة اللي الأصوات بدأت بيهم (أول نداء هو اللي بيحكم)
export const soundsFor = ids => { line ??= ids; return ids; };
// كام ملف لازم يوصل لحد ما أصوات id تبقى كاملة: 18 لو هو اللي الأصوات بدأت بيه، وأكتر لو السلاح اتغيّر بعدها (دوره في الطابور)
export const need = id => { let n = SOUNDS.hits; for (const k of new Set([...(line || [id]), ...Object.keys(SOUNDS).slice(1)])) { n += SOUNDS[k] || 0; if (k === id) break; } return n; };
const busy = s => s.load === 'loading' || s.load === 'idle';
async function soundReady(id, sfx) {
  await lead(); let last = -1, t = performance.now();
  for (; ;) { const s = sfx.stats(); if (s.state === 'none' || !busy(s) || s.buffers >= need(id)) return; if (s.buffers !== last) { last = s.buffers; t = performance.now(); } if (performance.now() - t > HANG) return; await wait(50); }   // واقف 12 ثانية: الصوت المتولّد، واللعب مايقفش عليه
}
// فريمين تحت شاشة التحميل: رفع الأطلس والسلاح على الكارت بيخلص هنا، مش في أول فريم لعب. (التبويب مستخبي = مفيش فريمات، فـ300 مللي بالكتير)
// أول مرة لكل سلاح بس: بعدها كله مرفوع، والانتظار كان بيبلع Escape بعد «جرّب تاني» في رفض الكاميرا (tests/first.mjs PART=cam)
const up = new Set(), settle = id => up.has(id) ? 0 : Promise.race([wait(300), new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))]).then(() => { up.add(id); });
export function firstKit(id, { fx, sfx }) {
  const f = track([...gunFiles(id), FX]), part = () => { const s = sfx.stats(); return s.state === 'none' || s.load === 'ready' ? 1 : Math.min(1, s.buffers / need(id)); }, bytes = () => SOUND_BYTES * need(id) / 18;
  const look = pull(FX).catch(e => { if (!e.status) throw e; });   // الملف مش موجود: المؤثرات بتكمّل من غيره زي الأول. النت قطع: «جرّب تاني»
  return { get total() { return f.total + bytes(); }, get got() { return f.got + part() * bytes(); }, get pct() { return this.got / this.total; }, get done() { return f.done && part() === 1; }, ready: Promise.all([preload([id]), look.then(() => fx.load()), soundReady(id, sfx)]).then(() => settle(id)) };
}
export async function soundsDone(sfx, load) {
  if (sfx.stats().state === 'none') return; let end = false, last = -1, t = performance.now(); Promise.resolve(load()).catch(() => { }).finally(() => { end = true; });
  for (; ;) { const s = sfx.stats(), now = performance.now(); if (end && !busy(s)) break; if (s.buffers !== last) { last = s.buffers; t = now; } if (now - t > HANG) throw new Error('sounds stall'); await wait(200); }   // ملف معلّق من غير رد مايوقّفش الطابور
  if (sfx.stats().load !== 'ready') throw new Error('sounds');
}

let want = null;
export function swapTo(w, { gun, go, can, held, toast }) {
  if (hasGun(w.id)) return go(); if (want) return; const b = document.getElementById('swp'), src = track(gunFiles(w.id)), t0 = performance.now(); let got = -1, at = t0, end = false;
  const stop = () => { end = true; want = null; gun.rush = false; clearInterval(timer); delete b.dataset.get; }, lost = () => { stop(); if (can()) toast(`النت مقطوع: ${w.name} لسه مانزلش. كمّل بـ${held()}`, 3500); };
  const paint = () => {
    if (end) return; if (!can()) return stop(); const now = performance.now(); if (src.got !== got) { got = src.got; at = now; } if (!src.done && (navigator.onLine === false || now - at > HANG)) return lost();
    const p = Math.floor(src.pct * 100); b.dataset.get = p + '%'; if (!b.offsetParent) toast(src.done ? `${w.name} بيجهز` : `${w.name} بينزل: ${p}%`, 900);
  };
  want = w.id; const timer = setInterval(paint, 200); gun.rush = true; paint(); if (end) return;
  gun.ready(w).then(ok => { if (end) return; if (!ok) return lost(); stop(); if (can()) go(); });
}
