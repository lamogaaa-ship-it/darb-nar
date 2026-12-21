// ميدان الضرب: صور ناس حقيقيين (COCO، محلية في tests/data) بحدود جسمهم المرسومة بالإيد، وطلقات وهمية عليهم وجنبهم.
// rec: بيحط الصور في كادر موبايل 1280×720، ويعدّيها على كشف اللعبة نفسه في المتصفح، ويسجّل نقط الهيكل الخام والطلقات المتعلّم عليها.
// rules: قواعد الحكم والهوية على عروسة من أرقام، من غير صور:  node tests/hit.mjs rules
//   node tests/hit.mjs rec [url] tests/data/coco/rec-04 [--from=0] [--to=40] [--base=/tests/data/coco/base-04] [--pages=2]
//   كل جزء ملف لوحده في الفولدر، واللي اتسجّل مابيتعادش. base: كود النسخة اللي بنسجّل بيها (فاضي = الحالي)
// cue: «اختبار العرّاف» (EYE_PLAN 12.7 خ1): نفس الناس ونفس الطلقات ونفس الكادرات، بس الكشف بياخد قصّات متقادة.
//   node tests/hit.mjs cue [url] tests/data/coco/cue-06 --from=0 --to=20 [--sides=1.7,2.3,3] [--rec=tests/data/coco/rec-04] [--set=tune] [--model=lite|full|det] [--good]
//   truth: 3 قصّات على صندوق الشخص الحقيقي. aim: 3 قصّات على نقطة الطلقة كأن الشخص على 3 و6 و12 متر، من غير أي معرفة بالحقيقة
// pixel / pixel-judge: ميدان الحكم بالبكسل (HIT_PLAN 6): الفئات الجديدة، وصف «0.8» (كود اللعبة) وصف «المقترح». التفاصيل في أول tests/hit-pixel.mjs. تجهيز الطلقات: tests/hit-data.py --pixel
// judge (الافتراضي): بيعيد التسجيل على الـDetector بتاع أي نسخة كود من غير متصفح.
//   node tests/hit.mjs [فولدر التسجيل] [--js=فولدر js لنسخة تانية] [--set=tune|test|all] [--gun=kaser] [--ads] [--auto] [--move=م/ث] [--mode=duel] [--name=0.4] [--out=ملف نتايج] [--gate]
//   --cue=base|truth|aim [--cuedir=tests/data/coco/cue-06] [--only]: نفس الحكم، والناس اللي القصّات المتقادة لقتهم بيتضافوا على الكشف العادي (only: لوحدهم. --merge=new: اللي الكشف العادي ماشافهوش بس، swap: القصّة بتاخد مكانه. --lazy=1,2,0: القصّات لما العادي مايلاقيش حد تحت العلامة بس، واحدة ورا واحدة بالترتيب ده). base: الكشف العادي على نفس الطلقات المتسجّلة بالظبط، وده «قبل»
//   --cue=game: كود اللعبة نفسه (js/eye/cue.js) على القصّات المتسجّلة. --ck='{"min":3}': تجربة أرقام CUE على tune. --alone: الخصم مش في الكادر خالص، فعمود «غريب» بس هو اللي ليه معنى
//   --place=private|public: EYE2.place مفتوح والغرفة من النوع ده (HIT_PLAN 4.1). فاضي = المفتاح مقفول، يعني 0.8
// صح: مركز الطلقة جوه الجسم أو الموبايل اللي في الإيد واتحسبت. غلط: المركز برّه بأكتر من نصف قطر السلاح واتحسبت. اللي بينهم سماح.
// حدود: صور ثابتة على الماك مش موبايل، والبصمة والضرب من نفس الصورة (بكاميرا ونور مختلفين بالكود)، فالهوية هنا أسهل من الحقيقة.
import { readFileSync, writeFileSync, existsSync, readdirSync, renameSync, mkdirSync } from 'fs';
import { pathToFileURL } from 'url';
import { resolve } from 'path';
if (process.argv[2] === 'rec' || process.argv[2] === 'cue') { await record(process.argv[2] === 'cue'); process.exit(0); }
if (process.argv[2] === 'rules') process.exit(await rules());
if (process.argv[2] === 'pixel') { await (await import('./hit-pixel.mjs')).record(process.argv.slice(3)); process.exit(0); }
if (process.argv[2] === 'game') { await (await import('./hit-game.mjs')).record(process.argv.slice(3)); process.exit(0); }
if (process.argv[2] === 'game-judge') process.exit((await import('./hit-game.mjs')).judge(process.argv.slice(3)));
if (process.argv[2] === 'pixel-judge') process.exit((await import('./hit-pixel.mjs')).judge(process.argv.slice(3)));
const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, flag = k => process.argv.includes('--' + k);
const dir = resolve(arg('js', new URL('../js', import.meta.url).pathname)), file = process.argv.slice(2).find(a => !a.startsWith('--')) || new URL('./data/coco/rec-04', import.meta.url).pathname;
const parts = f => !existsSync(f) ? [] : f.endsWith('.json') ? [f] : readdirSync(f).filter(x => x.endsWith('.json')).sort().map(x => f + '/' + x);
if (!parts(file).length) { console.log('SKIP مفيش تسجيل في tests/data/coco. شغّل: node tests/hit.mjs rec tests/data/coco/rec-04'); process.exit(0); }
const set = arg('set', 'tune'), { Core } = await import(pathToFileURL(dir + '/eye-core.js')), { Detector, average } = await import(pathToFileURL(dir + '/detect.js')), { focalOf, CW } = await import(pathToFileURL(dir + '/lens.js')), { WEAPONS } = await import('../js/weapons.js');
const { away } = flag('diag') ? await import(pathToFileURL(dir + '/eye/body.js')) : {};
const gun = WEAPONS.find(w => w.id === arg('gun', 'kaser')), ads = flag('ads'), RAD = (ads && gun.magnetAds) || gun.magnet || +arg('rad', .45), VW = 1280, VH = 720, F = focalOf(VW, VH), FR = 60, MODE = arg('mode', 'duel'), AUTO = flag('auto'), MOVE = +arg('move', 0);
// --k='{"rx":.3}': تجربة أرقام من غير تعديل الكود (على tune بس)
if (arg('k')) { const K = JSON.parse(arg('k')), L = [(await import(pathToFileURL(dir + '/eye/body.js'))).SHAPE, (await import(pathToFileURL(dir + '/eye/judge.js'))).RULES, (await import(pathToFileURL(dir + '/eye/who.js')).catch(() => ({}))).WHO || {}]; for (const k in K) { const o = L.find(o => k in o); if (!o) throw new Error('مفيش رقم اسمه ' + k); o[k] = K[k]; } }
const CUE = arg('cue'), ONLY = flag('only'), SIDE = +arg('side', 0), MERGE = arg('merge', 'all'), LAZY = arg('lazy')?.split(',').map(Number), USE = arg('crops', '0,1,2').split(',').map(Number), cues = {}; if (CUE) for (const f of parts(arg('cuedir', new URL('./data/coco/cue-06', import.meta.url).pathname))) for (const r of JSON.parse(readFileSync(f))) cues[r.id + '/' + r.n] = r.conds;
const GAME = CUE === 'game' ? await import(pathToFileURL(dir + '/eye/cue.js')) : null, ALONE = flag('alone'); if (GAME) Object.assign(GAME.CUE, JSON.parse(arg('ck', '{}')));
const PLACE = arg('place'); if (PLACE) (await import(pathToFileURL(dir + '/eye/flags.js'))).EYE2.place = true;
const all = parts(file).flatMap(f => JSON.parse(readFileSync(f))), R = all.filter(r => (set === 'all' || r.set === set) && (!CUE || cues[r.id + '/' + r.n]));
let T = 1e5; Object.defineProperty(globalThis, 'performance', { value: { now: () => T }, configurable: true });
// العشوائية مربوطة بالشخص والحالة ورقم الطلقة، مش سلسلة واحدة ماشية: فنفس الطلقة بتاخد نفس التشتيت ونفس «أنا» ونفس الناس في كل إعداد وكل نداء، ومفيش طلقة بتغيّر اللي بعدها
let seed = 0; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, fix = (...k) => { seed = 2166136261; for (const v of k) seed = Math.imul(seed ^ v, 16777619) ^ seed >>> 13; }; Math.random = rnd;

