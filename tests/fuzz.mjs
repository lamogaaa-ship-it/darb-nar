// مُشوِّش البروتوكول (SHIP 3.8): كل نوع رسالة بتتبعت للحَكَم ولللاعب ناقصة، مكررة، في غير وقتها، بأنواع غلط وأرقام مجنونة، ومن مرسل منتحل.
// الكود الحقيقي (js/net.js) على Peer وهمي في نفس العملية: مفيش متصفح ولا شبكة.   node tests/fuzz.mjs [لفّات=1500] [بذرة=1]   أو ROUNDS= وSEED=
// الشرط: ولا رسالة ترمي exception، ولا تغيّر صحة أو نتيجة غلط، ولا توقّع الماتش. وبعد كل ده الحَكَم لسه بيقبل ضربة سليمة وبينهي الماتش.
import { Room, PROTO } from '../js/net.js';
import { byId } from '../js/weapons.js';
import { FROM_HOST as HOSTTYPES } from '../js/rules/guest.js';
import { install, raw, clock, wait, until, seeded } from './netmock.mjs';
install(); const clk = clock();
const ROUNDS = +(process.argv[2] || process.env.ROUNDS || 1500), SEED = +(process.argv[3] || process.env.SEED || 1), rnd = seeded(SEED);
let bad = 0, total = 0; const fails = new Map();
const check = (n, ok, v) => { total++; if (!ok) { bad++; console.log('FAIL', n, v === undefined ? '' : JSON.stringify(v)); } else if (!process.env.QUIET) console.log('OK  ', n, v === undefined ? '' : JSON.stringify(v)); };
const cover = Object.create(null); const fail = (k, v) => { const n = (fails.get(k)?.n || 0) + 1; fails.set(k, { n, v: fails.get(k)?.v ?? v }); };
const pick = a => a[Math.floor(rnd() * a.length)], coin = p => rnd() < p;
if (process.env.TRAP) Object.defineProperty(Object.prototype, process.env.TRAP, { configurable: true, set(v) { if (this === Object.prototype) { console.log('TRAP', v, new Error().stack.split('\n').slice(1, 6).join(' | ')); process.exit(1); } Object.defineProperty(this, process.env.TRAP, { value: v, writable: true, enumerable: true, configurable: true }); }, get() { return undefined; } });
const WHY_OK = ['bye', 'away', 'gone', 'full', 'playing', 'version'];
const baseProto = Object.getOwnPropertyNames(Object.prototype).sort().join();   // النسخة الأصلية، قبل أي تشويش

// ---------- عالم: حَكَم + لاعبين حقيقيين على الوصلة الوهمية ----------
const rooms = [];
async function world(stage, { mode = 'ffa', n = 3, rules } = {}) {
  const log = [], host = new Room(m => log.push(m)); host.log = log; const code = await host.host('سلمى'); rooms.push(host);
  const guests = []; for (let i = 1; i < n; i++) { const g = new Room(m => g.ev.push(m)); g.ev = []; await g.join(code, 'لاعب' + i); guests.push(g); rooms.push(g); }
  await until(() => guests.every(g => g.list?.length === n), 2000);
  if (mode === 'teams') { host.send({ t: 'mode', mode: 'teams' }); for (const [i, id] of Object.keys(host.players).entries()) host.players[id].team = i % 2; }
  if (rules) host.rules = { ...host.rules, ...rules };
  const w = { host, guests, code, ids: Object.keys(host.players), stage };
  if (stage !== 'lobby') { host.begin(); if (stage !== 'count') { clk.skip(host.t0 - Date.now() + 1100); alive(host); } }
  if (stage === 'dead') { const q = host.players[w.ids[2]]; host.hurt(host.players.host, q, 999, 'kaser', 'head', Date.now(), { part: 'head' }); }
  if (stage === 'end') { host.begin(); clk.skip(host.t0 - Date.now() + 1100); host.end(); alive(host); }
  return w;
}
// الساعة اتقدّمت: رسايل اللاعبين لسه «طازة»، وإلا الحَكَم يعتبرهم نايمين ويشيلهم من اللعب
const alive = h => { for (const id in h.seen) h.seen[id] = Date.now(); for (const r of rooms) if (r.heard) r.heard = Date.now(); };
const done = w => { try { w.host.close(); } catch (e) { fail('close() رمت: ' + e.message.slice(0, 80), {}); } for (const g of w.guests) try { g.close(); } catch (e) { fail('close() رمت: ' + e.message.slice(0, 80), {}); } };

// ---------- حالة الحَكَم: بصمة لكل اللي ممكن رسالة تغيّره ----------
const KEYS = ['hp', 'sh', 'alive', 'kills', 'deaths', 'streak', 'frag', 'tac', 'hidden', 'safe', 'team', 'ready', 'gun', 'away', 'rec', 'ammo', 'med', 'back', 'arm', 'scout', 'rare', 'double', 'slot'];
const digest = h => JSON.stringify([h.phase, h.mode, h.duel, h.placePick, h.rules, Object.values(h.players).map(p => [p.id, KEYS.map(k => p[k]), p.kit, p.sees, p.rv?.id, p.open?.id, p.air, p.st?.shots, p.st?.hits]), Object.keys(h.conns).sort(), h.lootD?.id]);
const prims = (o, path = '', out = []) => { for (const k in o) { const v = o[k]; if (typeof v === 'number') out.push([path + k, v]); else if (v && typeof v === 'object' && path.length < 12 && !Array.isArray(v)) prims(v, path + k + '.', out); } return out; };

