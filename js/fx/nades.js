// مؤثرات فوق صورة الكاميرا: قنبلة طايرة، انفجار، وسحابة دخان. كله متولّد بالكود.
import * as THREE from 'three';
import { FRAG } from '../gear.js';
const rnd = (a, b) => a + Math.random() * (b - a);
function puffTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, d = Math.random() * 30, r = rnd(14, 32), px = 64 + Math.cos(a) * d, py = 64 + Math.sin(a) * d, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  return new THREE.CanvasTexture(c);
}
export class Nades {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(60, 1, .05, 80); this.scene.add(new THREE.HemisphereLight('#fff', '#7a6450', 2.4));
    const map = puffTexture(); this.puffs = Array.from({ length: 64 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false })); s.visible = false; s.userData = { v: new THREE.Vector3(), life: 0 }; this.scene.add(s); return s; }); this.pi = 0;
    this.bits = Array.from({ length: 28 }, () => { const m = new THREE.Mesh(new THREE.TetrahedronGeometry(.06), new THREE.MeshBasicMaterial({ color: '#2a211b' })); m.visible = false; m.userData = { v: new THREE.Vector3(), life: 0 }; this.scene.add(m); return m; });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40), new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, side: THREE.DoubleSide, depthWrite: false })); this.ring.rotation.x = -Math.PI / 2; this.ring.visible = false; this.scene.add(this.ring);
    this.nades = []; this.clouds = new Map();
  }
  resize(w, h, fov) { this.cam.aspect = w / h; this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
  get busy() { return this.nades.length || this.clouds.size || this.ring.visible || this.puffs.some(p => p.visible); }
  clear() { for (const n of this.nades) this.scene.remove(n.g); for (const c of this.clouds.values()) this.scene.remove(c.g); this.nades = []; this.clouds.clear(); this.ring.visible = false; for (const p of [...this.puffs, ...this.bits]) p.visible = false; }
  // بترمي من جنب الكاميرا لحد to، وتنادي land لما توصل
  toss(to, smoke, land) {
    const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: smoke ? '#5d6b73' : '#4a5230', roughness: .6, metalness: .3, flatShading: true });
    g.add(new THREE.Mesh(smoke ? new THREE.CylinderGeometry(.045, .045, .15, 10) : new THREE.IcosahedronGeometry(.07, 1), m)); const band = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .025, 10), new THREE.MeshStandardMaterial({ color: '#ff5a1f', flatShading: true })); band.position.y = smoke ? .03 : .06; g.add(band); g.scale.setScalar(1.6);
    const from = new THREE.Vector3(-.18, -.28, -.45).applyQuaternion(this.cam.quaternion); g.position.copy(from); this.scene.add(g); this.nades.push({ g, from, to: to.clone(), t: 0, land, spin: rnd(6, 11) });
  }
  puff(p, o) { const s = this.puffs[this.pi++ % this.puffs.length], u = s.userData; s.visible = true; s.position.copy(p); s.material.color.set(o.color); s.material.blending = o.hot ? THREE.AdditiveBlending : THREE.NormalBlending; s.material.rotation = rnd(0, 6); u.v.copy(o.v); u.life = u.max = o.life; u.s0 = o.s0; u.s1 = o.s1; u.a = o.a ?? 1; }
  // القريب بيترسم أصغر وأخف عشان مايبيّضش الشاشة
  explode(p) {
    const z = Math.max(.28, Math.min(1, p.length() / 7)), v = new THREE.Vector3(); for (let i = 0; i < 14; i++) { v.set(rnd(-1, 1), rnd(-.1, 1.3), rnd(-1, 1)).multiplyScalar(2.4 * z); this.puff(p, { color: i % 3 ? '#ff7a1f' : '#ffc46a', hot: i % 2 > 0, v, life: rnd(.3, .6), s0: .7 * z, s1: 2.6 * z, a: .4 + .5 * z }); }
    for (let i = 0; i < 16; i++) { v.set(rnd(-1, 1), rnd(.1, 1.1), rnd(-1, 1)).multiplyScalar(1.3 * z); this.puff(p, { color: i % 2 ? '#5a5049' : '#2f2925', v, life: rnd(1.1, 2.2), s0: .5 * z, s1: rnd(2, 3.6) * z, a: .7 }); }
    for (const b of this.bits) { b.visible = true; b.position.copy(p); b.scale.setScalar(rnd(.6, 1.8) * z); b.userData.v.set(rnd(-1, 1), rnd(.2, 1.5), rnd(-1, 1)).multiplyScalar(5 * z); b.userData.life = rnd(.6, 1.1); }
    this.ring.visible = true; this.ring.position.copy(p); this.ringT = 0;
  }
  // سحابة ماشية مع لاعب: place بتتنده كل ما الكاميرا تشوفه
  cloud(id, ms) {
    this.uncloud(id); const g = new THREE.Group(); g.visible = false; for (let i = 0; i < 12; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.puffs[0].material.map, transparent: true, depthWrite: false, color: i % 3 ? '#c9cdd0' : '#9fa5a9' })); s.userData = { x: rnd(-.55, .55), y: -1 + i / 11 * 2, z: rnd(-.3, .5), ph: rnd(0, 6), s: rnd(1.5, 2.2) }; g.add(s); }
    this.scene.add(g); this.clouds.set(id, { g, left: ms / 1000, age: 0 });
  }
  uncloud(id) { const c = this.clouds.get(id); if (c) c.left = Math.min(c.left, .4); }
  place(id, p) { const c = this.clouds.get(id); if (!c) return; if (!c.g.visible) { c.g.visible = true; c.g.position.copy(p); } c.to = p.clone(); }
  update(dt) {
    for (const n of [...this.nades]) { n.t += dt / FRAG.fuse; const t = Math.min(1, n.t); n.g.position.lerpVectors(n.from, n.to, t); n.g.position.y += 4 * .22 * n.from.distanceTo(n.to) * t * (1 - t); n.g.rotation.x += n.spin * dt; n.g.rotation.z += n.spin * .6 * dt; if (t >= 1) { this.scene.remove(n.g); this.nades.splice(this.nades.indexOf(n), 1); n.land(n.to); } }
    for (const s of this.puffs) if (s.visible) { const u = s.userData; u.life -= dt; if (u.life <= 0) { s.visible = false; continue; } const k = 1 - u.life / u.max; s.position.addScaledVector(u.v, dt); u.v.multiplyScalar(1 - 2.2 * dt); s.scale.setScalar(u.s0 + (u.s1 - u.s0) * Math.sqrt(k)); s.material.opacity = u.a * Math.min(1, (1 - k) * 1.8); }
    for (const b of this.bits) if (b.visible) { const u = b.userData; u.life -= dt; u.v.y -= 9 * dt; b.position.addScaledVector(u.v, dt); b.rotation.x += 12 * dt; if (u.life <= 0) b.visible = false; }
    if (this.ring.visible) { this.ringT += dt * 2.4; this.ring.scale.setScalar(.3 + this.ringT * FRAG.r); this.ring.material.opacity = Math.max(0, .8 - this.ringT * .8); if (this.ringT >= 1) this.ring.visible = false; }
    for (const [id, c] of this.clouds) { c.left -= dt; c.age += dt; if (c.left <= 0) { this.scene.remove(c.g); c.g.children.forEach(s => s.material.dispose()); this.clouds.delete(id); continue; } if (c.to) c.g.position.lerp(c.to, Math.min(1, dt * 8)); const a = Math.min(1, c.age * 2.5, c.left * 2); for (const s of c.g.children) { const u = s.userData; s.position.set(u.x + Math.sin(c.age * .7 + u.ph) * .18, u.y + Math.cos(c.age * .5 + u.ph) * .12, u.z); s.scale.setScalar(u.s * (.5 + .5 * a)); s.material.rotation = u.ph + c.age * .15; s.material.opacity = .85 * a; } }
  }
  render() { this.r.render(this.scene, this.cam); }
}
