// قراية الخام: عينات الحركة كمصفوفات عالم، وخريطة عضم الإيدين من كل هيكل لأسامينا الموحّدة.
import { readFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { metalRough } from '@gltf-transform/functions';
import * as THREE from '../../vendor/three.module.min.js';
export { THREE };
export const FPS = 30;
export const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
export const M = a => new THREE.Matrix4().fromArray(a);

export class Raw {
  static async open(file) { const r = new Raw(); let b = new Uint8Array(readFileSync(file)); const want = new DataView(b.buffer).getUint32(8, true);
    if (want > b.length) { console.warn(`تنبيه: ${file.split('/').pop()} ناقص ${want - b.length} بايت من آخره`); const x = new Uint8Array(want); x.set(b); b = x; } // ملف الرمي نازل ناقص، والناقص صورة مش بنستخدمها
    r.doc = await io.readBinary(b); if (r.doc.getRoot().listExtensionsUsed().some(e => /SpecularGlossiness/.test(e.extensionName))) await r.doc.transform(metalRough()); r.init(); return r; } // three مابيقراش specular/glossiness
  init() {
    const R = this.doc.getRoot(); this.nodes = R.listNodes(); this.by = {}; for (const n of this.nodes) this.by[n.getName()] = n;
    this.parent = new Map(); for (const n of this.nodes) for (const c of n.listChildren()) this.parent.set(c, n);
    this.anims = R.listAnimations().map(a => ({ name: a.getName(), dur: Math.max(...a.listSamplers().map(s => s.getInput().getMax([])[0])), ch: a.listChannels().map(c => ({ node: c.getTargetNode(), path: c.getTargetPath(), s: c.getSampler(), t: c.getSampler().getInput().getArray(), v: c.getSampler().getOutput() })) }));
  }
  // حالة كل العقد في وقت معيّن: Map<node, Matrix4 عالم>
  at(anim, t) {
    const L = new Map(); for (const n of this.nodes) L.set(n, { t: n.getTranslation(), r: n.getRotation(), s: n.getScale() });
    for (const c of anim.ch) {
      const T = c.t; let i = 0; while (i < T.length - 2 && T[i + 1] <= t) i++;
      const k = T.length < 2 ? 0 : Math.min(1, Math.max(0, (t - T[i]) / (T[i + 1] - T[i]))), it = c.s.getInterpolation(), m = it === 'CUBICSPLINE' ? 3 : 1, o = m === 3 ? 1 : 0;
      const a = c.v.getElement(i * m + o, []), b = T.length < 2 ? a : c.v.getElement((i + 1) * m + o, []), kk = it === 'STEP' ? Math.floor(k) : k, l = L.get(c.node);
      if (c.path === 'rotation') l.r = new THREE.Quaternion(...a).slerp(new THREE.Quaternion(...b), kk).toArray();
      else if (c.path === 'translation') l.t = a.map((x, j) => x + (b[j] - x) * kk); else if (c.path === 'scale') l.s = a.map((x, j) => x + (b[j] - x) * kk);
    }
    const W = new Map(), get = n => { if (W.has(n)) return W.get(n); const l = L.get(n), m = new THREE.Matrix4().compose(new THREE.Vector3(...l.t), new THREE.Quaternion(...l.r), new THREE.Vector3(...l.s)), p = this.parent.get(n); if (p) m.premultiply(get(p)); W.set(n, m); return m; };
    this.nodes.forEach(get); return W;
  }
  // وضع الربط: مكان كل عضمة لحظة ما الجلد اتربط بيها (في مساحة الـmesh)
  // العضمة اللي من غير وزن بتيجي مربوطة عند الصفر: بنسيبها، ومكانها بيتحسب من أبوها
  bind(skin) { const J = skin.listJoints(), I = skin.getInverseBindMatrices(), L = J.map((j, i) => [j, M(I.getElement(i, [])).invert()]); return new Map(L.filter(([j, m], i) => !i || Math.hypot(m.elements[12], m.elements[13], m.elements[14]) > 1e-6)); }
}

// أسامي موحّدة: arm elbow wrist + thumb/point/middle/ring/pink 1..4 لكل إيد
export const FING = ['thumb', 'point', 'middle', 'ring', 'pink'];
export const BONES = ['arm', 'elbow', 'wrist', ...FING.flatMap(f => [1, 2, 3, 4].map(i => f + i))];
const strip = s => s.replace(/_0\d+$|_00$/, '');
export function boneMap(raw) {
  const out = {}, names = raw.nodes.map(n => [strip(n.getName()), n]), find = k => names.find(([s]) => s === k)?.[1];
  if (find('Hand_L')) { // Bolt-Action: هيكل مختلف بأسامي مرقّمة
    for (const S of ['L', 'R']) { out[S + '_arm'] = find('UpArm_' + S); out[S + '_elbow'] = find('BoneTwist_03.' + S); out[S + '_wrist'] = find('Hand_' + S); out[S + '_twista'] = find('BoneTwist_02.' + S); out[S + '_twistb'] = find('BoneTwist_01.' + S); out[S + '_clav'] = find('Arm_' + S); out[S + '_order'] = raw.nodes.filter(n => strip(n.getName()).startsWith('Bone_' + S + '.') && !/_end/.test(n.getName())); }
    return out;
  }
  const any = k => raw.nodes.find(n => n.getName().replace(/_\d+$/, '') === k); // الهياكل التانية: نفس العضم بأسامي مختلفة
  const alt = any('RightForeArm') ? (S, b, i) => (S === 'L' ? 'Left' : 'Right') + (i ? 'Hand' + { thumb: 'Thumb', point: 'Index', middle: 'Middle', ring: 'Ring', pink: 'Pinky' }[b] + i : { arm: 'Arm', elbow: 'ForeArm', wrist: 'Hand' }[b])
    : any('r_upperarm') ? (S, b, i) => S.toLowerCase() + '_' + (i ? ({ point: 'index', pink: 'pinky' }[b] || b) + '_' + ['low', 'mid', 'tip', 'end'][i - 1] : { arm: 'upperarm', elbow: 'forearm', wrist: 'wrist' }[b]) : null;
  if (alt) { for (const S of ['L', 'R']) { for (const b of ['arm', 'elbow', 'wrist']) out[`${S}_${b}`] = any(alt(S, b)); for (const f of FING) for (const i of [1, 2, 3, 4]) out[`${S}_${f}${i}`] = any(alt(S, f, i)); } return out; }
  for (const S of ['L', 'R']) {
    for (const b of ['arm', 'elbow', 'wrist']) out[`${S}_${b}`] = find(`${S}_${b}`);
    for (const f of FING) for (const i of [1, 2, 3, 4]) out[`${S}_${f}${i}`] = find(`${S}_${f}${i}`) || find(i === 1 ? `${S}_${f}` : `${S}_${f}_${i}`) || (i === 4 ? find(`${S}_${f}`) || out[`${S}_${f}3`]?.listChildren()[0] : null);
  }
  return out;
}
