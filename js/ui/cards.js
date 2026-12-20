// بطاقة الخصم: فوق راس كل لاعب ظاهر. اسمه، شريط دم مقسّم (ودرع)، وأيقونة سلاحه.
// للرسم بس: المكان من نقط الجسم المنعّمة (anchors.visible) والدم من الحَكَم. أي قرار ضرب مش من هنا.
//   cards.update(visible, playerOf, now)   كل فريم بعد anchors.visible
//   cards.clear()                          لما الماتش يخلص أو يتقفل
// playerOf(id) -> { name, hp, sh, gun, ally, down, back } أو null لو مش في الغرفة (مفيش بطاقة).
//   down: true، أو وقت الرجوع (performance.now)، أو { until, total }. back: نفس الشكل (علامة الدرع بعد الرجوع).
// كل حقل ناقص (undefined) بيتعامل معاه بقيمة معقولة، فالواجهة تشتغل حتى لو الشبكة لسه مابعتتوش.
// الحركة كلها transform وopacity. النص textContent بس، وبيتكتب لما يتغيّر بس.
import { gunSVG, icon, installIcons } from './icons.js';

export const CARD = { w: 112, h: 52 };            // مقاس التصميم قبل المقياس
const S_MIN = .86, S_MAX = 1.3;                    // أصغر مقياس يفضل مقروء (13px → 11px)، وأكبر مقياس
const KEEP = ['fire', 'aim', 'rel', 'swp', 'med', 'frag', 'smk', 'quit', 'life', 'score', 'mid', 'view', 'feed', 'streak', 'bodyfig'];
const LOST_MS = 2000, GHOST_MS = 750;

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const num = (v, d) => typeof v === 'number' && isFinite(v) ? v : d;
const hit = (a, b, g = 0) => a.x < b.x + b.w + g && b.x < a.x + a.w + g && a.y < b.y + b.h + g && b.y < a.y + a.h + g;
// down/back: true | رقم (وقت بالـperformance.now) | { until, total }
const untilOf = v => v == null || v === false ? 0 : v === true ? Infinity : typeof v === 'number' ? v : num(v.until, Infinity);

const MARKUP = `<div class="pc-top"><svg class="pc-gi" viewBox="0 0 64 24" aria-hidden="true"><use href="#gi-kaser"/></svg><b class="pc-n"></b>${icon('shield', 'pc-bk')}</div>
<div class="pc-bars"><div class="pc-sh"><i></i></div><div class="pc-hp"><i class="f"></i><i class="g"></i></div>
<div class="pc-dn"><svg viewBox="0 0 24 24" aria-hidden="true"><circle class="t" cx="12" cy="12" r="10"/><circle class="a" cx="12" cy="12" r="10" pathLength="100"/></svg><span class="dnn"></span><b>وقع</b></div></div>`;

export class Cards {
  constructor() {
    this.m = new Map(); this.root = null; this.keep = []; this.placed = []; this.obs = []; this.cand = []; this.seen = new Set();
    this.W = 0; this.H = 0; this.pad = { t: 4, l: 4, r: 4, b: 4 }; this.mt = -1e9; this.last = 0; this.onresize = () => { this.mt = -1e9; };
  }
  mount() {
    let r = document.getElementById('cards');
    if (!r) { r = document.createElement('div'); r.id = 'cards'; (document.getElementById('hud') || document.body).prepend(r); }
    this.root = r; installIcons(); addEventListener('resize', this.onresize); addEventListener('orientationchange', this.onresize);
  }
  // أماكن الزراير والعلامة: بتتقاس كل 700ms وعند تغيير المقاس، مش كل فريم
  measure(now) {
    this.mt = now; const W = this.W = innerWidth, H = this.H = innerHeight, cs = getComputedStyle(document.documentElement), v = n => parseFloat(cs.getPropertyValue(n)) || 0;
    this.pad = { t: 4 + v('--t'), l: 4 + v('--l'), r: 4 + v('--r'), b: 4 + v('--b') };
    const K = this.keep; K.length = 0;
    for (const id of KEEP) { const e = document.getElementById(id); if (!e) continue; const r = e.getBoundingClientRect(); if (r.width && r.height) K.push({ x: r.left, y: r.top, w: r.width, h: r.height }); }
    K.push({ x: W / 2 - 30, y: H / 2 - 30, w: 60, h: 60 });   // العلامة
  }
  make(id) {
    const el = document.createElement('div'); el.className = 'pc'; el.innerHTML = MARKUP; el.style.display = 'none'; this.root.append(el);
    const q = s => el.querySelector(s);
    return { id, el, name: null, gun: null, ally: null, hp: -1, sh: -1, shAt: 0, dn: 0, bk: 0, lo: false, shown: false, tx: NaN, ty: NaN, ts: NaN, ta: -1, s: 1, dx: 0, dy: 0, placed: false, seenAt: 0, ring: -1, cnt: -1, gTop: 0, gAt: 0,
      nm: q('.pc-n'), use: q('.pc-gi use'), f: q('.pc-hp .f'), g: q('.pc-hp .g'), shb: q('.pc-sh i'), arc: q('.pc-dn .a'), dnn: q('.dnn'), pm: null, pmShown: false, pa: -1, px: NaN, py: NaN, dnT: 0, dnTotal: 0 };
  }
  get(id) { let c = this.m.get(id); if (!c) this.m.set(id, c = this.make(id)); return c; }

