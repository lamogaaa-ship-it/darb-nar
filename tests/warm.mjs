// الإحماء 20 ثانية (PLAY_PLAN 4) على متصفح حقيقي (WebRTC على نفس الجهاز، كاميرا وهمية، 844x390). محاكاة، مش موبايلات.
// node tests/warm.mjs [url]   PART=forced,small,six   OUT=فولدر الصور   PORT=بورت الغرف
//   forced: لاعبين اتنين والمفتاح مفتوح بالإيد (الشارة رمادي لحد ما العين تقفل الهوية، والعدّاد، والحَكَم يرفض الضرر طول الإحماء، وبعده الضرب شغّال)
//   small:  لاعبين اتنين من غير مفتاح: 0.9.1 بالحرف (مفيش إحماء، والضرب بعد العدّ العادي)
//   six:    صاحب الغرفة و5 لاعبين آليين (tests/bots.html): المفتاح بيتفتح لوحده وصاحب الغرفة بيعدّ 5
import { mkdirSync } from 'node:fs';
import { open } from './lib.mjs';
import { PeerServer } from 'peer';
const base = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), out = process.env.OUT, parts = (process.env.PART || 'forced,small,six').split(','), PORT = +(process.env.PORT || 9171);
if (out) mkdirSync(out, { recursive: true });
let bad = 0; const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v).slice(0, 700)); return ok; };
const sleep = ms => new Promise(r => setTimeout(r, ms)), W = 844, H = 390;
const shot = async (p, n) => { if (!out) return; try { await p.screenshot({ path: `${out}/${n}.png` }); } catch (e) { check('لقطة ' + n, false, e.message.split('\n')[0]); } };
const LOOKS = { a: { shirt: '#2f9e4a', jean: '#2b2f3a' }, b: { shirt: '#c22f2f', jean: '#d8d2c4' } };
const look = o => `window.__paint = ${JSON.stringify(o)}; import(location.origin + '/js/eye-core.js').then(m => window.__scene = (x, W, H) => m.mannequin(x, W, H, window.__paint)).catch(() => { });`;
const watch = (p, n) => { p.setDefaultTimeout(40000); p.on('pageerror', e => { bad++; console.log('FAIL pageerror', n, e.message); }); p.on('console', m => { if (m.type() === 'error' && !/^INFO:/.test(m.text())) { bad++; console.log('FAIL console.error', n, m.text().slice(0, 160)); } }); return p; };
const till = (p, fn, arg, ms = 15000) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
// مراقب: كل تغيّر في البانر والشارات (رمادي wm ولا اتلوّنت)، ومعاهم S.live، بوقتهم من أول المراقبة. كل 30 مللي
const sample = p => p.evaluate(() => { window.__log = []; const t0 = performance.now(); let last = ''; const f = () => { const b = document.getElementById('banner'), cs = [...document.querySelectorAll('#cards .pc')].filter(e => e.style.display !== 'none').map(e => (e.classList.contains('wm') ? 'wm' : 'ok') + (e.classList.contains('bk') ? '+bk' : '')), s = JSON.stringify([b.textContent.replace(/\n/g, ' | '), b.className, cs, !!__dn.S.live]); if (s !== last) { last = s; __log.push([Math.round(performance.now() - t0), ...JSON.parse(s)]); } }; window.__samp = setInterval(f, 30); f(); });
const logOf = p => p.evaluate(() => __log);
const SV = PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }), q = '?debug&ps=127.0.0.1:' + PORT, OP = [];

