// أرقام الضرر: الحسبة والتجميع بس. من غير DOM ولا three، واختباره tests/dmg.mjs بـNode. الرسم في js/fx/index.js (drawNums).
//   fire(key, foe, shot, now, soft)  طلقتي لمست خصم: نفس حسبة الحَكَم فورًا (cleanHit ثم helmet ثم damage ثم absorb). foe = { hp, sh, helm }، وshot = رسالة hit نفسها. null = مالهاش رقم
//   confirm(key, m, now)             رد الحَكَم (رسالة hp): بيظبط الرقم بهدوء. false = مش من طلقة متوقّعة (قنبلة أو غارة)، و'late' = طلقة اتعدّت مرفوضة وردّها جه بعد المهلة (صوتها طلع خلاص)
//   add(key, hp, sh, head, now)      رقم مؤكد على طول (تدريب، قنبلة، المعرض)
//   kill(key, now)                   الرقم الأخير بيبقى علامة قتل. بعد رد الحَكَم بس
//   step(now)                        كل فريم: اللي الحَكَم ماردّش عليه بيبهت، واللي خلص بيفضي
// رقم واحد لكل خصم طول ما الإصابات ورا بعض (OPEN)، وكل خانة فيها رقمين: الدم والدرع. كل الأماكن محجوزة من الأول.
import { byId, damage } from '../weapons.js';
import { absorb, cleanHit, helmet } from '../rules/referee.js';

export const OPEN = 900, PER = 3, MAX = 6;         // القفل بعد كام مللي من غير إصابة، وأقصى أرقام على الخصم وعلى الشاشة
export const LATE = 1400, SOFT_LATE = 2600;        // الحَكَم ماردّش: مرفوضة. المعلّقة (soft) بتستنى أكتر
export const LOST = 8000;                          // والرد اللي بيتأخر أكتر من كده غريب
export const FULL = 420, LIFE = 760;               // الرقم واضح لحد إمتى بعد آخر إصابة، وبيختفي إمتى
export const DROP = 150, KILL = 950, FIX = 170;    // مدة بهتان المرفوض، وعلامة القتل، وتعديل الرقم
export const WAIT = 240;                           // «مجمّعة بس»: الرقم بيطلع بعد ما الرش يقف بكده
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
const weight = s => (s.hp > 0) + (s.sh > 0) || 1;

export class Hits {
  constructor() {
    this.slots = Array.from({ length: MAX }, () => ({ on: false, gen: 0, key: null, hp: 0, sh: 0, fh: 0, fs: 0, fix: -1e9, heads: 0, n: 0, sure: 0, born: 0, at: 0, end: '', endAt: 0, soft: false, ax: 0, ay: 0, pos: null, x: 0, y: 0, side: 0, set: false }));
    this.pend = Array.from({ length: 40 }, () => ({ on: false, id: 0, key: null, slot: null, gen: 0, hp: 0, sh: 0, head: false, popped: false, soft: false, w: '', dist: 0, part: null, hd: null, at: 0, lost: 0 }));
    this.id = 0; this.q = { hp: 0, sh: 0, helm: false }; this.r = { slot: null, hp: 0, sh: 0, zone: 'body', broke: false, popped: false };
  }
  clear() { for (const s of this.slots) s.on = false; for (const p of this.pend) { p.on = false; p.lost = 0; } }
  get busy() { for (const s of this.slots) if (s.on) return true; for (const p of this.pend) if (p.on) return true; return false; }

  // ---------- الخانات ----------
  open(key, now, soft = false) {
    let s = null; for (const e of this.slots) if (!e.on) { s = e; break; } if (!s) { s = this.slots[0]; for (const e of this.slots) if (e.at < s.at) s = e; }
    s.on = true; s.gen++; s.key = key; s.hp = s.sh = s.fh = s.fs = s.heads = s.n = s.sure = 0; s.fix = -1e9; s.born = s.at = now; s.end = ''; s.endAt = 0; s.soft = soft; s.pos = null; s.side = 0; s.set = false; return s;
  }
  // الخانة المفتوحة للخصم ده، أو واحدة جديدة
  slot(key, now, soft) { for (const s of this.slots) if (s.on && !s.end && s.key === key && s.soft === soft && now - s.at < OPEN) return s; return this.open(key, now, soft); }
  put(s, hp, sh, head, now) { s.hp += hp; s.sh += sh; s.fix = -1e9; s.n++; s.at = now; if (head) s.heads++; this.trim(s); }
  // الزحمة: القديم بيمشي الأول، واللي لسه متضاف مابيتشالش
  trim(keep) {
    for (const [same, top] of [[true, PER], [false, MAX]]) for (;;) {
      let n = 0, old = null; for (const s of this.slots) { if (!s.on || same && s.key !== keep.key) continue; n += weight(s); if (s !== keep && (!old || s.at < old.at)) old = s; }
      if (n <= top || !old) break; old.on = false;
    }
  }
  add(key, hp, sh, head, now) { const s = this.slot(key, now, false); this.put(s, hp, sh, head, now); s.sure++; return s; }

