// العين بتقول للشبكة إيه (PROTO 7، iface نسخة 4 عند ج-شبكة، ورا EYE2.two). أرقام بس: مفيش صورة ولا قصّة ولا بكسلات.
// التسليم الأول تسجيل بس: الحَكَم بيكتب «كان هيحكم إيه» ومابيغيّرش ضرر. الملف ده دوال صافية (من غير three)، وmain.js بيتحمّله بـimport() لما EYE2.two
//   sightOf(det, c)  ← room.sight({ a, l }) 5 مرات في الثانية، وكمان وإنت ميت
//   twoOf(h, det, c) ← two: { pt, px, pm, nc, k, age, dq?, alt? } على أي hit أو probe
//   sendOf(h, det, c, m) ← الرسالة اللي تتبعت لطلقة: hit زي النهارده ومعاها two، أو probe للي مش متأكد منه، أو null
// c (من main.js): { q: لفّة الموبايل وقت الطلقة {x,y,z,w} (motion.at)، hd: البوصلة أو null، vw, vh, now, at: وقت الطلقة، k: رقم الطلقة، slot: id => خانة، aim: eye.aim }
import { focalOf } from '../lens.js';
import { altOf } from './who.js';
export const TELL = { alt: 7,   // alt: أقصى مرشحين في two (iface 5)
  max: 7, cone: 8,        // sight: لحد 7 متعرّف عليهم، و«بنشّن على مين» = تحت العلامة أو في حدود 8°
  near: 1.6, part: .6,    // nc: «نفس البُعد» = max(1.6م، 60%)، ضعف سماح الحَكَم (iface 1-ب)
  keep: 500, wide: .9,    // nc: اللي اختفى بيفضل معدود 500 مللي، وصندوق الهدف أعرض من شخص (العرض/الطول فوق 0.9) = 2
  one: .5, dmax: 60,      // px: الماسك بيقول «شخص» من 0.5 (PIX.one)، والبُعد لحد 60م
};
const DEG = 180 / Math.PI, wrap = a => (a % 360 + 360) % 360, r1 = x => Math.round(x * 10) / 10;
// لفّ متجه بالكواتيرنيون (q v q*). q بشكل three.js: الكاميرا بتبص على ‎-z، وy لفوق مع الجاذبية
export function rot(q, [x, y, z]) {
  const { x: a, y: b, z: c, w } = q, ix = w * x + b * z - c * y, iy = w * y + c * x - a * z, iz = w * z + a * y - b * x, iw = -a * x - b * y - c * z;
  return [ix * w + iw * -a + iy * -c - iz * -b, iy * w + iw * -b + iz * -a - ix * -c, iz * w + iw * -c + ix * -b - iy * -a];
}
// شعاع بكسل (x, y) في الكادر (vw × vh) بالعالم
export function ray(q, x, y, vw, vh) { const f = focalOf(vw, vh), v = [(x - vw / 2) / f, -(y - vh / 2) / f, -1], n = Math.hypot(...v); return rot(q, v.map(e => e / n)); }
export const elOf = d => Math.asin(Math.max(-1, Math.min(1, d[1]))) * DEG;      // الميل بالجاذبية (درجة، الموجب لفوق)
const yaw = d => Math.atan2(d[0], -d[2]) * DEG;                                   // الموجب يمين، زي البوصلة
export const pitchOf = q => q ? elOf(rot(q, [0, 0, -1])) : null;                  // pt: ميل العلامة (نص الشاشة)
// البوصلة لشعاع: البوصلة بتاعة نص الشاشة + فرق الاتجاه الأفقي. null لو البوصلة مش سليمة
export const azOf = (hd, q, d) => hd == null || !q ? null : wrap(hd + yaw(d) - yaw(rot(q, [0, 0, -1])));
// نقطة الوش/الموبايل لشخص (هيكل الكشف) بالبكسل في الكادر
const headPx = o => !o?.m || !o.head ? null : { x: o.m.sx + o.head.x * o.m.k, y: o.m.sy + o.head.y * o.m.k };
const playerOf = id => id != null && id[0] !== '#' ? id : null;                   // '#none' و'#self' مش لاعبين
// اللي متعرّف عليهم: تتبع مقفول على لاعب (keep، ×8 تراكم = تقريبًا اعتقاد ≥ 0.8)، أو لون واضح (look) على العلامة دلوقتي
export function knownOf(det, aim = null) {
  const B = det.belief, L = new Map();
  for (const t of det.tracks || []) { const id = playerOf(B?.T?.get(t.tid)?.lock); if (id && !L.has(id)) L.set(id, t); }
  const a = aim?.who?.id; if (a && aim.lock === 'look' && aim.o && !L.has(a)) L.set(a, { o: aim.o, at: aim.at });
  return L;
}
// room.sight({ a, l }): a = اللاعب اللي تحت العلامة أو في حدود 8° منها، l = لحد 7 متعرّف عليهم { id, el, az, d, ms }
export function sightOf(det, c) {
  const { q, hd = null, vw, vh, now, aim = null } = c; if (!q || !vw || !vh) return { a: null, l: [] };
  const mid = rot(q, [0, 0, -1]), l = []; let a = aim?.who?.id ?? null, best = TELL.cone;
  for (const [id, t] of knownOf(det, aim)) {
    const p = headPx(t.o); if (!p) continue; const d = ray(q, p.x, p.y, vw, vh), off = Math.acos(Math.max(-1, Math.min(1, d[0] * mid[0] + d[1] * mid[1] + d[2] * mid[2]))) * DEG;
    if (!aim?.who && off <= best) { best = off; a = id; }
    const az = azOf(hd, q, d), dist = t.o?.dist;
    l.push({ id, el: r1(elOf(d)), az: az == null ? null : Math.round(az), d: Number.isFinite(dist) ? r1(Math.max(0, Math.min(TELL.dmax, dist))) : null, ms: Math.max(0, Math.round(now - (t.at ?? now))), off });
  }
  l.sort((x, y) => x.off - y.off); return { a, l: l.slice(0, TELL.max).map(({ off, ...x }) => x) };
}
// صندوق الهدف ناقص (إيد، راس، موبايل، صندوق من غير هيكل، أو لازق في حرف الكادر) = بُعد الضارب مش موثوق
export function dqOf(h, c = {}) {
  if (/hand|wrist|phone|palm/.test(h?.part || '')) return true; if (h?.o?.boxed) return true; const b = h?.box; return !!(b && c.vw && c.vh && (b.x0 <= 2 || b.y0 <= 2 || b.x1 >= c.vw - 2 || b.y1 >= c.vh - 2));
}
// nc (iface 1-ب، تعريف واحد مع المحاكي): كام شخص مش متعرّف عليه في كادري على نفس البُعد. الهدف نفسه بيتعدّ (القبول محتاج 1)
//   تتبّع اتشاف في كادرين (seen > born) أو لسه شايفينه، واللي اختفى بيفضل 500 مللي. صندوق الهدف أعرض من شخص = 2. مع dq: أي بُعد
export function ncOf(det, at, dist, dq = false, box = null) {
  const B = det.belief, T = B?.T; if (!T) return null; const near = d => dq || !(d > 0) || !(dist > 0) || Math.abs(d - dist) <= Math.max(TELL.near, TELL.part * Math.max(d, dist));
  const now = new Set((det.tracks || []).map(t => t.tid)); let n = 0;
  for (const [tid, b] of T) { if (playerOf(b.lock)) continue; const live = now.has(tid); if (!live && at - b.seen > TELL.keep) continue; if (!live && b.seen <= b.born) continue; if (near(b.pos?.dist)) n++; }
  const w = box ? (box.x1 - box.x0) / Math.max(1, box.y1 - box.y0) : 0; return Math.max(1, n) + (w > TELL.wide ? 1 : 0);
}
// two لطلقة. h: حكم الطلقة (sharp.give: who, status, box, part, dist، وsel/mul لو pixel.js بيبعتهم)
export function twoOf(h, det, c) {
  const pt = pitchOf(c.q), id = h?.who?.id ?? h?.guess ?? null, dq = dqOf(h, c), sel = h?.sel, mul = h?.mul;
  const px = (sel >= TELL.one ? 1 : 0) + (mul >= TELL.one ? 1 : 0), pm = Math.round(100 * Math.max(sel || 0, mul || 0));
  const alt = id != null && c.slot && Number.isInteger(c.slot(id)) ? [id, ...altOf(det, id)].map(c.slot).filter(Number.isInteger) : [];   // المختار مالوش slot = مفيش alt (أول alt لازم يبقى هو)
  return { pt: pt == null ? null : r1(pt), px, pm, nc: ncOf(det, c.at ?? c.now, h?.dist, dq, h?.box), k: c.k, age: Math.max(0, Math.min(1500, Math.round(c.now - (c.at ?? c.now)))), ...dq && { dq: 1 }, ...alt.length > 1 && { alt: [...new Set(alt)].slice(0, TELL.alt) } };   // nc null = مش عارف (iface 5، مش «لوحده»). alt: المختار الأول، بحد TELL.alt (الحَكَم بيقول crowd فوقها)
}
// الرسالة لطلقة في وضع التسجيل. m: الـhit بتاع النهارده من main.js (أو null). الضرر مابيتغيّرش: أي hit بيتبعت النهارده (place أو look أو من غير قفل، وفيها اللي جاي من الذاكرة لأنها بتتبعت 'place') بيتبعت زي ما هو ومعاه two
//   ممنوع hit بقفل 'see' (الشهادة): بتبقى probe. والطلقة اللي العين مش متأكدة فيها مين (unsure) وفيها اقتراح (guess) = probe: مفيش ضرر، الرد nope، وwhy 'rec' = «كان هيتقبل»، ومابتعملش keep
export function sendOf(h, det, c, m = null) {
  if (!h) return m; const two = twoOf(h, det, c);
  if (m && h.lock !== 'see') return { ...m, two };
  const target = m?.target ?? (h.status === 'unsure' ? h.guess : null) ?? null; if (target == null) return m;
  return { t: 'probe', target, lock: m ? 'see' : h.gwhy === 'mem' ? 'mem' : 'see', ...Number.isFinite(h.dist) && { dist: r1(h.dist) }, ...c.hd != null && { hd: Math.round(c.hd) }, two };
}
