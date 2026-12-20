// «نور الموبايل»: js/eye/beam.js على سلاسل مصنوعة بالكود.  node tests/beam.mjs [--n=60] [--rule='{"rise":30}']
// محاكاة بس: بتقيس إن الدالة بتفرّق نبضة عن رعشة إيد ولمبات وتلفزيون ولمعة متحركة. الكشّاف الحقيقي (قوته على البعيد، والشمس، وتأخيره) مابيتقاسش هنا، ده شغل torch.html.
// النجاح: 97% من النبضات متشافة، وأقل من 0.5% من المواعيد الفاضية فيها نبضة كدابة. «برّه بالنهار على البعيد» بيتكتب لوحده وشرطه 80%.
import { Watch, count, lagOf, cells, pct, phoneZone, PATCH, PULSE, EVERY } from '../js/eye/beam.js';
const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, N = +arg('n', 60), rule = JSON.parse(arg('rule', '{}')), n = PATCH.n; let bad = 0;
const ok = (name, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', name, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, R = (a, b) => a + (b - a) * rnd(), G = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.283 * rnd()), expo = m => -Math.log(1 - rnd()) * m;

// المكان: مستوى الخلفية، خشونتها، شوشرة الحساس (بعد ما الخانة تاخد أسطع بكسلات)، وسرعة الكاميرا
const PLACES = { 'نور عادي': { bg: [60, 130], tex: 22, noise: 2.5, fps: 30 }, 'ضلمة': { bg: [3, 14], tex: 4, noise: 6, fps: 20 }, 'برّه بالنهار': { bg: [120, 190], tex: 24, noise: 2, fps: 30 } };
// النقطة: قوتها فوق اللي وراها ونصف قطرها بالخانة. تقدير، مش قياس: البعيد أصغر وأضعف
const TORCH = { 'قريب': { k: [170, 255], r: [2, 4.5] }, 'بعيد': { k: [80, 170], r: [.7, 1.4] } };

// الخانة بتاخد أسطع بكسلات جواها (cells)، فالمسافة للنور بتتقاس من أقرب حافة للخانة مش من نصها
const far2 = (u, v) => Math.max(0, Math.abs(u) - .5) ** 2 + Math.max(0, Math.abs(v) - .5) ** 2;
function world(place, sec, { torch, lamps = 0, tv = false, glints = 0, pan = 0, shake = .35, gyro = true, mates = 0 }) {
  const P = PLACES[place], bg = R(...P.bg), tex = new Map(), dot = (x, y) => { const k = x * 4096 + y; let v = tex.get(k); if (v === undefined) tex.set(k, v = G() * P.tex * 1.5); return v; }, tile = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b; return (dot(a, b) * (1 - u) + dot(a + 1, b) * u) * (1 - v) + (dot(a, b + 1) * (1 - u) + dot(a + 1, b + 1) * u) * v; };
  const L = Array.from({ length: lamps }, () => ({ x: R(-6, n + 6), y: R(0, n), r: R(.9, 3), k: R(120, 400), hum: R(0, .16), w: R(.4, 9), p: R(0, 6.28) }));
  const T = tv && { x: R(-4, n - 8), y: R(2, n - 10), w: R(6, 15), h: R(4, 9), next: 0, v: [] };
  const Q = []; for (let t = expo(1000 / (glints || 1e-9)); t < sec * 1000; t += expo(1000 / glints)) { const a = R(0, 6.28), v = R(4, 26); Q.push({ t, len: R(60, 900), x: R(2, n - 2), y: R(2, n - 2), vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: R(.6, 1.8), k: R(60, 220) }); }
  const on = []; if (torch) { const t0 = R(900, 1900); for (let t = t0; t < sec * 1000 - 700; t += EVERY) on.push({ at: t, t: t + R(-35, 35), len: PULSE + R(-45, 45) }); } // ميعاد الأمر، والنور الحقيقي حواليه
  const D = torch && { x: R(9, n - 9), y: R(9, n - 9), k: R(...TORCH[torch].k), r: R(...TORCH[torch].r), bg: R(.3, .95) };   // ضهر الموبايل وإيد وجسم صاحبه: أغمق من المكان اللي وراه
  const F = []; let ex = 0, ey = 0, gain = 1, px = 0, py = 0; const ph = [R(0, 6), R(0, 6)], dir = R(0, 6.28);
  for (let t = 0; t < sec * 1000; t += 1000 / P.fps * R(.85, 1.15)) {
    ex = ex * .8 + G() * shake * .6; ey = ey * .8 + G() * shake * .6;                                     // غلطة الجيروسكوب والرعشة اللي مابتتحسبش
    const wx = Math.sin(t / 900 + ph[0]) * 2.5 + (pan ? Math.cos(dir) * Math.sin(t / 2600) * pan : 0), wy = Math.sin(t / 700 + ph[1]) * 2 + (pan ? Math.sin(dir) * Math.sin(t / 3100) * pan * .4 : 0);
    if (T && t >= T.next) { const v = R(10, 235), flat = rnd() < .4; T.v = Array.from({ length: 9 }, () => flat ? v : Math.max(5, Math.min(245, v + G() * 55))); T.next = t + (rnd() < .06 ? R(80, 400) : expo(2200) + 400); }
    const exp = 1000 / P.fps * R(.35, .9), lit = !D ? 0 : on.reduce((s, o) => s + Math.max(0, Math.min(t, o.t + o.len) - Math.max(t - exp, o.t)), 0) / exp, g = new Float32Array(n * n); // التعريض: جزء من الكادر ممكن يبقى منوّر بس
    // الموبايل في إيد واحد واقف: جسمه (حوالي 20 سنتي كل ناحية = 3 خانات على 11 متر) مغطّي اللمبات والتلفزيون اللي وراه
    let sum = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const X = x + wx + ex, Y = y + wy + ey; const body = D && (X - D.x) ** 2 + (Y - D.y) ** 2 < 10.5; let v = body ? bg * D.bg + tile(X, Y) * .5 : bg + tile(X, Y);
      if (!body) for (const l of L) { const d = far2(X - l.x, Y - l.y) / (l.r * l.r); if (d < 9) v += l.k * (1 + l.hum * Math.sin(t / 1000 * 6.283 * l.w + l.p)) * Math.exp(-d); }
      if (!body && T && X > T.x && X < T.x + T.w && Y > T.y && Y < T.y + T.h) v = T.v[Math.min(2, (X - T.x) / T.w * 3 | 0) + 3 * Math.min(2, (Y - T.y) / T.h * 3 | 0)] * (1 + .05 * Math.sin(t / 37));
      for (const q of Q) if (t > q.t && t < q.t + q.len) { const s = (t - q.t) / 1000, d = far2(X - q.x - q.vx * s, Y - q.y - q.vy * s) / (q.r * q.r); if (d < 9) v += q.k * Math.exp(-d); }
      if (lit) { const d = far2(X - D.x, Y - D.y) / (D.r * D.r); v += lit * (D.k * Math.exp(-d) + D.k * .07 * Math.exp(-d / 30)); } // النقطة ووهج خفيف حواليها
      v = Math.max(0, Math.min(255, v * gain + G() * P.noise)); g[y * n + x] = v; sum += v;
    }
    gain += (Math.max(.6, Math.min(1.5, bg / Math.max(3, sum / n / n))) ** .5 - gain) * .12;               // التعريض التلقائي
    F.push({ t, g, ox: gyro ? wx : 0, oy: gyro ? wy : 0 });
  }
  return { F, on };
}
// asks: المواعيد اللي اللعبة طلبت فيها ومضة. كل ميعاد بيتسأل عنه مرة واحدة بعده بـ300 مللي، زي اللعبة بالظبط
const play = (w, asks = []) => { const W = new Watch({ rule }), out = [], got = [], Q = [...asks]; for (const f of w.F) { out.push(...W.push(f.t, f.g, f.ox, f.oy)); while (Q.length && f.t > Q[0] + PULSE + 300) got.push(W.asked(Q.shift())); } return { out, got, W }; };

