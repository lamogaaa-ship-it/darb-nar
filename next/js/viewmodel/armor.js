// قطع الحماية على الخصم: خوذة وواقي وسترة بثلاث درجات وكتّافات. رسم بس، مالهاش دعوة بحكم الضرب.
// main.js: armor.resize(w, h)؛ كل فريم: armor.update(visible, kitOf, dt, cam) ثم held.update(..., armor) ثم armor.render() ثم held.render(armor.busy).
// kitOf(id) → { vest: 0|1|2|3, helmet: bool, color, face?: bool } أو null. color: '#hex' أو مصفوفة من COLORS (js/fx/colors.js) وبتتغيّر لوحدها مع عمى الألوان. armor.hit(id, part)، armor.drop(id, 'helmet')، armor.clear(id?).
// رسمة واحدة (InstancedMesh) لكل نوع قطعة مهما كان عدد اللاعبين. العمق مشترك: كبسولات الجسم الأول، وبعدها القطع، وبعدها السلاح.
import * as THREE from 'three';
import { fetchGlb } from './rig.js';
import { Frames, SIZE } from './frames.js';
import { quality } from './held.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), step = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const KINDS = ['vest1', 'vest2', 'vest3', 'helmet', 'face', 'pad2', 'pad3'], MAX = 8, NEAR = [5.5, 6.3], FAR = [10.5, 12], FULL = [0, 2, 3]; // متر بعد التكبير: تفاصيل كاملة لحد 5.5، ومن غير قطع بعد 12
const TINT = { 0: '#a9aca6', 1: '#e6d2a6', 2: '#98a37f', 3: '#767b83' }; // الخوذة والواقي بلون درجة السترة
const GLINT = .4; // ثانية بين كل لمعة إصابة واللي بعدها، لكل الخصوم مع بعض: 2.5 في الثانية بالكتير (الحد 3)
const HOT = '#ff5a1f', GIRTH = 1.14, CAP = 1.1; // اللبس فوق الهدوم أعرض من مفاصل الكتف، والخوذة فوق الشعر
let file = null; const load = () => file ||= fetchGlb('assets/weapons/v2/armor.glb').then(g => { const o = {}; g.scene.updateMatrixWorld(true); g.scene.traverse(m => { if (m.isMesh) o[m.name] = plain(m); }); return o; }).catch(e => { file = null; throw e; });
// المقاسات المضغوطة بترجع متر، عشان الخامة ترسم الشرايط من مكان النقطة على القطعة
function plain(m) { const g = m.geometry, p = g.attributes.position, a = new Float32Array(p.count * 3), v = V(), o = new THREE.BufferGeometry(); for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).toArray(a, i * 3); o.setAttribute('position', new THREE.BufferAttribute(a, 3)); o.setAttribute('normal', g.attributes.normal); o.setAttribute('color', g.attributes.color); o.setIndex(g.index); return o; }

