// القلبة بتاعة EYE_PRIVATE في اللعبة نفسها (محاكاة: كاميرا وهمية بعروسة مرسومة، والخصم وهمي، مش موبايل).
//   node tests/eyeprivate-web.mjs [url]   B=chromium|webkit (chromium)  PORT=بورت PeerServer
// القايمة بتتحقن من الاختبار بس: page.route على js/eye/flags.js بيبدّل `EYE_PRIVATE = []` بـ['fast','part']، ومفيش hook في الإنتاج.
// 1) اللوبي (مفيش ماتش = نطاق التدريب): fast وpart مفتوحين. والتدريب لوحده (#go-solo) مابيحمّلش الحكم بالبكسل أصلًا (tests/pixon.mjs 3)، فالعين السريعة بتشتغل في الماتش بس (detect.fastOn محتاج room)
// 2) ماتش عام: المفتاحين مقفولين عند كل طلقة، والحكم زي صفحة من غير حقن (hit/zone/part/lock/fall/مسار العدّادات)، والعلامة من غير sure-* ولا --rt، والتسخين بنفس معدّل المنشور
// 3) ماتش خاص: مفتوحين، والعين السريعة شغّالة فعلًا (scans). 4) عام ← لوبي ← خاص ← عام: العام التاني زي (2). 5) ?fast=0 في الخاص: fast مقفول وpart مفتوح. 6) صفر pageerror/console.error
import { open, ALLOW } from './lib.mjs'; import { PeerServer } from 'peer';
const url = process.argv.find(a => a.startsWith('http')) || 'http://127.0.0.1:8080', KIND = process.env.B || 'chromium', PORT = +(process.env.PORT || 9189); PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }); let bad = 0;
// LIST=fast أو fast,part (الافتراضي): القايمة اللي بتتحقن في الصفحة المحقونة، والمتوقع بيمشي وراها
const LIST = (process.env.LIST ?? 'fast,part').split(',').filter(Boolean), HF = LIST.includes('fast'), HP = LIST.includes('part');
const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', `[${KIND}]`, n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
const spy = () => { const W = window.Worker; window.__msg = []; window.__leak = []; window.__sure0 = []; window.Worker = class extends W { constructor(...a) { super(...a); const pm = this.postMessage.bind(this); this.postMessage = (m, t) => { __msg.push([m?.t, performance.now(), !!m?.warm, m?.name, m?.low]); return pm(m, t); }; } }; };
const look = `if (location.protocol.startsWith('http')) import(new URL('js/eye-core.js', location.href).href).then(m => window.__scene = (x, W, H) => m.mannequin(x, W, H, { shirt: '#2f5f9e', jean: '#2b2f3a' })).catch(() => { });`;
// inject: true = LIST، false = [] (المنشور)، null = القايمة اللي في المستودع زي ما هي. o.next: نسخة التجربة (NEXT = true في js/next.js)، o.keys: مفاتيح لوحة التجربة المحفوظة (dn.next.keys)
async function page(inject, q = '', o = {}) {
  const { b, c } = await open(KIND, { w: 844, h: 390, ui: 'clean' }); await c.addInitScript(spy); await c.addInitScript(look); await c.addInitScript(() => localStorage.setItem('dn-nick', 'سلمى'));
  if (o.keys) await c.addInitScript(k => localStorage.setItem('dn.next.keys', k), JSON.stringify(o.keys));
  if (o.next) await c.route(/\/js\/next\.js(\?|$)/, async r => { const res = await r.fetch(), body = await res.text(); await r.fulfill({ response: res, body: body.replace('export const NEXT = false;', 'export const NEXT = true;') }); });
  // القايمة بتتحط صريح في الصفحتين (المحقونة ['fast','part']، والمرجع [] = المنشور)، فالاختبار نفسه بيشتغل والقايمة في المستودع فاضية أو مليانة
  let hits = 0; if (inject !== null) await c.route(/\/js\/eye\/flags\.js(\?|$)/, async r => { const res = await r.fetch(), body = await res.text(), n = body.replace(/export const EYE_PRIVATE = [^;\n]*;/, inject ? `export const EYE_PRIVATE = ${JSON.stringify(LIST)};` : 'export const EYE_PRIVATE = [];'); hits += /export const EYE_PRIVATE = /.test(body); await r.fulfill({ response: res, body: n }); });
  const p = await c.newPage(), errs = []; p.setDefaultTimeout(60000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !ALLOW.some(([re]) => re.test(m.text())) && errs.push(m.text().slice(0, 160)));
  await p.goto(`${url}/?debug&ps=127.0.0.1:${PORT}${q}`); return { b, p, errs, hits: () => hits };
}
const watch = p => p.evaluate(async () => { const F = await import('/js/eye/flags.js'); clearInterval(window.__wid); window.__wid = setInterval(() => { const D = window.__dn, r = D?.room; if (!r) return; const pl = r.isHost ? r.where?.() : r.place, st = D.S.mode === 'duel' ? (D.S.live ? 'live' : 'count') : 'lobby';
  if (pl === 'public' && (F.EYE2.fast || F.EYE2.part || D.eye.fastOn)) __leak.push([st, +F.EYE2.fast, +F.EYE2.part, +!!D.eye.fastOn]); if (D.S.mode === 'duel' && pl === 'public' && D.__t0 == null) D.__t0 = performance.now();
  if (D.S.mode === 'duel' && D.__t0 != null && performance.now() - D.__t0 < 600) { const c = document.getElementById('cross'); if (c && [...c.classList].some(k => k.startsWith('sure-'))) __sure0.push(Math.round(performance.now() - D.__t0)); } else if (D.S.mode !== 'duel') D.__t0 = null; }, 4); });