  // ---------- طلقتي قبل رد الحَكَم ----------
  fire(key, foe, shot, now, soft = false) {
    const w = byId[shot.w], h = w && cleanHit(shot, w); if (!h) return null; const q = this.q; q.hp = foe.hp ?? 100; q.sh = foe.sh || 0; q.helm = !!foe.helm;
    for (const p of this.pend) if (p.on && p.key === key) { q.hp -= p.hp; q.sh = Math.max(0, q.sh - p.sh); if (p.popped) q.helm = false; } if (q.hp <= 0) return null;   // اللي في السكة بيوقّعه خلاص: نستنى الحَكَم
    const { zone, popped } = helmet(q, h.zone), had = q.sh, { dmg, sdmg } = absorb(q, damage(w, zone, h.dist, h.n), w.shieldK), s = this.slot(key, now, soft), head = zone === 'head'; this.put(s, dmg, sdmg, head, now);
    let p = this.pend[0]; for (const e of this.pend) if (e.on === p.on ? e.id < p.id : p.on) p = e; p.on = true; p.lost = 0; p.id = ++this.id; p.key = key; p.slot = s; p.gen = s.gen; p.hp = dmg; p.sh = sdmg; p.head = head; p.popped = popped; p.soft = soft; p.w = w.id; p.dist = h.dist; p.part = h.part; p.hd = h.hd; p.at = now;
    const r = this.r; r.slot = s; r.hp = dmg; r.sh = sdmg; r.zone = zone; r.popped = popped; r.broke = had > 0 && !q.sh; return r;
  }
  // الرد بييجي بالترتيب ومن غير رقم للطلقة: بنعرفها من السلاح والمسافة والجزء والاتجاه. اللي قبلها ومارجعش ليها رد = مرفوضة
  confirm(key, m, now) {
    let hit = null, same = null; for (const p of this.pend) { if (!p.on || p.key !== key || p.w !== m.w) continue; if (p.dist === m.dist && p.part === (m.part ?? null) && p.hd === (m.hd ?? null) && (!hit || p.id < hit.id)) hit = p; if (!p.soft && (!same || p.id < same.id)) same = p; }
    if (!hit) for (const p of this.pend) if (p.lost && !p.on && p.key === key && p.w === m.w && p.dist === m.dist && p.part === (m.part ?? null) && p.hd === (m.hd ?? null) && now - p.lost < LOST) { p.lost = 0; return 'late'; }
    hit ||= same; if (!hit) return false; if (!hit.soft) for (const p of this.pend) if (p.on && !p.soft && p.id < hit.id) this.refuse(p, now);
    hit.on = false; const s = hit.slot; if (!s.on || s.gen !== hit.gen || s.end) return true; s.sure++; s.soft = false; const dh = (m.dmg || 0) - hit.hp, ds = (m.sdmg || 0) - hit.sh, head = m.zone === 'head'; if (head !== hit.head) s.heads += head ? 1 : -1;
    if (dh || ds) { this.ease(s, now); s.hp += dh; s.sh += ds; this.trim(s); } return true;
  }
  ease(s, now) { const h = this.shown(s, now, 'hp'), v = this.shown(s, now, 'sh'); s.fh = h; s.fs = v; s.fix = now; }
  refuse(p, now) {
    p.on = false; const s = p.slot; if (!s.on || s.gen !== p.gen || s.end) return; if (--s.n <= 0) { s.end = 'drop'; s.endAt = now; return; }   // مفيش طلقة اتحسبت: بيبهت بسرعة برقمه
    this.ease(s, now); s.hp -= p.hp; s.sh -= p.sh; if (p.head) s.heads--;
  }
  kill(key, now) {
    for (const p of this.pend) if (p.on && p.key === key) this.refuse(p, now);
    let s = null; for (const e of this.slots) if (e.on && e.key === key && e.end !== 'drop' && e.end !== 'kill' && (!s || e.at > s.at)) s = e; for (const e of this.slots) if (e.on && e.key === key && e !== s) e.on = false;
    s ||= this.open(key, now); s.end = 'kill'; s.endAt = now; return s;
  }
  step(now) {
    for (const p of this.pend) if (p.on && now - p.at > (p.soft ? SOFT_LATE : LATE)) { this.refuse(p, now); p.lost = now; }
    for (const s of this.slots) if (s.on && (s.end ? now - s.endAt >= (s.end === 'kill' ? KILL : DROP) : now - s.at >= (s.soft ? SOFT_LATE : OPEN))) s.on = false;
  }

  // ---------- اللي بيتعرض ----------
  // which: 'hp' أو 'sh'. بعد تعديل الحَكَم بيعدّ للرقم الجديد بدل ما ينط
  shown(s, now, which) { const to = s[which], k = clamp((now - s.fix) / FIX); return k >= 1 ? to : (which === 'hp' ? s.fh : s.fs) + (to - (which === 'hp' ? s.fh : s.fs)) * k; }
  // 0..1. sum: «مجمّعة بس»
  alpha(s, now, sum = false) {
    if (!s.on) return 0; if (s.end === 'kill') return 1 - clamp((now - s.endAt - KILL + 260) / 260); let t = now - s.at; if (s.soft) t = Math.min(t, FULL); else if (sum) t -= WAIT; if (t < 0) return 0; const k = clamp((t - FULL) / (LIFE - FULL)), a = (1 - k * k) * (s.soft ? .45 : 1) * (sum && !s.soft ? clamp(t / 60) : 1);
    return s.end === 'drop' ? a * (1 - clamp((now - s.endAt) / DROP)) : a;
  }
}
