// اختبار الحدّة (مراجعة تصميم الكاميرا، بند 3د): 5 ث والموبايل ثابت + 15 ث لف، وسطر أرقام واحد يتضاف لنص «انسخ النتيجة» في لوحة التجربة.
// ليه: بلور التعريض مابيتقريش من أي API صادق (iOS مفيش، وChrome لقطة قديمة)، فالمقياس هو البكسلات نفسها: قصّة 128×128 من نص الـ<video> بالدقة الأصلية
// (مش من كانفاس اللعبة)، luma، وتباين Laplacian ÷ متوسط² (مطبّع للسطوع)، وعلى نفس القصّة متصغّرة ×2، ومتقسّم على سرعة لف الموبايل.
// بيتحمّل بـimport() عند الطلب بس (زرار في اللوحة)، ومن غير أي import: مايدخلش أول فتحة الصفحة ولا محتاج import-map.
// خصوصية: أرقام بس. القصّة بتتقري في بافر واحد بيتصفّر بعد كل كادر، والكانفاس بيتمسح بعد كل كادر وبيتصغّر لـ1×1 في الآخر. مفيش console ولا localStorage ولا شبكة.
// أداء: كانفاس واحد willReadFrequently، ومصفوفات typed جاهزة: Meter.frame مابيخصّصش حاجة (اتقاس في tests/sharptest.mjs). التخصيص الوحيد لكل كادر هو ImageData
// اللي getImageData بترجّعه (64 كيلو، مفروض من المتصفح)، وبنصفّره قبل ما نسيبه.
//   runSharpTest(ctx, opt?) ← Promise<نتيجة> ومعاها .stop(). ctx = { cam: { v: <video> }, mo?: Motion } (mo اختياري: لفّة deviceorientation لو devicemotion مش واصل)
//   النتيجة: { frames, fps, fpsMin, grain, bri, all, allH, bins[4]: { n, v, h, r }, phase[2], src: 'gyro'|'ori'|null, path: 'rvfc'|'raf', cut, ms, cost, line }
export const N = 128, EDGES = [3, 15, 45], STILL_MS = 5000, TOTAL_MS = 20000, LAG = 70, MAXF = 4096, MIN_N = 8;
// سطر التعليمات لإسلام (جنب الزرار في اللوحة، وتحت التعليمة وقت الاختبار)
export const HOWTO = 'في نور ثابت، ولف على مشهد تفاصيله متشابهة (حيطة عليها حاجات أو مكتبة). قارن بالنسب × على نفس المكان، مش بالأرقام المطلقة';
const WR = .299, WG = .587, WB = .114, DEG = 180 / Math.PI;

