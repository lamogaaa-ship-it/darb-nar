// مكان السلاح قدام العين: stand() الوقفة (واقف، تصويب، تعمير)، وبعدها jolt() بيحط الارتداد والتمايل فوقها.
// js/gun.js بيستخدمهم في اللعب، وtools/assets/soft.mjs بيرسم بيهم من غير متصفح، فالأرقام واحدة.
import { Quaternion, Vector3, Euler, Matrix4 } from 'three';
import { VIEW, SAME, FLAT } from './view.js';
const q = new Quaternion(), e = new Euler(), c = new Vector3(), v = new Vector3(), m = new Matrix4(), now = { p: new Vector3(), q: new Quaternion(), s: new Vector3() };

// a تصويب، rr تعمير (0..1)، body منظور الكتف (0..1)، hip وy مكان المسكة، aimY ارتفاع التصويب
export function stand(hold, id, { a, rr, body = 0, hip, y, aimY }) {
  const { x: vx = 0, y: vy = 0, z: vz = 0, yaw = 0, pitch = 0, lift = .02, turn = FLAT, aim = 0 } = VIEW[id] || SAME, n = 1 - a, t = rr * (1 - body) * n, low = y + vy;
  hold.position.set((hip + vx) * n * (1 - rr * .25), low + (aimY - low) * a + rr * lift, -.62 + vz * n + a * (.05 + aim));
  hold.rotation.set(n * (.03 + pitch) + t * turn[0], n * (.07 + yaw) + t * turn[1], t * turn[2]);
}
// مكان السلاح جوه موديله، من غير مكان الموديل نفسه
export function seat(root, joint, out = { p: new Vector3(), q: new Quaternion(), s: new Vector3() }) { joint.updateWorldMatrix(true, false); m.copy(root.matrixWorld).invert().multiply(joint.matrixWorld).decompose(out.p, out.q, out.s); return out; }
// حركة الضرب اللي جاية مع الموديل: keep = قد إيه منها يفضل (1 كلها). السلاح والإيدين بيتحركوا مع بعض، والأجزاء المتحركة زي ما هي
export function tame(root, joint, rest, keep) {
  root.position.set(0, 0, 0); root.quaternion.identity(); if (keep > .999) return; seat(root, joint, now);
  q.copy(rest.q).slerp(now.q, keep).multiply(now.q.invert()); root.quaternion.copy(q); root.position.copy(rest.p).lerp(now.p, keep).sub(now.p.applyQuaternion(q));
}
// R = Recoil بعد step()، S = Sway بعد update(). muzzle وcenter في مساحة السلاح، arm = بُعد مفصل الرفعة ورا المسكة
// العلامة ماتتغطّاش: مع التصويب مقدمة السلاح بتثبت وضهره هو اللي بينزل
export function jolt(hold, R, S, { a, muzzle, center, arm, ads, body = 0 }) {
  const k = 1 - a * (1 - ads), up = R.up * k, P = hold.position, rise = Math.sin(up) * arm * (1 - a) - Math.sin(up) * -muzzle.z * a;
  P.z += R.back * k * (1 - body * .2); P.y += rise;
  q.setFromEuler(e.set(up, R.yaw * k, R.roll * k)); hold.quaternion.premultiply(q);
  if (!S) return;
  // التأخير: جزء منه حوالين العين (السلاح كله بيتزحزح) والباقي حوالين المسكة (الماسورة بتجرّ وراها)
  q.setFromEuler(e.set(S.lag[0] * .4, S.lag[1] * .4, 0)); P.applyQuaternion(q); P.x += S.x; P.y += S.y;
  q.setFromEuler(e.set(S.lag[0] + S.tip, S.lag[1], S.roll)); hold.quaternion.premultiply(q);
  // زاوية الرؤية: لفّة حوالين نص السلاح نفسه، فمكانه ثابت والمنظور بيتغيّر
  c.copy(center).applyQuaternion(hold.quaternion); v.copy(P).add(c); q.setFromEuler(e.set(S.deep[0], S.deep[1], 0)); hold.quaternion.premultiply(q); P.copy(v).sub(c.applyQuaternion(q));
}
