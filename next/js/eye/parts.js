// المسار (أ): كاشفات الجزء الصغير (EYE2.face وhand وbig) جوه worker العين. الموديلات نفسها في worker تاني (parts-worker.js) عشان حد الـ4 WebGL contexts لكل worker.
// **كشف بس، مفيش تعرّف:** كاشف الوش بيقول «فيه وش هنا» وبس. اللي بيطلع من هنا لكل موديل صناديق [x0, y0, x1, y1, درجة] ببكسل الكادر. BlazeFace بيحسب 6 نقط جوه الـwasm
// (عيون وأنف وبق وودان) ومفيش طريقة تقفلها، بس **مابتتقريش ومابتطلعش** من parts-worker.js، ومفيش ملامح ولا بصمة بتتحسب ولا بتتخزن ولا بتتبعت (tests/parts.mjs بيثبّت شكل المخرج). مفيش صورة بتطلع برّه الجهاز: القصص ImageBitmap بين الـworkers بس، وبتتقفل بعد الكشف.
// من غير Worker جوه الـworker (متصفح قديم) أو أي موديل وقع: Parts.ok = false، والحكم زي المفاتيح المقفولة بالظبط.
import { padded, mannequin } from '../eye-core.js';
import { focalOf } from '../lens.js';
import { PIX } from './pix.js';

const r1 = v => Math.round(v * 10) / 10, r3 = v => Math.round(v * 1000) / 1000;
// المخرج الوحيد لكل موديل (بيتنده جوه parts-worker.js). الوش: boundingBox ودرجة بس، والـkeypoints مابتتقريش أصلًا. الإيد: صندوق الـ21 نقطة، والدرجة = حد التركيب اللي عدّاه (PIX.hmin):
// HandLandmarker مابيطلّعش درجة وجود في الويب، ودرجة handedness (يمين ولا شمال) مش ثقة كشف فمابتطلعش. النقط نفسها مابتطلعش
export const out = (name, res, W, H, hmin = 1, own = true) => {
  if (name === 'tri') { const M = res.confidenceMasks?.[15], o = new Uint8Array(W * H); if (M) { const f = M.getAsFloat32Array(), mw = M.width, mh = M.height; for (let j = 0; j < H; j++) { const row = Math.min(mh - 1, Math.floor(j * mh / H)) * mw; for (let i = 0; i < W; i++) o[j * W + i] = Math.round(f[row + Math.min(mw - 1, Math.floor(i * mw / W))] * 255); } } if (own) { for (const m of res.confidenceMasks || []) m.close?.(); res.close?.(); } return o; }   // own false = callback (segment(img, cb)): MediaPipe بيقفلهم بعده   // الصوت التالت: قناة person (PASCAL VOC 15) بس، 0..255 على القصّة
  if (name === 'hand') return (res.landmarks || []).map((L, i) => { let x0 = 1, y0 = 1, x1 = 0, y1 = 0; for (const p of L) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); } return [r1(x0 * W), r1(y0 * H), r1(x1 * W), r1(y1 * H), hmin]; });
  return (res.detections || []).map(({ boundingBox: b, categories: c }) => [r1(b.originX), r1(b.originY), r1(b.originX + b.width), r1(b.originY + b.height), r3(c?.[0]?.score ?? 0)]);
};
// صناديق من بكسل القصّة (S×S) لبكسل الكادر. m = قصّة بشكل pixel.js square
export const back = (L, m, S) => L.map(([x0, y0, x1, y1, s]) => { const k = m.w / S; return [r1(m.sx + x0 * k), r1(m.sy + y0 * k), r1(m.sx + x1 * k), r1(m.sy + y1 * k), s]; });
// صندوق شخص تقريبي من دليل (للقصّة والماسكين والهوية بس، مش مكان شخص للعين السريعة: low). الوش: عرض الكتاف ~3 وشوش، والطول لحد 7.5 وش. الإيد: القصّة حواليها
// dist: المسافة من مقاس الدليل نفسه (عرض وش ~16 سم، كف لحد طرف الصوابع ~19 سم)، لأن الصندوق المصطنع بيتقص عند حافة الكادر
export const bodyOf = (b, by, vw, vh) => {
  const [x0, y0, x1, y1, s] = b, f = focalOf(vw, vh), w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, z = Math.max(w, h);
  const B = by === 'face' ? { x0: cx - 1.6 * w, x1: cx + 1.6 * w, y0: y0 - .4 * h, y1: y0 + 7.5 * h } : { x0: cx - 1.5 * z, x1: cx + 1.5 * z, y0: cy - 1.5 * z, y1: cy + 1.5 * z };
  return { x0: Math.max(0, B.x0), y0: Math.max(0, B.y0), x1: Math.min(vw, B.x1), y1: Math.min(vh, B.y1), score: s, low: true, by, dist: Math.max(PIX.close, (by === 'face' ? .16 : .19) * f / Math.max(1, by === 'face' ? w : z)) };
};
// مقاس صورة كل موديل (MediaPipe بيصغّر لمدخله: الوش 128، الكف 192، الكبير 448)
// كل رسم من كادر العين في المسار (أ) بيعدّي من هنا بس. CAM2.crop (و): DRAW = blit من js/eye/frame.js (نفس التوقيع)، والـbmp يبقى { lo, hi, k, hx, hy }
const DRAW = undefined, cut = (x, F, m, S) => padded(x, F, m, S, S, DRAW);
export const SIDE = { face: 192, hand: 384, big: 448, tri: 256 };   // tri = CW: الخريطة بتطلع على نفس شبكة الماسكين   // الإيد بدقتها: موديل النقط بيقصّ الكف من الصورة اللي اتبعتت
// حد الحجم بالدرجات (عرض الصندوق): وش أصغر من fmin (أبعد من ~7 متر) أو أي دليل أكبر من fmax (قريب أوي، أو إيد الضارب نفسه، أو برواز كبير) بيترمي
// ونفس الوش/الإيد من القصّتين (18° و9°) بيتحسب مرة: صندوقين متداخلين أكتر من النص = الأعلى درجة
const iou = (a, b) => { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]), i = w > 0 && h > 0 ? w * h : 0; return i / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - i || 1); };
export const keep = (L, by, vw, vh) => { const f = focalOf(vw, vh), out = []; for (const b of L.filter(b => { const d = Math.atan((b[2] - b[0]) / f) * 57.3; return d >= (by === 'face' ? PIX.fmin : 0) && d <= PIX.fmax; }).sort((a, b) => b[4] - a[4])) if (!out.some(o => iou(o, b) > .5)) out.push(b); return out; };

