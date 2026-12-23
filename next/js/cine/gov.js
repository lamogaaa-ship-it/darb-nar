// منظّم الجودة (SHIP 3.9): بيراقب زمن الفريم، وبينزّل درجة الرسم لما الموبايل يتقل أو يسخن، وبيرجّعها بعد ما يثبت.
// الدرجة = body.dataset.q (2 كله، 1 من غير انعكاسات حيّة وتلوين أبسط، 0 الـ<video> القديم بـfilter) ومعاها دقة الرسم.
// الكاميرا والعين مابيتلمسوش: الكشف بياخد الكادر الخام زي ما هو، والتنزيل بيوفّر معالج له. ولو طلعة قلّلت الكشف بنرجع (الكشف الأول).
// من غير تأرجح: النزول سريع (نافذة ثانيتين)، والطلوع بعد ثبات طويل بيتضاعف لو الطلعة فشلت، و3 تغييرات في الدقيقة بالكتير.
// من غير قفزة باينة: التغيير بيستنى لحظة مغطية (لفّة سريعة، موت، عمى، زووم السكوب) لحد ثانيتين. و0 ↔ 1 بيعدّي على ظهور الـshader بنعومة (cine.begin).
// السخونة: متوسط الفريم بيعلى ببطء لدقايق = نفس مسار التنزيل. والموبايل المقفول على 30 فريم (توفير الطاقة): التنزيل مابيفرقش، فبنرجع ونسيبها.
// اللاعب يثبّت الدرجة: pin(0|1|2)، أو pin(null) = تلقائي. بتتحفظ في localStorage ‏dn-q، و‎?q=0|1|2 في الرابط للتجربة. off = true: المنظّم واقف خالص (الاختبارات بتثبّت الدرجة بإيدها).
// أول الماتش (s24): فريم واحد طويل (GC، رجوع من الخلفية) مش حمل: بيتشال من النافذة هو واللي بعده بشوية، إلا لو اتكرر. وطول ما العين بتركّب موديلاتها (calm = false: eye.cue.calm)،
// أو الرسم لسه بيتسخّن (js/cine/warm.js)، الهزّة مش من درجة الرسم: مفيش طلوع، والنزول لو تقيل جدًا بس (severe). السماح ده ليه آخر في الماتش (excuse)، عشان موبايل العين فيه مابتهداش يقدر ينزل.
// منطق بس من غير DOM ولا three: tests/gov.mjs بيشغّله في node بفريمات مصنوعة.
export const GOV = {
  win: 2000,        // نافذة القياس (مللي)
  every: 500,       // كل قد إيه بنحكم
  settle: 1500,     // بعد أي تغيير أو دخول للعب: الفريمات الأولى فيها تجهيز ومقاس جديد، مابتتحسبش
  down: { mean: 22, p95: 36, both: 18 },   // تقيل: المتوسط فوق 22 (أقل من 45 فريم)، أو p95 فوق 36 والمتوسط فوق 18
  up: { mean: 17.6, p95: 21 },             // خفيف كفاية للطلوع: 60 فريم من غير تقطيع
  hold: 15000, holdMax: 240000,            // أقل ثبات قبل الطلوع، وبيتضاعف لو الطلعة فشلت
  fail: 30000,      // نزلنا تاني في أقل من كده بعد طلعة = الطلعة فشلت
  perMin: 3,        // أقصى تغييرات في أي 60 ثانية
  help: .93,        // التنزيل لازم يحسّن المتوسط 7% على الأقل، وإلا بنرجع ومانحاولش تاني دقيقتين
  heat: { k: 1.25, span: 30000, base: 10000, floor: 19 }, // سخونة: متوسط آخر 30 ثانية أعلى 25% من أول 10 ثواني في الدرجة، وفوق 19
  cover: 2000,      // أطول انتظار للحظة مغطية
  severe: 30,       // متوسط فوق 30: التنزيل على طول
  det: .85, probe: 6000, // بعد الطلعة: الكشف لو قل أكتر من 15% في 6 ثواني = نرجع
  turn: 1.2,        // راديان في الثانية: لفّة سريعة بتغطي التغيير
  spike: 250, lone: 3000, after: 300, // فريم أطول من spike لوحده (مفيش زيه في آخر lone مللي) = مش حمل: هو واللي بعده بـafter مايتحسبوش
  excuse: 45000,    // أطول وقت في الماتش بنستنى فيه العين أو التسخين يهدوا
  room: 16, rise: 1.5, // الطلوع لو شغل المعالج في الفريم × 1.5 (الدرجة اللي فوق أتقل) لسه تحت 16 مللي. من غير ده كل طلعة تخمين
};
const TOP = 2, KEY = 'dn-q';
// متصفح بيسوقه اختبار (Playwright): المنظّم واقف من الأول، عشان اختبارات الوظايف تفضل على q=2 مهما كان الماك زحمة (زي pace القديم اللي ماكانش بيعمل حاجة على dpr 1). tests/throttle.mjs بيشغّله بـpc.off = false
const auto0 = typeof navigator !== 'undefined' && navigator.webdriver === true;
const pick = v => v === '0' || v === '1' || v === '2' ? +v : null;
const store = { get() { try { return pick(new URLSearchParams(location.search).get('q')) ?? pick(localStorage.getItem(KEY)); } catch { return null; } }, set(v) { try { v == null ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, String(v)); } catch { } } };

