// شكل صندوق الإنزال (js/fx/loot.js): شنطة ميدان صلبة من رسمنا، متولّدة بالكود. مفيش أصول ولا موديل.
// حواف مشطوفة، وضلوع تقوية، وحُماة أركان معدن، وقفلين قدام ومفصلتين ورا، ومقابض جنب، وزلّاقتين تحت، و4 فوهات دفع للنزول.
// لون الندرة في شريط واحد حوالين الصندوق تحت الغطا، ولمبة صغيرة قدام، والنور اللي جوه. الباقي لون الصندوق نفسه.
// كله mesh واحد (أمر رسم واحد): الغطا جزء منه وبيتفتح في الـvertex shader حوالين المفصلة (aLid). النار تحت mesh تاني بيترسم في النزول بس.
// الأجزاء (aPart): 0 دهان، 1 بلاستيك غامق ومطاط، 2 معدن، 3 الشريط، 4 جوه (النور)، 5 اللمبة
import * as THREE from 'three';

export const W = .52, D = .38, BOT = -.19, SEAM = .06, TOP = .19;   // المقاس بالمتر: العرض والعمق، وتحت، وخط الغطا، وفوق
export const HINGE = [SEAM, -D / 2 - .005];                          // المفصلة: y وz
export const NOZ = [[-.17, -.115], [.17, -.115], [-.17, .115], [.17, .115]]; // فوهات الدفع تحت (x, z)
const NOZ_Y = BOT - .02;

class Geo {
  constructor() { this.p = []; this.n = []; this.k = []; this.l = []; }
  tri(a, b, c, n, part, lid) { for (const v of [a, b, c]) { this.p.push(v[0], v[1], v[2]); this.n.push(n[0], n[1], n[2]); this.k.push(part); this.l.push(lid); } }
  // وش مستوي محدّب: النورمال من الترتيب، ولو داخل لجوه بيتقلب (o = مركز الشكل)
  poly(pts, part, lid, o) {
    const [a, b, c] = pts, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const m = Math.hypot(...n) || 1; n = n.map(x => x / m); const cx = pts.reduce((s, q) => s + q[0], 0) / pts.length - o[0], cy = pts.reduce((s, q) => s + q[1], 0) / pts.length - o[1], cz = pts.reduce((s, q) => s + q[2], 0) / pts.length - o[2];
    if (n[0] * cx + n[1] * cy + n[2] * cz < 0) { pts = pts.slice().reverse(); n = n.map(x => -x); }
    for (let i = 1; i + 1 < pts.length; i++) this.tri(pts[0], pts[i], pts[i + 1], n, part, lid);
  }
  // علبة مشطوفة: 6 وشوش و12 شطفة و8 أركان. faces: جزء مختلف لوش معيّن (مثلًا {py: 4})
  box(c, h, e, part, lid = 0, faces = {}) {
    const [x, y, z] = c, [a, b, d] = h, P = (sx, sy, sz, ex, ey, ez) => [x + sx * (a - ex), y + sy * (b - ey), z + sz * (d - ez)];
    for (const s of [1, -1]) {
      this.poly([P(s, -1, -1, 0, e, e), P(s, 1, -1, 0, e, e), P(s, 1, 1, 0, e, e), P(s, -1, 1, 0, e, e)], faces[s > 0 ? 'px' : 'nx'] ?? part, lid, c);
      this.poly([P(-1, s, -1, e, 0, e), P(1, s, -1, e, 0, e), P(1, s, 1, e, 0, e), P(-1, s, 1, e, 0, e)], faces[s > 0 ? 'py' : 'ny'] ?? part, lid, c);
      this.poly([P(-1, -1, s, e, e, 0), P(1, -1, s, e, e, 0), P(1, 1, s, e, e, 0), P(-1, 1, s, e, e, 0)], faces[s > 0 ? 'pz' : 'nz'] ?? part, lid, c);
    }
    if (e <= 0) return;
    for (const s of [1, -1]) for (const t of [1, -1]) {
      this.poly([P(s, t, -1, 0, e, e), P(s, t, 1, 0, e, e), P(s, t, 1, e, 0, e), P(s, t, -1, e, 0, e)], part, lid, c);   // على طول z
      this.poly([P(-1, s, t, e, 0, e), P(1, s, t, e, 0, e), P(1, s, t, e, e, 0), P(-1, s, t, e, e, 0)], part, lid, c);   // على طول x
      this.poly([P(s, -1, t, 0, e, e), P(s, 1, t, 0, e, e), P(s, 1, t, e, e, 0), P(s, -1, t, e, e, 0)], part, lid, c);   // على طول y
    }
    for (const s of [1, -1]) for (const t of [1, -1]) for (const u of [1, -1]) this.poly([P(s, t, u, 0, e, e), P(s, t, u, e, 0, e), P(s, t, u, e, e, 0)], part, lid, c);
  }
  // اسطوانة (المفصلات والفوهات): ax = 'x' أو 'y'
  cyl(c, r, len, ax, part, lid = 0, seg = 10, open = false) {
    const at = (a, t) => { const u = Math.cos(a) * r, v = Math.sin(a) * r; return ax === 'x' ? [c[0] + t, c[1] + u, c[2] + v] : [c[0] + u, c[1] + t, c[2] + v]; }, nm = a => ax === 'x' ? [0, Math.cos(a), Math.sin(a)] : [Math.cos(a), 0, Math.sin(a)];
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * 6.2832, a1 = (i + 1) / seg * 6.2832, p0 = at(a0, -len / 2), p1 = at(a1, -len / 2), p2 = at(a1, len / 2), p3 = at(a0, len / 2), n0 = nm(a0), n1 = nm(a1);
      // الترتيب لبرّه (عكس عقارب الساعة من برّه): لو الوش طالع لجوه بيتقلب
      const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], v = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]], cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], out = cr[0] * n0[0] + cr[1] * n0[1] + cr[2] * n0[2] > 0;
      const quad = out ? [[p0, n0], [p1, n1], [p2, n1], [p0, n0], [p2, n1], [p3, n0]] : [[p0, n0], [p2, n1], [p1, n1], [p0, n0], [p3, n0], [p2, n1]];
      for (const [q, n] of quad) { this.p.push(...q); this.n.push(...n); this.k.push(part); this.l.push(lid); }
      if (!open) { const cap = s => { const o = ax === 'x' ? [c[0] + s * len / 2, c[1], c[2]] : [c[0], c[1] + s * len / 2, c[2]]; this.poly([o, at(a0, s * len / 2), at(a1, s * len / 2)], part, lid, c); }; cap(1); cap(-1); }
    }
  }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.k, 1)); g.setAttribute('aLid', new THREE.Float32BufferAttribute(this.l, 1)); g.computeBoundingSphere(); return g;
  }
}

