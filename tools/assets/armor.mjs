// قطع الحماية اللي بتتلبّس على الخصم: node tools/assets/armor.mjs  ←  assets/weapons/v2/armor.glb
// متولّدة كلها من معادلات (SDF) بتصميمنا، مفيش أصل خارجي ولا صورة. الشرايط المضيئة والخياطة بترسمها خامة js/viewmodel/armor.js من مكان النقطة.
// المساحات بالمتر، على راجل متوسط، ووشّه ناحية -z و+x يمينه:
//   سترة: الأصل نص المسافة بين مفصلين الكتف (عند ±.17)    خوذة وواقي: الأصل نص الراس عند الودان    كتّافة: الأصل مفصل الكتف، +y لفوق على الدراع و+x لبرّه
// COLOR_0: اللون والظل، وa = الصلابة (0 قماش، .45 معدن مطفي، 1 إزاز)
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { nets, V, smin, ell, cap, box, rgb, sm, mixc } from './body.mjs';

const smax = (a, b, k) => -smin(-a, -b, k), ab = Math.abs, hyp = Math.hypot;
// مسافة لمضلّع في مستوى
function poly(x, y, P) {
  let d = 9, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[i], [bx, by] = P[j], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1))); d = Math.min(d, hyp(wx - ex * t, wy - ey * t)); const a = y >= ay, b = y < by, c = ex * wy > ey * wx; if (a && b && c || !a && !b && !c) s = -s; } return s * d;
}
const mir = P => [...P, ...P.filter(([x]) => x).map(([x, y]) => [-x, y]).reverse()]; // نص الشكل اليمين، والشمال مرايته
const raise = (d, w = .005) => 1 - sm(-w, w * .2, d); // لوح بارز بحافة مشطوفة

