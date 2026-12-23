// معرض المؤثرات: زرار لكل مؤثر، على الشخص الظاهر ('lab') أو على عروسة مرسومة بالكود.
// الربط: const gallery = new Gallery(fx) مرة، وفي كل فريم visible = gallery.people(seenNow, now, w, h).
import { WEAPONS } from '../weapons.js';
import { sfx } from '../audio.js';
import { Throw } from './throw.js';
import { dazzle, FLASH } from '../gear.js';
import { PALETTES } from './colors.js';
import { SHMAX } from './body.js';
import { LOOK } from '../viewmodel/look.js';

const FULL = 3.1, EYE = .3;       // العروسة بمقاسها الكامل كأنها على 3.1 متر، وخط الأفق من فوق
const CSS = `
#fxgal{position:absolute;top:calc(60px + var(--t,0px));bottom:calc(10px + var(--b,0px));left:calc(12px + var(--l,0px));width:min(300px,38vw);display:none;flex-direction:column;gap:8px;background:#17120ee6;border-radius:16px;padding:10px;pointer-events:auto;text-shadow:none;z-index:3}
body.fxgal #fxgal{display:flex}body.fxgal #labui,body.fxgal #over,body.fxgal #tag{display:none!important}
#fxgal .sc{overflow-y:auto;touch-action:pan-y;display:grid;gap:8px;min-height:0;flex:1;align-content:start}#fxgal .row{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:6px}
#hud #fxgal button{position:static;min-height:44px;border-radius:10px;background:#ffe9cf;color:#17120e;text-shadow:none;font-size:13px;line-height:1.2;padding:2px 6px;touch-action:pan-y}#hud #fxgal button.on{background:#ff5a1f}#hud #fxgal button.x{background:none;color:#ffe9cf;min-height:44px;min-width:44px}#hud #fxgal button:active{transform:scale(.96)}
#fxgal h3{font:400 22px/1 Lalezar,Readex,sans-serif}#fxgal .top{display:flex;justify-content:space-between;align-items:center}#fxgal p{font-size:12px;line-height:1.35;opacity:.85}#fxgal .row+p,#fxgal p+.row{margin-top:-2px}
#hud #fxgal button.drag{touch-action:none;background:#ffc42e}
#hud #labfx{background:#ffc42e!important}#fxman{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}`;

// مفاصل العروسة بوحدات الرسم نفسها (eye-core.js: الارتفاع 384 والنص صفر). يمين العروسة على شمال الشاشة
const JOINT = { head: [0, 52], shR: [-27, 100], shL: [27, 100], elR: [-40, 138], elL: [40, 138], wrR: [-48, 204], wrL: [48, 204], hipR: [-13, 190], hipL: [13, 190], knR: [-16, 268], knL: [16, 268], anR: [-17, 336], anL: [17, 336] };
const NAMES = Object.keys(JOINT);
// 4 ضد 4: [مكان على عرض الشاشة، المسافة بالمتر، زميل]. الأول هو 'lab'
export const CROWD = [[.5, 5, 0], [.36, 4, 1], [.68, 3.6, 0], [.82, 6.5, 1], [.585, 9, 0], [.43, 12, 1], [.76, 10, 0]];

const SH = { 'كامل': SHMAX, 'شرخ أول': 30, 'شرخ تاني': 12, 'من غير درع': 0, 'درع زيادة': SHMAX * 2 }, ARM = { 'ماسك قنبلة': 'frag', 'ماسك فلاش': 'flash', 'ماسك دخان': 'smoke' }, TOG = { 'شبح': 'ghost', 'دم قليل': 'low', 'موت': 'dead', 'دخان عليه': 'gas', 'إنت في الدخان': 'fog', 'بيجري': 'running' }, PAL = Object.fromEntries(Object.entries(PALETTES).map(([k, p]) => [p.name, k]));

