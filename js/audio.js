// صوت «ضرب نار».
// طبقتين: (1) ملفات MP3 صغيرة في assets/audio بتتحمّل متأخر بعد أول لمسة، (2) صوت متولّد بالكود دايمًا موجود
// كبديل لو الملف ماوصلش أو لسه ماتفكش. أصوات العقد الجديدة (درع، قتل، رجوع، صفير، فلاش، نبض، كتم) متولّدة بالكود.
// نفس الملف بيشتغل في المتصفح وفي WebView (Android System WebView وWKWebView): مفيش اعتماد على window.Capacitor.
import { platform } from './platform.js';
import { byId } from './weapons.js';

let ac, out, top, lootG, muf, comp, tap, noise, verb, dest, T0 = 0;
let man = null, state = 'idle', failedAt = 0, curId = null, wantLoad = null;
const bufs = Object.create(null);           // 'weapons/kaser_shot1.mp3' → AudioBuffer
const lastShot = Object.create(null), lastTail = Object.create(null);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- حد الأصوات المتزامنة ----------
// SMG 850 طلقة/دقيقة = طلقة كل 70ms. بنحدّ العدد الكلي، وبنشيل الأقل أهمية والأقدم الأول.
const MAX_VOICES = 28, MAX_OTHERS = 8;
const voices = new Set(); let peakVoices = 0;
const PRIO = { ambient: 1, others: 2, misc: 3, ui: 4, own: 5, big: 6 };
function purge() { const t = ac.currentTime - .05; for (const v of voices) if (v.end < t) voices.delete(v); }
function drop(v) {
  voices.delete(v);
  try { if (v.g) { v.g.gain.cancelScheduledValues(ac.currentTime); v.g.gain.setTargetAtTime(0, ac.currentTime, .004); } v.src.stop(ac.currentTime + .03); } catch { }
}
function admit(prio, others = false) {
  purge();
  if (others) { let n = 0; for (const v of voices) if (v.others) n++; if (n >= MAX_OTHERS) return false; }
  if (voices.size < MAX_VOICES) return true;
  let victim = null;
  for (const v of voices) if (!victim || v.prio < victim.prio || (v.prio === victim.prio && v.t < victim.t)) victim = v;
  if (victim.prio > prio) return false;
  drop(victim); return true;
}
function reg(src, prio, dur, nodes, g, others = false) {
  const v = { src, prio, g, others, t: ac.currentTime, end: ac.currentTime + T0 + dur + .1 };
  voices.add(v); peakVoices = Math.max(peakVoices, voices.size);
  src.onended = () => { voices.delete(v); for (const n of nodes) { try { n.disconnect(); } catch { } } };
  return v;
}

// ---------- تشغيل السياق ----------
function build() {
  comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
  const lim = ac.createWaveShaper(), c = new Float32Array(1025);   // قصّ ناعم نهائي: القمم ماتعدّيش ~0.97
  for (let i = 0; i < c.length; i++) c[i] = Math.tanh((i / 512 - 1) * 1.6) / Math.tanh(1.6) * .97;
  lim.curve = c;
  muf = ac.createBiquadFilter(); muf.type = 'lowpass'; muf.frequency.value = 22000; muf.Q.value = .4;
  out = ac.createGain(); out.gain.value = BED; out.connect(muf).connect(comp).connect(lim).connect(ac.destination);
  top = ac.createGain(); top.gain.value = BED; top.connect(muf);   // ممر الإصابة والقتل والتأكيد: مابيتخفضش لما الإصابة تنزل (الباقي «out» هو اللي بيتخفض: duck)
  tap = ac.createAnalyser(); tap.fftSize = 2048; lim.connect(tap);   // للاختبارات بس (مابيطلعش صوت)
  dest = out; lootG = ac.createGain(); lootG.gain.value = LOOT_VOL; lootG.connect(out); thr = opn = null;
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ac.createBuffer(2, ac.sampleRate * .9, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 4.5); }
  verb = ac.createConvolver(); verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = .35; verb.connect(vg).connect(out);
  ac.onstatechange = () => { if (ac.state !== 'running') nudge(); };
}

// iPhone: الصوت ممكن يقف (interrupted) بعد مكالمة أو إنذار أو لما التطبيق يرجع من الخلفية. بنحاول نرجّعه من أي لمسة ومن رجوع الصفحة.
let tries = 0, nudging = false;
function nudge() {
  if (!ac || ac.state === 'running' || typeof ac.resume !== 'function' || ac.startRendering || nudging) return;
  nudging = true; tries = 0;
  const go = () => {
    if (!ac || ac.state === 'running' || tries++ > 12) { nudging = false; return; }
    Promise.resolve().then(() => ac.resume()).catch(() => { }).then(() => setTimeout(go, 400));
  };
  go();
}
let wired = false;
function wire() {
  if (wired || typeof document === 'undefined') return; wired = true;
  const again = () => { if (ac && ac.state !== 'running') nudge(); };
  for (const e of ['touchend', 'pointerdown', 'click', 'keydown']) document.addEventListener(e, again, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => {
    const el = session.el; if (el) { if (document.visibilityState === 'visible') el.play().catch(() => { }); else el.pause(); }
    if (document.visibilityState === 'visible') again();
  });
  addEventListener('pageshow', again); addEventListener('focus', again);
}
// زرار كتم الرنة في iPhone بيسكّت WebAudio. audioSession.type='playback' (iOS 16.4+) بيخليه يطلع. تحت كده: عنصر audio صامت.
function session() {
  try { if (navigator.audioSession) { navigator.audioSession.type = 'playback'; return; } } catch { }
  try {
    if (!/iP(hone|ad|od)/.test(navigator.userAgent) || session.el) return;
    const n = 441, b = new DataView(new ArrayBuffer(44 + n * 2)), s = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
    s(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
    b.setUint32(24, 44100, true); b.setUint32(28, 88200, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); s(36, 'data'); b.setUint32(40, n * 2, true);
    const el = session.el = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); el.loop = true; el.volume = .01; el.play().catch(() => { });
  } catch { }
}
export function unlock() {
  if (ac) { if (ac.state !== 'running') { ac.resume?.()?.catch?.(() => { }); nudge(); } return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  session(); wire();
  try { ac = new AC({ latencyHint: 'interactive' }); } catch { ac = new AC(); }
  build();
  // iOS بيفتح الصوت لما نشغّل حاجة جوه اللمسة نفسها
  try { const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, ac.sampleRate); s.connect(ac.destination); s.start(0); } catch { }
  ac.resume?.()?.catch?.(() => { });
  if (wantLoad) wantLoad(); else setTimeout(() => sfx.load(curId ? [curId] : []), 250);   // تحميل متأخر بعد أول لمسة، من غير ما يأخّر اللمسة نفسها
}
// التسجيل من جوه اللعبة (js/cine/clip.js، مقفول افتراضيًا): نفس الصوت اللي طالع للسماعات بعد الحد النهائي (tap). مخرج واحد بيتعمل أول ما حد يطلب بس،
// ومتوصّل طول ما فيه تسجيل واحد على الأقل، وبعدها بيتفصل (مفيش شغل زيادة). مابيغيّرش اللي بيتسمع. null لو السياق لسه ماتعملش. stop() مرة واحدة لكل listen()
let recOut = null, recN = 0;
export function listen() {
  if (!ac?.createMediaStreamDestination || !tap) return null; if (recOut?.context !== ac) { recOut = ac.createMediaStreamDestination(); recN = 0; } const d = recOut; if (!recN++) tap.connect(d); let on = true;
  return { stream: d.stream, stop() { if (!on || d !== recOut) return; on = false; if (!--recN) try { tap.disconnect(d); } catch { } } };
}

