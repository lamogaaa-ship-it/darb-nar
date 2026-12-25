// الشارة: اسم الخصم ودمه فوق راسه، بشكل زجاجي صغير. للرسم بس: المكان من نقط الجسم المنعّمة (anchors.visible) والدم من الحَكَم.
//   cards.update(visible, playerOf, now, { aim, ppd, muzzle })   كل فريم بعد anchors.visible
//     aim: الـid اللي العلامة عليه. ppd: بكسل لكل درجة (للـ6 درجات). muzzle(id): مكان ماسورة سلاحه على الشاشة لو بيترسم (LOOK.held)، عشان الشارة ماتركبش عليه
//   cards.clear()، cards.box(id) مكان المفتوحة، cards.nudge(id) هزّة ضربة الراس
// playerOf(id) -> { name, hp, sh, gun, ally, down, back, vest, helm } أو null (مفيش شارة).
//   warm: true في الإحماء لحد ما الهوية تتقفل عندي: الشارة رمادي (class wm)
//   vest: درجة السترة 1..3، وhelm: الخوذة لسه عليه. لو مش معروفين (0 وnull) علامتهم مابتبانش.
//   cards.fire(id)   ضرب طلقة: أيقونة سلاحه بترد لورا
//   down: true، أو وقت الرجوع (performance.now)، أو { until, total }. back: نفس الشكل (حماية الرجوع).
// الأشكال: mini (نقطة وخط دم)، open (الاسم والسلاح، لما تبص عليه أو يتضرب، و3 بالكتير)، far (معيّن وقوس دم)، ring (وقع، دايرة العدّ).
// كل فريم: transform وopacity بس، ومن غير أي object جديد في الحساب. النص textContent وبيتكتب لما يتغيّر بس.
import { gearMark, icon, installIcons, setMark } from './icons.js';

export const SIZE = { open: [112, 32], big: [140, 42], mini: [44, 13], far: [18, 18], ring: [26, 26] };   // مقاس التصميم قبل المقياس. big: نفس الشكل المفتوح بس لما العلامة عليه أو لسه متصاب: التجهيز بيتقري هنا (مفيش حاجة على الجسم)
// S_MIN = 1: الاسم 13px وشريط الدم 5px في الـCSS هما أصغر مقاس على الشاشة، مهما بِعد
const EDGE = 8, GAP = 7, STAY = 22, CLEAR = 9, OWN = 6.9, HOLD = 700, DWELL = 300, NEARER = 30, REACH = 110;                   // هامش الحافة، والمسافة بين الراس والشارة، وقد إيه المكان الجديد لازم يبقى أقرب عشان الشارة تسيب مكانها (من غير رجّة). CLEAR: مكان جديد لازم يبقى فاضي بهامش 9px (المكان الحالي 3 بس)، فبكسل رايح جاي مابينططش الشارة. HOLD: المقاس الأصغر بيفضل 700 مللي على الأقل. DWELL: بعد كل نطّة بتفضل مكانها 300 مللي طول ما هو فاضي. REACH: أبعد من كده عن راس صاحبها تبقى شارة حد تاني، فالمقاس الأصغر أحسن. NEARER: ومكان أقرب لراس حد تاني من راس صاحبها سعره أغلى (لازم يفضل قريب من STAY، أعلى من كده بترجّ)
const KEEP = ['pill', 'pts', 'gear', 'rel', 'med', 'life', 'feed', 'score', 'streak', 'fire', 'aim', 'swp', 'frag', 'smk', 'ping', 'recs', 'banner'];
const S_MIN = 1, S_MAX = 1.2, FAR_IN = 15, FAR_OUT = 13, NEAR_DEG = 6, HIT_MS = 1600, MAX_OPEN = 3, LOST_MS = 2000, LOST_FULL = 700, LOST_FADE = 1300, GHOST_MS = 620, GHOST_HOLD = 400;   // الدم الشبح: الجزء اللي راح بيفضل أبيض 400 وبعدين يختفي
const BIG_HOLD = 350;                                // الكبيرة بتفضل شوية بعد ما العلامة تعدّي، عشان ماترجّش على حافة الجسم
const LATE = 1500, BLIND = 8000;                     // «وقع» بعد ما وقته يخلص من غير رسالة رجوع: نستنى كده وبعدها الشارة تختفي
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const num = (v, d) => typeof v === 'number' && isFinite(v) ? v : d;
const untilOf = v => v == null || v === false ? 0 : v === true ? Infinity : typeof v === 'number' ? v : num(v.until, Infinity);

