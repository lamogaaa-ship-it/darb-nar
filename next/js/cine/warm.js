// تسخين الرسم قبل «اضرب!» (SHIP 3.9، s24). main.js بينده cine.prime() مع دخول اللوبي، والملف ده بيتحمّل ساعتها بس (مش في أول الصفحة).
// اللي لقاه tests/glwarm.mjs: الـprogram بيتحدد بحالة الخامة والمشهد، فحاجات كانت بتتجمّع وتترفع أول مرة بتترسم وسط الماتش:
//   - المسدس (التبديل): صوره وعضمه وخاماته عمرها ما اتجهّزت.
//   - القنبلة اللي في الإيد: اتجمّعت على إضاءة الاستوديو، وفي اللعب المشهد بياخد إضاءة المكان من cine (room.relight)، فبتتجمّع تاني مع أول رمية.
//   - السلاح والإيدين في الدرجة 0: normalMap بيتشال (gun.level)، فده program تاني.
// الحل: كل خامة في السلاحين والقنبلة بتتجمّع على كل حالة هتشوفها (إضاءة الاستوديو وإضاءة المكان × بالـnormalMap ومن غيره)، وكل صورة وعضم بيترفعوا.
// من غير رسم: compile وinitTexture بس. حتة واحدة في الفريم، كمهمة لوحدها بين فريمين (setTimeout بعد rAF)، فمفيش حتة بتتلزق في فريم.
// الحالة بترجع جوه نفس الحتة قبل أي رسم (البيئة والـnormalMap)، وneedsUpdate بيخلّي three يختار الـprogram الصح من الكاش في الرسمة الجاية: الشكل زي ما هو بالظبط.
// وأول استعمال للـprogram (getUniforms: three بيسأل الكارت عن نتيجة التجميع، وده اللي بيوقف الخيط) بيتعمل في حتة لوحده بعد ما الكارت يخلّص (KHR_parallel_shader_compile لو موجود).
// المنظّم (gov.calm) بيعرف إن التسخين شغّال: الهزّة دي مش من درجة الرسم.
// السلاح النادر من اللوت مش متسخّن هنا (مفيش نداء موصّل): بيتجمّع ويترفع أول ما يطلع زي 0.9.2. لو اتوصّل بعدين: حتة 'load' بنفس طريقة look().
import { loadGun } from '../gun.js';
import { byId } from '../weapons.js';

const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap'];
const job = (name, fn) => Object.defineProperty(fn, 'name', { value: name });   // اسم الحتة في stats.top
const EVERY = 1000;   // مللي: كل قد إيه بنبص لو السلاح المختار اتغيّر (اللوبي بس)
const SLICE = 4;      // مللي: الحتت الخفيفة بتكمّل في نفس المهمة لحد كده. التقيلة (رفع صورة، تجميع، أول استعمال program) دايمًا أول حتة في مهمتها
const HEAVY = new Set(['upload', 'bone', 'use']);
const KEEP = new Set(['lobby', 'hud', 'scan', 'loadout']);   // شاشات اللوبي واللعب (التصوير واختيار السلاح من جوه اللوبي). غيرها (الرئيسية مثلًا): التسخين بيتلغي

