// الخط السينمائي (js/cine): مكان النقط في الوضعين، التبديل من غير سواد، خريطة المكان، معرض الأشكال، وزمن الفريم. محاكاة على الماك.
//   node tests/cine.mjs http://127.0.0.1:8092      ONLY=match|switch|first|room|clear|lost|flash|fx|gallery|view|night|looks|game|build|perf (بفاصلة)   KIND=webkit   OUT=فولدر الصور   PANO=/src/صورة.jpg (بانوراما CC0 من غير ناس)
//   flash: NAMES=regex للحالات   RATE=10,5,4   PHASE=0,1,2,3   Q=2,1 (العدّاد tests/meter.js، نفس بتاع fx.mjs)
//   perf وbuild: BASE=رابط النسخة القديمة، بالتبادل وبإبطاء المعالج SLOW مرات. شغّله لوحده (slot.py timing)
import { open, quit } from './lib.mjs';
import { mkdirSync, writeFileSync } from 'fs';
import { inflateSync } from 'zlib';
const url = process.argv[2] || 'http://127.0.0.1:8080', out = process.env.OUT, only = (process.env.ONLY || 'match,switch,room').split(','), PANO = process.env.PANO || ''; let bad = 0; if (out) mkdirSync(out, { recursive: true });
const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v)); };

// PNG من غير مكتبات: بكسلات اللقطة زي ما المتصفح ركّبها (الفيديو والـcanvas مع بعض)
function png(b) {
  let p = 8, w, h, ch, z = []; while (p < b.length) { const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ch = d[9] === 6 ? 4 : 3; } if (t === 'IDAT') z.push(d); p += 12 + n; }
  const r = inflateSync(Buffer.concat(z)), s = w * ch, o = Buffer.alloc(s * h); for (let y = 0; y < h; y++) { const f = r[y * (s + 1)]; for (let x = 0; x < s; x++) { const a = x >= ch ? o[y * s + x - ch] : 0, u = y ? o[(y - 1) * s + x] : 0, c = x >= ch && y ? o[(y - 1) * s + x - ch] : 0, q = a + u - c, A = Math.abs(q - a), B = Math.abs(q - u), C = Math.abs(q - c); o[y * s + x] = r[y * (s + 1) + 1 + x] + [0, a, u, (a + u) >> 1, A <= B && A <= C ? a : B <= C ? u : c][f]; } } return { w, h, ch, d: o };
}

// كاميرا وهمية: window.__cam = { w, h, draw(x, W, H) }. لو فيه بانوراما: منظر حقيقي بنفس زاوية العدسة، ولفّة الموبايل بتلفّه
function fake(o) {
  window.__yaw = 0; window.__pitch = 0; const dots = window.__dots = [[.5, .5], [.31, .36], [.7, .33], [.36, .68], [.66, .7], [.5, .28], [.43, .58]];
  MediaDevices.prototype.getUserMedia = async () => {
    const W = o.w, H = o.h, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); let view = null;
    if (o.pano) {
      const g = document.createElement('canvas'); g.width = W; g.height = H; const gl = g.getContext('webgl2', { preserveDrawingBuffer: true }), img = new Image(); img.src = o.pano; await img.decode(); const sh = (t, s) => { const q = gl.createShader(t); gl.shaderSource(q, '#version 300 es\n' + s); gl.compileShader(q); return q; }, P = gl.createProgram();
      gl.attachShader(P, sh(gl.VERTEX_SHADER, 'void main(){ gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1., 0., 1.); }')); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, 'precision highp float; out vec4 o; uniform sampler2D t; uniform vec2 r, a; uniform float f; void main(){ vec3 d = normalize(vec3((gl_FragCoord.xy - r * .5) / f, -1.)); d.yz = mat2(cos(a.y), sin(a.y), -sin(a.y), cos(a.y)) * d.yz; d.xz = mat2(cos(a.x), sin(a.x), -sin(a.x), cos(a.x)) * d.xz; o = texture(t, vec2(atan(d.x, -d.z) / 6.2831853 + .5, .5 - asin(d.y) / 3.14159265)); }')); gl.linkProgram(P); gl.useProgram(P);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const L = n => gl.getUniformLocation(P, n); gl.uniform2f(L('r'), W, H); gl.uniform1f(L('f'), Math.max(W, H) / 2 / Math.tan(32.5 * Math.PI / 180)); view = () => { gl.uniform2f(L('a'), window.__yaw + (o.yaw || 0), window.__pitch); gl.drawArrays(gl.TRIANGLES, 0, 3); return g; };
    }
    let tick = 0; const dust = o.noise ? [0, 1, 2, 3].map(() => { const n = document.createElement('canvas'); n.width = W / 2; n.height = H / 2; const y = n.getContext('2d'), d = y.createImageData(n.width, n.height); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() < .5 ? 0 : 255; d.data[i] = v; d.data[i + 1] = Math.random() < .7 ? v : 255 - v; d.data[i + 2] = Math.random() < .5 ? v : 255 - v; d.data[i + 3] = Math.random() * 26; } y.putImageData(d, 0, 0); return n; }) : null;
    const draw = () => {
      if (o.kind === 'dots') { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); for (const [a, b] of dots) { x.fillStyle = '#fff'; x.beginPath(); x.arc(a * W, b * H, 9, 0, 7); x.fill(); } return; }
      if (o.kind === 'black') { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); return; }
      x.filter = window.__tone || 'none'; if (view) x.drawImage(view(), 0, 0); else if (o.kind !== 'doll') { x.fillStyle = '#8c8f92'; x.fillRect(0, 0, W, H); }
      for (const f of window.__fig || []) window.figure?.(x, W, H, { bg: false, ...f }); if (o.kind === 'doll') window.figure(x, W, H, {}); x.filter = 'none'; if (dust) x.drawImage(dust[tick++ % 4], 0, 0, W, H); // ضلمة: ألوان هادية وnoise زي حساس الموبايل
    }, id = setInterval(draw, 33); draw(); const s = c.captureStream(30), t = s.getVideoTracks()[0], stop = t.stop.bind(t); t.stop = () => { clearInterval(id); stop(); }; return s;
  };
  // لفّة الموبايل: نفس اللي الحساس كان هيكتبه
  window.__turn = (deg, pitch = 0) => { const { mo, THREE } = __dn, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch * Math.PI / 180, -deg * Math.PI / 180, 0, 'YXZ')); window.__yaw = deg * Math.PI / 180; window.__pitch = pitch * Math.PI / 180; mo.on = true; mo.raw.copy(q); mo.quat.copy(q); mo.log.push({ t: performance.now(), q }); if (mo.log.length > 60) mo.log.shift(); };
}
async function game(opt = {}, { mode = 'solo', w = 915, h = 412, base = url, q = '', init } = {}) {
  const s = await open(process.env.KIND || 'chromium', { w, h }), p = await s.c.newPage(); p.setDefaultTimeout(60000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text() + m.location().url) || m.type() === 'warning' && /THREE|WebGL|GL_|cine|fx/.test(m.text())) p.errs.push(m.text().slice(0, 300)); });
  await p.addInitScript({ path: new URL('figure.js', import.meta.url).pathname }); await p.addInitScript(fake, { w: 1280, h: 720, ...opt }); if (init) await p.addInitScript(init); await p.goto(`${base}/?debug${q}`); await p.waitForFunction(() => window.__dn?.gun.gun); await p.evaluate(() => { __dn.pc.off = true; }); // من غير تنزيل الجودة لوحدها
  await p.tap(mode === 'lab' ? '#go-lab' : '#go-solo'); await p.waitForFunction(m => __dn.S.mode === m && __dn.S.screen === 'hud' && document.getElementById('cam').readyState > 1 && !document.getElementById('load').classList.contains('on'), mode); return { ...s, p };
}
const frames = (p, n = 2) => p.evaluate(n => new Promise(ok => { const f = () => n-- > 0 ? requestAnimationFrame(f) : ok(); f(); }), n), quality = (p, q) => p.evaluate(q => { document.body.dataset.q = q; }, q), settle = (p, q) => p.waitForFunction(q => q ? __dn.cine.mode === q && __dn.cine.show === 1 : __dn.cine.mode === 0, q);
const bare = p => p.addStyleTag({ content: '#hud>*,#turn,#toast{visibility:hidden!important}' });

