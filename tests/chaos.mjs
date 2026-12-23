// فوضى الشبكة (SHIP 3.8): الكود الحقيقي (js/net.js) على Peer وهمي بتأخير وفقد وقطع، من غير متصفح.   node tests/chaos.mjs   SPEED=تسريع الوقت (5)   ONLY=رقم الحالة
// القاعدة: كل حالة ليها نهاية واضحة للاعب: يرجع للغرفة (sync)، أو يطلع له lost برسالة، أو الدخول يفشل بسبب معروف. مفيش لاعب واقف من غير نهاية في حد زمني مكتوب.
// الوقت هنا «افتراضي»: SPEED=5 يعني ثانية حقيقية = 5 ثواني للكود. الحدود المكتوبة كلها بالثواني الافتراضية (اللي اللاعب بيعيشها).
// الفقد في قناة WebRTC الموثوقة بيتحوّل تأخير (إعادة إرسال) مش ضياع، فده الافتراضي. «ضياع فعلي» (model hard) بيتجرّب في المصافحة بس: ده أسوأ من الواقع.
// شاشات التطبيق نفسها (زرار شغّال بعد القطع) مش هنا: ده بتاع tests/slow.mjs وtests/lobby.mjs في المتصفح. الجدول في آخر التشغيل.
import { readFileSync } from 'node:fs';
import { Room, PROTO } from '../js/net.js';
import { AWAY_PLAY, HOLD_LOBBY, MUTE, WHY } from '../js/rules/link.js';
import { install, net, raw, unreg, rereg, clock, wait, until, seeded, Peer } from './netmock.mjs';
const K = +(process.env.SPEED || 5), clk = clock(K), ONLY = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null; install();
const SEED = +(process.env.SEED || 7), rnd = net.rnd = seeded(SEED); net.seed = SEED; console.log(`SEED=${SEED}  (SEED=رقم يعيد نفس التشغيلة: الضياع الفعلي بيتحدد من البذرة ونوع الرسالة وترتيبها، مش من توقيت الجهاز)`);
const NETERR = [...readFileSync(new URL('../js/main.js', import.meta.url), 'utf8').match(/const NETERR = \{([^\n]*?)\};/)[1].matchAll(/(?:^|,)\s*'?([\w-]+)'?\s*:/g)].map(m => m[1]).concat(['closed', 'bye', 'away']);   // الرسايل اللي main.js عارف يترجمها، والباقي بيطلع «النت مش واصل، جرّب تاني»
let bad = 0, total = 0; const rows = [];
const check = (n, ok, v) => { total++; if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); return ok; };
const rooms = [], S = n => !ONLY || ONLY.includes(n), real = clk.real, started = real();
const alive = h => { for (const id in h.seen) h.seen[id] = Date.now(); for (const r of rooms) if (r.heard) r.heard = Date.now(); };
const calm = () => { net.keep = []; net.dead = false; net.loss = 0; net.delay = [1, 1]; net.model = 'reliable'; };
const has = (g, t) => g.ev.filter(m => m.t === t);
const T = (g, t) => has(g, t).length;
async function mkHost(name = 'سلمى') { const h = new Room(m => h.ev.push(m)); h.ev = []; rooms.push(h); h.code = await h.host(name); return h; }
async function mkGuest(h, name, role) { const g = new Room(m => g.ev.push(m)); g.ev = []; rooms.push(g); await g.join(h.code, name, undefined, role); return g; }
async function setup(n, phase) {
  const h = await mkHost(), gs = []; for (let i = 1; i < n; i++) gs.push(await mkGuest(h, 'لاعب' + i));
  await until(() => gs.every(g => g.list?.length === n), 20000);
  if (phase !== 'lobby') { h.begin(); await until(() => gs.every(g => g.phase === 'play'), 10000); if (phase !== 'count') { clk.skip(h.t0 - Date.now() + 1100); alive(h); } }
  if (phase === 'result') { h.end(); await until(() => gs.every(g => g.phase === 'lobby'), 10000); }
  return { h, gs, n, phase };
}
const down = w => { calm(); for (const r of [w.h, ...w.gs]) { try { r.close(); } catch { } } };
const PHASES = ['lobby', 'count', 'play', 'result'], AR = { lobby: 'اللوبي', count: 'العدّ', play: 'الماتش', result: 'النتيجة' };
const row = (no, what, happens, test) => rows.push([no, what, happens, test]);
const settle = async (f, s) => until(f, s * 1000);   // s ثواني افتراضية

