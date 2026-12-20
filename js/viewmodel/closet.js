// لوحة «هيئة الخصم» جوه اختبار الكشف: زرار لكل طقم وسلاح، على الشخص اللي قدام الكاميرا أو على عروسة بتلف.
// الربط (docs/patches/armor-p3.patch): const closet = new Closet(armor, held) مرة، وكل فريم: seen = closet.people(seen, cam, w, h, dt).
// closet.kitOf(id) وcloset.gunOf(id) بيرجّعوا undefined لأي لاعب مش في اللوحة.
import * as THREE from 'three';
import { WEAPONS } from '../weapons.js';
import { TEAMS } from '../gear.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// مفاصل عروسة بالمتر: الأصل نص الكتاف، وشّها -z، و+x يمينها
const LEGS = { hip: [.09, -.52, 0], kn: [.11, -.95, -.03], an: [.12, -1.36, .03] };
export const POSES = { aim: [[.23, -.23, -.1], [.065, -.12, -.27]], high: [[.2, -.15, -.2], [.06, .07, -.29]], low: [[.24, -.25, -.02], [.1, -.36, -.22]], down: [[.22, -.27, .02], [.25, -.51, -.04]] };
const HEAD = [0, .268, -.035];
// عروسة ثلاثية الأبعاد بتطلّع نفس شكل visible بتاع anchors.js. بتستخدمها اللوحة والاختبار
export class Doll {
  constructor(id = 'lab') {
    const p = {}; for (const n of ['head', 'shL', 'shR', 'elL', 'elR', 'wrL', 'wrR', 'hipL', 'hipR', 'knL', 'knR', 'anL', 'anR']) p[n] = { x: 0, y: 0, v: 1 };
    this.v = { id, key: id, status: 'enemy', conf: 1, dist: 3, age: 0, lost: false, fade: 1, mask: null, pts: p, chest: { x: 0, y: 0, r: 0 }, box: { x: 0, y: 0, w: 0, h: 0 }, knee: { L: V(), R: V() }, ankle: { L: V(), R: V() } };
    this.at = V(0, -.1, -3); this.yaw = 0; this.lean = 0; this.pose = 'aim'; this.size = 1; this.jig = 0; this.q = new THREE.Quaternion(); this.p = V();
  }
  // yaw = 0 وشه لينا، ±π/2 جنب، π ضهره
  project(cam, w, h, rnd = Math.random) {
    const F = h / 2 / Math.tan(cam.fov * Math.PI / 360) * (cam.zoom || 1), P = this.v.pts, iq = _iq.copy(cam.quaternion).invert(), [E, W] = POSES[this.pose], turn = this.q.setFromEuler(_e.set(0, Math.PI + this.yaw, this.lean)), j = () => this.jig ? (rnd() - .5) * this.jig : 0;
    const put = (n, x, y, z) => { const p = this.p.set(x, y, z).multiplyScalar(this.size).applyQuaternion(turn).add(this.at); const o = P[n]; this.v.knee && (n[0] === 'k' ? this.v.knee : n[0] === 'a' ? this.v.ankle : null)?.[n[2]]?.copy(p); p.applyQuaternion(iq); if (o) { o.x = w / 2 + F * p.x / -p.z + j(); o.y = h / 2 - F * p.y / -p.z + j(); } return -p.z; };
    put('head', ...HEAD); for (const [S, k] of [['L', -1], ['R', 1]]) { put('sh' + S, .17 * k, 0, 0); put('el' + S, E[0] * k, E[1], E[2]); put('wr' + S, W[0] * k, W[1], W[2]); for (const n in LEGS) put(n + S, LEGS[n][0] * k, LEGS[n][1], LEGS[n][2]); }
    const d = -_a.copy(this.at).applyQuaternion(iq).z, c = this.v.chest, sx = (P.shL.x + P.shR.x) / 2, sy = (P.shL.y + P.shR.y) / 2; this.v.dist = d * (1 + (this.jig ? (rnd() - .5) * this.jig * .012 : 0)); P.head.r = .12 * F / d; c.x = sx + ((P.hipL.x + P.hipR.x) / 2 - sx) * .28; c.y = sy + ((P.hipL.y + P.hipR.y) / 2 - sy) * .28; c.r = Math.max(P.head.r, Math.abs(P.shL.x - P.shR.x) * .55);
    const b = this.v.box, r = .34 * F / d; b.x = c.x - r; b.w = 2 * r; b.y = P.head.y - P.head.r * 1.2; b.h = Math.max(P.anL.y, P.anR.y) - b.y; return this.v;
  }
}
const _iq = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _a = V();

