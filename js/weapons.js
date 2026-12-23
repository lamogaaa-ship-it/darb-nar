// أسلحة «ضرب نار»: كل الأرقام هنا، أي تعديل توازن يبقى من الملف ده بس.
// name = اسم الموديل الحقيقي اللي الشكل معمول عليه، من غير اسم الشركة المصنّعة. المصدر ودرجة الثقة في docs/NAMES.md. الـid ثابت (البروتوكول والحفظ).
// len = طول السلاح على الشاشة، paint = ألوان أجزاء الموديل بالترتيب.
// grip/hold/magAt = مسكة إيد الزناد والإيد الساندة ومكان الخزنة، مقاسة من الموديل (الشرح في hands.js). شكل بس، مالهاش دعوة بالتوازن.
export const WEAPONS = [
  { id: 'kaser', name: 'ACR', kind: 'بندقية هجومية', dmg: 18, rpm: 600, auto: true, mag: 30, reload: 1.9, reloadFull: 2.4, spread: .010, range: 22, zoom: 1.6, kick: .9, len: .78,
    cls: 'هجومية', fall: [12, 30, .56], zone: { head: 1.8, limb: .75 }, shieldK: 1, adsMs: 240, drawMs: 420, bloom: { add: .25, max: 2, back: 5 }, sway: 1, reserve: 120,
    paint: ['#c9a46a', '#2b2f33', '#17191c'], snd: { body: 170, crack: 2600, len: .16, boom: .75 },
    grip: { p: [-.01, .011], t: 22, hw: .013, hd: .038, s: 1.28, k: 95, w: [.04, -.03, .115], e: [.16, -.36, .6], tr: [.05, -.082], th: [15, .1] },
    hold: { p: [.058, -.421], t: 0, hw: .025, hd: .026, s: 1.15, k: 106, w: [-.055, .02, -.33], e: [-.26, -.36, .3], th: [15, .1] }, magAt: [0, -.04, .136] },
  { id: 'dabbour', name: 'SMG', kind: 'رشاش خفيف', dmg: 14, rpm: 850, auto: true, mag: 32, reload: 1.6, reloadFull: 2.1, spread: .020, range: 11, zoom: 1.4, kick: .55, len: .6,
    cls: 'رشاش خفيف', fall: [5, 14, .36], zone: { head: 1.6, limb: .8 }, shieldK: 1, adsMs: 170, drawMs: 300, bloom: { add: .17, max: 2.4, back: 6 }, sway: .7, reserve: 160,
    paint: ['#1b1d20', '#1b1d20', '#e2b21b', '#33373b'], snd: { body: 230, crack: 3400, len: .1, boom: .45 },
    grip: { p: [-.015, .007], t: 20, hw: .015, hd: .022, s: 1, k: 95, w: [.025, -.035, .085], e: [.14, -.36, .55], tr: [.022, -.056], th: [15, .1] },
    hold: { p: [.09, -.22], t: 90, hw: .024, hd: .033, s: 1, k: 200, w: [-.07, .02, -.15], e: [-.26, -.36, .4], th: [108, .1], tu: -.016 }, magAt: [0, -.09, -.125] },
  { id: 'hoga', name: 'Pump Shotgun', kind: 'شوتجن', dmg: 11, pellets: 8, rpm: 75, auto: false, mag: 6, reload: 2.4, reloadFull: 2.6, spread: .060, range: 6, zoom: 1.25, kick: 2.2, len: .95,
    cls: 'شوتجن', fall: [6, 14, .3], zone: { head: 1.4, limb: .8 }, shieldK: 1, adsMs: 230, drawMs: 450, bloom: { add: .6, max: 1.2, back: 4 }, sway: 1, reserve: 24,
    paint: ['#1c1e20', '#4b5055', '#8a3b1c', '#a5522a'], snd: { body: 105, crack: 1700, len: .34, boom: 1.25 },
    grip: { p: [-.01, -.01], t: 55, hw: .014, hd: .027, s: .95, k: 95, w: [.035, -.02, .09], e: [.16, -.36, .55], tr: [-.03, -.07], th: [15, .1] },
    hold: { p: [.011, -.345], t: 90, hw: .019, hd: .034, s: 1, k: 200, w: [-.07, -.06, -.28], e: [-.28, -.42, .3], th: [108, .1], tu: -.016 }, magAt: [0, -.04, -.14] },
  { id: 'saqr', name: 'Bolt-Action', kind: 'قناصة', dmg: 75, rpm: 45, auto: false, mag: 5, reload: 2.8, reloadFull: 3.6, spread: .002, range: 70, zoom: 4, scope: true, kick: 2.6, len: 1.12,
    cls: 'قناصة', fall: [70, 140, .8], zone: { head: 1.8, limb: .7 }, shieldK: 1, adsMs: 380, drawMs: 620, bloom: { add: .7, max: 1.5, back: 3 }, sway: 1.5, reserve: 20,
    paint: ['#3a3f44', '#7fd0ff', '#24272a', '#1a1c1e', '#6f7a55'], snd: { body: 85, crack: 2100, len: .5, boom: 1.4 },
    grip: { p: [-.022, .004], t: 8, hw: .013, hd: .018, s: .95, k: 95, w: [.052, -.045, .085], e: [.16, -.36, .55], tr: [.002, -.044], th: [20, .1] },
    hold: { p: [.045, -.33], t: 90, hw: .012, hd: .027, s: 1, k: 200, w: [-.07, -.03, -.27], e: [-.28, -.42, .3], th: [108, .1], tu: -.016 }, magAt: [0, -.03, -.13] },
  { id: 'gabbar', name: 'LMG', kind: 'رشاش تقيل', dmg: 14, rpm: 680, auto: true, mag: 75, reload: 3.9, reloadFull: 4.6, spread: .018, range: 24, zoom: 1.5, kick: 1.15, heat: .022, drum: true, len: .95,
    cls: 'تقيل', fall: [14, 34, .64], zone: { head: 1.6, limb: .8 }, shieldK: 1.2, adsMs: 420, drawMs: 750, bloom: { add: .28, max: 2.6, back: 3.5 }, sway: 1.6, reserve: 150,
    paint: ['#565d63', '#1a1c1f', '#7c2f22'], snd: { body: 130, crack: 2000, len: .18, boom: 1 },
    grip: { p: [.008, -.003], t: 32, hw: .022, hd: .027, s: 1.05, k: 106, w: [.025, -.02, .09], e: [.14, -.36, .6], tr: [.055, -.068], th: [15, .1] },
    hold: { p: [.117, -.315], t: 90, hw: .027, hd: .026, s: 1.05, k: 186, w: [-.09, .05, -.25], e: [-.3, -.36, .3], th: [108, .1], tu: -.016 }, magAt: [0, -.12, -.16] },
  { id: 'ladgha', name: 'XD Mod.2', kind: 'مسدس', dmg: 25, rpm: 320, auto: false, mag: 14, reload: 1.1, reloadFull: 1.6, spread: .007, range: 16, zoom: 1.3, kick: 1.1, len: .33,
    cls: 'مسدس', fall: [5, 18, .48], zone: { head: 2, limb: .75 }, shieldK: .9, adsMs: 130, drawMs: 220, bloom: { add: .3, max: 1.8, back: 6 }, sway: .6, reserve: 56,
    paint: ['#b9bec3', '#1a1c1e', '#2c3034', '#b3261a'], snd: { body: 210, crack: 3000, len: .12, boom: .6 }, side: true,
    grip: { p: [-.012, .002], t: 18, hw: .028, hd: .039, s: 1.08, k: 88, pa: 66, w: [.012, -.035, .115], e: [.14, -.38, .55], tr: [.036, -.074], th: [10, .1] },
    hold: { p: [-.036, .01], t: 18, hw: .047, hd: .055, s: 1.08, k: 100, w: [-.066, -.075, .1], e: [-.2, -.42, .5], th: [66, .1, 1], tu: .006 }, magAt: [0, -.09, .03] },
];
// النادرين من صندوق اللوت بس (PLAY_PLAN 3.4 و5.4، ARSENAL ت6): مش في التجهيز. اللي ياخده بيبدّل سلاحه الأساسي لحد ما يقع أو الماتش يخلص.
// نفس شكل WEAPONS بالظبط، والموديل من js/viewmodel/manifest-rare.js بيتحمّل لما صندوق نادر ينزل (gun.js warmRare). سلاح جديد من اللوت = سطر هنا + الـid في rules/slots.js RARE + صف في الـmanifest.
// old = الموديل القديم اللي بيترسم لو الجديد ماوصلش، بمسكته (grip/hold/magAt). rare = مايتختارش من التجهيز
const OLD = (id, paint) => { const w = WEAPONS.find(w => w.id === id); return { old: id, paint, grip: w.grip, hold: w.hold, magAt: w.magAt }; };
export const LOOT_GUNS = [
  // M4: دقيقة ونضيفة. ضرر أقل سنة من ACR وأسرع، تشتت وارتداد أقل، وسقوط الضرر أبعد. التعمير أبطأ شوية (التمن)
  { id: 'sahm', name: 'M4', kind: 'بندقية هجومية', rare: true, dmg: 17, rpm: 720, auto: true, mag: 30, reload: 2.1, reloadFull: 2.5, spread: .006, range: 26, zoom: 1.7, kick: .7, len: .8,
    cls: 'هجومية', fall: [16, 34, .6], zone: { head: 1.8, limb: .75 }, shieldK: 1, adsMs: 220, drawMs: 400, bloom: { add: .18, max: 1.6, back: 6 }, sway: .9, reserve: 150,
    snd: { body: 185, crack: 2900, len: .14, boom: .7 }, ...OLD('kaser', ['#5a5f52', '#26292c', '#17191c']) },
  // AK-74M: ضرر أعلى وارتداد أقوى. بيكسر الدرع أسرع (shieldK)، بس الضرر بيقع بدري والتصويب والتشتت أتقل
  { id: 'zelzal', name: 'AK-74M', kind: 'بندقية هجومية', rare: true, dmg: 23, rpm: 600, auto: true, mag: 30, reload: 2, reloadFull: 2.8, spread: .014, range: 20, zoom: 1.5, kick: 1.35, len: .82,
    cls: 'هجومية', fall: [8, 24, .5], zone: { head: 1.8, limb: .75 }, shieldK: 1.15, adsMs: 280, drawMs: 480, bloom: { add: .34, max: 2.4, back: 4 }, sway: 1.2, reserve: 120,
    snd: { body: 140, crack: 2200, len: .2, boom: .95 }, ...OLD('kaser', ['#6e3a22', '#2b2f33', '#17191c']) },
];
// الـbloom: كل طلقة بتزوّده bloom.add (لحد bloom.max)، وبيقل bloom.back في الثانية. الانتشار = spread × (1 + bloom) (js/cone.js spreadOf).
// BLOOM.holdMs = 0 (الافتراضي، زي ما هو): بيبدأ يقل على طول، وبالأرقام دي بيرجع صفر قبل الطلقة اللي بعدها في كل الأسلحة، فالرشّة دقتها زي الطلقة الواحدة.
// أكبر من صفر (قرار توازن مقفول لحد تجربة بموبايل، SHIP 3.3): مابيبدأش يقل غير بعد المهلة دي من آخر طلقة، فبيتراكم في الرشّة ويقفل لما توقف. العلامة بتقرا من نفس الدالة
export const BLOOM = { holdMs: 0 };   // BLOOM_HOLD_MS
// الـbloom بعد ms مللي، وكان فات since مللي على آخر طلقة في أولها
export const bloomAfter = (w, bloom, ms, since = Infinity) => Math.max(0, bloom - w.bloom.back * Math.max(0, ms - Math.max(0, BLOOM.holdMs - since)) / 1000);
// الـbloom بالزمن المتصل: ms مللي من آخر طلقة (b بعد زيادتها)، والمهلة من نفس الطلقة. نفس النتيجة على أي سرعة فريم (SHIP s17)
export const bloomReal = (w, b, ms) => Math.max(0, b - w.bloom.back * Math.max(0, ms - BLOOM.holdMs) / 1000);
// عدّاد الضرب (SHIP s17، js/cone.js fire): acc = true يعني الطلقات بمواعيدها الاسمية (S.next += الفترة) والـbloom بالزمن الحقيقي، فالموبايل البطيء بيضرب ويتنشر زي السريع.
// burst: أقصى طلقات في الفريم (طلقة + تعويض). gap: تأخير أو فريم أطول من كده = وقفة، والعدّاد بيبدأ من جديد من غير دفعة تعويض. acc = false = 0.9.2 بالحرف (سطر رجوع)
export const FIRE = { acc: true, burst: 2, gap: 250 };
export const byId = Object.fromEntries([...WEAPONS, ...LOOT_GUNS].map(w => [w.id, w]));
export const SIDEARM = 'ladgha';
export const RARE_NAMES = Object.fromEntries(LOOT_GUNS.map(w => [w.id, w.name]));   // M4 وAK-74M (tests/names.mjs)
// سقوط الضرر: كامل لحد fall[0] متر، وبينزل بالتدريج لحد fall[1]، وبعدها ثابت على fall[2] من الضرر
export const falloff = (w, dist) => { const [a, b, k] = w.fall; return dist <= a ? 1 : dist >= b ? k : 1 - (1 - k) * (dist - a) / (b - a); };

// نفس الحسبة بتشتغل عند صاحب الغرفة وفي التدريب. مضاعف الدرع (shieldK) بيتحسب في absorb عند الحكم
export function damage(w, zone, dist, pellets = 1) {
  return Math.max(1, Math.round(w.dmg * Math.min(pellets, w.pellets || 1) * (w.zone[zone] || 1) * falloff(w, dist)));
}

// شرايط كارت السلاح من 0 لـ100، محسوبة من الأرقام اللي فوق: ضرر الطلقة، سرعة الضرب، المدى، الدقة، التحكم، الخفّة
export const BARS = ['ضرر', 'سرعة', 'مدى', 'دقة', 'تحكم', 'خفّة'];
export const bars = w => [
  Math.sqrt(w.dmg * (w.pellets || 1) / 88), Math.sqrt(w.rpm / 850), Math.sqrt(w.fall[1] / 140) * (.55 + .45 * w.fall[2]) / .91,
  1 - Math.sqrt(w.spread / .06) * .9, 1 - w.bloom.add * w.bloom.max / 1.2, 1 - (w.adsMs - 130) / 290 * .6 - (w.sway - .6) / 1 * .3,
].map(v => Math.round(Math.max(.05, Math.min(1, v)) * 100));