// الصندوق كله: الجسم والغطا في geometry واحدة
export function crateGeo() {
  const G = new Geo(), hb = (SEAM - BOT) / 2, cy = BOT + hb, a = W / 2 - .02, d = D / 2 - .02;
  // الجسم: سقفه من جوه نور (بيبان لما الغطا يتفتح)
  G.box([0, cy, 0], [a, hb, d], .022, 0, 0, { py: 4 });
  for (const y of [BOT + .055, SEAM - .075]) G.box([0, y, 0], [a + .008, .011, d + .008], .014, 0);   // ضلوع تقوية
  G.box([0, SEAM - .026, 0], [a + .0045, .0075, d + .0045], .016, 3);                                    // شريط الندرة
  G.box([0, SEAM - .004, 0], [a + .003, .004, d + .003], .012, 1);                                       // جوان تحت الغطا
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) G.box([sx * (a - .015), BOT + .035, sz * (d - .015)], [.038, .038, .038], .012, 2);   // حُماة أركان تحت
  for (const sz of [-1, 1]) G.box([0, BOT - .008, sz * .058], [a - .03, .011, .024], .008, 1);            // زلّاقتين
  for (const sx of [-1, 1]) {
    G.box([sx * .13, SEAM - .03, d + .009], [.034, .03, .007], .006, 2);         // قاعدة القفل
    G.box([sx * .13, SEAM - .012, d + .017], [.02, .04, .008], .006, 2);         // دراع القفل
    G.box([sx * .13, SEAM - .058, d + .02], [.024, .006, .007], .004, 1);        // مسكة الدراع
    G.cyl([sx * .13, HINGE[0], HINGE[1] - .008], .015, .09, 'x', 2);            // مفصلة ورا
    G.box([sx * (a + .028), BOT + .12, 0], [.008, .012, .075], .005, 1);        // المقبض
    for (const sz of [-1, 1]) G.box([sx * (a + .016), BOT + .12, sz * .07], [.014, .013, .012], .004, 1);
  }
  G.box([0, BOT + .085, d + .007], [.055, .022, .006], .006, 1); G.box([0, BOT + .085, d + .013], [.036, .009, .004], .003, 5);   // اللمبة في برواز غامق
  for (const [x, z] of NOZ) { G.cyl([x, NOZ_Y + .012, z], .024, .026, 'y', 2, 0, 10, true); G.cyl([x, NOZ_Y + .02, z], .016, .012, 'y', 1, 0, 8); }   // فوهات الدفع
  // الغطا (aLid = 1)
  const lh = (TOP - SEAM) / 2, ly = SEAM + lh * .85;
  G.box([0, ly, 0], [a + .004, lh * .85, d + .004], .024, 0, 1, { ny: 4 });
  G.box([0, TOP - .012, 0], [a - .065, .01, d - .055], .01, 0, 1);              // لوح فوق مرفوع
  for (const z of [-.05, .05]) G.box([0, TOP - .001, z], [a - .09, .005, .011], .004, 1, 1);   // ضلعين مسكة فوق
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) G.box([sx * (a - .013), SEAM + .045, sz * (d - .013)], [.038, .036, .038], .012, 2, 1);   // حُماة أركان فوق
  for (const sx of [-1, 1]) G.box([sx * .13, SEAM + .028, d + .011], [.024, .013, .008], .005, 2, 1);   // لسان القفل
  return G.build();
}

