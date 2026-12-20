// القصّات الكسولة (خ3) من غير متصفح:  node tests/cue.mjs
// 1) المفتاح مقفول = 0.6 بالظبط (ما عدا حساب حركة الشخص من 0.8، وده متقفل هنا ومقاس في tests/age.mjs): نفس الكادرات والطلقات ونفس الأرقام العشوائية على js/detect.js بتاع 0.6 (من git) وبتاع دلوقتي، والنتيجة والحالة واحدة
// 2) المفتاح مفتوح: الترتيب على الـworker، الميزانية، المهلة، التتبّع، وقواعد «مين ده»
import { execFileSync } from 'node:child_process'; import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const OLD = 'db3adae', root = new URL('..', import.meta.url).pathname; let bad = 0, T = 1e5; const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
Object.defineProperty(globalThis, 'performance', { value: { now: () => T }, configurable: true });
let seed = 1; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; let calls = 0; Math.random = () => { calls++; return rnd(); };
const { Detector } = await import('../js/detect.js'), { EYE2 } = await import('../js/eye/flags.js'), { Cue, CUE, cut } = await import('../js/eye/cue.js'), { signature } = await import('../js/look.js'), { focalOf } = await import('../js/lens.js'), { WEAPONS } = await import('../js/weapons.js');

// نفس هندسة eye-core.shape، من غير MediaPipe (المتصفح بس بيحمّلها)
const src = execFileSync('git', ['-C', root, 'show', 'HEAD:js/eye-core.js'], { encoding: 'utf8' }), body = src.slice(src.indexOf('  shape(p, m) {'), src.indexOf('  // ألوان اللبس من شبكة')), shape = new Function('focalOf', 'TORSO_M', `return { ${body} }.shape`)(focalOf, .52);
const flat = c => Array.from({ length: 360 }, (_, i) => c[i % 3] + i % 7), dress = (a, b) => signature({ up: flat(a), mid: flat(a), low: flat(b), light: [.2, .2, .2] }), RED = dress([190, 40, 40], [210, 200, 190]), BLUE = dress([40, 70, 170], [40, 42, 55]), GREEN = dress([40, 150, 70], [120, 80, 40]);
const VW = 1280, VH = 720, F = focalOf(VW, VH), BIG = { sx: 280, sy: 0, w: 720, h: 720, k: 720 / 256, H: 256, vw: VW, vh: VH };
// واقف على بُعد d متر، ونص جسمه على بكسل (X,Y) من الكادر
const man = (sig, d, X = VW / 2, Y = VH / 2, m = BIG) => { const u = F * .52 / d / 50 / m.k, cx = (X - m.sx) / m.k, cy = (Y - m.sy) / m.k, at = (a, b) => ({ x: cx + a * u, y: cy + (b + 15) * u, s: 1 }), p = Array.from({ length: 33 }, () => at(0, -58)); Object.assign(p, { 7: at(6, -59), 8: at(-6, -59), 11: at(18, -40), 12: at(-18, -40), 13: at(26, -15), 14: at(-26, -15), 15: at(28, 12), 16: at(-28, 12), 23: at(11, 10), 24: at(-11, 10), 25: at(11, 45), 26: at(-11, 45), 27: at(11, 80), 28: at(-11, 80) }); const o = shape(p, m); o.sig = sig; return o; };
const P = (id, sig, ally) => ({ id, name: id, sig, ally }), gun = WEAPONS[0];

