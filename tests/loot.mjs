// اللوت من غير متصفح: عدّاد الخطوات على إشارات متولّدة بالكود، واتجاه الإنزال والفتح عند اللاعب، وحَكَم الإنزال جوه Room الحقيقي.  node tests/loot.mjs
// الإشارات محاكاة (مشي بطيء وعادي وسريع، وقوف، لفّ في المكان، هزّ، وجري). الرقم الحقيقي من موبايل حقيقي.
import { Steps, STEP } from '../js/loot/steps.js';
let bad = 0; const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };

// ---------- الإشارات ----------
const rnd = s => () => ((s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 | 0, s = Math.imul(s ^ s >>> 13, s | 61) ^ s) >>> 0) / 4294967296;
const unit = v => { const n = Math.hypot(...v); return v.map(x => x / n); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// اتجاه الموبايل في الإيد: الجاذبية على محور عشوائي (بالطول، بالعرض، مايل)، وقدام وجنب عمودي عليها. flip: إشارة iPhone المقلوبة
function pose(r) { const up = unit([r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]), fw = unit(cross(up, unit([r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]))), sd = cross(up, fw); return { up, fw, sd, flip: r() < .5 ? -1 : 1 }; }
const G = 9.81;
// قطع: [{ kind:'walk', f, A, n } | { kind:'still', s } | { kind:'spin', w, f, A, s } | { kind:'shake', f, S, s, axis } | { kind:'run', f, A, n }]
// بيرجع قرايات [t, ax, ay, az, rot] وعدد الخطوات الحقيقي
function signal(parts, { seed = 1, hz = 60, gyro = true } = {}) {
  const r = rnd(seed), gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r()), P = pose(r), out = []; let t = 0, truth = 0, yawW = 0;
  const emit = (av, af, al, rot) => {   // أسامي: رأسي، قدام، جنب (m/s²). rot: [حوالين الجاذبية، حوالين قدام، حوالين جنب] درجة/ثانية
    const tremor = .15 * Math.sin(2 * Math.PI * 9.3 * t), a = [0, 1, 2].map(i => ((G + av) * P.up[i] + af * P.fw[i] + (al + tremor) * P.sd[i] + gauss() * .25) * P.flip);
    const w = [0, 1, 2].map(i => rot[0] * P.up[i] + rot[1] * P.fw[i] + rot[2] * P.sd[i] + gauss() * 2);
    out.push([t * 1000, a[0], a[1], a[2], gyro ? { beta: w[0], gamma: w[1], alpha: w[2] } : null]);
    t += 1 / hz * (1 + (r() - .5) * .12);   // توقيت الحساس مش مظبوط
  };
  for (const p of parts) {
    if (p.kind === 'walk' || p.kind === 'run') {
      for (let i = 0; i < p.n; i++) {
        const T = 1 / p.f * (1 + gauss() * .05), A = p.A * (1 + gauss() * .12), t0 = t; truth += p.kind === 'walk' ? 1 : 0;
        while (t - t0 < T) { const x = (t - t0) / T, st = i + x; emit(A * (-Math.cos(2 * Math.PI * x) + .25 * Math.sin(4 * Math.PI * x + .6)), .6 * A * Math.sin(2 * Math.PI * x - 1.2), .35 * A * Math.sin(Math.PI * st), [(p.turn || 0) + 6 * Math.sin(Math.PI * st), 15 * Math.sin(2 * Math.PI * x), 8 * Math.cos(Math.PI * st)]); }
      }
    } else if (p.kind === 'still') { const t0 = t; while (t - t0 < p.s) emit(0, 0, 0, [0, 0, 0]); }
    else if (p.kind === 'spin') { const t0 = t; while (t - t0 < p.s) { const x = (t - t0) * p.f; emit(p.A * -Math.cos(2 * Math.PI * x), .2 * p.A * Math.sin(2 * Math.PI * x), .3 * p.A * Math.sin(Math.PI * x), [p.w, 10 * Math.sin(2 * Math.PI * x), 5]); } }
    else if (p.kind === 'shake') { const t0 = t; while (t - t0 < p.s) { const x = Math.sin(2 * Math.PI * p.f * (t - t0)), c = Math.cos(2 * Math.PI * p.f * (t - t0)); if (p.axis === 'up') emit(p.S * x, .2 * p.S * c, .1 * p.S * x, [20 * c, 60 * c, 40 * x]); else emit(.3 * p.S * x, .2 * p.S * c, p.S * x, [40 * c, p.rot ?? 400 * c, 150 * x]); } }
  }
  return { samples: out, truth };
}
const count = (sig, o) => { const s = new Steps(o); let n = 0, states = new Set(); for (const [t, ax, ay, az, rot] of sig.samples) { n += s.push(t, ax, ay, az, rot); states.add(s.state); } return { n, states, s }; };
const still = s => ({ kind: 'still', s });

