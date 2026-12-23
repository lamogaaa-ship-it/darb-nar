// التسجيل من جوه اللعبة (CINE_PLAN 4.1 لـ4.3 و4.6 و4.7). بيتحمّل بس لو مفتاح CLIP في js/cine/index.js اتفتح، ومعاه المفاتيح.
// الصورة: #gl نفسه بعد التلوين (الكاميرا والسلاح والمؤثرات)، فالواجهة مش في التسجيل. الصوت: نفس اللي طالع للسماعات (audio.js listen). كله على الموبايل، ومفيش بايت بيروح للشبكة.
//  - «سجّل»: كليب بأعلى جودة (حد 1080 على q = 2 و720 غير كده، دقيقة بالكتير)، بيقف لوحده لو الكاميرا اختفت ويكمّل لما ترجع.
//  - آخر 15 ثانية (back): قطع 5 ثواني ورا بعض بجودة أقل، q = 2 بس. اللي بيتشال من الذاكرة أول ما يعدّي الـ15 ثانية، فمفيش حاجة بتتراكم طول الماتش.
//    «احفظ اللقطة» والقتلات المميزة (راس، من بعيد، سلسلة، آخر قتلة في الماتش) بتلصق القطع في ملف واحد (mux.js) من غير إعادة ترميز.
//  - «صورة»: نفس الفريم اللي اترسم، JPEG.
//  - اللي بيسجّل بيبان عند الكل: cine.onrec(true/false) ← رسالة rec الرقمية (main.js). الصورة بتعدّ تسجيل 3 ثواني.
//  - الحرارة (CINE_PLAN 5): لو الرسم نزل وآخر 15 ثانية شغّال، هو أول حاجة بتقف (45 ثانية وبعدين يحاول تاني). q أقل من 2 = واقف.
import * as A from '../audio.js';
import { join } from './mux.js';
import { ClipUI } from './clipui.js';

const SEG = 5000, KEEP = 15000, POST = 2500, GROUP = 6000, MAXREC = 60000, FPS = 30, BACK = 20, COOL = 45000, STAMP = 3000; // BACK: فريمات آخر 15 ثانية (ترميز ونسخ أقل بالتلت، عشان العين)
const RANK = { head: 1, far: 2, streak: 3, last: 4 }, LABEL = { head: 'في الراس', far: 'من بعيد', streak: 'سلسلة', last: 'آخر قتلة في الماتش', save: 'لقطة', clip: 'كليب', photo: 'صورة' };
const MP4 = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4'], WEBM = ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm'];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// mp4 على Safari (وأي متصفح على iPhone)، وwebm غير كده. المتصفح هو اللي بيقول بيدعم إيه
export function pick(mp4 = /Apple/.test(navigator.vendor || '')) {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return null; return (mp4 ? [...MP4, ...WEBM] : [...WEBM, ...MP4]).find(t => MediaRecorder.isTypeSupported(t)) || null;
}

export class Clip {
  constructor(cine, flags = {}) {
    this.f = flags; this.c = cine; this.type = pick(flags.mp4 || undefined); this.ok = !!(this.type && cine.canvas.captureStream); this.segs = []; this.cur = null; this.man = null; this.items = []; this.rec = false; this.cool = 0; this.wait = null; this.mine = -1e9; this.any = null; this.snap = false; this.until = 0; this.busy = Promise.resolve(); this.closing = 0; this.old = false; this.pend = new Set(); this.seq = 0; this.dur = 0; this.guard = true;
    this.cap = { n: 12, mb: 150 }; // سقف «لقطاتك»: بالعدد وبالحجم. اللي يعدّي: الأقدم بيمشي (التلقائي الأول، وبعده أي حاجة حتى لو يدوي)
    this.fr = { t: 0, sum: 0, n: 0, base: 0, avg: 0 }; this.stats = { made: 0, turns: 0, saved: 0, stops: 0, fail: 0, joinFail: 0 };
    this.ui = new ClipUI(this, flags);
  }
  // كل لقطة لسه بتتقفل أو بتتلصق: آخر الماتش بيستناها كلها
  track(p) { if (!p) return p; this.pend.add(p); p.finally(() => this.pend.delete(p)).catch(() => { }); return p; }
  get ext() { return /mp4/.test(this.type) ? 'mp4' : 'webm'; }
  // ثواني محفوظة في الذاكرة دلوقتي من آخر 15 ثانية (القطع الكاملة + اللي بتتسجّل)
  held(now = performance.now()) { return (this.dur + (this.cur ? now - this.cur.t0 : 0)) / 1000; }
  // القطع ومجموع مدتها (dur) بيتغيّروا مع بعض هنا بس، فمفيش جمع كل فريم
  push(s) { this.segs.push(s); this.dur += s.t1 - s.t0; }
  keepSegs(f) { this.segs = this.segs.filter(f); this.dur = this.segs.reduce((a, s) => a + s.t1 - s.t0, 0); }

