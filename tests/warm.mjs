// تسخين الرسم (js/cine/warm.js) من غير متصفح: node tests/warm.mjs
// renderer مزيّف بيعدّ الرفع (initTexture) والتجميع (compile)، وgun.js وweapons.js مستبدلين بسلاحين مصنوعين. بيشيّك:
//   lean (جهاز ضعيف): مفيش ولا texture بتترفع في اللوبي (زي من غير تسخين)، والـprograms للسلاح المختار بس
//   الإلغاء: الخروج من اللوبي للرئيسية بيفضّي الطابور، والرجوع بيكمّل
//   مفيش مؤقّت كل ثانية برّه اللوبي
//   بعد ضياع الكارت ورجوعه: القنبلة والسكوب بيتسخّنوا تاني
import { registerHooks } from 'node:module';
const stub = { 'gun.js': 'export const loadGun = w => globalThis.__load(w);', 'weapons.js': 'export const byId = globalThis.__byId;' };
registerHooks({ resolve(s, c, next) { const k = Object.keys(stub).find(k => s === '../' + k && /cine\/warm\.js/.test(c.parentURL || '')); return k ? { url: 'data:text/javascript,' + encodeURIComponent(stub[k]), shortCircuit: true } : next(s, c); } });

let bad = 0; const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
// ---------- المتصفح المزيّف ----------
const observers = []; globalThis.MutationObserver = class { constructor(f) { this.f = f; } observe() { observers.push(this); } disconnect() { observers.splice(observers.indexOf(this) >>> 0, 1); } };
globalThis.document = { body: { dataset: { screen: 'lobby', q: '2' } }, hidden: false };
const screen = s => { document.body.dataset.screen = s; for (const o of [...observers]) o.f([{ attributeName: 'data-screen' }]); };
let mem; Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { get deviceMemory() { return mem; } } });
globalThis.requestAnimationFrame = f => setTimeout(f, 1);
const T0 = globalThis.setTimeout; let ticks = 0; globalThis.setTimeout = (f, ms, ...a) => { if (ms === 1000) ticks++; return T0(f, ms, ...a); };

const tex = n => ({ isTexture: true, name: n, image: { width: 4, height: 4 } });
const mesh = n => { const t = tex(n + '.nrm'), m = { name: n, map: tex(n + '.map'), normalMap: t, userData: { nrm: t } }; const o = { isMesh: true, name: n, material: m, traverse(f) { f(o); } }; return o; };
const guns = { kaser: mesh('kaser'), ladgha: mesh('ladgha') };
globalThis.__byId = { kaser: { id: 'kaser' }, ladgha: { id: 'ladgha' } };
globalThis.__load = async w => guns[w.id];
const { Prime } = await import('../js/cine/warm.js');

function world() {
  const up = [], calls = [], comp = [], compAt = [], props = new WeakMap(), progs = new Map(), lost = { v: false }, el = new EventTarget();
  const r = { domElement: el, info: { memory: { textures: 0 }, programs: [] }, getContext: () => ({ isContextLost: () => lost.v }), properties: { get: m => props.get(m) || (props.set(m, {}), props.get(m)) },
    initTexture(t) { calls.push([performance.now(), t.name]); if (up.includes(t)) return; up.push(t); r.info.memory.textures++; },
    compile(o, cam, s) { const m = o.material, k = `${m.name}|${s.environment?.name}|${m.normalMap ? 1 : 0}`; comp.push(m.name); compAt.push([performance.now(), m.name]); if (!progs.has(k)) { const p = { k, isReady: () => true, getUniforms() { }, getAttributes() { } }; progs.set(k, p); r.info.programs.push(p); } r.properties.get(m).currentProgram = progs.get(k); return new Set([m]); } };
  const studio = { name: 'studio' }, room = { name: 'room' }, nade = mesh('nade'), scope = mesh('scope');
  const gun = { env: studio, scene: { environment: studio }, cam: {}, arm: async () => { }, toss: { parts: 1, g: nade }, scope: { body: scope }, holo: null };
  const pc = { level: 2, log: [] }, cine = { r, env: () => room };
  const reset = () => { up.length = 0; r.info.memory.textures = 0; progs.clear(); r.info.programs.length = 0; };
  return { r, up, calls, comp, compAt, gun, pc, cine, lost, el, reset, names: () => up.map(t => t.name.split('.')[0]), o: { gun, pc, eye: { cue: { calm: true } }, ids: () => ['kaser', 'ladgha'] } };
}
const idle = async (p, ms = 3000) => { const t = Date.now(); while ((p.busy || p.timer) && Date.now() - t < ms) await new Promise(r => T0(r, 5)); };
const wait = ms => new Promise(r => T0(r, ms));
const done = () => { for (const o of [...observers]) o.disconnect?.(); };

// عادي (ذاكرة معروفة > 3 جيجا): السلاحين والقنبلة والسكوب بيترفعوا
{ screen('lobby'); mem = 8; const W = world(), p = new Prime(W.cine); p.bind(W.o); await idle(p);
  const n = new Set(W.names()); check('عادي: السلاحين والقنبلة والسكوب اترفعوا', ['kaser', 'ladgha', 'nade', 'scope'].every(k => n.has(k)), [...n]); p.stop?.(); done(); }

