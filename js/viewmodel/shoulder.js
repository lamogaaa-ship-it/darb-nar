// منظور ورا الكتف: جسم اللاعب شمال الشاشة، ودراعاته من كتافه للسلاح (IK بعضمتين فوق حركات السلاح نفسها).
import * as THREE from 'three';
import { loadBody } from './rig.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// مكان أسفل الرقبة قدام الكاميرا [عرض، طول]، وهو ماشي وهو مصوّب
const AT = { land: { hip: [-.4, -.3, -1.2], ads: [-.42, -.28, -1.08] }, port: { hip: [-.2, -.4, -1.45], ads: [-.2, -.36, -1.25] } };
const TURN = -.5;                              // الجسم ملفوف يمين: الكتف الشمال قدام
const GRIP = { hip: [.24, -.15, -.3], ads: [.25, -.015, -.3] };  // مسكة السلاح من أسفل الرقبة
const JOINT = { L: [-.178, -.072, .0], R: [.178, -.072, .0] }, POLE = { L: V(-.5, -1, .1), R: V(.3, -1, .3) };
export class Shoulder {
  constructor(scene) { this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.k = 0; this.want = false; this.save = []; this.at = V(); this.gun = V(); this.t = 0; this.lean = 0; }
  // بيرجّع false لو الجسم مانزلش، فاللعب بيفضل بالمنظور الأول
  async use(on) { this.want = on; if (on && !this.body) try { this.body = await loadBody(); this.g.add(this.body); } catch { this.want = false; } return this.want === on; }
  get on() { return this.k > .002; }
  update(dt, ads, land, kick, scoped) {
    const to = this.want && this.body ? 1 : 0; this.k += (to - this.k) * Math.min(1, dt * 9); if (Math.abs(to - this.k) < .002) this.k = to;
    const k = this.w = this.k * (scoped ? 1 - Math.min(1, ads * 1.6) : 1); this.g.visible = k > .002; if (!this.g.visible) return; this.t += dt;
    const P = AT[land ? 'land' : 'port'], mix = (a, b, i) => a[i] + (b[i] - a[i]) * ads, breathe = Math.sin(this.t * 1.7) * .004 * (1 - ads * .7);
    this.at.set(mix(P.hip, P.ads, 0), mix(P.hip, P.ads, 1) + breathe, mix(P.hip, P.ads, 2) + kick * .018); this.gun.set(...[0, 1, 2].map(i => mix(GRIP.hip, GRIP.ads, i))).add(this.at);
    this.g.position.copy(this.at); this.g.position.y -= (1 - k) * .9; this.g.position.x -= (1 - k) * .25; this.g.rotation.set(-.05 - ads * .07 - kick * .03, TURN, 0); this.g.updateMatrixWorld(true);
  }
  // بعد حركة السلاح: الكتف على الجسم والكوع بينهم، والرسغ مكانه بالظبط
  arms(root) {
    if (!this.w || this.w < .002) return; root.updateWorldMatrix(true, true);
    for (const s of ['L', 'R']) {
      const b = ['arm', 'elbow', 'wrist'].map(n => root.getObjectByName(`${s}_${n}`)); if (!b[2]) return; for (const o of b) this.save.push([o, o.position.clone(), o.quaternion.clone()]);
      const [A, E, W] = b.map(o => V().setFromMatrixPosition(o.matrixWorld)), [qa, qe, qw] = b.map(o => o.getWorldQuaternion(new THREE.Quaternion())), S = this.g.localToWorld(V(...JOINT[s])); S.lerpVectors(A, S, this.w);
      let l1 = A.distanceTo(E), l2 = E.distanceTo(W); const D = W.clone().sub(S), d = D.length(); D.divideScalar(d); const r = Math.max(1, d / ((l1 + l2) * .985)); l1 *= r; l2 *= r;
      const x = Math.min(l1, Math.max(-l1, (l1 * l1 - l2 * l2 + d * d) / (2 * d))), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), pole = E.clone().sub(S).lerp(POLE[s], this.w); pole.addScaledVector(D, -pole.dot(D)).normalize();
      const N = S.clone().addScaledVector(D, x).addScaledVector(pole, h);
      qa.premultiply(_q.setFromUnitVectors(E.clone().sub(A).normalize(), N.clone().sub(S).normalize())); qe.premultiply(_q.setFromUnitVectors(W.clone().sub(E).normalize(), W.clone().sub(N).normalize()));
      put(b[0], S, qa); put(b[1], N, qe); put(b[2], W, qw);
    }
  }
  // قبل الحركة اللي بعدها: كل عضمة ترجع زي ما الحركة سابتها
  undo() { for (const [o, p, q] of this.save) { o.position.copy(p); o.quaternion.copy(q); } this.save.length = 0; }
}
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _pq = new THREE.Quaternion();
function put(o, p, q) { const P = o.parent; o.position.copy(p).applyMatrix4(_m.copy(P.matrixWorld).invert()); o.quaternion.copy(P.getWorldQuaternion(_pq).invert().multiply(q)); o.updateMatrixWorld(true); }
