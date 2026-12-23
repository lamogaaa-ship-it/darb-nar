// مولّد مستقل (مراجعة 22، منسوخ من سكربتات المراجع): تسارع الموبايل = R^T (lin + g)، والجايرو من فرق مصفوفة الاتجاه. غير tests/walk-sig.mjs. محاكاة بالكود، مش موبايل
export const rng = s => () => ((s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 | 0, s = Math.imul(s ^ s >>> 13, s | 61) ^ s) >>> 0) / 4294967296;
const D = Math.PI / 180, G = 9.81;
const mm = (A, B) => A.map((r, i) => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
const Rx = a => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
const Ry = a => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]];
const Rz = a => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
const Bport = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]; // أعمدة: x_b=(1,0,0) y_b=(0,0,1) z_b=(0,-1,0)  (صفوف = إحداثيات العالم)
const BP = [[1, 0, 0], [0, 0, -1], [0, 1, 0]];
const tr = A => [0, 1, 2].map(j => [A[0][j], A[1][j], A[2][j]]);
// att: {h, yaw, pitch, roll} درجات؛ hold: land/port؛ tilt درجات
export function attitude(att, hold, tilt) {
  let R = mm(Rz((att.h + (att.yaw || 0)) * D), mm(Rx(-(tilt + (att.pitch || 0)) * D), mm(Ry((att.roll || 0) * D), BP)));
  if (hold === 'land') R = mm(R, Rz(90 * D));
  return R;
}
// scn(t) -> { lin:[x,y,z], att, touch?:bool }  (stateful closure). يرجع عينات [t_ms, ax, ay, az, {alpha,beta,gamma}|null] + أحداث لمس
export function sim(scn, dur, { seed = 1, hz = 60, os = 'ios', hold = 'land', gyro = true, tilt = 35, noise = .04, gnoise = .5 } = {}) {
  const r = rng(seed * 7919 + 3), gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
  const out = [], touches = [], flip = os === 'ios' ? -1 : 1; let t = 0, ts = 5000 + Math.floor(r() * 1000), prev = null, perp = [], maxW = 0;
  const dtn = 1 / hz;
  while (t < dur) {
    const dt = dtn * (1 + (r() - .5) * .1), s = scn(t, dt); const R = attitude(s.att, hold, tilt), Rt = tr(R);
    const p = [s.lin[0], s.lin[1], s.lin[2] + G], a = [0, 1, 2].map(i => (Rt[i][0] * p[0] + Rt[i][1] * p[1] + Rt[i][2] * p[2] + gauss() * noise) * flip);
    let w = null;
    if (prev) { const Wm = mm(tr(prev), R); const om = [(Wm[2][1] - Wm[1][2]) / 2, (Wm[0][2] - Wm[2][0]) / 2, (Wm[1][0] - Wm[0][1]) / 2].map(v => v / dt / D);
      const mag = Math.hypot(...om); maxW = Math.max(maxW, mag); const up = [Rt[0][2], Rt[1][2], Rt[2][2]], par = om[0] * up[0] + om[1] * up[1] + om[2] * up[2]; perp.push([t, Math.sqrt(Math.max(0, mag * mag - par * par)), Math.abs(par)]);
      if (gyro) w = { alpha: om[0] + gauss() * gnoise, beta: om[1] + gauss() * gnoise, gamma: om[2] + gauss() * gnoise }; } else if (gyro) w = { alpha: 0, beta: 0, gamma: 0 };
    prev = R; if (s.touch) touches.push(os === 'ios' ? Math.round(ts) : ts);
    out.push([os === 'ios' ? Math.round(ts) : ts, a[0], a[1], a[2], w]); t += dt; ts += dt * 1000;
  }
  // أقصى متوسط نافذة 2.5ث لمركّبة اللفّ العمودية على الجاذبية (رسغ) وحوالين الجاذبية
  let best = 0, bestY = 0, j = 0, sp = 0, sy = 0; for (let i = 0; i < perp.length; i++) { sp += perp[i][1]; sy += perp[i][2]; while (perp[i][0] - perp[j][0] > 2.5) { sp -= perp[j][1]; sy -= perp[j][2]; j++; } if (perp[i][0] - perp[0][0] > 2.4) { best = Math.max(best, sp / (i - j + 1)); bestY = Math.max(bestY, sy / (i - j + 1)); } }
  return { samples: out, touches, maxW, perpMax: best, yawMax: bestY };
}
// ---------- مشاهد ----------
const sines = (r, n, f0, f1) => Array.from({ length: n }, () => ({ f: f0 + r() * (f1 - f0), p: r() * 6.28, a: .5 + r() }));
const bl = (L, t) => L.reduce((s, q) => s + q.a * Math.sin(2 * Math.PI * q.f * t + q.p), 0) / Math.sqrt(L.length / 2 || 1);
// ماشي: n خطوة بإيقاع f (±jit)، Av رأسي، wrist = ميل رسغ مع الخطوة (درجات)، aim = {yaw, pitch, roll (درجات), f هرتز}، turn درجة/ث (ناصية في النص)
export function walkScn({ seed = 1, n = 10, f = 1, Av = 1, Af, Al, wrist = 5, aim = { yaw: 0, pitch: 0, roll: 0, f: .35 }, jit = .1, pre = 1, post = 1, turn = 0, turnAt = .5 }) {
  const r = rng(seed * 31 + 7), gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
  const T = Array.from({ length: n }, () => Math.max(.45 / f, 1 / f * (1 + gauss() * jit))), K = Array.from({ length: n }, () => 1 + gauss() * .12);
  const ends = []; let acc = pre; for (const x of T) { acc += x; ends.push(acc); } const total = acc + post, ph = r() * 6.28, ph2 = r() * 6.28, ph3 = r() * 6.28;
  let h = 0; Af ??= .6 * Av; Al ??= .35 * Av; const f2 = aim.f * (.8 + .4 * r());
  const scn = (t, dt) => {
    let lin = [0, 0, 0], wr = 0; const i = ends.findIndex(e => t < e), inW = t >= pre && i >= 0;
    if (inW) { const t0 = i ? ends[i - 1] : pre, x = (t - t0) / T[i], k = K[i], av = k * Av * (-Math.cos(2 * Math.PI * x) + .25 * Math.sin(4 * Math.PI * x + .6)), af = k * Af * Math.sin(2 * Math.PI * x - 1.2), al = k * Al * Math.sin(Math.PI * (i + x)), c = Math.cos(h * D), s = Math.sin(h * D);
      lin = [af * -s + al * c, af * c + al * s, av]; wr = wrist * Math.sin(2 * Math.PI * x - .8); }
    const sm = (u, a, b) => { const q = Math.min(1, Math.max(0, (u - a) / (b - a))); return q * q * (3 - 2 * q); }, env = sm(t, pre - .5, pre) * (1 - sm(t, total - post, total - post + .5)); wr *= sm(t, pre, pre + .6) * (1 - sm(t, ends[n - 1] - .6, ends[n - 1]));
    if (turn && inW && (i + 1) / n > turnAt - .1 && (i + 1) / n < turnAt + .15) h += turn * dt;
    const a = env;
    return { lin, att: { h, yaw: a * aim.yaw * Math.sin(2 * Math.PI * f2 * t + ph), pitch: wr + a * aim.pitch * Math.sin(2 * Math.PI * f2 * 1.3 * t + ph2), roll: a * aim.roll * Math.sin(2 * Math.PI * f2 * .7 * t + ph3) } };
  }; scn.total = total; return scn;
}
export const stillScn = () => { const r = rng(5); const L = sines(r, 4, .1, .5); return t => ({ lin: [.04 * bl(L, t), .04 * bl(L, t + 3), .03 * bl(L, t + 7)], att: { h: 0, pitch: .4 * bl(L, t + 1), yaw: .4 * bl(L, t + 2), roll: .3 * bl(L, t + 5) } }); };
export const spinScn = (w, bob = .3) => { let h = 0; return (t, dt) => { h += w * dt; return { lin: [0, 0, bob * Math.sin(2 * Math.PI * 1.6 * t)], att: { h, pitch: 1.5 * Math.sin(2 * Math.PI * .4 * t) } }; }; };
export const tiltRhythmScn = (f, amp, rad = .06) => t => { const p = amp * Math.sin(2 * Math.PI * f * t), w2 = (2 * Math.PI * f) ** 2; return { lin: [0, 0, rad * amp * D * w2 * -Math.sin(2 * Math.PI * f * t) * .5], att: { h: 0, pitch: p } }; };
export const deskScn = seed => { const r = rng(seed * 13 + 1); let next = .5, burst = 0, bt = 0; const imp = []; return (t) => {
  while (t >= next) { if (burst > 0) { imp.push([next, (4 + r() * 12) * (r() < .5 ? -1 : 1)]); burst--; next += bt * (1 + (r() - .5) * .1); } else { imp.push([next, (3 + r() * 14)]); if (r() < .15) { burst = 4 + Math.floor(r() * 8); bt = .15 + r() * .5; } next += .3 + r() * 2; } }
  let z = 0, x = 0; for (const [ti, A] of imp) { const d = t - ti; if (d >= 0 && d < .25) { const e = Math.exp(-d / .04); z += A * e * Math.cos(2 * Math.PI * 22 * d); x += .3 * A * e * Math.cos(2 * Math.PI * 17 * d); } } while (imp.length && t - imp[0][0] > .3) imp.shift();
  return { lin: [x, 0, z], att: { h: 0, pitch: 0 }, flat: true }; }; };