// lean: ذاكرة 2 جيجا، الدرجة 0، أو المنظّم نزّل قبل كده
for (const [name, set] of [['deviceMemory 2', W => { mem = 2; }], ['الدرجة 0', W => { document.body.dataset.q = '0'; W.pc.level = 0; }], ['المنظّم نزّل في الجلسة', W => { W.pc.level = 1; W.pc.log.push({ from: 2, to: 1, why: 'slow' }); }]]) {
  screen('lobby'); mem = undefined; document.body.dataset.q = '2'; const W = world(); set(W); const p = new Prime(W.cine); p.bind(W.o); await idle(p);
  const c = new Set(W.comp);
  check(`lean (${name}): صفر texture في اللوبي (زي من غير تسخين)`, W.up.length === 0, W.names());
  check(`lean (${name}): programs للسلاح المختار بس`, c.has('kaser') && !c.has('ladgha') && !c.has('nade') && !c.has('scope'), [...c]);
  p.stop?.(); done();
}
mem = undefined; document.body.dataset.q = '2';

// الذاكرة مش معروفة (Safari/iOS وFirefox) ومفيش إشارة تانية: programs للكل زي الكامل، والصور للسلاح المختار بس (المسدس عند أول تبديل زي 0.9.2)
{ screen('lobby'); mem = undefined; const W = world(), p = new Prime(W.cine); p.bind(W.o); await idle(p); const c = new Set(W.comp), n = new Set(W.names());
  check('ذاكرة مش معروفة: programs للسلاحين والقنبلة والسكوب', ['kaser', 'ladgha', 'nade', 'scope'].every(k => c.has(k)), [...c]);
  check('ذاكرة مش معروفة: صور السلاح المختار بس', n.has('kaser') && n.size === 1, [...n]); p.stop?.(); done(); }

// المنظّم بينزّل وسط تسخين شغّال: الطابور بيتبني lean، ومفيش رفع بعدها ولا صورة بتترفع مرتين
{ screen('lobby'); mem = 8; const W = world(), p = new Prime(W.cine); p.bind(W.o); for (let i = 0; i < 200 && !W.up.length; i++) await wait(2); const t = performance.now(), mid = W.up.length; W.pc.level = 1; W.pc.log.push({ from: 2, to: 1, why: 'slow' }); await wait(30); await idle(p);
  const late = W.calls.filter(([a]) => a > t + 8).map(x => x[1]), lateC = new Set(W.compAt.filter(([a]) => a > t + 8).map(x => x[1])), twice = W.calls.length - new Set(W.calls.map(x => x[1])).size;
  check('نزول وسط التسخين: مفيش رفع صور بعده', late.length === 0 && mid > 0, { mid, late });
  check('نزول وسط التسخين: التجميع بعده للسلاح المختار بس', [...lateC].every(k => k === 'kaser'), [...lateC]);
  check('نزول وسط التسخين: مفيش صورة اترفعت مرتين', twice === 0, { twice }); p.stop?.(); done(); }
mem = 8;

// الإلغاء: من اللوبي للرئيسية في نص التسخين
{ screen('lobby'); const W = world(), p = new Prime(W.cine); p.bind(W.o); await wait(15); const mid = W.up.length; screen('home'); await wait(300); await idle(p);
  check('الإلغاء: الخروج للرئيسية بيوقّف الرفع وبيفضّي الطابور', W.up.length <= mid + 1 && p.jobs.length === 0 && W.up.length < 8, { mid, after: W.up.length, left: p.jobs.length });
  screen('lobby'); await wait(20); await idle(p); const n = new Set(W.names());
  check('الإلغاء: الرجوع للوبي بيكمّل التسخين', ['kaser', 'ladgha', 'nade', 'scope'].every(k => n.has(k)), [...n]);
  // مؤقّت كل ثانية برّه اللوبي
  screen('home'); await wait(50); ticks = 0; await wait(2300);
  check('برّه اللوبي: مفيش مؤقّت كل ثانية', ticks === 0, { ticks }); p.stop?.(); done(); }

// ضياع الكارت ورجوعه: كل حاجة بتتسخّن تاني، القنبلة والسكوب كمان
{ screen('lobby'); const W = world(), p = new Prime(W.cine); p.bind(W.o); await idle(p);
  W.lost.v = true; W.reset(); W.el.dispatchEvent(new Event('webglcontextlost')); await wait(10); W.lost.v = false; W.el.dispatchEvent(new Event('webglcontextrestored')); await wait(20); await idle(p);
  const n = new Set(W.names()); check('بعد رجوع الكارت: السلاحين والقنبلة والسكوب اترفعوا تاني', ['kaser', 'ladgha', 'nade', 'scope'].every(k => n.has(k)), [...n]); p.stop?.(); done(); }

console.log(bad ? `FAIL ${bad}` : 'كله نجح'); process.exit(bad ? 1 : 0);