// للاختبارات: يربط المحرك بـOfflineAudioContext (مفيش سماعات، مفيش صوت). مش بيتنده من اللعبة.
export function useContext(ctx) { ac = ctx; build(); if (wantLoad) wantLoad(); return ac; }

// ---------- بناء الأصوات المتولّدة ----------
const env = (g, t, peak, len) => { g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); };
function panNode(p) { if (!p || !ac.createStereoPanner) return null; const n = ac.createStereoPanner(); n.pan.value = clamp(p, -1, 1); return n; }
function burst(type, f0, f1, len, vol, { q = .8, at = 0, wet = false, pan = 0, prio = PRIO.misc } = {}) {
  if (!ac || !admit(prio)) return; const t = ac.currentTime + at + T0;
  const s = ac.createBufferSource(); s.buffer = noise; s.loop = true;
  const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len);
  const g = ac.createGain(); env(g, t, vol, len);
  const nodes = [s, f, g]; let last = s.connect(f).connect(g);
  const p = panNode(pan); if (p) { last = last.connect(p); nodes.push(p); }
  last.connect(dest); if (wet) last.connect(verb);
  reg(s, prio, len + at, nodes, g); s.start(t, Math.random()); s.stop(t + len + .02);
}
function tone(type, f0, f1, len, vol, at = 0, pan = 0, prio = PRIO.misc) {
  if (!ac || !admit(prio)) return; const t = ac.currentTime + at + T0;
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); env(g, t, vol, len);
  const nodes = [o, g]; let last = o.connect(g);
  const p = panNode(pan); if (p) { last = last.connect(p); nodes.push(p); }
  last.connect(dest); reg(o, prio, len + at, nodes, g); o.start(t); o.stop(t + len + .02);
}
// يشغّل دالة متولّدة جوه «ممر» فيه حجم وفلتر واتجاه وتأخير (صوت غيرك وهو بعيد)
function viaBus({ vol = 1, pan = 0, lp = 22000, delay = 0, to = out }, fn) {
  const g = ac.createGain(); g.gain.value = vol; const nodes = [g]; let n = g;
  if (lp < 20000) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; n = n.connect(f); nodes.push(f); }
  const p = panNode(pan); if (p) { n = n.connect(p); nodes.push(p); }
  n.connect(to); const od = dest, ot = T0; dest = g; T0 = delay;
  try { fn(); } finally { dest = od; T0 = ot; }
  setTimeout(() => nodes.forEach(x => { try { x.disconnect(); } catch { } }), 4000 + delay * 1000);
}

// ---------- الملفات ----------
const base = () => new URL('../assets/audio/', import.meta.url);
const decode = ab => new Promise((res, rej) => { const p = ac.decodeAudioData(ab, res, rej); p && p.catch && p.catch(rej); });
const idle = () => new Promise(r => (self.requestIdleCallback ? requestIdleCallback(r, { timeout: 250 }) : setTimeout(r, 16)));
async function grab(path) {
  if (bufs[path]) return;
  const r = await fetch(new URL(path, base())); if (!r.ok) throw new Error(path + ' ' + r.status);
  bufs[path] = await decode(await r.arrayBuffer());
}
async function pool(paths, n = 3) {
  const q = [...paths]; let bad = 0;
  await Promise.all(Array.from({ length: n }, async () => { for (let p; (p = q.shift());) { try { await grab(p); } catch { bad++; } } }));
  return bad;
}
function filesOf(id) { const w = man.weapons[id]; return [...w.shot, w.tail, ...new Set(Object.values(w.mech))]; }
async function run(prefer) {
  if (state === 'loading') return state;
  state = 'loading';
  try {
    if (!man) { const r = await fetch(new URL('manifest.json', base())); if (!r.ok) throw new Error('manifest ' + r.status); man = await r.json(); }
    const ids = [...new Set([...prefer, ...Object.keys(man.weapons)])].filter(i => man.weapons[i] && !man.weapons[i].rare);   // النادرين (rare في manifest) مش هنا: loadRare
    let bad = await pool(Object.values(man.hits || {}).flat());
    for (const id of ids) { bad += await pool(filesOf(id)); await idle(); }
    state = bad ? 'partial' : 'ready'; if (bad) failedAt = performance.now();
  } catch (e) { state = 'failed'; failedAt = performance.now(); }
  return state;
}
// النادرين (M4 وAK-74M): ملفاتهم بتتحمّل لما صندوق نادر ينزل (main.js مع warmRare) أو لما حد ياخد واحد منهم (use/gun). قبل كده يفضل المتولّد
const rareJobs = Object.create(null);   // id → { p: وعد التحميل، bad: وقت آخر فشل (مايتعادش قبل 15 ثانية)، ok }
function rareJob(id) {
  let j = rareJobs[id];
  if (j && (!j.bad || performance.now() - j.bad < 15000)) return j.p;   // شغّال أو خلص أو لسه في فترة الانتظار بعد الفشل
  j = rareJobs[id] = { p: null, bad: 0 };
  return j.p = pool(filesOf(id).filter(f => !bufs[f])).then(n => { if (n) j.bad = performance.now(); return !n; }, () => { j.bad = performance.now(); return false; });
}
// ids فاضية أو undefined = كل النادرين
async function loadRare(ids) {
  try {
    if (!man) { const r = await fetch(new URL('manifest.json', base())); if (!r.ok) throw new Error('manifest ' + r.status); man ??= await r.json(); }
    const list = (Array.isArray(ids) ? ids : ids ? [ids] : []), all = list.length ? list : Object.keys(man.weapons);
    return (await Promise.all(all.filter(i => man.weapons[i]?.rare).map(rareJob))).every(Boolean);
  } catch { return false; }
}
function retryLater(id) { if ((state === 'failed' || state === 'partial') && performance.now() - failedAt > 15000) { state = 'idle'; run([id].filter(Boolean)); } }

