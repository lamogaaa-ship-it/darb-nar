// بوابة الحكم بالبكسل (HIT_PLAN 6) على أي مجموعة صور: تسجيل بكود اللعبة نفسه (tests/hit-game.mjs)، وبعدين جدول واحد قصاد 0.8.
//   node tests/hit-gate.mjs plan <url> <فولدر التسجيل> --set=<اسم> [--data=tests/data/coco] [--every=3] [--tag=gate]   بيطبع أوامر التسجيل، كل أمر في سطر (شغّلهم من الطابور، وأي أمر وقع يتعاد: بيكمّل من مكانه)
//   node tests/hit-gate.mjs gate <فولدر التسجيل> --set=<اسم> [--data=tests/data/coco] [--out=ملف.json] [--tag=gate]
// الصفوف: «0.8 كادر واحد» (أول كشف لوحده)، «0.8 زي اللعبة» (آخر كشف من كشف شغّال، ولو مفيش حد تحت العلامة قصّتين: detect.js take/shoot وcue.js CUE.at)،
//   «اللعبة» (EYE2.pixel بكل خطوطه)، و«اللعبة بسماح 0.8» (نفس الماسكين بقرص torso×0.03 زي detect.js look). الحكم قصاد «0.8 زي اللعبة».
// الفترات 95% بإعادة سحب الصور كاملة (مش الطلقات). العفش بيتقرا كمان على الطلقات الأبعد من 0.9° عن أي جسم مرسوم، من ‎<data>/pixel/lab.
// محاكاة: صور ثابتة على الماك، والحركة مسحة مرسومة بجيرو محاكي، والضلمة تعتيم وزرّ. مش موبايل.
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'fs';
import { inflateSync } from 'zlib';
const a = process.argv.slice(2), mode = a[0], o = (k, d) => a.find(x => x.startsWith(`--${k}=`))?.split('=')[1] ?? d, set = o('set'), root = o('data', 'tests/data/coco'), tag = o('tag', 'gate');
if (!set || !['plan', 'gate'].includes(mode)) { console.log(readFileSync(new URL(import.meta.url)).toString().split('\n').slice(0, 6).join('\n')); process.exit(1); }
const K = '--kinds=body,ring,far,phone', V2 = '--cases=cases-v2';
// الحالات: [اسم، خيارات التسجيل، كل كام طلقة من نفس النوع والمسافة]
const CONDS = [['عادي', K, 1], ['حركة 12', `${K} --blur=12 --grain`, 1], ['حركة 28', `${K} --blur=28 --grain`, 1], ['حركة 56', `${K} --blur=56 --grain`, 2], ['ضلمة', `${K} --light=dark`, 1], ['ضلمة أغمق', `${K} --light=night`, 1]];
const V2S = [['عفش وساتر', `${V2} --kinds=furn,occ,vis`, 1], ['عفش وساتر، حركة 28', `${V2} --kinds=furn,occ --blur=28 --grain`, 2]];
const stem = s => 'res-pixel-' + [set, s.match(/--light=(\w+)/)?.[1] || 'normal', s.match(/--blur=(\d+)/) ? 'b' + s.match(/--blur=(\d+)/)[1] : '', s.includes(V2) ? 'cases-v2' : '', 't' + tag].filter(Boolean).join('-');

if (mode === 'plan') {
  const [url, dir] = a.slice(1).filter(x => !x.startsWith('--')), ev = +o('every', 3);
  for (const [, s, k] of [...CONDS, ...V2S]) console.log(`node tests/hit.mjs game ${url} ${dir} --set=${set} --data=${root} ${s} --every=${ev * k} --tag=${tag}`);
  // طلقات rec-04 (المنطقة الحقيقية) بس لو الفولدر موجود. السطر ده على stderr عشان اللي بيقرا الأوامر سطر سطر مايشغّلوش
  if (existsSync(`${root}/rec-04`)) for (const l of ['normal', 'dark']) console.log(`node tests/hit.mjs game ${url} ${dir} --set=${set} --data=${root} --src=rec --light=${l} --every=${ev * 2} --tag=${tag}`);
  else console.error(`# مفيش ${root}/rec-04: أوامر --src=rec (المنطقة الحقيقية) اتشالت من الخطة، وصفوف «منطقة» مش هتطلع في الجدول`);
  process.exit(0);
}

