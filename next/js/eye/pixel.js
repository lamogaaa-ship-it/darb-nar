// الحكم بالبكسل (HIT_PLAN 3.1 و3.2): حسابات بس، من غير متصفح ولا موديلات ولا وقت، عشان تتقاس بسهولة (tests/pixel.mjs).
// الترتيب: صندوق شخص ← قصّة على مقاسه ← البكسل اللي تحت العلامة ← الهيكل يقول التفاصيل. الموديلات في models.js، والطابور في sharp.js.
// الإحداثيات كلها ببكسل الكادر، إلا اللي مكتوب «بكسل القصّة». الصندوق: { x0, y0, x1, y1, score }. القصّة (map): { sx, sy, w, h, k, H, vw, vh } زي detect.crop.
// الماسك: Uint8Array مقاسه CW×CW، من 0 لـ255 = احتمال «شخص».
import { CW, focalOf } from '../lens.js';
import { EYE2 } from './flags.js';

import { PIX } from './pix.js'; export { PIX };   // الأرقام في pix.js: cone.js (أول الصفحة) محتاج magnet بس، فمش لازم الحسابات دي تنزل معاه
const RAD = Math.PI / 180, RANK = { head: 3, body: 2, limb: 1 }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const radius = (w, f) => (w?.magnet ?? PIX.magnet) * RAD * f;
// رشّات الطلقة: إزاحة كل واحدة عن العلامة. نفس توزيع detect.pellets
export function rays(w, spread, f, rnd = Math.random) {
  return Array.from({ length: w.pellets || 1 }, () => { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * spread * f; return { x: Math.cos(a) * d, y: Math.sin(a) * d }; });
}
// أكبر من الكادر؟ الزيادة بتطلع برّه من الناحيتين، وCore.paint بيمد الحواف فيها
const square = (cx, cy, s, vw, vh) => ({ sx: clamp(cx - s / 2, Math.min(0, vw - s), Math.max(0, vw - s)), sy: clamp(cy - s / 2, Math.min(0, vh - s), Math.max(0, vh - s)), w: s, h: s, k: s / CW, H: CW, vw, vh });
// القصّات اللي الكاشف بيدوّر فيها، حوالين العلامة، بالترتيب
export const asks = (vw, vh, zoom = 1) => [...PIX.ask.map(a => Math.min(vw, vh, 2 * focalOf(vw, vh) * Math.tan((zoom >= PIX.scope ? a / 2 : a) * RAD / 2))), Math.max(vw, vh)].map(s => square(vw / 2, vh / 2, s, vw, vh));   // والكادر كله في الآخر: القريب قوي بيبان في الأضيق بطن بس
// الصورة مهزوزة قد إيه (0 حادة، 1 خالص): طول المسحة بالبكسل (px) على ماسك قصّة الصندوق ده. الماسك الكبير بيشوف الجسم المهزوز «خلفية» والصغير لأ (tune: 14 بكسل بقّت الكامل 27% والصغير لوحده 64%)
export const smearOf = (b, px) => { if (!px || !b) return 0; const k = Math.max(PIX.min, Math.max(b.x1 - b.x0, b.y1 - b.y0) * PIX.fit) / CW, [lo, hi] = PIX.smear; return clamp((px / k - lo) / (hi - lo), 0, 1); };
// EYE2.zoom: قصّة أصغر حوالين العلامة (k من قصّة الصندوق m)، بنفس شكل bodyCut
export const fineCut = (m, aim, vw, vh, k = PIX.zoom) => square(aim.x, aim.y, Math.max(PIX.min, m.w * k), vw, vh);
// قصّة على مقاس الصندوق، والعلامة جواها. u: الاهتزاز، بيوسّع القصّة فالمسحة تبان أقصر على الماسك
export function bodyCut(b, aim, vw, vh, max = PIX.max, u = 0) {
  const s = clamp(Math.max(b.x1 - b.x0, b.y1 - b.y0) * PIX.fit * (1 + PIX.loose * u), PIX.min, Math.min(max, Math.max(vw, vh))), g = s * PIX.keep;
  return square(clamp((b.x0 + b.x1) / 2, aim.x - g, aim.x + g), clamp((b.y0 + b.y1) / 2, aim.y - g, aim.y + g), s, vw, vh);
}
const inside = (b, x, y, r = 0) => x >= b.x0 - r && x <= b.x1 + r && y >= b.y0 - r && y <= b.y1 + r, area = b => (b.x1 - b.x0) * (b.y1 - b.y0);
// أصغر صندوق فيه أي رشّة (بسماح نصف قطر الطلقة)، أو null = مفيش شخص تحت العلامة
export const pick = (boxes, aim, pts, r) => boxes.filter(b => pts.some(p => inside(b, aim.x + p.x, aim.y + p.y, r))).sort((a, b) => area(a) - area(b))[0] || null;

