// تسلسلات صغيرة (قرار المدير 02:10: «الاستمرارية أولًا»): الصور الثابتة مالهاش تاريخ، فبتظلم «مش متأكد مين». هنا نفس أرقام اللون المسجّلة لكل طلقة (whostatic raw، w)
// بتتركّب تسلسل على تتبع واحد، والاعتقاد (js/eye/belief.js) شغّال بتاريخه زي اللعبة:
//   1) اللاعب P باين كامل (لقطة full) على تتبع 1: التسخين بيتعلّم لونه (who.learn: judge من غير حكم 0.9.2)، ثانية كاملة بعدها
//   2) طلقات على أجزاء منه (head / lower / arm من لقطات تانية) على نفس التتبع كل 300ms  ← دي اللي بتتعد
//   3) شبيهه Q (أزواج NOTES، لو في الروستر) بيدخل على تتبع 2 وP لسه باين: Q كامل ثم أجزاء منه ← بتتعد كطلقات على Q
// node tests/who/seq.mjs --tag=h2-full [--alike] [--light=same]   (من الطابور لو أطول من 30 ثانية)
// الروستر: كل طلقة بروستر تسجيلها هي (روستر Q ممكن مايبقاش روستر P بالظبط؛ P بيتحسب «مش في مكانين» بس لو في روستر Q).
// حدود: التسلسل متركّب من لقطات من نفس الفيديو في أوقات مختلفة (مش فيديو حقيقي)، والتتبع مفترض إنه مابيتقطعش ومابيبدّلش. ده حد أعلى للاستمرار، مش رقم الميدان.
import { load, twin, rosterOf, pairs } from './alike.mjs';
const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const F = await import('../../js/eye/flags.js'), W = await import('../../js/eye/who.js'), Bm = await import('../../js/eye/belief.js');
const PLACE = process.argv.includes('--public') ? 'public' : 'private', K = +(process.argv.find(x => x.startsWith('--k='))?.slice(4) ?? 6), ON = process.argv.includes('--alike'), LATE = process.argv.includes('--late'); F.EYE2.alike = ON; { const a = process.argv.find(x => x.startsWith('--aset=')); if (a) Object.assign(Bm.BEL.alike, JSON.parse(a.slice(7))); }
const R = load(arg('tag', 'h2-full')).filter(x => x.w && x.role === 'target' && x.place === 'private' && x.N), t = W.WHO.tols.indexOf(W.WHO.tol);
// --nw: طلقات من غير ألوان (رجوع 0.8، الكاشف ماطلعش لبس كفاية) جوه نفس التسلسل، بقاعدة recall: التتبع المقفول (keep/mem) بيحتفظ بهويته،
// وإلا حكم look.js زي ما اتسجّل، ومع alike «مفيش قرعة» (خصمين أو أكتر، وقفل look.js مش 'look'، متقدّر من صف score زي alike.mjs)
const NW = process.argv.includes('--nw'), RAW = load(arg('tag', 'h2-full')), SC = new Map(); for (const x of RAW) if (x.role === 'score') SC.set(`${x.q}|${x.f}|${x.part}|${x.light}`, x);
// --coin= (قياس بس، المدير: التلات بدايل على نفس الرأس): a = coin2 باستثناء look (13e0a75) · b = زي a بس look تحت luma 80 مابيعدّيش (7e68cbc) · c = coin2 من غير استثناء · n3 (افتراضي = who.coin) = المختار ليه حد ≥ .3
const COIN = arg('coin', 'n3'), LUM = new Map(); for (const r of RAW) if (r.w?.luma >= 0) { const k = `${r.f}|${r.light}`; (LUM.get(k) || LUM.set(k, []).get(k)).push(r.w.luma); }
const dark = x => { const a = LUM.get(`${x.f}|${x.light}`); return !!a?.length && [...a].sort((p, q) => p - q)[a.length >> 1] < 80; };
const looked = x => { if ('ol' in x) return x.ol === 'look'; const s = SC.get(`${x.q}|${x.f}|${x.part}|${x.light}`); if (!s) return false; return x.id === x.q ? s.sq >= .8 && s.sq - s.top >= .8 : s.top >= .8 && s.top - s.sq >= .8; };
const by0 = new Map(); if (NW) for (const x of RAW) if (!x.w && x.role === 'target' && x.place === 'private' && x.N && x.part !== 'full' && ['hit', 'unsure', 'stranger', 'mirror', 'ally', 'down'].includes(x.st)) { const k = `${x.q}|${x.N}|${x.light}`; (by0.get(k) || by0.set(k, []).get(k)).push(x); }
const by = new Map(); for (const x of R) { const k = `${x.q}|${x.N}|${x.light}`; (by.get(k) || by.set(k, []).get(k)).push(x); }
// tw (alike): الشبيهين في الروستر بنفس تعريف (ب) (أزواج NOTES + «لبسكم شبه بعض» من --twins)، زي twinsOf في who.js. --alltw = أي اتنين (السلوك القديم)
// --twm=x: حد الشبه اللي القرار بيستخدمه (twinsOf، BEL.alike.mutual) من غير ما تعريف (ب) يتغيّر (أزواج NOTES + mutual ≥ 0.6)
const TWM = process.argv.find(x => x.startsWith('--twm='))?.slice(6), MU = TWM == null ? null : (await import('fs')).readFileSync(process.argv.find(x => x.startsWith('--twins=')).slice(8), 'utf8');
const MUT = MU ? JSON.parse(MU) : [], mu = (a, b) => MUT.find(x => x.a === a && x.b === b || x.a === b && x.b === a)?.mutual ?? 0;
// --zone (6-أ، BEL.alike.zone): الشبه بالمنطقة اللي الطلقة شايفاها. بديل Z في الخام القديم = الجزء: head/arm فوق، lower تحت، full كله، ومن غير ألوان الأعلى. محتاج twins فيه up/low (texpairs --dump)
// --notw: زي التطبيق قبل roomOf في who.shot (03e94ad وقبله): طلقة بألوان R من غير tw/n3، والتسخين (measure) والذاكرة (recall) بالتوائم
const NOTW = process.argv.includes('--notw'), strip = R => Object.fromEntries(Object.entries(R).map(([k, v]) => { const { tw, n3, ...r } = v; return [k, r]; }));
const ZONE = process.argv.includes('--zone'); let ZN = 'all'; const zp = part => !ZONE ? 'all' : part === 'head' || part === 'arm' ? 'up' : part === 'lower' ? 'low' : 'all';
const muZ = (a, b, z = ZN) => { const e = MUT.find(x => x.a === a && x.b === b || x.a === b && x.b === a); if (!e) return 0; return z === 'max' ? Math.max(e.mutual, e.up ?? 0, e.low ?? 0) : z === 'all' ? e.mutual : e[z] ?? e.mutual; };
const twAlg = (a, b) => TWM == null ? twin(a, b) : muZ(a, b) >= +TWM;   // زي اللعبة: twinsOf بالشبه بس (أزواج NOTES مش معروفة للعبة)
// --notes: تعريف (ب) مستقل عن القاعدة (مكتب القياس): أزواج NOTES بس. والقاعدة بـ--twm (mutual زي twinsOf)
const CLS = process.argv.includes('--notes') ? (a, b) => pairs.some(([x, y]) => x === a && y === b || x === b && y === a) : twin;
const ALLTW = process.argv.includes('--alltw'), twOf = (k, ids) => new Set(ids.filter(j => j !== k && (ALLTW || twAlg(k, j))));
const Rm = w => { const ids = Object.keys(w.R); return Object.fromEntries(ids.map(k => { const v = w.R[k]; return [k, { self: v.includes('s'), ally: v.includes('a'), down: v.includes('d'), ...(ON && { tw: twOf(k, ids), n3: new Set(ids.filter(j => j !== k && (ALLTW || mu(k, j) >= Bm.BEL.alike.near))) }) }]; })); };
// --time: تمن الظل (alike مقفول قصاد مفتوح). judge كله (فيه الظل) والطلقة (dk = decide على الألوان المسجّلة + judge)، بالميكروثانية، والتخصيص (heapUsed قبل وبعد؛ شغّله بـ--max-semi-space-size=256 عشان الـGC الصغير مايبلعش العدّ)
const TIME = process.argv.includes('--time'), TM = { j: [], s: [], a: [] }, hu = () => process.memoryUsage().heapUsed;
if (TIME) { const J = Bm.Belief.prototype.judge; Bm.Belief.prototype.judge = function (...a) { const h0 = hu(), t0 = performance.now(), v = J.apply(this, a), t1 = performance.now(); TM.j.push((t1 - t0) * 1e3); TM.a.push(hu() - h0); return v; }; }
const TG = +(process.argv.find(x => x.startsWith('--twgap='))?.slice(8) ?? W.WHO.twGap), dk = w => { const d = { ...w, t, R: Rm(w), place: PLACE }, o = { ...W.WHO, twGap: TG }; return { d, k: W.decide(d, o, t), kb: W.kNo(d, t, o) }; };
const pos = x => ({ x: 640 + x, y: 360, size: 80, dist: 3 });
let SID = 0; const out = []; const LIGHTS = arg('light', 'all');
// --half=0|1: نص الروسترات بس (بالتبادل على أسامي الأشخاص مترتبة، كل الأنوار وعدد اللاعبين لنفس الشخص في نفس النص)، للتحقق برّه العينة
const HALF = process.argv.find(x => x.startsWith('--half='))?.slice(7), PEOPLE = [...new Set([...by.keys()].map(k => k.split('|')[0]))].sort(), inHalf = P => HALF == null || PEOPLE.indexOf(P) % 2 === +HALF;
for (const [key, L] of by) { if (!inHalf(key.split('|')[0])) continue;
  const [P, N, light] = key.split('|'); if (LIGHTS !== 'all' && light !== LIGHTS) continue; const full = L.filter(x => x.part === 'full'), parts = L.filter(x => x.part !== 'full'); if (!full.length || !parts.length) continue;
  // الداخل التاني: الشبيه لو موجود (ب)، وإلا لاعب تاني من نفس الروستر (أ)، عشان (أ) يتقاس بنفس التسلسل بالظبط
  const ids = Object.keys(full[0].w.R), T = ids.find(id => CLS(P, id)), Q = T ?? ids.find(id => id !== P && !full[0].w.R[id].includes('s') && by.has(`${id}|${N}|${light}`)), q = Q && by.get(`${Q}|${N}|${light}`), r = Rm(full[0].w), B = new Bm.Belief(); let now = 0;
  const see = list => { B.see(list, now); drain(); };
  // الضربة المعلّقة (WHO 5، who.again): بتتعاد بعد كل خطوة لحد 1200ms، ولو التتبع اتحسم تتحسب، وإلا «مش متأكد مين»
  const held = [], rec = (x, role, u, late = false, sid = ++SID) => out.push({ sid, q: x.q, part: x.part, light, N: +N, role, alike: !!T, st: u.status === 'enemy' ? 'hit' : u.status === 'pend' ? 'unsure' : u.status, id: u.id ?? null, why: u.why, late });
  const drain = (end = false) => { for (let i = held.length - 1; i >= 0; i--) { const h = held[i], u = B.judge({ ...h.q, now, L: h.L, Lb: h.Lb, base0: h.base0 }, Bm.BEL, false); const firm = u.status !== 'pend' && !(LATE && ON && u.why === 'bel'); if (firm || end || now - h.t0 >= Bm.BEL.hang) { held.splice(i, 1); rec(h.x, h.role, firm ? u : { status: 'pend' }, firm, h.sid); } } };
  const shot = (x, tid, role) => { ZN = zp(x.part); const t0 = TIME ? performance.now() : 0, { d, k, kb } = dk(x.w), q = { tid, d, k, ...kb && { kb }, old: { status: x.w.old, id: x.w.oid }, R: NOTW ? strip(Rm(x.w)) : Rm(x.w), place: PLACE, pan: () => ({ x: 0, y: 0 }), f: 1000, pos: pos(tid === 1 ? 0 : 200) }, u = B.judge({ ...q, now }), sid = ++SID; if (TIME) TM.s.push((performance.now() - t0) * 1e3); if (u.status === 'pend') held.push({ q, L: u.L, Lb: u.Lb, base0: u.base, t0: now, x, role, sid }); else rec(x, role, u, false, sid); };
  const shot0 = (x, tid, role, R0) => { const u = B.judge({ tid, d: null, k: null, old: { status: x.st === 'hit' ? 'enemy' : x.st, id: x.id }, R: R0, place: PLACE, now, pan: () => ({ x: 0, y: 0 }), f: 1000, pos: pos(tid === 1 ? 0 : 200) }, Bm.BEL, false);
    const run = (u, on) => { if ((u.why === 'keep' || u.why === 'mem') && u.status !== 'pend') return u; { const oth = Object.keys(R0).filter(j => j !== x.id && !R0[j].self), foes = oth.filter(j => !R0[j].ally && (ALLTW || twAlg(x.id, j))).length, n3 = oth.some(j => ALLTW || muZ(x.id, j, ZONE ? 'max' : 'all') >= Bm.BEL.alike.near); if (on && x.st === 'hit' && (PLACE !== 'private' || !Bm.BEL.alike.c3 ? foes >= 1 && !looked(x) : COIN === 'n3' ? n3 : (Object.keys(R0).filter(j => !R0[j].self && !R0[j].ally && !R0[j].down).length >= 2 || foes >= 1) && (COIN === 'c' || !looked(x) || COIN === 'b' && dark(x)))) return { status: 'pend', why: 'coin' }; }   // = who.coin (n3/foes من mu مباشرة: x.id ممكن مايكونش في R0، صف Q من روستر تاني؛ في التطبيق دايمًا في الروستر)
      return { status: x.st === 'hit' ? 'enemy' : x.st, id: x.id, why: 'old' }; };   // نفس who.recall: الذاكرة المعلّقة = حكم 0.8
    const v = run(u, ON), nm = v => /^(enemy|ally|down)$/.test(v.status) ? v.status + v.id : null;
    if (ON && u.base && nm(v) && nm(v) !== nm(run(u.base, false)) && !(Bm.BEL.alike.k0 === 'all' && /^(stranger|mirror)$/.test(u.base.status) && u.base.why === 'keep') && Bm.BEL.alike.only !== false) return rec(x, role, { status: 'pend', why: 'alike' });   // who.recall: alike بيقلّل بس
    rec(x, role, v); };
  const warm = (x, tid) => { ZN = 'all'; const { d, k, kb } = dk(x.w); B.judge({ tid, d, k, ...kb && { kb }, old: null, R: Rm(x.w), place: PLACE, now, pan: () => ({ x: 0, y: 0 }), f: 1000, pos: pos(tid === 1 ? 0 : 200) }); };
  // 1) P كامل، تسخين 3 مرات في ثانية (WHO.learn 400ms)
  for (let i = 0; i < 3; i++) { see([{ tid: 1, ...pos(0) }]); warm(full[i % full.length], 1); now += 400; }
  // 2) طلقات على أجزاء P على نفس التتبع
  for (const x of parts.slice(0, K)) { see([{ tid: 1, ...pos(0) }]); shot(x, 1, 'P'); now += 300; }
  for (const x of (by0.get(key) || []).slice(0, K)) { see([{ tid: 1, ...pos(0) }]); shot0(x, 1, 'P0', r); now += 300; }
  // 3) الشبيه Q دخل وP لسه باين
  if (q) { const qf = q.filter(x => x.part === 'full'), qp = q.filter(x => x.part !== 'full'); if (qf.length) {
    for (let i = 0; i < 3; i++) { see([{ tid: 1, ...pos(0) }, { tid: 2, ...pos(200) }]); warm(qf[i % qf.length], 2); now += 400; }
    for (const x of qp.slice(0, K)) { see([{ tid: 1, ...pos(0) }, { tid: 2, ...pos(200) }]); shot(x, 2, 'Q'); now += 300; }
    for (const x of (by0.get(`${Q}|${N}|${light}`) || []).slice(0, K)) { see([{ tid: 1, ...pos(0) }, { tid: 2, ...pos(200) }]); shot0(x, 2, 'Q0', r); now += 300; }
  } }
  now += Bm.BEL.hang; drain(true);
}
const pc = (a, b) => b ? (a / b * 100).toFixed(1) : '-';
if (TIME) { const st = (L, u) => { const S = [...L].sort((a, b) => a - b), m = S.reduce((x, y) => x + y, 0) / Math.max(1, S.length); return `متوسط ${m.toFixed(1)}${u} p95 ${(S[Math.floor(S.length * .95)] ?? 0).toFixed(1)}${u} (n ${S.length})`; };
  console.log(`الوقت alike=${ON}: judge ${st(TM.j, 'µs')}  الطلقة (decide+judge) ${st(TM.s, 'µs')}  تخصيص judge ${st(TM.a.map(x => Math.max(0, x) / 1024), 'KB')}`); }