if (only.includes('match')) for (const [name, vw, vh, w, h] of [['بالعرض 16:9', 1280, 720, 915, 412], ['بالعرض والكاميرا 4:3', 960, 720, 844, 390], ['بالطول', 720, 1280, 412, 915]]) {
  const { b, p } = await game({ kind: 'dots', w: vw, h: vh }, { w, h }); await bare(p); let worst = 0, n = 0; const all = [];
  await p.evaluate(() => { const { S, drones, gun, cine } = __dn; S.live = false; drones.run = false; drones.scene.visible = false; gun.render = () => { }; cine.grain = 0; });
  for (const zoom of [1, 1.7, 4]) for (const sh of [null, [7, -5, 1.2]]) {
    await p.evaluate(([z, s]) => { const { cine } = __dn; cine.shake(...(s || [0, 0, 0])); Object.defineProperty(cine, 'zoom', { get: () => z, set() { }, configurable: true }); }, [zoom, sh]); const at = {};
    for (const q of [0, 1, 2]) {
      await quality(p, q); await settle(p, q); await frames(p, 4); const I = png(await p.screenshot()), mode = await p.evaluate(() => __dn.cine.mode); if (mode !== q) check(`${name} الوضع ${q}`, false, mode);
      // مركز كل نقطة بيضا (بكسل الشاشة = CSS px)
      const k = Math.max(w / vw, h / vh) * zoom; at[q] = await p.evaluate(() => __dots).then(D => D.map(([a, c]) => { const X = w / 2 + (a - .5) * vw * k, Y = h / 2 + (c - .5) * vh * k, r = 9 * k + 14; if (X - r < 0 || Y - r < 0 || X + r > w || Y + r > h) return null; let s = 0, sx = 0, sy = 0; for (let y = Y - r | 0; y <= Y + r; y++) for (let x = X - r | 0; x <= X + r; x++) { const i = (y * I.w + x) * I.ch, v = Math.max(0, I.d[i + 1] - 60); s += v; sx += v * (x + .5); sy += v * (y + .5); } return s > 500 ? [sx / s, sy / s] : null; }));
    }
    if (process.env.WHY) for (const q of [1, 2]) console.log(name, zoom, sh, 'q' + q, at[0].map((a, i) => a && at[q][i] ? [a[0] - at[q][i][0], a[1] - at[q][i][1]].map(v => +v.toFixed(2)).join(',') : '-').join(' | '));
    at[0].forEach((a, i) => { for (const q of [1, 2]) if (a && at[q][i]) { const d = Math.hypot(a[0] - at[q][i][0], a[1] - at[q][i][1]); worst = Math.max(worst, d); all.push(d); n++; } });
  }
  check(`نفس مكان النقطة: ${name}`, worst < 1 && n >= 12, { أسوأ_بكسل: +worst.toFixed(3), متوسط: +(all.reduce((a, b) => a + b, 0) / n).toFixed(3), مقارنات: n }); if (p.errs.length) check('من غير errors', false, p.errs); await b.close();
}

if (only.includes('switch')) {
  const { b, p } = await game({ w: 1280, h: 720 }); await bare(p); await p.evaluate(() => { __dn.drones.run = false; __dn.S.live = false; });
  // كل فريم بعد التبديل: متوسط سطوع الشاشة المركّبة (الفيديو + الـcanvas) لازم مايقعش. لقطات screencast من المتصفح نفسه
  const seen = [], plan = [2, 0, 1, 2, 1, 0, 2, 0, 2]; if (process.env.KIND === 'webkit') for (const q of plan) { await quality(p, q); for (let i = 0; i < 4; i++) seen.push(await p.screenshot({ scale: 'css' })); } // Safari: لقطات ورا بعض، فممكن فريم يعدّي من بينهم
  else {
    const s = await (p.context()).newCDPSession(p); s.on('Page.screencastFrame', async f => { seen.push(Buffer.from(f.data, 'base64')); await s.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => { }); }); await s.send('Page.startScreencast', { format: 'png', maxWidth: 457, maxHeight: 206, everyNthFrame: 1 });
    for (const q of plan) { await quality(p, q); await p.waitForTimeout(220); } await s.send('Page.stopScreencast');
  }
  const lum = seen.map(f => { const I = png(f); let t = 0, n = 0; for (let y = 4; y < I.h * .45; y += 3) for (let x = 4; x < I.w; x += 3) { const i = (y * I.w + x) * I.ch; t += I.d[i + 1]; n++; } return t / n; }), mid = [...lum].sort((a, b) => a - b)[lum.length >> 1]; check('التبديل بين الجودات من غير وميض أسود', lum.length > 12 && Math.min(...lum) > mid * .8 && Math.max(...lum) < mid * 1.25, { لقطات: lum.length, أقل: +Math.min(...lum).toFixed(1), وسط: +mid.toFixed(1), أعلى: +Math.max(...lum).toFixed(1) });
  const css = await p.evaluate(async () => { const r = {}; for (const q of [0, 1, 2]) { document.body.dataset.q = q; while (q ? __dn.cine.show < 1 || __dn.cine.mode !== q : __dn.cine.mode) await new Promise(requestAnimationFrame); await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f))); const s = document.getElementById('cam').style; r[q] = [s.filter, s.transform].join('|'); } return r; }); check('الـCSS على الفيديو في الخفيف بس', css[0].length > 3 && css[1] === '|' && css[2] === '|', css); if (p.errs.length) check('من غير errors', false, p.errs); await b.close();
}

// صور المتصفح نفسه ورا بعض (الفيديو والـcanvas مركّبين): متوسط السطوع لكل فريم
async function film(p, run) {
  const seen = [], s = await p.context().newCDPSession(p); s.on('Page.screencastFrame', async f => { seen.push(Buffer.from(f.data, 'base64')); await s.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => { }); }); await s.send('Page.startScreencast', { format: 'png', maxWidth: 457, maxHeight: 206, everyNthFrame: 1 }); await run(); await s.send('Page.stopScreencast');
  return seen.map(f => { const I = png(f); let t = 0, n = 0; for (let y = 4; y < I.h * .45; y += 3) for (let x = 4; x < I.w; x += 3) { const i = (y * I.w + x) * I.ch; t += I.d[i + 1]; n++; } return t / n; });
}
// أكبر قفزة بين صورتين ورا بعض، وكام مرة السطوع غيّر اتجاهه بأكتر من 4%
const jumps = L => { let top = 0, turns = 0, dir = 0, ref = L[0]; for (let i = 1; i < L.length; i++) { top = Math.max(top, Math.abs(L[i] - L[i - 1]) / Math.max(L[i], L[i - 1], 1)); const d = L[i] - ref; if (Math.abs(d) > .04 * Math.max(ref, 1)) { const s = Math.sign(d); if (dir && s !== dir) turns++; dir = s; ref = L[i]; } } return { صور: L.length, أكبر_قفزة: +(top * 100).toFixed(1) + '%', رجعات: turns, top, turns }; };
const tell = ({ top, turns, ...o }) => o;

