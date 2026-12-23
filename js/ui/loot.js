// واجهة الإنزال (PLAY_PLAN 5.1 و5.4): كبسولة واحدة تحت كبسولة الوقت، فيها سهم الاتجاه وعدد الخطوات الفاضلة، وشريط الفتح، والقوة المؤقتة.
// بتتحمّل من main.js بس لما rules.loot شغّال (import ديناميكي)، ومعاها css/loot.css. اللوت مقفول = ولا عنصر ولا ستايل ولا كود.
//   lootUI.bind(loot, io)   loot من js/loot/drop.js. io: { feed(t), toast(t, ms), name(id), can() (حي والماتش شغّال), aim (درجات التثبيت), cone (درجات المشي) }
//   lootUI.frame(now)       كل فريم: بيقرا الحالة من loot مباشرة (من غير view() ومن غير objects جديدة)، ويكتب transform وopacity بس، والكلام لما يتغيّر
//   lootUI.duck(ms)         البانر الكبير طالع: الكبسولة تستخبى تحته المدة دي (Infinity = لحد duck(0))
//   lootUI.clear()          آخر الماتش أو الخروج
// الكلام قصير ومن غير أسامي: الكبسولة لازم تفضل بين سطور الأحداث وشمال الشاشة على 568×320 من غير قص.
// مفيش حاجة على جسم حد: السهم والخطوات والشريط على الشاشة بس، والصندوق نفسه في js/fx/loot.js. النص اللي تحت من الشاشة فاضي (الكاميرا ظاهرة وإنت ماشي).
// الحركة: transform وopacity بس، ومن غير وميض. «وميض أقل» و«حركة أقل» بيقفلوا الهزّة ونبضة أول إنزال (css/loot.css).
import { icon } from './icons.js';
import { byId } from '../weapons.js';
import { VERSION } from './version.js';

const $ = id => document.getElementById(id), el = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
const turn = (a, b) => ((a - b) % 360 + 540) % 360 - 180;
export const TIER = { common: 'عادي', rare: 'نادر', epic: 'أسطوري' };
export const GIFT = { ammo: 'ذخيرة', plate: 'صفيحة درع', med: 'إسعاف', nades: 'قنابل', double: 'ضرر مضاعف', scout: 'كشّاف', mask: 'تمويه' };
export const giftName = w => GIFT[w] || byId[w]?.name || 'حاجة';
// الخطوات بالعربي: 1 خطوة، 2 خطوتين، 3..10 خطوات، 11+ خطوة
export const stepWord = n => n === 1 ? 'خطوة' : n === 2 ? 'خطوتين' : n >= 3 && n <= 10 ? 'خطوات' : 'خطوة';
// سبب وقوف الفتح (why من js/loot/drop.js)
export const WHY = { hit: 'اتضربت، وقف', shot: 'ضربت، وقف', away: 'النت قطع', stop: 'سبته', far: 'لسه ماوصلتش', fast: 'استنى ثانية', taken: 'حد سبقك', gone: 'الصندوق راح' };   // قصيرة: جنب «وصلت» على 568
const MSG_MS = 1800, END_MS = 2600, FIRST_MS = 3200;

let L = null, io = null, box = null, ar = null, nEl = null, tEl = null, kEl = null, bar = null, go = null, css = null, tag = null, tagN = null, tagW = null;
// اللي اتكتب آخر مرة، عشان الـDOM يتلمس لما حاجة تتغيّر بس
const WAS = { s: '', n: -2, t: null, k: null, deg: 1e9, open: -1, on: false, duck: false, tier: '', off: undefined, go: false, tag: false, tagN: -1, tagX: -1e9, tagY: -1e9, tagL: false, tagT: '' }, was = { ...WAS };
const st = { msg: '', msgUntil: 0, end: '', endUntil: 0, other: '', power: null, powerAt: 0, powerMs: 0, duckUntil: 0, first: 0, holding: false };

