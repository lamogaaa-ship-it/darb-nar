// pipeline الأسلحة كله بأمر واحد:  node tools/assets/build.mjs [id ...]      (الخام من DN_ASSETS أو ~/Projects/darb-nar-assets، قراءة بس. واللي عليه كتابة بيتقرا من نسخته النضيفة: clean.mjs الأول)
// بيطلّع assets/weapons/v2/<id>.glb و<id>-low.glb وhands.glb، وjs/viewmodel/manifest.js
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { MeshoptSimplifier } from 'meshoptimizer';
import { bodyMesh } from './body.mjs';
import { Raw, boneMap, THREE, FPS, M } from './rig.mjs';
import { GUNS, RARE, THROW, ARMS, SRC, SIZE } from './config.mjs';
import { rawOf } from './clean.mjs';
import { merge, compact, simplify, islands, silencer, empty } from './geo.mjs';
import { gunSkin, handSkin, lowSkin, atlas } from './skins.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..'), out = path.join(root, 'assets/weapons/v2'), V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4;
mkdirSync(out, { recursive: true }); mkdirSync(path.join(root, 'js/viewmodel'), { recursive: true });
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const FI = ['thumb', 'point', 'middle', 'ring', 'pink'], HB = ['arm', 'elbow', 'wrist', ...FI.flatMap(f => [1, 2, 3].map(i => f + i))], TW = { twista: .36, twistb: .78 }, HJ = ['L', 'R'].flatMap(s => [...HB, ...Object.keys(TW)].map(b => s + '_' + b)); // twist: عضمتين في الساعد بياخدوا جزء من لفّة الرسغ، فالكُم مايتعصرش
const up = n => { const [s, b] = n.split('_'); return b === 'arm' ? null : s + '_' + (b === 'elbow' ? 'arm' : b === 'wrist' || b in TW ? 'elbow' : /1$/.test(b) ? 'wrist' : b.slice(0, -1) + (b.at(-1) - 1)); };
const PIV = new Q4().setFromAxisAngle(new V3(0, 1, 0), Math.PI), P = m => new V3().setFromMatrixPosition(m), rotOf = m => { const q = new Q4(); m.decompose(new V3(), q, new V3()); return q; }, r5 = a => a.map(x => +x.toFixed(4));

// ---------- الهيكل ----------
// عضم الإيد في الخام بأسامينا، وفيه 4 = طرف الصباع
function handNodes(raw) {
  const m = boneMap(raw); if (!m.L_order) return m;
  for (const s of ['L', 'R']) { const o = m[s + '_order']; ['point', 'middle', 'ring', 'pink'].forEach((f, k) => { for (let i = 1; i < 4; i++) m[`${s}_${f}${i}`] = o[k * 4 + i]; }); for (let i = 0; i < 3; i++) m[`${s}_thumb${i + 1}`] = o[16 + i]; for (const f of FI) m[`${s}_${f}4`] = m[`${s}_${f}3`].listChildren()[0]; } return m;
}
function bindPose(raw, map) {
  const B = new Map(); for (const s of raw.doc.getRoot().listSkins()) for (const [j, b] of raw.bind(s)) B.set(j, b);
  const get = n => { if (B.has(n)) return B.get(n); const p = raw.parent.get(n); if (!p) throw new Error('مفيش ربط لـ' + n.getName()); const b = get(p).clone().multiply(new M4().compose(new V3(...n.getTranslation()), new Q4(...n.getRotation()), new V3(...n.getScale()))); B.set(n, b); return b; };
  const o = {}; for (const s of ['L', 'R']) for (const b of [...HB, ...FI.map(f => f + 4)]) { const x = map[s + '_' + b]; if (!x) { const k = s + '_' + b.slice(0, -1), a = o[k + 2], c = o[k + 3]; o[s + '_' + b] = { p: c.p.clone().multiplyScalar(1.8).addScaledVector(a.p, -.8), q: c.q.clone() }; continue; } const m = get(x); o[s + '_' + b] = { p: P(m), q: rotOf(m) }; } return o; // طرف الصباع لو مش موجود في الهيكل: على خط العقلتين
}
const palm = (g, s) => { const w = g(s + '_wrist'), x = g(s + '_middle1').clone().sub(w).normalize(), n = g(s + '_point1').clone().sub(w).cross(g(s + '_pink1').clone().sub(w)).normalize(), y = n.clone().cross(x).normalize(); n.copy(x).cross(y); return new Q4().setFromRotationMatrix(new M4().makeBasis(x, y, n)); };
const size = g => ['L', 'R'].reduce((t, s) => { const d = (a, b) => g(`${s}_${a}`).distanceTo(g(`${s}_${b}`)); return t + d('middle1', 'middle2') + d('middle2', 'middle3') + d('point1', 'pink1'); }, 0) / 2;
// ثابت التحويل من عضمة الخام لعضمة الإيد الموحّدة
function retarget(src, mst) {
  const A = {}; for (const s of ['L', 'R']) {
    const Q = palm(n => src[n].p, s).multiply(palm(n => mst[n].p, s).invert());
    for (const b of HB) {
      const n = s + '_' + b, kid = b === 'arm' ? 'elbow' : b === 'elbow' ? 'wrist' : b === 'wrist' ? null : b.slice(0, -1) + (+b.at(-1) + 1), R = Q.clone();
      if (kid) { const d = o => o[s + '_' + kid].p.clone().sub(o[n].p).normalize(); R.premultiply(new Q4().setFromUnitVectors(d(mst).applyQuaternion(Q), d(src))); }
      A[n] = src[n].q.clone().invert().multiply(R.multiply(mst[n].q));
    }
  } return A;
}

// ---------- الإيدين الموحّدة ----------
const armsNode = raw => { const L = raw.nodes.filter(n => n.getSkin() && n.getMesh()); return L.find(n => /arms/i.test(n.getMesh().getName())) || L[0]; };
const master = await (async () => {
  const raw = await Raw.open(path.join(SRC, ARMS.src)), map = handNodes(raw), b = bindPose(raw, map), k = SIZE / size(n => b[n].p);
  for (const n in b) b[n].p.multiplyScalar(k); for (const s of ['L', 'R']) for (const t in TW) b[`${s}_${t}`] = { p: b[s + '_elbow'].p.clone().lerp(b[s + '_wrist'].p, TW[t]), q: b[s + '_elbow'].q.clone() }; return { raw, map, bind: b, k };
})();
const LEN = { elbow: master.bind.R_elbow.p.distanceTo(master.bind.R_wrist.p), arm: master.bind.R_arm.p.distanceTo(master.bind.R_elbow.p) };
// لفّة الرسغ حوالين محور الساعد، موزّعة على عضمتي اللفّة. w: العضم في مساحة السلاح
function twist(w) {
  for (const s of ['L', 'R']) {
    const e = w[s + '_elbow'], r = w[s + '_wrist'], B = master.bind, d = r.p.clone().sub(e.p).normalize(), q = r.q.clone().multiply(e.q.clone().multiply(B[s + '_elbow'].q.clone().invert()).multiply(B[s + '_wrist'].q).invert()); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    const a = 2 * Math.atan2(q.x * d.x + q.y * d.y + q.z * d.z, q.w); for (const t in TW) w[`${s}_${t}`] = { p: e.p.clone().lerp(r.p, TW[t]), q: new Q4().setFromAxisAngle(d, a * TW[t]).multiply(e.q) };
  } return w;
}

