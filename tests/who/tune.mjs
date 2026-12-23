// تظبيط حدود هـ1 (WHO_PLAN 3.4) من غير ما نعيد التشغيل: tests/whostatic.mjs run --who=/tests/who/h1.js بيسجّل أرقام القرار جنب كل طلقة (w)،
// والملف ده بيعيد القرار بنفس decide وverdict بتوع js/eye/who.js بأي حدود، وبيكتب نسخة من النتايج يتعملها sum عادي (نفس الجدول والفترات).
//   node tests/who/tune.mjs grid --tag=h1-full [--seed=18]          بيدوّر على الحدود على نص الأشخاص (tune)، وبيطبع النص التاني (hold) لوحده
//   node tests/who/tune.mjs split --tag=h1-full --set=...                    نفس الأرقام مقسومة: روستر فيه لبس شبه بعض (pairs.json) ولا لأ
//   node tests/who/tune.mjs write --tag=h1-full --as=اسم [--set=view:1,tol:.12,...] [--half=hold|tune|all] [--old]
//        بيكتب tests/whoout/raw/<اسم>.jsonl: الحكم الجديد بالحدود دي (أو --old: حكم 0.9.2 على نفس الطلقات بالظبط). بعده: node tests/whostatic.mjs sum --tag=<اسم>
// النص: shuffle للـ17 شخص بالبذرة، أول 9 tune والباقي hold. الغريب بيتقسم بنفسه (q)، فشخص الـhold مابيدخلش التظبيط لا لاعب ولا غريب.
import { readFileSync, writeFileSync } from 'fs';
import { WHO, decide, verdict } from '../../js/eye/who.js';

const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, mode = process.argv[2];
const ROOT = new URL('../..', import.meta.url).pathname, RAW = ROOT + 'tests/whoout/raw/', tag = arg('tag', 'h1-full');
const R = readFileSync(`${RAW}${tag}.jsonl`, 'utf8').split('\n').filter(Boolean).flatMap(l => JSON.parse(l));
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ids = [...new Set(R.filter(x => x.role === 'target').map(x => x.q))].sort(), r = mulberry(+arg('seed', 18)), sh = [...ids];
for (let i = sh.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [sh[i], sh[j]] = [sh[j], sh[i]]; }
const TUNE = new Set(sh.slice(0, Math.ceil(ids.length / 2))), half = h => h === 'all' ? () => true : h === 'tune' ? x => TUNE.has(x.q) : x => !TUNE.has(x.q);

