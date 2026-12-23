// التجهيز: سلاح أساسي، جانبي، معدّة، وحماية. الاختيار بيتحفظ على الجهاز، والشريط في الرئيسية واللوبي بيقرا منه.
//   loadout.v            { main, side, kit, vest, helmet }
//   loadout.set(k, x)    بيحفظ ويرسم وينده on
//   loadout.on(fn)       fn(v, k) دلوقتي (k=undefined) وكل ما حاجة تتغيّر
//   loadout.open(slot) / close()      بترجع للشاشة اللي اتفتحت منها
//   loadout.show(true)   رجعنا من اللعب: السلاح يرجع للعرض
//   loadout.go = شاشة => {}           main.js بيحط show   ·   loadout.onpick = () => {}  صوت الاختيار
// السلاح الـ3D (js/ui/armory.js): loadout.onshow(id, dir) بتتنده لما لازم يتغيّر، وarrived(id) لما يوصل. stage() = { room, gun } للرسم، أو null برّه القوايم. وglide(dir) ناحية الدخول.
// كل الأرقام من weapons.js وgear.js ونفس دالة الحكم، مفيش رقم توازن ولا اسم سلاح هنا. الأعمدة وسطر «أحسن في إيه» من gunstats.js.
import { WEAPONS, byId, SIDEARM } from '../weapons.js';
import { FRAG, SMOKE, FLASH, KITS, VESTS, STOCK } from '../gear.js';
import { RARE } from '../rules/slots.js';
import { gunSVG, icon } from './icons.js';
import { settings } from './settings.js';
import { kill, line, stats } from './gunstats.js';
import { hall, spotOf } from './hall.js';

