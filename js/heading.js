// البوصلة: الكاميرا الخلفية باصّة فين. 0 شمال، 90 شرق، مع عقارب الساعة. للرسم والصوت بس، ومالهاش دعوة بالإصابة ولا بمين اللاعب.
// اللفّة نفسها من motion.js (ناعمة ومن غير تأخير)، والبوصلة بتقيس الفرق الثابت بينها وبين الشمال (off) وبتصلّحه بالراحة. أي شك: ok:false، فالفاضي أحسن من الغلط.
//
// Android: deviceorientationabsolute، لفّة كاملة بالنسبة للشمال المغناطيسي (Sensor.TYPE_ROTATION_VECTOR)، والحساب من المصفوفة كلها زي مثال W3C:
//   https://www.w3.org/TR/orientation-event/#worked-example
// iPhone: webkitCompassHeading هي CLHeading.magneticHeading زي ما هي، وWebKit مابيغيّرش headingOrientation، فالمرجع المكتوب هو **راس الموبايل** مش الكاميرا. ‎-1 في الدقة = مفيش قراية (وساعتها القيمة 0):
//   https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/ios/WebCoreMotionManager.mm
//   https://developer.apple.com/documentation/corelocation/cllocationmanager/headingorientation
//   مش مؤكد: Apple مش كاتبة القيمة بتتصرف إزاي والموبايل واقف. فمابنفترضش: القراية والموبايل نايم (المكتوبة) بتثبّت الشمال، والجايرو بيشيله لحد ما يقف،
//   وساعتها بنشوف أنهي محور بيوافقه، الراس ولا الكاميرا. من غير الإثبات ده مفيش اتجاه. وواقف بالطول الراس لفوق ومالوش اتجاه، فالجايرو لوحده لحد HOLD.
import { Euler, Quaternion, Vector3 } from 'three';
const RAD = Math.PI / 180, TILT = new Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), Z = new Vector3(0, 0, 1);
const ACC = 25;                       // درجات: أوحش دقة معلنة مقبولة
const GATE = 15, NOISY = 12;          // البوصلة والجايرو مختلفين بأكتر من كده (متوسط سريع)، أو القرايات نفسها مبعترة: فيه حديد
const NEED = 3, AGAIN = [5, 45];      // ثواني قرايات متفقة قبل أول ok (أطول من شذوذ ثانيتين في البداية)، وقبل ما شمال جديد يشيل القديم (حسب القديم ثبت قد إيه)
const DOUBT = 3, FORGET = 40;         // كل خلاف جديد بيزوّد 3 ثواني على NEED، وبيتنسي في 40 ثانية. مغناطيس الجراب بيغيّر القراية مع كل لفّة، فبيفضل ساكت
const TAU = 8, SLEW = 1.5;            // التصليح: متوسط 8 ثواني، وأقصاه درجة ونص في الثانية، فالشذوذ القصير مابيلحقش يزحزحه
const RATE = 40, SETTLE = 500;        // فوق 40 درجة في الثانية (ونص ثانية بعدها) القراية متأخرة عن اللفّة فمابتتحسبش
const STALE = 1500, GAP = 1000, HOLD = 30000; // مللي: قراية قديمة. الحساس وقف ورجع (الصفحة كانت ورا) فالنسبي ممكن بدأ من صفر جديد. وأقصى مدة على الجايرو لوحده
const FLAT = Math.cos(40 * RAD), STEEP = Math.sin(70 * RAD);  // الشاشة لفوق في حدود 40 درجة = «نايم». والكاميرا باصّة للسما أو الأرض مالهاش اتجاه
const eul = new Euler(), qa = new Quaternion(), qb = new Quaternion(), q0 = new Quaternion(), f = new Vector3();
const num = Number.isFinite, sky = (e, n) => Math.atan2(e, n) / RAD, cap = (v, m) => Math.max(-m, Math.min(m, v));
export const wrap = a => (a % 360 + 360) % 360;
export const turn = (a, b) => ((a - b) % 360 + 540) % 360 - 180;   // من b لـa بأقصر ناحية: ‎-180..180، الموجب يمين
// الضارب كان باصص ناحيتي، فهو في عكس اتجاه كاميرته (hd) من عندي
export const behind = hd => hd == null ? null : wrap(hd + 180);
// زاوية الضارب على شاشتي بالراديان زي js/fx: ‎-π/2 قدامي، 0 يميني، π/2 ورايا. mine اتجاهي. null لو أي واحد فينا من غير بوصلة
export const arrow = (hd, mine) => hd == null || mine == null ? null : turn(hd + 90, mine) * RAD;

