// السلاح الـ3D في القوايم: نفس الموديل اللي اللعب بيحمّله (من gun.js) من غير الإيدين، واقف في القاعة (js/ui/hall.js) بنور وانعكاسات المكان.
//   new Armory(gun, () => ({x, y}))    gun: الـGunView بتاع اللعبة، والتاني ميل الموبايل بالراديان
//   show(weapon)                       بيحمّل السلاح، والقديم يلف ويطلع والجديد يدخل (حوالي 300ms). promise
//   due(now) / frame(dt, now, stage)   من اللفة الرئيسية: لو due رجّعت false الفريم ده مايترسمش (والصورة القديمة بتفضل). stage = { room: 'home'|'loadout', gun: bool }
//   rest()                             خرجنا من القوايم: السلاح يرجع لـgun.js والذاكرة تفضى
//   bind(el)                           اللف بصباع، القرب بصباعين، ولمستين يرجّعوه. dir: 1 أو -1، ناحية دخول السلاح الجاي
//   bounds()                           مستطيل السلاح على الشاشة (للاختبار)      drawn: كام فريم اترسم
// الإضاءة عددها زي مشهد اللعب بالظبط (اتجاهي واحد ونقطة واحدة وبيئة)، فكارت الشاشة مابيجهّزش الخامات مرتين وأول طلقة مابتقطعش.
import * as THREE from 'three';
import { spotOf, hall, ROLL } from './hall.js'; import { Pace } from './pace.js'; import { eyeFiles } from './eyefiles.js';

const FOV = 22, D = 10, VIEW = 2 * D * Math.tan(FOV * Math.PI / 360);
const HERO = -Math.PI / 2 - .34, PITCH = .2, UP = 1 /* الماسورة ناحية اليمين: الميل الموجب بيرفعها */, IDLE = 2600, IN = .32, OUT = .2, SLOW = 28;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), calm = () => document.body.classList.contains('calm'), out3 = x => 1 - (1 - x) ** 3;
// دايرة العرض، الأزرق والبرتقالي من نور القاعة نفسها (الصور)
const CYAN = [.09, .95, .93], LIGHTS = {
  home: { rim: new THREE.Color(.25, .95, 1), at: [.2, 1.7, -1.5], power: 1000, key: 1.2 },
  loadout: { rim: new THREE.Color(.4, .9, 1), at: [0, 1.7, -1.4], power: 800, key: 1.55 },
};

// بيئة القاعة للانعكاسات: علبة غامقة ولمبات في نفس أماكن اللي في الصورة
function hallScene(room) {
  const s = new THREE.Scene(), geo = new THREE.BoxGeometry(), put = (p, z, c, k, side) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(k), side: side ?? THREE.FrontSide })); m.position.set(...p); m.scale.set(...z); s.add(m); return m; };
  put([0, 3, 0], [22, 13, 22], [.035, .045, .05], 1, THREE.BackSide); put([0, -3.4, 0], [22, .1, 22], [.02, .03, .034], 1);
  put([0, 1.2, 9], [12, 3, .1], [.8, .93, 1], .17); put([0, 5.4, 6.5], [11, .7, .5], [.9, .98, 1], 15); put([-6.2, 2, 6], [.5, 6, .5], [1, .93, .86], 8); put([6.6, 2.4, 5], [.35, 5, .35], [.7, .95, 1], 6); put([0, -3.2, 1.5], [10, .1, 4], CYAN, room === 'home' ? .28 : .2);   // ورا الكاميرا: لوح هادي، وشريط عالي بيمسح على المعدن، وعمودين. وتحت: لون الأرضية المنوّرة
  if (room === 'home') {
    put([0, 7.6, 1.5], [9, .1, 2.6], [1, .97, .92], 8); for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; put([Math.cos(a) * 4, Math.sin(a) * 4 + .4, -6.5], [.95, .95, .2], CYAN, 6.5); }
    put([-9, -1.6, -5], [.7, 3.4, .7], [1, .62, .3], 9); put([9, -1.6, -5], [.7, 3.4, .7], [1, .62, .3], 9);
  } else {
    put([0, 8, .4], [4.4, .1, 4.4], [.93, .97, 1], 17); put([-9, 0, -3], [1, 7, 2], [1, .36, .08], 12); put([9, 0, -3], [1, 7, 2], [.08, .5, 1], 14); put([0, -3.2, -2], [9, .1, 3], CYAN, .9);
  }
  return s;
}

