// البوصلة (js/heading.js) بإشارات متولّدة بالحساب، من غير متصفح ولا موبايل: node tests/heading.mjs
// الحقيقة معروفة: اتجاه الكاميرا وميلها ومسكة الموبايل. منها بنطلّع أحداث زي المتصفح، ونقارن اللي الموديول بيقوله.
// القاعدة في كل لحظة من كل حالة: مفيش ok:true بخطأ أكبر من 25. وفي الآخر بنكسر الكود عن قصد كذا مرة، وكل كسرة لازم تتمسك.
// ده حساب مش موبايل: سلوك iPhone وهو واقف مش متوثّق، فالاختبار بيجرّب كذا احتمال ليه.
import '../tools/three-node.mjs';
import { readFileSync } from 'node:fs';
const { Euler, Quaternion, Vector3 } = await import('three'), { Motion } = await import('../js/motion.js'), { radar } = await import('../js/rules/extras.js');
let T = 1e5, seed = 7, quiet = false, bad = 0; const RAD = Math.PI / 180, rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, jig = a => (rnd() * 2 - 1) * a;
Object.defineProperty(globalThis, 'performance', { value: { now: () => T }, configurable: true }); globalThis.window ||= {}; globalThis.addEventListener = () => { }; globalThis.screen = { orientation: { angle: 0 } };
const check = (n, ok, v = '') => { if (!ok) bad++; if (!quiet) console.log(ok ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); };
const wrap = a => (a % 360 + 360) % 360, gap = (a, b) => ((a - b) % 360 + 540) % 360 - 180, X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), ax = (v, d) => new Quaternion().setFromAxisAngle(v, d * RAD);

// مثال W3C الرسمي (A.1 Calculating compass heading) زي ما هو: حَكَم مستقل على المولّد
function w3c(alpha, beta, gamma) { const x = beta * RAD, y = gamma * RAD, z = alpha * RAD, cY = Math.cos(y), cZ = Math.cos(z), sX = Math.sin(x), sY = Math.sin(y), sZ = Math.sin(z), Vx = -cZ * sY - sZ * sX * cY, Vy = -sZ * sY + cZ * sX * cY; let h = Math.atan(Vx / Vy); if (Vy < 0) h += Math.PI; else if (Vx < 0) h += 2 * Math.PI; return h / RAD; }
// مسكة الموبايل: زاوية الشاشة. 90 و270 بالعرض في الناحيتين، و0 بالطول
const HOLDS = { 'عرض يمين': 90, 'عرض شمال': 270, طول: 0 };
// لفّة الجهاز من اتجاه الكاميرا وميلها (فوق موجب) وميلة الإيد، وزوايا الحدث منها بحدود المواصفة
function device({ yaw, pitch, roll = 0 }, angle) { return ax(Y, -yaw).multiply(ax(X, pitch)).multiply(ax(Z, roll)).multiply(ax(Z, angle)); }
function angles(q) { const e = new Euler().setFromQuaternion(q.clone().multiply(ax(X, 90)), 'YXZ'); let a = e.y / RAD, b = e.x / RAD, g = -e.z / RAD; if (g >= 90 || g < -90) { a += 180; b = 180 - b; g += g < 0 ? 180 : -180; } return { alpha: wrap(a), beta: b > 180 ? b - 360 : b, gamma: g }; }
const flat = q => { const v = new Vector3(0, 1, 0).applyQuaternion(q); return Math.atan2(v.x, -v.z) / RAD; }, cam = q => { const v = new Vector3(0, 0, -1).applyQuaternion(q); return Math.atan2(v.x, -v.z) / RAD; };
// iPhone وهو واقف: تلات احتمالات. top الراس دايمًا (المكتوب)، cam بيقلب على الكاميرا، odd حاجة تالتة مانعرفهاش
const APPLE = { top: q => flat(q), cam: q => Math.abs(new Vector3(0, 0, 1).applyQuaternion(q).y) > .707 ? flat(q) : cam(q), odd: q => Math.abs(new Vector3(0, 0, 1).applyQuaternion(q).y) > .707 ? flat(q) : flat(q) + 45 };

