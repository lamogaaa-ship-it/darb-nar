// إضاءة المكان من الكاميرا: نسخة 32×24 من الكادر كل ربع ثانية، بتتقري من كارت الشاشة من غير ما الفريم يستنى.
// منها: المتوسط (رقم إضاءة ورقمين لون)، التعريض والأبيض، وخريطة المكان 64×32 اللي بتتبني مع لفّة الموبايل (انعكاسات وأقوى نور).
// متوسطات ألوان بس: مفيش هنا أي كشف أو تحليل للناس، ومفيش حاجة بتتحفظ أو بتتبعت.
import * as THREE from 'three';
import { focalOf } from '../lens.js';
import { SMALL_F } from './shaders.js';
import { quad } from './quad.js';

const W = 32, H = 24, PW = 64, PH = 32, LAG = 70, EVERY = 250;   // LAG: تأخير صورة الكاميرا عن الحساس، زي js/motion.js
const LIN = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2)), clamp = (v, a, b) => v < a ? a : v > b ? b : v, step = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const KEY = new THREE.Vector3(-1.5, 2.5, 1.5).normalize(), KEYC = new THREE.Color('#fff1dc'), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _c = new THREE.Color();
// التعريض: مابيتحركش غير لو الإضاءة اتغيّرت فعلًا وفضلت كده. FIRST ثواني انتظار أول مرة، وBACK لو هيرجع عكس آخر حركة،
// فباب بيتفتح ويتقفل أو لمبة بترعش مايعملوش سطوع رايح جاي. DEAD وقفات مالهاش رد، وRATE سرعة الحركة (وقفة في الثانية لكل وقفة فرق)
const FIRST = 1.2, BACK = 4, DEAD = .35, RATE = .45, SWING = .07;
// REST: بعد أي تغيّر باين في نور المكان أو التعريض، المللي اللي المؤثرات بتستنى فيها عن أي نور كبير (restless). JOLT: أقل فرق في متوسط الصورة يتحسب تغيّر باين (حد WCAG هو .1)
// SAME: بنقارن كادرين باصين على نفس الحتة (12 درجة)، عشان اللاعب اللي بيلفّ الموبايل مايتحسبش باب بيتفتح ولا لمبة بترعش
// FLICK: نطّتين أو أكتر في المدة دي = المكان نفسه بيومض (تلفزيون)، فمفيش أي نور كبير فوقه (القتلة بتاخد ختم ثابت بداله، js/fx/index.js)
const REST = 1000, FLICK = 5000, JOLT = .08, SAME = Math.cos(6 * Math.PI / 180), same = (a, b) => Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]) > SAME;
const gainOf = y => y < .16 ? Math.min(2.4, Math.pow(.16 / y, .46)) : y > .34 ? Math.max(.8, Math.pow(.34 / y, .5)) : 1, lit = (y, g) => y * g / (1 + y * (g - 1));
const MEAN = 1;                       // متوسط إضاءة الخريطة بعد التوحيد، قريب من الأوضة القديمة (RoomEnvironment)

// أوضة افتراضية للاتجاهات اللي لسه ماتشافتش: سقف فاتح، أرض غامقة، وشباكين ناعمين عشان المعدن يفضل له لمعة
const dirs = new Float32Array(PW * PH * 3), base = new Float32Array(PW * PH), area = new Float32Array(PH); let total = 0;
for (let j = 0, i = 0; j < PH; j++) {
  const v = ((j + .5) / PH - .5) * Math.PI, c = Math.cos(v); area[j] = c;
  for (let k = 0; k < PW; k++, i++) { const u = ((k + .5) / PW - .5) * 2 * Math.PI, x = Math.cos(u) * c, y = Math.sin(v), z = Math.sin(u) * c; dirs.set([x, y, z], i * 3); const box = (a, b, d, s) => step(s, 1, x * a + y * b + z * d); base[i] = .5 + .55 * step(-.3, .9, y) + 5 * box(-.62, .58, .53, .9) + 3.2 * box(.8, .35, -.49, .93) + 2 * box(.1, .9, .4, .94); total += c; }
}
{ let s = 0; for (let i = 0; i < base.length; i++) s += base[i] * area[i / PW | 0]; for (let i = 0; i < base.length; i++) base[i] *= total / s; }

