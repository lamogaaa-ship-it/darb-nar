// الشاشة وقت اللعب: ملء شاشة وقفل بالعرض، وشاشة «لف الموبايل» لو الموبايل بالطول.
// الفرق بين المتصفح والتطبيق كله في platform.js، وهنا مفيش أي كلام عن Capacitor.
import { platform } from '../platform.js';
import { VERSION } from './version.js';

const html = document.documentElement, body = document.body, $ = id => document.getElementById(id);
const portrait = matchMedia('(orientation: portrait)');
const iphone = platform.os === 'ios' || /iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const fsOk = !platform.app && !iphone && !!document.documentElement.requestFullscreen;

let locked = false, shown = false, since = 0, hintT = 0, wantFs = false;
const fns = new Set();

export const isPortrait = () => portrait.matches;
export const isLocked = () => locked;
export function onturn(fn) { fns.add(fn); return () => fns.delete(fn); }

// جوه اللمسة: ملء شاشة (متصفح بس) وبعدها قفل بالعرض. مابترميش error، وبترجع true لو القفل نجح.
export async function enterPlay() {
  try {
    wantFs = true;
    platform.keepAwake(true);
    if (fsOk && !document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { });
    locked = await platform.lockLandscape();
    if (!wantFs) { leavePlay(); return false; } // خرج للرئيسية والطلب لسه معلّق
  } catch { locked = false; }
  html.classList.toggle('locked', locked); check();
  return locked;
}

export function leavePlay() {
  wantFs = false; locked = false; html.classList.remove('locked');
  platform.keepAwake(false); platform.unlockOrientation();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => { });
  check();
}

// الشاشة بتظهر لو بالطول وقت اللعب. لو القفل نجح (تطبيق أو Chrome) مابتظهرش إلا لو فضل بالطول أكتر من ثانيتين.
function hint() {
  const h = $('turnhint'); if (!h) return;
  h.textContent = iphone ? 'لسه مالفّش؟ غالبًا قفل الدوران شغّال. اسحب مركز التحكم وطفّي القفل.' : 'لسه مالفّش؟ افتح «الدوران التلقائي» من الإعدادات السريعة.';
  h.hidden = false;
}
function check() {
  const play = body.dataset.screen === 'hud', p = isPortrait(), now = performance.now();
  if (!(play && p)) since = 0; else if (!since) since = now;
  const on = play && p && (!locked || now - since > 2000);
  if (on !== shown) {
    shown = on; body.classList.toggle('turn', on); clearTimeout(hintT);
    if ($('turnhint')) $('turnhint').hidden = true;
    if (on) hintT = setTimeout(() => shown && isPortrait() && hint(), 4000);
    for (const f of fns) try { f(on); } catch { }
  }
  if (play && p && locked && !on) setTimeout(check, 2100);
}

portrait.addEventListener('change', check); addEventListener('resize', check); addEventListener('orientationchange', check);
new MutationObserver(check).observe(body, { attributes: true, attributeFilter: ['data-screen'] });
// خرج من ملء الشاشة (زرار الرجوع مثلًا): القفل راح معاه في المتصفح
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && !platform.app && locked) { locked = false; html.classList.remove('locked'); } check(); });

const ver = $('ver'); if (ver) ver.textContent = "تجربة · 5b72e7c · 21:23" + (/[?&]safe=1\b/.test(globalThis.location?.search ?? '') ? ' · آمن' : '');
check();
