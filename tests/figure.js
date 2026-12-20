// لاعب مرسوم بوضعيات مسكة الموبايل، لاختبار سلاح الخصم على كشف حقيقي. بيتحط في الصفحة (init script).
window.figure = (x, W, H, { cx = .5, s = 1, pose = 'two', shirt = '#2f5f9e', jean = '#2b2f3a', skin = '#c99270', bg = true, light = 1 } = {}) => {
  const u = H / 384 * s, X = W * cx, Y0 = H * .98 - 356 * u, P = ([a, b]) => [X + a * u, Y0 + b * u];
  const line = (c, w, ...p) => { x.strokeStyle = c; x.lineWidth = w * u; x.lineCap = x.lineJoin = 'round'; x.beginPath(); p.forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](...P(q))); x.stroke(); }, dot = (c, a, b, r, q = r) => { x.fillStyle = c; x.beginPath(); x.ellipse(...P([a, b]), r * u, q * u, 0, 0, 7); x.fill(); };
  if (bg) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#c9cdc6'); g.addColorStop(.72, '#aab0a8'); g.addColorStop(.73, '#8a7d6c'); g.addColorStop(1, '#6d6254'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = '#9aa39b'; x.fillRect(W * .08, H * .12, W * .16, H * .6); x.fillStyle = '#d8d2c0'; x.fillRect(W * .74, H * .2, W * .17, H * .25); }
  line(jean, 26, [-13, 190], [-16, 268], [-17, 336]); line(jean, 26, [13, 190], [16, 268], [17, 336]); dot('#1a1a1a', -21, 348, 14, 8); dot('#1a1a1a', 21, 348, 14, 8);
  line(skin, 17, [0, 76], [0, 96]); x.fillStyle = shirt; x.beginPath(); [[-36, 90], [-12, 84], [12, 84], [36, 90], [31, 196], [-31, 196]].forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](...P(q))); x.fill();
  dot('#2a1d16', 0, 48, 22, 25); dot(skin, 0, 55, 18, 23); dot(skin, -19, 56, 4, 6); dot(skin, 19, 56, 4, 6); for (const k of [-1, 1]) { dot('#fff', k * 7, 52, 4, 2.4); dot('#20140e', k * 7, 52, 2, 2.2); line('#2a1d16', 2, [k * 4, 46], [k * 11, 46]); } line('#9c6a4d', 2, [0, 54], [2, 62], [-2, 63]); line('#8a3f38', 2.4, [-6, 69], [6, 69]);
  const A = { two: [[-46, 146], [-13, 134], [46, 146], [13, 134]], high: [[-50, 124], [-15, 98], [50, 124], [15, 98]], one: [[-48, 142], [-16, 116], [42, 138], [50, 190]], down: [[-44, 140], [-50, 196], [44, 140], [50, 196]], left: [[-30, 136], [-62, 122], [10, 144], [-38, 130]] }[pose];
  for (const i of [0, 2]) { const k = i ? 1 : -1, [e, w] = [A[i], A[i + 1]], n = Math.hypot(w[0] - e[0], w[1] - e[1]), hd = [w[0] + (w[0] - e[0]) / n * 8, w[1] + (w[1] - e[1]) / n * 8]; line(skin, 13, e, w); line(shirt, 20, [k * 29, 100], [(k * 29 + e[0]) / 2, (100 + e[1]) / 2 + 1]); line(skin, 14, [(k * 29 + e[0]) / 2, (100 + e[1]) / 2 + 1], e); dot(skin, ...hd, 8, 9); }
  if (pose !== 'down') { const m = pose === 'one' ? [-12, 106] : [(A[1][0] + A[3][0]) / 2, (A[1][1] + A[3][1]) / 2 - 5], [a, b] = P(m); x.fillStyle = '#0c0d10'; const pw = (pose === 'one' ? 11 : 30) * u, ph = (pose === 'one' ? 24 : 14) * u; x.fillRect(a - pw / 2, b - ph / 2, pw, ph); }
  if (light !== 1) { x.globalCompositeOperation = 'multiply'; const v = Math.round(255 * light); x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; }
};
// كاميرا وهمية بالعرض زي الموبايل المقلوب: window.__fig قايمة لاعبين
if (window.MediaDevices) MediaDevices.prototype.getUserMedia = async () => {
  const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const x = c.getContext('2d'), draw = () => (window.__fig || [{}]).forEach((f, i) => window.figure(x, 1280, 720, { ...f, bg: !i })), id = setInterval(draw, 33); draw();
  const s = c.captureStream(30), t = s.getVideoTracks()[0], stop = t.stop.bind(t); t.stop = () => { clearInterval(id); stop(); }; return s;
};
