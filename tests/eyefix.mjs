// المقفول = p8/int قبل s1 (998c807) بالتشغيل مش بقراية النص: node tests/eyefix.mjs   (وmake يحسب الـfixture مرة من 998c807)
// Detector وSharp الحقيقيين بـworker مزيّف (زي tests/pixel.mjs 3) على 240 جولة × طلقتين مثبّتين (عوالم: واقف، من غير هيكل، فاضي، صندوق من غير ماسك، نص، جنب العلامة، اتنين، ضعيف، ماسك باهت، مكان فيه ناس، خرطوش، والطلقة التانية بعد 150 أو 350 أو 900 مللي)،
// والناتج (الحكم + الرسايل للـworker) بيتقارن بالحرف بـtests/whoout/eyefix-998c807.json. المفاتيح زي المستودع (كلها مقفولة)، ومن غير ?eye.
import { execFileSync } from 'node:child_process'; import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const BASE = '998c807', root = new URL('..', import.meta.url).pathname, FIX = root + 'tests/whoout/eyefix-998c807.json', make = process.argv.includes('make');
let T = 1e5, seed = 1; Object.defineProperty(globalThis, 'performance', { value: { now: () => T }, configurable: true });
const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; Math.random = rnd;
globalThis.createImageBitmap = async () => ({ closed: false, close() { this.closed = true; } }); globalThis.fetch = async () => { throw new Error('net'); }; console.warn = () => { };
const flush = async (n = 60) => { for (let i = 0; i < n; i++) await null; };
let dir = root; if (make) { dir = mkdtempSync(join(tmpdir(), 'dnfix-')); execFileSync('sh', ['-c', `git -C '${root}' archive ${BASE} js | tar -x -C '${dir}'`]); writeFileSync(dir + '/package.json', '{"type":"module"}'); dir += '/'; }
const im = f => import(pathToFileURL(dir + f).href);
const { Detector } = await im('js/detect.js'), { Sharp } = await im('js/eye/sharp.js'), { EYE2 } = await im('js/eye/flags.js'), X = await im('js/eye/pixel.js');
// المدخلات من الشجرة الحالية (أرقام بس، نفسها للاتنين)
const { signature } = await import('../js/look.js'), { focalOf, CW } = await import('../js/lens.js'), { WEAPONS } = await import('../js/weapons.js');
const src = readFileSync(root + 'js/eye-core.js', 'utf8'), shape = new Function('focalOf', 'TORSO_M', `return { ${src.slice(src.indexOf('  shape(p, m) {'), src.indexOf('  // ألوان اللبس من شبكة'))} }.shape`)(focalOf, .52);
const flat = c => Array.from({ length: 360 }, (_, i) => c[i % 3] + i % 7), dress = (a, b) => signature({ up: flat(a), mid: flat(a), low: flat(b), light: [.2, .2, .2] }), RED = dress([190, 40, 40], [210, 200, 190]), BLUE = dress([40, 70, 170], [40, 42, 55]), GREEN = dress([40, 150, 70], [120, 80, 40]);
const VW = 1280, VH = 720, F = focalOf(VW, VH), C = { x: VW / 2, y: VH / 2 }, BIG = { sx: 280, sy: 0, w: 720, h: 720, k: 720 / 256, H: 256, vw: VW, vh: VH }, video = { videoWidth: VW, videoHeight: VH };
const man = (sig, d, X0 = C.x, Y0 = C.y, m = BIG) => { const u = F * .52 / d / 50 / m.k, cx = (X0 - m.sx) / m.k, cy = (Y0 - m.sy) / m.k, at = (a, b) => ({ x: cx + a * u, y: cy + (b + 15) * u, s: 1 }), p = Array.from({ length: 33 }, () => at(0, -58)); Object.assign(p, { 7: at(6, -59), 8: at(-6, -59), 11: at(18, -40), 12: at(-18, -40), 13: at(26, -15), 14: at(-26, -15), 15: at(28, 12), 16: at(-28, 12), 23: at(11, 10), 24: at(-11, 10), 25: at(11, 45), 26: at(-11, 45), 27: at(11, 80), 28: at(-11, 80) }); const o = shape(p, m); o.sig = sig; return o; };
const paint = (m, f) => { const a = new Uint8Array(CW * CW); for (let j = 0; j < CW; j++) for (let i = 0; i < CW; i++) a[j * CW + i] = Math.round(f(m.sx + (i + .5) * m.k, m.sy + (j + .5) * m.k) * 255); return a; }, rect = (x0, y0, x1, y1, v = 1) => (x, y) => x > x0 && x < x1 && y > y0 && y < y1 ? v : 0, B = (x0, y0, x1, y1, score = .9) => ({ x0, y0, x1, y1, score });
const P = (id, sig, ally) => ({ id, name: id, sig, ally }), gun = WEAPONS[0], shotgun = WEAPONS.find(w => w.pellets > 1), pick = a => a[Math.floor(rnd() * a.length)];
const body = B(560, 160, 720, 640), him = rect(560, 160, 720, 640), side = B(700, 200, 820, 600), sideM = rect(700, 200, 820, 600);
const WORLDS = {
  stood: () => ({ boxes: [body], sel: him, pose: m => [man(RED, 4, 640, 360, m)], feed: () => [man(RED, 4)] }),
  nopose: () => ({ boxes: [body], sel: him, feed: () => [] }),
  empty: () => ({ boxes: [], feed: () => [] }),
  nomask: () => ({ boxes: [body], sel: () => 0, pose: m => [man(RED, 4, 640, 360, m)], feed: () => [man(RED, 4)] }),
  half: () => ({ boxes: [body], sel: rect(560, 160, 720, 360, .8), mul: rect(560, 160, 720, 360, .6), feed: () => [] }),
  side: () => ({ boxes: [side], sel: sideM, pose: m => [man(BLUE, 6, 760, 400, m)], feed: () => [man(BLUE, 6, 760, 400)] }),
  two: () => ({ boxes: [body, side], sel: (x, y) => Math.max(him(x, y), sideM(x, y)), pose: m => [man(RED, 4, 640, 360, m), man(BLUE, 6, 760, 400, m)], feed: () => [man(RED, 4), man(BLUE, 6, 760, 400)] }),
  weak: () => ({ boxes: [B(560, 160, 720, 640, .12)], sel: him, feed: () => [] }),
  faint: () => ({ boxes: [body], sel: rect(560, 160, 720, 640, .55), mul: rect(560, 160, 720, 640, .3), feed: () => [man(RED, 4)] }),
};
const rig = (world, { roster, me, place }) => {
  const d = new Detector(video), c = d.cue = new Sharp(d); d.w = {}; c.src = d.w; for (const n of ['det', 'sel', 'mul']) c.have[n] = { ok: true, ms: 10 }; d.roster = roster; d.me = me; d.room = () => ({ place, down: [] }); d.tilt = () => 0; d.drift = () => null; d.log = []; d.info = { ms: 20 };
  d.ask = async m => { d.log.push(Object.fromEntries(Object.entries(m).filter(([k]) => k !== 'bmp').map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(3) : v]))); T += 60; if (m.t === 'run') return { people: [] }; if (m.t === 'model') return { t: 'model', r: { name: m.name, ok: true, ms: 10 } }; const box = m.box || X.pick((world.boxes || []).filter(b => b.score >= .2), C, m.pts, m.r); if (!box) return { box: null, boxes: [] }; const map = X.bodyCut(box, C, VW, VH); return { box, boxes: m.box ? [] : world.boxes.filter(b => b.score >= .2), map, sel: paint(map, world.sel), ...m.mul && { mul: paint(map, world.mul || world.sel), hair: paint(map, () => 0) }, ...m.pose && { people: world.pose?.(map) || [] } }; };
  return d;
};
const r3 = v => typeof v === 'number' ? Math.round(v * 100) / 100 : v, clean = h => h && Object.fromEntries(Object.entries(h).map(([k, v]) => [k, k === 'who' ? v?.id ?? null : k === 'at' ? v && { x: r3(v.x), y: r3(v.y) } : r3(v)]).filter(([, v]) => typeof v !== 'object' || v === null || !Array.isArray(v) || v.length < 20));
const T0 = T, play = async () => { const out = []; seed = 1234; T = T0;
for (let g = 0; g < 240; g++) {
  const kind = Object.keys(WORLDS)[g % Object.keys(WORLDS).length], world = WORLDS[kind](), roster = pick([[P('foe', RED)], [P('foe', RED), P('b', BLUE)], [P('foe', RED, true), P('g', GREEN)]]), me = pick([null, { sig: BLUE }]), place = pick(['private', 'public']);
  const d = rig(world, { roster, me, place }); for (let i = 0, n = 1 + Math.floor(rnd() * 3); i < n; i++) { T += 60; d.take(world.feed(), BIG, T, 50); } T += 5;
  const w = pick([gun, gun, shotgun]), spread = pick([.0005, .004, .012]), res = []; const ok = d.cue.fire(w, spread, h => res.push(clean(h))); await flush();
  const dt = pick([150, 350, 900]); for (let t = 0; t < dt; t += 60) { T += 60; d.take(world.feed(), BIG, T, 50); await flush(5); } const ok2 = d.cue.fire(w, spread, h => res.push(clean(h))); await flush();   // طلقة تانية: ماسك جاهز ولا حكم جديد
  out.push({ g, kind, place, n: roster.length, ok, ok2, res, msgs: d.log.map(m => Object.keys(m).sort().join(',') + '|' + JSON.stringify([m.t, m.box && m.box.score, m.mul, m.pose, m.ask])) });
}
return out; }, out = await (async () => { const F0 = await im('js/eye/flags.js'), P0 = F0.EYE_PRIVATE || []; for (const k of P0) F0.eyeWant[k] = false; F0.eyeScope(true); try { return await play(); } finally { for (const k of P0) delete F0.eyeWant[k]; F0.eyeScope(true); } })();   /* المقفول بالحرف: مفاتيح EYE_PRIVATE مقفولة صريح (eyeWant) عشان الغرفة الخاصة ماتفتحهاش */
const txt = JSON.stringify(out);
if (make) { writeFileSync(FIX, JSON.stringify({ base: BASE, keys: EYE2, shots: out }, null, 0) + '\n'); rmSync(dir, { recursive: true, force: true }); console.log(`fixture من ${BASE}: ${out.length} طلقة، ${out.filter(o => o.res[0]?.who).length} اتحسبت على لاعب، ${out.reduce((a, o) => a + o.msgs.length, 0)} رسالة → ${FIX}`); process.exit(0); }
const fx = JSON.parse(readFileSync(FIX, 'utf8')), A = JSON.stringify(fx.shots); let bad = 0; const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
const PV = ((await im('js/eye/flags.js')).EYE_PRIVATE || []); ok('المفاتيح مقفولة (من غير ?eye)، وEYE_PRIVATE بس مفتوحة برّه العام', EYE2.fast === PV.includes('fast') && EYE2.part === PV.includes('part') && !EYE2.aim && !EYE2.who, { fast: EYE2.fast, part: EYE2.part, aim: EYE2.aim, who: EYE2.who });
const diff = out.findIndex((o, i) => JSON.stringify(o) !== JSON.stringify(fx.shots[i]));
ok(`مقفول = ${BASE} بالتشغيل: ${out.length} طلقة (الحكم والرسايل للـworker) بالحرف`, txt === A, diff < 0 ? '' : { at: diff, now: out[diff], was: fx.shots[diff] });
ok('والعوالم بتفرق (الاختبار مش فاضي)', new Set(out.map(o => JSON.stringify(o.res))).size > 10 && out.some(o => o.res[0]?.who) && out.some(o => o.res.length && o.res[0] === null), new Set(out.map(o => JSON.stringify(o.res))).size);
// العدالة (مراجعة s16): ?eye=fast,part,aim,pair مفتوحة من الرابط (eyeWant). الماتش العام = المقفول بالحرف، والغرفة الخاصة بتتغيّر (المفاتيح شغّالة فعلًا)
{ const F = await im('js/eye/flags.js'); for (const k of F.EYE_TRY) F.eyeWant[k] = true; F.eyeScope(true); const o2 = await play(), pub = o2.filter(o => o.place === 'public'), pri = o2.filter(o => o.place === 'private'), fp = fx.shots.filter(o => o.place === 'public'), fr = fx.shots.filter(o => o.place === 'private');
  const dp = pub.findIndex((o, i) => JSON.stringify(o) !== JSON.stringify(fp[i])); ok(`?eye=fast,part,aim,pair + ماتش عام (${pub.length} جولة) = المقفول بالحرف`, dp < 0, dp < 0 ? '' : { at: dp, now: pub[dp], was: fp[dp] });
  const ch = pri.filter((o, i) => JSON.stringify(o) !== JSON.stringify(fr[i])).length; ok('ونفس المفاتيح في الغرفة الخاصة شغّالة (جولات اتغيّرت)', ch > 0, `${ch}/${pri.length}`);
  const d = new Detector(video); d.room = () => null; F.eyeRoom(d); const tr = EYE2.pair && EYE2.part; d.room = () => ({ place: 'public' }); F.eyeRoom(d); const pu = !EYE2.pair && !EYE2.part && !EYE2.fast && !EYE2.aim; ok('eyeRoom: تدريب (مفيش ماتش) مفتوح، وماتش عام مقفول', tr && pu, { tr, pu });
  for (const k of F.EYE_TRY) delete F.eyeWant[k]; for (const k of F.EYE_TRY) EYE2[k] = F.EYE_CODE[k]; }