const leaks = p => p.evaluate(() => { const L = __leak, S = __sure0; window.__leak = []; window.__sure0 = []; const by = {}; for (const [st] of L) by[st] = (by[st] || 0) + 1; return { by, n: L.length, sure0: S.length, at: S.slice(0, 3) }; });
const flags = p => p.evaluate(async () => { const F = await import('/js/eye/flags.js'); return { fast: F.EYE2.fast, part: F.EYE2.part, P: F.EYE_PRIVATE }; });
const lobby = async (p, place) => { await p.tap('#go-duel'); await p.tap('#mk'); await p.waitForFunction(() => __dn.room?.list?.length === 1 && __dn.S.screen === 'lobby' && __dn.eye.cue); await watch(p); if (place) await p.evaluate(place => __dn.room.handle('host', { t: 'place', place }), place); await p.waitForTimeout(1500); };
// زي tests/pixon.mjs: p1 بيتضاف والماتش بيبدأ في المكان المطلوب، والعين بتعرفه من لون لبسه
const match = async (p, place) => { await p.evaluate(place => { const r = __dn.room; r.handle('host', { t: 'place', place }); r.add('p1', 'كريم'); r.players.p1.gun = 'kaser'; r.handle('host', { t: 'start' }); }, place); await p.waitForFunction(() => __dn.S.mode === 'duel' && __dn.eye.people[0]?.sig?.up, null, { timeout: 90000 });
  await p.evaluate(() => { const r = __dn.room, sig = JSON.parse(JSON.stringify(__dn.eye.people[0].sig)); for (const q of [r.players.p1, r.list.find(q => q.id === 'p1')]) q.sigs.host = sig; __dn.eye.roster = [{ id: 'p1', name: 'كريم', sig }]; }); await p.waitForFunction(() => __dn.S.live && __dn.seenNow[0]?.id === 'p1', null, { timeout: 90000 });
  await p.waitForFunction(() => __dn.eye.cue?.ready?.() && !__dn.eye.cue.fitting, null, { timeout: 120000 }); };
