// بروتوكول الغرف من غير متصفح: النسخ، الرفض، والمصافحة كاملة بين حَكَم وعميل على Peer وهمي في نفس العملية.
// بيشغّل Room بالكود الحقيقي. مفيش WebRTC ولا شبكة: node tests/proto.mjs
import { byId, damage } from '../js/weapons.js';
import { VESTS, dazzle } from '../js/gear.js';
import { Room, PROTO } from '../js/net.js';
import { unpack } from '../js/rules/pulse.js';
import { validSig } from '../js/look.js';
let off = 0; const real = Date.now.bind(Date); Date.now = () => real() + off;
let bad = 0; const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const wait = ms => new Promise(r => setTimeout(r, ms)), until = async (f, ms = 3000) => { const t = real(); while (!f()) { if (real() - t > ms) return false; await wait(10); } return true; };

// ---- Peer وهمي: نفس الواجهة اللي net.js بيستخدمها (on, connect, destroy, reconnect) ----
const reg = new Map();
class Ev { on(e, f) { (this.h ||= {})[e] = f; return this; } emit(e, ...a) { this.h?.[e]?.(...a); } }
class Conn extends Ev {
  constructor() { super(); this.open = false; this.log = []; }
  send(m) { const o = this.other; if (!this.open || !o || this.dead || o.dead) return; this.log.push(...unpack(m, 'up')); const c = structuredClone(m); setTimeout(() => o.emit('data', c), 1); }
  close() { if (!this.open) return; this.open = false; const o = this.other; setTimeout(() => { this.emit('close'); if (o?.open) { o.open = false; o.emit('close'); } }, 1); }
}
class Peer extends Ev {
  constructor(id) { super(); this.id = id; if (id) reg.set(id, this); setTimeout(() => this.emit('open'), 1); }
  connect(id) { const a = new Conn(), b = new Conn(); a.other = b; b.other = a; setTimeout(() => { const h = reg.get(id); if (!h) return this.emit('error', { type: 'peer-unavailable' }); b.open = a.open = true; h.emit('connection', b); a.emit('open'); }, 1); return a; }
  destroy() { reg.delete(this.id); } reconnect() { }
}
globalThis.Peer = Peer;
// عميل خام: بيبعت اللي عايزه ويسجّل اللي جاله
function raw(code, hello) { const p = new Peer(), got = []; const c = p.connect('darb-nar-v2-' + code); c.on('open', () => c.send(hello)); c.on('data', m => got.push(...unpack(m))); c.on('close', () => { c.closed = true; }); return { c, got, p }; }

const room = new Room(() => { }); const code = await room.host('سلمى'); const P = () => Object.values(room.players);
check('صاحب الغرفة: لاعب واحد والرقم ثابت', P().length === 1 && Number.isInteger(PROTO) && PROTO > 4, PROTO);

// 1) 0.4: hello من غير v
{ const o = raw(code, { t: 'hello', name: 'قديم' }); await until(() => o.got.length); const f = o.got[0];
  check('نسخة قديمة (من غير v): بتترفض برسالة full why=version', f?.t === 'full' && f.why === 'version' && f.v === PROTO, f);
  check('وماتدخلش الغرفة ومافيش وصلة معلّقة', P().length === 1 && Object.keys(room.conns).length === 0 && !o.got.some(m => m.t === 'welcome'));
  check('والوصلة بتتقفل من صاحب الغرفة', await until(() => o.c.closed, 2000)); }
