// اتجاهات الماتش: رادار الكشّاف، وعلامة الزميل على شريط الاتجاه، وزرار «علّم». كله من البوصلة، فلو مش موثوقة مفيش حاجة بتترسم.
//   dirs.bind({ heading, on, teams, allowed, send, sound })   heading(): درجات أو null. on(): عايش والماتش شغّال. teams(): فرق. allowed(): مفتاح «مؤشر الاتجاه»
//   «حركة أقل» (body.calm): القوس بينقل لمكانه على طول من غير ما يلف
//   المفتاح رسم عند اللاعب: الحَكَم بيبعت radar حتى لو مقفول، والشاشة هي اللي مابترسمش (لا قوس ولا شريط ولا «علّم»)
//   dirs.radar(l)                [[id, deg]] من الحَكَم كل ثانية لمدة 5. قوس عريض مش نقطة: الغلطة المتوقعة 33 لـ54 درجة
//   dirs.mark(id, hd, kind, name)  علامة زميل. بترجّع true لو جديدة (مش تكرار لعلامته اللي لسه باينة)
//   dirs.frame(now)              من اللفة الرئيسية. من غير رادار ولا علامة: بيشوف الزرار 4 مرات في الثانية وبس
//   dirs.clear()
// العلامة اتجاه كاميرا الزميل من مكانه هو، فلو بعيد عنك الناحية تقريبية. عشان كده عريضة ومكتوب عليها اسمه.
import { turn } from '../heading.js';
import { icon } from './icons.js';

export const KIND = { foe: ['pin', 'خصم'], go: ['arrow', 'تعالوا'], help: ['med', 'محتاجك'] };
const SWEEP = 1700, MARK = 6000, SIDE = 75, GONE = 1500, BACK = 400, REST = 1100, R = 90;   // مللي ودرجات. REST: الحَكَم بيقبل علامة في الثانية
const calm = () => document.body.classList.contains('calm'), $ = id => document.getElementById(id), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
let io = {}, arcs = new Map(), marks = new Map(), can = false, flip = 0, next = 0, sent = -1e9, shown = [false, false];

const pie = half => { const a = half * Math.PI / 180, x = (Math.sin(a) * R).toFixed(1), y = (-Math.cos(a) * R).toFixed(1); return `<path d="M-${x} ${y}A${R} ${R} 0 0 1 ${x} ${y}"/>`; };
const ARC = pie(34) + pie(23) + pie(12);   // تلات طبقات شفافة فوق بعض: الحرف بيدوب، فباين إنه تقريبي
const show = (i, el, on) => { if (shown[i] !== on) { shown[i] = on; el.classList.toggle('on', on); } };

function button(now, hd) {
  const ok = hd !== null && !!io.teams() && io.allowed(); if (ok === can) { flip = 0; return; } flip ||= now;
  if (now - flip < (io.teams() && io.allowed() ? ok ? BACK : GONE : 0)) return; can = ok; flip = 0; document.body.classList.toggle('can-ping', can);   // رعشة البوصلة ثانية مابتخلّيش الزرار يظهر ويختفي
}

export const dirs = {
  get can() { return can; },
  bind(o) {
    io = o; const b = $('ping'); if (!b || b.dataset.bound) return; b.dataset.bound = 1; b.insertAdjacentHTML('afterbegin', icon('pin', 'ic')); $('sweep').innerHTML = '<svg viewBox="-100 -100 200 200" aria-hidden="true"></svg>';
    b.addEventListener('pointerdown', e => { if (e.button > 0) return; e.preventDefault(); const now = performance.now(), hd = io.heading(); if (!io.on() || hd === null || now - sent < REST) return; sent = now; io.send({ t: 'mark', hd, kind: 'foe' }); io.sound?.(); b.classList.add('did'); setTimeout(() => b.classList.remove('did'), REST); });
  },
  radar(l) {
    if (!Array.isArray(l)) return; const now = performance.now(), svg = $('sweep').firstElementChild; for (const x of l.slice(0, 8)) {
      if (!Array.isArray(x) || !Number.isFinite(x[1])) continue; let a = arcs.get(x[0]); if (!a) { a = { g: document.createElementNS('http://www.w3.org/2000/svg', 'g'), at: x[1] }; a.g.innerHTML = ARC; svg.append(a.g); arcs.set(x[0], a); } a.to = x[1]; a.end = now + SWEEP;
    }
  },
  mark(id, hd, kind, name) {
    if (!Number.isFinite(hd)) return false; const k = Object.hasOwn(KIND, kind) ? kind : 'foe', old = marks.get(id), now = performance.now(), m = old || { e: document.createElement('div') }; m.hd = hd; m.end = now + MARK;
    if (!old) { marks.set(id, m); $('bear').append(m.e); } if (m.k !== k || m.name !== name) { m.k = k; m.name = name; m.e.className = 'mk ' + k; m.e.innerHTML = icon(KIND[k][0]); const n = document.createElement('bdi'); n.textContent = name; m.e.append(n); } return !old;
  },
  frame(now) {
    const live = arcs.size || marks.size; if (!live && now < next) return; const hd = io.heading(); if (now >= next) { next = now + 250; button(now, hd); } if (!live) return;
    for (const [id, a] of arcs) { if (now >= a.end || !io.on()) { a.g.remove(); arcs.delete(id); continue; } if (hd === null) continue; a.at += calm() ? turn(a.to, a.at) : turn(a.to, a.at) * .18; a.g.setAttribute('transform', `rotate(${turn(a.at, hd).toFixed(1)})`); a.g.style.opacity = clamp((a.end - now) / 500, 0, 1).toFixed(2); }
    for (const [id, m] of marks) { if (now >= m.end) { m.e.remove(); marks.delete(id); continue; } if (hd === null) continue; const d = turn(m.hd, hd), x = clamp(d / SIDE, -1, 1); m.e.style.transform = `translateX(calc(${x.toFixed(3)} * (var(--sw) / 2 - 50%)))`; const off = Math.abs(d) > SIDE ? d < 0 ? 'l' : 'r' : ''; if (m.off !== off) m.e.dataset.off = m.off = off; m.e.style.opacity = clamp((m.end - now) / 500, 0, 1).toFixed(2); }
    show(0, $('sweep'), arcs.size > 0 && hd !== null && io.allowed()); show(1, $('bear'), marks.size > 0 && hd !== null && io.allowed());
  },
  clear() { for (const a of arcs.values()) a.g.remove(); for (const m of marks.values()) m.e.remove(); arcs.clear(); marks.clear(); can = false; flip = next = 0; document.body.classList.remove('can-ping'); if ($('sweep')) { show(0, $('sweep'), false); show(1, $('bear'), false); } },
};