  // محتوى البطاقة: بيتغيّر بس لما القيمة تتغيّر
  fill(c, p, now) {
    const name = typeof p.name === 'string' ? p.name : '', gun = typeof p.gun === 'string' ? p.gun : 'kaser';
    if (name !== c.name) { c.name = name; c.nm.textContent = name; }
    if (gun !== c.gun) { c.gun = gun; c.use.setAttribute('href', '#gi-' + gun); }
    const ally = !!p.ally; if (ally !== c.ally) { c.ally = ally; c.el.classList.toggle('ally', ally); if (c.pm) c.pm.classList.toggle('ally', ally); }
    const hp = clamp(Math.round(num(p.hp, 100)), 0, 100), sh = clamp(Math.round(num(p.sh, 0)), 0, 100);
    if (hp !== c.hp) {
      if (c.hp >= 0 && hp < c.hp && c.g.animate) {   // الجزء المفقود ينوّر لحظة وبعدين يختفي
        const top = now - c.gAt < GHOST_MS ? Math.max(c.hp, c.gTop) : c.hp; c.gTop = top; c.gAt = now;
        c.g.style.clipPath = `inset(0 ${hp}% 0 ${100 - top}%)`;
        c.g.animate([{ opacity: 1 }, { opacity: 1, offset: .22 }, { opacity: 0 }], { duration: GHOST_MS, easing: 'ease-out' });
      }
      c.hp = hp; c.f.style.transform = `scaleX(${hp / 100})`;
      const lo = hp < 30 && hp > 0; if (lo !== c.lo) { c.lo = lo; c.el.classList.toggle('lo', lo); }
    }
    if (sh !== c.sh) { if (sh > 0) c.shAt = now + 600; c.sh = sh; c.shb.style.transform = `scaleX(${sh / Math.max(50, sh)})`; }
    const hs = sh > 0 || now < c.shAt; if (hs !== c.hs) { c.hs = hs; c.el.classList.toggle('hs', hs); }
    // وقع: دايرة عدّ
    const du = untilOf(p.down), down = !!du;
    if (down !== !!c.dn) { c.dn = down ? 1 : 0; c.el.classList.toggle('dn', down); c.dnTotal = 0; c.ring = c.cnt = -1; if (!down) { c.arc.style.strokeDashoffset = 0; c.dnn.textContent = ''; } }
    if (down) {
      const left = du === Infinity ? 0 : Math.max(0, du - now);
      if (du !== Infinity) { if (!c.dnTotal) c.dnTotal = Math.max(1000, num(p.down?.total, left)); const r = Math.round((1 - left / c.dnTotal) * 100); if (r !== c.ring) { c.ring = r; c.arc.style.strokeDashoffset = String(r); } }
      const n = du === Infinity ? 0 : Math.ceil(left / 1000); if (n !== c.cnt) { c.cnt = n; c.dnn.textContent = n ? String(n) : ''; }
    }
    const bk = !!untilOf(p.back) && untilOf(p.back) > now; if (bk !== !!c.bk) { c.bk = bk ? 1 : 0; c.el.classList.toggle('bk', bk); }
  }

  show(c, on) { if (c.shown !== on) { c.shown = on; c.el.style.display = on ? '' : 'none'; if (!on) { c.ta = -1; c.tx = NaN; } } }

