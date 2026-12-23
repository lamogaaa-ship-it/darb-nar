// بوابة «الصور الثابتة» بتاعة WHO_PLAN 8: كود اللعبة نفسه (Detector وSharp وlook.js) في المتصفح على مجموعة الـ17 شخص (tests/data/frames) وCOCO (غريب).
//   السيرفر:  python3 tools/serve.py 8331      (من الـworktree، والرابط من غير / في الآخر)
//   تشغيل:    node tests/whostatic.mjs run [--url=http://127.0.0.1:8331] [--who=old] [--tier=full|light|old] [--tag=اسم] [--pages=2] [--mix=0 يرجّع الهدف أول واحد في الروستر، للمقارنة بس] [--part = EYE2.part هـ7ب] [--pair --zoom --aimon: EYE2.pair/zoom/aim (مكتب القياس 23 ديسمبر)]
//               [--n=3,4] [--parts=full,head,lower,arm] [--lights=same,warm,cool,x0.5,x0.25,noise,clip] [--persons=0-17] [--frames=كام لقطة اختبار لكل شخص] [--coco=عدد]
//   الزمن:    SLOW=4 python3 .claude/slot.py timing node tests/whostatic.mjs run ... (إبطاء معالج الصفحة 4 مرات)
//   تلخيص:    node tests/whostatic.mjs sum --tag=اسم [--json=ملف] [--boot=2000]
// --who: طريقة تسمية الشخص. old = look.js زي 0.9.1. أي مسار تاني (مثلًا /tests/who/new.js من جذر السيرفر) بيتعمله import، وشكله في tests/whostatic.page.js فوق.
// --tier: full = كل الموديلات. light = من غير multiclass (الدرجة اللي بتشتغل على الموبايل الضعيف). old = حكم 0.8 (الكشف العادي وقصّتين).
// الفكرة: كل شخص «لاعب»، ومعاه 1 لـ3 لاعبين تانيين من نفس المجموعة (الفيديو) وأنا (me) وغريب. البصمة من لقطات أول نص الشخص (اللوبي)، والضرب على لقطات تانية (آخر نص)، والنور بيتغيّر بالحساب بينهم.
// الأجزاء بقصّ الصندوق (الباقي ستارة): full كامل، head راس وكتاف (30%)، lower نص تحتاني (50%)، arm دراع (ربع العرض).
// الأرقام (لكل N ومكان): 1 ضايع بالهوية (unsure/stranger/mirror على لاعب) 2 على لاعب غلط 3 اللي مش بيلعب اتحسب (والباين منه 30% أو أكتر) 4 الجزء الصغير اتحسب على الصح 5 فرق النور.
// المقام دايمًا «الحكم بالبكسل لقى شخص» (st != air/cover). الفترات: bootstrap على الأشخاص (95%).
// حدود: صور ثابتة على الماك مش موبايل. الكاميرات CCTV مش كاميرا موبايل، والنور محسوب مش حقيقي، والموديل من نفس الفيديو بتاع الاختبار (بس لقطات تانية، ونور تاني بالحساب).
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync } from 'fs';
import { dirname } from 'path';

const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, mode = process.argv[2];
const ROOT = new URL('..', import.meta.url).pathname, OUT = ROOT + 'tests/whoout/', DATA = ROOT + 'tests/data/';
const tag = arg('tag', `${arg('who', 'old').replace(/\W+/g, '_')}-${arg('tier', 'full')}`), raw = `${OUT}raw/${tag}.jsonl`;
const PARTS = arg('parts', 'full,head,lower,arm').split(','), LIGHTS = arg('lights', 'same,warm,cool,x0.5,x0.25,noise,clip').split(','), NS = arg('n', '3,4').split(',').map(Number);


