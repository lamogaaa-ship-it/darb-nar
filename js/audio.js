// صوت «ضرب نار».
// طبقتين: (1) ملفات MP3 صغيرة في assets/audio بتتحمّل متأخر بعد أول لمسة، (2) صوت متولّد بالكود دايمًا موجود
// كبديل لو الملف ماوصلش أو لسه ماتفكش. أصوات العقد الجديدة (درع، قتل، رجوع، صفير، فلاش، نبض، كتم) متولّدة بالكود.
// نفس الملف بيشتغل في المتصفح وفي WebView (Android System WebView وWKWebView): مفيش اعتماد على window.Capacitor.
import { platform } from './platform.js';
import { byId } from './weapons.js';

let ac, out, muf, comp, tap, noise, verb, dest, T0 = 0;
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
  out = ac.createGain(); out.gain.value = .85; out.connect(muf).connect(comp).connect(lim).connect(ac.destination);
  tap = ac.createAnalyser(); tap.fftSize = 2048; lim.connect(tap);   // للاختبارات بس (مابيطلعش صوت)
  dest = out;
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
  if (ac) { if (ac.state !== 'running') { ac.resume?.(); nudge(); } return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  session(); wire();
  try { ac = new AC({ latencyHint: 'interactive' }); } catch { ac = new AC(); }
  build();
  // iOS بيفتح الصوت لما نشغّل حاجة جوه اللمسة نفسها
  try { const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, ac.sampleRate); s.connect(ac.destination); s.start(0); } catch { }
  ac.resume?.();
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
function viaBus({ vol = 1, pan = 0, lp = 22000, delay = 0 }, fn) {
  const g = ac.createGain(); g.gain.value = vol; const nodes = [g]; let n = g;
  if (lp < 20000) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; n = n.connect(f); nodes.push(f); }
  const p = panNode(pan); if (p) { n = n.connect(p); nodes.push(p); }
  n.connect(out); const od = dest, ot = T0; dest = g; T0 = delay;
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
    const ids = [...new Set([...prefer, ...Object.keys(man.weapons)])].filter(i => man.weapons[i]);
    let bad = await pool(Object.values(man.hits || {}).flat());
    for (const id of ids) { bad += await pool(filesOf(id)); await idle(); }
    state = bad ? 'partial' : 'ready'; if (bad) failedAt = performance.now();
  } catch (e) { state = 'failed'; failedAt = performance.now(); }
  return state;
}
function retryLater(id) { if ((state === 'failed' || state === 'partial') && performance.now() - failedAt > 15000) { state = 'idle'; run([id].filter(Boolean)); } }

// ---------- أصوات السلاح ----------
const pick = (arr, key) => {
  if (arr.length < 2) return arr[0]; let i; do { i = Math.random() * arr.length | 0; } while (i === lastShot[key]); return arr[lastShot[key] = i];
};
// buf: ملف. بيتشغّل بالحجم والفلتر والاتجاه والتأخير. بيرجّع الـvoice
function play(path, { gain = 1, pan = 0, lp = 0, at = 0, rate = 1, wet = 0, prio = PRIO.misc, others = false, fadeIn = 0 } = {}) {
  const b = bufs[path]; if (!ac || !b || !admit(prio, others)) return null;
  const t = ac.currentTime + at, s = ac.createBufferSource(); s.buffer = b; s.playbackRate.value = rate;
  const g = ac.createGain(); const nodes = [s, g]; let n = s;
  if (lp && lp < 20000) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = .5; n = n.connect(f); nodes.push(f); }
  n = n.connect(g);
  if (fadeIn) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + fadeIn); } else g.gain.value = gain;
  const p = panNode(pan); if (p) { n = n.connect(p); nodes.push(p); }
  n.connect(out);
  if (wet) { const wg = ac.createGain(); wg.gain.value = wet; g.connect(wg).connect(verb); nodes.push(wg); }
  const v = reg(s, prio, b.duration / rate + at, nodes, g, others); s.start(t); return v;
}
// صوت الإصابة (assets/audio/hits). بيتأخر 45 مللي عن الطلقة عشان يتسمع لوحده مش جوّاها. false = الملف لسه ماوصلش: شغّل المتولّد
function tick(kind, gain, rate = 1) { const a = man?.hits?.[kind]?.filter(p => bufs[p]); if (!a?.length) return false; play(pick(a, 'hit-' + kind), { gain, rate, at: .045, prio: PRIO.ui }); return true; }
function fadeOut(v, ms = 60) { if (!v) return; try { v.g.gain.setTargetAtTime(0, ac.currentTime, ms / 3000); v.src.stop(ac.currentTime + ms / 1000 + .05); } catch { } }

