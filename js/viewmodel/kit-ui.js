// لوحة الملحقات في شاشة التجهيز، في التطبيق بس (gun.js بيحمّلها لو KIT موجود). صف لكل خانة متاحة للسلاح المفتوح، والضغطة بتلفّ على الاختيارات.
import { mods } from './kit.js';
import { loadout } from '../ui/loadout.js';
const NAME = { sight: 'المنظار', muzzle: 'الفوهة', side: 'الجنب', charm: 'التعليقة' }, CSS = `
#ld-mods{display:none;position:absolute;inset-inline-start:0;bottom:4px;gap:6px;flex-wrap:wrap;z-index:2;max-width:100%}#ld-stage{position:relative}#loadout:is([data-slot=main],[data-slot=side]) #ld-mods{display:flex}
#ld-mods button{min-height:44px;padding:4px 12px;border-radius:var(--glass-r);border:2px solid transparent;background:var(--glass-light);font-weight:600;font-size:13px;line-height:1.25;display:grid;justify-items:start;text-align:start}#ld-mods button small{font-size:11px;opacity:.75}#ld-mods button.on{border-color:var(--ink)}
/* كانفاس السلاح فوق الشاشة كلها، فبالعرض مكان السلاح بيقصر واللوحة بتقف تحته */@media(orientation:landscape){#loadout:is([data-slot=main],[data-slot=side]) #ld-stage{margin-bottom:50px}#ld-mods{bottom:-48px}}`;
export function mount() {
  const stage = document.getElementById('ld-stage'); if (!stage || document.getElementById('ld-mods')) return; const css = document.createElement('style'), box = document.createElement('div'); css.textContent = CSS; document.head.append(css); box.id = 'ld-mods'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'ملحقات السلاح'); stage.removeAttribute('aria-hidden'); stage.append(box);
  const paint = () => {
    const id = loadout.v[document.getElementById('loadout').dataset.slot === 'side' ? 'side' : 'main'], now = mods.get(id);
    box.replaceChildren(...mods.slots(id).map(slot => { const L = [...(slot === 'sight' && id === 'saqr' ? [] : [null]), ...mods.list(id, slot).map(x => x.id)], b = document.createElement('button'), s = document.createElement('small'), t = document.createElement('b'), i = L.indexOf(now[slot]); b.type = 'button'; b.dataset.mod = slot; s.textContent = NAME[slot]; t.textContent = mods.list(id, slot).find(x => x.id === now[slot])?.name || 'من غير'; b.append(s, t); b.classList.toggle('on', !!now[slot]); if (L.length < 2) b.disabled = true; b.onclick = () => { mods.set(id, slot, L[(i + 1) % L.length]); loadout.onpick?.(); box.querySelector(`[data-mod=${slot}]`)?.focus({ preventScroll: true }); }; return b; }));
  };
  loadout.on(paint); mods.on(paint); new MutationObserver(paint).observe(document.getElementById('loadout'), { attributes: true, attributeFilter: ['data-slot'] });
}
