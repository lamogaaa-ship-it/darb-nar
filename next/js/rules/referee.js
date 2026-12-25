// منطق الحَكَم من غير DOM ولا شبكة: net.js بينادي على الدوال دي بس.
// كل حقل جاي من لاعب بيتفحص هنا: نوعه ومداه وطوله.
import { byId } from '../weapons.js';
import { flag, heading, idList, int, isNum, num, oneOf } from './limits.js';
import { outfit } from './kit.js';

export const SAFE_MS = 2000;         // حماية بعد الرجوع
export const RESPAWN_MS = 4000;
export const MAX = 8, MAX_TEAM = 5, MAX_CAMS = 2;  // لاعبين، ومصوّرين فوقهم
// هدف القتلات بيكبر مع العدد. لحد 4: زي الأول بالظبط
export const goalOf = (mode, n) => (mode === 'teams' ? [15, 20, 25] : [10, 12, 15])[n <= 4 ? 0 : n <= 6 ? 1 : 2];
export const UNSEEN_MS = 4000;       // من غير خصم شايفك 4 ثواني: الدم يرجع
export const REGEN_PER_S = 4;
export const MAX_DIST = 200;         // أقصى مسافة بنقبلها كرقم
export const FAR_MIN = 15;           // «من بعيد»: المسافة ≥ الأكبر من ده و1.2 مدى السلاح

export const PARTS = ['head', 'chest', 'belly', 'armL', 'armR', 'legL', 'legR', 'phone'];
const ZONE_OF = { head: 'head', chest: 'body', belly: 'body', phone: 'body', armL: 'limb', armR: 'limb', legL: 'limb', legR: 'limb' };
const ZONES = ['head', 'body', 'limb'];
export const MEDAL_NAMES = { head: 'في الراس', far: 'من بعيد', revenge: 'تار', last: 'آخر طلقة', noscope: 'من غير سكوب', streak: 'سلسلة' };

// أقصى عدد رسايل في ثانية من كل نوع. العميل بيلتزم بيها، والحَكَم بيسمح بنص زيادة عشان رعشة الشبكة.
export const LIMITS = { shot: [4, 1000], near: [4, 1000], see: [2, 1000], gun: [4, 1000], kit: [3, 1000], ready: [3, 1000], sway: [12, 1000], sig: [8, 1000], team: [4, 1000], mode: [4, 1000], rules: [4, 1000], kick: [4, 1000], arm: [4, 1000], revive: [3, 1000], ask: [1, 1000], saw: [3, 1000], call: [1, 1000], rec: [2, 1000], mark: [1, 1000], open: [3, 1000], place: [4, 1000], scanning: [4, 1000], sigdrop: [1, 5000] };
export const UPS = [40, 1000];       // أقصى نبضات من لاعب واحد (سلاح سريع + اتجاه حوالي 15)
export const LATEST = ['see', 'gun', 'kit', 'ready', 'team', 'mode', 'arm', 'rec', 'place', 'scanning'];        // دول حالة مش حدث: اللي زاد عن الحد بيتأجّل وآخر قيمة بتوصل
export const BLIND = [2, 3000];      // أقصى فلاش على نفس اللاعب: اتنين في 3 ثواني، مهما كان عدد اللي بيرموا. حد الوميض نفسه (3 في الثانية) في js/fx/lens.js
export const AIR = [600, 5000];      // القنبلة بتنفجر بعد الرمية بكام مللي: أقل وأكتر وقت مقبول
export const NADES = ['frag', 'flash'], ARMS = [...NADES, 'smoke'];
// مكان وقوع القنبلة من الرامي: اتجاه البوصلة والبعد بالمتر. أي غلط = مش معروف
export const spotOf = m => ({ hd: heading(m?.hd), d: isNum(m?.d) ? Math.round(num(m.d, 0, 40) * 10) / 10 : null });
export const FLOOD = [60, 1000];
export const hostLimit = ([max, per]) => [Math.ceil(max * 1.5), per];

export const weaponOf = id => typeof id === 'string' && Object.hasOwn(byId, id) ? byId[id] : null;
export const zoneOf = (part, zone) => part ? ZONE_OF[part] : oneOf(zone, ZONES, 'body');
// اتجاه موبايل اللاعب، 10 في الثانية: بوصلة (أو null) وميل ولفّة بالدرجات، a طاقة الحركة 0..99، s: 1 مصوّب + 2 بيعمّر. أرقام صحيحة
export function cleanSway(m) {
  const pt = int(m.pt, -90, 90), rl = int(m.rl, -180, 180); if (pt === null || rl === null) return null;
  const hd = heading(m.hd); return { hd: hd === null ? null : Math.round(hd) % 360, pt, rl, a: int(m.a, 0, 99, 0), s: int(m.s, 0, 3, 0) };
}
export const inRange = (w, dist) => dist <= w.range * 3;     // بعد 3 أضعاف المدى مفيش ضربة بتتقبل

// ضربة جاية من لاعب: بترجع حقول نضيفة، أو null لو أي حاجة فيها غلط. w السلاح الحقيقي.
export function cleanHit(m, w) {
  const dist = num(m.dist, 0, MAX_DIST, null); if (dist === null || !inRange(w, dist)) return null;
  const part = m.part == null ? null : oneOf(m.part, PARTS); if (m.part != null && !part) return null;
  const zone = zoneOf(part, m.zone); if (!part && m.zone != null && !oneOf(m.zone, ZONES)) return null;
  const n = int(m.n, 1, w.pellets || 1, 1);
  return { part, zone, n, dist: Math.round(dist * 10) / 10, hd: heading(m.hd), last: flag(m.last) === true, ads: flag(m.ads) };
}