// ---------- أصوات السلاح ----------
const pick = (arr, key) => {
  if (arr.length < 2) return arr[0]; let i; do { i = Math.random() * arr.length | 0; } while (i === lastShot[key]); return arr[lastShot[key] = i];
};
// buf: ملف. بيتشغّل بالحجم والفلتر والاتجاه والتأخير. بيرجّع الـvoice
function play(path, { gain = 1, pan = 0, lp = 0, at = 0, rate = 1, wet = 0, prio = PRIO.misc, others = false, fadeIn = 0, bus = null } = {}) {
  const b = bufs[path]; if (!ac || !b || !admit(prio, others)) return null;
  const t = ac.currentTime + at, s = ac.createBufferSource(); s.buffer = b; s.playbackRate.value = rate;
  const g = ac.createGain(); const nodes = [s, g]; let n = s;
  if (lp && lp < 20000) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = .5; n = n.connect(f); nodes.push(f); }
  n = n.connect(g);
  if (fadeIn) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + fadeIn); } else g.gain.value = gain;
  const p = panNode(pan); if (p) { n = n.connect(p); nodes.push(p); }
  n.connect(bus || out);
  if (wet) { const wg = ac.createGain(); wg.gain.value = wet; g.connect(wg).connect(verb); nodes.push(wg); }
  const v = reg(s, prio, b.duration / rate + at, nodes, g, others); s.start(t); return v;
}
// صوت الإصابة (assets/audio/hits). بيتأخر 45 مللي عن الطلقة عشان يتسمع لوحده مش جوّاها. false = الملف لسه ماوصلش: شغّل المتولّد
function tick(kind, gain, rate = 1) { duck(kind); const a = man?.hits?.[kind]?.filter(p => bufs[p]); if (!a?.length) return false; play(pick(a, 'hit-' + kind), { gain, rate, at: .045, prio: PRIO.ui, bus: top }); return true; }
// نفس الشيء بس لو الملف ماوصلش: الصوت المتولّد بيروح ممر الإصابة برضه
function onTop(fn) { const o = dest; if (top) dest = top; try { fn(); } finally { dest = o; } }
function fadeOut(v, ms = 60) { if (!v) return; try { v.g.gain.setTargetAtTime(0, ac.currentTime, ms / 3000); v.src.stop(ac.currentTime + ms / 1000 + .05); } catch { } }

// ---------- صوت الخصوم: من اتجاهه الحقيقي ومن بُعده ----------
// ang: زاوية الضارب على شاشتي بالراديان زي js/heading.js arrow(): ‎-π/2 قدامي، 0 يميني، π/2 ورايا، π شمالي. null = مش معروف (مفيش بوصلة).
// dist: بالمتر، أو null = مش معروف. الأرقام ومصادرها في docs/standards/feel-audio.md.
export const FOE = { pan: .85, rear: .3, rearLp: .55, near: 3, far: 60, ref: 3, unknown: 8 };
const rangeOf = Object.create(null);
export function spatial(ang, dist) {
  const known = Number.isFinite(ang), rear = known ? Math.max(0, Math.sin(ang)) : 0;      // 0 قدّام وجنب، 1 ورا بالظبط
  const d = Number.isFinite(dist) ? clamp(dist, 0, 120) : FOE.unknown;
  const pan = known ? clamp(Math.cos(ang) * FOE.pan * (1 - .25 * rear), -FOE.pan, FOE.pan) : 0;
  const att = clamp(1 / (1 + d / FOE.ref), .04, 1) * (d > 45 ? .6 : 1) * (1 - FOE.rear * rear);   // -6dB كل ضعف المسافة تقريبًا، ورا -3dB
  const lp = clamp(16000 / (1 + d / 4), 800, 16000) * (1 - FOE.rearLp * rear);                 // البعيد والورا بيفقدوا الحدّة (ظل الراس والودن)
  return { pan, att, lp, delay: Math.min(d / 343, .3), wet: clamp(d / 60, 0, .5), tail: clamp(.25 + d / 40, .25, 1), d, rear };
}
function gun(id, { own = true, dist = null, pan = 0, ang = null, who = null } = {}) {
  if (!ac) return; curId = id; if (own) lootDuck();
  const w = man && man.weapons[id], snd = byId[id] && byId[id].snd;
  const have = w && w.shot.some(p => bufs[p]);
  // غيرك: dist من اللي اتبعت، وإلا آخر مدى معروف للاعب ده (sfx.range)، وإلا الافتراضي. pan القديم لسه شغّال لو مفيش ang
  const R = !own && (Number.isFinite(dist) ? dist : who != null && Object.hasOwn(rangeOf, who) ? rangeOf[who] : null);
  const S = !own && spatial(ang, R); if (S && !Number.isFinite(ang)) S.pan = clamp(+pan || 0, -1, 1);
  if (!have) {
    retryLater(id); if (w?.rare) { const j = rareJobs[id]; if (!j || j.bad) rareJob(id); }
    if (!snd) return;
    if (own) { genShot(snd); return; }
    if (!admit(PRIO.others, true)) return;
    viaBus({ vol: S.att, pan: S.pan, lp: S.lp, delay: S.delay }, () => genShot(snd, .8));
    return;
  }
  const shots = w.shot.filter(p => bufs[p]), close = pick(shots, id);
  if (own) {
    play(close, { gain: w.gain, prio: PRIO.own, wet: .12 });
    if (w.tail && bufs[w.tail]) { fadeOut(lastTail[id], 70); lastTail[id] = play(w.tail, { gain: w.tailGain * .32, at: .012, prio: PRIO.misc, fadeIn: .02 }); }
    return;
  }
  // غيرك: الحجم بيقل مع المسافة، الحدة بتروح (فلتر)، الذيل بيزيد نسبيًا، والصوت بيتأخر (سرعة الصوت، بحد أقصى .3 ثانية). بعد 45م مكتوم. ورا: أخفت وأنعم.
  if (!admit(PRIO.others, true)) return;
  play(close, { gain: w.gain * S.att, pan: S.pan, lp: S.lp, at: S.delay, prio: PRIO.others, others: true, wet: S.wet });
  if (w.tail && bufs[w.tail]) {
    fadeOut(lastTail[id + ':o'], 70);
    lastTail[id + ':o'] = play(w.tail, { gain: w.tailGain * S.tail * clamp(S.att * 1.8, .06, 1), pan: S.pan, lp: S.lp * .7, at: S.delay + .012, prio: PRIO.others, others: true, fadeIn: .02 });
  }
}
const MECH_BAK = { magOut: 'magOut', magIn: 'magIn', bolt: 'bolt', pump: 'bolt' };
function cue(id, name) {
  if (!ac) return; if (id) curId = id;
  const w = man && man.weapons[id || curId], p = w && (w.mech[name] || w.mech.bolt);
  if (p && bufs[p]) { play(p, { gain: .7, prio: PRIO.own, rate: .98 + Math.random() * .04 }); return; }
  sfx[MECH_BAK[name] || 'bolt'](true);
  if (name === 'pump') setTimeout(() => sfx.bolt(true), 160);
}

