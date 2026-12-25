// إعدادات الواجهة: قيمها، حفظها، وشاشتها. محفوظة في dn-ui كـJSON واحد، ولو localStorage مقفول بتشتغل عادي لحد ما الصفحة تتقفل.
//   settings.v.level       القيمة الحالية (شوف DEF). settings.v.sens: حساسية التصويب (SENS). settings.v.vol: زراير الصوت تضرب (التطبيق بس)
//   settings.set(k, v)     بيحفظ ويطبّق وينده اللي مسجّلين
//   settings.on(k, fn)     fn(value) دلوقتي وكل ما تتغيّر
//   settings.quality       { get, set } من main.js: صف «جودة الرسم» (تلقائي = null، 0 خفيفة، 1 متوسطة، 2 عالية) بيثبّت المنظّم ومابيتحفظش في dn-ui (المفتاح dn-q)
//   settings.open() / close()
// المطبّق على الصفحة: body[data-ui=full|clean|cine]، [data-hand]، [data-nums=1|sum|0]، [data-buzz]، .calm، و--k، ومجموعة الألوان (--foe و--mate) من js/fx/colors.js.
import { icon } from './icons.js';
import { PALETTES, setColors } from '../fx/colors.js';
import { platform } from '../platform.js';
import { CAM2 } from '../camera.js';
import { mountReticle } from './retset.js';

export const DEF = { level: 'clean', hand: 'right', aim: 'hold', dip: true, view: 'first', calm: null, nums: 'on', buzz: true, vol: false, size: 1, palette: 'normal', kit: 'smoke', sway: 'normal', sens: 1, ...CAM2.torch && { torch: 'auto' }, pos: {}, btn: {} };
const SIZE = { small: .86, mid: 1, big: 1.2 };
// حجم وشفافية كل زرار لوحده («عدّل الأزرار»): الرقم هو ترتيب القيمة. الحجم ضارب في الأصلي (الضرب 16.5% من الارتفاع والباقي 11%، فأكبر حجم 18.5% و12.3% جوه المعيار)، والشفافية ضارب في خلفية الزرار الساكنة (38%)
export const BTN_SIZE = [.86, 1, 1.12], BTN_ALPHA = [.6, 1, 1.5];
export const BTN_NAME = { fire: 'الضرب', aim: 'التصويب', rel: 'التعمير', swp: 'التبديل', frag: 'القنبلة', smk: 'الدخان', med: 'الإسعاف', ping: 'علّم', gear: 'المعدّات' };
// قوالب جاهزة: بترجّع الأماكن للأصل وتضبط حجم وشفافية كل الزراير مرة واحدة
export const TEMPLATES = [['def', 'افتراضي', 1, 1], ['big', 'إبهام كبير', 2, 1], ['light', 'خفيف', 0, 0]];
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
  // التطبيق على أندرويد بس (platform.keys). في المتصفح السطر مابيتعملش
  ...platform.keys ? [['vol', 'زراير الصوت تضرب', [[true, 'شغّال'], [false, 'مقفول']], 'في الماتش والتدريب بس، والصوت مابيتغيّرش. برّه اللعب بترجع للصوت']] : [],
  // CAM2.torch بس، والسطر بيبان لو الموبايل بيدعم (settings.torchOK من main.js)
  ...CAM2.torch ? [['torch', 'كشّاف في الضلمة', [['auto', 'تلقائي'], ['off', 'مقفول']], 'بينوّر وإنت بتنشّن لما المكان ضلمة بس. النور بيبان للّي قدامك']] : [],
  ['calm', 'وميض أقل', [[true, 'شغّال'], [false, 'مقفول']]],
  // جودة الرسم مش جزء من dn-ui: بتتثبّت في منظّم الجودة (js/cine/gov.js، مفتاح dn-q) عن طريق settings.quality اللي main.js بيربطه
  ['q', 'جودة الرسم', [['auto', 'تلقائي'], ['2', 'عالية'], ['1', 'متوسطة'], ['0', 'خفيفة']], 'تلقائي: اللعبة بتنزّل الجودة لوحدها لو الموبايل تقل'],
  ['palette', 'ألوان الخصم والزميل', Object.entries(PALETTES).map(([k, p]) => [k, p.name, [p.foe, p.mate]]), 'بتتلخبط بين لونين؟ اختارهم من هنا'],
];
const OK = { nums: ['on', 'sum', 'off'], level: ['full', 'clean', 'cine'], hand: ['right', 'left'], aim: ['hold', 'tap'], view: ['first', 'shoulder'], kit: ['smoke', 'flash'], sway: ['off', 'light', 'normal'], palette: Object.keys(PALETTES), size: Object.values(SIZE), sens: SENS, torch: ['auto', 'off'] };
const plain = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};   // رقم أو نص أو true أو مصفوفة في التخزين = كأنها مش موجودة
const json = k => { try { return plain(JSON.parse(localStorage.getItem(k))); } catch { return {}; } };
const read = () => { const r = json('dn-ui'), b = json('dn-ui-btn'); if (Object.keys(b).length) r.btn = b; return r; };   // الأحجام في مفتاح لوحدها: 0.9.2 بتعيد حفظ dn-ui من غيرها
const old = k => { try { return localStorage.getItem('dn-' + k); } catch { return null; } };   // view وkit وpalette كانوا محفوظين لوحدهم قبل الشاشة دي
const doc = typeof document !== 'undefined', quiet = () => doc && matchMedia('(prefers-reduced-motion: reduce)').matches;