// ---------- الخامة ----------
const DECO = /* glsl */`
uniform float uKind, uCalm; varying vec3 vL, vTeam, vTint, vHit; varying vec4 vFx; varying float vA, vOut;
#ifdef NEAR
varying vec4 vArmL, vArmR;
#endif
float bar(float x, float y, float w, float h) { return max(abs(x - y * .62) * .85 - w, abs(y) - h); }
float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a, q = p - a; return length(q - d * clamp(dot(q, d) / max(dot(d, d), 1e-6), 0., 1.)); }
float h31(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float cell(vec2 p) { vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y); float d = length(g + h22(i + g) - f); if (d < a) { b = a; a = d; } else b = min(b, d); } return b - a; }
// الشرطات المايلة هي علامة الدرجة: شرطة خفيفة، اتنين متوسطة، تلاتة تقيلة. مسافة بالمتر، سالبة جوه الشريط
float strip(vec3 p) {
  float d = 9.; vec3 q = vec3(abs(p.x), p.yz);
  if (uKind < 2.5) {
    float n = uKind + 1.; vec2 c = p.z < 0. ? vec2(.062, -.1) : vec2(-.02 + n * .012, -.125); float hh = p.z < 0. ? .03 : .052, w = p.z < 0. ? .0052 : .0075, g = p.z < 0. ? .021 : .034;
    for (int i = 0; i < 3; i++) if (float(i) < n) d = min(d, bar(p.x - c.x + float(i) * g, p.y - c.y, w, hh));
    if (abs(p.z) < .06) d = min(d, max(abs(p.y + .255) - .0055, abs(p.z) - .036));
    if (p.y > .035 && uKind < 1.5) d = min(d, max(abs(q.x - .088) - .011, abs(p.z + .052) - .0045));
  } else if (uKind < 3.5) {
    if (p.y > .07) d = max(q.x - .0048, .088 - p.y);
    if (q.x > .07) for (int i = 0; i < 2; i++) d = min(d, bar(p.z - .022 + float(i) * .021, p.y - .05, .0046, .019));
    if (p.z > .08) d = min(d, max(abs(p.y + .018) - .005, q.x - .04));
  } else if (uKind < 4.5) { d = max(abs(p.y + .0325 - q.x * .05) - .0019, q.x - .062); }
  else { float v = abs(p.z) * .62; d = max(abs(p.y + .012 + v) - .0055, abs(p.z) - .042); if (uKind > 5.5) d = min(d, max(abs(p.y + .036 + v) - .0055, abs(p.z) - .034)); if (p.x < .03) d = 9.; }
  return d;
}`;
const VERT = /* glsl */`
attribute vec4 aTeam, aFx, aTint; attribute vec3 aHit; varying vec3 vL, vTeam, vTint, vHit; varying vec4 vFx; varying float vA, vOut;
#ifdef NEAR
attribute vec4 aArmL, aArmR; varying vec4 vArmL, vArmR;
#endif
`;
function skin(kind, near) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 1, transparent: true }), u = { uKind: { value: kind }, uCalm: { value: 0 } }; m.userData.u = u; if (near) m.defines.NEAR = 1; m.customProgramCacheKey = () => 'armor' + +near;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 z = projectionMatrix * vec4(mvPosition.xy, min(mvPosition.z + aFx.x, -.06), 1.); gl_Position.z = z.z / z.w * gl_Position.w; }
      vL = position; vOut = dot(normal, position); vTeam = aTeam.rgb; vA = aTeam.a; vFx = aFx; vTint = aTint.rgb; vHit = aHit;
      #ifdef NEAR
      vArmL = aArmL; vArmR = aArmR;
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + DECO).replace('#include <color_fragment>', /* glsl */`
      float al = vA; if (uKind < 2.5) al *= mix(vFx.y, 1., smoothstep(-.34, -.2, vL.y));
      if (al < .02) discard;
      float hard = vColor.a, px = max(length(fwidth(vL)), 1e-5), sd = uKind > 2.5 && uKind < 3.5 && vOut < 0. ? 9. : strip(vL), on = 1. - smoothstep(-px * .5, px * .5, sd), rough = mix(.94, .46, smoothstep(0., .45, hard)), metal = hard * .5; vec3 alb = vColor.rgb * vTint;
      bool glass = uKind > 3.5 && uKind < 4.5 && hard > .8; if (glass) { alb = vec3(.012, .014, .02); rough = .07; metal = .55; }
      #ifdef NEAR
      if (!glass) {
        float n = noise(vL * 62.), f = noise(vL * 310.); alb *= mix(.84 + .2 * n, .95 + .08 * n, smoothstep(.1, .4, hard)) + .12 * (f - .5) * smoothstep(.004, .0012, px); rough = clamp(rough + (n - .5) * .12, .2, 1.);
        if (uKind < 2.5 && hard < .1) { float y = vL.y * 38., e = abs(fract(y) - .5) * 2., w = smoothstep(.004, .0015, px); alb *= 1. - .34 * smoothstep(.72, .9, e) * w * step(vL.y, -.19); alb *= 1. - .1 * w * step(.5, fract((vL.x + vL.y) * 420.)) * step(.5, fract((vL.x - vL.y) * 420.)); }
        if (hard > .2) alb += .05 * smoothstep(.74, .8, noise(vL * vec3(60., 260., 60.) + n)) * smoothstep(.003, .001, px);
      }
      if (uKind < 2.5 && vL.z < 0.) { vec2 p = vL.xy; float d = min(min(seg(p, vArmL.xy, vArmL.zw), seg(p, vArmR.xy, vArmR.zw)), 9.); alb *= mix(.34, 1., smoothstep(.028, .105, d)); on *= mix(.5, 1., smoothstep(.03, .09, d)); }
      if (vFx.w > .02) { // شروخ بتكبر من مكان الإصابة
        vec2 q = (uKind < 2.5 ? vL.xy : vL.zy + vL.x * .5) * 30.; float r = distance(vL, vHit), m = smoothstep(.05 + .2 * vFx.w, .0, r) * smoothstep(0., .3, vFx.w), e = cell(q + noise(vL * 70.) * .5), w = .035 + .07 * m; float c = (1. - smoothstep(w * .4, w, e)) * m;
        alb = mix(alb, vec3(.012), c * .92); alb += (1. - smoothstep(w, w + .07, e)) * (1. - c) * m * .13; rough = mix(rough, 1., c); on *= 1. - c * .8; alb *= 1. - .5 * smoothstep(.035, 0., r);
      }
      #endif
      float edge = (1. - on) * smoothstep(.0075, .0035, sd); alb *= 1. - .62 * edge; alb = mix(alb, vTeam * .35, on); rough = mix(rough, .5, on); metal *= 1. - on;
      diffuseColor = vec4(alb, al > .985 ? 1. : al);`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;').replace('#include <emissivemap_fragment>', /* glsl */`
      totalEmissiveRadiance += vTeam * (on * vFx.z * 1.15 + (1. - on) * exp(-max(sd, 0.) * 95.) * vFx.z * .1);
      if (aFlash > 0.) { float r = distance(vL, vHit); totalEmissiveRadiance += vec3(1., .62, .3) * aFlash * (exp(-r * r * 260.) * 1.5 + .07); }`).replace('uniform float uKind, uCalm;', 'uniform float uKind, uCalm; varying float aFlash;');
    s.vertexShader = s.vertexShader.replace('attribute vec4 aTeam, aFx, aTint;', 'attribute vec4 aTeam, aFx, aTint; varying float aFlash;').replace('vL = position;', 'vL = position; aFlash = aTint.a;');
  }; return m;
}
const ATTR = { aTeam: 4, aFx: 4, aTint: 4, aHit: 3, aArmL: 4, aArmR: 4 };
class Batch { // كل نسخ القطعة الواحدة عند كل اللاعبين. soft: اللي بتبهت، عمقها الأول وبعدين لونها، فمايبانش جوه القطعة من ورا بعضها
  constructor(scene, geo, kind, near, soft) {
    const g = this.g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); this.n = kind > 4 ? MAX * 2 : MAX; this.at = {}; this.count = 0;
    for (const k in ATTR) if (near || !k.startsWith('aArm')) { const a = this.at[k] = new THREE.InstancedBufferAttribute(new Float32Array(this.n * ATTR[k]), ATTR[k]); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    this.all = (soft ? [false, true] : [true]).map((color, i) => { const m = new THREE.InstancedMesh(g, skin(kind, near), this.n); if (this.M) m.instanceMatrix = this.M; this.M = m.instanceMatrix; m.material.colorWrite = color; m.frustumCulled = false; m.renderOrder = soft ? 2 + i : 1; m.count = 0; m.visible = false; scene.add(m); return m; }); this.M.setUsage(THREE.DynamicDrawUsage);
  }
  put(m, o) {
    const i = this.count; if (i >= this.n) return; this.count++; m.toArray(this.M.array, i * 16); const A = this.at, h = o.hit;
    A.aTeam.setXYZW(i, o.team.r, o.team.g, o.team.b, o.a); A.aFx.setXYZW(i, o.push, o.hem, o.glow, o.hurt); A.aTint.setXYZW(i, o.tint.r, o.tint.g, o.tint.b, o.flash); A.aHit.setXYZ(i, h.x, h.y, h.z); if (A.aArmL) { A.aArmL.array.set(o.armL, i * 4); A.aArmR.array.set(o.armR, i * 4); }
  }
  flush() { const n = this.count; for (const m of this.all) { m.count = n; m.visible = n > 0; } if (!n) return; for (const k in this.at) { const a = this.at[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } const M = this.M; M.clearUpdateRanges(); M.addUpdateRange(0, n * 16); M.needsUpdate = true; }
  dispose() { for (const m of this.all) { m.removeFromParent(); m.material.dispose(); m.dispose(); } this.g.dispose(); }
}

// ---------- الجسم نفسه في العمق بس ----------
// كبسولات للجذع والراس والدراعات: الدراع الحقيقي يفضل قدام السترة، ووشه يبان جوه الخوذة، وسلاحه يستخبى ورا جسمه لو ضهره لينا.
class Proxies {
  constructor(scene) {
    const P = [], T = [], I = [], N = 9, R = [[-1, 0], [-.72, .69], [0, 1]]; for (const t of [0, 1]) for (const [y, r] of t ? [...R].reverse().map(([y, r]) => [-y, r]) : R) for (let i = 0; i < N; i++) { const a = i / N * 6.2832; P.push(Math.cos(a) * r, y, Math.sin(a) * r); T.push(t); } for (let j = 0; j < 5; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N, c = a + N, d = b + N; I.push(a, c, b, b, c, d); }
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('t', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(I); this.n = 0; this.max = MAX * 11; const at = k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(this.max * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; }; g.setAttribute('a', this.a = at(4)); g.setAttribute('b', this.b = at(4)); g.setAttribute('c', this.c = at(2));
    this.mat = new THREE.ShaderMaterial({ uniforms: { uShow: { value: 0 } }, vertexShader: `attribute float t; attribute vec4 a, b; attribute vec2 c; varying vec3 vN; varying float vC; void main() { vec3 y = b.xyz - a.xyz; float l = length(y); y = l > 1e-5 ? y / l : vec3(0., 1., 0.); vec3 x = normalize(abs(y.z) < .9 ? cross(y, vec3(0., 0., 1.)) : cross(y, vec3(1., 0., 0.))), z = cross(x, y); vec3 n = x * position.x + y * position.y + z * position.z; vec4 p = viewMatrix * vec4(mix(a.xyz, b.xyz, t) + n * mix(a.w, b.w, t), 1.); vN = mat3(viewMatrix) * n; vC = c.y; gl_Position = projectionMatrix * p; vec4 q = projectionMatrix * vec4(p.xy, min(p.z + c.x, -.06), 1.); gl_Position.z = q.z / q.w * gl_Position.w; }`,
      fragmentShader: `uniform float uShow; varying vec3 vN; varying float vC; void main() { vec3 n = normalize(vN), k = vC < .5 ? vec3(.2, .3, .45) : vC < 1.5 ? vec3(.62, .42, .3) : vec3(.12, .13, .17); gl_FragColor = vec4(pow(k * (.35 + .75 * max(0., dot(n, normalize(vec3(-.3, .7, .6))))), vec3(.4545)), 1.); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 0; scene.add(this.mesh);
  }
  put(a, ra, b, rb, push = 0, kind = 0) { const i = this.n; if (i >= this.max) return; this.n++; this.a.setXYZW(i, a.x, a.y, a.z, ra); this.b.setXYZW(i, b.x, b.y, b.z, rb); this.c.setXY(i, push, kind); }
  flush(show) { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; this.mat.colorWrite = show; for (const a of [this.a, this.b, this.c]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = this.n > 0; } }
  dispose() { this.mesh.removeFromParent(); this.g.dispose(); this.mat.dispose(); }
}

