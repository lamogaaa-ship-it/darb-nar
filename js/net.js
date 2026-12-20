// الغرف: موبايل صاحب الغرفة هو الحَكَم. كله بيبعتله، وهو اللي يقرر الدم والقتلات.
// القواعد نفسها (حدود الأرقام، معدّل الضرب، الدرع، الميداليات) في js/rules/، وهنا الشبكة والحالة.
import { damage } from './weapons.js';
import { validSig } from './look.js';
import { FLASH, SMOKE, blast, dazzle } from './gear.js';
import { PROTO, VERSION_WHY, helloOk } from './rules/proto.js';
import { allow, flag, heading, isNum, num, oneOf, sane, text } from './rules/limits.js';
import { DEF_KIT, cleanKit, owns } from './rules/kit.js';
import { Box, FULL_PIPE, PULSE, unpack } from './rules/pulse.js';
import { AIR, BLIND, FLOOD, LATEST, LIMITS, MAX, MAX_CAMS, RESPAWN_MS, SAFE_MS, UPS, absorb, cleanHit, cleanSees, cleanSway, fireGate, fresh, goalOf, helmet, hitsOf, hostLimit, logHit, medals, regen, seenCounts, weaponOf } from './rules/referee.js';
export { PROTO };
const PREFIX = 'darb-nar-v2-', LEN = 180, RESPAWN = RESPAWN_MS, SHIELD = SAFE_MS, HELLO_MS = 5000;
const opts = () => { const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('ps'); if (!q) return { debug: 1 }; const [host, port] = q.split(':'); return { host, port: +port, path: '/', debug: 1, config: { iceServers: [] } }; };
const GUN_HOST = [12, 1000];   // العميل بيجمّع gun على 4/ث، وبيبعت واحدة زيادة قبل أول ضربة
const quiet = fn => { try { return fn(); } catch { } };
const ONCE = new Set(['start', 'end', 'flash', 'near']);   // دول مايستنوش نبضة كاملة. ومعاهم hp وkill للي ليه دعوة بيهم
const hot = (m, id) => ONCE.has(m.t) || (m.t === 'hp' && !m.heal && (m.id === id || m.from === id)) || (m.t === 'kill' && (m.to === id || m.from === id));

