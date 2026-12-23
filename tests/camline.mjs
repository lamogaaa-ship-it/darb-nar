// سطر الكاميرا في «انسخ النتيجة» (CamTune.read، مراجعة التصميم 3): node tests/camline.mjs
// التعريض بمصدره وعمره (open / first / asked)، ومن غير قراية '-'، ولقطة getSettings مابتتقراش تاني بعد أول طلب، وفريمات rVFC وأقلها في اللعب، وتوزيع وقت q، وأسباب المنظّم
globalThis.location = { search: '?cam2=tune' }; globalThis.localStorage = { getItem: () => null, setItem() { }, removeItem() { } };
globalThis.document = { body: { dataset: { q: '2', screen: 'play', mode: 'duel' } }, getElementById: () => null, querySelector: () => null, createElement: () => ({ style: {}, append() { }, addEventListener() { } }) };
globalThis.innerWidth = 844; globalThis.innerHeight = 390; globalThis.devicePixelRatio = 3;
let bad = 0; const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
const { Gov } = await import(new URL('../js/cine/gov.js', import.meta.url)); const gov = new Gov({ PX: 2, saved: { get: () => null, set() { } } });
const { CamTune } = await import(new URL('../js/cine/cam.js', import.meta.url));
const set = { exposureTime: 333, iso: 400, frameRate: 30, width: 1280, height: 720 }; let cbs = [];
const t = { readyState: 'live', getSettings: () => ({ ...set }), getCapabilities: () => ({}), async applyConstraints(c) { for (const a of c.advanced || []) Object.assign(set, a); } };
const v = { videoWidth: 1280, videoHeight: 720, readyState: 4, srcObject: { getVideoTracks: () => [t] }, requestVideoFrameCallback(f) { cbs.push(f); } };
const K = new CamTune(v); K.adopt(t, 0);
let line = K.read(); ok('الفتح: التعريض من لقطة الفتح بعمرها', /exp 33\.3ms\(open \d+s\)/.test(line) && / iso 400 /.test(line), line.match(/exp \S+ iso \S+/)?.[0]);
await K.apply({ advanced: [{ whiteBalanceMode: 'manual' }] }); set.exposureTime = 100; line = K.read(); ok('أول طلب image-capture: لقطة first، وبعدها getSettings مابتتقراش (100 مابيظهرش)', /exp 33\.3ms\(first \d+s\)/.test(line), line.match(/exp \S+/)?.[0]);
await K.apply({ advanced: [{ exposureMode: 'manual', exposureTime: 40, iso: 1600 }] }); line = K.read(); ok('تاني طلب: نفس اللقطة (مفيش قراية تانية)', /exp 33\.3ms\(first/.test(line), line.match(/exp \S+/)?.[0]);
K.x.on = true; K.x.t = 40; K.x.iso = 1600; line = K.read(); ok('expo شغّال: المطلوب بوسم asked', /exp 4ms\(asked\) iso 1600/.test(line), line.match(/exp \S+ iso \S+/)?.[0]); K.x.on = false;
const t2 = { ...t, getSettings: () => ({ frameRate: 30 }) }; K.adopt(t2, 0); K.t = t2; line = K.read(); ok('جهاز مابيقولش التعريض: -', /exp - iso -/.test(line), line.match(/exp \S+ iso \S+/)?.[0]);
// فريمات rVFC: 30 في الثانية، وبعدين ثانية فيها 20 وإحنا في اللعب
K.adopt(t, 0); K.reset(); cbs = []; K.frames(t); K.play = true; let now = 0; const run = (n, ms) => { for (let i = 0; i < n; i++) { now += ms; const f = cbs.shift(); f?.(now); } }; run(31, 1000 / 30); run(21, 50); line = K.read(); ok('فريمات الكاميرا المقاسة وأقلها في اللعب', /camfps 20\/min 20 /.test(line), line.match(/camfps \S+/)?.[0]);
// نفس الفريمات تحت حمل مصطنع (1.2 ثانية مشغولة قبل frames() زي CI البطيء، و200 مللي بعدها وبين الدفعتين): نفس الرقم بالظبط، لأن الساعة من now بتاع الفريم بس
{ const spin = ms => { const e = performance.now() + ms; while (performance.now() < e); }; K.reset(); K.fr = null; cbs = []; spin(1200); K.frames(t); spin(200); now = 0; run(31, 1000 / 30); spin(200); run(21, 50); const l2 = K.read(); ok('تحت حمل: نفس السطر', /camfps 20\/min 20 /.test(l2), l2.match(/camfps \S+ \S+/)?.[0]); }
// وقت q وأسباب المنظّم
K.qt = [0, 0, 0]; K.gov0 = gov.log.length; K.tick(0, .5, 2, true); K.tick(0, .5, 1, true); gov.set(1, 'slow', 1000); line = K.read(); ok('توزيع وقت q وأسباب المنظّم', /qt 2:50\/1:50\/0:0/.test(line) && /gov 2>1slow/.test(line), line.match(/qt \S+ gov \S+/)?.[0]);
console.log(bad ? 'FAIL ' + bad : 'ALL OK'); process.exit(+!!bad);
