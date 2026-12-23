// sharp-old (ج-عين، مراجعة Fable البند 1): حكم 0.9.2 اللي مابيعدّيش على recall بياخد قاعدة القرعة (who.oldGate) لما EYE2.alike مفتوح.
// give(…,'old') وsuper.fire (الموبايل القديم، tier 'old') وeye.cue.gateOld (main.js). alike مقفول = نفس الحكم بالحرف (نفس الـobject). node بس، من غير متصفح
import { EYE2 } from '../js/eye/flags.js';
const { Sharp } = await import('../js/eye/sharp.js');
let n = 0, f = 0; const ok = (name, c, x) => { n++; if (!c) { f++; console.log('FAIL', name, JSON.stringify(x)); } };
const P = c => ({ v: 1, dev: 1, all: [[...c, 1]], up: [[...c, 1]], low: [[...c, 1]], rgb: [[1, 2, 3, 1]], n: 1000, k: 3 });
const det = pals => ({ close: () => ({ place: 'private', down: [] }), roster: Object.entries(pals).map(([id, pal]) => ({ id, sig: { pal } })), tracks: [], map: null });
const twins = det({ A: P([.6, .2, .1]), B: P([.61, .2, .1]) }), apart = det({ A: P([.6, .2, .1]), B: P([.5, -.2, .15]) });
const mk = d => { const s = Object.create(Sharp.prototype); s.det = d; s.stat = { by: { old: 0 }, press: 0, back: {} }; Object.defineProperty(s, 'on', { value: false }); return s; };
const H = () => ({ status: 'enemy', who: { id: 'A' }, zone: 'body', dist: 3, lock: 'look' });
const give = (s, h) => { let got; s.give({ done: x => { got = x; } }, h, 'old'); return got; };
// give 'old'
EYE2.alike = true; let v = give(mk(twins), H()); ok('give old + توأمين + alike = مش متأكد مين، مفيش ضرر', v.status === 'unsure' && v.doubt === 'coin' && !v.who, v);
v = give(mk(apart), H()); ok('give old + لبس مختلف + alike = الحكم زي ما هو', v.status === 'enemy' && v.who.id === 'A', v);
EYE2.alike = false; let h = H(); ok('give old + alike مقفول = نفس الحكم بالحرف', give(mk(twins), h) === h);
// الموبايل القديم: fire → super.fire (Cue) بيرجّع حكمه في done
const Cue = Object.getPrototypeOf(Sharp.prototype), fire0 = Cue.fire; let out = H(); Cue.fire = function (w, sp, done) { done(out); return true; };
const fire = s => { let got = 'none'; s.pressT = () => 0; s.fire({ id: 'p' }, 0, x => { got = x; }); return got; };
EYE2.alike = true; v = fire(mk(twins)); ok('موبايل قديم (tier old) + توأمين + alike = مش متأكد مين', v.status === 'unsure' && v.doubt === 'coin', v);
out = null; ok('موبايل قديم: مفيش حكم = null', fire(mk(twins)) === null); out = H();
EYE2.alike = false; h = out; ok('موبايل قديم + alike مقفول = نفس الحكم بالحرف', fire(mk(twins)) === h); Cue.fire = fire0;
// main.js: eye.cue.gate(eye.shoot(...))
EYE2.alike = true; v = mk(twins).gateOld(H()); ok('gateOld (main.js، الموبايل القديم) = مش متأكد', v.status === 'unsure');
ok('gateOld: حكم عدّى على الاعتقاد (why) = زي ما هو', mk(twins).gateOld({ ...H(), why: 'keep' }).status === 'enemy'); ok('gateOld: null = null', mk(twins).gateOld(null) === null);
EYE2.alike = false; h = H(); ok('gateOld + alike مقفول = نفس الحكم بالحرف', mk(twins).gateOld(h) === h);
console.log(`${n - f}/${n}`); process.exit(f ? 1 : 0);
