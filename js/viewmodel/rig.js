// تحميل موديلات السلاح الجديدة: ملف السلاح (عضم الإيدين + القطع + شريط الحركة) وملف إيدين واحد مشترك بين الستة.
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../../vendor/meshopt_decoder.module.js';
import { GUNS, HANDS } from './manifest.js';
import { NADE } from './manifest-nade.js';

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
// القنبلة في الإيد (js/viewmodel/toss.js): body, fuse, lever, ring, smoke, flash. ملف واحد 133KB
export const loadNade = () => once('nade', async () => { const s = (await fetchGlb(NADE.url)).scene; s.traverse(o => { if (o.isMesh) o.frustumCulled = false; }); return s; });
// وهي طايرة أو في إيد الخصم (مشهد fx، مافيهوش انعكاسات فالمعدن بيترسم مطفي). بترجّع make(kind, { held, q }): نسخة جديدة، والهندسة والخامة مشتركين.
// q 2 = موديل الإيد بتفاصيله (لو نزل)، 1 الخفيفة، 0 الأخف. الأصل نص القنبلة.
// held = لسه ماترمتش: الذراع عليها وكف ماسكها. المحاور ساعتها محاور الرسغ (y اتجاه الصوابع، وناظم الكف -x)، وuserData.side(1 يمين، -1 شمال) بتقلب الكف
export const loadNadeLow = () => once('nade-low', async () => {
  const low = (await fetchGlb(NADE.low)).scene, seat = new THREE.Quaternion(...NADE.seat), dull = new Map(); let full = null; loadNade().then(s => full = s).catch(() => { });
  const mat = m => { if (!dull.has(m)) { const c = m.clone(); c.metalnessMap = c.roughnessMap = c.aoMap = c.normalMap = null; c.metalness = .12; c.roughness = m.name === 'glove' ? .95 : .55; dull.set(m, c); } return dull.get(m); };
  const part = (src, name) => { const o = src.getObjectByName(name).clone(); o.traverse(n => { if (n.isMesh) n.material = mat(n.material); }); return o; };
  return (kind, { held = false, q = 2 } = {}) => {
    const g = new THREE.Group(), n = new THREE.Group(), rich = !held && q > 1 && full, src = rich || low, tag = rich || q > 0 ? '' : '0'; for (const k of [...(kind === 'frag' ? rich ? ['body', 'fuse'] : ['body'] : [kind, 'fuse']), ...(held ? ['lever'] : [])]) n.add(part(src, k + tag)); g.add(n); if (!held) return g; n.scale.setScalar(1.25); // أكبر سنة من الكف عشان تتقري من بعيد
    const fist = q > 0 ? part(low, 'grip') : null; if (fist) g.add(fist); g.userData.side = s => { const m = s > 0 ? -1 : 1; n.quaternion.set(seat.x, seat.y * m, seat.z * m, seat.w); if (fist) fist.scale.x = m; }; g.userData.side(-1); return g;
  };
});
// جسم اللاعب لمنظور ورا الكتف (tools/assets/body.mjs)
export const loadBody = () => once('body', async () => { const s = (await fetchGlb('assets/weapons/v2/body.glb')).scene; s.traverse(o => { if (o.isMesh) o.frustumCulled = false; }); return s; });
// نسخة الخصم: ثابتة، بكفوف ماسكاها (mesh لوحدها)
export const loadLow = id => once(id + '-low', async () => (await fetchGlb(GUNS[id].low)).scene);
