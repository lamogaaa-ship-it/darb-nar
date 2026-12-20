// classic worker عن قصد: محمّل MediaPipe بيستخدم importScripts، ودي ممنوعة في الـmodule workers.
let core, eyes;
onmessage = async ({ data: m }) => {
  try {
    if (m.t === 'load') {
      if (typeof OffscreenCanvas === 'undefined' || !new OffscreenCanvas(1, 1).getContext('webgl2')) throw new Error('no worker canvas');
      const { Core } = await import('./eye-core.js'); core = new Core(); postMessage({ t: 'ready', info: await core.load(m.force) });
    }
    if (m.t === 'run') { let r; try { r = core.run(m.bmp, m.map); } finally { m.bmp?.close(); } postMessage({ t: 'res', ...r }); }
    // الحكم بالبكسل (EYE2.pixel بس): model = موديل واحد من الصفحة، sharp = حكم على كادر. v: رقم النسخة على عنوان الملف. r لوحدها عشان رد متأخر مايتفهمش إنه رد test
    if (m.t === 'model') { eyes ||= new (await import('./eye/models.js' + m.v)).Models(core); postMessage({ t: 'model', r: await eyes.add(m.name, m.buf) }); }
    if (m.t === 'sharp') { let r; try { r = eyes.run(m); } finally { m.bmp?.close(); } postMessage({ t: 'sharp', ...r }, [r.sel, r.mul, r.hair].filter(Boolean).map(a => a.buffer)); }
    if (m.t === 'test') postMessage({ t: 'tested', ...core.test() });
  } catch (e) { postMessage({ t: 'err', at: m.t, msg: String(e?.message || e) }); }
};
