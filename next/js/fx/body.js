// الخيال من نقط الكتاف والصدر والأطراف الباينة: موجة الإصابة، الدرع، الشبح، الرجوع، والتفتّت.
// رسم بس: النقط منعّمة من js/anchors.js ومالهاش أي دعوة بحساب الضرب.
import * as THREE from 'three';
import { BODY_V, BODY_F, SHATTER_V, SHATTER_F, MAXSEG } from './shaders.js';
import { pass, corners } from './quads.js';
import { COLORS } from './colors.js';

const SEEN = .4; // وضوح النقطة اللي تحته الطرف مستخبي ومايترسمش
// الطرف بيطلع من مفصله ويرجع له بنعومة بدل ما يظهر ويختفي. بفرق بين الظهور والاختفاء عشان مايرعّشش
const ease = (w, v, dt) => { const t = v > (w > .5 ? SEEN - .1 : SEEN + .05) ? 1 : 0; return Math.abs(t - w) < .01 ? t : w + (t - w) * Math.min(1, dt * 7); };
const LIMBS = [['shL', 'elL', .30, 0], ['elL', 'wrL', .24, 0], ['shR', 'elR', .30, 0], ['elR', 'wrR', .24, 0], ['hipL', 'knL', .42, 1], ['knL', 'anL', .30, 1], ['hipR', 'knR', .42, 1], ['knR', 'anR', .30, 1]];

// بيحوّل النقط لكبسولات جوه out، ويرجّع false لو مفيش كتاف كفاية. dt: تنعيم ظهور الأطراف، ومن غيره على طول. u = نص عرض الكتاف تقريبًا، ومنه كل السُمك
export function pose(v, out, dt = 0) {
  const p = v.pts, S = out.seg, R = out.rad, hd = p.head, c = v.chest; if (!hd || !p.shL || !p.shR || !c) return false;
  const sx = (p.shL.x + p.shR.x) / 2, sy = (p.shL.y + p.shR.y) / 2, L = out.limb, soft = dt > 0 && out.n > 0, hipV = Math.max(p.hipL.v, p.hipR.v), hw = L[8] = soft ? ease(L[8], hipV, dt) : hipV > SEEN ? 1 : 0;
  const u = Math.max(hd.r * .95, Math.hypot(p.shL.x - p.shR.x, p.shL.y - p.shR.y) / 2, 4); const hx = sx + ((p.hipL.x + p.hipR.x) / 2 - sx) * hw, hy = sy + u * 1.7 + ((p.hipL.y + p.hipR.y) / 2 - sy - u * 1.7) * hw; let n = 0, j = 0;
  const add = (x1, y1, x2, y2, r) => { if (n >= MAXSEG) return; const i = n * 4; S[i] = x1; S[i + 1] = y1; S[i + 2] = x2; S[i + 3] = y2; R[n++] = r; };
  const wide = Math.min(u, Math.abs(p.shL.x - p.shR.x) / 2 + u * .3), k = (p.shL.x > p.shR.x ? 1 : -1) * wide * .5; add(hd.x, hd.y, hd.x, hd.y - hd.r * .1, hd.r * .92); add(sx, sy, sx + (hd.x - sx) * .6, sy + (hd.y - sy) * .6, u * .26);
  add(sx + k * 1.25, sy + u * .14, sx - k * 1.25, sy + u * .14, u * .3); add(sx + k, sy + u * .35, hx + k * .7, hy, u * .46); add(sx - k, sy + u * .35, hx - k * .7, hy, u * .46);
  for (const [a, b, r, leg] of LIMBS) { const A = p[a], B = p[b], v = Math.min(A.v, B.v); let w = soft ? ease(L[j], v, dt) : v > SEEN ? 1 : 0; if (leg) w = Math.min(w, hw); if (j & 1) w = Math.min(w, L[j - 1]); L[j++] = w; if (w > .02) add(A.x, A.y, A.x + (B.x - A.x) * w, A.y + (B.y - A.y) * w, u * r * (.4 + .6 * w)); }
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < n; i++) { const r = R[i], j = i * 4; x0 = Math.min(x0, S[j] - r, S[j + 2] - r); x1 = Math.max(x1, S[j] + r, S[j + 2] + r); y0 = Math.min(y0, S[j + 1] - r, S[j + 3] - r); y1 = Math.max(y1, S[j + 1] + r, S[j + 3] + r); }
  out.n = n; out.u = u; out.x = x0; out.y = y0; out.w = x1 - x0; out.h = y1 - y0; out.cx = c.x; out.cy = c.y; out.s = Math.max(.3, Math.min(2.4, u / 34)); return true;
}
const holder = () => ({ seg: new Float32Array(MAXSEG * 4), rad: new Float32Array(MAXSEG), limb: new Float32Array(9), n: 0, u: 0, x: 0, y: 0, w: 0, h: 0, cx: 0, cy: 0, s: 1 });
const U = v => ({ value: v }), V2 = () => U(new THREE.Vector2()), V3 = () => U(new THREE.Vector3());
const bodyU = (h, res) => ({ uRes: res, uRect: U(new THREE.Vector4()), uSeg: U(h.seg), uRad: U(h.rad), uN: U(0), uSoft: U(1), uS: U(1), uT: U(0), uCalm: U(0) });

