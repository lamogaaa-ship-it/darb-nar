// إطارات الجسم للرسم بس: مكان واتجاه الجذع والراس والدراعات بالمتر، في العالم الثابت (العقد 2). قرار الضرب مابيعدّيش من هنا.
// لو v.frames موجودة (eye-engineer) بتتاخد هي. من غيرها بنستنتجها من النقط اللي على الشاشة ومن المسافة.
// المحاور: الشخص وشّه ناحية -z، و+y لفوق، و+x يمينه هو.
//   chest.p نص المسافة بين مفصلين الكتف، head.p نص الراس عند الودان، armL/armR.p مفصل الكتف و+y من الكوع للكتف.
import * as THREE from 'three';

export const SIZE = { shoulders: .34, torso: .52, upper: .285, fore: .255, neck: .268 }; // الراجل المتوسط اللي القطع متفصّلة عليه
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), step = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const ease = (hz, dt) => 1 - Math.exp(-6.283 * hz * dt);

// هادي لما الهدف واقف، وسريع لما يتحرك (نفس فكرة One Euro في anchors.js)
class Calm {
  constructor(hz, beta, n = 1) { this.hz = hz; this.beta = beta; this.x = new Float64Array(n); this.v = new Float64Array(n); this.on = false; }
  put(a, dt) {
    const { x, v } = this; if (!this.on) { for (let i = 0; i < x.length; i++) { x[i] = a[i]; v[i] = 0; } this.on = true; return x; }
    let s = 0; for (let i = 0; i < x.length; i++) { v[i] += ((a[i] - x[i]) / dt - v[i]) * ease(1.2, dt); s += v[i] * v[i]; } const m = ease(this.hz + this.beta * Math.sqrt(s), dt); for (let i = 0; i < x.length; i++) x[i] += (a[i] - x[i]) * m; return x;
  }
}
// مصفوفة واحدة لكل النداءات: put بتنسخ منها، فمفيش حاجة جديدة كل فريم
const _n = [0, 0, 0], nums = (x, y, z) => { _n[0] = x; _n[1] = y; _n[2] = z; return _n; };
const frame = () => ({ p: V(), q: Q(), v: 0 });

class Body {
  constructor(id) {
    this.id = id; this.chest = frame(); this.head = frame(); this.armL = frame(); this.armR = frame(); this.el = { L: V(), R: V() }; this.wr = { L: V(), R: V() }; this.hand = { L: V(), R: V() };
    this.dir = new Calm(.8, 15, 3); this.far = new Calm(.3, 2.2); this.hd = new Calm(1.1, 5, 3); this.f = V(0, 0, 1); this.up = V(0, 1, 0); this.turn = 0; this.n = 0; this.w = .355; this.low = 1; this.facing = 1; this.dist = 3; this.at = 0; this.real = false;
  }
  get scale() { return this.w / SIZE.shoulders; }
}

