// إحساس الأسلحة: جدول واحد، وكل رقم فيه شكل بس. الضرر والدقة والتوازن في js/weapons.js.
// عدّل الرقم وشوف الشريط من غير متصفح:  node tools/assets/soft.mjs feel kaser   والأرقام كلها:  node tests/feel.mjs table
//
//  mass    وزن السلاح في الإيد. 1 = ACR. أكبر = بيتأخر أكتر ورا لفّة الموبايل وبيلحقها أبطأ
//  back    رجوع لورا في الطلقة الواحدة، سم
//  up      رفعة الماسورة في الطلقة الواحدة، درجة
//  roll    ميلة السلاح على جنبه، درجة (بتعكس كل طلقة)
//  side    نمط الجنب: درجات بالترتيب، طلقة ورا طلقة. + يمين، وبيبدأ من الأول بعد وقفة
//  spring  سرعة الرجوع، دورة في الثانية. أقل = أبطأ وبيتراكم أكتر في الرش
//  damp    1 = بيرجع من غير ما يعدّي مكانه، أقل = بيتهز مرة وهو راجع. كلهم .92: بيعدّي أقل من 1% (البطاقة F12: نابض مخمّد بيرجع في 150–400 مللي من غير ما يعدّي)
//  clip    قد إيه من حركة الضرب اللي جاية مع الموديل نفسه يفضل (السحب والأجزاء مابيتأثروش)
//  ads     قد إيه من ده كله مع التصويب، وscope نفس الكلام لحلقة المنظار
//  heat    حرارة الماسورة في الطلقة (1 = حمرا خالص)
//  cam     هزّة الصورة لـcine.kick: بكسل من شاشة ارتفاعها 390، ودرجة، وزووم، ومللي ثانية
//  buzz    هزّة الموبايل، مللي ثانية
export const RECOIL = {
  kaser:   { mass: 1,    back: 3,   up: 2.6, roll: .9,  spring: 2.1,  damp: .92,  clip: 1,   ads: .42, scope: 0, heat: .026, side: [.1, .3, .5, .6, .7, .5, .2, -.2, -.5, -.6, -.4, -.1], cam: { x: 0,  y: 1.6, roll: .06, zoom: .004, ms: 90 },  buzz: 18 },
  dabbour: { mass: .75,  back: 1.8, up: 1.6, roll: .8,  spring: 3.2,  damp: .92,  clip: 1,   ads: .45, scope: 0, heat: .022, side: [.6, -.5, .4, -.65],                                  cam: { x: .6, y: .8,  roll: .04, zoom: .002, ms: 60 },  buzz: 10 },
  hoga:    { mass: 1.15, back: 6,   up: 5.5, roll: 2.2, spring: 1.35, damp: .92, clip: .35, ads: .32, scope: 0, heat: .12,  side: [1.2, -.9],                                          cam: { x: 0,  y: 4.5, roll: .22, zoom: .02,  ms: 190 }, buzz: [70] },
  saqr:    { mass: 1.5,  back: 8,   up: 5.5, roll: 1,   spring: 1.35,  damp: .92,  clip: 1,   ads: .4,  scope: 1, heat: .14,  side: [.9],                                                cam: { x: .8, y: 5,   roll: .12, zoom: .028, ms: 260 }, buzz: [90, 30, 30] },
  gabbar:  { mass: 1.7,  back: 5,   up: 1.5, roll: 2.2, spring: 1.5,  damp: .92,  clip: 1,   ads: .45, scope: 0, heat: .014, side: [-.6, .8, .2, -.9, .7, -.4],                         cam: { x: 1,  y: 1.4, roll: .1,  zoom: .006, ms: 80 },  buzz: 28 },
  ladgha:  { mass: .55,  back: 1.2, up: 4.5, roll: .7,  spring: 2.7,  damp: .92, clip: .25, ads: .35, scope: 0, heat: .03,  side: [.4, -.2, .5, -.3],                                  cam: { x: 0,  y: 1.4, roll: .05, zoom: .003, ms: 80 },  buzz: 12 },
  // النادرين من اللوت: M4 أنضف من ACR (رفعة أقل ونمط جنب صغير)، وAK-74M أقوى (رفعة وميلة أكبر ونمط بيروح ويرجع)
  sahm:    { mass: .95,  back: 2.4, up: 1.9, roll: .6,  spring: 2.4,  damp: .92, clip: 1,   ads: .36, scope: 0, heat: .022, side: [.1, .2, .3, .3, .2, 0, -.2, -.3, -.2, -.1],     cam: { x: 0,  y: 1.2, roll: .04, zoom: .003, ms: 80 },  buzz: 14 },
  zelzal:  { mass: 1.15, back: 3.8, up: 3.6, roll: 1.4, spring: 1.8,  damp: .92, clip: 1,   ads: .46, scope: 0, heat: .03,  side: [.3, .6, .9, .6, -.2, -.7, -1, -.6, .1, .5],     cam: { x: .5, y: 2.4, roll: .1,  zoom: .007, ms: 110 }, buzz: 24 },
};