const $ = id => document.getElementById(id), body = document.body, MAINS = WEAPONS.filter(w => !w.side), SIDES = WEAPONS.filter(w => w.side), SLOTS = ['main', 'side', 'kit', 'vest'];
const store = { get: k => { try { return localStorage.getItem('dn-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('dn-' + k, v); } catch { } } };
// صور السلاح مترسومة من الموديلات نفسها مرة واحدة (tools/ui/thumbs.mjs). لو الصورة ماوصلتش: الخيال المرسوم
const base = new URL('../../assets/ui/', import.meta.url);
export function gunPic(id) { const i = new Image(); i.className = 'gp'; i.alt = ''; i.decoding = 'async'; i.draggable = false; i.onerror = () => { if (byId[id]) i.outerHTML = gunSVG(id); else i.remove(); }; i.src = new URL(`gun-${id}.webp`, base).href; return i; }
const gearPic = (name, back) => { const i = new Image(); i.className = 'gr'; i.alt = ''; i.decoding = 'async'; i.draggable = false; i.onerror = () => { i.outerHTML = back; }; i.src = new URL(name + '.webp', base).href; return i; }, kitPic = k => gearPic('kit-' + k, icon(k)), vestPic = (k, h) => gearPic(`vest-${k}${h ? '-h' : ''}`, icon('vest'));
const KIT = { smoke: SMOKE, flash: FLASH }, sec = ms => +(ms / 1000).toFixed(1) + ' ث';
// بعد كام طلقة الخصم يقع (100 دم ودرع sh) من قريب، ولو كل الرش صاب
export const killShots = (w, zone = 'body', sh = 50) => kill(w, zone, 0, sh).shots;
export const shotsWord = n => n === 1 ? 'طلقة' : n === 2 ? 'طلقتين' : `${n} ${n > 10 ? 'طلقة' : 'طلقات'}`;

const wear = (() => { try { const o = JSON.parse(store.get('wear')); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } })(), g0 = store.get('gun');
const v = { main: g0 && Object.hasOwn(byId, g0) && !byId[g0].side ? g0 : 'kaser', side: SIDEARM, kit: settings.v.kit, vest: Object.hasOwn(VESTS, wear.vest) ? wear.vest : 'mid', helmet: wear.helmet !== false };
const OK = { main: x => MAINS.some(w => w.id === x), side: x => SIDES.some(w => w.id === x), kit: x => KITS.includes(x), vest: x => Object.hasOwn(VESTS, x), helmet: x => typeof x === 'boolean' };
const fns = new Set(), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }, html = (e, s) => { e.insertAdjacentHTML('afterbegin', s); return e; };
let slot = 'main', from = 'home', want = '', have = '', glide = -1, guns = null;

const NAME = { main: () => byId[v.main].name, side: () => byId[v.side].name, kit: () => KIT[v.kit].name, vest: () => VESTS[v.vest].name };
const PIC = { main: () => [gunPic(v.main)], side: () => [gunPic(v.side)], kit: () => [kitPic(v.kit)], vest: () => [vestPic(v.vest, v.helmet)] };
const ROOM = { home: 'home', loadout: 'loadout' }, HALL = { ...ROOM, lobby: 'lobby' }, ROW = [...MAINS, ...SIDES], isGun = () => slot === 'main' || slot === 'side';

export const loadout = {
  go: n => { body.dataset.screen = n; }, onpick: null, onshow: null, get v() { return v; }, get slot() { return slot; },
  on(fn) { fns.add(fn); fn(v); return () => fns.delete(fn); },
  set(k, x) { if (!OK[k]?.(x) || v[k] === x) return; const was = v.main; v[k] = x; if (k === 'main') { glide = ROW.indexOf(byId[x]) > ROW.indexOf(byId[was]) ? -1 : 1; store.set('gun', x); } else if (k === 'kit') settings.set('kit', x); else if (k !== 'side') store.set('wear', JSON.stringify({ vest: v.vest, helmet: v.helmet })); paint(); if (k === 'main') show(); for (const f of fns) f(v, k); },
  open(s = 'main') { if (body.dataset.screen !== 'loadout') from = body.dataset.screen; tab(s); this.go('loadout'); show(); $('ld-ok').focus({ preventScroll: true }); },
  close() { this.go(from); show(); },
  // السلاح اللي بعده أو اللي قبله (السهمين، والسحب على اللوحة). المسدس معاك دايمًا، فبيتعرض من غير ما يغيّر سلاحك الأساسي
  step(d) { const i = (ROW.indexOf(byId[v[isGun() ? slot : 'main']]) + d + ROW.length) % ROW.length; glide = -d; view(ROW[i], -d); },
  // ---------- السلاح الـ3D ----------
  show, arrived(id) { if (id !== want) return; have = id; body.classList.add('gun3d'); },
  stage: () => { const room = ROOM[body.dataset.screen]; return room ? { room, gun: room === 'home' || isGun() } : null; },
};
// السلاح اللي المفروض يبان دلوقتي: الأساسي، أو الجانبي لو فاتحين كارته
function show(force) { if (!ROOM[body.dataset.screen]) { want = have = ''; body.classList.remove('gun3d'); return; } const id = body.dataset.screen === 'loadout' && slot === 'side' ? v.side : v.main; if (id === want && !force) return; want = id; have = ''; body.classList.remove('gun3d'); for (const e of document.querySelectorAll('.ghost')) e.replaceChildren(gunPic(id)); loadout.onshow?.(id, glide); }
function view(w, g) { const s = w.side ? 'side' : 'main'; if (slot !== s) { slot = s; $('loadout').dataset.slot = s; if (w.side || v.main === w.id) { glide = g ?? (w.side ? -1 : 1); paint(); show(); return; } } if (w.side) return; loadout.set('main', w.id); }
// مكان السلاح من الصورة (hall.js): الخيال اللي بيبان لحد ما الموديل يوصل بيقف في نفس المكان
// مكان لمس السلاح والمجسّم: من فوق لحد اللوحة بالظبط (ارتفاعها بيتغيّر حسب الكلام)
function room3d() { const st = $('ld-stage'), c = $('ld-card'), b = $('ld-big'); if (!c.offsetHeight) return; const h = c.offsetTop - st.offsetTop - 3; st.style.height = h + 'px'; const s = spotOf('loadout', innerWidth, innerHeight), low = Math.min(st.offsetTop + h, s.floor + 6); Object.assign(b.style, { left: s.cx + 'px', top: st.offsetTop + 'px', height: low - st.offsetTop + 'px' }); }
function place() { for (const k in ROOM) { const e = $(k)?.querySelector('.ghost'), s = spotOf(k, innerWidth, innerHeight); if (e) Object.assign(e.style, { left: s.cx + 'px', top: s.cy + 'px', width: s.w * .9 + 'px' }); } room3d(); }

// ---------- الرسم ----------
const long = (e, n) => e.classList.toggle('long', n.length > 7);   // الأسامي الطويلة (Pump Shotgun): أصغر وعلى سطرين، ومابتتقطعش
const put = (e, pic) => typeof pic === 'string' ? e.innerHTML = pic : e.replaceChildren(...pic);
function strip(root) { for (const b of root.querySelectorAll('[data-slot]')) { const k = b.dataset.slot, n = NAME[k](), key = k + v[k] + v.helmet; if (b.dataset.k === key && b.querySelector('b').textContent === n) continue; b.dataset.k = key; put(b.querySelector('i'), PIC[k]()); { const e = b.querySelector('b'); e.textContent = n; long(e, n); } } for (const e of root.querySelectorAll('[data-kind]')) e.textContent = byId[v.main].kind; }
function tab(s) { slot = SLOTS.includes(s) ? s : 'main'; $('loadout').dataset.slot = slot; paint(); if (body.dataset.screen === 'loadout') show(); }
const pickBtn = (on, pic, name, fn, sw) => { const b = el('button', on ? 'on' : ''); b.type = 'button'; b.setAttribute('role', sw ? 'switch' : 'radio'); b.setAttribute('aria-checked', on); if (typeof pic === 'string') html(b, pic); else b.append(pic); b.append(el('span', '', name)); b.onclick = () => { fn(); loadout.onpick?.(); }; return b; };
const cell = (k, val, cls) => { const d = el('div', cls); d.append(el('dt', '', k), el('dd', '', val)); return d; };

// لوحة السلاح بتتبني مرة، وبعدها الأعمدة بتتحرك من أرقام السلاح اللي كان للجديد: الزيادة أخضر والنقص أحمر لحظة
const card3d = (() => {
  let was = null, t = 0; const rows = {};
  const build = w => {
    const h = el('div', 'ld-h'), g = el('div', 'ld-g'); rows.tag = el('span', 'tag'); rows.name = el('h3'); rows.line = el('p'); rows.kill = el('small', 'ld-k'); { const i = el('div', 'ld-i'); i.append(rows.name, rows.line, rows.kill); h.append(rows.tag, i); } const dl = el('dl', 'ld-b');
    for (const s of stats(w)) { const d = el('div'), dd = el('dd'), bar = el('span', 'bar'), fill = el('i'), gap = el('u'), n = el('b'), r = el('small'); bar.append(fill, gap); dd.append(bar, n, r); d.append(el('dt', '', s.label), dd); dl.append(d); rows[s.key] = { d, dd, fill, gap, n, r }; } g.append(dl); return [h, g];
  }; let parts = null;
  return w => {
    parts ||= build(w); rows.tag.textContent = w.kind; rows.name.textContent = w.name; { const [a, b] = line(w); rows.line.replaceChildren(a); if (b) rows.line.append(el('u', '', '، و' + b)); } { const a = shotsWord(killShots(w)), b = shotsWord(killShots(w, 'head')); rows.kill.textContent = a === b ? `من قريب: ${a}، في الجسم أو الراس` : `من قريب: ${a} في الجسم، أو ${b} في الراس`; }
    const now = stats(w), old = was && was !== w ? stats(was) : null; was = w; clearTimeout(t);
    now.forEach((s, i) => {
      const o = rows[s.key], a = old ? old[i].v : s.v, d = s.v - a; o.fill.style.transform = `scaleX(${s.v / 100})`; o.n.textContent = s.v; o.r.textContent = s.raw; o.dd.setAttribute('aria-label', `${s.v} من 100، ${s.raw}`); o.d.classList.remove('up', 'dn');
      o.gap.style.insetInlineStart = Math.min(a, s.v) + '%'; o.gap.style.width = Math.abs(d) + '%'; if (d) { void o.d.offsetWidth; o.d.classList.add(d > 0 ? 'up' : 'dn'); }
    });
    if (old) t = setTimeout(() => { for (const s of now) rows[s.key].d.classList.remove('up', 'dn'); }, 1300); return parts;
  };
})();

function paint() {
  for (const id of ['strip', 'lb-kit', 'ld-tabs']) if ($(id)) strip($(id)); const card = $('ld-card'), pick = $('ld-pick'), big = $('ld-big'); if (!card) return;
  for (const b of $('ld-tabs').children) { const on = b.dataset.slot === slot || b.dataset.slot === 'main' && slot === 'side'; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }
  const C = [], head = (n, sub, line, note) => { const h = el('div', 'ld-h'), i = el('div', 'ld-i'); i.append(el('h3', '', n), el('p', '', line), el('small', 'ld-k', note)); h.append(el('span', 'tag', sub), i); C.push(h); }, body2 = (...c) => { const g = el('div', 'ld-g'), d = el('dl', 'ld-n'); d.append(...c); g.append(d); C.push(g); };
  if (isGun()) {
    const w = byId[v[slot]]; C.push(...card3d(w)); big.replaceChildren();
    if (!guns) {   // الصف بيتبني مرة: التقليب مابيحمّلش الصور تاني
      guns = ROW.map(x => { const b = pickBtn(false, gunPic(x.id), x.name, () => view(x)); b.dataset.gun = x.id; b.firstChild.loading = 'lazy'; return b; });
      for (const id of RARE) { const d = el('div', 'lk'), n = byId[id]?.name; d.dataset.gun = id; const i = gunPic(id); i.loading = 'lazy'; d.append(i, html(el('span', '', 'من اللوت'), icon('lock'))); d.setAttribute('role', 'img'); d.setAttribute('aria-label', `${n || 'سلاح نادر'}: مقفول، من اللوت`); guns.push(d); }
    }
    if (pick.firstChild !== guns[0]) pick.replaceChildren(...guns); for (const b of guns) if (b.type) { const on = b.dataset.gun === w.id, x = byId[b.dataset.gun]; b.classList.toggle('on', on); b.classList.toggle('mine', b.dataset.gun === v.main); b.setAttribute('aria-checked', on); b.lastChild.textContent = x.name; long(b.lastChild, x.name); }
  } else if (slot === 'kit') {
    const s = v.kit === 'smoke', n = STOCK.duel[v.kit]; head(KIT[v.kit].name, 'القنبلة', s ? 'سحابة حواليك: محدش يضربك وإنت جواها' : 'بيعمي اللي قريب منه لحظة: ارميه وادخل', `${s ? 'لو ضربت من جواها بتروح. ' : ''}ومعاك دايمًا قنبلة انفجار: ${FRAG.dmg} ضرر في النص، لحد ${FRAG.r} متر.`);
    body2(cell('العدد', n === 1 ? 'واحدة' : n, 'k'), s ? cell('المدة', sec(SMOKE.ms)) : cell('بيعمي', sec(FLASH.ms)), ...(s ? [] : [cell('المدى', FLASH.r + ' م')]));
    put(big, [kitPic(v.kit)]); pick.replaceChildren(...KITS.map(k => pickBtn(k === v.kit, kitPic(k), KIT[k].name, () => loadout.set('kit', k))));
  } else {
    const x = VESTS[v.vest], pc = (k, up, dn) => k === 1 ? 'عادي' : `${k < 1 ? up : dn} ${Math.round(Math.abs(k - 1) * 100)}%`; head('سترة ' + x.name, 'الحماية', v.vest === 'light' ? 'خفيفة على إيدك، بس بتستحمل أقل' : v.vest === 'mid' ? 'درع كويس من غير تمن' : 'بتستحمل أكتر، وسلاحك بيبقى أبطأ', 'الخوذة بتمتص أول ضربة راس وبتطير. لو غيّرت في نص الماتش، الجديد بيتلبس لما ترجع.');
    body2(cell('الدرع', x.sh, 'k'), cell('التصويب', pc(x.ads, 'أسرع', 'أبطأ')), cell('التمايل', pc(x.sway, 'أقل', 'أكتر')), cell('الخوذة', v.helmet ? 'لابسها' : 'من غير'));
    put(big, [vestPic(v.vest, v.helmet)]); pick.replaceChildren(...Object.entries(VESTS).map(([k, o]) => pickBtn(k === v.vest, vestPic(k), o.name, () => loadout.set('vest', k))), pickBtn(v.helmet, icon('helmet'), 'خوذة', () => loadout.set('helmet', !v.helmet), true));
  }
  if (card.firstChild !== C[0]) card.replaceChildren(...C); room3d();
}

if ($('loadout')) {
  // كارت الحماية أو القنبلة وهو مفتوح: لمسة تانية بترجّع للسلاح
  for (const id of ['strip', 'lb-kit', 'ld-tabs']) $(id)?.addEventListener('click', e => { const b = e.target.closest('[data-slot]'); if (!b) return; loadout.onpick?.(); const s = b.dataset.slot; if (id === 'ld-tabs') tab(s === slot && s !== 'main' ? 'main' : s); else loadout.open(s); });
  $('show').addEventListener('click', () => { loadout.onpick?.(); loadout.open('main'); }); $('ld-ok').addEventListener('click', () => { loadout.onpick?.(); loadout.close(); });
  $('ld-back').innerHTML = icon('back'); $('ld-next').innerHTML = icon('next'); $('ld-prev').innerHTML = icon('back'); $('ld-back').addEventListener('click', () => isGun() ? loadout.close() : tab('main'));
  for (const [id, d] of [['ld-next', 1], ['ld-prev', -1]]) $(id).addEventListener('click', () => { loadout.onpick?.(); loadout.step(d); });
  // سحب على لوحة الأرقام بيقلّب السلاح (السحب على السلاح نفسه بيلفّه)
  let x0 = null; $('ld-card').addEventListener('pointerdown', e => { x0 = isGun() ? e.clientX : null; }); addEventListener('pointerup', e => { if (x0 == null) return; const d = e.clientX - x0; x0 = null; if (Math.abs(d) > 44) { loadout.onpick?.(); loadout.step(d > 0 ? 1 : -1); } }); addEventListener('pointercancel', () => { x0 = null; });
  settings.on('kit', k => { if (v.kit !== k) { v.kit = k; paint(); } }); paint(); place(); addEventListener('resize', place);
  const room = () => { hall.go(HALL[body.dataset.screen] || null); show(); room3d(); }; new MutationObserver(room).observe(body, { attributes: true, attributeFilter: ['data-screen'] }); hall.go(HALL[body.dataset.screen] || null);
}
