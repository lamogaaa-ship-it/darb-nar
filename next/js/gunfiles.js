// ملفات السلاح وصورة المؤثرات: مين بينزل الأول، وكام بايت وصل (البطاقة: docs/standards/first-minute.md «معيار تحميل الأصول»).
//   pull(url)          الملف في الذاكرة. نداء تاني = نفس التنزيل. بيرمي لو النت قطع (e.net) أو الملف مش موجود (e.status)
//   first(id)          لازم لأول طلقة: السلاح والإيدين، وبعدهم fx.webp. بيبدأ من أول سطر في main.js. lead() وعد بيخلص وهم على وشك (الأصوات بتبدأ بعده)، أو لما يفشلوا
//   track(urls)        { got, total, pct, done } لشاشة التحميل وزرار التبديل
//   later.start(jobs)  الباقي واحد واحد بعد أول فريم لعب. النت قطع = بيستنى يرجع ويكمّل من نفس الشغلانة. later.now اسم اللي شغّال
// الـGLTFLoader (viewmodel/rig.js) بياخد الملف من الذاكرة عن طريق setURLModifier، فمفيش تنزيل مرتين. لو الملف مش هنا بينزّله هو زي الأول.
import * as THREE from 'three';
import { GUNS, HANDS } from './viewmodel/manifest.js';
import { NADE } from './viewmodel/manifest-nade.js';
import { ATLAS } from './fx/atlas.js';
import { eyeFiles } from './ui/eyefiles.js';

const root = new URL('../', import.meta.url), abs = u => new URL(u, root).href, wait = ms => new Promise(r => setTimeout(r, ms)), STALL = 12000, RETRY = 20000, V = 'assets/weapons/v2/';
// الأحجام على السلك (tests/loadfast.mjs بيقارنها بالملفات): النسبة محتاجة المجموع قبل ما أول رد ييجي
export const SIZE = { [HANDS]: 308372, [V + 'kaser.glb']: 511124, [V + 'dabbour.glb']: 340932, [V + 'hoga.glb']: 355136, [V + 'saqr.glb']: 578940, [V + 'gabbar.glb']: 543104, [V + 'ladgha.glb']: 441032, [NADE.url]: 127736, [NADE.low]: 65816, 'assets/fx/fx.webp': 510706 };
const files = new Map(), sized = Object.fromEntries(Object.entries(SIZE).map(([k, v]) => [abs(k), v]));
const rec = url => { const h = abs(url); let f = files.get(h); if (!f) files.set(h, f = { url: h, size: sized[h] || 0, got: 0, done: false, src: null, job: null, wait: new Set() }); return f; };
THREE.DefaultLoadingManager.setURLModifier(u => files.get(u)?.src || u);

let rtt = 1000;   // أقل زمن رد (مللي)
async function once(f) {
  const ac = new AbortController(); let t = 0, stall = false; const beat = () => { clearTimeout(t); t = setTimeout(() => { stall = true; ac.abort(); }, STALL); };   // نت معلّق من غير error
  try {
    beat(); const t0 = performance.now(), r = await fetch(f.url, { signal: ac.signal }); rtt = Math.min(rtt, performance.now() - t0); if (!r.ok) throw Object.assign(new Error(`${f.url} ${r.status}`), { status: r.status }); f.size ||= +r.headers.get('content-length') || 0; const parts = []; f.got = 0;
    for (const rd = r.body.getReader(); ;) { beat(); const { done, value } = await rd.read(); if (done) break; parts.push(value); f.got += value.length; }
    f.src = URL.createObjectURL(new Blob(parts)); f.size = f.got; f.done = true; for (const go of [...f.wait]) go(); return f;
  } catch (e) { f.got = 0; if (!e.status) { e = Object.assign(new Error(f.url), { net: true, stall, cause: e }); } throw e; } finally { clearTimeout(t); }
}
export function pull(url) {
  const f = rec(url); if (f.done) return Promise.resolve(f);
  return f.job ||= (async () => { for (let i = 0; ; i++) try { return await once(f); } catch (e) { if (i > 1 || e.stall || navigator.onLine === false) throw e; await wait(400 * (i + 1)); } })().finally(() => { f.job = null; });
}
// الموديل اتفك: البايتات تخرج من الذاكرة (المرة الجاية من كاش المتصفح)
export const drop = url => { const f = files.get(abs(url)); if (f?.src) { URL.revokeObjectURL(f.src); f.src = null; } };
export const gunFiles = id => GUNS[id] ? [GUNS[id].url, HANDS] : [];
export function track(urls) {
  const L = urls.map(rec); return { get total() { return L.reduce((s, f) => s + (f.size || 4e5), 0); }, get got() { return L.reduce((s, f) => s + f.got, 0); }, get pct() { return Math.min(1, this.got / this.total); }, get done() { return L.every(f => f.done); } };
}

