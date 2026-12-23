// مسار ج-عين «نفس اللبس» (EYE_SPRINT 3-ج): «اتحسبت على لاعب غلط» كام، ومنين، على تسجيلات whostatic الخام (tests/whoout/raw، محلي ومش في git).
//   node tests/who/alike.mjs base --tags=qa-old-full,h2-full [--boot=2000]     خط الأساس: لكل تسجيل وإعداد (خاص 3 و4): الغلط، والغلط على «الشبيه» (pairs.json)، والضايع بالهوية، واللي الكاشف ماشافوش
//   node tests/who/alike.mjs why --tag=h2-full                                   الغلط جه منين: الصفوف اللي فيها أرقام اللون (w) حسب حكم اللون وحكم 0.9.2، والصفوف اللي من غير لون (رجوع 0.8)
//   node tests/who/alike.mjs replay --tag=h2-full [--set=k:v,...] [--rule=...]  القرار من جديد بكود js/eye النهارده (belief.judge) على نفس الطلقات، قصاد المسجّل
// كل الأرقام: صور ثابتة على الماك (محاكاة، مش موبايل)، 17 شخص من فيديوهات CCTV، والنور بالحساب. الفترات bootstrap على الأشخاص (95%).
import { readFileSync, existsSync } from 'fs';

const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, mode = process.argv[2];
const ROOT = new URL('../..', import.meta.url).pathname, RAW = ROOT + 'tests/whoout/raw/', DATA = ROOT + 'tests/data/';
export const load = tag => readFileSync(`${RAW}${tag}.jsonl`, 'utf8').split('\n').filter(Boolean).flatMap(l => JSON.parse(l));
export const pairs = existsSync(DATA + 'pairs.json') ? JSON.parse(readFileSync(DATA + 'pairs.json')) : [];
// --twins=ملف (من tests/who/texpairs.mjs --dump): الشبيهين = أزواج NOTES + أي اتنين اللوبي كان هيقولهم «لبسكم شبه بعض» باللون (mutual ≥ 0.6)
const TW = arg('twins') && existsSync(arg('twins')) ? JSON.parse(readFileSync(arg('twins'))).filter(x => x.mutual >= .6).map(x => [x.a, x.b]) : [];
const MUT = existsSync(RAW + 'twins.json') ? JSON.parse(readFileSync(RAW + 'twins.json', 'utf8')) : [], MU = (a, b) => MUT.find(x => x.a === a && x.b === b || x.a === b && x.b === a)?.mutual ?? 0;
export const twin = (a, b) => a != null && b != null && [...pairs, ...TW].some(([x, y]) => x === a && y === b || x === b && y === a);
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const shuffle = (L, r) => { L = [...L]; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; };

// روستر الهدف بنفس حساب tests/whostatic.mjs plan (عشان الصفوف اللي من غير w): P + (N-2) من نفس الفيديو أولًا
let IDS = null;
export function rosterOf(P, N) {
  if (!IDS) IDS = [...new Set(JSON.parse(readFileSync(DATA + 'manifest.json')).map(e => e.person))].sort();
  const grp = id => id.split('_')[0], r = mulberry(hash(`${P}/${N}`)), same = shuffle(IDS.filter(i => i !== P && grp(i) === grp(P)), r), other = shuffle(IDS.filter(i => i !== P && grp(i) !== grp(P)), r), pool = [...same, ...other];
  return [P, ...pool.slice(0, N - 2)];
}
// الهدف قصاده شبيه في نفس الروستر (أزواج NOTES.md)
export const alikeRoster = x => (x.w ? Object.keys(x.w.R) : rosterOf(x.q, x.N)).some(id => twin(x.q, id));

