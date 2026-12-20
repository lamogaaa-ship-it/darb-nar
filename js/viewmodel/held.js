// سلاح الخصم في إيده: النسخة الخفيفة من سلاحه راكبة على نقط الإيد اللي الكشف بيطلّعها. رسم بس، مالهاش دعوة بحساب الضرب.
// held.resize(w, h)؛ كل فريم: held.update(visible, gunOf, dt, cam, armor) وبعدها held.render(armor.busy). cam هي كاميرا المشهد (زاوية الفيديو والتكبير).
// armor (js/viewmodel/armor.js) اختياري: منه اتجاه الجسم ومكان الراس، والعمق المشترك (السلاح قدام القطع، وورا الجذع لو ضهره لينا).
// held.aim(id, { pitch, roll, yaw }) بالراديان من موبايله: pitch لفوق، roll مع عقارب الساعة من ناحيته، yaw من الخط اللي بينه وبيني (0 عليّ، + يمينه هو، null = من الكاميرا).
// held.arm(id, fx.arming(id, kind, on)) : ماسك قنبلة بإيد والسلاح في التانية
// held.act(id, 'reload', ثواني) ، held.act(id, 'swap') ، held.act(id, 'ads', true|false)
import * as THREE from 'three';
import { GUNS } from './manifest.js';
import { loadLow } from './rig.js';
import { byId } from '../weapons.js';

const MAX = [2, 7, 7], AHEAD = .26, BARE = 11, OFF = .15; // أقصى لاعبين حسب الجودة، الإيد قدام الصدر بكام متر، من غير كفوف بعد كام متر، وأقل مسافة بين محور السلاح ونص الراس
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), step = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const mixAt = (hz, dt) => 1 - Math.exp(-6.283 * hz * dt), UP = V(0, 1, 0), O = V();
const LIFT = { kaser: .08, dabbour: .085, hoga: .08, saqr: .075, gabbar: .03, ladgha: .035 }; // ارتفاع جسم السلاح عن المسكة: هو اللي يغطي الموبايل اللي في إيده
export const quality = () => +(document.body.dataset.q ?? 2);

function spark() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 1, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(.3, '#ffdf8a'); g.addColorStop(.6, 'rgba(255,120,30,.5)'); g.addColorStop(1, 'rgba(255,60,0,0)');
  x.fillStyle = g; x.translate(32, 32); x.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, r = i % 2 ? 11 : 22 + (i * 5) % 10; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); return new THREE.CanvasTexture(c);
}

