// التجهيز: سلاح أساسي، جانبي، معدّة، وحماية. الاختيار بيتحفظ على الجهاز، والشريط في الرئيسية واللوبي بيقرا منه.
//   loadout.v            { main, side, kit, vest, helmet }
//   loadout.set(k, x)    بيحفظ ويرسم وينده on
//   loadout.on(fn)       fn(v, k) دلوقتي (k=undefined) وكل ما حاجة تتغيّر
//   loadout.open(slot) / close()      بترجع للشاشة اللي اتفتحت منها
//   loadout.show(true)   رجعنا من اللعب: السلاح يرجع للعرض
//   loadout.go = شاشة => {}           main.js بيحط show   ·   loadout.onpick = () => {}  صوت الاختيار
// السلاح الـ3D: loadout.onshow(id) بتتنده لما لازم يتغيّر، وarrived(id) لما يوصل. spot() مكانه على الشاشة، أو null = ماترسمش (بنرسم خياله).
// كل الأرقام من weapons.js وgear.js ونفس دالة الحكم (absorb)، مفيش رقم توازن هنا.
import { WEAPONS, byId, SIDEARM, BARS, bars, damage } from '../weapons.js';
import { FRAG, SMOKE, FLASH, KITS, VESTS, STOCK } from '../gear.js';
import { absorb } from '../rules/referee.js';
import { bodySVG, gunSVG, icon } from './icons.js';
import { settings } from './settings.js';

