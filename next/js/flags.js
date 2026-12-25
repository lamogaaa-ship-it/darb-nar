// flags.json على الرابط (SHIP 3.11، APP 5.2): بيانات بس، مش كود. بيتجاب مرة واحدة عند الفتح بمهلة قصيرة ومن غير ما يعطّل الفتح.
// الشكل (كله اختياري، وأي حقل ناقص أو بنوع غلط بيتهمل لوحده والباقي بيشتغل):
//   { "v": 1, "min": "0.9.3", "off": ["eye.fast"], "note": "جملة قصيرة", "servers": [{ "host": "...", "port": 443, "path": "/", "secure": true }] }
//   v      لازم يكون 1، غير كده الملف كله بيتهمل (شكل جديد لنسخة أحدث)
//   min    أقل نسخة مسموحة. اللعبة أقدم منها: شاشة «حدّث اللعبة»، بس لو النسخة المنشورة فعلًا (version.js على نفس الرابط) >= min. min أعلى من المنشور (أو مانقدرش نتأكد) = بيتهمل، فملف غلط مايقفلش اللعبة على الكل.
//          على الويب: محاولة تحميل واحدة بس (sessionStorage) وبعدها اللعب يكمّل. ?flags=0 يتجاهل الملف والنسخة المحفوظة
//   off    أسماء ميزات تتقفل (من NAMES بالاسم بس). مفيش «افتح»: الملف يقدر يقفل بس. اسم مش في القايمة بيتهمل
//   ice    رابط https بيرجّع أرقام TURN مؤقتة (js/rules/servers.js ICE)، ونطاقه لازم يكون في ALLOWED_HOSTS. غير كده بيتهمل
//   servers قايمة سيرفرات التوصيل لـjs/rules/servers.js (هو اللي بينضّفها). لحد 8 هنا. secure دايمًا true (secure:false = السيرفر بيتشال)، والنطاق لازم يكون في ALLOWED_HOSTS (فاضية = الملف مايقدرش يضيف سيرفر لحد قرار إسلام على السيرفر الخاص)
// فشل الجلب أو مهلة أو ملف باظ = القيم المدمجة (مفيش حاجة اتقفلت)، إلا لو فيه نسخة صحيحة محفوظة من آخر مرة (لحد 7 أيام): بتتطبّق بدل ما ميزة باظت ترجع بس عشان النت وقع.
// مفيش eval ولا import من الملف ولا مسار كود: القيم بتتقارن بقايمة ثابتة وبتتحط false.
import { VERSION } from './ui/version.js';

// نطاقات السيرفرات المسموح بيها (اسم بالظبط أو نطاق فرعي منه). فاضية دلوقتي: لحد ما إسلام يقرر السيرفر الخاص.
export const ALLOWED_HOSTS = [];
export const hostAllowed = (h, list = ALLOWED_HOSTS) => typeof h === 'string' && list.some(a => h.toLowerCase() === a || h.toLowerCase().endsWith('.' + a));
// عنوان flags.json: على الويب من نفس الأصل وجذر الموقع (حتى لو اللعبة متخدّمة من /v/<رقم>/: المفاتيح بتتقري من الجذر عشان قفل ميزة باظت يشتغل على النسخة القديمة كمان).
// العنوان المطلق (PUBLISHED) لتطبيق Capacitor الحقيقي بس (capacitor://localhost وhttps://localhost): ملفات التطبيق جواه مش على الموقع. أي صفحة تانية (تجربة محلية، اختبار بـCapacitor مزيّف، نطاق منقول) بتقرا ملفها هي.
export const siteRoot = (base = import.meta.url) => new URL('../', base).href.replace(/v\/\d+(?:\.\d+){0,2}\/$/, '');
export const realApp = (origin = '') => /^(capacitor|ionic):\/\//.test(origin) || /^https?:\/\/localhost(:\d+)?$/.test(origin);
export const flagsUrl = ({ native = false, origin = '', base } = {}) => native && realApp(origin) ? PUBLISHED : new URL('flags.json', siteRoot(base)).href;
export const PUBLISHED = 'https://lamogaaa-ship-it.github.io/darb-nar/flags.json', KEY = 'dn-flags', TIMEOUT = 2500, KEEP_DAYS = 7, MAX_NOTE = 140;
// الأسماء المسموحة (بالاسم بس). كل اسم بيتربط بكائن ومفتاح في js/flagbind.js (هو اللي بيستورد المفاتيح الحقيقية، وده الملف الوحيد اللي بيعرفها).
// الملف ده مايستوردش حاجة غير رقم النسخة: عشان يشتغل في node من غير three. كلها بتتحط false.
export const NAMES = ['eye.cue', 'eye.beam', 'eye.sense', 'eye.place', 'eye.pixel', 'eye.fast', 'eye.who', 'eye.aim', 'eye.part', 'cam.hd', 'cam.fast', 'cam.tune', 'cam.lock', 'cam.tip', 'cam.panel', 'look.held', 'look.armor', 'look.shield', 'body', 'cine.rec', 'cine.back', 'cine.mp4', 'servers', 'tell', 'ice', 'keep', 'sleep'];
export const OFF = Object.create(null);   // الاسم ← [الكائن، المفتاح]
export const bind = (name, obj, key) => { if (!NAMES.includes(name)) throw new Error('اسم مش مسموح: ' + name); OFF[name] = [obj, key]; };
const VER = /^\d{1,4}(\.\d{1,4}){0,2}$/;
// 1.2.3 ← [1,2,3]. من غير الأرقام الناقصة = 0
export const parts = v => { const a = String(v).split('.').map(Number); return [a[0] || 0, a[1] || 0, a[2] || 0]; };
export const older = (a, b) => { const x = parts(a), y = parts(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i]; return false; };

