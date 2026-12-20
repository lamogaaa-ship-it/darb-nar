// سحابة الدخان: كتل كتيرة بتلف حوالين اللاعب اللي جواها وبتغطيه كله، ومكانها من النقط المنعّمة (chest/box) للرسم بس.
// المكان بيتحفظ كاتجاه في العالم، فالسحابة بتفضل مكانها لما الموبايل يلف.
import * as THREE from 'three';
import { PUFF, FOG } from './quads.js';

const MAX = 34, COUNT = [12, 22, MAX], BUDGET = [2.6, 4.2, 6]; // BUDGET: أقصى مساحة رسم بعدد الشاشات، عشان السحابة القريبة ماتهنّجش
const HOLD = .5; // أقل ثواني بين قفل الدخان وفتحه (عليك وعلى أي لاعب): دخول وخروج ورا بعض مايبقوش وميض. أول مرة بتبدأ على طول
const IN = .8, OUT = .9, LOST = 2.2;
const PUFFS = Array.from({ length: MAX }, (_, i) => { const f = v => v - Math.floor(v), a = f(.5 + i * .7548777), b = f(.5 + i * .5698403), c = f(i * .6180339); return { a: a * 6.283, r: i % 3 ? .42 + .58 * Math.sqrt(c) : .28 * c, y: 1 - b * 2, s: .78 + c * .5, seed: i * 1.37, w: (i % 2 ? 1 : -1) * (.16 + a * .2) }; });
const LIGHT = [.90, .92, .935], DARK = [.70, .73, .755], MINE = [.80, .825, .84];