// 4 طلقات: الحكم (رسالة hit) والمفاتيح وقت الطلقة، والرجوع (fallen) والعدّادات اللي اتحرّكت، والعلامة، والتسخين في الثانيتين اللي بعدها
const shots = p => p.evaluate(async () => { const { byId } = await import('/js/weapons.js'), F = await import('/js/eye/flags.js'), D = __dn, R = D.room, E = D.eye, out = [], send = R.send.bind(R); let got = null; R.send = m => { if (m.t === 'hit') got = { zone: m.zone, part: m.part ?? null, lock: m.lock ?? null }; return send(m); };
  const flat = (o, p = '', r = {}) => { for (const [k, v] of Object.entries(o || {})) typeof v === 'number' ? r[p + k] = v : v && typeof v === 'object' && !Array.isArray(v) && flat(v, p + k + '.', r); return r; };
  D.S.main = D.S.cur = 'kaser'; await D.gun.set(byId.kaser); const late = [], cross = document.getElementById('cross'), seen = { sure: 0, rt: 0, fast: 0, part: 0, fastOn: 0 };
  for (let i = 0; i < 4; i++) { got = null; { const w0 = performance.now(); while (!(E.people.length && performance.now() - E.at < 120) && performance.now() - w0 < 3000) await new Promise(r => setTimeout(r, 10)); }   /* كادر طازة فيه الشخص قبل كل طلقة: تحت الحمل الكشف بيتأخر والرجوع لـ0.8 بيلاقي الكادر قديم (null) في الصفحتين بفرق عشوائي */
    const s0 = flat(E.cue.stat), l0 = E.cue.stat.late?.length || 0; D.S.next = 0; D.S.ammo.kaser = 30; seen.fast += !!F.EYE2.fast; seen.part += !!F.EYE2.part; dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); seen.fast += !!F.EYE2.fast; seen.part += !!F.EYE2.part; seen.fastOn += !!E.fastOn;
    await new Promise(r => setTimeout(r, 900)); const s1 = flat(E.cue.stat), path = Object.keys(s1).filter(k => !/late|warm|ready|reuse|cheap|sick|fit|^ms|\.ms|tank/.test(k) && s1[k] !== (s0[k] ?? 0)).sort().join(',');
    late.push(...(E.cue.stat.late || []).slice(l0)); out.push({ hit: !!got, zone: got?.zone ?? null, part: got?.part ?? null, lock: got?.lock ?? null, fall: E.cue.fallen || null, path }); seen.sure += [...cross.classList].some(c => c.startsWith('sure-')); seen.rt += !!cross.style.getPropertyValue('--rt'); }
  R.send = send; const w0 = E.cue.stat.warm || 0, scan0 = E.scans; await new Promise(r => setTimeout(r, 2000)); const L = late.sort((a, b) => a - b);
  return { out, seen, warm: (E.cue.stat.warm || 0) - w0, scans: E.scans - scan0, boxes: E.boxes?.length || 0, late: L.length ? Math.round(L[L.length >> 1]) : null }; });