  // ---------- المصدر ----------
  // صورة #gl كما هي لو مقاسها جوه الحد، وإلا نسخة متصغّرة كل فريم (تابلت أو شاشة كبيرة). الصوت لو المحرك شغّال
  // مصدر لكل معدل فريمات: «سجّل» 30 والدوّار BACK. القديم بيتقفل لما آخر تسجيل عليه يخلص
  src(fps) {
    if (this.s?.fps === fps) return this.s; const g = this.c.canvas, cap = this.c.mode === 2 ? 1080 : 720; let v;
    if (g.height > cap * 1.15) { const k = cap / g.height, s = this.small = document.createElement('canvas'); s.width = Math.round(g.width * k / 2) * 2; s.height = cap; this.sx = s.getContext('2d', { alpha: false }); v = s.captureStream(fps); } else { this.small = this.sx = null; v = g.captureStream(fps); }
    const a = A.listen?.() || null; if (a?.stream) for (const t of a.stream.getAudioTracks()) v.addTrack(t.clone()); return this.s = { v, a, fps }; // الصوت نسخة: المخرج واحد ومشترك، وإيقاف النسخة مابيوقّفهوش
  }
  free(s) { if (!s || s === this.cur?.src || s === this.man?.src) return; for (const t of s.v.getTracks()) t.stop(); s.a?.stop(); if (s === this.s) { this.s = null; this.small = this.sx = null; } }
  size() { const s = this.small || this.c.canvas; return [s.width, s.height]; }
  start(hi, slice) {
    const s = this.src(hi ? FPS : BACK), [w, h] = this.size(), bps = hi ? clamp(w * h * FPS * (this.c.mode === 2 ? .16 : .12), 2e6, 12e6) : clamp(w * h * FPS * .06, 1e6, 4e6);
    const r = new MediaRecorder(s.v, { mimeType: this.type, videoBitsPerSecond: Math.round(bps), audioBitsPerSecond: 128000 }), o = { r, src: s, parts: [], t0: performance.now(), t1: 0, paused: 0, pz: 0, size: w + 'x' + h }; this.stats.made++;
    r.ondataavailable = e => { if (e.data?.size) o.parts.push(e.data); };
    o.done = new Promise(ok => { r.onstop = () => { o.t1 = performance.now(); ok(o); }; r.onerror = e => { this.stats.fail++; console.warn('clip', e.error?.name || e); }; });
    r.start(slice); return o;
  }
  // بتقفل التسجيل وترجّعه بعد ما آخر بيانات توصل
  async close(o) {
    if (o.r.state === 'inactive' && !o.t1) o.t1 = performance.now(); else if (o.r.state !== 'inactive') { if (o.r.state === 'paused') o.paused += performance.now() - o.pz; this.closing++; try { o.r.stop(); await o.done; } finally { this.closing--; } }
    this.free(o.src); return o;
  }
  seg(o) { return { blob: new Blob(o.parts, { type: this.type }), t0: o.t0, t1: o.t1, size: o.size }; }

