// واجهة المؤثرات (العقد رقم 4). رسم بس: مفيش هنا أي قرار ضرب أو دم.
// الترتيب كل فريم بعد renderer.clear(): frame() ثم المشهد ثم back() ثم السلاح ثم front().
// الإحداثيات CSS px. زاوية dir بالراديان زي الشاشة: 0 يمين، π/2 تحت، ‎-π/2 فوق (= قدامك).
import * as THREE from 'three';
import { Nades } from './nades.js';
import { ATLAS } from './atlas.js';
import { Batch, Particles, RING, STREAK, SHARD, ARC, SHELL, HEX, GLYPH, GLOW, TOOTH, BAR } from './quads.js';
import { Bodies, partly, BODY, NOBODY } from './body.js';
import { Lens } from './lens.js';
import { Cracks } from './cracks.js';
import { Clouds } from './smoke.js';
import { explosion } from './blast.js';
import { recipe, RECIPE, ZONES } from './recipes.js';
import { TINT, PULSE } from './nades.js';
import { setColors, COLORS } from './colors.js';
import { FLASH, SMOKE as GAS } from '../gear.js';
import { LOOK } from '../viewmodel/look.js';
import { Hits } from './hits.js';

const R = Math.random, rnd = (a, b) => a + R() * (b - a), NONE = [], PALE = [1, .95, .86], WHITE = [1, 1, 1], INK = [.06, .05, .04], SMOKE = [1.35, 1.32, 1.28], DUST = [1.75, 1.6, 1.4], BRASS = [.86, .62, .24], EMBER = [1, .55, .16], TURQ = ZONES.shield;
const QK = [.4, .7, 1];                       // نصيب الجسيمات في كل مستوى جودة
const SEAL = .95, SOON = 600;                 // ثواني ختم القتلة، وأكتر مللي التفتّت يستناهم
// علامة الإصابة (X): مدة كل نوع، وطول الشرطة وسُمكها. RUN: ضربات ورا بعض = العلامة ثابتة ومابتومضش (أقل من 3 في الثانية)
const MARK = { limb: .15, body: .15, shield: .16, head: .19, broke: .34, kill: .55 }, RUN = .34, XS = { limb: [9, 5], body: [12, 6], shield: [12, 6], head: [15, 8], broke: [15, 6.5], kill: [21, 9] };
const HITC = { body: WHITE, limb: WHITE, head: [1, .74, .16], kill: [1, .22, .13], cover: [.8, .82, .85] }; // لون الرقم والعلامة: أبيض جسم، أصفر راس، أحمر قتل. الدرع من COLORS.shield
const SHEET = { w: 1024, h: 256, cw: 72, ch: 120, font: 88 };  // ورقة الأرقام: صف سليم وصف مشروخ (الراس)، وجنبهم علامة القتل وكلمة «ساتر»
const RANK = { limb: 0, body: 1, shield: 2, head: 3, broke: 4, kill: 5 };
// ت7، الطلقة على الأسطح (js/fx/surf.js): مقفولة، وبتتفتح بـ‎?surf=1 بس. مقفولة = الملف مابيتحمّلش، وfx.surf = undefined، وكل نداء عليه بـ?. فمفيش أي فرق
const SURF = (() => { try { return new URLSearchParams(globalThis.location?.search).get('surf') === '1'; } catch { return false; } })();
// اللوت (js/fx/loot.js) مابيتحمّلش مع الصفحة: fx.lootFX() بيجيبه مع rules.loot (main.js lootLoad) أو مع فتح معرض المؤثرات.
// لحد ما ييجي ده مكانه، وبيعمل زي LootFX من غير مصدر (مفيش صندوق ولا رسم). bind بيتحفظ، وبيتعمل على LootFX أول ما ييجي
class NoLoot {
  constructor(fx) { this.fx = fx; this.from = null; }
  get live() { return false; }
  bind(L) { this.from = L || null; if (L) this.fx.lootFX().catch(e => console.warn('loot fx', e)); }
  view() { } clear() { } warm() { } tick() { } draw() { }
}

