// إعادة حساب جدول العين offline من الخام (مكتب القياس، 23 ديسمبر): ثواني بدل 8 دقايق متصفح. كل رقم «محاكاة على الماك، مش موبايل».
//   node tools/eye-replay.mjs table  <res.json...> [خيارات]      جدول: الباينين · الجزء · اللازق · البعيد · الموبايل · حكم p50/p95، والضايع وأسبابه
//   node tools/eye-replay.mjs diff   <قبل.json> <بعد.json> [خيارات]   فرق مزدوج (نفس الطلقات) بفترة 95% (bootstrap على الصور) + بوابة إسلام العملية
//   node tools/eye-replay.mjs verify <res.json...>               إعادة الحساب بقاعدة اللعبة الحالية قصاد اللي اتسجّل (لازم يطابق قبل ما حد يعتمد على أي إعادة)
// الخام: ملف tests/data/eye-out/.../res-pixel-tune-normal-t<tag>-000.json اللي بيطلّعه tools/eye-measure.sh (hit.mjs game). كل طلقة: h[i] = [النتيجة، الجزء، المسافة، raw، زمن الحكم، المستوى].
// raw (لو فيه صندوق): sel/mul/hair على 3 أنصاف أقطار [0.25، 0.45، 0.7]°، fine (قصّة zoom)، wide/deep (الهيكل)، u/luma، box، boxes (كل الصناديق بدرجاتها)، ext (مكان لمخرجات موديلات جديدة: وش، إيد، كاشف أكبر).
// خيارات:
//   --i=0|1          0 = العلامة بالظبط (الافتراضي، زي الجدول)، 1 = بالتشتيت
//   --js=<dir>       فولدر js لنسخة تانية (قاعدة rule وأرقام PIX منها). الافتراضي js بتاع الـworktree ده
//   --pix='{"both":.8}'  تغيير أرقام PIX وقت الإعادة   (diff: --pixA و--pixB)
//   --rec=part,pair  المفاتيح اللي كانت مفتوحة وقت التسجيل (الافتراضي من اسم الـtag: exact fast pp ppz ppza). --eye=... المفاتيح وقت الإعادة (الافتراضي = rec)
//   --rule=file.mjs  قاعدة بديلة: export default (raw, shot, ctx) => 'hit'|'cover'|'miss'|undefined. ctx = { rule, PIX, darkOf, sel, mul, pose, deep, z }  (undefined = القاعدة الافتراضية)  (diff: --ruleA و--ruleB)
//   --replay         حتى من غير تغيير: أعد الحساب بدل ما تاخد نتيجة اللعبة المسجّلة
//   --json=ملف       اكتب الأرقام JSON
// من غير --pix/--rule/--replay الأرقام هي نتيجة اللعبة الفعلية المسجّلة (نفس hit.mjs game-judge).
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { pathToFileURL } from 'url';
import { resolve, basename } from 'path';

const A = process.argv.slice(2), cmd = A[0], files = A.slice(1).filter(a => !a.startsWith('--'));
const arg = (k, d) => A.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, flag = k => A.includes('--' + k);
const ROOT = resolve(new URL('..', import.meta.url).pathname), DATA = resolve(arg('data', ROOT + '/tests/data/coco'));
const I = +arg('i', 0), RADI = 1;                          // RADI: نصف قطر المغناطيس (0.45°) في raw.sel/mul/hair، زي game-judge
if (!['table', 'diff', 'verify'].includes(cmd) || !files.length) { console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(0, 20).filter(l => l.startsWith('//')).join('\n')); process.exit(2); }

const jsDir = resolve(arg('js', ROOT + '/js')), PX = await import(pathToFileURL(jsDir + '/eye/pixel.js')), { EYE2 } = await import(pathToFileURL(jsDir + '/eye/flags.js'));
const PIX0 = JSON.parse(JSON.stringify(PX.PIX));
const cases = Object.fromEntries(JSON.parse(readFileSync(DATA + '/pixel/cases.json')).map(c => [c.id, c])), cats = r => cases[r.id]?.people.find(p => p.n === r.n)?.cats || [];