function clean(raw) {
  const v = { ...DEF, pos: {}, btn: {} }; if (!raw || typeof raw !== 'object') return v;
  if (typeof raw.nums === 'boolean') raw = { ...raw, nums: raw.nums ? 'on' : 'off' };   // كانت ظاهرة/مخفية لحد 0.9
  for (const k in DEF) if (k !== 'pos' && k !== 'btn' && raw[k] !== undefined && (OK[k] ? OK[k].includes(raw[k]) : typeof raw[k] === 'boolean')) v[k] = raw[k];
  // أماكن الزراير: إزاحة عن المكان الأصلي، بكسر من ارتفاع الشاشة
  for (const lv of ['full', 'clean']) for (const [id, p] of Object.entries(raw.pos?.[lv] || {})) if (/^[a-z]{2,6}$/.test(id) && Number.isFinite(p?.x) && Number.isFinite(p?.y) && Math.abs(p.x) < 3 && Math.abs(p.y) < 1) (v.pos[lv] ||= {})[id] = { x: p.x, y: p.y };
  // حجم وشفافية كل زرار: أي حاجة مش من القايمة (أو مش رقم صحيح من 0 لـ2) بترجع للأصل
  for (const lv of ['full', 'clean']) for (const [id, b] of Object.entries(raw.btn?.[lv] || {})) if (Object.hasOwn(BTN_NAME, id) && b && typeof b === 'object') { const s = [0, 1, 2].includes(b.s) ? b.s : 1, a = [0, 1, 2].includes(b.a) ? b.a : 1; if (s !== 1 || a !== 1) (v.btn[lv] ||= {})[id] = { s, a }; }
  return v;
}
const fns = new Map(), raw = read(); for (const k of ['view', 'kit', 'palette']) if (raw[k] === undefined && old(k)) raw[k] = old(k);
export const MOVE = { clean: ['gear', 'rel', 'med', 'ping'], full: ['fire', 'aim', 'rel', 'swp', 'frag', 'smk', 'med', 'ping'] };
let v = clean(raw), panel = null, back = null, ret = null;
if (doc) { const q = new URLSearchParams(location.search).get('ui'); if (OK.level.includes(q)) v.level = q; } // ?ui=full للتجربة

function apply() {
  if (!doc) return; const b = document.body, st = document.documentElement.style; b.dataset.ui = v.level; b.dataset.hand = v.hand; b.dataset.view = v.view; b.dataset.nums = { on: 1, sum: 'sum', off: 0 }[v.nums]; b.dataset.buzz = v.buzz ? 1 : 0; b.classList.toggle('calm', v.calm ?? quiet());
  setColors(v.palette); st.setProperty('--k', v.size); place();
}
function place() {
  const set = v.level === 'full' ? 'full' : 'clean', P = v.pos[set] || {}, B = v.btn[set] || {};
  for (const id of new Set([...MOVE.clean, ...MOVE.full])) {
    const e = document.getElementById(id); if (!e) continue; const mine = MOVE[set].includes(id), p = mine && P[id], b = mine && B[id]; e.style.translate = p ? `calc(var(--vh1)*${(p.x * 100).toFixed(2)}) calc(var(--vh1)*${(p.y * 100).toFixed(2)})` : '';
    if (b && b.s !== 1) e.style.setProperty('--ks', BTN_SIZE[b.s]); else e.style.removeProperty('--ks'); if (b && b.a !== 1) e.style.setProperty('--am', BTN_ALPHA[b.a]); else e.style.removeProperty('--am');
  }
}
const save = () => { try { const { btn, ...rest } = v; localStorage.setItem('dn-ui', JSON.stringify(rest)); localStorage.setItem('dn-ui-btn', JSON.stringify(btn)); } catch { } };