for (const [n, v] of [['نسخة أقدم (4)', 4], ['نسخة 0.7 (5)', 5], ['نسخة أحدث', PROTO + 1], ['v نص', String(PROTO)], ['v عشري', PROTO + .5], ['v null', null], ['v كائن', {}]]) { const o = raw(code, { t: 'hello', name: 'x', v }); await until(() => o.got.length); check('hello ' + n + ': مرفوض', o.got[0]?.why === 'version' && P().length === 1, o.got[0]); }
// رفض الحَكَم الحقيقي للنسخة القديمة عند عميل جديد بيبعت hello من غير v: مفيش lost
{ const evs = []; const x = new Room(m => evs.push(m.t)); x.peer = new Peer(); const c = x.up = x.peer.connect('darb-nar-v2-' + code); c.on('open', () => c.send({ t: 'hello', name: 'ق' })); c.on('data', m => { if (m.t === 'full') x.refused = m.why; }); c.on('close', () => { if (!x.closed && x.id) x.on({ t: 'lost' }); }); await until(() => x.refused); await wait(500); check('الرفض الحقيقي ماتبعوش lost', x.refused === 'version' && !evs.length); }
// 2) وصلة ساكتة بتتقفل ومابتاخدش مكان
{ const p = new Peer(), c = p.connect('darb-nar-v2-' + code); let closed = false; c.on('close', () => { closed = true; }); await until(() => c.open); c.send({ t: 'ping' }); c.send({ t: 'hit', target: 'host' }); await wait(60); check('وصلة من غير hello: رسايلها بتتتجاهل ومابتاخدش مكان', P().length === 1 && Object.keys(room.conns).length === 0); c.close(); }
// 3) رسالة باظة قبل hello ماتكسرش حاجة
{ const o = raw(code, 'hello'); const o2 = raw(code, { t: 'hello', name: { toString: 1 }, v: PROTO }); await until(() => o2.got.length); check('hello باسم مش نص: بيدخل باسم افتراضي', o2.got[0]?.t === 'welcome' && P().some(p => p.name === 'لاعب'), P().map(p => p.name)); o2.c.send({ t: 'bye' }); check('bye: بيخرج على طول', await until(() => P().length === 1)); }
// 4) المصافحة السليمة
const cl = new Room(m => cl.ev.push(m)); cl.ev = []; await cl.join(code, 'نور');
check('نسخة جديدة: بتدخل، والـwelcome فيه v', cl.id && room.players[cl.id]?.name === 'نور', cl.id);
await until(() => cl.list?.length === 2); check('القايمة وصلت للعميل بـsh وgun', cl.list.length === 2 && cl.list.every(p => p.sh === 50 && 'gun' in p), cl.list.map(p => [p.name, p.hp, p.sh, p.gun]));
// الاسم القديم يفضل شغال: hello فيه name وكمان الحقول القديمة في الـlobby
check('lobby القديمة: نفس الحقول + الجديدة', ['id', 'name', 'hp', 'kills', 'deaths', 'alive', 'sigs', 'team'].every(k => k in cl.list[0]));
// السلاح النادر من اللوت (ARSENAL ت6): العميل الجديد بيقول في hello إنه يعرف يمسكه (rare: 1)، والحَكَم بيدّيه لده بس. حقل اختياري: PROTO زي ما هو
check('hello فيها rare: 1، والحَكَم عارف إن العميل ده يقدر ياخد سلاح نادر', room.players[cl.id]?.rareOk === true && room.players.host.rareOk === true);
{ const o = raw(code, { t: 'hello', name: 'قديمة', v: PROTO }); await until(() => o.got.some(m => m.t === 'welcome')); const id = o.got.find(m => m.t === 'welcome')?.id; check('hello من غير rare (0.9.1): بتدخل عادي، والحَكَم مابيدّيهاش سلاح نادر', id && room.players[id]?.rareOk === false, id); room.drop(id); await until(() => cl.list.length === 2); }
// 5) ماتش حقيقي صغير بين الاتنين
room.send({ t: 'kit', main: 'dabbour', side: 'ladgha', kit: 'flash', vest: 'mid', helmet: false }); cl.send({ t: 'kit', main: 'kaser', side: 'ladgha', kit: 'flash', vest: 'heavy', helmet: true }); cl.send({ t: 'ready', on: true }); await until(() => room.players[cl.id].ready && cl.list.find(p => p.id === cl.id).ready);
check('kit وready: وصلوا للحَكَم وللعميل، والقايمة اتحدّثت', room.players[cl.id].kit.vest === 'heavy' && cl.list.find(p => p.id === cl.id).kit.helmet === true && cl.list.find(p => p.id === 'host').kit.main === 'dabbour');
room.send({ t: 'start' }); await until(() => cl.ev.some(m => m.t === 'start')); off += 6000;
const st = cl.ev.find(m => m.t === 'start'); check('start: وصلت للعميل، ودرعه من سترته', st.wait === 4000 && st.mode === 'ffa' && st.players.find(p => p.id === cl.id).sh === VESTS.heavy.sh && st.players.find(p => p.id === cl.id).helm === true);
cl.send({ t: 'gun', w: 'kaser' }); room.send({ t: 'gun', w: 'dabbour' }); await until(() => cl.ev.some(m => m.t === 'gun'));
check('gun: العميل عرف سلاح صاحب الغرفة وبالعكس', cl.ev.find(m => m.t === 'gun')?.w === 'dabbour' && room.players[cl.id].gun === 'kaser' && cl.list.find(p => p.id === 'host').gun === 'dabbour');
const hev = []; room.on = m => hev.push(m);
cl.send({ t: 'shot', w: 'kaser', hd: 123 }); await until(() => hev.some(m => m.t === 'shot')); check('shot: وصلت لصاحب الغرفة بـid', hev.find(m => m.t === 'shot')?.id === cl.id && !cl.ev.some(m => m.t === 'shot'));
cl.send({ t: 'hit', target: 'host', w: 'kaser', zone: 'head', part: 'head', n: 1, dist: 8, hd: 90 }); await until(() => cl.ev.some(m => m.t === 'hp'));
const KH = damage(byId.kaser, 'head', 8); const hp = cl.ev.find(m => m.t === 'hp'); check('hit: hp راجعة للعميل بالحقول الجديدة (درع، جزء، اتجاه، مسافة)', hp.id === 'host' && hp.sh === 50 - KH && hp.hp === 100 && hp.sdmg === KH && hp.dmg === 0 && hp.part === 'head' && hp.hd === 90 && hp.dist === 8 && hp.from === cl.id, hp);
check('وعند صاحب الغرفة كمان', hev.some(m => m.t === 'hp' && m.id === 'host' && m.sh === 50 - KH) && cl.list.find(p => p.id === 'host').sh === 50 - KH);
room.send({ t: 'see', ids: [cl.id] }); await until(() => cl.ev.some(m => m.t === 'seen')); check('seen: وصلت للمشوف بس', cl.ev.find(m => m.t === 'seen')?.n === 1);
cl.send({ t: 'near', target: 'host', miss: .25, hd: 10, side: 1 }); await until(() => hev.some(m => m.t === 'near')); check('near: وصلت لصاحب الغرفة', hev.find(m => m.t === 'near')?.miss === .25);
// الفلاش من صاحب الغرفة للضيف والعكس. كل واحد بلّغ إنه شايف التاني
cl.send({ t: 'see', ids: ['host'] }); await until(() => room.players[cl.id].sees.includes('host'));
room.send({ t: 'toss', kind: 'flash', hd: 20 }); cl.send({ t: 'toss', kind: 'flash', hd: 200 }); await until(() => cl.ev.some(m => m.t === 'toss') && hev.some(m => m.t === 'toss')); off += 1000; room.seen[cl.id] = Date.now();
room.send({ t: 'boom', kind: 'flash', hits: [{ target: cl.id, d: 2 }] }); cl.send({ t: 'boom', kind: 'flash', hits: [{ target: 'host', d: 3 }] }); await until(() => cl.ev.some(m => m.t === 'flash' && m.id === cl.id) && hev.some(m => m.t === 'flash' && m.id === 'host')); const pw = d => Math.round(dazzle(d) * 100) / 100;
check('الفلاش: بيعمي الضيف وصاحب الغرفة بقوة المسافة', cl.ev.find(m => m.t === 'flash' && m.id === cl.id)?.power === pw(2) && hev.find(m => m.t === 'flash' && m.id === 'host')?.power === pw(3));
// حد الإرسال عند العميل بيتحترم على السلك فعلًا
{ const n0 = cl.up.log.filter(m => m.t === 'shot').length; for (let i = 0; i < 20; i++) cl.send({ t: 'shot', w: 'kaser', hd: 1 }); const sent = cl.up.log.filter(m => m.t === 'shot').length - n0; check('على السلك: shot مايزيدش عن 4 في الثانية', sent <= 4, sent); }
// كل رسالة صغيرة: مفيش حاجة تقيلة على الشبكة
{ const big = [...cl.up.log, ...reg.get('darb-nar-v2-' + code).h ? [] : []].filter(m => m.t !== 'sig').map(m => JSON.stringify(m).length); check('أكبر رسالة لعب بتتبعت أقل من 300 بايت', Math.max(...big) < 300, Math.max(...big)); }
// 6) لعبة شغّالة: لاعب جديد بيتقال له playing، وقديم بيتقال له version قبلها
{ const a = raw(code, { t: 'hello', name: 'متأخر', v: PROTO }); await until(() => a.got.length); check('ماتش شغّال: playing', a.got[0]?.why === 'playing'); const b = raw(code, { t: 'hello', name: 'قديم' }); await until(() => b.got.length); check('ماتش شغّال + نسخة قديمة: الرفض بسبب النسخة', b.got[0]?.why === 'version', b.got[0]); }
// 7) العميل الجديد على صاحب غرفة قديم (0.4 بيرد welcome من غير v)
{ const oldHost = new Peer('darb-nar-v2-77777'); oldHost.on('connection', c => c.on('data', m => { if (m.t === 'hello') c.send({ t: 'welcome', id: 'p1' }); })); const evs = []; const x = new Room(m => evs.push(m.t)); let err = null; await x.join('77777', 'جديد').catch(e => { err = e; }); await wait(60); check('صاحب غرفة قديم (welcome من غير v): الانضمام بيفشل بـversion من غير lost', err?.message === 'version' && err.v === undefined && !x.id && !evs.includes('lost'), [err?.message, evs]); x.close(); }
// 8) صاحب غرفة جديد بيرد full بسبب النسخة على عميل جديد من الغلط: بيظهر للمستخدم كلمة واضحة
{ const fake = new Peer('darb-nar-v2-88888'); fake.on('connection', c => c.on('data', () => c.send({ t: 'full', why: 'version', v: 99 }))); const evs = []; const x = new Room(m => evs.push(m.t)); let err = null; await x.join('88888', 'ن').catch(e => { err = e; }); await wait(60); check('full why=version عند العميل: الخطأ version ومعاه نسخة صاحب الغرفة، ومفيش lost', err?.message === 'version' && err.v === 99 && !evs.includes('lost'), [err?.message, evs]); x.close(); }
// 9) غرفة مش موجودة
{ const x = new Room(() => { }); let err = null; await x.join('11111', 'ن').catch(e => { err = e; }); check('غرفة مش موجودة: peer-unavailable', err?.type === 'peer-unavailable', err?.type); x.close(); }
// 10) النت قطع ورجع في نص الماتش: نفس المكان والدم والنتيجة
const SIG = { up: Array(46).fill(.1), mid: Array(46).fill(.2), low: null }, pl = () => room.players[cl.id], seenBy = [], c3raw = []; room.seen[cl.id] = Date.now();
room.goal = 99; pl().sigs.host = SIG; Object.assign(pl(), { kills: 4, deaths: 2, hp: 64, sh: 10, hidden: 0 }); const id0 = cl.id, n0 = cl.ev.length; room.on = m => seenBy.push(m); const net0 = reg.get('darb-nar-v2-' + code); reg.delete('darb-nar-v2-' + code); cl.up.close();   // السيرفر واقع: أول محاولة رجوع بتفشل
check('القطع: اللاعب بيفضل في الغرفة «بعيد» مش «خرج»', await until(() => pl()?.away > 0) && cl.ev.some(m => m.t === 'cut') && seenBy.some(m => m.t === 'away' && m.id === id0 && m.on) && !seenBy.some(m => m.t === 'left') && room.list.find(p => p.id === id0).away === true);
{ room.last.host = 0; const before = [pl().hp, pl().sh]; room.handle('host', { t: 'gun', w: 'dabbour' }); room.handle('host', { t: 'hit', target: id0, w: 'dabbour', zone: 'body', n: 1, dist: 3 }); check('وهو بعيد مابيتضربش', pl().hp === before[0] && pl().sh === before[1]); }
await wait(50); check('المحاولة الأولى فشلت، ولسه بيحاول ومفيش lost', pl().away > 0 && !cl.up && !cl.ev.some(m => m.t === 'lost')); reg.set('darb-nar-v2-' + code, net0);
check('رجع لوحده لنفس المعرّف', await until(() => cl.ev.slice(n0).some(m => m.t === 'sync'), 4000) && cl.id === id0 && pl().away === 0 && Object.keys(room.conns).length === 1, cl.id);
{ const E = cl.ev.slice(n0), y = E.find(m => m.t === 'sync'), me = y.players.find(p => p.id === id0); check('sync: دمه ونتيجته والوقت الباقي، من غير ساعة جهاز', me.hp === 64 && me.sh === 10 && me.kills === 4 && me.deaths === 2 && me.shield > 0 && me.shield <= 1500 && y.phase === 'play' && y.len > 0 && y.len < 180 && y.goal === 99 && !('sigs' in me), { ...me, len: Math.round(y.len) }); check('والبصمات وصلت قبل sync', E.findIndex(m => m.t === 'sig') >= 0 && E.findIndex(m => m.t === 'sig') < E.findIndex(m => m.t === 'sync') && cl.list.find(p => p.id === id0).sigs.host.up.length === 46); check('ومفيش lost، والباقي عرفوا إنه رجع ومحمي', !E.some(m => m.t === 'lost') && seenBy.some(m => m.t === 'away' && m.on === false && m.shield > 0)); check('المفتاح السري مش في أي رسالة للكل', !JSON.stringify([seenBy, cl.ev]).includes(cl.key) && cl.key.length === 24); }
// قطع ساكت: الوصلة شكلها مفتوح ومفيش حاجة بتعدّي
{ const n1 = cl.ev.length; cl.up.dead = true; off += 3500; check('قطع ساكت: الاتنين بيلاحظوه من غير close', await until(() => cl.ev.slice(n1).some(m => m.t === 'cut'), 4000)); check('وبيرجع', await until(() => cl.ev.slice(n1).some(m => m.t === 'sync'), 5000) && pl().away === 0 && cl.id === id0); }
// حد تاني بيحاول ياخد مكانه بالمعرّف (المعرّف معروف للكل)
for (const [n, back] of [['من غير مفتاح', { id: id0 }], ['بمفتاح غلط', { id: id0, key: 'x'.repeat(24) }], ['مكان صاحب الغرفة', { id: 'host', key: room.players.host.key }], ['__proto__', { id: '__proto__', key: '' }], ['back نص', 'x']]) { const o = raw(code, { t: 'hello', name: 'حرامي', v: PROTO, back }); await until(() => o.got.length); check('سرقة المكان ' + n + ': مرفوضة', o.got[0]?.why === 'gone' && pl().away === 0 && room.conns[id0]?.open, o.got[0]); }
// غاب كتير: بيخرج، ولو رجع بعدها بيعرف إن مكانه راح
{ const key = cl.key; cl.closed = true; cl.up.close(); await until(() => pl()?.away > 0); cl.closed = false; off += 10000; room.seen[id0] = Date.now(); await wait(300); check('بعد 10 ثواني: لسه مستنيينه', !!pl()); off += 11000; check('بعد 20 ثانية: خرج والماتش بيقفل', await until(() => !pl() && seenBy.some(m => m.t === 'left' && m.id === id0) && room.phase === 'lobby')); const o = raw(code, { t: 'hello', v: PROTO, back: { id: id0, key } }); await until(() => o.got.length); check('ومكانه القديم مابقاش موجود', o.got[0]?.why === 'gone'); }
// صاحب الغرفة قفل بقصد: lost على طول، من غير محاولات رجوع
{ const ev = [], x = new Room(m => ev.push(m.t)); await x.join(code, 'تالت'); await until(() => x.list?.length === 2); room.bye(); check('صاحب الغرفة خرج: lost على طول', await until(() => ev.includes('lost'), 500) && !ev.includes('cut'), ev); x.close(); }
const w0 = room.waits.size; room.close(); check('close(): مؤقتات الـhello اتلغت', room.waits.size === 0 && w0 >= 0); cl.close();
// 11) البصمة عمرها ماتش واحد. traces بتلف على كل حاجة جوه Room (لاعيبة، قايمة، كتاب البصمات، طوابير) وبتعدّ أي بصمة. الوصلة الوهمية وev برّه: دول سجل الاختبار نفسه
{ const traces = x => { const seen = new Set([x.peer, x.up, x.ev, ...Object.values(x.conns)]); let n = 0; const walk = o => { if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o); if (Array.isArray(o.up) && validSig(o)) n++; for (const v of o instanceof Map ? o.values() : Object.values(o)) walk(v); }; walk(x); return n; };
  const h = new Room(() => { }), hc = await h.host('سلمى'), g = []; for (const name of ['نور', 'كريم']) { const x = new Room(m => x.ev.push(m)); x.ev = []; await x.join(hc, name); g.push(x); } const all = [h, ...g]; await until(() => all.every(x => x.list?.length === 3)); const scan = async () => { for (const a of all) for (const b of all) if (a !== b) a.send({ t: 'sig', target: b.id, sig: structuredClone(SIG) }); return until(() => all.every(x => x.list.every(p => Object.keys(p.sigs).length === 2))); };
  check('قبل الماتش: البصمات عند الكل (والعدّاد بيشوفها)', await scan() && all.every(x => traces(x) >= 6), all.map(traces)); h.send({ t: 'start' }); await until(() => g.every(x => x.ev.some(m => m.t === 'start'))); off += 6000; for (const x of all) { x.heard = Date.now(); x.lap = Date.now(); } for (const x of g) h.seen[x.id] = Date.now(); check('في الماتش: لسه موجودة', all.every(x => traces(x) >= 6));
  // واحد النت قاطع عنده لحظة النهاية: رسالة end مش هتوصله
  const net = reg.get('darb-nar-v2-' + hc), far = g[1]; reg.delete('darb-nar-v2-' + hc); far.up.close(); await until(() => h.players[far.id].away > 0); h.end(); await until(() => g[0].ev.some(m => m.t === 'end')); check('بعد end: مفيش بصمة في أي مكان، عند صاحب الغرفة وعند الضيف', traces(h) === 0 && traces(g[0]) === 0, [traces(h), traces(g[0])]); reg.set('darb-nar-v2-' + hc, net);
  check('واللي كان مقطوع وقتها: بتتمسح أول ما يرجع', await until(() => far.ev.some(m => m.t === 'sync' && m.phase === 'lobby'), 4000) && traces(far) === 0 && !far.ev.some(m => m.t === 'end'), traces(far)); check('الريماتش: التصوير من الأول بيوصّلها تاني للكل', await scan() && all.every(x => traces(x) >= 6)); for (const x of all) x.close(); check('وقفل الغرفة بيمسحها برضه', all.every(x => traces(x) === 0), all.map(traces)); }