// ---------- نبض القلب وكتم الصوت ----------
let hb = null;
function heart(on, rate = 1) {
  clearTimeout(hb); hb = null; if (!on || !ac) return;
  const beat = () => {
    if (!ac) return;
    tone('sine', 62, 38, .13, .55, 0, 0, PRIO.ambient); tone('sine', 52, 34, .12, .38, .17, 0, PRIO.ambient);
    hb = setTimeout(beat, 60000 / (74 * clamp(rate, .5, 2.2)));
  };
  beat();
}
let mufT = null;
function muffle(v = 0, ms = 120) {
  if (!ac) return; v = clamp(v, 0, 1);
  const f = 22000 * Math.pow(1 - v, 2.2) + 380 * v; muf.frequency.cancelScheduledValues(ac.currentTime);
  muf.frequency.setTargetAtTime(Math.max(300, f), ac.currentTime, ms / 1000 / 3);
}


// ---------- صندوق اللوت (PLAY_PLAN 5.4: صوت لكل درجة) ----------
// كله متولّد بالكود (مفيش ملفات ولا تحميل ولا رخصة). بيعدّي على ممر lootG (أهدى من الضرب) ومن بعده out، فكتم الصوت (muffle) والمستوى العام بيمسكوه.
// PRIO.loot (.9) أقل من أي طلقة أو إصابة (حتى طلقة غيرك = 2) ومن الـambient ونبض القلب (1)، فلو الأصوات زادت عن السقف اللوت هو اللي يتشال الأول. وأي طلقة أو إصابة أو صفير بتخفّض اللوت ربع ثانية (lootDuck).
// الدرجة: common (افتراضي لأي قيمة غريبة) وrare وepic. المسافة والاتجاه: opts.dist بالمتر وopts.pan من -1 لـ1 (للإشارة بس).
// ---------- أولوية الإصابة (HDR audio): أي تأكيد إصابة أو قتل أو ضربة عليّا بيخفّض باقي الأصوات (الطلقات والانفجار) لحظة، فيتسمع فوقهم ----------
// المصدر والأرقام في docs/standards/feel-audio.md. العمق = مضروب في الحجم، والتاني بالثانية قبل ما الباقي يرجع (الرجوع بسيط .09 ثانية).
const BED = .85, DUCKS = { body: [.18, .2], head: [.2, .24], kill: [.17, .34], crack: [.22, .26], shield: [.26, .2], hurt: [.28, .4] };
let duckDepth = 1, duckEnd = 0;
function duck(kind) {
  const d = Object.hasOwn(DUCKS, kind) ? DUCKS[kind] : null; if (!ac || !out || !d) return false;
  const t = ac.currentTime, g = out.gain; let depth = d[0];
  if (t < duckEnd) depth = Math.min(depth, duckDepth); duckDepth = depth; duckEnd = Math.max(duckEnd, t + d[1]);
  if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else { const v = g.value; g.cancelScheduledValues(t); g.setValueAtTime(v, t); }
  g.setTargetAtTime(BED * depth, t, .006); g.setTargetAtTime(BED, duckEnd, .09); return true;
}
const LOOT_VOL = .7, LOOT_PRIO = .9, TIER_N = { common: 0, rare: 1, epic: 2 };
const tierN = t => typeof t === 'string' && Object.hasOwn(TIER_N, t) ? TIER_N[t] : 0;
let thr = null, opn = null, opnDone = false, nearAt = -9;
function lootDuck(ms = 260) {
  if (!ac || !lootG) return; const t = ac.currentTime, g = lootG.gain;
  if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else { const v = g.value; g.cancelScheduledValues(t); g.setValueAtTime(v, t); }   // يمسك القيمة الحالية: ضرب متواصل مايعملش قفزة
  g.setTargetAtTime(LOOT_VOL * .4, t, .012); g.setTargetAtTime(LOOT_VOL, t + ms / 1000, .12);
}
// صوت واحد بأتاك: kind = 'noise' (بفلتر type من f0 لـf1) أو شكل موجة (تردد من f0 لـf1)
function lv(kind, f0, f1, len, vol, { atk = .01, at = 0, q = .8, type = 'bandpass', wet = false } = {}) {
  if (!ac || !admit(LOOT_PRIO)) return; const t = ac.currentTime + at + T0, noisy = kind === 'noise', a = Math.min(atk, len * .5);
  const s = noisy ? ac.createBufferSource() : ac.createOscillator(), nodes = [s]; let n = s;
  if (noisy) {
    s.buffer = noise; s.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len); n = s.connect(f); nodes.push(f);
  } else { s.type = kind; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); }
  const g = ac.createGain(); g.gain.setValueAtTime(.0008, t); g.gain.exponentialRampToValueAtTime(Math.max(.001, vol), t + a); g.gain.exponentialRampToValueAtTime(.0008, t + len);
  nodes.push(g); n.connect(g); g.connect(dest); if (wet) g.connect(verb);
  reg(s, LOOT_PRIO, len + at, nodes, g); s.start(t, noisy ? Math.random() : 0); s.stop(t + len + .02);
}
const lootVia = (o, fn) => { if (ac) viaBus({ ...o, to: lootG }, fn); };
// صوت ممتد (دفع، فتح): مصدر ضوضاء بفلتر + موجة، بيتحكم فيه من بره. بيرجّع { g, f, o, s, until }
function hold(f0, oscType, oscF, vol, secs, q = .9) {
  if (!ac || !admit(LOOT_PRIO)) return null; const t = ac.currentTime;
  const s = ac.createBufferSource(); s.buffer = noise; s.loop = true;
  const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.value = f0;
  const o = ac.createOscillator(); o.type = oscType; o.frequency.value = oscF; const og = ac.createGain(); og.gain.value = .35;
  const g = ac.createGain(); g.gain.setValueAtTime(.0008, t); g.gain.exponentialRampToValueAtTime(Math.max(.001, vol), t + .2);
  s.connect(f).connect(g); o.connect(og).connect(g); g.connect(lootG);
  const v = reg(s, LOOT_PRIO, secs, [s, f, o, og, g], g); s.start(t, Math.random()); o.start(t); s.stop(t + secs); o.stop(t + secs);
  return { s, f, o, g, v, until: t + secs - .05 };
}
const alive = h => !!h && voices.has(h.v) && ac.currentTime < h.until;   // admit/drop ممكن يشيل الصوت الممتد من وراك
function release(h, tc = .08) {
  if (!h || !ac) return; const t = ac.currentTime;
  try { h.g.gain.cancelScheduledValues(t); h.g.gain.setTargetAtTime(0, t, tc); h.s.stop(t + tc * 6 + .02); h.o.stop(t + tc * 6 + .02); } catch { }
}
const NOTES = { C4: 262, E4: 330, G4: 392, C5: 523, E5: 659, G5: 784, A5: 880, B5: 988, C6: 1047, E6: 1319, G6: 1568, C7: 2093 };
const lootSfx = {
  // إشارة نزول من السما: صفير نازل ونقرة بعيدة. عادي نغمة، نادر اتنين، أسطوري تلاتة وفوقهم همسة. opts: { dist (متر)، pan }. ~1.3 ثانية
  beacon(tier, o) {
    const { dist = 0, pan = 0 } = o || {}, n = tierN(tier), d = Math.max(0, +dist || 0), f = [440, 587, 784][n];
    lootVia({ vol: clamp(1 / (1 + d / 30), .15, 1), pan: clamp(+pan || 0, -1, 1), lp: clamp(12000 / (1 + d / 12), 900, 12000), delay: Math.min(d / 343, .4) }, () => {
      lv('sine', f * 2, f, .9, .22, { atk: .04 });
      for (let i = 1; i <= n; i++) lv('sine', f * 1.5 * (1 + i * .333), f * 1.5 * (1 + i * .333) * .98, .6, .12, { atk: .02, at: .32 * i });
      lv('noise', 5200, 1400, .8, .08, { atk: .05, type: 'highpass', q: .7 });
      lv('sine', 120, 70, .5, .3, { atk: .01, at: .8 });
    });
  },
  // لهب دفع هادي وهو نازل: بيبدأ بسلاسة وبيقف لوحده بعد ~1.5 ثانية. thrust(false) بيقفله بسرعة. نداء مكرر وهو شغّال مايعملش حاجة
  thrust(on = true) {
    if (!ac) return; if (!on) { release(thr, .12); thr = null; return; }
    if (alive(thr)) return; thr = null;
    thr = hold(520, 'sine', 62, .3, 1.9, .8); if (!thr) return;
    const t = ac.currentTime, h = thr; h.f.frequency.setValueAtTime(520, t); h.f.frequency.linearRampToValueAtTime(380, t + 1.5);
    h.g.gain.setValueAtTime(.3, t + 1.2); h.g.gain.exponentialRampToValueAtTime(.0008, t + 1.8);
  },
  // هبطة تقيلة: دقّة واطية وغبار وخبطة معدن. النادر والأسطوري فيهم رنّة. ~0.5 ثانية
  land(tier) {
    const n = tierN(tier);
    lootVia({}, () => {
      lv('sine', 110, 36, .42, .8 + n * .08, { atk: .004 });
      lv('noise', 900, 90, .32, .55, { atk: .004, type: 'lowpass', wet: true });
      lv('noise', 1900, 1100, .1, .3, { atk: .002, at: .012, q: 6 });
      if (n) lv('sine', 1320, 1300, .55, .07, { atk: .005, at: .03 });
      if (n > 1) lv('sine', 1980, 1960, .6, .06, { atk: .005, at: .05 });
    });
  },
  // غطا بيتفتح شعرة وانت بتقرّب: صرير خفيف ونقرة. بيتحدّد بمرة كل ~0.7 ثانية. ~0.3 ثانية
  near() {
    if (!ac) return; const now = ac.currentTime; if (now - nearAt < .7 && now >= nearAt) return; nearAt = now;
    lootVia({ vol: .8 }, () => { lv('noise', 620, 1350, .3, .6, { atk: .14, q: 7 }); lv('sine', 2400, 1800, .04, .05, { atk: .004, at: .27 }); });
  },
  // الفتح وهو بيتملى: p من 0 لـ1. بتتنده كل فريم. نغمة بتعلى وضوضاء بتنوّر. p=0 بيقفله. لو وقف النداء بيخفت لوحده. لما p تبقى 1 بتطلع نقرة فتح (مرة)
  open(p) {
    if (!ac) return; p = clamp(+p || 0, 0, 1); const off = !!ac.startRendering;
    if (opn?.wd) { clearTimeout(opn.wd); opn.wd = 0; }
    if (p <= 0) { release(opn, .08); opn = null; opnDone = false; return; }
    if (p < 1) opnDone = false;
    else { if (opnDone) return; opnDone = true; release(opn, .05); opn = null; lootVia({}, () => { lv('sine', 1568, 1500, .3, .13, { atk: .003 }); lv('noise', 3000, 1800, .05, .18, { atk: .002, q: 3 }); lv('sine', 2093, 2060, .4, .07, { atk: .004, at: .05 }); }); return; }
    if (!alive(opn)) { opn = null; opn = hold(500, 'triangle', 180, .12, 40); if (!opn) return; }
    const t = ac.currentTime, h = opn, k = p * p;
    h.o.frequency.setTargetAtTime(180 + k * 560, t, .05); h.f.frequency.setTargetAtTime(500 + k * 3200, t, .05); h.g.gain.setTargetAtTime(.1 + p * .15, t, .06);
    if (!off) h.wd = setTimeout(() => { if (opn === h) { release(h, .12); opn = null; } }, 380);
  },
  // الاستلام: درجة لكل صوت. عادي نغمتين وقفلة (~0.45 ث)، نادر أربيجيو لامع مع بريق (~1 ث)، أسطوري وتر كامل وقاع تقيل وصعدة وبريق وفخامة (~2 ث)
  take(tier) {
    const n = tierN(tier), N = NOTES;
    lootVia({ vol: n > 1 ? .78 : 1 }, () => {
      if (n === 0) {
        lv('sine', N.E5, N.E5, .3, .3, { atk: .006 }); lv('sine', N.A5, N.A5, .38, .3, { atk: .006, at: .09 }); lv('noise', 2800, 1500, .05, .16, { atk: .002, at: .0, q: 3 });
      } else if (n === 1) {
        [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => { lv('sine', f, f, .5, .26, { atk: .006, at: i * .075 }); lv('triangle', f * 2, f * 2, .3, .06, { atk: .004, at: i * .075 }); });
        lv('noise', 7000, 3500, .5, .07, { atk: .1, at: .22, type: 'highpass', q: .7 }); lv('sine', N.E6, N.E6, .6, .12, { atk: .008, at: .32, wet: true });
      } else {
        lv('sine', 82, 38, .9, .5, { atk: .008 }); lv('noise', 700, 80, .5, .32, { atk: .006, type: 'lowpass', wet: true });
        [N.C4, N.E4, N.G4, N.C5].forEach(f => lv('triangle', f, f, 1.7, .13, { atk: .05, at: .05, wet: true }));
        lv('noise', 300, 4500, .7, .12, { atk: .3, at: .02, q: 1.1 });
        [N.C5, N.E5, N.G5, N.C6, N.E6, N.G6, N.C7].forEach((f, i) => { lv('sine', f, f, .8, .22, { atk: .006, at: .14 + i * .07, wet: true }); lv('triangle', f * 2, f * 2, .25, .04, { atk: .004, at: .14 + i * .07 }); });
        lv('noise', 8000, 3500, 1.1, .08, { atk: .15, at: .5, type: 'highpass', q: .6, wet: true }); lv('sine', N.C7, N.C7 * .997, 1.3, .12, { atk: .02, at: .62, wet: true });
      }
    });
  },
  // حد تاني خده: خبطة مكتومة وهبوط نغمتين صغير (خيبة خفيفة). ~0.6 ثانية
  lost() {
    lootVia({ vol: .75, lp: 1600 }, () => {
      lv('noise', 500, 110, .3, .3, { atk: .01, type: 'lowpass' }); lv('sine', 330, 247, .3, .14, { atk: .02, at: .03 }); lv('sine', 262, 175, .45, .12, { atk: .02, at: .22 });
    });
  },
  // الصندوق طالع بالدفع: ضوضاء بتتصاعد وتخفت وصفير بيعلى. ~1.4 ثانية
  leave() {
    lootVia({}, () => { lv('noise', 250, 2600, 1.4, .26, { atk: .55, q: 1.2 }); lv('sine', 80, 420, 1.4, .12, { atk: .5 }); lv('noise', 6000, 9000, .7, .04, { atk: .4, at: .3, type: 'highpass' }); });
  },
  // وقف كل اللوت الممتد (لما الصندوق يتشال فجأة أو الماتش يخلص)
  stop() { release(thr, .05); release(opn, .05); thr = opn = null; opnDone = false; },
};

