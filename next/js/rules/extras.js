// الابتكارات: كل واحد بمفتاح من صاحب الغرفة. السلاسل، الإنعاش، الرادار، والإحصائيات. دوال صافية، وnet.js هو اللي بيبعت.
import { flag, heading, oneOf } from './limits.js';

// near صفير الطلقة، revenge التار، heal الاستخبا بيداوي، streaks السلاسل، medals الميداليات، revive الإنعاش، sway اتجاه الموبايل.
// compass وglint (مؤشر الاتجاه ولمعة السكوب) رسم عند اللاعب بس: الحَكَم بيوصّل المفتاح
// warm الإحماء قبل الماتش (PLAY_PLAN 4): بيتفتح لوحده لما اللاعبين 6 أو أكتر، وصاحب الغرفة يقفله أو يفتحه. مقفول افتراضيًا
export const RULES = Object.freeze({ swap: true, near: true, revenge: true, heal: true, streaks: true, medals: true, revive: true, sway: true, compass: true, glint: true, loot: false, warm: false });

// الإحماء: كل الموبايلات تبص حواليها وتقفل هوية كل لاعب قبل ما الضرب يتفتح. صاحب الغرفة بيزوّد wait بمدته، وبيبعت warm في start (وفي sync الباقي منه).
// الضرر والقنابل مرفوضة طول المدة (الحَكَم، سبب «محمي»)، والدرع بيبدأ بعد ما تخلص. min: أقل عدد لاعبين يفتحه تلقائي. hold: كام مللي لازم الهوية تثبت في العين قبل ما تتعدّ
export const WARM = { ms: 20000, min: 6, hold: 300, max: 30000 };
export const autoWarm = n => n >= WARM.min;
export const warmOf = rules => rules?.warm === true ? WARM.ms : 0;
// عند اللاعب: مدة الإحماء من start أو sync. صاحب غرفة قديم مابيبعتش warm = 0. أي قيمة باظة = 0، ومش أكتر من wait ولا من max
export const warmIn = m => { const w = isFinite(m?.warm) && typeof m.warm === 'number' ? Math.trunc(m.warm) : 0; return w > 0 ? Math.min(w, WARM.max, Math.max(0, Math.trunc(+m.wait) || 0)) : 0; };
// الهويات اللي اتقفلت عندي: feed(id, now) كل فريم بالـid اللي العلامة عليه (eye.aim.who أو ally) أو null. الهوية بتتعدّ لما تثبت hold مللي على نفس الشخص. محلي تمامًا، مفيش حاجة بتتبعت
export class Known {
  constructor(hold = WARM.hold) { this.hold = hold; this.set = new Set(); this.id = null; this.since = 0; }
  feed(id, now) { if (typeof id !== 'string' || !id) { this.id = null; return false; } if (id !== this.id) { this.id = id; this.since = now; return false; } if (this.set.has(id) || now - this.since < this.hold) return false; this.set.add(id); return true; }
  has(id) { return this.set.has(id); }
  // العدّاد: اللي اتقفلوا من اللي لسه في الغرفة (ids). اللي خرج مابيتعدّش
  count(ids) { let n = 0; for (const id of ids) if (this.set.has(id)) n++; return n; }
}
export const LOCKED = [];                         // مفاتيح مالهاش منطق لسه ومابتتفتحش. اللوت اتفتح في المرحلة 7 (js/rules/loot.js)، ومقفول افتراضيًا
// مفاتيح جاية في رسالة: المعروف منها وبس، وtrue أو false وبس. can: المفاتيح المقفولة من اللعبة نفسها
export function cleanRules(m, old, can = () => true) { const out = { ...old }; for (const k of Object.keys(old)) { const v = Object.hasOwn(m, k) ? flag(m[k]) : null; if (v !== null) out[k] = v && can(k); } return out; }

// نوع المكان (HIT_PLAN 4.1). private: كل اللي هنا لاعبين. public: فيه ناس غيرنا. صاحب الغرفة بيختار في اللوبي، ولحد ما يختار: اتنين بس = private، وأكتر = public
export const PLACES = ['private', 'public'];
export const placeOf = (pick, n) => oneOf(pick, PLACES) ?? (n <= 2 ? 'private' : 'public');