export class Prime {
  constructor(cine) {
    this.c = cine; this.r = cine.r; this.jobs = []; this.running = false; this.timer = 0; this.seen = ''; this.o = null; this.gen = 0; this.nade = false; this.done = new WeakSet(); this.mats = new WeakMap();
    this.stats = { jobs: 0, max: 0, ms: 0, programs: 0, textures: 0, bytes: 0, guns: [], top: [] };   // top: أطول 5 حتت [نوعها، مللي]
    this.r.domElement.addEventListener('webglcontextrestored', () => { this.done = new WeakSet(); this.reset(); this.look(); }); // كل اللي على الكارت راح: السلاحين والقنبلة والسكوب من الأول (reset بيرجّع nade)
  }
  // شغّال (أو لسه فيه حتت): المنظّم مايحسبش الهزّة على الرسم
  get busy() { return this.running || this.jobs.length > 0; }
  // o: { gun, eye, pc, ids: () => [الأساسي، المسدس] }. بيتنده تاني عادي (غرفة جديدة): اللي اتعمل مابيتعملش تاني
  bind(o) {
    this.o = o; if (o.pc) o.pc.calm = () => (o.eye?.cue?.calm ?? true) && !this.busy;
    this.look(); this.poll();
    // تغيير الشاشة: دخول اللوبي (حتى من غير cine.prime، زي الرجوع بعد الماتش) بيبص تاني، والخروج برّه اللوبي واللعب بيلغي. مفيش مؤقّت برّه اللوبي
    if (!this.mo && typeof MutationObserver !== 'undefined') { this.mo = new MutationObserver(() => { const s = document.body.dataset.screen; if (s === 'lobby') { this.look(); this.poll(); } else if (!KEEP.has(s)) this.reset(); }); this.mo.observe(document.body, { attributes: true, attributeFilter: ['data-screen'] }); }
  }
  // جوه اللوبي بس: كل ثانية بنبص لو السلاح المختار اتغيّر. بيقف لوحده أول ما الشاشة تتغيّر
  poll() { if (this.ptimer) return; const w = () => { this.ptimer = 0; if (document.body.dataset.screen !== 'lobby') return; if (!document.hidden) this.look(); this.ptimer = setTimeout(w, EVERY); }; this.ptimer = setTimeout(w, EVERY); }
  stop() { this.reset(); this.mo?.disconnect(); this.mo = null; clearTimeout(this.ptimer); this.ptimer = 0; }
  // كام حاجة نرفعها في اللوبي (الـprograms دايمًا، دي هتّة الـshader؛ الصور هي الذاكرة):
  //   lean: جهاز ضعيف = الذاكرة ≤ 3 جيجا (لو المتصفح بيقول) أو الدرجة 0 أو المنظّم نزّل قبل كده في الجلسة (نفس إشارة المنظّم، مفيش UA). programs للسلاح المختار بس، ومفيش صور
  //   img: الذاكرة مش معروفة (Safari/iOS وFirefox). programs للكل زي الكامل، وصور السلاح المختار بس: صور المسدس (≈12MB) والقنبلة والسكوب بتترفع أول استعمال زي 0.9.2
  //   full: الذاكرة معروفة > 3 جيجا. كله
  mode() { const m = navigator.deviceMemory, pc = this.o?.pc; if ((m > 0 && m <= 3) || document.body.dataset.q === '0' || pc?.level === 0 || pc?.log?.some(e => e.to < e.from && e.why !== 'pin')) return 'lean'; return m > 3 ? 'full' : 'img'; }
  look() {
    const o = this.o; if (!o) return; const mode = this.mode(), lean = mode === 'lean'; let ids = [...new Set((o.ids?.() || []).filter(id => byId[id]))]; if (lean) ids = ids.slice(0, 1);
    const k = ids.join() + '|' + mode; if (k === this.seen) return; if (this.seen) this.reset(); this.seen = k; this.m = mode;   // الطابور بيتبني من الأول على الوضع الجديد، واللي اترفع مايتعادش (done)
    ids.forEach((id, i) => this.add(job('load', async () => { const gen = this.gen, g = await loadGun(byId[id]); if (gen !== this.gen) return; this.object(g, null, mode === 'full' || (mode === 'img' && i === 0)); this.stats.guns.push(id); })));
    if (lean || this.nade) return; this.nade = true; const imgs = mode === 'full'; this.add(job('nade', async () => { const gen = this.gen, g = o.gun; await g.arm?.(); if (gen === this.gen && g.toss?.parts) this.object(g.toss.g, null, imgs); }));
    // السكوب والهولو (js/viewmodel/scope.js): الجسم والعلامة في مشهد السلاح، والعدسة في مشهدها لوحدها. بيبانوا مع أول تصويب بس
    this.add(job('sight', () => { const g = o.gun; for (const x of [g.scope?.body, g.scope?.near, g.holo?.g]) if (x) this.object(x, null, imgs); if (g.scope?.scene) this.object(g.scope.scene, g.scope.scene, imgs); }));
  }
  // فضّي الطابور وابدأ من الأول (السلاح اتغيّر، الكارت رجع، أو خرج من اللوبي). اللي اترفع واتجمّع فعلًا مابيتعادش (done)، والتجميع المكرر بيلاقي الـprogram في الكاش
  reset() { this.jobs.length = 0; this.gen++; this.seen = ''; this.nade = false; this.mats = new WeakMap(); }