export const settings = {
  quality: null,   // { get(), set(q|null) }: main.js بيربطه بمنظّم الجودة (pc.pinned وpc.pin). من غيره صف «جودة الرسم» بيبان «تلقائي»
  get v() { return v; },
  get full() { return v.level === 'full'; },
  get calm() { return v.calm ?? quiet(); },
  set(k, x) { if (!(k in DEF) || v[k] === x) return; v = clean({ ...v, [k]: x }); save(); apply(); for (const f of fns.get(k) || []) try { f(v[k]); } catch (e) { console.error(e); } paint(); },
  on(k, fn) { if (!fns.has(k)) fns.set(k, new Set()); fns.get(k).add(fn); fn(v[k]); return () => fns.get(k).delete(fn); },
  open(onclose) { mount(); back = onclose || null; paint(); ret?.paint(); panel.hidden = false; panel.querySelector('.st-list').scrollTop = 0; },
  close() { if (!panel || panel.hidden) return; panel.hidden = true; const f = back; back = null; f?.(); },
  // «عدّل الأزرار» بتتقفل من برّه (تغيير شاشة، زرار رجوع): بتحفظ وتقفل من غير ما تفتح الإعدادات تاني. بترجّع true لو كانت مفتوحة
  endEdit() { if (!stopEdit) return false; stopEdit(true); return true; },
  edit, apply,
};

// ---------- الشاشة ----------
function mount() {
  if (panel) return; panel = document.getElementById('settings'); const list = panel.querySelector('.st-list'), more = document.getElementById('st-more'), add = e => list.insertBefore(e, more);
  for (const [k, title, opts, note] of ROWS) {
    const row = document.createElement('div'); row.className = 'st-row'; row.dataset.k = k; const id = 'st-' + k; row.innerHTML = `<div class="st-t"><b id="${id}"></b></div><div class="st-seg" role="radiogroup" aria-labelledby="${id}"></div>`; row.querySelector('b').textContent = title;
    if (note) { const s = document.createElement('small'); s.textContent = note; row.firstChild.append(s); }
    for (const [val, label, color] of opts) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.val = val; b.textContent = label; if (color) { const s = document.createElement('span'); for (const c of color) s.append(Object.assign(document.createElement('i'), { style: `background:rgb(${c.map(x => Math.round(x * 255)).join(' ')})` })); b.prepend(s); } b.onclick = () => { if (k === 'q') { settings.quality?.set(val === 'auto' ? null : +val); paint(); } else settings.set(k, val); }; row.lastChild.append(b); }
    if (k === 'view') row.id = 'view'; add(row);
  }
  ret = mountReticle(add);
  const mv = document.createElement('button'); mv.id = 'st-move'; mv.type = 'button'; mv.innerHTML = icon('move', 'ic'); mv.append('عدّل الأزرار: مكان وحجم وشفافية'); mv.onclick = () => { panel.hidden = true; edit(() => { panel.hidden = false; }); }; add(mv);
  // معامل القياس: في التطبيق بس (في الرابط السطر مش موجود خالص). كل صفحة فيها «رجوع للعبة»، والمكان (space.html) بيشتغل في التطبيق بس
  if (platform.app) {
    const labs = document.createElement('div'); labs.id = 'st-labs'; labs.innerHTML = '<div class="st-t"><b>معامل القياس</b><small>صفحات تجربة، مش جزء من اللعب</small></div><div class="st-seg"></div>';
    for (const [href, t] of [['torch.html', 'الكشّاف'], ['steps.html', 'الخطوات'], ['space.html', 'المكان']]) { const a = document.createElement('a'); a.href = href; a.textContent = t; labs.lastChild.append(a); }
    add(labs);
  }
  document.getElementById('st-close').onclick = () => settings.close(); for (const b of more?.querySelectorAll('button') || []) b.addEventListener('click', () => settings.close());
}
function paint() { if (!panel) return; for (const row of panel.querySelectorAll('.st-row')) { const k = row.dataset.k; if (k === 'torch') row.style.display = settings.torchOK?.() ? '' : 'none'; const cur = k === 'q' ? String(settings.quality?.get() ?? 'auto') : String(k === 'calm' ? settings.calm : v[k]); for (const b of row.lastChild.children) { const on = b.dataset.val === cur; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); } } }

