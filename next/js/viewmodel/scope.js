// سكوب القناصة: التكبير نفسه بتاع الفيديو (main.js)، وهنا العدسة فوقه: حافة، شبكة تصويب، ظل العين مع النفَس، وجسم المنظار بمجسّم.
// نص الشبكة ثابت على نص الشاشة دايمًا (مكان الضربة). النفَس بيحرّك الحافة والظل والسلاح بس.
// SHIP 3.3 (docs/standards/reticle-scope.md R1–R8): العدسة 0.975 من الارتفاع وبرّاها أسود، والشُرط كل «مل» معلن على التكبير الفعلي (FFP)، ورقم التكبير والمسافة جنب الشبكة. الاختبار tests/reticle.mjs
import * as THREE from 'three';
import { MIL, milStep } from '../cone.js';
const R = .975;                                 // نص قطر العدسة من نص ارتفاع الشاشة (أو عرضها بالطول): الزجاج 0.95–1.0 من الارتفاع (R1)
export const AXIS = [-.005, .123, .02];         // محور منظار Bolt-Action وآخره من ناحية العين، في مساحة السلاح
const FRAG = `
precision highp float; uniform vec2 res, sway; uniform float k, r, calm, sp; varying vec2 p;
float line(float d, float w){ float a = 1.5 / res.y; return 1. - smoothstep(w, w + a, abs(d)); }
void main(){
  vec2 q = p - sway; float d = length(q), in1 = 1. - smoothstep(r - .004, r + .004, d);
  // برّه العدسة: أسود صريح (R2)
  vec4 c = vec4(vec3(.018, .016, .014), .975);
  // ظل العين: هلال رفيع على الحافة بيتحرك عكس الهزّة، والزجاج اللي باين فاضل ≥0.95 من الارتفاع
  float e = smoothstep(r * .935, r * 1.03, length(q + sway * 2.6 + vec2(0., .004)));
  vec3 g = mix(vec3(.05, .09, .085), vec3(0.), e); float a = .05 + e * .93;
  // لون خفيف على حافة الزجاج ولمعة فوق
  float rim = smoothstep(r * .9, r * .985, d) * (1. - smoothstep(r * .985, r, d)); g += vec3(.16, .2, .42) * rim * .8;
  float ang = atan(q.y, q.x), arc = smoothstep(.55, 1., cos(ang - 2.15)) * smoothstep(r * .8, r * .87, d) * (1. - smoothstep(r * .87, r * .93, d)); g += vec3(.75, .85, .95) * arc * .2; a = max(a, arc * .16);
  // الشبكة حوالين نص الشاشة نفسه: خط رفيع 1 بكسل أو 0.16% من الارتفاع (R3)، وأعمدة 1% بتدق ناحية النص من نص العدسة
  vec2 m = abs(p); float gap = step(.028, max(m.x, m.y)), w = max(.0016, 1. / res.y), t = 0.;
  t = max(t, line(p.y, w) * step(m.x, r) * gap); t = max(t, line(p.x, w) * step(m.y, r) * gap);
  float tx = mix(.0035, .01, smoothstep(r * .5, r * .8, m.x)), ty = mix(.0035, .01, smoothstep(r * .5, r * .8, -p.y));
  t = max(t, line(p.y, tx) * step(r * .5, m.x)); t = max(t, line(p.x, ty) * step(r * .5, -p.y));
  // شُرط المل: كل sp (فاصل معلن بالمل على التكبير الفعلي، read تحت) لحد الأعمدة
  vec2 n = abs(fract(p / sp + .5) - .5) * sp; float far = step(.05, max(m.x, m.y)) * step(max(m.x, m.y), r * .5);
  float th = max(.013, 6. / res.y); t = max(t, line(n.x, w) * step(m.y, th) * far); t = max(t, line(n.y, w) * step(m.x, th + .012 * step(p.y, 0.)) * far);   // الشُرطة 3 بكسل على الأقل من كل ناحية
  g = mix(g, vec3(.01), t); a = max(a, t * .93);
  float red = max(line(p.y, .0022) * step(m.x, .02), line(p.x, .0022) * step(m.y, .02)) * step(.007, max(m.x, m.y)); g = mix(g, vec3(1., .22, .06), red); a = max(a, red);
  c = mix(c, vec4(g, a), in1); gl_FragColor = vec4(c.rgb, c.a * k);
}`;
export class Scope {
  constructor() {
    this.scene = new THREE.Scene(); this.u = { res: { value: new THREE.Vector2(1, 1) }, sway: { value: new THREE.Vector2() }, k: { value: 0 }, r: { value: R }, calm: { value: 0 }, sp: { value: .09 } }; this.mil = null; this.said = '';
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, fragmentShader: FRAG, vertexShader: 'uniform vec2 res; varying vec2 p; void main(){ p = position.xy * res / min(res.x, res.y); gl_Position = vec4(position.xy, 0., 1.); }' })); quad.frustumCulled = false; this.scene.add(quad);
    // جسم المنظار في مشهد السلاح: قرص مابيترسمش بس بيخبّي السلاح اللي ورا العدسة، وحلقة مطاط ومعدن وعجلتين ضبط
    this.body = new THREE.Group(); this.body.visible = false;
    const mask = new THREE.Mesh(new THREE.CircleGeometry(1.01, 48), new THREE.MeshBasicMaterial({ colorWrite: false })); mask.renderOrder = -5;
    const rubber = new THREE.MeshStandardMaterial({ color: '#15171a', roughness: .85, metalness: .05 }), metal = new THREE.MeshStandardMaterial({ color: '#23272c', roughness: .42, metalness: .75 }), hot = new THREE.MeshStandardMaterial({ color: '#ff5a1f', roughness: .5 });
    const ring = (pts, mat) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 72), mat); m.rotation.x = Math.PI / 2; return m; };
    this.body.add(mask, ring([[1, -.02], [1.005, .05], [1.04, .085], [1.1, .09], [1.15, .05], [1.16, -.06], [1.14, -.1]], rubber), ring([[1.14, -.1], [1.2, -.13], [1.2, -.3], [1.13, -.34], [1.1, -.9]], metal), ring([[1.201, -.2], [1.206, -.2], [1.206, -.235], [1.201, -.235]], hot));
    const knob = (a, s) => { const g = new THREE.Group(), n = 22, c = new THREE.Mesh(new THREE.CylinderGeometry(.2 * s, .2 * s, .3, n), metal), cap = new THREE.Mesh(new THREE.CylinderGeometry(.16 * s, .19 * s, .05, n), rubber), t = new THREE.Mesh(new THREE.BoxGeometry(.02, .006, .13), hot); c.position.y = 1.24; cap.position.y = 1.41; t.position.y = 1.437; for (let i = 0; i < 16; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.018, .2, .03), rubber), q = i / 16 * 6.283; b.position.set(Math.sin(q) * .2 * s, 1.25, Math.cos(q) * .2 * s); b.rotation.y = q; g.add(b); } g.add(c, cap, t); g.rotation.z = a; g.position.z = -.55; return g; };
    this.body.add(knob(-Math.PI / 2, 1), knob(0, .9)); const strap = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, .5), metal); strap.position.set(0, -1.2, -.7); this.body.add(strap);
    // قرص قريب من العين (مابيترسمش) قد العدسة: أي حتة من السلاح أو الإيد قدام المنظار ماتبانش جوه الزجاج (SHIP 3.3)
    this.near = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ colorWrite: false })); this.near.renderOrder = -6; this.near.visible = false; this.near.frustumCulled = false;
    this.rubber = rubber; this.dims = new Map(); this.sway = this.u.sway.value; this.t = 0; this.own = this.body.children.slice(2); this.real = null; // من غير القرص وحلقة المطاط: الاتنين دول لكل منظار
  }
  // منظار من الملحقات: جسمه الحقيقي حوالين العدسة بدل المرسوم بالكود. حلقة المطاط بتاعتنا بتفضل قدامه عشان الحافة تبقى مدوّرة، وهو ورا القرص فجوّه الماسورة مابيبانش في العدسة. العمق مضغوط عشان العجل يبان من ورا الحافة. k = null بيرجّع المرسوم
  wear(k) {
    this.real?.removeFromParent(); this.real = null; for (const o of this.own) o.visible = !k; if (!k) return; const g = k.scene.clone(), [x, y, z] = k.eye, s = .96 / k.eye[3]; g.traverse(o => { if (!o.isMesh) return; if (o.material.name === 'glass') o.visible = false; else o.material = this.dim(o.material); });
    if (this.rubber.side !== THREE.DoubleSide) { this.rubber.side = THREE.DoubleSide; this.rubber.needsUpdate = true; }
    g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.set(s, s, s * .15); g.position.set(-x * s, -y * s, -z * s * .15 - .03); this.real = g; this.body.add(g);
  }
  // العمق المضغوط بيخلّي المعدن يعكس النور كله ناحية العين، فنسخة أغمق منه للتصويب (مرة واحدة لكل مادة)
  dim(m) { let d = this.dims.get(m); if (!d) { d = m.clone(); d.color.multiplyScalar(.42); d.envMapIntensity = .5; this.dims.set(m, d); } return d; }
  resize(w, h) { this.u.res.value.set(w, h); this.asp = w / h; if (this.last) { const [F, z, d] = this.last; this.last = null; this.read(F, z, d); } }
  // من main.js كل فريم (بيرجع على طول لو مفيش حاجة اتغيّرت): F البُعد البؤري لكاميرا العالم ببكسل الشاشة على التكبير الحالي (cone.js focalPx، نفس اللي بيحسب بُعد الخصم والطلقة)،
  // zoom التكبير الفعلي، dist بُعد الخصم اللي تحت الشبكة بالمتر (null = مفيش). الشُرط كل mil مل = mil × 0.001 × F بكسل (R5–R7)، والرقم جنب الشبكة (R8)
  read(F, zoom = 1, dist = null) {
    const L = this.last; if (L && L[0] === F && L[1] === zoom && L[2] === dist) return; const [w, h] = this.u.res.value.toArray(), s = Math.min(w, h); if (!(F > 0) || !(s > 1)) return; if (L) { L[0] = F; L[1] = zoom; L[2] = dist; } else this.last = [F, zoom, dist];
    this.mil = milStep(F, h); this.u.sp.value = this.mil * MIL * F * 2 / s; this.zoom = zoom;
    const z = +(+zoom || 1).toFixed(1), m = dist == null || !isFinite(dist) ? '—' : Math.max(1, Math.round(dist)) + 'م', e = this.tag(), [a, b, c] = e.children;
    if (a.textContent !== '×' + z) a.textContent = '×' + z; if (b.textContent !== m) b.textContent = m; if (c.textContent !== `نقطة ${this.mil} مل`) c.textContent = `نقطة ${this.mil} مل`;
  }
  // الأرقام: برّه دايرة العلامة (12%) وجوه العدسة، فوق على اليمين بعيد عن الأعمدة. DOM صغير بستايل جوّاه (الواجهة مش ملفي)
  tag() {
    if (this.el) return this.el; const e = this.el = document.createElement('div'); e.id = 'scopenum'; e.setAttribute('aria-hidden', 'true');
    e.style.cssText = 'position:absolute;left:calc(50% + min(21vh, 21vw));top:calc(50% - min(29vh, 29vw));display:none;pointer-events:none;font:600 12px/1.3 Readex,system-ui,sans-serif;color:#eaf2ff;text-shadow:0 1px 2px #000c;text-align:start;font-variant-numeric:tabular-nums;direction:rtl;z-index:1';
    for (let i = 0; i < 3; i++) { const d = document.createElement('div'); if (i === 0) d.style.cssText = 'direction:ltr;text-align:right;font-size:14px'; if (i === 2) d.style.cssText = 'font-size:10px;opacity:.75'; e.appendChild(d); } (document.getElementById('hud') || document.body).appendChild(e); return e;
  }
  // k: 0..1 دخول السكوب، kick ارتداد. tan = ظل نص زاوية الكاميرا الرأسية
  update(dt, k, kick, tan, move = null) {
    this.on = k > .01; this.body.visible = this.on; this.near.visible = k > .97; const show = k > .9 && !!this.last; if (show && !this.el) this.tag(); if (this.el && this.shown !== show) { this.shown = show; this.el.style.display = show ? '' : 'none'; } if (!this.on) return; this.t += dt; const t = this.t, calm = document.body.classList.contains('calm') ? .35 : 1;
    this.sway.set((Math.sin(t * 1.05) * .011 + Math.sin(t * 2.7) * .003) * calm, (Math.sin(t * 1.55 + .8) * .014 + Math.sin(t * 3.4) * .003) * calm + kick * .06 * (calm < 1 ? .5 : 1)); if (move) { this.sway.x -= move.lag[1] * 2; this.sway.y += move.lag[0] * 2; } this.u.k.value = Math.min(1, k * 1.3);
    const D = .2, s = D * tan * Math.min(1, this.asp) ; this.body.scale.setScalar(s * R); { const n = .02, sn = n * tan * Math.min(1, this.asp); this.near.scale.setScalar(sn * R * .99); this.near.position.set(this.sway.x * sn, this.sway.y * sn, -n); } this.body.position.set(this.sway.x * s, this.sway.y * s, -D + (1 - k) * .12); this.body.rotation.set(-this.sway.y * .8, this.sway.x * .8, kick * .05);
  }
  render(r, cam) { if (this.on) r.render(this.scene, cam); }
}

// علامة الهولو: حلقة مننا على نص الشاشة بالظبط (مكان الضربة)، جوه شباك المنظار، وبتبان بس والعين وراه
export class Holo {
  constructor() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.arc(64, 64, 50, 0, 7); x.stroke(); x.lineWidth = 6; for (const a of [0, 1, 2, 3]) { const p = a * Math.PI / 2, k = Math.cos(p), s = Math.sin(p); x.beginPath(); x.moveTo(64 + k * 50, 64 + s * 50); x.lineTo(64 + k * 62, 64 + s * 62); x.stroke(); }
    this.g = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: '#ff5a1f', transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); this.g.visible = false; this.g.renderOrder = 5; this.g.position.set(0, 0, -.5); this.on = false;
  }
  wear(k) { this.on = !!k; if (!k) this.g.visible = false; }
  update(a, cam) { const k = this.on ? Math.max(0, (a - .75) / .25) : 0; this.g.visible = k > 0; if (k) { this.g.material.opacity = k * .9; this.g.scale.setScalar(.5 * Math.tan(cam.fov * Math.PI / 360) * .13); } }
}