const NEED = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
// ناس القصّة متسجّلين ببكسل الكادر، فبيتحوّلوا لمساحة القصّة الأساسية عشان الحكم يبقى واحد
const led = (L, m, dx = 0) => (L || []).flatMap((c, k) => USE.includes(k) ? c : []).map(q => { const p = Array.from({ length: 33 }, () => ({ x: 0, y: 0, s: 0 })); NEED.forEach((j, n) => p[j] = { x: (q.p[n * 3] + dx - m.sx) / m.k, y: (q.p[n * 3 + 1] - m.sy) / m.k, s: q.p[n * 3 + 2] }); const o = Core.prototype.shape.call({}, p, m); if (o) o.sig = q.sig; return o; }).filter(Boolean);
const twin = (a, b) => { const r = a.torso / b.torso; return r > .5 && r < 2 && Math.hypot((a.sh.x + a.hip.x - b.sh.x - b.hip.x) / 2, (a.sh.y + a.hip.y - b.sh.y - b.hip.y) / 2) < Math.max(a.torso, b.torso) * .5; };
const people = (f, m, dx = 0) => f.p.map((l, i) => { const p = []; for (let j = 0; j < 33; j++) p.push({ x: l[j * 3] + dx / m.k, y: l[j * 3 + 1], s: l[j * 3 + 2] }); const o = Core.prototype.shape.call({}, p, m); if (o) o.sig = f.g.find(g => g.i === i)?.sig || { up: null, mid: null, low: null }; return o; }).filter(Boolean);
const mapOf = f => ({ ...f.m, vw: VW, vh: VH }), px = (f, X, Y) => [X * f.t[0] + f.t[1], Y * f.t[0] + f.t[2]];
// الهيكل ده بتاع الشخص الحقيقي ده ولا لأ: نص الجذع قريب، والمقاس معقول
const same = (o, f, t, dx = 0) => { let [x, y] = px(f, (t.S[0] + t.H[0]) / 2, (t.S[1] + t.H[1]) / 2), k = f.m.k; x += dx; const ox = f.m.sx + (o.sh.x + o.hip.x) / 2 * k, oy = f.m.sy + (o.sh.y + o.hip.y) / 2 * k, TT = t.T * f.t[0], r = o.torso * k / TT; return Math.hypot(ox - x, oy - y) < TT * .5 && r > .5 && r < 2; };
const sigOf = r => { const of = L => L.map(f => people(f, mapOf(f)).find(o => same(o, f, r.truth))?.sig).filter(s => s?.up); let g = of(r.enroll); if (g.length < 2) g = of(r.conds.filter(c => !c.phone && c.light === 'normal').flatMap(c => c.rec)); return g.length >= 2 ? average(g) : null; }; // ماتشافش في التصوير: من أي لقطة عادية، زي ما اللاعب بيعيد التصوير
for (const r of all) r.sig = sigOf(r);

