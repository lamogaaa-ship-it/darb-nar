// المقفول (EYE2.hold) = الجذع d5d79b0 بالتشغيل، والعين السريعة مفتوحة (EYE2.fast + part): tests/eyefix.mjs بيقارن وكل المفاتيح مقفولة، فـdetect.fastOn
// ماكانش بيتنده، ووقفة العين السريعة بعد الرجوع (Sharp.dim، 987e73a) ضاعت لما hold عمل method بنفس الاسم (245bf63..238a76a) من غير ما حاجة تقع.
// نفس التسلسل الثابت على الشجرتين (Detector وSharp الحقيقيين بـworker مزيّف): كشوف، طلقة عادية، طلقة وقت لفّة (رجوع blur) ثم fastOn عبر الزمن لحد ما الوقفة تخلص،
// وطلقات بعدها. الناتج (الحكم، fallen، fastOn، dim، dimmed، stat.back، والرسايل للـworker) بيتقارن بالحرف. وكمان: مفيش method متكررة في نفس الكلاس في js/.
// node tests/holdoff.mjs
import { execFileSync } from 'node:child_process'; import { mkdtempSync, writeFileSync, readFileSync, readdirSync, statSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const BASE = 'd5d79b0', root = new URL('..', import.meta.url).pathname;
let T = 1e5, seed = 1; Object.defineProperty(globalThis, 'performance', { value: { now: () => T }, configurable: true });
const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; Math.random = rnd;
globalThis.createImageBitmap = async () => ({ closed: false, close() { this.closed = true; } }); globalThis.fetch = async () => { throw new Error('net'); }; console.warn = () => { };
const flush = async (n = 60) => { for (let i = 0; i < n; i++) await null; };
// المدخلات من الشجرة الحالية (أرقام بس، نفسها للاتنين)
const { signature } = await import('../js/look.js'), { focalOf, CW } = await import('../js/lens.js'), { WEAPONS } = await import('../js/weapons.js');
const src = readFileSync(root + 'js/eye-core.js', 'utf8'), shape = new Function('focalOf', 'TORSO_M', `return { ${src.slice(src.indexOf('  shape(p, m) {'), src.indexOf('  // ألوان اللبس من شبكة'))} }.shape`)(focalOf, .52);
const flat = c => Array.from({ length: 360 }, (_, i) => c[i % 3] + i % 7), dress = (a, b) => signature({ up: flat(a), mid: flat(a), low: flat(b), light: [.2, .2, .2] }), RED = dress([190, 40, 40], [210, 200, 190]), BLUE = dress([40, 70, 170], [40, 42, 55]);
const VW = 1280, VH = 720, F = focalOf(VW, VH), C = { x: VW / 2, y: VH / 2 }, BIG = { sx: 280, sy: 0, w: 720, h: 720, k: 720 / 256, H: 256, vw: VW, vh: VH }, video = { videoWidth: VW, videoHeight: VH };
const man = (sig, d, X0 = C.x, Y0 = C.y, m = BIG) => { const u = F * .52 / d / 50 / m.k, cx = (X0 - m.sx) / m.k, cy = (Y0 - m.sy) / m.k, at = (a, b) => ({ x: cx + a * u, y: cy + (b + 15) * u, s: 1 }), p = Array.from({ length: 33 }, () => at(0, -58)); Object.assign(p, { 7: at(6, -59), 8: at(-6, -59), 11: at(18, -40), 12: at(-18, -40), 13: at(26, -15), 14: at(-26, -15), 15: at(28, 12), 16: at(-28, 12), 23: at(11, 10), 24: at(-11, 10), 25: at(11, 45), 26: at(-11, 45), 27: at(11, 80), 28: at(-11, 80) }); const o = shape(p, m); o.sig = sig; return o; };
const paint = (m, f) => { const a = new Uint8Array(CW * CW); for (let j = 0; j < CW; j++) for (let i = 0; i < CW; i++) a[j * CW + i] = Math.round(f(m.sx + (i + .5) * m.k, m.sy + (j + .5) * m.k) * 255); return a; }, rect = (x0, y0, x1, y1, v = 1) => (x, y) => x > x0 && x < x1 && y > y0 && y < y1 ? v : 0, B = (x0, y0, x1, y1, score = .9) => ({ x0, y0, x1, y1, score });
const gun = WEAPONS[0], body = B(560, 160, 720, 640), him = rect(560, 160, 720, 640);
const r3 = v => typeof v === 'number' ? Math.round(v * 100) / 100 : v, clean = h => h && Object.fromEntries(Object.entries(h).map(([k, v]) => [k, k === 'who' ? v?.id ?? null : k === 'o' ? !!v : k === 'at' ? v && { x: r3(v.x), y: r3(v.y) } : r3(v)]).filter(([, v]) => typeof v !== 'object' || v === null || !Array.isArray(v) || v.length < 20));
// اللفّة: بكسل كادر في المللي من وقت from (الرجوع blur وقت الضغط)
let from = Infinity; const K = 20 / 33, spin = (a, b = T) => ({ x: from === Infinity ? 0 : K * (Math.max(b, from) - Math.max(a, from)) / F, y: 0, z: -1 });

async function run(dir) {
  T = 1e5; seed = 1; from = Infinity; const im = f => import(pathToFileURL(dir + f).href);
  const { Detector } = await im('js/detect.js'), { Sharp, SHARP } = await im('js/eye/sharp.js'), { EYE2 } = await im('js/eye/flags.js'), X = await im('js/eye/pixel.js');
  for (const k of Object.keys(EYE2)) if (typeof EYE2[k] === 'boolean') EYE2[k] = false; EYE2.fast = true; EYE2.part = true; EYE2.hold = false;
  const W = { boxes: [body], sel: him, pose: m => [man(RED, 4, 640, 360, m)] };
  const d = new Detector(video), c = d.cue = new Sharp(d); d.w = {}; c.src = d.w; for (const n of ['det', 'sel', 'mul']) c.have[n] = { ok: true, ms: 10 };
  d.roster = [{ id: 'foe', name: 'foe', sig: RED }]; d.me = { sig: BLUE }; d.room = () => ({ place: 'private', down: [] }); d.tilt = () => 0; d.drift = spin; d.log = []; d.info = { ms: 20 }; d.check = () => { };
  d.ask = async m => { d.log.push(Object.fromEntries(Object.entries(m).filter(([k]) => k !== 'bmp').map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(3) : v]))); T += 60; if (m.t === 'run') return { people: [] }; if (m.t === 'model') return { t: 'model', r: { name: m.name, ok: true, ms: 10 } }; const box = m.box || X.pick(W.boxes, C, m.pts, m.r); if (!box) return { box: null, boxes: [] }; const map = X.bodyCut(box, C, VW, VH); return { box, boxes: m.box ? [] : W.boxes, map, sel: paint(map, W.sel), ...m.mul && { mul: paint(map, W.sel), hair: paint(map, () => 0) }, ...m.pose && { people: W.pose(map) } }; };
  const out = [], kind = v => typeof v === 'function' ? 'fn' : v, snap = tag => out.push({ tag, T: T - 1e5, calm: kind(c.calm), fast: d.fastOn, dim: !!c.dim?.(T), dimmed: d.dimmed ?? null, fallen: c.fallen ?? null, back: { ...c.stat?.back }, log: d.log.length });
  const shot = async tag => { const res = []; const ok = c.fire(gun, 0, h => res.push(clean(h))); await flush(); await flush(); out.push({ tag, ok: !!ok, res }); snap(tag + ':بعد'); };
  for (let i = 0; i < 3; i++) { T += 60; d.take([man(RED, 4)], BIG, T, 50); } await flush(); snap('بداية');
  await shot('عادية'); T += 400; snap('+400');
  T += 200; from = T - 40; await shot('لفّة');   // الرجوع blur: dimAt = T، والوقفة SHARP.dim
  from = Infinity; for (const dt of [40, 500, SHARP.dim / 2, SHARP.dim - 50, SHARP.dim + 50, SHARP.dim * 2]) { const t0 = T; T += dt; snap('وقفة+' + dt); T = t0; }
  T += SHARP.dim * 2; for (let i = 0; i < 3; i++) { T += 60; d.take([man(RED, 4)], BIG, T, 50); } await flush(); await shot('بعد الوقفة');
  c.fitting = true; c.fitN = 'مش-جزء'; snap('بيركّب');   /* get calm: العين بتركّب موديل = false (js/cine/warm.js → gov بيعفي الفريمات دي من الحمل) */ c.fitting = false; snap('ركّب');
  out.push({ tag: 'رسايل', log: d.log }); return out;
}

