// تجربة سريعة لأرقام view.js (HIP وVIEW) من غير ما تعدّل الملف: صورة لكل سلاح على خلفية رمادي بخطوط البوابة، وأرقامها. محاكاة Chromium.
// node tests/fpv-probe.mjs url out.png '{"HIP":{"land":{"x":.2}},"VIEW":{"kaser":{"y":-.02}}}' [hip|ads|reload|fire]   SIZE=844x390 HAND=left ONLY=kaser
import { writeFileSync } from 'node:fs';
import { open } from './lib.mjs';
const [url, outFile, spec = '{}', state = 'hip'] = process.argv.slice(2), [W, H] = (process.env.SIZE || '844x390').split('x').map(Number);
const { b, c } = await open('chromium', { w: W, h: H }), p = await c.newPage(); p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto(url + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun); await p.tap('#go-solo'); if (await p.evaluate(() => document.body.dataset.screen === 'warn')) await p.tap('#okwarn'); await p.waitForFunction(() => __dn.S.live);
const r = await p.evaluate(async ([spec, state, hand, only]) => {
  const V = await import('/js/viewmodel/view.js'), { WEAPONS, LOOT_GUNS, byId } = await import('/js/weapons.js'), o = JSON.parse(spec);
  for (const k in o.HIP || {}) Object.assign(V.HIP[k], o.HIP[k]); for (const k in o.VIEW || {}) { V.VIEW[k] = { ...V.VIEW[k], ...o.VIEW[k] }; for (const j in V.VIEW[k]) if (V.VIEW[k][j] === null) delete V.VIEW[k][j]; }
  const g = __dn.gun, S = __dn.S, up = Object.getPrototypeOf(g).update, R = g.r, gl = R.getContext(); g.update = () => up.call(g, 0); g.motion = () => { }; g.sway = 'off'; setInterval(() => { S.hp = 100; S.alive = true; }, 50);
  if (o.view) { g.view = o.view; for (let i = 0; i < 300 && !g.back.body; i++) await new Promise(r => setTimeout(r, 20)); }
  document.body.dataset.hand = hand; const step = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) up.call(g, dt); };
  const ids = [...WEAPONS, ...LOOT_GUNS].map(w => w.id).filter(id => !only || only.split(',').includes(id)), bw = gl.drawingBufferWidth, bh = gl.drawingBufferHeight, cv = document.createElement('canvas'), cols = Math.min(4, ids.length), z = ids.length <= 2 ? 1 : .5; cv.width = bw * cols * z; cv.height = bh * Math.ceil(ids.length / cols) * z; const X = cv.getContext('2d'), info = {};
  const one = document.createElement('canvas'); one.width = bw; one.height = bh; const ox = one.getContext('2d'), img = ox.createImageData(bw, bh), px = new Uint8Array(bw * bh * 4);
  for (const [i, id] of ids.entries()) {
    S.cur = id; S.ammo[id] ??= byId[id].mag; g.adsTo = g.ads = 0; await g.set(byId[id]); step(120); const w = byId[id];
    if (state === 'rim') { // آخر الكُم باين؟ نفس فحص tests/guns.mjs
      const T = __dn.THREE, u = g.gun.userData, m = u.hands, P = m.geometry.attributes.position, J = m.geometry.attributes.skinIndex, Wt = m.geometry.attributes.skinWeight, N = m.skeleton.bones.map(b => b.name), pos = n => new T.Vector3().setFromMatrixPosition(m.skeleton.boneInverses[N.indexOf(n)].clone().invert()), rim = [];
      for (const sd of 'LR') { const e = pos(sd + '_elbow'), d = pos(sd + '_arm').sub(e).normalize(), v = new T.Vector3(), L = []; for (let i = 0; i < P.count; i++) { let k = 0; for (let c = 1; c < 4; c++) if (Wt.getComponent(i, c) > Wt.getComponent(i, k)) k = c; if (N[J.getComponent(i, k)][0] === sd) L.push([v.fromBufferAttribute(P, i).sub(e).dot(d), i]); } const top = Math.max(...L.map(x => x[0])); rim.push(...L.filter(x => x[0] > top - .012).map(x => x[1])); }
      const seen = () => { g.scene.updateMatrixWorld(true); m.skeleton.update(); const v = new T.Vector3(); return rim.some(i => { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); if (v.z > -g.cam.near) return false; v.project(g.cam); return Math.abs(v.x) < 1 && Math.abs(v.y) < 1; }); };
      const bad = []; for (const k of ['idle', 'fire', 'reload', 'reloadFull', 'draw']) { if (k === 'idle') step(10); else g.play(k, 1); if (k.startsWith('reload')) g.relT = g.rel = 1; if (k === 'draw') g.mount(g.gun, false); for (let i = 0; i < 20; i++) { step(3); if (seen()) { bad.push(k + ' ' + (i / 20).toFixed(2)); break; } } step(40); }
      info[id] = { rim: bad.join(', ') || 'تمام' }; continue;
    }
    if (state === 'cover') { // التعمير والسحب: كام مللي جوه دايرة العلامة، وأقصى بكسل، وأعلى نقطة
      const ring = () => { g.flash.visible = false; R.clear(); g.render(); gl.readPixels(0, 0, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, px); let n = 0, top = bh; const r2 = (bh * .12) ** 2; for (let y = 0; y < bh; y++) { const dy = (bh - 1 - y + .5 - bh / 2) ** 2; if (dy > r2) continue; for (let x = 0; x < bw; x++) if (px[(y * bw + x) * 4 + 3] > 40 && (x + .5 - bw / 2) ** 2 + dy < r2) n++; } return n; };
      const run = (start, sec) => { start(); let ms = 0, most = 0, L = []; for (let t = 0; t < sec + .3; t += 1 / 30) { step(1, 1 / 30); const n = ring(); if (n) { ms += 1000 / 30; L.push(t.toFixed(2)); } most = Math.max(most, n); } step(60); return `${Math.round(ms)}ms/${most}px ${L.length ? L[0] + '-' + L.at(-1) : ''}`; };
      info[id] = { reload: run(() => g.reload(w.reload, false), w.reload), full: run(() => g.reload(w.reloadFull, true), w.reloadFull), draw: run(() => g.mount(g.gun, false), .75) }; continue;
    }
    if (state === 'ads') { g.ads = g.adsTo = 1; step(90); } if (state === 'reload') { g.reload(w.reload, false); step(Math.round(w.reload * 60 * +(o.at ?? .45))); } if (state === 'draw') { g.mount(g.gun, false); step(Math.round(+(o.at ?? .4) * 60)); } if (state === 'fire') { g.fire(); step(5); }
    g.flash.visible = false; R.clear(); g.render(); gl.readPixels(0, 0, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let n = 0, ring = 0, top = bh, x0 = bw; const r2 = (bh * .12) ** 2;
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const s = ((bh - 1 - y) * bw + x) * 4, d = (y * bw + x) * 4, a = px[s + 3] / 255; img.data[d] = px[s] * a + 128 * (1 - a); img.data[d + 1] = px[s + 1] * a + 132 * (1 - a); img.data[d + 2] = px[s + 2] * a + 136 * (1 - a); img.data[d + 3] = 255; if (px[s + 3] > 40) { n++; top = Math.min(top, y); x0 = Math.min(x0, x); if ((x + .5 - bw / 2) ** 2 + (y + .5 - bh / 2) ** 2 < r2) ring++; } }
    ox.putImageData(img, 0, 0); ox.strokeStyle = '#f0f'; ox.lineWidth = 2; ox.beginPath(); ox.arc(bw / 2, bh / 2, bh * .12, 0, 7); ox.stroke(); ox.strokeStyle = '#0ff'; for (const f of [.52, .6]) { ox.beginPath(); ox.moveTo(0, bh * f); ox.lineTo(bw, bh * f); ox.stroke(); } ox.strokeStyle = '#ff0'; for (const f of [.4, .5, .66]) { ox.beginPath(); ox.moveTo(bw * f, 0); ox.lineTo(bw * f, bh); ox.stroke(); }
    const m = g.point('muzzle'); ox.fillStyle = '#f00'; ox.fillRect(m.x * bw / innerWidth - 4, m.y * bh / innerHeight - 4, 8, 8); ox.fillStyle = '#fff'; ox.font = '28px sans-serif'; ox.fillText(id, 10, 34);
    X.drawImage(one, (i % cols) * bw * z, Math.floor(i / cols) * bh * z, bw * z, bh * z);
    info[id] = { top: +(top / bh * 100).toFixed(1), left: +(x0 / bw * 100).toFixed(1), area: +(n / bw / bh * 100).toFixed(1), muzzle: +(m.x / innerWidth * 100).toFixed(1), ring };
  }
  return { info, png: cv.toDataURL('image/png') };
}, [spec, state, process.env.HAND || 'right', process.env.ONLY || '']);
writeFileSync(outFile, Buffer.from(r.png.split(',')[1], 'base64')); console.table(r.info); await b.close();
