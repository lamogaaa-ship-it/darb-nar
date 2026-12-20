// صف «كود اللعبة نفسه» في ميدان الحكم بالبكسل (HIT_PLAN 6): Detector وSharp والـworker الحقيقيين من js/، وكل طلقة من fire() بتاعة اللعبة. مفيش نموذج هنا.
//   node tests/hit.mjs game [url] tests/data/coco/game --set=tune --from=0 --to=60 [--src=pixel|rec] [--pages=2] [--every=1] [--kinds=body,ring] [--light=normal|dark] [--blur=0] [--near] [--tag=اسم]
//     src=pixel: طلقات ميدان ض1 (tests/data/coco/pixel/cases.json). src=rec: طلقات rec-04 (فيها المنطقة الحقيقية والموبايل المرسوم قدام الوش).
//     near: نفس طلقات 3 متر متقرّبة لـ1.5 و1 متر (الشخص مالي الكادر)، بقصّة لحد 720 وبقصّة الصندوق كله
//   node tests/hit.mjs game-judge tests/data/coco/game --set=tune [--light=dark] [--blur=12] [--src=rec] [--near] [--scatter] [--tag=] [--out=ملف]
// «صح» و«غلط» هندسي: الحكم قال إصابة ولا لأ، في دويل خاص. الهوية مش هنا (tests/hit.mjs). صور ثابتة على الماك، مش موبايل.
import { readFileSync, writeFileSync, existsSync, readdirSync, renameSync, mkdirSync } from 'fs';
const opts = a => (k, d) => a.find(x => x.startsWith(`--${k}=`))?.split('=')[1] ?? d, LENS = 65 * Math.PI / 180, F = 640 / Math.tan(LENS / 2), RAD = [.25, .45, .7];
const stem = (a, o = opts(a)) => ['res', o('src', 'pixel'), o('set', 'tune'), o('light', 'normal'), +o('blur', 0) ? 'b' + o('blur') : '', a.includes('--near') ? 'near' : '', o('tag', '') ? 't' + o('tag') : ''].filter(Boolean).join('-');

// كل الطلقات بشكل واحد: { id, file, n, k, x, y, s مقياس الصورة, d, f, rect, want المنطقة, phone }
function load(a) {
  const o = opts(a), set = o('set', 'tune'), light = o('light', 'normal'), root = o('data', 'tests/data/coco'), every = +o('every', 1), kinds = o('kinds', '').split(',').filter(Boolean); let L = [];
  if (o('src', 'pixel') === 'pixel') L = JSON.parse(readFileSync(root + '/pixel/cases.json')).filter(c => c.set === set).map(c => ({ id: c.id, file: c.file, shots: c.shots.map(s => ({ n: s.n, k: s.k, x: s.x, y: s.y, s: s.s, d: s.d, f: s.frac, rect: s.rect })) }));
  else {
    const files = Object.fromEntries(JSON.parse(readFileSync(root + '/cases.json')).map(c => [c.id, c])), by = {};
    for (const f of readdirSync(root + '/rec-04').filter(f => f.endsWith('.json')).sort()) for (const r of JSON.parse(readFileSync(`${root}/rec-04/${f}`))) if (r.set === set) for (const c of r.conds) if (c.light === light) (by[r.id] ||= []).push(...c.shots.map(([k, x, y, deg, want]) => ({ n: r.n, k, x, y, deg, want, s: F * .52 / c.dist / r.T, d: c.dist, phone: c.phone, front: r.front })));
    L = Object.entries(by).map(([id, shots]) => ({ id: +id, file: files[id].file, people: files[id].people.filter(p => p.good), shots }));
  }
  if (a.includes('--near')) for (const c of L) c.shots = c.shots.filter(s => s.d === 3 && !s.rect).flatMap(s => [1.5, 1].map(d => ({ ...s, d, s: s.s * 3 / d }))).filter(s => s.s <= 4);
  const seen = {}; for (const c of L) c.shots = c.shots.filter(s => (!kinds.length || kinds.includes(s.k)) && s.k !== 'other').filter(s => (seen[s.k + s.d] = (seen[s.k + s.d] ?? -1) + 1) % every === 0);
  return L.filter(c => c.shots.length).slice(+o('from', 0), +o('to', 1e9));
}

