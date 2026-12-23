// صفحة زمن الموديلات (models.html): بتقيس على الموبايل نفسه كام ms بياخد كل موديل من موديلات «الحكم بالبكسل» (HIT_PLAN 3.1)، عشان نعرف المستوى: كامل ولا خفيف ولا قديم.
// الصورة: من الكاميرا الخلفية لو سمحت، أو صورة مرسومة. بتتحط في worker وتتمسح بعد القياس، ومفيش شبكة (CSP connect-src 'self' بس). النتيجة كارت نص بيتنسخ.
// جدول الحالة محفوظ في localStorage قبل كل خطوة: لو الصفحة اتقفلت من الذاكرة، المرة اللي بعدها تقول وقفت فين.
import { VERSION } from '../ui/version.js';

const $ = id => document.getElementById(id), show = (id, on = true) => { $(id).hidden = !on; }, wait = ms => new Promise(r => setTimeout(r, ms));
const Q = new URLSearchParams(location.search), QUICK = Q.has('quick'), N = QUICK ? 5 : 30, WARM = QUICK ? 2 : 5, HEAT = QUICK ? [20, 5] : [300, 30], LIMIT = 150, KEY = 'dn-models';
const NAMES = { det: 'الكاشف efficientdet_lite0', sel: 'selfie_segmenter', mul: 'selfie_multiclass_256x256', pose: 'pose_landmarker_lite (هيكل اللعبة)' }, ORDER = ['det', 'sel', 'mul', 'pose'];
const pct = (a, q) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)]; }, n0 = v => Number.isFinite(v) ? Math.round(v) : '؟';

// ---------- الحالة المحفوظة ----------
let db = { done: null, at: '', heat: null, running: false }; try { db = { ...db, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { } };
const at = what => { db.at = what; db.running = true; keep(); $('now').textContent = what; };
const done = () => { db.running = false; db.at = ''; keep(); };

function browser(u = navigator.userAgent) {
  const V = (re, name) => { const m = re.exec(u); return m && `${name} ${m[1]}`; };
  return V(/SamsungBrowser\/([\d.]+)/, 'Samsung Internet') || V(/FxiOS\/([\d.]+)/, 'Firefox آيفون') || V(/CriOS\/([\d.]+)/, 'Chrome آيفون') || V(/EdgA?\/([\d.]+)/, 'Edge') || V(/Firefox\/([\d.]+)/, 'Firefox') || V(/Chrome\/([\d.]+)/, 'Chrome') || V(/Version\/([\d.]+).*Safari/, 'Safari') || 'متصفح مش معروف';
}
const me = { phone: '', os: '' }; { const u = navigator.userAgent, ios = /(iPhone|iPad).*? OS ([\d_]+)/.exec(u), a = /Android ([\d.]+)(?:; ([^;)]+))?/.exec(u); me.phone = ios ? ios[1] : a?.[2] && a[2] !== 'K' ? a[2] : ''; me.os = ios ? 'iOS ' + ios[2].replace(/_/g, '.') : a ? 'Android ' + a[1] : /Mac OS X/.test(u) ? 'macOS' : ''; }
const about = navigator.userAgentData?.getHighEntropyValues?.(['model']).then(h => { if (h.model) me.phone = h.model; }).catch(() => { });

