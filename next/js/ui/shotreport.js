// تقرير الضرب آخر الماتش. المصدر report.summary() من js/eye/report.js (العقد 2)، وأي حقل ناقص بيتعامل كأنه صفر.
//   shotReport.show(summary, { mode, info })    summary فاضي أو مفيش طلقات: التقرير مابيظهرش
//   shotReport.hide()
import { VERSION } from './version.js';
import { icon } from './icons.js';
import { denyLine } from '../eye/report.js';
import { EYE2 } from '../eye/flags.js';

const n = v => typeof v === 'number' && isFinite(v) && v > 0 ? Math.round(v) : 0, $ = id => document.getElementById(id);
const WHY = { none: 'مفيش حد قدام العلامة', lost: 'الخصم ضاع من الكاميرا', far: 'كان بعيد', dark: 'الدنيا ضلمة', ally: 'زميلك', stranger: 'حد مش معانا', mirror: 'صورتك إنت', unsure: 'مش واضح مين', blind: 'العين مش شايفة', smoke: 'مستخبي في الدخان', away: 'النت قطع عنده', unscanned: 'لسه ماصوّرتوش بعض', down: 'كان واقع', ghost: 'وقع قبلها', safe: 'كان محمي' };
if (EYE2.who) WHY.stranger = 'حد مش لاعب';   // WHO_PLAN 6
// أسباب «مش متأكد مين» الجديدة (EYE2.alike، js/eye/belief.js): ماتتحطش فوق في WHY (tests/report.mjs بيقارن مفاتيحه بـKNOWN في eye/report.js). report.summary() بيعدّها في other لحد ما KNOWN تعرفها، فـtidy بتقرا الاتنين. عدّاد لكل سبب لوحده ومش مدموج في «مش واضح مين» (unsure من غير سبب)
const NEW = { alike: 'مش متأكد مين: لبسهم زي بعض', coin: 'مش متأكد مين (مفيش دليل)', busy: 'مش متأكد مين (لاعب تاني باين)' };