// مراجعة s16: تسخين اتشال من غير تشغيل (fire بتشيل الـwarm اللي مااشتغلش) = الـbitmap بتاعه يتقفل، مش يستنى الـGC
{ const d = rig(WORLDS.stood(), { roster: [P('foe', RED)], me: { sig: BLUE }, place: 'private' }); for (let i = 0; i < 3; i++) { T += 60; d.take(WORLDS.stood().feed(), BIG, T, 50); } await flush();
  const bmp = await createImageBitmap(), stale = { at: T - 50, warm: true, run: false, end: false, pic: Promise.resolve(bmp), pts: [{ x: 0, y: 0 }], r: 1, shots: [] }; d.cue.jobs.push(stale); d.busy = true;   // busy: الطابور ماياخدهاش قبل fire
  T += 5; d.cue.fire(gun, .0005, () => { }); d.busy = false; await flush(); ok('fire بتقفل bitmap التسخين اللي اتشال من غير تشغيل', !d.cue.jobs.includes(stale) && bmp.closed, { gone: !d.cue.jobs.includes(stale), closed: bmp.closed }); }
// aud-eye بند 1: bad = رميات طلقات ورا بعض. رمية تسخين ماتتحسبش، وحكم ناجح بيصفّره
{ const d = rig(WORLDS.stood(), { roster: [P('foe', RED)], me: { sig: BLUE }, place: 'private' }), real = d.ask; d.check = () => { }; for (let i = 0; i < 3; i++) { T += 60; d.take(WORLDS.stood().feed(), BIG, T, 50); } await flush();
  d.ask = async m => { if (m.t === 'sharp') throw new Error('boom'); return real(m); };
  const W0 = { at: T, warm: true, run: false, end: false, pic: createImageBitmap(), pts: [{ x: 0, y: 0 }], r: 1, shots: [], vw: 1280, vh: 720 }; d.cue.jobs.push(W0); d.busy = false; await d.cue.pump(); await flush(); const afterWarm = d.cue.bad;
  const e = rig(WORLDS.stood(), { roster: [P('foe', RED)], me: { sig: BLUE }, place: 'private' }); for (let i = 0; i < 2; i++) { T += 60; e.take(WORLDS.stood().feed(), BIG, T, 50); } T += 5; e.cue.bad = 1; const got = []; e.cue.fire(gun, .0005, h => got.push(h)); await flush();
  ok('رمية تسخين مابتتحسبش، وحكم ناجح بعد رمية طلقة بيصفّر', W0.end && afterWarm === 0 && e.cue.bad === 0 && got.length === 1 && got[0]?.by === 'full', { afterWarm, now: e.cue.bad, got: got.map(h => h?.by) }); }
