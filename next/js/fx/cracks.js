// شرخ الزجاج: خطوط متولّدة بالكود من مكان الضربة، بتلتئم من برّه لجوه وعلى حرفها نور دافي.
import { CRACK, SHARD, GLOW } from './quads.js';

const MAX = 110, HEAL = 1.5, R = Math.random, ICE = [.93, .97, 1], WARM = [1, .74, .38];
const make = () => ({ d: new Float32Array(MAX * 7), n: 0, t: -1, x: 0, y: 0, R: 1, keep: false, warm: true, spin: 0 });

export class Cracks {
  constructor() { this.L = [make(), make(), make()]; this.rad = new Float32Array(16 * 6); }
  clear() { for (const c of this.L) c.t = -1; }
  get live() { return this.L.some(c => c.t >= 0); }
  // كل قطعة: x1 y1 x2 y2 سُمك بعدها عن النص نوع(0 طولي، 1 عرضي)
  add(x, y, size, { keep = false, q = 2 } = {}) {
    const c = this.L.find(c => c.t < 0) || this.L.reduce((a, b) => (a.keep ? -1 : a.t) > (b.keep ? -1 : b.t) ? a : b), d = c.d, arms = q > 1 ? 11 : q ? 8 : 6, steps = keep ? 5 : 4, P = this.rad; let n = 0;
    const put = (x1, y1, x2, y2, w, r, k) => { if (n >= MAX) return; const i = n++ * 7; d[i] = x1; d[i + 1] = y1; d[i + 2] = x2; d[i + 3] = y2; d[i + 4] = w; d[i + 5] = r; d[i + 6] = k; };
    const a0 = R() * 6.28; for (let a = 0; a < arms; a++) {
      let an = a0 + (a + (R() - .5) * .75) / arms * 6.283, px = x + Math.cos(an) * size * .03, py = y + Math.sin(an) * size * .03, len = size * (.38 + R() * R() * .85);
      for (let s = 0; s < steps; s++) { an += (R() - .5) * .75; const l = len / steps * (.7 + s * .22), nx = px + Math.cos(an) * l, ny = py + Math.sin(an) * l, r = (s + 1) / steps; put(px, py, nx, ny, 2 * (1 - s / steps) + .8, r, 0); if (q && s > 0 && R() < .5) { const b = an + (R() < .5 ? -1 : 1) * (.5 + R() * .5), m = l * (.5 + R() * .5); put(nx, ny, nx + Math.cos(b) * m, ny + Math.sin(b) * m, .9, r, 0); } px = nx; py = ny; if (s < 3) { const i = (a * 3 + s) * 2; P[i] = nx; P[i + 1] = ny; } }
    }
    if (q) for (let s = 0; s < 3; s++) for (let a = 0; a < arms; a++) { if (R() < .22 + s * .16) continue; const i = (a * 3 + s) * 2, j = ((a + 1) % arms * 3 + s) * 2; put(P[i], P[i + 1], P[j], P[j + 1], 1.5 - s * .2, (s + 1) / steps, 1); }
    c.n = n; c.t = 0; c.x = x; c.y = y; c.R = size; c.keep = keep; c.spin = R() * 6; return c;
  }
  heal() { for (const c of this.L) if (c.keep) { c.keep = false; c.t = Math.max(c.t, .12); c.t = .12; } }
  step(dt, b, alpha) {
    for (const c of this.L) {
      if (c.t < 0) continue; c.t += dt; const grow = Math.min(1, c.t / .07), h = c.keep ? 0 : Math.max(0, Math.min(1, (c.t - .12) / (HEAL - .12))), edge = 1.08 - h * 1.12; if (h >= 1) { c.t = -1; continue; } const d = c.d, al = alpha * (c.keep ? .92 : 1);
      const core = Math.min(1, edge * 3) * al; b.spr('starC', 0, c.x, c.y, c.R * .5, c.R * .5, c.spin, .25, ICE, .42 * core * grow); b.put(c.x, c.y, c.R * .12, c.R * .12, 0, .1, GLOW, 0, 0, 0, 0, 0, 1, 1, 1, .8 * core);
      for (let i = 0; i < c.n; i++) {
        const j = i * 7, r = d[j + 5], k = Math.min(1, Math.max(0, (edge - r) * 7 + .5)) * (r <= grow * 1.05 ? 1 : 0); if (k <= 0) continue; const x1 = d[j], y1 = d[j + 1], x2 = x1 + (d[j + 2] - x1) * Math.max(.25, k), y2 = y1 + (d[j + 3] - y1) * Math.max(.25, k), l = Math.hypot(x2 - x1, y2 - y1), a = Math.atan2(y2 - y1, x2 - x1), w = d[j + 4];
        b.put((x1 + x2) / 2, (y1 + y2) / 2, l + w, w * 2.6, a, .12, CRACK, .34, .55, 0, 0, 0, ICE[0], ICE[1], ICE[2], al * k * (d[j + 6] ? .8 : .95));
        if (!d[j + 6] && k < .98 && h > 0) b.put(x2, y2, 15, 15, 0, .75, GLOW, 0, 0, 0, 0, 0, WARM[0], WARM[1], WARM[2], al * .8);
        else if (d[j + 6] && i % 2 === 0) b.put((x1 + c.x) / 2, (y1 + c.y) / 2, l * .9, l * .55, a + 1.2, .3, SHARD, .55, .1, -.1, .1, 0, 1, 1, 1, al * k * .24);
      }
    }
  }
}
