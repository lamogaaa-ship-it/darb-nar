// js/eye/tell.js (iface 4، وضع التسجيل): الزوايا، nc بالتعريف الواحد، two، وhit/probe. node tests/tell.mjs
import { rot, pitchOf, azOf, ray, elOf, sightOf, ncOf, twoOf, sendOf, dqOf, TELL } from '../js/eye/tell.js';
import { EYE2 } from '../js/eye/flags.js';
import { focalOf } from '../js/lens.js';
let n = 0, f = 0; const ok = (name, c, x) => { n++; if (!c) { f++; console.log('FAIL', name, JSON.stringify(x)); } };
const D = Math.PI / 180, qx = a => ({ x: Math.sin(a * D / 2), y: 0, z: 0, w: Math.cos(a * D / 2) }), qy = a => ({ x: 0, y: Math.sin(a * D / 2), z: 0, w: Math.cos(a * D / 2) });
const I = { x: 0, y: 0, z: 0, w: 1 }, near = (a, b, e = .3) => Math.abs(a - b) <= e;
ok('rot: من غير لفّة = زي ما هو', rot(I, [0, 0, -1]).every((v, i) => near(v, [0, 0, -1][i], 1e-9)));
ok('pt: الموبايل مايل لفوق 30° = 30', near(pitchOf(qx(30)), 30), pitchOf(qx(30)));
ok('pt: لتحت 12.5° = ‎-12.5', near(pitchOf(qx(-12.5)), -12.5), pitchOf(qx(-12.5)));
const vw = 1280, vh = 720, F = focalOf(vw, vh), q = qy(-20);   // لفّ يمين 20°
ok('az: نص الشاشة = البوصلة', near(azOf(100, q, rot(q, [0, 0, -1])), 100), azOf(100, q, rot(q, [0, 0, -1])));
const r = ray(q, vw / 2 + F * Math.tan(10 * D), vh / 2, vw, vh); ok('az: نقطة 10° يمين النص = البوصلة + 10', near(azOf(100, q, r), 110), azOf(100, q, r));
ok('az: البوصلة مش سليمة = null', azOf(null, q, r) === null);
const up = ray(qx(-5), vw / 2, vh / 2 - F * Math.tan(8 * D), vw, vh); ok('el: راس فوق النص بـ8° والموبايل مايل ‎-5 = 3', near(elOf(up), 3), elOf(up));
// اعتقاد صغير بشكل belief.js: T = Map(tid → { lock, seen, born, pos })
const m = { sx: 0, sy: 0, k: 1 }, o = (x, y, dist, box) => ({ m, head: { x, y }, dist, box });
const det = (T, tracks) => ({ belief: { T: new Map(T) }, tracks });
{ const d = det([[1, { lock: 'A', seen: 1000, born: 0, pos: { dist: 3 } }], [2, { lock: null, seen: 1000, born: 0, pos: { dist: 3 } }], [3, { lock: 'B', seen: 1000, born: 0, pos: { dist: 9 } }]],
    [{ tid: 1, o: o(vw / 2 + 20, vh / 2, 3), at: 950 }, { tid: 2, o: o(100, 300, 3), at: 1000 }, { tid: 3, o: o(vw - 50, 200, 9), at: 900 }]);
  const s = sightOf(d, { q: I, hd: 50, vw, vh, now: 1000 });
  ok('sight: المتعرّف عليهم بس (A وB، مش التتبع المش مقفول)', s.l.length === 2 && s.l.every(x => x.id === 'A' || x.id === 'B'), s);
  ok('sight: a = A (جنب العلامة في حدود 8°)', s.a === 'A', s); ok('sight: ms = عمر الملاحظة', s.l.find(x => x.id === 'A').ms === 50, s);
  ok('sight: az من البوصلة، وd بالمتر', s.l.find(x => x.id === 'B').az > 50 && s.l.find(x => x.id === 'B').d === 9, s);
  ok('sight: من غير بوصلة az = null', sightOf(d, { q: I, hd: null, vw, vh, now: 1000 }).l.every(x => x.az === null));
  ok('sight: B بعيد عن العلامة = مش a لوحده', sightOf(det([[3, { lock: 'B', seen: 1000, born: 0, pos: {} }]], [{ tid: 3, o: o(vw - 50, 200, 9), at: 900 }]), { q: I, hd: 0, vw, vh, now: 1000 }).a === null);
  ok('sight: aim.who فوق أي حاجة', sightOf(d, { q: I, hd: 0, vw, vh, now: 1000, aim: { who: { id: 'B' } } }).a === 'B');
  ok('sight: من غير لفّة = فاضي', sightOf(d, { q: null, vw, vh, now: 1000 }).l.length === 0); }