// حالة واحدة. pose(s) الحقيقة بالثانية، err(s) خطأ البوصلة، os: android | native (مفيش نسبي) | rel (نسبي بس) | top | cam | odd
function run(C, { os = 'android', sec = 10, pose, angle = 90, err = () => 0, noise = 0, drift = .02, zero = rnd() * 360, acc = () => 10, feed = () => true, rel = () => true, from = 0, lag = 250, step }) {
  T = 1e5; const mo = new Motion(), c = new C(mo), R = { on: 0, n: 0, max: 0, wrong: 0, err: 0, log: [] }, past = []; let last = null, jump = 0; mo.on = false; c.on = true; const ang = typeof angle === 'function' ? angle : () => angle, apple = APPLE[os];
  for (let i = 0; i < sec * 120; i++) {
    T += 1000 / 120; const s = i / 120, p = pose(s), a = ang(s), q = device(p, a), z = typeof zero === 'function' ? zero(s) : zero; screen.orientation.angle = a;
    if (i % 2 === 0) {
      const t = angles(q), e = { ...t, type: 'deviceorientation', alpha: wrap(t.alpha + z + drift * s), absolute: false };
      if (os === 'native') { e.alpha = wrap(t.alpha - err(s) + jig(noise)); e.absolute = true; }
      if (apple) { delete e.absolute; past.push([T, wrap(apple(q) + err(s) + jig(noise))]); while (past.length > 1 && past[1][0] <= T - lag) past.shift(); e.webkitCompassAccuracy = acc(s); e.webkitCompassHeading = acc(s) < 0 ? 0 : past[0][1]; if (!feed(s)) { delete e.webkitCompassHeading; delete e.webkitCompassAccuracy; } }
      if (rel(s)) { mo.read(e); c.read(e); }
      mo.update(1 / 60);
    } else if (os === 'android' && feed(s) && rel(s)) { const t = angles(q); c.read({ ...t, type: 'deviceorientationabsolute', alpha: wrap(t.alpha - err(s) + jig(noise)), absolute: true }); }
    step?.(s, c, mo);
    const h = c.heading(), d = h.ok ? Math.abs(gap(h.deg, p.yaw)) : 0; if (h.ok) { if (!(h.deg >= 0 && h.deg < 360) || !(h.acc >= 0)) R.wrong++; if (d > 25) R.wrong++; if (last != null) jump = Math.max(jump, Math.abs(gap(gap(h.deg, p.yaw), last))); last = gap(h.deg, p.yaw); } else { last = null; if (h.deg !== null) R.wrong++; }
    if (s >= from) { R.n++; if (h.ok) { R.on++; R.max = Math.max(R.max, d); } } R.log.push([s, h.ok, d, c.why]);
  }
  R.ok = R.on / R.n; R.jump = jump; R.why = c.why; return R;
}
const r1 = v => Math.round(v * 10) / 10, at = (R, a, b) => { const l = R.log.filter(x => x[0] >= a && x[0] < b); return l.filter(x => x[1]).length / l.length; };
// بيقرا الموبايل 5 ثواني (نايم)، ثم بيرفعه في ثانية
const lift = (yaw, pitch, o = {}, at = 5) => s => ({ yaw: typeof yaw === 'function' ? yaw(s) : yaw, pitch: s < at ? -70 : s < at + 1 ? -70 + (pitch + 70) * (s - at) : pitch, ...o });

