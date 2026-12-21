// اللي بيحصل للكاميرا نفسها: نفضة، انفصال ألوان، موجة ضغط، حواف، وألوان بتبهت.
// الأرقام هنا، والرسم على صورة الكاميرا في js/cine (shake وsplit وwarp وmute كل فريم). الملف ده مابيلمسش #cam ولا بيرسم فيديو.
import * as THREE from 'three';
import { BODY_V, LENS_F } from './shaders.js';
import { pass, corners } from './quads.js';

const U = v => ({ value: v }), V2 = () => U(new THREE.Vector2());
const SPLIT = .34;                       // مدة انفصال الألوان بعد الضربة
const quad = (f, u) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', corners()); const m = new THREE.Mesh(g, pass(BODY_V, f, u)); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; return m; };

const REST = 1000; // أقصى انتظار لنور ممنوع عشان نور المكان نفسه بيتغيّر (js/cine/room.js restless)
const GAP = 540; // مللي بين كل نورين كبار على الشاشة. أكتر من نص ثانية عشان أي 3 أنوار ياخدوا أكتر من ثانية (500 بالظبط كانت بتسمح بـ3)، وتحتهم مساحة للشرر والموجات الصغيرة عشان المجموع مايعدّيش 3 (tests/fx.mjs ‏ONLY=flash)
const BIG = 1100; // نفس الحد بعد قتلة خصم كبير على الشاشة: التفتّت لوحده ومضتين (الوهج، وبعده الشظايا)، فاتنين في ثانية = 4. القتلة اللي في النص بتاخد الختم (js/fx/index.js)

