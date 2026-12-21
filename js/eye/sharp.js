// العين الحادة (HIT_PLAN 3.1): طابور الحكم بالبكسل على كادر لحظة الضغط. الحساب في pixel.js والموديلات في models.js جوه نفس الـworker.
// بيتحمّل لما EYE2.pixel يبقى true بس، مع اللوبي أو أول ماتش (Detector.pix). old: الـCue اللي كان شغّال قبله، بيبقى v08 بطلقاته. مبني على Cue: نفس الطابور والميزانية والهوية، من غير القصّتين العميانيتين. لحد ما الموديلات توصل (on = false) هو Cue بالظبط.
// الاستخدام (main.js):  on ? fire(w, spread, done) لكل طلقة : shoot() زي 0.8. done بتتنده مرة واحدة، وساعات جوه fire نفسها، بنفس شكل shoot() وعليه at وby وwhy:'cover'
// مفيش صورة ولا ماسك بيطلع من الجهاز، وكله بيتمسح بعد آخر حكم بثانية.
import { focalOf } from '../lens.js';
import { EYE2 } from './flags.js';
import { decide } from '../look.js';
import { Cue, CUE, place, twin } from './cue.js';
import { PIX, rays, radius, pick, disc, judge, stand, level, rule, darkOf } from './pixel.js';

const FAST_KEEP = 700;   // detect.js FAST.keep
export const SHARP = {
  every: 120, join: 120, stale: 400,   // مللي: حكم جاهز عمره أقل من every بيتستخدم تاني، وطلقة بتلحق حكم شغّال لحد join، وأقدم حكم ينفع لما الميزانية تخلص
  box: 300, back: 300, pad: .15,       // عمر صندوق ينفع من غير كاشف، وعمر الماسك الكبير (مرة كل حكمين)، وسماح صندوق الهيكل بالجذع
  dwell: 200, warm: 200, near: 1.5,    // التسخين: العلامة على صندوق أو جنبه (near درجة) المدة دي، ثم حكم هادي كل warm
  share: .6, burst: 3, stuck: 900,     // الميزانية، زي CUE
  spray: 600, far: 700, scan: 500,    // الرشّة: حكم بعد حكم بأقل من spray = رخيص (الصغير بس، والكبير من حكم عمره لحد far، ومن غير هيكل لو الصندوق من العين السريعة، والكاشف سؤال واحد بالدور كل scan)
  quiet: 1500, hold: 15000, falls: 3, idle: 300,            // الموديل بيتركّب في الـworker لما اللاعب يهدى quiet، أو بعد hold على أي حال: التركيب بيوقّف الكشف لحظة
  ready: 400, count: 450, blind: 250, dim: 3000,              // العين السريعة (EYE2.fast): حكم عليه صندوق عمره لحد ready بيتستخدم على طول (التسخين بيجدده كل warm، فالضغطة بتلاقيه جاهز)، وده نفس سقف لقطة 0.8 (detect FRESH) ونفس stale. count: عمر ماسك «هتتحسب» على العلامة. blind: من غير جيرو، أطول وقت من غير دليل من العين السريعة (steady)
};
// [الملف، حجمه]: الحجم بيمسك أي تنزيل ناقص. الترتيب: الخفيف الأول، والكبير في الآخر
export const FILES = { sel: ['selfie_segmenter.tflite', 249537], det: ['efficientdet_lite0.tflite', 7254339], mul: ['selfie_multiclass_256x256.tflite', 16371837] }, HOME = new URL('../../assets/models/', import.meta.url), V = new URL(import.meta.url).search;
const now = () => performance.now(), rest = (ms, stop) => new Promise(r => { const T = setTimeout(r, ms); stop?.addEventListener('abort', () => { clearTimeout(T); r(); }, { once: true }); }), mid = L => [...L].sort((a, b) => a - b)[L.length >> 1];

// التخزين في Cache Storage عشان مايتنزّلوش تاني. جوه التطبيق أو متصفح من غيره: fetch عادي
async function file(name, stop) {
  const [f, size] = FILES[name], url = new URL(f, HOME).href, box = await globalThis.caches?.open('dn-eye').catch(() => null), old = await box?.match(url).then(r => r?.arrayBuffer()).catch(() => null); if (old?.byteLength === size) return old;
  const T = globalThis.AbortSignal?.timeout?.(180000), r = await fetch(url, { priority: 'low', signal: stop && T && AbortSignal.any ? AbortSignal.any([stop, T]) : stop || T }); if (!r.ok) throw new Error(`${f} ${r.status}`); const buf = await r.arrayBuffer(); if (buf.byteLength !== size) throw new Error(f + ' ناقص'); await box?.put(url, new Response(buf)).catch(() => { }); return buf;
}