const TAGS = { exact: [], fast: ['fast'], pp: ['part', 'pair'], ppz: ['part', 'pair', 'zoom'], ppza: ['part', 'pair', 'zoom', 'aim'], ppzf: ['part', 'pair', 'zoom', 'face'], ppzh: ['part', 'pair', 'zoom', 'hand'], ppzb: ['part', 'pair', 'zoom', 'big'], ppzx: ['part', 'pair', 'zoom', 'face', 'hand', 'big'] };
const tagOf = f => (basename(f).match(/-t([A-Za-z0-9]+?)(?:_r\d+)?-\d+\.json$/) || [])[1];
const eyeOf = f => arg('eye') !== undefined ? arg('eye').split(',').filter(Boolean) : TAGS[tagOf(f)] || [];
const load = f => { if (!existsSync(f)) { console.error('مفيش ملف ' + f); process.exit(1); } return JSON.parse(readFileSync(f)); };

// ---- الحكم بالإعادة من الخام: نفس pixel.js judge للنقطة الواحدة (kaser بنقطة واحدة)
const mx = (a, b) => Math.max(a ?? 0, b ?? 0), at = (v) => v ? v[RADI] : null;
// نموذج القاعدة من الخام: pixel.js rule على sel/mul (الأعلى من القصّتين) والهيكل ودرجة الضلمة. اللي برّه النموذج (جسم مقاسه غريب، ماسك قبله، expect) بيتثبّت على المسجّل: anchored
const model = (raw, pix, eye, rule, r) => {
  Object.assign(PX.PIX, PIX0, pix || {}); EYE2.pair = eye.includes('pair'); EYE2.zoom = eye.includes('zoom');
  const F = eye.includes("zoom") ? raw.fine : null, sel = mx(at(raw.sel), F && at(F.sel)), mul = raw.mul ? (F?.mul ? mx(at(raw.mul), at(F.mul)) : at(raw.mul)) : null, pose = raw.wide != null, deep = raw.deep != null, u = raw.u || 0, z = PX.darkOf(raw.luma, u, (raw.box[3] - raw.box[1]) / 720);
  let v = rule?.(raw, r, { rule: PX.rule, PIX: PX.PIX, darkOf: PX.darkOf, sel, mul, pose, deep, z, u }); if (v === undefined) v = PX.rule(sel, mul, pose, deep, u, z);
  if (v === 'miss' && eye.includes('aim') && z < PX.PIX.odark && (sel >= PX.PIX.one || mul !== null && mul >= PX.PIX.one)) v = 'hit';   // هـ7: expect بيرد «آه» تقريبًا دايمًا في الدويل الخاص (مش متسجّل في raw): تقدير
  return v;
};
async function verdictFn(side, f, force = false) {
  const sfx = side ? side : '', pix = arg('pix' + sfx, arg('pix')), rf = arg('rule' + sfx, arg('rule')), rec = arg('rec') !== undefined ? arg('rec').split(',').filter(Boolean) : (TAGS[tagOf(f)] || []), eye = arg('eye') !== undefined ? arg('eye').split(',').filter(Boolean) : rec, custom = force || pix || rf || flag('replay') || arg('eye') !== undefined;
  const rule = rf ? (await import(pathToFileURL(resolve(rf)))).default : null, P = pix ? JSON.parse(pix) : null, V = { custom: !!custom, eye, rec, anchored: 0, total: 0, seen: new Set(),
    plain(r) { const raw = r.h[I][3]; return raw?.box ? model(raw, null, rec, null, r) : null; },
    run(r) {
      const h = r.h[I], raw = h[3], old = h[0] === 'hit' ? 'hit' : h[0] === 'cover' ? 'cover' : 'miss'; if (!custom || !raw?.box) return old;
      const k = r.id + '/' + r.n + '/' + r.k + '/' + r.d + '/' + r.x + '/' + r.y; if (!V.seen.has(k)) { V.seen.add(k); V.total++; }
      if ((model(raw, null, rec, null, r) === 'hit') !== (old === 'hit')) { if (V.seen.add('a' + k)) V.anchored++; return old; }   // خارج النموذج: المسجّل
      return model(raw, P, eye, rule, r);
    } }; return V;
}

