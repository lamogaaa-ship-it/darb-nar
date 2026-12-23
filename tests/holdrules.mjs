// المسار (هـ) EYE2.hold بالتشغيل (Detector وSharp الحقيقيين بـworker مزيّف زي tests/eyefix.mjs): الوعد، والماسك النضيف، والفريم الأنضف بعد الضغطة، وانتهاء الوعد، ونافذة الوعد.
// كل حالة مقفول ومفتوح: المقفول = 0.8 زي النهارده (المقفول بالحرف كله في tests/eyefix.mjs). node tests/holdrules.mjs
import { readFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const root = new URL('..', import.meta.url).pathname;
let T = 1e5, seed = 1; Object.defineProperty(globalThis, 'performance', { value: { now: () => T }, configurable: true });
const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; Math.random = rnd;
globalThis.createImageBitmap = async () => ({ closed: false, close() { this.closed = true; } }); globalThis.fetch = async () => { throw new Error('net'); }; console.warn = () => { };
const flush = async (n = 60) => { for (let i = 0; i < n; i++) await null; };
const dir = root;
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

const r3 = v => typeof v === 'number' ? Math.round(v * 100) / 100 : v, clean = h => h && Object.fromEntries(Object.entries(h).map(([k, v]) => [k, k === 'who' ? v?.id ?? null : k === 'at' ? v && { x: r3(v.x), y: r3(v.y) } : r3(v)]).filter(([, v]) => typeof v !== 'object' || v === null || !Array.isArray(v) || v.length < 20));;
const { HOLD } = await im('js/eye/hold.js'), { SHARP } = await im('js/eye/sharp.js');
let bad = 0; const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
// الموبايل بيلف بسرعة K (بكسل كادر في المللي) من وقت from: المسحة في 33 مللي = 33K بكسل، والإزاحة بتتراكم من from بس
let from = Infinity, K = 20 / 33; const spin = (a, b = T) => ({ x: from === Infinity ? 0 : K * (Math.max(b, from) - Math.max(a, from)) / F, y: 0, z: -1 }), shake = (ms = 40) => { from = T - ms; }, calm = () => { from = Infinity; };
{ const { EYE_PRIVATE } = await im('js/eye/flags.js'); EYE_PRIVATE.length = 0; EYE2.fast = false; }   // EYE_PRIVATE = ['fast'] كانت هتفتح fast تاني مع كل ضغطة (eyeRoom في sharp/detect): الاختبار ده مقيس على القايمة الفاضية وبيفتح fast بنفسه وين محتاجها
EYE2.part = true;   // الكاشف بيتسأل لما مفيش صندوق قبلها (زي /next/)، وإلا كل طلقة هنا بترجع 0.8 «مفيش صندوق»
const none = r => !r.res[0]?.who;   // ماتحسبتش على حد: رد null، أو ساتر، أو fire رجّعت false ومفيش رد (main بيحكم بالكشف العادي، والعالم هنا مافيهوش هيكل)
const sharps = d => d.log.filter(m => m.t === 'sharp').length;
// عالم: صندوق وماسك على الشخص، ومفيش هيكل في الكشف العادي (0.8 مابتلاقيش حد: الفرق كله من الحكم بالبكسل)
const world = () => ({ ...WORLDS.nopose(), feed: () => [] });
// العالم بيتغيّر بعد الوعد: الماسكين مابقوش شايفين حد (الشخص اتحرك، أو الحكم التاني اختلف). من غير العقد الضغطة بتاخد حكم جديد = لأ
let W = world(); const setup = async (wf = WORLDS.stood) => { W = wf(); const d = rig({ get boxes() { return W.boxes; }, get sel() { return W.sel; }, get mul() { return W.mul; }, get pose() { return W.pose; }, feed: () => [] }, { roster: [P('foe', RED)], me: { sig: BLUE }, place: 'private' }); d.check = () => { }; d.drift = spin; calm(); for (let i = 0; i < 3; i++) { T += 60; d.take(W.feed(), BIG, T, 50); } await flush(); return cur = d; };
let cur = null; const gone = () => { W = { ...WORLDS.nomask(), boxes: [body], sel: () => 0, mul: () => 0 }; if (cur) cur.cue.lastBig = null; };   // والماسك الكبير المتورّث من الحكم اللي قبله (back) كمان
const shot = async (d, wait = 0) => { const res = [], n0 = sharps(d); const ok = d.cue.fire(gun, 0, h => res.push(clean(h))); let tick = null; if (wait) { tick = setInterval(() => { T += 8; }, 1); const t0 = Date.now(); await new Promise(r => setTimeout(r, wait)); while (ok && !res.length && Date.now() - t0 < 3000) await new Promise(r => setTimeout(r, 10)); } await flush(); clearInterval(tick); await flush(); return { ok, res, asks: sharps(d) - n0 }; };
const prime = async (d, w) => { const r = await shot(d, w); d.cue.shotAt = d.cue.prevShot = -1e9; if (d.cue.lit) d.cue.lit.up = -1e9; return r; };   /* أول طلقة بتجيب ماسك، ومش جزء من الحالة (rearm من بعدها مش موضوع الاختبار) */
const px = deg => Math.tan(deg * Math.PI / 180) * F;
for (const on of [false, true]) {
  EYE2.hold = on; const tag = on ? 'hold مفتوح' : 'hold مقفول';
  // 1) وعد معروض، وبعد 140 مللي (أقدم من SHARP.every، فمفيش إعادة استعمال للماسك) العالم اتغيّر والعلامة مكانها: العقد بيتصرف
  { const d = await setup(); await prime(d); const hot = d.cue.hot(); T += 140; gone(); const r = await shot(d);
    ok(`${tag}: وعد معروض + ضغطة بعد 140 مللي والحكم الجديد كان هيقول لأ`, on ? hot && r.res[0]?.who === 'foe' && r.asks === 0 && d.cue.stat.kept?.vow === 1 : hot && none(r) && r.asks === 1, { hot, r, kept: d.cue.stat.kept });
    ok(`${tag}: عدّاد العقد (stat.vow) والوعود`, on ? d.cue.stat.vow?.n === 1 && d.cue.stat.vow.hit === 1 && d.cue.stat.vows === 1 : !d.cue.stat.vow && !d.cue.stat.vows, { vow: d.cue.stat.vow, vows: d.cue.stat.vows }); }
  // 2) العلامة لفّت 0.3° (جوه 0.45) من مكان الوعد: بيتصرف. و0.7° (بداية اللازق): لأ
  for (const [deg, yes] of [[.3, true], [.7, false]]) { const d = await setup(); await prime(d); d.cue.hot(); K = px(deg) / 100; shake(0); T += 100; const r0 = { k: K }; calm(); from = T - 100; K = r0.k; T += 40; from = Infinity; const Kk = K; K = 0; gone(); K = Kk;
    // اللفّة خلصت قبل الضغطة بـ40 مللي (المسحة صفر عند الضغط): الإزاحة الكلية = deg
    d.drift = (a, b = T) => { const s0 = T - 140, s1 = T - 40, cl = v => Math.max(s0, Math.min(s1, v)); return { x: Kk * (cl(b) - cl(a)) / F, y: 0, z: -1 }; };
    const r = await shot(d); ok(`${tag}: العلامة على ${deg}° من مكان الوعد`, on && yes ? r.res[0]?.who === 'foe' && d.cue.stat.kept?.vow === 1 : none(r) && !d.cue.stat.kept?.vow, { r, kept: d.cue.stat.kept }); K = 20 / 33; }
  // 3) وعد عدّى keep: مايتصرفش
  { const d = await setup(); await prime(d); d.cue.hot(); T += HOLD.keep + 30; gone(); const r = await shot(d); ok(`${tag}: وعد عدّى ${HOLD.keep} مللي`, none(r) && !d.cue.stat.kept?.vow, { r, kept: d.cue.stat.kept }); }
  // 4) «هتتحسب» مش معروضة (الإشعال لسه متحدّد: آخر تغيير من أقل من HOLD.lit): مفيش وعد
  { const d = await setup(); await prime(d); d.cue.lit = { sure: 'seen', at: T - 10, up: T - 10 }; const hot = d.cue.hot(); T += 140; gone(); const r = await shot(d); ok(`${tag}: hot() آه بس العلامة لسه مانوّرتش = مفيش وعد`, hot && none(r) && !d.cue.stat.vows, { hot, r, vows: d.cue.stat.vows }); }
  // 4ج) الواجهة متوصّلة (det.shown): «شايف» من 400 = الطلوع مسموح = وعد، من 100 = لأ، و«هتتحسب» معروضة وhot آه = وعد
  if (on) { const d = await setup(); await prime(d); const n = () => d.cue.stat.vows || 0; d.shown = () => ({ sure: 'seen', at: T - 100 }); d.cue.hot(); const a = n(); d.shown = () => ({ sure: 'seen', at: T - 400 }); d.cue.hot(); const b = n(); d.shown = () => ({ sure: 'count', at: T - 10 }); d.cue.hot(); const c = n(); d.shown = undefined;
    ok(`${tag}: det.shown: الطلوع من آخر طلوع`, a === 0 && b === 1 && c === 2, { a, b, c }); }
  // 4د) حليف تحت العلامة: مفيش ضرر = مفيش وعد
  { const d = await setup(); await prime(d); d.aim = { status: 'ally', ally: { id: 'x' } }; const h = d.cue.hot0(); d.aim = null; ok(`${tag}: حليف تحت العلامة`, on ? !h : h, { h }); }
  // 4ب) قاعدة الواجهة (e/reticle): «شايف» منوّرة من 200 مللي = «هتتحسب» لسه ماطلعتش (مفيش وعد)، ومن 400 = طلعت (وعد)
  if (on) { const d = await setup(); await prime(d); d.cue.lit = { sure: 'seen', at: T - 200, up: T - 200 }; d.cue.hot(); const v1 = d.cue.stat.vows || 0; d.cue.lit = { sure: 'seen', at: T - 400, up: T - 400 }; d.cue.hot(); const v2 = d.cue.stat.vows || 0;
    ok(`${tag}: الطلوع شايف←هتتحسب بعد 340 من آخر طلوع`, v1 === 0 && v2 === 1, { v1, v2 }); }
  // 5) بند 6 (أ): الهزّة من غير وعد، وفيه ماسك نضيف عمره 150: مفتوح = بيتحكم عليه. مقفول = 0.8
  { const d = await setup(world); await prime(d); T += 150; shake(); const r = await shot(d, 60); calm(); ok(`${tag}: هزّة + ماسك نضيف عمره 150`, on ? r.res[0]?.who === 'foe' && r.asks === 0 && d.cue.stat.kept?.clean === 1 : none(r) && r.asks === 0, { r, kept: d.cue.stat.kept }); }
  // 5أ) نفس الماسك النضيف بس اللفّة من ساعته أكبر من HOLD.cap (2°): التعويض مش مضمون = مايتحكمش عليه
  { const d = await setup(world); await prime(d); T += 150; shake(100); const r = await shot(d, 60); calm(); ok(`${tag}: ماسك نضيف والإزاحة أكبر من ${HOLD.cap}°`, none(r) && !d.cue.stat.kept?.clean, { r, kept: d.cue.stat.kept }); }
  // 5ب) بند 7: الهزّة ومفيش ماسك نضيف ولا شخص معروف من قبل (مفيش صندوق ولا تتبّع اتشاف مرتين): مفتوح = «مفيش حكم». مقفول = 0.8 زي ما هو (أيًّا كان)
  { const d = await setup(WORLDS.stood); await prime(d); T += 20; shake(); d.cue.plate = null; d.tracks = []; d.boxes = []; const r0 = d.cue.gate; d.cue.gate = () => null; const r = await shot(d); d.cue.gate = r0; calm(); ok(`${tag}: هزّة من غير دليل قديم`, on ? none(r) && d.cue.stat.kept?.none === 1 : r.res[0]?.who === 'foe' && !d.cue.stat.kept?.none, { r, kept: d.cue.stat.kept, fall: d.cue.fallen }); }
  // 7) غرفة 3+ (خصمين): «هتتحسب» بس لما الهوية محسومة. مقفول = زي ما هو
  { const d = await setup(); await prime(d); d.roster.push(P('foe2', RED)); d.aim = null; const h0 = d.cue.hot0(); d.aim = { who: 'foe', status: 'enemy' }; const h1 = d.cue.hot0(); d.roster.pop();
    ok(`${tag}: غرفة 3+ من غير هوية محسومة`, on ? !h0 && h1 : h0 && h1, { h0, h1 }); }
  // 8) وقت اللمسة (det.pressAt): الوعد من 140 مللي ساعة اللمسة، والـhandler اتأخّر 50. مفتوح: بيتصرف. مقفول: الوقت = دلوقتي (190) فمايتصرفش
  { const d = await setup(); await prime(d); d.cue.hot(); T += 190; gone(); d.pressAt = T - 50; const r = await shot(d); ok(`${tag}: وقت اللمسة مش وقت الـhandler`, on ? r.res[0]?.who === 'foe' && d.cue.stat.kept?.vow === 1 && d.pressAt === null : none(r), { r, kept: d.cue.stat.kept }); }
  // 9) بند 5: الموبايل بيلف ورا خصم ماشي بنفس السرعة (التتبّع شايفه ماشي +K والجيرو بيقول اللفّة −K في الصورة): الهدف حاد. مفتوح: المسحة على الهدف ≈ 0 والطلقة مابترجعش. مقفول: مسحة الجيرو = 0.8
  { const d = await setup(world); await prime(d); K = 20 / 33; shake(200); const sx = d.pan(T - 33, T).x, M = { sx: 0, sy: 0, k: 1 }; d.tracks = [{ o: { box: [body.x0, body.y0, body.x1, body.y1], m: M, torso: 100 }, x: 640, y: 360, size: 200, vx: -sx / 33, vy: 0 }]; d.at = T; const e = d.cue.env(T, {}), r = await shot(d); calm();
    ok(`${tag}: متابعة خصم ماشي (الخلفية ممسوحة والهدف لأ)`, on ? e.sm < 1 && r.res[0]?.who === 'foe' : e.sm > 15 && none(r), { sm: +e.sm.toFixed(1), tracks: d.tracks.length, r, fall: d.cue.fallen }); }
  // 5ج) بند 7: نفس الهزّة بس التتبّع شايف الشخص من قبل (اتشاف مرتين) والهيكل تحت العلامة من غير سماح: 0.8 بيتحسب في الحالتين
  { const d = await setup(WORLDS.stood); await prime(d); T += 20; shake(); d.cue.plate = null; d.boxes = []; const r0 = d.cue.gate; d.cue.gate = () => null; const tw = d.tracks.map(q => q.w); const r = await shot(d); d.cue.gate = r0; calm(); ok(`${tag}: هزّة وشخص متتبّع من قبل = 0.8`, r.res[0]?.who === 'foe' && !d.cue.stat.kept?.none, { r, tw, kept: d.cue.stat.kept }); }
  // 10) وعد واحد = طلقة واحدة (q.used): آلي، طلقتين ورا بعض على نفس الوعد
  { const d = await setup(); await prime(d); d.cue.hot(); T += 130; gone(); const r1 = await shot(d); T += 15; const r2 = await shot(d);
    ok(`${tag}: وعد واحد لطلقتين`, on ? r1.res[0]?.who === 'foe' && none(r2) && d.cue.stat.kept?.vow === 1 && d.cue.stat.kept?.used === 1 : none(r1) && none(r2), { r1, r2, kept: d.cue.stat.kept }); }
  // 11) الشخص اتبدّل (شكوى إسلام 3): تتبّع جديد (tid تاني) في نفس المكان بعد الوعد = الحكم العادي، مش ببكسلات الأولاني
  { const d = await setup(); await prime(d); d.cue.hot(); T += 140; gone(); for (const q of d.tracks) q.tid = 9999; const r = await shot(d);
    ok(`${tag}: شخص تاني مكان اللي اتوعد عليه`, none(r) && !d.cue.stat.kept?.vow, { r, kept: d.cue.stat.kept }); }
  // 12) الهوية وقت الضغط: اللي اتوعد عليه بقى حليف (أو مات/درع: main بيقرا who) = النتيجة بالحالة الجديدة، مش ضرر على خصم
  { const d = await setup(); await prime(d); d.cue.hot(); T += 140; gone(); d.roster[0].ally = true; const r = await shot(d); d.roster[0].ally = undefined;
    ok(`${tag}: اتوعد على خصم وبقى حليف وقت الضغط`, on ? r.res[0]?.status === 'ally' && r.res[0]?.ally?.id === 'foe' && d.cue.stat.kept?.vow === 1 && d.cue.stat.vow?.hit === 0 /* حليف = مفيش ضرر = كسر متعدّ */ : !r.res[0] || r.res[0].status !== 'enemy', { r, kept: d.cue.stat.kept }); }
  // 13) غرفة 3+ على مسار fire (honor بيعيد الفحص): الوعد اتعمل والهوية محسومة، وقت الضغط بقت مش محسومة (look مش لاقي) = مايتصرفش
  { const d = await setup(); await prime(d); d.roster.push(P('foe2', BLUE)); d.aim = { who: { id: 'foe' }, status: 'enemy' }; const h = d.cue.hot(); T += 140; gone(); const L0 = d.look; d.look = () => null; const r = await shot(d); d.look = L0; d.roster.pop();
    ok(`${tag}: غرفة 3 والهوية اتفكّت قبل الضغطة`, none(r) && !d.cue.stat.kept?.vow, { h, r, kept: d.cue.stat.kept }); }
  // 14) الضربة المعلّقة (هـ2): v.pend ← settle ← drain، مع hold مقفول ومفتوح (كان فيه تصادم اسم held)
  { const d = await setup(); await prime(d); T += 400; const w0 = d.cue.whose; d.cue.whose = () => ({ pend: { until: T + 30, place: 'private', R: {}, L: [] } }); let err = null; const res = []; try { d.cue.fire(gun, 0, h => res.push(clean(h))); await flush(); T += 60; await new Promise(r => setTimeout(r, 60)); await flush(); } catch (e) { err = String(e); } d.cue.whose = w0;
    ok(`${tag}: ضربة معلّقة بتتصرف (drain)`, !err && res.length === 1 && Array.isArray(d.cue.held) && !d.cue.held.length, { err, res, held: typeof d.cue.held }); }
  // 15ب) «مش متأكد مين» أو «غريب» تحت العلامة: مفيش ضرر، فالعلامة ماتوعدش (مفتوح)
  { const d = await setup(); await prime(d); d.aim = { status: 'unsure' }; const h = d.cue.hot0(); d.aim = { status: 'stranger' }; const g = d.cue.hot0(); d.aim = null; ok(`${tag}: unsure/stranger تحت العلامة`, on ? !h && !g : h && g, { h, g }); }
  // 15) odd (رجلي أنا أو مقاس مش معقول): العلامة ماتقولش «هتتحسب» في الحالتين
  { const d = await setup(); await prime(d); const o0 = d.odd; d.odd = () => true; const h = d.cue.hot0(); d.odd = o0; ok(`${tag}: odd = العلامة لأ`, h === false, { h, no: d.cue.no }); }
  // 16) العقد بيتكسر ويتعدّ (مراجعة بند 4، لو الكسر المقاس فوق 2% دوّر هنا): (أ) whose رجّعت «مش متأكد مين» لشخص اتوعد عليه، (ب) d.odd على الجسم في settle مش على stood اللي hot0 فحصه
  if (on) { { const d = await setup(); await prime(d); d.cue.hot(); T += 20; const w0 = d.cue.whose; d.cue.whose = () => ({ status: 'unsure' }); const r = await shot(d); d.cue.whose = w0; ok(`${tag}: وعد وwhose = unsure: الكسر بيتعدّ`, r.res[0]?.status === 'unsure' && d.cue.stat.vow?.n === 1 && d.cue.stat.vow.hit === 0, { r, vow: d.cue.stat.vow }); }
    { const d = await setup(); await prime(d); d.cue.hot(); T += 20; const o0 = d.odd, st = d.cue.plate.stood; d.odd = o => !!o && o !== st && !o.x0; const r = await shot(d); d.odd = o0; ok(`${tag}: وعد وodd على جسم settle: الكسر بيتعدّ`, d.cue.stat.vow?.n === 1 && (d.cue.stat.vow.hit === 0) === !r.res[0]?.who, { r, vow: d.cue.stat.vow }); } }
  // 17) التشتيت (قرار المدير، HOLD.spread): honor = الوعد المصروف بيتحكم بنقطة العلامة حتى لو الرشّ طلع برّه، cone = العلامة ماتوعدش لو المخروط مش كله على الجسم
  if (on) { { const d = await setup(); await prime(d); d.cue.spr = .8; const h = d.cue.hot(); T += 60; gone(); const res = []; d.cue.fire(gun, .8, x => res.push(clean(x))); await flush();
      ok(`${tag}: spread honor: تشتيت 0.8 (برّه الجسم) والوعد اتصرف بنقطة العلامة (kept.spr)`, h && res[0]?.who === 'foe' && d.cue.stat.kept?.vow === 1 && d.cue.stat.kept?.spr === 1, { h, res, kept: d.cue.stat.kept }); }
    { HOLD.spread = 'cone'; const d = await setup(); await prime(d); d.cue.spr = .2; const h = d.cue.hot0(), why = d.cue.no; d.cue.spr = 0; const h2 = d.cue.hot0(); HOLD.spread = 'honor';
      ok(`${tag}: spread cone: مخروط 0.2 = لأ، من غير تشتيت = آه`, !h && why === 'cone' && h2, { h, why, h2 }); } }
  // 18) قرار المدير: الوعد = أول طلقة بس. رشّة 10 طلقات بفاصل 100 على هدف واقف = وعد واحد مصروف (الأولى) والباقي بالحكم العادي، وطلقات مفردة بفاصل 500 = كل واحدة وعدها، والكسر على المعروض صفر في الاتنين
  if (on) { { const d = await setup(); await prime(d); const t0 = T, a = []; for (let i = 0; i < 10; i++) { T = Math.max(T, t0 + 100 * i); a.push(d.cue.hot()); await shot(d); }
      const k = d.cue.stat.kept, v = d.cue.stat.vow; ok(`${tag}: رشّة 10×100 = وعد واحد (الأولى) والباقي من غير وعد`, a[0] && !a.slice(1).some(Boolean) && k.vow === 1 && d.cue.stat.vows === 1 && v?.n === 1 && v.hit === 1 && d.cue.no === 'rearm', { a, k, v, no: d.cue.no }); }
    { const d = await setup(); const a = []; for (let i = 0; i < 5; i++) { if (i) T += 500; await prime(d); d.at = T; for (const q of d.tracks) q.at = T; /* الكاشف شغّال */ a.push(d.cue.hot()); T += 60; gone(); const r = await shot(d); a.push(!none(r)); W = WORLDS.stood(); }
      const k = d.cue.stat.kept, v = d.cue.stat.vow; ok(`${tag}: 5 طلقات مفردة بفاصل 500 = كل واحدة وعدها`, a.every(Boolean) && k.vow === 5 && v?.n === 5 && v.hit === 5, { a, k, v }); }
    // المعروض بينزل كل فريم (dim): وعد أقدم من keep، وبعد أي طلقة
    { const d = await setup(); await prime(d); d.cue.hot(); d.aim = { sure: 'count' }; d.cue.lower(T); const s1 = d.aim.sure; T += 200; d.cue.lower(T); const s2 = d.aim.sure;
      ok(`${tag}: dim: الوعد صادق = count، وأقدم من keep = seen`, s1 === 'count' && s2 === 'seen', { s1, s2 }); }
    { const d = await setup(); await prime(d); d.cue.hot(); d.aim = { sure: 'count' }; T += 60; gone(); await shot(d); const s1 = d.aim.sure; W = WORLDS.stood(); await prime(d); d.cue.shotAt = T - 100; const h = d.cue.hot();
      ok(`${tag}: بعد الطلقة العلامة seen فورًا، ومفيش «هتتحسب» قبل rearm`, s1 === 'seen' && !h && d.cue.no === 'rearm', { s1, h, no: d.cue.no }); }
    // cone بتشتيت السلاح الحالي (d.spread) مش آخر طلقة: أول فحص بعد تبديل من ضيق لواسع
    { HOLD.spread = 'cone'; const d = await setup(); await prime(d); d.spread = () => .002; const h1 = d.cue.hot0(); d.spread = () => .8; const h2 = d.cue.hot0(), why = d.cue.no; HOLD.spread = 'honor';
      ok(`${tag}: cone: تبديل من ضيق لواسع قبل أي طلقة بالسلاح الجديد`, h1 && !h2 && why === 'cone', { h1, h2, why }); } }
  // 26) dim القديمة (987e73a، EYE2.fast: وقفة العين السريعة SHARP.dim بعد رجوع للهيكل) لازم تفضل زي ما هي مقفول ومفتوح: detect.fastOn بيقراها. نزول العلامة اسمه lower
  { const d = await setup(); await prime(d); d.cue.dimAt = T - 10; const p = d.cue.dim(T); d.cue.dimAt = T - SHARP.dim - 10; const q = d.cue.dim(T); d.aim = { sure: 'count' }; d.cue.dimAt = T - 10; const r = d.cue.dim(T); const s = d.aim.sure;
    ok(`${tag}: dim = وقفة العين السريعة بعد الرجوع (زي الشحن)، ومابتلمسش العلامة`, p === true && q === false && r === true && s === 'count', { p, q, r, s }); }
  // 27) lower بتقرا المعروض فعلًا (det.shown): «هتتحسب» قديمة على الشاشة وdet.aim اتغيّر من غير ما الشاشة تترسم = تنزل (كسر (ii) على 238a76a: معروضة count ومفيش وعد)
  if (on) { const d = await setup(); await prime(d); d.cue.hot(); d.shown = () => ({ sure: 'count', at: 0, up: -1e9 }); d.aim = { sure: 'seen' }; T += 200; const c = d.cue.lower?.(T); d.shown = undefined;
    ok(`${tag}: lower: الشاشة count وdet.aim seen والوعد قِدِم = true (main يرسم تاني)`, c === true, { c }); }
  // 19) مراجعة 0f7f8dc: dim بترجّع true لما تغيّر بس (main بيرسم تاني)، وtally بيعدّ على المعروض فعلًا (det.shown) حتى من غير وعد، والوعد بيعيش 1.5 فترة كشف على الكاشف البطيء
  if (on) { { const d = await setup(); await prime(d); d.cue.hot(); d.aim = { sure: 'count' }; T += 200; const c1 = d.cue.lower(T), c2 = d.cue.lower(T + 16);
      ok(`${tag}: dim: true مرة لما تنزّل، وبعدها false`, c1 === true && c2 === false && d.aim.sure === 'seen', { c1, c2 }); }
    { const d = await setup(); await prime(d); d.shown = () => ({ sure: 'count', at: T - 50, up: T - 400 }); T += 60; gone(); const r = await shot(d); const v = d.cue.stat.vow; d.shown = undefined;
      ok(`${tag}: العلامة معروضة «هتتحسب» من غير وعد = الضغطة بتتعدّ في العقد (والكسر لو ماتحسبتش)`, v?.n === 1 && v.hit === (none(r) ? 0 : 1) && !d.cue.stat.kept?.vow, { v, r }); }
    { const d = await setup(); await prime(d); d.ms = 200; for (const q of d.tracks) { q.vx = q.vy = 0; } const h = d.cue.hot(); T += 330; d.at = T - 100; for (const q of d.tracks) q.at = T - 100; const k = d.cue.keepNow(), q = d.cue.ring && (await im('js/eye/hold.js')).kept(d.cue, T, true);
      ok(`${tag}: كاشف بطيء (ms 200): keep = 1.5 فترة كشف والوعد عايش بعد 330`, h && k > 330 && !!q, { h, k, q: !!q }); } }
  // 20) السرعة المتينة (jitter.md): ميل الانحدار بيشيل رعشة 2% ويسيب الحركة الحقيقية، steady/calm بيقروا rv، وhonor (moved) لسه على الخام
  if (on) { const { path } = await im('js/eye/hold.js'), J = [.02, -.015, .018, -.02, .012, -.017], S = 100; let h = null; for (let i = 0; i < 6; i++) h = path(h, i * 50, 640 + J[i] * S, 360, h ? { x: (J[i] - J[i - 1]) * S, y: 0 } : null);
    const { robust, since } = await im('js/eye/hold.js'), r0 = robust(h, S), raw = Math.abs(J[5] - J[4]) * S / 50; let g = null; for (let i = 0; i < 6; i++) g = path(g, i * 50, 640 + i * 50 * .2 + J[i] * S, 360, g ? { x: 50 * .2 + (J[i] - J[i - 1]) * S, y: 0 } : null); const r1 = robust(g, S);
    ok(`${tag}: rv: رعشة 2% = سرعة صغيرة، ومشي 0.2 بكسل/مللي بيفضل`, h.length === 6 && Math.abs(r0.x) < .3 * raw && Math.abs(r0.x) * 200 < .06 * S && Math.abs(r1.x - .2) < .05, { r0: r0.x, raw, r1: r1.x, n: h.length });
    { const f0 = EYE2.fast; EYE2.fast = true; const d = await setup(); await prime(d); T += 100; d.at = T - 10; for (const q of d.tracks) { q.vx = .06 * q.size / 40; q.vy = 0; q.rv = { x: 0, y: 0 }; q.at = T - 10; } const a1 = d.cue.hot0(); for (const q of d.tracks) q.rv = null; const a2 = d.cue.hot0(), why = d.cue.no;
      EYE2.fast = f0; ok(`${tag}: steady بيقرا rv (الخام بيقول ماشي والمتين واقف = آه)، ومن غير rv = moving`, a1 && !a2 && why === 'steady:moving:k', { a1, a2, why }); }
    { const d = await setup(); await prime(d); for (const q of d.tracks) { q.vx = q.vy = 0; q.rv = { x: 0, y: 0 }; } const a = d.cue.hot(), P0 = d.cue.plate.at; T += 60; gone(); for (const q of d.tracks) { const X = q.x, Y = q.y; q.h = [[P0 - 50, X, Y], [P0, X, Y], [P0 + 30, X, Y], [T - 40, X + .05 * q.size, Y], [T - 20, X + .1 * q.size, Y], [T - 5, X + .12 * q.size, Y]]; q.at = T - 5; q.vx = 0; } d.at = T - 5; const r = await shot(d);
      ok(`${tag}: honor (moved) بالإزاحة من المسار (السرعة صفر بس الشخص اتنقل 0.09 مقاس)`, a && d.cue.stat.kept?.moved === 1 && !d.cue.stat.kept?.vow, { a, kept: d.cue.stat.kept }); }
    { const d = await setup(); await prime(d); for (const q of d.tracks) { q.vx = .0012 * q.size; q.vy = 0; q.rv = { x: 0, y: 0 }; } const a = d.cue.hot(), P0 = d.cue.plate.at; T += 60; gone(); for (const q of d.tracks) { const X = q.x, Y = q.y, J = .02 * q.size; q.h = [[P0 - 50, X + J, Y], [P0, X - J, Y], [P0 + 30, X + J, Y], [T - 40, X - J, Y], [T - 20, X + J, Y], [T - 5, X, Y]]; q.at = T - 5; } d.at = T - 5; const r = await shot(d);
      ok(`${tag}: honor: الخام بيقول ماشي (رعشة) والإزاحة المتوسطة صفر = الوعد بيتصرف`, a && d.cue.stat.kept?.vow === 1 && !d.cue.stat.kept?.moved, { a, no: d.cue.no, kept: d.cue.stat.kept, sz: d.tracks[0]?.size }); }
    { const { robust } = await im('js/eye/hold.js'), S = 100, h = [[0, 0, 0], [50, 1, 0], [100, -1, 0], [150, 0, 0], [200, 10, 0]], v = robust(h, S);
      ok(`${tag}: بداية مشي فجأة (0.1 مقاس في كشف واحد > 0.085) = آخر فرق، مش الميل`, Math.abs(v.x - .2) < 1e-9, v); }
    { const v0 = HOLD.vwin; HOLD.vwin = 1; const d = await setup(); await prime(d); await prime(d); HOLD.vwin = v0; ok(`${tag}: vwin 1 = مفيش h ولا rv (السلوك القديم)`, d.tracks.every(q => !('rv' in q) && !('h' in q)) && (d.boxes || []).every(q => !('rv' in q)), d.tracks.map(q => Object.keys(q).filter(k => k === 'h' || k === 'rv'))); } }
  // 21) مراجعة 8c2f5d5 بند 1: since مابترجّعش صفر لحركة حقيقية (التلات حالات بالأرقام)، وhonor بياخد max(الإزاحة، rv × من آخر كشف)
  if (on) { const { since } = await im('js/eye/hold.js'), P = (n, f) => Array.from({ length: n }, (_, j) => [j * 50, f(j), 0]);
    const c1 = since([[0, 0, 0], [50, 0, 0], [100, 0, 0], [150, 0, 0], [200, 0, 0], [300, 50, 0]], 200), c2 = since([[0, 0, 0], [50, 0, 0], [100, 0, 0], [150, 0, 0], [200, 0, 0], [250, 0, 0], [300, 50, 0]], 200), c3 = since([[200, 0, 0], [300, 50, 0]], 200), c4 = since(P(10, j => j >= 6 ? 50 : 0), 150);
    ok(`${tag}: since: كشف واحد بعد الماسك = null (يرجع للقديم)، كشفين والقفزة في آخرهم = 50 كاملة، نقطتين = null، 3 بعد = 50`, c1 === null && Math.abs(c2?.x - 50) < 1e-9 && c3 === null && Math.abs(c4?.x - 50) < 1e-9, { c1, c2, c3, c4 });
    { const d = await setup(); await prime(d); for (const q of d.tracks) { q.vx = q.vy = 0; q.rv = { x: 0, y: 0 }; } const a = d.cue.hot(), P0 = d.cue.plate.at; T += 60; gone(); for (const q of d.tracks) { const X = q.x, Y = q.y; q.h = [[P0 - 100, X, Y], [P0 - 50, X, Y], [P0, X, Y], [T - 30, X + .1 * q.size, Y]]; q.rv = { x: .1 * q.size / 50, y: 0 }; q.at = T - 30; } d.at = T - 30; const r = await shot(d);
      ok(`${tag}: honor: الهدف بدأ يتحرك بكشف واحد قبل الضغطة (since = null) = moved`, a && d.cue.stat.kept?.moved === 1 && !d.cue.stat.kept?.vow, { a, kept: d.cue.stat.kept }); } }
  // 22) vwin 1 مع hold: calm وref بنفس ناتج 245bf63 (معادلته القديمة بالحرف) على 300 حالة عشوائية، والعين ماتعملش مسار
  if (on) { const v0 = HOLD.vwin; HOLD.vwin = 1; const d = await setup(); await prime(d); let bad1 = 0, n1 = 0; const t = T;
    for (let k = 0; k < 300; k++) { const q = { vx: (rnd() - .5) * .004 * 100, vy: (rnd() - .5) * .002 * 100, size: 100, at: t - rnd() * 200 }, P = { at: t - rnd() * 400 }; d.at = t - rnd() * 400;
      const old = t - d.at <= d.cue.blindNow() && t - P.at <= SHARP.ready - HOLD.keep && Math.hypot(q.vx, q.vy) * (t - P.at + d.cue.keepNow()) <= SHARP.still * q.size; n1++; if (d.cue.calmFor(P, t, { T: q }) !== old) bad1++; }
    const V = d.cue.vpath(null, T, 0, 0, null, 100); HOLD.vwin = v0; ok(`${tag}: vwin 1: calm = المعادلة القديمة (300 حالة) وvpath = null`, !bad1 && V === null, { bad1, n1, V }); }
  // 23) حزام alike (مراجعة 8c2f5d5 بند 4): توأمين لابسين نفس اللبس، العلامة وعدت والهوية «foe» وقت الوعد والضغط، والوعد اتصرف بحكم البكسل = «مش متأكد مين» ومفيش ضرر
  if (on) { const w0 = EYE2.who, a0 = EYE2.alike; EYE2.who = EYE2.alike = true; const d = await setup(); await prime(d); d.roster.push(P('twin', RED)); for (let i = 0; i < 3; i++) { T += 60; d.take(W.feed(), BIG, T, 50); } await flush();
    const L0 = d.look, A0 = d.look() || { o: d.tracks[0]?.o, zone: 'body' }; d.aim = { ...A0, who: { id: 'foe' }, status: 'enemy' }; const h = d.cue.hot(); T += 60; gone(); d.look = () => ({ ...A0, who: { id: 'foe' }, status: 'enemy' }); const r = await shot(d, 200); d.look = L0; d.roster.pop(); EYE2.who = w0; EYE2.alike = a0;
    const x = r.res[0]; ok(`${tag}: alike: توأمين + وعد مصروف = مفيش ضرر على حد (مش متأكد مين أو مفيش)`, !x?.who, { h, A0: !!A0.o, x, kept: d.cue.stat.kept }); }
  // 24) كسر A2 (vwin 5): وعد مصروف ورشّة على ساتر = حكم نقطة العلامة (judge مزيّف)، والعكس: نقطة العلامة ساتر/برّه = مفيش إصابة، ووعد مش مصروف + رشّة ساتر = ساتر زي الجذع
  if (on) { const { pick } = await im('js/eye/hold.js'), mp = { sx: 0, sy: 0, k: 1 }, sel = new Uint8Array(CW * CW); for (let j = 0; j < CW; j++) for (let i = 0; i < CW / 2; i++) sel[j * CW + i] = 255;   /* plate حقيقي صغير: النص الشمال شخص في الماسك، واليمين خلفية والهيكل عليه = ساتر (rule) */
    const plate = { map: mp, sel, mul: null, luma: 128, u: 0 }, ppl = [{ o: { m: mp, torso: 50, box: [0, 0, CW, CW], dist: 3 }, x: 0, y: 0 }], zA = () => 'body', J = (x, dx) => X.judge(plate, { x, y: CW / 2 }, [{ x: dx, y: 0 }], 2, ppl, zA);
    const C = J(CW / 4, CW / 2), H = J(CW / 4, 0), C2 = J(CW * 3 / 4, 0), M = null; ok(`${tag}: judge الحقيقي: رشّة على الساتر = { cover: true }، ونقطة العلامة على الشخص = hit`, C?.cover === true && H?.hits >= 1 && !H.cover && C2?.cover === true, { C, H, C2 });

    const [a1, b1] = pick(C, true, () => H), [a2, b2] = pick(C, true, () => C2), [a3, b3] = pick(null, true, () => C2), [a4, b4] = pick(C, false, () => H), [a5, b5] = pick(H, true, () => C), s0 = HOLD.spread; HOLD.spread = 'cone'; const [a6] = pick(C, true, () => H); HOLD.spread = s0;
    ok(`${tag}: pick: رشّة ساتر + نقطة hit = نقطة العلامة، نقطة ساتر/برّه = زي ما هو، مش مصروف = ساتر، رشّة hit = زي ما هي، cone = ساتر`, a1 === H && b1 && a2 === C && !b2 && a3 === null && !b3 /* رشّة null + نقطة العلامة ساتر = مفيش إصابة ومفيش spr */ && a4 === C && !b4 && a5 === H && !b5 && a6 === C, { a1, a2, a3, a4, a5, a6 }); }
  // 6) سطر التجربة: مع hold فيه العقد، ومن غيره فاضي (من غير ?eye)
  { const d = await setup(); await prime(d); const L = d.cue.trial(); ok(`${tag}: سطر التجربة`, on ? /، العقد: وعود \d+، ضغطات بعد وعد \d+ \(اتصرفت \d+، اتكسرت \d+\)، وعود مااتصرفتش: اتصرف قبلها \d+ والتتبّع ضاع \d+ والهوية \d+ واتحرك \d+ والكاشف ساكت \d+ ورشّة \d+، الرشّ رجع بالوعد \d+، الهزّة: نضيف \d+ ومفيش حكم \d+، مسحة الجيرو عند الضغط p50 \d+ وp95 \d+ وقبلها بـ100 مللي p50 \d+ وp95 \d+ بكسل$/.test(L) : L === '', L); }
}
// المقفول = النهارده بالحرف: بعد hot() وfire كتير، ولا حقل من بتوع hold اتخلق، وdet.pressAt زي ما هو
{ EYE2.hold = false; const d = await setup(); d.pressAt = 5; for (let i = 0; i < 6; i++) { d.cue.hot(); T += 30; await shot(d); d.cue.trial(); } d.cue.wipe(); const own = ['ring', 'ri', 'lit', 'hV', 'hK', 'vowAt', 'no', 'hW', 'sn', 'hP1', 'hP2', 'shotAt', 'prevShot', 'dimmed'].filter(k => k in d.cue), st = ['vows', 'vow', 'kept', 'sm'].filter(k => k in d.cue.stat);
  ok('hold مقفول: مفيش حقول جديدة', !own.length && !st.length && d.pressAt === 5, { own, st, pressAt: d.pressAt }); }
// الذاكرة: الحلقة ماسكة ماسكات، فبتتصفّر مع wipe وdrop
{ EYE2.hold = true; const d = await setup(); await prime(d); const h = d.cue.hot(), had = !!d.cue.ring?.some(q => q.P); d.cue.jobs = []; d.cue.wipe(); const w1 = d.cue.ring; d.cue.hot(); d.cue.drop(); ok('hold مفتوح: الحلقة بتتصفّر (wipe وdrop)', h && had && w1 === null && d.cue.ring === null && d.cue.vowAt === -1e9, { h, had, w1: !!w1, r2: !!d.cue.ring }); EYE2.hold = false; }
// «هتتحسب» مابتوعدش من «اللاعب المتوقع» لوحده (aim، قرار المدير: قاعدته برّه بوابة اللازق لحد ما تتحسم): ماسك واحد قوي ومن غير هيكل، dwell خاص بـaimMode loose
{ EYE2.hold = true; EYE2.aim = true; const d = await setup(() => ({ boxes: [body], sel: him, mul: () => 0, feed: () => [man(RED, 4)] })); await shot(d); d.aimMode = 'loose'; const a = d.cue.hot0(), why = d.cue.no; const P0 = d.cue.plate, h = P0 && X.judge(P0, { x: 640, y: 360 }, [{ x: 0, y: 0 }], 6, [], d.zoneAt, (await im('js/eye/who.js')).expect(P0, d));
  ok('hold: العلامة مابتوعدش من المتوقع لوحده (والطلقة ممكن تتحسب بيه)', !a, { a, why, judgeWithExp: h ? (h.cover ? 'cover' : 'hit') : null }); EYE2.aim = false; d.aimMode = undefined; EYE2.hold = false; }
// بند 10 (HOLD.calm): العين السريعة، الماسك أقدم من every ومفيش دليل أحدث: steady بتقول لأ. hold: الشخص واقف في التتبّع والماسك ≤ ready − keep (250) = العلامة بتوعد، وماشي = لأ
{ EYE2.fast = true; const still0 = d => { for (const q of d.tracks) { q.vx = q.vy = 0; q.rv = null; } if (d.cue.lit) d.cue.lit.up = -1e9; },   /* «شايف» منوّرة من زمان، فالطلوع لـ«هتتحسب» مش متحدّد */ walk = d => { for (const q of d.tracks) { q.vx = q.size * .0005; q.rv = null; q.h = null; } }   /* من غير مسار: الرجوع للسرعة × العمر */, age = async (d, ms) => { T += ms; d.at = T - 10; };
  for (const on of [false, true]) { EYE2.hold = on; const tag = on ? 'hold مفتوح' : 'hold مقفول';
    { const d = await setup(); await prime(d); const fo = d.fastOn; await age(d, 140); still0(d); const a = d.cue.hot0(), why = d.cue.no, pa = T - d.cue.plate?.at; walk(d); const b = d.cue.hot0();
      ok(`${tag}: calm: ماسك ~200 مللي ومفيش دليل أحدث، الشخص واقف ثم ماشي`, fo && (on ? a && !b : !a && !b), { fo, a, why, pa, b, no: d.cue.no }); }
    // ماسك عمره 260 (أكتر من ready − keep): مفيش وعد، فالضغطة بعد 50 حكم عادي
    { const d = await setup(); await prime(d); await age(d, 200); still0(d); const a = d.cue.hot(); T += 50; gone(); const r = await shot(d);
      ok(`${tag}: calm: ماسك ~260 مللي = مفيش وعد`, !a && !d.cue.stat.kept?.vow, { a, no: d.cue.no, r, kept: d.cue.stat.kept }); }
    // 3أ: آخر كشف أقدم من blind (250): «واقف» مش معروفة = مفيش وعد calm
    { const d = await setup(); await prime(d); await age(d, 140); still0(d); d.at = T - 300; const a = d.cue.hot0(); ok(`${tag}: calm: آخر كشف من 300 مللي = لأ`, !a, { a, no: d.cue.no }); }
    // 3ب: سرعة على الحد: بتعدّي بعمر الماسك دلوقتي (200) وماتعدّيش بعمره وقت الصرف (200 + keep) = مفيش وعد (عشان honor مايرفضش لوحده)
    { const d = await setup(); await prime(d); await age(d, 140); for (const q of d.tracks) { q.vx = .06 * q.size / 280; q.rv = null; q.h = null; } const a = d.cue.hot0(); ok(`${tag}: calm: السرعة بالعمر + keep`, !a, { a, no: d.cue.no }); }
    if (!on) continue;
    // وعد calm ثم الضغطة والتتبّع اتغيّر (tid تاني): مايتصرفش، والكسر بيتعدّ
    { const d = await setup(); await prime(d); await age(d, 140); still0(d); const a = d.cue.hot(); T += 60; gone(); for (const q of d.tracks) q.tid = 777; const r = await shot(d);
      ok(`${tag}: calm: وعد ثم tid اتغيّر (honor بيرفض lost، والمعروض كان نزل قبلها: live = false فمش كسر)`, a && none(r) && !d.cue.stat.kept?.vow && d.cue.stat.kept?.lost === 1 && !d.cue.stat.vow?.n, { a, r, kept: d.cue.stat.kept, vow: d.cue.stat.vow }); }
    // وعد calm ثم الشخص اتحرك قبل الضغطة (سرعة × عمر الماسك > still × حجمه): honor بيرفض (moved)، والكسر بيتعدّ
    { const d = await setup(); await prime(d); await age(d, 140); still0(d); const a = d.cue.hot(); T += 60; gone(); for (const q of d.tracks) { q.vx = q.size * .0004; q.h = null; } d.aim = { sure: 'count' }; const dm = d.cue.lower(T); const r = await shot(d);
      ok(`${tag}: calm: وعد ثم الشخص اتحرك (honor بيرفض moved، وdim نزّلت العلامة قبل الضغطة: مش كسر)`, a && dm && none(r) && d.cue.stat.kept?.moved === 1 && !d.cue.stat.vow?.n, { a, r, kept: d.cue.stat.kept, vow: d.cue.stat.vow }); }
    // honor: الكاشف سكت أكتر من blind بين الوعد والضغطة = مايتصرفش (blind) والكسر بيتعدّ
    { const d = await setup(); await prime(d); await age(d, 140); still0(d); const a = d.cue.hot(); T += 60; gone(); d.at = T - 260; const r = await shot(d);
      ok(`${tag}: honor: الكاشف ساكت 260 مللي`, a && none(r) && d.cue.stat.kept?.blind === 1, { a, r, kept: d.cue.stat.kept }); }
    // وعد calm والشخص لسه واقف: بيتصرف على الماسك (عمره وقت الضغط ~260 ≤ ready)
    { const d = await setup(); await prime(d); await age(d, 140); still0(d); const a = d.cue.hot(); T += 60; gone(); const r = await shot(d);
      ok(`${tag}: calm: وعد والشخص واقف = بيتصرف`, a && r.res[0]?.who === 'foe' && d.cue.stat.kept?.vow === 1, { a, r, kept: d.cue.stat.kept }); }
  } EYE2.fast = false; EYE2.hold = false; }
// pointAt (pixel.js) = judge بالحرف على نقطة واحدة: شبكة نقط على كل عالم، بالهيكل ومن غيره، وباللاعب المتوقع ومن غيره
{ let n = 0, bad = []; for (const k of ['stood', 'nomask', 'two', 'side']) { EYE2.hold = false; const d = await setup(WORLDS[k]); await prime(d); const P = d.cue.plate; if (!P?.sel) continue; /* side: العلامة مش عليه فمفيش ماسك */ const r = 6;
  for (const people of [d.cue.mates(P), []]) for (const exp of [null, (x, y) => x < 650]) for (let y = 100; y < 700; y += 23) for (let x = 450; x < 900; x += 19) { n++; const h = X.judge(P, { x, y }, [{ x: 0, y: 0 }], r, people, d.zoneAt, exp), a = h ? h.cover ? 'cover' : 'hit' : null, b = X.pointAt(P, x, y, r, people, d.zoneAt, exp); if (a !== b && bad.length < 5) bad.push({ k, x, y, a, b }); } }
  ok(`pointAt = judge على ${n} نقطة`, !bad.length && n > 7000, bad); }
// بعدين (بند 6): الماسك النضيف والفريم الأنضف لما يتفتحوا (HOLD.clean وHOLD.wait)، عشان الكود المقفول مايبوظش
{ EYE2.hold = true; HOLD.clean = 400; HOLD.wait = 60; const tag = 'hold + clean/wait';
  { const d = await setup(world); await prime(d); T += 150; shake(); const r = await shot(d); calm(); ok(`${tag}: ماسك نضيف عمره 150 والهزّة دلوقتي`, r.res[0]?.who === 'foe' && r.asks === 0 && d.cue.stat.kept?.clean === 1, { r, kept: d.cue.stat.kept }); }
  { const d = await setup(world); T += 1000; shake(); const p = shot(d, 30); setTimeout(calm, 5); const r = await p; ok(`${tag}: من غير ماسك، فريم أنضف بعد الضغطة`, r.res[0]?.who === 'foe' && d.cue.stat.kept?.luck === 1 && r.asks === 1, { r, kept: d.cue.stat.kept }); }
  { const d = await setup(world); T += 1000; shake(); const r = await shot(d, 120); calm(); ok(`${tag}: الهزّة مكمّلة = 0.8`, r.res.length <= 1 && none(r) && r.asks === 0 && d.cue.stat.kept?.late0 === 1, { r, kept: d.cue.stat.kept }); }
  HOLD.clean = 0; HOLD.wait = 0; }
EYE2.hold = false; EYE2.part = false; console.log(bad ? `FAIL ${bad}` : 'كله تمام'); process.exit(bad ? 1 : 0);
