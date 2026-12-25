// «القاعة»: خلفيات القوايم، ومكان كل حاجة بتقف جواها. الصورة بتغطي الشاشة (cover) فبتتقص حسب المقاس،
// وعشان كده مكان السلاح والدايرة والقاعدة محسوب من إحداثيات الصورة نفسها، مش من نص الشاشة.
//   spotOf(room, W, H)   الدالة الوحيدة للمكان، من غير DOM (tests/stats.mjs). بترجّع:
//       img {x,y,w,h}    مستطيل الصورة على الشاشة (بكسل CSS)
//       cx, cy           نص السلاح        w, h   أكبر عرض وارتفاع ليه
//       floor            خط الأرض أو سطح القاعدة اللي تحته، وعليه بيتعكس
//       roll             ميل السلاح (الماسورة لفوق، راديان): على 16:9 العرض مايكفّيش، فالميل بيدّيله ارتفاع من غير ما يدخل على الأوضاع
//       ring {x,y,r}     الدايرة المنوّرة (الرئيسية بس)        pod {x,y,a,b}   بيضاوي سطح القاعدة (اختيار السلاح بس)
//   hall.go(room)        الخلفية اللي باينة (بتتزحلق وتتبدّل)، أو null
//   hall.tilt(x, y)      إزاحة خفيفة مع ميل الموبايل
export const IMG = { w: 2560, h: 1182 }, SLACK = 8, ROLL = .17;   // SLACK: هامش برّه الشاشة لحركة الميل. ROLL: أقصى ميل للسلاح (10 درجات)

// at: نقطة في الصورة (0..1). to: مكانها المطلوب على الشاشة (0..1). zoom: قد إيه الصورة أكبر من التغطية بالظبط
const ROOMS = {
  home: { floor: .802, wide: { at: [.62, .80], to: [.628, .80], zoom: 1.05 }, tall: { at: [.62, .80], to: [.5, .55], zoom: 2 } },
  // القاعدة: نص سطحها [.4995, .583]، ونص عرضها ربع الصورة
  lobby: { floor: .68, wide: { at: [.5, .69], to: [.5, .8], zoom: 1.04 }, tall: { at: [.5, .69], to: [.5, .8], zoom: 1.5 } },
  loadout: { floor: .588, pod: [.4995, .5845, .2495, .0375], wide: { at: [.4995, .583], to: [.5, .455], zoom: 1.2 }, low: { at: [.4995, .583], to: [.5, .42], zoom: 1.36 }, tall: { at: [.4995, .583], to: [.5, .42], zoom: 1.7 } },
};
const mid = (x, a, b) => Math.max(a, Math.min(b, x));

export function spotOf(room, W, H) {
  const R = ROOMS[room], tall = H > W, v = tall ? R.tall : (H < 345 || H < 400 && W / H < 1.95) && R.low || R.wide, s = Math.max((W + 2 * SLACK) / IMG.w, (H + 2 * SLACK) / IMG.h) * v.zoom, w = IMG.w * s, h = IMG.h * s;
  const x = mid(v.to[0] * W - v.at[0] * w, W + SLACK - w, -SLACK), y = mid(v.to[1] * H - v.at[1] * h, H + SLACK - h, -SLACK), cx = x + v.at[0] * w, floor = y + R.floor * h;
  const o = { img: { x, y, w, h }, cx, floor, roll: 0, ring: null, pod: null };
  if (room === 'home') {
    // الدايرة واقفة على الأرض دايمًا: على الموبايل بطول الشاشة تقريبًا، وعلى التابلت على قد العرض
    const r = Math.min(floor * .505, (tall ? W * .44 : W * .25)), left = tall ? 0 : (W < 620 ? 200 : mid(W * .27, 206, 262) + 18) + 6;   // آخر زراير الأوضاع (--nav في home.css)
    const gx = tall ? cx : cx + mid((left + W - 10) / 2 - cx, -r * .16, r * .16), near = Math.min(W - gx, gx - left) * 2; o.cx = gx;   // السلاح في نص المساحة الفاضية، قريب من نص الدايرة
    o.ring = { x: cx, y: floor - r * .992, r }; o.w = Math.min(near * .96, r * 3.3); o.h = r * 1.7; if (!tall) o.roll = mid((2.02 - W / H) * 1.2, 0, ROLL); o.cy = o.ring.y + r * (.14 + o.roll * .45);   // أقرب للأرض: انعكاسه تحته باين أكتر ويبان واقف مش طاير
  } else if (R.pod) {
    const [px, py, pa, pb] = R.pod; o.pod = { x: x + px * w, y: y + py * h, a: pa * w, b: pb * h }; const up = tall ? Math.min(floor - 132, W * .62) : floor - 4;
    o.w = Math.min(o.pod.a * 1.7, W * (tall ? .92 : .5)); o.h = tall ? up * .82 : floor - 27; o.cy = tall ? floor - up * .535 : 25 + o.h / 2;   // بالعرض: من تحت الحرف اللي فوق لحد سطح القاعدة، فالسلاح واقف عليها مش طاير فوقها. والموبايل الضيق (667×375) بيستخدم low عشان القاعدة تفضل فوق لوحة الأرقام
  }
  return o;
}

