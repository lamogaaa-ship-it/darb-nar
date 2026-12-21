// الحكم بالبكسل (HIT_PLAN 3.1 و3.2): حسابات بس، من غير متصفح ولا موديلات ولا وقت، عشان تتقاس بسهولة (tests/pixel.mjs).
// الترتيب: صندوق شخص ← قصّة على مقاسه ← البكسل اللي تحت العلامة ← الهيكل يقول التفاصيل. الموديلات في models.js، والطابور في sharp.js.
// الإحداثيات كلها ببكسل الكادر، إلا اللي مكتوب «بكسل القصّة». الصندوق: { x0, y0, x1, y1, score }. القصّة (map): { sx, sy, w, h, k, H, vw, vh } زي detect.crop.
// الماسك: Uint8Array مقاسه CW×CW، من 0 لـ255 = احتمال «شخص».
import { CW, focalOf } from '../lens.js';

// الأرقام بداية من التجربة (HIT_PLAN 2). التظبيط على tune بس
export const PIX = {
  magnet: .25,                        // نصف قطر الطلقة بالدرجات، لو السلاح مالوش magnet. 0.45 كانت بتحسب العفش اللازق والرشّة اللي جنب الجسم (tune)
  ask: [36, 18], scope: 2.5,          // زاوية قصّة الكاشف ثم الأضيق. من تقريب scope وفوق كل زاوية بتبقى نصها
  fit: 1.25, min: 96, max: Infinity, keep: .4,   // قصّة الشخص: كام مرة قد الصندوق، وحدودها (max فوق أكبر ضلع في الكادر = الصندوق كله دايمًا)، والعلامة ماتبعدش عن نصها أكتر من keep من الضلع
  yes: .5, both: .7, no: .2, lone: .9, never: .1,          // الماسكين: شخص، وخلفية. lone: حد الماسك الصغير لوحده (المستوى الخفيف)
  hair: .5, top: 1 / 3,               // راس من غير هيكل: شعر أو وش عند النقطة، وفي الجزء ده الفوقاني من الصندوق
  tall: 1.7, wide: .5, close: .5,     // مسافة تقريبية من الصندوق: طول واقف، عرض كتاف، وأقل مسافة بالمتر
  expo: 33, smear: [3, 10], loose: .6, // الاهتزاز: زمن تعريض الكادر (مللي، تقريبي)، وطول المسحة على الماسك (بكسل) اللي بيبدأ عنده الكبير يتسحب ناحية الصغير ويخلص، والقصّة بتوسع لحد 60% زيادة
  dark: [40, 80], two: [.9, .9], small: [.25, .42],   // الضلمة (البند 2): luma القصّة قبل التفتيح من dark[1] (نور، z صفر) لـdark[0] (ضلمة، واحد). الإصابة محتاجة دليلين: الصغير ≥ two[0]·z والكبير ≥ .7 + (two[1] − .7)·z
                                      // z بتقل مع الاهتزاز (×(1−u)) ومع الشخص الصغير البعيد: صفر لما الصندوق أقصر من small[0] من الكادر، وكاملة من small[1]. اتظبط على tune (المنحنى في التقرير)
  fall: { luma: 55, move: .2, blur: 12, box: true },   // الرجوع لـ0.8 بالظبط وقت الضغط (sharp.js fire): ضلمة الكادر luma ≤ fall.luma، أو الهدف تحت العلامة أسرع من fall.move (عرض كادر في الثانية، من التتبع)، أو مسحة الجيرو ≥ fall.blur بكسل، أو (box) مفيش صندوق تحت العلامة. العتبات من تسجيلات tune (tnf): أي عتبة أوسع سابت حالة أوحش من 0.8
  limit: 150, slow: 400,              // زمن الحكم (مللي): فوق limit المستوى الكامل بيبقى خفيف، وفوق slow الخفيف بيبقى حكم 0.8
};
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
// حكم نقطة واحدة. mul = null: الماسك الكبير مش موجود (المستوى الخفيف). pose: هيكل القصّة قال إصابة. deep: قالها من غير سماح، وده شرط «ساتر» (طلقة جنب الجسم بشوية مش ساتر)
// u: الاهتزاز. الكبير بيتسحب ناحية الصغير بالتدريج، من غير عتبة واحدة. z: الضلمة من darkOf، بتطلب دليلين بالتدريج
export const darkOf = (luma, u = 0, h = 1) => luma == null || luma < 0 ? 0 : clamp((PIX.dark[1] - luma) / (PIX.dark[1] - PIX.dark[0]), 0, 1) * (1 - clamp(u, 0, 1)) * clamp((h - PIX.small[0]) / (PIX.small[1] - PIX.small[0]), 0, 1);
export function rule(sel, mul, pose, deep = pose, u = 0, z = 0) {
  if (mul !== null && u > 0) mul += (Math.max(mul, sel) - mul) * u;
  if (z > 0 && mul !== null) { const v = rule(sel, mul, pose, deep); return v === 'hit' && !(sel >= PIX.two[0] * z && mul >= PIX.both + (PIX.two[1] - PIX.both) * z) ? 'miss' : v; }   // الضلمة: الكبير بيتخيّل شخص والماسكين بيسيحوا على الحافة
  if (mul === null) return sel >= PIX.lone ? 'hit' : sel < PIX.no && deep ? 'cover' : 'miss';
  if (sel >= PIX.both && mul >= PIX.both || mul >= PIX.lone) return 'hit';   // الكبير متأكد يكفي لوحده: الصغير بيفوّت القريب قوي والقاعد واللي باين منه جزء
  if (sel < PIX.no && mul < PIX.no) return deep ? 'cover' : 'miss';   // الاتنين قالوا خلفية: ساتر، حتى لو الهيكل بيخمّن إن فيه جسم وراه
  if (sel >= PIX.lone && deep && mul >= PIX.never) return 'hit';   // دليلين قويين من تلاتة: الصغير متأكد والهيكل على النقطة نفسها، والكبير مش رافضها خالص
  return pose && mul >= PIX.yes ? 'hit' : 'miss';   // الهيكل بيفصل لو الكبير مايل ليه. هيكل على حاجة الكبير شايفها خلفية = تخمين ورا ساتر
}