function mount() {
  if (box) return true; const top = $('top'); if (!top) return false;
  if (!css) { css = document.createElement('link'); css.rel = 'stylesheet'; css.href = `css/loot.css?v=${VERSION}`; document.head.append(css); }
  box = el('div'); box.id = 'lt'; box.className = 'glass strong round'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite');
  ar = el('i', 'lt-ar'); ar.innerHTML = icon('arrow'); ar.setAttribute('aria-hidden', 'true'); nEl = el('b', 'lt-n'); tEl = el('span', 'lt-t'); kEl = el('small', 'lt-k'); bar = el('u', 'lt-bar'); bar.append(el('i')); bar.setAttribute('aria-hidden', 'true');
  go = el('button', 'lt-go'); go.type = 'button'; go.id = 'lt-go'; go.textContent = 'استمر هنا: افتح'; go.hidden = true;
  // من غير بوصلة: الفتح بزرار مستمر بدل تثبيت العلامة. بيقف لما الصباع يترفع
  const up = e => { if (!st.holding) return; st.holding = false; L?.hold(false); go.classList.remove('down'); };
  go.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!L || !io?.can()) return; st.holding = true; go.classList.add('down'); L.hold(true); try { go.setPointerCapture(e.pointerId); } catch { } });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) go.addEventListener(k, up);
  box.append(ar, nEl, tEl, kEl, bar, go); top.append(box);
  // العدّاد اللي جنب الصندوق: رقم كبير بيتحرك مع مكانه المترسوم على الشاشة (transform بس). الكبسولة فوق بتفضل زي ما هي
  tag = el('div'); tag.id = 'lt-tag'; tag.setAttribute('aria-hidden', 'true'); tagN = el('b'); tagW = el('span'); tag.append(tagN, tagW); ($('hud') || top).append(tag); return true;
}
const T = (e, s) => { if (e.textContent !== s) e.textContent = s; };
function say(n, t, k) { if (n !== was.n) { was.n = n; T(nEl, n < 0 ? '' : String(n)); nEl.hidden = n < 0; } if (t !== was.t) { was.t = t; T(tEl, t); } if (k !== was.k) { was.k = k; T(kEl, k); kEl.hidden = !k; } }

