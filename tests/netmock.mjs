// Peer وهمي في نفس العملية، لاختبارات الشبكة من غير متصفح (fuzz.mjs وchaos.mjs). نفس الواجهة اللي net.js بيستخدمها:
// on / connect / destroy / reconnect، والوصلة: send / close / open / on('data'|'open'|'close'|'error').
// net: ظروف الشبكة: delay [min, max] مللي، loss نسبة الفقد، rnd دالة عشوائية. dead = true: مفيش حاجة بتعدّي.
// الرسايل بتتنسخ (structuredClone) زي ما PeerJS بيعمل، فمفيش مرجع مشترك بين الحَكَم واللاعب.
import { unpack } from '../js/rules/pulse.js';

// model 'reliable' (الافتراضي): قناة WebRTC موثوقة ومترتبة: الفقد بيتحوّل تأخير (إعادة إرسال) والرسايل بتوصل بالترتيب، وأي رسالة واقفة بتوقّف اللي وراها.
// model 'hard': الرسالة بتضيع فعلًا. ده أسوأ من اللي بيحصل في قناة موثوقة، بنستخدمه في المصافحة وفي «أسوأ حالة» بس.
export const net = { delay: [1, 1], loss: 0, model: 'reliable', rnd: Math.random, dead: false, sent: 0, lost: 0, retx: 0, seed: 7, conns: 0, keep: [] };   // keep: أنواع رسايل ماتضيعش في model hard (حالات مرة واحدة على قناة موثوقة، لو ضاعت مفيش بروتوكول بيكشفها)
// ضياع model 'hard': قرار كل رسالة (جوه النبضة) من بذرة net.seed ونوع الرسالة وترتيبها في اتجاه الوصلة. مش من rnd المشترك، فمايتأثرش بتوقيت النبضات ولا بحمل الجهاز: نفس البذرة = نفس الرسايل بتضيع
const h32 = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
export const reg = new Map();
const pace = () => net.delay[0] + (net.delay[1] - net.delay[0]) * net.rnd();
class Ev { on(e, f) { (this.h ||= {})[e] = f; return this; } emit(e, ...a) { this.h?.[e]?.(...a); } }
export class Conn extends Ev {
  constructor() { super(); this.open = false; this.log = []; this.lbl = ''; }
  send(m) {
    const o = this.other; if (!this.open || !o || this.dead || o.dead) return; this.log.push(...unpack(m, 'up'));
    net.sent++; if (net.dead) { net.lost++; return; }
    if (net.loss && net.model === 'hard') { const wrap = m?.t === 'pulse' || m?.t === 'up' ? m.t : null, all = wrap ? unpack(m, wrap) : [m], seq = this.seq ||= {}, keep = all.filter(x => { const k = x?.t ?? '?'; if (net.keep.includes(k)) return true; const n = seq[k] = (seq[k] || 0) + 1; return h32(`${net.seed}|${this.lbl}|${k}|${n}`) >= net.loss; }); net.lost += all.length - keep.length; if (!keep.length) return; if (keep.length !== all.length) m = wrap ? { ...m, m: keep } : m; }
    let d = pace(); if (net.loss && net.model === 'reliable') for (let k = 0, rto = Math.max(200, 2 * d); k < 6 && net.rnd() < net.loss; k++) { d += rto; net.retx++; }   // كل إعادة إرسال بتكلّف RTO: ضعف التأخير وعلى الأقل 200ms
    const at = this.due = Math.max(this.due || 0, Date.now() + d), c = structuredClone(m);   // ترتيب: الرسالة مابتسبقش اللي قبلها
    setTimeout(() => { if (!net.dead && !o.dead && o.open) o.emit('data', c); }, Math.max(0, at - Date.now()));
  }
  close() { if (!this.open) return; this.open = false; const o = this.other; setTimeout(() => { this.emit('close'); if (o?.open) { o.open = false; o.emit('close'); } }, 1); }
}
// net.servers: { 'اسم-السيرفر': 'down' (error network)، 'hang' (ولا open ولا error)، أو رقم = open بعد كده مللي }. الافتراضي (من غير host في الخيارات) اسمه 'default'.
// net.expire: كام مللي لحد ما connect لغرفة مش موجودة يرجّع peer-unavailable (PeerJS الحقيقي حوالي 5 ثواني)
net.servers = {}; net.expire = 1;
const rk = p => p.key + '|' + p.id;
export class Peer extends Ev {
  constructor(id, o) {
    super(); if (id && typeof id === 'object') { o = id; id = undefined; }   // new Peer(options) زي PeerJS الحقيقي
    this.id = id; this.key = o?.host || 'default'; this.opts = o; const st = net.servers[this.key];
    if (id && st !== 'down' && st !== 'hang') reg.set(rk(this), this);
    if (st === 'down') setTimeout(() => this.emit('error', { type: 'network' }), 1);
    else if (st !== 'hang') setTimeout(() => this.emit('open'), typeof st === 'number' ? st : 1);
  }
  connect(id) {
    const a = new Conn(), b = new Conn(); a.other = b; b.other = a; const n = ++net.conns; a.lbl = n + '>'; b.lbl = n + '<';
    setTimeout(() => { const h = reg.get(this.key + '|' + id); if (!h || net.dead) return setTimeout(() => this.emit('error', { type: 'peer-unavailable' }), net.expire); b.open = a.open = true; h.emit('connection', b); a.emit('open'); }, 1); return a;
  }
  destroy() { if (reg.get(rk(this)) === this) reg.delete(rk(this)); } reconnect() { }
}
export const unreg = p => reg.delete(rk(p)), rereg = p => reg.set(rk(p), p);
export const install = () => { globalThis.Peer = Peer; };
// عميل خام: بيبعت اللي عايزه ويسجّل اللي جاله
export function raw(code, hello) {
  const p = new Peer(), got = [], c = p.connect('darb-nar-v2-' + code); c.on('open', () => hello && c.send(hello)); c.on('data', m => got.push(...unpack(m))); c.on('close', () => { c.closed = true; }); return { c, got, p };
}
// ساعة: k تسريع (k=5: ثانية حقيقية = 5 ثواني للكود والمؤقّتات)، وskip بتقدّم الوقت فجأة. الاتنين بيمسّوا Date.now وsetTimeout وsetInterval مع بعض.
export const clock = (k = 1) => {
  const rs = globalThis.setTimeout, ri = globalThis.setInterval, rn = Date.now.bind(Date), t0 = rn(); let off = 0;
  if (k !== 1) { globalThis.setTimeout = (f, ms = 0, ...a) => rs(f, ms / k, ...a); globalThis.setInterval = (f, ms = 0, ...a) => ri(f, ms / k, ...a); }
  Date.now = () => t0 + (rn() - t0) * k + off;
  return { real: rn, skip: ms => { off += ms; }, get off() { return off; }, k };
};
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const until = async (f, ms = 3000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) return false; await wait(5); } return true; };
// عشوائي بذرته ثابتة (mulberry32)
export const seeded = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