// ---- الجدول
const pc = (L, f) => L.length ? L.filter(f).length / L.length * 100 : NaN;
const GROUPS = { 'الباينين': r => r.k === 'body' && cats(r).includes('all'), 'الجزء': r => r.k === 'body' && cats(r).includes('part'), 'اللازق': r => r.k === 'ring', 'البعيد': r => r.k === 'far', 'الموبايل': r => r.k === 'phone' };
const q = (a, p) => a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : NaN;
function stats(R, V) {
  const out = {}; for (const [g, f] of Object.entries(GROUPS)) { const L = R.filter(f); out[g] = { n: L.length, v: +pc(L, r => V.run(r) === 'hit').toFixed(1) }; }
  const ms = R.map(r => r.h[I][4]).filter(x => x > 20).sort((a, b) => a - b); out.حكم = { n: ms.length, p50: q(ms, .5), p95: q(ms, .95) };
  const right = R.filter(r => ['body', 'phone', 'vis', 'head', 'limb', 'any'].includes(r.k)), lost = right.filter(r => V.run(r) !== 'hit'); out.ضايع = { lost: lost.length, of: right.length, why: whyOf(lost) }; return out;
}
function whyOf(lost) {
  const W = {}, lv = v => v < .2 ? 'خلفية' : v < .5 ? 'نص' : 'شخص';
  for (const r of lost) { const h = r.h[I], x = h[3], k = !x ? 'مفيش حكم (' + h[0] + ')' : !x.side ? 'الكاشف مالقاش صندوق' : `الصغير ${lv(mx(x.sel?.[1], x.fine?.sel?.[1]))}، الكبير ${x.mul ? lv(mx(x.mul[1], x.fine?.mul?.[1])) : '-'}${x.wide ? '، والهيكل إصابة' : x.np ? '، والهيكل برّه' : '، ومفيش هيكل'}`; W[k] = (W[k] || 0) + 1; }
  return Object.entries(W).sort((a, b) => b[1] - a[1]).slice(0, 8);
}
const row = s => `${s.الباينين.v}\t${s.الجزء.v}\t${s.اللازق.v}\t${s.البعيد.v}\t${s.الموبايل.v}\t${s.حكم.p50}/${s.حكم.p95}`;
const HEAD = 'الباينين\tالجزء\tاللازق\tالبعيد\tالموبايل\tحكم p50/p95(>20ms)';

// ---- bootstrap مزدوج على الصور
function paired(RA, VA, RB, VB, B = 2000) {
  const key = r => [r.id, r.n, r.k, r.d, r.x, r.y].join(), mb = new Map(RB.map(r => [key(r), r])), out = {};
  for (const [g, f] of Object.entries(GROUPS)) {
    const P = RA.filter(f).map(a => [a, mb.get(key(a))]).filter(p => p[1]), by = new Map(); for (const p of P) { const k = p[0].id; (by.get(k) || by.set(k, []).get(k)).push(p); }
    const ids = [...by.keys()], d = ks => { let s = 0, n = 0; for (const i of ks) for (const [a, b] of by.get(i)) { s += (VB.run(b) === 'hit') - (VA.run(a) === 'hit'); n++; } return n ? s / n * 100 : NaN; };
    let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, bs = []; for (let i = 0; i < B; i++) bs.push(d(ids.map(() => ids[Math.floor(rnd() * ids.length)]))); bs.sort((a, b) => a - b);
    out[g] = { n: P.length, d: +d(ids).toFixed(1), lo: +bs[Math.floor(B * .025)].toFixed(1), hi: +bs[Math.floor(B * .975) - 1].toFixed(1) };
  }
  return out;
}

