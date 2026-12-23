// اختبار الحدّة (js/cine/sharptest.js): node tests/sharptest.mjs. من غير متصفح ومن غير شبكة: صور مصنّعة بس (ضوضاء، شطرنج، حواف)، مفيش أي صورة حقيقية.
//   pure: Laplacian ÷ متوسط² بترتيب صح على بلور معروف، ومش بيتأثر بالسطوع، والنص دقة بيفرّق النعومة الصغيرة عن البلور الكبير، وσ الحبيبات على ضوضاء معروفة، والتصنيف بسرعة الجيرو، وزاوية الكواترنيون.
//   Meter: كادرات بسرعات معروفة ← خانات مترتبة ونسبها للثابت، وفريمات/ث وأقل نافذة، والسطر.
//   alloc: Meter.frame ‏2000 مرة على نفس البافر من غير ما الـheap يكبر (عملية node فرعية بـ--expose-gc ونصف مساحة كبيرة، ومعاها حالة بتخصّص عمدًا عشان نتأكد إن القياس بيمسك).
//   run: runSharpTest بفيديو وساعة وجيرو وهميين: بيقف لوحده بعد 20 ث، أو لو الصفحة استخبت، أو بـstop()، وبيشيل كل listener ويمسح الكانفاس والبافرات، ومن غير console ولا localStorage ولا fetch. ومسار rAF بيكشف الكادر المكرر.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const M = await import('../js/cine/sharptest.js');
const { luma, lapVar, halve, noiseSigma, binOf, quatAngle, Meter, lineOf, runSharpTest, N } = M;

if (process.argv[2] === '--alloc') {   // العملية الفرعية بتاعة قياس التخصيص: new space بس، 5 لفّات × R كادر، وأول لفّتين تسخين (JIT وOSR بيخصّصوا مرة)، والرقم = أقل لفّة من الباقي
  const v8 = await import('node:v8'), bad = process.argv[3] === 'bad', R = +process.argv[4] || 2000, m = new Meter(), img = rgba(noise(1, 128, 60)), img2 = rgba(noise(2, 128, 60)), keep = [];
  const used = () => v8.getHeapSpaceStatistics().find(s => s.space_name === 'new_space').space_used_size;
  const pass = () => { m.reset(); for (let i = 0; i < R; i++) { m.frame(i & 1 ? img : img2, i * 33, i % 90, i < 150 ? 1 : 2); if (bad) keep.push(new Float32Array(8)); } };
  const d = []; for (let k = 0; k < 5; k++) { globalThis.gc(); const a = used(); pass(); d.push(used() - a); }
  console.log(JSON.stringify({ d: Math.min(...d.slice(2)), all: d })); process.exit(0);
}

let bad = 0;
const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

// ---------- صور مصنّعة ----------
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function gauss(r) { const u = Math.max(1e-9, r()), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function noise(seed, mean = 128, amp = 60, n = N) { const r = rng(seed), L = new Float32Array(n * n); for (let i = 0; i < L.length; i++) L[i] = mean + (r() * 2 - 1) * amp; return L; }
function checker(cell = 4, lo = 60, hi = 200, n = N) { const L = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) L[y * n + x] = ((x / cell | 0) + (y / cell | 0)) & 1 ? hi : lo; return L; }
function box(L, r, n = N, dirs = 'xy') {   // بلور مربع نصف قطره r (عدسة/فوكس تقريبي) أو في اتجاه x بس (حركة)
  let a = L; for (const d of dirs) { const o = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, c = 0; for (let k = -r; k <= r; k++) { const xx = d === 'x' ? x + k : x, yy = d === 'y' ? y + k : y; if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue; s += a[yy * n + xx]; c++; } o[y * n + x] = s / c; } a = o; } return a;
}
const scale = (L, k, add = 0) => L.map(v => v * k + add);
function rgba(L, sigma = 0, seed = 7) { const r = rng(seed), o = new Uint8ClampedArray(L.length * 4); for (let i = 0; i < L.length; i++) { const v = L[i] + (sigma ? gauss(r) * sigma : 0); o[i * 4] = o[i * 4 + 1] = o[i * 4 + 2] = v; o[i * 4 + 3] = 255; } return o; }
const lap = L => lapVar(L, N, N), lapH = L => { const h = new Float32Array(N * N / 4); halve(L, N, N, h); return lapVar(h, N / 2, N / 2); };

