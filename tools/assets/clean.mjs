// خامات من غير كتابة:  node tools/assets/clean.mjs [id ...]      (الخام من DN_ASSETS أو ~/Projects/darb-nar-assets، قراءة بس)
// أي حرف أو رقم أو لوجو مرسوم أو محفور بيتشال من كل خامات القطعة مع بعض (لون وتفاصيل ولمعة وظل)، ومكانه بياخد رقعة من نفس السطح جنبه:
// نفس الإزاحة على كل الخامات عشان الخدش يفضل خدش في اللون وفي المعدن، والحدود بتتلحم بمعادلة Poisson فمفيش بقعة ولا حرف مربع.
// الناتج نسخة من كل GLB خام في assets-private/clean (مش في git)، وbuild.mjs وgrenade.mjs بيبنوا منها عن طريق rawOf(). الأصل مابيتلمسش.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url'; import path from 'node:path'; import sharp from 'sharp';
import { SRC, GUNS, RARE, NADE_SRC } from './config.mjs'; import { home } from '../app/apponly.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(home(here), 'clean');
// الأماكن على مقاس 1024، متراجعة بالعين: [x0,y0,x1,y1] مربع، [[x,y]×4] مربع مايل،
// { ink, at:[مربع], grow } الحبر نفسه بس: اللون اللي بيحقق ink(r,g,b) جوه المربع (وجوه الحلقة ring:[x,y,r0,r1] لو موجودة)، وحواليه grow بكسل،
// { along:[مربع] } الرقعة من نفس الصفوف بس (جزء من شريط طويل مقطعه واحد)، { down:[مربع] } من نفس الأعمدة تقريبًا (عروق خشب بالطول)، { stretch:[مربع] } شريط ضيق: كل صف بيتشد بالطول من أوله لآخره
const yellow = (r, g, b) => r - b > 34 && r > 92;
export const TEXT = {
  kaser: {
    Rifle: [[258, 59, 380, 75], { along: [123, 60, 202, 82] }, { along: [808, 136, 845, 159] }, { along: [845, 136, 880, 159] }, { along: [880, 136, 909, 159] }, [113, 852, 149, 981],                        // الموديل والعيار، المصنع، الرقم المسلسل
      [125, 656, 154, 677], [155, 669, 174, 684], [187, 649, 211, 675], [808, 960, 837, 977], [839, 972, 859, 988], [870, 951, 894, 974]], // رموز الأمان والضرب
    Scope: [{ along: [402, 269, 478, 320] }, { along: [327, 269, 402, 320] }, { ink: r => r > 88, at: [632, 268, 764, 292], grow: 2 }, [738, 852, 840, 910], [738, 905, 966, 934], [773, 383, 790, 404], [187, 641, 240, 658], [178, 656, 216, 752], [259, 711, 295, 839], { stretch: [264, 704, 288, 711] }, { stretch: [264, 838, 288, 846] }, { stretch: [236, 638, 244, 662] }, [631, 17, 677, 61]], // ماركة المنظار، القانون، ملصق الليزر، الباركود، تشغيل وقفل، البرغي
    Pmag: [[130, 137, 306, 175], [466, 137, 642, 175]],                                                                  // ماركة الخزنة
  },
  ladgha: {
    Material: [[41, 13, 88, 45], [210, 21, 270, 37], [107, 91, 228, 111], [256, 89, 322, 115], [138, 153, 208, 173], [158, 468, 206, 481], [171, 489, 393, 503], [265, 261, 340, 283], [570, 112, 614, 162], [869, 243, 893, 307], [259, 869, 332, 905], [522, 865, 585, 913], { stretch: [994, 281, 1004, 326] },
      [[41, 358], [128, 392], [118, 417], [32, 382]], [[377, 353], [462, 317], [470, 334], [386, 371]]],                 // الموديل، المصنع، البلد، الشعار، الأرقام، وكلام المسكة
  },
  saqr: {
    Rifle: [{ down: [56, 62, 160, 126] }, { down: [56, 126, 160, 189] }, { down: [264, 834, 371, 897] }, { down: [264, 770, 371, 834] }, { ink: (r, g, b) => b - r > 60, at: [848, 12, 889, 53], grow: 2 }],                                                // راس حيوان محفورة على الجنبين، ورقم سماوي
    Other: [{ ink: r => r > 38, at: [536, 34, 584, 62], grow: 2 }, { ink: r => r > 46, at: [789, 774, 810, 792], grow: 2 }, { ink: r => r > 44, at: [704, 879, 722, 901], grow: 2 }],                                             // رقم المنظار، والسهم والحرف على العدادين
  },
  sahm: { Bullet5_56x45mm_D: [{ ink: r => r < 156, ring: [616, 189, 87, 142], at: [484, 66, 590, 312], grow: 4 }] },                                                // العيار على قاعدة الطلقة
  zelzal: { material_0: [{ stretch: [173.4, 559, 179.6, 593] }, [767, 422, 776, 431], [780, 419, 788, 428], { stretch: [704, 188, 738, 200] }, { stretch: [930, 734, 943, 773] }] },     // رقم المسلسل، وحروف الأمان، وأرقام التنشين
  grenade: { m_m67: [{ ink: yellow, at: [90, 385, 395, 480], grow: 6 }, { ink: yellow, at: [795, 36, 940, 450], grow: 6 }, [300, 494, 402, 568]] },                           // كلام الكورتين الأصفر، وكلام الذراع
};
const FILE = id => id === 'grenade' ? NADE_SRC : (GUNS[id] || RARE[id]).src, stamp = id => createHash('sha1').update(JSON.stringify(TEXT[id], (k, v) => typeof v === 'function' ? String(v) : v)).digest('hex').slice(0, 12);
// منين يتقرا خام السلاح: النسخة النضيفة لو كان عليه كتابة، وغير كده الأصل. ومابيبنيش من نسخة قديمة
export function rawOf(id) {
  const f = path.join(TEXT[id] ? out : SRC, FILE(id)); if (!TEXT[id]) return f;
  if (!existsSync(f) || glb(readFileSync(f)).j.asset.extras?.clean !== stamp(id)) throw new Error(`خامات ${id} النضيفة مش موجودة أو قديمة. شغّل: node tools/assets/clean.mjs ${id}`); return f;
}
function glb(d) { const n = d.readUInt32LE(12); return { j: JSON.parse(d.subarray(20, 20 + n)), bin: d.subarray(28 + n) }; }

