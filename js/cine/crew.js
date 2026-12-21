// وضع المصوّر (CINE_PLAN 4.4). بيتحمّل بس لو مفتاح CREW في js/cine/index.js اتفتح (‎?cam=1).
// موبايل زيادة بيدخل الغرفة «مصوّر» (net.js: role 'cam'): مش لاعب، مابيتضربش، مالوش سلاح ولا دم، وبيدخل حتى والماتش شغّال.
// بيشوف الماتش من برّه: الكاميرا مالية الشاشة، وفوقها:
//  - فوق كل لاعب ظاهر: شارة (الاسم والدم). الهوية من نفس تعارف اللوبي (البصمات اللي الحَكَم بيوزّعها، eye.identify)، من غير ما المصوّر يصوّر حد.
//  - خط الطلقة من مكان الرامي لمكان الإصابة لو الاتنين ظاهرين. واحد بس ظاهر: في اتجاه البوصلة لو متاحة عند الاتنين، وإلا مفيش خط. رفيع وبيختفي في LINE.
//  - رقم الضرر وشرارة صغيرة مكان الإصابة: fx.hit نفسها، بالرقم اللي الحَكَم حسبه (dmg + sdmg في رسالة hp). القتلة: fx.kill مكان آخر طلقة.
//  - الانفجارات والدخان: نفس fx، في مكانها لو الرامي اتشاف في آخر 3 ثواني.
//  - شريط نتيجة وأحداث تحت بشكل بث، وشرايط سينما، وتبطيء لحظة القتل (المؤثرات والخط بس، الكاميرا لايف).
// جسم اللاعب مفيش عليه أي حاجة (قرار المالك): لا سلاح ولا لمعة ولا هيكل ولا حدود. الشارة فوق الراس، والخط، والرقم والشرارة مكان الطلقة، والانفجارات بس.
// الرسم: canvas واحد ثنائي الأبعاد فوق #gl. وقت «سجّل» أو «صورة» بيتنسخ جوه #gl بعد التلوين (cine.top)، فالتسجيل فيه كل حاجة ماعدا الزراير. غير كده بيفضل DOM (مفيش نسخ لكارت الشاشة كل فريم).
// الخصوصية: التسجيل على الموبايل ده بس (clip.js). rec رقمية للغرفة زي أي لاعب. مفيش صورة على الشبكة.
import * as THREE from 'three';
import { TEAMS } from '../gear.js';
import { byId } from '../weapons.js';
import { warmIn } from '../net.js';   // net.js محمّل أصلًا (main.js)

const LINE = .18, SLOW = .3, HOLD = 1.1, FEED = 4500, NFEED = 3, SEEN = 3000, HIT = 700;   // الخط بثواني المؤثرات. التبطيء: سرعة المؤثرات ومدته بالثانية الحقيقية. الأحداث بالمللي
const WORD = { scout: 'كشّاف', armor: 'درع كامل', raid: 'غارة' }, ZONE = { head: 'في الراس', limb: 'في الرجل أو الدراع' };
const FONT = 'Readex, sans-serif', SH = '#5ee6d8';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, $ = id => document.getElementById(id);
const CSS = `
body[data-mode=cam] #hud>:not(#crewbar):not(#clipbar):not(#banner){display:none!important}
body[data-mode=cam] #hud #clipbar{top:calc(12px + var(--t, 0px))!important;left:calc(12px + var(--l, 0px))!important}
#crewbar{position:absolute;top:calc(12px + var(--t, 0px));right:calc(12px + var(--r, 0px));display:none;flex-direction:column;align-items:stretch;gap:8px;z-index:6;pointer-events:auto}
body[data-mode=cam] #crewbar{display:flex}
#hud #crewbar button{position:relative;min-width:44px;height:36px;padding:0 12px;font-weight:600;font-size:12px;color:#fff;border-radius:18px;white-space:nowrap}
#hud #crewbar button[aria-pressed=false]{opacity:.55}
#crew-top{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;display:none}
body[data-mode=cam] #crew-top{display:block}
#jf #jf-cam{grid-column:1/-1;min-height:44px;font-size:14px}
body.crew :is(#ready,#lb-kit,#room .scan,#tip){display:none!important}
#crew-note{display:none;margin:0;font-size:13px;line-height:1.45}
body.crew #crew-note{display:block}
`;