const FOUND = new Set(['hit', 'unsure', 'stranger', 'mirror', 'ally', 'down']), LOST = new Set(['unsure', 'stranger', 'mirror']);
const T = x => x.role === 'target' && x.N;
const M = {   // اسم: [مقام، بسط]
  found: [() => true, x => FOUND.has(x.st)],                                     // الحكم بالبكسل لقى شخص (من كل الطلقات على لاعب)
  air: [() => true, x => !FOUND.has(x.st)],                                      // الكاشف/الحكم ماشافش (المسار أ/ب، مش القرار)
  wrong: [x => FOUND.has(x.st), x => x.st === 'hit' && x.id !== x.q],            // بوابة WHO 8
  twin: [x => FOUND.has(x.st), x => x.st === 'hit' && twin(x.q, x.id)],          // الغلط على الشبيه بالذات
  lost: [x => FOUND.has(x.st), x => LOST.has(x.st)],                             // ضايع بالهوية (القرار)
  right: [x => FOUND.has(x.st), x => x.st === 'hit' && x.id === x.q],
};
export function cell(rows, m, B = 2000) {
  const [den, num] = M[m], g = new Map(); for (const x of rows) { if (!den(x)) continue; const a = g.get(x.q) || [0, 0]; a[1]++; if (num(x)) a[0]++; g.set(x.q, a); }
  const L = [...g.values()], n = L.reduce((s, a) => s + a[1], 0), v = n ? L.reduce((s, a) => s + a[0], 0) / n * 100 : NaN; if (L.length < 2 || !B) return { v, n };
  const r = mulberry(11), bs = []; for (let b = 0; b < B; b++) { let a = 0, d = 0; for (let k = 0; k < L.length; k++) { const q = L[Math.floor(r() * L.length)]; a += q[0]; d += q[1]; } if (d) bs.push(a / d * 100); } bs.sort((a, b) => a - b);
  return { v, lo: bs[Math.floor(bs.length * .025)], hi: bs[Math.floor(bs.length * .975)], n };
}
export const fmt = c => !c || isNaN(c.v) ? '-' : `${c.v.toFixed(1)}${c.lo != null ? ` [${c.lo.toFixed(1)}-${c.hi.toFixed(1)}]` : ''}`;
const pad = (a, w) => a.map((s, i) => String(s).padEnd(i ? w : 30)).join('');

export function table(name, R, B = +arg('boot', 2000)) {
  const out = {}; for (const c of ['3/private', '4/private']) {
    const [N, place] = c.split('/'), rows = R.filter(x => T(x) && x.N == N && x.place === place), al = rows.filter(alikeRoster), o = out[c] = {};
    for (const [k, L] of [['all', rows], ['alike', al], ['plain', rows.filter(x => !alikeRoster(x))]]) o[k] = Object.fromEntries(Object.keys(M).map(m => [m, cell(L, m, B)]));
    console.log(pad([`${name} ${c}`, 'لقى شخص', 'لاعب غلط', 'غلط على الشبيه', 'ضايع بالهوية', 'صح', 'الكاشف ماشافش'], 22));
    for (const k of ['all', 'plain', 'alike']) console.log(pad([{ all: '  كل الطلقات على لاعب', plain: '  (أ) روستر لبسه مختلف', alike: '  (ب) روستر فيه شبيهين (NOTES)' }[k], `${o[k].found.v.toFixed(1)} (${o[k].found.n})`, fmt(o[k].wrong), fmt(o[k].twin), fmt(o[k].lost), fmt(o[k].right), fmt(o[k].air)], 22));
  }
  return out;
}

function why(R) {
  const C = {}, add = k => C[k] = (C[k] || 0) + 1; let n = 0, wr = 0;
  for (const x of R) { if (!T(x) || x.place !== 'private' || !FOUND.has(x.st)) continue; n++; if (!(x.st === 'hit' && x.id !== x.q)) continue; wr++;
    const w = x.w, tw = twin(x.q, x.id) ? 'شبيه' : 'مش شبيه';
    if (!w) { add(`من غير ألوان (رجوع 0.8: look.js among) · ${tw}`); continue; }
    add(`لون=${w.k} · 0.9.2=${w.old}${w.oid === x.id ? ' (نفس الغلط)' : w.oid === x.q ? ' (كان صح)' : ''} · ${tw}`); }
  console.log(`خاص (3 و4): لقى ${n}، غلط ${wr} (${(wr / n * 100).toFixed(1)}%)`); for (const [k, v] of Object.entries(C).sort((a, b) => b[1] - a[1])) console.log(String(v).padStart(5), `${(v / wr * 100).toFixed(0).padStart(3)}%`, k);
}