const ATTACK = 75, PUNCH = 2.3, GAP = .4, COOL = .2, LATE = .5;   // سرعة الخبطة، الرجوع لورا أسرع من الرفعة بكام مرة، وقفة بترجّع النمط لأوله، تبريد في الثانية، وبعد كام ثانية بيبدأ
// نابض محسوب بالظبط: نفس الشكل على 30 و60 و120 فريم. s = { x, v }، to = مكان الراحة، f دورة في الثانية، z التخميد
export function spring(s, to, f, z, dt) {
  const w = f * 6.2832, c = Math.min(.999, z), d = w * Math.sqrt(1 - c * c), e = Math.exp(-c * w * dt), C = Math.cos(d * dt), S = Math.sin(d * dt) / d, x = s.x - to;
  s.x = to + e * (x * C + (s.v + c * w * x) * S); s.v = e * (s.v * C - (w * w * x + c * w * s.v) * S);
}
const cell = () => ({ x: 0, v: 0, y: 0 });
// الطلقة بتزقّ x مرة واحدة، وy (اللي بيترسم) بيلحقه في فريمين، وبعدها النابض بيرجّعه
const follow = (s, f, z, dt) => { const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n, k = 1 - Math.exp(-ATTACK * h); for (let i = 0; i < n; i++) { s.y += (s.x - s.y) * k; spring(s, 0, f, z, h); } };
// أعلى نقطة لطلقة واحدة قبل الظبط، عشان أرقام الجدول تبقى هي اللي بتتشاف فعلًا
const peaks = new Map(), top = (f, z) => { const k = f + '/' + z; if (!peaks.has(k)) { const s = { x: 1, v: 0, y: 0 }; let m = 0; for (let i = 0; i < 60; i++) { follow(s, f, z, 1 / 240); m = Math.max(m, s.y); } peaks.set(k, 1 / m); } return peaks.get(k); };
const RAD = Math.PI / 180;

export class Recoil {
  // الناتج: back متر، وup وyaw وroll راديان، وk قوة الطلقة من 0 (للكتف والمنظار)
  constructor() { this.b = cell(); this.u = cell(); this.s = cell(); this.r = cell(); this.n = 0; this.rest = 9; this.id = 'kaser'; this.hot = {}; this.back = this.up = this.yaw = this.roll = this.k = 0; }
  get heat() { return this.hot[this.id] || 0; }
  use(id) { if (id === this.id) return; this.id = id; this.n = 0; for (const c of [this.b, this.u, this.s, this.r]) c.x = c.v = c.y = 0; }
  fire(id = this.id) {
    this.use(id); const R = RECOIL[id] || RECOIL.kaser; if (this.rest > GAP) this.n = 0; const i = this.n++, odd = i % 2 ? -1 : 1, amp = 1 + .12 * Math.sin(i * 2.4), g = top(R.spring, R.damp); this.rest = 0;
    this.b.x += top(R.spring * PUNCH, R.damp) * amp; this.u.x += g * amp; this.s.x += g * R.side[i % R.side.length]; this.r.x += g * odd * R.roll; this.hot[id] = Math.min(1, (this.hot[id] || 0) + R.heat);
  }
  step(dt) {
    const R = RECOIL[this.id] || RECOIL.kaser; if (dt > 0) { dt = Math.min(dt, 1); /* dt ضخم (1e9/Infinity) كان بيعلّق حلقة follow؛ main.js بيقصّه 50ms فالمسار العادي ماتغيّرش */ this.rest += dt; follow(this.b, R.spring * PUNCH, R.damp, dt); for (const c of [this.u, this.s, this.r]) follow(c, R.spring, R.damp, dt); for (const k in this.hot) if (k !== this.id || this.rest > LATE) this.hot[k] = Math.max(0, this.hot[k] - COOL * dt); }
    this.k = this.b.y; this.back = this.b.y * R.back * .01; this.up = this.u.y * R.up * RAD; this.yaw = -this.s.y * RAD; this.roll = -this.r.y * RAD; return this;
  }
}
