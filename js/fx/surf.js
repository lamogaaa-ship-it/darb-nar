// ت7 (ARSENAL_PLAN 5.3): الطلقة اللي ماصابتش حد بتخبط في السطح اللي ورا العلامة. شرار أو غبار أو نفخة، وصوت ارتطام، وأثر صغير متثبّت في العالم بيبهت.
// ورا ‎?surf=1 بس: من غيره الملف ده مابيتحمّلش، وfx.surf مش موجود، ومفيش أي حاجة بتتغيّر (js/fx/index.js).
// نوع السطح تخمين من لون وسطوع حتة صغيرة من صورة الكاميرا تحت العلامة (8×8 بكسل، async بعد الطلقة): مفيش فهم للمكان ولا عمق.
//   غامق ومن غير لون، أو متباين جدًا ومن غير لون = «معدن» → شرار. فاتح ومن غير لون = «محارة/خرسانة» → نفخة بودرة. غير كده = «خشب/تراب/قماش» → غبار بلونه.
// حدود ثابتة: مفيش أثر ولا جسيم بيترسم جوه صندوق أي شخص العين شايفاه (بهامش)، والأثر اللي بقى عليه شخص بعد كده بيختفي على طول.
// مفيش دم. نور الشرار 3 في الثانية بالكتير، و«وميض أقل» بيشيله وبيقلّل الشرار. الحساب مالوش دعوة: shot() بيسجّل وبس، والشغل كله في الفريم اللي بعده.
import * as THREE from 'three';
import { Particles, GLOW, STREAK, RING, BAR } from './quads.js';

const R = Math.random, rnd = (a, b) => a + R() * (b - a);
const LIFE = [2.5, 3.5, 4.5], CAP = [8, 16, 32], PK = [.4, .7, 1];   // عمر الأثر بالثواني، وأقصى عدد آثار، ونصيب الجسيمات: لكل مستوى جودة q0 وq1 وq2
const FLASH = 340;          // أقل مللي بين نورين للشرار (أقل من 3 في الثانية)
const SOUND = 140;          // أقل مللي بين صوتين ارتطام: الرشاش كل طلقة تانية، وصوت الطلقة نفسه مغطّي الباقي
const WAIT = 60;            // الطلقة بتستنى عيّنة الصورة لحد كده، وبعدها بتطلع بآخر نوع معروف
const SAMPLE = 120, KEEP = 1500, TURN = .07;   // أقل مللي بين عيّنتين، والعيّنة بتفضل تنفع لحد KEEP مللي طول ما الموبايل مالفّش أكتر من TURN راديان (4 درجات)
// ليه: tests/firejank.mjs ‏SIDE=1 بعيّنة كل 120 مللي طلّع 18 فريم فوق 25 من 1800 قصاد 1 والمفتاح مقفول (قراية صورة الكاميرا مش ببلاش)
const HIT = 450;            // إصابة جت بعد الطلقة بأقل من كده (الحكم بالبكسل async): آثار الطلقة دي بتتشال
const GAP = .06;            // هامش صندوق الشخص (نسبة من عرضه، و8 بكسل على الأقل): رعشة الهيكل
const SIZE = { hoga: 2.3, dabbour: 3, ladgha: 3.3, saqr: 6.2 }, DEEP = { saqr: 1 };
const INK = [.05, .045, .04], EMBER = [1, .55, .16], HOT = [1, .9, .62], PUFF = [1.3, 1.27, 1.2];

// السطح من متوسط اللون والتباين. تخمين، ومكتوب كده
export function classify(px) {
  let r = 0, g = 0, b = 0, l2 = 0; const n = px.length / 4;
  for (let i = 0; i < px.length; i += 4) { const R = px[i] / 255, G = px[i + 1] / 255, B = px[i + 2] / 255, L = .299 * R + .587 * G + .114 * B; r += R; g += G; b += B; l2 += L * L; }
  r /= n; g /= n; b /= n; const L = .299 * r + .587 * g + .114 * b, hi = Math.max(r, g, b), sat = hi > .02 ? (hi - Math.min(r, g, b)) / hi : 0, con = Math.sqrt(Math.max(0, l2 / n - L * L));
  const kind = L < .28 && sat < .25 || con > .22 && sat < .2 ? 'spark' : L > .6 && sat < .2 ? 'puff' : 'dust';
  return { kind, col: [r, g, b], L, sat, con };
}