const home = async p => { await p.evaluate(() => __dn.home()); await p.waitForFunction(() => __dn.S.screen === 'home'); };
// القرار (hit/zone/part/lock) لازم يطابق. المسار (fall/العدّادات) بيتطبع INFO: المرجع نفسه بيتغيّر بين تشغيلتين تحت الحمل (by.full مرة، وback.box مرة) فمش مقارنة عادلة
const same = (a, b) => JSON.stringify(a.map(({ hit, zone, part, lock }) => [hit, zone, part, lock])) === JSON.stringify(b.map(({ hit, zone, part, lock }) => [hit, zone, part, lock]));
const way = r => r.out.map(o => o.fall || o.path).join(' | ');
const T0 = Date.now();
// المرجع: صفحة من غير حقن، ماتش عام
const ref = await (async () => { const { b, p, errs } = await page(false); await lobby(p, 'public'); const f = await flags(p); await match(p, 'public'); const r = await shots(p); ok('المرجع (من غير حقن): القايمة فاضية والمفتاحين مقفولين في اللوبي', !f.P.length && !f.fast && !f.part, f); ok('المرجع: من غير أخطاء', !errs.length, errs.slice(0, 3)); await b.close(); return r; })();
console.log('ref', JSON.stringify(ref));
// المحقونة: لوبي ← عام ← لوبي ← خاص ← لوبي ← عام
{ const { b, p, errs, hits } = await page(true); await lobby(p); const f = await flags(p);
  ok('الحقن وصل (flags.js اتبدّل في الرد)', hits() > 0 && f.P.join() === LIST.join(), { hits: hits(), P: f.P });
  ok(`1) لوبي غرفة خاصة (لاعب واحد = خاص افتراضي): ${LIST.join('+')} مفتوح`, f.fast === HF && f.part === HP, f); await leaks(p);
  await p.evaluate(() => __dn.room.handle('host', { t: 'place', place: 'public' })); await p.waitForTimeout(1500); const lp = await flags(p), lk = await leaks(p);
  ok('1) لوبي غرفة عامة: مقفولين، ومفيش لحظة مفتوحة', !lp.fast && !lp.part && !lk.n, { lp, lk });
  await match(p, 'public'); const k1 = await leaks(p); ok('2) ماتش عام من أول رسالة start: مفيش لحظة مفتوحة (العدّ وقبل أول كشف)', !k1.n, k1); const pub = await shots(p); console.log('pub', JSON.stringify(pub));
  ok('2) ماتش عام: المفتاحين مقفولين عند كل طلقة، والعين السريعة مش شغّالة', !pub.seen.fast && !pub.seen.part && !pub.seen.fastOn, pub.seen);
  console.log('INFO مسار الطلقات: المنشور', way(ref), '، العام', way(pub)); ok('2) الحكم زي المنشور طلقة بطلقة (hit/zone/part/lock)', same(pub.out, ref.out), { pub: pub.out, ref: ref.out });
  ok('2) العلامة من غير sure-* ولا --rt، ومفيش صناديق', !pub.seen.sure && !pub.seen.rt && !pub.boxes, { ...pub.seen, boxes: pub.boxes });
  console.log('INFO التسخين في ثانيتين بعد الطلقات (بيتبع وجود صندوق، زي المسار): المنشور', ref.warm, '، العام', pub.warm);
  await home(p); await lobby(p, 'private'); { const g = await flags(p); ok('4) رجوع للوبي الخاص: مفتوحين تاني', g.fast === HF && g.part === HP, g); }
  await match(p, 'private'); const pri = await shots(p); console.log('pri', JSON.stringify(pri));
  ok('3) ماتش خاص: المفتاحين مفتوحين عند كل طلقة، والعين السريعة شغّالة (fastOn أو scans)', pri.seen.fast === 8 * HF && pri.seen.part === 8 * HP && (pri.seen.fastOn > 0 || pri.scans > 0), { ...pri.seen, scans: pri.scans });
  await home(p); await lobby(p, 'public'); await match(p, 'public'); const k2 = await leaks(p); ok('4) العام التاني من أول start: مفيش لحظة مفتوحة، ومفيش sure-* فاضل من الخاص في أول 600 مللي', !k2.n && !k2.sure0, k2); const pub2 = await shots(p); console.log('pub2', JSON.stringify(pub2));
  ok('4) العام التاني بعد الخاص: مقفولين ومفيش حاجة فاضلة (sure-*/--rt/صناديق/fastOn)', !pub2.seen.fast && !pub2.seen.part && !pub2.seen.fastOn && !pub2.seen.sure && !pub2.seen.rt && !pub2.boxes, { ...pub2.seen, boxes: pub2.boxes });
  console.log('INFO مسار الطلقات: العام بعد الخاص', way(pub2)); ok('4) العام التاني: الحكم زي المنشور (hit/zone/part/lock)', same(pub2.out, ref.out), { pub2: pub2.out, ref: ref.out });
  console.log('INFO التسخين: العام بعد الخاص', pub2.warm);
  console.log('INFO زمن الحكم p50 بالمللي (محاكاة، 4 طلقات): المنشور', ref.late, '، العام الأول', pub.late, '، الخاص', pri.late, '، العام بعد الخاص', pub2.late);
  ok('6) المحقونة من غير أخطاء', !errs.length, errs.slice(0, 3)); await b.close(); }
