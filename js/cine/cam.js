// الكاميرا بأعلى جودة (CINE_PLAN القسم 2، س1). js/camera.js بيفتح الكاميرا على طول بالمقاس ده (first في js/camera.js)، فمفيش تغيير بعد الفتح، وده بيظبط نفس الـtrack بعد كده بـapplyConstraints لو q أو السقف اتغيّروا:
// الدقة والفريمات حسب الجودة، والإعدادات اللي الجهاز بيظهّرها بس، ومساعد الإضاءة، وشاشة «الكاميرا» في اختبار الكشف.
// العين بتاخد نفس <video> الخام: هنا مفيش أي حاجة بتتغيّر في الكادر غير الدقة (والقفل والتعريض لو مفاتيحهم مفتوحة). js/detect.js بيصغّر القصّة لـ256 زي ما هو.
// الملف ده بيتحمّل بس لو مفتاح من CAM2 اتفتح (js/cine/index.js). المفاتيح وطلب الفتح نفسه في js/camera.js عشان مايتحمّلش مع أول الصفحة.
// قياس النور 32×18 مرتين في الثانية (createImageBitmap بمقاس صغير، فمفيش نسخة 1080 على الصفحة): متوسطات بس، مفيش كشف ولا حفظ ولا إرسال.

import { CAM2, ON, pick, born, tuned } from '../camera.js';
import { Expo } from './expo.js';
import { lightOf, sayOf } from './light.js';
import { Gov } from './gov.js';
export { CAM2 };

const SLOW = 25, WIN = 3000;          // الرسم تحت SLOW فريم في الثانية لفترتين WIN ورا بعض = ننزل درجة (60←30، وبعدها 1080←720). مفيش طلوع تاني لحد ما الماتش يخلص (clear). 25 مش 28: الآيفون في توفير الطاقة بيقف على 30 بالظبط
const QUIET = 2500;                   // بعد أي تغيير في الكاميرا: الكادر بيقف لحظة، فمفيش قياس ولا تغيير تاني قبلها
const IC = ['whiteBalanceMode', 'colorTemperature', 'exposureMode', 'exposureCompensation', 'focusMode', 'torch', 'zoom', 'iso', 'exposureTime', 'pointsOfInterest'];
const NAME = { focusMode: 'التركيز', whiteBalanceMode: 'توازن الأبيض', colorTemperature: 'حرارة اللون', exposureMode: 'التعريض', exposureCompensation: 'تعويض التعريض', iso: 'ISO', exposureTime: 'زمن التعريض', torch: 'الكشّاف', zoom: 'الزووم', frameRate: 'الفريمات', width: 'العرض', height: 'الطول' };
const SWAP = 600;                     // مللي بعد تغيير الدقة: الكادر ممكن يقف أو يتنطّ

export class CamTune {
  constructor(video) { this.v = video; this.log = []; this.light = null; this.say = ''; this.x = new Expo(this); this.reset(true); tuned(this); }
  // نهاية الماتش أو الرجوع للرئيسية: الأبيض يرجع أوتوماتيك، والدرجات اللي نزلت بسبب البطء بتتجرّب تاني في الماتش الجاي
  reset(first) { this.epoch = (this.epoch || 0) + 1; this.ceil = 2; this.slow = 0; this.n = 0; this.sum = 0; this.hudAt = 0; if (!first && (this.locked || this.sent)) this.unlock(); if (!first) this.x.off('reset'); this.wear = false; this.wbK = 0; this.qt = [0, 0, 0]; this.cmin = null; this.gov0 = Gov.last?.log.length || 0; } // sent: اتبعت manual فعلًا، حتى لو القفل لسه شغّال أو مستني يتعاد بعد تغيير المقاس. epoch: أي lock شغّال بيقف بعد الـawait
  note(what, v) { const e = { t: Math.round(performance.now()), what, ...v }; this.log.push(e); if (this.log.length > 40) this.log.shift(); console.info('[cam2]', what, JSON.stringify(v)); }

