// worker صفحة قياس الموديلات (models.html). classic worker زي worker اللعبة: محمّل MediaPipe بيستخدم importScripts.
// مابتتحمّلش من الرئيسية ولا من اللعب. الصورة بتيجي من الصفحة وبتفضل هنا، ومفيش حاجة بتتبعت لأي مكان.
// الرسايل: frame (صورة الكادر) · load (موديلات + كارت/معالج) · one (موديل واحد n مرة) · chain (خطوات ورا بعض على قصّة واحدة) · close
const BASE = new URL('../../', self.location.href), MODELS = {
  det: ['assets/models/efficientdet_lite0.tflite', 'detector'], sel: ['assets/models/selfie_segmenter.tflite', 'seg'],
  mul: ['assets/models/selfie_multiclass_256x256.tflite', 'seg'], pose: ['assets/models/pose_landmarker_lite.task', 'pose'],
};
let mp, files, frame, FW = 1280, FH = 720; const live = {}, cv = {}, gl = {}; // gl: كانفاس واحد ثابت لكل موديل. المتصفح مسموح له بـ4 WebGL في الـworker، والخامس بيموّت الأقدم (اتقاس على WebKit وChromium)، وSafari مابيرجّعش المكان بعد القفل
const now = () => performance.now(), canvas = n => (cv[n] ||= new OffscreenCanvas(256, 256));

async function lib() { if (!mp) { mp = await import(new URL('vendor/mediapipe/vision_bundle.mjs', BASE).href); files = await mp.FilesetResolver.forVisionTasks(new URL('vendor/mediapipe', BASE).href); } }
async function make(name, delegate) {
  const [path, kind] = MODELS[name], baseOptions = { modelAssetPath: new URL(path, BASE).href, delegate }, canvas = gl[name] ||= new OffscreenCanvas(1, 1);
  if (kind === 'detector') return mp.ObjectDetector.createFromOptions(files, { baseOptions, canvas, runningMode: 'IMAGE', scoreThreshold: .2, maxResults: 6, categoryAllowlist: ['person'] });
  if (kind === 'seg') return mp.ImageSegmenter.createFromOptions(files, { baseOptions, canvas, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true });
  return mp.PoseLandmarker.createFromOptions(files, { baseOptions, canvas, runningMode: 'IMAGE', numPoses: 3, minPoseDetectionConfidence: .45, minPosePresenceConfidence: .45 });
}
// القصّة: مربع حوالين الصندوق (1.25 × أكبر ضلع، من 96 لـ720)، أو نص الكادر لو مفيش صندوق
function crop(box) {
  const side = box ? Math.max(96, Math.min(720, 1.25 * Math.max(box[2] - box[0], box[3] - box[1]))) : 640, cx = box ? (box[0] + box[2]) / 2 : FW / 2, cy = box ? (box[1] + box[3]) / 2 : FH / 2;
  return [Math.max(0, Math.min(FW - side, cx - side / 2)), Math.max(0, Math.min(FH - side, cy - side / 2)), side];
}
function draw(name, c, size) { const k = canvas(name); if (k.width !== size) k.width = k.height = size; k.getContext('2d').drawImage(frame, c[0], c[1], c[2], c[2], 0, 0, size, size); return k; }
// ملاحظة: الكاشف بياخد قصّة أوسع (640 بكسل كادر) والباقي على مقاس الشخص مصغّرة لـ256 (عرض الكشف في اللعبة CW)
function input(name, box) { return name === 'det' ? draw(name, crop(null), 640) : draw(name, crop(box), 256); }

function run(name, box) {
  const m = live[name], k = input(name, box), t0 = now(); let t1, t2, extra = {};
  if (name === 'det') { const r = m.detect(k); t1 = t2 = now(); const d = r.detections.filter(x => x.categories[0]?.categoryName === 'person').sort((a, b) => b.categories[0].score - a.categories[0].score)[0];
    const c = crop(null); extra = { found: r.detections.length, box: d ? [c[0] + d.boundingBox.originX * c[2] / 640, c[1] + d.boundingBox.originY * c[2] / 640, c[0] + (d.boundingBox.originX + d.boundingBox.width) * c[2] / 640, c[1] + (d.boundingBox.originY + d.boundingBox.height) * c[2] / 640] : null }; }
  else if (name === 'pose') { const r = m.detect(k); t1 = t2 = now(); extra = { found: r.landmarks.length }; }
  else { const r = m.segment(k); t1 = now(); let s = 0; for (const x of r.confidenceMasks) { s += x.getAsFloat32Array()[0]; x.close(); } t2 = now(); extra = { masks: r.confidenceMasks.length, s }; }
  return { ms: t2 - t0, run: t1 - t0, read: t2 - t1, ...extra };
}

onmessage = async ({ data: m }) => {
  try {
    if (m.t === 'frame') { frame?.close?.(); frame = m.bmp; FW = frame.width; FH = frame.height; return postMessage({ t: 'ok', id: m.id }); }
    if (m.t === 'load') {
      await lib(); const times = {}, got = {};
      for (const [name, delegate] of Object.entries(m.models)) {
        postMessage({ t: 'at', what: `تحميل ${name} (${delegate})` }); live[name]?.close(); delete live[name];
        const t = now(); try { live[name] = await make(name, delegate); times[name] = now() - t; got[name] = delegate; } catch (e) { times[name] = null; got[name] = 'فشل: ' + String(e?.message || e).slice(0, 120); }
      }
      return postMessage({ t: 'ok', id: m.id, times, got });
    }
    if (m.t === 'one') { // n كشف بعد warm كشف تسخين، على نفس الصورة
      const rows = []; let box = null;
      for (let i = 0; i < m.warm + m.n; i++) { const r = run(m.name, m.name === 'det' ? null : m.box); if (i >= m.warm) rows.push(r); if (r.box) box = r.box; }
      return postMessage({ t: 'ok', id: m.id, rows, box, found: rows.at(-1)?.found, masks: rows.at(-1)?.masks });
    }
    if (m.t === 'chain') { // خطوات ورا بعض، والصندوق من الكاشف بيدخل في اللي بعده
      let box = m.box || null; const parts = {}, info = {};
      for (const name of m.steps) { const r = run(name, box); parts[name] = r.ms; if (name === 'det') { box = r.box; info.found = r.found; info.fallback = !r.box; } }
      return postMessage({ t: 'ok', id: m.id, parts, box, ...info });
    }
    if (m.t === 'close') { for (const n in live) { live[n].close(); delete live[n]; } return postMessage({ t: 'ok', id: m.id }); }
  } catch (e) { postMessage({ t: 'err', id: m.id, at: m.t, msg: String(e?.message || e) }); }
};