// ---------- النبضات المتشافة ----------
const t0 = process.hrtime.bigint(); let seen = 0, all = 0, sunS = 0, sunA = 0, ghosts = 0, frames = 0, free = 0, beats = 0; const table = [];
const HARD = { 'هادي': {}, 'رعشة إيد': { shake: .6 }, 'لمبات': { lamps: 3 }, 'تلفزيون': { tv: true }, 'لمعة متحركة': { glints: .3 }, 'كله مع بعض': { lamps: 2, tv: true, glints: .2, shake: .5 } };
for (const place in PLACES) for (const far in TORCH) for (const h in HARD) {
  let s = 0, a = 0; for (let i = 0; i < Math.ceil(N / 10); i++) { const w = world(place, 20, { torch: far, ...HARD[h] }), { out, got } = play(w, w.on.map(o => o.at)); frames += w.F.length; a += w.on.length; s += got.filter(Boolean).length; free += w.on.filter(o => out.some(e => Math.abs(e.t - o.at) < 130)).length; beats += w.on.length; ghosts += out.filter(e => !w.on.some(o => Math.abs(e.t - o.at) < 260)).length; }
  table.push([place, far, h, s, a]); if (place === 'برّه بالنهار' && far === 'بعيد') { sunS += s; sunA += a; } else { seen += s; all += a; }
}
for (const place in PLACES) for (const far in TORCH) console.log('    ', place.padEnd(13), far.padEnd(6), table.filter(r => r[0] === place && r[1] === far).map(r => `${r[2]} ${(r[3] / r[4] * 100).toFixed(0)}%`).join(' · '));
ok('النبضات المصنوعة: 97% متشافة في ميعادها', seen / all >= .97, { seen, all, pc: +(seen / all * 100).toFixed(1) });
console.log('     نفس النبضات من غير ميعاد (قراية المعمل في torch.html):', +(free / beats * 100).toFixed(1) + '%');
console.log('     برّه بالنهار وبعيد (مش داخل في الشرط: النقطة هناك أضعف من الشمس):', +(sunS / sunA * 100).toFixed(1) + '%');