  // كل فريم من cine.begin. q: الجودة، on: شاشة فيها كاميرا (اللعب أو اختبار الكشف)
  tick(now, dt, q, on) {
    if (!ON) return; const b = document.body, scr = b.dataset.screen, mode = b.dataset.mode;
    if (now - (this.seen || 0) > 250) { this.seen = now; const t = this.v.srcObject?.getVideoTracks?.()[0]; if (t !== this.t) this.adopt(t, now); }
    this.play = on; if (on && dt > 0 && dt < 1) this.qt[Math.max(0, Math.min(2, q | 0))] += dt; if (on && this.t && !this.fr) this.frames(this.t);
    const t = this.t; if (!t || t.readyState !== 'live' || this.v.readyState < 2) return;
    // الرسم: متوسط الفريمات وإحنا في اللعب بس
    if (on && dt > 0 && now > this.calm) { this.n++; this.sum += dt; if (this.sum * 1000 >= WIN) { const fps = this.n / this.sum; this.fps = fps; this.slow = fps < SLOW ? this.slow + 1 : 0; this.n = this.sum = 0; if (this.slow >= 2) { this.slow = 0; this.down(fps); } } } else if (!on) { this.n = this.sum = 0; }
    if (now > this.calm && !this.busy) this.fit(q, on);
    const look = on && (mode === 'lab' || mode === 'duel'), shoot = scr === 'scan';
    // قفل الأبيض (CAM2.lock): من أول تصوير لبس في اللوبي (شاشة scan، بعد 700 مللي الأبيض الأوتوماتيك يهدى)، فلقطة اللبس والماتش بنفس الأبيض لحد آخر الماتش (reset). من غير تصوير: بعد ثانيتين من أول الماتش زي الأول
    if (shoot) { this.scanAt ||= now; if (CAM2.lock && !this.locked && !this.busy && now - this.scanAt > 700 && now > this.calm) this.lock('wear'); } else this.scanAt = 0;
    if (look) { this.hudAt ||= now; if (CAM2.lock && !this.locked && !this.busy && now - this.hudAt > 2000 && now > this.calm) this.lock(this.wear ? 'wear' : 'match'); } else { this.hudAt = 0; if ((this.locked || this.sent) && !on && !shoot && !this.wear && !this.busy) this.unlock(); }
    const room = scr === 'lobby' || shoot, lab = on && mode === 'lab', open = this.box && !this.box.hidden, owner = shoot || !!document.querySelector('[data-light-owner]:not([hidden])'); // شاشة التصوير صاحبة سطر النور هناك
    if ((CAM2.tip && (room || lab)) || open || ((CAM2.tune || CAM2.expo) && on)) { if (now - (this.probed || 0) > 500 && !this.probing) { this.probed = now; this.probe(now); } }
    if (CAM2.tune && on && !this.x.on && !this.busy && now > this.calm && now - (this.evAt || 0) > 3000) this.expose(now);
    if (CAM2.expo) this.x.step(now, look); // تعريض قصير في الماتش واختبار الكشف (js/cine/expo.js)
    this.tip(CAM2.tip && (room || lab) && !owner ? this.say : '');
    if (CAM2.panel) this.button(lab); if (open && now - (this.drawn || 0) > 500) { this.drawn = now; this.draw(); }
  }