// ---------- عدّل الأزرار ----------
// الزراير بتتسحب من مكانها، وماتخرجش برّه المساحة الآمنة. لمسة على زرار بتختاره: حجمه وشفافيته من الشريط. القوالب بترجّع الأماكن للأصل. كل اللمس هنا مابيوصلش للّعب.
let stopEdit = null;
function edit(done) {
  const hud = document.getElementById('hud'), bar = document.getElementById('editbar'), set = v.level === 'full' ? 'full' : 'clean', ids = MOVE[set], b = document.body; if (b.classList.contains('edit')) return;
  let g = null, pick = null; const pos = { ...(v.pos[set] || {}) }, btn = { ...(v.btn[set] || {}) }, cs = getComputedStyle(document.documentElement), safe = n => parseFloat(cs.getPropertyValue(n)) || 0, $ = id => document.getElementById(id);
  b.classList.add('edit'); bar.hidden = false;
  const cur = () => btn[pick] || { s: 1, a: 1 }, put = (id, o) => { if (o.s === 1 && o.a === 1) delete btn[id]; else btn[id] = o; };
  const paintBar = () => {
    $('ed-name').textContent = pick ? BTN_NAME[pick] : 'المس زرار'; for (const e of ids) $(e)?.classList.toggle('pick', e === pick);
    for (const seg of bar.querySelectorAll('[data-k]')) for (const x of seg.children) { x.disabled = !pick; const on = pick && String(cur()[seg.dataset.k]) === x.dataset.val; x.classList.toggle('on', !!on); x.setAttribute('aria-checked', !!on); }
    const all = ids.every(i => (btn[i]?.s ?? 1) === 1 && (btn[i]?.a ?? 1) === 1) && !Object.keys(pos).length; for (const x of bar.querySelectorAll('[data-t]')) { const t = TEMPLATES.find(t => t[0] === x.dataset.t); x.classList.toggle('on', ids.every(i => (btn[i]?.s ?? 1) === t[2] && (btn[i]?.a ?? 1) === t[3]) && !Object.keys(pos).length); } $('ed-reset').disabled = all;
  };
  const live = () => { v.pos[set] = pos; v.btn[set] = btn; place(); paintBar(); };
  const down = e => { e.stopPropagation(); const t = e.target.closest(ids.map(i => '#' + i).join()); if (!t) return; e.preventDefault(); pick = t.id; const r = t.getBoundingClientRect(), o = pos[t.id] || { x: 0, y: 0 }; g = { id: e.pointerId, t, x: e.clientX, y: e.clientY, o, l: safe('--l') + 4 - r.left, r: innerWidth - safe('--r') - 4 - r.right, u: safe('--t') + 4 - r.top, d: innerHeight - safe('--b') - 4 - r.bottom }; t.classList.add('drag'); paintBar(); };
  const move = e => { if (!g || e.pointerId !== g.id) return; e.stopPropagation(); const H = innerHeight, c = (x, a, z) => Math.max(a, Math.min(z, x)); pos[g.t.id] = { x: g.o.x + c(e.clientX - g.x, g.l, g.r) / H, y: g.o.y + c(e.clientY - g.y, g.u, g.d) / H }; live(); };
  const up = e => { if (!g || e.pointerId !== g.id) return; e.stopPropagation(); g.t.classList.remove('drag'); g = null; };
  const ev = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]]; for (const [n, f] of ev) hud.addEventListener(n, f, true);
  // أزرار الشريط: تتبني مرة واحدة وتتمسح مع الخروج
  const seg = (k, labels) => { const d = document.createElement('div'); d.className = 'st-seg'; d.dataset.k = k; d.setAttribute('role', 'radiogroup'); labels.forEach((t, i) => { const x = document.createElement('button'); x.type = 'button'; x.setAttribute('role', 'radio'); x.dataset.val = i; x.textContent = t; x.onclick = () => { if (pick) { put(pick, { ...cur(), [k]: i }); live(); } }; d.append(x); }); return d; };
  const tpl = $('ed-tpl'), one = $('ed-one'); tpl.replaceChildren(...TEMPLATES.map(([k, name, sz, al]) => { const x = document.createElement('button'); x.type = 'button'; x.dataset.t = k; x.className = 'glass round'; x.textContent = name; x.onclick = () => { for (const k in pos) delete pos[k]; for (const i of ids) put(i, { s: sz, a: al }); live(); }; return x; }), $('ed-reset'));
  one.replaceChildren(Object.assign(document.createElement('b'), { id: 'ed-name' }), seg('s', ['صغير', 'عادي', 'كبير']), seg('a', ['خفيف', 'عادي', 'واضح']));
  const end = quiet => { for (const [n, f] of ev) hud.removeEventListener(n, f, true); b.classList.remove('edit'); bar.hidden = true; for (const e of ids) $(e)?.classList.remove('pick'); v.pos[set] = pos; v.btn[set] = btn; save(); apply(); stopEdit = null; if (!quiet) done?.(); };
  $('ed-reset').onclick = () => { for (const k in pos) delete pos[k]; for (const k in btn) delete btn[k]; live(); }; $('ed-ok').onclick = () => end(); stopEdit = end; paintBar();
}
if (doc) apply();