// ---------- الواجهة ----------
const uiAt = Object.create(null), P = PRIO.ui;
const UI = {
  tap: () => { tone('triangle', 1250, 900, .05, .28, 0, 0, P); burst('bandpass', 3200, 2200, .02, .12, { q: 3, prio: P }); },
  back: () => { tone('triangle', 760, 480, .09, .26, 0, 0, P); },
  ready: () => { tone('sine', 660, 668, .08, .11, 0, 0, P); tone('sine', 990, 1000, .16, .12, .08, 0, P); },
  error: () => { tone('sawtooth', 210, 170, .09, .07, 0, 0, P); tone('sawtooth', 190, 150, .12, .07, .12, 0, P); },
  countdown: n => { tone('sine', 880 * (n === 1 ? 1.12 : 1), 880 * (n === 1 ? 1.12 : 1), .13, .14, 0, 0, P); },
  go: () => { [880, 1320, 1760].forEach((f, i) => tone('sine', f, f * 1.01, .34 - i * .05, .12, i * .015, 0, P)); },
};
export const sfx = {
  // --- الأسامي القديمة (متولّدة) ---
  shot(snd) {                               // القديم: sfx.shot(w.snd). لو ملفات السلاح اتحمّلت بيشغّلها، وإلا المتولّد
    const id = idOf(snd); if (ac && id && man && man.weapons[id] && man.weapons[id].shot.some(p => bufs[p])) gun(id, { own: true }); else genShot(snd);
  },
  dry() { burst('bandpass', 3200, 2400, .03, .3, { q: 4, prio: PRIO.ui }); },
  magOut(gen) { if (!gen && curId && haveMech(curId, 'magOut')) return cue(curId, 'magOut'); burst('bandpass', 1800, 900, .07, .45, { q: 3 }); tone('square', 190, 110, .04, .06); },
  magIn(gen) { if (!gen && curId && haveMech(curId, 'magIn')) return cue(curId, 'magIn'); burst('bandpass', 1300, 2600, .06, .55, { q: 3 }); tone('square', 120, 90, .05, .1); },
  bolt(gen) { if (!gen && curId && haveMech(curId, 'bolt')) return cue(curId, 'bolt'); burst('bandpass', 2600, 1600, .05, .5, { q: 3 }); burst('bandpass', 1500, 3000, .05, .5, { q: 3, at: .09 }); },
  swap() { burst('bandpass', 900, 2200, .09, .3, { q: 2 }); },
  hit(limb) { lootDuck(); if (!tick('body', limb ? 1.1 : 1.6, limb ? .86 : 1)) onTop(() => tone('square', 1500, 1100, .05, .12, .045, 0, PRIO.ui)); },
  head() { lootDuck(); if (tick('head', 1.45)) return; onTop(() => { tone('square', 2100, 1500, .06, .16, .045, 0, PRIO.ui); tone('sine', 3200, 2600, .16, .16, .085, 0, PRIO.ui); }); },
  kill() { duck('kill'); onTop(() => [660, 880, 1320].forEach((f, i) => tone('triangle', f, f * .98, .16, .22, i * .07, 0, PRIO.ui))); },
  hurt(pan = 0) { lootDuck(450); duck('hurt'); onTop(() => { burst('lowpass', 700, 120, .18, .8, { pan, prio: PRIO.big }); tone('sine', 120, 45, .2, .6, 0, pan, PRIO.big); }); },
  dead() { tone('sawtooth', 260, 50, .9, .25, 0, 0, PRIO.big); burst('lowpass', 900, 60, .8, .5, { wet: true, prio: PRIO.big }); },
  heal() { [420, 560, 740].forEach((f, i) => tone('sine', f, f * 1.02, .2, .2, i * .09, 0, PRIO.ui)); },
  wave() { [220, 220, 330].forEach((f, i) => tone('sawtooth', f, f, .16, .13, i * .18)); },
  charge(pan) { tone('sine', 300, 1300, .9, .16, 0, pan); },
  bolt2(pan) { tone('sawtooth', 900, 160, .3, .18, 0, pan); },
  boom(pan = 0) { burst('lowpass', 1800, 60, .7, .9, { wet: true, pan, prio: PRIO.big }); tone('sine', 110, 30, .5, .6, 0, pan, PRIO.big); },
  pin() { burst('bandpass', 4200, 3000, .04, .4, { q: 6, prio: PRIO.ui }); tone('triangle', 2400, 1900, .07, .12, .05, 0, PRIO.ui); },
  blast(vol = 1) { burst('lowpass', 2600, 45, 1.1, 1 * vol, { wet: true, prio: PRIO.big }); burst('highpass', 1800, 500, .12, .5 * vol, { prio: PRIO.big }); tone('sine', 95, 24, .9, .9 * vol, 0, 0, PRIO.big); },
  hiss() { burst('bandpass', 5200, 1400, 1.3, .35, { q: .7, wet: true }); },
  // أصوات القوايم (واجهة): ui(kind، n). tap back ready error countdown go. متولّدة بالكود، أهدى من الإصابة بكتير، ومابتخفّضش حاجة. نوع مجهول = false.
  ui(kind, n = 0) {
    if (typeof kind !== 'string' || !Object.hasOwn(UI, kind)) return false;
    const now = ac ? ac.currentTime : 0; if (ac && now - (uiAt[kind] ?? -9) < .03) return true; uiAt[kind] = now;
    UI[kind](clamp(+n || 0, 0, 9)); return true;
  },
  beep(hi) { tone('square', hi ? 1100 : 700, hi ? 1100 : 700, .1, .12, 0, 0, PRIO.ui); },

  // --- عقد قسم 5 ---
  load(prefer = []) {                       // تحميل متأخر. لو الملف ماوصلش يفضل الصوت المتولّد
    const ids = Array.isArray(prefer) ? prefer : [prefer];
    if (state === 'ready') return Promise.resolve(state);
    if (!ac) return new Promise(res => { const o = wantLoad; wantLoad = () => { o && o(); run(ids).then(res); }; });
    return run(ids);
  },
  gun, cue,
  rangeClear(id) { if (id == null) for (const k of Object.keys(rangeOf)) delete rangeOf[k]; else delete rangeOf[id]; },   // بداية ماتش جديد (بدون id) أو خروج لاعب
  range(id, d) { if (id != null && Number.isFinite(d)) { rangeOf[id] = clamp(d, 0, 120); const k = Object.keys(rangeOf); if (k.length > 40) delete rangeOf[k[0]]; } },   // آخر مدى معروف للاعب (من hp.dist أو hit.dist). gun بتستعمله لو مفيش dist
  use(id) { curId = id; if (ac && man?.weapons[id]?.rare) loadRare([id]); },   // السلاح اللي في الإيد (بيستخدمه magOut/magIn/bolt القدام). النادر بيحمّل ملفاته هنا
  loadRare(ids) { return ac || state !== 'idle' ? loadRare(ids) : new Promise(res => { const o = wantLoad; wantLoad = () => { o && o(); loadRare(ids).then(res); }; }); },
  crack() { if (!tick('crack', 1.35)) sfx.shield(); },   // درعه اتكسر
  shield(mine) {                            // mine: درعي أنا اللي اتضرب، وصوته غير تأكيد إصابتي لغيري
    if (!mine && tick('shield', 1.3)) return; duck('shield');
    onTop(() => { burst('highpass', 3500, 1800, .14, .5, { prio: PRIO.ui }); tone('triangle', 2400, 700, .35, .22, 0, 0, PRIO.ui);
      tone('sawtooth', 1900, 300, .28, .12, .03, 0, PRIO.ui); tone('sine', 5200, 2600, .22, .1, .06, 0, PRIO.ui); });
  },
  killShot(w) {                             // ضربة القتل: ping التأكيد + دقّة تقيلة حسب وزن السلاح
    const id = typeof w === 'string' ? w : w && w.id, heavy = id === 'saqr' || id === 'hoga' ? 1 : id === 'gabbar' ? .8 : .55;
    onTop(() => { if (!tick('kill', 1.4)) [880, 1320, 1760].forEach((f, i) => tone('triangle', f, f * .98, .15, .2, i * .06, 0, PRIO.ui));
      tone('sine', 150, 45, .22, .55 * heavy, .045, 0, PRIO.ui); burst('lowpass', 900, 150, .12, .35 * heavy, { at: .045, prio: PRIO.ui }); });
  },
  respawn() {
    [300, 450, 600, 900].forEach((f, i) => tone('sine', f, f * 1.05, .3, .16, i * .07, 0, PRIO.ui));
    burst('bandpass', 400, 4200, .55, .22, { q: 1.2, wet: true, prio: PRIO.ui });
  },
  whizz(pan = 0) {                          // صفير طلقة عدّت جنبك: بتعدّي من جنب لجنب
    lootDuck(); if (!ac || !admit(PRIO.big)) return; const t = ac.currentTime, len = .24;
    const s = ac.createBufferSource(); s.buffer = noise; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 4; f.frequency.setValueAtTime(3600, t); f.frequency.exponentialRampToValueAtTime(900, t + len);
    const g = ac.createGain(); g.gain.setValueAtTime(.0008, t); g.gain.exponentialRampToValueAtTime(.55, t + .05); g.gain.exponentialRampToValueAtTime(.0008, t + len);
    const nodes = [s, f, g]; let n = s.connect(f).connect(g); const p = panNode(pan || .01);
    if (p) { p.pan.setValueAtTime(clamp(pan || .5, -1, 1), t); p.pan.linearRampToValueAtTime(-clamp(pan || .5, -1, 1) * .6, t + len); n = n.connect(p); nodes.push(p); }
    n.connect(out); reg(s, PRIO.big, len, nodes, g); s.start(t, Math.random()); s.stop(t + len + .02);
    tone('sine', 2600, 1200, .1, .1, 0, pan, PRIO.big);
  },
  flashbang() {
    const calm = typeof document !== 'undefined' && document.body && document.body.classList.contains('calm'), k = calm ? .6 : 1;
    sfx.blast(.9 * k);
    if (!ac) return; const t = ac.currentTime;
    for (const [f, v] of [[3150, .1], [4700, .07], [6200, .04]]) {
      if (!admit(PRIO.big)) break;
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t + .05); g.gain.linearRampToValueAtTime(v * k, t + .12); g.gain.setTargetAtTime(0, t + 1.2, 1.1);
      o.connect(g).connect(out); reg(o, PRIO.big, 5, [o, g], g); o.start(t); o.stop(t + 5.5);
    }
    muffle(.85, 40); setTimeout(() => muffle(.35, 900), 700); setTimeout(() => muffle(0, 1200), 2800);
  },
  heart, muffle, duck,
  loot: lootSfx,
  // الانفجار على مسافة (اختياري): حجم وفلتر وتأخير حسب المتر
  explosion(dist = 0, pan = 0) {
    if (!ac) return; const d = Math.max(0, dist);
    viaBus({ vol: clamp(1 / (1 + d / 14), .12, 1), pan, lp: clamp(14000 / (1 + d / 6), 600, 14000), delay: Math.min(d / 343, .4) }, () => sfx.blast(1));
  },
  stats: () => ({ state: ac ? ac.state : 'none', load: state, voices: voices.size, peakVoices, buffers: Object.keys(bufs).length, manifest: !!man, bytes: man ? man.total_bytes : 0 }),
  tap: () => { if (!tap) return 0; const a = new Float32Array(tap.fftSize); tap.getFloatTimeDomainData(a); let m = 0; for (const v of a) m = Math.max(m, Math.abs(v)); return m; },
  // ت7: ارتطام الطلقة بالسطح (js/fx/surf.js، ورا ‎?surf=1 بس: من غيره محدش بينده عليها). متولّد بالكود، وبيعدّي على out زي الباقي فبيتكتم ويتكتم مع muffle.
  // kind: spark شرار على حاجة ناشفة، puff نفخة بودرة، dust غبار. بيتأخر 25 مللي عن الطلقة (وصول الرصاصة)، وأهدى من صوت الإصابة
  surf(kind, vol = 1) {
    if (!ac) return; const j = .9 + Math.random() * .2, v = .3 * clamp(vol, 0, 1.5), o = { prio: PRIO.misc, at: .025 };
    if (kind === 'spark') { burst('highpass', 5600 * j, 2800, .045, v, o); tone('triangle', 3300 * j, 1500 * j, .11, v * .3, .03, 0, PRIO.misc); }
    else if (kind === 'puff') { burst('bandpass', 1400 * j, 450, .1, v * 1.1, { ...o, q: 1.1 }); burst('lowpass', 650, 110, .14, v * .55, o); }
    else { burst('bandpass', 2300 * j, 650, .06, v, { ...o, q: 1.4 }); tone('sine', 240 * j, 85, .08, v * .5, .025, 0, PRIO.misc); }
  },
};
function genShot({ body, crack, len, boom }, k = 1) {
  const j = .94 + Math.random() * .12;
  burst('highpass', crack * j, crack * .6, .035, .5 * k, { prio: PRIO.own });
  burst('lowpass', crack * 1.6 * j, body * 1.5, len, .9 * k, { wet: true, prio: PRIO.own });
  tone('triangle', body * 1.5 * j, body * .3, len * 1.1, .55 * boom * k, 0, 0, PRIO.own);
  burst('lowpass', 520, 90, len * 3, .28 * boom * k, { at: .02, wet: true });
}
function haveMech(id, name) { const w = man && man.weapons[id], p = w && (w.mech[name] || w.mech.bolt); return !!(p && bufs[p]); }
function idOf(snd) { for (const id in byId) if (byId[id].snd === snd) return id; return null; }