// الأرضية: بيمسح انعكاس السلاح بالتدريج تحت خط الأرض، وبعدها بيرسم ورا كل حاجة الدايرة وانعكاسها وضل القاعدة
const VERT = 'void main(){gl_Position=vec4(position.xy,0.,1.);}';
const HEAD = 'precision highp float;uniform vec2 uSize;uniform float uPx,uFloor,uT;vec2 P(){return vec2(gl_FragCoord.x,uSize.y*uPx-gl_FragCoord.y)/uPx;}float h(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}';
const FADE = HEAD + `uniform float uAmt,uLen;uniform vec4 uPod;void main(){vec2 p=P();float y=p.y-uFloor;float k=y<0.?0.:uAmt*exp(-y/uLen)*(.78+.44*n(vec2(p.x*.035,p.y*.5)));
 if(uPod.z>0.){vec2 e=(p-uPod.xy)/uPod.zw;k*=1.-smoothstep(.86,1.,length(e));}gl_FragColor=vec4(0.,0.,0.,k);}`;
const BACK = HEAD + `uniform vec4 uRing,uPod,uShade;uniform float uPod1;uniform vec3 uCol;
 vec3 ring(vec2 p,float soft){vec2 q=p-uRing.xy;float R=uRing.z,d=abs(length(q)-R),a=atan(q.y,q.x),w=max(1.5,R*.0105)*soft;
  float flow=.86+.14*sin(a*2.-uT*.45)+.1*sin(a*3.+uT*.31),pulse=.94+.06*sin(uT*1.25);
  float core=1.-smoothstep(w*.55,w*1.25,d),near=exp(-d/(R*.028*soft)),far=exp(-d/(R*.12));
  return (uCol*(core*1.05+near*.5+far*.19)+vec3(1.)*pow(core,2.)*.42)*flow*pulse;}
 void main(){vec2 p=P();vec3 c=vec3(0.);float a=0.,H=uSize.y;
  if(uRing.w>.003){float y=p.y-uFloor;
   if(y<0.)c+=ring(p,1.);else{vec2 m=vec2(p.x+(n(vec2(p.x*.02,p.y*.22))-.5)*(2.+y*.1),2.*uFloor-p.y);c+=ring(m,1.+y*.02)*.5*exp(-y/(H*.12))*(.7+.6*n(vec2(p.x*.06,p.y*.7)));}
   vec2 e=(p-vec2(uRing.x,uFloor))/vec2(uRing.z*.95,H*.05);c+=uCol*.2*exp(-dot(e,e))*smoothstep(-H*.02,H*.01,y);c*=uRing.w;a=clamp(max(c.g,c.r)*.5,0.,.8);}
  if(uPod1>.003){vec2 e=(p-uPod.xy)/uPod.zw;float l=length(e),fr=length(p-uPod.xy)*abs(1.-1./max(l,.001));   /* حافة القاعدة منوّرة من قدام */
   float lip=smoothstep(-.15,.55,e.y),flow=.7+.3*sin(e.x*3.-uT*.6);c+=uCol*uPod1*lip*flow*(exp(-fr/1.1)*.85+exp(-fr/7.)*.3+exp(-fr/26.)*.1);
   c+=uCol*uPod1*.05*exp(-dot((p-vec2(uPod.x,uPod.y+uPod.w*2.6))/vec2(uPod.z*.8,uPod.w*1.6),(p-vec2(uPod.x,uPod.y+uPod.w*2.6))/vec2(uPod.z*.8,uPod.w*1.6)));a=max(a,clamp(c.g*.5,0.,.8));}
  if(uShade.w>.003){vec2 e=(p-uShade.xy)/vec2(uShade.z,uShade.z*.14);float s=uShade.w*exp(-dot(e,e)*1.6);c*=1.-s;a=max(a,s);}
  gl_FragColor=vec4(c+(h(gl_FragCoord.xy)-.5)*.006*step(.002,a),a);}`;