// ---------- السترة ----------
const TORSO = [[.075, .062, .058, .012], [.05, .1, .075, .01], [.02, .134, .09, .006], [-.02, .152, .104, .002], [-.09, .166, .12, -.004], [-.18, .166, .124, -.006], [-.3, .154, .116, -.003], [-.42, .151, .115, 0], [-.56, .164, .122, 0]];
function body(p) {
  let i = 1; while (i < TORSO.length - 1 && p.y < TORSO[i][0]) i++; const a = TORSO[i - 1], b = TORSO[i], t = Math.max(0, Math.min(1, (a[0] - p.y) / (a[0] - b[0]))), [, A, B, z] = a.map((x, k) => x + (b[k] - x) * t), x = ab(p.x) / A, w = ab(p.z - z) / B;
  return Math.max(((x ** 2.5 + w ** 2.5) ** .4 - 1) * Math.min(A, B) * .95, p.y - .085);
}
const CH = { // ألوان الدرجات الثلاثة
  1: { cloth: rgb('#a68d64'), web: rgb('#4a3f2e'), plate: rgb('#7d6b4c'), trim: rgb('#5a4d38') },
  2: { cloth: rgb('#4d553b'), web: rgb('#272b20'), plate: rgb('#3d4540'), trim: rgb('#6d7657') },
  3: { cloth: rgb('#26292d'), web: rgb('#15171a'), plate: rgb('#3a3f46'), trim: rgb('#b59f78') },
};
const PLATE = { // ألواح الصدر والضهر والبطن [مضلّع نص الشاشة اليمين، ارتفاع]
  1: { f: [[mir([[.0, -.05], [.088, -.05], [.112, -.085], [.104, -.19], [.07, -.225], [0, -.225]]), .012]], b: [[mir([[0, -.04], [.09, -.04], [.112, -.075], [.108, -.235], [.08, -.262], [0, -.262]]), .01]] },
  2: { f: [[mir([[0, -.052], [.06, -.044], [.104, -.052], [.13, -.092], [.12, -.172], [.066, -.212], [0, -.2]]), .014]], b: [[mir([[0, -.035], [.1, -.035], [.126, -.075], [.12, -.2], [.085, -.25], [0, -.25]]), .014]] },
  3: { f: [[[[.006, -.06], [.055, -.04], [.11, -.046], [.142, -.095], [.13, -.168], [.07, -.206], [.006, -.188]], .02], [mir([[0, -.208], [.06, -.226], [.122, -.196], [.128, -.246], [.07, -.268], [0, -.254]]), .015], [mir([[0, -.27], [.066, -.284], [.126, -.262], [.126, -.306], [.07, -.324], [0, -.314]]), .012], [mir([[0, -.33], [.066, -.34], [.12, -.322], [.112, -.37], [.06, -.386], [0, -.38]]), .009]],
    b: [[mir([[0, -.03], [.108, -.03], [.14, -.08], [.132, -.2], [.09, -.238], [0, -.238]]), .02], [mir([[0, -.256], [.09, -.256], [.118, -.236], [.118, -.3], [.085, -.332], [0, -.332]]), .013]] },
};
const T0 = { 1: .015, 2: .021, 3: .027 }, HEM = { 1: -.345, 2: -.395, 3: -.415 };
function lift(g, p) { let h = 0, hit = 0; const L = p.z < 0 ? PLATE[g].f : PLATE[g].b; for (const [P, k] of L) { const x = g === 3 && L === PLATE[3].f && P === L[0][0] ? ab(p.x) : p.x, r = raise(poly(x, p.y, P), g === 3 ? .013 : .009); if (r * k > h) { h = r * k; hit = r; } } if (g > 1 && ab(p.x) > .1) { const r = raise(Math.max(ab(p.z) - .052, ab(p.y + .255) - (g > 2 ? .075 : .055), -9)); if (r * .011 > h) { h = r * .011; hit = r; } } return [h, hit]; }
const pouches = g => g === 1 ? [[-.052, -.272, .032, .034], [.052, -.272, .032, .034]] : g === 2 ? [[-.085, -.292, .03, .048], [0, -.296, .034, .048], [.085, -.292, .03, .048]] : [];
function vestParts(g) {
  const inner = p => body(p) - .004, t0 = T0[g], front = TORSO[4][2] + t0;
  const shell = p => {
    const z = p.z, x = ab(p.x), [h] = lift(g, p); let d = Math.max((body(p) - t0 - h) * .9, -inner(p));
    d = smax(d, -(hyp(p.x / 1.05, (z - .004) / .95) - (z < 0 ? .072 + sm(.07, 0, p.y) * .004 : .07)), .012);                       // فتحة الرقبة
    if (z < 0) d = smax(d, -Math.max(hyp(p.x, (p.y - .07) * .8) - .088, z + .04), .012);                                              // وفتحتها من قدام
    d = smax(d, -Math.max(hyp((p.y + .055) / 1.2, z) - (g === 1 ? .088 : .08), (g === 3 ? .128 : .118) - x), .01);                  // فتحات الدراعين
    d = smax(d, HEM[g] - p.y - (z < 0 ? (1 - sm(0, .12, x)) * (g === 3 ? .02 : .012) : 0), .008);
    if (g === 1) d = smax(d, Math.min(poly(p.x, p.y, mir([[0, .1], [.052, .1], [.104, .06], [.11, -.04], [.126, -.1], [.124, HEM[1] - .02], [0, HEM[1] - .02]])), Math.max(ab(p.y + .262) - .038, ab(z) - .16)), .01);
    return d;
  };
  const C = CH[g], parts = [[shell, p => { const [, r] = lift(g, p); if (r > .35) return C.plate; return g === 2 && ab(p.y - HEM[2] - .012) < .01 ? C.web : C.cloth; }, p => lift(g, p)[1] * .45]];
  for (const [x, y, w, h] of pouches(g)) parts.push([p => { if (p.z > 0) return 9; const z = -(front + .012) + .022 * (x / .1) ** 2; let d = box(p, [x, y, z], [w, h, .019], .009); return smin(d, box(p, [x, y + h * .55, z - .004], [w + .002, h * .42, .019], .007), .003); }, p => ab(p.y - y - h * .13) < .004 ? C.web : ab(p.x - x) < .006 && p.y > y - h * .2 && p.y < y + h * .5 ? C.web : mixc(C.cloth, C.web, .25), () => .04]);
  // حمّالات الكتف: بطانة عليها إبزيم
  parts.push([p => { const m = { x: ab(p.x), y: p.y, z: p.z }; return Math.max(box(m, [.088, g === 3 ? .088 : .076, .004], [.02, .012, g === 3 ? .052 : .044], .006), -9); }, p => ab(p.z + .012) < .007 ? C.trim : C.web, p => ab(p.z + .012) < .007 ? .45 : 0]);
  if (g > 1) parts.push([p => { // جهاز صغير على الكتف الشمال بهوائي
    if (p.x > -.02) return 9; return Math.min(box(p, [-.098, -.05, -.128 - t0 * .6], [.017, .03, .012], .005), cap(p, [-.108, -.03, -.128 - t0 * .6], [-.112, .06, -.1 - t0 * .4], .0042, .003)); }, () => rgb('#17191b'), () => .3]);
  if (g === 3) {
    parts.push([p => { const R = hyp(p.x / 1.06, (p.z - .006) / .98), r0 = .088 + (p.y - .05) * .14, open = p.z < 0 ? .1 - sm(.03, .075, ab(p.x)) * .062 : -9; let d = Math.max(ab(R - r0) - .0085, p.y - .122, .04 - p.y); if (p.z < 0) d = smax(d, -(hyp(p.x * 1.1, p.z + .1) - .062), .008); return Math.max(d, open > 0 && p.z < -.06 ? p.y - .1 : -9); }, p => p.y > .111 ? C.trim : C.cloth, p => p.y > .111 ? .3 : .05]);
    parts.push([p => { if (p.z > 0) return 9; return Math.max(ab(p.z + .118 + t0 * .75 + sm(-.4, -.54, p.y) * .004 - (p.x / .16) ** 2 * .02) - .009, poly(p.x, p.y, mir([[0, -.39], [.092, -.39], [.084, -.475], [.05, -.522], [0, -.532]]))) ; }, p => raise(poly(p.x, p.y, mir([[0, -.415], [.07, -.415], [.064, -.468], [.04, -.502], [0, -.51]])), .004) > .5 ? C.plate : C.cloth, p => raise(poly(p.x, p.y, mir([[0, -.415], [.07, -.415], [.064, -.468], [.04, -.502], [0, -.51]]))) * .4]);
  }
  // يد السحب ورا الرقبة
  parts.push([p => p.z < .05 ? 9 : Math.min(cap(p, [-.032, -.012, .106 + t0], [.032, -.012, .106 + t0], .0075), cap({ x: ab(p.x), y: p.y, z: p.z }, [.032, -.012, .106 + t0], [.034, -.03, .1 + t0], .0075)), () => C.web, () => 0]);
  // الوش الداخلي اللي الجسم مغطّيه: بيتشال من الموديل
  const hidden = p => p.y < -.015 && p.y > HEM[g] + .012 && ab(inner(p)) < .0035;
  return { parts, hidden, lo: V(-.235, -.56, -.2), size: [.47, .71, .4], far: [[.012, .5], [.03, .3], [.06, .2]] };
}

