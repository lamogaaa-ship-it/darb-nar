// «الافتراضي في المكان الخاص» (EYE_PRIVATE في js/eye/flags.js): مفاتيح قيمتها في الكود false وبتتفتح لوحدها في التدريب والغرفة الخاصة بس. node tests/eyeprivate.mjs
// (ا) بالقايمة فاضية = التنفيذ القديم بالحرف. (ب) بقايمة محقونة. (ج) عام ← خاص ← عام مايسيبش مفتاح مفتوح في العام. (د) EYE_PRIVATE جزء من EYE_TRY
const F = await import(new URL('../js/eye/flags.js', import.meta.url)); const { EYE2, EYE_CODE, EYE_TRY, eyeWant } = F; let bad = 0, n = 0;
const ok = (name, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', name, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
ok('EYE_PRIVATE فاضية في المستودع (0.9.4: الافتراضي في الخاص مقفول بقرار البوابة w2؛ فتح مفتاح = سطر في flags.js + بوابة تعدّي، وإلا الاختبار ده بيقع)', JSON.stringify(F.EYE_PRIVATE) === '[]', F.EYE_PRIVATE);
ok('كل مفتاح في EYE_PRIVATE من [fast, part] بس (aim وwho ممنوعين: eye.aimMode بيتعيّن مرة في أول start في main.js، و«ضرب متسامح» بيبان في لوبي العام في ui/lobby.js)', (F.EYE_PRIVATE || [0]).every(k => ['fast', 'part'].includes(k) && EYE_TRY.includes(k)), F.EYE_PRIVATE);
ok('كل مفتاح في EYE_PRIVATE قيمته في الكود false', (F.EYE_PRIVATE || [0]).every(k => EYE_CODE[k] === false), F.EYE_PRIVATE);
// التنفيذ القديم (p8/int@4c7ff1e) بالحرف، على نفس الكائنات
const oldScope = ok => { for (const k in eyeWant) EYE2[k] = ok ? eyeWant[k] : EYE_CODE[k]; };
const oldRoom = det => { if (!Object.keys(eyeWant).length) return; const r = det?.room?.(); oldScope(!r || r.place === 'private'); };
const KEYS = [...EYE_TRY, 'who'], DETS = { train: { room: () => null }, nodet: undefined, priv: { room: () => ({ place: 'private' }) }, pub: { room: () => ({ place: 'public' }) } };
const setWant = w => { for (const k of Object.keys(eyeWant)) delete eyeWant[k]; Object.assign(eyeWant, w); }, snap = () => JSON.stringify(EYE2);
const starts = [{ ...EYE_CODE }, { ...EYE_CODE, ...Object.fromEntries(KEYS.map(k => [k, !EYE_CODE[k]])) }];
// (ا) كل تركيبات eyeWant (غايب/true/false لكل مفتاح) × المكان × حالة البداية: نفس EYE2 بالحرف
let diff = null; const combos = 3 ** KEYS.length;
for (let c = 0; c < combos && !diff; c++) { const w = {}; let x = c; for (const k of KEYS) { const d = x % 3; x = (x - d) / 3; if (d) w[k] = d === 1; } setWant(w);
  for (const [dn, det] of Object.entries(DETS)) for (const s of starts) { for (const [fn, fo] of [[() => F.eyeRoom(det, []), () => oldRoom(det)], [() => F.eyeScope(dn !== 'pub', []), () => oldScope(dn !== 'pub')]]) {
    Object.assign(EYE2, s); fn(); const a = snap(); Object.assign(EYE2, s); fo(); const b = snap(); n++; if (a !== b) { diff = { w, dn, a, b }; break; } } } }
ok(`(ا) القايمة فاضية = القديم بالحرف (${n} حالة: ${combos} تركيبة × 4 أماكن × 2 بداية × eyeRoom/eyeScope)`, !diff, diff || '');
// (ب) قايمة محقونة ['fast','part'] (parameter، مش hook في الإنتاج)
const P = ['fast', 'part'], at = (dn, p = P) => { F.eyeRoom(DETS[dn], p); return { fast: EYE2.fast, part: EYE2.part, pair: EYE2.pair }; }, reset = () => { setWant({}); Object.assign(EYE2, EYE_CODE); };
reset(); { const pub = at('pub'), pri = at('priv'), tr = at('train'), nd = at('nodet'), pub2 = at('pub'), tr2 = at('train');
  ok('(ب) عام = قيمة الكود', pub.fast === EYE_CODE.fast && pub.part === EYE_CODE.part, pub);
  ok('(ب) خاص وتدريب ومفيش det = مفتوح', pri.fast && pri.part && tr.fast && tr.part && nd.fast && nd.part, { pri, tr, nd });
  ok('(ب) المفاتيح برّه القايمة مابتتلمسش', pri.pair === EYE_CODE.pair && tr.pair === EYE_CODE.pair, pri);
  ok('(ب) الرجوع من ماتش عام لتدريب بيرجّعها', pub2.fast === EYE_CODE.fast && tr2.fast && tr2.part, { pub2, tr2 });
  ok('(ب) eyeScope(true/false, P) نفس الحكم', (F.eyeScope(true, P), EYE2.fast && EYE2.part) && (F.eyeScope(false, P), EYE2.fast === EYE_CODE.fast && EYE2.part === EYE_CODE.part)); }
reset(); setWant({ fast: false }); { const pri = at('priv'), tr = at('train'); ok('(ب) ?fast=0 بيكسب ويقفل في الخاص والتدريب، وpart لسه مفتوح', pri.fast === false && tr.fast === false && pri.part === true, { pri, tr }); }
reset(); setWant({ pair: true }); { const pri = at('priv'), pub = at('pub'); ok('(ب) ?eye=pair مع القايمة: الاتنين مفتوحين في الخاص، والكل كود في العام', pri.pair && pri.fast && pri.part && pub.pair === EYE_CODE.pair && pub.fast === EYE_CODE.fast, { pri, pub }); }
// (ج) عام ← خاص ← عام في نفس الجلسة: مفيش مفتاح مفتوح في العام (العدالة)، بكل تركيبة eyeWant على مفاتيح القايمة
{ let leak = null; for (const w of [{}, { fast: true }, { fast: false }, { part: true, pair: true }, { fast: true, part: false, zoom: true }]) { reset(); setWant(w);
  const seq = ['pub', 'priv', 'pub', 'train', 'pub', 'nodet', 'pub'].map(dn => (F.eyeRoom(DETS[dn], P), dn === 'pub' ? KEYS.filter(k => EYE2[k] !== EYE_CODE[k]) : [])); if (seq.some(a => a.length)) { leak = { w, seq }; break; } }
  ok('(ج) عام ← خاص ← عام ← تدريب ← عام: كل المفاتيح في العام = قيمة الكود', !leak, leak || ''); }
// eye.inRoom (main.js): الغرفة من أول ما تدخلها (لوبي/تصوير/عدّ/ماتش)، وroom() بيفضل null برّه الماتش. eyeRoom بيقرا inRoom لو موجود
reset(); { const D = (pl, rm) => ({ inRoom: () => pl ? { place: pl } : null, room: () => rm ? { place: rm } : null });
  const lob = (F.eyeRoom(D('public', null), P), EYE2.fast || EYE2.part), lobP = (F.eyeRoom(D('private', null), P), EYE2.fast && EYE2.part), tr = (F.eyeRoom(D(null, null), P), EYE2.fast && EYE2.part);
  ok('(ب) inRoom: لوبي غرفة عامة مقفول، ولوبي خاص مفتوح، ومفيش غرفة (تدريب) مفتوح', !lob && lobP && tr, { lob, lobP, tr });
  setWant({ fast: true }); const tw = (F.eyeRoom(D('public', null)), EYE2.fast); ok('(ب) inRoom بالقايمة فاضية و?fast=1: لوبي العام = قيمة الكود (العدالة، أدق من room() اللي بيرجّع null برّه الماتش)', tw === EYE_CODE.fast, tw); }
// لوحة التجربة بتكتب في eyeWant (js/ui/trial.js applyKeys): قفل fast منها في الخاص لازم يغلب EYE_PRIVATE حتى بعد 3 ضغطات (كل ضغطة بتنادي eyeRoom)
reset(); setWant({ fast: false }); { const seq = [0, 1, 2].map(() => (F.eyeRoom(DETS.priv, ['fast']), EYE2.fast)); ok('اللوحة قفلت fast + خاص + 3 ضغطات: مقفولة كل مرة', seq.every(v => v === false), seq); }
reset(); F.eyeScope(true);
// ?eye=off في الرابط بيكسب على القايمة (نسخة جديدة من الموديول بصفحة وهمية، والتخزين ممنوع = بيرمي)
{ const page = q => { globalThis.document = {}; globalThis.location = { search: q }; }, priv = DETS.priv;
  page('?eye=off'); const G = await import(new URL('../js/eye/flags.js?off', import.meta.url)); G.eyeRoom(priv, P); const off = { fast: G.EYE2.fast, part: G.EYE2.part };
  page(''); const H = await import(new URL('../js/eye/flags.js?plain', import.meta.url)); H.eyeRoom(priv, P); const on = { fast: H.EYE2.fast, part: H.EYE2.part };
  page('?eye=off&fast=1'); const J = await import(new URL('../js/eye/flags.js?offfast', import.meta.url)); J.eyeRoom(priv, P); const of1 = { fast: J.EYE2.fast, part: J.EYE2.part };
  delete globalThis.document; delete globalThis.location;
  ok('(ب) ?eye=off بيقفل مفاتيح القايمة في الخاص، ومن غيره بتتفتح، و?fast=1 معاه بيكسب', !off.fast && !off.part && on.fast && on.part && of1.fast && !of1.part, { off, on, of1 }); }
// ?safe=1 (مخرج الطوارئ، SAFE في js/next.js): المنشور بالحرف، يعني EYE_PRIVATE و?eye= متجاهلين. كل حالة في node لوحدها لأن next.js بيتقري مرة واحدة وقت الاستيراد
{ const { spawnSync } = await import('node:child_process'), url = new URL('../js/eye/flags.js', import.meta.url).href;
  const run = q => JSON.parse(spawnSync(process.execPath, ['--input-type=module', '-e', `globalThis.document = {}; globalThis.location = { search: ${JSON.stringify(q)} }; const F = await import(${JSON.stringify(url)}); const d = { inRoom: () => ({ place: 'private' }) }, seq = [0, 1, 2].map(() => (F.eyeRoom(d), F.EYE2.fast)); console.log(JSON.stringify({ seq, P: F.EYE_PRIVATE, want: Object.keys(F.eyeWant), trial: F.eyeTrial }));`], { encoding: 'utf8' }).stdout.trim().split('\n').pop() || 'null');
  const safe = run('?safe=1'), safeEye = run('?safe=1&eye=fast,part&fast=1'), plain = run('');
  ok('?safe=1 + خاص + 3 ضغطات: fast مقفولة (EYE_PRIVATE متجاهلة)', safe?.seq.every(v => v === false) && !safe.P.length, safe);
  ok('?safe=1 مع ?eye=fast,part و?fast=1: متجاهلين (eyeWant فاضي)', safeEye?.seq.every(v => v === false) && !safeEye.want.length && !safeEye.trial.length, safeEye);
  ok('من غير safe: زي ما هو (fast مفتوحة في الخاص لو في EYE_PRIVATE)', plain?.seq.every(v => v === plain.P.includes('fast')), plain); }
console.log(bad ? 'FAIL ' + bad : 'ALL OK'); process.exit(+!!bad);