let led = Promise.resolve(), guns = led;
export const lead = () => led;
// الأصوات (18 ملف صغير، ووقتها كله رايح جاي) بتبدأ لما يفضل في الملفات الكبيرة قد وقتها هي: متأخر = الخط بيفضى، وبدري = audio.js بينزّل أصوات باقي الأسلحة كمان ويزاحمها.
// وقتها = 9 رايح جاي بزمن رد أسرع ملف شفناه (حجمها بيتاخد من نفس الخط، فبيأخّر الملفات الكبيرة بنفس القدر ومابيتحسبش)
export const SOUND_BYTES = 82000, TRIPS = 9;
export const first = id => {
  const own = gunFiles(id), L = navigator.connection?.saveData ? own : [...own, ATLAS.url], t = track(L); guns = Promise.allSettled(own.map(pull)); const all = guns.then(() => Promise.allSettled(L.map(pull)));
  let t0 = 0; led = new Promise(r => { const go = () => { clearInterval(i); r(); }, i = setInterval(() => { const got = t.got, now = performance.now(); if (!got) return; t0 ||= now; const v = got / (now - t0); if (now - t0 > 400 && (t.total - got) / v < TRIPS * rtt) go(); }, 50); all.then(go); }); return led;
};
// النت رجع، أو عدّى وقت (المتصفح مش دايمًا بيقول)، أو الملف f وصل من طلب تاني («جرّب تاني»)
const back = f => new Promise(r => { let t = 0; const go = () => { removeEventListener('online', go); clearTimeout(t); f?.wait.delete(go); r(); }; addEventListener('online', go); f?.wait.add(go); t = setTimeout(go, RETRY); });
// صورة المؤثرات لـfx.load: بتستنى النت لو قطع، وبترمي لو الملف مش موجود
export async function atlas() { await guns; for (; ;) try { return (await pull(ATLAS.url)).src; } catch (e) { if (e.status) throw e; const f = rec(ATLAS.url); if (!f.done) await back(f); } }

export const later = {
  on: false, now: '', done: [],
  // شغلانة فشلت وفيه نت: تروح آخر الطابور واللي بعدها يعدّي على طول. الانتظار (back) مرة واحدة قبل كل لفة إعادة. من غير نت: نفس الشغلانة تستنى يرجع
  async start(jobs) {   // jobs: [[اسم، () => وعد]]
    if (this.on) return; this.on = true; const q = jobs.map(([name, fn]) => ({ name, fn, n: 0 })); let round = 0;
    while (q.length) {
      if (q[0].n > round) { round = q[0].n; this.now = ''; await back(); } await eyeFiles.idle; const j = q.shift(); this.now = j.name;   // ملفات العين ليها الأولوية
      try { await j.fn(); this.done.push(j.name); } catch (e) {
        if (navigator.onLine === false) { q.unshift(j); this.now = ''; await back(); } else if (e?.status || ++j.n > 7) console.warn('later', j.name, e); else q.push(j);
      }
    }
    this.now = '';
  },
};