// أوصاف الـprototype: كل عضو في كلاسات الجذع (وسلسلة الوراثة) لازم نوعه يفضل هو هو (get/set قصاد method قصاد قيمة)؛ عضو جديد بيغطّي قديم بنوع تاني = FAIL
const MODS = { 'js/detect.js': ['Detector'], 'js/eye/sharp.js': ['Sharp'], 'js/eye/cue.js': ['Cue'], 'js/eye/beam.js': ['Watch'], 'js/eye/belief.js': ['Belief'], 'js/eye/models.js': ['Models'], 'js/eye/parts.js': ['Parts'], 'js/eye/report.js': ['Report'], 'js/motion.js': ['Motion'], 'js/camera.js': ['Camera'], 'js/heading.js': ['Compass'] };
const desc = (C, k) => { for (let p = C; p && p !== Object.prototype && p !== Function.prototype; p = Object.getPrototypeOf(p)) { const d = Object.getOwnPropertyDescriptor(p, k); if (d) return d.get || d.set ? `accessor(${d.get ? 'get' : ''}${d.set ? 'set' : ''})` : typeof d.value; } return 'مفيش'; };
const names = C => { const s = new Set(); for (let p = C; p && p !== Object.prototype && p !== Function.prototype; p = Object.getPrototypeOf(p)) for (const k of Object.getOwnPropertyNames(p)) if (!['constructor', 'prototype', 'length', 'name'].includes(k)) s.add(k); return s; };
async function shapes(dir) { const o = {}; for (const [f, cs] of Object.entries(MODS)) { let m; try { m = await import(pathToFileURL(dir + f).href); } catch { continue; } for (const n of cs) if (m[n]) o[n] = m[n]; } return o; }
let bad = 0; const ok = (n, cnd, v = '') => { console.log(cnd ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!cnd) bad++; };
const tmp = mkdtempSync(join(tmpdir(), 'dnoff-')); execFileSync('sh', ['-c', `git -C '${root}' archive ${BASE} js | tar -x -C '${tmp}'`]); writeFileSync(tmp + '/package.json', '{"type":"module"}');
let A, Bv, SA, SB; try { A = await run(tmp + '/'); Bv = await run(root); SA = await shapes(tmp + '/'); SB = await shapes(root); } finally { rmSync(tmp, { recursive: true, force: true }); }
const a = A.map(x => JSON.stringify(x)), b = Bv.map(x => JSON.stringify(x)), i = a.findIndex((x, k) => x !== b[k]);
const pause = A.filter(x => x.tag?.startsWith('وقفة+')).map(x => +x.fast).join('');
ok(`الجذع ${BASE} نفسه فيه الوقفة (fastOn بعد الرجوع عبر الزمن: ${pause})`, /^0+1+$/.test(pause));
ok(`hold مقفول + fast مفتوح = ${BASE} بالتشغيل: ${a.length} سطر (الحكم، fastOn عبر الزمن، dim، dimmed، stat.back، الرسايل) بالحرف`, i < 0 && a.length === b.length, i < 0 ? '' : { at: i, now: Bv[i], was: A[i] });

