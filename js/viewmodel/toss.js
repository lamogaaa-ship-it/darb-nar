// القنبلة في الإيد الشمال: تطلع مع السحب، الحلقة تتشدّ بالصباع الكبير، ومع الرمية الإيد تتفرد والذراع يطير. شكل بس.
// وقت خروج القنبلة مش من هنا: fx.toss بيطلّعها لحظة رفع الصباع زي ما هو، والإيد بتلحقها.
// حساب بس (three من غير رسم): js/gun.js بيستخدمه في اللعب، وtools/assets/soft.mjs بيرسم بيه من غير متصفح. كل حاجة محجوزة مرة واحدة، ومفيش كائنات جديدة كل فريم.
import { Group, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { NADE } from './manifest-nade.js';
export const KINDS = ['frag', 'smoke', 'flash'], FINGERS = ['thumb', 'point', 'middle', 'ring', 'pink'].flatMap(f => [1, 2, 3].map(i => f + i));
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), clamp = x => x < 0 ? 0 : x > 1 ? 1 : x, ease = x => { x = clamp(x); return x * x * (3 - 2 * x); }, out = x => 1 - (1 - clamp(x)) ** 3;
// ثواني. السحب: الإيد تسيب السلاح، تطلع بالقنبلة، والحلقة تتشدّ. الإلغاء: تنزل وترجع للسلاح
export const TIME = { reach: .17, rise: .23, pull: .22, snap: .5, back: .17, home: .22 };
// الرمية كسر من مدتها (gun.throwing): تتفرد، تستنى، تنزل، وترجع للسلاح
const FLING = { out: .15, stay: .32, down: .64 };
// الأماكن قدام العين بالمتر (بالعرض): n نص القنبلة، f اتجاه الصوابع، p اتجاه الكف، open فتحة الصوابع
const at = (n, f, p, open = 0) => { const y = V(...f).normalize(), x = V(...p).addScaledVector(y, -V(...p).dot(y)).normalize().negate(), z = x.clone().cross(y); return { n: V(...n), q: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z)), open }; };
export const POSE = { belt: at([-.3, -.44, -.3], [.25, .5, -.85], [.9, 0, .2]), hold: at([-.165, -.085, -.42], [.7, .35, -.45], [.5, -.2, .8]), front: at([-.15, -.03, -.64], [.16, .3, -.94], [.4, -.75, -.5], 1) };
const CHEST = V(-.17, -.27, .05), POLE = V(-.65, -1, .2).normalize(), TWIST = { twista: .36, twistb: .78 }, HOLD = V(...NADE.hold).add(V(0, 0, -.013)), REST = new Quaternion(...NADE.rest);
// القنبلة جوه الكف: راسها ناحية الصباع الكبير وذراعها تحت الكف
const SEAT = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(V(0, 1, 0), V(0, 0, -1), V(-1, 0, 0))).multiply(new Quaternion().setFromAxisAngle(V(0, 1, 0), -.5)).multiply(new Quaternion().setFromAxisAngle(V(1, 0, 0), .18));
const ROOTS = FINGERS.map(n => V(...NADE.pos[n.slice(0, -1)][n.at(-1) - 1])), SHUT = FINGERS.map(n => new Quaternion(...NADE.shut[n.slice(0, -1)][n.at(-1) - 1])), OPEN = FINGERS.map(n => new Quaternion(...NADE.open[n.slice(0, -1)][n.at(-1) - 1]));
const FLICK = [new Quaternion().setFromAxisAngle(V(0, 0, 1), -.55), new Quaternion().setFromAxisAngle(V(0, 0, 1), .5), new Quaternion().setFromAxisAngle(V(0, 0, 1), .45)];
// عضم الدراع الشمال مرة واحدة وقت التحميل، ومعاه مكان نحفظ فيه اللي الحركة سابته
export function leftArm(root) { const get = n => root.getObjectByName('L_' + n), b = ['arm', 'elbow', 'wrist', ...Object.keys(TWIST), ...FINGERS].map(get); return b.every(Boolean) ? { b, p: b.map(() => V()), q: b.map(() => new Quaternion()), on: false } : null; }

