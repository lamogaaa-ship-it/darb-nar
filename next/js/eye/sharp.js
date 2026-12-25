// العين الحادة (HIT_PLAN 3.1): طابور الحكم بالبكسل على كادر لحظة الضغط. الحساب في pixel.js والموديلات في models.js جوه نفس الـworker.
// بيتحمّل لما EYE2.pixel يبقى true بس، مع اللوبي أو أول ماتش (Detector.pix). old: الـCue اللي كان شغّال قبله، بيبقى v08 بطلقاته. مبني على Cue: نفس الطابور والميزانية والهوية، من غير القصّتين العميانيتين. لحد ما الموديلات توصل (on = false) هو Cue بالظبط.
// الاستخدام (main.js):  on ? fire(w, spread, done) لكل طلقة : shoot() زي 0.8. done بتتنده مرة واحدة، وساعات جوه fire نفسها، بنفس شكل shoot() وعليه at وby وwhy:'cover'
// مفيش صورة ولا ماسك بيطلع من الجهاز، وكله بيتمسح بعد آخر حكم بثانية.
import { checkCut, cutSay, grab, moves, shut } from './frame.js';
import { CAM2 } from '../camera.js';
import { focalOf, within } from '../lens.js';
import { EYE2 } from './flags.js';
import * as FL from './flags.js';
import { decide } from '../look.js';
import { Cue, CUE, place, twin, safe } from './cue.js';
import { PIX, rays, radius, pick, disc, judge, pointAt, older, stand, level, rule, darkOf, partWho, lowCut, torchCut } from './pixel.js';
import { triAsk, triLine } from './tri.js';   // المسار (أ) EYE2.tri: مقفول = مابيتنادهش
import * as CAMERA from '../camera.js';   // camExpo (مسار و، e/cam): التعريض الفعلي بالمللي أو null. بحارس لحد ما توصل p8/int
import { HOLD, vow, kept, since, vpath, pick as vowPick, rest as rearm, line as holdLine } from './hold.js';
import { link, mark } from './track.js';
const expoNow = () => EYE2.hold && CAMERA.camExpo?.() || PIX.expo;   // EYE2.hold: التعريض الفعلي لو الكاميرا بتقوله (مراجعة بند 11.5)، وإلا PIX.expo (33). مقفول = 33 بالحرف   // المسار (هـ): العلامة عقد ونافذة الطلقة والهزّة (EYE2.hold، مقفول = زي ما هو)
import { shot as colors, seen as whoSeen, again as whoAgain, learn as whoLearn, recall, expect } from './who.js'; import * as whoM from './who.js';   // ألوان اللاعب والاعتقاد على التتبع (EYE2.who، هـ1 وهـ2): مقفول = مابيتنادهش

// guestfast (مانع 0.9.4): في العين السريعة صندوق الكاشف أو الحكم ممكن يطلع ناقص (جذع من غير راس ورجلين لشخص قريب)، وpick بياخد الأصغر،
// فالقصّة بتبقى الجذع بس والماسك الكبير بيرفض (mul تحت PIX.never) رغم إن الصغير والهيكل على النقطة. التوسيع الضيق (مراجعة المدير):
// صندوق مقصوص من فوق ومن تحت مع بعض (الهيكل أعلى منه وأوطى منه بـWRAP.cut من الكادر) قصاد هيكل حي في نفس العمود (تداخل العرض ≥ WRAP.col من الأضيق)
// = يتوسّع لحد ما يضمّ الهيكل. الساتر بيخبّي ناحية واحدة (الكاشف لازق في الهيكل من فوق)، فمابيتوسّعش. غير كده زي ما هو. الرقمين متظبّطين على عروسة واحدة (tests/guestfast.mjs)
// L[0..nD) كاشف، [nD..nT) هيكل، [nT..) صناديق الحكم. بترجع كام صندوق اتوسّع. fast مقفول = مابتتنادهش (المسار القديم بالحرف)
export const WRAP = { cut: .05, col: .8 };
export function wrap(L, nD, nT, vh) {
  let n = 0; const g = WRAP.cut * vh; for (let i = 0; i < L.length; i++) { if (i >= nD && i < nT) continue; const b = L[i];
    for (let j = nD; j < nT; j++) { const k = L[j], ov = Math.min(b.x1, k.x1) - Math.max(b.x0, k.x0); if (ov >= WRAP.col * Math.min(b.x1 - b.x0, k.x1 - k.x0) && b.y0 - k.y0 >= g && k.y1 - b.y1 >= g) { L[i] = { ...b, x0: Math.min(b.x0, k.x0), y0: k.y0, x1: Math.max(b.x1, k.x1), y1: k.y1 }; n++; break; } } }
  return n;
}
export const SHARP = {
  lost: 300,   // EYE2.drop: الهيكل كان شايف حد تحت العلامة في حدود كده (مللي) من كادر الحكم، وبعده ضيّعه
  crowd: [1.5, .5, .1, .75],   // EYE2.redoNear (بالجذع، بالعرض): الشخص محسوب حوالين العلامة لحد كام، ونص عرض جسمه، وأقل حركة تتحسب، وصندوق أقرب من كده لهيكل = نسخة منه (زي BEL.sure.side). اتختاروا على 64 بذرة مصروفة (فرق عام .25): «أي حد قريب» كان +60% شغلانات
  every: 120, join: 120, stale: 400,   // مللي: حكم جاهز عمره أقل من every بيتستخدم تاني، وطلقة بتلحق حكم شغّال لحد join، وأقدم حكم ينفع لما الميزانية تخلص
  box: 300, back: 300, pad: .15,       // عمر صندوق ينفع من غير كاشف، وعمر الماسك الكبير (مرة كل حكمين)، وسماح صندوق الهيكل بالجذع
  preMax: 150,                        // والشغلانة نفسها لازم تبقى أسرع من كده (متوسط): على الموبايل البطيء (eyesoak SLOW=4) الطلقة كانت بتستنى سؤال مقدّم شغّال، فالـp95 بقى أسوأ (457 لـ888 قصاد 332 من غيره، عيّنة 100 طلقة)، وcreateImageBitmap بياخد لحد 220 مللي من الخيط الرئيسي ساعات. ملحوظة: على SLOW=4 الـworker مش متبطّأ فالحد ده مابيمسكش هناك (s16)
  preDuty: 3,                         // السؤال المقدّم مايشغلش الـworker أكتر من تلت الوقت (المسافة ≥ 3 × متوسط زمن الشغلانة): على الموبايل البطيء كان بيسدّ الطابور قدّام الطلقة (eyesoak SLOW=4: late p95 457)
  pre: 250, preAge: 400, preDwell: 80, // هـ7ب (EYE2.part، s16): العلامة ثابتة على حتة مفيهاش صندوق preDwell أو أكتر = الكاشف بيتسأل مقدّمًا كل pre مللي (0 = مقفول)، والضغطة لحد preAge بعدها بتاخد إجابته: مالقاش حد = 0.8 على طول، لقى = القصّة على صندوقه من غير سؤال تاني، لسه شغّال = الطلقة بتلحقه
  dwell: 200, warm: 200, near: 1.5,    // التسخين: العلامة على صندوق أو جنبه (near درجة) المدة دي، ثم حكم هادي كل warm
  share: .6, burst: 3, stuck: 900,     // الميزانية، زي CUE
  spray: 600, far: 700, scan: 500,    // الرشّة: حكم بعد حكم بأقل من spray = رخيص (الصغير بس، والكبير من حكم عمره لحد far، ومن غير هيكل لو الصندوق من العين السريعة، والكاشف سؤال واحد بالدور كل scan)
  quiet: 1500, hold: 15000, falls: 3, idle: 300,            // الموديل بيتركّب في الـworker لما اللاعب يهدى quiet، أو بعد hold على أي حال: التركيب بيوقّف الكشف لحظة
  ready: 400, count: 450, blind: 250, dim: 3000, now: 60, keep: 700, bare: 1, still: .06, win: 0, mv: 1, mvMax: 1,   /* mvMax: العين السريعة بتحكم الهدف المتحرك بالبكسل لحد السرعة الزاوية دي بس (عرض كادر في الثانية، 1 = 65°/ث)، وفوقها الرجوع لـ0.8 زي المقفول. tune (fastqa): حركة 28 (0.66) اللازق 9.8 ← 8.7 فمكسب، وحركة 56 (1.33) اللازق 5.4 ← 12.7 فبيرجع */   /* bare: صندوق كاشف عمره ماتربط بهيكل بيتحسب مكان شخص */              // win: نافذة الطلقة ± مللي حوالين لحظة الضغط (WHO_PLAN 11.3): العلامة على مسارها (لفّة الموبايل) والشخص على مساره (سرعة التتبّع)، زي تعويض التأخير. مقفولة (0): على الحركة 28 الـ40 زوّدت الباينين 1.4 نقطة بس، والغلط جنبه من 10 لـ25%. mv: الهدف المتحرك بيتحكم بالبكسل بدل الرجوع لـ0.8 (العين السريعة بس). now: في العين السريعة، ماسك من غير دليل أحدث منه بيتقبل لحد العمر ده بس (قد الكادر اللي اللاعب شايفه). still: أقصى حركة للشخص من الماسك لحد الطلقة × مقاسه. keep: ذاكرة الصناديق مكان للشخص في الحكم (detect.js FAST.keep). العين السريعة (EYE2.fast): حكم عليه صندوق عمره لحد ready بيتستخدم على طول (التسخين بيجدده كل warm، فالضغطة بتلاقيه جاهز)، وده نفس سقف لقطة 0.8 (detect FRESH) ونفس stale. count: عمر ماسك «هتتحسب» على العلامة. blind: أطول وقت من آخر دليل من العين السريعة لحد الطلقة (steady)
};
// [الملف، حجمه]: الحجم بيمسك أي تنزيل ناقص. الترتيب: الخفيف الأول، والكبير في الآخر
export const FILES = { sel: ['selfie_segmenter.tflite', 249537], det: ['efficientdet_lite0.tflite', 7254339], mul: ['selfie_multiclass_256x256.tflite', 16371837] };
// المسار (أ) كاشفات الجزء الصغير (EYE2.face/hand/big، parts.js): بتنزل بس لو مفتاحها مفتوح، فالمقفول مابينزّلش بايت زيادة. بتتركّب في worker تاني جوه worker العين (js/eye/parts.js)
export const PARTS = { face: ['blaze_face_short_range.tflite', 229746], hand: ['hand_landmarker.task', 7819105], big: ['efficientdet_lite2.tflite', 7515971], tri: ['deeplab_v3.tflite', 2780176] }, ALL = { ...FILES, ...PARTS }, need = () => [...Object.keys(FILES), ...Object.keys(PARTS).filter(k => EYE2[k] && (k === 'face' || !globalThis.navigator?.connection?.saveData))];   // saveData: الوش بس (230K)
export const HOME = new URL('../../assets/models/', import.meta.url), V = new URL(import.meta.url).search;
const ZERO = Object.freeze({ x: 0, y: 0 }), KB = ['k', 'b'], in4 = (x0, y0, x1, y1, x, y, r) => x >= x0 - r && x <= x1 + r && y >= y0 - r && y <= y1 + r, put = (o, x, y, size, at, vx, vy, id) => { o.x = x; o.y = y; o.size = size; o.at = at; o.vx = vx; o.vy = vy; o.id = id; return o; };
const now = () => performance.now(), rest = (ms, stop) => new Promise(r => { const T = setTimeout(r, ms); stop?.addEventListener('abort', () => { clearTimeout(T); r(); }, { once: true }); }), mid = L => [...L].sort((a, b) => a - b)[L.length >> 1];