  // ---------- كل فريم (آخر حاجة في cine.end، بعد ما الصورة كلها اترسمت) ----------
  // أي استثناء هنا (MediaRecorder أو captureStream بيرموا وقت القطع) كان بيطلع من cine.end لحلقة الفريم في main.js ويوقّف اللعبة كلها. 3 فريمات ورا بعض بيفشلوا = التسجيل بيقف لوحده واللعبة تكمّل
  frame() { try { this.tick(); this.bad = 0; } catch (e) { if (!this.bad++) console.warn('clip frame', e?.message || e); if (this.bad >= 3) this.ok = false; } }
  tick() {
    const c = this.c, now = performance.now(), live = !!(this.ok && c.on && c.mode > 0); this.pace(now, live);
    if (live && this.old) this.drop(); // ماتش جديد: لقطات اللي فات بتتمسح
    if (live) this.toss = false;
    if (live && this.sx) this.sx.drawImage(c.canvas, 0, 0, this.small.width, this.small.height);
    const m = this.man; if (m) { const r = m.r; if (!live && r.state === 'recording') { r.pause(); m.pz = now; } else if (live && r.state === 'paused') { r.resume(); m.paused += now - m.pz; } if (now - m.t0 - m.paused - (r.state === 'paused' ? now - m.pz : 0) > MAXREC) this.stopRec(); }
    const roll = this.f.back && live && c.mode === 2 && !this.man && !this.ending && now > this.cool && this.fr.base > 0;
    if (roll && !this.cur) this.cur = this.start(false); else if (!roll && this.cur) this.halt();
    if (this.cur) { if (now - this.cur.t0 >= SEG) this.turn(); this.trim(now); }
    if (this.wait && now >= this.wait.at) { const k = this.wait.kind; this.wait = null; this.save(k); }
    if (this.snap && live) this.photo(now);
    const rec = !!(this.man || this.cur) || now < this.until; if (rec !== this.rec) { this.rec = rec; c.onrec?.(rec); }
    this.ui.tick(now, live);
  }
  // متوسط الفريم كل ثانيتين. base: من غير تسجيل. آخر 15 ثانية بيقف لو الرسم نزل عنه (موبايل 60: تحت ~45، موبايل 30: تحت ~28)، قبل ما main.js ينزّل دقة الرسم (24 مللي)
  pace(now, live) {
    const f = this.fr, d = now - (f.t || now); f.t = now; if (!live || d <= 0 || d > 250) { f.sum = f.n = 0; return; } f.sum += d; f.n++; if (f.sum < 2000) return; const avg = f.avg = f.sum / f.n; f.sum = f.n = 0;
    if (!this.cur && !this.man) f.base = avg; else if (this.cur && this.guard && avg > (f.base < 20 ? 22 : 36)) { this.halt(); this.cool = now + COOL; this.stats.stops++; }
  }

  // ---------- آخر 15 ثانية ----------
  turn() { const old = this.cur; this.cur = this.start(false); this.stats.turns++; const fin = this.close(old); this.busy = this.busy.then(() => fin).then(o => { if (o.parts.length) this.push(this.seg(o)); }); }
  trim(now) { const c = this.cur ? now - this.cur.t0 : 0; while (this.segs.length && this.dur + c > KEEP) { const s = this.segs.shift(); this.dur -= s.t1 - s.t0; } }
  // بيقف ويمسح القطع، بعد أي لقطة لسه بتتلصق (نفس الطابور)
  halt() { const o = this.cur, t = performance.now(), fin = o && this.close(o); this.cur = null; this.wait = null; this.busy = this.busy.then(() => fin).then(() => this.keepSegs(s => s.t0 >= t)); }
  // اللقطة: القطعة اللي بتتسجّل بتتقفل، والتسجيل بيكمّل في قطعة جديدة من غير ما يستنى. last: آخر الماتش، مفيش قطعة جديدة
  save(kind, last = false) {
    if (!this.cur) return null; const old = this.cur; this.cur = last ? null : this.start(false); this.stats.turns++; const fin = this.close(old); // الإيقاف دلوقتي، والانتظار في الطابور
    const job = this.busy = this.busy.then(() => fin).then(async o => {
      if (o.parts.length) this.push(this.seg(o)); let list = this.segs.slice(); if (!list.length) return; const z = list.at(-1).size; while (list[0].size !== z) list.shift(); // الدقة اتغيّرت في النص: من بعد التغيير بس
      const at = list.map(s => s.t0 - list[0].t0), dur = list.at(-1).t1 - list[0].t0; let blob;
      try { blob = join(await Promise.all(list.map(s => s.blob.arrayBuffer().then(b => new Uint8Array(b)))), at, dur, this.type); } catch (e) { this.stats.joinFail++; console.warn('clip join', e.message); list = list.slice(-1); blob = list[0].blob; }
      this.keep({ kind, blob, dur: (list.at(-1).t1 - list[0].t0) / 1000 });
    });
    return this.track(job);
  }
  // القتلة بتتحفظ بعدها بـ2.5 ثانية (عشان اللي بعدها يبان). قتلات ورا بعض في 6 ثواني = لقطة واحدة بأعلى نوع
  kill(m, me) {
    if (!m) return; const now = performance.now(), mine = m.from === me; this.any = { t: now, mine }; if (!mine) return; this.mine = now;
    const md = m.medals || [], kind = md.includes('streak') || m.streak >= 3 ? 'streak' : md.includes('far') ? 'far' : md.includes('head') || m.zone === 'head' ? 'head' : ''; if (!kind || !this.cur) return;
    const w = this.wait; if (w) { w.at = Math.min(now + POST, w.first + GROUP); if (RANK[kind] > RANK[w.kind]) w.kind = kind; } else this.wait = { first: now, at: now + POST, kind };
  }

