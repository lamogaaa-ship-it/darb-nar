// الانفجار وفرقعة الفلاش. كل المقاسات بالمتر وبتتحول لبكسل حسب البعد، فالبعيد صغير والقريب بيملى الشاشة.
import { RING, STREAK, SHARD, PUFF, GLOW } from './quads.js';
const R = Math.random, rnd = (a, b) => a + R() * (b - a), WHITE = [1, 1, 1], PALE = [1, .95, .82], FIRE = [1, .42, .1], EMBER = [1, .62, .22], SOOT = [.34, .31, .29], ASH = [.62, .585, .55], DIRT = [.80, .70, .56], STONE = [.16, .13, .11], SUN = [1, .86, .42];

// near: قوة الهزة 0..1 لو معروفة، وإلا من البعد. بترجّعها عشان الصوت والاهتزاز يمشوا معاها
export function explosion(fx, { pos, near, kind = 'frag' } = {}) {
  const d = pos ? Math.max(.6, pos.length()) : 4, power = near ?? Math.max(.12, Math.min(1, 1.15 - d / 13)); if (!fx.kit) return power;
  const { P, w, h, calm, lens, q } = fx, at = pos && fx.spot(pos, fx.hit3), flash = kind === 'flash', k = calm ? .35 : 1, m = Math.min(fx.k / d, h * .34), lit = lens.light(), z = lit ? 1 : .4; fx.few = lit ? 1 : .3; let o; // lit: كذا انفجار ورا بعض، النور الكبير مايزيدش عن 3 في الثانية. اللي اتمنع: كورة نار صغيرة وشرر ودخان وهزة
  lens.quake = Math.max(lens.quake, (flash ? .35 : 1) * power * k); if (!calm) lens.punch = Math.max(lens.punch, .05 * power);
  if (!at || fx.hit3.x < -m * 2 || fx.hit3.x > w + m * 2) { // ورا ضهرك أو برّه الكادر: نور جاي من ناحيته بس
    if (!lit) return power; const a = at ? fx.hit3.x < 0 ? Math.PI : 0 : pos ? fx.side(pos) : Math.PI / 2; o = P.next(GLOW, w / 2 + Math.cos(a) * w * .56, h / 2 + Math.sin(a) * h * .62, h * 1.9, .42, flash ? PALE : FIRE); o.a = .85 * power * k; o.add = .55; o.layer = 1; P.put(); return power;
  }
  const x = fx.hit3.x, y = fx.hit3.y, put = (what, sx, sy, size, life, col, a, add) => { o = P.next(what, x + sx * m, y + sy * m, size * m, life, col); o.a = a; o.add = add; return o; }, n = v => fx.count(v);
  if (q && !calm && lit) lens.shock(x, y, (flash ? 3.4 : 5.2) * m, Math.min(h * .12, (flash ? .16 : .34) * m));
  // نور: ومضة بيضا، وهالة كبيرة، ونور على الأرض
  // مع «وميض أقل» الفلاش من غير الهالة دي: البياض بيطلع بالراحة بعدها، فكانوا بيبقوا وميضتين
  if (lit && !(flash && calm)) { put(GLOW, 0, -.2, 13, flash ? .22 : .38, flash ? PALE : EMBER, .75 * k, .7); P.put(); put(GLOW, 0, .25, 9, .5, flash ? SUN : FIRE, .6 * k, .6); o.h = 1.6 * m; o.h1 = 2.4 * m; P.put(); put(GLOW, 0, 0, 3.6, .1, WHITE, k, .15); P.grow(1.3); P.put(); put('starC', 0, 0, flash ? 6.5 : 4.4, .11, PALE, k, .4); o.rot = R() * 6; P.grow(1.3); P.put(); }
  if (flash) {
    if (lit) { put('star', 0, 0, 7, .2, WHITE, k, .3); P.put(); put(RING, 0, 0, .6, .32, SUN, .9 * k, .35); o.w1 = o.h1 = 5 * m; o.p = .08; P.put(); }
    for (let i = n(14); i--;) { const a = R() * 6.283, v = rnd(2, 13) * m; put(STREAK, 0, 0, rnd(.2, .5), rnd(.18, .5), R() < .5 ? WHITE : SUN, 1, .4); o.h = o.h1 = Math.max(2.5, .045 * m); o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v; o.drag = 3; o.g = 5 * m; o.align = 2; P.put(); }
    if (lit) for (let i = n(5); i--;) { put(PUFF, rnd(-.3, .3), rnd(-.4, .1), rnd(.7, 1.1), rnd(.9, 1.4), [.9, .9, .9], .62, 0); o.u0 = R() * 40; o.vy = -rnd(.2, .8) * m; o.vx = rnd(-.6, .6) * m; o.wait = .06; P.grow(2); P.put(); } return power;
  }
  // عمود دخان ورا النار، وغبار بيجري على الأرض
  for (let i = n(15); i--;) { const u = i / 15; put(PUFF, rnd(-.8, .8), -u * 1.4, rnd(.8, 1.35), rnd(1.4, 2.6), i % 3 ? SOOT : ASH, .9, 0); o.u0 = R() * 40; o.u2 = u > .3 ? .95 : .4; o.vx = rnd(-.8, .8) * m; o.vy = -rnd(.5, 2.4) * m; o.drag = 1.5; o.vr = rnd(-.5, .5); o.rot = R() * 6; o.wait = .03 + u * .05; o.rise = .04; o.fall = 2.6; P.grow(rnd(1.8, 2.5)); P.put(); }
  for (let i = n(12); i--;) { const s = i % 2 ? 1 : -1; put(PUFF, s * rnd(.1, .5), rnd(.35, .6), rnd(.6, 1), rnd(.8, 1.5), DIRT, .8, 0); o.u0 = R() * 40; o.h = o.w * .7; o.vx = s * rnd(2.5, 8) * m; o.vy = -rnd(0, .7) * m; o.drag = 3.4; o.wait = .02; o.fall = 1.6; o.w1 = o.w * 2.4; o.h1 = o.h * 1.7; P.put(); }
  // كرة النار: كذا نسخة من الـflipbook بلفّات ومقاسات مختلفة
  for (let i = 0, c = 2 + q; i < c; i++) { const a = i * 2.4 + R(), r = i ? .55 : 0; put('boom', Math.cos(a) * r, Math.sin(a) * r * .7 - .35, (i ? rnd(1.7, 2.3) : 3.1) * z, rnd(.46, .62), WHITE, i ? .9 : 1, .22); o.rot = R() * 6; o.vr = rnd(-.6, .6); o.vy = -rnd(.2, .9) * m; o.wait = i * .022; o.fall = 4; P.grow(1.45); P.put(); }
  for (let i = n(5); i--;) { const a = R() * 6.283; put('fire', Math.cos(a) * .4, Math.sin(a) * .3 - .2, rnd(1, 1.6) * z, rnd(.25, .4), WHITE, .9 * k, .6); o.rot = R() * 6; o.vx = Math.cos(a) * 2.4 * m; o.vy = Math.sin(a) * 2 * m; o.drag = 2; P.grow(1.6); P.put(); }
  // موجة الضغط: حلقة على الأرض وحلقة في الهوا. في الجودة الخفيفة وcalm دول لوحدهم من غير تشويه الصورة
  if (lit) { put(RING, 0, .42, 1, .44, PALE, .5, .25); o.w1 = 9.5 * m; o.h = .24 * m; o.h1 = 2.3 * m; o.p = .3; o.fall = 1.1; P.put(); put(RING, 0, -.1, 1.6, .24, PALE, .26, .4); o.w1 = o.h1 = 6 * m; o.p = .22; o.fall = 1; P.put(); }
  // شظايا وشرر وجمر
  for (let i = n(38); i--;) { const a = -Math.PI * rnd(-.08, 1.08), v = rnd(3, 17) * m; put(STREAK, 0, 0, rnd(.3, .75), rnd(.3, .85), R() < .35 ? PALE : EMBER, 1, .4); o.h = o.h1 = Math.max(3, .06 * m); o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v; o.g = 13 * m; o.drag = 1.7; o.align = 2; P.put(); }
  for (let i = n(18); i--;) { const a = -Math.PI * rnd(.04, .96), v = rnd(3, 10) * m; put(SHARD, rnd(-.2, .2), rnd(-.2, .2), rnd(.09, .24), rnd(.7, 1.3), STONE, 1, 0); o.p = 1; o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v; o.g = 12 * m; o.drag = .7; o.vr = rnd(-18, 18); o.wait = .05; o.u0 = rnd(-.3, .3); o.u1 = rnd(-.3, .2); o.fall = 8; P.put(); }
  for (let i = n(16); i--;) { put(GLOW, rnd(-.8, .8), rnd(-1.1, .2), rnd(.06, .13), rnd(1, 2), EMBER, 1, .3); o.vx = rnd(-.9, .9) * m; o.vy = -rnd(.6, 2.2) * m; o.swirl = rnd(-2.4, 2.4); o.wait = rnd(.1, .4); P.put(); } return power;
}
