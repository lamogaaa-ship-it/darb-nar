// s18: شغل العين على الخيط الرئيسي من أول الماتش، عدّ مش وقت (كادرات كاملة، وقصّات، وأسئلة الـworker كل 5 ث محاكاة). node tests/eyecount.mjs   PLACE=private
// بيقع لو أول 30 ث فيها شغل أكتر من بعدها بأكتر من 10% (تسخين متأخر أو طابور بيفضى في الأول)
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
// عدّ (مش وقت): شغل العين على الخيط الرئيسي من أول الماتش، كل 5 ث محاكاة
let bmps = { full: 0, crop: 0 }; globalThis.createImageBitmap = async (v, ...a) => { a.length ? bmps.crop++ : bmps.full++; return { close() { } }; };
const world = WORLDS.stood(), d = rig(world, { roster: [P('foe', RED)], me: { sig: BLUE }, place: process.env.PLACE || 'public' }); d.check = () => { };
const real = d.ask; d.ask = async m => { if (m.t === 'run') { T += 30; return { people: world.feed() }; } return real(m); };
d.cue.since = T; const out = [], per = []; let last = { ...bmps }, asks = 0, lastAsk = 0, st0 = JSON.stringify(d.cue.stat);
const t0 = T; let k = 0;
while (T - t0 < 60000) { T += 16.7; d.step(T); await flush(4); if (T - t0 >= (k + 1) * 5000) { k++; const L = d.log.length; const types = {}; for (const m of d.log.slice(lastAsk)) types[m.t] = (types[m.t] || 0) + 1; lastAsk = L; per.push((bmps.full - last.full) * 4 + bmps.crop - last.crop + (L - (lastAsk === L ? L : lastAsk))); out.push(`${k * 5}s full=${bmps.full - last.full} crop=${bmps.crop - last.crop} ${JSON.stringify(types)} warm=${d.cue.stat.warm} tier=${d.cue.tier}`); last = { ...bmps }; } }
console.log(out.join('\n')); const a = per.slice(0, 6).reduce((s, v) => s + v, 0) / 6, b = per.slice(6).reduce((s, v) => s + v, 0) / (per.length - 6), good = a <= b * 1.1;
console.log(good ? 'OK  ' : 'FAIL', 'أول 30 ث مش أتقل من بعدها (وزن الكادر الكامل ×4)', JSON.stringify({ first: +a.toFixed(1), after: +b.toFixed(1) })); process.exit(good ? 0 : 1);