const CSS = `
#closet{position:absolute;top:calc(60px + var(--t,0px));bottom:calc(10px + var(--b,0px));left:calc(12px + var(--l,0px));width:min(290px,36vw);display:none;flex-direction:column;gap:8px;background:#17120ee6;border-radius:16px;padding:10px;pointer-events:auto;text-shadow:none;z-index:3}
body.closet #closet{display:flex}body.closet #labui,body.closet #over,body.closet #tag{display:none!important}
#closet .sc{overflow-y:auto;touch-action:pan-y;display:grid;gap:8px;min-height:0;flex:1;align-content:start}#closet .row{display:grid;grid-template-columns:repeat(auto-fill,minmax(76px,1fr));gap:6px}
#hud #closet button{position:static;min-height:44px;border-radius:10px;background:#ffe9cf;color:#17120e;text-shadow:none;font-size:13px;line-height:1.2;padding:2px 6px;touch-action:pan-y}#hud #closet button.on{background:#ff5a1f}#hud #closet button.x{background:none;color:#ffe9cf;min-width:44px}#hud #closet button:active{transform:scale(.96)}
#closet h3{font:400 22px/1 Lalezar,Readex,sans-serif}#closet .top{display:flex;justify-content:space-between;align-items:center}#closet p{font-size:12px;line-height:1.35;opacity:.85}#hud #labkit{background:#ffc42e!important}`;