// nc
{ const T = [[1, { lock: null, seen: 1000, born: 0, pos: { dist: 3 } }], [2, { lock: null, seen: 1000, born: 0, pos: { dist: 3.8 } }], [3, { lock: 'A', seen: 1000, born: 0, pos: { dist: 3 } }], [4, { lock: null, seen: 1000, born: 0, pos: { dist: 8 } }], [5, { lock: null, seen: 400, born: 0, pos: { dist: 3 } }], [6, { lock: '#none', seen: 1000, born: 1000, pos: { dist: 3 } }]];
  const d = det(T, [1, 2, 3, 4, 6].map(tid => ({ tid })));
  ok('nc: اتنين مش متعرّف عليهم على نفس البُعد + الغريب = 3 (المتعرّف عليه والبعيد واللي اختفى من 600 مللي مش معدودين)', ncOf(d, 1000, 3) === 3, ncOf(d, 1000, 3));
  ok('nc: dq = أي بُعد (البعيد بيتعدّ)', ncOf(d, 1000, 3, true) === 4, ncOf(d, 1000, 3, true));
  ok('nc: اللي اختفى من 300 مللي بيتعدّ', ncOf(d, 700, 3) === 4, ncOf(d, 700, 3));
  ok('nc: صندوق الهدف أعرض من شخص = +1', ncOf(d, 1000, 3, false, { x0: 0, x1: 100, y0: 0, y1: 100 }) === 4);
  ok('nc: لوحده = 1', ncOf(det([[1, { lock: null, seen: 1000, born: 0, pos: { dist: 3 } }]], [{ tid: 1 }]), 1000, 3) === 1);
  ok('nc: من غير اعتقاد = null', ncOf({}, 1000, 3) === null); }
// two وhit/probe
{ const d = det([[1, { lock: null, seen: 1000, born: 0, pos: { dist: 3 } }]], [{ tid: 1 }]), c = { q: qx(-12.5), hd: 30, vw, vh, now: 1100, at: 1000, k: 7, slot: id => ({ A: 0, B: 1 })[id] };
  const h = { status: 'enemy', who: { id: 'A' }, dist: 3, sel: .8, mul: .4, part: 'chest', box: { x0: 500, y0: 100, x1: 700, y1: 600 } }, t = twoOf(h, d, c);
  ok('two: pt وpx وpm وnc وk وage', near(t.pt, -12.5) && t.px === 1 && t.pm === 80 && t.nc === 1 && t.k === 7 && t.age === 100 && !t.dq && !t.alt, t);
  ok('two: إيد = dq', dqOf({ part: 'hand' }) && twoOf({ ...h, part: 'hand' }, d, c).dq === 1);
  ok('two: صندوق لازق في الحرف = dq', dqOf({ box: { x0: 0, y0: 100, x1: 200, y1: 600 } }, c));
  const m = { t: 'hit', target: 'A', w: 'p', zone: 'body', dist: 3, lock: 'place' }, s = sendOf(h, d, c, m);
  ok('hit النهارده بيتبعت زي ما هو ومعاه two (الضرر مابيتغيّرش)', s.t === 'hit' && Object.keys(m).every(k => s[k] === m[k]) && s.two?.k === 7, s);
  const p = sendOf({ ...h, lock: 'see' }, d, c, m); ok('hit بقفل see = probe (مش hit)', p.t === 'probe' && p.lock === 'see' && p.target === 'A' && p.two, p);
  const u = sendOf({ status: 'unsure', guess: 'B', gwhy: 'mem', dist: 4 }, d, c, null); ok('مش متأكد وفيه اقتراح = probe بقفل mem', u?.t === 'probe' && u.target === 'B' && u.lock === 'mem' && u.hd === 30 && u.dist === 4, u);
  ok('مش متأكد من غير اقتراح = مفيش رسالة', sendOf({ status: 'unsure' }, d, c, null) === null);
  ok('مفيش حكم = الرسالة زي ما هي', sendOf(null, d, c, m) === m);
  ok('مش لاعب (none) = مفيش probe', sendOf({ status: 'none', guess: 'A' }, d, c, null) === null);
  ok('two مفتاح واحد: hit فيها 16 مفتاح بالكتير', Object.keys({ ...m, n: 1, hd: 1, last: 0, ads: 0, part: 'x', ...s }).length <= 16); }
// who.js: guess ورا EYE2.two بس
// ج-شبكة (e/net7): «مش عارف» = null مش 1، وalt بحد 7 (الحَكَم بيقول crowd فوقها)
{ const c = { q: qx(0), hd: 30, vw, vh, now: 1100, at: 1000, k: 7, slot: id => +id.slice(1) }, h = { status: 'enemy', who: { id: 'p0' }, dist: 3 };
  ok('two: من غير اعتقاد nc = null (مش «لوحده»)', twoOf(h, {}, c).nc === null, twoOf(h, {}, c).nc);
  const ids = Array.from({ length: 12 }, (_, i) => 'p' + i), D = { close: () => ({ place: 'private', down: [] }), roster: ids.map(id => ({ id })), tracks: [] };
  EYE2.alike = true; const a = twoOf(h, D, c).alt; ok('two: alt بحد 7 والأول هو المختار', a?.length === 7 && a[0] === 0, a);
  const b = twoOf(h, D, { ...c, slot: id => id === 'p0' ? undefined : +id.slice(1) }).alt; EYE2.alike = false; ok('two: المختار مالوش slot = مفيش alt (مايبقاش أول alt حد تاني)', b === undefined, b); }
{ const { recall } = await import('../js/eye/who.js'); EYE2.alike = false; EYE2.two = false;
  ok('مقفول: مفيش guess', !('guess' in (recall({ status: 'enemy', who: { id: 'A' } }, null, { roster: [] }) || {}))); }
console.log(`${n - f}/${n}`); process.exit(f ? 1 : 0);
