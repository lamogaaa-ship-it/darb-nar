// واجهة الإصابة والقتل والوقعة: رسمة الجسم لحظة الإصابة، شريط الدرع، بانر القتل والميداليات، عدّاد السلسلة،
// قايمة القتل، وكارت الوقعة. للعرض بس: الأرقام كلها جاية من الحَكَم، والمؤثرات (شروخ، وميض، قوس) بتاعة js/fx.
// أي حقل ناقص (undefined) بيتعامل معاه بقيمة معقولة.
import { byId } from '../weapons.js';
import { FRAG } from '../gear.js';
import { PART_NAMES, ZONE_PARTS, bodySVG, gearMark, icon, installIcons, setMark, weaponSVG } from './icons.js';

export const MEDALS = { head: 'في الراس', far: 'من بعيد', revenge: 'تار', last: 'آخر طلقة', noscope: 'من غير سكوب', streak: 'سلسلة' };
export const STREAKS = { 3: 'كشّاف', 5: 'درع', 7: 'غارة' };         // مكافآت السلسلة (GAME_PLAN ل6)
const $ = id => document.getElementById(id);
const num = (v, d) => typeof v === 'number' && isFinite(v) ? v : d;
const gunName = w => w === 'frag' ? FRAG.name : byId[w]?.name || '';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const calm = () => document.body.classList.contains('calm');
const HOT = '#ff3d1c', ICE = '#7fd0ff';

let hud = null, fig = null, shield = null, shbar = null, wear = null, kb = null, sk = null, dc = null, mounted = false, hpEl = null, hpNow = 100, hpTo = 100, hpRaf = 0, deadline = 0, tick = 0, kbAnim = null, last = { sh: -1 };

function mount() {
  if (mounted) return true; hud = $('hud'); if (!hud) return false; installIcons(); mounted = true;
  const f = $('bodyfig'); if (f) { f.innerHTML = bodySVG('fig'); fig = f; } shield = $('shield'); shbar = $('shbar'); wear = $('wear'); if (wear) wear.innerHTML = gearMark('helmet', 'hm') + gearMark('vest', 'vs');
  kb = el('div'); kb.id = 'kb'; kb.setAttribute('aria-live', 'polite'); hud.append(kb);
  sk = el('div', 'glass round'); sk.id = 'streak'; sk.hidden = true; ($('tl') || hud).append(sk);
  dc = el('section'); dc.id = 'dc'; dc.hidden = true; hud.append(dc);
  return true;
}
const parts = (f, id) => f?.querySelector(`[data-p="${id}"]`);

// ---------- رسمة الجسم والدرع ----------
// الجزء اللي اتضرب، أو المنطقة كلها لو الحَكَم مابعتش part
function lit(root, part, zone) { const ids = part && PART_NAMES[part] ? [part] : ZONE_PARTS[zone] || ZONE_PARTS.body; return ids.map(i => parts(root, i)).filter(Boolean); }