// ---------- pure ----------
// luma (Rec.601 على القيم المشفّرة sRGB زي ما الكاميرا بتطلّعها، من غير تحويل خطّي) من RGBA لـFloat32Array
export function luma(px, out, n = out.length) { for (let i = 0, j = 0; i < n; i++, j += 4) out[i] = WR * px[j] + WG * px[j + 1] + WB * px[j + 2]; return out; }
export function meanOf(L, n = L.length) { let s = 0; for (let i = 0; i < n; i++) s += L[i]; return n ? s / n : 0; }
// تباين Laplacian (4 جيران) على الجوه ÷ متوسط الـluma²، ومتوسط الـluma نفسه، مكتوبين في out[k] وbri[k] (من غير رقم راجع: رقم double راجع من دالة مش inline بيتخصّص في الـheap).
// سطح ساده = 0، وأسود (متوسط < 0.5 من 255) = 0 بدل ما يطلع رقم مالوش معنى
export function lapTo(L, w, h, out, k, bri) {
  const n = w * h; let m = 0; for (let i = 0; i < n; i++) m += L[i]; m = n ? m / n : 0; if (bri) bri[k] = m;
  if (!(m >= .5) || w < 3 || h < 3) { out[k] = 0; return; }
  let a = 0, b = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) { const l = 4 * L[i] - L[i - 1] - L[i + 1] - L[i - w] - L[i + w]; a += l; b += l * l; }
  const c = (w - 2) * (h - 2), mu = a / c, v = b / c - mu * mu; out[k] = v > 0 ? v / (m * m) : 0;
}
const ONE = new Float64Array(1);
export function lapVar(L, w, h) { lapTo(L, w, h, ONE, 0); return ONE[0]; }
// تصغير ×2 (متوسط 2×2) لـout بمقاس (w>>1)×(h>>1)
export function halve(L, w, h, out) {
  const w2 = w >> 1, h2 = h >> 1;
  for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const i = 2 * y * w + 2 * x; out[y * w2 + x] = (L[i] + L[i + 1] + L[i + w] + L[i + w + 1]) * .25; }
  return out;
}
// σ الحبيبات من كادرين ورا بعض والموبايل ثابت: انحراف الفرق المعياري ÷ √2 (الفرق فيه ضوضاء الاتنين). تغيّر السطوع كله بيتشال مع المتوسط
export function sigmaTo(a, b, n, out, k) { let s = 0, s2 = 0; for (let i = 0; i < n; i++) { const d = a[i] - b[i]; s += d; s2 += d * d; } const mu = s / n, v = s2 / n - mu * mu; out[k] = v > 0 ? Math.sqrt(v / 2) : 0; }
export function noiseSigma(a, b, n = a.length) { sigmaTo(a, b, n, ONE, 0); return ONE[0]; }
const same = (a, b, n) => { for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false; return true; };
// خانة سرعة اللف (°/ث): 0 = أقل من 3، 1 = 3..15، 2 = 15..45، 3 = 45 وأكتر، -1 = مفيش رقم
export function binOf(d) { if (typeof d !== 'number' || !(d >= 0)) return -1; return d < EDGES[0] ? 0 : d < EDGES[1] ? 1 : d < EDGES[2] ? 2 : 3; }
// الزاوية بين كواترنيونين (راديان)، q و-q نفس الاتجاه
export function quatAngle(a, b) { const d = Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w); return 2 * Math.acos(Math.min(1, d)); }
// سرعة اللف من تاريخ Motion.log ({ t, q }) حوالين وقت tc (°/ث)، أو null لو التاريخ قديم أو قصير
export function logSpeed(log, tc, span = 25) {
  const n = log?.length || 0; if (n < 2 || tc - log[n - 1].t > 150) return null;
  let a = log[0], b = log[n - 1];
  for (let i = n - 1; i >= 0; i--) if (log[i].t <= tc - span) { a = log[i]; break; }
  for (let i = 0; i < n; i++) if (log[i].t >= tc + span) { b = log[i]; break; }
  const dt = b.t - a.t; return dt >= 10 ? quatAngle(a.q, b.q) * DEG / (dt / 1000) : null;
}
const sig3 = v => v == null || !isFinite(v) ? null : +(+v).toPrecision(3);