// التخزين في Cache Storage عشان مايتنزّلوش تاني. جوه التطبيق أو متصفح من غيره: fetch عادي
async function file(name, stop) {
  const [f, size] = ALL[name], url = new URL(f, HOME).href, box = await globalThis.caches?.open('dn.next.dn-eye').catch(() => null), old = await box?.match(url).then(r => r?.arrayBuffer()).catch(() => null); if (old?.byteLength === size) return old;
  const T = globalThis.AbortSignal?.timeout?.(180000), r = await fetch(url, { priority: 'low', signal: stop && T && AbortSignal.any ? AbortSignal.any([stop, T]) : stop || T }); if (!r.ok) throw new Error(`${f} ${r.status}`); const buf = await r.arrayBuffer(); if (buf.byteLength !== size) throw new Error(f + ' ناقص'); await box?.put(url, new Response(buf)).catch(() => { }); return buf;
}

export class Sharp extends Cue {
  constructor(det, old) { super(det, { ...CUE, close: -Infinity, share: SHARP.share, burst: SHARP.burst }); this.have = {}; this.ban = new Set(); this.got = {}; this.times = { full: [], light: [] }; this.plate = null; this.src = null; this.lastShot = -1e9; this.stat = { ...this.stat, by: { full: 0, light: 0, old: 0 }, cover: 0, none: 0, joined: 0, warm: 0, refused: 0, cheap: 0, skip: 0, part: {} }; this.lastJob = this.scanAt = -1e9; this.scanN = 0; this.v08 = old instanceof Cue ? old : new Cue(det); this.stat.back = { dark: 0, move: 0, blur: 0, box: 0 }; this.stat.fit = {}; this.why = null; this.loading = new Map(); if (CAM2.crop) checkCut(); }
  // المستوى دلوقتي. الموبايل اللي الكامل تقيل عليه بيفضل خفيف لآخر الجلسة
  get tier() { const { have: h, times: t } = this, sum = (...k) => k.reduce((s, n) => s + (h[n]?.ms || 0), this.det.info?.ms || 0), T = (L, first) => L.length > 4 ? mid(L) : first; return !this.det.w || this.det.w !== this.src || this.sick() ? 'old' : level({ det: h.det, sel: h.sel, mul: h.mul, full: T(t.full, sum('sel', 'mul')), light: T(t.light, sum('sel')) }); }
  get on() { return this.tier !== 'old'; }
  // العين هديت (لمنظّم الجودة gov.js لو احتاج): مفيش موديل نازل ولا مستني تركيب ولا بيتركّب. التركيب في الـworker، بس الملفات والنقل على الخيط الرئيسي
  // تجربة الموبايل (s23، eye-phone-trial.md): سطر نصّي يتنسخ من تقرير آخر الماتش، أرقام بس من غير أي بكسل. فاضي لو مفيش مفتاح تجربة من الرابط (?eye= أو ?fast/?aim)
  // من أول ما الصفحة اتفتحت (كل مفتاح = رابط جديد = صفحة جديدة). «بالبكسل» = الحكم الجديد، «احتياطي 0.8» = الباقي (العين مقفولة أو واقعة أو مفيش قصّة)
  trial() {
    if (!Object.keys(FL.eyeWant || {}).length && !EYE2.hold) return '';   /* EYE2.hold (/next/): السطر بيطلع ومعاه العقد */ const s = this.stat, by = s.by, on = (FL.EYE_TRY || []).filter(k => EYE2[k]), L = [...s.late].sort((a, b) => a - b), q = p => L.length ? Math.round(L[Math.min(L.length - 1, Math.floor(L.length * p))]) : 0, px = by.full + by.light, b = s.back || {}, n = s.press || 0, X = Math.max(0, n - px), bk = (b.dark || 0) + (b.move || 0) + (b.blur || 0) + (b.box || 0), G = [...(this.det.grabs || [])].sort((x, y) => x - y);   /* e/speed 6: احتياطي = ميزانية + مستوى + رجوع + برّه + باقي (معلّقة، العقد...)، وزمن قصّة الكشف */
    return `العين ${on.length ? on.join('+') : 'off'}: ضغطات ${n}، بالبكسل ${px} (كامل ${by.full}، خفيف ${by.light})، احتياطي 0.8 ${X} (ميزانية ${s.bud || 0}، مستوى ${s.lvl || 0}، رجوع ${bk}، برّه ${s.none || 0}، باقي ${Math.max(0, X - (s.bud || 0) - (s.lvl || 0) - bk - (s.none || 0))})، رجوع وقت الضغط ${bk} (ضلمة ${b.dark || 0}، حركة ${b.move || 0}، اهتزاز ${b.blur || 0} (لفّة ${s.blurBy?.pan || 0}، هدف ${s.blurBy?.tgt || 0})، مفيش صندوق ${b.box || 0})، زمن الحكم p50 ${q(.5)} وp95 ${q(.95)} مللي، العين وقعت ${s.sick || 0} مرة${s.wrap ? `، توسيع ${s.wrap}` : ''}، قصّة الكشف p50 ${G.length ? Math.round(G[G.length >> 1]) : 0} مللي${this.partsLine()}` + (CAM2.crop ? `، ${cutSay()}` : '') + (EYE2.hold ? holdLine(this) : '');
  }
  // المسار (أ): حالة كاشفات الجزء لسطر التجربة: كل موديل متركّب (كارت/معالج وزمنه) ولا محظور، وكام طلقة اتحسبت بدليل وش/إيد، وكام مرة الدليل اتأخر عن الحكم. أرقام بس
  partsLine() { const lo = this.stat.lowno ? `، ضعيف من غير ماسك ${this.stat.lowno}` : '', k = Object.keys(PARTS).filter(n => EYE2[n]); if (!k.length) return lo; const p = this.stat.parts || {}; return '، الأجزاء: ' + k.map(n => `${n} ${this.have[n] ? `${this.have[n].delegate} ${Math.round(this.have[n].ms)}مللي` : this.ban.has(n) ? 'محظور' : 'لسه'}`).join(' ') + `، اتحسبت بدليل وش ${p.face || 0} وإيد ${p.hand || 0}، اتأخر ${p.late || 0}` + triLine(this.stat.tri) + lo; }
  get calm() { if (this.fitting && !PARTS[this.fitN]) return false; if (this.loading.size) for (const n of this.loading.keys()) if (FILES[n]) return false; for (const n in this.got) if (FILES[n]) return false; return true; }   // موديلات الأجزاء (المسار أ) إضافة: تنزيلها وتركيبها في worker تاني مابيمسكوش calm

  // ---------- التحميل ----------
  // بعد ما الماتش يبدأ (room() بترجع حاجة). start() من برّه لـ«اختبار الكشف» والقياس
  // بيتنده أكتر من مرة عادي: worker جديد = من الأول، وغير كده بينزّل اللي ناقص بس (مش متركّب ولا نازل ولا بينزل دلوقتي)
  start() {
    if (this.src !== this.det.w) { this.unvow(); this.src = this.det.w; this.have = {}; this.got = {}; this.plate = null; this.since = now(); this.bad = 0; if (this.v08) this.v08.bad = 0; } this.dropped = false;   // worker جديد = صفحة جديدة للرميات (aud-eye 1)
    if (this.src) this.fetch(need().filter(n => !this.have[n] && !this.got[n] && !this.loading.has(n)));
  }
  // اللوبي (main.js بعد ما اللاعب يدخل الغرفة): التنزيل والتركيب من دلوقتي، عشان التركيب مايوقّفش العين في الماتش. التركيب بس لما العين مش شغّالة (التصوير في اللوبي بياخد دوره الأول)
  // الماتش بدأ قبل ما يخلص: seen() وpump() بيكمّلوا زي الأول. والتدريب لوحده مابيندهش early، فمابينزّلش حاجة
  early() {
    this.start(); if (this.tick) return; const go = () => { this.tick = null; if (this.dropped || !this.src || this.ready() || !this.loading.size && !this.fitting && !Object.keys(this.got).length) return; this.feed(); this.tick = setTimeout(go, 200); }; go();
  }
  // خرج من الغرفة: التنزيل اللي شغّال بيتلغى بهدوء، واللي نزل ومااتركّبش بيتساب (في الكاش). تركيب شغّال جوه الـworker بيخلص لوحده ويفضل متركّب
  drop() { this.unvow(); this.dropped = true; this.stop?.abort(); this.stop = null; this.got = {}; this.loading.clear(); clearTimeout(this.tick); this.tick = null; }
  // كل موديل يا متركّب يا متساب (اتمنع، أو الكبير وsaveData)
  ready() { return Object.keys(FILES).every(n => this.have[n] || this.ban.has(n) || n === 'mul' && globalThis.navigator?.connection?.saveData); }
  // كارت الشاشة ساب موديلات: المستوى بينزل لوحده (الكبير ناقص = خفيف، والباقي = 0.8) لحد ما يتركّبوا تاني، والهيكل نفسه = الـworker كله من جديد. أكتر من falls مرات: خلاص لآخر الجلسة
  fell(names) {
    names = names.filter(n => this.have[n] || n === 'pose'); if (!names.length) return;   // كل كشف عادي بيقول مين ميت، لحد ما يتركّب تاني
    console.warn('sharp context lost', names.join()); this.falls = (this.falls || 0) + 1; this.plate = this.lastBig = null; for (const n of names) { delete this.have[n]; if (this.falls > SHARP.falls) this.ban.add(n); }
    if (names.includes('pose')) setTimeout(() => this.det.check(true)); else { this.since = now(); this.fetch(names); }
  }
  fetch(names) {
    const src = this.src, stop = (this.stop ||= globalThis.AbortController ? new AbortController() : null)?.signal, off = () => this.src !== src || stop?.aborted; names = names.filter(n => !this.ban.has(n) && !(n === 'mul' && globalThis.navigator?.connection?.saveData)); const own = {}; for (const n of names) this.loading.set(n, own);
    (async () => { for (const n of names) { for (let i = 0; i < (PARTS[n] ? 1 : 3) && !off(); i++) try { const buf = await file(n, stop); if (!off()) { this.got[n] = buf; this.since = now(); } break; } catch (e) { if (off()) break; console.warn(e); if (PARTS[n]) { this.ban.add(n); break; } await rest(5000 * 4 ** i, stop); }   /* موديل جزء (المسار أ) ناقص أو مش موجود: محظور على طول من غير إعادة */ if (this.loading.get(n) === own) this.loading.delete(n); } })();
  }
  // موديل مستني ودوره جه؟ اللاعب هادي، أو ضرب متواصل بقاله hold
  due() { const t = now(); return Object.keys(this.got).length > 0 && (t - this.lastShot >= SHARP.quiet || t - this.since >= SHARP.hold); }
  // موديل وصل: يتركّب واللاعب هادي. فشل = المستوى اللي تحته، ولو الـworker وقع بسببه مايتجرّبش تاني
  // التركيب مابيمسكش d.busy: أوله تحميل MediaPipe وتجهيز wasm، وده كان بيوقّف الكشف العادي (والشارات) ثواني على جهاز مضغوط. fitting بيمنع تركيبين مع بعض، وcheck() بيستناه
  // برّه الماتش (اللوبي): بس لما العين مش شغّالة (آخر كشف من أكتر من idle)، فالتصوير مايقفش
  async feed() {
    const d = this.det, n = Object.keys(this.got)[0], src = d.w; if (!this.due() || this.fitting || d.checking || !src || !d.room?.() && now() - d.last < SHARP.idle) return; const buf = this.got[n]; delete this.got[n]; this.fitting = true; this.fitN = n; const t = now();
    try { const { r } = await d.ask({ t: 'model', name: n, buf, v: V, ...EYE2.part && { low: PIX.low } }, [buf], 12000, 'sharp stuck'); if (d.w === src) { this.stat.fit[n] = Math.round(now() - t); if (r.ok) this.have[n] = r; else { this.ban.add(n); console.warn(n, r.why); } if (r.lost?.length) this.fell(r.lost); } } catch (e) { console.warn(e); if (d.w === src) { this.ban.add(n); setTimeout(() => d.check()); } }
    this.fitting = false; this.since = now(); if (this.on) this.jobs = this.jobs.filter(j => j.pic);
  }

