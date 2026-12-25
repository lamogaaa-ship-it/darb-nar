// الكاميرا: العدسة الأساسية، والرجوع لوحدها بعد مكالمة أو خروج من المتصفح.
// CAM2 (CINE_PLAN س1): المفاتيح والمقاس اللي بيتطلب من أول getUserMedia هنا، عشان مايتحمّلش ملف زيادة مع أول الصفحة.
// الباقي (CamTune: الدقة بعد الفتح، والقفل، والنور، وشاشة «الكاميرا») في js/cine/cam.js، وبيتحمّل بس لو مفتاح اتفتح (js/cine/index.js).
// كل المفاتيح false = 0.9 بالحرف (ولا constraint زيادة ولا عنصر في الصفحة). مفتاح مايتفتحش غير لما رقمه يكسب على موبايل.
// hd: ‏1920×1080 على q ≥ 1. fast: ‏60 فريم على q = 2. tune: فريمات ثابتة (حد أدنى) وتعويض تعريض خفيف في النور العالي. lock: قفل الأبيض في الماتش واختبار الكشف.
// tip: جملة النور في اللوبي واختبار الكشف. panel: زرار «الكاميرا» في اختبار الكشف. للتجربة: ‎?cam2=1 كله، أو ‎?cam2=hd,panel
import { NEXT, NEXT_CAM } from './next.js';
export const CAM2 = { hd: false, fast: false, tune: false, lock: false, tip: false, panel: false, expo: false, crop: false, crisp: false, torch: false };   // expo: تعريض قصير وقت اللعب. crop: العين تاخد قصّتها من أعلى دقة
// torch: «الكشّاف التكتيكي» (js/eye/torch.js): نور ثابت وأنا بنشّن في الضلمة. مالوش أثر على فتح الكاميرا، ومستني قياس الهوية تحت نوره قبل ما يدخل NEXT_CAM
// crisp: حدّة درجة الجودة الوسطى (q=1 كانت بتنعّم الكاميرا: MTF 0.32 قصاد 0.5). مفتاح لوحده عشان يتفتح من غير 1080
// ?cam2=hd,fast أو ?cam2=1 (كله)، أو k=v بقايمة مسموحة: 1/true/on = مفتوح، 0/false/off = مقفول صريح، وcrisp بيقبل texel كمان (= مفتوح). أي قيمة تانية بتتجاهل والمفتاح يفضل على قيمته
// Map مش object: مفيش وراثة من Object.prototype (hd=constructor وhd=__proto__ كانوا بيحطوا دالة/object truthy). النتيجة boolean بس. المتكرر (hd=1,hd=0): آخر واحد بيكسب
const VAL = new Map([['1', true], ['true', true], ['on', true], ['0', false], ['false', false], ['off', false]]), VALK = new Map([['crisp', new Map([['texel', true]])]]);
export function cam2Parse(s, C = CAM2) { if (!s) return C; const T = s.split(','); for (const k of Object.keys(C)) { if (s === '1' || T.includes(k)) C[k] = true; const v = [...T].reverse().find(t => t.startsWith(k + '='))?.slice(k.length + 1).toLowerCase(); if (v == null) continue; const x = VALK.get(k)?.get(v) ?? VAL.get(v); if (typeof x === 'boolean') C[k] = x; } return C; }
try { cam2Parse(new URLSearchParams(location.search).get('cam2')); } catch { }
if (NEXT) for (const k of NEXT_CAM) if (CAM2[k] === false) CAM2[k] = true;   // نسخة /next/ بس

export const ON = Object.entries(CAM2).some(([k, v]) => v && k !== 'torch');   // مرة واحدة بعد قراية الرابط، مش كل فريم
export const HD = [1920, 1080], SD = [1280, 720];