const stamp = s => (s ? ' (إعادة حساب)' : ' (نتيجة اللعبة المسجّلة)');
if (cmd === 'table' || cmd === 'verify') {
  const J = {};
  for (const f of files) {
    const R = load(f), V = await verdictFn('', f), name = basename(f).replace(/^res-pixel-|-000\.json$/g, '');
    if (cmd === 'table') { const s = stats(R, V); J[name] = s; console.log(`\n== ${name} · ${R.length} طلقة · مفاتيح ${V.eye.join('+') || 'مقفولة'}${stamp(V.custom)} · محاكاة على الماك، مش موبايل\n${HEAD}\n${row(s)}\nالضايع ${s.ضايع.lost} من ${s.ضايع.of}: ${s.ضايع.why.map(([k, v]) => `${k} ${v}`).join(' · ')}`); }
    else {   // verify: نموذج القاعدة (من الخام) قصاد المسجّل. اللي بيختلف = خارج النموذج (بيتثبّت على المسجّل في أي إعادة)
      const dif = []; let n = 0; for (const r of R) { const x = V.plain(r); if (x === null) continue; n++; if ((x === 'hit') !== (r.h[I][0] === 'hit')) dif.push(r); }
      const A0 = stats(R, { run: r => r.h[I][0] === 'hit' ? 'hit' : 'miss' }), B0 = stats(R, { run: r => V.plain(r) === null ? (r.h[I][0] === 'hit' ? 'hit' : 'miss') : V.plain(r) === 'hit' ? 'hit' : 'miss' }), worst = Math.max(...Object.keys(GROUPS).map(g => Math.abs(A0[g].v - B0[g].v)));
      J[name] = { shots: R.length, withBox: n, outside: dif.length, worstUnanchored: worst };
      console.log(`${name}: طلقات بصندوق ${n}، خارج النموذج ${dif.length} (${(dif.length / n * 100).toFixed(2)}%)، لو الإعادة من غير تثبيت: أكبر فرق في عمود ${worst.toFixed(2)} نقطة. الإعادة (مع تثبيت الخارج على المسجّل) = المسجّل بالظبط عند نفس القاعدة. اللي بيعتمد عليه التنبؤ: xcheck (SKILL)`);
    }
  }
  if (arg('json')) writeFileSync(arg('json'), JSON.stringify(J, null, 1));
} else {
  const [fa, fb] = files, RA = load(fa), RB = load(fb), VA = await verdictFn('A', fa), VB = await verdictFn('B', fb), sa = stats(RA, VA), sb = stats(RB, VB), d = paired(RA, VA, RB, VB);
  const na = basename(fa).replace(/^res-pixel-|-000\.json$/g, ''), nb = basename(fb).replace(/^res-pixel-|-000\.json$/g, '');
  console.log(`قبل ${na}${stamp(VA.custom)} · بعد ${nb}${stamp(VB.custom)} · محاكاة على الماك، مش موبايل\n\t${HEAD}\nقبل\t${row(sa)}\nبعد\t${row(sb)}\nفرق مزدوج [95%]\t${Object.keys(GROUPS).map(g => `${d[g].d > 0 ? '+' : ''}${d[g].d} [${d[g].lo}, ${d[g].hi}]`).join('\t')}`);
  const gate = { far: sb.البعيد.v <= sa.البعيد.v + 0, ring: sb.اللازق.v <= 6 };
  console.log(`بوابة إسلام العملية (ثابت): البعيد ما زادش ${gate.far ? 'عدّى' : 'لأ'} (${sa.البعيد.v} ← ${sb.البعيد.v}، فترة الفرق [${d.البعيد.lo}, ${d.البعيد.hi}]) · اللازق ≤ 6 ${gate.ring ? 'عدّى' : 'لأ'} (${sb.اللازق.v}). الحركة (≤ 10) من ملفات --blur=14 بنفس الأمر.`);
  if (arg('json')) writeFileSync(arg('json'), JSON.stringify({ before: sa, after: sb, diff: d, gate }, null, 1));
}