// الحكم الجديد على صف واحد بالحدود o. view: أنهي need. pub: 'unsure' (زي الخطة) أو 'old' (ساكت في العام = حكم 0.9.2 من غير «مش معانا»)
const RC = w => Object.fromEntries(Object.entries(w.R).map(([k, v]) => [k, { self: v.includes('s'), ally: v.includes('a'), down: v.includes('d') }]));
// الروستر في whostatic بيحط الهدف أول واحد دايمًا: أي تعادل بترتيب ثابت كان هيختار الصح ببلاش. نلخبط الترتيب بثبات لكل طلقة
const mix = (L, x) => { let h = 2166136261; for (const ch of `${x.q}|${x.f}|${x.part}|${x.light}|${x.N}|${x.place}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); const r = () => ((h = Math.imul(h ^ h >>> 15, 2246822507) ^ Math.imul(h ^ h >>> 13, 3266489909)) >>> 0) / 4294967296; L = [...L]; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; };
function again(x, o, old = false) {
  const w = x.w; if (!w) return x; const st = s => s.status === 'enemy' ? 'hit' : s.status;
  if (old) return { ...x, st: st({ status: w.old }), id: w.old === 'enemy' || w.old === 'ally' ? w.oid : null };
  const v = o.view ?? WHO.views.indexOf(WHO.need), t = WHO.tols.indexOf(o.tol), V = w.V?.[v] || { n: w.n, body: w.body };
  const d = { ...w, n: V.n, body: V.body, t, c: mix(w.c.map(c => ({ ...c, e: c.E?.[v] || c.e, p: c.P?.[v] || c.p, l: c.L?.[v] || c.l, good: c.G ? c.G[v] : c.good })), x) }, R0 = RC(w), O = { ...WHO, ...o };
  const k = decide(d, O, t); let u = verdict(k, { status: w.old, id: w.oid }, w.place, R0, w.duel, d, O);
  if (o.pub === 'old' && w.place !== 'private' && k.v !== 'clear' && k.v !== 'none') u = w.old === 'stranger' ? { status: 'unsure' } : { status: w.old, id: w.oid };
  return { ...x, st: st(u), id: u.status === 'enemy' || u.status === 'ally' ? u.id ?? null : null };
}

// نفس أرقام whostatic.mjs sum (من غير فترات): لكل إعداد
const FOUND = new Set(['hit', 'unsure', 'stranger', 'mirror', 'ally', 'down']), LOST = new Set(['unsure', 'stranger', 'mirror']), FULLVIS = new Set(['full', 'head', 'lower']);
const pct = (a, b) => b ? a / b * 100 : NaN, found = x => FOUND.has(x.st), T = x => x.role === 'target', S = x => x.role === 'stranger';
const M = { lost: [T, x => LOST.has(x.st)], wrong: [T, x => x.st === 'hit' && x.id !== x.q], by: [x => S(x) && FULLVIS.has(x.part), x => x.st === 'hit'], small: [x => T(x) && (x.part === 'head' || x.part === 'arm'), x => x.st === 'hit' && x.id === x.q], right: [T, x => x.st === 'hit' && x.id === x.q] };
const cell = (rows, k) => { const [f, a] = M[k], L = rows.filter(f), d = L.filter(found); return pct(d.filter(a).length, d.length); };
const CFG = ['3/private', '4/private', '3/public', '4/public'];
function score(rows) {
  const out = {}; for (const k of CFG) { const [N, place] = k.split('/'), L = rows.filter(x => x.N == N && x.place === place), same = L.filter(x => x.light === 'same');
    const c = Object.fromEntries(Object.keys(M).map(m => [m, cell(L, m)])), lights = [...new Set(L.map(x => x.light))].filter(l => l !== 'same');
    c.dl = Math.max(0, ...lights.map(l => { const q = L.filter(x => x.light === l); return Math.max(cell(q, 'lost') - cell(same, 'lost'), cell(q, 'wrong') - cell(same, 'wrong'), cell(same, 'small') - cell(q, 'small'), cell(same, 'right') - cell(q, 'right')); }).filter(Number.isFinite)); out[k] = c; }
  return out;
}
// البوابة (القسم 8) كرقم واحد: مجموع النقط اللي ناقصة. الخاص: ضايع < 5، غلط ≤ 5، جزء ≥ 85، النور ≤ 5. العام: غريب ≤ 5، والضايع أحسن من 0.9.2
function miss(s, base) {
  let m = 0; for (const k of CFG) { const c = s[k], pub = k.endsWith('public');
    if (!pub) m += Math.max(0, c.lost - 4.99) + Math.max(0, c.wrong - 5) + Math.max(0, 85 - c.small) * .5 + Math.max(0, c.dl - 5);
    else m += Math.max(0, c.by - 5) * 2 + Math.max(0, c.lost - base[k].lost) + Math.max(0, c.wrong - 5); }
  return m;
}
const fmt = s => CFG.map(k => `${k.padEnd(10)} ضايع ${s[k].lost.toFixed(1).padStart(5)} غلط ${s[k].wrong.toFixed(1).padStart(5)} غريب ${s[k].by.toFixed(1).padStart(5)} جزء ${s[k].small.toFixed(1).padStart(5)} صح ${s[k].right.toFixed(1).padStart(5)} نور ${s[k].dl.toFixed(1).padStart(4)}`).join('\n');
const parse = t => Object.fromEntries((t || '').split(',').filter(Boolean).map(kv => { const [k, v] = kv.split(':'); return [k, isNaN(+v) ? v : +v]; }));

if (mode === 'grid') {
  const tune = R.filter(half('tune')), hold = R.filter(half('hold')), base = { tune: score(tune.map(x => again(x, {}, true))), hold: score(hold.map(x => again(x, {}, true))) };
  console.log(`البذرة ${arg('seed', 18)}: tune = ${[...TUNE].join(' ')}\n\n0.9.2 على نفس الطلقات (tune):\n${fmt(base.tune)}`);
  const G = { view: [0, 1, 2], tol: [.08, .1, .12, .15, .18], rank: ['e', 'l'], clear: [.3, .45, .5, .55, .6, .7], gap: [.05, .1, .15, .2, .3], lgap: [.1, .25, .5, 1, 1.5, 2], lmate: [.1, .3, .5, 1], pgap: [0, .02, .05, .1, .2, .5], none: [.1, .15, .2, .25, .35], lots: [1500, 3000], min: [150, 400], dark: [0, 30], pres: [0, .5], pub: ['unsure', 'old', 'agree'], priv: ['top', 'agree'], amin: [0, .3, .5, .6, .7, .8, .9] };
  // نزول على كل رقم لوحده (3 لفّات)، من حدود الخطة، ومن أكتر من بداية
  const fast = tune.filter(x => x.role === 'target' || x.role === 'stranger'), ev = o => { const s = score(fast.map(x => again(x, o))); return { o, s, m: miss(s, base.tune) }; }, seen = new Map(), get = o => { const k = JSON.stringify(o); if (!seen.has(k)) seen.set(k, ev(o)); return seen.get(k); };
  const starts = [{ view: 0, tol: .12, rank: 'e', clear: .6, gap: .3, lgap: 1, lmate: .5, pgap: 0, none: .35, lots: 1500, min: 150, dark: 30, pres: .5, pub: 'unsure', priv: 'top' }, { view: 1, tol: .15, rank: 'l', clear: .45, gap: .15, lgap: .5, lmate: .3, none: .2, lots: 1500, min: 150, dark: 0, pres: 0, pub: 'old' }, { view: 2, tol: .1, rank: 'l', clear: .3, gap: .2, lgap: 1, lmate: .5, none: .25, lots: 3000, min: 150, dark: 30, pres: 0, pub: 'unsure' }];
  let best = null; for (const s0 of starts) { let cur = get(s0); for (let round = 0; round < 3; round++) for (const k of Object.keys(G)) for (const v of G[k]) { const q = get({ ...cur.o, [k]: v }); if (q.m < cur.m - 1e-9) cur = q; } if (!best || cur.m < best.m) best = cur; console.log(`\nمن ${JSON.stringify(s0)}\nناقص ${cur.m.toFixed(1)}  ${JSON.stringify(cur.o)}\n${fmt(cur.s)}`); }
  const o = best.o; console.log(`\nأحسن: ${JSON.stringify(o)} (${seen.size} تجربة)`); console.log(`\n=== hold (النص المتساب) بأحسن حدود ===\n0.9.2:\n${fmt(base.hold)}\nالجديد:\n${fmt(score(hold.map(x => again(x, o))))}\nناقص ${miss(score(hold.map(x => again(x, o))), base.hold).toFixed(1)}`);
  const plan = { view: WHO.views.indexOf(0), tol: .12, rank: 'e', clear: .6, gap: .3, none: .35, lots: 1500, min: 150, dark: 30, pres: .5, pub: 'unsure' };
  console.log(`\n=== حدود الخطة بالحرف (tune ثم hold) ===\n${fmt(score(tune.map(x => again(x, plan))))}\n--\n${fmt(score(hold.map(x => again(x, plan))))}`);
} else if (mode === 'split') {
  // نفس الحدود، والطلقات على لاعب مقسومة: الروستر فيه حد لبسه شبهه (tests/data/pairs.json، NOTES.md) ولا لأ. الغريب مش داخل هنا
  const o = parse(arg('set')), pairs = JSON.parse(readFileSync(ROOT + 'tests/data/pairs.json')), sim = x => { const ids = (x.w?.c || []).map(c => c.id); return pairs.some(([a, b]) => a === x.q && ids.includes(b) || b === x.q && ids.includes(a)); };
  for (const h of ['all', 'hold']) for (const [name, f] of [['فيه لبس شبهه', sim], ['لبس مختلف', x => !sim(x)]]) { const L = R.filter(half(h)).filter(x => x.role === 'target' && x.w && f(x)); console.log(`\n${h} · ${name} (${L.length} طلقة)\n0.9.2:\n${fmt(score(L.map(x => again(x, {}, true))))}\nالجديد:\n${fmt(score(L.map(x => again(x, o))))}`); }
} else if (mode === 'write') {
  const o = parse(arg('set')), h = half(arg('half', 'all')), L = R.filter(h).map(x => again(x, o, process.argv.includes('--old')));
  writeFileSync(`${RAW}${arg('as')}.jsonl`, JSON.stringify(L) + '\n'); console.log(`${L.length} صف ← ${arg('as')}`);
} else if (mode !== 'try') console.log('grid | split | write | try (شوف أول الملف)');
if (mode === 'try') {
  // try: نفس الحدود، والنص المتساب بس، بكذا تعديل: --set=... --vary=pub:agree;pub:old;amin:.6
  const o = parse(arg('set')), hold = R.filter(half('hold')).filter(x => x.w || x.role !== 'target');
  for (const v of ['', ...(arg('vary') || '').split(';').filter(Boolean)]) { const q = { ...o, ...parse(v) }; console.log(`\n${v || 'الأساس'}\n${fmt(score(hold.map(x => again(x, q))))}`); }
}