if (only.includes('first')) {
  // iOS: كارت الشاشة بياخد كام كادر أسود في الأول والـ<video> نفسه باين. هنا بنبدّل الفيديو بكادر أسود وهو رايح لكارت الشاشة
  const black = () => { window.__black = true; const c = document.createElement('canvas'); c.width = 1280; c.height = 720; c.getContext('2d').fillRect(0, 0, 1280, 720); const P = WebGL2RenderingContext.prototype; for (const k of ['texImage2D', 'texSubImage2D']) { const f = P[k]; P[k] = function (...a) { if (a.at(-1) instanceof HTMLVideoElement) { window.__sent = (window.__sent || 0) + 1; if (window.__black) a[a.length - 1] = c; } return f.apply(this, a); }; } };
  for (const q of [2, 1]) {
    const { b, p } = await game({ w: 1280, h: 720 }, { init: black }); await bare(p); await p.evaluate(q => { document.body.dataset.q = q; __dn.drones.run = false; __dn.S.live = false; __dn.gun.render = () => { }; }, q); await p.waitForTimeout(2600);
    const mean = async () => { const I = png(await p.screenshot()); let t = 0, n = 0; for (let y = 20; y < I.h * .5; y += 5) for (let x = 20; x < I.w; x += 5) { t += I.d[(y * I.w + x) * I.ch + 1]; n++; } return t / n; }, dark = await p.evaluate(() => ({ mode: __dn.cine.mode, awake: __dn.cine.room.awake, sent: window.__sent, met: __dn.cine.room.met })), a = await mean(); check(`كادر أسود من كارت الشاشة (q=${q}): الـ<video> لسه هو الباين`, dark.mode === 0 && !dark.awake && !dark.met && dark.sent > 3 && a > 90, { ...dark, سطوع: +a.toFixed(1) });
    const t = await p.evaluate(async q => { window.__black = false; const t = performance.now(); while (!(__dn.cine.mode === q && __dn.cine.show === 1)) await new Promise(requestAnimationFrame); return Math.round(performance.now() - t); }, q), B = await mean(); check(`أول كادر فعلي (q=${q}): الـshader بيستلم`, t < 1500 && B > 90, { مللي: t, سطوع: +B.toFixed(1) }); if (p.errs.length) check('من غير errors', false, p.errs); await b.close();
  }
  // أوضة ضلمة بجد (الـ<video> أسود كمان): مابيفضلش مستني للأبد
  { const { b, p } = await game({ kind: 'black', w: 1280, h: 720 }); const ok = await p.waitForFunction(() => __dn.cine.mode === 2 && __dn.cine.show === 1, null, { timeout: 8000 }).then(() => true, () => false); check('أوضة ضلمة خالص: بيستلم برضه', ok); await b.close(); }
  // أول ظهور والانتقال من الـCSS للـshader، وتغيير الشكل: مفيش قفزة ولا رايح جاي
  if (process.env.KIND !== 'webkit') for (const look of ['cinema', 'night']) {
    const { b, p } = await game({ w: 1280, h: 720 }, { q: '&look=' + look }); await bare(p); await p.evaluate(() => { __dn.drones.run = false; __dn.S.live = false; __dn.gun.render = () => { }; }); await settle(p, 2); await p.waitForTimeout(300);
    const A = jumps(await film(p, async () => { await p.evaluate(() => { const { cine } = __dn; cine.clear(); }); await settle(p, 2); await p.waitForTimeout(500); })); check(`أول ظهور على «${look}» ناعم`, A.top < .12 && A.turns < 2, tell(A));
    for (const q of [2, 0]) { await quality(p, q); await settle(p, q); await p.waitForTimeout(700); const to = look === 'night' ? 'natural' : 'night', B = jumps(await film(p, async () => { await p.evaluate(to => { __dn.cine.look = to; }, to); await p.waitForTimeout(1100); })); check(`«${look}» ← «${to}» على q=${q} من غير قفزة`, B.top < .12 && B.turns < 2, tell(B)); await p.evaluate(l => { __dn.cine.look = l; }, look); await p.waitForTimeout(1300); }
    if (p.errs.length) check('من غير errors', false, p.errs); await b.close();
  }
}

// القراية بتتمسك على الباب لحد ما نقول، وبتنزل بعد كده في المصفوفة اللي اتبعتت بيها: أسوأ توقيت ممكن
const gate = () => { const { r } = __dn.cine, f = r.readRenderTargetPixelsAsync.bind(r); window.__gate = null; window.__held = 0; r.readRenderTargetPixelsAsync = async (t, x, y, w, h, d) => { if (!window.__gate) return f(t, x, y, w, h, d); const tmp = new Uint8Array(d.length), g = window.__gate; window.__held++; await f(t, x, y, w, h, tmp).catch(() => tmp.fill(200)); await g; d.set(tmp); return d; }; window.__shut = () => { window.__gate = new Promise(ok => { window.__open = () => { window.__gate = null; ok(); }; }); }; };
// كل اللي ممكن يفضل من المكان. صفر = نضيف
const left = () => {
  const { cine } = __dn, R = cine.room, o = {}, sum = a => a.reduce((s, v) => s + Math.abs(v), 0); for (const k of ['pano', 'a', 'b', 'sum', 'px']) o[k] = k === 'a' || k === 'b' ? 0 : sum(R[k]); // a وb مسودّات البناء: بيتقاسوا بالخريطة تحت
  o.map = window.__clean ? sum(Float32Array.from(R.map.image.data, (v, i) => v - window.__clean[i])) : -1; o.seen = R.stats.seen; o.gain = Math.abs(R.gain - 1); o.level = Math.abs(R.level - 1); o.dark = R.dark; o.wb = R.wb.toArray().reduce((s, v) => s + Math.abs(v - 1), 0); o.tint = R.tint.toArray().reduce((s, v) => s + Math.abs(v - 1), 0); o.mean = R.mean.reduce((s, v) => s + Math.abs(v - .2), 0); o.goal = R.goal.reduce((s, v) => s + Math.abs(v - 1), 0); o.ev = Math.abs(R.ev - Math.log2(.2)); o.k = R.k + R.peak.k; o.past = R.past.length; o.shot = +!!cine.shot; o.tiles = +!!cine.tileBuf;
  const d = new Uint8Array(32 * 24 * 4); cine.r.readRenderTargetPixels(R.rt, 0, 0, 32, 24, d); o.gpu = sum(d); if (R.x) o.canvas = sum(R.x.getImageData(0, 0, 16, 9).data); return o;
};
const dirty = o => Object.entries(o).filter(([, v]) => v > 1e-6).map(([k]) => k);
if (only.includes('clear')) { // الخصوصية: نهاية الماتش والرجوع للرئيسية بيمسحوا كل حاجة، وقراية كانت ماشية نتيجتها بتترمي
  for (const how of ['نهاية التدريب', 'الرجوع للرئيسية']) {
    const { b, p } = await game({ pano: PANO, w: 1280, h: 720, kind: 'pano' }); await p.evaluate(() => { window.__clean = Float32Array.from(__dn.cine.room.map.image.data); __dn.drones.run = false; }); await settle(p, 2); await p.evaluate(`(${gate})()`);
    // الخريطة النضيفة: بناء من غير أي قراية
    await p.evaluate(() => { __dn.cine.room.clear(); window.__clean = Float32Array.from(__dn.cine.room.map.image.data); }); await p.evaluate(async () => { for (let a = 0; a < 300; a += 3) { __turn(a, 5); await new Promise(requestAnimationFrame); } await __dn.cine.tiles(); await new Promise(r => setTimeout(r, 700)); });
    const was = await p.evaluate(`(${left})()`), need = ['pano', 'sum', 'px', 'map', 'seen', 'mean', 'past', 'shot', 'tiles', 'gpu']; check(`${how}: قبل المسح فيه بيانات فعلًا`, need.every(k => was[k] > 0), need.filter(k => !(was[k] > 0)));
    await p.evaluate(async () => { __shut(); const n = window.__held; while (window.__held === n) await new Promise(requestAnimationFrame); }); const drop = await p.evaluate(() => __dn.cine.room.stats.dropped);
    if (how === 'نهاية التدريب') { await p.evaluate(() => { __dn.S.live = true; __dn.S.hp = 10; __dn.drones.on({ t: 'hurt', dmg: 75, dir: null }); }); await p.waitForFunction(() => __dn.S.screen === 'done'); } else { await quit(p); await p.waitForFunction(() => __dn.S.screen === 'home'); }
    const now = await p.evaluate(`(${left})()`); check(`${how}: كل حاجة اتمسحت`, !dirty(now).length, dirty(now).length ? now : undefined);
    await p.evaluate(() => { __open(); }); await p.waitForTimeout(900); const late = await p.evaluate(`(${left})()`), st = await p.evaluate(() => ({ dropped: __dn.cine.room.stats.dropped, busy: __dn.cine.room.busy, reads: __dn.cine.room.stats.reads })); check(`${how}: القراية اللي وصلت بعد المسح اترمت، ومفيش قياس جديد برّه اللعب`, !dirty(late).length && st.dropped > drop && !st.busy, { ...st, باقي: dirty(late) });
    await p.tap(how === 'نهاية التدريب' ? '#again' : '#go-solo'); await settle(p, 2); await p.waitForTimeout(600); check(`${how}: الرجوع للعب بيقيس من الأول`, await p.evaluate(n => __dn.cine.room.stats.reads > n && __dn.cine.room.stats.seen > 0 && __dn.cine.room.met, st.reads)); if (p.errs.length) check('من غير errors', false, p.errs); await b.close();
  }
}

