// لفّة الموبايل: إذن الحركة على iPhone، وتنعيم الرعشة، وتاريخ قصير عشان نعرف الموبايل اتحرك قد إيه من ساعة لقطة الكشف.
import * as THREE from 'three';
const RAD = Math.PI / 180, Z = new THREE.Vector3(0, 0, 1), TILT = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);
const LAG = 70, KEEP = 2000;   // تأخير صورة الكاميرا عن الحساس (مللي، تقريبي)، وتاريخ اللفّة المحفوظ (مللي). بالزمن مش بالعدد: موبايل حساسه 120 مرة في الثانية كان بيحفظ نص ثانية بس
const eul = new THREE.Euler(), q0 = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
export class Motion {
  constructor() { this.on = false; this.quat = new THREE.Quaternion(); this.raw = new THREE.Quaternion(); this.log = []; this.read = this.read.bind(this); }
  // لازم تتنده من جوه اللمسة نفسها قبل أي await، ده شرط Safari
  async ask() {
    if (this.asked) return true; const D = window.DeviceOrientationEvent; if (!D) return false;
    try { if (D.requestPermission && await D.requestPermission() !== 'granted') return false; } catch { return false; }
    this.asked = true; addEventListener('deviceorientation', this.read); return true;
  }
  read(e) {
    if (e.alpha == null && e.beta == null) return;
    eul.set((e.beta || 0) * RAD, (e.alpha || 0) * RAD, -(e.gamma || 0) * RAD, 'YXZ');
    this.raw.setFromEuler(eul).multiply(TILT).multiply(q0.setFromAxisAngle(Z, -(screen.orientation?.angle ?? window.orientation ?? 0) * RAD));
    if (!this.on) { this.on = true; this.quat.copy(this.raw); }
    const t = performance.now(), r = this.log.length > 1 && t - this.log[0].t > KEEP ? this.log.shift() : { q: new THREE.Quaternion() }; r.t = t; r.q.copy(this.raw); this.log.push(r);
  }
  // كل فريم: الرعشة الصغيرة بتتنعّم، واللفّة الحقيقية بتعدّي من غير تأخير
  update(dt) { if (!this.on) return; const a = this.quat.angleTo(this.raw), k = Math.min(1, .25 + a / .012); this.quat.slerp(this.raw, 1 - Math.pow(1 - Math.min(.999, k), dt * 60)); }
  at(t, out) {
    const L = this.log; let i = L.length - 1; while (i > 0 && L[i].t > t) i--; const a = L[i], b = L[i + 1]; out.copy(a.q);
    if (b && t > a.t) out.slerp(b.q, (t - a.t) / (b.t - a.t)); return out;
  }
  // اتجاه نص الشاشة وقت to (دلوقتي لو مش متحدد) بالنسبة لكادر لقطة اتاخدت وقت t
  drift(t, to = performance.now()) { if (!this.on || this.log.length < 2) return null; this.at(t - LAG, qa); this.at(to - LAG, qb); return new THREE.Vector3(0, 0, -1).applyQuaternion(qa.invert().multiply(qb)); }
}