const LINE = '<div class="pc-ln"><i class="s"></i><i class="f"></i><i class="g"></i><i class="gs"></i></div>';
const MARKUP = `<div class="pc-cap glass"><i class="pc-d"></i><b class="pc-n"></b><span class="pc-kit"><svg class="pc-gi" viewBox="0 0 64 24" aria-hidden="true"><use href="#gi-kaser"/></svg><span class="pc-ar">${gearMark('helmet', 'hm')}${gearMark('vest', 'vs')}</span></span><small class="pc-dn">وقع</small>${icon('shield', 'pc-bk')}${LINE}</div>
<div class="pc-mini"><i class="pc-d"></i>${LINE}</div>
<div class="pc-far"><svg viewBox="0 0 36 36" aria-hidden="true"><circle class="t" cx="18" cy="18" r="15"/><circle class="a" cx="18" cy="18" r="15" pathLength="100"/><path d="M18 9.500 26.500 18 18 26.500 9.500 18z"/></svg></div>
<div class="pc-ring glass round"><svg viewBox="0 0 36 36" aria-hidden="true"><circle class="t" cx="18" cy="18" r="14"/><circle class="a" cx="18" cy="18" r="14" pathLength="100"/></svg><span class="dnn"></span></div>`;

export class Cards {
  constructor() {
    this.m = new Map(); this.root = null; this.keep = []; this.W = this.H = 0; this.pt = this.pl = this.pr = this.pb = EDGE; this.mt = -1e9; this.last = 0;
    this.obs = new Float32Array(4 * 96); this.on = 0; this.q = new Float64Array(12);   // q: المكان اللي بنجرّبه (x,y,w,h)، والمثالي (4 و5)، وأحسن مكان وسعره (6 و7 و8)، ومكانها ومقاسها دلوقتي (9 و10 و11). مصفوفة عشان مفيش أرقام جديدة في الذاكرة كل فريم
         // العوائق: x,y,w,h ورا بعض في مصفوفة واحدة بتتعاد كل شارة
    this.h0 = this.b0 = this.b1 = this.own = 0; this.soft = this.any = this.fresh = false;
    this.onresize = () => { this.mt = -1e9; };
  }
  mount() {
    let r = document.getElementById('cards');
    if (!r) { r = document.createElement('div'); r.id = 'cards'; (document.getElementById('hud') || document.body).prepend(r); }
    this.root = r; installIcons(); addEventListener('resize', this.onresize); addEventListener('orientationchange', this.onresize);
  }
  // أماكن عناصر الواجهة: بتتقاس كل 700ms وعند تغيير المقاس، مش كل فريم. مساحات اللمس (نص الشاشة) مش عوائق
  measure(now) {
    this.mt = now; const W = this.W = innerWidth, H = this.H = innerHeight, cs = getComputedStyle(document.documentElement), v = n => parseFloat(cs.getPropertyValue(n)) || 0;
    this.pt = EDGE + v('--t'); this.pl = EDGE + v('--l'); this.pr = EDGE + v('--r'); this.pb = EDGE + v('--b');
    const K = this.keep; K.length = 0;
    for (const id of KEEP) { const e = document.getElementById(id); if (!e) continue; const r = e.getBoundingClientRect(); if (r.width && r.height && r.width < W * .45) K.push(r.left, r.top, r.width, r.height); }
    K.push(W / 2 - 30, H / 2 - 30, 60, 60);   // العلامة
    this.fd ||= document.getElementById('feed'); this.fn = this.fd ? this.fd.childElementCount : 0;   // سطر جديد في الأحداث: القياس بيتعاد في نفس الفريم مش بعد 700ms
    this.kb ||= document.getElementById('kb'); if (this.kbOn = !!this.kb?.classList.contains('on')) for (const e of this.kb.children) { const r = e.getBoundingClientRect(); K.push(r.left, r.top, r.width, r.height); }   // بانر القتل: الشارة بتتنقل من تحته
  }
  make(id) {
    const el = document.createElement('div'); el.className = 'pc'; el.innerHTML = MARKUP; el.style.display = 'none'; const line = document.createElement('i'); line.className = 'pc-l'; line.style.display = 'none'; this.root.append(line, el);
    const q = s => el.querySelector(s), all = s => [...el.querySelectorAll(s)];
    return { id, el, line, name: null, gun: null, ally: null, hp: -1, sh: -1, hs: null, lo: false, bk: 0, dn: 0, dnAt: 0, dnT: 0, ring: -1, cnt: -1, late: false, gTop: 0, gAt: 0, gsTop: 0, gsAt: 0, hitAt: -1e9,
      wm: false, shape: '', open: false, big: false, bg: false, bigAt: -1e9, slim: -1e9, tiny: -1e9, hid: -1e9, fresh: true, dwell: false, moveAt: -1e9, ox: 0, oy: 0, pw: 0, bb: new Float32Array(4), far: false, pr: 0, s: 1, w: 112, h: 32, jumpAt: -1e9, gx: 0, gy: 0, x: 0, y: 0, ok: false, placed: false, shown: false, tx: NaN, ty: NaN, ts: NaN, ta: -1, z: 0, la: -1, lv: false, seenAt: 0,
      nm: q('.pc-n'), use: q('.pc-gi use'), gi: q('.pc-gi'), hm: q('.hm'), vs: q('.vs'), gr: false, shotAt: 0, f: all('.f'), g: all('.g'), gs: all('.gs'), shb: all('.s'), arc: q('.pc-far .a'), rarc: q('.pc-ring .a'), dnn: q('.dnn'), pm: null, pmShown: false, pa: -1, pmx: NaN, pmy: NaN };
  }
  get(id) { let c = this.m.get(id); if (!c) this.m.set(id, c = this.make(id)); return c; }