  // ---------- اللي العين السريعة عارفاه ----------
  seen() {
    super.seen(); this.v08.seen(); const d = this.det, t = now(); if (this.src !== d.w && (this.src || d.room?.()) || this.dropped && d.room?.()) this.start();   // worker جديد، أو أول ماتش، أو ماتش بعد ما خرج من غرفة والتنزيل اتلغى
    if (EYE2.who) { whoSeen(d); this.drain(); }   // هـ2: التتبعات وآخر مكان، والضربات المعلّقة تتعاد
    this.warmUp();
  }
  // التسخين: بعد كل كشف هيكل، ومع العين السريعة بعد كشف الصناديق كمان (detect.js step)، عشان الماسك اللي جاهز للضغطة يفضل أحدث
  warmUp() {
    const d = this.det, t = now(); if (!this.on || !d.room?.() || !d.map) return;   // برّه الماتش (التصوير في اللوبي) مفيش تسخين، حتى لو الموديلات اتركّبت هناك
    const f = focalOf(d.map.vw, d.map.vh), close = !!this.gate(t, [{ x: 0, y: 0 }], SHARP.near * Math.PI / 180 * f); this.dwell = close ? this.dwell ?? t : null;
    // الميزانية بتتعبّى بالوقت قبل السؤال (EYE2.fast): من غيرها لو نزلت تحت الصفر (التركيب مثلًا) التسخين كان بيقف لحد أول طلقة
    if (this.due()) return;   // التركيب قبل التسخين: واحد بينشّن على شخص طول الوقت كان بيمنع الموديل يتركّب
    if (close && t - this.dwell >= SHARP.dwell && !this.jobs.length && t - (this.plate?.at ?? -1e9) >= SHARP.warm && (EYE2.fast && d.fastOn ? this.pay(t) : (this.tank ?? 1) > 0) && (!EYE2.hold || this.env(t, this.hW ||= {}).sm < PIX.fall.blur)) { this.stat.warm++; this.pay(t); this.push(t, [{ x: 0, y: 0 }], SHARP.near * Math.PI / 180 * f, true); }
    this.bareAt = close ? null : this.bareAt ?? t;   // هـ7ب: سؤال الكاشف مقدّمًا (SHARP.pre) لما مفيش صندوق جنب العلامة، من غير ضلمة ولا لفّة، وبنفس الميزانية
    if (EYE2.part && SHARP.pre && !close && t - this.bareAt >= SHARP.preDwell && t - (this.preAt ?? -1e9) >= Math.max(SHARP.pre, SHARP.preDuty * (this.ms || 0)) && (this.ms || 0) < SHARP.preMax && !this.jobs.length && this.pay(t)) { const e = this.env(t, this.hW ||= {}), F = PIX.fall; if (e.sm < F.blur && !(e.luma >= 0 && e.luma <= F.luma) && this.push(t, [{ x: 0, y: 0 }], SHARP.near * Math.PI / 180 * f, true, null, false, null)) { this.preAt = t; this.stat.pre = (this.stat.pre || 0) + 1; this.jobs.at(-1).pre = true; this.pump(); } }
  }
  // ماسك ينفع للضغطة؟ في العين السريعة، حتى الطازة (أقل من every) وبجيرو أو من غيره (الجيرو مابيعرفش الشخص اتحرك): العين السريعة لازم تكون شافت الشخص بعد الماسك في نفس المكان والمقاس تقريبًا، وإلا الشخص ممكن يكون اتحرك أو اللاعب لفّ
  // المقارنة على نفس التتبّع (ref: الشخص الأقرب للعلامة وقت الماسك، من الهيكل k ومن صناديق الكاشف b كل واحد لوحده عشان مقاس جذع قصاد مقاس صندوق مايتلخبطوش)
  // لازم دليل واحد على الأقل أحدث من الماسك، وكل دليل أحدث لازم يقول نفس المكان والمقاس، وآخر دليل عمره blind بالكتير وقت الضغطة
  steady(P, t, r, soft, scratch = null) {   // scratch: hot() بيدّي مكان يتكتب فيه ref بدل ما يتخصّص كل مرة
    const d = this.det, g = !!d.drift?.(P.at), A = P.ref, B = this.ref(t, scratch), bare = !!soft && t - P.at <= SHARP.now, why = EYE2.hold || this.trace; if (!A || !B) { if (why && !bare) this.sn = 'noref'; return bare; } let last = P.at, any = false, calm = false, idc = false;   // الجيرو بيقول الموبايل لفّ قد إيه، مش الشخص اتحرك ولا لأ: لازم دليل في كل الأحوال، والجيرو بيشيل لفّة الموبايل من الحركة بس
    // soft (الماسك الطازة، أقل من every): من غير دليل أحدث منه بيعدّي بس لو عمره لسه قد الكادر اللي اللاعب شايفه (now)
    for (const w of KB) {
      const a = A[w], b = B[w]; if (b && Math.hypot(b.vx, b.vy) * (t - P.at) > SHARP.still * b.size) { if (why) this.sn = EYE2.hold ? 'moving:' + w + (w === 'k' && !(b.w > 1) ? '1' : '') + (b.j ? 'j' : '') : 'moving'; return false; }   // التتبّع شايف الشخص ماشي دلوقتي: سرعته × عمر الماسك أكتر من still، يبقى حكم جديد
      if (!a || !b || b.id !== a.id) { if (a && b) idc = true; continue; } if (b.at <= P.at) { calm ||= !!soft; continue; }   // مفيش دليل أحدث: الطازة بتعدّي لو التتبّع شايف الشخص واقف
      any = true; const k = b.size / a.size;   // دليل أحدث من الماسك بس: من غيره الشخص ممكن يكون اتحرك والماسك مايعرفش
      const p = g ? d.pan(a.at, b.at) : ZERO; const s = Math.min(2, (t - a.at) / Math.max(1, b.at - a.at));   // الحركة ماشية: اللي اتحركه بين الدليلين بيكمّل لحد الطلقة (لحد الضعف)
      const D = EYE2.hold && b.h ? since(b.h, a.at) : null;   /* EYE2.hold: متوسط آخر 3 أماكن ناقص 3 حوالين وقت الماسك (معوَّض بالجيرو أصلًا)، بدل عيّنتين مفردتين (رعشة × s) */
      if (!(k > .8 && k < 1.25 && (D ? Math.max(s * Math.hypot(D.x, D.y), Math.hypot(b.vx, b.vy) * (t - a.at)) : s * Math.hypot(b.x - a.x - p.x, b.y - a.y - p.y)) <= SHARP.still * b.size)) { if (why) this.sn = 'shift'; return false; } last = Math.max(last, b.at);
    }
    const ok = any ? t - last <= SHARP.blind : calm || bare; if (!ok && why) this.sn = any ? 'blind' : idc ? 'idchg' : 'nonew'; return ok;   // sn: ليه لأ (للقياس، مراجعة Fable 2 بند 6)
  }
  // من غير مصفوفات ولا دوال جوّه (بيتنده مع كل كشف من hot): الأقرب لنص الكادر من التتبعات (k) ومن صناديق الكاشف (b)، بنفس قاعدة «أقل من 1.5 مقاس» والأول في الترتيب لو متساويين
  // out: مكان يتكتب فيه (hot)، وغير كده objects جديدة (اللي بيتخزّن في الحكم: P.ref)
  ref(t, out = null) {
    const d = this.det, m = d.map; if (!m) return null; const cx = m.vw / 2, cy = m.vh / 2; let k = null, ek = 1.5, b = null, eb = 1.5, bs = 0;
    if (!(t - d.at > d.fresh)) for (const q of d.tracks) { const v = Math.hypot(q.x - cx, q.y - cy) / q.size; if (v < ek) { ek = v; k = q; } }   /* tid: نفس التتبّع بين اللقطات (detect.js follow) */
    for (const q of d.boxes || []) { if (t - q.at > SHARP.ready) continue; const size = Math.max(1, q.y1 - q.y0) * .5, v = Math.hypot((q.x0 + q.x1) / 2 - cx, (q.y0 + q.y1) / 2 - cy) / size; if (v < eb) { eb = v; b = q; bs = size; } }
    if (!k && !b) return null; const R = out || {};
    R.k = k ? put(out ? R.kk ||= {} : {}, k.x, k.y, k.size, k.at, EYE2.hold && k.rv ? k.rv.x : k.vx || 0, EYE2.hold && k.rv ? k.rv.y : k.vy || 0, k.bid ?? k.tid ?? k.o) : null;
    R.b = b ? put(out ? R.bb ||= {} : {}, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, bs, b.at, EYE2.hold && b.rv ? b.rv.x : b.vx || 0, EYE2.hold && b.rv ? b.rv.y : b.vy || 0, b.id) : null;
    if (EYE2.hold) { if (R.k) { R.k.h = k.h || null; R.k.w = k.w; R.k.j = k.rv?.j || 0; } if (R.b) { R.b.h = b.h || null; R.b.w = b.n; R.b.j = b.rv?.j || 0; } }   // المسار (الإزاحة المتوسطة، jitter.md) والوزن (التشخيص: تتبّع من صندوق بس w ≤ 1)
    return R;
  }
  // الضلمة والضباب والحركة (الرجوع لـ0.8 بيحكم بالهيكل بس): العين السريعة بتقف dim بعد آخر طلقة رجعت لـ0.8 بسببهم عشان الهيكل ياخد كل الكشف بسلّم القصّات القديم (البوابة المزدوجة: الليل كان بيخسر 6 نقط)
  dim(t) { return t - (this.dimAt ?? -1e9) < SHARP.dim; }
  // هـ7ب (s16): إجابة سؤال الكاشف المقدّم لو العلامة مااتحركتش أكتر من near من ساعتها: { job } لسه شغّال، أو { none } مالقاش حد، أو { box } صندوقه في الكادر دلوقتي، أو null
  asked(t, f) {
    if (!SHARP.pre) return null; const R = SHARP.near * Math.PI / 180 * f, near = at => { const o = this.off(at); return Math.hypot(o.x, o.y) <= R ? o : null; };
    const j = this.jobs.find(q => q.pre && !q.end && t - q.at <= SHARP.preAge); if (j && near(j.at)) return { job: j };
    const q = this.pre, o = q && t - q.at <= SHARP.preAge ? near(q.at) : null; if (!o) return null; this.stat.early = (this.stat.early || 0) + 1;
    return q.box ? { box: { ...q.box, x0: q.box.x0 - o.x, x1: q.box.x1 - o.x, y0: q.box.y0 - o.y, y1: q.box.y1 - o.y } } : { none: true };
  }
  // العين السريعة بحد السرعة الزاوية (s10): فوق الحد (الهدف + لفّة الموبايل، SHARP.mvMax) أو اهتزاز يرجّع الطلقة لـ0.8 على أي حال (PIX.fall.blur)، detect.fastOn بيقفل فالمسار القديم بالحرف (من غير تسخين ولا scan ولا صناديق). محسوبة كل 30 مللي بالكتير
  pan(t) { if (t - (this.panAt ?? -1e9) < 30 && t >= this.panAt) return this.panV; const e = this.env(t, this.hP ||= {}); this.panAt = t; return this.panV = e.sm >= PIX.fall.blur || e.ang >= SHARP.mvMax; }   // من الرجوع الحقيقي وقت الضغط بس: ضلمة الكادر بتتقاس على قصّة الهيكل، وقصّة الصندوق على لبس غامق كانت بتقفل العين السريعة في النور العادي
  // «هتتحسب» (العلامة، EYE2.fast): آخر ماسك عليه صندوق عمره أقل من count، والعلامة دلوقتي (بعد لفّة الموبايل) على بكسلات شخص بنفس قاعدة الحكم من غير الهيكل. مش وعد: الحكم وقت الضغط هو اللي بيقرر
  // من غير تخصيص في كل مناداة (المراجعة): off وenv وref بيتكتبوا في أماكن ثابتة، و«فيه صندوق؟» من غير قايمة (anyBox)، وstand مرة لكل ماسك
  hot() { const t = now(); let v = this.hot0(); if (EYE2.hold && v && t - (this.shotAt ?? -1e9) < rearm()) v = this.nay('rearm'); if (EYE2.hold && vow(this, v, t)) this.stat.vows = (this.stat.vows || 0) + 1; return v; }   // EYE2.hold: «هتتحسب» ومعروضة = وعد في الحلقة (hold.js). بعد أي طلقة مفيش «هتتحسب» قبل rearm (قرار المدير: الوعد = أول طلقة بس). مقفول = ولا حقل جديد
  get track() { return whoM.sureFor(this.det) ? { link, mark } : null; }   // للعين: ربط التتبّع وmix (EYE2.sure)
  vpath(prev, at, x, y, d, size) { return EYE2.hold ? vpath(prev, at, x, y, d, size) : null; }   // للعين: detect.js بينادي det.cue.vpath (hold.js بيتحمّل مع sharp بس)
  live(t) { if (t - (this.shotAt ?? -1e9) < rearm() || t - this.det.at > this.blindNow()) return false; const q = kept(this, t, true); if (!q) return false; const T0 = q.tid == null ? null : this.det.tracks.find(x => x.tid === q.tid); return !!T0 && !this.moved(T0, q.P, t); }   // + نفس lost وmoved بتوع honor: العلامة ماتعرضش «هتتحسب» وhonor هيرفض (كسر A2 vwin 1)
  moved(T0, P, t) { if (T0.mvP !== P.at) { T0.mvP = P.at; T0.mv = since(T0.h, P.at); } const mv = T0.mv; return (mv ? Math.max(Math.hypot(mv.x, mv.y), Math.hypot(T0.rv ? T0.rv.x : T0.vx || 0, T0.rv ? T0.rv.y : T0.vy || 0) * (t - T0.at)) : Math.max(Math.hypot(T0.vx || 0, T0.vy || 0), T0.rv ? Math.hypot(T0.rv.x, T0.rv.y) : 0) * (t - P.at)) > SHARP.still * T0.size; }   // honor وlive (كل فريم): الإزاحة بتتحسب مرة لكل كشف وماسك (التتبّع بيتعمل من جديد مع كل كشف). الشخص اتحرك من وقت الماسك أكتر من still (الإزاحة المتوسطة، أو السرعة × الوقت)
  gap() { const m = this.det.ms || 0; return Math.max(50, 1.2 * m) + 33; }   // فترة الكشف المتوقعة (detect.step: لقطة كل max(50، 1.2 × ms) + فريم)
  keepNow() { return Math.min(400, Math.max(HOLD.keep, 1.5 * this.gap())); }   // عمر الوعد: 150، أو 1.5 فترة كشف على الموبايل البطيء (الوعد بيتجدد مع كل كشف، فمايطفّيش بينهم)
  blindNow() { return Math.min(400, Math.max(SHARP.blind, 1.5 * this.gap())); }   // العلامة «هتتحسب» لسه صادقة دلوقتي؟ نفس شروط honor اللي تتعرف من غير طلقة: مفيش طلقة من أقل من rearm، والكاشف مش ساكت > blind، ووعد ≤ keep والعلامة ≤ deg من مكانه
  lower(t) { if (!EYE2.hold) return false; const a = this.det.aim, U = this.det.shown?.(); if ((U ? U.sure === 'count' : a?.sure === 'count') && !this.live(t)) { if (a?.sure === 'count') a.sure = 'seen';   /* المعروض فعلًا (det.shown): det.aim ممكن يتغيّر من غير ما الشاشة تترسم. الاسم مش dim: dim دي وقفة العين السريعة (فوق، detect.fastOn) */ const L = this.lit; if (L?.sure === 'count') { L.sure = 'seen'; L.at = t; } return true; } return false; }   // true = اتغيّرت: main يرسم العلامة تاني (aimUI) في نفس الفريم   // كل فريم (detect.step): المعروض بينزل أول ما الدليل يقدم، فمفيش «هتتحسب» معروضة وhonor هيرفضها (مراجعة Fable 2 بند 10، ومراجعة الكود بند 4)   // EYE2.hold: «هتتحسب» ومعروضة = وعد في الحلقة (hold.js). مقفول = ولا حقل جديد
  // بند 10 (EYE2.hold): steady بتطفّي لغياب دليل أحدث من الماسك، مش لوجود حركة. العلامة توعد برضه لو الماسك عمره ≤ ready − keep (فوقت الصرف بعد keep لسه ≤ ready)، والتتبّع اللي تحت العلامة شايف الشخص واقف (سرعته × العمر ≤ still × حجمه)، والمسحة تحت الحد (env). الوعد بيتصرف على الماسك ده نفسه (honor بنفس tid، وبيعيد فحص الحركة)
  calmFor(P, t, e) { const T = e.T, k = this.keepNow(); if (!T || t - this.det.at > this.blindNow() || t - P.at > SHARP.ready - HOLD.keep) return false; const v = Math.hypot(T.rv ? T.rv.x : T.vx || 0, T.rv ? T.rv.y : T.vy || 0), m = since(T.h, P.at); return (m ? Math.hypot(m.x, m.y) + v * k : v * (t - P.at + k)) <= SHARP.still * T.size; }   // الإزاحة من وقت الماسك (متوسطة) + السرعة × keep لحد الصرف؛ من غير مسار: السرعة × (العمر + keep)   // آخر كشف ≤ blind (مش «مفيش خبر من 400»)، والسرعة بعمر الماسك وقت الصرف (+ keep) عشان honor مايرفضش بمرور الوقت لوحده
  nay(k) { if (EYE2.hold || this.trace) this.no = k; return false; }   // ليه hot0 قالت لأ: مع EYE2.hold أو القياس (trace) بس
  hot0() {   // this.no = ليه لأ (للقياس بس، مراجعة بند 10): plate, old, frame, dark, move, blur, box, steady, who, rule, odd
    const P = this.plate, d = this.det, t = now(); if (this.no) this.no = null; if (!P?.box || !P.sel || !this.on) return this.nay('plate'); if (t - P.at > SHARP.count) return this.nay('old'); const o = this.offInto(P.at, this.hO ||= { x: 0, y: 0 }), x = P.vw / 2 + o.x, y = P.vh / 2 + o.y, m = P.map; if (x < m.sx || x > m.sx + m.w || y < m.sy || y > m.sy + m.h) return this.nay('frame');
    const r = radius(null, focalOf(P.vw, P.vh)), b = P.back, e = this.env(t, this.hE ||= {}), F = PIX.fall; if (e.luma >= 0 && e.luma <= F.luma) return this.nay('dark'); if (e.spd >= F.move && !(EYE2.fast && SHARP.mv && e.ang < SHARP.mvMax)) return this.nay('move'); if (e.sm >= F.blur) return this.nay('blur'); if (F.box && !this.anyBox(t, r, SHARP.box)) return this.nay(EYE2.hold || this.trace ? 'box:' + this.boxWhy(t) : 'box');   // الطلقة هترجع لـ0.8 (نفس شروط fire): العلامة ماتوعدش
    if (EYE2.fast && d.fastOn && !(t - P.at <= SHARP.every ? this.steady(P, t, r, true, this.hR ||= {}) : t - P.at <= SHARP.ready && this.steady(P, t, r, false, this.hR ||= {})) && !(EYE2.hold && HOLD.calm && this.calmFor(P, t, e))) return this.nay(EYE2.hold || this.trace ? 'steady:' + (this.sn || '?') : 'steady');   // عقد العلامة (WHO_PLAN 11.3): بتوعد بالماسك اللي الطلقة هتاخده بنفس شروط fire، ومع EYE2.hold كمان بـcalm (الشخص واقف والوعد بيتصرف على الماسك ده)
    if (EYE2.hold) { if ((d.roster?.length || 0) >= 2 && !(d.aim?.who && d.aim.status === 'enemy') || d.aim?.status === 'unsure' || d.aim?.status === 'stranger' || d.aim?.status === 'ally') return this.nay('who');   /* «مش متأكد مين» أو «غريب» أو حليف = مفيش ضرر، فالعلامة ماتوعدش */ const L = P.hmL ||= this.mates(P) /* ناس الماسك مرة لكل ماسك */; if (pointAt(P, x, y, r, L, d.zoneAt, null /* من غير «اللاعب المتوقع» (aim): قاعدته برّه بوابة اللازق لحد ما تتحسم، فالعلامة ماتوعدش بيه لوحده */) !== 'hit') return this.nay('rule');
      const spr = HOLD.spread === 'cone' ? d.spread?.() ?? this.spr ?? 0 : 0; if (spr > 0) { const R = spr * focalOf(P.vw, P.vh); for (let k = 0; k < 4; k++) if (pointAt(P, x + (k === 0 ? R : k === 1 ? -R : 0), y + (k === 2 ? R : k === 3 ? -R : 0), r, L, d.zoneAt, null) !== 'hit') return this.nay('cone'); }   /* HOLD.spread = 'cone' («فتح من غير ضمان التشتيت»، مش زي المنشور بالحرف: الوعد لسه بيتجاوز fall): العلامة توعد بس لو حرف مخروط تشتيت السلاح الحالي (d.spread من main، وإلا آخر طلقة) على الجسم بـ4 نقط. جسم مش محدّب ممكن يفوّت رشّة: بتتعدّ كسر في tally عادي (مفيش رجوع لنقطة العلامة في cone) */ if (d.odd?.(P.stood ||= stand(P.box, m))) return this.nay('odd'); return true; }   // العلامة = حكم الطلقة نفسه (pointAt = judge بالهيكل والـpair واللاعب المتوقع)، مش نسخة أشد. غرفة 3+ (خصمين أو أكتر): «هتتحسب» بس لما الهوية محسومة (look حاططها enemy)
    const mul = P.mul ? disc(P.mul, m, x, y, r) : b?.plate.mul ? older(P, x, y, r) : null, u = P.u || 0;
    const s0 = disc(P.sel, m, x, y, r); return rule(s0, mul, false, false, u, darkOf(P.luma, u, (P.box.y1 - P.box.y0) / P.vh)) === 'hit' && !lowCut(P, s0) && !torchCut(P, s0, mul, false) && !d.odd?.(P.stood ||= stand(P.box, m));   // من غير EYE2.hold: الأصل + قاعدة الصندوق الضعيف بتاعة judge (lowCut، EYE2.part بس: المقفول = الأصل بالحرف). القياس: لأ من غير سبب = rule أو odd أو low
  }

