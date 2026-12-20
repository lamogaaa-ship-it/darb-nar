// السلاح اللي في إيد اللاعب: الموديل، الارتداد، نار الماسورة، الفوارغ.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { WEAPONS } from './weapons.js';
import { makeHands, poseHands } from './hands.js';

const cache = {};
const loader = new GLTFLoader();
export function loadGun(w) {
  return cache[w.id] ||= fetchGun(`assets/weapons/${w.id}.glb`).then(g => {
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
    root.userData = { muzzle: new THREE.Vector3(0, w.scope ? .42 * s : .62 * s, -bb.max.x * s), center: new THREE.Vector3(0, (bb.min.y + bb.max.y) / 2 * s, -(bb.min.x + bb.max.x) / 2 * s), port: new THREE.Vector3(.02, .5 * s, -.5 * s) };
    root.userData.aimY = aimHeight(root); return root;
  }).catch(e => { delete cache[w.id]; throw e; });
}
// نت الموبايل بيقطع: 3 محاولات قبل ما نقول فشل
async function fetchGun(url) { for (let i = 0; ; i++) try { return await loader.loadAsync(url); } catch (e) { if (i > 1) throw e; await new Promise(r => setTimeout(r, 400 * (i + 1))); } }
function flashTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.translate(64, 64);
  const g = x.createRadialGradient(0, 0, 2, 0, 0, 60); g.addColorStop(0, '#fff'); g.addColorStop(.25, '#ffe08a'); g.addColorStop(.6, 'rgba(255,110,20,.55)'); g.addColorStop(1, 'rgba(255,60,0,0)');
  x.fillStyle = g; x.beginPath();
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = i % 2 ? 20 : 44 + (i * 7) % 20; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  x.fill(); return new THREE.CanvasTexture(c);
}
// ارتفاع السلاح وقت التصويب: أعلى نقطة فيه تفضل تحت العلامة بشوية، عشان مايغطيش الهدف
const AIM_Z = -.57;
function aimHeight(root) {
  let y = 0; const v = new THREE.Vector3(); root.updateMatrixWorld(true);
  root.traverse(o => { const p = o.isMesh && o.geometry.attributes.position; if (p) for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); const d = -(v.z + AIM_Z); if (d > .04) y = Math.min(y, -.028 * d - v.y); } }); return y;
}
export class GunView {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(60, 1, .01, 20);
    const pm = new THREE.PMREMGenerator(renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; this.scene.environmentIntensity = .9;
    const sun = new THREE.DirectionalLight('#fff1dc', 2.6); sun.position.set(-1.5, 2.5, 1.5); this.scene.add(sun);
    this.hold = new THREE.Group(); this.scene.add(this.hold);
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTexture(), blending: THREE.AdditiveBlending, transparent: true, depthTest: false })); this.flash.visible = false;
    this.glow = new THREE.PointLight('#ff9a3c', 0, 3); this.scene.add(this.glow);
    this.shells = Array.from({ length: 14 }, () => { const s = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .026, 8), new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: .9, roughness: .3 })); s.visible = false; s.userData = { v: new THREE.Vector3(), life: 0 }; this.scene.add(s); return s; });
    this.kick = 0; this.kv = 0; this.ads = 0; this.adsTo = 0; this.rel = 0; this.relT = 0; this.swap = 1; this.t = 0; this.fl = 0; this.show = null; this.si = 0; this.sway = { x: 0, y: 0 }; this.thr = this.thrT = 0;
  }
  resize(w, h) { this.cam.aspect = w / h; this.cam.fov = w < h ? 62 : 46; this.cam.updateProjectionMatrix(); }
  async set(w, showcase = false) {
    this.w = w; const g = await loadGun(w); if (this.w !== w) return;
    this.hold.clear(); this.gun = g; this.hold.add(g); g.add(this.flash); this.flash.position.copy(g.userData.muzzle); this.swap = 0; this.show = showcase; this.relT = this.rel = this.thrT = this.thr = 0;
    const h = g.userData.hands ||= makeHands(w); if (showcase) h.removeFromParent(); else g.add(h);
  }
  fire() {
    const w = this.w; if (!this.gun) return; this.kv += w.kick * 1.5; this.fl = .05;
    this.flash.material.rotation = Math.random() * 6.3; this.flash.scale.setScalar(.12 + .07 * w.kick + Math.random() * .06);
    const s = this.shells[this.si++ % this.shells.length]; this.gun.updateWorldMatrix(true, false);
    s.position.copy(this.gun.userData.port).applyMatrix4(this.gun.matrixWorld); s.visible = true; s.userData.life = .7; s.userData.v.set(.7 + Math.random() * .4, 1 + Math.random() * .5, .1); s.rotation.set(Math.random() * 3, 0, Math.random() * 3);
  }
  reload(sec) { this.relT = this.rel = sec; }
  // حركة رمي القنبلة بالإيد الساندة. شكل بس، مابتوقفش ضرب ولا تعمير.
  throwing(sec = .6) { if (this.gun && !this.show) this.thrT = this.thr = sec; }
  update(dt) {
    this.t += dt; const g = this.gun; if (!g) return;
    this.ads += (this.adsTo - this.ads) * Math.min(1, dt * 14); this.swap = Math.min(1, this.swap + dt * 4);
    this.kv += (-this.kick * 190 - this.kv * 17) * dt; this.kick += this.kv * dt;
    if (this.show) {
      const c = g.userData.center, d = Math.max(.75, this.w.len * .5 / (Math.tan(this.cam.fov * Math.PI / 360) * this.cam.aspect) * 1.12 * (this.cam.aspect > 1 ? 2 : 1));
      const land = this.cam.aspect > 1.2; this.hold.position.set(land ? Math.tan(this.cam.fov * Math.PI / 360) * d * this.cam.aspect * .5 : 0, land ? -.02 : 0, -d); this.hold.rotation.set(.12, Math.PI / 2 + .42 + Math.sin(this.t * .7) * .22, 0); g.position.set(-c.x, -c.y, -c.z);
    } else {
      g.position.set(0, 0, 0);
      const z = -.62, hw = Math.tan(this.cam.fov * Math.PI / 360) * -z * this.cam.aspect, a = this.ads, k = this.kick, e = 1 - this.swap;
      this.rel = Math.max(0, this.rel - dt); const r = this.relT ? Math.sin(Math.PI * Math.min(1, this.rel / this.relT)) : 0, rr = Math.min(1, r * 1.8);
      const bob = Math.sin(this.t * 1.7) * .003 * (1 - a);
      const hip = Math.min(.19, hw * .62), low = this.w.side ? -.17 : -.25;
      this.hold.position.set(hip * (1 - a) + this.sway.x, low + (Math.min(low + (this.w.side ? .045 : .07), g.userData.aimY) - low) * a + bob - rr * .09 - e * e * .35, z + k * .07 + a * .05);
      this.hold.rotation.set(k * .14 + (1 - a) * .05 - rr * .35 - e * .7, (1 - a) * .13 + rr * .25, rr * .55);
      this.hold.visible = !(this.w.scope && a > .6);
      this.thr = Math.max(0, this.thr - dt); poseHands(g.userData.hands, this.w, this.rel > 0 ? 1 - this.rel / this.relT : -1, this.thr > 0 ? 1 - this.thr / this.thrT : -1);
    }
    this.fl -= dt; this.flash.visible = this.fl > 0 && !this.show; this.glow.intensity = this.flash.visible ? 2.5 : 0; this.glow.position.set(0, 0, -.8);
    for (const s of this.shells) if (s.visible) { const u = s.userData; u.life -= dt; u.v.y -= 5.5 * dt; s.position.addScaledVector(u.v, dt); s.rotation.x += 14 * dt; s.rotation.z += 9 * dt; if (u.life <= 0) s.visible = false; }
  }
  render() { this.r.clearDepth(); this.r.render(this.scene, this.cam); }
}
export const preload = () => Promise.all(WEAPONS.map(loadGun));