  // ---------- المحتوى: بيتغيّر بس لما القيمة تتغيّر ----------
  fill(c, p, now) {
    const name = typeof p.name === 'string' ? p.name : '', gun = typeof p.gun === 'string' ? p.gun : 'kaser', cl = c.el.classList;
    if (name !== c.name) { c.name = name; c.nm.textContent = name; }
    if (gun !== c.gun) { c.gun = gun; c.use.setAttribute('href', '#gi-' + gun); }
    const wm = !!p.warm; if (wm !== c.wm) { c.wm = wm; cl.toggle('wm', wm); }   // إحماء: الهوية لسه ماتقفلتش = رمادي، ولما تتقفل بياخد لون علاقته (خصم أو زميل)
    const ally = !!p.ally; if (ally !== c.ally) { c.ally = ally; cl.toggle('ally', ally); c.line.classList.toggle('ally', ally); if (c.pm) c.pm.classList.toggle('ally', ally); }
    const hp = clamp(Math.round(num(p.hp, 100)), 0, 100), sh = clamp(Math.round(num(p.sh, 0)), 0, 100);
    if (c.hp >= 0 && (hp < c.hp || sh < c.sh)) c.hitAt = now;
    if (hp !== c.hp) {
      if (c.hp >= 0 && hp < c.hp && c.g[0].animate) {   // الجزء المفقود ينوّر لحظة وبعدين يختفي
        const top = now - c.gAt < GHOST_MS ? Math.max(c.hp, c.gTop) : c.hp; c.gTop = top; c.gAt = now;
        for (const g of c.g) { g.style.clipPath = `inset(0 ${hp}% 0 ${100 - top}%)`; g.animate([{ opacity: 1 }, { opacity: 1, offset: GHOST_HOLD / GHOST_MS }, { opacity: 0 }], { duration: GHOST_MS }); }
      }
      c.hp = hp; for (const f of c.f) f.style.transform = `scaleX(${hp / 100})`; c.arc.style.strokeDashoffset = 100 - hp;
      const lo = hp < 30 && hp > 0; if (lo !== c.lo) { c.lo = lo; cl.toggle('lo', lo); }
    }
    if (sh !== c.sh) {
      const full = Math.max(num(p.shMax, 50), sh, 1); if (c.sh >= 0 && sh < c.sh && c.gs[0].animate) {   // نفس الكلام للدرع، بالفيروزي
        const top = Math.min(full, now - c.gsAt < GHOST_MS ? Math.max(c.sh, c.gsTop) : c.sh); c.gsTop = top; c.gsAt = now; for (const g of c.gs) { g.style.clipPath = `inset(0 ${sh / full * 100}% 0 ${100 - top / full * 100}%)`; g.animate([{ opacity: 1 }, { opacity: 1, offset: GHOST_HOLD / GHOST_MS }, { opacity: 0 }], { duration: GHOST_MS }); }
      }
      c.sh = sh; for (const s of c.shb) s.style.transform = `scaleX(${sh / Math.max(num(p.shMax, 50), sh)})`; }
    const hs = sh > 0; if (hs !== c.hs) { c.hs = hs; cl.toggle('hs', hs); }
    // التجهيز تحت السلاح: السترة طول ما فيها درع، والخوذة لو معروفة.
    const helm = typeof p.helm === 'boolean' ? p.helm : null; setMark(c.hm, helm); setMark(c.vs, hs, sh < (num(p.shMax, 50) || 50) / 2, num(p.vest, 0), true); /* true: الدرع اتكسر = العلامة مشروخة لحد ما يرجع */ const gr = hs || !!helm; if (gr !== c.gr) { c.gr = gr; cl.toggle('gr', gr); }
    // وقع: دايرة عدّ. لو وقت الرجوع عدّى ومفيش رسالة، الشارة تختفي بدل ما تقف على صفر
    const du = untilOf(p.down), down = !!du; if (down && du !== c.dnT) { c.dnT = du; c.dnAt = now; c.late = false; c.ring = c.cnt = -1; }
    if (down !== !!c.dn) { c.dn = down ? 1 : 0; cl.toggle('dn', down); if (!down) { c.dnT = 0; c.late = false; c.dnn.textContent = ''; } }
    if (down) {
      const left = du === Infinity ? 0 : Math.max(0, du - now), total = Math.max(1000, num(p.down?.total, du === Infinity ? 1000 : du - c.dnAt)); c.late = du === Infinity ? now - c.dnAt > BLIND : now > du + LATE;
      const r = du === Infinity ? 0 : Math.round((1 - left / total) * 100), n = du === Infinity ? 0 : Math.ceil(left / 1000); if (r !== c.ring) { c.ring = r; c.rarc.style.strokeDashoffset = r; } if (n !== c.cnt) { c.cnt = n; c.dnn.textContent = n ? String(n) : ''; }
    }
    const b = untilOf(p.back), bk = !down && b > now; if (bk !== !!c.bk) { c.bk = bk ? 1 : 0; cl.toggle('bk', bk); }
  }
  // مكانه على الشاشة لو مفتوح (x, y, w, h)، عشان رقم الضرر مايركبش عليه. null = صغير أو مش باين
  box(id) { const c = this.m.get(id); return c?.shown && c.shape === 'open' ? c : null; }
  // ضربة راس: هزّة بكسل واحد، ومرة كل ثلث ثانية بالكتير
  nudge(id) {
    const c = this.m.get(id), now = performance.now(); if (!c?.shown || now - (c.nudged || 0) < 340 || !c.el.animate || document.body.classList.contains('calm')) return; c.nudged = now;
    c.el.animate([{ translate: '0 0' }, { translate: '1px 0' }, { translate: '-1px 0' }, { translate: '1px 0' }, { translate: '0 0' }], { duration: 150 });
  }
  fire(id) {
    const c = this.m.get(id), now = performance.now(); if (!c?.shown || !c.open || now - c.shotAt < 90 || !c.gi.animate) return; c.shotAt = now;
    c.gi.animate([{ translate: '0 0' }, { translate: '3px 0', offset: .25 }, { translate: '0 0' }], { duration: 130, easing: 'ease-out' });
  }
  show(c, on) { if (c.shown !== on) { c.shown = on; c.el.style.display = on ? '' : 'none'; if (!on) { c.ta = -1; c.tx = NaN; c.placed = false; } } if (!on) this.leader(c, false); }
  reshape(c, s, big) { if (s === c.shape && big === c.bg) return; if (s !== c.shape) { c.shape = s; c.el.dataset.s = s; } c.bg = big; c.el.classList.toggle('xl', big); }