export class Gov {
  // apply({ q, px }) ← بيغيّر الدرجة فعلًا (main.js: الدقة والمقاس وbody.dataset.q). PX = أعلى دقة (devicePixelRatio لحد 2)
  constructor({ apply = _to => { }, PX = 1, saved = store } = {}) {
    this.apply = apply; this.PX = PX; this.px1 = null; Gov.last = this; this.saved = saved; this.level = TOP; this.off = auto0; this.log = []; this.moves = [];
    this.f = []; this.quiet = 0; this.next = 0; this.was = false; this.pend = null; this.good = 0; this.at = -1e9; this.hold = GOV.hold; this.upAt = 0; this.check = null; this.probe = null; this.cap = 0; this.trend = []; this.base = null; this.rot = null;
    this.cool = []; this.fails = 0; this.calm = () => true; this.busy = false; this.excused = 0; this.spikeAt = -1e9; this.pinned = saved.get(); this.goal = this.pinned; this.stat = { mean: 0, p95: 0 };
  }
  px(l) { const P = this.PX; return l === 1 && this.px1 ? this.px1 : [Math.max(1, P * .6), Math.max(1, P * .8), P][l]; }
  // q=1 بدقة = 1÷f (بكسل الرسم = بكسل الكاميرا، CAM2.crisp = 'texel' من js/cine/index.js). null = الافتراضي بالحرف. بيتطبّق على طول لو إحنا على q=1
  fit1(k) { if (k === this.px1 || k && this.px1 && Math.abs(k - this.px1) < 1e-6) return; this.px1 = k; if (this.level === 1) this.apply({ q: 1, px: this.px(1) }); }
  // ثبّت درجة (الإعدادات) أو null = تلقائي. التثبيت بيتطبّق على طول، والتلقائي بيبدأ يقيس من جديد
  pin(q) { q = q == null ? null : Math.max(0, Math.min(TOP, Math.round(+q))); if (!Number.isFinite(q) && q != null) return; this.pinned = q; this.saved.set(q); this.f.length = 0; this.pend = null; this.check = this.probe = null; if (q != null) this.goal = q; } // الدرجة المثبّتة بتتطبّق أول فريم جاي حتى لو اترجع للتلقائي قبله
  get auto() { return this.pinned == null && !this.off; }