// ---------- الجدول ----------
const dir = a.slice(1).find(x => !x.startsWith('--')), load = n => readdirSync(dir).filter(f => f.startsWith(n + '-') && /-\d+\.json$/.test(f)).sort().flatMap(f => JSON.parse(readFileSync(`${dir}/${f}`)));
const C = Object.fromEntries(JSON.parse(readFileSync(root + '/pixel/cases.json')).map(c => [c.id, c])), cats = r => C[r.id]?.people.find(p => p.n === r.n)?.cats || [];
const { PIX } = await import('../js/eye/pixel.js');
// نفس قاعدة pixel.js rule بالقيم اللي اتقرت بسماح 0.8
const slack = (t, u = 0) => { if (!t || t.mul === null) return false; const m = t.mul + (Math.max(t.mul, t.sel) - t.mul) * u; return t.sel >= PIX.both && m >= PIX.both || m >= PIX.lone || !!t.wide && m >= PIX.yes; };   // ومعاها مزج الاهتزاز زي pixel.js rule، عشان المقارنة تبقى على القرص بس
const ROW = { '0.8 كادر واحد': (r, i) => !!r.one, '0.8 زي اللعبة': (r, i) => !!r.g[i], 'اللعبة': (r, i) => r.h[i][0] === 'hit', 'اللعبة بسماح 0.8': (r, i) => slack(r.h[i][3]?.tiny, r.h[i][3]?.u) };
// الفترة: سحب الصور بإرجاع، 1000 مرة، ببذرة ثابتة
function ci(L, f) {
  if (!L.length) return null; const by = new Map(); for (const r of L) { const v = by.get(r.id) || [0, 0]; v[0] += +!!f(r); v[1]++; by.set(r.id, v); } const V = [...by.values()], all = V.reduce((s, v) => [s[0] + v[0], s[1] + v[1]], [0, 0]);
  let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, B = []; for (let k = 0; k < 1000; k++) { let x = 0, n = 0; for (let j = 0; j < V.length; j++) { const v = V[rnd() * V.length | 0]; x += v[0]; n += v[1]; } B.push(100 * x / n); } B.sort((p, q) => p - q);
  return { p: +(100 * all[0] / all[1]).toFixed(1), lo: Math.round(B[25]), hi: Math.round(B[975]), n: L.length, img: V.length };
}
// بُعد الطلقة عن أقرب جسم مرسوم بالدرجات، من ‎<data>/pixel/lab (PNG رمادي 8 بت: 1..99 ناس، 101..199 موبايلاتهم)
const F = 640 / Math.tan(65 * Math.PI / 360), labs = {}, shots = {};
function png(f) {
  const b = readFileSync(f); let p = 8, w, h; const z = []; while (p < b.length) { const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[8] !== 8 || d[9] !== 0) throw new Error(f + ': مش رمادي 8 بت'); } if (t === 'IDAT') z.push(d); p += 12 + n; }
  const r = inflateSync(Buffer.concat(z)), m = new Uint8Array(w * h); for (let y = 0; y < h; y++) { const t = r[y * (w + 1)]; for (let x = 0; x < w; x++) { const v = r[y * (w + 1) + 1 + x], A = x ? m[y * w + x - 1] : 0, U = y ? m[(y - 1) * w + x] : 0, Q = x && y ? m[(y - 1) * w + x - 1] : 0; let q = 0; if (t === 1) q = A; else if (t === 2) q = U; else if (t === 3) q = A + U >> 1; else if (t === 4) { const g = A + U - Q, pa = Math.abs(g - A), pb = Math.abs(g - U), pc = Math.abs(g - Q); q = pa <= pb && pa <= pc ? A : pb <= pc ? U : Q; } m[y * w + x] = v + q; } } return { w, h, m };
}
function deg(r) {
  if (r.x == null) { const k = r.id + '/' + r.k, L = shots[k] ||= JSON.parse(readFileSync(root + '/pixel/cases-v2.json')).filter(c => c.id === r.id).flatMap(c => c.shots.filter(s => s.k === r.k)); const s = L[r._i]; if (!s) return 0; r.x = s.x; r.y = s.y; r.s = s.s; }
  const I = labs[r.id] ||= png(`${root}/pixel/lab/${String(r.id).padStart(12, '0')}.png`), s = r.s ?? JSON.parse(readFileSync(root + '/pixel/cases-v2.json')).find(c => c.id === r.id).shots.find(q => q.x === r.x && q.y === r.y && q.k === r.k).s, R = Math.ceil(Math.tan(3 * Math.PI / 180) * F / s); let best = Infinity;
  for (let y = Math.max(0, r.y - R); y <= Math.min(I.h - 1, r.y + R); y++) for (let x = Math.max(0, r.x - R); x <= Math.min(I.w - 1, r.x + R); x++) { const v = I.m[y * I.w + x]; if (v >= 1 && v < 200 && v !== 100) best = Math.min(best, Math.hypot(x - r.x, y - r.y)); }
  return Math.atan(best * s / F) * 180 / Math.PI;
}