// ===== 1) تأخير 50 لـ800ms وفقد 5 لـ30%: ماتش كامل من دخول لنتيجة =====
if (S(1)) for (const [loss, model, keep = []] of [[.05, 'reliable'], [.15, 'reliable'], [.30, 'reliable'], [.15, 'hard'], [.15, 'hard', ['hello', 'welcome', 'full', 'lobby', 'start', 'end']]]) {
  net.conns = 0; net.keep = keep; net.delay = [50, 800]; net.loss = loss; net.model = model; const tag = `تأخير 50-800ms وفقد ${loss * 100}% (${model === 'hard' ? keep.length ? 'ضياع فعلي جوه الماتش بس' : 'ضياع فعلي' : 'إعادة إرسال'})`;
  const h = await mkHost(), gs = [], fails = []; net.retx = net.lost = 0;
  for (let i = 1; i <= 3; i++) { try { gs.push(await mkGuest(h, 'لاعب' + i)); } catch (e) { fails.push(e.message); } }   // المصافحة نفسها ممكن تفشل بالضياع الفعلي: لازم برسالة معروفة
  const knownFail = fails.every(f => NETERR.includes(f)); const all = [h, ...gs];
  await settle(() => gs.every(g => g.list?.length === 1 + gs.length), 40);
  if (gs.length > 1) {
    for (const [i, g] of gs.entries()) { g.send({ t: 'kit', main: 'dabbour', side: 'ladgha', kit: 'flash', vest: 'heavy', helmet: true }); g.send({ t: 'ready', on: true }); }
    await wait(3000); h.send({ t: 'start' }); const began = await settle(() => gs.every(g => g.phase === 'play' || T(g, 'lost')), 40);
    if (began) { await wait(5000); clk.skip(h.t0 - Date.now() + 1100); alive(h); for (let r = 0; r < 12; r++) { for (const q of Object.values(h.players)) if (q.alive && q.hp > 30) q.hp = 30; h.last = {}; for (const p of Object.values(h.players)) p.fired = []; for (const g of gs) { const q = pickOne(gs.concat(h).filter(x => x !== g)); g.send({ t: 'hit', target: q.id, w: 'dabbour', dist: 4, part: 'chest' }); } await wait(900); } }
    h.end(); await settle(() => gs.every(g => g.phase === 'lobby' || T(g, 'lost')), 60);
  }
  const fin = g => T(g, 'end') >= 1 || has(g, 'sync').some(m => m.phase === 'lobby') && g.phase === 'lobby', ends = gs.filter(g => T(g, 'end') >= 1), lost = gs.filter(g => T(g, 'lost')), stuck = gs.filter(g => g.phase === 'play' && !T(g, 'lost') && !T(g, 'cut'));
  const same = ends.length < 2 || ends.every(g => JSON.stringify(has(g, 'end')[0].players.map(p => [p.id, p.kills, p.deaths]).sort()) === JSON.stringify(has(ends[0], 'end')[0].players.map(p => [p.id, p.kills, p.deaths]).sort()));
  const sumK = ends[0] && has(ends[0], 'end')[0].players.reduce((s, p) => s + p.kills, 0), sumD = ends[0] && has(ends[0], 'end')[0].players.reduce((s, p) => s + p.deaths, 0);
  check(`[1] ${tag}: كل لاعب انتهى بنتيجة (end) أو رسالة (lost)، ولا واحد واقف في الماتش`, !stuck.length && knownFail && (gs.length < 2 || gs.every(g => fin(g) || T(g, 'lost'))), { دخل: gs.length, فشل: fails, end: ends.length, حالة: gs.map(g => [g.phase, T(g, 'cut'), T(g, 'sync'), T(g, 'end'), !!g.up, g.over]), lost: lost.map(g => has(g, 'lost')[0].why), واقف: stuck.length, إعادة_إرسال: net.retx, ضاع: net.lost });
  check(`[1] ${tag}: النتيجة واحدة عند كل اللي استلموها، والقتلات = الوقعات`, same && sumK === sumD, { sumK, sumD });
  row(1, tag, 'ماتش كامل (دخول، تجهيز، عدّ، ضرب، نتيجة): اللي النت وقّعه بيطلع له lost أو بيرجع، والباقي نتيجة واحدة', 'chaos.mjs [1]'); for (const r of all) try { r.close(); } catch { } calm();
}
function pickOne(a) { return a[Math.floor(rnd() * a.length)]; }