export class Sharp extends Cue {
  constructor(det, old) { super(det, { ...CUE, close: -Infinity, share: SHARP.share, burst: SHARP.burst }); this.have = {}; this.ban = new Set(); this.got = {}; this.times = { full: [], light: [] }; this.plate = null; this.src = null; this.lastShot = -1e9; this.stat = { ...this.stat, by: { full: 0, light: 0, old: 0 }, cover: 0, none: 0, joined: 0, warm: 0, refused: 0, cheap: 0, skip: 0, part: {} }; this.lastJob = this.scanAt = -1e9; this.scanN = 0; this.v08 = old instanceof Cue ? old : new Cue(det); this.stat.back = { dark: 0, move: 0, blur: 0, box: 0 }; this.stat.fit = {}; this.why = null; this.loading = new Map(); }
  // المستوى دلوقتي. الموبايل اللي الكامل تقيل عليه بيفضل خفيف لآخر الجلسة
  get tier() { const { have: h, times: t } = this, sum = (...k) => k.reduce((s, n) => s + (h[n]?.ms || 0), this.det.info?.ms || 0), T = (L, first) => L.length > 4 ? mid(L) : first; return !this.det.w || this.det.w !== this.src || this.bad > 1 ? 'old' : level({ det: h.det, sel: h.sel, mul: h.mul, full: T(t.full, sum('sel', 'mul')), light: T(t.light, sum('sel')) }); }
  get on() { return this.tier !== 'old'; }

