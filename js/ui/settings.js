// إعدادات الواجهة: قيمها، حفظها، وشاشتها. محفوظة في dn-ui كـJSON واحد، ولو localStorage مقفول بتشتغل عادي لحد ما الصفحة تتقفل.
//   settings.v.level       القيمة الحالية (شوف DEF). settings.v.sens: حساسية التصويب (SENS)
//   settings.set(k, v)     بيحفظ ويطبّق وينده اللي مسجّلين
//   settings.on(k, fn)     fn(value) دلوقتي وكل ما تتغيّر
//   settings.open() / close()
// المطبّق على الصفحة: body[data-ui=full|clean|cine]، [data-hand]، [data-nums=1|sum|0]، [data-buzz]، .calm، و--k، ومجموعة الألوان (--foe و--mate) من js/fx/colors.js.
import { icon } from './icons.js';
import { PALETTES, setColors } from '../fx/colors.js';

export const DEF = { level: 'clean', hand: 'right', aim: 'hold', dip: true, view: 'first', calm: null, nums: 'on', buzz: true, size: 1, palette: 'normal', kit: 'smoke', sway: 'normal', sens: 1, pos: {} };
const SIZE = { small: .86, mid: 1, big: 1.2 };
// حساسية التصويب: بتضرب في سرعة اللف بالصباع لما إذن الحركة مقفول (main.js، السحب على شاشة اللعب). 1 = زي ما كانت بالظبط. الحركة بالموبايل والسكوب والعلامة مالهمش دعوة
export const SENS = [.5, .75, 1, 1.4, 2];
const ROWS = [
  ['level', 'الشاشة', [['full', 'كامل'], ['clean', 'نضيف'], ['cine', 'سينمائي']], 'كامل: زراير واضحة. نضيف: الضرب والتصويب من غير زراير. سينمائي: العلامة بس'],
  ['hand', 'الضرب بإيدك', [['right', 'اليمين'], ['left', 'الشمال']]],
  ['aim', 'التصويب', [['hold', 'باستمرار'], ['tap', 'بضغطة']]],
  ['size', 'حجم الزراير', [[SIZE.small, 'صغير'], [SIZE.mid, 'وسط'], [SIZE.big, 'كبير']]],
  ['view', 'المنظور', [['first', 'من عينك'], ['shoulder', 'من ورا الكتف']]],
  ['sens', 'حساسية التصويب', [[SENS[0], 'أبطأ'], [SENS[1], 'بطيئة'], [SENS[2], 'عادية'], [SENS[3], 'سريعة'], [SENS[4], 'أسرع']], 'سرعة اللف لما بتسحب بصباعك (من غير إذن الحركة)'],
  ['sway', 'قوة التمايل', [['off', 'مقفول'], ['light', 'خفيف'], ['normal', 'عادي']], 'السلاح بيتأخر سنة ورا لفّة موبايلك. شكل بس، العلامة والضرب ثابتين'],
  ['kit', 'معدّة «كامل»', [['smoke', 'دخان'], ['flash', 'فلاش']], 'في الماتش التغيير بيتلبس مع الرجوع الجاي'],
  ['dip', 'وطّي الموبايل تعمّر', [[true, 'شغّال'], [false, 'مقفول']], 'وجّه الموبايل ناحية الأرض وارفعه'],
  ['nums', 'أرقام الضرر', [['on', 'شغّالة'], ['sum', 'مجمّعة بس'], ['off', 'مقفولة']], 'مجمّعة: رقم واحد بعد ما الرش يقف. علامة الإصابة والصوت شغّالين دايمًا'],
  ['buzz', 'الاهتزاز', [[true, 'شغّال'], [false, 'مقفول']], 'Safari على iPhone مابيدعموش'],
  ['calm', 'وميض أقل', [[true, 'شغّال'], [false, 'مقفول']]],
  ['palette', 'ألوان الخصم والزميل', Object.entries(PALETTES).map(([k, p]) => [k, p.name, [p.foe, p.mate]]), 'بتتلخبط بين لونين؟ اختارهم من هنا'],
];
const OK = { nums: ['on', 'sum', 'off'], level: ['full', 'clean', 'cine'], hand: ['right', 'left'], aim: ['hold', 'tap'], view: ['first', 'shoulder'], kit: ['smoke', 'flash'], sway: ['off', 'light', 'normal'], palette: Object.keys(PALETTES), size: Object.values(SIZE), sens: SENS };
const read = () => { try { return JSON.parse(localStorage.getItem('dn-ui')) || {}; } catch { return {}; } };
const old = k => { try { return localStorage.getItem('dn-' + k); } catch { return null; } };   // view وkit وpalette كانوا محفوظين لوحدهم قبل الشاشة دي
const doc = typeof document !== 'undefined', quiet = () => doc && matchMedia('(prefers-reduced-motion: reduce)').matches;