function prims(node, mat, f) { // بيقرا الـmesh لمصفوفات
  const out = []; for (const p of node.getMesh().listPrimitives()) { if (mat && !mat(p.getMaterial().getName())) continue; const a = k => p.getAttribute(k), g = empty(), n = a('POSITION').getCount(), J = a('JOINTS_0'), W = a('WEIGHTS_0'), v = new V3(), nn = new V3(), m = f, nm = m && new THREE.Matrix3().getNormalMatrix(m); for (let i = 0; i < n; i++) { v.fromArray(a('POSITION').getElement(i, [])); nn.fromArray(a('NORMAL').getElement(i, [])); if (m) { v.applyMatrix4(m); nn.applyMatrix3(nm).normalize(); } g.pos.push(v.x, v.y, v.z); g.nrm.push(nn.x, nn.y, nn.z); g.uv.push(...a('TEXCOORD_0').getElement(i, [])); if (J) { g.j.push(...J.getElement(i, [])); g.w.push(...W.getElement(i, [])); } } g.idx = [...p.getIndices().getArray()]; g.mat = p.getMaterial(); out.push(g); } return out;
}
const triangles = (g, part) => { const o = []; for (let i = 0; i < g.idx.length; i += 3) { const t = [g.idx[i], g.idx[i + 1], g.idx[i + 2]]; o.push({ p: t.map(k => g.pos.slice(k * 3, k * 3 + 3)), uv: t.map(k => g.uv.slice(k * 2, k * 2 + 2)), part: typeof part === 'function' ? part(t[0]) : part }); } return o; };

// ---------- كتابة glb ----------
// الـUV المتكرر (برّه 0..1) بيتقصّ لكل مثلث، وبعده يتنقل لمكانه في الخامة الواحدة
function tile(g, fu, fv) {
  const J = g.j.length / (g.pos.length / 3), K = new Map(), o = { ...empty(), f: g.f && [], part: g.part, mat: g.mat };
  for (let t = 0; t < g.idx.length; t += 3) { const I = g.idx.slice(t, t + 3), [du, dv] = [0, 1].map(c => Math.floor(I.reduce((a, i) => a + g.uv[i * 2 + c], 0) / 3)); for (const i of I) { const key = i + '|' + du + '|' + dv; let k = K.get(key); if (k === undefined) { K.set(key, k = K.size); for (let c = 0; c < 3; c++) { o.pos.push(g.pos[i * 3 + c]); o.nrm.push(g.nrm[i * 3 + c]); } o.uv.push(fu(clampUV(g.uv[i * 2] - du)), fv(clampUV(g.uv[i * 2 + 1] - dv))); for (let c = 0; c < J; c++) { o.j.push(g.j[i * J + c]); o.w.push(g.w[i * J + c]); } if (g.f) o.f.push(g.f[i]); } o.idx.push(k); } }
  return Object.assign(g, o);
}
const clampUV = x => Math.min(.9995, Math.max(.0005, x));
function primitive(doc, buf, g, mat, skinned) { const acc = (a, t) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf), p = doc.createPrimitive().setMaterial(mat).setIndices(acc(g.pos.length / 3 > 65535 ? new Uint32Array(g.idx) : new Uint16Array(g.idx), 'SCALAR')).setAttribute('POSITION', acc(new Float32Array(g.pos), 'VEC3')).setAttribute('NORMAL', acc(new Float32Array(g.nrm), 'VEC3')).setAttribute('TEXCOORD_0', acc(new Float32Array(g.uv), 'VEC2')); if (skinned) p.setAttribute('JOINTS_0', acc(new Uint8Array(g.j), 'VEC4')).setAttribute('WEIGHTS_0', acc(new Float32Array(g.w), 'VEC4')); return p; }
function material(doc, name, t) { const tex = (d, n) => doc.createTexture(name + '_' + n).setImage(new Uint8Array(d)).setMimeType('image/webp'), m = doc.createMaterial(name).setBaseColorTexture(tex(t.base, 'base')); if (t.nrm) m.setNormalTexture(tex(t.nrm, 'nrm')); if (t.orm) { const o = tex(t.orm, 'orm'); m.setMetallicRoughnessTexture(o); if (t.occ) m.setOcclusionTexture(o); if (t.glow) m.setEmissiveTexture(tex(t.glow, 'glow')).setEmissiveFactor([1, 1, 1]); m.setMetallicFactor(1).setRoughnessFactor(1); } else m.setMetallicFactor(t.metal ?? .35).setRoughnessFactor(t.rough ?? .55); return m; }
async function save(doc, file, skinned) {
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ pattern: /^(POSITION|NORMAL|TEXCOORD|WEIGHTS)/, quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14, quantizeWeight: 8 }));
  const b = await io.writeBinary(doc); writeFileSync(file, b); return b.length;
}

