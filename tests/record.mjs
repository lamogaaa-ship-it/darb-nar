// بيعدّي صور الأشخاص الحقيقيين (tests/data، مش في المستودع) على كاميرا وهمية وعلى كشف اللعبة، ويسجّل اللي الكشف شافه.
// node tests/record.mjs [url] out.json [--nolift]      وبعدها: node tests/acc.mjs out.json
import { open } from './lib.mjs';
import { writeFileSync } from 'fs';
const a = process.argv.slice(2), url = a.find(x => x.startsWith('http')) || 'http://127.0.0.1:8080', file = a.find(x => x.endsWith('.json'));
const { b, c } = await open('chromium', { w: 800, h: 800 }), p = await c.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); await p.goto(url + '/css/style.css');
const out = await p.evaluate(async ({ nolift }) => {
  const { Core } = await import(location.origin + '/js/eye-core.js'), { Detector } = await import(location.origin + '/js/detect.js'), man = await (await fetch('/tests/data/manifest.json')).json();
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, NOISE = Float32Array.from({ length: 1 << 20 }, () => rnd() + rnd() - 1);
  const by = {}; for (const m of man) (by[m.person] ||= []).push(m); for (const k in by) by[k].sort((a, b) => a.t - b.t);
  const imgs = {}, img = async f => imgs[f] ||= await createImageBitmap(await (await fetch(`/tests/data/${f.startsWith('frames/') ? f : 'frames/' + f}`)).blob());
  const core = new Core(); await core.load('GPU'); core.noLift = nolift; core.keep = true;
  // الإضاءة: g للظلمة، cast لون اللمبة، n حبوب الحساس
  const LIGHT = { normal: { g: 1, cast: [1, 1, 1], n: 4 }, warm: { g: .8, cast: [1.12, 1, .72], n: 6 }, cool: { g: 1.1, cast: [.86, .98, 1.16], n: 4 }, dim: { g: .38, cast: [1.06, 1, .86], n: 12 }, dark: { g: .17, cast: [1.1, 1, .8], n: 12 } };
  const V = document.createElement('canvas'); V.width = V.videoWidth = 720; V.height = V.videoHeight = 1280; const x = V.getContext('2d', { willReadFrequently: true });
  // كادر موبايل: جسم الشخص في النص، وطوله tall من ارتفاع الشاشة
  async function frame(m, L, flip, tall) {
    const im = await img(m.file), [bx, by, bw, bh] = m.box, k = 1280 * tall / bh * (1 + (rnd() - .5) * .06), cx = bx + bw / 2 + (rnd() - .5) * bw * .06, cy = by + bh * .36 + (rnd() - .5) * bh * .03;
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#808080'; x.fillRect(0, 0, 720, 1280); x.setTransform(flip ? -k : k, 0, 0, k, flip ? 360 + cx * k : 360 - cx * k, 640 - cy * k); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0);
    const d = x.getImageData(0, 0, 720, 1280), a = d.data, g = L.g * (1 + (rnd() - .5) * .1), T = [0, 1, 2].map(c => Float32Array.from({ length: 256 }, (_, i) => 255 * Math.pow(Math.min(1, Math.pow(i / 255, 2.2) * g * L.cast[c]), 1 / 2.2))); let r = Math.floor(rnd() * NOISE.length);
    for (let i = 0; i < a.length; i += 4) for (let c = 0; c < 3; c++) a[i + c] = T[c][a[i + c]] + NOISE[r = (r + 7) & 1048575] * L.n * 1.6; x.putImageData(d, 0, 0);
  }
  const slim = p => { const { p: pts, box, ...o } = p; return JSON.parse(JSON.stringify(o, (k, v) => typeof v === 'number' ? +v.toFixed(4) : v)); };
  async function watch(list, L, flip, tall) {
    const det = new Detector(V), rec = [], take = det.take.bind(det); det.core = core; det.info = { ok: true }; det.take = (pp, m, s, ms) => { rec.push({ people: pp.map(slim), m }); take(pp, m, s, ms); };
    for (const m of list) { await frame(m, L, flip, tall); det.last = -1e9; await det.step(performance.now()); } return rec;
  }
  const P = {};
  for (const k in by) {
    const L = by[k], nE = Math.max(2, Math.round(L.length * .35)), E = L.slice(0, nE), T = L.slice(nE), q = P[k] = { e: {}, t: {} };
    for (const l of ['normal', 'dark']) q.e[l] = await watch(Array.from({ length: 13 }, (_, i) => E[i % nE]), LIGHT[l], false, .8);
    for (const l in LIGHT) { q.t[l] = []; for (const m of T) q.t[l].push(await watch([m, m, m, m, m], LIGHT[l], false, [.75, .5, .32][q.t[l].length % 3])); }
    q.t.mirror = []; for (const m of T) q.t.mirror.push(await watch([m, m, m, m, m], LIGHT.normal, true, .6));
  }
  return JSON.stringify(P);
}, { nolift: a.includes('--nolift') });
writeFileSync(file, out); console.log(file, (out.length / 1e6).toFixed(1) + 'MB'); await b.close();
