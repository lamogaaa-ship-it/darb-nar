// لاعب مرسوم بوضعيات مسكة الموبايل، لاختبار الشكل على كشف حقيقي. بيتحط في الصفحة (init script).
// sit: قاعد على كرسي. hide: 'sofa' كنبة قدامه لحد صدره، 'wall' حيطة مغطية نصه. room: خلفية أوضة
window.figure = (x, W, H, { cx = .5, s = 1, pose = 'two', shirt = '#2f5f9e', jean = '#2b2f3a', skin = '#c99270', bg = true, light = 1, sit = false, hide = '', room = false } = {}) => {
  const u = H / 384 * s, X = W * cx, Y0 = H * .98 - (sit ? 318 : 356) * u, P = ([a, b]) => [X + a * u, Y0 + b * u];
  const line = (c, w, ...p) => { x.strokeStyle = c; x.lineWidth = w * u; x.lineCap = x.lineJoin = 'round'; x.beginPath(); p.forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](...P(q))); x.stroke(); }, dot = (c, a, b, r, q = r) => { x.fillStyle = c; x.beginPath(); x.ellipse(...P([a, b]), r * u, q * u, 0, 0, 7); x.fill(); };
  if (bg) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#c9cdc6'); g.addColorStop(.72, '#aab0a8'); g.addColorStop(.73, '#8a7d6c'); g.addColorStop(1, '#6d6254'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = '#9aa39b'; x.fillRect(W * .08, H * .12, W * .16, H * .6); x.fillStyle = '#d8d2c0'; x.fillRect(W * .74, H * .2, W * .17, H * .25); if (room) window.room(x, W, H); }
  const box = (c, a, b, w, h, r = 6) => { const [q, z] = P([a, b]); x.fillStyle = c; x.beginPath(); x.roundRect(q, z, w * u, h * u, r * u); x.fill(); };
  if (sit) { box('#5b4030', -44, 92, 88, 116); box('#6d4e3b', -50, 196, 100, 26); box('#4a3327', -46, 218, 9, 96, 2); box('#4a3327', 37, 218, 9, 96, 2); }
  if (sit) for (const k of [-1, 1]) { line(jean, 24, [k * 25, 222], [k * 24, 298]); dot('#1a1a1a', k * 26, 310, 14, 8); } else { line(jean, 26, [-13, 190], [-16, 268], [-17, 336]); line(jean, 26, [13, 190], [16, 268], [17, 336]); dot('#1a1a1a', -21, 348, 14, 8); dot('#1a1a1a', 21, 348, 14, 8); }
  line(skin, 17, [0, 76], [0, 96]); x.fillStyle = shirt; x.beginPath(); [[-36, 90], [-12, 84], [12, 84], [36, 90], [31, 196], [-31, 196]].forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](...P(q))); x.fill();
  if (sit) for (const k of [-1, 1]) { line('#343947', 31, [k * 15, 194], [k * 25, 217]); dot('#3b4152', k * 25, 218, 15, 14); }
  dot('#2a1d16', 0, 48, 22, 25); dot(skin, 0, 55, 18, 23); dot(skin, -19, 56, 4, 6); dot(skin, 19, 56, 4, 6); for (const k of [-1, 1]) { dot('#fff', k * 7, 52, 4, 2.4); dot('#20140e', k * 7, 52, 2, 2.2); line('#2a1d16', 2, [k * 4, 46], [k * 11, 46]); } line('#9c6a4d', 2, [0, 54], [2, 62], [-2, 63]); line('#8a3f38', 2.4, [-6, 69], [6, 69]);
  const A = { two: [[-46, 146], [-13, 134], [46, 146], [13, 134]], high: [[-50, 124], [-15, 98], [50, 124], [15, 98]], one: [[-48, 142], [-16, 116], [42, 138], [50, 190]], down: [[-44, 140], [-50, 196], [44, 140], [50, 196]], left: [[-30, 136], [-62, 122], [10, 144], [-38, 130]] }[pose];
  for (const i of [0, 2]) { const k = i ? 1 : -1, [e, w] = [A[i], A[i + 1]], n = Math.hypot(w[0] - e[0], w[1] - e[1]), hd = [w[0] + (w[0] - e[0]) / n * 8, w[1] + (w[1] - e[1]) / n * 8]; line(skin, 13, e, w); line(shirt, 20, [k * 29, 100], [(k * 29 + e[0]) / 2, (100 + e[1]) / 2 + 1]); line(skin, 14, [(k * 29 + e[0]) / 2, (100 + e[1]) / 2 + 1], e); dot(skin, ...hd, 8, 9); }
  if (pose !== 'down') { const m = pose === 'one' ? [-12, 106] : [(A[1][0] + A[3][0]) / 2, (A[1][1] + A[3][1]) / 2 - 5], [a, b] = P(m); x.fillStyle = '#0c0d10'; const pw = (pose === 'one' ? 11 : 30) * u, ph = (pose === 'one' ? 24 : 14) * u; x.fillRect(a - pw / 2, b - ph / 2, pw, ph); }
  if (hide === 'sofa') { box('#7c5a4a', -150, 142, 300, 60, 16); box('#8f6a57', -150, 170, 300, 200, 12); box('#6b4b3d', -150, 168, 300, 5, 2); } if (hide === 'wall') { const [q] = P([2, 0]); x.fillStyle = '#b7aa95'; x.fillRect(q, 0, W * .22, H); x.fillStyle = '#94876f'; x.fillRect(q, 0, 7 * u, H); }
  if (light !== 1) { x.globalCompositeOperation = 'multiply'; const v = Math.round(255 * light); x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; }
};
// أوضة مرسومة: حيطة بشباك وصورة ومكتبة، وأرضية خشب وسجادة
window.room = (x, W, H) => {
  const R = (c, a, b, w, h) => { x.fillStyle = c; x.fillRect(W * a, H * b, W * w, H * h); }, g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#cdbfa8'); g.addColorStop(.55, '#dccfb9'); g.addColorStop(1, '#b9aa92'); x.fillStyle = g; x.fillRect(0, 0, W, H * .74);
  const f = x.createLinearGradient(0, H * .74, 0, H); f.addColorStop(0, '#8d6b4d'); f.addColorStop(1, '#6f5138'); x.fillStyle = f; x.fillRect(0, H * .74, W, H * .26); for (let i = 0; i < 9; i++) { x.strokeStyle = '#5b412c66'; x.lineWidth = 2; x.beginPath(); x.moveTo(W * (.5 + (i - 4) * .07), H * .74); x.lineTo(W * (.5 + (i - 4) * .2), H); x.stroke(); } R('#efe7d8', 0, .72, 1, .025);
  x.fillStyle = '#a4483a55'; x.beginPath(); x.ellipse(W * .5, H * .93, W * .3, H * .065, 0, 0, 7); x.fill();
  R('#f3ede1', .07, .1, .2, .42); R('#a9cbe0', .08, .118, .18, .384); R('#cfe3ee', .08, .118, .18, .14); R('#f3ede1', .167, .118, .008, .384); R('#f3ede1', .08, .3, .18, .012); R('#b5654a', .055, .08, .022, .5); R('#b5654a', .262, .08, .022, .5);
  R('#6b4a33', .76, .14, .19, .6); for (let i = 0; i < 4; i++) { R('#46301f', .77, .165 + i * .142, .17, .122); ['#b8433a', '#3f6d8c', '#d7a441', '#e6ddcb', '#4d7a53', '#7a4d77'].forEach((c, j) => R(c, .776 + j * .022 + (i % 2) * .012, .19 + i * .142 + (j % 3) * .012, .017, .097 - (j % 3) * .012)); }
  R('#3d2a1e', .6, .16, .1, .18); R('#dfe6dc', .606, .172, .088, .156); x.fillStyle = '#7c9a74'; x.beginPath(); x.moveTo(W * .606, H * .328); x.lineTo(W * .64, H * .23); x.lineTo(W * .665, H * .28); x.lineTo(W * .68, H * .25); x.lineTo(W * .694, H * .328); x.fill();
};
// كاميرا وهمية بالعرض زي الموبايل المقلوب: window.__fig قايمة لاعبين
if (window.MediaDevices) MediaDevices.prototype.getUserMedia = async () => {
  const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const x = c.getContext('2d'), draw = () => (window.__fig || [{}]).forEach((f, i) => window.figure(x, 1280, 720, { ...f, bg: !i })), id = setInterval(draw, 33); draw();
  const s = c.captureStream(30), t = s.getVideoTracks()[0], stop = t.stop.bind(t); t.stop = () => { clearInterval(id); stop(); }; return s;
};
