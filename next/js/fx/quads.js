// رسم المستطيلات كلها في أمر رسم واحد لكل طبقة، ومخزن الجسيمات. كله مصفوفات محجوزة من الأول:
// مفيش كائن بيتعمل وقت اللعب، والجسيم اللي خلص مابيترسمش.
import * as THREE from 'three';
import { QUAD_V, QUAD_F } from './shaders.js';
import { ATLAS, SPR } from './atlas.js';

export const RING = 1, STREAK = 2, SHARD = 3, ARC = 4, CRACK = 5, SHELL = 6, HEX = 7, GLYPH = 8, GLOW = 9, TOOTH = 10, PUFF = 11, FOG = 12, BAR = 13;

export const pass = (vertexShader, fragmentShader, uniforms, opaque) => new THREE.RawShaderMaterial({
  vertexShader, fragmentShader, uniforms, glslVersion: THREE.GLSL3, transparent: !opaque, depthTest: false, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide, // محور y مقلوب، فالوش بيبان ضهر
  blending: opaque ? THREE.NoBlending : THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
});
export const corners = () => new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3);

export class Batch {
  constructor(max, shared) {
    this.max = max; this.n = 0; this.d = new Float32Array(max * 16); this.buf = new THREE.InstancedInterleavedBuffer(this.d, 16).setUsage(THREE.DynamicDrawUsage);
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', corners());
    ['aBox', 'aKind', 'aUv', 'aCol'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4))); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, pass(QUAD_V, QUAD_F, shared)); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false;
  }
  begin() { this.n = 0; }
  put(x, y, w, h, rot, add, kind, p, u0, u1, u2, u3, r, g, b, a) {
    if (this.n >= this.max || a < .004) return; const d = this.d; let i = this.n++ * 16;
    d[i] = x; d[i + 1] = y; d[i + 2] = w; d[i + 3] = h; d[i + 4] = rot; d[i + 5] = add; d[i + 6] = kind; d[i + 7] = p; d[i + 8] = u0; d[i + 9] = u1; d[i + 10] = u2; d[i + 11] = u3; d[i + 12] = r; d[i + 13] = g; d[i + 14] = b; d[i + 15] = a;
  }
  spr(s, f, x, y, w, h, rot, add, c, a) { const S = SPR[s]; this.put(x, y, w, h, rot, add, 0, 0, (S[0] + f * S[2] + 1) / ATLAS.w, (S[1] + 1) / ATLAS.h, (S[2] - 2) / ATLAS.w, (S[2] - 2) / ATLAS.h, c[0], c[1], c[2], a); }
  end() { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) this.buf.needsUpdate = true; }
}

// ترتيب أرقام الجسيم في المصفوفة
const X = 0, Y = 1, VX = 2, VY = 3, G = 4, DRAG = 5, ROT = 6, VR = 7, W0 = 8, H0 = 9, W1 = 10, H1 = 11, LIFE = 12, MAX = 13, WAIT = 14, CR = 15, CG = 16, CB = 17, A = 18, ADD = 19, KIND = 20, P = 21, SX = 22, SY = 23, SC = 24, FR = 25, ALIGN = 26, SWIRL = 27, RISE = 28, FALL = 29, LAYER = 30, HZ = 31, TAG = 32, N = 33;
const WHITE = [1, 1, 1];