// ---------- الصور ----------
// ملفات عين اللعبة ليها الأولوية: أي صورة بتستنى لحد ما مفيش تنزيل عين شغّال، والقاعات اللي مش باينة بتنزل بعد ما ملفات العين تخلص
// (أو لما اللاعب يفتحها). على الداتا ومن غير لمسة «العب» مابتتنزّلش قبل ما تتفتح
import { eyeFiles } from './eyefiles.js';
const doc = typeof document !== 'undefined', box = doc && document.getElementById('hall'), layers = {}, size = { w: 0, h: 0 };
let on = null, open = false, tx = 0, ty = 0, loads = 0;
function fit() {
  if (!box || size.w === innerWidth && size.h === innerHeight) return; size.w = innerWidth; size.h = innerHeight;
  for (const k in layers) { const { x, y, w, h } = spotOf(k, size.w, size.h).img; Object.assign(layers[k].style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', right: 'auto', bottom: 'auto' }); }
}
// الصورة الكبيرة بعد الكود والسلاح، فمابتاخدش من سرعتهم على النت البطيء. لحد ما توصل: المموّهة اللي جوه الـCSS
async function load(k) {
  const l = layers[k]; if (!l || l.firstChild || l.wait) return; l.wait = true; try { await new Promise(r => setTimeout(r)); while (eyeFiles.busy) await eyeFiles.idle; } finally { l.wait = false; } if (l.firstChild) return; const i = new Image(); i.alt = ''; i.decoding = 'async'; i.fetchPriority = 'low'; i.src = new URL(`../../assets/ui/${k}.webp`, import.meta.url).href; l.append(i);
  loads++; return i.decode().then(() => i.classList.add('in'), () => { i.remove(); setTimeout(load, 8000, k); }).finally(() => { loads--; });
}
export const hall = {
  go(room) { if (!box || on === room) return; on = room; fit(); for (const k in layers) layers[k].classList.toggle('on', k === room); if (room && open) load(room); box.classList.toggle('on', !!room); },
  // السلاح بان (أو ماوصلش): صورة الشاشة المفتوحة تنزل، وبعدها الباقيين
  // على النت البطيء (السلاح ظهر بعد 4 ثواني) صورة الشاشة المفتوحة بتستنى ثانيتين: لو اللاعب لمس «العب» على طول، ملفات العين بتاخد النت لوحدها
  async start() { if (open) return; open = true; if (performance.now() > 4000) await new Promise(r => setTimeout(r, 2000)); if (on) await load(on); await eyeFiles.ready; for (const k in layers) load(k); },
  tilt(x, y) { if (!box) return; const a = mid(x * 22, -SLACK, SLACK), b = mid(y * 22, -SLACK, SLACK); if (Math.abs(a - tx) < .15 && Math.abs(b - ty) < .15) return; tx = a; ty = b; box.style.transform = `translate3d(${a.toFixed(1)}px,${b.toFixed(1)}px,0)`; },
  get busy() { return loads > 0; },   // صورة بتنزل أو بتتفك: مش وقت حكم على السرعة
  get shift() { return { x: tx, y: ty }; },
};
if (box) { for (const l of box.children) layers[l.dataset.room] = l; fit(); addEventListener('resize', fit); }