if (only.includes('lost')) { // كارت الشاشة بيضيع ويرجع وسط اللعب
  const { b, p } = await game({ pano: PANO, w: 1280, h: 720, kind: 'pano', yaw: +(process.env.YAW || 0) * Math.PI / 180 }); await p.evaluate(() => { __dn.drones.run = false; }); await settle(p, 2); await p.evaluate(`(${gate})()`); await p.evaluate(async () => { for (let a = 0; a < 200; a += 3) { __turn(a, 5); await new Promise(requestAnimationFrame); } __turn(0); await new Promise(r => setTimeout(r, 900)); });
  const mean = async f => { const s = await p.screenshot(f && out ? { path: `${out}/${f}.png` } : {}), I = png(s); let t = 0, n = 0; for (let y = 60; y < I.h * .6; y += 5) for (let x = 200; x < I.w * .5; x += 5) { t += I.d[(y * I.w + x) * I.ch + 1]; n++; } return t / n; }, a = await mean('lost-before'), was = await p.evaluate(() => ({ seen: __dn.cine.room.stats.seen, dropped: __dn.cine.room.stats.dropped, reads: __dn.cine.room.stats.reads }));
  await p.evaluate(async () => { __shut(); const n = window.__held; while (window.__held === n) await new Promise(requestAnimationFrame); window.__x = __dn.gun.r.getContext().getExtension('WEBGL_lose_context'); __x.loseContext(); await new Promise(r => setTimeout(r, 300)); __open(); await new Promise(r => setTimeout(r, 400)); }); const m = await mean('lost-during'), mid = await p.evaluate(() => ({ lost: __dn.cine.room.lost, mode: __dn.cine.mode, reads: __dn.cine.room.stats.reads, dropped: __dn.cine.room.stats.dropped, css: document.getElementById('cam').style.filter.length > 5 }));
  check('الـcontext ضايع: الـ<video> هو الباين، والقراية اترمت', mid.lost && mid.mode === 0 && mid.css && mid.dropped > was.dropped && mid.reads === was.reads && m > a * .55, { ...mid, سطوع: [+a.toFixed(1), +m.toFixed(1)] });
  const back = await p.evaluate(async () => { __x.restoreContext(); while (__dn.cine.room.lost) await new Promise(requestAnimationFrame); const seen = __dn.cine.room.stats.seen, pano = __dn.cine.room.pano.reduce((a, b) => a + b, 0); return { seen, pano }; }); await settle(p, 2); await p.waitForTimeout(2200); const z = await mean('lost-after'), end = await p.evaluate(() => ({ seen: __dn.cine.room.stats.seen, builds: __dn.cine.room.stats.builds })); check('بعد الاستعادة: الخريطة من الأول والصورة رجعت', back.seen === 0 && back.pano === 0 && end.seen > 0 && end.seen < was.seen && Math.abs(z - a) < a * .15, { كانت: was.seen, ...back, دلوقتي: end.seen, سطوع: +z.toFixed(1) });
  if (p.errs.length) check('من غير errors', false, p.errs.slice(0, 4)); await b.close();
}

if (only.includes('night')) { // «ليل»: خصم جوه البيت ونور شباك وراه لازم يفضل مقروء زي «طبيعي» تقريبًا. الخصم عروسة مرسومة، ومكانه = فرق الصورة معاه ومن غيره
  const scenes = JSON.parse(process.env.SCENES || '[]'), list = scenes.length ? scenes : [{ name: 'flat', title: 'حيطة رمادي' }];
  for (const sc of list) for (const q of [2, 0]) {
    const { b, p } = await game({ pano: sc.pano, w: 1280, h: 720, kind: 'pano', yaw: (sc.yaw || 0) * Math.PI / 180 }); await bare(p); const who = sc.fig || [{ cx: .4, s: .62 }]; await p.evaluate(([who, sc, q]) => { window.__fig = who; window.__tone = sc.tone; document.body.dataset.q = q; const { cine, drones, S, gun } = __dn; drones.run = false; S.live = false; gun.render = () => { }; cine.grain = 0; }, [who, sc, q]); await settle(p, q); await p.waitForTimeout(1800); const res = {};
    const shoot = async () => png(await p.screenshot()), Y = (I, i) => { const f = v => Math.pow(v / 255, 2.2); return .2126 * f(I.d[i]) + .7152 * f(I.d[i + 1]) + .0722 * f(I.d[i + 2]); }; let mask = null;
    for (const id of ['natural', 'night']) {
      await p.evaluate(([id, who]) => { __dn.cine.look = id; window.__fig = who; }, [id, who]); await p.waitForTimeout(1500); const A = await shoot(); if (!mask) { await p.evaluate(() => { window.__fig = []; }); await p.waitForTimeout(250); const B = await shoot(); mask = []; for (let i = 0; i < A.d.length; i += A.ch) mask.push(Math.abs(A.d[i] - B.d[i]) + Math.abs(A.d[i + 1] - B.d[i + 1]) + Math.abs(A.d[i + 2] - B.d[i + 2]) > 24); await p.evaluate(w => { window.__fig = w; }, who); await p.waitForTimeout(250); }
      // الجسم نفسه، وحلقة 14 بكسل حواليه. التباين = فرق لوغاريتمي بين الاتنين (زي ما العين بتشوف)، والتفاصيل = تفاوت اللون جوه الجسم
      const { w, h } = A, me = [], ring = []; for (let y = 14; y < h - 14; y += 2) for (let x = 14; x < w - 14; x += 2) { const i = y * w + x; if (mask[i]) me.push(Y(A, i * A.ch)); else if (mask[i - 14] || mask[i + 14] || mask[i - 14 * w] || mask[i + 14 * w]) ring.push(Y(A, i * A.ch)); } const avg = a => a.reduce((s, v) => s + v, 0) / a.length, lg = a => a.map(v => Math.log2(v + .004)), sd = a => { const m = avg(a); return Math.sqrt(avg(a.map(v => (v - m) ** 2))); };
      res[id] = { نور: avg(me), تباين: Math.abs(avg(lg(me)) - avg(lg(ring))), تفاصيل: sd(lg(me)), كل_الشاشة: avg(Array.from({ length: 4000 }, (_, k) => Y(A, (k * 89 % (w * h)) * A.ch))), n: me.length }; if (out) await p.screenshot({ path: `${out}/night-${sc.name}-${id}-q${q}.png` });
    }
    const R = k => +(res.night[k] / res.natural[k]).toFixed(2); check(`«ليل» قصاد «طبيعي»، ${sc.title}، q=${q}`, res.natural.n > 400 && R('نور') > .75 && R('تباين') > .75 && R('تفاصيل') > .75 && R('كل_الشاشة') < (sc.noise ? 1.25 : .9), { نور_الخصم: R('نور'), تباينه_مع_اللي_وراه: R('تباين'), تفاصيله: R('تفاصيل'), الشاشة_كلها: R('كل_الشاشة') }); if (p.errs.length) check('من غير errors', false, p.errs); await b.close();
  }
}