// ---------- pure ----------
{
  const w = new Float32Array(4), red = new Float32Array(1);
  luma(new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255, 255, 255, 255, 255, 10, 20, 30, 255]), w); luma(new Uint8ClampedArray([255, 0, 0, 255]), red);
  check('luma: أبيض 255 وأسود 0 والأحمر = وزنه', near(w[0], 255, .01) && w[1] === 0 && near(red[0], 255 * .299, .5), [w[0], w[1], red[0]]);
}
{
  const S = noise(3), C = checker(4), r = [0, 1, 2, 4].map(k => lap(k ? box(S, k) : S)), c = [0, 1, 2].map(k => lap(k ? box(C, k) : C));
  check('الترتيب: حاد > بلور 1 > بلور 2 > بلور 4 (ضوضاء)', r[0] > r[1] && r[1] > r[2] && r[2] > r[3], r.map(v => +v.toPrecision(3)));
  check('الترتيب على الشطرنج كمان', c[0] > c[1] && c[1] > c[2], c.map(v => +v.toPrecision(3)));
  check('النسبة منطقية: بلور 1 بيقلّل لـ1..50% (ضوضاء بيضا: المتوقع ~6%)', r[1] / r[0] > .01 && r[1] / r[0] < .5, +(r[1] / r[0]).toFixed(4));
  check('مطبّع للسطوع: الصورة ×0.5 = نفس الرقم (±2%)', near(lap(scale(S, .5)) / r[0], 1, .02), +(lap(scale(S, .5)) / r[0]).toFixed(4));
  check('تباين أقل (×0.5 + 64) = رقم أقل', lap(scale(C, .5, 64)) < c[0], [+lap(scale(C, .5, 64)).toPrecision(3), +c[0].toPrecision(3)]);
  const flat = new Float32Array(N * N).fill(90), dark = new Float32Array(N * N);
  check('سطح ساده = 0، وأسود كامل = 0 مش NaN', lap(flat) === 0 && lap(dark) === 0, [lap(flat), lap(dark)]);
  // نص الدقة: نعومة صغيرة (بلور 1) بتاكل الدقة الكاملة أكتر بكتير من النص، وبلور حركة كبير (15 بكسل) بياكل الاتنين
  const f1 = lap(box(S, 1)) / r[0], h1 = lapH(box(S, 1)) / lapH(S), mv = box(S, 7, N, 'x'), fm = lap(mv) / r[0], hm = lapH(mv) / lapH(S);
  check('نص الدقة: النعومة الصغيرة بتنزّل الكامل أكتر من النص', h1 > f1 * 2, { full: +f1.toFixed(4), half: +h1.toFixed(4) });
  check('بلور حركة 15 بكسل بينزّل الاتنين (تحت 15%)', fm < .15 && hm < .15, { full: +fm.toFixed(4), half: +hm.toFixed(4) });
  const s = rgba(noise(5)), L = new Float32Array(N * N); luma(s, L);
  check('من RGBA لـluma لـLaplacian نفس الرقم', near(lap(L) / lap(noise(5)), 1, .02));
}
{
  const base = noise(9), A = new Float32Array(N * N), B = new Float32Array(N * N); luma(rgba(base, 3, 11), A); luma(rgba(base, 3, 12), B);
  const s = noiseSigma(A, B), A2 = new Float32Array(N * N); luma(rgba(base, 0), A2);
  check('σ الحبيبات: ضوضاء σ=3 ← 2.7..3.3', s > 2.7 && s < 3.3, +s.toFixed(3));
  check('σ = 0 على كادرين زي بعض', noiseSigma(A2, A2) === 0);
  const C = new Float32Array(N * N); luma(rgba(scale(base, 1, 20), 3, 12), C);
  check('σ مش بيتأثر بتغيّر السطوع كله (+20)', near(noiseSigma(A, C), s, .15), +noiseSigma(A, C).toFixed(3));
}
{
  const t = [[0, 0], [2.99, 0], [3, 1], [14.9, 1], [15, 2], [44.9, 2], [45, 3], [300, 3], [null, -1], [NaN, -1], [-1, -1], [undefined, -1]];
  check('التصنيف بسرعة الجيرو (<3، 3..15، 15..45، ≥45، ومن غير رقم = -1)', t.every(([v, b]) => binOf(v) === b), t.map(([v]) => binOf(v)));
  const h = 10 * Math.PI / 360, a = { x: 0, y: 0, z: 0, w: 1 }, b = { x: 0, y: 0, z: Math.sin(h), w: Math.cos(h) }, nb = { x: 0, y: 0, z: -Math.sin(h), w: -Math.cos(h) };
  check('زاوية الكواترنيون: 10° (والإشارة المعكوسة نفس الزاوية)', near(quatAngle(a, b) * 180 / Math.PI, 10, 1e-6) && near(quatAngle(a, nb) * 180 / Math.PI, 10, 1e-6), +(quatAngle(a, b) * 180 / Math.PI).toFixed(4));
}

