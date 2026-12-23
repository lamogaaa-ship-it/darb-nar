// هـ10 offline على أزواج NOTES.md (tests/data/pairs.json): الخامة (js/eye/tex.js) بتفرّق اللابسين زي بعض؟ من غير متصفح ولا موديلات.
//   القصّات: python3 (PIL) بيقصّ صندوق كل شخص من tests/data/frames على قصّة 256 (الشخص 200 بكسل) لملف .rgb خام في مجلد محلي (مش في git). شوف --crops
//   node tests/who/texpairs.mjs --crops=/مجلد/القصّات [--lights=same,warm,cool,x0.5,x0.25,noise,clip]
// ماسك اللبس هنا تقريبي (مفيش multiclass في node): جوه الصندوق، 70% من العرض في النص، من 15% لـ95% من الطول (الراس برّه). يعني فيه شوية خلفية على الجنب. حد: صور ثابتة، CCTV، والنور بالحساب.
// لكل شخص P: الألوان والخامة من أول نص لقطاته (نور الأوضة)، والطلقات على تاني نص (بكل نور). لكل زوج (P، Q): اللون بيختار P؟ (l أعلى)، والخامة بتختار P؟ (مسافة أقل)، وجوه «اللون مش فارق» (نسبة التفسير ≥ 0.7 وفرق l أقل من 0.4) الخامة بتختار صح كام.
import { readFileSync } from 'fs';
import { sample, pick, palette, explain, WHO, mutualZ } from '../../js/eye/who.js';
import { texPal, texDist, desc, kind, lookAlike, TEX } from '../../js/eye/tex.js';
const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const ROOT = new URL('../..', import.meta.url).pathname, DIR = arg('crops'), LIGHTS = arg('lights', 'same,warm,cool,x0.5,x0.25,noise,clip').split(',');
if (!DIR) { console.log('--crops=مجلد (شوف أول الملف)'); process.exit(2); }
const IDX = JSON.parse(readFileSync(DIR + '/index.json')), pairs = JSON.parse(readFileSync(ROOT + 'tests/data/pairs.json'));
const LIN = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2));
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// نفس relight بتاع tests/whostatic.page.js
function relight(px, name, seed) {
  if (name === 'same') return px; const a = Uint8ClampedArray.from(px), r = mulberry(seed), G = { warm: [1.25, 1, .72], cool: [.76, 1, 1.28], 'x0.5': [.5, .5, .5], 'x0.25': [.25, .25, .25], noise: [1, 1, 1], clip: [2.4, 2.4, 2.4] }[name], K = 1 / 2.2;
  for (let i = 0; i < a.length; i += 4) for (let c = 0; c < 3; c++) { let v = Math.pow(Math.min(1, LIN[a[i + c]] * G[c]), K) * 255; if (name === 'noise') v += (r() + r() + r() - 1.5) * 2 * 17; else if (name === 'x0.25') v += (r() + r() + r() - 1.5) * 2 * 4; a[i + c] = v; }
  return a;
}
const rgba = n => { const b = readFileSync(`${DIR}/${n}.rgb`), o = new Uint8ClampedArray(256 * 256 * 4); for (let i = 0; i < 256 * 256; i++) { o[i * 4] = b[i * 3]; o[i * 4 + 1] = b[i * 3 + 1]; o[i * 4 + 2] = b[i * 3 + 2]; o[i * 4 + 3] = 255; } return o; };
// --scene=k: نور المشهد (المرجع اللي ¼ln(L/scene) منسوب له) في طلقات الاختبار بس ×k، زي خلفية اتغيّرت (حيطة فاتحة ← دولاب غامق) والتصوير على خلفية تانية (مراجعة مسار د بند 12)
const SC = +arg('scene', 1), WO = { ...WHO, ...(arg('tolL') && { tolL: +arg('tolL') }) }; if (arg('tolL')) (await import('../../js/eye/flags.js')).EYE2.lum = true;   // --tolL: سماح الفاتح لوحده (who.js explain)
function view(e, light, seed, shot = false) {
  const px = relight(rgba(e.n), light, seed), [x0, , x1] = e.box, y0 = 28, h = 200, cx = (x0 + x1) / 2, hw = (x1 - x0) * .35, mask = new Uint8Array(256 * 256);
  for (let y = Math.round(y0 + h * .15); y < Math.min(256, y0 + h * .95); y++) for (let x = Math.max(0, Math.round(cx - hw)); x < Math.min(256, cx + hw); x++) mask[y * 256 + x] = 255;
  const w = sample(px, 256, 256, mask, 'sel'); if (shot && SC !== 1) w.scene *= SC; const box = { x0, y0: y0 + h * .15, x1, y1: y0 + h }, v = pick(w, { sx: 0, sy: 0, k: 1 }, box, { hip: y0 + h * .52 });
  return v;
}
const by = {}; for (const e of IDX) (by[e.person] ||= []).push(e); for (const k in by) by[k].sort((a, b) => a.t - b.t);
const P = {}; for (const [id, L] of Object.entries(by)) { const k = Math.max(2, Math.floor(L.length / 2)), V = L.slice(0, k).map((e, i) => view(e, 'same', i)), pal = palette(V); if (!pal) continue; pal.tx = texPal(V, pal); P[id] = { pal, test: L.slice(k) }; }
console.log('أشخاص', Object.keys(P).length, '· خامة كل شخص (اللبس كله: k تباين، s خطوط، q كاروهات، o اتجاه، والنوع):');
for (const [id, p] of Object.entries(P)) console.log(' ', id.padEnd(6), JSON.stringify(p.pal.tx?.a), kind(p.pal.tx?.a));
const t = WHO.tols.indexOf(WHO.tol), res = [];
const all = new Set(pairs.flatMap(p => p)), grp = id => id.split('_')[0];
const PAIRS = arg('allpairs') ? Object.keys(P).flatMap(a => Object.keys(P).filter(b => b !== a && grp(a) === grp(b)).map(b => [a, b])) : [...pairs, ...pairs.map(([a, b]) => [b, a])];
for (const [a, b] of PAIRS) {
  if (!P[a] || !P[b]) continue;
  for (const e of P[a].test) for (const light of LIGHTS) {
    const v = view(e, light, e.t * 100 + LIGHTS.indexOf(light), true); if (!v?.F.length) continue; const xa = explain(v, P[a].pal, 1, WO, [WHO.tol]), xb = explain(v, P[b].pal, 1, WO, [WHO.tol]), ta = texDist(v, P[a].pal), tb = texDist(v, P[b].pal);
    const ea = xa.e[0], eb = xb.e[0], la = xa.l[0], lb = xb.l[0], amb = Math.min(ea, eb) / Math.max(ea, eb, 1e-6) >= .7 && Math.abs(la - lb) < .4;
    res.push({ a, b, light, ea, colour: la > lb, tex: ta && tb ? (ta.d < tb.d ? 1 : ta.d > tb.d ? 0 : .5) : null, dd: ta && tb ? tb.d - ta.d : null, amb });
  }
}
const pc = (a, b) => b ? (a / b * 100).toFixed(1) : '-';
console.log(`scene ×${SC}: متوسط تفسير الصح e = ${(res.reduce((s, x) => s + x.ea, 0) / Math.max(1, res.length)).toFixed(3)}، وe ≥ 0.6 (clear) في ${pc(res.filter(x => x.ea >= .6).length, res.length)}%`);
const show = (name, L) => { const T = L.filter(x => x.tex != null); console.log(name.padEnd(38), 'طلقات', String(L.length).padStart(4), '· اللون اختار الصح', pc(L.filter(x => x.colour).length, L.length).padStart(5), '· الخامة اختارت الصح', pc(T.reduce((s, x) => s + x.tex, 0), T.length).padStart(5), `(من ${T.length})`, '· اللون مش فارق', pc(L.filter(x => x.amb).length, L.length), '% ومنهم الخامة صح', pc(L.filter(x => x.amb && x.tex != null).reduce((s, x) => s + x.tex, 0), L.filter(x => x.amb && x.tex != null).length)); };
console.log('\nأزواج NOTES (كل زوج في الاتجاهين، كل الأنوار):'); show('كل الأزواج', res);
for (const [a, b] of pairs) show(`  ${a} / ${b}`, res.filter(x => x.a === a && x.b === b || x.a === b && x.b === a));
console.log('\nحسب النور (كل الأزواج):'); for (const l of LIGHTS) show('  ' + l, res.filter(x => x.light === l));
// الدليل: نسبة الصح حسب فرق المسافة (للـgamma): لو الخامة معايرة، فرق d أكبر = صح أكتر
console.log('\nفرق مسافة الخامة (التاني − الصح) ونسبة الصح:'); for (const [lo, hi] of [[0, .25], [.25, .5], [.5, 1], [1, 2], [2, 99]]) { const L = res.filter(x => x.dd != null && Math.abs(x.dd) >= lo && Math.abs(x.dd) < hi); console.log(`  |Δd| ${lo}-${hi}: ${L.length} · الأقل مسافة هو الصح ${pc(L.filter(x => x.dd > 0).length, L.length)}%`); }
console.log('\n«لبسكم شبه بعض» (lookAlike) على الأزواج:'); for (const [a, b] of pairs) if (P[a] && P[b]) console.log(' ', a, b, JSON.stringify(lookAlike(P[a].pal, P[b].pal)));
// --dump=ملف: «لبسكم شبه بعض» لكل اتنين من نفس الفيديو (اللوبي كان هيقول إيه)، عشان tests/who/alike.mjs يقسم الروستر بيه (--twins=ملف) بدل أزواج NOTES بس
if (arg('dump')) { const { writeFileSync } = await import('fs'), ids = Object.keys(P).sort(), L = []; for (const a of ids) for (const b of ids) if (a < b && grp(a) === grp(b)) L.push({ a, b, ...lookAlike(P[a].pal, P[b].pal), up: +mutualZ(P[a].pal, P[b].pal, 'up').toFixed(2), low: +mutualZ(P[a].pal, P[b].pal, 'low').toFixed(2) }); writeFileSync(arg('dump'), JSON.stringify(L)); console.log('\nاتكتب', arg('dump'), L.length, 'زوج، منهم شبه بعض باللون (mutual ≥ 0.6):', L.filter(x => x.mutual >= .6).length, 'وبعد الخامة:', L.filter(x => x.alike).length); }