// ---------- الكدابة: المنوّر مقفول ----------
const EMPTY = { 'لمبات والموبايل بيلف': { lamps: 4, pan: 26 }, 'لمبات من غير جيروسكوب': { lamps: 4, pan: 26, gyro: false }, 'تلفزيون': { tv: true, shake: .5 }, 'لمعة متحركة': { glints: .3, shake: .5 }, 'كله مع بعض وبيلف': { lamps: 3, tv: true, glints: .2, pan: 18, shake: .5 } };
let slots = 0, hit = 0, secs = 0, blind = 0; for (const place in PLACES) { const row = []; for (const h in EMPTY) { let b = 0, q = 0, z = 0, q1 = 0; for (let i = 0; i < Math.ceil(N / 10); i++) { const w = world(place, 30, EMPTY[h]), asks = Array.from({ length: 28 }, (_, i) => 1500 + i * 1000), { out, got } = play(w, asks), y = got.filter(Boolean).length; secs += 30; b += out.length; q += 30; slots += got.length; q1 += got.length; hit += y; z += y; } blind += b; row.push(`${h} ${(b / q * 120).toFixed(1)} (${(z / q1 * 100).toFixed(1)}%)`); } console.log('    ', place.padEnd(13), 'كدابة في دقيقتين (ومن المواعيد):', row.join(' · ')); }
ok('ميعاد فاضي: كدابة أقل من 0.5%', hit / slots < .005, { hit, slots, pc: +(hit / slots * 100).toFixed(2) });
console.log('     من غير ميعاد (معمل torch.html بس، والمقبول هناك واحدة):', (blind / secs * 120).toFixed(1), 'كدابة في دقيقتين، ومعظمها تلفزيون جوه المربع. اللعبة مابتستخدمهاش: بتسأل في الميعاد');
const us = Number(process.hrtime.bigint() - t0) / 1e3;