// ---------- عدّاد الخطوات ----------
const CASES = [
  ['مشي بطيء', { kind: 'walk', f: 1.3, A: 1.0 }],
  ['مشي عادي', { kind: 'walk', f: 1.8, A: 2.2 }],
  ['مشي سريع', { kind: 'walk', f: 2.2, A: 3.5 }],
];
const RATES = [50, 60, 100], SEEDS = 12, report = {};
for (const [name, w] of CASES) for (const n of [4, 8, 15, 20]) {
  let worst = 0, sum = 0, runs = 0, fails = 0;
  for (const hz of RATES) for (let seed = 1; seed <= SEEDS; seed++) { const sig = signal([still(1.5), { ...w, n }, still(2)], { seed: seed * 101 + n + hz, hz }), { n: got } = count(sig), e = Math.abs(got - sig.truth); worst = Math.max(worst, e); sum += e; runs++; if (e > Math.max(1, Math.floor(n / 10))) fails++; }
  (report[name] ||= []).push(`${n}: أسوأ ${worst} متوسط ${(sum / runs).toFixed(2)}`); check(`${name} ${n} خطوات (${runs} مرة، ${RATES.join('/')} هرتز): الخطأ خطوة في كل 10 بالكتير`, !fails, { worst, mean: +(sum / runs).toFixed(2), fails });
}
{ let worst = 0, runs = 0; for (const hz of RATES) for (let seed = 1; seed <= SEEDS; seed++) { const sig = signal([still(1), { kind: 'walk', f: 1.7, A: 2, n: 6 }, still(3), { kind: 'walk', f: 1.9, A: 2.4, n: 6 }, still(1)], { seed, hz }); worst = Math.max(worst, Math.abs(count(sig).n - 12)); runs++; } check('مشي ووقف ومشي (6 + 6)', worst <= 1, { worst, runs }); }
{ let worst = 0; for (let seed = 1; seed <= SEEDS; seed++) { const sig = signal([still(1), { kind: 'walk', f: 1.8, A: 2.2, n: 10 }, still(1)], { seed, gyro: false }); worst = Math.max(worst, Math.abs(count(sig).n - 10)); } check('مشي من غير جايرو', worst <= 1, worst); }
{ let worst = 0; for (let seed = 1; seed <= SEEDS; seed++) { const sig = signal([still(1), { kind: 'walk', f: 1.8, A: 2.2, n: 15, turn: 12 }, still(1)], { seed }); worst = Math.max(worst, Math.abs(count(sig).n - 15)); } check('مشي في قوس خفيف (12 درجة في الثانية) بيتعد', worst <= 1, worst); }
const zero = (name, parts, want = null) => { let most = 0, st = new Set(); for (const hz of RATES) for (let seed = 1; seed <= SEEDS; seed++) { const c = count(signal(parts, { seed: seed * 7 + hz, hz })); most = Math.max(most, c.n); for (const x of c.states) st.add(x); } (report.zero ||= []).push(`${name}: ${most}`); check(`${name}: مفيش خطوات`, most === 0 && (!want || st.has(want)), { most, states: [...st] }); };
zero('وقوف 30 ثانية', [still(30)]);
zero('لفّ في المكان 90 درجة/ث', [still(1), { kind: 'spin', w: 90, f: 1.6, A: 1.0, s: 10 }], 'spin');
zero('لفّ في المكان 45 درجة/ث بخطوات صغيرة', [still(1), { kind: 'spin', w: -45, f: 1.5, A: 1.5, s: 12 }], 'spin');
zero('هزّ لجنب 4 هرتز', [still(1), { kind: 'shake', f: 4, S: 15, s: 6 }], 'shake');
zero('هزّ لجنب 2 هرتز', [still(1), { kind: 'shake', f: 2, S: 12, s: 6 }], 'shake');
zero('هزّ لفوق وتحت 5 هرتز', [still(1), { kind: 'shake', f: 5, S: 12, s: 6, axis: 'up' }]);
zero('هزّ لفوق وتحت 2 هرتز قوي', [still(1), { kind: 'shake', f: 2, S: 14, s: 6, axis: 'up' }], 'run');
zero('جري', [still(1), { kind: 'run', f: 2.8, A: 8, n: 20 }], 'run');
{ const c = count(signal([still(1), { kind: 'walk', f: 1.8, A: 2.2, n: 8 }, { kind: 'run', f: 2.8, A: 8, n: 10 }, { kind: 'walk', f: 1.8, A: 2.2, n: 8 }, still(1)], { seed: 3 })); check('مشي ثم جري ثم مشي: الجري بس اللي مابيتعدش', Math.abs(c.n - 16) <= 2 && c.states.has('run'), c.n); }
console.log('    أرقام العدّاد (محاكاة):', JSON.stringify(report));


