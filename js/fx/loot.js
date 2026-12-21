// مؤثرات الإنزال (PLAY_PLAN 5.1 و5.4، والمنطق في js/loot/drop.js). رسم بس: مفيش هنا أي قرار، ولا بيلمس الضرب.
// صندوق مشربية بنور جوه، طاير قدامك في اتجاه الصندوق في العالم (dir من view) ومعاه عمود نور للسما. كل خطوة بيقرب ويكبر، وهو بيتفتح النور بيطلع في الشبابيك من تحت لفوق،
// ولو اتضربت بيتقفل. لما تاخده بيتفرط نور، ولما حد تاني ياخده بيتسحب للسما. اللون والعمود بيقولوا الندرة (لون + عدد الحلقات، عشان عمى الألوان).
// الرسم كله بالكود: مفيش أصول. 3 draw calls في مشهد القنابل (الصندوق والغطا والعمود)، والباقي جسيمات fx العادية.
// السلامة: الصندوق مابيعدّيش CAP من طول الشاشة، ولو نزل في النص اللي تحت بيبهت (الكاميرا تفضل ظاهرة)، والعمود من فوق الصندوق للسما بس.
// الوميض: النور الكبير الوحيد (الاستلام) بياخد إذن lens.light(). الباقي نور بيتغيّر بالراحة ومساحته صغيرة.
import * as THREE from 'three';
import { RING, GLOW, SHARD } from './quads.js';

// الندرة: اللون، عدد حلقات العمود، وعرضه بالمتر. نفس الألوان في CSS (--loot-common وأخواتها) للواجهة
export const TIERS = {
  common: { name: 'عادي', col: [.9, .92, .96], hot: [1, .98, .9], bands: 0, w: .16 },
  rare: { name: 'نادر', col: [.62, .44, 1], hot: [.9, .84, 1], bands: 2, w: .2 },
  epic: { name: 'أسطوري', col: [1, .72, .14], hot: [1, .95, .7], bands: 3, w: .26 },
};
const st = globalThis.document?.documentElement.style; for (const k in TIERS) st?.setProperty('--loot-' + k, `rgb(${TIERS[k].col.map(v => Math.round(v * 255)).join(' ')})`);
const tierOf = t => typeof t === 'string' && Object.hasOwn(TIERS, t) ? TIERS[t] : TIERS.common;   // جاية من الشبكة: 'constructor' و'__proto__' ومش نص = عادي
const num = v => typeof v === 'number' && Number.isFinite(v);

const STEP = .7, NEAR = 1.45, FAR = 10.5;   // متر للخطوة (للرسم بس)، وأقرب وأبعد مكان للصندوق
const CAP = .22;                            // أقصى طول للصندوق من طول الشاشة
const LIFT = .16, BEAM = 38, LAND = .9;     // الصندوق فوق نص الشاشة بكام (من نص الطول، والموبايل مستوي)، طول العمود، ومدة النزول بالثواني
const BW = .46, BH = .38;                   // مقاس الصندوق بالمتر
const DUST = [1.5, 1.42, 1.32], INK = [.06, .05, .04], CUT = [1, .36, .1], GRAY = [.8, .8, .82];
const R = Math.random, rnd = (a, b) => a + R() * (b - a), ease = t => 1 - (1 - t) ** 3, sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const turn = a => Math.atan2(Math.sin(a), Math.cos(a));

