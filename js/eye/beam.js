// «نور الموبايل» (EYE_PLAN 12.5 ب): دوال صافية بتقرا نبضة كشّاف من مربعات صغيرة في كادر الكاميرا. من غير متصفح، عشان تتقاس على الماك (tests/beam.mjs).
// اللي داخل أرقام سطوع، واللي طالع أرقام: إمتى، وفين في المربع، وقد إيه قوية. مفيش صورة بتتخزن.
export const PULSE = 250, EVERY = 2000;      // طول النبضة، وأقل وقت بين نبضتين في المعمل (مللي)
export const PATCH = { n: 32, deg: 10 };     // مربع الفُرجة: 32×32 خانة على 10 درجات، يعني الخانة حوالي ثلث درجة
export const RULE = {
  keep: 900,        // الخلفية = وسيط آخر كام مللي. أطول من 3 نبضات، فالنبضة نفسها مابتدخلش في الوسيط
  look: 9,          // كام لقطة من الماضي بتدخل في الوسيط
  near: 2,          // نور كان موجود على بُعد خانتين أو أقل مايتحسبش جديد: رعشة الإيد
  rise: 32,         // أقل قوة للنقطة فوق الخلفية (من 255)
  over: 2.1,        // ولازم تعدّي ضعف الشوشرة اللي المكان ده متعوّد عليها
  trust: .35,       // قد إيه لازم الإزاحة تبان في الصورة عشان نصدّقها فوق الجيروسكوب
  back: 20,         // المكان يرجع لسطوعه الأول بعد النبضة (من 255). قناة التلفزيون اللي قلبت مابترجعش
  loose: 1.4,       // نفس الحد لما الصورة ضلمة أو سادة والتثبيت من الجيروسكوب بس
  move: .7,         // النص التاني من النبضة في مكان النص الأول (بالخانة). اللي بيمشي لمعة
  roam: 2.4,        // وأقصى انتشار للنقطة كلها
  still: .7,        // وأقصى حركة ليها بين نص الميعاد الأول والتاني (بالخانة)
  sway: 1.2,        // ونفس الحد لما التثبيت من الجيروسكوب بس
  ask: 18,          // أقل قوة للنقطة لما الميعاد معروف (asked)
  slack: 75,        // فرق الميعاد المسموح في اللعبة بعد ما التأخير اتقاس (مللي)
};

const mid = a => { a.sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; };
export const pct = (a, p) => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.max(0, Math.ceil(b.length * p) - 1))]; };

// بكسلات مربع (RGBA، ضلعه s) → n×n خانة، كل خانة متوسط أسطع 3 بكسلات فيها. المتوسط العادي بيدفن نقطة صغيرة على 11 متر
export function cells(d, s, n = PATCH.n, out = new Float32Array(n * n)) {
  const a = new Float32Array(n * n), b = new Float32Array(n * n); out.fill(0);
  for (let y = 0; y < s; y++) { const r = Math.min(n - 1, y * n / s | 0) * n; for (let x = 0; x < s; x++) { const k = (y * s + x) * 4, v = d[k] * .3 + d[k + 1] * .6 + d[k + 2] * .1, c = r + Math.min(n - 1, x * n / s | 0); if (v > a[c]) { out[c] = b[c]; b[c] = a[c]; a[c] = v; } else if (v > b[c]) { out[c] = b[c]; b[c] = v; } else if (v > out[c]) out[c] = v; } }
  for (let c = 0; c < out.length; c++) out[c] = (out[c] + a[c] + b[c]) / 3; return out;
}

// كل خانة = أسطع واحدة حواليها. بيتعمل قبل الوسيط الزمني: لمبة صغيرة بترعش مع الإيد لازم تفضل في الخلفية، والوسيط لوحده بيمسحها
function widen(g, n, r) {
  const a = new Float32Array(n * n), o = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let m = 0; for (let i = Math.max(0, x - r); i <= Math.min(n - 1, x + r); i++) { const v = g[y * n + i]; if (v > m) m = v; } a[y * n + x] = m; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let m = 0; for (let i = Math.max(0, y - r); i <= Math.min(n - 1, y + r); i++) { const v = a[i * n + x]; if (v > m) m = v; } o[y * n + x] = m; }
  return o;
}