// ---------- الصورة ----------
function drawn() { // صورة مرسومة 1280×720: غرفة وشخص واقف بملابس وإيد ماسكة موبايل، وتشويش خفيف
  const c = new OffscreenCanvas(1280, 720), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 720); g.addColorStop(0, '#9fb2c4'); g.addColorStop(1, '#6d7a86'); x.fillStyle = g; x.fillRect(0, 0, 1280, 720);
  x.fillStyle = '#7b6a58'; x.fillRect(0, 560, 1280, 160); x.fillStyle = '#58667a'; x.fillRect(120, 380, 260, 200); x.fillStyle = '#8a5f3f'; x.fillRect(900, 400, 240, 170);
  x.fillStyle = '#2d3a55'; x.fillRect(560, 250, 160, 230); x.fillStyle = '#2b2b30'; x.fillRect(570, 470, 60, 170); x.fillRect(650, 470, 60, 170); // جذع ورجلين
  x.fillStyle = '#d9a984'; x.beginPath(); x.ellipse(640, 195, 42, 52, 0, 0, 7); x.fill(); x.fillStyle = '#2a1d14'; x.beginPath(); x.ellipse(640, 160, 44, 28, 0, Math.PI, 0); x.fill();
  x.strokeStyle = '#2d3a55'; x.lineWidth = 36; x.lineCap = 'round'; x.beginPath(); x.moveTo(570, 270); x.lineTo(520, 380); x.lineTo(600, 330); x.moveTo(710, 270); x.lineTo(760, 390); x.stroke(); x.fillStyle = '#111'; x.fillRect(590, 300, 26, 46);
  const d = x.getImageData(0, 0, 1280, 720), v = d.data; for (let i = 0; i < v.length; i += 4) { const k = (Math.random() - .5) * 14; v[i] += k; v[i + 1] += k; v[i + 2] += k; } x.putImageData(d, 0, 0); return c;
}
async function frame() { // { bmp, from }
  let s; try {
    s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); const v = $('cam'); v.srcObject = s; await v.play().catch(() => { }); for (let i = 0; i < 40 && !v.videoWidth; i++) await wait(100); await wait(600);
    const back = s.getVideoTracks()[0].getSettings?.().facingMode === 'environment', w = v.videoWidth, h = v.videoHeight; if (!w) throw new Error('no frame');
    const c = new OffscreenCanvas(1280, 720), x = c.getContext('2d'), k = Math.max(1280 / w, 720 / h); x.drawImage(v, (1280 - w * k) / 2, (720 - h * k) / 2, w * k, h * k);
    return { c, from: back ? `الكاميرا الخلفية (${w}×${h})` : `كاميرا (مش مؤكد إنها الخلفية) (${w}×${h})` };
  } catch (e) { return { c: drawn(), from: `صورة مرسومة من غير كاميرا (${e.name || 'مفيش كاميرا'})` }; }
  finally { s?.getTracks().forEach(t => t.stop()); $('cam').srcObject = null; } // الكاميرا بتتقفل حتى لو مفيش صورة طلعت
}

// ---------- worker ----------
class W {
  constructor(label) { this.label = label; this.id = 0; this.cb = new Map(); this.w = new Worker(new URL('./models-worker.js?v=' + VERSION, import.meta.url)); this.w.onmessage = ({ data: m }) => { if (m.t === 'at') return at(`${this.label}: ${m.what}`); const f = this.cb.get(m.id); if (!f) return; this.cb.delete(m.id); m.t === 'err' ? f[1](new Error(`${m.at}: ${m.msg}`)) : f[0](m); }; this.w.onerror = e => { for (const f of this.cb.values()) f[1](new Error(e.message || 'worker error')); this.cb.clear(); }; }
  send(m, tr) { return new Promise((ok, no) => { const id = ++this.id; this.cb.set(id, [ok, no]); this.w.postMessage({ ...m, id }, tr || []); }); }
  async frame(c) { const bmp = await createImageBitmap(c); await this.send({ t: 'frame', bmp }, [bmp]); }
  stop() { this.w.terminate(); }
}
const stats = a => ({ p50: pct(a, .5), p95: pct(a, .95), max: Math.max(...a), n: a.length });

// ---------- القياس ----------
async function singles(w, R, delegate) { // كل موديل لوحده: تحميل ثم n كشف
  let box = null;
  for (const name of ORDER) {
    at(`${delegate}: ${NAMES[name]}`); const r = (R.single[name] ||= {})[delegate] = {};
    try {
      const L = await w.send({ t: 'load', models: { [name]: delegate } }); if (L.times[name] == null) { r.err = L.got[name]; continue; } r.load = L.times[name];
      const o = await w.send({ t: 'one', name, n: N, warm: WARM, box }); r.total = stats(o.rows.map(x => x.ms)); r.run = stats(o.rows.map(x => x.run)).p50; r.read = stats(o.rows.map(x => x.read)).p50; r.found = o.found; r.masks = o.masks;
      if (name === 'det') { box = o.box; R.box = !!box; }
    } catch (e) { r.err = e.message; }
  }
}
function bestDelegate(R, name) { const s = R.single[name] || {}, ok = ['GPU', 'CPU'].filter(d => s[d]?.total); return ok.sort((a, b) => s[a].total.p50 - s[b].total.p50)[0] || null; }

