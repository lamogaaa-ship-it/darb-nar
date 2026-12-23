// مفاتيح العين الجديدة مقفولة = نفس p8/int (s10): node tests/eyekeys.mjs
// 1) الافتراضي: fast وwho وaim وpart مقفولين  2) الكاشف بيتركّب بنفس الحد (0.2) لما part مقفول، والحد الأقل بس لما يتفتح
// 3) Models.run: من غير q.low الكشف الضعيف مالوش أي أثر (نفس النتيجة بالحرف لو الكاشف رجّعه أو لأ)، ومع q.low بيبقى صندوق low
// 4) sharp: رسايل الـworker مافيهاش low والصندوق الضعيف مابيبقاش مكان، و(5) حد السرعة الزاوية mvMax مالوش أثر لما fast مقفول
// محاكاة بكاشف مزيّف: بتثبت التوصيل والمقفول، مش الدقة (الدقة من tests/hit.mjs game وtests/whostatic.mjs).
import { readFileSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname; let bad = 0; const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
globalThis.OffscreenCanvas ||= class { constructor(w, h) { this.width = w; this.height = h; } getContext(k) { return k === 'webgl2' ? null : { drawImage() { }, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }; } };
const { EYE2, EYE_CODE, EYE_PRIVATE = [] } = await import('../js/eye/flags.js'), PV = k => EYE_PRIVATE.includes(k);   /* EYE_PRIVATE: مفتوحة افتراضي برّه الماتش العام، فالقيمة الوقت ده = موجودة في القايمة */
ok('المفاتيح الجديدة مقفولة في المستودع (قيمة الكود = الماتش العام)، وEYE_PRIVATE بس مفتوحة برّه العام', !EYE_CODE.fast && !EYE_CODE.who && !EYE_CODE.aim && !EYE_CODE.part && EYE2.fast === PV('fast') && EYE2.part === PV('part') && !EYE2.who && !EYE2.aim, { fast: EYE2.fast, who: EYE2.who, aim: EYE2.aim, part: EYE2.part });

// 2) حد الكاشف وقت التركيب
const V = await import('../vendor/mediapipe/vision_bundle.mjs'), { Models, HI, LO } = await import('../js/eye/models.js'), { PIX } = await import('../js/eye/pixel.js');
const seen = []; V.ObjectDetector.createFromOptions = async (f, o) => { seen.push(o.scoreThreshold); return { close() { }, detect: () => ({ detections: [] }) }; };
const M = new Models({ info: {}, gl: null }); M.files = {}; M.test = async () => ({ ok: true, ms: 1 });
await M.add('det', new ArrayBuffer(8)); await M.add('det', new ArrayBuffer(8), undefined); await M.add('det', new ArrayBuffer(8), PIX.low);
ok('part مقفول: الكاشف بنفس حد p8/int (0.2)', seen[0] === .2 && seen[1] === .2 && HI === .2, seen);
ok('part مفتوح: الكاشف بالحد الأقل (PIX.low، مش أقل من LO)', seen[2] === Math.max(LO, PIX.low) && seen[2] < HI, seen);

// 3) Models.run بكاشف مزيّف: صندوق قوي بعيد عن العلامة + كشف ضعيف على العلامة
const VW = 1280, VH = 720, det = (L) => ({ detect: () => ({ detections: L.map(([x, y, w, h, s]) => ({ boundingBox: { originX: x, originY: y, width: w, height: h }, categories: [{ score: s }] })) }) });
const core = { info: {}, gl: null, luma: 120, px: new Uint8ClampedArray(4), c: {}, paint() { }, read() { }, find: () => [] };
const R = new Models(core); R.sel = {}; R.seg = () => ({ sel: new Uint8Array(4) });
const run = (L, q = {}) => { R.det = det(L); const o = R.run({ bmp: {}, vw: VW, vh: VH, zoom: 1, pts: [{ x: 0, y: 0 }], r: 4, box: null, mul: false, pose: false, ask: 0, max: PIX.max, smear: 0, ...q }); delete o.ms; return o; };
const strong = [10, 10, 40, 80, .8], weak = [140, 100, 40, 120, .12];   // ASK=320: الضعيف في النص (العلامة)، القوي في الركن
const a = run([strong]), b = run([strong, weak]), c = run([strong, weak], { low: PIX.low });
ok('من غير low: كشف ضعيف زيادة مايغيّرش النتيجة بالحرف', JSON.stringify(a) === JSON.stringify(b) && a.box === null, { a: a.box, b: b.box });
ok('من غير low: الضعيف مابيدخلش في boxes', b.boxes.length === 1 && b.boxes[0].score === .8);
ok('مع low: الضعيف على العلامة بيبقى صندوق low', c.box?.low === true && c.box.score === .12 && c.boxes.length === 1, c.box);
const d = run([weak.slice(0, 4).concat(.03)], { low: PIX.low });
ok('مع low: أضعف من PIX.low مابيتقبلش', d.box === null);
const e = run([[140, 100, 40, 120, .5], weak], { low: PIX.low });
ok('مع low: لو فيه صندوق عادي على العلامة، هو اللي بيتاخد', e.box && !e.box.low && e.box.score === .5);

// 4 و5) sharp.js: التوصيل كله ورا EYE2.part وEYE2.fast
const S = readFileSync(root + 'js/eye/sharp.js', 'utf8');
ok('رسايل الـworker: low ورا EYE2.part بس', (S.match(/low: PIX\.low/g) || []).length === 2 && (S.match(/\.\.\.EYE2\.part && \{ low: PIX\.low[ },]/g) || []).length === 2 && S.includes('...EYE2.part && { low: PIX.low, ...PIX.tight && { tight: true } }'));   // tight (s16) جوه نفس الشرط
ok('هـ7 مابيشتغلش على الصندوق الضعيف', S.includes("(EYE2.who || EYE2.aim || d.aimMode === 'loose') && !P.box.low ? expect(P, d) : null"));
ok('mvMax جوه شرط EYE2.fast && SHARP.mv بس', (S.match(/e\.spd >= F\.move && !\(EYE2\.fast && SHARP\.mv && e\.ang < SHARP\.mvMax\)/g) || []).length === 2 && (S.match(/e\.ang </g) || []).length === 2);
ok('part مقفول: الرجوع لـ0.8 لما مفيش صندوق زي ما هو، وbare ورا EYE2.part بس', S.includes("F.box && !box && (!EYE2.part || (pre = this.asked(t, f))?.none) ? 'box' : null") && S.includes('if (EYE2.part && SHARP.pre && !close') && S.includes('...EYE2.part && !box && { bare: true }') && S.includes("if (!P.box) return s.bare ? this.give(s, s.old, 'old') : this.none(s, P);"));
const { Sharp, SHARP } = await import('../js/eye/sharp.js');
const env = (spd, sm) => { const o = Sharp.prototype.env.call({ det: { v: { videoWidth: VW, videoHeight: VH }, at: -1e9, tracks: [], luma: 100, drift: () => null } , smear: () => sm }, 0); return o; };
const e0 = env(0, 0); ok('env: ang = spd + المسحة بعرض كادر في الثانية', e0.ang === 0 && typeof SHARP.mvMax === 'number', e0);
const pan = (spd, sm) => { const o = { det: { v: { videoWidth: VW, videoHeight: VH }, at: -1e9, tracks: [], luma: 100, drift: () => null }, smear: () => sm, env(t, out) { const r = Sharp.prototype.env.call(this, t, out); r.spd = spd; r.ang = spd + sm * 1000 / (PIX.expo * VW); return r; } }; return Sharp.prototype.pan.call(o, 0); };
ok('pan: ثابت وحركة 28 (0.66) والجيرو تحت حد الاهتزاز = العين السريعة شغّالة', !pan(0, 0) && !pan(.663, 0) && !pan(.284, 11), [pan(0, 0), pan(.663, 0), pan(.284, 11)]);
ok('pan: حركة 56 (1.33) أو جيرو 12 أو أكتر = المسار القديم', pan(1.326, 0) && pan(0, 12) && pan(0, 28), [pan(1.326, 0), pan(0, 12), pan(0, 28)]);
const D = readFileSync(root + 'js/detect.js', 'utf8'); ok('fastOn: pan جوه نفس الشرط اللي أوله EYE2.fast', /get fastOn\(\) \{ return !!EYE2\.fast && [^;]*!this\.cue\.pan\?\.\(performance\.now\(\)\)/.test(D));
// ?eye (s16): متصفح مزيّف، وكل تحميل لـflags.js نسخة جديدة (?v=n)
{ const store = new Map(), g = globalThis, had = { document: g.document, location: g.location, localStorage: g.localStorage }; let n = 0;
  Object.defineProperty(g, 'localStorage', { value: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) }, configurable: true, writable: true }); g.document = {};
  const load = async search => { Object.defineProperty(g, 'location', { value: { search }, configurable: true, writable: true }); const m = await import('../js/eye/flags.js?v=' + (++n)); const E = m.EYE2; return { pair: E.pair, fast: E.fast, part: E.part, aim: E.aim, who: E.who, trial: m.eyeTrial.join() }; };
  const a = await load(''); ok('?eye: من غير الرابط والتخزين فاضي = مقفول', a.fast === PV('fast') && a.part === PV('part') && !a.aim && !a.who && a.trial === '', a);
  const b = await load('?eye=fast,part'); ok('?eye=fast,part: الاتنين مفتوحين على الجهاز ده', b.fast && b.part && !b.aim && !b.who && b.trial === 'fast,part', b);
  const c = await load('?x=1'); ok('وبيفضلوا مفتوحين في الفتحة الجاية من غير الرابط (localStorage)', c.fast && c.part && c.trial === 'fast,part', c);
  const d = await load('?eye=who,aim,junk'); ok('who مايتفتحش من الرابط، والغريب بيتساب', d.aim && !d.who && d.fast === PV('fast') && d.trial === 'aim', d);
  const e = await load('?eye=off'), f = await load(''); ok('?eye=off بيمسح ويرجّع المقفول', !e.fast && !e.part && !e.aim && e.trial === '' && !f.aim && store.size === 0, [e, f]);
  // العدالة (مراجعة s16): مفاتيح التجربة في التدريب (مفيش ماتش) والغرفة الخاصة بس. eyeScope(false) = ماتش عام: ترجع لقيم الكود، وترجع تاني بعده
  const m = await import('../js/eye/flags.js?v=' + (++n)), lo = await (async () => { Object.defineProperty(g, 'location', { value: { search: '?eye=pair,part&fast=1' }, configurable: true, writable: true }); return import('../js/eye/flags.js?v=' + (++n)); })();
  const on1 = { pair: lo.EYE2.pair, part: lo.EYE2.part, fast: lo.EYE2.fast }; lo.eyeScope(false); const pub = { pair: lo.EYE2.pair, part: lo.EYE2.part, fast: lo.EYE2.fast }; lo.eyeScope(true); const back = { pair: lo.EYE2.pair, part: lo.EYE2.part, fast: lo.EYE2.fast };
  ok('eyeScope: التدريب مفتوح، والماتش العام مقفول (و?fast=1 كمان)، وبعده يرجع', on1.pair && on1.part && on1.fast && !pub.pair && !pub.part && !pub.fast && back.pair && back.fast, [on1, pub, back]);
  lo.EYE2.who = true; lo.eyeScope(false); ok('eyeScope مابيلمسش مفتاح ماجاش من الرابط (اللي الكود أو الاختبار فتحه)', lo.EYE2.who === true); lo.EYE2.who = false; lo.eyeScope(true); store.clear(); void m;
  // localStorage ممنوع (كوكيز مقفولة أو iframe معزول): الـgetter نفسه بيرمي SecurityError. تحميل flags.js مايرميش، والمفاتيح مقفولة
  Object.defineProperty(g, 'localStorage', { get() { throw new Error('SecurityError: storage blocked'); }, configurable: true });
  let threw = null, z = null; try { z = await load('?eye=pair'); } catch (e) { threw = e.message; }
  ok('localStorage بيرمي: flags.js بيتحمّل من غير استثناء والمفاتيح مقفولة', !threw && z && z.fast === PV('fast') && z.part === PV('part') && !z.aim && z.trial === '', threw || z);
  for (const [k, v] of Object.entries(had)) if (v === undefined) delete g[k]; else Object.defineProperty(g, k, { value: v, configurable: true, writable: true }); }
// pair (s16 بند 3): ماسك واحد قوي والتاني مش رافض. مقفول = نفس القاعدة، والضلمة لسه بتطلب دليلين
{ const { rule } = await import('../js/eye/pixel.js'); const E = EYE2.pair, c = [[.6, .35, false], [.35, .6, false], [.6, .25, false], [.45, .45, false]], was = c.map(a => rule(...a));
  EYE2.pair = true; const now = c.map(a => rule(...a)), dark = rule(.6, .35, false, false, 0, 1); EYE2.pair = E;
  ok('pair مقفول: ماسك واحد قوي مش كفاية', EYE2.pair === false && was.every(v => v === 'miss'), was); ok('pair مفتوح: قوي + مش رافض = إصابة، والتاني تحت .3 أو الاتنين تحت .5 لأ، والضلمة لأ', now.join() === 'hit,hit,miss,miss' && dark === 'miss', [now, dark]); }
console.log(bad ? `FAIL ${bad}` : 'كله تمام'); process.exit(bad ? 1 : 0);
