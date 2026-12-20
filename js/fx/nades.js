// القنبلة وهي طايرة وفي إيد الخصم، ومسار واحد بيستخدمه الرسم والرمي الفعلي.
// الموديلات: fx.setNade(make) من loadNadeLow() في js/viewmodel/rig.js. لحد ما توصل: موديل بسيط بالكود بألوان اللعبة.
import * as THREE from 'three';
import { FRAG, FLASH } from '../gear.js';

export const FUSE = { frag: FRAG.fuse, flash: FLASH.fuse, smoke: .55 };
export const TINT = { frag: [1, .353, .122], flash: [1, .77, .18], smoke: [.62, .93, .90] };
export const PULSE = 2.2;       // نبضات ضوء القنبلة في الثانية. لازم تفضل أقل من 3
const HOLD = 9;                // ثانية: أطول مسكة من غير نداء جديد، لو رسالة الرمية ضاعت
const known = k => typeof k === 'string' && Object.hasOwn(TINT, k); // النوع جاي من الشبكة: الغلط بيتتجاهل
const CLOSE = 5;               // متر: القنبلة اللي واقعة أقرب من كده بيبان معاها تحذير
const LIFT = .1; // ارتفاع القوس بالنسبة للمسافة. واطي عشان المسار كله يفضل جوه زاوية الكاميرا (حوالي 32 درجة بالعرض)
// نقطة على مسار الرمية: t من 0 لـ1
export const arc = (from, to, t, out) => { out.lerpVectors(from, to, t); out.y += 4 * LIFT * from.distanceTo(to) * t * (1 - t); return out; };

const mat = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .35, flatShading: true, ...o });
function shape(kind) {
  const g = new THREE.Group(), add = (geo, m, y = 0, x = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, 0); o.rotation.z = rz; g.add(o); }, dark = mat('#17120e'), col = new THREE.Color(...TINT[kind]), glow = mat(col, { emissive: col, emissiveIntensity: .55 });
  if (kind === 'frag') { add(new THREE.LatheGeometry([[0, -.07], [.035, -.066], [.058, -.036], [.064, 0], [.056, .038], [.032, .062], [0, .064]].map(p => new THREE.Vector2(...p)), 9), mat('#4c5a34')); add(new THREE.CylinderGeometry(.0655, .0655, .016, 9), glow, .002); }
  else { const r = kind === 'smoke' ? .04 : .034; add(new THREE.CylinderGeometry(r, r, .15, 12), mat(kind === 'smoke' ? '#6d7b80' : '#2c3034')); add(new THREE.CylinderGeometry(r * 1.06, r * 1.06, .03, 12), glow, .028); if (kind === 'flash') for (const y of [-.046, -.012]) add(new THREE.CylinderGeometry(r * 1.05, r * 1.05, .012, 12), dark, y); }
  add(new THREE.CylinderGeometry(.017, .022, .032, 8), dark, .078); add(new THREE.BoxGeometry(.014, .092, .022), mat('#b9bec3'), .052, .046, .3); add(new THREE.TorusGeometry(.018, .0035, 5, 12), mat('#d9a441'), .09, -.032); return g;
}