// بيتفرّج على مربع واحد كادر ورا كادر. push بترجع النبضات اللي خلصت في الكادر ده: [{ t, len, k, x, y }]
// كل نقطة جديدة بتتتبع لوحدها، فلمعة أو تلفزيون في نفس اللحظة مابيضيّعوش النبضة
export class Watch {
  constructor({ n = PATCH.n, pulse = PULSE, rule } = {}) { this.n = n; this.p = pulse; this.r = { ...RULE, ...rule }; this.base = new Float32Array(n * n); this.diff = new Float32Array(n * n); this.reset(); }
  reset() { this.log = []; this.hist = []; this.runs = []; this.wait = []; this.key = this.at0 = null; this.wx = this.wy = 0; this.prev = null; this.k = 0; this.thr = this.r.rise; this.drop = { short: 0, long: 0, moved: 0, level: 0 }; }
  // g: الخانات. ox وoy: المربع نفسه اتحرك في العالم قد إيه بالخانة (من الجيروسكوب)، من أي نقطة بداية
  push(t, g, ox = 0, oy = 0) {
    [ox, oy] = this.settle(t, g, ox, oy); const r = this.r, L = this.log, f = { t, ox, oy, g: Float32Array.from(g), w: widen(g, this.n, r.near), c: widen(g, this.n, 1) }, ready = this.compare(f, g), out = []; f.sure = this.sure; L.push(f); while (L.length > 2 && L[0].t < t - r.keep) L.shift();
    for (const { e, R } of this.wait) { const a = this.level(f, R.x, R.y); if (a !== null && Math.abs(a - R.pre) <= Math.max(r.back, R.k * .25)) out.push(e); else this.drop.level++; } this.wait.length = 0;
    if (!ready) { this.k = 0; this.runs.length = 0; this.prev = t; return out; }
    const H = this.hist; while (H.length && H[0].t < t - 2500) H.shift(); const thr = this.thr = Math.max(r.rise, mid(H.map(h => h.k)) * r.over); this.k = 0;
    for (const R of this.runs) { const s = this.peak(R.x - ox, R.y - oy, 2.5); R.now = s && s.k >= Math.max(R.thr * .55, R.k * .35) ? s : null; if (R.now) this.add(R, s, t, ox, oy); else { const e = this.close(R, t); if (e) this.wait.push({ e, R }); } }
    this.runs = this.runs.filter(R => R.now); for (const R of this.runs) this.k = Math.max(this.k, R.now.k);
    for (let i = 0; i < 4; i++) { const s = this.peak(); if (!s) break; this.k = Math.max(this.k, s.k); if (s.k < thr) break; const R = { t0: t, before: this.prev, thr, pts: [], k: 0 }; this.add(R, s, t, ox, oy); const was = L.slice(-5, -1).map(q => this.level(q, R.x, R.y)).filter(v => v !== null); R.pre = was.length ? mid(was) : 0; this.runs.push(R); }
    if (!this.runs.length) H.push({ t, k: this.k }); this.prev = t; return out;
  }
  add(R, s, t, ox, oy) { if (!this.sure) R.loose = true; if (Math.min(s.x, s.y) < 2 || Math.max(s.x, s.y) > this.n - 3) R.edge = true; R.x = s.x + ox; R.y = s.y + oy; R.last = t; R.k = Math.max(R.k, s.k); R.pts.push({ t, k: s.k, x: R.x, y: R.y }); }
  // سطوع مكان في العالم في كادر معيّن (متوسط 3×3)، أو null لو برّه المربع
  level(f, x, y) { const n = this.n, X = Math.round(x - f.ox), Y = Math.round(y - f.oy); if (X < 1 || Y < 1 || X > n - 2 || Y > n - 2) return null; let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += f.g[(Y + b) * n + X + a]; return s / 9; }
  // الجيروسكوب بيقول المربع اتحرك قد إيه، والباقي (رعشة، وغلطة حساس) بيتعرف من مقارنة الكادر بكادر ثابت من نص ثانية أو أقل.
  // كادر واحد ثابت للمقارنة، مش اللي قبله على طول: الغلطة الصغيرة مابتتجمعش. صورة سادة أو ضلمة: نصدّق الجيروسكوب
  settle(t, g, ox, oy) {
    const n = this.n, K = this.key, last = this.at0; this.at0 = { ox, oy }; if (!K || !last) { this.key = { t, g: Float32Array.from(g), x: this.wx, y: this.wy }; return [this.wx, this.wy]; }
    const px = this.wx + ox - last.ox, py = this.wy + oy - last.oy, dx = px - K.x, dy = py - K.y, X0 = Math.round(dx), Y0 = Math.round(dy), S = 3, w = 2 * S + 1, C = new Float32Array(w * w); let i0 = 0;
    for (let b = 0; b < w; b++) for (let a = 0; a < w; a++) { const sx = X0 + a - S, sy = Y0 + b - S; let s = 0, m = 0; for (let y = 0; y < n; y++) { const Y = y + sy; if (Y < 0 || Y >= n) continue; for (let x = y & 1; x < n; x += 2) { const X = x + sx; if (X < 0 || X >= n) continue; const v = Math.abs(g[y * n + x] - K.g[Y * n + X]); s += v < 40 ? v : 40; m++; } } C[b * w + a] = m > 120 ? s / m : 1e6; if (C[b * w + a] < C[i0]) i0 = b * w + a; }
    let best = i0, low = 1e9; for (let i = 0; i < C.length; i++) { const v = C[i] + C[i0] * .05 * Math.hypot(X0 + i % w - S - dx, Y0 + (i / w | 0) - S - dy); if (v < low) { low = v; best = i; } }
    const a = best % w, b = best / w | 0, fit = (l, c, r) => l > 1e5 || r > 1e5 || l < c || r < c || l + r - 2 * c < c * this.r.trust ? null : .5 * (l - r) / Math.max(l - c, r - c); let mx = dx, my = dy;
    if (C[best] < 1e5) { const fx = a > 0 && a < w - 1 ? fit(C[best - 1], C[best], C[best + 1]) : null, fy = b > 0 && b < w - 1 ? fit(C[best - w], C[best], C[best + w]) : null; if (fx !== null) mx = X0 + a - S + fx; if (fy !== null) my = Y0 + b - S + fy; this.sure = fx !== null && fy !== null; } else this.sure = false;
    this.wx = K.x + mx; this.wy = K.y + my; if (t - K.t > 450 || Math.hypot(mx, my) > 8) this.key = { t, g: Float32Array.from(g), x: this.wx, y: this.wy };
    return [this.wx, this.wy];
  }
  // فرق الكادر ده عن خلفيته في كل خانة. false لو لسه مفيش تاريخ كفاية
  compare(f, g) {
    const n = this.n, r = this.r, L = this.log; if (L.length < 4 || f.t - L[0].t < r.keep * .55) return false;
    const F = [], step = Math.max(1, L.length / r.look), B = this.base, D = this.diff, buf = [], e = r.near, gs = [], bs = []; for (let i = 0; i < L.length; i += step) { const q = L[i | 0]; F.push({ w: q.w, dx: Math.round(f.ox - q.ox), dy: Math.round(f.oy - q.oy) }); } const need = Math.ceil(F.length * .6);
    // الخانة اللي جنب حافة الكادر القديم مش معروف كان جنبها إيه، فاللي داخل من هناك مش نور جديد
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { buf.length = 0; for (const q of F) { const X = x + q.dx, Y = y + q.dy; if (X < e || Y < e || X >= n - e || Y >= n - e) continue; const v = q.w[Y * n + X]; let i = buf.length; buf.push(v); while (i > 0 && buf[i - 1] > v) { buf[i] = buf[i - 1]; i--; } buf[i] = v; } const c = y * n + x; B[c] = buf.length >= need ? buf[buf.length >> 1] : -1; if (B[c] >= 0 && (x + y) % 3 === 0) { gs.push(f.w[c]); bs.push(B[c]); } }
    if (gs.length < 30) return false;                                       // الموبايل لفّ بسرعة: معظم المربع لسه جديد
    const gain = Math.min(3, Math.max(1, (mid(gs) + 4) / (mid(bs) + 4)));   // الكاميرا فتّحت الصورة كلها: ده مش نور جديد
    for (let c = 0; c < n * n; c++) D[c] = B[c] < 0 ? -1 : g[c] - B[c] * gain; return true;
  }
  // اللعبة: الومضة اتطلبت، فميعادها معروف (الحَكَم قال إمتى، والتأخير اتقاس في اللوبي). سؤال واحد بدل الفُرجة: فيه مكان نوّر طول الميعاد ده وكان ضلمة قبله وبعده؟
  // بتتنادى مرة واحدة بعد النبضة بـ300 مللي، ومن السجل اللي موجود. بترجع { k, x, y } ومكانها بإحداثيات آخر كادر، أو null
  asked(at, len = this.p) {
    const n = this.n, j = this.r.slack, L = this.log, N = L[L.length - 1], pick = (a, b) => L.filter(f => f.t >= a && f.t <= b), pre = pick(at - 330, at - j * .7), lit = pick(at + j, at + len - j * .6), post = pick(at + len + j * 1.8, at + len + 330); if (pre.length < 2 || lit.length < 2 || post.length < 2) return null;
    const see = (f, x, y, k) => { const X = x + Math.round(N.ox - f.ox), Y = y + Math.round(N.oy - f.oy); return X < 2 || Y < 2 || X > n - 3 || Y > n - 3 ? -1 : f[k][Y * n + X]; }, D = this.diff, avg = F => mid(F.map(f => mid(Array.from(f.w)))), gain = Math.max(1, Math.min(2, (avg(lit) + 4) / (Math.max(avg(pre), avg(post)) + 4)));
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let lo = 1e9, hi = 0, ok = true; for (const f of lit) { const v = see(f, x, y, 'c'); if (v < 0) ok = false; else if (v < lo) lo = v; } if (ok) for (const F of [pre, post]) for (const f of F) { const v = see(f, x, y, 'w'); if (v < 0) ok = false; else if (v > hi) hi = v; } D[y * n + x] = ok ? lo - hi * gain : -1; }
    // واللي بيمشي لمعة: مكان النقطة في نص الميعاد الأول زي مكانها في نصه التاني. لو أعلى نقطة لمعة بنبص على اللي بعدها
    for (let i = 0; i < 3; i++) {
      const s = this.peak(); if (!s || s.k < this.r.ask) return null; const X = Math.round(s.x), Y = Math.round(s.y), dark = [...pre, ...post];
      const spot = F => { const V = []; let top = 0, a = 0, b = 0, m = 0, ux = 0, uy = 0; for (const f of F) { const x = N.ox - f.ox, y = N.oy - f.oy; ux += (Math.round(x) - x) / F.length; uy += (Math.round(y) - y) / F.length; } for (let q = 0; q < 49; q++) { const x = X + q % 7 - 3, y = Y + (q / 7 | 0) - 3, at = G => { let k = 0, c = 0; for (const f of G) { const v = see(f, x, y, 'g'); if (v >= 0) { k += v; c++; } } return c ? k / c : 0; }, v = at(F) - at(dark) * gain; V.push(v); if (v > top) top = v; } V.forEach((v, q) => { const w = v - top * .35; if (w > 0) { a += w * (q % 7); b += w * (q / 7 | 0); m += w; } }); return [a / m + ux, b / m + uy]; };
      const h = lit.length >> 1, A = spot(lit.slice(0, h)), B = spot(lit.slice(-h)); s.drift = Math.hypot(A[0] - B[0], A[1] - B[1]); s.loose = lit.filter(f => !f.sure).length * 2 >= lit.length; if (s.drift <= (s.loose ? this.r.sway : this.r.still)) return s;
    }
    return null;
  }
  // أعلى نقطة في المربع، أو حوالين مكان (بالخانة). اللي اتقرت بتتمسح عشان اللي بعدها تبان: { k, x, y }
  peak(px, py, rad) {
    const n = this.n, D = this.diff, near = rad !== undefined, x0 = near ? Math.max(0, Math.ceil(px - rad)) : 0, x1 = near ? Math.min(n - 1, Math.floor(px + rad)) : n - 1, y0 = near ? Math.max(0, Math.ceil(py - rad)) : 0, y1 = near ? Math.min(n - 1, Math.floor(py + rad)) : n - 1; let k = 0, ax = -1, ay = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (D[y * n + x] > k) { k = D[y * n + x]; ax = x; ay = y; } if (ax < 0) return null;
    let sx = 0, sy = 0, sw = 0; const cut = k * .5; for (let y = Math.max(0, ay - 5); y <= Math.min(n - 1, ay + 5); y++) for (let x = Math.max(0, ax - 5); x <= Math.min(n - 1, ax + 5); x++) { const c = y * n + x, v = D[c]; if (v >= cut) { sx += x * v; sy += y * v; sw += v; } if (Math.abs(x - ax) < 5 && Math.abs(y - ay) < 5) D[c] = -1; }
    return { k, x: sx / sw, y: sy / sw };
  }
  // النور نزل: كان نبضة ولا حاجة تانية؟ نبضة = طولها مظبوط ومامشيتش
  close(R, t) {
    const most = t - (R.before ?? R.t0), least = R.last - R.t0, P = this.p, d = this.drop; // الطول الحقيقي بين الاتنين، حسب سرعة الكاميرا
    if (most < P * .5) { d.short++; return null; } if (least > P * 1.5) { d.long++; return null; }
    const S = R.pts.filter(p => p.k >= R.k * .5), h = Math.max(1, S.length >> 1), avg = (L, k) => L.reduce((s, p) => s + p[k], 0) / L.length, A = S.slice(0, h), B = S.length > 1 ? S.slice(-h) : A, dx = avg(B, 'x') - avg(A, 'x'), dy = avg(B, 'y') - avg(A, 'y');
    if (R.edge || Math.hypot(dx, dy) > (R.loose ? this.r.loose : this.r.move) || Math.hypot(Math.max(...S.map(p => p.x)) - Math.min(...S.map(p => p.x)), Math.max(...S.map(p => p.y)) - Math.min(...S.map(p => p.y))) > this.r.roam) { d.moved++; return null; }
    return { t: R.t0, len: (most + least) / 2, k: Math.round(R.k), x: avg(S, 'x'), y: avg(S, 'y') };
  }
}

