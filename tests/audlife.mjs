// مدقّق دورة حياة الماتش (aud-life): تسلسل الأحداث عبر الزمن. node tests/audlife.mjs
// كله بيتشغّل من غير متغيّر بيئة: الأخطاء اللي كانت مفتوحة (mid، حماية الرجوع، نقط الخارج، العدّ، الساعة) اتصلّحت وبقت انحدار.
import { Room, PROTO, setMono } from '../js/net.js';
import { Box } from '../js/rules/pulse.js';
import { backGrant } from '../js/rules/link.js';
import { install, net, clock, wait, until, seeded } from './netmock.mjs';
const LENms = 190000, clk = clock(5); install(); net.rnd = seeded(7);
let bad = 0, total = 0; const check = (n, ok, v) => { total++; if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const rooms = [], has = (g, t) => g.ev.filter(m => m.t === t), T = (g, t) => has(g, t).length;
const alive = h => { for (const id in h.seen) h.seen[id] = Date.now(); for (const r of rooms) if (r.heard) r.heard = Date.now(); };
async function mkHost() { const h = new Room(m => h.ev.push(m)); h.ev = []; rooms.push(h); h.code = await h.host('سلمى'); return h; }
async function mkGuest(h, n) { const g = new Room(m => g.ev.push(m)); g.ev = []; rooms.push(g); await g.join(h.code, n); return g; }
async function setup(n) { const h = await mkHost(), gs = []; for (let i = 1; i < n; i++) gs.push(await mkGuest(h, 'لاعب' + i)); await until(() => gs.every(g => g.list?.length === n), 20000); return { h, gs }; }
const down = w => { for (const r of [w.h, ...w.gs]) try { r.close(); } catch { } };
const play = async w => { w.h.begin(); await until(() => w.gs.every(g => g.phase === 'play'), 8000); clk.skip(w.h.t0 - Date.now() + 1100); alive(w.h); };
const sock = () => ({ open: true, sent: [], send(m) { this.sent.push(m); }, close() { this.open = false; }, on() { } });

// 1) صاحب الغرفة بيخرج بعد start ما وصل لواحد بس: الكل بيوصل لـlost برسالة
{ const w = await setup(3), [a, b] = w.gs; b.up.dead = b.up.other.dead = true; w.h.begin(); await until(() => a.phase === 'play', 8000); w.h.close();
  await until(() => T(a, 'lost') && T(b, 'lost') || false, 100000);
  check('[1] خروج الحَكَم بعد start وصل لواحد بس: الاتنين lost مرة واحدة برسالة', T(a, 'lost') === 1 && T(b, 'lost') === 1 && has(a, 'lost')[0].why === 'bye', [a, b].map(g => has(g, 'lost')[0]?.why)); down(w); }

// 2) ضيف بيرجع في الماتش: نفس الحالة، من غير هوية تانية، والوصلة القديمة مابتأثّرش
{ const w = await setup(4), { h, gs } = w, g = gs[0]; await play(w); const q = h.players[g.id]; Object.assign(q, { kills: 3, deaths: 1, hp: 60, sh: 20, team: 1 }); const b4 = { slot: q.slot, k: q.kills, hp: q.hp, sh: q.sh, team: q.team, n: Object.keys(h.players).length };
  const old = g.up.other; g.up.close(); await until(() => T(g, 'sync') > 0 && !q.away, 20000); const n = Object.keys(h.players).length; h.fromClient(old, { t: 'bye' });
  check('[2] رجوع في الماتش: نفس المعرّف والمكان والنتيجة والدم والفريق، وعدد اللاعبين زي ما هو، وbye من الوصلة القديمة مابتشيلوش', g.id === q.id && q.slot === b4.slot && q.kills === 3 && q.hp === 60 && q.sh === 20 && q.team === 1 && n === b4.n && !!h.players[g.id], { n }); down(w); }

// 3) نهاية: الهدف والوقت في نفس اللحظة = end واحدة عند الكل، وضربة بعدها مابتعملش حاجة
{ const w = await setup(3), { h, gs } = w; await play(w); const A = h.players.host, B = h.players[gs[0].id]; A.kills = h.goal - 1; A.safe = B.safe = 0; B.hp = 1; B.sh = 0; h.last = {}; h.t1 = Date.now() - 1;
  h.handle('host', { t: 'hit', target: B.id, w: A.kit.main, dist: 3, part: 'head' }); h.tick(); h.tick(); await wait(400); const k0 = gs[0].ev.filter(m => m.t === 'kill').length;
  B.alive = true; B.hp = 1; B.safe = 0; h.last = {}; h.handle('host', { t: 'hit', target: B.id, w: A.kit.main, dist: 3, part: 'head' }); await wait(300);
  check('[3] هدف + وقت في نفس اللحظة: end مرة عند الحَكَم وكل ضيف، ونتيجتهم واحدة، وقتلة بعد end مابتتبعتش', T(h, 'end') === 1 && gs.every(g => T(g, 'end') === 1) && gs[0].ev.filter(m => m.t === 'kill').length === k0 && JSON.stringify(has(gs[0], 'end')[0].players.map(p => [p.id, p.kills]).sort()) === JSON.stringify(has(gs[1], 'end')[0].players.map(p => [p.id, p.kills]).sort())); down(w); }

// 4) ماتش تاني: حالة الحَكَم اتصفّرت (مقارنة بأول ماتش)
{ const w = await setup(4), { h, gs } = w; h.begin(); await until(() => gs.every(g => g.phase === 'play'), 8000);
  const snap = p => Object.fromEntries(Object.entries(p).filter(([k]) => !['rate', 'unseenAt', 'safe', 'seen'].includes(k)).map(([k, v]) => [k, JSON.stringify(v)])); const first = Object.fromEntries(Object.values(h.players).map(p => [p.id, snap(p)]));
  clk.skip(h.t0 - Date.now() + 1100); alive(h); gs[0].send({ t: 'smoke' }); gs[1].send({ t: 'toss', kind: 'frag', hd: 1, d: 5 }); gs[2].send({ t: 'arm', on: true, kind: 'frag' }); gs[2].send({ t: 'see', ids: [gs[0].id] });
  const A = h.players[gs[1].id], B = h.players[gs[0].id]; B.hp = 1; B.sh = 0; B.safe = 0; h.last = {}; await wait(500); gs[1].send({ t: 'hit', target: B.id, w: A.kit.main, dist: 3, part: 'head' }); await wait(500); gs[2].up.close(); await wait(500);
  h.end(); await wait(500); alive(h); h.begin(); await until(() => gs.every(g => g.phase === 'play'), 8000);
  const diff = Object.values(h.players).flatMap(p => { const b = snap(p); return Object.keys(first[p.id]).filter(k => first[p.id][k] !== b[k]).map(k => p.id + '.' + k); });
  check('[4] ماتش تاني: كل حقل عند كل لاعب = أول ماتش (من غير المؤقّتات)', !diff.length, diff); down(w); }

// 5) ماتش تاني وضيف غايب: بيرجع في ماتش مختلف. الـsync بـmid غير اللي يعرفه = بداية ماتش جديدة (HUD من الصفر)، مش sync عادية
{ const w = await setup(3), { h, gs } = w, g = gs[0]; await play(w); let block = true; const od = g.dial.bind(g); g.dial = (hi, ms) => block ? new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 300)) : od(hi, ms);
  const starts = T(g, 'start'), syncs = T(g, 'sync'); g.up.close(); await wait(1200); h.end(); await wait(300); alive(h); h.begin(); await wait(100); block = false; await until(() => T(g, 'start') > starts, 20000);
  const s = has(g, 'start').at(-1); check('[5] راجع لماتش غير اللي خرج منه: بيوصله start جديدة (rejoin) من غير sync، ومعاها وقت وهدف ولاعبين', T(g, 'start') === starts + 1 && T(g, 'sync') === syncs && s.rejoin === true && s.mid === h.mid && s.len > 0 && s.goal === h.goal && s.players.length === 3 && g.phase === 'play', { start: T(g, 'start'), sync: T(g, 'sync'), mid: s.mid, hmid: h.mid }); down(w); }
