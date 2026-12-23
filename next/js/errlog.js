// سجل أخطاء وقت التشغيل (SHIP 3.11، APP 5). مفيش حاجة بتتبعت لوحدها: السجل على الموبايل بس، واللاعب هو اللي «ينسخ التقرير» (الإعدادات ← copyReport).
//   - بيمسك error وunhandledrejection وفقد WebGL context، وآخر 50 حدث: وقت، شاشة، نسخة، نوع، رسالة مقصوصة. مفيش صورة ولا اسم لاعب ولا كود غرفة ولا رابط بعلامات.
//   - التخزين: localStorage بحد حجم 12KB. مقفول أو ممتلي: السجل بيفضل في الذاكرة ومابيرميش حاجة.
//   - لو حصل خطأ والصفحة جاهزة وفي غير الرئيسية: كارت بالعربي «حصلت مشكلة» وزرار «ارجع للرئيسية» (وزرار «كمّل» لو اللعبة لسه ماشية) بدل شاشة واقفة.
//   - وسط ماتش شغّال (شاشة hud): الخطأ العادي بيتسجّل + شريحة صغيرة مابتاخدش لمس («حصلت مشكلة صغيرة، كمّل»). الكارت الكامل بس لو: فقد WebGL مارجعش، أو الحلقة وقفت فعلًا (مفيش فريم، فحصين ورا بعض بينهم ثانية)،
//     أو نفس الخطأ 3 مرات في 10 ثواني **والفريمات واقفة**. خطأ بيتكرر وفريمات اللعبة شغّالة (reportError من حارس الحلقة مثلًا) = شريحة بس، عمره ما بيغطّي لعبة بترسم.
//   - كارت «اللعبة وقفت» مش fatal وفيه «كمّل»، وبيتشال لوحده أول ما الفريمات ترجع. مهمة طويلة (GC، فك موديل، موبايل بطيء) مابتعمل كارت: لازم فحصين.
//   - الأخطاء قبل ما الصفحة تجهز عند boot في index.html (preload.mjs): بتتحط في window.dnQ وبنسحبها هنا.
import { VERSION } from './ui/version.js';

export const KEY = 'dn-errlog', MAX = 50, MSG = 160, BYTES = 12000;
// أخطاء مش معناها إن اللعبة باظت: متصفح بيزعق من غير أثر، أو إذن/كاميرا/صوت اتمنع، أو نت قطع. بتتسجّل بس ومابتوقّفش اللاعب
export const BENIGN = /ResizeObserver loop|^Script error\.?$|AbortError|NotAllowedError|NotFoundError|NotReadableError|OverconstrainedError|SecurityError|play\(\) request|Failed to fetch|NetworkError|Load failed|The operation was aborted|cancel/i;