// ---------- الخطة ----------
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const shuffle = (L, r) => { L = [...L]; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; };
function plan() {
  const M = JSON.parse(readFileSync(DATA + 'manifest.json')), by = {}; for (const e of M) (by[e.person] ||= []).push(e);
  const ids = Object.keys(by).sort(), persons = ids.map(id => { const L = by[id].sort((a, b) => a.t - b.t || a.file.localeCompare(b.file)), k = Math.max(2, Math.floor(L.length / 2)); return { id, enroll: L.slice(0, k).map(e => ({ file: e.file, box: e.box })), test: L.slice(k).map(e => ({ file: e.file, box: e.box })) }; });
  const grp = id => id.split('_')[0], pairs = JSON.parse(readFileSync(DATA + 'pairs.json'));
  // روستر لاعب P في ماتش N: P + (N-2) تانيين من نفس الفيديو (بالعشوائي المربوط بالاسم)، وأنا (me). ban: ناس مايدخلوش (الغريب)
  const roster = (P, N, ban = []) => {
    const r = mulberry(hash(`${P}/${N}`)), same = shuffle(ids.filter(i => i !== P && !ban.includes(i) && grp(i) === grp(P)), r), other = shuffle(ids.filter(i => !ban.includes(i) && i !== P && grp(i) !== grp(P)), r), pool = [...same, ...other];
    return { ids: [P, ...pool.slice(0, N - 2)], me: pool[N - 2] };
  };
  const similar = (P, ids) => pairs.some(([a, b]) => a === P && ids.includes(b) || b === P && ids.includes(a));
  const cfgsOf = (q, role, anchor) => NS.flatMap(N => ['private', 'public'].map(place => { const R = role === 'target' ? roster(q, N) : roster(anchor, N, [q]); return { role, N, place, ids: R.ids, me: R.me, sim: role === 'target' && similar(q, R.ids) }; }));
  const [lo, hi] = arg('persons', `0-${ids.length}`).split('-').map(Number), cap = +arg('frames', 1e9), scenes = [];
  for (const p of persons.slice(lo, hi)) {
    const i = ids.indexOf(p.id), grpIds = ids.filter(x => grp(x) === grp(p.id)), anchor = grpIds[(grpIds.indexOf(p.id) + 1) % grpIds.length] === p.id ? ids[(i + 1) % ids.length] : grpIds[(grpIds.indexOf(p.id) + 1) % grpIds.length];
    // لقطات الاختبار موزّعة على المدى كله، مش أول كام لقطة
    // لقطة فيها شخص تاني متعلّم صندوقه متداخل مع صندوق الهدف أكتر من 5%: بتتشال (العلامة ممكن تقع عليه). لو شالت كل حاجة بنسيبها
    const ov = e => M.filter(o => o.file === e.file && o.person !== p.id).reduce((m, o) => { const [a, b, c, d] = e.box, [x, y, w, h] = o.box, I = Math.max(0, Math.min(a + c, x + w) - Math.max(a, x)) * Math.max(0, Math.min(b + d, y + h) - Math.max(b, y)); return Math.max(m, I / (c * d)); }, 0), clean = p.test.filter(e => ov(e) <= .05), pool = clean.length >= 2 ? clean : p.test;
    const T = pool.length > cap ? Array.from({ length: cap }, (_, k) => pool[Math.floor((k + .5) * pool.length / cap)]) : pool;
    for (const e of T) scenes.push({ q: p.id, file: e.file, box: e.box, parts: PARTS, lights: LIGHTS, cfgs: [...cfgsOf(p.id, 'target'), ...cfgsOf(p.id, 'stranger', anchor)] });
  }
  // COCO: غريب بس (مجموعة test). أول شخص good في الصورة، وروستر شخص عشوائي
  const nC = +arg('coco', 0); if (nC && lo === 0) {
    const C = JSON.parse(readFileSync(DATA + 'coco/cases.json')).filter(c => c.set === 'test' && c.people.some(p => p.good) && !c.phone); const pick = shuffle(C, mulberry(5)).slice(0, nC);
    for (const c of pick) { const p = c.people.find(p => p.good), a = ids[hash('c' + c.id) % ids.length]; scenes.push({ q: 'coco:' + c.id, file: '../coco/img/' + c.file, box: p.box, parts: PARTS.filter(x => x === 'full' || x === 'head'), lights: ['same'], cfgs: cfgsOf('coco:' + c.id, 'stranger', a) }); }
  }
  return { persons, scenes };
}

