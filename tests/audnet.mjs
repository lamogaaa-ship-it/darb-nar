// مدقّق الشبكة (aud-net): أخطاء واقعة لقيناها بالقراية. node tests/audnet.mjs
import { Room, PROTO } from '../js/net.js';
import { heardOk } from '../js/rules/guest.js';
import { nameOf } from '../js/rules/limits.js';
let bad = 0; const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const sock = id => ({ open: true, sent: [], send(m) { this.sent.push(structuredClone(m)); }, close() { }, on() { } });
const zal = ('a' + '\u0300'.repeat(15)).repeat(4) + 'abcdefgh';   // 12 حرف رسومي، 128 بايت، 68 code unit

// (1) اسم خام طويل داخل من الشبكة (hello من عميل متلاعب أو قديم): لوبي كل الضيوف لازم يعدّي فحص heardOk
{ const ev = [], r = new Room(m => ev.push(m)); r.isHost = true; r.id = 'host'; r.add('host', 'h');
  for (const [i, name] of [zal, '\u0300\u0301x', '😀'.repeat(40), 'ا' + '\u064b'.repeat(40)].entries()) { const c = sock(); r.fromClient(c, { t: 'hello', v: PROTO, name, tag: undefined }); }
  const names = Object.values(r.players).map(p => p.name);
  const lobby = { t: 'lobby', phase: 'lobby', mode: 'ffa', duel: false, place: 'public', rules: r.rules, players: r.view(), cams: [] };
  check('لوبي بأسماء خام طويلة بيعدّي heardOk عند الضيوف', heardOk(lobby), names.map(n => n.length));
  check('كل اسم ≤ 64 code unit', names.every(n => n.length <= 64), names.map(n => n.length));
  check('مفيش اسم بيبدأ بتشكيل يتيم، ومفيش surrogate مقطوع', names.every(n => !/^\p{M}/u.test(n) && !/[\ud800-\udbff]$|^[\udc00-\udfff]/.test(n)), names);
  check('اسم الإيموجي الطويل لسه فيه إيموجي كامل', names.some(n => /^(\u{1f600})+$/u.test(n) && n.length > 0), names);
  check('اسم عادي مايتغيّرش', nameOf('سلمى') === 'سلمى' && nameOf('Ali 99') === 'Ali 99');
}
// (2) beam مفتوح (مقفول في الإنتاج): onceOnly (نفس الطلقة مرتين) بيرفض المعلّقة المتكررة بس، والمباشرة بتتسجّل وماتترفضش. ضربتين شرعيتين مباشرتين في نفس النبضة (at واحد) الاتنين بيتحسبوا، والحد هو fireGate
{ const { EYE2 } = await import('../js/eye/flags.js'); let T = 1e6; Date.now = () => T; EYE2.beam = true;
  const mk = () => { const r = new Room(() => { }); r.isHost = true; r.id = 'host'; for (const n of ['host', 'b']) r.add(n, n, null, { lit: true }); r.wantBeam = true; r.handle('host', { t: 'start' }); T = r.t0 + 2000; r.players.b.safe = 0; return r; }, hp = r => r.players.b.hp + r.players.b.sh;
  const h = { t: 'hit', target: 'b', w: 'kaser', zone: 'body', n: 1, dist: 3 };
  { const r = mk(); r.handle('host', h); const a = hp(r); r.handle('host', h); const b = hp(r); check('beam مفتوح: ضربتين شرعيتين مباشرتين في نفس الفريم الاتنين بيتحسبوا (fireGate بيسمح لأربع)', b < a && !r.players.host.st.deny.fast, { a, b, deny: r.players.host.st.deny }); }
  { const r = mk(), s0 = hp(r); const p = { ...h, lock: 'beam', slot: 3, age: 300 }; r.handle('host', p); const a = hp(r); r.handle('host', p); const b = hp(r); check('نفس الضربة المعلّقة مرتين (نفس الـage): التانية مرفوضة fast، والأولى اتحسبت', a < s0 && b === a && r.players.host.st.deny.fast === 1, { a, b, deny: r.players.host.st.deny }); }
  { const r = mk(); r.handle('host', { ...h, lock: 'beam', slot: 3, age: 300 }); const a = hp(r); r.handle('host', { ...h, lock: 'beam', slot: 3, age: 200 }); const b = hp(r); check('ضربتين معلّقتين مختلفتين (age 300 و200): الاتنين بيتحسبوا', b < a && !r.players.host.st.deny.fast, { a, b, deny: r.players.host.st.deny }); }
  EYE2.beam = false; }
console.log(bad ? `FAIL ${bad}` : 'كله تمام'); process.exit(bad ? 1 : 0);