const BOX_V = `
varying vec2 vUv; varying vec3 vN;
void main() { vUv = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
// المشربية: نجمة تمن رؤوس في كل خلية وماسة عند الأركان، وبرواز نحاس. النور جوه: هادي، والفتح بيملاه من تحت لفوق بخط منوّر
const BOX_F = `
uniform vec3 uCol, uHot; uniform float uGlow, uFill, uA, uDim, uLine;
varying vec2 vUv; varying vec3 vN;
float star(vec2 p) { p = abs(p); return min(max(p.x, p.y), (p.x + p.y) * .70710678); }
void main() {
  float dif = .42 + .7 * max(0., dot(normalize(vN), normalize(vec3(-.45, .85, .35))));
#ifdef LID
  vec3 c = vec3(.72, .52, .25) * dif + uCol * uGlow * .14;
#else
  vec2 u = vUv; float e = min(min(u.x, 1. - u.x), min(u.y, 1. - u.y));
  vec2 p = fract((u - .1) / .8 * 3.) - .5; float s = star(p), a1 = fwidth(s) + 1e-4, hole = 1. - smoothstep(.25 - a1, .25 + a1, s);
  float dd = abs(.5 - abs(p.x)) + abs(.5 - abs(p.y)), a2 = fwidth(dd) + 1e-4; hole = max(hole, 1. - smoothstep(.1 - a2, .1 + a2, dd)) * smoothstep(.085, .1, e);
  float rim = 1. - smoothstep(.07, .085, e);
  vec3 wood = vec3(.24, .145, .08) * (.82 + .18 * sin(u.y * 80. + sin(u.x * 11.) * 3.)), base = mix(wood, vec3(.7, .5, .22), rim) * dif;
  float lit = uGlow * (1. - uDim * .5), full = smoothstep(uFill + .025, uFill - .025, u.y) * step(.001, uFill), line = exp(-pow((u.y - uFill) * 28., 2.)) * step(.001, uFill) * step(uFill, .995) * uLine;
  vec3 inner = uCol * (.16 + lit * (.8 + .6 * (1. - s / .25))) + uHot * full * 1.05 + uHot * line;
  vec3 c = mix(base, inner, hole) + uHot * line * .3 * (1. - hole);
#endif
  gl_FragColor = vec4(c, uA);
}`;
const BEAM_V = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
// العمود: قلب رفيع وهالة، أقوى تحت وبيخف لفوق. الحلقات طالعة بالراحة (أقل من نبضة في الثانية في أي نقطة). uLo: الجزء اللي تحته مستخبي (النزول والسحب للسما)
const BEAM_F = `
uniform vec3 uCol, uHot; uniform float uA, uT, uBands, uLo, uHead, uFat;
varying vec2 vUv;
void main() {
  float x = vUv.x * 2. - 1., y = vUv.y, k = 1. / (1. + uFat), core = exp(-x * x * 18. * k * k), halo = exp(-x * x * 3.2 * k * k) * .38;
  float fade = exp(-y * 2.4) * smoothstep(0., .012, y) * smoothstep(uLo - .004, uLo + .004, y), m = y * ${BEAM}.;
  float b = 0.; if (uBands > .5) b = pow(.5 + .5 * sin(m * 1.3 - uT * 1.9 + x * 1.6 * uBands), 12.) * (.35 + .12 * uBands);
  float head = exp(-pow((y - uLo) * 90., 2.)) * uHead;
  vec3 c = uCol * (core * 1.1 + halo + b * halo * 2.4) + uHot * (core * .55 + head * 1.5);
  gl_FragColor = vec4(c * (fade + head * core) * uA, 0.);
}`;

// صندوق تجريبي بنفس أحداث js/loot/drop.js وview()، للمعرض والاختبار من غير شبكة ولا حساس
export class LootDemo {
  constructor() { this.fns = {}; this.d = null; this.n = 0; this.running = false; this.dir = 14; }
  on(name, fn) { (this.fns[name] ||= []).push(fn); return this; }
  emit(name, e) { for (const f of this.fns[name] || []) f(e); }
  drop(tier = 'common', steps = 6) { const id = 'd' + ++this.n; this.d = { id, tier, steps, walked: 0, state: 'walk', at: 0, ms: 2000 }; this.emit('drop', { id, hd: 0, steps, tier, first: this.n === 1 }); return this.d; }
  step(ok = true) { const d = this.d; if (!d || d.state !== 'walk') return; if (ok) d.walked++; this.emit('step', { id: d.id, left: d.steps - d.walked, walked: d.walked, ok, off: ok ? 5 : 60 }); if (d.walked >= d.steps) { d.state = 'here'; this.emit('here', { id: d.id }); } }
  here() { const d = this.d; if (!d) return; d.walked = d.steps; if (d.state === 'walk') { d.state = 'here'; this.emit('here', { id: d.id }); } }
  open(now) { const d = this.d; if (!d || d.state === 'taken') return; this.here(); d.state = 'open'; d.at = now; this.emit('open', { id: d.id, by: 'me', on: true, mine: true, ms: d.ms, why: null }); }
  cut(why = 'hit') { const d = this.d; if (!d || d.state !== 'open') return; d.state = 'here'; this.emit('open', { id: d.id, by: 'me', on: false, mine: true, ms: 0, why }); }
  other(on = true) { const d = this.d; if (d) this.emit('open', { id: d.id, by: 'x', on, mine: false, ms: on ? d.ms : 0, why: on ? null : 'stop' }); }
  take(mine = true) { const d = this.d; if (!d || d.state === 'taken') return; d.state = 'taken'; this.emit('taken', { id: d.id, by: mine ? 'me' : 'x', what: 'plate', mine, ms: 0 }); }
  run(on) { this.running = on; this.emit('run', { on }); }
  end() { this.d = null; }
  view(now) {
    const d = this.d; if (!d) return null; if (d.state === 'open' && now - d.at >= d.ms) this.take(true);
    return { id: d.id, hd: 0, tier: d.tier, steps: d.steps, left: d.steps - d.walked, walked: d.walked, state: d.state, run: this.running, dir: this.dir, open: d.state === 'open' ? Math.min(1, (now - d.at) / d.ms) : d.state === 'taken' ? 1 : 0 };
  }
}

export class LootFX {
  constructor(fx) {
    this.fx = fx; this.d = null; this.v = null; this.src = null; this.from = null; this.bound = new WeakSet(); this.yaw = 0; this.p = new THREE.Vector3(); this.s3 = new THREE.Vector3(); this.f = new THREE.Vector3();
    const U = v => ({ value: v }), uni = () => ({ uCol: U(new THREE.Color()), uHot: U(new THREE.Color()), uGlow: U(.4), uFill: U(0), uA: U(1), uDim: U(0), uLine: U(1) });
    this.body = new THREE.Mesh(new THREE.BoxGeometry(BW, BH, BW), new THREE.ShaderMaterial({ vertexShader: BOX_V, fragmentShader: BOX_F, uniforms: uni(), transparent: true }));
    const lid = new THREE.ConeGeometry(BW * .74, .15, 4, 1); lid.rotateY(Math.PI / 4); lid.translate(0, .075, 0);
    this.lid = new THREE.Mesh(lid, new THREE.ShaderMaterial({ vertexShader: BOX_V, fragmentShader: BOX_F, uniforms: this.body.material.uniforms, transparent: true, defines: { LID: 1 } }));
    const bg = new THREE.PlaneGeometry(1, 1); bg.translate(0, .5, 0);
    this.beam = new THREE.Mesh(bg, new THREE.ShaderMaterial({ vertexShader: BEAM_V, fragmentShader: BEAM_F, uniforms: { uCol: U(new THREE.Color()), uHot: U(new THREE.Color()), uA: U(1), uT: U(0), uBands: U(0), uLo: U(0), uHead: U(0), uFat: U(0) }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));   // نور بيتجمع ومابيغيّرش الشفافية: الكاميرا تحته تفضل ظاهرة
    this.box = new THREE.Group(); this.box.add(this.body, this.lid); this.root = new THREE.Group(); this.root.add(this.box, this.beam); this.root.visible = false; this.beam.renderOrder = 1; fx.scene.add(this.root);
  }
  get live() { return !!this.d; }
  // اللوت الحقيقي (new Loot من js/loot/drop.js) أو LootDemo. بيسمع أحداثه، وبيقرا view() كل فريم. bind تاني بيبدّل المصدر، والقديم بيتسكت
  bind(L) {
    if (!L) { this.from = this.src = null; this.clear(); return; } this.from = L; this.src = now => L.view(now); if (this.fx.kit && !this.warmed) this.warm(this.fx.r, this.fx.cam);
    if (this.bound.has(L)) return; this.bound.add(L); const on = (n, f) => L.on(n, e => { if (this.from === L) f.call(this, e); });
    on('drop', this.drop); on('step', this.step); on('here', this.here); on('run', this.run); on('open', this.open); on('taken', this.taken);
  }
  // من غير bind: الحالة بإيدك كل فريم
  view(v) { this.src = null; this.v = v; }
  clear() { this.d = null; this.running = false; this.root.visible = false; }
  warm(r, cam) { this.warmed = true; const was = this.root.visible; this.root.visible = true; r.compile(this.root, cam, this.fx.scene); this.root.visible = was; }   // الـshaders من بدري (bind أو تجهيز fx)، مش وقت أول صندوق. من غير لوت مابيتعملش

  // ---------- الأحداث ----------
  drop(e) {
    if (!num(e?.steps)) { this.clear(); return; }   // خطوات مش رقم: مفيش صندوق خالص
    if (this.d && this.d.id === e.id && !this.d.end) return; const T = tierOf(e.tier), old = this.d;
    this.d = { id: e.id, tier: T, t: 0, end: null, et: 0, first: !!e.first, dist: Math.min(FAR, Math.max(NEAR, (e.steps || 4) * STEP)), yaw: null, hideB: 0, hideL: 0, fill: 0, shown: 0, drain: 2.5, bump: 0, wob: 0, other: 0, otherAt: 0, otherMs: 2000, here: 0, ring: 0, mote: 0, open: false, s: 1, px: 0, py: 0, ok: false };
    if (old && !old.end && old.ok) this.puff(old.px, old.py, old.size, GRAY, 2);
    const u = this.body.material.uniforms, b = this.beam.material.uniforms; u.uCol.value.fromArray(T.col); u.uHot.value.fromArray(T.hot); b.uCol.value.fromArray(T.col); b.uHot.value.fromArray(T.hot); b.uBands.value = this.fx.q ? T.bands : 0;
  }
  step(e) { const d = this.d; if (!d || d.end || e.id !== d.id) return; if (e.ok) { d.bump = 1; if (this.fx.q && d.ok) this.ringAt(d, .5, 1.5, .35, .35); } else d.wob = 1; }
  here(e) { const d = this.d; if (!d || d.end || e.id !== d.id) return; d.here = 1e-3; if (d.ok) this.ringAt(d, .6, 2.1, .45, .5); }
  run(e) { this.running = !!e.on; }
  open(e) {
    const d = this.d; if (!d || d.end || e.id !== d.id) return;
    if (!e.mine) { d.other = e.on ? 1e-3 : 0; d.otherAt = this.fx.now; d.otherMs = e.ms || 2000; return; }
    if (e.on) { d.open = true; return; } d.open = false; const hard = e.why === 'hit' || e.why === 'shot'; d.drain = hard ? (this.fx.calm ? 3 : 8) : 2.4;
    if (hard && d.ok && d.shown > .04 && d.hideB < .5) this.snap(d);
  }
  taken(e) { const d = this.d; if (!d || d.end || e.id !== d.id) return; d.open = false; d.other = 0; d.end = e.mine ? 'mine' : 'other'; d.et = 0; this.lit = false; if (!d.ok) return; if (e.mine) this.burst(d); else this.puff(d.px, d.py, d.size, GRAY, 3); }

  // ---------- كل فريم ----------
  tick(now, dt, cam) {
    const fx = this.fx; let v = this.src ? this.src(now) : this.v, d = this.d;
    if (v && !num(v.left)) { this.clear(); return; }   // حالة باظت: الصندوق يختفي، وlive وbusy بيبقوا false
    if (v && (!d || d.id !== v.id) && v.state !== 'taken') { this.drop({ id: v.id, tier: v.tier, steps: v.left, first: false }); d = this.d; if (v.state !== 'walk') d.t = LAND + .5; }   // جه من غير drop (رجوع بعد قطع)
    if (!d) { this.root.visible = false; return; }
    if (!d.end && (!v || v.id !== d.id)) { d.end = 'fade'; d.et = 0; }
    if (v && !d.end && !d.here && (v.state === 'here' || v.state === 'open')) d.here = 1e-3;
    const calm = fx.calm, q = fx.q, T = d.tier; d.t += dt; if (d.end) d.et += dt; const ET = d.end === 'mine' ? 1.1 : d.end === 'other' ? .7 : .4; if (d.end && d.et >= ET) { this.clear(); return; }
    // المكان: اتجاه الكاميرا + dir، والبوصلة بتهزّ فبيتنعّم. من غير بوصلة: قدامك وقت ما نزل، وبيفضل مكانه
    const f = this.f.set(0, 0, -1).applyQuaternion(cam.quaternion); if (Math.abs(f.x) + Math.abs(f.z) > .05) this.yaw = Math.atan2(f.x, -f.z);
    if (v && !d.end && num(v.dir)) { const goal = this.yaw + v.dir * Math.PI / 180; d.yaw = d.yaw == null ? goal : d.yaw + turn(goal - d.yaw) * (1 - Math.exp(-dt * 3)); } else if (d.yaw == null) d.yaw = this.yaw;
    if (v && !d.end) { const goal = v.state === 'walk' ? Math.min(FAR, Math.max(NEAR, v.left * STEP)) : NEAR; d.dist += (goal - d.dist) * (1 - Math.exp(-dt * 2.6)); }
    // الفتح: من view (ساعة اللوت نفسه). حد تاني بيفتح: مؤقت من وقت الرسالة بلون أبيض. القفل بالراحة، والضربة بسرعة
    const mine = v && !d.end && v.state === 'open' && num(v.open) ? Math.max(0, Math.min(1, v.open)) : 0, them = d.other ? Math.min(1, (now - d.otherAt) / d.otherMs) : 0, want = d.end === 'mine' ? 1 : Math.max(mine, them * .9);
    d.fill = want >= d.fill ? want : Math.max(want, d.fill - dt * d.drain); d.shown += (d.fill - d.shown) * Math.min(1, dt * 14);
    if (d.here) d.here += dt; d.bump = Math.max(0, d.bump - dt * 4); d.wob = Math.max(0, d.wob - dt * 2.2);

    // النزول من السما: العمود الأول وبعده الصندوق ماشي عليه
    const slow = d.first ? 1.3 : 1, tl = d.t / slow, drop = sm(0, .45, tl), fall = ease(Math.min(1, Math.max(0, (tl - .3) / (LAND - .3)))), bob = calm ? 0 : Math.sin(d.t * 1.6) * .035;
    const y = d.dist * Math.tan((cam.fov || 50) * Math.PI / 360) * LIFT / (cam.zoom || 1) + bob + (1 - fall) * 5.5, p = this.p.set(Math.sin(d.yaw) * d.dist, y, -Math.cos(d.yaw) * d.dist).add(cam.position);
    if (!d.landed && tl >= LAND) { d.landed = true; if (d.ok) this.ringAt(d, .4, 2.4, .5, .55); }
    // المقاس على الشاشة: CAP بالكتير، ولو نزل في النص اللي تحت بيبهت
    const on = fx.spot(p, this.s3), k = fx.k || 1, z = on ? this.s3.z : d.dist, raw = k * BH / z, s = Math.min(1, CAP * fx.h / Math.max(1, raw)); d.ok = on && this.s3.x > -raw && this.s3.x < fx.w + raw; d.px = this.s3.x; d.py = this.s3.y; d.size = raw * s;
    const safe = on ? 1 - .6 * sm(fx.h * .55, fx.h * .82, this.s3.y) : 1;
    let A = Math.min(1, Math.max(0, (tl - .3) / .2)) * safe, S = s * (1 + .09 * Math.sin(Math.min(1, d.bump) * Math.PI) * (calm ? .5 : 1)), lidY = d.shown * .13, lidR = 0, beamA = drop * safe, lo = 1 - drop, fat = 0;
    if (d.end === 'mine') { const e = d.et / ET; S *= 1 + .3 * ease(Math.min(1, e * 2)); A *= 1 - sm(.25, .55, e); lidY += 1.6 * ease(e); lidR = e * (calm ? 2 : 6); fat = Math.sin(Math.min(1, e * 1.6) * Math.PI) * (calm ? .4 : 1.4) * (this.lit ? 1 : .3); beamA *= 1 - sm(.3, 1, e); }
    else if (d.end === 'other') { const e = d.et / ET; S *= 1 - ease(e); A *= 1 - sm(.5, 1, e); lo = ease(e); }
    else if (d.end === 'fade') { const e = d.et / ET; A *= 1 - e; beamA *= 1 - e; }
    S = Math.min(S, CAP * fx.h / Math.max(1, raw));   // النبضة وتكبير الاستلام مايعدّوش CAP
    // مفيش حاجة على جسم حد في الكاميرا: لو الصندوق أو العمود قطع صندوق شخص ظاهر بيبهت (بالراحة، مش فجأة)
    const half = raw * S * .75, bw = Math.max(3, k * T.w * Math.max(.6, s) / z * 1.6), top = d.py - raw * S * .7; let hb = 0, hl = 0;
    if (on) for (const o of fx.visible) { if (o.lost || !(o.fade > .05) || !o.box) continue; const b = o.box, inX = (l, r) => r > b.x && l < b.x + b.w; if (inX(d.px - half, d.px + half) && d.py + half > b.y && d.py - half < b.y + b.h) hb = 1; if (inX(d.px - bw / 2, d.px + bw / 2) && top > b.y) hl = 1; }
    const kk = 1 - Math.exp(-dt * 6); d.hideB += (hb - d.hideB) * kk; d.hideL += (hl - d.hideL) * kk; A *= 1 - .75 * d.hideB; beamA *= 1 - .85 * d.hideL;
    const dim = this.running && !d.end ? 1 : 0, quake = d.other && !calm && !d.end ? Math.sin(d.t * 37) * .045 : 0, wob = calm ? 0 : Math.sin(d.t * 19) * .09 * d.wob;
    this.root.visible = true; this.box.position.copy(p); this.box.scale.setScalar(S); this.box.rotation.set(0, -d.yaw + (calm || !q ? 0 : d.t * .22), wob + quake); this.lid.position.y = BH / 2 + lidY; this.lid.rotation.set(lidR * .3, lidR, quake * 1.5);
    const breathe = d.here && !d.open && !d.other && !calm ? .12 * Math.sin(d.here * 3.14) : 0, u = this.body.material.uniforms;   // نفَس واحد كل ثانيتين: مستنيك تثبّت عليه
    u.uGlow.value = (.42 + breathe + (d.here ? .18 : 0)) * (d.end === 'mine' ? this.lit && !calm ? 1 + 2 * d.et : 1 + .4 * d.et : 1); u.uFill.value = d.shown; u.uA.value = A; u.uDim.value = dim; u.uLine.value = d.other && !mine ? .6 : 1; this.body.visible = this.lid.visible = A > .01 && S > .01;
    if (d.other && !mine) u.uHot.value.setRGB(1, 1, 1); else u.uHot.value.fromArray(T.hot);
    const b = this.beam.material.uniforms, ty = this.p.y + BH / 2 * S; this.beam.position.set(p.x, ty, p.z); this.beam.scale.set(T.w * (q ? 1 : .8) * Math.max(.6, s), BEAM, 1); this.beam.rotation.set(0, Math.atan2(cam.position.x - p.x, cam.position.z - p.z), 0);
    b.uA.value = beamA * (dim ? .5 : 1) * (calm ? .8 : 1); b.uT.value = calm ? 0 : d.t; b.uLo.value = lo; b.uHead.value = d.end ? 0 : (1 - sm(.35, .5, tl)) * (calm ? .4 : 1); b.uFat.value = fat; this.beam.visible = b.uA.value > .01;
    if (!fx.kit || !d.ok) return;
    // نقط نور طالعة من الغطا وهو بيتفتح (على قد الجودة)
    const gap = [.22, .1, .06][q] * (calm ? 1.6 : 1); if (d.shown > .05 && !d.end && d.hideB < .5) { d.mote += dt; while (d.mote > gap) { d.mote -= gap; const o = fx.P.next(GLOW, d.px + rnd(-.35, .35) * d.size, d.py - d.size * .55, rnd(.06, .12) * d.size * (1 + d.shown), rnd(.7, 1.2), d.other && !mine ? [1, 1, 1] : T.col); o.vy = -rnd(.6, 1.3) * d.size; o.vx = rnd(-.15, .15) * d.size; o.a = .5 + .5 * d.shown; o.add = .5; o.rise = .2; o.fall = 1.4; fx.P.put(); } } else d.mote = 0;
  }
  // الحاجات اللي ثابتة على الصندوق: نور ناعم حواليه، وحلقة «ثبّت هنا» بتقفل عليه وهو بيتفتح
  draw(B) {
    const d = this.d, fx = this.fx; if (!d || !d.ok || !this.root.visible) return; const T = d.tier, A = this.body.material.uniforms.uA.value, x = d.px, y = d.py, z = d.size, c = d.other && !d.open ? [1, 1, 1] : T.col;
    const g = (.2 + .3 * this.body.material.uniforms.uGlow.value + .35 * d.shown) * A * (this.running && !d.end ? .6 : 1), gz = z * (1.9 + .7 * d.shown); B.put(x, y, gz, gz, 0, .8, GLOW, 0, 0, 0, 0, 0, c[0], c[1], c[2], g);
    if (!d.here || d.end) return; const k = sm(0, .35, d.here) * A, r = z * (1 - .22 * d.shown), th = Math.max(.035, .05 + .06 * d.shown), spin = fx.calm ? 0 : d.t * .12 % 1;
    B.put(x, y, r * 2 + 6, r * 2 + 6, 0, 0, RING, th * 1.6, 6, spin, .3, 0, INK[0], INK[1], INK[2], k * .45); B.put(x, y, r * 2, r * 2, 0, .2, RING, th, 6, spin, .3, 0, c[0], c[1], c[2], k * (.75 + .25 * d.shown));
  }

  // ---------- جسيمات ----------
  ringAt(d, a, b, life, al) { const fx = this.fx; if (!fx.kit) return; const c = d.tier.col, o = fx.P.next(RING, d.px, d.py, d.size * a, life, c); o.w1 = o.h1 = d.size * b; o.p = .1; o.a = al * (fx.calm ? .6 : 1); o.add = .4; fx.P.put(); }
  puff(x, y, z, col, n) { const fx = this.fx; if (!fx.kit || !z) return; for (let i = fx.count(n); i--;) { const a = R() * 6.283, o = fx.P.next('dust', x + Math.cos(a) * z * .2, y + z * .3, z * rnd(.7, 1.1), rnd(.5, .8), col === GRAY ? DUST : col); o.vx = Math.cos(a) * z * .8; o.vy = -z * rnd(.2, .6); o.rot = R() * 6; o.a = .45; o.add = 0; o.fall = 1.2; fx.P.grow(1.8); fx.P.put(); } }
  // اتضربت وهو بيتفتح: الغطا بيخبط، النور بيطفي، شرر بلونه بيقع، وحلقة مقطّعة
  snap(d) {
    const fx = this.fx, P = fx.P, z = d.size, c = d.tier.col; if (!fx.kit) return; this.puff(d.px, d.py, z, GRAY, 3);
    let o = P.next(RING, d.px, d.py, z * 1.3, .32, CUT); o.w1 = o.h1 = z * 2.1; o.p = .09; o.u0 = 5; o.u1 = R(); o.u2 = .35; o.a = fx.calm ? .5 : .9; o.add = .35; P.put();
    for (let i = fx.count(10); i--;) { const a = -Math.PI / 2 + rnd(-1.3, 1.3), v = rnd(.8, 2.2) * z; o = P.next(SHARD, d.px + rnd(-.3, .3) * z, d.py - z * .3, rnd(.08, .16) * z, rnd(.4, .7), R() < .3 ? d.tier.hot : c); o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v; o.g = z * 7; o.vr = rnd(-12, 12); o.p = .5; o.u0 = rnd(-.3, .3); o.add = .4; P.put(); }
  }
  // خدته: النور بيتفرط. الوهج والأشعة بإذن lens.light، ومن غيره النقط والشظايا بس
  burst(d) {
    const fx = this.fx, P = fx.P, z = d.size, c = d.tier.col, h = d.tier.hot, calm = fx.calm, lit = this.lit = !!fx.kit && fx.lens.light(); if (!fx.kit) return; let o;
    if (lit) { o = P.next(GLOW, d.px, d.py, z * 2.6, .4, c); o.a = calm ? .35 : .65; o.add = .7; P.put(); if (fx.q && !calm) { o = P.next('rays', d.px, d.py, z * 2.2, .6, h); o.vr = 1.2; o.a = .55; o.add = .5; P.grow(1.4); P.put(); } }
    o = P.next(RING, d.px, d.py, z * .6, .55, c); o.w1 = o.h1 = z * 3.2; o.p = .08; o.a = lit ? .9 : .5; o.add = .4; P.put(); fx.few = lit ? 1 : .6;
    for (let i = fx.count(18); i--;) { const a = R() * 6.283, v = rnd(1, 3.4) * z; o = P.next(SHARD, d.px + Math.cos(a) * z * .25, d.py + Math.sin(a) * z * .25, rnd(.08, .17) * z, rnd(.45, .85), R() < .35 ? h : c); o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v - z; o.g = z * 4; o.drag = 1.6; o.vr = rnd(-12, 12); o.p = .5; o.u0 = rnd(-.3, .3); o.add = .4; P.put(); }
    for (let i = fx.count(16); i--;) { o = P.next(GLOW, d.px + rnd(-.5, .5) * z, d.py + rnd(-.4, .4) * z, rnd(.08, .16) * z, rnd(.9, 1.6), R() < .3 ? h : c); o.vy = -rnd(.5, 1.6) * z; o.vx = rnd(-.4, .4) * z; o.wait = R() * .2; o.add = .5; o.fall = 1.3; P.put(); } fx.few = 1;
  }
}