// الأرقام نضيفة: كل اللي بيترسم أو بيتنسخ من هنا
// المكان (js/eye/where.js): القواعد اللي العين اشتغلت بيها، واختيار الغرفة لو مختلف، وعدد الخصوم. نص بس
const PL = { private: 'خاص', public: 'فيه ناس' }, whereOf = w => !w || typeof w !== 'object' || !PL[w.place] || (w.pick != null && !PL[w.pick]) ? null : { place: w.place, pick: w.pick ?? null, foes: Math.min(99, n(w.foes)), moved: w.moved === true };
export const whereLine = w => w ? `المكان: ${PL[w.place]}${w.pick ? ` (الغرفة اختارت ${PL[w.pick]})` : ''} · خصوم ${w.foes}${w.moved ? ' (اتغيّر في الماتش)' : ''}` : '';
export function tidy(s) {
  if (!s || typeof s !== 'object') return null; const shots = n(s.shots), hits = Math.min(shots, n(s.hits)); if (!shots) return null;
  const W = { ...(s.why && typeof s.why === 'object' ? s.why : {}) }; for (const k in NEW) { const v = n(W[k]) + n(s.other?.[k]); delete W[k]; if (v) W[k] = v; }
  const why = Object.entries(W).map(([k, v]) => [k, n(v)]).filter(([k, v]) => v && k !== 'null').sort((a, b) => b[1] - a[1]);
  const head = n(s.head), body = n(s.body), limb = n(s.limb), phone = n(s.phone), inside = phone > 0 && head + body + limb + phone > hits;   // الموبايل ممكن يتحسب جوه الراس أو الجسم: ساعتها مايزيدش في الشريط
  const ref = s.ref && typeof s.ref === 'object' && Number.isInteger(s.ref.hits) && s.ref.hits >= 0 ? Math.min(s.ref.hits, shots) : null;   // الحَكَم قبل كام (عرض بس)
  const deny = ref == null ? '' : denyLine(Object.fromEntries(Object.entries(s.ref.deny && typeof s.ref.deny === 'object' ? s.ref.deny : {}).map(([k, v]) => [k, n(v)])));   // «رفض: ...» من المفاتيح المعروفة بس
  return { where: whereOf(s.where), shots, hits, pct: Math.round(hits / shots * 100), head, body, limb, phone, inside, near: n(s.near), why, ref, deny, text: (Array.isArray(s.text) ? s.text : []).filter(x => typeof x === 'string' && !x.startsWith('الحَكَم') && !x.startsWith('رفض:')).slice(0, 6) };   // سطر الحَكَم من ref بس
}
export function asText(r, { mode = '', info = '' } = {}) {
  const L = [`ضرب نار ${VERSION}، تقرير الضرب${mode ? ' (' + mode + ')' : ''}`, `الطلقات ${r.shots}، اتحسبت ${r.hits} (${r.pct}%)`, ...r.ref != null ? [`الحَكَم قبل ${r.ref} من ${r.shots}`] : [], ...r.deny ? [r.deny] : [], `راس ${r.head}، جسم ${r.body}، أطراف ${r.limb}، ${r.inside ? 'منهم موبايل' : 'موبايل'} ${r.phone}، قريبة ${r.near}`];
  if (r.why.length) L.push('الباقي: ' + r.why.map(([k, v]) => `${WHY[k] || NEW[k] || k} ${v}`).join('، ')); else L.push(...r.text); if (r.where) L.push(whereLine(r.where)); if (info) L.push(info); return L.join('\n');
}
async function copy(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch { }
  try { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0;user-select:text;-webkit-user-select:text'; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; } catch { return false; }
}
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

export const shotReport = {
  hide() { const b = $('rep'); if (b) { b.hidden = true; b.textContent = ''; } },
  show(summary, opt = {}) {
    const b = $('rep'), r = tidy(summary); if (!b) return false; if (!r) { this.hide(); return false; } b.textContent = '';
    const top = el('div', 'rp-top'); top.append(el('b', 'rp-pct', r.pct + '%'), el('span', '', `${r.hits} من ${r.shots} طلقة اتحسبت`)); const cp = el('button', 'glass'); cp.id = 'repcopy'; cp.type = 'button'; cp.innerHTML = icon('copy', 'ic'); const lb = el('span', '', 'انسخ'); cp.append(lb); top.append(cp); b.append(top);
    const miss = Math.max(0, r.shots - r.hits - r.near), P = [['head', 'راس', r.head], ['body', 'جسم', r.body], ['limb', 'أطراف', r.limb], ['phone', r.inside ? 'منهم موبايل' : 'موبايل', r.phone], ['near', 'قريبة', r.near], ['miss', 'راحت', miss]], bar = el('div', 'rp-bar'), key = el('ul', 'rp-key');
    for (const [k, t, v] of P) { if (!v) continue; const i = el('i', 'p-' + k); i.style.flexGrow = v; if (k !== 'phone' || !r.inside) bar.append(i); const li = el('li'); li.append(el('i', 'p-' + k), t + ' ', el('b', '', v)); key.append(li); } b.append(bar, key);
    const lines = r.why.length ? r.why.map(([k, v]) => `${WHY[k] || NEW[k] || k}: ${v}`).slice(0, 4) : r.text.slice();
    if (r.deny) lines.unshift(r.deny); if (r.ref != null) lines.unshift(`الحَكَم قبل ${r.ref} من ${r.shots}`); if (r.where) lines.push(whereLine(r.where)); if (lines.length) { const ul = el('ul', 'rp-why'); for (const t of lines) ul.append(el('li', '', t)); b.append(ul); }
    cp.onclick = async () => { const ok = await copy(asText(r, opt)); lb.textContent = ok ? 'اتنسخت' : 'ماتنسخش'; setTimeout(() => { lb.textContent = 'انسخ'; }, 1800); };
    b.hidden = false; return true;
  },
};