export class RoomMap {
  constructor(renderer, video, tex) {
    this.r = renderer; this.v = video; this.level = 1; this.tint = new THREE.Color(1, 1, 1); this.wb = new THREE.Vector3(1, 1, 1); this.lost = false; this.epoch = 0; this.stats = { reads: 0, dropped: 0, builds: 0, seen: 0, cook: 0, env: 0 };
    this.rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, minFilter: THREE.LinearFilter, generateMipmaps: false }); this.small = quad(SMALL_F, { uRes: { value: new THREE.Vector2(W, H) }, uVid: { value: tex } });
    this.sum = new Float32Array(PW * PH * 4); this.pano = new Float32Array(PW * PH * 4); this.a = new Float32Array(PW * PH * 4); this.b = new Float32Array(PW * PH * 4); this.peak = { dir: KEY.clone(), color: KEYC.clone(), k: 0 }; this.dir = KEY.clone(); this.color = KEYC.clone();
    const t = this.map = new THREE.DataTexture(new Uint16Array(PW * PH * 4), PW, PH, THREE.RGBAFormat, THREE.HalfFloatType, THREE.EquirectangularReflectionMapping, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping, THREE.LinearFilter, THREE.LinearFilter); t.generateMipmaps = false;
    this.pm = new THREE.PMREMGenerator(renderer); this.env = null; this.clear();
    // الـcontext ضاع (مكالمة، أو الموبايل محتاج ذاكرة): مفيش قراية ولا رسم لحد ما يرجع، واللي كان ماشي نتيجته تترمي. three بترجّع نفسها الأول لأنها اتسجّلت قبلنا
    const el = renderer.domElement; el.addEventListener('webglcontextlost', () => { this.lost = true; this.drop(); }); el.addEventListener('webglcontextrestored', () => { this.lost = false; this.clear(); });
    video?.addEventListener?.('emptied', () => { this.awake = false; this.fedAt = 0; });
  }
  // أي قراية لسه جارية: نتيجتها بتنزل في مصفوفة محدش بيبص فيها، ورقم الـepoch بيوقفها
  drop() { this.epoch++; this.busy = false; this.px = new Uint8Array(W * H * 4); }
  // مسح كل اللي اتعرف عن المكان: الخريطة والانعكاسات والمصفوفات والأرقام ونسخة كارت الشاشة. نهاية الماتش، والرجوع للرئيسية، وبعد استعادة الـcontext
  clear() {
    this.drop(); for (const m of [this.sum, this.pano, this.a, this.b]) m.fill(0); this.mean = [.2, .2, .2]; this.goal = [1, 1, 1, 1]; this.to = [1, 1, 1]; this.level = 1; this.tint.setRGB(1, 1, 1); this.wb.set(1, 1, 1);
    this.ev = Math.log2(.2); this.y = .2; this.gain = this.cap = 1; this.dark = 0; this.met = this.going = false; this.side = this.last = 0; this.wait = 0; this.past = []; this.calmAt = this.shook = 0; this.stir = -1e9; this.hits = []; this.seen = 1;
    this.peak.dir.copy(KEY); this.peak.color.copy(KEYC); this.peak.k = this.k = 0; this.dir.copy(KEY); this.color.copy(KEYC); this.at = this.made = this.mapped = 0; this.dirty = this.cooked = false; this.stats.seen = 0; this.awake = false; this.fedAt = 0; this.x?.clearRect(0, 0, 16, 9);
    if (this.lost) return; const { r } = this, was = r.getRenderTarget(); r.setRenderTarget(this.rt); r.clear(); r.setRenderTarget(was); this.cook(); this.bake();
  }

  // القراية كل EVERY، وفي الضلمة أسرع (الرفعة بتكبّر أي رعشة)، ولو النور لسه متهز دلوقتي كل 45 مللي لحد ما يبان هو بيرعش ولا اتغيّر وخلاص
  // gpu: الجودة 1 و2، القراية من كارت الشاشة. من غيرها (الجودة الخفيفة): رسمة 16×9 على canvas زي زمان. live: خريطة المكان شغّالة (الجودة 2)
  step(now, dt, gpu, live, pose) {
    const v = this.v; if (!this.lost && now - this.at > (gpu ? this.gain > 1.2 && now < this.shook ? 45 : !this.awake || this.gain > 1.2 ? 90 : EVERY : 660) && !this.busy && v?.readyState > 1 && v.videoWidth && !v.paused) { this.at = now; if (gpu) this.read(now, live, pose); else this.paint(now, pose); }
    // level: نور المكان × رفعة التعريض، فالسلاح بيتنوّر قد الكاميرا اللي باينة وراه (التعريض نفسه على الكاميرا بس)
    const ease = t => 1 - Math.exp(-dt / t), m = ease(1 / 3), [L, r, g, b] = this.goal, l = L * this.gain, t = this.tint, T = this.to; this.level += (l - this.level) * m; t.r += (r - t.r) * m; t.g += (g - t.g) * m; t.b += (b - t.b) * m; this.expose(now, dt);
    const w = ease(4); this.wb.x += (T[0] - this.wb.x) * w; this.wb.y += (T[1] - this.wb.y) * w; this.wb.z += (T[2] - this.wb.z) * w; const s = ease(.5), p = this.peak; this.dir.lerp(p.dir, s).normalize(); this.color.lerp(p.color, s); this.k += (p.k - this.k) * s;
    if (this.lost) return; if (this.cooked) { this.cooked = false; this.bake(); } else if (live && this.dirty && now - this.made > 420) { this.made = now; this.cook(); this.cooked = true; } // نصين في فريمين، عشان مفيش فريم يشيل الاتنين
  }
  // نور المكان أو التعريض بيتحرك دلوقتي أو في آخر ثانية: ده نفسه ممكن يتحسب وميضة، فمفيش نور كبير فوقه. بيسأل عنها fx.lens.light وcine.pulse
  restless(now) { return this.going || now - this.stir < REST || this.hits.length > 1 && now - this.hits[this.hits.length - 2] < FLICK; }
  expose(now, dt) {
    if (!this.met) return; const d = Math.log2(this.y) - this.ev, far = Math.abs(d), side = Math.sign(d);
    if (far < (this.going ? .08 : DEAD)) { if (this.going) this.last = this.side; this.going = false; this.wait = 0; } else if (side !== this.side) { if (this.going) this.last = this.side; this.side = side; this.going = false; this.wait = 0; } else if ((this.wait += dt) > (this.last && this.last !== side ? BACK : FIRST)) this.going = true;
    if (this.going) this.ev += side * Math.min(far, RATE * (1 + far) * dt); if (this.calmAt && now > this.calmAt) { this.calmAt = 0; this.cap = 9; }
    const y = Math.pow(2, this.ev), g = Math.min(this.cap, gainOf(y)), k = 1 - Math.exp(-dt / .7); this.gain += (g - this.gain) * (this.calmAt && g < this.gain ? 1 - Math.exp(-dt / .1) : k); this.dark += (1 - step(.012, .085, y) - this.dark) * k;
    if (this.going || Math.abs(this.gain / this.seen - 1) > .03) { this.seen = this.gain; this.stir = now; }
  }
  // three بتسيب الـbuffer مربوط لحد ما الكارت يرد، وأي readPixels من حد تاني ساعتها بيفشل، فبنفكّه على طول
  async read(now, live, pose) {
    const { r, v, px, epoch } = this, was = r.getRenderTarget(), vw = v.videoWidth, vh = v.videoHeight, gl = r.getContext(); this.busy = true; const q = _q.copy(pose(now - LAG)).toArray();
    try { r.setRenderTarget(this.rt); this.small.draw(r); r.setRenderTarget(was); const got = r.readRenderTargetPixelsAsync(this.rt, 0, 0, W, H, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); await got; if (epoch !== this.epoch || this.lost || gl.isContextLost()) { this.stats.dropped++; return; } this.stats.reads++; if (!this.awake && !this.wake(px, now)) return; this.meter(px, W * H, now, q); if (live && now - this.mapped >= EVERY - 20) { this.mapped = now; this.add(q, vw, vh); } }
    catch (e) { if (epoch === this.epoch && !gl.isContextLost() && !this.warned) { this.warned = true; console.warn('cine room', e); } } finally { if (epoch === this.epoch) { this.busy = false; if (r.getRenderTarget() === this.rt) r.setRenderTarget(was); } }
  }
  // أول كادر فعلي: iOS بيبعت كام كادر أسود لكارت الشاشة في الأول، والـ<video> نفسه باين عادي. لو فضلت سودا بنسأل الـ<video>: هو كمان أسود = أوضة ضلمة بجد
  wake(d, now) {
    this.fedAt ||= now; let top = 0; for (let i = 0; i < d.length; i += 4) top = Math.max(top, d[i], d[i + 1], d[i + 2]); if (top > 12) return this.awake = true; if (now - this.fedAt < 1500) return false;
    this.fedAt = now; const c = this.peek(); if (!c) return false; let low = 0; for (let i = 0; i < c.length; i += 4) low = Math.max(low, c[i], c[i + 1], c[i + 2]); return this.awake = low <= 20;
  }
  peek() { if (!this.x) { const c = document.createElement('canvas'); c.width = 16; c.height = 9; this.x = c.getContext('2d', { willReadFrequently: true }); } try { this.x.drawImage(this.v, 0, 0, 16, 9); return this.x.getImageData(0, 0, 16, 9).data; } catch { return null; } }
  paint(now, pose) { const d = this.peek(); if (d) this.meter(d, 144, now, _q.copy(pose(now - LAG)).toArray()); }
  meter(d, n, now, q) {
    const s = [0, 0, 0]; for (let i = 0; i < n * 4; i += 4) { s[0] += LIN[d[i]]; s[1] += LIN[d[i + 1]]; s[2] += LIN[d[i + 2]]; }
    const [r, g, b] = this.mean = s.map(x => x / n + .002), y = this.y = .3 * r + .6 * g + .1 * b;
    // نفس أرقام js/viewmodel/light.js: أوضة عادية حوالي .2، والجذر عشان السلاح مايختفيش في الضلمة
    this.goal = [clamp(Math.sqrt(y / .2), .38, 1.35), ...[r, g, b].map(c => clamp(1 + (c / y - 1) * .35, .75, 1.25))];
    // الضلمة بتترفع لحد +1.25 وقفة، والنور القوي بينزل حاجة بسيطة (gainOf). الأبيض بيتصلّح ربع الطريق بس، عشان لون الحيطة مايتمسحش
    this.to = [r, g, b].map(c => clamp(Math.pow(y / c, .25), .93, 1.07));
    // أول قياس بياخد مكانه على طول: الكاميرا لسه ماظهرتش من الـshader
    if (!this.met) { this.met = true; this.ev = Math.log2(y); this.gain = this.seen = gainOf(y); this.dark = 1 - step(.012, .085, y); this.wb.fromArray(this.to); this.cap = 9; }
    // نور بيرعش (لمبة، تلفزيون): رفعة الضلمة بتكبّر الرعشة كمان، فبتقل لحد ما الفرق اللي هي مزوّداه يبقى صغير، وترجع بعد 6 ثواني هدوء
    const P = this.past; P.push([now, y, q]); while (now - P[0][0] > 2500) P.shift(); let turns = 0, dir = 0, ref = P[0][1], lo = ref, hi = ref, at = P[0][2]; for (const [, v, o] of P) { if (!same(at, o)) { at = o; ref = lo = hi = v; turns = dir = 0; continue; } lo = Math.min(lo, v); hi = Math.max(hi, v); const e = v - ref, q = Math.abs(e) > .12 * Math.max(v, ref) ? Math.sign(e) : 0; if (q && q !== dir) { if (dir) turns++; dir = q; } if (q) ref = v; } const L = P.length; if (L > 1 && same(P[L - 2][2], q) && Math.abs(y - P[L - 2][1]) > .12 * y) this.shook = now + 600;
    let a = y, z = y; for (let i = L - 2; i >= 0 && now - P[i][0] < 800; i--) { if (!same(P[i][2], q)) continue; a = Math.min(a, P[i][1]); z = Math.max(z, P[i][1]); } if (Math.max(z - a, lit(z, this.gain) - lit(a, this.gain)) > JOLT) { this.stir = now; const H = this.hits; if (!H.length || now - H[H.length - 1] > 850) { H.push(now); if (H.length > 2) H.shift(); } } // النطّة الواحدة بتفضل باينة هنا 800 مللي
    if (turns > 1) { let g = Math.max(1, gainOf(Math.pow(2, this.ev))); while (g > 1 && lit(hi, g) - lit(lo, g) > Math.max(SWING, (hi - lo) * 1.15)) g -= .1; this.cap = Math.min(this.cap, Math.max(1, g)); this.calmAt = now + 6000; }
  }
  // الكادر الصغير على الخريطة، في اتجاه الموبايل وقت الكادر
  add(q, vw, vh) {
    const { sum, pano, px } = this, f = focalOf(vw, vh), [qx, qy, qz, qw] = q; sum.fill(0); let moved = 0;
    for (let j = 0, i = 0; j < H; j++) for (let k = 0; k < W; k++, i += 4) {
      let x = ((k + .5) / W - .5) * vw / f, y = (.5 - (j + .5) / H) * vh / f, z = -1; const l = 1 / Math.hypot(x, y, z); x *= l; y *= l; z *= l;
      const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x), X = x + qw * tx + qy * tz - qz * ty, Y = y + qw * ty + qz * tx - qx * tz, Z = z + qw * tz + qx * ty - qy * tx;
      const c = (Math.min(PH - 1, (Math.asin(clamp(Y, -1, 1)) / Math.PI + .5) * PH | 0) * PW + ((Math.atan2(Z, X) / (2 * Math.PI) + .5) * PW | 0) % PW) * 4; sum[c] += LIN[px[i]]; sum[c + 1] += LIN[px[i + 1]]; sum[c + 2] += LIN[px[i + 2]]; sum[c + 3]++;
    }
    for (let c = 0; c < sum.length; c += 4) { const n = sum[c + 3]; if (!n) continue; const a = pano[c + 3] ? .35 : 1; for (let k = 0; k < 3; k++) { const d = (sum[c + k] / n - pano[c + k]) * a; pano[c + k] += d; moved += Math.abs(d); } if (!pano[c + 3]) { pano[c + 3] = 1; this.stats.seen++; } }
    if (moved > this.stats.seen * 3 * .006) { this.dirty = true; this.find(); }
  }
  // أقوى نور: أعلى حتة متنعّمة في الخريطة، ومركزها من اللي حواليها. k: واضح قد إيه عن المتوسط
  find() {
    const p = this.pano, L = c => .3 * p[c] + .6 * p[c + 1] + .1 * p[c + 2]; let best = 0, at = -1, sum = 0, n = 0;
    for (let j = 1; j < PH - 1; j++) for (let k = 0; k < PW; k++) { const c = (j * PW + k) * 4; if (!p[c + 3]) continue; const l = (L(c) * 2 + L((j * PW + (k + 1) % PW) * 4) + L((j * PW + (k + PW - 1) % PW) * 4) + L(c + PW * 4) + L(c - PW * 4)) / 6; sum += L(c) * area[j]; n += area[j]; if (l > best) { best = l; at = j * PW + k; } }
    if (at < 0) return; const mean = sum / n + .004, J = at / PW | 0, K = at % PW; _v.set(0, 0, 0); let r = 0, g = 0, b = 0, w = 0;
    for (let dj = -3; dj <= 3; dj++) for (let dk = -4; dk <= 4; dk++) { const j = J + dj; if (j < 0 || j >= PH) continue; const i = j * PW + (K + dk + PW) % PW, e = Math.max(0, L(i * 4) - best * .7) * area[j]; if (!e) continue; _v.x += dirs[i * 3] * e; _v.y += dirs[i * 3 + 1] * e; _v.z += dirs[i * 3 + 2] * e; r += p[i * 4] * e; g += p[i * 4 + 1] * e; b += p[i * 4 + 2] * e; w += e; }
    if (!w) return; const y = (.3 * r + .6 * g + .1 * b) || 1, P = this.peak; P.dir.copy(_v).normalize(); P.color.setRGB(...[r, g, b].map(c => clamp(1 + (c / y - 1) * .7, .6, 1.4))); P.k = step(1.5, 4.5, best / mean) * step(.05, .3, best);
  }
  // الخريطة، النص الأول (حساب على المعالج): نكمّل اللي ماتشافش من اللي جنبه ومن الأوضة الافتراضية، ونرفع الشبابيك واللمبات اللي الكاميرا بتقصّها
  cook() {
    const t0 = performance.now(), { pano: p, a, b } = this, D = this.map.image.data, half = THREE.DataUtils.toHalfFloat, blur = (src, out, du, R) => { for (let j = 0; j < PH; j++) for (let k = 0; k < PW; k++) { let x = 0, y = 0, z = 0, w = 0, n = 0; for (let d = -R; d <= R; d++) { const q = du ? (j * PW + (k + d + PW) % PW) * 4 : clamp(j + d, 0, PH - 1) * PW * 4 + k * 4; x += src[q]; y += src[q + 1]; z += src[q + 2]; w += src[q + 3]; n++; } const o = (j * PW + k) * 4; out[o] = x / n; out[o + 1] = y / n; out[o + 2] = z / n; out[o + 3] = w / n; } };
    this.dirty = false; const [mr, mg, mb] = this.mean, Y = .3 * mr + .6 * mg + .1 * mb, any = this.stats.seen > 0; if (any) { blur(p, a, true, 4); blur(a, b, false, 3); }
    let s = 0; for (let i = 0, j = 0; j < PH; j++) for (let k = 0; k < PW; k++, i++) {
      const c = i * 4, g = base[i], w = any ? step(0, .6, b[c + 3]) : 0, n = b[c + 3] || 1; let R = any ? mr * g : g, G = any ? mg * g : g, B = any ? mb * g : g;
      if (w) { R += (b[c] / n - R) * w; G += (b[c + 1] / n - G) * w; B += (b[c + 2] / n - B) * w; } if (p[c + 3]) { const h = Math.max(p[c], p[c + 1], p[c + 2]), up = 1 + 5 * step(.6, 1, h); R = p[c] * up; G = p[c + 1] * up; B = p[c + 2] * up; }
      a[c] = R; a[c + 1] = G; a[c + 2] = B; s += (.3 * R + .6 * G + .1 * B) * area[j];
    }
    // الخريطة شكل ولون بس، ومتوسطها ثابت. القوة نفسها من level، عشان الضلمة ماتتحسبش مرتين
    const e = MEAN / Math.max(s / total, any ? Y * .5 : .01); for (let i = 0; i < a.length; i += 4) { D[i] = half(Math.min(60, a[i] * e)); D[i + 1] = half(Math.min(60, a[i + 1] * e)); D[i + 2] = half(Math.min(60, a[i + 2] * e)); D[i + 3] = 15360; }
    this.stats.cook = performance.now() - t0;
  }
  // النص التاني: الخريطة ← انعكاسات (PMREM) على كارت الشاشة. نفس الـtexture دايمًا ومحتواها بيتغيّر
  bake() { const t0 = performance.now(); this.map.needsUpdate = true; this.env = this.pm.fromEquirectangular(this.map, this.env); this.stats.builds++; this.stats.env = performance.now() - t0; }
  // نهاية اللعب: المشهد يرجع لإضاءته الأصلية (شاشة السلاح في الرئيسية)
  restore() { const l = this.lent; if (!l) return; this.lent = null; if (l.scene.environment === this.env.texture) l.scene.environment = l.env; l.scene.environmentRotation.set(0, 0, 0); if (l.light) l.light.position.copy(l.at); }
  // scene: مشهد ثابت مع الشاشة (السلاح). الانعكاسات بتلف عكس الموبايل، والنور الأساسي بيميل لأقوى نور في المكان
  relight(scene, light, pose, share = .75) {
    if (scene.environment !== this.env.texture) { this.lent = { scene, env: scene.environment, light, at: light?.position.clone() }; scene.environment = this.env.texture; } _e.setFromRotationMatrix(_m.makeRotationFromQuaternion(pose)); scene.environmentRotation.set(-_e.x, -_e.y, -_e.z, _e.order); // three بتقلب الإشارات التلاتة جوه
    if (!light) return; const k = this.k * share; _v.copy(this.dir).applyQuaternion(_q.copy(pose).invert()); light.position.copy(KEY).lerp(_v, k).normalize().multiplyScalar(3); light.color.lerpColors(KEYC, _c.copy(this.color), k).multiply(this.tint);
  }
}
