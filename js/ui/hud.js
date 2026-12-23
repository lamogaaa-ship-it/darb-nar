// الشاشة وقت اللعب: كبسولة الوقت والنتيجة، ورقة الإيقاف، وكل حاجة في وقتها (بتظهر مع التغيير وتختفي).
//   hud.score({ rows:[{ name, n, me, color }] })   rows مرتّبة من الأول. الكبسولة: إنت ضد أعلى واحد تاني
//   hud.note('موجة 3')                                    بدل النتيجة (التدريب)
//   hud.onpause = open => {}                              التدريب بيقف فعلًا، والماتش بيكمّل
//   hud.ads(on)                                           الواجهة تشف وتسيبلك العلامة
// رقم الدم وسطر الهدف والأحداث بيتراقبوا لوحدهم من #hp و#sub و#feed، من غير سطور زيادة في main.js.
import { icon } from './icons.js';
import { settings } from './settings.js';

const $ = id => document.getElementById(id), body = document.body, FEED_MS = 4000, SHOW_MS = 4000, HP_MS = 2000;
const flash = (el, cls, ms) => { el.classList.add(cls); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove(cls), ms); };
const watch = (id, fn, o = { childList: true, characterData: true, subtree: true }) => { const e = $(id); if (e) new MutationObserver(fn).observe(e, o); };
const span = (t, c) => { const s = document.createElement('span'); s.textContent = t; if (c) s.style.setProperty('--c', c); return s; };

export const hud = {
  onpause: null,
  score({ rows = [] } = {}) {
    const p = $('pts'); if (!p) return; const me = rows.find(r => r.me), top = rows.find(r => r !== me); p.textContent = '';
    if (me) { const a = span(me.n, me.color || 'var(--accent)'); a.className = 'me'; p.append(a); } if (top) { const b = span(top.n, top.color || '#ffffff99'); p.append(b); }
    p.setAttribute('aria-label', rows.map(r => `${r.name} ${r.n}`).join('، '));
  },
  // مين بيسجّل دلوقتي. بتفضل باينة طول ما التسجيل شغّال
  // نقطة حمرا في الكبسولة طول ما فيه حد بيسجّل. بترجّع الأسامي الجديدة، والأحداث بتكتبها. fresh: أول الماتش، فالكل جديد
  rec(names, fresh) { const e = $('recs'); if (!e) return []; const old = new Set(!fresh && e.dataset.n ? JSON.parse(e.dataset.n) : []); e.dataset.n = JSON.stringify(names); e.hidden = !names.length; e.setAttribute('aria-label', names.join(' و') + (names.length > 1 ? ' بيسجّلوا' : ' بيسجّل')); return names.filter(n => !old.has(n)); },
  note(t) { const p = $('pts'); if (p && p.textContent !== t) p.textContent = t; },
  ads(on) { body.classList.toggle('ads', !!on); },
  get paused() { return !$('sheet').hidden; },
  pause(on) {
    const s = $('sheet'); if (!s || s.hidden === !on) return; s.hidden = !on; if (on) { $('sh-t').textContent = body.dataset.mode === 'solo' ? 'وقفة' : body.dataset.mode === 'lab' ? 'اختبار الكشف' : 'الماتش شغّال'; $('sh-n').textContent = body.dataset.mode === 'duel' ? 'اللعب مكمّل عند الباقيين وإنت هنا' : ''; } this.onpause?.(on);
  },
};

if ($('hud')) {
  for (const [id, i] of [['pause', 'pause'], ['resume', 'play'], ['set', 'sliders'], ['quit', 'exit'], ['st-close', 'close'], ['go-set', 'gear']]) $(id)?.insertAdjacentHTML('afterbegin', icon(i, 'ic'));
  for (const [id, i] of [['fire', 'fire'], ['aim', 'aim']]) $(id).innerHTML = icon(i, 'ic'); for (const id of ['med', 'frag']) $(id).lastElementChild.insertAdjacentHTML('beforebegin', icon(id, 'ic'));
  $('smk').lastElementChild.insertAdjacentHTML('beforebegin', icon('smoke', 'ic')); settings.on('kit', k => { $('smk').querySelector('svg').outerHTML = icon(k, 'ic'); $('smk').firstChild.data = k === 'flash' ? 'فلاش' : 'دخان'; });
  // الأحداث: كل سطر 4 ثواني، و3 سطور بالكتير
  watch('feed', ms => { const ul = $('feed'); for (const m of ms) for (const li of m.addedNodes) if (li.nodeType === 1) setTimeout(() => { li.classList.add('bye'); setTimeout(() => li.remove(), 260); }, FEED_MS); while (ul.children.length > 3) ul.firstChild.remove(); }, { childList: true });
  // الدم: الرقم بيبان مع التغيير، وبيفضل لو الدم قليل
  let hp0 = null; watch('hp', () => { const v = +$('hp').textContent; if (v === hp0) return; const first = hp0 == null; hp0 = v; $('life').classList.toggle('low', v > 0 && v < 35); if (!first) flash($('life'), 'num', HP_MS); });
  watch('sub', () => { if ($('sub').textContent) flash($('sub'), 'on', SHOW_MS); else $('sub').classList.remove('on'); });
  // الإيقاف. لمسة على الكبسولة نفسها بتفتح النتيجة كاملة 4 ثواني
  $('pause').addEventListener('click', e => { e.stopPropagation(); hud.pause(true); }); $('resume').addEventListener('click', () => hud.pause(false)); $('quit').addEventListener('click', () => hud.pause(false));
  $('set').addEventListener('click', () => settings.open()); $('go-set')?.addEventListener('click', () => settings.open());
  $('pill').addEventListener('click', () => { if ($('score').children.length) flash($('score'), 'open', SHOW_MS); });
  let scr = body.dataset.screen; new MutationObserver(() => { if (body.dataset.screen === scr) return; scr = body.dataset.screen; if (body.dataset.screen !== 'hud') { hud.pause(false); hud.ads(false); hp0 = null; } else { $('hud').classList.add('fresh'); clearTimeout(hud._f); hud._f = setTimeout(() => $('hud').classList.remove('fresh'), 5000); } settings.endEdit(); settings.close(); }).observe(body, { attributes: true, attributeFilter: ['data-screen'] });
}