// ---------- اللاعب: الاتجاه والعدّاد والفتح (drop.js) ----------
import { Loot } from '../js/loot/drop.js';
import { DROPS, BOXES, GIFTS, POWERS, VESTS } from '../js/gear.js';
const feed = (L, sig) => { for (const [t, ax, ay, az, rot] of sig.samples) L.motion(t, { x: ax, y: ay, z: az }, rot); };
const client = (deg = 95, ok = true) => { let clk = 0; const sent = [], ev = [], hd = { ok, deg }; const L = new Loot({ send: m => sent.push(m), me: () => 'b', heading: () => hd, clock: () => clk }); for (const n of ['drop', 'step', 'here', 'run', 'open', 'taken']) L.on(n, e => ev.push([n, e])); return { L, sent, ev, hd, tick: ms => clk += ms, of: n => ev.filter(e => e[0] === n).map(e => e[1]) }; };
const walkSig = (n, seed = 5) => signal([still(1), { kind: 'walk', f: 1.8, A: 2.2, n }, still(1)], { seed });
{ const c = client(); c.L.hear({ t: 'start' }); c.L.hear({ t: 'drop', id: 'l1', hd: 90, steps: 4, tier: 'rare' }); c.L.hold(true); check('قبل ما يوصل: مفيش فتح', !c.sent.length);
  feed(c.L, walkSig(7)); const v = c.L.view(); check('ماشي في الاتجاه (5 درجات): 4 خطوات ووصل، والزيادة مابتتعدش', v.walked === 4 && v.left === 0 && v.state === 'here' && c.of('here').length === 1 && c.of('drop')[0].first === true, v);
  c.L.hold(true); c.L.hold(true); check('العلامة على الصندوق: open مرة واحدة بخطواته', c.sent.length === 1 && JSON.stringify(c.sent[0]) === JSON.stringify({ t: 'open', id: 'l1', steps: 4, on: true }), c.sent);
  c.L.hear({ t: 'open', id: 'l1', by: 'b', on: true, ms: 2000 }); c.tick(1000); check('الحَكَم بدأ الفتح: الشريط في النص', c.L.view().state === 'open' && c.L.view().open === .5, c.L.view());
  c.L.hear({ t: 'hp', id: 'b', hp: 80, sh: 0, from: 'c', dmg: 20 }); check('اتضرب وهو بيفتح: الفتح اتقطع عنده على طول', c.L.view().state === 'here' && c.of('open').at(-1).why === 'hit');
  c.L.hold(true); check('ثانية قبل المحاولة الجاية', c.sent.length === 1); c.tick(1100); c.L.hold(false); c.L.hold(true); c.L.hear({ t: 'open', id: 'l1', by: 'b', on: true, ms: 2000 });
  c.L.hear({ t: 'taken', id: 'l1', by: 'b', what: 'double' }); const k = c.of('taken')[0]; check('اتاخد: ليّا، ومدة القوة من gear.js', k.mine && k.what === 'double' && k.ms === POWERS.double.ms && c.L.view().state === 'taken' && c.L.view().open === 1, k);
  c.L.hear({ t: 'taken', id: 'l1', by: 'b', what: 'double' }); check('اتاخد وصلت مرتين لنفس الصندوق: الهدية مرة واحدة', c.of('taken').length === 1, c.of('taken').length);
  c.L.hear({ t: 'drop', id: 'l2', hd: 10, steps: 3, tier: 'common' }); check('التاني مش first، وstart بيرجّعها', c.of('drop')[1].first === false && (c.L.hear({ t: 'start' }), c.L.hear({ t: 'drop', id: 'l3', hd: 0, steps: 2, tier: 'common' }), c.of('drop')[2].first === true)); }
{ const c = client(200); c.L.hear({ t: 'drop', id: 'l1', hd: 90, steps: 4, tier: 'common' }); feed(c.L, walkSig(8)); const s = c.of('step'); check('ماشي بعيد عن الاتجاه (110 درجة): ولا خطوة، والواجهة عارفة الفرق', c.L.view().walked === 0 && s.length > 0 && s.every(e => !e.ok && e.off === 110), s.at(-1)); }
{ const c = client(90 + 34); c.L.hear({ t: 'drop', id: 'l1', hd: 90, steps: 8, tier: 'common' }); feed(c.L, walkSig(8, 9)); check('على حد الـ35 درجة بيتعد', c.L.view().walked >= 7, c.L.view().walked); }
{ const c = client(0, false); c.L.hear({ t: 'drop', id: 'l1', hd: 90, steps: 4, tier: 'common' }); feed(c.L, walkSig(5)); check('من غير بوصلة: بيتعد في أي اتجاه، وdir فاضي', c.L.view().state === 'here' && c.L.view().dir === null && !c.L.facing()); }
{ const c = client(); c.L.hear({ t: 'drop', id: 'l1', hd: 90, steps: 8, tier: 'common' }); feed(c.L, signal([still(1), { kind: 'run', f: 2.8, A: 8, n: 12 }, still(2)], { seed: 4 })); const r = c.of('run'); check('بيجري: العدّاد واقف، run اتقال وبعدين اتشال', c.L.view().walked === 0 && r[0]?.on === true && r.at(-1)?.on === false, r); }
{ const c = client(); c.L.hear({ t: 'drop', id: 'l1', hd: 90, steps: 2, tier: 'common' }); feed(c.L, walkSig(4)); c.L.hold(true); c.L.hear({ t: 'open', id: 'l1', by: 'b', on: true, ms: 2000 }); c.L.hear({ t: 'drop', id: 'l1', hd: 90, steps: 2, tier: 'common' }); check('رجع بعد قطع النت: نفس الصندوق بخطواته، والفتح اتقطع', c.L.view().state === 'here' && c.L.view().walked === 2); }

