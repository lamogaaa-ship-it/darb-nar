// ملحقات السلاح في التطبيق: شكل بس، أرقام weapons.js مابتتغيّرش. في الرابط KIT = null وكل حاجة هنا بترجع من غير ما تعمل حاجة.
//   mods.slots(id)          ['sight','muzzle','side','charm'] اللي متاحة للسلاح ده ([] في الرابط)
//   mods.list(id, slot)     [{ id, name }]
//   mods.get(id)            { sight, muzzle, side, charm } أو null لكل خانة فاضية. mods.set(id, slot, name|null) بيحفظ على الجهاز
//   mods.on(fn)             fn(id) كل ما اختيار يتغيّر
import * as THREE from 'three';
import { KIT } from './manifest-kit.js';
import { fetchGlb } from './rig.js';

export const SLOTS = ['sight', 'muzzle', 'side', 'charm'], QUIET = ['mute', 'long'];
const KEY = 'dn-mods', fns = new Set(), own = (o, k) => o && Object.hasOwn(o, k) ? o[k] : undefined, fitOf = id => own(KIT?.fit, id);
let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { }
export const mods = {
  slots: id => SLOTS.filter(s => fitOf(id)?.[s]), list: (id, slot) => Object.keys(fitOf(id)?.[slot] || {}).map(k => ({ id: k, name: KIT.items[k].name })),
  get(id) { const f = fitOf(id), v = {}; for (const s of SLOTS) { const x = own(own(saved, id), s); v[s] = !f?.[s] ? null : x === null ? null : own(f[s], x) ? x : f.base[s] || null; } return v; },
  set(id, slot, name) { if (!fitOf(id)?.[slot] || name !== null && !own(fitOf(id)[slot], name) || this.get(id)[slot] === name) return; (Object.hasOwn(saved, id) ? saved[id] : saved[id] = {})[slot] = name; try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { } for (const f of fns) f(id); },
  on(fn) { fns.add(fn); return () => fns.delete(fn); }, get credit() { return KIT?.credit || null; },
};

const files = {}, ready = {};
const load = n => files[n] ||= fetchGlb(KIT.items[n].url).then(g => {
  g.scene.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; const m = o.material; if (m.name === 'glass') { m.depthWrite = false; m.envMapIntensity = 1.4; o.renderOrder = 3; } }); return ready[n] = g.scene;
}).catch(e => { delete files[n]; throw e; });