function gun(id, { own = true, dist = 0, pan = 0 } = {}) {
  if (!ac) return; curId = id;
  const w = man && man.weapons[id], snd = byId[id] && byId[id].snd;
  const d = Math.max(0, +dist || 0);
  const have = w && w.shot.some(p => bufs[p]);
  if (!have) {
    retryLater(id);
    if (!snd) return;
    if (own) { genShot(snd); return; }
    if (!admit(PRIO.others, true)) return;
    const att = 1 / (1 + d / 9);
    viaBus({ vol: clamp(att, .05, 1) * (d > 45 ? .6 : 1), pan, lp: clamp(16000 / (1 + d / 4), 800, 16000), delay: Math.min(d / 343, .3) }, () => genShot(snd, .8));
    return;
  }
  const shots = w.shot.filter(p => bufs[p]), close = pick(shots, id);
  if (own) {
    play(close, { gain: w.gain, prio: PRIO.own, wet: .12 });
    if (w.tail && bufs[w.tail]) { fadeOut(lastTail[id], 70); lastTail[id] = play(w.tail, { gain: w.tailGain * .32, at: .012, prio: PRIO.misc, fadeIn: .02 }); }
    return;
  }
  // غيرك: الحجم بيقل مع المسافة، الحدة بتروح (فلتر)، الذيل بيزيد نسبيًا، والصوت بيتأخر (سرعة الصوت، بحد أقصى .3 ثانية). بعد 45م مكتوم.
  const att = 1 / (1 + d / 9), far = d > 45 ? .6 : 1, fc = clamp(16000 / (1 + d / 4), 800, 16000), delay = Math.min(d / 343, .3);
  if (!admit(PRIO.others, true)) return;
  play(close, { gain: w.gain * clamp(att, .04, 1) * far, pan, lp: fc, at: delay, prio: PRIO.others, others: true, wet: clamp(d / 60, 0, .5) });
  if (w.tail && bufs[w.tail]) {
    fadeOut(lastTail[id + ':o'], 70);
    lastTail[id + ':o'] = play(w.tail, { gain: w.tailGain * clamp(.25 + d / 40, .25, 1) * clamp(att * 1.8, .06, 1) * far, pan, lp: fc * .7, at: delay + .012, prio: PRIO.others, others: true, fadeIn: .02 });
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

// ---------- الواجهة ----------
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
  hit(limb) { if (!tick('body', limb ? .95 : 1.25, limb ? .86 : 1)) tone('square', 1500, 1100, .05, .12, 0, 0, PRIO.ui); },
  head() { if (tick('head', 1.15)) return; tone('square', 2100, 1500, .06, .16, 0, 0, PRIO.ui); tone('sine', 3200, 2600, .16, .16, .04, 0, PRIO.ui); },
  kill() { [660, 880, 1320].forEach((f, i) => tone('triangle', f, f * .98, .16, .22, i * .07, 0, PRIO.ui)); },
  hurt(pan = 0) { burst('lowpass', 700, 120, .18, .8, { pan, prio: PRIO.big }); tone('sine', 120, 45, .2, .6, 0, pan, PRIO.big); },
  dead() { tone('sawtooth', 260, 50, .9, .25, 0, 0, PRIO.big); burst('lowpass', 900, 60, .8, .5, { wet: true, prio: PRIO.big }); },
  heal() { [420, 560, 740].forEach((f, i) => tone('sine', f, f * 1.02, .2, .2, i * .09, 0, PRIO.ui)); },
  wave() { [220, 220, 330].forEach((f, i) => tone('sawtooth', f, f, .16, .13, i * .18)); },
  charge(pan) { tone('sine', 300, 1300, .9, .16, 0, pan); },
  bolt2(pan) { tone('sawtooth', 900, 160, .3, .18, 0, pan); },
  boom(pan = 0) { burst('lowpass', 1800, 60, .7, .9, { wet: true, pan, prio: PRIO.big }); tone('sine', 110, 30, .5, .6, 0, pan, PRIO.big); },
  pin() { burst('bandpass', 4200, 3000, .04, .4, { q: 6, prio: PRIO.ui }); tone('triangle', 2400, 1900, .07, .12, .05, 0, PRIO.ui); },
  blast(vol = 1) { burst('lowpass', 2600, 45, 1.1, 1 * vol, { wet: true, prio: PRIO.big }); burst('highpass', 1800, 500, .12, .5 * vol, { prio: PRIO.big }); tone('sine', 95, 24, .9, .9 * vol, 0, 0, PRIO.big); },
  hiss() { burst('bandpass', 5200, 1400, 1.3, .35, { q: .7, wet: true }); },
  beep(hi) { tone('square', hi ? 1100 : 700, hi ? 1100 : 700, .1, .12, 0, 0, PRIO.ui); },

  // --- عقد قسم 5 ---
  load(prefer = []) {                       // تحميل متأخر. لو الملف ماوصلش يفضل الصوت المتولّد
    const ids = Array.isArray(prefer) ? prefer : [prefer];
    if (state === 'ready') return Promise.resolve(state);
    if (!ac) return new Promise(res => { const o = wantLoad; wantLoad = () => { o && o(); run(ids).then(res); }; });
    return run(ids);
  },
  gun, cue,
  use(id) { curId = id; },                  // السلاح اللي في الإيد (بيستخدمه magOut/magIn/bolt القدام)
  crack() { if (!tick('crack', 1.05)) sfx.shield(); },   // درعه اتكسر
  shield(mine) {                            // mine: درعي أنا اللي اتضرب، وصوته غير تأكيد إصابتي لغيري
    if (!mine && tick('shield', 1.05)) return;
    burst('highpass', 3500, 1800, .14, .5, { prio: PRIO.ui }); tone('triangle', 2400, 700, .35, .22, 0, 0, PRIO.ui);
    tone('sawtooth', 1900, 300, .28, .12, .03, 0, PRIO.ui); tone('sine', 5200, 2600, .22, .1, .06, 0, PRIO.ui);
  },
  killShot(w) {                             // ضربة القتل: ping التأكيد + دقّة تقيلة حسب وزن السلاح
    const id = typeof w === 'string' ? w : w && w.id, heavy = id === 'saqr' || id === 'hoga' ? 1 : id === 'gabbar' ? .8 : .55;
    if (!tick('kill', 1.1)) [880, 1320, 1760].forEach((f, i) => tone('triangle', f, f * .98, .15, .2, i * .06, 0, PRIO.ui));
    tone('sine', 150, 45, .22, .55 * heavy, 0, 0, PRIO.ui); burst('lowpass', 900, 150, .12, .35 * heavy, { prio: PRIO.ui });
  },
  respawn() {
    [300, 450, 600, 900].forEach((f, i) => tone('sine', f, f * 1.05, .3, .16, i * .07, 0, PRIO.ui));
    burst('bandpass', 400, 4200, .55, .22, { q: 1.2, wet: true, prio: PRIO.ui });
  },
  whizz(pan = 0) {                          // صفير طلقة عدّت جنبك: بتعدّي من جنب لجنب
    if (!ac || !admit(PRIO.big)) return; const t = ac.currentTime, len = .24;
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
  heart, muffle,
  // الانفجار على مسافة (اختياري): حجم وفلتر وتأخير حسب المتر
  explosion(dist = 0, pan = 0) {
    if (!ac) return; const d = Math.max(0, dist);
    viaBus({ vol: clamp(1 / (1 + d / 14), .12, 1), pan, lp: clamp(14000 / (1 + d / 6), 600, 14000), delay: Math.min(d / 343, .4) }, () => sfx.blast(1));
  },
  stats: () => ({ state: ac ? ac.state : 'none', load: state, voices: voices.size, peakVoices, buffers: Object.keys(bufs).length, manifest: !!man, bytes: man ? man.total_bytes : 0 }),
  tap: () => { if (!tap) return 0; const a = new Float32Array(tap.fftSize); tap.getFloatTimeDomainData(a); let m = 0; for (const v of a) m = Math.max(m, Math.abs(v)); return m; },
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

// الهزة: من platform (Capacitor Haptics في التطبيق، navigator.vibrate في المتصفح). مابترميش error.
export const buzz = p => { try { if (globalThis.document?.body?.dataset.buzz === '0') return false; return platform.buzz(p); } catch { return false; } };
