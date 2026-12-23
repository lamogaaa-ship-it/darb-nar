// مساحة الضرب (SHIP 3.3، docs/standards/reticle-scope.md R9–R12): مصدر واحد للطلقة (main.js shoot) والعلامة (reticle.gap) وتقسيم السكوب.
// اللي جوه الفتحة هو اللي ممكن يتصاب: الانتشار (spread × التصويب × bloom) + قرص سماح الحَكَم بتاع الطور ده، وكله ظل زاوية × البُعد البؤري ببكسل الشاشة.
// الحركة مابتوسّعش الانتشار في قواعد اللعبة (weapons.js)، فمالهاش رقم هنا. ولو الحكم بالبكسل وقف (ضلمة أو مسحة)، judge = false والقرص بيروح.
import { focalOf } from './lens.js';
import { PIX } from './eye/pix.js';
import { bloomAfter, BLOOM, FIRE } from './weapons.js';
const RAD = Math.PI / 180;
export const ADS = .45;     // التصويب بيضيّق الانتشار للنص تقريبًا (كان .45 في الطلقة و.4 في العلامة، فكانوا مختلفين)
export const SOLO = .012;   // سماح الدرون في التدريب (drones.js shoot): ظل زاوية ثابت حوالين الطلقة على أي بُعد
export const MIL = .001;    // المل: 10 سم على 100 م
// ظل زاوية الانتشار، وده اللي بيروح لـeye.shoot وdrones.shoot بالظبط
export const spreadOf = (w, ads = false, bloom = 0) => w.spread * (ads ? ADS : 1) * (1 + bloom);
// الـbloom ساعة أقرب طلقة ممكنة (بعد ms، وsince من آخر طلقة): العلامة بتورّي الطلقة الجاية بالظبط، بنفس دالة weapons.js اللي main.js بيقلّل بيها. بالأرقام الحالية (BLOOM.holdMs = 0) الـbloom بيرجع صفر قبل الطلقة اللي بعدها في كل الأسلحة، فالعلامة مابتنبضش مع الضرب
export const bloomAt = (w, bloom, ms, since) => bloomAfter(w, bloom, Math.max(0, ms), since);
// نقص الـbloom في فريم (main.js frame، بعد الطلقة): dt بالثانية، وsince مللي من آخر طلقة. بـholdMs = 0 ده نفس max(0, bloom − dt × back) بتاع 0.9.2
export const bloomFrame = (w, bloom, dt, since) => bloomAfter(w, bloom, dt * 1000, since);
// قرص سماح الحَكَم بتاع الطور: الدرون في التدريب، والحكم بالبكسل في الدويل (pixel.js radius)
export const slackOf = (w, mode = 'duel', judge = false) => mode === 'solo' ? SOLO : judge ? (w?.magnet ?? PIX.magnet) * RAD : 0;
// البُعد البؤري ببكسل الشاشة: الفيديو cover وعليه التكبير الرقمي (detect.at2d، وmain.js worldFov من هنا)
export const focalPx = (W, H, vw, vh, zoom = 1) => focalOf(vw, vh) * Math.max(W / vw, H / vh) * zoom;
// نص قطر مساحة الضرب بالبكسل (فتحة علامة الورك)
export const coneR = (w, { ads = false, bloom = 0, mode = 'duel', judge = false } = {}, F = 1) => (spreadOf(w, ads, bloom) + slackOf(w, mode, judge)) * F;
// تقسيم السكوب: أصغر فاصل معلن بالمل (1، 2، 5، 10…) نقطه مش أقرب من 3% من الارتفاع، على البُعد البؤري الحالي
export const milStep = (F, H, min = .03) => { for (const m of [1, 2, 5, 10, 20, 50]) if (m * MIL * F >= min * H) return m; return 100; };
// الـbloom بالزمن المتصل (FIRE.acc): S.b0 قيمته ساعة S.bt (آخر طلقة بعد زيادتها)، وبيقل bloom.back في الثانية بعد مهلة BLOOM.holdMs من آخر طلقة S.last
const bloomOf = (w, S, t) => Math.max(0, (S.b0 || 0) - w.bloom.back * Math.max(0, t - Math.max(S.bt ?? -1e9, (S.last ?? -1e9) + BLOOM.holdMs)) / 1000);
// حد غيّر S.bloom من برّه (اختبار، أو تصفير): من دلوقتي ده الأساس
function rebase(S, now) { if (S.bloom !== S.bv) { S.b0 = S.bv = S.bloom; S.bt = now; } }
// الطلقة (main.js shoot وtests/firerate.mjs): لو مسموح دلوقتي بترجّع ظل زاوية انتشارها وبتحدّث S (next، last، bloom)، وإلا null. الذخيرة والتعمير والسخونة عند main.
// chain: ضرب متواصل من نفس الضغطة (autoStep). FIRE.acc: الطلقة بميعادها الاسمية t (S.next، ممكن يكون فات في الفريم ده) وS.next += الفترة، وإلا من now زي 0.9.2.
// الترتيب زي ما هو: الطلقة بتقرا الـbloom وبعدين يزيد.
export function fire(S, w, now, chain = false, ads = false) {
  if (now < S.next) return null; const I = 60000 / w.rpm;
  if (!FIRE.acc) { S.next = now + I; S.last = now; const sp = spreadOf(w, ads, S.bloom); S.bloom = Math.min(w.bloom.max, S.bloom + w.bloom.add); S.chain = !!(S.hold && w.auto); return sp; }
  rebase(S, now); const t = chain && now - S.next <= FIRE.gap ? S.next : now, b = bloomOf(w, S, t); S.next = t + I; S.last = S.bt = t;
  S.b0 = S.bloom = S.bv = Math.min(w.bloom.max, b + w.bloom.add); S.chain = !!(S.hold && w.auto); return spreadOf(w, ads, b);
}
// الأوتوماتيك في الفريم (قبل settle): طلقة، ولو FIRE.acc ومتأخر طلقة تعويض كمان (FIRE.burst بالكتير). سيبت الزرار أو فريم أطول من FIRE.gap = الضغطة الجاية تبدأ من أولها
export function autoStep(S, w, now, shoot) {
  const on = !!(S.hold && w?.auto), chain = on && !!S.chain && now - (S.tick ?? -1e9) <= FIRE.gap;
  if (on) for (let k = 0, n = FIRE.acc ? FIRE.burst : 1; k < n && shoot(now, chain || k > 0); k++);
  if (!on) S.chain = false; S.tick = now;
}
// نقص الـbloom آخر الفريم: FIRE.acc بالزمن الحقيقي من آخر طلقة، وإلا dt المقصوص زي 0.9.2
export function settle(S, w, now, dt) {
  if (!w) S.bloom = Math.max(0, S.bloom - dt * 5);
  else if (FIRE.acc) { rebase(S, now); S.bloom = S.bv = bloomOf(w, S, now); }
  else S.bloom = bloomFrame(w, S.bloom, dt, now - (S.next - 60000 / w.rpm));
}
// الـbloom ساعة الطلقة الجاية (العلامة): FIRE.acc بالظبط، وإلا الحسبة القديمة بفريم سماح
export const bloomNext = (S, w, now, dt) => FIRE.acc ? (rebase(S, now), bloomOf(w, S, Math.max(S.next, now))) : bloomAt(w, S.bloom, S.next - now - dt * 1000, now - (S.next - 60000 / w.rpm));