class Wearer { // حالة لاعب واحد
  constructor(id) { this.id = id; this.kit = null; this.on = { helmet: 0, vest: 0, pads: 0, face: 0 }; this.show = 0; this.near = false; this.lost = false; this.seen = true; this.team = new THREE.Color(HOT); this.hex = ''; this.reset(); }
  reset() { this.h = { helmet: spot(0, .05, -.12), vest: spot(.03, -.15, -.15) }; this.jolt = this.jv = 0; this.lost = false; }
}
const spot = (x, y, z) => ({ at: V(x, y, z), flash: 0, hurt: 0 });
const PART = { head: ['helmet', [.03, .07, -.12]], chest: ['vest', [.04, -.12, -.15]], belly: ['vest', [-.03, -.28, -.145]], phone: ['vest', [0, -.1, -.15]], arm: ['vest', [.12, -.08, -.1]], body: ['vest', [.04, -.14, -.15]], limb: ['vest', [.1, -.2, -.12]] };

export class Armor {
  constructor(renderer, env = null) {
    this.r = renderer; this.scene = new THREE.Scene(); this.scene.environment = env; this.cam = new THREE.PerspectiveCamera(60, 1, .05, 60); this.sun = new THREE.DirectionalLight('#fff4e2', 2); this.scene.add(this.sun, this.sun.target); this.light(1);
    this.frames = new Frames(); this.men = new Map(); this.b = {}; this.geo = null; this.px = new Proxies(this.scene); this.fly = []; this.w = this.h = 1; this.doll = false; this.any = false; this.o = { a: 1, push: 0, hem: 1, glow: 1, hurt: 0, flash: 0, team: null, tint: V(1, 1, 1), hit: V(), armL: new Float32Array(4), armR: new Float32Array(4) };
  }
  resize(w, h) { this.w = w; this.h = h; }
  // نفس إضاءة held.light(): level حوالين 1 وtint لون خفيف
  light(level, tint) { this.scene.environmentIntensity = .95 * level; this.sun.intensity = 2.1 * level; if (tint) this.sun.color.copy(tint); }
  load() { return this.ready ||= load().then(g => { this.geo = g; for (const n of KINDS) for (const l of ['', '_low']) for (const s of [0, 1]) this.make(n, !l, s); this.r.compile(this.scene, this.cam); }).catch(e => { this.ready = null; this.wait = 4; console.warn('armor', e); }); }
  make(n, near, soft) { const g = near ? n : n + '_low', k = soft ? g + '~' : g; return this.b[k] ||= new Batch(this.scene, this.geo[g], KINDS.indexOf(n), near, soft); }
  put(n, near, m, o) { if (o.a > .02) this.make(n, near, o.a < .985 || o.hem < .985).put(m, o); }
  clear(id) { if (id === undefined) { this.men.clear(); this.frames.clear(); this.fly.length = 0; this.any = false; } else { this.men.delete(id); this.frames.clear(id); this.fly = this.fly.filter(f => f.id !== id); } }
  dispose() { this.clear(); for (const k in this.b) this.b[k].dispose(); this.b = {}; this.px.dispose(); this.ready = this.geo = null; }
  // اللي سلاح الخصم محتاجه: إطارات الجسم لو متحسبة الفريم ده
  body(id) { const m = this.men.get(id); return m?.seen ? this.frames.get(id) : null; }