export class Surf {
  constructor(fx) {
    this.fx = fx; this.P = new Particles(240); this.decals = Array.from({ length: CAP[2] }, () => ({ t: 9, life: 1, dir: new THREE.Vector3(), r: 3, deep: 0, k0: 1, col: [0, 0, 0], rot: 0, n: 0, cr: new Float32Array(5), born: 0 }));
    this.pend = Array.from({ length: 6 }, () => ({ on: false, t: 0, w: '', pts: [], dirs: Array.from({ length: 8 }, () => new THREE.Vector3()) })); for (const p of this.pend) p.pts = Array.from({ length: 8 }, () => ({ x: 0, y: 0 }));
    this.flashAt = -1e9; this.soundAt = -1e9; this.last = { kind: 'dust', col: [.5, .45, .4], at: -1e9 }; this.asking = false; this.askAt = -1e9; this.q0 = new THREE.Quaternion();
    this.stats = { shots: 0, spawned: 0, skipped: 0, erased: 0, unhit: 0, flashes: 0, blocked: 0, kinds: { spark: 0, dust: 0, puff: 0 } };
    this.boxes = []; this.drawn = []; this.debug = false;   // drawn: مستطيلات آخر فريم (للاختبار، لو debug)
    const B = () => fx.B; this.out = { put: (x, y, w, h, rot, add, kind, p, u0, u1, u2, u3, r, g, b, a) => { if (this.inBox(x, y, Math.max(w, h) / 2)) { this.stats.blocked++; return; } if (this.debug) this.drawn.push(x, y, Math.max(w, h) / 2); B().put(x, y, w, h, rot, add, kind, p, u0, u1, u2, u3, r, g, b, a); } };
    this.c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(8, 8) : document.createElement('canvas'); this.c.width = this.c.height = 8; this.x = this.c.getContext('2d', { willReadFrequently: true });
  }
  get live() { return this.P.live > 0 || this.pend.some(p => p.on) || this.decals.some(d => d.t < d.life); }
  clear() { this.P.clear(); for (const p of this.pend) p.on = false; for (const d of this.decals) d.t = 9; }

  // طلقة اتضربت (من shoot في main.js). بتسجّل مكانها في العالم بس، والقرار في step
  // sound: sfx.surf(kind, vol) من main.js (صوت ارتطام متولّد في js/audio.js)
  // at وkind: للمعرض بس (نقطة على الشاشة غير العلامة، ونوع سطح ثابت)
  shot({ w = 'kaser', sound, at, kind } = {}) {
    const fx = this.fx; if (sound) this.sound = sound; if (!fx.kit || !fx.cam) return; const id = w?.id || w, p = this.pend.find(p => !p.on) || this.pend[0], { w: W, h: H } = fx, n = id === 'hoga' ? 7 : 1, s = H * .07;
    p.on = true; p.t = performance.now(); p.w = id; p.n = n; p.kind = kind || null; this.stats.shots++; const cx = at ? at.x : W / 2, cy = at ? at.y : H / 2;
    for (let i = 0; i < n; i++) { const q = p.pts[i]; q.x = cx + (n > 1 ? rnd(-1, 1) * s : 0); q.y = cy + (n > 1 ? rnd(-1, 1) * s : 0); fx.ray(q.x, q.y, p.dirs[i]); }
    if (!kind) this.want = true;   // العيّنة في الفريم اللي بعده، مش جوه shoot
  }
  // إصابة حقيقية: الطلقة دي ماوقعتش على سطح
  hit() { const now = performance.now(); for (const p of this.pend) if (p.on) { p.on = false; this.stats.unhit++; } for (const d of this.decals) if (d.t < d.life && now - d.born < HIT) { d.t = 9; this.stats.unhit++; } }