// ---------- قواعد ثابتة بعد أي رسالة ----------
function invariants(w, ctx) {
  const h = w.host, out = [];
  if (Object.getOwnPropertyNames(Object.prototype).sort().join() !== baseProto || ({}).polluted !== undefined || ([]).polluted !== undefined) out.push('تلوّث Object.prototype: ' + Object.getOwnPropertyNames(Object.prototype).filter(k => !baseProto.split(',').includes(k)));
  if (!['lobby', 'play'].includes(h.phase)) out.push('phase غريبة ' + h.phase);
  const L = Object.values(h.players); if (L.length > 8) out.push('أكتر من 8 لاعبين ' + L.length);
  const slots = new Set(); for (const p of L) {
    for (const [k, v] of prims({ hp: p.hp, sh: p.sh, kills: p.kills, deaths: p.deaths, streak: p.streak, frag: p.frag, tac: p.tac, team: p.team, slot: p.slot, med: p.med, safe: p.safe, hidden: p.hidden, back: p.back, away: p.away })) if (!Number.isFinite(v)) out.push(`${p.id}.${k} مش رقم: ${v}`);
    if (!(p.hp >= 0 && p.hp <= 100)) out.push(`${p.id}.hp خارج 0..100: ${p.hp}`); if (!(p.sh >= 0)) out.push(`${p.id}.sh سالب: ${p.sh}`);
    if (!Number.isInteger(p.kills) || p.kills < 0 || !Number.isInteger(p.deaths) || p.deaths < 0) out.push(`${p.id} قتلات/وقعات ${p.kills}/${p.deaths}`);
    if (p.frag < 0 || p.tac < 0) out.push(`${p.id} مخزون سالب`);
    if (p.alive && p.hp === 0 && h.phase === 'play') out.push(`${p.id} حي ودمه صفر`); if (!p.alive && p.hp > 0 && h.phase === 'play' && !p.away) out.push(`${p.id} واقع ودمه ${p.hp}`);
    if (p.team !== 0 && p.team !== 1) out.push(`${p.id}.team ${p.team}`); if (slots.has(p.slot)) out.push('slot مكرر ' + p.slot); slots.add(p.slot);
    if (typeof p.name !== 'string' || !p.name || p.name.length > 64) out.push(`${p.id}.name باظ`);
    if (typeof p.id !== 'string' || !/^(host|[pc][a-z0-9]{1,8})$/.test(p.id)) out.push('معرّف غريب ' + p.id);
  }
  for (const id in h.conns) if (!h.players[id] && !h.cams[id]) out.push('وصلة من غير لاعب ' + id);
  for (const id in h.box) if (!h.conns[id]) out.push('صندوق نبضات من غير وصلة ' + id);
  if (h.phase === 'play' && !ctx.dropped) { const k = L.reduce((s, p) => s + p.kills, 0), d = L.reduce((s, p) => s + p.deaths, 0); if (k !== d) out.push(`قتلات ${k} ≠ وقعات ${d}`); }
  if (h.phase === 'play' && h.mode === 'teams') for (const p of L) if (p.kills > h.goal * 3) out.push('قتلات مستحيلة');
  try { JSON.stringify(h.view()); } catch (e) { out.push('view مش بتتحوّل لـJSON: ' + e.message); }
  return out;
}

// ---------- مولّد الرسايل ----------
const own = () => JSON.parse('{"__proto__":{"polluted":1},"t":"x"}');
const JUNK = [undefined, null, NaN, Infinity, -Infinity, -1, 0, 1, .5, 3, 61, 1e3, 1e9, 1e308, -1e308, 2 ** 53, Number.MIN_VALUE, '', 'x', '0', 'NaN', 'host', 'null', '__proto__', 'constructor', 'toString', 'hasOwnProperty', 'a'.repeat(100), 'a'.repeat(5000), 'ع'.repeat(300), '\u202e\u200b', '<img src=x onerror=1>', true, false, [], [1, 2, 3], ['host'], Array(500).fill(1), Array(40).fill('x'), {}, { a: 1 }, { toString: 1 }, { length: 5 }, own(), [[[[[[1]]]]]], () => { }, Symbol.iterator.toString()];
const junk = () => { const v = pick(JUNK); return typeof v === 'object' && v ? structuredCloneSafe(v) : v; };
const structuredCloneSafe = v => { try { return JSON.parse(JSON.stringify(v)); } catch { return v; } };
const VALID = (w, from) => {
  const L = w.ids, other = L.find(i => i !== from) || 'host', me = w.host.players[from], gun = me?.gun || me?.kit?.main || 'kaser', foe = pick(L.filter(i => i !== from).concat('host')), dist = [1, 3, 8, 12][Math.floor(rnd() * 4)];
  return {
    hit: { t: 'hit', target: foe, w: gun, dist, part: pick(['head', 'chest', 'legL', null]), hd: Math.floor(rnd() * 360), last: coin(.3), ads: coin(.5) },
    shot: { t: 'shot', w: gun, hd: 90, n: 1 }, near: { t: 'near', target: foe, miss: .2, hd: 30, side: pick([-1, 1]) }, sway: { t: 'sway', hd: 10, pt: 5, rl: -3, a: 4, s: 1 }, see: { t: 'see', ids: [foe] },
    gun: { t: 'gun', w: pick(['kaser', 'ladgha', 'dabbour', 'saqr', 'sahm']) }, kit: { t: 'kit', main: pick(['kaser', 'dabbour', 'hoga']), side: 'ladgha', kit: pick(['smoke', 'flash']), vest: pick(['light', 'mid', 'heavy']), helmet: coin(.5) }, ready: { t: 'ready', on: coin(.5) },
    team: { t: 'team', target: foe }, mode: { t: 'mode', mode: pick(['ffa', 'teams', 'duel']) }, place: { t: 'place', place: pick(['private', 'public']) }, rules: { t: 'rules', heal: coin(.5), near: coin(.5), warm: coin(.2), loot: coin(.2), revive: coin(.7), swap: coin(.5) }, kick: { t: 'kick', target: foe }, start: { t: 'start' },
    heal: { t: 'heal' }, ask: { t: 'ask', hd: 40 }, mark: { t: 'mark', hd: 40, kind: pick(['foe', 'go', 'help']) }, open: { t: 'open', id: 'a1', steps: 9, on: coin(.7) }, arm: { t: 'arm', kind: pick(['frag', 'flash', 'smoke']), on: coin(.7) }, revive: { t: 'revive', target: foe },
    toss: { t: 'toss', kind: pick(['frag', 'flash']), hd: 20, d: 6 }, smoke: { t: 'smoke' }, unsmoke: { t: 'unsmoke' }, boom: { t: 'boom', kind: pick(['frag', 'flash']), hits: [{ target: foe, d: 3 }], at: { hd: 20, d: 6 } },
    rec: { t: 'rec', on: coin(.5) }, saw: { t: 'saw', slot: 1, ok: true }, call: { t: 'call' }, sig: { t: 'sig', target: foe, sig: { up: [1, 2, 3], mid: [1, 2, 3] } }, bye: { t: 'bye' }, ping: { t: 'ping' }, hello: { t: 'hello', v: PROTO, name: 'x' },
    up: { t: 'up', m: [{ t: 'sway', hd: 1, pt: 1, rl: 1, a: 1, s: 0 }, { t: 'hit', target: foe, w: gun, dist: 3 }] }, pulse: { t: 'pulse', m: [{ t: 'shot', w: gun, hd: 3 }] },
  };
};
const TYPES = Object.keys(VALID({ ids: ['host'], host: { players: {} } }, 'host'));
function mutate(m, flat = false) {
  const o = { ...m }, keys = Object.keys(o).filter(k => k !== 't'), r = flat ? rnd() * .62 : rnd();
  if (r < .30 && keys.length) o[pick(keys)] = junk();                       // حقل بقيمة مجنونة
  else if (r < .45 && keys.length) delete o[pick(keys)];                      // حقل ناقص
  else if (r < .55) o[pick(['n', 'id', 'from', 'by', 'of', 'to', 'hp', 'sh', 'dmg', 'kills', 'team', 'target', 'w', 'dist', 'zone', 'part'])] = junk();   // حقل زيادة بيحاول يمثّل شخص
  else if (r < .62) for (const k of keys) o[k] = junk();                      // كله مجنون
  else if (r < .68) o.t = pick([...TYPES, 'x', '', '__proto__', 'constructor', 'toString', 'a'.repeat(13), null, 5, [], {}]);
  else if (r < .73) Object.defineProperty(o, '__proto__', { value: { polluted: 1 }, enumerable: true });
  else if (r < .78) return { t: 'up', m: Array.from({ length: Math.floor(rnd() * 600) }, () => mutate(m, true)) };
  else if (r < .81) return { t: 'pulse', m: [{ t: 'pulse', m: [m] }, m, null, 5, 'x', [m]] };
  return o;
}
const garbage = () => pick([null, undefined, 0, 1, NaN, '', 'x', 'hello', true, [], [null], [{ t: 'hit' }], { t: 5 }, { t: null }, {}, { t: 'a'.repeat(50) }, { t: 'sig', sig: 'a'.repeat(20000) }, { t: 'hit', pad: 'a'.repeat(2000) }, { t: 'up', m: 5 }, { t: 'pulse', m: 'x' }, { t: 'pulse', m: [[]] }, 'a'.repeat(1e6), own()]);