// ---------- التشغيل ----------
async function run() {
  const url = arg('url', 'http://127.0.0.1:8331'), pages = +arg('pages', 2), { persons, scenes } = plan(); mkdirSync(dirname(raw), { recursive: true });
  const done = new Set(existsSync(raw) ? readFileSync(raw, 'utf8').split('\n').filter(Boolean).flatMap(l => JSON.parse(l).map(r => r.q + '|' + r.f)) : []), todo = scenes.filter(s => !done.has(s.q + '|' + s.file));
  console.log(`${tag}: ${scenes.length} مشهد، باقي ${todo.length}، صفحات ${pages}`); if (!todo.length) return;
  const r = await fetch(url + '/tests/data/frames/' + persons[0].enroll[0].file).catch(e => ({ status: e.message })); if (r.status !== 200) { console.error(`السيرفر ${url} مش شايف الصور (${r.status})`); process.exit(1); }
  const { open } = await import('./lib.mjs'), t0 = Date.now();
  const shard = async i => {
    // SLOW: إبطاء معالج الصفحة (الزمن بس، من slot.py timing)
    const { b, c } = await open('chromium', { w: 800, h: 800 }), p = await c.newPage(); p.setDefaultTimeout(0); if (+process.env.SLOW > 1) await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW }); await p.exposeFunction('__save', l => appendFileSync(raw, l + '\n')); await p.exposeFunction('__shot', (n, u) => { if (arg('shots')) { mkdirSync(arg('shots'), { recursive: true }); writeFileSync(`${arg('shots')}/${n.replace(/[^\w.-]/g, '_')}.jpg`, Buffer.from(u.split(',')[1], 'base64')); } });
    p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => (m.type() === 'warning' && /sharp|worker|failed|stuck|lost/.test(m.text()) || /^#/.test(m.text())) && console.log(i, m.text().slice(0, 200), ((Date.now() - t0) / 1000).toFixed(0) + 's'));
    await p.goto(url + '/css/style.css');
    try { await p.evaluate(async cfg => { const m = await import('/tests/whostatic.page.js'); return m.run(cfg); }, { persons, scenes: todo.filter((_, n) => n % pages === i), who: arg('who', 'old'), mix: arg('mix', '1') !== '0', tier: arg('tier', 'full'), part: process.argv.includes('--part'), pair: process.argv.includes('--pair'), zoom: process.argv.includes('--zoom'), aimon: process.argv.includes('--aimon'), img: '/tests/data/frames', shots: !!arg('shots') }); } finally { await b.close(); }
  };
  await Promise.all(Array.from({ length: pages }, (_, i) => shard(i)));
  console.log('خلص', ((Date.now() - t0) / 1000).toFixed(0) + 's', raw);
}