// بيشيل أي حاجة ممكن تعرّف حد: الروابط (بدون علامات)، أرقام الغرف (5 أرقام)، الإيميلات، والمسافات الطويلة. ومقصوصة على MSG.
export const clean = s => String(s ?? '').replace(/\bhttps?:\/\/[^\s)'"]+/gi, u => { try { const x = new URL(u); return x.pathname.split('/').pop() || x.hostname; } catch { return 'url'; } })
  .replace(/[^\s@()'"<>]+@[^\s@()'"<>]+\.[^\s@()'"<>]+/g, '<مشيل>').replace(/\b\d{5}\b/g, '#####').replace(/\s+/g, ' ').trim().slice(0, MSG);

export function makeLog({ store, now = Date.now, screen = () => '', version = VERSION } = {}) {
  let mem = [];
  const load = () => { try { const a = JSON.parse(store?.get(KEY) || '[]'); return Array.isArray(a) ? a.filter(e => e && typeof e.m === 'string').slice(-MAX) : []; } catch { return []; } };
  mem = load();
  const save = () => { try { let a = mem, s = JSON.stringify(a); while (s.length > BYTES && a.length > 1) { a = a.slice(Math.ceil(a.length / 4)); s = JSON.stringify(a); } store?.set(KEY, s); } catch { } };
  return {
    // kind: error | reject | webgl | info. extra: نص قصير (اسم ملف وسطر) من غير مسار كامل
    record(kind, msg, extra) {
      const e = { t: now(), s: String(screen() || '').slice(0, 12), v: version, k: String(kind).slice(0, 8), m: clean(msg) }; if (extra) e.x = clean(extra).slice(0, 60);
      const last = mem.at(-1); if (last && last.k === e.k && last.m === e.m && e.t - last.t < 1000) { last.n = (last.n || 1) + 1; save(); return last; } // نفس الخطأ في كل فريم: عدّاد، مش 50 سطر
      mem.push(e); if (mem.length > MAX) mem = mem.slice(-MAX); save(); return e;
    },
    events: () => mem.slice(),
    clear() { mem = []; save(); },
    // تقرير نص بسيط: اللاعب يبعته بنفسه لو حب
    report(env = {}) {
      const d = t => new Date(t).toISOString().replace('T', ' ').slice(0, 19), head = [`ضرب نار ${version}`, ...Object.entries(env).map(([k, v]) => `${k}: ${clean(v)}`), `عدد الأحداث: ${mem.length}`];
      return head.concat(mem.map(e => `${d(e.t)} [${e.s || '-'}] ${e.k}${e.n > 1 ? ' ×' + e.n : ''}: ${e.m}${e.x ? ' (' + e.x + ')' : ''}`)).join('\n');
    },
  };
}

// ---------- جوه الصفحة ----------
const win = typeof window !== 'undefined' && typeof document !== 'undefined' ? window : null;
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { } } };
export const log = makeLog({ store, screen: () => win?.document.body?.dataset.screen });
const ua = () => { const n = win?.navigator?.userAgent || '', m = /(?:Chrome|Version|CriOS)\/([\d.]+)/.exec(n); return (/Android/.test(n) ? 'Android' : /iPhone|iPad/.test(n) ? 'iOS' : 'web') + (m ? ' ' + m[1] : ''); };
const env = () => ({ 'المنصة': (win?.Capacitor?.isNativePlatform?.() ? 'تطبيق ' : 'رابط ') + ua(), 'الشاشة': win?.document.body?.dataset.screen || '-', 'الوقت': new Date().toISOString().slice(0, 16) });
export const report = () => log.report(env());
// بينسخ للحافظة. false لو المتصفح منع. مفيش أي إرسال
export async function copyReport() {
  const text = report();
  try { await navigator.clipboard.writeText(text); return true; } catch { }
  try { const t = Object.assign(document.createElement('textarea'), { value: text }); t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return !!ok; } catch { return false; }
}

// الكارت: عنصر واحد بيتبني مرة، وtextContent بس (مفيش innerHTML). ستايله جواه، عشان مايعتمدش على أي css.
let card = null;
const css = 'position:fixed;inset:0;z-index:2147483000;display:grid;place-content:center;justify-items:center;gap:12px;padding:20px;text-align:center;direction:rtl;color:#fff;background:#0a0e11e6;font:600 17px/1.5 Readex,system-ui,sans-serif';
const btn = (txt, big, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.style.cssText = `min-width:140px;min-height:54px;padding:0 24px;border:0;border-radius:14px;font:${big ? '700 22px' : '600 16px'} Lalezar,Readex,system-ui,sans-serif;color:${big ? '#17120e' : '#fff'};background:${big ? '#ff5a1f' : '#ffffff26'}`; b.onclick = fn; return b; };
// الرجوع للرئيسية: صفحة جديدة من غير رابط دعوة. بتصلّح أي حالة باظت جوه اللعبة، وفي التطبيق كمان
export const goHome = () => { try { location.replace(location.pathname); } catch { location.reload(); } };
export function say(title, note, { fatal = false } = {}) {
  if (!win) return null; if (!card) { card = document.createElement('div'); card.id = 'dn-crash'; card.setAttribute('role', 'alert'); card.style.cssText = css; }
  const t = document.createElement('b'), n = document.createElement('p'), row = document.createElement('div'); t.textContent = title; t.style.cssText = 'font:400 34px/1.1 Lalezar,Readex,system-ui,sans-serif'; n.textContent = note; n.style.cssText = 'margin:0;max-width:420px'; row.style.cssText = 'display:flex;gap:10px;justify-content:center;flex-wrap:wrap';
  row.append(btn('ارجع للرئيسية', true, goHome)); if (!fatal) row.append(btn('كمّل', false, () => card.remove()));
  card.dataset.f = fatal ? '1' : ''; card.replaceChildren(t, n, row); if (!card.isConnected) (document.body || document.documentElement).append(card); return card;
}
export const shown = () => !!card?.isConnected;