if (only.includes('flash')) {
  // وميض الصورة نفسها من البكسلات، بعد التلوين. الكاميرا canvas بنتحكم في كل كادر فيه، ووقت الفريم ثابت (1/60)، فالنتيجة واحدة كل مرة. كل حالة من 4 لحظات بداية (الطور الأول للكل، والباقي للي طلع 2 أو أكتر)
  const W = 915, H = 412, { b, c } = await open(process.env.KIND || 'chromium', { w: W, h: H }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.location().url) || m.type() === 'warning' && /THREE|WebGL|GL_|cine|fx/.test(m.text())) errs.push(m.text().slice(0, 300)); }); p.setDefaultTimeout(0);
  await p.addInitScript(() => { let s = 1; window.seed = v => { s = v; }; Math.random = () => (s = s * 48271 % 2147483647) / 2147483647; }); await p.goto(url + '/tests/audio-blank.html');
  await p.setContent(`<!doctype html><html lang="ar" dir="rtl"><head><link rel="stylesheet" href="/css/style.css"><script type="importmap">{"imports":{"three":"/vendor/three.module.min.js"}}</script></head><body data-screen="hud" data-mode="duel"><div id="stage"><canvas id="gl"></canvas></div><section id="hud" class="screen"></section></body></html>`);
  const nums = (v, d) => (v || d).split(',').map(Number), rows = await p.evaluate(async ({ W, H, qs, rates, phases, some }) => {
    const THREE = await import('three'), { FX } = await import('/js/fx.js'), { Gallery } = await import('/js/fx/gallery.js'), { Cine, IDS } = await import('/js/cine/index.js'), { meter } = await import('/tests/meter.js');
    const r = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), alpha: true, antialias: true }); r.autoClear = false; r.setPixelRatio(1); r.setSize(W, H, false);
    // الكاميرا: canvas بيعمل نفسه <video>. tone(v): نور المكان، من 0 لـ1 خطي
    const cam = document.createElement('canvas'); cam.width = 320; cam.height = 144; Object.assign(cam, { readyState: 4, videoWidth: 320, videoHeight: 144, paused: false }); const x = cam.getContext('2d'); let was = -1; const tone = v => { if (v === was) return; was = v; const g = Math.round(255 * Math.pow(v, 1 / 2.2)); x.fillStyle = `rgb(${g} ${g} ${g})`; x.fillRect(0, 0, 320, 144); };
    let fx = null; const cine = new Cine(r, { video: cam, permit: () => fx.lens?.light() }); fx = new FX(r, { cine }); cine.resize(W, H); fx.resize(W, H, 32); fx.cam.updateMatrixWorld(); await fx.load(); await cine.warm(); const real = new Gallery(fx, { labui: null }).pose(W, H)[0]; real.id = 'lab';
    const near = JSON.parse(JSON.stringify(real)), K = 3.4, mv = o => { if (o && Number.isFinite(o.x)) { o.x = W / 2 + (o.x - real.chest.x) * K; o.y = H * .5 + (o.y - real.chest.y) * K; if (o.r) o.r *= K; if (o.w) { o.w *= K; o.h *= K; } } }; for (const k in near.pts) mv(near.pts[k]); mv(near.chest); mv(near.box); near.dist = 1;
    const at = (a, b, c) => new THREE.Vector3(a, b, c), dir = { x: -.94, y: -.34 }, guns = ['kaser', 'dabbour', 'hoga', 'saqr', 'gabbar', 'ladgha'], S = { now: 1000, seen: [], who: null }, { grab, Meter, L, D } = meter(r.getContext()), alpha = new Uint8Array(4);
    const tick = async bg => { const dt = 1 / 60; S.now += 1000 / 60; r.clear(); fx.frame({ now: S.now, dt, visible: S.seen, w: W, h: H, cam: fx.cam, playerOf: S.who }); cine.begin({ now: S.now, dt, cam: fx.cam }); if (fx.busy) { fx.update(dt); fx.render(); } fx.back(); fx.front(); cine.end(); grab(bg); while (cine.room.busy) await new Promise(f => setTimeout(f)); };
    const kill = (i, o = {}) => { fx.kill({ weapon: guns[i % 6], key: 'lab', dir, ...o }); cine.pulse(); }, door = s => t => Math.floor(t / s) % 2 ? .45 : .025, lamp = (hz, a, b) => t => Math.floor(t * hz * 2) % 2 ? b : a;
    // f(i): كل نبضة من المعدل. light(t): نور المكان بالثانية. secs: المدة
    const all = {
      'قتلات قريبة ونبضة': { seen: [near], f: i => kill(i) }, 'قتلات بعيدة ونبضة': { seen: [real], f: i => kill(i) }, 'نبضة لوحدها': { f: () => cine.pulse() }, 'قتلات ونبضة وقنابل وضرب فيك': { seen: [near], f: i => [() => kill(i), () => { fx.burstFlash(at(.4, -.7, -3)); fx.flash(.5); }, () => kill(i + 1), () => fx.explosion({ pos: at(.3, -.9, -3) }), () => kill(i + 2), () => fx.hurt({ dir: 0, zone: 'head' })][i % 6]() },
      'موجات انفجار ونفضة': { f: i => fx.explosion({ pos: at(i % 3 - 1, -1.2, -6) }) }, 'تبديل أشكال': { f: i => { cine.look = IDS[i % 5]; } }, 'طبيعي وليل ورا بعض': { f: i => { cine.look = i % 2 ? 'night' : 'natural'; } }, 'أشكال وقتلات': { seen: [near], f: i => { cine.look = IDS[i * 3 % 5]; kill(i); } }, 'موت ورجوع': { f: i => fx.death(i % 2 === 0) }, 'تبديل جودة': { f: i => { document.body.dataset.q = [2, 1, 0, 1][i % 4]; } }, 'تبديل جودة وشكل': { f: i => { document.body.dataset.q = [2, 0][i % 2]; cine.look = IDS[i % 5]; } },
      'باب كل نص ثانية': { light: door(.5), secs: 9 }, 'باب كل ثانية': { light: door(1), secs: 12 }, 'باب كل 3 ثواني': { light: door(3), secs: 15 }, 'لمبة 2 هرتز في الضلمة': { light: lamp(2, .02, .075), secs: 8 }, 'لمبة 4 هرتز في الضلمة': { light: lamp(4.1, .02, .075), secs: 8 }, 'لمبة 7 هرتز في الضلمة': { light: lamp(7.3, .02, .075), secs: 8 }, 'لمبة 4 هرتز في النور': { light: lamp(4.1, .25, .33), secs: 8 }, 'باب وقتلات': { light: door(1), secs: 8, seen: [near], f: i => kill(i) }
    }, out = {};
    for (const q of qs) for (const [bk, base] of [['غامق', .03], ['فاتح', .52]]) for (const calm of [0, 1]) for (const k in all) {
      if (some && !new RegExp(some).test(k)) continue; const e = all[k]; if (e.light && bk === 'فاتح') continue; const row = out[`${k} q${q}`] ||= {}, v = row[(bk === 'غامق' ? 0 : 2) + calm] ||= { n: 0, red: 0, area: 0, raw: 0, hz: 0, ph: 0, turns: 0 }; let first = 9;
      for (const hz of e.f ? rates : [0]) for (const ph of phases) {
        if (first < 2 && ph !== phases[0]) continue; document.body.classList.toggle('calm', !!calm); document.body.dataset.q = q; fx.death(false); fx.clear(); cine.clear(); cine.look = 'cinema'; cine.snap(); S.now = 1000 + ph * 61737.77; window.seed(7 + ph * 1013); S.seen = e.seen || []; S.who = () => ({ sh: 0, ally: false }); const gap = hz ? Math.round(60 / hz) : 0, n = e.secs ? e.secs * 60 : 210, stop = e.secs ? n : 120, off = ph * .137, L0 = e.light ? e.light(off) : base; tone(L0);
        for (let i = 0; i < 90; i++) await tick(0); const A = new Meter(.1), R = new Meter(.0625, true), I = new Meter(.1), raw = new Float32Array(L.length); let g0 = cine.room.gain, dirG = 0, turns = 0;
        for (let i = 0; i < n; i++) { if (gap && i < stop && i % gap === 0) e.f(i / gap); if (e.light) tone(e.light(off + i / 60)); await tick(base); A.add(L); R.add(D); if (e.light) { raw.fill(was); I.add(raw); } const g = cine.room.gain, d = g - g0; if (Math.abs(d) > .12) { const s = Math.sign(d); if (dirG && s !== dirG) turns++; dirG = s; g0 = g; } }
        const [a, area] = A.read(), [red] = R.read(), inn = e.light ? I.read()[0] : 0, m = Math.max(a, red); if (ph === phases[0]) first = Math.max(first === 9 ? 0 : first, m); if (m > Math.max(v.n, v.red)) { v.hz = hz; v.ph = ph; } v.n = Math.max(v.n, a); v.red = Math.max(v.red, red); v.area = Math.max(v.area, Math.round(area * 100)); v.raw = Math.max(v.raw, inn); v.turns = Math.max(v.turns, turns);
      }
    }
    return out;
  }, { W, H, qs: nums(process.env.Q, '2,1'), rates: nums(process.env.RATE, '10,5,4'), phases: nums(process.env.PHASE, '0,1,2,3'), some: process.env.NAMES || '' });
  console.log('وميضات في أسوأ ثانية [إضاءة، أحمر، أكبر مساحة %، المعدل، الطور، اللي في الكاميرا نفسها، رجعات التعريض]:  غامق عادي | غامق وميض أقل | فاتح عادي | فاتح وميض أقل'); for (const k in rows) console.log('    ', k.padEnd(34), [0, 1, 2, 3].map(i => rows[k][i] ? Object.values(rows[k][i]).join(',').padEnd(20) : '-'.padEnd(20)).join(' | '));
  const bads = f => Object.keys(rows).filter(k => Object.values(rows[k]).some(f)); let o = bads(v => v.raw ? false : v.n > 3 || v.red > 3); check('وميض cine: مفيش حالة بتعدّي 3 في الثانية', !o.length, o); o = bads(v => v.raw && v.n > v.raw); check('تغيّر نور المكان نفسه: cine مابيزوّدش ولا وميضة', !o.length, o); o = bads(v => v.turns > 1); check('التعريض مابيروحش وييجي', !o.length, o); if (errs.length) check('من غير errors', false, errs.slice(0, 3)); await b.close();
}