  // Cue.off في مكان ثابت
  offInto(t, out) { const m = this.det.map, f = focalOf(m.vw, m.vh), d = this.det.drift?.(t); if (d && d.z < -.5) { out.x = f * d.x / -d.z; out.y = -f * d.y / -d.z; } else { out.x = 0; out.y = 0; } return out; }
  // نفس gate(t, [نص الكادر], r, age) !== null، من غير قايمة ولا objects
  boxWhy(t) { const d = this.det, m = d.map, B = (d.boxes || []).filter(b => t - b.at < Math.max(d.fresh, SHARP.keep)); if (!B.length && !(t - d.at < d.fresh && d.tracks.length)) return 'none'; return B.some(b => d.boxOdd(b, m.vw, m.vh)) || d.tracks.some(q => d.odd(q.o)) ? 'odd' : 'off'; }   // للعدّ بس (مراجعة Fable بند 5): مفيش صندوق / مش على النقطة / odd
  anyBox(t, r, age) {
    const d = this.det, m = d.map, cx = m.vw / 2, cy = m.vh / 2, fast = EYE2.fast && d.fastOn, win = fast ? Math.max(age, d.fresh, SHARP.keep) : SHARP.box, g = this.hG ||= { x0: 0, y0: 0, x1: 0, y1: 0, score: 0 }, o = this.hQ ||= { x: 0, y: 0 };
    if (fast) for (const b of d.boxes) if (t - b.at < win && (SHARP.bare || b.sk)) { const p = d.pan(b.at, t), dt = Math.max(0, Math.min(300, t - b.at)), X = p.x + (b.vx || 0) * dt, Y = p.y + (b.vy || 0) * dt; g.x0 = b.x0 + X; g.y0 = b.y0 + Y; g.x1 = b.x1 + X; g.y1 = b.y1 + Y; g.score = b.score; if (!d.boxOdd(g, m.vw, m.vh) && in4(g.x0, g.y0, g.x1, g.y1, cx, cy, r)) return true; }   // detect.ahead
    if (t - d.at < win) { this.offInto(d.at, o); for (const q of d.tracks) { if (d.odd(q.o) || !SHARP.bare && q.o.boxed) continue; const B = q.o.box, M = q.o.m, e = q.o.torso * SHARP.pad, v = Math.hypot(q.vx, q.vy) / q.size * 500, k = Math.max(0, Math.min(1, (v - .2) / .2)), X = q.vx * k * (t - d.at) - o.x, Y = q.vy * k * (t - d.at) - o.y; if (in4(M.sx + (B[0] - e) * M.k + X, M.sy + (B[1] - e) * M.k + Y, M.sx + (B[2] + e) * M.k + X, M.sy + (B[3] + e) * M.k + Y, cx, cy, r)) return true; } }   // glide
    const P = this.plate; if (P && t - P.at < age) { this.offInto(P.at, o); for (const b of P.boxes) if (t - (b.born ?? P.at) < age && in4(b.x0 - o.x, b.y0 - o.y, b.x1 - o.x, b.y1 - o.y, cx, cy, r)) return true; }
    return false;
  }
  // سرعة الشخص اللي تحت العلامة (بكسل كادر في المللي)، بنفس سماح الرعشة بتاع detect.moved
  glide(t) { if (!t) return { x: 0, y: 0 }; const v = Math.hypot(t.vx, t.vy) / t.size * 500, k = Math.max(0, Math.min(1, (v - .2) / .2)); return { x: t.vx * k, y: t.vy * k }; }
  // صندوق شخص تحت العلامة عمره قليل، في كادر دلوقتي: من هيكل العين السريعة أو من كاشف حكم قريب. born: وقت ما اتشاف فعلًا
  gate(t, pts, r, age = SHARP.box, mine = false) {   // mine: من العين السريعة بس، من غير صناديق الحكم
    const d = this.det, m = d.map, L = [], c = { x: m.vw / 2, y: m.vh / 2 }, add = (b, at, v) => { const o = this.off(at), x = v.x * (t - at) - o.x, y = v.y * (t - at) - o.y; L.push({ ...b, x0: b.x0 + x, x1: b.x1 + x, y0: b.y0 + y, y1: b.y1 + y }); };
    const fast = EYE2.fast && d.fastOn, win = fast ? Math.max(age, d.fresh, SHARP.keep) : SHARP.box;   // العين السريعة: الهيكل بيتحدّث أقل (الكاشف واخد دور)، فالصندوق بيعيش قد لقطة 0.8 أو ذاكرة الصناديق (الأطول)، والصناديق نفسها متوقّعة لحد دلوقتي (ahead). ده مكان الشخص بس: الحكم من ماسك الكادر نفسه
    if (fast) for (const b of d.boxes) if (t - b.at < win && (SHARP.bare || b.sk)) { const g = d.ahead(b, t); if (!d.boxOdd(g, m.vw, m.vh)) L.push({ ...g, born: b.at }); }
    const nD = L.length;   /* guestfast: من هنا لـnT صناديق الهيكل (wrap) */
    if (t - d.at < win) for (const q of d.tracks) { if (d.odd(q.o) || !SHARP.bare && q.o.boxed) continue; const [x0, y0, x1, y1] = q.o.box, M = q.o.m, e = q.o.torso * SHARP.pad; add({ x0: M.sx + (x0 - e) * M.k, x1: M.sx + (x1 + e) * M.k, y0: M.sy + (y0 - e) * M.k, y1: M.sy + (y1 + e) * M.k, score: 1, born: d.at, fast: !q.o.boxed }, d.at, this.glide(q)); }
    const nT = L.length;
    const P = mine ? null : this.plate; if (P && t - P.at < age) for (const b of P.boxes) if (t - (b.born ?? P.at) < age) add({ ...b, born: b.born ?? P.at }, P.at, { x: 0, y: 0 });
    this.wrapped = fast && wrap(L, nD, nT, m.vh) > 0; return pick(L, c, pts, r);
  }
  // EYE2.redoNear: مين تحت العلامة اتغيّر بين كادر at ووقت الضغطة t؟ (حد دخل تحتها أو خرج، وفيه اتنين أو أكتر حواليها). الكادر القديم بيتقري بتزحيق حركة شخص واحد (v زي on في fire)، فالتاني اللي ماشي بسرعة غيرها بيبقى مكانه غلط
  // بيقول «نعم» بزيادة: التمن شغلانة، مش حكم. مفيش لقطة هيكل قريبة أو حد لوحده = لأ
  turned(t, at, v) {
    const d = this.det, [far, half, min, twin] = SHARP.crowd; if (t <= at || t - d.at >= SHARP.stale) return false; const X = d.map.vw / 2 + this.off(d.at).x; let n = 0, yes = false;
    for (const q of d.tracks) { if (!q.o?.box || d.odd(q.o) || q.ghost || q.o.boxed && d.tracks.some(p => p !== q && !p.o?.boxed && Math.hypot(p.x - q.x, p.y - q.y) < twin * Math.max(p.size, q.size))) continue; const g = this.glide(q), a = (q.x + g.x * (t - d.at) - X) / q.size, b = a - (g.x - v.x) * (t - at) / q.size, A = Math.abs(a), B = Math.abs(b); if (Math.min(A, B) >= far) continue; n++; if (A <= half !== B <= half && Math.abs(a - b) >= min) yes = true; }
    return n > 1 && yes;
  }
  // لقطة كاملة للحظة الضغط: مين فين، وحكم العين السريعة عليه، وهيكله لو القصّة مالهاش هيكل
  snap() {
    const d = this.det, s = super.snap(), m = d.map, b = this.off(d.at), c = { x: m.vw / 2 + b.x, y: m.vh / 2 + b.y }; s.on.forEach((q, i) => { q.o = d.people[i]; q.v = d.identify(q.o); });
    s.fast = now() - d.at > d.fresh ? [] : d.people.map(o => { const v = d.moved(o); return { o, X: c.x - v.x * m.k, Y: c.y - v.y * m.k }; });
    const at = t => Math.hypot(t.x - c.x, t.y - c.y) / t.size; s.v = this.glide(now() - d.at < SHARP.stale ? [...d.tracks].sort((a, b) => at(a) - at(b)).find(t => at(t) < 1.5) : null); return s;
  }