export class Parts {
  constructor(lib) { this.lib = lib; this.w = null; this.have = {}; this.ms = {}; this.n = 0; this.wait = new Map(); this.dead = false; this.late = 0; this.cv = {}; this.cx = {}; this.stat = { late: 0, kill: '' }; }
  // مهلة الحكم (Models.deep): ok = جه في وقته. PIX.plate مهلات ورا بعض = الـworker التاني بطيء على الموبايل ده: يتقفل لآخر الجلسة
  slow(ok) { this.late = ok ? 0 : this.late + 1; if (!ok) this.stat.late++; if (this.late >= PIX.plate) this.kill('parts late'); }
  // Worker جوه worker: موجود في Chromium وWebKit الجداد. مش موجود = مفيش كاشفات جزء
  static get can() { return typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined'; }
  get ok() { return !this.dead && Object.values(this.have).some(Boolean); }
  // التالت متاح للقصّة: متركّب أو نايم (هيصحى مع أول سؤال). مرفوض نهائي (drop) أو kill = لأ
  get live() { return !this.dead && !!this.buf?.tri && (this.have.tri || !!this.napped); }
  spawn() {
    if (this.w || this.dead) return this.w; try { this.w = new Worker(new URL('./parts-worker.js' + new URL(import.meta.url).search, import.meta.url)); } catch { this.dead = true; return null; }
    this.w.onmessage = ({ data: m }) => { const q = this.wait.get(m.id); if (q) { this.wait.delete(m.id); clearTimeout(q.T); m.t === 'err' ? q.no(new Error(m.msg)) : q.ok(m); } };
    this.w.onerror = e => { e.preventDefault?.(); this.kill('parts worker: ' + (e.message || 'error')); }; return this.w;
  }
  // الـworker التاني وقع: مفيش كاشفات جزء لآخر الجلسة (الحكم بيرجع للماسكين لوحدهم)
  kill(why) { this.stat.kill = why; this.dead = true; this.have = {}; clearTimeout(this.napT); for (const b of this.kept?.values() || []) b.close(); this.kept?.clear(); try { this.w?.terminate(); } catch { } this.w = null; for (const q of this.wait.values()) { clearTimeout(q.T); q.no(new Error(why)); } this.wait.clear(); }
  ask(m, move = [], ms = 4000) { const w = this.spawn(); if (!w) return Promise.reject(new Error('no nested worker')); const id = ++this.n; return new Promise((ok, no) => { const T = setTimeout(() => { this.wait.delete(id); no(new Error('parts stuck')); }, ms); this.wait.set(id, { ok, no, T }); w.postMessage({ ...m, id }, move); }); }
  // زي Models.add: { name, ok, delegate, ms } ومابترميش error
  async add(name, buf) {
    if (name === 'tri' && !this.buf?.tri) (this.buf ||= {}).tri = buf.slice(0);   // نسخة للصحيان بعد السكون (2.7 ميجا)
    if (!Parts.can) return { name, ok: false, why: 'مفيش Worker جوه الـworker' };
    let doll = null; if (name === 'big' || name === 'tri') { const c = new OffscreenCanvas(SIDE.big, SIDE.big); mannequin(c.getContext('2d'), SIDE.big, SIDE.big); doll = c.transferToImageBitmap(); }
    try { const { r } = await this.ask({ t: 'add', name, buf, doll, lib: this.lib, src: import.meta.url, hmin: PIX.hmin }, [buf, ...doll ? [doll] : []], 11000); if (r.ok && name === 'tri' && r.ms > PIX.tri.max) Object.assign(r, { ok: false, why: `بطيء ${r.ms} مللي` });   // بوابة زمن زي bigMax: من غير GPU = pp ساكت
      this.have[name] = r.ok; if (r.ok) this.ms[name] = r.ms; if (name === 'tri') r.ok ? this.rest() : this.drop(); return r; } catch (e) { this.have[name] = false; if (name === 'tri') this.drop(); return { name, ok: false, why: String(e?.message || e).slice(0, 160) }; }
  }
  // الصوت التالت (EYE2.tri): قصّة الصندوق (نفس map بتاع الماسكين، من الكادر قبل التفتيح زي سبر المكتب) بتتشال وقت run لحد ما الحكم يسأل (كسول). آخر 4 بس
  keep(id, bmp, m, warm) { const S = SIDE.tri, c = this.cv[S] ||= new OffscreenCanvas(S, S); cut(this.cx[S] ||= Object.assign(c.getContext('2d'), { imageSmoothingEnabled: true, imageSmoothingQuality: 'high' }), bmp, m, S);   /* التصغير بجودة عالية: السبر صغّر بـPIL (مضاد للتعرّج) */ const K = this.kept ||= new Map(); K.get(id)?.close(); K.delete(id); K.set(id, c.transferToImageBitmap()); if (warm) { if (this.wid !== id) { K.get(this.wid)?.close(); K.delete(this.wid); } this.wid = id; } for (const [k, b] of K) { if (K.size <= 4) break; b.close(); K.delete(k); } }   // warm: قصّة plate التسخين، واحدة بس (الجديدة بتقفل اللي قبلها). 4 × 256² × 4 بايت = 1 ميجا بالكتير
  // سكون PIX.tri.nap (30 ث) من غير سؤال (القصّة لوحدها مابتصحّيش ولا بتأخّر النوم: التسخين بيحصل وإنت بتصوّب من غير ضرب) = الـworker التاني يتقفل (موديل + سياق WebGL على الموبايل)، والموديل متشال نسخة هنا. أول طلقة بعدها بتصحّيه (wake) وهي نفسها pp
  rest() { if (!this.buf?.tri) return; clearTimeout(this.napT); this.napT = setTimeout(() => { if (this.wait.size) return this.rest(); try { this.w?.terminate(); } catch { } this.w = null; this.have.tri = false; this.napped = true; for (const b of this.kept?.values() || []) b.close(); this.kept?.clear(); }, PIX.tri.nap); }
  wake() { if (!this.napped || this.dead || this.waking || !this.buf?.tri) return; this.waking = this.add('tri', this.buf.tri.slice(0)).finally(() => { this.waking = null; this.napped = false; this.rest(); }); }   // rest بعد الصحيان: لو مفيش طلقات يرجع ينام
  // التالت اترفض نهائي (بطيء، اختبار العروسة، غلط): الـworker التاني (موديل + سياق WebGL) يتقفل والنسخة (2.7 ميجا) تتحرر. Parts بتاع التالت مفيهوش غيره
  drop() { clearTimeout(this.napT); try { this.w?.terminate(); } catch { } this.w = null; if (this.buf) this.buf.tri = null; this.napped = false; for (const b of this.kept?.values() || []) b.close(); this.kept?.clear(); }
  // { tri: Uint8Array CW×CW | false, why: null | 'tri-off' | 'tri-late', ms }. المهلة والغلط بيتحسبوا زي run (3 ورا بعض = kill)
  async seg(id, ms = PIX.tri.wait) {
    const b = this.kept?.get(id); this.kept?.delete(id); if (!b || this.dead || !this.have.tri) { b?.close(); const off = this.dead ? 'dead' : !this.have.tri ? 'nap' : 'gone'; if (off === 'nap') this.wake(); return { tri: false, why: 'tri-off', off }; } const t = performance.now(); this.rest();   /* nap: نايم، والسؤال ده بيصحّيه وهو نفسه pp. gone: قصّة الـplate اتقفلت (تسخين أحدث أو الحلقة) */
    const p = this.ask({ t: 'run', jobs: [{ name: 'tri', bmp: b }] }, [b]).then(r => r.res[0]?.L || null, e => { if (/stuck/.test(e.message)) this.kill(e.message); return null; });
    const r = await Promise.race([p, new Promise(ok => setTimeout(() => ok(undefined), ms))]); if (r === undefined) { this.slow(); return { tri: false, why: 'tri-late', ms: Math.round(performance.now() - t) }; }
    if (!r) { this.slow(); return { tri: false, why: 'tri-off', ms: Math.round(performance.now() - t) }; } this.slow(true); return { tri: r, why: null, ms: Math.round(performance.now() - t) };
  }
  // jobs: [{ name, m قصّة بشكل square }] على الكادر bmp. بيرجّع { name: [صناديق بكسل الكادر] } وزمن كل واحد. الموديل مش متركّب = مابيتسألش
  async run(bmp, jobs) {
    jobs = jobs.filter(j => this.have[j.name]); if (!jobs.length || this.dead) return null;
    const send = jobs.map(j => { const S = SIDE[j.name], c = this.cv[S] ||= new OffscreenCanvas(S, S); cut(this.cx[S] ||= c.getContext('2d'), bmp, j.m, S); return { name: j.name, bmp: c.transferToImageBitmap() }; });   // كانفاس واحد لكل مقاس، والصورة بتتنقل منه (transfer) فبيفضى للي بعدها
    let r; try { r = await this.ask({ t: 'run', jobs: send }, send.map(j => j.bmp)); } catch (e) { for (const j of send) try { j.bmp.close(); } catch { } if (/stuck/.test(e.message)) this.kill(e.message); else this.slow(); return null; }   // رد err بيتحسب مهلة: worker بيغلط كل مرة يتقفل بعد PIX.plate
    if (r.lost?.length) for (const n of r.lost) this.have[n] = false;
    const o = { ms: {} }; r.res.forEach((x, i) => { if (!x) return; const j = jobs[i]; (o[j.name] ||= []).push(...back(x.L, j.m, SIDE[j.name])); o.ms[j.name] = r1((o.ms[j.name] || 0) + x.ms); }); return o;
  }
}