const $ = id => document.getElementById(id), body = document.body, MAINS = WEAPONS.filter(w => !w.side), SIDES = WEAPONS.filter(w => w.side), SLOTS = ['main', 'side', 'kit', 'vest'], BIG = 1.25;   // gun.js بيسيب هامش حوالين السلاح، فالمكان بيتكبّر بيه
const store = { get: k => { try { return localStorage.getItem('dn-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('dn-' + k, v); } catch { } } };
// سطر واحد: السلاح ده بتاع إيه
const FOR = { kaser: 'بتاع كل حاجة: ثابت على القريب والمتوسط.', dabbour: 'للقريب: أسرع رش، وكل ما تبعد بيضعف.', hoga: 'للأوض والزوايا: قرّب واضرب.', saqr: 'للبعيد: كل طلقة بحسابها.', gabbar: 'خزنة كبيرة ونَفَس طويل، بس تقيل وبيسخن.', ladgha: 'في جنبك دايمًا: بتطلعه أسرع ما تعمّر.' };
const KIT = { smoke: SMOKE, flash: FLASH }, sec = ms => +(ms / 1000).toFixed(1) + ' ث';
// بعد كام طلقة الخصم يقع (100 دم ودرع sh) من قريب، ولو كل الرش صاب
export function killShots(w, zone = 'body', sh = 50) { const q = { hp: 100, sh }, d = damage(w, zone, 0, w.pellets || 1); let n = 0; while (q.hp > 0 && n < 99) { n++; absorb(q, d, w.shieldK); } return n; }
export const shotsWord = n => n === 1 ? 'طلقة' : n === 2 ? 'طلقتين' : `${n} ${n > 10 ? 'طلقة' : 'طلقات'}`;

const wear = (() => { try { return JSON.parse(store.get('wear')) || {}; } catch { return {}; } })(), g0 = store.get('gun');
const v = { main: byId[g0] && !byId[g0].side ? g0 : 'kaser', side: SIDEARM, kit: settings.v.kit, vest: Object.hasOwn(VESTS, wear.vest) ? wear.vest : 'mid', helmet: wear.helmet !== false };
const OK = { main: x => MAINS.some(w => w.id === x), side: x => SIDES.some(w => w.id === x), kit: x => KITS.includes(x), vest: x => Object.hasOwn(VESTS, x), helmet: x => typeof x === 'boolean' };
const fns = new Set(), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }, html = (e, s) => { e.insertAdjacentHTML('afterbegin', s); return e; };
let slot = 'main', from = 'home', want = '', have = '', rect = null, dirty = true;

const NAME = { main: () => byId[v.main].name, side: () => byId[v.side].name, kit: () => KIT[v.kit].name, vest: () => VESTS[v.vest].name };
const PIC = { main: () => gunSVG(v.main), side: () => gunSVG(v.side), kit: () => icon(v.kit), vest: () => icon('vest') + (v.helmet ? icon('helmet') : '') };

export const loadout = {
  go: n => { body.dataset.screen = n; }, onpick: null, onshow: null, get v() { return v; }, get slot() { return slot; },
  on(fn) { fns.add(fn); fn(v); return () => fns.delete(fn); },
  set(k, x) { if (!OK[k]?.(x) || v[k] === x) return; v[k] = x; if (k === 'main') store.set('gun', x); else if (k === 'kit') settings.set('kit', x); else if (k !== 'side') store.set('wear', JSON.stringify({ vest: v.vest, helmet: v.helmet })); paint(); for (const f of fns) f(v, k); },
  open(s = 'main') { if (body.dataset.screen !== 'loadout') from = body.dataset.screen; tab(s); this.go('loadout'); show(); $('ld-ok').focus({ preventScroll: true }); },
  close() { this.go(from); show(); },
  // ---------- السلاح الـ3D ----------
  show, arrived(id) { if (id !== want) return; have = id; dirty = true; body.classList.add('gun3d'); },
  spot() {
    const s = body.dataset.screen; if (have !== want || s !== 'home' && (s !== 'loadout' || slot === 'kit' || slot === 'vest')) return null;
    if (dirty) { const r = $(s === 'home' ? 'show' : 'ld-stage').getBoundingClientRect(); dirty = false; const w = Math.max(r.width, Math.min(r.width * BIG, innerWidth)), h = r.height * BIG; rect = r.width > 20 && r.height > 20 ? { x: r.x - (w - r.width) / 2, y: r.y - (h - r.height) / 2, w, h } : null; } return rect;
  },
};
// السلاح اللي المفروض يبان دلوقتي: الأساسي، أو الجانبي لو فاتحين خانته
function show(force) { const id = body.dataset.screen === 'loadout' && slot === 'side' ? v.side : v.main; dirty = true; for (const i of ['show', 'ld-stage']) $(i).querySelector('.gi use')?.setAttribute('href', '#gi-' + id); if (id === want && !force) return; want = id; have = ''; body.classList.remove('gun3d'); loadout.onshow?.(id); }

// ---------- الرسم ----------
function strip(root) { for (const b of root.querySelectorAll('[data-slot]')) { const k = b.dataset.slot; b.querySelector('i').innerHTML = PIC[k](); b.querySelector('b').textContent = NAME[k](); } }
function tab(s) { slot = SLOTS.includes(s) ? s : 'main'; $('loadout').dataset.slot = slot; paint(); dirty = true; if (body.dataset.screen === 'loadout') show(); }
const pickBtn = (on, pic, name, fn, sw) => { const b = el('button', on ? 'on' : ''); b.type = 'button'; b.setAttribute('role', sw ? 'switch' : 'radio'); b.setAttribute('aria-checked', on); html(b, pic); b.append(el('span', '', name)); b.onclick = () => { fn(); loadout.onpick?.(); }; return b; };
const cell = (k, val, cls) => { const d = el('div', cls); d.append(el('dt', '', k), el('dd', '', val)); return d; };
function paint() {
  for (const id of ['strip', 'lb-kit', 'ld-tabs']) if ($(id)) strip($(id)); const card = $('ld-card'), pick = $('ld-pick'), big = $('ld-big'); if (!card) return;
  for (const b of $('ld-tabs').children) { const on = b.dataset.slot === slot; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }
  const C = [], head = (n, sub, line) => { const h = el('div', 'ld-h'); h.append(el('h3', '', n), el('span', '', sub)); C.push(h, el('p', '', line)); }, nums = (...c) => { const d = el('dl', 'ld-n'); d.append(...c); C.push(d); }, note = t => C.push(el('p', 'ld-note', t));
  if (slot === 'main' || slot === 'side') {
    const w = byId[v[slot]], B = bars(w), dl = el('dl', 'ld-b'); head(w.name, w.cls, FOR[w.id] || '');
    BARS.forEach((t, i) => { const d = el('div'), dd = el('dd'), f = el('i'); f.style.width = B[i] + '%'; dd.append(f); dd.setAttribute('aria-label', B[i] + ' من 100'); d.append(el('dt', '', t), dd); dl.append(d); }); C.push(dl);
    nums(cell('في الجسم', shotsWord(killShots(w)), 'k'), cell('في الراس', shotsWord(killShots(w, 'head')), 'k'), cell('الخزنة', w.mag), cell('التعمير', w.reload + ' ث')); C.push(el('small', 'ld-k', `بيخلّص بعد كام طلقة من قريب، ودرعه كامل. القوة كاملة لحد ${w.fall[0]} متر.`));
    pick.replaceChildren(...(slot === 'main' ? MAINS : SIDES).map(x => pickBtn(x.id === w.id, gunSVG(x.id), x.name, () => loadout.set(slot, x.id))));
  } else if (slot === 'kit') {
    const s = v.kit === 'smoke', n = STOCK.duel[v.kit]; head(KIT[v.kit].name, 'معدّة', s ? 'سحابة حواليك: محدش يقدر يضربك وإنت جواها، ولو ضربت بتروح.' : 'بيعمي اللي قريب منه لحظة. ارميه وادخل.');
    nums(cell('العدد', n === 1 ? 'واحدة' : n), s ? cell('المدة', sec(SMOKE.ms)) : cell('بيعمي', sec(FLASH.ms)), ...(s ? [] : [cell('المدى', FLASH.r + ' م')])); C.push(el('p', 'ld-also', `ومعاك دايمًا قنبلة انفجار: ${FRAG.dmg} ضرر في النص، لحد ${FRAG.r} متر.`)); if (!s) note('دلوقتي بيأثر في التدريب بس. في الماتش مع تحديث الغرف الجاي.');
    big.innerHTML = icon(v.kit); pick.replaceChildren(...KITS.map(k => pickBtn(k === v.kit, icon(k), KIT[k].name, () => loadout.set('kit', k))));
  } else {
    const x = VESTS[v.vest], pc = (k, up, dn) => k === 1 ? 'عادي' : `${k < 1 ? up : dn} ${Math.round(Math.abs(k - 1) * 100)}%`; head('سترة ' + x.name, 'حماية', v.vest === 'light' ? 'خفيفة على إيدك، بس بتستحمل أقل.' : v.vest === 'mid' ? 'نص ونص: درع كويس من غير تمن.' : 'بتستحمل أكتر، وسلاحك بيبقى أبطأ.');
    nums(cell('الدرع', x.sh, 'k'), cell('التصويب', pc(x.ads, 'أسرع', 'أبطأ')), cell('التمايل', pc(x.sway, 'أقل', 'أكتر')), cell('الخوذة', v.helmet ? 'لابسها' : 'من غير')); C.push(el('p', 'ld-also', 'الخوذة بتمتص أول ضربة راس وبتطير.')); note('الحماية هتشتغل في الماتش مع تحديث الغرف الجاي. لحد ساعتها الكل درعه 50، واختيارك محفوظ.');
    big.innerHTML = bodySVG('fig v-' + v.vest + (v.helmet ? ' hm' : '')); pick.replaceChildren(...Object.entries(VESTS).map(([k, o]) => pickBtn(k === v.vest, icon('vest'), o.name, () => loadout.set('vest', k))), pickBtn(v.helmet, icon('helmet'), 'خوذة', () => loadout.set('helmet', !v.helmet), true));
  }
  card.replaceChildren(...C);
}

if ($('loadout')) {
  for (const id of ['strip', 'lb-kit', 'ld-tabs']) $(id)?.addEventListener('click', e => { const b = e.target.closest('[data-slot]'); if (!b) return; loadout.onpick?.(); if (id === 'ld-tabs') tab(b.dataset.slot); else loadout.open(b.dataset.slot); });
  $('show').addEventListener('click', () => { loadout.onpick?.(); loadout.open('main'); }); $('ld-ok').addEventListener('click', () => loadout.close());
  settings.on('kit', k => { if (v.kit !== k) { v.kit = k; paint(); } }); paint();
  // المكان بيتقاس مرة بعد أي تغيير في الترتيب، مش كل فريم
  new ResizeObserver(() => { dirty = true; }).observe($('show')); new ResizeObserver(() => { dirty = true; }).observe($('ld-stage')); addEventListener('resize', () => { dirty = true; });
  new MutationObserver(() => { dirty = true; }).observe(body, { attributes: true, attributeFilter: ['data-screen'] });
}