// أي حاجة (نص، JSON، كائن، null) ← { min, off, note, servers } بقيم آمنة. مابترميش أبدًا
export function clean(raw, allow = ALLOWED_HOSTS) {
  const out = { min: '0', off: [], note: '', servers: [] };
  try {
    const f = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!f || typeof f !== 'object' || Array.isArray(f) || f.v !== 1) return out;
    if (typeof f.min === 'string' && VER.test(f.min)) out.min = f.min;
    if (Array.isArray(f.off)) out.off = [...new Set(f.off.slice(0, 64).filter(n => typeof n === 'string' && NAMES.includes(n)))];
    if (typeof f.note === 'string') out.note = f.note.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').trim().slice(0, MAX_NOTE);
    if (Array.isArray(f.servers)) out.servers = f.servers.slice(0, 8).filter(s => s && typeof s === 'object' && !Array.isArray(s) && s.secure !== false && hostAllowed(s.host, allow)).map(s => ({ ...s, secure: true }));
    if (typeof f.ice === 'string' && f.ice.length <= 300) { const u = new URL(f.ice); if (u.protocol === 'https:' && !u.username && !u.password && hostAllowed(u.hostname, allow)) out.ice = u.href; }
  } catch { }
  return out;
}

// بيطبّق: يقفل المفاتيح. بيرجّع الأسماء اللي اتقفلت فعلًا
export function apply(c) { const done = []; for (const n of c.off) { const [o, k] = OFF[n] || []; if (o && k in o && o[k] !== false) { o[k] = false; done.push(n); } } return done; }

const mem = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
const cached = (now = Date.now()) => { try { const c = JSON.parse(mem(KEY)); return c && now - c.at < KEEP_DAYS * 864e5 ? c.f : null; } catch { return null; } };