// ===== 2) قطع ورجوع في كل مرحلة =====
for (const ph of PHASES) if (S(2)) {
  // 2أ) الوصلة اتقفلت (النت اتبدّل مثلًا): الرجوع لنفس المكان
  { const w = await setup(3, ph), g = w.gs[0], id = g.id; w.h.players[id].kills = 2; const before = { id, kills: w.h.players[id].kills, n: Object.keys(w.h.players).length, slot: w.h.players[id].slot };
    g.up.close(); const back = await settle(() => T(g, 'sync') > 0 && !w.h.players[id]?.away, 15);
    check(`[2] قطع وقفل الوصلة في ${AR[ph]}: نفس المكان والنتيجة، ورجعله حالة الغرفة`, back && T(g, 'cut') >= 1 && g.id === id && w.h.players[id].slot === before.slot && w.h.players[id].kills === 2 && Object.keys(w.h.players).length === before.n && g.phase === w.h.phase && !T(g, 'lost'), { cut: T(g, 'cut'), sync: T(g, 'sync'), lost: T(g, 'lost'), away: w.h.players[id]?.away });
    down(w); }
  // 2ب) النت صامت (من غير close): بيتكشف بعد 4 ثواني، وبيرجع لما النت يرجع
  { const w = await setup(3, ph), g = w.gs[0], id = g.id; net.dead = true; await wait(MUTE + 2500); const cutSeen = T(g, 'cut') >= 1 && w.h.players[id]?.away; net.dead = false;
    const back = await settle(() => T(g, 'sync') > 0 && !w.h.players[id]?.away, 25);
    check(`[2] نت صامت 6.5 ثانية في ${AR[ph]}: اتكشف (cut عند اللاعب، بعيد عند الحَكَم) ورجع من نفسه`, !!cutSeen && back && !T(g, 'lost') && w.h.players[id], { cutSeen: !!cutSeen, back, lost: has(g, 'lost')[0]?.why });
    down(w); }
  // 2ج) غياب أطول من الصبر: نهاية واضحة (lost) عند اللاعب، ومكانه بيتفضّى عند الحَكَم
  { const w = await setup(3, ph), g = w.gs[0], id = g.id, budget = ph === 'lobby' || ph === 'result' ? HOLD_LOBBY : AWAY_PLAY; net.dead = true; const t0 = Date.now();
    const ended = await settle(() => T(g, 'lost') > 0, budget / 1000 + 30); const took = (Date.now() - t0) / 1000; net.dead = false; await wait(1500);
    const why = has(g, 'lost')[0]?.why;
    check(`[2] نت واقع ${Math.round(budget / 1000)}+ ثانية في ${AR[ph]}: بيطلع lost برسالة في ${Math.round(budget / 1000 + 20)} ثانية، ومش بيفضل معلّق`, ended && took <= budget / 1000 + 25 && (WHY.includes(why) || NETERR.includes(why)) && g.over, { ended, took: Math.round(took), why, cuts: T(g, 'cut') });
    check(`[2] ... والحَكَم فضّى مكانه (${AR[ph]})`, await settle(() => !w.h.players[id], 90), { players: Object.keys(w.h.players).length });
    down(w); }
  if (ph === 'lobby') row(2, 'قطع الوصلة (close)، نت صامت 6.5ث، نت واقع أكتر من الصبر: في اللوبي والعدّ والماتش والنتيجة', 'يرجع لنفس مكانه (sync)، أو lost برسالة بعد 20ث في الماتش و64ث في اللوبي والنتيجة', 'chaos.mjs [2] × 4 مراحل × 3');
}