// ---------- الحَكَم: Room الحقيقي ----------
import { Room, lootKit } from '../js/net.js';
import { DEF_KIT } from '../js/rules/kit.js';
import { absorb } from '../js/rules/referee.js';
import { damage, byId } from '../js/weapons.js';
import * as K from '../js/rules/loot.js';
await lootKit();   // net.js بيحمّل حَكَم اللوت وقت الحاجة (rules.loot). الماتشات هنا متزامنة، فبنحمّله الأول
import { sane } from '../js/rules/limits.js';
let T = 1e6; Date.now = () => T; const realRandom = Math.random; let calls = 0; Math.random = () => { calls++; return realRandom(); };
function match(mode, names, loot = true, area) { const ev = [], r = new Room(m => ev.push(structuredClone(m))); r.isHost = true; r.id = 'host'; const tick0 = r.tick.bind(r); r.tick = () => { for (const k in r.conns) r.seen[k] = T; tick0(); }; for (const n of names) r.add(n, n, null, { rare: 1 }); r.handle('host', { t: 'mode', mode }); if (loot) r.handle('host', { t: 'rules', loot: true, ...area && { area } }); const wire = {}; for (const id of names) if (id !== 'host') { wire[id] = []; r.plug(id, { pid: id, open: true, send(m) { wire[id].push(...(m.t === 'pulse' ? m.m : [m])); }, close() { } }); } T += 1100; r.handle('host', { t: 'start' }); T = r.t0 + 100; r.tick(); return { r, ev, P: r.players, wire, got: (id, t) => { r.box[id].flush(T); for (const k in r.conns) r.seen[k] = T; return wire[id].filter(m => m.t === t); }, last: t => ev.filter(e => e.t === t).at(-1) }; }
const toDrop = x => { T = x.r.lootAt + 1; x.r.tick(); return x.r.lootD; };
{ calls = 0; const x = match('ffa', ['host', 'b', 'c'], false); for (let i = 0; i < 800; i++) { T += 250; x.r.tick(); } x.r.handle('b', { t: 'open', id: 'l1', steps: 4, on: true }); check('من غير لوت: مفيش drop ولا open ولا area، ولا Math.random زيادة', !x.ev.some(m => ['drop', 'open', 'taken'].includes(m.t) || 'area' in m) && calls === 0 && !x.got('b', 'drop').length, calls); }
{ const x = match('ffa', ['host', 'b', 'c'], true, 'flat'); const st = x.ev.find(m => m.t === 'start'); check('اللوت متفتح: start فيها area، وأول صندوق بعد 40 لـ55 ثانية', st.rules.loot === true && st.area === 'flat' && x.r.lootAt - x.r.t0 >= DROPS.first[0] && x.r.lootAt - x.r.t0 <= DROPS.first[1], st.area);
  const d = toDrop(x), gb = x.got('b', 'drop'), dh = x.last('drop'); check('drop وصل للكل بنفس الشكل، والخطوات من مقاس الشقة 4..8', gb.length === 1 && gb[0].id === d.id && dh.id === d.id && gb[0].steps >= 4 && gb[0].steps <= 8 && Object.keys(gb[0]).sort().join() === 'hd,id,steps,t,tier' && !('what' in gb[0]), gb[0]);
  const need = gb[0].steps; x.r.handle('b', { t: 'open', id: d.id, steps: need, on: true }); check('فتح على طول بعد النزول: مرفوض (أسرع من 3 خطوات في الثانية)', !x.P.b.open && x.got('b', 'open').at(-1)?.why === 'fast');
  T += 400; x.r.handle('c', { t: 'open', id: d.id, steps: need - 1, on: true }); check('خطوات أقل من المطلوب: far', !x.P.c.open && x.got('c', 'open').at(-1)?.why === 'far');
  T += need / DROPS.rate * 1000; x.r.handle('c', { t: 'open', id: d.id, steps: 60, on: true }); check('خطوات أكتر من اللي يتمشي في الوقت ده: fast', !x.P.c.open && x.got('c', 'open').at(-1)?.why === 'fast');
  x.r.handle('c', { t: 'open', id: 'zz', steps: need, on: true }); check('صندوق مش موجود: gone', x.got('c', 'open').at(-1)?.why === 'gone');
  d.what = 'plate'; x.P.b.sh = 10; x.r.handle('b', { t: 'open', id: d.id, steps: need, on: true }); check('بعد الوقت الكفاية: الفتح بدأ والكل عرف', x.P.b.open && x.last('open')?.on === true && x.last('open').by === 'b' && x.last('open').ms === DROPS.open);
  T += 1000; x.r.handle('c', { t: 'open', id: d.id, steps: need, on: true }); T += 1100; x.r.tick(); check('أول واحد كمّل ثانيتين خده، والتاني اتقطع عليه', d.by === 'b' && x.last('taken')?.by === 'b' && x.last('taken').what === 'plate' && !x.P.c.open && x.ev.some(m => m.t === 'open' && m.by === 'c' && m.why === 'taken'));
  check('صفيحة الدرع: +25، ورسالة hp', x.P.b.sh === 10 + GIFTS.plate && x.last('hp')?.id === 'b' && x.last('hp').heal === true);
  T += 600; x.r.handle('c', { t: 'open', id: d.id, steps: need, on: true }); check('بعد ما اتاخد: gone', !x.P.c.open && x.got('c', 'open').at(-1)?.why === 'gone'); }
{ const x = match('ffa', ['host', 'b'], true); const d = toDrop(x); check('الافتراضي أوضة: 2..4 خطوات', d.need[0] >= 2 && d.need[0] <= 4, d.need); T += 3000;
  x.r.handle('b', { t: 'open', id: d.id, steps: d.need[0], on: true }); T += 1000; x.r.tick(); x.r.handle('host', { t: 'hit', target: 'b', w: 'kaser', zone: 'body', n: 1, dist: 3 }); check('اتضرب وهو بيفتح: الفتح اتقطع', !x.P.b.open && x.last('open').why === 'hit' && !d.by);
  T += 1200; x.r.handle('b', { t: 'open', id: d.id, steps: d.need[0], on: true }); T += 500; x.r.handle('b', { t: 'shot', w: 'kaser', n: 1 }); check('ضرب وهو بيفتح: اتقطع', !x.P.b.open && x.last('open').why === 'shot');
  T += 500; x.P.b.hidden = T + 5000; x.r.handle('b', { t: 'open', id: d.id, steps: d.need[0], on: true }); check('الفتح بيكشفه من الدخان', x.P.b.hidden === 0 && x.P.b.open); x.r.handle('b', { t: 'open', id: d.id, steps: d.need[0], on: false }); check('ساب: stop', !x.P.b.open && x.last('open').why === 'stop');
  for (const bad of [{ id: '__proto__', steps: 3, on: true }, { id: d.id, steps: 'x', on: true }, { id: d.id, steps: 3, on: 1 }, { id: d.id }, { id: 'l1'.repeat(9), steps: 3, on: true }]) x.r.handle('b', { t: 'open', ...bad }); check('open باظة: مرفوضة من غير ما حاجة تحصل', !x.P.b.open);
  T += 1000; x.r.handle('b', { t: 'open', id: d.id, steps: d.need[0], on: true }); x.got('b', 'drop'); x.r.away(x.P.b, T); check('النت قطع وهو بيفتح: اتقطع', !x.P.b.open && x.last('open').why === 'away'); x.r.back(x.P.b, T); check('ولما رجع خد الصندوق تاني', x.got('b', 'drop').filter(m => m.id === d.id).length === 2); }
{ const x = match('ffa', ['host', 'b'], true); const d = toDrop(x); d.what = 'double'; T += 3000; x.r.handle('host', { t: 'open', id: d.id, steps: d.need[0], on: true }); T += 2100; x.r.tick();
  const B = damage(byId.kaser, 'body', 3), hit = () => x.r.handle('host', { t: 'hit', target: 'b', w: 'kaser', zone: 'body', n: 1, dist: 3 }); x.P.b.sh = 0; hit(); check('ضرر مضاعف: الضربة ×2', x.P.b.hp === 100 - 2 * B, [x.P.b.hp, B]);
  T += POWERS.double.ms; x.P.b.hp = 100; hit(); check('وبعد 15 ثانية رجع عادي', x.P.b.hp === 100 - B);
  d.by = null; d.what = 'scout'; x.P.host.open = null; T += 1000; x.r.lootD = d; x.r.handle('b', { t: 'open', id: d.id, steps: d.need[0], on: true }); T += 2100; x.r.tick(); x.P.host.sees = ['b']; x.P.host.sw = { hd: 30 }; T += 1100; x.r.tick(); check('الكشّاف: radar للي خده', x.got('b', 'radar').length > 0 && x.P.b.scout > T); }
{ const p = { sh: 70, med: 1, frag: 1, tac: 0 }; K.give(p, 'plate', 0); K.give(p, 'med', 0); K.give(p, 'nades', 0); K.give(p, 'mask', 0); check('اللي في الصندوق: الدرع لحد 75، إسعاف، قنبلة ومعدّة، والتمويه مالوش حالة عند الحَكَم', p.sh === VESTS.heavy.sh && p.med === 2 && p.frag === 2 && p.tac === 1 && !('mask' in p), p); }
{ let seq = 0; const r = () => (seq = (seq * 9301 + 49297) % 233280) / 233280, n = {}, w = {}; for (let i = 0; i < 6000; i++) { const t = K.tierOf(r), g = K.giftOf(t, r); n[t] = (n[t] || 0) + 1; w[g] = (w[g] || 0) + 1; } check('الندرة بالأوزان، وكل سلاح نادر بيطلع بنسبة قليلة (حوالي 2.5% من الصناديق)', Math.abs(n.common / 6000 - .6) < .03 && Math.abs(n.epic / 6000 - .1) < .02 && w.double && w.mask && ['sahm', 'zelzal'].every(id => w[id] / 6000 > .01 && w[id] / 6000 < .04), { n, sahm: w.sahm, zelzal: w.zelzal });
  const keep = {}; for (const id of ['sahm', 'zelzal']) { keep[id] = byId[id]; delete byId[id]; } seq = 0; const old = {}; for (let i = 0; i < 6000; i++) old[K.giftOf(K.tierOf(r), r)] = 1; Object.assign(byId, keep); check('صاحب غرفة قديم (أرقام النادر مش في weapons.js عنده): عمره ما بيطلّع نادر', !old.sahm && !old.zelzal && old.double, Object.keys(old)); }