// ---------- الحركة ----------
const mix = (a, b, k) => ({ t: a.t.clone().lerp(b.t, k), r: a.r.clone().slerp(b.r, k), s: a.s.clone().lerp(b.s, k) });
// إطارات المقاطع بعد اللزق. كل فريم = { joint: {t,r,s} }
function stitch(segs, sample, x = 0) { let F = []; segs.forEach(([a, b], i) => { const S = []; for (let f = a; f <= b; f++) S.push(sample(f)); const n = Math.min(Array.isArray(x) ? x[i - 1] || 0 : x, S.length, F.length); if (i && n) { const tail = F.splice(-n); F.push(...tail.map((A, k) => Object.fromEntries(Object.keys(A).map(j => [j, mix(A[j], S[k][j], (k + 1) / (n + 1))])))); S.splice(0, n); } F.push(...S); }); return F; }
// نشيل المفاتيح اللي الخط المستقيم بين جيرانها بيعدّي عليها
function thin(F, get, err, tol, keep) { const K = [0]; let a = 0; while (a < F.length - 1) { let b = a + 1; for (let e = a + 2; e < F.length; e++) { if (keep.has(e - 1)) break; let ok = true; for (let k = a + 1; k < e && ok; k++) ok = err(get(F[a]), get(F[e]), (k - a) / (e - a), get(F[k])) <= tol; if (!ok) break; b = e; } K.push(b); a = b; } return K; }
const E = { r: (a, b, k, v) => a.clone().slerp(b, k).angleTo(v), t: (a, b, k, v) => a.clone().lerp(b, k).distanceTo(v), s: (a, b, k, v) => a.clone().lerp(b, k).distanceTo(v) }, TOL = { r: .0035, t: .00025, s: .003 }, PATH = { r: 'rotation', t: 'translation', s: 'scale' };
function animate(doc, buf, name, F, nodes, keep) {
  const an = doc.createAnimation(name); let keys = 0;
  for (const j in nodes) {
    let p = null; for (const f of F) { const r = f[j].r; if (p && p.dot(r) < 0) r.set(-r.x, -r.y, -r.z, -r.w); p = r; }
    const z = F[0][j]; nodes[j].setTranslation(z.t.toArray()).setRotation(z.r.toArray()).setScale(z.s.toArray());
    for (const c of ['t', 'r', 's']) { if (F.every(f => E[c](z[c], z[c], 0, f[j][c]) < TOL[c] * .7)) continue; const K = thin(F, f => f[j][c], E[c], TOL[c], keep); keys += K.length; const A = (a, t) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf), s = doc.createAnimationSampler().setInput(A(new Float32Array(K.map(k => k / FPS)), 'SCALAR')).setOutput(c === 'r' ? A(Int16Array.from(K.flatMap(k => F[k][j].r.toArray().map(v => Math.round(v * 32767)))), 'VEC4').setNormalized(true) : A(new Float32Array(K.flatMap(k => F[k][j][c].toArray())), 'VEC3')).setInterpolation('LINEAR'); an.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(nodes[j]).setTargetPath(PATH[c]).setSampler(s)); }
  } return keys;
}
// كتف واحد لكل الأسلحة: مكانه ثابت من مسكة الزناد، والكوع بينه وبين الرسغ (IK بعضمتين). لو الإيد أبعد من طول الدراع الكتف بيتزحلق على نفس الخط، فالكُم بيدخل الكادر من نفس الناحية دايمًا
// LOW: أقل مسافة بين الكف وكتفه في الارتفاع. STRETCH: لما الإيد تبعد، كُم العضد بيتمدّد لحد الكتف بدل ما آخره يبان (راجع RIM=1)
const LOW = .6, STRETCH = .25, SHO = { L: new V3(-.3, -.4, .25), R: new V3(.2, -.15, .47) }, POLE = { L: new V3(-.6, -1, .1), R: new V3(.5, -1, .1) };
function reach(w, even) {
  for (const s of ['L', 'R']) {
    const e = w[s + '_elbow'], a = w[s + '_arm'], r = w[s + '_wrist'], de = e.p.clone().sub(r.p).normalize(), da = a.p.clone().sub(e.p).normalize(), S = SHO[s].clone(), D = (s === 'L' ? S.setY(Math.min(S.y, r.p.y - LOW)).setX(S.x + (r.p.x - .1 - S.x) * .5) : S).sub(r.p), d = Math.min(D.length(), (LEN.elbow + LEN.arm) * .985), far = Math.min(STRETCH, D.length() - d); D.normalize();
    const x = (LEN.elbow ** 2 - LEN.arm ** 2 + d * d) / (2 * d), X = Math.max(-LEN.elbow, Math.min(LEN.elbow, x)), h = Math.sqrt(Math.max(0, LEN.elbow ** 2 - X * X)), pole = POLE[s].clone().normalize().addScaledVector(de, .5); pole.addScaledVector(D, -pole.dot(D)).normalize();
    e.p.copy(r.p).addScaledVector(D, X).addScaledVector(pole, h); a.p.copy(r.p).addScaledVector(D, d + far); e.q.premultiply(new Q4().setFromUnitVectors(de, e.p.clone().sub(r.p).normalize())); a.q.premultiply(new Q4().setFromUnitVectors(da, a.p.clone().sub(e.p).normalize()));
    if (even) { // هيكل لفّة عضمه غير هيكلنا: لفّة الساعد من الرسغ، والعضد من الساعد، فالكُم مايتعصرش
      const B = master.bind, at = (o, p) => B[s + '_' + p].p.clone().sub(B[s + '_' + o].p).normalize(), from = (o, n, v) => { const q = o.q.clone().multiply(B[s + '_' + (o === r ? 'wrist' : 'elbow')].q.clone().invert()), d = at(o === r ? 'wrist' : 'elbow', n === e ? 'elbow' : 'arm').applyQuaternion(q); return new Q4().setFromUnitVectors(d, v).multiply(q).multiply(B[s + '_' + (n === e ? 'elbow' : 'arm')].q); };
      const roll = from(r, e, e.p.clone().sub(r.p).normalize()); e.q.copy(roll); a.q.copy(from(e, a, a.p.clone().sub(e.p).normalize()));
    }
  } return w;
}
// عضم الإيدين في مساحة السلاح لفريم واحد، بطول دراعنا. down: بعد reach
function handsAt(W, map, A, N, down = false) {
  const w = {}; for (const s of ['L', 'R']) for (const b of HB) { const n = s + '_' + b; w[n] = { p: P(W.get(map[n])).applyMatrix4(N), q: PIV.clone().multiply(rotOf(W.get(map[n]))).multiply(A[n]) }; }
  if (down) reach(w); else for (const s of ['L', 'R']) { const e = w[s + '_elbow'], a = w[s + '_arm'], r = w[s + '_wrist'], de = e.p.clone().sub(r.p).normalize(), da = a.p.clone().sub(e.p).normalize(); e.p.copy(r.p).addScaledVector(de, LEN.elbow); a.p.copy(e.p).addScaledVector(da, LEN.arm); }
  return { l: local(twist(w)), w };
}
function local(w) {
  const l = {}; for (const n of HJ) { const u = up(n), one = new V3(1, 1, 1); if (!u) l[n] = { t: w[n].p.clone(), r: w[n].q.clone(), s: one }; else { const i = w[u].q.clone().invert(); l[n] = { t: w[n].p.clone().sub(w[u].p).applyQuaternion(i), r: i.multiply(w[n].q), s: one }; } } return l;
}
const palmAt = (w, s) => ['point1', 'pink1', 'point3', 'pink3'].reduce((v, b) => v.add(w[`${s}_${b}`].p), new V3()).multiplyScalar(.25);
const one = () => ({ t: new V3(), r: new Q4(), s: new V3(1, 1, 1) });

// سحب الأجزاء بإيد الشمال بعد التعمير: الأصل مافيهوش. كف مفتوح من لقطة في الأصل (open)، ملفوف rot، والإبهام قدام يد السحب (grab) بمسافة hook، يرجع بيها ويسيبها
function rack({ fade, open, rot, hook, pull, tilt }, F, pose, idle, joints, bolt, grab) {
  const S = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, N = [8, 2, 4, 2, 2, 9], T = N.reduce((a, n) => [...a, a.at(-1) + n], [0]), G = [], leg = (f, i) => S((f - T[i]) / N[i]), LH = Object.keys(idle.w).filter(n => n[0] === 'L' && !/arm|elbow|twist/.test(n)), mv = (o, m) => ({ p: o.p.clone().applyMatrix4(m), q: rotOf(m).multiply(o.q) }), rel = w => { const i = w.L_wrist.q.clone().invert(); return Object.fromEntries(LH.map(n => [n, { p: w[n].p.clone().sub(w.L_wrist.p).applyQuaternion(i), q: i.clone().multiply(w[n].q) }])); };
  const src = pose(open), gi = src.world.gun.clone().invert(), A = rel(idle.w), B = rel(src.w), q1 = new Q4().setFromEuler(new THREE.Euler(...rot)).multiply(mv(src.w.L_wrist, gi).q), p1 = new V3(...grab).add(new V3(...hook)).sub(B.L_thumb2.p.clone().lerp(B.L_thumb3.p, .6).applyQuaternion(q1));
  for (let f = 0; f <= T.at(-1); f++) {
    const on = leg(f, 0) * (1 - leg(f, 5)), back = leg(f, 2), shut = S((f - T[4]) / N[4]), hit = Math.exp(-(((f - T[5]) / 1.6) ** 2)), p = { world: {}, w: {} };
    const body = new M4().compose(new V3(0, -.012 * on, .018 * back * (1 - shut) - .012 * hit), new Q4().setFromEuler(new THREE.Euler(.05 * on + .03 * hit, .04 * on, tilt * on)), new V3(1, 1, 1));
    for (const k in idle.world) p.world[k] = body.clone().multiply(k === bolt ? new M4().makeTranslation(0, 0, pull * back * (1 - shut)) : new M4()).multiply(idle.world[k]); for (const n in idle.w) p.w[n] = mv(idle.w[n], body);
    const wp = idle.w.L_wrist.p.clone().lerp(p1, on).add(new V3(-.035 * Math.sin(Math.PI * on), 0, (pull * back + .015 * leg(f, 3)) * on)), wq = idle.w.L_wrist.q.clone().slerp(q1, on); for (const n of LH) p.w[n] = mv({ p: A[n].p.clone().lerp(B[n].p, on).applyQuaternion(wq).add(wp), q: wq.clone().multiply(A[n].q.clone().slerp(B[n].q, on)) }, body); G.push(joints(p));
    if (process.env.DRY && f === T[2]) console.log('مسكة يد السحب:', Object.keys(p.w).filter(n => /^L_(thumb|point|middle3|pink3|wrist)/.test(n)).map(n => n + ' ' + p.w[n].p.clone().applyMatrix4(body.clone().invert()).toArray().map(x => x.toFixed(3)).join()).join(' | '));
  }
  const n = Math.min(fade, F.length), tail = F.splice(-n); return [...F, ...tail.map((a, k) => Object.fromEntries(Object.keys(a).map(j => [j, mix(a[j], G[k][j], (k + 1) / (n + 1))]))), ...G.slice(n)];
}