  // ---------- الطلقة ----------
  fire(w, spread, done) {
    const T = this.pressT();   // EYE2.hold: وقت اللمسة نفسها (det.pressAt من main، e.timeStamp بحارس)، وإلا دلوقتي
    if (EYE2.hold) { const ps = this.det.pressShown; this.det.pressShown = null; const U = ps ?? this.det.shown?.(); if (U ? U.sure === 'count' : this.live(T)) done = this.tally(done);   /* e/speed 3: main بيحط det.pressShown = العلامة قبل reticle.fired (اللي بتنزّل count لـseen)، وإلا shown() زي الأول */ this.prevShot = this.shotAt ?? -1e9; this.shotAt = T; const a = this.det.aim, L = this.lit; if (a?.sure === 'count') a.sure = 'seen'; if (L) { if (L.sure === 'count') { L.sure = 'seen'; L.at = T; } L.up = Math.max(L.up, T); } }   // عدّاد العقد (WHO 11.3): الضغطة والعلامة «هتتحسب» معروضة فعلًا (det.shown = reticle.shown من الـDOM، وإلا live). وبعد أي طلقة العلامة بتنزل لـ«شايف» ومفيش طلوع قبل rearm
    if (EYE2.hold) { this.spr = spread || 0; const m = this.stat.sm ||= [[], []]; m[0].push(this.smear(T)); m[1].push(this.smear(T - 100)); if (m[0].length > 200) { m[0].shift(); m[1].shift(); } }   // سطر التجربة: مسحة الجيرو لحظة الضغط وقبلها بـ100 مللي
    FL.eyeRoom?.(this.det); const d = this.det, t = this.lastShot = T; this.stat.press = (this.stat.press || 0) + 1; if (!this.on || !d.map) { this.stat.lvl = (this.stat.lvl || 0) + 1; return super.fire(w, spread, EYE2.alike ? h => done(this.gateOld(h)) : done); }
    // الرجوع لـ0.8 بالظبط (نفس main.js لما الحكم بالبكسل مقفول): الكشف العادي، ولو مالقاش حد قصّتين Cue لو det.crops() (زي cueOn)
    // ومفيش صندوق تحت العلامة من العين السريعة أو الكاشف (نفس نافذة push) = الحكم هيسأل الكاشف على كادر قديم: برضه 0.8
    // نفس سحبات التشتيت للحكم بالبكسل وللرجوع لـ0.8: الطلقة واحدة مهما كان مين بيحكم
    const U = Array.from({ length: 2 * (w.pellets || 1) }, () => Math.random()), again = () => { let i = 0; return () => i < U.length ? U[i++] : Math.random(); };
    const { videoWidth: vw, videoHeight: vh } = d.v, f = focalOf(vw, vh), pts = rays(w, spread, f, again()), r = radius(w, f), cheap = t - this.lastJob < SHARP.spray, box = this.gate(t, pts, r, cheap ? SHARP.far : SHARP.box);
    if (this.wrapped && box) this.stat.wrap = (this.stat.wrap || 0) + 1;   /* guestfast: طلقات صندوقها اتوسّع (سطر التجربة) */
    let pre = null; const e = this.why = this.env(t), F = PIX.fall, fast = EYE2.fast && d.fastOn, fall = e.luma >= 0 && e.luma <= F.luma ? 'dark' : e.spd >= F.move && !(EYE2.fast && SHARP.mv && e.ang < SHARP.mvMax) ? 'move' : e.sm >= F.blur ? 'blur' : F.box && !box && (!EYE2.part || (pre = this.asked(t, f))?.none) ? 'box' : null;   /* هـ7ب (EYE2.part): مفيش صندوق تحت العلامة = الكاشف بيتسأل (والضعيف بيتقبل)، ولو مالقاش حاجة خالص الطلقة بتاخد حكم 0.8 (old) زي الرجوع */
    if (EYE2.hold && this.byHold(t, w, spread, done, pts, r, fall, again)) return true;   // الوعد، أو الهزّة: ماسك نضيف أو فريم أنضف (hold.js)
    if (EYE2.hold && (fall === 'blur' || fall === 'move') && !this.strict(box)) { this.fallen = fall; this.backBy(fall, e); this.hs().none++; this.dimAt = t; safe(done, null); return true; }   // بند 7: الرجوع لـ0.8 في الهزّة أضيق (strict)، وإلا «مفيش حكم» = مااتحسبتش
    this.fallen = fall; if (fall) { this.backBy(fall, e); if (fall !== 'box') this.dimAt = t; const h = d.shoot(w, spread, again()); if (h) { done(EYE2.who ? recall(h, d.look()?.o, d) : h); return true; } /* هـ2: الهوية من الاعتقاد المخزّن على التتبع لما الحكم بالبكسل يرجع لـ0.8 */ return !!d.crops?.() && this.v08.fire(w, spread, EYE2.alike ? h => done(this.gateOld(h)) : done); }   // القصّات بنفس شرط main.js وهو مقفول (مكان public: لأ)
    const snap = this.snap(); this.stat.shots++;
    const shot = { t, pts, r, snap, old: d.shoot(w, spread, again()), ...EYE2.part && !box && { bare: true }, done: h => { this.stat.late.push(now() - t); if (this.stat.late.length > 200) this.stat.late.shift(); safe(done, h); } };
    const on = at => { const o = this.off(at), dt = t - at; return { ...shot, o: { x: o.x - snap.v.x * dt, y: o.y - snap.v.y * dt } }; }, P = this.plate;   // العلامة فين في كادر أقدم: لفّة الموبايل ناقص حركة الهدف
    const turned = at => EYE2.redoNear && this.turned(t, at, snap.v), was = !!P && turned(P.at), use = age => P && t - P.at <= age && (P.box || !P.warm) && this.holds(P, on(P.at));   // was: الحكم الجاهز اتاخد والعلامة على حد تاني. مش بيمنع: طابور فيه حكمين أو أكتر (موبايل بطيء) = الطلقة بتلحق آخرهم (L.at(-1)، لحد stale) وتستناه، والميزانية خلصت = الجاهز زي المقفول. ومابيغطيش الوعد (byHold) ولا السؤال المقدّم (pre.job)
    if (pre?.job) { this.stat.early = (this.stat.early || 0) + 1; pre.job.shots.push(on(pre.job.at)); return true; }   // هـ7ب: سؤال الكاشف المقدّم لسه شغّال على نفس الحتة: الطلقة بتلحقه
    // العين السريعة: الضغطة بتلاقي حكم التسخين جاهز (ready)، أو بتلحق تسخين شغّال دلوقتي بدل ما تستنى حكم جديد ورا الكشف العادي
    if (!was && (use(SHARP.every) && (!fast || this.steady(P, t, r, true)) || fast && P?.box && this.steady(P, t, r) && use(SHARP.ready))) { this.stat.reuse++; if (P.warm) this.stat.ready = (this.stat.ready || 0) + 1; this.settle(on(P.at), P); return true; }
    const L = this.jobs.filter(j => !j.end && !j.warm), hot = fast && this.jobs.find(j => j.warm && j.run && !j.end && t - j.at <= SHARP.ready && !turned(j.at) && this.steady(j, t, r, t - j.at <= SHARP.every)) /* تسخين شغّال على كادر أقدم من every: نفس شرط الماسك الجاهز */, live = L.find(j => t - j.at <= SHARP.join && !turned(j.at)) || (L.length > 1 && t - L.at(-1).at <= SHARP.stale ? L.at(-1) : null) || hot; if (live) { this.stat.joined++; const s = on(live.at); live.shots.push(s); live.pts.push(...pts.map(p => ({ x: p.x + s.o.x, y: p.y + s.o.y }))); return true; }
    if (!this.pay(t)) { this.stat.refused++; if (use(SHARP.stale)) this.settle(on(P.at), P); else { this.stat.bud = (this.stat.bud || 0) + 1; this.give(shot, shot.old, 'old'); } return true; }
    if (!this.push(t, pts, r, false, { ...shot, o: { x: 0, y: 0 } }, cheap, pre?.box ?? box)) { this.stat.skip++; if (use(SHARP.stale)) this.settle(on(P.at), P); else { this.stat.bud = (this.stat.bud || 0) + 1; this.give(shot, shot.old, 'old'); } return true; }
    this.jobs = this.jobs.filter(j => !j.warm || j.run || j.at === t || void j.pic?.then(shut, () => { })); this.lastJob = t; if (cheap) this.stat.cheap++; this.pump(); return true;   // التسخين اللي اتشال من غير تشغيل: الـbitmap بتاعه يتقفل (كان بيستنى الـGC، مرشّح لطلوع الذاكرة البطيء)
  }
  // false = مفيش حكم: رشّة مفيهاش صندوق تحت العلامة، والكاشف لسه سائل من أقل من scan
  push(t, pts, r, warm, shot, cheap = false, had) {
    // في الرشّة صندوق الكاشف بيعيش لحد far بتزحيق لفّة الموبايل. had = الصندوق اللي fire جابته بنفس النافذة
    const box = had !== undefined ? had : this.gate(t, pts, r, cheap ? SHARP.far : SHARP.box); let ask; if (!box && !warm) { if (cheap && t - this.scanAt < SHARP.scan) return false; this.scanAt = t; if (cheap) ask = this.scanN++; }
    const v = this.det.v, pic = CAM2.crop ? grab(v) : createImageBitmap(v), last = [...this.jobs].reverse().find(j => j.big) || this.lastBig; pic.catch(() => { }); let back = null;
    const ref = EYE2.fast && this.det.fastOn ? this.ref(t) : null, g = shot?.snap.v || { x: 0, y: 0 }, shift = at => { const o = this.off(at); return { x: o.x - g.x * (t - at), y: o.y - g.y * (t - at) }; }, Q = this.plate;
    if (last && t - last.at < (cheap ? SHARP.far : SHARP.back)) back = { job: last, ...shift(last.at) };
    // رشّة على صندوق من الكاشف: هيكل الحكم اللي فات بنفس التزحيق بدل هيكل جديد
    const src = Q?.people?.length ? { people: Q.people, at: Q.at, x: 0, y: 0 } : Q?.mates, q = Q && shift(Q.at), mates = cheap && box && !box.fast && src && t - src.at < SHARP.far ? { people: src.people, at: src.at, x: q.x + src.x, y: q.y + src.y } : null;   // وهيكل متورّث من حكم رخيص قبله: التزحيقين على بعض
    this.jobs.push({ at: t, pic, pts: [...pts], r, warm, vw: v.videoWidth, vh: v.videoHeight, zoom: this.det.zoom, box, ask, cheap, mates, smear: EYE2.hold ? this.rel(t, g) : Math.max(this.smear(t), EYE2.fast && SHARP.mv ? Math.hypot(g.x, g.y) * expoNow() : 0), back,   /* الهدف المتحرك: مسحته على الكادر (سرعة التتبّع × زمن التعريض) بتتعامل زي مسحة الجيرو */ big: !back, ref, shots: shot ? [shot] : [], end: false }); return true;
  }
  // اللي بيقرر الرجوع لـ0.8: ضلمة الكادر من الكشف العادي، وسرعة الهدف تحت العلامة من التتبع (عرض كادر في الثانية، بعد ما لفّة الموبايل اتشالت)، ومسحة الجيرو
  // out: مكان ثابت (hot)، وغير كده object جديد (fire بيخزّنه في this.why). من غير مصفوفات: الأقرب لنص الكادر من اللي العلامة جوه صندوقه، والأول لو متساويين (زي sort الثابت)
  env(t, out = {}) {
    const d = this.det, vw = d.v.videoWidth, vh = d.v.videoHeight, cx = vw / 2, cy = vh / 2; let T = null, best = Infinity;
    if (t - d.at < SHARP.stale) for (const q of d.tracks) { if (!q.o?.box || !q.o.m || d.odd(q.o)) continue; const B = q.o.box, M = q.o.m, e = q.o.torso * SHARP.pad; if (!(cx > M.sx + (B[0] - e) * M.k && cx < M.sx + (B[2] + e) * M.k && cy > M.sy + (B[1] - e) * M.k && cy < M.sy + (B[3] + e) * M.k)) continue; const a = Math.hypot(q.x - cx, q.y - cy) / q.size; if (a < best) { best = a; T = q; } }   // الشخص اللي العلامة جوه صندوقه
    out.luma = d.luma ?? -1; out.spd = T ? Math.hypot(T.vx || 0, T.vy || 0) * 1000 / vw : 0; out.sm = out.pan = this.smear(t); out.ang = out.spd + out.sm * 1000 / (expoNow() * vw);
    if (EYE2.hold) out.T = T;
    if (EYE2.hold && T) { const E = expoNow(), p = this.panInto(t - E, t, this.hP1 ||= { x: 0, y: 0 }); out.sm = Math.hypot(p.x + (T.vx || 0) * E, p.y + (T.vy || 0) * E); out.pan = Math.hypot(p.x, p.y); out.spd = out.ang = out.sm * 1000 / (E * vw); }   // EYE2.hold (مراجعة بند 5): المسحة على الهدف نفسه = لفّة الموبايل + حركته كمتجه × التعريض. اللي بيتابع خصم ماشي هدفه حاد والخلفية بس اللي ممسوحة
    return out;   /* ang: السرعة الزاوية كلها (الهدف + لفّة الموبايل) بعرض كادر في الثانية، لحد mvMax في العين السريعة */
  }
  // المسحة على الكادر (بكسل) لحظة t: لفّة الموبايل في زمن التعريض، من الجيرو. من غير جيرو: صفر
  // وقت الضغطة: main بيحط det.pressAt (e.timeStamp لو معقول وأقدم من دلوقتي بأقل من 250 مللي) قبل fire، وبيتمسح هنا. مقفول أو مش موجود = now() بالحرف
  pressT() { const n = now(); if (!EYE2.hold) return n; const d = this.det, p = d.pressAt; d.pressAt = null; return typeof p === 'number' && p <= n && p > n - 250 ? p : n; }
  rel(t, g) { const E = expoNow(), p = this.panInto(t - E, t, this.hP2 ||= { x: 0, y: 0 }); return Math.hypot(p.x + g.x * E, p.y + g.y * E); }   // مسحة الهدف (EYE2.hold): لفّة + حركة الهدف كمتجه × التعريض
  panInto(a, b, out) { const v = this.det.v, f = focalOf(v.videoWidth, v.videoHeight), d = this.det.drift?.(a, b); if (d && d.z < -.5) { out.x = -f * d.x / -d.z; out.y = f * d.y / -d.z; } else out.x = out.y = 0; return out; }   // det.pan بمخرج ثابت (من غير object كل فريم)
  smear(t) { const d = this.det.drift?.(t - expoNow(), t), v = this.det.v; return d && d.z < -.5 && v?.videoWidth ? focalOf(v.videoWidth, v.videoHeight) * Math.hypot(d.x, d.y) / -d.z : 0; }
  // بعد كل كشف عادي، أو فورًا لو الـworker فاضي. لو الموديلات لسه بتوصل: نفس pump بتاع Cue
  async pump() {
    const j = this.jobs.find(j => !j.end && j.pic), d = this.det; if (this.v08.jobs.some(q => !q.end) && !d.busy && !d.checking) return this.v08.pump(); if (now() - this.since >= SHARP.hold && this.due()) return this.feed(); if (!j) { if (this.jobs.some(j => !j.end)) return super.pump(); return this.feed(); } if (d.busy || d.checking) return; d.busy = j.run = true; let P = null;
    try {
      const bmp = await within(j.pic).catch(() => null), t = now(); if (bmp && this.on && t - j.at < SHARP.stuck) {
        const B = j.back?.job.plate, ok = B?.mul && B.box, mul = this.tier === 'full' && !ok, res = await d.ask({ t: 'sharp', bmp, vw: j.vw, vh: j.vh, zoom: j.zoom, pts: j.pts, r: j.r, box: j.box, mul, pose: !j.warm && !(j.cheap && (j.box?.fast || j.mates)), ask: j.ask, max: PIX.max, smear: j.smear, v: V, ...EYE2.part && { low: PIX.low, ...PIX.tight && { tight: true } }, ...EYE2.zoom && { fine: [PIX.zoom, PIX.zoomIf] }, ...EYE2.who && { who: true, ...CAM2.torch && { bg: true } }, ...(EYE2.face || EYE2.hand || EYE2.big) && { parts: { face: !!(EYE2.face && this.have.face), hand: !!(EYE2.hand && this.have.hand && this.tier === 'full'), big: !!(EYE2.big && this.have.big && this.tier === 'full' && !j.pre && !j.warm),   /* الخفيف: الوش بس */ warm: !!j.warm } }, ...EYE2.tri && { tri: this.tier === 'full' && this.have.tri ? 1 : 0, tid: this.tid = (this.tid || 0) + 1, twarm: j.warm ? 1 : 0 } }, moves(bmp), 4000, 'sharp stuck'), ms = now() - t;
        const { t: _, lost, ...r } = res; if (lost?.length) this.fell(lost); else { P = { ...r, at: j.at, warm: j.warm, vw: j.vw, vh: j.vh, tier: r.mul || ok && this.tier === 'full' ? 'full' : 'light', back: !r.mul && ok && this.tier === 'full' ? { plate: B, x: j.back.x, y: j.back.y } : null, mates: r.people ? null : j.mates, ref: j.ref }; if (d.torchLit?.(j.at)) P.torch = true; if (P.box) P.boxes = P.boxes?.length ? P.boxes : P.box.low ? [] : [P.box];   /* الصندوق الضعيف (هـ7ب) للقصّة بس، مش مكان شخص للعين السريعة */
        // stat.part: الوقت بيروح فين، مجموع وعدد لكل مرحلة من الـworker
        this.ms = this.ms ? this.ms * .8 + ms * .2 : ms; this.tank -= ms; this.stat.jobs++; for (const [k, v] of Object.entries({ ...r.ms, all: ms, ...j.warm && { warm: ms } })) { const q = this.stat.part[k] ||= [0, 0]; q[0] += v; q[1]++; } if (P.box && !j.warm) { const L = this.times[r.mul ? 'full' : 'light']; L.push(ms); if (L.length > 9) L.shift(); } j.plate = P; j.back = null; if (r.mul) this.lastBig = j; if (!this.plate || this.plate.at < P.at) this.plate = P; if (EYE2.who && j.warm && !P.box?.by) whoLearn(P, d); if (j.pre) this.pre = { at: j.at, box: P.box ? { ...P.box } : null }; }
      } else shut(bmp);
    } catch (e) { console.warn(e); const was = this.sick(); if (!j.warm) this.bad++; if (this.bad > 1) this.badAt = now(); if (!was && this.sick()) this.stat.sick = (this.stat.sick || 0) + 1; setTimeout(() => d.check()); }   // bad: رميات طلقات ورا بعض (التسخين مايتحسبش، وحكم ناجح بيصفّره). اتنين = 0.8 لحد المحاولة الجاية (sick في cue.js) أو worker جديد
    if (P) this.bad = 0;
    if (P && EYE2.hold) P.sm = j.smear;   // مسحة الكادر ده وقت ما اتاخد: «ماسك نضيف» للهزّة
    d.busy = false; j.end = true; this.jobs = this.jobs.filter(q => q !== j); for (const s of j.shots.splice(0)) P ? this.settle(s, P) : this.give(s, s.old, 'old'); clearTimeout(this.sweep); this.sweep = setTimeout(() => this.wipe(), 1000);
    if (this.jobs.length && now() - d.last < 250) this.pump();   // اللي مستني يكمّل على طول، إلا لو العين السريعة ليها دور
  }
  // ---------- EYE2.hold (hold.js) ----------
  // stat.vow = { n, hit }: طلقات جت بعد «هتتحسب» بأقل من HOLD.keep، وكام منها اتحسبت. كسر العقد = (n − hit) / n (مفيش رد = fire رجّعت false = ماتحسبتش بالبكسل). للوحة /next/، أرقام بس
  tally(done) { const s = this.stat.vow ||= { n: 0, hit: 0 }; s.n++; return h => { if (h && h.why !== 'cover' && (!h.result || h.result === 'hit') && (this.det.room?.() ? h.status === 'enemy' : h.status !== 'unsure' && h.status !== 'stranger')) s.hit++;   /* مش متأكد مين أو غريب = مفيش ضرر = العقد اتكسر */ done(h); }; }
  unvow() { if (this.ring) { this.ring = null; this.ri = -1; this.vowAt = -1e9; this.lit = null; } }   // الحلقة ماسكة ماسكات: تتصفّر مع wipe وdrop وworker جديد
  hs() { return this.stat.kept ||= { vow: 0, clean: 0, luck: 0, late0: 0, none: 0, spr: 0, rearm: 0 }; }
  // ناس الهيكل لماسك (زي settle من غير لقطة العين السريعة): هيكل القصّة نفسها، أو المتورّث من حكم رخيص
  mates(P) { const d = this.det; return (P.people ? P.people.map(o => ({ o, x: 0, y: 0 })) : P.mates ? P.mates.people.map(o => ({ o, x: P.mates.x, y: P.mates.y })) : []).filter(q => !d.odd(q.o)); }
  // الطلقة دي بتتحكم هنا؟ (1) وعد معروض ساري والعلامة على 0.45° منه: على ماسكه (hold.js kept). (2) بعدين (HOLD.clean وHOLD.wait، مقفولين): الهزّة. غير كده false = fire تكمّل زي ما هي
  byHold(t, w, spread, done, pts, r, fall, again) {   // مش held: ده اسم طابور الضربات المعلّقة (هـ2، drain)
    const q = kept(this, t); if (q && this.honor(q, t, w, spread, done, pts, r, again)) return true; if (fall !== 'blur' || !HOLD.clean && !HOLD.wait) return false;
    const d = this.det, F = PIX.fall, P = this.plate, st = this.hs(), Q = HOLD.clean && P?.box && (P.sm ?? Infinity) < F.blur && t >= P.at && t - P.at <= HOLD.clean && (P.ref ? this.steady(P, t, r, false) : (this.why?.spd ?? 0) < F.move) ? P : null;
    if (!Q) { if (!HOLD.wait) return false; this.stat.shots++; this.luck(t, w, spread, done, pts, r, again); return true; }
    const snap = this.snap(), o0 = this.off(Q.at), dt = t - Q.at, o = { x: o0.x - snap.v.x * dt, y: o0.y - snap.v.y * dt };   // زي on() في fire: لفّة الموبايل ناقص حركة الهدف
    if (Math.hypot(o.x, o.y) > HOLD.cap * Math.PI / 180 * focalOf(Q.vw, Q.vh) || !this.holds(Q, { o, r })) return false; this.stat.shots++; st.clean++; if (Q.ref) st.cleanR = (st.cleanR || 0) + 1; else st.cleanN = (st.cleanN || 0) + 1;   /* مراجعة Fable 2 بند 19: بـref (steady) ولا من غير (الجيرو بس) */   // سقف التعويض بالزاوية (مراجعة 11.4): غلط LAG أو سرعة الهدف بيكبر مع الإزاحة
    this.settle({ t, pts, r, snap, old: d.shoot(w, spread, again()), o, done: this.late(t, done) }, Q); return true;
  }
  // الوعد بيتصرف: الحكم على الماسك نفسه عند مكان العلامة لحظة الوعد. المنطقة والهوية وقت الضغط
  // بيتصرف مرة واحدة (q.used)، وبس لو الشخص اللي اتوعد عليه لسه تحت العلامة: نفس التتبّع (tid) ونفس الهوية لو كانت معروفة، وفي غرفة 3+ الهوية محسومة دلوقتي كمان. غير كده false = الحكم العادي
  honor(q, t, w, spread, done, pts, r, again) {
    const d = this.det, P = q.P, T0 = this.why?.T, a = d.look(), id = a?.who?.id ?? a?.ally?.id ?? null;   /* الهوية دلوقتي (look)، مش آخر كشف */ const st = this.hs(), why = q.used ? 'used' : q.tid == null || T0?.tid !== q.tid ? 'lost' : q.who != null && id !== q.who || (d.roster?.length || 0) >= 2 && !(id != null && a.status === 'enemy') ? 'who' : null; if (why) { st[why] = (st[why] || 0) + 1; return false; }   // ليه وعد ساري مااتصرفش (stat.kept.lost/who/moved): أرجح طرق كسر العقد
    if (t - (this.prevShot ?? -1e9) < rearm()) { st.rearm = (st.rearm || 0) + 1; return false; }   // طلقة قبلها من أقل من rearm (رشّة): الطلقة دي بالتشتيت العادي
    if (t - d.at > this.blindNow()) { st.blind = (st.blind || 0) + 1; return false; }   // مفيش خبر من الكاشف من أكتر من blind: مانعرفش الشخص لسه واقف
    if (this.moved(T0, P, t)) { st.moved = (st.moved || 0) + 1; return false; }   /* الإزاحة نفسها من وقت الماسك (مسار hold)، وإلا السرعة الخام × العمر */   // الشخص اتحرك بعد الوعد أكتر من still من عمر الماسك: الدقة قبل العقد (الكسر بيتعدّ في stat.vow)
    q.used = true; const snap = this.snap(); this.stat.shots++; this.hs().vow++;
    this.settle({ t, pts, r, snap, old: d.shoot(w, spread, again()), o: { x: q.x - P.vw / 2, y: q.y - P.vh / 2 }, vow: true, done: this.late(t, done) }, P); return true;
  }
  // بند 7: 0.8 في الهزّة والحركة بس لو الهيكل تحت العلامة نفسها من غير سماح (slack 0)، وشخص معروف هناك من قبل المسحة: صندوق (gate) أو تتبّع اتشاف مرتين
  strict(box) { const d = this.det, a = d.look(); if (!a) return true; const c = d.cross(), m = d.moved(a.o); return !!d.zoneAt(a.o, c.x - m.x, c.y - m.y, 0) && (!!box || d.tracks.some(q => q.o === a.o && q.w > 1)); }   // مفيش حد خالص: 0.8 هيرجّع null لوحده
  late(t, done) { return h => { this.stat.late.push(now() - t); if (this.stat.late.length > 200) this.stat.late.shift(); safe(done, h); }; }
  // الهزّة ومفيش ماسك نضيف: نستنى لحد HOLD.wait فريم مسحته تحت الحد، والعلامة متزحّقة بالجيرو لمكانها لحظة الضغطة (وبحركة الهدف). مالقيناش: 0.8 زي fire بالظبط
  luck(t, w, spread, done, pts, r, again) {
    const d = this.det, F = PIX.fall, st = this.hs(), old = () => { st.late0++; this.stat.back.blur++; this.fallen = 'blur'; this.dimAt = t; const h = d.shoot(w, spread, again()); if (h) return safe(done, EYE2.who ? recall(h, d.look()?.o, d) : h); if (!(d.crops?.() && this.v08.fire(w, spread, EYE2.alike ? h => done(this.gateOld(h)) : done))) safe(done, null); };
    const go = () => {
      const t2 = now(), calm = this.smear(t2) < F.blur; if (!calm && t2 - t < HOLD.wait) return void setTimeout(go, HOLD.tick); if (!calm || !this.on || !d.map) return old();
      const snap = this.snap(), g = d.drift?.(t2, t), f = focalOf(d.v.videoWidth, d.v.videoHeight), o = g && g.z < -.5 ? { x: f * g.x / -g.z + snap.v.x * (t2 - t), y: -f * g.y / -g.z + snap.v.y * (t2 - t) } : { x: 0, y: 0 }, P2 = pts.map(p => ({ x: p.x + o.x, y: p.y + o.y })), box = this.gate(t2, P2, r);
      if (!box && !EYE2.part) return old(); st.luck++;
      const shot = { t, pts, r, snap, old: d.shoot(w, spread, again()), o, ...EYE2.part && !box && { bare: true }, done: this.late(t, done) };
      if (!this.push(t2, P2, r, false, shot, false, box)) return this.give(shot, shot.old, 'old'); this.lastJob = t2; this.pump();
    };
    setTimeout(go, HOLD.tick);
  }
  // الماسكات واللقطات مابتعيشش بعد الضرب
  wipe() { if (this.jobs.length) return; this.unvow(); this.plate = this.lastBig = null; this.dwell = null; }