  // track جديد (أول فتح، رجوع بعد مكالمة، تغيير العدسة): بنقرا اللي الجهاز بيقدر عليه واللي اتفتح فعلًا
  adopt(t, now) {
    this.t = t; this.epoch = (this.epoch || 0) + 1; this.locked = this.sent = false; this.ev = 0; this.applied = {}; this.calm = now + 400; this.busy = false; this.born = t && born.get(t) || null; this.fell = this.born?.fell || ''; this.x.fresh(); if (!t) return;
    // born: اتفتح بمقاس first. fell: الجهاز رفض المقاس الكبير وقت الفتح، فالـtrack ده يفضل 720 على 30 (مفيش applyConstraints بنفس اللي اترفض). الـtrack الجاي بيجرّب تاني
    const caps = this.caps = t.getCapabilities?.() || {}; this.opened = this.settings(); this.asked1 = false; this.snap('open', now); this.fr = null; if (this.play) this.frames(t); this.note('opened', { ...this.opened, asked: this.born ? `${this.born.W}x${this.born.H}@${this.born.fps}${this.born.fixed ? ' min' : ''}` : '1280x720@30', fell: this.fell || undefined, caps: Object.keys(caps).filter(k => !/deviceId|groupId|facingMode|resizeMode|aspectRatio|backgroundBlur/.test(k)) });
  }
  // التعريض في السطر (مراجعة التصميم 3): getSettings() في Chrome لقطة محفوظة. بتتحدّث عند الفتح، وعند أول طلب image-capture على الـtrack بس، وبعد اليدوي بتبقى = المطلوب.
  // فبنقراها مرتين بس (open، وfirst بعد أول طلب) ونختمها بوقتها. ومن غير قراية = '-'. ‏asked = expo شغّال (رقمنا مش قراية)
  snap(src, now = performance.now()) { const s = this.t?.getSettings?.() || {}; this.exp = +s.exposureTime > 0 ? { ms: +s.exposureTime / 10, iso: +s.iso > 0 ? +s.iso : null, src, at: now } : this.exp && src === 'first' ? this.exp : null; }
  expLine() { const x = this.x, e = this.exp, age = e ? Math.round((performance.now() - e.at) / 1000) : 0; return x.on ? { ms: x.t / 10, iso: x.iso, tag: 'asked' } : e ? { ms: e.ms, iso: e.iso, tag: `${e.src} ${age}s` } : null; }
  // فريمات الكاميرا الواصلة فعلًا (requestVideoFrameCallback)، مش getSettings().frameRate (ده المطلوب). cmin: أقل ثانية في اللعب
  frames(t) { const v = this.v; if (typeof v.requestVideoFrameCallback !== 'function' || this.fr === t) return; this.fr = t; let n = 0, t0 = null; const on = now => { if (this.t !== t || t.readyState !== 'live' || !this.play) { if (this.fr === t) this.fr = null; return; } /* برّه اللعب: التسجيل بيقف، وtick بيبدأه تاني */ if (t0 === null) { t0 = now; v.requestVideoFrameCallback(on); return; } /* الساعة كلها من now بتاع rVFC (أول فريم = البداية): مفيش خلط مع performance.now، والنتيجة مابتعتمدش على سرعة الجهاز */ n++; const d = now - t0; if (d >= 1000) { this.cfps = n * 1000 / d; n = 0; t0 = now; if (this.play && d < 3000) this.cmin = Math.min(this.cmin ?? Infinity, this.cfps); } v.requestVideoFrameCallback(on); }; v.requestVideoFrameCallback(on); }
  settings() { const s = this.t?.getSettings?.() || {}; return { w: s.width || this.v.videoWidth, h: s.height || this.v.videoHeight, fps: s.frameRate ? +s.frameRate.toFixed(1) : null, wb: s.whiteBalanceMode, ct: s.colorTemperature, ev: s.exposureCompensation, focus: s.focusMode }; }
  // الدرجة المطلوبة (pick) على قد الجهاز. والسقف بينزل لو الرسم بطيء، أو لو الجهاز رفض الكبير وقت الفتح
  goal(q, raw) {
    const c = this.caps || {}; let { W, H, fps } = pick(q, this.fell ? 0 : this.ceil); if (raw) return { W, H, fps };
    if (c.width?.max && c.height?.max) { const k = Math.min(1, Math.max(c.width.max, c.height.max) / W, Math.min(c.width.max, c.height.max) / H); W = Math.round(W * k); H = Math.round(H * k); }
    return { W, H, fps: c.frameRate?.max ? Math.min(fps, Math.floor(c.frameRate.max)) : fps };
  }
  // نفس اتجاه طلب camera.js (العرض الأكبر)، والموبايل بيلفّه لوحده بالطول. في الماتش السلّم بينزل بس: أي q أقل بيبقى سقف لحد آخر الماتش، وpace أو المعرض لو رفعوها مابترجعش 1080
  async fit(q, on) {
    if (!CAM2.hd && !CAM2.fast && !CAM2.tune) return; if (on) this.ceil = Math.min(this.ceil, q); const g = this.goal(q), t = this.t;
    // أول fit بعد الفتح: لو camera.js فتح بنفس اللي كنا هنطلبه دلوقتي، يبقى ده اتطبّق خلاص (مفيش applyConstraints تاني ولا قفزة في الكادر)
    const b = this.born; this.born = null; if (b) { const r = this.goal(q, true); if (r.W === b.W && r.H === b.H && r.fps === b.fps) { this.applied = { ...this.applied, ...g, fixed: b.fixed, open: true }; return; } }
    const a = this.applied;
    if (a.W === g.W && a.H === g.H && a.fps === g.fps) return; this.busy = true; const was = this.settings(), base = { width: { ideal: g.W }, height: { ideal: g.H } };
    // busyUntil: لحظة تغيير الدقة في نص الماتش الكادر ممكن يقف أو يتنطّ. العين أو تقرير الطلقات ممكن يستخدموه يتجاهلوا اللقطات اللي فيها (هنا بس بيتعلّم، ومحدش بيقراه لسه)
    if (on) this.busyUntil = performance.now() + SWAP; let ok = false, fixed = false;
    if (CAM2.tune) ok = fixed = await this.apply({ ...base, frameRate: { ideal: g.fps, min: Math.min(g.fps, 24) } }, t);  // الحد الأدنى بيمنع الكاميرا تطوّل التعريض في الضلمة والصورة تتمط مع الحركة
    if (t !== this.t) return; if (!ok) ok = await this.apply({ ...base, frameRate: { ideal: g.fps } }, t); if (t !== this.t) return; // الـtrack اتبدّل وإحنا مستنيين: الجديد ليه حسابه
    if (on && ok) this.busyUntil = performance.now() + SWAP; this.applied = { ...this.applied, ...g, fixed, open: false }; if (ok && this.locked) this.locked = false; this.calm = performance.now() + QUIET; this.busy = false; const got = this.settings(); // بعد تغيير المقاس: القفل بيتعاد على نفس الحرارة (فيه أجهزة بترجّع الأبيض أوتوماتيك مع المقاس)
    this.note(ok ? 'size' : 'size refused', { asked: `${g.W}x${g.H}@${g.fps}`, from: `${was.w}x${was.h}@${was.fps}`, got: `${got.w}x${got.h}@${got.fps}`, fixed });
  }
  down(fps) { if (this.ceil <= 0) return; const hadFast = CAM2.fast && this.applied.fps > 30; this.ceil = hadFast ? 1 : 0; this.note('slow', { fps: +fps.toFixed(1), ceil: this.ceil }); }
  // ImageCapture (الأبيض والتعريض والتركيز) لوحده: Chrome بيرفض خلطه مع المقاس. وبعده بنتأكد إن المقاس مااتغيّرش (Safari ممكن يرجّعه للافتراضي)
  async extra(k, v) {
    const c = this.caps || {}; if (!(k in c)) return false; const w = this.v.videoWidth, h = this.v.videoHeight, ok = await this.apply({ advanced: [{ [k]: v }] });
    if (ok && (this.v.videoWidth !== w || this.v.videoHeight !== h) && this.applied.W) { await this.apply({ width: { ideal: this.applied.W }, height: { ideal: this.applied.H }, frameRate: { ideal: this.applied.fps } }); this.note('size restored', { after: k }); }
    return ok;
  }
  async apply(c, t = this.t) { try { await t.applyConstraints(c); if (!this.asked1 && t === this.t && (c.advanced || IC.some(k => k in c))) { this.asked1 = true; this.snap('first'); } return true; } catch (e) { this.note('refused', { c: JSON.stringify(c), e: e.name }); return false; } }

