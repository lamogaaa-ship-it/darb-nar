// مؤثرات الإنزال (PLAY_PLAN 5.1 و5.4، والمنطق في js/loot/drop.js). رسم بس: مفيش هنا أي قرار، ولا بيلمس الضرب.
// صندوق ميدان صلب (js/fx/crate.js، من رسمنا بالكود) طاير قدامك في اتجاه الصندوق في العالم (dir من view)، ومعاه عمود نور للسما.
// النزول: العمود بينزل من السما وعلامة على مكان الهبوط، وبعدها الصندوق نازل بسرعة و4 فوهات دفع تحته بتهدّيه، والهبطة غبار وحلقة وكبسة صغيرة للصندوق.
// وهو مستنيك: لمبة ونور بيتنفّس بالراحة، ولما تقرّب الغطا بيتفتح شعرة والنور بيهرب من الفتحة. الفتح: الشريط بيتملى من قدام لورا، والغطا بيعلى، والحلقة بتقفل.
// خدته: الغطا بيتفتح على آخره، ونور بلون الندرة، والهدية (أيقونة من js/ui/icons.js) طالعة منه. حد تاني خده: الغطا بيتقفل والنور بيطفي والصندوق بيروح في دخان رمادي.
// لون الندرة في الشريط واللمبة والنور اللي جوه والعمود بس (والعمود بعدد حلقات عشان عمى الألوان)، مش الصندوق كله.
// أوامر الرسم: الصندوق كله 1 (الغطا جزء منه)، والعمود 1، والنار تحت في النزول بس، والهدية في الاستلام بس. الباقي جسيمات fx العادية.
// السلامة: الصندوق مابيعدّيش CAP من طول الشاشة، ولو نزل في النص اللي تحت بيبهت (الكاميرا تفضل ظاهرة)، والعمود من فوق الصندوق للسما بس. مفيش رسم على جسم حد: لو أي حاجة من اللوت قطعت صندوق شخص ظاهر بتختفي لصفر (free()).
// الوميض: النور الكبير الوحيد (الاستلام) بياخد إذن lens.light(). الباقي نور بيتغيّر بالراحة (أسرع حاجة نَفَس كل ثانيتين). «وميض أقل»: من غير هزّة ولا رعشة ولا لف، والنور أهدى.
import * as THREE from 'three';
import { RING, GLOW, SHARD } from './quads.js';
import { crateGeo, flameGeo, CRATE_V, CRATE_F, FLAME_V, FLAME_F, W as CW, D as CD, BOT, TOP } from './crate.js';
import { ICONS, MARKS, GUN_SHAPES } from '../ui/icons.js';
import { BOXES } from '../gear.js';

// الندرة: اللون، عدد حلقات العمود، وعرضه بالمتر. نفس الألوان في CSS (--loot-common وأخواتها) للواجهة
export const TIERS = {
  common: { name: 'عادي', col: [.9, .92, .96], hot: [1, .98, .9], bands: 0, w: .16 },
  rare: { name: 'نادر', col: [.62, .44, 1], hot: [.9, .84, 1], bands: 2, w: .2 },
  epic: { name: 'أسطوري', col: [1, .72, .14], hot: [1, .95, .7], bands: 3, w: .26 },
};
const st = globalThis.document?.documentElement.style; for (const k in TIERS) st?.setProperty('--loot-' + k, `rgb(${TIERS[k].col.map(v => Math.round(v * 255)).join(' ')})`);
const tierKey = t => typeof t === 'string' && Object.hasOwn(TIERS, t) ? t : 'common';
const tierOf = t => typeof t === 'string' && Object.hasOwn(TIERS, t) ? TIERS[t] : TIERS.common;   // جاية من الشبكة: 'constructor' و'__proto__' ومش نص = عادي
const num = v => typeof v === 'number' && Number.isFinite(v);

