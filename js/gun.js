// السلاح اللي في إيد اللاعب: الموديل وحركاته، الارتداد، نار الماسورة، الفوارغ.
// الأساس: موديلات assets/weapons/v2 بإيديها وحركاتها (js/viewmodel). لو ماوصلتش: الموديل القديم والإيدين المرسومة بالكود.
import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { WEAPONS, SIDEARM, byId } from './weapons.js';
import { makeHands, poseHands } from './hands.js';
import { loadRig, fetchGlb } from './viewmodel/rig.js';
import { GUNS } from './viewmodel/manifest.js';
import { Scope, AXIS } from './viewmodel/scope.js';
import { Shoulder } from './viewmodel/shoulder.js';
import { VIEW, SAME, FLAT, GLOW } from './viewmodel/view.js';

const cache = {}, AIM_Z = -.57;
// ---------- الاحتياطي: الموديل القديم ----------
function loadOld(w) {
  return cache['old-' + w.id] ||= fetchGlb(`assets/weapons/${w.id}.glb`).then(g => {
    const m = g.scene; let i = 0;
    m.traverse(o => {
      if (!o.isMesh) return;
      const glass = w.scope && i === 1, c = w.paint[i] || w.paint[0]; i++;
      o.material = new THREE.MeshStandardMaterial({ color: c, metalness: glass ? .2 : .55, roughness: glass ? .08 : .42, flatShading: true, emissive: glass ? '#0b4a6b' : '#000' });
    });
    if (w.drum) {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .42, 20), new THREE.MeshStandardMaterial({ color: '#7c2f22', metalness: .5, roughness: .45, flatShading: true }));
      d.rotation.x = Math.PI / 2; d.position.set(.82, -.42, 0); m.add(d);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .46, 12), new THREE.MeshStandardMaterial({ color: '#1a1c1f', metalness: .7, roughness: .35 }));
      cap.rotation.x = Math.PI / 2; cap.position.copy(d.position); m.add(cap);
    }
    const bb = new THREE.Box3().setFromObject(m), s = w.len / (bb.max.x - bb.min.x);
    const root = new THREE.Group(); m.scale.setScalar(s); m.rotation.y = Math.PI / 2; root.add(m);
    root.userData = { w, len: w.len, muzzle: new THREE.Vector3(0, w.scope ? .42 * s : .62 * s, -bb.max.x * s), center: new THREE.Vector3(0, (bb.min.y + bb.max.y) / 2 * s, -(bb.min.x + bb.max.x) / 2 * s), port: new THREE.Vector3(.02, .5 * s, -.5 * s), joint: root, hands: makeHands(w), hand: 'hands' };
    root.add(root.userData.hands); let y = 0; const v = new THREE.Vector3(); root.updateMatrixWorld(true);
    m.traverse(o => { const p = o.isMesh && o.geometry.attributes.position; if (p) for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); y = under(y, v.z, v.y); } }); root.userData.aimY = y; return root;
  }).catch(e => { delete cache['old-' + w.id]; throw e; });
}
// ارتفاع السلاح وقت التصويب: أعلى نقطة فيه تفضل تحت العلامة بشوية، عشان مايغطيش الهدف
const under = (y, z, top) => { const d = -(z + AIM_Z); return d > .04 ? Math.min(y, -.031 * d - .007 - top) : y; };