async function chain1(w, R, best) {
  at('السلسلة في worker واحد'); const models = {}; for (const n of ORDER) models[n] = best[n];
  await w.send({ t: 'close' }); const L = await w.send({ t: 'load', models }); R.chain1 = { load: Object.values(L.times).reduce((s, v) => s + (v || 0), 0), got: L.got };
  const tot = [], parts = Object.fromEntries(ORDER.map(n => [n, []])); let fallback = 0;
  for (let i = 0; i < WARM + N; i++) {
    const t = performance.now(), r = await w.send({ t: 'chain', steps: ORDER }), ms = performance.now() - t; if (i < WARM) continue; tot.push(ms); for (const n of ORDER) parts[n].push(r.parts[n]); if (r.fallback) fallback++;
    if (i % 5 === 0) at(`السلسلة في worker واحد: ${i + 1}/${WARM + N}`);
  }
  const light = tot.map((_, i) => parts.det[i] + parts.sel[i] + parts.pose[i]);
  R.chain1.total = stats(tot); R.chain1.light = stats(light); R.chain1.parts = Object.fromEntries(ORDER.map(n => [n, pct(parts[n], .5)])); R.chain1.fallback = fallback;
}
async function chain2(A, B, R, best) {
  at('السلسلة في اتنين worker'); await A.send({ t: 'close' }); await B.send({ t: 'close' });
  const la = await A.send({ t: 'load', models: { det: best.det, pose: best.pose } }), lb = await B.send({ t: 'load', models: { sel: best.sel, mul: best.mul } });
  R.chain2 = { load: [...Object.values(la.times), ...Object.values(lb.times)].reduce((s, v) => s + (v || 0), 0) }; const tot = [];
  for (let i = 0; i < WARM + N; i++) {
    const t = performance.now(), d = await A.send({ t: 'chain', steps: ['det'] }); await Promise.all([A.send({ t: 'chain', steps: ['pose'], box: d.box }), B.send({ t: 'chain', steps: ['sel', 'mul'], box: d.box })]); const ms = performance.now() - t;
    if (i >= WARM) tot.push(ms); if (i % 5 === 0) at(`السلسلة في اتنين worker: ${i + 1}/${WARM + N}`);
  }
  R.chain2.total = stats(tot);
}
function level(R) {
  const miss = ORDER.filter(n => !bestDelegate(R, n)); if (miss.includes('det') || miss.includes('pose') || !R.chain1?.total) return { name: 'قديم', why: miss.length ? `${miss.map(n => NAMES[n]).join('، ')} ماشتغلش` : 'السلسلة ماخلصتش' };
  const full = Math.min(R.chain1.total.p95, R.chain2?.total?.p95 ?? 1e9), light = R.chain1.light.p95;
  if (!miss.length && full <= LIMIT) return { name: 'كامل', why: `السلسلة كلها p95 ${n0(full)}ms (الحد ${LIMIT})` };
  if (!miss.includes('sel') && light <= LIMIT) return { name: 'خفيف', why: `السلسلة كاملة p95 ${n0(full)}ms فوق الحد ${LIMIT}، والخفيفة (كاشف + selfie_segmenter + هيكل) p95 ${n0(light)}ms جوه الحد` };
  return { name: 'قديم', why: `حتى الخفيفة p95 ${n0(light)}ms فوق الحد ${LIMIT}` };
}