const out = {}, fails = [], show = (t, groups, i) => {
  const names = Object.keys(groups).filter(k => groups[k].length); if (!names.length) return; console.log(`\n[${t}] ${i ? 'بالتشتيت' : 'المركز'}\n${''.padEnd(20)}${names.map(n => `${n}(${groups[n].length})`.padStart(19)).join('')}`);
  for (const [n, f] of Object.entries(ROW)) { const v = names.map(k => ci(groups[k], r => f(r, i))); (out[t] ||= {})[`${n}|${i}`] = Object.fromEntries(names.map((k, j) => [k, v[j]])); console.log(n.padEnd(20) + v.map(x => `${x.p} [${x.lo}-${x.hi}]`.padStart(19)).join('')); }
};
const need = (t, i, k, ok, why) => { if (!ok) fails.push(`${t} ${i ? 'بالتشتيت' : 'المركز'}: ${k} ${why}`); };
for (const [t, s] of CONDS) {
  const R = load(stem(s)); if (!R.length) { console.log(`\n[${t}] مفيش تسجيل: ${stem(s)}`); fails.push(`${t}: مفيش تسجيل`); continue; }
  const B = R.filter(r => r.k === 'body'), A = B.filter(r => cats(r).includes('all')), G = { 'كل الباينين': A, '3 متر': A.filter(r => r.d === 3), '6 متر': A.filter(r => r.d === 6), '11 متر': A.filter(r => r.d === 11), 'قاعد': B.filter(r => cats(r).includes('sit')), 'باين منه جزء': B.filter(r => cats(r).includes('part')), 'موبايل في الإيد': R.filter(r => r.k === 'phone'), 'غلط جنب الجسم': R.filter(r => r.k === 'ring'), 'غلط بعيد': R.filter(r => r.k === 'far') };
  for (const i of [0, 1]) {
    show(t, G, i); const p = (k, n) => out[t][`${n}|${i}`][k]?.p; const still = t === 'عادي';
    for (const k of ['كل الباينين', 'قاعد', 'موبايل في الإيد']) if (G[k].length) need(t, i, k, still ? p(k, 'اللعبة') >= 85 : p(k, 'اللعبة') >= p(k, '0.8 زي اللعبة'), `${p(k, 'اللعبة')} (${still ? 'المطلوب 85' : `0.8 ${p(k, '0.8 زي اللعبة')}`})`);
    for (const k of ['3 متر', '6 متر', '11 متر']) if (G[k].length) need(t, i, k, p(k, 'اللعبة') >= p(k, '0.8 زي اللعبة'), `${p(k, 'اللعبة')} أقل من 0.8 ${p(k, '0.8 زي اللعبة')}`);
    if (still && G['باين منه جزء'].length) need(t, i, 'باين منه جزء', p('باين منه جزء', 'اللعبة') >= 70, `${p('باين منه جزء', 'اللعبة')} (المطلوب 70)`);
    need(t, i, 'غلط جنب الجسم', p('غلط جنب الجسم', 'اللعبة') <= p('غلط جنب الجسم', '0.8 زي اللعبة') + 1, `${p('غلط جنب الجسم', 'اللعبة')} (0.8 ${p('غلط جنب الجسم', '0.8 زي اللعبة')} + 1)`);
    need(t, i, 'غلط بعيد', p('غلط بعيد', 'اللعبة') <= p('غلط بعيد', '0.8 زي اللعبة') + .5, `${p('غلط بعيد', 'اللعبة')} (0.8 ${p('غلط بعيد', '0.8 زي اللعبة')} + 0.5)`);
  }
}
for (const [t, s] of V2S) {
  const R = load(stem(s)); if (!R.length) { console.log(`\n[${t}] مفيش تسجيل: ${stem(s)}`); fails.push(`${t}: مفيش تسجيل`); continue; }
  const n = {}; for (const r of R) if (r.x == null) { const k = r.id + '/' + r.k; r._i = n[k] = (n[k] ?? -1) + 1; }
  const fu = R.filter(r => r.k === 'furn'), G = { 'عفش كله': fu, 'عفش أبعد من 0.9°': fu.filter(r => deg(r) > .9), 'على الساتر': R.filter(r => r.k === 'occ'), 'باين جنب الساتر': R.filter(r => r.k === 'vis') };
  for (const i of [0, 1]) { show(t, G, i); const p = (k, m) => out[t][`${m}|${i}`][k]?.p; need(t, i, 'عفش أبعد من 0.9°', p('عفش أبعد من 0.9°', 'اللعبة') <= 5, `${p('عفش أبعد من 0.9°', 'اللعبة')} (المطلوب 5، و0.8 ${p('عفش أبعد من 0.9°', '0.8 زي اللعبة')})`); if (G['على الساتر'].length) need(t, i, 'على الساتر', p('على الساتر', 'اللعبة') <= 5, `${p('على الساتر', 'اللعبة')} (المطلوب 5)`); }
}
// المنطقة (ض4) من طلقات rec: zone وheadFalse، بنفس حكم hit-game.mjs
for (const l of ['normal', 'dark']) {
  const R = load(`res-rec-${set}-${l}-t${tag}`); if (!R.length) { console.log(`\n[منطقة ${l}] مفيش تسجيل`); continue; }
  for (const ph of [0, 1]) { const W = R.filter(r => r.want && r.phone === ph), H = W.filter(r => r.h[0][0] === 'hit'), z = ci(H, r => r.h[0][1] === r.want), hf = ci(H.filter(r => r.want !== 'head'), r => r.h[0][1] === 'head'); console.log(`\n[منطقة ${l}${ph ? '، موبايل قدام الوش' : ''}] صح ${z?.p} [${z?.lo}-${z?.hi}] (83.8+) · راس غلط ${hf?.p} [${hf?.lo}-${hf?.hi}] (1.5-) · من ${W.length} طلقة`); (out['منطقة'] ||= {})[l + ph] = { zone: z, headFalse: hf }; need(`منطقة ${l}`, 0, ph ? 'موبايل' : 'عادي', z && z.p >= 83.8 && hf.p <= 1.5, `${z?.p} و${hf?.p}`); }
}
const ms = load(stem(K)).map(r => r.h[0][4]).sort((p, q) => p - q); if (ms.length) console.log(`\nمن الضغط للحكم على الماك (مش موبايل): p50 ${ms[ms.length >> 1]} · p95 ${ms[ms.length * .95 | 0]} مللي`);
console.log(fails.length ? `\nواقع ${fails.length}:\n` + fails.join('\n') : '\nكله عدّى'); if (o('out')) writeFileSync(o('out'), JSON.stringify({ set, out, fails }, null, 1)); process.exit(fails.length ? 1 : 0);