// أعلى قيمة (0..1) في قرص حوالين نقطة. برّه القصّة = مانعرفش = صفر
export function disc(mask, m, X, Y, r) {
  const x = (X - m.sx) / m.k, y = (Y - m.sy) / m.k, q = Math.max(1.5, r / m.k); let top = 0;
  for (let j = Math.max(0, Math.floor(y - q)); j <= Math.min(CW - 1, y + q); j++) for (let i = Math.max(0, Math.floor(x - q)); i <= Math.min(CW - 1, x + q); i++) if (mask[j * CW + i] > top && Math.hypot(i + .5 - x, j + .5 - y) <= q) top = mask[j * CW + i];
  return top / 255;
}
// الماسك الكبير من حكم قبله (plate.back، لحد SHARP.back أو far). EYE2.stale: الصغير من الكادر الحالي شايف النقطة ومحيطها (PIX.near) فاضيين = الشخص مشي، والقديم ملغي (صفر).
// هدف مالي الكادر (الصندوق >= nearTall من طوله): الصغير بيفوّت حتت كبيرة من الجسم، فالمحيط بيكبر مع عرض الصندوق (nearBox، بسقف nearMax درجة)
// النقطة برّه قصّة الصغير = الصغير مايعرفش، فالقديم زي ما هو. فيه بكسل شخص جنب النقطة = القديم زي ما هو (الصغير بيفوّت الأطراف)
export function older(plate, X, Y, r) {
  const { back: b, map: m, fine: F } = plate; if (EYE2.stale) { const x = (X - m.sx) / m.k, y = (Y - m.sy) / m.k, B = plate.box, wide = B && plate.vh && B.y1 - B.y0 >= PIX.nearTall * plate.vh ? Math.min((B.x1 - B.x0) * PIX.nearBox, triR(plate, PIX.nearMax)) : 0, R = Math.max(r, triR(plate, PIX.near), wide); if (x >= 0 && x < CW && y >= 0 && y < CW && disc(plate.sel, m, X, Y, R) < PIX.no && !(F && disc(F.sel, F.map, X, Y, R) >= PIX.no)) return 0; }
  return disc(b.plate.mul, b.plate.map, X + b.x, Y + b.y, r);
}
// حكم نقطة واحدة. mul = null: الماسك الكبير مش موجود (المستوى الخفيف). pose: هيكل القصّة قال إصابة. deep: قالها من غير سماح، وده شرط «ساتر» (طلقة جنب الجسم بشوية مش ساتر)
// u: الاهتزاز. الكبير بيتسحب ناحية الصغير بالتدريج، من غير عتبة واحدة. z: الضلمة من darkOf، بتطلب دليلين بالتدريج
export const darkOf = (luma, u = 0, h = 1) => luma == null || luma < 0 ? 0 : clamp((PIX.dark[1] - luma) / (PIX.dark[1] - PIX.dark[0]), 0, 1) * (1 - clamp(u, 0, 1)) * clamp((h - PIX.small[0]) / (PIX.small[1] - PIX.small[0]), 0, 1);
export function rule(sel, mul, pose, deep = pose, u = 0, z = 0, pair = EYE2.pair) {   // pair: للصوت التالت بس (يعرف الطريق)، الافتراضي زي الأول
  if (mul !== null && u > 0) mul += (Math.max(mul, sel) - mul) * u;
  if (z > 0 && mul !== null) { const v = rule(sel, mul, pose, deep, 0, 0, pair); return v === 'hit' && !(sel >= PIX.two[0] * z && mul >= PIX.both + (PIX.two[1] - PIX.both) * z) ? 'miss' : v; }   // الضلمة: الكبير بيتخيّل شخص والماسكين بيسيحوا على الحافة
  if (mul === null) return sel >= PIX.lone ? 'hit' : sel < PIX.no && deep ? 'cover' : 'miss';
  if (sel >= PIX.both && mul >= PIX.both || mul >= PIX.lone) return 'hit';   // الكبير متأكد يكفي لوحده: الصغير بيفوّت القريب قوي والقاعد واللي باين منه جزء
  if (sel < PIX.no && mul < PIX.no) return deep ? 'cover' : 'miss';   // الاتنين قالوا خلفية: ساتر، حتى لو الهيكل بيخمّن إن فيه جسم وراه
  if (sel >= PIX.lone && deep && mul >= PIX.never) return 'hit';   // دليلين قويين من تلاتة: الصغير متأكد والهيكل على النقطة نفسها، والكبير مش رافضها خالص
  if (pair && Math.max(sel, mul) >= PIX.pair[0] && Math.min(sel, mul) >= PIX.pair[1]) return 'hit';   // s16: ماسك واحد قوي والتاني مش رافض
  return pose && mul >= PIX.yes ? 'hit' : 'miss';   // الهيكل بيفصل لو الكبير مايل ليه. هيكل على حاجة الكبير شايفها خلفية = تخمين ورا ساتر
}