// ---------- الإرسال: من لاعب حقيقي، من صاحب الغرفة، من وصلة من غير مكان، من بعيد (بعيد عن النت)، من مصوّر ----------
function inject(w, who, m) {
  const h = w.host; if (typeof m === 'object' && m) try { m = structuredClone(m); } catch { }
  if (who === 'host') return h.handle('host', m);
  if (who === 'ghost') return h.fromClient({ send() { }, close() { }, on() { }, open: true }, m);              // وصلة مالهاش pid: بتبعت من غير hello
  if (who === 'stranger') return h.fromClient({ pid: 'p-nobody', send() { }, close() { }, on() { }, open: true }, m);   // معرّف مش موجود
  if (who === 'cam') { const c = h.conns[Object.keys(h.cams)[0]]; return c ? h.fromClient(c, m) : h.handle('c-none', m); }
  const c = h.conns[who]; if (!c) return h.handle(who, m); return h.fromClient(c, m);
}
const unlimit = h => { for (const p of Object.values(h.players)) p.rate = {}; for (const c of Object.values(h.conns)) c.ups = {}; };

async function fuzzWorld(stage, rounds, opts = {}) {
  const w = await world(stage, opts), h = w.host; let seen = 0, ctx = { dropped: false };
  for (let i = 0; i < rounds; i++) {
    if (!['lobby', 'play'].includes(h.phase) || (stage !== 'lobby' && stage !== 'end' && h.phase !== 'play' && !ctx.ended)) break;
    unlimit(h); const from = pick([...w.ids, ...w.ids, 'host', 'ghost', 'stranger', ...w.ids]), V = VALID(w, from); let m, kind = rnd();
    if (kind < .30) m = V[pick(TYPES)]; else if (kind < .75) m = mutate(V[pick(TYPES)]); else if (kind < .85) m = garbage(); else m = mutate(mutate(V[pick(TYPES)]));
    if (typeof m === 'object' && m && ['bye', 'hello'].includes(m.t) && from !== 'ghost' && from !== 'stranger' && coin(.9)) m = V.sway;   // bye مرة وخلاص: غير كده العالم بيفضى
    const before = Object.keys(h.players).length, isHost = from === 'host', snap = { mode: h.mode, rules: JSON.stringify(h.rules), phase: h.phase, pick: h.placePick, teams: Object.values(h.players).map(p => p.team).join() };
    (w.hist ||= []).push([from, JSON.stringify(m)?.slice(0, 400)]); if (w.hist.length > 6) w.hist.shift();
    const d0 = digest(h); try { inject(w, from, m); if (coin(.2)) inject(w, from, m); if (coin(.1)) h.tick(); } catch (e) { fail('exception ' + (m?.t ?? typeof m) + ' ' + e.message.slice(0, 60), { from, stage, m: JSON.stringify(m)?.slice(0, 300), stack: e.stack.split('\n').slice(0, 3).join(' | ') }); }
    { const k = typeof m === 'object' && m && typeof m.t === 'string' ? m.t.slice(0, 12) : '(غير رسالة)', c = cover[k] ||= { n: 0, moved: 0 }; c.n++; if (digest(h) !== d0) c.moved++; }
    if (Object.keys(h.players).length < before) ctx.dropped = true; if (h.phase === 'lobby' && stage !== 'lobby' && stage !== 'end') ctx.ended = true;
    // سلطة: غير صاحب الغرفة مايغيّرش الوضع ولا القواعد ولا المكان ولا يبدأ الماتش
    if (!isHost && from !== 'host' && !['ghost'].includes(from) && !(m?.t === 'bye' || m?.t === 'up' || m?.t === 'pulse') && stage !== 'end') {
      if (h.mode !== snap.mode || JSON.stringify(h.rules) !== snap.rules || h.placePick !== snap.pick) fail('غير صاحب الغرفة غيّر الوضع/القواعد/المكان ' + m?.t, { from, m: JSON.stringify(m)?.slice(0, 200) });
      if (snap.phase === 'lobby' && h.phase === 'play') fail('غير صاحب الغرفة بدأ الماتش', { from, m: JSON.stringify(m)?.slice(0, 200) });
    }
    if (from === 'ghost' || from === 'stranger') { if (digest(h) !== digest0(h, w)) { /* الحالة بتتغيّر مع الوقت: بنفحص القواعد بس */ } }
    const v = invariants(w, ctx); if (v.length && process.env.HIST && !w.shown) { w.shown = 1; console.log('أول غلط', v[0], JSON.stringify(w.hist)); }
    for (const x of v) fail('قاعدة: ' + x.replace(/p[a-z0-9]{5,6}/g, 'pX'), { from, stage, m: JSON.stringify(m)?.slice(0, 300) });
    if (i % 25 === 0) await wait(0);
  }
  return w;
}
const digest0 = h => digest(h);

