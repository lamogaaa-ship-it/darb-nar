// عين اللعبة: بتاخد لقطات من الكاميرا، وتعرف العلامة واقفة على راس ولا جسم، وده لاعب معانا ولا حد غريب.
import { CW, focalOf, within } from './lens.js';
import { among, score, similar, decide } from './look.js';
import { EYE2 } from './eye/flags.js';
import * as FL from './eye/flags.js';   // eyeRoom بالـnamespace: اختبارات بتبدّل flags.js بنسخة فيها EYE2 بس
import { noteWhere } from './eye/where.js';   // تقرير الضرب: المكان وعدد الخصوم (step بيحدّثهم)
export { average, similar } from './look.js';

const CROPS = [1, .55, .3];          // الكادر كله، ثم تقريب على النص عشان البعيد
const FRESH = 400, OLDEST = 1200;    // أقصى عمر للقطة ينفع نضرب عليها (مللي)، وآخر حد لموبايل كشفه بطيء
const STILL = { x: 0, y: 0 };
// حراسة المكان الخاص (HIT_PLAN 3.4): مسافة معقولة بالمتر (tall: طول واقف)، وجسمي أنا: لازق في آخر الكادر من تحت، طوله أكتر من body منه، والموبايل مايل لتحت أكتر من tilt درجة
const GUARD = { near: .4, far: 40, tall: 1.7, edge: .98, body: .6, tilt: 35 };
const CUE0 = EYE2.cue;               // مفتاح القصّات زي ما هو في الملف، قبل ما main.js يفتحه من الرابط (?cue=1) لـ«اختبار الكشف» بس
// العين السريعة بالصناديق (EYE2.fast، HIT_PLAN 3.3): scan كل كام مللي الكاشف على القصّة الواسعة (لازم أقل من SHARP.box عشان الحكم مايسألش الكاشف تاني)، keep ذاكرة الصندوق، iou أقل تطابق بين صندوقين،
// fit القصّة حوالين الشخص الأقرب للعلامة (نص الكادر) كام مرة قد بُعده، ومن min لحد الكادر الواسع. trust: الصندوق اللي مالوش هيكل خالص بياخد شارة بس لو اتشاف مرتين ودرجته الأعلى فوق كده
// count: عمر ماسك التسخين اللي العلامة بتقول منه «هتتحسب». ASK مقاس صورة الكاشف (زي js/eye/models.js، من غير مايتحمّل هنا)
// tight: كل كشف صناديق تاني بيبقى على قصّة أضيق حوالين العلامة (الجزء ده من الواسعة)، عشان البعيد واللي باين منه جزء تحت العلامة
const FAST = { stale: .5, scan: 240, keep: 700, iou: .3, fit: 1.2, min: .3, trust: .3, count: 450, ask: 320, tight: .5, sure: .6 };   // sure: درجة الصندوق اللي بيبقى شخص من أول مرة
const iou = (a, b) => { const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0); if (w <= 0 || h <= 0) return 0; const i = w * h; return i / ((a.x1 - a.x0) * (a.y1 - a.y0) + (b.x1 - b.x0) * (b.y1 - b.y0) - i); };

