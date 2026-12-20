// نقط التثبيت: نعومة، ثبات مع لفّة الموبايل، وبهتان لما اللاعب يختفي. node من غير متصفح.
import { Anchors } from '../js/anchors.js';
import { focalOf, CW } from '../js/lens.js';
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // رعشة ثابتة عشان النتيجة ماتتغيرش كل مرة
let bad = 0; const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, x); if (!c) bad++; };
const vw = 1280, vh = 720, m = { vw, vh, sx: 280, sy: 0, w: 720, h: 720, k: 720 / CW, H: CW }, I = { x: 0, y: 0, z: 0, w: 1 }, yaw = a => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) });
const f = focalOf(vw, vh) / m.k, W = 1280, H = 720, fov = 2 * Math.atan(H / 2 / focalOf(vw, vh)) * 180 / Math.PI;
const man = (cx, n = 0) => { const j = () => (rnd() - .5) * n, at = (x, y, s = 1) => ({ x: cx + x + j(), y: 128 + y + j(), s }), p = Array.from({ length: 33 }, () => at(0, 0)); Object.assign(p, { 11: at(18, -40), 12: at(-18, -40), 13: at(26, -15), 14: at(-26, -15), 15: at(10, -20), 16: at(-10, -20), 23: at(11, 15), 24: at(-11, 15), 25: at(11, 50), 26: at(-11, 50), 27: at(11, 85), 28: at(-11, 85) }); return { p, head: { x: cx + j(), y: 70 + j(), r: 12 }, dist: 4 + j() * .05, m }; };
const who = () => ({ id: 'a', conf: .9 }), cam = q => ({ quaternion: q, fov, zoom: 1 });
{ // المكان على الشاشة زي مكان النقطة في الفيديو
  const a = new Anchors(); for (let i = 0; i < 12; i++) a.see([man(150)], 1000 + i * 60, I, who); let v; for (let i = 0; i < 30; i++) v = a.visible(1660, cam(I), W, H, 1 / 60)[0];
  const x = W / 2 + (150 - 128) * m.k; ok('الراس في مكانها', Math.hypot(v.pts.head.x - x, v.pts.head.y - (H / 2 + (70 - 128) * m.k)) < 2, [v.pts.head.x | 0, x | 0].join('/')); ok('باين وثقته عالية', v.fade > .9 && !v.lost, v.fade.toFixed(2)); ok('الصدر بين الكتاف والوسط', v.chest.y > v.pts.shL.y && v.chest.y < v.pts.hipL.y);
}
{ // رعشة الكشف بتقل
  const a = new Anchors(), raw = [], out = []; for (let i = 0; i < 80; i++) { const o = man(128, 5); a.see([o], 1000 + i * 60, I, who); const v = a.visible(1000 + i * 60, cam(I), W, H, .06)[0]; if (i > 15) { raw.push(o.p[15].x * m.k); out.push(v.pts.wrL.x); } }
  const sd = x => { const u = x.reduce((a, b) => a + b) / x.length; return Math.sqrt(x.reduce((s, b) => s + (b - u) ** 2, 0) / x.length); }; ok('الرعشة قلّت للنص أو أكتر', sd(out) < sd(raw) * .5, `${sd(raw).toFixed(1)} ← ${sd(out).toFixed(1)}px`);
}
{ // الموبايل بيلف واللاعب واقف: النقطة تفضل عليه
  const a = new Anchors(); let worst = 0; for (let i = 0; i < 40; i++) { const t = i * .06, an = Math.sin(t * 2) * .2, dir = -.02, cx = 128 + Math.tan(an - dir) * f, q = yaw(an); a.see([man(cx)], 1000 + t * 1000, q, who); const v = a.visible(1000 + t * 1000, cam(q), W, H, .06)[0]; if (i > 5) worst = Math.max(worst, Math.abs(v.pts.head.x - (W / 2 + Math.tan(an - dir) * f * m.k))); } ok('ثابتة مع لفّة الموبايل', worst < 25, worst.toFixed(1) + 'px');
}
{ // اختفى: يبهت، آخر مكان ثانيتين، ويتمسح
  const a = new Anchors(); for (let i = 0; i < 10; i++) { a.see([man(128)], 1000 + i * 60, I, who); a.visible(1000 + i * 60, cam(I), W, H, .06); } let v; for (let t = 1540; t < 2600; t += 16) v = a.visible(t, cam(I), W, H, .016)[0]; ok('بهت وفضل آخر مكان', v?.lost && v.fade < .05, v?.fade.toFixed(2)); ok('اتمسح بعدها', a.visible(4200, cam(I), W, H, .016).length === 0);
  a.see([man(128)], 5000, I, () => null); ok('حد غريب مابيتسجّلش', a.visible(5000, cam(I), W, H, .016).length === 0);
}
process.exit(bad ? 1 : 0);