const under = (n, stop) => n.listChildren().flatMap(c => stop.has(c) ? [] : [c, ...under(c, stop)]);
// السلاح في الأصل ممسوك مايل شوية: بنلفّه هو والإيدين لأقرب محاور مستقيمة للموديل نفسه
function level(raw, W0, N, gunNode, id) {
  const C = GUNS[id] || RARE[id], n = raw.nodes.find(n => n.getMesh() && (C.skinned ? n.getSkin()?.listJoints().includes(gunNode) && !(C.arms || /arms/).test(n.getMesh().getName()) : raw.parent.get(n) === raw.by[C.parts.Body])), J = n.getSkin()?.listJoints(), I = J && M(n.getSkin().getInverseBindMatrices().getElement(J.indexOf(gunNode), [])), q = rotOf(J ? N.clone().multiply(W0.get(gunNode)).multiply(I) : N.clone().multiply(W0.get(n))), m = new M4().makeRotationFromQuaternion(q), ax = [0, 1, 2].map(i => new V3().setFromMatrixColumn(m, i)), snap = v => { const a = v.toArray().map(Math.abs), k = a.indexOf(Math.max(...a)); return new V3().setComponent(k, Math.sign(v.getComponent(k))); };
  const X = snap(ax[0]), Y = snap(ax[1]), c = new Q4().setFromRotationMatrix(new M4().makeBasis(X, Y, X.clone().cross(Y))).multiply(q.invert()), e = new THREE.Euler().setFromQuaternion(c, 'YXZ'); console.log(`${id}: ميل اتعدّل ${[e.x, e.y, e.z].map(x => (x * 57.3).toFixed(1)).join('، ')} درجة`); return c;
}