export class FX extends Nades {
  constructor(renderer, { cine = null, dom } = {}) {
    super(renderer); this.cine = cine; this.host = dom || globalThis.document?.getElementById('hud');
    this.now = 0; this.w = this.vw = 1; this.h = this.vh = 1; this.visible = NONE; this.q = 2; this.calm = false; this.stats = { calls: 0, live: 0, ms: 0 }; this.numbers = true; this.lowHp = 0; this.few = 1; this.k = 1; this.tmp = [0, 0, 0]; this.hit3 = new THREE.Vector3(); this.iq = new THREE.Quaternion(); this.cv = new THREE.Vector3(); this.clouds = new Clouds(); this.overlays = new Set(); this.pid = 0;
    this.motion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)'); this.pq = new THREE.Quaternion(); this.hasQ = false; this.tq = new THREE.Quaternion(); this.tv = new THREE.Vector3(); this.yaw = 0; this.stop = 0;
    this.mark = { type: '', t: 9, c: WHITE, n: 0 }; this.seal = { t: 9, id: null, c: WHITE, x: 0, y: 0, r: 0 }; this.arcs = Array.from({ length: 4 }, () => ({ t: 9, a: 0, yaw: 0, p: 1, c: WHITE })); this.hits = new Hits(); this.ats = Array.from({ length: 8 }, () => ({ x: 0, y: 0, who: null, pos: null })); this.ai = 0; this.card = null; this.cov = { t: 9, at: -1e9, x: 0, y: 0, who: null, ax: 0, ay: 0 }; // card(id): مكان شارته على الشاشة، عشان الرقم مايركبش عليها
    if (SURF) import('./surf.js').then(m => { this.surf = new m.Surf(this); if (this.rehearsed) this.surf.warm(); }, e => console.warn('fx surf', e));
    this.loot = new NoLoot(this); // fx.loot.bind(loot) من main.js ورا rules.loot (js/fx/loot.js، بيتحمّل بـlootFX)
    this.find = id => { if (id == null) return null; for (const v of this.visible) if ((v.id === id || v.key === id) && !v.lost && v.fade > .05) return v; return null; };
  }

  // ملف اللوت وLootFX الحقيقي، مرة واحدة. بيرجّع الملف (LootFX وLootDemo وTIERS). اللي اتربط قبل ما ييجي بيتربط عليه (bind بيسخّن الـshaders لو fx جاهز)
  lootFX() {
    return this.lootGo ||= import('./loot.js').then(m => { const was = this.loot; if (was instanceof NoLoot) { this.loot = new m.LootFX(this); if (was.from) this.loot.bind(was.from); } return m; }, e => { this.lootGo = null; throw e; });
  }
  // بيتنده لوحده أول فريم. الأحسن يتنده بدري (وقت «بنجهّز السلاح») عشان تجهيز الـshaders مايقعش وسط ماتش
  load() { return this.loading ||= this.build(); }
  async build() {
    const res = this.res = { value: new THREE.Vector2(1, 1) }, blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true;
    this.glyph = this.digits(); this.tex = { uRes: res, uAtlas: { value: blank }, uGlyph: { value: this.glyph }, uReady: { value: 0 }, uNoise: { value: this.noise() } };
    this.scenes = Array.from({ length: 2 }, () => { const s = new THREE.Scene(); s.matrixWorldAutoUpdate = false; return s; }); const [back, front] = this.scenes; this.ortho = new THREE.Camera();
    this.B = new Batch(940, this.tex); this.F = new Batch(680, this.tex); this.P = new Particles(520); this.lens = new Lens(res, this.cine); this.cracks = new Cracks(); this.bodies = BODY.on ? new Bodies(back, res) : NOBODY;   // مقفول: مفيش رسم على جسم حد (js/fx/body.js)
    if (this.loot.from) this.loot.warm(this.r, this.cam); back.add(this.B.mesh); this.B.mesh.renderOrder = 3; this.lens.over.renderOrder = 1; this.F.mesh.renderOrder = 2; front.add(this.lens.over, this.F.mesh); this.kit = true; this.lens.low = this.lowHp;
    this.warm(); try {
      const img = new Image(); img.src = await (this.atlas?.() ?? ATLAS.url); await img.decode(); const t = new THREE.Texture(img); t.flipY = false; t.premultiplyAlpha = true; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.r.initTexture(t); this.tex.uAtlas.value = t; this.tex.uReady.value = 1; return true;
    } catch (e) { console.warn('fx atlas', e); return false; }      // من غير الصور: كله بيتحوّل لنور ناعم
    finally { this.rehearse(); }
  }
  // بروفة صامتة لأول طلقة وقت التحميل: كل دوال الطلقة والإصابة والقتل وفريم فيه جسيمات بتشتغل مرة برّه الشاشة، فـV8 بيجهّزها (lazy compile) دلوقتي مش مع أول طلقة.
  // tests/firejank.mjs: أول فريم بعد أول طلقة كان فيه fx.frame وfx.muzzle حوالي 8 مللي على معالج أبطأ 4 مرات. مفيش رسم (الرسم والـshaders عند warm)، ولا صوت، ولا أي حاجة بتفضل بعدها.
  // لو فيه مؤثر شغّال (البروفة اتأخرت لحد ما الماتش بدأ) مابتتعملش، عشان المسح اللي بعدها مايمسحش حاجة حقيقية
  rehearse() {
    if (!this.kit || this.active || this.rehearsed) return; this.rehearsed = true; const X = -4e4, at = { x: X, y: X }, to = { x: X + 60, y: X + 40 }, now = performance.now(), wasQ = this.q;
    try {
      for (const q of [2, 0]) { this.q = q; for (const w in RECIPE) { this.muzzle({ x: X, y: X, w, port: at }); this.muzzle({ x: X, y: X, w, own: false, dir: 1, size: 40 }); this.tracer({ from: at, to, w }); } }
      for (const type of ['body', 'head', 'shield', 'limb']) { this.impact(X, X, 1, type, 'kaser', true, true); this.impact(X, X, 1, type, 'hoga', false, false); } this.pop(X, X, 1, RECIPE.kaser, true); this.pop(X, X, 1, RECIPE.kaser, false);
      this.surf?.warm(X);
      const s = this.hits.fire('~', { hp: 100, sh: 20 }, { w: 'kaser', zone: 'body', dist: 8, n: 1 }, now); if (s) this.hits.confirm('~', { w: 'kaser', dist: 8, dmg: s.hp, sdmg: s.sh }, now);
      this.figures(this.F, X, X, 123, 3, 40, 17, WHITE, .5, true); this.q = wasQ;
      this.frame({ now, dt: .016, visible: NONE, w: this.w, h: this.h }); this.frame({ now: now + 16, dt: .016, visible: NONE, w: this.w, h: this.h });
    } catch (e) { console.warn('fx rehearse', e); }
    this.q = wasQ; this.P.clear(); this.hits.clear(); this.mark.t = this.seal.t = 9; this.cov.t = 9; this.cov.at = -1e9; this.stop = 0; this.B.begin(); this.B.end(); this.F.begin(); this.F.end(); this.was = false; this.stats.live = this.stats.ms = 0;   // مش clear(): القنابل الطايرة واللوت مالهمش دعوة
  }
  // تجهيز كل الـshaders مرة واحدة بدل ما أول ضربة تقطّع
  warm() { const all = [this.lens.over, this.B.mesh, this.F.mesh, ...this.bodies.slots.map(s => s.mesh), ...this.bodies.cuts.map(c => c.mesh)], was = all.map(m => m.visible); for (const m of all) m.visible = true; for (const s of this.scenes) this.r.compile(s, this.ortho); all.forEach((m, i) => { m.visible = was[i]; });
    // compile لوحدها مابتكفيش: أول رسم فعلي هو اللي بياخد 15 مللي. مربع شفاف برّه الشاشة قبل اللعب بدل أول طلقة
    const b = [this.B, this.F]; if (this.active) return; all.forEach(m => { m.visible = false; }); for (const x of b) { x.begin(); x.put(-99, -99, 1, 1, 0, 0, RING, 0, 0, 0, 0, 0, 0, 0, 0, .01); x.end(); } for (const s of this.scenes) this.r.render(s, this.ortho); for (const x of b) { x.begin(); x.end(); } all.forEach((m, i) => { if (m !== this.B.mesh && m !== this.F.mesh) m.visible = was[i]; });
  }
  digits() {
    const { w, h, cw, ch, font } = SHEET, c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.flipY = false; t.premultiplyAlpha = true; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    const draw = () => {
      const x = c.getContext('2d'), ink = '#120d0a'; x.clearRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = x.lineCap = 'round';
      // حافة غامقة رفيعة وظل ناعم تحت: بيتقري على الحيطة البيضا والسما
      const shade = on => { x.shadowColor = on ? '#000000b0' : '#0000'; x.shadowBlur = on ? 9 : 0; x.shadowOffsetY = on ? 4 : 0; }, word = (s, X, Y, lw) => { x.lineWidth = lw; x.strokeStyle = ink; shade(true); x.strokeText(s, X, Y); shade(false); x.fillStyle = '#fff'; x.fillText(s, X, Y); };
      x.font = font + 'px Lalezar, sans-serif'; const m = x.measureText('0'), base = ch / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
      for (const row of [0, 1]) for (let i = 0; i < 10; i++) {
        const X = i * cw, Y = row * 128; x.save(); x.beginPath(); x.rect(X, Y, cw, ch); x.clip(); word(i, X + cw / 2, Y + base, 10);
        if (row) { x.globalCompositeOperation = 'source-atop'; x.strokeStyle = ink; for (const [lw, L] of [[4.5, [[54, 14], [45, 34], [51, 43], [41, 60]]], [3, [[45, 34], [34, 39]]], [3, [[51, 43], [64, 50]]]]) { x.lineWidth = lw; x.beginPath(); L.forEach(([a, b], k) => x[k ? 'lineTo' : 'moveTo'](X + a, Y + b)); x.stroke(); } }
        x.restore();
      }
      // علامة القتل: أربع نصال بيتقابلوا على نقطة، من رسمنا
      x.save(); x.translate(784, 64); for (const pass of [1, 0]) for (let k = 0; k < 4; k++) { x.save(); x.rotate(k * Math.PI / 2 + Math.PI / 4); x.beginPath(); x.moveTo(13, 0); x.lineTo(25, -11); x.lineTo(52, -5); x.lineTo(58, 0); x.lineTo(52, 5); x.lineTo(25, 11); x.closePath(); if (pass) { shade(true); x.strokeStyle = ink; x.lineWidth = 10; x.stroke(); shade(false); } else { x.fillStyle = '#fff'; x.fill(); } x.restore(); } x.restore();
      x.font = '50px Lalezar, sans-serif'; word('ساتر', 932, 80, 8); t.needsUpdate = true;
    };
    draw(); document.fonts?.load(font + 'px Lalezar', '0123456789ساتر').then(draw, () => { }); return t;
  }
  // ضوضاء ناعمة بتتكرر من غير حرف: خامة الدخان والضباب. بتتولّد مرة واحدة
  noise() {
    const N = 128, d = new Uint8Array(N * N * 4); for (const ch of [0, 1]) { const o = new Float32Array(N * N); let amp = .5; for (let c = 5; c <= 40; c *= 2, amp *= .55) { const g = Float32Array.from({ length: c * c }, R); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * c, v = y / N * c, i = u | 0, j = v | 0, e = u - i, f = v - j, a = e * e * (3 - 2 * e), b = f * f * (3 - 2 * f), G = (p, q) => g[q % c * c + p % c]; o[y * N + x] += amp * ((G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b); } } let lo = 9, hi = 0; for (const v of o) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < o.length; i++) d[i * 4 + ch] = (o[i] - lo) / (hi - lo) * 255; }
    const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }
  resize(w, h, fov) { super.resize(w, h, fov); this.w = w; this.h = h; this.focal(this.cam); }
  // ---------- من العالم للشاشة والعكس ----------
  focal(c) { this.k = this.h / 2 / Math.tan(c.fov * Math.PI / 360) * (c.zoom || 1); this.iq.copy(c.quaternion).invert(); }
  // نقطة في العالم → CSS px في out. false لو وراك أو لازقة في الكاميرا
  spot(p, out) { const v = this.cv.copy(p).applyQuaternion(this.iq); if (v.z > -.12) return false; out.set(this.w / 2 + this.k * v.x / -v.z, this.h / 2 - this.k * v.y / -v.z, -v.z); return true; }
  ray(x, y, out) { return out.set((x - this.w / 2) / this.k, (this.h / 2 - y) / this.k, -1).normalize().applyQuaternion(this.cam.quaternion); }
  side(p) { const v = this.cv.copy(p).applyQuaternion(this.iq); return Math.atan2(v.z > 0 ? Math.abs(v.z) : -v.y, v.x); }
  clear() { super.clear(); this.late = null; this.lowHp = 0; this.stop = 0; this.mark.t = this.seal.t = 9; for (const a of this.arcs) a.t = 9; this.hits.clear(); this.cov.t = 9; this.cov.at = -1e9; this.clouds.clear(); for (const o of this.overlays) o.cancel(); this.loot.clear(); this.surf?.clear(); if (!this.kit) return; this.P.clear(); this.cracks.clear(); this.bodies.clear(); this.lens.low = 0; this.lens.reset(); this.B.begin(); this.B.end(); this.F.begin(); this.F.end(); this.hasQ = false; }
  // الحواف والألوان الباهتة مع الدم القليل: 0 مفيش، 1 على الآخر
  set low(v) { this.lowHp = Math.max(0, Math.min(1, v || 0)); if (this.kit) this.lens.low = this.lowHp; }
  get low() { return this.lowHp; }
  // ألوان الخصم والزميل والدرع من الإعدادات: normal | redgreen | blueyellow
  set colors(name) { setColors(name); }
  get colors() { return COLORS.name; }
  get active() { return !!this.kit && (this.P.live > 0 || this.clouds.live || this.aiming || this.bodies.live || this.cracks.live || this.lens.busy || this.mark.t < 1 || this.seal.t < SEAL || this.arms.size > 0 || this.warns || this.arcs.some(a => a.t < 2) || this.cov.t < 1 || this.hits.slots.some(s => s.on) || this.loot.live || !!this.surf?.live); }
  get aiming() { for (const o of this.overlays) if (o.a) return true; return false; }
  // few: أقل من 1 لما النور ممنوع أو الخصم مالي الشاشة، عشان الشرر الكتير مايبقاش هو الوميض
  count(n) { return Math.max(1, Math.round(n * QK[this.q] * this.few)); }

  // ---------- كل فريم ----------
  // playerOf: نفس دالة الشارة (cards). بتدّي الدرع والزميل والواقع، والباقي على fx. null = مستخبي (دخان)، undefined = خرج من الغرفة
  frame({ now, dt, visible, w, h, cam, playerOf }) {
    if (!this.kit) this.load(); const t0 = performance.now(); this.now = now; this.visible = visible || NONE; this.who = this.player || playerOf; this.lens.now = now; this.w = w; this.h = h; this.res.value.set(w, h); const b = document.body, q = b.dataset.q; this.q = q === '0' ? 0 : q === '1' ? 1 : 2; this.calm = b.classList.contains('calm') || !!this.motion?.matches; this.stats.calls = 0; if (cam) this.focal(cam); if (this.late?.kill && now - this.late.t > SOON) this.late = null; if (this.late && this.lens.light(this.late)) { const l = this.late, v = this.find(l.id); this.late = null; if (v) l.run(v); } if (LOOK.shield) this.bodies.look(this.visible, this.who, w, h); this.hits.step(now); if (cam) this.loot.tick(now, dt, cam);
    let sx = 0, sy = 0; // لفّة الموبايل من الفريم اللي فات: الشرر بيفضل على الحيطة مش على الشاشة
    if (cam) { const k = this.k; if (this.hasQ) { const v = this.tv.set(0, 0, -1).applyQuaternion(this.pq).applyQuaternion(this.tq.copy(cam.quaternion).invert()); if (v.z < -.5) { sx = k * v.x / -v.z; sy = -k * v.y / -v.z; } } this.pq.copy(cam.quaternion); this.hasQ = true; const f = this.tv.set(0, 0, -1).applyQuaternion(cam.quaternion); if (Math.abs(f.x) + Math.abs(f.z) > .05) this.yaw = Math.atan2(f.x, -f.z); }
    this.surf?.tick(now); if (!this.active) { if (this.was) { this.B.begin(); this.B.end(); this.F.begin(); this.F.end(); this.lens.step(now, dt, w, h, this.calm, this.q); this.was = false; } this.stats.live = 0; this.stats.ms = 0; return; } this.was = true;
    this.stop = Math.max(0, this.stop - dt); const kdt = this.stop > 0 ? dt * .12 : dt; // الوقفة بتبطّأ المؤثرات بس
    this.B.begin(); this.F.begin(); this.bodies.step(now, dt, kdt, sx, sy, this.find, this.calm, this.q); this.lens.step(now, dt, w, h, this.calm, this.q);
    this.cracks.step(dt, this.F, this.calm ? .45 : 1); this.clouds.step(dt, this); this.P.step(kdt, sx, sy, this.B, this.F); this.surf?.step(now, kdt, sx, sy); this.drawArms(dt); this.loot.draw(this.B); this.motes(dt); this.drawWarns(); this.drawArcs(dt); for (const o of this.overlays) o.draw(this.F, now); this.drawNums(dt, sx, sy); this.drawSeal(dt, sx, sy); this.drawMark(dt); this.B.end(); this.F.end(); this.stats.live = this.P.live;
    this.stats.ms = performance.now() - t0;
  }
  pass(i) { this.r.render(this.scenes[i], this.ortho); this.stats.calls += this.r.info.render.calls; }
  back() { if (this.kit && this.was && (this.B.n || this.bodies.live)) this.pass(0); }
  front() { if (this.kit && this.was && (this.F.n || this.lens.over.visible)) this.pass(1); }

  // ---------- عند الضارب ----------
  // own: سلاحك إنت (فوق السلاح). غيرك: من الجنب بزاوية dir وحجم size. port: مكان خروج الفارغ لو متاح
  muzzle({ x = this.w * .6, y = this.h * .66, w = 'kaser', own = true, dir, size, port } = {}) {
    if (!this.kit) return; const id = w?.id || w, r = recipe(id), f = r.flash, P = this.P, L = own ? 1 : 0, s = (size ?? this.h * .36) * f.size, calm = this.calm ? .4 : 1, hot = r.trace.col, a = dir ?? Math.atan2(this.h / 2 - y, this.w / 2 - x), cx = Math.cos(a), cy = Math.sin(a); let o;
    o = P.next(GLOW, x, y, s * 2.2, .075, EMBER); o.a = .5 * calm; o.add = .85; o.layer = L; P.put();
    o = P.next(f.side, x + cx * s * .34, y + cy * s * .34, s * .95, .055, hot); o.w = o.w1 = s * .7; o.rot = a + Math.PI / 2; o.a = calm; o.add = .45; o.fall = 6; o.layer = L; P.put();
    o = P.next(f.star, x, y, s * .8, .05, [1, .9, .66]); o.rot = R() * 6.28; o.a = calm; o.add = .4; o.fall = 6; o.layer = L; P.grow(1.25); P.put(); o = P.next(GLOW, x, y, s * .34, .05, WHITE); o.a = calm; o.add = .1; o.layer = L; P.put();
    if (f.brake) for (const k of [-1, 1]) { o = P.next('muzzleC', x - cy * k * s * .3, y + cx * k * s * .3, s * .75, .065, hot); o.w = o.w1 = s * .42; o.rot = a + (k > 0 ? Math.PI : 0); o.a = calm * .9; o.add = .45; o.fall = 5; o.layer = L; P.put(); }
    if (f.fire && this.q) { o = P.next('fire', x + cx * s * .3, y + cy * s * .3, s * .42, .12); o.hz = 60; o.rot = R() * 6; o.a = .8 * calm; o.add = .75; o.layer = L; P.grow(1.7); P.put(); }
    for (let i = this.count(id === 'dabbour' ? 3 : 5 * f.size); i--;) { const b = a + rnd(-.7, .7), v = rnd(260, 900) * s / 150; o = P.next(STREAK, x, y, rnd(16, 34), rnd(.09, .2), hot); o.h = o.h1 = 2.6; o.vx = Math.cos(b) * v; o.vy = Math.sin(b) * v; o.g = 500; o.align = 2; o.add = .5; o.layer = L; P.put(); }
    if (R() < f.smoke + .2) for (let i = this.count(f.smoke * 3); i--;) { o = P.next('wisp', x + rnd(-6, 6), y + rnd(-6, 6), s * .3, rnd(.4, .75), SMOKE); o.vx = cx * rnd(10, 46) + rnd(-14, 14); o.vy = cy * rnd(10, 46) - rnd(16, 44); o.rot = R() * 6; o.vr = rnd(-.8, .8); o.a = .34 * (own ? 1 : .8); o.add = 0; o.wait = .055; o.rise = .12; o.fall = 1; o.layer = L; P.grow(rnd(2.4, 3.6)); P.put(); }
    if (port) { o = P.next(SHELL, port.x, port.y, this.h * (id === 'hoga' ? .075 : id === 'saqr' ? .07 : .048), .62, id === 'hoga' ? [.85, .22, .12] : BRASS); o.h = o.h1 = o.w * .34; o.vx = rnd(200, 330); o.vy = rnd(-420, -300); o.g = 1500; o.vr = rnd(9, 20); o.rot = R() * 3; o.add = 0; o.fall = 9; o.layer = L; P.put(); }
  }
  tracer({ from, to, w = 'kaser' }) {
    if (!this.kit || !from || !to) return; const r = recipe(w?.id || w).trace, P = this.P, n = r.fan ? this.count(r.fan) : 1;
    for (let i = 0; i < n; i++) {
      const tx = to.x + (r.fan ? rnd(-.07, .07) * this.h : 0), ty = to.y + (r.fan ? rnd(-.07, .07) * this.h : 0), dx = tx - from.x, dy = ty - from.y, l = Math.hypot(dx, dy) || 1, len = l * r.len, a = Math.atan2(dy, dx), v = (l - len * .5) / r.life; let o;
      if (r.wake) { o = P.next(STREAK, (from.x + tx) / 2, (from.y + ty) / 2, l, r.life, r.col); o.h = r.w * 2.2; o.h1 = r.w * .3; o.rot = a; o.p = .55; o.a = .85; o.add = .35; o.fall = 1.3; o.layer = 1; P.put(); o = P.next(STREAK, (from.x + tx) / 2, (from.y + ty) / 2, l, .07, WHITE); o.h = o.h1 = r.w; o.rot = a; o.p = 1; o.add = .2; o.layer = 1; P.put(); continue; }
      o = P.next(STREAK, from.x + dx / l * len * .5, from.y + dy / l * len * .5, len, r.life, r.col); o.h = r.w * 2.6; o.h1 = r.w; o.w1 = len * .5; o.vx = dx / l * v; o.vy = dy / l * v; o.rot = a; o.add = .4; o.fall = 5; o.layer = 1; P.put();
    }
  }
  // مكان الإصابة، لكل الناس من هنا: الرقم والشرر والعلامة على جسمه بياخدوا منه. ض3 (الحكم بالبكسل) يبعت نقطته هو مكان point ومفيش حاجة تانية تتغيّر
  // point: على الشاشة {x, y}، أو null = صدره. who: رقم اللاعب، أو حاجة ليها position في العالم (طيارة)
  hitAt(point, who) {
    const o = this.ats[this.ai = (this.ai + 1) % 8], v = who?.position ? null : this.find(who); o.who = who; o.pos = who?.position || null; if (o.pos && this.spot(o.pos, this.hit3)) { o.x = this.hit3.x; o.y = this.hit3.y; } else { const p = Number.isFinite(point?.x + point?.y) ? point : v?.chest; o.x = p ? p.x : this.w / 2; o.y = p ? p.y : this.h / 2; } return o;
  }
  // الرقم بيتعلّق بصاحبه: إزاحة عن صدره بمقاس جسمه، أو مكان الطيارة في العالم. باقي الرش بيقرّبه بالراحة من غير ما ينط
  attach(s, p) {
    const v = this.find(s.key), k = s.set ? .2 : 1; if (p?.pos) s.pos = p.pos; if (!p) p = v ? v.chest : this.hitAt(null, null); if (v) { const r = Math.max(6, v.chest.r); s.ax += ((p.x - v.chest.x) / r - s.ax) * k; s.ay += ((p.y - v.chest.y) / r - s.ay) * k; } if (!s.set) { s.x = p.x; s.y = p.y; s.set = true; s.side = 0; }
  }
  // الطلقة وقعت على اللي قدامه: كلمة صغيرة رمادي في مكانها، مرة كل 3 ثواني بالكتير. مستنية ض4 ينادي عليها (HIT_PLAN 3.2)
  cover(point, who) { const c = this.cov; if (this.now - c.at < 3000) return; const p = this.hitAt(point, who); c.at = this.now; c.t = 0; c.x = p.x; c.y = p.y; }
  // علامة في نص الشاشة دايمًا. أثر على جسم الخصم بس لو ظاهر دلوقتي، أو لو مفيش لاعب أصلًا وat معروفة (الطيارات)
  // dmg من الدم وsdmg من الدرع (من غير sdmg وshield = كله درع). slot: خانة رقم جاهزة من hits.fire. foe: صاحب الرقم لما مفيش لاعب (طيارة)
  hit({ zone = 'body', at, key, w = 'kaser', shield = false, dmg = 0, sdmg = 0, size, slot, foe } = {}) {
    if (!this.kit) return; this.surf?.hit(); const type = shield ? 'shield' : zone, v = this.find(key), c = ZONES[type] || ZONES.body; this.stamp(type, c); const p = v ? at || (zone === 'head' ? v.pts.head : v.chest) : key == null && at ? at : null;
    if (slot || dmg > 0 || sdmg > 0) { const s = slot || this.hits.add(key ?? foe ?? 'x', shield && !sdmg ? 0 : dmg, shield && !sdmg ? dmg : sdmg, zone === 'head', this.now); this.attach(s, p || at); } if (!p) return;
    const s = v ? Math.max(.45, Math.min(1.9, v.chest.r / 34)) : size || 1; let lit = true; if (v && !this.bodies.on) lit = !this.wide(v) || this.lens.light(); else if (v) { const b = this.bodies.slot(v.id), m = b.u.uHitC.value; if (b.hit >= GAP && (!this.wide(v) || this.lens.light())) { this.bodies.touch(b, v, p); b.hit = 0; m.fromArray(c); if (shield && LOOK.shield) b.brk = Math.min(b.brk, BREAK_SOFT); } else lit = !this.wide(v); } this.impact(p.x, p.y, s, type, w?.id || w, lit, !!v);
  }
  // الخصم واخد جزء كبير من الشاشة، فأي نور على جسمه كله بياخد إذن من lens.light()
  wide(v, k = .15) { const b = v.box, { w, h } = this; return Math.max(0, Math.min(w, b.x + b.w) - Math.max(0, b.x)) * Math.max(0, Math.min(h, b.y + b.h) - Math.max(0, b.y)) > w * h * k; }
  // body: الطلقة على شخص. الرشّة والوهج جوه حلقة علامة الإصابة (عشان الـX تبان ومكان التصويب يفضل مكشوف)، ومن غير سحابة تراب بتقعد على صدره
  impact(x, y, s, type, w, lit = true, body = false) {
    const P = this.P, head = type === 'head', sh = type === 'shield', c = sh ? TURQ : head ? [1, .62, .22] : [1, .86, .6], calm = this.calm ? .5 : 1, D = body ? 2 * (11.5 + (XS[type] || XS.body)[0]) * Math.max(.82, Math.min(1.35, this.h / 412)) : 1e9; let o;
    if (lit) { o = P.next(GLOW, x, y, Math.min((head ? 120 : 84) * s, D * 1.1), .12, c); o.a = .75 * calm; o.add = .6; P.put(); } o = P.next(head ? 'star' : sh ? 'arcsB' : 'pop', x, y, Math.min((head ? 170 : sh ? 96 : 120) * s, D * .85), head ? .16 : .2, head ? PALE : sh ? TURQ : PALE); o.rot = R() * 6; o.add = .35; o.a = calm; P.grow(body ? 1.15 : 1.3); P.put();
    o = P.next(RING, x, y, 18 * s, head ? .3 : .22, c); o.p = .14; o.w1 = o.h1 = (head ? 150 : 92) * s; o.a = .9; o.add = .35; P.put();
    for (let i = this.count(head ? 16 : sh ? 12 : 10); i--;) { const a = R() * 6.283, v = rnd(120, head ? 620 : 460) * s; o = P.next(sh ? SHARD : STREAK, x, y, (sh ? rnd(7, 16) : rnd(14, 30)) * s, rnd(.18, .46), sh ? TURQ : R() < .4 ? PALE : c); if (!sh) { o.align = 2; o.h = o.h1 = 4 * s; } else { o.vr = rnd(-14, 14); o.p = .55; o.u0 = rnd(-.2, .2); } o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v - 60 * s; o.g = 780 * s; o.drag = 2.2; o.add = .4; P.put(); }
    if (!sh && body) { o = P.next('chips', x, y, Math.min(34 * s, D * .7), .18, DUST); o.rot = R() * 6; o.a = .6; o.add = 0; o.wait = .02; P.grow(1.6); P.put(); }   // على شخص: شظايا بتخلص في أقل من 200 مللي، من غير تراب
    else if (!sh) { for (let i = this.count(w === 'hoga' ? 5 : 3); i--;) { const a = R() * 6.283; o = P.next('dust', x, y, rnd(26, 40) * s, rnd(.4, .7), DUST); o.vx = Math.cos(a) * rnd(20, 70) * s; o.vy = Math.sin(a) * rnd(20, 60) * s - 26 * s; o.rot = R() * 6; o.a = .42; o.add = 0; o.wait = .05; o.rise = .25; o.fall = 1.2; P.grow(2.6); P.put(); } o = P.next('chips', x, y, 34 * s, .34, DUST); o.rot = R() * 6; o.a = .75; o.add = 0; o.wait = .03; P.grow(3.6); P.put(); }
  }
  shieldBreak({ key, at } = {}) {
    if (!this.kit) return; this.stamp('broke', TURQ); const v = this.find(key), p = v ? at || v.chest : key == null ? at : null; if (!p) return; const s = v ? Math.max(.45, Math.min(this.wide(v) ? 1.1 : 1.9, v.chest.r / 34)) : 1, P = this.P; let o;
    const lit = !v || !this.wide(v) || this.lens.light(); if (v && LOOK.shield && this.bodies.on) { if (lit) this.shed(v, p); else if (!this.late?.kill) { const dx = p.x - v.chest.x, dy = p.y - v.chest.y; this.late = { id: v.id, run: v => this.shed(v, { x: v.chest.x + dx, y: v.chest.y + dy }) }; } }
    if (lit) { o = P.next(HEX, p.x, p.y, 60 * s, .34, TURQ); o.p = .1; o.w1 = o.h1 = 330 * s; o.add = .35; P.put(); o = P.next('arcs', p.x, p.y, 190 * s, .2, TURQ); o.rot = R() * 6; o.add = .5; P.put(); o = P.next(GLOW, p.x, p.y, 260 * s, .16, TURQ); o.a = .7; P.put(); }
    this.few = lit ? 1 : .35; for (let i = this.count(30); i--;) { const a = R() * 6.283, d = rnd(10, 60) * s, u = rnd(130, 560) * s; o = P.next(SHARD, p.x + Math.cos(a) * d * .7, p.y + Math.sin(a) * d * 1.3, rnd(10, 27) * s, rnd(.4, .85), R() < .3 ? WHITE : TURQ); o.vx = Math.cos(a) * u; o.vy = Math.sin(a) * u - 90 * s; o.g = 900 * s; o.drag = 1.8; o.vr = rnd(-12, 12); o.p = .5; o.u0 = rnd(-.3, .3); o.u1 = rnd(-.2, .2); o.add = .3; P.put(); } this.few = 1;
  }
  // قشرة الدرع بتطير. لو الخصم مالي الشاشة والنور ممنوع: الشظايا على طول، والقشرة بتستنى دورها (أقل من GAP)
  shed(v, p) { if (!this.bodies.on) return; const b = this.bodies.slot(v.id); this.bodies.touch(b, v, p); b.brk = 0; if (b.hit >= GAP) b.hit = 0; b.u.uHitC.value.fromArray(TURQ); }
  // بترجّع مدة الوقفة بالمللي: السلاح بس هو اللي يقف، الحساب مايقفش
  kill({ weapon = 'kaser', key, dir, at, foe } = {}) {
    const id = weapon?.id || weapon, st = recipe(id); if (!this.kit) return st.stop; this.stamp('kill', st.col); this.stop = st.stop / 1000; this.lens.punch = this.calm ? .012 : .038; const v = this.find(key), l = dir ? Math.hypot(dir.x, dir.y) : 0; let d = l > .01 ? { x: dir.x / l, y: dir.y / l } : null;
    const p = v ? v.chest : key == null ? at : null; { const s = this.hits.kill(key ?? foe ?? 'x', this.now); if (!s.set) if (p || at) this.attach(s, p || at); else s.on = false; } if (!p) { if (this.q) this.lens.miss = 0; return st.stop; } if (!this.bodies.on) { const q = at || p; this.pop(q.x, q.y, v ? Math.max(.45, Math.min(1.9, v.chest.r / 34)) : 1, st, !v || !this.wide(v) || this.lens.light()); return st.stop; } d ||= { x: p.x >= this.w / 2 ? .94 : -.94, y: -.34 }; const late = v && { id: v.id, kill: true, big: this.wide(v), run: v => this.fell(id, st, v, v.chest, d, true) }, lit = !v || !this.wide(v, .06) || this.lens.light(late); this.fell(id, st, v, at || p, d, lit); if (!lit) { this.late = late; const e = this.seal; e.t = e.t < SEAL && e.id === v.id ? Math.min(e.t, .05) : 0; e.id = v.id; e.c = st.col; for (const s of this.hits.slots) if (s.key === key) s.on = false; } return st.stop;
  }
  // القتلة مكان الطلقة بس (من غير رسم على الجسم): نبضة أكبر شوية من ضربة الراس، ومابتعدّيش حلقتها (150*s). العلامة في النص والرقم والوقفة من kill()
  pop(x, y, s, st, lit = true) {
    const P = this.P, c = HITC.kill, calm = this.calm ? .5 : 1; let o; if (lit) { o = P.next(GLOW, x, y, 140 * s, .16, c); o.a = .8 * calm; o.add = .6; P.put(); }
    o = P.next('starA', x, y, 120 * s, .17, st.hot); o.rot = R() * 6; o.a = calm; o.add = .4; P.grow(1.22); P.put();
    o = P.next(RING, x, y, 20 * s, .34, st.col); o.p = .2; o.w1 = o.h1 = 150 * s; o.a = .95 * calm; o.add = .35; P.put(); if (!this.calm) { o = P.next(RING, x, y, 12 * s, .3, WHITE); o.p = .12; o.w1 = o.h1 = 104 * s; o.a = .8; o.wait = .05; o.add = .35; P.put(); }   // وميض أقل: حلقة واحدة أهدى وشرر أقل
    this.few = (lit ? 1 : .35) * (this.calm ? .5 : 1); for (let i = this.count(18); i--;) { const a = R() * 6.283, v = rnd(140, 640) * s; o = P.next(STREAK, x, y, rnd(14, 30) * s, rnd(.18, .46), R() < .4 ? st.hot : st.col); o.align = 2; o.h = o.h1 = 4 * s; o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v - 60 * s; o.g = 780 * s; o.drag = 2.2; o.add = .4; P.put(); } this.few = 1;
  }
  // التفتّت والفرقعة. لو النور ممنوع: الشرر والعلامة والوقفة والختم على طول، والتفتّت نفسه بيستنى دوره لحد SOON. بعدها الخصم بقى شبح، فالتفتّت بيتلغى والختم بداله (باب، تلفزيون، أو قتلة تانية كبيرة في نفس الثانية)
  fell(id, st, v, at, d, lit) {
    const big = !!v && this.wide(v), h = v && lit ? this.bodies.shatter(v, at, d, st, this.q, this.calm, big) : null; this.few = !lit ? .6 : big ? .45 : 1; this.burst(id, st, at, h, Math.min(big ? 1.2 : 9, h ? h.s : v ? Math.max(.45, v.chest.r / 34) : 1), d, lit, big); this.few = 1;
  }
  // big: الخصم مالي الشاشة: من غير حلقات وشرر أقل، والباقي على التفتّت نفسه
  burst(id, st, p, h, s, d, lit = true, big = false) {
    const P = this.P, w = st.stop / 1000 * .1, c = st.col, ang = Math.atan2(d.y, d.x), calm = this.calm ? .45 : 1; let o; const ring = (size, life, thick, col, wait = 0, gaps = 0, fall = 2) => { if (big) return; o = P.next(RING, p.x, p.y, size * .12 * s, life, col); o.fall = fall; o.p = thick; o.w1 = o.h1 = size * s; o.add = .35; o.wait = w + wait; if (gaps) { o.u0 = gaps; o.u1 = R(); o.u2 = .3; } P.put(); };
    const spray = (n, v0, v1, spread, col, life, len = 26) => { for (let i = this.count(n); i--;) { const a = ang + (R() + R() - 1) * spread, v = rnd(v0, v1) * s, bx = h ? h.cx + (R() - .5) * h.u * 1.8 : p.x, by = h ? h.cy + (R() - .4) * h.u * 2 : p.y; o = P.next(STREAK, bx, by, rnd(.6, 1.3) * len * s, rnd(.5, 1) * life, R() < .3 ? st.hot : col); o.h = o.h1 = rnd(3.4, 6) * s; o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v; o.g = 640 * s; o.drag = 1.6; o.align = 2; o.wait = w + R() * .08; o.add = .4; P.put(); } };
    if (!lit) return spray(24, 260, 1100, .8, c, .5); o = P.next(GLOW, p.x, p.y, 340 * s, .22, c); o.a = .8 * calm; P.put(); o = P.next('starA', p.x, p.y, 210 * s, .17, st.hot); o.rot = R() * 6; o.a = calm; o.add = .4; P.grow(1.6); P.put();
    if (id === 'saqr') { const L = Math.hypot(this.w, this.h) * 1.5; for (const [hh, life, a, col, k] of [[30, .5, .75, c, .55], [9, .42, 1, WHITE, 1]]) { o = P.next(STREAK, p.x, p.y, L, life, col); o.h = hh * s; o.h1 = 1.5; o.rot = ang; o.p = k; o.a = a * calm; o.add = .3; o.fall = 1.4; P.put(); } for (let i = big ? 3 : 0; i < 3; i++) { o = P.next(RING, p.x + d.x * (40 + i * 75) * s, p.y + d.y * (40 + i * 75) * s, 20 * s, .36 + i * .06, c); o.w1 = (44 + i * 14) * s; o.h1 = (190 - i * 34) * s; o.rot = ang; o.p = .16; o.wait = w + i * .045; o.add = .35; P.put(); } spray(18, 500, 1500, .22, c, .5, 46); }
    else if (id === 'hoga' || id === 'frag') { ring(440, .26, .15, c, 0, 0, .9); ring(330, .3, .05, st.hot, .04, 0, .9); o = P.next('boom', p.x, p.y, (big ? 150 : 300) * s, .46); o.rot = R() * 6; o.add = .25; o.a = .95; P.grow(1.35); P.put(); for (let i = this.count(6); i--;) { const a = i * 1.05 + R(); o = P.next('dust', p.x + Math.cos(a) * 34 * s, p.y + Math.sin(a) * 40 * s, 90 * s, rnd(.7, 1.1), DUST); o.vx = Math.cos(a) * 190 * s; o.vy = Math.sin(a) * 150 * s; o.drag = 2.5; o.rot = R() * 6; o.a = .6; o.add = 0; o.wait = w + .04; o.fall = 1.2; P.grow(2); P.put(); } spray(34, 300, 1200, 3.1, c, .6, 30); }
    else if (id === 'dabbour') { ring(250, .3, .1, c, 0, 9); for (let i = this.count(58); i--;) { const a = R() * 6.283, v = rnd(160, 620) * s; o = P.next(STREAK, h ? h.cx + (R() - .5) * h.u * 2 : p.x, h ? h.cy + (R() - .35) * h.u * 2.6 : p.y, rnd(18, 34) * s, rnd(.5, 1.1), R() < .35 ? st.hot : c); o.h = o.h1 = rnd(4, 7) * s; o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v; o.swirl = (R() < .5 ? -1 : 1) * rnd(5, 13); o.drag = .9; o.align = 2; o.wait = w + R() * .22; o.add = .35; P.put(); } }
    else if (id === 'gabbar') { for (let i = 0; i < 3; i++) ring(220 + i * 70, .22, .09, i % 2 ? st.hot : c, i * .07, 0, .9); const top = h ? h.y : p.y - 90 * s; for (let i = this.count(22); i--;) { o = P.next('dust', (h ? h.cx : p.x) + rnd(-.9, .9) * 46 * s, top + R() * (h ? h.h : 170 * s), rnd(50, 80) * s, rnd(.6, 1.05), [1.2, 1.1, 1.02]); o.vy = rnd(30, 150) * s; o.vx = rnd(-50, 50) * s; o.rot = R() * 6; o.a = .5; o.add = 0; o.wait = w + R() * .4; o.fall = 1.1; P.grow(1.9); P.put(); } spray(26, 120, 520, 2.2, c, .8, 22); }
    else if (id === 'ladgha') { o = P.next('twirl', p.x, p.y, 300 * s, .24, c); o.w1 = o.h1 = 20 * s; o.vr = 26; o.add = .4; P.put(); if (!big) { o = P.next(RING, p.x, p.y, 250 * s, .22, c); o.w1 = o.h1 = 12 * s; o.p = .1; o.add = .35; P.put(); } ring(330, .34, .16, c, .24); o = P.next('star', p.x, p.y, (big ? 150 : 290) * s, .24, st.hot); o.wait = w + .22; o.add = .35; o.a = calm; P.put(); for (let i = this.count(26); i--;) { const a = R() * 6.283, v = rnd(200, 640) * s; o = P.next(GLOW, p.x, p.y, rnd(8, 18) * s, rnd(.4, .8), R() < .3 ? st.hot : c); o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v; o.g = 620 * s; o.drag = 1.8; o.wait = w + .24; o.add = .25; P.put(); } }
    else { ring(380, .36, .15, c, 0, 5); ring(250, .4, .07, st.hot, .05); spray(34, 260, 1100, .8, c, .65); for (let i = this.count(3); i--;) { o = P.next('dust', p.x, p.y, 70 * s, .7, DUST); o.vx = d.x * rnd(60, 200) * s; o.vy = d.y * rnd(60, 200) * s; o.rot = R() * 6; o.a = .45; o.add = 0; o.wait = w; P.grow(2.4); P.put(); } }
  }
  ghost(id, on = true) { if (!this.kit || !this.bodies.on) return;   // مقفول: الواقع بيبان على الشارة والشاشة بس
    const g = this.bodies.ghosts, e = g.get(id); if (on) { if (!e || e.off) g.set(id, { at: this.now + 260, off: 0 }); } else if (e && !e.off) e.off = this.now || 1; }
  // واقع وباين منه جزء بس: مفيش خيال شبح (partly في body.js)، نقط نور هادية طالعة من مكانه
  motes(dt) {
    for (const [id, g] of this.bodies.ghosts) {
      const v = !g.off && this.now >= g.at && this.find(id); if (!v || !partly(v)) continue; const gap = this.q && !this.calm ? .09 : .16; g.t = (g.t ?? gap) + dt; if (g.t < gap) continue; g.t %= gap; const u = Math.max(8, v.chest.r), o = this.P.next(GLOW, v.chest.x + rnd(-.9, .9) * u, v.chest.y + rnd(-.6, 1.2) * u, rnd(.24, .44) * u, rnd(.8, 1.3), [.72, .86, 1]); o.vy = -rnd(.9, 1.8) * u; o.vx = rnd(-.2, .2) * u; o.a = .9; o.add = .35; o.rise = .25; o.fall = 1.2; this.P.put();
    }
  }
  respawn(id, ms = 2000) { if (!this.kit) return; this.ghost(id, false); if (!this.bodies.on) return; const v = this.find(id); if (!v) return; const b = this.bodies.slot(v.id), P = this.P, s = Math.max(.4, Math.min(1.9, v.chest.r / 34)); if (!this.wide(v) || this.lens.light()) b.sweep = 0; if (LOOK.shield) b.shell = ms / 1000; let o; for (let i = this.count(18); i--;) { o = P.next(GLOW, v.box.x + R() * v.box.w, v.box.y + v.box.h * rnd(.5, 1), rnd(6, 13) * s, rnd(.5, .95), [1, .8, .32]); o.vy = -rnd(140, 420) * s; o.wait = R() * .35; o.add = .35; P.put(); } o = P.next(RING, v.chest.x, v.box.y + v.box.h, 40 * s, .6, [1, .8, .32]); o.w1 = 250 * s; o.h = 12 * s; o.h1 = 62 * s; o.p = .16; o.add = .35; P.put(); }

  // ---------- عند المضروب ----------
  hurt({ dir = null, zone = 'body', low, shield = false, power = 1 } = {}) {
    if (low != null) this.low = low; if (!this.kit) return; const has = Number.isFinite(dir), d = has ? { x: Math.cos(dir), y: Math.sin(dir) } : null, head = zone === 'head', { w, h, calm, q } = this; power = Math.max(.6, Math.min(1.6, power)) * (head ? 1.25 : 1); this.lens.strike(d, power, { head, shield, calm, q });
    if (has) { let a = this.arcs[0]; for (const e of this.arcs) { if (e.t < .9 && Math.abs(Math.atan2(Math.sin(e.a - dir), Math.cos(e.a - dir))) < .3) { a = e; break; } if (e.t > a.t) a = e; } a.p = a.t < .9 ? Math.min(2, a.p + .25) : power; a.t = 0; a.a = dir; a.yaw = this.yaw; a.c = shield ? TURQ : head ? ZONES.head : [1, .36, .1]; }
    // من غير اتجاه: الشرخ تحت في النص، عشان مايدّيش اتجاه غلط
    const x = d ? w / 2 + d.x * w * .4 : w * (.5 + rnd(-.08, .08)), y = d ? h / 2 + d.y * h * .38 : h * .93; if (shield) this.glass(x, y, d); else this.cracks.add(x, y, h * (head ? .5 : .36) * Math.min(1.2, power), { q: calm ? 0 : q });
  }
  glass(x, y, d) { const P = this.P; for (let i = this.count(26); i--;) { const a = R() * 6.283, v = rnd(160, 760), o = P.next(SHARD, x + rnd(-40, 40), y + rnd(-40, 40), rnd(16, 46), rnd(.4, .8), R() < .3 ? WHITE : TURQ); o.vx = Math.cos(a) * v - (d ? d.x * 340 : 0); o.vy = Math.sin(a) * v - (d ? d.y * 240 : 160); o.g = 1300; o.drag = 1.4; o.vr = rnd(-9, 9); o.p = .35; o.u0 = rnd(-.3, .3); o.u2 = rnd(-.2, .2); o.add = .3; o.layer = 1; P.put(); } const o = P.next(HEX, x, y, 60, .34, TURQ); o.w1 = o.h1 = 380; o.p = .08; o.add = .3; o.layer = 1; P.put(); }
  // شروخ ورمادي بس. كارت الوقعة من js/ui/combat.js
  death(on = true) {
    if (!this.kit) return; if (!on) { this.lens.dead = false; this.cracks.heal(); return; } const { w, h } = this; if (!this.lens.dead) { const c = this.cracks.add(w * .5, h * .46, Math.max(w, h) * .62, { keep: true, q: this.calm ? 0 : this.q }); c.warm = false; this.lens.strike(null, 1.4, { head: true, calm: this.calm, q: this.q }); } this.lens.die(); this.low = 0;
  }
  // طلقة عدّت جنبك. dir زي hurt، أو null
  nearMiss(dir = null) {
    if (!this.kit) return; const has = Number.isFinite(dir), a = has ? dir : R() < .5 ? 0 : Math.PI, x = Math.cos(a), y = Math.sin(a), { w, h, P } = this, L = this.lens; L.miss = this.calm ? .3 : .7; L.lu.uMiss.value.set(x, y); if (!has) return; L.kick(-x * 70 * (this.calm ? .3 : 1), -y * 50 * (this.calm ? .3 : 1)); const px = w / 2 + x * w * .41, py = h / 2 + y * h * .36, t = Math.atan2(h / 2 - py, w / 2 - px) + (R() < .5 ? 1 : -1) * 1.25;
    for (let i = 0; i < 2; i++) { const o = P.next(STREAK, px - Math.cos(t) * h * .4, py - Math.sin(t) * h * .4, h * (i ? 1.1 : .8), .16, i ? [.75, .85, 1] : WHITE); o.h = i ? 44 : 11; o.h1 = i ? 10 : 3; o.vx = Math.cos(t) * h * 6; o.vy = Math.sin(t) * h * 6; o.rot = t; o.a = i ? .4 : 1; o.add = .35; o.fall = 3; o.layer = 1; P.put(); }
  }

  // ---------- القنابل ----------
  // «بيجهّز القنبلة»: في كفّه وعليها ضوء بينبض، من أول ما يمسكها لحد الرمية. on=false بينهيها. الموديل بيترسم مع القنابل الطايرة
  // بترجّع { side: 1 يمين أو -1 شمال، on } لـheld.arm، فالسلاح يفضل في إيده التانية. شكل الخصم رقمي: مفيش قنبلة في إيده غير لو LOOK.held مفتوح (js/viewmodel/look.js)
  arming(id, kind = 'frag', on = true) { if (LOOK.held) return this.hold(id, kind, on); }
  // الكف الأعلى والأوضح، قدام الرسغ شوية. ومابيبدّلش إيد غير لو الفرق كبير
  palm(a, v) {
    const p = v.pts, u = Math.max(v.chest.r, 6), score = (p.wrL.y - p.wrR.y) / u + (p.wrR.v - p.wrL.v) * 2; if (!a.side || score * a.side < -.8) a.side = score >= 0 ? 1 : -1; const W = a.side > 0 ? p.wrR : p.wrL, E = a.side > 0 ? p.elR : p.elL; if (W.v < .3) return false;
    const dx = W.x - E.x, dy = W.y - E.y, l = Math.hypot(dx, dy) || 1; if (a.dir) { a.dir[0] = dx / l; a.dir[1] = -dy / l; a.in = v.chest.x - W.x; } const k = Math.min(l * .35, u * .38) / l, z = Math.max(.7, v.dist - .2), d = Math.max(.6, z - .2); a.near = d / z; this.ray(W.x + dx * k, W.y + dy * k, a.goal).multiplyScalar(d); return true; // قدام كفّه ودرع دراعه في العمق، وnear بترجّع حجمها زي ما هو على الشاشة
  }
  drawArms(dt) {
    for (const [id, a] of this.arms) {
      const who = this.who?.(id); if (this.who && (who === undefined || who?.down)) { this.drop(id); continue; } // وقع أو خرج: خلاص. null (دخان): تستخبى وترجع
      const v = this.find(id), hide = this.who && !who; a.age += dt; a.left -= dt; if (a.left < 0) a.on = false; const seen = a.on && !hide && v && this.palm(a, v); a.a += ((seen ? 1 : 0) - a.a) * Math.min(1, dt * (seen ? 11 : hide ? 24 : 9)); if (!seen && a.a < .03) a.set = false; if (seen) if (a.set) a.p.lerp(a.goal, Math.min(1, dt * 16)); else { a.p.copy(a.goal); a.set = true; } if (!a.on && a.a < .03) { this.drop(id); continue; }
      a.g.visible = a.a > .03; a.g.position.copy(a.p); a.g.scale.setScalar(a.g.userData.size[0] * a.a * a.near); if (a.g.userData.side) this.grip(a, dt); else a.g.rotation.set(.35 + Math.sin(a.age * 2.1) * .12, a.age * .9, Math.sin(a.age * 1.7) * .14); if (!a.g.visible || !this.spot(a.p, this.hit3)) continue;
      const c = TINT[a.kind], m = this.k / Math.max(.7, this.hit3.z), k = .5 - .5 * Math.cos(a.age * 6.2832 * (this.calm ? PULSE / 2 : PULSE)), z = Math.max(26, m * .62), { x, y } = this.hit3, B = this.B; B.put(x, y, z * (1.1 + .5 * k), z * (1.1 + .5 * k), 0, .45, GLOW, 0, 0, 0, 0, 0, c[0], c[1], c[2], a.a * (.22 + .5 * k)); B.put(x, y, z * .95, z * .95, 0, .1, RING, .09, 3, a.age * .25 % 1, .35, 0, c[0], c[1], c[2], a.a * (.55 + .45 * k)); B.put(x, y - m * .1, z * .3, z * .3, 0, .2, GLOW, 0, 0, 0, 0, 0, 1, .95, .85, a.a * k);
    }
  }
  // كفّه ماسكها: الصوابع في اتجاه ساعده ومايلة لورا زي اللي هيرمي، وبطن الكف ناحيتنا، فالقنبلة باينة بين الصباع الكبير والصوابع
  grip(a, dt) {
    const s = a.side > 0 ? 1 : -1, y = this.hy ||= new THREE.Vector3(), x = this.hx ||= new THREE.Vector3(), z = this.hz ||= new THREE.Vector3(), m = this.hm ||= new THREE.Matrix4(), q = this.hq ||= new THREE.Quaternion(); if (a.turned !== s) a.g.userData.side(a.turned = s);
    y.set(a.dir[0], a.dir[1], -.55).normalize(); x.set(Math.sign(a.in || 1) * -.4, 0, .9); x.addScaledVector(y, -x.dot(y)).normalize().multiplyScalar(s); z.crossVectors(x, y); q.setFromRotationMatrix(m.makeBasis(x, y, z)).premultiply(this.cam.quaternion); if (a.held) a.q.slerp(q, Math.min(1, dt * 12)); else a.q.copy(q); a.held = true; a.g.quaternion.copy(a.q);
  }
  // قنبلة جاية ناحيتك من لاعب تاني: حلقة بتقفل عليها، ولو برّه الكادر سهم في اتجاهها
  get warns() { return this.nades.some(n => n.warn); }
  drawWarns() {
    const { F, w, h } = this, u = Math.max(.8, Math.min(1.4, h / 412)); for (const n of this.nades) {
      if (!n.warn) continue; const c = TINT[n.kind], t = Math.min(1, n.t), on = this.spot(n.g.position, this.hit3) && this.hit3.x > 0 && this.hit3.x < w && this.hit3.y > 0 && this.hit3.y < h, a = on ? Math.atan2(this.hit3.y - h / 2, this.hit3.x - w / 2) : this.side(n.g.position), al = Math.min(1, n.t * 6);
      if (on) { const z = (150 - 96 * t) * u, { x, y } = this.hit3; F.put(x, y, z + 3, z + 3, 0, 0, RING, .1, 4, t * .3, .4, 0, INK[0], INK[1], INK[2], al * .5); F.put(x, y, z, z, 0, .1, RING, .08, 4, t * .3, .4, 0, c[0], c[1], c[2], al); continue; }
      const r = h * .31, x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r; F.put(x, y, 40 * u, 34 * u, a, 0, TOOTH, 0, 0, 0, 0, 0, INK[0], INK[1], INK[2], al); F.put(x, y, 31 * u, 25 * u, a, 0, TOOTH, 0, 0, 0, 0, 0, c[0], c[1], c[2], al);
    }
  }
  // pos: متر في العالم. near: قوة الهزة 0..1 (لو مش موجودة بتتحسب من البعد). بترجّع القوة للصوت والاهتزاز
  explosion(o) { const p = explosion(this, o); this.few = 1; return p; }
  explode(pos) { return this.explosion({ pos }); }
  burstFlash(pos) { return this.explosion({ pos, kind: 'flash' }); }
  // بياض الشاشة: power من dazzle() في gear.js. go: الصوت والاهتزاز، بيتنده مع النور نفسه (ممكن يستنى لحد ثانية، js/fx/lens.js)
  flash(power, ms = FLASH.ms, go) { this.kit ? this.lens.flash(power, ms, go) : go?.(); }
  // id: سحابة لاعب. pos: مكان القنبلة في العالم (الأرض). من غير pos بتتثبّت مرة واحدة عند where(id). السحابة عمرها ما بتمشي ورا حد. self: إنت اللي جوه الدخان. ms=0 بينهيها
  smoke({ id, pos, self, ms = GAS.ms } = {}) {
    if (self) { this.clouds.me.left = ms / 1000; return; } if (!ms) return this.clouds.stop(id);
    const c = this.clouds.start(id ?? 'p' + this.pid++, ms); if (pos && !c.fixed) this.clouds.fix(c, pos);
  }
  cloud(id, ms, pos) { this.smoke({ id, ms, pos }); }
  uncloud(id) { this.clouds.stop(id); }
  // مكان قنبلة دخان لاعب في العالم (p على الأرض)، لو اتعرف بعد ما بدأت ومكانها لسه ماتثبّتش
  place(id, p) { const c = this.clouds.get(id); if (c && !c.fixed) this.clouds.fix(c, p); }
  // رسالة الدخان في الشبكة فيها id بس: المكان بيتاخد مرة واحدة من نقطة الصدر ومسافته، على مستوى الأرض. من غير box ولا pts ولا ماسك، ومابيتحدّثش بعدها
  where(id) { const v = this.find(id); if (!v?.chest) return null; const d = v.dist > 0 ? v.dist : Math.max(1, .2 * this.k / Math.max(4, v.chest.r)), p = this.ray(v.chest.x, v.chest.y, this.cv).multiplyScalar(d); p.y -= 1.25; return p; }
  // ديل القنبلة الطايرة
  streak(n, dt) { if (!this.kit || (n.trail -= dt) > 0 || !this.spot(n.g.position, this.hit3)) return; n.trail = this.q ? .016 : .04; const s = Math.max(5, .2 * this.k / Math.max(.8, this.hit3.z) * (this.make ? Math.min(1, n.g.scale.x / n.s1) : 1)), o = this.P.next(GLOW, this.hit3.x, this.hit3.y, s, .3, TINT[n.kind]); o.a = .8; o.add = .3; o.w1 = o.h1 = s * .25; this.P.put(); }

  // ---------- الواجهة المرسومة ----------
  stamp(type, c) { const m = this.mark; if (m.t < .12 && RANK[type] < RANK[m.type]) return; m.n = m.t < RUN ? m.n + 1 : 0; m.type = type; m.t = 0; m.c = c; }
  // X من أربع شرط حوالين العلامة: الطول والسُمك واللون بيقولوا ضربت إيه. في الرش بتفضل منوّرة وبتنبض بالحجم بس
  drawMark(dt) {
    const m = this.mark, kill = m.type === 'kill', T = m.n && !kill ? Math.max(RUN + .05, MARK[m.type]) : MARK[m.type]; if (!T || m.t >= T) { m.t = 9; return; } m.t += dt; const k = Math.min(1, m.t / T), F = this.F, x = this.w / 2, y = this.h / 2, u = Math.max(.82, Math.min(1.35, this.h / 412)), [L, wd] = XS[m.type];
    const c = kill ? HITC.kill : m.type === 'head' ? HITC.head : m.type === 'shield' || m.type === 'broke' ? COLORS.shield : WHITE, snap = this.calm ? 1 : 1 - Math.pow(1 - Math.min(1, m.t / .055), 3), fall = m.n && !kill ? RUN / T : kill ? .45 : .6, a = (1 - Math.pow(Math.max(0, (k - fall) / (1 - fall)), 2)) * (m.type === 'limb' ? .85 : 1);
    const r = (11.5 + (m.n ? 2.5 : 8) * (1 - snap) + (kill && !this.calm ? 5 * k : 0)) * u, bar = (an, d, l, th) => { const X = x + Math.cos(an) * d, Y = y + Math.sin(an) * d; if (!kill) F.put(X, Y, l + 2.6 * u, th + 2.6 * u, an, 0, BAR, 2.6 * u, 0, 0, 0, 0, INK[0], INK[1], INK[2], a * .85); F.put(X, Y, l, th, an, 0, BAR, 1.3 * u, 0, 0, 0, 0, c[0], c[1], c[2], a); };   // حافة غامقة رفيعة تحت الـX عشان تبان فوق الرشّة البيضا
    for (let i = 0; i < 4; i++) {
      const an = i * 1.5708 + .7854, l = L * u; if (m.type !== 'broke') { bar(an, r + l / 2, l, wd * u); continue; }
      const e = this.calm ? .35 : Math.sqrt(k); bar(an + .1 * e, r + l * .3 + 2 * e * u, l * .72, wd * u); bar(an - .34 * e, r + l * 1.05 + 8 * e * u, l * .72, wd * u);   // الدرع اتكسر: كل شرطة بتتقصف نصين
    }
  }
  // ختم القتلة: لما النور ممنوع والخصم قريب. حلقة على صدره بنور ثابت ومكان ثابت عليه، مساحتها أقل من 3% من الشاشة: بتبان على طول ومابتتحسبش وميضة مهما اتكررت
  drawSeal(dt, sx, sy) {
    const e = this.seal; if (e.t >= SEAL) return; e.t += dt; const v = this.find(e.id), F = this.F, u = Math.max(.8, Math.min(1.3, this.h / 412)); if (v) { const r = e.r = Math.max(this.h * .2, Math.min(this.h * .34, v.chest.r * 1.5)), k = r * .8; e.x = Math.max(k, Math.min(this.w - k, v.chest.x)); e.y = Math.max(k, Math.min(this.h - k, v.chest.y)); } // لازق فيك: الحلقة تفضل جوه الشاشة
    else { e.x += sx; e.y += sy; }
    const a = Math.min(1, e.t / .05) * Math.min(1, Math.max(0, SEAL - e.t) / .3), r = e.r, c = e.c, ring = (s, th, n, gap, k, al) => F.put(e.x, e.y, s * 2, s * 2, 0, 0, RING, th / s, n, .5, gap, 0, k[0], k[1], k[2], al);
    ring(r + 3 * u, 12 * u, 4, .16, INK, a * .6); ring(r, 6 * u, 4, .2, c, a); for (let i = 0; i < 4; i++) { const an = i * 1.5708 + .7854, x = e.x + Math.cos(an) * (r - 4 * u), y = e.y + Math.sin(an) * (r - 4 * u); F.put(x, y, 36 * u, 22 * u, an, 0, TOOTH, 0, 0, 0, 0, 0, INK[0], INK[1], INK[2], a * .6); F.put(x, y, 29 * u, 15 * u, an, 0, TOOTH, 0, 0, 0, 0, 0, 1, 1, 1, a); }
  }
  drawArcs(dt) {
    const s = Math.min(this.h * 1.24, this.w * .8), T = 1.15; for (const e of this.arcs) { if (e.t >= T) { e.t = 9; continue; } e.t += dt; const k = Math.min(1, e.t / T), in_ = Math.min(1, e.t / .07), a = e.a - (this.yaw - e.yaw), al = in_ * (1 - k * k * k), z = s * (1.12 - .12 * in_); this.F.put(this.w / 2, this.h / 2, z, z, a, 0, ARC, .71, .5, 7, .6 + .5 * e.p * (1 - k), 0, INK[0], INK[1], INK[2], al * .35); this.F.put(this.w / 2, this.h / 2, z, z, a, .2, ARC, .715, .46, 7, .5 + .5 * e.p * (1 - k), 0, e.c[0], e.c[1], e.c[2], al); }
  }
  // أرقام الضرر (الحسبة في js/fx/hits.js): جنب مكان الإصابة عشان ماتغطيش العلامة، بتتحرك معاه، وبتبعد عن شارته وعن بانر القتل
  drawNums(dt, sx, sy) {
    const F = this.F, u = Math.max(.85, Math.min(1.35, this.h / 412)), now = this.now, mode = globalThis.document?.body.dataset.nums, off = !this.numbers || mode === '0', sum = mode === 'sum', c = this.cov;
    if (c.t < .9) { c.t += dt; c.x += sx; c.y += sy; const a = Math.min(1, c.t / .06) * (1 - Math.pow(Math.max(0, c.t - .45) / .45, 2)); F.put(c.x, c.y - 26 * u, 46 * u, 32 * u, 0, 0, GLYPH, 0, 840 / SHEET.w, 0, 184 / SHEET.w, 128 / SHEET.h, HITC.cover[0], HITC.cover[1], HITC.cover[2], a); }
    for (const s of this.hits.slots) {
      if (!s.on || !s.set) continue; const v = s.pos ? null : this.find(s.key), kill = s.end === 'kill'; let px = s.x + sx, py = s.y + sy, d = 8; s.x = px; s.y = py;
      if (v) { const r = Math.max(6, v.chest.r); px = v.chest.x + s.ax * r; py = v.chest.y + s.ay * r; d = v.dist; } else if (s.pos && this.spot(s.pos, this.hit3)) { px = this.hit3.x; py = this.hit3.y; d = this.hit3.z; }
      const k = 1 - Math.exp(-dt / .05); s.x += (px - s.x) * k; s.y += (py - s.y) * k; if (off) continue; const a = this.hits.alpha(s, now, sum); if (a < .01) continue;
      // المقاس: بيصغر شوية مع البُعد وليه حد أدنى، والراس أكبر. النبضة مع كل إصابة، و«وميض أقل» بيلغي الحركة كلها
      const head = s.heads > 0, age = now - (sum ? Math.max(s.at + 240, s.born) : s.at), pop = this.calm ? 1 : 1 + (s.n > 1 && !sum ? .2 : .45) * Math.pow(Math.max(0, 1 - age / 120), 2), H = 44 * u * Math.max(.8, Math.min(1.08, 1.14 - .016 * d)) * (head ? 1.3 : 1) * (1 + Math.min(.16, (s.n - 1) * .03)) * pop, adv = H * .43;
      const hp = Math.round(this.hits.shown(s, now, 'hp')), sh = Math.round(this.hits.shown(s, now, 'sh')), one = sum && hp > 0, nh = one ? this.len(hp + sh) : hp > 0 ? this.len(hp) : 0, ns = one ? 0 : sh > 0 ? this.len(sh) : 0, gap = nh && ns ? H * .3 : 0, W = kill ? H * 1.1 : (nh + ns) * adv + gap;
      const up = this.calm ? 12 * u : 12 * u + 20 * u * (1 - Math.exp(-(now - s.born) / 260)), out = 33 * u + W / 2; const card = this.card?.(s.key); if (!s.side) s.side = this.roomy(card, s.x + out, s.y, W, H, u) ? 1 : this.roomy(card, s.x - out, s.y, W, H, u) ? -1 : 1;
      let x = s.x + s.side * out, y = s.y - up; const top = Math.abs(x - this.w / 2) < 170 * u ? 118 * u : 60 * u; x = Math.max(W / 2 + 8, Math.min(this.w - W / 2 - 8, x)); y = Math.max(top, Math.min(this.h - H / 2, y)); if (card && Math.abs(card.x + card.w / 2 - x) < (card.w + W) / 2 && y - H / 2 < card.y + card.h + 2 && y + H / 2 > card.y) y = card.y + card.h + 2 + H / 2; // الشارة اتحركت عليه: ينزل تحتها
      for (const o of this.hits.slots) { if (o === s) break; if (o.on && o.drawn === now && Math.abs(o.lx - x) < (o.lw + W) / 2 && Math.abs(o.ly - y) < H * .7) y = o.ly + H * .72; } s.drawn = now; s.lx = x; s.ly = y; s.lw = W; // رقمين فوق بعض: واحد ينزل
      if (kill) { const t = now - s.endAt, z = H * 1.25 * (this.calm ? 1 : 1 + .5 * Math.pow(Math.max(0, 1 - t / 140), 2)), r = HITC.kill; F.put(x, y, z, z, 0, 0, GLYPH, 0, 720 / SHEET.w, 0, 128 / SHEET.w, 128 / SHEET.h, r[0], r[1], r[2], a); continue; }
      let X = x - W / 2; if (ns) { this.figures(F, X, y, sh, ns, H, adv, COLORS.shield, a, false); X += ns * adv + gap; } if (nh) this.figures(F, X, y, one ? hp + sh : hp, nh, H, adv, head ? HITC.head : WHITE, a, head);
    }
  }
  len(v) { return v > 99 ? 3 : v > 9 ? 2 : 1; }
  // الناحية دي فاضية طول ما الرقم طالع؟ (من أوله لآخر طلوعه). b: شارة صاحبه
  roomy(b, x, y, w, h, u) { if (x + w / 2 > this.w - 6 || x - w / 2 < 6) return false; return !b || x + w / 2 < b.x - 2 || x - w / 2 > b.x + b.w + 2 || y - 32 * u - h / 2 > b.y + b.h + 2 || y - 12 * u + h / 2 < b.y - 2; }
  // رقم في نص نقطة، لأي حد تاني (مسافة الرمية في throw.js)
  digit(F, x, y, v, H, c, a) { const n = this.len(v), h = H * 1.13, adv = h * .43; this.figures(F, x - n * adv / 2, y, v, n, h, adv, c, a, false); }
  // أول رقم بس هو المشروخ، عشان الشرخ يبقى تفصيلة مش زحمة
  figures(F, x, y, v, n, H, adv, c, a, crack) { const { w, h, cw, ch } = SHEET; for (let i = n - 1; i >= 0; i--) { const d = v % 10; v = v / 10 | 0; F.put(x + (i + .5) * adv, y, H * cw / ch, H, 0, 0, GLYPH, 0, d * cw / w, crack && !i ? 128 / h : 0, cw / w, ch / h, c[0], c[1], c[2], a); } }
}
const GAP = .4;        // أقل وقت بين موجتين على نفس الجسم، يعني أقل من 3 في الثانية
const BREAK_SOFT = .3; // إصابة درع: خلايا حوالين المكان من غير كسر كامل