export class Crew {
  // io من main.js: { fx, cine, eye, anchors, sfx, S, show, home, toast, banner, lobbyUI, forget, heading, aimCam, worldAt, room(), join(code) }
  constructor(io) {
    this.io = io; this.cards = true; this.bars = false; this.slow = true; this.live = false; this.vis = []; this.lines = []; this.feed = []; this.seen = {}; this.lands = {}; this.last = {}; this.k = 1; this.hold = 0; this.barK = 0; this.endAt = 0; this.goal = 0; this.gl = false; this.tw = new Map(); this.fonts = new Map(); this.tags = {}; this.timers = []; this.cues = []; this.rev = 1;
    // الرسم كل فريم من غير objects جديدة: الشريط بيتحسب لما النتيجة أو الـroster أو الثانية تتغيّر بس (rev)
    this.bp = [0, 1, 2, 3].map(() => ({ t: '', c: null, f: '', w: 0, dim: false })); this.bn = 0; this.bkey = { rev: 0, s: 0, left: -1 }; this.fo = { now: 0, dt: 0, visible: null, w: 0, h: 0, cam: null, playerOf: null }; this.bo = { now: 0, dt: 0, cam: null };
    this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.f = new THREE.Vector3(); this.o = new THREE.Vector3(); this.stats = { draw: 0, lines: 0, nums: 0, booms: 0 };
    document.head.appendChild(Object.assign(document.createElement('style'), { id: 'crew-css', textContent: CSS }));
    // «ادخل مصوّر» تحت «ادخل» في ورقة «العب»: نفس رقم الغرفة
    const jf = $('jf'); if (jf) { const b = document.createElement('button'); b.type = 'button'; b.id = 'jf-cam'; b.className = 'glass'; b.textContent = 'ادخل مصوّر'; b.onclick = () => { const c = $('rc').value.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, ''); if (c.length !== 5) return io.toast('رقم الغرفة 5 أرقام'); document.activeElement?.blur(); io.join(c); }; (jf.querySelector('small') || null) ? jf.querySelector('small').before(b) : jf.append(b); }
    // اللوبي: مفيش «جاهز» ولا تجهيز ولا تصوير لبس (المصوّر بياخد البصمات اللي اتصوّرت)
    const say = $('lb-say'); if (say) { const p = document.createElement('p'); p.id = 'crew-note'; p.textContent = 'إنت المصوّر: مش هتلعب، هتصوّر الماتش من برّه. الأسامي بتظهر لما صحابك يصوّروا لبس بعض.'; $('tip') ? $('tip').before(p) : say.append(p); }   // مكان النصيحة (#tip بيقول «صوّر لبس الباقي»، ومش ليه)
    // أدوات المصوّر فوق على اليمين، و«سجّل» و«صورة» (clip.js) فوق على الشمال
    const bar = this.bar = document.createElement('div'); bar.id = 'crewbar';
    const tool = (id, t, k) => { const b = document.createElement('button'); b.id = id; b.className = 'glass round'; b.textContent = t; if (k) { b.setAttribute('aria-pressed', String(this[k])); b.onclick = e => { e.stopPropagation(); this[k] = !this[k]; b.setAttribute('aria-pressed', String(this[k])); }; } bar.append(b); return b; };
    tool('cr-cards', 'الأسامي', 'cards'); tool('cr-bars', 'سينما', 'bars'); tool('cr-slow', 'تبطيء القتلة', 'slow'); tool('cr-out', 'اخرج').onclick = e => { e.stopPropagation(); io.home(); };
    for (const t of ['pointerdown', 'touchstart']) bar.addEventListener(t, e => e.stopPropagation(), { passive: true });
    ($('hud') || document.body).append(bar);
    const cv = this.cv = document.createElement('canvas'); cv.id = 'crew-top'; this.cx = cv.getContext('2d'); ($('stage') || document.body).append(cv);
    new MutationObserver(() => { const s = document.body.dataset.screen; if (s === 'home' || !this.on) this.off(); }).observe(document.body, { attributes: true, attributeFilter: ['data-screen'] });
  }
  // المصوّر = الغرفة دي اتدخلت بـrole 'cam'. أي غرفة تانية (أو الرجوع للرئيسية) = مقفول
  get on() { return this.io.room()?.hi?.role === 'cam'; }
  P(id) { const L = this.io.room()?.list; if (L) for (const p of L) if (p.id === id) return p; return undefined; }
  name(id) { return this.P(id)?.name || 'لاعب'; }

  // ---------- الرسايل: true = اتعاملت هنا، وmain.js مايكمّلش ----------
  net(m) {
    const io = this.io, t = m.t; document.body.classList.add('crew'); if (t !== 'sway' && t !== 'pulse' && t !== 'shot' && t !== 'hp') this.rev++;
    if (t === 'lost' || t === 'again') return false;
    if (t === 'cut') { if (!this.live) return false; io.banner('النت قطع، بنرجّعك', true); return true; }
    if (t === 'start') { this.enter(m); return true; }
    if (t === 'end') { if (this.live) this.end(m); else io.lobbyUI(); return true; }
    if (t === 'sync' || t === 'lobby') {
      if (m.phase === 'play') { this.time(m); if (!this.live) { if (!this.pend || t === 'sync') this.pend = m; this.entry ||= setTimeout(() => { const e = this.pend; this.pend = null; this.entry = 0; if (e && this.on && !this.live && io.room()?.phase === 'play') this.enter(e); }); } else if (t === 'sync') { io.banner(''); this.roster(); this.cue(m); } }   // الدخول بعد ما main.js يخلّص (show('lobby')): دخلة واحدة، بالـsync لو وصل (فيه الوقت والإحماء والعدّ) وإلا بالـlobby
      else if (t === 'sync' && this.live) this.end(m); if (!this.live) io.lobbyUI(); return true;
    }
    if (!this.live) { if (t !== 'sway' && t !== 'pulse') io.lobbyUI(); return true; }
    if (t === 'hp' && !m.heal) this.hit(m);
    else if (t === 'kill') this.kill(m);
    else if (t === 'shot') this.shot(m);
    else if (t === 'toss') this.toss(m);
    else if (t === 'boom') this.boom(m);
    else if (t === 'smoke') { if (m.ms) io.fx.cloud(m.id, m.ms); else io.fx.uncloud(m.id); }
    else if (t === 'spawn' || t === 'revived') { if (t === 'revived') this.say(`${this.name(m.by)} قوّم ${this.name(m.id)}`); io.fx.respawn?.(m.id, m.shield || 2000); }
    else if (t === 'left') { this.say(this.name(m.id) + ' خرج'); const r = io.room(); r.list = r.list.filter(p => p.id !== m.id); this.roster(); }
    else if (t === 'away') this.say(this.name(m.id) + (m.on ? ' النت قطع عنده' : ' رجع'));
    else if (t === 'streak') this.say(`${this.name(m.id)}: ${WORD[m.kind] || 'سلسلة'}`);
    else if (t === 'sig') this.roster();
    return true;
  }
  // الماتش بدأ، أو دخلت والماتش شغّال (lobby أو sync وphase: 'play')
  enter(m) {
    const io = this.io, S = io.S, b = document.body; if (this.live) return; this.live = true; this.reset(); io.fx.clear(); io.anchors.clear();
    S.mode = b.dataset.mode = 'cam'; S.live = false; S.alive = false; S.zoom = 1; this.time(m); this.roster(); io.show('hud'); io.banner('');
    this.cue(m);
    io.cine.recorder().catch(e => console.warn('crew clip', e));
  }
  // الإحماء والعدّ من start أو sync (اللي فيه الباقي منهم): بانر «إحماء» صغير (warm في css/combat.css) لحد ما يخلص، وبعده 3 2 1. المصوّر مابيتعرّفش على حد ومش في العدد
  cue(m) {
    const io = this.io, wm = warmIn(m); for (const t of this.cues) clearTimeout(t); this.cues.length = 0; if (!(m.wait > 0)) return;
    if (wm > 0) { io.banner('إحماء: اللاعيبة بيتعرّفوا على بعض', true); $('banner')?.classList.add('warm'); this.cues.push(setTimeout(() => this.live && io.banner(''), wm)); }
    [3, 2, 1].forEach((n, i) => { const at = m.wait - 3000 + i * 1000; if (at >= 0) this.cues.push(setTimeout(() => this.live && io.banner(n), at)); });
  }
  time(m) { if (Number.isFinite(m.len)) this.endAt = performance.now() + (m.wait || 0) + m.len * 1000; if (m.goal) this.goal = m.goal; }
  // كل اللاعبين في العين (الواقعين كمان: الشارة بتقول «وقع»). مفيش «أنا» ولا زمايل: الألوان من الفريق
  roster() { const r = this.io.room(), e = this.io.eye; if (!r?.list) return; e.me = null; e.roster = r.list.filter(p => p.id !== r.id).map(p => ({ id: p.id, name: p.name, sig: r.sigOf(p), ally: false })); }
  reset() { clearTimeout(this.entry); this.entry = 0; this.pend = null; for (const t of [...this.timers, ...this.cues]) clearTimeout(t); this.timers = []; this.cues.length = 0; this.lines.length = 0; this.feed.length = 0; this.vis = []; this.k = 1; this.hold = 0; for (const o of [this.seen, this.lands, this.last]) for (const k in o) delete o[k]; this.gl = false; this.cv.style.visibility = ''; this.io.cine.top(null); }
  off() { if (this.live) { this.live = false; this.reset(); } if (!this.on) document.body.classList.remove('crew'); }
  // آخر الماتش: شاشة النتيجة من غير كارت ماتش ولا تقرير ضرب (مالوش طلقات)، و«لقطاتك» من clip.js لو سجّل
  end(m) {
    const io = this.io, S = io.S, r = io.room(), L = [...(m.players || r?.list || [])].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths), T = (m.mode || r?.mode) === 'teams', ts = [0, 1].map(t => L.filter(p => p.team === t).reduce((s, p) => s + p.kills, 0)), win = L[0];
    this.live = false; this.reset(); io.forget(); io.anchors.clear(); io.fx.clear(); io.banner('');
    $('dtitle').textContent = T ? ts[0] === ts[1] ? 'تعادل' : `الفريق ال${TEAMS[ts[0] > ts[1] ? 0 : 1].name} كسب` : !win ? 'الماتش خلص' : L[1] && L[1].kills === win.kills ? 'تعادل' : `${win.name} كسب`;
    $('dbig').textContent = T ? `${ts[0]} - ${ts[1]}` : win?.kills ?? 0; const dl = $('dlist'); dl.innerHTML = '';
    for (const p of L) { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = p.name; if (T) { const i = document.createElement('i'); i.style.background = TEAMS[p.team === 1 ? 1 : 0].color; a.prepend(i); } b.textContent = `${p.kills} قتلة، ${p.deaths} وقعة`; li.append(a, b); dl.append(li); }
    io.cine.clear(); S.mode = document.body.dataset.mode = ''; $('again').textContent = 'ارجع للغرفة'; $('again').onclick = () => { if (!io.room()) return io.home(); io.show('lobby'); io.lobbyUI(); }; io.show('done');
  }

  // ---------- بعد كل كشف (main.js spot): مين ده من البصمات، ومكانه في العالم للانفجارات ----------
  spot(now) {
    const { eye, anchors, worldAt } = this.io, q = worldAt(eye.at), who = o => { const r = eye.identify(o), p = r.who || r.ally; return p ? { id: p.id, ally: false, conf: r.score } : null; }; anchors.see(eye.people, eye.at, q, who);
    for (const o of eye.people) { const p = who(o); if (!p) continue; const s = this.seen[p.id] ||= { p: new THREE.Vector3(), t: 0 }; s.p.copy(eye.spot(o)).applyQuaternion(q); s.t = now; }
  }
  see(id) { for (const v of this.vis) if (v.id === id && !v.lost && v.fade > .3) return v; return null; }

  // ---------- الأحداث ----------
  // مكان الطلقة على الجسم من part (تقريبي: نقط الرسم). null لو مش باين
  at(v, part, zone) {
    const p = v.pts, ok = k => p[k] && p[k].v > .35 && p[k], mid = (a, b) => a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a || b, c = v.chest;
    const k = part || (zone === 'head' ? 'head' : zone === 'limb' ? 'leg' : 'chest'), s = Math.random() < .5;
    const o = k === 'head' ? p.head : k === 'belly' ? mid(c, mid(ok('hipL'), ok('hipR'))) : k === 'arm' ? ok(s ? 'elL' : 'elR') || ok(s ? 'elR' : 'elL') : k === 'leg' ? ok(s ? 'knL' : 'knR') || ok(s ? 'knR' : 'knL') : k === 'phone' ? mid(ok('wrL'), ok('wrR')) : null;
    const j = Math.max(2, c.r * .12); return { x: (o || c).x + (Math.random() - .5) * j, y: (o || c).y + (Math.random() - .5) * j };
  }
  // مكان الرامي: بين إيديه لو باينين، وإلا صدره
  from(v) { const p = v.pts, l = p.wrL?.v > .4 ? p.wrL : null, r = p.wrR?.v > .4 ? p.wrR : null; return l && r ? { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2 } : l || r || v.chest; }
  // نقطة على الشاشة على بعد len متر من نقطة شاشة p (اللي على بعد d متر)، في اتجاه بوصلة bearing. null من غير بوصلة عندي أو عنده، أو لو مقفولة في الغرفة
  toward(p, d, bearing, len = 3) {
    const io = this.io, fx = io.fx, H = io.heading(); if (bearing == null || H == null || io.room()?.rules?.compass === false || !fx.cam) return null;
    const f = this.f.set(0, 0, -1).applyQuaternion(fx.cam.quaternion), yaw = Math.atan2(f.x, -f.z) + (bearing - H) * Math.PI / 180, P = fx.ray(p.x, p.y, this.a).multiplyScalar(clamp(d || 4, 1, 30));
    for (const L of [len, len / 2, len / 4]) { this.b.set(P.x + Math.sin(yaw) * L, P.y, P.z - Math.cos(yaw) * L); if (fx.spot(this.b, this.o)) return { x: this.o.x, y: this.o.y }; } return null;
  }
  line(a, b) { if (!a || !b || Math.hypot(a.x - b.x, a.y - b.y) < 8) return; this.lines.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, t: 0 }); if (this.lines.length > 12) this.lines.shift(); this.stats.lines++; }
  // fx.hit وfx.kill بيعلّموا نص الشاشة (علامة الضارب). المصوّر مابيضربش: العلامة بتتشال على طول
  unmark() { const m = this.io.fx.mark; if (m) m.t = 9; }
  hit(m) {
    const io = this.io, fx = io.fx, v = this.see(m.id), dmg = (m.dmg || 0) + (m.sdmg || 0); if (!(dmg > 0)) return;
    const pt = v ? this.at(v, m.part, m.zone) : null; if (v) { fx.hit({ zone: m.zone || 'body', at: fx.hitAt(pt, m.id), key: m.id, w: m.w, dmg: m.dmg || 0, sdmg: m.sdmg || 0, shield: m.sdmg > 0 && !m.dmg }); this.unmark(); this.last[m.id] = { x: pt.x, y: pt.y, t: performance.now() }; this.stats.nums++; }
    if (m.w === 'frag' || m.via || !m.from) return; // القنبلة والغارة: مالهمش خط
    const s = this.see(m.from), hd = m.hd ?? io.room()?.aim(m.from)?.hd ?? null;
    if (s && v) this.line(this.from(s), pt); else if (v) this.line(this.toward(pt, v.dist, hd == null ? null : hd + 180), pt); else if (s) { const a = this.from(s); this.line(a, this.toward(a, s.dist, hd, Math.min(6, m.dist || 4))); }
  }
  kill(m) {
    const io = this.io, fx = io.fx, a = this.P(m.from), b = this.P(m.to); if (a) a.kills = m.kills; if (b) { b.alive = false; b.deaths = (b.deaths || 0) + 1; b.hp = 0; }
    const w = byId[m.w]?.name || (m.w === 'frag' ? 'قنبلة' : ''); this.say(`${this.name(m.from)} وقّع ${this.name(m.to)}` + (ZONE[m.zone] && m.w !== 'frag' ? ' · ' + ZONE[m.zone] : '') + (m.dist > 0 && m.w !== 'frag' ? ` · ${Math.round(m.dist)} م` : '') + (w ? ' · ' + w : ''), true);
    const h = this.last[m.to], v = this.see(m.to), at = h && v && performance.now() - h.t < HIT ? h : undefined; fx.kill({ weapon: m.w, key: m.to, at }); this.unmark(); fx.uncloud(m.to);
    if (this.slow) this.hold = HOLD; io.cine.pulse();
  }
  shot(m) { const v = this.see(m.id); this.io.sfx.gun(m.w, { own: false, dist: v ? clamp(v.dist || 8, 2, 30) : 14, pan: v ? clamp(this.from(v).x / innerWidth * 2 - 1, -1, 1) : 0 }); }
  // مكان وقوع رمية من آخر مكان شفنا فيه الرامي، زي landing() في main.js
  toss(m) {
    const io = this.io, s = this.seen[m.id], now = performance.now(); this.say(this.name(m.id) + (m.kind === 'flash' ? ' رمى فلاش' : ' رمى قنبلة')); io.sfx.pin?.(); delete this.lands[m.id + m.kind]; if (!s || now - s.t > SEEN || m.d == null) return;
    const to = s.p.clone(), h = io.heading(); if (m.hd == null || h == null || io.room()?.rules?.compass === false) { const n = to.length(), k = Math.max(1.5, n - m.d) / Math.max(.1, n); to.multiplyScalar(Math.min(1, k)); }
    else { io.aimCam(io.fx.cam); const f = this.f.set(0, 0, -1).applyQuaternion(io.fx.cam.quaternion), yaw = Math.atan2(f.x, -f.z) + (m.hd - h) * Math.PI / 180; to.x += Math.sin(yaw) * m.d; to.z -= Math.cos(yaw) * m.d; }
    to.y = -1.3; this.lands[m.id + m.kind] = to; io.fx.toss(to, m.kind, null, s.p.clone());
  }
  boom(m) { const io = this.io, at = this.lands[m.id + m.kind]; delete this.lands[m.id + m.kind]; if (!at) return io.sfx.blast?.(.3); if (m.kind === 'frag') io.fx.explosion({ pos: at }); else io.fx.burstFlash(at); io.sfx.blast?.(.45); this.stats.booms++; }
  say(t, big = false) { this.feed.push({ t, at: performance.now(), big }); while (this.feed.length > NFEED) this.feed.shift(); }

  // ---------- كل فريم (main.js، بدل فرع اللاعب): الكاميرا لايف، والمؤثرات والخط بالتبطيء ----------
  frame(now, dt) {
    const io = this.io, { fx, cine, anchors, eye } = io, w = innerWidth, h = innerHeight; io.aimCam(fx.cam);
    anchors.fresh = eye.fresh > 400 ? eye.fresh : 0; this.vis = anchors.visible(now, fx.cam, w, h, dt);
    if (this.hold > 0) { this.hold -= dt; this.k += (SLOW - this.k) * Math.min(1, dt * 14); } else this.k += (1 - this.k) * Math.min(1, dt * 2.2); if (Math.abs(1 - this.k) < .01) this.k = 1;
    const fdt = dt * this.k, fo = this.fo, bo = this.bo; fo.now = now; fo.dt = fdt; fo.visible = this.vis; fo.w = w; fo.h = h; fo.cam = fx.cam; fo.playerOf = this.who ||= id => this.state(id); fx.frame(fo); cine.plate(null); bo.now = now; bo.dt = dt; bo.cam = fx.cam; cine.begin(bo);
    this.barK += ((this.bars ? 1 : 0) - this.barK) * Math.min(1, dt * 5); this.draw(now, fdt, w, h);
    // التسجيل والصورة بياخدوا #gl بس: الطبقة بتدخل جواه طول ما فيه تسجيل، وبتستخبى من الصفحة عشان ماتترسمش مرتين
    const c = cine.clip, gl = !!(c && (c.man || c.snap)); if (gl !== this.gl) { this.gl = gl; this.cv.style.visibility = gl ? 'hidden' : ''; } cine.top(gl ? this.cv : null);
  }
  // لـfx.frame: الدرع والواقع (من غير حافة على الجسم: LOOK.shield مقفول)
  state(id) { const p = this.P(id), o = this.ps ||= {}; if (!p) return undefined; const s = o[id] ||= {}; s.sh = p.sh; s.ally = false; s.down = p.alive === false; return s; }

  // ---------- الرسم ----------
  draw(now, fdt, W, H) {
    const t0 = performance.now(), c = this.cv, x = this.cx, q = document.body.dataset.q, s = q === '0' ? 1 : Math.min(devicePixelRatio || 1, 2), cw = Math.round(W * s), ch = Math.round(H * s); if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; this.tw.clear(); }
    x.setTransform(s, 0, 0, s, 0, 0); x.clearRect(0, 0, W, H); const calm = document.body.classList.contains('calm');
    const bh = this.barK > .01 ? Math.max(0, (H - W / 2.39) / 2) * this.barK : 0; if (bh) { x.fillStyle = '#000'; x.fillRect(0, 0, W, bh); x.fillRect(0, H - bh, W, bh); }
    // خط الطلقة: رفيع، أبيض دافي، بيختفي في LINE من وقت المؤثرات (التبطيء بيطوّله)
    x.lineCap = 'round'; x.strokeStyle = '#fff4dc'; x.lineWidth = calm ? 1.5 : 2; for (const l of this.lines) { l.t += fdt; const a = 1 - l.t / LINE; if (a <= 0) continue; x.globalAlpha = .9 * a; x.beginPath(); x.moveTo(l.ax, l.ay); x.lineTo(l.bx, l.by); x.stroke(); } x.globalAlpha = 1;
    while (this.lines.length && this.lines[0].t >= LINE) this.lines.shift();   // كلهم بيكبروا بنفس السرعة: الأقدم أول
    if (this.cards) for (const v of this.vis) this.badge(x, v, W, bh);
    this.board(x, W, H, bh, now);
    x.font = this.font(600, 11); x.textAlign = 'left'; x.fillStyle = 'rgba(255,255,255,.55)'; x.fillText('ضرب نار', 12, H - bh - 10);   // علامة الركن في التسجيل
    this.stats.draw = performance.now() - t0;
  }
  text(x, t) { let m = this.tw.get(x.font); if (!m) { if (this.tw.size > 12) this.tw.clear(); this.tw.set(x.font, m = new Map()); } let w = m.get(t); if (w === undefined) { if (m.size > 200) m.clear(); m.set(t, w = x.measureText(t).width); } return w; }
  // الخط بالوزن والمقاس: نفس الـstring كل فريم
  font(wt, px) { const k = wt * 1000 + px; let f = this.fonts.get(k); if (!f) this.fonts.set(k, f = `${wt} ${px}px ${FONT}`); return f; }
  pill(x, l, t, w, h, r, fill, edge) { x.beginPath(); if (x.roundRect) x.roundRect(l, t, w, h, r); else x.rect(l, t, w, h); x.fillStyle = fill; x.fill(); if (edge) { x.strokeStyle = edge; x.lineWidth = 1; x.stroke(); } }
  // الشارة فوق الراس: نقطة الفريق، الاسم، والدم والدرع. واقع: «وقع» من غير شرايط
  badge(x, v, W, bh) {
    const p = this.P(v.id); if (!p || v.fade < .05) return; const r = this.io.room(), T = r?.mode === 'teams', hd = v.pts.head, k = clamp((hd.r || 14) / 18, .8, 1.15), down = p.alive === false;
    x.font = this.font(600, Math.round(12 * k)); const name = p.name, tw = this.text(x, name), w = Math.max(64 * k, tw + (down ? 50 : 26) * k), h = 30 * k, B = v.box; let top = hd.y - (hd.r || 14) * 1.25 - h - 6 * k, cx = clamp(hd.x, w / 2 + 4, W - w / 2 - 4);
    // مفيش مكان فوق الراس (قريب من حافة الكادر): جنب الجسم على مستوى الراس، عمرها ما بتركب عليه
    if (top < bh + 4) { top = Math.max(bh + 4, hd.y - h / 2); const R = B.x + B.w + 6 + w / 2, L = B.x - 6 - w / 2; cx = R + w / 2 <= W - 4 ? R : L - w / 2 >= 4 ? L : -1; if (cx < 0) return; } const l = cx - w / 2, R = (this.tags[v.id] ||= { r: [0, 0, 0, 0] }).r; R[0] = l; R[1] = top; R[2] = w; R[3] = h;
    x.globalAlpha = clamp(v.fade, 0, 1) * (v.lost ? .6 : 1); this.pill(x, l, top, w, h, 9 * k, 'rgba(14,12,18,.66)', 'rgba(255,255,255,.2)');
    x.fillStyle = T ? TEAMS[p.team === 1 ? 1 : 0].color : '#fff'; x.beginPath(); x.arc(l + w - 9 * k, top + 10 * k, 3.4 * k, 0, 7); x.fill();
    x.direction = 'rtl'; x.textAlign = 'right'; x.fillStyle = down ? 'rgba(255,255,255,.6)' : '#fff'; x.fillText(name, l + w - 16 * k, top + 15 * k); if (down) { x.textAlign = 'left'; x.font = this.font(500, Math.round(10 * k)); x.fillText('وقع', l + 7 * k, top + 15 * k); }
    if (!down) { const bw = w - 14 * k, bx = l + 7 * k, by = top + 20 * k, hp = clamp((p.hp ?? 100) / 100, 0, 1), sh = clamp((p.sh || 0) / 75, 0, 1); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(bx, by, bw, 3 * k); x.fillStyle = hp < .35 ? '#ff3d1c' : '#fff'; x.fillRect(bx + bw * (1 - hp), by, bw * hp, 3 * k); if (sh > 0) { x.fillStyle = SH; x.fillRect(bx + bw * (1 - sh), by + 4.5 * k, bw * sh, 2 * k); } }
    x.globalAlpha = 1; x.direction = 'inherit';
  }
  // شريط البث تحت: النتيجة والوقت، وفوقه آخر الأحداث
  board(x, W, H, bh, now) {
    const r = this.io.room(); if (!r?.list) return; const s = clamp(H / 390, .85, 1.4), h = 28 * s, y = bh ? H - bh / 2 - h / 2 : H - h - 10 * s, left = this.endAt ? Math.max(0, Math.ceil((this.endAt - now) / 1000)) : -1, gap = 12 * s, sm = this.font(600, Math.round(12 * s)), K = this.bkey;
    x.direction = 'rtl'; x.textBaseline = 'middle';
    if (K.rev !== this.rev || K.s !== s || K.left !== left) { K.rev = this.rev; K.s = s; K.left = left; this.parts(x, r, s, left, sm); }
    const parts = this.bp, n = this.bn; let w = gap; for (let i = 0; i < n; i++) w += parts[i].w + gap;
    const l = (W - w) / 2; this.pill(x, l, y, w, h, h / 2, 'rgba(12,10,16,.72)', 'rgba(255,255,255,.16)'); let at = l + w - gap;   // من اليمين للشمال
    for (let i = 0; i < n; i++) { const p = parts[i]; x.font = p.f; x.textAlign = 'right'; if (p.c) { x.fillStyle = p.c; x.beginPath(); x.arc(at - 4 * s, y + h / 2, 4 * s, 0, 7); x.fill(); } x.fillStyle = p.dim ? 'rgba(255,255,255,.7)' : '#fff'; x.fillText(p.t, at - (p.c ? 12 * s : 0), y + h / 2 + 1); at -= p.w + gap; }
    // الأحداث: سطر لكل قتلة أو حدث، أحدث واحد تحت، بيظهر ويختفي في 160 مللي
    let fy = y - 6 * s; x.textAlign = 'center'; for (let i = this.feed.length - 1; i >= 0; i--) { const e = this.feed[i], age = now - e.at; if (age > FEED) continue; const a = Math.min(1, age / 160, (FEED - age) / 160); x.font = e.big ? sm : this.font(500, Math.round(11 * s)); const tw = this.text(x, e.t) + 20 * s, fh = 22 * s; fy -= fh; x.globalAlpha = a; this.pill(x, W / 2 - tw / 2, fy, tw, fh, fh / 2, e.big ? 'rgba(20,14,12,.8)' : 'rgba(12,10,16,.6)', e.big ? 'rgba(255,170,90,.5)' : null); x.fillStyle = '#fff'; x.fillText(e.t, W / 2, fy + fh / 2 + 1); x.globalAlpha = 1; fy -= 4 * s; }
    while (this.feed.length && now - this.feed[0].at > FEED) this.feed.shift(); x.textBaseline = 'alphabetic'; x.direction = 'inherit';
  }
  // محتوى الشريط (بيتنادى لما النتيجة أو الـroster أو الثانية تتغيّر بس): فرق = نتيجة الفريقين، الكل = أعلى 3. نفس الـobjects (this.bp)
  parts(x, r, s, left, sm) {
    const L = r.list, big = this.font(700, Math.round(14 * s)), clock = (left < 0 ? '' : `${left / 60 | 0}:${String(left % 60).padStart(2, '0')}`) + (this.goal ? ` · لحد ${this.goal}` : ''), set = (i, t, f, c = null, dim = false) => { const p = this.bp[i]; p.t = t; p.f = f; p.c = c; p.dim = dim; x.font = f; p.w = this.text(x, t) + (c ? 12 * s : 0); };
    if (r.mode === 'teams') { const n = [0, 0]; for (const p of L) if (p.team === 0 || p.team === 1) n[p.team] += p.kills || 0; set(0, `${TEAMS[0].name} ${n[0]}`, big, TEAMS[0].color); set(1, clock, sm, null, true); set(2, `${n[1]} ${TEAMS[1].name}`, big, TEAMS[1].color); this.bn = 3; return; }
    const top = this.top3 ||= [null, null, null]; top[0] = top[1] = top[2] = null;   // أعلى 3 من غير sort ولا نسخة
    for (const p of L) { const k = p.kills || 0; for (let i = 0; i < 3; i++) if (!top[i] || k > (top[i].kills || 0)) { for (let j = 2; j > i; j--) top[j] = top[j - 1]; top[i] = p; break; } }
    let i = 0; for (; i < 3 && top[i]; i++) set(i, `${top[i].name} ${top[i].kills || 0}`, i ? sm : big); set(i, clock, sm, null, true); this.bn = i + 1;
  }
}