// 5ب) ضيف قاطع في اللوبي، الماتش بدأ وخلص وهو بعيد: بيرجع على نتيجة الماتش (end بالنتيجة من القايمة)، مش لوبي من غير أثر
{ const w = await setup(3), { h, gs } = w, g = gs[0]; let block = true; const od = g.dial.bind(g); g.dial = (hi, ms) => block ? new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 300)) : od(hi, ms);
  g.up.close(); await wait(1200); h.begin(); await wait(200); h.players.host.kills = 4; h.players[gs[1].id].deaths = 2; h.end(); await wait(300); alive(h); block = false; await until(() => T(g, 'end') > 0, 20000); const e = has(g, 'end')[0];
  check('[5ب] قاطع في اللوبي والماتش خلص وهو بعيد: end بالنتيجة (kills/deaths) مرة واحدة، من غير start', T(g, 'end') === 1 && T(g, 'start') === 0 && e?.rejoin === true && e.players.find(p => p.id === 'host')?.kills === 4 && g.phase === 'lobby', { end: T(g, 'end'), start: T(g, 'start'), k: e?.players.map(p => p.kills) }); down(w); }
// 5ج) راجع لنفس الماتش (mid واحد): sync عادية زي ما كانت. ولو الماتش خلص وهو بعيد ومعاه علامة الماتش (mid نفسه): sync عادية برضه، main.js بتوديه على النتيجة (S.mode duel)
{ const w = await setup(3), { h, gs } = w, g = gs[0]; await play(w); const sy = T(g, 'sync'), st = T(g, 'start'); g.up.close(); await until(() => T(g, 'sync') > sy, 20000);
  check('[5ج] رجوع لنفس الماتش: sync عادية، من غير start ولا end جديدة', T(g, 'sync') === sy + 1 && T(g, 'start') === st && T(g, 'end') === 0 && !has(g, 'sync').at(-1).rejoin, { sy: T(g, 'sync') - sy }); down(w); }

