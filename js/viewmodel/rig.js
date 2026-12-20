// تحميل موديلات السلاح الجديدة: ملف السلاح (عضم الإيدين + القطع + شريط الحركة) وملف إيدين واحد مشترك بين الستة.
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../../vendor/meshopt_decoder.module.js';
import { GUNS, HANDS, THROW } from './manifest.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), base = new URL('../../', import.meta.url), wait = ms => new Promise(r => setTimeout(r, ms));
// نت الموبايل بيقطع: 3 محاولات قبل ما نقول فشل
export async function fetchGlb(url) { for (let i = 0; ; i++) try { return await loader.loadAsync(new URL(url, base).href); } catch (e) { if (i > 1) throw e; await wait(400 * (i + 1)); } }
const memo = {}, once = (k, f) => memo[k] ||= f().catch(e => { delete memo[k]; throw e; });

// نقصّ مقطع من الشريط: المفاتيح اللي جواه + قيمة محسوبة عند الطرفين
export function cut(strip, name, [a, b]) {
  const tracks = strip.tracks.map(t => {
    const n = t.getValueSize(), f = t.createInterpolant(), T = [0], V = [...f.evaluate(a)];
    for (let i = 0; i < t.times.length; i++) if (t.times[i] > a + 1e-3 && t.times[i] < b - 1e-3) { T.push(t.times[i] - a); for (let k = 0; k < n; k++) V.push(t.values[i * n + k]); }
    T.push(b - a); V.push(...f.evaluate(b)); return new t.constructor(t.name, T, V);
  });
  return new THREE.AnimationClip(name, b - a, tracks);
}
const handsFile = () => once('hands', async () => { let m; (await fetchGlb(HANDS)).scene.traverse(o => { if (o.isSkinnedMesh) m = o; }); return { geo: m.geometry, mat: m.material, names: m.skeleton.bones.map(b => b.name), inv: m.skeleton.boneInverses }; });
// نفس جلد الإيدين على عضم أي سلاح. الشبكة والخامة مشتركين في الذاكرة
function wear(H, root) {
  const bones = H.names.map(n => root.getObjectByName(n)), m = new THREE.SkinnedMesh(H.geo, H.mat); // لازم Attached: الجلد ابن السلاح، وDetached بيضرب مكان السلاح مرتين
  m.bind(new THREE.Skeleton(bones, H.inv), new THREE.Matrix4()); m.name = 'hands'; m.frustumCulled = false; return m;
}
export const loadRig = id => once(id, async () => {
  const d = GUNS[id], [g, H] = await Promise.all([fetchGlb(d.url), handsFile()]), root = g.scene, clips = {};
  root.traverse(o => { if (o.isMesh) o.frustumCulled = false; }); const hands = wear(H, root); root.add(hands);
  for (const k in d.clips) clips[k] = cut(g.animations[0], k, d.clips[k]);
  return { id, data: d, root, hands, clips, part: n => root.getObjectByName(n) };
});
// إيدين رمي القنبلة لوحدها: القنبلة تتعلّق في hold
export const loadThrow = () => once('throw', async () => {
  const [g, H] = await Promise.all([fetchGlb(THROW.url), handsFile()]), root = g.scene, hands = wear(H, root), hold = new THREE.Group(); root.add(hands); hold.position.fromArray(THROW.hold); root.getObjectByName(THROW.bone).add(hold);
  return { data: THROW, root, hands, hold, clips: { throw: cut(g.animations[0], 'throw', THROW.clips.throw) } };
});
// جسم اللاعب لمنظور ورا الكتف (tools/assets/body.mjs)
export const loadBody = () => once('body', async () => { const s = (await fetchGlb('assets/weapons/v2/body.glb')).scene; s.traverse(o => { if (o.isMesh) o.frustumCulled = false; }); return s; });
// نسخة الخصم: ثابتة، بكفوف ماسكاها (mesh لوحدها)
export const loadLow = id => once(id + '-low', async () => (await fetchGlb(GUNS[id].low)).scene);
