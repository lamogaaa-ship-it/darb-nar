// الرئيسية: كارت اللاعب، ورقة «العب»، الدعوة، وآخر ماتش.
//   menu.ready()                    main.js خلص تحميل: الزراير بتشتغل
//   menu.play(on) / invite(code)    ورقة «العب». الدعوة بتبان على الزرار نفسه وبتحط الرقم
//   menu.ended({ title, big, won })   آخر ماتش (محفوظ على الجهاز بس)
//   menu.best(n)                    أحسن نتيجة تدريب
//   menu.tilt {x, y}                ميل السلاح مع ميلة الموبايل، بالراديان
//   menu.onopen = () => {}          صوت خفيف مع فتح أي ورقة
// الأسامي جاية من اللاعبين: textContent بس.
import { VERSION } from './version.js';
import { icon, markSVG, MARKS } from './icons.js';
import { eyeFiles } from './eyefiles.js';

const $ = id => document.getElementById(id), body = document.body, html = document.documentElement;
const store = { get: (k, d) => { try { return localStorage.getItem('dn-' + k) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('dn-' + k, v); } catch { } } };
const last = () => { try { const o = JSON.parse(store.get('last', 'null')); return o && typeof o.title === 'string' ? o : null; } catch { return null; } };
const ago = t => { const m = Math.max(0, Date.now() - t) / 60000; return !(m >= 1) ? 'دلوقتي' : m < 60 ? `من ${Math.floor(m)} دقيقة` : m < 1440 ? `من ${Math.floor(m / 60)} ساعة` : `من ${Math.floor(m / 1440)} يوم`; };
let mark = MARKS[store.get('mark')] ? store.get('mark') : 'flame';

export const menu = {
  onopen: null, tilt: { x: 0, y: 0 },
  // الكود والصفحة من نفس النسخة؟ لو لأ (كاش قديم أو النشر لسه بيوصل) الصفحة بتجدّد ملفاتها. شوف boot في index.html
  ready() { if (html.dataset.build && html.dataset.build !== VERSION && window.dnHeal?.(true)) return; html.classList.add('ready'); html.classList.remove('noboot'); try { localStorage.setItem('dn-build', VERSION); } catch { } this.paint(); },
  paint() {
    const n = store.get('nick', '').trim(), best = +store.get('best', 0) || 0, won = +store.get('won', 0) || 0, l = last(); $('me-name').textContent = n || 'اكتب اسمك'; $('me-badge').innerHTML = markSVG(mark);
    $('me-best').textContent = [best && `تدريب ${best}`, won && `كسبت ${won}`].filter(Boolean).join(' · ') || 'لسه مالعبتش'; $('last').hidden = !l; if (l) { $('last-t').textContent = l.title; $('last-n').textContent = l.big ?? ''; $('last-at').textContent = ago(l.at); }
  },
  play(on = true) { if (on) { eyeFiles.warm(); const i = $('nick'); i.value = store.get('nick', ''); this.onopen?.(); } $('play').hidden = !on; },
  invite(code) { if (code) eyeFiles.warm(); $('rc').value = code || ''; $('go-inv').textContent = code ? 'صاحبك مستنيك' : ''; for (const i of ['play', 'go-duel']) $(i).classList.toggle('inv', !!code); },
  ended({ title, big, won }) { store.set('last', JSON.stringify({ title: String(title).slice(0, 60), big: String(big ?? '').slice(0, 12), at: Date.now() })); if (won) store.set('won', (+store.get('won', 0) || 0) + 1); this.paint(); },
  best(n) { if (n > (+store.get('best', 0) || 0)) store.set('best', n); this.paint(); },
};

// ميل السلاح: من الحسّاس لو مسموح (على iPhone بعد أول لعبة). بيتقاس من الوضع اللي ماسك بيه الموبايل، وبيرجع للنص لوحده
let base = null; const T = menu.tilt, lim = (x, m) => Math.max(-m, Math.min(m, x)), calm = () => body.classList.contains('calm');
function lean(e) { if (e.beta == null) return; const side = Math.abs(screen.orientation?.angle ?? window.orientation ?? 0) % 180 === 90, a = side ? e.beta : e.gamma, b = side ? e.gamma : e.beta; if (!base || Math.abs(a - base.a) > 60 || Math.abs(b - base.b) > 60) base = { a, b }; base.a += (a - base.a) * .015; base.b += (b - base.b) * .015; T.y += (lim((a - base.a) / 60, .4) - T.y) * .2; T.x += (lim((b - base.b) / 90, .22) - T.x) * .2; }

if ($('home')) {
  for (const i of ['play-x', 'me-x']) $(i).innerHTML = icon('close');
  // ورقة الاسم والشعار
  const marks = $('me-marks'); for (const k in MARKS) { const b = document.createElement('button'); b.type = 'button'; b.dataset.mark = k; b.innerHTML = markSVG(k); b.setAttribute('aria-label', 'شعار'); marks.append(b); }
  const sel = k => { for (const b of marks.children) { b.classList.toggle('on', b.dataset.mark === k); b.setAttribute('aria-pressed', b.dataset.mark === k); } };
  marks.addEventListener('click', e => { const b = e.target.closest('[data-mark]'); if (b) { mark = b.dataset.mark; store.set('mark', mark); sel(mark); menu.paint(); } });
  const save = () => { const n = $('me-in').value.trim(); if (n) store.set('nick', n); $('me-sheet').hidden = true; menu.paint(); };
  $('me-card').addEventListener('click', () => { $('me-in').value = store.get('nick', ''); sel(mark); $('me-sheet').hidden = false; menu.onopen?.(); }); $('me-form').addEventListener('submit', e => { e.preventDefault(); document.activeElement?.blur(); save(); }); $('me-x').addEventListener('click', save);
  $('go-duel').addEventListener('click', () => menu.play()); $('go-lab').addEventListener('click', () => eyeFiles.warm()); $('play-x').addEventListener('click', () => menu.play(false));
  for (const i of ['play', 'me-sheet']) $(i).addEventListener('click', e => { if (e.target === $(i)) i === 'play' ? menu.play(false) : save(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') { menu.play(false); if (!$('me-sheet').hidden) save(); } });
  const sc = () => { const on = body.dataset.screen === 'home'; if (!on) { $('play').hidden = $('me-sheet').hidden = true; } else menu.paint(); removeEventListener('deviceorientation', lean); if (on && !calm()) addEventListener('deviceorientation', lean); base = null; T.x = T.y = 0; };
  new MutationObserver(sc).observe(body, { attributes: true, attributeFilter: ['data-screen'] }); sc();
}
