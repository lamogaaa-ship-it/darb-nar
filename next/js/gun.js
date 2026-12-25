// السلاح اللي في إيد اللاعب: الموديل وحركاته، الارتداد، نار الماسورة، الفوارغ.
// الأساس: موديلات assets/weapons/v2 بإيديها وحركاتها (js/viewmodel). لو ماوصلتش: الموديل القديم والإيدين المرسومة بالكود.
import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { WEAPONS, LOOT_GUNS, SIDEARM, byId } from './weapons.js';
import { makeHands, poseHands } from './hands.js';
import { loadRig, loadNade, loadNadeLow, fetchGlb } from './viewmodel/rig.js';
import { GUNS } from './viewmodel/manifest.js';
import { Scope, Holo, AXIS } from './viewmodel/scope.js';
import { Shoulder, armsOf } from './viewmodel/shoulder.js';
import { GLOW } from './viewmodel/view.js';
import { RECOIL, Recoil } from './viewmodel/recoil.js';
import { Sway } from './viewmodel/sway.js';
import { stand, base, jolt, seat, tame, phase } from './viewmodel/pose.js';
import { hotBarrel, heatable } from './viewmodel/barrel.js';
import { Toss, leftArm } from './viewmodel/toss.js';
import { dress, mods } from './viewmodel/kit.js';

const cache = {}, AIM_Z = -.57;
// ---------- الاحتياطي: الموديل القديم ----------
function loadOld(w) {
  return cache['old-' + w.id] ||= fetchGlb(`assets/weapons/${w.old || w.id}.glb`).then(g => {
    const m = g.scene; let i = 0;
    m.traverse(o => {
      if (!o.isMesh) return;
      const glass = w.scope && i === 1, c = w.paint[i] || w.paint[0]; i++;
      o.material = new THREE.MeshStandardMaterial({ color: c, metalness: glass ? .2 : .55, roughness: glass ? .08 : .42, flatShading: true, emissive: glass ? '#0b4a6b' : '#000' });
    });
    if (w.drum) {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .42, 20), new THREE.MeshStandardMaterial({ color: '#7c2f22', metalness: .5, roughness: .45, flatShading: true }));
      d.rotation.x = Math.PI / 2; d.position.set(.82, -.42, 0); m.add(d);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .46, 12), new THREE.MeshStandardMaterial({ color: '#1a1c1f', metalness: .7, roughness: .35 }));
      cap.rotation.x = Math.PI / 2; cap.position.copy(d.position); m.add(cap);
    }
    const bb = new THREE.Box3().setFromObject(m), s = w.len / (bb.max.x - bb.min.x);
    const root = new THREE.Group(); m.scale.setScalar(s); m.rotation.y = Math.PI / 2; root.add(m);
    root.userData = { w, len: w.len, muzzle: new THREE.Vector3(0, w.scope ? .42 * s : .62 * s, -bb.max.x * s), center: new THREE.Vector3(0, (bb.min.y + bb.max.y) / 2 * s, -(bb.min.x + bb.max.x) / 2 * s), port: new THREE.Vector3(.02, .5 * s, -.5 * s), joint: root, hands: makeHands(w), hand: 'hands' };
    root.add(root.userData.hands); let y = 0; const v = new THREE.Vector3(); root.updateMatrixWorld(true);
    m.traverse(o => { const p = o.isMesh && o.geometry.attributes.position; if (p) for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); y = under(y, v.z, v.y); } }); root.userData.aimY = y; return root;
  }).catch(e => { delete cache['old-' + w.id]; throw e; });
}
// ارتفاع السلاح وقت التصويب: أعلى نقطة فيه تفضل تحت العلامة بشوية، عشان مايغطيش الهدف
const under = (y, z, top) => { const d = -(z + AIM_Z); return d > .04 ? Math.min(y, -.031 * d - .007 - top) : y; };

