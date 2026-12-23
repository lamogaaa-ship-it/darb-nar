// تعليم أول مرة (SHIP 3.7 ج.1): خمس خطوات جوه التدريب، كل خطوة بتخلص لما اللاعب يعملها فعلًا. سطر واحد ≤6 كلمات وسهم على الزرار، وتأكيد بصوت وهزّة.
//   tutor.start(ctx)   ctx: { mode() 'clean'|'full'|'cine', aim() 'hold'|'tap', motion() bool, hand() 'right'|'left', yaw() راديان، landscape() bool,
//                            hp() دم الهدف (النزول = اتضرب)، ads() بيصوّب، reloading() بيعمّر، frags() عدد القنابل، say(kind) صوت وهزّة، end(done) لما يخلص أو يتخطّى }
//   tutor.stop()       خروج من غير حفظ.   tutor.on
// بيتحفظ إنه خلص في dn-tutor (من الإعدادات بيتمسح). لو خطوة ماتعملتش في 12 ثانية: سطر تاني بيوضّح بالظبط، والسهم بيتقل، ومفيش وقوف.
const $ = id => document.getElementById(id), HINT_MS = 12000, DONE_MS = 650, NEED = .35;
export const KEY = 'dn-tutor';
// لاعب قديم (قبل s15): عنده إنذار أو أحسن نتيجة من غير مفتاح التعليم ومن غير علامة النسخة الجديدة. بنقرا ده مرة واحدة وقت تحميل الصفحة،
// عشان اللاعب الجديد اللي لسه ضغط «تمام» على الإنذار ماينقلبش «قديم» في نص المسار.
const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
export const legacy = (get('dn-warned') !== null || +get('dn-best') > 0) && get('dn-v15') === null && get(KEY) === null;
// '1' شافه، '0' طلب يشوفه تاني من الإعدادات، وغير كده القديم بيتحسب شافه
export const seenAll = () => { const v = get(KEY); return v === '1' || v === null && legacy; };
export const reset = () => { try { localStorage.setItem(KEY, '0'); } catch { } };
const mark = () => { try { localStorage.setItem(KEY, '1'); } catch { } };
// الخطوات: سطر، وتوضيح بعد 12 ثانية، وعلى أنهي زرار السهم (حسب وضع التحكم)
export const STEPS = [
  { k: 'look', say: c => 'امسك الموبايل بالعرض ولف حواليك', how: c => c.motion() ? 'حرّك الموبايل حواليك' : 'اسحب بصباعك على الشاشة', at: () => null },
  { k: 'hit', say: () => 'اضرب العروسة', how: () => 'دوس زرار الضرب', at: () => '#fire' },
  { k: 'ads', say: () => 'صوّب على العروسة', how: c => c.mode() === 'full' ? (c.aim() === 'tap' ? 'المس التصويب مرة' : 'استمر ضاغط على التصويب') : !c.motion() ? 'لمسة سريعة في ناحية التصويب' : c.aim() === 'tap' ? 'المس ناحية التصويب' : 'استمر ضاغط ناحية التصويب', at: () => '#aim' },
  { k: 'reload', say: () => 'عمّر السلاح', how: c => c.mode() === 'full' ? 'دوس زرار التعمير' : 'اسحب لتحت من زرار الضرب', at: c => c.mode() === 'full' ? '#rel' : '#fire' },
  { k: 'frag', say: () => 'ارمي قنبلة', how: c => c.mode() === 'full' ? 'دوس زرار القنبلة' : 'لمسة سريعة على زرار المعدّات', at: c => c.mode() === 'full' ? '#frag' : '#gear' },
];
let ctx = null, i = 0, t = 0, since = 0, timer = 0, base = {}, ok = false;
const calm = () => document.body.classList.contains('calm');
function paint() {
  const s = STEPS[i], box = $('tut'); if (!box) return; box.hidden = false; box.dataset.k = s.k; box.classList.remove('ok', 'strong'); $('tut-t').textContent = s.say(ctx); $('tut-s').textContent = ''; $('tut-n').textContent = `${i + 1} من ${STEPS.length}`;
  const q = s.at(ctx), el = q && document.querySelector(q), a = $('tut-arr'); a.hidden = !el; if (s.k !== 'look') ctx.front?.();
  if (el) { const r = el.getBoundingClientRect(), big = r.height > innerHeight * .4; a.dataset.d = !big && r.top < innerHeight * .35 ? 'up' : 'down'; a.style.left = Math.round(r.left + r.width / 2) + 'px'; a.style.top = Math.round(a.dataset.d === 'up' ? r.bottom + 6 : big ? r.top + r.height * .6 : r.top - 6) + 'px'; }
  since = performance.now(); ok = false; base = { yaw: ctx.yaw(), frags: ctx.frags(), hp: ctx.hp() };
}
function done(s) { return s.k === 'look' ? ctx.landscape() && Math.abs(Math.atan2(Math.sin(ctx.yaw() - base.yaw), Math.cos(ctx.yaw() - base.yaw))) > NEED : s.k === 'hit' ? ctx.hp() < base.hp : s.k === 'ads' ? ctx.ads() : s.k === 'reload' ? ctx.reloading() : ctx.frags() < base.frags; }
function tick() {
  if (!ctx) return; const s = STEPS[i], box = $('tut'), now = performance.now(); if (ok) return;
  if (done(s)) { ok = true; box.classList.add('ok'); $('tut-t').textContent = 'تمام ✓'; $('tut-s').textContent = ''; ctx.say?.('ready'); t = setTimeout(() => { if (!ctx) return; if (++i >= STEPS.length) return finish(true); paint(); }, calm() ? 400 : DONE_MS); return; }
  if (now - since > HINT_MS && !box.classList.contains('strong')) { box.classList.add('strong'); $('tut-s').textContent = s.how(ctx); }
}
function finish(complete) { const f = ctx?.end; stop(); if (complete !== null) mark(); f?.(complete); }
function stop() { clearTimeout(t); clearInterval(timer); timer = 0; ctx = null; const b = $('tut'); if (b) b.hidden = true; document.body.classList.remove('tutoring'); }
export const tutor = {
  get on() { return !!ctx; },
  get legacy() { return legacy; },
  seen: seenAll,
  start(c) { stop(); ctx = c; i = 0; document.body.classList.add('tutoring'); paint();   // tutoring: تلميح #sub والبانر والتلميحات القديمة مخبّية لحد ما التعليم يخلص
    timer = setInterval(tick, 100); $('tut-skip').onclick = () => finish(false); },
  stop,
  skip() { if (ctx) finish(false); },
  get step() { return ctx ? STEPS[i].k : ''; },
};