// aud-eye بند 1ب: بعد رميتين ورا بعض (0.8) العين الحادة بترجع لوحدها: محاولة بعد 10 ث (طلقة فشلت = الضعف لحد 60، تسخين فشل = 10 تاني)، ولو نجحت bad = 0. من غير worker جديد
{ const d = rig(WORLDS.stood(), { roster: [P('foe', RED)], me: { sig: BLUE }, place: 'private' }), real = d.ask; d.check = () => { }; for (let i = 0; i < 2; i++) { T += 60; d.take(WORLDS.stood().feed(), BIG, T, 50); } await flush();
  let boom = true; d.ask = async m => { if (m.t === 'sharp' && boom) throw new Error('boom'); return real(m); }; const by = [], tk = () => { T += 60; d.take(WORLDS.stood().feed(), BIG, T, 50); d.last = T; };
  for (let i = 0; i < 2; i++) { T += 1000; tk(); d.cue.fire(gun, .0005, () => { }); await flush(); } const off0 = d.cue.on;
  T += 5000; tk(); const off5 = d.cue.on; T += 5200; tk(); const on10 = d.cue.on; d.cue.fire(gun, .0005, () => { }); await flush(); const off2 = d.cue.on, bad3 = d.cue.bad;   // المحاولة فشلت
  T += 8000; tk(); const off12 = d.cue.on; T += 13000; tk(); const on21 = d.cue.on; boom = false; d.cue.fire(gun, .0005, h => by.push(h?.by)); await flush(); await flush();
  ok('0.8 بعد رميتين، وبعد 10 ث محاولة، وفشلها = 0.8 تاني، ونجاحها بيرجّع الحاد', !off0 && !off5 && on10 && !off2 && bad3 >= 2 && !off12 && on21 && by[0] === 'full' && d.cue.bad === 0 && d.cue.on && d.cue.stat.sick === 2, { off0, off5, on10, off2, bad3, off12, on21, by, bad: d.cue.bad, sick: d.cue.stat.sick }); }