// 12) حقول اللوبي الجديدة (اختيارية، ونفس الـPROTO): الاسم، mark، tag، duel، swap، وسبب القفل كود من قايمة
{ const { AWAY_LOBBY, HOLD_LOBBY, WHY, gapOf } = await import('../js/rules/link.js'), { NAME_BYTES, NAME_MAX, glyphs, nameOf } = await import('../js/rules/limits.js');
  const fam = '👨‍👩‍👧‍👦', flagEG = '🇪🇬', dark = '👍🏿', long = 'عبدالرحمن المصري', size = s => Buffer.byteLength(s);
  for (const [n, seg] of [['Segmenter', undefined], ['البديل', null]]) {
    check(n + ': 16 حرف بيعدّوا كلهم، والـ17 بيتقص', nameOf(long, seg) === long && [...long].length === NAME_MAX && nameOf(long + 'ة', seg) === long); check(n + ': الإيموجي المركّب حرف واحد ومابيتقصّش من النص', nameOf(fam + flagEG + dark, seg) === fam + flagEG + dark && glyphs(fam + flagEG + dark + 'شَ', seg).length === 4, glyphs(fam + flagEG + dark + 'شَ', seg).length);
    const many = nameOf(fam.repeat(16), seg); check(n + ': وفيه حد بالبايتات، والقص على حرف كامل', size(many) <= NAME_BYTES && many === fam.repeat(many.length / fam.length) && many.length > 0, size(many)); check(n + ': كومة تشكيل على حرف واحد بتتشال', nameOf('ن' + '\u064e'.repeat(90) + 'ور', seg) === 'ور');
    check(n + ': سطور وحروف مخفية ونص إيموجي مابيعدّوش', nameOf('  نو\n\tر\u202e\u200f ', seg) === 'نو ر' && nameOf('نور\ud83d', seg) === 'نور' && nameOf({ x: 1 }, seg) === '' && nameOf('\u200f\u202e', seg) === ''); }
  for (const [n, v] of [['ZWJ', '\u200d'], ['U+00AD', '\u00ad'], ['U+3164', '\u3164\u3164'], ['U+2800', '\u2800\u2800\u2800'], ['U+200C', '\u200c'], ['تشكيل لوحده', '\u064e\u0650'], ['خليط', ' \u2800\u200d\u3164\u00ad ']]) check('اسم مابيبانش (' + n + '): فاضي', nameOf(v) === '' && nameOf(v, null) === ''); check('ونص فارسي فيه ZWNJ بيعدّي زي ما هو', nameOf('می\u200cروم') === 'می\u200cروم');
  const evH = [], h = new Room(m => evH.push(m)), hc = await h.host(long + 'ة', 'flame'), pid = g => h.players[g.id], mk = async (name, mark) => { const g = new Room(m => g.ev.push(m)); g.ev = []; await g.join(hc, name, mark); await until(() => g.list?.length === Object.keys(h.players).length); return g; };
  const a = await mk(fam + 'نور', 'bolt'); check('الاسم وmark بيوصلوا للكل زي ما هم', a.list.map(p => p.name + p.mark).join() === [long + 'flame', fam + 'نورbolt'].join(), a.list.map(p => [p.name, p.mark])); check('والـtag سر: مش في أي قايمة', !JSON.stringify([a.list, evH, a.ev]).includes(a.hi.tag));
  for (const [n, mark] of [['طويل', 'x'.repeat(9)], ['كود', '<b>'], ['رقم', 7], ['قايمة', ['bolt']], ['كائن', {}]]) { const o = raw(hc, { t: 'hello', v: PROTO, name: 'x', mark, tag: n }); await until(() => o.got.length); check('mark وtag غلط (' + n + '): بيدخل من غيرهم', h.players[o.got[0].id]?.mark === '' && h.players[o.got[0].id].tag === null); o.c.send({ t: 'bye' }); await until(() => Object.keys(h.players).length === 2); }
  { const o = raw(hc, { t: 'hello', v: PROTO, name: 'نور', tag: a.hi.tag }); await until(() => o.got.length); check('نفس اللاعب دخل مرتين: نفس المكان ووصلة واحدة، مش كارت تاني', o.got[0].id === a.id && Object.keys(h.players).length === 2 && Object.keys(h.conns).length === 1, Object.keys(h.players)); o.c.close(); await until(() => a.up && !pid(a).away, 4000); }
  const ok1 = a.duel; h.send({ t: 'mode', mode: 'duel' }); check('duel: بيوصل حقل لوحده والـmode يفضل ffa', await until(() => a.duel === true) && !ok1 && a.mode === 'ffa' && h.mode === 'ffa'); a.send({ t: 'mode', mode: 'teams' }); await wait(30); check('والضيف مايغيّرش الوضع', h.mode === 'ffa'); h.send({ t: 'mode', mode: 'teams' }); check('فرق: duel بيتقفل', await until(() => a.mode === 'teams' && a.duel === false));
  const t0 = pid(a).team; a.send({ t: 'team' }); check('swap مفتوح: الضيف بينقل نفسه', await until(() => pid(a).team === 1 - t0)); h.send({ t: 'rules', swap: false }); await until(() => a.rules.swap === false); off += 1100; h.seen[a.id] = a.heard = Date.now(); const ht = h.players.host.team; a.send({ t: 'team', target: 'host' }); a.send({ t: 'team' }); await wait(40); check('swap مقفول: الضيف مابينقلش نفسه ولا غيره', pid(a).team === 1 - t0 && h.players.host.team === ht); h.send({ t: 'team', target: a.id }); check('وصاحب الغرفة بينقله', await until(() => pid(a).team === t0)); h.send({ t: 'team', target: a.id }); await until(() => pid(a).team === 1 - t0);
  // 13) قطع في اللوبي: 60 ثانية محاولات متباعدة، ومكانه بفريقه وسلاحه محجوز
  check('المحاولات بتباعد في اللوبي وثابتة في الماتش', [0, 1, 2, 3, 9].map(n => gapOf(n, false)).join() === '700,1400,2800,5000,5000' && gapOf(5, true) === 700); check('المكان محجوز أطول من مدة المحاولات', AWAY_LOBBY > HOLD_LOBBY && HOLD_LOBBY === 60000);
  a.send({ t: 'kit', main: 'kaser', side: 'ladgha', kit: 'flash', vest: 'heavy', helmet: true }); await until(() => pid(a).kit.main === 'kaser'); const net = reg.get('darb-nar-v2-' + hc), id0 = a.id, team0 = pid(a).team, slot0 = pid(a).slot, p0 = pid(a); a.ev.length = 0; reg.delete('darb-nar-v2-' + hc); a.up.close(); await until(() => p0.away > 0);
  const cut = a.ev.find(m => m.t === 'cut'); check('cut فيها الوقت الباقي للعدّاد', cut.left === HOLD_LOBBY && a.left.ms <= HOLD_LOBBY, cut); p0.away = Date.now() - HOLD_LOBBY; h.tick(); check('بعد 60 ثانية مكانه لسه محجوز: نفس الفريق والسلاح، وباين «بعيد»', h.players[id0] === p0 && p0.team === team0 && p0.kit.main === 'kaser' && h.list.find(p => p.id === id0).away === true);
  reg.set('darb-nar-v2-' + hc, net); check('رجع لنفس المكان', await until(() => a.ev.some(m => m.t === 'sync'), 6000) && a.id === id0 && p0.slot === slot0 && p0.away === 0 && Object.keys(h.conns).length === 1 && a.left === null);
  // نام أطول من الحجز: بيدخل من الأول لوحده بنفس تجهيزه
  a.ev.length = 0; reg.delete('darb-nar-v2-' + hc); a.up.close(); await until(() => p0.away > 0); p0.away = Date.now() - AWAY_LOBBY - 1; h.tick(); check('بعد المهلة: خرج من الغرفة', !h.players[id0]); reg.set('darb-nar-v2-' + hc, net); check('والمكان راح: بيدخل من الأول لوحده مرة واحدة وبنفس سلاحه', await until(() => a.ev.some(m => m.t === 'again'), 8000) && await until(() => pid(a)?.kit.main === 'kaser') && Object.keys(h.players).length === 2 && !a.ev.some(m => m.t === 'lost'), a.ev.map(m => m.t));
  // «شيله»: صاحب الغرفة بس، وعلى اللي النت قاطع عنده بس، والخانة بتفضى على طول
  { const g = await mk('\u3164', 'owl'); check('اسم مابيبانش بيتكتب «لاعب»', pid(g).name === 'لاعب'); h.send({ t: 'kick', target: g.id }); a.send({ t: 'kick', target: g.id }); await wait(40); check('«شيله» على لاعب موجود: مفيش حاجة', !!pid(g)); const id1 = g.id; g.hold = 8000; reg.delete('darb-nar-v2-' + hc); g.up.close(); await until(() => pid(g).away > 0); a.send({ t: 'kick', target: id1 }); await wait(40); check('ضيف بيبعتها: مفيش حاجة', !!h.players[id1]); h.send({ t: 'kick', target: 'host' }); h.send({ t: 'kick', target: '__proto__' }); h.send({ t: 'kick', target: id1 }); check('صاحب الغرفة: الخانة فضيت على طول، والباقي عرفوا', !h.players[id1] && !!h.players.host && await until(() => a.ev.some(m => m.t === 'left' && m.id === id1)) && a.list.length === 2); reg.set('darb-nar-v2-' + hc, net); check('ولو رجع بعدها: بيدخل من الأول لوحده', await until(() => g.ev.some(m => m.t === 'again'), 6000) && await until(() => Object.keys(h.players).length === 3) && g.id !== id1, g.ev.map(m => m.t)); g.close(); await until(() => Object.keys(h.players).length === 2); }
  // «شيله» ليها حد زي باقي الرسايل: 40 ورا بعض من ضيف، اللي بيوصل للفحص 6 بالكتير
  { let n = 0; const pl = h.pl; h.pl = function (x) { if (x === 'zz') n++; return pl.call(this, x); }; for (let i = 0; i < 40; i++) h.handle(a.id, { t: 'kick', target: 'zz' }); h.pl = pl; check('40 «شيله» من ضيف في نفس اللحظة: الحد بيقفل الباقي', n > 0 && n <= 6, n); }
  // اللي جاي من صاحب الغرفة بيتنضّف عند الضيف قبل ما يوصل للشاشة
  { const L = a.list.map(({ sigs, ...p }) => p), me = L.find(p => p.id === a.id); a.apply({ t: 'lobby', players: [{ ...me, team: 'a b', name: '\u200d', kit: { main: '../x' } }] }); const q = a.list[0]; check('فريق واسم وتجهيز غلط: 0 و«لاعب» ومفيش تجهيز', q.team === 0 && q.name === 'لاعب' && q.kit === undefined, q); a.apply({ t: 'kit', id: a.id, kit: { main: 'constructor' } }); check('ورسالة kit غلط مابتغيّرش حاجة', a.list[0].kit === undefined); a.apply({ t: 'lobby', players: L }); check('والسليم بيعدّي زي ما هو', a.list.length === L.length && a.list.every((p, i) => p.team === L[i].team && p.name === L[i].name && p.kit.main === L[i].kit.main)); }
  // tag وkey سر بين كل لاعب والحَكَم: بنفتّش كل رسالة طلعت على السلك لكل لاعب، من اللوبي للماتش للنهاية للرجوع
  { const wire = [], tap = r => { for (const [id, c] of Object.entries(r.conns)) { const send = c.send; c.send = m => { wire.push([id, JSON.stringify(m)]); return send.call(c, m); }; } }, g = await mk('تالت', 'owl'); tap(h); h.lobby(); h.send({ t: 'start' }); await until(() => a.ev.some(m => m.t === 'start')); const seen0 = new Set(); h.handle('host', { t: 'kick', target: g.id }); check('«شيله» في الماتش: مفيش حاجة', !!pid(g)); g.up.close(); await until(() => pid(g).away > 0); await until(() => pid(g).away === 0, 6000); tap(h); h.end(); h.lobby(); await until(() => a.ev.some(m => m.t === 'end')); wire.push([g.id, JSON.stringify(h.snap(Date.now()))]);
    const secrets = Object.values(h.players).flatMap(p => [p.key, p.tag].filter(Boolean)), types = new Set(wire.map(([, s]) => s).join().match(/"t":"[a-z]+"/g)); void seen0; check('tag وkey مش في أي رسالة: lobby وstart وsync وend وaway', ['lobby', 'start', 'sync', 'end', 'away'].every(t => types.has(`"t":"${t}"`)) && secrets.length >= 5 && !wire.some(([, s]) => secrets.some(k => s.includes(k)) || /"(tag|key)"/.test(s)), [...types]); g.close(); await until(() => Object.keys(h.players).length === 2); }
  // الوقت خلص وصاحب الغرفة مش موجود: lost بكود
  a.ev.length = 0; a.hold = 900; reg.delete('darb-nar-v2-' + hc); a.up.close(); check('المهلة خلصت: lost بـwhy من القايمة', await until(() => a.ev.some(m => m.t === 'lost'), 4000) && a.ev.find(m => m.t === 'lost').why === 'away' && WHY.includes('away')); a.close(); h.close();
  // صاحب غرفة بيبعت سبب نص حر: مابيوصلش للشاشة
  { const f = new Peer('darb-nar-v2-66666'); f.on('connection', c => c.on('data', () => c.send({ t: 'full', why: '<b>اكتب رقمك</b>' }))); const x = new Room(() => { }); let err = null; await x.join('66666', 'ن').catch(e => { err = e; }); check('سبب مش في القايمة: بيتقري «مليانة» مش كلام صاحب الغرفة', err?.message === 'full'); x.close(); }
  // أول دخول فشل قبل الرد: مفيش كارت بيفضل وراه
  { const h2 = new Room(() => { }), c2 = await h2.host('س'), add = h2.add, x = new Room(() => { }); h2.add = function (id, n, c, m) { const send = c.send; c.send = y => y.t !== 'welcome' && send.call(c, y); add.call(this, id, n, c, m); }; const go = x.join(c2, 'ص').then(() => 'دخل', e => e.message); const was = await until(() => Object.keys(h2.players).length === 2, 500); x.oops(new Error('timeout')); const r = await go; check('أول دخول فشل والرد تاه: مفيش كارت محجوز 65 ثانية', was && r === 'timeout' && await until(() => Object.keys(h2.players).length === 1, 1000), [was, r]); x.close(); h2.close(); }
}
// صاحب غرفة 0.9.1 الحقيقي (الكود من git) وعميل جديد: الدخول والماتش شغالين، وrare في hello مابتضايقهوش، وعمره ما بيطلّع نادر
{ const OLD = '4727c18'; let dir = null; try { const { execSync } = await import('node:child_process'), { mkdtempSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path'); dir = mkdtempSync(join(tmpdir(), 'dn091-')); execSync(`git archive ${OLD} js vendor | tar x -C ${dir}`, { cwd: new URL('..', import.meta.url).pathname, stdio: 'pipe' }); } catch { dir = null; }
  if (!dir) console.log('SKIP 0.9.1 من git: مش متاح هنا'); else {
    const O = await import(dir + '/js/net.js'), OK = await import(dir + '/js/rules/loot.js'), ow = await import(dir + '/js/weapons.js'), h = new O.Room(() => { }), hc = await h.host('قديم'), n = new Room(m => n.ev.push(m)); n.ev = []; await n.join(hc, 'جديد');
    check('0.9.1 صاحب الغرفة وعميل جديد: دخل بنفس PROTO وhello فيها rare', O.PROTO === PROTO && n.id && h.players[n.id]?.name === 'جديد');
    let seq = 0; const r = () => (seq = (seq * 9301 + 49297) % 233280) / 233280, got = new Set(); for (let i = 0; i < 6000; i++) got.add(OK.giftOf(OK.tierOf(r), r)); check('0.9.1 عمره ما بيطلّع نادر (6000 صندوق)', !got.has('sahm') && !got.has('zelzal') && !ow.byId.sahm, [...got]);
    h.close(); n.close();
    // والعكس: عميل 0.9.1 حقيقي عند حَكَم جديد. حد تاني ماسك نادر: gun وkill بمعرّف النادر بيوصلوه ومابيوقّعوش، وشاشته بترسم أيقونة سلاح عادي
    const H = new Room(() => { }), HC = await H.host('جديد'), A = new Room(() => { }), oev = [], OC = new O.Room(m => oev.push(m)); let boom = null; await A.join(HC, 'معاه'); await OC.join(HC, 'قديم').catch(e => { boom = e; });
    try { await until(() => OC.list?.length === 3); check('0.9.1 عند حَكَم جديد: دخل، ومن غير rare في hello', !boom && H.players[OC.id]?.rareOk === false && H.players[A.id]?.rareOk === true, boom?.message);
      H.send({ t: 'start' }); await until(() => oev.some(m => m.t === 'start')); off += 6000; const pa = H.players[A.id], po = H.players[OC.id]; pa.rare = 'sahm'; A.send({ t: 'gun', w: 'sahm' }); await until(() => oev.some(m => m.t === 'gun' && m.w === 'sahm'));
      po.safe = 0; H.hurt(pa, po, 500, 'sahm', 'body', Date.now(), { part: 'chest', dist: 4 }); await until(() => oev.some(m => m.t === 'kill'));
      const k = oev.find(m => m.t === 'kill'), g = oev.find(m => m.t === 'gun' && m.w === 'sahm'), icon = (await import(dir + '/js/ui/icons.js')).weaponSVG('sahm'), od = await import(dir + '/js/weapons.js');
      check('0.9.1: gun وkill بمعرّف النادر وصلوا من غير ما حاجة تقع، والقايمة عنده اتحدّثت', k?.w === 'sahm' && k.to === OC.id && g.id === A.id && OC.list.find(p => p.id === A.id)?.gun === 'sahm', OC.list.map(p => [p.id === A.id, p.gun, p.alive]));
      check('0.9.1: الأيقونة بترجع لشكل ACR، والأرقام مالهاش دعوة (ضرره من الحَكَم)', icon.includes('#gi-kaser') && !od.byId.sahm, icon.slice(0, 120));
    } catch (e) { check('0.9.1 عند حَكَم جديد: وقع ' + e.message, false); } finally { OC.close(); A.close(); H.close(); } } }
// 12) الإحماء: ستة على سلك وهمي. الرسايل بتعدّي بالنبضات الحقيقية، والضرر مرفوض طول الإحماء من الحَكَم
{ const h = new Room(() => { }), hc = await h.host('سلمى'), g = []; const join = async name => { const x = new Room(m => x.ev.push(m)); x.ev = []; await x.join(hc, name); g.push(x); return x; };
  for (const name of ['نور', 'كريم', 'منى', 'سعيد']) await join(name); await until(() => g.every(x => x.list?.length === 5));
  check('5 لاعبين: مفتاح warm مقفول عند الكل', h.rules.warm === false && await until(() => g.every(x => x.rules.warm === false)), g.map(x => x.rules.warm));
  const six = await join('هدى'); await until(() => g.every(x => x.list?.length === 6));
  check('6 لاعبين: المفتاح اتفتح لوحده وواصل لكل الضيوف', h.rules.warm === true && await until(() => g.every(x => x.rules.warm === true)), g.map(x => x.rules.warm));
  six.close(); g.pop(); await until(() => h.rules.warm === false && g.every(x => x.rules.warm === false), 3000); check('وراجع لـ5: اتقفل تاني', h.rules.warm === false && g.every(x => x.rules.warm === false), g.map(x => x.rules.warm));
  const last = await join('هدى تاني'); await until(() => g.every(x => x.list?.length === 6)); check('ورجع لـ6: اتفتح', await until(() => g.every(x => x.rules.warm === true)));
  const a = g[0], b = g[1]; h.send({ t: 'start' }); await until(() => g.every(x => x.ev.some(m => m.t === 'start'))); const st = a.ev.find(m => m.t === 'start');
  check('start: warm 20000 وwait 24000، والضيف الجديد شايف نفس الحقول', st.warm === 20000 && st.wait === 24000 && st.players.every(p => p.shield > 24000 && p.shield <= 25000) && g.every(x => x.phase === 'play'), [st.warm, st.wait, st.players[0].shield]);
  const hit = () => a.send({ t: 'hit', target: b.id, w: 'kaser', zone: 'body', n: 1, dist: 4 }); off += 3000; hit(); await wait(400); const q = h.players[a.id];
  check('ضرر بعد 3 ثواني من البداية (جوه الإحماء): الحَكَم رفضه «محمي» ومفيش دم نزل', q.st.deny.safe === 1 && q.st.hits === 0 && h.players[b.id].hp === 100 && h.players[b.id].sh === VESTS[h.players[b.id].kit.vest].sh, q.st);
  off += 20000; a.send({ t: 'toss', kind: 'frag' }); await wait(300); check('قنبلة بعدها (بعد 23 ثانية، العدّ لسه): ماتتعملش', !a.ev.some(m => m.t === 'toss') && !b.ev.some(m => m.t === 'toss'));
  { const sy = a.ev.filter(m => m.t === 'sync').length; a.up.close(); await until(() => a.ev.filter(m => m.t === 'sync').length > sy, 4000); const m = a.ev.filter(m => m.t === 'sync').at(-1); check('ضيف قطع ورجع بعد الإحماء: sync من غير warm وwait باقي العدّ بس', m && !('warm' in m) && m.wait > 0 && m.wait < 4000, m && [m.warm, m.wait]); }
  for (const x of [h, ...g]) x.close(); void last; }
process.exit(bad ? 1 : 0);
