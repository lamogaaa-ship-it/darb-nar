// python3 .claude/slot.py heavy node tests/video-mode.mjs <url> [عدد الصور=40]. تجربة (مش جزء من اللعبة): الهيكل VIDEO قصاد IMAGE على قصّة ثابتة على مقاس الشخص (زي detect.js fit)، نفس الكادر 12 مرة. الزمن والإيجاد. صفحة واحدة، كارت الشاشة، tune بس.
import { readFileSync } from 'fs';
import { open } from './lib.mjs';
const url = process.argv[2], root = 'tests/data/coco', C = JSON.parse(readFileSync(`${root}/pixel/cases.json`)).filter(c => c.set === 'tune').slice(0, +(process.argv[3] || 40));
const jobs = []; for (const c of C) { const seen = new Set(); for (const s of c.shots) { const k = s.n + '/' + s.d; if (s.k !== 'body' || seen.has(k)) continue; seen.add(k); const p = c.people.find(p => p.n === s.n); jobs.push({ file: c.file, x: s.x, y: s.y, s: s.s, box: p.box, cats: p.cats }); } }
const { b, c } = await open('chromium', { w: 800, h: 800 }), p = await c.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); await p.goto(url + '/css/style.css');
const r = await p.evaluate(async jobs => {
  const { FilesetResolver, PoseLandmarker } = await import('/vendor/mediapipe/vision_bundle.mjs'), files = await FilesetResolver.forVisionTasks('/vendor/mediapipe');
  const mk = mode => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: '/assets/models/pose_landmarker_lite.task', delegate: 'GPU' }, runningMode: mode, numPoses: 3, minPoseDetectionConfidence: .45, minPosePresenceConfidence: .45 });
  const I = await mk('IMAGE'), V = await mk('VIDEO'), VW = 1280, VH = 720, F = document.createElement('canvas'); F.width = VW; F.height = VH; const x = F.getContext('2d'), K = document.createElement('canvas'), kx = K.getContext('2d', { willReadFrequently: true });
  let ts = 1; const out = [];
  for (const j of jobs) {
    const im = await createImageBitmap(await (await fetch('/tests/data/coco/img/' + j.file)).blob()), a = VW / 2 - j.x * j.s, bb = VH / 2 - j.y * j.s; x.fillStyle = '#808080'; x.fillRect(0, 0, VW, VH); x.drawImage(im, a, bb, im.width * j.s, im.height * j.s);
    const T = { x0: a + j.box[0] * j.s, y0: bb + j.box[1] * j.s, x1: a + (j.box[0] + j.box[2]) * j.s, y1: bb + (j.box[1] + j.box[3]) * j.s }, cx = VW / 2, cy = VH / 2, M = 720, w = Math.min(M, Math.max(M * .3, 2.4 * Math.max(cx - T.x0, T.x1 - cx), 2.4 * Math.max(cy - T.y0, T.y1 - cy) / 1.5)), h = Math.min(VH, w * 1.5), H = Math.round(256 * h / w);
    K.width = 256; K.height = H; kx.drawImage(F, (VW - w) / 2, (VH - h) / 2, w, h, 0, 0, 256, H);
    const found = res => res.landmarks.some(l => { const sx = (l[11].x + l[12].x + l[23].x + l[24].x) / 4 * w + (VW - w) / 2, sy = (l[11].y + l[12].y + l[23].y + l[24].y) / 4 * h + (VH - h) / 2; return sx > T.x0 && sx < T.x1 && sy > T.y0 && sy < T.y1; });
    const run = f => { const t = []; let ok = 0; for (let i = 0; i < 12; i++) { const t0 = performance.now(), res = f(); t.push(performance.now() - t0); if (i >= 2) ok += found(res); } return { ms: t.slice(2).sort((p, q) => p - q)[5], ok: ok / 10 }; };
    out.push({ cats: j.cats, img: run(() => I.detect(K)), vid: run(() => V.detectForVideo(K, ts += 33)) }); im.close();
  }
  return out;
}, jobs);
await b.close();
const avg = (L, f) => +(L.reduce((s, q) => s + f(q), 0) / L.length).toFixed(2), all = r.filter(q => q.cats.includes('all'));
console.log(JSON.stringify({ frames: r.length, image_ms: avg(r, q => q.img.ms), video_ms: avg(r, q => q.vid.ms), image_found: avg(r, q => q.img.ok), video_found: avg(r, q => q.vid.ok), all_image_found: avg(all, q => q.img.ok), all_video_found: avg(all, q => q.vid.ok), part_image: avg(r.filter(q => q.cats.includes('part')), q => q.img.ok), part_video: avg(r.filter(q => q.cats.includes('part')), q => q.vid.ok) }));
