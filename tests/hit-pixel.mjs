// ميدان «الحكم بالبكسل» (HIT_PLAN 6): بيتنده من hit.mjs.   كله على test إلا لو قلت tune.
//   node tests/hit.mjs pixel [url] tests/data/coco/pixel --set=test --from=0 --to=40 [--pages=2] [--kinds=body,ring] [--every=1] [--light=normal|dark] [--blur=0]
//   بيسجّل لكل طلقة في ملف: حكم 0.8 (كود اللعبة نفسه: Core وDetector من js/ في المتصفح)، والأرقام الخام للمقترح (HIT_PLAN 3.1: كاشف ← قصّة ← ماسكين ← هيكل بـtasks-vision).
//   node tests/hit.mjs pixel-judge tests/data/coco/pixel --set=test [--light=normal] [--sweep] [--hi=.5 --lo=.2 --rad=1]
//   بيحسب الجداول من التسجيل من غير متصفح. العتبات تتغيّر هنا من غير إعادة تشغيل الموديلات.
// الطلقة: كادر 1280×720 والعلامة في النص. الصورة متكبّرة بمقاس المسافة (3 و6 و11 م)، وبرّه حدودها حواف الصورة ممدودة. التشتيت: نقطة تانية جوه دايرة تشتيت كاسر (0.57°) والاتنين بيتسجّلوا (0 = من غيره، 1 = بيه).
// الكود هنا نموذج قياس جوه tests/: اللعبة نفسها ماتغيّرتش.
import { readFileSync, writeFileSync, existsSync, readdirSync, renameSync, mkdirSync } from 'fs';

const RADII = [.25, .45, .7];   // دواير القراية بالدرجات، الوسط (.45) هو مغناطيس كاسر
const pcnt = (a, b) => b ? a / b * 100 : NaN;
function wilson(k, n) { if (!n) return [NaN, NaN]; const z = 1.96, p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [(c - m) / d * 100, (c + m) / d * 100]; }