const moved = []; let nm = 0; for (const [n, C] of Object.entries(SA)) { const D = SB[n]; if (!D) { moved.push(n + ': الكلاس اختفى'); continue; } for (const [where, a, b] of [['proto', C.prototype, D.prototype], ['static', C, D]]) for (const k of names(a)) { nm++; const x = desc(a, k), y = desc(b, k); if (x !== y) moved.push(`${n}.${where === 'static' ? 'static ' : ''}${k}: ${x} → ${y}`); } }
ok(`أوصاف الـprototype: ${nm} عضو في ${Object.keys(SA).length} كلاس من ${BASE} نوعهم زي ما هو (get/set/method/قيمة، بالوراثة)`, !moved.length, moved.length ? moved : '');
// method متكررة في نفس الكلاس: التانية بتغطّي الأولى من غير أي خطأ (ده اللي حصل لـdim)
const files = []; const walk = p => { for (const f of readdirSync(p)) { const q = join(p, f); if (statSync(q).isDirectory()) walk(q); else if (f.endsWith('.js')) files.push(q); } }; walk(root + 'js');
const dup = []; for (const f of files) { const L = readFileSync(f, 'utf8').split('\n'); let cls = null, seen = null;
  const out = () => { if (seen) for (const [k, X] of seen) if (X.length > 1 && !(X.length === 2 && X.some(x => x[0] === 'get') && X.some(x => x[0] === 'set'))) dup.push(`${f.slice(root.length)}:${X.map(x => x[1] + ':' + x[0]).join(',')} ${cls}.${k}`); seen = null; };
  for (const [n, l] of L.entries()) { const m = /^(?:export\s+)?(?:default\s+)?class\s+(\w+)/.exec(l); if (m) { out(); cls = m[1]; seen = new Map(); continue; } if (cls && /^}/.test(l)) { out(); cls = null; continue; }
    const q = cls && /^ {2}(static\s+)?(async\s+)?(get\s+|set\s+)?\*?([A-Za-z_$#][\w$]*)\s*\([^)]*\)\s*\{/.exec(l); if (!q || ['if', 'for', 'while', 'switch', 'catch', 'return'].includes(q[4])) continue;
    const k = q[4], kd = (q[3] || 'm').trim(); (seen.get(k) || seen.set(k, []).get(k)).push([kd, n + 1]); }
  out(); }
ok(`مفيش اسم متكرر في نفس الكلاس (method/get/static، إلا زوج get+set) (${files.length} ملف)`, !dup.length, dup.length ? dup : '');
console.log(bad ? `FAIL ${bad}` : 'كله تمام'); process.exit(bad ? 1 : 0);