  // كل فريم. ms = الوقت من الفريم اللي فات (من غير سقف). o.work: شغل المعالج في الفريم اللي فات (مللي، اختياري). o.on: شاشة اللعب. o.cover: لحظة مغطية. o.rot: لفّة الموبايل {x,y,z,w} أو null. o.det: الكشف في الثانية
  // o.calm: العين والتسخين هاديين (من غيره: this.calm()، وjs/cine/warm.js بيربطها بـeye.cue.calm وبالتسخين)
  step(now, ms, o = {}) {
    if (this.goal != null) { const g = this.goal; this.goal = null; if (g !== this.level) this.set(g, 'pin', now); }
    if (!this.auto) return;
    const on = !!o.on && ms < 1000; // فريم بعد ثانية (الصفحة نامت): بداية جديدة
    if (!on) { if (this.was) { this.f.length = 0; this.pend = null; this.check = this.probe = null; this.cap = 0; this.fails = 0; this.hold = GOV.hold; } this.was = false; return; } // ماتش جديد: صبر جديد
    if (!this.was) { this.was = true; this.quiet = now + GOV.settle; this.good = now; this.f.length = 0; this.excused = 0; this.busy = false; }
    const turning = this.spin(o.rot, ms), cover = !!o.cover || turning;
    const calm = (o.calm ?? this.calm()) !== false; if (!calm && this.excused < GOV.excuse) { this.excused += Math.min(ms, 100); this.busy = true; } else if (this.busy) { this.busy = false; this.f.length = 0; this.pend = null; this.quiet = now + GOV.settle; this.good = now; } // هديت: الفريمات اللي فاتت مش مقياس، بداية جديدة
    if (ms > GOV.spike) { if (now - this.spikeAt > GOV.lone) this.quiet = Math.max(this.quiet, now + GOV.after); this.spikeAt = now; } // لوحده: مابيتحسبش. اتكرر: بيتحسب عادي
    if (now >= this.quiet) this.f.push(now, ms, o.work >= 0 ? o.work : -1);
    while (this.f.length && this.f[0] < now - GOV.win) this.f.splice(0, 3);
    if (now >= this.next && this.f.length > 30 && now - this.f[0] >= GOV.win * .75) { this.next = now + GOV.every; this.judge(now, o.det); }
    const p = this.pend; if (p && (cover || p.now || now - p.at >= GOV.cover)) { this.pend = null; this.set(p.to, p.why, now, p.det); }
  }
  spin(r, ms) {
    if (!r) { this.rot = null; return false; } const a = this.rot; let v = 0;
    if (a && ms > 0) { const d = Math.min(1, Math.abs(a[0] * r.x + a[1] * r.y + a[2] * r.z + a[3] * r.w)); v = 2 * Math.acos(d) / (ms / 1000); }
    (this.rot ||= [0, 0, 0, 1]).splice(0, 4, r.x, r.y, r.z, r.w); return v > GOV.turn;
  }
  stats() {
    const F = this.f, d = []; let s = 0, w = 0, k = 0; for (let i = 1; i < F.length; i += 3) { d.push(F[i]); s += F[i]; if (F[i + 1] >= 0) { w += F[i + 1]; k++; } } d.sort((a, b) => a - b);
    return this.stat = { mean: s / d.length, p50: d[d.length >> 1], p95: d[Math.min(d.length - 1, Math.floor(d.length * .95))], work: k > d.length / 2 ? w / k : -1, n: d.length };
  }
  judge(now, det) {
    const { mean, p95, work } = this.stats(), D = GOV.down, U = GOV.up, H = GOV.heat, l = this.level;
    // السخونة: متوسط كل نص ثانية لآخر 30، والأساس من أول 10 ثواني في الدرجة دي
    const T = this.trend; T.push(now, mean); while (T[0] < now - H.span) T.splice(0, 2);
    const avg = (a, b) => { let s = 0, n = 0; for (let i = 0; i < T.length; i += 2) if (T[i] >= a && T[i] < b) { s += T[i + 1]; n++; } return n ? s / n : 0; };
    if (this.base == null && now - this.at >= GOV.settle + H.base && T.length >= 2 * (H.base / GOV.every) * .8) this.base = this.cool[l] = Math.min(this.cool[l] ?? Infinity, avg(now - H.base, now + 1)); // أبرد أساس شفناه للدرجة دي: الرجوع ليها وهي سخنة مايعملش أساس جديد سخن
    const heat = this.base != null && (this.base = this.cool[l]) > 0 && T[0] <= now - H.span * .9 && avg(0, 1e18) > Math.max(H.floor, this.base * H.k);
    // التنزيل مافرقش، والفريمات كانت ماشية بإيقاع ثابت حوالي 30 (p50 فوق 30 وp95 قريب منه) والمعالج فاضي (شغل الفريم أقل من نص زمنه) = موبايل مقفول على 30 مش حمل: نرجع.
    // فريمات متلخبطة أو معالج مشغول = حمل حقيقي بيزيد، فمانرجعش. ومانحاولش تاني الماتش ده إلا لو بقى أتقل بكتير. ولحد ما نعرف، مفيش تنزيل تاني
    const c = this.check; if (c && now < c.at) return; if (c) { this.check = null; if (mean > c.before * GOV.help && mean > U.mean && c.lock && !(c.work >= c.before * .5)) { this.cap = Infinity; this.capMs = c.before * 1.3; this.want(c.from, 'no-help', now, true); return; } }
    // الطلعة قللت الكشف: نرجع (الكشف الأول)
    const pr = this.probe; if (pr && now >= pr.at) { this.probe = null; if (pr.det > 0 && det >= 0 && det < pr.det * GOV.det) { this.failed(now); this.want(l - 1, 'det', now, true); return; } }
    const heavy = mean > D.mean || p95 > D.p95 && mean > D.both, capped = now < this.cap && !(mean > this.capMs);
    if (this.busy) { this.good = now; if (mean > GOV.severe && l > 0 && !capped && this.pend?.to !== l - 1) this.want(l - 1, 'slow', now, true); return; } // العين أو التسخين: لا طلوع ولا نزول إلا لو تقيل جدًا
    if ((heavy || heat) && l > 0 && !capped) { if (this.pend?.to !== l - 1) this.want(l - 1, heavy ? 'slow' : 'heat', now, mean > GOV.severe); return; }
    if (this.pend && this.pend.to < l && !heavy && !heat) this.pend = null;          // اتحسّن قبل ما يتنفّذ
    const good = p95 < U.p95 && mean < U.mean; if (!good) { this.good = now; if (this.pend?.to > l) this.pend = null; return; }
    if (this.upAt && now - this.upAt > 60000) { this.upAt = 0; this.hold = Math.max(GOV.hold, this.hold / 2); } // الطلعة نجحت دقيقة: الصبر يرجع يقل
    if (l < TOP && (work < 0 || work * GOV.rise < GOV.room) && now - this.good >= this.hold && now - this.at >= this.hold && !this.pend) this.want(l + 1, 'up', now, false, det);
  }
  failed(now) { this.hold = ++this.fails >= 3 ? Infinity : Math.min(GOV.holdMax, this.hold * 2); this.upAt = 0; } // 3 طلعات فشلت في الماتش: خلاص لحد الماتش الجاي
  want(to, why, now, urgent = false, det) {
    const M = this.moves; while (M.length && M[0] < now - 60000) M.shift(); if (M.length >= GOV.perMin - (to > this.level ? 1 : 0)) return; // الطلعة بتسيب مكان لنزلة لو فشلت
    this.pend = { to, why, at: now, now: urgent, det };
  }
  set(to, why, now, det = -1) {
    const from = this.level; if (to === from) return; const mean = this.stat.mean; this.level = to; this.apply({ q: to, px: this.px(to) });
    this.log.push({ t: Math.round(now), from, to, why, mean: +(mean || 0).toFixed(1), p95: +(this.stat.p95 || 0).toFixed(1) }); if (this.log.length > 50) this.log.shift();
    if (why !== 'pin') this.moves.push(now); this.f.length = 0; this.quiet = now + GOV.settle; this.good = now; this.base = null; this.trend.length = 0; this.check = this.probe = null;
    if (to < from && why !== 'pin' && why !== 'no-help') { if (this.upAt && now - this.upAt < GOV.fail) this.failed(now); if (why === 'heat') this.hold = Math.max(this.hold, 60000); if (why !== 'det' && mean > 0) this.check = { from, before: mean, work: this.stat.work, lock: this.stat.p50 > 30 && this.stat.p95 < this.stat.p50 * 1.15, at: now + GOV.settle + GOV.win }; }
    if (to > from && why === 'up') { this.upAt = now; this.probe = { det, at: now + GOV.settle + GOV.probe }; }
    this.at = now;
  }
}