// المسار (أ) (EYE2.face/hand، parts.js): دليل جزء صغير عند النقطة. parts = { face: [[x0, y0, x1, y1, درجة]], hand: [...] } ببكسل الكادر. بيرجّع { zone, s, by } أو null
// الوش (كشف بس، مفيش تعرّف) = راس. الإيد = limb، وصندوقها أوسع بـhpad عشان الموبايل اللي ماسكه
const EVID = [['face', 'head', 'face', null], ['hand', 'limb', 'hand', 'hpad']];   // [الدليل، المنطقة، مفتاح الحد، مفتاح السماح]: ثابت، والقيم من PIX وقت النداء
export function partAt(parts, X, Y, r) {
  if (!parts) return null; let best = null;
  for (const [by, zone, mk, pk] of EVID) { const L = parts[by]; if (!L) continue; const min = PIX[mk], pad = pk ? PIX[pk] : 0; for (const b of L) {
    const [x0, y0, x1, y1, s] = b, e = Math.max(x1 - x0, y1 - y0) * pad + r, a = (x1 - x0) / 2 + e, c = (y1 - y0) / 2 + e, u = (X - (x0 + x1) / 2) / a, v = (Y - (y0 + y1) / 2) / c;   // الوش بيضاوي جوه صندوقه (أركان الصندوق شعر وخلفية)، والإيد مستطيل بسماح الموبايل
    if (s >= min && (by === 'face' ? u * u + v * v <= 1 : Math.abs(u) <= 1 && Math.abs(v) <= 1) && (!best || s > best.s)) best = { zone, s, by };
  } }
  return best;
}
// الهوية على صندوق مصطنع من وش/إيد (h.o فاضي، P.box.by): whose() بيرجّع unsure في 3+ لوحده (stand بيدّي sig.up = null)، بس التتبّع الحي جوه الصندوق الواسع
// وcolors() (EYE2.who) بيقروا من صندوق تقريبي. فهنا: 3+ لاعبين أو حد مصوَّر «مش بيلعب» (d.bystanders، مسار د) = «مش متأكد مين» من غير ضرر. الدويل = الخصم زي ما هو
// pend (هـ2، ضربة معلّقة لحد ما الاعتقاد يتحسم) بيتقفل هنا كمان: drain بيحسم بـwhoAgain من غير ما يعدّي هنا، فالمعلّق على صندوق مصطنع في 3+ مايتعلّقش أصلًا
// ally كمان: تتبّع حي جوه الصندوق الواسع ممكن يكون حد تاني، و«زميل» على وش خصم رسالة غلط للاعب
export const partWho = (v, P, h, d) => !h?.o && P?.box?.by && (v?.status === 'enemy' || v?.status === 'ally' || !!v?.pend) && (d.roster.length + (d.close?.()?.down.length || 0) >= 2 || d.bystanders?.() > 0) ? { status: 'unsure', why: 'part' } : v;
// الدليل بيقلب «مفيش» لإصابة؟ pmode 0: لوحده. 1: ومعاه ماسك واحد مش رافض خالص، ومش ضلمة (الضلمة لسه بتطلب دليلين من الماسكين)
// الوش محتاج ماسك ≥ fmask (.2، قرار المدير: وش في برواز أو شاشة الماسكين بيشوفوه خلفية في الغالب)، والإيد ≥ never
export const partOk = (sel, mul, z, by = 'hand') => PIX.pmode === 0 || Math.max(sel, mul ?? 0) >= (by === 'face' ? PIX.fmask : PIX.never) && z < PIX.odark;

