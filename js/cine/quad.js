// مستطيل بملء الشاشة بيترسم لوحده. blend: 'none' فوق كل اللي تحته، 'mul' ضرب (2 × src × dst)، 'over' ألفا مضروبة
import * as THREE from 'three';
import { FULL_V } from './shaders.js';
const geo = new THREE.BufferGeometry(), ortho = new THREE.Camera(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
export function quad(fragmentShader, uniforms, blend = 'none') {
  const m = new THREE.RawShaderMaterial({ vertexShader: FULL_V, fragmentShader, uniforms, glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: blend !== 'none', blending: blend === 'none' ? THREE.NoBlending : THREE.CustomBlending });
  if (blend !== 'none') { const mul = blend === 'mul'; m.blendSrc = mul ? THREE.DstColorFactor : THREE.OneFactor; m.blendDst = mul ? THREE.SrcColorFactor : THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = mul ? THREE.ZeroFactor : THREE.OneFactor; m.blendDstAlpha = mul ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor; m.premultipliedAlpha = true; }
  const mesh = new THREE.Mesh(geo, m), scene = new THREE.Scene(); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; scene.matrixWorldAutoUpdate = false; scene.add(mesh);
  return { u: uniforms, draw: r => r.render(scene, ortho), warm: r => r.compile(scene, ortho) };
}