// ---------- الخوذة ----------
const hcut = z => { const f = .046 + (-.052 - .046) * sm(-.078, -.034, z); return f + (-.078 - f) * sm(.035, .1, z) * .9; };
const HR = [.107, .136, .13], HC = [0, .021, .005];
const dome = (p, k = 0) => ell(p, HC, HR.map(r => r + k));
function helmetParts() {
  const S = rgb('#8b8f86'), D = rgb('#3a3d3a'), K = rgb('#1b1d1f');
  const shell = p => {
    const x = ab(p.x), z = p.z, y = p.y, rim = y - hcut(z); let h = 0;
    h += .0075 * raise(Math.max(x - .021 - sm(.02, .12, y) * .004, .065 - y), .004);                                                // عُرف النص
    h += .006 * (1 - sm(.016, .021, rim));                                                                                            // حافة تقيلة
    h += .0055 * raise(poly(z, y, [[-.07, .078], [.052, .078], [.085, .05], [.07, .02], [-.018, .02], [-.05, .046]]), .004) * sm(.05, .07, x); // لوح الجنب
    let d = dome(p, h); d = smax(d, x * .96 + ab(z) * .16 + y * .12 - .1215, .02);                                                  // جنب مسطّح شوية: شكل زاوي
    d = smin(d, Math.max(box({ x: p.x, y: y - .052 + x * x * 2.2, z: z + .122 - x * x * 3.2 }, [0, 0, 0], [.066, .0055, .022], .005), x - .064), .008); // رفرف قصير
    return smax(Math.max(d, -dome(p, -.0125)), (hcut(z) - y) / hyp(1, (hcut(z + .002) - hcut(z - .002)) / .004), .004); // القسمة على الميل: الحافة الواقفة قدام الودن تطلع ناعمة
  };
  const parts = [
    [shell, p => { const rim = p.y - hcut(p.z); return rim < .017 ? D : ab(p.x) < .022 && p.y > .065 ? D : S; }, p => p.y - hcut(p.z) < .017 ? .2 : .4],
    [p => { const x = ab(p.x), r = hyp((p.y + .03) * .9, p.z - .012), a = Math.max(r - .039, ab(x - .096) - .02) ; let d = smax(r - .0385, ab(x - .096) - .021, .008); d = Math.min(d, smax(r - .022, ab(x - .104) - .019, .005)); return Math.max(d, -a - 1); }, p => hyp((p.y + .03) * .9, p.z - .012) < .0225 ? D : K, () => .35], // سماعات
    [p => { const y = p.y - .098, z = p.z + .112; return Math.min(box({ x: p.x, y, z: z - y * .55 }, [0, 0, 0], [.0165, .019, .0125], .004), box({ x: p.x, y: y + .006, z: z + .006 - y * .55 }, [0, 0, 0], [.009, .006, .0125], .002)); }, () => K, () => .45],          // قاعدة قدام
    [p => { const x = ab(p.x); let d = 9; for (const z of [.018, .05]) d = Math.min(d, smax(hyp(p.y - .104 + (z - .03) * .4, p.z - z) - .0065, ab(x - .086) - .012, .002)); return d; }, () => K, () => .5],
  ];
  return { parts, hidden: p => ab(dome(p, -.0125)) < .0035 && p.y - hcut(p.z) > .02, lo: V(-.145, -.1, -.17), size: [.29, .29, .34], far: [[.01, .45], [.03, .35], [.07, .2]] };
}
// واقي الوش: إزاز غامق بيلف لحد الودن، وتحته واقي فك بفتحات
function faceParts() {
  const K = rgb('#1c1e21'), P = rgb('#5d625c'), G = rgb('#0b0d11');
  const jaw = (p, k) => ell(p, [0, -.048, -.004], [.083 + k, .098 + k, .119 + k]), vis = (p, k) => ell(p, [0, .012, .002], [.097 + k, .125 + k, .122 + k]);
  const glass = p => Math.max(vis(p, 0), -vis(p, -.0065), p.y - .054, -.03 - p.y - sm(.0, .05, ab(p.x)) * .012, p.z + .012);
  const guard = p => { const x = ab(p.x), top = -.034 - sm(0, .05, x) * -.004, v = raise(poly(x, p.y, [[.012, -.052], [.06, -.046], [.056, -.082], [.018, -.098]]), .004); let d = Math.max(jaw(p, .008 + .006 * v), -jaw(p, -.004), p.y - top, -.13 - p.y + sm(.02, .075, x) * .07, p.z + .035); for (const y of [-.058, -.07, -.082]) d = smax(d, -Math.max(ab(p.y - y - (x - .035) * .16) - .003, ab(x - .035) - .017, -jaw(p, .006)), .002); return d; };
  return { parts: [[glass, () => G, () => 1], [guard, p => p.y > -.0385 || p.y < -.12 + sm(.02, .075, ab(p.x)) * .045 ? K : P, () => .4]], hidden: p => ab(vis(p, -.0065)) < .002 && p.y < .045 && p.y > -.025, lo: V(-.12, -.15, -.15), size: [.24, .225, .2], far: [[.01, .4], [.03, .3]] };
}
// ---------- الكتّافة: متماثلة قدام وورا، فنفس الموديل لليمين والشمال ----------
function padParts(g) {
  const C = CH[g], R = g === 3 ? [.092, .105, .095] : [.082, .094, .085], c = [.0, -.03, 0], low = p => (g === 3 ? -.098 : -.1) + ab(p.z) * .28;
  const cup = p => { const r = raise(Math.max(poly(p.z, p.y, [[-.05, .04], [.05, .04], [.066, -.02], [.03, -.078], [-.03, -.078], [-.066, -.02]]), .03 - p.x), .005); const d = ell(p, c, R.map(x => x + .006 * r)); return smax(smax(Math.max(d, -ell(p, c, R.map(x => x - .013))), low(p) - p.y, .004), -.012 - p.x + sm(.02, .08, p.y) * .05, .006); };
  const parts = [[cup, p => raise(poly(p.z, p.y, [[-.05, .04], [.05, .04], [.066, -.02], [.03, -.078], [-.03, -.078], [-.066, -.02]])) > .5 && p.x > .03 ? C.plate : g === 3 ? C.trim : C.web, () => .42]];
  if (g === 3) parts.push([p => { const y0 = -.092, t = (y0 - p.y) / .09, r = .083 - t * .012; let d = Math.max(ab(hyp(p.x * 1.02, p.z) - r) - .0075, p.y - y0 - ab(p.z) * .28, -.182 + ab(p.z) * .35 - p.y, .012 - p.x); return d; }, p => p.y < -.168 + ab(p.z) * .35 ? C.trim : C.plate, () => .42]);
  parts.push([p => Math.max(ab(hyp(p.x * .98, p.z) - .064) - .005, ab(p.y + (g === 3 ? .15 : .112)) - .012), () => C.web, () => 0]); // حزام على الدراع
  return { parts, hidden: () => false, lo: V(-.1, -.21, -.115), size: [.225, .31, .23], far: [[.01, .4], [.03, .3]] };
}

// ---------- التوليد ----------
function mesh({ parts, hidden, lo, size, far }, h) {
  const field = p => { let b = 9, i = 0; for (let k = 0; k < parts.length; k++) { const d = parts[k][0](p); if (d < b) { b = d; i = k; } } return [b, i]; };
  const g = nets(field, (w, p) => { // الحواف البارزة متاكلة شوية وأفتح: بتبيّن شكل القطعة من بعيد
    const r = .007; let c = 0; for (const [x, y, z] of [[r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]]) c += field(V(p.x + x, p.y + y, p.z + z))[0]; c = c / 6 / r; const k = Math.max(0, Math.min(1, (c - .12) * 2.6)) * (parts[w][2](p) > .2 && parts[w][2](p) < .9 ? .2 : .08); return mixc(parts[w][1](p), [.62, .6, .55], k);
  }, lo, size, h, { ao: far, steps: 6 }), n = g.pos.length / 3, hard = new Float32Array(n), p = V(); for (let i = 0; i < n; i++) { p.fromArray(g.pos, i * 3); hard[i] = parts[field(p)[1]][2](p); }
  const idx = []; for (let i = 0; i < g.idx.length; i += 3) { const t = g.idx.slice(i, i + 3); p.set(0, 0, 0); for (const v of t) { p.x += g.pos[v * 3] / 3; p.y += g.pos[v * 3 + 1] / 3; p.z += g.pos[v * 3 + 2] / 3; } if (!hidden(p)) idx.push(...t); }
  return { ...g, hard, idx };
}
function thin(g, tris, err) {
  const n = g.pos.length / 3, at = new Float32Array(n * 7); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { at[i * 7 + k] = g.nrm[i * 3 + k]; at[i * 7 + 3 + k] = g.col[i * 3 + k]; } at[i * 7 + 6] = g.hard[i]; }
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(g.idx), new Float32Array(g.pos), 3, at, 7, [.5, .5, .5, .9, .9, .9, .5], null, tris * 3, err), m = new Map(), o = { p: [], n: [], c: [], i: [] };
  for (const i of idx) { let k = m.get(i); if (k === undefined) { m.set(i, k = m.size); o.p.push(...g.pos.slice(i * 3, i * 3 + 3)); o.n.push(...g.nrm.slice(i * 3, i * 3 + 3)); o.c.push(...g.col.slice(i * 3, i * 3 + 3), g.hard[i]); } o.i.push(k); } return o;
}
const PIECES = { // [القطعة، حجم الخلية، مثلثات القريب، مثلثات المتوسط]
  vest1: [vestParts(1), .0062, 2300, 420], vest2: [vestParts(2), .0062, 2700, 460], vest3: [vestParts(3), .0055, 3500, 560],
  helmet: [helmetParts(), .0046, 2000, 380], face: [faceParts(), .004, 1100, 200], pad2: [padParts(2), .005, 620, 130], pad3: [padParts(3), .005, 820, 170],
};
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), out = path.join(root, 'assets/weapons/v2'); mkdirSync(out, { recursive: true });
const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene('armor'), mat = doc.createMaterial('armor').setRoughnessFactor(.8).setMetallicFactor(0), A = (a, t) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf), log = {};
for (const [id, [parts, h, hi, lo]] of Object.entries(PIECES)) {
  const g = mesh(parts, h); for (const [name, tris, err] of [[id, hi, .02], [id + '_low', lo, .08]]) {
    const o = thin(g, tris, err), c = A(Uint8Array.from(o.c, x => Math.round(Math.max(0, Math.min(1, x)) * 255)), 'VEC4').setNormalized(true);
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(doc.createPrimitive().setMaterial(mat).setIndices(A(new Uint16Array(o.i), 'SCALAR')).setAttribute('POSITION', A(new Float32Array(o.p), 'VEC3')).setAttribute('NORMAL', A(new Float32Array(o.n), 'VEC3')).setAttribute('COLOR_0', c)))); log[name] = o.i.length / 3;
  }
}
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ pattern: /^(POSITION|NORMAL)/, quantizePosition: 12, quantizeNormal: 8 }));
const b = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }).writeBinary(doc); writeFileSync(path.join(out, 'armor.glb'), b);
console.log(JSON.stringify({ kb: +(b.length / 1024).toFixed(1), tris: log }));
if (b.length > 150 * 1024) { console.error('أكبر من 150KB'); process.exit(1); }