const STEP = .7, NEAR = 1.45, FAR = 10.5;   // متر للخطوة (للرسم بس)، وأقرب وأبعد مكان للصندوق
const CAP = .22;                            // أقصى طول للصندوق من طول الشاشة
const LIFT = .16, BEAM = 38, LAND = 1.5, FALL = .35, H0 = 6;   // الصندوق فوق نص الشاشة بكام (من نص الطول، والموبايل مستوي)، طول العمود، ومدة النزول بالثواني، وإمتى الصندوق بيبدأ ينزل، ومن ارتفاع كام متر
const BH = TOP - BOT;                       // طول الصندوق بالمتر (المقاس على الشاشة منه)
const REST = -.55, TILT = .2, CRACK = .07;  // الصندوق واقف بزاوية (قدامه وجنبه باينين)، ومايل لقدام شوية عشان فوقه يبان، وفتحة الغطا وانت واصل
const WQ = (CW * Math.abs(Math.cos(REST)) + CD * Math.abs(Math.sin(REST))) / (2 * BH);   // نص عرضه على الشاشة قصاد طوله
const DUST = [1.5, 1.42, 1.32], INK = [.06, .05, .04], CUT = [1, .36, .1], GRAY = [.8, .8, .82], SMOKE = [.95, .95, .97], DUST_R = [.82, .76, .68];
const R = Math.random, rnd = (a, b) => a + R() * (b - a), ease = t => 1 - (1 - t) ** 3, sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const pn = (P, a, b, c, d, e, f) => { const o = P.next(a, b, c, d, e, f); o.tag = 1; return o; };   // جسيمات اللوت معلّمة: Particles.step بيخبّيها فورًا فوق أي شخص (cull)
const tintK = (x, m) => Math.min(1.25, Math.max(.8, 1 + (x / m - 1) * .5));   // لون نور المكان: نصّه بس ومحدود
const turn = a => Math.atan2(Math.sin(a), Math.cos(a)), back = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;   // back: بيعدّي شوية ويرجع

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
  float ink = exp(-x * x * 7. * k * k) * fade * .38;   // ظل غامق رفيع تحت القلب: العمود باين على حيطة فاتحة
  gl_FragColor = vec4(c * (fade + head * core) * uA, ink * uA);
}`;
// الهدية: الأيقونة مترسومة على canvas بحافة غامقة وهالة بلون الندرة
const GIFT_F = `uniform sampler2D uMap; uniform float uA; varying vec2 vUv; void main() { vec4 t = texture2D(uMap, vUv); gl_FragColor = vec4(t.rgb, t.a * uA); }`;
// أيقونة كل هدية (js/ui/icons.js). السلاح: خياله من GUN_SHAPES
const GIFT_ICON = { ammo: ICONS.reload, plate: ICONS.shield, med: ICONS.med, nades: ICONS.frag, double: MARKS.bolt, scout: MARKS.eye, mask: MARKS.moon };
const PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };   // النور بيتجمع (rgb)، والـalpha بيغمّق اللي تحته شوية (حافة INK)

const DEMO_GIFT = { common: 'plate', rare: 'scout', epic: 'sahm' };   // الهدية في الصندوق التجريبي على قد الندرة (عشان أيقونة سلاح وأيقونة قوة يبانوا في المعرض)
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
  take(mine = true) { const d = this.d; if (!d || d.state === 'taken') return; d.state = 'taken'; this.emit('taken', { id: d.id, by: mine ? 'me' : 'x', what: DEMO_GIFT[d.tier] || 'plate', mine, ms: 0 }); }
  run(on) { this.running = on; this.emit('run', { on }); }
  end() { this.d = null; }
  view(now) {
    const d = this.d; if (!d) return null; if (d.state === 'open' && now - d.at >= d.ms) this.take(true);
    return { id: d.id, hd: 0, tier: d.tier, steps: d.steps, left: d.steps - d.walked, walked: d.walked, state: d.state, run: this.running, dir: this.dir, open: d.state === 'open' ? Math.min(1, (now - d.at) / d.ms) : d.state === 'taken' ? 1 : 0 };
  }
}

export class LootFX {
  constructor(fx) {
    this.fx = fx; this.snd = null; this.d = null;   // snd: sfx.loot من برّه (main.js: fx.loot.snd = sfx.loot). من غير import لـaudio.js، وكل نداء بـ?. فلو مش موجود مفيش صوت وبس
    this.marked = false; this.v = null; this.src = null; this.from = null; this.bound = new WeakSet(); this.yaw = 0; this.p = new THREE.Vector3(); this.home = new THREE.Vector3(); this.s3 = new THREE.Vector3(); this.s4 = new THREE.Vector3(); this.r3 = new THREE.Vector3(); this.f = new THREE.Vector3();
    const U = v => ({ value: v }), C = () => U(new THREE.Color());
    this.body = new THREE.Mesh(crateGeo(), new THREE.ShaderMaterial({ vertexShader: CRATE_V, fragmentShader: CRATE_F, transparent: true, uniforms: { uCol: C(), uHot: C(), uKey: U(new THREE.Color(1, 1, 1)), uAmb: U(new THREE.Color(.6, .6, .6)), uA: U(1), uGlow: U(.4), uFill: U(0), uLeak: U(0), uOpen: U(0), uLamp: U(0), uCut: U(0), uGray: U(0), uDim: U(0), uLid: U(0), uLidY: U(0), uQ: U(1) } }));
    this.flame = new THREE.Mesh(flameGeo(), new THREE.ShaderMaterial({ vertexShader: FLAME_V, fragmentShader: FLAME_F, uniforms: { uThrust: U(0), uT: U(0), uA: U(1) }, side: THREE.DoubleSide, ...PRE })); this.flame.renderOrder = 1; this.body.add(this.flame);
    const bg = new THREE.PlaneGeometry(1, 1); bg.translate(0, .5, 0);
    this.beam = new THREE.Mesh(bg, new THREE.ShaderMaterial({ vertexShader: BEAM_V, fragmentShader: BEAM_F, uniforms: { uCol: C(), uHot: C(), uA: U(1), uT: U(0), uBands: U(0), uLo: U(0), uHead: U(0), uFat: U(0) }, side: THREE.DoubleSide, ...PRE }));   // الكاميرا تحته تفضل ظاهرة
    fx.P.cull = (x, y, z) => !this.free(x - z * .5, x + z * .5, y - z * .5, y + z * .5);
    const blank = this.blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true; this.gifts = new Map();
    this.gift = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: BEAM_V, fragmentShader: GIFT_F, uniforms: { uMap: U(blank), uA: U(0) }, transparent: true, depthTest: false, depthWrite: false })); this.gift.renderOrder = 2; this.gift.visible = false;
    this.box = new THREE.Group(); this.box.add(this.body); this.root = new THREE.Group(); this.root.add(this.box, this.beam, this.gift); this.root.visible = false; this.beam.renderOrder = 1; fx.scene.add(this.root);
  }
  get live() { return !!this.d; }
  // true لو العلامة على الصندوق، false لو لأ، null لو مفيش صندوق مرسوم (الواجهة ترجع للبوصلة)
  onMark() { const d = this.d; return d && !d.end ? this.marked : null; }
  // مكانه على الشاشة (بكسل CSS) وحجمه: للعدّاد اللي جنبه. على: ظاهر وقتها
  get spot() { const d = this.d, o = this._spot ||= { on: false, x: 0, y: 0, s: 0, a: 0 }; o.on = !!d && !d.end && d.ok && !!d.landed && this.root.visible; if (o.on) { o.x = d.px; o.y = d.py; o.s = Math.max(d.size, (d.half * 1.12 + 6) / .62); o.a = this.body.material.uniforms.uA.value; } return o; }
  // اللوت الحقيقي (new Loot من js/loot/drop.js) أو LootDemo. بيسمع أحداثه، وبيقرا view() كل فريم. bind تاني بيبدّل المصدر، والقديم بيتسكت
  bind(L) {
    if (!L) { this.from = this.src = null; this.clear(); return; } this.from = L; this.src = now => L.view(now); if (this.fx.kit && !this.warmed) this.warm(this.fx.r, this.fx.cam);
    if (this.bound.has(L)) return; this.bound.add(L); const on = (n, f) => L.on(n, e => { if (this.from === L) f.call(this, e); });
    on('drop', this.drop); on('step', this.step); on('here', this.here); on('run', this.run); on('open', this.open); on('taken', this.taken);
  }
  // من غير bind: الحالة بإيدك كل فريم
  view(v) { this.src = null; this.v = v; }
  clear() { const sn = this.snd; if (sn) { sn.thrust?.(false); sn.open?.(0); sn.stop?.(); } this.d = null; this.running = false; this.marked = false; this.root.visible = false; this.gift.visible = false; this.gift.material.uniforms.uMap.value = this.blank; this.drain(); }
  drain() { for (const t of this.gifts.values()) t.tex?.dispose(); this.gifts.clear(); }   // خامات الهدية: مع كل صندوق جديد بتتعمل تاني (drop)
  // اللعبة خلصت: كل اللي على الكارت يتشال
  dispose() { this.clear(); this.fx.scene.remove(this.root); for (const m of [this.body, this.flame, this.beam, this.gift]) { m.geometry.dispose(); m.material.dispose(); } this.blank.dispose(); }
  warm(r, cam) { this.warmed = true; const all = [this.root, this.body, this.flame, this.beam, this.gift], was = all.map(o => o.visible); for (const o of all) o.visible = true; r.compile(this.root, cam, this.fx.scene); all.forEach((o, i) => { o.visible = was[i]; }); }   // الـshaders من بدري (bind أو تجهيز fx)، مش وقت أول صندوق. من غير لوت مابيتعملش

  // ---------- الأحداث ----------
  drop(e) {
    if (!num(e?.steps)) { this.clear(); return; }   // خطوات مش رقم: مفيش صندوق خالص
    if (this.d && this.d.id === e.id && !this.d.end) return; const T = tierOf(e.tier), old = this.d;
    this.d = { id: e.id, tier: T, tk: tierKey(e.tier), quiet: false, t: 0, end: null, et: 0, first: !!e.first, dist: Math.min(FAR, Math.max(NEAR, e.steps * STEP)), yaw: null, hideB: 0, hideL: 0, hideG: 0, seen: false, fill: 0, shown: 0, drain: 2.5, bump: 0, wob: 0, other: 0, otherAt: 0, otherMs: 2000, here: 0, ring: 0, mote: 0, open: false, s: 1, px: 0, py: 0, ok: false, lid: 0, thr: 0, lt: 0, cut: 0, half: 0, tl: 0, rok: false, rx: 0, ry: 0, rs: 0, gift: null };
    if (old && !old.end && old.ok) this.puff(old.px, old.py, old.size, GRAY, 2); this.gift.visible = false;
    for (const w of BOXES[e.tier]?.has || []) this.wrap(w, T);   // أيقونات اللي ممكن يطلع من الصندوق بتترسم وتترفع للكارت من دلوقتي، مش لحظة الاستلام
    const u = this.body.material.uniforms, b = this.beam.material.uniforms; u.uCol.value.fromArray(T.col); u.uHot.value.fromArray(T.hot); b.uCol.value.fromArray(T.col); b.uHot.value.fromArray(T.hot); b.uBands.value = this.fx.q ? T.bands : 0;
  }
  step(e) { const d = this.d; if (!d || d.end || e.id !== d.id) return; if (e.ok) { d.bump = 1; if (this.fx.q && d.ok) this.ringAt(d, .5, 1.5, .35, .35); } else d.wob = 1; }
  here(e) { const d = this.d; if (!d || d.end || e.id !== d.id) return; d.here = 1e-3; if (d.ok) this.ringAt(d, .6, 2.1, .45, .5); }
  run(e) { this.running = !!e.on; }
  open(e) {
    const d = this.d; if (!d || d.end || e.id !== d.id) return;
    if (!e.mine) { d.other = e.on ? 1e-3 : 0; d.otherAt = this.fx.now; d.otherMs = e.ms || 2000; return; }
    if (e.on) { d.open = true; return; } d.open = false; const hard = e.why === 'hit' || e.why === 'shot'; d.drain = hard ? (this.fx.calm ? 3 : 8) : 2.4;
    if (hard && d.shown > .04) d.cut = 1; if (hard && d.ok && d.shown > .04 && d.hideB < .5) this.snap(d);
  }
  taken(e) { const d = this.d; if (!d || d.end || e.id !== d.id) return; const sn = this.snd; if (d.so) { d.so = 0; sn?.open(0); } if (e.mine) sn?.take(d.tk); else sn?.lost(); d.open = false; d.other = 0; d.end = e.mine ? 'mine' : 'other'; d.et = 0; this.lit = false; if (e.mine) d.gift = this.wrap(e.what, d.tier); if (!d.ok) return; if (e.mine) this.burst(d); else this.smoke(d); }

  // ---------- كل فريم ----------
  tick(now, dt, cam) {
    const fx = this.fx; let v = this.src ? this.src(now) : this.v, d = this.d;
    if (v && !num(v.left)) { this.clear(); return; }   // حالة باظت: الصندوق يختفي، وlive وbusy بيبقوا false
    if (v && (!d || d.id !== v.id) && v.state !== 'taken') { this.drop({ id: v.id, tier: v.tier, steps: v.state === 'walk' ? num(v.near) ? v.near : v.left : 0, first: false }); d = this.d; d.quiet = true; if (v.state !== 'walk') d.t = LAND + .5; }   // جه من غير drop (رجوع بعد قطع): من near (اللي بيترسم) مش left، فمابيظهرش أبعد من آخر مرة
    if (!d) { this.root.visible = false; this.marked = false; return; }
    if (!d.end && (!v || v.id !== d.id)) { d.end = 'fade'; d.et = 0; if (d.so) { d.so = 0; this.snd?.open(0); } if (d.landed && !d.quiet) this.snd?.leave(); }   // راح من غير ما حد ياخده (lost من الحَكَم): طالع بالدفع
    if (v && !d.end && !d.here && (v.state === 'here' || v.state === 'open')) d.here = 1e-3;
    const calm = fx.calm, q = fx.q, T = d.tier, sn = this.snd; d.t += dt; if (d.end) d.et += dt; const ET = d.end === 'mine' ? 2 : d.end === 'other' ? 1.4 : d.landed ? .55 : .4; if (d.end && d.et >= ET) { this.clear(); return; }
    // الخروج: الغطا بيتقفل، والفوهات بتولّع (ign)، وبعدها الصندوق طالع للسما على منحنى النزول بالعكس (ur^2.4)
    const ee = d.end ? d.et / ET : 0, ign = d.end === 'mine' ? .56 : d.end === 'other' ? .3 : d.end === 'fade' && d.landed ? 0 : 9, ur = d.ur = d.end && ign < 1 ? Math.max(0, Math.min(1, (ee - ign - .06) / (1 - ign - .06))) : 0, lift = ur ** 2.4 * H0 * 1.4;
    // المكان: اتجاه الكاميرا + dir، والبوصلة بتهزّ فبيتنعّم. من غير بوصلة: قدامك وقت ما نزل، وبيفضل مكانه
    const f = this.f.set(0, 0, -1).applyQuaternion(cam.quaternion); if (Math.abs(f.x) + Math.abs(f.z) > .05) this.yaw = Math.atan2(f.x, -f.z);
    // الاتجاه بيتظبّط من البوصلة بالراحة جدًا (بتغلط جوه البيت): الصندوق بيتقفل في العالم مكان ما نزل مش بيتحرك مع كل قراية
    if (v && !d.end && num(v.dir)) { const goal = this.yaw + v.dir * Math.PI / 180; d.yaw = d.yaw == null ? goal : d.yaw + turn(goal - d.yaw) * (1 - Math.exp(-dt * .35)); } else if (d.yaw == null) d.yaw = this.yaw;
    if (!d.sb) { d.sb = 1; if (!d.quiet && !d.end) sn?.beacon(d.tk, { dist: d.dist, pan: Math.max(-1, Math.min(1, Math.sin(turn(d.yaw - this.yaw)))) }); }   // إشارة النزول: أول فريم (لما الاتجاه يتعرف)، مش في drop
    // البُعد: بيقرّب بس، عمره ما بيبعد وإنت ماشي (3DOF: الكاميرا مابتتحركش في العالم، فأي زيادة هنا كانت بتبان إن الصندوق بيبعد). بيزيد مع صندوق جديد بس (drop). near فيه الخطوات المؤكدة والمحتملة والتقريب بالحركة
    if (v && !d.end) { const rest = v.state === 'walk' ? (num(v.near) ? v.near : v.left) : 0, goal = Math.min(FAR, Math.max(NEAR, rest * STEP)); if (goal < d.dist) d.dist += (goal - d.dist) * (1 - Math.exp(-dt * 2.6)); }
    // الفتح: من view (ساعة اللوت نفسه). حد تاني بيفتح: مؤقت من وقت الرسالة بلون أبيض. القفل بالراحة، والضربة بسرعة
    const mine = v && !d.end && v.state === 'open' && num(v.open) ? Math.max(0, Math.min(1, v.open)) : 0, them = d.other ? Math.min(1, (now - d.otherAt) / d.otherMs) : 0, want = d.end === 'mine' ? 1 : Math.max(mine, them * .9);
    d.fill = want >= d.fill ? want : Math.max(want, d.fill - dt * d.drain); d.shown += (d.fill - d.shown) * Math.min(1, dt * 14);
    if (d.here && !d.sn) { d.sn = 1; if (!d.quiet) sn?.near(); }   // أول here بس لكل صندوق
    if (mine > 0) { d.so = 1; sn?.open(mine); } else if (d.so) { d.so = 0; sn?.open(0); }   // الفتح كل فريم، و0 لما يتقطع
    if (d.here) d.here += dt; d.bump = Math.max(0, d.bump - dt * 4); d.wob = Math.max(0, d.wob - dt * 2.2);

    // النزول: العمود بينزل من السما الأول (وعلامة على مكان الهبوط)، وبعده الصندوق نازل بسرعة والدفع بيهدّيه لحد ما يقف
    const slow = d.first ? 1.3 : 1, tl = d.tl = d.t / slow, drop = sm(0, .45, tl), u = Math.min(1, Math.max(0, (tl - FALL) / (LAND - FALL))), fall = 1 - (1 - u) ** 2.4;
    if (!d.st && !d.landed && tl >= FALL) { d.st = 1; if (!d.quiet) sn?.thrust(true); }
    if (!d.landed && tl >= LAND) { d.landed = true; d.lt = tl > LAND + .2 ? 9 : 0; if (d.st) sn?.thrust(false); if (!d.lt && !d.quiet) sn?.land(d.tk); if (d.ok && !d.lt) this.dust(d); } if (d.landed) d.lt += dt;   // رجوع بعد قطع: واقف من غير غبار
    d.thr = ign < 1 ? sm(ign, ign + .06, ee) * (1 - .2 * ur) : d.landed ? Math.max(0, d.thr - dt * 7) : sm(.12, .4, u) * (1 - .3 * sm(.85, 1, u)); if (ur > 0 && !d.kick) { d.kick = 1; if (d.end !== 'fade') sn?.thrust(true); if (d.ok) this.dust(d); }   // الإقلاع: نفس غبار الهبطة
    const yb = d.dist * Math.tan((cam.fov || 50) * Math.PI / 360) * LIFT / (cam.zoom || 1), y = yb + (1 - fall) * H0 + lift, p = this.p.set(Math.sin(d.yaw) * d.dist, y, -Math.cos(d.yaw) * d.dist).add(cam.position);
    // المقاس على الشاشة: CAP بالكتير، ولو نزل في النص اللي تحت بيبهت
    const on = fx.spot(p, this.s3), k = fx.k || 1, z = on ? this.s3.z : d.dist, raw = k * BH / z, s = Math.min(1, CAP * fx.h / Math.max(1, raw)); d.ok = on && this.s3.x > -raw && this.s3.x < fx.w + raw; d.px = this.s3.x; d.py = this.s3.y; d.size = raw * s;
    if (!d.landed) { const r = this.r3.set(Math.sin(d.yaw) * d.dist, yb, -Math.cos(d.yaw) * d.dist).add(cam.position); d.rok = fx.spot(r, this.s4); d.rx = this.s4.x; d.ry = this.s4.y; d.rs = d.rok ? Math.min(CAP * fx.h, k * BH / this.s4.z) : 0; } else d.rok = false;
    // «العلامة على الصندوق»: مركز الشاشة قريب من مكانه المترسوم (من غير بوصلة). الواجهة بتقراها من onMark()
    this.marked = !d.end && d.ok && !!d.landed && Math.hypot(d.px - fx.w / 2, d.py - fx.h / 2) <= Math.max(d.size * .8, Math.min(fx.w, fx.h) * .1);
    const safe = on ? 1 - .6 * sm(fx.h * .55, fx.h * .82, this.s3.y) : 1;
    let A = Math.min(1, Math.max(0, (tl - FALL) / .15)) * safe, S = s * (1 + .06 * Math.sin(Math.min(1, d.bump) * Math.PI) * (calm ? .5 : 1)), beamA = drop * safe, lo = 1 - drop, fat = 0, lidY = 0;
    // الغطا: مقفول، وبيتفتح شعرة وانت قريب، وبيعلى مع الفتح، ولو اتقطع بيتقفل بسرعة
    const close = d.landed ? 1 - sm(NEAR, NEAR + 2.2, d.dist) : 0, lidGoal = d.here ? CRACK + d.shown * .36 : close * .025;
    d.lid += (lidGoal - d.lid) * (1 - Math.exp(-dt * (lidGoal < d.lid ? 22 : 7)));
    let lid = d.lid + (!calm && d.shown > .02 && d.shown < .98 && !d.end ? Math.sin(d.t * 34) * .008 : 0), open = d.shown * .55;
    if (d.end === 'mine') { const e = ee, shut = sm(.44, .56, e); lid = (d.lid + (1.95 - d.lid) * back(Math.min(1, e / .2))) * (1 - shut); lidY = .02 * sm(0, .15, e) * (1 - shut); open = 1 - shut; S *= 1 + .08 * ease(Math.min(1, e * 4)) * (1 - shut); A *= 1 - sm(.95, 1, e); fat = Math.sin(Math.min(1, e * 2.4) * Math.PI) * (calm ? .4 : 1.4) * (this.lit ? 1 : .3); beamA *= 1 - sm(.25, .6, e); }
    else if (d.end === 'other') { const e = ee; lid = d.lid * (1 - sm(0, .08, e)); open = 0; A *= 1 - sm(.95, 1, e); lo = ease(Math.min(1, e * 1.4)); }
    else if (d.end === 'fade') { const e = d.et / ET; A *= d.landed ? 1 - sm(.9, 1, e) : 1 - e; beamA *= 1 - e; }
    S = Math.min(S, CAP * fx.h / Math.max(1, raw));   // النبضة وتكبير الاستلام مايعدّوش CAP
    // مفيش رسم على جسم حد في الكاميرا: لو الصندوق أو العمود قطع صندوق شخص ظاهر بيختفي لصفر. الصندوق أعرض من طوله
    // بيختفي خالص (صفر)، في ربع ثانية تقريبًا. المساحة: الصندوق، ولما يقف كمان النور الناعم وحلقة «ثبّت عليه» (لحد 1.1 من طوله)، وقبل الهبوط علامة مكانه
    const half = d.half = raw * S * WQ * 1.05, hy = raw * S * .6, z0 = raw * s, ex = d.landed ? Math.max(half * 1.1, z0 * 1.1 + 4) : half, ey = d.landed ? Math.max(hy, z0 * 1.1 + 4) : hy, bw = Math.max(3, k * T.w * Math.max(.6, s) / z * 1.6), top = d.rok ? Math.max(d.py - raw * S * .7, d.ry - d.rs * .5) : d.py - raw * S * .7; let hb = 0, hl = 0;   // قبل الهبوط العمود نازل لحد مكانه
    if (on && !this.free(d.px - ex, d.px + ex, d.py - ey, d.py + ey)) hb = 1; if (d.rok && !d.end) { const mw = d.rs * 1.1 + 4, my = d.ry + d.rs * .5; if (!this.free(d.rx - mw, d.rx + mw, my - mw * .3, my + mw * .3)) hb = 1; } if (on && !this.free(d.px - bw / 2, d.px + bw / 2, -1e5, top)) hl = 1;
    // الإخفاء فوري لما شخص يدخل، والتنعيم عند الرجوع بس
    const kk = 1 - Math.exp(-dt * 12); if (!d.seen) { d.seen = true; d.hideB = hb; d.hideL = hl; } d.hideB = hb > d.hideB ? hb : d.hideB + (hb - d.hideB) * kk; d.hideL = hl > d.hideL ? hl : d.hideL + (hl - d.hideL) * kk; if (Math.abs(hb - d.hideB) < .03) d.hideB = hb; if (Math.abs(hl - d.hideL) < .03) d.hideL = hl; A *= 1 - d.hideB; beamA *= 1 - d.hideL;
    const dim = this.running && !d.end ? 1 : 0, quake = d.other && !calm && !d.end ? Math.sin(d.t * 37) * .03 : 0, wob = calm ? 0 : Math.sin(d.t * 19) * .07 * d.wob;
    // الهبطة: بيتكبس ويرجع مرة، وهزّة صغيرة. وهو نازل بيلف ويتمرجح وبيهدى. «وميض أقل»: من غير ده كله
    const lt = d.landed ? d.lt : 9, sq = calm ? 0 : Math.exp(-lt * 9) * Math.sin(lt * 24) * .08, jolt = calm ? 0 : Math.exp(-lt * 11) * Math.sin(lt * 43) * .035;
    const spin = calm ? 0 : d.landed ? ur * ur * 1.6 : (1 - ease(u)) * 2.4, sway = calm ? 0 : d.landed ? Math.sin(d.t * 5.2) * .05 * ur : Math.sin(d.t * 5.2) * .07 * (1 - u);   // طالع: بيلف ويتمرجح بالراحة زي ما نزل بالعكس
    this.root.visible = true; this.box.position.copy(p); if (!d.end || !d.homed) { this.home.copy(p); d.homed = true; } this.box.scale.setScalar(S); this.box.rotation.set(TILT, -d.yaw, 0, 'YXZ');   // home: الهدية بتفضل مكان ما كان واقف وهو طالع
    this.body.rotation.set(0, REST + spin, wob + quake + sway + jolt); this.body.scale.set(1 + sq * .5, 1 - sq, 1 + sq * .5); this.body.position.y = BOT * sq;
    // النور: من نور المكان (cine.light)، فالصندوق مابيبانش منوّر لوحده في الضلمة. الحافة بلون الندرة بتفضل تبيّن شكله
    const U = this.body.material.uniforms, Lr = fx.cine?.light, lv = Math.min(1.25, Math.max(.42, num(Lr?.level) ? Lr.level : 1)); U.uKey.value.setRGB(1.05, .98, .9).multiplyScalar(lv); const tn = Lr?.tint; if (tn?.isColor) { const m = (tn.r + tn.g + tn.b) / 3; if (m > .05) { U.uKey.value.r *= tintK(tn.r, m); U.uKey.value.g *= tintK(tn.g, m); U.uKey.value.b *= tintK(tn.b, m); } } U.uAmb.value.copy(U.uKey.value).multiplyScalar(.62).addScalar(.05);   // لون النور نصّه بس ومحدود: لو القراية غلطت الصندوق مايتلوّنش
    const breathe = d.here && !d.open && !d.other && !calm ? .5 + .5 * Math.sin(d.here * Math.PI) : .5;   // نفَس واحد كل ثانيتين: مستنيك تثبّت عليه
    U.uGlow.value = (.3 + .25 * close + (d.here ? .2 + .25 * breathe : 0)) * (d.end === 'mine' ? 1 + .6 * open : 1); U.uFill.value = d.end === 'mine' ? 1 : d.shown; U.uA.value = A; U.uDim.value = dim; U.uQ.value = q ? 1 : 0; U.uLid.value = lid; U.uLidY.value = lidY; U.uOpen.value = open;
    U.uLeak.value = d.end === 'other' ? 0 : Math.min(1, close * .45 + (d.here ? .3 + .25 * breathe : 0) + d.shown * .4); U.uLamp.value = d.landed ? calm ? .7 : .5 + .5 * Math.sin(d.t * Math.PI) : .25;
    d.cut = Math.max(0, d.cut - dt * 2.6); U.uCut.value = d.cut * (calm ? .6 : 1); U.uGray.value = d.end === 'other' ? sm(0, .25, d.et / ET) : 0; this.body.visible = A > .01 && S > .01;
    if (d.other && !mine) U.uHot.value.setRGB(1, 1, 1); else U.uHot.value.fromArray(T.hot);
    const fl = this.flame.material.uniforms; fl.uThrust.value = d.thr * (calm ? .7 : 1); fl.uT.value = calm ? 0 : d.t; fl.uA.value = A; this.flame.visible = this.body.visible && d.thr > .01;
    const b = this.beam.material.uniforms, top3 = this.box.position.y + (TOP - .02) * S, ty = d.landed ? top3 : top3 + (cam.position.y + yb + (TOP - .02) * S - top3) * (1 - sm(.12, .4, u)); this.beam.position.set(p.x, ty, p.z); this.beam.scale.set(T.w * (q ? 1 : .8) * Math.max(.6, s), BEAM, 1); this.beam.rotation.set(0, Math.atan2(cam.position.x - p.x, cam.position.z - p.z), 0);   // الإشارة: قبل الهبوط العمود نازل لحد مكانه، والصندوق بيركبه
    b.uA.value = beamA * (dim ? .5 : 1) * (calm ? .8 : 1); b.uT.value = calm ? 0 : d.t; b.uLo.value = lo; b.uHead.value = d.end ? 0 : (1 - sm(.35, .5, tl)) * (calm ? .4 : 1); b.uFat.value = fat; this.beam.visible = b.uA.value > .01;
    this.present(d, ET, cam, S, kk);
    if (!fx.kit || !d.ok) return;
    // نقط نور طالعة من الغطا وهو بيتفتح (على قد الجودة)
    const gap = [.22, .1, .06][q] * (calm ? 1.6 : 1); if (d.shown > .05 && !d.end && d.hideB < .5) { d.mote += dt; while (d.mote > gap) { d.mote -= gap; if (!this.free(d.px - d.size * .5, d.px + d.size * .5, d.py - d.size * 2.3, d.py - d.size * .3)) continue; const o = pn(fx.P, GLOW, d.px + rnd(-.35, .35) * d.size, d.py - d.size * .55, rnd(.06, .12) * d.size * (1 + d.shown), rnd(.7, 1.2), d.other && !mine ? [1, 1, 1] : T.col); o.vy = -rnd(.6, 1.3) * d.size; o.vx = rnd(-.15, .15) * d.size; o.a = .5 + .5 * d.shown; o.add = .5; o.rise = .2; o.fall = 1.4; fx.P.put(); } } else d.mote = 0;
  }
  // الحاجات اللي ثابتة على الصندوق (فوقه، additive): نور ناعم حواليه، وحلقة «ثبّت عليه»: مسار رفيع بيلف بالراحة، وقوس من فوق بيتملى للجنبين على قد الفتح (اللي فاضي = اللي فاضل). وقبل الهبوط: علامة على مكانه
  draw(B) {
    const d = this.d, fx = this.fx; if (!d || !this.root.visible) return; const T = d.tier, c = d.other && !d.open ? [1, 1, 1] : T.col;
    if (d.rok && !d.end && d.hideB < .5) { const a = sm(.15, .4, d.tl) * (1 - sm(LAND - .2, LAND + .05, d.tl)) * (fx.calm ? .55 : .85), pu = fx.calm ? 1 : 1 + .1 * Math.sin(d.tl * 6), w = d.rs * 1.9 * pu, y = d.ry + d.rs * .5;
      if (a > .01) { B.put(d.rx, y, w + 4, w * .26 + 4, 0, 0, RING, .1, 0, 0, 0, 0, INK[0], INK[1], INK[2], a * .3); B.put(d.rx, y, w, w * .26, 0, .4, RING, .06, 0, 0, 0, 0, c[0], c[1], c[2], a * .75); B.put(d.rx, y, w * .55, w * .55 * .26, 0, .4, RING, .1, 0, 0, 0, 0, c[0], c[1], c[2], a * .4); } }
    if (!d.ok || d.hideB >= .5) return; const A = this.body.material.uniforms.uA.value, x = d.px, y = d.py, z = d.size;
    const g = (.06 + .1 * this.body.material.uniforms.uGlow.value + .3 * d.shown) * A * (this.running && !d.end ? .6 : 1); if (d.landed) B.put(x, y - z * .1, z * 2.2, z * 1.9, 0, .8, GLOW, 0, 0, 0, 0, 0, c[0], c[1], c[2], g * (1 - Math.min(1, (d.ur || 0) * 4)));   // النور الناعم جوه مساحة الإخفا (1.1 من طوله)
    if (!d.here || d.end) return; const k = sm(0, .35, d.here) * A, r = Math.max(z, d.half * 1.08), f = Math.min(1, d.shown), spin = fx.calm ? 0 : d.t * .12 % 1;
    B.put(x, y, r * 2 + 6, r * 2 + 6, 0, 0, RING, .11, 0, 0, 0, 0, INK[0], INK[1], INK[2], k * .42); B.put(x, y, r * 2, r * 2, 0, .2, RING, .035, 6, spin, .3, 0, c[0], c[1], c[2], k * (.6 - .25 * f));
    if (f > .02) B.put(x, y, r * 2, r * 2, 0, .3, RING, .075, f > .97 ? 0 : 1, .25, 1 - f, 0, c[0], c[1], c[2], k);   // فتحة واحدة عرضها اللي فاضل، ونصها تحت (U.y = .25: نص القوس فوق)
  }
  // الهدية طالعة من الصندوق وهو بيتفتح على آخره: بتعلى وتكبر بنطّة، وتقف شوية، وتبهت. دايمًا قصاد الكاميرا
  present(d, ET, cam, S, kk) {
    const g = this.gift, t = d.gift; if (d.end !== 'mine' || !t?.tex || !d.ok) { g.visible = false; d.hideG = 0; return; } const e = d.et / ET, up = ease(sm(.06, .45, e)), pop = Math.max(0, back(Math.min(1, Math.max(0, (e - .06) / .3)))), a = sm(.06, .16, e) * (1 - sm(.82, 1, e));
    g.quaternion.copy(cam.quaternion); const h = .36 * S * pop * (this.fx.calm ? .9 : 1);
    g.scale.set(h * t.k, h, 1); g.position.copy(this.home); g.position.y += (TOP + .05 + .2 * up) * S + h * .5;
    const fx = this.fx; let hg = 0; if (fx.spot(g.position, this.s4)) { const px = fx.k * h / this.s4.z, over = fx.h * .07 - (this.s4.y - px / 2); if (over > 0) { g.position.y -= over * this.s4.z / fx.k; this.s4.y += over; } const hw = px * t.k * .5 + 4, hh = px * .5 + 4; if (!this.free(this.s4.x - hw, this.s4.x + hw, this.s4.y - hh, this.s4.y + hh)) hg = 1; }   // مايطلعش برّه الشاشة من فوق، ومايترسمش على حد
    d.hideG = hg > d.hideG ? hg : d.hideG + (hg - d.hideG) * kk; if (Math.abs(hg - d.hideG) < .03) d.hideG = hg; const ga = a * (1 - d.hideB) * (1 - d.hideG);
    g.visible = ga > .01; g.material.uniforms.uMap.value = t.tex; g.material.uniforms.uA.value = ga;
  }
  // أيقونة الهدية على canvas (مرة لكل هدية وندرة): لوح غامق بأركان مشطوفة (لغة الصندوق) وشريط الندرة فوق، وجواه خيال أبيض بحافة غامقة. بيتقري على أي خلفية، فاتحة أو غامقة. لو اتأخرت أو فشلت: الاستلام من غيرها
  wrap(what, T) {
    const key = (typeof what === 'string' ? what : '') + '|' + T.name; let t = this.gifts.get(key); if (t || !globalThis.document) return t || null;
    const gun = typeof what === 'string' && Object.hasOwn(GUN_SHAPES, what), body = gun ? GUN_SHAPES[what] : Object.hasOwn(GIFT_ICON, what) ? GIFT_ICON[what] : MARKS.star, vb = gun ? '0 0 64 24' : '0 0 24 24';
    t = { tex: null, k: gun ? 64 / 24 : 1 }; this.gifts.set(key, t);
    const H = 160, Wd = Math.round(H * t.k), pad = 36, cv = document.createElement('canvas'); cv.width = Wd; cv.height = H; const x = cv.getContext('2d'), img = new Image(), c255 = T.col.map(v => Math.round(v * 255)).join(','), rgb = `rgb(${c255})`;
    img.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${(Wd - pad * 2) * 2}" height="${(H - pad * 2) * 2}" fill="#fff" color="#fff">${body}</svg>`);
    img.decode().then(() => {
      if (this.gifts.get(key) !== t) return;   // اتمسحت (clear) قبل ما ترسم
      const m = 9, ch = 22, x0 = m, y0 = m, x1 = Wd - m, y1 = H - m, sh = 9, plate = () => { x.beginPath(); x.moveTo(x0 + ch, y0); x.lineTo(x1 - ch, y0); x.lineTo(x1, y0 + ch); x.lineTo(x1, y1 - ch); x.lineTo(x1 - ch, y1); x.lineTo(x0 + ch, y1); x.lineTo(x0, y1 - ch); x.lineTo(x0, y0 + ch); x.closePath(); };
      x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 8; x.shadowOffsetY = 2; plate(); const bg = x.createLinearGradient(0, y0, 0, y1); bg.addColorStop(0, 'rgba(42,47,43,.95)'); bg.addColorStop(1, 'rgba(17,20,18,.95)'); x.fillStyle = bg; x.fill(); x.restore();
      x.save(); plate(); x.clip(); x.fillStyle = rgb; x.fillRect(x0, y0, x1 - x0, sh); const gl = x.createLinearGradient(0, y0 + sh, 0, y0 + sh + 34); gl.addColorStop(0, `rgba(${c255},.3)`); gl.addColorStop(1, `rgba(${c255},0)`); x.fillStyle = gl; x.fillRect(x0, y0 + sh, x1 - x0, 34); x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.14)'; plate(); x.stroke(); x.restore();   // الشريط فوق زي شريط الصندوق، ونوره نازل على اللوح
      const dw = Wd - pad * 2, dh = H - pad * 2 - 4, iy = pad + 4; x.shadowColor = rgb; x.shadowBlur = 10; x.drawImage(img, pad, iy, dw, dh); x.shadowColor = 'rgba(0,0,0,.9)'; x.shadowBlur = 4; x.shadowOffsetY = 1.5; x.drawImage(img, pad, iy, dw, dh); x.shadowColor = 'transparent'; x.drawImage(img, pad, iy, dw, dh);
      const tex = new THREE.CanvasTexture(cv); tex.generateMipmaps = false; tex.minFilter = tex.magFilter = THREE.LinearFilter; try { this.fx.r?.initTexture(tex); } catch { } t.tex = tex;
    }).catch(() => this.gifts.delete(key));
    return t;
  }

  // مفيش شخص ظاهر في المستطيل ده (بكسل CSS). كل حاجة بتترسم حوالين الصندوق بتسأل قبلها
  free(x0, x1, y0, y1) { for (const o of this.fx.visible) { if (o.lost || !(o.fade > .05) || !o.box) continue; const b = o.box; if (x1 > b.x && x0 < b.x + b.w && y1 > b.y && y0 < b.y + b.h) return false; } return true; }

  // ---------- جسيمات ----------
  ringAt(d, a, b, life, al) { const fx = this.fx, r = d.size * b * .5 + 3; if (!fx.kit || d.hideB >= .5 || !this.free(d.px - r, d.px + r, d.py - r, d.py + r)) return; const c = d.tier.col, o = pn(fx.P, RING, d.px, d.py, d.size * a, life, c); o.w1 = o.h1 = d.size * b; o.p = .1; o.a = al * (fx.calm ? .6 : 1); o.add = .4; fx.P.put(); }
  puff(x, y, z, col, n) { const fx = this.fx; if (!fx.kit || !z || !this.free(x - z * 1.7, x + z * 1.7, y - z * 1.3, y + z * 1.7)) return; for (let i = fx.count(n); i--;) { const a = R() * 6.283, o = pn(fx.P, 'dust', x + Math.cos(a) * z * .2, y + z * .3, z * rnd(.7, 1.1), rnd(.5, .8), col === GRAY ? DUST : col); o.vx = Math.cos(a) * z * .8; o.vy = -z * rnd(.2, .6); o.rot = R() * 6; o.a = .45; o.add = 0; o.fall = 1.2; fx.P.grow(1.8); fx.P.put(); } }
  // الهبطة والإقلاع: حلقة غبار مفلطحة عند رجليه وشوية غبار خفيف بيتزق للجنبين (6 حبات شفافة، في كل الإعدادات)
  dust(d) {
    const fx = this.fx, P = fx.P, z = d.size, calm = fx.calm, x = d.px, y = d.py + z * .46; if (!fx.kit || d.hideB >= .5 || !this.free(x - z * 2.6, x + z * 2.6, d.py - z * .8, d.py + z * 1.3)) return;
    let o = pn(P, RING, x, y, z * 1.1, .5, DUST_R); o.h = z * .3; o.w1 = z * (calm ? 2.4 : 2.8); o.h1 = o.w1 * .26; o.p = .07; o.a = .18; o.add = 0; P.put();
    for (let i = fx.count(6); i--;) { const sd = i % 2 ? 1 : -1, v = rnd(.7, 2.3) * z; o = pn(P, 'dust', x + sd * rnd(.15, .55) * z, y - rnd(0, .12) * z, z * rnd(.45, .8), rnd(.6, 1.05), DUST); o.vx = sd * v * (calm ? .6 : 1); o.vy = -rnd(.05, .35) * z; o.drag = 2.4; o.rot = R() * 6; o.vr = rnd(-1, 1); o.a = .28; o.add = 0; o.fall = 1.3; P.grow(1.9); P.put(); }
  }
  // حد تاني خده: دخان رمادي بيطلع منه وهو بيغطس ويبهت
  smoke(d) {
    const fx = this.fx, P = fx.P, z = d.size; if (!fx.kit || d.hideB >= .5 || !this.free(d.px - z * 2.4, d.px + z * 2.4, d.py - z * 2.8, d.py + z * 1.8)) return; this.puff(d.px, d.py, z, GRAY, 2);
    for (let i = fx.count(fx.calm ? 5 : 9); i--;) { const o = pn(P, 'wisp', d.px + rnd(-.55, .55) * z, d.py + rnd(-.2, .45) * z, z * rnd(.7, 1.15), rnd(.9, 1.5), SMOKE); o.vx = rnd(-.35, .35) * z; o.vy = -rnd(.25, .8) * z; o.rot = R() * 6; o.vr = rnd(-.8, .8); o.a = fx.calm ? .4 : .55; o.add = 0; o.fall = 1.1; o.wait = R() * .18; P.grow(2.2); P.put(); }
  }
  // اتضربت وهو بيتفتح: الغطا بيخبط، النور بيطفي، شرر بلونه بيقع، وحلقة مقطّعة
  snap(d) {
    const fx = this.fx, P = fx.P, z = d.size, c = d.tier.col; if (!fx.kit || d.hideB >= .5 || !this.free(d.px - z * 2.4, d.px + z * 2.4, d.py - z * 2.5, d.py + z * 2)) return; this.puff(d.px, d.py, z, GRAY, 3);
    let o = pn(P, RING, d.px, d.py, z * 1.3, .32, CUT); o.w1 = o.h1 = z * 2.1; o.p = .09; o.u0 = 5; o.u1 = R(); o.u2 = .35; o.a = fx.calm ? .5 : .9; o.add = .35; P.put();
    for (let i = fx.count(10); i--;) { const a = -Math.PI / 2 + rnd(-1.3, 1.3), v = rnd(.8, 2.2) * z; o = pn(P, SHARD, d.px + rnd(-.3, .3) * z, d.py - z * .3, rnd(.08, .16) * z, rnd(.4, .7), R() < .3 ? d.tier.hot : c); o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v; o.g = z * 7; o.vr = rnd(-12, 12); o.p = .5; o.u0 = rnd(-.3, .3); o.add = .4; P.put(); }
  }
  // خدته: النور بيتفرط. الوهج والأشعة بإذن lens.light، ومن غيره النقط والشظايا بس
  burst(d) {
    const fx = this.fx, P = fx.P, z = d.size, c = d.tier.col, h = d.tier.hot, calm = fx.calm; if (!fx.kit || d.hideB >= .5 || !this.free(d.px - z * 3.2, d.px + z * 3.2, d.py - z * 3.2, d.py + z * 3.2)) { this.lit = false; return; } const lit = this.lit = fx.lens.light(); let o;
    if (lit) { o = pn(P, GLOW, d.px, d.py, z * 2.6, .4, c); o.a = calm ? .35 : .65; o.add = .7; P.put(); if (fx.q && !calm) { o = pn(P, 'rays', d.px, d.py, z * 2.2, .6, h); o.vr = 1.2; o.a = .55; o.add = .5; P.grow(1.4); P.put(); } }
    o = pn(P, RING, d.px, d.py, z * .6, .55, c); o.w1 = o.h1 = z * 3.2; o.p = .08; o.a = lit ? .9 : .5; o.add = .4; P.put(); fx.few = lit ? 1 : .6;
    for (let i = fx.count(18); i--;) { const a = R() * 6.283, v = rnd(1, 3.4) * z; o = pn(P, SHARD, d.px + Math.cos(a) * z * .25, d.py + Math.sin(a) * z * .25, rnd(.08, .17) * z, rnd(.45, .85), R() < .35 ? h : c); o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v - z; o.g = z * 4; o.drag = 1.6; o.vr = rnd(-12, 12); o.p = .5; o.u0 = rnd(-.3, .3); o.add = .4; P.put(); }
    for (let i = fx.count(16); i--;) { o = pn(P, GLOW, d.px + rnd(-.5, .5) * z, d.py + rnd(-.4, .4) * z, rnd(.08, .16) * z, rnd(.9, 1.6), R() < .3 ? h : c); o.vy = -rnd(.5, 1.6) * z; o.vx = rnd(-.4, .4) * z; o.wait = R() * .2; o.add = .5; o.fall = 1.3; P.put(); } fx.few = 1;
  }
}
