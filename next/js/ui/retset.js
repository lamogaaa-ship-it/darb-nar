// قسم «العلامة» في الإعدادات (SHIP 3.7 أ.3): لون وسُمك ونقطة وفتحة، ومعاينة حيّة على خلفية فاتحة وغامقة جنب بعض، و«رجّع الافتراضي».
// الحفظ والقراية من reticle.setStyle/getStyle (js/ui/reticle.js، بيتحفظ في dn-reticle). هنا شاشة بس.
import { reticle, STYLE0 } from './reticle.js';

export const COLORS = [['#ffffff', 'أبيض'], ['#f0e442', 'أصفر'], ['#56b4e9', 'أزرق'], ['#e69f00', 'برتقالي'], ['#7ee081', 'أخضر فاتح'], ['#ff7ac6', 'وردي']];   // الأصفر والأزرق من ألوان Okabe-Ito: بيتفرقوا مع عمى الألوان
export const THICK = [[1.5, 'رفيع'], [2.5, 'عادي'], [4, 'سميك']];
export const DOT = [[true, 'آه'], [false, 'لأ']];
export const GAP = [[0, 'ضيقة'], [8, 'وسط'], [16, 'واسعة']];

// نسخة صغيرة من #cross: نفس الأبعاد (خط 10 بكسل، فتحة 12 + الزيادة، نقطة 4) ونفس الظل الخفيف
function pv(bg) {
  const d = document.createElement('div'); d.className = 'rt-pv'; d.style.background = bg; d.setAttribute('aria-hidden', 'true'); const c = document.createElement('div'); c.className = 'rt-x';
  for (let i = 0; i < 4; i++) c.append(document.createElement('i')); c.append(document.createElement('u')); d.append(c); return d;
}
function draw(root, s) {
  for (const c of root.querySelectorAll('.rt-x')) {
    c.style.color = s.color; const [a, b, h1, h2] = c.children, t = s.thick, g = 12 + s.extra, u = c.lastChild;
    for (const e of [a, b]) { e.style.width = t + 'px'; e.style.left = -t / 2 + 'px'; e.style.height = '10px'; } a.style.bottom = g + 'px'; b.style.top = g + 'px';
    for (const e of [h1, h2]) { e.style.height = t + 'px'; e.style.top = -t / 2 + 'px'; e.style.width = '10px'; } h1.style.right = g + 'px'; h2.style.left = g + 'px'; u.style.display = s.dot ? '' : 'none';
  }
}
export function mountReticle(add) {
  const box = document.createElement('div'); box.className = 'st-row rt'; box.id = 'st-ret';
  box.innerHTML = '<div class="st-t"><b>شكل العلامة</b><small>الأصفر والأزرق أوضح مع عمى الألوان. لون العدو والزميل مابيتغيّرش</small></div>';
  const pvs = document.createElement('div'); pvs.className = 'rt-pvs'; pvs.append(pv('#e9e4d8'), pv('#15171a')); box.append(pvs);
  const rows = [['color', 'اللون', COLORS], ['thick', 'السُمك', THICK], ['dot', 'نقطة في النص', DOT], ['extra', 'الفتحة', GAP]], segs = {};
  for (const [k, title, opts] of rows) {
    const r = document.createElement('div'); r.className = 'rt-row'; const t = document.createElement('span'); t.textContent = title; t.id = 'rt-' + k; const g = document.createElement('div'); g.className = 'st-seg'; g.dataset.k = k; g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-labelledby', t.id);
    for (const [val, label] of opts) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.val = String(val); b.setAttribute('aria-label', label); if (k === 'color') { const s = document.createElement('i'); s.className = 'rt-sw'; s.style.background = val; b.append(s); } else b.textContent = label; b.onclick = () => { reticle.setStyle({ [k]: val }); paint(); }; g.append(b); }
    r.append(t, g); box.append(r); segs[k] = g;
  }
  const reset = document.createElement('button'); reset.type = 'button'; reset.id = 'rt-reset'; reset.className = 'glass'; reset.textContent = 'رجّع الافتراضي'; reset.onclick = () => { reticle.setStyle({ ...STYLE0 }); paint(); }; box.append(reset);
  function paint() {
    const s = reticle.getStyle(); draw(box, s);
    const cur = { color: s.color, dot: String(s.dot), thick: String(nearest(THICK, s.thick)), extra: String(nearest(GAP, s.extra)) };
    for (const [k, g] of Object.entries(segs)) for (const b of g.children) { const on = b.dataset.val === cur[k]; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }
  }
  add(box); paint(); box.paint = paint; return box;
}
const nearest = (L, v) => L.reduce((a, [x]) => Math.abs(x - v) < Math.abs(a - v) ? x : a, L[0][0]);