export const count = a => load(a).reduce((n, c) => n + c.shots.length, 0);
export async function record(a) {
  const url = a.find(x => x.startsWith('http')) || 'http://127.0.0.1:8183', dir = a.find(x => !x.startsWith('http') && !x.startsWith('--')), o = opts(a), pages = +o('pages', 2), file = `${dir}/${stem(a)}-${String(+o('from', 0)).padStart(3, '0')}.json`;
  if (existsSync(file)) { console.log('موجود', file); return; } mkdirSync(dir, { recursive: true }); const cases = load(a), { open } = await import('./lib.mjs'), { b, c } = await open('chromium', { w: 800, h: 800 }), t0 = Date.now();
  const shard = async i => {
    const p = await c.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => (m.type() === 'warning' && /sharp|worker|failed|stuck/.test(m.text()) || /^#/.test(m.text())) && console.log(i, m.text().slice(0, 200), ((Date.now() - t0) / 1000).toFixed(0) + 's')); await p.goto(url + '/css/style.css');
    return p.evaluate(async ({ cases, light, blur, near, RAD }) => {
      const { EYE2 } = await import('/js/eye/flags.js'); EYE2.pixel = true; const { Detector } = await import('/js/detect.js'), { focalOf } = await import('/js/lens.js'), X = await import('/js/eye/pixel.js'), { SHARP } = await import('/js/eye/sharp.js'), { byId } = await import('/js/weapons.js');
      const VW = 1280, VH = 720, F = focalOf(VW, VH), gun = byId.kaser, rd = v => v === null ? null : +v.toFixed(3), random = Math.random; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const canvas = (w, h, o) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', o)]; }, [V, x] = canvas(VW, VH), [T, tx] = canvas(VW, VH); V.videoWidth = VW; V.videoHeight = VH;
      const [N, nx] = canvas(512, 512), nd = nx.createImageData(512, 512); for (let k = 0; k < nd.data.length; k += 4) { for (let c = 0; c < 3; c++) nd.data[k + c] = 128 + (rnd() + rnd() - 1) * 127; nd.data[k + 3] = 255; } nx.putImageData(nd, 0, 0); const LIGHT = { normal: { g: 1, cast: [1, 1, 1], n: .03 }, dark: { g: .17, cast: [1.1, 1, .8], n: .12 } }[light];
      // نفس كادر tests/hit-pixel.mjs بالظبط
      function paint(im, s, X, Y, rect) {
        const w = im.width, h = im.height, a = VW / 2 - X * s, b = VH / 2 - Y * s, ww = w * s, hh = h * s; x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.imageSmoothingQuality = 'high'; x.fillStyle = '#808080'; x.fillRect(0, 0, VW, VH);
        if (a > 0) x.drawImage(im, 0, 0, 1, h, 0, b, a, hh); if (a + ww < VW) x.drawImage(im, w - 1, 0, 1, h, a + ww, b, VW - a - ww, hh); if (b > 0) x.drawImage(im, 0, 0, w, 1, a, 0, ww, b); if (b + hh < VH) x.drawImage(im, 0, h - 1, w, 1, a, b + hh, ww, VH - b - hh);
        for (const [sx, sy, dx, dy, dw, dh] of [[0, 0, 0, 0, a, b], [w - 1, 0, a + ww, 0, VW - a - ww, b], [0, h - 1, 0, b + hh, a, VH - b - hh], [w - 1, h - 1, a + ww, b + hh, VW - a - ww, VH - b - hh]]) if (dw > 0 && dh > 0) x.drawImage(im, sx, sy, 1, 1, dx, dy, dw, dh);
        x.drawImage(im, a, b, ww, hh); if (rect) { x.fillStyle = '#5b4a3a'; const [x0, y0, x1, y1] = rect; x.fillRect(a + x0 * s, b + y0 * s, (x1 - x0) * s, (y1 - y0) * s); x.fillStyle = '#7a6550'; x.fillRect(a + x0 * s, b + y0 * s, (x1 - x0) * s, Math.max(2, 3 * s)); }
        const m = LIGHT.cast.map(c => Math.round(255 * Math.min(1, Math.pow(LIGHT.g * c, 1 / 2.2)))); if (m.some(v => v < 255)) { x.globalCompositeOperation = 'multiply'; x.fillStyle = `rgb(${m})`; x.fillRect(0, 0, VW, VH); }
        const off = [rnd() * 512 | 0, rnd() * 512 | 0]; x.globalCompositeOperation = 'lighter'; x.globalAlpha = LIGHT.n; for (let p = -off[0]; p < VW; p += 512) for (let q = -off[1]; q < VH; q += 512) x.drawImage(N, p, q); x.globalAlpha = 1; const v = Math.round(128 * LIGHT.n); x.globalCompositeOperation = 'difference'; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(0, 0, VW, VH); x.globalCompositeOperation = 'source-over';
        if (blur) { tx.clearRect(0, 0, VW, VH); tx.drawImage(V, 0, 0); x.clearRect(0, 0, VW, VH); const K = 6; for (let q = 0; q < K; q++) { x.globalAlpha = 1 / (q + 1); x.drawImage(T, (q / (K - 1) - .5) * blur, 0); } x.globalAlpha = 1; }
      }
      // موبايل وكفّين قدام الوش: نفس رسم tests/hit.mjs
      const P3 = (k, j) => ({ x: k[j * 3], y: k[j * 3 + 1], v: k[j * 3 + 2] }), mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
      function held(im, q, px) {
        const k = q.k, S = mid(P3(k, 5), P3(k, 6)), H = mid(P3(k, 11), P3(k, 12)), u = Math.max(D(P3(k, 5), P3(k, 6)), .62 * D(S, H)), face = [0, 1, 2, 3, 4].map(j => P3(k, j)).filter(p => p.v > 0), c = { x: face.reduce((s, p) => s + p.x, 0) / face.length, y: face.reduce((s, p) => s + p.y, 0) / face.length }, l = P3(k, 5), r = P3(k, 6), an = Math.atan2(l.y - r.y, l.x - r.x), W = .46 * u, h = W * .5, pw = .15 * u, ph = .2 * u;
        const d = px.getImageData(Math.max(0, c.x - u * .09), Math.max(0, c.y - u * .09), Math.max(2, u * .18), Math.max(2, u * .18)).data, si = [0, 0, 0]; for (let j = 0; j < d.length; j++) if (j % 4 < 3) si[j % 4] += d[j]; const skin = `rgb(${si.map(v => Math.round(v / (d.length / 4)))})`;
        const [C, y] = canvas(im.width, im.height); y.drawImage(im, 0, 0); y.translate(c.x, c.y); y.rotate(Math.abs(an) > Math.PI / 2 ? an - Math.PI : an); const dot = (f, a, b, p, q) => { y.fillStyle = f; y.beginPath(); y.ellipse(a, b, p, q, 0, 0, 7); y.fill(); };
        for (const s of [-1, 1]) dot(skin, s * W * .52, h * .16, pw / 2, ph / 2); y.fillStyle = '#16181b'; y.beginPath(); y.roundRect(-W / 2, -h / 2, W, h, h * .14); y.fill(); for (const o of [-.34, -.14]) dot('#2c3036', W * .4, h * o, h * .08, h * .08); for (const s of [-1, 1]) for (let j = 0; j < 3; j++) dot(skin, s * W * .44, h * (-.2 + j * .25), W * .085, h * .1); return C;
      }
      // اللعبة: Detector واحد بـworker واحد. التسخين مقفول عشان كل طلقة تاخد حكم لوحدها، والمستوى كامل غصب عن سرعة الماك
      SHARP.warm = SHARP.quiet = 1e9; SHARP.hold = 0; SHARP.every = 4000; X.PIX.limit = X.PIX.slow = 1e9; const det = new Detector(V); await det.load(); const cue = det.cue; if (!cue?.start) throw new Error('sharp مااتحمّلش'); cue.start(); det.room = () => ({ place: 'private', down: [] }); det.roster = [{ id: 'foe', name: 'foe', sig: null }];
      for (const t = performance.now(); !(cue.have.mul && cue.have.det && cue.have.sel);) { if (performance.now() - t > 90000 || cue.ban.size) throw new Error('الموديلات: ' + [...cue.ban]); cue.pump(); await new Promise(r => setTimeout(r, 30)); } console.log('# موديلات ' + JSON.stringify(Object.values(cue.have).map(h => [h.name, h.delegate, Math.round(h.ms)])));
      let raw = null; const settle = cue.settle.bind(cue); cue.settle = (s, P) => {
        const f = RAD.map(r => r * Math.PI / 180 * F), at = (M, m, dx = 0, dy = 0) => M ? f.map(r => rd(X.disc(M, m, P.vw / 2 + s.o.x + s.pts[0].x + dx, P.vh / 2 + s.o.y + s.pts[0].y + dy, r))) : null, zone = (L, sl) => { for (const o of L || []) { const z = det.zoneAt(o, (P.vw / 2 + s.pts[0].x - o.m.sx) / o.m.k, (P.vh / 2 + s.pts[0].y - o.m.sy) / o.m.k, sl ? o.torso * .03 + s.r / o.m.k : 0); if (z) return z; } return null; };
        raw = P.box ? { sel: at(P.sel, P.map), mul: at(P.mul, P.map), hair: at(P.hair, P.map), wide: zone(P.people, 1), deep: zone(P.people, 0), np: P.people?.length, side: Math.round(P.map.w), ask: P.asked, box: [P.box.x0, P.box.y0, P.box.x1, P.box.y1].map(Math.round) } : { ask: P.asked, nb: P.boxes?.length }; settle(s, P);
      };
      const wipe = () => { Object.assign(cue, { plate: null, lastBig: null, jobs: [], tank: null, dwell: null }); }, fire = (spread, a, q) => new Promise(ok => { const Q = [a / 6.283, q]; Math.random = () => Q.length ? Q.shift() : 0; const t = performance.now(); raw = null; cue.fire(gun, spread, h => { const w = h && (h.why === 'cover' ? 'cover' : h.who ? 'hit' : h.status); ok([w || 'none', h?.zone ?? null, h ? rd(h.dist) : null, raw, Math.round(performance.now() - t), h?.by ?? null]); }); Math.random = random; });
      const out = []; let done = 0; for (const o of cases) {
        const im = await createImageBitmap(await (await fetch(`/tests/data/coco/img/${o.file}`)).blob()), phones = {}; let px = null;
        for (const s of o.shots) {
          seed = (o.id * 31 + s.x * 7 + s.y * 13 + (s.d * 10 | 0)) % 2147483646 + 1; for (let z = 0; z < 4; z++) rnd(); let src = im; if (s.phone) { if (!px) { px = canvas(im.width, im.height, { willReadFrequently: true })[1]; px.drawImage(im, 0, 0); } src = phones[s.n] ||= held(im, o.people.find(p => p.n === s.n), px); }
          paint(src, s.s, s.x, s.y, s.rect); const an = rnd() * 6.283, q = rnd(), rr = Math.sqrt(q) * gun.spread * F; while (det.busy) await new Promise(r => setTimeout(r, 2));
          // العين السريعة زي 0.8: لقطة ورا لقطة لحد ما حد يبان تحت العلامة، 6 بالكتير
          Object.assign(det, { people: [], tracks: [], aim: null, at: 0, ci: 0, miss: 0, times: [] }); cue.past = []; wipe(); det.drift = null; let fr = 0; for (; fr < 6; fr++) { det.last = -1e9; await det.step(performance.now()); if (det.look()) break; }
          const A = det.look(); det.drift = () => ({ x: Math.cos(an) * rr / F, y: -Math.sin(an) * rr / F, z: -1 }); const B = det.look(); det.drift = null;
          const one = async max => { X.PIX.max = max; wipe(); const a = await fire(0, 0, 0), b = await fire(gun.spread, an, q); return [a, b]; /* نفس الكادر، فالتانية بتاخد ماسك الأولى زي رشتين ورا بعض في اللعبة */ }, h = await one(Infinity), cap = near ? await one(720) : null;
          out.push({ id: o.id, n: s.n, k: s.k, d: s.d, f: s.f, deg: s.deg, want: s.want, phone: s.phone, front: s.front, g: [A?.zone ?? null, B?.zone ?? null], h, cap });
        }
        im.close(); if (++done % 5 === 0) console.log(`# ${done}/${cases.length} صور، ${out.length} طلقة`);
      } return JSON.stringify(out);
    }, { cases: cases.filter((_, n) => n % pages === i), light: o('light', 'normal'), blur: +o('blur', 0), near: a.includes('--near'), RAD });
  };
  const all = (await Promise.all(Array.from({ length: pages }, (_, i) => shard(i)))).flatMap(s => JSON.parse(s)); writeFileSync(file + '.tmp', JSON.stringify(all)); renameSync(file + '.tmp', file); console.log(file, 'طلقات', all.length, Math.round((Date.now() - t0) / 1000) + 's'); await b.close();
}

const pc = (L, f) => L.length ? +(L.filter(f).length / L.length * 100).toFixed(1) : null;
export function rows(a) { const dir = a.find(x => !x.startsWith('--')), s = stem(a); return readdirSync(dir).filter(f => new RegExp('^' + s.replace(/[+.]/g, '\\$&') + '-\\d+\\.json$').test(f)).sort().flatMap(f => JSON.parse(readFileSync(dir + '/' + f))); }
export function judge(a) {
  const o = opts(a), R = rows(a), i = +a.includes('--scatter'), near = a.includes('--near'); if (!R.length) { console.log('مفيش تسجيل', stem(a)); return 1; } const C = Object.fromEntries(JSON.parse(readFileSync(o('data', 'tests/data/coco') + '/pixel/cases.json')).map(c => [c.id, c])), cats = r => C[r.id]?.people.find(p => p.n === r.n)?.cats || [];
  const meth = { '0.8': r => !!r.g[i], 'كود اللعبة': r => r.h[i][0] === 'hit', ...near && { 'قصّة ≤720': r => r.cap[i][0] === 'hit' }, 'خفيف': r => (r.h[i][3]?.sel?.[1] ?? 0) >= .9 }, cov = r => r.h[i][0] === 'cover'; let T;
  if (o('src', 'pixel') === 'pixel') { const all = r => cats(r).includes('all'), B = c => r => r.k === 'body' && cats(r).includes(c); T = [['كل الباينين', B('all')], ...(near ? [1.5, 1] : [3, 6, 11]).map(d => [`  ${d} متر`, r => B('all')(r) && r.d === d]), ['قاعد', B('sit')], ['جنبه حد لازق', B('touch')], ['نقط جسمه مستخبية', B('hidden')], ['باين منه جزء بس', B('part')], ['الموبايل اللي في الإيد', r => r.k === 'phone'], ['غلط جنب الجسم', r => r.k === 'ring'], ['غلط بعيد', r => r.k === 'far'], ['غلط على عفش لازق', r => r.k === 'furn'], ['حاجته (مش غلط)', r => r.k === 'carry'], ...near ? [] : [['ساتر: الباين (صح)', r => r.k === 'vis'], ['ساتر: عليه (غلط)', r => r.k === 'occ'], ...[.3, .5, .7, .9].map(f => [`  عليه، ${f * 100}%`, r => r.k === 'occ' && r.f === f])]]; }
  else { const on = r => ['head', 'body', 'limb', 'any', 'phone'].includes(r.k); T = [0, 1].flatMap(ph => [[`صح ${ph ? 'موبايل قدام الوش' : 'عادي'}`, r => on(r) && r.phone === ph], ...['head', 'body', 'limb', 'phone'].map(k => [`  ${k}`, r => r.k === k && r.phone === ph]), [`غلط جنبه ${ph ? 'موبايل' : 'عادي'}`, r => r.k === 'ring' && r.deg > .7 && r.phone === ph], [`غلط بعيد ${ph ? 'موبايل' : 'عادي'}`, r => r.k === 'far' && r.phone === ph]]); }
  console.log(`${stem(a)} ${i ? 'بالتشتيت' : 'من غير تشتيت'} · طلقات ${R.length}\n${'الحالة'.padEnd(26)}${'عدد'.padStart(6)}${Object.keys(meth).map(k => k.padStart(12)).join('')}${'«ساتر»'.padStart(10)}`); const out = {};
  for (const [n, f] of T) { const L = R.filter(f); if (!L.length) continue; out[n] = { n: L.length, ...Object.fromEntries(Object.entries(meth).map(([k, m]) => [k, pc(L, m)])), cover: pc(L, cov) }; console.log(n.padEnd(26) + String(L.length).padStart(6) + Object.keys(meth).map(k => String(out[n][k]).padStart(12)).join('') + String(out[n].cover).padStart(10)); }
  if (o('src') === 'rec') for (const ph of [0, 1]) { const L = R.filter(r => r.want && r.phone === ph), z = (f, g) => { const A = L.filter(f); return { zone: pc(A, r => g(r) === r.want), headZone: pc(A.filter(r => r.want === 'head'), r => g(r) === 'head'), headFalse: pc(A.filter(r => r.want !== 'head'), r => g(r) === 'head') }; }; out['منطقة ' + ph] = { old: z(r => r.g[i], r => r.g[i]), game: z(r => r.h[i][0] === 'hit', r => r.h[i][1]) }; console.log(ph ? 'منطقة، موبايل' : 'منطقة، عادي', JSON.stringify(out['منطقة ' + ph])); }
  const right = R.filter(r => ['body', 'phone', 'vis', 'head', 'limb', 'any'].includes(r.k)), lost = right.filter(r => r.h[i][0] !== 'hit'), why = r => { const q = r.h[i][3]; return !q ? 'مفيش حكم' : !q.side ? 'الكاشف مالقاش صندوق' : `الصغير ${q.sel[1] < .2 ? 'خلفية' : q.sel[1] < .5 ? 'نص' : 'شخص'}، الكبير ${q.mul ? q.mul[1] < .2 ? 'خلفية' : q.mul[1] < .5 ? 'نص' : 'شخص' : '-'}${q.wide ? '، والهيكل إصابة' : q.np ? '، والهيكل برّه' : '، ومفيش هيكل'}`; }, W = {}; for (const r of lost) W[why(r)] = (W[why(r)] || 0) + 1; console.log(`الضايع ${lost.length} من ${right.length}: ` + Object.entries(W).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${v}`).join(' · '));
  const ms = R.map(r => r.h[0][4]).sort((a, b) => a - b); console.log(`من الضغط للحكم على الماك (مش موبايل): p50 ${ms[ms.length >> 1]} · p95 ${ms[ms.length * .95 | 0]} مللي · مستويات ${JSON.stringify(R.reduce((c, r) => (c[r.h[0][5]] = (c[r.h[0][5]] || 0) + 1, c), {}))}`); if (o('out')) writeFileSync(o('out'), JSON.stringify(out, null, 1)); return 0;
}
