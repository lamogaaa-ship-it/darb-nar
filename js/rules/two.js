// الحكم من الطرفين (WHO_PLAN 4.4 و11.2، هـ4 وهـ8، PROTO 7): كل موبايل بيقول شايف مين وفين، والحَكَم بيحكم (judge) على 'see' من السطور كلها.
// دوال صافية من غير DOM ولا شبكة ولا وقت حقيقي. الحَكَم هو اللي بيختار (مراجعة Fable بند 11): العين بتبعت هدف مقترح وalt، ومابتحكمش بنفسها. witnesses/pick بالأوزان للاعتقاد عند العين بس.
// كله ورا net7 (EYE2.sense || EYE2.two) في net.js، وnet.js بيحمّل الملف ده بـimport() ورا المفتاح بس (بند 7): مقفول = مش بيتنزّل، ولا رسالة ولا حقل، وPROTO 6.
// SEE.accept = false (التسليم الأول، بند 10): وضع تسجيل بس. الحَكَم بيحسب الحكم ويكتبه، ومابيغيّرش أي ضرر.
// أرقام بس: ميل واتجاه وبُعد. مفيش صورة ولا ملامح.
import { int, isNum, num } from './limits.js';

export const SEE_V = 2;   // رقم القواعد (rv في hello): بنايتين 7 بحدود مختلفة مايدخلوش غرفة واحدة
export const SEE = {
  accept: false,               // false = تسجيل بس: 'see'/'mem' مابيغيّروش ضرر (probe بيتسجّل وبيرجع nope). true بعد بنود 1..3 وتسجيل موبايلين
  clear: 2, clearAz: 70,       // «مخالف بوضوح» (بند 2): نسبة البُعدين > 2، أو بوصلتين والفرق > 70°. السطر اللي وقع من الحد الضيّق ومش مخالف بوضوح يفضل منافس (twin)
  win: 300, slack: 150,        // الشهادة حوالين وقت الطلقة (11.2: 300ms)، + فرق تأخير الوصلتين (بداية مننا، بيتقاس في tests/net7sim.mjs)
  down: 1.6, up: .5,           // جسم المضروب حوالين نقطة موبايله/وشّه: لحد 1.6م تحت (الرجلين) و0.5م فوق (الراس). بداية مننا
  tilt: 6,                     // سماح الميل بالدرجات: ميل الضارب ±2 و`el` من الصندوق ±4 (تعليق ج-عين 3)
  near: .8, part: .3,          // البُعدين: الفرق ≤ max(0.8م، 30% من الأكبر) (11.2)
  face: 35,                    // البوصلتين عكس بعض ±35° لو الاتنين موجودين (11.2)
  aim: 2, other: .5, back: 2,  // الوزن عند العين بس (دليل ناعم، ج-عين نسخة 3): بينشّن على الضارب ×2 (كان ×6)، على حد تاني ×1/2، بوصلتين عكس بعض ×2. الحَكَم صارم ومابيستعملهوش
  win2: 1.5, mate: 2,          // الشاهد بيحسم لو الأعلى عدّى التاني ×1.5، و×2 لو التاني زميل الضارب
  // الأمان (tests/net7sim.mjs --offline، 4000 طلقة لكل خانة، محاكاة): الشهادة بتقول «م شايف ض»، مش «م هو اللي تحت علامة ض». لوحدها: التوأم 31% لاعب غلط بالوزن و19% صارم، والغريب 36 لـ39%.
  // صارم + nc + dir: التوأم 1.5%، والطلّة 0.5%، والتوأم بعيد عن بعض 1.8%، والغريب 8.9% (من غير لون خالص: العين بتشيله بـ«ولا واحد» والضيف المتصوّر). وفي المكان الخاص بس
  dir: true,                   // اتجاه لازم: الشاهد بينشّن على الضارب، أو البوصلتين اتقارنوا. «شايفه» لوحدها مابتعدّيش (hd)
  strict: true,                // صارم: شاهد تاني بيعدّي الهندسة = «مش متأكد» حتى لو وزنه أقل. «بينشّن عليّ» مابيقولش مين اللي تحت علامتي (بالوزن: التوأم 31% غلط)
  dqFace: true,                // dq: البوصلتين لازم (مش «بينشّن عليّ» لوحدها)
  link: 0,                     // 0 = مقفول. رقم = ربط هندسي «م تحت علامة ض» بالبوصلتين (±link°) بدل الاتجاه
  duel: true,                  // في دويل (لاعبين اتنين بس في الغرفة، الحَكَم بيعدّ) الاتجاه مش لازم: مفيش لاعب تاني يتلخبط بيه. الغريب بيشيله nc والمكان الخاص زي 'place'
  nc: 1,                       // عين الضارب: كام شخص مش متعرّف عليه في الكادر وبُعده قريب. أكتر من واحد = الشهادة مابتحسمش (crowd). مش موجود = data
  pm: 50,                      // دليل البكسل: ماسكين، أو ماسك واحد قيمته ≥ 50 (تعليق 4). صفر = ستارة كاملة
  mem: 3000,                   // 'mem': الضارب شاف المضروب في آخر 3 ثواني (BEL.mem)
  keep: 2000, fresh: 600,      // تاريخ كل مراقب عند الحَكَم وعند العميل، و«شايفني دلوقتي»
  rate: 5, max: 7, age: 1500,  // view: 5/ث من العميل، لحد 7 سطور. age: أقصى عمر ضربة معلّقة
  wait: 600, alt: 7, ks: 32,   // انتظار العين للشهادة (بند 6: 600 مش 1200)، أقصى alt، وآخر كام k للتكرار
  log: 300,                    // سطور «انسخ النتيجة» عند الحَكَم
};
export const TWO_LIMITS = { view: [SEE.rate, 1000], guest: [1, 1000], probe: [10, 1000] };   // الحَكَم بيسمح بنص زيادة (hostLimit)
export const TWO_LOCKS = ['see', 'mem'];
export const NOPE = ['nosee', 'late', 'pitch', 'dist', 'hd', 'px', 'twin', 'crowd', 'known', 'pub', 'old', 'data', 'dup', 'rec'];   // rec: وضع التسجيل (كان هيتقبل)
const turn = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
const R = Math.PI / 180;
const r1 = v => Math.round(v * 10) / 10;

