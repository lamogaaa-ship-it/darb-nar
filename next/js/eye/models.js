// موديلات الحكم بالبكسل، جوه worker العين بس: كاشف الأشخاص والماسكين، وهيكل القصّة من Core الموجود (نفس الموديل، مفيش نسخة تانية).
// الملف ده مابيتحمّلش غير لما sharp.js يبعت أول موديل. اللي بيطلع أرقام وماسكات للصفحة بس، ومفيش حاجة بتتبعت على الشبكة.
import { blit } from './frame.js';
import { CW } from '../lens.js';
import { mannequin, padded, dead } from '../eye-core.js';
import { FilesetResolver, ImageSegmenter, ObjectDetector } from '../../vendor/mediapipe/vision_bundle.mjs';
const { asks, bodyCut, pick, smearOf, fineCut, disc, PIX } = await import('./pixel.js' + new URL(import.meta.url).search); // بنفس رقم النسخة: الـimportmap مابيوصلش للـworker
const { sample, ground, WHO } = await import('./who.js' + new URL(import.meta.url).search);   // ألوان اللاعب (EYE2.who): بكسلات اللبس بس، أرقام
export const ASK = 320; const GOOD = { det: 70, sel: 30, mul: 110 };   // HI: حد الكاشف العادي. LO: أقل حد لهـ7ب (EYE2.part): الكاشف بيترّكب بحد أقل، واللي تحت HI بيترمي إلا لو q.low ومفيش ولا صندوق عادي على العلامة
export const PART = { face: 1, hand: 1, big: 1 }, HI = .2, LO = .05; const hi = L => L.filter(b => b.score >= HI);   // مقاس صورة الكاشف، والزمن اللي مابعدوش داعي نجرّب الطريق التاني (كارت/معالج)
const now = () => performance.now(), off = n => new OffscreenCanvas(n, n), turn = () => new Promise(r => setTimeout(r));   // turn: دور للكشف العادي اللي مستني في الطابور بين كل خطوة تركيب والتانية