// ---------- الإيقاع والتأخير والخانات ----------
{ const L = (a, j = 0) => a.map((t, i) => ({ t: t + (i % 2 ? j : -j), k: 100 + i })), beat = L([1000, 3000, 5000, 7000, 9000, 11000, 13000, 15000, 17000, 19000], 40);
  let c = count(beat, 700, 20700); ok('الإيقاع: 10 من 10', c.seen === 10 && c.expect === 10 && !c.extra, c.seen + '/' + c.expect); c = count([...beat.slice(0, 3), ...beat.slice(5), { t: 8100, k: 50 }], 700, 20700); ok('نبضتين ضايعين وواحدة كدابة', c.seen === 8 && c.expect === 10 && c.extra === 1, [c.seen, c.expect, c.extra]);
  c = count(beat.map((e, i) => ({ ...e, t: e.t + i * 5 })), 700, 20700); ok('تايمر بيتأخر 5 مللي كل مرة', c.seen === 10 && !c.extra, c.seen); c = count([{ t: 1200 }, { t: 4900 }], 0, 20000); ok('لمعتين مش إيقاع', !c.ok && c.seen === 0 && c.extra === 2); ok('من غير أي نبضة', count([], 0, 20000).expect === 10); }
{ const S = [], lag = 130; for (let t = 0; t < 1500; t += 33) S.push({ t, v: 40 + (t > 500 + lag && t < 750 + lag + 20 ? 60 : 0) + (t % 2) }); const l = lagOf(S, 500, 750); ok('التأخير من صورة الحيطة', l && Math.abs(l.rise - lag) < 34 && Math.abs(l.fall - lag - 20) < 34 && l.len > 200 && l.len < 310, l && [Math.round(l.rise), Math.round(l.fall), Math.round(l.len)]); ok('الصورة مانوّرتش: null', lagOf(S.map(p => ({ ...p, v: 40 })), 500, 750) === null); ok('مفيش كادرات: null', lagOf([], 500, 750) === null); }
{ const s = 176, d = new Uint8ClampedArray(s * s * 4); for (const [x, y] of [[90, 62], [91, 62], [90, 63]]) d.fill(255, (y * s + x) * 4, (y * s + x) * 4 + 3); const g = cells(d, s), c = (62 * n / s | 0) * n + (90 * n / s | 0); ok('نقطة 3 بكسل مابتضيعش في الخانة', g[c] > 80 && g.filter(v => v > 1).length === 1, Math.round(g[c])); }
{ const z = phoneZone(.2, .2, 100); ok('مكان الومضة = موبايله: راس', z?.zone === 'head' && z.part === 'phone' && !phoneZone(.5, 0, 100) && !phoneZone(0, 0, 500) && phoneZone(.6, 0, 100, .3)?.zone === 'head'); }
ok('p95', pct([5, 1, 3, 2, 4], .95) === 5 && pct([], .5) === null && pct([1, 2, 3], .5) === 2);
{ const W = new Watch(), g = new Float32Array(n * n).fill(90); let e = null; for (let t = 0; t < 3000; t += 33) { const h = g.slice(); if (t > 1500) h.fill(200); e ||= W.push(t, h)[0]; } ok('نور الأوضة اتفتح وفضل مفتوح: مش نبضة', !e, W.drop); }
console.log(`${bad ? 'فشل ' + bad : 'كله عدّى'} · كادرات النبضات ${frames} · ${(us / 1e6).toFixed(1)} ثانية شاملة المحاكاة`); process.exit(bad ? 1 : 0);