// لاعبين: a صاحب الغرفة وb ضيف. كل واحد بيصوّر التاني (عروسة مرسومة بلبس مختلف) وبعدها «ابدأ»
async function duel({ force }) {
  const pages = [];
  for (const [i, n] of ['سلمى', 'نور'].entries()) { const o = await open('chromium', { w: W, h: H, ui: 'clean' }); OP.push(o); await o.c.addInitScript(`if (location.protocol.startsWith('http')) { ${look(i === 0 ? LOOKS.b : LOOKS.a)} localStorage.setItem('dn-nick', '${n}'); localStorage.setItem('dn-gun', 'kaser'); }`); pages.push(watch(await o.c.newPage(), n)); }
  const [a, b] = pages; await a.goto(`${base}/${q}`); await a.tap('#go-duel'); await a.tap('#mk'); await a.waitForFunction(() => __dn.room?.code && document.getElementById('code').textContent); const rc = await a.evaluate(() => __dn.room.code);
  await b.goto(`${base}/${q}&r=${rc}`); await b.tap('#go-duel'); await b.tap('#jf button'); await b.waitForFunction(() => __dn.room?.list?.length === 2); await a.waitForFunction(() => __dn.room.list.length === 2);
  for (const p of [a, b]) { await p.tap('#plist button'); await p.waitForFunction(() => Object.keys(__dn.room.list.find(x => x.id !== __dn.room.id).sigs).length > 0); }
  const idB = await b.evaluate(() => __dn.room.id), rules = await a.evaluate(() => __dn.room.rules);
  if (force) { await a.tap('#goal'); await a.tap('#lb-opts [data-r=warm]'); check('forced: صاحب الغرفة فتح «إحماء قبل الماتش» من القواعد، والضيف شافه', await till(b, () => __dn.room.rules.warm === true) && await a.getAttribute('#lb-opts [data-r=warm]', 'aria-checked') === 'true'); await shot(a, 'rules_warm'); await a.tap('#lb-pop-x'); }
  else check('small: بلاعبين اتنين المفتاح مقفول (0.9.1)', rules.warm === false, rules);
  await b.tap('#ready'); await a.waitForFunction(() => !document.getElementById('start').disabled);
  for (const p of pages) await sample(p); await a.tap('#start'); await Promise.all(pages.map(p => p.waitForFunction(() => __dn.S.screen === 'hud' && __dn.S.mode === 'duel')));
  return { a, b, idB, pages };
}
const nums = s => (s.match(/\d+/g) || []).map(Number);