  // أنسب مكان للبطاقة: فوق الراس، جوه الشاشة، بعيد عن الزراير والعلامة والبطاقات التانية.
  // بنجرّب أماكن مرشّحة حوالين كل عائق، ونختار الأقرب للمكان الطبيعي اللي مافيهوش ركوب.
  fit(hd, r, s) {
    const w = CARD.w * s, h = CARD.h * s, P = this.pad, maxX = Math.max(P.l, this.W - P.r - w), maxY = Math.max(P.t, this.H - P.b - h);
    const nx = clamp(hd.x - w / 2, P.l, maxX), ny = clamp(hd.y - r * 1.1 - 6 - h, P.t, maxY), obs = this.obs, cand = this.cand; cand.length = 0; cand.push(nx, ny);
    const free = (x, y) => { for (const o of obs) if (x < o.x + o.w + 3 && o.x < x + w + 3 && y < o.y + o.h + 3 && o.y < y + h + 3) return false; return true; };
    if (free(nx, ny)) return { x: nx, y: ny, w, h, nx, ny, ok: true };
    for (const o of obs) cand.push(nx, o.y - h - 3, nx, o.y + o.h + 3, o.x - w - 3, ny, o.x + o.w + 3, ny, o.x - w - 3, o.y - h - 3, o.x + o.w + 3, o.y - h - 3);
    let best = null, bc = 1e9;
    for (let i = 0; i < cand.length; i += 2) {
      const x = cand[i], y = cand[i + 1]; if (x < P.l - .5 || x > maxX + .5 || y < P.t - .5 || y > maxY + .5 || !free(x, y)) continue;
      const covers = y + h > hd.y - r && y < hd.y + r && x + w > hd.x - r && x < hd.x + r;   // البطاقة تغطي الراس نفسه
      const cost = Math.abs(x - nx) * 1.2 + Math.abs(y - ny) + (covers ? 300 : 0) + (y > ny ? 40 : 0); if (cost < bc) { bc = cost; best = i; }
    }
    return best == null ? { x: nx, y: ny, w, h, nx, ny, ok: false } : { x: cand[best], y: cand[best + 1], w, h, nx, ny, ok: true };
  }
  place(c, e, dt) {
    const hd = e.pts.head, d = num(e.dist, 8), tgt = clamp(1.45 - d * .055, S_MIN, S_MAX), r = num(hd.r, 12), obs = this.obs; obs.length = 0; for (const k of this.keep) obs.push(k); for (const k of this.placed) obs.push(k);
    c.s = c.placed ? c.s + (tgt - c.s) * Math.min(1, dt * 8) : tgt;
    let f = this.fit(hd, r, c.s); if (!f.ok && c.s > S_MIN) { f = this.fit(hd, r, S_MIN); c.s = S_MIN; }    // زحمة: نصغّر لأصغر مقياس مقروء
    // الإزاحة اللي بتنتج من التفادي بتتنعّم، عشان البطاقة ماتنططش لما يتغيّر القرار
    const k = c.placed ? Math.min(1, dt * 14) : 1; c.dx += (f.x - f.nx - c.dx) * k; c.dy += (f.y - f.ny - c.dy) * k; c.placed = true;
    const box = { x: f.nx + c.dx, y: f.ny + c.dy, w: f.w, h: f.h }; this.placed.push(box); return box;
  }

  lost(c, e, now) {
    if (!c.pm) { const m = document.createElement('div'); m.className = 'pm' + (c.ally ? ' ally' : ''); m.innerHTML = icon('pin', 'pm-i') + '<span>آخر مكان</span>'; m.style.display = 'none'; this.root.append(m); c.pm = m; }
    const hd = e.pts.head, a = clamp((LOST_MS - num(e.age, 0)) / 800, 0, 1) * .8, P = this.pad;
    const on = a > .02 && hd.x > P.l && hd.x < this.W - P.r && hd.y > P.t && hd.y < this.H - P.b;
    if (on !== c.pmShown) { c.pmShown = on; c.pm.style.display = on ? '' : 'none'; }
    if (!on) return;
    const x = Math.round(hd.x), y = Math.round(hd.y), ar = Math.round(a * 50) / 50;
    if (x !== c.pmx || y !== c.pmy) { c.pmx = x; c.pmy = y; c.pm.style.transform = `translate3d(${x}px,${y}px,0)`; }
    if (ar !== c.pa) { c.pa = ar; c.pm.style.opacity = ar; }
  }

  update(visible, playerOf, now) {
    if (!this.root) this.mount();
    const dt = clamp((now - this.last) / 1000, .001, .1); this.last = now;
    if (now - this.mt > 700 || this.W !== innerWidth || this.H !== innerHeight) this.measure(now);
    const seen = this.seen, pl = this.placed; seen.clear(); pl.length = 0; let z = 0;
    for (const e of visible || []) {
      const p = playerOf ? playerOf(e.id) : null; if (!p) continue;
      const c = this.get(e.id); seen.add(e.id); c.seenAt = now; this.fill(c, p, now);
      if (e.lost) { this.show(c, false); this.lost(c, e, now); continue; }
      if (c.pm && c.pmShown) { c.pmShown = false; c.pm.style.display = 'none'; }
      const a = clamp(num(e.fade, 1), 0, 1) * (c.dn ? .85 : 1);
      if (a < .02 || !e.pts?.head) { this.show(c, false); continue; }
      this.show(c, true);
      const b = this.place(c, e, dt), s = c.s;
      const tx = Math.round((b.x - CARD.w / 2 * (1 - s)) * 10) / 10, ty = Math.round((b.y - CARD.h * (1 - s)) * 10) / 10, ts = Math.round(s * 1000) / 1000, ta = Math.round(a * 50) / 50;
      if (tx !== c.tx || ty !== c.ty || ts !== c.ts) { c.tx = tx; c.ty = ty; c.ts = ts; c.el.style.transform = `translate3d(${tx}px,${ty}px,0) scale(${ts})`; }
      if (ta !== c.ta) { c.ta = ta; c.el.style.opacity = ta; }
      const zi = 100 - z++; if (zi !== c.z) { c.z = zi; c.el.style.zIndex = zi; }
    }
    for (const [id, c] of this.m) if (!seen.has(id)) {
      this.show(c, false); if (c.pm && c.pmShown) { c.pmShown = false; c.pm.style.display = 'none'; }
      if (now - c.seenAt > 4000) { c.el.remove(); c.pm?.remove(); this.m.delete(id); }
    }
  }

  clear() {
    for (const c of this.m.values()) { c.el.remove(); c.pm?.remove(); } this.m.clear(); this.placed.length = 0; this.seen.clear();
  }
}

export const cards = new Cards();
