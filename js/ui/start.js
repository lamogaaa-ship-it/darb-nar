// بداية الماتش (SHIP 3.5): كارت الطور والمكان، وعدّ 3-2-1 كبير، و«اضرب!». الضرب مقفول لحد onGo.
//   startSeq.run({ wait, mode, place, goal, warm, live, onTick, onGo })
//       wait   مللي ثانية من لحظة وصول رسالة start لحد ما الضرب يتفتح (من صاحب الغرفة، ماتتغيّرش). كل الموبايلات بتحسب نهايتها منها،
//              فبتفتح في نفس اللحظة بفرق وقت وصول الرسالة بس. مفيش بروتوكول جديد ولا PROTO
//       warm   مدة الإحماء جوه wait (0 = مفيش). الكارت بيظهر مع أول الإحماء، والعدّ في آخر 3 ثواني قبل onGo برضه
//       live   () => true طول ما الغرفة شغّالة (لو رجع false المؤقتات بتتلغي)
//       onTick(n) مع كل رقم 3 ثم 2 ثم 1.   onGo() لحظة «اضرب!»
//   startSeq.stop()   يلغي كله (خروج، قطع، ماتش خلص)
// الجدول لو wait = 4000 (الحالي من net.js): الكارت من 0 لـ1000، 3 عند 1000، 2 عند 2000، 1 عند 3000، «اضرب!» عند 4000.
// كارت 2.2 ثانية محتاج wait 5200 على الأقل (3 ثواني عدّ + 2.2 كارت): مطلوب من net.js (سطر في تقرير s9).
// الكارت بيتعدّى بلمسة، وبعد ما اللاعب يشوفه 5 مرات بيقصر لثانية. الحركة بتتشال مع «حركة أقل» (body.calm).
import { PLACE } from './place.js';

const $ = id => document.getElementById(id), calm = () => document.body.classList.contains('calm');
const NAME = { duel: 'دويل', teams: 'فرق 4 ضد 4', ffa: 'الكل ضد الكل' };
const CARD = 1000;   // الكارت الكامل ثانية، وبعدها شريط فوق لحد «اضرب!» (قرار المدير: المهلة تفضل 4000، فاللاعب قدامه 4 ثواني يقرا)
let timers = [], cur = null;
const seen = { get: () => { try { return +localStorage.getItem('dn-cardn') || 0; } catch { return 0; } }, add: () => { try { localStorage.setItem('dn-cardn', String(seen.get() + 1)); } catch { } } };

function show(e, on) { if (!e) return; e.hidden = !on; }
function digit(t, cls) { const n = $('go-count'); if (!n) return; n.className = cls || ''; n.textContent = t; show(n, true); if (calm()) return; n.style.animation = 'none'; void n.offsetWidth; n.style.animation = ''; }

export const startSeq = {
  get on() { return !!cur; },
  stop() { for (const t of timers) clearTimeout(t); timers = []; cur = null; $('go-card')?.classList.remove('tbar'); show($('go-card'), false); show($('go-count'), false); const n = $('go-count'); if (n) n.className = ''; },
  run(o) {
    this.stop(); const wait = +o.wait || 0, t0 = performance.now() + Math.max(0, wait), st = cur = { o, t0, ticked: {}, fired: false, cardEnd: 0 }, card = $('go-card');
    // الكارت: قبل العدّ بالظبط. لو الوقت أقصر من 3 ثواني ماينفعش كارت. ولو دخلنا متأخر (الماتش شغّال أصلًا) مفيش لا كارت ولا عدّ ولا صوت
    const room = t0 - 3000 - performance.now();
    if (card && wait > 0 && t0 - performance.now() >= 1200) {
      $('go-mode').textContent = NAME[o.mode] || 'ماتش'; $('go-place').textContent = PLACE[o.place] || ''; $('go-goal').textContent = o.goal ? `${o.mode === 'teams' ? 'أول فريق' : 'أول واحد'} يوصل ${o.goal}` : '';
      const full = room >= 450; card.dataset.m = o.mode || ''; card.classList.toggle('tbar', !full); card.classList.toggle('long', !!o.warm); show(card, true); if (full) seen.add(); card.onclick = () => { card.classList.add('tbar'); st.cardEnd = 0; }; st.cardEnd = full ? performance.now() + Math.min(CARD, room) : 0;
    }
    plan(st, wait <= 0); return { t0 };
  },
};
// بيجدول (أو بيعيد جدولة) اللي فاضل من الكارت والعدّ و«اضرب!» من الساعة الحالية: بيتنادى أول مرة، وكمان لما الصفحة ترجع من الخلفية (المؤقتات بتتأخر هناك)
function plan(st, late) {
  for (const t of timers) clearTimeout(t); timers = []; const o = st.o, now = performance.now(), left = st.t0 - now, id = st, card = $('go-card');
  const alive = () => cur === id && (o.live ? o.live() : true);
  const at = (ms, f) => { timers.push(setTimeout(() => { if (cur !== id) return; if (!alive()) { startSeq.stop(); o.onLost?.(); return; } f(); }, Math.max(0, ms - performance.now()))); };
  if (!alive()) { startSeq.stop(); o.onLost?.(); return; }
  if (card && !card.hidden) { if (st.cardEnd > now) at(st.cardEnd, () => card.classList.add('tbar')); else card.classList.add('tbar'); }
  if (late) { fire(st, true); return; }
  const tick = (n, skipped) => { if (st.ticked[n]) return; st.ticked[n] = true; if (!skipped) { digit(String(n), 'n' + n); } o.onTick?.(n, !!skipped); };
  const cur3 = left > 0 && left <= 3000 ? Math.ceil(left / 1000) : 0;
  for (const n of [3, 2, 1]) { if (n > cur3 && cur3 && !st.ticked[n]) tick(n, true); else if (n === cur3 && !st.ticked[n] && st.t0 - n * 1000 < now - 40) tick(n, false); else if (st.t0 - n * 1000 >= now - 40) at(st.t0 - n * 1000, () => tick(n, false)); }
  if (left > 0) at(st.t0, () => fire(st, false)); else fire(st, left < -1000);
}
function fire(st, late) {
  if (st.fired) return; st.fired = true; const o = st.o, since = performance.now() - st.t0;
  show($('go-card'), false); if (!late) { digit('اضرب!', 'go'); timers.push(setTimeout(() => { if (cur === st) { show($('go-count'), false); cur = null; } }, Math.max(100, 1000 - Math.max(0, since)))); } else { show($('go-count'), false); show($('go-card'), false); cur = null; }
  o.onGo?.(late);
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden && cur && !cur.fired) plan(cur, false); });