if (only.includes('build')) { // أطول فريم وقت تجديد خريطة المكان: لفّ مستمر، وكل فريم بيتقاس لحد ما كارت الشاشة يخلّص. slot.py timing
  const { b, c, p } = await game({ pano: PANO, w: 1280, h: 720, kind: 'pano' }); await settle(p, 2); if ((process.env.KIND || 'chromium') === 'chromium' && process.env.SLOW) await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });
  const m = await p.evaluate(async secs => { const { cine, gun, drones, S } = __dn, R = cine.room, gl = cine.r.getContext(), B = new Uint8Array(4), T = { عادي: [], حساب: [], انعكاسات: [] }, raf = requestAnimationFrame.bind(window), parts = { cook: [], env: [] }; drones.run = false; S.live = false; let kind = 'عادي'; for (const [f, k, s] of [['cook', 'حساب', 'cook'], ['bake', 'انعكاسات', 'env']]) { const was = R[f].bind(R); R[f] = () => { was(); kind = k; parts[s].push(R.stats[s]); }; }
    window.requestAnimationFrame = f => raf(t => { kind = 'عادي'; const a = performance.now(); f(t); cine.r.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, B); T[kind].push(performance.now() - a); }); const t0 = performance.now(); let a = 0; while (performance.now() - t0 < secs * 1000) { __turn(a += 1.5, Math.sin(a / 60) * 25); await new Promise(f => raf(f)); } const q = L => { L.sort((a, b) => a - b); const v = k => +L[Math.min(L.length - 1, Math.floor(L.length * k))]?.toFixed(1); return { n: L.length, وسط: v(.5), p95: v(.95), أطول: v(1) }; }; return { ...Object.fromEntries(Object.entries(T).map(([k, v]) => [k, q(v)])), حساب_لوحده: q(parts.cook), PMREM_لوحده: q(parts.env) }; }, +(process.env.SECS || 12));
  check('تجديد خريطة المكان: أطول فريم (مللي)', m.حساب.n > 5 && m.انعكاسات.أطول < 33 && m.حساب.أطول < 33, m); if (p.errs.length) check('من غير errors', false, p.errs); await b.close();
}

if (only.includes('room')) {
  const { b, p } = await game({ pano: PANO, w: 1280, h: 720, kind: 'pano' }); await p.evaluate(() => { __dn.drones.run = false; __dn.S.live = false; });
  const spin = () => p.evaluate(async () => { let a = 0; for (const pitch of [0, 28, -22]) for (let i = 0; i <= 120; i++) { a = i * 3; __turn(a, pitch); await new Promise(requestAnimationFrame); } __turn(0, 0); await new Promise(f => setTimeout(f, 900)); const { room } = __dn.cine, d = room.dir; return { ...room.stats, k: +room.k.toFixed(2), yaw: Math.round(Math.atan2(d.x, -d.z) * 180 / Math.PI), pitch: Math.round(Math.asin(d.y) * 180 / Math.PI), color: room.color.toArray().map(x => +x.toFixed(2)), level: +room.level.toFixed(2), gain: +room.gain.toFixed(2) }; });
  const r = await spin(); check('لفّة كاملة بتبني خريطة المكان', r.seen > 900 && r.reads > 10, r); if (PANO) console.log('     أقوى نور:', JSON.stringify({ yaw: r.yaw, pitch: r.pitch, k: r.k }));
  if (out) { const px = await p.evaluate(() => { const r = __dn.cine.room, c = document.createElement('canvas'); c.width = 64; c.height = 32; const x = c.getContext('2d'), i = x.createImageData(64, 32); for (let j = 0; j < 32; j++) for (let k = 0; k < 64; k++) { const s = ((31 - j) * 64 + k) * 4, d = (j * 64 + k) * 4; for (let n = 0; n < 3; n++) i.data[d + n] = Math.pow(Math.min(1, r.pano[s + n]), 1 / 2.2) * 255; i.data[d + 3] = r.pano[s + 3] ? 255 : 60; } x.putImageData(i, 0, 0); return c.toDataURL(); }); writeFileSync(`${out}/room-map.png`, Buffer.from(px.split(',')[1], 'base64')); for (const a of [0, 90, 180, 270]) { await p.evaluate(async a => { __turn(a); await new Promise(f => setTimeout(f, 700)); }, a); await p.screenshot({ path: `${out}/room-${a}.png` }); } }
  if (p.errs.length) check('من غير errors', false, p.errs); await b.close();
}