export class Toss {
  constructor(scene) {
    this.g = new Group(); this.g.visible = false; this.g.matrixAutoUpdate = false; this.parts = null; scene?.add(this.g); this.fly = ['ring', 'lever'].map(name => ({ name, o: new Object3D(), v: V(), w: V(), life: 0 })); if (scene) for (const f of this.fly) { f.o.visible = false; scene.add(f.o); }
    this.onevent = null; this.cur = { n: V(), q: new Quaternion(), open: 0 }; this.from = { n: V(), q: new Quaternion(), open: 0 }; this.point = V(); this.side = 1; this.reset();
  }
  reset() { this.state = ''; this.t = this.k = this.k0 = this.len = 0; this.kind = 'frag'; this.has = this.pulled = false; this.thumb = 0; this.g.visible = false; for (const f of this.fly) { f.life = 0; f.o.visible = false; } }
  // model: مجموعة فيها body وfuse وlever وring وsmoke وflash (js/viewmodel/rig.js)
  use(model) { this.parts = {}; for (const o of [...model.children]) { this.parts[o.name] = o; this.g.add(o); } for (const f of this.fly) { const p = this.parts[f.name]; f.home = p.position.clone(); const m = p.clone(); m.position.set(0, 0, 0); m.visible = true; f.o.add(m); } this.dress(); }
  dress() { const P = this.parts; if (!P) return; P.body.visible = this.kind === 'frag'; P.smoke.visible = this.kind === 'smoke'; P.flash.visible = this.kind === 'flash'; P.ring.visible = !this.pulled; P.lever.visible = P.fuse.visible = true; }
  get on() { return this.k > .001 || this.state !== ''; }
  // مكان القنبلة في الكف قدام العين، أو null لو مش في إيده
  get held() { return this.has && this.state === 'ready' && this.t > TIME.reach + TIME.rise * .6 ? this.point : null; }
  start(s, len = 0) { this.state = s; this.t = 0; this.k0 = this.k; this.len = len; const { cur, from } = this; from.n.copy(cur.n); from.q.copy(cur.q); from.open = cur.open; }
  say(e) { this.onevent?.(e, this.kind); }
  // رفع الصباع: القنبلة خرجت خلاص. لو الحلقة لسه ماتشدّتش بتتشدّ دلوقتي
  go(sec, kind = this.kind, busy = false) {
    const had = this.has && this.kind === kind; if (!KINDS.includes(kind)) return; this.kind = kind; if (!this.pulled) this.say('pin'); this.say('throw'); this.say('lever'); if (busy) { this.has = false; this.start('back'); return; }
    if (this.k < .3) { this.cur.n.copy(POSE.front.n); this.cur.q.copy(POSE.front.q); this.cur.open = 1; } this.start('throw', sec); if (had) { if (!this.pulled) this.launch('ring'); this.launch('lever'); this.late = false; } else this.late = true; this.has = false; this.pulled = true; this.thumb = 0;
  }
  // قطعة بتطير من مكانها على القنبلة وتقع
  launch(name) { const f = this.fly.find(f => f.name === name); if (!this.parts || !this.small) return; this.g.updateMatrix(); f.o.position.copy(f.home).applyMatrix4(this.g.matrix); f.o.quaternion.setFromRotationMatrix(this.g.matrix); f.life = .75; f.o.visible = true; if (name === 'ring') { f.v.set(-.35 - Math.random() * .2, .75 + Math.random() * .2, .25); f.w.set(9, 4, 14); } else { f.v.set(-.5 - Math.random() * .3, 1.15 + Math.random() * .3, -.5); f.w.set(-19, 3, 6); } }
  // want: نوع القنبلة اللي الصباع ساحبها دلوقتي أو null. busy: الإيد مشغولة (تعمير) أو العين في المنظار
  update(dt, want = null, busy = false, small = true) {
    this.small = small; if (want && !busy && KINDS.includes(want)) { if (this.state === '' || this.state === 'back') { this.kind = want; this.has = this.pulled = false; this.start('ready'); } else if (this.state === 'ready' && this.kind !== want) { this.kind = want; this.pulled = false; this.t = Math.min(this.t, TIME.reach); } } else if (this.state === 'ready') this.start('back');
    for (const f of this.fly) if (f.life > 0) { f.life -= dt; f.v.y -= 5.5 * dt; f.o.position.addScaledVector(f.v, dt); f.o.rotation.x += f.w.x * dt; f.o.rotation.y += f.w.y * dt; f.o.rotation.z += f.w.z * dt; if (f.life <= 0) f.o.visible = false; }
    if (!this.state) return; this.t += dt; const t = this.t, c = this.cur, mix = (a, b, x) => { c.n.lerpVectors(a.n, b.n, x); c.q.copy(a.q).slerp(b.q, x); c.open = a.open + (b.open - a.open) * x; };
    if (this.state === 'ready') {
      const u = t - TIME.reach; this.k = this.k0 + (1 - this.k0) * ease(t / TIME.reach); if (u < 0) mix(this.k0 > .3 ? this.from : POSE.belt, POSE.belt, ease(t / TIME.reach)); else { this.has = true; mix(POSE.belt, POSE.hold, out(u / TIME.rise)); }
      const p = (u - TIME.rise) / TIME.pull; this.thumb = p > 0 && p < 1 ? Math.sin(Math.PI * p) : 0; if (p > 0 && p < 1) c.n.x -= this.thumb * .006; if (p >= TIME.snap && !this.pulled) { this.place(); this.launch('ring'); this.pulled = true; this.say('pin'); }
      if (u > 0) { c.n.y += Math.sin(t * 2.1) * .0016; c.n.x += Math.sin(t * 1.3) * .0011; }
    } else if (this.state === 'throw') {
      const q = t / this.len, F = FLING; this.k = this.k0 + (1 - this.k0) * ease(q / F.out); if (q < F.stay) { mix(this.from, POSE.front, out(q / F.out)); if (q > F.out) c.n.y -= (q - F.out) * .1; if (this.late && q > F.out * .7) { this.late = false; this.place(); this.launch('lever'); } } else { mix(POSE.front, POSE.belt, ease((q - F.stay) / (F.down - F.stay))); c.open = 1 - ease((q - F.stay) / (F.down - F.stay)); if (q > F.down) this.k = 1 - ease((q - F.down) / (1 - F.down)); } if (q >= 1) this.end();
    } else { mix(this.from, POSE.belt, ease(t / TIME.back)); if (t > TIME.back * .9) this.has = false; this.k = t < TIME.back ? this.k0 : this.k0 * (1 - ease((t - TIME.back) / TIME.home)); if (t >= TIME.back + TIME.home) this.end(); }
  }
  end() { this.state = ''; this.k = 0; this.has = this.pulled = false; this.thumb = 0; }
  // مكان القنبلة من مكان الكف. side = ضغط المكان بالعرض للشاشة الضيقة
  place() { const { cur, g, point } = this; point.copy(cur.n); point.x *= this.side; g.position.copy(point); g.quaternion.copy(cur.q).multiply(SEAT); g.updateMatrix(); }
  // بعد حركة السلاح وارتداده: الدراع الشمال لوحده بيروح للقنبلة. L من leftArm()، S = Sway، B = Shoulder (ورا الكتف: كل حاجة بتتنقل لكتفه الشمال)
  apply(root, L, S = null, B = null) {
    const k = this.k, body = B?.w > .002 ? B.w : 0; this.g.visible = false; if (!L || k < .001) return; this.dress(); this.place(); if (S) { this.point.applyQuaternion(_a.setFromAxisAngle(_x.set(0, 1, 0), S.lag[1] * .5)); this.point.x += S.x * .6; this.point.y += S.y * .6 + S.lag[0] * .12; } chest.copy(CHEST); if (body) { _y.copy(B.left()).sub(CHEST).multiplyScalar(body); chest.add(_y); this.point.add(_y); } this.g.position.copy(this.point); this.g.updateMatrix(); this.g.matrixWorldNeedsUpdate = true; this.g.visible = this.has && !!this.parts;
    const [arm, elbow, wrist, t1, t2] = L.b; for (let i = 0; i < L.b.length; i++) { L.p[i].copy(L.b[i].position); L.q[i].copy(L.b[i].quaternion); } L.on = true; root.updateWorldMatrix(true, true);
    A.setFromMatrixPosition(arm.matrixWorld); E.setFromMatrixPosition(elbow.matrixWorld); W.setFromMatrixPosition(wrist.matrixWorld); arm.getWorldQuaternion(qa); elbow.getWorldQuaternion(qe); wrist.getWorldQuaternion(qw); const l1 = A.distanceTo(E), l2 = E.distanceTo(W);
    // الرسغ من القنبلة، والكتف ثابت جنب الصدر وبيميل لقدام لو الدراع مش واصل
    w.copy(HOLD).applyQuaternion(this.cur.q).negate().add(this.point); w.lerpVectors(W, w, k); q.copy(qw).slerp(this.cur.q, k); s.lerpVectors(A, chest, k); D.copy(w).sub(s); let d = D.length(); D.divideScalar(d); const most = (l1 + l2) * .97; if (d > most) { s.addScaledVector(D, d - most); d = most; }
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); P.copy(E).sub(A).normalize().lerp(POLE, k); P.addScaledVector(D, -P.dot(D)).normalize(); e.copy(s).addScaledVector(D, x).addScaledVector(P, h);
    qa.premultiply(_a.setFromUnitVectors(_x.copy(E).sub(A).normalize(), _y.copy(e).sub(s).normalize())); _y.copy(w).sub(e).normalize(); qe.premultiply(_a.setFromUnitVectors(_x.copy(W).sub(E).normalize(), _y));
    // لفّة الساعد من لفّة الكف، فالكُم مايتعصرش
    _b.copy(q).multiply(_a.copy(REST).invert()); _x.copy(wrist.position).normalize().applyQuaternion(_b); _b.premultiply(_a.setFromUnitVectors(_x, _y)); qe.slerp(_b, k);
    put(arm, s, qa); put(elbow, e, qe); put(wrist, w, q); _a.copy(qe).multiply(REST).invert().premultiply(q); if (_a.w < 0) _a.set(-_a.x, -_a.y, -_a.z, -_a.w); const roll = 2 * Math.atan2(_a.x * _y.x + _a.y * _y.y + _a.z * _y.z, _a.w); for (const [o, f] of [[t1, TWIST.twista], [t2, TWIST.twistb]]) { _b.setFromAxisAngle(_y, roll * f).multiply(qe); o.quaternion.copy(_a.copy(qe).invert().multiply(_b)); }
    const open = this.cur.open; for (let i = 0; i < FINGERS.length; i++) { const o = L.b[5 + i]; _a.copy(SHUT[i]).slerp(OPEN[i], open); if (i < 3 && this.thumb) _a.multiply(_b.identity().slerp(FLICK[i], this.thumb)); o.quaternion.slerp(_a, k); o.position.lerp(ROOTS[i], k); } wrist.updateMatrixWorld(true); t1.updateMatrixWorld(true); t2.updateMatrixWorld(true);
  }
  // قبل الحركة اللي بعدها: كل عضمة ترجع زي ما الحركة سابتها
  undo(L) { if (!L?.on) return; L.on = false; for (let i = 0; i < L.b.length; i++) { L.b[i].position.copy(L.p[i]); L.b[i].quaternion.copy(L.q[i]); } }
}
const chest = V(), A = V(), E = V(), W = V(), D = V(), P = V(), w = V(), s = V(), e = V(), _x = V(), _y = V(), qa = new Quaternion(), qe = new Quaternion(), qw = new Quaternion(), q = new Quaternion(), _a = new Quaternion(), _b = new Quaternion(), _m = new Matrix4(), _pq = new Quaternion();
function put(o, p, r) { const up = o.parent; o.position.copy(p).applyMatrix4(_m.copy(up.matrixWorld).invert()); o.quaternion.copy(up.getWorldQuaternion(_pq).invert().multiply(r)); o.updateMatrixWorld(true); }