  // ---------- التحميل ----------
  // بعد ما الماتش يبدأ (room() بترجع حاجة). start() من برّه لـ«اختبار الكشف» والقياس
  // بيتنده أكتر من مرة عادي: worker جديد = من الأول، وغير كده بينزّل اللي ناقص بس (مش متركّب ولا نازل ولا بينزل دلوقتي)
  start() {
    if (this.src !== this.det.w) { this.src = this.det.w; this.have = {}; this.got = {}; this.plate = null; this.since = now(); } this.dropped = false;
    if (this.src) this.fetch(Object.keys(FILES).filter(n => !this.have[n] && !this.got[n] && !this.loading.has(n)));
  }
  // اللوبي (main.js بعد ما اللاعب يدخل الغرفة): التنزيل والتركيب من دلوقتي، عشان التركيب مايوقّفش العين في الماتش. التركيب بس لما العين مش شغّالة (التصوير في اللوبي بياخد دوره الأول)
  // الماتش بدأ قبل ما يخلص: seen() وpump() بيكمّلوا زي الأول. والتدريب لوحده مابيندهش early، فمابينزّلش حاجة
  early() {
    this.start(); if (this.tick) return; const go = () => { this.tick = null; if (this.dropped || !this.src || this.ready() || !this.loading.size && !this.fitting && !Object.keys(this.got).length) return; this.feed(); this.tick = setTimeout(go, 200); }; go();
  }
  // خرج من الغرفة: التنزيل اللي شغّال بيتلغى بهدوء، واللي نزل ومااتركّبش بيتساب (في الكاش). تركيب شغّال جوه الـworker بيخلص لوحده ويفضل متركّب
  drop() { this.dropped = true; this.stop?.abort(); this.stop = null; this.got = {}; this.loading.clear(); clearTimeout(this.tick); this.tick = null; }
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
    (async () => { for (const n of names) { for (let i = 0; i < 3 && !off(); i++) try { const buf = await file(n, stop); if (!off()) { this.got[n] = buf; this.since = now(); } break; } catch (e) { if (off()) break; console.warn(e); await rest(5000 * 4 ** i, stop); } if (this.loading.get(n) === own) this.loading.delete(n); } })();
  }
  // موديل مستني ودوره جه؟ اللاعب هادي، أو ضرب متواصل بقاله hold
  due() { const t = now(); return Object.keys(this.got).length > 0 && (t - this.lastShot >= SHARP.quiet || t - this.since >= SHARP.hold); }
  // موديل وصل: يتركّب واللاعب هادي. فشل = المستوى اللي تحته، ولو الـworker وقع بسببه مايتجرّبش تاني
  // التركيب مابيمسكش d.busy: أوله تحميل MediaPipe وتجهيز wasm، وده كان بيوقّف الكشف العادي (والشارات) ثواني على جهاز مضغوط. fitting بيمنع تركيبين مع بعض، وcheck() بيستناه
  // برّه الماتش (اللوبي): بس لما العين مش شغّالة (آخر كشف من أكتر من idle)، فالتصوير مايقفش
  async feed() {
    const d = this.det, n = Object.keys(this.got)[0], src = d.w; if (!this.due() || this.fitting || d.checking || !src || !d.room?.() && now() - d.last < SHARP.idle) return; const buf = this.got[n]; delete this.got[n]; this.fitting = true; const t = now();
    try { const { r } = await d.ask({ t: 'model', name: n, buf, v: V }, [buf], 12000, 'sharp stuck'); if (d.w === src) { this.stat.fit[n] = Math.round(now() - t); if (r.ok) this.have[n] = r; else { this.ban.add(n); console.warn(n, r.why); } if (r.lost?.length) this.fell(r.lost); } } catch (e) { console.warn(e); if (d.w === src) { this.ban.add(n); setTimeout(() => d.check()); } }
    this.fitting = false; this.since = now(); if (this.on) this.jobs = this.jobs.filter(j => j.pic);
  }

  // ---------- اللي العين السريعة عارفاه ----------
  seen() {
    super.seen(); this.v08.seen(); const d = this.det, t = now(); if (this.src !== d.w && (this.src || d.room?.()) || this.dropped && d.room?.()) this.start();   // worker جديد، أو أول ماتش، أو ماتش بعد ما خرج من غرفة والتنزيل اتلغى
    this.warmUp();
  }
  // التسخين: بعد كل كشف هيكل، ومع العين السريعة بعد كشف الصناديق كمان (detect.js step)، عشان الماسك اللي جاهز للضغطة يفضل أحدث
  warmUp() {
    const d = this.det, t = now(); if (!this.on || !d.room?.() || !d.map) return;   // برّه الماتش (التصوير في اللوبي) مفيش تسخين، حتى لو الموديلات اتركّبت هناك
    const f = focalOf(d.map.vw, d.map.vh), close = !!this.gate(t, [{ x: 0, y: 0 }], SHARP.near * Math.PI / 180 * f); this.dwell = close ? this.dwell ?? t : null;
    // الميزانية بتتعبّى بالوقت قبل السؤال (EYE2.fast): من غيرها لو نزلت تحت الصفر (التركيب مثلًا) التسخين كان بيقف لحد أول طلقة
    if (this.due()) return;   // التركيب قبل التسخين: واحد بينشّن على شخص طول الوقت كان بيمنع الموديل يتركّب
    if (close && t - this.dwell >= SHARP.dwell && !this.jobs.length && t - (this.plate?.at ?? -1e9) >= SHARP.warm && (EYE2.fast && d.fastOn ? this.pay(t) : (this.tank ?? 1) > 0)) { this.stat.warm++; this.pay(t); this.push(t, [{ x: 0, y: 0 }], SHARP.near * Math.PI / 180 * f, true); }
  }
  // ماسك أقدم من every ينفع للضغطة؟ الجيرو بيقول العلامة اتحركت قد إيه (off). من غيره: العين السريعة لازم تكون شافت الشخص بعد الماسك في نفس المكان والمقاس تقريبًا، وإلا اللاعب ممكن يكون لفّ والماسك بيحكم على مكان قديم
  // المقارنة على نفس التتبّع (ref: الشخص الأقرب للعلامة وقت الماسك، من الهيكل k ومن صناديق الكاشف b كل واحد لوحده عشان مقاس جذع قصاد مقاس صندوق مايتلخبطوش)
  // أي دليل أحدث من الماسك لازم يقول نفس المكان والمقاس، وآخر دليل (أو الماسك نفسه لو مفيش أحدث) عمره blind بالكتير وقت الضغطة
  steady(P, t, r) {
    if (this.det.drift?.(P.at)) return true; const A = P.ref, B = this.ref(t); if (!A || !B) return false; let last = P.at, any = false;
    for (const w of ['k', 'b']) {
      const a = A[w], b = B[w]; if (!a || !b || b.id !== a.id) continue; any = true; if (b.at <= P.at) continue; const k = b.size / a.size;
      if (!(k > .8 && k < 1.25 && Math.hypot(b.x - a.x, b.y - a.y) <= Math.max(2 * r, .06 * b.size))) return false; last = Math.max(last, b.at);
    }
    return any && t - last <= SHARP.blind;
  }
  ref(t) {
    const d = this.det, m = d.map; if (!m) return null; const c = { x: m.vw / 2, y: m.vh / 2 }, near = (L, f) => { let q = null, e = 1.5; for (const o of L) { const g = f(o), v = Math.hypot(g.x - c.x, g.y - c.y) / g.size; if (v < e) { e = v; q = g; } } return q; };
    const k = t - d.at > d.fresh ? null : near(d.tracks, q => ({ x: q.x, y: q.y, size: q.size, at: q.at, id: q.bid ?? q.o })), b = near((d.boxes || []).filter(q => t - q.at <= SHARP.ready), q => ({ x: (q.x0 + q.x1) / 2, y: (q.y0 + q.y1) / 2, size: Math.max(1, q.y1 - q.y0) * .5, at: q.at, id: q.id }));
    return k || b ? { k, b } : null;
  }
  // الضلمة والضباب والحركة (الرجوع لـ0.8 بيحكم بالهيكل بس): العين السريعة بتقف dim بعد آخر طلقة رجعت لـ0.8 بسببهم عشان الهيكل ياخد كل الكشف بسلّم القصّات القديم (البوابة المزدوجة: الليل كان بيخسر 6 نقط)
  dim(t) { return t - (this.dimAt ?? -1e9) < SHARP.dim; }   // من الرجوع الحقيقي وقت الضغط بس: ضلمة الكادر بتتقاس على قصّة الهيكل، وقصّة الصندوق على لبس غامق كانت بتقفل العين السريعة في النور العادي
  // «هتتحسب» (العلامة، EYE2.fast): آخر ماسك عليه صندوق عمره أقل من count، والعلامة دلوقتي (بعد لفّة الموبايل) على بكسلات شخص بنفس قاعدة الحكم من غير الهيكل. مش وعد: الحكم وقت الضغط هو اللي بيقرر
  hot() {
    const P = this.plate, d = this.det, t = now(); if (!P?.box || !P.sel || t - P.at > SHARP.count || !this.on) return false; const o = this.off(P.at), x = P.vw / 2 + o.x, y = P.vh / 2 + o.y, m = P.map; if (x < m.sx || x > m.sx + m.w || y < m.sy || y > m.sy + m.h) return false;
    const r = radius(null, focalOf(P.vw, P.vh)), b = P.back, mul = P.mul ? disc(P.mul, m, x, y, r) : b?.plate.mul ? disc(b.plate.mul, b.plate.map, x + b.x, y + b.y, r) : null, u = P.u || 0;
    return rule(disc(P.sel, m, x, y, r), mul, false, false, u, darkOf(P.luma, u, (P.box.y1 - P.box.y0) / P.vh)) === 'hit' && !d.odd?.(stand(P.box, m));
  }
  // سرعة الشخص اللي تحت العلامة (بكسل كادر في المللي)، بنفس سماح الرعشة بتاع detect.moved
  glide(t) { if (!t) return { x: 0, y: 0 }; const v = Math.hypot(t.vx, t.vy) / t.size * 500, k = Math.max(0, Math.min(1, (v - .2) / .2)); return { x: t.vx * k, y: t.vy * k }; }
  // صندوق شخص تحت العلامة عمره قليل، في كادر دلوقتي: من هيكل العين السريعة أو من كاشف حكم قريب. born: وقت ما اتشاف فعلًا
  gate(t, pts, r, age = SHARP.box, mine = false) {   // mine: من العين السريعة بس، من غير صناديق الحكم
    const d = this.det, m = d.map, L = [], c = { x: m.vw / 2, y: m.vh / 2 }, add = (b, at, v) => { const o = this.off(at), x = v.x * (t - at) - o.x, y = v.y * (t - at) - o.y; L.push({ ...b, x0: b.x0 + x, x1: b.x1 + x, y0: b.y0 + y, y1: b.y1 + y }); };
    const fast = EYE2.fast && d.fastOn, win = fast ? Math.max(age, d.fresh, FAST_KEEP) : SHARP.box;   // العين السريعة: الهيكل بيتحدّث أقل (الكاشف واخد دور)، فالصندوق بيعيش قد لقطة 0.8 أو ذاكرة الصناديق (الأطول)، والصناديق نفسها متوقّعة لحد دلوقتي (ahead). ده مكان الشخص بس: الحكم من ماسك الكادر نفسه
    if (fast) for (const b of d.boxes) if (t - b.at < win) { const g = d.ahead(b, t); if (!d.boxOdd(g, m.vw, m.vh)) L.push({ ...g, born: b.at }); }
    if (t - d.at < win) for (const q of d.tracks) { if (d.odd(q.o)) continue; const [x0, y0, x1, y1] = q.o.box, M = q.o.m, e = q.o.torso * SHARP.pad; add({ x0: M.sx + (x0 - e) * M.k, x1: M.sx + (x1 + e) * M.k, y0: M.sy + (y0 - e) * M.k, y1: M.sy + (y1 + e) * M.k, score: 1, born: d.at, fast: !q.o.boxed }, d.at, this.glide(q)); }
    const P = mine ? null : this.plate; if (P && t - P.at < age) for (const b of P.boxes) if (t - (b.born ?? P.at) < age) add({ ...b, born: b.born ?? P.at }, P.at, { x: 0, y: 0 }); return pick(L, c, pts, r);
  }
  // لقطة كاملة للحظة الضغط: مين فين، وحكم العين السريعة عليه، وهيكله لو القصّة مالهاش هيكل
  snap() {
    const d = this.det, s = super.snap(), m = d.map, b = this.off(d.at), c = { x: m.vw / 2 + b.x, y: m.vh / 2 + b.y }; s.on.forEach((q, i) => { q.o = d.people[i]; q.v = d.identify(q.o); });
    s.fast = now() - d.at > d.fresh ? [] : d.people.map(o => { const v = d.moved(o); return { o, X: c.x - v.x * m.k, Y: c.y - v.y * m.k }; });
    const at = t => Math.hypot(t.x - c.x, t.y - c.y) / t.size; s.v = this.glide(now() - d.at < SHARP.stale ? [...d.tracks].sort((a, b) => at(a) - at(b)).find(t => at(t) < 1.5) : null); return s;
  }

  // ---------- الطلقة ----------
  fire(w, spread, done) {
    const d = this.det, t = this.lastShot = now(); if (!this.on || !d.map) return super.fire(w, spread, done);
    // الرجوع لـ0.8 بالظبط (نفس main.js لما الحكم بالبكسل مقفول): الكشف العادي، ولو مالقاش حد قصّتين Cue لو det.crops() (زي cueOn)
    // ومفيش صندوق تحت العلامة من العين السريعة أو الكاشف (نفس نافذة push) = الحكم هيسأل الكاشف على كادر قديم: برضه 0.8
    // نفس سحبات التشتيت للحكم بالبكسل وللرجوع لـ0.8: الطلقة واحدة مهما كان مين بيحكم
    const U = Array.from({ length: 2 * (w.pellets || 1) }, () => Math.random()), again = () => { let i = 0; return () => i < U.length ? U[i++] : Math.random(); };
    const { videoWidth: vw, videoHeight: vh } = d.v, f = focalOf(vw, vh), pts = rays(w, spread, f, again()), r = radius(w, f), cheap = t - this.lastJob < SHARP.spray, box = this.gate(t, pts, r, cheap ? SHARP.far : SHARP.box);
    const e = this.why = this.env(t), F = PIX.fall, fall = e.luma >= 0 && e.luma <= F.luma ? 'dark' : e.spd >= F.move ? 'move' : e.sm >= F.blur ? 'blur' : F.box && !box ? 'box' : null;
    if (fall) { this.stat.back[fall]++; if (fall !== 'box') this.dimAt = t; const h = d.shoot(w, spread, again()); if (h) { done(h); return true; } return !!d.crops?.() && this.v08.fire(w, spread, done); }   // القصّات بنفس شرط main.js وهو مقفول (مكان public: لأ)
    const snap = this.snap(); this.stat.shots++;
    const shot = { t, pts, r, snap, old: d.shoot(w, spread, again()), done: h => { this.stat.late.push(now() - t); if (this.stat.late.length > 200) this.stat.late.shift(); done(h); } };
    const on = at => { const o = this.off(at), dt = t - at; return { ...shot, o: { x: o.x - snap.v.x * dt, y: o.y - snap.v.y * dt } }; }, P = this.plate;   // العلامة فين في كادر أقدم: لفّة الموبايل ناقص حركة الهدف
    const use = age => P && t - P.at <= age && (P.box || !P.warm) && this.holds(P, on(P.at));
    // العين السريعة: الضغطة بتلاقي حكم التسخين جاهز (ready)، أو بتلحق تسخين شغّال دلوقتي بدل ما تستنى حكم جديد ورا الكشف العادي
    const fast = EYE2.fast && d.fastOn; if (use(SHARP.every) || fast && P?.box && this.steady(P, t, r) && use(SHARP.ready)) { this.stat.reuse++; if (P.warm) this.stat.ready = (this.stat.ready || 0) + 1; this.settle(on(P.at), P); return true; }
    const L = this.jobs.filter(j => !j.end && !j.warm), hot = fast && this.jobs.find(j => j.warm && j.run && !j.end && t - j.at <= SHARP.ready), live = L.find(j => t - j.at <= SHARP.join) || (L.length > 1 && t - L.at(-1).at <= SHARP.stale ? L.at(-1) : null) || hot; if (live) { this.stat.joined++; const s = on(live.at); live.shots.push(s); live.pts.push(...pts.map(p => ({ x: p.x + s.o.x, y: p.y + s.o.y }))); return true; }
    if (!this.pay(t)) { this.stat.refused++; if (use(SHARP.stale)) this.settle(on(P.at), P); else this.give(shot, shot.old, 'old'); return true; }
    if (!this.push(t, pts, r, false, { ...shot, o: { x: 0, y: 0 } }, cheap, box)) { this.stat.skip++; if (use(SHARP.stale)) this.settle(on(P.at), P); else this.give(shot, shot.old, 'old'); return true; }
    this.jobs = this.jobs.filter(j => !j.warm || j.run || j.at === t); this.lastJob = t; if (cheap) this.stat.cheap++; this.pump(); return true;
  }
  // false = مفيش حكم: رشّة مفيهاش صندوق تحت العلامة، والكاشف لسه سائل من أقل من scan
  push(t, pts, r, warm, shot, cheap = false, had) {
    // في الرشّة صندوق الكاشف بيعيش لحد far بتزحيق لفّة الموبايل. had = الصندوق اللي fire جابته بنفس النافذة
    const box = had !== undefined ? had : this.gate(t, pts, r, cheap ? SHARP.far : SHARP.box); let ask; if (!box && !warm) { if (cheap && t - this.scanAt < SHARP.scan) return false; this.scanAt = t; if (cheap) ask = this.scanN++; }
    const v = this.det.v, pic = createImageBitmap(v), last = [...this.jobs].reverse().find(j => j.big) || this.lastBig; pic.catch(() => { }); let back = null;
    const ref = EYE2.fast && this.det.fastOn ? this.ref(t) : null, g = shot?.snap.v || { x: 0, y: 0 }, shift = at => { const o = this.off(at); return { x: o.x - g.x * (t - at), y: o.y - g.y * (t - at) }; }, Q = this.plate;
    if (last && t - last.at < (cheap ? SHARP.far : SHARP.back)) back = { job: last, ...shift(last.at) };
    // رشّة على صندوق من الكاشف: هيكل الحكم اللي فات بنفس التزحيق بدل هيكل جديد
    const src = Q?.people?.length ? { people: Q.people, at: Q.at, x: 0, y: 0 } : Q?.mates, q = Q && shift(Q.at), mates = cheap && box && !box.fast && src && t - src.at < SHARP.far ? { people: src.people, at: src.at, x: q.x + src.x, y: q.y + src.y } : null;   // وهيكل متورّث من حكم رخيص قبله: التزحيقين على بعض
    this.jobs.push({ at: t, pic, pts: [...pts], r, warm, vw: v.videoWidth, vh: v.videoHeight, zoom: this.det.zoom, box, ask, cheap, mates, smear: this.smear(t), back, big: !back, ref, shots: shot ? [shot] : [], end: false }); return true;
  }
  // اللي بيقرر الرجوع لـ0.8: ضلمة الكادر من الكشف العادي، وسرعة الهدف تحت العلامة من التتبع (عرض كادر في الثانية، بعد ما لفّة الموبايل اتشالت)، ومسحة الجيرو
  env(t) {
    const d = this.det, vw = d.v.videoWidth, vh = d.v.videoHeight, c = { x: vw / 2, y: vh / 2 }, at = q => Math.hypot(q.x - c.x, q.y - c.y) / q.size, on = q => { if (!q.o?.box || !q.o.m || d.odd(q.o)) return false; const [x0, y0, x1, y1] = q.o.box, M = q.o.m, e = q.o.torso * SHARP.pad; return c.x > M.sx + (x0 - e) * M.k && c.x < M.sx + (x1 + e) * M.k && c.y > M.sy + (y0 - e) * M.k && c.y < M.sy + (y1 + e) * M.k; }, T = t - d.at < SHARP.stale ? [...d.tracks].filter(on).sort((a, b) => at(a) - at(b))[0] : null;   // الشخص اللي العلامة جوه صندوقه
    return { luma: d.luma ?? -1, spd: T ? Math.hypot(T.vx || 0, T.vy || 0) * 1000 / vw : 0, sm: this.smear(t) };
  }
  // المسحة على الكادر (بكسل) لحظة t: لفّة الموبايل في زمن التعريض، من الجيرو. من غير جيرو: صفر
  smear(t) { const d = this.det.drift?.(t - PIX.expo, t), v = this.det.v; return d && d.z < -.5 && v?.videoWidth ? focalOf(v.videoWidth, v.videoHeight) * Math.hypot(d.x, d.y) / -d.z : 0; }
  // بعد كل كشف عادي، أو فورًا لو الـworker فاضي. لو الموديلات لسه بتوصل: نفس pump بتاع Cue
  async pump() {
    const j = this.jobs.find(j => !j.end && j.pic), d = this.det; if (this.v08.jobs.some(q => !q.end) && !d.busy && !d.checking) return this.v08.pump(); if (now() - this.since >= SHARP.hold && this.due()) return this.feed(); if (!j) { if (this.jobs.some(j => !j.end)) return super.pump(); return this.feed(); } if (d.busy || d.checking) return; d.busy = j.run = true; let P = null;
    try {
      const bmp = await j.pic.catch(() => null), t = now(); if (bmp && this.on && t - j.at < SHARP.stuck) {
        const B = j.back?.job.plate, ok = B?.mul && B.box, mul = this.tier === 'full' && !ok, res = await d.ask({ t: 'sharp', bmp, vw: j.vw, vh: j.vh, zoom: j.zoom, pts: j.pts, r: j.r, box: j.box, mul, pose: !j.warm && !(j.cheap && (j.box?.fast || j.mates)), ask: j.ask, max: PIX.max, smear: j.smear, v: V }, [bmp], 4000, 'sharp stuck'), ms = now() - t;
        const { t: _, lost, ...r } = res; if (lost?.length) this.fell(lost); else { P = { ...r, at: j.at, warm: j.warm, vw: j.vw, vh: j.vh, tier: r.mul || ok && this.tier === 'full' ? 'full' : 'light', back: !r.mul && ok && this.tier === 'full' ? { plate: B, x: j.back.x, y: j.back.y } : null, mates: r.people ? null : j.mates, ref: j.ref }; if (P.box) P.boxes = P.boxes?.length ? P.boxes : [P.box];
        // stat.part: الوقت بيروح فين، مجموع وعدد لكل مرحلة من الـworker
        this.ms = this.ms ? this.ms * .8 + ms * .2 : ms; this.tank -= ms; this.stat.jobs++; for (const [k, v] of Object.entries({ ...r.ms, all: ms, ...j.warm && { warm: ms } })) { const q = this.stat.part[k] ||= [0, 0]; q[0] += v; q[1]++; } if (P.box && !j.warm) { const L = this.times[r.mul ? 'full' : 'light']; L.push(ms); if (L.length > 9) L.shift(); } j.plate = P; j.back = null; if (r.mul) this.lastBig = j; if (!this.plate || this.plate.at < P.at) this.plate = P; }
      } else bmp?.close();
    } catch (e) { console.warn(e); this.bad++; setTimeout(() => d.check()); }
    d.busy = false; j.end = true; this.jobs = this.jobs.filter(q => q !== j); for (const s of j.shots.splice(0)) P ? this.settle(s, P) : this.give(s, s.old, 'old'); clearTimeout(this.sweep); this.sweep = setTimeout(() => this.wipe(), 1000);
    if (this.jobs.length && now() - d.last < 250) this.pump();   // اللي مستني يكمّل على طول، إلا لو العين السريعة ليها دور
  }
  // الماسكات واللقطات مابتعيشش بعد الضرب
  wipe() { if (this.jobs.length) return; this.plate = this.lastBig = null; this.dwell = null; }

  // ---------- الحكم ----------
  // العلامة لسه جوه اللي الحكم ده شافه؟ لفّة سريعة بين الاتنين: مانعرفش
  holds(P, s) { const m = P.map, x = P.vw / 2 + s.o.x, y = P.vh / 2 + s.o.y; return P.box ? x >= m.sx && x <= m.sx + m.w && y >= m.sy && y <= m.sy + m.h : Math.hypot(s.o.x, s.o.y) <= s.r * 2; }
  settle(s, P) {
    if (!this.holds(P, s)) return this.give(s, s.old, 'old'); if (!P.box) return this.none(s, P); const d = this.det, aim = { x: P.vw / 2 + s.o.x, y: P.vh / 2 + s.o.y };
    const L = (P.people ? P.people.map(o => ({ o, x: 0, y: 0 })) : P.mates ? P.mates.people.map(o => ({ o, x: P.mates.x, y: P.mates.y })) : s.snap.fast.map(q => ({ o: q.o, x: q.X - aim.x, y: q.Y - aim.y }))).filter(q => !d.odd(q.o)), h = judge(P, aim, s.pts, s.r, L, d.zoneAt); if (!h) return this.none(s, P);
    const body = h.o || this.body(h, P, s), spot = place(body), shift = h.o && !P.people ? L.find(q => q.o === h.o) : { x: 0, y: 0 }, here = { ...spot, x: spot.x - shift.x - s.o.x, y: spot.y - shift.y - s.o.y };
    if (d.odd(body)) { this.stat.none++; return s.done(null); }   // رجلي أنا، أو مقاس مش معقول
    const at = this.at(h.p, s.t), base = { zone: h.zone, hits: h.hits, dist: body.dist, at, cue: true, by: P.tier }; if (h.cover) { this.stat.cover++; return s.done({ who: undefined, status: 'none', ...base, why: 'cover' }); }
    const v = this.whose(body, here, s.snap); this.give(s, { who: v.who, ally: v.ally, status: v.status, ...base, ...v.lock && { lock: v.lock }, ...v.why && { why: v.why } }, P.tier);
  }
  // البكسل قال مفيش. لو العين السريعة شايفة جسم عند النقطة نفسها (من غير سماح) يبقى فيه حاجة قدامه: «ورا ساتر»، حتى لو الكاشف مالقاش صندوق. الماسك الصغير شايف شخص هناك: مانقولش ساتر. غير كده: في الهوا
  none(s, P) {
    const d = this.det; for (const { o, X, Y } of s.snap.fast) if (!d.odd(o)) for (const p of s.pts) { if (P.box && disc(P.sel, P.map, P.vw / 2 + s.o.x + p.x, P.vh / 2 + s.o.y + p.y, s.r) >= PIX.yes) continue; const zone = d.zoneAt(o, (X + p.x - o.m.sx) / o.m.k, (Y + p.y - o.m.sy) / o.m.k); if (zone) { this.stat.cover++; return s.done({ who: undefined, status: 'none', zone, hits: 0, dist: o.dist, at: this.at(p, s.t), cue: true, by: P.box ? P.tier : 'full', why: 'cover' }); } }
    this.stat.none++; s.done(null);
  }
  give(s, h, by) { this.stat.by[by]++; s.done(h); }
  at(p, t) { const o = this.off(t); return this.det.at2d({ x: p.x - o.x, y: p.y - o.y }); }
  // شخص الصندوق لقاه والهيكل لأ: مسافته من آخر تتبّع جوه نفس الصندوق، وإلا من الصندوق
  body(h, P, s) {
    const b = h.box, t = [...s.snap.on, ...s.snap.lost].find(t => { const x = t.x + s.o.x, y = t.y + s.o.y; return x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1; }), o = stand(b, P.map, t ? focalOf(P.vw, P.vh) * .52 / t.size : undefined); o.was = t; return o;
  }
  // مين ده: العين السريعة شايفاه دلوقتي = حكمها. كان متتبّع من لحظة = نفس التتبّع. غير كده قواعد Cue.who
  whose(o, here, snap) {
    const d = this.det, live = o.boxed ? snap.on.find(t => t === o.was) : snap.on.find(t => t.o === o || twin(t, here)); if (live) return live.v;
    if (o.was?.id != null) { const S = d.known().map(r => ({ id: r.id, self: r.self, s: o.was.sum?.[r.id]?.sig === r.sig ? o.was.sum[r.id].s : -9 })), room = d.close(); if (room) return d.which({ ...o, sig: { up: true } }, S, room); const v = decide(S), r = v.status === 'enemy' ? d.roster.find(r => r.id === v.id) : undefined; return r?.ally ? { ...v, status: 'ally', ally: r } : { ...v, who: r }; }
    const v = this.who(o, here, snap); return o.boxed && v.status === 'stranger' ? { ...v, status: 'unsure' } : v;   // لبسه ماتشافش، فمانقولش «مش معانا»
  }
}