export class Gallery {
  constructor(fx, { labui = document.getElementById('labui'), hud = document.getElementById('hud'), stage = document.getElementById('stage') } = {}) {
    this.fx = fx; this.hud = hud; this.stage = stage; this.on = false; this.gun = 'kaser'; this.useDoll = true; this.ghost = this.low = this.dead = this.gas = this.fog = this.real = this.running = false; this.demo = null; this.timers = new Set(); this.others = [];
    this.man = { id: 'lab', key: 'lab', status: 'enemy', conf: 1, dist: 4, age: 0, lost: false, fade: 1, mask: null, pts: {}, chest: { x: 0, y: 0, r: 0 }, box: { x: 0, y: 0, w: 0, h: 0 } }; for (const n of NAMES) this.man.pts[n] = { x: 0, y: 0, v: 1 }; this.list = [this.man]; this.crowd = false; this.state = { sh: SHMAX, ally: false }; this.arm = '';
    this.player = id => { const o = CROWD[this.ids.indexOf(id)]; return !o || this.ghost && id === 'lab' ? null : id === 'lab' ? { ...this.state } : { sh: o[1] % 2 ? SHMAX : 14, ally: !!o[2] }; }; this.ids = CROWD.map((_, i) => i ? 'lab' + i : 'lab');
    const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); const b = document.createElement('button'); b.id = 'labfx'; b.textContent = 'معرض المؤثرات'; b.onclick = () => this.open(); labui?.lastElementChild?.append(b); this.build();
  }
  build() {
    const el = this.el = document.createElement('div'); el.id = 'fxgal'; const top = document.createElement('div'); top.className = 'top'; top.innerHTML = '<h3>معرض المؤثرات</h3>'; const x = document.createElement('button'); x.className = 'x'; x.textContent = 'قفل'; x.onclick = () => this.close(); top.append(x); const sc = document.createElement('div'); sc.className = 'sc'; this.note = document.createElement('p'); el.append(top, this.note, sc);
    const row = (title, items) => { const p = document.createElement('p'), r = document.createElement('div'); p.textContent = title; r.className = 'row'; for (const [t, fn, tog] of items) { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { const v = fn(); if (tog) b.classList.toggle('on', !!v); if (tog === 2) for (const c of r.children) c.classList.toggle('on', c === b); this.sync(); }; r.append(b); } sc.append(p, r); return r; };
    const guns = row('السلاح', WEAPONS.map(w => [w.name, () => { this.gun = w.id; return true; }, 2])); guns.firstChild.classList.add('on');
    row('إنت بتضرب', [['ضربة نار', () => this.shot()], ['جسم', () => this.shot('body')], ['راس', () => this.shot('head')], ['دراع', () => this.shot('limb')], ['درع', () => this.shot('body', true)], ['كسر الدرع', () => { this.shot(null); this.fx.hit({ key: 'lab', w: this.gun, shield: true, sdmg: 8, dmg: 11 }); this.fx.shieldBreak({ key: 'lab' }); sfx.crack?.(); }], ['رش', () => { for (let i = 0; i < 6; i++) this.later(() => this.shot(i === 4 ? 'head' : 'body'), i * 105); }], ['مرفوضة', () => { const f = this.fx, r = f.hits.fire('lab', { hp: 100 }, { w: 'kaser', zone: 'body', n: 1, dist: 4 }, f.now); if (r) { f.hit({ key: 'lab', slot: r.slot }); this.later(() => f.hits.pend.forEach(p => p.on && p.key === 'lab' && f.hits.refuse(p, f.now)), 160); } }], ['ساتر', () => { this.shot(null); this.fx.cover(null, 'lab'); }]]);
    if (/[?&]surf=1(&|$)/.test(globalThis.location?.search || '')) { const S = (kind, w = 'kaser') => () => this.fx.surf?.shot({ w, kind, sound: sfx.surf, at: { x: innerWidth * .27, y: innerHeight * .45 } }); row('على الأسطح (‎?surf=1): جنب العروسة، ومابيترسمش عليها', [['شرار', S('spark')], ['غبار', S('dust')], ['نفخة', S('puff')], ['شوتجن', S('dust', 'hoga')], ['قناصة', S('spark', 'saqr')]]); }
    row('القتل والرجوع', [['قتل', () => this.kill()], ['شبح', () => { this.ghost = !this.ghost; this.fx.ghost('lab', this.ghost); return this.ghost; }, 1], ['رجوع', () => { this.ghost = false; this.fx.respawn('lab'); sfx.respawn?.(); }]]);
    const st = this.state, sh = v => () => { const was = st.sh; st.sh = v; if (!v && was) { this.fx.shieldBreak({ key: 'lab' }); sfx.crack?.(); } return true; };
    if (LOOK.shield) row('درع الخصم', [['كامل', sh(SHMAX), 2], ['شرخ أول', sh(30), 2], ['شرخ تاني', sh(12), 2], ['من غير درع', sh(0), 2], ['درع زيادة', sh(SHMAX * 2), 2]]);
    row('الفريق', [['خصم', () => { st.ally = false; return true; }, 2], ['زميل', () => { st.ally = true; return true; }, 2], ['4 ضد 4', () => { this.crowd = !this.crowd; this.size = ''; return this.crowd; }, 1]]);
    row('ألوان الفريقين', Object.entries(PALETTES).map(([k, p]) => [p.name, () => { this.fx.colors = k; return true; }, 2]));
    const hold = k => () => { this.fx.arming('lab', this.arm || k, false); this.arm = this.arm === k ? '' : k; if (this.arm) { this.fx.arming('lab', k); sfx.pin?.(); } return !!this.arm; }, his = (d, x) => () => { const k = this.arm || 'frag', to = this.ahead(d, -1.2); to.x += x; this.arm = ''; this.sync(); this.fx.toss(to, k, p => { if (this.on) this.land[k](p); }, 'lab'); };
    row('قنبلة الخصم', [...LOOK.held ? [['ماسك قنبلة', hold('frag')], ['ماسك فلاش', hold('flash')], ['ماسك دخان', hold('smoke')]] : [], ['يرميها عليك', his(1.8, .3)], ['يرميها بعيد', his(6, 2)]]);
    const H = (dir, o = {}) => () => { this.fx.hurt({ dir, ...o }); sfx.hurt?.(); };
    row('إنت بتتضرب', [['من اليمين', H(0)], ['من الشمال', H(Math.PI)], ['من قدام', H(-Math.PI / 2)], ['من ورا', H(Math.PI / 2)], ['من غير اتجاه', H(null)], ['في الراس', H(0, { zone: 'head' })], ['على الدرع', H(Math.PI, { shield: true })], ['عدّت جنبك', () => { this.fx.nearMiss(R() < .5 ? 0 : Math.PI); sfx.whizz?.(0); }], ['دم قليل', () => { this.low = !this.low; this.fx.low = this.low ? .85 : 0; return this.low; }, 1], ['موت', () => { this.dead = !this.dead; this.fx.death(this.dead); return this.dead; }, 1]]);
    const boom = d => () => sfx.blast?.(this.fx.explode(this.ahead(d, -1.1)));
    row('القنابل', [['انفجار قريب', boom(3)], ['انفجار بعيد', boom(11)], ['دخان عليه', () => { this.gas = !this.gas; this.fx.smoke({ id: 'lab', ms: this.gas ? 8000 : 0 }); if (this.gas) sfx.hiss?.(); return this.gas; }, 1], ['إنت في الدخان', () => { this.fog = !this.fog; this.fx.smoke({ self: true, ms: this.fog ? 8000 : 0 }); if (this.fog) sfx.hiss?.(); return this.fog; }, 1], ['فلاش قريب', () => { this.fx.burstFlash(this.ahead(2, -.6)); this.fx.flash(1, FLASH.ms, sfx.flashbang); }], ['فلاش بعيد', () => { this.fx.burstFlash(this.ahead(6, -1)); this.fx.flash(dazzle(6), FLASH.ms, sfx.flashbang); }]]);
    const aim = this.aim = new Throw(this.fx), land = this.land = { frag: p => sfx.blast?.(this.fx.explode(p)), flash: p => { this.fx.burstFlash(p); this.fx.flash(dazzle(p.length()), FLASH.ms, sfx.flashbang); }, smoke: p => { this.fx.smoke({ pos: p }); sfx.hiss?.(); } }, drag = row('رمي تجريبي: اسحب من الزرار وسيب. ارجع للزرار عشان تلغي', [['قنبلة', () => { }], ['فلاش', () => { }], ['دخان', () => { }]]);
    ['frag', 'flash', 'smoke'].forEach((k, i) => { const b = drag.children[i]; b.classList.add('drag'); b.dataset.k = k; aim.bind(b, k, { throw: o => { sfx.pin?.(); this.fx.toss(o.to, k, p => { if (this.on) land[k](p); }, o.from); } }); });
    // اللوت (js/fx/loot.js) بصندوق تجريبي بنفس أحداث js/loot/drop.js: الصندوق على يمين النص شوية، وكل خطوة بيقرب
    // الربط (ومعاه تجهيز الـshaders التلاتة) مع أول زرار لوت بس: فتح المعرض من غير لوت مابيعملش ولا shader زيادة (tests/cine.mjs gallery)
    // ملف اللوت بيتحمّل مع فتح المعرض (open)، مش مع الصفحة. لو الزرار اتداس قبل ما يوصل، الضغطة بتستناه
    const use = f => (...a) => { if (!this.demo) { this.lootDemo().then(() => this.on && use(f)(...a)); return this.running; } if (this.fx.loot.from !== this.demo) this.fx.loot.bind(this.demo); return f(this.demo, ...a); }, drop = t => D => { D.drop(t, 6); this.running = false; D.run(false); this.sync(); };
    row('اللوت: الإنزال والفتح', [['عادي', drop('common')], ['نادر', drop('rare')], ['أسطوري', drop('epic')], ['خطوة', D => D.step(true)], ['خطوة غلط', D => D.step(false)], ['وصلت', D => D.here()], ['افتح', D => D.open(this.fx.now)], ['اتضربت وهو بيفتح', D => { D.open(this.fx.now); this.later(() => D.cut('hit'), 900); }], ['حد تاني بيفتح', D => { D.here(); D.other(true); this.later(() => D.take(false), 2000); }], ['اتاخد منك', D => D.take(false)], ['بيجري', D => { this.running = !this.running; D.run(this.running); return this.running; }, 1]].map(([n, f, k]) => [n, use(f), k]));
    const q = row('الجودة', [['خفيف', () => this.q(0), 2], ['متوسط', () => this.q(1), 2], ['عالي', () => this.q(2), 2]]); row('إعدادات', [['وميض أقل', () => document.body.classList.toggle('calm'), 1], ['أرقام الضرر', () => (this.fx.numbers = !this.fx.numbers), 1], ['شخص حقيقي', () => { this.useDoll = !this.useDoll; return !this.useDoll; }, 1]]); sc.lastChild.children[1].classList.add('on'); this.hud?.append(el);
  }
  // ملف اللوت (fx.lootFX) والصندوق التجريبي، مرة واحدة
  lootDemo() { return this.fx.lootFX().then(m => this.demo ||= new m.LootDemo()); }
  q(n) { document.body.dataset.q = n; return true; }
  ahead(d, y = -.3) { const v = this.fx.cam.position.clone().set(0, y, -d); return v.applyQuaternion(this.fx.cam.quaternion); }
  // الجودة والوميض والأرقام بيرجعوا زي ما كانوا بعد القفل، وزرايرهم بتبان بالحالة الفعلية
  sync() { const b = document.body, q = { 'خفيف': '0', 'متوسط': '1', 'عالي': '2' }; for (const e of this.el.querySelectorAll('button')) { const t = e.textContent; if (t in q) e.classList.toggle('on', (b.dataset.q ?? '2') === q[t]); else if (t === 'وميض أقل') e.classList.toggle('on', b.classList.contains('calm')); else if (t === 'أرقام الضرر') e.classList.toggle('on', this.fx.numbers); else if (t === 'شخص حقيقي') e.classList.toggle('on', !this.useDoll); else if (t in SH) e.classList.toggle('on', this.state.sh === SH[t]); else if (t === 'خصم' || t === 'زميل') e.classList.toggle('on', this.state.ally === (t === 'زميل')); else if (t === '4 ضد 4') e.classList.toggle('on', this.crowd); else if (t in ARM) e.classList.toggle('on', this.arm === ARM[t]); else if (t in PAL) e.classList.toggle('on', this.fx.colors === PAL[t]); else if (t in TOG) e.classList.toggle('on', !!this[TOG[t]]); } }
  open() { if (this.on) return; this.was = { q: document.body.dataset.q ?? '2', calm: document.body.classList.contains('calm'), numbers: this.fx.numbers, colors: this.fx.colors }; this.was.loot = this.fx.loot.from; this.sync(); this.on = true; this.fx.player = this.player; document.body.classList.add('fxgal'); this.fx.load(); this.lootDemo().catch(e => console.warn('loot', e)); this.doll(); }
  close() { if (!this.on) return; this.on = false; document.body.dataset.q = this.was.q; document.body.classList.toggle('calm', this.was.calm); this.fx.numbers = this.was.numbers; this.fx.colors = this.was.colors; this.fx.player = null; this.state.sh = SHMAX; this.state.ally = this.crowd = false; this.arm = ''; document.body.classList.remove('fxgal'); for (const t of this.timers) clearTimeout(t); this.timers.clear(); this.fx.clear(); this.ghost = this.low = this.dead = this.gas = this.fog = this.running = false; if (this.demo) { this.demo.end(); this.demo.running = false; } if (this.demo && this.fx.loot.from === this.demo) this.fx.loot.bind(this.was.loot); this.canvas?.remove(); }
  // العروسة من غير خلفيتها، فوق صورة الكاميرا وتحت المؤثرات
  async doll() {
    if (!this.canvas) { this.canvas = document.createElement('canvas'); this.canvas.id = 'fxman'; const { mannequin } = await import('../eye-core.js'); this.draw = (w, h) => { const c = this.canvas; c.width = w; c.height = h; const x = c.getContext('2d'); x.fillRect = () => { }; for (const [px, k] of this.crowd ? CROWD.map(([a, d]) => [a, FULL / d]).sort((a, b) => a[1] - b[1]) : [[.5, 1]]) { x.save(); x.translate(w * px - w / 2 * k, h * EYE * (1 - k)); x.scale(k, k); mannequin(x, w, h); x.restore(); } delete x.fillRect; this.size = w + 'x' + h; }; }
    if (this.on) this.stage?.insertBefore(this.canvas, this.stage.querySelector('#gl')); this.size = '';
  }
  // اللي المؤثرات بتتركب عليه الفريم ده
  people(seen, now, w, h) {
    if (!this.on) return seen; const lab = seen.find(v => v.id === 'lab' && !v.lost && v.fade > .3); this.real = !this.useDoll; if (this.canvas) this.canvas.style.display = this.real ? 'none' : ''; const t = this.real ? lab ? 'المؤثرات على الشخص اللي قدام الكاميرا.' : 'مفيش حد ظاهر: المؤثر هيبان في الواجهة بس.' : 'المؤثرات على العروسة.', s = `${t} أوامر رسم: ${this.fx.stats.calls}`; if (now - (this.told || 0) > 300) { this.told = now; this.note.textContent = s; }
    if (this.real) return seen; if (this.draw && this.size !== w + 'x' + h) this.draw(w, h); return this.pose(w, h);
  }
  pose(w, h) {
    if (!this.crowd) { this.place(this.man, w, h, .5, 1); this.man.dist = 4; this.list.length = 1; this.list[0] = this.man; return this.list; }
    this.list = CROWD.map(([x, d], i) => { const m = i ? this.others[i - 1] ||= { ...this.man, id: this.ids[i], key: this.ids[i], pts: Object.fromEntries(NAMES.map(n => [n, { x: 0, y: 0, v: 1 }])), chest: {}, box: {} } : this.man; m.dist = d; this.place(m, w, h, x, FULL / d); return m; }).sort((a, b) => a.dist - b.dist); return this.list;
  }
  // العروسة بمقاس k في مكانها من عرض الشاشة. خط العين ثابت: كل ما يبعد بيصغر ناحيته زي الحقيقة
  place(m, w, h, x, k) { const u = h / 384 * k, X = w * x, Y = h * EYE * (1 - k), p = m.pts; for (const n of NAMES) { p[n].x = X + JOINT[n][0] * u; p[n].y = Y + JOINT[n][1] * u; } p.head.r = 24 * u; m.chest.x = X; m.chest.y = Y + 125 * u; m.chest.r = 31 * u; m.box.x = X - 56 * u; m.box.w = 112 * u; m.box.y = Y + 20 * u; m.box.h = 330 * u; }
  later(fn, ms) { const t = setTimeout(() => { this.timers.delete(t); if (this.on) fn(); }, ms); this.timers.add(t); }
  shot(zone, shield) {
    const { fx } = this, w = fx.w * .62, h = fx.h * .74, v = fx.find('lab'), part = zone === 'head' ? v?.pts.head : zone === 'limb' ? v?.pts.elR : v?.chest, to = part ? { x: part.x, y: part.y } : { x: fx.w / 2, y: fx.h / 2 }; fx.muzzle({ x: w, y: h, w: this.gun, port: { x: w + 70, y: h + 34 } }); fx.tracer({ from: { x: w, y: h }, to, w: this.gun }); sfx.gun?.(this.gun); if (!zone) return;
    if (shield) { const S = this.state; S.sh = Math.max(0, (S.sh || SHMAX) - 13); this.sync(); if (!S.sh) this.later(() => fx.shieldBreak({ key: 'lab' }), 75); }
    this.later(() => { fx.hit({ zone, key: 'lab', at: part && to, w: this.gun, shield, dmg: zone === 'head' ? 34 : zone === 'limb' ? 14 : 19 }); shield ? sfx.shield?.() : zone === 'head' ? sfx.head?.() : sfx.hit?.(); }, 70);
  }
  kill() { const { fx } = this, v = fx.find('lab'); this.shot(null); this.later(() => { fx.kill({ weapon: this.gun, key: 'lab', dir: { x: -.94, y: -.34 }, at: v && { x: v.chest.x, y: v.chest.y } }); sfx.killShot?.(this.gun); if (!this.ghost) { fx.ghost('lab', true); this.later(() => { if (!this.ghost) { fx.respawn('lab'); sfx.respawn?.(); } }, 2600); } }, 70); }
}
const R = Math.random;
