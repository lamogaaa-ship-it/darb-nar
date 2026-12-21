// موديلات الحكم بالبكسل، جوه worker العين بس: كاشف الأشخاص والماسكين، وهيكل القصّة من Core الموجود (نفس الموديل، مفيش نسخة تانية).
// الملف ده مابيتحمّلش غير لما sharp.js يبعت أول موديل. اللي بيطلع أرقام وماسكات للصفحة بس، ومفيش حاجة بتتبعت على الشبكة.
import { CW } from '../lens.js';
import { mannequin, padded, dead } from '../eye-core.js';
import { FilesetResolver, ImageSegmenter, ObjectDetector } from '../../vendor/mediapipe/vision_bundle.mjs';
const { asks, bodyCut, pick, smearOf } = await import('./pixel.js' + new URL(import.meta.url).search); // بنفس رقم النسخة: الـimportmap مابيوصلش للـworker
export const ASK = 320; const GOOD = { det: 70, sel: 30, mul: 110 };   // مقاس صورة الكاشف، والزمن اللي مابعدوش داعي نجرّب الطريق التاني (كارت/معالج)
const now = () => performance.now(), off = n => new OffscreenCanvas(n, n), turn = () => new Promise(r => setTimeout(r));   // turn: دور للكشف العادي اللي مستني في الطابور بين كل خطوة تركيب والتانية

export class Models {
  constructor(core) { this.core = core; this.gl = {}; this.c = off(ASK); this.x = this.c.getContext('2d', { willReadFrequently: true }); }
  // كانفاس واحد ثابت لكل موديل (السبب في eye-core.js). اللي مات بس هو اللي بيتبدّل، والميت مابيتعدّش من الأربعة
  stage(name) { return this.gl[name] = this.gl[name] && !dead(this.gl[name]) ? this.gl[name] : new OffscreenCanvas(1, 1); }
  // أسامي الموديلات اللي كارت الشاشة سابها. pose = هيكل اللعبة نفسه
  lost() { return [...Object.keys(this.gl).filter(n => this[n] && dead(this.gl[n])), ...dead(this.core.gl) ? ['pose'] : []]; }
  make(name, modelAssetBuffer, delegate) {
    const o = { baseOptions: { modelAssetBuffer, delegate }, canvas: this.stage(name), runningMode: 'IMAGE' };
    return name === 'det' ? ObjectDetector.createFromOptions(this.files, { ...o, scoreThreshold: .2, maxResults: 6, categoryAllowlist: ['person'] }) : ImageSegmenter.createFromOptions(this.files, { ...o, outputCategoryMask: false, outputConfidenceMasks: true });
  }
  // زي Core.load: كارت الشاشة ولا المعالج، اللي بيشوف العروسة صح وأسرع. مابترميش error: ok=false يعني المستوى اللي تحته
  async add(name, buf) {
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
    for (let i = 0; i < 3; i++) { await turn(); mannequin(det ? this.x : c.getContext('2d'), c.width, c.height); const t = now(); if (det) ok = m.detect(c).detections.some(d => { const b = d.boundingBox; return Math.abs(b.originX + b.width / 2 - ASK / 2) < ASK * .15 && b.height > ASK * .5; }); else { const s = this.seg(name, m, c), p = CW * (CW >> 1) + (CW >> 1); ok = (s.mul || s.sel)[p] > 127 && (s.mul || s.sel)[CW * 20 + 8] < 127; } ms = now() - t; }
    return { ok, ms };
  }
  // ماسك واحد لكل قصّة: بيتقري مرة. mul = 1 ناقص الخلفية، وhair = شعر أو وش. (الأصناف: خلفية، شعر، جلد جسم، جلد وش، لبس، غيره)
  seg(name, m, c) {
    let out; m.segment(c, r => { const L = r.confidenceMasks, get = i => L[i].getAsFloat32Array(); if (name === 'sel') { const a = get(0), s = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) s[i] = a[i] * 255 + .5; out = { sel: s }; } else { const a = get(0), h = get(1), f = get(3), mul = new Uint8Array(a.length), hair = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) { mul[i] = 255.5 - a[i] * 255; hair[i] = Math.max(h[i], f[i]) * 255 + .5; } out = { mul, hair }; } });
    return out;
  }
  // العين السريعة بالصناديق (EYE2.fast): bmp قصّة واسعة جاهزة بمقاس ASK×ASK من الصفحة، وm مكانها في الكادر. الصناديق ببكسل الكادر
  scan(bmp, m) { if (!this.det) return null; this.x.drawImage(bmp, 0, 0, ASK, ASK); const k = m.w / ASK, t = now(); return { boxes: this.det.detect(this.c).detections.map(({ boundingBox: b, categories }) => ({ x0: m.sx + b.originX * k, y0: m.sy + b.originY * k, x1: m.sx + (b.originX + b.width) * k, y1: m.sy + (b.originY + b.height) * k, score: categories[0].score })), ms: now() - t }; }
  boxes(src, m) { padded(this.x, src, m, ASK, ASK); const k = m.w / ASK; return this.det.detect(this.c).detections.map(({ boundingBox: b, categories }) => ({ x0: m.sx + b.originX * k, y0: m.sy + b.originY * k, x1: m.sx + (b.originX + b.width) * k, y1: m.sy + (b.originY + b.height) * k, score: categories[0].score })); }
  // حكم واحد. q: { bmp الكادر كله, vw, vh, zoom, pts, r, box صندوق موثوق أو null, mul نشغّل الكبير؟, pose نشغّل الهيكل؟, ask سؤال واحد بس للكاشف (رقمه) أو كلهم }
  run(q) {
    const { bmp, vw, vh } = q, aim = { x: vw / 2, y: vh / 2 }, ms = {}; let t = now(), box = q.box, boxes = [], asked = 0; const lap = k => { const n = now(); ms[k] = n - t; t = n; };
    if (!box) { const A = asks(vw, vh, q.zoom); for (const m of q.ask == null ? A : [A[q.ask % A.length]]) { boxes = this.boxes(bmp, m); asked++; if (box = pick(boxes, aim, q.pts, q.r)) break; } lap('det'); } if (!box) return { box: null, boxes, ms, asked };
    const u = smearOf(box, q.smear), map = bodyCut(box, aim, vw, vh, q.max, u), core = this.core; core.paint(bmp, map); core.read(map.H); lap('cut');   // read بتفتّح الضلمة، فالماسكين والهيكل بياخدوا نفس الصورة المتفتّحة
    const out = { box, boxes, map, u, luma: core.luma, asked, ...this.seg('sel', this.sel, core.c) }; lap('sel'); if (q.mul && this.mul) { Object.assign(out, this.seg('mul', this.mul, core.c)); lap('mul'); }
    if (q.pose) { out.people = core.find(map); lap('pose'); } return { ...out, ms };
  }
}