// معدّل الضرب: بيرجع رصيد جديد، أو null لو أسرع من السلاح. رصيد أربع طلقات في البداية.
export function fireGate(last, w, now) {
  const gap = 60000 / w.rpm, l = Math.max(last || 0, now - gap * 4);
  return l > now ? null : l + gap * .9;
}

// الدرع الأول وبعدين الدم. k: قوة السلاح على الدرع (shieldK)، والباقي من الطلقة بعد كسر الدرع بينزل على الدم من غير k.
// بترجع { dmg: اللي نزل من الدم، sdmg: اللي نزل من الدرع } وبتعدّل اللاعب.
export function absorb(q, dmg, k = 1) {
  const sh = q.sh || 0, sdmg = Math.min(sh, Math.round(dmg * k)), left = sdmg < sh || !dmg ? 0 : sh ? Math.max(0, Math.round(dmg - sh / k)) : dmg, d = Math.min(q.hp, left);
  q.sh = sh - sdmg; q.hp -= d; return { dmg: d, sdmg };
}

// الخوذة بتمتص أول ضربة راس وبتطير: الضربة بتتحسب جسم. بترجع المنطقة بعد الخوذة، وpopped لو طارت دلوقتي
export function helmet(q, zone) { if (zone !== 'head' || !q.helm) return { zone, popped: false }; q.helm = false; return { zone: 'body', popped: true }; }

// سجل إصابات المقتول بالأماكن، لكارت الوقعة
export function logHit(q, part, dmg) {
  const L = q.log || (q.log = []), e = L.find(x => x.part === part);
  if (e) e.dmg += dmg; else if (L.length < PARTS.length) L.push({ part, dmg });
}
export const hitsOf = q => (q.log || []).map(({ part, dmg }) => ({ part, dmg }));

// ميداليات القتلة. x: { w, zone, dist, last, ads }، streak بعد القتلة دي، revenge لو ده اللي وقّعه قبل كده
export function medals(x, streak, revenge) {
  const w = typeof x.w === 'string' ? weaponOf(x.w) : x.w, out = [];
  if (x.zone === 'head') out.push('head');
  if (w && x.dist != null && x.dist >= Math.max(FAR_MIN, w.range * 1.2)) out.push('far');
  if (revenge) out.push('revenge');
  if (x.last) out.push('last');
  if (w?.scope && x.ads === false && x.dist != null && x.dist >= 10) out.push('noscope');
  if (streak === 3 || streak === 5 || streak === 7) out.push('streak');
  return out;
}

// اللاعب بعد الرجوع أو أول الماتش. want: تجهيز اتغيّر في نص الماتش، بيتلبس دلوقتي. air: إمتى رمى كل نوع
export function fresh(p, safe) {
  if (p.want) { p.kit = p.want; p.want = null; }
  return Object.assign(p, { hp: 100, alive: true, med: 1, hidden: 0, air: {}, arm: null, rv: null, log: [], sees: [], n: 0, unseenAt: safe, lastHurt: 0, rg: 0, safe, ...outfit(p.kit) });
}

// مين شايف مين: بيرجع { id: عدد الخصوم الشايفينه }. الميت والمستخبي في الدخان والزميل مابيتعدّوش.
export function seenCounts(list, now, mates) {
  const n = {};
  for (const p of list) if (p.alive) for (const id of p.sees || []) {
    const q = list.find(z => z.id === id);
    if (q && q !== p && q.alive && !q.away && !(now < q.hidden) && !mates(p, q)) n[id] = (n[id] || 0) + 1;
  }
  return n;
}
// آخر مرة كل لاعب كان باين: sees القايمة دلوقتي، وspot وقت خروج كل واحد منها. القنبلة مابتأذيش غير حد كان باين قريب.
// الواجهة بتحسب القريبين من آخر 1500 مللي (closeTo)، والنص ثانية الزيادة لتأخير see والشبكة
export const SPOT_MS = 2000;
export function look(p, ids, now) { const s = p.spot ||= Object.create(null); for (const id of p.sees || []) if (!ids.includes(id)) s[id] = now; p.sees = ids; }
export const spotted = (p, id, now) => !!p.sees?.includes(id) || now - (p.spot?.[id] ?? -Infinity) <= SPOT_MS;
export const cleanSees = (v, p, has) => idList(v, MAX - 1, id => id !== p.id && has(id));

// الاستخبا بيداوي: بيرجع كام دم يتضاف دلوقتي (صحيح، 0 لو لسه)
export function regen(p, now, dt) {
  if (!p.alive || p.hp >= 100 || p.unseenAt == null || now - Math.max(p.unseenAt, p.lastHurt || 0) < UNSEEN_MS) { if (p.hp >= 100 || !p.alive) p.rg = 0; return 0; }
  p.rg = (p.rg || 0) + REGEN_PER_S * dt / 1000;
  if (p.rg < 4 && p.hp + p.rg < 100) return 0;
  const g = Math.min(100 - p.hp, Math.floor(p.rg + 1e-9)); p.rg -= g; return g;
}