// ---------- الموديلات الجديدة ----------
const V = a => new THREE.Vector3().fromArray(a);
function loadNew(w) {
  return cache[w.id] ||= loadRig(w.id).then(r => {
    const d = r.data, root = r.root; root.traverse(o => { if (o.isMesh && o !== r.hands) heatable(o.material); }); const mixer = new THREE.AnimationMixer(root), act = {}; for (const k in r.clips) { act[k] = mixer.clipAction(r.clips[k]); if (k !== 'idle') { act[k].setLoop(THREE.LoopOnce); act[k].clampWhenFinished = true; } }
    root.userData = { w, rig: r, mixer, act, len: d.len, muzzle: V(d.muzzle), port: V(d.port), sight: V(d.sight), center: new THREE.Vector3(0, .04, (d.muzzle[2] + d.back) / 2), joint: r.part('gun'), hands: r.hands, left: leftArm(root), bones: armsOf(root) };
    root.userData.cues = Object.fromEntries(Object.keys(act).map(k => [k, Object.entries(d.cues[k] || {}).flatMap(([n, v]) => [v].flat().map(x => [x, n])).sort((x, y) => x[0] - y[0])]));
    act.idle.timeScale = Math.min(1, r.clips.idle.duration / 3); act.idle.play(); mixer.update(0); root.updateMatrixWorld(true); const u = root.userData; u.seat = seat(root, u.joint); u.aim = sightAim(u.sight, u.seat); return dress(root.userData).then(() => root, () => root); // النفَس هادي: لفّة كل 3 ثواني
  }).catch(e => { delete cache[w.id]; throw e; });
}
// التصويب: مكان المسكة اللي بيحط نقطة المنظار (sight من الـmanifest) على نص الشاشة بالظبط، يعني على مكان الضربة (البطاقة F9)
const sightAim = (p, s) => { const v = p.clone().applyQuaternion(s.q).add(s.p); return [-v.x, -v.y]; };
// النادرين (weapons.js LOOT_GUNS): الـmanifest بتاعهم وموديلاتهم مش في أول فتحة ولا في preload. بيتحمّلوا لما صندوق نادر ينزل (warmRare)، أو لما حد ياخد واحد منهم (loadGun)
let rareMan = null, warmed = null;
const rares = () => rareMan ||= import('./viewmodel/manifest-rare.js').then(m => { for (const k in m.RARE) GUNS[k] ||= m.RARE[k]; }).catch(e => { rareMan = null; throw e; });
// صندوق نادر نزل: الملفات تنزل في كاش المتصفح من غير ما تتفك ولا تاخد ذاكرة رسم، عشان لو طلع سلاح منهم يركب على طول
export function warmRare() {
  return warmed ||= rares().then(() => Promise.all(LOOT_GUNS.filter(w => GUNS[w.id]).map(w => fetch(new URL('../' + GUNS[w.id].url, import.meta.url)).then(r => r.arrayBuffer())))).then(() => true, () => { warmed = null; return false; });
}
const tried = {}; // السلاح اللي فشل مانجرّبوش تاني غير بعد 20 ثانية
export async function loadGun(w) {
  if (w.rare && !GUNS[w.id]) await rares().catch(() => { });
  if (GUNS[w.id] && !(tried[w.id] > performance.now())) try { return await loadNew(w); } catch (e) { console.warn('الموديل الجديد ماوصلش:', w.id, e); tried[w.id] = performance.now() + 20000; }
  return loadOld(w);
}
let last = null;
// قبل اللعب: السلاح المختار والمسدس بس. الباقي بينزل في الكاش على مهله من غير ما ياخد ذاكرة رسم
export async function preload(ids = [last || WEAPONS[0].id, SIDEARM]) {
  await Promise.all(ids.map(id => loadGun(byId[id])));
  await Promise.race([preload.arm?.(), new Promise(ok => setTimeout(ok, 2500))]); // القنبلة: بنستناها 2.5 ثانية بالكتير، والباقي في اللعب
  for (const k in cache) if (byId[k] && !ids.includes(k)) cache[k].then(g => g.userData.rig?.root.traverse(o => { if (o.isSkinnedMesh && o !== g.userData.hands) for (const t of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) o.material[t]?.dispose(); })).catch(() => { }); // بترجع لوحدها لو اترسمت تاني
  if (!preload.rest) { preload.rest = true; (async () => { for (const w of WEAPONS) if (!cache[w.id] && GUNS[w.id]) await fetch(new URL('../' + GUNS[w.id].url, import.meta.url)).then(r => r.arrayBuffer()).catch(() => { }); })(); }
}

function flashTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.translate(64, 64);
  const g = x.createRadialGradient(0, 0, 2, 0, 0, 60); g.addColorStop(0, '#fff'); g.addColorStop(.25, '#ffe08a'); g.addColorStop(.6, 'rgba(255,110,20,.55)'); g.addColorStop(1, 'rgba(255,60,0,0)');
  x.fillStyle = g; x.beginPath();
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = i % 2 ? 20 : 44 + (i * 7) % 20; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  x.fill(); return new THREE.CanvasTexture(c);
}
const DRAW = .75, DRAWN = .7, CALM = .5, HIDE = .18, OUT = 200, EYE = .28; // EYE: بُعد العين عن منظار الهولو. أقرب من كده جسمه بيغطي الخصم
const tier = () => +(document.body.dataset.q ?? 2), SHELLS = [4, 8, 14];