async function buildGun(id) {
  const C = GUNS[id] || RARE[id], raw = await Raw.open(rawOf(id)), map = handNodes(raw), A = retarget(bindPose(raw, map), master.bind), strip = raw.anims[0], anim = k => C.anim ? raw.anims.find(a => a.name === C.anim[k]) : strip;
  const W0 = raw.at(anim('idle'), C.clips.idle[0][0] / FPS), s = SIZE / size(n => P(W0.get(map[n]))), gunNode = raw.by[C.root];
  // الأصل: نص مسكة إيد الزناد، وعلى خط نص السلاح في العرض
  const N = new M4().compose(new V3(), PIV, new V3(s, s, s)); if (C.level) N.premultiply(new M4().makeRotationFromQuaternion(level(raw, W0, N, gunNode, id))); const g0 = palmAt(handsAt(W0, map, A, N).w, 'R');
  const parts = {}; if (C.parts) for (const [k, n] of Object.entries(C.parts)) parts[k] = raw.by[n]; else { const walk = n => { for (const c of n.listChildren()) { if (c.getMesh()) continue; parts[c.getName()] = c; walk(c); } }; walk(gunNode); }
  const names = Object.keys(parts), inv0 = {}; for (const k of names) inv0[k] = W0.get(parts[k]).clone().invert(); inv0.gun = W0.get(gunNode).clone().invert();
  // هندسة في وضع السكون
  let geo = {}; const load = N0 => {
    const o = {}; if (C.skinned) {
      for (const n of raw.nodes.filter(n => n.getSkin() && n.getMesh() && !(C.arms || /arms/).test(n.getMesh().getName()))) { const sk = n.getSkin(), J = sk.listJoints(), I = sk.getInverseBindMatrices(), B = J.map((j, i) => N0.clone().multiply(W0.get(j)).multiply(M(I.getElement(i, [])))), part = J.map(j => { for (let x = j; x; x = raw.parent.get(x)) { const p = names.findIndex(k => parts[k] === x); if (p >= 0) return p; } return -1; });
        for (const g of prims(n)) {
          if (C.skip?.includes(g.mat.getName())) continue; const v = new V3(), mats = B.map(b => new THREE.Matrix3().getNormalMatrix(b)), cnt = g.pos.length / 3, own = [], vote = {};
          // كل رأس على عضمة واحدة. اللي وزنه خربان (مجموعه مش 1) أو على عضمة مش من السلاح بياخد عضمة أغلب القطعة: دي كانت الخطوط الشاردة
          for (let i = 0; i < cnt; i++) { const q = g.w.slice(i * 4, i * 4 + 4), sum = q[0] + q[1] + q[2] + q[3]; let w = 0; for (let k = 1; k < 4; k++) if (q[k] > q[w]) w = k; const ji = g.j[i * 4 + w]; own.push(Math.abs(sum - 1) < .02 && part[ji] >= 0 ? ji : -1); if (own[i] >= 0) vote[ji] = (vote[ji] || 0) + 1; }
          const most = +Object.entries(vote).sort((a, b) => b[1] - a[1])[0][0], lost = own.filter(x => x < 0).length; if (lost && N0 === N) console.log(`${id}: ${lost} رأس شارد في ${g.mat.getName()} اترجّعوا لـ${J[most].getName()}`);
          for (let i = 0; i < cnt; i++) { const ji = own[i] < 0 ? most : own[i]; v.fromArray(g.pos, i * 3).applyMatrix4(B[ji]).toArray(g.pos, i * 3); v.fromArray(g.nrm, i * 3).applyMatrix3(mats[ji]).normalize().toArray(g.nrm, i * 3); g.j[i * 4] = part[ji] + 1; g.j[i * 4 + 1] = g.j[i * 4 + 2] = g.j[i * 4 + 3] = 0; g.w[i * 4] = 1; g.w[i * 4 + 1] = g.w[i * 4 + 2] = g.w[i * 4 + 3] = 0; }
          if (C.without) { const out = new Set(C.without.map(n => names.indexOf(n) + 1)); g.idx = g.idx.filter((_, i) => !out.has(g.j[g.idx[i - i % 3] * 4])); }
          if (C.drop || C.furn) { const keep = []; g.f = new Uint8Array(cnt); for (const L of islands(g)) { const n = L.length / 3; if (C.drop?.[g.mat.getName()]?.includes(n)) continue; keep.push(...L); if (C.furn?.[g.mat.getName()]?.includes(n)) for (const i of L) g.f[i] = 1; } g.idx = keep; }
          (o[g.mat.getName()] ||= []).push(g);
        } }
    } else for (const [i, k] of names.entries()) for (const c of C.parts ? under(parts[k], new Set(Object.values(parts))) : parts[k].listChildren()) if (c.getMesh()) for (const g of prims(c, null, N0.clone().multiply(W0.get(c)))) { const n = g.pos.length / 3; g.j = []; g.w = []; for (let q = 0; q < n; q++) { g.j.push(i + 1, 0, 0, 0); g.w.push(1, 0, 0, 0); } g.part = k; (o[g.mat.getName()] ||= []).push(g); } return o;
  };
  geo = load(N); { const xs = []; for (const g of Object.values(geo).flat()) if (!g.part || /^(base|Body)$/.test(g.part)) for (let i = 0; i < g.pos.length; i += 3) xs.push(g.pos[i]); xs.sort((a, b) => a - b); g0.x = C.skinned ? xs[xs.length >> 1] : (xs[0] + xs.at(-1)) / 2 * 0 + xs[xs.length >> 1]; }
  N.premultiply(new M4().makeTranslation(-g0.x, -g0.y, -g0.z)); geo = load(N);

  // Bolt-Action: العلبة الزرقا والحزام يتشالوا، والكاتم بتاعنا مكانهم
  let muzzleZ = null; const tex = await gunSkin.open(geo, C, id);
  if (id === 'saqr') { const cut = gunSkin.saqrCut(geo, tex, islands); geo = cut.geo; const bar = cut.barrel; geo.Rifle.push(silencer({ x: bar.x, y: bar.y, z: bar.z + .012, len: .235, r: .0215, box: gunSkin.BOX, joint: 1 })); muzzleZ = [bar.x, bar.y, bar.z + .012 - .235]; }
  const all = Object.values(geo).flat(), bb = new THREE.Box3(), v = new V3(); for (const g of all) if (!C.brass.some(b => g.part?.startsWith(b))) for (let i = 0; i < g.pos.length; i += 3) bb.expandByPoint(v.fromArray(g.pos, i));
  const partOf = g => i => names[g.j[i * 4] - 1], R0 = handsAt(W0, map, A, N).w;
  // نقط التثبيت
  const front = []; for (const g of all) for (let i = 0; i < g.pos.length; i += 3) if (g.pos[i + 2] < bb.min.z + .006) front.push(g.pos.slice(i, i + 3)); const mid = c => (Math.min(...front.map(f => f[c])) + Math.max(...front.map(f => f[c]))) / 2;
  const muzzle = muzzleZ || [mid(0), mid(1), bb.min.z]; const boltV = []; for (const g of all) { const f = partOf(g); for (let i = 0; i < g.pos.length / 3; i++) if (f(i) === (C.port || C.bolt)) boltV.push(g.pos.slice(i * 3, i * 3 + 3)); }
  const avg = c => boltV.reduce((t, p) => t + p[c], 0) / (boltV.length || 1); let sight = [0, -9, 0]; for (const g of all) for (let i = 0; i < g.pos.length; i += 3) if (g.pos[i + 2] > -.22 && g.pos[i + 2] < .14 && g.pos[i + 1] > sight[1]) sight = g.pos.slice(i, i + 3);
  const raw3 = a => new V3(...a).applyMatrix4(N).toArray(); if (C.sightRaw) sight = raw3(C.sightRaw); if (C.sightMid) sight[0] = 0; // أعلى نقطة طلعت على ركن الشعيرة مش في نصها
  const PO = C.portRaw ? raw3(C.portRaw) : C.portAt || [Math.max(.012, avg(0)), avg(1), avg(2)];

  // الحركة
  const D3 = (o, p) => { const a = one(); (p ? p.clone().invert().multiply(o) : o).decompose(a.t, a.r, a.s); return a; };
  const pose = an => f => { // gun وكل قطعة كمصفوفة حركة في مساحة السلاح، والإيدين بعضمهم
    const W = raw.at(an, f), Ni = N.clone().invert(), D = (n, i) => N.clone().multiply(W.get(n)).multiply(i).multiply(Ni), world = { gun: D(gunNode, inv0.gun) }; for (const k of names) world[k] = D(parts[k], inv0[k]); return { world, w: handsAt(W, map, A, N).w };
  };
  const joints = ({ world, w }) => { const L = { rig: one(), gun: D3(world.gun) }; for (const k of names) { const o = D3(world[k], world.gun); o.t.add(pivot[k].clone().multiply(o.s).applyQuaternion(o.r)); L[k] = o; } return Object.assign(L, local(twist(reach(w, C.even)))); };
  const sample = (an, rate = FPS) => f => joints(pose(an)(f / rate));
  const pivot = {}; for (const k of names) pivot[k] = P(W0.get(parts[k])).applyMatrix4(N);
  const F = [], clips = {}, cues = {}, ease = t => t * t * (3 - 2 * t);
  for (const [k, segs] of Object.entries(C.clips)) {
    let G; if (typeof segs === 'string') { const base = sample(anim('idle'))(C.clips.idle[0][0]); G = Array.from({ length: segs === 'rise' ? 17 : 9 }, (_, i, n = segs === 'rise' ? 16 : 8) => { const e = segs === 'rise' ? 1 - ease(i / n) : ease(i / n), o = Object.fromEntries(Object.entries(base).map(([j, q]) => [j, mix(q, q, 0)])); o.rig.t.set(.03 * e, -.36 * e, .1 * e); o.rig.r.setFromEuler(new THREE.Euler(-.75 * e, .2 * e, .25 * e)); return o; }); }
    else if (segs.rack) G = rack(segs.rack, stitch(segs.seg, sample(anim(k), C.rate?.[k])), pose(anim(k)), pose(anim('idle'))(C.clips.idle[0][0] / FPS), joints, C.bolt, [0, 1, 2].map(avg));
    else { G = stitch(segs, sample(anim(k), C.rate?.[k]), C.x?.[k] || 0); if (G.length < 2) G.push(Object.fromEntries(Object.entries(G[0]).map(([j, q]) => [j, mix(q, q, 0)]))); }
    const a = F.length; F.push(...G); clips[k] = [a / FPS, (F.length - 1) / FPS]; cues[k] = cue(G, C, k);
  }
  const keep = new Set(Object.values(clips).flatMap(([a, b]) => [Math.round(a * FPS), Math.round(b * FPS)]));

  if (process.env.SIDE) { // خريطة الجنب: أبعد |x| (مم) لكل خانة، عشان نلاقي مكان مسطح للاسم
    const [z0, z1, y0, y1, st, sg] = process.env.SIDE.split(',').map(Number), T = all.flatMap(g => { const o = []; for (let i = 0; i < g.idx.length; i += 3) o.push([0, 1, 2].map(k => g.pos.slice(g.idx[i + k] * 3, g.idx[i + k] * 3 + 3))); return o; });
    for (let y = y1; y >= y0; y -= st) { let l = y.toFixed(3).padStart(7) + ' '; for (let z = z0; z <= z1; z += st) { let m = -9; for (const [a, b, c] of T) { const d = (b[1] - c[1]) * (a[2] - c[2]) + (c[2] - b[2]) * (a[1] - c[1]); if (Math.abs(d) < 1e-12) continue; const u = ((b[1] - c[1]) * (z - c[2]) + (c[2] - b[2]) * (y - c[1])) / d, v = ((c[1] - a[1]) * (z - c[2]) + (a[2] - c[2]) * (y - c[1])) / d, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue; m = Math.max(m, sg * (u * a[0] + v * b[0] + w * c[0])); } l += m < -1 ? '  .' : String(Math.round(m * 1000)).padStart(3); } console.log(l); }
    return;
  }
  // آخر الكُم على الشاشة: لو جوه الكادر في أي فريم، الكتف محتاج ينزل (نفس شرط tests/guns.mjs، بس من غير متصفح)
  // أقرب نقطة من السلاح لنص الشاشة (العلامة) وهو واقف، بالبكسل على 844×390. الاختبار عايز أكتر من 16، وVX وVY إزاحة تجربة
  if (process.env.CLEAR) for (const v of process.env.CLEAR.split(';')) { const [vx, vy, vt = 0, low = -.19] = v.split(',').map(Number), k = 195 / Math.tan(23 * Math.PI / 180), H = new M4().compose(new V3(.108 + vx, low + vy, -.62), new Q4().setFromEuler(new THREE.Euler(.03, .07 + vt, 0)), new V3(1, 1, 1)), q = new V3(); let m = 1e9, at = null; const seg = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + dx * t, a[1] + dy * t); };
    for (const g of all) for (let i = 0; i < g.idx.length; i += 3) { const t = [0, 1, 2].map(c => { q.fromArray(g.pos, g.idx[i + c] * 3).applyMatrix4(H); return [q.x / -q.z * k, q.y / -q.z * k]; }), s = t.map((a, c) => { const b = t[(c + 1) % 3]; return a[0] * b[1] - a[1] * b[0]; }), d = s.every(x => x > 0) || s.every(x => x < 0) ? 0 : Math.min(seg(t[0], t[1]), seg(t[1], t[2]), seg(t[2], t[0])); if (d < m) { m = d; at = g.pos.slice(g.idx[i] * 3, g.idx[i] * 3 + 3).map(x => +x.toFixed(2)); } } console.log(id, 'العلامة', v, m.toFixed(1) + 'px', at.join()); }
  if (process.env.RIM) { const { g } = await handMesh(), { bind } = master, rim = {}; for (const s of ['L', 'R']) { const j = HJ.indexOf(s + '_arm'), V = [], e = bind[s + '_elbow'].p, v = new V3(); for (let i = 0; i < g.pos.length / 3; i++) if ([0, 1, 2, 3].some(k => g.j[i * 4 + k] === j && g.w[i * 4 + k] > .5)) V.push([v.fromArray(g.pos, i * 3).distanceTo(e), v.clone().sub(bind[s + '_arm'].p).applyQuaternion(bind[s + '_arm'].q.clone().invert())]); V.sort((a, b) => b[0] - a[0]); rim[s] = V.slice(0, 40).map(x => x[1]); }
    const wr = P => { const w = {}; for (const n of HJ) { const u = up(n), o = P[n]; w[n] = u ? { p: o.t.clone().applyQuaternion(w[u].q).add(w[u].p), q: w[u].q.clone().multiply(o.r) } : { p: o.t.clone(), q: o.r.clone() }; } return w; };
    for (const [nm, asp] of [['طول', 412 / 915], ['عرض', 844 / 390]]) { const T = Math.tan((asp > 1 ? 46 : 62) * Math.PI / 360), hip = asp > 1 ? .108 : Math.min(.19, T * .62 * asp * .62), low = (id === 'ladgha' ? -.225 : id === 'gabbar' ? -.27 : -.25) + (asp > 1 ? .06 : 0), H = new M4().compose(new V3(hip, low, -.62), new Q4().setFromEuler(new THREE.Euler(.03, .07, 0)), new V3(1, 1, 1)), bad = [];
      for (const [k, [a, b]] of Object.entries(clips)) if (k !== 'hide') for (let f = Math.round(a * FPS); f <= Math.round(b * FPS); f++) { const w = wr(F[f]), rg = new M4().compose(F[f].rig.t, F[f].rig.r, new V3(1, 1, 1)); for (const s of ['L', 'R']) { let m = -9; for (const v of rim[s]) { const q = v.clone().applyQuaternion(w[s + '_arm'].q).add(w[s + '_arm'].p).applyMatrix4(rg).applyMatrix4(H); if (q.z > -.01) continue; m = Math.max(m, Math.min(1 - Math.abs(q.x / -q.z / T / asp), 1 - Math.abs(q.y / -q.z / T))); } if (m > -.04) bad.push(`${k} ${((f / FPS - a) / (b - a)).toFixed(2)} ${s} ${m.toFixed(2)}`); } }
      console.log(id, nm, bad.length ? bad.join(' | ') : 'تمام'); }
    return; }
  // DRY=1: الهندسة والحركة والنقط بس، من غير خامات ولا كتابة
  if (process.env.DRY) { console.log(JSON.stringify({ id, scale: +s.toFixed(5), tri: Object.fromEntries(Object.entries(geo).map(([m, L]) => [m, L.reduce((t, g) => t + g.idx.length / 3, 0)])), frames: F.length, box: [r5(bb.min.toArray()), r5(bb.max.toArray())], muzzle: r5(muzzle), port: r5(PO), sight: r5(sight), pivots: Object.fromEntries(names.map(k => [k, r5(pivot[k].toArray())])), handL: r5(palmAt(R0, 'L').toArray()), wristL: r5(R0.L_wrist.p.toArray()), wristR: r5(R0.R_wrist.p.toArray()), fingersL: Object.fromEntries(Object.keys(R0).filter(k => /^L_(thumb|point|middle|pink)/.test(k)).map(k => [k.slice(2), r5(R0[k].p.toArray())])), clips, cues }, null, 1)); return { F, names }; }
  // الخامات
  const tris = Object.fromEntries(Object.entries(geo).map(([m, L]) => [m, L.flatMap(g => triangles(g, i => partOf(g)(i) + (g.f?.[i] ? '#' : '')))]));
  const skin = await gunSkin.paint(tex, tris, names.flatMap(k => [k, k + '#']), C, id, { bb, muzzle });
  if (C.atlas) { const [AW, AH] = C.atlas.size; for (const [m, [ax, ay, as]] of Object.entries(C.atlas.at)) for (const g of geo[m]) tile(g, u => (ax + u * as) / AW, v => (ay + v * as) / AH); skin.all = await atlas(skin, C.atlas, C.q); geo = { all: Object.values(geo).flat() }; }
  // الملف العالي
  const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(id), nodes = { rig: doc.createNode('rig'), gun: doc.createNode('gun') }; scene.addChild(nodes.rig); nodes.rig.addChild(nodes.gun);
  for (const k of names) nodes.gun.addChild(nodes[k] = doc.createNode(k)); for (const n of HJ) nodes[n] = doc.createNode(n); for (const n of HJ) (up(n) ? nodes[up(n)] : nodes.rig).addChild(nodes[n]);
  const ibm = [new M4(), ...names.map(k => new M4().makeTranslation(-pivot[k].x, -pivot[k].y, -pivot[k].z))], sk = doc.createSkin(id).setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(new Float32Array(ibm.flatMap(m => m.toArray()))).setBuffer(buf)); sk.addJoint(nodes.gun); for (const k of names) sk.addJoint(nodes[k]);
  const mesh = doc.createMesh(id), fine = {}; let tri = 0; const total = all.reduce((t, g) => t + g.idx.length / 3, 0);
  for (const [m, L] of Object.entries(geo)) { const G = merge(L.map(g => { const nt = g.idx.length / 3; return compact(C.small && g.part?.startsWith(C.small[0]) ? simplify(g, C.small[1], .06) : C.tris ? simplify(g, Math.round(nt * C.tris / total), .004) : g); })); fine[m] = G; tri += G.idx.length / 3; mesh.addPrimitive(primitive(doc, buf, G, material(doc, id + '_' + m, skin[m]), true)); }
  scene.addChild(doc.createNode('mesh').setMesh(mesh).setSkin(sk));
  const keys = animate(doc, buf, 'strip', F, nodes, keep), file = path.join(out, id + '.glb'), bytes = await save(doc, file, true);

  // الخفيف: السلاح قطعة واحدة ثابتة بخامة واحدة، ومعاه كفوف ماسكاه (بيتخفوا في الجودة الخفيفة)
  const lowTex = await lowSkin(skin, Object.keys(geo), C.q), mats = Object.keys(geo); let LG = merge(mats.map((m, q) => { const G = merge(geo[m].filter(g => !C.brass.some(b => g.part?.startsWith(b) && !g.part.startsWith('bulletholder'))).map(g => C.small && g.part?.startsWith(C.small[0]) ? simplify(g, 60, .2) : g)); G.uv = G.uv.map((x, i) => i % 2 ? x - Math.floor(x) : (x - Math.floor(x) + q) / mats.length); return G; }));
  for (const [t, e] of [[3600, .01], [3600, .03], [3600, .08]]) { LG = simplify(LG, t, e, ['Prune']); if (LG.idx.length / 3 <= 3950) break; } LG = compact(LG);
  const ld = new Document(), lb = ld.createBuffer(); ld.createScene(id).addChild(ld.createNode('gun').setMesh(ld.createMesh(id).addPrimitive(primitive(ld, lb, LG, material(ld, id + '_low', lowTex), false)))); const gl = await gloves(handsAt(W0, map, A, N).w, 'LR'); ld.getRoot().listScenes()[0].addChild(ld.createNode('gloves').setMesh(ld.createMesh('gloves').addPrimitive(primitive(ld, lb, gl.G, material(ld, 'gloves', { base: gl.base }), false)))); const lowBytes = await save(ld, path.join(out, id + '-low.glb'), false);
  // أعلى نقطة كل 5سم على طول السلاح، عشان وقت التصويب مايغطيش العلامة
  const bins = {}; for (const g of all) for (let i = 0; i < g.pos.length; i += 3) { const b = Math.floor(g.pos[i + 2] / .05); bins[b] = Math.max(bins[b] ?? -9, g.pos[i + 1]); } const tops = Object.entries(bins).map(([b, y]) => r5([b * .05, y])).sort((a, b) => a[0] - b[0]);
  const gL = palmAt(R0, 'L'), gR = palmAt(R0, 'R');
  const man = { url: `assets/weapons/v2/${id}.glb`, low: `assets/weapons/v2/${id}-low.glb`, len: +(bb.max.z - muzzle[2]).toFixed(3), muzzle: r5(muzzle), port: r5(PO), sight: r5(sight), gripR: r5(gR.toArray()), gripL: r5(gL.toArray()), tops, back: +bb.max.z.toFixed(4), clips: Object.fromEntries(Object.entries(clips).map(([k, c]) => [k, r5(c)])), cues: Object.fromEntries(Object.entries(cues).filter(([, c]) => Object.keys(c).length)) };
  console.log(JSON.stringify({ id, scale: +s.toFixed(5), mb: +(bytes / 1e6).toFixed(2), tri, lowKB: Math.round(lowBytes / 1e3), lowTri: LG.idx.length / 3, gloveTri: gl.G.idx.length / 3, frames: F.length, keys, len: man.len, muzzle: man.muzzle, port: man.port, sight: man.sight, gripL: man.gripL, cues: man.cues }));
  return man;
}
// وقت خروج الخزنة ودخولها وسحب الأجزاء، من حركة القطع نفسها
function cue(G, C, k) {
  const n = G.length - 1, o = {}, home = G[0], d = (j, i) => G[i][j].t.distanceTo(home[j].t), fr = i => +(i / n).toFixed(3); if (n < 3 || /idle|hide|inspect|run/.test(k) || (C.auto && k === 'fire')) return o;
  const peaks = j => { const L = []; let m = 0; for (let i = 0; i <= n; i++) m = Math.max(m, d(j, i)); if (m < .008) return L; for (let i = 0, on = false, b = 0; i <= n; i++) { const x = d(j, i); if (x > m * .45) { if (!on) { on = true; b = i; } if (x > d(j, b)) b = i; } else if (on) { on = false; L.push(i); } } return L; };
  if (/reload/.test(k) && !C.pump) { const m = []; for (let i = 0; i <= n; i++) if (d(C.mag, i) > .012) m.push(i); if (m.length) { o.magOut = fr(m[0]); o.magIn = fr(Math.min(n, m.at(-1) + 1)); } }
  const b = peaks(C.bolt).filter(i => !o.magIn || i / n > o.magIn || C.skinned); if (b.length && !(k === 'fire' && !C.pump && b[0] < 6)) o[C.pump ? 'pump' : 'bolt'] = fr(b.at(-1)); return Object.assign(o, C.cue?.[k]);
}
let handRaw = null;
const handMesh = () => handRaw ||= (async () => {
  const { raw, map, bind, k } = master, node = armsNode(raw), J = node.getSkin().listJoints(), to = new Map(); for (const [n, x] of Object.entries(map)) { const i = HJ.indexOf(/_clav/.test(n) ? n[0] + '_arm' : /4$/.test(n) ? n.slice(0, -1) + 3 : n); if (x && i >= 0) to.set(x, i); }
  const g = merge(prims(node)); g.pos = g.pos.map(x => x * k); const un = new Set(); g.j = g.j.map((j, i) => { let x = J[j], r = to.get(x); while (r === undefined && x) { x = raw.parent.get(x); r = to.get(x); } if (g.w[i] > 0 && r === undefined) un.add(J[j].getName()); return r ?? 0; }); if (un.size) console.warn('عضم مش متخطّط:', [...un]);
  return { g, skin: await handSkin(node.getMesh().listPrimitives()[0].getMaterial()) };
})();
// كفوف ثابتة على السلاح في وضع السكون، مقصوصة بعد الرسغ بشوية. w: عضم الإيدين في مساحة السلاح
async function gloves(w, sides) {
  const { g, skin } = await handMesh(), { bind } = master, mats = HJ.map(n => new M4().compose(w[n].p, w[n].q, new V3(1, 1, 1)).multiply(new M4().compose(bind[n].p, bind[n].q, new V3(1, 1, 1)).invert())), nm = mats.map(m => new THREE.Matrix3().setFromMatrix4(m)), o = empty(), v = new V3(), t = new V3(), n = g.pos.length / 3, keep = [];
  for (let i = 0; i < n; i++) { const p = new V3(), q = new V3(); for (let k = 0; k < 4; k++) { const x = g.w[i * 4 + k]; if (!x) continue; p.addScaledVector(t.copy(v.fromArray(g.pos, i * 3)).applyMatrix4(mats[g.j[i * 4 + k]]), x); q.addScaledVector(t.fromArray(g.nrm, i * 3).applyMatrix3(nm[g.j[i * 4 + k]]), x); } q.normalize(); o.pos.push(p.x, p.y, p.z); o.nrm.push(q.x, q.y, q.z); let b = 0; for (let k = 1; k < 4; k++) if (g.w[i * 4 + k] > g.w[i * 4 + b]) b = k;
    const j = HJ[g.j[i * 4 + b]], side = j[0], wr = w[side + '_wrist'].p, el = w[side + '_elbow'].p; keep.push(sides.includes(side) && !/arm/.test(j) && t.copy(p).sub(wr).dot(v.copy(el).sub(wr).normalize()) < .05); }
  o.uv = [...g.uv]; o.j = new Array(n * 4).fill(0); o.w = [...o.j]; for (let i = 0; i < g.idx.length; i += 3) if ([0, 1, 2].every(k => keep[g.idx[i + k]])) o.idx.push(g.idx[i], g.idx[i + 1], g.idx[i + 2]);
  return { G: compact(simplify(compact(o), 750 * sides.length, .02)), base: await sharp(skin.base).resize(256, 256).webp({ quality: 80 }).toBuffer() };
}
async function buildHands() {
  const { bind } = master, { g, skin } = await handMesh();
  const G = simplify(g, ARMS.tris, .006), doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene('hands'), nodes = {};
  const wm = n => new M4().compose(bind[n].p, bind[n].q, new V3(1, 1, 1)); for (const n of HJ) { const m = up(n) ? wm(up(n)).invert().multiply(wm(n)) : wm(n), t = new V3(), q = new Q4(), s = new V3(); m.decompose(t, q, s); nodes[n] = doc.createNode(n).setTranslation(t.toArray()).setRotation(q.toArray()); } for (const n of HJ) up(n) ? nodes[up(n)].addChild(nodes[n]) : scene.addChild(nodes[n]);
  const sk = doc.createSkin('hands').setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(new Float32Array(HJ.flatMap(n => wm(n).invert().toArray()))).setBuffer(buf)); HJ.forEach(n => sk.addJoint(nodes[n])); scene.addChild(doc.createNode('hands').setMesh(doc.createMesh('hands').addPrimitive(primitive(doc, buf, G, material(doc, 'hands', skin), true))).setSkin(sk));
  const b = await save(doc, path.join(out, 'hands.glb'), true); console.log(JSON.stringify({ id: 'hands', mb: +(b / 1e6).toFixed(2), tri: G.idx.length / 3 }));
}
async function buildThrow() { // إيدين بس: الأصل نص المسافة بين الكتفين في أول فريم
  const raw = await Raw.open(path.join(SRC, THROW.src)), map = handNodes(raw), A = retarget(bindPose(raw, map), master.bind), an = raw.anims[0], W0 = raw.at(an, 0), s = SIZE / size(n => P(W0.get(map[n]))), N = new M4().compose(new V3(), PIV, new V3(s, s, s)), w = handsAt(W0, map, A, N).w, c = w.L_arm.p.clone().add(w.R_arm.p).multiplyScalar(.5); N.premultiply(new M4().makeTranslation(-c.x, -c.y, -c.z));
  const F = stitch(THROW.clips.throw, f => ({ rig: one(), ...handsAt(raw.at(an, f / FPS), map, A, N).l })), doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene('throw'), nodes = { rig: doc.createNode('rig') }; scene.addChild(nodes.rig); for (const n of HJ) nodes[n] = doc.createNode(n); for (const n of HJ) (up(n) ? nodes[up(n)] : nodes.rig).addChild(nodes[n]);
  animate(doc, buf, 'strip', F, nodes, new Set()); const b = await save(doc, path.join(out, 'throw.glb'), false);
  // لحظة الإفلات: كف اليمين في أبعد نقطة لقدام
  let rel = 0, best = 9; for (let f = 0; f <= 30; f++) { const z = handsAt(raw.at(an, f / FPS), map, A, N).w.R_middle1.p.z; if (z < best) { best = z; rel = f; } }
  const R = handsAt(W0, map, A, N).w, q = R.R_wrist.q.clone().invert(), held = palmAt(R, 'R').sub(R.R_wrist.p).applyQuaternion(q); console.log(JSON.stringify({ id: 'throw', kb: Math.round(b / 1e3), rel }));
  return { url: 'assets/weapons/v2/throw.glb', hand: 'R', bone: 'R_wrist', hold: r5(held.toArray()), clips: { throw: r5([0, (F.length - 1) / FPS]) }, cues: { throw: { release: +(rel / 30).toFixed(3) } } };
}
async function buildBody() { // جسم اللاعب لمنظور ورا الكتف
  await MeshoptSimplifier.ready; const g = bodyMesh(), pos = new Float32Array(g.pos), at = new Float32Array(g.pos.length * 2); for (let i = 0; i < pos.length / 3; i++) for (let k = 0; k < 3; k++) { at[i * 6 + k] = g.nrm[i * 3 + k]; at[i * 6 + 3 + k] = g.col[i * 3 + k]; }
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(g.idx), pos, 3, at, 6, [.25, .25, .25, 1.6, 1.6, 1.6], null, 5200 * 3, .05), m = new Map(), o = { p: [], n: [], c: [], i: [] }; for (const i of idx) { let k = m.get(i); if (k === undefined) { m.set(i, k = m.size); o.p.push(...g.pos.slice(i * 3, i * 3 + 3)); o.n.push(...g.nrm.slice(i * 3, i * 3 + 3)); o.c.push(...g.col.slice(i * 3, i * 3 + 3)); } o.i.push(k); }
  const doc = new Document(), buf = doc.createBuffer(), A = (a, t) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf), c = A(Uint8Array.from(o.c, x => Math.round(x * 255)), 'VEC3').setNormalized(true), mat = doc.createMaterial('body').setRoughnessFactor(.88).setMetallicFactor(0);
  doc.createScene('body').addChild(doc.createNode('body').setMesh(doc.createMesh('body').addPrimitive(doc.createPrimitive().setMaterial(mat).setIndices(A(new Uint16Array(o.i), 'SCALAR')).setAttribute('POSITION', A(new Float32Array(o.p), 'VEC3')).setAttribute('NORMAL', A(new Float32Array(o.n), 'VEC3')).setAttribute('COLOR_0', c)))); const b = await save(doc, path.join(out, 'body.glb'), false); console.log(JSON.stringify({ id: 'body', kb: Math.round(b / 1e3), raw: g.idx.length / 3, tri: o.i.length / 3 }));
}
if (process.env.DRY) { for (const id of process.argv.slice(2)) await buildGun(id); process.exit(0); }
const js = o => JSON.stringify(o, null, 1).replace(/"(\w+)":/g, '$1:').replace(/\[\s+([^\[\]{}]*?)\s+\]/g, (_, a) => `[${a.replace(/\s+/g, ' ')}]`).replace(/\{\s+((?:magOut|magIn|bolt|pump|release)[^{}]*?)\s+\}/g, (_, a) => `{ ${a.replace(/\s+/g, ' ')} }`);
let only = process.argv.slice(2); if (only[0] === 'rare') { const R = {}; for (const id in RARE) R[id] = await buildGun(id); writeFileSync(path.join(root, 'js/viewmodel/manifest-rare.js'), `// متولّد من tools/assets/build.mjs rare. الأسلحة النادرة من اللوت (نفس شكل GUNS في manifest.js). gun.js بيحمّله لما صندوق نادر ينزل، مش في أول فتحة.\nexport const RARE = ${js(R)};\n`); process.exit(0); }
if (only.includes('hands')) only = []; // الإيدين مقياس وعضم كل الأسلحة: لما تتغيّر كله بيتبني
const file = path.join(root, 'js/viewmodel/manifest.js'), old = only.length && existsSync(file) ? await import(file) : null, want = k => !only.length || only.includes(k);
if (want('hands')) await buildHands(); if (want('body')) await buildBody();
const G = {}; for (const id of Object.keys(GUNS)) G[id] = want(id) ? await buildGun(id) : old.GUNS[id];
const T = want('throw') ? await buildThrow() : old.THROW;
writeFileSync(file, `// متولّد من tools/assets/build.mjs، ماتعدّلش فيه بإيدك.\n// المقاسات بالمتر في مساحة السلاح: الماسورة -z، فوق +y، الأصل عند مسكة الزناد. clips = [بداية, نهاية] بالثانية جوه شريط 'strip'. cues = كسر 0..1 من طول الحركة.\n// tops = [بداية كل 5سم من ناحية الماسورة (z)، أعلى y فيها]. back = آخر الدبشك. لو الحدث بيتكرر (تلقيم خرطوش) قيمته مصفوفة.\nexport const HANDS = 'assets/weapons/v2/hands.glb';\nexport const GUNS = ${js(G)};\n// إيدين رمي القنبلة: القنبلة تتعلّق في bone عند hold (مساحة العضمة)، وتتساب وقت cues.throw.release\nexport const THROW = ${js(T)};\n`);
console.log('manifest', file);