  hit(id, part) { const m = this.men.get(id), [k, at] = PART[part] || PART.body, h = m?.h[k]; if (!h || part === 'leg') return; const side = this.frames.get(id)?.facing < 0 ? -1 : 1, j = () => (Math.random() - .5) * .05; h.at.set(at[0] + j(), at[1] + j(), at[2] * side); if (!(this.glint > 0)) { h.flash = this.calm ? .35 : 1; this.glint = GLINT; } h.hurt = Math.min(1, h.hurt + .2); m.jv += 3.2; }
  // الخوذة بتطير: بتاخد مكانها وسرعتها من راسه، وبتقع بالجاذبية
  drop(id, what = 'helmet') {
    const m = this.men.get(id), b = this.frames.get(id); if (what !== 'helmet' || !m?.kit?.helmet || m.lost || !b) return false; m.lost = true; if (m.show < .05 || m.on.helmet < .1) return true; const side = Math.random() < .5 ? -1 : 1;
    const back = V(0, 0, 1).applyQuaternion(b.head.q), right = V(1, 0, 0).applyQuaternion(b.head.q); this.fly.push({ id, t: 0, p: b.head.p.clone(), q: b.head.q.clone(), v: back.multiplyScalar(1.5).addScaledVector(right, side * .9).add(V(0, 2.9, 0)), axis: right.addScaledVector(b.up, side * .6).normalize(), spin: 11, s: b.scale, near: m.near, team: m.team.clone(), tint: m.tint || new THREE.Color(1, 1, 1), hurt: Math.max(.5, m.h.helmet.hurt), at: m.h.helmet.at.clone(), a: m.show * m.on.helmet }); return true;
  }