// المنظار الأصلي متدمج في موديل السلاح: بنخبّي القطع المتصلة اللي ليها نقطة جوه الصندوق (من غير ما نلمس الملف)
function trim(mesh, joint, [x0, x1, y0, y1, z0, z1]) {
  const geo = mesh.geometry, P = geo.attributes.position, I = mesh.userData.full ||= geo.index, sk = mesh.skeleton, M = new THREE.Matrix4().multiplyMatrices(sk.boneInverses[sk.bones.indexOf(joint)], mesh.bindMatrix), n = P.count, up = new Int32Array(n), at = new Map(), v = new THREE.Vector3(), hit = new Uint8Array(n);
  const root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i); const k = Math.round(v.x * 4e4) + ',' + Math.round(v.y * 4e4) + ',' + Math.round(v.z * 4e4), j = at.get(k); if (j === undefined) at.set(k, i); up[i] = j ?? i; }
  for (let i = 0; i < I.count; i += 3) { const a = root(I.getX(i)); up[root(I.getX(i + 1))] = a; up[root(I.getX(i + 2))] = a; }
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); if (v.x > x0 && v.x < x1 && v.y > y0 && v.y < y1 && v.z > z0 && v.z < z1) hit[root(i)] = 1; }
  const keep = []; for (let i = 0; i < I.count; i += 3) if (!hit[root(I.getX(i))]) keep.push(I.getX(i), I.getX(i + 1), I.getX(i + 2)); return new THREE.BufferAttribute(new I.array.constructor(keep), 1);
}
const V = a => new THREE.Vector3().fromArray(a);
// بيركّب اختيار اللاعب على السلاح (userData بتاع gun.js). لو ملف ماوصلش: السلاح بشكله الأصلي
export async function dress(u) {
  const f = fitOf(u.w.id); if (!f || !u.rig) return; const want = mods.get(u.w.id), key = JSON.stringify(want); if (u.kitKey === key) return; u.kitKey = key;
  const got = (await Promise.all(SLOTS.map(s => want[s] ? load(want[s]).then(g => [s, want[s], g.clone()], e => (console.warn('الملحق ماوصلش:', want[s], e), null)) : null))).filter(Boolean); if (u.kitKey !== key) return; if (got.length < SLOTS.filter(s => want[s]).length) u.kitKey = null;
  const o = u.stock ||= { muzzle: u.muzzle.clone(), len: u.len, center: u.center.clone() }; u.kit?.removeFromParent(); const G = u.kit = new THREE.Group(); u.muzzle.copy(o.muzzle); u.see = null; u.axis = null; u.hang = null; u.quiet = false; u.sightKit = null; let drop = null;
  for (const [slot, name, g] of got) {
    const p = f[slot][name], it = KIT.items[name]; g.position.fromArray(p.at); if (p.rot) g.rotation.fromArray(p.rot); g.scale.setScalar(p.s || 1); G.add(g);
    if (slot === 'muzzle') { u.muzzle.z = p.at[2] + it.min[2]; u.quiet = QUIET.includes(name); const more = o.muzzle.z - u.muzzle.z; u.see = { len: o.len + more, center: o.center.clone().setZ(o.center.z - more / 2) }; }
    if (slot === 'sight') { drop = p.drop; const a = it.eye; u.axis = [p.at[0] + a[0] * p.s, p.at[1] + a[1] * p.s, p.at[2] + a[2] * p.s]; u.sightKit = { name, scene: ready[name], eye: a }; }
    if (slot === 'charm') { g.position.set(0, 0, 0); const at = new THREE.Group(); at.position.fromArray(p.at); at.add(g); G.add(at); u.hang = new Hang(at, -it.min[1] * p.s * .7); }
  }
  u.joint.add(G); u.rig.root.traverse(m => { if (m.isSkinnedMesh && m !== u.hands) { m.userData.full ||= m.geometry.index; m.geometry.setIndex(drop ? m.userData.cut ||= trim(m, u.joint, drop) : m.userData.full); } });
}

// التعليقة: بندول حقيقي (نقطة على حبل) في عالم الكاميرا، فبيتأرجح لوحده مع الارتداد والتمايل والتعمير
const _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _v = new THREE.Vector3(), _f = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), FACE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -.9);
export class Hang {
  constructor(g, len) { this.g = g; this.len = len; this.tip = null; this.vel = new THREE.Vector3(); }
  update(dt) {
    const g = this.g, L = this.len; g.parent.updateWorldMatrix(true, false); _p.copy(g.position).applyMatrix4(g.parent.matrixWorld); if (!this.tip || this.tip.distanceTo(_p) > L * 4) { this.tip = _p.clone().addScaledVector(DOWN, L); this.vel.set(0, 0, 0); }
    const h = Math.min(dt, .05) / 3; if (h > 0) for (let i = 0; i < 3; i++) { this.vel.y -= 5 * h; this.vel.multiplyScalar(Math.exp(-2.6 * h)); _f.copy(this.tip).addScaledVector(this.vel, h); _d.copy(_f).sub(_p).setLength(L); _f.copy(_p).add(_d); this.vel.copy(_f).sub(this.tip).divideScalar(h).clampLength(0, 1.6); this.tip.copy(_f); }
    _d.copy(this.tip).sub(_p).normalize(); g.parent.getWorldQuaternion(_q).invert(); _v.copy(_d).applyQuaternion(_q); if (_v.x > .05) { _v.x = .05; _v.normalize(); } g.quaternion.setFromUnitVectors(DOWN, _v).multiply(FACE); // جسم السلاح على يمينها، فمابتدخلش فيه
  }
}