  // ---------- المكان ----------
  jump(c, now) {
    const far = Math.abs(c.gx - c.x) + Math.abs(c.gy - c.y) > 24; c.x = c.gx; c.y = c.gy; if (!far || now - c.jumpAt < 300 || !c.el.animate || this.calm) return;
    c.jumpAt = now; c.el.animate([{ opacity: 0 }, { opacity: c.a }], { duration: 120 });
  }
  // أول عائق q راكب عليه (أو أقرب من m)، أو -1. راس صاحبها وجسمه (من own) هامشهم OWN بدل CLEAR. soft: آخر حل، أجسام التانيين (b0..b1) مش عائق. وشارات اللي بعدي (b1..own) عائق للمكان الجديد بس، عشان مانزقّش حد لسه واقف
  hit(m) { const o = this.obs, q = this.q, x = q[0], y = q[1], w = q[2], h = q[3]; for (let i = 0; i < this.on; i += 4) { if (i === this.b0 && this.soft) { i = this.b1 - 4; continue; } if (i === this.b1 && m === 3 && this.own > i) { i = this.own - 4; continue; } if (i === this.own && m > 3) m = OWN; if (x < o[i] + o[i + 2] + m && o[i] < x + w + m && y < o[i + 1] + o[i + 3] + m && o[i + 1] < y + h + m) return i; } return -1; }
  // المكان q أقرب لراس حد تاني من راس صاحبها؟ (الشارة هتتقري بتاعته)
  nearer() { const own = this.gap(this.own); for (let i = this.h0; i < this.b0; i += 4) if (this.gap(i) < own) return true; return false; }
  gap(i) { const o = this.obs, q = this.q; return Math.max(o[i] - q[0] - q[2], q[0] - o[i] - o[i + 2], 0) + Math.max(o[i + 1] - q[1] - q[3], q[1] - o[i + 1] - o[i + 3], 0); }
  // راكبة على عنصر من الواجهة دلوقتي؟ (المكان المعروض، مش الهدف)
  onUi(x, y, w, h) { const o = this.keep; for (let i = 0; i < o.length; i += 4) if (x < o[i] + o[i + 2] && o[i] < x + w && y < o[i + 1] + o[i + 3] && o[i + 1] < y + h) return true; return false; }
  // مكان مرشّح: بيتزنق جوه الحافة، ولو عليه عائق بيتزحلق أقل حاجة (dx = -1 أو 1 على الجنب، dy = -1 لفوق أو 1 لتحت) لحد ما يفضى. السعر = بُعد نص الشارة عن فوق الراس
  try(x, y, dx, dy, extra) {
    const o = this.obs, q = this.q, w = q[2], h = q[3], xb = Math.max(this.pl, this.W - this.pr - w), yb = Math.max(this.pt, this.H - this.pb - h); let X = clamp(x, this.pl, xb), Y = clamp(y, this.pt, yb);
    for (let k = 0, i; k < 16; k++) {
      const stay = q[11] > 0 && Math.abs(w - q[11]) < 4 && Math.abs(X + w / 2 - q[9]) + Math.abs(Y + h - q[10]) < 12, m = stay || this.fresh ? 3 : CLEAR;   // stay: نفس مكانها ومقاسها دلوقتي بالنسبة لراس صاحبها
      if (k && m > 3 && (dx ? X < this.pl + 6 || X > xb - 6 : Y < this.pt + 6 || Y > yb - 6)) return;
      q[0] = X; q[1] = Y; if ((i = this.hit(m)) < 0) { const far = Math.abs(X + w / 2 - q[4]) + Math.abs(Y + h / 2 - q[5]), cost = far + extra + (stay || this.fresh ? 0 : STAY) + (this.nearer() ? NEARER : 0); if ((this.any || far < w / 2 + REACH) && cost < q[8]) { q[8] = cost; q[6] = X; q[7] = Y; } return; }
      const g = (i >= this.own && m > 3 ? OWN : m) + .01;
      if (dx) { X = dx > 0 ? o[i] + o[i + 2] + g : o[i] - w - g; if (X < this.pl || X > xb) return; } else { Y = dy < 0 ? o[i + 1] - h - g : o[i + 1] + o[i + 3] + g; if (Y < this.pt || Y > yb) return; }
    }
  }
  // الجسم عائق لشارة صاحبه وشارات التانيين: الصدر والكتاف والإيدين والسلاح. لو نقطة ناقصة بنقدّر من الراس. مرة لكل لاعب في الفريم (c.bb = x0,y0,x1,y1)
  body(e, hd, r, mz, bb) {
    const p = e.pts; let x0 = hd.x - r * 2.2, x1 = hd.x + r * 2.2, y0 = hd.y + r * 1.35, y1 = hd.y + r * 8, q;
    if ((q = p.shL) && num(q.v, 1) > .2 || (q = p.shR) && num(q.v, 1) > .2) { x0 = 1e9; x1 = -1e9; y0 = q.y - r * .45; for (let i = 0; i < 6; i++) { q = i === 0 ? p.shL : i === 1 ? p.shR : i === 2 ? p.elL : i === 3 ? p.elR : i === 4 ? p.wrL : p.wrR; if (!q || num(q.v, 1) <= .2) continue; if (q.x - r * .7 < x0) x0 = q.x - r * .7; if (q.x + r * .7 > x1) x1 = q.x + r * .7; if (q.y - r * .45 < y0) y0 = q.y - r * .45; } q = p.hipL || p.hipR; y1 = Math.max(y0 + r * 4, q ? q.y + r : y0 + r * 6); }
    if (mz) { if (mz.x - 8 < x0) x0 = mz.x - 8; if (mz.x + 8 > x1) x1 = mz.x + 8; if (mz.y - 10 < y0) y0 = mz.y - 10; }
    bb[0] = x0; bb[1] = y0; bb[2] = x1; bb[3] = y1;
  }
  // العوائق بالترتيب: الواجهة، الشارات اللي اتحطت قبلي، رؤوس التانيين، أجسامهم، وبعدها راس صاحبها وجسمه
  place(c, list, n, soft) {
    const hx = c.hx, hy = c.hy, r = c.hr, bb = c.bb, K = this.keep, o = this.obs, q = this.q, N = o.length - 8, w = c.w, h = c.h; let k = K.length; for (let i = 0; i < k; i++) o[i] = K[i];
    for (let i = 0; i < n && k < N; i++) { const b = list[i]; if (b === c) break; if (b.ok) { o[k++] = b.gx; o[k++] = b.gy; o[k++] = b.w; o[k++] = b.h; } }
    this.h0 = k; for (let i = 0; i < n && k < N; i++) { const b = list[i]; if (b !== c) { o[k++] = b.hx - b.hr; o[k++] = b.hy - b.hr * 1.2; o[k++] = b.hr * 2; o[k++] = b.hr * 2.4; } }
    this.b0 = k; for (let i = 0; i < n && k < N; i++) { const b = list[i], z = b.bb; if (b !== c) { o[k++] = z[0]; o[k++] = z[1]; o[k++] = z[2] - z[0]; o[k++] = z[3] - z[1]; } }
    this.b1 = k; let late = false; for (let i = 0; i < n && k < N; i++) { const b = list[i]; if (b === c) late = true; else if (late && b.shown && !soft) { o[k++] = b.hx + b.ox - b.w / 2; o[k++] = b.hy + b.oy - b.h; o[k++] = b.w; o[k++] = b.h; } }
    this.own = k; this.any = soft; this.soft = soft && this.b1 > this.b0; o[k++] = hx - r; o[k++] = hy - r * 1.2; o[k++] = r * 2; o[k++] = r * 2.4; o[k++] = bb[0]; o[k++] = bb[1]; o[k++] = bb[2] - bb[0]; o[k++] = bb[3] - bb[1]; this.on = k;
    const up = hy - r * 1.2 - GAP - h, side = Math.min(hy - h / 2, bb[1] - h - GAP), out = hx >= this.W / 2 ? 1 : -1; this.fresh = c.fresh;
    q[2] = w; q[3] = h; q[4] = clamp(hx, this.pl + w / 2, Math.max(this.pl + w / 2, this.W - this.pr - w / 2)); q[5] = Math.max(up, this.pt) + h / 2; q[8] = 1e6; q[9] = hx + c.ox; q[10] = hy + c.oy; q[11] = c.placed ? c.pw : 0;
    const here = c.placed && Math.abs(w - c.pw) < 4; if (here && c.dwell) this.try(q[9] - w / 2, q[10] - h, 0, -1, 0); const held = q[8] < 1e6;   // لسه ناطّة: طول ما مكانها فاضي تفضل فيه
    if (!held) this.try(hx - w / 2, up, 0, -1, 0);                                                              // فوق الراس في نفس العمود، ولو زحمة تطلع لفوق
    if (!held && q[8] > 10 && here) this.try(q[9] - w / 2, q[10] - h, 0, -1, 0);   // مكانها اللي هي فيه دلوقتي: لو لسه فاضي تفضل فيه
    if (!held && q[8] > 10) {   // فوقه فاضي: خلاص، مفيش داعي نجرّب الباقي (أقل سعر لأي مكان تاني 10)
      this.try(hx - w / 2, hy - r * 1.2 - 3.1 - h, 0, -1, 4);                                        // الهوا ضيق فوقه: لازقة أكتر في راسه بدل ما تسيب العمود
      for (let d = -1; d < 2; d += 2) {
        const ex = d === out ? 0 : 6, bx = d > 0 ? bb[2] + GAP : bb[0] - GAP - w;
        this.try(hx - w / 2, up, d, 0, 10 + ex);                                                     // فوق الراس بس متزحلقة على الجنب (كبسولة النتيجة فوقه)
        this.try(d > 0 ? hx + r * 1.15 + GAP : hx - r * 1.15 - GAP - w, side, 0, -1, ex);            // جنب الراس في الهوا، فوق الكتف
        this.try(bx, hy - h / 2, 0, -1, 20 + ex);                                                    // جنب الجسم كله
        this.try(bx, hy - h / 2, 0, 1, 20 + ex);
      }
    }
    c.ok = q[8] < 1e6; if (!c.ok) return false; c.gx = q[6]; c.gy = q[7]; return true;
  }
  fit(c, key, list, n, soft) { c.w = SIZE[key][0] * c.s; c.h = SIZE[key][1] * c.s; return this.place(c, list, n, soft); }
  col(c) { return Math.abs(c.gx + c.w / 2 - this.q[4]) <= 3 && c.gy <= c.hy; }   // فوق الراس في نفس العمود
  // خط رفيع من الراس للشارة. لو الراس برّه الكادر أو الشارة بعيدة عنه: من غير خط
  leader(c, on, hd, r) {
    let bx = 0, by = 0, dx = 0, dy = 0, l = 0;
    if (on) { bx = clamp(hd.x, c.x + 9, c.x + c.w - 9); by = clamp(hd.y, c.y, c.y + c.h); if (by > c.y && by < c.y + c.h) bx = hd.x < c.x ? c.x : c.x + c.w; dx = bx - hd.x; dy = by - hd.y; l = Math.hypot(dx, dy); if (hd.y - r * .5 < 0 || hd.x < 0 || hd.x > this.W || l > r * 4 + c.w / 2 || l < r * 1.1 + 2 || by > c.bb[1]) on = false; }   // الخط في الهوا بس: لو الشارة تحت مستوى الكتف كان هيعدّي على الجسم
    if (on !== c.lv) { c.lv = on; c.line.style.display = on ? '' : 'none'; } if (!on) return; const k = r * 1.1 / l;
    c.line.style.transform = `translate3d(${(hd.x + dx * k).toFixed(1)}px,${(hd.y + dy * k).toFixed(1)}px,0) rotate(${Math.atan2(dy, dx).toFixed(3)}rad) scaleX(${(l - r * 1.1).toFixed(1)})`;
  }
  covered(hd, e) { const V = this.vis; if (V) for (let i = 0; i < V.length; i++) { const v = V[i], b = v.box; if (v !== e && !v.lost && num(v.fade, 1) >= .4 && b && hd.x > b.x && hd.x < b.x + b.w && hd.y > b.y && hd.y < b.y + b.h) return true; } return false; }
  lost(c, e, now) {
    if (!c.pm) { const m = document.createElement('div'); m.className = 'pm glass round' + (c.ally ? ' ally' : ''); m.innerHTML = icon('pin', 'pm-i') + '<span>آخر مكان</span>'; m.style.display = 'none'; this.root.append(m); c.pm = m; }
    const ring = document.documentElement.dataset.ring === '1';   // نسخة /next/ (js/ui/trialboot.js): كاملة لحد 700 مللي وتبهت لحد 1300، فوق الراس وبعيدة عن العلامة، ومرة لكل ضياع، وتختفي تحت شخص متكشف. المقفول = الأصلي بالحرف
    const hd = e.pts.head, a = ring ? clamp((LOST_FADE - num(e.age, 0)) / (LOST_FADE - LOST_FULL), 0, 1) * .85 : clamp((LOST_MS - num(e.age, 0)) / 800, 0, 1) * .85, cov = ring && a > .02 && this.covered(hd, e); if (cov) c.pmDone = true;
    let px = hd.x, py = hd.y; if (ring) { py -= Math.max(num(hd.r, 12) * 1.5, 18); const dx = px - this.W / 2, dy = py - this.H / 2, d = Math.hypot(dx, dy); if (d < 44) { const k = d > 1 ? 44 / d : 0; px = this.W / 2 + (d > 1 ? dx * k : 0); py = this.H / 2 + (d > 1 ? dy * k : -44); } }   // فوق الراس، وبعيدة 44px عن دايرة العلامة
    const on = !(ring && c.pmDone) && a > .02 && px > this.pl && px < this.W - this.pr && py > this.pt && py < this.H - this.pb;   // مكان الشارة الفعلي (بعد النقل فوق الراس) هو اللي بيتفحص
    if (on !== c.pmShown) { c.pmShown = on; c.pm.style.display = on ? '' : 'none'; } if (!on) return;
    const x = Math.round(px), y = Math.round(py), ar = Math.round(a * 50) / 50;
    if (x !== c.pmx || y !== c.pmy) { c.pmx = x; c.pmy = y; c.pm.style.transform = `translate3d(${x}px,${y}px,0)`; } if (ar !== c.pa) { c.pa = ar; c.pm.style.opacity = ar; }
  }