// ---------- السلاح النادر من الصندوق (ARSENAL ت6) ----------
const takeBox = (x, id, what) => { const d = toDrop(x); d.what = what; T += 3000; x.r.handle(id, { t: 'open', id: d.id, steps: d.need[0], on: true }); T += 2100; x.r.tick(); return d; };
{ const x = match('ffa', ['host', 'b', 'c'], true); x.r.handle('b', { t: 'gun', w: 'sahm' }); check('نادر: قبل ما ياخده، رسالة gun بيه مرفوضة', x.P.b.gun === 'kaser');
  takeBox(x, 'b', 'sahm'); const k = x.got('c', 'taken').at(-1); check('نادر: اتاخد، والكل عرف إنه M4، والحَكَم شايله لـb', k?.what === 'sahm' && k.by === 'b' && x.P.b.rare === 'sahm', k);
  x.r.handle('b', { t: 'gun', w: 'sahm' }); check('نادر: بعد ما خده الحَكَم بيقبل التبديل ويقول للكل', x.P.b.gun === 'sahm' && x.got('c', 'gun').at(-1)?.w === 'sahm');
  const hit = (from, to, w, zone = 'body', dist = 3) => x.r.handle(from, { t: 'hit', target: to, w, zone, n: 1, dist });
  T += 1000; x.P.c.sh = 0; x.P.c.hp = 100; hit('b', 'c', 'sahm'); check('نادر: ضربة M4 بأرقامه هو (مش ACR)', x.P.c.hp === 100 - damage(byId.sahm, 'body', 3) && damage(byId.sahm, 'body', 3) !== damage(byId.kaser, 'body', 3), [x.P.c.hp, damage(byId.sahm, 'body', 3)]);
  T += 500; x.P.c.hp = 100; hit('b', 'c', 'kaser'); check('نادر: طلقة بالسلاح القديم وهو ماسك النادر مرفوضة', x.P.c.hp === 100);
  T += 500; x.P.c.hp = 100; hit('b', 'c', 'sahm', 'body', 30); check('نادر: سقوط ضرر M4 على 30 متر من أرقامه', x.P.c.hp === 100 - damage(byId.sahm, 'body', 30), x.P.c.hp);
  x.r.away(x.P.b, T); T += 2000; x.r.back(x.P.b, T); x.P.b.safe = 0; const sy = x.got('b', 'sync').at(-1), sc = (x.r.away(x.P.c, T), x.r.back(x.P.c, T), x.got('c', 'sync').at(-1)); x.P.c.safe = 0; check('نادر: رجع بعد قطع، والـsync بتاعته فيها السلاح النادر (وبتاعة غيره لأ)', sy?.rare === 'sahm' && sc && !('rare' in sc), [sy?.rare, sc && 'rare' in sc]);
  T += 500; x.P.b.hp = 5; x.P.b.sh = 0; hit('c', 'b', 'kaser'); check('نادر: وقع، فالنادر راح وسلاحه عند الحَكَم رجع الأساسي', !x.P.b.alive && x.P.b.rare === null && x.P.b.gun === x.P.b.kit.main, [x.P.b.rare, x.P.b.gun]);
  x.r.handle('b', { t: 'gun', w: 'sahm' }); check('نادر: بعد الوقعة رسالة gun بيه مرفوضة', x.P.b.gun === x.P.b.kit.main);
  T += 9000; x.r.tick(); check('نادر: رجع بالأساسي بتاعه', x.P.b.alive && x.P.b.gun === x.P.b.kit.main && !x.P.b.rare); }
{ const x = match('ffa', ['host', 'b', 'c'], true); takeBox(x, 'b', 'zelzal'); x.r.handle('b', { t: 'gun', w: 'zelzal' }); T += 1000; x.P.c.sh = 50; x.P.c.hp = 100; x.r.handle('b', { t: 'hit', target: 'c', w: 'zelzal', zone: 'body', n: 1, dist: 3 });
  const q = { hp: 100, sh: 50 }; absorb(q, damage(byId.zelzal, 'body', 3), byId.zelzal.shieldK); check('AK-74M: ضرر أعلى وبيكسر الدرع أسرع (shieldK من أرقامه)', x.P.c.hp === q.hp && x.P.c.sh === q.sh && byId.zelzal.dmg > byId.kaser.dmg && byId.zelzal.shieldK > 1, [x.P.c.hp, x.P.c.sh, q]);
  x.r.end(); T += 1100; x.r.handle('host', { t: 'start' }); T += 4100; x.r.tick(); check('ماتش جديد: النادر راح والسلاح من التجهيز', !x.P.b.rare && x.P.b.gun === x.P.b.kit.main); }
{ const x = match('ffa', ['host', 'b', 'c'], true); x.P.c.rareOk = false; takeBox(x, 'c', 'sahm'); const k = x.got('b', 'taken').at(-1); check('لاعب بنسخة قديمة (hello من غير rare): بياخد ضرر مضاعف بدل السلاح اللي مايعرفش يمسكه', k?.what === 'double' && !x.P.c.rare && x.P.c.double > T, k); }

