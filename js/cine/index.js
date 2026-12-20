// الخط السينمائي: الكاميرا بتترسم جوه #gl، وفوقها المؤثرات والسلاح، وفي الآخر تلوين واحد على الصورة كلها.
// كل فريم: begin() ← fx.back() ← سلاح الخصم ← السلاح ← fx.front() ← end(). العين بتقرا <video> الخام زي ما هي.
// q = 2: الصورة كلها بتتنسخ وتتلوّن. q = 1: الكاميرا بتتلوّن وهي بتترسم، وطبقة أطراف وحبيبات على الكل (من غير نسخ).
// q = 0، أو الكاميرا لسه ماجابتش كادر: الـ<video> اللي تحت بيبان زي زمان بـfilter وtransform. الفيديو عمره ما بيتخفي، فالتبديل من غير سواد.
// التسجيل (س3): cine.canvas هو نفسه #gl وفيه الناتج النهائي لما cine.mode > 0، فـcine.canvas.captureStream() كفاية.
import * as THREE from 'three';
import { LOOKS, IDS, BASE, N, bake } from './looks.js';
import { CAM1_F, CAM2_F, FILM1_F, GRADE_F, TILE_F, PLATE_F } from './shaders.js';
import { quad } from './quad.js';
import { RoomMap } from './room.js';

const U = value => ({ value }), V2 = (x = 0, y = 0) => U(new THREE.Vector2(x, y)), _s = new THREE.Vector2(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), ID = new THREE.Quaternion();
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const PULSE = .34;                    // أقل وقت بين نبضتين بالثانية: مايزيدوش عن 3 في الثانية

