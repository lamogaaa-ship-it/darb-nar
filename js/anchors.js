// نقط تثبيت للرسم بس: بتاخد نقط الجسم اللي الكشف بيطلّعها أصلًا وتنعّمها، عشان الكارت وسلاح الخصم
// والمؤثرات يركبوا على اللاعب. حساب الضرب مابيعدّيش من هنا خالص.
// النقط متخزنة كاتجاهات في العالم الثابت، فلفّة الموبايل مابتبوّظش التنعيم.
import { focalOf, CW } from './lens.js';

const NAMES = { shL: 11, shR: 12, elL: 13, elR: 14, wrL: 15, wrR: 16, hipL: 23, hipR: 24, knL: 25, knR: 26, anL: 27, anR: 28 };
const KEYS = ['head', ...Object.keys(NAMES)];
export const KEEP = 2000;              // «آخر مكان» بيفضل ثانيتين
const HOLD = 380, LEAD = 90;           // بعد كام مللي من غير كشف نبدأ نبهت، وأقصى توقّع لقدام

const rot = (q, x, y, z, o) => { const { x: a, y: b, z: c, w } = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[0] = x + w * tx + b * tz - c * ty; o[1] = y + w * ty + c * tx - a * tz; o[2] = z + w * tz + a * ty - b * tx; return o; };

// One Euro: هادي لما الهدف واقف، وسريع لما يتحرك
const alpha = (cut, dt) => { const t = 1 / (2 * Math.PI * cut); return 1 / (1 + t / dt); };
class Euro {
  constructor(min, beta) { this.min = min; this.beta = beta; this.x = null; this.v = 0; }
  put(x, dt) {
    if (this.x === null) { this.x = x; return x; }
    const raw = (x - this.x) / dt; this.v += (raw - this.v) * alpha(1.2, dt);
    return this.x += (x - this.x) * alpha(this.min + this.beta * Math.abs(this.v), dt);
  }
}
const point = () => ({ d: [new Euro(1.2, 9), new Euro(1.2, 9), new Euro(1.2, 9)], v: 0, out: { x: 0, y: 0, v: 0 } });

export class Anchors {
  constructor() { this.map = new Map(); this.list = []; this.tmp = [0, 0, 0]; this.inv = { x: 0, y: 0, z: 0, w: 1 }; }
  clear() { this.map.clear(); this.list.length = 0; }

  // بعد كل كشف. who(o) بترجع { id, ally, conf } للاعب معروف، أو null لأي حد تاني. q لفّة الكاميرا وقت اللقطة.
  see(people, at, q, who) {
    const taken = new Set();
    for (const o of people) {
      const r = who(o); if (!r || taken.has(r.id)) continue; taken.add(r.id);
      const m = o.m, f = focalOf(m.vw, m.vh) / m.k, H = CW * m.h / m.w; let e = this.map.get(r.id);
      if (!e || at - e.at > 900) { e = { id: r.id, key: r.id, pts: {}, raw: {}, r: new Euro(1, .5), dz: new Euro(.8, .4), fade: e?.fade || 0, n: 0, at: 0, age: 0, dist: 0, conf: 0, status: '', lost: false, mask: null, box: { x: 0, y: 0, w: 0, h: 0 }, chest: { x: 0, y: 0, r: 0 } }; for (const k of KEYS) { e.raw[k] = point(); e.pts[k] = e.raw[k].out; } e.pts.head.r = 0; this.map.set(r.id, e); }
      const dt = Math.max(.016, Math.min(.5, e.at ? (at - e.at) / 1000 : .1));
      for (const k of KEYS) {
        const s = k === 'head' ? o.head : o.p[NAMES[k]], w = e.raw[k], x = (s.x - CW / 2) / f, y = -(s.y - H / 2) / f, n = Math.hypot(x, y, 1), vis = k === 'head' ? 1 : s.s ?? 1;
        w.v += (vis - w.v) * (e.n ? .5 : 1); if (vis < .25 && e.n) continue; // نقطة مستخبية: سيبها مكانها بدل ما تنط
        rot(q, x / n, y / n, -1 / n, this.tmp); for (let i = 0; i < 3; i++) w.d[i].put(this.tmp[i], dt);
      }
      e.dist = e.dz.put(o.dist, dt); e.hr = e.r.put(o.head.r / f, dt); e.conf = e.n ? e.conf + (r.conf - e.conf) * .4 : r.conf; e.status = r.ally ? 'ally' : 'enemy'; e.at = at; e.n++;
    }
  }

  // كل فريم رسم. cam: كاميرا three.js بنفس زاوية الفيديو. الكائنات بيتعاد استخدامها.
  visible(now, cam, w, h, dt) {
    const q = cam.quaternion, inv = this.inv, F = h / 2 / Math.tan(cam.fov * Math.PI / 360) * (cam.zoom || 1), L = this.list; L.length = 0; inv.x = -q.x; inv.y = -q.y; inv.z = -q.z; inv.w = q.w;
    for (const e of this.map.values()) {
      e.age = now - e.at; if (e.age > KEEP + 400) { this.map.delete(e.id); continue; }
      e.lost = e.age > Math.max(HOLD, this.fresh || 0); const goal = e.lost || e.n < 2 ? 0 : Math.max(.35, Math.min(1, e.conf * 1.25)); e.fade += (goal - e.fade) * Math.min(1, dt * (goal > e.fade ? 12 : 7)); if (e.fade < .01 && !goal) e.fade = 0;
      const lead = Math.min(LEAD, Math.max(0, e.age)) / 1000; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, back = false;
      for (const k of KEYS) {
        const a = e.raw[k], o = a.out; if (a.d[0].x === null) { o.v = 0; continue; }
        const g = e.lost ? 0 : lead, t = rot(inv, a.d[0].x + a.d[0].v * g, a.d[1].x + a.d[1].v * g, a.d[2].x + a.d[2].v * g, this.tmp); if (t[2] > -.05) { back = true; o.v = 0; continue; }
        o.x = w / 2 + F * t[0] / -t[2]; o.y = h / 2 - F * t[1] / -t[2]; o.v = a.v; if (a.v > .4) { x0 = Math.min(x0, o.x); x1 = Math.max(x1, o.x); y0 = Math.min(y0, o.y); y1 = Math.max(y1, o.y); }
      }
      if (back || x1 < x0) continue; const p = e.pts, c = e.chest, r = p.head.r = e.hr * F; e.box.x = Math.min(x0, p.head.x - r); e.box.y = Math.min(y0, p.head.y - r * 1.2); e.box.w = Math.max(x1, p.head.x + r) - e.box.x; e.box.h = y1 - e.box.y;
      const sx = (p.shL.x + p.shR.x) / 2, sy = (p.shL.y + p.shR.y) / 2; c.x = sx + ((p.hipL.x + p.hipR.x) / 2 - sx) * .28; c.y = sy + ((p.hipL.y + p.hipR.y) / 2 - sy) * .28; c.r = Math.max(r, Math.hypot(p.shL.x - p.shR.x, p.shL.y - p.shR.y) * .55);
      L.push(e);
    }
    return L.sort((a, b) => a.dist - b.dist);
  }
}
