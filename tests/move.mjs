// الموبايل بيلفّ والناس بتتحرك: كام طلقة على الجسم بتتحسب، وكام طلقة برّه بتتحسب غلط، وكام ضربة بتروح للشخص الغلط؟ حساب من غير متصفح.
//   node tests/move.mjs            الفحص
//   node tests/move.mjs 8442d46    ومعاه نسخة تانية من git للمقارنة (0.7)
// نفس Detector وMotion بتوع اللعبة. الكاميرا متأخرة 70 مللي عن الحساس، والحقيقة = اللي اللاعب شايفه على الشاشة لحظة الطلقة.
import '../tools/three-node.mjs';
import { execFileSync } from 'node:child_process'; import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const root = new URL('..', import.meta.url).pathname, git = f => execFileSync('git', ['-C', root, 'show', f], { encoding: 'utf8' }); let T = 1e5, bad = 0, seed = 5; const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
Object.defineProperty(globalThis, 'performance', { value: { now: () => T }, configurable: true }); globalThis.window ||= {}; globalThis.screen = { orientation: { angle: 0 } }; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const [{ Detector }, { Motion }, { signature }, { focalOf }, { WEAPONS }] = await Promise.all(['detect', 'motion', 'look', 'lens', 'weapons'].map(f => import(`../js/${f}.js`)));
const src = git('HEAD:js/eye-core.js'), body = src.slice(src.indexOf('  shape(p, m) {'), src.indexOf('  // ألوان اللبس من شبكة')), shape = new Function('focalOf', 'TORSO_M', `return { ${body} }.shape`)(focalOf, .52);
const flat = c => Array.from({ length: 360 }, (_, i) => c[i % 3] + i % 7), dress = (a, b) => signature({ up: flat(a), mid: flat(a), low: flat(b), light: [.2, .2, .2] }), RED = dress([190, 40, 40], [210, 200, 190]), BLUE = dress([40, 70, 170], [40, 42, 55]), GREEN = dress([40, 150, 70], [120, 80, 40]);
const VW = 1280, VH = 720, F = focalOf(VW, VH), BIG = { sx: 280, sy: 0, w: 720, h: 720, k: 720 / 256, H: 256, vw: VW, vh: VH }, LAG = 70, RAD = Math.PI / 180;
const man = (sig, d, X, j) => { const u = F * .52 / d / 50 / BIG.k, cx = (X - BIG.sx) / BIG.k, at = (a, b) => ({ x: cx + a * u + (rnd() - .5) * j, y: 128 + (b + 15) * u + (rnd() - .5) * j, s: 1 }), p = Array.from({ length: 33 }, () => at(0, -58)); Object.assign(p, { 7: at(6, -59), 8: at(-6, -59), 11: at(18, -40), 12: at(-18, -40), 13: at(26, -15), 14: at(-26, -15), 15: at(28, 12), 16: at(-28, 12), 23: at(11, 10), 24: at(-11, 10), 25: at(12, 45), 26: at(-12, 45), 27: at(12, 80), 28: at(-12, 80) }); return Object.assign(shape(p, BIG), { sig }); };
// الشخص رايح جاي بسرعة v في مدى A متر
const walk = (v, A = 1.1, o = 0) => t => { const P = 4 * A / v, u = ((t / 1000 + o) / P % 1 + 1) % 1; return A * (u < .5 ? 4 * u - 1 : 3 - 4 * u); };
const follow = (x, d) => t => -Math.atan(x(t - 120) / d) / RAD + 1.2 * Math.sin(t / 310); // اللاعب بيتابعه متأخر شوية وإيده بتهتز
const CASES = {
  'واقف 3م، الموبايل ثابت': { d: 3, who: [['a', RED, () => 0]], on: 98 }, 'واقف 6م، الموبايل ثابت': { d: 6, who: [['a', RED, () => 0]], on: 98 }, 'واقف 12م، الموبايل ثابت': { d: 12, who: [['a', RED, () => 0]], on: 98 },
  'واقف 6م، الموبايل بيلف 20°/ث': { d: 6, yaw: t => 5 * Math.sin(t / 250), who: [['a', RED, () => 0]], on: 90, off: 8 }, 'واقف 6م، الموبايل بيلف 60°/ث': { d: 6, yaw: t => 15 * Math.sin(t / 250), who: [['a', RED, () => 0]], on: 85, off: 10 },
  'ماشي، الموبايل ثابت': { d: 6, who: [['a', RED, walk(1.2)]], off: 12 }, 'ماشي، الموبايل بيتابعه': { d: 6, yaw: follow(walk(1.2), 6), who: [['a', RED, walk(1.2)]], off: 12 },
  'اتنين جنب بعض ماشيين': { d: 6, who: [['a', RED, t => walk(1.2)(t) - .4], ['b', BLUE, t => walk(1.2)(t) + .4]], swap: 5 }, 'اتنين بيعدّوا على بعض': { d: 6, who: [['a', RED, walk(1.2)], ['b', BLUE, t => -walk(1.2)(t)]], swap: 8 },
};
function play(D, M, c, ms) {
  T = 1e5; seed = 5; const d = new D({ videoWidth: VW, videoHeight: VH }), mo = new M(), yaw = c.yaw || (() => 0), gun = WEAPONS[0]; d.w = {}; d.drift = (t, to) => mo.drift(t, to); d.roster = [{ id: 'a', sig: RED }, { id: 'b', sig: BLUE }]; d.me = { sig: GREEN };
  const px = (x, t) => F * Math.tan(Math.atan(x(t) / c.d) + yaw(t) * RAD), R = { on: 0, hit: 0, off: 0, wrong: 0, named: 0, swap: 0 }; let job = null, last = 0, fire = 0, sense = 0;
  for (const end = T + 2000 + 30000; T < end; T += 4) {
    if (T >= sense) { sense = T + 16; mo.read({ alpha: yaw(T), beta: 90, gamma: 0 }); }
    if (job && T >= job.done) { d.take(job.people, BIG, job.shot, ms); job = null; }
    if (!job && T - last >= Math.max(50, d.ms * 1.2)) { last = T; job = { shot: T, done: T + ms, people: c.who.map(([, sig, x]) => man(sig, c.d, VW / 2 + px(x, T - LAG), .7)).sort(() => rnd() - .5) }; }
    if (T < 102000 || T < fire) continue; fire = T + 36; const h = d.shoot(gun, 0), at = c.who.map(([id, , x]) => [id, Math.abs(px(x, T - LAG)) / F * c.d]), on = at.filter(a => a[1] < .13);
    if (on.length) { R.on++; R.hit += !!h; if (h?.who && on.length === 1 && at.every(a => a === on[0] || a[1] > .42)) { R.named++; R.swap += h.who.id !== on[0][0]; } } else if (at.every(a => a[1] > .42)) { R.off++; R.wrong += !!h; }
  }
  const pc = (a, b) => b > 20 ? Math.round(1000 * a / b) / 10 : null; return { صح: pc(R.hit, R.on), غلط: pc(R.wrong, R.off), 'لغيره': c.swap ? pc(R.swap, R.named) : undefined };
}
let Old = null; if (process.argv[2]) { const dir = mkdtempSync(join(tmpdir(), 'dnmv-')); mkdirSync(dir + '/js'); writeFileSync(dir + '/package.json', '{"type":"module"}'); for (const f of ['detect', 'lens', 'look', 'motion']) writeFileSync(`${dir}/js/${f}.js`, git(`${process.argv[2]}:js/${f}.js`)); const i = f => import(pathToFileURL(`${dir}/js/${f}.js`)); Old = [(await i('detect')).Detector, (await i('motion')).Motion]; rmSync(dir, { recursive: true }); }
for (const [n, c] of Object.entries(CASES)) for (const ms of [50, 150, 250, 400]) {
  const r = play(Detector, Motion, c, ms), o = Old && play(...Old, c, ms), slow = ms > 300, lim = (a, b) => a == null || a <= b, v = o ? { قبل: o, بعد: r } : r;
  ok(`${n}، كشف ${ms}`, (c.on == null || slow && c.yaw || r.صح >= c.on) && (c.off == null || lim(r.غلط, c.off)) && (c.swap == null || lim(r['لغيره'], slow ? 10 : c.swap)), v);
}
console.log(bad ? `FAIL ${bad}` : 'كله تمام'); process.exit(bad ? 1 : 0);
