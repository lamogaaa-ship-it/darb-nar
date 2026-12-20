// الغرف: موبايل صاحب الغرفة هو الحَكَم. كله بيبعتله، وهو اللي يقرر الدم والقتلات.
import { byId, damage } from './weapons.js';
import { validSig } from './look.js';
import { SMOKE, STOCK, blast } from './gear.js';
const PREFIX = 'darb-nar-v2-', MAX = 4, LEN = 180, GOAL = 10, TEAM_GOAL = 15, RESPAWN = 4000, SHIELD = 2000;
const opts = () => { const q = new URLSearchParams(location.search).get('ps'); if (!q) return { debug: 1 }; const [host, port] = q.split(':'); return { host, port: +port, path: '/', debug: 1, config: { iceServers: [] } }; };

export class Room {
  constructor(on) { this.on = on; this.players = {}; this.conns = {}; this.phase = 'lobby'; this.mode = 'ffa'; this.last = {}; this.seen = {}; }
  host(name) {
    this.code = String(10000 + Math.floor(Math.random() * 90000)); this.isHost = true;
    return new Promise((ok, no) => {
      const p = this.peer = new Peer(PREFIX + this.code, opts());
      p.on('open', () => { this.id = 'host'; this.add('host', name); this.timer = setInterval(() => this.tick(), 250); ok(this.code); });
      p.on('error', e => { if (e.type === 'unavailable-id') { p.destroy(); this.host(name).then(ok, no); } else if (!this.id) no(e); });
      p.on('disconnected', () => { if (!this.closed) p.reconnect(); });
      p.on('connection', c => {
        c.on('data', m => this.fromClient(c, m)); c.on('close', () => this.drop(c.pid)); c.on('error', () => this.drop(c.pid));
      });
    });
  }
  join(code, name) {
    this.code = code; this.isHost = false;
    return new Promise((ok, no) => {
      const t = setTimeout(() => no(new Error('timeout')), 15000), fail = e => { clearTimeout(t); no(e); };
      const p = this.peer = new Peer(opts());
      p.on('error', e => this.id ? null : fail(e));
      p.on('open', () => {
        const c = this.up = p.connect(PREFIX + code, { reliable: true });
        c.on('open', () => c.send({ t: 'hello', name }));
        c.on('data', m => { if (m.t === 'welcome') { this.id = m.id; clearTimeout(t); this.beat = setInterval(() => this.send({ t: 'ping' }), 2000); ok(code); } else if (m.t === 'full') fail(new Error(m.why)); else this.apply(m); });
        c.on('close', () => { if (!this.closed) this.on({ t: 'lost' }); });
      });
    });
  }
  send(m) { if (this.isHost) this.handle(this.id, m); else if (this.up?.open) this.up.send(m); }
  close() { this.closed = true; clearInterval(this.timer); clearInterval(this.beat); try { this.peer?.destroy(); } catch { } }