// ---------- الرقعة ----------
const inQuad = (Q, x, y) => { let s = 0; for (let i = 0; i < 4; i++) { const [ax, ay] = Q[i], [bx, by] = Q[(i + 1) % 4], c = (bx - ax) * (y - ay) - (by - ay) * (x - ax); if (c) { if (s && Math.sign(c) !== s) return false; s = Math.sign(c); } } return true; };
function holes(spec, W, H, base) { // كل مكان = قايمة بكسلات، والحبر بيتقسم حرف حرف
  const k = W / 1024, L = []; spec = spec.stretch || spec.along || spec.down || spec;
  if (spec.ink) {
    const m = new Uint8Array(W * H), [x0, y0, x1, y1] = spec.at.map(v => Math.round(v * k)), G = Math.round(spec.grow * k); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * W + x; const q = spec.ring && Math.hypot(x / k - spec.ring[0], y / k - spec.ring[1]); if (base.use[i] && (!q || q > spec.ring[2] && q < spec.ring[3]) && spec.ink(base.d[i * base.c], base.d[i * base.c + 1], base.d[i * base.c + 2])) for (let b = -G; b <= G; b++) for (let a = -G; a <= G; a++) if (a * a + b * b <= G * G && x + a >= 0 && y + b >= 0 && x + a < W && y + b < H) m[i + b * W + a] = 1; }
    const R = []; for (let i = 0; i < W * H; i++) if (m[i]) { const q = [i]; m[i] = 0; for (let h = 0; h < q.length; h++) { const x = q[h] % W; for (const [j, ok] of [[q[h] - 1, x > 0], [q[h] + 1, x < W - 1], [q[h] - W, q[h] >= W], [q[h] + W, q[h] < W * (H - 1)]]) if (ok && m[j]) { m[j] = 0; q.push(j); } } R.push(q); } return R;
  }
  const Q = (Array.isArray(spec[0]) ? spec : [[spec[0], spec[1]], [spec[2], spec[1]], [spec[2], spec[3]], [spec[0], spec[3]]]).map(p => p.map(v => v * k)); for (let y = Math.max(1, Math.floor(Math.min(...Q.map(p => p[1])))); y <= Math.min(H - 2, Math.max(...Q.map(p => p[1]))); y++) for (let x = Math.max(1, Math.floor(Math.min(...Q.map(p => p[0])))); x <= Math.min(W - 2, Math.max(...Q.map(p => p[0]))); x++) if (inQuad(Q, x + .01, y + .01)) L.push(y * W + x); return [L];
}
// maps: [{ d, c }] خامات القطعة بنفس المقاس. use = البكسلات اللي عليها موديل، bad = أماكن الكتابة كلها
function stretch(H0, maps, W) {
  const xs = H0.map(i => i % W), ys = H0.map(i => i / W | 0), x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1, y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1, wide = x1 - x0 > y1 - y0;
  for (const m of maps) H0.forEach((i, k) => { const [a, b, t] = wide ? [ys[k] * W + x0, ys[k] * W + x1, (xs[k] - x0) / (x1 - x0)] : [y0 * W + xs[k], y1 * W + xs[k], (ys[k] - y0) / (y1 - y0)], g = (Math.abs(Math.sin(xs[k] * 12.99 + ys[k] * 78.23) * 43758.5) % 1 - .5) * 2; for (let c = 0; c < m.c; c++) m.d[i * m.c + c] = Math.max(0, Math.min(255, Math.round(m.d[a * m.c + c] * (1 - t) + m.d[b * m.c + c] * t + g))); });
  return { key: 'شد', cost: 0 };
}
function patch(H0, maps, W, H, use, bad, along, down) {
  const IN = new Uint8Array(W * H); for (const i of H0) IN[i] = 1; const at = new Map(H0.map((i, k) => [i, k])), out = i => bad[i] || !use[i], ring = [], N4 = [1, -1, W, -W];
  { let edge = H0, seen = new Uint8Array(W * H); for (let s = 0; s < 4; s++) { const nx = []; for (const i of edge) for (const o of N4) { const j = i + o; if (j >= 0 && j < W * H && !IN[j] && !seen[j]) { seen[j] = 1; nx.push(j); } } ring.push(...nx); edge = nx; } } // إطار 4 بكسل حواليه
  const some = (L, n) => L.filter((_, i) => i % Math.max(1, Math.floor(L.length / n)) === 0), RG = some(ring.filter(i => use[i] && !bad[i]), 260), BD = some(H0, 1400), far = H0.filter((_, i) => i % 3 === 0), ch = maps.flatMap(m => Array.from({ length: m.c }, (_, c) => [m.d, m.c, c])), grad = (i, d, n, c) => Math.abs(d[i * n + c] - d[(i + 1) * n + c]) + Math.abs(d[i * n + c] - d[(i + W) * n + c]);
  const stat = ch.map(([d, n, c]) => { let s = 0, q = 0; const G = []; for (const i of RG) { const v = d[i * n + c]; s += v; q += v * v; G.push(grad(i, d, n, c)); } G.sort((a, b) => a - b); const k = RG.length || 1; return { w: 1 / (3 + Math.sqrt(Math.max(0, q / k - s * s / k / k))), g: 2.2 * (G[G.length * .7 | 0] || 0) + 3 }; });
  // المانح: إزاحة. أحسن واحد هو اللي إطاره شبه إطارنا، ومفيش جوّاه حز ولا مسمار ولا كتابة تانية (أي بكسل أخشن من المعتاد حوالينا بيتحاسب)
  const mk = (dx, dy) => i => { const X = i % W + dx, Y = (i / W | 0) + dy; return X < 1 || Y < 1 || X >= W - 1 || Y >= H - 1 ? -1 : Y * W + X; };
  let best = null; const test = (f, len, key) => { for (const i of far) { const j = f(i); if (j < 0 || bad[j] || (use[i] && !use[j])) return; } let cost = len * .0006; for (let k = 0; k < ch.length && (!best || cost < best.cost); k++) { const [d, n, c] = ch[k]; let s = 0, q = 0, m = 0, g = 0; for (const i of RG) { const j = f(i); if (j < 0) continue; const e = d[i * n + c] - d[j * n + c]; s += e; q += e * e; m++; } for (const i of BD) g += Math.max(0, grad(f(i), d, n, c) - stat[k].g) ** 2; const v = Math.max(0, q / m - s * s / m / m); g = Math.sqrt(g / BD.length); cost += (Math.sqrt(v) + Math.abs(s / m) * .35 + g * 3) * stat[k].w / ch.length; } if (!best || cost < best.cost) best = { cost, f, key }; };
  { const S = 3; for (let dy = along ? 0 : -H + 2; dy < (along ? 1 : H); dy += S) for (let dx = down ? -12 : -W + 2; dx < (down ? 13 : W); dx += S) { if (dx * dx + dy * dy < 16) continue; test(mk(dx, dy), Math.hypot(dx, dy), [dx, dy]); } if (best) { const [bx, by] = best.key; for (let dy = along ? 0 : by - 2; dy <= (along ? 0 : by + 2); dy++) for (let dx = bx - 2; dx <= bx + 2; dx++) test(mk(dx, dy), Math.hypot(dx, dy), [dx, dy]); } }
  if (!best) throw new Error('مفيش رقعة مانحة للمكان ' + H0[0] % W + ',' + (H0[0] / W | 0));
  // اللحام: الفرق على الحدود بينتشر جوه ناعم (غشاء)، وفوقه تفاصيل المانح
  const J = H0.map(best.f), nb = H0.map(i => N4.map(o => at.has(i + o) ? at.get(i + o) : -1)); for (const m of maps) for (let c = 0; c < m.c; c++) {
    const bv = H0.map((i, k) => nb[k].reduce((s, q, z) => { if (q >= 0) return s; const p = i + N4[z], r = best.f(p); return s + (r < 0 || out(p) ? 0 : m.d[p * m.c + c] - m.d[r * m.c + c]); }, 0)), u = new Float32Array(H0.length), K = H0.map((i, k) => nb[k].reduce((s, q, z) => s + (q >= 0 || !(out(i + N4[z]) || best.f(i + N4[z]) < 0) ? 1 : 0), 0) || 1);
    for (let t = 0; t < 900; t++) { let e = 0; for (let k = 0; k < u.length; k++) { const n = nb[k], v = (bv[k] + (n[0] >= 0 ? u[n[0]] : 0) + (n[1] >= 0 ? u[n[1]] : 0) + (n[2] >= 0 ? u[n[2]] : 0) + (n[3] >= 0 ? u[n[3]] : 0)) / K[k], dv = (v - u[k]) * 1.88; u[k] += dv; e = Math.max(e, Math.abs(dv)); } if (e < .02) break; }
    const put = H0.map((i, k) => m.d[J[k] * m.c + c] + u[k]); H0.forEach((i, k) => { m.d[i * m.c + c] = Math.max(0, Math.min(255, Math.round(put[k]))); });
  }
  return { key: best.key, cost: best.cost };
}
// البكسلات اللي الموديل بيستخدمها من خامة: من الـUV
function cover(j, bin, mi, W, H) {
  const use = new Uint8Array(W * H), read = a => { const A = j.accessors[a], v = j.bufferViews[A.bufferView], T = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[A.componentType], n = { SCALAR: 1, VEC2: 2 }[A.type], s = v.byteStride || n * T.BYTES_PER_ELEMENT, o = (v.byteOffset || 0) + (A.byteOffset || 0), D = new Float64Array(A.count * n), V = new DataView(bin.buffer, bin.byteOffset), g = { 5121: 'getUint8', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[A.componentType]; for (let i = 0; i < A.count; i++) for (let c = 0; c < n; c++) D[i * n + c] = V[g](o + i * s + c * T.BYTES_PER_ELEMENT, true); return D; };
  for (const m of j.meshes) for (const p of m.primitives) if (p.material === mi) { const U = read(p.attributes.TEXCOORD_0), I = read(p.indices); for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [0, 1, 2].map(q => { const u = U[I[t + q] * 2], v = U[I[t + q] * 2 + 1]; return [(u - Math.floor(u)) * W, (v - Math.floor(v)) * H]; }), d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-9) continue; for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(H - 1, Math.max(a[1], b[1], c[1])); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(W - 1, Math.max(a[0], b[0], c[0])); x++) { const w0 = ((b[1] - c[1]) * (x + .5 - c[0]) + (c[0] - b[0]) * (y + .5 - c[1])) / d, w1 = ((c[1] - a[1]) * (x + .5 - c[0]) + (a[0] - c[0]) * (y + .5 - c[1])) / d; if (w0 > -.02 && w1 > -.02 && w0 + w1 < 1.02) use[y * W + x] = 1; } } }
  return use;
}
async function clean(id) {
  const { j, bin } = glb(readFileSync(path.join(SRC, FILE(id)))), swap = {}; let n = 0, worst = 0;
  for (const [name, specs] of Object.entries(TEXT[id])) {
    const mi = j.materials.findIndex(m => m.name === name), ids = new Set(), walk = (o, k) => { if (!o || typeof o !== 'object') return; if ('index' in o && /texture$/i.test(k)) ids.add(j.textures[o.index].source); else for (const q in o) walk(o[q], q); }; walk(j.materials[mi], ''); const maps = [];
    for (const i of ids) { const v = j.bufferViews[j.images[i].bufferView], o = v.byteOffset || 0, { data, info } = await sharp(bin.subarray(o, o + v.byteLength)).raw().toBuffer({ resolveWithObject: true }); maps.push({ i, d: data, c: info.channels, W: info.width, H: info.height }); }
    const { W, H } = maps[0]; if (maps.some(m => m.W !== W || m.H !== H)) throw new Error(id + '.' + name + ': الخامات مش نفس المقاس'); const use = cover(j, bin, mi, W, H), bt = j.materials[mi].pbrMetallicRoughness?.baseColorTexture || j.materials[mi].extensions.KHR_materials_pbrSpecularGlossiness.diffuseTexture, B = maps.find(m => m.i === j.textures[bt.index].source), first = { d: B.d, c: B.c, use }, L = specs.flatMap(s => holes(s, W, H, first).map(h => [h, s])), bad = new Uint8Array(W * H); for (const [h] of L) for (const i of h) bad[i]++;
    for (const [h, r] of L) { const q = r.stretch ? stretch(h, maps, W) : patch(h, maps, W, H, use, bad, r.along, r.down); n++; for (const i of h) bad[i]--; worst = Math.max(worst, q.cost); console.log('  ', name, `${h[0] % W},${h[0] / W | 0}`.padEnd(9), String(h.length).padStart(6), 'من', String(q.key).padEnd(10), q.cost.toFixed(2)); }
    for (const m of maps) swap[j.images[m.i].bufferView] = [m.i, await sharp(m.d, { raw: { width: W, height: H, channels: m.c } }).png({ compressionLevel: 9 }).toBuffer()];
  }
  // نفس الملف بالظبط، والصور بس هي اللي بتتبدّل
  const parts = []; let at = 0; j.bufferViews.forEach((v, i) => { const s = swap[i], b = s ? s[1] : bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); if (s) j.images[s[0]].mimeType = 'image/png'; v.byteOffset = at; v.byteLength = b.length; parts.push(b, Buffer.alloc(-b.length & 3)); at += b.length + (-b.length & 3); });
  j.buffers = [{ byteLength: at }]; j.asset.extras = { ...j.asset.extras, clean: stamp(id) }; let J = Buffer.from(JSON.stringify(j)); J = Buffer.concat([J, Buffer.alloc(-J.length & 3, 32)]); const head = Buffer.alloc(20), bh = Buffer.alloc(8); head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + J.length + at, 8); head.writeUInt32LE(J.length, 12); head.write('JSON', 16); bh.writeUInt32LE(at); bh.write('BIN\0', 4);
  const f = path.join(out, FILE(id)); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, Buffer.concat([head, J, bh, ...parts])); console.log(id, n, 'مكان، أسوأ تطابق', worst.toFixed(2), f);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) for (const id of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(TEXT)) await clean(id);
