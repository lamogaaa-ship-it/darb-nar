// زراير اللعب: كل زرار بإصبعه، والصباعين مع بعض مايعطّلوش بعض.
// handlers: fire/aim = { down, up }، والباقي دالة بتتنده عند اللمسة. view اختياري (الزرار مخفي لو مفيش).
const IDS = { fire: 'fire', aim: 'aim', reload: 'rel', swap: 'swp', frag: 'frag', smoke: 'smk', med: 'med', view: 'view' };

export function bindControls(h = {}) {
  const offs = [], held = new Map();
  const off1 = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); offs.push(() => t.removeEventListener(ev, fn, o)); };
  for (const [key, id] of Object.entries(IDS)) {
    const el = document.getElementById(id), spec = h[key]; if (!el) continue;
    const down = typeof spec === 'function' ? spec : spec?.down, up = typeof spec === 'object' ? spec?.up : null;
    if (key === 'view') el.hidden = !spec; if (!spec) continue;
    let pid = null;
    const end = e => { if (e.pointerId !== pid) return; pid = null; held.delete(el); el.classList.remove('down'); try { up?.(); } catch (x) { console.error(x); } };
    off1(el, 'pointerdown', e => {
      if (pid !== null) return; e.preventDefault(); pid = e.pointerId; held.set(el, end.bind(null, e));
      try { el.setPointerCapture(e.pointerId); } catch { } el.classList.add('down');
      try { down?.(); } catch (x) { console.error(x); }
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) off1(el, ev, end);
    off1(el, 'contextmenu', e => e.preventDefault());
  }
  const release = () => { for (const f of [...held.values()]) f(); };
  off1(document, 'visibilitychange', () => document.hidden && release()); off1(window, 'blur', release);
  return { release, off: () => { release(); offs.forEach(f => f()); } };
}