  update(visible, kitOf, dt, cam) {
    const q = quality(), c = this.cam, calm = document.body.classList.contains('calm'); c.fov = cam.fov; c.zoom = cam.zoom || 1; c.aspect = this.w / this.h; c.quaternion.copy(cam.quaternion); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.sun.position.set(-1, 2.5, 2).applyQuaternion(_q.copy(c.quaternion)); this.sun.target.position.set(0, 0, 0);
    for (const m of this.men.values()) m.seen = false; this.px.n = 0; for (const k in this.b) this.b[k].count = 0;
    if (q <= 0) { if (this.any) this.clear(); this.any = false; return; }
    if (this.wait > 0) this.wait -= dt; if (this.glint > 0) this.glint -= dt; let left = FULL[clamp(q, 0, 2)], drawn = 0; const cx = this.w / 2, cy = this.h / 2;
    for (const v of visible) {
      if (!v.pts || drawn >= MAX) continue; const kit = kitOf(v.id); let m = this.men.get(v.id); if (!m) { if (!kit) continue; this.men.set(v.id, m = new Wearer(v.id)); } if (!this.geo && !this.ready && !(this.wait > 0)) this.load();
      const b = this.frames.step(v, c, this.w, this.h, dt), far = b.dist / c.zoom, aimed = Math.abs(v.chest.x - cx) < v.chest.r * 1.4 && Math.abs(v.chest.y - cy) < v.chest.r * 3; m.seen = true; drawn++;
      m.near = far < (m.near ? NEAR[1] : NEAR[0]) && (left > 0 || aimed); if (m.near) left--; this.wear(m, kit, dt);
      const goal = step(.03, .5, v.fade) * step(.12, .42, b.chest.v) * (1 - step(...FAR, far)); m.show += (goal - m.show) * Math.min(1, dt * 12); this.draw(m, b, v, dt, calm);
    }
    // خرج من القايمة: يتشال فورًا تقريبًا، والعدّاد بيتنضّف من غير ما حاجة تفضل طايرة
    for (const [id, m] of this.men) if (!m.seen && (m.gone = (m.gone || 0) + dt) > 2) this.men.delete(id); else if (m.seen) m.gone = 0; else m.show = 0;
    this.frames.end(dt); this.flying(dt); for (const k in this.b) this.b[k].flush(); this.px.flush(this.doll); this.any = this.px.n > 0 || this.fly.length > 0; if (calm !== this.calm) this.calm = calm;
  }
  // تغيير الطقم: القديم يبهت وبعدين الجديد يطلع
  wear(m, kit, dt) {
    if (!kit) { m.gap = (m.gap || 0) + dt; if (m.gap > .25) m.reset(); } else { m.gap = 0; const c = kit.color || HOT, arr = typeof c !== 'string', key = arr ? c[0] + c[1] * 8 + c[2] * 64 : c; if (key !== m.hex) { m.hex = key; arr ? m.team.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace) : m.team.set(c); } }
    const K = m.kit, same = K && kit && K.vest === kit.vest; if (!K) m.kit = kit && { vest: kit.vest, helmet: false, face: false }; else if (!same && m.on.vest < .03 && m.on.pads < .03) { m.kit = kit && { ...m.kit, vest: kit.vest }; }
    const w = m.kit; if (w) { const ok = kit && kit.vest === w.vest; if (kit) { w.helmet = !!kit.helmet || w.helmet && m.on.helmet > .03; w.face = (kit.face ?? kit.vest === 3) && !!kit.helmet; } if (!m.tint || m.tv !== w.vest) { m.tv = w.vest; m.tint = new THREE.Color(TINT[w.vest] || TINT[0]); }
      const to = (k, on, r = 9) => { m.on[k] = clamp(m.on[k] + (on ? dt * 6 : -dt * r), 0, 1); }; to('vest', ok && w.vest > 0); to('pads', ok && w.vest > 1); to('helmet', kit?.helmet && !m.lost, m.lost ? 99 : 9); to('face', w.face && kit?.helmet && !m.lost, m.lost ? 99 : 9); if (!kit && !m.on.vest && !m.on.helmet) m.kit = null; if (kit && !kit.helmet) m.lost = false; }
    for (const k in m.h) m.h[k].flash = Math.max(0, m.h[k].flash - dt * 7); m.jv += (-m.jolt * 420 - m.jv * 26) * dt; m.jolt += m.jv * dt;
  }
  draw(m, b, v, dt, calm) {
    const px = this.px, s = b.scale, g = .5 + .5 * s, C = b.chest.q, front = clamp(b.facing, 0, 1), L = (x, y, z, o) => o.set(x * s, y * g, z * g).applyQuaternion(C).add(b.chest.p); if (v.fade < .05) return;
    // الجسم في العمق
    for (const k of [-1, 1]) px.put(L(k * .052, -.05, 0, _a), .102 * g, L(k * .05, -.47, .002, _b), .1 * g, 0, 0); _b.set(0, -.07, .015).multiplyScalar(g).applyQuaternion(b.head.q).add(b.head.p); px.put(L(0, .0, .01, _a), .055 * g, _b, .052 * g, 0, 1);
    _a.set(0, .045, .008).multiplyScalar(g).applyQuaternion(b.head.q).add(b.head.p); _b.set(0, -.05, -.012).multiplyScalar(g).applyQuaternion(b.head.q).add(b.head.p); px.put(_a, .082 * g, _b, .07 * g, 0, 1);
    const reachy = .24 * front; for (const S of 'LR') { const A = b['arm' + S]; if (A.v < .2 || A.ev < .25) continue; _a.copy(A.p).addScaledVector(b.up, -.02); px.put(_a, .062 * g, b.el[S], .05 * g, reachy, 0); if (A.wv > .25) { px.put(b.el[S], .05 * g, b.wr[S], .041 * g, reachy, 0); px.put(b.wr[S], .042 * g, b.hand[S], .046 * g, reachy, 1); } }
    if (this.doll) { for (const [S, k] of [['L', -1], ['R', 1]]) { const K = v.knee?.[S], N = v.ankle?.[S]; if (K && N) { px.put(L(k * .09, -.5, 0, _a), .085 * g, K, .062, 0, 2); px.put(K, .06, N, .045, 0, 2); } } }
    if (!this.geo || !m.kit || m.show < .02) return;
    // القطع
    const o = this.o, w = m.kit, ally = v.status === 'ally', near = m.near, iq = _q.copy(C).invert(), kick = m.jolt * .02; o.team = m.team; o.glow = (ally ? .45 : 1) * (calm ? .75 : 1); o.hem = b.low; o.push = 0;
    if (near) for (const S of 'LR') { const A = o['arm' + S], ok = b['arm' + S].wv > .25 && front > .2; if (!ok) { A.fill(9); continue; } _a.copy(b.el[S]).sub(b.chest.p).applyQuaternion(iq); _b.copy(b.hand[S]).sub(b.chest.p).applyQuaternion(iq); A[0] = _a.x / s; A[1] = _a.y / g; A[2] = _b.x / s; A[3] = _b.y / g; }
    if (w.vest) { const h = m.h.vest; o.tint = WHITE; o.a = m.show * m.on.vest; o.flash = h.flash; o.hurt = h.hurt; o.hit = h.at; _p.copy(b.chest.p).addScaledVector(b.f, -kick); this.put('vest' + w.vest, near, _m.compose(_p, C, _s.set(s * GIRTH, g, g * 1.06)), o); }
    o.hem = 1; o.hurt = 0; o.flash = 0;
    if (w.vest > 1) for (const S of 'LR') { const A = b['arm' + S], k = S === 'L' ? 1 : 0; o.a = m.show * m.on.pads * step(.2, .5, A.v) * step(.1, .35, A.ev); o.push = reachy + .03 * front; o.tint = WHITE; _qa.copy(C).slerp(A.q, .62); if (k) _qa.multiply(HALF); _p.copy(A.p).addScaledVector(_a.set(S === 'L' ? -1 : 1, 0, 0).applyQuaternion(C), .01).addScaledVector(b.f, -kick); this.put('pad' + w.vest, near, _m.compose(_p, _qa, _s.setScalar(g * 1.06)), o); }
    if (w.helmet) { const h = m.h.helmet; o.tint = m.tint; o.push = 0; o.a = m.show * m.on.helmet * b.head.v; o.flash = h.flash; o.hurt = h.hurt; o.hit = h.at; _m.compose(b.head.p, b.head.q, _s.setScalar(g * CAP)); this.put('helmet', near, _m, o); if (w.face || m.on.face > .02) { o.a *= m.on.face; o.hurt = 0; this.put('face', near, _m, o); } }
  }
  flying(dt) {
    if (!this.fly.length) return; for (const f of this.fly) { f.t += dt; f.v.y -= 9.8 * dt; f.p.addScaledVector(f.v, dt); f.q.premultiply(_qa.setFromAxisAngle(f.axis, f.spin * dt)); f.spin *= 1 - dt * .6; }
    this.fly = this.fly.filter(f => f.t < 1.25); if (!this.geo) return; const o = this.o; for (const f of this.fly) { o.team = f.team; o.tint = f.tint; o.a = f.a * (1 - step(.8, 1.25, f.t)); o.push = 0; o.hem = 1; o.glow = 1 - step(.2, 1, f.t) * .8; o.flash = 0; o.hurt = f.hurt; o.hit = f.at; const g = .5 + .5 * f.s; this.put('helmet', f.near, _m.compose(f.p, f.q, _s.setScalar(g * CAP)), o); }
  }
  get busy() { return this.any; }
  render() { if (!this.any) return; this.r.clearDepth(); this.r.render(this.scene, this.cam); }
}
const _a = V(), _b = V(), _p = V(), _s = V(), _q = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _m = new THREE.Matrix4(), HALF = new THREE.Quaternion(0, 1, 0, 0), WHITE = new THREE.Color(1, 1, 1);