export class Compass {
  // mo: نفس Motion بتاع اللعبة. why: سبب ok:false، للتجربة على الموبايل
  constructor(mo) { this.mo = mo; this.why = 'off'; this.vote = [0, 0]; this.odd = 0; this.was = new Quaternion(); this.read = this.read.bind(this); this.reset(); }
  reset() { this.off = null; this.t = this.sum = this.mess = 0; this.agree(); this.b = null; this.fast = this.used = -1e9; }
  // dev: متوسط الفرق بين البوصلة والجايرو في آخر نص ثانية. بالجيب وجيب التمام، عشان 180 و‎-180 مايلغوش بعض
  agree() { this.s = this.dev = 0; this.c = 1; }
  // sum: ثواني الاتفاق ناقص ثواني الخلاف. من غير الخصم، مغناطيس بيوافق ثانيتين كل لفّة كان بيجمّعهم ويتصدّق
  get set() { return this.sum >= NEED + DOUBT * this.odd; }
  // بعد ما إذن الحركة بتاع motion.js يتقبل. مفيش إذن تاني
  start() { if (this.on) return; this.on = true; for (const n of ['deviceorientation', 'deviceorientationabsolute']) addEventListener(n, this.read); }
  read(e) {
    const { alpha, beta, gamma } = e, now = performance.now(); if (![alpha, beta, gamma].every(num) || !this.mo.on) return;
    const apple = num(e.webkitCompassHeading), abs = e.type === 'deviceorientationabsolute';
    qa.setFromEuler(eul.set(beta * RAD, alpha * RAD, -gamma * RAD, 'YXZ')).multiply(TILT);
    // نطّة مستحيلة بالإيد (20 درجة بأسرع من 1500 في الثانية) = صفر جديد برضه
    if (!abs) { const j = this.was.angleTo(qa) / RAD, dt = now - this.rel; if (dt > GAP || j > 20 && j > 1.5 * dt) this.reset(); this.was.copy(qa); this.rel = now; this.own = e.absolute === true; }   // own: المتصفح مالقاش حساس نسبي وبيبعت البوصلة مكانه، فمفيش جايرو نقارن بيه
    if (!abs && !apple) return; this.at = now; if (this.mo.at(now - 100, qb).angleTo(this.mo.raw) / RAD * 10 > RATE) this.fast = now;
    if (abs) {
      qb.copy(this.mo.raw).multiply(q0.setFromAxisAngle(Z, (screen.orientation?.angle ?? window.orientation ?? 0) * RAD)); qa.multiply(qb.invert());
      if (1 - 2 * (qa.x * qa.x + qa.z * qa.z) > .985) this.feed(-2 * Math.atan2(qa.y, qa.w) / RAD, now); return;   // الفرق بين اللفّتين لازم يبقى حوالين الرأسي بس. غير كده الشاشة لسه بتتقلب
    }
    const h = e.webkitCompassHeading; this.acc = num(e.webkitCompassAccuracy) ? e.webkitCompassAccuracy : -1; if (h < 0 || this.acc < 0 || this.acc > ACC) return;
    const [cx, sx, cy, sy, cz, sz] = [beta, gamma, alpha].flatMap(a => [Math.cos(a * RAD), Math.sin(a * RAD)]), up = cx * cy, top = h - sky(-cx * sz, cx * cz);
    if (up > FLAT) return this.feed(top, now); if (up < -FLAT || Math.abs(sx) > .5) return;    // نايم: الراس، المكتوب. وشه للأرض أو واقف بالطول: الجايرو لوحده
    const c = [top, h - sky(-(cy * sz * sx + cz * sy), -(sz * sy - cz * cy * sx))], { set } = this, d = set ? c.map(m => Math.abs(turn(m, this.off))) : [0, 0], i = d[0] <= d[1] ? 0 : 1, dt = Math.min(.1, (now - this.used) / 1000);
    if (set && d[i] < GATE && now - this.fast > SETTLE) { this.vote[i] = Math.min(6, this.vote[i] + dt); this.vote[1 - i] = Math.max(0, this.vote[1 - i] - dt); }
    const axis = Math.max(...this.vote) < 1.5 ? -1 : +(this.vote[1] > this.vote[0]); if (axis >= 0) this.feed(c[axis], now); else if (set) this.feed(c[i], now, false);
  }
  // m: قياس واحد للفرق. sure: المحور ثابت، فالقياس من حقه يغيّر الشمال
  feed(m, now, sure = true) {
    if (now - this.fast < SETTLE) return; const dt = Math.min(.1, (now - this.used) / 1000); this.used = now; if (this.off == null) { this.off = wrap(m); return; }
    const x = turn(m, this.off), k = 1 - Math.exp(-dt / .4);
    this.s += (Math.sin(x * RAD) - this.s) * k; this.c += (Math.cos(x * RAD) - this.c) * k; this.dev = sky(this.s, this.c); this.mess += (Math.min(30, Math.abs(turn(x, this.dev))) - this.mess) * (1 - Math.exp(-dt / 2)); this.odd *= Math.exp(-dt / FORGET);
    if (Math.abs(this.dev) < GATE) { this.b = null; this.t = Math.min(AGAIN[1], this.t + dt); this.sum = Math.min(AGAIN[1], this.sum + dt); const go = x * dt / Math.min(TAU, this.t); this.off = wrap(this.off + (this.t < NEED ? go : cap(go, SLEW * dt))); return; }
    this.sum = Math.max(0, this.sum - dt); if (!sure) return; if (!this.b) this.odd = Math.min(5, this.odd + 1); if (this.t < NEED) { this.off = wrap(m); this.t = this.sum = 0; this.agree(); return; }
    const b = this.b; if (!b || Math.abs(turn(m, b.off)) > GATE) { this.b = { off: wrap(m), t: 0 }; return; }
    b.t += dt; b.off = wrap(b.off + turn(m, b.off) * dt / b.t); if (b.t >= Math.max(AGAIN[0], this.t)) { this.off = b.off; this.t = this.sum = NEED; this.agree(); this.b = null; }
  }
  // acc: المعلنة على iPhone، وعلى Android (مابيعلنش دقة) بعترة القرايات بس
  heading() {
    const { mo } = this, now = performance.now(); this.why = !mo.on || !this.on ? 'off' : this.own ? 'nogyro' : this.at == null ? 'none' : now - this.at > STALE || now - this.rel > STALE ? 'old' : this.acc < 0 || this.acc > ACC ? 'acc'
      : !this.set ? this.acc != null && Math.max(...this.vote) < 1.5 ? 'flat' : 'wait' : Math.abs(this.dev) >= GATE || this.mess > NOISY ? 'metal' : now - this.used > HOLD ? 'old' : Math.abs(f.set(0, 0, -1).applyQuaternion(mo.quat).y) > STEEP ? 'steep' : '';
    return this.why ? { ok: false, deg: null, acc: null } : { ok: true, deg: wrap(sky(f.x, -f.z) + this.off), acc: Math.round(Math.max(this.acc ?? 0, this.mess, 1)) };
  }
}