// s23 بند 2: سطر تجربة الموبايل (trial): فاضي من غير مفاتيح تجربة، ومعاها أرقام بس (ضغطات، بالبكسل، احتياطي، زمن الحكم، وقعت كام مرة)
{ const F = await import('../js/eye/flags.js'), d = rig(WORLDS.stood(), { roster: [P('foe', RED)], me: { sig: BLUE }, place: 'private' }); d.check = () => { }; for (let i = 0; i < 2; i++) { T += 60; d.take(WORLDS.stood().feed(), BIG, T, 50); d.last = T; } await flush();
  const empty = d.cue.trial?.(); F.eyeWant.part = true; F.eyeRoom(d); T += 5; d.cue.fire(gun, .0005, () => { }); await flush(); await flush(); const line = d.cue.trial?.() || ''; delete F.eyeWant.part; F.eyeScope(true); EYE2.part = F.EYE_CODE.part;
  ok('trial: فاضي من غير مفاتيح، ومعاها سطر أرقام', empty === '' && /^العين (fast\+)?part: ضغطات 1، بالبكسل 1 \(كامل 1، خفيف 0\)، احتياطي 0\.8 0،.*زمن الحكم p50 \d+ وp95 \d+ مللي، العين وقعت 0 مرة$/.test(line), { empty, line }); }