export class Frames {
  constructor() { this.map = new Map(); this.t = 0; }
  clear(id) { id === undefined ? this.map.clear() : this.map.delete(id); }
  get(id) { return this.map.get(id); }
  // كل فريم مرة لكل لاعب ظاهر. cam: كاميرا المشهد (لفّتها لفّة الموبايل في العالم الثابت)
  step(v, cam, w, h, dt) {
    let b = this.map.get(v.id); if (!b) this.map.set(v.id, b = new Body(v.id)); b.at = this.t;
    const P = v.pts, F = h / 2 / Math.tan(cam.fov * Math.PI / 360) * (cam.zoom || 1), cq = cam.quaternion, iq = _iq.copy(cq).invert(), up0 = _u0.set(0, 1, 0).applyQuaternion(iq), vs = Math.min(P.shL.v, P.shR.v), vh = Math.min(P.hipL.v, P.hipR.v); dt = Math.max(+dt || 0, .004);
    // المسافة: هادية جدًا والشخص واقف، فالقطع ماتكبرش وتصغر مع كل كادر
    const d = Math.exp(b.far.put(nums(Math.log(clamp(Number.isFinite(v.dist) ? v.dist : b.dist, .5, 60))), dt)[0]), k = F / d, sx = (P.shL.x + P.shR.x) / 2, sy = (P.shL.y + P.shR.y) / 2; b.dist = d; b.k = k;
    // محور الجذع على الشاشة: من الوسط للكتاف لو الوسط باين، وإلا فوق الحقيقي من الجيروسكوب
    const ux = sx - (P.hipL.x + P.hipR.x) / 2, uy = (P.hipL.y + P.hipR.y) / 2 - sy, ul = Math.hypot(ux, uy) || 1, g = Math.hypot(up0.x, up0.y) || 1, hw = step(.2, .55, vh) * step(.12, .3, ul / k); let ax = up0.x / g + (ux / ul - up0.x / g) * hw * .85, ay = up0.y / g + (uy / ul - up0.y / g) * hw * .85; const al = Math.hypot(ax, ay) || 1; ax /= al; ay /= al;
    // عرض الكتاف بالمتر: أعلى القيم على مدى طويل (وهو ملفوف العرض بيبان أقل)، وبيثبت مع الوقت
    const dx = P.shR.x - P.shL.x, dy = P.shL.y - P.shR.y, sep = (dx * ay - dy * ax) / k, wide = Math.hypot(dx, dy) / k; // sep سالب = وشه لينا
    if (vs > .4 && v.fade > .3 && !v.lost) { b.n += dt; const m = Math.max(.02, .6 / (1 + b.n * .7)) * dt; b.w = clamp(b.w + (wide > b.w ? .24 : -.035) * m, .29, .43); }
    // لفّة الجذع: الجيب تمام من عرض الكتاف، والجيب من ناحية الإيدين والراس بالنسبة للكتاف (بيسبقوا الجسم في اتجاه وشه)
    const cos = clamp(-sep / b.w / .94, -1, 1), hand = (P.wrL.v * ((P.wrL.x - sx) * ay - (sy - P.wrL.y) * ax) + P.wrR.v * ((P.wrR.x - sx) * ay - (sy - P.wrR.y) * ax)) / Math.max(.4, P.wrL.v + P.wrR.v) / k, nose = ((P.head.x - sx) * ay - (sy - P.head.y) * ax) / k, cue = clamp(hand * 3.2 + nose * 7, -1, 1);
    b.turn += (cue - b.turn) * ease(b.n < .3 ? 6 : .7, dt); const sin = clamp(b.turn * 1.6, -1, 1) * Math.sqrt(Math.max(0, 1 - cos * cos));
    // في إحداثيات الكاميرا: +z ناحيتنا. الميل لقدام ولورا مابيتعرفش من كاميرا واحدة، فبناخد الوقفة المعتدلة
    const uz = clamp(up0.z, -.8, .8), us = Math.sqrt(1 - uz * uz); _u.set(ax * us, ay * us, uz); _f.set(sin, 0, cos); if (_f.lengthSq() < .04) _f.set(Math.sign(b.turn) || 1, 0, cos); _f.addScaledVector(_u, -_f.dot(_u)).normalize();
    _f.applyQuaternion(cq); _u.applyQuaternion(cq); const first = b.n < .02 || !b.dir.on; b.up.lerp(_u, first ? 1 : ease(1.1 + 3 * b.up.angleTo(_u), dt)).normalize(); slew(b.f, _f, b.up, first ? 1 : ease(.9 + 2.2 * b.f.angleTo(_f), dt));
    // الأصل: اتجاه في العالم الثابت × البعد، فلفّة الموبايل مابتعملش تأخير
    _p.set((sx - w / 2) / F, -(sy - h / 2) / F, -1).applyQuaternion(cq); const o = b.dir.put(nums(_p.x, _p.y, _p.z), dt); b.chest.p.set(o[0], o[1], o[2]).multiplyScalar(d); basis(b.chest.q, b.f, b.up); b.chest.v = vs * (1 - hw * (1 - step(-.1, .4, (ux * up0.x + uy * up0.y) / ul / g))); // كشف مقلوب (راسه تحت): مش لاعب واقف، فالقطع تبهت
    const c = _c.copy(b.f).applyQuaternion(iq); b.facing += (clamp(c.z * 1.25, -1, 1) - b.facing) * (first ? 1 : ease(1.5, dt)); b.side = c.x;
    const H = step(.2, .5, vh), off = (P.hipL.y + P.hipR.y) / 2 > h - 4; b.low += ((off ? 1 : H) - b.low) * ease(1.5, dt);
    // الراس: مكانها المتوقع من الكتاف، وبنصحّحه من نقطة الراس في حدود المعقول بس
    const s = b.scale, pre = _q0.copy(b.chest.p).addScaledVector(b.up, SIZE.neck * (.6 + .4 * s)).addScaledVector(b.f, .035); _p.copy(pre).applyQuaternion(iq); const hz = -_p.z; _h.set((P.head.x - w / 2) / F * hz, -(P.head.y - h / 2) / F * hz, -hz).sub(_p); const hl = _h.length(), lim = .17; if (hl > lim) _h.multiplyScalar(lim / hl * step(.55, .2, hl)); _h.applyQuaternion(cq); const ho = b.hd.put(nums(_h.x, _h.y, _h.z), dt); b.head.p.copy(pre); b.head.p.x += ho[0]; b.head.p.y += ho[1]; b.head.p.z += ho[2];
    // اتجاه الراس: مع الجذع، ومايلة مع خط الرقبة، وملفوفة شوية لينا (بينشّن علينا)
    _hu.copy(b.head.p).sub(b.chest.p).normalize().lerp(b.up, .55).normalize(); _hf.copy(b.f).addScaledVector(_c2.copy(b.chest.p).normalize(), -.45 * Math.max(0, b.facing)).normalize(); basis(b.head.q, _hf, _hu); b.head.v = Math.min(1, P.head.v) * step(.15, .4, Math.max(P.shL.v, P.shR.v));
    this.arms(b, v, F, w, h, cq, iq, dt); b.real = false; if (v.frames) this.take(b, v); return b;
  }
  arms(b, v, F, w, h, cq, iq, dt) {
    const P = v.pts, s = .5 + .5 * b.scale, right = _r.set(1, 0, 0).applyQuaternion(b.chest.q), ahead = b.facing < -.25 ? -1 : 1, d = b.dist;
    // نقطة على الشاشة على بعد طول العضمة من اللي قبلها: العمق هو اللي بيكمّل الطول، لقدام الجسم
    const reach = (from, q, L, out) => { _a.copy(from).applyQuaternion(iq); let z = -_a.z, x, y; for (let i = 0; i < 2; i++) { x = (q.x - w / 2) / F * z - _a.x; y = -(q.y - h / 2) / F * z - _a.y; const l = Math.hypot(x, y), dz = Math.sqrt(Math.max(0, L * L - l * l)) * ahead; z = clamp(-_a.z - dz, d * .5, d * 1.5); } return out.set((q.x - w / 2) / F * z, -(q.y - h / 2) / F * z, -z).applyQuaternion(cq); };
    for (const [S, sg] of SIDES) {
      const A = b['arm' + S], E = P['el' + S], W = P['wr' + S]; A.p.copy(b.chest.p).addScaledVector(right, sg * b.w / 2); reach(A.p, E, SIZE.upper * s, b.el[S]); reach(b.el[S], W, SIZE.fore * s, b.wr[S]); b.hand[S].copy(b.wr[S]).sub(b.el[S]).setLength(.085).add(b.wr[S]);
      A.v = Math.min(P['sh' + S].v, Math.max(.3, E.v)); A.ev = E.v; A.wv = W.v; _u.copy(A.p).sub(b.el[S]).normalize(); if (E.v < .3) _u.lerp(b.up, 1 - E.v / .3).normalize(); _f.copy(b.f).addScaledVector(_u, -b.f.dot(_u)); if (_f.lengthSq() < .05) _f.copy(b.up).addScaledVector(_u, -b.up.dot(_u)); basis(_q, _f.normalize(), _u); if (A.on) A.q.slerp(_q, ease(2.5, dt)); else A.q.copy(_q); A.on = true;
    }
  }
  // إطارات العين الجاهزة: { head, chest, armL, armR } كل واحد { p, q, v } في نفس العالم الثابت
  take(b, v) {
    const f = v.frames; for (const n of ['chest', 'head', 'armL', 'armR']) { const s = f[n]; if (!s?.p || !s.q) continue; b[n].p.fromArray(s.p); b[n].q.fromArray(s.q); b[n].v = s.v ?? 1; b.real = true; } if (!f.chest) return;
    b.f.set(0, 0, -1).applyQuaternion(b.chest.q); b.up.set(0, 1, 0).applyQuaternion(b.chest.q); b.dist = b.chest.p.length(); if (Number.isFinite(v.facing)) b.facing = v.facing; if (f.size?.shoulders) b.w = clamp(f.size.shoulders, .26, .5);
    for (const [S] of SIDES) { const a = f['arm' + S]; if (a?.elbow) b.el[S].fromArray(a.elbow); if (a?.wrist) { b.wr[S].fromArray(a.wrist); b.hand[S].copy(b.wr[S]).sub(b.el[S]).setLength(.085).add(b.wr[S]); } }
  }
  // بعد كل اللاعبين: اللي ماظهرش بقاله ثانيتين يتنسي، ومقاسه معاه
  end(dt) { this.t += dt; for (const [id, b] of this.map) if (this.t - b.at > 2) this.map.delete(id); }
}
const SIDES = [['L', -1], ['R', 1]];
const _p = V(), _u = V(), _u0 = V(), _f = V(), _c = V(), _c2 = V(), _h = V(), _hu = V(), _hf = V(), _q0 = V(), _r = V(), _a = V(), _x = V(), _z = V(), _q = Q(), _iq = Q(), _m = new THREE.Matrix4();
function basis(q, f, up) { _z.copy(f).negate(); _x.crossVectors(up, _z).normalize(); _z.crossVectors(_x, up).normalize(); return q.setFromRotationMatrix(_m.makeBasis(_x, _c2b.copy(up), _z)); }
const _c2b = V(), _t = V();
// لفّة حوالين up من غير ما الاتجاه يعدّي على صفر لو الفرق قريب من نص لفة
function slew(a, to, up, m) { _t.crossVectors(a, to); const ang = Math.atan2(_t.dot(up), a.dot(to)); a.applyAxisAngle(up, ang * m).addScaledVector(up, -a.dot(up)); if (a.lengthSq() < .01) a.copy(to); a.normalize(); }