  // قفل الأبيض بعد ما اللوبي صوّر اللبس: الألوان تثبت طول الماتش (الشكل وبصمة اللبس). المش متاح بيتعوّض في التلوين (room.js)
  // why: 'wear' أول تصوير لبس (الحرارة بتتحفظ في wbK، وtrack جديد في نص الماتش بيتقفل على نفس الحرارة)، أو 'match'
  async lock(why = 'match') {
    const c = this.caps || {}, e = this.epoch; this.locked = true; if (why === 'wear') this.wear = true; if (!c.whiteBalanceMode?.includes?.('manual')) { if (this.applied.lock !== 'none') this.note('wb lock', { lock: 'none', why }); this.applied.lock = 'none'; return; }
    this.busy = this.sent = true; const ct = this.wbK || this.t.getSettings?.().colorTemperature, ok = await this.extra('whiteBalanceMode', 'manual'); if (e !== this.epoch) return; // reset جه في النص: مفيش حرارة بعد continuous
    if (ok && ct && c.colorTemperature) { await this.extra('colorTemperature', ct); if (e !== this.epoch) return; }
    this.applied.lock = ok ? (ct ? `${Math.round(ct)}K` : 'on') : 'refused'; if (ok && ct && why === 'wear') this.wbK = ct; this.busy = false; this.note('wb lock', { lock: this.applied.lock, why });
  }
  async unlock() { this.locked = false; if (this.sent && this.t?.readyState === 'live') { this.sent = false; this.busy = true; await this.extra('whiteBalanceMode', 'continuous'); this.busy = false; } if (this.applied) this.applied.lock = null; }
  // تعويض خفيف (حوالي ثلث وقفة) لما فيه حتت محروقة والمكان مش ضلمة. في الضلمة صفر دايمًا، عشان العين ماتاخدش كادر أغمق
  async expose(now) {
    this.evAt = now; const r = this.caps?.exposureCompensation, L = this.light; if (!r || !L) return;
    const step = r.step || .1, want = L.mean > 90 && L.burn > .03 ? Math.max(r.min, -Math.max(step, Math.round(.33 / step) * step)) : 0; if (Math.abs(want - this.ev) < step / 2) return;
    const t = this.t; this.busy = true; const ok = await this.extra('exposureCompensation', want); if (t !== this.t) return; if (ok) { this.ev = want; this.applied.ev = want; this.note('ev', { ev: want, mean: L.mean, burn: L.burn }); } this.busy = false;
  }