// ---------- العدّاد ----------
export class Meter {
  constructor(max = MAXF) {
    this.max = max; this.cur = new Float32Array(N * N); this.prev = new Float32Array(N * N); this.hb = new Float32Array(N * N / 4);
    this.full = new Float32Array(max); this.half = new Float32Array(max); this.bri = new Float32Array(max); this.t = new Float64Array(max);
    this.bin = new Int8Array(max); this.ph = new Uint8Array(max); this.gr = new Float32Array(max); this.gr2 = new Float32Array(max); this.tmp = new Float32Array(max); this.win = new Uint16Array(64);
    this.size(N, N); this.reset();
  }
  size(w, h) { this.w = Math.min(N, w); this.h = Math.min(N, h); this.n = this.w * this.h; return this; }
  reset() { this.k = 0; this.g = 0; this.g2 = 0; this.has = false; this.dups = 0; this.over = 0; this.pb = -1; this.pp = 0; }
  // كادر واحد: px = RGBA بمقاس القصّة، t = وقته (مللي)، deg = سرعة اللف أو null، phase 1 = الثبات و2 = اللف، dup = افحص التكرار (مسار rAF).
  // بيرجّع 1 لو اتحسب، 0 لو مكرر أو العدّاد اتملى. مفيش أي تخصيص هنا
  frame(px, t, deg, phase, dup = false) {
    const n = this.n, w = this.w, h = this.h; luma(px, this.cur, n);
    if (dup && this.has && same(this.cur, this.prev, n)) { this.dups++; return 0; }
    if (this.k >= this.max) { this.over++; return 0; }
    const k = this.k++, b = binOf(deg), cur = this.cur;
    lapTo(cur, w, h, this.full, k, this.bri); halve(cur, w, h, this.hb); lapTo(this.hb, w >> 1, h >> 1, this.half, k, null);
    this.t[k] = t; this.bin[k] = b; this.ph[k] = phase;
    // σ: كادرين ورا بعض في مرحلة الثبات والجيرو بيقول < 3°/ث للاتنين. من غير جيرو (الاتنين -1) بتتحسب لوحدها كحد أعلى: أي حركة صغيرة في الإيد بتتحسب حبيبات
    if (this.has && phase === 1 && this.pp === 1) { if (b === 0 && this.pb === 0) sigmaTo(cur, this.prev, n, this.gr, this.g++); else if (b === -1 && this.pb === -1) sigmaTo(cur, this.prev, n, this.gr2, this.g2++); }
    this.cur = this.prev; this.prev = cur; this.has = true; this.pb = b; this.pp = phase; return 1;
  }
  // الوسيط (مش المتوسط: صيد الفوكس وكادر غريب مايسحبوش الرقم) للكادرات اللي الشرط بيقبلها
  med(src, ok) { let m = 0; for (let i = 0; i < this.k; i++) if (ok(i)) this.tmp[m++] = src[i]; if (!m) return { n: 0, v: null }; const s = this.tmp.subarray(0, m).sort(); return { n: m, v: m & 1 ? s[m >> 1] : (s[m / 2 - 1] + s[m / 2]) / 2 }; }
  summary({ w = 0, h = 0, ms = 0, src = null, path = '', time = null, cut = null, cost = null } = {}) {
    const k = this.k, t = this.t, B = [];
    for (let b = 0; b < 4; b++) { const f = this.med(this.full, i => this.bin[i] === b), hh = this.med(this.half, i => this.bin[i] === b); B.push({ n: f.n, v: sig3(f.v), h: sig3(hh.v), r: null }); }
    for (const x of B) x.r = B[0].v > 0 && x.v != null ? +(x.v / B[0].v).toFixed(3) : null;
    const P = [1, 2].map(p => { const f = this.med(this.full, i => this.ph[i] === p), hh = this.med(this.half, i => this.ph[i] === p); return { n: f.n, v: sig3(f.v), h: sig3(hh.v) }; });
    P[1].r = P[0].v > 0 && P[1].v != null ? +(P[1].v / P[0].v).toFixed(3) : null;
    const all = this.med(this.full, () => true), allH = this.med(this.half, () => true), bri = this.med(this.bri, () => true);
    const gm = (a, c) => { const s = a.subarray(0, c).sort(); return +(c & 1 ? s[c >> 1] : (s[c / 2 - 1] + s[c / 2]) / 2).toFixed(2); };
    const grainMax = !this.g && this.g2 > 0, g = this.g ? gm(this.gr, this.g) : grainMax ? gm(this.gr2, this.g2) : null;
    const span = k > 1 ? t[k - 1] - t[0] : 0, dur = ms > 0 ? ms : span, fps = dur > 0 ? +(k * 1000 / dur).toFixed(1) : 0;
    let fpsMin = null; const nw = Math.min(this.win.length, Math.floor(span / 1000));
    if (nw > 0) { this.win.fill(0); for (let i = 0; i < k; i++) { const j = Math.floor((t[i] - t[0]) / 1000); if (j < nw) this.win[j]++; } fpsMin = this.win[0]; for (let j = 1; j < nw; j++) fpsMin = Math.min(fpsMin, this.win[j]); }
    return { v: 1, w, h, ms: Math.round(ms), src, path, time, cut, frames: k, dups: this.dups, fps, fpsMin, grain: g, grainMax, bri: bri.v == null ? null : Math.round(bri.v), all: sig3(all.v), allH: sig3(allH.v), bins: B, phase: P, cost };
  }
  wipe() { for (const a of this._bufs()) a.fill(0); this.reset(); }
  _bufs() { return [this.cur, this.prev, this.hb, this.full, this.half, this.bri, this.t, this.bin, this.ph, this.gr, this.gr2, this.tmp, this.win]; }
}