export async function record(a) {
  const url = a.find(x => x.startsWith('http')) || 'http://127.0.0.1:8155', dir = a.find(x => !x.startsWith('http') && !x.startsWith('--')), opt = (k, d) => a.find(x => x.startsWith(`--${k}=`))?.split('=')[1] ?? d;
  const show = opt('show') ? JSON.parse(readFileSync(opt('show'))) : null, set = opt('set', 'test'), from = +opt('from', 0), to = +opt('to', 1e9), pages = +opt('pages', 2), kinds = opt('kinds', '')?.split(',').filter(Boolean), every = +opt('every', 1), light = opt('light', 'normal'), blur = +opt('blur', 0), base = opt('base', ''), tag = opt('tag', '');
  const file = show ? `${dir}/shots/${opt('name', 'show')}.jpg` : `${dir}/res-${set}-${light}${blur ? '-b' + blur : ''}${tag ? '-t' + tag : ''}${kinds.length ? '-' + kinds.join('+') : ''}-${String(from).padStart(3, '0')}.json`;
  if (existsSync(file)) { console.log('موجود', file); return; } mkdirSync(show ? dir + '/shots' : dir, { recursive: true });
  const { open } = await import('./lib.mjs'), { b, c } = await open('chromium', { w: 800, h: 800 }), t0 = Date.now();
  const cases = JSON.parse(readFileSync(`${dir}/${opt('cases', 'cases.json')}`)).filter(o => show ? !!show[o.id] : o.set === set).filter((_, n) => show || n >= from && n < to);
  const shard = async i => {
    const p = await c.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => /^#/.test(m.text()) && console.log(i, m.text(), ((Date.now() - t0) / 1000).toFixed(0) + 's')); await p.goto(url + '/css/style.css');
    return p.evaluate(async ({ i, pages, cases, kinds, every, light, blur, base, RADII, show }) => {
      const { Core } = await import(base + '/js/eye-core.js'), { Detector } = await import(base + '/js/detect.js'), { focalOf } = await import(base + '/js/lens.js');
      const { FilesetResolver, ObjectDetector, ImageSegmenter } = await import(base + '/vendor/mediapipe/vision_bundle.mjs'), files = await FilesetResolver.forVisionTasks(base + '/vendor/mediapipe');
      const VW = 1280, VH = 720, F = focalOf(VW, VH), DEG = Math.PI / 180, SPREAD = .010, RADPX = r => F * Math.tan(r * DEG);
      let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rd = v => +v.toFixed(3);
      const canvas = (w, h, o) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', o)]; };
      const [V, x] = canvas(VW, VH, { willReadFrequently: true }); V.videoWidth = VW; V.videoHeight = VH; const [T, tx] = canvas(VW, VH);
      const [N, nx] = canvas(512, 512), nd = nx.createImageData(512, 512); for (let k = 0; k < nd.data.length; k += 4) { for (let c = 0; c < 3; c++) nd.data[k + c] = 128 + (rnd() + rnd() - 1) * 127; nd.data[k + 3] = 255; } nx.putImageData(nd, 0, 0);
      const LIGHT = { normal: { g: 1, cast: [1, 1, 1], n: .03 }, dark: { g: .17, cast: [1.1, 1, .8], n: .12 } }[light];
      const core = new Core(); await core.load('GPU');
      const opt = f => ({ baseOptions: { modelAssetPath: base + '/assets/models/' + f, delegate: 'GPU' }, runningMode: 'IMAGE' });
      const detm = await ObjectDetector.createFromOptions(files, { ...opt('efficientdet_lite0.tflite'), scoreThreshold: .2, maxResults: 8, categoryAllowlist: ['person'] });
      const sel = await ImageSegmenter.createFromOptions(files, { ...opt('selfie_segmenter.tflite'), outputConfidenceMasks: true, outputCategoryMask: false }), mul = await ImageSegmenter.createFromOptions(files, { ...opt('selfie_multiclass_256x256.tflite'), outputConfidenceMasks: true, outputCategoryMask: false });
      const [E, ex] = canvas(320, 320), [Z, zx] = canvas(256, 256, { willReadFrequently: true });

      // ---- الكادر ----
      function paint(im, s, X, Y, rect) {
        const w = im.width, h = im.height, a = VW / 2 - X * s, b = VH / 2 - Y * s, ww = w * s, hh = h * s; x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.imageSmoothingQuality = 'high';
        x.fillStyle = '#808080'; x.fillRect(0, 0, VW, VH); // حواف الصورة بتتمد برّه حدودها
        if (a > 0) x.drawImage(im, 0, 0, 1, h, 0, b, a, hh); if (a + ww < VW) x.drawImage(im, w - 1, 0, 1, h, a + ww, b, VW - a - ww, hh); if (b > 0) x.drawImage(im, 0, 0, w, 1, a, 0, ww, b); if (b + hh < VH) x.drawImage(im, 0, h - 1, w, 1, a, b + hh, ww, VH - b - hh);
        for (const [sx, sy, dx, dy, dw, dh] of [[0, 0, 0, 0, a, b], [w - 1, 0, a + ww, 0, VW - a - ww, b], [0, h - 1, 0, b + hh, a, VH - b - hh], [w - 1, h - 1, a + ww, b + hh, VW - a - ww, VH - b - hh]]) if (dw > 0 && dh > 0) x.drawImage(im, sx, sy, 1, 1, dx, dy, dw, dh);
        x.drawImage(im, a, b, ww, hh);
        if (rect) { x.fillStyle = '#5b4a3a'; const [x0, y0, x1, y1] = rect; x.fillRect(a + x0 * s, b + y0 * s, (x1 - x0) * s, (y1 - y0) * s); x.fillStyle = '#7a6550'; x.fillRect(a + x0 * s, b + y0 * s, (x1 - x0) * s, Math.max(2, 3 * s)); }
        const m = LIGHT.cast.map(c => Math.round(255 * Math.min(1, Math.pow(LIGHT.g * c, 1 / 2.2)))); if (m.some(v => v < 255)) { x.globalCompositeOperation = 'multiply'; x.fillStyle = `rgb(${m})`; x.fillRect(0, 0, VW, VH); }
        const off = [rnd() * 512 | 0, rnd() * 512 | 0]; x.globalCompositeOperation = 'lighter'; x.globalAlpha = LIGHT.n; for (let p = -off[0]; p < VW; p += 512) for (let q = -off[1]; q < VH; q += 512) x.drawImage(N, p, q); x.globalAlpha = 1;
        const v = Math.round(128 * LIGHT.n); x.globalCompositeOperation = 'difference'; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(0, 0, VW, VH); x.globalCompositeOperation = 'source-over';
        if (blur) { tx.clearRect(0, 0, VW, VH); tx.drawImage(V, 0, 0); x.clearRect(0, 0, VW, VH); const K = 6; for (let q = 0; q < K; q++) { x.globalAlpha = 1 / (q + 1); x.drawImage(T, (q / (K - 1) - .5) * blur, 0); } x.globalAlpha = 1; }
      }
      // ---- 0.8: كود اللعبة نفسه. لقطة ورا لقطة بنفس اختيار القصّة (الكادر كله ثم تقريب) لحد ما حد يبان تحت العلامة (6 لقطات بالكتير) ----
      const zone0 = Detector.prototype.zoneAt;
      async function game(dx, dy) {
        const det = new Detector(V); det.core = core; det.info = { ok: true }; let fr = 0;
        for (; fr < 6; fr++) { det.last = -1e9; await det.step(performance.now()); if (det.people.length && det.look()) break; }
        const A = det.look(); det.drift = () => ({ x: dx / F, y: -dy / F, z: -1 }); const B = det.look(); return { g0: !!A, g1: !!B, z: A?.zone ?? null, fr: fr + 1, np: det.people.length, det: show ? det : null };
      }
      // ---- المقترح (3.1): كاشف على 36° حوالين العلامة، ولو مفيش 18°. وبعدها قصّة على مقاس الصندوق، وماسكين، وهيكل ----
      const read = res => res.confidenceMasks.map(m => { const f = m.getAsFloat32Array(); m.close(); return f; });
      const discs = (f, cx, cy, r256) => RADII.map(r => { const R = Math.max(1.5, r256 * RADPX(r)); let best = 0; const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(255, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(255, Math.ceil(cy + R)); for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) if ((xx - cx) ** 2 + (yy - cy) ** 2 <= R * R && f[yy * 256 + xx] > best) best = f[yy * 256 + xx]; return rd(best); });
      async function proposal(pts) {
        const cx = VW / 2, cy = VH / 2, res = { bx: null }; let t = performance.now();
        for (const deg of [36, 18]) {
          const side = Math.min(VH, 2 * F * Math.tan(deg / 2 * DEG)), sx = cx - side / 2, sy = Math.max(0, Math.min(VH - side, cy - side / 2)); ex.drawImage(V, sx, sy, side, side, 0, 0, 320, 320); core.px = null;
          const L = detm.detect(E).detections.map(d => ({ s: d.categories[0].score, x0: sx + d.boundingBox.originX * side / 320, y0: sy + d.boundingBox.originY * side / 320, x1: sx + (d.boundingBox.originX + d.boundingBox.width) * side / 320, y1: sy + (d.boundingBox.originY + d.boundingBox.height) * side / 320 }));
          const r = RADPX(.45), hit = L.filter(q => cx > q.x0 - r && cx < q.x1 + r && cy > q.y0 - r && cy < q.y1 + r).sort((a, b) => b.s - a.s)[0];
          if (hit) { res.bx = [rd(hit.s), Math.round(hit.x0), Math.round(hit.y0), Math.round(hit.x1), Math.round(hit.y1), deg, L.length]; break; } res.nb = L.length;
        }
        res.ms = [rd(performance.now() - t)]; if (!res.bx) return res;
        const [, x0, y0, x1, y1] = res.bx, side = Math.max(96, Math.min(VH, 1.25 * Math.max(x1 - x0, y1 - y0))), sx = Math.max(0, Math.min(VW - side, Math.max(cx - side + 4, Math.min((x0 + x1) / 2 - side / 2, cx - 4)))), sy = Math.max(0, Math.min(VH - side, Math.max(cy - side + 4, Math.min((y0 + y1) / 2 - side / 2, cy - 4))));
        const m = { sx, sy, w: side, h: side, k: side / 256, H: 256, vw: VW, vh: VH }; res.cut = [Math.round(sx), Math.round(sy), Math.round(side)];
        t = performance.now(); core.fit(256); core.x.drawImage(V, sx, sy, side, side, 0, 0, 256, 256); const people = core.run(core.c, m).people; res.ms.push(rd(performance.now() - t)); // الهيكل (ومعاه التفتيح لو ضلمة)
        zx.drawImage(core.c, 0, 0); t = performance.now(); const S = read(sel.segment(Z)), M = read(mul.segment(Z)); res.ms.push(rd(performance.now() - t)); res.nm = [S.length, M.length];
        const per = S.length === 1 ? S[0] : S[1], pm = M[0].map((v, j) => 1 - v), k256 = 256 / side; if (show) res.vis = { per, pm, sx, sy, side };
        res.sel = pts.map(([px, py]) => { const u = (px - sx) * k256, v = (py - sy) * k256; return [...discs(per, u, v, k256), rd(per[Math.max(0, Math.min(255, Math.round(v))) * 256 + Math.max(0, Math.min(255, Math.round(u)))])]; });
        res.mul = pts.map(([px, py]) => { const u = (px - sx) * k256, v = (py - sy) * k256; return [...discs(pm, u, v, k256), rd(pm[Math.max(0, Math.min(255, Math.round(v))) * 256 + Math.max(0, Math.min(255, Math.round(u)))])]; });
        { const [px, py] = pts[0], u = Math.max(0, Math.min(255, Math.round((px - sx) * k256))), v = Math.max(0, Math.min(255, Math.round((py - sy) * k256))); res.cls = M.map(f => rd(f[v * 256 + u])); }
        res.pz = pts.map(([px, py]) => { const u = (px - sx) / m.k, v = (py - sy) / m.k; let z = null; for (const q of people) { const zz = zone0.call({}, q, u, v, q.torso * .03); if (zz) { z = zz; break; } } return z; }); res.np = people.length; return res;
      }
      // صورة للمراجعة: أصفر = عصايات الهيكل اللي 0.8 بتحكم بيها، أخضر = ماسك selfie (فوق 0.5)، أزرق = صندوق الكاشف، مربع نقط = قصّة الماسك، دايرة حمرا = الطلقة
      function overlay(g, p, s, o) {
        const [O, ox] = canvas(VW, VH); ox.drawImage(V, 0, 0);
        if (p.vis) { const { per, sx, sy, side } = p.vis, [M, mx] = canvas(256, 256), d = mx.createImageData(256, 256); for (let j = 0; j < 65536; j++) { d.data[j * 4 + 1] = 255; d.data[j * 4 + 3] = per[j] >= .5 ? 110 : 0; } mx.putImageData(d, 0, 0); ox.drawImage(M, sx, sy, side, side); ox.setLineDash([8, 6]); ox.strokeStyle = '#fff'; ox.lineWidth = 2; ox.strokeRect(sx, sy, side, side); ox.setLineDash([]); }
        if (p.bx) { ox.strokeStyle = '#3af'; ox.lineWidth = 3; ox.strokeRect(p.bx[1], p.bx[2], p.bx[3] - p.bx[1], p.bx[4] - p.bx[2]); }
        ox.strokeStyle = '#ff0'; ox.fillStyle = '#ff0'; ox.lineWidth = 3; for (const q of g.det?.people || []) { const m = g.det.map, X = u => m.sx + u * m.k, Y = v => m.sy + v * m.k; ox.beginPath(); ox.ellipse(X(q.head.x), Y(q.head.y), q.head.r * m.k, q.head.r * m.k * .85, 0, 0, 7); ox.stroke(); for (const [a, b, r] of q.caps) { ox.lineWidth = Math.max(2, 2 * r * m.k); ox.globalAlpha = .35; ox.beginPath(); ox.moveTo(X(a.x), Y(a.y)); ox.lineTo(X(b.x), Y(b.y)); ox.lineCap = 'round'; ox.stroke(); ox.globalAlpha = 1; ox.lineWidth = 3; } }
        ox.strokeStyle = '#f22'; ox.lineWidth = 4; ox.beginPath(); ox.arc(VW / 2, VH / 2, 14, 0, 7); ox.stroke(); ox.fillStyle = 'rgba(0,0,0,.6)'; ox.fillRect(0, 0, VW, 54); ox.fillStyle = '#fff'; ox.font = '30px sans-serif';
        const sc = p.sel?.[0]?.[1], mc = p.mul?.[0]?.[1]; ox.fillText(`${s.k} ${s.d ? s.d + 'm' : ''} ${s.frac ? s.frac * 100 + '%' : ''}  |  0.8: ${g.g0 ? 'تحسب' : 'ضاع'}  |  مقترح: صندوق ${p.bx ? 'أيوه' : 'لأ'} · selfie ${sc ?? '-'} · multiclass ${mc ?? '-'} · هيكل ${p.pz?.[0] ?? '-'}`, 12, 38); return O.toDataURL('image/jpeg', .85);
      }
      const out = [], pics = []; let done = 0, last = null; const mine = cases.filter((_, n) => n % pages === i);
      for (const o of mine) {
        const im = await createImageBitmap(await (await fetch(`/tests/data/coco/img/${o.file}`)).blob()); let q = 0;
        for (const [si, s] of o.shots.entries()) {
          if (show && !show[o.id].includes(si)) continue; if (kinds.length && !kinds.includes(s.k)) continue; if (q++ % every) continue;
          seed = (o.id * 31 + s.x * 7 + s.y * 13 + s.d) % 2147483646 + 1; for (let z = 0; z < 4; z++) rnd(); paint(im, s.s, s.x, s.y, s.rect);
          const an = rnd() * 6.283, rr = Math.sqrt(rnd()) * SPREAD * F, dx = Math.cos(an) * rr, dy = Math.sin(an) * rr, t = performance.now();
          const g = await game(dx, dy), tg = performance.now() - t, p = await proposal([[VW / 2, VH / 2], [VW / 2 + dx, VH / 2 + dy]]);
          if (show) { pics.push(overlay(g, p, s, o)); continue; }
          delete p.vis; out.push({ id: o.id, n: s.n, k: s.k, d: s.d, f: s.frac, g: [+g.g0, +g.g1, g.z, g.fr, g.np], tg: Math.round(tg), ...p });
        }
        im.close(); if (++done % 5 === 0) console.log(`# ${done}/${mine.length} صور، ${out.length} طلقة`);
      }
      return show ? pics : JSON.stringify(out);
    }, { i, pages, cases, kinds, every, light, blur, base, RADII, show });
  };
  if (show) { const pics = (await Promise.all(Array.from({ length: pages }, (_, i) => shard(i)))).flat(), pg = await c.newPage(); await pg.setContent('<canvas id=c></canvas>'); const jpg = await pg.evaluate(async pics => { const c = document.getElementById('c'), W = 960, H = 540, cols = 2, rows = Math.ceil(pics.length / 2); c.width = W * cols; c.height = H * rows; const x = c.getContext('2d'); for (const [i, u] of pics.entries()) { const im = new Image(); im.src = u; await im.decode(); x.drawImage(im, (i % cols) * W, Math.floor(i / cols) * H, W, H); } return c.toDataURL('image/jpeg', .88); }, pics);
    writeFileSync(file, Buffer.from(jpg.split(',')[1], 'base64')); console.log(file, pics.length, 'لقطة'); await b.close(); return; }
  const all = (await Promise.all(Array.from({ length: pages }, (_, i) => shard(i)))).flatMap(s => JSON.parse(s));
  writeFileSync(file + '.tmp', JSON.stringify(all)); renameSync(file + '.tmp', file); console.log(file, 'طلقات', all.length); await b.close();
}

