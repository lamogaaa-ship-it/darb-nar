// موديلات الحكم بالبكسل، جوه worker العين بس: كاشف الأشخاص والماسكين، وهيكل القصّة من Core الموجود (نفس الموديل، مفيش نسخة تانية).
// الملف ده مابيتحمّلش غير لما sharp.js يبعت أول موديل. اللي بيطلع أرقام وماسكات للصفحة بس، ومفيش حاجة بتتبعت على الشبكة.
import { CW } from '../lens.js';
import { mannequin, padded, dead } from '../eye-core.js';
import { FilesetResolver, ImageSegmenter, ObjectDetector } from '../../vendor/mediapipe/vision_bundle.mjs';
const { asks, bodyCut, pick, smearOf, fineCut, disc } = await import('./pixel.js' + new URL(import.meta.url).search); // بنفس رقم النسخة: الـimportmap مابيوصلش للـworker
const { sample, ground, WHO } = await import('./who.js' + new URL(import.meta.url).search);   // ألوان اللاعب (EYE2.who): بكسلات اللبس بس، أرقام
export const ASK = 320; const GOOD = { det: 70, sel: 30, mul: 110 };   // HI: حد الكاشف العادي. LO: أقل حد لهـ7ب (EYE2.part): الكاشف بيترّكب بحد أقل، واللي تحت HI بيترمي إلا لو q.low ومفيش ولا صندوق عادي على العلامة
export const HI = .2, LO = .05; const hi = L => L.filter(b => b.score >= HI);   // مقاس صورة الكاشف، والزمن اللي مابعدوش داعي نجرّب الطريق التاني (كارت/معالج)
const now = () => performance.now(), off = n => new OffscreenCanvas(n, n), turn = () => new Promise(r => setTimeout(r));   // turn: دور للكشف العادي اللي مستني في الطابور بين كل خطوة تركيب والتانية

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
  room(bmp, box, vw, vh) { const w = 48, h = Math.max(8, Math.round(48 * vh / vw)), c = this.wc ||= new OffscreenCanvas(w, h); if (c.height !== h) c.height = h; const x = this.wx ||= c.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0, w, h); return ground(x.getImageData(0, 0, w, h).data, w, h, box, vw, vh); }
  // العين السريعة بالصناديق (EYE2.fast): bmp قصّة واسعة جاهزة بمقاس ASK×ASK من الصفحة، وm مكانها في الكادر. الصناديق ببكسل الكادر
  scan(bmp, m) { if (!this.det) return null; this.x.drawImage(bmp, 0, 0, ASK, ASK); const k = m.w / ASK, t = now(); return { boxes: this.det.detect(this.c).detections.filter(d => d.categories[0].score >= HI).map(({ boundingBox: b, categories }) => ({ x0: m.sx + b.originX * k, y0: m.sy + b.originY * k, x1: m.sx + (b.originX + b.width) * k, y1: m.sy + (b.originY + b.height) * k, score: categories[0].score })), ms: now() - t }; }
  boxes(src, m) { padded(this.x, src, m, ASK, ASK); const k = m.w / ASK; return this.det.detect(this.c).detections.map(({ boundingBox: b, categories }) => ({ x0: m.sx + b.originX * k, y0: m.sy + b.originY * k, x1: m.sx + (b.originX + b.width) * k, y1: m.sy + (b.originY + b.height) * k, score: categories[0].score })); }
  // حكم واحد. q: { bmp الكادر كله, vw, vh, zoom, pts, r, box صندوق موثوق أو null, mul نشغّل الكبير؟, pose نشغّل الهيكل؟, ask سؤال واحد بس للكاشف (رقمه) أو كلهم, who ألوان اللبس (who.js sample) }
  run(q) {
    const { bmp, vw, vh } = q, aim = { x: vw / 2, y: vh / 2 }, ms = {}; let t = now(), box = q.box, boxes = [], asked = 0; const lap = k => { const n = now(); ms[k] = n - t; t = n; };
    if (!box) { const A = asks(vw, vh, q.zoom); if (q.tight) A.pop(); let weak = null;   /* tight (s16، part): من غير الكادر كله، بيلقط 0.2% من الإصابات وبيكلّف سؤال كامل لما مفيش حد */ for (const m of q.ask == null ? A : [A[q.ask % A.length]]) { const all = this.boxes(bmp, m); boxes = hi(all); asked++; if (box = pick(boxes, aim, q.pts, q.r)) break; if (q.low && !weak) weak = pick(all.filter(b => b.score >= q.low && b.score < HI), aim, q.pts, q.r); } if (!box && weak) box = { ...weak, low: true }; lap('det'); } if (!box) return { box: null, boxes, ms, asked };
    // هـ7ب (EYE2.part، زي ByteTrack): مفيش صندوق عادي على العلامة في كل القصص، بس فيه كشف ضعيف (low لحد HI) عليها: القصّة والماسكين عليه زي أي صندوق، والحكم بنفس قاعدة الماسكين (من غير «اللاعب المتوقع»). boxes فيها العادي بس
    const u = smearOf(box, q.smear), map = bodyCut(box, aim, vw, vh, q.max, u), core = this.core; core.paint(bmp, map); core.read(map.H); lap('cut');   // read بتفتّح الضلمة، فالماسكين والهيكل بياخدوا نفس الصورة المتفتّحة
    const out = { box, boxes, map, u, luma: core.luma, asked, ...this.seg('sel', this.sel, core.c) }; lap('sel'); if (q.mul && this.mul) { Object.assign(out, this.seg('mul', this.mul, core.c, q.who)); lap('mul'); }
    if (q.who) { const c = out.cloth; out.wear = sample(core.px, CW, map.H, c || out.sel, c ? 'mul' : 'sel', this.room(bmp, box, vw, vh), c ? out.sel : null); delete out.cloth; lap('who'); }   // core.px: القصّة قبل التفتيح
    if (q.pose) { out.people = core.find(map); lap('pose'); }
    // EYE2.zoom (q.fine = [مقاس، حد]): الماسكين ضعاف تحت كل الرشّات = قصّة أصغر حوالين العلامة والماسكين تاني (بعد الهيكل لأن paint بيكتب على نفس الكانفاس)
    if (q.fine && q.pts?.length) { const top = M => M ? Math.max(...q.pts.map(p => disc(M, map, aim.x + p.x, aim.y + p.y, q.r))) : 0; if (Math.max(top(out.sel), top(out.mul)) < q.fine[1]) { const m2 = fineCut(map, aim, vw, vh, q.fine[0]); core.paint(bmp, m2); core.read(m2.H); out.fine = { map: m2, ...this.seg('sel', this.sel, core.c) }; if (q.mul && this.mul) out.fine.mul = this.seg('mul', this.mul, core.c).mul; lap('fine'); } }
    return { ...out, ms };
  }
}