// ---------- التلخيص ----------
const FOUND = new Set(['hit', 'unsure', 'stranger', 'mirror', 'ally', 'down']), LOST = new Set(['unsure', 'stranger', 'mirror']);
const FULLVIS = new Set(['full', 'head', 'lower']);   // باين منهم 30% أو أكتر
function sum() {
  const R = readFileSync(raw, 'utf8').split('\n').filter(Boolean).flatMap(l => JSON.parse(l)); if (!R.length) { console.error('مفيش نتايج في ' + raw); process.exit(1); }
  const B = +arg('boot', 2000), r = mulberry(11), pct = (a, b) => b ? a / b * 100 : NaN;
  // ratio-of-sums بـbootstrap على الأشخاص (الصورة لـCOCO): num/den لكل مجموعة
  const ratio = (rows, num, den) => {
    const g = new Map(); for (const x of rows) { const k = x.q.startsWith('coco:') ? x.q + x.f : x.q, a = g.get(k) || [0, 0]; a[0] += num(x) ? 1 : 0; a[1] += den(x) ? 1 : 0; g.set(k, a); }
    const L = [...g.values()], n = L.reduce((s, a) => s + a[1], 0), v = pct(L.reduce((s, a) => s + a[0], 0), n); if (L.length < 2 || !n) return { v, lo: NaN, hi: NaN, n };
    const bs = []; for (let b = 0; b < B; b++) { let a = 0, d = 0; for (let k = 0; k < L.length; k++) { const q = L[Math.floor(r() * L.length)]; a += q[0]; d += q[1]; } if (d) bs.push(a / d * 100); } bs.sort((a, b) => a - b);
    return { v, lo: bs[Math.floor(bs.length * .025)], hi: bs[Math.floor(bs.length * .975)], n, g: L.length };
  };
  const found = x => FOUND.has(x.st), T = x => x.role === 'target', S = x => x.role === 'stranger';
  const M = {   // اسم: [فلتر الصفوف، البسط، المقام]
    lost: [x => T(x), x => LOST.has(x.st), found],                                              // 1 ضايع بالهوية
    wrong: [x => T(x), x => x.st === 'hit' && x.id !== x.q, found],                             // 2 لاعب غلط
    right: [x => T(x), x => x.st === 'hit' && x.id === x.q, found],
    by: [x => S(x) && FULLVIS.has(x.part), x => x.st === 'hit', found],                          // 3 اللي مش بيلعب اتحسب (باين 30%+)
    small: [x => T(x) && (x.part === 'head' || x.part === 'arm'), x => x.st === 'hit' && x.id === x.q, found],   // 4 الجزء الصغير على الصح
  };
  const out = { tag, who: arg('who', 'old'), tier: arg('tier', 'full'), rows: R.length, cells: {}, light: {}, part: {}, found: {}, ms: {} };
  const cell = (rows, k) => { const [f, a, d] = M[k]; return ratio(rows.filter(f), a, d); }, fmt = c => isNaN(c.v) ? '   -' : `${c.v.toFixed(1)} [${isNaN(c.lo) ? '-' : c.lo.toFixed(1)}-${isNaN(c.hi) ? '-' : c.hi.toFixed(1)}]`;
  const cfgs = [...new Set(R.filter(x => x.N).map(x => x.N + '/' + x.place))].sort(), line = (a, w = 22) => a.map(s => String(s).padEnd(w)).join('');
  console.log(`\n=== ${tag} · ${R.length} صف · ${new Set(R.filter(T).map(x => x.q)).size} لاعب هدف · ${new Set(R.filter(S).map(x => x.q)).size} غريب ===`);
  console.log('الأرقام % (فترة 95%)، المقام: الحكم بالبكسل لقى شخص. كل الأجزاء وكل الأنوار مع بعض (وبعدها «نفس النور» لوحده)');
  console.log(line(['إعداد (لاعبين/مكان)', '1 ضايع بالهوية', '2 لاعب غلط', '3 غير لاعب اتحسب', '4 جزء صغير على الصح', 'الصح (كله)'], 24));
  for (const light of [null, 'same']) for (const k of cfgs) {
    const [N, place] = k.split('/'), rows = R.filter(x => x.N == N && x.place === place && (!light || x.light === light)), cs = ['lost', 'wrong', 'by', 'small', 'right'].map(m => cell(rows, m)); out.cells[`${light || 'all'} ${k}`] = Object.fromEntries(['lost', 'wrong', 'by', 'small', 'right'].map((m, i) => [m, cs[i]]));
    console.log(line([`${light ? 'نفس النور ' : ''}${N} ${place}`, ...cs.map(fmt)], 24));
  }
  console.log('\n5 فرق النور (نقط مئوية عن «نفس النور»، لكل إعداد، على الأشخاص نفسهم). موجب = أسوأ في ضايع/غلط/غير لاعب، وسالب = أسوأ في «جزء صغير» و«صح»');
  const lights = [...new Set(R.map(x => x.light))], P = R.filter(x => x.N); console.log(line(['إعداد', 'النور', 'ضايع', 'غلط', 'غير لاعب', 'جزء صغير', 'صح'], 14));
  for (const k of cfgs) { const [N, place] = k.split('/'), base = R.filter(x => x.N == N && x.place === place && x.light === 'same'); for (const l of lights) { const rows = R.filter(x => x.N == N && x.place === place && x.light === l), row = ['lost', 'wrong', 'by', 'small', 'right'].map(m => { const a = cell(rows, m), b = cell(base, m); return isNaN(a.v) || isNaN(b.v) ? '-' : (l === 'same' ? a.v : a.v - b.v).toFixed(1); }); out.light[`${k} ${l}`] = row; console.log(line([k, l, ...row], 14)); } }
  console.log('\nحسب الجزء (كل الأنوار): ضايع / غلط / صح، والمقام «الحكم لقى شخص»');
  for (const k of cfgs) { const [N, place] = k.split('/'); out.part[k] = {}; for (const part of ['full', 'head', 'lower', 'arm']) { const rows = R.filter(x => x.N == N && x.place === place && x.part === part), a = cell(rows, 'lost'), b = cell(rows, 'wrong'), c = cell(rows, 'right'); out.part[k][part] = { found: a.n, lost: a, wrong: b, right: c }; console.log(line([k + ' ' + part, 'لقى ' + a.n, 'ضايع ' + fmt(a), 'غلط ' + fmt(b), 'صح ' + fmt(c)], 26)); } }
  console.log('\nالحكم بالبكسل لقى شخص تحت العلامة (% من الطلقات على لاعب، كل الأعداد، نفس النتيجة في كل الإعدادات) حسب الجزء والنور'); out.seen = {};
  { const F0 = P.filter(x => T(x) && x.N == NS[0] && x.place === 'private'); console.log(line(['الجزء', ...lights], 9)); for (const part of ['full', 'head', 'lower', 'arm']) { const row = lights.map(l => { const L = F0.filter(x => x.part === part && x.light === l); return pct(L.filter(found).length, L.length).toFixed(0); }); out.seen[part] = row; console.log(line([part, ...row], 9)); } }
  { const g = (rows, f) => rows.length ? pct(rows.filter(f).length, rows.filter(found).length).toFixed(1) + ' (من ' + rows.filter(found).length + ')' : '-'; console.log('\n3 غير لاعب اتحسب، حسب مصدر الغريب (كل الأنوار، الأجزاء الباين منها 30%+):'); for (const k of cfgs) { const [N, place] = k.split('/'), L = R.filter(x => x.N == N && x.place === place && S(x) && FULLVIS.has(x.part)); console.log(line([k, '17 شخص: ' + g(L.filter(x => !x.q.startsWith('coco:')), x => x.st === 'hit'), 'COCO: ' + g(L.filter(x => x.q.startsWith('coco:')), x => x.st === 'hit')], 34)); } }
  // درجة look.js الخام (الحد 0.8) للشخص اللي تحت العلامة قصاد بصمة الهدف: نفس الجدول اللي في who-pilot/README
  const SC = R.filter(x => x.role === 'score'); if (SC.length) { console.log('\nدرجة الشبه الخام (look.js score): % فوق 0.8 قصاد بصمة الهدف نفسه | وسيط الدرجة | % أعلى لاعب تاني فوق 0.8 | العدد'); out.score = {};
    for (const part of ['full', 'head', 'lower', 'arm']) for (const light of ['same', 'all']) { const L = SC.filter(x => x.part === part && (light === 'all' || x.light === light)); if (!L.length) continue; const md = [...L].sort((a, b) => a.sq - b.sq)[L.length >> 1].sq; out.score[part + ' ' + light] = { n: L.length, own: pct(L.filter(x => x.sq >= .8).length, L.length), med: md, other: pct(L.filter(x => x.top >= .8).length, L.length) }; console.log(line([part + ' ' + (light === 'same' ? 'نفس النور' : 'كل الأنوار'), pct(L.filter(x => x.sq >= .8).length, L.length).toFixed(1), md, pct(L.filter(x => x.top >= .8).length, L.length).toFixed(1), L.length], 22)); } }
  const st = {}; for (const x of R.filter(T)) st[x.st] = (st[x.st] || 0) + 1; out.found = st; console.log('\nنتايج الطلقات على اللاعب (كلها):', JSON.stringify(st));
  const ms = R.filter(x => x.ms != null && x.role).map(x => x.ms).sort((a, b) => a - b), q = p => ms[Math.floor(ms.length * p)]; out.ms = { med: q(.5), p95: q(.95), n: ms.length }; console.log(`زمن الطلقة (ms، كل الطلقات، الأولى في المشهد فيها الحكم والباقي بيستخدم نفس الماسك): median ${q(.5)} p95 ${q(.95)}`);
  const ms1 = R.filter(x => x.ms > 20).map(x => x.ms).sort((a, b) => a - b); if (ms1.length) { out.ms.judge = { med: ms1[ms1.length >> 1], p95: ms1[Math.floor(ms1.length * .95)], n: ms1.length }; console.log(`زمن الحكم (الطلقات اللي أخدت أكتر من 20ms): median ${out.ms.judge.med} p95 ${out.ms.judge.p95}، ×4 = ${out.ms.judge.med * 4}`); }
  const tiers = {}; for (const x of R) tiers[x.tier] = (tiers[x.tier] || 0) + 1; console.log('المستوى اللي اشتغل:', JSON.stringify(tiers));
  if (arg('json')) { mkdirSync(dirname(arg('json')), { recursive: true }); writeFileSync(arg('json'), JSON.stringify(out, null, 1)); }
}

if (mode === 'run') await run(); else if (mode === 'sum') sum(); else { console.log('run | sum (شوف أول الملف)'); process.exit(2); }