// ---------- الكارت ----------
const ms = s => s ? `p50 ${n0(s.p50)} · p95 ${n0(s.p95)} · أقصى ${n0(s.max)}` : '؟';
function text() {
  const L = [`قياس زمن الموديلات · ضرب نار ${VERSION}${QUICK ? ' (قياس سريع للتجربة)' : ''}`, `الموبايل: ${me.phone || 'المتصفح مابيقولش'} · ${me.os}`, `المتصفح: ${browser()}`, `الذاكرة: ${navigator.deviceMemory ? navigator.deviceMemory + ' جيجا' : 'المتصفح مابيقولش'} · أنوية: ${navigator.hardwareConcurrency || '؟'}`];
  if (db.crashed) L.push('', `تنبيه: المرة اللي فاتت الصفحة وقفت (أو اتقفلت من الذاكرة) عند: ${db.crashed}`);
  const R = db.done; if (!R) return L.join('\n');
  L.push(`الصورة: ${R.from}${R.box ? '' : ' (الكاشف ماشافش شخص فيها: القصّات على نص الكادر)'}`, `الأزمنة بالـms. كل رقم من ${N} كشف بعد ${WARM} تسخين، ومقاس القصّة زي اللعبة: الكاشف 640 بكسل، والباقي 256.`);
  if (R.level) L.push('', `المستوى: ${R.level.name}`, `السبب: ${R.level.why}`);
  L.push('', '— كل موديل لوحده —');
  for (const n of ORDER) for (const d of ['GPU', 'CPU']) { const r = R.single[n]?.[d]; if (!r) continue; L.push(`${NAMES[n]} · ${d === 'GPU' ? 'كارت الشاشة' : 'المعالج'}: ${r.err ? 'وقع: ' + r.err : `تحميل ${n0(r.load)} · ${ms(r.total)} · تشغيل ${n0(r.run)} + قراية الماسك ${n0(r.read)}${n === 'det' ? ` · لقى ${r.found} شخص` : n === 'pose' ? ` · لقى ${r.found} هيكل` : ''}`}`); }
  if (R.chain1?.total) L.push('', '— السلسلة (كاشف ← قصّة ← ماسكين ← هيكل) —', `أربعة في worker واحد: ${ms(R.chain1.total)} · تحميلهم ${n0(R.chain1.load)}`, `   وقت كل جزء (p50): ${ORDER.map(n => `${n} ${n0(R.chain1.parts[n])}(${R.best[n]})`).join(' · ')}`, `   الخفيفة (كاشف + selfie + هيكل): ${ms(R.chain1.light)}`);
  if (R.chain2?.total) L.push(`اتنين worker (كاشف وهيكل / الماسكين): ${ms(R.chain2.total)} · تحميلهم ${n0(R.chain2.load)}`);
  if (R.errs?.length) L.push('', 'أخطاء: ' + R.errs.join(' | '));
  if (db.heat?.rows?.length) L.push('', `— الحرارة (السلسلة في worker واحد) —`, db.heat.rows.map(r => `${r.t}ث: p50 ${n0(r.p50)}`).join(' · ') + (db.heat.done ? '' : ' (ماخلصتش)'), `الأول ${n0(db.heat.rows[0].p50)}ms ← الآخر ${n0(db.heat.rows.at(-1).p50)}ms`);
  return L.join('\n');
}
function draw() { $('text').value = text(); show('res', !!db.done || !!db.crashed); show('heat-sec', !!db.done); const l = db.done?.level; $('level').textContent = l ? `المستوى: ${l.name}` : ''; $('level').className = 'say' + (l ? (l.name === 'كامل' ? ' ok' : l.name === 'قديم' ? ' no' : '') : ''); show('level', !!l); }

