// صاحب الغرفة بينام (الصفحة واقفة) والماتش بيخلص وهو نايم أو أول ما يصحى، والضيف بيقطع ويرجع (redial). هل الضيف بيوصل للنتيجة، وفي قد إيه، وبأنهي طريق؟
// من غير متصفح: netmock + ساعة مسرّعة. «نايم» = ولا tick ولا beat، وكل اللي داخل له أو طالع منه بيستنى لحد ما يصحى (زي صفحة متجمّدة: WebRTC بيحوّش)
// ترتيبين للصحيان: الماتش بيخلص (tick) قبل ما يقرا اللي استناه، أو بعده. ومدتين نوم: 8 ثواني (الضيف بيرجع في نفس المحاولة) و12 (المحاولة الأولى بتخلص مهلتها)
// النتيجة في main.js (js/main.js: sync بـphase غير play والشاشة duel = end) بتتحسب هنا بنفس القاعدة: «وصل للنتيجة» = جاله end، أو sync بـphase lobby وهو في الماتش
import { clock, install, net, Conn } from './netmock.mjs';
install(); const C = clock(4);
const { Room } = await import('../js/net.js');
let bad = 0; const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const realWait = ms => new Promise(r => C.real && setTimeout(r, ms));   // setTimeout مسرّع: ms هنا بالوقت الافتراضي
const until = async (f, ms) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) return false; await realWait(20); } return true; };

// تجميد صاحب الغرفة: الوصلات اللي ناحيته (host) والـPeer بتاعه بيحوّشوا الأحداث والإرسال
let frozen = false; const q = [];
const emit0 = Conn.prototype.emit, send0 = Conn.prototype.send;
Conn.prototype.emit = function (e, ...a) { if (this.host && frozen) return q.push(() => emit0.call(this, e, ...a)); return emit0.call(this, e, ...a); };
Conn.prototype.send = function (m) { if (this.host && frozen) return q.push(() => send0.call(this, m)); return send0.call(this, m); };
const flush = () => { while (q.length) q.shift()(); };

async function run(sleepMs, tickFirst, sig) {
  net.delay = [5, 5]; net.dead = false; q.length = 0; frozen = false;
  const H = new Room(() => { }), code = await H.host('صاحب');
  const pe = H.peer.emit.bind(H.peer); H.peer.emit = (e, ...a) => {
    if (e === 'connection') a[0].host = true; if (!frozen) return pe(e, ...a);
    if (e !== 'connection' || !sig) return q.push(() => pe(e, ...a));
    // sig: الإشارات محتاجة صاحب الغرفة صاحي. الوصلة مابتفتحش عند الضيف لحد ما يصحى، ولو مهلة المحاولة (TRY) خلصت والضيف قفلها، بتموت
    const b = a[0], A = b.other, ae = A.emit, c0 = A.close.bind(A); let gone = false; b.open = A.open = false;
    A.emit = (x, ...y) => x === 'open' ? null : ae.call(A, x, ...y); A.close = () => { gone = true; };
    q.push(() => { A.emit = ae; A.close = c0; if (gone) return; b.open = A.open = true; pe('connection', b); A.emit('open'); });
  };
  const tick0 = H.tick.bind(H), beat0 = H.beat.bind(H); H.tick = () => { if (!frozen) tick0(); }; H.beat = () => { if (!frozen) beat0(); };
  const ev = [], G = new Room(e => ev.push({ t: e.t, phase: e.phase, mid: e.mid, rejoin: e.rejoin, st: e.players?.find(p => p.id === G.id)?.st, at: Date.now() })); await G.join(code, 'ضيف');
  await until(() => G.list?.length === 2, 3000); H.send({ t: 'start' }); await until(() => G.phase === 'play', 3000);
  const mid = G.mid; H.t0 = Date.now() - 1; H.t1 = Date.now() + 1500;   // الماتش بيخلص بعد 1.5 ث من النوم
  frozen = true; const slept = Date.now(); await realWait(sleepMs);
  frozen = false; const woke = Date.now();
  if (tickFirst) { tick0(); flush(); } else { flush(); tick0(); }
  const endAt = () => H.phase === 'lobby' ? Date.now() : null; let hostEnd = endAt();
  const got = () => ev.find(e => e.at >= slept && (e.t === 'end' || e.t === 'sync' && e.phase !== 'play'));
  const ok = await until(() => { hostEnd ??= endAt(); return got() || ev.some(e => e.t === 'lost'); }, 30000); hostEnd ??= endAt();
  const g = got(), cut = ev.find(e => e.t === 'cut' && e.at >= slept), lost = ev.find(e => e.t === 'lost');
  const r = { sleep: sleepMs, sig: !!sig, order: tickFirst ? 'tick أول' : 'الرسايل أول', path: g ? (g.t === 'end' ? 'end' : 'sync→end (main.js)') : lost ? 'lost ' + lost.t : 'ولا حاجة', mid: g?.mid === mid ? 'نفس mid' : g?.mid, cutAt: cut ? cut.at - slept : null, after: g ? g.at - (hostEnd ?? woke) : null, phase: G.phase, st: g?.st ? Object.keys(g.st).length : 0 };
  H.close(); G.close(); await realWait(300); return r;
}
const rows = [];
for (const g of [false, true]) for (const s of [8000, 9300, 12000]) for (const t of [true, false]) rows.push(await run(s, t, g));
for (const r of rows) console.log('     ', JSON.stringify(r));
for (const r of rows) check(`نوم ${r.sleep / 1000} ث، ${r.order}${r.sig ? '، إشارات واقفة' : ''}: الضيف وصل للنتيجة (${r.path}) بعد ${r.after} مللي من نهاية الماتش عند صاحب الغرفة`, r.path !== 'ولا حاجة' && !r.path.startsWith('lost') && r.after != null && r.after < 6000, r);
for (const r of rows) check(`نوم ${r.sleep / 1000} ث، ${r.order}${r.sig ? '، إشارات واقفة' : ''}: ونتيجته فيها إحصائيات الماتش (st)، حتى لو end ضاعت ووصل بـsync`, r.st > 0, r);
check('end بتضيع فعلًا في الفجوة (tick أول = الحَكَم بعت end على الوصلة القديمة)', rows.some(r => r.path.startsWith('sync')), rows.map(r => r.path));
console.log(bad ? `FAIL ${bad}` : 'كله تمام'); setTimeout(() => process.exit(bad ? 1 : 0), 200);
