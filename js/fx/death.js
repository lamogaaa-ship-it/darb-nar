// رسمة الجسم (مكان الإصابة) وكارت الوقعة. عناصرهم وشكلهم هنا عشان index.html وcss/ مالهمش دعوة بيهم.
import { byId } from '../weapons.js';
import { recipe } from './recipes.js';

const CSS = `
.fxdoll{position:absolute;pointer-events:none;filter:drop-shadow(0 1px 2px #000a)}.fxdoll svg{display:block;width:100%;height:100%}.fxdoll path,.fxdoll circle{fill:#ffe9cf;fill-opacity:.28;stroke:#17120e;stroke-width:1.6;transition:fill .5s,fill-opacity .5s}
.fxdoll .h1{fill:#ff8a3c;fill-opacity:.85}.fxdoll .h2{fill:#ff3d1c;fill-opacity:1}.fxdoll .sh{fill:#33f2dc;fill-opacity:1}.fxdoll .now{transition:none}
#fxdoll{left:calc(50% - clamp(104px,22vw,170px)/2 - 40px);bottom:calc(10px + var(--b,0px));width:30px;height:54px;opacity:0;transition:opacity .35s}#fxdoll.on{opacity:1;transition:none}
#fxcard{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-1.2deg);display:none;grid-template-columns:auto 1fr auto;gap:4px 16px;align-items:center;width:min(440px,62vw);padding:14px 18px 12px;background:#17120eee;color:#ffe9cf;border-radius:16px;border-inline-start:7px solid var(--k,#ff5a1f);pointer-events:none;text-shadow:none;font-weight:600;text-align:start}
#fxcard.on{display:grid;animation:fxcard .34s cubic-bezier(.2,1.5,.5,1) .45s backwards}@keyframes fxcard{from{opacity:0;transform:translate(-50%,-30%) rotate(3deg) scale(.86)}}
#fxcard small{display:block;font-size:13px;opacity:.75;line-height:1.3}#fxcard .who{font:400 clamp(28px,calc(var(--vh1,1vh)*10),40px)/1 Lalezar,Readex,sans-serif;color:var(--k,#ff5a1f);overflow-wrap:anywhere}#fxcard .how{font-size:14px;line-height:1.4}
#fxcard .fxdoll{position:static;width:52px;height:94px;grid-row:1/3}#fxcard .dir{grid-column:2;display:flex;gap:8px;align-items:center;font-size:13px}#fxcard .dir i{width:22px;height:22px;display:block;background:var(--k,#ff5a1f);clip-path:polygon(50% 0,100% 100%,50% 74%,0 100%)}
#fxcard .back{grid-column:3;grid-row:1/3;width:70px;height:70px;border-radius:50%;display:grid;place-items:center;font:400 38px/1 Lalezar,sans-serif;background:radial-gradient(closest-side,#17120e 78%,transparent 80%),conic-gradient(var(--k,#ff5a1f) var(--p,100%),#ffe9cf33 0);padding-top:4px;align-self:center;min-height:0}
@media(prefers-reduced-motion:reduce){#fxcard.on{animation:none}}body.calm #fxcard.on{animation:none}`;
let styled = false; const style = () => { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); };

// قدامك كأنك باصص على نفسك من ورا: شمالك على شمال الشاشة
const SVG = `<svg viewBox="0 0 40 72"><circle data-p="head" cx="20" cy="8" r="6.4"/><path data-p="armL" d="M10.5 18 5 33l-1 12h4.4l1.4-11 3-7z"/><path data-p="armR" d="M29.5 18 35 33l1 12h-4.4l-1.4-11-3-7z"/><path data-p="chest" d="M12 16h16l1 14H11z"/><path data-p="belly" d="M11.2 31h17.6l-1 11H12.2z"/><path data-p="legL" d="M12 43h7.5l-1.2 27h-5.5z"/><path data-p="legR" d="M20.5 43H28l-.8 27h-5.5z"/></svg>`;
const MAP = { body: 'chest', limb: 'armR' };
const doll = () => { const d = document.createElement('div'); d.className = 'fxdoll'; d.innerHTML = SVG; return d; };

export class Doll {
  constructor(host) { style(); this.el = doll(); this.el.id = 'fxdoll'; host?.append(this.el); this.parts = {}; for (const e of this.el.querySelectorAll('[data-p]')) this.parts[e.dataset.p] = e; }
  show(part, shield) { const e = this.parts[MAP[part] || part] || this.parts.chest; this.el.classList.add('on'); e.classList.add('now', shield ? 'sh' : 'h2'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('now', 'sh', 'h2'), 420); clearTimeout(this.t); this.t = setTimeout(() => this.el.classList.remove('on'), 1700); }
  hide() { clearTimeout(this.t); this.el.classList.remove('on'); }
}

export class DeathCard {
  constructor(host) { style(); this.el = document.createElement('div'); this.el.id = 'fxcard'; host?.append(this.el); }
  // كل الحقول اختيارية: اللي مش موجود سطره مابيظهرش
  show({ name, weapon, dist, left, hits, dir, wait = 4000, part } = {}) {
    const el = this.el, w = byId[weapon], col = recipe(weapon).col.map(v => Math.round(v * 255)); el.innerHTML = ''; el.style.setProperty('--k', `rgb(${col})`); el.className = '';
    const d = doll(), sum = {}; for (const h of Array.isArray(hits) && hits.length ? hits : part ? [{ part, dmg: 60 }] : []) { const k = MAP[h.part] || h.part; sum[k] = (sum[k] || 0) + (+h.dmg || 1); } for (const k in sum) d.querySelector(`[data-p="${CSS_OK.has(k) ? k : 'chest'}"]`)?.classList.add(sum[k] >= 45 ? 'h2' : 'h1'); el.append(d);
    const mid = document.createElement('div'), sm = document.createElement('small'), who = document.createElement('div'), how = document.createElement('div'); sm.textContent = 'وقّعك'; who.className = 'who'; who.textContent = name || 'خصم'; how.className = 'how';
    how.textContent = [w ? 'بـ' + w.name : weapon === 'frag' ? 'بقنبلة' : '', Number.isFinite(dist) && dist > 0 ? `من ${Math.max(1, Math.round(dist))} متر` : '', Number.isFinite(left) ? `وفاضله ${Math.round(left)} دم` : ''].filter(Boolean).join('، '); mid.append(sm, who, how); el.append(mid);
    if (Number.isFinite(dir)) { const r = document.createElement('div'), i = document.createElement('i'), t = document.createElement('span'); r.className = 'dir'; i.style.transform = `rotate(${dir + Math.PI / 2}rad)`; t.textContent = 'الضربة جت من هنا'; r.append(i, t); el.append(r); }
    const b = document.createElement('div'); b.className = 'back'; b.setAttribute('aria-label', 'راجع بعد'); el.append(b); clearInterval(this.t); const end = performance.now() + wait, tick = () => { const l = Math.max(0, end - performance.now()); b.textContent = Math.ceil(l / 1000); b.style.setProperty('--p', l / wait * 100 + '%'); if (!l) clearInterval(this.t); }; tick(); this.t = setInterval(tick, 100); void el.offsetWidth; el.className = 'on';
  }
  hide() { clearInterval(this.t); this.el.className = ''; }
}
const CSS_OK = new Set(['head', 'chest', 'belly', 'armL', 'armR', 'legL', 'legR']);