// ---------- الموديلات الجديدة ----------
const V = a => new THREE.Vector3().fromArray(a);
function loadNew(w) {
  return cache[w.id] ||= loadRig(w.id).then(r => {
    const d = r.data, root = r.root, mixer = new THREE.AnimationMixer(root), act = {}; for (const k in r.clips) { act[k] = mixer.clipAction(r.clips[k]); if (k !== 'idle') { act[k].setLoop(THREE.LoopOnce); act[k].clampWhenFinished = true; } }
    root.userData = { w, rig: r, mixer, act, len: d.len, muzzle: V(d.muzzle), port: V(d.port), sight: V(d.sight), center: new THREE.Vector3(0, .04, (d.muzzle[2] + d.back) / 2), joint: r.part('gun'), hands: r.hands, arm: r.part('L_arm'), aimY: d.tops.reduce((y, [z, top]) => under(y, z + (VIEW[w.id]?.aim || 0), top), 0) };
    root.userData.cues = Object.fromEntries(Object.keys(act).map(k => [k, Object.entries(d.cues[k] || {}).flatMap(([n, v]) => [v].flat().map(x => [x, n])).sort((x, y) => x[0] - y[0])]));
    act.idle.timeScale = Math.min(1, r.clips.idle.duration / 3); act.idle.play(); mixer.update(0); return root; // النفَس هادي: لفّة كل 3 ثواني
  }).catch(e => { delete cache[w.id]; throw e; });
}
const tried = {}; // السلاح اللي فشل مانجرّبوش تاني غير بعد 20 ثانية
export async function loadGun(w) {
  if (GUNS[w.id] && !(tried[w.id] > performance.now())) try { return await loadNew(w); } catch (e) { console.warn('الموديل الجديد ماوصلش:', w.id, e); tried[w.id] = performance.now() + 20000; }
  return loadOld(w);
}
let last = null;
// قبل اللعب: السلاح المختار والمسدس بس. الباقي بينزل في الكاش على مهله من غير ما ياخد ذاكرة رسم
export async function preload(ids = [last || WEAPONS[0].id, SIDEARM]) {
  await Promise.all(ids.map(id => loadGun(byId[id])));
  for (const k in cache) if (byId[k] && !ids.includes(k)) cache[k].then(g => g.userData.rig?.root.traverse(o => { if (o.isSkinnedMesh && o !== g.userData.hands) for (const t of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) o.material[t]?.dispose(); })).catch(() => { }); // بترجع لوحدها لو اترسمت تاني
  if (!preload.rest) { preload.rest = true; (async () => { for (const w of WEAPONS) if (!cache[w.id] && GUNS[w.id]) await fetch(new URL('../' + GUNS[w.id].url, import.meta.url)).then(r => r.arrayBuffer()).catch(() => { }); })(); }
}

function flashTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.translate(64, 64);
  const g = x.createRadialGradient(0, 0, 2, 0, 0, 60); g.addColorStop(0, '#fff'); g.addColorStop(.25, '#ffe08a'); g.addColorStop(.6, 'rgba(255,110,20,.55)'); g.addColorStop(1, 'rgba(255,60,0,0)');
  x.fillStyle = g; x.beginPath();
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = i % 2 ? 20 : 44 + (i * 7) % 20; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  x.fill(); return new THREE.CanvasTexture(c);
}
// الإيد الساندة وهي بترمي: [وقت، x، y، z]. الحركة الكاملة (THROW في الـmanifest) ربطها موجة 3
const TOSS = [[0, 0, 0, 0], [.3, -.06, -.3, .2], [.54, -.1, .12, .04], [.7, -.06, .06, -.12], [1, 0, 0, 0]], smooth = t => t * t * (3 - 2 * t);
const DRAW = .75, HIDE = .18;
// إحساس كل سلاح (شكل بس، التوازن في weapons.js): back رجوع، up رفعة، yaw وroll هزة جنب، spring/damp سرعة الرجوع، bob ميل المشي
const FEEL = {
  kaser: { back: .07, up: .1, yaw: .016, roll: .03, spring: 190, damp: 17, bob: 1 }, dabbour: { back: .05, up: .055, yaw: .026, roll: .05, spring: 290, damp: 21, bob: .8 },
  hoga: { back: .1, up: .15, yaw: .012, roll: .03, spring: 105, damp: 13, bob: 1.1 }, saqr: { back: .12, up: .11, yaw: .008, roll: .02, spring: 80, damp: 13, bob: 1.2 },
  gabbar: { back: .06, up: .06, yaw: .032, roll: .06, spring: 220, damp: 14, bob: 1.6 }, ladgha: { back: .05, up: .17, yaw: .012, roll: .02, spring: 230, damp: 19, bob: .7 },
};
const tier = () => +(document.body.dataset.q ?? 2), SHELLS = [4, 8, 14];