export class Lens {
  // cine: js/cine/index.js. من غيره (اختبار المؤثرات لوحدها) الكاميرا بتفضل ثابتة والباقي شغّال
  constructor(res, cine = null) {
    this.cine = cine; this.now = 0; const rect = U(new THREE.Vector4(0, 0, 1, 1)); this.rect = rect.value;
    this.lu = { uRes: res, uRect: rect, uDir: V2(), uMiss: V2(), uT: U(0), uHurt: U(0), uHasDir: U(0), uLow: U(0), uHead: U(0), uShield: U(0), uDeath: U(0), uMissA: U(0), uFine: U(1), uBlind: U(0), uSoft: U(0) };
    this.over = quad(LENS_F, this.lu); this.low = 0; this.reset();
  }
  reset() { this.x = this.y = this.r = this.vx = this.vy = this.vr = 0; this.punch = 0; this.split = 9; this.amt = 0; this.blur = 0; this.hurt = this.head = this.shield = this.miss = 0; this.dead = false; this.death = 0; this.lowA = 0; this.quake = 0; this.sh = 9; this.shLen = 0; this.fls = []; this.next = null; this.lit = -1e9; this.hold = GAP; this.blind = 0; this.still = true; this.dx = .7; this.dy = .2; this.push(); }
  // zoom: زقّة تكبير بترجع لوحدها (الطلقة، من cine.kick)
  kick(x, y, r = 0, zoom = 0) { this.vx += x; this.vy += y; this.vr += r; this.still = false; if (zoom > this.punch) this.punch = zoom; }
  // موجة ضغط بتشوّه صورة الكاميرا نفسها لأقل من نص ثانية: مركز ونص قطر آخرها وقوتها بالبكسل
  shock(x, y, size, power) { this.sh = 0; this.shLen = .46; this.shX = x; this.shY = y; this.shR = size; this.shP = power; }
  // الإذن لأي نور بياخد مساحة كبيرة: فلاش، انفجار، ضربة راس أو درع عليك، وموجة أو قتل خصم مالي الشاشة. اللي في نفس اللحظة نور واحد، واللي قبل GAP لأ
  // نور المكان نفسه بيتغيّر (باب بيتفتح، التعريض بيتظبط): ممنوع كمان، عشان المجموع مايعدّيش 3 في الثانية. wait: اللي مستني دوره، ومابيستناش المكان أكتر من REST. wait.big: قتلة خصم كبير
  light(wait) { const t = this.now - this.lit; if (wait && !wait.t) wait.t = this.now; if (t > 0 && t < this.hold || t !== 0 && this.cine?.room?.restless(this.now) && !(wait && this.now - wait.t >= REST)) return false; this.hold = wait?.big || t === 0 && this.hold === BIG ? BIG : GAP; this.lit = this.now; return true; }
  // فلاش: power من 0 لـ1 بيحدد البياض ومدته. كذا فلاش ورا بعض: كل واحد بمنحناه، والظاهر هو الأعلى فيهم، فالتاني مابيعيدش الأول ولا بيقصّره.
  // اللي جه بدري عن دوره بيستنى (أقل من GAP، أو لحد REST لو نور المكان بيتغيّر) ومابيضيعش، وكل اللي مستنيين بيبقوا واحد بالأقوى
  // go: الصوت والاهتزاز. بيتنده مع أول فريم فيه البياض، فلو النور استنى الصوت بيستنى معاه. مفيش نور أصلًا (ميت) = على طول
  flash(power, ms, go, wait) { power = Math.max(0, Math.min(1, power)); if (!(power > 0) || this.dead) return go?.(); if (!this.light(wait)) { const n = this.next ||= { p: 0, ms, t: wait?.t ?? this.now }; n.p = Math.max(n.p, power); n.ms = Math.max(n.ms, ms); n.go ||= go; return; } go?.(); const L = this.fls; if (L.length > 3) L.splice(L.reduce((a, f, i) => f.len - f.t < L[a].len - L[a].t ? i : a, 0), 1); L.push({ t: 0, p: power, len: ms / 1000 * (.4 + .6 * power) }); }
  get busy() { return this.quake > .01 || this.sh < this.shLen || this.fls.length > 0 || !!this.next || !this.still || this.punch > .0005 || this.split < SPLIT || this.hurt > 0 || this.head > 0 || this.shield > 0 || this.miss > 0 || this.death > 0 || this.dead || this.low > 0 || this.lowA > .01; }
  // موت: أي بياض شغّال أو مستني بيتلغى
  die() { this.dead = true; this.next = null; this.fls.length = 0; }
  // ضربة فيك. d: اتجاه على الشاشة أو null. لو النور ممنوع: الهزة وانفصال الألوان والشرخ والسهم زي ما هم، من غير وهج الراس والدرع والزغللة
  strike(d, power, { head, shield, calm, q }) {
    const k = calm ? .3 : 1; if (d) { this.lu.uDir.value.set(d.x, d.y); this.kick(-d.x * 420 * power * k, -d.y * 420 * power * k, (d.x || .3) * -1.1 * power * k); } else this.kick((Math.random() - .5) * 300 * power * k, 260 * power * k, (Math.random() - .5) * power * k);
    this.lu.uHasDir.value = d ? 1 : 0; const glow = !(head || shield) || this.light(); if (shield) { if (glow) this.shield = calm ? .55 : 1; } else this.hurt = Math.min(1, Math.max(this.hurt, (calm ? .5 : .75) + power * .2)); if (head && glow) this.head = calm ? .35 : 1;
    if (q > 0 && !calm) { this.split = 0; this.amt = (shield ? 7 : 11) * power * (head ? 1.5 : 1); this.blur = head && glow ? 1 : 0; this.dx = d ? d.x : .7; this.dy = d ? d.y : .2; }
  }
  // الكاميرا: التكبير اللي بيخبّي الحواف وقت النفضة محسوب في cine. آخر نداء قبل الهدوء كله أصفار
  push() {
    const c = this.cine; if (!c) return; c.shake(this.x, this.y, this.r, this.punch > .0005 ? this.punch : 0); const k = this.split < SPLIT ? 1 - this.split / SPLIT : 0; c.split(this.amt * k * k, { x: this.dx, y: this.dy, blur: this.blur * k });
    const z = this.sh < this.shLen ? this.sh / this.shLen : 1, e = 1 - (1 - z) * (1 - z); c.warp(z < 1 ? { x: this.shX, y: this.shY, r: this.shR * (.1 + .9 * e), k: this.shP * (1 - z) * Math.min(1, z * 9), wide: Math.max(12, this.shR * (.1 + .12 * e)) } : null);
    c.mute(this.dead ? .95 : this.low * .62, this.dead ? .82 : 1);
  }
  step(now, dt, w, h, calm, q) {
    if (this.next) { const n = this.next; this.next = null; this.flash(n.p, n.ms, n.go, n); } this.rect.set(0, 0, w, h); const L = this.lu;
    if (this.quake > .01) { const a = this.quake * dt * 5200; this.kick((Math.random() - .5) * a, (Math.random() - .5) * a, (Math.random() - .5) * a * .006); this.quake *= Math.max(0, 1 - dt * 5.5); } else this.quake = 0;
    if (!this.still) { const K = 620, C = 30; for (let i = 0; i < 2; i++) { const s = dt / 2; this.vx += (-K * this.x - C * this.vx) * s; this.vy += (-K * this.y - C * this.vy) * s; this.vr += (-K * this.r - C * this.vr) * s; this.x += this.vx * s; this.y += this.vy * s; this.r += this.vr * s; } if (Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.r) * 8 < .05 && Math.abs(this.vx) + Math.abs(this.vy) < 2) { this.x = this.y = this.r = this.vx = this.vy = this.vr = 0; this.still = true; } }
    this.punch *= Math.max(0, 1 - dt * 9); this.split += dt; this.sh += dt; this.push();
    const fall = (v, s) => v > .004 ? Math.max(0, v - dt * s * (.35 + v)) : 0; this.hurt = fall(this.hurt, 2); this.head = fall(this.head, 2.6); this.shield = fall(this.shield, 2.3); this.miss = fall(this.miss, 3.4);
    // البياض: طلوع فوري وثبات قصير وبعدين بيخف. مع calm بيطلع بالراحة ومايوصلش للآخر
    this.blind = 0; for (let i = this.fls.length; i--;) { const e = this.fls[i]; e.t += dt; if (e.t >= e.len) { this.fls.splice(i, 1); continue; } const f = Math.min(1, Math.max(0, (e.t / e.len - .2) / .8)); this.blind = Math.max(this.blind, (calm ? .62 * Math.min(1, e.t / .3) : 1) * Math.min(1, .24 + e.p * .82) * (1 - f * f * (3 - 2 * f))); } L.uBlind.value = this.blind; L.uSoft.value = calm ? 1 : 0;
    this.lowA += (this.low - this.lowA) * Math.min(1, dt * 4); if (this.lowA < .01 && !this.low) this.lowA = 0; this.death = this.dead ? Math.min(1, this.death + dt * .55) : fall(this.death, 3);
    const beat = calm ? .75 : .62 + .38 * Math.pow(.5 + .5 * Math.sin(now / 1000 * 6.283 * (1.05 + this.low * .5)), 3);
    L.uT.value = now / 1000 % 1000; L.uHurt.value = this.hurt; L.uHead.value = this.head; L.uShield.value = this.shield; L.uMissA.value = this.miss; L.uDeath.value = this.death; L.uLow.value = this.dead ? 0 : this.lowA * beat; L.uFine.value = q > 0 ? 1 : 0;
    this.over.visible = this.blind > .003 || this.hurt > 0 || this.head > 0 || this.shield > 0 || this.miss > 0 || this.death > 0 || L.uLow.value > .01;
  }
}