// القرار من جديد بكود النهارده (js/eye/belief.js judge، اعتقاد فاضي زي h2: صور ثابتة)، والصفوف من غير w زي ما هي إلا لو rule.nw اتدّى
export async function replay(R, set = {}, wset = {}, v = { alike: process.argv.includes('--alike'), nw: process.argv.includes('--nw'), aset: parse(arg('aset')) }) {
  const F = await import('../../js/eye/flags.js'); F.EYE2.alike = !!v.alike; F.EYE2.tex = !!v.tex;
  const W = await import('../../js/eye/who.js'), Bm = await import('../../js/eye/belief.js'), o = { ...Bm.BEL, ...set, alike: { ...Bm.BEL.alike, ...v.aset } }, ow = { ...W.WHO, ...wset }, st = s => s === 'enemy' ? 'hit' : s === 'pend' ? 'unsure' : s;
  // الصفوف من غير ألوان (رجوع 0.8، look.js among): --nw = قاعدة «مفيش قرعة» في recall (خاص و2 مرشحين أو أكتر: حكم look.js بيتحسب بس لو قفله 'look').
  // القفل مش متسجّل في الخام، فبيتقدّر من صف score (درجة look.js للشخص قصاد الهدف sq وأعلى تاني top، الحد 0.8 والفرق 0.8 زي look.js RULE). تقدير، مش قياس
  const S = new Map(); for (const x of R) if (x.role === 'score') S.set(`${x.q}|${x.f}|${x.part}|${x.light}`, x);
  const nw = !!v.nw, looked = x => { if ('ol' in x) return x.ol === 'look'; const s = S.get(`${x.q}|${x.f}|${x.part}|${x.light}`); if (!s) return false; return x.id === x.q ? s.sq >= .8 && s.sq - s.top >= .8 : s.top >= .8 && s.top - s.sq >= .8; };
  return R.map(x => {
    // tw: «مفيش قرعة» والمنطقة الميتة بين الشبيهين في الروستر بس (twinsOf في who.js)، بتعريف (ب). --alltw = أي اتنين (القديم)
    const TWA = v.alltw || process.argv.includes('--alltw');
    // البند 1 (who.coin، c3): مع alike في الخاص القرعة لو المختار ليه حد في الروستر mutual ≥ near (.3)، من غير استثناء look. --coin=old = القاعدة القديمة
    const c3 = v.alike && o.alike.c3 && arg('coin', 'n3') === 'n3', n3 = () => rosterOf(x.q, x.N).some(id => id !== x.id && (TWA || MU(x.id, id) >= o.alike.near));
    if (nw && !x.w && x.N && x.role === 'target' && x.place === 'private' && x.N >= 3 && x.st === 'hit' && (c3 ? n3() : !looked(x) && (TWA || rosterOf(x.q, x.N).some(id => id !== x.id && twin(x.id, id))))) return { ...x, st: 'unsure', id: null, cause: 'coin' };
    if (!x.w || !x.N || x.role === 'score') return x; const w = x.w, ids = Object.keys(w.R), Rm = Object.fromEntries(ids.map(k => { const vv = w.R[k]; return [k, { self: vv.includes('s'), ally: vv.includes('a'), down: vv.includes('d'), ...(v.alike && { tw: new Set(ids.filter(j => j !== k && (TWA || twin(k, j)))) }) }]; }));
    const t = ow.tols.indexOf(ow.tol), d = { ...w, t }, k = W.decide(d, ow, t), B = new Bm.Belief(o), u = B.judge({ tid: null, d, k, old: { status: w.old, id: w.oid, lock: w.olock ?? undefined }, R: Rm, place: w.place, now: 0, pan: () => null, f: 1000, pos: null });
    return { ...x, st: st(u.status), id: ['enemy', 'ally', 'down'].includes(u.status) ? u.id : null, why2: u.why };
  });
}
const parse = s => Object.fromEntries((s || '').split(',').filter(Boolean).map(kv => { const [k, v] = kv.split(':'); return [k, isNaN(+v) ? v : +v]; }));