export const STREAKS = { 3: 'scout', 5: 'armor', 7: 'raid' };
export const SCOUT_MS = 5000, SCOUT_STEP = 1000;   // الرادار بيتحدّث كل ثانية لمدة 5
export const RAID = { wait: 15000, warn: 2500, dmg: 90 };   // بتستنى خصم يبان لحد 15 ثانية، وبتنبّهه ثانيتين ونص. الدخان بينجّي
// اتجاه الخصوم من مكان p: اللي شايفني وبوصلته شغّالة ييجي من عكس اتجاهه، واللي أنا شايفه في اتجاه موبايلي. الباقي مش معروف
export function radar(p, list, now, mates) {
  const l = []; for (const q of list) {
    if (q === p || !q.alive || q.away || now < q.hidden || mates(p, q)) continue;
    const d = q.sw?.hd != null && q.sees?.includes(p.id) ? q.sw.hd + 180 : p.sw?.hd != null && p.sees?.includes(q.id) ? p.sw.hd : null; if (d !== null) l.push([q.id, Math.round(heading(d)) % 360]);
  } return l;
}

// الإنعاش: العلامة على الزميل الواقع 3 ثواني من غير ما تتشال. TEAM_WAIT: الرجوع العادي في الفرق بيطول، وإلا الإنعاش مالوش لازمة.
// 2 ضد 2: زميل واحد قريب فخمس ثواني. أكبر فريق 3 أو أكتر: سبعة للناحيتين. الإنعاش مقفول: RESPAWN العادي
export const REVIVE = { ms: 3000, gap: 900, hp: 50, safe: 1000 }, TEAM_WAIT = { two: 5000, big: 7000 };
export const teamWait = list => Math.max(...[0, 1].map(t => list.filter(p => p.team === t).length)) > 2 ? TEAM_WAIT.big : TEAM_WAIT.two;
// نداء كل نص ثانية. بترجع true لما المدة تكمل. الثانية الزيادة (slack) عشان رعشة الشبكة
export function reviveStep(p, id, now, slack = 150) {
  const r = p.rv; if (!r || r.id !== id || now - r.at > REVIVE.gap) { p.rv = { id, t0: now, at: now }; return false; }
  r.at = now; if (now - r.t0 < REVIVE.ms - slack) return false; p.rv = null; return true;
}

export const newStats = () => ({ shots: 0, hits: 0, heads: 0, dmg: 0, far: 0, best: 0, revenge: 0, revives: 0, deny: {} });
// أسباب رفض hit عند الحَكَم، للتقرير بس. ترتيب الفحص بيحدد اسم السبب، والقبول والرفض زي ما هم
// down واقع، safe محمي بعد الرجوع وطول الإحماء، fast أسرع من السلاح أو مكررة، smoke في الدخان، away النت قاطع، gun مش السلاح اللي في إيده، shape المسافة أو الجزء باظ،
// lock القفل مش مسموح، mate زميله، dead الضارب نفسه واقع، who هدف مش موجود أو نفسه، off قبل الماتش أو بعده، flood رسايل كتير
export const DENY = ['down', 'safe', 'fast', 'smoke', 'away', 'gun', 'shape', 'lock', 'mate', 'dead', 'who', 'off', 'flood'];
export function deny(st, k) { if (st) { const d = st.deny ||= {}; d[k] = (d[k] || 0) + 1; } }
export function countHit(st, h) { st.hits++; if (h.part === 'head' || (!h.part && h.zone === 'head')) st.heads++; st.far = Math.max(st.far, h.dist || 0); }
// shots ممكن تنقص طلقة أو اتنين لو الماتش خلص وهي لسه في السكة، فماتبقاش أقل من اللي صاب
export const statsOf = st => ({ ...st, shots: Math.max(st.shots, st.hits), deny: { ...st.deny } });
// عند اللاعب: الحَكَم قبل كام من طلقاتي، من st بتاعي في end. للعرض في تقرير الضرب بس، والدم والقتل مالهمش دعوة بيه.
// رقم صحيح من 0 لحد مليون، وإلا null. hits مايعدّيش shots اللي وصلت الحَكَم، ولا sent (اللي الموبايل عدّها). deny: أسباب الرفض المعروفة بأرقام صحيحة بس
const whole = v => Number.isInteger(v) && v >= 0 && v <= 1e6 ? v : null;
export function judged(st, sent = Infinity) {
  if (!st || typeof st !== 'object' || Array.isArray(st)) return null; const shots = whole(st.shots), hits = whole(st.hits); if (shots === null || hits === null) return null;
  const deny = {}, d = st.deny && typeof st.deny === 'object' && !Array.isArray(st.deny) ? st.deny : {}; for (const k of DENY) { const v = Object.hasOwn(d, k) ? whole(d[k]) : null; if (v) deny[k] = v; }   // المفاتيح المعروفة بس
  return { hits: Math.min(hits, shots, whole(sent) ?? Infinity), shots, deny };
}