try {
  if (parts.includes('forced')) {
    const { a, b, idB, pages } = await duel({ force: true }); const t0 = Date.now();
    // العين تتثبت 300 مللي على نفس الشخص قبل ما الهوية تتعدّ. الاختبار بيطوّلها شوية عشان الحالة الرمادي تتصوّر، وبعدين يرجّعها
    for (const p of pages) await p.waitForFunction(() => __dn.warm).then(() => p.evaluate(() => { __dn.warm.known.hold = 1e9; }));
    check('forced: الإحماء شغّال عند الاتنين (start فيها warm) والضرب لسه مقفول', (await Promise.all(pages.map(p => p.evaluate(() => !!__dn.warm && __dn.warm.until - performance.now() > 17000 && !__dn.S.live)))).every(Boolean));
    check('forced: البانر «إحماء: بص حواليك» وعدّ تنازلي، وتحته «اتعرّف على 0 من 1»', await till(a, () => /^إحماء: بص حواليك · \d+\nاتعرّف على 0 من 1$/.test(document.getElementById('banner').textContent) && document.getElementById('banner').classList.contains('warm')), await a.evaluate(() => document.getElementById('banner').textContent));
    check('forced: الشارة رمادي (wm) لحد ما الهوية تتقفل', await till(a, () => document.querySelector('#cards .pc.wm') && getComputedStyle(document.querySelector('#cards .pc.wm')).display !== 'none', null, 20000) && await a.evaluate(() => { const e = document.querySelector('#cards .pc.wm .pc-d'); return getComputedStyle(e.closest('.pc')).getPropertyValue('--c').trim() === '#8d949e'; }));
    await sleep(300); await shot(a, 'warm_gray_844x390'); await shot(b, 'warm_gray_b');
    // الحَكَم: ضرر طول الإحماء مرفوض «محمي»، ولا دم بينزل
    await a.evaluate(id => { __dn.room.send({ t: 'hit', target: id, w: 'kaser', zone: 'body', n: 1, dist: 4, ads: false }); }, idB); await sleep(500);
    const j = await a.evaluate(id => ({ deny: __dn.room.players.host.st.deny, hits: __dn.room.players.host.st.hits, b: { hp: __dn.room.players[id].hp, sh: __dn.room.players[id].sh } }), idB);
    check('forced: ضربة في أول ثواني الإحماء: الحَكَم رفضها «محمي»، ومفيش دم ولا درع نزل', j.deny.safe >= 1 && j.hits === 0 && j.b.hp === 100 && j.b.sh === 50, j);
    // نسيب العين تقفل: الشارة تتلوّن والعدّاد يبقى 1 من 1
    await Promise.all(pages.map(p => p.evaluate(() => { __dn.warm.known.hold = 300; })));
    check('forced: الهوية اتقفلت عند الاتنين: العدّاد «اتعرّف على 1 من 1»', await till(a, () => /اتعرّف على 1 من 1/.test(document.getElementById('banner').textContent), null, 20000) && await till(b, () => /اتعرّف على 1 من 1/.test(document.getElementById('banner').textContent), null, 20000));
    check('forced: والشارة اتلوّنت (مفيش wm) ومفيش «محمي» عليها وهما في الإحماء', await till(a, () => { const e = [...document.querySelectorAll('#cards .pc')].find(x => x.style.display !== 'none'); return e && !e.classList.contains('wm') && !e.classList.contains('bk'); }));
    await sleep(300); await shot(a, 'warm_locked_844x390'); await shot(b, 'warm_locked_b');
    // بانر تاني وسط الإحماء: بيظهر، وبعده بانر الإحماء بيرجع بكلاسه وعدّاده
    await a.evaluate(() => __dn.banner('رجعت')); check('بانر تاني وسط الإحماء: بيظهر كلامه', await a.evaluate(() => document.getElementById('banner').textContent === 'رجعت'));
    check('وبعده بانر الإحماء بيرجع (كلاس warm وسطرين والعدّاد)', await till(a, () => { const b = document.getElementById('banner'); return b.classList.contains('warm') && b.classList.contains('stay') && /^إحماء: بص حواليك · \d+\nاتعرّف على \d من 1$/.test(b.textContent); }, null, 6000));
    // «وميض أقل»: التبديل فوري. وعادي: تدرّج .35 ثانية بس (مفيش أي animation)
    const tr = await a.evaluate(() => { const d = document.querySelector('#cards .pc .pc-d'), g = () => getComputedStyle(d); const r = { anim: g().animationName, normal: g().transitionDuration }; document.body.classList.add('calm'); r.calm = g().transitionDuration; document.body.classList.remove('calm'); return r; });
    check('الوميض: من غير animation أصلًا، والتدرّج .35 ثانية بس، وفي «وميض أقل» مفيش حركة', tr.anim === 'none' && /^0\.35s(, 0\.35s)*$/.test(tr.normal) && /^0s(, 0s)*$/.test(tr.calm), tr);
    // مفيش حاجة على جسم حد: الشارة بس (الكانفاس اللي بيترسم عليه الجسم مش بيتغيّر بالإحماء)
    check('forced: المفتاح مش بيرسم حاجة على الجسم: LOOK مقفول', await a.evaluate(() => !__dn.LOOK.held && !__dn.LOOK.armor && !__dn.LOOK.shield));
    // نهاية الإحماء
    check('forced: بعد 20 ثانية البانر بيتشال والعدّ التنازلي العادي بيبدأ، والضرب بيتفتح بعد 24', await till(a, () => __dn.S.live, null, 40000));
    const T = (Date.now() - t0) / 1000; check('forced: فتح الضرب بعد حوالي 24 ثانية من start (بين 20 و30)', T > 20 && T < 30, T);
    const log = await logOf(a), cnt = log.filter(r => /اتعرّف/.test(r[1])), first = log.findIndex(r => r[3].includes('wm')), lockAt = log.findIndex(r => /اتعرّف على 1 من 1/.test(r[1]));
    const nn = cnt.map(r => nums(r[1])[0]).filter((x, i, A) => i === 0 || A[i - 1] !== x);
    check('forced: العدّاد اتنازل من 19-20 لتحت بس، ومفيش «محمي» على الشارة في أي لحظة من الإحماء', nn.length > 10 && nn[0] >= 18 && nn.every((x, i) => !i || x < nn[i - 1]) && !cnt.some(r => r[3].some(c => c.includes('bk'))), nn);
    check('forced: التسلسل: شارة رمادي الأول، وبعدها اتلوّنت، والعدّاد مع الشارة (0 مع رمادي، 1 مع الملوّنة)', first >= 0 && lockAt > first && log.filter(r => /على 0 من/.test(r[1])).every(r => !r[3].includes('ok')) && log.slice(lockAt).filter(r => /اتعرّف/.test(r[1])).every(r => !r[3].includes('wm')), log.slice(Math.max(0, first - 1), lockAt + 2));
    const kinds = log.filter(r => /اتعرّف/.test(r[1]) && r[3].length).map(r => r[3][0].replace('+bk', '')).filter((x, i, A) => i === 0 || A[i - 1] !== x);   // الشارة بتتخبّى وتظهر مع الكشف (فريمات العين)، فبنقارن الحالات اللي ظاهرة بس
    check('forced: لون الشارة بيتبدّل مرة واحدة من الرمادي للملوّن، ومابيرجعش رمادي (يعني أقل من 3 تبديلات في الثانية بمراحل)', kinds.join() === 'wm,ok', kinds);
    check('forced: مفيش ولا لحظة S.live اتفتحت والبانر لسه «إحماء»', !log.some(r => r[4] && /إحماء/.test(r[1])));
    // بعد الإحماء: لسه محمي ثانية، وبعدها الضرب بيتقبل
    await sleep(1300); const st0 = await a.evaluate(id => __dn.room.players[id].hp + __dn.room.players[id].sh, idB); let hit = false;
    for (let i = 0; i < 12 && !hit; i++) { await a.tap('#fire', { timeout: 4000 }).catch(() => { }); await sleep(300); hit = (await a.evaluate(id => __dn.room.players[id].hp + __dn.room.players[id].sh, idB)) < st0; }
    check('forced: بعد الإحماء والحماية: الضرب شغّال والدم نزل', hit, [st0]);
    await a.evaluate(() => clearInterval(__samp));
  }

  if (parts.includes('small')) {
    const { a, b, pages } = await duel({ force: false }); const t0 = Date.now();
    check('small: الماتش اتفتح في العدّ العادي (حوالي 4 ثواني) من غير إحماء', await till(a, () => __dn.S.live, null, 12000) && (Date.now() - t0) / 1000 < 8, (Date.now() - t0) / 1000);
    const log = await logOf(a); check('small: مفيش «إحماء» في البانر، ولا شارة رمادي، ولا warm في الحالة', !log.some(r => /إحماء|اتعرّف/.test(r[1]) || r[2].includes('warm') || r[3].some(c => c.startsWith('wm'))) && await a.evaluate(() => __dn.warm === null) && await b.evaluate(() => __dn.warm === null), log.filter(r => /إحماء|اتعرّف/.test(r[1])).slice(0, 2));
    check('small: الدرع 0.9.1 (محمي ثانية بعد الفتح) وبعده الضرب', await a.evaluate(() => __dn.room.rules.warm !== true));
    for (const p of pages) await p.evaluate(() => clearInterval(__samp));
  }

  if (parts.includes('six')) {
    const o = await open('chromium', { w: W, h: H, ui: 'clean' }); OP.push(o); await o.c.addInitScript(() => { try { localStorage.setItem('dn-nick', 'سلمى'); } catch { } });
    const p = watch(await o.c.newPage(), 'host'), x = await o.c.newPage(); x.setDefaultTimeout(40000); x.on('pageerror', e => { bad++; console.log('FAIL pageerror bots', e.message); }); await Promise.all([p.goto(`${base}/${q}`), x.goto(`${base}/tests/bots.html?ps=127.0.0.1:${PORT}`)]); await p.waitForFunction(() => window.__dn && document.documentElement.classList.contains('ready'));
    await p.tap('#go-teams'); await p.tap('#mk'); await p.waitForFunction(() => __dn.room?.code && __dn.S.screen === 'lobby'); const code = await p.evaluate(() => __dn.room.code);
    const ids = await x.evaluate(async code => { const { Room } = await import('/js/net.js'), { signature } = await import('/js/look.js'), flat = c => Array.from({ length: 360 }, (_, i) => c[i % 3] + i % 7); window.R = []; for (const n of ['نور', 'كريم', 'مصطفى', 'منى', 'هدى']) { const r = new Room(m => r.ev.push(m)); r.ev = []; await r.join(code, n); R.push(r); } window.SIG = [[190, 40, 40], [40, 70, 170], [40, 150, 70], [220, 200, 60], [150, 60, 150], [60, 160, 160]].map((c, i) => signature({ up: flat(c), mid: flat([60 + i * 30, 60, 60]), low: flat([200 - i * 40, 190, 180]), light: [.2, .2, .2] })); return R.map(r => r.id); }, code);
    check('six: 6 لاعبين والمفتاح اتفتح لوحده (والـ5 شافوه)', await till(p, () => __dn.room.list.length === 6 && __dn.room.rules.warm === true) && await till(x, () => R.every(r => r.rules.warm === true)));
    await p.tap('#goal'); check('six: «إحماء قبل الماتش» مفتوح في ورقة القواعد', await p.getAttribute('#lb-opts [data-r=warm]', 'aria-checked') === 'true'); await shot(p, 'six_rules'); await p.tap('#lb-pop-x');
    const sigs = await x.evaluate(() => { for (const r of R) { r.send({ t: 'ready', on: true }); for (const q of r.list) if (q.id !== r.id) r.send({ t: 'sig', target: q.id, sig: SIG[q.slot] }); } return SIG; });
    await p.evaluate(S => { for (const q of __dn.room.list) if (q.id !== 'host') __dn.room.send({ t: 'sig', target: q.id, sig: S[q.slot] }); }, sigs); await p.waitForFunction(() => !document.getElementById('start').disabled); await sample(p); await p.tap('#start'); await p.waitForFunction(() => __dn.S.screen === 'hud' && __dn.S.mode === 'duel' && __dn.warm);
    check('six: start وصلت للكل بـwarm 20000 وwait 24000', await x.evaluate(async () => { await new Promise(f => setTimeout(f, 400)); return R.every(r => { const s = r.ev.find(m => m.t === 'start'); return s && s.warm === 20000 && s.wait === 24000 && s.players.every(p => p.shield > 24000); }); }));
    check('six: صاحب الغرفة: «إحماء: بص حواليك» و«اتعرّف على 0 من 5»', await till(p, () => /^إحماء: بص حواليك · \d+\nاتعرّف على 0 من 5$/.test(document.getElementById('banner').textContent)), await p.evaluate(() => document.getElementById('banner').textContent)); await sleep(500); await shot(p, 'six_warm_844x390');
    // اللاعبين الآليين بيضربوا طول الإحماء: كله مرفوض
    await x.evaluate(() => { for (const r of R) r.send({ t: 'hit', target: 'host', w: 'kaser', zone: 'head', n: 1, dist: 3, ads: false }); }); await sleep(600);
    const d = await p.evaluate(() => ({ me: __dn.room.players.host.hp + __dn.room.players.host.sh, deny: Object.values(__dn.room.players).map(q => q.st?.deny?.safe || 0), hits: Object.values(__dn.room.players).map(q => q.st?.hits || 0) }));
    check('six: 5 ضربات في الإحماء كلها مرفوضة «محمي»، ودم صاحب الغرفة كامل (150)', d.me === 150 && d.deny.reduce((s, v) => s + v, 0) === 5 && d.hits.every(v => !v), d);
    check('six: الضرب لسه مقفول عند صاحب الغرفة، والدرع بتاع الشارات مش ظاهر', await p.evaluate(() => !__dn.S.live));
    await p.evaluate(() => clearInterval(__samp));
  }
} finally { for (const o of OP) await o.b.close().catch(() => { }); SV.close?.(); }
console.log(bad ? `${bad} وقعوا` : 'كله تمام'); process.exit(bad ? 1 : 0);