// ---------- السطر ----------
const CUT = { hidden: 'الصفحة استخبت', stop: 'اتوقّف بإيدك', cam: 'الكاميرا اتقفلت أو اتغيّرت', read: 'المتصفح منع قراية الكادر' };
const f = x => x == null ? '-' : String(x), x2 = r => r == null ? '' : ` ×${+r.toFixed(2)}`;
export function lineOf(r) {
  if (r.err) return `الحدّة: ${r.err === 'no-camera' ? 'الكاميرا مش شغّالة' : r.err === 'error' ? 'الاختبار وقع' : 'مش متاح على المتصفح ده'}`;
  const P = [], B = r.bins || [], few = b => b.n < MIN_N ? ` [${b.n}]` : '';
  if (r.src) {
    const s = B[0]; P.push(`الحدّة: ثابت ${s.n >= MIN_N ? f(s.v) : '-'} (نص دقة ${s.n >= MIN_N ? f(s.h) : '-'})${few(s)}`);
    ['3..15°/ث', '15..45', '>45'].forEach((name, i) => { const b = B[i + 1]; P.push(b.n >= MIN_N ? `${name} ${f(b.v)}${x2(b.r)}` : `${name} -${few(b)}`); });
    P.push(`خانات ${B.map(b => b.n).join('/')}`);
  } else {
    const [a, b] = r.phase || [{}, {}]; P.push(`الحدّة: من غير جيرو`, `الكل ${f(r.all)} (نص دقة ${f(r.allH)})`, `وقت الثبات ${f(a.v)}`, `وقت اللف ${f(b.v)}${x2(b.r)}`);
  }
  P.push(r.grainMax ? `حبيبات σ ≤ ${f(r.grain)} (من غير جيرو)` : `حبيبات σ ${f(r.grain)}`, `نور ${f(r.bri)}`, `كاميرا ${r.w}×${r.h} ${f(r.fps)} فريم/ث (أقل ${f(r.fpsMin)})`, `كادرات ${r.frames} مكرر ${r.dups ?? 0}`);
  // المسار/السرعة/مصدر الوقت: cap = captureTime من المتصفح، lag70 = وقت العرض ناقص 70 مللي (تخمين: على لف رايح جاي ممكن يحط الكادر في خانة غلط)، mix = الاتنين
  P.push(`${r.path || '-'}${r.src ? '/' + r.src : ''}${r.time ? '/' + r.time : ''}${r.cost ? ` كلفة ${r.cost} مللي` : ''}`);
  if (r.cut) P.push(`اتقطع: ${CUT[r.cut] || r.cut} بعد ${Math.round(r.ms / 1000)} ث`);
  return P.join(' | ');
}