// ===== 3) صاحب الغرفة يخرج، أو تبويبه ينام =====
for (const ph of PHASES) if (S(3)) {
  { const w = await setup(3, ph); w.h.close(); const ok = await settle(() => w.gs.every(g => T(g, 'lost') === 1), 5);
    check(`[3] صاحب الغرفة خرج بقصد في ${AR[ph]}: كل لاعب بيطلع له lost (bye) في 5 ثواني`, ok && w.gs.every(g => has(g, 'lost')[0].why === 'bye'), w.gs.map(g => has(g, 'lost')[0]?.why)); down(w); }
  { const w = await setup(3, ph); w.h.bye = () => { }; w.h.close(); const budget = ph === 'lobby' || ph === 'result' ? HOLD_LOBBY : AWAY_PLAY; const ok = await settle(() => w.gs.every(g => T(g, 'lost') === 1), budget / 1000 + 30);
    check(`[3] تبويب صاحب الغرفة اتقتل (من غير bye) في ${AR[ph]}: اللاعبين بيحاولوا ويطلع لهم lost برسالة في ${Math.round(budget / 1000 + 30)} ثانية`, ok && w.gs.every(g => T(g, 'cut') >= 1 && (WHY.includes(has(g, 'lost')[0].why))), w.gs.map(g => [T(g, 'cut'), has(g, 'lost')[0]?.why])); down(w); }
  // تبويب صاحب الغرفة نايم (مؤقّتاته واقفة، مفيش حد بيرد) ثم بيصحى: لو اللاعبين لسه صابرين بيرجعوا، ولو لا lost
  for (const [sec, back] of [[9, true], [Math.round((ph === 'lobby' || ph === 'result' ? HOLD_LOBBY : AWAY_PLAY) / 1000) + 12, false]]) {
    const w = await setup(3, ph), h = w.h, conns = Object.values(h.conns); clearInterval(h.timer); clearInterval(h.beats); const pr = h.peer; unreg(pr); for (const c of conns) { c.dead = true; c.other.dead = true; }
    await wait(sec * 1000); h.timer = setInterval(() => h.tick(), 250); h.beats = setInterval(() => h.beat(), 100); rereg(pr);
    const out = await settle(() => w.gs.every(g => T(g, 'sync') > 0 || T(g, 'lost')), 40); const okBack = w.gs.every(g => T(g, 'sync') > 0 && !T(g, 'lost')), okLost = w.gs.every(g => T(g, 'lost') === 1 && T(g, 'cut') >= 1);
    check(`[3] تبويب صاحب الغرفة نام ${sec} ثانية في ${AR[ph]} وصحي: ${back ? 'اللاعبين رجعوا' : 'اللاعبين اتقال لهم lost'}`, out && (back ? okBack : okLost), { رجعوا: okBack, lost: w.gs.map(g => has(g, 'lost')[0]?.why), cuts: w.gs.map(g => T(g, 'cut')) }); down(w);
  }
  if (ph === 'lobby') row(3, 'صاحب الغرفة: خرج بقصد / التبويب اتقتل من غير bye / نام 9ث وصحي / نام أكتر من الصبر', 'bye: lost فورًا. اتقتل: cut ثم lost بعد الصبر. نام قصير: الكل بيرجع. نام طويل: lost', 'chaos.mjs [3] × 4 مراحل × 4');
}

// ===== 4) نسختين مختلفتين في نفس الغرفة =====
if (S(4)) {
  const fake = async (reply) => { const code = String(10000 + Math.floor(rnd() * 80000)); const p = new Peer('darb-nar-v2-' + code); p.on('connection', c => c.on('data', m => { if (m?.t === 'hello') reply(c, m); })); return code; };
  const tryJoin = async (code, ms = 20000) => { const g = new Room(() => { }); rooms.push(g); try { await g.join(code, 'نور'); g.close(); return { ok: true }; } catch (e) { g.close(); return { err: e.message, v: e.v, type: e.type }; } };
  let r = await tryJoin(await fake((c) => c.send({ t: 'full', why: 'version', v: 5 }))); check('[4] صاحب غرفة نسخة 5 (قديمة): الدخول بيفشل برسالة version ومعاها v=5 (الشاشة تقول «صاحبك على نسخة قديمة»)', r.err === 'version' && r.v === 5, r);
  r = await tryJoin(await fake((c) => c.send({ t: 'welcome', id: 'p1', v: PROTO + 1 }))); check('[4] صاحب غرفة نسخة أحدث: version ومعاها v=' + (PROTO + 1) + ' (الشاشة تقول «حدّث اللعبة»)', r.err === 'version' && r.v === PROTO + 1, r);
  r = await tryJoin(await fake((c) => c.send({ t: 'welcome', id: 'p1' }))); check('[4] صاحب غرفة 0.4 (من غير v في welcome): version', r.err === 'version', r);
  r = await tryJoin(await fake((c) => c.send({ t: 'welcome', v: PROTO }))); check('[4] welcome من غير معرّف: الدخول بيفشل برسالة مفهومة (مش لاعب بمعرّف undefined)', !r.ok && NETERR.includes(r.err), r);
  r = await tryJoin(await fake((c) => c.send({ t: 'welcome', id: { x: 1 }, v: PROTO }))); check('[4] welcome بمعرّف كائن: بيفشل برسالة', !r.ok && NETERR.includes(r.err), r);
  r = await tryJoin(await fake((c) => c.send('hello'))); check('[4] صاحب غرفة بيرد بنص: timeout بعد 15 ثانية (الشاشة تقول «الغرفة مش بترد»)', r.err === 'timeout', r);
  r = await tryJoin(await fake(() => { })); check('[4] صاحب غرفة ساكت: timeout', r.err === 'timeout', r);
  r = await tryJoin('99999'); check('[4] رقم غرفة مالوش صاحب: peer-unavailable (الشاشة تقول «مفيش غرفة بالرقم ده»)', r.type === 'peer-unavailable' || r.err === 'peer-unavailable', r);
  { const h = await mkHost(); const o = raw(h.code, { t: 'hello', name: 'قديم', v: PROTO - 1 }); await until(() => o.got.length, 4000); const f = o.got[0]; check('[4] لاعب نسخة قديمة على صاحب غرفة جديد: full why=version v=' + PROTO + '، ومفيش مكان اتحجز', f?.t === 'full' && f.why === 'version' && f.v === PROTO && Object.keys(h.players).length === 1, f); h.close(); }
  row(4, 'نسختين: صاحب غرفة قديم / أحدث / 0.4 / welcome باظ / ساكت / رقم غلط، ولاعب قديم عند حَكَم جديد', 'الدخول بيفشل برسالة معروفة (version ومعاها v، timeout، peer-unavailable)، مفيش مكان محجوز', 'chaos.mjs [4]');
}