// رسالة view من لاعب: { a: slot (اختياري)، l: [[slot, el, az, d, ms]] }. slotOk(slot) ← id اللاعب أو null. بترجّع { a: id|null, rows: Map(id → { el, az, d, ms }) } أو null
// سطر من غير el أو d سليم بيتشال (موبايل من غير حساس اتجاه). az مش سليم = null
export function cleanView(m, slotOk) {
  if (!m || !Array.isArray(m.l) || m.l.length > SEE.max) return null;
  const a = int(m.a, 0, 99), aid = a === null ? null : slotOk(a), rows = new Map();
  for (const r of m.l) {
    if (!Array.isArray(r) || r.length < 4 || r.length > 5) continue; const id = slotOk(int(r[0], 0, 99) ?? -1); if (!id || rows.has(id)) continue;
    const el = isNum(r[1]) && r[1] >= -90 && r[1] <= 90 ? r1(r[1]) : null, d = isNum(r[3]) && r[3] > 0 && r[3] <= 60 ? r1(r[3]) : null; if (el === null || d === null) continue;
    const az = isNum(r[2]) && r[2] >= 0 && r[2] <= 360 ? Math.round(r[2]) % 360 : null;
    rows.set(id, { el, az, d, ms: int(r[4], 0, 1000, 0) });
  }
  return { a: aid, rows };
}
// دليل البكسل عند الضارب (px: كام ماسك قال شخص، pm: أعلى قيمة ماسك 0..100)
export const pixOk = (px, pm) => px >= 2 || (px === 1 && pm >= SEE.pm);
// حقول PROTO 7 في مفتاح واحد two (بند 1: sane() بيرمي أي رسالة فوق 16 مفتاح): pt ميل العلامة، px وpm دليل البكسل، nc العدّ، k رقم الضربة، age عمرها،
// dq 1 = صندوق الهدف ناقص (بُعد الضارب مش موثوق، بند 5)، alt خانات اللي لونهم مايتفرّقش عن الهدف (بند 3). أي حقل غلط = null فيه. two مش object = null
export const cleanTwo = t => !t || typeof t !== 'object' || Array.isArray(t) ? null : ({ pt: num(t.pt, -90, 90), px: int(t.px, 0, 2), pm: int(t.pm, 0, 100), nc: int(t.nc, 0, 9), k: int(t.k, 0, 1e9), age: int(t.age, 0, SEE.age, 0), dq: t.dq === 1,
  ...altOf(t.alt) });
