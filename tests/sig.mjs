// مولّد إشارات حساس الحركة (مشي، وقوف، لفّ، هزّ، جري، لمس، تصويب...) لاختبارات اللوت وصفحة steps.html. محاكاة بالكود: الرقم الحقيقي من تسجيلات موبايل حقيقي.
// ---------- الإشارات ----------
export const rnd = s => () => ((s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 | 0, s = Math.imul(s ^ s >>> 13, s | 61) ^ s) >>> 0) / 4294967296;
const unit = v => { const n = Math.hypot(...v); return v.map(x => x / n); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// اتجاه الموبايل في الإيد: الجاذبية على محور عشوائي (بالطول، بالعرض، مايل)، وقدام وجنب عمودي عليها. flip: إشارة iPhone المقلوبة
function pose(r) { const up = unit([r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]), fw = unit(cross(up, unit([r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]))), sd = cross(up, fw); return { up, fw, sd, flip: r() < .5 ? -1 : 1 }; }
export const G = 9.81;
// قطع: [{ kind:'walk', f, A, n, jit (تشتّت مدة الخطوة، .05 افتراضي)  turn (درجة/ث) } | { kind:'still', s } | { kind:'spin', w, f, A, s } | { kind:'shake', f, S, s, axis } | { kind:'run', f, A, n }]
// بيرجع قرايات [t, ax, ay, az, rot] وعدد الخطوات الحقيقي
export function signal(parts, { seed = 1, hz = 60, gyro = true } = {}) {
  const r = rnd(seed), touches = [], gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r()), P = pose(r), out = []; let t = 0, truth = 0, yawW = 0;
  const emit = (av, af, al, rot) => {   // أسامي: رأسي، قدام، جنب (m/s²). rot: [حوالين الجاذبية، حوالين قدام، حوالين جنب] درجة/ثانية
    const tremor = .15 * Math.sin(2 * Math.PI * 9.3 * t), a = [0, 1, 2].map(i => ((G + av) * P.up[i] + af * P.fw[i] + (al + tremor) * P.sd[i] + gauss() * .25) * P.flip);
    const w = [0, 1, 2].map(i => rot[0] * P.up[i] + rot[1] * P.fw[i] + rot[2] * P.sd[i] + gauss() * 2);
    out.push([t * 1000, a[0], a[1], a[2], gyro ? { alpha: w[0], beta: w[1], gamma: w[2] } : null]);   // ترتيب المواصفة والمتصفحات: alpha حوالين x
    t += 1 / hz * (1 + (r() - .5) * .12);   // توقيت الحساس مش مظبوط
  };
  for (const p of parts) {
    if (p.kind === 'walk' || p.kind === 'run') {
      for (let i = 0; i < p.n; i++) {
        const T = 1 / p.f * Math.max(.35, 1 + gauss() * (p.jit ?? .05)), A = p.A * (1 + gauss() * .12), t0 = t; truth += p.kind === 'walk' ? 1 : 0;
        while (t - t0 < T) { const x = (t - t0) / T, st = i + x; emit(A * (-Math.cos(2 * Math.PI * x) + .25 * Math.sin(4 * Math.PI * x + .6)), .6 * A * Math.sin(2 * Math.PI * x - 1.2), .35 * A * Math.sin(Math.PI * st), [(p.turn || 0) + 6 * Math.sin(Math.PI * st), 15 * Math.sin(2 * Math.PI * x), 8 * Math.cos(Math.PI * st)]); }
      }
    } else if (p.kind === 'still') { const t0 = t; while (t - t0 < p.s) emit(0, 0, 0, [0, 0, 0]); }
    else if (p.kind === 'spin') { const t0 = t; while (t - t0 < p.s) { const x = (t - t0) * p.f; emit(p.A * -Math.cos(2 * Math.PI * x), .2 * p.A * Math.sin(2 * Math.PI * x), .3 * p.A * Math.sin(Math.PI * x), [p.w, 10 * Math.sin(2 * Math.PI * x), 5]); } }
    // tap: لمسات على الشاشة (نبضة قصيرة ~50ms بمعدّل p.f في الثانية وبانتظام مش مظبوط). fidget: إيد بتتحرك على مهلها في كل المحاور (p.A). tilt: الموبايل بيتميّل لفوق وتحت (تصويب): الجاذبية بتدخل في القراية
    else if (p.kind === 'tap') { const t0 = t; let nx = t0 + .3, up = false; while (t - t0 < p.s) { const d = t - nx; let a = 0; if (d >= 0 && !up) { up = true; touches.push(nx * 1000); } if (d >= 0 && d < .05) a = p.S * Math.sin(Math.PI * d / .05); if (d >= .05) { nx += (1 / p.f) * (.6 + .8 * r()); up = false; } emit(a, .4 * a, .3 * a, [0, 0, 0]); } }
    else if (p.kind === 'fidget') { const t0 = t, ph = [0, 1, 2, 3, 4, 5].map(() => r() * 6.28), fr = [.4, .7, 1.1, .5, .9, 1.4]; while (t - t0 < p.s) { const q = i => p.A * Math.sin(2 * Math.PI * fr[i] * (t - t0) + ph[i]); emit(q(0), q(1) * .8, q(2) * .8, [8 * q(3), 8 * q(4), 8 * q(5)]); } }
    else if (p.kind === 'tilt') { const t0 = t, th = p.th * Math.PI / 180; while (t - t0 < p.s) { const x = 2 * Math.PI * p.f * (t - t0), a = th * Math.sin(x), w = th * 2 * Math.PI * p.f * Math.cos(x) * 180 / Math.PI; emit(-G * (1 - Math.cos(a)), G * Math.sin(a), 0, [0, w, 0]); } }
    else if (p.kind === 'shake') { const t0 = t; while (t - t0 < p.s) { const x = Math.sin(2 * Math.PI * p.f * (t - t0)), c = Math.cos(2 * Math.PI * p.f * (t - t0)); if (p.axis === 'up') emit(p.S * x, .2 * p.S * c, .1 * p.S * x, [20 * c, 60 * c, 40 * x]); else emit(.3 * p.S * x, .2 * p.S * c, p.S * x, [40 * c, p.rot ?? 400 * c, 150 * x]); } }
  }
  return { samples: out, truth, touches };
}