// ---------- 1: مقفول = 0.6 ----------
ok('المفتاح في المستودع: الدويل الخاص بس', EYE2.cue === 'duel');
{
  const dir = mkdtempSync(join(tmpdir(), 'dn06-')); mkdirSync(dir + '/js'); writeFileSync(dir + '/package.json', '{"type":"module"}'); for (const f of ['detect', 'lens', 'look']) writeFileSync(`${dir}/js/${f}.js`, execFileSync('git', ['-C', root, 'show', `${OLD}:js/${f}.js`]));
  const { Detector: Old } = await import(pathToFileURL(dir + '/js/detect.js')), play = D => {
    seed = 77; calls = 0; T = 1e5; const log = [], d = new D({ videoWidth: VW, videoHeight: VH }); d.moved = () => ({ x: 0, y: 0 }); const pick = a => a[Math.floor(rnd() * a.length)], strip = h => h && { who: h.who?.id, status: h.status, zone: h.zone, hits: h.hits, dist: h.dist, ally: h.ally?.id };
    for (let g = 0; g < 400; g++) {
      if (g % 40 === 0) { d.roster = pick([[P('a', RED)], [P('a', RED), P('b', BLUE)], [P('a', RED, true), P('b', GREEN)]]); d.me = pick([null, { sig: BLUE }, { sig: GREEN }]); }
      T += pick([60, 60, 90, 350]); const yaw = rnd() * .05 - .025; d.drift = t => T - t > 2 ? { x: yaw, y: 0, z: -1 } : { x: 0, y: 0, z: -1 };
      d.take(Array.from({ length: Math.floor(rnd() * 3) }, () => man(pick([RED, BLUE, GREEN]), 3 + rnd() * 9, VW / 2 + (rnd() - .5) * 160, VH / 2 + (rnd() - .5) * 120)), BIG, T, 45);
      T += pick([10, 40, 430]); for (let i = 0; i < 4; i++) log.push(strip(d.shoot(pick(WEAPONS), .02 * rnd()))); log.push(strip(d.aim), d.ci, d.miss, d.tracks.map(t => [t.x, t.y, t.w, Object.values(t.sum).map(s => s.s)]), d.people.map(o => strip(d.identify(o))), calls);
    }
    return log;
  }, a = play(Old), b = play(Detector), hits = a.filter(h => h?.zone && h.hits).length; rmSync(dir, { recursive: true });
  ok('مقفول = 0.6: 1600 طلقة و400 كادر، النتيجة والتتبّع وعدد الأرقام العشوائية', JSON.stringify(a) === JSON.stringify(b) && hits > 200, { hits, calls });
}