export class GunView {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(60, 1, .01, 20); this.w = null; this.oncue = null; this.q = 2; this.adsK = 1; this.recoil = new Recoil(); this.lean = new Sway(); this.barrel = hotBarrel();
    this.env = this.scene.environment = this.studio().texture; this.scene.environmentIntensity = .9; renderer.domElement.addEventListener('webglcontextrestored', () => this.relight());
    const sun = this.sun = new THREE.DirectionalLight('#fff1dc', 2.6); sun.position.set(-1.5, 2.5, 1.5); this.scene.add(sun); this.scope = new Scope(); this.scene.add(this.scope.body, this.scope.near); this.holo = new Holo(); this.scene.add(this.holo.g); this.back = new Shoulder(this.scene);
    this.hold = new THREE.Group(); this.scene.add(this.hold);
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTexture(), blending: THREE.AdditiveBlending, transparent: true, depthTest: false })); this.flash.visible = false;
    this.glow = new THREE.PointLight('#ff9a3c', 0, 1); this.scene.add(this.glow); this.lit = this.hot = 0;
    this.shells = Array.from({ length: 14 }, () => { const s = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .026, 8), new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: .9, roughness: .3 })); s.visible = false; s.userData = { v: new THREE.Vector3(), life: 0 }; this.scene.add(s); return s; });
    if (mods.credit) import('./viewmodel/kit-ui.js').then(m => m.mount()).catch(() => { });
    mods.on(id => { const g = this.gun; if (g?.userData.w.id === id) dress(g.userData).then(() => { this.level(this.q); if (this.gun === g) this.fit(g.userData); }); else cache[id]?.then(g => dress(g.userData)).catch(() => { }); });
    this.ads = 0; this.adsTo = 0; this.rel = 0; this.relT = 0; this.swap = 1; this.t = 0; this.fl = 0; this.show = null; this.si = 0; this.thr = this.thrT = 0;
    this.toss = new Toss(this.scene); this.thrower = null; this.onnade = this.onmodels = null; this.toss.onevent = (name, kind) => this.onnade?.(name, kind); preload.arm = () => this.arm(); this.next = null; this.hideT = 0; this.now = null; this.shots = {}; this.size = [1, 1];
  }
  studio() { const pm = new THREE.PMREMGenerator(this.r), t = pm.fromScene(new RoomEnvironment(), .04); pm.dispose(); return t; }
  // الموبايل سحب كارت الشاشة ورجّعه: الصور بترجع لوحدها، بس الانعكاسات مرسومة على الكارت فبتضيع والمعدن بيسودّ. بنرسمها تاني جوه نفس الـtexture،
  // فكل المشاهد اللي واخداها (held وarmor) بترجع معاها
  relight() { const P = this.r.properties, t = this.studio(), p = P.get(t.texture); P.get(this.env).__webglTexture = p.__webglTexture; p.__webglTexture = undefined; t.dispose(); } // الصورة اتنقلت، والـdispose بياخد الباقي
  // سلاح هيطلع في الإيد كمان شوية (النادر من اللوت): الموديل يتفك وصوره تطلع على كارت الشاشة دلوقتي، عشان التبديل مايوقّعش فريم. بيرجع true لو جاهز
  async ready(w) {
    try { const g = await loadGun(w), maps = new Set(); g.traverse(o => { if (o.isMesh) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) if (o.material[k]) maps.add(o.material[k]); }); for (const m of maps) this.r.initTexture(m); return true; } catch (e) { console.warn('السلاح ماحملش:', w.id, e); return false; }
  }
  // من التجهيز (السترة): ads مضروب في وقت رفع التصويب (1.2 = أبطأ)، وsway في قوة التمايل. 1 و1 = من غير تغيير
  kit({ ads = 1, sway = 1 } = {}) { const ok = x => Number.isFinite(x) && x > 0 ? Math.max(.25, Math.min(4, x)) : 1; this.adsK = 1 / ok(ads); this.lean.kit = ok(sway); }
  // سرعة رفع التصويب من adsMs بتاع السلاح (weapons.js): 90% من الطريق في adsMs بالظبط، والتجهيز بيضرب فيها. تكبير الكاميرا (main.js) بيمشي بنفس الرقم
  // 90% في adsMs بالظبط وإنت داخل، والخروج أسرع: OUT مللي بالكتير (SHIP 3.3 R14: خروج السكوب ≤250 حتى بالسترة التقيلة ×1.2)
  get adsRate() { const ms = this.w?.adsMs || 164; return Math.LN10 * 1000 / (this.adsTo ? ms : Math.min(ms, OUT)) * this.adsK; }
  // قوة التمايل مع حركة الموبايل: 'off' أو 'light' أو 'normal'. «وميض أقل» بيخليها light بالكتير
  get sway() { return this.lean.level; }
  set sway(v) { this.lean.level = v; }
  // كل فريم قبل update(): q لفّة الموبايل (motion.js) أو null من غير إذن، وwalk من 0 لـ1 لو الحساس متاح
  motion({ q = null, dt = 0, walk = 0 } = {}) { this.lean.motion(q, dt, walk); }
  // حرارة الماسورة من 0 لـ1: بتزيد مع الرش وبتبرد لوحدها
  get heat() { return this.recoil.heat; }
  // 'first' أو 'shoulder' (ورا الكتف)
  get view() { return this.back.want ? 'shoulder' : 'first'; }
  set view(v) { this.back.use(v === 'shoulder'); }
  // الجودة (body.dataset.q): الخفيف من غير نور ماسورة ولا خرايط تفاصيل، وفوارغ أقل
  level(q) {
    const plain = o => { const m = o.isMesh && o.material; if (!m || !(m.userData.nrm ||= m.normalMap)) return; const n = q ? m.userData.nrm : null; if (m.normalMap !== n) { m.normalMap = n; m.needsUpdate = true; } };
    this.q = q; this.toss.g.traverse(plain); for (const k in cache) cache[k].then?.(g => g.userData.rig?.root.traverse(plain)).catch(() => { });
  }
  // إضاءة المكان من الكاميرا (js/cine/room.js)
  light(level = 1, tint = null) { this.scene.environmentIntensity = .9 * level; this.sun.intensity = 2.6 * level; if (tint) this.sun.color.setRGB(1 * tint.r, .88 * tint.g, .72 * tint.b); else this.sun.color.set('#fff1dc'); }
  // العدسة بتاعتنا شغالة؟ (الاحتياطي لأ، فالواجهة بترسم السكوب القديم)
  get lens() { return !!(this.w?.scope && this.cued); }
  resize(w, h) { this.size = [w, h]; this.scope.resize(w, h); this.cam.aspect = w / h; this.cam.fov = w < h ? 62 : 46; this.project(); }
  // «الضرب بإيدك: الشمال» (body[data-hand=left]): مراية كاملة للسلاح والإيدين والارتداد (البطاقة F15). الصورة بتتقلب من الكاميرا نفسها، فالعضم والحسابات زي ما هي،
  // والوشوش بتتقلب في الرسم (render). عرض السلاح في الرئيسية مابيتقلبش
  project() { const c = this.cam; c.updateProjectionMatrix(); if (this.mir) { c.projectionMatrix.elements[0] *= -1; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); } }
  // مابيرميش أبدًا. بيرجّع false لو الموديل (الجديد والاحتياطي) فشل: وقتها gun.w بيرجع للمعروض فعلًا (أو اللي جاي بعد التبديل)، عشان الذخيرة والاسم والإحصائيات تفضل مطابقة. true = اتحمّل (حتى لو طلب أحدث سبقه)
  async set(w, showcase = false) {
    const prev = this.w; this.w = w; if (!w.side && !w.rare) last = w.id; let g;
    try { g = await loadGun(w); } catch (e) { console.warn('السلاح ماحملش:', w.id, e); if (this.w === w) this.w = (this.next || this.gun)?.userData.w ?? prev; return false; }
    if (this.w !== w) return true;
    // تبديل في وسط اللعب: القديم ينزل الأول وبعدين الجديد يطلع
    if (!showcase && !this.show && this.gun && this.gun !== g && this.gun.userData.act) { this.next = g; this.hideT = HIDE; this.play('hide', HIDE); this.relT = this.rel = this.thrT = this.thr = 0; } else this.mount(g, showcase);
    return true;
  }
  mount(g, showcase) {
    const u = g.userData; this.recoil.use(u.w.id); this.next = null; this.hold.clear(); this.gun = g; this.hold.add(g); u.joint.add(this.flash); this.fit(u); this.swap = u.act && !showcase ? 1 : 0; this.show = showcase; this.relT = this.rel = this.thrT = this.thr = 0; this.now = null;
    u.hands.visible = !showcase; this.level(tier()); if (u.hand && showcase) u.hands.removeFromParent(); else if (u.hand) g.add(u.hands);
    if (showcase) this.toss.reset(); else this.arm(); if (u.act) { this.toss.undo(u.left); u.mixer.stopAllAction(); u.act.fire.setEffectiveWeight(0); u.act.idle.reset().play(); if (!showcase) this.play('draw', Math.min(DRAW, u.act.draw.getClip().duration)); u.mixer.update(0); }
  }
  // بعد تركيب الملحقات: النار من آخر الفوهة، والعدسة الكبيرة بجسم المنظار المتركّب
  fit(u) { this.flash.position.copy(u.muzzle); this.scope.wear(u.w.scope ? u.sightKit : null); this.holo.wear(u.w.scope ? null : u.sightKit); }
  // على السلاح كاتم من الملحقات؟ (للصوت ونار الشاشة)
  get quiet() { return !!this.gun?.userData.quiet; }
  // حركة لمرة واحدة فوق السكون، ومعاها أحداثها (خزنة، أجزاء)
  play(name, sec, fade = .05) {
    const u = this.gun?.userData, a = u?.act?.[name]; if (!a) return; const c = a.getClip().duration, old = this.now?.a;
    a.reset(); a.timeScale = c / (sec || c); a.setEffectiveWeight(1).play(); if (old && old !== a) old.crossFadeTo(a, fade, false); else if (!old) u.act.idle.crossFadeTo(a, fade, false);
    this.now = { a, name, t: 0, len: sec || c, ev: u.cues[name], i: 0 };
  }
  // نرجع للسكون بنعومة من أي حركة شغالة
  rest(fade = .14) { const u = this.gun?.userData, n = this.now; this.now = null; if (n) { u.act.idle.reset().setEffectiveWeight(1).play(); n.a.crossFadeTo(u.act.idle, fade, false); } }
  fire() {
    if (this.next) this.mount(this.next, false); // ضرب وهو بيبدّل: السلاح الجديد يبقى جاهز فورًا
    const w = this.w, g = this.gun; if (!g) return; const u = g.userData; this.shots[w.id] = (this.shots[w.id] || 0) + 1; this.recoil.fire(w.id); this.fl = .05; this.hot = GLOW.hold;
    if (u.act) this.play('fire', Math.min(u.act.fire.getClip().duration, Math.max(.2, 57 / w.rpm)), .03);
    this.flash.material.rotation = Math.random() * 6.3; this.flash.scale.setScalar((.12 + .07 * w.kick + Math.random() * .06) * (u.quiet ? .4 : 1));
    const s = this.shells[this.si++ % (SHELLS[this.q] || 14)]; g.updateWorldMatrix(true, false); u.joint.updateWorldMatrix(true, false);
    s.position.copy(u.port).applyMatrix4(u.joint.matrixWorld); s.visible = true; s.userData.life = .7; s.userData.v.set(.7 + Math.random() * .4, 1 + Math.random() * .5, .1); s.rotation.set(Math.random() * 3, 0, Math.random() * 3);
  }
  // full: الخزنة فضيت خالص (سحب أجزاء). لو مابتتبعتش بنعرفها من عدد الطلقات
  reload(sec, full) {
    const w = this.w, n = this.shots[w?.id] || 0; if (this.next) this.mount(this.next, false); this.relT = this.rel = sec; if (w) this.shots[w.id] = 0;
    if (this.gun?.userData.act) this.play(full ?? n >= w.mag ? 'reloadFull' : 'reload', sec, .1);
  }
  // الموديل ده بيبعت أحداث الخزنة والأجزاء بنفسه؟ (الاحتياطي لأ، فصوته بيفضل بالتوقيت القديم)
  get cued() { return !!this.gun?.userData.act; }
  // القنبلة: الإيد بتطلع بيها لوحدها طول ما الصباع ساحب (this.thrower = الـThrow بتاع js/fx/throw.js)، وthrowing() لحظة رفع الصباع.
  // شكل بس، مابتوقفش ضرب ولا تعمير: لو بيعمّر أو بيبدّل أو عينه في المنظار، الإيد بتكمّل اللي فيه والقنبلة بتطلع من غيرها
  throwing(sec = .6, kind = 'frag') { if (!this.gun || this.show) return; if (this.gun.userData.act) this.toss.go(sec, kind, this.busy); else this.thrT = this.thr = sec; }
  // مات أو خرج من اللعب واللي في إيده لسه فيها: كل حاجة ترجع مكانها فورًا، عشان مايرجعش بقنبلة في كفّه
  // السلاح مش مرسوم (ميت، أو برّه الماتش، أو المصوّر): أرقام السكوب تتخبّى كمان
  stow() { if (this.scope.shown) this.scope.update(0, 0, 0, 1); const [a, b] = this.toss.fly; if (!this.toss.on && a.life <= 0 && b.life <= 0) return; this.toss.undo(this.gun?.userData.left); this.toss.reset(); }
  get busy() { return this.rel > 0 || !!this.next || !!(this.w?.scope && this.ads > .4); }
  // مكان القنبلة اللي في إيده على الشاشة بالـCSS px، أو null لو مش في إيده (رمية سريعة مثلًا)
  hand() { const p = !this.show && this.gun && this.toss.held; if (!p) return null; const s = _s.copy(p).project(this.cam); return { x: (s.x + 1) / 2 * this.size[0], y: (1 - s.y) / 2 * this.size[1] }; }
  // onmodels(make): الموديل الطاير وإيد الخصم لـfx.setNade. موديل القنبلة بينزل وبيتجهّز للرسم ورا شاشة التحميل (preload) عشان مايوقّعش فريم في اللعب، ولو النت بطيء بيكمّل مع أول سلاح. لو مانزلش: الحركة من غيره
  arm() {
    if (this.toss.parts) return; return this.arming ||= (async () => {
      const low = loadNadeLow().then(make => this.onmodels?.(make)).catch(() => { }); try { this.toss.use((await loadNade()).clone()); this.level(this.q); const maps = new Set(); this.toss.g.traverse(o => { if (o.isMesh) for (const k of ['map', 'normalMap', 'roughnessMap']) if (o.material[k]) maps.add(o.material[k]); }); for (const m of maps) this.r.initTexture(m); await this.r.compileAsync(this.toss.g, this.cam, this.scene); } catch { setTimeout(() => { this.arming = null; }, 20000); } await low;
    })();
  }
  // مكان الماسورة أو منفذ الفوارغ أو المنظار ('muzzle' | 'port' | 'sight'): x,y على الشاشة بالـCSS px، وworld قدام الكاميرا. لو cam (كاميرا aimCam) اتبعتت، world بيبقى في عالم اللعبة
  point(name = 'muzzle', cam = null) {
    const g = this.gun; if (!g) return null; const u = g.userData, p = _p.copy(u[name] || u.muzzle); this.hold.updateWorldMatrix(true, true); p.applyMatrix4(u.joint.matrixWorld); const s = _s.copy(p).project(this.cam);
    if (cam) { if (this.mir) p.x = -p.x; p.applyQuaternion(cam.quaternion); } return { x: (s.x + 1) / 2 * this.size[0], y: (1 - s.y) / 2 * this.size[1], world: [p.x, p.y, p.z] };
  }
  animate(dt) {
    const u = this.gun.userData; if (!u.act) return; this.toss.undo(u.left); this.back.undo(); if (this.ads > .02 && !this.show) u.act.idle.time *= 1 - this.ads; u.mixer.update(dt); const n = this.now;
    if (n && !this.show) { n.t += dt; const q = n.t / n.len; while (n.i < n.ev.length && q >= n.ev[n.i][0]) this.oncue?.(n.ev[n.i++][1], u.w.id); if (n.t >= n.len && n.name !== 'hide') this.rest(); }
  }
  update(dt) {
    if (!(dt >= 0)) dt = 0; // dt سالب (أول فريم: rAF أقدم من وقت التحميل) أو NaN كان بيزحزح ads والتبديل
    this.t += dt; if (this.next && (this.hideT -= dt) <= 0) this.mount(this.next, false); const g = this.gun; if (!g) return; const u = g.userData, w = u.w;
    const mir = !this.show && document.body.dataset.hand === 'left'; if (mir !== this.mir) { this.mir = mir; this.project(); }
    this.ads += (this.adsTo - this.ads) * (1 - Math.exp(-dt * this.adsRate)); this.swap = Math.min(1, this.swap + dt * 4);
    const q0 = tier(), R = this.recoil.step(dt), S = this.lean.update(dt, w.id, this.ads, w.scope), k = R.k; if (q0 !== this.q) this.level(q0);
    if (this.show) {
      this.back.g.visible = false; this.scope.update(0, 0, 0, 1); this.hold.visible = true; const c = (u.see || u).center, d = Math.max(u.act ? .6 : .75, (u.see || u).len * .5 / (Math.tan(this.cam.fov * Math.PI / 360) * this.cam.aspect) * 1.12 * (this.cam.aspect > 1 ? 2 : 1));
      const land = this.cam.aspect > 1.2; this.hold.position.set(land ? Math.tan(this.cam.fov * Math.PI / 360) * d * this.cam.aspect * .5 : 0, land ? -.02 : 0, -d); this.hold.rotation.set(.12, Math.PI / 2 + .42 + Math.sin(this.t * .7) * .22, 0); g.position.set(-c.x, -c.y, -c.z); g.quaternion.identity(); this.animate(0);
    } else {
      g.position.set(0, 0, 0);
      const z = -.62, hw = Math.tan(this.cam.fov * Math.PI / 360) * -z * this.cam.aspect, a = this.ads, e = 1 - this.swap;
      this.rel = Math.max(0, this.rel - dt); this.thr = Math.max(0, this.thr - dt); const r = this.relT ? Math.sin(Math.PI * Math.min(1, this.rel / this.relT)) : 0, rr = Math.min(1, r * 1.8);
      const land = this.cam.aspect > 1, M = mir ? this.flip(S) : S, J = document.body.classList.contains('calm') ? this.soft(R) : R; // المراية: لفّة الموبايل لازم تفضل في اتجاهها الحقيقي بعد ما الصورة تتقلب. J: «حركة أقل» بتخفّف الارتداد
      if (u.act) {
        const B = this.back, H = this.hold, f = RECOIL[w.id] || RECOIL.kaser; const n = this.now, dw = n?.name === 'draw' ? 1 - Math.min(1, n.t / n.len) : 0; // السحب: بيطلع من نفس وقفة التعمير (تحت ولفّة لليمين)، فمايعدّيش على العلامة
        stand(H, w.id, { a, dt, rr: Math.max(rr, dw * dw * (3 - 2 * dw)), ph: rr ? phase(1 - this.rel / this.relT, u.rig.data.cues[this.now?.name]) : 0, body: B.w || 0, land, hw, aim: u.aim }); { const k = this.toss.k * (1 - a); H.position.y -= .01 * k; H.rotation.x -= .025 * k; H.rotation.z += .055 * k; } this.animate(dt); // إيد واحدة على السلاح: بيميل سنة
         tame(g, u.joint, u.seat, Math.min(1 - u.act.fire.getEffectiveWeight() * (1 - f.clip * (1 - a * (1 - f.ads))), 1 - u.act.draw.getEffectiveWeight() * DRAWN)); // السحب: لفّة الموديل نفسه بتعدّي الماسورة على العلامة، فبيتشال منها DRAWN (يفضل 30%) والطلعة من stand
        B.update(dt, a, land, R.back / .03, w.scope); if (B.w > .002) { // ورا الكتف: السلاح قدام كتفه اليمين وماسورته رايحة لنص الشاشة
          const p = _p.copy(B.gun); p.y += rr * .02 + (w.side ? .05 * (1 - a) : 0); const aim = _s.set(0, 0, -9).sub(p), yaw = Math.atan2(-aim.x, -aim.z), pitch = Math.atan2(aim.y, -aim.z); H.position.lerp(p, B.w);
          H.rotation.x += (pitch - (1 - a) * .02 - H.rotation.x) * B.w; H.rotation.y += (yaw - H.rotation.y) * B.w;
        }
        if (w.scope) { // العين على المنظار: محوره على نص الشاشة، والجسم الكبير (scope.js) حوالين العدسة
          const q = Math.max(0, Math.min(1, (a - .55) / .3)), tan = Math.tan(this.cam.fov * Math.PI / 360); this.scope.update(dt, q, k * f.scope, tan, S); const sx = mir ? -1 : 1; if (mir) { this.scope.near.position.x *= -1; this.scope.body.position.x *= -1; this.scope.body.rotation.y *= -1; } // العدسة نفسها مش مقلوبة، فجسمها يفضل معاها
          const sw = this.scope.sway, m = a * a * (3 - 2 * a), X = u.axis || AXIS; H.position.lerp(_p.set(-X[0] + sw.x * sx * q * .1, -X[1] + sw.y * q * .1, -.3 - X[2]), m);
        } else if (u.axis) H.position.lerp(_p.set(-u.axis[0], -u.axis[1], -EYE - u.axis[2]), a * a * (3 - 2 * a) * (1 - (B.w || 0))); // منظار هولو: شباكه على نص الشاشة
        // الارتداد والتمايل فوق ده كله. الكتف بيفضل مكانه والكوع بيتني، فالدراع هو اللي بيمتص
        H.updateMatrix(); _m0.copy(H.matrix); jolt(H, J, M, { a, muzzle: (u.stock || u).muzzle, center: u.center, arm: w.side ? .3 : .16, ads: f.ads, body: B.w || 0 }); H.updateMatrix(); _m0.multiply(_m1.copy(H.matrix).invert());
        B.arms(g, _m0); const T = this.thrower?.a; this.toss.update(dt, T?.shown ? T.kind : null, this.busy, this.q > 0); this.toss.apply(g, u.left, M, B);
      } else {
        this.back.g.visible = false; 
        const P = base(land, hw), low = P.y + (w.side ? .08 : 0);
        this.hold.position.set(P.x * (1 - a) + M.x, low + (Math.min(low + (w.side ? .045 : .07), u.aimY) - low) * a + M.y - rr * .09 - e * e * .35, P.z + J.back + a * .05);
        this.hold.rotation.set(J.up * (1 - a * .6) + M.lag[0] + (1 - a) * .05 - rr * .35 - e * .7, M.lag[1] + (1 - a) * (P.yaw + .06) + rr * .25, M.roll + rr * .55);
        poseHands(u.hands, w, this.rel > 0 ? 1 - this.rel / this.relT : -1, this.thr > 0 ? 1 - this.thr / this.thrT : -1);
      }
      if (!w.scope || !u.act) this.scope.update(0, 0, 0, 1); this.hold.visible = !(w.scope && a > .6 && !u.act);
    }
    this.holo.update(this.show ? 0 : this.ads * (1 - (this.back.w || 0)), this.cam); u.hang?.update(dt);
    this.fl -= dt; this.flash.visible = this.fl > 0 && !this.show; this.shine(u, dt); this.barrel.set(this.show || !this.q ? 0 : R.heat, u);
    for (const s of this.shells) if (s.visible) { const q = s.userData; q.life -= dt; q.v.y -= 5.5 * dt; s.position.addScaledVector(q.v, dt); s.rotation.x += 14 * dt; s.rotation.z += 9 * dt; if (q.life <= 0) s.visible = false; }
  }
  shine(u, dt) {
    this.hot -= dt; const on = this.hot > 0; this.lit += ((on ? 1 : 0) - this.lit) * (1 - Math.exp(-dt * (on ? GLOW.rise : GLOW.fall))); if (!on && this.lit < .02) this.lit = 0;
    if (!(this.lit > 0) || this.show || !this.q) { this.glow.intensity = 0; return; } this.glow.intensity = this.lit * (GLOW.near + GLOW.long * u.muzzle.z ** 2) * (document.body.classList.contains('calm') ? .5 : 1); this.glow.distance = .3 - GLOW.far * u.muzzle.z;
    u.joint.updateWorldMatrix(true, false); this.glow.position.copy(u.muzzle).applyMatrix4(u.joint.matrixWorld); this.glow.position.y += GLOW.up;
  }
  render() {
    this.r.clearDepth(); if (!this.show) this.scope.render(this.r, this.cam); if (!this.mir) return this.r.render(this.scene, this.cam);
    // الكاميرا مقلوبة فالوش الأمامي بيبقى عكس: كل نداء gl.frontFace بيتقلب طول رسم المشهد ده بس. setFlipSided مرتين قبل وبعد عشان الكاش بتاع three يفضل مظبوط
    const gl = this.r.getContext(), st = this.r.state; if (this._gl !== gl) { const f = gl.frontFace; this._gl = gl; this._ff = f; this._nf = m => f.call(gl, m === gl.CW ? gl.CCW : gl.CW); }
    gl.frontFace = this._nf; st.setFlipSided(true); st.setFlipSided(false); try { this.r.render(this.scene, this.cam); } finally { gl.frontFace = this._ff; st.setFlipSided(true); st.setFlipSided(false); }
  }
  // «حركة أقل»: نص الارتداد على السلاح (الصوت والهزّة والحكم زي ما هم)، في مكان ثابت
  soft(R) { const o = this._c ||= {}; o.back = R.back * CALM; o.up = R.up * CALM; o.yaw = R.yaw * CALM; o.roll = R.roll * CALM; o.k = R.k; o.heat = R.heat; return o; }
  // نسخة من التمايل بعكس الاتجاهات الجانبية، في مكان ثابت (من غير تخصيص كل فريم)
  flip(S) { const o = this._m ||= { lag: [0, 0], deep: [0, 0], roll: 0, x: 0, y: 0, tip: 0 }; o.lag[0] = S.lag[0]; o.lag[1] = -S.lag[1]; o.deep[0] = S.deep[0]; o.deep[1] = -S.deep[1]; o.roll = -S.roll; o.x = -S.x; o.y = S.y; o.tip = S.tip; return o; }
}
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _m0 = new THREE.Matrix4(), _m1 = new THREE.Matrix4();