export const rockScn = (f, ang, ax) => t => { const w = 2 * Math.PI * f; return { lin: [ax * Math.sin(w * t), 0, .25 * ax * Math.cos(2 * w * t)], att: { h: 0, pitch: ang * Math.sin(w * t) } }; };
export const carScn = (rms, seed) => { const r = rng(seed * 17 + 3), Lx = sines(r, 7, 1, 3), Ly = sines(r, 7, 1, 3), Lz = sines(r, 7, 1, 3), Lp = sines(r, 4, .5, 3); const bump = []; let nb = 2 + r() * 4; let h = 0; return (t, dt) => { if (t > nb) { bump.push(t); nb += 2 + r() * 5; } while (bump.length && t - bump[0] > .3) bump.shift(); let b = 0; for (const t0 of bump) b += 5 * Math.sin(Math.PI * (t - t0) / .15) * ((t - t0) < .15 ? 1 : 0);
  h += (6 * Math.sin(.2 * t)) * dt; return { lin: [rms * bl(Lx, t), rms * bl(Ly, t), rms * bl(Lz, t) + b], att: { h, pitch: 1.2 * rms * bl(Lp, t), roll: .8 * rms * bl(Lp, t + 9), yaw: .5 * rms * bl(Lp, t + 4) } }; }; };