// s23 بند 1 (EYE2.zoom): القصّة الصغيرة (fine) شايفة الشخص والكبيرة لأ = إصابة بالأعلى. من غير fine نفس الحكم بالحرف. وfineCut نص القصّة وحوالين العلامة
{ const box = { x0: 560, y0: 160, x1: 720, y1: 640, score: .3 }, aim = { x: C.x, y: C.y }, map = X.bodyCut(box, aim, VW, VH), m2 = X.fineCut(map, aim, VW, VH), zero = new Uint8Array(CW * CW), full = new Uint8Array(CW * CW).fill(255);
  const plate = { map, box, boxes: [box], sel: zero, mul: zero, luma: 150, vw: VW, vh: VH }, j0 = X.judge(plate, aim, [{ x: 0, y: 0 }], 4, [], () => null), j1 = X.judge({ ...plate, fine: { map: m2, sel: full, mul: full } }, aim, [{ x: 0, y: 0 }], 4, [], () => null), j2 = X.judge({ ...plate, mul: null, fine: { map: m2, sel: full } }, aim, [{ x: 0, y: 0 }], 4, [], () => null);
  ok('zoom: fine بيقلب miss لـhit، والخفيف (sel بس) كمان، وfineCut نص القصّة على العلامة', j0 === null && j1?.hits === 1 && j2?.hits === 1 && Math.abs(m2.w - Math.max(X.PIX.min, map.w * X.PIX.zoom)) < 1e-9 && Math.abs(m2.sx + m2.w / 2 - aim.x) < 1 && Math.abs(m2.sy + m2.h / 2 - aim.y) < 1, { j0, j1: j1?.hits, j2: j2?.hits, w: [map.w, m2.w] }); }