export class Particles {
  constructor(max) { this.max = max; this.d = new Float32Array(max * N); this.i = 0; this.live = 0; this.o = {}; this.cull = null; }   // cull(x, y, w, h): true = فوق شخص. بيتسأل كل فريم للجسيمات المعلّمة (tag) بس
  clear() { this.live = 0; for (let i = LIFE; i < this.d.length; i += N) this.d[i] = 0; }
  // what: اسم صورة أو رقم شكل. بترجع قالب واحد بيتعاد استخدامه: ظبّطه ونادي put()
  next(what, x, y, size, life, col = WHITE) {
    const o = this.o, s = typeof what === 'string' ? SPR[what] : null;
    o.x = x; o.y = y; o.vx = o.vy = o.g = o.drag = o.rot = o.vr = o.wait = o.align = o.swirl = o.p = o.u0 = o.u1 = o.u2 = o.rise = o.layer = o.hz = o.tag = 0; o.w = o.h = o.w1 = o.h1 = size; o.life = life; o.c = col; o.a = 1; o.add = .6; o.fall = 2;
    o.kind = s ? 0 : what; o.s = s; return o;
  }
  grow(k) { const o = this.o; o.w1 = o.w * k; o.h1 = o.h * k; return o; }
  put() {
    const o = this.o, d = this.d; let i = -1; for (let t = 0; t < this.max; t++) { const j = (this.i + t) % this.max; if (d[j * N + LIFE] <= 0) { i = j; break; } } if (i < 0) i = this.i; else this.live++; this.i = (i + 1) % this.max; i *= N;
    d[i + X] = o.x; d[i + Y] = o.y; d[i + VX] = o.vx; d[i + VY] = o.vy; d[i + G] = o.g; d[i + DRAG] = o.drag; d[i + ROT] = o.rot; d[i + VR] = o.vr; d[i + W0] = o.w; d[i + H0] = o.h; d[i + W1] = o.w1; d[i + H1] = o.h1; d[i + LIFE] = d[i + MAX] = o.life; d[i + WAIT] = o.wait;
    d[i + CR] = o.c[0]; d[i + CG] = o.c[1]; d[i + CB] = o.c[2]; d[i + A] = o.a; d[i + ADD] = o.add; d[i + KIND] = o.kind; d[i + P] = o.p; if (o.s) { d[i + SX] = o.s[0]; d[i + SY] = o.s[1]; d[i + SC] = o.s[2]; d[i + FR] = o.s[3]; } else { d[i + SX] = o.u0; d[i + SY] = o.u1; d[i + SC] = o.u2; d[i + FR] = 0; }
    d[i + ALIGN] = o.align; d[i + SWIRL] = o.swirl; d[i + RISE] = o.rise; d[i + FALL] = o.fall; d[i + LAYER] = o.layer; d[i + HZ] = o.hz; d[i + TAG] = o.tag;
  }
  // sx, sy: لفّة الموبايل بالبكسل، عشان اللي في العالم يفضل مكانه
  step(dt, sx, sy, back, front) {
    if (!this.live) return; const d = this.d; let live = 0;
    for (let i = 0, e = this.max * N; i < e; i += N) {
      if (d[i + LIFE] <= 0) continue; live++; if (!d[i + LAYER]) { d[i + X] += sx; d[i + Y] += sy; } if (d[i + WAIT] > 0) { d[i + WAIT] -= dt; continue; }
      const left = d[i + LIFE] - dt; if (left <= 0) { d[i + LIFE] = 0; live--; continue; } d[i + LIFE] = left; const k = 1 - left / d[i + MAX], drag = Math.max(0, 1 - d[i + DRAG] * dt);
      let vx = d[i + VX] * drag, vy = d[i + VY] * drag + d[i + G] * dt; if (d[i + SWIRL]) { const a = d[i + SWIRL] * dt, c = Math.cos(a), s = Math.sin(a), t = vx * c - vy * s; vy = vx * s + vy * c; vx = t; }
      d[i + VX] = vx; d[i + VY] = vy; d[i + X] += vx * dt; d[i + Y] += vy * dt; d[i + ROT] += d[i + VR] * dt;
      const z = 1 - (1 - k) * (1 - k), w = d[i + W0] + (d[i + W1] - d[i + W0]) * z, h = d[i + H0] + (d[i + H1] - d[i + H0]) * z, al = d[i + ALIGN], rise = d[i + RISE], a = d[i + A] * (rise && k < rise ? k / rise : 1) * (1 - Math.pow(k, d[i + FALL]));
      let ww = w, rot = d[i + ROT]; if (al) { rot = Math.atan2(vy, vx); if (al > 1) ww = Math.max(h * 1.5, w * Math.min(1.6, Math.hypot(vx, vy) / 420)); }
      if (d[i + TAG] && this.cull?.(d[i + X], d[i + Y], Math.max(w, h))) continue;   // جسيم لوت فوق شخص: بيتخبّى فورًا
      const b = d[i + LAYER] ? front : back, kind = d[i + KIND];
      if (kind) b.put(d[i + X], d[i + Y], ww, h, rot, d[i + ADD], kind, d[i + P], d[i + SX], kind === PUFF ? d[i + SY] + d[i + MAX] - left : d[i + SY], kind === PUFF ? k * k * .9 : d[i + SC], kind === PUFF ? d[i + SC] * Math.max(0, 1 - k * 2.6) : 0, d[i + CR], d[i + CG], d[i + CB], a);
      else { const n = d[i + FR], f = n > 1 ? d[i + HZ] ? Math.floor(k * d[i + MAX] * d[i + HZ]) % n : Math.min(n - 1, Math.floor(k * n)) : 0, c = d[i + SC]; b.put(d[i + X], d[i + Y], ww, h, rot, d[i + ADD], 0, 0, (d[i + SX] + f * c + 1) / ATLAS.w, (d[i + SY] + 1) / ATLAS.h, (c - 2) / ATLAS.w, (c - 2) / ATLAS.h, d[i + CR], d[i + CG], d[i + CB], a); }
    }
    this.live = live;
  }
}