// الدرجة من غير caps. ceil: سقف البطء في الماتش. ترتيب النزول (مراجعة التصميم 8):
// - التعريض القصير مش متأكد منه (النهارده دايمًا، وiOS دايمًا): 1080 ينزل الأول و60 يفضل، لأن 60 هو اللي ماسك التعريض ≤ 16.7 مللي. q2 = 1080@60، q1 = 720@60، q0 = 720@30
// - expo شغّال ومتأكد (expo.sure): 60 ينزل الأول. q2 = 1080@60، q1 = 1080@30، q0 = 720@30 (الترتيب القديم)
export const pick = (q, ceil, sure = !!(CAM2.expo && one?.x?.on && one.x.sure)) => { const l = Math.min(q, ceil), hd = CAM2.hd && l >= (sure ? 1 : 2), [W, H] = hd ? HD : SD; return { W, H, fps: CAM2.fast && l >= (sure ? 2 : 1) ? 60 : 30 }; };
let one = null;                       // الـCamTune الوحيد (cine)، عشان الفتح ياخد نفس السقف لو الكاميرا رجعت من الخلفية في نص ماتش بطيء
export const born = new WeakMap();           // track ← اللي اتطلب وقت الفتح (camera.js)
// طلبات الفتح بالترتيب لـcamera.js، أو null لو المفاتيح مقفولة (يبقى ASK بتاع 0.9 بالحرف). كله ideal ماعدا min بتاع tune، فالرفض نادر:
// موبايل مابيقدرش يفتح 1080 (NotReadableError/OverconstrainedError) بيرجع لـ720 على 30. tag بيتحط على الـtrack بـopened()
// sd: حارس الفريمات (Camera.guard تحت) شاف الجهاز بيفتح الكبير ومابيبعتش فريمات، فباقي الجلسة 720 على 30. fell: 'stuck' بيخلّي CamTune مايرجعش يكبّر بـapplyConstraints
let sd = false, sdWhy = null; export const STUCK = 3000, FIRST = 6000;   // STUCK: وقفة بعد فريمات. FIRST: مهلة أول فريم (موبايل ضعيف بيفتح 1080/60 ببطء). sdWhy: سبب النزول ووقته لسطر النتيجة
const SDL = why => [{ c: { width: { ideal: SD[0] }, height: { ideal: SD[1] }, frameRate: { ideal: 30 } }, tag: { W: SD[0], H: SD[1], fps: 30, fixed: false, fell: why } }];
export function first(q) {
  if (!CAM2.hd && !CAM2.fast && !CAM2.tune) return null; if (sd) return SDL('stuck'); q = Math.max(0, Math.min(2, +q || 0));
  const g = pick(q, one ? one.ceil : 2), base = { width: { ideal: g.W }, height: { ideal: g.H } }, L = [];
  if (CAM2.tune) L.push({ c: { ...base, frameRate: { ideal: g.fps, min: Math.min(g.fps, 24) } }, tag: { ...g, fixed: true } });
  L.push({ c: { ...base, frameRate: { ideal: g.fps } }, tag: { ...g, fixed: false } });
  if (g.W !== SD[0] || g.fps !== 30) L.push({ c: { width: { ideal: SD[0] }, height: { ideal: SD[1] }, frameRate: { ideal: 30 } }, tag: { W: SD[0], H: SD[1], fps: 30, fixed: false, fell: `${g.W}x${g.H}@${g.fps}` } });
  return L;
}
export const opened = (t, tag) => { if (t && tag) born.set(t, tag); };
const big = t => { const g = t && born.get(t); return !!g && (g.W > SD[0] || g.fps > 30); };
export const tuned = t => { one = t; };   // CamTune بيسجّل نفسه هنا (js/cine/cam.js)
// سطر «انسخ النتيجة» للوحة التجربة: أرقام الكاميرا بس (مفيش صورة). CAM2 مقفول: المقاس اللي اتفتح بس
// زمن التعريض الفعلي بالمللي للعين (بدل PIX.expo = 33 الثابت)، أو null لو المتصفح مابيقولش (iOS وFirefox، وChrome قبل أول فريم). CAM2.expo شغّال = اللي اتطلب،
// وإلا exposureTime من getSettings (وحدته 100 ميكروثانية). رخيصة (getSettings بس)، فتتنده وقت الطلقة. CAM2 مقفول = بتقرا الـtrack برضه، ومن غير أي constraint
// التعريض بالمللي للعين (مسحة sharp.js) بس لو CAM2.expo شغّال ومتأكد منه، وإلا null والعين تفضل على PIX.expo = 33. getSettings() في Chrome لقطة محفوظة مش قراية حية (بعد أي off = آخر طلب يدوي)، فمابنقراهاش هنا خالص (مراجعة التصميم 6ب)
export const camExpo = () => { try { return CAM2.expo && one?.x?.ms?.() || null; } catch { return null; } };
// الحارس نزّل الجودة = بيبان في آخر السطر (إسلام لازم يعرف إنه بيحكم على 720)
export const camGuard = () => sdWhy && `(حارس: ${sdWhy.first ? 'ولا فريم' : 'الفريمات وقفت'} على ${sdWhy.from}، بعد ${sdWhy.after}ث من الفتح، فبقت 1280x720@30)`;
// grab: تمن CAM2.crop من js/eye/frame.js عن طريق globalThis.__camGrab (من غير import ثابت: الرابط الأساسي مابيطلبش frame.js مع أول فتحة) (المسار vfN/fullN، والعيّنات، وp50/p95، ومرات VideoFrame رمى). '-' = crop مفتوح ولسه مفيش طلقة، ومن غير crop مفيش حاجة (السطر زي ما هو)
/* __camGrab ممكن أي سكريبت من نفس الأصل يكتب فيه، والسطر بيتنسخ ويتبعت: أرقام بس (عدد صحيح ≥ 0، وزمن رقم محدود ≥ 0)، وأي حاجة تانية = 0 أو بتتشال */
const N = x => Number.isFinite(x) && x >= 0 ? Math.floor(x) : 0, MS = a => Array.isArray(a) ? a.filter(x => typeof x === 'number' && Number.isFinite(x) && x >= 0) : [];
const grabLine = () => { const G0 = globalThis.__camGrab, G = G0 && typeof G0 === 'object' ? { vf: N(G0.vf), full: N(G0.full), vffail: N(G0.vffail), ms: MS(G0.ms) } : null; if (!G) return CAM2.crop ? ' grab -' : ''; const n = G.vf + G.full; if (!n && !G.vffail) return CAM2.crop ? ' grab -' : ''; const m = G.ms.sort((a, b) => a - b), q = k => m.length ? +m[Math.min(m.length - 1, Math.floor(m.length * k))].toFixed(1) : '-'; return ` grab vf${G.vf}/full${G.full} n${n} p50 ${q(.5)}ms p95 ${q(.95)}ms vffail ${G.vffail}`; };
export const camRead = () => { try { const g = camGuard() ? ' ' + camGuard() : ''; const L = CAM2.torch && globalThis.__torchLine?.(); if (one) return one.read() + g + grabLine() + (L ? ' ' + L : ''); const v = document.getElementById('cam'); return `cam ${v?.videoWidth || 0}x${v?.videoHeight || 0} keys none${g}${grabLine()}`; } catch { return 'cam ?'; } };

