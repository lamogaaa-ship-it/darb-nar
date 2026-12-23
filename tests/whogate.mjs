// بوابة WHO_PLAN 8 (صور ثابتة) بالأرقام والفترات: node tests/whogate.mjs --new=<tag> --old=<tag> [--boot=2000] [--json=ملف]
//   --new/--old: ملفات tests/whoout/raw/<tag>.jsonl من whostatic (الجديد وحكم 0.9.2). الاتنين على نفس الطلقات = قياس مزدوج (فرق الضايع في العام بيتحسب مزدوج).
//   الفترة: bootstrap على الأشخاص (95%). «عدّى» = الرقم داخل الحد، و«عدّى بثقة» = حد الفترة كمان جوه.
//   خاص (3 و4): ضايع < 5، غلط <= 5، جزء صغير >= 85، نور: أسوأ نزول بعد تغيير النور (ضايع/غلط/جزء/صح) <= 5.  عام: غريب <= 5، وضايع الجديد أحسن من 0.9.2.
import { readFileSync, writeFileSync } from 'fs';
const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, RAW = new URL('..', import.meta.url).pathname + 'tests/whoout/raw/';
const rd = t => readFileSync(`${RAW}${t}.jsonl`, 'utf8').split('\n').filter(Boolean).flatMap(l => JSON.parse(l));
const FOUND = new Set(['hit', 'unsure', 'stranger', 'mirror', 'ally', 'down']), LOST = new Set(['unsure', 'stranger', 'mirror']), FULLVIS = new Set(['full', 'head', 'lower']);
const T = x => x.role === 'target', S = x => x.role === 'stranger', found = x => FOUND.has(x.st);
const M = { lost: [T, x => LOST.has(x.st)], wrong: [T, x => x.st === 'hit' && x.id !== x.q], by: [x => S(x) && FULLVIS.has(x.part), x => x.st === 'hit'], small: [x => T(x) && (x.part === 'head' || x.part === 'arm'), x => x.st === 'hit' && x.id === x.q], right: [T, x => x.st === 'hit' && x.id === x.q] };
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const B = +arg('boot', 2000), NEW = rd(arg('new')), OLD = rd(arg('old')), key = x => x.q.startsWith('coco:') ? x.q + x.f : x.q;
const keys = [...new Set([...NEW, ...OLD].map(key))];
// لكل مفتاح (شخص): عدّادات [بسط، مقام] لكل رقم × إعداد × نور
const LIGHTS = [...new Set(NEW.map(x => x.light))], CFG = ['3/private', '4/private', '3/public', '4/public'];
function tally(R) { const g = new Map(); for (const x of R) { if (!x.N) continue; const k = key(x); let o = g.get(k); if (!o) g.set(k, o = {}); for (const m in M) { if (!M[m][0](x)) continue; for (const c of [`${x.N}/${x.place}/${x.light}`, `${x.N}/${x.place}/all`]) { const a = o[m + '|' + c] ||= [0, 0]; if (found(x)) { a[1]++; if (M[m][1](x)) a[0]++; } } } } return g; }
const tN = tally(NEW), tO = tally(OLD);
const val = (t, ks, m, c) => { let a = 0, d = 0; for (const k of ks) { const v = t.get(k)?.[m + '|' + c]; if (v) { a += v[0]; d += v[1]; } } return d ? a / d * 100 : NaN; };
const stat = (ks, f) => f(ks);
function boot(f) { const r = mulberry(11), p = f(keys), bs = []; for (let b = 0; b < B; b++) { const ks = Array.from(keys, () => keys[Math.floor(r() * keys.length)]), v = f(ks); if (Number.isFinite(v)) bs.push(v); } bs.sort((a, b) => a - b); return { v: p, lo: bs[Math.floor(bs.length * .025)], hi: bs[Math.floor(bs.length * .975)] }; }
const fmt = c => `${c.v.toFixed(1)} [${c.lo.toFixed(1)}-${c.hi.toFixed(1)}]`;
// أسوأ نزول نور في الخاص (نقط): ضايع/غلط زيادة، جزء/صح نقص، قصاد «نفس النور»
const dl = (t, c, ks) => Math.max(...LIGHTS.filter(l => l !== 'same').flatMap(l => [val(t, ks, 'lost', `${c}/${l}`) - val(t, ks, 'lost', `${c}/same`), val(t, ks, 'wrong', `${c}/${l}`) - val(t, ks, 'wrong', `${c}/same`), val(t, ks, 'small', `${c}/same`) - val(t, ks, 'small', `${c}/${l}`), val(t, ks, 'right', `${c}/same`) - val(t, ks, 'right', `${c}/${l}`)]).filter(Number.isFinite));
const rows = [], out = {}, verdict = (v, lo, hi, ok) => ok(v) ? (ok(lo) && ok(hi) ? 'عدّى بثقة' : 'عدّى') : 'لأ';
console.log(`الجديد ${arg('new')} (${NEW.length} صف) قصاد 0.9.2 ${arg('old')} (${OLD.length} صف)، ${keys.length} مفتاح (أشخاص وصور COCO)\n`);
for (const c of CFG) { const place = c.split('/')[1], pub = place === 'public', o = out[c] = {};
  const line = (name, fn, gate, ok, fmtOld) => { const n = boot(fn.n), old = fmtOld ? boot(fn.o) : null; o[name] = { new: n, old, gate, pass: verdict(n.v, n.lo, n.hi, ok) }; console.log(`${c.padEnd(10)} ${name.padEnd(22)} جديد ${fmt(n).padEnd(22)}${old ? ' 0.9.2 ' + fmt(old).padEnd(22) : ''} المطلوب ${gate.padEnd(14)} ${o[name].pass}`); };
  if (!pub) {
    line('ضايع بالهوية', { n: ks => val(tN, ks, 'lost', c + '/all'), o: ks => val(tO, ks, 'lost', c + '/all') }, '< 5', x => x < 5, 1);
    line('لاعب غلط', { n: ks => val(tN, ks, 'wrong', c + '/all'), o: ks => val(tO, ks, 'wrong', c + '/all') }, '<= 5', x => x <= 5, 1);
    line('جزء صغير على الصح', { n: ks => val(tN, ks, 'small', c + '/all'), o: ks => val(tO, ks, 'small', c + '/all') }, '>= 85', x => x >= 85, 1);
    line('غير لاعب اتحسب (خاص)', { n: ks => val(tN, ks, 'by', c + '/all'), o: ks => val(tO, ks, 'by', c + '/all') }, '<= 5 (مع ضيف 2)', x => x <= 5, 1);
    line('أسوأ نزول نور', { n: ks => dl(tN, c, ks), o: ks => dl(tO, c, ks) }, '<= 5 نقط', x => x <= 5, 1);
  } else {
    line('غريب اتحسب', { n: ks => val(tN, ks, 'by', c + '/all'), o: ks => val(tO, ks, 'by', c + '/all') }, '<= 5', x => x <= 5, 1);
    line('ضايع (الجديد)', { n: ks => val(tN, ks, 'lost', c + '/all'), o: ks => val(tO, ks, 'lost', c + '/all') }, '(انظر الفرق)', () => true, 1);
    line('فرق الضايع (جديد - 0.9.2)', { n: ks => val(tN, ks, 'lost', c + '/all') - val(tO, ks, 'lost', c + '/all') }, '< 0', x => x < 0, 0);
    line('لاعب غلط', { n: ks => val(tN, ks, 'wrong', c + '/all'), o: ks => val(tO, ks, 'wrong', c + '/all') }, '(معلومة)', () => true, 1);
  }
  console.log(); }
if (arg('json')) writeFileSync(arg('json'), JSON.stringify(out, null, 1));
