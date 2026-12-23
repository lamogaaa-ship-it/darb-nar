// المسار (أ) كاشفات الجزء الصغير (EYE2.face/hand/big) من غير متصفح ولا موديلات:  node tests/parts.mjs
//   1) كشف بس: المخرج الوحيد من كل موديل صندوق ودرجة (5 أرقام)، ونقط الوش والإيد مابتطلعش (out في js/eye/parts.js)
//   2) القاعدة (pixel.js partAt/partOk وjudge): وش تحت النقطة = راس، إيد (بسماح الموبايل) = limb، ومن غير parts = نفس الحكم بالحرف
//   3) التنزيل (sharp.js): المقفول مابينزّلش، والأساسي كله الأول ثم الوش ثم الباقي، وملف جزء ناقص = محظور على طول من غير إعادة،
//      ومايمسكش calm، وready() مابيستناش الأجزاء
// محاكاة: بتثبت القواعد والترتيب، مش دقة الضرب (الدقة من tests/hit.mjs game).
let bad = 0, T = 1e5; const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
Object.defineProperty(globalThis, 'performance', { value: { now: () => T }, configurable: true });
const flush = async (n = 60) => { for (let i = 0; i < n; i++) await null; }, warn = console.warn, sleep = ms => new Promise(r => setTimeout(r, ms));
const { out, back, bodyOf } = await import('../js/eye/parts.js'), X = await import('../js/eye/pixel.js'), { EYE2 } = await import('../js/eye/flags.js'), { CW } = await import('../js/lens.js');
const { PIX, partAt, partOk, judge, bodyCut } = X, PX = X;