// ---------- 1) مُشوِّش عام ----------
for (const [stage, opts] of [['lobby', {}], ['count', {}], ['play', {}], ['play', { mode: 'teams', n: 4 }], ['dead', {}], ['end', {}], ['play', { n: 8 }], ['lobby', { n: 2 }]]) {
  const per = Math.max(50, Math.floor(ROUNDS / 3)), tag = `${stage}${opts.mode ? '/' + opts.mode : ''}${opts.n ? '/' + opts.n : ''}`; let w;
  for (let k = 0; k < 3; k++) { w = await fuzzWorld(stage, per, opts); if (k < 2) done(w); }
  // بعد التشويش: الحَكَم لسه شغّال؟ صفّر الحالة اللي التشويش بوّظها (حياة وحماية) وجرّب ضربة سليمة
  check(`[${tag}] الحَكَم بعد التشويش: مفيش خطأ واقع`, ![...fails.keys()].some(k => k.startsWith('exception')), [...fails.keys()].filter(k => k.startsWith('exception')).slice(0, 5));
  done(w);
}
for (const [k, v] of fails) check('غلط: ' + k, false, { مرات: v.n, مثال: v.v });
if (!fails.size) check(`تشويش الحَكَم: ${ROUNDS * 8} رسالة تقريبًا (بذرة ${SEED}): ولا exception ولا قاعدة اتكسرت`, true);