export class Room {
  constructor(on) { this.on = on; this.players = {}; this.conns = {}; this.phase = 'lobby'; this.mode = 'ffa'; this.last = {}; this.seen = {}; this.out = {}; this.pend = {}; this.pt = {}; this.waits = new Set(); this.gunSent = null; this.cams = {}; this.box = {}; this.book = Object.create(null); this.aims = Object.create(null); this.up1 = new Box(m => this.up?.open && this.up.send(m), now => this.mySway(now), 0, 0, 'up'); }
  host(name) {
    this.code = String(10000 + Math.floor(Math.random() * 90000)); this.isHost = true;
    return new Promise((ok, no) => {
      const p = this.peer = new Peer(PREFIX + this.code, opts());
      p.on('open', () => { this.id = 'host'; this.add('host', name); this.timer = setInterval(() => this.tick(), 250); this.beats = setInterval(() => this.beat(), PULSE); ok(this.code); });
      p.on('error', e => { if (e.type === 'unavailable-id') { p.destroy(); this.host(name).then(ok, no); } else if (!this.id) no(e); });
      p.on('disconnected', () => { if (!this.closed) p.reconnect(); });
      p.on('connection', c => {
        // اللي مابيقولش hello في 5 ثواني (نسخة قديمة أو حاجة تانية) بيتقفل ومايفضلش معلّق
        const wait = setTimeout(() => { this.waits.delete(wait); if (!c.pid) quiet(() => c.close()); }, HELLO_MS); this.waits.add(wait);
        c.on('data', m => this.fromClient(c, m)); c.on('close', () => { clearTimeout(wait); this.waits.delete(wait); this.drop(c.pid); }); c.on('error', () => this.drop(c.pid));
      });
    });
  }
  join(code, name) {
    this.code = code; this.isHost = false;
    return new Promise((ok, no) => {
      const t = this.jt = setTimeout(() => no(new Error('timeout')), 15000), fail = e => { clearTimeout(t); no(e); }, stale = v => fail(Object.assign(new Error(VERSION_WHY), { v }));   // v: نسخة صاحب الغرفة، عشان نعرف مين فينا يحدّث
      const p = this.peer = new Peer(opts());
      p.on('error', e => this.id ? null : fail(e));
      p.on('open', () => {
        const c = this.up = p.connect(PREFIX + code, { reliable: true });
        c.on('open', () => c.send({ t: 'hello', name, v: PROTO }));
        c.on('data', m => {
          if (!m || typeof m !== 'object') return;
          if (m.t === 'welcome') {
            if (m.v !== PROTO) { quiet(() => c.close()); return stale(m.v); }   // صاحب الغرفة على نسخة تانية (0.4 ماكانتش بتبعت v)
            this.id = m.id; clearTimeout(t); this.beats = setInterval(() => this.up1.beat(), PULSE); ok(code);
          } else if (m.t === 'full') m.why === VERSION_WHY ? stale(m.v) : fail(new Error(text(m.why, 12) || 'full')); else if (this.id) for (const x of unpack(m)) this.apply(x);
        });
        c.on('close', () => { if (!this.closed && this.id) this.on({ t: 'lost' }); });   // قبل الـwelcome (رفض: النسخة أو مليانة) الرفض هو الرسالة، مش «lost»
      });
    });
  }
  // الحدود دي بيلتزم بيها العميل نفسه عشان مايبعتش أكتر من العقد. الحالة (LATEST) بتتأجّل لآخر قيمة، والباقي بيتسيب.
  send(m) {
    const t = m?.t, lim = LIMITS[t];
    if (t === 'sway' && !this.isHost) { this.sw = m; return; }                                 // آخر قيمة بس، وبتركب مع النبضة اللي طالعة
    // الحَكَم لازم يعرف السلاح قبل أول ضربة بيه، حتى لو gun اتأجّلت: بنبعته الأول من غير حد
    if ((t === 'hit' || t === 'shot') && typeof m.w === 'string' && m.w !== this.gunSent) this.raw({ t: 'gun', w: m.w });
    if (lim && !allow(this.out, t, Date.now(), lim[0], lim[1])) { if (LATEST.includes(t)) this.defer(m); return; }
    this.raw(m);
  }
  raw(m) { if (m.t === 'gun') this.gunSent = m.w; if (this.isHost) this.handle(this.id, m); else if (this.up?.open) { if (m.t === 'sig') { this.up1.flush(); this.up.send(m); } else this.up1.push(m); } }
  // اتجاه موبايلي: مرة كل 100ms بالكتير، راكب مع أي ضربة طالعة في نفس الوقت
  mySway(now) { const m = this.sw; if (!m || now - (this.swAt || 0) < PULSE - 5) return null; this.sw = null; this.swAt = now; return m; }
  defer(m) {
    this.pend[m.t] = m; if (this.pt[m.t]) return;
    this.pt[m.t] = setTimeout(() => { this.pt[m.t] = 0; const x = this.pend[m.t]; this.pend[m.t] = null; if (x && !this.closed && !(x.t === 'gun' && x.w === this.gunSent)) this.send(x); }, 520);
  }
  close() { this.closed = true; clearInterval(this.timer); clearInterval(this.beats); for (const id in this.box) this.box[id].stop(); this.up1.stop(); clearTimeout(this.jt); for (const k in this.pt) clearTimeout(this.pt[k]); for (const w of this.waits) clearTimeout(w); this.waits.clear(); try { this.peer?.destroy(); } catch { } }

