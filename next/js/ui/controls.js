// اللمس في اللعب. في «نضيف» و«سينمائي»: نص الشاشة ضرب والنص التاني تصويب، وفي «كامل» نفس العناصر زراير عادية.
// كل عنصر بصباعه، فالصباعين مع بعض مايعطّلوش بعض.
//   bindControls({ fire:{down,up}, aim(on), reload, swap, frag, smoke, med, look })
//   بترجّع { release, off, trigger(down) }. trigger: زرار برّه الشاشة (زراير الصوت في التطبيق) بيضرب كأنه صباع زيادة على زرار الضرب.
//   aim(on): true/false في «باستمرار»، ومن غير قيمة = بدّل. الشكل القديم {down,up} لسه شغّال.
//   look(): بترجّع true لو مفيش إذن حركة. ساعتها ناحية التصويب: السحب بيلف، واللمسة السريعة تصويب.
// قاعدة الضرب: الطلقة بتطلع مع أول لمسة ومابتستناش تشوف إذا كانت سحبة. السحبة الواضحة بس (سريعة وطويلة ومستقيمة) هي اللي تعمّر أو تبدّل.
import { settings } from './settings.js';
import { icon } from './icons.js';
import { platform } from '../platform.js';
import { buzz, haptic as pulse } from '../audio.js';
import { SMOKE } from '../gear.js';

export const SWIPE = { d: 52, ms: 260, k: 1.6 };   // بكسل (حوالي 8 مللي على الموبايل)، ومللي من أول اللمسة، وقد إيه الاتجاه لازم يبقى واضح
const TAP = { d: 14, ms: 250 }, BURST = 400;       // لمسة على العدّاد في وسط الضرب (أقل من كده من آخر طلقة) = ضرب مش تعمير
// لتحت = تعمير، وللجنب = تبديل. أي حاجة تانية null
export function swipeOf(dx, dy, ms) {
  if (ms > SWIPE.ms) return null; const x = Math.abs(dx), y = Math.abs(dy);
  return dy >= SWIPE.d && y >= x * SWIPE.k ? 'reload' : x >= SWIPE.d && x >= y * SWIPE.k ? 'swap' : null;
}
// الإيماءات اللي اتعملت: التلميحات بتسمعها
export const did = (what, x, y) => document.dispatchEvent(new CustomEvent('dn-did', { detail: { what, x, y } }));

// هزّة التصويب والتعمير (SHIP 3.4): قصيرة، ونفس المعنى كل مرة. المتكرر مايهزّش كل لمسة (نفس النوع مرة كل 400ms بالكتير). مقفولة بنفس مفتاح الاهتزاز في الإعدادات (body[data-buzz=0]). الضرب والتبديل والقنبلة ليها هزّتها في main.js، والإسعاف والدخان تحت في bindControls
export const HAPTIC = { aim: 12, reload: [14, 30, 14], gap: 400 };
const hapAt = {}; export const haptic = k => { try { const t = performance.now(); if (t - (hapAt[k] ?? -1e9) < HAPTIC.gap || document.body?.dataset.buzz === '0') return false; hapAt[k] = t; return platform.buzz(HAPTIC[k]); } catch { return false; } };

const $ = id => document.getElementById(id), run = (f, ...a) => { try { f?.(...a); } catch (e) { console.error(e); } };