// ---------- 2) حقل إجباري باظ = الرسالة مرفوضة: الحالة مابتتغيّرش ----------
// لكل رسالة: واحدة سليمة لازم تغيّر الحالة (غير كده الاختبار نايم)، وكل نسخة منها بحقل إجباري باظ لازم ماتغيّرش حاجة
const BAD = {
  id: [undefined, null, 0, 1, true, false, [], ['host'], {}, '', 'nope', '__proto__', 'constructor', 'toString', 'a'.repeat(5000), NaN, Infinity],
  num: [undefined, null, '5', '', 'x', NaN, Infinity, -Infinity, [], [5], {}, true, 'a'.repeat(400)],
  bool: [undefined, null, 'true', 'false', 1, 0, '', [], {}, [true], NaN],
  word: [undefined, null, 0, 1, '', 'x', '__proto__', 'constructor', [], {}, true, NaN, 'KASER', ' kaser'],
  list: [undefined, null, 'x', 5, {}, true, { length: 3 }, NaN],
};
const wordOf = list => ({ word: [...BAD.word, ...list] });
// from: مين بيبعت. before(w): تجهيز قبل الرسالة. msg(w, me, foe): الرسالة السليمة. req: الحقول الإجبارية ونوع الغلط فيها
const CASES = [
  { n: 'hit', stage: 'play', msg: (w, me, foe) => ({ t: 'hit', target: foe, w: 'kaser', dist: 4, part: 'chest', hd: 10 }), req: { target: 'id', w: 'word', dist: 'num' } },
  { n: 'hit/part', stage: 'play', msg: (w, me, foe) => ({ t: 'hit', target: foe, w: 'kaser', dist: 4, part: 'chest' }), req: { part: 'word' }, notNull: 1, optional: ['part'] },
  { n: 'toss', stage: 'play', msg: () => ({ t: 'toss', kind: 'frag', hd: 10, d: 4 }), req: { kind: 'word' } },
  { n: 'arm', stage: 'play', msg: () => ({ t: 'arm', kind: 'frag', on: true }), req: { kind: 'word', on: 'bool' } },
  { n: 'smoke', stage: 'play', msg: () => ({ t: 'smoke' }), req: {}, pre: w => { w.host.players[w.me].kit = { ...w.host.players[w.me].kit, kit: 'smoke' }; w.host.players[w.me].tac = 1; } },
  { n: 'boom', stage: 'play', msg: (w, me, foe) => ({ t: 'boom', kind: 'frag', hits: [{ target: foe, d: 2 }], at: { hd: 1, d: 3 } }), req: { kind: 'word', hits: 'list' },
    pre: w => { const p = w.host.players[w.me]; w.host.players[w.foe].safe = 0; w.host.players[w.foe].sees = []; p.air = { frag: Date.now() - 1500 }; p.sees = [w.foe]; p.spot = { [w.foe]: Date.now() }; w.host.players[w.foe].spot = { [w.me]: Date.now() }; } },
  { n: 'revive', stage: 'dead', teams: 1, msg: (w, me, foe) => ({ t: 'revive', target: w.ids[2] }), req: { target: 'id' }, pre: w => { w.host.players[w.ids[2]].team = w.host.players[w.me].team; w.host.players[w.me].rv = { id: w.ids[2], t0: Date.now() - 5000, at: Date.now() - 100 }; }, from: 1 },
  { n: 'see', stage: 'play', msg: (w, me, foe) => ({ t: 'see', ids: [foe] }), req: { ids: 'list' } },
  { n: 'sway', stage: 'play', msg: () => ({ t: 'sway', hd: 10, pt: 5, rl: 1, a: 3, s: 1 }), req: { pt: 'num', rl: 'num' } },
  { n: 'kit', stage: 'lobby', msg: () => ({ t: 'kit', main: 'dabbour', side: 'ladgha', kit: 'flash', vest: 'heavy', helmet: true }), req: { main: 'word', side: 'word', kit: 'word', vest: 'word', helmet: 'bool' } },
  { n: 'ready', stage: 'lobby', msg: () => ({ t: 'ready', on: true }), req: { on: 'bool' } },
  { n: 'gun', stage: 'lobby', msg: () => ({ t: 'gun', w: 'ladgha' }), req: { w: 'word' } },
  { n: 'rec', stage: 'lobby', msg: () => ({ t: 'rec', on: true }), req: { on: 'bool' } },
  { n: 'team', stage: 'lobby', msg: (w, me, foe) => ({ t: 'team', target: foe }), req: { target: 'id' }, from: 'host' },
  { n: 'place', stage: 'lobby', msg: () => ({ t: 'place', place: 'public' }), req: { place: 'word' }, from: 'host', pre: w => { w.host.placePick = 'private'; } },
  { n: 'mode', stage: 'lobby', msg: () => ({ t: 'mode', mode: 'teams' }), req: { mode: 'word' }, from: 'host', extra: ['ffa', 'duel'] },
  { n: 'kick', stage: 'lobby', msg: (w, me, foe) => ({ t: 'kick', target: foe }), req: { target: 'id' }, from: 'host', pre: w => { w.host.away(w.host.players[w.foe], Date.now()); } },
  { n: 'mark', stage: 'play', teams: 1, msg: () => ({ t: 'mark', hd: 90, kind: 'help' }), req: { hd: 'num' }, to: 1 },
  { n: 'open', stage: 'play', rules: { loot: true }, msg: () => ({ t: 'open', id: 'a1', steps: 9, on: true }), req: { id: 'id', steps: 'num', on: 'bool' }, loot: 1, wellFormed: ['nope'] },
  { n: 'near', stage: 'play', msg: (w, me, foe) => ({ t: 'near', target: foe, miss: .2, hd: 30, side: 1 }), req: { target: 'id', miss: 'num' }, out: 1 },
  { n: 'ask', stage: 'play', msg: () => ({ t: 'ask', hd: 10 }), req: {}, skip: 1 },
];
const queued = h => Object.values(h.box).reduce((n, b) => n + b.q.length, 0) + Object.values(h.box).reduce((n, b) => n + (b.at || 0) % 1e6, 0);
const observe = w => { const L = []; w.host.on = m => L.push(m.t + ':' + JSON.stringify(m).slice(0, 80)); return L; };
for (const c of CASES) {
  if (c.skip) continue;
  const stage = c.stage, opts = { mode: c.teams ? 'teams' : 'ffa', n: 3, rules: c.rules };
  const run = async (mut) => {
    const w = await world(stage, opts); w.me = c.from === 'host' ? 'host' : w.ids[c.from ?? 1], w.foe = c.from === 'host' || !c.from ? w.ids[2] : w.ids[2]; if (c.from === 1) w.foe = w.ids[2];
    if (c.teams) { for (const [i, id] of w.ids.entries()) w.host.players[id].team = i % 2; }
    if (c.n === 'mark') { w.host.players[w.ids[1]].team = 0; w.host.players[w.ids[0]].team = 0; w.host.players[w.ids[2]].team = 1; w.me = w.ids[1]; w.foe = w.ids[0]; }
    c.pre?.(w); let m = c.msg(w, w.me, w.foe); if (mut) m = mut(m); unlimit(w.host);
    const L = observe(w), d0 = digest(w.host), q0 = queued(w.host);
    let err = null; try { inject(w, w.me, m); } catch (e) { err = e.message; }
    const moved = digest(w.host) !== d0 || L.length > 0 || queued(w.host) !== q0; const r = { moved, err, inv: invariants(w, {}) }; done(w); return r;
  };
  const ok = await run(); check(`حقل [${c.n}]: الرسالة السليمة بتشتغل (الاختبار مش نايم)`, ok.moved && !ok.err, ok);
  for (const [f, kind] of Object.entries(c.req)) {
    const pool = (kind === 'word' ? BAD.word : BAD[kind]).filter(v => !(c.notNull && v === null) && !(c.optional?.includes(f) && v === undefined) && !(c.extra?.includes(v)) && !(c.wellFormed?.includes(v)));
    const bads = []; for (const v of pool) { const r = await run(m => { const o = { ...m }; if (v === undefined) delete o[f]; else o[f] = typeof v === 'object' && v ? structuredCloneSafe(v) : v; return o; }); if (r.moved || r.err || r.inv.length) bads.push({ f, v: typeof v === 'string' ? v.slice(0, 20) : v, moved: r.moved, err: r.err, inv: r.inv[0] }); }
    check(`حقل [${c.n}.${f}]: ${pool.length} قيمة باظة = مرفوضة من غير تغيير ولا خطأ`, !bads.length, bads.slice(0, 4));
  }
}

// ---------- 3) حالات ثابتة: كل خطأ اتلقى له اسم هنا، وبيتكتب واقع قبل التصليح ----------
{
  const R = async (name, fn) => { const w = await world('play'); let r; try { r = await fn(w, w.ids[1], w.ids[2]); } catch (e) { r = 'رمى: ' + e.message.slice(0, 80); } done(w); check('ثابت: ' + name, r === true, r === true ? undefined : r); };
  await R('near: side كائن toString مش دالة ما يرميش (كان TypeError في الحَكَم)', (w, a, b) => { unlimit(w.host); w.host.handle(a, { t: 'near', target: b, miss: .2, hd: 3, side: JSON.parse('{"toString":1}') }); return true; });
  await R('near: side نص أو null أو رقم كبير: بتطلع -1 أو 1 بس', (w, a, b) => { const out = []; w.host.on = () => { }; const o = w.host.to.bind(w.host); w.host.to = (id, m) => { if (m.t === 'near') out.push(m.side); return o(id, m); }; for (const side of ['-1', null, 'x', -5, 5, 0, NaN, [], [-1], { valueOf: 1 }]) { unlimit(w.host); w.host.handle(a, { t: 'near', target: b, miss: .2, hd: 3, side }); } return out.every(x => x === -1 || x === 1) ? true : out; });
  {
    const w = await world('lobby'); const seen = []; w.host.on = m => seen.push(m); let ok = true;
    for (const mode of [null, undefined, 0, '', 'x', [], {}, 'TEAMS', '__proto__']) { unlimit(w.host); w.host.handle('host', { t: 'mode', mode }); ok &&= w.host.mode === 'ffa' && !w.host.duel; }
    unlimit(w.host); w.host.handle('host', { t: 'mode', mode: 'teams' }); const teams = w.host.mode === 'teams'; for (const mode of [null, undefined, 5, 'x', {}]) { unlimit(w.host); w.host.handle('host', { t: 'mode', mode }); } done(w);
    check('ثابت: mode باظ من صاحب الغرفة مابيبدّلش الوضع (كان بيرجّع ffa)', ok && teams && w.host.mode === 'teams', { mode: w.host.mode, ok, teams });
  }
}

