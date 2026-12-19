// دقة «مين تحت العلامة» على تسجيلات record.mjs، بالـDetector الحقيقي بتاع اللعبة وبنفس المحاولات لأي نسخة.
// node tests/acc.mjs rec.json [--js=فولدر js لنسخة تانية] [--set=all|tune|test]
// لاعب: نضرب على حد متسجّل. غريب: نضرب على حد مش متسجّل. «غلط» = الضربة راحت لحساب لاعب تاني.
import { readFileSync } from 'fs';
import { pathToFileURL } from 'url';
import { resolve } from 'path';
const arg = k => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1], set = arg('set') || 'all', dir = resolve(arg('js') || new URL('../js', import.meta.url).pathname);
const { Detector, average } = await import(pathToFileURL(dir + '/detect.js')), look = arg('js') ? null : await import('../js/look.js');
if (look) for (const k of ['min', 'gap']) if (arg(k)) look.RULE[k] = +arg(k);
const P = JSON.parse(readFileSync(process.argv[2])), all = Object.keys(P).sort(), names = all.filter((_, i) => set === 'all' || (i % 2 === 0) === (set === 'tune')), pairs = JSON.parse(readFileSync(new URL('./data/pairs.json', import.meta.url)));
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, one = a => a[Math.floor(rnd() * a.length)];
if (look) for (const n of names) for (const r of [...Object.values(P[n].e), ...Object.values(P[n].t).flat()].flat()) for (const o of r.people) if (o.raw) o.sig = look.signature(o.raw);
const mid = o => Math.abs((o.sh.x + o.hip.x) / 2 - 128); for (const n of names) for (const l in P[n].e) { const g = P[n].e[l].slice(1).map(r => r.people.filter(o => o.torso > 26).sort((a, b) => mid(a) - mid(b))[0]?.sig).filter(s => s?.up); P[n].e[l] = g.length >= 4 ? average(g) : null; }
function trial(rec, roster, me) { const det = new Detector({}); det.roster = roster; det.me = { sig: me }; for (const r of rec) det.take(r.people, r.m, performance.now(), 20); const h = det.shoot({ pellets: 1 }, 0); return h ? h.who ? h.who.id : h.status : 'nobody'; }
const vid = n => n.split('_')[0]; // 70% من المنافسين من نفس الفيديو، عشان نفس المكان والإضاءة
function team(n, k, el, ban = []) { const r = []; let pool = names.filter(q => q !== n && !ban.includes(q) && P[q].e[el]); while (r.length < k && pool.length) { const same = pool.filter(q => vid(q) === vid(n)), q = one(rnd() < .7 && same.length ? same : pool); r.push(q); pool = pool.filter(z => z !== q); } return r; }
const ros = (a, el) => a.map(q => ({ id: q, name: q, sig: P[q].e[el] })), R = {}, add = (c, k) => { const r = R[c] ||= { n: 0 }; r.n++; r[k] = (r[k] || 0) + 1; }, bad = (o, h) => o.includes(h) ? 'wrong' : h === 'nobody' ? 'nobody' : 'right';
for (const [c, el, tl] of [['عادي', 'normal', 'normal'], ['لمبة صفرا', 'normal', 'warm'], ['ضل أزرق', 'normal', 'cool'], ['إضاءة ضعيفة', 'normal', 'dim'], ['ضلمة', 'normal', 'dark'], ['ضلمة واتصوّر فيها', 'dark', 'dark']])
  for (const n of names) for (const w of P[n].t[tl]) for (let i = 0; i < 6; i++) {
    const o = team(n, 1 + i % 3, el), me = o.pop(); if (P[n].e[el]) { const h = trial(w, ros([n, ...o], el), P[me]?.e[el]); add(c + ': لاعب', h === n ? 'right' : o.includes(h) ? 'wrong' : h); }
    const s = team(n, 2 + i % 3, el), m2 = s.pop(); add(c + ': غريب', bad(s, trial(w, ros(s, el), P[m2]?.e[el])));
  }
for (const n of names) if (P[n].e.normal) for (const w of P[n].t.mirror) for (let i = 0; i < 6; i++) { const o = team(n, 1 + i % 3, 'normal'); add('مراية: صورتي', bad(o, trial(w, ros(o, 'normal'), P[n].e.normal))); }
for (const [a, b] of pairs) for (const [n, z] of [[a, b], [b, a]]) if (names.includes(n) && names.includes(z) && P[n].e.normal && P[z].e.normal) for (const w of P[n].t.normal) {
  const me = P[team(n, 1, 'normal', [z])[0]]?.e.normal, h = trial(w, ros([n, z], 'normal'), me); add('متشابهين: لاعب', h === n ? 'right' : h === z ? 'wrong' : h); add('متشابهين: غريب', bad([z], trial(w, ros([z], 'normal'), me))); if (P[n].t.mirror.length) add('متشابهين: مراية', bad([z], trial(one(P[n].t.mirror), ros([z], 'normal'), P[n].e.normal)));
}
const pc = (r, k) => ((r[k] || 0) / r.n * 100).toFixed(1).padStart(5); console.log(`${process.argv[2].split('/').pop()} set=${set} أشخاص=${names.length}`);
for (const k in R) { const r = R[k]; console.log(`${k.padEnd(24)} صح ${pc(r, 'right')}  غلط ${pc(r, 'wrong')}  مش واضح ${pc(r, 'unsure')}  غريب ${pc(r, 'stranger')}  مراية ${pc(r, 'mirror')}  ماشافش ${pc(r, 'nobody')}  (${r.n})`); }