export class Detector {
  constructor(video) {
    this.v = video; this.c = { width: CW, height: 384 }; this.people = []; this.at = 0; this.ms = 0; this.fps = 0; this.ci = 0; this.miss = 0; this.zoom = 1; this.roster = []; this.me = null; this.tracks = [];
    this.busy = false; this.last = 0; this.cue = null; this.onresult = null; this.drift = null; this.info = null; this.boxes = []; this.bid = 0; this.scanAt = -1e9; this.scanMs = 0; this.scans = 0;
  }
  // العين السريعة بالصناديق شغّالة دلوقتي؟ المفتاح، والكاشف متركّب في الـworker (موديلات الحكم بالبكسل)، وجوه ماتش. غير كده العين زي 0.9 بالحرف
  get fastOn() { return !!EYE2.fast && !!this.w && !!this.cue?.have?.det && !!this.room?.() && !this.cue.dim?.(performance.now()) && !this.cue.pan?.(performance.now()); }   // pan: لفّة أو حركة أسرع من حد العين السريعة (SHARP.mvMax، واهتزاز الجيرو فوق PIX.fall.blur) = المسار القديم كله
  // q: لازم تتنده قبل اللعب. force: 'main' أو 'cpu' أو 'gpu' للتجربة من الرابط (?eye=)
  load(force) { return this.loading ||= this.open(force).catch(e => { this.loading = null; throw e; }); }
  async open(force) {
    const dg = force === 'cpu' ? 'CPU' : force === 'gpu' ? 'GPU' : undefined;
    if (force !== 'main' && typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function') {
      try {
        this.w = new Worker(new URL('./eye-worker.js', import.meta.url)); this.talk(this.w);
        const r = await this.ask({ t: 'load', force: dg, pixel: !!EYE2.pixel }, null, 45000, 'worker timeout'); this.info = { ...r.info, where: 'worker' };
        if (EYE2.cue) await import('./eye/cue.js').then(({ Cue }) => this.cue ||= new Cue(this)).catch(e => console.warn(e)); return; // في الـworker بس: في الصفحة كل قصّة هتوقّف الرسم. الحكم بالبكسل مش هنا: pix()
      } catch (e) { console.warn('worker eye failed, using page', e); this.w?.terminate(); this.w = null; }
    }
    const { Core } = await import('./eye-core.js'); this.core = new Core(); this.info = { ...await this.core.load(dg), where: 'page' };
  }
  // الحكم بالبكسل (EYE2.pixel) بيتحمّل مع اللوبي (early) أو أول ماتش، مش مع العين: «اختبار الكشف» والتدريب و?pixel=0 مابيحمّلوش sharp.js ولا pixel.js.
  // لحد ما يتحمّل، this.cue هو Cue المقفول بالحرف (أو مفيش)، فالطلقة بتمشي زي 0.9. وبعدها Cue ده بيبقى v08 جوه Sharp بطلقاته اللي لسه مستنية
  pix() {
    if (!EYE2.pixel || !this.w) return null;
    return this.sharpP ||= import('./eye/sharp.js').then(({ Sharp }) => { if (!(this.cue instanceof Sharp)) this.cue = new Sharp(this, this.cue); return this.cue; }).catch(e => { console.warn(e); this.sharpP = null; return null; });
  }
  // اللوبي: early بيحمّل وينزّل ويركّب. drop: خرج من الغرفة، والتحميل لو لسه ماخلصش مابيبدأش تنزيل بعد كده
  get pixOn() { return !!EYE2.pixel && !!this.w; }   // الحكم بالبكسل هيتحمّل في الماتش (للاختبارات والتقرير)
  early() { this.want = true; this.pix()?.then(s => this.want && s?.early?.()); }
  drop() { this.want = false; this.cue?.drop?.(); }
  // كل سؤال للـworker برقم، والرد بيرجع لصاحبه. كده تركيب موديل (EYE2.pixel) مابيمسكش busy، والكشف العادي بيكمّل وهو مستني تحميل أو تجهيز.
  // الرد المتأخر بعد ما سؤاله اتلغى بالوقت بيتساب، ومايتفهمش إنه رد سؤال تاني
  talk(w) { const P = this.pend = new Map(); this.qid = 0; w.onmessage = ({ data }) => { const q = P.get(data.id); if (!q) return; P.delete(data.id); data.t === 'err' ? q.no(new Error(data.msg)) : q.ok(data); }; w.onerror = e => { const L = [...P.values()]; P.clear(); for (const q of L) q.no(new Error(e.message || 'worker error')); }; }
  // ms: الوقت خلص = السؤال بيتشال من pend على طول وبيرفض بـwhy (حتى لو pend اتمسح مع worker جديد)، ورده لو وصل بعدين بيتساب
  ask(m, move, ms, why = 'worker timeout') {
    return new Promise((ok, no) => { const id = ++this.qid, P = this.pend, T = ms ? setTimeout(() => { P.delete(id); no(new Error(why)); }, ms) : 0; P.set(id, { ok: r => { clearTimeout(T); ok(r); }, no: e => { clearTimeout(T); no(e); } }); this.w.postMessage({ ...m, id }, move || []); });
  }
  // بعد الرجوع من الخلفية كارت الشاشة ممكن يكون وقع. نتأكد، ولو وقع نحمّل من جديد.
  // lost: الـcontext مات فعلًا، فمفيش داعي للاختبار
  async check(lost) {
    if (!this.info?.ok || this.checking) return; this.checking = true;
    while (this.busy || this.cue?.fitting) await new Promise(r => setTimeout(r, 30));   // تركيب موديل شغّال: مانقطعهوش بالاختبار ولا بإعادة التحميل
    this.busy = true; let ok = false;
    if (!lost) try { const r = this.w ? await this.ask({ t: 'test' }, null, 5000, 'test timeout') : this.core.test(); ok = r.ok; if (ok && r.lost?.length) this.cue?.fell?.(r.lost); } catch (e) { console.warn(e); }
    if (!ok) { this.w?.terminate(); this.pend?.clear(); this.w = this.core = null; this.loading = null; try { await this.load(); } catch (e) { console.warn(e); } }
    this.busy = this.checking = false;
  }
  // اللقطة بتكبر لحد ما اللي بعدها تخلص: زمن الكشف مرتين وشوية. حد ثابت 400 كان بيرفض نص طلقات موبايل كشفه 250 مللي، وكل طلقات موبايل كشفه 400. الموبايل السريع زي ما هو
  get fresh() { return Math.min(OLDEST, Math.max(FRESH, this.ms * (this.w ? 2.4 : 2.9) + 60) + (this.fastOn ? this.scanMs : 0)); }   // العين السريعة وهي شغّالة دلوقتي (مش وقت الوقفة): كشف الصناديق بياخد دور بين لقطتين هيكل
  // مكان القصّة في كادر الكاميرا
  crop() {
    const vw = this.v.videoWidth, vh = this.v.videoHeight; let ci = this.ci; const need = 1 / this.zoom; while (ci < CROPS.length - 1 && CROPS[ci] > need * 1.3) ci++;
    const w = Math.min(vw, vh) * CROPS[ci], h = Math.min(vh, w * 1.5);
    return { sx: (vw - w) / 2, sy: (vh - h) / 2, w, h, k: w / CW, H: Math.round(CW * h / w), vw, vh };
  }
  // ---------- العين السريعة بالصناديق (EYE2.fast) ----------
  // القصّة الواسعة للكاشف: نفس مساحة أوسع قصّة هيكل (المربع اللي في النص)
  wide(tight) { const vw = this.v.videoWidth, vh = this.v.videoHeight, s = Math.min(vw, vh) * (tight ? FAST.tight : 1); return { sx: (vw - s) / 2, sy: (vh - s) / 2, w: s, h: s, k: s / FAST.ask, H: FAST.ask, vw, vh }; }
  // قصّة الهيكل على مقاس الشخص الأقرب للعلامة، ونصها العلامة (فالحسابات اللي بتفترض العلامة في نص القصّة زي ما هي). مفيش صندوق قريب: نفس سلّم القصّات القديم
  fit() {
    const vw = this.v.videoWidth, vh = this.v.videoHeight, c = { x: vw / 2, y: vh / 2 }, t = performance.now(), gap = b => Math.hypot(Math.max(b.x0 - c.x, 0, c.x - b.x1), Math.max(b.y0 - c.y, 0, c.y - b.y1)) / Math.max(1, b.y1 - b.y0);
    const b = this.boxes.filter(b => t - b.at <= FAST.keep).map(b => this.ahead(b, t)).sort((p, q) => gap(p) - gap(q))[0]; if (!b || gap(b) > 1.5) return this.crop();
    const M = Math.min(vw, vh), w = Math.min(M, Math.max(M * FAST.min, 2 * FAST.fit * Math.max(c.x - b.x0, b.x1 - c.x), 2 * FAST.fit * Math.max(c.y - b.y0, b.y1 - c.y) / 1.5)), h = Math.min(vh, w * 1.5);
    return { sx: (vw - w) / 2, sy: (vh - h) / 2, w, h, k: w / CW, H: Math.round(CW * h / w), vw, vh };
  }
  // لفّة الموبايل من وقت a لوقت b ببكسل الكادر: اللي يتجمع على مكان قديم عشان يبقى في كادر b (زي follow)
  pan(a, b) { const vw = this.v.videoWidth, vh = this.v.videoHeight, f = focalOf(vw, vh), d = this.drift?.(a, b); return d && d.z < -.5 ? { x: -f * d.x / -d.z, y: f * d.y / -d.z } : STILL; }
  // مكان صندوق متتبّع وقت t: لفّة الموبايل وحركته هو (لحد 300 مللي)
  ahead(b, t) { const p = this.pan(b.at, t), dt = Math.max(0, Math.min(300, t - b.at)), x = p.x + (b.vx || 0) * dt, y = p.y + (b.vy || 0) * dt; return { x0: b.x0 + x, y0: b.y0 + y, x1: b.x1 + x, y1: b.y1 + y, score: b.score }; }
  // مسافة تقريبية من صندوق (زي js/eye/pixel.js boxDist، من غير مايتحمّل هنا)
  boxDist(b, vw, vh) { const f = focalOf(vw, vh), w = Math.max(1, b.x1 - b.x0), h = Math.max(1, b.y1 - b.y0), whole = b.y0 > 2 && b.y1 < vh - 2 && h / w > 1.8; return whole ? GUARD.tall * f / h : Math.min(GUARD.tall * f / h, .5 * f / w); }
  // الحراسة (HIT_PLAN 3.4) على الصندوق: مقاس مش معقول، أو رجلي أنا (لازق في آخر الكادر وطويل والموبايل مايل لتحت)
  boxOdd(b, vw, vh) { const d = this.boxDist(b, vw, vh); if (d < GUARD.near || d > GUARD.far) return 'size'; return b.y1 > vh * GUARD.edge && b.y1 - b.y0 > vh * GUARD.body && (this.tilt?.(performance.now()) ?? 0) < -GUARD.tilt ? 'me' : null; }
  // صناديق كشف جديد: كل واحد بيكمّل أقرب صندوق قديم ليه (بعد لفّة الموبايل وحركته)، والقديم اللي ماتشافش بيفضل لحد keep في آخر مكان متوقّع
  see(boxes, m, at) {
    const old = this.boxes.filter(b => at - b.at <= FAST.keep), used = new Set(), out = [];
    const cut = m.w < Math.min(m.vw, m.vh) - 1, e = m.w * .01, edge = b => cut && (b.x0 < m.sx + e || b.y0 < m.sy + e || b.x1 > m.sx + m.w - e || b.y1 > m.sy + m.h - e);   // القصّة الضيقة: الصندوق المقطوع بحافتها مش مقاسه الحقيقي، والواسعة هتشوفه كله
    for (const b of boxes.filter(b => !edge(b) && !this.boxOdd(b, m.vw, m.vh)).sort((p, q) => q.score - p.score)) {
      let best = null, bv = FAST.iou; for (const q of old) { if (used.has(q)) continue; const v = iou(this.ahead(q, at), b); if (v >= bv) { bv = v; best = q; } }
      if (!best) { const nb = { ...b, at, vx: 0, vy: 0, id: ++this.bid, n: 1, top: b.score }; if (EYE2.hold) { const V = this.cue?.vpath?.(null, at, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, null, 1); if (V) { nb.h = V[0]; nb.rv = null; } } out.push(nb); continue; } used.add(best);
      const p = this.pan(best.at, at), dt = at - best.at, h = Math.max(1, b.y1 - b.y0), k = best.n > 1 ? 1 - Math.exp(-dt / 150) : 1, rx = ((b.x0 + b.x1 - best.x0 - best.x1) / 2 - p.x) / Math.max(10, dt), ry = ((b.y0 + b.y1 - best.y0 - best.y1) / 2 - p.y) / Math.max(10, dt);
      let vx = best.vx + (rx - best.vx) * k, vy = best.vy + (ry - best.vy) * k; const v = Math.hypot(vx, vy) / (h * .3) * 500; if (v > 5) { vx *= 5 / v; vy *= 5 / v; }   // نفس سقف pace: 5 أحجام جذع في نص ثانية
      const nb = { ...b, at, vx, vy, id: best.id, n: best.n + 1, top: Math.max(best.top, b.score), sk: best.sk, T: best.T, rel: best.rel }; if (EYE2.hold) { const V = this.cue?.vpath?.(best.h, at, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, { x: rx * Math.max(10, dt), y: ry * Math.max(10, dt) }, Math.max(1, b.y1 - b.y0) * .5); if (V) { nb.h = V[0]; nb.rv = V[1]; } } out.push(nb);   /* rx/ry معوَّضين: (فرق المركز − pan(best.at, at)) / dt */
    }
    for (const q of old) if (!used.has(q)) out.push(q); this.boxes = out;
  }
  // الهيكل بيتربط بصندوقه (bid، ومقاس جذعه ومكانه جوه الصندوق). والصندوق اللي مالوش هيكل دلوقتي بيبقى شخص من غير أجزاء (boxed) عشان التتبّع والشارة والحكم: لو كان ليه هيكل قبل كده، أو اتشاف مرتين بدرجة كويسة
  stands(people, m, at) {
    const fb = o => ({ x0: m.sx + o.box[0] * m.k, y0: m.sy + o.box[1] * m.k, x1: m.sx + o.box[2] * m.k, y1: m.sy + o.box[3] * m.k }), mid = o => ({ x: m.sx + (o.sh.x + o.hip.x) / 2 * m.k, y: m.sy + (o.sh.y + o.hip.y) / 2 * m.k }), inb = (p, g) => p.x > g.x0 && p.x < g.x1 && p.y > g.y0 && p.y < g.y1;
    const L = this.boxes.filter(b => at - b.at <= FAST.keep).map(b => ({ b, g: this.ahead(b, at) })), used = new Set(), out = [];
    for (const o of people) {
      const B = fb(o), c = mid(o); let best = null, bv = 0; for (const q of L) { if (used.has(q)) continue; const on = inb(c, q.g), v = iou(B, q.g) + (on ? .2 : 0); if ((on || v >= FAST.iou) && v > bv) { bv = v; best = q; } }
      if (best) { used.add(best); const g = best.g, b = best.b; o.bid = b.id; b.sk = at; b.T = o.torso * m.k; b.rel = { x: (c.x - g.x0) / Math.max(1, g.x1 - g.x0), y: (c.y - g.y0) / Math.max(1, g.y1 - g.y0) }; }
    }
    // صندوق تاني على نفس الهيكل مش شخص تاني: هيكل مالقاش صندوقه ونصه جوه ده، أو متداخلين أكتر من النص. هيكل ليه صندوق تاني (جاره) مايمنعش
    for (const q of L) { if (used.has(q) || !(q.b.sk || q.b.n >= 2 && q.b.top >= FAST.trust || q.b.top >= FAST.sure) || people.some(o => o.bid == null && (inb(mid(o), q.g) || iou(fb(o), q.g) >= .2) || iou(fb(o), q.g) >= .5)) continue; out.push(this.stand(q.g, m, q.b)); }
    return out;
  }
  stand(g, m, b) {
    const f = focalOf(m.vw, m.vh), w = g.x1 - g.x0, h = g.y1 - g.y0, T = b.sk && b.T ? b.T : f * .52 / Math.max(.5, this.boxDist(g, m.vw, m.vh)), rel = b.sk && b.rel;
    const cx = rel ? g.x0 + rel.x * w : (g.x0 + g.x1) / 2, cy = rel ? g.y0 + rel.y * h : Math.min(g.y0 + T * 1.1, (g.y0 + g.y1) / 2), X = v => (v - m.sx) / m.k, Y = v => (v - m.sy) / m.k, t = T / m.k;
    const sh = { x: X(cx), y: Y(cy) - t / 2 }, hip = { x: X(cx), y: Y(cy) + t / 2 }, r = t * .23, head = { x: X((g.x0 + g.x1) / 2), y: Y(g.y0) + r, r };   // الراس فوق الصندوق: الشارة بتركب فوقه، ومفيش أجزاء للضرب (zoneAt)
    const p = Array.from({ length: 33 }, () => ({ x: hip.x, y: hip.y, s: 0 })); p[0] = { ...head, s: 0 }; for (const [i, q, dx] of [[11, sh, -.3], [12, sh, .3], [23, hip, -.2], [24, hip, .2]]) p[i] = { x: q.x + dx * t, y: q.y, s: .3 };
    return { boxed: true, bid: b.id, m, dist: f * .52 / T, torso: t, sh, hip, half: t * .3, head, caps: [], p, box: [X(g.x0), Y(g.y0), X(g.x1), Y(g.y1)], hCanvas: h / m.k, sig: { up: null, mid: null, low: null } };
  }
  // العلامة بتلات حالات (HIT_PLAN 3.3 و5): null = مفيش حد، sure 'seen' = شايف شخص (هيكل أو صندوق)، 'count' = ماسك التسخين بيقول الطلقة هتتحسب. الهيكل تحت العلامة زي ما هو، والصندوق لوحده state 'person'
  sure(a) {
    const hot = !!this.cue?.hot?.(); if (a) { a.sure = hot ? 'count' : 'seen'; return a; }
    const { x, y } = this.cross(), guard = this.close(); let best = null;
    for (const o of this.people) { if (!o.boxed || guard && this.odd(o)) continue; const e = o.torso * .1; if (x > o.box[0] - e && x < o.box[2] + e && y > o.box[1] - e && y < o.box[3] + e && (!best || o.dist < best.o.dist)) best = { o, zone: null }; }
    if (!best) return hot ? { o: null, zone: null, state: 'person', sure: 'count' } : null;
    best.dist = best.o.dist; best.sig = best.o.sig; Object.assign(best, this.identify(best.o), { state: 'person', sure: hot ? 'count' : 'seen' }); return best;
  }
  // بتتنده كل فريم. بتبدأ لقطة جديدة بس لما القديمة تخلص، وبتسيب للموبايل وقت يبرد.
  async step(now) {
    if (this.cue?.lower?.(now)) this.dimmed = now;   // EYE2.hold: «هتتحسب» بتنزل كل فريم أول ما الدليل يقدم، وmain بيرسم العلامة تاني لو dimmed === now (مقفول = ولا حاجة ولا حقل)
    if (this.busy || !(this.w || this.core) || !this.v.videoWidth || now - this.last < Math.max(50, this.ms * (this.w ? 1.2 : 1.7))) return;
    noteWhere(this);   // تقرير الضرب: المكان وعدد الخصوم (js/eye/where.js)، بنفس معدّل الكشف
    this.busy = true; this.last = now; const fast = this.fastOn, scan = fast && now - this.scanAt >= Math.max(FAST.scan, this.scanMs * 4) && now - this.at < this.fresh * FAST.stale,   // الهيكل بيعجّز: هو الأول   // الكاشف ربع وقت الـworker بالكتير على الموبايل البطيء
       m = scan ? this.wide(this.scans % 2 === 1) : fast ? this.fit() : this.crop(), shot = performance.now(), t0 = shot; let res;
    try {
      if (this.w) {
        const W = scan ? FAST.ask : CW, H = scan ? FAST.ask : m.H, g0 = performance.now(), bmp = await within(createImageBitmap(this.v, m.sx, m.sy, m.w, m.h, { resizeWidth: W, resizeHeight: H }).catch(() => createImageBitmap(this.v, m.sx, m.sy, m.w, m.h)));
        const G = this.grabs ||= []; G.push(performance.now() - g0); if (G.length > 60) G.shift();   // e/speed 6: زمن قصّة الكشف (createImageBitmap على الخيط الرئيسي) لسطر التجربة
        res = await this.ask(scan ? { t: 'scan', bmp, map: m } : { t: 'run', bmp, map: m }, [bmp], 4000, 'eye stuck');
      } else { this.core.fit(m.H); this.core.x.drawImage(this.v, m.sx, m.sy, m.w, m.h, 0, 0, CW, m.H); res = this.core.run(this.core.c, m); }
      this.fail = 0;
    } catch (e) { console.warn(e); this.busy = false; if ((this.fail = (this.fail || 0) + 1) >= 3) { this.fail = 0; this.check(); } return; }
    if (scan) { this.busy = false; this.scanAt = now; this.scans++; if (res.lost?.length) this.cue?.fell?.(res.lost); if (res.r) { this.scanMs = this.scanMs ? this.scanMs * .8 + (performance.now() - t0) * .2 : performance.now() - t0; this.see(res.r.boxes, m, shot); this.cue?.warmUp?.(); } this.cue?.pump(); return; }   // الصناديق بس: الناس والشارات بيتحدّثوا مع الهيكل اللي بعده
    this.busy = false; if (res.lost?.includes('pose')) { console.warn('eye context lost'); this.check(true); return; } if (res.lost?.length) this.cue?.fell?.(res.lost); this.luma = res.luma ?? -1; this.take(res.people, m, shot, performance.now() - t0); this.onresult?.(performance.now()); this.cue?.pump();
  }
  take(people, m, shot, ms) {
    FL.eyeRoom?.(this);   // مفاتيح التجربة (?eye و?fast): تدريب أو غرفة خاصة بس
    // الوسط من آخر 5، مش المتوسط: أول لقطة فيها تسخين الموديل وممكن تاخد ثانية، ومش لازم تخلّي اللعبة فاكرة الموبايل بطيء
    const T = this.times = [...(this.times || []), ms].slice(-5); this.ms = T.length < 2 ? Math.min(ms, 300) : [...T].sort((a, b) => a - b)[T.length - 1 >> 1]; this.fps = this.fps * .8 + 200 / Math.max(1, shot - this.at); this.at = shot;
    this.people = people; this.map = m; this.c.height = m.H; const fast = this.fastOn; if (fast) this.people = [...people, ...this.stands(people, m, shot)]; else this.boxes.length = 0;
    const t = people[0]; // اختيار القصّة الجاية (العين السريعة بتختار القصّة من الصناديق: fit)
    if (fast) { } else if (!t) { this.miss++; if (this.miss >= 2) { this.ci = (this.ci + 1) % CROPS.length; this.miss = 0; } }
    else { this.miss = 0; const b = Math.max(...people.map(p => p.hCanvas)) / m.H; if (b > .92 && this.ci > 0) this.ci--; else if (b < .28 && this.ci < CROPS.length - 1) this.ci++; }
    this.follow(); if (this.close()) this.rank(); this.aim = this.look(); if (fast) this.aim = this.sure(this.aim); if (EYE2.pixel && this.w && !this.sharpP && (this.want || this.room?.())) this.want ? this.early() : this.pix(); this.cue?.seen();   // العين اتحمّلت بعد اللوبي، أو ماتش من غير لوبي
  }
  // كل شخص بيتتبع لوحده عبر اللقطات، ودرجات الشبه بتتجمع عليه هو. لقطة واحدة وحشة ماتقلبش الحكم.
  follow() {
    const m = this.map, all = this.known(), old = this.tracks.filter(q => this.at - q.at <= Math.max(700, this.fresh)), f = focalOf(m.vw, m.vh), at = this.at, gap = this.ms * (this.w ? 1.2 : 1.7), slow = gap > 120;
    const reach = 1.1 + Math.max(0, gap - 300) / 250, pairs = [], used = new Set(), mine = new Map(); // موبايل بطيء: الماشي بيبعد أكتر بين لقطتين (2 متر في الثانية)
    const now = this.people.map(o => ({ o, x: m.sx + (o.sh.x + o.hip.x) / 2 * m.k, y: m.sy + (o.sh.y + o.hip.y) / 2 * m.k, size: o.torso * m.k }));
    const S = EYE2.sure && this.cue?.track; if (S) { old.push(...(this.lost || []).filter(q => at - q.at <= 700)); for (const [i, c] of S.link(this, now, old, at, reach)) { mine.set(i, c); used.add(c.q); } }
    else   // ربط على الكل ومكان متوقّع، والغايب بيستنى (js/eye/track.js، متحمّل مع sharp)
    // نفس الصندوق في العين السريعة (bid): نفس التتبّع على طول، حتى لو الهيكل راح أو رجع
    // المكان المتوقّع للقديم وقت اللقطة الجديدة: لفّة الموبايل بين اللقطتين بس (مش لحد دلوقتي، وإلا اللفّة تتحسب حركة من الشخص)، وعلى الموبايل البطيء سرعته ولون لبسه كمان
    for (const q of old) {
      const d = this.drift?.(q.at, at), on = d && d.z < -.5, qx = q.x - (on ? f * d.x / -d.z : 0), qy = q.y + (on ? f * d.y / -d.z : 0), dt = slow ? at - q.at : 0;
      now.forEach((n, i) => { const mx = n.x - qx, my = n.y - qy, big = Math.max(n.size, q.size); if (n.o.bid != null && n.o.bid === q.bid) return pairs.push({ i, q, e: -1, mx, my }); let e = Math.hypot(mx, my) / big; if (dt) e = Math.min(e + .3, Math.hypot(mx - q.vx * dt, my - q.vy * dt) / big) + (n.o.sig && q.o.sig ? (1 - similar(n.o.sig, q.o.sig)) * 1.5 : 0); e += Math.abs(Math.log(n.size / q.size)); if (e < reach) pairs.push({ i, q, e, mx, my }); });
    }
    if (!S) pairs.sort((a, b) => (slow ? 0 : a.i - b.i) || a.e - b.e); for (const c of pairs) if (!mine.has(c.i) && !used.has(c.q)) { mine.set(c.i, c); used.add(c.q); } // بطيء: الأقرب للأقرب بين الكل، عشان اتنين جنب بعض مايتبدّلوش
    this.tracks = now.map(({ o, x, y, size }, i) => {
      const { q, mx, my } = mine.get(i) || {}; let t = q;
      t = { x, y, size, at, o, ...this.pace(t, mx, my, at, size), sum: t ? t.sum : {}, w: t ? t.w : 0, bid: o.bid ?? t?.bid, tid: t?.tid ?? (this.tidN = (this.tidN || 0) + 1) };
      if (EYE2.hold) { const V = this.cue?.vpath?.(q?.h, at, x, y, q && mx != null ? { x: mx, y: my } : null, size); if (V) { t.h = V[0]; t.rv = V[1]; } }   // السرعة المتينة والمسار (jitter.md): من sharp.js (hold.js مش في أول فتحة). mx/my معوَّضين بالجيرو: qx = q.x − f × drift(q.at, at)
      if (o.boxed) return t;   // صندوق من غير هيكل: لبسه ماتشافش، فالدرجات زي ما هي من آخر مرة الهيكل شافه
      const sum = {}; t.w = t.w * .8 + 1; for (const r of all) sum[r.id] = (t.sum[r.id]?.sig === r.sig ? t.sum[r.id].s * (1 - 1 / t.w) + score(o.sig, r.sig) / t.w : score(o.sig, r.sig)), sum[r.id] = { s: sum[r.id], sig: r.sig }; t.sum = sum; return t;
    });
    if (S) { this.lost = old.filter(q => !used.has(q)); S.mark(this, this.tracks, mine, this.lost); } else this.lost = null;
  }
  // سرعة الشخص في الكادر (بكسل في المللي) من غير لفّة الموبايل. تحت ربع متر في الثانية رعشة كشف، وفوق 5 غلطة تتبّع. الطول من الجذع: حوالي نص متر
  pace(t, mx, my, at, size) {
    if (!t || at - t.at < 10) return { vx: t?.vx || 0, vy: t?.vy || 0 }; const dt = at - t.at, k = t.w > 1 ? 1 - Math.exp(-dt / 150) : 1, vx = t.vx + (mx / dt - t.vx) * k, vy = t.vy + (my / dt - t.vy) * k, v = Math.hypot(vx, vy) / size * 500;
    return v > 5 ? { vx: vx * 5 / v, vy: vy * 5 / v } : { vx, vy };
  }
  // الشخص اتحرك قد إيه من ساعة اللقطة لحد دلوقتي، ببكسل صورة الكشف. من غيرها الضرب بيتحسب على المكان اللي كان فيه
  moved(o) {
    const t = this.tracks.find(t => t.o === o); if (!t) return STILL; const v = Math.hypot(t.vx, t.vy) / t.size * 500, k = Math.max(0, Math.min(1, (v - .2) / .2)) * Math.min(this.fresh, performance.now() - this.at) / this.map.k;
    return k ? { x: t.vx * k, y: t.vy * k } : STILL;
  }
  // مكان خاص: { place, down } من room() (main.js بيديهالنا: نوع المكان والواقعين)، أو null = قواعد 0.8
  // القصّتين العميانيتين (Cue) مسموحين في الماتش ده؟ main.js (لما الحكم بالبكسل مش جاهز) وSharp (وهو بيرجع لـ0.8) بيسألوا هنا: 'duel' = مكان خاص لاتنين بس. Sharp بيسأله قبل ما يرجع لـ0.8، عشان الرجوع مايفتحش القصّات في مكان فيه ناس
  crops() { if (CUE0 !== 'duel') return CUE0; const r = this.close(); return !!r && this.roster.length + r.down.length < 2; }
  close() { const r = EYE2.place && this.room?.(); return r?.place === 'private' ? r : null; }
  // الأشبه بلاعب الأول: لو اتنين اتحسبوا نفس اللاعب، الشارة تروح للأشبه
  rank() { const s = new Map(this.people.map(o => { const t = this.tracks.find(t => t.o === o); return [o, Math.max(-99, ...this.roster.map(r => t?.sum[r.id]?.s ?? -99))]; })); this.people = [...this.people].sort((a, b) => s.get(b) - s.get(a)); }
  // شخص مايتحسبش: 'size' مقاس مش معقول، 'me' رجلي أنا. tilt(وقت): ميل الموبايل بالدرجات، سالب لتحت، أو null من غير إذن حركة
  odd(o) {
    const m = o.m, f = focalOf(m.vw, m.vh), h = (o.box[3] - o.box[1]) * m.k; if (o.dist < GUARD.near || Math.min(o.dist, GUARD.tall * f / h) > GUARD.far) return 'size';
    return m.sy + o.box[3] * m.k > m.vh * GUARD.edge && h > m.vh * GUARD.body && (this.tilt?.(this.at) ?? 0) < -GUARD.tilt ? 'me' : null;
  }
  // أنهي لاعب ده؟ S: درجات الشبه زي decide
  which(o, S, room) {
    const v = this.odd(o) ? { status: 'none', score: 0, why: 'none' } : among(S, [...this.roster, ...room.down.map(p => ({ ...p, down: true }))], !!o.sig?.up), r = v.status === 'enemy' ? this.roster.find(r => r.id === v.id) : undefined; return r?.ally ? { ...v, status: 'ally', ally: r } : { ...v, who: r };
  }
  known() { return [...this.roster, ...(this.close()?.down || []), ...(this.me?.sig ? [{ id: 'me', sig: this.me.sig, self: true }] : [])].filter(r => r.sig); }
  // العلامة واقفة فين في اللقطة دي، بعد حساب لفّة الموبايل من ساعة ما اتاخدت
  cross() {
    const m = this.map, f = focalOf(m.vw, m.vh) / m.k, d = this.drift?.(this.at); if (!d || d.z > -.5) return { x: CW / 2, y: m.H / 2, f };
    return { x: CW / 2 + f * d.x / -d.z, y: m.H / 2 - f * d.y / -d.z, f };
  }
  zoneAt(o, x, y, slack = 0) {
    if (o.boxed) return null;   // صندوق من غير هيكل مالوش أجزاء: الحكم بالبكسل بس هو اللي بيحكم عليه
    if (Math.hypot(x - o.head.x, (y - o.head.y) * .85) < o.head.r + slack) return 'head';
    for (const [a, b, r, z] of o.caps) { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(x - a.x - dx * t, y - a.y - dy * t) < r + slack) return z; }
    return null;
  }
  // مكان الشخص بالمتر بالنسبة للكاميرا وقت اللقطة
  spot(o) { const m = this.map, f = focalOf(m.vw, m.vh) / m.k, d = o.dist; return { x: ((o.sh.x + o.hip.x) / 2 - CW / 2) / f * d, y: -((o.sh.y + o.hip.y) / 2 - m.H / 2) / f * d, z: -d }; }
  // مين تحت العلامة دلوقتي
  look() {
    if (!this.map) return null;   // العين السريعة: أول خطوة ممكن تبقى كشف صناديق، قبل أي لقطة هيكل
    const { x, y } = this.cross(), guard = this.close(); let best = null;
    for (const o of this.people) { if (guard && this.odd(o)) continue; const d = this.moved(o), z = this.zoneAt(o, x - d.x, y - d.y, o.torso * .03); if (z && (!best || o.dist < best.o.dist)) best = { o, zone: z }; }
    if (!best) return null;
    best.dist = best.o.dist; best.sig = best.o.sig; Object.assign(best, this.identify(best.o)); return best;
  }
  // كام رشّة لمست الهدف (للشوتجن)، والباقي طلقة واحدة
  shoot(w, spread, rnd = Math.random) {
    FL.eyeRoom?.(this);
    if (!this.map || performance.now() - this.at > this.fresh) return null; const a = this.look(); if (!a) return null;
    const { x, y, f } = this.cross(), d = this.moved(a.o), h = this.pellets(a.o, x - d.x, y - d.y, f, w, spread, rnd); if (!h) return null;
    return { who: a.who, status: a.status, zone: h.zone, hits: h.hits, dist: a.dist, ...this.hitAt(h, this.map.k), ...a.lock && { lock: a.lock }, ...a.why && { why: a.why } };
  }
  pellets(o, x, y, f, w, spread, rnd = Math.random) {
    const n = w.pellets || 1; let hits = 0, zone = null, p = null; const rank = { head: 3, body: 2, limb: 1 };
    for (let i = 0; i < n; i++) { const an = rnd() * 6.283, d = Math.sqrt(rnd()) * spread * f, dx = Math.cos(an) * d, dy = Math.sin(an) * d, z = this.zoneAt(o, x + dx, y + dy); if (z) { hits++; if (!zone || rank[z] > rank[zone]) zone = z, p = { x: dx, y: dy }; } }
    if (!hits) return null;
    if (n > 1 && zone === 'head' && hits > 2) zone = 'body'; return { zone, hits, p };
  }
  // نقطة الإصابة على الشاشة (CSS px): إزاحتها عن العلامة ببكسل الكادر. الفيديو object-fit: cover وعليه الزووم. مع EYE2.pixel بس، عشان المقفول يفضل زي ما هو
  at2d(p) { const w = globalThis.innerWidth || this.v.videoWidth, h = globalThis.innerHeight || this.v.videoHeight, k = Math.max(w / this.v.videoWidth, h / this.v.videoHeight) * this.zoom; return { x: w / 2 + p.x * k, y: h / 2 + p.y * k }; }
  hitAt(h, k) { return EYE2.pixel ? { at: this.at2d({ x: h.p.x * k, y: h.p.y * k }) } : {}; }
  identify(o) {
    const t = this.tracks.find(t => t.o === o), all = this.known(), S = all.map(r => ({ id: r.id, self: r.self, s: t?.sum[r.id]?.sig === r.sig ? t.sum[r.id].s : score(o.sig, r.sig) })), room = this.close(); if (room) return this.which(o, S, room);
    const v = decide(S), r = v.status === 'enemy' ? this.roster.find(r => r.id === v.id) : undefined; return r?.ally ? { ...v, status: 'ally', ally: r } : { ...v, who: r };
  }
}