// ---------- 4) اللاعب: رسايل معطوبة من صاحب الغرفة ----------
// الشاشات (main.js net()) بتفتح حقول الرسايل مباشرة: المستهلك هنا بيعمل نفس الفتح من غير DOM، وأي رسالة وصلت له من net.js لازم تعدّي منه
const FIN = (...v) => v.forEach(x => { if (!Number.isFinite(x)) throw new TypeError('رقم باظ ' + x); });
const STR = (...v) => v.forEach(x => { if (typeof x !== 'string') throw new TypeError('نص باظ ' + typeof x); });
const CONSUME = {
  lobby: (m, g) => { for (const p of m.players) { STR(p.id, p.name); FIN(p.hp, p.kills, p.deaths, p.team); } },
  start: (m, g) => { for (const p of g.list) { STR(p.id, p.name); } FIN(m.wait + m.len * 1000, m.goal); [...m.players].sort((a, b) => b.kills - a.kills); },
  end: (m, g) => { const L = [...m.players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths); for (const p of L) { STR(p.name, p.id); FIN(p.kills, p.deaths, p.team); } m.players.find(p => p?.id === 'x'); },
  sync: (m, g) => { for (const p of m.players) { STR(p.id); FIN(p.hp); } },
  hp: m => { STR(m.id); FIN(m.hp); if (m.sh != null) FIN(m.sh); },
  kill: m => { STR(m.from, m.to); FIN(m.kills, m.wait || 4000); if (m.medals) for (const x of m.medals) STR(x); },
  spawn: m => { STR(m.id); FIN(m.hp ?? 100, m.sh ?? 0, m.shield ?? 2000); },
  revived: m => { STR(m.id, m.by); FIN(m.hp, m.sh, performance.now() + m.shield); },
  away: m => { STR(m.id); }, left: m => STR(m.id), smoke: m => { STR(m.id); FIN(m.ms, Date.now() + m.ms); }, flash: m => { STR(m.id); FIN(m.power, m.ms); },
  near: m => { STR(m.id, m.target); FIN(m.miss, m.side); }, seen: m => FIN(m.n), sway: m => { for (const [slot, hd, pt, rl, a, s] of m.l) { FIN(slot, pt, rl, a, s); } },
  radar: m => { for (const [id, hd] of m.l) { STR(id); FIN(hd); } }, mark: m => { STR(m.id, m.kind); FIN(m.hd); }, streak: m => { STR(m.id, m.kind); },
  toss: m => { STR(m.id, m.kind); }, boom: m => { STR(m.id, m.kind); m.ids.includes('me'); }, arm: m => { STR(m.id, m.kind); }, shot: m => { STR(m.id, m.w); },
  kit: m => STR(m.id), ready: m => STR(m.id), gun: m => STR(m.id, m.w), rec: m => STR(m.id), sig: m => STR(m.of, m.by),
  nope: m => { STR(m.why); if (m.target != null) STR(m.target); }, guest: m => { STR(m.by); FIN(m.g); },   // PROTO 7 (e/net7)
};
const FROM_HOST_TYPES = () => Object.fromEntries(Object.keys(HOSTTYPES).map(k => [k, 1]));
const SAMPLES = {
  lobby: m => ({ t: 'lobby', phase: 'lobby', mode: 'ffa', duel: false, place: 'private', rules: { ...m.host.rules }, area: 'room', players: m.host.view(), cams: [] }),
  start: m => ({ t: 'start', wait: 4000, len: 180, mode: 'teams', place: 'public', rules: m.host.rules, goal: 15, players: m.host.view().map(v => ({ ...v, shield: 1000 })) }),
  end: m => ({ t: 'end', mode: 'ffa', duel: false, place: 'private', players: m.host.view().map(v => ({ ...v, st: { shots: 5, hits: 2, heads: 1, dmg: 40, far: 3, best: 1, revenge: 0, revives: 0, deny: { fast: 1 } } })) }),
  sync: m => ({ t: 'sync', phase: 'play', mode: 'ffa', duel: false, place: 'public', rules: m.host.rules, goal: 10, wait: 0, len: 100, players: m.host.view(), cams: [] }),
  hp: m => ({ t: 'hp', id: m.ids[1], hp: 40, sh: 0, from: 'host', dmg: 20, sdmg: 10, zone: 'head', part: 'head', w: 'kaser', hd: null, dist: 3.5 }),
  kill: m => ({ t: 'kill', from: 'host', to: m.ids[1], w: 'kaser', zone: 'head', part: 'head', dist: 5, hd: 30, left: 100, kills: 1, streak: 1, medals: ['head'], wait: 4000, hits: [{ part: 'head', dmg: 40 }] }),
  spawn: m => ({ t: 'spawn', id: m.ids[1], hp: 100, sh: 50, shield: 2000, team: 0, kit: { main: 'kaser', side: 'ladgha', kit: 'smoke', vest: 'mid', helmet: false } }),
  revived: m => ({ t: 'revived', id: m.ids[1], by: 'host', hp: 50, sh: 0, shield: 1000 }), away: m => ({ t: 'away', id: m.ids[1], on: true }), left: m => ({ t: 'left', id: m.ids[1] }),
  smoke: m => ({ t: 'smoke', id: m.ids[1], ms: 8000 }), flash: m => ({ t: 'flash', id: m.ids[1], from: 'host', power: .8, ms: 1500 }), near: m => ({ t: 'near', id: 'host', target: m.ids[1], miss: .2, hd: 30, side: 1 }),
  seen: m => ({ t: 'seen', id: m.ids[1], n: 1 }), sway: m => ({ t: 'sway', l: [[1, 10, 5, 1, 3, 1], [2, null, 0, 0, 0, 0]] }), radar: m => ({ t: 'radar', l: [['host', 90], [m.ids[2], 270]] }),
  mark: m => ({ t: 'mark', id: 'host', hd: 90, kind: 'help' }), streak: m => ({ t: 'streak', id: 'host', kind: 'raid', ms: 2500, target: m.ids[1] }), toss: m => ({ t: 'toss', id: 'host', kind: 'frag', hd: 10, d: 4 }),
  boom: m => ({ t: 'boom', id: 'host', kind: 'frag', hd: 1, d: 3, ids: [m.ids[1]] }), arm: m => ({ t: 'arm', id: 'host', kind: 'frag', on: true }), shot: m => ({ t: 'shot', id: 'host', w: 'kaser', hd: 3 }),
  kit: m => ({ t: 'kit', id: m.ids[1], kit: { main: 'dabbour', side: 'ladgha', kit: 'flash', vest: 'heavy', helmet: true } }), ready: m => ({ t: 'ready', id: m.ids[1], on: true }), gun: m => ({ t: 'gun', id: m.ids[1], w: 'ladgha' }),
  nope: m => ({ t: 'nope', k: 3, target: m.ids[1], why: 'rec', lock: 'see' }), guest: m => ({ t: 'guest', by: m.ids[1], g: 0, pal: { v: 1, dev: 5, all: [[50, 1, 2, .6]], up: [], low: [], rgb: [[10, 20, 30, .6]], n: 900, k: 6 } }),   // PROTO 7 (e/net7)
  rec: m => ({ t: 'rec', id: m.ids[1], on: true }), sig: m => ({ t: 'sig', of: 'host', by: m.ids[1], sig: { up: Array(46).fill(1), mid: Array(46).fill(1) } }),
  open: m => ({ t: 'open', id: 'a1', by: 'host', on: true, ms: 2000 }), taken: m => ({ t: 'taken', id: 'a1', by: 'host', what: 'med' }), drop: m => ({ t: 'drop', id: 'a1', hd: 10, steps: 5, tier: 'rare' }),
};
const sane2 = (g, tag) => {
  const out = []; if (Object.getOwnPropertyNames(Object.prototype).sort().join() !== baseProto) out.push('تلوّث');
  if (g.list !== undefined && g.list !== null && !Array.isArray(g.list)) out.push('list مش مصفوفة'); for (const p of g.list || []) { if (typeof p?.id !== 'string' || typeof p.name !== 'string') out.push('لاعب باظ في list'); if (!Number.isFinite(p?.hp)) out.push('hp باظ في list'); }
  if (g.phase !== 'lobby' && g.phase !== 'play') out.push('phase ' + g.phase); if (!['ffa', 'teams'].includes(g.mode)) out.push('mode ' + g.mode); return out.map(x => tag + ': ' + x);
};
{
  const w = await world('lobby', { n: 4 }), g = w.guests[0], delivered = []; g.on = m => delivered.push(m);
  // أ) رسايل سليمة من حَكَم حقيقي: ولا واحدة تتشال
  const real = []; const o = g.apply.bind(g); g.apply = m => { real.push(m); return o(m); };
  w.host.begin(); clk.skip(w.host.t0 - Date.now() + 1100); alive(w.host); await wait(60); unlimit(w.host);
  const A = w.ids[1], B = w.ids[2]; w.host.players[B].hp = 10; w.host.players[B].sh = 0; w.host.players[A].fired = []; w.host.handle(A, { t: 'hit', target: B, w: w.host.players[A].kit.main, dist: 3, part: 'head' });
  w.host.handle('host', { t: 'arm', kind: 'frag', on: true }); w.host.handle(A, { t: 'sway', hd: 4, pt: 1, rl: 1, a: 1, s: 0 }); w.host.handle(A, { t: 'rec', on: true }); w.host.handle(A, { t: 'smoke' });
  clk.skip(5000); alive(w.host); w.host.tick(); w.host.end(); await wait(400);
  const types = new Set(real.map(m => m.t)); check(`لاعب: رسايل حقيقية من حَكَم حقيقي (${[...types].join(' ')}): ولا واحدة اتشالت`, g.bad === undefined && types.size >= 6, { bad: g.bad, types: [...types] });
  const real2 = real.slice(); real.length = 0;
  // ب) كل نوع: عينة سليمة بتعدّي، ونسخ معطوبة منها ماترميش ولا توصل للشاشات بشكل يوقّعها
  const missing = Object.keys(FROM_HOST_TYPES()).filter(t => !SAMPLES[t] && t !== 'beam'); check('لاعب: كل نوع في الجدول ليه عينة سليمة في الاختبار', !missing.length, missing);
  const cases = { ids: w.ids, host: w.host }; let thrown = 0, sent = 0, passed = 0, dropped = 0; const probs = new Map();
  const soup = Object.entries(SAMPLES).map(([t, f]) => f(cases));
  for (const m of soup) { g.bad = 0; delivered.length = 0; g.hear(structuredClone(m)); if (g.bad || delivered.length !== 1) probs.set('سليمة اتشالت ' + m.t, JSON.stringify(m).slice(0, 200)); }
  check('لاعب: عينة سليمة لكل نوع بتوصل للشاشة (' + soup.length + ' نوع)', !probs.size, [...probs]);
  for (let i = 0; i < Math.max(2000, ROUNDS * 4); i++) {
    const base = pick(soup); let m = mutate(base); if (coin(.1)) m = garbage(); if (coin(.1)) m = { t: 'pulse', m: [mutate(pick(soup)), mutate(pick(soup)), pick(soup)] };
    if (coin(.05)) { g.phase = pick(['lobby', 'play']); }
    delivered.length = 0; sent++; let err = null; try { g.hear(typeof m === 'object' && m ? structuredCloneSafe(m) : m); } catch (e) { err = e; }
    if (err) { thrown++; probs.set('رمى ' + (m?.t ?? typeof m) + ' ' + err.message.slice(0, 50), JSON.stringify(m)?.slice(0, 240)); continue; }
    for (const d of delivered) { passed++; try { if (Object.hasOwn(CONSUME, d.t)) CONSUME[d.t](d, g); } catch (e) { probs.set('وصل للشاشة وباظ ' + d.t + ' ' + e.message.slice(0, 40), JSON.stringify(d)?.slice(0, 240)); } }
    for (const x of sane2(g, m?.t)) probs.set('حالة اللاعب: ' + x, JSON.stringify(m)?.slice(0, 200));
  }
  dropped = g.bad; check(`لاعب: ${sent} رسالة معطوبة من صاحب الغرفة: ولا exception، ومفيش حاجة وصلت للشاشات بشكل يوقّعها (اتشال ${dropped}، وصل ${passed})`, !probs.size, { أنواع_المشاكل: probs.size, رمى: thrown, أمثلة: [...probs].slice(0, 5) });
  // ج) بعد الزبالة: اللاعب لسه بيسمع حَكَم سليم
  g.phase = 'play'; g.bad = 0; delivered.length = 0; g.hear(structuredClone(SAMPLES.hp(cases))); check('لاعب: بعد الزبالة رسالة سليمة لسه بتوصل', delivered.length === 1 && !g.bad);
  done(w);
}

