// حَكَم اللوت (PLAY_PLAN 5.1 و5.4): دوال صافية من غير DOM ولا شبكة، وnet.js هو اللي بيبعت. الأرقام من gear.js بس.
// الحَكَم بيختار الاتجاه والخطوات واللي جوه الصندوق، وبيقرر مين أخده. اللاعب بيبعت عدد خطواته بس، والحَكَم بيقيسه على الوقت.
import { BOXES, DROPS, GIFTS, POWERS, VESTS } from '../gear.js';
import { byId } from '../weapons.js';
import { oneOf } from './limits.js';
import { RARE, TIERS } from './slots.js';

export const AREAS = Object.keys(DROPS.areas);
export const areaOf = v => oneOf(v, AREAS, null);
export const after = (now, [a, b], r = Math.random) => now + a + Math.round((b - a) * r());
// عدد الخطوات: بين نص أقصى المكان وآخره. المتأخر أقرب بخطوتين. أوضة 2..4، شقة 4..8، مفتوح 8..15
export function stepsOf(area, r = Math.random, behind = false) {
  const max = DROPS.areas[area] ?? DROPS.areas[DROPS.area], lo = Math.ceil(max / 2), s = lo + Math.min(max - lo, Math.floor(r() * (max - lo + 1)));
  return Math.max(DROPS.min, s - (behind ? DROPS.behind : 0));
}
// اللي ممكن يطلع فعلًا: السلاح النادر لازم يكون في weapons.js
export const can = what => !RARE.includes(what) || Object.hasOwn(byId, what);
export function tierOf(r = Math.random) { const L = TIERS.filter(t => BOXES[t].has.some(can)), sum = L.reduce((s, t) => s + BOXES[t].w, 0); let x = r() * sum; for (const t of L) if ((x -= BOXES[t].w) < 0) return t; return L[0]; }
export function giftOf(tier, r = Math.random) { const L = BOXES[tier].has.filter(can); return L[Math.min(L.length - 1, Math.floor(r() * L.length))] || 'ammo'; }
// الفريق المتأخر في القتلات (في الفرق بس). تعادل = مفيش
export function behindTeam(players, teams) {
  if (!teams) return null; const k = [0, 1].map(t => players.reduce((s, p) => s + (p.team === t ? p.kills : 0), 0));
  return k[0] === k[1] ? null : k[0] < k[1] ? 0 : 1;
}
// صندوق جديد. need: خطوات كل فريق (الفرق) أو للكل
export function newDrop(n, now, area, players, teams, r = Math.random) {
  const tier = tierOf(r), what = giftOf(tier, r), hd = Math.floor(r() * 360), base = stepsOf(area, r), late = behindTeam(players, teams);
  const need = late === null ? [base, base] : [0, 1].map(t => t === late ? Math.max(DROPS.min, base - DROPS.behind) : base);
  return { id: 'l' + n, hd, tier, what, need, at: now, by: null };
}
export const needOf = (d, p) => d.need[p.team === 1 ? 1 : 0];
export const dropMsg = (d, p) => ({ t: 'drop', id: d.id, hd: d.hd, steps: p ? needOf(d, p) : d.need[0], tier: d.tier });
// هل اللاعب ده يقدر يبدأ يفتح؟ o من cleanOpen. بيرجع null لو تمام، أو السبب:
// gone الصندوق مش موجود أو اتاخد، far لسه ماوصلش، fast أسرع من 3 خطوات في الثانية (أو عدد خطوات مايتمشيش في الوقت ده)
export function openWhy(d, p, o, now) {
  if (!d || d.by || o.id !== d.id) return 'gone';
  const need = needOf(d, p), s = (now - d.at) / 1000; if (o.steps < need) return 'far';
  if (s * DROPS.rate < need || o.steps > s * DROPS.rate + DROPS.slack / 1000 * DROPS.rate) return 'fast';
  return null;
}
// اللي في الصندوق بيتدّي للاعب. بيرجع true لو الدم أو الدرع اتغيّروا (رسالة hp)
export function give(p, what, now) {
  if (what === 'plate') { const sh = Math.max(p.sh, Math.min(VESTS.heavy.sh, p.sh + GIFTS.plate)); const up = sh !== p.sh; p.sh = sh; return up; }
  if (what === 'med') p.med = Math.min(3, (p.med || 0) + GIFTS.med);
  else if (what === 'nades') { p.frag = (p.frag || 0) + GIFTS.frag; p.tac = (p.tac || 0) + GIFTS.tac; }
  else if (what === 'double') p.double = now + POWERS.double.ms;
  else if (what === 'scout') { p.scout = now + POWERS.scout.ms; p.ping = now; }
  else if (RARE.includes(what)) p.rare = what;   // لحد ما يقع
  return false;   // ammo: الخزنة عند اللاعب نفسه. mask: رسم عند الكل من رسالة taken نفسها، والحَكَم مالوش دعوة بيه
}
// اللي هياخده اللاعب ده فعلًا: نسخة قديمة (hello من غير rare، قبل 0.9.2) مابتعرفش تمسك سلاح نادر، فبتاخد ضرر مضاعف من نفس الصندوق بداله
export const fit = (p, what) => RARE.includes(what) && !p.rareOk ? 'double' : what;
// مضاعف ضرر السلاح دلوقتي
export const boost = (p, now) => p.double > now ? POWERS.double.k : 1;