// الحكم على طلقة كلها.
//   plate: { map, box, boxes, sel, mul, hair, back: { plate, x, y } }. back: ماسك كبير من حكم قبله على طول، وx وy إزاحة النقطة عليه
//   aim: مكان العلامة في كادر الـplate. pts: الرشّات. r: نصف القطر
//   people: [{ o, x, y }] ناس الهيكل (شكل eye-core.shape)، وx وy اللي يتجمع على النقطة عشان تبقى في كادرهم
//   بترجع { hits, zone, p, o, box } أو { cover: true, ... } أو null. p: الرشّة اللي اتحسبت (إزاحتها عن العلامة)، وo: null لو مفيش هيكل للشخص ده
// إصابة ومفيش هيكل على النقطة: تحت نص صندوق طويل، أو على طرفه = دراع أو رجل. غير كده جسم
export function part(b, X, Y) { const w = b.x1 - b.x0, h = b.y1 - b.y0; return h >= w * 1.2 && Y > b.y0 + h * .5 || Math.abs((X - b.x0) / w - .5) > .35 ? 'limb' : 'body'; }
// exp(X, Y): هـ7، فيه لاعب معروف متوقع جنب النقطة دي؟ (who.js expect). من غيرها = القاعدة الأساسية بالحرف
// النقطة (x, y على لوحة الهيكل o) برّه جسمه بقد إيه؟ بأطوال الجذع، سالب = جوه. الكبسولات والراس، ومعاهم اللي الهيكل مابيرسمهوش: الكف بعد الرسغ، القدم، الرقبة، والكتفين والوسط بالعرض. null = مفيش هيكل
// EYE2.sure: حد واقف ورا اللاعب وباين منه حتة جوه صندوقه من غير صندوق ولا هيكل ليه (who.js alien)
export function outside(o, x, y) {
  if (!o?.caps || o.boxed) return null; const p = o.p || [], T = o.torso, ok = i => p[i]?.s > .4, past = (a, b, k) => ({ x: p[b].x + (p[b].x - p[a].x) * k, y: p[b].y + (p[b].y - p[a].y) * k }), C = [...o.caps, [o.sh, o.head, o.head.r * .8]];
  for (const [a, b] of [[13, 15], [14, 16]]) if (ok(a) && ok(b)) C.push([p[b], past(a, b, .4), T * .12]);
  for (const [a, b] of [[25, 27], [26, 28]]) if (ok(a) && ok(b)) C.push([p[b], past(a, b, .15), T * .2]);
  if (p[11] && p[12]) C.push([p[11], p[12], T * .12]); if (p[23] && p[24]) C.push([p[23], p[24], T * .2]);
  let d = Math.hypot(x - o.head.x, (y - o.head.y) * .85) - o.head.r;
  for (const [a, b, r] of C) { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))); d = Math.min(d, Math.hypot(x - a.x - dx * t, y - a.y - dy * t) - r); } return d / T;
}
// هـ7ب (EYE2.part): الصندوق الضعيف محتاج الماسك الصغير ≥ PIX.lowNeed على النقطة. شرط واحد لـjudge وpointAt وhot0 (العلامة ماتوعدش على اللي الحكم هيرفضه)
// الكشّاف منوّر (plate.torch، CAM2.torch بس): النور على حيطة أو حاجة جنب الشخص بيخلّي ماسك واحد يسيح عليها، وأغلبه في قصّة zoom لوحدها. لازم الماسكين يوافقوا، أو الهيكل على النقطة نفسها
export const torchCut = (plate, sel, mul, deep) => !!plate.torch && !deep && mul !== null && Math.min(sel, mul) < PIX.torch;
export const lowCut = (plate, sel) => EYE2.part && !!plate.box?.low && sel < PIX.lowNeed;
export function judge(plate, aim, pts, r, people, zoneAt, exp = null) {
  const hits = [], cover = [], { map, back } = plate; let wait = false;
  for (const p of pts) {
    const X = aim.x + p.x, Y = aim.y + p.y, F = plate.fine, sel = Math.max(disc(plate.sel, map, X, Y, r), F ? disc(F.sel, F.map, X, Y, r) : 0), m0 = plate.mul ? disc(plate.mul, map, X, Y, r) : back ? older(plate, X, Y, r) : null, mul = m0 !== null && F?.mul ? Math.max(m0, disc(F.mul, F.map, X, Y, r)) : m0;   // fine: قصّة EYE2.zoom لو اتعملت
    let b = null, by = null;
    for (const q of people) {
      const m = q.o.m, x = (X + q.x - m.sx) / m.k, y = (Y + q.y - m.sy) / m.k, wide = zoneAt(q.o, x, y, q.o.torso * .03 + r / m.k); if (wide && (!b || q.o.dist < b.o.dist)) { const deep = zoneAt(q.o, x, y); b = { o: q.o, zone: deep || wide, deep: !!deep }; }   // الجزء من النقطة نفسها الأول، والسماح بعده: صدر جنب الراس مايبقاش راس
      const g = q.o.box, e = q.o.torso * .25; if (x > g[0] - e && x < g[2] + e && y > g[1] - e && y < g[3] + e && (!by || q.o.dist < by.dist)) by = q.o;                                       // النقطة جنب هيكله: لبس واسع أو شنطة
    }
    const z = darkOf(plate.luma, plate.u || 0, plate.box && plate.vh ? (plate.box.y1 - plate.box.y0) / plate.vh : 1); let v = rule(sel, mul, !!b, !!b?.deep, plate.u || 0, z); const vR = v;
    if (v === 'miss' && exp && z < PIX.odark && (sel >= PIX.one || mul !== null && mul >= PIX.one) && exp(X, Y)) v = 'hit';   // هـ7: ماسك واحد كفاية لما اللعبة عارفة إن فيه لاعب هنا
    // هـ7ب: الصندوق الضعيف من غير الماسك الصغير على النقطة = miss (قبل التالت، فمابيتسألش). plate.lowLog للعدّ (sharp: stat.lowno)
    if (v === 'hit' && torchCut(plate, sel, mul, b?.deep)) v = 'miss';
    if (v === 'hit' && lowCut(plate, sel)) { v = 'miss'; const L = plate.lowLog ||= { why: 'low:nomask', n: 0 }; L.n++; }
    let soft = null; if (plate.tri !== undefined && v === 'hit') { const tp = triPath(plate, vR, X, Y, r, !!b, !!b?.deep, z, m0, F), g = triGate(plate, tp, X, Y); if (g === 'wait') { wait = true; v = 'miss'; soft = tp; } else v = g; }   // المسار (أ) EYE2.tri
    if (plate.parts && p === pts[0]) plate.parts.near = [+!!b, +!!by, people.length];   // للقياس: fpeople offline (هيكل على النقطة، جنب صندوقه، كام واحد)
    const e = plate.parts ? partAt(plate.parts, X, Y, 0) : null, flip = v === 'miss' && !!e && partOk(sel, mul, z, e.by) && !(people.length && !b && !by) && (!PIX.fpeople || !!(b || by));   /* fpeople: لازم هيكل/تتبع جنب النقطة */ if (flip) v = 'hit';   // المسار (أ): وش أو إيد على النقطة نفسها (من غير سماح الطلقة). الهيكل شايف ناس في القصّة والنقطة مش جنب ولا واحد منهم = الدليل مايقلبش (وش في برواز جنب الخصم)
    if (v === 'miss' && soft === 'pair') { v = 'hit'; soft = 1; } else soft = 0;   // رشّة pair مستنية التالت: بتتحسب لو فيه رشّة دقيقة في نفس الطلقة (زي pp)، وإلا السؤال
    if (v === 'miss') continue;
    const box = pick(plate.boxes || [], { x: X, y: Y }, [{ x: 0, y: 0 }], r) || plate.box; let out = null; if (EYE2.sure && box) { let g = null; for (const q of people) { const O = q.o, m = O.m; if (!O.caps || O.boxed) continue; const cx = m.sx + (O.sh.x + O.hip.x) / 2 * m.k - q.x, cy = m.sy + (O.sh.y + O.hip.y) / 2 * m.k - q.y; if (cx < box.x0 || cx > box.x1 || cy < box.y0 || cy > box.y1) continue; const w = outside(O, (X + q.x - m.sx) / m.k, (Y + q.y - m.sy) / m.k); if (g === null || w < g) g = w; } out = g; }   // أقرب هيكل صاحب الصندوق ده
    (v === 'hit' ? hits : cover).push({ p, X, Y, o: b?.o || by, box, ...out !== null && { out }, ...soft && { soft }, ...flip && { ev: e.by }, zone: b?.zone || (e?.by === 'face' || flip ? e.zone : null) || skin(plate, box, X, Y, r) || part(box, X, Y) });   /* الوش = راس دايمًا، والإيد = limb بس لو هي اللي قلبت الحكم */
  }
  if (!hits.length || wait && hits.every(h => h.soft)) return wait ? { tri: 'ask', hits: 0 } : cover.length ? { cover: true, hits: 0, ...cover[0] } : null;   // tri: إصابة متسامحة مستنية الصوت التالت (sharp بيسأل ويعيد الحكم). إصابة دقيقة في الرشّ = مابنستناش
  // رشّ على أكتر من واحد: اللي أخد أكتر
  const g = new Map(); for (const h of hits) { const k = h.o || h.box; g.set(k, [...(g.get(k) || []), h]); } const L = [...g.values()].sort((a, b) => b.length - a.length)[0], far = h => Math.hypot(h.p.x, h.p.y);
  const top = [...L].sort((a, b) => RANK[b.zone] - RANK[a.zone] || far(a) - far(b))[0]; return { ...top, hits: L.length, zone: pts.length > 1 && top.zone === 'head' && L.length > 2 ? 'body' : top.zone };
}
// «الصوت التالت» (EYE2.tri، المسار أ): أنهي طريق خلّى النقطة إصابة؟ null = دقيقة (الماسكين على قصّة الصندوق من غير pair ولا zoom ولا اللاعب المتوقع). زي pathOf في tools/eye-dl.mjs
export function triPath(plate, vR, X, Y, r, pose, deep, z, m0, F) {
  if (vR !== 'hit') return 'aim'; const s0 = disc(plate.sel, plate.map, X, Y, r), u = plate.u || 0;
  if (rule(s0, m0, pose, deep, u, z, false) === 'hit') return null; return F && rule(s0, m0, pose, deep, u, z, EYE2.pair) !== 'hit' ? 'zoom' : 'pair';
}
// plate.tri: undefined = المفتاح مقفول (النهارده بالحرف). null = مفتوح ولسه ماتسألش (judge: tri ask، pointAt: 'soft'). false = مفيش تالت (light، مش متركّب، مهلة، غلط: plate.triWhy): pair زي النهارده وzoom/aim لأ.
// Uint8Array = خريطة person (DeepLab، CW×CW على نفس map): disc زي الماسكين ≥ PIX.tri.min. plate.triLog = آخر قرار (للقياس: P.ext.tri)
// نصف القطر ثابت PIX.tri.r بالدرجات (مراجعة Fable: القرص الواسع بينزف من الجسم للحلقة، وخلية DeepLab ≈ 1.27°)، مش r بتاع الطلقة: سلاح بـmagnet تاني مايغيّرش التالت
export const triR = (plate, deg = PIX.tri.r) => focalOf(plate.vw || 1280, plate.vh || 720) * Math.tan(deg * RAD);
export function triGate(plate, path, X, Y) {
  if (!path || !PIX.tri.on.includes(path)) return 'hit'; const T = plate.tri; if (T === null) return 'wait'; const L = plate.triLog ||= {};
  if (!T) { const ok = path === 'pair'; Object.assign(L, { path, v: null, why: ok ? null : plate.triWhy || 'tri-off' }); return ok ? 'hit' : 'miss'; }
  const d = disc(T, plate.map, X, Y, triR(plate)), ok = d >= PIX.tri.min; Object.assign(L, { path, v: Math.round(d * 100) / 100, why: ok ? null : 'tri' }); return ok ? 'hit' : 'miss';
}
// نقطة واحدة بنفس قاعدة judge بالحرف (الماسكين والهيكل بسماحه والـpair واللاعب المتوقع): 'hit' أو 'cover' أو null، من غير أي تخصيص.
// لعلامة «هتتحسب» (المسار هـ، WHO 11.3): العلامة والطلقة بنفس الدالة فمايختلفوش. tests/holdrules.mjs بيقارنها بـjudge على نقط كتير
export function pointAt(plate, X, Y, r, people, zoneAt, exp = null) {
  const { map, back } = plate, F = plate.fine, sel = Math.max(disc(plate.sel, map, X, Y, r), F ? disc(F.sel, F.map, X, Y, r) : 0), m0 = plate.mul ? disc(plate.mul, map, X, Y, r) : back ? older(plate, X, Y, r) : null, mul = m0 !== null && F?.mul ? Math.max(m0, disc(F.mul, F.map, X, Y, r)) : m0;
  let bo = null, deep = false;
  for (const q of people) { const m = q.o.m, x = (X + q.x - m.sx) / m.k, y = (Y + q.y - m.sy) / m.k; if ((!bo || q.o.dist < bo.dist) && zoneAt(q.o, x, y, q.o.torso * .03 + r / m.k)) { bo = q.o; deep = !!zoneAt(q.o, x, y); } }
  const z = darkOf(plate.luma, plate.u || 0, plate.box && plate.vh ? (plate.box.y1 - plate.box.y0) / plate.vh : 1); let v = rule(sel, mul, !!bo, deep, plate.u || 0, z), w = false; const vR = v;
  if (v === 'miss' && exp && z < PIX.odark && (sel >= PIX.one || mul !== null && mul >= PIX.one) && exp(X, Y)) v = 'hit';
  if (v === 'hit' && torchCut(plate, sel, mul, deep)) v = 'miss';
  if (v === 'hit' && lowCut(plate, sel)) v = 'miss';   // هـ7ب: زي judge بالحرف (من غير عدّ)
  if (plate.tri !== undefined && v === 'hit') { const g = triGate(plate, triPath(plate, vR, X, Y, r, !!bo, deep, z, m0, F), X, Y); if (g === 'wait') { w = true; v = 'miss'; } else v = g; }
  if (v === 'miss' && plate.parts) { const pe = partAt(plate.parts, X, Y, 0); if (pe && partOk(sel, mul, z, pe.by)) { const near = people.some(q => { const m = q.o.m, x = (X + q.x - m.sx) / m.k, y = (Y + q.y - m.sy) / m.k, g = q.o.box, e = q.o.torso * .25; return x > g[0] - e && x < g[2] + e && y > g[1] - e && y < g[3] + e; }); if (!(people.length && !bo && !near) && (!PIX.fpeople || bo || near)) v = 'hit'; } }   // المسار (أ): نفس سطر judge (near = by هناك)
  return v === 'miss' ? (w ? 'soft' : null) : v;   // 'soft': إصابة متسامحة مستنية الصوت التالت، فالعلامة ماتوعدش (بتوعد على 'hit' بس). tri مقفول = نفس قيم النهارده بالحرف
}
// شعر أو وش من الماسك الكبير، في أول الصندوق من فوق. ده اللي بيلقط الموبايل اللي قدام الوش لما الهيكل يضيع
function skin(plate, box, X, Y, r) {
  if (!box || Y > box.y0 + (box.y1 - box.y0) * PIX.top) return null; const b = plate.back, v = plate.hair ? disc(plate.hair, plate.map, X, Y, r) : b?.plate.hair ? disc(b.plate.hair, b.plate.map, X + b.x, Y + b.y, r) : 0; return v >= PIX.hair ? 'head' : null;
}