// ===== 5) نفس الاسم مرتين =====
if (S(5)) {
  const h = await mkHost('نور'), a = await mkGuest(h, 'نور'), b = await mkGuest(h, 'نور'); await until(() => b.list?.length === 3, 5000);
  const names = b.list.map(p => p.name), ids = new Set(b.list.map(p => p.id)), slots = new Set(b.list.map(p => p.slot));
  check('[5] ثلاثة بنفس الاسم (صاحب الغرفة واتنين): ثلاث كروت بمعرّفات ومكانات مختلفة', names.every(n => n === 'نور') && ids.size === 3 && slots.size === 3, { names, ids: ids.size });
  a.send({ t: 'ready', on: true }); await until(() => b.list.find(p => p.id === a.id)?.ready, 3000); check('[5] جاهز عند واحد مايبقاش جاهز عند التاني بنفس الاسم', b.list.find(p => p.id === a.id).ready && !b.list.find(p => p.id === b.id).ready);
  // نفس اللاعب دخل مرتين (الرد الأول تاه): نفس tag = نفس المكان، مش كارت تاني
  const o = raw(h.code, { t: 'hello', v: PROTO, name: 'نور', tag: a.hi.tag }); await until(() => o.got.some(m => m.t === 'welcome'), 3000); const wel = o.got.find(m => m.t === 'welcome');
  check('[5] نفس الـtag من وصلة تانية: نفس المعرّف ونفس المكان، والعدد زي ما هو (3)', wel?.id === a.id && Object.keys(h.players).length === 3, { same: wel?.id === a.id, n: Object.keys(h.players).length });
  b.close(); await until(() => !h.players[b.id], 3000); check('[5] واحد منهم (بنفس الاسم) خرج: التاني لسه في الغرفة بكارته، وكارت الخارج اتشال', !!h.players[a.id] && !h.players[b.id] && Object.keys(h.players).length === 2, Object.values(h.players).map(p => p.name));
  row(5, 'نفس الاسم مرتين (ومع اسم صاحب الغرفة)، ونفس الـtag من وصلة تانية', 'كروت منفصلة بمعرّفات مختلفة، والـtag نفسه بيرجّع نفس المكان من غير كارت زيادة', 'chaos.mjs [5]'); for (const r of [h, a]) try { r.close(); } catch { }
}