// aud-eye بند 2: createImageBitmap مابيخلصش: بعد المهلة (BMP_MS) العين بتفك والطلقة بتاخد حكمها الاحتياطي
{ const d = rig(WORLDS.stood(), { roster: [P('foe', RED)], me: { sig: BLUE }, place: 'private' }); d.check = () => { }; for (let i = 0; i < 2; i++) { T += 60; d.take(WORLDS.stood().feed(), BIG, T, 50); } await flush();
  const keep = globalThis.createImageBitmap; globalThis.createImageBitmap = () => new Promise(() => { }); T += 5; const got = []; d.cue.fire(gun, .0005, h => got.push(h)); await flush(); const mid = { busy: d.busy, got: got.length };
  d.busy = false; d.last = 0; d.step(T += 100); await flush(); const stepBusy = d.busy;
  await new Promise(r => setTimeout(r, 2100)); globalThis.createImageBitmap = keep; await flush();
  ok('لقطة معلّقة: الطلقة بتاخد حكم واحد بعد المهلة، والكشف العادي بيفك busy', mid.busy && !mid.got && stepBusy && got.length === 1 && !d.busy, { mid, stepBusy, got: got.length, busy: d.busy, by: d.cue.stat.by }); }
// aud-eye بند 3: حكم الطلقة الأولى (callback في main) رمى: التانية على نفس الشغلانة بيجيلها حكمها، في Sharp وفي Cue (0.8)، ومن غير ما يتحسب رمية worker
for (const old of [false, true]) { const d = rig(WORLDS.stood(), { roster: [P('foe', RED)], me: { sig: BLUE }, place: 'private' }); d.check = () => { }; for (let i = 0; i < 2; i++) { T += 60; d.take(old ? [] : WORLDS.stood().feed(), BIG, T, 50); } await flush(); if (old) d.cue.have = {};   // Cue: الكشف العادي مالقاش حد، والقصّة مالقتش حد = حكم null للاتنين
  const kw = console.warn, kr = globalThis.reportError, errs = []; globalThis.reportError = e => errs.push(String(e?.message)); let thrown = null; const got = [];
  try { T += 5; d.cue.fire(gun, .0005, () => { throw new Error('verdict'); }); T += 30; d.cue.fire(gun, .0005, h => got.push(h)); await flush(); await flush(); } catch (e) { thrown = String(e); }
  globalThis.reportError = kr; console.warn = kw;
  ok(`done الأولى رمت (${old ? 'Cue' : 'Sharp'}): التانية ليها حكم، والغلطة اتبلّغت، وbad = 0`, !thrown && got.length === 1 && errs.includes('verdict') && d.cue.bad === 0, { thrown, got: got.length, errs, bad: d.cue.bad, on: d.cue.on }); }
// part مفتوح (s16 بند 2): سؤال الكاشف المقدّم. العلامة ثابتة على حتة مفيهاش صندوق من الهيكل: الكاشف بيتسأل قبل الضغطة، والضغطة بتاخد إجابته
{ const { SHARP } = await im('js/eye/sharp.js'); EYE2.part = true; const go = async (world, place = 'private') => { const d = rig(world, { roster: [P('foe', RED)], me: { sig: BLUE }, place }); for (let i = 0; i < 8; i++) { T += 60; d.take([], BIG, T, 50); await flush(5); } const pre = d.log.filter(m => m.t === 'sharp').length, res = []; T += 20; d.cue.fire(gun, .0005, h => res.push(clean(h))); await flush(); return { pre, after: d.log.filter(m => m.t === 'sharp').length - pre, asks: d.log.filter(m => m.t === 'sharp').map(m => !!m.box), res, stat: { pre: d.cue.stat.pre, early: d.cue.stat.early } }; };
  const a = await go({ ...WORLDS.nopose(), feed: () => [] }); ok('part: الكاشف اتسأل مقدّمًا (من غير صندوق)، والضغطة خدت صندوقه من غير سؤال كاشف تاني', a.pre >= 1 && a.asks[0] === false && a.after === 1 && a.asks.at(-1) === true && a.res[0]?.who === 'foe', a);
  const b = await go(WORLDS.empty()); ok('part: مالقاش حد مقدّمًا = الضغطة بترجع لـ0.8 على طول من غير سؤال', b.pre >= 1 && b.after === 0 && b.res.length === 1 && b.res[0] === null, b);
  SHARP.pre = 0; const c = await go(WORLDS.empty()); ok('SHARP.pre = 0: مفيش سؤال مقدّم، والضغطة بتسأل الكاشف (part زي s10)', c.pre === 0 && c.after === 1 && c.res[0] === null, c); EYE2.part = false; }
console.log(bad ? `FAIL ${bad}` : 'كله تمام'); process.exit(bad ? 1 : 0);