// مكان النقطة هو مكان موبايل اللاعب، والضرب عليه يتحسب راس (قرار إسلام). x وy: درجات من العلامة، من نتيجة نبضة اتشافت في ميعادها. مش متوصّلة باللعبة: دي لخ5
export const LAMP = { r: .35, live: 400 };   // نصف قطر القرص بالدرجات، ولحد كام مللي بعد النبضة
export const phoneZone = (x, y, age, radius = 0) => age >= 0 && age <= LAMP.live && Math.hypot(x, y) <= LAMP.r + radius ? { zone: 'head', part: 'phone' } : null;

// المعمل: الموبايلين مابيكلموش بعض، فالشايف بيطلّع الإيقاع لوحده: أحسن ميعاد بيتكرر كل every، واللي برّه الإيقاع كدابة
export function count(list, from, to, { every = EVERY, pulse = PULSE, tol = 200 } = {}) {
  const off = (t, p) => { const d = ((t - p) % every + every) % every; return d > every / 2 ? d - every : d; };
  let best = [], phase = null; for (const e of list) { const a = list.filter(q => Math.abs(off(q.t, e.t)) <= tol); if (a.length > best.length) { best = a; phase = e.t; } }
  if (best.length) phase += mid(best.map(e => off(e.t, phase)));
  const wide = Math.floor((to - from) / every); if (best.length < 3) return { ok: false, expect: wide, seen: 0, extra: list.length, hits: [] }; // أقل من 3 مش إيقاع
  const first = Math.ceil((from - phase) / every), last = Math.floor((to - pulse * 1.6 - phase) / every), slots = new Map(); let extra = 0;
  for (const e of list) { const s = Math.round((e.t - phase) / every), good = Math.abs(off(e.t, phase)) <= tol && s >= first && s <= last; if (good && !slots.has(s)) slots.set(s, e); else if (good || Math.abs(off(e.t, phase)) > tol) extra++; }
  return { ok: true, expect: Math.max(0, last - first + 1), seen: slots.size, extra, hits: [...slots.values()] };
}

// تأخير الكشّاف من سطوع كادر المنوّر نفسه وهو باصص على حيطة: من الأمر لحد نص الطلوع، ومن الأمر لحد نص النزول. null لو الصورة مانوّرتش
export function lagOf(S, on, off) {
  const before = S.filter(p => p.t > on - 600 && p.t <= on).map(p => p.v), during = S.filter(p => p.t > on && p.t < off + 700); if (before.length < 3 || during.length < 4) return null;
  const lo = mid(before), hi = Math.max(...during.map(p => p.v)); if (hi - lo < Math.max(5, lo * .07)) return null;
  const half = (lo + hi) / 2, cross = (a, b) => a.t + (half - a.v) / (b.v - a.v || 1) * (b.t - a.t); let up = null, down = null;
  for (let i = 1; i < during.length; i++) { const a = during[i - 1], b = during[i]; if (up === null && a.v < half && b.v >= half) up = cross(a, b); if (up !== null && a.v >= half && b.v < half) down = cross(a, b); }
  if (up === null && during[0].v >= half) up = during[0].t; return up === null ? null : { rise: up - on, fall: down === null ? null : down - off, len: down === null ? null : down - up, gain: hi - lo };
}