export const combat = {
  // اللاعب نفسه: الدرع بعد كل تغيير في الدم أو الرجوع. sh من 0 لـ100، وmax درع سترته (25 أو 50 أو 75)
  // جنب الدم علامتين: السترة طول ما فيها درع (vest درجتها 1..3 لو معروفة، وبتتشرخ تحت نص درعها)، والخوذة (helm) لو الشبكة بعتتها بس
  vitals({ sh, max = 50, vest = 0, helm = null } = {}) {
    if (!mount()) return; const v = Math.max(0, Math.min(100, Math.round(num(sh, 0)))), top = num(max, 50) || 50; if (wear) { setMark(wear.children[0], helm); setMark(wear.children[1], v > 0, v < top / 2, vest); } if (v === last.sh) return; last.sh = v;
    if (shbar) shbar.style.transform = `scaleX(${v / Math.max(top, v)})`; if (shield) { shield.classList.toggle('on', v > 0); shield.setAttribute('aria-label', 'الدرع ' + v); }
  },
  // رقم دمي: لما ينزل بيعدّ لتحت بسرعة (أقل من ربع ثانية)، ولما يزيد أو يخلص بيتكتب على طول. اللون تحت 30 من wheel.hurt (‏.low)
  count(v) {
    hpEl ||= $('hp'); hpTo = v; if (!hpEl) return; if (v >= hpNow || !v || calm()) { hpNow = v; hpEl.textContent = v; return; } if (hpRaf) return;
    let was = performance.now(); const step = now => { hpRaf = 0; const gap = hpNow - hpTo; if (gap <= 0) return; hpNow = Math.max(hpTo, hpNow - Math.max(1, Math.round(gap * Math.min(1, (now - was) / 70)))); was = now; hpEl.textContent = hpNow; if (hpNow > hpTo) hpRaf = requestAnimationFrame(step); }; hpRaf = requestAnimationFrame(step);
  },
  // اتضربت: zone/part من hp، shield=true لو الدرع هو اللي اتخصم منه
  hit({ zone, part, shield: sh } = {}) {
    if (!mount() || !fig) return; const c = sh ? ICE : HOT, L = $('life'); if (L) { L.classList.add('struck'); clearTimeout(this._bt); this._bt = setTimeout(() => L.classList.remove('struck'), calm() ? 900 : 1700); }  // الرسمة بتبان مع الإصابة بس
    for (const p of lit(fig, part, zone)) p.animate?.([{ fill: c, fillOpacity: 1 }, { fill: c, fillOpacity: 1, offset: .3 }, { fill: '#ffffff', fillOpacity: .28 }], { duration: calm() ? 700 : 1500, easing: 'ease-out' });
    if (sh && shield?.animate) shield.animate([{ boxShadow: `0 0 0 3px ${ICE}` }, { boxShadow: '0 0 0 0 transparent' }], { duration: 600 });
  },

  // ---------- قتلتك ----------
  // { w, name, dist, zone, medals:[...], streak }
  kill({ w, name, dist, zone, medals, streak } = {}) {
    if (!mount()) return; kb.textContent = '';
    const row = el('div', 'kb-main glass strong round'); row.insertAdjacentHTML('beforeend', weaponSVG(w));
    row.append(el('b', 'kb-t', 'وقّعت ' + (name || 'خصمك')), el('small', 'kb-d', Number.isFinite(dist) ? Math.round(dist) + ' م' : '')); kb.append(row);
    const list = (Array.isArray(medals) ? medals : []).slice(0, 4); if (!list.length && zone === 'head') list.push('head');
    if (list.length) { const m = el('div', 'kb-m'); list.forEach((k, i) => { const t = k === 'streak' && streak ? 'سلسلة ' + streak : (Object.hasOwn(MEDALS, k) ? MEDALS[k] : "") || String(k); const s = el('span', 'md md-' + k, t); s.style.animationDelay = i * 90 + 'ms'; m.append(s); }); kb.append(m); }
    kbAnim?.cancel(); kbAnim = kb.animate?.([{ opacity: 0, transform: 'translateY(8px) scale(1.25)' }, { opacity: 1, transform: 'none', offset: .1 }, { opacity: 1, transform: 'none', offset: .8 }, { opacity: 0, transform: 'none' }], { duration: 2400, easing: 'ease-out', fill: 'backwards' }); kb.classList.add('on');
    clearTimeout(this._kt); this._kt = setTimeout(() => kb.classList.remove('on'), 2400);
  },
  // عدّاد السلسلة: n=0 يخفيه
  streak(n, kind) {
    if (!mount()) return; n = Math.max(0, Math.floor(num(n, 0))); if (n < 2) { sk.hidden = true; sk.textContent = ''; return; }
    const reward = kind && ({ scout: 'كشّاف', armor: 'درع', raid: 'غارة' })[kind] || STREAKS[n];
    sk.textContent = ''; sk.append(el('b', '', String(n)), el('small', '', reward ? 'سلسلة · ' + reward : 'سلسلة')); sk.hidden = false; sk.classList.toggle('rw', !!reward);
    sk.animate?.([{ transform: 'scale(1.4)' }, { transform: 'none' }], { duration: calm() ? 1 : 260, easing: 'ease-out' });
  },
  // قايمة القتل (فوق ناحية اليمين). me: رقمي، عشان أميّز اللي وقّعته واللي وقّعني
  feed({ from, to, w, zone, fromName, toName, me } = {}) {
    const ul = $('feed'); if (!ul) return; installIcons(); const li = el('li', 'glass k' + (from === me ? ' mine' : '') + (to === me ? ' died' : ''));
    li.append(el('b', '', fromName || 'لاعب')); li.insertAdjacentHTML('beforeend', weaponSVG(w) + (zone === 'head' ? icon('target', 'ic hs') : '')); li.append(el('b', '', toName || 'لاعب'));
    ul.append(li); while (ul.children.length > 3) ul.firstChild.remove();
  },

  // ---------- وقعت ----------
  // { by, w, dist, left, hits:[{part,dmg}], hd, facing, wait, zone }
  // hd: اتجاه القاتل على البوصلة (درجات) أو null. facing: اتجاه موبايلك وقتها لو معروف، فالسهم بيبقى بالنسبة لقدّامك.
  death({ by, w, dist, left, hits, hd, facing, wait, zone } = {}) {
    if (!mount()) return; hud.classList.add('dead'); clearInterval(tick); dc.textContent = ''; kbAnim?.cancel(); kb.classList.remove('on'); this.streak(0);
    const card = el('div', 'dc-in glass strong'), t = el('div', 'dc-t'); t.append(el('small', '', 'وقّعك'), el('b', 'dc-n', by || 'خصمك')); card.append(t);
    const wr = el('div', 'dc-w'); wr.insertAdjacentHTML('beforeend', weaponSVG(w)); wr.append(el('bdi', '', gunName(w) || 'سلاح')); if (Number.isFinite(dist)) wr.append(el('span', 'dc-d', Math.round(dist) + ' م')); card.append(wr);
    if (Number.isFinite(left)) card.append(el('div', 'dc-l', left > 0 ? `كان فاضله ${Math.round(left)} دم` : 'كان آخر طلقة فيه'));
    // رسمة الجسم بأماكن الإصابات، وكل مكان بقد الضرر اللي نزل منه
    const fg = el('div', 'dc-f'); fg.innerHTML = bodySVG('fig'); const L = (Array.isArray(hits) ? hits : []).filter(h => h && PART_NAMES[h.part]);
    const mx = Math.max(1, ...L.map(h => num(h.dmg, 0)));
    for (const h of L) { const p = parts(fg, h.part); if (p) { p.style.fill = HOT; p.style.fillOpacity = String(.35 + .65 * num(h.dmg, mx) / mx); } }
    if (!L.length) for (const p of lit(fg, null, zone || 'body')) { p.style.fill = HOT; p.style.fillOpacity = '.7'; }
    if (L.length) fg.setAttribute('aria-label', 'إصابات: ' + L.map(h => `${PART_NAMES[h.part]} ${Math.round(num(h.dmg, 0))}`).join('، '));
    card.append(fg);
    // سهم الاتجاه: بس لو hd موجود. لو facing معروف بيبقى بالنسبة لقدّامك، وإلا على البوصلة (شمال فوق)
    if (Number.isFinite(hd)) {
      const rel = ((hd - (Number.isFinite(facing) ? facing : 0)) % 360 + 360) % 360, rf = Number.isFinite(facing);
      const cp = el('div', 'dc-c'); cp.innerHTML = `<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="26" class="rg"/>${rf ? '<path d="M30 1.5v5M30 53.5v5M1.5 30h5M53.5 30h5" class="tk"/>' : '<text x="30" y="14" class="nn">ش</text>'}<g class="ar" style="transform:rotate(${rel.toFixed(0)}deg);transform-origin:30px 30px"><path d="M30 12l8 22-8-5-8 5z"/></g></svg><small>${rf ? 'ناحيتك' : 'على البوصلة'}</small>`; card.append(cp);
    }
    const r = el('div', 'dc-r'); r.append('هترجع بعد ', el('b', '', '')); card.append(r); dc.append(card); dc.hidden = false;
    if (Number.isFinite(wait) && wait > 0) { deadline = performance.now() + wait; const upd = () => { const s = Math.max(0, Math.ceil((deadline - performance.now()) / 1000)); if (r.lastChild.textContent !== String(s)) r.lastChild.textContent = s; if (!s) clearInterval(tick); }; upd(); tick = setInterval(upd, 200); } else r.hidden = true;
  },
  // رجعت: بيقفل كارت الوقعة وبيرجّع رسمة الجسم والسلسلة
  alive() { if (!mounted) return; clearInterval(tick); dc.hidden = true; dc.textContent = ''; hud.classList.remove('dead'); this.streak(0); },
  reset() { if (!mounted) return; this.alive(); kb.textContent = ''; kb.classList.remove('on'); kbAnim?.cancel(); last.sh = -1; if (wear) for (const e of wear.children) setMark(e, null); this.vitals({ sh: 0 }); clearTimeout(this._bt); $('life')?.classList.remove('struck'); if (fig) for (const a of fig.getAnimations?.({ subtree: true }) || []) a.cancel(); },
};

if (typeof document !== 'undefined') { if (document.readyState === 'loading') addEventListener('DOMContentLoaded', mount, { once: true }); else mount(); }
