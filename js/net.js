// الغرف: موبايل صاحب الغرفة هو الحَكَم. كله بيبعتله، وهو اللي يقرر الدم والقتلات.
// القواعد نفسها (حدود الأرقام، معدّل الضرب، الدرع، الميداليات) في js/rules/، وهنا الشبكة والحالة.
import { damage } from './weapons.js';
import { validSig } from './look.js';
import { SMOKE, STOCK, blast } from './gear.js';
import { PROTO, VERSION_WHY, helloOk } from './rules/proto.js';
import { allow, heading, isNum, num, sane, text } from './rules/limits.js';
import { FLOOD, LIMITS, RESPAWN_MS, SAFE_MS, absorb, cleanHit, cleanSees, fireGate, fresh, hitsOf, hostLimit, logHit, medals, regen, seenCounts, weaponOf } from './rules/referee.js';
export { PROTO };
const PREFIX = 'darb-nar-v2-', MAX = 4, LEN = 180, GOAL = 10, TEAM_GOAL = 15, RESPAWN = RESPAWN_MS, SHIELD = SAFE_MS, HELLO_MS = 5000;
const opts = () => { const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('ps'); if (!q) return { debug: 1 }; const [host, port] = q.split(':'); return { host, port: +port, path: '/', debug: 1, config: { iceServers: [] } }; };
const GUN_HOST = [12, 1000];   // العميل بيجمّع gun على 4/ث، وبيبعت واحدة زيادة قبل أول ضربة
const quiet = fn => { try { return fn(); } catch { } };

export class Room {
  constructor(on) { this.on = on; this.players = {}; this.conns = {}; this.phase = 'lobby'; this.mode = 'ffa'; this.last = {}; this.seen = {}; this.out = {}; this.pend = {}; this.pt = {}; this.waits = new Set(); this.gunSent = null; }
  host(name) {
    this.code = String(10000 + Math.floor(Math.random() * 90000)); this.isHost = true;
    return new Promise((ok, no) => {
      const p = this.peer = new Peer(PREFIX + this.code, opts());
      p.on('open', () => { this.id = 'host'; this.add('host', name); this.timer = setInterval(() => this.tick(), 250); ok(this.code); });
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
      const t = this.jt = setTimeout(() => no(new Error('timeout')), 15000), fail = e => { clearTimeout(t); no(e); };
      const p = this.peer = new Peer(opts());
      p.on('error', e => this.id ? null : fail(e));
      p.on('open', () => {
        const c = this.up = p.connect(PREFIX + code, { reliable: true });
        c.on('open', () => c.send({ t: 'hello', name, v: PROTO }));
        c.on('data', m => {
          if (!m || typeof m !== 'object') return;
          if (m.t === 'welcome') {
            if (m.v !== PROTO) { quiet(() => c.close()); return fail(new Error(VERSION_WHY)); }   // صاحب الغرفة على نسخة تانية (0.4 ماكانتش بتبعت v)
            this.id = m.id; clearTimeout(t); this.beat = setInterval(() => this.send({ t: 'ping' }), 2000); ok(code);
          } else if (m.t === 'full') fail(new Error(text(m.why, 12) || 'full')); else if (this.id) this.apply(m);
        });
        c.on('close', () => { if (!this.closed && this.id) this.on({ t: 'lost' }); });   // قبل الـwelcome (رفض: النسخة أو مليانة) الرفض هو الرسالة، مش «lost»
      });
    });
  }
  // الحدود دي بيلتزم بيها العميل نفسه عشان مايبعتش أكتر من العقد. see وgun بيتأجّلوا لآخر قيمة، والباقي بيتسيب.
  send(m) {
    const t = m?.t, lim = LIMITS[t];
    // الحَكَم لازم يعرف السلاح قبل أول ضربة بيه، حتى لو gun اتأجّلت: بنبعته الأول من غير حد
    if ((t === 'hit' || t === 'shot') && typeof m.w === 'string' && m.w !== this.gunSent) this.raw({ t: 'gun', w: m.w });
    if (lim && !allow(this.out, t, Date.now(), lim[0], lim[1])) { if (t === 'see' || t === 'gun') this.defer(m); return; }
    this.raw(m);
  }
  raw(m) { if (m.t === 'gun') this.gunSent = m.w; if (this.isHost) this.handle(this.id, m); else if (this.up?.open) this.up.send(m); }
  defer(m) {
    this.pend[m.t] = m; if (this.pt[m.t]) return;
    this.pt[m.t] = setTimeout(() => { this.pt[m.t] = 0; const x = this.pend[m.t]; this.pend[m.t] = null; if (x && !this.closed && !(x.t === 'gun' && x.w === this.gunSent)) this.send(x); }, 520);
  }
  close() { this.closed = true; clearInterval(this.timer); clearInterval(this.beat); clearTimeout(this.jt); for (const k in this.pt) clearTimeout(this.pt[k]); for (const w of this.waits) clearTimeout(w); this.waits.clear(); try { this.peer?.destroy(); } catch { } }