// alt: خانات صحيحة 0..99 من غير تكرار. أطول من SEE.alt = over (الحَكَم بيقول crowd بدل ما يرمي الشبيهين ويقبل)، وبيتقصّ لـSEE.alt
const altOf = a => { const L = Array.isArray(a) ? [...new Set(a.slice(0, 32).filter(x => Number.isInteger(x) && x >= 0 && x <= 99))] : []; return L.length > SEE.alt || Array.isArray(a) && a.length > 32 ? { alt: L.slice(0, SEE.alt), over: true } : { alt: L }; };

// حدود جسم المضروب زي ما الضارب المفروض يشوفه: el ميل الضارب عند المضروب (موجب = الضارب أعلى)، d البُعد. بيرجّع [lo, hi] بالدرجات
export function band(el, d) {
  const h = d * Math.cos(el * R), dz = -d * Math.sin(el * R);   // نقطة موبايل المضروب تحت الضارب بـ dz (سالب لو الضارب أعلى)
  return [Math.atan2(dz - SEE.down, h) / R, Math.atan2(dz + SEE.up, h) / R];
}
// سطر شاهد واحد: هل الضربة { pt, hd, dist } من الضارب على صاحب السطر معقولة؟ row: { el, az, d, a } من موبايل المضروب، a: true بينشّن على الضارب، false على حد تاني، null على محدش
// بيرجّع { w, why }: w = 0 ماعدّاش (why السبب)، غير كده وزنه
export function judgeRow(shot, row) {
  if (!row) return { w: 0, why: 'nosee' }; if (!isNum(shot.pt)) return { w: 0, why: 'data' };
  const both = isNum(shot.dist) && !shot.dq;   // dq: بُعد الضارب مش موثوق، الميل على d بتاع الشاهد
  if (both && Math.abs(row.d - shot.dist) > Math.max(SEE.near, SEE.part * Math.max(row.d, shot.dist))) return { w: 0, why: 'dist' };
  const [lo, hi] = band(row.el, both ? (row.d + shot.dist) / 2 : row.d); if (shot.pt < lo - SEE.tilt || shot.pt > hi + SEE.tilt) return { w: 0, why: 'pitch' };
  let w = row.a === true ? SEE.aim : row.a === false ? SEE.other : 1; const face = isNum(shot.hd) && isNum(row.az);
  if (face) { if (turn(shot.hd, row.az + 180) > SEE.face) return { w: 0, why: 'hd' }; w *= SEE.back; }
  if (SEE.link && !(face && turn(shot.hd, row.az + 180) <= SEE.link)) return { w: 0, why: 'hd' };   // ربط هندسي: لازم البوصلتين، ومتعاكسين بسماح link
  if (SEE.dir && !face && row.a !== true && !(shot.duel && SEE.duel)) return { w: 0, why: 'hd' };
  if (shot.dq && SEE.dqFace && !face && !(shot.duel && SEE.duel)) return { w: 0, why: 'hd' };   // صندوق ناقص: البُعد مش بيفرّق، فالاتجاه لازم من البوصلتين (لاعب تالت بينشّن عليك من برّه الكادر بيعدّي بـa لوحده، net7sim --gate doorAim)
  return { w, why: null };
}
// كل الشهود: rows [{ id, el, az, d, a }] (سطر كل لاعب عن الضارب، حوالين وقت الطلقة). بيرجّع [{ id, w, why }] مرتّبة بالوزن
export const witnesses = (shot, rows) => rows.map(r => ({ id: r.id, ...judgeRow(shot, r) })).sort((x, y) => y.w - x.w);
// مين اتضرب؟ الأعلى لازم يعدّي التاني ×1.5 (×2 لو التاني زميل الضارب). غير كده «مش متأكد مين» (twin). مفيش ضرر بالقرعة
// strict: أي شاهد تاني عدّى = twin (الأوزان للاعتقاد عند العين بس)
/** @param {any[]} list @param {(id: string) => boolean} [isMate] @param {boolean} [strict] */
export function pick(list, isMate = _id => false, strict = SEE.strict) {
  const ok = list.filter(x => x.w > 0); if (!ok.length) return { why: list[0]?.why || 'nosee' };
  const [a, b] = ok; if (!b) return { id: a.id, w: a.w }; if (strict) return { why: 'twin' };
  return a.w >= b.w * (isMate(b.id) ? SEE.mate : SEE.win2) ? { id: a.id, w: a.w } : { why: 'twin' };
}
// مخالف بوضوح (بند 2-أ): السطر ده أكيد مش اللي تحت العلامة. سطر مش موجود = مش مخالف
export function clearlyNot(shot, row) {
  if (!row) return false;
  if (isNum(shot.dist) && !shot.dq && Math.max(row.d, shot.dist) > SEE.clear * Math.max(.1, Math.min(row.d, shot.dist))) return true;
  return isNum(shot.hd) && isNum(row.az) && turn(shot.hd, row.az + 180) > SEE.clearAz;
}
// حكم الحَكَم على 'see' (بنود 2 و3 و11). shot { pt, hd, dist, px, pm, nc, dq, duel }، target id، rows [{ id, el, az, d, a, dead }] (أقرب سطر عن الضارب من كل لاعب حوالين وقت الطلقة، والميت الواقف كمان)
// ctx: known = اللي في view الضارب نفسه وa مش عليهم (متعرّف عليهم: لا هدف ولا منافس)، alt = ids اللي لونهم زي الهدف
// بيرجّع { id } = مقبولة على id، أو { why, by? } (by: المنافس اللي عمل twin)
export function judge(shot, target, rows, ctx = {}) {
  if (!isNum(shot.pt) || !isNum(shot.nc)) return { why: 'data' }; if (!pixOk(shot.px, shot.pm)) return { why: 'px' }; if (shot.nc > SEE.nc) return { why: 'crowd' };
  const known = ctx.known || new Set(); if (known.has(target)) return { why: 'known' };
  const R = new Map(rows.filter(r => !known.has(r.id)).map(r => [r.id, r])), me = R.get(target); if (!me || me.dead) return { why: 'nosee' };
  const j = judgeRow(shot, me); if (!j.w) return { why: j.why };
  for (const [id, r] of R) if (id !== target && !clearlyNot(shot, r)) return { why: 'twin', by: id };   // حدّين: اللي وقع من الضيّق ومش مخالف بوضوح يفضل منافس
  for (const id of ctx.alt || []) if (id !== target && !known.has(id) && !clearlyNot(shot, R.get(id))) return { why: 'twin', by: id };   // شبيه مالوش سطر (ضهره، ضاع، ميت) = منافس
  return { id: target };
}
// للتوافق مع اختبارات قديمة وعين ج-عين: null = مقبولة
export const seeWhy = (shot, target, rows, isMate, ctx) => judge(shot, target, rows, ctx).why ?? null;
// تاريخ مراقب: [{ t, a, rows }] (t وقت الملاحظة بساعة الحَكَم). أقرب ملاحظة لوقت الطلقة at في حدود النافذة. بيرجّع { v, late } (late: فيه بس برّه النافذة)
export function near(hist, at, win = SEE.win + SEE.slack) {
  let best = null, gap = Infinity; for (const v of hist || []) { const g = Math.abs(v.t - at); if (g < gap) { gap = g; best = v; } }
  return gap <= win ? { v: best, late: false } : { v: null, late: !!best };
}
// تاريخ قصير: بيضيف ويشيل اللي أقدم من ms
export function keep(hist, v, now, ms = SEE.keep) { hist.push(v); while (hist.length && now - hist[0].t > ms) hist.shift(); if (hist.length > 32) hist.shift(); return hist; }
// 'mem' (آخر مكان، 4.2): مكان خاص بس، والضارب شاف المضروب (see أو view) في آخر SEE.mem قبل الطلقة. last: آخر وقت شافه، أو null
export const memWhy = (place, last, at, alt = []) => place !== 'private' ? 'pub' : last == null || at - last > SEE.mem ? 'old' : alt.length ? 'twin' : null;   // بند 4: فيه شبيه = twin
// k (رقم الضربة عند الضارب) اتشاف قبل كده؟ التكرار بـk مش بالوقت (بند 6). seen: آخر SEE.ks
export function dupK(seen, k) { if (k === null) return false; if (seen.includes(k)) return true; seen.push(k); if (seen.length > SEE.ks) seen.shift(); return false; }
// سطر «انسخ النتيجة» (أرقام وخانات بس): t ث من بداية الماتش، k، الضارب، الهدف، القفل، الحكم، [pt, hd, dist, px, pm, nc, dq]، السطور [خانة، el، az، d، a، ميت]
export const recLine = e => `${e.t} k${e.k ?? '-'} ${e.by}>${e.tg} ${e.lk} ${e.v}${e.x != null ? '/' + e.x : ''} [${e.s.join(',')}] alt[${e.alt.join(',')}] ${e.r.map(r => '(' + r.join(',') + ')').join('')}`;
