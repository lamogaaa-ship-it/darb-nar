// classic worker عن قصد: محمّل MediaPipe بيستخدم importScripts، ودي ممنوعة في الـmodule workers.
// CAM2.crop: الكادر ممكن ييجي { lo, hi } (js/eye/frame.js) بدل ImageBitmap. ده classic worker (مفيش import ثابت)، فالقفل هنا بنفس شكل shut() في frame.js
const shut = B => { if (B?.lo) { B.lo.close(); B.hi.close(); } else B?.close?.(); };
let core, eyes, dead, pixel = false;   // pixel: قرار الصفحة (EYE2.pixel بعد ?pixel=0) من رسالة load. عنوان الـworker مش عنوان الصفحة، فمابنقراش location هنا
// كل رد عليه رقم السؤال (id)، عشان تركيب موديل طويل والكشف العادي يمشوا جنب بعض من غير ما ردودهم تتلخبط
onmessage = async ({ data: m }) => {
  const postMessage = (r, move) => self.postMessage({ ...r, id: m.id }, move || []);
  try {
    if (m.t === 'load') {
      if (typeof OffscreenCanvas === 'undefined' || typeof WebGL2RenderingContext === 'undefined') throw new Error('no worker canvas');
      pixel = !!m.pixel; const eye = await import('./eye-core.js'); dead = eye.dead; core = new eye.Core(); postMessage({ t: 'ready', info: await core.load(m.force) });
    }
    if (m.t === 'run') { let r; try { r = core.run(m.bmp, m.map); } finally { shut(m.bmp); } postMessage({ t: 'res', ...r, lost: eyes ? eyes.lost() : dead(core.gl) ? ['pose'] : [] }); }
    // الحكم بالبكسل (EYE2.pixel بس): model = موديل واحد من الصفحة، sharp = حكم على كادر. v: رقم النسخة على عنوان الملف. r لوحدها عشان رد متأخر مايتفهمش إنه رد test
    if ((m.t === 'model' || m.t === 'sharp' || m.t === 'scan') && !pixel) throw new Error('pixel off');
    if (m.t === 'model') { eyes ||= new (await import('./eye/models.js' + m.v)).Models(core); const r = await eyes.add(m.name, m.buf, m.low); postMessage({ t: 'model', r: { ...r, lost: eyes.lost() } }); }
    if (m.t === 'sharp') { let r; try { r = await eyes.run(m); } catch (e) { if (!eyes.lost().length) throw e; r = {}; } finally { shut(m.bmp); } r.lost = eyes.lost(); postMessage({ t: 'sharp', ...r }, [r.sel, r.mul, r.hair, r.fine?.sel, r.fine?.mul].filter(Boolean).map(a => a.buffer)); }
    // العين السريعة بالصناديق (EYE2.fast): الكاشف لوحده على قصّة واسعة. null = الكاشف مش متركّب
    if (m.t === 'scan') { let r; try { r = await eyes?.scan(m.bmp, m.map) ?? null; } finally { shut(m.bmp); } postMessage({ t: 'scan', r, lost: eyes ? eyes.lost() : [] }); }
    if (m.t === 'test') postMessage({ t: 'tested', ...core.test(), lost: eyes?.lost() });
  } catch (e) { postMessage({ t: 'err', at: m.t, msg: String(e?.message || e) }); }
};