// النار تحت: كل فوهة لوحين متقاطعين (uv.y من الفوهة لتحت). بتترسم بالـadditive
export function flameGeo() {
  const p = [], uv = [], L = .26, r = .045;
  for (const [x, z] of NOZ) for (const [dx, dz] of [[1, 0], [0, 1]]) {
    const q = [[x - dx * r, NOZ_Y, z - dz * r, 0, 0], [x + dx * r, NOZ_Y, z + dz * r, 1, 0], [x + dx * r, NOZ_Y - L, z + dz * r, 1, 1], [x - dx * r, NOZ_Y - L, z - dz * r, 0, 1]];
    for (const i of [0, 1, 2, 0, 2, 3]) { p.push(q[i][0], q[i][1], q[i][2]); uv.push(q[i][3], q[i][4]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeBoundingSphere(); return g;
}

export const CRATE_V = `
attribute float aPart, aLid; uniform float uLid, uLidY;
varying vec3 vN, vW, vO, vON; varying float vPart, vLid;
void main() {
  vec3 p = position, n = normal;
  if (aLid > .5) { p.y -= ${HINGE[0].toFixed(4)}; p.z -= ${HINGE[1].toFixed(4)}; float c = cos(uLid), s = sin(uLid); p = vec3(p.x, p.y * c + p.z * s, -p.y * s + p.z * c); n = vec3(n.x, n.y * c + n.z * s, -n.y * s + n.z * c); p.y += ${HINGE[0].toFixed(4)} + uLidY; p.z += ${HINGE[1].toFixed(4)}; }
  vO = position; vON = normal; vPart = aPart; vLid = aLid; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * w;
}`;
// النور: شمس من فوق شمال ونور سما وأرض، بلون ونور المكان (uKey وuAmb من cine.light). الشطفات أفتح (دهان متاكل) والتحت أغمق.
// الشريط: نور الندرة، وبيتملى من قدام لورا مع الفتح. uCut: اتضربت (برتقاني ثابت بيطفي، مش وميض). uGray: حد تاني خده
export const CRATE_F = `
uniform vec3 uCol, uHot, uKey, uAmb; uniform float uA, uGlow, uFill, uLeak, uOpen, uLamp, uCut, uGray, uDim, uQ;
varying vec3 vN, vW, vO, vON; varying float vPart, vLid;
float h3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main() {
  int id = int(vPart + .5); vec3 n = normalize(vN), V = normalize(cameraPosition - vW), L = normalize(vec3(-.45, .85, .35)), H = normalize(L + V);
  vec3 on = abs(vON); float edge = 1. - smoothstep(.86, .97, max(on.x, max(on.y, on.z))), nz = uQ > .5 ? vn(vO * 34.) * .6 + vn(vO * 110.) * .4 : .5;   // الجودة الخفيفة: من غير ملمس الدهان
  float dif = max(dot(n, L), 0.), hemi = .5 + .5 * n.y, fr = pow(1. - max(dot(n, V), 0.), 3.), ao = mix(.62, 1., smoothstep(${BOT.toFixed(3)}, ${(BOT + .14).toFixed(3)}, vO.y));
  vec3 amb = uAmb * mix(vec3(.55, .5, .46), vec3(.95, 1., 1.05), hemi);
  vec3 c; float sp = 0., ks = 0.;
  if (id == 0) { vec3 paint = vec3(.25, .285, .235) * (.9 + .2 * nz); c = mix(paint, vec3(.52, .52, .5) * (.8 + .3 * nz), edge * .6 * smoothstep(.25, .75, nz + .2)); sp = 18.; ks = .16 + .25 * edge; }
  else if (id == 1) { c = vec3(.065, .068, .072) * (.9 + .2 * nz); sp = 10.; ks = .1; }
  else if (id == 2) { c = vec3(.46, .47, .48) * (.75 + .35 * nz); sp = 46.; ks = .7; }
  vec3 col;
  if (id <= 2) {
    col = c * (amb + uKey * dif * .95) * ao + uKey * pow(max(dot(n, H), 0.), sp) * ks + uCol * fr * .16 * (1. - uGray);
    float seam = exp(-pow((vO.y - ${SEAM.toFixed(3)}) * 48., 2.)) * uLeak; col += uHot * seam * .55 * (1. - uGray);   // النور اللي بيهرب من فتحة الغطا على الصندوق نفسه
  } else if (id == 3) {
    float a = abs(atan(vO.x, vO.z)) / 3.14159, full = step(a, uFill) * step(.001, uFill), head = exp(-pow((a - uFill) * 26., 2.)) * step(.001, uFill) * step(uFill, .995);
    col = uCol * (.3 + .75 * uGlow) * (1. - .45 * uDim) + uHot * (full * .95 + head * 1.4);
    col = mix(col, vec3(1., .36, .1) * 1.3, uCut);
  } else if (id == 4) {   // جوه: النور أقوى في النص. وجوه الغطا بطانة غامقة بينعكس عليها النور
    float mid = 1. - .55 * min(1., length(vO.xz / vec2(${(W / 2).toFixed(3)}, ${(D / 2).toFixed(3)})));
    col = vLid > .5 ? vec3(.07, .075, .08) * (uAmb + uKey * .3) + (uHot * .4 + uCol * .3) * (.12 + .32 * uOpen + .25 * uLeak) * mid : (uHot * (.2 + 1.05 * uOpen) + uCol * (.3 + .6 * uLeak)) * mid;
    if (vLid < .5) {   // مشربية: شبكة نجوم بتمان أركان (مربع ومربع لافف 45) فوق النور، والنور طالع من بينها. الخط على قد البكسل (fwidth) فمابيرعشش
      vec2 g = vO.xz * 15., a = abs(fract(g) - .5); float st = min(max(a.x, a.y), (a.x + a.y) * .7071), e = max(a.x, a.y), w = fwidth(st) * 1.2 + .02;
      float ln = max(1. - smoothstep(w, w * 2., abs(st - .3)), 1. - smoothstep(w, w * 2., .5 - e));
      col *= 1. - .78 * ln;
    }
  }
  else col = uCol * (.35 + 1.15 * uLamp) + uHot * uLamp * .4;
  if (id >= 3) col = mix(col, vec3(dot(col, vec3(.3, .5, .2))) * .32, uGray);
  gl_FragColor = vec4(col, uA);
}`;
export const FLAME_V = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
// لهب الدفع: قلب أبيض مزرق ونار دافية حواليه، بيقصر من تحت. الرعشة على الطول بس وبالراحة (من غير وميض: الشدة ثابتة على الفريم).
// النور بيتجمع، والـalpha ظل غامق رفيع حوالين اللهب (INK): على حيطة فاتحة اللهب يفضل باين (blending: PRE في loot.js)
export const FLAME_F = `
uniform float uThrust, uT, uA; varying vec2 vUv;
void main() {
  float x = vUv.x * 2. - 1., y = vUv.y, len = .25 + .75 * uThrust * (.92 + .08 * sin(uT * 18. + vUv.x * 3.)), body = smoothstep(len, len * .2, y);
  float core = exp(-x * x * 26.) * smoothstep(len * .55, 0., y), halo = exp(-x * x * 5.) * body;
  vec3 c = vec3(.85, .92, 1.) * core * 1.4 + vec3(1., .55, .2) * halo * .75;
  float ink = exp(-x * x * 3.) * smoothstep(len * 1.15, len * .15, y) * .4;
  gl_FragColor = vec4(c * uThrust * uA, ink * uThrust * uA);
}`;
