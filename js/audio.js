// كل الأصوات متولّدة بالكود، مفيش أي ملف صوت خارجي.
let ac, out, noise, verb;
export function unlock() {
  if (ac) { ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC();
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
  out = ac.createGain(); out.gain.value = .9; out.connect(comp).connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ac.createBuffer(2, ac.sampleRate * .9, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 4.5); }
  verb = ac.createConvolver(); verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = .35; verb.connect(vg).connect(out);
  ac.resume();
}
const env = (g, t, peak, len) => { g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); };
function burst(type, f0, f1, len, vol, { q = .8, at = 0, wet = false, pan = 0 } = {}) {
  if (!ac) return; const t = ac.currentTime + at;
  const s = ac.createBufferSource(); s.buffer = noise; s.loop = true;
  const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len);
  const g = ac.createGain(); env(g, t, vol, len);
  let last = s.connect(f).connect(g);
  if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; last = last.connect(p); }
  last.connect(out); if (wet) last.connect(verb);
  s.start(t, Math.random()); s.stop(t + len + .02);
}
function tone(type, f0, f1, len, vol, at = 0, pan = 0) {
  if (!ac) return; const t = ac.currentTime + at;
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); env(g, t, vol, len);
  let last = o.connect(g);
  if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; last = last.connect(p); }
  last.connect(out); o.start(t); o.stop(t + len + .02);
}
export const sfx = {
  shot({ body, crack, len, boom }) {
    const j = .94 + Math.random() * .12;
    burst('highpass', crack * j, crack * .6, .035, .5);
    burst('lowpass', crack * 1.6 * j, body * 1.5, len, .9, { wet: true });
    tone('triangle', body * 1.5 * j, body * .3, len * 1.1, .55 * boom);
    burst('lowpass', 520, 90, len * 3, .28 * boom, { at: .02, wet: true });
  },
  dry() { burst('bandpass', 3200, 2400, .03, .3, { q: 4 }); },
  magOut() { burst('bandpass', 1800, 900, .07, .45, { q: 3 }); tone('square', 190, 110, .04, .06); },
  magIn() { burst('bandpass', 1300, 2600, .06, .55, { q: 3 }); tone('square', 120, 90, .05, .1); },
  bolt() { burst('bandpass', 2600, 1600, .05, .5, { q: 3 }); burst('bandpass', 1500, 3000, .05, .5, { q: 3, at: .09 }); },
  swap() { burst('bandpass', 900, 2200, .09, .3, { q: 2 }); },
  hit() { tone('square', 1500, 1100, .05, .12); },
  head() { tone('square', 2100, 1500, .06, .16); tone('sine', 3200, 2600, .16, .16, .04); },
  kill() { [660, 880, 1320].forEach((f, i) => tone('triangle', f, f * .98, .16, .22, i * .07)); },
  hurt() { burst('lowpass', 700, 120, .18, .8); tone('sine', 120, 45, .2, .6); },
  dead() { tone('sawtooth', 260, 50, .9, .25); burst('lowpass', 900, 60, .8, .5, { wet: true }); },
  heal() { [420, 560, 740].forEach((f, i) => tone('sine', f, f * 1.02, .2, .2, i * .09)); },
  wave() { [220, 220, 330].forEach((f, i) => tone('sawtooth', f, f, .16, .13, i * .18)); },
  charge(pan) { tone('sine', 300, 1300, .9, .16, 0, pan); },
  bolt2(pan) { tone('sawtooth', 900, 160, .3, .18, 0, pan); },
  boom(pan = 0) { burst('lowpass', 1800, 60, .7, .9, { wet: true, pan }); tone('sine', 110, 30, .5, .6, 0, pan); },
  pin() { burst('bandpass', 4200, 3000, .04, .4, { q: 6 }); tone('triangle', 2400, 1900, .07, .12, .05); },
  blast(vol = 1) { burst('lowpass', 2600, 45, 1.1, 1 * vol, { wet: true }); burst('highpass', 1800, 500, .12, .5 * vol); tone('sine', 95, 24, .9, .9 * vol); },
  hiss() { burst('bandpass', 5200, 1400, 1.3, .35, { q: .7, wet: true }); },
  beep(hi) { tone('square', hi ? 1100 : 700, hi ? 1100 : 700, .1, .12); },
};
export const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch { } };
