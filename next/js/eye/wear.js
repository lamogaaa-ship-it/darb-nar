// التقاط اللون في اللوبي (EYE_SPRINT 3-د، WHO_PLAN 3.6) ورا EYE2.wear، ومستقل عن EYE2.who. مراجعة Fable (design-review.md) بنود 2 و3 و4 و5 و8.
// حسابات بس، من غير متصفح (نفسه بيشتغل في node: tests/wear/measure.mjs وunit.mjs). أرقام بس: مفيش صورة بتتخزن ولا بتتبعت.
//   judge(s)       اللقطة دي تنفع؟ s = { n: بكسلات اللبس في القصّة, luma, box: صندوق الشخص بكسل الكادر, vw, vh, spin: لفّة الموبايل °/ث, jump: حركة الصندوق من اللقطة اللي فاتت (÷ طوله),
//                  up, low: نصيب «فوق» و«تحت» من بكسلات اللبس (من الهيكل)، others: صناديق الناس التانيين، light: k من lightOf ('dark' | 'back' | 'burnt' | '') }
//                  بيرجّع { ok, why, say }. why: dark | back | burnt | crowd | close | far | shake | still | few. say: جملة مصرية قصيرة
//   swatches(V)    مربعات الكارت: V = نتايج pick (who.js) أو { v, map, quad, foot } (foot: خط الكعبين، اللي تحته جزمة) (quad: رباعي الجذع والفخدين بكسل الكادر لما الماسك مش الكبير).
//                  لكل منطقة («فوق» ثم «تحت») لونين بالكتير، وكل لون = وسيط النص الأفتح من بكسلاته الحقيقية (sRGB من الكاميرا، من غير تعديل). [[r, g, b, w]]
// ليه مش palette.rgb (who.js): الهوية بتجمّع بنوع اللون المنسوب للنور، فالكحلي والسماوي واحد، والضل والحواف بيدخلوا المتوسط.
// هنا: بكسل العرض جيرانه الأربعة لبس والماسك الصغير واثق (الحواف برّه)، والضل (نفس نوع اللون والفاتح متدرّج من غير فجوة) بيتدمج، والقطعة التانية (فجوة في الفاتح) لأ.
export const WEAR = {
  shots: 12,                 // لقطات مقبولة
  few: 1500,                 // أقل بكسلات لبس في القصّة (256×256) للقطة (WHO_PLAN 3.4 lots)
  dark: 30,                  // luma القصّة قبل التفتيح (eye-core lift): تحتها النور ضعيف (WHO.dark). سطر النور الواحد مع (و) لسه بيتفق عليه
  wide: .8, lowMin: .05,     // قريب قوي: أعرض من wide من الكادر، أو «تحت» أقل من lowMin من اللبس (الصدر بس). الراس والرجلين برّه الكادر مقبول (من 1.5م الصدر للركبة كفاية)
  edge: .97,                 // الصندوق تحته ≥ كده من الكادر = لامس تحت
  lowWarn: .2,               // «تحت» أقل من كده = لقطة نص فوقاني (تنبيه على الكارت لو أغلب اللقطات كده، مش رفض)
  far: .3,                   // بعيد: الشخص أقصر من كده من الكادر
  crowd: .1,                 // حد تاني صندوقه بياخد أكتر من كده من صندوق الشخص
  spin: 25, jump: .06,       // الموبايل بيلف °/ث (جيرو) «ثبّت الموبايل»، والصندوق اتنقل من طوله بين لقطتين «خلّيه يقف ثابت». بداية مننا: 25°/ث على 65° و1280 بكسل وتعريض 1/60 ≈ 8 بكسل مسحة
  keep: 6000,                // بعد كده رفض متواصل (مللي) يظهر «كمّل كده»
  core: 200,                 // بكسل العرض: الماسك الصغير ≥ ده (الحافة برّه)
  k: 4, per: 2, show: 4, drop: .08,   // k-means لكل منطقة، ولونين بالكتير لكل منطقة، و4 على الكارت، واللي أقل من drop من الكل بيتشال
  hue: .05, bin: .02, gap: .2, span: .3,   // الدمج: نوع اللون (a/L، b/L) أقرب من hue، والفاتح بينهم متصل (مفيش خانة bin أقل من gap × المتوسط)، وفرق الفاتح ≤ span (أبيض ورمادي غامق مايتدمجوش حتى لو فيه تدرّج بينهم، والرمادي الفاتح بيفصله الوادي في الفاتح)
  same: .03,                 // مربعين من «فوق» و«تحت» أقرب من كده (ΔE OKLab) = مربع واحد (تيشيرت وبنطلون أبيض)
  zone: .03,                 // أكبر لون في كل منطقة بيفضل لو ≥ ده من الكل (رجلين صغيرة في الكادر = البنطلون لسه ليه مربع)، والباقي بـdrop
  card: 'pal',               // مربعات الكارت: 'pal' = palette.rgb بالحرف (wear للرفض والتوجيه بس)، 'wear' = swatches. القياس 23 ديسمبر: ولا بديل من 6 كسب palette في المستقلة (الرجلين 64.7% قصاد 76.5%)
  lite: true, nb: true,      // للقياس: lite = وسيط النص الأفتح (false = وسيط الكل)، nb = بكسل العرض جيرانه الأربعة لبس
  cap: 6000,                 // أقصى بكسلات في الحساب
};
// النور (سطر واحد مع مسار الكاميرا): dark وback وburnt من js/cine/light.js lightOf لما يكون موجود (s.light)، وإلا luma القصّة < dark
export const SAY = { dark: 'المكان ضلمة، ولّع نور', back: 'النور وراه، لفّوا', burnt: 'النور جامد عليه', crowd: 'خلّيه يقف لوحده', close: 'ابعد خطوتين', far: 'قرّب خطوتين', shake: 'ثبّت الموبايل', still: 'خلّيه يقف ثابت', few: 'خلّي لبسه كله باين', none: 'وقّفه قدامك في النص' };
const area = b => Math.max(0, b.x1 - b.x0) * Math.max(0, b.y1 - b.y0), cut = (a, b) => area({ x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) });
export function judge(s, o = WEAR) {
  const b = s?.box, crowd = !!b && (s.others || []).some(q => cut(q, b) > o.crowd * area(b)), tot = (s?.up || 0) + (s?.low || 0);
  // «تحت» قليل = قريب بس لما الصندوق لامس تحت الكادر (الرجلين برّه فعلًا). غير كده البنطلون ممكن يكون مااتشافش لبس (فاتح، أو لون الخلفية): مش رفض (duel@d5d79b0)
  // «خلّي لبسه كله باين» بس لما الصندوق مقطوع عند حافة الكادر (هندسة). لبس قليل والجسم كله جوه = الماسك مش شايف اللبس (فاتح، أصفر، شبه الخلفية): مش ذنب اللاعب، مش رفض
  // feet: الكعبين باينين في الهيكل (who.js grab foot) = الجسم كله جوه، حتى لو صندوق الكاشف لامس الحافة
  const cutOff = !s?.feet && (!b || !s.vw || !s.vh || b.x0 <= (1 - o.edge) * s.vw || b.x1 >= o.edge * s.vw || b.y0 <= (1 - o.edge) * s.vh || b.y1 >= o.edge * s.vh);
  const close = !!b && s.vw && (b.x1 - b.x0) > o.wide * s.vw || tot > 0 && s.low / tot < o.lowMin && !s?.feet && !!b && s.vh && b.y1 >= o.edge * s.vh;
  const why = !s ? 'none' : s.light && SAY[s.light] ? s.light : s.luma >= 0 && s.luma < o.dark ? 'dark' : crowd ? 'crowd' : close ? 'close' : b && s.vh && (b.y1 - b.y0) < o.far * s.vh ? 'far' : s.spin > o.spin ? 'shake' : s.jump > o.jump ? 'still' : !(s.n >= o.few) && cutOff ? 'few' : '';
  return { ok: !why, why, say: why ? SAY[why] : '' };
}