const ASK = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };
// الرفض ده مش بسبب المقاس: مفيش داعي نجرّب مقاس تاني
const HARD = new Set(['NotAllowedError', 'SecurityError', 'NotFoundError', 'TypeError']);
export class Camera {
  constructor(video, store) { this.v = video; this.store = store; this.want = false; }
  get live() { const t = this.v.srcObject?.getVideoTracks()[0]; return !!t && t.readyState === 'live'; }
  // CAM2 مقفول: طلب واحد بـASK زي 0.9 بالحرف. مفتوح: المقاس اللي CAM2 هيطلبه حسب q من أول الفتح (first فوق)، ولو الموبايل رفضه يرجع لـ720 على 30.
  // getUserMedia بينجح مرة واحدة بس في كل فتح، والرفض مابيفتحش الكاميرا. نفس الطريق في الرجوع من الخلفية وتغيير العدسة
  async ask(video) {
    const L = first(document.body?.dataset.q ?? 2) || [{ c: ASK }]; let err;
    for (const r of L) {
      try { const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { ...r.c, ...video } }); opened(s.getVideoTracks()[0], r.tag); return s; }
      catch (e) { err = e; if (HARD.has(e.name) || e.constraint === 'deviceId') throw e; }
    }
    throw err;
  }
  async start() {
    this.want = true; if (this.live) { this.play(); return true; }
    if (this.opening) return this.opening; const o = this.opening = this.open().finally(() => { if (this.opening === o) this.opening = null; }); return o; // الحارس ممكن يبدأ فتح جديد والقديم لسه مستني play()
  }
  async open() {
    try {
      const id = this.store.get('cam'); let s = null;
      if (id) s = await this.ask({ deviceId: { exact: id } }).catch(e => { if (e.name === 'NotAllowedError') throw e; this.store.set('cam', ''); return null; });
      s ||= await this.main(await this.ask({ facingMode: { ideal: 'environment' } }));
      if (!this.want) { s.getTracks().forEach(t => t.stop()); return false; }
      const t = s.getVideoTracks()[0]; t.onended = () => this.revive(); t.onmute = () => setTimeout(() => t.muted && this.revive(true), 2500); // انقطاع مؤقت (مكالمة، Siri، تطبيق تاني خد الكاميرا) = نفس المقاس تاني. الحارس بس هو اللي بينزّل
      if (t.getCapabilities?.().focusMode?.includes('continuous')) t.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => { });
      this.v.srcObject = s; this.guard(t); await this.play(); return true; // الحارس قبل play: من غير فريمات play() مابيخلصش
    } catch (e) { console.warn(e); this.error = e.name; return false; }
  }
  // أندرويد ساعات بيفتح العدسة الواسعة أو الزووم. «camera2 0» هي الأساسية.
  async main(s) {
    const now = s.getVideoTracks()[0], n = +(/camera2? (\d+), facing back/.exec(now.label)?.[1] ?? 0); if (!n) return s;
    const best = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).find(d => d.kind === 'videoinput' && /camera2? 0, facing back/.test(d.label)); if (!best) return s;
    now.stop();
    try { const r = await this.ask({ deviceId: { exact: best.deviceId } }); this.store.set('cam', best.deviceId); return r; } catch { return this.ask({ facingMode: { ideal: 'environment' } }); }
  }
  // الكاميرات الخلفية بس. الأسامي على iPhone بلغة الموبايل، فبنعتمد على facingMode مش على الاسم.
  async lenses() {
    const all = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(d => d.kind === 'videoinput' && d.deviceId);
    const back = all.filter(d => { const f = d.getCapabilities?.().facingMode; return f?.length ? f.includes('environment') : /back|rear|خلفي/i.test(d.label); }); return back.length ? back : all;
  }
  async nextLens() {
    const L = await this.lenses(); if (L.length < 2) return null; const id = this.v.srcObject?.getVideoTracks()[0]?.getSettings().deviceId, n = L[(L.findIndex(d => d.deviceId === id) + 1) % L.length];
    this.store.set('cam', n.deviceId); this.drop(); return await this.start() ? n.label : null;
  }
  // كشّاف الموبايل. بترجع دايمًا { ok, why, name, set } ومابترميش error. why: 'camera' مقفولة، 'api' المتصفح قديم، 'capability' الجهاز مابيظهّرش الكشّاف، 'refused' الأمر اترفض وname اسم الرفض
  // مابتدخلش أي constraint تاني مع torch: Chrome بيرفض الخلط. وset مش دليل إنه نوّر: Safari كان بيرجّع قيمة قديمة
  async torch(on) {
    const t = this.v.srcObject?.getVideoTracks()[0]; if (t?.readyState !== 'live') return { ok: false, why: 'camera' }; if (!t.getCapabilities) return { ok: false, why: 'api' };
    const has = () => { const c = t.getCapabilities().torch; return Array.isArray(c) ? c.includes(true) : !!c; };
    if (on) { for (let i = 0; i < 4 && !has(); i++) await new Promise(r => setTimeout(r, 250)); if (!has()) return { ok: false, why: 'capability' }; } // فيه أجهزة بتظهّره بعد نص ثانية من فتح الكاميرا
    try { await t.applyConstraints({ advanced: [{ torch: !!on }] }); return { ok: true, why: null, set: t.getSettings?.().torch }; } catch (e) { return { ok: false, why: 'refused', name: e.name }; }
  }
  // حارس «track عايش من غير فريمات» (EYE_SPRINT 3-و): موبايل بيقبل 1080 أو 60 والـtrack يفضل live ومابيبعتش ولا فريم (أو بيقف بعد شوية) = شاشة سودا.
  // اتفتح أكبر من 720 على 30 (CAM2)، والصفحة باينة والفيديو شغّال: مفيش أول فريم في FIRST، أو مفيش فريم جديد STUCK بعد فريمات = يتقفل ويتفتح 720 على 30 لباقي الجلسة،
  // والسبب في camRead(). 720 على 30 = زي 0.9 بالحرف (مفيش حارس). الفريمات من requestVideoFrameCallback (Chrome 83، Safari 15.4)؛ المتصفح اللي معندوش: أول فريم بس (readyState)
  // muted بعد فريمات: onmute فوق ليه حسابه (نفس المقاس). muted من الأول (ولا فريم ومفيش حدث mute) = بيتحسب.
  // الخلفية: المتصفح بيبطّئ المؤقتات أو بيجمّد الصفحة، فأي تيك جه متأخر (أو الصفحة كانت hidden) = البداية من جديد، مش «علِق»
  guard(t) {
    if (!big(t)) return; const v = this.v, rv = typeof v.requestVideoFrameCallback === 'function', mine = () => v.srcObject?.getVideoTracks()[0] === t, t0 = performance.now(); let seen = t0, last = t0, got = false;
    const on = () => { seen = performance.now(); got = true; if (mine()) v.requestVideoFrameCallback(on); }; if (rv) v.requestVideoFrameCallback(on);
    const id = setInterval(() => {
      if (!mine() || t.readyState !== 'live') return clearInterval(id); const now = performance.now(), gap = now - last > 1500; last = now;
      if (gap || document.hidden || !this.want || v.paused || (t.muted && got) || (!rv && v.readyState >= 2 && v.videoWidth)) { seen = now; return; }
      if (now - seen < (got ? STUCK : FIRST)) return; clearInterval(id); sd = true; const g = born.get(t);
      sdWhy = { from: `${g.W}x${g.H}@${g.fps}`, first: !got, after: Math.round((now - t0) / 1000) }; console.warn('[cam2] stuck', JSON.stringify(sdWhy)); this.drop(); this.opening = null; this.start();
    }, 500);
  }
  play() { return this.v.play().catch(() => { }); }
  // بترجع الكاميرا لو وقفت. force لما الصورة متجمدة والـtrack لسه عايش.
  async revive(force) {
    if (!this.want || document.hidden) return; const t = this.v.srcObject?.getVideoTracks()[0];
    if (this.live && !force && !t.muted) return this.play();
    this.drop(); return this.start();
  }
  drop() { this.v.srcObject?.getTracks().forEach(t => { t.onended = t.onmute = null; t.stop(); }); this.v.srcObject = null; }
  stop() { this.want = false; this.drop(); }
}
