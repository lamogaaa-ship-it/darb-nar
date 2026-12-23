// شاشة قبل كل إذن (SHIP 3.7 ج.3): بتقول ليه في سطرين ورسمة، وزرار واحد بيفتح طلب النظام. ولو الإذن اترفض: شاشة بتشرح تفتحه إزاي.
//   prime.ask('motion' | 'cam', act)   act بيتنده من جوه ضغطة الزرار نفسها (شرط Safari للحركة): بيرجّع نتيجة act، أو CANCEL لو اللاعب رجع
//   prime.denied('cam', { skip })      'retry' | 'skip' (كمّل من غير كاميرا، لو skip) | 'back'
//   prime.screen = n => ...            main.js بيحدد إزاي تتفتح شاشة (show). prime.close() بيقفل
// الصياغة بتتبع Apple HIG (الشاشة التمهيدية بزرار واحد) وAndroid (لازم خيار إلغاء): على iPhone زرار واحد، وعلى غيره معاه «مش دلوقتي».
export const CANCEL = Symbol('cancel');
const $ = id => document.getElementById(id);
const IOS = typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
export const COPY = {
  motion: { t: 'ليه الحركة؟', p: ['اللعبة بتحس بلفّة موبايلك عشان تلف معاك في المكان.', 'الحركة بتفضل على موبايلك ومابتتبعتش.'], go: 'كمّل', art: '<svg viewBox="0 0 120 120"><rect x="38" y="22" width="44" height="76" rx="9" fill="none" stroke="currentColor" stroke-width="5"/><path d="M14 60a46 46 0 0 1 14-33M106 60a46 46 0 0 1-14 33" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><path d="M28 20v9h9M92 100v-9h-9" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>' },
  cam: { t: 'ليه الكاميرا؟', p: ['الكاميرا هي خلفية اللعبة: بتشوف المكان وصحابك حواليك.', 'الصورة بتفضل على موبايلك ومابتتبعتش.'], go: 'افتح الكاميرا', art: '<svg viewBox="0 0 120 120"><path d="M16 38h20l7-11h34l7 11h20v58H16z" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><circle cx="60" cy="66" r="19" fill="none" stroke="currentColor" stroke-width="5"/></svg>' },
  denied: { t: 'الكاميرا مقفولة', p: ['افتح إذن الكاميرا لموقع اللعبة من إعدادات المتصفح أو الموبايل، وبعدها جرّب تاني.', 'ولو مش عايز، كمّل بخلفية سادة.'], go: 'جرّب تاني', art: '<svg viewBox="0 0 120 120"><path d="M16 38h20l7-11h34l7 11h20v58H16z" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><path d="M24 104 96 22" stroke="currentColor" stroke-width="6" stroke-linecap="round"/></svg>' },
};
let res = null;
function fill(c) { $('pr-art').innerHTML = c.art; $('pr-t').textContent = c.t; const p = $('pr-p'); p.replaceChildren(...c.p.map(t => Object.assign(document.createElement('span'), { textContent: t }))); $('pr-go').textContent = c.go; }
function open() { prime.screen?.('prime'); }
function done(v) { const f = res; res = null; if (f) f(v); }
export const prime = {
  screen: null, ios: IOS,
  ask(kind, act) {
    done(CANCEL); fill(COPY[kind]); $('pr-alt').hidden = IOS; $('pr-alt').textContent = 'مش دلوقتي'; $('prime').dataset.k = kind; open();
    return new Promise(r => { res = r; $('pr-go').onclick = () => { let v; try { v = act?.(); } catch { } done(v); }; $('pr-alt').onclick = () => done(CANCEL); });
  },
  denied(kind, { skip = false } = {}) {
    done(CANCEL); fill(COPY.denied); const a = $('pr-alt'); a.hidden = false; a.textContent = skip ? 'كمّل من غير كاميرا' : 'رجوع'; $('prime').dataset.k = 'denied'; open();
    return new Promise(r => { res = r; $('pr-go').onclick = () => done('retry'); a.onclick = () => done(skip ? 'skip' : 'back'); });
  },
  cancel() { done(CANCEL); },
  get on() { return !!res; },
};
if (typeof document !== 'undefined') addEventListener('keydown', e => { if (e.key === 'Escape' && res) done(CANCEL); });