  // ---------- الحكم ----------
  // العلامة لسه جوه اللي الحكم ده شافه؟ لفّة سريعة بين الاتنين: مانعرفش
  holds(P, s) { const m = P.map, x = P.vw / 2 + s.o.x, y = P.vh / 2 + s.o.y; return P.box ? x >= m.sx && x <= m.sx + m.w && y >= m.sy && y <= m.sy + m.h : Math.hypot(s.o.x, s.o.y) <= s.r * 2; }
  // EYE2.redo: الطلقة دي على كادر أقدم منها (reuse/join/ready)، وفيه لقطة هيكل أحدث من الكادر بتنفيه: مفيش حد تحت العلامة ('gone')، أو التتبّع اللي هناك هويته اتشكّ فيها بعد الكادر ('mix'، EYE2.sure).
  // EYE2.drop: 'lost' = هيكل (مش صندوق) كان على العلامة قرب الكادر وضاع بعده = الطلقة بتتلغي من غير سؤال جديد (السؤال الجديد بيغيّر توقيت الهوية). مقفول: شروط الفتح في flags.js
  // الوعد (vow) بيتكسر بـmix بس. بترجع السبب أو null
  doubt(P, s) {
    const d = this.det; if (!EYE2.redo && !EYE2.drop || s.re || !P.box || P.at >= s.t || d.at <= P.at || !d.map) return null;
    const over = (v, at) => { const B = v?.box, M = v?.m; if (!B || !M) return false; const g = this.off(at), e = v.torso * SHARP.pad; return in4(M.sx + (B[0] - e) * M.k, M.sy + (B[1] - e) * M.k, M.sx + (B[2] + e) * M.k, M.sy + (B[3] + e) * M.k, d.map.vw / 2 + g.x, d.map.vh / 2 + g.y, s.r); };
    const on = d.tracks.filter(q => q.at >= d.at && !(q.o.boxed && !d.boxes.some(b => b.id === q.o.bid && b.at > P.at)) && over(q.o, d.at));
    if (EYE2.redo && on.some(q => q.mix > P.at)) return 'mix'; if (on.length || s.vow) return null;
    if (EYE2.drop && !d.tracks.some(q => q.at >= d.at && over(q.o, d.at)) && this.past.some(q => q.at < d.at && Math.abs(q.at - P.at) < SHARP.lost && q.o && !q.o.boxed && over(q.o, q.at))) return 'lost';
    return EYE2.redo ? 'gone' : null;
  }
  // نفس الطلقة على كادر دلوقتي، مرة واحدة (re)، والعلامة متزحّقة لمكانها لحظة الضغطة (زي luck). من غير حكم 0.8 القديم: هو كمان من قبل الشك. الميزانية خلصت (pay) = الدليل القديم ملغي ومفيش سؤال جديد، فمابتتحسبش
  again(s, P) {
    const d = this.det, t = now(); if (!this.pay(t)) return this.none(s, P); const snap = this.snap(), g = d.drift?.(t, s.t), f = focalOf(d.v.videoWidth, d.v.videoHeight), k = t - s.t, o = g && g.z < -.5 ? { x: f * g.x / -g.z + snap.v.x * k, y: -f * g.y / -g.z + snap.v.y * k } : { x: snap.v.x * k, y: snap.v.y * k };
    this.push(t, s.pts.map(p => ({ x: p.x + o.x, y: p.y + o.y })), s.r, false, { ...s, snap, o, old: null, vow: false, re: true }); this.lastJob = t; this.pump();
  }
  settle(s, P) {
    const old = this.doubt(P, s); if (old) { const k = this.stat.redo ||= { gone: 0, mix: 0, lost: 0 }; k[old]++; return old === 'lost' ? this.none(s, P) : this.again(s, P); }
    if (!this.holds(P, s)) return this.give(s, s.old, 'old'); if (!P.box) return s.bare ? this.give(s, s.old, 'old') : this.none(s, P); if (PIX.trilog && P.tri === null) return triAsk(this, s, P);   /* القياس بس */ const d = this.det, aim = { x: P.vw / 2 + s.o.x, y: P.vh / 2 + s.o.y };
    const l0 = P.lowLog?.n || 0, L = (P.people ? P.people.map(o => ({ o, x: 0, y: 0 })) : P.mates ? P.mates.people.map(o => ({ o, x: P.mates.x, y: P.mates.y })) : s.snap.fast.map(q => ({ o: q.o, x: q.X - aim.x, y: q.Y - aim.y }))).filter(q => !d.odd(q.o)); let h = judge(P, aim, s.pts, s.r, L, d.zoneAt, (EYE2.who || EYE2.aim || d.aimMode === 'loose') && !P.box.low ? expect(P, d) : null); if (P.parts) { const q = this.stat.parts ||= {}; if (P.parts.late) q.late = (q.late || 0) + 1; if (h?.ev) q[h.ev] = (q[h.ev] || 0) + 1; }   /* المسار (أ): لسطر التجربة */   /* det.aimMode = 'loose': إعداد «ضرب متسامح» من صاحب الغرفة (هـ3)، من غير المفتاح. undefined = زي p8/int */   /* هـ7: who أو aim لوحده (دويل خاص) */
    if (!h && SHARP.win && EYE2.fast && d.fastOn) for (const k of [.5, -.5, 1, -1]) {   // نافذة الطلقة: العلامة كانت على الشخص في حدود win قبل أو بعد الضغط؟ الأقرب للحظة الضغط الأول
      const dl = k * SHARP.win, a = this.off(s.t), b = this.off(s.t + dl), v = s.snap.v, w = { x: a.x - b.x - v.x * dl, y: a.y - b.y - v.y * dl }; if (Math.hypot(w.x, w.y) < s.r * .5) continue;
      if ((h = judge(P, { x: aim.x + w.x, y: aim.y + w.y }, s.pts, s.r, L, d.zoneAt))) { this.stat.win = (this.stat.win || 0) + 1; break; }
    }
    if (s.vow) { const [hv, back] = vowPick(h, true, () => judge(P, aim, [ZERO], s.r, P.hmL ||= this.mates(P), d.zoneAt, null)); h = hv; if (back && this.spr > 0) { const k = this.hs(); k.spr = (k.spr || 0) + 1; } }   /* honor: رشّة وقعت على ساتر أو برّه = نقطة العلامة (كسر A2 vwin 5: الرشّ جه على cover) */   /* kept.spr: الرشّ كان هيطلّعها برّه والوعد رجّعها (قياس قرار التشتيت) */   // HOLD.spread = 'honor' (الافتراضي، قرار المدير): الوعد المصروف بيلغي التشتيت (دقة أول طلقة لما تثبت). 'cone': الرشّ زي ما هو   // EYE2.hold: وعد اتصرف = نفس حكم hot() على نفس النقطة (ناس الماسك نفسه، ومن غير المتوقع)، فمايتكسرش لو الرشّ أو هيكل الضغطة اختلفوا
    if (h?.tri === 'ask') return triAsk(this, s, P);   // المسار (أ): إصابة متسامحة مستنية الصوت التالت، والحكم بيتعاد بعد رده
    if (!h) { if ((P.lowLog?.n || 0) > l0) this.stat.lowno = (this.stat.lowno || 0) + 1; return this.none(s, P); }   // هـ7ب: رفض الصندوق الضعيف من غير ماسك (low:nomask) بيتعدّ
    const body = h.o || this.body(h, P, s), spot = place(body), shift = h.o && !P.people ? L.find(q => q.o === h.o) : { x: 0, y: 0 }, here = { ...spot, x: spot.x - shift.x - s.o.x, y: spot.y - shift.y - s.o.y };
    if (d.odd(body)) { this.stat.none++; return s.done(null); }   // رجلي أنا، أو مقاس مش معقول
    const at = this.at(h.p, s.t), base = { zone: h.zone, hits: h.hits, dist: body.dist, at, cue: true, by: P.tier }; if (h.cover) { this.stat.cover++; return s.done({ who: undefined, status: 'none', ...base, why: 'cover' }); }
    const v0 = this.whose(body, here, s.snap), v1 = EYE2.who ? colors(v0, P, h, body, d) : v0, v = P.box?.by ? partWho(v1, P, h, d) : v1;   // المسار (أ): صندوق من وش/إيد في 3+ = unsure
    if (v.pend) { (this.held ||= []).push({ s, base, p: v.pend, by: P.tier }); clearTimeout(this.hangT); this.hangT = setTimeout(() => this.drain(), Math.max(0, v.pend.until - now()) + 5); return; }   // هـ2: الضربة المعلّقة (WHO 5)، لحد BEL.hang
    this.give(s, { who: v.who, ally: v.ally, status: v.status, ...base, ...v.lock && { lock: v.lock }, ...v.why && { why: v.why } }, P.tier);
  }
  // الضربات المعلّقة: الاعتقاد اتحسم (قفل أو لون التسخين) = تتحسب، والوقت خلص = «مش متأكد مين» من غير ضرر
  drain() {
    if (!this.held?.length) return; const L = this.held; this.held = [];
    for (const q of L) { const v = whoAgain(q.p, this.det); if (!v) { this.held.push(q); continue; } this.stat.pend = (this.stat.pend || 0) + 1; this.give(q.s, { who: v.who, ally: v.ally, status: v.status, ...q.base, ...v.lock && { lock: v.lock } }, q.by); }
    if (this.held.length) { clearTimeout(this.hangT); this.hangT = setTimeout(() => this.drain(), Math.max(5, Math.min(...this.held.map(q => q.p.until)) - now() + 5)); }
  }
  // البكسل قال مفيش. لو العين السريعة شايفة جسم عند النقطة نفسها (من غير سماح) يبقى فيه حاجة قدامه: «ورا ساتر»، حتى لو الكاشف مالقاش صندوق. الماسك الصغير شايف شخص هناك: مانقولش ساتر. غير كده: في الهوا
  none(s, P) {
    const d = this.det; for (const { o, X, Y } of s.snap.fast) if (!d.odd(o)) for (const p of s.pts) { if (P.box && disc(P.sel, P.map, P.vw / 2 + s.o.x + p.x, P.vh / 2 + s.o.y + p.y, s.r) >= PIX.yes) continue; const zone = d.zoneAt(o, (X + p.x - o.m.sx) / o.m.k, (Y + p.y - o.m.sy) / o.m.k); if (zone) { this.stat.cover++; return s.done({ who: undefined, status: 'none', zone, hits: 0, dist: o.dist, at: this.at(p, s.t), cue: true, by: P.box ? P.tier : 'full', why: 'cover' }); } }
    this.stat.none++; s.done(null);
  }
  backBy(fall, e) { this.stat.back[fall]++; if (fall === 'blur') { const k = this.stat.blurBy ||= { pan: 0, tgt: 0 }; if (e.pan >= PIX.fall.blur) k.pan++; else k.tgt++; } }   // e/speed 6: الاهتزاز من لفّة الموبايل لوحدها (الجيرو فوق الحد) ولا من حركة الهدف (من غيرها تحت الحد)
  give(s, h, by) { this.stat.by[by]++; s.done(by === 'old' ? this.gateOld(h) : h); }
  // حكم 0.9.2 اللي مابيعدّيش على recall (give 'old'، وsuper.fire وv08.fire، والموبايل القديم من main.js): قاعدة القرعة نفسها (who.oldGate، مراجعة Fable البند 1). alike مقفول = h زي ما هو
  gateOld(h) { return EYE2.alike && h && whoM.oldGate ? whoM.oldGate(h, this.det) : h; }
  at(p, t) { const o = this.off(t); return this.det.at2d({ x: p.x - o.x, y: p.y - o.y }); }
  // شخص الصندوق لقاه والهيكل لأ: مسافته من آخر تتبّع جوه نفس الصندوق، وإلا من الصندوق
  body(h, P, s) {
    const b = h.box, t = [...s.snap.on, ...s.snap.lost].find(t => { const x = t.x + s.o.x, y = t.y + s.o.y; return x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1; }), o = stand(b, P.map, t ? focalOf(P.vw, P.vh) * .52 / t.size : b.dist);   /* b.dist: صندوق مصطنع من وش/إيد (المسار أ)، المسافة من مقاسهم */ o.was = t; return o;
  }
  // مين ده: العين السريعة شايفاه دلوقتي = حكمها. كان متتبّع من لحظة = نفس التتبّع. غير كده قواعد Cue.who
  whose(o, here, snap) {
    const d = this.det, live = o.boxed ? snap.on.find(t => t === o.was) : snap.on.find(t => t.o === o || twin(t, here)); if (live) return live.v;
    if (o.was?.id != null) { const S = d.known().map(r => ({ id: r.id, self: r.self, s: o.was.sum?.[r.id]?.sig === r.sig ? o.was.sum[r.id].s : -9 })), room = d.close(); if (room) return d.which({ ...o, sig: { up: true } }, S, room); const v = decide(S), r = v.status === 'enemy' ? d.roster.find(r => r.id === v.id) : undefined; return r?.ally ? { ...v, status: 'ally', ally: r } : { ...v, who: r }; }
    const v = this.who(o, here, snap); return o.boxed && v.status === 'stranger' ? { ...v, status: 'unsure' } : v;   // لبسه ماتشافش، فمانقولش «مش معانا»
  }
}
