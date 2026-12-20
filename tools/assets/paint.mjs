// الخامات: خريطة مكان لكل بكسل (من الـUV)، إعادة تلوين حسب نوع السطح، وتفاصيل هوية اللعبة.
import sharp from 'sharp';
export const N = 1024;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const load = async (img, n = N) => new Uint8ClampedArray((await sharp(Buffer.from(img)).removeAlpha().toColourspace('srgb').resize(n, n).raw().toBuffer()));
export const webp = (d, w = N, h = N, o = {}) => sharp(Buffer.from(d.buffer, d.byteOffset, d.byteLength), { raw: { width: w, height: h, channels: 3 } }).resize(o.size || w, o.size ? Math.round(o.size * h / w) : h, { kernel: 'lanczos3' }).webp({ quality: o.q || 82, effort: 6, smartSubsample: true }).toBuffer();

// tris: [{ p:[3×xyz], uv:[3×uv], part }] ← map.pos (xyz), map.n (ناظم), map.part (-1 فاضي)
export function raster(tris, parts) {
  const pos = new Float32Array(N * N * 3), nrm = new Float32Array(N * N * 3), part = new Int16Array(N * N).fill(-1);
  for (const t of tris) {
    const [a, b, c] = t.uv.map(([u, v]) => [(u - Math.floor(u)) * N, (v - Math.floor(v)) * N]), d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-9) continue;
    const e1 = [0, 1, 2].map(i => t.p[1][i] - t.p[0][i]), e2 = [0, 1, 2].map(i => t.p[2][i] - t.p[0][i]), n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...n) || 1, id = parts.indexOf(t.part);
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]) - 1)), x1 = Math.min(N - 1, Math.ceil(Math.max(a[0], b[0], c[0]) + 1)), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]) - 1)), y1 = Math.min(N - 1, Math.ceil(Math.max(a[1], b[1], c[1]) + 1));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const w0 = ((b[1] - c[1]) * (x + .5 - c[0]) + (c[0] - b[0]) * (y + .5 - c[1])) / d, w1 = ((c[1] - a[1]) * (x + .5 - c[0]) + (a[0] - c[0]) * (y + .5 - c[1])) / d, w2 = 1 - w0 - w1; if (w0 < -.02 || w1 < -.02 || w2 < -.02) continue;
      const i = y * N + x; part[i] = id; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = w0 * t.p[0][k] + w1 * t.p[1][k] + w2 * t.p[2][k]; nrm[i * 3 + k] = n[k] / l; }
    }
  }
  // نمدّ الأطراف 6 بكسل عشان الـmipmaps ماتسحبش لون غلط
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1]]; const used = Uint8Array.from(part, v => v >= 0);
  for (let s = 0; s < 6; s++) { const add = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (part[i] >= 0) continue; for (const [dx, dy] of D) { const X = x + dx, Y = y + dy, j = Y * N + X; if (X >= 0 && Y >= 0 && X < N && Y < N && part[j] >= 0) { add.push(i, j); break; } } } for (let k = 0; k < add.length; k += 2) { const i = add[k], j = add[k + 1]; part[i] = part[j]; for (let q = 0; q < 3; q++) { pos[i * 3 + q] = pos[j * 3 + q]; nrm[i * 3 + q] = nrm[j * 3 + q]; } } }
  return { pos, nrm, part, used, parts };
}
export const hsv = (r, g, b) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; let h = 0; if (d) h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, M ? d / M : 0, M]; };
export function blur(m, r) { // صندوق منفصل على محورين
  const o = new Float32Array(N * N), t = new Float32Array(N * N), k = 2 * r + 1;
  for (let y = 0; y < N; y++) { let s = 0; for (let x = -r; x <= r; x++) s += m[y * N + cl(x, 0, N - 1)]; for (let x = 0; x < N; x++) { t[y * N + x] = s / k; s += m[y * N + Math.min(N - 1, x + r + 1)] - m[y * N + Math.max(0, x - r)]; } }
  for (let x = 0; x < N; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[cl(y, 0, N - 1) * N + x]; for (let y = 0; y < N; y++) { o[y * N + x] = s / k; s += t[Math.min(N - 1, y + r + 1) * N + x] - t[Math.max(0, y - r) * N + x]; } }
  return o;
}
export const maskOf = (base, f, r = 3) => { const m = new Float32Array(N * N); for (let i = 0; i < N * N; i++) m[i] = f(...hsv(base[i * 3] / 255, base[i * 3 + 1] / 255, base[i * 3 + 2] / 255), i) ? 1 : 0; const b = blur(m, r); for (let i = 0; i < N * N; i++) b[i] = cl((b[i] - .35) / .3); return b; };
const lum = (d, i) => (.3 * d[i * 3] + .59 * d[i * 3 + 1] + .11 * d[i * 3 + 2]) / 255;
// نلوّن سطح كامل بلون جديد ونسيب الخدوش والظل: to لون، k قد إيه نسيب من التباين
export function tint(base, mask, to, k = 1, use = null) {
  const T = hex(to); let s = 0, n = 0; for (let i = 0; i < N * N; i++) if (mask[i] > .5 && (!use || use[i])) { s += lum(base, i); n++; } const mean = s / (n || 1) || .2;
  for (let i = 0; i < N * N; i++) if (mask[i] > 0) { const l = cl(1 + (lum(base, i) / mean - 1) * k, .12, 2.6); for (let c = 0; c < 3; c++) base[i * 3 + c] = base[i * 3 + c] * (1 - mask[i]) + 255 * cl(T[c] * l) * mask[i]; }
  return mean;
}
export function put(d, i, col, a) { for (let c = 0; c < 3; c++) d[i * 3 + c] = d[i * 3 + c] * (1 - a) + col[c] * 255 * a; }
export const rgb = hex, clamp = cl, lumOf = lum;
export const flat = (nrm, i, k) => { nrm[i * 3] += (128 - nrm[i * 3]) * k; nrm[i * 3 + 1] += (128 - nrm[i * 3 + 1]) * k; nrm[i * 3 + 2] += (255 - nrm[i * 3 + 2]) * k; };
export async function stencil(file) { const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return (u, v) => { if (u < 0 || v < 0 || u >= 1 || v >= 1) return 0; return data[(Math.floor(v * info.height) * info.width + Math.floor(u * info.width)) * 4 + 3] / 255; }; }