// ---------- Meter ----------
const S0 = noise(21);
function feed(m, { gyro = true, fps = 30, secs = 20 } = {}) {
  const imgs = { still: S0, b1: box(S0, 1, N, 'x'), b2: box(S0, 3, N, 'x'), mv: box(S0, 7, N, 'x') }, cache = {}; let k = 0;   // بلور حركة أفقي 3 و7 و15 بكسل
  const at = (name, i) => cache[name + (i & 3)] ||= rgba(imgs[name], 2, 100 + k++);   // 4 نسخ حبيبات مختلفة لكل صورة (σ=2)
  for (let i = 0; i < fps * secs; i++) {
    const t = 1000 + i * 1000 / fps, still = i < fps * 5, sp = still ? 1 : [8, 30, 90][i % 3], name = still ? 'still' : ['b1', 'b2', 'mv'][i % 3];
    m.frame(at(name, i), t, gyro ? sp : null, still ? 1 : 2);
  }
}
{
  const m = new Meter(); feed(m); const r = m.summary({ w: 1920, h: 1080, ms: 20000, src: 'gyro', path: 'rvfc' }), b = r.bins;
  check('Meter: 4 خانات مترتبة (ثابت > 3..15 > 15..45 > >45)', b[0].v > b[1].v && b[1].v > b[2].v && b[2].v > b[3].v, b.map(x => +(x.v || 0).toPrecision(3)));
  check('Meter: نسبة الثابت = 1 والباقي أقل من 1 ومترتب', b[0].r === 1 && b[1].r < 1 && b[2].r < b[1].r && b[3].r < b[2].r, b.map(x => x.r));
  check('Meter: العدد في كل خانة (150 ثابت + 150×3)', b[0].n === 150 && b[1].n === 150 && b[2].n === 150 && b[3].n === 150, b.map(x => x.n));
  check('Meter: σ الحبيبات من الثابت ≈ 2 (1.8..2.3)', r.grain > 1.8 && r.grain < 2.3, r.grain);
  check('Meter: 30 فريم/ث وأقل نافذة 30', near(r.fps, 30, .3) && near(r.fpsMin, 30, 1), [r.fps, r.fpsMin]);
  check('Meter: كادرات 600 ونص الدقة موجود للثابت', r.frames === 600 && b[0].h > 0, [r.frames, b[0].h]);
  const line = lineOf(r); console.log('     ', line);
  check('السطر: فيه ثابت ونص دقة والخانات وσ والكاميرا والكادرات', ['الحدّة: ثابت', 'نص دقة', '3..15°/ث', '15..45', '>45', 'حبيبات σ', '1920×1080', 'فريم/ث', 'كادرات 600'].every(s => line.includes(s)), line);
  check('بالجيرو: σ رقم (مش حد أعلى)', r.grainMax === false && line.includes('حبيبات σ 2') && !line.includes('σ ≤'), r.grainMax);
  check('HOWTO: سطر التعليمات لإسلام موجود', typeof M.HOWTO === 'string' && M.HOWTO.includes('بالنسب'), M.HOWTO);
  check('السطر: سطر واحد قصير (أقل من 260 حرف)', !line.includes('\n') && line.length < 260, line.length);
  check('النتيجة أرقام ونص بس (مفيش مصفوفات بكسل)', JSON.stringify(r).length < 1500 && !Object.values(r).some(v => ArrayBuffer.isView(v)), JSON.stringify(r).length);
  m.wipe(); check('wipe: كل البافرات صفر', m._bufs().every(a => a.every(v => v === 0)));
}
{
  const m = new Meter(); feed(m, { gyro: false }); const r = m.summary({ w: 1280, h: 720, ms: 20000, src: null, path: 'raf' }), line = lineOf(r);
  check('من غير جيرو: «من غير جيرو» ورقم إجمالي', line.includes('من غير جيرو') && r.all > 0 && r.bins.every(x => !x.n), line);
  check('من غير جيرو: وقت الثبات أحد من وقت اللف', r.phase[0].v > r.phase[1].v, r.phase.map(x => +x.v.toPrecision(3)));
  check('من غير جيرو: σ حد أعلى بس «σ ≤ X (من غير جيرو)»', r.grainMax === true && line.includes('σ ≤ ') && line.includes('(من غير جيرو)'), [r.grain, r.grainMax]);
}
{
  // σ بالجيرو: كادر ثابت (خانة 0) جنب كادر مالوش سرعة (-1) مايدخلش σ؛ لازم الاتنين 0
  const m = new Meter(), A = rgba(S0, 2, 1), B = rgba(S0, 2, 2); m.frame(A, 0, 1, 1); m.frame(B, 33, null, 1); m.frame(A, 66, 1, 1);
  check('σ: كادر من غير سرعة جنب ثابت مايتحسبش (b === 0 للاتنين)', m.g === 0, m.g);
  m.frame(B, 99, 2, 1); check('σ: ثابت جنب ثابت يتحسب', m.g === 1, m.g);
}
{
  const m = new Meter(); for (let i = 0; i < 300; i++) m.frame(rgba(S0, 2, i), 1000 + i * (i >= 120 && i < 140 ? 100 : 33.3), 1, 1);   // ثانيتين فيهم 10 فريم بس
  const r = m.summary({ w: 640, h: 480, ms: 12000 }); check('أقل نافذة ثانية بتمسك الوقعة (≤ 12)', r.fpsMin <= 12 && r.fps > 15, [r.fps, r.fpsMin]);
}

