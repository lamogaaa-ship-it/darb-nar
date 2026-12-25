// منظور ورا الكتف: جسم اللاعب شمال الشاشة، ودراعاته من كتافه للسلاح (IK بعضمتين فوق حركات السلاح نفسها).
import * as THREE from 'three';
import { loadBody } from './rig.js';
import { VIEW } from './view.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// مكان أسفل الرقبة قدام الكاميرا [عرض، طول]، وهو ماشي وهو مصوّب
const AT = { land: { hip: [-.4, -.3, -1.2], ads: [-.42, -.28, -1.08] }, port: { hip: [-.2, -.4, -1.45], ads: [-.2, -.36, -1.25] } };
const TURN = -.5;                              // الجسم ملفوف يمين: الكتف الشمال قدام
const GRIP = { hip: [.24, -.15, -.3], ads: [.25, -.015, -.3] };  // مسكة السلاح من أسفل الرقبة
const JOINT = { L: [-.178, -.072, .0], R: [.178, -.072, .0] }, POLE = { L: V(-.5, -1, .1), R: V(.3, -1, .3) };
const SOAK = .85;                              // قد إيه الكتف بيفضل مكانه لما السلاح يتهز
// عضم الدراعين مرة واحدة وقت التحميل
export const armsOf = root => ['L', 'R'].map(s => [s, ['arm', 'elbow', 'wrist'].map(n => root.getObjectByName(`${s}_${n}`))]).filter(([, b]) => b.every(Boolean));
export class Shoulder {
  constructor(scene) { this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.k = 0; this.want = false; this.hold = []; this.n = this.w = 0; this.at = V(); this.gun = V(); this.t = 0; this.lean = 0; this.aim = 0; }
  // بيرجّع false لو الجسم مانزلش، فاللعب بيفضل بالمنظور الأول
  async use(on) { this.want = on; if (on && !this.body) try { this.body = await loadBody(); this.g.add(this.body); } catch { this.want = false; } return this.want === on; }
  // مفصل كتفه الشمال قدام الكاميرا
  left() { return this.g.localToWorld(_l.fromArray(JOINT.L)); }
  get on() { return this.k > .002; }
  update(dt, ads, land, kick, scoped) {
    this.aim = land ? ads : 0;
    const to = this.want && this.body ? 1 : 0; this.k += (to - this.k) * Math.min(1, dt * 9); if (Math.abs(to - this.k) < .002) this.k = to;
    const k = this.w = this.k * (scoped ? 1 - Math.min(1, ads * 1.6) : 1); this.g.visible = k > .002; if (!this.g.visible) return; this.t += dt;
    const P = AT[land ? 'land' : 'port'], mix = (a, b, i) => a[i] + (b[i] - a[i]) * ads, breathe = Math.sin(this.t * 1.7) * .004 * (1 - ads * .7);
    this.at.set(mix(P.hip, P.ads, 0), mix(P.hip, P.ads, 1) + breathe, mix(P.hip, P.ads, 2) + kick * .018); this.gun.set(...[0, 1, 2].map(i => mix(GRIP.hip, GRIP.ads, i))).add(this.at);
    this.g.position.copy(this.at); this.g.position.y -= (1 - k) * .9; this.g.position.x -= (1 - k) * .25; this.g.rotation.set(-.05 - ads * .07 - kick * .03, TURN, 0); this.g.updateMatrixWorld(true);
  }
  // بعد حركة السلاح: الكتف على الجسم والكوع بينهم، والرسغ مكانه بالظبط.
  // still = من مكان السلاح بعد الهزّة لمكانه قبلها: في المنظور الأول الكتف بيفضل ثابت معاه، فالكوع هو اللي بيتني
  arms(root, still = null) {
    const k = this.w > .002 ? this.w : 0, B = root.userData.bones, G = root.userData, out = G.axis ? null : VIEW[G.w?.id]?.arms, a = out ? this.aim * (1 - k) : 0; if (!B || !k && !still) return; root.updateWorldMatrix(true, true);
    for (const [s, b] of B) {
      const [A, E, W, S, D, N, pole, t] = _v, [qa, qe, qw] = _qs; for (let i = 0; i < 3; i++) { const h = this.hold[this.n++] ||= [null, V(), new THREE.Quaternion()], o = b[i]; h[0] = o; h[1].copy(o.position); h[2].copy(o.quaternion); _v[i].setFromMatrixPosition(o.matrixWorld); o.getWorldQuaternion(_qs[i]); }
      S.copy(A); if (still) S.lerp(t.copy(A).applyMatrix4(still), SOAK); if (k) S.lerp(this.g.localToWorld(t.fromArray(JOINT[s])), k); if (a) S.addScaledVector(t.fromArray(out[s]), a); // التصويب: الدراعات مضمومة تحت السلاح (view.js arms)
      let l1 = A.distanceTo(E), l2 = E.distanceTo(W); const d = D.copy(W).sub(S).length(); D.divideScalar(d); const r = Math.max(1, d / ((l1 + l2) * .985)); l1 *= r; l2 *= r;
      const x = Math.min(l1, Math.max(-l1, (l1 * l1 - l2 * l2 + d * d) / (2 * d))), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); pole.copy(E).sub(S).lerp(POLE[s], k); if (a) pole.normalize().lerp(t.set(out[s][3], out[s][4], 0).normalize(), a); pole.addScaledVector(D, -pole.dot(D)).normalize();
      N.copy(S).addScaledVector(D, x).addScaledVector(pole, h);
      qa.premultiply(_q.setFromUnitVectors(t.copy(E).sub(A).normalize(), D.copy(N).sub(S).normalize())); qe.premultiply(_q.setFromUnitVectors(t.copy(W).sub(E).normalize(), D.copy(W).sub(N).normalize()));
      put(b[0], S, qa); put(b[1], N, qe); put(b[2], W, qw);
    }
  }
  // قبل الحركة اللي بعدها: كل عضمة ترجع زي ما الحركة سابتها
  undo() { for (let i = 0; i < this.n; i++) { const [o, p, q] = this.hold[i]; o.position.copy(p); o.quaternion.copy(q); } this.n = 0; }
}
const _l = V(), _v = Array.from({ length: 8 }, () => V()), _qs = [0, 1, 2].map(() => new THREE.Quaternion()), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _pq = new THREE.Quaternion();
function put(o, p, q) { const P = o.parent; o.position.copy(p).applyMatrix4(_m.copy(P.matrixWorld).invert()); o.quaternion.copy(P.getWorldQuaternion(_pq).invert().multiply(q)); o.updateMatrixWorld(true); }
