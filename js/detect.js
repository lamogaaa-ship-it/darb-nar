// عين اللعبة: بتلاقي الأشخاص في الكاميرا، وتعرف العلامة واقفة على راس ولا جسم، وده لاعب معانا ولا حد غريب.
import { FilesetResolver, PoseLandmarker } from '../vendor/mediapipe/vision_bundle.mjs';

const HUES = 12, GREYS = 5, N = HUES + GREYS;
const CROPS = [1, .55, .3];          // الكادر كله، ثم تقريب على النص عشان البعيد
const TORSO_M = .52;                 // متوسط المسافة من الكتف للوسط بالمتر
export const MATCH = { min: .66, gap: .035 };

export class Detector {
  constructor(video) {
    this.v = video; this.c = document.createElement('canvas'); this.x = this.c.getContext('2d', { willReadFrequently: true });
    this.people = []; this.at = 0; this.ms = 0; this.fps = 0; this.ci = 0; this.miss = 0; this.zoom = 1; this.roster = []; this.me = null; this.votes = [];
  }
  async load() {
    if (this.lm) return;
    const files = await FilesetResolver.forVisionTasks(new URL('../vendor/mediapipe', import.meta.url).href);
    const make = delegate => PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: new URL('../assets/models/pose_landmarker_lite.task', import.meta.url).href, delegate },
      runningMode: 'IMAGE', numPoses: 3, minPoseDetectionConfidence: .45, minPosePresenceConfidence: .45,
    });
    try { this.lm = await make('GPU'); this.grab(1); this.lm.detect(this.c); } catch (e) { console.warn('GPU delegate failed, using CPU', e); this.lm = await make('CPU'); }
  }
  // ياخد قصّة من نص الكادر
  grab(f) {
    const vw = this.v.videoWidth || 640, vh = this.v.videoHeight || 480;
    const w = Math.min(vw, vh) * f, h = Math.min(vh, w * 1.5), W = 256, H = Math.round(W * h / w);
    if (this.c.width !== W || this.c.height !== H) { this.c.width = W; this.c.height = H; }
    const sx = (vw - w) / 2, sy = (vh - h) / 2;
    if (this.v.videoWidth) this.x.drawImage(this.v, sx, sy, w, h, 0, 0, W, H); else this.x.fillRect(0, 0, W, H);
    return { sx, sy, k: w / W, vw, vh };
  }
  step(now) {
    if (!this.lm || !this.v.videoWidth) return;
    let ci = this.ci; const need = 1 / this.zoom; while (ci < CROPS.length - 1 && CROPS[ci] > need * 1.3) ci++;
    const t0 = performance.now(), m = this.grab(CROPS[ci]); this.map = m;
    let res; try { res = this.lm.detect(this.c); } catch (e) { console.warn(e); return; }
    this.ms = this.ms * .8 + (performance.now() - t0) * .2; this.fps = this.fps * .8 + 200 / Math.max(1, now - this.at); this.at = now;
    const W = this.c.width, H = this.c.height;
    this.people = res.landmarks.map(l => this.shape(l.map(p => ({ x: p.x * W, y: p.y * H, s: p.visibility ?? 1 })), m)).filter(Boolean);
    // اختيار القصّة الجاية
    const t = this.people[0];
    if (!t) { this.miss++; if (this.miss >= 2) { this.ci = (this.ci + 1) % CROPS.length; this.miss = 0; } }
    else { this.miss = 0; const b = Math.max(...this.people.map(p => p.hCanvas)) / H; if (b > .92 && this.ci > 0) this.ci--; else if (b < .28 && this.ci < CROPS.length - 1) this.ci++; }
    this.aim = this.look();
    if (this.aim) { this.votes.push(this.aim.who?.id ?? this.aim.status); if (this.votes.length > 5) this.votes.shift(); } else this.votes.length = 0;
  }
  shape(p, m) {
    const ok = i => p[i].s > .4, mid = (a, b) => ({ x: (p[a].x + p[b].x) / 2, y: (p[a].y + p[b].y) / 2 }), D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    if (!(ok(11) || ok(12))) return null;
    const sh = mid(11, 12), hip = mid(23, 24), torso = D(sh, hip), sw = D(p[11], p[12]); if (torso < 5) return null;
    const ears = mid(7, 8), r = Math.max(torso * .23, D(p[7], p[8]) * .72), head = { x: (ears.x + p[0].x) / 2, y: (ears.y + p[0].y) / 2 - r * .15, r };
    const half = Math.max(sw / 2, torso * .28) * 1.18;
    const caps = [[sh, hip, half, 'body']];
    for (const [a, b, k] of [[11, 13, .12], [13, 15, .1], [12, 14, .12], [14, 16, .1], [23, 25, .17], [25, 27, .13], [24, 26, .17], [26, 28, .13]]) if (ok(a) && ok(b)) caps.push([p[a], p[b], torso * k, 'limb']);
    const ys = p.filter(q => q.s > .4).map(q => q.y), xs = p.filter(q => q.s > .4).map(q => q.x);
    // المسافة بالتقريب: عدسة موبايل عادية حوالي 65 درجة على الضلع الطويل
    const focal = Math.max(m.vw, m.vh) / 2 / Math.tan(65 / 2 * Math.PI / 180), dist = focal * TORSO_M / (torso * m.k);
    return { p, head, caps, sh, hip, half, torso, dist, hCanvas: Math.max(...ys) - head.y + head.r, box: [Math.min(head.x - r, ...xs), head.y - r * 1.2, Math.max(head.x + r, ...xs), Math.max(...ys)], m };
  }
  zoneAt(o, x, y, slack = 0) {
    if (Math.hypot(x - o.head.x, (y - o.head.y) * .85) < o.head.r + slack) return 'head';
    for (const [a, b, r, z] of o.caps) { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(x - a.x - dx * t, y - a.y - dy * t) < r + slack) return z; }
    return null;
  }
  // مين تحت العلامة دلوقتي
  look() {
    const cx = this.c.width / 2, cy = this.c.height / 2; let best = null;
    for (const o of this.people) { const z = this.zoneAt(o, cx, cy, o.torso * .03); if (z && (!best || o.dist < best.o.dist)) best = { o, zone: z }; }
    if (!best) return null;
    best.dist = best.o.dist; best.sig = this.signature(best.o); Object.assign(best, this.identify(best.sig)); return best;
  }
  // كام رشّة لمست الهدف (للشوتجن)، والباقي طلقة واحدة
  shoot(w, spread) {
    const a = this.aim; if (!a || performance.now() - this.at > 450) return null;
    const cx = this.c.width / 2, cy = this.c.height / 2, n = w.pellets || 1, f = Math.max(this.map.vw, this.map.vh) / 2 / Math.tan(65 / 2 * Math.PI / 180) / this.map.k; let hits = 0, zone = null; const rank = { head: 3, body: 2, limb: 1 };
    for (let i = 0; i < n; i++) { const an = Math.random() * 6.283, d = Math.sqrt(Math.random()) * spread * f, z = this.zoneAt(a.o, cx + Math.cos(an) * d, cy + Math.sin(an) * d); if (z) { hits++; if (!zone || rank[z] > rank[zone]) zone = z; } }
    if (!hits) return null;
    if (n > 1 && zone === 'head' && hits > 2) zone = 'body';
    const tally = {}; for (const v of this.votes) tally[v] = (tally[v] || 0) + 1;
    const top = Object.entries(tally).sort((p, q) => q[1] - p[1])[0]?.[0], who = this.roster.find(r => r.id === top);
    return { who, status: who ? 'enemy' : a.status, zone, hits, dist: a.dist };
  }
  // بصمة اللبس: توزيع ألوان الجزء اللي فوق والجزء اللي تحت
  signature(o) {
    const W = this.c.width, H = this.c.height; if (!this.px || this.pxAt !== this.at) { this.px = this.x.getImageData(0, 0, W, H).data; this.pxAt = this.at; }
    const d = this.px, part = (a, b, half, from, to) => {
      const h = new Float32Array(N); let n = 0; const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      for (let i = 0; i < 18; i++) for (let j = -6; j <= 6; j++) {
        const t = from + (to - from) * i / 17, u = j / 6 * half, x = Math.round(a.x + dx * t + nx * u), y = Math.round(a.y + dy * t + ny * u); if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const k = (y * W + x) * 4, R = d[k] / 255, G = d[k + 1] / 255, B = d[k + 2] / 255, mx = Math.max(R, G, B), mn = Math.min(R, G, B), c = mx - mn, s = mx ? c / mx : 0; n++;
        const col = Math.max(0, Math.min(1, (s - .16) / .16)) * Math.max(0, Math.min(1, (mx - .1) / .12));
        if (col > 0) { let hu = mx === R ? ((G - B) / c + 6) % 6 : mx === G ? (B - R) / c + 2 : (R - G) / c + 4; hu = hu / 6 * HUES; const f = Math.floor(hu), q = hu - f; h[f % HUES] += (1 - q) * col; h[(f + 1) % HUES] += q * col; }
        const g = mx * (GREYS - 1), gf = Math.min(GREYS - 2, Math.floor(g)); h[HUES + gf] += (1 - (g - gf)) * (1 - col); h[HUES + gf + 1] += (g - gf) * (1 - col);
      }
      return n > 60 ? Array.from(h, v => +(v / n).toFixed(4)) : null;
    };
    const knee = { x: (o.p[25].x + o.p[26].x) / 2, y: (o.p[25].y + o.p[26].y) / 2 }, legs = o.p[25].s > .5 && o.p[26].s > .5 && knee.y < H;
    return { up: part(o.sh, o.hip, o.half * .62, .12, .85), low: legs ? part(o.hip, knee, o.half * .6, .25, .9) : null };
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