// 6) رجوع بوصلة جديدة: الحماية مرة كل 10 ثواني و6 مرات في الماتش، وإلا حماية 1.5ث متجدّدة = ما حدش يقدر يضرب اللاعب
// harness: لاعب B بيرجع كل gap مللي، وA بيضربه بعد 100ms من كل رجوع. بيرجّع كام ضربة اتحمت، وكام وصلت
const backs = (gap, n, over = {}) => { let t = 1e6; const d = Date.now; Date.now = () => t; const r = new Room(() => { }); r.isHost = true; r.id = 'host'; r.add('host', 'h'); r.fromClient(sock(), { t: 'hello', v: PROTO, name: 'A' }); r.fromClient(sock(), { t: 'hello', v: PROTO, name: 'B' });
  const A = Object.values(r.players).find(p => p.name === 'A'), B = Object.values(r.players).find(p => p.name === 'B'); r.handle('host', { t: 'start' }); t = r.t0 + 2000; for (const p of Object.values(r.players)) p.safe = 0; Object.assign(B, over); let landed = 0, held = 0, grants = [];
  for (let i = 0; i < n; i++) { const was = B.backN; r.welcomeBack(sock(), { id: B.id, key: B.key }); grants.push(B.backN > was); t += 100; r.last = {}; A.rate = {}; B.hp = 100; B.sh = 0; const b = B.hp + B.sh; r.handle(A.id, { t: 'hit', target: B.id, w: A.kit.main, dist: 3, part: 'chest' }); if (B.hp + B.sh < b) landed++; else held++; t += gap - 100; }
  Date.now = d; return { landed, held, grants, B }; };
{ const x = backs(1400, 10); check('[6] لاعب بيرجع بوصلة جديدة كل 1.4ث: الحماية مرة كل 10ث، فأغلب الضربات بتوصل', x.landed >= 5 && x.held <= 3, { landed: x.landed, held: x.held }); }
{ const x = backs(20000, 6); check('[6ب] نت وحش فعلًا (بيقطع كل 20ث): كل رجوع محمي، مش مظلوم', x.held === 6 && x.landed === 0 && x.grants.every(Boolean), { held: x.held, landed: x.landed }); }
{ const x = backs(12000, 9); check('[6ج] 9 رجعات بين كل واحدة 12ث: أول 6 محمية والباقي من غير حماية (سقف الماتش)', x.held === 6 && x.landed === 3 && x.grants.slice(0, 6).every(Boolean) && x.grants.slice(6).every(g => !g), { grants: x.grants.map(Number).join(''), B: x.B.backN }); }
{ const x = backs(5000, 6); check('[6د] رجعات كل 5ث: حماية مرة كل 10ث بس (الرجعة التانية من غير)', x.grants.join() === 'true,false,true,false,true,false', { grants: x.grants.map(Number).join('') }); }

