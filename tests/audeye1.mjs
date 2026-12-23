// aud-eye: اختبارات واقعية للحام بين العين والماتش (مدخلات مصنوعة بس). node tests/audeye1.mjs
import { readFileSync } from "node:fs";
const root = new URL('..', import.meta.url).pathname
let T = 1e5, seed = 1; Object.defineProperty(globalThis, 'performance', { value: { now: () => T }, configurable: true });
const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; Math.random = rnd;
globalThis.createImageBitmap = async () => ({ closed: false, close() { this.closed = true; } }); globalThis.fetch = async () => { throw new Error('net'); }; console.warn = () => { };
const flush = async (n = 60) => { for (let i = 0; i < n; i++) await null; };
const dir = root, im = f => import(new URL('file://' + dir + f).href);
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
let bad = 0; const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; }; const rejected = []; process.on('unhandledRejection', e => rejected.push(String(e?.message || e)));
const world = WORLDS.stood(), seat = (o = {}) => { const d = rig(world, { roster: [P('foe', RED)], me: { sig: BLUE }, place: 'private', ...o }); d.check = () => { }; d.cue.fetch = () => { }; for (let i = 0; i < 3; i++) { T += 60; d.take(world.feed(), BIG, T, 50); d.last = T; } return d; };

// 1+2) worker بيرمي في sharp: كل طلقة ليها حكم واحد، وبعد رميتين العين الحادة مقفولة لآخر الجلسة حتى بعد worker جديد وموديلات متركّبة
{ const d = seat(), real = d.ask, res = [], rets = []; d.ask = async m => { if (m.t === 'sharp') throw new Error('boom'); return real(m); };
  for (let i = 0; i < 2; i++) { T += 1000; d.take(world.feed(), BIG, T, 50); d.last = T; const r = d.cue.fire(gun, .0005, h => res.push(h)); rets.push(r); await flush(); }
  ok('worker بيرمي في sharp: كل طلقة ليها حكم واحد (0.8)', res.length + rets.filter(r => !r).length === 2, { n: res.length, bad: d.cue.bad, rets, busy: d.busy, jobs: d.cue.jobs.map(j => ({ end: j.end, run: j.run, shots: j.shots.length, warm: j.warm })), stat: { ...d.cue.stat, late: 0, fit: 0, part: 0 } });
  ok('بعد رميتين المستوى old', d.cue.bad === 2 && !d.cue.on, { bad: d.cue.bad, on: d.cue.on });
  d.ask = real; d.w = {}; T += 60; d.take(world.feed(), BIG, T, 50); for (const n of ['det', 'sel', 'mul']) d.cue.have[n] = { ok: true, ms: 10 };
  ok('worker جديد وموديلات متركّبة = العين الحادة ترجع', d.cue.src === d.w && d.cue.on, { src: d.cue.src === d.w, bad: d.cue.bad, on: d.cue.on }); }

// 3) createImageBitmap مابيرجعش: busy بتفضل true من غير مؤقّت يفكّها = العين واقفة (والطلقة على الماسك الحادة بتستنى)
{ const d = seat(), keep = globalThis.createImageBitmap, st = globalThis.setTimeout, timers = []; d.ask = async () => ({ people: [] });
  globalThis.createImageBitmap = () => new Promise(() => { }); globalThis.setTimeout = (f, ms, ...a) => { timers.push(ms); if (process.env.DBG) console.log(new Error().stack.split('\n').slice(2, 5).join('|')); return st(f, ms, ...a); };
  T += 100; timers.length = 0; d.step(T); await flush(); const busy = d.busy, t1 = timers.length; T += 5; const res = []; const fired = d.cue.fire(gun, .0005, h => res.push(h)); await flush(); await flush();
  globalThis.createImageBitmap = keep; globalThis.setTimeout = st;
  ok('step معلّق على createImageBitmap لقى مؤقّت يفكّ busy (مهلة)', busy === true && t1 > 0, { busy, timers: t1 });
  ok('والطلقة اللي بعدها (الـpump مستني busy) ليها طريق لحكم', fired === true && (res.length === 1 || t1 > 0), { res: res.length, jobs: d.cue.jobs.length, fired, deadline: t1 > 0 }); }

// 4) فيديو مقاسه صفر (الكاميرا وقفت) لحظة الطلقة: مفيش رمي، وحكم واحد
{ const d = seat(), res = []; const keep = [video.videoWidth, video.videoHeight]; video.videoWidth = video.videoHeight = 0; let thrown = null;
  try { T += 5; d.cue.fire(gun, .0005, h => res.push(h)); await flush(); } catch (e) { thrown = String(e); } video.videoWidth = keep[0]; video.videoHeight = keep[1];
  ok('videoWidth = 0 لحظة الطلقة: مفيش رمي وحكم واحد', !thrown && res.length === 1, { thrown, n: res.length }); }

// 5) done بيرمي (callback الحكم في main): الطلقة التانية على نفس الماسك بتضيع
{ const d = seat(), got = []; rejected.length = 0; T += 5; d.cue.fire(gun, .0005, () => { throw new Error('verdict'); }); T += 50; d.cue.fire(gun, .0005, h => got.push(h)); await flush(); await flush(); await new Promise(r => setTimeout(r, 20));
  ok('done الأولى رمت: الطلقة التانية بيجيلها حكم', got.length === 1 && !rejected.length, { got: got.length, rejected: rejected.slice(), joined: d.cue.stat.joined }); }

// 6) مفتاح التجربة: خاص ← عام من غير إعادة تحميل، وتدريب بين الاتنين
{ const F = await im('js/eye/flags.js'); for (const k of F.EYE_TRY) F.eyeWant[k] = true; const d = new Detector(video), set = place => { d.room = () => place ? { place } : null; F.eyeRoom(d); return F.EYE_TRY.every(k => EYE2[k]) ? 'on' : F.EYE_TRY.some(k => EYE2[k]) ? 'part' : 'off'; };
  const seq = [set('private'), set('public'), set(null), set('private'), set('public')]; ok('eyeRoom: خاص on، عام off، تدريب on، خاص on، عام off', seq.join() === 'on,off,on,on,off', seq);
  for (const k of F.EYE_TRY) delete F.eyeWant[k]; for (const k of F.EYE_TRY) EYE2[k] = F.EYE_CODE[k]; }
console.log(bad ? `FAIL ${bad}` : 'كله تمام'); process.exit(bad ? 1 : 0);