// الحكم على طلقة كلها.
//   plate: { map, box, boxes, sel, mul, hair, back: { plate, x, y } }. back: ماسك كبير من حكم قبله على طول، وx وy إزاحة النقطة عليه
//   aim: مكان العلامة في كادر الـplate. pts: الرشّات. r: نصف القطر
//   people: [{ o, x, y }] ناس الهيكل (شكل eye-core.shape)، وx وy اللي يتجمع على النقطة عشان تبقى في كادرهم
//   بترجع { hits, zone, p, o, box } أو { cover: true, ... } أو null. p: الرشّة اللي اتحسبت (إزاحتها عن العلامة)، وo: null لو مفيش هيكل للشخص ده
// إصابة ومفيش هيكل على النقطة: تحت نص صندوق طويل، أو على طرفه = دراع أو رجل. غير كده جسم
export function part(b, X, Y) { const w = b.x1 - b.x0, h = b.y1 - b.y0; return h >= w * 1.2 && Y > b.y0 + h * .5 || Math.abs((X - b.x0) / w - .5) > .35 ? 'limb' : 'body'; }
export function judge(plate, aim, pts, r, people, zoneAt) {
  const hits = [], cover = [], { map, back } = plate;
  for (const p of pts) {
    const X = aim.x + p.x, Y = aim.y + p.y, sel = disc(plate.sel, map, X, Y, r), mul = plate.mul ? disc(plate.mul, map, X, Y, r) : back ? disc(back.plate.mul, back.plate.map, X + back.x, Y + back.y, r) : null;
    let b = null, by = null;
    for (const q of people) {
      const m = q.o.m, x = (X + q.x - m.sx) / m.k, y = (Y + q.y - m.sy) / m.k, wide = zoneAt(q.o, x, y, q.o.torso * .03 + r / m.k); if (wide && (!b || q.o.dist < b.o.dist)) { const deep = zoneAt(q.o, x, y); b = { o: q.o, zone: deep || wide, deep: !!deep }; }   // الجزء من النقطة نفسها الأول، والسماح بعده: صدر جنب الراس مايبقاش راس
      const g = q.o.box, e = q.o.torso * .25; if (x > g[0] - e && x < g[2] + e && y > g[1] - e && y < g[3] + e && (!by || q.o.dist < by.dist)) by = q.o;                                       // النقطة جنب هيكله: لبس واسع أو شنطة
    }
    const v = rule(sel, mul, !!b, !!b?.deep, plate.u || 0, darkOf(plate.luma, plate.u || 0, plate.box && plate.vh ? (plate.box.y1 - plate.box.y0) / plate.vh : 1)); if (v === 'miss') continue;
    const box = pick(plate.boxes || [], { x: X, y: Y }, [{ x: 0, y: 0 }], r) || plate.box; (v === 'hit' ? hits : cover).push({ p, o: b?.o || by, box, zone: b?.zone || skin(plate, box, X, Y, r) || part(box, X, Y) });
  }
  if (!hits.length) return cover.length ? { cover: true, hits: 0, ...cover[0] } : null;
  // رشّ على أكتر من واحد: اللي أخد أكتر
  const g = new Map(); for (const h of hits) { const k = h.o || h.box; g.set(k, [...(g.get(k) || []), h]); } const L = [...g.values()].sort((a, b) => b.length - a.length)[0], far = h => Math.hypot(h.p.x, h.p.y);
  const top = [...L].sort((a, b) => RANK[b.zone] - RANK[a.zone] || far(a) - far(b))[0]; return { ...top, hits: L.length, zone: pts.length > 1 && top.zone === 'head' && L.length > 2 ? 'body' : top.zone };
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
