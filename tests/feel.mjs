// أرقام الارتداد والتمايل لكل سلاح، من نفس كود اللعبة ومن غير متصفح. بكسل على شاشة 844×390، من حركة الماسورة (من غير حركة الموديل نفسها).
// node tests/feel.mjs          الفحص كله
// node tests/feel.mjs table    الجدول بس
import '../tools/three-node.mjs';
const THREE = await import('three'), [{ WEAPONS }, { GUNS }, { VIEW }, { RECOIL, Recoil }, { Sway }, { stand, jolt }] = await Promise.all(['weapons', 'viewmodel/manifest', 'viewmodel/view', 'viewmodel/recoil', 'viewmodel/sway', 'viewmodel/pose'].map(f => import(`../js/${f}.js`)));
const K = 195 / Math.tan(23 * Math.PI / 180), bad = [], ok = (v, m) => { if (!v) bad.push(m); }, V = a => new THREE.Vector3(...a), rot = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
// نقطة من السلاح على الشاشة
function rig(w) {
  const d = GUNS[w.id], hold = new THREE.Object3D(), R = new Recoil(), S = new Sway(), muzzle = V(d.muzzle), center = new THREE.Vector3(0, .04, (d.muzzle[2] + d.back) / 2), v = new THREE.Vector3(); R.use(w.id);
  const aim = VIEW[w.id]?.aim || 0, aimY = d.tops.reduce((m, [z, t]) => { const e = -(z + aim - .57); return e > .04 ? Math.min(m, -.031 * e - .007 - t) : m; }, 0);
  const px = p => { v.copy(p).applyMatrix4(hold.matrix); return [422 + v.x / -v.z * K, 195 - v.y / -v.z * K]; };
  return { R, S, at(a = 0) { stand(hold, w.id, { a, rr: 0, hip: .108, y: (w.side ? -.225 : -.25) + .06, aimY }); jolt(hold, R, S, { a, muzzle, center, arm: w.side ? .3 : .16, ads: RECOIL[w.id].ads }); hold.updateMatrix(); return { m: px(muzzle), g: px(v.set(0, 0, 0).clone()), back: hold.position.z, tops: d.tops.map(([z, t]) => px(new THREE.Vector3(0, t, z))) }; } };
}
// ضرب: shots طلقة بسرعة السلاح، وبيرجّع حركة الماسورة عن مكانها
function burst(w, shots, { a = 0, fps = 60, tail = 2.5 } = {}) {
  const r = rig(w); r.S.level = 'off'; const z = r.at(a), dt = 1 / fps, gap = 60 / w.rpm, out = []; let n = 0, next = 0;
  for (let t = 0; t < gap * (shots - 1) + tail; t += dt) { if (n < shots && t >= next - 1e-6) { r.R.fire(w.id); n++; next += gap; } r.R.step(dt); const o = r.at(a); out.push({ t, up: z.m[1] - o.m[1], side: o.m[0] - z.m[0], grip: z.g[1] - o.g[1], back: (o.back - z.back) * 100, deg: r.R.up * 57.3, tops: o.tops, heat: r.R.heat }); }
  return { out, end: gap * (shots - 1) };
}
const most = (o, k) => o.reduce((m, x) => Math.abs(x[k]) > Math.abs(m) ? x[k] : m, 0), size = x => Math.hypot(x.up, x.side);
const settle = ({ out, end }) => { const peak = Math.max(...out.filter(x => x.t >= end).map(size)); let t = end; for (const x of out) if (x.t >= end && size(x) > Math.max(.5, peak * .1)) t = x.t; return (t - end) * 1000; };
const rows = {};
for (const w of WEAPONS) {
  const one = burst(w, 1), all = burst(w, w.mag), ads = burst(w, w.mag, { a: 1 }), late = all.out.filter(x => x.t > all.end * .5 && x.t <= all.end + .05), mean = late.reduce((s, x) => s + x.up, 0) / late.length, peak = Math.max(...one.out.map(size)), when = one.out.find(x => size(x) > peak * .98).t * 1000;
  rows[w.name] = { 'طلقة: رفعة px': +most(one.out, 'up').toFixed(1), 'رجوع سم': +most(one.out, 'back').toFixed(1), 'القمة ms': Math.round(when), 'يرجع ms': Math.round(settle(one)), 'خزنة: أعلى px': +most(all.out, 'up').toFixed(1), 'متوسط px': +mean.toFixed(1), 'جنب px': +(Math.max(...all.out.map(x => x.side)) - Math.min(...all.out.map(x => x.side))).toFixed(1), 'يرجع ms ': Math.round(settle(all)), 'تصويب px': +Math.max(...ads.out.map(size)).toFixed(1), 'حرارة %': Math.round(Math.max(...all.out.map(x => x.heat)) * 100) };
  // اللفّة: 90 و180 درجة في الثانية، ورعشة حساس والموبايل على ترابيزة
  const turn = (deg, a = 0, sec = .35) => { const r = rig(w), z = r.at(a), L = []; for (let i = 0; i < 240; i++) { const t = i / 60; r.S.motion(rot(0, -deg / 57.3 * Math.min(t, sec), 0), 1 / 60, 0); r.S.t = 0; r.S.update(1 / 60, w.id, a, w.scope); r.S.x = r.S.y = r.S.tip = 0; const o = r.at(a); L.push({ t, up: z.m[1] - o.m[1], side: o.m[0] - z.m[0], lag: Math.hypot(...r.S.lag), near: Math.min(...[o.m, ...o.tops].map(([x, y]) => Math.hypot(x - 422, y - 195))) }); } return { out: L, end: sec }; };
  const a = turn(90), b = turn(180), l = turn(-180), c = turn(180, 1), top = Math.max(...b.out.map(x => x.lag)), catchUp = b.out.filter(x => x.lag > top * .1).at(-1).t - b.end; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5; let shake = 0; { const r = rig(w), q = rig(w); for (let i = 0; i < 600; i++) { r.S.motion(rot(rnd() * .0035, rnd() * .0035, rnd() * .0035), 1 / 60, 0); q.S.motion(rot(0, 0, 0), 1 / 60, 0); r.S.update(1 / 60, w.id); q.S.update(1 / 60, w.id); const A = r.at(), B = q.at(); if (i > 60) shake = Math.max(shake, Math.hypot(A.m[0] - B.m[0], A.m[1] - B.m[1])); } }
  const lean = (() => { const r = rig(w); for (let i = 0; i < 180; i++) { r.S.motion(rot(0, 0, .35 * Math.min(1, i / 20)), 1 / 60, 0); r.S.update(1 / 60, w.id); } return r.S.roll * 57.3; })();
  Object.assign(rows[w.name], { 'لفّة 90: px': +Math.max(...a.out.map(size)).toFixed(1), 'يمين 180: px': +Math.max(...b.out.map(size)).toFixed(1), 'شمال 180: px': +Math.max(...l.out.map(size)).toFixed(1), 'يلحق ms': Math.round(catchUp * 1000), 'أقرب للعلامة': Math.round(Math.min(...b.out.map(x => x.near))), 'بالتصويب px': +Math.max(...c.out.map(size)).toFixed(1), 'ميلة °': +lean.toFixed(1), 'رعشة px': +shake.toFixed(2) });
  const R = RECOIL[w.id], n = w.name; ok(R && R.side.length && R.cam && R.buzz, n + ': ناقص في الجدول'); ok(shake < .5, `${n}: رعشة الحساس بتهز السلاح ${shake.toFixed(2)}px`); ok(Math.max(...c.out.map(size)) < Math.max(...b.out.map(size)) * .3, n + ': التمايل مع التصويب كبير');
  ok(Math.abs(all.out.at(-1).up) < .5 && Math.abs(all.out.at(-1).side) < .5, n + ': مارجعش مكانه'); ok(settle(all) < 1200, `${n}: بيرجع متأخر ${settle(all) | 0}ms`);
  // مع التصويب: ولا نقطة من ضهر السلاح تعدّي العلامة في خزنة كاملة. وهو واقف: الماسورة بعيد عنها
  if (!w.scope) ok(ads.out.every(x => x.tops.every(([X, Y]) => Y > 195 + 6 || Math.abs(X - 422) > 60)), n + ': الارتداد بيغطي العلامة في التصويب');
  // نفس الشكل على 30 و120 فريم
  const m30 = Math.max(...burst(w, w.mag, { fps: 30 }).out.map(size)), m120 = Math.max(...burst(w, w.mag, { fps: 120 }).out.map(size)); ok(Math.abs(m30 - m120) < m120 * .25, `${n}: الشكل بيتغيّر مع الفريمات ${m30.toFixed(1)}/${m120.toFixed(1)}`);
}
{ // مقفول، خفيف، ومن غير إذن، وقفزة الحساس
  const S = new Sway(), q = rot(0, 0, 0), go = (lv, f) => { const s = new Sway(); s.level = lv; for (let i = 0; i < 20; i++) { s.motion(f(i), 1 / 60, 0); s.update(1 / 60, 'kaser'); } return Math.hypot(...s.lag, s.roll, ...s.deep); }, t = i => rot(0, i * .04, 0); ok(go('off', t) === 0, 'مقفول ومع ذلك بيتمايل'); ok(go('light', t) < go('normal', t) * .6, 'خفيف مش أخف'); ok(go('normal', () => null) === 0, 'من غير إذن بيتمايل');
  let j = 0, last = 0; for (let i = 0; i < 120; i++) { S.motion(i < 60 ? q : rot(.3, 2.4, 0), 1 / 60, 0); S.update(1 / 60, 'kaser'); j = Math.max(j, Math.abs(S.lag[1] - last)); last = S.lag[1]; } ok(j < .002, 'قفزة الحساس بتنطّط السلاح ' + j.toFixed(3));
}
console.table(rows); if (process.argv[2] !== 'table') { console.log(JSON.stringify({ bad }, null, 1)); process.exit(bad.length ? 1 : 0); }