  // كل الصور والعضم والخامات اللي في الموديل ده، كل واحدة حتة
  object(root, scene = null, imgs = true) {   // scene: مشهد تاني غير مشهد السلاح (من غير تبديل إضاءة). imgs = false: التجميع بس (الصور والعضم أول استعمال)
    const maps = new Set(), bones = new Set(), meshes = [];
    root.traverse(o => {
      if (!(o.isMesh || o.isSprite || o.isPoints || o.isLine)) return; meshes.push(o); if (o.isSkinnedMesh && o.skeleton) bones.add(o.skeleton);
      for (const m of [o.material].flat()) { if (!m) continue; for (const k of MAPS) if (m[k]?.isTexture) maps.add(m[k]); if (m.userData?.nrm?.isTexture) maps.add(m.userData.nrm); }
    });
    // الصورة بتتفك برّه الخيط الأول (img.decode، Safari بيستعمل <img> مش ImageBitmap)، وبعدها الرفع في حتة لوحده
    if (imgs) {
      for (const t of maps) this.add(job('decode', () => { const i = t.image; if (typeof HTMLImageElement !== 'undefined' && i instanceof HTMLImageElement && i.decode) return i.decode().catch(() => { }); }));
      for (const t of maps) this.add(job('upload', () => this.upload(t)));
      for (const s of bones) this.add(job('bone', () => { if (!s.boneTexture) s.computeBoneTexture(); this.upload(s.boneTexture); }));
    }
    for (const o of meshes) this.compile(o, scene);
  }
  upload(t) {   // texImage2D: حتة لكل صورة
    if (!t || this.done.has(t)) return; this.done.add(t); const n0 = this.r.info.memory.textures; this.r.initTexture(t); if (this.r.info.memory.textures === n0) return;
    const i = t.image, w = i?.width || 0, h = i?.height || 0; this.stats.textures++; this.stats.bytes += w * h * 4 * (t.generateMipmaps && t.minFilter !== 1006 ? 4 / 3 : 1);
  }
  // الخامة دي على كل حالة (حتة لكل حالة): إضاءة الاستوديو (gun.env) وإضاءة المكان (cine.env)، وبالـnormalMap ومن غيره (الدرجة 0). حالة واحدة في الحتة
  compile(o, scene) {
    const g = this.o.gun, mats = [o.material].flat().filter(Boolean), kind = `${o.isSkinnedMesh ? 's' : ''}${o.isInstancedMesh ? 'i' : ''}${o.morphTargetInfluences ? 'm' : ''}${scene ? 'x' : ''}`;
    if (!mats.length || mats.every(m => this.mats.get(m)?.has(kind))) return; for (const m of mats) { const k = this.mats.get(m) || new Set(); k.add(kind); this.mats.set(m, k); }   // نفس الخامة على نفس النوع = نفس الـprogram
    const nrm = mats.some(m => m.userData?.nrm || m.normalMap), envs = scene ? [undefined] : [...new Set([g.env, this.c.env()].filter(Boolean))];
    for (const env of envs) for (const n of nrm ? [true, false] : [true]) this.add(job(`compile ${mats[0]?.name || mats[0]?.type}${o.isSkinnedMesh ? '/skin' : ''}${env === undefined || env === g.env ? '' : '/room'}${n ? '' : '/q0'}`, () => this.variant(o, mats, env, n, scene)));
  }
  variant(o, mats, env, n, scene) {
    const g = this.o.gun, s = scene || g.scene, was = s.environment, keep = mats.map(m => m.normalMap), p0 = this.r.info.programs?.length ?? 0; let set = null;
    if (env !== undefined) s.environment = env; for (const m of mats) m.normalMap = n ? m.userData?.nrm || m.normalMap : null;
    try { set = this.r.compile(o, g.cam, s); }
    finally { s.environment = was; mats.forEach((m, i) => { m.normalMap = keep[i]; m.needsUpdate = true; }); }   // needsUpdate: الرسمة الجاية بتختار الـprogram بالحالة الحقيقية (من الكاش)
    const progs = [...(set || [])].map(m => this.r.properties.get(m).currentProgram).filter(p => p && !this.done.has(p)); this.stats.programs += Math.max(0, (this.r.info.programs?.length ?? 0) - p0);
    if (progs.length) { this.add(job('use', () => { for (const p of progs) { this.done.add(p); p.getUniforms(); p.getAttributes(); } }), true); this.add(job('wait', () => ready(progs)), true); }   // أول استعمال لوحده بعد ما الكارت يخلّص
  }