// ---------- 2: مفتوح ----------
const video = { videoWidth: VW, videoHeight: VH }, flush = async () => { for (let i = 0; i < 20; i++) await null; }; let closed = 0, shots = []; globalThis.createImageBitmap = async (v, sx, sy, w) => ({ w, close() { closed++; } });
// worker مزيّف: see(m) بترجّع الناس اللي في القصّة، وms زمن الكشف
const rig = (see, { ms = 50, roster = [P('foe', RED)], me = { sig: BLUE } } = {}) => { const d = new Detector(video); d.cue = new Cue(d); d.roster = roster; d.me = me; d.asks = []; d.w = {}; d.ask = async m => { d.asks.push([m.map.w, T]); T += ms; return { people: see(m.map) }; }; d.drift = () => null; return d; }, feed = (d, L, n = 1) => { for (let i = 0; i < n; i++) { T += 60; d.take(L(i), BIG, T, 50); } T += 5; }, fire = d => { const r = { n: 0 }; r.ok = d.cue.fire(gun, .001, h => { r.n++; r.h = h; }); return r; };
const small = m => m.w < 200;
{ const m = cut(12, VW, VH), n = cut(3, VW, VH); ok('مقاس القصّات: 105 و419 بكسل في النص', Math.round(m.w) === 105 && Math.round(n.w) === 419 && m.sx + m.w / 2 === VW / 2 && n.H === 256, [m.w, n.w]); }
{ const d = rig(m => small(m) ? [man(RED, 11, VW / 2, VH / 2, m)] : []); feed(d, () => []); const r = fire(d); ok('النتيجة بعدين مش في نفس اللحظة', r.ok && r.n === 0); await flush(); ok('12 متر: القصّة لقته، وقصّة واحدة كفاية', r.n === 1 && r.h?.who?.id === 'foe' && r.h.cue && Math.abs(r.h.dist - 11) < .5 && d.asks.length === 1 && !d.busy, [r.h?.status, r.h?.dist, d.asks.length]); }
{ const d = rig(m => small(m) ? [] : [man(RED, 3, VW / 2, VH / 2, m)]); feed(d, () => []); const r = fire(d); await flush(); ok('3 متر: القصّة التانية لقته', r.h?.who?.id === 'foe' && d.asks.length === 2, [r.h?.status, d.asks.length]); }
{ const d = rig(() => []); feed(d, () => []); closed = 0; const r = fire(d); await flush(); ok('مفيش حد: null مرة واحدة، وقصّتين بالكتير', r.n === 1 && r.h === null && d.asks.length === 2, d.asks.length); }
{ const d = rig(() => []); feed(d, () => [man(RED, 6)]); ok('فيه حد تحت العلامة: الحكم العادي ومفيش قصّة', !fire(d).ok && d.asks.length === 0); T += 500; d.people = []; ok('الكشف العادي متأخر: مفيش قصّة', !fire(d).ok); d.w = null; ok('من غير worker: مفيش قصّة', !fire(d).ok); }
{ const d = rig(() => []); feed(d, () => []); d.busy = true; const r = fire(d); await flush(); ok('الـworker مشغول: بتستنى الكشف العادي', r.n === 0 && d.asks.length === 0); d.busy = false; d.cue.pump(); await flush(); ok('وبعده بتشتغل', r.n === 1 && d.asks.length === 2 && !d.busy); }
{ const d = rig(() => []); feed(d, () => []); d.busy = true; const r = fire(d); T += 1200; closed = 0; d.busy = false; d.cue.pump(); await flush(); ok('مستنية أكتر من المهلة: بتتلغي من غير كشف، والصور بتتقفل', r.n === 1 && r.h === null && d.asks.length === 0 && closed === 2, [d.asks.length, closed]); }
{ const d = rig(() => [], { ms: 50 }); let n = 0; const t0 = T; while (T - t0 < 10000) { T += 88; feed(d, () => []); fire(d); await flush(); n++; } const ms = d.asks.length * 50; ok('رش 10 ثواني: القصّات في حدود عُشر الوقت', d.asks.length >= 8 && ms / (T - t0) <= .12, { shots: n, crops: d.asks.length, share: +(ms / (T - t0)).toFixed(3) }); }
{ const d = rig(m => small(m) ? [man(RED, 11, VW / 2, VH / 2, m)] : []); feed(d, () => []); d.busy = true; const a = fire(d), b = fire(d); d.busy = false; d.cue.pump(); await flush(); feed(d, () => []); const c = fire(d); ok('طلقات ورا بعض على نفس القصّة: كشف واحد للكل', a.h?.who && b.h?.who && c.n === 1 && c.h?.who && d.asks.length === 1, d.asks.length); T += 500; feed(d, () => []); fire(d); await flush(); ok('نتيجة القصّة بتبوّظ بعد 400 مللي', d.asks.length === 2, d.asks.length); }
{ const d = rig(m => [man(GREEN, 11, VW / 2, VH / 2, m)]); feed(d, () => []); const r = fire(d); await flush(); ok('حد غريب: مفيش ضرر', r.h && !r.h.who && r.h.status === 'stranger', r.h?.status); }
{ const d = rig(m => [man(RED, 11, VW / 2, VH / 2, m)]); feed(d, () => [man(RED, 6, 400)]); const r = fire(d); await flush(); ok('اللاعب باين في مكان تاني: اللي هنا مش هو', r.h && !r.h.who && r.h.status === 'stranger', r.h?.status); }
{ const team = { roster: [P('mate', BLUE, true), P('foe', RED)], me: { sig: GREEN } }, see = m => [man(RED, 11, VW / 2, VH / 2, m)], d = rig(see, team); feed(d, () => []); let r = fire(d); await flush(); ok('فرق من غير تتبّع: مفيش ضرر', r.h && !r.h.who && r.h.status === 'unsure', r.h?.status); const e = rig(see, team); feed(e, () => [man(RED, 11)], 4); feed(e, () => [], 2); r = fire(e); await flush(); ok('فرق والكشف العادي كان متتبّعه من لحظة: ضرر', r.h?.who?.id === 'foe', r.h?.status); const f = rig(m => [man(BLUE, 11, VW / 2, VH / 2, m)], team); feed(f, () => []); r = fire(f); await flush(); ok('زميلي: مفيش ضرر', !r.h?.who && r.h?.status === 'ally', r.h?.status); }
{ const d = rig(() => []); let checks = 0; d.check = () => { checks++; }; d.ask = async () => { throw new Error('gone'); }; const w = console.warn; console.warn = () => { }; for (let i = 0; i < 3; i++) { T += 3000; feed(d, () => []); const r = fire(d); await flush(); if (i < 2) ok('الـworker وقع: الطلقة بترجع null والكشف بيكمّل', r.n === 1 && r.h === null && !d.busy); else ok('بعد غلطتين القصّات بتقف والضرب يفضل زي 0.6', !r.ok); } await new Promise(r => setTimeout(r, 5)); console.warn = w; ok('وفحص السلامة اشتغل', checks === 2, checks); }
{ const d = rig(() => []), g = globalThis.createImageBitmap; globalThis.createImageBitmap = async () => { throw new Error('video'); }; feed(d, () => []); const r = fire(d); await flush(); globalThis.createImageBitmap = g; ok('الفيديو مش جاهز: null، ومابتتحسبش غلطة worker', r.n === 1 && r.h === null && !d.busy && d.cue.bad === 0, [r.n, d.cue.bad]); }
console.log(bad ? `FAIL ${bad}` : 'كله تمام'); process.exit(bad ? 1 : 0);