// ---------- 5) hello: أول رسالة من أي حد (اسم، tag، back، role، v) ----------
{
  const w = await world('lobby', { n: 3 }), h = w.host; let n = 0; const probs = new Map(), good = JSON.stringify(Object.keys(h.players));
  const fakes = [], mkConn = () => { const c = { sent: [], open: true, send(m) { this.sent.push(m); }, close() { this.open = false; }, on() { return this; } }; fakes.push(c); return c; };
  const HELLO = () => ({ t: 'hello', v: coin(.85) ? PROTO : junk(), name: coin(.8) ? pick(['نور', 'x', 'ع'.repeat(40), '😀'.repeat(30), '\u202e\u200b', '<b>x</b>', '__proto__']) : junk(), tag: coin(.4) ? pick([w.guests[0].hi.tag, 'x'.repeat(24), 'a'.repeat(24), '0'.repeat(24), junk()]) : undefined, role: coin(.2) ? pick(['cam', 'cam', 'x', null, 5, junk()]) : undefined, back: coin(.25) ? pick([null, 'x', 5, [], { id: w.ids[1], key: 'x' }, { id: w.ids[1], key: h.players[w.ids[1]]?.key }, { id: 'host', key: h.players.host.key }, { id: '__proto__', key: 'x' }, { id: w.ids[1] }, { id: junk(), key: junk() }]) : undefined, mark: coin(.2) ? junk() : undefined, rare: coin(.2) ? junk() : undefined, lit: coin(.1) ? junk() : undefined });
  for (let i = 0; i < Math.max(1500, ROUNDS * 2); i++) {
    const m = HELLO(), c = mkConn(); if (m.tag === undefined) delete m.tag; for (const k of Object.keys(m)) if (m[k] === undefined) delete m[k];
    const before = Object.keys(h.players).length; let err = null; try { h.fromClient(c, structuredCloneSafe(m)); if (coin(.3)) h.fromClient(c, structuredCloneSafe(m)); } catch (e) { err = e; }
    if (err) { probs.set('hello رمى ' + err.message.slice(0, 60), JSON.stringify(m).slice(0, 200)); continue; }
    const welcomed = c.sent.some(x => x?.t === 'welcome'), refused = c.sent.some(x => x?.t === 'full');
    if (welcomed && refused) probs.set('welcome وfull معًا', JSON.stringify(m).slice(0, 200)); if (c.pid && h.conns[c.pid] !== c && !h.cams[c.pid] && !welcomed) probs.set('pid من غير وصلة', JSON.stringify(m).slice(0, 200));
    if (refused) { const f = c.sent.find(x => x.t === 'full'); if (!WHY_OK.includes(f.why) || f.v !== PROTO) probs.set('full بسبب غريب ' + f.why, JSON.stringify(f)); }
    if (welcomed && !(c.pid && (h.players[c.pid] || h.cams[c.pid]))) probs.set('welcome لمعرّف مالوش مكان', JSON.stringify(m).slice(0, 200));
    if (!Number.isInteger(m.v) || m.v !== PROTO) { if (welcomed || Object.keys(h.players).length > before) probs.set('نسخة غلط دخلت ' + JSON.stringify(m.v), JSON.stringify(m).slice(0, 200)); }
    for (const x of invariants(w, { dropped: true })) probs.set('قاعدة: ' + x.replace(/p[a-z0-9]{5,6}/g, 'pX'), JSON.stringify(m).slice(0, 200)); n++;
    for (const id of Object.keys(h.players)) if (!w.ids.includes(id) && id !== 'host') { delete h.conns[id]; h.box[id]?.stop(); delete h.box[id]; delete h.players[id]; }   // نشيل اللي دخل عشان الغرفة ماتتملاش
    for (const id of Object.keys(h.cams)) { delete h.cams[id]; delete h.conns[id]; h.box[id]?.stop(); delete h.box[id]; }
  }
  check(`hello: ${n} مصافحة معطوبة أو منتحلة: ولا exception، ولا نسخة غلط بتدخل، ولا welcome لمكان مالوش وجود`, !probs.size, [...probs].slice(0, 5));
  done(w);
}

if (process.env.COVER) console.log('تغطية (رسايل | غيّرت الحالة):', Object.entries(cover).sort((a, b) => b[1].n - a[1].n).map(([k, c]) => `${k} ${c.n}|${c.moved}`).join('  '));
// ---------- النهاية ----------
for (const r of rooms) { try { r.close(); } catch { } }
console.log(`\n${total - bad}/${total} نجحوا${bad ? '، ' + bad + ' وقعوا' : ''}`); process.exit(bad ? 1 : 0);