// الشخص اللي بنضرب عليه: الخصم في الدويل، وواحد من تلاتة في الكل ضد الكل، وفي الفرق نص المرات زميلي. «أنا» شخص تاني من المجموعة
const pool = all.filter(r => r.sig && (set === 'all' || r.set === set)), one = ban => { let q; do q = pool[Math.floor(rnd() * pool.length)]; while (ban.includes(q)); return q; };
function run(r, c, ci) {
  const cue = cues[r.id + '/' + r.n]?.[ci]; if (CUE && (cue?.dist !== c.dist || cue.light !== c.light || cue.phone !== c.phone)) throw new Error('تسجيل القصّات مش لنفس الحالة ' + r.id);
  fix(r.id, r.n, ci, -1); const det = new Detector({ videoWidth: VW, videoHeight: VH }), me = one([r]), ally = MODE === 'teams' && rnd() < .5, more = MODE === 'duel' ? [] : [one([r, me]), one([r, me])]; det.mode = MODE; det.me = { sig: me.sig };
  det.roster = [{ id: 'foe', name: 'foe', sig: r.sig, ally }, ...more.map((q, i) => ({ id: 'm' + i, name: 'm' + i, sig: q.sig, ally: MODE === 'teams' && !ally && i === 0 }))];
  if (PLACE) det.room = () => ({ place: PLACE, down: [] });
  if (GAME) det.cue = new GAME.Cue(det); const seeing = (f, dx) => people(f, mapOf(f), dx).filter(o => !ALONE || !same(o, f, r.truth, dx));
  const at = [], res = [], V = MOVE * F / c.dist / 1000 * (rnd() < .5 ? -1 : 1); let aim = null, cur = 0; const t0 = T += 5000; // V: سرعة الهدف بالعرض، بكسل في المللي
  det.drift = t => { let i = 0; while (i < cur && at[i] < t - .01) i++; const f = c.rec[i], [x, y] = aim ? px(f, aim[0], aim[1]) : px(f, c.at[0], c.at[1]); return { x: (x + (aim ? V * (T - t0) : 0) - VW / 2) / F, y: -(y - VH / 2) / F, z: -1 }; };
  c.rec.forEach((f, i) => {
    at[i] = t0 + i * FR; cur = i; T = at[i] + 45; aim = null; det.take(seeing(f, V * i * FR), mapOf(f), at[i], 45); if (i < c.rec.length - 3) return; T = at[i] + 70;
    const found = [i - 1, i].some(q => people(c.rec[q], mapOf(c.rec[q])).some(o => same(o, c.rec[q], r.truth)));
    c.shots.forEach((s, n) => {
      if (n % 3 !== i % 3 || CUE && !cue.aim[n] || ALONE && s[0] !== 'other') return; aim = [s[1], s[2]];
      // 0.4: إزاحة عشوائية حتى في أول طلقة. الجديد بيصفّرها لوحده لما first تبقى true
      const base = [det.people, det.tracks], sides = CUE === 'truth' ? cue.truth[i - c.rec.length + 3] : CUE === 'aim' ? cue.aim[n][SIDE] : null; let o, h, led1 = false, used = 0, stage = '';
      const shot = extra => {
        if (CUE) { const uniq = MERGE === 'all' ? extra : extra.filter((o, i) => !extra.slice(0, i).some(q => twin(q, o))); det.people = ONLY ? uniq : MERGE === 'new' ? [...base[0], ...uniq.filter(o => !base[0].some(q => twin(q, o)))] : MERGE === 'swap' ? [...base[0].filter(q => !uniq.some(o => twin(q, o))), ...uniq] : [...base[0], ...uniq]; det.tracks = [...base[1], ...extra.flatMap(o => { const t = base[1].find(t => twin(t.o, o)); return t ? [{ ...t, o }] : []; })]; }
        fix(r.id, r.n, ci, n); const h = det.shoot(gun, gun.spread * (ads ? .45 : 1), { first: !AUTO, ads }); [det.people, det.tracks] = base; return h;
      }, mine = L => L.some(o => same(o, f, r.truth, V * i * FR)), geo = h => h && (h.result ? h.result === 'hit' : true);
      // lazy: الكشف العادي الأول. مالقاش حد تحت العلامة؟ قصّة ورا قصّة بالترتيب المكتوب لحد ما واحدة تلاقي. used = كام كشف زيادة
      // game: نفس اللي بيحصل في js/eye/cue.js: قصّة ورا قصّة حوالين العلامة، والحكم من judge نفسها
      if (GAME) {
        h = shot([]); const b = det.cue.off(det.at), snap = det.cue.snap(), got = [], src = { 3: 0, 6: 1, 12: 2 };
        stage = det.look() ? h ? 'عادي: هوية' : 'عادي: التشتيت' : 'مفيش حد في القصّات'; if (!det.look()) for (const d of GAME.CUE.at) {
          const m = GAME.cut(d, VW, VH); used++; for (const q of cue.aim[n][SIDE][src[d]]) { const p = Array.from({ length: 33 }, () => ({ x: 0, y: 0, s: 0 })); NEED.forEach((j, z) => p[j] = { x: (q.p[z * 3] + V * i * FR - b.x - m.sx) / m.k, y: (q.p[z * 3 + 1] - b.y - m.sy) / m.k, s: q.p[z * 3 + 2] }); const o = Core.prototype.shape.call({}, p, m); if (o) { o.sig = q.sig; got.push(o); } }
          fix(r.id, r.n, ci, n); h = det.cue.judge(got, snap, gun, gun.spread * (ads ? .45 : 1)); if (h) { stage = h.miss ? 'قصّة: التشتيت' : 'قصّة: هوية'; if (h.miss) h = null; break; }
        }
        if (stage === 'مفيش حد في القصّات' && got.length) stage = got.some(o => !snap.on.some(t => GAME.twin(t, GAME.place(o)))) ? 'قصّة: شخص جنب العلامة' : 'قصّة: الكشف العادي شايفه بس العلامة برّه شكله';
        const [X, Y] = px(f, (r.truth.S[0] + r.truth.H[0]) / 2, (r.truth.S[1] + r.truth.H[1]) / 2), size = r.truth.T * f.t[0]; led1 = got.some(o => { const p = GAME.place(o), z = p.size / size; return z > .5 && z < 2 && Math.hypot(p.x + b.x - X - V * i * FR, p.y + b.y - Y) < size * .5; });
      } else if (LAZY && sides) { h = shot([]); const got = []; for (const k of LAZY) { if (geo(h)) break; used++; got.push(...led(sides.map((q, j) => j === k ? q : []), det.map, V * i * FR)); h = shot(got); } led1 = mine(got); }
      else { const extra = sides ? led(sides, det.map, V * i * FR) : []; led1 = mine(extra); h = shot(extra); used = sides ? USE.length : 0; }
      if (h && h.result) o = { hit: h.result === 'hit' && !!h.who, id: h.who?.id, geo: h.result === 'hit', near: h.result === 'near', zone: h.zone, part: h.part, why: h.why || h.status }; else o = { hit: !!h?.who, id: h?.who?.id, geo: !!h, near: false, zone: h?.zone, cue: !!h?.cue, why: h ? h.status : 'none' };
      if (flag('diag') && found) { const q = det.people.find(o => same(o, f, r.truth, V * i * FR)); if (q?.ev) { const [x, y] = px(f, s[1], s[2]), X = (x - f.m.sx) / f.m.k, Y = (y - f.m.sy) / f.m.k, d = q.ev.map(e => [away(e, X, Y), e]).sort((a, b) => a[0] - b[0])[0]; o.gapU = d[0] / q.u; o.gapDeg = Math.atan(d[0] * f.m.k / F) * 57.3; o.by = d[1].zone + ':' + d[1].part; } }
      res.push({ k: s[0], dist: c.dist, light: c.light, phone: c.phone, front: r.front, held: r.held, want: s[4], deg: s[3], found: (!ONLY && found) || led1, used, ally, id0: r.id + '/' + r.n, stage, ...o });
    });
  });
  return res;
}
const all2 = []; for (const r of R) r.conds.forEach((c, ci) => all2.push(...run(r, c, ci)));

