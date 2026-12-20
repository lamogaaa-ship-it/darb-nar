// اللي بيحصل للكاميرا نفسها: نفضة، انفصال ألوان، حواف، وألوان بتبهت.
// النفضة على #cam بخواص translate/rotate/scale المنفصلة، فمابتلمسش transform الزووم بتاع main.js ولا كادر الكشف.
import * as THREE from 'three';
import { BODY_V, LENS_F, SPLIT_F } from './shaders.js';
import { pass, corners } from './quads.js';

const U = v => ({ value: v }), V2 = () => U(new THREE.Vector2());
const SPLIT = .34;                       // أطول مدة بنرسم فيها الفيديو بنفسنا
const quad = (f, u, opaque) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', corners()); const m = new THREE.Mesh(g, pass(BODY_V, f, u, opaque)); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; return m; };

const GAP = 540; // مللي بين كل نورين كبار على الشاشة. أكتر من نص ثانية عشان أي 3 أنوار ياخدوا أكتر من ثانية (500 بالظبط كانت بتسمح بـ3)، وتحتهم مساحة للشرر والموجات الصغيرة عشان المجموع مايعدّيش 3 (tests/fx.mjs ‏ONLY=flash)

export class Lens {
  constructor(video, res) {
    this.v = video; this.now = 0; const rect = U(new THREE.Vector4(0, 0, 1, 1)); this.rect = rect.value;
    // isVideoTexture من غير VideoTexture: التحميل على كارت الشاشة يحصل وقت الضربة بس، مش كل فريم كاميرا
    const t = this.tex = new THREE.Texture(video); t.isVideoTexture = true; t.update = () => { }; t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter;
    this.su = { uRes: res, uRect: rect, uVid: U(t), uFit: V2(), uOff: V2(), uDir: V2(), uAmt: U(0), uBlur: U(0), uGray: U(0), uScale: U(1), uShock: U(new THREE.Vector4()), uWide: U(1) };
    this.lu = { uRes: res, uRect: rect, uDir: V2(), uMiss: V2(), uT: U(0), uHurt: U(0), uHasDir: U(0), uLow: U(0), uHead: U(0), uShield: U(0), uDeath: U(0), uMissA: U(0), uFine: U(1), uBlind: U(0), uSoft: U(0) };
    this.under = quad(SPLIT_F, this.su, true); this.over = quad(LENS_F, this.lu); this.low = 0; this.reset();
  }
  reset() { this.x = this.y = this.r = this.vx = this.vy = this.vr = 0; this.punch = 0; this.split = 9; this.amt = 0; this.blur = 0; this.hurt = this.head = this.shield = this.miss = 0; this.dead = false; this.death = 0; this.lowA = 0; this.quake = 0; this.sh = 9; this.shLen = 0; this.fls = []; this.next = null; this.lit = -1e9; this.blind = 0; this.still = true; this.look(''); if (this.v?.style) { this.v.style.translate = this.v.style.rotate = this.v.style.scale = ''; } }
  look(f) { if (this.filter === f || !this.v?.style) return; this.filter = f; this.v.style.transition = f ? 'filter .9s linear' : 'filter .35s'; this.v.style.filter = f; }
  kick(x, y, r = 0) { this.vx += x; this.vy += y; this.vr += r; this.still = false; }
  // موجة ضغط بتشوّه صورة الكاميرا نفسها: نفس طريقة انفصال الألوان (الفيديو texture لأقل من نص ثانية، ومفيش قراية بكسلات)
  shock(x, y, size, power) { this.sh = 0; this.shLen = .46; this.shX = x; this.shY = y; this.shR = size; this.shP = power; }
  // الإذن لأي نور بياخد مساحة كبيرة: فلاش، انفجار، ضربة راس أو درع عليك، وموجة أو قتل خصم مالي الشاشة. اللي في نفس اللحظة نور واحد، واللي قبل GAP لأ
  light() { const t = this.now - this.lit; if (t > 0 && t < GAP) return false; this.lit = this.now; return true; }
  // فلاش: power من 0 لـ1 بيحدد البياض ومدته. كذا فلاش ورا بعض: كل واحد بمنحناه، والظاهر هو الأعلى فيهم، فالتاني مابيعيدش الأول ولا بيقصّره.
  // اللي جه بدري عن دوره بيستنى (أقل من GAP) ومابيضيعش، وكل اللي مستنيين بيبقوا واحد بالأقوى
  flash(power, ms) { power = Math.max(0, Math.min(1, power)); if (!(power > 0) || this.dead) return; if (!this.light()) { const n = this.next ||= { p: 0, ms }; n.p = Math.max(n.p, power); n.ms = Math.max(n.ms, ms); return; } const L = this.fls; if (L.length > 3) L.splice(L.reduce((a, f, i) => f.len - f.t < L[a].len - L[a].t ? i : a, 0), 1); L.push({ t: 0, p: power, len: ms / 1000 * (.4 + .6 * power) }); }
  get busy() { return this.quake > .01 || this.sh < this.shLen || this.fls.length > 0 || !!this.next || !this.still || this.punch > .0005 || this.split < SPLIT || this.hurt > 0 || this.head > 0 || this.shield > 0 || this.miss > 0 || this.death > 0 || this.dead || this.low > 0 || this.lowA > .01; }
  // موت: أي بياض شغّال أو مستني بيتلغى
  die() { this.dead = true; this.next = null; this.fls.length = 0; }
  // ضربة فيك. d: اتجاه على الشاشة أو null. لو النور ممنوع: الهزة وانفصال الألوان والشرخ والسهم زي ما هم، من غير وهج الراس والدرع والزغللة
  strike(d, power, { head, shield, calm, q }) {
    const k = calm ? .3 : 1; if (d) { this.lu.uDir.value.set(d.x, d.y); this.kick(-d.x * 420 * power * k, -d.y * 420 * power * k, (d.x || .3) * -1.1 * power * k); } else this.kick((Math.random() - .5) * 300 * power * k, 260 * power * k, (Math.random() - .5) * power * k);
    this.lu.uHasDir.value = d ? 1 : 0; const glow = !(head || shield) || this.light(); if (shield) { if (glow) this.shield = calm ? .55 : 1; } else this.hurt = Math.min(1, Math.max(this.hurt, (calm ? .5 : .75) + power * .2)); if (head && glow) this.head = calm ? .35 : 1;
    if (q > 0 && !calm) { this.split = 0; this.amt = (shield ? 7 : 11) * power * (head ? 1.5 : 1); this.blur = head && glow ? 1 : 0; this.su.uDir.value.set(d ? d.x : .7, d ? d.y : .2); }
  }
  step(now, dt, w, h, zoom, calm, q) {
    if (this.next) { const n = this.next; this.next = null; this.flash(n.p, n.ms); } this.rect.set(0, 0, w, h); const L = this.lu, S = this.su;
    if (this.quake > .01) { const a = this.quake * dt * 5200; this.kick((Math.random() - .5) * a, (Math.random() - .5) * a, (Math.random() - .5) * a * .006); this.quake *= Math.max(0, 1 - dt * 5.5); } else this.quake = 0;
    if (!this.still) { const K = 620, C = 30; for (let i = 0; i < 2; i++) { const s = dt / 2; this.vx += (-K * this.x - C * this.vx) * s; this.vy += (-K * this.y - C * this.vy) * s; this.vr += (-K * this.r - C * this.vr) * s; this.x += this.vx * s; this.y += this.vy * s; this.r += this.vr * s; } if (Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.r) * 8 < .05 && Math.abs(this.vx) + Math.abs(this.vy) < 2) { this.x = this.y = this.r = this.vx = this.vy = this.vr = 0; this.still = true; } }
    this.punch *= Math.max(0, 1 - dt * 9); const p = this.punch > .0005 ? this.punch : 0, sc = 1 + p + (Math.abs(this.x) * 2.2 / w + Math.abs(this.y) * 2.2 / h + Math.abs(this.r) * .03), st = this.v?.style;
    if (st) if (this.still && !p) { if (this.moved) { st.translate = st.rotate = st.scale = ''; this.moved = false; } } else { st.translate = `${this.x.toFixed(1)}px ${this.y.toFixed(1)}px`; st.rotate = `${this.r.toFixed(2)}deg`; st.scale = sc.toFixed(4); this.moved = true; }
    this.split += dt; this.sh += dt; const cut = this.split < SPLIT, wave = this.sh < this.shLen, on = (cut || wave) && this.v?.videoWidth > 0 && q > 0; this.under.visible = on;
    if (on) { const z = wave ? this.sh / this.shLen : 1, ease = 1 - (1 - z) * (1 - z); S.uShock.value.set(this.shX || 0, this.shY || 0, this.shR * (.1 + .9 * ease), wave ? this.shP * (1 - z) * Math.min(1, z * 9) : 0); S.uWide.value = Math.max(12, this.shR * (.1 + .12 * ease)); const k = cut ? 1 - this.split / SPLIT : 0, vw = this.v.videoWidth, vh = this.v.videoHeight, f = Math.max(w / vw, h / vh) * zoom; S.uFit.value.set(vw * f, vh * f); S.uOff.value.set(this.x, this.y); S.uScale.value = sc; S.uAmt.value = this.amt * k * k; S.uBlur.value = this.blur * k; S.uGray.value = this.dead ? .5 : this.lowA * .35; this.tex.needsUpdate = true; }
    const fall = (v, s) => v > .004 ? Math.max(0, v - dt * s * (.35 + v)) : 0; this.hurt = fall(this.hurt, 2); this.head = fall(this.head, 2.6); this.shield = fall(this.shield, 2.3); this.miss = fall(this.miss, 3.4);
    // البياض: طلوع فوري وثبات قصير وبعدين بيخف. مع calm بيطلع بالراحة ومايوصلش للآخر
    this.blind = 0; for (let i = this.fls.length; i--;) { const e = this.fls[i]; e.t += dt; if (e.t >= e.len) { this.fls.splice(i, 1); continue; } const f = Math.min(1, Math.max(0, (e.t / e.len - .2) / .8)); this.blind = Math.max(this.blind, (calm ? .62 * Math.min(1, e.t / .3) : 1) * Math.min(1, .24 + e.p * .82) * (1 - f * f * (3 - 2 * f))); } L.uBlind.value = this.blind; L.uSoft.value = calm ? 1 : 0;
    this.lowA += (this.low - this.lowA) * Math.min(1, dt * 4); if (this.lowA < .01 && !this.low) this.lowA = 0; this.death = this.dead ? Math.min(1, this.death + dt * .55) : fall(this.death, 3);
    this.look(this.dead ? 'saturate(.05) brightness(.82)' : this.low > 0 ? `saturate(${(1 - this.low * .62).toFixed(1)})` : '');
    const beat = calm ? .75 : .62 + .38 * Math.pow(.5 + .5 * Math.sin(now / 1000 * 6.283 * (1.05 + this.low * .5)), 3);
    L.uT.value = now / 1000 % 1000; L.uHurt.value = this.hurt; L.uHead.value = this.head; L.uShield.value = this.shield; L.uMissA.value = this.miss; L.uDeath.value = this.death; L.uLow.value = this.dead ? 0 : this.lowA * beat; L.uFine.value = q > 0 ? 1 : 0;
    this.over.visible = this.blind > .003 || this.hurt > 0 || this.head > 0 || this.shield > 0 || this.miss > 0 || this.death > 0 || L.uLow.value > .01;
  }
}