  // ---- الحَكَم ----
  // لاعب بالمعرّف ده، من غير ما '__proto__' أو 'constructor' يعدّوا
  pl(id) { return typeof id === 'string' && Object.hasOwn(this.players, id) ? this.players[id] : null; }
  add(id, name) { this.players[id] = { id, name: text(name, 14) || 'لاعب', hp: 100, sh: 50, kills: 0, deaths: 0, streak: 0, alive: true, med: 1, sigs: {}, team: 0, gun: null, rate: {}, sees: [], n: 0, log: [], ...STOCK.duel }; const n = t => Object.values(this.players).filter(p => p.id !== id && p.team === t).length; this.players[id].team = n(1) < n(0) ? 1 : 0; this.lobby(); }
  // في الفرق لازم الناحيتين فيهم ناس
  ready() { const L = Object.values(this.players); return L.length > 1 && (this.mode !== 'teams' || new Set(L.map(p => p.team)).size === 2); }
  mates(p, q) { return this.mode === 'teams' && p.team === q.team; }
  drop(id) { if (!id || !this.players[id]) return; delete this.players[id]; delete this.conns[id]; delete this.last[id]; delete this.seen[id]; for (const p of Object.values(this.players)) delete p.sigs[id]; this.cast({ t: 'left', id }); this.lobby(); if (this.phase === 'play' && !this.ready()) this.end(); else this.reseen(Date.now()); }
  // بيرفض بكلمة واضحة وبيقفل الوصلة، ومابيدخّلش حد في الغرفة
  refuse(c, why) { quiet(() => c.send({ t: 'full', why, v: PROTO })); const t = setTimeout(() => quiet(() => c.close()), 400); t.unref?.(); }
  fromClient(c, m) {
    if (!sane(m)) return;
    if (m.t === 'hello') {
      if (c.pid) return;
      if (!helloOk(m)) return this.refuse(c, VERSION_WHY);
      const why = Object.keys(this.players).length >= MAX ? 'full' : this.phase === 'play' ? 'playing' : null; if (why) return this.refuse(c, why);
      c.pid = 'p' + Math.random().toString(36).slice(2, 8); this.conns[c.pid] = c; this.seen[c.pid] = Date.now(); c.send({ t: 'welcome', id: c.pid, v: PROTO }); this.add(c.pid, m.name); return;
    }
    if (c.pid) { this.seen[c.pid] = Date.now(); this.handle(c.pid, m); }
  }
  // except: معرّف اللي ماينفعش يرجعله حاجته (اللي عملها). 'host' يعني الحَكَم نفسه ماياخدهاش.
  cast(m, except) { for (const [id, c] of Object.entries(this.conns)) if (id !== except && c.open) c.send(m); if (except !== 'host') this.apply(m); }
  to(id, m) { if (id === 'host') this.apply(m); else if (this.conns[id]?.open) this.conns[id].send(m); }
  lobby() { this.cast({ t: 'lobby', phase: this.phase, mode: this.mode, players: this.view() }); }
  view() { return Object.values(this.players).map(({ id, name, hp, sh, kills, deaths, alive, sigs, team, gun }) => ({ id, name, hp, sh, kills, deaths, alive, team, gun, sigs })); }
  handle(id, m) {
    const p = this.players[id], now = Date.now(); if (!p || !sane(m)) return;
    const t = m.t; if (!allow(p.rate, '*', now, FLOOD[0], FLOOD[1])) return;                  // أي حد بيغرق الرسايل بيتتجاهل
    const lim = t === 'gun' ? GUN_HOST : LIMITS[t] && hostLimit(LIMITS[t]); if (lim && !allow(p.rate, t, now, lim[0], lim[1])) return;
    if (t === 'sig') { const q = this.pl(m.target); if (q && q !== p && validSig(m.sig)) { q.sigs[id] = m.sig; this.lobby(); } return; }
    if (t === 'mode') { if (id === 'host' && this.phase !== 'play') { this.mode = m.mode === 'teams' ? 'teams' : 'ffa'; this.lobby(); } return; }
    if (t === 'team') { if (this.phase !== 'play') { const q = id === 'host' ? this.pl(m.target) : p; if (q) { q.team = 1 - q.team; this.lobby(); } } return; }
    if (t === 'start') { if (id === 'host' && this.phase !== 'play') this.begin(); return; }
    // السلاح اللي في إيده: الحَكَم بيرفض ضربة بسلاح غير اللي قاله
    if (t === 'gun') { const w = weaponOf(m.w); if (w) { p.gun = w.id; this.cast({ t: 'gun', id, w: w.id }, id); } return; }
    if (this.phase !== 'play' || now < this.t0) return;
    switch (t) {
      case 'heal': if (p.alive && p.med > 0 && p.hp < 100) { p.med--; p.hp = Math.min(100, p.hp + 50); p.rg = 0; this.cast({ t: 'hp', id, hp: p.hp, sh: p.sh, heal: true }); } return;
      case 'nade': if (p.alive && p.frag > 0) { p.frag--; p.tossed = now; this.cast({ t: 'nade', id }); } return;
      case 'smoke': if (p.alive && p.smoke > 0) { p.smoke--; p.hidden = now + SMOKE.ms; this.cast({ t: 'smoke', id, ms: SMOKE.ms }); this.reseen(now); } return;
      case 'unsmoke': this.unsmoke(p, now); return;
      case 'boom': return this.boom(p, m, now);
      case 'hit': return this.onHit(p, m, now);
      case 'shot': return this.onShot(p, m);
      case 'near': return this.onNear(p, m);
      case 'see': p.sees = cleanSees(m.ids, p, k => !!this.pl(k)); this.reseen(now); return;
      // موجة 3: toss/flash وsway وrevive والسلاسل بتتضاف هنا. لحد ما تتعمل الرسايل دي بتتتجاهل صراحة.
      case 'toss': case 'sway': case 'revive': return;
    }
  }
  // الرامي بيقول مين كان قريب من الانفجار، والضرر بيتحسب هنا. مرة واحدة لكل قنبلة.
  boom(p, m, now) {
    if (!p.tossed || now - p.tossed <= 600 || now - p.tossed >= 5000 || !Array.isArray(m.hits)) return; p.tossed = 0;
    for (const k of new Map(m.hits.slice(0, MAX).map(h => [h?.target, h])).values()) { const q = this.pl(k?.target); if (q && q !== p && q.alive && now >= q.safe && !this.mates(p, q)) this.hurt(p, q, blast(num(k.d, 0, 99, 99)), 'frag', 'body', now, { part: 'chest' }); }
  }
  onHit(p, m, now) {
    const q = this.pl(m.target), w = weaponOf(m.w); if (!q || !w || q === p || !p.alive || !q.alive || now < q.safe || now < q.hidden || this.mates(p, q)) return;
    if (p.gun && p.gun !== w.id) return;                                  // مش السلاح اللي في إيده
    const h = cleanHit(m, w); if (!h) return;
    const g = fireGate(this.last[p.id], w, now); if (g === null) return; this.last[p.id] = g;   // يمنع الضرب الأسرع من السلاح
    this.unsmoke(p, now);
    this.hurt(p, q, damage(w, h.zone, h.dist, h.n), w.id, h.zone, now, h);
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
  // x: { part, hd, dist, last, ads } من الضربة. الدرع بياخد الأول.
  hurt(p, q, dmg, w, zone, now, x = {}) {
    if (dmg <= 0 || this.phase !== 'play') return; const part = x.part || null, hd = x.hd ?? null, dist = x.dist ?? null, { dmg: d, sdmg } = absorb(q, dmg, weaponOf(w)?.shieldK);
    q.lastHurt = now; q.rg = 0; logHit(q, part || (zone === 'head' ? 'head' : zone === 'limb' ? 'legL' : 'chest'), d + sdmg);
    this.cast({ t: 'hp', id: q.id, hp: q.hp, sh: q.sh, from: p.id, dmg: d, sdmg, zone, part, w, hd, dist });
    if (!q.hp) this.kill(p, q, w, zone, now, { part, hd, dist, last: x.last, ads: x.ads });
  }
  kill(p, q, w, zone, now, x) {
    q.alive = false; q.deaths++; p.kills++; p.streak = (p.streak || 0) + 1; q.streak = 0; q.back = now + RESPAWN; q.sees = []; q.hidden = 0;
    const revenge = p.nemesis === q.id; if (revenge) p.nemesis = null; q.nemesis = p.id;       // التار: اللي وقّعك يتعلّم
    this.cast({ t: 'kill', from: p.id, to: q.id, w, zone, part: x.part, dist: x.dist, hd: x.hd, left: p.alive ? p.hp : 0, kills: p.kills, streak: p.streak, medals: medals({ w, zone, dist: x.dist, last: x.last, ads: x.ads }, p.streak, revenge), wait: RESPAWN, hits: hitsOf(q) });
    this.reseen(now);
    const teams = this.mode === 'teams', sum = teams ? Object.values(this.players).reduce((s, z) => s + (z.team === p.team ? z.kills : 0), 0) : p.kills; if (sum >= (teams ? TEAM_GOAL : GOAL)) this.end();
  }
  begin() {
    if (!this.ready()) return; this.phase = 'play'; this.t0 = Date.now() + 4000; this.t1 = this.t0 + LEN * 1000; this.last = {};
    for (const p of Object.values(this.players)) { Object.assign(p, { kills: 0, deaths: 0, streak: 0, nemesis: null, ...STOCK.duel }); fresh(p, this.t0 + 1000); }
    this.cast({ t: 'start', wait: 4000, len: LEN, mode: this.mode, goal: this.mode === 'teams' ? TEAM_GOAL : GOAL, players: this.view() });
  }
  end() { if (this.phase !== 'play') return; this.phase = 'lobby'; this.cast({ t: 'end', mode: this.mode, players: this.view() }); }
  tick() {
    const now = Date.now(), dt = Math.min(1000, Math.max(0, now - (this.tt || now))); this.tt = now;
    for (const id in this.conns) if (now - this.seen[id] > 9000) { this.conns[id].close(); this.drop(id); }
    if (this.phase !== 'play') return; if (now > this.t1) return this.end();
    for (const p of Object.values(this.players)) if (!p.alive && now > p.back) { Object.assign(p, STOCK.duel); fresh(p, now + SHIELD); this.cast({ t: 'spawn', id: p.id, hp: p.hp, sh: p.sh, shield: SHIELD, team: p.team }); }
    this.reseen(now);
    if (now >= this.t0) for (const p of Object.values(this.players)) { const g = regen(p, now, dt); if (g) { p.hp += g; this.cast({ t: 'hp', id: p.id, hp: p.hp, sh: p.sh, heal: true, regen: true }); } }
  }
  // نسخة اللعبة اللي على كل موبايل. القايمة بتتحدّث بالأرقام المطلقة بس، عشان main.js يكمّل زي ما هو.
  apply(m) {
    if (m.players) this.list = m.players; if (m.mode) this.mode = m.mode;
    const q = this.list?.find(p => p.id === m.id);
    if (q) { if (m.t === 'hp') { q.hp = m.hp; q.sh = m.sh ?? q.sh; } else if (m.t === 'gun') q.gun = m.w; else if (m.t === 'spawn') { q.alive = true; q.hp = m.hp ?? 100; q.sh = m.sh ?? q.sh; } }
    const k = m.t === 'kill' && this.list?.find(p => p.id === m.from); if (k) k.streak = m.streak;
    this.on(m);
  }
  // بصمة اللاعب: الأولوية لتصويري أنا، وبعدها تصوير أي حد تاني
  sigOf(p) { return p.sigs[this.id] || Object.values(p.sigs)[0] || null; }
}