console.log(`${arg('tag', 'h2-full')} alike=${ON} تسلسلات (خاص، صور ثابتة متركّبة، محاكاة على الماك)`);
for (const N of [3, 4]) for (const [name, f] of [['(أ) روستر لبسه مختلف', x => !x.alike], ['(ب) روستر فيه شبيه', x => x.alike], ['  منها: التاني داخل وصاحبه باين', x => x.role === 'Q'], ['  منها: من غير ألوان (أ)', x => !x.alike && /0$/.test(x.role)], ['  منها: من غير ألوان (ب)', x => x.alike && /0$/.test(x.role)]]) {
  const L = out.filter(x => x.N === N && f(x)), w = L.filter(x => x.st === 'hit' && x.id !== x.q).length, u = L.filter(x => x.st !== 'hit').length, ok = L.filter(x => x.st === 'hit' && x.id === x.q).length;
  // فترة 95% لـ«لاعب غلط»: bootstrap على الأشخاص (طلقات الشخص الواحد مش مستقلة)، 2000 مرة
  const G = new Map(); for (const x of L) { const a = G.get(x.q) || [0, 0]; a[1]++; if (x.st === 'hit' && x.id !== x.q) a[0]++; G.set(x.q, a); } const V = [...G.values()], rnd = (a => () => (a = a * 1664525 + 1013904223 >>> 0) / 4294967296)(7), B = [];
  for (let b = 0; b < (V.length ? 2000 : 0); b++) { let s = 0, m = 0; for (let i = 0; i < V.length; i++) { const v = V[Math.floor(rnd() * V.length)]; s += v[0]; m += v[1]; } B.push(m ? s / m * 100 : 0); } B.sort((a, b) => a - b);
  const ci = B.length ? ` [${B[Math.floor(B.length * .025)].toFixed(1)}-${B[Math.floor(B.length * .975)].toFixed(1)}]` : '';
  console.log(`${N} خاص ${name.padEnd(34)} طلقات ${String(L.length).padStart(4)}  صح ${pc(ok, L.length).padStart(5)}  لاعب غلط ${pc(w, L.length).padStart(5)}${ci}  مش متأكد ${pc(u, L.length).padStart(5)}  (اتحسمت بعد التعليق ${pc(L.filter(x => x.late).length, L.length)})`);
}
// --dump=ملف: كل الطلقات بالسبب (why) عشان نفهم الغلط جه منين
if (arg('dump')) (await import('fs')).writeFileSync(arg('dump'), JSON.stringify(out));