function suite(C) {
  bad = 0; let wrong = 0; const go = o => { const R = run(C, o); wrong += R.wrong; return R; }, DIRS = [0, 45, 90, 135, 180, 225, 270, 315], TILT = [-40, 0, 40];
  // المولّد نفسه قدام مثال W3C
  { let m = 0; for (const yaw of DIRS) for (const pitch of TILT) for (const a of Object.values(HOLDS)) for (const roll of [0, 12]) { const t = angles(device({ yaw: yaw + 3, pitch, roll }, a)); m = Math.max(m, Math.abs(gap(w3c(t.alpha, t.beta, t.gamma), yaw + 3))); } check('المولّد مطابق لمثال W3C الرسمي', m < 1e-6); }
  // النضيف: 8 اتجاهات × المسكات × الميل
  for (const [os, n, L] of [['android', 'Android', HOLDS], ['top', 'iPhone (الراس)', HOLDS], ['cam', 'iPhone (الكاميرا وهو واقف)', HOLDS]]) for (const [name, angle] of Object.entries(L)) {
    let max = 0, on = 1; for (const yaw of DIRS) for (const pitch of TILT) for (const roll of [0, 12]) { const R = go({ os, angle, sec: 14, from: 8, pose: lift(yaw, pitch, { roll }) }); max = Math.max(max, R.max); on = Math.min(on, R.ok); }
    check(`${n}، ${name}: 8 اتجاهات وميل 40 فوق وتحت`, max < 3 && on === 1, { أقصى_خطأ: r1(max) });
  }
  { const R = go({ sec: 8, from: 3.5, pose: () => ({ yaw: 200, pitch: 5 }) }); check('Android من غير ما ينام: جاهز بعد 3 ثواني ونص', R.max < 3 && R.ok === 1 && at(R, 0, 2.5) === 0); }
  // رعشة ±5 درجات
  for (const os of ['android', 'top']) { let m = 0, on = 1, j = 0; for (const yaw of DIRS) { const R = go({ os, sec: 25, from: 8, noise: 5, pose: lift(yaw, 10) }); m = Math.max(m, R.max); on = Math.min(on, R.ok); j = Math.max(j, R.jump); } check(`رعشة ±5 (${os})`, m < 3 && on === 1 && j < .5, { أقصى_خطأ: r1(m), أقصى_نطّة: +j.toFixed(3) }); }
  // لفّ سريع: 400 درجة في الثانية يمين وشمال، وبعدين لفّة كاملة مستمرة
  for (const os of ['android', 'top', 'cam']) { const turn = s => s < 8 ? 100 : s < 14 ? 100 + 100 * Math.sin((s - 8) * 4) : 100 + 100 * Math.sin(24) + (s - 14) * 250, R = go({ os, sec: 20, from: 7, noise: 2, pose: lift(turn, 0) }); check(`لفّ سريع (${os})`, R.max < 5 && R.ok === 1, { أقصى_خطأ: r1(R.max) }); }
  // لفّ بطيء مستمر والبوصلة متأخرة ربع ثانية
  { const R = go({ os: 'top', sec: 40, from: 8, pose: lift(s => s * 30, 0) }); check('لفّ بطيء مستمر والبوصلة متأخرة', R.max < 10 && R.ok > .95, { أقصى_خطأ: r1(R.max) }); }
  // شذوذ مغناطيسي ثانيتين
  for (const os of ['android', 'top', 'cam']) for (const e of [-120, -90, 30, 60, 90, 180]) {
    const R = go({ os, sec: 24, from: 20, noise: 2, err: s => s > 14 && s < 16 ? e : 0, pose: lift(70, 10) }); check(`شذوذ ${e} ثانيتين (${os})`, at(R, 14.8, 16) < (os === 'android' ? .01 : 1.01) && R.ok === 1 && R.max < 3, { شغّال_وقته: r1(at(R, 14.8, 16)), خطأ_بعده: r1(R.max) });
  }
  { const R = go({ sec: 22, from: 18, err: s => s > 10 && s < 12 ? 50 * (s - 10) : s >= 12 && s < 14 ? 100 - 50 * (s - 12) : 0, pose: () => ({ yaw: 70, pitch: 0 }) }); check('شذوذ بيزيد ويقل بالراحة', R.max < 5 && R.ok === 1, { خطأ_بعده: r1(R.max) }); }
  for (const os of ['android', 'top']) { const R = go({ os, sec: 20, from: 14, err: s => s < 2 ? 70 : 0, pose: lift(70, 0, {}, 11) }); check(`شذوذ من أول لحظة (${os})`, R.max < 3 && R.ok === 1 && at(R, 0, 5) === 0); }
  { const R = go({ sec: 40, from: 34, pose: () => ({ yaw: 20, pitch: 0 }), zero: s => s < 12 ? 40 : 160 }); check('النسبي بدأ من صفر جديد: بيسكت وبعدين يرجع صح', at(R, 13.5, 15) === 0 && R.max < 3 && R.ok === 1); }
  for (const os of ['android', 'top']) { const R = go({ os, sec: 70, from: 60, noise: 2, err: s => s > 30 && s < 50 ? 60 : 0, pose: lift(70, 0) }); check(`شذوذ 20 ثانية بعد نص دقيقة لعب (${os})`, at(R, 31, 50) === 0 && R.max < 3 && R.ok === 1); }
  { const R = go({ sec: 70, from: 45, err: s => s < 8 ? 80 : 0, pose: () => ({ yaw: 70, pitch: 0 }) }); check('بدأ جنب حديد 8 ثواني وبعدين بِعِد: بيصلّح نفسه', R.max < 3 && R.ok === 1); wrong -= R.wrong; }   // أول 8 ثواني غلط ثابت، ومفيش حاجة في المتصفح تكشفه
  // حديد ثابت: القراية بتتغيّر مع اللفّ
  for (const v of [30, 45, 90]) for (const p0 of [0, 90]) { const y = s => p0 + v * s, R = go({ sec: 30, err: s => 60 * Math.sin(y(s) * RAD), pose: s => ({ yaw: y(s), pitch: 0 }) }); check(`مغناطيس في الجراب (60 درجة) وبيلفّ ${v} في الثانية من ${p0}`, R.wrong === 0, { شغّال: r1(R.ok) }); }
  // بيانات ناقصة
  { const R = go({ os: 'rel', pose: lift(50, 0) }); check('نسبي بس: مفيش اتجاه', R.on === 0 && R.why === 'none'); }
  { const R = go({ os: 'native', pose: lift(50, 0) }); check('مفيش جايرو (absolute في الحدث العادي): مفيش اتجاه', R.on === 0 && R.why === 'nogyro'); }
  for (const os of ['android', 'top']) { const R = go({ os, sec: 12, feed: s => s < 8, pose: lift(50, 0) }); check(`البوصلة وقفت (${os}): بتسكت بعد ثانية ونص`, at(R, 7, 8) === 1 && at(R, 9.6, 12) === 0); }
  { const R = go({ sec: 12, rel: s => s < 8, pose: lift(50, 0) }); check('كل الحساسات وقفت: بتسكت', at(R, 9.6, 12) === 0); }
  { const R = go({ sec: 20, from: 15, rel: s => s < 8 || s > 11, zero: s => s < 9 ? 30 : 200, pose: () => ({ yaw: 50, pitch: 0 }) }); check('الصفحة كانت ورا ورجعت بصفر جديد', at(R, 11, 13.5) === 0 && R.max < 3 && R.ok === 1); }
  for (const a of [-1, 26, 45]) { const R = go({ os: 'top', acc: () => a, pose: lift(50, 0) }); check(`iPhone دقته المعلنة ${a}: مفيش اتجاه`, R.on === 0); }
  { const R = go({ os: 'top', sec: 12, acc: s => s < 8 ? 10 : 40, pose: lift(50, 0) }); check('iPhone دقته ساءت في النص: بتسكت في ساعتها', at(R, 7, 8) === 1 && at(R, 8.1, 12) === 0); }
  { const R = go({ os: 'top', sec: 22, from: 18.6, acc: s => s > 10 && s < 18 ? 40 : 10, err: s => s > 10 && s < 18 ? 60 : 0, pose: lift(50, 0) }); check('iPhone: قرايات دقتها وحشة مابتلوّثش الشمال', at(R, 10.1, 18) === 0 && R.ok === 1 && R.max < 3); }
  { const C0 = new C(new Motion()); C0.on = true; for (const e of [{}, { alpha: null, beta: null, gamma: null }, { alpha: NaN, beta: 1, gamma: 1 }]) for (const type of ['deviceorientation', 'deviceorientationabsolute']) C0.read({ type, ...e }); check('أحداث فاضية وNaN', C0.heading().ok === false); }
  // iPhone من غير إثبات المحور
  for (const os of ['top', 'cam', 'odd']) { const R = go({ os, pose: s => ({ yaw: 50 + 20 * Math.sin(s), pitch: 0 }) }); check(`iPhone واقف من الأول (${os}): مفيش إثبات، مفيش اتجاه`, R.on === 0 && R.why === 'flat'); }
  { const R = go({ os: 'odd', sec: 40, from: 8, pose: lift(50, 0) }); check('iPhone بسلوك مانعرفوش: بيسكت', at(R, 8, 40) === 0); }
  { const R = go({ os: 'top', sec: 60, pose: lift(50, 0), angle: 0 }); check('iPhone واقف بالطول: الجايرو لوحده نص دقيقة وبعدها سكوت', at(R, 7, 30) === 1 && at(R, 37, 60) === 0); }
  { const R = go({ sec: 8, from: 5, pose: () => ({ yaw: 50, pitch: 80 }) }); check('الكاميرا للسما: مفيش اتجاه', R.on === 0); }
  // الموبايل نفسه بيلفّ في الإيد في 0.6 ثانية، والشاشة بتتقلب في النص
  { const full = s => 90 + 180 * Math.max(0, Math.min(1, (s - 8) / .6)) + 90 * Math.max(0, Math.min(1, (s - 11) / .6)), ang = s => full(s) < 180 ? 90 : full(s) < 315 ? 270 : 0, R = go({ sec: 16, from: 8, angle: ang, pose: s => ({ yaw: 50, pitch: 0, roll: full(s) - (ang(s) || 360) }) }); check('الشاشة بتتقلب من ناحية لناحية لطول', R.max < 3 && R.ok > .9, { شغّال: r1(R.ok) }); }
  check('القاعدة: مفيش ok:true بخطأ أكبر من 25 في كل اللي فات', wrong === 0, { غلط: wrong }); return bad;
}