if (flag('diag')) { // الضايع من اللي الهيكل شايفهم: جنب أنهي جزء وبكام، والغلط جاي من أنهي جزء
  const T1 = (L, k) => { const c = {}; for (const s of L) (c[k(s)] ||= []).push(s.gapU); return Object.entries(c).sort((a, b) => b[1].length - a[1].length).slice(0, 14).map(([k, v]) => `   ${k.padEnd(30)} ${String(v.length).padStart(5)}  بُعد u: ${[.25, .5, .75].map(q => v.sort((a, b) => a - b)[v.length * q | 0].toFixed(2)).join(' ')}`).join('\n'); }, in1 = all2.filter(s => s.gapU !== undefined);
  for (const ph of [0, 1]) { const L = in1.filter(s => s.phone === ph), good = L.filter(s => ['head', 'body', 'limb', 'any', 'phone'].includes(s.k)), bad = L.filter(s => s.k === 'ring' && s.deg > RAD); console.log(`\n${ph ? 'موبايل' : 'عادي'}: ضايع ${good.filter(s => !s.geo).length} من ${good.length}\n` + T1(good.filter(s => !s.geo), s => `${s.k}/${s.want} ← ${s.by}`)); console.log(`  غلط ${bad.filter(s => s.geo).length} من ${bad.length}\n` + T1(bad.filter(s => s.geo), s => s.by)); }
}
const pc = (a, b) => b ? +(a / b * 100).toFixed(1) : null, on = new Set(['head', 'body', 'limb', 'any', 'phone']);
function sum(M) {
  const L = M.filter(s => !s.ally), own = M.filter(s => s.ally && on.has(s.k));
  const good = L.filter(s => on.has(s.k)), wrong = L.filter(s => (s.k === 'ring' && s.deg > RAD) || s.k === 'far'), ring = wrong.filter(s => s.k === 'ring'), z = good.filter(s => s.want && s.geo), lost = good.filter(s => !s.hit), by = L.filter(s => s.k === 'other'), g = k => { const a = good.filter(s => s.k === k); return pc(a.filter(s => s.hit).length, a.length); };
  const wantOk = s => s.zone === s.want;
  return { shots: good.length, right: pc(good.filter(s => s.hit && s.id === 'foe').length, good.length), swap: pc(good.filter(s => s.hit && s.id !== 'foe').length, good.length), mate: pc(own.filter(s => s.hit).length, own.length), geo: pc(good.filter(s => s.geo).length, good.length), head: g('head'), body: g('body'), limb: g('limb'), any: g('any'), phone: g('phone'), wrong: pc(wrong.filter(s => s.hit).length, wrong.length), wrongGeo: pc(wrong.filter(s => s.geo).length, wrong.length), wrong1: pc(wrong.filter(s => s.hit && (s.k === 'far' || s.deg >= 1)).length, wrong.filter(s => s.k === 'far' || s.deg >= 1).length), wrongA: pc(wrong.filter(s => s.hit && s.k === 'ring' && s.deg < 1).length, wrong.filter(s => s.k === 'ring' && s.deg < 1).length), ring: pc(ring.filter(s => s.geo).length, ring.length), ringNear: pc(ring.filter(s => s.near).length, ring.length), zone: pc(z.filter(wantOk).length, z.length), headZone: (a => pc(a.filter(wantOk).length, a.length))(z.filter(s => s.want === 'head')), headFalse: (a => pc(a.filter(s => s.zone === 'head').length, a.length))(z.filter(s => s.want !== 'head')), bystander: pc(by.filter(s => s.hit).length, by.length),
    miss: pc(good.filter(s => !s.found && !s.geo).length, good.length), lost: pc(lost.length, good.length), lostDetect: pc(lost.filter(s => !s.found && !s.geo).length, lost.length), lostShape: pc(lost.filter(s => s.found && !s.geo).length, lost.length), lostWho: pc(lost.filter(s => s.geo).length, lost.length), seen: pc(good.filter(s => s.found).length, good.length) };
}
const rows = { 'الكل عادي': s => !s.phone, 'موبايل قدام الوش': s => s.phone, 'نفس الناس من غيره': s => !s.phone && s.front, '3م': s => !s.phone && s.dist === 3, '6م': s => !s.phone && s.dist === 6 && s.light === 'normal', '11م': s => !s.phone && s.dist === 11, '6م ضلمة': s => !s.phone && s.light === 'dark', '3م موبايل': s => s.phone && s.dist === 3, '6م موبايل': s => s.phone && s.dist === 6 && s.light === 'normal', '11م موبايل': s => s.phone && s.dist === 11, '6م ضلمة موبايل': s => s.phone && s.light === 'dark', 'ماسك موبايل حقيقي': s => !s.phone && s.held };
const out = {}; for (const k in rows) out[k] = sum(all2.filter(rows[k]));
const p = (v, n = 6) => String(v ?? '-').padStart(n); console.log(`${arg('name', 'الكود الحالي')} · ${set} · ${MODE} · ${gun.name}${ads ? ' بالسكوب' : ''}${AUTO ? ' ضرب مستمر' : ''}${MOVE ? ` هدف ${MOVE}م/ث` : ''} ${RAD}° · أشخاص ${R.length} · طلقات ${all2.length}`);
console.log('حالة'.padEnd(20), ['صح', 'شكل', 'راس', 'جسم', 'طرف', 'أي', 'موبايل', 'غلط', 'حلقة', 'قريبة', 'منطقة', 'راس=راس', 'راس غلط', 'غريب', '|كشف', 'حكم', 'هوية', 'شايفه', 'لغيره', 'زميل', '|ضايع كشف'].map(s => s.padStart(7)).join(''));
for (const k in out) { const o = out[k]; console.log(k.padEnd(20), [o.right, o.geo, o.head, o.body, o.limb, o.any, o.phone, o.wrong, o.ring, o.ringNear, o.zone, o.headZone, o.headFalse, o.bystander, o.lostDetect, o.lostShape, o.lostWho, o.seen, o.swap, o.mate, o.miss].map(v => p(v, 7)).join('')); }
if (CUE) { const m = L => +(L.reduce((s, q) => s + q.used, 0) / (L.length || 1)).toFixed(2), g = all2.filter(s => on.has(s.k)), w = all2.filter(s => !on.has(s.k)); console.log(`كشوف زيادة لكل طلقة: على حد ${m(g)} · في الهوا أو على غيره ${m(w)}`); }
if (GAME) for (const ph of [0, 1]) { const L = all2.filter(s => on.has(s.k) && !s.ally && s.phone === ph), T = {}; for (const s of L) if (!s.hit) T[s.stage] = (T[s.stage] || 0) + 1; console.log(`الضايع بعد القصّات، ${ph ? 'موبايل' : 'عادي'} (% من ${L.length}): ` + Object.entries(T).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pc(v, L.length)}`).join(' · ')); }
if (arg('out')) { const f = arg('out'), db = existsSync(f) ? JSON.parse(readFileSync(f)) : {}; db[`${arg('name', 'now')} ${set} ${gun.id}${ads ? ' ads' : ''}${AUTO ? ' auto' : ''}${MOVE ? ' move' + MOVE : ''}${MODE === 'duel' ? '' : ' ' + MODE}`] = out; writeFileSync(f, JSON.stringify(db, null, 1) + '\n'); }
if (arg('dump')) writeFileSync(arg('dump'), JSON.stringify(all2.map(s => [s.id0, s.k, s.dist, s.light, s.phone, +!!s.found, +!!s.geo, +!!s.hit, +s.deg || 0]))); // كل طلقة لوحدها، لتحليل الأسباب
// بوابة الرجوع لورا: أقل من آخر رقم متسجّل بهامش بسيط = فشل
if (flag('gate')) { const a = out['الكل عادي'], b = out['موبايل قدام الوش'], G = [['صح عادي', a.right >= +arg('min', 0)], ['غلط', Math.max(a.wrong, b.wrong) <= +arg('max', 100)]]; for (const [n, ok] of G) console.log(ok ? 'OK  ' : 'FAIL', n); process.exit(G.every(g => g[1]) ? 0 : 1); }

// ---------- rec: التسجيل في المتصفح ----------
async function record(cueing) {
  const a = process.argv.slice(3), url = a.find(x => x.startsWith('http')) || 'http://127.0.0.1:8080', dir = a.find(x => !x.startsWith('http') && !x.startsWith('--')), opt = (k, d) => +(a.find(x => x.startsWith(`--${k}=`))?.split('=')[1] ?? d), from = opt('from', 0), to = opt('to', 1e9), pages = opt('pages', 2), base = a.find(x => x.startsWith('--base='))?.slice(7) ?? '', file = `${dir}/${String(from).padStart(3, '0')}.json`;
  if (existsSync(file)) { console.log('موجود', file); return; } mkdirSync(dir, { recursive: true });
  const str = (k, d) => a.find(x => x.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, cue = cueing && { sides: str('sides', '2.3').split(',').map(Number), model: str('model', 'lite'), score: opt('score', .3), good: a.includes('--good'), truth: !a.includes('--notruth') };
  // المتقادة بتاخد الناس والطلقات ومكان الكادر من التسجيل الأساسي نفسه، فالمقارنة شخص بشخص وطلقة بطلقة
  const recDir = str('rec', 'tests/data/coco/rec-04'), todo = cue && readdirSync(recDir).filter(x => x.endsWith('.json')).sort().flatMap(f => JSON.parse(readFileSync(recDir + '/' + f))).filter(r => str('set', 'all') === 'all' || r.set === str('set')).slice(from, to).map(r => ({ id: r.id, n: r.n, conds: r.conds.map(c => ({ phone: c.phone, light: c.light, dist: c.dist, shots: c.shots, t: c.rec.slice(-3).map(f => f.t), i0: c.rec.length - 3 })) }));
  const { open } = await import('./lib.mjs'), { b, c } = await open('chromium', { w: 800, h: 800 }), t0 = Date.now();
  const shard = async i => {
    const p = await c.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => /^#/.test(m.text()) && console.log(i, m.text(), ((Date.now() - t0) / 1000).toFixed(0) + 's')); await p.goto(url + '/css/style.css');
    return p.evaluate(async ({ i, pages, from, to, base, cue, todo }) => {
      const { Core } = await import(base + '/js/eye-core.js'), { Detector } = await import(base + '/js/detect.js'), { focalOf } = await import(base + '/js/lens.js');
      const cases = (await (await fetch('/tests/data/coco/cases.json')).json()).slice(from, to).filter((_, n) => n % pages === i);
      const VW = 1280, VH = 720, F = focalOf(VW, VH), DEG = Math.PI / 180, FRAMES = 8;
      let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, r1 = () => rnd() * 2 - 1;
      const canvas = (w, h, o) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', o)]; };
      const [V, x] = canvas(VW, VH); V.videoWidth = VW; V.videoHeight = VH;
      // حبوب الحساس: بلاطة عشوائية بتتجمع وبعدها المتوسط بيتطرح، فالصورة مابتفتّحش
      const [N, nx] = canvas(512, 512), nd = nx.createImageData(512, 512); for (let k = 0; k < nd.data.length; k += 4) { for (let c = 0; c < 3; c++) nd.data[k + c] = 128 + (rnd() + rnd() - 1) * 127; nd.data[k + 3] = 255; } nx.putImageData(nd, 0, 0);
      const LIGHT = { normal: { g: 1, cast: [1, 1, 1], n: .03 }, dark: { g: .17, cast: [1.1, 1, .8], n: .12 }, other: { g: .85, cast: [1.07, 1, .88], n: .05 } }; // other: كاميرا موبايل تاني، للي صوّر اللبس
      const core = new Core(); await core.load('GPU');
      // بدائل الموديل (cue بس): full = هيكل أكبر، det = كاشف أشخاص عام وبعده الهيكل الصغير على كل شخص. ملفات محلية للقياس، مش في اللعبة
      let finder = null; if (cue && cue.model !== 'lite') { const { FilesetResolver, PoseLandmarker, ObjectDetector } = await import(base + '/vendor/mediapipe/vision_bundle.mjs'), files = await FilesetResolver.forVisionTasks(base + '/vendor/mediapipe'), at = '/tests/data/coco/models/'; if (cue.model === 'full') core.lm = await PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: at + 'pose_landmarker_full.task', delegate: 'GPU' }, runningMode: 'IMAGE', numPoses: 3, minPoseDetectionConfidence: .45, minPosePresenceConfidence: .45 }); else finder = await ObjectDetector.createFromOptions(files, { baseOptions: { modelAssetPath: at + 'det/efficientdet_lite0.tflite', delegate: 'GPU' }, runningMode: 'IMAGE', scoreThreshold: cue.score, maxResults: 4, categoryAllowlist: ['person'] }); }
      const lm = core.lm; let raw = null; core.lm = { detect: c => raw = lm.detect(c) };
      const rd = v => +v.toFixed(2), P3 = (k, j) => ({ x: k[j * 3], y: k[j * 3 + 1], v: k[j * 3 + 2] }), mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
      const segD = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t); };

      function body(q) { // هندسة الشخص من نقط COCO المتعلّمة بالإيد
        const k = q.k, S = mid(P3(k, 5), P3(k, 6)), H = mid(P3(k, 11), P3(k, 12)), T = D(S, H), w = D(P3(k, 5), P3(k, 6)), u = Math.max(w, .62 * T), up = { x: (S.x - H.x) / T, y: (S.y - H.y) / T }, face = [0, 1, 2, 3, 4].map(j => P3(k, j)).filter(p => p.v > 0);
        const seen = [0, 1, 2].every(j => P3(k, j).v === 2); // الوش باين: الأنف والعينين
        const C = face.length ? { x: face.reduce((s, p) => s + p.x, 0) / face.length, y: face.reduce((s, p) => s + p.y, 0) / face.length } : null;
        return { S, H, T, w, u, up, C, seen, k };
      }
      function zoneOf(g, p) { // المنطقة الحقيقية لبكسل جوه الجسم. null = مش متأكدين، فبتتحسب إصابة بس مش منطقة
        const dx = p.x - g.S.x, dy = p.y - g.S.y, al = dx * g.up.x + dy * g.up.y, la = Math.abs(dx * -g.up.y + dy * g.up.x), bones = [[7, 9], [8, 10], [5, 7], [6, 8], [11, 13], [12, 14], [13, 15], [14, 16]].filter(([a, b]) => g.k[a * 3 + 2] && g.k[b * 3 + 2]).map(([a, b]) => segD(p, P3(g.k, a), P3(g.k, b))), limb = Math.min(9e9, ...bones);
        if (g.C && al > .24 * g.u && D(p, g.C) < .42 * g.u && limb > .12 * g.u) return 'head';
        const t = -al / g.T; if (t > .06 && t < .94 && la < g.w * .42 && limb > .12 * g.u) return 'body';
        if (limb < .1 * g.u && (t < -.05 || t > 1.08 || la > g.w * .62)) return 'limb'; return null;
      }
      // بُعد كل بكسل عن أقرب جسم (chamfer 3-4)
      function field(m, W, H) { const d = new Float32Array(W * H).fill(1e6), R2 = Math.SQRT2; for (let j = 0; j < d.length; j++) if (m[j]) d[j] = 0; const g = (j, v) => { if (v < d[j]) d[j] = v; };
        for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) { const j = y * W + X; if (X) g(j, d[j - 1] + 1); if (y) { g(j, d[j - W] + 1); if (X) g(j, d[j - W - 1] + R2); if (X < W - 1) g(j, d[j - W + 1] + R2); } }
        for (let y = H - 1; y >= 0; y--) for (let X = W - 1; X >= 0; X--) { const j = y * W + X; if (X < W - 1) g(j, d[j + 1] + 1); if (y < H - 1) { g(j, d[j + W] + 1); if (X) g(j, d[j + W - 1] + R2); if (X < W - 1) g(j, d[j + W + 1] + R2); } } return d; }
      // موبايل بالعرض قدام الوش ومعاه كفّين، زي ما اللاعب بيكون وهو بينشّن (EYE_PLAN 7.2)
      function phoneOf(g) { const c = g.C, l = P3(g.k, 5), r = P3(g.k, 6), an = Math.atan2(l.y - r.y, l.x - r.x), W = .46 * g.u; return { c, an: Math.abs(an) > Math.PI / 2 ? an - Math.PI : an, W, H: W * .5, pw: .15 * g.u, ph: .2 * g.u }; }
      function drawPhone(x, f, skin, flat) {
        x.save(); x.translate(f.c.x, f.c.y); x.rotate(f.an); const fill = c => { x.fillStyle = flat || c; }, dot = (c, a, b, p, q) => { fill(c); x.beginPath(); x.ellipse(a, b, p, q, 0, 0, 7); x.fill(); };
        for (const s of [-1, 1]) dot(skin, s * f.W * .52, f.H * .16, f.pw / 2, f.ph / 2);
        fill('#16181b'); x.beginPath(); x.roundRect(-f.W / 2, -f.H / 2, f.W, f.H, f.H * .14); x.fill(); if (!flat) for (const o of [-.34, -.14]) dot('#2c3036', f.W * .4, f.H * o, f.H * .08, f.H * .08);
        for (const s of [-1, 1]) for (let j = 0; j < 3; j++) dot(skin, s * f.W * .44, f.H * (-.2 + j * .25), f.W * .085, f.H * .1); x.restore();
      }
      const imgs = async o => { const im = await createImageBitmap(await (await fetch(`/tests/data/coco/img/${o.file}`)).blob()), lb = await createImageBitmap(await (await fetch(`/tests/data/coco/lab/${String(o.id).padStart(12, '0')}.png`)).blob()), [, lx] = canvas(o.w, o.h, { willReadFrequently: true }); lx.drawImage(lb, 0, 0); const d = lx.getImageData(0, 0, o.w, o.h).data, lab = new Uint8Array(o.w * o.h); for (let j = 0; j < lab.length; j++) lab[j] = d[j * 4]; const [, ix] = canvas(o.w, o.h, { willReadFrequently: true }); ix.drawImage(im, 0, 0); return { im, lab, px: ix.getImageData(0, 0, o.w, o.h).data }; };

      function paint(im, t, L, ph, skin) {
        x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.fillStyle = '#808080'; x.fillRect(0, 0, VW, VH); x.setTransform(t.s, 0, 0, t.s, t.x, t.y); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0); if (ph) drawPhone(x, ph, skin); x.setTransform(1, 0, 0, 1, 0, 0);
        const m = L.cast.map(c => Math.round(255 * Math.min(1, Math.pow(L.g * c, 1 / 2.2)))); if (m.some(v => v < 255)) { x.globalCompositeOperation = 'multiply'; x.fillStyle = `rgb(${m})`; x.fillRect(0, 0, VW, VH); }
        const off = [rnd() * 512 | 0, rnd() * 512 | 0]; x.globalCompositeOperation = 'lighter'; x.globalAlpha = L.n; for (let a = -off[0]; a < VW; a += 512) for (let b = -off[1]; b < VH; b += 512) x.drawImage(N, a, b); x.globalAlpha = 1;
        const v = Math.round(128 * L.n); x.globalCompositeOperation = 'difference'; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(0, 0, VW, VH); x.globalCompositeOperation = 'source-over';
      }
      async function watch(im, at, s, L, ph, skin, n) { // n لقطة ورا بعض بهزة إيد صغيرة، والقصّة بتقرّب لوحدها زي اللعبة
        const det = new Detector(V), rec = [], take = det.take.bind(det); let j = { x: 0, y: 0 }, t; det.core = core; det.info = { ok: true };
        det.take = (pp, m, sh, ms) => { rec.push({ t: [rd(t.s * 1000) / 1000, rd(t.x), rd(t.y)].map((v, q) => q ? v : +t.s.toFixed(5)), m: { sx: m.sx, sy: m.sy, w: m.w, h: m.h, k: m.k, H: m.H }, luma: rd(core.luma || 0), p: raw.landmarks.map(l => l.flatMap(p => [rd(p.x * 256), rd(p.y * m.H), rd(p.visibility ?? 1)])), g: pp.map(o => ({ i: raw.landmarks.findIndex(l => Math.abs(l[11].x * 256 - o.p[11].x) < 1e-3), sig: o.sig })) }); take(pp, m, sh, ms); };
        for (let f = 0; f < n; f++) { j = { x: j.x * .6 + r1() * 3, y: j.y * .6 + r1() * 3 }; const z = s * (1 + r1() * .006); t = { s: z, x: VW / 2 - at.x * z + j.x, y: VH / 2 - at.y * z + j.y }; paint(im, t, L, ph, skin); det.last = -1e9; await det.step(performance.now()); }
        return rec;
      }
      const out = []; let done = 0;
      // ---------- cue: نفس الكادر، والكاشف بيتقال له يبص فين ----------
      if (cue) {
        const byId = Object.fromEntries((await (await fetch('/tests/data/coco/cases.json')).json()).map(o => [o.id, o])), NEED = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28], r3 = v => +v.toFixed(3); let last = null;
        // قصّة مربعة بضلع side بكسل حوالين نقطة، مزنوقة جوه الكادر
        const cut = (cx, cy, side) => { const w = Math.min(side, VH), sx = Math.max(0, Math.min(VW - w, cx - w / 2)), sy = Math.max(0, Math.min(VH - w, cy - w / 2)); return { sx, sy, w, h: w, k: w / 256, H: 256, vw: VW, vh: VH }; };
        const one = m => { core.fit(256); core.x.drawImage(V, m.sx, m.sy, m.w, m.h, 0, 0, 256, 256); return core.run(core.c, m).people; };
        // det: الأشخاص من القصّة بعد نفس التفتيح، وكل واحد بياخد قصّة هيكل لوحده (أكبر ضلع ×1.25)
        const [E, ex] = canvas(320, 320, { willReadFrequently: true }), look = m => {
          if (!finder) return one(m).map(o => [o, m]); ex.drawImage(V, m.sx, m.sy, m.w, m.h, 0, 0, 320, 320); core.px = ex.getImageData(0, 0, 320, 320).data; const [c0, x0] = [core.c, core.x]; core.c = E; core.x = ex; core.lift(320); core.c = c0; core.x = x0;
          return finder.detect(E).detections.slice(0, 3).flatMap(({ boundingBox: b }) => { const z = m.w / 320, q = cut(m.sx + (b.originX + b.width / 2) * z, m.sy + (b.originY + b.height / 2) * z, Math.max(b.width, b.height) * z * 1.25), L = one(q); return L.map(o => [o, q]); });
        };
        const pack = (o, m) => ({ p: NEED.flatMap(j => [rd(m.sx + o.p[j].x * m.k), rd(m.sy + o.p[j].y * m.k), rd(o.p[j].s)]), sig: Object.fromEntries(Object.entries(o.sig).map(([k, v]) => [k, v && JSON.parse(JSON.stringify(v), (_, x) => typeof x === 'number' ? r3(x) : x)])) });
        for (const r of todo) {
          const o = byId[r.id], q = o.people.find(p => p.n === r.n), g = body(q); if (last?.id !== r.id) { last?.im.close(); last = { id: r.id, ...await imgs(o) }; } const { im, lab, px } = last, W = o.w, H = o.h, si = [0, 0, 0]; let skin = '#c99270'; seed = r.id * 31 + r.n + 7; for (let z = 0; z < 5; z++) rnd();
          if (g.C) { let n = 0; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const X = Math.round(g.C.x + a * g.u * .03), Y = Math.round(g.C.y + b * g.u * .03), j = Y * W + X; if (X < 0 || Y < 0 || X >= W || Y >= H || lab[j] !== q.n) continue; n++; for (let c = 0; c < 3; c++) si[c] += px[j * 4 + c]; } if (n > 6) skin = `rgb(${si.map(v => Math.round(v / n))})`; }
          const ph = g.seen ? phoneOf(g) : null, conds = [];
          for (const c of r.conds) {
            const truth = [], aim = c.shots.map(() => null), seq = {};
            // كل طلقات الصح، ونص الحلقة، واتنين بعيد واتنين على غيره: نص وقت التسجيل. والقصّة بتتقرّب لشبكة (جزء من 12 من ضلعها) فالطلقات اللي جنب بعض بتاخد نفس الكشف
            const take = c.shots.map(h => { const q = seq[h[0]] = (seq[h[0]] ?? -1) + 1; return h[0] === 'ring' ? !cue.good && q % 2 === 0 : h[0] === 'far' || h[0] === 'other' ? !cue.good && q < 2 : true; });
            c.t.forEach(([s, tx, ty], f) => {
              const cache = new Map(), near = (X, Y, side) => { const g = side / 12, k = [side, Math.round(X / g), Math.round(Y / g)].join(); let v = cache.get(k); if (!v) { const m = cut(Math.round(X / g) * g, Math.round(Y / g) * g, side); cache.set(k, v = { m, L: look(m) }); } return v; };
              paint(im, { s, x: tx, y: ty }, LIGHT[c.light], c.phone ? ph : null, skin);
              const [bx, by, bw, bh] = q.box, S = Math.max(bw, bh) * s; if (cue.truth) truth.push([1.2, 1.7, 2.4].map(z => { const m = cut((bx + bw / 2) * s + tx, (by + bh / 2) * s + ty, S * z); return look(m).map(([o, q]) => pack(o, q)); }));
              c.shots.forEach((h, n) => {
                if (n % 3 !== (c.i0 + f) % 3 || !take[n]) return; const X = h[1] * s + tx, Y = h[2] * s + ty;
                aim[n] = cue.sides.map(side => [3, 6, 12].map(d => near(X, Y, F * side / d).L.filter(([o, m]) => { const b = o.box, gx = Math.max(m.sx + b[0] * m.k - X, 0, X - m.sx - b[2] * m.k), gy = Math.max(m.sy + b[1] * m.k - Y, 0, Y - m.sy - b[3] * m.k); return Math.hypot(gx, gy) < 80; }).map(([o, m]) => pack(o, m))));
              });
            });
            conds.push({ phone: c.phone, dist: c.dist, light: c.light, truth, aim });
          }
          out.push({ id: r.id, n: r.n, conds }); if (++done % 5 === 0) console.log(`# ${done}/${todo.length}`);
        }
        return JSON.stringify(out);
      }
      for (const o of cases) {
        const { im, lab, px } = await imgs(o), W = o.w, H = o.h;
        for (const q of o.people) {
          if (!q.good) continue; seed = o.id * 31 + q.n; for (let z = 0; z < 5; z++) rnd(); const g = body(q), at = { x: g.S.x + g.up.x * .15 * g.T, y: g.S.y + g.up.y * .15 * g.T }, conds = [], si = [0, 0, 0]; let skin = '#c99270';
          if (g.C) { let n = 0; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const X = Math.round(g.C.x + a * g.u * .03), Y = Math.round(g.C.y + b * g.u * .03), j = Y * W + X; if (X < 0 || Y < 0 || X >= W || Y >= H || lab[j] !== q.n) continue; n++; for (let c = 0; c < 3; c++) si[c] += px[j * 4 + c]; } if (n > 6) skin = `rgb(${si.map(v => Math.round(v / n))})`; }
          const ph = g.seen ? phoneOf(g) : null, rec = { id: o.id, n: q.n, set: o.set, held: !!q.phone, front: g.seen, T: g.T, conds };
          rec.enroll = (await watch(im, at, F * .52 / 3 / g.T, LIGHT.other, null, skin, 4)).map(r => ({ m: r.m, p: r.p, g: r.g, t: r.t }));
          for (const [phone, dist, light] of [[0, 3, 'normal'], [0, 6, 'normal'], [0, 11, 'normal'], [0, 6, 'dark'], [1, 3, 'normal'], [1, 6, 'normal'], [1, 11, 'normal'], [1, 6, 'dark']]) {
            const s = F * .52 / dist / g.T; if (s > 3 || phone && !ph) continue;
            // حدود الجسم الحقيقية: كل الناس والموبايلات اللي في إيديهم، ومعاها الموبايل والكفّين المركّبين
            const L = Uint8Array.from(lab); if (phone) { const [, mx] = canvas(W, H, { willReadFrequently: true }); drawPhone(mx, ph, '#fff', '#fff'); const md = mx.getImageData(0, 0, W, H).data; for (let j = 0; j < L.length; j++) if (md[j * 4 + 3] > 127) L[j] = 100 + q.n; }
            const any = field(L, W, H), deg = r => Math.atan(r * s / F) / DEG, pts = { head: [], body: [], limb: [], any: [], phone: [], ring: [], far: [], other: [] }, shots = [], inV = (X, Y) => Math.abs((X - at.x) * s) < VW / 2 - 20 && Math.abs((Y - at.y) * s) < VH / 2 - 20;
            for (let tr = 0; tr < 24000; tr++) {
              const X = rnd() * W | 0, Y = rnd() * H | 0, j = Y * W + X, v = L[j]; if (v === 255 || !inV(X, Y)) continue;
              if (v === q.n) { const z = zoneOf(g, { x: X, y: Y }); if (z && pts[z].length < 4) pts[z].push([X, Y, 0, z]); else if (pts.any.length < 4) pts.any.push([X, Y, 0, z]); }
              else if (v === 100 + q.n) { if (pts.phone.length < 4) pts.phone.push([X, Y, 0, phone || g.C && D({ x: X, y: Y }, g.C) < .4 * g.u ? 'head' : null]); }
              else if (v > 0) { if (pts.other.length < 4 && o.people.find(z => z.n === v % 100)?.good) pts.other.push([X, Y, 0, null]); }
              else { const e = deg(any[j]); if (e >= .45 && e <= 2) { const b = Math.floor((e - .45) / .2); if (pts.ring.filter(z => z[4] === b).length < 1) pts.ring.push([X, Y, rd(e), null, b]); } else if (e > 4 && pts.far.length < 4) pts.far.push([X, Y, rd(e), null]); }
            }
            for (const k in pts) for (const z of pts[k]) shots.push([k, z[0], z[1], z[2], z[3]]);
            conds.push({ phone, dist, light, shots, rec: await watch(im, at, s, LIGHT[light], phone ? ph : null, skin, FRAMES), at: [rd(at.x), rd(at.y)] });
          }
          rec.truth = { S: [rd(g.S.x), rd(g.S.y)], H: [rd(g.H.x), rd(g.H.y)], T: rd(g.T), w: rd(g.w), up: [rd(g.up.x), rd(g.up.y)], k: q.k }; out.push(rec);
        }
        im.close(); if (++done % 20 === 0) console.log(`# ${done}/${cases.length}`);
      }
      return JSON.stringify(out);
    }, { i, pages, from, to, base, cue, todo: todo?.filter((_, n) => n % pages === i) });
  };
  const all = (await Promise.all(Array.from({ length: pages }, (_, i) => shard(i)))).flatMap(s => JSON.parse(s)).sort((a, b) => a.id - b.id || a.n - b.n);
  writeFileSync(file + '.tmp', JSON.stringify(all)); renameSync(file + '.tmp', file); console.log(file, 'أشخاص', all.length, 'حالات', all.reduce((s, r) => s + r.conds.length, 0)); await b.close();
}