// ===== 6) لاعب تاسع، وماتش شغّال =====
if (S(6)) {
  const h = await mkHost(), gs = []; for (let i = 1; i < 8; i++) gs.push(await mkGuest(h, 'ل' + i)); await until(() => gs.every(g => g.list?.length === 8), 8000);
  const err = async () => { const g = new Room(() => { }); rooms.push(g); try { await g.join(h.code, 'تاسع'); return { ok: g }; } catch (e) { g.close(); return { err: e.message }; } };
  let r = await err(); check('[6] لاعب تاسع: بيرجع برسالة full (الشاشة: «الغرفة مليانة»)، والغرفة لسه 8', r.err === 'full' && Object.keys(h.players).length === 8, { r: r.err, n: Object.keys(h.players).length });
  gs[6].close(); await until(() => Object.keys(h.players).length === 7, 4000); r = await err(); check('[6] واحد خرج: التاسع (بعد المحاولة التانية) بيدخل', !!r.ok && Object.keys(h.players).length === 8, r.err); r.ok?.close();
  await until(() => Object.keys(h.players).length === 7, 4000); h.begin(); await until(() => gs.slice(0, 6).every(g => g.phase === 'play'), 5000); r = await err(); check('[6] لاعب جديد والماتش شغّال: playing (الشاشة: «الماتش شغّال، استنى يخلص»)', r.err === 'playing', r.err); r.ok?.close();
  row(6, 'لاعب تاسع / ماتش شغّال', 'full أو playing برسالة، ومكان بيتفضّى لما حد يخرج', 'chaos.mjs [6]'); for (const x of [h, ...gs]) try { x.close(); } catch { }
}

// ===== 7) موبايل نايم (قفل شاشة، مكالمة، الصفحة في الخلفية) =====
if (S(7)) for (const ph of ['lobby', 'play']) {
  const w = await setup(3, ph), g = w.gs[0], id = g.id; clearInterval(g.beats); g.up1.stop(); g.up.dead = true; g.up.other.dead = true;
  await wait(7000); g.beats = setInterval(() => g.alive(), 100); g.up.dead = g.up.other.dead = false;   // صحي: المؤقّتات رجعت والوصلة لسه فاتحة
  const back = await settle(() => T(g, 'sync') > 0 && !w.h.players[id]?.away, 20);
  check(`[7] موبايل نايم 7 ثواني في ${AR[ph]} (الصفحة واقفة، الوصلة لسه فاتحة): بيصحى ويرجع لنفس مكانه من غير lost`, back && !T(g, 'lost') && g.id === id && g.phase === w.h.phase, { sync: T(g, 'sync'), cut: T(g, 'cut'), lost: T(g, 'lost'), away: w.h.players[id]?.away }); down(w);
  if (ph === 'lobby') row(7, 'موبايل لاعب نام 7 ثواني (قفل شاشة/مكالمة) والوصلة فاتحة', 'الحَكَم يعتبره بعيد، وعند الصحيان بيرجع بـsync لنفس مكانه', 'chaos.mjs [7] × اللوبي والماتش');
}

// ===== 8) قطع في وسط تبادل الضرب: النتيجة لسه واحدة =====
if (S(8)) {
  const w = await setup(4, 'play'), [a, b, c] = w.gs; const hit = (g, t) => { w.h.last = {}; g.send({ t: 'hit', target: t.id, w: 'kaser', dist: 3, part: 'head' }); };
  for (let i = 0; i < 6; i++) { hit(a, w.h); hit(b, c); await wait(250); if (i === 2) b.up.close(); if (i === 4) { net.dead = true; await wait(MUTE + 1000); net.dead = false; } }
  await settle(() => w.gs.every(g => !w.h.players[g.id]?.away), 30); alive(w.h); w.h.end(); await settle(() => w.gs.every(g => T(g, 'end') >= 1 || T(g, 'lost')), 30);
  const E = w.gs.filter(g => T(g, 'end')).map(g => JSON.stringify(has(g, 'end').at(-1).players.map(p => [p.id, p.kills, p.deaths]).sort()));
  check('[8] قطع وصلة ونت صامت أثناء الضرب: كل اللي وصلتله نتيجة، نتيجته واحدة زي الباقي', E.length >= 2 && new Set(E).size === 1 && w.gs.every(g => T(g, 'end') === 1 || T(g, 'lost')), { end: w.gs.map(g => T(g, 'end')), lost: w.gs.map(g => has(g, 'lost')[0]?.why), مختلف: new Set(E).size }); down(w);
  row(8, 'قطع وصلة ونت صامت وسط الضرب', 'اللي رجع بياخد sync، والنتيجة النهائية واحدة عند الكل', 'chaos.mjs [8]');
}

// ---------- الجدول ----------
if (process.env.TABLE !== '0') { console.log('\n| # | الحالة | اللي بيحصل | الاختبار |\n|---|---|---|---|'); for (const r of rows) console.log(`| ${r.join(' | ')} |`); }
console.log(`\nالوقت: ${Math.round((real() - started) / 1000)} ثانية حقيقية (تسريع ×${K})`);
console.log(`${total - bad}/${total} نجحوا${bad ? '، ' + bad + ' وقعوا' : ''}`); for (const r of rooms) try { r.close(); } catch { } process.exit(bad ? 1 : 0);
