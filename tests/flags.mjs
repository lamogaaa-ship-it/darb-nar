// flags.json (js/flags.js) وسجل الأخطاء (js/errlog.js): الجزء اللي من غير متصفح. node tests/flags.mjs
// ملف باظ، ناقص، قيمة بنوع غلط، نسخة قديمة، مهلة، ونت واقع (القيم المدمجة والمحفوظة)، وتنضيف سجل الأخطاء وحدّه.
const mem = new Map(); globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
let bad = 0, total = 0; const check = (n, ok, v) => { total++; if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const F = await import('../js/flags.js'), E = await import('../js/errlog.js');
const { VERSION } = await import('../js/ui/version.js');   // رقم النسخة الحالي: الاختبار مايتكسرش عند رفعه
// مفاتيح بديلة بنفس الأشكال (flagbind.js هو اللي بيربط الحقيقية، واتفحص في tests/crash.mjs على متصفح)
const EYE2 = { cue: 'duel', beam: false, sense: false, place: true, pixel: true, fast: false, who: false, aim: false, part: false }, CAM2 = { hd: false, fast: false, tune: false, lock: false, tip: false, panel: false }, LOOK = { held: false, armor: false, shield: false }, BODY = { on: false }, CLIP = { rec: false, back: false, mp4: false }, SERVERS = { on: false };
for (const k in EYE2) F.bind('eye.' + k, EYE2, k); for (const k in CAM2) F.bind('cam.' + k, CAM2, k); for (const k in LOOK) F.bind('look.' + k, LOOK, k); F.bind('body', BODY, 'on'); for (const k in CLIP) F.bind('cine.' + k, CLIP, k); F.bind('servers', SERVERS, 'on');
const snap = JSON.stringify({ SERVERS });

// ---- 1) التنضيف ----
const D = { min: '0', off: [], note: '', servers: [] };
check('1) null / undefined / رقم / نص باظ / مصفوفة ← القيم الآمنة', [null, undefined, 5, 'not json {', '[1,2]', [], true].every(x => JSON.stringify(F.clean(x)) === JSON.stringify(D)));
check('1) v ناقص أو غير 1 ← الملف كله بيتهمل (حتى لو فيه off)', JSON.stringify(F.clean({ off: ['eye.fast'] })) === JSON.stringify(D) && JSON.stringify(F.clean({ v: 2, off: ['eye.fast'] })) === JSON.stringify(D) && JSON.stringify(F.clean({ v: '1', off: ['eye.fast'] })) === JSON.stringify(D));
check('1) ملف ناقص (v بس) ← قيم آمنة', JSON.stringify(F.clean({ v: 1 })) === JSON.stringify(D));
check('1) off بنوع غلط (نص / كائن / رقم) ← فاضية والباقي بيشتغل', ['eye.fast', { a: 1 }, 7, null].every(x => { const c = F.clean({ v: 1, min: '1.0', off: x }); return c.off.length === 0 && c.min === '1.0'; }));
check('1) off: الأسماء بتتقارن بالقايمة، والباقي بيتشال (eval، مسارات، __proto__، constructor، أنواع غلط)', JSON.stringify(F.clean({ v: 1, off: ['eye.fast', 'eye.fast', 'eval(1)', '__proto__', 'constructor', 'toString', 'js/main.js', 7, null, 'cam.hd'] }).off) === '["eye.fast","cam.hd"]');
check('1) min: بنوع غلط أو شكل غلط بيتهمل', ['x', '1.2.3.4', '1..2', 5, null, '-1', '1e3', '9'.repeat(40), '../x'].every(m => F.clean({ v: 1, min: m }).min === '0') && F.clean({ v: 1, min: '1' }).min === '1' && F.clean({ v: 1, min: '0.10.2' }).min === '0.10.2');
check('1) note: نص بيتقص ويتنضّف من محارف التحكم. غير النص بيتهمل', F.clean({ v: 1, note: 'x'.repeat(500) }).note.length === F.MAX_NOTE && F.clean({ v: 1, note: 'أ\u0000ب\u001fج' }).note === 'أ ب ج' && F.clean({ v: 1, note: { a: 1 } }).note === '');
check('1) servers: مصفوفة كائنات بس، 8 بالكتير (net بينضّفهم)', F.clean({ v: 1, servers: 'x' }).servers.length === 0 && F.clean({ v: 1, servers: [1, null, 'a', [], { host: 'a.test', port: 1 }] }, ['a.test']).servers.length === 1 && F.clean({ v: 1, servers: Array(30).fill({ host: 'a.test', port: 1 }) }, ['a.test']).servers.length === 8);
{ const p = F.clean(JSON.parse('{"v":1,"off":["cam.hd"],"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":2}}}')); check('1) تلويث prototype مابيحصلش', ({}).polluted === undefined && p.off[0] === 'cam.hd'); }
check('1) كل NAMES متربوطة بكائن ومفتاح موجودين فعلًا (من غير اسم يتيم)', F.NAMES.every(n => { const [o, k] = F.OFF[n] || []; return o && k in o; }), F.NAMES.filter(n => !F.OFF[n]));
check('1) bind لاسم مش مسموح بيرمي', (() => { try { F.bind('eval', {}, 'x'); return false; } catch { return true; } })());

// ---- 2) الإصدار ----
check('2) older: ترتيب أرقام مش نصوص (0.9.10 أحدث من 0.9.2)', F.older('0.9.2', '0.9.10') && !F.older('0.9.10', '0.9.2') && F.older('0.9', '0.9.1') && !F.older('0.9.0', '0.9') && F.older('0.9.9', '1') && !F.older('1.0.0', '1') && !F.older('1', '0'));

// ---- 3) apply: بيقفل بس، ومابيفتحش ----
{ EYE2.who = true; CAM2.hd = false; const done = F.apply(F.clean({ v: 1, off: ['eye.who', 'cam.hd'] })); check('3) بيقفل المفتوح ويقول عليه، والمقفول أصلًا مايتعدّش', EYE2.who === false && CAM2.hd === false && JSON.stringify(done) === '["eye.who"]', done); }
{ EYE2.cue = 'duel'; F.apply(F.clean({ v: 1, off: ['eye.cue'] })); check('3) مفتاح نصي (cue: duel) بيتقفل false', EYE2.cue === false); EYE2.cue = 'duel'; }
{ EYE2.pixel = true; F.apply(F.clean({ v: 1, off: [] })); check('3) off فاضية ماتلمسش حاجة', EYE2.pixel === true); }

// ---- 4) التحميل ----
const resp = (body, o = {}) => async () => ({ ok: o.ok ?? true, status: o.status ?? 200, text: async () => typeof body === 'string' ? body : JSON.stringify(body) });
const run = async (fetchFn, o = {}) => { F.reset(); mem.delete(F.KEY); if (o.seed) mem.set(F.KEY, o.seed); EYE2.fast = true; EYE2.aim = true; CAM2.hd = true; const f2 = fetchFn && (async (u, ...r) => /version\.js/.test(u) ? (o.latest === null ? Promise.reject(new TypeError('Failed to fetch')) : { ok: true, text: async () => `export const VERSION = '${o.latest ?? '99.0.0'}';` }) : fetchFn(u, ...r)); return F.load({ app: o.app ?? true, fetchFn: f2, timeout: o.timeout ?? 200, version: o.version ?? '0.9.2', now: () => o.now ?? 1e12 }); };
{ const s = await run(resp({ v: 1, off: ['eye.fast'], min: '0.9.0', note: 'ب' })); check('4) ملف سليم: eye.fast اتقفل والباقي زي ما هو، ومفيش «حدّث»', s.from === 'net' && EYE2.fast === false && EYE2.aim === true && CAM2.hd === true && s.need === false && JSON.stringify(s.closed) === '["eye.fast"]', s); }
{ const s = await run(resp({ v: 1, min: '0.9.3' })); check('4) نسخة قديمة (0.9.2 < min 0.9.3) ← need', s.need === true && s.min === '0.9.3'); }
{ const s = await run(resp({ v: 1, min: '0.9.2' })); check('4) نفس النسخة مش قديمة', s.need === false); }
{ const s = await run(resp({ v: 1, min: '0.9.3' }), { version: '0.9.10' }); check('4) 0.9.10 مش أقدم من 0.9.3', s.need === false); }
{ const s = await run(resp('هذا ليس json {{{')); check('4) ملف باظ ← القيم المدمجة، مفيش حاجة اتقفلت، مفيش رمي', s.from === 'builtin' && s.closed.length === 0 && EYE2.fast === true && !s.need); }
{ const s = await run(resp({ v: 1 })); check('4) ملف ناقص ← مفيش حاجة اتقفلت', s.from === 'net' && s.closed.length === 0 && EYE2.fast === true); }
{ const s = await run(resp({ v: 1, off: 'eye.fast', min: 9, servers: 3 })); check('4) قيم بنوع غلط ← مفيش حاجة اتقفلت ولا «حدّث»', s.closed.length === 0 && !s.need && EYE2.fast === true && s.servers.length === 0); }
{ const s = await run(resp({ v: 1, off: ['eye.fast'] }, { ok: false, status: 404 })); check('4) 404 ← المدمجة', s.from === 'builtin' && EYE2.fast === true); }
{ const s = await run(async () => { throw new TypeError('Failed to fetch'); }); check('4) النت واقع ← المدمجة', s.from === 'builtin' && EYE2.fast === true); }
{ const t = Date.now(); const s = await run(() => new Promise(() => { }), { timeout: 150 }); const ms = Date.now() - t; check('4) رد معلّق ← مهلة، المدمجة (والوقت قصير)', s.from === 'builtin' && ms < 1500 && EYE2.fast === true, ms); }
{ const t = Date.now(); const s = await run(async () => ({ ok: true, text: () => new Promise(() => { }) }), { timeout: 150 }); check('4) الرد بدأ والجسم معلّق ← مهلة برضه', s.from === 'builtin' && Date.now() - t < 1500); }
{ const s = await run(resp('x'.repeat(30000))); check('4) ملف ضخم بيتهمل', s.from === 'builtin'); }
{ const s = await run(undefined); check('4) مفيش fetch أصلًا ← المدمجة', s.from === 'builtin'); }
{ // محفوظ من آخر مرة
  await run(resp({ v: 1, off: ['eye.fast'] }), { now: 1e12 }); const saved = mem.get(F.KEY);
  const a = await run(async () => { throw 0; }, { seed: saved, now: 1e12 + 864e5 }); check('4) النت واقع ومعانا نسخة محفوظة عمرها يوم ← بتتطبّق', a.from === 'saved' && EYE2.fast === false);
  const b = await run(async () => { throw 0; }, { seed: saved, now: 1e12 + 8 * 864e5 }); check('4) محفوظة أقدم من 7 أيام ← بتتهمل', b.from === 'builtin' && EYE2.fast === true);
  const c = await run(async () => { throw 0; }, { seed: '{"at":1,"f":{"v":1,"off":["eye.fast"]}} garbage', now: 1e12 }); check('4) المحفوظة باظت ← المدمجة', c.from === 'builtin' && EYE2.fast === true);
  const d = await run(resp({ v: 1, off: [] }), { seed: saved, now: 1e12 + 1000 }); check('4) النت رجع والملف الجديد مابقاش فيه القفل ← مابقاش (النسخة الجديدة بتغلب المحفوظة)', d.from === 'net' && d.closed.length === 0 && EYE2.fast === true);
}
{ F.reset(); mem.delete(F.KEY); const p1 = F.load({ fetchFn: resp({ v: 1 }) }), p2 = F.load({ fetchFn: resp({ v: 1, off: ['cam.hd'] }) }); check('4) load مرة واحدة: النداء التاني بيرجع نفس الوعد', p1 === p2); await p1; }

// ---- 4ب) سقف min ومفتاح الهروب وservers الآمنة ----
{ const s = await run(resp({ v: 1, min: '99.0.0' }), { latest: '0.9.2' }); check('4ب) min: "99.0.0" والمنشور 0.9.2 ← بيتهمل (مفيش نسخة أحدث فعلًا)', s.need === false && s.min === '99.0.0', s.latest); }
{ const s = await run(resp({ v: 1, min: '99.0.0' }), { latest: null }); check('4ب) min عالي ومانقدرش نتأكد من المنشور (نت) ← بيتهمل', s.need === false); }
{ const s = await run(resp({ v: 1, min: '0.9.3' }), { latest: '0.9.3' }); check('4ب) المنشور 0.9.3 فعلًا والنسخة 0.9.2 ← «حدّث»', s.need === true && s.latest === '0.9.3'); }
{ const s = await run(resp({ v: 1, min: '0.9.5' }), { latest: '0.9.3' }); check('4ب) min أعلى من المنشور (0.9.5 > 0.9.3) ← بيتهمل', s.need === false); }
{ await run(resp({ v: 1, min: '99.0.0' }), { now: 1e12 }); const saved = mem.get(F.KEY);
  const a = await run(async () => { throw 0; }, { seed: saved, now: 1e12 + 6 * 864e5, latest: null }); check('4ب) محفوظة (6 أيام) فيها min: 99 والنت واقع ← مابتقفلش اللعبة', a.from === 'saved' && a.need === false);
  const b = await run(async () => { throw 0; }, { seed: '{"at":1e12,"f":{"v":1,"min":"99.0.0"}', now: 1e12 }); check('4ب) محفوظة بايظة ← مفيش «حدّث»', b.need === false); }
{ // الويب: محاولة واحدة بس (sessionStorage) ثم اللعب يكمّل
  const ss = new Map(); globalThis.sessionStorage = { getItem: k => ss.get(k) ?? null, setItem: (k, v) => ss.set(k, String(v)) };
  const a = (await run(resp({ v: 1, min: '0.9.3' }), { latest: '0.9.3', app: false })).need, b = (await run(resp({ v: 1, min: '0.9.3' }), { latest: '0.9.3', app: false })).need;
  check('4ب) ويب: أول مرة «حدّث»، ولو رجعت الصفحة وهي لسه قديمة ← يكمّل من غير حلقة', a === true && b === false);
  const c = (await run(resp({ v: 1, min: '0.9.3' }), { latest: '0.9.3', app: true })).need, d = (await run(resp({ v: 1, min: '0.9.3' }), { latest: '0.9.3', app: true })).need; check('4ب) التطبيق: النسخة تتنزّل من المتجر، فمفيش عدّاد محاولات', c === true && d === true);
  delete globalThis.sessionStorage; }
{ globalThis.location = { search: '?flags=0&x=1' }; let hit = 0; const s = await run(async () => { hit++; return { ok: true, text: async () => JSON.stringify({ v: 1, min: '0.9.3', off: ['eye.fast'] }) }; }, { seed: JSON.stringify({ at: 1e12, f: { v: 1, off: ['eye.fast'] } }) });
  check('4ب) ?flags=0: بيتجاهل الملف والنسخة المحفوظة (مفيش جلب، مفيش قفل، مفيش «حدّث»)', hit === 0 && s.from === 'builtin' && s.closed.length === 0 && !s.need && EYE2.fast === true); delete globalThis.location; }
{ const A = ['ok.example'];
  check('4ب) servers: secure:false بيتشال ومافيش تحويل صامت', F.clean({ v: 1, servers: [{ host: 'ok.example', port: 443, secure: false }] }, A).servers.length === 0);
  check('4ب) servers: نطاق مش في القايمة الثابتة بيتشال', F.clean({ v: 1, servers: [{ host: 'evil.test', port: 443 }, { host: 'notok.example', port: 443 }] }, A).servers.length === 0);
  check('4ب) servers: نطاق مسموح (وفرعي منه) بيعدّي وsecure بيتحط true', (() => { const r = F.clean({ v: 1, servers: [{ host: 'OK.example', port: 443 }, { host: 'a.ok.example', port: 443, secure: true }] }, A).servers; return r.length === 2 && r.every(x => x.secure === true); })());
  check('4ب) القايمة الثابتة فاضية دلوقتي: أي سيرفر من الملف بيتشال', F.ALLOWED_HOSTS.length === 0 && F.clean({ v: 1, servers: [{ host: 'ok.example', port: 443 }] }).servers.length === 0); }

// ---- 4ج) عنوان flags.json: نفس الأصل على الويب (حتى من /v/<رقم>/ يتقري من جذر الموقع)، والمطلق لتطبيق Capacitor الحقيقي بس ----
{ const B = 'https://x.test/darb-nar/js/flags.js', V = 'https://x.test/darb-nar/v/0.9.2/js/flags.js';
  check('4ج) ويب من الجذر: flags.json بنفس الأصل', F.flagsUrl({ native: false, origin: 'https://x.test', base: B }) === 'https://x.test/darb-nar/flags.json');
  check('4ج) من /v/0.9.2/: المفاتيح من جذر الموقع مش من فولدر النسخة', F.flagsUrl({ native: false, origin: 'https://x.test', base: V }) === 'https://x.test/darb-nar/flags.json' && F.siteRoot(V) === 'https://x.test/darb-nar/');
  check('4ج) /v/10.2.1/ وأرقام تانية بتتشال برضه، لكن فولدر اسمه v عادي لأ', F.siteRoot('https://x.test/a/v/10.2.1/js/flags.js') === 'https://x.test/a/' && F.siteRoot('https://x.test/v/js/flags.js') === 'https://x.test/v/');
  check('4ج) Capacitor مزيّف على 127.0.0.1 (اختبارات) ← نفس الأصل، مش github.io', F.flagsUrl({ native: true, origin: 'http://127.0.0.1:8213', base: 'http://127.0.0.1:8213/js/flags.js' }) === 'http://127.0.0.1:8213/flags.json');
  check('4ج) التطبيق الحقيقي (capacitor://localhost وhttps://localhost) ← العنوان المطلق', ['capacitor://localhost', 'https://localhost', 'ionic://localhost'].every(o => F.flagsUrl({ native: true, origin: o, base: B }) === F.PUBLISHED) && !F.realApp('https://localhost.evil.com') && !F.realApp('http://127.0.0.1:8080'));
  check('4ج) تطبيق على origin ويب عادي (نسخة منقولة لنطاق تاني) ← ملفه هو', F.flagsUrl({ native: true, origin: 'https://other.test', base: 'https://other.test/js/flags.js' }) === 'https://other.test/flags.json'); }

// ---- 5) سجل الأخطاء (الجزء النضيف) ----
const store = () => { const m = new Map(); return { get: k => m.get(k) ?? null, set: (k, v) => m.set(k, v), m }; };
{ const st = store(); let t = 1e12; const L = E.makeLog({ store: st, now: () => t += 5000, screen: () => 'hud' });
  for (let i = 0; i < 80; i++) L.record('error', 'خطأ رقم ' + i); const ev = L.events();
  check('5) آخر 50 حدث بس', ev.length === 50 && ev[0].m === 'خطأ رقم 30' && ev.at(-1).m === 'خطأ رقم 79', ev.length);
  check('5) كل حدث فيه وقت وشاشة ونسخة ونوع ورسالة', ev.every(e => e.t > 0 && e.s === 'hud' && e.v === VERSION && e.k === 'error' && e.m));
  check('5) متخزّن وبيتقرا تاني (فتحة جديدة)', E.makeLog({ store: st }).events().length === 50); }
{ const L = E.makeLog({ store: store(), now: () => 1e12 }); L.record('error', 'x'.repeat(1000)); check('5) الرسالة مقصوصة على 160', L.events()[0].m.length === E.MSG); }
{ const L = E.makeLog({ store: store(), now: () => 1e12 }); L.record('error', 'فشل https://x.test/a/b.js?r=12345&name=احمد at بريد me@mail.com غرفة 98765');
  const m = L.events()[0].m; check('5) مفيش رابط بعلاماته ولا إيميل ولا كود غرفة ولا اسم', !/https?:|\?|12345|98765|mail\.com|احمد/.test(m) && /b\.js/.test(m), m); }
{ const L = E.makeLog({ store: store(), now: () => 1e12 }); for (let i = 0; i < 400; i++) L.record('error', 'نفس الخطأ'); check('5) نفس الخطأ في كل فريم: سطر واحد بعدّاد', L.events().length === 1 && L.events()[0].n === 400); }
{ const st = { get: () => { throw new Error('قفل'); }, set: () => { throw new Error('قفل'); } }; let ok = true, L; try { L = E.makeLog({ store: st }); L.record('error', 'أ'); L.record('error', 'ب'); } catch { ok = false; } check('5) التخزين مقفول (بيرمي): مفيش رمي والسجل في الذاكرة', ok && L.events().length === 2); }
{ const st = { get: () => null, set: () => { throw new DOMException('QuotaExceededError', 'QuotaExceededError'); } }; let ok = true, L; try { L = E.makeLog({ store: st }); L.record('error', 'أ'); } catch { ok = false; } check('5) التخزين ممتلي: مفيش رمي', ok && L.events().length === 1); }
{ const st = store(); const L = E.makeLog({ store: st, now: () => Date.now() }); for (let i = 0; i < 50; i++) L.record('error', String(i).padStart(3, 'س').repeat(50)); check('5) حد الحجم 12KB في التخزين', (st.m.get(E.KEY) || '').length <= E.BYTES, (st.m.get(E.KEY) || '').length); }
{ const st = store(); st.set(E.KEY, '{{مش json'); const a = E.makeLog({ store: st }); st.set(E.KEY, '{"a":1}'); const b = E.makeLog({ store: st }); st.set(E.KEY, '[1,null,{"m":5},{"t":1,"m":"سليم","k":"error","s":"","v":"0"}]'); const c = E.makeLog({ store: st }); check('5) سجل متخزّن باظ (نص، كائن، عناصر غلط) ← بيتهمل من غير رمي', a.events().length === 0 && b.events().length === 0 && c.events().length === 1); }
{ const L = E.makeLog({ store: store(), now: () => Date.UTC(2026, 11, 22, 12, 0, 0), screen: () => 'hud' }); L.record('error', 'boom'); const r = L.report({ 'المنصة': 'web' }); check('5) التقرير نص: نسخة وعدد وسطر الحدث بالوقت والشاشة', r.includes(VERSION) && /عدد الأحداث: 1/.test(r) && /2026-12-22 12:00:00 \[hud\] error: boom/.test(r), r); }
check('5) BENIGN: أخطاء الشبكة والإذن بتتسجّل بس', ['ResizeObserver loop completed', 'NotAllowedError: x', 'Failed to fetch', 'Script error.'].every(m => E.BENIGN.test(m)) && !E.BENIGN.test("Cannot read properties of undefined (reading 'x')"));
check('6) الحالة الافتراضية للمفاتيح ماتغيّرتش من الاختبار ده (مفتاح SERVERS مقفول)', SERVERS.on === false && JSON.parse(snap).SERVERS.on === false);
console.log(bad ? `FAIL ${bad} من ${total}` : `OK   ${total}/${total}`); process.exit(bad ? 1 : 0);
