// classic worker عن قصد: محمّل MediaPipe بيستخدم importScripts، ودي ممنوعة في الـmodule workers.
let core;
onmessage = async ({ data: m }) => {
  try {
    if (m.t === 'load') {
      if (typeof OffscreenCanvas === 'undefined' || !new OffscreenCanvas(1, 1).getContext('webgl2')) throw new Error('no worker canvas');
      const { Core } = await import('./eye-core.js'); core = new Core(); postMessage({ t: 'ready', info: await core.load(m.force) });
    }
    if (m.t === 'run') { let r; try { r = core.run(m.bmp, m.map); } finally { m.bmp?.close(); } postMessage({ t: 'res', ...r }); }
    if (m.t === 'test') postMessage({ t: 'tested', ...core.test() });
  } catch (e) { postMessage({ t: 'err', at: m.t, msg: String(e?.message || e) }); }
};
