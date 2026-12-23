// aud-fx: لو clip.frame() رمت (MediaRecorder بيرمي وقت قطع الدوّار)، الاستثناء بيطلع من cine.end() لحلقة الفريم في main.js، وحلقة الفريم مافيهاش try وrequestAnimationFrame آخر سطر فيها: اللعبة بتقف.
// node tests/aud-fx-clip.mjs   (node بس، مفيش متصفح. three من vendor/ وclipui بديل من غير DOM)
import { register } from 'node:module'; import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(s, c, n) { if (s === 'three') return { url: 'file://${root}vendor/three.module.min.js', shortCircuit: true }; if (/clipui\\.js$/.test(s)) return { url: 'data:text/javascript,export class ClipUI { constructor(){} tick(){} saved(){} gone(){} shelf(){} note(){} }', shortCircuit: true }; return n(s, c); }`));
let bad = 0; const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v)); };
// بيئة المتصفح الدنيا
globalThis.location = { search: '' }; globalThis.localStorage = { getItem: () => null, setItem() { }, removeItem() { } }; Object.defineProperty(globalThis, 'navigator', { value: { vendor: '', userAgent: '', webdriver: false }, configurable: true });
globalThis.addEventListener = () => { }; globalThis.document = { addEventListener() { }, body: { dataset: {}, classList: { contains: () => false } }, createElement: () => ({ getContext: () => ({}), captureStream: () => ({ getTracks: () => [], addTrack() { } }) }) };
let made = 0, boom = false;
globalThis.MediaRecorder = class { static isTypeSupported() { return true; } constructor() { if (boom) { const e = new Error('Failed to construct MediaRecorder'); e.name = 'NotSupportedError'; throw e; } made++; this.state = 'inactive'; } start() { this.state = 'recording'; } stop() { this.state = 'inactive'; setTimeout(() => this.onstop?.(), 0); } };
const stream = { getTracks: () => [], getAudioTracks: () => [], addTrack() { } };
const canvas = { width: 640, height: 360, captureStream: () => stream };
const { Clip } = await import('../js/cine/clip.js');
const mk = () => { const c = new Clip({ canvas, on: true, mode: 2, onrec() { } }, { back: true, rec: true }); c.fr.base = 16; c.guard = false; return c; };
let T = 1000; const performance0 = performance.now.bind(performance); performance.now = () => T;
{ // الدوّار شغّال، وبعد 5 ثواني قطع القطعة بيحاول يعمل MediaRecorder جديد وبيرمي
  const c = mk(); c.frame(); check('الدوّار بدأ', !!c.cur && made === 1, { made }); T += 5100; boom = true;
  let err = null; try { c.frame(); } catch (e) { err = e.name; }
  check('clip.frame() مابترميش لما MediaRecorder يرمي (غير كده cine.end ← main.frame بيموّتوا اللعبة)', !err, err);
  let again = null; try { for (let i = 0; i < 6; i++) { T += 16; c.frame(); } } catch (e) { again = e.name; } check('ومابتفضلش ترمي كل فريم بعدها', !again, again);
  check('بعد فشل متكرر التسجيل بيقف لوحده (ok=false والدوّار اتقفل) واللعبة تكمّل', c.ok === false && !c.cur, { ok: c.ok, cur: !!c.cur }); boom = false;
}
{ // السياق: الحلقة مافيهاش حماية، وrequestAnimationFrame آخر حاجة
  const m = readFileSync(root + 'js/main.js', 'utf8'), i = m.indexOf('function frame(now)'), j = m.indexOf('requestAnimationFrame(frame)', i), body = m.slice(i, j);
  const cl = readFileSync(root + 'js/cine/clip.js', 'utf8');
  check('clip.frame() بتمسك استثناءها هي (cine.end بينده عليها من غير حماية)', /\n  frame\(\) \{ try \{/.test(cl));
}
performance.now = performance0; console.log(bad ? `فشل ${bad}` : 'كله نجح'); process.exit(bad ? 1 : 0);