// متوسط خطي للخلفية برّه صندوق الشخص (CAM2.torch بس: js/eye/torchfix.js). أرقام بس
function bgOf(d, w, h, b, vw, vh) { const m = [0, 0, 0]; let n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = (x + .5) * vw / w, Y = (y + .5) * vh / h; if (b && X > b.x0 && X < b.x1 && Y > b.y0 && Y < b.y1) continue; for (let c = 0; c < 3; c++) m[c] += Math.pow(d[(y * w + x) * 4 + c] / 255, 2.2); n++; } return m.map(v => Math.max(1e-4, v / Math.max(1, n))); }
export class Models {
  constructor(core) { this.core = core; this.gl = {}; this.c = off(ASK); this.x = this.c.getContext('2d', { willReadFrequently: true }); }
  // كانفاس واحد ثابت لكل موديل (السبب في eye-core.js). اللي مات بس هو اللي بيتبدّل، والميت مابيتعدّش من الأربعة
  stage(name) { return this.gl[name] = this.gl[name] && !dead(this.gl[name]) ? this.gl[name] : new OffscreenCanvas(1, 1); }
  // أسامي الموديلات اللي كارت الشاشة سابها. pose = هيكل اللعبة نفسه
  lost() { return [...Object.keys(this.gl).filter(n => this[n] && dead(this.gl[n])), ...dead(this.core.gl) ? ['pose'] : []]; }
  make(name, modelAssetBuffer, delegate) {
    const o = { baseOptions: { modelAssetBuffer, delegate }, canvas: this.stage(name), runningMode: 'IMAGE' };
    return name === 'det' ? ObjectDetector.createFromOptions(this.files, { ...o, scoreThreshold: this.low || HI, maxResults: 6, categoryAllowlist: ['person'] }) : ImageSegmenter.createFromOptions(this.files, { ...o, outputCategoryMask: false, outputConfidenceMasks: true });
  }
  // زي Core.load: كارت الشاشة ولا المعالج، اللي بيشوف العروسة صح وأسرع. مابترميش error: ok=false يعني المستوى اللي تحته
  async add(name, buf, low) {
    if (name === 'tri') { this.pm ||= await import('./parts.js' + new URL(import.meta.url).search); this.tp ||= new this.pm.Parts(new URL('../../vendor/mediapipe', import.meta.url).href); return this.tp.add(name, buf); }   // الصوت التالت: worker تاني لوحده (مهلته وقفله مستقلين عن الوش/الإيد)
    if (PART[name]) { this.pm ||= await import('./parts.js' + new URL(import.meta.url).search); this.parts ||= new this.pm.Parts(new URL('../../vendor/mediapipe', import.meta.url).href); return this.parts.add(name, buf); }   // المسار (أ): worker تاني (parts.js)
    if (name === 'det') this.low = low ? Math.max(LO, Math.min(HI, low)) : 0;   // هـ7ب: الكاشف بيرجّع الضعيف بس لو المفتاح مفتوح وقت التركيب، فالمقفول نفس الكاشف بالظبط
    this.files ||= await FilesetResolver.forVisionTasks(new URL('../../vendor/mediapipe', import.meta.url).href); if (this[name] && dead(this.gl[name])) { try { this[name].close(); } catch { } this[name] = null; } const b = new Uint8Array(buf), first = this.core.info?.delegate || 'GPU'; let best = null, why = '';
    for (const delegate of [first, first === 'GPU' ? 'CPU' : 'GPU']) {
      let t = null; try { await turn(); t = { m: await this.make(name, b, delegate), delegate }; Object.assign(t, await this.test(name, t.m)); } catch (e) { why = String(e?.message || e).slice(0, 160); t?.m?.close(); continue; }
      if (!best || t.ok > best.ok || t.ok === best.ok && t.ms < best.ms) { best?.m.close(); best = t; } else t.m.close(); if (best.ok && best.ms < GOOD[name]) break;
    }
    if (!best?.ok) { best?.m.close(); return { name, ok: false, why: why || 'مش شايف العروسة' }; } this[name]?.close(); this[name] = best.m; return { name, ok: true, delegate: best.delegate, ms: best.ms };
  }
  // تلات مرات والزمن من آخر مرة (الأولى فيها تجهيز كارت الشاشة). بين كل مرة والتانية دور للكشف العادي. العروسة بتترسم تاني بعد الدور: det بيشارك this.c مع boxes()
  async test(name, m) {
    const det = name === 'det', c = det ? this.c : off(CW); let ok = false, ms = 0;
    for (let i = 0; i < 3; i++) { await turn(); mannequin(det ? this.x : c.getContext('2d'), c.width, c.height); const t = now(); if (det) ok = m.detect(c).detections.filter(d => d.categories[0].score >= HI).some(d => { const b = d.boundingBox; return Math.abs(b.originX + b.width / 2 - ASK / 2) < ASK * .15 && b.height > ASK * .5; }); else { const s = this.seg(name, m, c), p = CW * (CW >> 1) + (CW >> 1); ok = (s.mul || s.sel)[p] > 127 && (s.mul || s.sel)[CW * 20 + 8] < 127; } ms = now() - t; }
    return { ok, ms };
  }
  // ماسك واحد لكل قصّة: بيتقري مرة. mul = 1 ناقص الخلفية، وhair = شعر أو وش. (الأصناف: خلفية، شعر، جلد جسم، جلد وش، لبس، غيره)
  // who (EYE2.who): cloth = لبس أو حاجات (4 و5) = 1 ناقص التانيين، عشان مانقراش غير ماسك زيادة واحد (جلد الجسم). WHO.bg 'sel': من غير الخلفية (صنف 0)، والخلفية بيشيلها الماسك الصغير (need) = الشخص ناقص الشعر والجلد
  seg(name, m, c, who = false) {
    let out; m.segment(c, r => { const L = r.confidenceMasks, get = i => L[i].getAsFloat32Array(); if (name === 'sel') { const a = get(0), s = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) s[i] = a[i] * 255 + .5; out = { sel: s }; } else { const a = get(0), h = get(1), f = get(3), mul = new Uint8Array(a.length), hair = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) { mul[i] = 255.5 - a[i] * 255; hair[i] = Math.max(h[i], f[i]) * 255 + .5; } out = { mul, hair }; if (who) { const b = get(2), bg = WHO.bg !== 'sel', w = out.cloth = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) { const v = 1 - (bg ? a[i] : 0) - h[i] - b[i] - f[i]; w[i] = v <= 0 ? 0 : v >= 1 ? 255 : v * 255 + .5; } } } });
    return out;
  }
  // نور الأوضة للألوان (who.js ground): الكادر كله على 48 عرض. كانفاس 2d لوحده (مش WebGL، فمابيدخلش في حد الأربعة)
  room(bmp, box, vw, vh, bg = false) { const w = 48, h = Math.max(8, Math.round(48 * vh / vw)), c = this.wc ||= new OffscreenCanvas(w, h); if (c.height !== h) c.height = h; const x = this.wx ||= c.getContext('2d', { willReadFrequently: true }); bmp.lo ? blit(x, bmp, 0, 0, vw, vh, 0, 0, w, h) : x.drawImage(bmp, 0, 0, w, h);   /* CAM2.crop مقفول: نفس الرسم بالحرف (لو الـbitmap مقاسه غير vw×vh مايتقصّش) */ const d = x.getImageData(0, 0, w, h).data; if (bg) this.bg = bgOf(d, w, h, box, vw, vh); return ground(d, w, h, box, vw, vh); }
  // العين السريعة بالصناديق (EYE2.fast): bmp قصّة واسعة جاهزة بمقاس ASK×ASK من الصفحة، وm مكانها في الكادر. الصناديق ببكسل الكادر
  scan(bmp, m) { if (!this.det) return null; this.x.drawImage(bmp, 0, 0, ASK, ASK); const k = m.w / ASK, t = now(); return { boxes: this.det.detect(this.c).detections.filter(d => d.categories[0].score >= HI).map(({ boundingBox: b, categories }) => ({ x0: m.sx + b.originX * k, y0: m.sy + b.originY * k, x1: m.sx + (b.originX + b.width) * k, y1: m.sy + (b.originY + b.height) * k, score: categories[0].score })), ms: now() - t }; }
  boxes(src, m) { padded(this.x, src, m, ASK, ASK); const k = m.w / ASK; return this.det.detect(this.c).detections.map(({ boundingBox: b, categories }) => ({ x0: m.sx + b.originX * k, y0: m.sy + b.originY * k, x1: m.sx + (b.originX + b.width) * k, y1: m.sy + (b.originY + b.height) * k, score: categories[0].score })); }
  // حكم واحد. q: { bmp الكادر كله, vw, vh, zoom, pts, r, box صندوق موثوق أو null, mul نشغّل الكبير؟, pose نشغّل الهيكل؟, ask سؤال واحد بس للكاشف (رقمه) أو كلهم, who ألوان اللبس (who.js sample) }
  // المسار (أ) (EYE2.face/hand/big، الطلب parts من sharp.js). الحكم نفسه في pixel.js (judge ← partAt)، وده بيجمع الدليل بس:
  //   1) الوش والإيد على قصّتين حوالين العلامة (18° و9°) بيتبعتوا للـworker التاني **قبل** run، فبيشتغلوا في نفس الوقت على خيط تاني، وبعد run بنستنى لحد PIX.pwait بس
  //      (التسخين: اللي جاهز بس). المتأخر بيترمي، وPIX.plate مهلات ورا بعض = الـworker التاني بيتقفل لآخر الجلسة (الحكم بالماسكين لوحدهم)
  //   2) مفيش صندوق ورشّة جوه الجسم التقريبي بتاع وش/إيد (bodyOf) = الحكم يتعاد على الصندوق ده (low: مش مكان شخص للعين السريعة)
  //   3) لسه مفيش صندوق: الكاشف الأكبر (big) على أضيق قصّة بس، ومش في الرشّ (q.ask)، وبس لو زمنه المقاس وقت التركيب تحت PIX.bigMax
  // out.parts = out.ext = { face, hand, big: صناديق بكسل الكادر، pt، why، from، ms }: لـjudge وللقياس (raw.ext)
  async deep(q) {
    const P = q.parts, { bmp, vw, vh } = q, aim = { x: vw / 2, y: vh / 2 }, t0 = now(), base = { ...q, parts: null }, M = this.pm, ev = { ms: {} }, A = asks(vw, vh, q.zoom), add = o => { if (!o) return; for (const k in o) if (k === 'ms') for (const n in o.ms) ev.ms[n] = (ev.ms[n] || 0) + o.ms[n]; else (ev[k] ||= []).push(...o[k]); };
    const sq = s => ({ sx: aim.x - s / 2, sy: aim.y - s / 2, w: s, h: s, vw, vh }), s18 = A[1]?.w ?? A[0].w, J = []; for (const m of [sq(s18), sq(s18 / 2)]) for (const name of ['face', 'hand']) if (P[name]) J.push({ name, m });
    const early = J.length ? this.parts.run(bmp, J) : null, wait = (p, ms) => p ? Promise.race([p, new Promise(r => setTimeout(() => r(undefined), ms))]) : null;   // بيتبعت قبل run (الرسم على كانفاس 2d لوحده والـpostMessage جوه run نفسها، قبل أي await)
    let r = this.run(base);
    if (early) { const o = await wait(early, P.warm ? 0 : PIX.pwait); if (o === undefined) { ev.late = 1; if (!P.warm) this.parts.slow(); } else if (o) { this.parts.slow(true); add(o); } }   // التسخين (مهلة 0) مابيعدّش مهلات. null = غلط، واتحسب مهلة جوه Parts.run
    for (const k of ['face', 'hand']) if (ev[k]) ev[k] = M.keep(ev[k], k, vw, vh);
    if (!r.box) {
      ev.why = 'nobox'; const inBody = (L, by) => { for (const b of L || []) { const B = M.bodyOf(b, by, vw, vh); if (q.pts.some(p => { const x = aim.x + p.x, y = aim.y + p.y; return x >= B.x0 && x <= B.x1 && y >= B.y0 && y <= B.y1; })) return B; } return null; };
      const B = P.face && inBody(ev.face?.filter(b => b[4] >= PIX.face), 'face') || P.hand && inBody(ev.hand?.filter(b => b[4] >= PIX.hand), 'hand'); if (B) r = { ...this.run({ ...base, box: B }), boxes: r.boxes, asked: r.asked };   // الصناديق العادية من السؤال الأول بتفضل (أماكن ناس للعين السريعة)
      if (!r.box && P.big && !P.warm && q.ask == null && (this.parts.ms.big ?? 1e9) < PIX.bigMax) { const o = await wait(this.parts.run(bmp, [{ name: 'big', m: A[1] ?? A[0] }]), PIX.pwait * 3); add(o); const all = (o?.big || []).map(([x0, y0, x1, y1, score]) => ({ x0, y0, x1, y1, score })), b = pick(all.filter(b => b.score >= PIX.big), aim, q.pts, q.r); if (b) r = { ...this.run({ ...base, box: { ...b, big: true } }), boxes: r.boxes, asked: r.asked }; }
    } else ev.why = 'box';
    ev.ms.all = Math.round(now() - t0); ev.pt = [aim.x + q.pts[0].x, aim.y + q.pts[0].y, q.r].map(v => Math.round(v * 10) / 10); if (r.box?.by || r.box?.big) ev.from = r.box.by || 'big'; r.parts = r.ext = ev; (r.ms ||= {}).parts = ev.ms.all; return r;   // ext: نفس الخام لمكتب القياس (hit-game بيسجّل P.ext لوحده)
  }

  run(q) {
    if (q.triOf != null) return this.tp ? this.tp.seg(q.triOf, q.wait) : { tri: false, why: 'tri-off' };   // الصوت التالت: الحكم سأل (كسول)
    if (q.parts && this.parts?.ok && (q.parts.face || q.parts.hand || q.parts.big)) return this.deep(q);   // المسار (أ). من غيره (أو المفاتيح مقفولة): نفس الحكم بالحرف ومتزامن
    const { bmp, vw, vh } = q, aim = { x: vw / 2, y: vh / 2 }, ms = {}; let t = now(), box = q.box, boxes = [], asked = 0; const lap = k => { const n = now(); ms[k] = n - t; t = n; };
    if (!box) { const A = asks(vw, vh, q.zoom); if (q.tight) A.pop(); let weak = null;   /* tight (s16، part): من غير الكادر كله، بيلقط 0.2% من الإصابات وبيكلّف سؤال كامل لما مفيش حد */ for (const m of q.ask == null ? A : [A[q.ask % A.length]]) { const all = this.boxes(bmp, m); boxes = hi(all); asked++; if (box = pick(boxes, aim, q.pts, q.r)) break; if (q.low && !weak) weak = pick(all.filter(b => b.score >= q.low && b.score < HI), aim, q.pts, q.r); } if (!box && weak) box = { ...weak, low: true }; lap('det'); } if (!box) return { box: null, boxes, ms, asked };
    // هـ7ب (EYE2.part، زي ByteTrack): مفيش صندوق عادي على العلامة في كل القصص، بس فيه كشف ضعيف (low لحد HI) عليها: القصّة والماسكين عليه زي أي صندوق، والحكم بنفس قاعدة الماسكين (من غير «اللاعب المتوقع»). boxes فيها العادي بس
    const u = smearOf(box, q.smear), map = bodyCut(box, aim, vw, vh, q.max, u), core = this.core; core.paint(bmp, map); core.read(map.H); lap('cut');   // read بتفتّح الضلمة، فالماسكين والهيكل بياخدوا نفس الصورة المتفتّحة
    const out = { box, boxes, map, u, luma: core.luma, asked, ...this.seg('sel', this.sel, core.c) }; lap('sel'); if (q.mul && this.mul) { Object.assign(out, this.seg('mul', this.mul, core.c, q.who)); lap('mul'); }
    if (q.who) { const c = out.cloth; out.wear = sample(core.px, CW, map.H, c || out.sel, c ? 'mul' : 'sel', this.room(bmp, box, vw, vh, q.bg), c ? out.sel : null); if (q.bg) out.wear.bg = this.bg; delete out.cloth; lap('who'); }   // core.px: القصّة قبل التفتيح
    if (q.pose) { out.people = core.find(map); lap('pose'); }
    // EYE2.zoom (q.fine = [مقاس، حد]): الماسكين ضعاف تحت كل الرشّات = قصّة أصغر حوالين العلامة والماسكين تاني (بعد الهيكل لأن paint بيكتب على نفس الكانفاس)
    if (q.fine && q.pts?.length) { const top = M => M ? Math.max(...q.pts.map(p => disc(M, map, aim.x + p.x, aim.y + p.y, q.r))) : 0; if (Math.max(top(out.sel), top(out.mul)) < q.fine[1]) { const m2 = fineCut(map, aim, vw, vh, q.fine[0]); core.paint(bmp, m2); core.read(m2.H); out.fine = { map: m2, ...this.seg('sel', this.sel, core.c) }; if (q.mul && this.mul) out.fine.mul = this.seg('mul', this.mul, core.c).mul; lap('fine'); } }
    if (q.tri != null) { out.tid = q.tid; if (q.tri && this.tp?.live) { this.tp.keep(q.tid, bmp, { ...map, vw, vh }, q.twarm); out.tri = null; lap('tri'); } else { out.tri = false; out.triWhy = 'tri-off'; } }   // tid بيرجع في الرد (P.tid) عشان triAsk يسأل على نفس القصّة. plate التسخين (twarm) بيشيل قصّة برضه (واحدة): مع fast أغلب الطلقات بتتحكم عليه. نايم = القصّة بتتشال والسؤال بيصحّيه
    return { ...out, ms };
  }
}