// 7) ماتش فرق: زميل خرج بـbye: نتيجة فريقه ماتنقصش (المجموع والهدف وشاشة النتيجة)، عند الحَكَم وكل العملاء، وهو مايتحسبش مرتين لو رجع
const teamSum = (L, t) => L.filter(p => p.team === t).reduce((s, p) => s + p.kills, 0);
const teams = async n => { const w = await setup(n), { h } = w; h.send({ t: 'mode', mode: 'teams' }); await wait(300); const L = Object.values(h.players); L.forEach((p, i) => p.team = i % 2); await play(w); return { ...w, L }; };
{ const w = await teams(4), { h, gs, L } = w; const A = L[0], X = L.find(p => p.team === 0 && p !== A), V = L.find(p => p.team === 1); X.kills = 5; V.deaths = 5; h.lobby(); await wait(150); const tot = () => Object.values(h.players).filter(p => p.team === 0).reduce((s, p) => s + p.kills, 0), b = tot(); const g = gs.find(x => x.id === X.id); g.close(); await until(() => X.out, 3000);
  check('[7] زميل خرج: نقط فريقه مابتنقصش عند الحَكَم، وهو بيتعلّم بعيد (مش بيتشال)', tot() === b && X.away > 0 && X.out === true, { قبل: b, بعد: tot() });
  const rest = gs.filter(x => x !== g); await until(() => rest.every(x => x.list.find(p => p.id === X.id)?.kills === 5), 3000);
  await until(() => rest.every(x => has(x, 'away').some(m => m.id === X.id)), 3000); check('[7ب2] الباقيين اتبلّغوا away بـout:true (الواجهة تكتب «خرج» مش «النت قطع عنده»)', rest.every(x => has(x, 'away').some(m => m.id === X.id && m.on === true && m.out === true)), rest.map(x => has(x, 'away').map(m => m.out)));
  check('[7ب] وكل العملاء شايفين نقطه في قايمتهم (مجموع الفريق عندهم = عند الحَكَم)، ومفيش left بتشيله', rest.every(x => teamSum(x.list, 0) === b && !has(x, 'left').some(m => m.id === X.id)), rest.map(x => teamSum(x.list, 0)));
  // ضيف جديد (نفس الـtag) في نص الماتش: مرفوض (playing)، مش بيتحسب مرتين
  const late = new Room(() => { }); const err = await late.join(h.code, 'متأخر').then(() => null, e => e.message); late.close(); check('[7ج] الراجع في نص الماتش: مرفوض، وقتلاته مابتتحسبش تاني', err === 'playing' && tot() === b, err);
  V.hp = 1; V.sh = 0; V.safe = 0; A.safe = 0; h.last = {}; h.handle('host', { t: 'hit', target: V.id, w: A.kit.main, dist: 3, part: 'head' }); h.end(); await wait(400);
  const e = has(h, 'end').at(-1), ge = has(rest[0], 'end').at(-1);
  check('[7د] شاشة النتيجة: نفس المجموع عند الحَكَم والضيف، وفيها الخارج بنقطه', e && ge && teamSum(e.players, 0) === b + 1 && teamSum(ge.players, 0) === b + 1 && !!ge.players.find(p => p.id === X.id && p.kills === 5), [e && teamSum(e.players, 0), ge && teamSum(ge.players, 0)]);
  check('[7هـ] بعد end: الخارج اتشال من الغرفة واللوبي، والراجع بعدها من صفر', !h.players[X.id] && h.view().length === 3 && rest.every(x => x.list.length === 3), [Object.keys(h.players).length, rest.map(x => x.list.length)]);
  const again = new Room(() => { }); await again.join(h.code, 'رجع'); check('[7و] رجع بعد الماتش: لاعب جديد، قتلاته صفر', h.players[again.id]?.kills === 0 && h.players[again.id]?.team !== undefined, h.players[again.id]?.kills); again.close(); down(w); }