// ---------------------------------------------------------------- الحكم من التسجيل ----------------------------------------------------------------
// المقترح (3.1): كاشف بصندوق حوالين العلامة، وبعده الماسكين: الاتنين hi أو أكتر = إصابة، الاتنين أقل من lo = مفيش، غير كده الهيكل يفصل. خفيف: selfie_segmenter بحد lite.
export const RULE = { hi: .5, lo: .2, lite: .9, rad: 1 };   // rad: رقم الدايرة في RADII (1 = .45°)
export function verdict(r, p, R = RULE) {
  const sc = +!!p, bx = !!r.bx; if (!bx) return { agree: false, full: false, light: false, boxOnly: false };
  const S = r.sel[sc][R.rad], M = r.mul[sc][R.rad], pose = !!r.pz[sc], agree = S >= R.hi && M >= R.hi, none = S < R.lo && M < R.lo;
  return { boxOnly: true, agree, full: agree || (!none && pose), light: r.sel[sc][R.rad] >= R.lite, pose };
}
export function judge(a) {
  const dir = a.find(x => !x.startsWith('--')), opt = (k, d) => a.find(x => x.startsWith(`--${k}=`))?.split('=')[1] ?? d, set = opt('set', 'test'), light = opt('light', 'normal'), blur = opt('blur', '0'), scatter = a.includes('--scatter');
  const cases = Object.fromEntries(JSON.parse(readFileSync(`${dir}/cases.json`)).map(o => [o.id, o])), tag = '';
  const tg = opt('tag', ''), pre = `res-${set}-${light}${+blur ? '-b' + blur : ''}${tg ? '-t' + tg : ''}`, KS = '(?:-(?:body|ring|far|furn|carry|vis|occ|phone)(?:\\+(?:body|ring|far|furn|carry|vis|occ|phone))*)?', only = opt('kinds'), rx = new RegExp('^' + pre.replace(/[+]/g, '\\+') + KS + '-\\d+\\.json$');
  let rec = readdirSync(dir).filter(f => rx.test(f) && (!only || f.includes('-' + only.replace(/,/g, '+') + '-'))).sort().flatMap(f => JSON.parse(readFileSync(dir + '/' + f)));
  // --also=v2: طلقات العفش والساتر اتجهّزت تاني (برّه سماح المغناطيس 0.45°): الأنواع دي بتتاخد من التسجيل التاني بس
  if (opt('also')) { const pre2 = `res-${set}-${light}${+blur ? '-b' + blur : ''}-t${opt('also')}-`, more = readdirSync(dir).filter(f => f.startsWith(pre2) && f.endsWith('.json')).sort().flatMap(f => JSON.parse(readFileSync(dir + '/' + f))).map(r => ({ ...r, v2: 1 })); const re = new Set(more.map(r => r.k)); rec = [...rec.filter(r => !re.has(r.k)), ...more]; }
  if (!rec.length) { console.log('مفيش تسجيل: ' + pre); return 1; }
  const R = { ...RULE, ...Object.fromEntries(['hi', 'lo', 'lite', 'rad'].filter(k => opt(k)).map(k => [k, +opt(k)])) }; const person = r => cases[r.id].people.find(p => p.n === r.n), cats = r => person(r)?.cats || [];
  const RIGHT = new Set(['body', 'phone', 'vis']);
  const meth = { 'ضرب 0.8 (كود اللعبة)': r => !!r.g[+scatter], 'كاشف بس': (r, p) => verdict(r, p, R).boxOnly, 'الماسكين متفقين': (r, p) => verdict(r, p, R).agree, 'المقترح (كامل)': (r, p) => verdict(r, p, R).full, 'خفيف': (r, p) => verdict(r, p, R).light };
  const rows = [
    ['كل الباينين', r => r.k === 'body' && cats(r).includes('all')], ['  3 متر', r => r.k === 'body' && cats(r).includes('all') && r.d === 3], ['  6 متر', r => r.k === 'body' && cats(r).includes('all') && r.d === 6], ['  11 متر', r => r.k === 'body' && cats(r).includes('all') && r.d === 11],
    ['قاعد', r => r.k === 'body' && cats(r).includes('sit')], ['جنبه حد لازق فيه', r => r.k === 'body' && cats(r).includes('touch')], ['نقط جسمه مستخبية', r => r.k === 'body' && cats(r).includes('hidden')], ['باين منه جزء بس', r => r.k === 'body' && cats(r).includes('part')],
    ['على الموبايل اللي في الإيد', r => r.k === 'phone'],
    ['غلط: جنب الجسم (0.7 لـ2°)', r => r.k === 'ring'], ['غلط: بعيد (أكتر من 4°)', r => r.k === 'far'], ['غلط: على عفش لازق', r => r.k === 'furn'], ['حاجته اللي شايلها (مش غلط)', r => r.k === 'carry'],
    ...[.3, .5, .7, .9].flatMap(f => [[`ساتر ${f * 100}%: الجزء الباين (صح)`, r => r.k === 'vis' && r.f === f], [`ساتر ${f * 100}%: على الساتر (غلط)`, r => r.k === 'occ' && r.f === f]]),
  ];
  console.log(`${pre} · ${scatter ? 'بالتشتيت' : 'من غير تشتيت'} · عتبات hi=${R.hi} lo=${R.lo} خفيف=${R.lite} دايرة=${RADII[R.rad]}° · طلقات ${rec.length}`);
  const cell = (L, f) => { const k = L.filter(f).length, [lo, hi] = wilson(k, L.length); return `${pcnt(k, L.length).toFixed(1).padStart(5)}% [${lo.toFixed(0)}-${hi.toFixed(0)}]`; };
  console.log('الحالة'.padEnd(34), 'طلقات'.padStart(5), ...Object.keys(meth).map(k => k.slice(0, 20).padStart(24)));
  const out = {};
  for (const [name, sel] of rows) { const L = rec.filter(sel); out[name] = { n: L.length, ...Object.fromEntries(Object.entries(meth).map(([k, f]) => [k, L.length ? +pcnt(L.filter(r => f(r, scatter)).length, L.length).toFixed(1) : null])) }; console.log(name.padEnd(34), String(L.length).padStart(5), ...Object.values(meth).map(f => cell(L, r => f(r, scatter)).padStart(24))); }
  const nb = rec.filter(r => RIGHT.has(r.k) && cats(r).some(c => ['all', 'part', 'phone'].includes(c))), found = nb.filter(r => r.bx).length; console.log(`الكاشف لقى صندوق حوالين العلامة في ${pcnt(found, nb.length).toFixed(1)}% من الطلقات الصح (${found}/${nb.length}) · الحاجة لـ18°: ${nb.filter(r => r.bx?.[5] === 18).length}`);
  const ts = f => { const v = rec.map(f).filter(Number.isFinite).sort((a, b) => a - b); return v.length ? `p50 ${v[v.length >> 1].toFixed(0)} p95 ${v[Math.floor(v.length * .95)].toFixed(0)}` : '-'; }; console.log(`زمن على الماك (مش موبايل): كاشف ${ts(r => r.ms?.[0])} · هيكل ${ts(r => r.ms?.[1])} · ماسكين ${ts(r => r.ms?.[2])} · 0.8 كله للطلقة ${ts(r => r.tg)}`);
  if (opt('pick')) { // أمثلة للصورة: بيدوّر في التسجيلات العادية الكاملة (كل الطلقات بالترتيب)، ويكتب {id: [ترتيب الطلقة]} لـ: hit.mjs pixel --show=الملف
    const cnt = {}, want = [['part', r => r.k === 'body' && cats(r).includes('part') && !r.g[0] && verdict(r, false, R).full], ['sit', r => r.k === 'body' && cats(r).includes('sit') && !r.g[0] && verdict(r, false, R).full], ['vis', r => r.k === 'vis' && r.f >= .7 && !r.g[0] && verdict(r, false, R).full], ['occ', r => r.k === 'occ' && r.f >= .5 && r.g[0] && !verdict(r, false, R).full], ['furn', r => r.k === 'furn' && verdict(r, false, R).full], ['phone', r => r.k === 'phone' && !r.g[0] && verdict(r, false, R).full]].filter(([k]) => !opt('names') || opt('names').split(',').includes(k)), pick = {}, got = {};
    for (const r of rec) { if (opt('also') && !r.v2) continue; const i = cnt[r.id] = (cnt[r.id] ?? -1) + 1; for (const [k, f] of want) if (!got[k] && f(r)) { got[k] = 1; (pick[r.id] ||= []).push(i); } }
    writeFileSync(opt('pick'), JSON.stringify(pick)); console.log('اتاخدت:', Object.keys(got).join(' '), JSON.stringify(pick)); }
  if (opt('out')) writeFileSync(opt('out'), JSON.stringify({ pre, scatter, R, out }, null, 1));
  if (a.includes('--sweep')) sweep(rec, cats, scatter);
  return 0;
}
// بحث عن العتبات على tune: الهدف صح الباينين عالي بشرط غلط جنب الجسم مايعدّيش حد ونقطة تقريبًا على الحالي
function sweep(rec, cats, scatter) {
  const good = rec.filter(r => r.k === 'body' && cats(r).includes('all')), part = rec.filter(r => r.k === 'body' && cats(r).includes('part')), ring = rec.filter(r => r.k === 'ring'), far = rec.filter(r => r.k === 'far'), furn = rec.filter(r => r.k === 'furn'), occ = rec.filter(r => r.k === 'occ');
  console.log('\nبحث العتبات (الأعمدة: صح الباينين / باين جزء / غلط جنب / غلط بعيد / عفش / ساتر):');
  const L = [];
  for (const rad of [0, 1, 2]) for (const hi of [.4, .5, .6, .7, .8]) for (const lo of [.05, .1, .2, .3, .4]) { if (lo >= hi) continue; const R = { ...RULE, hi, lo, rad }, f = (A, name = 'full') => pcnt(A.filter(r => verdict(r, scatter, R)[name]).length, A.length); L.push({ rad, hi, lo, g: f(good), p: f(part), ring: f(ring), far: f(far), furn: f(furn), occ: f(occ) }); }
  L.sort((a, b) => (b.g - 4 * b.ring - 4 * b.far - 2 * b.furn - 2 * b.occ) - (a.g - 4 * a.ring - 4 * a.far - 2 * a.furn - 2 * a.occ));
  for (const o of L.slice(0, 10)) console.log(`دايرة ${RADII[o.rad]}° hi ${o.hi} lo ${o.lo}:`, [o.g, o.p, o.ring, o.far, o.furn, o.occ].map(v => v.toFixed(1).padStart(6)).join(' '));
  for (const lite of [.5, .7, .8, .9, .95]) for (const rad of [0, 1, 2]) { const R = { ...RULE, lite, rad }, f = A => pcnt(A.filter(r => verdict(r, scatter, R).light).length, A.length); console.log(`خفيف دايرة ${RADII[rad]}° حد ${lite}:`, [good, part, ring, far, furn, occ].map(A => f(A).toFixed(1).padStart(6)).join(' ')); }
}
