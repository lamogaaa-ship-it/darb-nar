// مكان السلاح قدام العين: stand() الوقفة (واقف، تصويب، تعمير)، وبعدها jolt() بيحط الارتداد والتمايل فوقها.
// js/gun.js بيستخدمهم في اللعب، وtools/assets/soft.mjs بيرسم بيهم من غير متصفح، فالأرقام واحدة.
import { Quaternion, Vector3, Euler, Matrix4 } from 'three';
import { VIEW, SAME, FLAT, HIP } from './view.js';
const q = new Quaternion(), e = new Euler(), c = new Vector3(), v = new Vector3(), m = new Matrix4(), now = { p: new Vector3(), q: new Quaternion(), s: new Vector3() };

// مرحلة التعمير: 0 البداية، 1 الخزنة القديمة خرجت، 2 الجديدة دخلت، 3 النهاية. q من 0 لـ1
// الشوتجن بيلقّم خرطوشتين فـmagIn عنده مصفوفة: أول واحدة = 1 وآخر واحدة = 2
export const phase = (q, { magOut, magIn = .7 } = {}) => { const many = Array.isArray(magIn), a = magOut ?? (many ? magIn[0] : .3), b = many ? magIn.at(-1) : magIn; return q < a ? q / a : q < b ? 1 + (q - a) / (b - a) : 2 + (q - b) / (1 - b); };
const row = [0, 0, 0, 0, 0, 0];
// مسار بمراحل: [مرحلة، رفعة، pitch، yaw، roll، x، z]. x وz (متر) زيادة على مكان الورك، ولو مش مكتوبين 0
function along(path, ph) { let i = 0; while (i < path.length - 2 && ph > path[i + 1][0]) i++; const a = path[i], b = path[i + 1], x = Math.max(0, Math.min(1, (ph - a[0]) / (b[0] - a[0]))), k = x * x * (3 - 2 * x); for (let j = 0; j < 6; j++) { const p = a[j + 1] || 0; row[j] = p + ((b[j + 1] || 0) - p) * k; } return row; }
// مكان الورك الأساسي (view.js HIP): land بالعرض، hw نص عرض الشاشة عند بُعد المسكة (للطول بس)
export function base(land, hw = 1) { const B = HIP[land ? 'land' : 'port']; return land ? B : (Object.assign(PORT, B).x = Math.min(B.x, hw * B.fit), PORT); }
const PORT = {};
// بالطول: الفرق بتاع السلاح ممكن يتبدّل بـport جوه سطره (view.js)، مرة واحدة لكل سلاح
const PV = {}, portOf = id => PV[id] ||= VIEW[id] && { ...VIEW[id], path: undefined, aim: 0, ...VIEW[id].port }; // المسار وبُعد التصويب بالعرض بس، وبالطول lift وturn
// a تصويب، rr تعمير (0..1) وph مرحلته، body منظور الكتف (0..1)، land بالعرض، hw للطول. aim = [x, y] مكان المسكة في التصويب (نقطة المنظار على نص الشاشة)
// dt (ثانية) بيشغّل تنعيم قطع التعمير (settle)، ومن غيره الوقفة محسوبة لوحدها
export function stand(hold, id, { a, rr, ph = 0, body = 0, land = true, hw = 1, aim = FLAT, dt = null }) {
  const B = base(land, hw), { x: vx = 0, y: vy = 0, z: vz = 0, yaw = 0, pitch = 0, lift = B.lift, turn = B.turn, path, aim: near = 0 } = (land ? VIEW[id] : portOf(id)) || SAME, n = 1 - a, t = rr * (1 - body) * n, low = B.y + vy, W = path && rr ? along(path, ph) : null, [tx, ty, tz] = W ? [W[1], W[2], W[3]] : turn;
  const s = W ? rr * (1 - body) * n : 0; // المسار: x وz من عنده، ومن غير out
  hold.position.set((B.x + vx) * n * (W ? 1 : 1 + rr * B.out) + (W ? W[4] * s : 0) + aim[0] * a, low + (aim[1] - low) * a + rr * (W ? W[0] * (1 - body) + .02 * body : lift), B.z + vz * n + (W ? W[5] * s : 0) + a * (.05 + near));
  hold.rotation.set(n * (B.pitch + pitch) + t * tx, n * (B.yaw + yaw) + t * ty, n * B.roll + t * tz);
  if (dt !== null) settle(hold, id, dt, rr, ph, land, (B.x + vx) * n + aim[0] * a, low + (aim[1] - low) * a, B.z + vz * n + a * (.05 + near), n * (B.pitch + pitch), n * (B.yaw + yaw), n * B.roll);
}
// التعمير اتقطع في نصّه (تبديل سلاح): rr بينزل لصفر، أو المرحلة بترجع لورا، في فريم واحد. بدل ما السلاح ينط، الفرق عن وقفة الورك بيتسحب في BACK ثانية.
// الست أرقام الأخيرة = الوقفة من غير تعمير. تعمير من غير قطع مابيتغيّرش خالص، وسلاح جديد أو سحب من وقفة الورك بيبدأوا نضاف
const BACK = .32, HOP = 6; // HOP: أسرع تغيّر طبيعي لـrr في الثانية (أقصر تعمير 1.1 ث = 5.1)
function settle(hold, id, dt, rr, ph, land, ...rest) {
  const L = hold.userData.settle ||= { id: null, land, rr: 0, ph: 0, t: BACK, was: [0, 0, 0, 0, 0, 0], gap: [0, 0, 0, 0, 0, 0] }, P = hold.position, R = hold.rotation;
  if (L.id !== id || L.land !== land) { L.id = id; L.land = land; L.t = BACK; L.rr = 0; L.was.fill(0); }
  const d = _d; d[0] = P.x - rest[0]; d[1] = P.y - rest[1]; d[2] = P.z - rest[2]; d[3] = R.x - rest[3]; d[4] = R.y - rest[4]; d[5] = R.z - rest[5];
  if (Math.abs(L.rr - rr) > dt * HOP && (L.rr > 0 || L.t < BACK) || rr && ph < L.ph - .05) { L.t = 0; for (let i = 0; i < 6; i++) L.gap[i] = L.was[i] - d[i]; }
  if (L.t < BACK) { L.t = Math.min(BACK, L.t + dt); const x = L.t / BACK, k = 1 - x * x * (3 - 2 * x), g = L.gap; for (let i = 0; i < 6; i++) d[i] += g[i] * k; P.x += g[0] * k; P.y += g[1] * k; P.z += g[2] * k; R.set(R.x + g[3] * k, R.y + g[4] * k, R.z + g[5] * k); }
  for (let i = 0; i < 6; i++) L.was[i] = d[i]; L.rr = rr; L.ph = ph;
}
const _d = [0, 0, 0, 0, 0, 0];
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