// 7ز) الهدف: مجموع الفريق بيعدّ نقط اللي خرج (14 + قتلة = 15 = الهدف)، فالماتش بيخلص
{ const w = await teams(4), { h, gs, L } = w; const A = L[0], X = L.find(p => p.team === 0 && p !== A), V = L.find(p => p.team === 1); X.kills = h.goal - 1; const g = gs.find(x => x.id === X.id); g.close(); await until(() => X.out, 3000);
  V.hp = 1; V.sh = 0; V.safe = 0; A.safe = 0; h.last = {}; h.handle('host', { t: 'hit', target: V.id, w: A.kit.main, dist: 3, part: 'head' }); await wait(300);
  check('[7ز] الهدف بيحسب نقط اللي خرج: end مرة واحدة، والفريق 0 = الهدف', T(h, 'end') === 1 && teamSum(has(h, 'end')[0].players, 0) === h.goal && h.phase === 'lobby', { goal: h.goal, end: T(h, 'end') }); down(w); }
// 7ح) آخر لاعب في فريق خرج وعليه قتلات: الماتش بيخلص (مفيش فريق تاني)، والنتيجة فيها نقطه
{ const w = await teams(3), { h, gs, L } = w; const mine = L.filter(p => p.team === 1); mine.forEach(p => { p.kills = 0; }); const X = mine[0]; X.kills = 4; const g = gs.find(x => x.id === X.id); const others = gs.filter(x => x !== g); g.close(); await until(() => T(h, 'end') === 1 || false, 3000);
  const e = has(h, 'end')[0]; check('[7ح] خروج آخر لاعب في الفريق: end بنتيجة فيها قتلاته', !!e && e.players.find(p => p.id === X.id)?.kills === 4 && h.phase === 'lobby' && !h.players[X.id] || mine.length === 0, e?.players.map(p => [p.team, p.kills])); down(w); }

// 8) لاعب خرج في العدّ التنازلي وفضل واحد: الماتش مابدأش. الكل يرجع الغرفة برسالة (end بـabort)، من غير نتيجة «تعادل 0-0». وبعد ما يبدأ بجد: end عادية من غير abort
{ const w = await setup(2), { h, gs } = w, g = gs[0]; h.begin(); await until(() => g.phase === 'play', 8000); g.close(); await until(() => T(h, 'end') > 0, 3000); const e = has(h, 'end')[0];
  check('[8] خرج في العدّ وفضل واحد: end بـabort left وكل النتايج صفر، والغرفة في اللوبي', e?.abort === 'left' && e.players.every(p => p.kills === 0 && p.deaths === 0) && h.phase === 'lobby' && T(h, 'end') === 1, { abort: e?.abort, n: e?.players.length }); down(w); }
{ const w = await setup(2), { h, gs } = w, g = gs[0]; await play(w); g.close(); await until(() => T(h, 'end') > 0, 3000); const e = has(h, 'end')[0];
  check('[8ب] خرج بعد ما الماتش بدأ بجد: end عادية (نتيجة)، من غير abort', !!e && e.abort === undefined && T(h, 'end') === 1, { abort: e?.abort }); down(w); }
{ const w = await setup(3), { h, gs } = w; h.begin(); await until(() => gs.every(g => g.phase === 'play'), 8000); gs[0].close(); await wait(400);
  check('[8ج] خرج في العدّ وفضل اتنين: الماتش كمّل، مفيش end', T(h, 'end') === 0 && h.phase === 'play' && Object.keys(h.players).length === 2, { phase: h.phase }); down(w); }