export class Armory {
  constructor(gun, tilt = () => ({ x: 0, y: 0 })) {
    this.gun = gun; this.r = gun.r; this.tilt = tilt; this.cam = new THREE.PerspectiveCamera(FOV, 1, .5, 40); this.cam.position.z = D; const s = this.scene = new THREE.Scene(); this.root = new THREE.Group(); s.add(this.root);
    this.key = new THREE.DirectionalLight('#fff6ea', 2); this.key.position.set(-.7, 3, 2.4); this.rim = new THREE.PointLight('#fff', 0, 0); s.add(this.key, this.rim); s.environmentIntensity = 1.3;
    const tri = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), U = this.U = { uSize: { value: new THREE.Vector2() }, uPx: { value: 1 }, uFloor: { value: 0 }, uT: { value: 0 }, uAmt: { value: 0 }, uLen: { value: 60 }, uPod: { value: new THREE.Vector4() }, uRing: { value: new THREE.Vector4() }, uShade: { value: new THREE.Vector4() }, uPod1: { value: 0 }, uCol: { value: new THREE.Vector3(...CYAN) } };
    // الأولى بتضرب اللي اترسم في k (المسح)، والتانية بترسم تحت اللي موجود. الألوان premultiplied زي ما المتصفح مستني
    const quad = (f, src, dst) => { const m = new THREE.Mesh(tri, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: f, uniforms: U, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: src, blendDst: dst, blendSrcAlpha: src, blendDstAlpha: dst })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); return s; };
    this.fade = quad(FADE, THREE.ZeroFactor, THREE.SrcAlphaFactor); this.back = quad(BACK, THREE.OneMinusDstAlphaFactor, THREE.OneFactor);
    this.cur = null; this.old = []; this.env = {}; this.yaw = HERO; this.pitch = PITCH; this.zoom = 1; this.vy = this.vx = 0; this.hands = new Map(); this.touched = -1e9; this.dir = 1; this.at = 0; this.drawn = 0; this.pace = new Pace(); this.drew = this.blank = false; this.dirty = true; this.room = null; this.mix = 0; this.vis = 1; this.spot = null; this.W = this.H = 0; this.want = null; this.moved = false;
    this.r.domElement.addEventListener('webglcontextrestored', () => { for (const k in this.env) delete this.env[k]; this.dirty = true; });
  }
  light(room) { return this.env[room] ||= (() => { const pm = new THREE.PMREMGenerator(this.r), s = hallScene(room), t = pm.fromScene(s, .025); pm.dispose(); s.traverse(o => o.material?.dispose()); s.children[0]?.geometry.dispose(); return t; })(); }

  // ---------- السلاح ----------
  async show(w) {
    this.want = w.id; await this.gun.set(w, true); eyeFiles.auto(); const g = this.gun.gun; if (this.want !== w.id || this.gun.w !== w || !g) return; this.gun.update(0); // eyeFiles.auto(): الموديل وصل والنت فاضي وقت الـcompile، فملفات العين تبدأ (على WiFi بس)
    this.scene.environment = this.light(this.room || 'home').texture; try { await this.r.compileAsync(g, this.cam, this.scene); } catch { } if (this.want !== w.id || this.gun.gun !== g || !this.gun.show) return; this.take(g);
  }
  take(g) {
    if (this.cur?.g === g) { if (g.parent !== this.cur.seat) { this.measure(this.cur); this.cur.seat.add(g); } return; } const first = !this.cur && !this.old.length; if (this.cur) { this.cur.t = 0; this.old.push(this.cur); } for (const o of this.old.splice(0, this.old.length - 1)) this.drop(o);
    const o = this.cur = { g, u: g.userData, rig: new THREE.Group(), spin: new THREE.Group(), seat: new THREE.Group(), t: first || calm() ? 1 : 0, dir: this.dir, key: null }; o.spin.rotation.order = 'YXZ'; this.measure(o); o.seat.add(g); o.spin.add(o.seat); o.rig.add(o.spin); this.root.add(o.rig);
    if (!first) { this.yaw = HERO; this.pitch = PITCH; this.vy = this.vx = 0; this.zoom = 1; } else { this.yaw = HERO - (calm() ? 0 : .5); this.vy = calm() ? 0 : .9; } this.dirty = true;
  }
  // مقاس السلاح الحقيقي (من غير الإيدين)، وبيتقاس تاني لو الملحقات اتغيّرت
  measure(o) {
    const g = o.g, b = new THREE.Box3(), q = new THREE.Box3(), list = []; g.removeFromParent(); g.position.set(0, 0, 0); g.quaternion.identity(); g.scale.setScalar(1); g.updateMatrixWorld(true); g.traverse(m => { if (m.isMesh && m !== o.u.hands && m.visible) { b.expandByObject(m, true); list.push(m); } });
    o.len = b.max.z - b.min.z; o.key = o.u.kitKey; b.getCenter(o.seat.position).negate();
    // حدوده الحقيقية وهو في وضع العرض: منها المقاس ونصّه بالظبط، فالخزنة الطويلة مابتقصّوش
    const seat = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(PITCH, HERO, 0, 'YXZ')).multiply(new THREE.Matrix4().makeTranslation(o.seat.position)), v = new THREE.Vector3(), c = Math.cos(ROLL), s = Math.sin(ROLL) * UP; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const m of list) { const M = new THREE.Matrix4().multiplyMatrices(seat, m.matrixWorld), n = m.geometry.attributes.position.count; for (let i = 0; i < n; i += 3) { q.expandByPoint(m.getVertexPosition(i, v).applyMatrix4(M)); const X = v.x * c - v.y * s, Y = v.x * s + v.y * c; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; } }
    o.list = list; o.w = q.max.x - q.min.x; o.h = q.max.y - q.min.y; o.mid = (q.max.y + q.min.y) / 2; o.tw = x1 - x0; o.th = y1 - y0; o.tmid = (y1 + y0) / 2;   // t: نفس المقاسات وهو مايل ROLL. الميل اللي بينهم بالنسبة
  }
  drop(o) { if (o.g.parent === o.seat) o.g.removeFromParent(); o.rig.removeFromParent(); }
  rest() { if (!this.room && !this.cur) return; for (const o of [...this.old, this.cur]) if (o) this.drop(o); this.old = []; this.cur = null; this.room = this.spot = this.want = null; this.hands.clear(); for (const k in this.env) { this.env[k].dispose(); delete this.env[k]; } this.scene.environment = null; this.dirty = true; }

  // ---------- اللمس ----------
  bind(el) {
    const H = this.hands, st = this.grip ||= this.listen();
    el.addEventListener('pointerdown', e => { if (e.target.closest('[data-nospin]')) return; H.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); if (H.size === 1) { this.moved = false; st.start = st.last = e.timeStamp; } st.span = 0; this.vy = 0; this.back0 = false; this.touched = performance.now(); });
    el.addEventListener('click', e => { if (this.moved) { e.stopImmediatePropagation(); e.preventDefault(); this.moved = false; } }, true); el.addEventListener('wheel', e => { this.zoom = clamp(this.zoom * Math.exp(-e.deltaY * .0016), .75, 1.7); this.touched = performance.now(); this.dirty = true; }, { passive: true });
  }
  // مرة واحدة على الصفحة كلها: الصباع بيكمّل لفّ حتى لو خرج من المكان
  listen() {
    const H = this.hands, st = { span: 0, last: 0, start: 0 };
    addEventListener('pointermove', e => {
      const p = H.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (Math.hypot(p.x - p.x0, p.y - p.y0) > 8) this.moved = true; this.touched = performance.now(); this.dirty = true;
      if (H.size > 1) { const [a, b] = [...H.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (st.span) this.zoom = clamp(this.zoom * d / st.span, .75, 1.7); st.span = d; this.moved = true; return; } if (!this.moved) return;
      const k = 4.2 / Math.max(300, innerWidth), v = dx * k, dt = Math.max(.004, (e.timeStamp - st.last) / 1000); st.last = e.timeStamp; this.yaw += v; this.pitch = clamp(this.pitch + dy * k * .7, -.45, .75); this.vy = this.vy * .6 + clamp(v / dt, -9, 9) * .4;
    });
    const up = e => { if (!H.delete(e.pointerId)) return; st.span = 0; this.touched = performance.now(); if (e.type === 'pointerup' && !this.moved && e.timeStamp - st.start < 350) { if (st.start - this.tap < 320) this.home(); this.tap = e.timeStamp; } if (e.timeStamp - st.last > 80) this.vy = 0; };   // وقف قبل ما يرفع صباعه: مفيش قصور ذاتي
    addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('lostpointercapture', up);
    // التاب اتبدّل والصباع نازل: الرفعة مابتوصلش، فمايفضلش صباع عالق
    const drop = () => { if (!H.size) return; H.clear(); st.span = 0; this.vy = 0; this.dirty = true; this.touched = performance.now(); }; addEventListener('blur', drop); document.addEventListener('visibilitychange', () => { if (document.hidden) drop(); }); return st;
  }
  tap = -1e9;
  home() { const t = Math.PI * 2; this.yaw = HERO + Math.atan2(Math.sin(this.yaw - HERO), Math.cos(this.yaw - HERO)) % t; this.back0 = true; this.vy = 0; this.dirty = true; }

  // ---------- الفريمات ----------
  // موبايل بطيء: نص الفريمات (30)، ولو لسه بطيء من غير انعكاس السلاح. «حركة أقل»: بيترسم لما حاجة تتغيّر بس
  due(now) {
    const c = this.cur, was = this.slow, go = this.pace.step(now, hall.busy || !c || c.t < 1 || this.moving || this.old.length > 0 || this.hands.size > 0, this.drew); this.drew = false; if (this.slow !== was) this.dirty = true;
    if (innerWidth !== this.W || innerHeight !== this.H) this.dirty = true; if (this.blank) return true; if (!go || !this.dirty && !this.live) return false; return !(this.slow && now - this.at < SLOW);
  }
  get slow() { return this.pace.level; }
  wiped() { this.blank = true; }   // الكانفاس اتمسح من برّه (main.js size): الفريم الجاي لازم يترسم
  get live() { return !calm() || this.hands.size > 0 || Math.abs(this.vy) > .01 || this.old.length > 0 || !!this.cur && this.cur.t < 1 || this.moving; }
  frame(dt, now, { room, gun = true }) {
    const W = innerWidth, H = innerHeight, fresh = this.room == null; dt = Math.min(.06, this.at && now - this.at < 200 ? (now - this.at) / 1000 : dt); this.at = now; this.dirty = this.blank = false; this.drew = true; this.drawn++;
    if (this.room !== room || W !== this.W || H !== this.H) { this.cut = fresh || W !== this.W || H !== this.H; this.room = room; this.W = W; this.H = H; this.to = spotOf(room, W, H); this.cam.aspect = W / H; this.cam.updateProjectionMatrix(); }
    const still = calm(), snap = this.cut || still, e = snap ? 1 : 1 - Math.exp(-dt * 9), T = this.to, S = this.spot ||= { cx: T.cx, cy: T.cy, w: T.w, h: T.h, floor: T.floor, roll: T.roll }; this.cut = false; let far = 0; for (const k in S) { S[k] += (T[k] - S[k]) * e; far = Math.max(far, Math.abs(T[k] - S[k]) * (k === 'roll' ? 200 : 1)); }
    this.mix += ((room === 'loadout' ? 1 : 0) - this.mix) * e; this.vis += ((gun ? 1 : 0) - this.vis) * (still ? 1 : 1 - Math.exp(-dt * 12)); this.moving = far > .4 || Math.abs(this.vis - (gun ? 1 : 0)) > .01;
    const t = this.tilt(), sh = hall.shift, u = VIEW / H, L = LIGHTS.home, M = LIGHTS.loadout, m = this.mix, lerp = (a, b) => a + (b - a) * m;
    const env = this.light(m > .5 ? 'loadout' : 'home').texture; if (this.scene.environment !== env) this.scene.environment = env;
    const X = (S.cx + sh.x * 1.5 - W / 2) * u, Y = (H / 2 - S.cy - sh.y * 1.5) * u, F = (H / 2 - S.floor - sh.y) * u; this.key.intensity = lerp(L.key, M.key); this.rim.color.lerpColors(L.rim, M.rim, m); this.rim.intensity = lerp(L.power, M.power); this.rim.position.set(X + lerp(L.at[0], M.at[0]), Y + lerp(L.at[1], M.at[1]), lerp(L.at[2], M.at[2]));
    this.turn(dt, now, still); for (const o of [...this.old]) { o.t += dt / OUT; if (o.t >= 1 || still) { this.old.splice(this.old.indexOf(o), 1); this.drop(o); } else this.pose(o, X, Y, S, u, t, true); }
    const c = this.cur; if (c) { if (c.g.parent !== c.seat) { this.drop(c); this.cur = null; } else { if (c.key !== c.u.kitKey) { this.measure(c); c.seat.add(c.g); } c.t = Math.min(1, c.t + dt / IN); this.pose(c, X, Y, S, u, t, false); c.u.hang?.update(dt); } }
    this.draw(W, H, T, S, F, now, sh);
    if (this.drawn % 40 === 0 && !this.env.loadout && c?.t === 1) this.light('loadout');   // جاهزة قبل ما شاشة السلاح تتفتح، عشان الانتقال مايقطعش
  }
  turn(dt, now, still) {
    if (this.back0) { const d = HERO - this.yaw; this.yaw += d * (1 - Math.exp(-dt * 10)); this.pitch += (PITCH - this.pitch) * (1 - Math.exp(-dt * 10)); this.zoom += (1 - this.zoom) * (1 - Math.exp(-dt * 10)); if (Math.abs(d) < .01) this.back0 = false; else this.dirty = true; return; }
    if (this.hands.size) return; this.yaw += this.vy * dt; const idle = now - this.touched > IDLE, c = Math.cos(this.yaw); this.vy += ((idle && !still ? .2 + .75 * c * c : 0) - this.vy) * (1 - Math.exp(-dt * (idle ? 1.6 : 2.4)));   // من الجنب أبطأ، ومن قدام ومن ورا أسرع
    if (now - this.touched > IDLE) { const k = still ? 1 : 1 - Math.exp(-dt * 1.8); this.pitch += (PITCH - this.pitch) * k; this.zoom += (1 - this.zoom) * k; }
  }
  pose(o, X, Y, S, u, t, leave) {
    const tq = S.roll / ROLL, w = o.w + (o.tw - o.w) * tq, h = o.h + (o.th - o.h) * tq, midY = o.mid + (o.tmid - o.mid) * tq, soft = clamp((o.len / .85) ** .42, .52, 1), k = Math.min(S.w * u * soft / w, S.h * u / h); let p = 0, yaw = 0, z = 1;
    if (leave) { const q = o.t * o.t; p = -o.dir * q * S.w * u * .62; yaw = -o.dir * q * 1.5; z = 1 - q * .96; } else if (o.t < 1) { const q = 1 - out3(o.t); p = o.dir * q * S.w * u * .5; yaw = o.dir * q * 1.3; z = 1 - q * .45; }
    const big = Math.max(.001, k * z * this.zoom * this.vis); o.rig.position.set(X + p, Y - midY * big, 0); o.rig.scale.setScalar(big); o.rig.rotation.z = UP * S.roll * Math.cos(this.yaw - HERO); o.rig.visible = this.vis > .03; o.spin.rotation.set(this.pitch + t.x * .7, this.yaw + yaw + t.y * .7, 0); o.wide = w * k * z * this.zoom / u;
  }
  draw(W, H, T, S, F, now, sh) {
    const r = this.r, U = this.U, px = r.getPixelRatio(), m = this.mix, gl = this.root, c = this.cur, live = !!c && this.vis > .03; U.uSize.value.set(W, H); U.uPx.value = px; U.uT.value = calm() ? 0 : now / 1000 % 3600; U.uFloor.value = S.floor + sh.y;
    const ring = spotOf('home', W, H).ring, pod = spotOf('loadout', W, H).pod; U.uRing.value.set(ring.x + sh.x, ring.y + sh.y, ring.r, 1 - m); U.uPod.value.set(pod.x + sh.x, pod.y + sh.y, m > .5 ? pod.a : 0, pod.b); U.uPod1.value = m; if (m > .5) U.uPod.value.z = pod.a;
    if (m <= .5) U.uPod.value.z = 0; U.uShade.value.set(S.cx + sh.x, S.floor + sh.y + (m > .5 ? 2 : 6), live ? c.wide * (.28 + .2 * Math.abs(Math.sin(this.yaw))) : 1, live ? (.35 + .4 * m) * this.vis : 0);
    if (live && this.slow < 2) { gl.scale.y = -1; gl.position.y = 2 * F; U.uAmt.value = .9 - .3 * m; U.uLen.value = H * (.3 - .14 * m); r.render(this.scene, this.cam); r.render(this.fade, this.cam); gl.scale.y = 1; gl.position.y = 0; r.clearDepth(); }
    r.render(this.back, this.cam); if (live) r.render(this.scene, this.cam);
  }
  bounds() {
    const o = this.cur; if (!o) return null; o.rig.updateWorldMatrix(true, true); const v = new THREE.Vector3(), q = { l: 1e9, r: -1e9, t: 1e9, b: -1e9 };
    for (const m of o.list) for (let i = 0, n = m.geometry.attributes.position.count; i < n; i += 3) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).project(this.cam); const x = (v.x + 1) / 2 * this.W, y = (1 - v.y) / 2 * this.H; q.l = Math.min(q.l, x); q.r = Math.max(q.r, x); q.t = Math.min(q.t, y); q.b = Math.max(q.b, y); } return q;
  }
}