// ?fast=0 في الخاص
{ const { b, p, errs } = await page(true, '&fast=0'); await lobby(p, 'private'); await match(p, 'private'); const r = await shots(p);
  ok('5) ?fast=0 في الخاص: fast مقفول عند كل طلقة وpart مفتوح', !r.seen.fast && r.seen.part === 8 * HP && !r.seen.fastOn, r.seen); ok('6) ?fast=0 من غير أخطاء', !errs.length, errs.slice(0, 3)); await b.close(); }
// 7) ضيف في غرفة خاصة: room.place = 'public' عند الضيف لحد أول رسالة lobby. part بيتفتح بعد كام مللي، والكاشف (det) اتركّب بـlow ولا لأ
// WebKit بتاع Playwright مابيطلّعش ICE candidates من غير كاميرا حقيقية (tests/duel.mjs)، فالضيف ماينفعش يدخل: الجزء ده Chromium بس
if (KIND === 'chromium') { const H = await page(true), G = await page(true); await lobby(H.p, 'private'); const rc = await H.p.evaluate(() => __dn.room.code);
  await G.p.goto(`${url}/?debug&ps=127.0.0.1:${PORT}&r=${rc}`); await G.p.tap('#go-duel'); const t0 = await G.p.evaluate(() => performance.now()); await G.p.tap('#jf button');
  await G.p.waitForFunction(() => __dn.room?.list?.length === 2, null, { timeout: 60000 }); const on = await G.p.evaluate(async () => { const F = await import('/js/eye/flags.js'); const t = performance.now(); while (!F.EYE2.fast && performance.now() - t < 15000) await new Promise(r => setTimeout(r, 5)); return { part: F.EYE2.part, fast: F.EYE2.fast, at: performance.now(), place: __dn.room.place }; });
  await G.p.waitForFunction(() => __msg.some(m => m[0] === 'model' && m[3] === 'det'), null, { timeout: 120000 }).catch(() => { }); const det = await G.p.evaluate(() => { const m = __msg.find(m => m[0] === 'model' && m[3] === 'det'); return m ? { at: Math.round(m[1]), low: m[4] ?? null } : null; });
  const ms = Math.round(on.at - t0); console.log('INFO الضيف في غرفة خاصة: fast وpart اتفتحوا بعد', ms, 'مللي من دوسة «ادخل»، والكاشف اتركّب بعد', det ? Math.round(det.at - t0) : '-', 'مللي، low =', det?.low);
  ok('7) ضيف في غرفة خاصة: fast وpart بيتفتحوا، والكاشف بيتركّب بـlow (part شغّال)', on.fast && on.part === HP && on.place === 'private' && (HP ? det?.low > 0 : !det?.low), { ...on, ms, det });
  ok('7) من غير أخطاء', !H.errs.length && !G.errs.length, [...H.errs, ...G.errs].slice(0, 3)); await H.b.close(); await G.b.close(); }
