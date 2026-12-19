// عين اللعبة: بتاخد لقطات من الكاميرا، وتعرف العلامة واقفة على راس ولا جسم، وده لاعب معانا ولا حد غريب.
import { CW, focalOf } from './eye-core.js';

const HUES = 12, GREYS = 5, N = HUES + GREYS;
const CROPS = [1, .55, .3];          // الكادر كله، ثم تقريب على النص عشان البعيد
export const MATCH = { min: .66, gap: .035 };
const FRESH = 400;                   // أقصى عمر للقطة ينفع نضرب عليها (مللي)
const wait = (p, ms, m) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(m)), ms))]);

export class Detector {
  constructor(video) {
    this.v = video; this.c = { width: CW, height: 384 }; this.people = []; this.at = 0; this.ms = 0; this.fps = 0; this.ci = 0; this.miss = 0; this.zoom = 1; this.roster = []; this.me = null; this.votes = [];
    this.busy = false; this.last = 0; this.onresult = null; this.drift = null; this.info = null;
  }
  // q: لازم تتنده قبل اللعب. force: 'main' أو 'cpu' أو 'gpu' للتجربة من الرابط (?eye=)
  load(force) { return this.loading ||= this.open(force).catch(e => { this.loading = null; throw e; }); }
  async open(force) {
    const dg = force === 'cpu' ? 'CPU' : force === 'gpu' ? 'GPU' : undefined;
    if (force !== 'main' && typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function') {
      try {
        this.w = new Worker(new URL('./eye-worker.js', import.meta.url));
        const r = await wait(this.ask({ t: 'load', force: dg }), 45000, 'worker timeout'); this.info = { ...r.info, where: 'worker' }; return;
      } catch (e) { console.warn('worker eye failed, using page', e); this.w?.terminate(); this.w = null; }
    }
    const { Core } = await import('./eye-core.js'); this.core = new Core(); this.info = { ...await this.core.load(dg), where: 'page' };
  }
  ask(m, move) { return new Promise((ok, no) => { this.w.onmessage = ({ data }) => data.t === 'err' ? no(new Error(data.msg)) : ok(data); this.w.onerror = e => no(new Error(e.message || 'worker error')); this.w.postMessage(m, move || []); }); }
  // بعد الرجوع من الخلفية كارت الشاشة ممكن يكون وقع. نتأكد، ولو وقع نحمّل من جديد.
  async check() {
    if (!this.info?.ok || this.checking) return; this.checking = true;
    while (this.busy) await new Promise(r => setTimeout(r, 30));
    this.busy = true; let ok = false;
    try { ok = (this.w ? await wait(this.ask({ t: 'test' }), 5000, 'test timeout') : this.core.test()).ok; } catch (e) { console.warn(e); }
    if (!ok) { this.w?.terminate(); this.w = this.core = null; this.loading = null; try { await this.load(); } catch (e) { console.warn(e); } }
    this.busy = this.checking = false;
  }
  // مكان القصّة في كادر الكاميرا
  crop() {
    const vw = this.v.videoWidth, vh = this.v.videoHeight; let ci = this.ci; const need = 1 / this.zoom; while (ci < CROPS.length - 1 && CROPS[ci] > need * 1.3) ci++;
    const w = Math.min(vw, vh) * CROPS[ci], h = Math.min(vh, w * 1.5);
    return { sx: (vw - w) / 2, sy: (vh - h) / 2, w, h, k: w / CW, H: Math.round(CW * h / w), vw, vh };
  }
  // بتتنده كل فريم. بتبدأ لقطة جديدة بس لما القديمة تخلص، وبتسيب للموبايل وقت يبرد.
  async step(now) {
    if (this.busy || !(this.w || this.core) || !this.v.videoWidth || now - this.last < Math.max(50, this.ms * (this.w ? 1.2 : 1.7))) return;
    this.busy = true; this.last = now; const m = this.crop(), shot = performance.now(), t0 = shot; let res;
    try {
      if (this.w) {
        const bmp = await createImageBitmap(this.v, m.sx, m.sy, m.w, m.h, { resizeWidth: CW, resizeHeight: m.H }).catch(() => createImageBitmap(this.v, m.sx, m.sy, m.w, m.h));
        res = await wait(this.ask({ t: 'run', bmp, map: m }, [bmp]), 4000, 'eye stuck');
      } else { this.core.fit(m.H); this.core.x.drawImage(this.v, m.sx, m.sy, m.w, m.h, 0, 0, CW, m.H); res = this.core.run(this.core.c, m); }
      this.fail = 0;
    } catch (e) { console.warn(e); this.busy = false; if ((this.fail = (this.fail || 0) + 1) >= 3) { this.fail = 0; this.check(); } return; }
    this.busy = false; this.take(res.people, m, shot, performance.now() - t0); this.onresult?.(performance.now());
  }
  take(people, m, shot, ms) {
    this.ms = this.ms ? this.ms * .8 + ms * .2 : ms; this.fps = this.fps * .8 + 200 / Math.max(1, shot - this.at); this.at = shot;
    this.people = people; this.map = m; this.c.height = m.H;
    const t = people[0]; // اختيار القصّة الجاية
    if (!t) { this.miss++; if (this.miss >= 2) { this.ci = (this.ci + 1) % CROPS.length; this.miss = 0; } }
    else { this.miss = 0; const b = Math.max(...people.map(p => p.hCanvas)) / m.H; if (b > .92 && this.ci > 0) this.ci--; else if (b < .28 && this.ci < CROPS.length - 1) this.ci++; }
    this.aim = this.look();
    if (this.aim) { this.votes.push(this.aim.who?.id ?? this.aim.status); if (this.votes.length > 5) this.votes.shift(); } else this.votes.length = 0;
  }
  // العلامة واقفة فين في اللقطة دي، بعد حساب لفّة الموبايل من ساعة ما اتاخدت
  cross() {
    const m = this.map, f = focalOf(m.vw, m.vh) / m.k, d = this.drift?.(this.at); if (!d || d.z > -.5) return { x: CW / 2, y: m.H / 2, f };
    return { x: CW / 2 + f * d.x / -d.z, y: m.H / 2 - f * d.y / -d.z, f };
  }
  zoneAt(o, x, y, slack = 0) {
    if (Math.hypot(x - o.head.x, (y - o.head.y) * .85) < o.head.r + slack) return 'head';
    for (const [a, b, r, z] of o.caps) { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(x - a.x - dx * t, y - a.y - dy * t) < r + slack) return z; }
    return null;
  }
  // مين تحت العلامة دلوقتي
  look() {
    const { x, y } = this.cross(); let best = null;
    for (const o of this.people) { const z = this.zoneAt(o, x, y, o.torso * .03); if (z && (!best || o.dist < best.o.dist)) best = { o, zone: z }; }
    if (!best) return null;
    best.dist = best.o.dist; best.sig = best.o.sig; Object.assign(best, this.identify(best.sig)); return best;
  }
  // كام رشّة لمست الهدف (للشوتجن)، والباقي طلقة واحدة
  shoot(w, spread) {
    if (!this.map || performance.now() - this.at > FRESH) return null; const a = this.look(); if (!a) return null;
    const { x, y, f } = this.cross(), n = w.pellets || 1; let hits = 0, zone = null; const rank = { head: 3, body: 2, limb: 1 };
    for (let i = 0; i < n; i++) { const an = Math.random() * 6.283, d = Math.sqrt(Math.random()) * spread * f, z = this.zoneAt(a.o, x + Math.cos(an) * d, y + Math.sin(an) * d); if (z) { hits++; if (!zone || rank[z] > rank[zone]) zone = z; } }
    if (!hits) return null;
    if (n > 1 && zone === 'head' && hits > 2) zone = 'body';
    const tally = {}; for (const v of this.votes) tally[v] = (tally[v] || 0) + 1;
    const top = Object.entries(tally).sort((p, q) => q[1] - p[1])[0]?.[0], who = this.roster.find(r => r.id === top);
    return { who, status: who ? 'enemy' : a.status, zone, hits, dist: a.dist };
  }
  identify(sig) {
    const all = [...this.roster, ...(this.me?.sig ? [{ id: 'me', sig: this.me.sig, self: true }] : [])].filter(r => r.sig);
    if (!all.length) return { status: 'none', score: 0 };
    const rank = all.map(r => ({ r, s: similar(sig, r.sig) })).sort((a, b) => b.s - a.s), [a, b] = rank;
    if (a.s < MATCH.min) return { status: 'stranger', score: a.s };
    if (a.r.self) return { status: 'mirror', score: a.s };
    if (b && a.s - b.s < MATCH.gap) return { status: 'unsure', score: a.s };
    return { status: 'enemy', who: a.r, score: a.s };
  }
}
const bc = (a, b) => { let s = 0; for (let i = 0; i < N; i++) s += Math.sqrt(a[i] * b[i]); return s; };
export function similar(a, b) { if (!a?.up || !b?.up) return 0; const u = bc(a.up, b.up); return a.low && b.low ? u * .62 + bc(a.low, b.low) * .38 : u; }
export function average(list) {
  const f = k => { const v = list.map(s => s[k]).filter(Boolean); return v.length >= Math.min(2, list.length) ? v[0].map((_, i) => +(v.reduce((t, a) => t + a[i], 0) / v.length).toFixed(4)) : null; };
  return { up: f('up'), low: f('low') };
}
