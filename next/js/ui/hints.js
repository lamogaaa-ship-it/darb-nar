// تلميحات أول ماتش: حلقة شفافة بتوري الإيماءة في مكانها، وبتختفي أول ما تتعمل مرة. واحدة واحدة، وبرّه نص الشاشة.
//   hints.start()   لما اللعب يتفتح     hints.stop()   خروج أو وقعة
// اللي اتعمل محفوظ في dn-hints. في «كامل» مفيش تلميحات عشان الزراير مكتوبة. كل تلميح بيبان في 3 ماتشات بالكتير.
import { settings } from './settings.js';

const STEPS = [
  ['fire', 'المس واضرب', 'fire'], ['aim', 'استمر هنا وصوّب', 'aim'], ['reload', 'اسحب لتحت: تعمير', 'fire'], ['swap', 'اسحب على الجنب: تبديل', 'fire'], ['wheel', 'استمر هنا: كل المعدّات', 'gear'],
];
const WAIT = 900, SHOW = 7000, MAX = 3, $ = id => document.getElementById(id);
const load = () => { try { const s = localStorage.getItem('dn-hints'); if (s === 'all') return { all: 1 }; const o = JSON.parse(s); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } };
let done = load(), on = false, cur = null, t = 0, tried = new Set();
const save = () => { try { localStorage.setItem('dn-hints', done.all ? 'all' : JSON.stringify(done)); } catch { } };
const left = () => done.all ? [] : STEPS.filter(([k]) => done[k] !== true && (done[k] || 0) < MAX && !tried.has(k));

function show() {
  clearTimeout(t); const s = on && settings.v.level !== 'full' && left()[0], el = $('hint'); if (!s || !el) return hide(); const [k, text, where] = s; cur = k; tried.add(k); done[k] = (done[k] || 0) + 1; save();
  el.dataset.k = k; el.dataset.at = where; el.lastElementChild.textContent = k === 'aim' && settings.v.aim === 'tap' ? 'المس هنا وصوّب' : k === 'wheel' && bomb() ? 'القنبلة والدخان هنا: اسحب منه وارمي' : text; el.classList.add('on'); t = setTimeout(() => { hide(); t = setTimeout(show, WAIT); }, SHOW);
}
// /next/ في الدويل: زرار المعدّات هو مكان القنبلة الوحيد في «نضيف»، فتلميح «المعدّات» (آخر تلميحات السلسلة، بعد العدّ زي غيره) بيسمّيها. التلميحات التانية (اضرب/صوّب/تعمير/تبديل) زي ما هي، والمقفول والسولو من غير أثر
const bomb = () => document.documentElement.dataset.ring === '1' && document.body.dataset.mode === 'duel';
function hide() { cur = null; $('hint')?.classList.remove('on'); }
export const hints = {
  start() { if (on) return; on = true; tried = new Set(); clearTimeout(t); t = setTimeout(show, WAIT); },
  stop() { on = false; clearTimeout(t); hide(); },
  reset() { done = {}; save(); },
  get current() { return cur; },
};
if (typeof document !== 'undefined') document.addEventListener('dn-did', e => { const k = e.detail?.what; if (!STEPS.some(s => s[0] === k) || done.all || done[k] === true) return; done[k] = true; save(); if (cur === k) { hide(); clearTimeout(t); if (on) t = setTimeout(show, WAIT); } });
