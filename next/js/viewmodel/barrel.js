// توهّج الماسورة من السخونة: جزء من خامة السلاح نفسها حوالين الماسورة، من غير رسمة زيادة ولا نور. بيزيد وبيهدى على مهله، فمفيش وميض.
import { Vector3 } from 'three';
const U = { hot: { value: 0 }, hotAt: { value: new Vector3() }, hotDir: { value: new Vector3(0, 0, -1) }, hotLen: { value: .14 } };
const HEAD = 'uniform float hot, hotLen; uniform vec3 hotAt, hotDir;\n', BODY = `#include <emissivemap_fragment>
  if (hot > .01) { vec3 hp = -vViewPosition - hotAt; float back = -dot(hp, hotDir), off = length(hp + hotDir * back), h = hot * (1. - smoothstep(hotLen * .15, hotLen, back)) * step(-.02, back) * (1. - smoothstep(.022, .034, off)); totalEmissiveRadiance += vec3(1., .13 + .3 * h, .02 + .06 * h) * h * h * 1.6; }`;
// مرة واحدة وقت التحميل، قبل أول رسمة
export function heatable(m) {
  if (!m?.isMeshStandardMaterial || m.userData.hot) return; m.userData.hot = true;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.fragmentShader = HEAD + s.fragmentShader.replace('#include <emissivemap_fragment>', BODY); }; m.customProgramCacheKey = () => 'hot';
}
// heat من 0 لـ1 بعد ما مصفوفة السلاح تتحسب. تحت النص مابيبانش
export const hotBarrel = () => ({
  set(heat, u) { const h = U.hot.value = Math.max(0, (heat - .3) / .7); if (!h) return; const M = u.joint.matrixWorld, m = (u.stock || u).muzzle; u.joint.updateWorldMatrix(true, false); U.hotAt.value.copy(m).applyMatrix4(M); U.hotDir.value.set(0, 0, -1).transformDirection(M); U.hotLen.value = Math.min(.2, -m.z * .4); },
});
