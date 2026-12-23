// «شايف الشخص» (HIT_PLAN ض5): العين السريعة شايفة الشخص اللي العلامة عليه؟ بكود اللعبة نفسه (Detector والـworker والكاشف الحقيقيين) على صور ميدان ض1.
// لكل شخص وكل مسافة: طلقة جسم واحدة (العلامة عليه)، والكادر بيتعرض على العين ms مللي بالقديمة (EYE2.fast مقفول) وبعدين بالسريعة (مفتوح)، ونفس الكادر بالظبط.
// «شايفه» = في eye.people شخص (هيكل، أو صندوق من غير هيكل في السريعة) نصه جوه صندوق الشخص الحقيقي ونص الحقيقي جوه صندوقه، أو التداخل 0.3 أو أكتر. box = الكاشف لقاه حتى لو لسه مااتعدّش شخص.
//   python3 .claude/slot.py heavy node tests/seen.mjs <url> [--set=tune] [--from=0] [--to=1e9] [--every=1] [--ms=900] [--out=ملف.json]
// tune بس للتظبيط. صور ثابتة على الماك، مش موبايل.
import { readFileSync, writeFileSync } from 'fs';
import { open } from './lib.mjs';
const a = process.argv.slice(2), o = (k, d) => a.find(x => x.startsWith(`--${k}=`))?.split('=')[1] ?? d, url = a.find(x => x.startsWith('http')) || 'http://127.0.0.1:8080', root = o('data', 'tests/data/coco'), set = o('set', 'tune');
const C = JSON.parse(readFileSync(`${root}/pixel/cases.json`)).filter(c => c.set === set).slice(+o('from', 0), +o('to', 1e9)), every = +o('every', 1);
// طلقة جسم واحدة لكل شخص ومسافة
const jobs = []; let k = 0; for (const c of C) { const seen = new Set(); for (const s of c.shots) { const key = s.n + '/' + s.d; if (s.k !== 'body' || seen.has(key)) continue; seen.add(key); if (k++ % every) continue; const p = c.people.find(p => p.n === s.n); jobs.push({ id: c.id, file: c.file, n: s.n, d: s.d, x: s.x, y: s.y, s: s.s, box: p.box, cats: p.cats }); } }
const { b, c } = await open('chromium', { w: 800, h: 800 }), p = await c.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => /^#/.test(m.text()) && console.log(m.text())); await p.goto(url + '/css/style.css');
const res = await p.evaluate(async ({ jobs, img, ms }) => {
  const FL = await import('/js/eye/flags.js'), { EYE2 } = FL; EYE2.pixel = true; EYE2.fast = FL.eyeWant.fast = false;   /* eyeWant: بقايمة EYE_PRIVATE مليانة eyeRoom بيفتح fast في الخاص، والاختبار عايز القيمة دي بالظبط */ const { Detector } = await import('/js/detect.js');
  const VW = 1280, VH = 720, V = document.createElement('canvas'); V.width = VW; V.height = VH; V.videoWidth = VW; V.videoHeight = VH; const x = V.getContext('2d');
  const det = new Detector(V); await det.load(); det.room = () => ({ place: 'private', down: [] }); det.roster = [{ id: 'foe', name: 'foe', sig: null }]; const cue = await det.pix(); cue.start();
  for (const t = performance.now(); !(cue.have.det && cue.have.sel && cue.have.mul);) { if (performance.now() - t > 120000 || cue.ban.size) throw new Error('الموديلات: ' + [...cue.ban]); cue.pump(); await new Promise(r => setTimeout(r, 30)); }
  console.log('# موديلات ' + JSON.stringify(Object.values(cue.have).map(h => [h.name, h.delegate, Math.round(h.ms)])));
  const ims = {}, get = async f => ims[f] ||= await createImageBitmap(await (await fetch(`${img}/${f}`)).blob());
  // نفس كادر tests/hit-game.mjs (نور عادي، من غير مسحة): الصورة متكبّرة والعلامة على النقطة، وحواليها الحواف ممدودة
  const paint = (im, s, X, Y) => { const w = im.width, h = im.height, a = VW / 2 - X * s, b = VH / 2 - Y * s, ww = w * s, hh = h * s; x.fillStyle = '#808080'; x.fillRect(0, 0, VW, VH); if (a > 0) x.drawImage(im, 0, 0, 1, h, 0, b, a, hh); if (a + ww < VW) x.drawImage(im, w - 1, 0, 1, h, a + ww, b, VW - a - ww, hh); if (b > 0) x.drawImage(im, 0, 0, w, 1, a, 0, ww, b); if (b + hh < VH) x.drawImage(im, 0, h - 1, w, 1, a, b + hh, ww, VH - b - hh); x.drawImage(im, a, b, ww, hh); return { a, b }; };
  const iou = (p, q) => { const w = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0), h = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0); if (w <= 0 || h <= 0) return 0; const i = w * h; return i / ((p.x1 - p.x0) * (p.y1 - p.y0) + (q.x1 - q.x0) * (q.y1 - q.y0) - i); }, inb = (pt, g) => pt.x > g.x0 && pt.x < g.x1 && pt.y > g.y0 && pt.y < g.y1;
  const hit = (g, T) => iou(g, T) >= .3 || inb({ x: (g.x0 + g.x1) / 2, y: (g.y0 + g.y1) / 2 }, T) && inb({ x: (T.x0 + T.x1) / 2, y: (T.y0 + T.y1) / 2 }, g);
  const look = (T, last) => { const L = last.flatMap(r => r.people.map(o => { const m = o.m; return { boxed: !!o.boxed, g: { x0: m.sx + o.box[0] * m.k, y0: m.sy + o.box[1] * m.k, x1: m.sx + o.box[2] * m.k, y1: m.sy + o.box[3] * m.k }, c: { x: m.sx + (o.sh.x + o.hip.x) / 2 * m.k, y: m.sy + (o.sh.y + o.hip.y) / 2 * m.k } }; })); return L.find(q => !q.boxed && (inb(q.c, T) && inb({ x: (T.x0 + T.x1) / 2, y: (T.y0 + T.y1) / 2 }, q.g) || iou(q.g, T) >= .3)) ? 'pose' : L.find(q => q.boxed && hit(q.g, T)) ? 'box' : null; };
  const run = async (fast, T) => {
    EYE2.fast = FL.eyeWant.fast = fast; Object.assign(det, { people: [], tracks: [], boxes: [], aim: null, at: 0, ci: 0, miss: 0, times: [], scanAt: -1e9 }); cue.plate = null; cue.jobs = []; cue.dwell = null; const last = [], t0 = performance.now(); let n = 0, scans = 0;
    const take = det.take.bind(det); det.take = (...q) => { take(...q); last.push({ people: [...det.people] }); if (last.length > 2) last.shift(); };
    while (performance.now() - t0 < ms) { const sa = det.scanAt, at = det.at; det.last = -1e9; await det.step(performance.now()); if (det.scanAt !== sa) scans++; else if (det.at !== at) n++; else await new Promise(r => setTimeout(r, 2)); }   // الـworker مشغول بحكم (تسخين): دور للرسايل
    det.take = take; const aim = det.aim; return { seen: look(T, last), any: fast && det.boxes.some(q => hit(q, T)), aim: aim ? aim.sure || 'old' : null, steps: n, scans };
  };
  const out = []; let i = 0;
  for (const j of jobs) {
    const im = await get(j.file), { a, b } = paint(im, j.s, j.x, j.y), T = { x0: a + j.box[0] * j.s, y0: b + j.box[1] * j.s, x1: a + (j.box[0] + j.box[2]) * j.s, y1: b + (j.box[1] + j.box[3]) * j.s };
    const off = await run(false, T), on = await run(true, T); out.push({ ...j, off, on }); if (++i % 25 === 0) console.log(`# ${i}/${jobs.length}`);
  }
  return out;
}, { jobs, img: '/' + root.replace(/^\.?\//, '') + '/img', ms: +o('ms', 900) });
await b.close();
const pc = (L, f) => L.length ? +(100 * L.filter(f).length / L.length).toFixed(1) : null, rows = [['كل الباينين', r => r.cats.includes('all')], ...[3, 6, 11].map(d => [`  ${d} متر`, r => r.cats.includes('all') && r.d === d]), ['قاعد', r => r.cats.includes('sit')], ['جنبه حد لازق', r => r.cats.includes('touch')], ['نقط جسمه مستخبية', r => r.cats.includes('hidden')], ['باين منه جزء', r => r.cats.includes('part')], ['كله', r => true]];
console.log(`شايف الشخص · ${set} · ${res.length} كادر · ${o('ms', 900)} مللي لكل كادر\n${'الحالة'.padEnd(20)}${'عدد'.padStart(6)}${'قديمة'.padStart(9)}${'سريعة'.padStart(9)}${'منها صندوق'.padStart(12)}${'الكاشف لقاه'.padStart(12)}${'علامة: شايف'.padStart(13)}${'هتتحسب'.padStart(9)}`); const out = {};
for (const [n, f] of rows) { const L = res.filter(f); if (!L.length) continue; out[n] = { n: L.length, off: pc(L, r => r.off.seen), on: pc(L, r => r.on.seen), box: pc(L, r => r.on.seen === 'box'), det: pc(L, r => r.on.any), aimOn: pc(L, r => r.on.aim), count: pc(L, r => r.on.aim === 'count'), aimOff: pc(L, r => r.off.aim) }; console.log(n.padEnd(20) + [L.length, out[n].off, out[n].on, out[n].box, out[n].det, out[n].aimOn, out[n].count].map((v, i) => String(v).padStart([6, 9, 9, 12, 12, 13, 9][i])).join('')); }
const st = k => { const v = res.map(r => r.on[k]).sort((x, y) => x - y); return v[v.length >> 1]; }; console.log(`السريعة في الكادر الواحد: ${st('steps')} هيكل و${st('scans')} كاشف (الوسط)`);
if (o('out')) writeFileSync(o('out'), JSON.stringify({ set, out, res }, null, 1));