export class Clouds {
  constructor() { this.list = Array.from({ length: 6 }, () => ({ on: false, id: null, dir: new THREE.Vector3(), goal: new THREE.Vector3(), w: 0, h: 0, gw: 0, gh: 0, left: 0, age: 0, lost: 9, a: 0, set: false })); this.v = new THREE.Vector3(); this.me = { a: 0, left: 0, t: 0, on: false, turn: HOLD }; }
  clear() { for (const c of this.list) c.on = false; Object.assign(this.me, { a: 0, left: 0, on: false, turn: HOLD }); }
  get live() { return this.me.a > .004 || this.me.left > 0 || this.me.on || this.list.some(c => c.on); }
  get(id) { for (const c of this.list) if (c.on && c.id === id) return c; return null; }
  // سحابة شغّالة على نفس اللاعب بتكمّل من مكانها، مابتبدأش من الصفر
  start(id, ms) { let c = this.get(id); if (c) { c.left = ms / 1000; c.fixed = false; return c; } c = this.list.find(c => !c.on) || this.list.reduce((a, b) => a.left < b.left ? a : b); Object.assign(c, { on: true, id, left: ms / 1000, age: 0, lost: 9, a: 0, set: false, fixed: false, open: true, turn: HOLD, gone: 0, fade: 0 }); return c; }
  stop(id) { const c = this.get(id); if (c) c.left = Math.min(c.left, .5); }
  // نقطة في العالم ونص قطر بالمتر
  put(c, p, rw, rh) { const d = Math.max(.6, p.length()); c.goal.copy(p).divideScalar(d); c.gw = rw / d; c.gh = rh / d; c.lost = 0; this.snap(c); }
  snap(c) { if (!c.set) { c.set = true; c.dir.copy(c.goal); c.w = c.gw; c.h = c.gh; } }
  // من اللاعب الظاهر: السحابة من فوق راسه لحد رجله حتى لو رجله مش باينة
  wrap(c, v, fx) {
    const p = v.pts, u = Math.max(p.head.r * .95, Math.hypot(p.shL.x - p.shR.x, p.shL.y - p.shR.y) / 2, 4), top = p.head.y - u * 1.9, low = Math.max(v.box.y + v.box.h, (p.shL.y + p.shR.y) / 2 + u * 6.4), x0 = Math.min(v.box.x, v.chest.x - u * 2.6), x1 = Math.max(v.box.x + v.box.w, v.chest.x + u * 2.6), hh = (low - top) / 2;
    fx.ray((x0 + x1) / 2, (top + low) / 2, c.goal); c.gw = Math.max((x1 - x0) * .62, hh * .62) / fx.k; c.gh = hh / fx.k; c.lost = 0; this.snap(c);
  }
  step(dt, fx) {
    const { w, h, q, B, F } = fx, m = this.me; m.t += dt; if (m.left > 0) m.left -= dt; m.turn += dt; if (m.left > 0 !== m.on && m.turn >= HOLD) { m.on = !m.on; m.turn = 0; } m.a += ((m.on ? 1 : 0) - m.a) * Math.min(1, dt * (m.on ? 2.6 : 3.4)); if (!m.on && m.a < .01) m.a = 0;
    for (const c of this.list) {
      if (!c.on) continue; c.left -= dt; c.age += dt; c.lost += dt; c.turn += dt; if (c.left > OUT !== c.open && c.turn >= HOLD) { c.open = !c.open; c.turn = 0; c.fade = 1 / Math.max(HOLD, c.left); } c.gone = Math.max(0, Math.min(1, c.gone + dt * (c.open ? -1 / HOLD : c.fade))); if (c.left <= 0 && c.gone >= 1) { c.on = false; continue; }
      const v = c.fixed ? null : fx.find(c.id); if (v) this.wrap(c, v, fx); if (!c.set) continue; const e = Math.min(1, dt * 9); c.dir.lerp(c.goal, e).normalize(); c.w += (c.gw - c.w) * e; c.h += (c.gh - c.h) * e;
      c.a += ((c.fixed || c.lost < LOST ? 1 : 0) - c.a) * Math.min(1, dt * 6); if (c.a < .01 || !fx.spot(c.dir, this.v)) continue;
      const W = c.w * fx.k, H = c.h * fx.k, x = this.v.x, y = this.v.y; if (x + W * 1.7 < 0 || x - W * 1.7 > w || y - H * 1.7 > h || y + H * 1.7 < 0) continue;
      const grow = 1 - Math.pow(1 - Math.min(1, c.age / IN), 3), gone = c.gone, base = Math.max(W * 1.25, H * .74) * (.4 + .6 * grow) * (1 + gone * .3), area = Math.min(base, w) * Math.min(base, h), n = Math.max(7, Math.min(COUNT[q], Math.floor(BUDGET[q] * w * h / area))), fat = 1 + (1 - n / MAX) * .5;
      for (let i = 0; i < n; i++) {
        const p = PUFFS[i], t = p.a + c.age * p.w * (1 + 1.6 * (1 - grow)), deep = Math.sin(t), s = base * p.s * fat, px = x + Math.cos(t) * p.r * W * .95 * grow, py = y + (p.y * .82 * grow + (1 - grow) * .85) * H - gone * gone * H * .5 + Math.sin(c.age * .8 + p.seed) * H * .05, tone = .5 + .5 * deep, C = fx.tmp;
        for (let j = 0; j < 3; j++) C[j] = DARK[j] + (LIGHT[j] - DARK[j]) * tone; B.put(px, py, s, s, p.seed + c.age * p.w * .5, 0, PUFF, 0, p.seed, c.age + p.seed, .95 * gone + .35 * (1 - grow), 0, C[0], C[1], C[2], c.a * Math.min(1, .5 + grow) * .97);
      }
    }
    // جوه الدخان: الأطراف مقفولة والنص مفتوح شوية عشان تعرف تلعب. طبقة ورا السلاح وطبقة أخف قدامه
    if (m.a > .004) { const a = m.a, D = Math.max(w, h) * 1.02; B.put(w / 2, h / 2, w, h, 0, 0, FOG, .97 * a, .3, m.t, 0, 0, MINE[0], MINE[1], MINE[2], 1); if (q) F.put(w / 2, h / 2, w, h, 0, 0, FOG, .42 * a, .62, m.t * 1.35 + 40, 0, 0, MINE[0], MINE[1], MINE[2], 1);
      for (let i = 0, n = q * 3; i < n; i++) { const p = PUFFS[i], t = m.t * .16 * (i % 2 ? 1 : -1) + i * 6.283 / n; B.put(w / 2 + Math.cos(t) * w * .52, h / 2 + Math.sin(t) * h * .6, D * .46, D * .46, t, 0, PUFF, 0, p.seed, m.t + p.seed, .12, 0, LIGHT[0], LIGHT[1], LIGHT[2], a * .8); } }
  }
}