export function bindControls(h = {}) {
  const offs = [], held = new Map(); let lastFire = -1e9, fingers = 0;
  const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); offs.push(() => t.removeEventListener(ev, fn, o)); };
  const aim = v => { const a = h.aim; if (typeof a === 'function') run(a, v); else if (v !== false) run(a?.down); else run(a?.up); };
  const zones = () => settings.v.level !== 'full';

  // حلقة خفيفة مكان الصباع. الأيقونة بتبان لما السحبة تتفهم
  const ring = id => { const el = $(id); return { at(x, y) { if (!el) return; el.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`; el.className = 'ring on'; el.textContent = ''; }, say(name) { if (!el) return; el.innerHTML = icon(name, 'ic'); el.classList.add('did'); }, off() { el?.classList.remove('on'); } }; };
  const ringF = ring('ring-f'), ringA = ring('ring-a');

  // عنصر بصباع واحد: start بترجّع false لو مارضيتش تبدأ
  function track(id, { start, move, stop }) {
    const el = $(id); if (!el) return; let g = null;
    const end = (e, lost) => { if (!g || e && e.pointerId !== g.id) return; const s = g; g = null; held.delete(el); el.classList.remove('down'); stop?.(s, e, lost); };
    on(el, 'pointerdown', e => {
      if (g && (e.isPrimary || e.pointerId === g.id)) end(null, true);   // لمسة قديمة نهايتها ماوصلتش: الجديدة بتفكها بدل ما تتجاهل
      if (g || e.button > 0) return; e.preventDefault(); const s = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, done: false }; if (start(s, e) === false) return;
      g = s; held.set(el, () => end(null, true)); try { el.setPointerCapture(e.pointerId); } catch { } el.classList.add('down');
    });
    if (move) on(el, 'pointermove', e => { if (g && e.pointerId === g.id) move(g, e); });
    on(el, 'pointerup', e => end(e, false)); for (const ev of ['pointercancel', 'lostpointercapture']) on(el, ev, e => end(e, true)); on(el, 'contextmenu', e => e.preventDefault());
  }

  // ---------- الضرب ----------
  // الضرب بيقف لما آخر صباع بيضرب يترفع
  const lift = s => { if (!s.on) return; s.on = false; if (--fingers === 0) run(h.fire?.up); };
  const shootAt = s => { s.on = true; fingers++; lastFire = performance.now(); run(h.fire?.down ?? h.fire, s.t);   /* s.t = e.timeStamp بتاع اللمسة (المسار هـ) */ if (zones()) ringF.at(s.x, s.y); };
  const swipe = (s, e) => {
    if (s.done || !zones() || s.old) return; const g = swipeOf(e.clientX - s.x, e.clientY - s.y, e.timeStamp - s.t); if (!g) return;
    s.done = true; lift(s); run(g === 'reload' ? h.reload : h.swap, 'swipe'); if (g === 'reload') haptic('reload'); ringF.say(g); did(g);
  };
  track('fire', { start: shootAt, move: swipe, stop(s, e, lost) { if (e && !lost) swipe(s, e); ringF.off(); lift(s); if (!s.done && !lost) did('fire'); } });

  // ---------- التصويب ----------
  track('aim', {
    start(s) { s.look = zones() && !!h.look?.(); s.hold = !s.look && (zones() && settings.v.aim === 'hold') && typeof h.aim === 'function'; if (!s.look) { aim(s.hold ? true : undefined); haptic('aim'); } if (zones()) ringA.at(s.x, s.y); },
    move(s, e) { if (s.look) ringA.at(e.clientX, e.clientY); },
    stop(s, e, lost) { ringA.off(); if (s.hold) aim(false); else if (s.look && e && !lost && e.timeStamp - s.t < TAP.ms && Math.hypot(e.clientX - s.x, e.clientY - s.y) < TAP.d) { aim(undefined); haptic('aim'); } if (!lost) did('aim'); },
  });

  // ---------- العدّاد: لمسة عليه تعمّر. بس لو إنت بتضرب دلوقتي، اللمسة دي ضرب ----------
  track('rel', {
    start(s) { s.fire = zones() && performance.now() - lastFire < BURST; if (s.fire) { s.old = true; shootAt(s); } else { run(h.reload); haptic('reload'); did('reload'); } },
    stop(s) { if (s.fire) { ringF.off(); lift(s); } },
  });
  for (const [id, key] of [['swp', 'swap'], ['frag', 'frag'], ['smk', 'smoke'], ['med', 'med']]) if (h[key]) track(id, { start: () => { run(h[key]); } });

  // ---------- هزّة الإسعاف والدخان: لما المعدّة تتصرف فعلًا (رقمها قلّ والصباع على زرارها أو على العجلة)، مش مع كل لمسة ----------
  // الاستعمال نفسه بيحصل في main.js من 3 طرق (الزرار، زرار المعدّات، والعجلة)، فالرقم اللي على الزرار هو المكان الواحد اللي بيقول «اتصرفت». الفلاش بنفس زرار الدخان وليه هزّته، فمابيتحسبش هنا
  const gear = '#med,#smk,#gear'; let finger = null, left = -1e9;
  on(window, 'pointerdown', e => { if (e.target.closest?.(gear)) finger = e.pointerId; }, true);
  for (const ev of ['pointerup', 'pointercancel']) on(window, ev, e => { if (e.pointerId === finger) { finger = null; left = performance.now(); } }, true);
  for (const [id, go] of [['med', () => pulse('heal')], ['smk', () => $('smk').firstChild?.data === SMOKE.name && buzz(30)]]) {   // 30: نفس هزّة القنبلة والفلاش (رمية معدّة)
    const b = $(id)?.lastElementChild; if (!b) continue; let n = +b.textContent || 0;
    const mo = new MutationObserver(() => { const v = +b.textContent || 0, used = v < n; n = v; if (used && (finger != null || performance.now() - left < 80)) go(); }); mo.observe(b, { childList: true, characterData: true, subtree: true }); offs.push(() => mo.disconnect());
  }

  // ---------- زرار برّه الشاشة: نفس shootAt وlift، فلو صباع على الشاشة كمان الضرب مابيقفش غير لما الاتنين يترفعوا ----------
  const key = { on: false }, keyUp = () => { held.delete(key); lift(key); };
  const trigger = down => { if (!down) return keyUp(); if (key.on) return; key.on = true; fingers++; lastFire = performance.now(); run(h.fire?.down ?? h.fire); held.set(key, keyUp); };

  const release = () => { for (const f of [...held.values()]) f(); };
  on(document, 'visibilitychange', () => document.hidden && release()); on(window, 'blur', release);
  return { release, trigger, off: () => { release(); offs.forEach(f => f()); } };
}