const LIN = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2)), cbrt = Math.cbrt;
const lab = (r, g, b) => { const l = cbrt(.4122 * r + .5363 * g + .0815 * b), m = cbrt(.2119 * r + .6807 * g + .1074 * b), s = cbrt(.0883 * r + .2817 * g + .63 * b); return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s]; };
const rand = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
// بكسلات العرض: { L: [L, a, b] لكل بكسل, C: sRGB, Z: المنطقة }
function pixels(V, o) {
  const L = [], C = [], Z = [];
  for (const it of V) {
    const v = it?.idx ? it : it?.v; if (!v?.idx?.length || !v.w) continue; const w = v.w, s = w.s || 1, map = it.map, quad = it.quad, foot = map ? it.foot : null, has = new Set(), key = (x, y) => x * 512 + y;
    for (let j = 0; j < w.n; j++) has.add(key(w.xy[j * 2], w.xy[j * 2 + 1]));
    for (let i = 0; i < v.idx.length; i++) {
      const j = v.idx[i], x = w.xy[j * 2], y = w.xy[j * 2 + 1];
      if (o.nb && !(has.has(key(x - s, y)) && has.has(key(x + s, y)) && has.has(key(x, y - s)) && has.has(key(x, y + s)))) continue;   // الحافة
      if (w.kind === 'mul' && w.q && w.q[j] < o.core) continue;
      if (foot != null && map.sy + (y + .5) * map.k > foot) continue;   // تحت الكعبين: الجزمة مش لبس الكارت
      if (quad && map && !inPoly(map.sx + (x + .5) * map.k, map.sy + (y + .5) * map.k, quad)) continue;
      const r = w.rgb[j * 3], g = w.rgb[j * 3 + 1], b = w.rgb[j * 3 + 2]; L.push(lab(LIN[r], LIN[g], LIN[b])); C.push([r, g, b]); Z.push(v.Z ? v.Z[i] : 0);
    }
  }
  if (L.length > o.cap) { const step = L.length / o.cap, k = []; for (let q = 0; q < o.cap; q++) k.push(Math.floor(q * step)); return { L: k.map(i => L[i]), C: k.map(i => C[i]), Z: k.map(i => Z[i]) }; }
  return { L, C, Z };
}
// رباعي العرض لما الماسك مش الكبير (light): الكتفين والوسط ولحد 40% من الوسط للركبة (مش الركب: الشورت بيسيب جلد الفخد جوه، مراجعة 0d444cd بند 2).
// P: نقط الهيكل (x, y, s) في القصّة، m: map. أي نقطة من الستة ثقتها ≤ 0.4 = null (اللقطة ماتدخلش المربعات، who.js seal). من غير فلتر لون
// clip: نتيجة pick (who.js) بالبكسلات اللي جوه الرباعي وفوق الكعبين بس (نفس الشكل: F وZ وidx)، لـpalette على light. quad = null = null (اللقطة ماتدخلش)
export function clip(v, map, quad, foot = null) {
  if (!v?.idx?.length || !map || !quad) return null; const w = v.w, K = [];
  for (let i = 0; i < v.idx.length; i++) { const j = v.idx[i], X = map.sx + (w.xy[j * 2] + .5) * map.k, Y = map.sy + (w.xy[j * 2 + 1] + .5) * map.k; if ((foot == null || Y <= foot) && inPoly(X, Y, quad)) K.push(i); }
  if (!K.length) return null; const F = new Float32Array(K.length * 3); K.forEach((i, q) => { F[q * 3] = v.F[i * 3]; F[q * 3 + 1] = v.F[i * 3 + 1]; F[q * 3 + 2] = v.F[i * 3 + 2]; });
  return { ...v, F, Z: Uint8Array.from(K, i => v.Z[i]), idx: Uint32Array.from(K, i => v.idx[i]) };
}
// above: بكسلات pick فوق خط الكعبين بس (الجزمة برّه)، للكبير (mul) اللي مالوش رباعي. foot = null = نفس اللقطة. لو مافضلش حاجة = null
export function above(v, map, foot) {
  if (foot == null || !v?.idx?.length || !map) return v; const w = v.w, K = [];
  for (let i = 0; i < v.idx.length; i++) if (map.sy + (w.xy[v.idx[i] * 2 + 1] + .5) * map.k <= foot) K.push(i);
  if (!K.length) return null; const F = new Float32Array(K.length * 3); K.forEach((i, q) => { F[q * 3] = v.F[i * 3]; F[q * 3 + 1] = v.F[i * 3 + 1]; F[q * 3 + 2] = v.F[i * 3 + 2]; });
  return { ...v, F, Z: Uint8Array.from(K, i => v.Z[i]), idx: Uint32Array.from(K, i => v.idx[i]) };
}
// footOf: خط الكعبين (أعلى كعب من 27 و28، ثقته > 0.4) بكسل الكادر، أو null
// حارس (مراجعة 1ce6d44): كعب أعلى من 60% من صندوق الشخص b (بكسل الكادر)، أو مش تحت ركبة واثقة = نقطة غلط: null (مانقصّش البنطلون)
export function footOf(P, m, b = null) {
  if (![27, 28].every(i => P?.[i]?.s > .4)) return null; const y = m.sy + Math.min(P[27].y, P[28].y) * m.k, K = [25, 26].filter(i => P[i]?.s > .4).map(i => m.sy + P[i].y * m.k);
  if (K.length && y <= Math.max(...K) || b && y < b.y0 + .6 * (b.y1 - b.y0)) return null; return y;
}
export function torsoQuad(P, m, f = .4) {
  const ok = i => P?.[i]?.s > .4; if (![11, 12, 23, 24, 25, 26].every(ok)) return null;
  const at = (i, k = i, t = 0) => [m.sx + (P[i].x + (P[k].x - P[i].x) * t) * m.k, m.sy + (P[i].y + (P[k].y - P[i].y) * t) * m.k];
  return [at(11), at(12), at(24), at(24, 26, f), at(23, 25, f), at(23)];
}
// نوع اللون: a/L وb/L، والرمادي والغامق قوي (نوع اللون ضوضاء) = صفر
const hueOf = p => { const c = Math.hypot(p[1], p[2]); return c < .025 || p[0] < .08 || c / p[0] < .08 ? [0, 0] : [p[1] / p[0], p[2] / p[0]]; };
const med = a => { const q = [...a].sort((x, y) => x - y); return q[q.length >> 1]; };
// V: لقطات. بيرجّع [[r, g, b, w]] لحد show (فوق الأول، وبعده تحت)، أو null
export function swatches(V, o = WEAR) {
  const { L, C, Z } = pixels(V, o), n = L.length; if (n < 30) return null;
  const zones = Z.some(z => z) ? [1, 2] : [0], out = [];
  for (const z of zones) {
    const I = []; for (let i = 0; i < n; i++) if (Z[i] === z || z && !Z[i]) I.push(i); if (I.length < 30) continue;   // من غير منطقة (0) بيتحسب مع الاتنين
    let G = means(I.map(i => L[i]), Math.min(o.k, Math.floor(I.length / 30))).map(g => ({ j: g.map(q => I[q]) }));
    for (let go = true; go && G.length > 1;) {
      go = false; for (const g of G) { g.h = hueOf([med(g.j.map(i => L[i][0])), med(g.j.map(i => L[i][1])), med(g.j.map(i => L[i][2]))]); g.l = med(g.j.map(i => L[i][0])); }
      let best = null; for (let a = 0; a < G.length; a++) for (let b = a + 1; b < G.length; b++) { const d = Math.hypot(G[a].h[0] - G[b].h[0], G[a].h[1] - G[b].h[1]); const e = d + Math.abs(G[a].l - G[b].l); if (d < o.hue && Math.abs(G[a].l - G[b].l) <= o.span && joined(G[a], G[b], L, o) && (!best || e < best.e)) best = { a, b, e }; }
      if (best) { G[best.a].j = G[best.a].j.concat(G[best.b].j); G.splice(best.b, 1); go = true; }
    }
    G.sort((a, b) => b.j.length - a.j.length); out.push(...G.filter((g, i) => g.j.length >= (i ? o.drop : o.zone) * n).slice(0, zones.length > 1 ? o.per : o.show));
  }
  const top = out.slice(0, o.show), sum = top.reduce((s, g) => s + g.j.length, 0) || 1; if (!top.length) return null;
  // لون المربع: وسيط النص الأفتح (الضل بيغمّق الوسيط، والنص المنوّر هو اللون اللي العين بتسمّيه)
  const S = top.map(g => { const J = o.lite ? [...g.j].sort((a, b) => L[a][0] - L[b][0]).slice(g.j.length >> 1) : g.j, c = [med(J.map(i => C[i][0])), med(J.map(i => C[i][1])), med(J.map(i => C[i][2]))]; return { c, k: lab(LIN[c[0]], LIN[c[1]], LIN[c[2]]), n: g.j.length }; });
  for (let a = 0; a < S.length; a++) for (let b = S.length - 1; b > a; b--) if (Math.hypot(S[a].k[0] - S[b].k[0], S[a].k[1] - S[b].k[1], S[a].k[2] - S[b].k[2]) < o.same) { S[a].n += S[b].n; S.splice(b, 1); }
  return S.map(q => [...q.c, Math.round(q.n / sum * 1000) / 1000]);
}
// الفاتح متصل بين لونين: من وسيط الغامق لوسيط الفاتح، مفيش خانة فاضية تقريبًا (ضل = تدرّج، قطعتين = قمّتين وبينهم فجوة)
function joined(A, B, L, o) {
  const lo = Math.min(A.l, B.l), hi = Math.max(A.l, B.l), nb = Math.floor((hi - lo) / o.bin); if (nb < 2) return true; const H = new Array(nb).fill(0);
  for (const i of A.j.concat(B.j)) { const k = Math.floor((L[i][0] - lo) / o.bin); if (k >= 0 && k < nb) H[k]++; }
  const avg = H.reduce((s, v) => s + v, 0) / nb; return H.every(v => v >= o.gap * avg);
}
// k-means++ في OKLab ببذرة ثابتة (نفس اللقطات = نفس المربعات)، 3 محاولات. بيرجّع مجموعات (أرقام جوه P)
function means(P, k) {
  const n = P.length; if (k < 1) return []; const r = rand(11), lb = new Uint8Array(n); let best = null;
  const d2 = (p, c) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
  for (let t = 0; t < 3; t++) {
    const C = [[...P[Math.min(n - 1, Math.floor(r() * n))]]], D = new Float64Array(n).fill(Infinity);
    while (C.length < k) { let s = 0; for (let i = 0; i < n; i++) { D[i] = Math.min(D[i], d2(P[i], C[C.length - 1])); s += D[i]; } let u = r() * s, i = 0; for (; i < n - 1 && (u -= D[i]) > 0; i++); C.push([...P[i]]); }
    let sse = 0;
    for (let it = 0; it < 20; it++) {
      const S = C.map(() => [0, 0, 0, 0]); sse = 0;
      for (let i = 0; i < n; i++) { let b = 0, e = Infinity; for (let c = 0; c < C.length; c++) { const v = d2(P[i], C[c]); if (v < e) { e = v; b = c; } } lb[i] = b; sse += e; const q = S[b]; q[0] += P[i][0]; q[1] += P[i][1]; q[2] += P[i][2]; q[3]++; }
      let mv = 0; for (let c = 0; c < C.length; c++) if (S[c][3]) { const nc = [S[c][0] / S[c][3], S[c][1] / S[c][3], S[c][2] / S[c][3]]; mv += Math.sqrt(d2(nc, C[c])); C[c] = nc; } if (mv < 1e-4) break;
    }
    if (!best || sse < best.sse) best = { sse, lb: lb.slice() };
  }
  const G = Array.from({ length: k }, () => []); for (let i = 0; i < n; i++) G[best.lb[i]].push(i); return G.filter(g => g.length);
}