// ---------- التخصيص ----------
{
  const me = fileURLToPath(import.meta.url), run = (k, R) => { const p = spawnSync(process.execPath, ['--expose-gc', '--min-semi-space-size=64', '--max-semi-space-size=64', me, '--alloc', k, R], { encoding: 'utf8' }); try { return JSON.parse(p.stdout.trim().split('\n').pop()); } catch { return { d: NaN, err: p.stderr.slice(0, 300) }; } };
  const a = run('ok', 500), b = run('ok', 2000), no = run('bad', 2000), per = (b.d - a.d) / 1500;
  check('صفر تخصيص: 500 و2000 كادر نفس الـheap (أقل من 1 بايت/كادر، والثابت < 8 كيلو)', per < 1 && b.d < 8192, { d500: a.d, d2000: b.d, perFrame: +per.toFixed(2) });
  check('والقياس بيمسك التخصيص لو موجود (حالة غلط عمدًا: Float32Array(8) لكل كادر > 100 كيلو)', no.d > 100000, { d: no.d });
}

// ---------- التشغيل ----------
function env({ rvfc = true, w = 1920, h = 1080, gyro = true, ori = false, silent = false } = {}) {
  const E = { t: 0, rafs: new Map(), id: 0, cbs: new Map(), L: {}, adds: 0, rems: 0, drawn: [], cleared: 0, canceled: 0, frame: rgba(S0, 2, 1), timers: new Map(), els: [] };
  const on = tgt => ({ addEventListener(n, f) { E.adds++; (E.L[tgt + n] ||= new Set()).add(f); }, removeEventListener(n, f) { if (E.L[tgt + n]?.delete(f)) E.rems++; } });
  const fire = (tgt, n, e) => [...(E.L[tgt + n] || [])].forEach(f => f(e));
  const node = tag => { const x = { tag, style: {}, children: [], textContent: '', dataset: {}, parent: null, ...on('el' + E.els.length), append(...c) { for (const k of c) { k.parent = x; x.children.push(k); } }, remove() { if (x.parent) x.parent.children = x.parent.children.filter(k => k !== x); x.parent = null; }, setAttribute() { } }; E.els.push(x); return x; };
  const body = node('body'); body.isBody = true;
  E.doc = { visibilityState: 'visible', body, createElement: node, ...on('doc') };
  E.win = on('win');
  E.video = { videoWidth: w, videoHeight: h, readyState: 4, srcObject: { id: 's1' } };
  if (rvfc) { E.video.requestVideoFrameCallback = f => { const i = ++E.id; E.cbs.set(i, f); return i; }; E.video.cancelVideoFrameCallback = i => { if (E.cbs.delete(i)) E.canceled++; }; }
  const c2d = { drawImage(v, sx, sy, sw, sh, dx, dy, dw, dh) { E.drawn.push([sx, sy, sw, sh, dw, dh]); }, getImageData() { return { data: new Uint8ClampedArray(E.frame) }; }, clearRect() { E.cleared++; } };
  E.canvas = { width: N, height: N, getContext: (k, o) => { E.ctxOpts = o; return c2d; } };
  E.mo = ori ? { on: true, log: [] } : null;
  E.opt = { now: () => E.t, raf: f => { const i = ++E.id; E.rafs.set(i, f); return i; }, caf: i => E.rafs.delete(i), setTimeout: (f, ms) => { const i = ++E.id; E.timers.set(i, [E.t + ms, f]); return i; }, clearTimeout: i => E.timers.delete(i), win: E.win, doc: E.doc, canvas: () => E.canvas };
  E.ctx = { cam: { v: E.video }, mo: E.mo };
  // ثانية بخطوات 1000/60: rAF كل خطوة، وكادر كاميرا كل خطوتين (30 فريم/ث)، والجيرو بسرعة ثابتة على حسب المرحلة
  E.step = (ms, { speed = 1, frames = true } = {}) => {
    const end = E.t + ms;
    while (E.t < end - 1e-6) {
      E.t += 1000 / 60; E.tick = (E.tick || 0) + 1;
      if (gyro) fire('win', 'devicemotion', { rotationRate: { alpha: speed, beta: 0, gamma: 0 } });
      if (E.mo) { const a = (E.oa || 0) + speed * Math.PI / 180 / 60; E.oa = a; E.mo.log.push({ t: E.t, q: { x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) } }); if (E.mo.log.length > 120) E.mo.log.shift(); }
      if (frames && E.tick % 2 === 0) { E.frame = rgba(S0, 2, E.tick); if (silent) E.cbs.clear(); const cb = [...E.cbs]; E.cbs.clear(); for (const [, f] of cb) f(E.t, { captureTime: E.t - 20, mediaTime: E.t / 1000 }); }
      const rf = [...E.rafs]; E.rafs.clear(); for (const [, f] of rf) f(E.t);
      for (const [i, [at, f]] of [...E.timers]) if (at <= E.t) { E.timers.delete(i); f(); }
    }
  };
  E.listeners = () => Object.values(E.L).reduce((s, x) => s + x.size, 0);
  return E;
}
// الخصوصية: أي console أو localStorage أو fetch وقت التشغيل = فشل
const spy = { n: 0 }, saved = {};
function guard(on) {
  for (const k of ['log', 'info', 'warn', 'error', 'debug', 'table']) { if (on) { saved[k] = console[k]; console[k] = () => { spy.n++; }; } else console[k] = saved[k]; }
  if (on) { saved.fetch = globalThis.fetch; globalThis.fetch = () => { spy.n++; throw new Error('net'); }; Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { spy.n++; return { getItem() { }, setItem() { } }; } }); }
  else { globalThis.fetch = saved.fetch; delete globalThis.localStorage; }
}
async function full(E, opts) {
  guard(true); let r;
  try {
    const p = runSharpTest(E.ctx, { ...E.opt, ...opts }), shown = E.doc.body.children.length;
    E.step(5000, { speed: 1 }); E.step(5000, { speed: 10 }); E.step(5000, { speed: 30 }); E.step(5200, { speed: 80 }); r = await p; r._shown = shown;
  } finally { guard(false); }
  return r;
}
{
  const E = env(), r = await full(E);
  check('run: خلص لوحده بعد 20 ث (rVFC)', r.ms >= 19900 && r.ms <= 20300 && !r.cut && r.path === 'rvfc', [r.ms, r.cut, r.path]);
  check('run: ~600 كادر و30 فريم/ث', near(r.frames, 600, 6) && near(r.fps, 30, 1), [r.frames, r.fps]);
  check('run: الجيرو اتقرا والخانات اتملت', r.src === 'gyro' && r.bins.every(b => b.n > 50), r.bins.map(b => b.n));
  check('run: القصّة 128×128 من نص الفيديو بالدقة الأصلية', E.drawn.every(d => d[0] === 896 && d[1] === 476 && d[2] === 128 && d[3] === 128 && d[4] === 128), E.drawn[0]);
  check('run: willReadFrequently', E.ctxOpts?.willReadFrequently === true);
  check('run: التعليمة ظهرت واتشالت، وكل listener اتشال، ومفيش rVFC ولا rAF ولا timer فاضل', r._shown === 1 && E.doc.body.children.length === 0 && E.listeners() === 0 && E.adds === E.rems && E.cbs.size === 0 && E.rafs.size === 0 && E.timers.size === 0, { shown: r._shown, left: E.doc.body.children.length, L: E.listeners(), cbs: E.cbs.size, rafs: E.rafs.size, timers: E.timers.size });
  check('run: الكانفاس اتمسح بعد كل كادر وفي الآخر، وتصغّر لـ1×1', E.cleared >= r.frames + 1 && E.canvas.width === 1, [E.cleared, E.canvas.width]);
  check('run: صفر console/localStorage/fetch', spy.n === 0, spy.n);
  check('run: السطر', typeof r.line === 'string' && r.line.startsWith('الحدّة:'), r.line);
  check('run: مصدر الوقت cap (captureTime) والمكرر في السطر', r.time === 'cap' && r.line.includes('/cap') && r.line.includes('مكرر 0'), r.line);
}
{
  const E = env(); guard(true); let r;
  try { const p = runSharpTest(E.ctx, E.opt); E.step(3000); E.doc.visibilityState = 'hidden'; [...(E.L.docvisibilitychange || [])].forEach(f => f()); E.step(100); r = await p; } finally { guard(false); }
  check('run: الصفحة استخبت ← وقف (cut=hidden) والنضافة كاملة', r.cut === 'hidden' && r.ms < 3500 && E.listeners() === 0 && E.cbs.size === 0 && E.rafs.size === 0 && E.timers.size === 0 && E.doc.body.children.length === 0, [r.cut, r.ms, E.listeners()]);
  check('run: النتيجة المقطوعة بتقول كده', r.line.includes('اتقطع'), r.line);
}
{
  const E = env(); const p = runSharpTest(E.ctx, E.opt), p2 = runSharpTest(E.ctx, E.opt);
  check('run: النداء مرتين = نفس الـpromise، وتعليمة واحدة بس', p === p2 && E.doc.body.children.length === 1, E.doc.body.children.length);
  E.step(2000); p.stop(); const r = await p; const p3 = runSharpTest(E.ctx, E.opt);
  check('run: بعد ما يخلص، النداء الجديد = تشغيلة جديدة', p3 !== p, null); p3.stop(); await p3;
  check('run: stop() ← وقف (cut=stop) ونضيف', r.cut === 'stop' && E.listeners() === 0 && E.cbs.size === 0 && E.rafs.size === 0, [r.cut, E.listeners()]);
}
{
  const E = env({ rvfc: false, gyro: false, ori: true }); const r = await full(E);
  check('run rAF: الكادر المكرر مابيتعدّش (60 rAF، 30 كادر جديد)', r.path === 'raf' && near(r.fps, 30, 1.5) && near(r.frames, 600, 20), [r.path, r.fps, r.frames]);
  check('run rAF: مصدر الوقت lag70 والمكرر مطبوع', r.time === 'lag70' && r.line.includes('/lag70') && r.dups > 500 && r.line.includes('مكرر ' + r.dups), [r.time, r.dups, r.line]);
  check('run rAF: من غير devicemotion بياخد السرعة من لفّة Motion', r.src === 'ori' && r.bins[0].n > 50 && r.bins[1].n > 50 && r.bins[3].n > 50, [r.src, r.bins.map(b => b.n)]);
}
{
  const E = env({ silent: true }); const r = await full(E);
  check('run: rVFC موجود بس ساكت ← بيقلب على rAF بعد 1.5 ث (rvfc0/raf)', r.path === 'rvfc0/raf' && r.frames > 500 && E.cbs.size === 0, [r.path, r.frames]);
}
{
  const E = env(); E.canvas.getContext = () => ({ drawImage() { }, getImageData() { throw new Error('SecurityError'); }, clearRect() { } }); const p = runSharpTest(E.ctx, E.opt); E.step(500); const r = await p;
  check('run: المتصفح منع القراية ← وقف (cut=read) ونضيف', r.cut === 'read' && E.listeners() === 0 && E.doc.body.children.length === 0 && r.line.includes('منع'), r.line);
}
{
  const E = env({ gyro: false }); const r = await full(E);
  check('run: من غير جيرو ولا Motion ← «من غير جيرو»', r.src === null && r.line.includes('من غير جيرو'), r.line);
}
{
  const E = env({ w: 0, h: 0 }); const r = await runSharpTest(E.ctx, E.opt);
  check('run: الكاميرا مش شغّالة ← نتيجة فورية من غير listeners', r.err === 'no-camera' && E.listeners() === 0 && E.doc.body.children.length === 0, r.line);
}
{
  const E = env(); const p = runSharpTest(E.ctx, E.opt); E.step(1000); E.video.srcObject = { id: 's2' }; E.step(100); const r = await p;
  check('run: الكاميرا اتفتحت من جديد ← وقف (cut=cam)', r.cut === 'cam', r.cut);
}
{
  // الـexecutor رمى (append): الـpromise بيخلص بنتيجة فشل (مش رفض معلّق)، والحارس بيتصفّر، والنداء الجاي تشغيلة جديدة
  const E = env(), ap = E.doc.body.append; E.doc.body.append = () => { throw new Error('boom'); };
  let r1 = null, rej = false; const p1 = runSharpTest(E.ctx, E.opt); try { r1 = await p1; } catch { rej = true; } await null;
  E.doc.body.append = ap; const p2 = runSharpTest(E.ctx, E.opt);
  check('الـexecutor رمى ← نتيجة فشل والنداء التاني تشغيلة جديدة، ومفيش listener ولا timer فاضل', !rej && r1?.err === 'error' && p2 !== p1 && E.doc.body.children.length === 1, { rej, err: r1?.err, same: p2 === p1 });
  p2.stop(); await p2;
  check('… وبعدها النضافة كاملة', E.listeners() === 0 && E.timers.size === 0 && E.rafs.size === 0 && E.cbs.size === 0, E.listeners());
}
{
  // summary رمى جوه end(): الـpromise بيخلص برضه (نتيجة فشل) والحارس بيتصفّر
  const E = env(), sm = Meter.prototype.summary; Meter.prototype.summary = () => { throw new Error('boom'); };
  let r; try { const p = runSharpTest(E.ctx, E.opt); E.step(1000); p.stop(); r = await Promise.race([p, new Promise(res => setTimeout(() => res('hang'), 200))]); } finally { Meter.prototype.summary = sm; }
  await null; const p2 = runSharpTest(E.ctx, E.opt), fresh = E.doc.body.children.length === 1; p2.stop(); await p2;
  check('summary رمى ← الـpromise خلص بنتيجة فشل، والنداء الجاي تشغيلة جديدة', r !== 'hang' && r?.err === 'error' && typeof r.line === 'string' && fresh, { r: r === 'hang' ? r : r?.err });
}
{
  const E = env({ w: 100, h: 90 }); const p = runSharpTest(E.ctx, E.opt); E.step(1000); p.stop(); await p;
  check('run: فيديو أصغر من 128 ← القصّة بتتقصّ لحدود الفيديو', E.drawn.every(d => d[0] === 0 && d[1] === 0 && d[2] === 100 && d[3] === 90), E.drawn[0]);
}

console.log(bad ? `\n${bad} FAIL` : '\nكله OK'); process.exit(bad ? 1 : 0);