  // عيّنة 8×8 من الكاميرا تحت العلامة. async، وواحدة بس في نفس الوقت
  ask(now) {
    if (this.asking || now - this.askAt < SAMPLE) return; const v = document.getElementById('cam'); if (!v || v.readyState < 2 || !v.videoWidth || typeof createImageBitmap !== 'function') return;
    const vw = v.videoWidth, vh = v.videoHeight, side = Math.max(8, Math.min(vw, vh) * .05 / (this.fx.cam.zoom || 1)), sx = Math.max(0, Math.min(vw - side, vw / 2 - side / 2)), sy = Math.max(0, Math.min(vh - side, vh / 2 - side / 2));
    if (this.last.at > 0 && now - this.last.at < KEEP && this.fx.cam.quaternion.angleTo(this.q0) < TURN) return;   // نفس الحيطة: العيّنة اللي فاتت تنفع
    this.asking = true; this.askAt = now; this.q0.copy(this.fx.cam.quaternion);
    createImageBitmap(v, sx, sy, side, side, { resizeWidth: 8, resizeHeight: 8, resizeQuality: 'low' }).then(b => { this.x.drawImage(b, 0, 0); b.close?.(); const s = classify(this.x.getImageData(0, 0, 8, 8).data); this.last.kind = s.kind; this.last.col = s.col; this.last.at = performance.now(); }).catch(() => { if (this.last.at < 0) this.last.at = 1; }).finally(() => { this.asking = false; });   // فشلت: tick مايعيدش كل فريم
  }

  // صناديق كل اللي العين شايفاهم دلوقتي، بهامش. أي حد مش متأكدين منه بيتحسب برضه
  boxesNow() { const o = this.boxes; o.length = 0; for (const v of this.fx.visible) { if (!v.box || v.fade <= .01 && v.lost) continue; const b = v.box, m = Math.max(8, GAP * b.w); o.push(b.x - m, b.y - m, b.x + b.w + m, b.y + b.h + m); } return o; }
  inBox(x, y, r) { const o = this.boxes; for (let i = 0; i < o.length; i += 4) if (x + r > o[i] && x - r < o[i + 2] && y + r > o[i + 1] && y - r < o[i + 3]) return true; return false; }