  // ---------- النور ----------
  async probe() {
    const v = this.v; if (!v.videoWidth || typeof createImageBitmap !== 'function') return; this.probing = true;
    try {
      const bmp = await createImageBitmap(v, { resizeWidth: 32, resizeHeight: 18, resizeQuality: 'low' }).catch(() => null);
      const x = this.px ||= Object.assign(document.createElement('canvas'), { width: 32, height: 18 }).getContext('2d', { willReadFrequently: true }); if (!x) return;
      if (bmp) { x.drawImage(bmp, 0, 0, 32, 18); bmp.close(); } else x.drawImage(v, 0, 0, 32, 18); // Safari القديم مابيعرفش resize
      this.judge(x.getImageData(0, 0, 32, 18).data);
    } catch { } finally { this.probing = false; }
  }
  // متوسط الإضاءة، ونسبة المحروق، والنص مقارنة بأفتح حتة. «النور في وش الكاميرا»: حتت محروقة كتير والنص غامق
  // الحكم نفسه في js/cine/light.js (من غير حالة، لأي شاشة). هنا الجملة بس: dark وback (burnt لسه من غير جملة)
  judge(d) {
    const L = lightOf(d, 32, 18), k = L.k === 'burnt' ? '' : L.k; this.light = L; const now = performance.now();
    // جملة واحدة بس، وبتستنى المشكلة تفضل ثانية ونص قبل ما تظهر وتختفي بعد ما تروح بتانيتين، عشان اللي بيلف مايشوفش كلام بيرمش
    if (k !== this.cand) { this.cand = k; this.since = now; } if (now - this.since > (k ? 1500 : 2000)) this.say = sayOf(k);
  }
  tip(s) {
    if (!s && !this.tipEl) return; const e = this.tipEl ||= Object.assign(document.createElement('div'), { id: 'camtip', className: 'glass round' });
    if (!e.isConnected) { e.setAttribute('role', 'status'); e.style.cssText = 'position:fixed;z-index:40;top:calc(env(safe-area-inset-top,0px) + 56px);left:50%;transform:translateX(-50%);padding:8px 16px;font-size:15px;pointer-events:none;direction:rtl;white-space:nowrap;transition:opacity .4s'; document.body.append(e); }
    if (s) e.textContent = s; e.style.opacity = s ? '1' : '0';
  }