  // ---- الحَكَم ----
  add(id, name) { this.players[id] = { id, name: String(name || 'لاعب').slice(0, 14), hp: 100, kills: 0, deaths: 0, alive: true, med: 1, sigs: {}, team: 0, ...STOCK.duel }; const n = t => Object.values(this.players).filter(p => p.id !== id && p.team === t).length; this.players[id].team = n(1) < n(0) ? 1 : 0; this.lobby(); }
  // في الفرق لازم الناحيتين فيهم ناس
  ready() { const L = Object.values(this.players); return L.length > 1 && (this.mode !== 'teams' || new Set(L.map(p => p.team)).size === 2); }
  mates(p, q) { return this.mode === 'teams' && p.team === q.team; }
  drop(id) { if (!id || !this.players[id]) return; delete this.players[id]; delete this.conns[id]; for (const p of Object.values(this.players)) delete p.sigs[id]; this.cast({ t: 'left', id }); this.lobby(); if (this.phase === 'play' && !this.ready()) this.end(); }
  fromClient(c, m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') {
      if (c.pid) return;
      const why = Object.keys(this.players).length >= MAX ? 'full' : this.phase === 'play' ? 'playing' : null; if (why) { c.send({ t: 'full', why }); return; }
      c.pid = 'p' + Math.random().toString(36).slice(2, 8); this.conns[c.pid] = c; this.seen[c.pid] = Date.now(); c.send({ t: 'welcome', id: c.pid }); this.add(c.pid, m.name); return;
    }
    if (c.pid) { this.seen[c.pid] = Date.now(); this.handle(c.pid, m); }
  }
  cast(m) { for (const c of Object.values(this.conns)) if (c.open) c.send(m); this.apply(m); }
  lobby() { this.cast({ t: 'lobby', phase: this.phase, mode: this.mode, players: this.view() }); }
  view() { return Object.values(this.players).map(({ id, name, hp, kills, deaths, alive, sigs, team }) => ({ id, name, hp, kills, deaths, alive, sigs, team })); }
  handle(id, m) {
    const p = this.players[id], now = Date.now(); if (!p) return;
    if (m.t === 'sig' && this.players[m.target] && m.target !== id && validSig(m.sig)) { this.players[m.target].sigs[id] = m.sig; this.lobby(); }
    if (m.t === 'mode' && id === 'host' && this.phase !== 'play') { this.mode = m.mode === 'teams' ? 'teams' : 'ffa'; this.lobby(); }
    if (m.t === 'team' && this.phase !== 'play') { const q = this.players[id === 'host' ? m.target : id]; if (q) { q.team = 1 - q.team; this.lobby(); } }
    if (m.t === 'start' && id === 'host' && this.phase !== 'play') this.begin();
    if (this.phase !== 'play' || now < this.t0) return;
    if (m.t === 'heal' && p.alive && p.med > 0 && p.hp < 100) { p.med--; p.hp = Math.min(100, p.hp + 50); this.cast({ t: 'hp', id, hp: p.hp, heal: true }); }
    if (m.t === 'nade' && p.alive && p.frag > 0) { p.frag--; p.tossed = now; this.cast({ t: 'nade', id }); }
    if (m.t === 'smoke' && p.alive && p.smoke > 0) { p.smoke--; p.hidden = now + SMOKE.ms; this.cast({ t: 'smoke', id, ms: SMOKE.ms }); }
    if (m.t === 'unsmoke') this.unsmoke(p, now);
    // الرامي بيقول مين كان قريب من الانفجار، والضرر بيتحسب هنا. مرة واحدة لكل قنبلة.
    if (m.t === 'boom' && p.tossed && now - p.tossed > 600 && now - p.tossed < 5000 && Array.isArray(m.hits)) { p.tossed = 0; for (const k of new Map(m.hits.slice(0, MAX).map(h => [h?.target, h])).values()) { const q = this.players[k?.target]; if (q && q !== p && q.alive && now >= q.safe && !this.mates(p, q)) this.hurt(p, q, blast(Math.max(0, Number.isFinite(k.d) ? k.d : 99)), 'frag', 'body', now); } }
    if (m.t === 'hit') {
      const q = this.players[m.target], w = byId[m.w]; if (!q || !w || q === p || !p.alive || !q.alive || now < q.safe || now < q.hidden || this.mates(p, q)) return;
      const gap = 60000 / w.rpm; this.last[id] = Math.max(this.last[id] || 0, now - gap * 4); if (this.last[id] > now) return; this.last[id] += gap * .9; this.unsmoke(p, now); // يمنع الضرب الأسرع من السلاح
      this.hurt(p, q, damage(w, m.zone, Math.max(0, +m.dist || 0), Math.max(1, m.n | 0)), w.id, m.zone, now);
    }
  }
  unsmoke(p, now) { if (p.hidden > now) { p.hidden = 0; this.cast({ t: 'smoke', id: p.id, ms: 0 }); } }
  hurt(p, q, dmg, w, zone, now) {
      if (dmg <= 0 || this.phase !== 'play') return; q.hp = Math.max(0, q.hp - dmg);
      this.cast({ t: 'hp', id: q.id, hp: q.hp, from: p.id, dmg, zone, w });
      if (!q.hp) { q.alive = false; q.deaths++; p.kills++; q.back = now + RESPAWN; this.cast({ t: 'kill', from: p.id, to: q.id, w, zone, kills: p.kills, wait: RESPAWN }); const teams = this.mode === 'teams', sum = teams ? Object.values(this.players).reduce((s, z) => s + (z.team === p.team ? z.kills : 0), 0) : p.kills; if (sum >= (teams ? TEAM_GOAL : GOAL)) this.end(); }
  }
  begin() {
    if (!this.ready()) return; this.phase = 'play'; this.t0 = Date.now() + 4000; this.t1 = this.t0 + LEN * 1000; this.last = {};
    for (const p of Object.values(this.players)) Object.assign(p, { hp: 100, kills: 0, deaths: 0, alive: true, med: 1, hidden: 0, tossed: 0, ...STOCK.duel, safe: this.t0 + 1000 });
    this.cast({ t: 'start', wait: 4000, len: LEN, mode: this.mode, goal: this.mode === 'teams' ? TEAM_GOAL : GOAL, players: this.view() });
  }
  end() { if (this.phase !== 'play') return; this.phase = 'lobby'; this.cast({ t: 'end', mode: this.mode, players: this.view() }); }
  tick() {
    const now = Date.now(); for (const id in this.conns) if (now - this.seen[id] > 9000) { this.conns[id].close(); this.drop(id); }
    if (this.phase !== 'play') return; if (now > this.t1) return this.end();
    for (const p of Object.values(this.players)) if (!p.alive && now > p.back) { Object.assign(p, { alive: true, hp: 100, med: 1, hidden: 0, ...STOCK.duel, safe: now + SHIELD }); this.cast({ t: 'spawn', id: p.id, shield: SHIELD }); }
  }
  // نسخة اللعبة اللي على كل موبايل
  apply(m) { if (m.players) this.list = m.players; if (m.mode) this.mode = m.mode; this.on(m); }
  // بصمة اللاعب: الأولوية لتصويري أنا، وبعدها تصوير أي حد تاني
  sigOf(p) { return p.sigs[this.id] || Object.values(p.sigs)[0] || null; }
}