export class Closet {
  constructor(armor, held, { labui = document.getElementById('labui'), hud = document.getElementById('hud') } = {}) {
    this.armor = armor; this.held = held; this.hud = hud; this.on = false; this.kit = { vest: 2, helmet: true, face: undefined, color: TEAMS[0].color }; this.gun = 'kaser'; this.real = false; this.yaw = 0; this.spin = true; this.d = 2.6; this.n = 1; this.pose = 'aim'; this.sway = false; this.t = 0; this.dolls = Array.from({ length: 7 }, (_, i) => new Doll(i ? 'd' + i : 'lab'));
    const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); const b = document.createElement('button'); b.id = 'labkit'; b.textContent = 'هيئة الخصم'; b.onclick = () => this.open(); labui?.lastElementChild?.append(b); this.build();
  }
  build() {
    const el = this.el = document.createElement('div'); el.id = 'closet'; const top = document.createElement('div'); top.className = 'top'; top.innerHTML = '<h3>هيئة الخصم</h3>'; const x = document.createElement('button'); x.className = 'x'; x.textContent = 'قفل'; x.onclick = () => this.close(); top.append(x); const sc = document.createElement('div'); sc.className = 'sc'; this.note = document.createElement('p'); el.append(top, this.note, sc);
    // one: اختيار واحد من الصف. flip: مفتاح. من غيرهم: فعل لمرة
    const row = (title, items, kind, at = 0) => { const p = document.createElement('p'), r = document.createElement('div'); p.textContent = title; r.className = 'row'; items.forEach(([t, fn], i) => { const b = document.createElement('button'); b.textContent = t; if (kind === 'one' && i === at) b.className = 'on'; b.onclick = () => { const v = fn(); if (kind === 'one') for (const c of r.children) c.classList.toggle('on', c === b); if (kind === 'flip') b.classList.toggle('on', !!v); }; r.append(b); }); sc.append(p, r); return r; };
    const K = this.kit, ids = () => this.n > 1 && !this.real ? this.dolls.slice(0, this.n).map(d => d.v.id) : ['lab'];
    row('السترة والكتّافات', [['من غير', () => K.vest = 0], ['خفيفة', () => K.vest = 1], ['متوسطة', () => K.vest = 2], ['تقيلة', () => K.vest = 3]], 'one', 2);
    const r = row('الراس', [['خوذة', () => K.helmet = !K.helmet], ['واقي وش', () => K.face = !(K.face ?? K.vest === 3)]], 'flip'); r.firstChild.classList.add('on');
    row('لون الفريق', [...TEAMS.map(t => [t.name, () => K.color = t.color]), ['زميل', () => { for (const d of this.dolls) d.v.status = d.v.status === 'ally' ? 'enemy' : 'ally'; }]], 'one');
    row('السلاح', [...WEAPONS.map(w => [w.name, () => this.gun = w.id]), ['من غير', () => this.gun = null]], 'one');
    row('بيعمل إيه', [['ضرب', () => ids().forEach(i => this.held.fire(i))], ['تعمير', () => ids().forEach(i => this.held.act(i, 'reload'))], ['تبديل', () => ids().forEach(i => this.held.act(i, 'swap'))]]);
    row('موبايله', [['تصويب', () => { this.ads = !this.ads; ids().forEach(i => this.held.act(i, 'ads', this.ads)); return this.ads; }], ['بيتحرك', () => this.sway = !this.sway]], 'flip');
    row('اتضرب في', [['الراس', 'head'], ['الصدر', 'chest'], ['البطن', 'belly'], ['الدراع', 'arm']].map(([t, p]) => [t, () => ids().forEach(i => this.armor.hit(i, p))]).concat([['طيّر الخوذة', () => ids().forEach(i => this.armor.drop(i, 'helmet'))], ['رجّع الكل', () => this.armor.clear()]]));
    row('الوقفة', [['بيلف', () => this.spin = true], ['وش', () => this.face(0)], ['جنب', () => this.face(Math.PI / 2)], ['ضهر', () => this.face(Math.PI)]], 'one');
    row('المسافة', [['قريب', () => this.d = 2.6], ['متوسط', () => this.d = 8], ['بعيد', () => this.d = 13]], 'one'); row('العدد', [['1', () => this.n = 1], ['4', () => this.n = 4], ['7', () => this.n = 7]], 'one');
    row('على مين', [['العروسة', () => { this.real = false; }], ['شخص حقيقي', () => { this.real = true; }]], 'one'); this.hud?.append(el);
  }
  face(a) { this.spin = false; this.yaw = a; return true; }
  open() { this.on = true; document.body.classList.add('closet'); this.armor.load(); }
  close() { if (!this.on) return; this.on = false; document.body.classList.remove('closet'); this.armor.doll = false; this.armor.clear(); this.held.clear(); }
  kitOf(id) { return this.on && (id === 'lab' || /^d\d$/.test(id)) ? this.kit : undefined; }
  gunOf(id) { return this.on && (id === 'lab' || /^d\d$/.test(id)) ? this.gun : undefined; }
  people(seen, cam, w, h, dt) {
    if (!this.on) return seen; this.t += dt; const real = this.real; this.armor.doll = !real; if (this.t - (this.told || 0) > .4) { this.told = this.t; const i = this.armor.r.info.render; this.note.textContent = `${real ? seen.length ? 'على الشخص اللي قدام الكاميرا' : 'مفيش حد ظاهر' : 'على العروسة'}. أوامر رسم ${i.calls}، مثلثات ${Math.round(i.triangles / 1000)} ألف`; }
    if (this.sway) { const t = this.t; for (const id of real ? ['lab'] : this.dolls.slice(0, this.n).map(d => d.v.id)) this.held.aim(id, { pitch: Math.sin(t * 1.9) * .35, roll: Math.sin(t * 1.3) * .4, yaw: Math.sin(t * .9) * .6 }); }
    if (real) return seen; if (this.spin) this.yaw = (this.yaw + dt * .7) % (Math.PI * 2); const L = []; for (let i = 0; i < this.n; i++) { const d = this.dolls[i], k = i ? (i % 2 ? -1 : 1) * Math.ceil(i / 2) : 0; d.yaw = this.yaw; d.pose = this.pose; _a.set(this.n > 1 ? k * .8 : .35, -.12, -this.d - Math.abs(k) * .5).applyQuaternion(cam.quaternion); d.at.copy(_a); L.push(d.project(cam, w, h)); } return L.sort((a, b) => a.dist - b.dist);
  }
}