  // ---------- شاشة «الكاميرا» (اختبار الكشف) ----------
  button(lab) {
    if (!lab) { if (this.box && !this.box.hidden) this.box.hidden = true; return; } if (this.btn?.isConnected) return; const row = document.querySelector('#labui>div:last-child'); if (!row) return;
    const k = this.btn ||= Object.assign(document.createElement('button'), { id: 'labcam', className: 'glass', textContent: 'الكاميرا' }); k.onclick = () => this.open(); row.append(k);
  }
  open() {
    if (!this.box) {
      const b = this.box = Object.assign(document.createElement('div'), { id: 'campanel', className: 'glass strong' }); b.style.cssText = 'position:fixed;z-index:45;inset:auto;left:50%;top:50%;transform:translate(-50%,-50%);width:min(860px,96vw);max-height:94vh;overflow:auto;padding:10px 14px;direction:rtl;font-size:12.5px;line-height:1.35;pointer-events:auto';
      b.innerHTML = '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px"><b style="font-size:16px">الكاميرا</b><button class="glass" style="min-height:40px;padding:0 18px;border-radius:12px">اقفل</button></div><div class="rows" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));column-gap:18px"></div>'; b.querySelector('button').onclick = () => b.hidden = true;
      b.addEventListener('pointerdown', e => e.stopPropagation()); document.body.append(b);
    }
    this.box.hidden = false; this.probed = 0; this.draw();
  }
  // الأرقام اللي إسلام بيبعت صورتها من كل موبايل
  rows() {
    const t = this.t, s = t?.getSettings?.() || {}, c = this.caps || {}, a = this.applied || {}, L = this.light, yes = (k, ok) => ok ? 'متاح' : 'مش متاح';
    const n = x => '\u2066' + x + '\u2069', has = k => Array.isArray(c[k]) ? c[k].join('، ') : c[k] && typeof c[k] === 'object' ? `${n(+(+c[k].min).toFixed(2))} لـ${n(+(+c[k].max).toFixed(2))}${c[k].step ? ` (خطوة ${n(+(+c[k].step).toFixed(2))})` : ''}` : c[k] != null ? String(c[k]) : '';
    const ua = navigator.userAgent, br = /wv\)|; wv/.test(ua) ? 'Android WebView' : /CriOS/.test(ua) ? 'Chrome على iPhone' : /Android/.test(ua) ? 'Chrome على Android' : /iPhone|iPad/.test(ua) ? 'Safari على iPhone' : /Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'متصفح تاني';
    const R = [['الحالة', t ? t.readyState === 'live' ? 'شغّالة' : 'واقفة' : 'مقفولة'], ['العدسة', (t?.label || '').slice(0, 42) || '—'], ['المتصفح', br],
      ['الدقة اللي اتفتحت', `${n(this.v.videoWidth + '×' + this.v.videoHeight)}${s.width ? ` (الإعدادات ${n(s.width + '×' + s.height)})` : ''}`], ['المطلوب', a.W ? `${n(a.W + '×' + a.H)} على ${a.fps}${a.fixed ? '، فريمات ثابتة' : ''}${a.open ? '، من أول الفتح' : ''}${this.fell ? `، الجهاز رفض ${n(this.fell)}` : ''}` : `${n('1280×720')} على 30 (زي camera.js)`],
      ['الفريمات', `الكاميرا ${s.frameRate ? +s.frameRate.toFixed(1) : '—'}، والرسم ${this.fps ? Math.round(this.fps) : '—'}`], ['أعلى دقة للجهاز', c.width?.max ? `${n(c.width.max + '×' + c.height?.max)} على ${c.frameRate?.max ? Math.round(c.frameRate.max) : '—'}` : 'مابيقولش']];
    for (const k of ['focusMode', 'whiteBalanceMode', 'colorTemperature', 'exposureMode', 'exposureCompensation', 'iso', 'exposureTime', 'torch', 'zoom']) R.push([NAME[k], k in c ? `${yes(k, 1)}: ${has(k) || 'نعم'}${s[k] != null && typeof s[k] !== 'object' ? ` ← دلوقتي ${typeof s[k] === 'number' ? +s[k].toFixed(2) : s[k]}` : ''}` : yes(k, 0)]);
    R.push(['قفل الأبيض', a.lock === 'none' ? 'مش متاح، بيتعوّض في التلوين' : a.lock === 'refused' ? 'الجهاز رفض' : a.lock ? `مقفول ${a.lock === 'on' ? '' : a.lock}${this.wear ? ' من تصوير اللبس' : ''}` : CAM2.lock ? 'بيتقفل من أول تصوير لبس (أو بعد ثانيتين من الماتش)' : 'مقفول المفتاح'], ['تعويض التعريض', a.ev ? `${n(+a.ev.toFixed(2))} وقفة` : CAM2.tune ? 'صفر (بيتغيّر لو فيه حتت محروقة)' : 'مقفول المفتاح']);
    const x = this.x, b = document.body, k = this.v.videoWidth && innerWidth ? this.v.videoWidth / (Math.max(innerWidth / this.v.videoWidth, innerHeight / this.v.videoHeight) * this.v.videoWidth * devicePixelRatio) : 0;
    R.push(['التعريض القصير', x.on ? `شغّال: ${n(+(x.t / 10).toFixed(1))} مللي، ISO ${n(x.iso)}` : !CAM2.expo ? 'مقفول المفتاح' : x.why === 'none' ? 'الجهاز مابيسمحش (المتصفح مابيظهّرش التعريض)' : x.why === 'dark' ? 'المكان ضلمة: الأوتوماتيك أحسن' : x.why === 'refused' ? 'الجهاز رفض' : 'بيستنى الماتش'],
      ['زمن التعريض', (e => e ? `${n(+e.ms.toFixed(1))} مللي (${e.tag === 'asked' ? 'المطلوب' : e.tag.startsWith('open') ? 'لقطة وقت الفتح' : 'لقطة بعد أول طلب'}${e.tag === 'asked' ? '' : `، من ${n(e.tag.split(' ')[1])}`})` : 'الجهاز مابيقولش')(this.expLine())], ['الرجوع', this.fell === 'stuck' ? `الكبير اتفتح من غير فريمات، فرجعنا ${n('1280×720')} على 30` : this.fell ? `الجهاز رفض ${n(this.fell)}` : 'مفيش'],
      ['حدّة العرض', k ? `${n(k.toFixed(2))} بكسل كاميرا لكل بكسل شاشة، جودة ${b.dataset.q ?? 2}` : '—']);
    R.push(['الإضاءة', L ? `متوسط ${L.mean} من 255، النص ${L.mid}، المحروق ${Math.round(L.burn * 100)}%` : '—'], ['الحكم', L ? sayOf(L.k) || 'النور كويس' : '—'], ['المفاتيح', Object.entries(CAM2).filter(e => e[1]).map(e => e[0]).join('، ') || 'كلها مقفولة']);
    return R;
  }
  // سطر واحد لـ«انسخ النتيجة» (لوحة التجربة)، من غير أي صورة: أرقام بس
  read() {
    const v = this.v, s = this.t?.getSettings?.() || {}, a = this.applied || {}, x = this.x, e = this.expLine(), L = this.light, f = v => v == null ? '-' : v, T = this.qt.reduce((p, c) => p + c, 0), g = Gov.last?.log.slice(this.gov0 || 0) || [];
    return `cam ${v.videoWidth}x${v.videoHeight}@${s.frameRate ? +s.frameRate.toFixed(0) : '-'} asked ${a.W ? `${a.W}x${a.H}@${a.fps}` : '-'} fell ${this.fell || '-'} q${document.body.dataset.q ?? 2} draw ${this.fps ? Math.round(this.fps) : '-'} camfps ${this.cfps ? Math.round(this.cfps) : '-'}/min ${this.cmin != null ? Math.round(this.cmin) : '-'} exp ${e ? `${+e.ms.toFixed(1)}ms(${e.tag})` : '-'} iso ${f(e?.iso)} qt ${T ? this.qt.map((c, i) => `${i}:${Math.round(c / T * 100)}`).reverse().join('/') : '-'} gov ${g.map(l => `${l.from}>${l.to}${l.why}`).join(',') || '-'} expo ${x.on ? 'on' : x.why || (CAM2.expo ? 'wait' : 'off')} wb ${a.lock === 'none' ? 'none(no-manual)' : f(a.lock)}${this.wear ? '/wear' : ''} ev ${f(a.ev)} light ${L ? L.mean : '-'} keys ${Object.entries(CAM2).filter(e => e[1]).map(e => e[0]).join('+') || 'none'}`;
  }
  draw() { const rows = this.box?.querySelector('.rows'); if (!rows) return; rows.replaceChildren(...this.rows().map(([k, v]) => { const d = document.createElement('div'); d.style.cssText = 'display:flex;gap:10px;justify-content:space-between;border-bottom:1px solid #ffffff1f;padding:3px 0'; const a = document.createElement('span'), b = document.createElement('b'); a.textContent = k; b.textContent = v; b.style.cssText = 'font-weight:600;text-align:left;direction:rtl'; d.append(a, b); return d; })); }
}