if (only.includes('game')) { // لقطات للعين: نفس الكادر على كل جودة
  const { b, p } = await game({ pano: PANO, w: 1280, h: 720, kind: 'pano', yaw: +(process.env.YAW || 0) * Math.PI / 180 }); await p.evaluate(() => { window.__fig = [{ cx: .42, s: .62 }]; __dn.drones.run = false; __dn.S.live = false; }); await p.waitForTimeout(1500);
  for (const q of [0, 1, 2]) { await quality(p, q); await p.waitForTimeout(600); await p.screenshot({ path: `${out}/game-q${q}.png` }); } console.log(JSON.stringify(await p.evaluate(() => ({ room: __dn.cine.room.stats, gain: __dn.cine.room.gain, level: __dn.cine.room.level, ms: __dn.cine.stats.ms })))); if (p.errs.length) check('من غير errors', false, p.errs); await b.close();
}
if (only.includes('looks')) { // معرض الأشكال: نفس الكادر بالظبط على الخمسة، صورة واحدة. المشاهد من غير ناس وعليها العروسة المرسومة
  const { LOOKS } = await import('../js/cine/looks.js'), scenes = JSON.parse(process.env.SCENES || '[]'), rows = [];
  for (const sc of scenes) {
    const { b, p } = await game({ pano: sc.pano, w: 1280, h: 720, kind: 'pano', yaw: sc.yaw * Math.PI / 180, noise: sc.noise }, { w: 915, h: 412 }); await p.evaluate(sc => { window.__fig = sc.fig || [{ cx: .4, s: .62 }]; window.__tone = sc.tone; __dn.drones.run = false; __dn.S.live = false; document.body.dataset.q = 2; }, sc); await p.addStyleTag({ content: '#hud>*:not(#cross){visibility:hidden!important}' });
    await p.evaluate(async () => { for (let a = 0; a < 360; a += 4) { __turn(a); await new Promise(requestAnimationFrame); } __turn(0); }); await p.waitForTimeout(2500); // لفّة الأول عشان السلاح ياخد إضاءة المكان
    const row = []; for (const id of ['raw', ...Object.keys(LOOKS)]) { await p.evaluate(id => { if (id === 'raw') { __dn.cine.begin = (f => function (o) { return f.call(this, window.__raw ? { ...o, on: false } : o); })(__dn.cine.begin); window.__raw = true; } else { window.__raw = false; __dn.cine.look = id; } }, id); await p.waitForTimeout(700); const f = await p.screenshot({ type: 'jpeg', quality: 92 }); row.push([id === 'raw' ? 'من غير تلوين (قبل)' : LOOKS[id].name, f.toString('base64')]); if (out) writeFileSync(`${out}/look-${sc.name}-${id}.jpg`, f); }
    rows.push([sc.title, row]); if (p.errs.length) check('من غير errors', false, p.errs); await b.close();
  }
  const s = await open('chromium', { w: 2400, h: 1200 }), p = await s.c.newPage(); await p.goto(url + '/tests/audio-blank.html'); await p.setContent(`<html lang="ar" dir="rtl"><link rel="stylesheet" href="/css/style.css"><style>html,body{position:static!important;height:auto!important;overflow:visible!important;background:#17120e!important;color:#ffe9cf}body{width:2400px;padding:36px;box-sizing:border-box}h1{font:400 58px/1.1 Lalezar;margin:0 0 6px}h2{font:400 34px/1.2 Lalezar;margin:26px 0 12px;color:#ffc42e}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}figure{margin:0}img{width:100%;border-radius:14px;display:block}figcaption{font:400 32px/1.2 Lalezar;padding:8px 6px 0}p{font-size:24px;margin:0;opacity:.85}</style><h1>اختار شكل الصورة</h1><p>نفس الكادر بالظبط على كل شكل. المكان بانوراما حقيقية من غير ناس، والشخص مرسوم.</p>${rows.map(([t, r]) => `<h2>${t}</h2><div class="g">${r.map(([n, d]) => `<figure><img src="data:image/jpeg;base64,${d}"><figcaption>${n}</figcaption></figure>`).join('')}</div>`).join('')}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/looks-sheet.png`, fullPage: true }); await s.b.close(); check('معرض الأشكال اتكتب', true, `${out}/looks-sheet.png`);
}

if (only.includes('fx')) { // نفضة وانفصال وموجة وبهتان من js/fx/lens.js، على كل جودة: بتبان، ومن غير CSS على الفيديو فوق الخفيف
  const { b, p } = await game({ pano: PANO, w: 1280, h: 720, kind: 'pano', yaw: +(process.env.YAW || 0) * Math.PI / 180 }); await p.evaluate(() => { window.__fig = [{ cx: .42, s: .62 }]; __dn.drones.run = false; }); await p.waitForTimeout(800);
  const at = (x, y, z) => `new __dn.THREE.Vector3(${x}, ${y}, ${z})`, acts = { boom: `__dn.fx.explosion({ pos: ${at(-.5, -1, -4)} })`, hurt: "__dn.fx.hurt({ dir: 0, zone: 'head', power: 1.2 })", low: '__dn.fx.low = .9', death: '__dn.fx.death(true)', kill: "__dn.fx.kill({ weapon: 'kaser', at: { x: 400, y: 200 } }); __dn.cine.pulse()" };
  for (const q of [0, 1, 2]) { await quality(p, q); await settle(p, q); for (const [k, fn] of Object.entries(acts)) {
    const r = await p.evaluate(async ([fn, k]) => { const { cine, fx } = __dn, s = document.getElementById('cam').style, o = { shake: 0, off: 0, split: 0, warp: 0, css: 0 }, l = fx.lens; fx.clear(); await new Promise(requestAnimationFrame); (0, eval)(fn); const t0 = performance.now(); while (performance.now() - t0 < 130) { await new Promise(requestAnimationFrame); o.shake = Math.max(o.shake, Math.abs(cine.x) + Math.abs(cine.y)); o.off = Math.max(o.off, Math.abs(cine.x - l.x) + Math.abs(cine.y - l.y)); o.split = Math.max(o.split, cine.B.uAmt.value); o.warp = Math.max(o.warp, Math.abs(cine.B.uWarp.value.w)); if (s.transform || s.filter || s.translate) o.css++; } return { ...o, mute: +cine.goal.mute.toFixed(2) }; }, [fn, k]);
    if (out) { if (k === 'low' || k === 'death') await p.waitForTimeout(900); await p.screenshot({ path: `${out}/fx-${k}-q${q}.png` }); } const ok = (q ? !r.css : r.css) && r.off < .01 && (k === 'boom' ? r.shake > .1 && (!q || r.warp > 1) : k === 'hurt' ? r.shake > 1 && (!q || r.split > 1) : k === 'low' || k === 'death' ? r.mute > .4 : true); check(`مؤثر ${k} على q=${q}`, ok, Object.fromEntries(Object.entries(r).map(([a, v]) => [a, +(+v).toFixed(1)])));
    await p.evaluate(() => { __dn.fx.death(false); __dn.fx.low = 0; __dn.fx.clear(); }); await p.waitForTimeout(350);
  } }
  if (p.errs.length) check('من غير errors', false, p.errs); await b.close();
}

if (only.includes('gallery')) { // معرض الأشكال جوه اللعبة، وعروسة معرض المؤثرات لسه باينة فوق الكاميرا
  const { b, p } = await game({ pano: PANO, w: 1280, h: 720, kind: 'pano', yaw: +(process.env.YAW || 0) * Math.PI / 180 }, { mode: 'lab' }); await p.evaluate(() => { document.body.dataset.q = 2; }); await settle(p, 2);
  const ready = await p.evaluate(async () => { const { cine } = __dn; await cine.warm(); return { tables: Object.keys(cine.tables).length, shaders: cine.r.info.programs.length }; }); await p.tap('#looksbtn'); await p.waitForTimeout(1500); if (out) await p.screenshot({ path: `${out}/gallery.png` });
  const n = await p.evaluate(() => __dn.looks.tiles.map(t => { const d = t.x.getImageData(0, 0, 192, 108).data; let s = 0; for (let i = 1; i < d.length; i += 4) s += d[i]; return Math.round(s / (192 * 108)); })); check('الخمس صور مختلفة', n.every(v => v > 20) && new Set(n).size > 3, n);
  const same = await p.evaluate(async () => { while (__dn.cine.tiling) await new Promise(requestAnimationFrame); const a = await __dn.cine.tiles(), b = await __dn.cine.tiles(); return !!a && a === b && a[0].image === b[0].image; }); check('المعرض بيرسم في نفس المساحة كل مرة', same);
  await p.tap('#looks button:nth-child(4)'); await frames(p, 3); check('الاختيار اتطبّق واتحفظ', await p.evaluate(() => __dn.cine.look === 'night' && localStorage.getItem('dn-look') === 'night')); await p.tap('#looks .x'); await p.evaluate(() => { __dn.cine.look = 'cinema'; __dn.gallery.open(); }); await p.waitForTimeout(900);
  const doll = async () => { await frames(p, 3); const I = png(await p.screenshot()), at = (x, y) => [0, 1, 2].map(k => I.d[(y * I.w + x) * I.ch + k]); return at(458, 175); }, A = await doll(); if (out) await p.screenshot({ path: `${out}/doll-q2.png` }); check('العروسة باينة فوق الكاميرا', A[2] > A[0] + 30, A); const late = await p.evaluate(() => ({ tables: Object.keys(__dn.cine.tables).length, shaders: __dn.cine.r.info.programs.length })); check('الجداول الخمسة والـshaders جاهزين من التحميل', ready.tables === 5 && late.shaders === ready.shaders, { ready, late }); if (p.errs.length) check('من غير errors', false, p.errs); await b.close();
}