  update(visible, playerOf, now, opt) {
    if (!this.root) this.mount(); const dt = clamp((now - this.last) / 1000, .001, .1); this.last = now;
    if (now - this.mt > 700 || this.W !== innerWidth || this.H !== innerHeight || this.kb && this.kb.classList.contains('on') !== this.kbOn || this.fd && this.fd.childElementCount !== this.fn) this.measure(now);
    const aim = opt?.aim, near = NEAR_DEG * num(opt?.ppd, this.H / 40), L = this.list ||= [], V = visible || []; let n = 0; this.vis = V;
    for (let i = 0; i < V.length; i++) {
      const e = V[i], p = playerOf ? playerOf(e.id) : null; if (!p) continue; const c = this.get(e.id); c.seenAt = now; c.e = e; this.fill(c, p, now);
      if (e.lost && !c.late) { this.show(c, false); this.lost(c, e, now); continue; } c.pmDone = false; if (c.pmShown) { c.pmShown = false; c.pm.style.display = 'none'; }
      const a = clamp(num(e.fade, 1), 0, 1); if (a < .02 || !e.pts?.head || c.late) { this.show(c, false); continue; } c.a = a; const hd = e.pts.head, d = num(e.dist, 8), r = Math.max(4, num(hd.r, 12)); c.hx = hd.x; c.hy = hd.y; c.hr = r;
      c.far = d > (c.far ? FAR_OUT : FAR_IN); const dx = Math.max(0, Math.abs(hd.x - this.W / 2) - r * 2.2), dy = Math.max(hd.y - r - this.H / 2, this.H / 2 - hd.y - r * 8, 0), off = Math.hypot(dx, dy);
      c.pr = e.id === aim && aim != null ? 1e4 : now - c.hitAt < HIT_MS ? 5e3 - off : off < near * (c.open ? 1.25 : 1) || c.open && now - c.moveAt < DWELL ? 2e3 - off + (c.open ? 20 : 0) : 0;   // المفتوحة بتقفل أبعد شوية من ما بتفتح، من غير رعشة على الحد
      c.open = false; c.big = false; L[n++] = c;
    }
    // أقصى حاجة 3 مفتوحين: اللي العلامة عليه، ثم اللي اتضرب، ثم الأقرب للعلامة. «وميض أقل»: من غير الكبيرة (xl)، فالشارة مابتكبرش وتصغر مع كل تثبيت
    const calm = this.calm = this.root.ownerDocument.body.classList.contains('calm');
    for (let k = 0; k < MAX_OPEN; k++) { let b = null; for (let i = 0; i < n; i++) if (!L[i].open && L[i].pr > 0 && (!b || L[i].pr > b.pr)) b = L[i]; if (!b) break; b.open = true; if (b.pr > 3e3) b.bigAt = now; b.big = !calm && now - b.bigAt < BIG_HOLD; }
    for (let i = 0; i < n; i++) { const c = L[i], e = c.e; this.body(e, e.pts.head, c.hr, opt?.muzzle ? opt.muzzle(c.id) : null, c.bb); }
    for (let i = 0; i < n; i++) {
      const c = L[i], e = c.e, shape = c.open ? 'open' : c.dn ? 'ring' : c.far ? 'far' : 'mini', t0 = clamp(1.26 - num(e.dist, 8) * .03, S_MIN, S_MAX);
      c.dwell = c.placed && now - c.moveAt < DWELL; let sh = shape, big = shape === 'open' && c.big && now - c.slim > HOLD && (c.bg || !c.dwell), tgt = shape === 'open' && c.big ? Math.min(t0, 1.08) : t0; c.s = c.placed ? c.s + (tgt - c.s) * Math.min(1, dt * 8) : tgt; c.fresh = !c.placed && now - c.hid > HOLD;
      const low = c.dn ? 'ring' : 'mini'; if (sh === 'open' && (now - c.tiny < HOLD || c.dwell && c.shape === low && c.pr < 3e3)) { sh = low; big = false; }
      let ok = this.fit(c, big ? 'big' : sh, L, n, false);
      if (big && !(ok && (c.dwell || this.col(c)))) {   // الكبيرة مش سايعة فوق راسه: العادية لو سايعة هناك (نفس العمود أهم من المقاس)، أو لو الكبيرة مالهاش مكان خالص
        const away = ok && c.placed && !c.bg && Math.abs(c.gx + c.w / 2 - c.hx - c.ox) > 30;   // هتكبر في مكان تاني: تفضل عادية مكانها
        if (this.fit(c, 'open', L, n, false) && (!ok || away || this.col(c))) { ok = true; big = false; c.slim = now; } else ok = ok && this.fit(c, 'big', L, n, false);
      }
      if (!ok && sh === 'open') { sh = low; big = false; c.tiny = now; ok = this.fit(c, sh, L, n, false); }   // زحمة: الشكل الصغير
      if (!ok) ok = this.fit(c, sh, L, n, true);   // مفيش هوا خالص: الصغيرة على جسم حد تاني أحسن من مفيش (مش على راس ولا واجهة ولا شارة)
      if (!ok) c.hid = now; else { const ox = c.gx + c.w / 2 - c.hx, oy = c.gy + c.h - c.hy; if (Math.abs(ox - c.ox) + Math.abs(oy - c.oy) > 12 || Math.abs(c.w - c.pw) > 4) c.moveAt = now; c.ox = ox; c.oy = oy; c.pw = c.w; }
      if (!ok) { this.show(c, false); continue; } this.reshape(c, sh, big && sh === 'open'); this.show(c, true);
      // هولوجرام: الشارة بتلحق مكانها بتأخير بسيط
      const k = c.placed ? 1 - Math.exp(-dt / .07) : 1; if (!c.placed) { c.x = c.gx; c.y = c.gy; c.placed = true; } else { c.x += (c.gx - c.x) * k; c.y += (c.gy - c.y) * k; if (Math.abs(c.gx - c.x) < .06) c.x = c.gx; if (Math.abs(c.gy - c.y) < .06) c.y = c.gy; if (this.onUi(c.x, c.y, c.w, c.h) || c.x < c.hx + c.hr && c.hx - c.hr < c.x + c.w && c.y < c.hy + c.hr && c.hy - c.hr < c.y + c.h) this.jump(c, now); }   // الطريق للمكان الجديد معدّي على الواجهة أو على راسه: تتنقل على طول من غير ما تعدّي فوقهم
      const tx = Math.round(c.x * 10) / 10, ty = Math.round(c.y * 10) / 10, ts = Math.round(c.s * 1000) / 1000, ta = Math.round(c.a * (c.dn ? .9 : 1) * 50) / 50;
      if (tx !== c.tx || ty !== c.ty || ts !== c.ts) { c.tx = tx; c.ty = ty; c.ts = ts; c.el.style.transform = `translate3d(${tx}px,${ty}px,0) scale(${ts})`; } if (ta !== c.ta) { c.ta = ta; c.el.style.opacity = ta; }
      if (c.z !== 100 - i) { c.z = 100 - i; c.el.style.zIndex = c.z; } this.leader(c, sh === 'open' && c.a > .5, e.pts.head, c.hr);
    }
    for (let i = n; i < L.length; i++) if (L[i]) L[i].ok = false; L.length = n;
    for (const c of this.m.values()) if (c.seenAt !== now) { this.show(c, false); if (c.pmShown) { c.pmShown = false; c.pm.style.display = 'none'; } if (now - c.seenAt > 4000) this.drop(c); }
  }
  drop(c) { c.el.remove(); c.line.remove(); c.pm?.remove(); this.m.delete(c.id); }
  clear() { for (const c of [...this.m.values()]) this.drop(c); if (this.list) this.list.length = 0; this.mt = -1e9; }
}
export const cards = new Cards();