// نسخة للاعب واحد: الهندسة والصور مشتركة، والخامة لوحدها عشان الشفافية. مثلثات كف الزناد الأول، فنقدر نخفي الكف التاني
function copy(root, gun) {
  const o = { gun, push: { value: 0 } }; root.updateMatrixWorld(true);
  root.traverse(n => { if (!n.isMesh) return; const m = new THREE.Mesh(n.geometry, deep(n.material.clone(), o.push)); n.matrixWorld.decompose(m.position, m.quaternion, m.scale); m.frustumCulled = false; if (/glove/.test(n.name)) o.hands = m; else o.mesh = m; if (o.hands === m && !n.geometry.userData.right) sides(n.geometry, n.matrixWorld, GUNS[gun]); }); return o;
}
// إزاحة في العمق بس (بالمتر ناحيتنا): السلاح مكانه على الشاشة زي ما هو، بس بيكسب القطع اللي على نفس اللاعب، ومابيكسبش لاعب تاني واقف قدامه
function deep(m, push) { m.onBeforeCompile = s => { s.uniforms.uPush = push; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPush;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 z = projectionMatrix * vec4(mvPosition.xy, min(mvPosition.z + uPush, -.06), 1.); gl_Position.z = z.z / z.w * gl_Position.w; }'); }; m.customProgramCacheKey = () => 'held'; return m; }
function sides(g, mat, d) {
  const R = [], L = [], I = g.index, v = V(), a = V(...d.gripR), b = V(...d.gripL); for (let i = 0; i < I.count; i += 3) { v.fromBufferAttribute(g.attributes.position, I.getX(i)).applyMatrix4(mat); (v.distanceTo(a) < v.distanceTo(b) || byId[d.id]?.side ? R : L).push(I.getX(i), I.getX(i + 1), I.getX(i + 2)); }
  g.setIndex([...R, ...L]); g.userData = { right: R.length };
}

class Slot {
  constructor(scene, map) {
    this.g = new THREE.Group(); this.g.visible = false; this.in = new THREE.Group(); this.g.add(this.in); scene.add(this.g);
    this.fire = new THREE.Sprite(new THREE.SpriteMaterial({ map, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false })); this.fire.visible = false; this.in.add(this.fire);
    this.off = V(); this.grip = V(); this.both = 1; this.q = new THREE.Quaternion(); this.id = null;
  }
  take(id) { this.id = id; this.gun = this.want = null; this.fresh = true; this.a = 0; this.sw = 0; this.kick = this.kv = this.fl = 0; this.side = 0; this.sign = 1; this.face = 1; this.ph = null; this.am = 0; this.bias = this.bt = 0; this.ap = this.ar = this.ay = 0; this.doing = null; this.low = 0; this.ads = this.adsTo = 0; this.eff = 0; this.nade = null; this.strip(); this.next = null; }
  strip() { for (const m of [this.mesh, this.hands]) { m?.removeFromParent(); m?.material.dispose(); } this.mesh = this.hands = this.push = null; }
  drop() { this.take(null); this.g.visible = false; }
}

export class Held {
  constructor(renderer, env = null) {
    this.r = renderer; this.scene = new THREE.Scene(); this.scene.environment = env; this.scene.environmentIntensity = .8; this.cam = new THREE.PerspectiveCamera(60, 1, .05, 60);
    this.sun = new THREE.DirectionalLight('#fff4e2', 2); this.sun.position.set(-1, 2.5, 2); this.scene.add(this.sun); this.map = spark(); this.slots = []; this.w = this.h = 1; this.gain = 1;
  }
  resize(w, h) { this.w = w; this.h = h; }
  // إضاءة المكان (js/viewmodel/light.js): level حوالين 1، وtint لون خفيف
  light(level, tint) { this.gain = level; this.scene.environmentIntensity = .8 * level; this.sun.intensity = 2 * level; if (tint) this.sun.color.copy(tint); }
  clear() { for (const s of this.slots) s.drop(); }
  slot(id, make) { let s = this.slots.find(s => s.id === id); if (s || !make) return s; s = this.slots.find(s => s.id === null); if (!s) this.slots.push(s = new Slot(this.scene, this.map)); s.take(id); return s; }

  update(visible, gunOf, dt, cam, armor = null) {
    const { w, h } = this, c = this.cam, q = clamp(quality(), 0, 2); c.fov = cam.fov; c.zoom = cam.zoom || 1; c.aspect = w / h; c.updateProjectionMatrix(); _iq.copy(cam.quaternion || _q.identity()).invert();
    const F = h / 2 / Math.tan(c.fov * Math.PI / 360) * c.zoom; let n = 0;
    for (const s of this.slots) s.seen = false;
    for (const v of visible) {
      if (n >= MAX[q]) break; const gun = gunOf(v.id); let s = this.slot(v.id, !!gun && v.fade > 0); if (!s || !gun) continue; s.seen = true; n++;
      if (gun && GUNS[gun] && gun !== s.want) this.wear(s, gun);
      const b = armor?.body(v.id) || null; this.pose(s, v, F, dt, b); this.draw(s, v, dt, b);
    }
    for (const s of this.slots) if (s.id !== null && !s.seen) { s.a -= dt * 7; s.g.visible = s.a > .02; if (s.a <= 0) s.drop(); else this.alpha(s); }
  }
  // موديل جديد: القديم ينزل الأول (s.sw) وبعدين الجديد يطلع
  wear(s, gun) {
    s.want = gun; loadLow(gun).then(root => {
      if (s.want === gun && s.id !== null) s.next = copy(root, gun);
    }).catch(() => { if (s.want === gun) setTimeout(() => { if (s.want === gun) s.want = null; }, 3000); });
  }
  pose(s, v, F, dt, b) {
    const P = v.pts, C = v.chest, d = Math.max(.6, b ? b.dist : v.dist), k = d / F, X = p => (p.x - C.x) * k, Y = p => -(p.y - C.y) * k, w = byId[s.gun || s.want];
    const rx = X(P.wrR), ry = Y(P.wrR), lx = X(P.wrL), ly = Y(P.wrL), vr = P.wrR.v, vl = P.wrL.v, sx = (X(P.shL) + X(P.shR)) / 2, sy = (Y(P.shL) + Y(P.shR)) / 2;
    if (b) s.face = b.facing; else s.face += (clamp((X(P.shL) - X(P.shR)) / .3, -1, 1) - s.face) * mixAt(.8, dt);
    // ws: وشه لينا 1، ضهره -1 (السلاح الناحية التانية من جسمه). من غير إطارات: زي الأول، ناحيتنا دايمًا
    const ws = b ? clamp(s.face * 1.5, -1, 1) : 1, z = Math.max(.45, d - AHEAD * ws); s.eff = d / this.cam.zoom; s.ads += (s.adsTo - s.ads) * mixAt(2.2, dt);
    // ماسك قنبلة (held.arm): السلاح في الإيد التانية لوحدها، ونازل سنة
    if (s.nade && !s.nade.on) s.nade = null; const busy = s.nade?.side || 0; if (busy) s.side = -busy;
    const both = busy ? 0 : (1 - step(.26, .4, Math.hypot(rx - lx, ry - ly))) * step(.25, .55, Math.min(vr, vl)), any = step(.12, .32, busy ? busy > 0 ? vl : vr : Math.max(vr, vl));
    s.both += (both - s.both) * (s.fresh ? 1 : mixAt(1.2, dt));
    // إيد واحدة: الأعلى والأوضح، ومابتتبدّلش غير لو الفرق كبير
    const score = (ry + vr * .5) - (ly + vl * .5); if (!busy && (!s.side || score * s.side < -.14)) s.side = score >= 0 ? 1 : -1; const R = s.side > 0, hx = R ? rx : lx, hy = R ? ry : ly, e = R ? P.elR : P.elL, fx = hx - X(e), fy = hy - Y(e), fl = Math.hypot(fx, fy) || 1, reach = Math.min(1, .12 / fl);
    // مكان السلاح: نص الكفّين لو الاتنين مع بعض، أو كف إيد واحدة (قدام الرسغ شوية)، أو الصدر لو مش باينين
    let ox = ((hx + fx * reach) * (1 - both) + (rx + lx) / 2 * both) * any, oy = ((hy + fy * reach) * (1 - both) + ((ry + ly) / 2 + .05) * both) * any - .06 * (1 - any);
    s.low += ((busy ? 1 : 0) - s.low) * mixAt(1.6, dt); oy -= .07 * s.low; if (s.ads > .01) { const e = s.ads * .75; ox += (X(P.head) - ox) * e * .6; oy += (Y(P.head) - .1 - oy) * e; } // بيصوّب: السلاح يترفع لخط عينه
    // الاتجاه: الكعب عند كتفه والماسورة ناحيتنا، ومفتوحة على الجنب كفاية عشان السلاح يتقري مش يبقى نقطة
    const lat = ox - sx + .12 * s.face; if (lat * s.sign < -.14) s.sign = -s.sign; const yaw = s.sign * clamp(Math.abs(lat) * 2.1, w?.side ? .55 + .55 * s.both : .62, 1.35), pitch = clamp((oy - sy + .16) * .5, -.35, .3);
    const D = _d.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch) * ws), single = (1 - both) * any; _e.set(fx / fl, fy / fl, .7 * ws).normalize(); D.lerp(_e, single * step(-.1, .25, sy - hy - .15)).normalize(); const up = b ? _u.copy(b.up).applyQuaternion(_iq) : UP, aimed = this.phone(s, b, D, up, yaw, dt);
    _m.lookAt(O, D, up); _q.setFromRotationMatrix(_m); if (aimed) _q.multiply(_r.setFromAxisAngle(Z, -s.ar * aimed));
    if (s.fresh) { s.off.set(ox, oy, 0); s.q.copy(_q); if (any > .3 || v.fade > .5) s.fresh = false; }
    else { const jump = Math.hypot(ox - s.off.x, oy - s.off.y), m = mixAt(2 + Math.min(6, jump * 22), dt); s.off.x += (ox - s.off.x) * m; s.off.y += (oy - s.off.y) * m; s.q.slerp(_q, mixAt(1.5 + Math.min(2.5, s.q.angleTo(_q) * 1.6) + 5 * aimed, dt)); }
    const px = C.x + s.off.x / k, py = C.y - s.off.y / k; s.g.position.set((px - this.w / 2) / F * z, -(py - this.h / 2) / F * z, -z); s.g.quaternion.copy(s.q); s.z = z; if (b && s.mesh) this.clearHead(s, b);
  }
  // اتجاه موبايله الحقيقي. الميل من حساس الجاذبية دقيق، واللفّة من البوصلة بتتظبط على اتجاه جسمه في الكاميرا. بترجّع الوزن 0..1
  phone(s, b, D, up, camYaw, dt) {
    const a = s.ph; s.am += ((a && a.age < 1.2 ? 1 : 0) - s.am) * mixAt(1.6, dt); if (!a || s.am < .01) return 0; a.age += dt; const m = mixAt(5, dt); s.ap += (a.pitch - s.ap) * m; s.ar += turnTo(a.roll - s.ar) * m; let y = null;
    if (a.yaw != null) { s.ay += turnTo(a.yaw - s.ay) * m; if (b && b.facing > .6) { const c = _e.copy(b.f).applyQuaternion(_iq), body = Math.atan2(-c.x, c.z); s.bt += dt; s.bias += turnTo(turnTo(s.ay - body) - s.bias) * mixAt(.01 + .3 / (1 + s.bt * s.bt * 4), dt); } // غلطة البوصلة بتتعرف في أول ثانيتين، وبعدها بتتعدّل على مهل عشان لفّة موبايله ماتتاخدش غلطة
      y = turnTo(s.ay - s.bias); }
    // ناحيتنا بالظبط السلاح بيبقى نقطة: بنسيبه مفتوح سِنّة على نفس الناحية عشان يتقري
    const flat = y == null ? -camYaw * .6 : Math.sign(y * 8 - s.sign) * Math.hypot(y, .24), cp = Math.cos(s.ap); _e.set(-Math.sin(flat) * cp, 0, Math.cos(flat) * cp * (y == null && b && b.facing < 0 ? -1 : 1)).addScaledVector(up, Math.sin(s.ap)).normalize(); D.lerp(_e, s.am).normalize(); return s.am;
  }
  // محور السلاح مايعدّيش جوه الراس أو الخوذة: لو قرّب بنزقّه بعيد عنها
  clearHead(s, b) {
    const d = GUNS[s.gun], H = _h.copy(b.head.p).applyQuaternion(_iq), min = OFF * (.5 + .5 * b.scale); _a.set(0, 0, d.back).sub(s.grip).applyQuaternion(s.q).add(s.g.position); _b.fromArray(d.muzzle).sub(s.grip).applyQuaternion(s.q).add(s.g.position).sub(_a);
    const t = clamp(_p.copy(H).sub(_a).dot(_b) / _b.lengthSq(), 0, 1); _p.copy(_a).addScaledVector(_b, t).sub(H); const l = _p.length(); if (l >= min) return; if (l < .02) _p.set(0, -1, .4); else _p.y = Math.min(_p.y, .02); _p.normalize(); s.g.position.addScaledVector(_p, min - l);
  }
  draw(s, v, dt, b) {
    if (s.next) { s.sw -= dt * 9; if (s.sw <= 0 || !s.mesh) { s.strip(); Object.assign(s, s.next); const d = GUNS[s.gun]; s.next = null; s.sw = 0; s.in.add(s.mesh); if (s.hands) { s.in.add(s.hands); s.hands.onBeforeRender = (r, sc, c, g) => g.setDrawRange(0, s.two ? Infinity : g.userData.right); } s.fire.position.fromArray(d.muzzle); s.gR = V(...d.gripR); s.gL = V(...d.gripL); } }
    else if (s.mesh) s.sw = Math.min(1, s.sw + dt * 7);
    s.kv += (-s.kick * 260 - s.kv * 19) * dt; s.kick += s.kv * dt; s.fl -= dt; s.fire.visible = s.fl > 0 && !(b && s.face < -.4); const act = this.acting(s, dt);
    if (s.mesh) { s.in.rotation.x = s.kick * .22; const two = s.both * (byId[s.gun]?.side ? 0 : 1); s.grip.lerpVectors(s.gR, s.gL, .12 + .36 * two); s.grip.y += .035 + (LIFT[s.gun] - .035) * two; if (byId[s.gun]?.side) s.grip.lerp(_p.set(0, GUNS[s.gun].muzzle[1] + .026, GUNS[s.gun].muzzle[2] * .24), s.both); if (s.hands) { s.hands.visible = quality() > 0 && s.eff < BARE; s.two = two > .5; } s.push.value = b ? .8 * step(-.45, -.1, s.face) - .12 * step(-.1, -.45, s.face) : 0; if (act) { s.in.rotation.x += act.x; s.in.rotation.z = act.z; } else s.in.rotation.z = 0; s.in.position.copy(s.grip).negate().applyEuler(s.in.rotation); s.in.position.z += s.kick * .07; if (act) s.in.position.y += act.y; }
    const goal = step(.03, .5, v.fade) * (b ? 1 - step(-.1, -.5, s.face) * (1 - step(.12, .32, Math.max(v.pts.wrL.v, v.pts.wrR.v))) : step(-.5, -.1, s.face)); s.a += (goal - s.a) * Math.min(1, dt * 14); s.g.visible = !!s.mesh && s.a * s.sw > .02; this.alpha(s);
  }
  // التعمير والتبديل: الموديل الخفيف قطعة واحدة، فالحركة كلها ميل ونزول ونفضتين مكان الخزنة
  acting(s, dt) {
    const a = s.doing; if (!a) return null; a.t += dt / a.len; if (a.t >= 1) { s.doing = null; return null; } const t = a.t, e = step(0, a.k === 'swap' ? .45 : .16, t) * (1 - step(a.k === 'swap' ? .55 : .84, 1, t)), n = (c, w) => Math.exp(-(((t - c) / w) ** 2));
    return a.k === 'swap' ? Object.assign(_act, { x: -.9 * e, y: -.22 * e, z: .25 * e }) : Object.assign(_act, { x: .34 * e + .1 * n(.88, .03), y: -.045 * e - .03 * n(.34, .05) + .035 * n(.64, .035), z: -.5 * e });
  }
  alpha(s) { if (!s.mesh) return; const a = s.a * Math.min(1, s.sw); for (const o of [s.mesh, s.hands]) if (o) { const m = o.material; m.opacity = a; if (m.transparent !== a < .985) { m.transparent = a < .985; m.needsUpdate = true; } } s.fire.material.opacity = a * (document.body.classList.contains('calm') ? .45 : 1); }

  // ضرب: نار ماسورة صغيرة وارتداد على سلاحه
  fire(id) { const s = this.slot(id); if (!s?.mesh) return; const k = byId[s.gun]?.kick || 1; s.kv += 5 + 4 * k; s.fl = .06; s.fire.material.rotation = Math.random() * 6.283; s.fire.scale.setScalar((.2 + .1 * k) * (1 + Math.random() * .3)); }
  // اتجاه موبايله. الشبكة هتبعته 10 لـ15 مرة في الثانية، ولو وقف السلاح بيرجع لاتجاه الكاميرا
  aim(id, { pitch = 0, roll = 0, yaw = null } = {}) { const s = this.slot(id); if (!s || ![pitch, roll, yaw ?? 0].every(Number.isFinite)) return; const p = clamp(pitch, -1.2, 1.2), y = yaw == null ? null : turnTo(yaw); if (!s.ph) { s.ap = p; s.ar = roll; s.ay = y ?? 0; } s.ph = { pitch: p, roll: turnTo(roll), yaw: y, age: 0 }; }
  // ماسك قنبلة. a من fx.arming(id, kind, on): { side: 1 يمين أو -1 شمال، on }. لما on تبقى false السلاح بيرجع لإيديه الاتنين لوحده
  arm(id, a) { const s = this.slot(id); if (s) s.nade = a || null; }
  act(id, what, v) { const s = this.slot(id); if (!s) return; if (what === 'ads') s.adsTo = v === false ? 0 : 1; else if (what === 'reload') { s.adsTo = 0; s.doing = { k: 'reload', t: 0, len: clamp(v || byId[s.gun || s.want]?.reload || 1.8, .3, 8) }; } else if (what === 'swap') { s.adsTo = 0; s.doing = { k: 'swap', t: 0, len: .5 }; } }
  // مكان على سلاحه بالـCSS px، أو null لو مش باين
  point(id, name = 'muzzle') {
    const s = this.slot(id); if (!s?.mesh || !s.g.visible || s.a < .15) return null; const p = _p.fromArray(GUNS[s.gun][name] || GUNS[s.gun].muzzle); s.g.updateWorldMatrix(true, false); s.in.updateWorldMatrix(false, false); p.applyMatrix4(s.in.matrixWorld); const dist = -p.z; p.project(this.cam);
    return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h, dist };
  }
  get busy() { return this.slots.some(s => s.g.visible); }
  // keep: القطع لسه راسمة والعمق مشترك معاها
  render(keep = false) { if (!this.busy) return; if (!keep) this.r.clearDepth(); this.r.render(this.scene, this.cam); }
}
const turnTo = a => Math.atan2(Math.sin(a), Math.cos(a)), _act = { x: 0, y: 0, z: 0 }, Z = V(0, 0, 1);
const _d = V(), _e = V(), _p = V(), _u = V(), _h = V(), _a = V(), _b = V(), _q = new THREE.Quaternion(), _iq = new THREE.Quaternion(), _r = new THREE.Quaternion(), _m = new THREE.Matrix4();