  step(now, dt, sx, sy) {
    const fx = this.fx, q = fx.q; this.boxesNow(); if (this.debug) this.drawn.length = 0; if (this.want) { this.want = false; this.ask(performance.now()); }
    for (const p of this.pend) { if (!p.on) continue; if (!p.kind && this.last.at < p.t && this.asking && performance.now() - p.t < WAIT) continue; p.on = false; this.land(p, now); }
    this.P.step(dt, sx, sy, this.out, this.out);
    const u = Math.max(.82, Math.min(1.35, fx.h / 412)), v = fx.hit3;
    for (const d of this.decals) {
      if (d.t >= d.life) continue; d.t += dt; if (d.t >= d.life || !fx.spot(d.dir, v)) continue; const z = fx.k / d.k0, r = d.r * u * z;
      if (this.inBox(v.x, v.y, r * 2.2)) { d.t = 9; this.stats.erased++; continue; }   // بقى عليه شخص: يختفي ومايرجعش
      const k = d.t / d.life, a = k < .6 ? 1 : 1 - (k - .6) / .4; this.mark(v.x, v.y, r, d, a * a);
    }
  }
  // الأثر: هالة غامقة بلون السطح، وحافة (فاتحة على الغامق زي معدن مقشور)، وقلب غامق. القناصة أعمق: قلب أكبر وشروخ
  mark(x, y, r, d, a) {
    const o = this.out, c = d.col, L = .299 * c[0] + .587 * c[1] + .114 * c[2], rim = L < .3 ? [.66, .64, .6] : L > .55 ? [c[0] * .8, c[1] * .8, c[2] * .8] : [Math.min(1, c[0] * 1.5 + .12), Math.min(1, c[1] * 1.5 + .12), Math.min(1, c[2] * 1.5 + .1)];
    o.put(x, y, r * 4.4, r * 4.4, 0, 0, GLOW, 0, 0, 0, 0, 0, c[0] * .35, c[1] * .33, c[2] * .3, a * .45);
    o.put(x, y, r * 2.5, r * 2.5, d.rot, 0, RING, .2, d.deep ? 7 : 5, d.rot, .2, 0, rim[0], rim[1], rim[2], a * .55);
    if (d.deep) for (let i = 0; i < d.n; i++) { const an = d.cr[i], l = r * (1.3 + (i % 3) * .45); o.put(x + Math.cos(an) * (r * .7 + l / 2), y + Math.sin(an) * (r * .7 + l / 2), l, Math.max(1.1, r * .16), an, 0, BAR, .5, 0, 0, 0, 0, INK[0], INK[1], INK[2], a * .8); }
    o.put(x, y, r * (d.deep ? 1.5 : 1.15), r * (d.deep ? 1.5 : 1.15), 0, 0, RING, 1, 0, 0, 0, 0, INK[0], INK[1], INK[2], a * .95);
  }
  land(p, now) {
    const fx = this.fx, q = fx.q, calm = fx.calm, id = p.w, s = this.last, kind = p.kind || (s.at > 0 ? s.kind : 'dust'),   // آخر عيّنة، ولو مفيش لسه: غبار
      deep = DEEP[id] || 0, big = deep ? 1.6 : id === 'hoga' ? .55 : 1, v = fx.hit3; let any = false;
    for (let i = 0; i < p.n; i++) {
      if (!fx.spot(p.dirs[i], v)) continue; const x = v.x, y = v.y; if (this.inBox(x, y, 10)) { this.stats.skipped++; continue; }   // العلامة على شخص: مش سطح، ومفيش أثر عليه
      any = true; this.decal(p.dirs[i], id, s.col, q); this.burst(kind, x, y, big, s.col, calm, q, i === 0);
    }
    if (!any) return; this.stats.spawned++; this.stats.kinds[kind]++;
    if (now - this.soundAt > SOUND) { this.soundAt = now; this.sound?.(kind, deep ? 1.3 : id === 'hoga' ? 1.1 : id === 'dabbour' ? .7 : 1); }
  }
  decal(dir, id, col, q) {
    let d = null; const cap = CAP[q]; let live = 0, old = null; for (const e of this.decals) if (e.t < e.life) { live++; if (!old || e.born < old.born) old = e; } else if (!d) d = e;
    if (live >= cap || !d) d = old; if (!d) return; d.dir.copy(dir); d.t = 0; d.life = LIFE[q] * (DEEP[id] ? 1.4 : 1) * rnd(.9, 1.1); d.r = (SIZE[id] || 3.8) * rnd(.85, 1.15); d.deep = DEEP[id] || 0; d.k0 = this.fx.k; d.col[0] = col[0]; d.col[1] = col[1]; d.col[2] = col[2]; d.rot = R() * 6.28; d.born = performance.now(); d.n = d.deep && q ? 3 + (q > 1 ? 2 : 0) : 0; for (let i = 0; i < d.n; i++) d.cr[i] = R() * 6.28;
  }
  count(n, q) { return Math.max(1, Math.round(n * PK[q])); }
  // الجسيمات في طبقة ورا السلاح. size: 1 عادي، أكبر للقناصة، وأصغر لكل بلية من الشوتجن
  burst(kind, x, y, size, col, calm, q, lead) {
    const P = this.P, s = size; let o;
    if (kind === 'spark') {
      const now = performance.now(); if (lead && !calm && now - this.flashAt >= FLASH) { this.flashAt = now; this.stats.flashes++; o = P.next(GLOW, x, y, 34 * s, .07, EMBER); o.a = .6; o.add = .7; P.put(); }   // نور صغير، 3 في الثانية بالكتير
      for (let i = this.count((calm ? 3 : 8) * s, q); i--;) { const a = -Math.PI / 2 + rnd(-1.4, 1.4), v = rnd(180, 520) * s; o = P.next(STREAK, x, y, rnd(8, 16) * s, rnd(.12, .3), R() < .5 ? HOT : EMBER); o.h = o.h1 = 2 * s; o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v; o.g = 900; o.drag = 1.5; o.align = 2; o.add = .55; P.put(); }
      o = P.next('dust', x, y, 16 * s, .35, [.55, .52, .5]); o.rot = R() * 6; o.a = .3; o.add = 0; o.rise = .2; P.grow(1.8); P.put();
    } else if (kind === 'puff') {
      o = P.next('puff', x, y, 22 * s, rnd(.45, .7), PUFF); o.rot = R() * 6; o.a = .55; o.add = 0; o.rise = .12; o.fall = 1.4; P.grow(2.6); P.put();
      for (let i = this.count(3 * s, q); i--;) { const a = R() * 6.283; o = P.next('wisp', x, y, rnd(14, 22) * s, rnd(.5, .8), PUFF); o.vx = Math.cos(a) * rnd(20, 60) * s; o.vy = Math.sin(a) * rnd(10, 40) * s - 20 * s; o.rot = R() * 6; o.a = .35; o.add = 0; o.rise = .2; o.fall = 1.2; P.grow(2); P.put(); }
      for (let i = this.count(4 * s, q); i--;) { const a = rnd(-2.6, -.5), v = rnd(90, 260) * s; o = P.next('dot', x, y, rnd(2.5, 4.5) * s, rnd(.3, .5), [.92, .9, .86]); o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v; o.g = 700; o.add = 0; P.put(); }
    } else {
      const c = [Math.min(1.6, col[0] * 1.15 + .12), Math.min(1.6, col[1] * 1.1 + .1), Math.min(1.6, col[2] * 1.05 + .08)];
      o = P.next('chips', x, y, 20 * s, .26, c); o.rot = R() * 6; o.a = .8; o.add = 0; P.grow(2.4); P.put();
      for (let i = this.count(2 * s, q); i--;) { const a = R() * 6.283; o = P.next('dust', x, y, rnd(18, 28) * s, rnd(.45, .75), c); o.vx = Math.cos(a) * rnd(15, 50) * s; o.vy = Math.sin(a) * rnd(10, 40) * s - 18 * s; o.rot = R() * 6; o.a = .45; o.add = 0; o.wait = .02; o.rise = .2; o.fall = 1.2; P.grow(2.2); P.put(); }
      for (let i = this.count(5 * s, q); i--;) { const a = rnd(-2.8, -.3), v = rnd(110, 330) * s; o = P.next(STREAK, x, y, rnd(5, 9) * s, rnd(.25, .45), [c[0] * .6, c[1] * .55, c[2] * .5]); o.h = o.h1 = 2.4 * s; o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v; o.g = 900; o.align = 1; o.vr = rnd(-9, 9); o.add = 0; P.put(); }
    }
  }
  // البروفة (fx.rehearse): كل الأنواع برّه الشاشة، والجسيمات بتتمسح بعدها
  warm(X = -4e4) {
    for (const k of ['spark', 'puff', 'dust']) for (const q of [0, 2]) this.burst(k, X, X, 1, [.5, .5, .5], false, q, false); this.boxes.length = 0; this.P.step(.016, 0, 0, this.out, this.out); this.P.clear(); this.flashAt = -1e9; classify(new Uint8ClampedArray(256));
    const d = this.decals[0]; for (const id of ['kaser', 'saqr']) { this.decal(d.dir.set(0, 0, -1), id, [.5, .5, .5], 2); this.mark(X, X, 4, d, .5); } this.boxesNow(); this.inBox(X, X, 1);
    const p = this.pend[0], snd = this.sound; this.sound = null; p.n = 1; p.w = 'hoga'; p.kind = 'spark'; p.t = performance.now(); p.dirs[0].set(0, 0, -1); try { this.land(p, p.t); } catch { } this.sound = snd; p.on = false;   // land كامل (من غير صوت)
    for (const e of this.decals) e.t = 9; this.P.clear(); this.flashAt = this.soundAt = -1e9; for (const k in this.stats) if (typeof this.stats[k] === 'number') this.stats[k] = 0; for (const k in this.stats.kinds) this.stats.kinds[k] = 0;
  }
  // كل فريم في اللعب حتى من غير مؤثرات: أول عيّنة للكاميرا بعد ثانية من الدخول، عشان قرايتها ماتقعش مع أول طلقة
  tick(now) { if (this.last.at > 0 || this.asking || !this.fx.cam) return; if (!this.t0) { this.t0 = now; return; } if (now - this.t0 > 1000) this.ask(performance.now()); }
}
