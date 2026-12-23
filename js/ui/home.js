// الرئيسية: كارت اللاعب، أوضاع اللعب، ورقة «العب»، الدعوة، وآخر ماتش.
//   menu.mode                       'duel' | 'teams' | 'ffa' | 'solo': آخر وضع اختاره (dn-mode). لمسة عليه بتختاره وتفتحه، و«العب» بيفتح المختار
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
import { nameOf } from '../rules/limits.js';

const $ = id => document.getElementById(id), body = document.body, html = document.documentElement;
const store = { get: (k, d) => { try { return localStorage.getItem('dn-' + k) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('dn-' + k, v); } catch { } } };
// أحسن نتيجة تدريب: رقم محدود ≥0 وبس. أي حاجة تانية في التخزين (Infinity أو سالب أو نص أو NaN) بتتحسب صفر
const nick = () => nameOf(store.get('nick', ''));   // الاسم المحفوظ بيتنضّف عند القراية زي ما بيتنضّف عند الحفظ (js/rules/limits.js)
export const readBest = () => { const v = Math.floor(+store.get('best', 0)); return Number.isFinite(v) && v > 0 ? Math.min(v, 1e9) : 0; };
const last = () => { try { const o = JSON.parse(store.get('last', 'null')); return o && typeof o.title === 'string' ? o : null; } catch { return null; } };
const ago = t => { const m = Math.max(0, Date.now() - t) / 60000; return !(m >= 1) ? 'دلوقتي' : m < 60 ? `من ${Math.floor(m)} دقيقة` : m < 1440 ? `من ${Math.floor(m / 60)} ساعة` : `من ${Math.floor(m / 1440)} يوم`; };
let mark = Object.hasOwn(MARKS, store.get('mark')) ? store.get('mark') : 'flame';
const MODES = { duel: 'دويل', teams: 'فرق 4 ضد 4', ffa: 'الكل ضد الكل', solo: 'تدريب' };
let mode = Object.hasOwn(MODES, store.get('mode', '')) ? store.get('mode') : 'duel';
function pick(m) { mode = m; store.set('mode', m); for (const k in MODES) { const b = $('go-' + k), on = k === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }

export const menu = {
  onopen: null, tilt: { x: 0, y: 0 }, get mode() { return mode; }, get mark() { return mark; },
  // الكود والصفحة من نفس النسخة؟ لو لأ (كاش قديم أو النشر لسه بيوصل) الصفحة بتجدّد ملفاتها. شوف boot في index.html
  ready() { if (html.dataset.build && html.dataset.build !== VERSION && window.dnHeal?.(true)) return; html.classList.add('ready'); html.classList.remove('noboot'); try { localStorage.setItem('dn-build', VERSION); } catch { } this.paint(); },
  paint() {
    const n = nick().trim(), best = readBest(), won = +store.get('won', 0) || 0, l = last(); $('me-name').textContent = n || 'اكتب اسمك'; $('me-badge').innerHTML = markSVG(mark);
    { const sb = $('solo-best'); if (sb) sb.textContent = best ? String(best) : ''; } $('me-best').textContent = [best && `تدريب ${best}`, won && `كسبت ${won}`].filter(Boolean).join(' · ') || 'لسه مالعبتش'; $('last').hidden = !l; if (l) { $('last-t').textContent = l.title; $('last-n').textContent = l.big ?? ''; $('last-at').textContent = ago(l.at); }
  },
  play(on = true) { if (on) { eyeFiles.warm(); const i = $('nick'); i.value = nick(); $('play-t').textContent = $('play').classList.contains('inv') || mode === 'solo' ? 'العب مع صحابك' : MODES[mode]; this.onopen?.(); } $('play').hidden = !on; },
  // جاي من رابط: «العب» بيفتح ورقة الدخول على طول، مهما كان آخر وضع
  invite(code) { if (code) eyeFiles.warm(); $('rc').value = code || ''; $('go-inv').textContent = code ? 'صاحبك مستنيك' : ''; for (const i of ['play', 'go']) $(i).classList.toggle('inv', !!code); },
  ended({ title, big, won }) { store.set('last', JSON.stringify({ title: String(title).slice(0, 60), big: String(big ?? '').slice(0, 12), at: Date.now() })); if (won) store.set('won', (+store.get('won', 0) || 0) + 1); this.paint(); },
  best(n) { if (Number.isFinite(n) && n > readBest()) store.set('best', Math.min(Math.floor(n), 1e9)); this.paint(); },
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
  const save = () => { const n = nameOf($('me-in').value); if (n) store.set('nick', n); $('me-sheet').hidden = true; menu.paint(); };
  $('st-me').addEventListener('click', () => { $('me-in').value = nick(); sel(mark); $('me-sheet').hidden = false; menu.onopen?.(); }); $('me-form').addEventListener('submit', e => { e.preventDefault(); document.activeElement?.blur(); save(); }); $('me-x').addEventListener('click', save);
  for (const k in MODES) { $('go-' + k).querySelector('i').innerHTML = icon('m-' + k); $('go-' + k).addEventListener('click', () => { pick(k); if (k !== 'solo') menu.play(); }); } pick(mode);   // «تدريب» main.js بيبدأه من نفس اللمسة (الأذونات)
  $('go').addEventListener('click', () => { if (mode === 'solo' && !$('go').classList.contains('inv')) $('go-solo').click(); else menu.play(); }); $('go-lab').addEventListener('click', () => eyeFiles.warm()); $('play-x').addEventListener('click', () => menu.play(false));
  for (const i of ['play', 'me-sheet']) $(i).addEventListener('click', e => { if (e.target === $(i)) i === 'play' ? menu.play(false) : save(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') { menu.play(false); if (!$('me-sheet').hidden) save(); } });
  const sc = () => { const on = body.dataset.screen === 'home'; if (!on) { $('play').hidden = $('me-sheet').hidden = true; } else menu.paint(); removeEventListener('deviceorientation', lean); if ((on || body.dataset.screen === 'loadout') && !calm()) addEventListener('deviceorientation', lean); base = null; T.x = T.y = 0; };
  new MutationObserver(sc).observe(body, { attributes: true, attributeFilter: ['data-screen'] }); sc();
}