// 9) قفزة ساعة صاحب الغرفة (ضبط تلقائي، تغيير بالإيد): مدة الماتش والموت والرجوع على الساعة الرتيبة. الاختبار بيحقن performance.now المزيّفة، والقفزة في Date.now
{ setMono(true); const pn = performance.now; let P = 5e5; performance.now = () => P;
  const r = new Room(() => { }); r.isHost = true; r.id = 'host'; r.add('host', 'h'); r.fromClient(sock(), { t: 'hello', v: PROTO, name: 'A' }); r.fromClient(sock(), { t: 'hello', v: PROTO, name: 'B' });
  const A = Object.values(r.players).find(p => p.name === 'A'), B = Object.values(r.players).find(p => p.name === 'B'); r.handle('host', { t: 'start' }); const t0 = r.t0; P += 5000;   // العدّ خلص (4000)
  for (const p of Object.values(r.players)) { p.safe = 0; r.seen[p.id] = 0; } r.conns = {}; B.hp = 1; B.sh = 0; r.last = {}; r.handle(A.id, { t: 'hit', target: B.id, w: A.kit.main, dist: 3, part: 'head' }); const dead = !B.alive, back = B.back;
  clk.skip(10 * 60000); r.tick(); const afterJump = { phase: r.phase, alive: B.alive, t1: r.t1 - t0 };   // ساعة الحيطة قفزت 10 دقايق
  P += 4200; r.tick(); const respawned = B.alive; P += LENms; r.tick();
  check('[9] قفزة ساعة الجهاز 10 دقايق في نص الماتش: الماتش كمّل والميت لسه ميت، والرجوع بعد مدته على الرتيبة، والنهاية بعد مدة الماتش', dead && afterJump.phase === 'play' && !afterJump.alive && respawned && r.phase === 'lobby', { dead, afterJump, respawned, end: r.phase });
  performance.now = pn; setMono(false); r.close(); }

// 10) Box.push على ساعة الغرفة (مش Date.now): ساعة الجهاز بتقفز والـBox بيتنده بـnow من ساعة الغرفة. لو push قارن Date.now بـthis.at: ثغرة معدّل (كل push بيطلع على طول)
{ let T = 5e5; const out = []; const b = new Box(m => out.push(m), () => null, 100, 50, 'pulse', () => T); b.flush(T, true); const dj = Date.now; Date.now = () => dj() + 3600e3;
  b.push({ t: 'a' }); const wait1 = b.due - T; clearTimeout(b.timer); b.q = []; Date.now = dj;
  check('[10] Box.push بعد قفزة ساعة الجهاز ساعة: لسه منتظر gap من ساعة الغرفة (مش بيطلع على طول)', wait1 >= 90 && wait1 <= 110, { wait1 }); }

// 11) lobby بـmid جديد وphase play من غير ما start وصلني: ماينفعش يحدّث mid، عشان الـsync اللي بعده يتعرّف إنه ماتش فاتني
{ const g = new Room(() => { }), ev = []; g.on = m => ev.push(m); const P = [{ id: 'a', name: 'أ', hp: 100, kills: 0, deaths: 0, alive: true, team: 0 }];
  g.apply({ t: 'start', mid: 1, wait: 0, len: 100, mode: 'ffa', goal: 10, players: P }); g.apply({ t: 'lobby', mid: 2, phase: 'play', mode: 'ffa', players: P }); g.apply({ t: 'sync', mid: 2, phase: 'play', mode: 'ffa', goal: 10, wait: 0, len: 50, players: P });
  const s = ev.at(-1); check('[11] lobby بـmid 2 وphase play (start ضاع) وبعده sync mid 2: بيتعامل كـstart rejoin', s?.t === 'start' && s.rejoin === true && g.mid === 2, { t: s?.t, mid: g.mid });
  const g2 = new Room(() => { }), ev2 = []; g2.on = m => ev2.push(m); g2.apply({ t: 'lobby', mid: 0, phase: 'lobby', mode: 'ffa', players: P }); g2.apply({ t: 'lobby', mid: 0, phase: 'lobby', mode: 'ffa', players: P }); check('[11ب] lobby الأول بيحدّد mid (من غير ما أعرف قبله)، وبعده نفس mid عادي', g2.mid === 0 && ev2.every(m => m.t === 'lobby')); }

// 12) backGrant مع ساعة صغيرة (<10000): أول منحة لازم تتقبل
{ const p = {}; check('[12] backGrant بساعة محقونة صغيرة: أول منحة تتقبل، والتانية بعد أقل من 10ث لأ، وبعد 10ث آه', backGrant(p, 5) === true && backGrant(p, 3000) === false && backGrant(p, 10005) === true, { backAt: p.backAt, n: p.backN }); }

console.log(`\n${total - bad}/${total} نجحوا${bad ? '، ' + bad + ' وقعوا' : ''}`); for (const r of rooms) try { r.close(); } catch { } process.exit(bad ? 1 : 0);
