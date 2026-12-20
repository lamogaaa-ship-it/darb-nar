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
    this.r = renderer; this.v = video; this.level = 1; this.tint = new THREE.Color(1, 1, 1); this.goal = [1, 1, 1, 1]; this.mean = [.2, .2, .2]; this.seenLight = false;
    this.gain = 1; this.wb = new THREE.Vector3(1, 1, 1); this.dark = 0; this.to = { gain: 1, wb: [1, 1, 1], dark: 0 }; this.ambient = null;
    this.rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, minFilter: THREE.LinearFilter, generateMipmaps: false }); this.small = quad(SMALL_F, { uRes: { value: new THREE.Vector2(W, H) }, uVid: { value: tex } }); this.px = new Uint8Array(W * H * 4);
    this.sum = new Float32Array(PW * PH * 4); this.pano = new Float32Array(PW * PH * 4); this.a = new Float32Array(PW * PH * 4); this.b = new Float32Array(PW * PH * 4);
    this.at = 0; this.made = 0; this.busy = false; this.dirty = true; this.peak = { dir: KEY.clone(), color: KEYC.clone(), k: 0 }; this.dir = KEY.clone(); this.color = KEYC.clone(); this.k = 0; this.stats = { reads: 0, builds: 0, seen: 0 };
    const t = this.map = new THREE.DataTexture(new Uint16Array(PW * PH * 4), PW, PH, THREE.RGBAFormat, THREE.HalfFloatType, THREE.EquirectangularReflectionMapping, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping, THREE.LinearFilter, THREE.LinearFilter); t.generateMipmaps = false;
    this.pm = new THREE.PMREMGenerator(renderer); this.env = null; this.build(); renderer.domElement.addEventListener('webglcontextrestored', () => { this.dirty = true; this.made = 0; });
  }
  clear() { this.pano.fill(0); this.peak.k = 0; this.dirty = true; this.stats.seen = 0; }

  // gpu: صورة الكاميرا على كارت الشاشة أصلًا. من غيرها (الجودة الخفيفة): رسمة 16×9 على canvas زي زمان
  step(now, dt, gpu, live, pose) {
    const v = this.v; if (now - this.at > (gpu ? EVERY : 660) && !this.busy && v?.readyState > 1 && v.videoWidth && !v.paused) { this.at = now; if (gpu) this.read(now, live, pose); else this.paint(); }
    const ease = t => 1 - Math.exp(-dt / t), m = 1 - Math.exp(-3 * dt), [l, r, g, b] = this.goal, t = this.tint, T = this.to; this.level += (l - this.level) * m; t.r += (r - t.r) * m; t.g += (g - t.g) * m; t.b += (b - t.b) * m;
    const a = ease(1.2), w = ease(3); this.gain += (T.gain - this.gain) * a; this.dark += (T.dark - this.dark) * a; this.wb.x += (T.wb[0] - this.wb.x) * w; this.wb.y += (T.wb[1] - this.wb.y) * w; this.wb.z += (T.wb[2] - this.wb.z) * w;
    const s = ease(.5), p = this.peak; this.dir.lerp(p.dir, s).normalize(); this.color.lerp(p.color, s); this.k += (p.k - this.k) * s;
    if (live && this.dirty && now - this.made > 420) { this.made = now; this.build(); }
  }
  // three بتسيب الـbuffer مربوط لحد ما الكارت يرد، وأي readPixels من حد تاني ساعتها بيفشل، فبنفكّه على طول
  async read(now, live, pose) {
    const { r, v } = this, was = r.getRenderTarget(), vw = v.videoWidth, vh = v.videoHeight; this.busy = true; const q = live ? _q.copy(pose(now - LAG)).toArray() : null;
    try { r.setRenderTarget(this.rt); this.small.draw(r); r.setRenderTarget(was); const got = r.readRenderTargetPixelsAsync(this.rt, 0, 0, W, H, this.px), gl = r.getContext(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); await got; this.stats.reads++; this.meter(this.px, W * H); if (q) this.add(q, vw, vh); }
    catch (e) { if (!this.warned) { this.warned = true; console.warn('cine room', e); } } finally { r.setRenderTarget(was); this.busy = false; }
  }
  paint() {
    if (!this.x) { const c = document.createElement('canvas'); c.width = 16; c.height = 9; this.x = c.getContext('2d', { willReadFrequently: true }); }
    try { this.x.drawImage(this.v, 0, 0, 16, 9); this.meter(this.x.getImageData(0, 0, 16, 9).data, 144); } catch { }
  }
  meter(d, n) {
    const s = [0, 0, 0]; for (let i = 0; i < n * 4; i += 4) { s[0] += LIN[d[i]]; s[1] += LIN[d[i + 1]]; s[2] += LIN[d[i + 2]]; }
    const e = this.ambient?.(), m = Array.isArray(e) && e.length === 3 && e.every(Number.isFinite) ? e : s.map(x => x / n), [r, g, b] = this.mean = m.map(x => x + .002), y = .3 * r + .6 * g + .1 * b;
    // نفس أرقام js/viewmodel/light.js: أوضة عادية حوالي .2، والجذر عشان السلاح مايختفيش في الضلمة
    this.goal = [clamp(Math.sqrt(y / .2), .38, 1.35), ...[r, g, b].map(c => clamp(1 + (c / y - 1) * .35, .75, 1.25))];
    // التعريض: الضلمة بتترفع لحد +1.25 وقفة، والنور القوي بينزل حاجة بسيطة. الأبيض بيتصلّح ربع الطريق بس، عشان لون الحيطة مايتمسحش
    this.to.gain = y < .16 ? Math.min(2.4, Math.pow(.16 / y, .46)) : y > .34 ? Math.max(.8, Math.pow(.34 / y, .5)) : 1; this.to.dark = 1 - step(.012, .085, y); this.to.wb = [r, g, b].map(c => clamp(Math.pow(y / c, .25), .93, 1.07));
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
  // الخريطة ← انعكاسات (PMREM): نكمّل اللي ماتشافش من اللي جنبه ومن الأوضة الافتراضية، ونرفع الشبابيك واللمبات اللي الكاميرا بتقصّها
  build() {
    const { pano: p, a, b } = this, D = this.map.image.data, half = THREE.DataUtils.toHalfFloat, blur = (src, out, du, R) => { for (let j = 0; j < PH; j++) for (let k = 0; k < PW; k++) { let x = 0, y = 0, z = 0, w = 0, n = 0; for (let d = -R; d <= R; d++) { const q = du ? (j * PW + (k + d + PW) % PW) * 4 : clamp(j + d, 0, PH - 1) * PW * 4 + k * 4; x += src[q]; y += src[q + 1]; z += src[q + 2]; w += src[q + 3]; n++; } const o = (j * PW + k) * 4; out[o] = x / n; out[o + 1] = y / n; out[o + 2] = z / n; out[o + 3] = w / n; } };
    this.dirty = false; const [mr, mg, mb] = this.mean, Y = .3 * mr + .6 * mg + .1 * mb, any = this.stats.seen > 0; if (any) { blur(p, a, true, 4); blur(a, b, false, 3); }
    let s = 0; for (let i = 0, j = 0; j < PH; j++) for (let k = 0; k < PW; k++, i++) {
      const c = i * 4, g = base[i], w = any ? step(0, .6, b[c + 3]) : 0, n = b[c + 3] || 1; let R = any ? mr * g : g, G = any ? mg * g : g, B = any ? mb * g : g;
      if (w) { R += (b[c] / n - R) * w; G += (b[c + 1] / n - G) * w; B += (b[c + 2] / n - B) * w; } if (p[c + 3]) { const h = Math.max(p[c], p[c + 1], p[c + 2]), up = 1 + 5 * step(.6, 1, h); R = p[c] * up; G = p[c + 1] * up; B = p[c + 2] * up; }
      a[c] = R; a[c + 1] = G; a[c + 2] = B; s += (.3 * R + .6 * G + .1 * B) * area[j];
    }
    // الخريطة شكل ولون بس، ومتوسطها ثابت. القوة نفسها من level، عشان الضلمة ماتتحسبش مرتين
    const e = MEAN / Math.max(s / total, any ? Y * .5 : .01); for (let i = 0; i < a.length; i += 4) { D[i] = half(Math.min(60, a[i] * e)); D[i + 1] = half(Math.min(60, a[i + 1] * e)); D[i + 2] = half(Math.min(60, a[i + 2] * e)); D[i + 3] = 15360; }
    this.map.needsUpdate = true; this.env = this.pm.fromEquirectangular(this.map, this.env); this.stats.builds++;
  }
  // scene: مشهد ثابت مع الشاشة (السلاح). الانعكاسات بتلف عكس الموبايل، والنور الأساسي بيميل لأقوى نور في المكان
  relight(scene, light, pose, share = .75) {
    if (scene.environment !== this.env.texture) scene.environment = this.env.texture; _e.setFromRotationMatrix(_m.makeRotationFromQuaternion(pose)); scene.environmentRotation.set(-_e.x, -_e.y, -_e.z, _e.order); // three بتقلب الإشارات التلاتة جوه
    if (!light) return; const k = this.k * share; _v.copy(this.dir).applyQuaternion(_q.copy(pose).invert()); light.position.copy(KEY).lerp(_v, k).normalize().multiplyScalar(3); light.color.lerpColors(KEYC, _c.copy(this.color), k).multiply(this.tint);
  }
}