  // ---------- «سجّل» و«صورة» ----------
  toggle() { if (this.man) return this.stopRec(); if (!this.ok || !(this.c.on && this.c.mode > 0)) return null; if (this.cur) this.halt(); this.man = this.start(true, 2000); this.ui.tick(performance.now(), true); return null; }
  stopRec() {
    const o = this.man; if (!o) return null; this.man = null;
    const job = this.close(o).then(async o => {
      const dur = Math.max(0, o.t1 - o.t0 - o.paused), raw = new Blob(o.parts, { type: this.type }); if (!raw.size) return; let blob = raw;
      try { blob = join([new Uint8Array(await raw.arrayBuffer())], [0], dur, this.type); } catch (e) { this.stats.joinFail++; console.warn('clip join', e.message); }
      this.keep({ kind: 'clip', blob, dur: dur / 1000 });
    }); this.ui.tick(performance.now(), true); return this.track(job);
  }
  shoot() { if (this.ok && this.c.on && this.c.mode > 0) this.snap = true; }
  // جوه cine.end(): الفريم لسه في الـcanvas (من غير preserveDrawingBuffer لازم في نفس الفريم)
  photo(now) {
    this.snap = false; this.until = now + STAMP; const g = this.c.canvas;
    const job = new Promise(ok => g.toBlob(b => { if (b?.size) this.keep({ kind: 'photo', blob: b, dur: 0 }); ok(); }, 'image/jpeg', .92)); this.track(job);
  }

  // ---------- لقطاتك ----------
  keep(o) {
    const d = new Date(), p = n => String(n).padStart(2, '0'), name = `darb-nar-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}-${++this.seq}.${o.kind === 'photo' ? 'jpg' : this.ext}`;
    if (this.toss) return; // اللاعب ساب شاشة النهاية قبل ما اللقطة تخلص: مابتتحفظش
    const it = { ...o, label: LABEL[o.kind], name, url: URL.createObjectURL(o.blob), video: o.kind !== 'photo' }; this.items.push(it); this.stats.saved++; this.fit(); if (this.items.includes(it)) this.ui.saved(it);
  }
  // السقف: لحد ما العدد والحجم يبقوا جوه، الأقدم بيمشي. التلقائي (غير «آخر قتلة») الأول، وبعده أي واحدة. الجديدة عمرها ما بتمشي إلا لو هي لوحدها أكبر من السقف
  fit() {
    const L = this.items, mb = () => L.reduce((a, x) => a + x.blob.size, 0) / 1e6;
    while (L.length > 1 && (L.length > this.cap.n || mb() > this.cap.mb)) { let i = L.findIndex(x => RANK[x.kind] && x.kind !== 'last'); if (i < 0 || i === L.length - 1) i = 0; this.lose(i); }
    if (L.length === 1 && mb() > this.cap.mb) this.lose(0);
  }
  lose(i) { const [x] = this.items.splice(i, 1); this.ui.gone(x); URL.revokeObjectURL(x.url); this.stats.dropped = (this.stats.dropped || 0) + 1; }
  async share(it) {
    const file = new File([it.blob], it.name, { type: it.blob.type });
    try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'ضرب نار' }); return 'shared'; } } catch (e) { if (e?.name === 'AbortError') return 'cancel'; }
    if (!this.items.includes(it)) return 'cancel'; // اللقطة اتشالت والـURL اتقفل وإحنا مستنيين المشاركة
    const a = document.createElement('a'); a.href = it.url; a.download = it.name; a.rel = 'noopener'; document.body.append(a); a.click(); a.remove(); return 'saved';
  }
  drop() { this.ui.shelf(null); for (const it of this.items) URL.revokeObjectURL(it.url); this.items = []; this.old = false; this.toss = true; }

  // نهاية الماتش أو الخروج (cine.clear): آخر قتلة في الماتش (لو بتاعتي وفي آخر 15 ثانية) بتتحفظ، والكليب بيتقفل، و«لقطاتك» على شاشة النهاية. أي حاجة تانية بتتمسح
  stop() {
    const now = performance.now(), jobs = []; let kind = this.wait?.kind; this.wait = null; this.snap = false; this.until = 0; this.ending = true;
    if (this.any?.mine && now - this.mine < KEEP - 1000) kind = 'last'; if (kind && this.cur) this.save(kind, true); if (this.man) this.stopRec(); jobs.push(...this.pend);
    if (this.cur) this.halt(); this.any = null; this.mine = -1e9; if (this.rec) { this.rec = false; this.c.onrec?.(false); } this.ui.tick(now, false);
    const all = Promise.all(jobs).catch(e => console.warn('clip', e?.message)).finally(() => { this.ending = false; this.keepSegs(() => false); });
    setTimeout(() => { if (document.body.dataset.screen === 'done') { this.old = true; if (this.items.length || jobs.length) this.ui.shelf(this.items, all); } else all.then(() => this.drop()); });
    return all;
  }
}