  // ---- الحَكَم ----
  // لاعب بالمعرّف ده، من غير ما '__proto__' أو 'constructor' يعدّوا
  pl(id) { return typeof id === 'string' && Object.hasOwn(this.players, id) ? this.players[id] : null; }
  add(id, name) { this.players[id] = { id, name: text(name, 14) || 'لاعب', kills: 0, deaths: 0, streak: 0, sigs: {}, team: 0, rate: {}, kit: DEF_KIT, want: null, ready: false, slot: this.free() }; fresh(this.players[id], 0); const n = t => Object.values(this.players).filter(p => p.id !== id && p.team === t).length; this.players[id].team = n(1) < n(0) ? 1 : 0; this.lobby(); }
  // رقم صغير 0..7 لكل لاعب: قايمة الاتجاهات بتستخدمه بدل المعرّف الطويل
  free() { const used = Object.values(this.players).map(p => p.slot); let k = 0; while (used.includes(k)) k++; return k; }
  // في الفرق لازم الناحيتين فيهم ناس
  enough() { const L = Object.values(this.players); return L.length > 1 && (this.mode !== 'teams' || new Set(L.map(p => p.team)).size === 2); }
  mates(p, q) { return this.mode === 'teams' && p.team === q.team; }
  drop(id) {
    if (!id) return; this.box[id]?.stop(); delete this.box[id]; delete this.conns[id]; delete this.seen[id]; if (Object.hasOwn(this.cams, id)) { delete this.cams[id]; return this.lobby(); }
    if (!this.players[id]) return; delete this.players[id]; delete this.last[id]; for (const p of Object.values(this.players)) delete p.sigs[id]; this.cast({ t: 'left', id }); this.lobby(); if (this.phase === 'play' && !this.enough()) this.end(); else this.reseen(Date.now());
  }
  // بيرفض بكلمة واضحة وبيقفل الوصلة، ومابيدخّلش حد في الغرفة
  refuse(c, why) { quiet(() => c.send({ t: 'full', why, v: PROTO })); const t = setTimeout(() => quiet(() => c.close()), 400); t.unref?.(); }
  fromClient(c, m) {
    if (!sane(m)) return;
    if (m.t === 'hello') {
      if (c.pid) return;
      if (!helloOk(m)) return this.refuse(c, VERSION_WHY);
      // المصوّر (role: 'cam') مش لاعب: بيتفرّج بس، ليه عدد لوحده، وبيدخل حتى والماتش شغّال
      const cam = oneOf(m.role, ['cam']) !== null, why = cam ? Object.keys(this.cams).length >= MAX_CAMS ? 'full' : null : Object.keys(this.players).length >= MAX ? 'full' : this.phase === 'play' ? 'playing' : null; if (why) return this.refuse(c, why);
      const id = c.pid = (cam ? 'c' : 'p') + Math.random().toString(36).slice(2, 8); c.send({ t: 'welcome', id, v: PROTO }); this.plug(id, c);
      if (cam) { this.cams[id] = { id, name: text(m.name, 14) || 'مصوّر' }; this.lobby(); } else this.add(id, m.name); return;
    }
    if (!c.pid) return; const now = Date.now(); this.seen[c.pid] = now;
    if (m.t !== 'up') return this.handle(c.pid, m);
    if (allow(c.ups ||= {}, 'up', now, UPS[0], UPS[1])) for (const x of unpack(m, 'up', 16)) this.handle(c.pid, x);
  }
  // وصلة لاعب: نبضته، وكل البصمات اللي اتسجّلت قبله. البصمات بتطلع قبل أي حالة، فالعين عمرها ما تحكم من غيرها
  plug(id, c) {
    this.conns[id] = c; this.seen[id] = Date.now(); this.box[id]?.stop(); this.box[id] = new Box(m => c.open && c.send(m), now => this.sways(id, c, now));
    const all = Object.values(this.players).flatMap(q => Object.entries(q.sigs).map(([by, sig]) => ({ t: 'sig', of: q.id, by, sig })));
    for (let i = 0; i < all.length; i += 8) c.send({ t: 'pulse', m: all.slice(i, i + 8) });
  }
  // نبضة الغرفة: مؤقّت واحد لكل الوصلات
  beat() { const now = Date.now(); for (const id in this.box) this.box[id].beat(now); }
  post(id, m) { const b = this.box[id]; if (!b) return; if (m.t === 'lobby') b.q = b.q.filter(x => x.t !== 'lobby'); b.push(m, hot(m, id)); }   // اللوبي حالة كاملة: آخر واحدة بس
  // اتجاهات الباقيين اللي اتغيّرت من آخر نبضة ليه. الميت واللي في الدخان مابيتبعتش اتجاههم، واللي النت عنده بطيء بياخد الأحداث بس
  sways(id, c, now) {
    if (this.phase !== 'play' || c.dataChannel?.bufferedAmount > FULL_PIPE) return null; const b = this.box[id], from = b.swAt || 0; if (now - from < PULSE * .6) return null;
    const l = Object.values(this.players).filter(p => p.id !== id && p.sw && p.swT > from && p.alive && now >= p.hidden).map(({ slot, sw }) => [slot, sw.hd, sw.pt, sw.rl, sw.a, sw.s]); if (!l.length) return null;
    b.swAt = now; return { t: 'sway', l };
  }
  // except: معرّف اللي ماينفعش يرجعله حاجته (اللي عملها). 'host' يعني الحَكَم نفسه ماياخدهاش.
  cast(m, except) { for (const id in this.conns) if (id !== except) this.post(id, m); if (except !== 'host') this.apply(m); }
  to(id, m) { if (id === 'host') this.apply(m); else this.post(id, m); }
  lobby() { this.cast({ t: 'lobby', phase: this.phase, mode: this.mode, players: this.view(), cams: Object.values(this.cams) }); }
  view() { return Object.values(this.players).map(({ id, slot, name, hp, sh, kills, deaths, alive, team, gun, kit, helm, ready }) => ({ id, slot, name, hp, sh, kills, deaths, alive, team, gun, kit, helm, ready })); }   // البصمات مش هنا: رسالة sig لوحدها
  handle(id, m) {
    const p = this.players[id], now = Date.now(); if (!p || !sane(m)) return;
    const t = m.t; if (!allow(p.rate, '*', now, FLOOD[0], FLOOD[1])) return;                  // أي حد بيغرق الرسايل بيتتجاهل
    const lim = t === 'gun' ? GUN_HOST : Object.hasOwn(LIMITS, t) && hostLimit(LIMITS[t]); if (lim && !allow(p.rate, t, now, lim[0], lim[1])) return;
    if (t === 'sig') { const q = this.pl(m.target); if (q && q !== p && validSig(m.sig)) { q.sigs[id] = m.sig; this.cast({ t: 'sig', of: q.id, by: id, sig: m.sig }); } return; }
    if (t === 'mode') { if (id === 'host' && this.phase !== 'play') { this.mode = m.mode === 'teams' ? 'teams' : 'ffa'; this.lobby(); } return; }
    if (t === 'team') { if (this.phase !== 'play') { const q = id === 'host' ? this.pl(m.target) : p; if (q) { q.team = 1 - q.team; this.lobby(); } } return; }
    if (t === 'start') { if (id === 'host' && this.phase !== 'play') this.begin(); return; }
    // التجهيز: في اللوبي على طول، وفي الماتش مع الرجوع الجاي. «جاهز» علامة للوبي، وصاحب الغرفة هو اللي بيبدأ
    if (t === 'kit') { const k = cleanKit(m); if (!k) return; if (this.phase === 'play') p.want = k; else { p.kit = k; this.cast({ t: 'kit', id, kit: k }); } return; }
    if (t === 'ready') { const on = flag(m.on); if (on !== null && this.phase !== 'play') { p.ready = on; this.cast({ t: 'ready', id, on }); } return; }
    // السلاح اللي في إيده: لازم يكون من تجهيزه، والحَكَم بيرفض ضربة بسلاح غير اللي قاله
    if (t === 'gun') { const w = weaponOf(m.w); if (w && owns(p, w.id)) { p.gun = w.id; this.cast({ t: 'gun', id, w: w.id }, id); } return; }
    if (this.phase !== 'play' || now < this.t0) return;
    switch (t) {
      case 'heal': if (p.alive && p.med > 0 && p.hp < 100) { p.med--; p.hp = Math.min(100, p.hp + 50); p.rg = 0; this.cast({ t: 'hp', id, hp: p.hp, sh: p.sh, heal: true }); } return;
      case 'toss': return this.onToss(p, m, now);
      case 'smoke': if (p.alive && p.tac > 0) { p.tac--; p.hidden = now + SMOKE.ms; this.cast({ t: 'smoke', id, ms: SMOKE.ms }); this.reseen(now); } return;
      case 'unsmoke': this.unsmoke(p, now); return;
      case 'boom': return this.boom(p, m, now);
      case 'hit': return this.onHit(p, m, now);
      case 'shot': return this.onShot(p, m);
      case 'near': return this.onNear(p, m);
      case 'sway': { const w = p.alive && cleanSway(m); if (w) { p.sw = w; p.swT = now; if (id !== 'host' && now >= p.hidden) this.apply({ t: 'sway', l: [[p.slot, w.hd, w.pt, w.rl, w.a, w.s]] }); } return; }
      case 'see': p.sees = cleanSees(m.ids, p, k => !!this.pl(k)); this.reseen(now); return;
    }
  }
  // رمية: frag من عددها، والفلاش من عدد المعدّة. الدخان مالوش رمية (بيقع تحت رجل صاحبه) ورسالته smoke
  onToss(p, m, now) {
    const kind = oneOf(m.kind, ['frag', 'flash']), box = kind === 'frag' ? 'frag' : 'tac'; if (!kind || !p.alive || p[box] < 1) return;
    p[box]--; p.air[kind] = now; this.cast({ t: 'toss', id: p.id, kind, hd: heading(m.hd) }, p.id);
  }
  // الرامي بيقول مين كان قريب من الانفجار وعلى كام متر، والضرر وقوة العمى بيتحسبوا هنا. مرة واحدة لكل قنبلة، ومن غير زميل ولا لاعب لسه راجع
  boom(p, m, now) {
    const kind = oneOf(m.kind, ['frag', 'flash']), at = kind && p.air[kind], dt = now - at; if (!at || dt <= AIR[0] || dt >= AIR[1] || !Array.isArray(m.hits)) return; p.air[kind] = 0;
    for (const k of new Map(m.hits.slice(0, MAX).map(h => [h?.target, h])).values()) {
      const q = this.pl(k?.target), d = num(k?.d, 0, 99, 99); if (!q || q === p || !q.alive || now < q.safe || this.mates(p, q)) continue;
      if (kind === 'frag') this.hurt(p, q, blast(d), 'frag', 'body', now, { part: 'chest' }); else this.blind(p, q, dazzle(d), now);
    }
  }
  // الفلاش بيوصل للي اتعمى وللي رماه بس (يعرف إنه جاب نتيجة)
  blind(p, q, power, now) {
    if (!(power > 0) || !allow(q.rate, 'blind', now, BLIND[0], BLIND[1])) return;
    const m = { t: 'flash', id: q.id, from: p.id, power: Math.round(power * 100) / 100, ms: FLASH.ms }; this.to(q.id, m); this.to(p.id, m);
  }
  onHit(p, m, now) {
    const q = this.pl(m.target), w = weaponOf(m.w); if (!q || !w || q === p || !p.alive || !q.alive || now < q.safe || now < q.hidden || this.mates(p, q)) return;
    if (p.gun && p.gun !== w.id) return;                                  // مش السلاح اللي في إيده
    const h = cleanHit(m, w); if (!h) return;
    const g = fireGate(this.last[p.id], w, now); if (g === null) return; this.last[p.id] = g;   // يمنع الضرب الأسرع من السلاح
    this.unsmoke(p, now); const { zone, popped } = helmet(q, h.zone);
    this.hurt(p, q, damage(w, zone, h.dist, h.n), w.id, zone, now, { ...h, popped });
  }
  // طلقة للصوت ونار سلاح الخصم عند الباقيين. اللي ضرب مايرجعلوش صداها.
  onShot(p, m) {
    const w = weaponOf(m.w); if (!w || !p.alive || (p.gun && p.gun !== w.id)) return;
    this.cast({ t: 'shot', id: p.id, w: w.id, hd: heading(m.hd) }, p.id);
  }
  // طلقة عدّت جنب خصم من غير ما تصيبه: الصفير بيتبعت للمستهدف بس
  onNear(p, m) {
    const q = this.pl(m.target), miss = isNum(m.miss) && m.miss >= 0 && m.miss <= .6 ? m.miss : null; if (!q || q === p || !p.alive || !q.alive || miss === null || this.mates(p, q)) return;
    this.to(q.id, { t: 'near', id: p.id, target: q.id, miss: Math.round(miss * 100) / 100, hd: heading(m.hd), side: m.side < 0 ? -1 : 1 });
  }
  // مين شايف مين: كل لاعب بيتبلّغ بعدد الخصوم الشايفينه لما يتغيّر، والدم بيرجع لو صفر 4 ثواني
  reseen(now) {
    if (this.phase !== 'play') return; const L = Object.values(this.players), n = seenCounts(L, now, (a, b) => this.mates(a, b));
    for (const q of L) { const k = n[q.id] || 0; if (k !== q.n) { q.n = k; q.unseenAt = k ? null : now; this.to(q.id, { t: 'seen', id: q.id, n: k }); } }
  }
  unsmoke(p, now) { if (p.hidden > now) { p.hidden = 0; this.cast({ t: 'smoke', id: p.id, ms: 0 }); this.reseen(now); } }
  // x: { part, hd, dist, last, ads, popped } من الضربة. الدرع بياخد الأول. pop في الرسالة: الخوذة طارت بالضربة دي.
  hurt(p, q, dmg, w, zone, now, x = {}) {
    if (dmg <= 0 || this.phase !== 'play') return; const part = x.part || null, hd = x.hd ?? null, dist = x.dist ?? null, { dmg: d, sdmg } = absorb(q, dmg, weaponOf(w)?.shieldK);
    q.lastHurt = now; q.rg = 0; logHit(q, part || (zone === 'head' ? 'head' : zone === 'limb' ? 'legL' : 'chest'), d + sdmg);
    this.cast({ t: 'hp', id: q.id, hp: q.hp, sh: q.sh, from: p.id, dmg: d, sdmg, zone, part, w, hd, dist, ...x.popped && { pop: true } });
    if (!q.hp) this.kill(p, q, w, zone, now, { part, hd, dist, last: x.last, ads: x.ads });
  }
  kill(p, q, w, zone, now, x) {
    q.alive = false; q.deaths++; p.kills++; p.streak = (p.streak || 0) + 1; q.streak = 0; q.back = now + RESPAWN; q.sees = []; q.hidden = 0;
    const revenge = p.nemesis === q.id; if (revenge) p.nemesis = null; q.nemesis = p.id;       // التار: اللي وقّعك يتعلّم
    this.cast({ t: 'kill', from: p.id, to: q.id, w, zone, part: x.part, dist: x.dist, hd: x.hd, left: p.alive ? p.hp : 0, kills: p.kills, streak: p.streak, medals: medals({ w, zone, dist: x.dist, last: x.last, ads: x.ads }, p.streak, revenge), wait: RESPAWN, hits: hitsOf(q) });
    this.reseen(now);
    const teams = this.mode === 'teams', sum = teams ? Object.values(this.players).reduce((s, z) => s + (z.team === p.team ? z.kills : 0), 0) : p.kills; if (sum >= this.goal) this.end();
  }
  begin() {
    if (!this.enough()) return; this.phase = 'play'; this.t0 = Date.now() + 4000; this.t1 = this.t0 + LEN * 1000; this.last = {}; this.goal = goalOf(this.mode, Object.keys(this.players).length);
    for (const p of Object.values(this.players)) { Object.assign(p, { kills: 0, deaths: 0, streak: 0, nemesis: null, sw: null, swT: 0 }); fresh(p, this.t0 + 1000); }
    this.cast({ t: 'start', wait: 4000, len: LEN, mode: this.mode, goal: this.goal, players: this.view() });
  }
  end() { if (this.phase !== 'play') return; this.phase = 'lobby'; for (const p of Object.values(this.players)) { p.ready = false; if (p.want) { p.kit = p.want; p.want = null; } } this.cast({ t: 'end', mode: this.mode, players: this.view() }); }
  tick() {
    const now = Date.now(), dt = Math.min(1000, Math.max(0, now - (this.tt || now))); this.tt = now;
    for (const id in this.conns) if (now - this.seen[id] > 9000) { this.conns[id].close(); this.drop(id); }
    if (this.phase !== 'play') return; if (now > this.t1) return this.end();
    for (const p of Object.values(this.players)) if (!p.alive && now > p.back) { fresh(p, now + SHIELD); this.cast({ t: 'spawn', id: p.id, hp: p.hp, sh: p.sh, shield: SHIELD, team: p.team, kit: p.kit }); }
    this.reseen(now);
    if (now >= this.t0) for (const p of Object.values(this.players)) { const g = regen(p, now, dt); if (g) { p.hp += g; this.cast({ t: 'hp', id: p.id, hp: p.hp, sh: p.sh, heal: true, regen: true }); } }
  }
  // نسخة اللعبة اللي على كل موبايل. القايمة بتتحدّث بالأرقام المطلقة بس، عشان main.js يكمّل زي ما هو.
  apply(m) {
    if (m.t === 'sig') { if (!validSig(m.sig)) return; (this.book[m.of] ||= Object.create(null))[m.by] = m.sig; }
    if (m.t === 'left') { delete this.book[m.id]; delete this.aims[m.id]; for (const k in this.book) delete this.book[k][m.id]; }
    if (m.t === 'sway') { const now = performance.now(); for (const [slot, hd, pt, rl, a, s] of m.l) { const q = this.list?.find(p => p.slot === slot); if (q) this.aims[q.id] = { hd, pt, rl, a, ads: !!(s & 1), reload: !!(s & 2), at: now }; } }
    if (m.players) this.list = m.players.map(p => ({ ...p, sigs: this.book[p.id] ||= Object.create(null) })); if (m.mode) this.mode = m.mode; if (m.cams) this.crew = m.cams;
    const q = this.list?.find(p => p.id === m.id);
    if (q) { if (m.t === 'hp') { q.hp = m.hp; q.sh = m.sh ?? q.sh; if (m.pop) q.helm = false; } else if (m.t === 'gun') q.gun = m.w; else if (m.t === 'kit') q.kit = m.kit; else if (m.t === 'ready') q.ready = m.on; else if (m.t === 'spawn') { q.alive = true; q.hp = m.hp ?? 100; q.sh = m.sh ?? q.sh; q.kit = m.kit; q.helm = m.kit.helmet; q.gun = m.kit.main; } }
    const k = m.t === 'kill' && this.list?.find(p => p.id === m.from); if (k) k.streak = m.streak;
    this.on(m);
  }
  // اتجاه موبايل لاعب تاني دلوقتي { hd, pt, rl, a, ads, reload }، أو null لو وقف من أكتر من نص ثانية
  aim(id) { const a = this.aims[id]; return a && performance.now() - a.at < 600 ? a : null; }
  // بصمة اللاعب: الأولوية لتصويري أنا، وبعدها تصوير أي حد تاني
  sigOf(p) { return p.sigs[this.id] || Object.values(p.sigs)[0] || null; }
}