// مكان لكل شخص عليه مؤثر شغّال. بيمشي معاه، وبيختفي بنعومة لو اختفى
class Slot {
  constructor(res) {
    this.h = holder(); this.u = { ...bodyU(this.h, res), uA: U(0), uGhost: U(0), uHitT: U(0), uHitP: U(0), uHitR: U(0), uBreak: U(0), uShell: U(0), uSweep: U(0), uAt: V2(), uHitC: V3(), uCtr: V2(), uEdge: U(0), uMate: U(0), uSh: U(0), uOver: U(0), uFocus: U(0), uCrack: U(0), uFine: U(0), uTeam: V3(), uShC: V3() };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', corners()); this.mesh = new THREE.Mesh(g, pass(BODY_V, BODY_F, this.u)); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.reset();
  }
  reset() { this.id = null; this.on = false; this.a = 0; this.ghost = 0; this.hit = this.brk = this.sweep = 9; this.shell = 0; this.ax = this.ay = 0; this.posed = false; this.h.n = 0; this.mesh.visible = false; this.alive = this.ally = this.aim = false; this.sh = this.full = this.over = this.crack = this.want = this.edge = this.focus = this.fade = 0; this.whole = -1; }
}
export const HITLEN = .42, BREAKLEN = .7, SWEEPLEN = .9, SHMAX = 50, HOT = 1.1; // HOT: ثواني الحافة بتفضل أوضح بعد الإصابة
// شروخ الدرع: 0 سليم، 1 بعد ما ينزل عن التلتين، 2 بعد ما ينزل عن التلت
export const cracks = sh => sh <= 0 || sh > SHMAX * 2 / 3 ? 0 : sh > SHMAX / 3 ? 1 : 2;

// باين منه جزء: ناحية كاملة (كوع ورسغ) أو كتف ورا حيطة أو باب. الخيال من نص هيكل بيطلع شكل بايظ، فمابيترسمش: الشرر عند مكان الإصابة بس
const vis = q => q?.v ?? 0;
export const partly = (v, was = false) => { const p = v.pts, m = was ? SEEN : SEEN - .1; return Math.max(vis(p.elL), vis(p.wrL)) < m || Math.max(vis(p.elR), vis(p.wrR)) < m || Math.min(vis(p.shL), vis(p.shR)) < m; };

class Shatter {
  constructor(res) {
    this.h = holder(); this.t = -1; this.u = { ...bodyU(this.h, res), uGrid: U(new THREE.Vector2(10, 10)), uDir: V2(), uHit: V2(), uShift: V2(), uReal: U(0), uBig: U(0), uCol: V3(), uHot: V3() };
    for (const k of ['Along', 'Speed', 'Spread', 'Drag', 'Grav', 'Swirl', 'Implode', 'Stretch', 'Size', 'Wave', 'Life', 'Top']) this.u['u' + k] = U(0);
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 0, 1, 0]), 3)); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, pass(SHATTER_V, SHATTER_F, this.u)); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false;
  }
}

// قرار إسلام (21 ديسمبر): على جسم الخصم مفيش أي حاجة، ومكان الطلقة بس فيه الضرر وعلامة إنها أصابت.
// BODY.on مقفول: fx بياخد NOBODY بدل Bodies، فمفيش draw ولا shader بيتجمّع لموجة ولا درع ولا شبح ولا رجوع ولا تفتّت. بيتقرا مرة وقت تجهيز fx
export const BODY = { on: false };
export const NOBODY = Object.freeze({ on: false, slots: [], cuts: [], ghosts: new Map(), live: false, clear() { }, look() { }, step() { }, touch() { }, shatter() { return null; } });

