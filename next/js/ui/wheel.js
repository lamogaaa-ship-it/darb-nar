// زرار المعدّات الواحد (#gear) وعجلته. ضغطة = استخدم اللي على الزرار. استمرار = العجلة، والسحب بيختار.
// القنبلة والفلاش: بعد ما يتختاروا، السحب من الزرار بيرميهم بمسار (Throw.bind، العقد 4). الدخان والإسعاف مالهمش تصويب فبيشتغلوا أول ما يتختاروا.
//   wheel.bind({ use(kind), can(kind), pick(kind), thrower })
//     thrower: الـThrow بتاع js/fx/throw.js. من غيره الضغطة بتنده use('frag') على طول
//   wheel.counts({ frag, smoke, flash, med })     الرقم اللي مش موجود = العنصر مايظهرش في العجلة
//   wheel.kind                                    اللي على الزرار دلوقتي
//   wheel.hurt(hp)                                الدم قليل ومعاك إسعاف: زرار إسعاف سريع بيظهر فوق زرار المعدّات
//   wheel.cancel()
import { icon } from './icons.js';
import { did } from './controls.js';

export const KINDS = { frag: ['قنبلة', true], flash: ['فلاش', true], smoke: ['دخان', false], med: ['إسعاف', false] };   // [الاسم، بيترمي بتصويب]
const ORDER = ['frag', 'flash', 'smoke', 'med'], HOLD = 230, MOVE = 14, R = 116, DEAD = 34;   // HOLD أقل من HOLD بتاع Throw (260) عشان العجلة تسبق المسار
const $ = id => document.getElementById(id);

let btn = null, box = null, h = {}, n = {}, want = 'frag', kind = 'frag', g = null, items = [], hp = 100;   // want: اختيارك. kind: اللي على الزرار (لو اختيارك خلص بيبقى أول حاجة موجودة، وبيرجع مع التموين)
const has = k => (n[k] || 0) > 0, aimed = k => KINDS[k][1];

function paint() {
  if (!btn) return; kind = has(want) ? want : ORDER.find(k => has(k) && k !== 'med') || (has('med') ? 'med' : want);
  if (btn.dataset.kind !== kind) { btn.dataset.kind = kind; btn.querySelector('svg').outerHTML = icon(kind, 'ic'); btn.setAttribute('aria-label', 'المعدّات: ' + KINDS[kind][0]); }
  const out = !ORDER.some(has) && document.documentElement.dataset.ring === '1', c = out ? 'خلصت' : String(n[kind] || 0);   /* /next/: المعدّات كلها خلصت = العدّاد بيقول «خلصت» بدل ما الزرار يبهت بس */ if (btn.lastElementChild.textContent !== c) btn.lastElementChild.textContent = c; btn.classList.toggle('out', out); btn.classList.toggle('no', !ORDER.some(has)); $('med')?.classList.toggle('show', hp > 0 && hp < 50 && has('med'));
}
const set = k => { want = k; if (kind === k) return; h.pick?.(k); paint(); };

// ---------- العجلة: مروحة ناحية نص الشاشة ----------
function open() {
  const r = btn.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, L = ORDER.filter(k => n[k] !== undefined), right = cx < innerWidth / 2, up = cy > innerHeight / 2, base = up ? (right ? -90 : 180) : (right ? 0 : 90), step = L.length > 1 ? 90 / (L.length - 1) : 0;
  box.textContent = ''; items = L.map((k, i) => { const a = (base + step * i) * Math.PI / 180, e = document.createElement('div'); e.className = 'wi glass strong' + (has(k) ? '' : ' no'); e.innerHTML = icon(k, 'ic') + '<b></b><small></small>'; e.children[1].textContent = n[k] || 0; e.children[2].textContent = KINDS[k][0]; const x = Math.cos(a) * R, y = Math.sin(a) * R; e.style.setProperty('--x', x.toFixed(1) + 'px'); e.style.setProperty('--y', y.toFixed(1) + 'px'); box.append(e); return { k, e, x, y }; });
  box.style.left = cx + 'px'; box.style.top = cy + 'px'; box.hidden = false; void box.offsetWidth; box.classList.add('on'); document.body.classList.add('wheel'); g.cx = cx; g.cy = cy; g.open = true; g.sel = null; h.thrower?.cancel(); did('wheel');
}
function point(x, y) {
  const dx = x - g.cx, dy = y - g.cy; let best = null, b = 1e9; if (Math.hypot(dx, dy) > DEAD) for (const it of items) { if (!has(it.k)) continue; const d = Math.hypot(dx - it.x, dy - it.y) - Math.max(0, (dx * it.x + dy * it.y) / R - R); if (d < b) { b = d; best = it; } }
  if (best !== g.sel) { g.sel?.e.classList.remove('on'); g.sel = best; best?.e.classList.add('on'); }
}
function close() { if (!box) return; box.classList.remove('on'); box.hidden = true; document.body.classList.remove('wheel'); }
function end(use) {
  if (!g) return; const s = g; g = null; clearTimeout(s.timer); btn.classList.remove('down'); if (!s.open) return; close(); const k = use && s.sel?.k; if (!k) return;
  if (aimed(k)) set(k); else { if (k !== 'med') h.pick?.(k); if (!h.can || h.can(k)) h.use?.(k); }
}

export const wheel = {
  get kind() { return kind; }, get isOpen() { return !!g?.open; },
  bind(o = {}) {
    h = o; btn = $('gear'); box = $('wheel'); if (!btn || btn.dataset.bound) return; btn.dataset.bound = 1; paint();
    btn.addEventListener('pointerdown', e => { if (g || e.button > 0) return; e.preventDefault(); g = { id: e.pointerId, x: e.clientX, y: e.clientY, open: false, moved: false, timer: setTimeout(() => g && !g.moved && open(), HOLD) }; btn.classList.add('down'); });
    const mine = e => g && e.pointerId === g.id;
    addEventListener('pointermove', e => {
      if (!mine(e)) return; if (g.open) return point(e.clientX, e.clientY); if (g.moved || Math.hypot(e.clientX - g.x, e.clientY - g.y) < MOVE) return;
      // سحب قبل ما العجلة تفتح: القنبلة والفلاش بيترموا (Throw)، والباقي بيفتح العجلة على طول
      if (aimed(kind) && has(kind) && h.thrower) { g.moved = true; clearTimeout(g.timer); } else { clearTimeout(g.timer); open(); point(e.clientX, e.clientY); }
    }, true);
    addEventListener('pointerup', e => { if (!mine(e)) return; if (g.open) return end(true); const tap = !g.moved; end(false); if (tap && has(kind) && !(h.thrower && aimed(kind)) && (!h.can || h.can(kind))) h.use?.(kind); did('gear'); }, true);
    addEventListener('pointercancel', e => { if (mine(e)) end(false); }, true); addEventListener('blur', () => end(false)); document.addEventListener('visibilitychange', () => document.hidden && end(false));
    // نفس زرار المعدّات بيرمي بالسحب: Throw بيسمع على نفس الزرار، وبس لما اللي عليه بيترمي بتصويب
    h.thrower?.bind(btn, () => kind, { can: () => aimed(kind) && has(kind) && (!h.can || h.can(kind)), throw: o => h.use?.(o.kind, o) });
  },
  counts(c) { n = { ...n, ...c }; paint(); },
  set(k) { if (KINDS[k]) { want = k; paint(); } },
  hurt(v) { hp = v; paint(); },
  cancel() { end(false); },
};