// ---------- الهزّة ----------
// جدول واحد لكل أنماط الهزّة. الرقم = مللي ثانية، والنمط [هزّة، سكوت، هزّة...]. المعنى ثابت: طول الهزّة = تقل الحدث، وعددها = نوعه.
//   طلقة: نبضة واحدة بوزن السلاح (من RECOIL[id].buzz في js/viewmodel/recoil.js، منسوخة هنا عشان audio.js مايستوردش three).
//   إصابة خصم: نبضة قصيرة (طرف أخف من جسم). راس: 3 نبضات طالعة. درع: نبضتين خفاف. كسر درع: طالعة بآخرها أقوى. قتل: «دم-دووم».
//   اتصبت: هزّة طويلة واحدة بعدها قصيرة (أتقل حاجة عند اللاعب). مت: أطول واحدة. صفير طلقة: نقرة 20.
//   الخزنة فاضية: نبضتين قصار. آخر طلقة: ثلاث نبضات. القفل (dataset.buzz = '0') بيمسك الكل عن طريق buzz().
export const HAPTIC = {
  shot: { kaser: 18, dabbour: 10, hoga: [70], saqr: [90, 30, 30], gabbar: 28, ladgha: 12, sahm: 14, zelzal: 24, _: 16 },
  limb: 14, hit: 18, head: [20, 24, 26], shield: [10, 16, 10], broke: [16, 18, 34], kill: [35, 30, 70],
  hurt: [70, 30, 50], hurtShield: [28, 24, 22], dead: [180, 70, 120], whizz: 20,
  dry: [8, 40, 8], empty: [14, 36, 14, 36, 14], respawn: [30, 40, 30], heal: [10, 60, 10], blast: [120, 40, 80],
};
// أقصى 10 بدايات في أي ثانية للكل، و7 بس لغير المهم: اتصبت وقتل ومت (kill وhurt وhurtShield وdead) محجوز لهم 3 مايتبلعوش أبدًا.
// الإصابة (limb hit head shield whizz) بتكسب على هزّة الطلقة اللي بدأت قبلها بأقل من 90ms (shoot بينده الاتنين متزامن): navigator.vibrate الجديد بيلغي القديم، فالطلقة بتتشال من العدّ وبتتبدّل. وطلقة بعد إصابة بأقل من 90ms بتتسقط عشان ماتلغيهاش. وبين طلقتين أو إصابتين 90ms على الأقل.
const HZ = { cap: 10, soft: 7, gap: 90, crit: new Set(['kill', 'hurt', 'hurtShield', 'dead']), conf: new Set(['limb', 'hit', 'head', 'shield', 'whizz']) };
let hzLog = [], hzPend = 0;
export function haptic(kind, id) {
  if (typeof kind !== 'string' || !Object.hasOwn(HAPTIC, kind)) return false;
  let pat = HAPTIC[kind]; if (kind === 'shot') pat = Object.hasOwn(pat, id) ? pat[id] : pat._;
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now(), cls = kind === 'shot' ? 's' : HZ.conf.has(kind) ? 'c' : HZ.crit.has(kind) ? 'k' : 'o';
  hzLog = hzLog.filter(t => now - t[0] < 1000);
  const last = hzLog[hzLog.length - 1], near = last && now - last[0] < HZ.gap, swap = cls === 'c' && near && last[1] === 's' && !!hzPend;
  if (hzLog.length - (swap ? 1 : 0) >= (cls === 'k' ? HZ.cap : HZ.soft)) return false;
  if (near && !swap && ((cls === 's' && last[1] !== 'k') || (cls === 'c' && last[1] === 'c'))) return false;
  if (swap) hzLog.pop();
  hzLog.push([now, cls]);
  // هزّة الطلقة بتتأجّل لآخر نفس اللحظة: لو إصابة جت متزامنة (shoot ← feel.fire) بتلغيها قبل ما تتبعت، فمفيش نداءين ورا بعض لـvibrate
  if (cls === 's') { clearTimeout(hzPend); hzPend = setTimeout(() => { hzPend = 0; buzz(pat); }, 0); return pat; }
  if (cls !== 's' && hzPend) { clearTimeout(hzPend); hzPend = 0; if (!swap) { const i = hzLog.findLastIndex(t => t[1] === 's'); if (i >= 0) hzLog.splice(i, 1); } }   // أي حدث أهم (إصابة، قتل، اتصبت...) بيبدّل الطلقة المتأجّلة
  buzz(pat); return pat;
}
haptic._reset = () => { hzLog = []; clearTimeout(hzPend); hzPend = 0; };
// القديم: buzz(ms) مباشر. بيحترم القفل. بيرجّع false لو مفيش اهتزاز.
export const buzz = p => { try { if (globalThis.document?.body?.dataset.buzz === '0') return false; return platform.buzz(p); } catch { return false; } };