{ const x = match('teams', ['host', 'b', 'c', 'd'], true, 'open'); x.P.host.kills = 3; const d = toDrop(x), late = x.P.b.team, lead = x.P.host.team; check('الفريق المتأخر أقرب بخطوتين', late !== lead && d.need[late] === d.need[lead] - DROPS.behind && x.got('b', 'drop')[0].steps === d.need[late], d.need); }
{ const x = match('ffa', ['host', 'b'], true); x.r.end(); T += 1100; x.r.handle('b', { t: 'rules', loot: false, area: 'open' }); x.r.handle('host', { t: 'rules', area: 'garden' }); check('الضيف مابيغيّرش، والمقاس الغلط مرفوض', x.r.rules.loot === true && x.r.area === 'room'); x.r.handle('host', { t: 'rules', area: 'open' }); x.r.handle('host', { t: 'rules', loot: false }); const lb = x.last('lobby'); check('صاحب الغرفة: «من غير لوت» في اللوبي، وarea بتختفي', x.r.rules.loot === false && !('area' in lb), lb.rules); }
{ const x = match('ffa', ['host', 'b'], true); const d = toDrop(x); T += 400; let n = 0; for (let i = 0; i < 20; i++) { x.r.handle('b', { t: 'open', id: d.id, steps: 1, on: true }); } n = x.got('b', 'open').length; check('open أكتر من حد LIMITS: الزيادة بتتتجاهل', n <= 5, n);
  const msgs = [x.last('drop'), x.got('b', 'open').at(-1), { t: 'taken', id: d.id, by: 'b', what: 'ammo' }]; check('رسايل اللوت صغيرة وأرقام: sane وأقل من 120 حرف', msgs.every(m => sane(m) && JSON.stringify(m).length < 120), msgs.map(m => JSON.stringify(m).length));
  const c = new Room(() => { }); c.isHost = false; c.list = [{ id: 'b', hp: 100 }]; for (const m of msgs) c.apply(m); check('عند الضيف: رسايل اللوت مابتلمسش قايمة اللاعيبة', c.list.length === 1 && c.list[0].hp === 100); }
{ const x = match('ffa', ['host', 'b'], true); const d = toDrop(x); T += 3000; x.r.handle('b', { t: 'open', id: d.id, steps: d.need[0], on: true }); T = x.r.lootAt + 1; x.r.tick(); const cut = x.got('b', 'open').find(m => m.id === d.id && m.on === false), nd = x.got('b', 'drop').at(-1); check('صندوق جديد نزل وهو بيفتح القديم: open off بسبب gone، وبعدها drop الجديد', !x.P.b.open && cut?.why === 'gone' && cut.by === 'b' && nd.id !== d.id && x.wire.b.indexOf(cut) < x.wire.b.indexOf(nd), cut); }
{ const x = match('ffa', ['host', 'b'], true); const d = toDrop(x); d.what = 'mask'; T += 3000; x.r.handle('b', { t: 'open', id: d.id, steps: d.need[0], on: true }); T += 2100; x.r.tick(); const k = x.got('b', 'taken').at(-1); check('التمويه: taken رايحة للكل (عند الحَكَم واللاعيبة)، والمدة من POWERS', x.last('taken')?.what === 'mask' && k?.what === 'mask' && k.by === 'b' && POWERS.mask.ms === 6000, k); }
Math.random = realRandom;
export { signal, count };
if (process.argv[1]?.endsWith('loot.mjs')) { console.log(bad ? `${bad} فشل` : 'كله تمام'); process.exit(bad ? 1 : 0); }