// 8) نسخة التجربة، غرفة خاصة، fast مقفولة من لوحة التجربة (dn.next.keys): لازم تفضل مقفولة بعد 3 ضغطات (eyeRoom مايرجّعهاش بسبب EYE_PRIVATE). والمقارنة من غير القفل بتثبت إن الاختبار مش فاضي
{ const run = async keys => { const { b, p, errs } = await page(true, '', { next: true, keys });   /* القايمة المحقونة (LIST): قايمة المستودع فاضية من 0.9.4، فالآلية بتتغطّى بالحقن */ await lobby(p, 'private'); const panel = await p.evaluate(() => !!document.getElementById('tr-btn')); await match(p, 'private'); const r = await shots(p); const f = await flags(p); await b.close(); return { panel, seen: r.seen, fast: f.fast, errs }; };
  const off = await run({ 'eye.fast': false }), on = await run(null);
  ok('8) /next/ + خاص + fast مقفولة من اللوحة: مقفولة عند كل ضغطة وfastOn = 0 (اللوحة موجودة)', off.panel && off.seen.fast === 0 && off.seen.fastOn === 0 && off.fast === false, off);
  ok('8) نفس الكلام من غير القفل: fast مفتوحة وfastOn شغّالة (الاختبار مش فاضي)', on.panel && on.seen.fast === 8 && on.seen.fastOn > 0, on); ok('8) من غير أخطاء', !off.errs.length && !on.errs.length, [...off.errs, ...on.errs].slice(0, 3)); }
// 9) جدول السلوك على الرابط الأساسي بالقايمة اللي في المستودع: solo / اختبار الكشف / لوبي عام / ماتش عام / لوبي خاص / ماتش خاص
{ const st = p => p.evaluate(async () => { const F = await import('/js/eye/flags.js'), E = __dn.eye; let on = 0, n = 0; const t = performance.now(); while (performance.now() - t < 2500) { n++; on += !!E.fastOn; await new Promise(r => setTimeout(r, 25)); } return { P: F.EYE_PRIVATE.join(), fast: F.EYE2.fast, part: F.EYE2.part, fastOn: on, of: n, cue: E.cue?.constructor?.name || '-', mode: __dn.S.mode || '-' }; }), T = {};
  { const { b, p } = await page(null); await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.live); T.solo = await st(p); await b.close(); }
  { const { b, p } = await page(null); await p.evaluate(() => document.getElementById('go-lab').click()); await p.waitForFunction(() => __dn.S.mode === 'lab', null, { timeout: 30000 }).catch(() => { }); await p.waitForTimeout(1500); T.lab = await st(p); await b.close(); }
  { const { b, p } = await page(null); await lobby(p, 'public'); T.lobbyPub = await st(p); await match(p, 'public'); T.matchPub = await st(p); await home(p); await lobby(p, 'private'); T.lobbyPri = await st(p); await match(p, 'private'); T.matchPri = await st(p); await b.close(); }
  for (const [k, v] of Object.entries(T)) console.log('TABLE', k, JSON.stringify(v));
  ok('9) العام (لوبي وماتش) = المنشور: fast مقفولة وfastOn = 0', !T.lobbyPub.fast && !T.matchPub.fast && !T.lobbyPub.fastOn && !T.matchPub.fastOn, { lobbyPub: T.lobbyPub, matchPub: T.matchPub }); }
// 10) ?safe=1 على الرابط الأساسي بالقايمة اللي في المستودع، ومعاه ?eye=fast: غرفة خاصة = المنشور (fast مقفولة وfastOn = 0)
{ const { b, p, errs } = await page(null, '&safe=1&eye=fast'); await lobby(p, 'private'); const f = await flags(p); await match(p, 'private'); const r = await shots(p); await b.close();
  ok('10) ?safe=1 (و?eye=fast): خاص = المنشور، fast مقفولة عند كل ضغطة وfastOn = 0، والقايمة فاضية', !f.fast && !f.P.length && r.seen.fast === 0 && r.seen.fastOn === 0, { f, seen: r.seen }); ok('10) من غير أخطاء', !errs.length, errs.slice(0, 3)); }
console.log(`الوقت ${Math.round((Date.now() - T0) / 1000)} ث`); console.log(bad ? 'FAIL ' + bad : 'ALL OK'); process.exit(bad ? 1 : 0);