function clean(raw) {
  const v = { ...DEF, pos: {} }; if (!raw || typeof raw !== 'object') return v;
  if (typeof raw.nums === 'boolean') raw = { ...raw, nums: raw.nums ? 'on' : 'off' };   // كانت ظاهرة/مخفية لحد 0.9
  for (const k in DEF) if (k !== 'pos' && raw[k] !== undefined && (OK[k] ? OK[k].includes(raw[k]) : typeof raw[k] === 'boolean')) v[k] = raw[k];
  // أماكن الزراير: إزاحة عن المكان الأصلي، بكسر من ارتفاع الشاشة
  for (const lv of ['full', 'clean']) for (const [id, p] of Object.entries(raw.pos?.[lv] || {})) if (/^[a-z]{2,6}$/.test(id) && Number.isFinite(p?.x) && Number.isFinite(p?.y) && Math.abs(p.x) < 3 && Math.abs(p.y) < 1) (v.pos[lv] ||= {})[id] = { x: p.x, y: p.y };
  return v;
}
const fns = new Map(), raw = read(); for (const k of ['view', 'kit', 'palette']) if (raw[k] === undefined && old(k)) raw[k] = old(k);
export const MOVE = { clean: ['gear', 'rel', 'med', 'ping'], full: ['fire', 'aim', 'rel', 'swp', 'frag', 'smk', 'med', 'ping'] };
let v = clean(raw), panel = null, back = null;
if (doc) { const q = new URLSearchParams(location.search).get('ui'); if (OK.level.includes(q)) v.level = q; } // ?ui=full للتجربة

function apply() {
  if (!doc) return; const b = document.body, st = document.documentElement.style; b.dataset.ui = v.level; b.dataset.hand = v.hand; b.dataset.view = v.view; b.dataset.nums = { on: 1, sum: 'sum', off: 0 }[v.nums]; b.dataset.buzz = v.buzz ? 1 : 0; b.classList.toggle('calm', v.calm ?? quiet());
  setColors(v.palette); st.setProperty('--k', v.size); place();
}
function place() {
  const set = v.level === 'full' ? 'full' : 'clean', P = v.pos[set] || {};
  for (const id of new Set([...MOVE.clean, ...MOVE.full])) { const e = document.getElementById(id); if (!e) continue; const p = MOVE[set].includes(id) && P[id]; e.style.translate = p ? `calc(var(--vh1)*${(p.x * 100).toFixed(2)}) calc(var(--vh1)*${(p.y * 100).toFixed(2)})` : ''; }
}
const save = () => { try { localStorage.setItem('dn-ui', JSON.stringify(v)); } catch { } };

export const settings = {
  get v() { return v; },
  get full() { return v.level === 'full'; },
  get calm() { return v.calm ?? quiet(); },
  set(k, x) { if (!(k in DEF) || v[k] === x) return; v = clean({ ...v, [k]: x }); save(); apply(); for (const f of fns.get(k) || []) try { f(v[k]); } catch (e) { console.error(e); } paint(); },
  on(k, fn) { if (!fns.has(k)) fns.set(k, new Set()); fns.get(k).add(fn); fn(v[k]); return () => fns.get(k).delete(fn); },
  open(onclose) { mount(); back = onclose || null; paint(); panel.hidden = false; panel.querySelector('.st-list').scrollTop = 0; },
  close() { if (!panel || panel.hidden) return; panel.hidden = true; const f = back; back = null; f?.(); },
  edit, apply,
};