// ---------- التشغيل ----------
const TXT = ['ثبّت الموبايل على حاجة فيها تفاصيل', 'لف يمين وشمال براحتك وبسرعات مختلفة'];
// opt (للاختبار): now, raf, caf, setTimeout, clearTimeout, win, doc, canvas() ، و still/total بالمللي
let live = null;   // تشغيلة واحدة بس في المرة: النداء التاني وهي شغّالة بيرجّع نفس الـpromise
export function runSharpTest(ctx, opt = {}) {
  if (live) return live;
  const G = globalThis, now = opt.now || (() => performance.now()), raf = opt.raf || (fn => G.requestAnimationFrame(fn)), caf = opt.caf || (i => G.cancelAnimationFrame(i));
  const sto = opt.setTimeout || ((fn, ms) => G.setTimeout(fn, ms)), cto = opt.clearTimeout || (i => G.clearTimeout(i)), win = opt.win || G, doc = opt.doc || G.document;
  const STILL = opt.still ?? STILL_MS, TOTAL = opt.total ?? TOTAL_MS, v = ctx?.cam?.v || opt.video, vw = v?.videoWidth | 0, vh = v?.videoHeight | 0;
  let stop = null;
  const p = new Promise(res => {
    const fail = err => { const r = { v: 1, err, frames: 0 }; r.line = lineOf(r); res(r); };
    if (!vw || !vh) return fail('no-camera');
    try { setup(res, fail); } catch { try { stop?.('error'); } catch { } fail('error'); }   // أي رمية في التجهيز: نضّف اللي اتعمل، والـpromise بيخلص بنتيجة فشل (مش رفض)
  });
  function setup(res, fail) {
    stop = end;   // end متعرّفة تحت (hoisting)، فلو حاجة رمت في النص النضافة بتلاقيها
    const cw = Math.min(N, vw), ch = Math.min(N, vh), sx = (vw - cw) >> 1, sy = (vh - ch) >> 1;
    let cv = null, c2 = null; try { cv = opt.canvas ? opt.canvas() : doc.createElement('canvas'); cv.width = cw; cv.height = ch; c2 = cv.getContext('2d', { willReadFrequently: true, alpha: false }); } catch { }
    if (!c2) return fail('no-canvas');
    const m = new Meter().size(cw, ch), cost = new Float32Array(MAXF), src = v.srcObject; let vf = typeof v.requestVideoFrameCallback === 'function', fell = false;
    const GT = new Float64Array(256), GW = new Float32Array(256); let gi = 0, gn = 0, nc = 0, ncap = 0, nlag = 0, done = false, vid = 0, rid = 0, tid = 0, shownSec = -1;
    const t0 = now(), offs = [];
    const listen = (tgt, name, fn) => { if (!tgt?.addEventListener) return; tgt.addEventListener(name, fn); offs.push(() => tgt.removeEventListener(name, fn)); };
    // الجيرو: rotationRate من devicemotion (°/ث). مابنطلبش إذن هنا: لو اللعبة خدت إذن الحركة (Motion.ask) الحدث بيوصل، وإلا بنرجع للفّة Motion.log، وإلا «من غير جيرو»
    const onMotion = e => { const r = e?.rotationRate; if (!r || (r.alpha == null && r.beta == null && r.gamma == null)) return; GT[gi] = now(); GW[gi] = Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0); gi = (gi + 1) & 255; gn++; };
    const gyroAt = tc => { let s = 0, c = 0, best = -1, bd = 120; for (let i = 0, L = Math.min(gn, 256); i < L; i++) { const d = Math.abs(GT[i] - tc); if (d <= 34) { s += GW[i]; c++; } else if (d < bd) { bd = d; best = i; } } return c ? s / c : best >= 0 ? GW[best] : null; };
    const speedAt = tc => gn ? gyroAt(tc) : ctx?.mo?.on ? logSpeed(ctx.mo.log, tc) : null;
    let used = null;
    // كادر: قصّة من نص الفيديو بالدقة الأصلية ← luma ← القياس، وبعدها البافر والكانفاس بيتصفّروا
    const grab = (tc, dup, cap) => {
      if (v.readyState < 2) return;
      const a = now(); let d = null, ok = 0, deg = null;
      try { c2.drawImage(v, sx, sy, cw, ch, 0, 0, cw, ch); d = c2.getImageData(0, 0, cw, ch).data; const el = now() - t0; deg = speedAt(tc); ok = m.frame(d, now(), deg, el < STILL ? 1 : 2, dup); }
      catch { return end('read'); }
      finally { d?.fill(0); try { c2.clearRect(0, 0, cw, ch); } catch { } }
      if (ok) { if (deg != null && !used) used = gn ? 'gyro' : 'ori'; if (cap) ncap++; else nlag++; if (nc < MAXF) cost[nc++] = now() - a; }
    };
    // التعليمة على الشاشة: صندوق صغير فوق، الضغط عليه مايضربش، وفيه «وقّف»
    const box = doc.createElement('div'), title = doc.createElement('b'), msg = doc.createElement('div'), btn = doc.createElement('button');
    box.setAttribute('role', 'status'); box.setAttribute('dir', 'rtl');
    box.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:99999;max-width:86vw;padding:10px 16px;border-radius:14px;background:rgba(0,0,0,.72);color:#fff;font:600 16px/1.5 system-ui,sans-serif;text-align:center;pointer-events:auto';
    btn.style.cssText = 'margin-top:6px;padding:4px 14px;border-radius:10px;border:1px solid rgba(255,255,255,.5);background:transparent;color:#fff;font:inherit'; btn.type = 'button';
    const how = doc.createElement('small'); how.style.cssText = 'display:block;font-weight:400;font-size:12px;opacity:.8'; how.textContent = HOWTO;
    title.textContent = 'اختبار الحدّة'; btn.textContent = 'وقّف'; box.append(title, msg, how, btn); doc.body.append(box);
    for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'click']) listen(box, ev, e => e?.stopPropagation?.());
    listen(btn, 'click', () => end('stop'));
    const ui = el => { const ph = el < STILL ? 0 : 1, left = Math.ceil(((ph ? TOTAL : STILL) - el) / 1000); if (left * 2 + ph === shownSec) return; shownSec = left * 2 + ph; msg.textContent = `${TXT[ph]} · ${left}`; };
    // كل طرق الوقوف بتعدّي هنا، و res بيتنده دايمًا (حتى لو التنضيف أو الحساب رمى)، فالحارس live مابيمسكش promise معلّق
    function end(cut) {
      if (done) return; done = true; let r = null;
      try { if (vid) v.cancelVideoFrameCallback?.(vid); vid = 0; if (rid) caf(rid); rid = 0; if (tid) cto(tid); tid = 0; } catch { }
      try { for (const off of offs.splice(0)) off(); } catch { }
      try { box.remove(); } catch { }
      try { c2.clearRect(0, 0, cw, ch); cv.width = cv.height = 1; } catch { }
      try {
        if (cut !== 'error') { const ms = now() - t0, cs = cost.subarray(0, nc).sort(); r = m.summary({ w: vw, h: vh, ms, src: used, path: vf ? 'rvfc' : fell ? 'rvfc0/raf' : 'raf', time: ncap && nlag ? 'mix' : ncap ? 'cap' : nlag ? 'lag70' : null, cut, cost: nc ? +cs[nc >> 1].toFixed(1) : null }); }
      } catch { } finally {
        try { m.wipe(); cost.fill(0); GT.fill(0); GW.fill(0); } catch { }
        if (!r) r = { v: 1, err: 'error', frames: 0, cut };
        r.line = lineOf(r); res(r);
      }
    }
    const alive = () => { if (v.srcObject !== src) { end('cam'); return false; } return true; };
    // rVFC: كادر جديد بس. captureTime لو المتصفح بيدّيه (وقت التصوير الحقيقي)، وإلا وقت العرض ناقص LAG (تأخير الكاميرا عن الحساس زي motion.js)
    const onVF = (tn, meta) => { vid = 0; if (done || !alive()) return; const ct = meta?.captureTime, cap = Number.isFinite(ct) && ct > 0, tc = cap ? ct : (meta?.presentationTime || tn || now()) - LAG; grab(tc, false, cap); if (!done) vid = v.requestVideoFrameCallback(onVF); };
    // rAF: الساعة والتعليمة، ومن غير rVFC (Safari قبل 15.4) القراية هنا مع كشف الكادر المكرر (نفس البكسلات بالظبط = نفس الكادر: الكاميرا الحقيقية دايمًا فيها حبيبات).
    // ولو rVFC موجود بس ماجابش ولا كادر في 1.5 ث (متصفح مابينادهوش على كاميرا): بنقلب على rAF والمسار بيتكتب rvfc0/raf
    const onRAF = () => {
      rid = 0; if (done || !alive()) return; const el = now() - t0; if (el >= TOTAL) return end(null);
      if (vf && !m.k && el > 1500) { v.cancelVideoFrameCallback?.(vid); vid = 0; vf = false; fell = true; }
      if (!vf) grab(now() - LAG, true, false); if (done) return; ui(el); rid = raf(onRAF); };
    listen(doc, 'visibilitychange', () => { if (doc.visibilityState === 'hidden') end('hidden'); });
    listen(win, 'pagehide', () => end('hidden')); listen(win, 'devicemotion', onMotion);
    tid = sto(() => { tid = 0; end(null); }, TOTAL + 1500);   // لو rAF وقف من غير ما الصفحة تستخبى
    ui(0); if (vf) vid = v.requestVideoFrameCallback(onVF); rid = raf(onRAF);
  }
  p.stop = () => { try { stop?.('stop'); } catch { } };
  live = p; const clear = () => { if (live === p) live = null; }; p.then(clear, clear);
  return p;
}