export const state = { loaded: false, from: 'builtin', ...clean(null), closed: [], need: false, latest: null };
let go = null;
const esc = () => typeof location !== 'undefined' && /[?&]flags=0\b/.test(location.search);   // مفتاح هروب: يتجاهل الملف والنسخة المحفوظة
const sess = (k, v) => { try { return v === undefined ? sessionStorage.getItem(k) : sessionStorage.setItem(k, v); } catch { return null; } };
// النسخة المنشورة فعلًا على نفس الرابط اللي اتجاب منه الملف: بنقرا js/ui/version.js. null = مانقدرش نتأكد
export async function published({ fetchFn, url, timeout = TIMEOUT }) {
  try { const v = new URL('js/ui/version.js', new URL(url, globalThis.location?.href || 'http://x/')).href; const r = await Promise.race([new Promise((_, no) => setTimeout(no, timeout)), fetchFn(v, { cache: 'no-store', credentials: 'omit' }).then(r => r.ok ? r.text() : Promise.reject())]); const m = /VERSION\s*=\s*'(\d{1,4}(?:\.\d{1,4}){0,2})'/.exec(r); return m ? m[1] : null; } catch { return null; }
}
// بيجيب الملف ويطبّقه. بيرجّع state (مش بيرمي). fetchFn وwhen للاختبار
export function load({ fetchFn = globalThis.fetch?.bind(globalThis), url = flagsUrl({ native: !!globalThis.Capacitor?.isNativePlatform?.(), origin: globalThis.location?.origin }), timeout = TIMEOUT, now = Date.now, version = VERSION, app = !!globalThis.Capacitor?.isNativePlatform?.() } = {}) {
  return go ||= (async () => {
    if (esc()) { Object.assign(state, clean(null), { loaded: true, from: 'builtin', closed: [], need: false }); return state; }
    let f = null, from = 'builtin';
    try {
      if (!fetchFn) throw 0;
      const lim = new Promise((_, no) => setTimeout(no, timeout)); // مهلة على الكل: الرد والجسم (AbortSignal لوحده مايكفيش لو الجسم اتعلّق)
      const t = await Promise.race([lim, (async () => { const r = await fetchFn(url, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout?.(timeout) }); if (!r.ok) throw 0; return r.text(); })()]); if (t.length > 20000) throw 0;
      const j = JSON.parse(t); if (j?.v !== 1) throw 0;
      f = j; from = 'net'; mem(KEY, JSON.stringify({ at: now(), f: j }));
    } catch { f = cached(now()); if (f) from = 'saved'; }
    const c = clean(f); let need = older(version, c.min), latest = null;
    // سقف: min مايقفلش اللعبة إلا لو نسخة بـ>= min موجودة فعلًا على الرابط. مانقدرش نتأكد (نت واقع) أو min أعلى من المنشور: بيتهمل
    if (need) { latest = fetchFn ? await published({ fetchFn, url, timeout }) : null; need = !!latest && !older(latest, c.min) && older(version, latest); }
    // على الويب: محاولة تحميل واحدة. لو رجع بعد التحميل ولسه أقدم: يكمّل لعب من غير حلقة
    if (need && !app) { const n = +sess('dn-upd') || 0; if (n >= 1) need = false; else sess('dn-upd', '1'); } else if (!need) sess('dn-upd', '');
    Object.assign(state, c, { loaded: true, from, closed: apply(c), need, latest });
    return state;
  })();
}
export const reset = () => { go = null; };

// «حدّث اللعبة»: كارت فوق كل حاجة. على الرابط: زرار يعيد التحميل. في التطبيق: نص بس (النسخة بتتنزّل من المتجر أو من إسلام)
export function needUpdate({ app = !!globalThis.Capacitor?.isNativePlatform?.() } = {}) {
  if (!state.need || typeof document === 'undefined') return false;
  const d = document.getElementById('dn-update') || Object.assign(document.createElement('div'), { id: 'dn-update' }), t = document.createElement('b'), n = document.createElement('p');
  d.setAttribute('role', 'alert'); d.style.cssText = 'position:fixed;inset:0;z-index:2147483001;display:grid;place-content:center;justify-items:center;gap:12px;padding:20px;text-align:center;direction:rtl;color:#fff;background:#0a0e11;font:600 17px/1.5 Readex,system-ui,sans-serif';
  t.textContent = 'حدّث اللعبة'; t.style.cssText = 'font:400 38px/1.1 Lalezar,Readex,system-ui,sans-serif'; n.style.cssText = 'margin:0;max-width:420px';
  n.textContent = state.note || (app ? 'النسخة اللي معاك قديمة ومش هتتوصّل بالباقي. نزّل النسخة الجديدة وافتح تاني.' : 'النسخة اللي فاتحها قديمة. حمّل الصفحة من جديد.');
  d.replaceChildren(t, n);
  if (!app) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'حمّل من جديد'; b.style.cssText = 'min-width:160px;min-height:54px;border:0;border-radius:14px;font:700 22px Lalezar,Readex,system-ui,sans-serif;color:#17120e;background:#ff5a1f'; b.onclick = () => location.reload(); d.append(b); }
  if (!d.isConnected) document.body.append(d); return true;
}

// عند الفتح: من غير ما حد يستنى. كل المكان بيتغطّى بـcatch، فمفيش حاجة بتعطّل الفتح
if (typeof window !== 'undefined' && !window.__dnNoFlags && !esc()) {
  load().then(() => { needUpdate(); window.dispatchEvent(new CustomEvent('dn-flags', { detail: state })); }).catch(() => { });
  window.dnFlags = { state, load, clean, OFF };
}
