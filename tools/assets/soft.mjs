// رسّام صغير على الـCPU للمنظور الأول: نفس كاميرا ومعادلات js/gun.js من غير متصفح ولا طابور. لاختيار الأماكن بس، والحكم الأخير للقطات المتصفح.
// node tools/assets/soft.mjs out.jpg '[{"id":"ladgha","clip":"reloadFull","t":[0.2,0.5],"view":{...},"lit":0}]'   كل عنصر صف، وكل t عمود. من غير clip = واقف
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer'; import sharp from 'sharp';
import '../three-node.mjs';
const THREE = await import('three'), [{ GUNS }, { VIEW: LIVE, GLOW }, { stand, jolt, seat, tame, phase }, { RECOIL, Recoil }, { Sway }, { Shoulder, armsOf }, { WEAPONS }, { Toss, leftArm }, { NADE }] = await Promise.all(['viewmodel/manifest', 'viewmodel/view', 'viewmodel/pose', 'viewmodel/recoil', 'viewmodel/sway', 'viewmodel/shoulder', 'weapons', 'viewmodel/toss', 'viewmodel/manifest-nade'].map(f => import(`../../js/${f}.js`)));
const { Matrix4: M4, Vector3: V3, Quaternion: Q4, Euler } = THREE, root = new URL('../../', import.meta.url).pathname, W = 844, H = 390, S = 1; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }), memo = {}, read = f => memo[f] ||= io.read(root + f);
async function prim(doc, mesh) {
  const p = mesh.listPrimitives()[0], a = n => p.getAttribute(n), P = a('POSITION'), U = a('TEXCOORD_0'), J = a('JOINTS_0'), Wt = a('WEIGHTS_0'), n = P.getCount(), o = { pos: [], uv: [], j: [], w: [], idx: [] }; for (let i = 0; i < n; i++) { o.pos.push(P.getElement(i, [])); o.uv.push(U.getElement(i, [])); if (J) { o.j.push(J.getElement(i, [])); o.w.push(Wt.getElement(i, [])); } }
  const I = p.getIndices(); for (let i = 0; i < I.getCount(); i++) o.idx.push(I.getScalar(i)); const t = p.getMaterial().getBaseColorTexture(), { data, info } = await sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true }); o.tex = data; o.tw = info.width; o.th = info.height; return o;
}
async function rig(id) {
  const d = await read(GUNS[id].url), hd = await read('assets/weapons/v2/hands.glb'), tracks = {}; for (const c of d.getRoot().listAnimations()[0].listChannels()) (tracks[c.getTargetNode().getName()] ||= {})[c.getTargetPath()] = c.getSampler();
  const skinOf = async doc => { const n = doc.getRoot().listNodes().find(n => n.getSkin()), s = n.getSkin(), ib = s.getInverseBindMatrices(); return { ...await prim(doc, n.getMesh()), names: s.listJoints().map(j => j.getName()), inv: s.listJoints().map((_, i) => new M4().fromArray(ib.getElement(i, []))) }; };
  return { d, tracks, parts: [await skinOf(d), await skinOf(hd)] };
}
// القنبلة: نفس شجرة اللعبة، وكل mesh بمصفوفتها
async function nade() {
  const d = await read(NADE.url), g = new THREE.Group(), t = new Toss(new THREE.Object3D()); t.meshes = []; for (const n of d.getRoot().listScenes()[0].listChildren()) { const o = new THREE.Object3D(); o.name = n.getName(); o.position.fromArray(n.getTranslation()); for (const c of n.listChildren()) { const m = new THREE.Object3D(); m.position.fromArray(c.getTranslation()); m.quaternion.fromArray(c.getRotation()); m.scale.fromArray(c.getScale()); m.userData.mesh = await prim(d, c.getMesh()); o.add(m); } g.add(o); } t.use(g); for (const f of t.fly) { const src = []; t.parts[f.name].traverse(o => src.push(o.userData)); let i = 0; f.o.children[0].traverse(o => { o.userData = src[i++]; }); } return t;
}
const solid = (t, out = []) => { const go = (o, on) => { on = on && o.visible; if (on && o.userData.mesh) out.push({ ...o.userData.mesh, m: o.matrixWorld, names: [] }); o.children.forEach(c => go(c, on)); }; t.g.updateMatrixWorld(true); go(t.g, true); for (const f of t.fly) { f.o.updateMatrixWorld(true); go(f.o, true); } return out; };
const at = (s, t) => { const T = s.getInput(), O = s.getOutput(), n = T.getCount(); let i = 0; while (i < n - 1 && T.getScalar(i + 1) <= t) i++; const a = O.getElement(i, []), k = Math.min(n - 1, i + 1), b = O.getElement(k, []), ta = T.getScalar(i), tb = T.getScalar(k), u = tb > ta ? Math.max(0, Math.min(1, (t - ta) / (tb - ta))) : 0; if (a.length === 4) return new Q4(...a).slerp(new Q4(...b), u).toArray(); return a.map((x, c) => x + (b[c] - x) * u); };
// نفس شجرة العضم في three، عشان حساب الدراع يبقى بنفس كود اللعبة
function tree(r, t, hold) {
  if (!r.root) { const go = n => { const o = new THREE.Object3D(); o.name = n.getName(); (r.nodes ||= []).push([o, n]); n.listChildren().forEach(c => o.add(go(c))); return o; }; r.root = new THREE.Object3D(); r.d.getRoot().listScenes()[0].listChildren().forEach(n => r.root.add(go(n))); r.root.userData.bones = armsOf(r.root); r.hold = new THREE.Object3D(); r.gun = r.root.getObjectByName('gun'); r.hold.add(r.root); r.back = new Shoulder(new THREE.Object3D()); }
  for (const [o, n] of r.nodes) { const k = r.tracks[o.name] || {}; o.position.fromArray(k.translation ? at(k.translation, t) : n.getTranslation()); o.quaternion.fromArray(k.rotation ? at(k.rotation, t) : n.getRotation()); o.scale.fromArray(k.scale ? at(k.scale, t) : n.getScale()); }
  return r;
}
const worlds = r => { const out = {}; r.hold.updateMatrixWorld(true); for (const [o] of r.nodes) out[o.name] = o.matrixWorld; return out; };
async function draw(id, clip, q, V, { ads = 0, lit = 0, glow = GLOW, rec = null, sway = null, only = false, toss = null } = {}) {
  const r = memo['rig' + id] ||= await rig(id), d = GUNS[id], [a, b] = d.clips[clip || 'idle'], side = id === 'ladgha', rr = clip?.startsWith('reload') ? Math.min(1, Math.sin(Math.PI * (1 - q)) * 1.8) : 0, K = H / 2 / Math.tan(23 * Math.PI / 180), f = RECOIL[id];
  const under = (m, zz, top) => { const e = -(zz + (V.aim || 0) - .57); return e > .04 ? Math.min(m, -.031 * e - .007 - top) : m; }, aimY = d.tops.reduce((m, [zz, t]) => under(m, zz, t), 0), was = LIVE[id]; LIVE[id] = V;
  tree(r, clip ? Math.min(b, a + (b - a) * q) : a); const hold = r.hold; stand(hold, id, { a: ads, rr, ph: phase(q, d.cues[clip]), hip: .108, y: (side ? -.225 : -.25) + .06, aimY }); LIVE[id] = was; if (!r.seat) { const t0 = d.clips.idle[0]; tree(r, t0); r.root.updateMatrixWorld(true); r.seat = seat(r.root, r.gun); tree(r, clip ? Math.min(b, a + (b - a) * q) : a); } tame(r.root, r.gun, r.seat, clip === 'fire' ? (f.clip ?? 1) * (1 - ads * (1 - f.ads)) : 1);
  if (rec || sway) { hold.updateMatrix(); const m = hold.matrix.clone(); jolt(hold, rec || new Recoil(), sway, { a: ads, muzzle: new V3(...d.muzzle), center: new V3(0, .04, (d.muzzle[2] + d.back) / 2), arm: side ? .3 : .16, ads: f.ads }); hold.updateMatrix(); r.back.n = 0; r.back.arms(r.root, m.multiply(hold.matrix.clone().invert())); }
  if (toss) toss.apply(r.root, leftArm(r.root), sway);
  const w = worlds(r); if (only) { const o = new V3(...d.muzzle).applyMatrix4(w.gun); return { x: W / 2 + o.x / -o.z * K, y: H / 2 - o.y / -o.z * K }; }
  const lp = new V3(...d.muzzle).applyMatrix4(w.gun); lp.y += glow.up; const I = lit * (glow.near + glow.long * d.muzzle[2] ** 2), far = .3 - glow.far * d.muzzle[2], sun = new V3(-1.5, 2.5, 1.5).normalize(), buf = Buffer.alloc(W * H * 3), Z = new Float32Array(W * H).fill(1e9), mask = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) { buf[i * 3] = 150; buf[i * 3 + 1] = 158; buf[i * 3 + 2] = 164; }
  for (const [pi, p] of [...r.parts, ...toss ? solid(toss) : []].entries()) {
    const JM = p.names.map((n, i) => w[n].clone().multiply(p.inv[i])), v = new V3(), P = p.pos.map((q, i) => { const o = new V3(); if (p.m) return o.fromArray(q).applyMatrix4(p.m); for (let c = 0; c < 4; c++) if (p.w[i][c]) o.addScaledVector(v.fromArray(q).applyMatrix4(JM[p.j[i][c]]), p.w[i][c]); return o; }), mag = p.names.indexOf('Mag');
    for (let i = 0; i < p.idx.length; i += 3) {
      const t = [0, 1, 2].map(c => p.idx[i + c]), A = P[t[0]], B = P[t[1]], C = P[t[2]]; if (A.z > -.02 || B.z > -.02 || C.z > -.02) continue; const s = [A, B, C].map(o => [W / 2 + o.x / -o.z * K, H / 2 - o.y / -o.z * K, -1 / o.z]), ar = (s[1][0] - s[0][0]) * (s[2][1] - s[0][1]) - (s[2][0] - s[0][0]) * (s[1][1] - s[0][1]); if (ar >= 0) continue;
      const n = B.clone().sub(A).cross(C.clone().sub(A)).normalize(), c = A.clone().add(B).add(C).multiplyScalar(1 / 3), L = lp.clone().sub(c), dl = Math.max(.02, L.length()), fall = dl < far ? (1 - (dl / far) ** 4) ** 2 / dl / dl : 0, pl = I * fall * Math.max(0, n.dot(L.normalize())), base = .55 + 1.5 * Math.max(0, n.dot(sun)), col = [base + pl, base + pl * .32, base + pl * .045], is = pi === 0 && p.j[t[0]][0] === mag ? 1 : pi === 0 ? 2 : p.m ? 4 : 3;
      for (let yy = Math.max(0, Math.ceil(Math.min(s[0][1], s[1][1], s[2][1]) - .5)); yy <= Math.min(H - 1, Math.max(s[0][1], s[1][1], s[2][1]) - .5); yy++) for (let xx = Math.max(0, Math.ceil(Math.min(s[0][0], s[1][0], s[2][0]) - .5)); xx <= Math.min(W - 1, Math.max(s[0][0], s[1][0], s[2][0]) - .5); xx++) {
        const px = xx + .5, py = yy + .5, w1 = ((px - s[0][0]) * (s[2][1] - s[0][1]) - (s[2][0] - s[0][0]) * (py - s[0][1])) / ar, w2 = ((s[1][0] - s[0][0]) * (py - s[0][1]) - (px - s[0][0]) * (s[1][1] - s[0][1])) / ar, w0 = 1 - w1 - w2; if (w0 < 0 || w1 < 0 || w2 < 0) continue; const iz = w0 * s[0][2] + w1 * s[1][2] + w2 * s[2][2], o = yy * W + xx; if (1 / iz >= Z[o]) continue; Z[o] = 1 / iz; mask[o] = is;
        const u = (w0 * p.uv[t[0]][0] * s[0][2] + w1 * p.uv[t[1]][0] * s[1][2] + w2 * p.uv[t[2]][0] * s[2][2]) / iz, vv = (w0 * p.uv[t[0]][1] * s[0][2] + w1 * p.uv[t[1]][1] * s[1][2] + w2 * p.uv[t[2]][1] * s[2][2]) / iz, tx = (Math.floor((vv - Math.floor(vv)) * p.th) * p.tw + Math.floor((u - Math.floor(u)) * p.tw)) * 3; for (let c = 0; c < 3; c++) buf[o * 3 + c] = Math.min(255, p.tex[tx + c] * Math.sqrt(col[c]) * 1.05);
      }
    }
  }
  const hud = (x, y) => x > 336 && x < 508 && y > 337 && y < 383; // رقم الدم وشريطه فوق السلاح، فاللي تحتهم مش باين
  let magPx = 0, gun = 0, shell = 0, near = 1e9, mid = 0; for (let i = 0; i < W * H; i++) if (mask[i]) { if (Math.hypot(i % W + .5 - W / 2, Math.floor(i / W) + .5 - H / 2) < 40) mid++; if (mask[i] === 1 && !hud(i % W, Math.floor(i / W))) magPx++; if (mask[i] < 3) gun++; if (mask[i] === 4) shell++; near = Math.min(near, Math.hypot(i % W + .5 - W / 2, Math.floor(i / W) + .5 - H / 2)); } for (const [dx, dy] of [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]]) { const o = ((H / 2 + dy) * W + W / 2 + dx) * 3; buf[o] = buf[o + 1] = buf[o + 2] = 255; } for (let x = 337; x < 508; x++) for (const y of [338, 382]) { const o = (y * W + x) * 3; buf[o] = buf[o + 1] = buf[o + 2] = 255; } for (let a = 0; a < 6.28; a += .02) { const o = (Math.round(332 + Math.sin(a) * 55) * W + Math.round(765 + Math.cos(a) * 55)) * 3; buf[o] = 255; buf[o + 1] = 90; buf[o + 2] = 40; }
  return { png: await sharp(buf, { raw: { width: W, height: H, channels: 3 } }).extract(toss ? { left: 110, top: 60, width: 440, height: 330 } : { left: 330, top: 40, width: 514, height: 350 }).png().toBuffer(), mag: magPx, gun: +(gun / W / H * 100).toFixed(1), near: Math.round(near), shell, mid: mid / (Math.PI * 1600) };
}
// node tools/assets/soft.mjs cover gabbar,hoga ['{"gabbar":{"lift":-.14}}'] : التعمير بيغطي كام من دايرة 40 بكسل حوالين العلامة، ولمدة قد إيه (فوق 15%). التاني أرقام مقترحة فوق اللي في view.js
if (process.argv[2] === 'cover') {
  const more = JSON.parse(process.argv[4] || '{}'); for (const id of process.argv[3].split(',')) for (const k of ['reload', 'reloadFull']) {
    const sec = WEAPONS.find(w => w.id === id)[k], N = 24, L = []; for (let i = 0; i <= N; i++) L.push((await draw(id, k, i / N, { ...LIVE[id], ...more[id] })).mid * 100); const hip = (await draw(id, null, 0, { ...LIVE[id], ...more[id] })).mid * 100;
    console.log(id.padEnd(8), k.padEnd(10), `واقف ${hip.toFixed(0)}% | أقصى ${Math.max(...L).toFixed(0)}% | متوسط ${(L.reduce((a, b) => a + b) / L.length).toFixed(0)}% | مغطي ${Math.round(sec * L.filter(x => x > 15).length / L.length * 1000)} مللي من ${Math.round(sec * 1000)}`);
  } process.exit();
}
const rpm = id => WEAPONS.find(w => w.id === id).rpm;
// node tools/assets/soft.mjs rim kaser,ladgha : آخر الكُم باين في أي لحظة؟ (نفس شرط tests/guns.mjs، بالعرض والطول)
if (process.argv[2] === 'rim') {
  for (const id of process.argv[3].split(',')) for (const [nm, asp] of [['عرض', 844 / 390], ['طول', 412 / 915]]) for (const shake of [0, 1, -1]) {
    const r = memo['rig' + id] ||= await rig(id), p = r.parts[1], bind = n => new V3().setFromMatrixPosition(p.inv[p.names.indexOf(n)].clone().invert()), R = [], V = LIVE[id] || {}, d = GUNS[id], T = Math.tan((asp > 1 ? 46 : 62) * Math.PI / 360), hip = asp > 1 ? .108 : Math.min(.19, T * .62 * asp * .62), low = (id === 'ladgha' ? -.225 : -.25) + (asp > 1 ? .06 : 0), bad = [];
    for (const s of 'LR') { const e = bind(s + '_elbow'), dir = bind(s + '_arm').sub(e).normalize(), L = []; p.pos.forEach((q, i) => { let k = 0; for (let c = 1; c < 4; c++) if (p.w[i][c] > p.w[i][k]) k = c; if (p.names[p.j[i][k]][0] === s) L.push([new V3(...q).sub(e).dot(dir), i]); }); const top = Math.max(...L.map(x => x[0])); R.push(...L.filter(x => x[0] > top - .012).map(x => x[1])); }
    for (const k of ['idle', 'fire', 'reload', 'reloadFull', 'draw']) for (let i = 0; i <= 40; i++) {
      const q = i / 40, [a, b] = d.clips[k], rr = k.startsWith('reload') ? Math.min(1, Math.sin(Math.PI * q) * 1.8) : 0; tree(r, a + (b - a) * q); const hold = r.hold; stand(hold, id, { a: 0, rr, ph: phase(q, d.cues[k]), hip, y: low, aimY: 0 }); hold.updateMatrix();
      // أسوأ حالة: آخر الخزنة مع لفّة سريعة، في اتجاهين
      const rec = new Recoil(), sw = new Sway(), m = hold.matrix.clone(); if (shake) { rec.use(id); for (let n = 0; n < 12; n++) { rec.fire(id); for (let f = 0; f < 4; f++) rec.step(60 / rpm(id) / 4); } rec.fire(id); rec.step(1 / 30); sw.lag = [.06 * shake, .09 * shake]; sw.roll = .13 * shake; sw.deep = [.07 * shake, .07 * shake]; jolt(hold, rec, sw, { a: 0, muzzle: new V3(...d.muzzle), center: new V3(0, .04, (d.muzzle[2] + d.back) / 2), arm: id === 'ladgha' ? .3 : .16, ads: 1 }); hold.updateMatrix(); r.back.n = 0; r.back.arms(r.root, m.multiply(hold.matrix.clone().invert())); }
      const w = worlds(r), JM = p.names.map((n, j) => w[n].clone().multiply(p.inv[j])), v = new V3();
      if (R.some(i => { const o = new V3(); for (let c = 0; c < 4; c++) if (p.w[i][c]) o.addScaledVector(v.fromArray(p.pos[i]).applyMatrix4(JM[p.j[i][c]]), p.w[i][c]); return o.z < -.01 && Math.abs(o.x / -o.z / T / asp) < 1 && Math.abs(o.y / -o.z / T) < 1; })) bad.push(`${k} ${q.toFixed(2)}`);
    }
    console.log(id, nm, shake ? `هزّ ${shake}` : 'ثابت', bad.length ? 'آخر الكُم باين: ' + bad.join('، ') : 'تمام');
  } process.exit();
}
// node tools/assets/soft.mjs clip : حركة الضرب اللي جوه كل موديل بالبكسل، والاتنين مع بعض، وأقرب نقطة للعلامة مع التصويب
if (process.argv[2] === 'clip') {
  for (const { id, rpm, scope } of WEAPONS) {
    const S = new Sway(); S.level = 'off'; const len = Math.max(.2, Math.min(GUNS[id].clips.fire[1] - GUNS[id].clips.fire[0], 57 / rpm)), z = await draw(id, null, 0, LIVE[id] || {}, { rec: new Recoil(), only: true }); let alone = 0, both = 0, near = 1e9, was = 1e9; const R = new Recoil(), keep = RECOIL[id].clip; R.use(id); R.fire(id);
    for (let i = 1; i <= 30; i++) { R.step(1 / 60); const q = Math.min(1, i / 60 / len), on = q < 1 ? 'fire' : null; RECOIL[id].clip = 1; const a = await draw(id, on, q, LIVE[id] || {}, { rec: new Recoil(), only: true }), old = !scope && i < 14 && i % 2 ? (await draw(id, on, q, LIVE[id] || {}, { ads: 1, rec: new Recoil() })).near : 1e9; RECOIL[id].clip = keep; const b = await draw(id, on, q, LIVE[id] || {}, { rec: R, only: true }); alone = Math.max(alone, Math.hypot(a.x - z.x, a.y - z.y)); both = Math.max(both, Math.hypot(b.x - z.x, b.y - z.y)); was = Math.min(was, old); if (!scope && i < 14 && i % 2) near = Math.min(near, (await draw(id, on, q, LIVE[id] || {}, { ads: 1, rec: R })).near); }
    console.log(id.padEnd(8), `حركة الموديل لوحدها ${alone.toFixed(1)}px | معاها الارتداد ${both.toFixed(1)}px | أقرب للعلامة بالتصويب: الموديل كامل ${scope ? '-' : was}px، بالجدول ${scope ? '-' : near}px`);
  } process.exit();
}
// node tools/assets/soft.mjs feel kaser,gabbar [فولدر] : شريط 6 كادرات لطلقة، وخزنة، ولفّة سريعة
if (process.argv[2] === 'feel') {
  for (const id of process.argv[3].split(',')) {
    const w = WEAPONS.find(w => w.id === id), gap = 60 / w.rpm, L = [], run = async (j, shots, ads, times, spin = 0) => { const R = new Recoil(), S = new Sway(), q = new Q4(); R.use(id); let t = 0, next = 0, n = 0, i = 0, last = 9; const dt = 1 / 120; while (i < times.length) { if (n < shots && t >= next) { R.fire(id); n++; next += Math.max(gap, dt); last = 0; } if (spin) { q.setFromEuler(new Euler(0, -spin * Math.min(t, .35), 0)); S.motion(q, dt, 0); } R.step(dt); S.update(dt, id, ads, w.scope); if (t >= times[i]) { const o = await draw(id, last < .3 ? 'fire' : null, last / Math.max(.2, 57 / w.rpm), LIVE[id] || {}, { ads, rec: R, sway: S }); L.push({ input: await sharp(o.png).resize(340, 232).png().toBuffer(), left: i * 340, top: j * 232 }); i++; } t += dt; last += dt; } };
    const full = Math.min(w.mag, 30) * gap; await run(0, 1, 0, [0, .02, .05, .1, .2, .4]); await run(1, w.mag, 0, [0, full * .25, full * .5, full * .75, full, full + .25].map(x => Math.min(x, 6))); await run(2, 0, 0, [.02, .1, .2, .34, .5, .8], 3); await run(3, w.mag, 1, [0, .03, full * .3, full * .6, full, full + .25]);
    await sharp({ create: { width: 2040, height: 928, channels: 3, background: '#000' } }).composite(L).jpeg({ quality: 86 }).toFile(`${process.argv[4] || '.'}/feel_${id}.jpg`);
  } process.exit();
}
// node tools/assets/soft.mjs nade kaser,ladgha [فولدر] : السحب والحلقة والمسكة والرمية والإلغاء. كل صف لحظاته بالثانية
if (process.argv[2] === 'nade') {
  const T = [['frag', [.1, .25, .33, .45, .52, .58, .9], null], ['frag', [.9, .93, .97, 1.02, 1.12, 1.25, 1.36], .88], [process.env.KIND || 'flash', [.1, .25, .4, .52, .58, .7, 1.2], null]]; for (const id of process.argv[3].split(',')) { const L = [], info = []; for (const [j, [kind, times, go]] of T.entries()) { const t = await nade(), ev = []; t.onevent = (e, k) => ev.push(e + '@' + now.toFixed(2)); let now = 0, i = 0, fired = false; const dt = 1 / 120; while (i < times.length) { if (go !== null && now >= go && !fired) { fired = true; t.go(.5, kind); } t.update(dt, fired ? null : kind); if (now >= times[i] - 1e-6) { const o = await draw(id, null, 0, LIVE[id] || {}, { rec: new Recoil(), toss: t }); info.push(`${times[i]}: قنبلة ${o.shell}px علامة ${o.near}`); L.push({ input: await sharp(o.png).resize(330, 248).png().toBuffer(), left: i * 332, top: j * 250 }); i++; } now += dt; } console.log(id, kind, ev.join(' '), info.splice(0).join(' | ')); }
    await sharp({ create: { width: 7 * 332, height: T.length * 250, channels: 3, background: '#000' } }).composite(L).jpeg({ quality: 88 }).toFile(`${process.argv[4] || '.'}/nade_${id}.jpg`); } process.exit();
}
const [out, spec] = process.argv.slice(2), rows = JSON.parse(spec), cw = 340, ch = 232, cols = Math.max(...rows.map(r => (r.t || [0]).length)), L = [];
for (const [j, r] of rows.entries()) { const info = []; for (const [i, t] of (r.t || [0]).entries()) { const o = await draw(r.id, r.clip, t, r.view || LIVE[r.id] || {}, { ads: r.ads || 0, lit: r.lit || 0, glow: { ...GLOW, ...r.glow } }); info.push(`${t}: خزنة ${o.mag} سلاح ${o.gun}% علامة ${o.near}`); L.push({ input: await sharp(o.png).resize(cw, ch).png().toBuffer(), left: i * cw, top: j * ch }); } console.log(j, r.tag || r.id, info.join(' | ')); }
await sharp({ create: { width: cols * cw, height: rows.length * ch, channels: 3, background: '#000' } }).composite(L).jpeg({ quality: 88 }).toFile(out);