// ---------- rules: عروسة من أرقام، وبصمات متولّدة ----------
async function rules() {
  const { Detector } = await import('../js/detect.js'), { Core } = await import('../js/eye-core.js'), { signature } = await import('../js/look.js'), { focalOf } = await import('../js/lens.js'), { WEAPONS } = await import('../js/weapons.js'), { Report } = await import('../js/eye/report.js');
  let T = 1e5, bad = 0; Object.defineProperty(globalThis, 'performance', { value: { now: () => T }, configurable: true }); const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
  const gun = WEAPONS[0], flat = c => Array.from({ length: 360 }, (_, i) => c[i % 3] + i % 7), dress = (a, b) => signature({ up: flat(a), mid: flat(a), low: flat(b), light: [.2, .2, .2] }), RED = dress([190, 40, 40], [210, 200, 190]), BLUE = dress([40, 70, 170], [40, 42, 55]), GREEN = dress([40, 150, 70], [120, 80, 40]);
  const m = { sx: 280, sy: 0, w: 720, h: 720, k: 720 / 256, H: 256, vw: 1280, vh: 720 }, F = focalOf(1280, 720) / m.k;
  // عروسة واقفة. up: رافع إيديه قدام وشه زي اللي بينشّن. back: ضهره لينا
  const man = (sig, cx = 128, { up = true, back = false, y = 128, s = 1 } = {}) => { const q = back ? -1 : 1, at = (a, b, v = 1) => ({ x: cx + a * s * q, y: y + b * s, s: v }), p = Array.from({ length: 33 }, () => at(0, -58)); Object.assign(p, { 7: at(6, -59), 8: at(-6, -59), 11: at(18, -40), 12: at(-18, -40), 23: at(11, 10), 24: at(-11, 10), 25: at(11, 45), 26: at(-11, 45), 27: at(11, 80), 28: at(-11, 80), 31: at(12, 85), 32: at(-12, 85) }); const w = up ? [[24, -25], [9, -56]] : [[26, -15], [28, 12]]; for (const [i, k] of [[13, 1], [14, -1]]) { p[i] = at(w[0][0] * k, w[0][1]); for (const j of [2, 4, 6, 8]) p[i + j] = at((w[1][0] - (up ? j : 0) * .6) * k, w[1][1] - j * .4 * (up ? 1 : -1)); } const o = Core.prototype.shape.call({}, p, m); o.sig = sig; return o; };
  const make = (mode, roster, me) => { const d = new Detector({ videoWidth: 1280, videoHeight: 720 }); d.mode = mode; d.roster = roster; d.me = me ? { sig: me } : null; return d; }, P = (id, sig, ally) => ({ id, name: id, sig, ally }), feed = (d, f, n = 8, yaw = () => 0) => { const L = []; for (let i = 0; i < n; i++) { T += 60; L.push([T, yaw(i)]); d.drift = t => { const a = L.filter(v => v[0] <= t + .01).at(-1)?.[1] ?? 0, b = L.at(-1)[1], r = (b - a) * Math.PI / 180; return { x: Math.sin(r), y: 0, z: -Math.cos(r) }; }; d.take(f(i, yaw(i)), m, T, 40); } T += 40; }, fire = (d, o = {}) => d.shoot(gun, gun.spread, { first: true, ...o });
  { const d = make('duel', [P('foe', RED)], BLUE); feed(d, () => [man(RED, 128, { y: 185 })]); const h = fire(d); ok('الموبايل قدام الوش: راس وpart phone', h.result === 'hit' && h.who?.id === 'foe' && h.zone === 'head' && h.part === 'phone' && h.why === null, [h.result, h.zone, h.part]); ok('العلامة قافلة', d.aim.state === 'locked' && d.aim.who.id === 'foe' && d.aim.why === null); }
  { const d = make('duel', [P('foe', RED)], BLUE); feed(d, () => [man(RED, 128, { y: 152, up: false })]); const h = fire(d); ok('الصدر: جسم', h.zone === 'body' && h.part === 'chest', [h.zone, h.part]); }
  { const d = make('duel', [P('foe', RED)], BLUE); const off = Math.tan(.9 * Math.PI / 180) * F; feed(d, () => [man(RED, 128 - 31.4 - off, { up: false, y: 138 })]); const h = fire(d); ok('قريبة: من غير ضرر، بالدرجات والناحية', h.result === 'near' && h.who?.id === 'foe' && h.miss > 0 && h.miss <= 1.2 && h.side === -1 && h.zone === null, [h.result, h.miss, h.side]); }
  { const d = make('duel', [P('foe', RED)], BLUE); feed(d, () => [man(RED, 40)]); const h = fire(d); ok('برّه: miss وسبب', h.result === 'miss' && h.why === 'none' && d.aim.state === 'none', h.why); feed(d, () => [], 5); ok('ضاع من الكاميرا', fire(d).why === 'lost', fire(d).why); d.luma = 12; ok('ضلمة', fire(d).why === 'dark'); T += 900; ok('الكاميرا واقفة', fire(d).why === 'blind'); }
  { const d = make('duel', [P('foe', RED)], RED); feed(d, () => [man(RED)]); ok('دويل ولبسنا زي بعض: بتتحسب', !!fire(d).who, fire(d).status); }
  { const d = make('duel', [P('foe', BLUE)], RED); feed(d, () => [man(RED)]); ok('شبهي بس واقف والموبايل ثابت: مش مراية', !!fire(d).who, fire(d).status); }
  { const d = make('duel', [P('foe', BLUE)], RED); feed(d, (i, a) => [man(RED, 128 - Math.tan(a * Math.PI / 180) * F)], 30, i => Math.sin(i / 4) * 5); const h = d.identify(d.people[0]); ok('مراية: شبهي وعكس لفّتي وباصص عليّ', h.status === 'mirror', h.status); }
  { const d = make('duel', [P('foe', BLUE)], RED); feed(d, (i, a) => [man(RED, 128 - Math.tan(a * Math.PI / 180) * F + Math.sin(i / 2) * 14)], 30, i => Math.sin(i / 4) * 5); const h = d.identify(d.people[0]); ok('شبهي بس بيتحرك لوحده: مش مراية', h.status === 'enemy', h.status); }
  { const d = make('duel', [P('foe', RED)], BLUE); feed(d, () => [man(GREEN, 128, { up: false }), man(RED, 200)]); const h = d.identify(d.people[0]); ok('حد تاني والخصم باين جنبه: غريب', h.status === 'stranger', h.status); ok('الخصم نفسه: خصم', d.identify(d.people[1]).who?.id === 'foe'); }
  { const d = make('ffa', [P('a', RED), P('b', BLUE)], GREEN); feed(d, () => [man(RED)]); ok('الكل ضد الكل: الأقرب شبهًا', fire(d).who?.id === 'a'); d.roster = [P('b', BLUE)]; feed(d, () => [man(RED)]); const h = fire(d); ok('وقع ولسه واقف: الضربة ماتروحش لغيره', !h.who, h.status); d.roster = [P('a', RED), P('b', BLUE)]; feed(d, () => [man(RED)]); ok('رجع: بتتحسب عليه', fire(d).who?.id === 'a'); d.roster = []; d.me = null; ok('الذاكرة اتمسحت مع الخروج', d.gone.size === 0); }
  { const d = make('teams', [P('ally', RED, true), P('foe', BLUE)], GREEN); feed(d, () => [man(RED)]); let h = fire(d); ok('زميلي: مابيتضربش', !h.who && h.why === 'ally' && h.ally?.id === 'ally', h.why); const e = make('teams', [P('ally', RED, true), P('foe', BLUE)], GREEN); feed(e, () => [man(BLUE)], 2); ok('فرق من غير قفل: مفيش ضرر', !fire(e).who && fire(e).why === 'unsure', fire(e).why); feed(e, () => [man(BLUE)], 4); ok('فرق بعد القفل: ضرر', fire(e).who?.id === 'foe'); const g = make('teams', [P('ally', RED, true), P('foe', RED)], GREEN); feed(g, () => [man(RED)], 12); ok('زميل وخصم بنفس اللبس: مفيش ضرر', !fire(g).who, fire(g).why); }
  { const d = new Detector({}); const h = fire(d); ok('قبل أي كشف: miss من غير error', h.result === 'miss' && h.why === 'blind'); d.hist = [{}]; d.map = {}; d.at = T; console.warn = () => { }; ok('أي عطل جوه الحكم: miss', fire(d).result === 'miss'); }
  { const r = new Report(); for (const x of [{ result: 'hit', who: {}, zone: 'head', part: 'phone', why: null }, { result: 'near', who: {} }, { result: 'miss', why: 'far' }, { result: 'hit', zone: 'body', why: 'unsure' }]) r.add(x); const s = r.summary(); ok('التقرير', s.shots === 4 && s.hits === 1 && s.head === 1 && s.phone === 1 && s.near === 1 && s.why.far === 1 && s.why.unsure === 1 && s.text.length === 5, s.text); r.clear(); ok('التقرير اتمسح', r.summary().shots === 0); }
  return bad ? 1 : 0;
}