if (only.includes('view')) { // السكوب والتصويب على كل جودة، والخروج للرئيسية والرجوع
  const { b, p } = await game({ pano: PANO, w: 1280, h: 720, kind: 'pano', yaw: +(process.env.YAW || 0) * Math.PI / 180 }); await p.evaluate(async () => { window.__fig = [{ cx: .5, s: .4 }]; const { S, gun, drones } = __dn; drones.run = false; S.live = false; const { byId } = await import(new URL('js/weapons.js', document.baseURI)); S.main = S.cur = 'saqr'; S.ammo.saqr = 5; await gun.set(byId.saqr); });
  for (const q of [0, 1, 2]) {
    await quality(p, q); await settle(p, q); await p.evaluate(() => { __dn.S.ads = true; __dn.gun.adsTo = 1; }); await p.waitForFunction(() => document.body.classList.contains('scoped') && __dn.cine.zoom > 3); await frames(p, 8); if (out) await p.screenshot({ path: `${out}/scope-q${q}.png` });
    const v = await p.evaluate(() => ({ mode: __dn.cine.mode, zoom: +__dn.cine.zoom.toFixed(2), eye: +__dn.eye.zoom.toFixed(2) })); check(`سكوب على q=${q}`, v.mode === q && v.zoom === v.eye, v);
    await p.evaluate(() => { __dn.S.ads = false; __dn.gun.adsTo = 0; }); await p.waitForFunction(() => __dn.cine.zoom === 1); await frames(p, 8); if (out) await p.screenshot({ path: `${out}/hip-q${q}.png` });
  }
  await quit(p); await p.waitForFunction(() => __dn.S.screen === 'home'); await p.waitForTimeout(700); if (out) await p.screenshot({ path: `${out}/home.png` }); const css = await p.evaluate(() => { const s = document.getElementById('cam').style; return [s.transform, s.filter, s.width, __dn.cine.mode, __dn.cine.room.stats.seen].join('|'); }); check('الرئيسية من غير أثر للكاميرا', css === '|||0|0', css);
  await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.mode === 'solo' && __dn.S.screen === 'hud' && __dn.cine.mode === 2 && __dn.cine.show === 1); await frames(p, 5); const I = png(await p.screenshot()), k = (60 * I.w + 450) * I.ch; check('الرجوع للعب: الكاميرا باينة', I.d[k] + I.d[k + 1] + I.d[k + 2] > 60, [...I.d.subarray(k, k + 3)]); if (p.errs.length) check('من غير errors', false, p.errs); await b.close();
}

if (only.includes('perf')) { // زمن الفريم على كل جودة، قبل وبعد بالتبادل. التدريب: سلاح وضرب مستمر ولفّة، والكشف شغال في اختبار الكشف
  const base = process.env.BASE || url + '/base', slow = +(process.env.SLOW || 4), laps = +(process.env.LAPS || 3), secs = +(process.env.SECS || 5), res = {}, at = (a, k) => +a[Math.min(a.length - 1, Math.floor(a.length * k))].toFixed(1);
  for (let r = 0; r < laps; r++) for (const q of (process.env.QS || '2,1,0').split(',').map(Number)) for (const [who, u] of r % 2 ? [['بعد', url], ['قبل', base]] : [['قبل', base], ['بعد', url]]) {
    const { b, c, p } = await game({ kind: 'doll', w: 1280, h: 720 }, { mode: process.env.MODE || 'lab', base: u }), s = await c.newCDPSession(p); await p.evaluate(async q => { const px = [1, 1.6, 2][q], { r } = __dn.gun; document.body.dataset.q = q; r.setPixelRatio(px); __dn.size(); }, q); // نفس كثافة الرسم اللي pace بيوصلها على موبايل 2x أو 3x
    if ((process.env.MODE || 'lab') === 'lab') await p.waitForFunction(() => __dn.eye.people.length); else await p.evaluate(() => { const { S, drones } = __dn; drones.run = false; S.live = true; S.ammo[S.cur] = 9999; S.hold = true; }); await s.send('Emulation.setCPUThrottlingRate', { rate: slow }); await p.waitForTimeout(1500);
    // work: شغل المعالج في الفريم. full: نفس الفريم مع انتظار كارت الشاشة يخلّص (قراية بكسل). الاتنين من غير سقف الـ60
    await p.evaluate(() => { const raf = requestAnimationFrame.bind(window), r = __dn.gun.r, gl = r.getContext(), B = new Uint8Array(4), X = window.__t = { work: [], full: [], sync: false, raf }; window.requestAnimationFrame = f => raf(t => { const a = performance.now(); f(t); if (X.sync) { r.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, B); X.full.push(performance.now() - a); } else X.work.push(performance.now() - a); }); }); await p.waitForTimeout(300);
    const m = await p.evaluate(secs => new Promise(ok => { const X = window.__t, requestAnimationFrame = X.raf; X.work.length = 0; const g = [], f0 = performance.now(); let last = f0, n = 0, t = __dn.eye.at; (function f() { const now = performance.now(); g.push(now - last); last = now; if (__dn.eye.at !== t) { t = __dn.eye.at; n++; } now - f0 < secs * 1000 ? requestAnimationFrame(f) : ok({ g, det: n / secs, ms: __dn.cine?.stats.ms, builds: __dn.cine?.room.stats.builds }); })(); }), secs);
    Object.assign(m, await p.evaluate(() => new Promise(ok => { const X = window.__t, work = X.work.slice(); X.sync = true; X.full.length = 0; setTimeout(() => ok({ work, full: X.full.slice(3) }), 2500); })));
    const e = (res[`q${q} ${who}`] ||= { g: [], det: [], ms: [], work: [], full: [], runs: [] }); e.runs.push([m.work, m.full].map(a => +[...a].sort((x, y) => x - y)[a.length >> 1].toFixed(1))); e.g.push(...m.g); e.work.push(...m.work); e.full.push(...m.full); e.det.push(m.det); if (m.ms != null) e.ms.push(m.ms); if (p.errs.length) check(`من غير errors q${q} ${who}`, false, p.errs); await b.close();
  }
  for (const k of Object.keys(res).sort()) { const up = (a, b) => a - b, g = res[k].g.sort(up), W = res[k].work.sort(up), G = res[k].full.sort(up); console.log(JSON.stringify({ k, slow, fps: +(1000 * g.length / g.reduce((a, b) => a + b, 0)).toFixed(1), p50: at(g, .5), p95: at(g, .95), p99: at(g, .99), work_p50: at(W, .5), work_p95: at(W, .95), full_p50: at(G, .5), full_p95: at(G, .95), over33_pct: +(g.filter(x => x > 33.4).length / g.length * 100).toFixed(2), كل_فتحة_work_full: res[k].runs.map(v => v.join('/')).join(' '), detect_per_s: res[k].det.map(x => +x.toFixed(1)) })); }
}
console.log(bad ? `فشل ${bad}` : 'كله نجح'); process.exit(bad ? 1 : 0);