let busy = false, keepFrame = null, workers = [];
async function start() {
  if (busy) return; busy = true; $('go').disabled = true; show('prog'); show('now'); $('fail').hidden = true; const errs = [], R = { single: {}, errs, best: {} };
  try {
    at('بنجيب الصورة'); const f = await frame(); R.from = f.from; keepFrame = f.c;
    const A = new W('worker 1'), B = new W('worker 2'); workers = [A, B]; await A.frame(f.c);
    for (const d of ['GPU', 'CPU']) { try { await singles(A, R, d); } catch (e) { errs.push(`${d}: ${e.message}`); } }
    for (const n of ORDER) R.best[n] = bestDelegate(R, n);
    if (ORDER.every(n => R.best[n])) { try { await chain1(A, R, R.best); } catch (e) { errs.push('سلسلة 1: ' + e.message); } try { await B.frame(f.c); await chain2(A, B, R, R.best); } catch (e) { errs.push('سلسلة 2: ' + e.message); } }
    else if (R.best.det && R.best.pose) { const b = { ...R.best }; for (const n of ORDER) b[n] ||= null; try { const keepN = ORDER.filter(n => b[n]); const sub = {}; R.chain1 = {}; await A.send({ t: 'close' }); await A.send({ t: 'load', models: Object.fromEntries(keepN.map(n => [n, b[n]])) }); const tot = []; for (let i = 0; i < WARM + N; i++) { const t = performance.now(); await A.send({ t: 'chain', steps: keepN }); if (i >= WARM) tot.push(performance.now() - t); } R.chain1.total = stats(tot); R.chain1.light = R.chain1.total; R.chain1.parts = Object.fromEntries(ORDER.map(n => [n, NaN])); R.chain1.load = 0; errs.push('سلسلة ناقصة: ' + ORDER.filter(n => !b[n]).join(',') + ' مااشتغلش'); } catch (e) { errs.push('سلسلة ناقصة: ' + e.message); } }
    R.level = level(R); db.done = R; db.crashed = null; keepFrame = f.c; done(); await about; draw(); $('now').textContent = 'خلصنا.';
  } catch (e) { errs.push(e.message); db.done = { ...R, level: level(R) }; db.crashed = null; done(); draw(); show('fail'); $('why').textContent = e.message; }
  finally { for (const w of workers) { try { await Promise.race([w.send({ t: 'close' }), wait(1500)]); } catch { } w.stop(); } workers = []; busy = false; $('go').disabled = false; $('go').textContent = 'قيس تاني'; }
}

// ---------- الحرارة: السلسلة في worker واحد 5 دقايق، والزمن كل نص دقيقة ----------
let heating = false, stopHeat = false;
async function heat() {
  if (heating) { stopHeat = true; return; } if (busy || !db.done?.best) return; heating = true; stopHeat = false; $('heat').textContent = 'وقّف'; $('heat').classList.add('stop'); $('go').disabled = true;
  const best = db.done.best, w = new W('الحرارة'); db.heat = { rows: [], done: false, start: new Date().toISOString() }; keep();
  try {
    const f = keepFrame || drawn(); await w.frame(f); await w.send({ t: 'load', models: best }); const [T, STEP] = HEAT, t0 = performance.now(); let win = [], mark = STEP;
    while (!stopHeat && (performance.now() - t0) / 1000 < T) {
      const t = performance.now(), r = await w.send({ t: 'chain', steps: ORDER }); win.push(performance.now() - t);
      if ((performance.now() - t0) / 1000 >= mark) { db.heat.rows.push({ t: mark, p50: pct(win, .5), p95: pct(win, .95) }); win = []; mark += STEP; at(`الحرارة: ${db.heat.rows.length} من ${T / STEP}`); keep(); draw(); }
      await wait(8);
    }
    db.heat.done = !stopHeat;
  } catch (e) { db.heat.err = e.message; }
  finally { w.stop(); heating = false; keep(); draw(); $('heat').textContent = 'جزء اختياري: 5 دقايق للحرارة'; $('heat').classList.remove('stop'); $('go').disabled = false; done(); }
}

$('go').onclick = start; $('heat').onclick = heat;
$('copy').onclick = async () => { await about; draw(); const t = text(); let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch { $('text').focus(); $('text').select(); try { ok = document.execCommand('copy'); } catch { } }
  $('copy').textContent = ok ? 'اتنسخت. ابعتها في رسالة' : 'علّم على الكلام وانسخه بإيدك'; setTimeout(() => { $('copy').textContent = 'انسخ النتيجة'; }, 3000); };
$('wipe').onclick = () => { db = { done: null, at: '', heat: null, running: false }; keep(); draw(); };
// المرة اللي فاتت وقعت؟
if (db.running) { db.crashed = db.at || 'قبل أول خطوة'; db.running = false; keep(); }
window.__lab = { text, get db() { return db; } };
draw(); document.documentElement.classList.add('ready');