// ---------- 1: كشف بس ----------
{
  const face = { detections: [{ boundingBox: { originX: 10, originY: 20, width: 30, height: 40, angle: 0 }, categories: [{ score: .91234, categoryName: '' }], keypoints: Array.from({ length: 6 }, (_, i) => ({ x: i / 10, y: i / 10, label: 'eye' })) }] };
  const L = out('face', face, 192, 192); ok('الوش: صندوق ودرجة بس (5 أرقام)، والنقط الست مش موجودة', L.length === 1 && L[0].length === 5 && L[0].every(v => typeof v === 'number') && JSON.stringify(L) === '[[10,20,40,60,0.912]]', L);
  const hand = { landmarks: [Array.from({ length: 21 }, (_, i) => ({ x: .2 + i / 100, y: .5 - i / 200, z: 0 }))], worldLandmarks: [[]], handedness: [[{ score: .8, categoryName: 'Left', index: 0 }]] };
  const H = out('hand', hand, 200, 100); ok('الإيد: صندوق النقط ودرجة = حد التركيب، ومين شمال ومين يمين مابيطلعش', H.length === 1 && H[0].length === 5 && JSON.stringify(H) === '[[40,40,80,50,1]]' && JSON.stringify(out('hand', hand, 200, 100, .5)) === '[[40,40,80,50,0.5]]', H);
  const trap = { detections: [{ boundingBox: { originX: 1, originY: 2, width: 3, height: 4 }, categories: [{ score: .9 }], get keypoints() { throw new Error('keypoints اتقرت'); } }] }; let kp = null; try { out('face', trap, 10, 10); } catch (e) { kp = e.message; } ok('الوش: out مابتلمسش keypoints خالص (getter بيرمي)', kp === null, kp);
  const big = out('big', { detections: [{ boundingBox: { originX: 1, originY: 2, width: 3, height: 4 }, categories: [{ score: .5, categoryName: 'person' }] }] }, 448, 448); ok('الكاشف الأكبر: نفس الشكل', JSON.stringify(big) === '[[1,2,4,6,0.5]]', big);
  ok('من القصّة للكادر', JSON.stringify(back([[0, 0, 96, 96, .7]], { sx: 100, sy: 50, w: 192, h: 192 }, 96)) === '[[100,50,292,242,0.7]]');
  const b = bodyOf([600, 100, 640, 150, .8], 'face', 1280, 720); ok('صندوق شخص تقريبي من وش: تحته لحد 7.5 وش، وlow (مش مكان شخص للعين السريعة)', b.low && b.by === 'face' && b.y0 < 100 && b.y1 === 475 && b.x0 < 600 && b.x1 > 640 && b.score === .8, b);
  // كل اللي بيطلع من parts.js وparts-worker.js للحكم: مفيش أي اسم فيه embedding أو landmark أو keypoint
  const { readFileSync } = await import('node:fs'), src = ['js/eye/parts.js', 'js/eye/parts-worker.js'].map(f => readFileSync(new URL('../' + f, import.meta.url), 'utf8')).join('\n');
  ok('مفيش embedding ولا FaceLandmarker ولا تخزين في كود الأجزاء', !/embed|FaceLandmarker|ImageEmbedder|localStorage|indexedDB|caches\.|fetch\(|WebSocket|RTCPeer/.test(src));
  ok('الوش: الـkeypoints مابتتقريش في out', !/keypoints/.test(src.slice(src.indexOf('export const out'), src.indexOf('export const back'))));
}

// ---------- 2: القاعدة ----------
const VW = 1280, VH = 720, aim = { x: VW / 2, y: VH / 2 }, box = { x0: 560, y0: 100, x1: 720, y1: 700, score: .9 }, map = bodyCut(box, aim, VW, VH), zero = new Uint8Array(CW * CW), fill = v => new Uint8Array(CW * CW).fill(v);
const plate = (sel, mul, parts) => ({ map, box, boxes: [box], sel, mul, hair: zero, luma: 150, u: 0, vw: VW, vh: VH, ...parts && { parts } }), at = (p, pts = [{ x: 0, y: 0 }]) => judge(p, aim, pts, 3, [], () => null);
{
  const face = { face: [[625, 345, 655, 380, .9]] }, hand = { hand: [[612, 345, 637, 370, .8]] };
  ok('partAt: الوش جوه = راس، وبرّه = لأ، ودرجة تحت PIX.face (.7) = لأ، وركن الصندوق (برّه البيضاوي) = لأ', partAt(face, 640, 360, 3)?.zone === 'head' && partAt(face, 700, 360, 3) === null && partAt({ face: [[625, 345, 655, 380, .6]] }, 640, 360, 3) === null && partAt({ face: [[600, 300, 700, 400, .9]] }, 603, 303, 0) === null && partAt({ face: [[600, 300, 700, 400, .9]] }, 650, 303, 0)?.zone === 'head');
  ok('partAt: الإيد بسماح الموبايل (hpad .15) = limb، وبعيد عنها لأ', partAt(hand, 640, 360, 3)?.zone === 'limb' && partAt(hand, 670, 360, 3) === null, [partAt(hand, 640, 360, 3)]);
  ok('partOk: pmode 1 محتاج ماسك مش رافض ومش ضلمة، والوش ≥ fmask', partOk(.15, .05, 0) && !partOk(.05, .05, 0) && !partOk(.5, .5, .9) && partOk(.15, null, 0) && !partOk(.15, .05, 0, 'face') && partOk(.25, .05, 0, 'face'));
  const weak = fill(Math.round(255 * .25)), faint = fill(Math.round(255 * .15)); EYE2.pair = false;
  ok('وش والماسكين تحت fmask (.2): مايقلبش (برواز/شاشة)، والإيد بنفس الماسكين تقلب (never .1)', at(plate(faint, faint, face)) === null && at(plate(faint, faint, hand))?.zone === 'limb');
  PIX.fpeople = 1; ok('fpeople 1: وش من غير هيكل/تتبع جنب النقطة مايقلبش', at(plate(weak, weak, face)) === null); PIX.fpeople = 0;
  ok('من غير parts: نفس الحكم (ماسكين ضعاف = مفيش)', at(plate(weak, weak)) === null);
  const h = at(plate(weak, weak, face)); ok('ومع وش تحت العلامة والماسكين مش رافضين: إصابة راس', h?.hits === 1 && h.zone === 'head', h);
  ok('وش والماسكين رافضين خالص (<0.1): pmode 1 مابيحسبش', at(plate(zero, zero, face)) === null);
  PIX.pmode = 0; const c = at(plate(zero, zero, face)); PIX.pmode = 1; ok('pmode 0: الوش لوحده كفاية (للقياس offline)', c?.hits === 1 && c.zone === 'head', c);
  const g = at(plate(weak, weak, hand)); ok('إيد تحت العلامة: limb', g?.zone === 'limb', g);
  const full = fill(255), j = at(plate(full, full, face)); ok('إصابة عادية والوش تحتها: المنطقة راس بدل تخمين الصندوق، ومن غير ev (الدليل ماقلبش)', j?.zone === 'head' && !j.ev && at(plate(full, full))?.zone === 'body', [j?.zone, at(plate(full, full))?.zone]);
  const k = at(plate(full, full, hand)); ok('إصابة عادية والإيد تحتها: المنطقة مابتتغيّرش (limb بس لو الإيد قلبت الحكم)', k?.zone === 'body', k?.zone);
  ok('الدليل اللي قلب الحكم بيتعلّم (ev) لسطر التجربة', h.ev === 'face' && g.ev === 'hand');
  const pa = p => PX.pointAt(p, 640, 360, 3, [], () => null); ok('pointAt (علامة «هتتحسب») زي judge بالدليل: وش + ماسكين ضعاف = hit، ومن غيره null، والرافضين null', pa(plate(weak, weak, face)) === 'hit' && pa(plate(weak, weak)) === null && pa(plate(zero, zero, face)) === null);
  const far = judge(plate(weak, weak, face), aim, [{ x: 0, y: 0 }], 3, [{ o: { m: map, torso: 10, dist: 4, box: [0, 0, 5, 5] }, x: 0, y: 0 }], () => null); ok('الهيكل شايف حد بعيد عن النقطة: وش (برواز؟) مايقلبش الحكم', far === null, far);
}

// ---------- 3: التنزيل ----------
{
  const { Detector } = await import('../js/detect.js'), { Sharp, FILES, PARTS } = await import('../js/eye/sharp.js'), size = Object.fromEntries(Object.values({ ...FILES, ...PARTS })), seen = [];
  globalThis.caches = { open: async () => ({ match: async () => undefined, put: async () => { } }) }; console.warn = () => { };
  const rig = () => { const d = new Detector({ videoWidth: VW, videoHeight: VH }), c = d.cue = new Sharp(d); d.w = {}; d.room = () => ({ place: 'private', down: [] }); d.info = { ms: 20 }; d.ask = async m => m.t === 'model' ? { t: 'model', r: { name: m.name, ok: true, ms: 10 } } : {}; return d; };
  const net = (missing = []) => { seen.length = 0; globalThis.fetch = async u => { const f = u.split('/').at(-1).split('?')[0]; seen.push(f); if (missing.includes(f)) return { ok: false, status: 404 }; return { ok: true, arrayBuffer: async () => new ArrayBuffer(size[f]) }; }; };
  const wait = async (d, f) => { for (let i = 0; i < 200 && !f(); i++) await sleep(1); };
  EYE2.face = EYE2.hand = EYE2.big = false; net(); { const d = rig(); d.cue.start(); await wait(d, () => Object.keys(d.cue.got).length >= 3); ok('المفاتيح مقفولة: التلاتة الأساسيين بس', seen.join() === Object.values(FILES).map(f => f[0]).join(), seen); }
  EYE2.face = EYE2.hand = EYE2.big = true; net(); { const d = rig(); d.cue.start(); await wait(d, () => Object.keys(d.cue.got).length >= 6); ok('مفتوحة: الأساسي كله الأول، ثم الوش، ثم الإيد والكبير', seen.join() === [...Object.values(FILES), PARTS.face, PARTS.hand, PARTS.big].map(f => f[0]).join(), seen); }
  net([PARTS.hand[0], PARTS.big[0]]); { const d = rig(), c = d.cue; c.start(); await wait(d, () => c.ban.size >= 2 && !c.loading.size); await sleep(5);
    ok('ملف جزء مش موجود: محظور على طول ومن غير إعادة', c.ban.has('hand') && c.ban.has('big') && seen.filter(f => f === PARTS.hand[0]).length === 1 && seen.filter(f => f === PARTS.big[0]).length === 1, seen);
    for (const n of Object.keys(FILES)) c.have[n] = { ok: true, ms: 10 }; c.got = {}; c.have.face = { ok: true, ms: 1 };
    ok('ready() بالأساسيين وcalm مابيستناش الأجزاء', c.ready() && c.calm); }
  net([PARTS.big[0]]); { const d = rig(), c = d.cue; let hold = null; globalThis.fetch = async u => { const f = u.split('/').at(-1); seen.push(f); if (f === PARTS.hand[0]) await new Promise(r => { hold = r; }); return { ok: true, arrayBuffer: async () => new ArrayBuffer(size[f]) }; }; c.start(); await wait(d, () => hold);
    for (const n of Object.keys(FILES)) { c.have[n] = { ok: true, ms: 10 }; delete c.got[n]; }
    ok('جزء لسه بينزل (الإيد 7.8 ميجا على نت بطيء): calm وready() مش مستنيينه', c.calm && c.ready(), [...c.loading.keys()]); hold(); }
  { const d = rig(), c = d.cue; EYE2.face = true; c.got = { face: new ArrayBuffer(8) }; c.since = -1e9; c.lastShot = -1e9; d.ask = async m => ({ t: 'model', r: { name: m.name, ok: false, why: 'مفيش Worker جوه الـworker' } }); await c.feed(); ok('الـworker التاني مش مدعوم: الوش محظور، ومفيش فحص للـworker', c.ban.has('face') && !c.have.face); }
  console.warn = warn; EYE2.face = EYE2.hand = EYE2.big = false;
}
// ---------- 2ب: الرسم من الكادر بيعدّي من دالة واحدة (CAM2.crop هيبعت blit) ----------
{
  const { padded } = await import('../js/eye-core.js'), A = [], B = [], x = { drawImage: (...a) => A.push(a.slice(1)) }, m = { sx: -50, sy: -20, w: 300, h: 300, vw: 640, vh: 360 };
  padded(x, 'F', m, 192, 192); padded({}, 'F', m, 192, 192, (c, F, ...a) => B.push(a)); ok('padded: الافتراضي drawImage زي الأول، والدالة البديلة بتاخد نفس النداءات بالحرف', A.length === 5 && JSON.stringify(A) === JSON.stringify(B), [A.length, B.length]);
  const src = (await import('node:fs')).readFileSync(new URL('../js/eye/parts.js', import.meta.url), 'utf8'); ok('parts.js: مفيش drawImage على الكادر برّه cut', !/drawImage/.test(src) && (src.match(/padded\(/g) || []).length === 1);
}
// ---------- 3أ: الهوية على صندوق مصطنع من وش/إيد ----------
{
  const E = { status: 'enemy', id: 'b' }, F = { box: { by: 'face' } }, d = n => ({ roster: Array.from({ length: n }, (_, i) => ({ id: 'p' + i })), close: () => null });
  ok('3+ لاعبين + صندوق من وش ومفيش هيكل: مش متأكد مين (من غير ضرر)', PX.partWho(E, F, { o: null }, d(2)).status === 'unsure');
  ok('دويل: الخصم زي ما هو', PX.partWho(E, F, { o: null }, d(1)) === E);
  const pend = { pend: { until: 1e12 } }, pw = PX.partWho(pend, F, { o: null }, d(2)); ok('ضربة معلّقة (pend من غير status) على صندوق مصطنع في 3+: unsure على طول ومن غير pend (drain مابيعدّيش على partWho)', pw.status === 'unsure' && !pw.pend, pw);
  ok('pend في الدويل أو على هيكل حقيقي: زي ما هو (يتعلّق عادي)', PX.partWho(pend, F, { o: null }, d(1)) === pend && PX.partWho(pend, F, { o: {} }, d(3)) === pend);
  ok('دويل في مكان خاص فيه حد مصوَّر «مش بيلعب»: unsure', PX.partWho(E, F, { o: null }, { ...d(1), bystanders: () => 1 }).status === 'unsure');
  ok('الهيكل اتطابق (h.o) أو الصندوق عادي: مابيتلمسش', PX.partWho(E, F, { o: {} }, d(3)) === E && PX.partWho(E, { box: {} }, { o: null }, d(3)) === E && PX.partWho({ status: 'ally' }, F, { o: {} }, d(3)).status === 'ally');
  ok('زميل على صندوق مصطنع في 3+: unsure (مش «زميل» على وش خصم)', PX.partWho({ status: 'ally', ally: {} }, F, { o: null }, d(3)).status === 'unsure');
  ok('مكان خاص: النايمين بيتعدّوا', PX.partWho(E, F, { o: null }, { roster: [{ id: 'a' }], close: () => ({ down: [{ id: 'z' }] }) }).status === 'unsure');
  const src = (await import('node:fs')).readFileSync(new URL('../js/eye/sharp.js', import.meta.url), 'utf8'); ok('sharp.settle بيندهها على الحكم النهائي (بعد colors)', /v = P\.box\?\.by \? partWho\(v1, P, h, d\) : v1/.test(src));
}
// ---------- 3ب: pointAt (علامة «هتتحسب») = judge على شبكة حالات: exp · b/by · cover · رفض «الهيكل شايف حد بعيد» · الدليل ----------
{
  const M = [zero, fill(38), fill(64), fill(140), fill(255)], far = { o: { m: map, torso: 10, dist: 4, box: [0, 0, 5, 5] }, x: 0, y: 0 }, near = { o: { m: map, torso: 10, dist: 4, box: [-1e4, -1e4, 1e4, 1e4] }, x: 0, y: 0 };
  const P = [['none', [], () => null], ['far', [far], () => null], ['by', [near], () => null], ['wide', [near], (o, x, y, t) => t ? 'arm' : null], ['deep', [near], () => 'body']];
  const EV = [null, { face: [[625, 345, 655, 380, .9]] }, { hand: [[612, 345, 637, 370, .8]] }], EX = [null, () => true], seen = {}; let n = 0; const diff = [];
  for (const fp of [0, 1]) { PIX.fpeople = fp; for (const s of M) for (const m of M) for (const [pn, people, zoneAt] of P) for (const ev of EV) for (const exp of EX) {
    const pl = plate(s, m, ev), J = q => judge(q, aim, [{ x: 0, y: 0 }], 3, people, zoneAt, exp), j = J(pl), jv = j ? (j.cover ? 'cover' : 'hit') : null, pv = PX.pointAt(pl, aim.x, aim.y, 3, people, zoneAt, exp); n++;
    seen[`${jv}`] = (seen[`${jv}`] || 0) + 1; if (exp && jv === 'hit' && !judge(pl, aim, [{ x: 0, y: 0 }], 3, people, zoneAt)) seen.exp = (seen.exp || 0) + 1; if (j?.ev) seen.ev = (seen.ev || 0) + 1; if (pn === 'far' && ev && !j && !exp && PX.partAt(ev, aim.x, aim.y, 0) && PX.partOk(...[s, m].map(a => a[0] / 255), 0, Object.keys(ev)[0])) seen.farNo = (seen.farNo || 0) + 1;
    if (jv !== pv) diff.push([fp, M.indexOf(s), M.indexOf(m), pn, ev && Object.keys(ev)[0], !!exp, jv, pv]);
  } } PIX.fpeople = 0;
  ok(`pointAt = judge في ${n} حالة (ماسكين × ناس × دليل × exp × fpeople)`, !diff.length, diff.slice(0, 5));
  ok('الشبكة فيها كل الفروع: hit وcover وnull، وexp قلب، والدليل قلب، والدليل اترفض عشان الهيكل شايف حد بعيد', seen.hit && seen.cover && seen.null && seen.exp && seen.ev && seen.farNo, seen);
}
// ---------- 4: Models.deep بـParts مزيّف (من غير متصفح) ----------
{
  globalThis.OffscreenCanvas ||= class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return { drawImage() { }, getImageData: () => ({ data: [] }) }; } transferToImageBitmap() { return { close() { } }; } };
  const { Models } = await import('../js/eye/models.js'), PM = await import('../js/eye/parts.js'), log = [], tick = ms => new Promise(r => setTimeout(r, ms)); PIX.pwait = 30;
  const mk = ({ ev = {}, delay = 0, box = null, bigMs = 100 } = {}) => { const m = new Models({}); m.pm = PM; m.parts = { ok: true, ms: { big: bigMs }, n: 0, kills: 0, slow(ok) { this.lateRow = ok ? 0 : (this.lateRow || 0) + 1; }, run: async (bmp, jobs) => { log.push('parts:' + jobs.map(j => j.name).join(',')); await tick(delay); const o = { ms: {} }; for (const j of jobs) if (ev[j.name]) (o[j.name] ||= []).push(...ev[j.name]); return o; } }; m.run = function (q) { if (q.parts) return Models.prototype.run.call(this, q); log.push('run' + (q.box ? ':' + (q.box.by || (q.box.big ? 'big' : 'box')) : '')); const b = q.box || box; return b ? { box: b, boxes: [], map: bodyCut(b, aim, VW, VH), sel: weak0, mul: weak0, ms: {} } : { box: null, boxes: [], ms: {}, asked: 2 }; }; return m; };
  const weak0 = new Uint8Array(CW * CW), Q = (o = {}) => ({ bmp: {}, vw: VW, vh: VH, zoom: 1, pts: [{ x: 0, y: 0 }], r: 3, box: null, mul: true, pose: true, parts: { face: true, hand: true, big: false }, ...o });
  const face = [[625, 335, 655, 375, .9]];   // ~1.7° عرض على 1280: جوه حدود الحجم
  log.length = 0; let r = await mk({ ev: { face } }).run(Q()); ok('مفيش صندوق ووش تحت العلامة: الوش والإيد بيتبعتوا قبل الحكم، والحكم يتعاد على صندوق من الوش', log.join() === 'parts:face,hand,face,hand,run,run:face' && r.box?.by === 'face' && r.box.low && r.parts === r.ext && r.parts.from === 'face' && r.parts.face.length === 1 && r.parts.why === 'nobox', [log, r.parts]);
  log.length = 0; r = await mk({ ev: { face }, box: { x0: 560, y0: 100, x1: 720, y1: 700, score: .9 } }).run(Q()); ok('فيه صندوق: الوش والإيد برضه بيتسألوا لكل طلقة حقيقية (judge بيقرر)، ومفيش حكم تاني', log.join() === 'parts:face,hand,face,hand,run' && r.parts.why === 'box' && r.parts.face.length === 1 && !r.parts.from, log);
  const m = mk({ ev: { face }, delay: 120 }); log.length = 0; r = await m.run(Q()); ok('الدليل اتأخر عن المهلة: بيترمي والحكم من غيره، ومتسجّل late', r.parts.late === 1 && !r.parts.face && log.join() === 'parts:face,hand,face,hand,run' && m.parts.lateRow === 1, r.parts);
  log.length = 0; r = await mk({ ev: { face }, delay: 5 }).run(Q({ parts: { face: true, hand: true, warm: true } })); ok('التسخين: اللي جاهز بس (من غير استنا)', r.parts.late === 1 && !r.box, r.parts);
  log.length = 0; r = await mk({ ev: { face: [[635, 355, 645, 365, .9]] } }).run(Q()); ok('وش أصغر من 1.2° (برواز/بعيد): بيترمي', !r.parts.face?.length && !r.box, r.parts.face);
  log.length = 0; r = await mk({ ev: { big: [[560, 100, 720, 700, .8]] } }).run(Q({ parts: { face: true, hand: false, big: true } })); ok('مفيش صندوق ولا وش: الكبير آخر حاجة، قصّة واحدة', log.join() === 'parts:face,face,run,parts:big,run:big' && r.box?.big, log);
  log.length = 0; r = await mk({ ev: { big: [[560, 100, 720, 700, .8]] } }).run(Q({ ask: 1, parts: { face: false, hand: false, big: true } })); ok('الكبير مش في الرشّ (q.ask)', log.join() === 'run' && !r.box, log);
  log.length = 0; r = await mk({ ev: { big: [[560, 100, 720, 700, .8]] }, bigMs: 900 }).run(Q({ parts: { face: false, hand: false, big: true } })); ok('الكبير بطيء وقت التركيب (فوق bigMax): مابيشتغلش', log.join() === 'run' && !r.box, log);
  const p = new PM.Parts('x'); p.w = { terminate() { } }; p.have.face = true; p.slow(); p.slow(); ok('مهلتين: لسه شغّال', p.ok); p.slow(); ok('3 مهلات ورا بعض: الـworker التاني يتقفل لآخر الجلسة', !p.ok && p.dead && p.stat.kill === 'parts late');
  const p2 = new PM.Parts('x'); p2.w = { terminate() { } }; p2.have.face = true; p2.slow(); p2.slow(); p2.slow(true); p2.slow(); p2.slow(); ok('مهلة بعدها رد في وقته: العدّاد بيتصفّر', p2.ok);
  const wsrc = (await import('node:fs')).readFileSync(new URL('../js/eye-worker.js', import.meta.url), 'utf8'); ok('eye-worker بيستنى eyes.run (من غيره الرد بيطلع فاضي لما parts في الطلب)', /r = await eyes\.run\(m\)/.test(wsrc));
}
// ---------- 4ب: parts-worker.js نفسه في vm بـMediaPipe مزيّف (add ثم run): الملف بيتحمّل ويرد، والوش من غير keypoints ----------
{
  const { readFileSync } = await import('node:fs'), vm = await import('node:vm'), src = readFileSync(new URL('../js/eye/parts-worker.js', import.meta.url), 'utf8').replaceAll('await import(', 'await __imp(');
  const sent = [], made = [], det = name => ({ detect: () => name === 'hand' ? { landmarks: [[{ x: .1, y: .2 }, { x: .3, y: .4 }]], handedness: [[{ score: .99 }]] } : { detections: [{ boundingBox: { originX: 10, originY: 20, width: 30, height: 40 }, categories: [{ score: .8 }], get keypoints() { throw new Error('keypoints'); } }] }, close() { } });
  const mp = { FilesetResolver: { forVisionTasks: async () => ({}) }, FaceDetector: { createFromOptions: async (f, o) => { made.push(['face', o.baseOptions.delegate, o.canvas?.constructor?.name]); return det('face'); } }, HandLandmarker: { createFromOptions: async (f, o) => { made.push(['hand', o.minHandDetectionConfidence]); return det('hand'); } }, ObjectDetector: { createFromOptions: async () => det('big') } };
  const PM = await import('../js/eye/parts.js'), ctx = { __imp: async u => u.endsWith('vision_bundle.mjs') ? mp : PM, postMessage: m => sent.push(m), OffscreenCanvas: class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return { fillRect() { }, drawImage() { }, isContextLost: () => false }; } }, performance: { now: () => 0 }, console };
  vm.createContext(ctx); vm.runInContext(src, ctx); const send = async m => { const n = sent.length; await ctx.onmessage({ data: m }); for (let i = 0; i < 50 && sent.length === n; i++) await null; return sent.at(-1); };
  const a = await send({ t: 'add', id: 1, name: 'face', buf: new ArrayBuffer(4), lib: 'L', src: 'S', hmin: .5 }), h = await send({ t: 'add', id: 2, name: 'hand', buf: new ArrayBuffer(4), lib: 'L', src: 'S', hmin: .3 });
  ok('parts-worker بيتحمّل ويركّب الوش (المعالج الأول) والإيد بحد التركيب اللي اتبعت', a?.t === 'added' && a.r.ok && a.r.delegate === 'CPU' && h?.r?.ok && made.some(x => x[0] === 'hand' && x[1] === .3), [a, h, made]);
  const r = await send({ t: 'run', id: 3, jobs: [{ name: 'face', bmp: { width: 192, height: 192, close() { } } }, { name: 'hand', bmp: { width: 384, height: 384, close() { } } }, { name: 'big', bmp: { width: 448, height: 448, close() { } } }] });
  ok('run: الوش صندوق ودرجة (keypoints مابتتلمسش)، والإيد درجتها = حد التركيب، والمش متركّب null', r?.t === 'ran' && JSON.stringify(r.res[0].L) === '[[10,20,40,60,0.8]]' && JSON.stringify(r.res[1].L) === '[[38.4,76.8,115.2,153.6,0.3]]' && r.res[2] === null, r);
  const e = await send({ t: 'nope', id: 4 }); ok('رسالة مش معروفة: مفيش رد (ومفيش رمي)', e === r);
}
// ---------- 4ج: Parts (المضيف) ----------
{
  const PM = await import('../js/eye/parts.js'), p = new PM.Parts('x'); let made = 0; const OC = globalThis.OffscreenCanvas; globalThis.OffscreenCanvas = class extends OC { constructor(...a) { super(...a); made++; } };
  p.have.face = p.have.hand = true; p.spawn = () => ({}); p.ask = async () => ({ res: [{ L: [], ms: 1 }, { L: [], ms: 1 }, { L: [], ms: 1 }, { L: [], ms: 1 }], lost: [] }); const m = { sx: 0, sy: 0, w: 100, h: 100, vw: 1280, vh: 720 }, J = [{ name: 'face', m }, { name: 'face', m }, { name: 'hand', m }, { name: 'hand', m }];
  await p.run({}, J); await p.run({}, J); ok('كانفاس واحد لكل مقاس (مش كانفاس جديد لكل طلقة)', made === 2, made);
  p.ask = async () => { throw new Error('boom'); }; p.w = { terminate() { } }; for (let i = 0; i < 3; i++) await p.run({}, J); ok('رد err بيتحسب مهلة: 3 ورا بعض = الـworker التاني يتقفل', p.dead && p.stat.kill === 'parts late'); globalThis.OffscreenCanvas = OC;
  const b = PM.bodyOf([620, 340, 660, 390, .9], 'face', 1280, 720), f = 1280 / 2 / Math.tan(65 * Math.PI / 360); ok('المسافة من مقاس الوش (16 سم)', Math.abs(b.dist - .16 * f / 40) < .01, b.dist);
}
// ---------- 4د: التسخين مابيعدّش مهلات، والصناديق الأولى بتفضل ----------
{
  const { Models } = await import('../js/eye/models.js'), PM = await import('../js/eye/parts.js'); let slows = 0; const m = new Models({}); m.pm = PM; m.parts = { ok: true, ms: {}, slow: ok => { if (!ok) slows++; }, run: () => new Promise(r => setTimeout(() => r({ ms: {} }), 40)) };
  m.run = function (q) { if (q.parts) return Models.prototype.run.call(this, q); return q.box ? { box: q.box, boxes: [], map: bodyCut(q.box, aim, VW, VH), ms: {} } : { box: null, boxes: [{ x0: 1, y0: 1, x1: 9, y1: 9, score: .9 }], asked: 2, ms: {} }; };
  const Q = o => ({ bmp: {}, vw: VW, vh: VH, zoom: 1, pts: [{ x: 0, y: 0 }], r: 3, box: null, parts: { face: true, hand: true, ...o } });
  for (let i = 0; i < 4; i++) await m.run(Q({ warm: true })); ok('التسخين (مهلة 0) مابيندهش slow(): مابيقفلش الـworker التاني قبل أول طلقة', slows === 0, slows);
  m.parts.run = async () => ({ face: [[625, 335, 655, 375, .9]], ms: {} }); const r = await m.run(Q({})); ok('صندوق الوش المصطنع: الصناديق العادية وasked من السؤال الأول بتفضل', r.box?.by === 'face' && r.boxes.length === 1 && r.asked === 2 && r.box.dist > 1, r);
}
// ---------- 5: مفيش parts في اللي بيطلع برّه ----------
{
  const { readFileSync } = await import('node:fs'), net = readFileSync(new URL('../js/net.js', import.meta.url), 'utf8'), sh = readFileSync(new URL('../js/eye/sharp.js', import.meta.url), 'utf8');
  ok('net.js مابيعرفش parts ولا ext', !/\bparts\b|\bext\b|blaze|hand_landmarker/.test(net));
  ok('sharp.js: النتيجة اللي بتطلع (s.done) مافيهاش P.parts ولا P.ext', !/s\.done\([^)]*(parts|ext)/.test(sh) && !/done\(\{[^}]*\.\.\.P\b/.test(sh));
  const { Detector } = await import('../js/detect.js'), { Sharp } = await import('../js/eye/sharp.js'), FL = await import('../js/eye/flags.js'), d = new Detector({ videoWidth: VW, videoHeight: VH }), c = new Sharp(d); FL.eyeWant.face = true; EYE2.face = true; c.have.face = { ok: true, delegate: 'CPU', ms: 4.2 }; c.stat.parts = { face: 2, late: 1 }; c.stat.press = 3;
  const line = c.trial(); delete FL.eyeWant.face; EYE2.face = false; ok('سطر التجربة: موديل الوش وزمنه وعدد الطلقات بالدليل والمهلات، ومن غير صناديق ولا إحداثيات', /الأجزاء: face CPU 4مللي، اتحسبت بدليل وش 2 وإيد 0، اتأخر 1/.test(line) && !/\[/.test(line), line);
}
// ---------- 6: الصوت التالت (EYE2.tri) ----------
{
  const { judge: J, pointAt: PA, triPath, PIX: PX6 } = X, one = q => J(q, aim, [{ x: 0, y: 0 }], 3, [], () => null, null), M = [zero, fill(38), fill(64), fill(140), fill(255)];
  const fine = (s, m) => ({ map, sel: s, mul: m }), cases = []; for (const s of M) for (const m of M) for (const fs of [null, ...M]) for (const ex of [null, () => true]) cases.push({ s, m, fs, ex });
  const run = (c, tri, triWhy) => { const p = { ...plate(c.s, c.m), ...c.fs && { fine: fine(c.fs, c.fs) }, ...tri !== undefined && { tri, triWhy } }; return J(p, aim, [{ x: 0, y: 0 }], 3, [], () => null, c.ex); };
  const kind = h => h ? h.tri ? 'ask' : h.cover ? 'cover' : 'hit' : null;
  // 1) مقفول (tri undefined) = النهارده بالحرف: نفس الشبكة بالظبط
  let d1 = 0; for (const c of cases) { const a = run(c), b = run(c, undefined); if (kind(a) !== kind(b)) d1++; } ok(`tri مقفول = النهارده على ${cases.length} حالة`, d1 === 0, d1);
  // 2) مفتوح ومفيش تالت (false) = pp بالظبط: من غير zoom (fine) ومن غير aim (exp)، والـpair زي ما هو
  let d2 = 0, n2 = 0; for (const c of cases) { const a = kind(run(c, false)), b = kind(J(plate(c.s, c.m), aim, [{ x: 0, y: 0 }], 3, [], () => null, null)); if (a !== b) d2++; if (kind(run(c)) === 'hit' && a !== 'hit') n2++; }
  ok(`من غير تالت = pp بالظبط (${cases.length} حالة، ${n2} إصابة متسامحة اتشالت)`, d2 === 0 && n2 > 0, [d2, n2]);
  const p2 = { ...plate(fill(140), fill(90)), tri: false, triWhy: 'tri-late' }; EYE2.pair = true; const pairHit = one(p2); EYE2.pair = false; ok('من غير تالت: pair بيتحسب زي النهارده', kind(pairHit) === 'hit' && !p2.triLog?.why, [kind(pairHit), p2.triLog]);
  // 3) مفتوح ولسه ماتسألش: الإصابة الدقيقة مابتستناش، والمتسامحة 'ask' (وpointAt 'wait')
  const exact = { ...plate(fill(255), fill(255)), tri: null }; ok('إصابة دقيقة مع tri مفتوح: hit على طول ومن غير سؤال', kind(one(exact)) === 'hit' && PA(exact, aim.x, aim.y, 3, [], () => null) === 'hit');
  const tol = { ...plate(fill(64), fill(64)), fine: fine(fill(255), fill(255)), tri: null }; ok('متسامحة (zoom) مع tri مفتوح: ask، وpointAt = soft (العلامة ماتوعدش)', kind(one(tol)) === 'ask' && PA(tol, aim.x, aim.y, 3, [], () => null) === 'soft', [kind(one(tol))]);
  ok('triPath: zoom لما القصّة الصغيرة بس اللي قالت، وnull للدقيقة', triPath(tol, 'hit', aim.x, aim.y, 3, false, false, 0, X.disc(tol.mul, map, aim.x, aim.y, 3), tol.fine) === 'zoom' && triPath(exact, 'hit', aim.x, aim.y, 3, false, false, 0, 1, null) === null);
  // 4) التالت قال لأ = miss بسبب tri، وقال آه = hit
  const no = { ...tol, tri: new Uint8Array(CW * CW), triLog: undefined }; ok('التالت قال لأ (person 0): miss وسببه tri', one(no) === null && no.triLog.why === 'tri' && no.triLog.path === 'zoom', no.triLog);
  const yes = { ...tol, tri: fill(140), triLog: undefined }; ok('التالت ≥ min على قرص ثابت (A: .15° ≥ .4، اختيار المكتب): hit', PX6.tri.min === .4 && PX6.tri.r === .15 && kind(one(yes)) === 'hit' && yes.triLog.why === null && yes.triLog.v >= .4, yes.triLog);
  const ring = new Uint8Array(CW * CW); { const m = map, cx = (aim.x - m.sx) / m.k, cy = (aim.y - m.sy) / m.k; for (let j = 0; j < CW; j++) for (let i = 0; i < CW; i++) { const d = Math.hypot(i + .5 - cx, j + .5 - cy); if (d > 2.2 && d < 6) ring[j * CW + i] = 255; } }
  const rp = { ...tol, tri: ring, triLog: undefined }, rs = r => (rp.triLog = undefined, X.judge(rp, aim, [{ x: 0, y: 0 }], r, [], () => null)); ok('القرص ثابت مش r الطلقة: سلاح بـmagnet أكبر (r 3 أو 20) نفس قرار التالت (person حوالين النقطة بس = miss)', rs(3) === null && rs(20) === null && rp.triLog.why === 'tri');
  PX6.tri.r = 1.5; ok('--pix=tri.r أكبر: القرص بيوصل للحلقة = hit', kind(rs(3)) === 'hit'); PX6.tri.r = .15;
  PX6.tri.min = .6; const yes2 = { ...yes, triLog: undefined }; ok('PIX.tri.min .6 (--pix=tri.min): نفس الخريطة (.55) = miss', one(yes2) === null); PX6.tri.min = .4;
  PX6.tri.on = ['aim']; ok('PIX.tri.on من غير zoom: zoom بيتحسب من غير تالت', kind(one({ ...no, triLog: undefined })) === 'hit'); PX6.tri.on = ['pair', 'zoom', 'aim'];
  // 5) pointAt = judge مع tri (undefined/null/false/خريطة): ask ⇔ wait
  let d5 = 0; for (const c of cases) for (const T of [undefined, null, false, new Uint8Array(CW * CW), fill(200)]) { const p = { ...plate(c.s, c.m), ...c.fs && { fine: fine(c.fs, c.fs) }, ...T !== undefined && { tri: T } }, a = kind(J(p, aim, [{ x: 0, y: 0 }], 3, [], () => null, c.ex)), b = PA(p, aim.x, aim.y, 3, [], () => null, c.ex); if ((a === 'ask' ? 'soft' : a) !== b) d5++; } ok(`pointAt = judge مع tri على ${cases.length * 5} حالة (ask = soft، ومن غير tri مفيش soft)`, d5 === 0, d5);
  let soft0 = 0; for (const c of cases) { const p = { ...plate(c.s, c.m), ...c.fs && { fine: fine(c.fs, c.fs) } }; if (PA(p, aim.x, aim.y, 3, [], () => null, c.ex) === 'soft') soft0++; } ok('tri مقفول: pointAt مابترجّعش soft أبدًا', soft0 === 0);
  // الرشّ: رشّة pair مستنية التالت بتتحسب لو فيه رشّة دقيقة (زي pp)، وإلا سؤال
  { EYE2.pair = true; const S = fill(140), U = fill(90); for (let j = 0; j < CW; j++) for (let i = 0; i < CW; i++) { const x = map.sx + (i + .5) * map.k; if (x > aim.x + 15) { S[j * CW + i] = 255; U[j * CW + i] = 255; } } const sp = { ...plate(S, U), tri: null };
    const h = X.judge(sp, aim, [{ x: 0, y: 0 }, { x: 30, y: 0 }], 3, [], () => null); ok('رشّة دقيقة + رشّة pair مستنية: الاتنين بيتحسبوا من غير سؤال (hits 2)', h && !h.tri && h.hits === 2, h && [h.hits, h.tri]);
    const h1 = X.judge(sp, aim, [{ x: 0, y: 0 }], 3, [], () => null); ok('رشّة pair لوحدها: سؤال', h1?.tri === 'ask'); EYE2.pair = false; }
  // 6) Parts.seg: المهلة، والكاش مابيخدمش صندوق تاني (القصّة متشالة بـtid)
  const PM = await import('../js/eye/parts.js'), p = new PM.Parts('x'); p.have.tri = true; p.w = { terminate() { } }; p.spawn = () => p.w;
  const bm = () => ({ close() { this.closed = true; } }); p.kept = new Map([[7, bm()]]); p.ask = () => new Promise(ok => setTimeout(() => ok({ res: [{ L: new Uint8Array(4), ms: 3 }] }), 60));
  let r = await p.seg(7, 20); ok('رد التالت اتأخر عن المهلة: false وtri-late ومهلة متحسبة', r.tri === false && r.why === 'tri-late' && p.late === 1, r);
  p.kept.set(8, bm()); r = await p.seg(8, 200); ok('رد في وقته: الخريطة، والعدّاد بيتصفّر', r.tri instanceof Uint8Array && p.late === 0, r);
  r = await p.seg(8, 200); ok('نفس القصّة مابتتسألش مرتين، وtid تاني (صندوق/كادر تاني) مالوش خريطة: tri-off', r.tri === false && r.why === 'tri-off');
  const K = new Map(); p.kept = K; const OC = globalThis.OffscreenCanvas; globalThis.OffscreenCanvas = class extends OC { transferToImageBitmap() { return bm(); } };
  for (let i = 1; i <= 6; i++) p.keep(i, {}, { sx: 0, sy: 0, w: 300, h: 300, vw: 1280, vh: 720 }); ok('آخر 4 قصّات بس متشالة', [...K.keys()].join() === '3,4,5,6'); globalThis.OffscreenCanvas = OC;
  p.ask = () => Promise.reject(new Error('boom')); for (let i = 0; i < 3; i++) { p.kept.set(9, bm()); await p.seg(9, 200); } ok('رد err من التالت 3 مرات = الـworker بتاعه يتقفل', p.dead && p.stat.kill === 'parts late');
  // 7) out('tri'): قناة 15 بس، 0..255، بنفس مقاس القصّة حتى لو الماسك مقاسه تاني، والماسكات بتتقفل
  let closed = 0; const mk = v => ({ width: 2, height: 2, getAsFloat32Array: () => new Float32Array([v, v, v, v]), close: () => closed++ }), res = { confidenceMasks: Array.from({ length: 21 }, (_, i) => mk(i === 15 ? .5 : .9)), close: () => closed++ };
  const o = PM.out('tri', res, 4, 4); ok('out tri: person بس (128 من .5) على 4×4، وكل الماسكات اتقفلت', o.length === 16 && o.every(x => x === 128) && closed === 22, [o[0], closed]);
  // 8) models: tri مقفول = مفيش حاجة في الرد، والقصّة مابتتشالش
  const { Models } = await import('../js/eye/models.js'), m8 = new Models({}); m8.tp = { seg: async (id, w) => ({ tri: false, why: 'x' + id + w }) };
  ok('Models.run بـtriOf: من غير موديل tri-off، ومعاه بيسأل tp.seg بالمهلة', (await new Models({}).run({ triOf: 3 })).why === 'tri-off' && (await m8.run({ triOf: 3, wait: 9 })).why === 'x39');
  const src = (await import('node:fs')).readFileSync(new URL('../js/eye/sharp.js', import.meta.url), 'utf8'); ok('sharp: tri بيتبعت بس لو EYE2.tri، ودرجة full والموديل متركّب (والتسخين كمان)، وإلا 0 (= من غير تالت)', /\.\.\.EYE2\.tri && \{ tri: this\.tier === 'full' && this\.have\.tri \? 1 : 0, tid:/.test(src) && /if \(h\?\.tri === 'ask'\) return triAsk\(this, s, P\)/.test(src));
}
// ---------- 7: القياس (trilog وnear) ----------
{
  const src = (await import('node:fs')).readFileSync(new URL('../js/eye/sharp.js', import.meta.url), 'utf8'); ok('sharp: trilog (قياس بس) بيسأل التالت قبل الحكم على كل طلقة فيها صندوق', /if \(PIX\.trilog && P\.tri === null\) return triAsk\(this, s, P\)/.test(src) && X.PIX.trilog === 0);
  const { triAsk } = await import('../js/eye/tri.js'), P = { ...plate(fill(255), fill(255)), tri: null, tid: 5 }, calls = [], cue = { stat: {}, det: { ask: async m => (calls.push(m), { tri: fill(200), why: null, ms: 4 }) }, settle: (s, q) => calls.push(X.judge(q, aim, s.pts, s.r, [], () => null)) };
  await triAsk(cue, { o: { x: 0, y: 0 }, pts: [{ x: 0, y: 0 }], r: 3 }, P); ok('triAsk: بيسأل بـtriOf، وبيسجّل قيمة التالت على النقطة (at) حتى للإصابة الدقيقة، ويعيد settle', calls[0].triOf === 5 && P.triLog.at === .78 && P.ext.tri === P.triLog && calls[1]?.hits === 1 && cue.stat.tri.ask === 1, [P.triLog, calls[0]]);
  const q = plate(fill(38), fill(38), { face: [[625, 345, 655, 380, .9]] }); X.judge(q, aim, [{ x: 0, y: 0 }], 3, [{ o: { m: map, torso: 10, dist: 4, box: [-1e4, -1e4, 1e4, 1e4] }, x: 0, y: 0 }], () => null); ok('judge بيسجّل near للدليل (هيكل على النقطة، جنب صندوقه، كام واحد) لـfpeople offline', JSON.stringify(q.parts.near) === '[0,1,1]', q.parts.near);
}
// ---------- 8: السلسلة كلها: Models.run (tid) ← P ← triAsk ← det.ask ← Models.run(triOf) ← Parts.seg ----------
{
  const { Models } = await import('../js/eye/models.js'), PM = await import('../js/eye/parts.js'), { triAsk } = await import('../js/eye/tri.js');
  const OC = globalThis.OffscreenCanvas; globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return new Proxy({}, { get: (t, k) => k in t ? t[k] : () => ({ data: [] }), set: (t, k, v) => (t[k] = v, true) }); } transferToImageBitmap() { return { close() { this.closed = 1; } }; } };
  const m = new Models({}); m.core = { paint() { }, read() { }, luma: 120, c: {}, px: null, find: () => [] }; m.seg = () => ({ sel: fill(140), mul: fill(90) });
  const tp = new PM.Parts('x'); tp.have.tri = true; tp.buf = { tri: new ArrayBuffer(4) }; tp.w = { terminate() { } }; tp.spawn = () => tp.w; let asked = 0; tp.ask = async (q, move) => { asked++; return { res: [{ L: fill(200), ms: 4 }] }; }; m.tp = tp;
  const r = m.run({ bmp: {}, vw: VW, vh: VH, zoom: 1, pts: [{ x: 0, y: 0 }], r: 3, box, mul: false, pose: false, tri: 1, tid: 42 });
  ok('Models.run: tid بيرجع في الرد، والقصّة متشالة بيه، وtri = null (لسه ماتسألش)', r.tid === 42 && r.tri === null && tp.kept.has(42), [r.tid, r.tri]);
  const P = { ...r, at: 0, vw: VW, vh: VH }, det = { ask: async q => { const o = await m.run(q); return { t: 'sharp', ...o }; } }, seen = [], done = [];
  const cue = { stat: {}, det, settle: (s, q) => { const h = X.judge(q, aim, s.pts, s.r, [], () => null); seen.push([s.k, h ? (h.tri ? 'ask' : 'hit') : null]); } };
  P.fine = { map, sel: fill(255), mul: fill(255) };   // متسامحة: zoom بس
  const s1 = { k: 1, o: { x: 0, y: 0 }, pts: [{ x: 0, y: 0 }], r: 3, done: v => done.push([1, v]) }, s2 = { ...s1, k: 2, done: v => done.push([2, v]) };
  ok('الحكم الأول على الـplate: متسامحة = ask', X.judge(P, aim, s1.pts, 3, [], () => null)?.tri === 'ask');
  await Promise.all([triAsk(cue, s1, P), triAsk(cue, s2, P)]);
  ok('طلقتين على نفس الـplate: سؤال واحد للتالت (triOf = tid)، والاتنين اتحكموا بنفس الخريطة (hit)', asked === 1 && cue.stat.tri.ask === 1 && P.tri instanceof Uint8Array && JSON.stringify(seen) === '[[1,"hit"],[2,"hit"]]' && P.ext.tri.v === .78 && P.ext.tri.why === null && P.ext.tri.p15 === .78 && P.ext.tri.p25 === .78, [asked, seen, P.ext.tri]);
  const P2 = { ...P, tri: null, triP: null, tid: 77 }, bad2 = { ...cue, settle: () => { throw new Error('x'); } }; await triAsk(bad2, s1, P2); ok('settle رمى بعد الرد: done(null) (الطلقة مابتتعلّقش)، وtid مالوش قصّة = tri-off', done.at(-1)?.[1] === null && P2.triWhy === 'tri-off', [done, P2.triWhy]);
  tp.keep(5, {}, { sx: 0, sy: 0, w: 300, h: 300, vw: VW, vh: VH }); const kb = tp.kept.get(5); tp.kill('test'); ok('kill بيقفل القصّات المتشالة', kb.closed === 1 && tp.kept.size === 0);
  const t2 = new PM.Parts('x'); let adds = 0; t2.ask = async q => (adds++, { r: { name: 'tri', ok: true, delegate: 'CPU', ms: 1 } }); t2.spawn = () => ({}); PIX.tri.nap = 30;
  const WK = globalThis.Worker; globalThis.Worker ||= class { }; await t2.add('tri', new ArrayBuffer(8)); ok('add tri: متركّب، والنسخة متشالة', t2.have.tri === true && adds === 1 && t2.buf.tri.byteLength === 8); t2.w = { terminate() { t2.term = 1; } }; t2.keep(1, {}, { sx: 0, sy: 0, w: 300, h: 300, vw: VW, vh: VH }); await new Promise(r => setTimeout(r, 60));   // السكون بيبدأ من add (وبعدين من كل سؤال)
  ok('سكون nap: الـworker التاني بيتقفل والقصّات بتتقفل والتالت مش متاح (pp)', t2.term === 1 && !t2.have.tri && t2.napped && t2.kept.size === 0 && !t2.ok);
  t2.wake(); await t2.waking; ok('wake: بيتركّب تاني من النسخة المتشالة', adds === 2 && t2.have.tri && !t2.napped); clearTimeout(t2.napT); PIX.tri.nap = 30000; if (!WK) delete globalThis.Worker; globalThis.OffscreenCanvas = OC;
  const t3 = new PM.Parts('x'); t3.spawn = () => ({}); t3.ask = async () => ({ r: { name: 'tri', ok: true, delegate: 'CPU', ms: 250 } }); globalThis.Worker ||= class { }; const OC3 = globalThis.OffscreenCanvas; globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return new Proxy({}, { get: (t, k) => k in t ? t[k] : () => ({ data: [] }), set: (t, k, v) => (t[k] = v, true) }); } transferToImageBitmap() { return { close() { } }; } }; const a3 = await t3.add('tri', new ArrayBuffer(4)); globalThis.OffscreenCanvas = OC3; ok('بوابة الزمن: اختبار تركيب فوق PIX.tri.max (110) = مايتفتحش (pp ساكت)', !a3.ok && !t3.have.tri && /بطيء/.test(a3.why), a3); if (!WK) delete globalThis.Worker;
  { const t4 = new PM.Parts('x'); let term = 0; t4.w = { terminate() { term++; } }; t4.spawn = () => t4.w; t4.ask = async () => ({ r: { name: 'tri', ok: true, delegate: 'CPU', ms: 250 } }); globalThis.Worker ||= class { }; const OC4 = globalThis.OffscreenCanvas; globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return new Proxy({}, { get: (t, k) => k in t ? t[k] : () => ({ data: [] }), set: (t, k, v) => (t[k] = v, true) }); } transferToImageBitmap() { return { close() { } }; } };
    await t4.add('tri', new ArrayBuffer(4)); ok('تالت مرفوض (بطيء): الـworker التاني اتقفل والنسخة اتحررت', term === 1 && t4.w === null && !t4.buf?.tri, [term, !!t4.buf?.tri]);
    { const t9 = new PM.Parts('x'); let c9 = 0; t9.kept = new Map([[1, { close: () => c9++ }], [2, { close: () => c9++ }]]); t9.w = { terminate() { } }; t9.buf = { tri: new ArrayBuffer(4) }; t9.drop(); ok('drop بيقفل القصّات المتشالة (wake فشل مثلًا)', c9 === 2 && t9.kept.size === 0 && t9.buf.tri === null, c9); }
    const t5 = new PM.Parts('x'); let n5 = 0; t5.w = { terminate() { } }; t5.spawn = () => t5.w; t5.ask = async () => (n5++, { r: { name: 'tri', ok: true, delegate: 'CPU', ms: 5 } }); await t5.add('tri', new ArrayBuffer(4)); t5.napped = true; t5.have.tri = false;
    t5.wake(); await t5.waking; ok('wake بيعيد عدّاد السكون (rest) بعد ما يصحى', !!t5.napT && n5 === 2, [n5, !!t5.napT]); clearTimeout(t5.napT); globalThis.OffscreenCanvas = OC4; if (!WK) delete globalThis.Worker; }
  // 9) plate التسخين بيشيل قصّة واحدة (مع fast أغلب الطلقات بتتحكم على plate تسخين): الطلقة المتسامحة بتسأل لحظة الضغطة، والدقيقة لأ
  { const OC5 = globalThis.OffscreenCanvas; globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return new Proxy({}, { get: (t, k) => k in t ? t[k] : () => ({ data: [] }), set: (t, k, v) => (t[k] = v, true) }); } transferToImageBitmap() { return { closed: 0, close() { this.closed++; } }; } };
    const t6 = new PM.Parts('x'); t6.have.tri = true; t6.buf = { tri: new ArrayBuffer(4) }; const M0 = { sx: 0, sy: 0, w: 300, h: 300, vw: VW, vh: VH };
    t6.keep(1, {}, M0, 1); const w1 = t6.kept.get(1); t6.keep(2, {}, M0); t6.keep(3, {}, M0, 1);
    ok('قصّة تسخين واحدة بس: التسخين الجديد بيقفل اللي قبله، والقصّات العادية فاضلة', w1.closed === 1 && !t6.kept.has(1) && t6.kept.has(2) && t6.kept.has(3), [...t6.kept.keys()]);
    ok('keep (تسخين أو لأ) مابيعيدش عدّاد السكون: السكون = 30 ث من غير سؤال', !t6.napT);
    t6.napped = true; t6.have.tri = false; let wk = 0; t6.wake = () => wk++; const s6 = await t6.seg(3); ok('سؤال والتالت نايم: بيصحّيه، والطلقة دي pp (tri-off)، والقصّة اتقفلت', wk === 1 && s6.tri === false && s6.why === 'tri-off' && !t6.kept.has(3), [wk, s6]);
    const m2 = new Models({}); const kk = []; m2.tp = { live: true, keep: (id, b, m, w) => kk.push([id, w]) }; m2.core = { paint() { }, read() { }, luma: 120, c: {}, px: null, find: () => [] }; m2.seg = () => ({ sel: fill(140), mul: fill(90) });
    const q0 = { bmp: {}, vw: VW, vh: VH, zoom: 1, pts: [{ x: 0, y: 0 }], r: 3, box, mul: false, pose: false }; const rw = m2.run({ ...q0, tri: 1, tid: 1, twarm: 1 }), rr = m2.run({ ...q0, tri: 1, tid: 2, twarm: 0 }), r0 = m2.run({ ...q0 });
    ok('Models.run: plate التسخين بيشيل قصّة (warm 1) وtri = null زي العادي؛ والمفتاح مقفول = مفيش tid ولا قصّة', rw.tri === null && rr.tri === null && JSON.stringify(kk) === '[[1,1],[2,0]]' && !('tid' in r0) && !('tri' in r0), [kk, rw.tri, r0.tid]);
    m2.tp = { live: false, keep: () => kk.push('x') }; const rn = m2.run({ ...q0, tri: 1, tid: 3, twarm: 1 }); ok('التالت مرفوض نهائي (مش live): مفيش قصّة وtri-off', rn.tri === false && rn.triWhy === 'tri-off' && kk.length === 2);
    // السلسلة على plate تسخين
    const tp7 = new PM.Parts('x'); tp7.have.tri = true; tp7.buf = { tri: new ArrayBuffer(4) }; tp7.w = { terminate() { } }; let a7 = 0, L7 = fill(200); tp7.ask = async () => (a7++, { res: [{ L: L7, ms: 4 }] });
    const m7 = new Models({}); m7.core = m2.core; m7.seg = () => ({ sel: fill(140), mul: fill(90) }); m7.tp = tp7; const det7 = { ask: async q => ({ t: 'sharp', ...await m7.run(q) }) };
    const mk = (tid, warm) => ({ ...m7.run({ ...q0, tri: 1, tid, twarm: warm }), at: 0, vw: VW, vh: VH, warm: !!warm });
    const seen7 = []; const cue7 = { stat: {}, det: det7, settle: (s, q) => { const h = X.judge(q, aim, s.pts, s.r, [], () => null); seen7.push(h ? (h.tri ? 'ask' : 'hit') : null); s.done(h); } };
    const sh = () => ({ o: { x: 0, y: 0 }, pts: [{ x: 0, y: 0 }], r: 3, done() { } });
    const PW = mk(11, 1); PW.fine = { map, sel: fill(255), mul: fill(255) }; const j0 = X.judge(PW, aim, [{ x: 0, y: 0 }], 3, [], () => null); ok('طلقة متسامحة على plate تسخين: بتسأل (ask)', j0?.tri === 'ask');
    await triAsk(cue7, sh(), PW); ok('… وبتتقبل بالتالت (v .78) وتتعدّ «تسخين»', a7 === 1 && seen7.at(-1) === 'hit' && PW.ext.tri.v === .78 && PW.ext.tri.warm === 1 && cue7.stat.tri.warm === 1, [a7, seen7, PW.ext?.tri, cue7.stat.tri]);
    L7 = fill(20); const PW2 = mk(12, 1); PW2.fine = PW.fine; await triAsk(cue7, sh(), PW2); ok('… وبتترفض لو التالت مش شايف شخص (why tri)', seen7.at(-1) === null && PW2.ext.tri.why === 'tri' && cue7.stat.tri.no === 1, [seen7, PW2.ext?.tri]);
    const PE = mk(13, 1); PE.sel = fill(255); PE.mul = fill(255); const je = X.judge(PE, aim, [{ x: 0, y: 0 }], 3, [], () => null); ok('طلقة دقيقة على plate تسخين: hit من غير سؤال ولا تأخير', je && !je.tri && a7 === 2, [je?.tri, a7]);
    globalThis.OffscreenCanvas = OC5; }
  // نايم / قصّة راحت: tri-off بسبب معروف، بيتعدّ لوحده
  { const OC6 = globalThis.OffscreenCanvas; globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return new Proxy({}, { get: (t, k) => k in t ? t[k] : () => ({ data: [] }), set: (t, k, v) => (t[k] = v, true) }); } transferToImageBitmap() { return { close() { } }; } };
    const t8 = new PM.Parts('x'); t8.have.tri = true; t8.buf = { tri: new ArrayBuffer(4) }; t8.wake = () => { }; const M0 = { sx: 0, sy: 0, w: 300, h: 300, vw: VW, vh: VH };
    t8.keep(1, {}, M0, 1); t8.keep(2, {}, M0, 1); const g = await t8.seg(1); t8.keep(3, {}, M0); t8.napped = true; t8.have.tri = false; const n = await t8.seg(3);
    ok('seg: قصّة اتقفلت = off gone، ونايم = off nap (الاتنين tri-off)', g.why === 'tri-off' && g.off === 'gone' && n.why === 'tri-off' && n.off === 'nap', [g, n]);
    const T3 = await import('../js/eye/tri.js'); let rr = { tri: false, why: 'tri-off', off: 'nap' }; const cue8 = { stat: {}, det: { ask: async () => rr }, settle: (s, q) => { X.judge(q, aim, s.pts, s.r, [], () => null); } }, sh = () => ({ o: { x: 0, y: 0 }, pts: [{ x: 0, y: 0 }], r: 3, done() { } });
    const mkP = () => ({ ...plate(fill(140), fill(90)), tri: null, fine: { map, sel: fill(255), mul: fill(255) }, vw: VW, vh: VH, tid: 9 });
    await T3.triAsk(cue8, sh(), mkP()); rr = { tri: false, why: 'tri-off', off: 'gone' }; await T3.triAsk(cue8, sh(), mkP());
    ok('triAsk بيعدّ نايم وقصّة راحت، وtriLine بيكتبهم', cue8.stat.tri.nap === 1 && cue8.stat.tri.gone === 1 && cue8.stat.tri.off === 2 && /نايم 1/.test(T3.triLine(cue8.stat.tri)) && /قصّة راحت 1/.test(T3.triLine(cue8.stat.tri)), cue8.stat.tri);
    globalThis.OffscreenCanvas = OC6; }
  // المفتاح مقفول: رسالة الطلب للـworker = 1cf9bcb بالحرف (deepEqual)، والمفتوح بيزوّد tri/tid/twarm بس
  { /* طلب sharp للـworker في 1cf9bcb متجمّد هنا (snapshot) عشان الاختبار يمسك في CI (clone سطحي) والأرشيف من غير git */
    const old = String.raw`d.ask({ t: 'sharp', bmp, vw: j.vw, vh: j.vh, zoom: j.zoom, pts: j.pts, r: j.r, box: j.box, mul, pose: !j.warm && !(j.cheap && (j.box?.fast || j.mates)), ask: j.ask, max: PIX.max, smear: j.smear, v: V, ...EYE2.part && { low: PIX.low, ...PIX.tight && { tight: true } }, ...EYE2.zoom && { fine: [PIX.zoom, PIX.zoomIf] }, ...EYE2.who && { who: true }, ...(EYE2.face || EYE2.hand || EYE2.big) && { parts: { face: !!(EYE2.face && this.have.face), hand: !!(EYE2.hand && this.have.hand && this.tier === 'full'), big: !!(EYE2.big && this.have.big && this.tier === 'full' && !j.pre && !j.warm),   /* الخفيف: الوش بس */ warm: !!j.warm } }, ...EYE2.tri && { tri: this.tier === 'full' && this.have.tri && !j.warm ? 1 : 0, tid: this.tid = (this.tid || 0) + 1, twarm: j.warm ? 1 : 0 } })`;
    const now = (await import('node:fs')).readFileSync(new URL('../js/eye/sharp.js', import.meta.url), 'utf8');
    const lit = src => { const i = src.indexOf("d.ask({ t: 'sharp'") + 6; let d = 0, k = i; for (; k < src.length; k++) { const c = src[k]; if (c === '{') d++; else if (c === '}' && --d === 0) break; } return src.slice(i, k + 1); };
    const mk = src => new Function('bmp', 'j', 'mul', 'V', 'PIX', 'EYE2', 'return ' + lit(src)), F = EYE2; const run = (src, j, fl) => { const keep = { ...F }; Object.assign(F, fl); const self = { tier: 'full', have: { face: 1, hand: 1, big: 1, tri: 1 }, tid: 0 }; const r = mk(src).call(self, 'B', j, true, 1, PIX, F); for (const k in F) delete F[k]; Object.assign(F, keep); return JSON.stringify(r); };
    const J = [{ vw: 1280, vh: 720, zoom: 1, pts: [{ x: 0, y: 0 }], r: 3, box: { x0: 1 }, warm: true, ask: 1, smear: 0 }, { vw: 1280, vh: 720, zoom: 2, pts: [], r: 2, box: null, warm: false, cheap: true }];
    const FL = [{ tri: false }, { tri: false, part: true, zoom: true, who: true, face: true, hand: true, big: true }];
    const same = !!old && J.every(j => FL.every(fl => run(old, j, fl) === run(now, j, fl)));
    const on = old && JSON.parse(run(now, J[0], { tri: true })), base = old && JSON.parse(run(old, J[0], { tri: true }));
    ok('المفتاح مقفول: الطلب للـworker مساوي بالحرف لـ1cf9bcb (snapshot، deepEqual على 4 تركيبات)', same);
    ok('المفتوح: التسخين بقى tri 1 (كان 0)، وtid وtwarm زي ما هم', on && on.tri === 1 && base.tri === 0 && on.twarm === 1 && JSON.stringify({ ...on, tri: 0 }) === JSON.stringify(base), [on?.tri, base?.tri]); }
  { const ssrc = (await import('node:fs')).readFileSync(new URL('../js/eye/sharp.js', import.meta.url), 'utf8'); ok('sharp: التسخين بيطلب التالت (مفيش !j.warm)، وtwarm في الطلب، وكله جوه EYE2.tri', /\.\.\.EYE2\.tri && \{ tri: this\.tier === 'full' && this\.have\.tri \? 1 : 0, tid: [^}]*twarm: j\.warm \? 1 : 0 \}/.test(ssrc) && !/triWarm/.test(ssrc)); }
  { const T2 = await import('../js/eye/tri.js'); ok('triLine فيه التسخين', /تسخين 3/.test(T2.triLine({ ask: 1, yes: 1, no: 0, late: 0, off: 0, warm: 3, ms: [5] }))); }
  const tsrc = (await import('node:fs')).readFileSync(new URL('../js/eye/tri.js', import.meta.url), 'utf8'), wsrc2 = (await import('node:fs')).readFileSync(new URL('../js/eye/parts-worker.js', import.meta.url), 'utf8'); ok('مهلة الصفحة wait + 40 (150 من لحظة السؤال)، والتالت بالـcallback، والعروسة بشرط الركنين', /PIX\.tri\.wait \+ 40/.test(tsrc) && PIX.tri.wait + 40 === 150 && /m\.segment\(img, r =>/.test(wsrc2) && /< 64 && L\[/.test(wsrc2));
  let cl = 0; const res4 = { confidenceMasks: Array.from({ length: 21 }, () => ({ width: 1, height: 1, getAsFloat32Array: () => new Float32Array([1]), close: () => cl++ })), close: () => cl++ }; PM.out('tri', res4, 2, 2, 1, false); ok('out tri بالـcallback (own false): مابيقفلش حاجة (MediaPipe بيقفل)', cl === 0);
}
// ---------- 10: الصندوق الضعيف (هـ7ب، box.low) محتاج الماسك الصغير ≥ PIX.lowNeed عند النقطة (ستارة مافيش وراها حاجة باينة: الكبير بيتخيّل شخص) ----------
{
  const { PIX: PL } = await import('../js/eye/pix.js'), pp0 = EYE2.part, low = { ...box, low: true, score: .15 }, pl = (b, s, m) => ({ ...plate(fill(s), fill(m)), box: b, boxes: [] }), J = q => judge(q, aim, [{ x: 0, y: 0 }], 3, [], () => null);
  EYE2.part = true;
  ok('PIX.lowNeed = .5 (= PIX.yes)', PL.lowNeed === .5 && PL.lowNeed === PL.yes);
  const a = pl(low, 102, 255); ok('صندوق ضعيف + الصغير .4 والكبير 1 (both/lone) = miss، والسبب low:nomask', J(a) === null && a.lowLog?.why === 'low:nomask' && a.lowLog.n === 1, a.lowLog);
  const b = pl(low, 140, 255); ok('صندوق ضعيف + الصغير .55 = hit زي الأول', !!J(b) && !b.lowLog);
  const c = pl(box, 102, 255); ok('صندوق عادي + الصغير .4 = hit (مفيش تغيير)', !!J(c) && !c.lowLog);
  const pz = pl(low, 102, 140), hz = judge(pz, aim, [{ x: 0, y: 0 }], 3, [{ o: { m: map, torso: 100, box: [0, 0, CW, CW], dist: 3 }, x: 0, y: 0 }], () => 'body'); ok('صندوق ضعيف + هيكل على النقطة والكبير .55 (سطر pose) والصغير .4 = miss', hz === null && pz.lowLog?.why === 'low:nomask', hz);
  { let eq = true; for (const sv of [40, 102, 127, 128, 200]) for (const mv of [102, 140, 230, 255]) for (const bx of [low, box]) { const q = pl(bx, sv, mv), h = J({ ...q }), pa = X.pointAt(q, aim.x, aim.y, 3, [], () => null); if ((h ? 'hit' : null) !== (pa === 'hit' ? 'hit' : pa === 'cover' ? null : pa)) eq = false; } ok('pointAt (وعد العلامة) = judge مع قاعدة الصندوق الضعيف (40 حالة)', eq && X.pointAt(pl(low, 102, 255), aim.x, aim.y, 3, [], () => null) === null); }
  PL.lowNeed = 0; const d = pl(low, 102, 255); ok('lowNeed 0 = القاعدة مقفولة (hit)', !!J(d) && !d.lowLog); PL.lowNeed = .5;
  // zoom: sel = max(sel, fine.sel) على النقطة
  { const f6 = pl(low, 77, 255), f3 = pl(low, 77, 255); f6.fine = { map, sel: fill(153), mul: fill(255) }; f3.fine = { map, sel: fill(77), mul: fill(255) }; ok('ضعيف + zoom: sel .3 وfine.sel .6 = hit (مقصود)، و.3/.3 = miss', !!J(f6) && J(f3) === null && !f6.lowLog && f3.lowLog?.n === 1); }
  // hot0 (العلامة من غير EYE2.hold، المسار القديم) = judge على الصندوق الضعيف: مفيش وعد يترفض
  { const { Detector } = await import('../js/detect.js'), { Sharp } = await import('../js/eye/sharp.js'), hold0 = EYE2.hold, fast0 = EYE2.fast; EYE2.hold = false; EYE2.fast = true;
    const d = new Detector({ videoWidth: VW, videoHeight: VH }), c = new Sharp(d); Object.defineProperty(c, 'on', { get: () => true }); c.offInto = () => ({ x: 0, y: 0 }); c.env = () => ({ luma: 150, spd: 0, sm: 0, ang: 0 }); c.anyBox = () => true; c.steady = () => true; d.odd = () => false;
    let eq = true; const rows = [];
    for (const [bx, sv, mv] of [[low, 102, 255], [low, 140, 255], [box, 102, 255], [low, 102, 0], [low, 200, 200]]) { const q = { ...pl(bx, sv, mv), at: performance.now() }; c.plate = q; const hv = c.hot0(), jv = !!J({ ...q }); rows.push([bx.low ? 'low' : 'box', sv, mv, hv, jv]); if (hv !== jv) eq = false; }
    ok('hot0 (hold مقفول، fast+part) = judge على الصندوق الضعيف والعادي (العلامة ماتوعدش على اللي هيترفض)', eq, rows); EYE2.part = false; c.plate = { ...pl(low, 102, 255), at: performance.now() }; ok('hot0 والـpart مقفول: الأصل بالحرف (ضعيف + .4 = وعد زي الجذع)', c.hot0() === true); EYE2.part = true; EYE2.hold = hold0; EYE2.fast = fast0; }
  EYE2.part = false; let same = true; for (const sv of [0, 40, 76, 102, 127, 128, 140, 200, 255]) for (const mv of [0, 40, 76, 102, 128, 180, 230, 255]) for (const bx of [low, box]) { const q1 = pl(bx, sv, mv), q2 = pl(bx, sv, mv); const r1 = JSON.stringify(J(q1)); PL.lowNeed = 0; const r2 = JSON.stringify(J(q2)); PL.lowNeed = .5; if (r1 !== r2 || q1.lowLog) same = false; }
  ok('EYE2.part مقفول: judge بالقاعدة = judge من غيرها بالحرف (144 حالة، ضعيف وعادي)', same);
  EYE2.part = pp0;
  const ssrc = (await import('node:fs')).readFileSync(new URL('../js/eye/sharp.js', import.meta.url), 'utf8'); ok('sharp: بيعدّ رفض الصندوق الضعيف (stat.lowno) ويكتبه في السطر', /stat\.lowno/.test(ssrc) && /ضعيف من غير ماسك/.test(ssrc));
}
console.log(bad ? `${bad} FAIL` : 'كله تمام'); process.exit(bad ? 1 : 0);