const src = readFileSync(new URL('../js/heading.js', import.meta.url), 'utf8'), main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8'), H = await import('../js/heading.js'); let fails = suite(H.Compass);

// ---------- المستقبِلين: اتنين في أوضة، وكل واحد بعالمه (صفر مختلف) وبوصلته ----------
// spotOf وlanding بيتاخدوا من main.js نفسه، عشان الفحص يبقى على الكود اللي شغّال
bad = 0; const line = re => { const m = re.exec(main); if (!m) { check('الدالة موجودة في main.js: ' + re, false); return 'null'; } return m[0]; };
const mk = new Function('v3', 'fx', 'heading', 'seen', 'aimCam', `${line(/^const spotOf = .*$/m)}\n${line(/^function landing\(id, m\) \{[\s\S]*?^\}/m)}\nreturn { spotOf, landing };`);
// لاعب: مكانه (شرق، جنوب)، اتجاهه الحقيقي، خطأ بوصلته، ولفّة عالمه هو
const player = (x, z, yaw, err = 0) => { const zero = rnd() * 360, hd = wrap(yaw + err), seen = {}, fx = { cam: { quaternion: ax(Y, zero - yaw) } }; return { x, z, yaw, hd, zero, seen, ...mk((...a) => new Vector3(...a), fx, () => hd, seen, () => { }), local: (wx, wz) => new Vector3(wx - x, 0, wz - z).applyQuaternion(ax(Y, zero)), world: v => v.clone().applyQuaternion(ax(Y, -zero)) }; };
const sky = (ax0, az, bx, bz) => wrap(Math.atan2(bx - ax0, -(bz - az)) / RAD);
function scene(e) {   // e: أقصى خطأ لبوصلة كل موبايل
  const a = player(jig(6), jig(6), 0, jig(e)), b = player(a.x + 3 + rnd() * 6, a.z + jig(6), rnd() * 360, jig(e)), ab = sky(a.x, a.z, b.x, b.z), A = player(a.x, a.z, ab, jig(e)), B = b, truth = gap(wrap(ab + 180), B.yaw), o = {};
  o.arrow = Math.abs(gap(H.arrow(A.hd, B.hd) / RAD + 90, truth)); o.card = Math.abs(gap(H.behind(A.hd) - B.hd, truth));
  const P = { id: 'b', alive: true, hidden: 0, sw: { hd: Math.round(B.hd) % 360 }, sees: [] }, Q = { id: 'a', alive: true, hidden: 0, sw: { hd: Math.round(A.hd) % 360 }, sees: ['b'] }; o.radar = Math.abs(gap(radar(P, [P, Q], 1, () => false)[0][1] - B.hd, truth));
  // «أ» بيرمي على بعد 8 متر في أي اتجاه، و«ب» شايفه
  const way = rnd() * 360, wx = A.x + 8 * Math.sin(way * RAD), wz = A.z - 8 * Math.cos(way * RAD), m = A.spotOf(A.local(wx, wz)); B.seen.a = { p: B.local(A.x, A.z), t: T }; const l = B.world(B.landing('a', m)); o.bomb = Math.hypot(l.x + B.x - wx, l.z + B.z - wz); return o;
}
const stat = e => { const L = Array.from({ length: 4000 }, () => scene(e)), q = (k, p) => +L.map(o => o[k]).sort((a, b) => a - b)[Math.floor(p * 3999)].toFixed(1); return Object.fromEntries(['arrow', 'card', 'radar', 'bomb'].map(k => [k, { نص: q(k, .5), '95%': q(k, .95), أقصى: q(k, 1) }])); };
const S0 = stat(0); check('سهم الضربة وكارت الوقعة بيشاوروا على الضارب بالظبط', S0.arrow.أقصى < .1 && S0.card.أقصى < .1); check('الرادار (تقريب الدرجة بس)', S0.radar.أقصى <= .6, S0.radar); check('القنبلة بتقع في مكانها (8 متر)', S0.bomb.أقصى < .1);
check('السهم: قدامي فوق، يميني يمين، ورايا تحت', Math.abs(H.arrow(180, 0) + Math.PI / 2) < 1e-9 && Math.abs(H.arrow(270, 0)) < 1e-9 && Math.abs(H.arrow(0, 0) - Math.PI / 2) < 1e-9); check('واحد من غير بوصلة: مفيش سهم', H.arrow(null, 5) === null && H.arrow(5, null) === null && H.behind(null) === null && H.arrow(0, 0) !== null);
check('main.js: السهم من foeDir، والكارت من behind مع اتجاهي', /hurt\(\{ dir: foeDir\(m\.hd\)/.test(main) && /nearMiss\?\.\(foeDir\(m\.hd\)\)/.test(main) && /behind\(m\.hd\), facing: heading\(\)/.test(main) && /eye\.heading = \(\) => compass\.heading\(\)/.test(main));
for (const e of [5, 10, 25]) { const r = stat(e); console.log(`     لو كل بوصلة غلطانة لحد ${e} درجة: السهم`, JSON.stringify(r.arrow), 'القنبلة بالمتر', JSON.stringify(r.bomb)); }
fails += bad;

// ---------- كسر عن قصد: كل كسرة لازم توقّع الفحص ----------
const CUTS = { 'alpha لوحدها بدل المصفوفة': ['-2 * Math.atan2(qa.y, qa.w) / RAD', '-alpha + sky(...(v => [v.x, -v.z])(f.set(0, 0, -1).applyQuaternion(this.mo.raw))) * 0'], 'الشذوذ مابيسكّتش': ["Math.abs(this.dev) >= GATE || this.mess > NOISY ? 'metal'", "false ? 'metal'"], 'من غير بوابة: كل قراية بتتصدّق': ['const GATE = 15', 'const GATE = 999'],
  'الدقة المعلنة متهملة في الحساب': ['this.acc < 0 || this.acc > ACC) return;', 'false) return;'], 'الدقة المعلنة متهملة في الرد': ["this.acc < 0 || this.acc > ACC ? 'acc'", "false ? 'acc'"], 'قراية قديمة عادي': ['const STALE = 1500', 'const STALE = 1e9'], 'iPhone: الراس كأنه الكاميرا': ['if (up > FLAT) return this.feed(top, now);', 'return this.feed(h - sky(-(cy * sz * sx + cz * sy), -(sz * sy - cz * cy * sx)), now);'],
  'iPhone: المحور من غير إثبات': ['Math.max(...this.vote) < 1.5 ? -1 :', 'false ? -1 :'], 'البوصلة بتتحسب وقت اللفّ السريع': ['const RATE = 40', 'const RATE = 1e9'], 'الخلاف مابيقللش الثقة': ['DOUBT = 3', 'DOUBT = 0'], 'الخلاف مابيتخصمش من الرصيد': ['this.sum - dt', 'this.sum'], 'الصفر الجديد مابيتكشفش': ['j > 20 &&', 'j > 999 &&'], 'الرعشة بتعدّي': ['const TAU = 8, SLEW = 1.5', 'const TAU = .02, SLEW = 1e9'] };
quiet = true; for (const [n, [a, b]] of Object.entries(CUTS)) { const cut = src.split(a).length === 2 ? src.replace(a, b) : null, M = cut && await import('data:text/javascript;charset=utf-8,' + encodeURIComponent(cut)), k = M ? suite(M.Compass) : 0; if (!k) fails++; console.log(k ? 'OK  ' : 'FAIL', `كسر عن قصد (${n}): ${cut ? `وقع ${k} فحص` : 'السطر اتغيّر، حدّث الكسرة'}`); }
console.log(fails ? `FAIL ${fails}` : 'كله تمام'); process.exit(fails ? 1 : 0);
