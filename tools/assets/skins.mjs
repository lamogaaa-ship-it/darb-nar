// شكل هوية اللعبة على كل سلاح: ألوان، شرط برتقالي، استنسل الاسم، ومسح أي كتابة من الأصل.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { N, load, webp, raster, hsv, blur, maskOf, tint, put, rgb, clamp, flat, stencil } from './paint.mjs';
import { HOT } from './config.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), hot = rgb(HOT), cream = rgb('#e9e2d0');
const BOX = [.39, .2, .55, .52];   // مكان ملصق العلبة الزرقا القديم في خامة صقر، بنرسم فيه الكاتم
const bar = (s, w) => ((s % w) + w) % w < w / 2;

// استنسل الاسم: مستطيل في مساحة السلاح على جنب واحد أو الاتنين. z0 = أوله من ناحية الماسورة، y0 = تحت
const TAG = { // أماكن متقاسة من لقطات الجنب
  kaser: { m: 'rifle', z0: .055, y0: -.005, w: .15 }, dabbour: { m: 'material', z0: -.03, y0: .084, w: .1 }, hoga: { m: 'shotgun', z0: -.21, y0: .018, w: .135 },
  gabbar: { m: 'material', z0: -.08, y0: .078, w: .14 }, ladgha: { m: 'pistol1', z0: -.238, y0: .073, w: .066 }, saqr: { m: 'Rifle', z0: .115, y0: -.015, w: .17 },
};

