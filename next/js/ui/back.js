// زرار الرجوع (أندرويد وpopstate في المتصفح) — SHIP aud-ui A2.
//   back()          بتقفل أعلى طبقة مفتوحة، أو بترجّع للشاشة اللي قبلها، وجوه اللعب بتفتح تأكيد «تخرج من الماتش؟». بترجّع true لو عملت حاجة،
//                   وfalse في الرئيسية (التطبيق يسيب السلوك الافتراضي: يصغّر أو يخرج). متصدّرة كمان على window.dnBack للتطبيق (Capacitor backButton).
//   initBack({ home })   بيربط popstate (حالة history واحدة دايمة بتتحط عند أول لمسة).
// الترتيب من فوق لتحت: QR، تعديل الأزرار، الإعدادات، شاشة الإذن، لوحات الرئيسية، نافذة اللوبي، شاشة التحميل، ورقة الإيقاف، وبعدها الشاشة نفسها.
import { settings } from './settings.js';
import { hud } from './hud.js';
import { prime } from './prime.js';

const $ = id => document.getElementById(id), body = document.body, vis = id => { const e = $(id); return !!e && !e.hidden; };
const SUB = { credits: 'crback', loadout: 'ld-back', lobby: 'lb-back', scan: 'sccancel', done: 'dhome' };   // زرار الرجوع بتاع كل شاشة فرعية
let goHome = () => { };

const loading = () => !!$('load')?.classList.contains('on');

// بتقفل طبقة واحدة. true لو قفلت أو استهلكت الضغطة
function closeTop() {
  if (vis('qr-big')) { $('qr-big').hidden = true; return true; }
  if (settings.endEdit()) return true;
  if (vis('settings')) { settings.close(); return true; }
  if (prime.on) { prime.cancel(); return true; }
  if (vis('play')) { $('play-x').click(); return true; }
  if (vis('me-sheet')) { $('me-x').click(); return true; }
  if (vis('lb-pop')) { $('lb-pop-x').click(); return true; }
  if (vis('cut')) { $('cut-x').click(); return true; }
  if (loading()) { const b = $('lo-back'); if (b && !b.hidden) b.click(); return true; }   // من غير زرار (لسه ماظهرش): الضغطة بتتهضم، الزرار بيظهر بعد 8 ثواني
  if (vis('sheet')) { hud.pause(false); return true; }
  const s = body.dataset.screen;
  if (s === 'hud') { hud.pause(true); const m = body.dataset.mode; $('sh-t').textContent = m === 'solo' ? 'تخرج من التدريب؟' : m === 'lab' ? 'تخرج من الاختبار؟' : 'تخرج من الماتش؟'; return true; }
  if (SUB[s]) { $(SUB[s])?.click(); return true; }
  if (s !== 'home') { goHome(); return true; }
  return false;
}

export function back() { return closeTop(); }

// حالة history واحدة دايمة: بتتحط عند أول لمسة (كروم بيتخطّى الحالات اللي الصفحة حطّتها من غير تفاعل). أول ضغطة رجوع بتفضّيها وبنقفل طبقة وبنحط غيرها تاني.
// في الرئيسية مفيش حاجة تتقفل، فبنسيب الرجوع يكمّل (history.back تاني) والمتصفح يخرج زي العادة. مفيش تنظيف ولا عدّاد، فمفيش سباق.
export function initBack({ home } = {}) {
  goHome = home || goHome; window.dnBack = back; let armed = false;
  const arm = () => { if (armed) return; try { history.pushState({ dn: 1 }, ''); armed = true; } catch { } };
  addEventListener('pointerdown', arm, { once: true, capture: true });
  addEventListener('pageshow', e => { if (e.persisted && history.state?.dn !== 1) { armed = false; arm(); } });   // رجوع بالـforward من bfcache: الحالة المسلّحة راحت والـpointerdown اتستهلك
  addEventListener('popstate', () => { if (!armed) return; if (closeTop()) arm2(); else { armed = false; history.back(); } });
  const arm2 = () => { try { history.pushState({ dn: 1 }, ''); } catch { armed = false; } };
}