export class Bodies {
  on = true;
  constructor(scene, res) { this.slots = Array.from({ length: 8 }, () => new Slot(res)); this.cuts = Array.from({ length: 2 }, () => new Shatter(res)); for (const s of this.slots) { s.mesh.renderOrder = 1; scene.add(s.mesh); } for (const c of this.cuts) { c.mesh.renderOrder = 2; scene.add(c.mesh); } this.ghosts = new Map(); }
  clear() { for (const s of this.slots) s.reset(); for (const c of this.cuts) { c.t = -1; c.mesh.visible = false; } this.ghosts.clear(); }
  get live() { return this.ghosts.size > 0 || this.slots.some(s => s.on) || this.cuts.some(c => c.t >= 0); }
  slot(id) { let free = null; for (const s of this.slots) { if (s.on && s.id === id) return s; if (!s.on) free ||= s; } free ||= this.slots.find(s => s.ghost < .01) || this.slots[0]; free.reset(); free.id = id; free.on = true; return free; }
  // حالة كل لاعب ظاهر قبل الرسم: player(id) زي playerOf بتاعة الشارة ({ sh, ally, down })، وnull = من غير حافة (دخان، مش في الغرفة)
  look(visible, player, w, h) {
    for (const s of this.slots) s.alive = s.aim = false; if (!player) return; let best = null, near = 1;
    for (const v of visible) {
      if (v.lost || v.fade <= .05) continue; const p = player(v.id); if (!p || p.down) continue; const s = this.slot(v.id); s.alive = true; s.ally = !!p.ally; s.full = Math.max(0, p.sh || 0) * SHMAX / (p.shMax || SHMAX);   // الشروخ بنسبة الدرع من سترته
      const b = v.box, m = h * .05, dx = Math.max(b.x - m - w / 2, 0, w / 2 - b.x - b.w - m), dy = Math.max(b.y - m - h / 2, 0, h / 2 - b.y - b.h - m), k = dx || dy ? 2 : Math.abs(b.x + b.w / 2 - w / 2) / (b.w + m * 2); if (k < near) { near = k; best = s; }
    }
    if (best) best.aim = true;
  }
  // at على الشاشة، بيتحفظ بالنسبة للصدر عشان يمشي مع الجسم
  touch(s, v, at) { s.ax = (at?.x ?? v.chest.x) - v.chest.x; s.ay = (at?.y ?? v.chest.y) - v.chest.y; }
  shatter(v, at, dir, st, q, calm, big = false) {
    if (partly(v)) return null; const c = this.cuts.find(c => c.t < 0) || this.cuts.reduce((a, b) => a.t > b.t ? a : b), u = c.u, h = c.h; if (!pose(v, h)) return null;
    const max = (q > 1 ? 1300 : q ? 620 : 150) * (calm ? .4 : 1), cell = Math.max(5, Math.sqrt(h.w * h.h * 2 / max)), nx = Math.max(4, Math.round(h.w / cell)), ny = Math.max(6, Math.round(h.h / cell)); c.geo.instanceCount = nx * ny * 2; u.uGrid.value.set(nx, ny);
    u.uRect.value.set(h.x, h.y, h.w, h.h); u.uN.value = h.n; u.uSoft.value = h.u * .32; u.uS.value = h.s; u.uHit.value.set(at.x, at.y); u.uDir.value.set(dir.x, dir.y); u.uShift.value.set(0, 0); u.uBig.value = big ? 1 : 0; u.uCol.value.fromArray(st.col); u.uHot.value.fromArray(st.hot);
    const lite = calm || !q;     for (const k of ['Along', 'Speed', 'Spread', 'Drag', 'Grav', 'Swirl', 'Implode', 'Stretch', 'Size', 'Wave', 'Life', 'Top']) u['u' + k].value = st[k.toLowerCase()] || 0; if (lite) { u.uSpeed.value *= .6; u.uSize.value *= .42; u.uLife.value *= .6; } if (big) { u.uSpeed.value = Math.min(450, u.uSpeed.value); u.uSize.value = Math.min(1, u.uSize.value); u.uStretch.value = Math.min(2.5, u.uStretch.value); } c.t = c.real = 0; c.end = st.wave * 1.6 + st.life * 1.2 + .35; return h;
  }
  step(now, dt, kdt, sx, sy, find, calm, q) {
    for (const [id, g] of this.ghosts) { if (g.off && now - g.off > 400) { this.ghosts.delete(id); continue; } if (!g.off && find(id)) { this.slot(id); } }
    const most = q > 1 ? 4 : q ? 3 : 2, soon = k => Math.min(1, dt * k); let used = 0;
    for (const s of this.slots) {
      if (!s.on) { s.mesh.visible = false; continue; } const v = find(s.id), g = this.ghosts.get(s.id), h = s.h, u = s.u;
      s.hit += dt; s.brk += dt; s.sweep += dt; s.shell = Math.max(0, s.shell - dt); const want = g && !g.off && now >= g.at ? 1 : 0; s.ghost += (want - s.ghost) * Math.min(1, dt * (want ? 7 : 12)); if (!want && s.ghost < .01) s.ghost = 0;
      // الحافة والدرع: كل القيم بتوصل بنعومة. الشرخ بيظهر أسرع من ما بيلحم
      const on = s.alive && v && !want ? 1 : 0, cr = cracks(s.full) / 2; s.edge += (on - s.edge) * soon(on ? 5 : 11); if (!on && s.edge < .01) s.edge = 0; if (v) s.fade += (Math.min(1, v.fade * 1.1) - s.fade) * soon(6); const sh = s.full > 0 ? 1 : 0; s.sh += (sh - s.sh) * soon(sh ? 5 : 16); if (!sh && s.sh < .02) s.sh = 0; s.over += ((s.full > SHMAX ? 1 : 0) - s.over) * soon(4); s.crack += (cr - s.crack) * soon(cr > s.crack ? 14 : 3); if (!cr && s.crack < .02) s.crack = 0; const hot = s.aim || s.hit < HOT ? 1 : 0; s.focus += (hot - s.focus) * soon(hot ? 12 : 4);
      if (!(s.hit < HITLEN || s.brk < BREAKLEN || s.sweep < SWEEPLEN || s.shell > 0 || s.ghost > 0 || s.edge > 0 || s.alive || g && !g.off && v)) { s.reset(); continue; }
      if (v && pose(v, h, dt)) { s.posed = true; s.a += (Math.min(1, .35 + v.fade) - s.a) * Math.min(1, dt * 14); } else { s.a *= Math.max(0, 1 - dt * 9); if (s.posed) { h.x += sx; h.y += sy; h.cx += sx; h.cy += sy; for (let i = 0; i < h.n * 4; i += 2) { h.seg[i] += sx; h.seg[i + 1] += sy; } } }
      if (v) { const t = partly(v, s.whole === 0) ? 0 : 1; s.whole = s.whole < 0 || Math.abs(t - s.whole) < .02 ? t : s.whole + (t - s.whole) * soon(10); }
      const A = s.a * Math.max(0, s.whole), busy = s.hit < HITLEN || s.brk < BREAKLEN || s.sweep < SWEEPLEN || s.shell > 0 || s.ghost > 0, rich = busy && used < most; s.mesh.visible = s.posed && A > .02 && (rich || s.edge > 0); if (!s.mesh.visible) continue; if (rich) used++;
      const pad = (rich ? s.brk < BREAKLEN ? 64 : 34 : s.edge && s.sh ? 17 : 11) * h.s + 2; u.uRect.value.set(h.x - pad, h.y - pad, h.w + pad * 2, h.h + pad * 2); u.uN.value = h.n; u.uSoft.value = h.u * .32; u.uS.value = h.s; u.uT.value = now / 1000 % 1000; u.uA.value = A; u.uCalm.value = calm ? 1 : 0; u.uAt.value.set(h.cx + s.ax, h.cy + s.ay); u.uCtr.value.set(h.cx, h.cy);
      u.uEdge.value = s.edge * s.fade; u.uMate.value = s.ally ? 1 : 0; u.uSh.value = s.sh; u.uOver.value = s.over; u.uFocus.value = s.focus; u.uCrack.value = s.crack; u.uTeam.value.fromArray(s.ally ? COLORS.mate : COLORS.foe); u.uShC.value.fromArray(COLORS.shield); u.uFine.value = q ? Math.max(0, Math.min(1, (h.u - (q > 1 ? 11 : 15)) / 9)) : 0; // بعيد: حافة بس
      u.uGhost.value = s.ghost; const k = Math.min(1, s.hit / HITLEN); u.uHitP.value = (1 - k) * (1 - k) * (calm ? .6 : 1); u.uHitR.value = (10 + 210 * (1 - (1 - k) * (1 - k))) * h.s; u.uBreak.value = s.brk < BREAKLEN ? 1 - s.brk / BREAKLEN : 0; u.uSweep.value = s.sweep < SWEEPLEN ? Math.max(.001, s.sweep / SWEEPLEN) : 0;
      u.uShell.value = s.shell > 0 ? Math.min(1, s.shell * 4) * (s.shell < .6 && !calm ? .55 + .45 * Math.sin(s.shell * 14) : 1) * .8 : 0;
    }
    for (const c of this.cuts) { if (c.t < 0) continue; c.t += kdt; c.real += dt; if (c.t > c.end) { c.t = -1; c.mesh.visible = false; continue; } c.mesh.visible = true; c.u.uT.value = c.t; c.u.uReal.value = c.real; c.u.uCalm.value = calm ? 1 : 0; c.u.uShift.value.x += sx; c.u.uShift.value.y += sy; }
  }
}
