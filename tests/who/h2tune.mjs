// تظبيط أوزان هـ2 (WHO_PLAN 5، js/eye/belief.js) من غير ما نعيد التشغيل: نفس أرقام القرار اللي h1.js بيسجّلها جنب كل طلقة (w) في tests/whostatic.mjs.
// صور ثابتة: مفيش تاريخ تتبع ولا ذاكرة، فده بيقيس القرار نفسه (البداية + اللون + حكم 0.9.2) والضربة المعلّقة بتبقى «مش متأكد» (مفيش دليل جاي).
//   node tests/who/h2tune.mjs show --tag=qa-h1-full [--set=beta:1,ref:-2.5] [--half=tune|hold|all]
//   node tests/who/h2tune.mjs grid --tag=qa-h1-full                    بيدوّر على tune بس، وبيطبع hold للأحسن
//   node tests/who/h2tune.mjs write --tag=qa-h1-full --as=اسم [--set=...] بيكتب tests/whoout/raw/<اسم>.jsonl، وبعده whogate/whostatic sum عادي
// النص: نفس tests/who/tune.mjs (بذرة 18، أول 9 أشخاص tune، والغريب بيتقسم بنفسه). مفيش لخبطة هنا: raw الـqa متلخبط من الصفحة (tests/who/mix.js).
import { readFileSync, writeFileSync } from 'fs';
import { WHO, decide } from '../../js/eye/who.js';
import { BEL, colour, prior, posterior, settle, opts } from '../../js/eye/belief.js';

const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, mode = process.argv[2];
const ROOT = new URL('../..', import.meta.url).pathname, RAW = ROOT + 'tests/whoout/raw/', tag = arg('tag', 'qa-h1-full');
const R = readFileSync(`${RAW}${tag}.jsonl`, 'utf8').split('\n').filter(Boolean).flatMap(l => JSON.parse(l));
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ids = [...new Set(R.filter(x => x.role === 'target').map(x => x.q))].sort(), r = mulberry(+arg('seed', 18)), sh = [...ids];
for (let i = sh.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [sh[i], sh[j]] = [sh[j], sh[i]]; }
const TUNE = new Set(sh.slice(0, Math.ceil(ids.length / 2))), half = h => h === 'all' ? () => true : h === 'tune' ? x => TUNE.has(x.q) : x => !TUNE.has(x.q);
const parse = s => Object.fromEntries((s || '').split(',').filter(Boolean).map(kv => { const [k, v] = kv.split(':'); return [k, isNaN(+v) ? v : +v]; }));

