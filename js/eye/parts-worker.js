// worker كاشفات الجزء الصغير (المسار أ: EYE2.face/hand/big). بيتعمل من جوه worker العين (js/eye/parts.js)، عشان المتصفح بيسيب 4 WebGL contexts لكل worker،
// والأربعة بتوع worker العين مليانين (الهيكل والكاشف والماسكين). اتقاس على الماك: 4 هناك + 4 هنا ومفيش ولا واحد مات (Chromium وWebKit). classic عن قصد زي eye-worker.
// **كشف بس، مفيش تعرّف:** من كاشف الوش بيطلع صندوق ودرجة بس. النقط الست (عيون وأنف وبق وودان) بيحسبها الـwasm، بس مابتتقريش ومابتطلعش برّه الملف ده، ومفيش ملامح ولا بصمة بتتحسب ولا بتتخزن ولا بتتبعت.
// ومن الإيد صندوق النقط ودرجة بس. كله أرقام، والصورة بتتقفل بعد الكشف على طول.
// hmin: حد تركيب الإيد (PIX.hmin، .5 زي جوجل؛ .3 للقياس كسقف)
let mp, files, hmin = .5; const T = {}, gl = {};
const make = (name, buf, delegate) => {
  const canvas = gl[name] ||= new OffscreenCanvas(1, 1), base = { baseOptions: { modelAssetBuffer: buf, delegate }, canvas, runningMode: 'IMAGE' };
  if (name === 'face') return mp.FaceDetector.createFromOptions(files, { ...base, minDetectionConfidence: .3, minSuppressionThreshold: .3 });
  if (name === 'hand') return mp.HandLandmarker.createFromOptions(files, { ...base, numHands: 2, minHandDetectionConfidence: hmin, minHandPresenceConfidence: hmin });
  if (name === 'tri') return mp.ImageSegmenter.createFromOptions(files, { ...base, outputConfidenceMasks: true, outputCategoryMask: false });   // الصوت التالت: DeepLab-v3 (قناة person بس بتطلع)
  return mp.ObjectDetector.createFromOptions(files, { ...base, scoreThreshold: .1, maxResults: 6, categoryAllowlist: ['person'] });
};
// out (parts.js): [x0, y0, x1, y1, score] ببكسل الصورة اللي اتبعتت، وده المخرج الوحيد لكل موديل. في ملف module لوحده عشان يتختبر في node
let out;
const run = (name, img) => { const m = T[name], W = img.width, H = img.height; if (name === 'tri') { let L = null; m.segment(img, r => { L = out(name, r, W, H, hmin, false); }); return L; } return out(name, m.detect(img), W, H, hmin); };   // التالت بالـcallback زي models.seg: من غير نسخ الـ21 ماسك
const run2 = (m, c) => { let L = null; m.segment(c, r => { L = out('tri', r, c.width, c.height, hmin, false); }); return L; };
// اختبار ذاتي: الموديل بيشتغل على صورة فاضية من غير error وبيرجّع قايمة، والزمن من آخر مرة من تلاتة. الكاشف الكبير لازم يشوف العروسة (زي models.js) عشان بعض كروت الشاشة بترجّع فاضي من غير error
async function test(name, m, doll) {
  const c = new OffscreenCanvas(...Array(2).fill(name === 'big' ? 448 : name === 'tri' ? 256 : 192)), x = c.getContext('2d'); let ok = false, ms = 0;
  for (let i = 0; i < 3; i++) { x.fillStyle = '#777'; x.fillRect(0, 0, c.width, c.height); if (doll) x.drawImage(doll, 0, 0, c.width, c.height); const t = performance.now(), L = name === 'tri' ? run2(m, c) : out(name, m.detect(c), c.width, c.height, hmin); ms = performance.now() - t; ok = name === 'tri' ? (() => { let n = 0; for (let j = 0; j < c.height; j++) if (L[j * c.width + (c.width >> 1)] >= 128) n++; return n > c.height * .3 && L[3 * c.width + 3] < 64 && L[(c.height - 4) * c.width + c.width - 4] < 64; })()   /* والركنين تحت .25: ماسك كله 1 من كارت بايظ مايعدّيش */ : Array.isArray(L) && (!doll || L.some(b => b[4] >= .2 && b[3] - b[1] > c.height * .5)); }   // التالت: العروسة person على عمود النص
  return { ok, ms };
}
onmessage = async ({ data: q }) => {
  const post = (r, move) => postMessage({ ...r, id: q.id }, move || []);
  try {
    if (q.t === 'add') {
      if (q.hmin) hmin = q.hmin; mp ||= await import(q.lib + '/vision_bundle.mjs'); out ||= (await import(q.src)).out; files ||= await mp.FilesetResolver.forVisionTasks(q.lib); const b = new Uint8Array(q.buf); let best = null, why = '';
      T[q.name]?.close(); T[q.name] = null;
      for (const delegate of q.name === 'big' || q.name === 'tri' ? ['GPU', 'CPU'] : ['CPU', 'GPU']) {   // الوش والإيد صغيرين: المعالج الأول (أضمن). الكبير: الكارت الأول، والعروسة بتتأكد إنه شايف
        let t = null; try { t = { m: await make(q.name, b, delegate), delegate }; Object.assign(t, await test(q.name, t.m, q.doll)); } catch (e) { why = String(e?.message || e).slice(0, 160); t?.m?.close(); continue; }
        if (!best || t.ok > best.ok || t.ok === best.ok && t.ms < best.ms) { best?.m.close(); best = t; } else t.m.close(); if (best.ok && q.name !== 'tri') break;   // التالت: الاتنين بيتجرّبوا والأسرع اللي شايف العروسة
      }
      q.doll?.close(); if (!best?.ok) { best?.m.close(); return post({ t: 'added', r: { name: q.name, ok: false, why: why || 'مش شايف' } }); }
      T[q.name] = best.m; return post({ t: 'added', r: { name: q.name, ok: true, delegate: best.delegate, ms: Math.round(best.ms * 10) / 10 } });
    }
    // jobs: [{ name, bmp }] بالترتيب. لكل واحد قايمة صناديق وزمنه. موديل مش متركّب = null
    if (q.t === 'run') { const res = q.jobs.map(({ name, bmp }) => { try { if (!T[name]) return null; const t = performance.now(), L = run(name, bmp); return { L, ms: Math.round((performance.now() - t) * 10) / 10 }; } finally { bmp.close(); } }); return post({ t: 'ran', res, lost: Object.keys(gl).filter(n => T[n] && gl[n].getContext('webgl2')?.isContextLost()) }, res.filter(x => x?.L instanceof Uint8Array).map(x => x.L.buffer)); }
  } catch (e) { post({ t: 'err', msg: String(e?.message || e).slice(0, 200) }); }
};