function table(look) {
  const t = new THREE.Data3DTexture(bake(look), N, N, N); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
// حبيبات الفيلم: ضوضاء متنعّمة شعرة، 128×128 بتتكرر من غير حرف
function noise(M = 128) {
  const a = Float32Array.from({ length: M * M }, () => Math.random() + Math.random() + Math.random() - 1.5), d = new Uint8Array(M * M), at = (x, y) => a[(y + M) % M * M + (x + M) % M];
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) d[y * M + x] = clamp(127.5 + 95 * (at(x, y) * .62 + (at(x + 1, y) + at(x - 1, y) + at(x, y + 1) + at(x, y - 1)) * .22), 0, 255);
  const t = new THREE.DataTexture(d, M, M, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

export class Cine {
  // pose(t) ← لفّة الموبايل في العالم الثابت وقت t (main.js: worldAt)
  constructor(renderer, { video, pose = () => ID, look } = {}) {
    this.r = renderer; this.v = video; this.pose = pose; this.canvas = renderer.domElement; this.mode = 0; this.zoom = 1; this.w = this.h = 1; this.calm = false; this.grain = 1; this.tables = {}; this.stats = { ms: 0, calls: 0 };
    this.silent = { videoWidth: 0 };  // بديل الفيديو لـjs/fx/lens.js: مابيرسمش الكاميرا بنفسه ومابيحطش CSS
    this.tex = new THREE.VideoTexture(video); this.tex.flipY = false; this.shot = null;
    const res = this.res = V2(1, 1), vid = U(this.tex), fit = this.fit = { uVid: vid, uFit: V2(1, 1), uOff: V2(), uRot: V2(1, 0), uScale: U(1) };
    const L = this.L = { uLut: U(null), uWb: U(new THREE.Vector3(1, 1, 1)), uGain: U(1), uMute: U(0), uDim: U(1), uPulse: U(0) }, B = this.B = { uWarp: U(new THREE.Vector4()), uDir: V2(.7, .2), uWide: U(1), uAmt: U(0), uBlur: U(0), uEdge: U(0) }, F = this.F = { uNoise: U(noise()), uJit: V2(), uVig: U(0), uGrain: U(0), uPx: U(1) };
    this.S = { uScene: U(null), uMove: V2(), uPix: V2(), uSoft: U(.5) }; this.C = { uStep: V2(), uSharp: U(.5), uFloor: U(.01), uClean: U(0) };
    this.cam2 = quad(CAM2_F, { uRes: res, ...fit, ...this.C }); this.cam1 = quad(CAM1_F, { uRes: res, ...fit, ...B, ...L }); this.film = quad(FILM1_F, { uRes: res, ...F }, 'mul'); this.final = quad(GRADE_F, { uRes: res, ...this.S, ...B, ...L, ...F });
    this.room = new RoomMap(renderer, video, this.tex); this.look = look; this.reset(); this.css = {};
  }
  // بيتنده وقت «بنجهّز السلاح»، عشان حساب جدول الشكل وتجهيز الـshaders مايقعش وسط الماتش
  warm() { if (!this.warmed) { this.warmed = true; this.L.uLut.value = this.lut(this.id); for (const p of [this.cam2, this.cam1, this.film, this.final, this.room.small]) p.warm(this.r); } }
  reset() { this.zoom = 1; this.x = this.y = this.rot = this.punch = 0; this.mix = { mute: 0, dim: 1, edge: 0 }; this.goal = { mute: 0, dim: 1, edge: 0 }; this.pulsed = 9; this.beat = 0; this.has = false; this.split(0); this.warp(null); }
  resize(w, h) { this.w = w; this.h = h; this.res.value.set(w, h); }

  // ---------- الشكل ----------
  get look() { return this.id; }
  set look(id) { if (!LOOKS[id]) id = BASE; if (id === this.id) return; this.id = id; this.def = LOOKS[id]; if (this.warmed) this.L.uLut.value = this.lut(id); this.onlook?.(id); }
  lut(id) { return this.tables[id] ||= table(LOOKS[id]); }

  // ---------- الكاميرا: كلها قيم بتفضل لحد ما تتغيّر، وبتتحط كل فريم من صاحبها ----------
  shake(x = 0, y = 0, rot = 0, punch = 0) { this.x = x; this.y = y; this.rot = rot; this.punch = punch; }             // بكسل ودرجات. التكبير اللي بيخبّي الحواف بيتحسب لوحده
  split(v = 0, { x = .7, y = .2, blur = 0 } = {}) { const B = this.B; B.uAmt.value = v; B.uBlur.value = blur; if (v) B.uDir.value.set(x, y); }   // انفصال الألوان بالبكسل
  warp(o) { const B = this.B; if (!o?.k) { B.uWarp.value.w = 0; return; } B.uWarp.value.set(o.x, o.y, o.r, o.k); B.uWide.value = o.wide || Math.max(12, o.r * .24); } // موجة انفجار: مركز ونص قطر وقوة بالبكسل
  mute(v = 0, dim = 1) { this.goal.mute = clamp(v); this.goal.dim = dim; }                                                // ألوان بتبهت (دم قليل، موت)
  set scope(v) { this.goal.edge = clamp(+v); }                                                                              // حافة عدسة السكوب
  pulse(v = 1) { if (this.pulsed > PULSE) { this.pulsed = 0; this.beat = this.calm ? v * .3 : v; } }                       // نبضة تباين مع القتلة
  // لوحة فوق الكاميرا وتحت المؤثرات (عروسة المعرض). null = مفيش. stamp بيتغيّر لما الرسمة تتغيّر
  plate(c, stamp = '') { if (!c) { this.over = null; return; } if (!this.plateQ) this.plateQ = quad(PLATE_F, { uRes: this.res, uTex: U(null) }, 'over'); const k = c.width + 'x' + c.height + stamp; if (this.over !== c || this.stamp !== k) { this.plateQ.u.uTex.value?.dispose(); const t = new THREE.CanvasTexture(c); t.flipY = false; t.premultiplyAlpha = true; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.plateQ.u.uTex.value = t; this.over = c; this.stamp = k; } }
  // جسر لـjs/fx/lens.js الموجود (بعد fx.frame): بيقرا نفضته وموجته وبهتانه ويحطهم هنا. بيتشال لما الملف ده ينده cine بنفسه
  follow(l) {
    if (!l) return; if (l.v !== this.silent) l.v = this.silent; this.shake(l.x, l.y, l.r, l.punch > .0005 ? l.punch : 0); const cut = l.split < .34 ? 1 - l.split / .34 : 0, z = l.sh < l.shLen ? l.sh / l.shLen : 1, e = .1 + .9 * (1 - (1 - z) * (1 - z)), d = l.su.uDir.value;
    this.split(l.amt * cut * cut, { x: d.x, y: d.y, blur: l.blur * cut }); this.warp(z < 1 ? { x: l.shX, y: l.shY, r: l.shR * e, k: l.shP * (1 - z) * Math.min(1, z * 9), wide: Math.max(12, l.shR * (.1 + .12 * (e - .1) / .9)) } : null); this.mute(l.dead ? .95 : l.low * .62, l.dead ? .82 : 1);
  }

  ambient(fn) { this.room.ambient = fn; }                                   // fn ← متوسط خطي [r, g, b] من العين لو موجود، وإلا null ونحسبه من الكادر الصغير
  clear() { this.reset(); this.room.clear(); }                              // خروج للرئيسية: المكان ممكن يتغيّر

  // ---------- للسلاح ----------
  env() { return this.room.env.texture; }                                   // PMREM. نفس الـtexture طول اللعب ومحتواها بيتغيّر
  sun() { const r = this.room; return { dir: r.dir, color: r.color, k: r.k }; } // dir في العالم الثابت، k من 0 (مفيش نور واضح) لـ1
  get light() { return this.room; }                                         // level وtint زي RoomLight
  relight(scene, light, share) { this.room.relight(scene, light, this.at || ID, share); }

  // ---------- كل فريم ----------
  // on: شاشة فيها كاميرا (اللعب). cam: كاميرا المشهد بعد aimCam. بترجّع true لو الكاميرا اترسمت جوه #gl
  begin({ now, dt, cam, on = true }) {
    const t0 = performance.now(), v = this.v, b = document.body, q = clamp(+(b.dataset.q ?? 2), 0, 2); this.calm = b.classList.contains('calm') || !!(this.motion ||= matchMedia('(prefers-reduced-motion: reduce)')).matches;
    const ready = on && q > 0 && v.readyState > 1 && v.videoWidth > 0; this.mode = ready ? q : 0; this.at = this.pose(now); const R = this.room; R.step(now, dt, ready, ready && q > 1, this.pose); this.on = on; if (!on) { this.has = false; return false; }
    if (ready) this.warm(); const g = this.goal, m = this.mix, k = 1 - Math.exp(-dt * 4); m.mute += (g.mute - m.mute) * k; m.dim += (g.dim - m.dim) * k; m.edge += (g.edge - m.edge) * Math.min(1, dt * 12); this.pulsed += dt; if (!ready) return false;
    const { w, h, L, F, C, def, fit } = this, vw = v.videoWidth, vh = v.videoHeight, f = Math.max(w / vw, h / vh) * this.zoom, a = this.rot * Math.PI / 180, px = this.r.getPixelRatio(), dk = R.dark;
    fit.uFit.value.set(vw * f, vh * f); fit.uOff.value.set(this.x, this.y); fit.uRot.value.set(Math.cos(a), Math.sin(a)); fit.uScale.value = this.cover();
    L.uGain.value = R.gain * this.lift(dk); L.uWb.value.copy(R.wb); L.uMute.value = m.mute; L.uDim.value = m.dim; L.uPulse.value = this.pulsed < .5 ? 2.4 * this.beat * (1 - this.pulsed / .5) ** 2 : 0; this.B.uEdge.value = m.edge * 9;
    F.uVig.value = def.vig; F.uGrain.value = def.grain * this.grain * (1 + dk * .4); F.uPx.value = Math.max(1, px * .75); if (!this.calm && now - (this.grainAt || 0) > 41) { this.grainAt = now; F.uJit.value.set(Math.random(), Math.random()); }
    if (this.mode === 2) { C.uStep.value.set(Math.max(1 / vw, 1 / (vw * f * px)), Math.max(1 / vh, 1 / (vh * f * px))); C.uSharp.value = def.sharp * (1 - dk * .7); C.uFloor.value = .008 + dk * .035; C.uClean.value = .25 + dk * .6; this.swing(cam, dt); this.cam2.draw(this.r); } else this.cam1.draw(this.r);
    if (this.over) this.plateQ.draw(this.r); this.stats.ms = performance.now() - t0; return true;
  }
  // آخر حاجة في الفريم. الـCSS بيتكتب هنا مش في الأول: أي قراية innerWidth بعد كتابته بتجبر المتصفح يحسب الصفحة من جديد في نص الفريم
  end() {
    const r = this.r, t0 = performance.now(); this.style(this.on); if (!this.mode) return; if (this.mode === 1) this.film.draw(r);
    else {
      r.getDrawingBufferSize(_s); let t = this.shot; if (!t || t.image.width !== _s.x || t.image.height !== _s.y) { t?.dispose(); t = this.shot = new THREE.FramebufferTexture(_s.x, _s.y); t.minFilter = t.magFilter = THREE.LinearFilter; this.S.uScene.value = t; }
      this.S.uPix.value.set(this.w / _s.x, this.h / _s.y); this.S.uSoft.value = clamp(.25 * r.getPixelRatio(), .2, .5); r.copyFramebufferToTexture(t); r.clear(); this.final.draw(r);
    }
    this.stats.ms += performance.now() - t0;
  }
  // سرعة اللفّة بالبكسل: تمويه خفيف للمرسوم بس، لأن كادر الكاميرا متموّه لوحده
  swing(cam, dt) {
    const M = this.S.uMove.value; if (cam && this.has && dt > 0) { const k = this.h / 2 / Math.tan(cam.fov * Math.PI / 360) * cam.zoom, v = _v.set(0, 0, -1).applyQuaternion(this.was).applyQuaternion(_q.copy(cam.quaternion).invert()), s = v.z < -.5 ? .0075 / dt : 0, x = k * v.x / -v.z * s, y = -k * v.y / -v.z * s, l = Math.hypot(x, y), c = l > 1.2 ? Math.min(1, 5 / l) * (l - 1.2) / l : 0; M.lerp(_s.set(x * c, y * c), .5); } else M.set(0, 0);
    if (cam) { (this.was ||= new THREE.Quaternion()).copy(cam.quaternion); this.has = true; }
  }
  // شكل بيغمّق («ليل») في مكان ضلمة أصلًا: التغميق بيتلغى، عشان الخصم مايختفيش
  lift(dark) { return 1 + (1 / (this.def.gain || 1) - 1) * dark; }
  // تكبير بسيط يخبّي حواف الصورة وقت النفضة
  cover() { return 1 + this.punch + Math.abs(this.x) * 2.2 / this.w + Math.abs(this.y) * 2.2 / this.h + Math.abs(this.rot) * .03; }
  // الـ<video> اللي تحت: CSS في الجودة الخفيفة بس، والأعلى من غير أي CSS. محدش تاني يكتب على #cam.
  // بمقاسه الأصلي ومصفوفة واحدة: object-fit بيقرّب مكانه لأقرب بكسل، والزووم 4 كان بيطلّعها بكسلين عن العلامة
  style(on) {
    const v = this.v, s = v.style, c = this.css, low = on && !this.mode, m = this.goal, vw = v.videoWidth, vh = v.videoHeight, R = this.room, up = low ? Math.round(Math.pow(Math.max(1, R.gain * this.lift(R.dark)), .4) * 10) / 10 : 1, set = (k, x) => { if (c[k] !== x) { c[k] = x; s[k] = x; } }; let t = '';
    if (low && vw) { const f = Math.max(this.w / vw, this.h / vh) * this.zoom * this.cover(), a = this.rot * Math.PI / 180, C = Math.cos(a) * f, S = Math.sin(a) * f; t = `matrix(${C.toFixed(6)},${S.toFixed(6)},${(-S).toFixed(6)},${C.toFixed(6)},${(this.w / 2 + this.x - (C * vw - S * vh) / 2).toFixed(3)},${(this.h / 2 + this.y - (S * vw + C * vh) / 2).toFixed(3)})`; }
    set('inset', t && '0 auto auto 0'); set('width', t && vw + 'px'); set('height', t && vh + 'px'); set('transformOrigin', t && '0 0'); set('transform', t);
    set('transition', low ? 'filter .35s' : ''); set('filter', low ? this.def.css + (up > 1 ? ` brightness(${up})` : '') + (m.mute ? ` saturate(${(1 - m.mute).toFixed(2)})` : '') + (m.dim < 1 ? ` brightness(${m.dim})` : '') : '');
  }
  // خمس صور صغيرة من كادر الكاميرا دلوقتي، واحدة لكل شكل (المعرض)
  async tiles(w = 192, h = 108) {
    if (!this.mode || this.tiling) return null; this.tiling = true; const { r } = this, n = IDS.length, rt = this.tileRT ||= new THREE.WebGLRenderTarget(w, h * n, { depthBuffer: false }), was = r.getRenderTarget(), vw = this.v.videoWidth, vh = this.v.videoHeight, f = Math.max(w / vw, h / vh);
    this.tileQ ||= quad(TILE_F, { uRes: V2(w, h), uVid: U(this.tex), uFit: V2(), uOff: V2(), uRot: V2(1, 0), uScale: U(1), uLut: U(null), uWb: this.L.uWb, uGain: this.L.uGain, uMute: U(0), uDim: U(1), uPulse: U(0), uVig: U(0) }); const T = this.tileQ.u; T.uFit.value.set(vw * f, vh * f);
    try { IDS.forEach((id, i) => { T.uLut.value = this.lut(id); T.uVig.value = LOOKS[id].vig; rt.viewport.set(0, i * h, w, h); r.setRenderTarget(rt); this.tileQ.draw(r); }); r.setRenderTarget(was); const d = new Uint8Array(w * h * n * 4); const got = r.readRenderTargetPixelsAsync(rt, 0, 0, w, h * n, d), gl = r.getContext(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); await got; return IDS.map((id, i) => { const o = new ImageData(w, h); for (let y = 0; y < h; y++) o.data.set(d.subarray((i * h + h - 1 - y) * w * 4, (i * h + h - y) * w * 4), y * w * 4); return { id, name: LOOKS[id].name, image: o }; }); }
    finally { r.setRenderTarget(was); this.tiling = false; }
  }
}
export { LOOKS, IDS };