// ---------- الشاشة ----------
function mount() {
  if (panel) return; panel = document.getElementById('settings'); const list = panel.querySelector('.st-list'), more = document.getElementById('st-more'), add = e => list.insertBefore(e, more);
  for (const [k, title, opts, note] of ROWS) {
    const row = document.createElement('div'); row.className = 'st-row'; row.dataset.k = k; const id = 'st-' + k; row.innerHTML = `<div class="st-t"><b id="${id}"></b></div><div class="st-seg" role="radiogroup" aria-labelledby="${id}"></div>`; row.querySelector('b').textContent = title;
    if (note) { const s = document.createElement('small'); s.textContent = note; row.firstChild.append(s); }
    for (const [val, label, color] of opts) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.val = val; b.textContent = label; if (color) { const s = document.createElement('span'); for (const c of color) s.append(Object.assign(document.createElement('i'), { style: `background:rgb(${c.map(x => Math.round(x * 255)).join(' ')})` })); b.prepend(s); } b.onclick = () => settings.set(k, val); row.lastChild.append(b); }
    if (k === 'view') row.id = 'view'; add(row);
  }
  const mv = document.createElement('button'); mv.id = 'st-move'; mv.type = 'button'; mv.innerHTML = icon('move', 'ic'); mv.append('غيّر أماكن الزراير'); mv.onclick = () => { panel.hidden = true; edit(() => { panel.hidden = false; }); }; add(mv);
  document.getElementById('st-close').onclick = () => settings.close(); for (const b of more?.querySelectorAll('button') || []) b.addEventListener('click', () => settings.close());
}
function paint() { if (!panel) return; for (const row of panel.querySelectorAll('.st-row')) { const k = row.dataset.k, cur = String(k === 'calm' ? settings.calm : v[k]); for (const b of row.lastChild.children) { const on = b.dataset.val === cur; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); } } }

// ---------- تحريك الزراير ----------
// الزراير بتتسحب من مكانها، وماتخرجش برّه المساحة الآمنة. كل اللمس هنا مابيوصلش للّعب.
function edit(done) {
  const hud = document.getElementById('hud'), bar = document.getElementById('editbar'), set = v.level === 'full' ? 'full' : 'clean', ids = MOVE[set], b = document.body; if (b.classList.contains('edit')) return;
  let g = null; const pos = { ...(v.pos[set] || {}) }, cs = getComputedStyle(document.documentElement), safe = n => parseFloat(cs.getPropertyValue(n)) || 0;
  b.classList.add('edit'); bar.hidden = false; const live = () => { v.pos[set] = pos; place(); };
  const down = e => { e.stopPropagation(); const t = e.target.closest(ids.map(i => '#' + i).join()); if (!t) return; e.preventDefault(); const r = t.getBoundingClientRect(), o = pos[t.id] || { x: 0, y: 0 }; g = { id: e.pointerId, t, x: e.clientX, y: e.clientY, o, l: safe('--l') + 4 - r.left, r: innerWidth - safe('--r') - 4 - r.right, u: safe('--t') + 4 - r.top, d: innerHeight - safe('--b') - 4 - r.bottom }; t.classList.add('drag'); };
  const move = e => { if (!g || e.pointerId !== g.id) return; e.stopPropagation(); const H = innerHeight, c = (x, a, z) => Math.max(a, Math.min(z, x)); pos[g.t.id] = { x: g.o.x + c(e.clientX - g.x, g.l, g.r) / H, y: g.o.y + c(e.clientY - g.y, g.u, g.d) / H }; live(); };
  const up = e => { if (!g || e.pointerId !== g.id) return; e.stopPropagation(); g.t.classList.remove('drag'); g = null; };
  const ev = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]]; for (const [n, f] of ev) hud.addEventListener(n, f, true);
  const end = () => { for (const [n, f] of ev) hud.removeEventListener(n, f, true); b.classList.remove('edit'); bar.hidden = true; v.pos[set] = pos; save(); apply(); done?.(); };
  document.getElementById('ed-reset').onclick = () => { for (const k in pos) delete pos[k]; live(); }; document.getElementById('ed-ok').onclick = end;
}
if (doc) apply();