let lastShow = 0;
const alertOnce = (title, note, o) => { const t = Date.now(); if (shown() || t - lastShow < 10000) return; lastShow = t; say(title, note, o); };
const live = () => win.document.documentElement.classList.contains('ready') && win.document.body?.dataset.screen !== 'home'; // قبل الجاهزية: boot هو اللي بيتصرف. على الرئيسية: مفيش «ارجع» تفيد
export const inMatch = () => !!win && win.document.documentElement.classList.contains('ready') && win.document.body?.dataset.screen === 'hud';
// شريحة صغيرة وسط الماتش: مابتاخدش لمس (pointer-events:none)، بتختفي لوحدها، وماتغطّيش الشاشة
let chipT = 0;
export function chip(text = 'حصلت مشكلة صغيرة، كمّل') {
  if (!win) return null; let c = document.getElementById('dn-chip');
  if (!c) { c = document.createElement('div'); c.id = 'dn-chip'; c.setAttribute('role', 'status'); c.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:2147482999;pointer-events:none;padding:6px 14px;border-radius:999px;direction:rtl;color:#fff;background:#0a0e11cc;font:600 14px/1.4 Readex,system-ui,sans-serif'; (document.body || document.documentElement).append(c); }
  c.textContent = text; clearTimeout(chipT); chipT = setTimeout(() => c.remove(), 4000); return c;
}
// نفس الخطأ 3 مرات في 10 ثواني
const seen = new Map(); export const repeated = (msg, t = Date.now()) => { const a = (seen.get(msg) || []).filter(x => t - x < 10000); a.push(t); seen.set(msg, a); if (seen.size > 40) seen.delete(seen.keys().next().value); return a.length >= 3; };
// آخر فريم رسمته الصفحة (rAF بتاع errlog). بيتصفّر لما الصفحة ترجع (pageshow وfocus وvisibilitychange وappStateChange وresume): ماينفعش نحسب وقت الغياب «وقوف»
let beat = typeof performance !== 'undefined' ? performance.now() : 0; export const fresh = (ms = 1000, t = typeof performance !== 'undefined' ? performance.now() : 0) => t - beat < ms;
export const touch = () => { beat = performance.now(); };
// بيتصرف مع خطأ مش معروف: وسط الماتش شريحة، وإلا الكارت. تكرار + فريمات واقفة بس = الكارت الكامل
const trouble = (msg, note) => { if (!live()) return; if (inMatch() && !(repeated(clean(msg)) && !fresh())) { chip(); return; } alertOnce('حصلت مشكلة', note); };
const quiet = f => { try { return f(); } catch { } };
const where = e => e.filename ? clean(e.filename.split('/').pop()) + ':' + e.lineno : '';
const isOwn = e => !e.filename || e.filename.startsWith(win.location.origin) || /^(capacitor|file|app):/.test(e.filename);

if (win) {
  for (const q of win.dnQ || []) log.record(q[0], q[1], q[2]); win.dnQ = { push: q => log.record(q[0], q[1], q[2]) }; // اللي بعد كده من boot بيجي مباشرة
  win.addEventListener('error', e => {
    if (!e.message || !isOwn(e)) return;
    log.record('error', e.message, where(e)); if (BENIGN.test(e.message) || !live()) return;
    trouble(e.message, 'اللعبة اتعطّلت في حاجة صغيرة. ارجع للرئيسية وجرّب تاني، أو كمّل لو شغّالة.');
  });
  win.addEventListener('unhandledrejection', e => {
    const r = e.reason, msg = r?.message ?? r?.type ?? String(r ?? ''), name = r?.name || '';
    log.record('reject', (name && name !== 'Error' ? name + ': ' : '') + msg);
    if (!(r instanceof Error) || BENIGN.test(name + ' ' + msg) || !live()) return; // أخطاء الشبكة والإذن (كائنات من PeerJS ورفض الكاميرا) متسجّلة بس
    trouble(msg, 'حاجة في اللعبة وقعت من غير ما نتوقع. ارجع للرئيسية وجرّب تاني، أو كمّل لو شغّالة.');
  });
  // webglcontextlost مابيطلعش لفوق (bubbles=false): لازم capture. لو رجع لوحده في ثانيتين مفيش كارت
  // الضياع بيتسجّل دايمًا (lost)، حتى على الرئيسية: السياق مابيرجعش لوحده من غير preventDefault، واللاعب لو دخل ماتش بعدها يلاقي كانفس ميّت.
  // على الرئيسية مفيش كارت (مفيش ماتش). أول ما live() تبقى true ولسه ضايع، الكارت بيطلع بعد ثانيتين (وقت يرجع فيه لوحده)
  let lostT = 0, lost = false, liveAt = 0;
  const lostCard = () => say('الصورة وقفت', 'الموبايل قطع الرسم عن اللعبة (غالبًا الذاكرة اتملت). ارجع للرئيسية وافتحها تاني.', { fatal: true });
  win.addEventListener('webglcontextlost', () => {
    log.record('webgl', 'webglcontextlost'); lost = true; clearTimeout(lostT);
    if (live()) { liveAt = Date.now(); lostT = setTimeout(lostCard, 2000); }
  }, true);
  win.addEventListener('webglcontextrestored', () => { lost = false; liveAt = 0; clearTimeout(lostT); log.record('webgl', 'webglcontextrestored'); if (card?.dataset.f) card.remove(); }, true);
  setInterval(() => {   // دخل الماتش بعد الضياع: ثانيتين من أول live() وبعدين الكارت
    if (!lost) return; if (!live()) { liveAt = 0; return; } if (!liveAt) liveAt = Date.now();
    if (Date.now() - liveAt >= 2000 && !card?.dataset.f) lostCard();
  }, 500);
  // الحلقة: مفيش فريم أكتر من ثانيتين وسط ماتش والصفحة ظاهرة، وفحصين ورا بعض (ثانية بينهم) = وقفت. مهمة طويلة واحدة مش وقوف
  const tick = () => { touch(); if (card?.dataset.s) card.remove(); requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  for (const [t, n] of [[win, 'pageshow'], [win, 'focus'], [win.document, 'visibilitychange'], [win.document, 'resume']]) t.addEventListener(n, touch);
  quiet(() => win.Capacitor?.Plugins?.App?.addListener?.('appStateChange', touch)); quiet(() => win.Capacitor?.Plugins?.App?.addListener?.('resume', touch));
  let stalls = 0;
  setInterval(() => {
    if (!inMatch() || win.document.hidden || fresh(2000)) { stalls = 0; return; }
    if (++stalls < 2 || shown()) return;
    log.record('error', 'الحلقة وقفت: مفيش فريم', ''); const c = say('اللعبة وقفت', 'اللعبة مابقتش بترسم. لو رجعت لوحدها الكارت هيختفي، وإلا ارجع للرئيسية وافتحها تاني.'); if (c) c.dataset.s = '1';
  }, 1000);
  win.dnErrlog = { log, report, copyReport, say, goHome, chip, inMatch };
}