if (mode === 'base') { for (const t of arg('tags', 'qa-old-full,h2-full').split(',')) { table(t, load(t)); console.log(); } }
else if (mode === 'why') why(load(arg('tag', 'h2-full')));
else if (mode === 'grid') {   // كل التركيبات في تشغيل واحد (الملف بيتقري مرة): node tests/who/alike.mjs grid --tag=h2-full
  const R = load(arg('tag', 'h2-full')), V = arg('v') ? JSON.parse(arg('v')) : [['هـ2 النهارده (alike مقفول)', {}], ['منطقة ميتة بس', { alike: 1, aset: { oldLook: false } }], ['منطقة ميتة + مفيش قرعة', { alike: 1, nw: 1, aset: { oldLook: false } }], ['+ صوت 0.9.2 بشرط look', { alike: 1, nw: 1, aset: {} }]];
  for (const [name, v] of V) { const o = table(name, await replay(R, v.set || {}, {}, { aset: {}, ...v }), +arg('boot', 0)); console.log(); if (arg('csv')) console.error(['3/private', '4/private'].map(c => ['plain', 'alike'].map(k => `${o[c][k].wrong.v.toFixed(1)}/${o[c][k].lost.v.toFixed(1)}`).join(' ')).join(' | '), '  ', name); } }
// cause: «ضاع» الزيادة في (أ) و(ب) بالسبب: من غير ألوان (قرعة) بالجزء، المنطقة الميتة، oldAmb. node tests/who/alike.mjs cause --tag=h2-full --twins=...
else if (mode === 'cause') {
  const R = load(arg('tag', 'h2-full')), base = await replay(R, {}, {}, { aset: {} }), A = await replay(R, {}, {}, { alike: 1, nw: 1, aset: {} }), noDz = await replay(R, {}, {}, { alike: 1, nw: 1, aset: { amb: 0 } }), noOld = await replay(R, {}, {}, { alike: 1, nw: 1, aset: { oldAmb: false } });
  const lost = x => LOST.has(x.st), F = x => FOUND.has(x.st);
  for (const N of [3, 4]) for (const k of ['plain', 'alike']) {
    const I = [...R.keys()].filter(i => { const x = R[i]; return T(x) && x.place === 'private' && x.N === N && (k === 'alike') === alikeRoster(x) && F(A[i]); }), c = {}, n = I.length;
    for (const i of I) { if (!lost(A[i]) || lost(base[i])) continue; const why = A[i].cause === 'coin' ? `من غير ألوان (${R[i].part})` : !lost(noDz[i]) && !lost(noOld[i]) ? 'الاتنين' : !lost(noDz[i]) ? 'المنطقة الميتة' : !lost(noOld[i]) ? 'oldAmb' : 'تاني'; c[why] = (c[why] || 0) + 1; }
    const lb = I.filter(i => lost(base[i])).length, la = I.filter(i => lost(A[i])).length;
    console.log(`${N} خاص ${k === 'alike' ? '(ب)' : '(أ)'}: ضاع ${(lb / n * 100).toFixed(1)} ← ${(la / n * 100).toFixed(1)} (${n} طلقة). الزيادة:`, Object.entries(c).sort((a, b) => b[1] - a[1]).map(([w, m]) => `${w} ${(m / n * 100).toFixed(1)}`).join(' · '));
  }
}
else if (mode === 'replay') { const R = load(arg('tag', 'h2-full')); table(arg('tag', 'h2-full') + ' مسجّل', R); console.log(); table('القرار من جديد', await replay(R, parse(arg('set')), parse(arg('wset')))); }
else if (process.argv[1]?.endsWith('alike.mjs')) console.log('base | why | replay (شوف أول الملف)');