export const lootUI = {
  bind(loot, o) {
    io = o; if (L === loot) return; L = loot; mount();
    loot.on('drop', e => { if (L !== loot) return; st.end = ''; st.other = ''; st.msg = ''; const t = TIER[e.tier] || TIER.common; io.feed(`صندوق ${t} نزل`); if (e.first) { st.first = performance.now() + FIRST_MS; io.toast('صندوق نزل. امشي وبص حواليك، مش في الشاشة بس', 3800); } });
    loot.on('open', e => {
      if (L !== loot) return; const now = performance.now();
      if (!e.mine) { st.other = e.on ? 'x' : ''; if (e.on) io.feed(io.name(e.by) + ' بيفتح الصندوق'); return; }
      if (!e.on && e.why && e.why !== 'stop' && e.why !== 'taken' && e.why !== 'gone') { st.msg = WHY[e.why] || ''; st.msgUntil = now + MSG_MS; }
      if (e.on) st.msg = ''; else { st.holding = false; go?.classList.remove('down'); }   // اتقطع وصباعك لسه على الزرار: ترفعه وتدوس تاني
    });
    loot.on('taken', e => {
      if (L !== loot) return; const now = performance.now(), g = giftName(e.what); st.other = ''; st.holding = false; go?.classList.remove('down');
      if (e.mine) { st.end = 'خدت ' + g; io.feed('خدت ' + g); if (e.ms > 0) { st.power = g; st.powerAt = now; st.powerMs = e.ms; } } else { st.end = 'اتاخد'; io.feed(io.name(e.by) + ' خد ' + g); }
      st.endUntil = now + END_MS;
    });
  },
  duck(ms) { st.duckUntil = ms ? performance.now() + ms : 0; },
  clear() {
    st.msg = st.end = st.other = ''; st.power = null; st.first = st.duckUntil = 0; st.holding = false; if (!box) return; box.classList.remove('show', 'duck', 'first', 'lost', 'nodir', 'btn'); tag?.classList.remove('on'); go.hidden = true; go.classList.remove('down'); box.removeAttribute('data-s'); Object.assign(was, WAS);
  },
  frame(now) {
    if (!box || !L) return; const d = L.d, alive = io.can(), pw = st.power && now - st.powerAt < st.powerMs;
    if (st.power && !pw) st.power = null;
    // الحالة: ماشي، وصلت، بيتفتح، خلص (اتاخد)، قوة مؤقتة، أو مفيش
    let s = !d ? '' : d.state === 'taken' ? (now < st.endUntil ? 'end' : '') : d.state; if (!s && pw) s = 'pw'; if (s === 'end' && pw && now > st.endUntil - END_MS / 2) s = 'pw';
    const on = !!s && alive, duck = now < st.duckUntil;
    if (on !== was.on) { was.on = on; box.classList.toggle('show', on); if (!on) { go.hidden = true; was.go = false; if (st.holding) { st.holding = false; L.hold(false); go.classList.remove('down'); } } }
    if (duck !== was.duck) { was.duck = duck; box.classList.toggle('duck', duck); }
    const first = now < st.first; if (first !== box.classList.contains('first')) box.classList.toggle('first', first);
    if (!on) { if (d && (d.state === 'here' || d.state === 'open') && !alive) L.hold(false); return; }
    if (s !== was.s) { if (s === 'open') st.msg = ''; was.s = s; box.dataset.s = s; }   // فتح جديد: سبب الوقفة اللي قبله يتمسح
    if (d && d.tier !== was.tier) { was.tier = d.tier; box.dataset.t = d.tier; }
    // الاتجاه: بوصلة اللوت نفسها. dir موجب = الصندوق على يمينك
    const h = d && (s === 'walk' || s === 'here' || s === 'open') ? L.heading?.() : null, dir = h?.ok ? Math.round(turn(d.hd, h.deg)) : null;
    const msg = now < st.msgUntil ? st.msg : '', tier = d ? TIER[d.tier] || TIER.common : '';
    if (dir !== null && dir !== was.deg) { was.deg = dir; ar.style.transform = `rotate(${dir}deg)`; }
    // الخطوات بتتعد في أي اتجاه (مفيش «لف مع السهم» وإنت ماشي)، والسهم بس لو البوصلة معروفة. «lost» اتشالت
    const off = dir === null ? null : false; if (off !== was.off) { was.off = off; box.classList.toggle('lost', false); box.classList.toggle('nodir', off === null); }
    let goOn = false, fill = -1;
    // العلامة على الصندوق: من مكانه على الشاشة (fx.loot.onMark) مش من البوصلة. مجهول (مفيش رسم) والبوصلة كمان مجهولة = الزرار
    const mk = L.mark?.(), blind = mk == null && dir === null, onIt = alive && L.facing();
    if (s === 'walk') { const left = d.steps - d.walked; say(left, stepWord(left), L.running ? 'ماتجريش' : msg || (L.steps.stuck ? 'كبّر خطوتك' : tier)); }
    else if (s === 'here') {
      // التثبيت: العلامة على الصندوق = بيبدأ يفتح لوحده. الزرار بس لو مفيش طريقة نعرف بيها
      if (!blind) { L.hold(onIt); say(-1, 'وصلت', msg || (st.other ? 'حد بيفتحه!' : onIt ? 'ثبّت عليه' : dir !== null ? 'لف مع السهم' : 'دوّر عليه')); }
      else { goOn = true; say(-1, '', ''); }
      fill = 0;
    }
    else if (s === 'open') { if (!blind) L.hold(onIt); say(-1, 'بيتفتح', msg || 'ماتضربش'); fill = Math.max(0, Math.min(1, (now - d.at) / (d.ms || 2000))); goOn = blind && st.holding; }
    else if (s === 'end') say(-1, st.end, '');
    else if (s === 'pw') { say(-1, st.power, Math.ceil((st.powerMs - (now - st.powerAt)) / 1000) + ' ث'); fill = 1 - (now - st.powerAt) / st.powerMs; }
    // العدّاد جنب الصندوق: بس وإنت ماشي ولسه ماوصلتش، والصندوق ظاهر
    const sp = s === 'walk' && !duck ? io.spot?.() : null, tOn = !!sp?.on && sp.a > .4 && d.steps - d.walked > 0;
    if (tOn !== was.tag) { was.tag = tOn; tag.classList.toggle('on', tOn); }
    if (tOn) {
      const left = d.steps - d.walked; if (left !== was.tagN) { was.tagN = left; T(tagN, String(left)); T(tagW, stepWord(left)); tag.classList.remove('pop'); void tag.offsetWidth; tag.classList.add('pop'); }
      if (d.tier !== was.tagT) { was.tagT = d.tier; tag.dataset.t = d.tier; }
      const right = sp.x + sp.s * .62 + 78 < innerWidth, x = Math.round(right ? sp.x + sp.s * .62 + 8 : sp.x - sp.s * .62 - 8), y = Math.round(sp.y - 4);
      if (x !== was.tagX || y !== was.tagY || right !== was.tagL) { was.tagL = right; was.tagX = x; was.tagY = y; tag.style.transform = `translate(${x}px,${y}px)${right ? '' : ' translateX(-100%)'}`; }
    }
    if (goOn !== was.go) { was.go = goOn; go.hidden = !goOn; box.classList.toggle('btn', goOn); }
    // شريط الفتح والقوة: transform بس، بخطوة 1%
    const f = fill < 0 ? -1 : Math.round(fill * 100); if (f !== was.open) { was.open = f; bar.hidden = f < 0; if (f >= 0) bar.firstChild.style.transform = `scaleX(${f / 100})`; }
  },
};