export const gunSkin = {
  BOX, TAG,
  async open(geo) { const o = {}; for (const [m, L] of Object.entries(geo)) { const t = L[0].mat, occ = !!t.getOcclusionTexture(); o[m] = { base: await load(t.getBaseColorTexture().getImage()), nrm: await load(t.getNormalTexture().getImage()), mr: await load(t.getMetallicRoughnessTexture().getImage()), occ }; } return o; },
  saqrCut(geo, tex, islands) {
    const T = tex.Rifle.base, at = (g, i) => { const w = v => Math.floor((v - Math.floor(v)) * N) % N; return (w(g.uv[i * 2 + 1]) * N + w(g.uv[i * 2])) * 3; };
    const out = {}; let cutZ = -9; const L = geo.Rifle.map(g => islands(g).map(isl => { let blue = 0, z0 = 9, z1 = -9; for (const i of isl) { const p = at(g, i), [h, s, v] = hsv(T[p] / 255, T[p + 1] / 255, T[p + 2] / 255); if (h > 205 && h < 245 && s > .6 && v > .25) blue++; z0 = Math.min(z0, g.pos[i * 3 + 2]); z1 = Math.max(z1, g.pos[i * 3 + 2]); } return { isl, blue: blue / isl.length, z0, z1 }; }));
    for (const x of L.flat()) if (x.blue > .2 && x.z1 - x.z0 > .03) cutZ = Math.max(cutZ, x.z1); // آخر العلبة من ورا، وكل قطعة قدامه (العلبة وقاعدتها) تتشال
    out.Rifle = geo.Rifle.map((g, k) => ({ ...g, idx: L[k].filter(x => (x.z0 + x.z1) / 2 > cutZ + .004 && x.blue < .2).flatMap(x => x.isl) }));
    // الحزام: بني محمر ومتدلّي تحت
    const B = tex.Other.base; out.Other = geo.Other.map(g => { const keep = []; for (const isl of islands(g)) { let red = 0; for (const i of isl) { const p = at(g, i), [h, s, v] = hsv(B[p] / 255, B[p + 1] / 255, B[p + 2] / 255); if ((h < 22 || h > 350) && s > .3 && v > .15) red++; } if (red / isl.length < .5) keep.push(...isl); } return { ...g, idx: keep }; });
    // أي حاجة قدام آخر العلبة (قواعدها) تتشال، والماسورة هي اللي تفضل
    const used = new Set(); let zMin = 9; for (const L of Object.values(out)) for (const g of L) for (const i of g.idx) zMin = Math.min(zMin, g.pos[i * 3 + 2]);
    const f = []; for (const L of Object.values(out)) for (const g of L) for (const i of g.idx) if (g.pos[i * 3 + 2] < zMin + .02) f.push([g.pos[i * 3], g.pos[i * 3 + 1]]);
    const mid = c => (Math.min(...f.map(p => p[c])) + Math.max(...f.map(p => p[c]))) / 2; console.log('صقر: آخر العلبة', cutZ.toFixed(3), 'الماسورة', zMin.toFixed(3), 'نص قطر', ((Math.max(...f.map(p => p[0])) - Math.min(...f.map(p => p[0]))) / 2).toFixed(4));
    return { geo: out, barrel: { x: mid(0), y: mid(1), z: zMin } };
  },
  async paint(tex, tris, names, C, id, { bb, muzzle }) {
    const res = {}, tag = TAG[id], sten = await stencil(path.join(here, 'decals', id + '.png'));
    for (const [m, t] of Object.entries(tex)) {
      const { base, nrm, mr } = t, R = raster(tris[m], names), pid = i => names[R.part[i]] || '', brass = i => C.brass.some(b => pid(i).startsWith(b));
      if (id === 'saqr') scrub(m, base, nrm, mr);
      const wood = C.gabbar ? maskOf(base, (h, s, v, i) => h > 15 && h < 45 && s > .22 && s < .72 && v > .1 && v < .62 && !brass(i), 3) : maskOf(base, (h, s, v, i) => (h < 48 || h > 355) && s > (id === 'saqr' ? .45 : .4) && v > .1 && !brass(i), 4);
      const box = C.box ? maskOf(base, (h, s, v, i) => h > 34 && h < 56 && s > .72 && v > .4 && !brass(i), 5) : null; if (box) for (let i = 0; i < N * N; i++) wood[i] *= 1 - box[i];
      const shell = new Float32Array(N * N); for (let i = 0; i < N * N; i++) if (brass(i)) shell[i] = 1;
      const metal = new Float32Array(N * N); for (let i = 0; i < N * N; i++) metal[i] = clamp(1 - wood[i] - (box ? box[i] : 0) - shell[i]);
      tint(base, metal, C.metal.to, C.metal.k * .85, R.used); tint(base, wood, C.wood.to, C.wood.k, R.used); if (box) tint(base, box, C.box.to, C.box.k, R.used);
      if (m === 'Rifle') can(base, nrm, mr);
      for (let i = 0; i < N * N; i++) {
        const w = wood[i] + (box ? box[i] : 0); if (w > 0) { flat(nrm, i, w * (id === 'saqr' ? .15 : .45)); mr[i * 3 + 1] = mr[i * 3 + 1] * (1 - w) + 148 * w; mr[i * 3 + 2] *= 1 - w; } else mr[i * 3 + 1] = Math.max(mr[i * 3 + 1], 70);
        if (R.part[i] < 0 || shell[i]) continue; const x = R.pos[i * 3], y = R.pos[i * 3 + 1], z = R.pos[i * 3 + 2], nx = R.nrm[i * 3];
        const a = accent(id, pid(i), x, y, z, nx, wood[i], muzzle, bb); if (a) { const l = clamp(.55 + (base[i * 3] + base[i * 3 + 1] + base[i * 3 + 2]) / 765 * .9, .5, 1.15); put(base, i, a[0].map(c => c * l), a[1]); mr[i * 3 + 2] *= 1 - a[1]; mr[i * 3 + 1] = mr[i * 3 + 1] * (1 - a[1]) + 140 * a[1]; }
        if (tag && tag.m === m && Math.abs(nx) > .6) { const s = Math.sign(nx); { const h = tag.w * 160 / 512, u = s < 0 ? (z - tag.z0) / tag.w : 1 - (z - tag.z0) / tag.w, k = sten(u, 1 - (y - tag.y0) / h); if (k > 0) { put(base, i, cream, k * .88); mr[i * 3 + 2] *= 1 - k; mr[i * 3 + 1] = mr[i * 3 + 1] * (1 - k) + 150 * k; } } }
      }
      res[m] = { base: await webp(base, N, N, { q: 80 }), nrm: await webp(nrm, N, N, { q: 80 }), orm: await webp(mr, N, N, { size: 512, q: 78 }), occ: t.occ, raw: { base, mr, occ: t.occ } };
    } return res;
  },
};
// لمسات برتقالي وشرط لكل سلاح. بترجع [لون، شفافية]
function accent(id, part, x, y, z, nx, wood, mz, bb) {
  const d = z - mz[2];
  if (id === 'kaser') { if (d > .058 && d < .07) return [hot, 1]; if (wood > .5 && z > bb.max.z - .085 && z < bb.max.z - .03 && bar(z + y * .8, .022)) return [hot, .95]; }
  if (id === 'dabbour') { if (wood > .5 && bar(z * .9 + y, .03)) return [rgb('#17181a'), .93]; if (d > .05 && d < .06) return [hot, 1]; }
  if (id === 'hoga') { if (d > .05 && d < .066) return [hot, 1]; if (part === 'pump' && wood > .5 && bar(z, 9)) return null; if (part === 'base' && z > -.06 && z < -.048 && y > 0) return [hot, .95]; }
  if (id === 'gabbar') { if (d > .07 && d < .085) return [hot, 1]; if (part === 'lid' && z > -.04 && z < -.03) return [hot, .95]; if (part === 'mag' && y < -.02 && y > -.034) return [cream, .85]; }
  if (id === 'ladgha') { if (d > .03 && d < .037) return [hot, 1]; if (part === 'bolt' && z > .0) return [hot, .8]; }
  return null;
}
function fill(d, b, f = null) { // مستطيل UV بلون متوسط محيطه
  const [x0, y0, x1, y1] = b.map(v => Math.round(v * N)); let s = [0, 0, 0], n = 0; for (let x = x0; x < x1; x++) for (const y of [y0, y1 - 1]) { const i = (y * N + x) * 3; for (let c = 0; c < 3; c++) s[c] += d[i + c]; n++; } s = f || s.map(v => v / n);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * N + x) * 3, g = ((x * 7919 + y * 104729) % 13 - 6) * .6; for (let c = 0; c < 3; c++) d[i + c] = s[c] + (f ? 0 : g); }
}
function scrub(m, base, nrm) {
  const F = [128, 128, 255];
  if (m === 'Rifle') {
    fill(base, [.828, .012, .868, .052]);                                            // رقم سماوي
    for (const b of [[.045, .05, .165, .2], [.255, .745, .372, .89]]) {              // راس حيوان محفور في الخشب
      fill(nrm, b, F); const [x0, y0, x1, y1] = b.map(v => Math.round(v * N)), h = y1 - y0, from = b[1] < .5 ? y1 + 4 : y0 - h - 4;
      for (let y = 0; y < h; y++) for (let x = x0; x < x1; x++) { const k = clamp(Math.min(y, h - y, x - x0, x1 - x) / 14), a = ((y0 + y) * N + x) * 3, c = ((from + y) * N + x) * 3; for (let q = 0; q < 3; q++) base[a + q] = base[a + q] * (1 - k) + base[c + q] * k; }
    }
  } else { fill(base, [.515, .028, .585, .068]); fill(base, [.765, .755, .795, .785]); fill(base, [.685, .855, .71, .885]); } // كتابة المنظار وأسهم العدّادات
  for (let i = 0; i < N * N; i++) { const [h, s, v] = hsv(base[i * 3] / 255, base[i * 3 + 1] / 255, base[i * 3 + 2] / 255); if (s > .85 && v > .7 && (h < 12 || h > 345)) for (let c = 0; c < 3; c++) base[i * 3 + c] = hot[c] * 235; }
}
// رسمة الكاتم: جسم غامق مطفي، طوق برتقالي، وحزوز
function can(base, nrm, mr) {
  const [x0, y0, x1, y1] = BOX.map(v => Math.round(v * N)), P = 10; for (let y = y0 - P; y < y1 + P; y++) for (let x = x0 - P; x < x1 + P; x++) {
    const i = y * N + x, v = clamp((y - y0) / (y1 - y0)), u = (x - x0) / (x1 - x0); let c = rgb('#23272b'), r = 150, me = 70; const g = ((x * 7919 + y * 104729) % 17) / 17; c = c.map(k => k * (.9 + g * .16));
    if (v < .055) { c = rgb('#4a5056'); me = 160; r = 110; } if (v > .205 && v < .255) { c = hot; me = 0; r = 130; } if (v > .74 && v < .76) c = rgb('#101214'); if (v > .96) { c = rgb('#15171a'); r = 190; }
    let ny = 128; const e = v > .3 && v < .68 ? (v - .3) % .038 : 1; if (e < .008) { c = c.map(k => k * .45); ny = 70; } else if (e < .014) ny = 180; if (v > .8 && v < .93 && (u * 10) % 1 > .28 && (u * 10) % 1 < .72) { c = rgb('#0b0c0d'); r = 220; me = 40; }
    for (let k = 0; k < 3; k++) base[i * 3 + k] = c[k] * 255; nrm[i * 3] = 128; nrm[i * 3 + 1] = ny; nrm[i * 3 + 2] = 240; mr[i * 3] = 255; mr[i * 3 + 1] = r; mr[i * 3 + 2] = me;
  }
}
// خامة واحدة للنسخة الخفيفة: لون × ظل، والخامتين جنب بعض لو فيه اتنين
export async function lowSkin(skin, mats) {
  const S = 512, o = new Uint8ClampedArray(S * mats.length * S * 3), W = S * mats.length;
  mats.forEach((m, q) => { const { base, mr, occ } = skin[m].raw; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) for (let c = 0; c < 3; c++) { let s = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const i = ((y * 2 + b) * N + x * 2 + a) * 3; s += base[i + c] * (occ ? .45 + .55 * mr[i] / 255 : 1); } o[(y * W + q * S + x) * 3 + c] = s / 4; } });
  return { base: await webp(o, W, S, { q: 76 }), metal: .3, rough: .55 };
}
// الإيدين: جوانتي غامق، مفاصل وشريط برتقالي، طبقة سودا تحت الكُم، وكُم زيتي
export async function handSkin(raw, tris, HJ, bind) {
  const mt = raw.nodes.find(n => n.getSkin() && n.getMesh()).getMesh().listPrimitives()[0].getMaterial(), base = await load(mt.getBaseColorTexture().getImage()), nrm = await load(mt.getNormalTexture().getImage()), mr = await load(mt.getMetallicRoughnessTexture().getImage()), occ = !!mt.getOcclusionTexture();
  const R = raster(tris.filter(t => t.part.startsWith('R_')), HJ), skin = maskOf(base, (h, s, v) => (h < 45 || h > 350) && (s > .42 && v > .3 || s > .25 && v > .6), 3), olive = maskOf(base, (h, s, v, i) => h > 25 && h < 70 && s > .14 && s <= .45, 6), glove = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) { olive[i] *= 1 - skin[i]; glove[i] = clamp(1 - skin[i] - olive[i]); }
  // لحاف الذراع بيتلوّن ناعم: الجلد في الأصل فيه تفاصيل عروق، بنخفّفها
  tint(base, skin, '#1f2327', .35, R.used); tint(base, olive, '#4b5038', .9, R.used); tint(base, glove, '#2f343a', .9, R.used);
  const w = bind.R_wrist.p, x = bind.R_middle1.p.clone().sub(w), L = x.length(); x.normalize(); const n = bind.R_point1.p.clone().sub(w).cross(bind.R_pink1.p.clone().sub(w)).normalize(), bend = bind.R_middle3.p.clone().sub(bind.R_middle2.p).normalize().sub(bind.R_middle2.p.clone().sub(bind.R_middle1.p).normalize()); if (n.dot(bend) > 0) n.negate(); // n = ناحية ضهر الكف
  const P = x.clone(), K = x.clone();
  for (let i = 0; i < N * N; i++) {
    if (skin[i] > 0) { flat(nrm, i, skin[i] * .6); mr[i * 3 + 1] = mr[i * 3 + 1] * (1 - skin[i]) + 215 * skin[i]; mr[i * 3 + 2] *= 1 - skin[i]; } mr[i * 3 + 2] *= .4;
    if (R.part[i] < 0) continue; P.fromArray(R.pos, i * 3).sub(w); K.fromArray(R.nrm, i * 3); const t = P.dot(x) / L, up = K.dot(n), j = HJ[R.part[i]].slice(2); let a = 0;
    if (glove[i] > .5 && up > .35 && t > .5 && t < .72 && /wrist|1$/.test(j) && !/thumb/.test(j)) a = 1;       // شريطة على ضهر الكف
    if (glove[i] > .5 && up > .55 && /(point|middle|ring|pink)2/.test(j) && P.copy(bind['R_' + j].p).sub(w).dot(x) / L + .02 < t && t < P.dot(x) / L + .13) a = .9;
    if (a) { const l = clamp(.6 + (base[i * 3] + base[i * 3 + 1] + base[i * 3 + 2]) / 150, .7, 1.1); put(base, i, hot.map(c => c * l), a); }
  }
  return { base: await webp(base, N, N, { q: 82 }), nrm: await webp(nrm, N, N, { q: 80 }), orm: await webp(mr, N, N, { size: 512, q: 76 }), occ };
}