// واقف بيصوّب وبيضرب: لفّ التصويب هادي بين أهداف، وكل طلقة ارتداد (دفعة تسارع للخلف + رفعة ميل)، burst: طلقات/ث
export const shootScn = ({ seed, rate = [.4, 1.2], burst = 0, kick = 5, rec = 5, aimSpan = 25, sway = .08, vert = .15 }) => { const r = rng(seed * 101 + 9), L = sines(r, 3, .15, .5); let tgt = 0, y = 0, vy = 0, nextT = 0, nextS = .5, shots = []; const sc = (t, dt) => {
  if (t > nextT) { tgt = (r() - .5) * 2 * aimSpan; nextT = t + .5 + r() * 2; } vy += ((tgt - y) * 30 - vy * 9) * dt; y += vy * dt; let touch = false;
  if (t >= nextS) { shots.push(t); touch = true; if (burst && r() < .4) { for (let k = 1; k < 8; k++) shots.push(t + k / burst); } nextS = t + (rate[0] + r() * (rate[1] - rate[0])) * (burst ? 2.5 : 1); }
  let ax = 0, pk = 0, tc = false; for (const t0 of shots) { const d = t - t0; if (d >= -.001 && d < .3) { ax += rec * (1 + .3 * gauss2(r)) * Math.sin(Math.PI * Math.min(1, d / .09)) * (d < .09 ? 1 : 0); pk += kick * Math.exp(-d / .08) * Math.min(1, d / .02 + .1); } if (Math.abs(d) < .017) tc = true; } while (shots.length && t - shots[0] > .35) shots.shift();
  return { lin: [0, -ax * (1 - vert), ax * vert * 2], att: { h: 0, yaw: y + 1.5 * bl(L, t), pitch: 3 * bl(L, t + 5) + pk, roll: 1 * bl(L, t + 8) }, touch: tc }; }; return sc; };
const gauss2 = r => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
// هزّ إيد: اتجاه وسعة وإيقاع متلخبط، الرسغ بيلف معاه (غش)
export const mixScn = ({ seed, S = 1.6, f = [1.5, 2.6], rr = 8 }) => { const r = rng(seed * 53 + 2); let t1 = -1, T = 0, d = [1, 0, 0], a = 1, rr1 = 0; return t => { if (t >= t1 + T) { t1 = t; const ff = f[0] + r() * (f[1] - f[0]); T = 1 / ff; a = S * (.5 + r()); d = [r() * 2 - 1, r() * 2 - 1, (r() * 2 - 1) * 1.2]; rr1 = (r() - .5) * 2 * rr; } const x = 2 * Math.PI * (t - t1) / T, q = a * Math.sin(x); return { lin: [q * d[0], q * d[1], q * d[2]], att: { h: 0, pitch: .8 * rr1 * Math.sin(x), roll: .5 * rr1 * Math.sin(x) } }; }; };
// هزّ قطري منتظم
export const diagScn = ({ f = 1.8, Av = 1, H = 1, rot = 3, seed = 1 }) => { const r = rng(seed); const ph = r() * 6; return t => { const q = Math.sin(2 * Math.PI * f * t + ph); return { lin: [H * Av * q * .7, H * Av * q * .7, Av * q], att: { h: 0, pitch: rot * q, roll: rot * .6 * q } }; }; };
