// حالات اللوبي التسعة (MENU_PLAN 6) على طبقة الشبكة، من غير متصفح: الكود الحقيقي (js/net.js) على Peer وهمي.   node tests/lobbynet.mjs   SPEED=5
// الشاشات نفسها (الكروت، الأزرار، الرسايل) في tests/lobby.mjs بالمتصفح. هنا اللي ممكن يتأكد من غير شاشة، وفي المراحل اللي lobby.mjs مابيوصلهاش (العدّ والماتش).
//
// خريطة التغطية: الحالة التسعة ← أين بتتختبر
//  1 عمل غرفة / QR / رقم / رقم غلط / مليانة / اتقفلت      lobby.mjs (check 1) + chaos.mjs [4] (رقم غلط) و[6] (مليانة وplaying)
//  2 خرج ورجع / موبايل نام / تبديل النت                     lobby.mjs (check 2) + chaos.mjs [2] و[7] (كل المراحل: لوبي وعدّ وماتش ونتيجة)
//  3 صاحب الغرفة خرج                                         lobby.mjs (check 3) + chaos.mjs [3] (بقصد، اتقتل، نام، في كل المراحل)
//  4 جاهز مرتين / ابدأ مرتين / خرج وقت ابدأ                  lobby.mjs (check 4) + هنا [4]
//  5 نسخة مختلفة / 0.8 مع الجديدة                            lobby.mjs (check 5) + proto.mjs + chaos.mjs [4]
//  6 8 لاعبين / 4 و4 / 5 و3                                  lobby.mjs (check 6) + هنا [6] (حد الفريق 5)
//  7 تغيير السلاح في اللوبي                                  lobby.mjs (check 7) + هنا [7] (8 تغييرات في نص ثانية)
//  8 اسم طويل / إنجليزي / إيموجي                             lobby.mjs (check 8) + rules.mjs + هنا [8] (نفس الأسامي عند الكل)
//  9 الرجوع من الماتش للوبي نضيف                             lobby.mjs (check 9، مستمعين ومؤقّتات في المتصفح) + هنا [9] (حالة الحَكَم بعد 3 ماتشات)
import { Room } from '../js/net.js';
import { install, net, clock, wait, until, seeded } from './netmock.mjs';
const K = +(process.env.SPEED || 5), clk = clock(K); install(); net.rnd = seeded(7);
let bad = 0, total = 0; const check = (n, ok, v) => { total++; if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); return ok; };
const rooms = [], settle = (f, s) => until(f, s * 1000), has = (g, t) => g.ev.filter(m => m.t === t), T = (g, t) => has(g, t).length;
const alive = h => { for (const id in h.seen) h.seen[id] = Date.now(); for (const r of rooms) if (r.heard) r.heard = Date.now(); };
async function mkHost(name = 'سلمى') { const h = new Room(m => h.ev.push(m)); h.ev = []; rooms.push(h); h.code = await h.host(name); return h; }
async function mkGuest(h, name) { const g = new Room(m => g.ev.push(m)); g.ev = []; rooms.push(g); await g.join(h.code, name); return g; }
async function setup(n) { const h = await mkHost(), gs = []; for (let i = 1; i < n; i++) gs.push(await mkGuest(h, 'لاعب' + i)); await until(() => gs.every(g => g.list?.length === n), 20000); return { h, gs, n }; }
const down = w => { for (const r of [w.h, ...w.gs]) { try { r.close(); } catch { } } };
const row = () => { };
{
  { // 4) ابدأ مرتين، جاهز مرتين في نفس اللحظة، وحد خرج وقت «ابدأ»
    const w = await setup(4), { h, gs } = w; for (const g of gs) g.send({ t: 'ready', on: true }); gs[0].send({ t: 'ready', on: true }); await settle(() => gs.every(g => g.list.filter(p => p.ready).length >= 3), 8);
    h.send({ t: 'start' }); h.send({ t: 'start' }); await settle(() => gs.every(g => T(g, 'start') >= 1), 8); await wait(800);
    check('[4] «ابدأ» مرتين ورا بعض: كل لاعب استلم start مرة واحدة، وجاهز مرتين ماكسرتش حاجة', gs.every(g => T(g, 'start') === 1) && h.phase === 'play', gs.map(g => T(g, 'start'))); down(w);
    const x = await setup(3); x.gs[0].send({ t: 'ready', on: true }); x.h.send({ t: 'start' }); x.gs[1].close(); await settle(() => Object.keys(x.h.players).length === 2, 8);
    check('[4] لاعب خرج في نفس لحظة «ابدأ»: الغرفة سليمة ومش عالقة (ماتش بلاعبين أو رجوع للوبي)، والخارج اتشال', Object.keys(x.h.players).length === 2 && (x.h.phase === 'play' || x.h.phase === 'lobby') && !x.h.players[x.gs[1].id], { phase: x.h.phase, n: Object.keys(x.h.players).length });
    x.h.end(); await wait(500); x.h.send({ t: 'start' }); await wait(500); check('[4] وبعدها «ابدأ» تاني شغّال (الغرفة مش واقفة)', x.h.phase === 'play' || Object.keys(x.h.players).length < 2, x.h.phase); down(x); }
  { // 6) 8 لاعبين، 4 و4، 5 و3، والفريق السادس مرفوض
    const w = await setup(8), { h, gs } = w; h.send({ t: 'mode', mode: 'teams' }); const ids = Object.keys(h.players); for (const [i, id] of ids.entries()) h.players[id].team = i < 4 ? 0 : 1; h.lobby();
    h.rules = { ...h.rules, swap: true }; for (let i = 0; i < 2; i++) { h.handle('host', { t: 'team', target: ids[i] }); for (const p of Object.values(h.players)) p.rate = {}; } await wait(500);
    const cnt = [0, 1].map(t => Object.values(h.players).filter(p => p.team === t).length); check('[6] 8 لاعبين: التوزيع 6/2 مرفوض (أقصى فريق 5)، والغرفة بقت 5/3', Math.max(...cnt) === 5 && cnt[0] + cnt[1] === 8, cnt);
    check('[6] كل اللاعبين شايفين نفس التوزيع', gs.every(g => g.list.filter(p => p.team === 0).length === cnt[0]), gs.map(g => g.list.filter(p => p.team === 0).length)); down(w); }
  { // 7) أسلحة بتتغيّر بسرعة: آخر واحد هو اللي يوصل للكل
    const w = await setup(4), { h, gs } = w, g = gs[0], seq = ['kaser', 'dabbour', 'hoga', 'saqr', 'gabbar', 'kaser', 'dabbour', 'hoga'];
    for (const m of seq) { g.send({ t: 'kit', main: m, side: 'ladgha', kit: 'smoke', vest: 'mid', helmet: false }); await wait(60); } await wait(1500);
    check('[7] 8 تغييرات سلاح في نص ثانية: آخر سلاح (hoga) وصل للحَكَم ولكل اللاعبين', h.players[g.id].kit.main === 'hoga' && [h, ...gs].every(x => x.list.find(p => p.id === g.id)?.kit.main === 'hoga'), [h, ...gs].map(x => x.list.find(p => p.id === g.id)?.kit.main)); down(w); }
  { // 8) أسامي طويلة وغريبة بتوصل نضيفة لكل الكروت
    const NAMES = ['عبدالرحمن المصري الكبير جدًا', 'Maximilian Smith the Third', '🔥ملك النار🔥🇪🇬👨‍👩‍👧', '<img src=x onerror=alert(1)>', 'a\u202eb\u200bc'], h = await mkHost('سلمى'), gs = []; for (const n of NAMES) gs.push(await mkGuest(h, n)); await settle(() => gs.every(g => g.list?.length === 6), 8);
    const ok = gs[0].list.every(p => typeof p.name === 'string' && [...new Intl.Segmenter('ar', { granularity: 'grapheme' }).segment(p.name)].length <= 16 && !/[\u202e\u200b]/.test(p.name) && p.name.length > 0) && gs.every(g => JSON.stringify(g.list.map(p => p.name)) === JSON.stringify(gs[0].list.map(p => p.name)));
    check('[8] أسامي طويلة/إيموجي/كود/حروف اتجاه: 16 حرف بالكتير، من غير حروف مخفية، ونفس الأسامي عند الكل', ok, gs[0].list.map(p => p.name)); for (const r of [h, ...gs]) r.close(); }
  { // 9) ثلاث ماتشات ورا بعض: مفيش حاجة من القديم فاضلة
    const w = await setup(4), { h, gs } = w; const sizes = () => ({ out: Object.keys(h.out).length, last: Object.keys(h.last).length, seen: Object.keys(h.seen).length, pend: Object.keys(h.pend).length, pt: Object.values(h.pt).filter(Boolean).length, beams: h.beams?.length ?? 0, calls: h.calls?.length ?? 0, guestBook: gs.map(g => Object.keys(g.book).length), guestAims: gs.map(g => Object.keys(g.aims).length), q: Object.values(h.box).map(b => b.q.length) });
    const res = []; for (let k = 0; k < 3; k++) {
      for (const g of gs) { g.send({ t: 'ready', on: true }); g.send({ t: 'rec', on: true }); } await wait(400); h.send({ t: 'start' }); await settle(() => gs.every(g => g.phase === 'play'), 8); clk.skip(h.t0 - Date.now() + 1100); alive(h);
      for (const g of gs) g.send({ t: 'sway', hd: 10, pt: 1, rl: 1, a: 1, s: 0 }); await wait(500); h.players[gs[0].id].hp = 1; h.players[gs[0].id].sh = 0; h.last = {}; gs[1].send({ t: 'hit', target: gs[0].id, w: h.players[gs[1].id].kit.main, dist: 3, part: 'head' }); await wait(500);
      h.end(); await settle(() => gs.every(g => g.phase === 'lobby'), 8); await wait(800); res.push(sizes()); }
    const flat = res.map(r => JSON.stringify([r.out, r.last, r.seen, r.pend, r.pt, r.calls, r.guestBook, r.q])); const cleanP = Object.values(h.players).every(p => !p.ready && !p.rec ? true : !p.ready) && Object.values(h.players).every(p => Object.keys(p.sigs).length === 0 && !p.open && !p.arm);
    check('[9] 3 ماتشات ورا بعض: أحجام الحالة في الغرفة ثابتة بين الماتش الثاني والتالت، وجاهز/بصمة/قنبلة اتصفّرت', flat[1] === flat[2] && cleanP, { res: res.map(r => [r.out, r.last, r.seen, r.pend, r.pt, r.q.join('')]), ready: Object.values(h.players).map(p => p.ready) }); down(w); }
}


console.log(`\n${total - bad}/${total} نجحوا${bad ? '، ' + bad + ' وقعوا' : ''}`); for (const r of rooms) try { r.close(); } catch { } process.exit(bad ? 1 : 0);
