// طور التدريب: «الحدّايات»، طيارات مسيّرة بتلف حواليك في مكانك الحقيقي.
import * as THREE from 'three';
import { sfx, buzz } from './audio.js';
import { damage } from './weapons.js';
import { SOLO } from './cone.js';   // سماح الطلقة حوالين الدرون: نفس الرقم اللي العلامة بتترسم بيه (SHIP 3.3)
const R = Math.random, rnd = (a, b) => a + R() * (b - a);
const KINDS = { scout: { hp: 60, size: .34, speed: .55, dmg: 9, pts: 100, body: '#d7c3a0', wing: '#b3261a' }, heavy: { hp: 170, size: .52, speed: .32, dmg: 16, pts: 250, body: '#4b5a3c', wing: '#e2b21b' }, boss: { hp: 900, size: 1.15, speed: .22, dmg: 22, pts: 1500, body: '#26201c', wing: '#ff4b1f' } };
function wing(side) { const s = new THREE.Shape(); s.moveTo(0, .16); s.lineTo(side * .62, .34); s.lineTo(side * 1.15, .02); s.lineTo(side * .72, .04); s.lineTo(side * .5, -.2); s.lineTo(0, -.16); return new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 1 }).rotateX(-Math.PI / 2); }
const BOLT = [new THREE.IcosahedronGeometry(.17, 1), new THREE.IcosahedronGeometry(.27, 1)], BOLT_M = [new THREE.MeshBasicMaterial({ color: '#ff3a12' }), new THREE.MeshBasicMaterial({ color: '#ffb03a', transparent: true, opacity: .4, blending: THREE.AdditiveBlending })]; // طلقة الدرون: geometry ومواد مشتركة (كل طلقة كانت بتعمل 2+2 جداد ومابيتعملهمش dispose)
const WL = wing(-1), WR = wing(1), BODY = new THREE.IcosahedronGeometry(.34, 1).scale(.9, .62, 1.35), TAIL = new THREE.ConeGeometry(.2, .6, 3).rotateX(-Math.PI / 2), EYE = new THREE.SphereGeometry(.13, 14, 10), RING = new THREE.TorusGeometry(.17, .035, 6, 18);
function build(k) {
  const g = new THREE.Group(), mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: .5, metalness: .35, flatShading: true });
  const b = new THREE.Mesh(BODY, mat(k.body)), l = new THREE.Mesh(WL, mat(k.wing)), r = new THREE.Mesh(WR, l.material), t = new THREE.Mesh(TAIL, l.material);
  t.position.z = -.6; const eye = new THREE.Mesh(EYE, new THREE.MeshStandardMaterial({ color: '#300', emissive: '#ff2a12', emissiveIntensity: 1.4 })), ring = new THREE.Mesh(RING, mat('#15171a')); eye.position.z = ring.position.z = .44;
  g.add(b, l, r, t, eye, ring); g.scale.setScalar(k.size); g.userData = { l, r, eye, mats: [b.material, l.material] }; return g;
}
export class Drones {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(60, 1, .05, 80);
    this.scene.add(new THREE.HemisphereLight('#fff', '#8a6f55', 1.7)); const d = new THREE.DirectionalLight('#fff', 2.2); d.position.set(2, 5, 2); this.scene.add(d);
    this.bits = Array.from({ length: 70 }, () => { const m = new THREE.Mesh(new THREE.TetrahedronGeometry(.07), new THREE.MeshBasicMaterial({ color: '#ff8a2a', transparent: true })); m.visible = false; m.userData = { v: new THREE.Vector3(), life: 0 }; this.scene.add(m); return m; }); this.bi = 0;
    this.list = []; this.shots = [];
  }
  resize(w, h, fov = 62) { this.cam.aspect = w / h; this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
  start(on) { for (const d of this.list) this.scene.remove(d.g); for (const s of this.shots) this.scene.remove(s.g); this.list = []; this.shots = []; this.on = on; this.wave = 0; this.score = 0; this.kills = 0; this.rest = 2.5; this.blind = 0; this.run = true; }
  yaw() { const f = new THREE.Vector3(0, 0, -1).applyQuaternion(this.cam.quaternion); return Math.atan2(f.x, -f.z); }
  spawn(kind, spread) {
    const k = KINDS[kind], g = build(k), hp = Math.round(k.hp * (1 + this.wave * .05)), az = this.yaw() + rnd(-spread, spread);
    const d = { k, kind, g, hp, max: hp, az, el: rnd(.05, .45), r: 22, az1: az, el1: .2, r1: rnd(6, 10), think: 0, cool: rnd(2, 4.5), charge: 0, hurt: 0, ph: R() * 9 };
    this.list.push(d); this.scene.add(g); this.place(d); return d;
  }
  place(d) { d.g.position.set(Math.sin(d.az) * Math.cos(d.el) * d.r, Math.sin(d.el) * d.r, -Math.cos(d.az) * Math.cos(d.el) * d.r); d.g.lookAt(0, 0, 0); }
  next() {
    this.wave++; const boss = this.wave % 5 === 0, n = boss ? 2 : Math.min(9, 2 + this.wave), sp = Math.min(Math.PI * .95, .45 + this.wave * .22);
    if (boss) this.spawn('boss', .3); for (let i = 0; i < n; i++) this.spawn(this.wave > 2 && i % 3 === 2 ? 'heavy' : 'scout', sp); sfx.wave(); this.on({ t: 'wave', n: this.wave, boss });
  }
  pan(p) { const v = p.clone().applyQuaternion(this.cam.quaternion.clone().invert()); return Math.max(-1, Math.min(1, v.x / (v.length() || 1))); }
  update(dt) {
    if (!this.run) return; this.blind = Math.max(0, this.blind - dt); // جوه الدخان: مش شايفينك
    if (!this.list.length) { this.rest -= dt; if (this.rest <= 0) { this.rest = 3; this.next(); } } else this.rest = 3;
    for (const d of this.list) {
      const u = d.g.userData; d.think -= dt; d.ph += dt;
      if (d.think <= 0) { d.think = rnd(1.2, 3); d.az1 = d.az + rnd(-.6, .6); d.el1 = rnd(-.08, .55); d.r1 = d.kind === 'boss' ? rnd(8, 11) : rnd(4.5, 11); }
      const s = Math.min(1, dt * d.k.speed * 2.2); d.az += (d.az1 - d.az) * s; d.el += (d.el1 - d.el) * s; d.r += (d.r1 - d.r) * s; this.place(d); d.g.position.y += Math.sin(d.ph * 2.4) * .08; d.g.rotateZ((d.az1 - d.az) * .8);
      const f = .34 + Math.sin(d.ph * 13) * .3; u.l.rotation.z = -f; u.r.rotation.z = f; d.g.rotateX(.42);
      d.hurt = Math.max(0, d.hurt - dt); for (const m of u.mats) m.emissive.set(d.hurt > 0 ? '#ff5a2a' : '#000');
      if (this.blind) { d.charge = 0; d.cool = Math.max(d.cool, .8); u.eye.scale.setScalar(1); } else if (d.charge > 0) { d.charge -= dt; u.eye.scale.setScalar(1 + (1 - d.charge) * 1.6); if (d.charge <= 0) { u.eye.scale.setScalar(1); this.bolt(d); } }
      else if ((d.cool -= dt) <= 0) { d.cool = rnd(3.2, 6) * (d.kind === 'boss' ? .45 : 1); d.charge = 1; sfx.charge(this.pan(d.g.position)); }
    }
    for (const s of [...this.shots]) {
      s.life -= dt; s.g.position.copy(s.from).multiplyScalar(Math.max(0, s.life / s.dur)); s.g.scale.setScalar(1 + Math.sin(s.life * 30) * .15);
      if (s.life <= .06) { this.scene.remove(s.g); this.shots.splice(this.shots.indexOf(s), 1); if (!this.blind) this.on({ t: 'hurt', dmg: s.dmg, dir: this.bearing(s.from) }); }
    }
    for (const b of this.bits) if (b.visible) { const u = b.userData; u.life -= dt; u.v.y -= 3 * dt; b.position.addScaledVector(u.v, dt); b.rotation.x += dt * 9; b.material.opacity = Math.max(0, u.life); if (u.life <= 0) b.visible = false; }
  }
  // اتجاه نقطة حواليك بزاوية الشاشة: -π/2 قدامك، 0 يمين، π/2 وراك
  bearing(p) { const a = Math.atan2(p.x, -p.z) - this.yaw(); return Math.atan2(-Math.cos(a), Math.sin(a)); }
  bolt(d) { const g = new THREE.Mesh(BOLT[0], BOLT_M[0]); g.add(new THREE.Mesh(BOLT[1], BOLT_M[1])); const dur = 1.1 + d.r * .11; this.shots.push({ g, from: d.g.position.clone(), life: dur, dur, dmg: d.k.dmg }); g.position.copy(d.g.position); this.scene.add(g); sfx.bolt2(this.pan(g.position)); }
  burst(p, n, size = 1) { for (let i = 0; i < n; i++) { const b = this.bits[this.bi++ % this.bits.length]; b.visible = true; b.position.copy(p); b.scale.setScalar(size * rnd(.6, 1.7)); b.material.color.set(['#ff8a2a', '#ffd36b', '#ff3a12', '#3a3330'][i % 4]); b.userData.v.set(rnd(-1, 1), rnd(-.4, 1.2), rnd(-1, 1)).multiplyScalar(2.6 * size); b.userData.life = rnd(.5, 1); } }
  shoot(w, spread) {
    const ray = new THREE.Ray(), best = new Map(), n = w.pellets || 1; let killed = 0, hit = null;
    for (let i = 0; i < n; i++) {
      const a = R() * 6.283, s = Math.sqrt(R()) * spread; ray.direction.set(Math.cos(a) * s, Math.sin(a) * s, -1).normalize().applyQuaternion(this.cam.quaternion); let near = null, nd = 1e9, eye = false;
      for (const o of [...this.shots, ...this.list]) { const p = o.g.position, l = p.length(), off = ray.distanceToPoint(p), rad = o.k ? o.k.size * .78 + l * SOLO : .42; if (off < rad && l < nd && ray.direction.dot(p) > 0) { near = o; nd = l; eye = !!o.k && off < o.k.size * .24; } }
      if (near) { const b = best.get(near) || { n: 0, eye: false, d: nd }; b.n++; b.eye ||= eye; best.set(near, b); }
    }
    for (const [o, b] of best) {
      if (!o.k) { this.burst(o.g.position, 6, .6); this.scene.remove(o.g); this.shots.splice(this.shots.indexOf(o), 1); this.score += 25; hit ||= { zone: 'body', dmg: 25, who: o.g, at: o.g.position.clone(), size: .6 }; continue; }
      const zone = b.eye ? 'head' : 'body', dmg = damage(w, zone, b.d, b.n); hit = { zone, dmg, who: o.g, at: o.g.position.clone(), size: Math.min(1.8, o.k.size * 14 / b.d), down: this.wound(o, dmg, zone) }; if (hit.down) killed++;
    }
    if (killed && !this.list.length) this.on({ t: 'clear', n: this.wave });
    return hit && { ...hit, killed };
  }
  wound(o, dmg, zone) {
    o.hp -= dmg; o.hurt = .09;
      if (o.hp <= 0) { const boss = o.kind === 'boss'; this.burst(o.g.position, boss ? 46 : 18, boss ? 2 : 1); sfx.boom(this.pan(o.g.position)); buzz(boss ? 200 : 40); this.scene.remove(o.g); this.list.splice(this.list.indexOf(o), 1); this.kills++; const pts = Math.round(o.k.pts * (zone === 'head' ? 1.5 : 1)); this.score += pts; this.on({ t: 'down', pts, left: this.list.length, zone }); return true; } return false;
  }
  // انفجار قنبلة: الأقرب بياخد أكتر، والطلقات القريبة بتتفرقع. on(who, dmg): لكل طيارة اتصابت، عشان رقمها
  blast(p, r, dmg, on) { let n = 0, killed = 0; for (const o of [...this.list]) { const d = o.g.position.distanceTo(p); if (d < r) { n++; const k = Math.round(dmg * (1 - d / r * .7)); on?.(o.g, k); if (this.wound(o, k, 'body')) killed++; } } for (const s of [...this.shots]) if (s.g.position.distanceTo(p) < r) { this.scene.remove(s.g); this.shots.splice(this.shots.indexOf(s), 1); } if (killed && !this.list.length) this.on({ t: 'clear', n: this.wave }); return n; }
  // فلاش: الطيارة القريبة بتتلخبط وتبطّل شحن. power(d) من dazzle في gear.js
  stun(p, power, ms) { let n = 0; for (const o of this.list) { const k = power(o.g.position.distanceTo(p)); if (k <= 0) continue; n++; o.charge = 0; o.g.userData.eye.scale.setScalar(1); o.cool = Math.max(o.cool, ms / 1000 * (.5 + k)); o.think = Math.min(o.think, .1); o.hurt = .25; } return n; }
  // أقرب طيارة لاتجاه العلامة
  nearest(dir) { let b = null, ba = .35; for (const o of this.list) { const a = dir.angleTo(o.g.position); if (a < ba) { ba = a; b = o; } } return b; }
  // أقرب خطر برّه الشاشة
  threats() { const q = this.cam.quaternion.clone().invert(), o = []; for (const d of [...this.shots, ...this.list]) { const v = d.g.position.clone().applyQuaternion(q), p = d.g.position.clone().project(this.cam), seen = v.z < 0 && Math.abs(p.x) < .95 && Math.abs(p.y) < .95; if (!seen) o.push({ a: Math.atan2(v.x, v.y), hot: !d.k || d.charge > 0 }); } return o; }
  render() { this.r.render(this.scene, this.cam); }
}