export class Nades {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(60, 1, .05, 80); this.scene.add(new THREE.HemisphereLight('#fff', '#7a6450', 2.6)); const sun = new THREE.DirectionalLight('#fff1dc', 2); sun.position.set(-1, 3, 1.5); this.scene.add(sun);
    this.models = {}; this.nades = []; this.arms = new Map(); this.handAt = new THREE.Vector3();
  }
  resize(w, h, fov) { this.cam.aspect = w / h; this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
  // make(kind, { held, q }) بترجّع نسخة جديدة. أو ('frag'|'smoke'|'flash', object3D) لموديل واحد
  setNade(kind, object) { if (typeof kind !== 'function') { this.models[kind] = object; return; } this.make = kind; this.warmNade(kind).catch(() => { }); }
  // تجهيز الرسم من بدري، خطوة في الفريم وبعد ما الفريم يترسم (setTimeout): جوه rAF نفسه بيزيد على شغل الفريم وبيطوّله
  async warmNade(make) { const frame = () => new Promise(ok => requestAnimationFrame(() => setTimeout(ok))), seen = new Set(); for (const held of [false, true]) for (const k in TINT) { const g = make(k, { held, q: 2 }), maps = []; let fresh = false; g.traverse(o => { if (!o.isMesh || seen.has(o.material)) return; seen.add(o.material); fresh = true; if (o.material.map) maps.push(o.material.map); }); if (!fresh) continue; await frame(); await this.r.compileAsync(g, this.cam, this.scene); for (const m of maps) { await frame(); this.r.initTexture(m); } } }
  // فيه موديل طاير ومحتاج update() وrender()
  get busy() { return this.nades.length > 0 || this.arms.size > 0; }
  clear() { for (const n of this.nades) this.scene.remove(n.g); this.nades.length = 0; for (const id of [...this.arms.keys()]) this.drop(id); }
  // held = لسه في إيد الخصم. userData.size = حجمها [في إيد الخصم، طالعة من إيدي، في الهوا]: بتطلع من الكف بنفس مقاسها على الشاشة، وبتكبر سنة عشان تتشاف من بعيد
  model(kind, held = false) { if (this.make && !this.models[kind]) { const g = this.make(kind, { held, q: this.q ?? 2 }); g.userData.size = [1.25, Math.min(1.35, this.w * .78 / (this.k || 1)), 2.5]; return g; } const g = new THREE.Group(); g.add((this.models[kind] || (this.plain ||= {})[kind] || (this.plain[kind] = shape(kind))).clone()); g.userData.size = [1.5, 1.2, 1.2]; return g; }
  // قنبلة في إيد لاعب تاني (fx.arming). المكان بيتحسب في fx من نقط إيده.
  // النداء المتكرر بيمدّ left بس. age (طور النبض) مابيرجعش من الأول أبدًا، ولا لما النوع يتغيّر، عشان الضوء مايومضش مع الشبكة
  hold(id, kind, on) {
    let a = this.arms.get(id); if (!on) { if (a) a.on = false; return; } if (!known(kind)) return;
    const who = this.who?.(id); if (this.who && (who === undefined || who?.down)) return; // خرج أو واقع: مايتعملش موديل مع كل نداء
    if (!a) this.arms.set(id, a = { kind: '', g: null, a: 0, age: 0, side: 0, set: false, p: new THREE.Vector3(), goal: new THREE.Vector3(), dir: [0, 1], q: new THREE.Quaternion() });
    if (a.kind !== kind) { if (a.g) this.scene.remove(a.g); a.kind = kind; a.g = this.model(kind, true); a.turned = 0; a.g.visible = false; this.scene.add(a.g); } a.on = true; a.left = HOLD; return a;
  }
  drop(id) { const a = this.arms.get(id); if (a) { a.on = false; this.scene.remove(a.g); this.arms.delete(id); } }
  // مكان الإيد في العالم. at: نقطة على الشاشة (gun.hand) أو null
  hand(at, left) { const c = this.cam, h = this.handAt; if (at) { const k = this.h / 2 / Math.tan(c.fov * Math.PI / 360) * c.zoom; h.set((at.x - this.w / 2) / k, (this.h / 2 - at.y) / k, -1).multiplyScalar(.6); } else h.set(left === false ? .2 : -.2, -.26, -.5); return h.applyQuaternion(c.quaternion); }
  // from: نقطة في العالم، أو رقم لاعب = من كفّه (ولو مش ظاهر: من بعيد في اتجاه to، فالأحسن تبعت نقطة من البوصلة).
  // بترمي من الإيد لحد to، وتنادي onland(to) لما توصل. kind: 'frag'|'smoke'|'flash' (وtrue القديمة = دخان)
  toss(to, kind, onland, from) {
    kind = kind === true ? 'smoke' : kind || 'frag'; if (!known(kind)) return; const his = from != null && !from.isVector3, g = this.model(kind), [held, first, air] = g.userData.size; if (his) { const a = this.arms.get(from), v = this.find(from), o = new THREE.Vector3(), t = { side: 0, goal: o }; if (a?.set) o.copy(a.p); else if (!v) o.copy(to).setY(0).setLength(8); else if (!this.palm(t, v)) this.ray(v.chest.x, v.chest.y, o).multiplyScalar(v.dist); from = o; if (a) this.drop([...this.arms].find(e => e[1] === a)[0]); }
    const s0 = his ? held : first, s1 = his ? Math.max(held, air) : air; g.scale.setScalar(s0); const n = { g, kind, s0, s1, warn: his && to.length() < CLOSE, from: (from || this.hand()).clone(), to: to.clone(), t: 0, land: onland, spin: 7 + Math.random() * 5, trail: 0 }; g.position.copy(n.from); this.scene.add(g); this.nades.push(n);
  }
  update(dt) {
    for (let i = this.nades.length; i--;) { const n = this.nades[i]; n.t += dt / (FUSE[n.kind] || 1); const t = Math.min(1, n.t); arc(n.from, n.to, t, n.g.position); n.g.scale.setScalar(n.s0 + (n.s1 - n.s0) * Math.min(1, t * 2.5)); n.g.rotation.x += n.spin * dt; n.g.rotation.z += n.spin * .6 * dt; this.streak?.(n, dt); if (t >= 1) { this.scene.remove(n.g); this.nades.splice(i, 1); n.land?.(n.to); } }
  }
  render() { if (this.busy) this.r.render(this.scene, this.cam); }
}