export class GunView {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(60, 1, .01, 20); this.w = null; this.oncue = null; this.side = this.sv = 0; this.q = 2;
    const pm = new THREE.PMREMGenerator(renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; this.scene.environmentIntensity = .9;
    const sun = this.sun = new THREE.DirectionalLight('#fff1dc', 2.6); sun.position.set(-1.5, 2.5, 1.5); this.scene.add(sun); this.scope = new Scope(); this.scene.add(this.scope.body); this.back = new Shoulder(this.scene);
    this.hold = new THREE.Group(); this.scene.add(this.hold);
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTexture(), blending: THREE.AdditiveBlending, transparent: true, depthTest: false })); this.flash.visible = false;
    this.glow = new THREE.PointLight('#ff9a3c', 0, 1); this.scene.add(this.glow); this.lit = this.hot = 0;
    this.shells = Array.from({ length: 14 }, () => { const s = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .026, 8), new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: .9, roughness: .3 })); s.visible = false; s.userData = { v: new THREE.Vector3(), life: 0 }; this.scene.add(s); return s; });
    this.kick = 0; this.kv = 0; this.ads = 0; this.adsTo = 0; this.rel = 0; this.relT = 0; this.swap = 1; this.t = 0; this.fl = 0; this.show = null; this.si = 0; this.sway = { x: 0, y: 0 }; this.thr = this.thrT = 0;
    this.next = null; this.hideT = 0; this.now = null; this.shots = {}; this.size = [1, 1];
  }
  // 'first' أو 'shoulder' (ورا الكتف)
  get view() { return this.back.want ? 'shoulder' : 'first'; }
  set view(v) { this.back.use(v === 'shoulder'); }
  // الجودة (body.dataset.q): الخفيف من غير نور ماسورة ولا خرايط تفاصيل، وفوارغ أقل
  level(q) {
    this.q = q; for (const k in cache) cache[k].then?.(g => g.userData.rig?.root.traverse(o => { const m = o.isMesh && o.material; if (!m || !(m.userData.nrm ||= m.normalMap)) return; const n = q ? m.userData.nrm : null; if (m.normalMap !== n) { m.normalMap = n; m.needsUpdate = true; } })).catch(() => { });
  }
  // إضاءة المكان من الكاميرا (js/viewmodel/light.js)
  light(level = 1, tint = null) { this.scene.environmentIntensity = .9 * level; this.sun.intensity = 2.6 * level; if (tint) this.sun.color.setRGB(1 * tint.r, .88 * tint.g, .72 * tint.b); else this.sun.color.set('#fff1dc'); }
  // العدسة بتاعتنا شغالة؟ (الاحتياطي لأ، فالواجهة بترسم السكوب القديم)
  get lens() { return !!(this.w?.scope && this.cued); }
  resize(w, h) { this.size = [w, h]; this.scope.resize(w, h); this.cam.aspect = w / h; this.cam.fov = w < h ? 62 : 46; this.cam.updateProjectionMatrix(); }
  async set(w, showcase = false) {
    this.w = w; if (!w.side) last = w.id; const g = await loadGun(w); if (this.w !== w) return;
    // تبديل في وسط اللعب: القديم ينزل الأول وبعدين الجديد يطلع
    if (!showcase && !this.show && this.gun && this.gun !== g && this.gun.userData.act) { this.next = g; this.hideT = HIDE; this.play('hide', HIDE); this.relT = this.rel = this.thrT = this.thr = 0; } else this.mount(g, showcase);
  }
  mount(g, showcase) {
    const u = g.userData; this.next = null; this.hold.clear(); this.gun = g; this.hold.add(g); u.joint.add(this.flash); this.flash.position.copy(u.muzzle); this.swap = u.act && !showcase ? 1 : 0; this.show = showcase; this.relT = this.rel = this.thrT = this.thr = 0; this.now = null;
    u.hands.visible = !showcase; this.level(tier()); if (u.hand && showcase) u.hands.removeFromParent(); else if (u.hand) g.add(u.hands);
    if (u.act) { this.untoss(); u.mixer.stopAllAction(); u.act.idle.reset().play(); if (!showcase) this.play('draw', Math.min(DRAW, u.act.draw.getClip().duration)); u.mixer.update(0); }
  }
  // حركة لمرة واحدة فوق السكون، ومعاها أحداثها (خزنة، أجزاء)
  play(name, sec, fade = .05) {
    const u = this.gun?.userData, a = u?.act?.[name]; if (!a) return; const c = a.getClip().duration, old = this.now?.a;
    a.reset(); a.timeScale = c / (sec || c); a.setEffectiveWeight(1).play(); if (old && old !== a) old.crossFadeTo(a, fade, false); else if (!old) u.act.idle.crossFadeTo(a, fade, false);
    this.now = { a, name, t: 0, len: sec || c, ev: u.cues[name], i: 0 };
  }
  // نرجع للسكون بنعومة من أي حركة شغالة
  rest(fade = .14) { const u = this.gun?.userData, n = this.now; this.now = null; if (n) { u.act.idle.reset().setEffectiveWeight(1).play(); n.a.crossFadeTo(u.act.idle, fade, false); } }
  fire() {
    if (this.next) this.mount(this.next, false); // ضرب وهو بيبدّل: السلاح الجديد يبقى جاهز فورًا
    const w = this.w, g = this.gun; if (!g) return; const u = g.userData; this.shots[w.id] = (this.shots[w.id] || 0) + 1; this.kv += w.kick * (u.act ? 1 : 1.5); this.fl = .05; this.hot = GLOW.hold; this.sv += (Math.random() < .5 ? -1 : 1) * (6 + Math.random() * 6) * Math.min(1.4, w.kick);
    if (u.act) this.play('fire', Math.min(u.act.fire.getClip().duration, Math.max(.2, 57 / w.rpm)), .03);
    this.flash.material.rotation = Math.random() * 6.3; this.flash.scale.setScalar(.12 + .07 * w.kick + Math.random() * .06);
    const s = this.shells[this.si++ % (SHELLS[this.q] || 14)]; g.updateWorldMatrix(true, false); u.joint.updateWorldMatrix(true, false);
    s.position.copy(u.port).applyMatrix4(u.joint.matrixWorld); s.visible = true; s.userData.life = .7; s.userData.v.set(.7 + Math.random() * .4, 1 + Math.random() * .5, .1); s.rotation.set(Math.random() * 3, 0, Math.random() * 3);
  }
  // full: الخزنة فضيت خالص (سحب أجزاء). لو مابتتبعتش بنعرفها من عدد الطلقات
  reload(sec, full) {
    const w = this.w, n = this.shots[w?.id] || 0; if (this.next) this.mount(this.next, false); this.relT = this.rel = sec; if (w) this.shots[w.id] = 0;
    if (this.gun?.userData.act) this.play(full ?? n >= w.mag ? 'reloadFull' : 'reload', sec, .1);
  }
  // الموديل ده بيبعت أحداث الخزنة والأجزاء بنفسه؟ (الاحتياطي لأ، فصوته بيفضل بالتوقيت القديم)
  get cued() { return !!this.gun?.userData.act; }
  // حركة رمي القنبلة بالإيد الساندة. شكل بس، مابتوقفش ضرب ولا تعمير.
  throwing(sec = .6) { if (this.gun && !this.show) this.thrT = this.thr = sec; }
  // مكان الماسورة أو منفذ الفوارغ أو المنظار ('muzzle' | 'port' | 'sight'): x,y على الشاشة بالـCSS px، وworld قدام الكاميرا. لو cam (كاميرا aimCam) اتبعتت، world بيبقى في عالم اللعبة
  point(name = 'muzzle', cam = null) {
    const g = this.gun; if (!g) return null; const u = g.userData, p = _p.copy(u[name] || u.muzzle); this.hold.updateWorldMatrix(true, true); p.applyMatrix4(u.joint.matrixWorld); const s = _s.copy(p).project(this.cam);
    if (cam) p.applyQuaternion(cam.quaternion); return { x: (s.x + 1) / 2 * this.size[0], y: (1 - s.y) / 2 * this.size[1], world: [p.x, p.y, p.z] };
  }
  untoss() { const u = this.gun?.userData; if (u?.home) { u.arm.position.copy(u.home); u.home = null; } }
  animate(dt) {
    const u = this.gun.userData; if (!u.act) return; this.back.undo(); this.untoss(); if (this.ads > .02 && !this.show) u.act.idle.time *= 1 - this.ads; u.mixer.update(dt); const n = this.now;
    if (n && !this.show) { n.t += dt; const q = n.t / n.len; while (n.i < n.ev.length && q >= n.ev[n.i][0]) this.oncue?.(n.ev[n.i++][1], u.w.id); if (n.t >= n.len && n.name !== 'hide') this.rest(); }
    if (this.thr > 0) { const q = 1 - this.thr / this.thrT; let i = 0; while (i < TOSS.length - 2 && q > TOSS[i + 1][0]) i++; const a = TOSS[i], b = TOSS[i + 1], k = smooth(Math.min(1, (q - a[0]) / (b[0] - a[0]))); u.home = (u.keep ||= new THREE.Vector3()).copy(u.arm.position); u.arm.position.add(_p.set(a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k)); }
  }
  update(dt) {
    this.t += dt; if (this.next && (this.hideT -= dt) <= 0) this.mount(this.next, false); const g = this.gun; if (!g) return; const u = g.userData, w = u.w;
    this.ads += (this.adsTo - this.ads) * Math.min(1, dt * 14); this.swap = Math.min(1, this.swap + dt * 4);
    const f = FEEL[w.id] || FEEL.kaser, q0 = tier(); if (q0 !== this.q) this.level(q0); this.kv += (-this.kick * f.spring - this.kv * f.damp) * dt; this.kick += this.kv * dt; this.sv += (-this.side * 260 - this.sv * 20) * dt; this.side += this.sv * dt;
    if (this.show) {
      this.back.g.visible = false; this.scope.update(0, 0, 0, 1); this.hold.visible = true; const c = u.center, d = Math.max(u.act ? .6 : .75, u.len * .5 / (Math.tan(this.cam.fov * Math.PI / 360) * this.cam.aspect) * 1.12 * (this.cam.aspect > 1 ? 2 : 1));
      const land = this.cam.aspect > 1.2; this.hold.position.set(land ? Math.tan(this.cam.fov * Math.PI / 360) * d * this.cam.aspect * .5 : 0, land ? -.02 : 0, -d); this.hold.rotation.set(.12, Math.PI / 2 + .42 + Math.sin(this.t * .7) * .22, 0); g.position.set(-c.x, -c.y, -c.z); this.animate(0);
    } else {
      g.position.set(0, 0, 0);
      const z = -.62, hw = Math.tan(this.cam.fov * Math.PI / 360) * -z * this.cam.aspect, a = this.ads, k = this.kick, e = 1 - this.swap;
      this.rel = Math.max(0, this.rel - dt); this.thr = Math.max(0, this.thr - dt); const r = this.relT ? Math.sin(Math.PI * Math.min(1, this.rel / this.relT)) : 0, rr = Math.min(1, r * 1.8);
      const bob = Math.sin(this.t * 1.7) * .003 * f.bob * (1 - a), land = this.cam.aspect > 1, hip = land ? .108 : Math.min(.19, hw * .62), low = w.side && !u.act ? -.17 : w.side ? -.225 : -.25, up = land ? .06 : 0; // بالعرض: أقرب للنص عشان الزراير اليمين ماتغطيهوش
      if (u.act) {
        const { x: vx = 0, y: vy = 0, z: vz = 0, yaw: vt = 0, pitch: vp = 0, lift = .02, turn = FLAT, aim: va = 0 } = VIEW[w.id] || SAME, y = low + up + vy, aim = u.aimY;
        this.hold.position.set((hip + vx) * (1 - a) * (1 - rr * .25) + this.sway.x, y + (aim - y) * a + bob + rr * lift, z + vz * (1 - a) + k * f.back + a * (.05 + va));
        const calm = 1 - a * .65, B = this.back, rt = rr * (1 - B.w) * (1 - a); this.hold.rotation.set(k * f.up + (1 - a) * (.03 + vp) + rt * turn[0], (1 - a) * (.07 + vt) + rt * turn[1] + this.side * f.yaw * calm, rt * turn[2] + this.side * f.roll * calm); this.animate(dt);
        B.update(dt, a, land, k, w.scope); if (B.w > .002) { // ورا الكتف: السلاح قدام كتفه اليمين وماسورته رايحة لنص الشاشة
          const p = _p.copy(B.gun); p.z += k * f.back * .8; p.y += rr * .02 + (w.side ? .05 * (1 - a) : 0); const aim = _s.set(0, 0, -9).sub(p), yaw = Math.atan2(-aim.x, -aim.z), pitch = Math.atan2(aim.y, -aim.z); this.hold.position.lerp(p, B.w);
          const R = this.hold.rotation; R.x += (pitch + k * f.up * .7 - (1 - a) * .02 - R.x) * B.w; R.y += (yaw + this.side * f.yaw - R.y) * B.w;
        }
        if (w.scope) { // العين على المنظار: محوره على نص الشاشة، والجسم الكبير (scope.js) حوالين العدسة
          const q = Math.max(0, Math.min(1, (a - .55) / .3)), tan = Math.tan(this.cam.fov * Math.PI / 360); this.scope.update(dt, q, k, tan);
          const sw = this.scope.sway, m = a * a * (3 - 2 * a), P = this.hold.position; P.lerp(_p.set(-AXIS[0] + sw.x * q * .1, -AXIS[1] + sw.y * q * .1, -.3 - AXIS[2] + k * .04), m);
        }
        B.arms(g);
      } else {
        this.back.g.visible = false; 
        this.hold.position.set(hip * (1 - a) + this.sway.x, low + (Math.min(low + (w.side ? .045 : .07), u.aimY) - low) * a + bob - rr * .09 - e * e * .35, z + k * .07 + a * .05);
        this.hold.rotation.set(k * .14 + (1 - a) * .05 - rr * .35 - e * .7, (1 - a) * .13 + rr * .25, rr * .55);
        poseHands(u.hands, w, this.rel > 0 ? 1 - this.rel / this.relT : -1, this.thr > 0 ? 1 - this.thr / this.thrT : -1);
      }
      if (!w.scope || !u.act) this.scope.update(0, 0, 0, 1); this.hold.visible = !(w.scope && a > .6 && !u.act);
    }
    this.fl -= dt; this.flash.visible = this.fl > 0 && !this.show; this.shine(u, dt);
    for (const s of this.shells) if (s.visible) { const q = s.userData; q.life -= dt; q.v.y -= 5.5 * dt; s.position.addScaledVector(q.v, dt); s.rotation.x += 14 * dt; s.rotation.z += 9 * dt; if (q.life <= 0) s.visible = false; }
  }
  shine(u, dt) {
    this.hot -= dt; const on = this.hot > 0; this.lit += ((on ? 1 : 0) - this.lit) * (1 - Math.exp(-dt * (on ? GLOW.rise : GLOW.fall))); if (!on && this.lit < .02) this.lit = 0;
    this.glow.intensity = this.show || !this.q ? 0 : this.lit * (GLOW.near + GLOW.long * u.muzzle.z ** 2) * (document.body.classList.contains('calm') ? .5 : 1); if (!this.glow.intensity) return; this.glow.distance = .3 - GLOW.far * u.muzzle.z;
    u.joint.updateWorldMatrix(true, false); this.glow.position.copy(u.muzzle).applyMatrix4(u.joint.matrixWorld); this.glow.position.y += GLOW.up;
  }
  render() { this.r.clearDepth(); if (!this.show) this.scope.render(this.r, this.cam); this.r.render(this.scene, this.cam); }
}
const _p = new THREE.Vector3(), _s = new THREE.Vector3();