  // ---------- الطابور: مهمة واحدة في الفريم بعد الرسم. فيها حتة تقيلة واحدة بالكتير، والخفيفة بتكمّل وراها لحد SLICE ----------
  add(fn, first = false) { first ? this.jobs.unshift(fn) : this.jobs.push(fn); this.kick(); }
  kick() { if (this.running || this.timer || !this.jobs.length) return; this.timer = requestAnimationFrame(() => setTimeout(() => this.run(), 0)); }
  // خرج من اللوبي (KEEP): الطابور بيتفضّى، مفيش رفع لحاجة مش هتتلعب. الرجوع للوبي بيعيد الإضافة (look)
  // الوضع اتغيّر (المنظّم نزّل وسط التسخين مثلًا): الطابور بيتبني على الوضع الجديد قبل أي حتة
  async run() {
    this.timer = 0; if (!KEEP.has(document.body.dataset.screen)) this.reset(); else if (this.seen && this.mode() !== this.m) this.look(); if (!this.jobs.length) return; this.running = true; const gl = this.r.getContext(), S = this.stats, t0 = performance.now();
    try {
      for (let first = true; this.jobs.length; first = false) {
        if (gl.isContextLost()) { this.jobs.length = 0; return; } const fn = this.jobs[0]; if (!first && (HEAVY.has(fn.name) || fn.name.startsWith('compile') || performance.now() - t0 > SLICE)) break; this.jobs.shift();
        const a = performance.now(), p = fn(), dt = performance.now() - a; S.jobs++; S.ms += dt; if (dt > S.max) S.max = dt; S.top.push([fn.name || '?', +dt.toFixed(1)]); S.top.sort((x, y) => y[1] - x[1]).length = Math.min(5, S.top.length);
        if (p?.then) { await p; break; }   // حتة بتستنى (تحميل، فك صورة، الكارت): بعدها الفريم الجاي
      }
      S.task = Math.max(S.task || 0, performance.now() - t0);
    } catch (e) { console.warn('prime', e); } finally { this.running = false; this.kick(); }
  }
}
// الكارت خلّص تجميع الـprograms دي؟ من غير KHR_parallel_shader_compile isReady بترجع true على طول (والانتظار بيحصل في getUniforms، في حتته)
function ready(progs) {
  return new Promise(ok => { const t0 = performance.now(), f = () => { if (progs.every(p => p.isReady?.() !== false) || performance.now() - t0 > 3000) ok(); else setTimeout(f, 10); }; f(); });
}