// مسافة تقريبية بالمتر من صندوق بس. الجزء الباين من حد مستخبي طوله بيكدب، فالعرض بيحدّه
export function boxDist(b, vw, vh) { const f = focalOf(vw, vh), w = Math.max(1, b.x1 - b.x0), h = Math.max(1, b.y1 - b.y0), whole = b.y0 > 2 && b.y1 < vh - 2 && h / w > 1.8; return Math.max(PIX.close, whole ? PIX.tall * f / h : Math.min(PIX.tall * f / h, PIX.wide * f / w)); }
// شخص من صندوق من غير هيكل، بشكل eye-core.shape عشان الحراسة والهوية يشتغلوا عليه زي ما هم
export function stand(b, m, dist = boxDist(b, m.vw, m.vh)) {
  const x0 = (b.x0 - m.sx) / m.k, x1 = (b.x1 - m.sx) / m.k, y0 = (b.y0 - m.sy) / m.k, y1 = (b.y1 - m.sy) / m.k, torso = focalOf(m.vw, m.vh) * .52 / dist / m.k, x = (x0 + x1) / 2, y = Math.min(y0 + torso * .6, (y0 + y1) / 2);
  return { boxed: true, m, dist, torso, sh: { x, y }, hip: { x, y: Math.min(y + torso, y1) }, box: [x0, y0, x1, y1], head: { x, y: y0, r: 0 }, caps: [], sig: { up: null, mid: null, low: null } };
}

// مستوى الموبايل: 'full' الماسكين والهيكل، 'light' الماسك الصغير والهيكل، 'old' حكم 0.8.  det, sel, mul: جاهزين؟  full, light: زمن الحكم المقاس، أو null
export const level = ({ det, sel, mul, full = null, light = null }) => !det || !sel || light > PIX.slow ? 'old' : mul && !(full > PIX.limit) ? 'full' : 'light';
