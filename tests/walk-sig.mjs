// مولّد «فيزيائي» لقرايات devicemotion زي ما المتصفح بيبعتها فعلًا (للاختبار tests/walk.mjs). محاكاة بالكود، مش موبايل.
// الفرق عن tests/sig.mjs: الموبايل ليه اتجاه حقيقي في الدنيا بيتغيّر (ميل الإيد بيتهزّ مع الخطوة، فالجاذبية بتدخل في القراية)،
// والجايرو بترتيب المواصفة الحالية والمحرّكين (alpha حوالين x، beta حوالين y، gamma حوالين z: WebKit وChromium الاتنين)،
// وشكل iOS: إشارة التسارع مقلوبة، interval بالثواني، والساعة (e.timeStamp) بدقة 1 مللي وممكن قرايتين ييجوا بنفس الوقت.
import { rnd } from './sig.mjs';
export const G = 9.80665;
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const rotA = (v, ax, th) => { const c = Math.cos(th), s = Math.sin(th), d = dot(ax, v), cr = [ax[1] * v[2] - ax[2] * v[1], ax[2] * v[0] - ax[0] * v[2], ax[0] * v[1] - ax[1] * v[0]]; return v.map((x, i) => x * c + cr[i] * s + ax[i] * d * (1 - c)); };
const UP = [0, 0, 1];
// hold: 'land' (بالعرض زي اللعبة، الشاشة قدام وشّك) أو 'port' (بالطول). tilt: ميل الشاشة لورا بالدرجات (40 = بتبص عليها من فوق)
// قطع: { kind:'walk', f, Av (نطّة رأسية m/s²)، Af (قدام)، Al (جنب)، pitch (هزّة ميل الإيد ± درجات مع كل خطوة)، yaw (هزّة لفّ ± درجات)، n, turn (درجة/ث) }
//       { kind:'still', s } | { kind:'shake', f, S, s } | { kind:'spin', w (درجة/ث)، s, Av, f }
//       زيادات (نتيجة إسلام التانية): walk.jit (تشتّت مدة الخطوة)، walk.h2 (نطّة تانية جوه الخطوة: دورات زيادة)، walk.aim ([درجات، هرتز]: تصويب = ميل ولفّ بطيء للموبايل)،
//       { kind:'mix', S, s, f:[من، لـ] (هزّ إيد في كل الاتجاهات، إيقاع وسعة متلخبطين، ولفّة رسغ) } | { kind:'bob', f, A, s, rot (± درجات ميل مع الهزّة)، H (نسبة أفقي) }
// os: 'ios' (مقلوب، ساعة 1 مللي) أو 'android'. dup: نسبة القرايات اللي بتوصل لازقة في اللي قبلها (نفس المللي). gyro: false = من غير جايرو
// map: 'spec' (alpha=x، الحقيقي في المتصفحين) أو 'old' (beta=x، gamma=y، alpha=z: اللي tests/sig.mjs والعدّاد كانوا فاكرينه)
export function phys(parts, { seed = 1, hz = 60, os = 'android', hold = 'land', tilt = 30, dup = 0, gyro = true, noise = .04, map = 'spec', unit = 1 } = {}) {
  const r = rnd(seed), gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r()), out = [], flip = os === 'ios' ? -1 : 1;
  let t = 0, ts = 1000, truth = 0, head = 0, pitch = 0, yawO = 0, roll = 0, prev = null, lastStamp = -1, P0 = [0, 0, 0];
  // الميل واللفّ بيتحركوا ناحية القيمة المطلوبة بنعومة (τ 0.12 ث): مفيش قفزة في الاتجاه بين قطعتين (كانت بتطلّع لفّ 700°/ث وهمي)
  const ease = dt => { const k = 1 - Math.exp(-dt / .12); P0 = [P0[0] + (pitch - P0[0]) * k, P0[1] + (yawO - P0[1]) * k, P0[2] + (roll - P0[2]) * k]; };
  const frame = () => {   // محاور الموبايل في الدنيا (قدام = اتجاه المشي)
    const fw = [Math.cos(head), Math.sin(head), 0], sd = [Math.sin(head), -Math.cos(head), 0], th = (tilt + P0[0]) * Math.PI / 180;
    // الشاشة قدامك واقفة: z الموبايل (طالع من الشاشة) ناحيتك = -قدام. الميل لورا بيلف حوالين محور الجنب
    let ez = rotA(fw.map(v => -v), sd, -th), up = rotA(UP, sd, -th);
    let ex, ey; if (hold === 'land') { ex = up; ey = [ez[1] * ex[2] - ez[2] * ex[1], ez[2] * ex[0] - ez[0] * ex[2], ez[0] * ex[1] - ez[1] * ex[0]]; } else { ey = up; ex = [ey[1] * ez[2] - ey[2] * ez[1], ey[2] * ez[0] - ey[0] * ez[2], ey[0] * ez[1] - ey[1] * ez[0]]; }
    const yw = P0[1] * Math.PI / 180, rl = P0[2] * Math.PI / 180; return [ex, ey, ez].map(e => rotA(rotA(e, ez, rl), UP, yw));
  };
  const emit = (aw, dt) => {   // aw: تسارع الإيد في الدنيا (من غير جاذبية)
    ease(dt); const E = frame(), proper = add(aw, UP, G), a = E.map(e => (dot(proper, e) + gauss() * noise) * flip * unit);
    let w = null; if (gyro && prev) { // سرعة اللفّ من فرق الاتجاه بين قرايتين، في محاور الموبايل
      const d = E.map((e, i) => e.map((v, k) => (v - prev[i][k]) / dt)), om = [dot(d[1], E[2]), dot(d[2], E[0]), dot(d[0], E[1])].map(v => v * 180 / Math.PI + gauss() * .5);   // ωx = ėy·ez، ωy = ėz·ex، ωz = ėx·ey
      w = map === 'spec' ? { alpha: om[0], beta: om[1], gamma: om[2] } : { beta: om[0], gamma: om[1], alpha: om[2] };
    } else if (gyro) w = { alpha: 0, beta: 0, gamma: 0 };
    prev = E;
    let stamp = os === 'ios' ? Math.round(ts) : ts; if (dup && r() < dup && lastStamp >= 0) stamp = lastStamp; if (stamp < lastStamp) stamp = lastStamp; lastStamp = stamp;
    out.push([stamp, a[0], a[1], a[2], w]);
  };
  const step = dt => { t += dt; ts += dt * 1000; };
  for (const p of parts) {
    if (p.kind === 'walk') {
      for (let i = 0; i < p.n; i++) {
        const T = 1 / p.f * Math.max(.5, 1 + gauss() * (p.jit ?? .05)), k = 1 + gauss() * (p.kj ?? .1), t0 = t; truth++;
        while (t - t0 < T) {
          const x = (t - t0) / T, st = i + x, dt = 1 / hz * (1 + (r() - .5) * .1), fw = [Math.cos(head), Math.sin(head), 0], sd = [Math.sin(head), -Math.cos(head), 0];
          const av = k * p.Av * (-Math.cos(2 * Math.PI * x) + (p.h2 ?? .25) * Math.sin(4 * Math.PI * x + .6)), af = k * (p.Af ?? .6 * p.Av) * Math.sin(2 * Math.PI * x - 1.2), al = k * (p.Al ?? .35 * p.Av) * Math.sin(Math.PI * st);
          const am = p.aim ? p.aim[0] : 0, af2 = p.aim ? p.aim[1] : 0, ta = t * 2 * Math.PI * af2;
          pitch = (p.pitch || 0) * Math.sin(2 * Math.PI * x - .8) + am * .6 * Math.sin(ta * 1.3 + 1); yawO = (p.yaw || 0) * Math.sin(Math.PI * st) + am * Math.sin(ta) ; roll = am * .4 * Math.sin(ta * .7 + 2); head += (p.turn || 0) * Math.PI / 180 * dt;
          emit(add(add([0, 0, av], fw, af), sd, al), dt); step(dt);
        }
      }
    } else if (p.kind === 'still') { const t0 = t, D = p.drift || 0; pitch = 0; yawO = 0; roll = 0; while (t - t0 < p.s) { const dt = 1 / hz, q = (f, ph) => D * Math.sin(2 * Math.PI * f * t + ph); emit([q(.7, 1) + q(1.9, 2) * .5, q(.5, 3) + q(1.3, 4) * .5, .03 * Math.sin(2 * Math.PI * 9 * t) + q(1.1, 5) * .4], dt); step(dt); } }
    else if (p.kind === 'spin') { const t0 = t, W = p.Hw || 0; while (t - t0 < p.s) { const dt = 1 / hz, x = (t - t0) * (p.f || 1.6), u = t - t0; head += p.w * Math.PI / 180 * dt; pitch = (p.tiltW || 0) * Math.sin(2 * Math.PI * .4 * u);
      const fw = [Math.cos(head), Math.sin(head), 0], sd = [Math.sin(head), -Math.cos(head), 0]; emit(add(add([0, 0, (p.Av || 0) * -Math.cos(2 * Math.PI * x)], fw, W * Math.sin(2 * Math.PI * .9 * u + 1)), sd, W * Math.sin(2 * Math.PI * 1.3 * u)), dt); step(dt); } pitch = 0; }
    else if (p.kind === 'mix') { // هزّ إيد حقيقي: كل نص دورة اتجاه وسعة ومدة جداد، والرسغ بيلف معاه
      const t0 = t; while (t - t0 < p.s) { const f = p.f[0] + r() * (p.f[1] - p.f[0]), S = p.S * (.5 + r()) * (r() < (p.big || 0) ? 3 : 1), d = [r() * 2 - 1, r() * 2 - 1, (r() * 2 - 1) * 1.2], T = 1 / f, t1 = t, rr = (r() - .5) * 2 * (p.rr ?? 10);
        while (t - t1 < T) { const dt = 1 / hz, x = 2 * Math.PI * (t - t1) / T, fw = [Math.cos(head), Math.sin(head), 0], sd = [Math.sin(head), -Math.cos(head), 0], a = S * Math.sin(x);
          pitch = rr * Math.sin(x) * .8; roll = rr * Math.sin(x) * .5; emit(add(add([0, 0, a * d[2]], fw, a * d[0]), sd, a * d[1]), dt); step(dt); } } pitch = roll = 0; }
    else if (p.kind === 'bob') { const t0 = t; while (t - t0 < p.s) { const dt = 1 / hz, x = 2 * Math.PI * p.f * (t - t0), sd = [Math.sin(head), -Math.cos(head), 0]; pitch = (p.rot || 0) * Math.sin(x); emit(add([0, 0, p.A * Math.sin(x)], sd, (p.H || 0) * p.A * Math.sin(x)), dt); step(dt); } pitch = 0; }
    else if (p.kind === 'shake') { const t0 = t; while (t - t0 < p.s) { const dt = 1 / hz, x = 2 * Math.PI * p.f * (t - t0), sd = [Math.sin(head), -Math.cos(head), 0]; pitch = 25 * Math.sin(x + 1); yawO = 20 * Math.cos(x); emit(add([0, 0, .3 * p.S * Math.sin(x)], sd, p.S * Math.sin(x)), dt); step(dt); } }
  }
  return { samples: out, truth };
}