// الحكم الجديد على صف واحد
export function again(x, o0) {
  const w = x.w; if (!w) return x; const o = opts(w.place, o0); const st = s => s === 'enemy' ? 'hit' : s === 'pend' ? 'unsure' : s;
  const Rm = Object.fromEntries(Object.entries(w.R).map(([k, v]) => [k, { self: v.includes('s'), ally: v.includes('a'), down: v.includes('d') }]));
  const t = WHO.tols.indexOf(WHO.tol), d = { ...w, t }, k = decide(d, WHO, t), old = { status: w.old, id: w.oid };
  const players = Object.entries(Rm).map(([id, v]) => ({ id, self: v.self })), P = posterior(prior(players, w.place, o), colour(d, k, old, o));
  const v = settle(P, Rm, w.place, old, o, k.v === 'none'); return { ...x, st: st(v.status), id: v.status === 'enemy' || v.status === 'ally' || v.status === 'down' ? v.id : null, k: k.v };
}
// الأرقام زي whogate (نقطة بس، من غير فترات): لكل إعداد
const FOUND = new Set(['hit', 'unsure', 'stranger', 'mirror', 'ally', 'down']), LOST = new Set(['unsure', 'stranger', 'mirror']), FULLVIS = new Set(['full', 'head', 'lower']);
function score(rows) {
  const out = {}; for (const c of ['3/private', '4/private', '3/public', '4/public']) {
    const [N, place] = c.split('/'), L = rows.filter(x => x.N == N && x.place === place && FOUND.has(x.st)), T = L.filter(x => x.role === 'target'), S = L.filter(x => x.role === 'stranger' && FULLVIS.has(x.part)), sm = T.filter(x => x.part === 'head' || x.part === 'arm'), pc = (a, b) => b ? +(a / b * 100).toFixed(1) : NaN;
    out[c] = { lost: pc(T.filter(x => LOST.has(x.st)).length, T.length), wrong: pc(T.filter(x => x.st === 'hit' && x.id !== x.q).length, T.length), small: pc(sm.filter(x => x.st === 'hit' && x.id === x.q).length, sm.length), by: pc(S.filter(x => x.st === 'hit').length, S.length), right: pc(T.filter(x => x.st === 'hit' && x.id === x.q).length, T.length) };
  }
  return out;
}
const fmt = s => Object.entries(s).map(([c, v]) => `${c.padEnd(10)} ضايع ${String(v.lost).padStart(5)} غلط ${String(v.wrong).padStart(5)} جزء ${String(v.small).padStart(5)} غريب ${String(v.by).padStart(5)} صح ${String(v.right).padStart(5)}`).join('\n');
// الهدف للتظبيط (الخاص بوابته الأهم): ضايع + 2×غلط فوق 5 + نقص الجزء، والعام: الغريب فوق 5 والضايع
const PL = arg('place', 'all'), cost = s => (PL !== 'public' ? ['3/private', '4/private'].reduce((a, c) => a + s[c].lost + 2 * s[c].wrong + .5 * (100 - s[c].small), 0) : 0) + (PL !== 'private' ? ['3/public', '4/public'].reduce((a, c) => a + 4 * Math.max(0, s[c].by - 5) + s[c].lost + 2 * s[c].wrong, 0) : 0);

const pub = parse(arg('pub')), base = { ...BEL, ...parse(arg('set')), public: { ...BEL.public, ...pub } }, run = (o, h) => score(R.filter(x => half(h)(x) && (PL === 'all' || x.place === PL)).map(x => again(x, o)));
if (mode === 'show') { for (const h of (arg('half') ? [arg('half')] : ['tune', 'hold'])) console.log(`--- ${h} ${JSON.stringify(parse(arg('set')))}\n${fmt(run(base, h))}`); console.log(`--- h1 كما هو (tune / hold)\n${fmt(score(R.filter(half('tune'))))}\n${fmt(score(R.filter(half('hold'))))}`); }
else if (mode === 'grid') {
  const G = JSON.parse(arg('grid', 'null')) || { beta: [.5, 1, 2, 4, 8], ref: [-3, -2, -1.5, -1], span: [4, 8, 20], old: [1, 2, 4], n0: [150, 500, 1500], win: [1.5, 2, 3], team: [2] }, keys = Object.keys(G); let best = [];
  const rec = (i, o) => { if (i === keys.length) { const s = run(o, 'tune'), c = cost(s); best.push({ c, o: Object.fromEntries(keys.map(k => [k, PL === 'public' ? o.public[k] : o[k]])), s }); best.sort((a, b) => a.c - b.c); best = best.slice(0, 8); return; } for (const v of G[keys[i]]) rec(i + 1, PL === 'public' ? { ...o, public: { ...o.public, [keys[i]]: v } } : { ...o, [keys[i]]: v }); };
  rec(0, { ...base }); /* --place=public: الأوزان دي بتتحط في BEL.public (العام بس) */ for (const b of best) console.log(b.c.toFixed(1), JSON.stringify(b.o)); const b0 = best[0]; console.log(`\nالأحسن على tune:\n${fmt(b0.s)}\nنفسه على hold:\n${fmt(run(PL === 'public' ? { ...base, public: { ...base.public, ...b0.o } } : { ...base, ...b0.o }, 'hold'))}`);
} else if (mode === 'write') { const o = base, h = arg('half', 'all'), L = R.filter(x => x.role === 'score' || half(h)(x)).map(x => x.role === 'score' ? x : again(x, o)); writeFileSync(`${RAW}${arg('as')}.jsonl`, JSON.stringify(L) + '\n'); console.log('كتب', arg('as'), L.length); }
else console.log('show | grid | write (شوف أول الملف)');
