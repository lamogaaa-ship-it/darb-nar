// الغرف: موبايل صاحب الغرفة هو الحَكَم. كله بيبعتله، وهو اللي يقرر الدم والقتلات.
// القواعد نفسها (حدود الأرقام، معدّل الضرب، الدرع، الميداليات) في js/rules/، وهنا الشبكة والحالة.
import { damage } from './weapons.js';
import { load as flagsLoad, hostAllowed } from './flags.js';
import { validSig } from './look.js';
import { EYE2 } from './eye/flags.js';
import { DROPS, FLASH, SMOKE, VESTS, blast, dazzle } from './gear.js';
import { PROTO, VERSION_WHY, helloOk, protoOf } from './rules/proto.js';
import { PAL, alike, validPal } from './eye/pal.js';
import { allow, flag, heading, int, isNum, nameOf, num, oneOf, sane, text } from './rules/limits.js';
import { DEF_KIT, cleanKit, owns, stocked } from './rules/kit.js';
import { Box, FULL_PIPE, PULSE, unpack } from './rules/pulse.js';
import { AWAY_PLAY, BACK_SAFE, BUSY_EACH, BUSY_MS, HOLD_LOBBY, HOLD_SUM, HOST_SLEEP, HOST_WAIT, KEEP_SIG, LINK, MAX_WAIT, MUTE, PER_PEER, RESOCK, SEAT_EACH, SEAT_MAX, SEAT_MS, SLEPT, TRY, TRY_MAX, WAIT_ALL, WAKE_MIN, WAKE_WAIT, WHY, answered, backGrant, evict, failLine, gapOf, isKey, keyOk, linked, newKey, pathOf, tooLong } from './rules/link.js';
import { BEAM, KEEP, LOCK_MS, askOf, cleanLock, cleanSaw, litOf, median, onceOnly, pick, tally } from './rules/light.js';
import { cleanMark, cleanOpen } from './rules/slots.js';
import { heardOk, welcomeOk } from './rules/guest.js';
import { ICE, OPEN_MS, SERVERS, iceMs, iceSource, isDown, listOf, orderOf, peerOpts, unreachable } from './rules/servers.js';
import { LOCKED, PLACES, RAID, REVIVE, RULES, SCOUT_MS, SCOUT_STEP, STREAKS, Known, autoWarm, cleanRules, countHit, deny, newStats, placeOf, radar, reviveStep, statsOf, teamWait, warmIn, warmOf } from './rules/extras.js';
import { AIR, ARMS, BLIND, FLOOD, LATEST, LIMITS, MAX, MAX_CAMS, MAX_TEAM, NADES, RESPAWN_MS, SAFE_MS, UPS, absorb, cleanHit, cleanSees, cleanSway, fireGate, fresh, goalOf, helmet, hitsOf, hostLimit, logHit, look, medals, regen, seenCounts, spotOf, spotted, weaponOf } from './rules/referee.js';
export { PROTO, Known, warmIn };   // Known وwarmIn لـmain.js (الإحماء عند اللاعب): من هنا عشان قايمة التحميل الأول ماتتغيّرش
// PROTO 7 (هـ4 وهـ8، js/rules/two.js): الشهادة والحكم من الطرفين وألوان الضيف، ورا EYE2.sense أو EYE2.two (نسخة /next/). مقفول = 6 بالحرف، ومفيش رسالة ولا حقل زيادة
// two.js بيتحمّل بـimport() ورا المفتاح بس (مراجعة Fable بند 7): الرابط الأساسي والمفاتيح مقفولة مابينزّلوش ملف زيادة. host() وjoin() بيستنوه، وأي كود بيستعمله بيسأل T2 الأول
// twoOff: two.js ماتحمّلش في الجلسة دي = net7 مقفول والسلك PROTO 6 بالحرف (زي الرابط الأساسي)، مش 7 من غير قواعد يترفض بـ«حدّث» مضللة. host()/join() الجاية بتحاول تاني
let T2 = null, T2p = null, twoOff = false, twoImp = () => import('./rules/two.js');
const want7 = () => !!(EYE2.sense || EYE2.two), net7 = () => !twoOff && want7();
export const loadTwo = () => T2 ? Promise.resolve(T2) : T2p ||= twoImp().then(m => T2 = m, e => { T2p = null; throw e; });   // فشل مرة مايتحفظش: المرة الجاية تحاول تاني
let WIDE = null;   // WHO.wide (who.js): سماح العين لألوان جاية من موبايل تاني. بيتحمّل مع two.js (على /next/ العين محمّلاه أصلًا)
const tryTwo = () => { twoOff = false; return Promise.all([loadTwo(), import('./eye/who.js').then(m => { WIDE = m.WHO.wide; })]).catch(() => { twoOff = true; return null; }); };
export const twoFailed = () => twoOff && want7();   // main.js: «حدّثوا الصفحة» بدل «رابطين مختلفين» لما two.js ماتحمّلش
export const twoTest = f => { twoImp = f || (() => import('./rules/two.js')); T2 = null; T2p = null; twoOff = false; };   // للاختبار بس: import بيفشل
const two7 = () => net7() && T2;
export const proto = () => protoOf(net7());   // رقم النسخة دلوقتي: main.js يقارن بيه رسالة «حدّث»
const pnow = () => typeof performance !== 'undefined' ? performance.now() : Date.now();
const r1 = v => Math.round(v * 10) / 10;
// sig.pal و ألوان الضيف: validPal (pal.js)، وtx (هـ10) بيتشال لو شكله غلط
const txRow = r => Array.isArray(r) && r.length === 4 && r.every(v => isNum(v) && Math.abs(v) <= 10);
const cleanTx = (tx, n) => tx && typeof tx === 'object' && !Array.isArray(tx) && tx.v === 1 && txRow(tx.a) && Array.isArray(tx.c) && tx.c.length === n && n <= 5 && tx.c.every(r => r === null || txRow(r)) ? tx : undefined;   // هـ10: شكل tex.js texPal/validTex { v: 1, a: [4]، c: [4 أو null لكل لون من all] }
// المفاتيح المسموحة بس، وكل رقم مقرّب لـ3 علامات، والحجم كله لحد GUEST.size حرف (مفيش حقل زيادة يركب على ألوان الضيف أو البصمة)
const PAL_KEYS = ['v', 'all', 'up', 'low', 'rgb', 'n', 'k'], devOk = d => Number.isInteger(d) && d >= 0 && d <= 2 ** 31,   // dev = floor(random × 2^30) (who.js DEV): عدد صحيح برّه r3
  wOk = a => a.every(c => c[3] >= 0 && c[3] <= 1) && a.reduce((s, c) => s + c[3], 0) <= 1.05,   // الأوزان (العنصر الرابع) 0..1 ومجموع كل قايمة ≤ 1.05: وزن ×50 أو سالب = ضيف تقيل بيخلّي كل ضربة pend
  r3 = x => Math.abs(x) <= 1e6 ? Math.round(x * 1000) / 1000 : NaN, deep = a => a.map(c => c.map(r3));   // رقم أكبر من مليون = NaN فـvalidPal بترفض (1e306 × 1000 = Infinity وJSON بيكتبها null)
// n: بكسلات القصّة في لقطة (who.js pick: n = m × الخطوة²). القصّة 256×256 = 65536 بالكتير، والسقف ×4 (262144) هامش لو القصّة كبرت لـ512. k: عدد اللقطات «الكويسة» (عدد صحيح، مالوش سقف معروف غير حد dev). الاتنين أعداد صحيحة من غير تقريب
export const PAL_N = 65536 * 4;
const cntOk = v => Number.isInteger(v.n) && v.n >= 0 && v.n <= PAL_N && Number.isInteger(v.k) && v.k >= 0 && v.k <= 2 ** 31;
// PROTO 6 والقارئ: فحص من غير تقريب. pal سليم بيعدّي بنفس البايتات، والمسموم (وزن برّه 0..1 أو مجموع > 1.05، dev برّه 0..2^31، قيمة لون |x| > 1e6) بيتشال من البصمة = كأنها ماتصوّرتش، مش حصانة (كل ضربة pend)
const palSane = v => validPal(v) && devOk(v.dev) && cntOk(v) && ['all', 'up', 'low', 'rgb'].every(k => wOk(v[k]) && v[k].every(c => c.every(x => Math.abs(x) <= 1e6)));   // n وk بالاسم (cntOk). سقف 1e6 على قيم الألوان بس (Lab ±128، rgb 0..255 في validPal)
const sigPal = s => s?.pal == null ? s : !palSane(s.pal) ? (({ pal, ...r }) => r)(s) : s.pal.tx == null || cleanTx(s.pal.tx, s.pal.all.length) ? s : { ...s, pal: (({ tx, ...q }) => q)(s.pal) };   // خامة (هـ10) شكلها غلط: بتتشال لوحدها والألوان بتفضل
const palOf = v => { if (!validPal(v) || !devOk(v.dev) || !cntOk(v)) return undefined; const o = { dev: v.dev }; for (const k of PAL_KEYS) o[k] = Array.isArray(v[k]) ? deep(v[k]) : k === 'n' || k === 'k' ? v[k] : r3(v[k]); const tx = cleanTx(v.tx, v.all.length); if (tx) o.tx = { v: 1, a: tx.a.map(r3), c: tx.c.map(r => r && r.map(r3)) }; return validPal(o) && ['all', 'up', 'low', 'rgb'].every(k => wOk(o[k])) && JSON.stringify(o).length <= GUEST.size ? o : undefined; };   // validPal تاني بعد التقريب
// ضد الغش في ألوان الضيف (عند الحَكَم): في المكان الخاص بس، لحد 2 لكل لاعب و4 في الغرفة، ومش شبه لاعب متصوّر (alike ≥ 0.6 = ضيف بيخبّي لاعب)
export const GUEST = { mine: 2, room: 4, size: 1100, alike: .6, gap: 1050, tolX: 1.5 };   // tolX: الحَكَم بيقيس الشبه بسماح العين للضيف (PAL.tol × WHO.wide) ×1.5: النسخة المزحزحة اللي العين هتلخبطها بتترفض هنا   // size: رسالة guest كلها لازم تحت MAX_MSG (1200)
const like = (A, B) => { const w = A.all.reduce((s, c) => s + Math.max(0, c[3]), 0); return w > 0 ? alike(A, B, PAL.tol * WIDE * GUEST.tolX) / w : 0; };   // alike مقسومة على وزن ألوان A (الأوزان مش لازم مجموعها 1)
// لاعب جاي من صاحب الغرفة: الفريق 0 أو 1، والتجهيز والسلاح من القوايم بتاعتنا بس. الشاشات بتبني منهم class ومسار صورة
const seenAs = p => ({ ...p, name: nameOf(p.name) || 'لاعب', team: p.team === 1 ? 1 : 0, kit: cleanKit(p.kit || {}) || undefined });
// حَكَم اللوت (js/rules/loot.js) مابيتحمّلش مع الصفحة: صاحب الغرفة بيجيبه أول ما rules.loot يتفتح في اللوبي، أو مع start (begin) لو لسه. أول صندوق بعدها بـ40 ثانية على الأقل.
// مقاسات المكان بس لازمة للكل (الضيف بياخد area من الحَكَم)، فهي هنا من gear.js زي ما هي في rules/loot.js
const AREAS = Object.keys(DROPS.areas), areaOf = v => oneOf(v, AREAS, null);
let K = null, kGo = null, kFail = -Infinity;   // kFail: آخر مرة الاستيراد فشل. المحاولة الجاية بعدها بثانية على الأقل (lootTick بيتنده كتير)
export const lootKit = () => kGo ||= import('./rules/loot.js').then(m => K = m, e => { kGo = null; throw e; });
const lootNeed = () => { if (K || kGo || tm() - kFail < 1000) return; lootKit().catch(e => { kFail = tm(); console.warn('loot rules', e); }); };
// ساعة الحَكَم والماتش (المدة، الموت والرجوع، الحماية، الغياب). في المتصفح رتيبة: performance.now من نقطة بداية شكلها شكل Date.now، فقفزة ساعة الجهاز (ضبط تلقائي أو بالإيد) ماتبوّظش الماتش (يخلص بدري أو الميت مايقومش). بره المتصفح (اختبارات node) Date.now زي ما هي: الاختبارات بتحقن ساعتها. setMono للاختبار بس
let MONO = typeof document !== 'undefined' && typeof performance !== 'undefined'; const BASE = typeof performance !== 'undefined' ? Date.now() - performance.now() : 0;
export const setMono = on => { MONO = !!on && typeof performance !== 'undefined'; };
const tm = () => MONO ? BASE + performance.now() : Date.now();
// KEEP_SIG: الموبايل فاكر tag الغرفة، عشان لو خرج أو جدّد الصفحة ورجعلها الحَكَم يعرفه. dn-seat في التخزين: { code رقم الغرفة، tag رقم عشوائي، at آخر وقت كان فيها } وبس، من غير اسم ولا معرّف للجهاز.
// بيبطل بعد 5 دقايق من آخر خروج. المسح نفسه من التخزين: مؤقّت لو الصفحة مفتوحة، أو أول ما اللعبة تتفتح تاني (js/main.js بيستورد الملف ده في كل شاشة)، أو الغرفة تتقفل والموبايل متصل.
// بيتبدّل لما الحَكَم يقبل «غيّرت لبسي»، ومع أول دخول بعد الطرد. مابيروحش لحد غير صاحب الغرفة. مقفول: مفيش كتابة خالص، والقديم لو موجود بيتشال
let seatMem = null, seatT = 0; const seatWait = ms => { clearTimeout(seatT); seatT = ms ? setTimeout(() => SEAT.get(), ms) : 0; seatT?.unref?.(); };
 export const SEAT = {
  live: new Set(),   // tags الغرف المفتوحة في الصفحة دي: غرفتين مع بعض مايبقوش لاعب واحد
  set(v) { seatMem = v; seatWait(v ? SEAT_MS + 1000 : 0); quiet(() => { if (v) localStorage.setItem('dn-seat', JSON.stringify(v)); else if (localStorage.getItem('dn-seat') !== null) localStorage.removeItem('dn-seat'); }); },
  get() {
    let raw = null, s = null; try { raw = localStorage.getItem('dn-seat'); s = raw === null ? null : JSON.parse(raw); } catch { s = raw === null ? seatMem : null; }   // التخزين مقفول: الذاكرة
    const age = s ? Date.now() - s.at : 0, ok = KEEP_SIG.on && !!s && /^\d{5}$/.test(s.code) && isKey(s.tag) && isNum(s.at) && age >= -1000 && age <= SEAT_MS; if (!ok && (raw !== null || seatMem)) SEAT.set(null); if (ok) seatWait(SEAT_MS + 1000 - age); return ok ? s : null;
  } };
const seatTag = code => { const s = SEAT.get(); return s && s.code === code && !SEAT.live.has(s.tag) ? { tag: s.tag, seat: 1 } : { tag: newKey() }; };   // seat: الرقم قديم. لو صاحب الغرفة مالقاش مكانه بيدّيله واحد جديد
export const LEN = 180;   // مدة الماتش بالثواني
const PREFIX = 'darb-nar-n1-', RESPAWN = RESPAWN_MS, SHIELD = SAFE_MS, HELLO_MS = 5000;
const qs = k => typeof location === 'undefined' ? null : new URLSearchParams(location.search).get(k);
// sv: سيرفر من القايمة (js/rules/servers.js). ?ps= بيغلب القايمة وبيفضل زي ما كان. من غير سيرفر: الافتراضي زي ما كان
// ?ps=host:port (للاختبارات): localhost وعناوين الشبكة المحلية بس، وأي نطاق تاني لازم يكون في ALLOWED_HOSTS (js/flags.js). غير كده بيتهمل كأنه مش موجود
export const localHost = h => /^(localhost|\[?::1\]?|127(\.\d{1,3}){3}|10(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2}|[a-z0-9-]+\.local)$/i.test(h);
export const psOf = q => { if (typeof q !== 'string') return null; const i = q.lastIndexOf(':'), host = i > 0 ? q.slice(0, i) : '', port = +q.slice(i + 1); return host && Number.isInteger(port) && port > 0 && port < 65536 && (localHost(host) || hostAllowed(host)) ? { host, port } : null; };
// TURN (ICE.on): قايمة ICE من مصدر واحد. صاحب الغرفة مابيستناش: PeerJS بيقرا options.config مع كل وصلة جديدة، فبنحدّث نفس الكائن
const iceMake = () => iceSource({ url: async () => ICE.url || typeof fetch === 'function' && (await flagsLoad()).ice || '' }); let ICES = iceMake(); export const iceReset = () => { ICES = iceMake(); };   // iceReset للاختبار
const iceLive = sv => ICE.on && !sv?.ice && !psOf(qs('ps')), iceSet = (p, list) => { const c = p.options?.config; if (c) c.iceServers = list; };
// آخر دخول فشل ليه، والوصلة ماشية منين: نص بأنواع بس (js/rules/link.js)، للنسخ بإيد اللاعب ومابيتبعتش. مقفول = فاضي
let netFail = ''; export const netLine = room => !LINK.tell ? '' : [room?.path?.(), netFail && 'آخر وصلة ماكملتش: ' + netFail].filter(Boolean).join('\n');
const opts = sv => { const q = psOf(qs('ps')); if (!q) return peerOpts(sv, ICE.on ? ICES.now() : null); return { host: q.host, port: q.port, path: '/', debug: 1, config: { iceServers: [] } }; };
// قايمة السيرفرات (SHIP 3.10): المفتاح SERVERS.on أو ?srv=1. مقفول أو ?ps=: سيرفر واحد = السلوك القديم بالظبط (من غير مهلة ولا رجوع)
let LIST = [null], listGo = null; const srvOn = () => (SERVERS.on || qs('srv') === '1') && !psOf(qs('ps'));
const serverList = () => !srvOn() ? Promise.resolve([null]) : listGo ||= (typeof fetch === 'function' ? flagsLoad().then(s => ({ servers: s.servers })).catch(() => null) : Promise.resolve(null)).then(f => LIST = listOf(f, true));
export const setServers = flags => { LIST = listOf(flags, srvOn() || SERVERS.on); listGo = Promise.resolve(LIST); return LIST; };   // للاختبار ولـmain.js لو عنده flags جاهزة
const GUN_HOST = [12, 1000];   // العميل بيجمّع gun على 4/ث، وبيبعت واحدة زيادة قبل أول ضربة
const quiet = fn => { try { return fn(); } catch { } };
if (typeof document !== 'undefined') SEAT.get();   // أول ما الصفحة تفتح: رقم عدّى عليه 5 دقايق (أو المفتاح اتقفل) بيتشال من غير ما يستنى دخول غرفة
const ONCE = new Set(['start', 'end', 'flash', 'near', 'beam']);   // دول مايستنوش نبضة كاملة. ومعاهم hp وkill للي ليه دعوة بيهم
const hot = (m, id) => ONCE.has(m.t) || (m.t === 'hp' && !m.heal && (m.id === id || m.from === id)) || (m.t === 'kill' && (m.to === id || m.from === id));

export class Room {
  constructor(on) { this.on = on; this.met = new Set(); this.players = {}; this.conns = {}; this.phase = 'lobby'; this.mode = 'ffa'; this.duel = false; this.hold = HOLD_LOBBY; this.place = 'public'; this.placePick = null; this.last = {}; this.seen = {}; this.out = {}; this.pend = {}; this.pt = {}; this.waits = new Set(); this.gunSent = null; this.cams = {}; this.rules = { ...RULES }; this.warmPick = false; this.tw = 0; this.area = DROPS.area; this.lootD = null; this.lootAt = 0; this.lootN = 0; this.light = { lit: false, calm: false }; this.wantBeam = false; this.beams = []; this.calls = []; this.beamAt = 0; this.beamN = 0; this.box = {}; this.book = Object.create(null); this.aims = Object.create(null); this.seats = []; this.saved = []; this.scanAt = Object.create(null); this.busy = Object.create(null); this.off = 0; this.held = null; this.holdSum = 0; this.up1 = new Box(m => this.up?.open && this.up.send(m), now => this.upState(now), 0, 0, 'up', tm); if (ICE.on) ICES.load(); }
  host(name, mark) {
    if (want7() && !T2 && !this.t2try) { this.t2try = true; return tryTwo().then(() => this.host(name, mark)); }
    this.code = String(10000 + Math.floor(Math.random() * 90000)); this.isHost = true;
    return new Promise((ok, no) => {
      // سيرفر واحد (المفتاح مقفول أو ?ps=): زي ما كان بالظبط. أكتر: كل سيرفر ليه مهلة، وأول واحد بيرد هو اللي بنسجّل عليه
      const go = L => {
        const multi = L.length > 1, order = orderOf(L.length); let k = 0, ot = 0;
        const attempt = () => {
          const p = this.peer = new Peer(PREFIX + this.code, opts(L[order[k]])); if (multi) this.sv = order[k]; if (iceLive(L[order[k]])) this.iceKeep(p);
          const next = e => { clearTimeout(ot); if (this.id || this.closed) return; if (multi && isDown(e) && k + 1 < order.length) { quiet(() => p.destroy()); k++; return attempt(); } if (multi) quiet(() => p.destroy()); no(multi && isDown(e) ? unreachable(e) : e); };
          if (multi) ot = setTimeout(() => { if (!this.id) next({ type: 'timeout' }); }, OPEN_MS);
          p.on('open', () => { clearTimeout(ot); if (this.id) return;   /* PeerJS بيبعت open تاني مع كل reconnect: من غير السطر ده لاعب صاحب الغرفة كان بيتعمل من الأول (قتلاته ودمه) والمؤقّتات بتتكرر */ this.id = 'host'; this.add('host', name, null, { ...this.light, mark, rare: 1 }); this.timer = setInterval(() => this.tick(), 250); this.beats = setInterval(() => this.beat(), PULSE); this.watch(); ok(this.code); });
          p.on('error', e => { if (e.type === 'unavailable-id' && !this.id) { clearTimeout(ot); p.destroy(); this.host(name, mark).then(ok, no); } else if (!this.id) next(e); });
          p.on('disconnected', () => { this.wake(); setTimeout(() => { if (!this.closed) quiet(() => p.reconnect()); }, this.held ? 100 : 500); });   // سيرفر التعارف بس. اللي جوه الغرفة شغّالين من غيره
          p.on('connection', c => {
            this.knock = tm();
            // اللي مابيقولش hello في 5 ثواني (نسخة قديمة أو حاجة تانية) بيتقفل ومايفضلش معلّق
            let free; if (LINK.tell) free = this.greet(c); else { const wait = setTimeout(() => { this.waits.delete(wait); if (!c.pid) quiet(() => c.close()); }, HELLO_MS); this.waits.add(wait); free = () => { clearTimeout(wait); this.waits.delete(wait); }; }
            c.on('data', m => this.fromClient(c, m)); c.on('close', () => { free(); this.gone(c); }); c.on('error', () => { if (LINK.tell && !c.open) free(); this.gone(c); });
          });
        };
        attempt();
      };
      srvOn() ? serverList().then(go) : go([null]);
    });
  }
  // LINK.tell: الـ5 ثواني بتاعة hello من فتح الوصلة، مش من الـoffer (طريق بياخد 6 ث، أو TURN على نت بطيء، كان بيتقفل في وشّه). واللي مافتحتش: حد كلي 20 ث. العدد: حد لكل معرّف وسقف كلي (link.js)، فمحدش يطرد لاعب بيدخل بوصلات من معرّف واحد
  greet(c) {
    const W = this.wl ||= new Set(), T = [], x = { c }, free = () => { W.delete(x); for (const t of T) { clearTimeout(t); this.waits.delete(t); } };
    const drop = x.drop = () => { free(); if (c.pid) return; if (!c.open) netFail = failLine(c.peerConnection); quiet(() => c.close()); }, arm = ms => { const t = setTimeout(drop, ms); T.push(t); this.waits.add(t); };
    for (const y of [...W]) if (y.c.pid) W.delete(y); const own = [...W].filter(y => c.peer && y.c.peer === c.peer); if (own.length >= PER_PEER) own[0].drop(); if (W.size >= MAX_WAIT) evict([...W], tm()).drop(); W.add(x);
    const opened = () => { if (W.has(x)) { x.o = tm(); arm(HELLO_MS); } }; arm(WAIT_ALL); if (c.open) opened(); else c.on('open', opened); return free;
  }
  // أرقام TURN عند صاحب الغرفة: أول ما توصل، وبتتجدّد قبل ما تخلص (load مابيبعتش طلب لو لسه جديدة)
  iceKeep(p) { const go = () => ICE.on && ICES.load(8000).then(l => { if (!this.closed && this.peer === p) iceSet(p, l); }); go(); clearInterval(this.iceT); this.iceT = setInterval(go, 60000); this.iceT.unref?.(); }
  // سطر التشخيص: getStats كل 5 ث، والقراية path() فورية (النسخ للحافظة لازم يحصل في نفس الدوسة على Safari)
  watch() {
    if (!LINK.tell || this.pathT) return; const see = c => c?.open && c.peerConnection?.getStats && quiet(() => c.peerConnection.getStats().then(s => { c.path = pathOf(s); }, () => { }));
    this.pathT = setInterval(() => { if (this.isHost) for (const c of Object.values(this.conns)) see(c); else see(this.up); }, 5000); this.pathT.unref?.();
  }
  path() { const L = this.isHost ? Object.entries(this.conns).map(([id, c]) => c.path && `خانة ${this.players[id]?.slot ?? '؟'} ${c.path}`) : [this.up?.path], t = L.filter(Boolean).join('، '); return t && 'الوصلة: ' + t; }
  // role 'cam': مصوّر مش لاعب (js/cine/crew.js). من غير tag ولا علامة، ولو النت قطع بيدخل من الأول (مالوش مكان محجوز)
  async join(code, name, mark, role) {
    if (want7()) await tryTwo();
    this.code = code; this.isHost = false; this.hi = role === 'cam' ? { name: nameOf(name), role } : { name: nameOf(name), ...seatTag(code), rare: 1, ...mark && { mark }, ...EYE2.beam && litOf(this.light) }; await this.dial(this.hi, 15000);   // light: { lit: الكشّاف بيفتح، calm: «وميض أقل» } من main.js قبل الدخول
    this.beats = setInterval(() => this.alive(), PULSE); this.watch(); return code;
  }
  // اتصال واحد لحد الـwelcome. hi: أول مرة { name }، والرجوع { back: { id, key } }. بعدها كل اللي ييجي بيروح لـhear
  dial(hi, ms) {
    return new Promise((ok, no) => {
      let c = null, p = null, done = false, slow = false; const end = (f, v) => { if (done) return; done = true; clearTimeout(t); this.oops = this.win = null; if (f === no && answered(c?.peerConnection)) this.ans = 1; f(v); }, fail = e => { if (slow) { if (this.slow?.c === c) this.slow.drop(); return; } end(no, e); if (c && this.up !== c) quiet(() => { if (!this.id && c.open) c.send({ t: 'bye' }); c.close(); }); };   // أول دخول فشل: مايسيبش مكان محجوز وراه
      // LINK.tell: صاحب الغرفة ردّ (answer وصل) والطريق مافتحش = nopath، مش «الغرفة مش بترد»
      const late = () => { if (!LINK.tell) return fail(new Error('timeout')); const pc = c?.peerConnection, why = new Error(answered(pc) && !linked(pc) ? 'nopath' : 'timeout'); netFail = failLine(pc); if (hi.back && answered(pc) && pc.iceConnectionState !== 'failed') { park(); end(no, why); } else fail(why); };
      // رجوع وصاحب الغرفة ردّ والطريق لسه بيفتح: الوصلة بتفضل عايشة لحد TRY_MAX، والمحاولات اللي بعدها في مواعيدها بالظبط كأنها مش موجودة. لو فتحت الأول بترجّعه، ولو محاولة جديدة فتحت قبلها بتتقفل. واحدة بس في المرة
      const park = () => { slow = true; this.slow?.drop(); const s = this.slow = { c, p, drop: () => { clearTimeout(s.t); if (this.slow === s) this.slow = null; quiet(() => c.close()); if (this.peer !== p) quiet(() => p.destroy()); } }; s.t = setTimeout(s.drop, TRY_MAX - TRY); };
      const take = m => { this.up = c; this.id = m.id; this.key = m.key; this.heard = tm(); this.book = Object.create(null); this.busy = Object.create(null); this.hostKeeps = m.keep === 1; this.seated = m.seat === 1; if (isKey(m.tag)) this.retag(m.tag); this.sit(); if (!slow) { this.slow?.drop(); if (!hi.back) this.mid = this.ended = this.endKey = undefined; return end(ok); } clearTimeout(this.slow.t); this.slow = null; const q = this.peer; this.peer = p; this.left = null; this.win?.(); if (q !== p) quiet(() => q.destroy()); };
      let t = this.jt = setTimeout(late, ms); const stale = (v, rv) => fail(Object.assign(new Error(VERSION_WHY), { v, ...rv != null && { rv } })); this.oops = fail; this.win = () => { end(ok); if (c) quiet(() => c.close()); };   // v: نسخة صاحب الغرفة، عشان نعرف مين فينا يحدّث
      const call = () => {
        if (c || done) return; c = p.connect(PREFIX + this.code, { reliable: true }); if (!c) return fail(new Error('closed'));
        c.on('open', () => { if (slow ? this.slow?.c !== c : LINK.tell && done) return quiet(() => c.close()); if (!slow) this.slow?.drop(); c.send({ t: 'hello', v: proto(), ...hi, ...this.rv(), ...KEEP_SIG.on && { keep: 1 } }); });
        c.on('data', m => {
          if (!m || typeof m !== 'object') return; if (this.up === c) return this.hear(m); if (slow ? this.slow?.c !== c : done) return;
          if (m.t === 'welcome') { if (m.v !== proto()) return stale(m.v); if (!welcomeOk(m)) return fail(new Error('closed')); take(m); }   // 0.4 ماكانتش بتبعت v
          else if (m.t === 'full') m.why === VERSION_WHY ? stale(m.v, m.rv) : fail(new Error(oneOf(m.why, WHY, 'full')));
        });
        c.on('close', () => { if (this.up === c) this.cut(); else fail(new Error('closed')); }); c.on('error', e => { if (this.up === c) this.cut(); else if (LINK.tell && (!done || slow) && e?.type === 'negotiation-failed') { if (!slow) netFail = failLine(c.peerConnection); fail(new Error('nopath')); } });   // PeerJS مابيبعتش close لوصلة مافتحتش
      };
      // Peer جديد كل مرة: لو النت اتبدّل، القديم بيبان شغّال وهو ميت. سيرفر واحد: زي ما كان بالظبط. أكتر (المفتاح مفتوح): بنجرّب بالترتيب من آخر سيرفر شغّال،
      // ولو سيرفر وقع أو الغرفة مش عليه بنروح للتالي. لو كلهم وقعوا: unreachable، مش انتظار
      const wire = L => {
        if (done) return; const multi = L.length > 1, order = orderOf(L.length, this.sv ?? 0); let k = 0, downs = 0, ot = 0;
        if (multi) { clearTimeout(t); t = this.jt = setTimeout(late, ms + OPEN_MS * (L.length - 1)); }
        const attempt = () => {
          const old = this.peer, mine = p = this.peer = new Peer(opts(L[order[k]])); if (!old || this.slow?.p !== old) quiet(() => old?.destroy()); if (multi) this.sv = order[k]; c = null; const ice = iceLive(L[order[k]]) && ICES.load(iceMs(ms));
          const next = e => { clearTimeout(ot); const dead = isDown(e); if (dead) downs++; if (multi && k + 1 < order.length && (dead || e.type === 'peer-unavailable')) { k++; attempt(); return true; } return false; };
          if (multi) ot = setTimeout(() => { if (mine === p && !c && !next({ type: 'timeout' })) fail(unreachable({ type: 'timeout' })); }, OPEN_MS);
          mine.on('error', e => { if (mine !== p || slow) return; if (next(e)) return; this.oops?.(multi && (downs || isDown(e)) ? unreachable(e) : e); });
          mine.on('open', () => { clearTimeout(ot); if (mine !== p) return; this.onSig?.(); if (!ice) return call(); ice.then(l => { if (mine !== p) return; iceSet(mine, l); call(); }); });
        };
        attempt();
      };
      srvOn() ? serverList().then(wire) : wire([null]);
    });
  }
  hear(m) { this.heard = tm(); for (const x of unpack(m)) { if (x?.t === 'bye') return this.lost(KEEP_SIG.on && x.why === 'gone' ? 'gone' : 'bye'); if (!heardOk(x)) { this.bad = (this.bad || 0) + 1; continue; } this.apply(x); } }   // bad: رسايل صاحب الغرفة اللي شكلها باظ واتشالت (للاختبار والتقرير)
  // بتتنده كل 100ms. لو الصفحة نفسها كانت نايمة (مكالمة، قفل الشاشة) بنستنى لفّة قبل ما نحكم إن الوصلة ماتت
  alive() { const now = tm(), slept = now - (this.lap || now) > 1500; this.lap = now; if (slept) this.heard = Math.max(this.heard, now - MUTE + 1000); if (this.up && now - this.heard > MUTE) return this.cut(); if (this.up && now - (this.satAt ?? now) > SEAT_EACH) this.sit(); this.up1.beat(now); }
  lost(why = 'bye') { if (this.closed || this.over) return; if (why === 'bye' && this.keeps && SEAT.get()?.tag === this.hi?.tag) SEAT.set(null); SEAT.live.delete(this.hi?.tag); this.over = true; this.up = null; this.slow?.drop(); this.on({ t: 'lost', why }); }
  // الوصلة قطعت من غير ما حد يقفل: cut للشاشة، ونفضل نحاول نرجع لنفس مكاننا. النجاح بييجي رسالة sync من الحَكَم
  async cut() {
    const old = this.up; if (!old || this.closed || this.over) return; this.up = null; this.up1.stop(); this.sw = null; this.gunSent = null; quiet(() => old.close()); const play = this.phase === 'play'; let left = play ? AWAY_PLAY - 1000 : this.hold, why = 'away', hi = this.hi?.role ? this.hi : { back: { id: this.id, key: this.key } };
    const far = HOST_SLEEP.on && play, deaf = this.heard; let sigAt = 0, k = 0; this.ans = 0;   // ans: صاحب الغرفة نفسه ردّ على محاولة وفشلت = صاحي والطريق بيننا هو اللي واقف (link: 1 للشاشة). sigAt: سيرفر التعارف ردّ علينا في المحاولة رقم كام = النت عندنا شغّال، فالغايب صاحب الغرفة
    clearInterval(this.sayT); this.onSig = far ? () => { if (sigAt || this.up || this.over || this.closed) return; sigAt = k; left += HOST_WAIT - (AWAY_PLAY - 1000); this.left = { ms: left, at: this.left?.at ?? Date.now() }; const say = () => { if (this.up || this.over || this.closed || !this.left) return clearInterval(this.sayT); this.on({ t: 'wait', s: Math.max(0, Math.ceil((this.left.ms - (Date.now() - this.left.at)) / 1000)), ...this.ans && { link: 1 } }); }; say(); this.sayT = setInterval(say, 1000); this.sayT?.unref?.(); } : null;
    this.left = { ms: left, at: Date.now() }; this.on({ t: 'cut', left, ...far && { quiet: Math.max(0, tm() - deaf) } }); const cut = this.cutN = (this.cutN || 0) + 1, won = () => this.up || this.cutN !== cut;   // won: الوصلة البطيئة رجّعته في الفاصل بين محاولتين
    // الوقت اللي الموبايل كان نايم فيه مابيتحسبش. في اللوبي الاستنى أطول (صاحب الغرفة بيبعت الرابط من واتساب)، ولو مكانه راح بيدخل من الأول
    for (let n = 0; !this.closed && left > 0; n++) {
      const t = Date.now(), gap = gapOf(n, play); k = n + 1; try { await this.dial(hi, TRY); this.left = null; if (hi === this.hi) { if (this.myKit) this.send(this.myKit); this.on({ t: 'again' }); } return; } catch (e) { if (e.message === 'gone' && !play && hi !== this.hi) { this.slow?.drop(); hi = this.hi; if (this.keeps && hi.tag) hi.seat = 1; continue; } if (['gone', 'full', 'playing', VERSION_WHY].includes(e.message)) { why = e.message; break; } }
      await new Promise(f => setTimeout(f, gap)); if (won()) return; left -= Math.min(Math.max(0, Date.now() - t), TRY + gap); this.left = { ms: left, at: Date.now() };
    }
    if (sigAt && why === 'away') return this.finish(deaf); this.lost(why);   // gone = الحَكَم صاحي وردّ إن مكاني راح (أنا اللي غبت): النتيجة عنده هو، والماتش ممكن يكون لسه شغّال
  }
  // صاحب الغرفة مارجعش: نتيجة بآخر حالة وصلتني، مرة واحدة (gone: 1 للشاشة). deaf: آخر مرة سمعته. الماتش ماكانش بدأ = مفيش نتيجة
  finish(deaf) {
    if (this.closed || this.over) return; if (this.phase !== 'play' || this.hi?.role || !this.list || !(deaf >= this.goAt)) return this.lost('away');
    SEAT.live.delete(this.hi?.tag); this.over = true; this.up = null; this.slow?.drop(); this.apply({ t: 'end', gone: 1, ...this.ans && { link: 1 }, ...this.keeps && { keep: 1 }, mode: this.mode, duel: this.duel, place: this.place, players: this.list.map(({ sigs, ...p }) => p) });
  }
  // الحدود دي بيلتزم بيها العميل نفسه عشان مايبعتش أكتر من العقد. الحالة (LATEST) بتتأجّل لآخر قيمة، والباقي بيتسيب.
  send(m) {
    const t = m?.t, lim = LIMITS[t] || two7() && T2.TWO_LIMITS[t]; if (t === 'kit') this.myKit = m;   // لو اضطر يدخل من الأول، بيدخل بنفس تجهيزه
    // آخر قيمة بس، وبتركب مع النبضة اللي طالعة. main.js بتندهها كل فريم، وصاحب الغرفة بيوزّعها على 10 في الثانية برضه
    if (t === 'sway') { this.sw = m; if (this.isHost) { const x = this.mySway(tm()); if (x) this.raw(x); } return; }
    // الحَكَم لازم يعرف السلاح قبل أول ضربة بيه، حتى لو gun اتأجّلت: بنبعته الأول من غير حد
    if ((t === 'hit' || t === 'shot') && typeof m.w === 'string' && m.w !== this.gunSent) this.raw({ t: 'gun', w: m.w });
    if (t === 'toss') this.pend.arm = null;                                                    // «بيجهّز» مستنية مالهاش معنى بعد الرمية
    if (lim && !allow(this.out, t, tm(), lim[0], lim[1])) { if (LATEST.includes(t)) this.defer(m); else if (t === 'shot') this.unsent = (this.unsent || 0) + 1; return; }
    if (t === 'shot' && this.unsent) { m = { ...m, n: 1 + this.unsent }; this.unsent = 0; }     // عدد الطلقات الحقيقي للإحصائيات، والصوت مرة واحدة
    this.raw(m);
  }
  raw(m) { if (m.t === 'sigdrop' && this.keeps && !this.isHost && this.up?.open && this.phase !== 'play') m = { ...m, tag: this.tagNext ||= newKey() };   /* الرقم بيتبدّل لما الحَكَم يرد (kept): لو الماتش بدأ في السكة القديم لسه شغّال */ if (m.t === 'gun') this.gunSent = m.w; if (this.isHost) this.handle(this.id, m); else if (this.up?.open) { if (m.t === 'sig' || m.t === 'guest' && net7()) { this.up1.flush(); this.up.send(m); } else this.up1.push(m); } }   // الألوان (sig وguest) لوحدها: جوه up بتعدّي عمق plain
  // اتجاه موبايلي: مرة كل 100ms بالكتير، راكب مع أي ضربة طالعة في نفس الوقت
  // نبضة اللاعب: الاتجاه، ومع PROTO 7 «شايف مين» (sight). مقفول = mySway بالحرف
  upState(now) { const s = this.mySway(now); if (!two7()) return s; const v = this.mySight(now); return v ? s ? [s, v] : v : s; }
  mySight(now) { const m = this.vw; if (!m || !T2 || now - (this.vwAt || 0) < 1000 / T2.SEE.rate - 5) return null; this.vw = null; this.vwAt = now; return m; }
  // العين (هـ4 وهـ8): { a: id اللي بنشّن عليه أو null، l: [{ id, el, az, d, ms }] } لحد 7، اللي متأكدين منه بس (iface.md). بتتنده براحتها، وبتطلع 5/ث بالكتير بآخر قيمة. والميت الواقف بيبعت كمان (منافس عند الحَكَم، بند 3)
  sight(v) {
    if (!two7() || this.phase !== 'play') return; const L = this.list || [], slot = id => L.find(p => p.id === id)?.slot;
    const l = []; for (const r of v?.l || []) { const s = slot(r?.id); if (s == null || r.id === this.id || !isNum(r.el) || !isNum(r.d)) continue; l.push([s, r1(r.el), isNum(r.az) ? Math.round(r.az) : null, r1(r.d), int(r.ms, 0, 1000, 0)]); if (l.length >= T2.SEE.max) break; }
    const a = v?.a != null ? slot(v.a) : undefined; this.vw = { t: 'view', ...a != null && { a }, l };
  }
  // «انسخ النتيجة» عند الحَكَم (وضع التسجيل، بند 10): سطر لكل حكم في الماتش، أرقام وخانات بس. فاضي لو مفيش
  twoText() { if (!T2 || !this.twoLog?.length) return ''; return [`الحَكَم PROTO 7 rv${T2.SEE_V} ${T2.SEE.accept ? 'قبول' : 'تسجيل بس'}، ${this.twoLog.length} حكم، ضيوف (خانة:أول الماتش/اتبعت) ${this.guestSum || 'ولا واحد'}. t k ضارب>هدف قفل حكم/منافس [pt,hd,dist,px,pm,nc,dq] alt (خانة,el,az,d,a,ميت,فرق_مللي)`, ...this.twoLog.map(T2.recLine)].join('\n'); }
  // ألوان الضيف (هـ3): g من 0 لـ3، pal بشكل validPal أو null يمسحه
  // واحدة في الثانية (الحَكَم بيبثّ كل واحدة للكل، ~1KB): آخر قيمة لكل g بتستنى دورها ومابتضيعش
  guest(g, pal) {
    if (!net7()) return; (this.gq ||= new Map()).delete(g); this.gq.set(g, pal ?? null); if (this.gt) return;
    const go = () => { this.gt = 0; const [k, v] = this.gq.entries().next().value || []; if (k === undefined || this.closed) return; this.gq.delete(k); this.raw({ t: 'guest', g: k, pal: v }); this.gAt = pnow(); if (this.gq.size) this.gt = setTimeout(go, GUEST.gap); };   // raw: الطابور ده هو الحد (send كان هيرميها ساكتة)
    const wait = GUEST.gap - (pnow() - (this.gAt ?? -Infinity)); if (wait > 0) this.gt = setTimeout(go, wait); else go();
  }
  rv() { return net7() && T2 ? { rv: T2.SEE_V } : {}; }   // رقم قواعد SEE في hello وfull (بند 7)
  mySway(now) { const m = this.sw; if (!m || now - (this.swAt || 0) < PULSE - 5) return null; this.sw = null; this.swAt = now; return m; }
  defer(m) {
    this.pend[m.t] = m; if (this.pt[m.t]) return;
    this.pt[m.t] = setTimeout(() => { this.pt[m.t] = 0; const x = this.pend[m.t]; this.pend[m.t] = null; if (x && !this.closed && !(x.t === 'gun' && x.w === this.gunSent)) this.send(x); }, 520);
  }
  // مكاني في الغرفة على الجهاز: بيتكتب مع الدخول، وكل 15 ث، ومع الخروج
  sit() { const tag = this.hi?.tag; if (!this.keeps || !tag || this.isHost || this.over) return; SEAT.live.add(tag); this.satAt = tm(); SEAT.set({ code: this.code, tag, at: Date.now() }); }
  retag(tag) { if (!KEEP_SIG.on || !this.hi?.tag) return; SEAT.live.delete(this.hi.tag); this.hi.tag = tag; this.sit(); }
  // ---- KEEP_SIG عند كل موبايل: الواجهة بتقرا keeps وbusy {المصوّر: المصوَّر}، وبتنده scan، وبتبعت { t: 'sigdrop' } ----
  get keeps() { return KEEP_SIG.on && (this.isHost || this.hostKeeps === true); }   // الغرفة دي بتحتفظ بالبصمات (صاحبها على نسخة بتعرف)؟ غير كده زرار «غيّرت لبسي» مالوش لازمة
  // شاشة التصوير فتحت على لاعب (id) أو قفلت (null). بتتجدّد لوحدها كل 10 ث طول ما هي مفتوحة
  scan(id) {
    clearInterval(this.scT); this.scT = 0; const was = this.scOf; this.scOf = null; if (!this.keeps || this.phase === 'play' || this.closed) return; const say = m => { this.pend.scanning = null; this.send({ t: 'scanning', ...m }); };   // pend: «فتح» متأجّلة ماتطلعش بعد «قفل»
    if (id == null) { if (was) say({ target: was, on: false }); return; } this.scOf = id; say({ target: id, on: true }); this.scT = setInterval(() => { if (this.keeps && this.phase !== 'play') say({ target: id, on: true }); }, BUSY_EACH); this.scT.unref?.();
  }
  close() { if (!this.closed) { if (this.id) this.sit(); SEAT.live.delete(this.hi?.tag); } this.seats = []; this.saved = []; this.scanAt = Object.create(null); this.busy = Object.create(null); clearInterval(this.scT); this.scT = 0; this.closed = true; clearInterval(this.sayT); clearTimeout(this.sockT); this.held = null; clearInterval(this.iceT); clearInterval(this.pathT); clearTimeout(this.gt); this.gt = 0; this.gq = null; this.slow?.drop(); this.oops?.(new Error('closed')); this.book = Object.create(null); for (const p of [...Object.values(this.players), ...this.list || []]) { p.sigs = {}; if (p.guests) p.guests = {}; if (p.vh) p.vh = []; } this.guests = Object.create(null); this.vw = null; clearInterval(this.timer); clearInterval(this.beats); for (const id in this.box) this.box[id].stop(); this.up1.stop(); clearTimeout(this.jt); for (const k in this.pt) clearTimeout(this.pt[k]); for (const w of this.waits) clearTimeout(w); this.waits.clear(); this.bye(); const p = this.peer; if (p) { const t = setTimeout(() => quiet(() => p.destroy()), 250); t.unref?.(); } }   // الخروج للرئيسية: البصمات وألوان الضيف والشهادة بتتمسح
  // خروج بقصد: الباقي يعرف على طول بدل ما يستنى الرجوع. الـdestroy بعدها بربع ثانية عشان الرسالة تلحق تطلع
  bye() { const m = { t: 'bye' }; if (this.isHost) for (const c of Object.values(this.conns)) quiet(() => c.open && c.send(m)); else quiet(() => this.up?.open && this.up.send(m)); }

  // ---- الحَكَم ----
  // ساعة الماتش. نوم صاحب الغرفة (held) بيوقّفها عند آخر لحظة كان صاحي فيها، وoff مجموع اللي وقفته، فكل المدد (الوقت، الرجوع، الحماية، الدخان، الصندوق) بتقف مع بعض. ساعة الوصلات (tm) ماشية. مقفول: هي tm بالظبط
  tm() { return this.held ? this.held.at : tm() - this.off; }
  // صفحتي كانت نايمة؟ بتتنده أول أي حاجة ممكن تحصل بعد الصحيان (مؤقّت أو رسالة أو قفلة). Date كمان لأن performance.now بتقف والآيفون نايم (WebKit 225610)
  wake() {
    const r = tm(), d = Date.now(), was = this.rt ?? r, gap = Math.max(r - was, d - (this.dt ?? d)); this.rt = r; this.dt = d; if (!HOST_SLEEP.on || !this.isHost || this.closed || this.phase !== 'play' || gap <= SLEPT) return;
    const h = this.held ||= { at: was - this.off, raw: was, gap: 0, sum: 0, wait: new Set() }; h.up = r; h.sum += Math.min(gap, MUTE + HOST_WAIT);   /* أطول من كده والضيوف رجعوا = ساعة الجهاز اتغيّرت مش نوم */ h.gap = Math.max(h.gap, gap);
    // أطول من صبر الضيف على السكوت: الوصلات القديمة اتقفلت من عنده، واللي متكوّم فيها قديم. أقصر: الوصلة غالبًا عايشة، وأول رسالة منها رجوع
    const cut = gap > MUTE + 1500; for (const p of Object.values(this.players)) { if (p.id === 'host' || p.out || p.away && !h.wait.has(p.id)) continue; h.wait.add(p.id); if (!cut) continue; const c = this.conns[p.id]; this.box[p.id]?.stop(); delete this.box[p.id]; delete this.conns[p.id]; this.away(p, h.at); if (c) quiet(() => c.close()); }
    if (cut) for (const id of Object.keys(this.cams)) { const c = this.conns[id]; this.drop(id); if (c) quiet(() => c.close()); }
    this.on({ t: 'hold', quiet: r - h.raw }); if (this.peer?.disconnected) quiet(() => this.peer.reconnect()); clearTimeout(this.sockT); this.sockT = setTimeout(() => { if (this.held?.wait.size && !(this.knock >= h.up)) quiet(() => this.peer.disconnect()); }, RESOCK); this.sockT?.unref?.();
  }
  // الكل رجع (أو WAKE_WAIT خلصت): الساعة تكمّل من مكانها، وحماية قصيرة للكل، وsync واحدة للكل. الضيوف اللي وقت انتظارهم خلص وصاحب الغرفة نايم مشيوا بالنتيجة
  resume() {
    const h = this.held, r = tm(), sum = this.holdSum + Math.max(r - h.raw, h.sum), over = Math.max(0, sum - HOLD_SUM); this.holdSum = sum - over; this.held = null; this.off = r - h.at - over; clearTimeout(this.sockT);
    // نمت أكتر من صبرهم: مشيوا بالنتيجة. لو ماعادش فيه حد نكمّل معاه: نفس النتيجة هنا كمان (والقايمة لسه كاملة)، وبعدها يخرجوا
    const gave = h.gap > MUTE + HOST_WAIT ? Object.values(this.players).filter(p => p.away && h.wait.has(p.id)) : [], left = Object.values(this.players).filter(p => !p.out && !gave.includes(p));
    if (gave.length && (left.length < 2 || this.mode === 'teams' && new Set(left.map(p => p.team)).size < 2)) this.end(this.tm() < this.t0 ? 'left' : undefined); for (const p of gave) this.drop(p.id); if (this.phase !== 'play') return;
    const now = this.tm(), L = Object.values(this.players); this.tg = now; for (const p of L) if (p.alive && !p.away && backGrant(p, now)) p.safe = Math.max(p.safe, now + BACK_SAFE);   // نفس حد الرجوع: من غيره صاحب الغرفة بيجدّد حمايته بقفل الشاشة
    const m = this.snap(now); for (const p of L) { this.to(p.id, { ...m, ...p.rare && { rare: p.rare } }); this.lootShow(p); } for (const id in this.cams) this.post(id, m); this.reseen(now);
  }
  thaw() { if (this.held) { this.off = tm() - this.held.at; this.held = null; clearTimeout(this.sockT); } }   // الماتش خلص والساعة واقفة
  // لاعب بالمعرّف ده، من غير ما '__proto__' أو 'constructor' يعدّوا
  pl(id) { return typeof id === 'string' && Object.hasOwn(this.players, id) ? this.players[id] : null; }
  add(id, name, c, hi, seated) { this.players[id] = { id, name: nameOf(name) || 'لاعب', mark: typeof hi?.mark === 'string' && /^[a-z]{1,8}$/.test(hi.mark) ? hi.mark : '', tag: isKey(hi?.tag) ? hi.tag : null, rareOk: hi?.rare === 1, kills: 0, deaths: 0, streak: 0, sigs: {}, team: 0, rate: {}, kit: DEF_KIT, want: null, ready: false, slot: this.free(), key: newKey(), away: 0, gone: 0, rec: false, ...EYE2.beam && { ...litOf(hi || {}), lag: null } }; fresh(this.players[id], 0); const n = t => Object.values(this.players).filter(p => p.id !== id && p.team === t).length; this.players[id].team = n(1) < n(0) ? 1 : 0; this.unsave(id); if (c) { c.send({ t: 'welcome', id, v: proto(), key: this.players[id].key, ...KEEP_SIG.on && { keep: 1, ...this.tagFor(id, c, hi, seated) } }); this.plug(id, c); } this.lobby(); if (c) this.busyTo(id); }
  // رقم صغير 0..7 لكل لاعب: قايمة الاتجاهات بتستخدمه بدل المعرّف الطويل
  free() { const used = Object.values(this.players).map(p => p.slot); let k = 0; while (used.includes(k)) k++; return k; }
  // في الفرق لازم الناحيتين فيهم ناس
  enough() { const L = Object.values(this.players).filter(p => !p.out); return L.length > 1 && (this.mode !== 'teams' || new Set(L.map(p => p.team)).size === 2); }
  mates(p, q) { return this.mode === 'teams' && p.team === q.team; }
  // ---- KEEP_SIG عند الحَكَم ----
  // seats: اللي خرجوا { tag, id, name, at }. saved: كل بصمة طرف منها برّه { of, by, sig }. الاتنين في الذاكرة بس، وبيتمسحوا بعد 5 دقايق ومع قفل الغرفة أو المفتاح
  save(q, at) {
    if (!KEEP_SIG.on || !q.tag || this.closed) return this.forgetSeat(q); const id = q.id; for (const [by, sig] of Object.entries(q.sigs)) this.saved.push({ of: id, by, sig }); for (const p of Object.values(this.players)) if (p !== q && p.sigs[id]) this.saved.push({ of: p.id, by: id, sig: p.sigs[id] });
    this.seats.push({ tag: q.tag, tag0: q.tag0, id, name: q.name, at }); while (this.seats.length > SEAT_MAX) this.forgetSeat(this.seats[0]);
  }
  forgetSeat(s) { this.seats = this.seats.filter(x => x !== s); this.saved = this.saved.filter(x => x.of !== s.id && x.by !== s.id); }
  // الراجع بنفس الـtag ونفس الاسم: معرّفه القديم. اسم تاني (الموبايل اتسلّم لحد): المحفوظ بيتمسح
  seatOf(m) { const s = isKey(m.tag) && this.seats.find(x => x.tag === m.tag || x.tag0 === m.tag); if (!s) return null; if (!KEEP_SIG.on || tm() - s.at > SEAT_MS || s.name !== (nameOf(m.name) || 'لاعب')) { this.forgetSeat(s); return null; } this.seats = this.seats.filter(x => x !== s); return s.id; }
  // seat في welcome: رجع لمكانه. tag: الرقم اللي معاه قديم ومالوش مكان (اتطرد، أو 5 دقايق عدّت، أو اسم تاني): رقم جديد. tag0: لو welcome تاهت وقال hello تاني بالقديم
  tagFor(id, c, hi, seated) { const p = this.players[id]; if (seated) return { seat: 1 }; if (!c.keeps || hi?.seat !== 1 || !p.tag) return {}; p.tag0 = p.tag; return { tag: p.tag = newKey() }; }
  // البصمات اللي طرفيها بقوا في الغرفة بترجع للكل (left كانت مسحتها عندهم). اللي طرفها التاني لسه برّه بيستنى
  unsave(id) { if (!this.saved.length) return; const L = this.saved.filter(x => (x.of === id || x.by === id) && this.pl(x.of) && this.pl(x.by)); this.saved = this.saved.filter(x => !L.includes(x)); for (const { of, by, sig } of L) { this.players[of].sigs[by] = sig; this.cast({ t: 'sig', of, by, sig }); } }
  // لنسخة بتعرف KEEP_SIG بس (hello فيها keep). القديم مابيجيلوش نوع جديد
  castKeep(m) { for (const id in this.conns) if (this.conns[id].keeps) this.post(id, m); this.apply(m); }
  onScanning(p, m, now) {
    if (!KEEP_SIG.on || this.phase === 'play') return; if (m.on === false) return this.unbusy(p.id); const q = m.on === true ? this.pl(m.target) : null; if (!q || q === p) return;
    const was = this.busy[p.id]; this.scanAt[p.id] = now; if (was !== q.id) this.castKeep({ t: 'scanning', by: p.id, of: q.id, on: true });
  }
  unbusy(by) { const of = this.busy[by]; if (!of) return; delete this.scanAt[by]; this.castKeep({ t: 'scanning', by, of, on: false }); delete this.busy[by]; }
  busyTo(id) { if (this.conns[id]?.keeps) for (const by in this.busy) this.post(id, { t: 'scanning', by, of: this.busy[by], on: true }); }
  onSigdrop(p, m) {
    if (!KEEP_SIG.on || this.phase === 'play') return; const id = p.id; if (p.tag && isKey(m.tag) && m.tag !== p.tag) { p.tag0 = p.tag; p.tag = m.tag; }   /* tag0: لو الرد تاه، الموبايل هيرجع بالقديم */ p.sigs = {}; this.saved = this.saved.filter(x => x.of !== id); this.castKeep({ t: 'sigdrop', of: id });
    // 0.9.4 مايعرفش sigdrop: left بتمسح بصماته عنده (ومعاها اللي هو صوّره، فبيتبعت تاني)، وlobby بترجّعه في القايمة
    for (const k in this.conns) if (!this.conns[k].keeps && k !== id) { this.post(k, { t: 'left', id }); for (const q of Object.values(this.players)) if (q.sigs[id]) this.post(k, { t: 'sig', of: q.id, by: id, sig: q.sigs[id] }); } this.lobby();
  }
  // ضيف 0.9.4 بيمسح كله مع end (وsync اللي بقت end): البصمات بتتبعتله تاني بعدها
  again(id) { const c = this.conns[id], p = this.players[id]; if (!KEEP_SIG.on || !c || c.keeps || p?.away) return; this.box[id]?.flush(); this.sigsTo(c); }
  drop(id, kick) {
    if (!id) return; this.box[id]?.stop(); delete this.box[id]; delete this.conns[id]; delete this.seen[id]; if (this.players[id]) this.disarm(this.players[id]); if (Object.hasOwn(this.cams, id)) { delete this.cams[id]; if (this.camRate) delete this.camRate[id]; return this.lobby(); }
    const q = this.players[id]; if (!q || q.out) return;
    // فرق: اللي خرج ومعاه قتلات بيفضل في القايمة «بعيد» لحد آخر الماتش (end بيشيله): مجموع فريقه والهدف وشاشة النتيجة ثابتين عند الحَكَم وكل العملاء حتى 0.9.2، ومكانه ما بيرجعش (out). الراجع بعدين بيدخل لاعب جديد من صفر
    const left = q.away ? q.awayR : tm(); if (this.phase === 'play' && this.mode === 'teams' && q.kills > 0) { q.out = true; q.outAt = left; if (q.away) this.cast({ t: 'away', id, on: true, out: true }, id); else this.away(q, this.tm()); if (!this.enough()) this.end(); return; }
    this.unbusy(id); for (const by in this.busy) if (this.busy[by] === id) this.unbusy(by); if (kick) this.forgetSeat(q); else this.save(q, left);
    this.lootCut(q, 'away'); delete this.players[id]; delete this.last[id]; for (const p of Object.values(this.players)) delete p.sigs[id]; this.cast({ t: 'left', id }); this.lobby(); if (this.phase === 'play' && !this.enough()) this.end(this.tm() < this.t0 ? 'left' : undefined); else this.reseen(this.tm());   // قبل ما العدّ يخلص: الماتش مابدأش، فمفيش نتيجة. abort: الكل يرجع الغرفة برسالة (0.9.2 بيشوف end عادية)
  }
  // بيرفض بكلمة واضحة وبيقفل الوصلة، ومابيدخّلش حد في الغرفة
  refuse(c, why) { quiet(() => c.send({ t: 'full', why, v: proto(), ...this.rv() })); const t = setTimeout(() => quiet(() => c.close()), 400); t.unref?.(); }
  fromClient(c, m) {
    this.wake(); if (!sane(m)) return;
    if (m.t === 'hello') {
      if (c.pid) return; c.keeps = KEEP_SIG.on && m.keep === 1;
      if (!helloOk(m, proto()) || net7() && m.rv !== T2?.SEE_V) return this.refuse(c, VERSION_WHY);   // rv: نفس قواعد SEE، وإلا nope من غير سبب باين
      if (m.back !== undefined) return this.welcomeBack(c, m.back);
      let twin = isKey(m.tag) && m.role === undefined && Object.values(this.players).find(p => (p.tag === m.tag || c.keeps && p.tag0 === m.tag) && !p.out); if (twin && c.keeps && this.phase !== 'play' && twin.name !== (nameOf(m.name) || 'لاعب')) { const old = this.conns[twin.id]; this.drop(twin.id, true); quiet(() => { old?.send({ t: 'bye', why: 'gone' }); old?.close(); }); twin = null; } if (twin) return this.welcomeBack(c, twin, c.keeps);   // نفس اللاعب دخل مرتين (الرد الأول تاه): نفس المكان، مش كارت تاني
      // المصوّر (role: 'cam') مش لاعب: بيتفرّج بس، ليه عدد لوحده، وبيدخل حتى والماتش شغّال
      const cam = oneOf(m.role, ['cam']) !== null, why = cam ? Object.keys(this.cams).length >= MAX_CAMS ? 'full' : null : Object.keys(this.players).length >= MAX ? 'full' : this.phase === 'play' ? 'playing' : null; if (why) return this.refuse(c, why);
      const seat = !cam && this.seats.length ? this.seatOf(m) : null, id = c.pid = seat || (cam ? 'c' : 'p') + Math.random().toString(36).slice(2, 8); if (!cam) this.add(id, m.name, c, m, !!seat); else { c.send({ t: 'welcome', id, v: proto() }); this.plug(id, c); } if (cam) { this.cams[id] = { id, name: nameOf(m.name) || 'مصوّر' }; this.lobby(); if (this.phase === 'play') this.post(id, this.snap(this.tm())); } return;   // داخل والماتش شغّال: الوقت والهدف زي اللي راجع
    }
    if (!c.pid || this.conns[c.pid] !== c) return; const now = tm(); this.seen[c.pid] = now; this.held?.wait.delete(c.pid);
    if (m.t === 'bye') { const id = c.pid; this.drop(id); quiet(() => c.close()); return; }
    if (this.players[c.pid]?.away) { this.plug(c.pid, c); this.back(this.players[c.pid], this.tm()); }                          // نفس الوصلة فاقت لوحدها
    if (m.t !== 'up') return this.handle(c.pid, m);
    if (allow(c.ups ||= {}, 'up', now, UPS[0], UPS[1])) for (const x of unpack(m, 'up', 16)) this.handle(c.pid, x);
  }
  // الوصلة اتقفلت من غير bye: اللاعب بيفضل مكانه «بعيد» لحد ما يرجع أو وقته يخلص (tick). المصوّر بيخرج على طول
  gone(c) { this.wake(); const id = c.pid; if (!id || this.closed || this.conns[id] !== c) return; const p = this.players[id]; if (!p) return this.drop(id); this.box[id].stop(); delete this.conns[id]; delete this.box[id]; this.away(p, this.tm()); }
  // بعيد: مابيتشافش ومابيتضربش ومابيضربش. عند الباقيين زي اللي في الدخان (null)، مش زي اللي خرج
  away(p, now) { if (p.away) return; this.unbusy(p.id); p.away = now; p.awayR = tm(); look(p, [], now); p.sw = null; p.rv = null; this.disarm(p); this.lootCut(p, 'away'); this.box[p.id]?.stop(); if (!this.held) this.cast({ t: 'away', id: p.id, on: true, ...p.out && { out: true } }, p.id); this.reseen(now); }
  back(p, now) {
    p.gone += now - p.away; p.away = 0; if (p.alive && !this.held && backGrant(p, now)) p.safe = Math.max(p.safe, now + BACK_SAFE); p.lastHurt = Math.max(p.lastHurt, now);   // الدم مايرجعش من وقت القطع
    this.to(p.id, { ...this.snap(now), ...p.rare && { rare: p.rare } }); if (KEEP_SIG.on) { this.busyTo(p.id); if (this.mid && this.phase !== 'play') this.again(p.id); } this.lootShow(p); if (!this.held) this.cast({ t: 'away', id: p.id, on: false, shield: Math.max(0, p.safe - now) }, p.id); this.reseen(now);   // rare في sync: السلاح النادر اللي معاه عند الحَكَم (taken ممكن تكون تاهت وهو مقطوع)، والعميل بيمشي وراه
  }
  // byTag: نفس الموبايل من صفحة جديدة. المفتاح بيتبدّل والصفحة القديمة بتتقفل برسالة، وإلا الاتنين يفضلوا يشدّوا المكان من بعض
  welcomeBack(c, b, byTag) {
    const p = b && typeof b === 'object' ? this.pl(b.id) : null; if (!p || p.id === 'host' || p.out || !keyOk(p, b.key)) return this.refuse(c, 'gone');
    const old = this.conns[p.id], now = this.tm(); this.held?.wait.delete(p.id); c.pid = p.id; if (byTag) { p.key = newKey(); quiet(() => old?.send({ t: 'bye', why: 'gone' })); } if (!p.away) this.away(p, now); c.send({ t: 'welcome', id: p.id, v: proto(), key: p.key, ...KEEP_SIG.on && { keep: 1, ...byTag && { seat: 1 } } }); this.plug(p.id, c); if (old) quiet(() => old.close()); this.back(p, now);
  }
  // الصورة كاملة للي رجع: المدد الباقية مش ساعة الجهاز
  // في اللوبي بعد ماتش: st (الحالة النهائية زي end). اللي رجع (redial) وend ضاعت منه في الفجوة بيشوف النتيجة كاملة: main.js بيحوّل sync وهو في الماتش لـend
  snap(now) { const play = this.phase === 'play', hold = this.held ? Math.max(WAKE_MIN, WAKE_WAIT - tm() + this.held.up) : 0, L = this.view(); if (play) for (const v of L) { const p = this.players[v.id], left = { smoke: p.hidden - now, shield: p.safe - now, wait: p.alive ? 0 : p.back - now }; for (const k in left) if (left[k] > 0) v[k] = left[k]; } else if (this.mid) for (const v of L) { const s = this.players[v.id].st; if (s) v.st = statsOf(s); }  return { t: 'sync', ...KEEP_SIG.on && { keep: 1 }, mid: this.mid || 0, phase: this.phase, mode: this.mode, duel: this.duel, place: this.where(), rules: this.rules, ...this.lootInfo(), ...this.glow(), goal: this.goal, ...play && { wait: Math.max(0, this.t0 - now) + hold, ...hold && { hold: 1 }, ...now < this.tw && { warm: this.tw - now }, len: Math.max(0, this.t1 - Math.max(now, this.t0)) / 1000 }, players: L, cams: Object.values(this.cams) }; }
  // وصلة لاعب: نبضته، وكل البصمات اللي اتسجّلت قبله. البصمات بتطلع قبل أي حالة، فالعين عمرها ما تحكم من غيرها
  plug(id, c) {
    this.conns[id] = c; this.seen[id] = tm(); this.box[id]?.stop(); this.box[id] = new Box(m => c.open && c.send(m), now => this.sways(id, c, now), undefined, undefined, undefined, tm); this.sigsTo(c);
  }
  sigsTo(c) {
    const all = Object.values(this.players).flatMap(q => Object.entries(q.sigs).map(([by, sig]) => ({ t: 'sig', of: q.id, by, sig })));
    if (net7()) for (const q of Object.values(this.players)) for (const g in q.guests || {}) all.push({ t: 'guest', by: q.id, g: +g, pal: q.guests[g] });   // ألوان الضيوف مع البصمات
    for (let i = 0; i < all.length; i += 8) c.send({ t: 'pulse', m: all.slice(i, i + 8) });
  }
  // نبضة الغرفة: مؤقّت واحد لكل الوصلات
  beat() { this.wake(); const now = tm(); for (const id in this.box) this.box[id].beat(now); if (two7() && this.isHost) { const v = this.mySight(now); if (v) this.handle(this.id, v); } }
  post(id, m) { const b = this.box[id]; if (!b || this.players[id]?.away) return; if (m.t === 'lobby') b.q = b.q.filter(x => x.t !== 'lobby'); b.push(m, hot(m, id)); }   // اللوبي حالة كاملة: آخر واحدة بس
  // اتجاهات الباقيين اللي اتغيّرت من آخر نبضة ليه. الميت واللي في الدخان مابيتبعتش اتجاههم، واللي النت عنده بطيء بياخد الأحداث بس
  sways(id, c, now) {
    if (this.phase !== 'play' || this.held || c.dataChannel?.bufferedAmount > FULL_PIPE) return null; now -= this.off; const b = this.box[id], from = b.swAt || 0; if (now - from < PULSE * .6) return null;
    const l = Object.values(this.players).filter(p => p.id !== id && p.sw && p.swT > from && p.alive && !p.away && now >= p.hidden).map(({ slot, sw }) => [slot, sw.hd, sw.pt, sw.rl, sw.a, sw.s]); if (!l.length) return null;
    b.swAt = now; return { t: 'sway', l };
  }
  // except: معرّف اللي ماينفعش يرجعله حاجته (اللي عملها). 'host' يعني الحَكَم نفسه ماياخدهاش.
  cast(m, except) { for (const id in this.conns) if (id !== except) this.post(id, m); if (except !== 'host') this.apply(m); }
  to(id, m) { if (id === 'host') this.apply(m); else this.post(id, m); }
  // نوع المكان: في اللوبي بيتحسب من العدد لحد ما صاحب الغرفة يختار، ومن أول «ابدأ» ثابت لآخر الماتش حتى لو حد خرج
  where() { return this.phase === 'play' ? this.place : placeOf(this.placePick, Object.keys(this.players).length); }
  // الإحماء تلقائي: 6 لاعبين أو أكتر يفتحه، وأقل يقفله، لحد ما صاحب الغرفة يختار بنفسه (warmPick). الماتش الصغير زي 0.9.1 بالحرف
  lobby() { if (!this.warmPick && this.rules.warm !== autoWarm(Object.keys(this.players).length)) this.rules = { ...this.rules, warm: autoWarm(Object.keys(this.players).length) }; this.cast({ t: 'lobby', mid: this.mid || 0, phase: this.phase, mode: this.mode, duel: this.duel, place: this.where(), rules: this.rules, ...this.lootInfo(), ...this.glow(), players: this.view(), cams: Object.values(this.cams) }); }
  view() { return Object.values(this.players).map(({ id, slot, name, mark, hp, sh, kills, deaths, alive, team, gun, kit, helm, ready, away, rec, lit, lag }) => ({ ...EYE2.beam && { lit, lag }, ...rec && { rec }, id, slot, name, mark, hp, sh, kills, deaths, alive, team, gun, kit, helm, ready, away: !!away })); }   // البصمات مش هنا: رسالة sig لوحدها
  handle(id, m) {
    this.wake(); const p = this.players[id], now = this.tm(), wall = tm(); if (!p) return this.camSays(id, m); if (!sane(m)) return;
    const t = m.t; if (!allow(p.rate, '*', wall, FLOOD[0], FLOOD[1])) { if (t === 'hit') deny(p.st, 'flood'); return; }                  // أي حد بيغرق الرسايل بيتتجاهل
    const lim = t === 'gun' ? GUN_HOST : Object.hasOwn(LIMITS, t) ? hostLimit(LIMITS[t]) : two7() && Object.hasOwn(T2.TWO_LIMITS, t) && hostLimit(T2.TWO_LIMITS[t]); if (lim && !allow(p.rate, t, wall, lim[0], lim[1])) { if (t === 'hit') deny(p.st, 'flood'); return; }
    if (t === 'sig') { const q = this.pl(m.target); if (q && q !== p && validSig(m.sig)) { const sig = m.sig.pal == null ? m.sig : !net7() ? sigPal(m.sig) : (({ pal, ...r }) => { const ok = palOf(pal); return ok ? { ...r, pal: ok } : r; })(m.sig); q.sigs[id] = sig; this.cast({ t: 'sig', of: q.id, by: id, sig }); if (this.busy[id] === q.id) this.unbusy(id); if (net7() && sig.pal) this.guestSweep(); } return; }
    if (t === 'guest') { if (net7()) this.onGuest(p, m); return; }
    if (t === 'mode') { const k = oneOf(m.mode, ['ffa', 'teams', 'duel']); if (k && id === 'host' && this.phase !== 'play') { this.mode = k === 'teams' ? 'teams' : 'ffa'; this.duel = k === 'duel'; this.lobby(); } return; }   // وضع مش معروف مابيغيّرش حاجة
    if (t === 'place') { const w = oneOf(m.place, PLACES); if (w && id === 'host' && this.phase !== 'play') { this.placePick = w; this.lobby(); } return; }
    if (t === 'team') { if (this.phase !== 'play') { const q = id === 'host' ? this.pl(m.target) : this.rules.swap && p; if (q && Object.values(this.players).filter(x => x.team !== q.team).length < MAX_TEAM) { q.team = 1 - q.team; this.lobby(); } } return; }
    if (t === 'kick') { const q = this.pl(m.target); if (id === 'host' && this.phase !== 'play' && q?.away) this.drop(q.id, true); return; }   // صاحب الغرفة بيفضّي خانة حد النت قاطع عنده، وهو بس
    if (t === 'rules') { if (id === 'host' && this.phase !== 'play') { this.rules = cleanRules(m, this.rules, k => !LOCKED.includes(k)); if (flag(m.warm) !== null) this.warmPick = true; if (this.rules.loot) lootNeed(); const a = areaOf(m.area); if (a) this.area = a; if (EYE2.beam && flag(m.beam) !== null) this.wantBeam = m.beam; this.lobby(); } return; }
    if (t === 'rec') { const on = flag(m.on); if (on !== null && on !== p.rec) { p.rec = on; this.cast({ t: 'rec', id, on }); } return; }      // «بيسجّل»: الكل لازم يعرف
    if (t === 'scanning') return this.onScanning(p, m, now); if (t === 'sigdrop') return this.onSigdrop(p, m);
    if (t === 'saw') return this.onSaw(p, m, now);
    if (t === 'call') { if (id === 'host' && this.phase !== 'play' && this.glow().beam && !this.calls.length) { const L = Object.values(this.players).filter(q => q.lit).map(q => q.id); this.calls = [...L, ...L]; } return; }
    if (t === 'start') { if (id === 'host' && this.phase !== 'play') this.begin(); return; }
    // التجهيز: في اللوبي على طول، وفي الماتش مع الرجوع الجاي. «جاهز» علامة للوبي، وصاحب الغرفة هو اللي بيبدأ
    if (t === 'kit') { const k = cleanKit(m); if (!k) return; if (this.phase === 'play') p.want = k; else { p.kit = k; this.cast({ t: 'kit', id, kit: k }); } return; }
    if (t === 'ready') { const on = flag(m.on); if (on !== null && this.phase !== 'play') { p.ready = on; this.cast({ t: 'ready', id, on }); } return; }
    // السلاح اللي في إيده: لازم يكون من تجهيزه، والحَكَم بيرفض ضربة بسلاح غير اللي قاله
    if (t === 'gun') { const w = weaponOf(m.w); if (w && owns(p, w.id)) { p.gun = w.id; this.cast({ t: 'gun', id, w: w.id }, id); } return; }
    if (this.phase !== 'play' || now < this.t0 || this.held) { if (t === 'hit') deny(p.st, this.phase === 'play' && now < this.tw ? 'safe' : 'off'); return; }   // الإحماء: محمي، والعدّ التنازلي بعده «برّه الماتش». القنابل والباقي بيقع هنا كله
    switch (t) {
      case 'heal': if (p.alive && p.med > 0 && p.hp < 100) { p.med--; p.hp = Math.min(100, p.hp + 50); p.rg = 0; this.cast({ t: 'hp', id, hp: p.hp, sh: p.sh, heal: true }); } return;
      case 'ask': return this.onAsk(p, m, now);
      case 'mark': { const k = p.alive && this.mode === 'teams' && cleanMark(m); if (k) for (const q of Object.values(this.players)) if (q !== p && this.mates(p, q)) this.to(q.id, { t: 'mark', id, ...k }); return; }
      case 'open': { const o = this.rules.loot && cleanOpen(m); if (o) this.onOpen(p, o, now); return; }
      case 'arm': return this.onArm(p, m);
      case 'revive': return this.onRevive(p, m, now);
      case 'toss': return this.onToss(p, m, now);
      case 'smoke': if (p.alive && stocked(p, 'smoke')) { p.tac--; p.hidden = now + SMOKE.ms; this.cast({ t: 'smoke', id, ms: SMOKE.ms }); this.reseen(now); } return;
      case 'unsmoke': this.unsmoke(p, now); return;
      case 'boom': return this.boom(p, m, now);
      case 'hit': return this.onHit(p, m, now);
      case 'shot': return this.onShot(p, m);
      case 'near': return this.onNear(p, m);
      case 'sway': { const w = this.rules.sway && p.alive && cleanSway(m); if (w) { p.sw = w; p.swT = now; if (id !== 'host' && now >= p.hidden) this.apply({ t: 'sway', l: [[p.slot, w.hd, w.pt, w.rl, w.a, w.s]] }); } return; }
      case 'view': if (two7()) this.onView(p, m, now); return;
      case 'probe': if (two7()) this.onProbe(p, m, now); return;
      case 'see': look(p, p.alive ? cleanSees(m.ids, p, k => !!this.pl(k)) : [], now); { const f = p.sees.filter(k => !this.mates(p, this.players[k])).at(-1); if (f) p.foe = f; } this.reseen(now); return;
    }
  }
  // بدأ يجهّز رمية (القنبلة بتبان في كفّه عند الباقيين)، أو سابها. لو وقع أو بِعد أو خرج: النهاية بتطلع من هنا لوحدها
  onArm(p, m) {
    const on = flag(m.on), kind = oneOf(m.kind, ARMS); if (on === null || !kind) return; if (!on) return this.disarm(p);
    if (!p.alive || !stocked(p, kind)) return; p.arm = kind; this.cast({ t: 'arm', id: p.id, kind, on: true }, p.id);
  }
  disarm(p) { if (!p.arm) return; const kind = p.arm; p.arm = null; this.cast({ t: 'arm', id: p.id, kind, on: false }, p.id); }
  // رمية: frag من عددها، والفلاش من عدد المعدّة. الدخان مالوش رمية (بيقع تحت رجل صاحبه) ورسالته smoke. hd وd: هتقع فين من عند الرامي
  onToss(p, m, now) {
    const kind = oneOf(m.kind, NADES); if (!kind || !p.alive || !stocked(p, kind)) return;
    p[kind === 'frag' ? 'frag' : 'tac']--; p.air[kind] = now; p.arm = null; this.cast({ t: 'toss', id: p.id, kind, ...spotOf(m) }, p.id);              // toss نفسها نهاية «بيجهّز»
  }
  // الهدف لازم يكون الرامي أو زميله بلّغ إنه شايفه قريب (spotted)، وإلا بيتشال من الانفجار كله.
  // الرامي بيقول مين كان قريب من الانفجار وعلى كام متر، والضرر وقوة العمى بيتحسبوا هنا. مرة واحدة لكل قنبلة، ومن غير زميل ولا لاعب لسه راجع
  boom(p, m, now) {
    const kind = oneOf(m.kind, NADES), at = kind && p.air[kind], dt = now - at; if (!at || dt <= AIR[0] || dt >= AIR[1] || !Array.isArray(m.hits)) return; p.air[kind] = 0;
    const team = Object.values(this.players).filter(r => r === p || this.mates(p, r)), near = new Map(m.hits.slice(0, MAX).map(h => [h?.target, h]).filter(([k]) => k === p.id || team.some(r => spotted(r, k, now))));
    this.cast({ t: 'boom', id: p.id, kind, ...spotOf(m.at), ids: [...near.keys()].filter(k => this.pl(k)) }, p.id);   // ids: دول بيجيلهم hp أو flash، فمايرسموش انفجارين
    for (const k of near.values()) {
      const q = this.pl(k?.target), d = num(k?.d, 0, 99, 99); if (!q || q === p || !q.alive || q.away || now < q.safe || this.mates(p, q)) continue;
      if (kind === 'frag') this.hurt(p, q, blast(d), 'frag', 'body', now, { part: 'chest' }); else this.blind(p, q, dazzle(d), now);
    }
  }
  // الفلاش بيوصل للي اتعمى وللي رماه بس (يعرف إنه جاب نتيجة)
  blind(p, q, power, now) {
    if (!(power > 0) || !allow(q.rate, 'blind', now, BLIND[0], BLIND[1])) return;
    const m = { t: 'flash', id: q.id, from: p.id, power: Math.round(power * 100) / 100, ms: FLASH.ms }; this.to(q.id, m); this.to(p.id, m);
  }
  onHit(p, m, now) {
    // كل رفض بيتعدّ بسببه في p.st.deny (للتقرير بس). الترتيب بيحدد اسم السبب، والقبول زي ما كان
    const q = this.pl(m.target), w = weaponOf(m.w), no = k => { deny(p.st, k); };
    const why = !q || q === p ? 'who' : !w ? 'gun' : !p.alive ? 'dead' : this.mates(p, q) ? 'mate' : !q.alive ? 'down' : q.away ? 'away' : now < q.safe ? 'safe' : now < q.hidden ? 'smoke' : null; if (why) return no(why);
    if (p.gun && p.gun !== w.id) return no('gun');                       // مش السلاح اللي في إيده
    const h = cleanHit(m, w); if (!h) return no('shape'); const k = cleanLock(m, !!this.glow().beam, net7()); if (!k || (k.lock === 'place' && this.where() !== 'private')) return no('lock');   // «كلنا لاعبين» مش حجة في مكان فيه ناس
    // ضربة معلّقة لحد ما النور قال ده مين: بتتحسب بوقت الطلقة نفسها. ميت أو محمي وقتها = مرفوضة، ونفس الطلقة ماتتحسبش مرتين
    const at = now - k.age; if (at < q.safe || at < this.t0) return no(at < this.tw || at >= this.t0 ? 'safe' : 'off');
    // PROTO 7: حقول two (مفتاح واحد، بند 1). التكرار بـk (بند 6). كل ضربة فيها two بيتسجّل حكمها «كأنها 'see'» من غير ما يغيّر حاجة (وضع التسجيل، بند 10)
    const x = two7() && m.two != null ? T2.cleanTwo(m.two) : null, sl = k.lock === 'see' || k.lock === 'mem'; if (two7() && (m.two != null && !x || sl && !x)) return no('shape');
    const dup = sl ? T2.dupK(p.ks ||= [], x.k) : x && x.k !== null && (p.ks || []).includes(x.k);   // التكرار بيرفض 'see'/'mem' بس. الضربة العادية بتكمّل زي النهارده، والتكرار بيتكتب في السجل
    if (sl && dup) { this.to(p.id, { t: 'nope', k: x.k, target: q.id, why: 'dup', lock: k.lock }); return no('fast'); }
    const v = x && this.verdict(p, q, sl ? k.lock : 'see', x, h, at); if (x) this.rec(p, q, (k.lock || '-') + (dup ? '+dup' : ''), x, h, at, v);
    if (sl && !T2.SEE.accept) { this.to(p.id, { t: 'nope', k: x.k, target: q.id, why: v.why ?? 'rec', lock: k.lock }); return no('lock'); }   // تسجيل بس: 'see'/'mem' مابيغيّروش ضرر
    const g = fireGate(this.last[p.id], w, at); if (g === null || (this.glow().beam && !onceOnly(p, at, 60000 / w.rpm, k.age > 0))) return no('fast'); this.last[p.id] = g;   // يمنع الضرب الأسرع من السلاح. حساب واحد للمباشر والمعلّق، وإلا المعلّق يبقى سلاح تاني. onceOnly بيسجّل كل طلقة، لكن بيرفض المعلّقة بس (age > 0) لو at بتاعها اتسجّل: المباشر at بتاعه لحظة الوصول، فضربتين شرعيتين في نفس النبضة at واحد، وfireGate هو حد المعدّل ليهم
    if (sl && v.why) { this.to(p.id, { t: 'nope', k: x.k, target: q.id, why: v.why, lock: k.lock }); return no('lock'); }   // الحكم من الطرفين (هـ8، SEE.accept): الحَكَم بيختار من السطور كلها
    if (h.part === 'phone' && k.lock === 'beam' && this.beams.some(b => b.slot === k.slot && b.id === q.id && b.seen.get(p.id))) h.zone = 'head';   // الموبايل قدام الوش: الضربة على مكان الومضة راس
    countHit(p.st, h); this.unsmoke(p, now); this.lootCut(p, 'shot'); const { zone, popped } = helmet(q, h.zone);
    this.hurt(p, q, damage(w, zone, h.dist, h.n) * (K ? K.boost(p, now) : 1), w.id, zone, now, { ...h, popped });   // boost: «ضرر مضاعف» من اللوت، و1 من غيره
  }
  // ---- الحكم من الطرفين (PROTO 7، js/rules/two.js). net7 مقفول: محدش بيناديهم ----
  // view: اللاعب شايف مين (لحد 7). بيتحفظ تاريخ SEE.keep، وt = وقت الملاحظة بساعة الحَكَم (الوصول ناقص ms)
  onView(p, m, now) {
    if (p.away) return; const v = T2.cleanView(m, s => Object.values(this.players).find(q => q.slot === s && q !== p && q.alive && !q.away)?.id || null); if (!v) return;
    const ms = Math.max(0, ...[...v.rows.values()].map(r => r.ms)), t = now - ms; T2.keep(p.vh ||= [], { t, got: now, a: v.a, rows: v.rows }, now); for (const id of v.rows.keys()) (p.saw ||= {})[id] = t;
  }
  // حكم الحَكَم (judge في two.js) على ضربة ض على q وقت الطلقة at. lk: 'see' أو 'mem'. x: حقول two. h: { hd, dist } من الضارب
  // السطور: أقرب ملاحظة عن ض من كل لاعب (والميت الواقف) حوالين at. known: اللي في view ض نفسه وقتها وa مش عليهم. بيرجّع { id } أو { why, by }، وrows للسجل
  verdict(p, q, lk, x, h, at) {
    const P = Object.values(this.players), idOf = s => P.find(o => o.slot === s && o !== p)?.id, alt = x.alt.map(idOf).filter(Boolean);
    if (x.over) return { why: 'crowd', rows: [] };   // alt أطول من SEE.alt: شبيهين كتير
    if (lk === 'mem') { const why = T2.memWhy(this.where(), this.lastSaw(p, q.id, at), at, alt.filter(id => id !== q.id)); return why ? { why, rows: [] } : { id: q.id, rows: [] }; }
    if (this.where() !== 'private') return { why: 'pub', rows: [] };   // الشهادة مابتفرّقش لاعب من غريب (net7sim): في المكان الخاص بس
    const shot = { pt: x.pt, px: x.px, pm: x.pm, nc: x.nc, dq: x.dq, hd: h.hd, dist: h.dist, duel: P.length === 2 }, rows = []; let late = false;   // duel: لاعبين بس (المصوّرين في this.cams برّه العدّ)، من الحَكَم مش من الضارب
    for (const o of P) {
      if (o === p || o.away) continue; const r = T2.near(o.vh?.filter(v => v.rows.has(p.id)), at);
      if (!r.v) { if (o === q && r.late) late = true; continue; } rows.push({ id: o.id, ...r.v.rows.get(p.id), a: r.v.a == null ? null : r.v.a === p.id, dead: !o.alive, gap: Math.round(r.v.t - at) });
    }
    const mv = T2.near(p.vh, at).v, known = new Set(mv ? [...mv.rows.keys()].filter(id => id !== mv.a) : []);
    const v = T2.judge(shot, q.id, rows, { known, alt }); if (v.why === 'nosee' && late) v.why = 'late'; v.rows = rows; return v;
  }
  // سطر في «انسخ النتيجة»: أرقام وخانات بس، لحد SEE.log، وبيتمسح مع begin
  rec(p, q, lk, x, h, at, v) {
    const L = this.twoLog ||= [], sl = id => this.players[id]?.slot ?? '-', n = (a, d = '-') => a ?? d;
    L.push({ t: r1((at - (this.t0 || at)) / 1000), k: x.k, by: p.slot, tg: q.slot, lk, v: v.why ?? 'ok', x: v.by ? sl(v.by) : null, s: [n(x.pt), n(h.hd), n(h.dist), n(x.px), n(x.pm), n(x.nc), x.dq ? 1 : 0], alt: x.alt, r: v.rows.map(r => [sl(r.id), r.el, n(r.az), r.d, r.a == null ? 0 : r.a ? 1 : 2, r.dead ? 1 : 0, r.gap]) });
    if (L.length > T2.SEE.log) L.shift();
  }
  // probe (وضع التسجيل): ضربة كانت هتبقى 'see' أو 'mem' (العين مش متأكدة مين). مابتلمسش الضرب خالص: حد معدّل لوحدها، ومن غير fireGate ولا ضرر. الرد nope (why = السبب أو rec = كان هيتقبل)
  onProbe(p, m, now) {
    if (this.phase !== 'play' || !p.alive) return; const q = this.pl(m.target), x = T2.cleanTwo(m.two), lk = oneOf(m.lock, ['see', 'mem']); if (!q || q === p || !x || !lk) return;
    if (T2.dupK(p.ks ||= [], x.k)) return this.to(p.id, { t: 'nope', k: x.k, target: q.id, why: 'dup', lock: lk });
    const h = { hd: heading(m.hd), dist: num(m.dist, 0, 200) }, at = now - x.age, v = this.verdict(p, q, lk, x, h, at); this.rec(p, q, 'p' + lk, x, h, at, v);
    this.to(p.id, { t: 'nope', k: x.k, target: q.id, why: v.why ?? 'rec', lock: lk });
  }
  // آخر مرة الضارب شاف id (see أو view) لحد وقت الطلقة، أو null
  lastSaw(p, id, at) { const L = [p.sees?.includes(id) ? at : null, p.spot?.[id], p.saw?.[id]].filter(isNum); return L.length ? Math.max(...L) : null; }
  // ألوان الضيف: g من 0 لـ3 لكل لاعب، pal بشكل validPal أو null يمسحه. للكل، وبتتمسح مع end زي البصمات
  // بيرجّع سبب الرفض (للاختبار) أو undefined. المسح (pal null) مسموح دايمًا. by عند الحَكَم = المرسل نفسه (لاعب في this.players، المصوّر بيروح camSays)
  onGuest(p, m) {
    const g = Number.isInteger(m.g) && m.g >= 0 && m.g <= 3 ? m.g : null, pal = m.pal == null ? null : palOf(m.pal); if (g === null || pal === undefined) return 'shape'; const G = p.guests ||= Object.create(null);
    if (!pal) { if (!Object.hasOwn(G, g)) return 'none'; delete G[g]; this.cast({ t: 'guest', by: p.id, g, pal }); return; }
    const why = this.guestNo(p, g, pal); if (why) return why; G[g] = pal; p.gAdd = (p.gAdd || 0) + 1; this.cast({ t: 'guest', by: p.id, g, pal });
  }
  guestNo(p, g, pal) {
    if (this.players[p.id] !== p) return 'by'; if (this.where() !== 'private') return 'pub'; if (!(WIDE > 0)) return 'tol';   // من غير سماح العين (who.js) مانقدرش نقيس الشبه
    const L = Object.values(this.players), has = Object.hasOwn(p.guests || {}, g), n = q => Object.keys(q.guests || {}).length;
    if (!has && n(p) >= GUEST.mine) return 'mine'; if (!has && L.reduce((s, q) => s + n(q), 0) >= GUEST.room) return 'room';
    for (const q of L) for (const by in q.sigs || {}) { const P = q.sigs[by]?.pal; if (validPal(P) && Math.max(like(pal, P), like(P, pal)) >= GUEST.alike) return 'alike'; }
  }
  // أول الماتش: المكان اتحدد. ضيف اتسجّل واللوبي كان خاص والماتش عام، أو بقى شبه لاعب اتصوّر بعده = بيتمسح عند الكل
  guestSweep() {
    for (const p of Object.values(this.players)) for (const g of Object.keys(p.guests || {})) { const pal = p.guests[g]; delete p.guests[g]; if (this.guestNo(p, +g, pal)) this.cast({ t: 'guest', by: p.id, g: +g, pal: null }); else p.guests[g] = pal; }
  }
  // المصوّر مابيبعتش غير rec: «بيصوّر» عند الكل زي أي لاعب. أي حاجة تانية منه بتتتجاهل
  camSays(id, m) { const c = Object.hasOwn(this.cams, id) && this.cams[id], on = c && m?.t === 'rec' ? flag(m.on) : null; if (on === null || on === !!c.rec || !allow(this.camRate ||= {}, id, tm(), 4, 1000)) return; c.rec = on; this.cast({ t: 'rec', id, on }); }
  // طلقة للصوت ونار سلاح الخصم عند الباقيين. اللي ضرب مايرجعلوش صداها.
  onShot(p, m) {
    const w = weaponOf(m.w); if (!w || !p.alive || (p.gun && p.gun !== w.id)) return; p.st.shots += int(m.n, 1, 12, 1); this.lootCut(p, 'shot');
    this.cast({ t: 'shot', id: p.id, w: w.id, hd: heading(m.hd) }, p.id);
  }
  // طلقة عدّت جنب خصم من غير ما تصيبه: الصفير بيتبعت للمستهدف بس
  onNear(p, m) {
    if (!this.rules.near) return; const q = this.pl(m.target), miss = isNum(m.miss) && m.miss >= 0 && m.miss <= .6 ? m.miss : null; if (!q || q === p || !p.alive || !q.alive || miss === null || this.mates(p, q)) return;
    this.to(q.id, { t: 'near', id: p.id, target: q.id, miss: Math.round(miss * 100) / 100, hd: heading(m.hd), side: isNum(m.side) && m.side < 0 ? -1 : 1 });
  }
  // مين شايف مين: كل لاعب بيتبلّغ بعدد الخصوم الشايفينه لما يتغيّر، والدم بيرجع لو صفر 4 ثواني
  reseen(now) {
    if (this.phase !== 'play') return; const L = Object.values(this.players), n = seenCounts(L, now, (a, b) => this.mates(a, b));
    for (const q of L) { const k = n[q.id] || 0; const lock = this.glow().beam ? L.filter(p => p !== q && p.alive && now - (p.locks?.[q.id] ?? -Infinity) < LOCK_MS).length : 0; if (k !== q.n || lock !== (q.lockN || 0)) { if (k !== q.n) q.unseenAt = k ? null : now; q.n = k; q.lockN = lock; this.to(q.id, { t: 'seen', id: q.id, n: k, ...this.glow().beam && { lock } }); } }
  }
  unsmoke(p, now) { if (p.hidden > now) { p.hidden = 0; this.cast({ t: 'smoke', id: p.id, ms: 0 }); this.reseen(now); } }
  // x: { part, hd, dist, last, ads, popped } من الضربة. الدرع بياخد الأول. pop في الرسالة: الخوذة طارت بالضربة دي.
  hurt(p, q, dmg, w, zone, now, x = {}) {
    if (dmg <= 0 || this.phase !== 'play') return; this.lootCut(q, 'hit'); const part = x.part || null, hd = x.hd ?? null, dist = x.dist ?? null, { dmg: d, sdmg } = absorb(q, dmg, weaponOf(w)?.shieldK);
    p.st.dmg += d + sdmg; q.lastHurt = now; q.rg = 0; logHit(q, part || (zone === 'head' ? 'head' : zone === 'limb' ? 'legL' : 'chest'), d + sdmg);
    this.cast({ t: 'hp', id: q.id, hp: q.hp, sh: q.sh, from: p.id, dmg: d, sdmg, zone, part, w, hd, dist, ...x.popped && { pop: true }, ...x.via && { via: x.via } });
    if (!q.hp) this.kill(p, q, w, zone, now, { part, hd, dist, last: x.last, ads: x.ads, via: x.via });
  }
  kill(p, q, w, zone, now, x) {
    q.alive = false; q.deaths++; p.kills++; p.streak = (p.streak || 0) + 1; p.st.best = Math.max(p.st.best, p.streak); q.streak = 0; const teams = this.mode === 'teams', wait = teams && this.rules.revive ? teamWait(Object.values(this.players).filter(z => !z.out)) : RESPAWN; q.back = now + wait; look(q, [], now); q.hidden = 0; q.scout = 0; q.raid = null; q.double = 0; q.rare = null; if (!owns(q, q.gun)) q.gun = q.kit.main; this.disarm(q);
    const revenge = this.rules.revenge && p.nemesis === q.id; if (revenge) { p.nemesis = null; p.st.revenge++; } q.nemesis = p.id;       // التار: اللي وقّعك يتعلّم
    this.cast({ t: 'kill', from: p.id, to: q.id, w, zone, part: x.part, dist: x.dist, hd: x.hd, left: p.alive ? p.hp : 0, kills: p.kills, streak: p.streak, medals: this.rules.medals ? medals({ w, zone, dist: x.dist, last: x.last, ads: x.ads }, p.streak, revenge) : [], wait, hits: hitsOf(q), ...x.via && { via: x.via } });
    this.reseen(now); this.reward(p, now);
    const sum = teams ? Object.values(this.players).reduce((s, z) => s + (z.team === p.team ? z.kills : 0), 0) : p.kills; if (sum >= this.goal) this.end();
  }
  // ---- نور الموبايل (js/rules/light.js). EYE2.beam مقفول: glow() فاضية، فمفيش حقل ولا رسالة ولا حساب ----
  glow() { return EYE2.beam ? { beam: this.wantBeam && !Object.values(this.players).some(p => p.calm) } : {}; }
  flare(q, now, lobby) { const slot = ++this.beamN; this.beamAt = q.beamAt = now; this.beams = this.beams.filter(b => now - b.at < KEEP); this.beams.push({ slot, id: q.id, at: now, seen: new Map(), lobby }); this.cast({ t: 'beam', slot, id: q.id, in: BEAM.in, ms: BEAM.ms, ...lobby && { lobby } }); }
  onAsk(p, m, now) { if (!this.glow().beam || !p.alive || now - this.beamAt < BEAM.every) return; const q = pick(p, askOf(m), Object.values(this.players), now); if (q) this.flare(q, now); }
  onSaw(p, m, now) {
    if (!this.glow().beam) return; const s = cleanSaw(m), b = s && this.beams.find(b => b.slot === s.slot), q = b && this.players[b.id]; if (!q || q === p || b.seen.has(p.id) || now - b.at > 2500) return;
    b.seen.set(p.id, s.ok); if (!s.ok) return; (p.locks ||= {})[q.id] = now; if (b.lobby) { (q.lags ||= []).push(s.dt); q.lag = Math.round(median(q.lags)); } this.reseen(now);
  }
  // كل لفّة: نبضات اللوبي بالدور، وحساب النبضات اللي خلص وقتها لصمّام الأمان
  shine(now) {
    if (!this.glow().beam) { this.calls = []; return; }
    for (const b of this.beams) if (!b.done && now - b.at > 2500) { b.done = true; const q = this.players[b.id]; if (q && b.seen.size) tally(q, [...b.seen.values()].some(Boolean)); }
    if (this.calls.length && now - this.beamAt >= BEAM.every) { const q = this.players[this.calls.shift()]; if (q) this.flare(q, now, true); if (!this.calls.length) this.lobby(); }
  }
  // السلاسل: 3 رادار، 5 درع كامل، 7 غارة على آخر خصم شافه (لو مالوش حد: بتستنى). الرادار مالوش رسم من غير «مؤشر الاتجاه»، فمابيتدّاش
  reward(p, now) {
    const kind = this.rules.streaks && p.alive && STREAKS[p.streak]; if (!kind || kind === 'scout' && !this.rules.compass) return;
    if (kind === 'raid') { p.raid = { till: now + RAID.wait }; return this.raid(p, now); }
    if (kind === 'armor') { p.sh = VESTS[p.kit.vest].sh; this.cast({ t: 'hp', id: p.id, hp: p.hp, sh: p.sh, heal: true }); } else { p.scout = now + SCOUT_MS; p.ping = now; }
    this.cast({ t: 'streak', id: p.id, kind, ms: kind === 'scout' ? SCOUT_MS : 0 });
  }
  raid(p, now) {
    const R = p.raid, can = q => q && q !== p && q.alive && !q.away && !this.mates(p, q); if (!R) return;
    if (!R.at) { const q = this.pl(p.foe); if (now > R.till) p.raid = null; else if (can(q) && now >= q.hidden) { R.at = now + RAID.warn; R.id = q.id; this.cast({ t: 'streak', id: p.id, kind: 'raid', ms: RAID.warn, target: q.id }); } return; }
    if (now < R.at) return; p.raid = null; const q = this.pl(R.id); if (can(q) && now >= q.safe && now >= q.hidden) this.hurt(p, q, RAID.dmg, 'frag', 'body', now, { part: 'chest', via: 'raid' });
  }
  // زميلي واقع وعلامتي عليه: نداء كل نص ثانية، وبعد 3 ثواني بيقوم بنص الدم وباللي كان معاه
  onRevive(p, m, now) {
    const q = this.pl(m.target); if (!this.rules.revive || !q || q === p || !p.alive || q.alive || q.away || !this.mates(p, q)) return; if (!reviveStep(p, q.id, now)) return;
    Object.assign(q, { alive: true, hp: REVIVE.hp, sh: 0, safe: now + REVIVE.safe, log: [], sees: [], n: 0, unseenAt: now, lastHurt: now, rg: 0 }); p.st.revives++; this.cast({ t: 'revived', id: q.id, by: p.id, hp: q.hp, sh: 0, shield: REVIVE.safe }); this.reseen(now);
  }
  // ---- اللوت (js/rules/loot.js). rules.loot مقفول: مفيش صندوق ولا حقل ولا رسالة ولا Math.random زيادة ----
  lootInfo() { return this.rules.loot ? { area: this.area } : {}; }
  // صندوق واحد في الوقت: الجديد بيشيل القديم لو ماحدش أخده. كل لاعب بياخد خطواته (المتأخر أقرب)، والمصوّر الرقم الأساسي
  lootTick(now) {
    if (!this.rules.loot || now < this.t0) return; if (!K) return lootNeed(); if (this.lootAt < 0) this.lootAt = K.after(this.t0, DROPS.first); const L = Object.values(this.players);   // lootAt -1: الملف ماكانش وصل وقت begin
    if (this.lootAt && now >= this.lootAt) { for (const p of L) this.lootCut(p, 'gone'); const d = this.lootD = K.newDrop(++this.lootN, now, this.area, L, this.mode === 'teams'); this.lootAt = K.after(now, DROPS.every); for (const p of L) this.lootShow(p); for (const id in this.cams) this.post(id, K.dropMsg(d)); }
    const d = this.lootD, p = d && !d.by && L.filter(p => p.open?.id === d.id && now - p.open.at >= DROPS.open).sort((a, b) => a.open.at - b.open.at)[0]; if (p) this.lootTake(p, d, now);
  }
  lootShow(p) { const d = this.lootD; if (this.rules.loot && this.phase === 'play' && d && !d.by) this.to(p.id, K.dropMsg(d, p)); }
  // open { id, steps, on }: بيبدأ يفتح لما يكون وصل (خطواته كفاية، ومش أسرع من 3 في الثانية من ساعة ما نزل). الفتح بيكشفه من الدخان
  onOpen(p, o, now) {
    if (!p.alive || p.away) return; if (!o.on) return this.lootCut(p, 'stop'); if (p.open?.id === o.id) return;
    const d = this.lootD, why = K ? K.openWhy(d, p, o, now) : 'gone'; if (why) return this.to(p.id, { t: 'open', id: o.id, by: p.id, on: false, why });
    this.unsmoke(p, now); p.open = { id: d.id, at: now }; this.cast({ t: 'open', id: d.id, by: p.id, on: true, ms: DROPS.open });
  }
  // الفتح بيتقطع: stop ساب، hit اتضرب، shot ضرب، away النت قطع أو خرج، taken حد سبقه، gone صندوق جديد نزل مكانه
  lootCut(p, why) { const o = p?.open; if (!o) return; p.open = null; this.cast({ t: 'open', id: o.id, by: p.id, on: false, why }); }
  // أول واحد كمّل ثانيتين ياخده، والباقي بيتقطع عليهم
  lootTake(p, d, now) {
    d.by = p.id; p.open = null; for (const q of Object.values(this.players)) if (q.open?.id === d.id) this.lootCut(q, 'taken');
    const what = K.fit(p, d.what), hp = K.give(p, what, now); this.cast({ t: 'taken', id: d.id, by: p.id, what }); if (hp) this.cast({ t: 'hp', id: p.id, hp: p.hp, sh: p.sh, heal: true });
  }
  begin() {
    if (!this.enough()) return; this.thaw(); this.holdSum = 0; this.mid = (this.mid || 0) + 1; this.place = this.where(); this.phase = 'play'; const warm = warmOf(this.rules), t = this.tm(); this.tw = warm ? t + warm : 0; this.t0 = t + warm + 4000; this.t1 = this.t0 + LEN * 1000; this.last = {}; this.calls = []; this.goal = goalOf(this.mode, Object.keys(this.players).length); this.lootD = null; this.lootN = 0; this.lootAt = !this.rules.loot ? 0 : K ? K.after(this.t0, DROPS.first) : (lootNeed(), -1);
    for (const p of Object.values(this.players)) { Object.assign(p, { kills: 0, deaths: 0, streak: 0, nemesis: null, spot: null, sw: null, swT: 0, gone: 0, backAt: null, backN: 0, st: newStats(), foe: null, scout: 0, raid: null, fired: [], locks: {}, open: null, double: 0, rare: null }); if (p.away) { p.away = this.tm(); p.awayR = tm(); } fresh(p, this.t0 + 1000); } this.scanAt = Object.create(null);
    if (net7()) { for (const p of Object.values(this.players)) Object.assign(p, { vh: [], saw: {}, ks: [] }); this.twoLog = []; this.guestSweep(); const L = Object.values(this.players).filter(p => p.gAdd || Object.keys(p.guests || {}).length); this.guestSum = L.map(p => `${p.slot}:${Object.keys(p.guests || {}).length}/${p.gAdd || 0}`).join(' '); for (const p of L) p.gAdd = 0; }   // للسجل: كام ضيف مع كل لاعب أول الماتش / كام اتبعت منه في اللوبي   // الشهادة والسجل عمرهم ماتش واحد (السجل بيفضل لحد الماتش الجاي عشان «انسخ النتيجة» آخر الماتش)
    this.cast({ t: 'start', mid: this.mid, wait: 4000 + warm, ...warm && { warm }, len: LEN, mode: this.mode, place: this.place, rules: this.rules, ...this.lootInfo(), ...this.glow(), goal: this.goal, players: this.view().map(v => ({ ...v, shield: Math.max(0, this.players[v.id].safe - this.tm()) })) });   // shield: حماية أول الماتش الباقية بالمللي، زي snap. حقل زيادة: النسخة القديمة بتتجاهله
  }
  // KEEP_SIG مفتوح: البصمات (ألوان اللاعيبة) بتفضل لحد قفل الغرفة، وkeep في الرسالة بتقول للضيف. ألوان الضيوف (guests) بتتمسح في الحالتين
  // مقفول: البصمة عمرها ماتش واحد: بتتمسح هنا وعند كل لاعب مع رسالة end (apply)، والريماتش بيعدّي على التصوير من الأول
  end(abort) { if (this.phase !== 'play') return; this.thaw(); this.phase = 'lobby'; this.lootD = null; for (const p of Object.values(this.players)) { if (!KEEP_SIG.on) p.sigs = {}; if (p.guests) p.guests = {}; if (p.vh) p.vh = []; p.ready = false; if (p.want) { p.kit = p.want; p.want = null; } } if (!KEEP_SIG.on) { this.seats = []; this.saved = []; } this.cast({ t: 'end', ...KEEP_SIG.on && { keep: 1 }, ...abort && { abort }, mode: this.mode, duel: this.duel, place: this.where(), players: this.view().map(v => ({ ...v, st: statsOf(this.players[v.id].st) })) });
    const out = Object.values(this.players).filter(p => p.out); if (out.length) { for (const p of out) { this.save(p, p.outAt); delete this.players[p.id]; delete this.last[p.id]; } for (const p of Object.values(this.players)) for (const q of out) delete p.sigs[q.id]; this.lobby(); } if (KEEP_SIG.on) for (const id in this.conns) this.again(id); }   // اللي خرج وسابله قتلات: النتيجة خدت نقطه، واللوبي من غيره
  tick() {
    this.wake(); const now = this.tm(), wall = tm(), dt = Math.min(1000, Math.max(0, now - (this.tg || now))); if (wall - (this.tt || wall) > 1500) for (const id in this.seen) this.seen[id] = Math.max(this.seen[id], wall - MUTE + 1000); this.tt = wall; this.tg = now;   // صفحتي كانت نايمة: رسايلهم لسه في السكة
    for (const id in this.conns) if (wall - this.seen[id] > MUTE) { const p = this.players[id]; if (p) this.away(p, now); else { const c = this.conns[id]; this.drop(id); quiet(() => c.close()); } }
    for (const p of Object.values(this.players)) if (p.away && !p.out && tooLong(p, now, this.phase === 'play')) { const c = this.conns[p.id]; this.drop(p.id); quiet(() => c?.close()); }
    for (const s of this.seats) if (!KEEP_SIG.on || wall - s.at > SEAT_MS) this.forgetSeat(s); for (const by in this.scanAt) if (now - this.scanAt[by] > BUSY_MS) this.unbusy(by);
    if (this.held) { const h = this.held, t = wall - h.up; if (t >= WAKE_MIN && (!h.wait.size || t >= WAKE_WAIT)) this.resume(); return; }
    this.shine(now); if (this.phase !== 'play') return; if (now > this.t1) return this.end();
    for (const p of Object.values(this.players)) if (!p.alive && !p.away && now > p.back) { fresh(p, now + SHIELD); this.cast({ t: 'spawn', id: p.id, hp: p.hp, sh: p.sh, shield: SHIELD, team: p.team, kit: p.kit }); }
    this.reseen(now); this.lootTick(now);
    for (const p of Object.values(this.players)) { if (p.raid) this.raid(p, now); if (this.phase !== 'play') return; if (p.scout > now && now >= p.ping && this.rules.compass) { p.ping = now + SCOUT_STEP; this.to(p.id, { t: 'radar', l: radar(p, Object.values(this.players), now, (a, b) => this.mates(a, b)) }); } }
    if (now >= this.t0 && this.rules.heal) for (const p of Object.values(this.players)) { const g = p.away ? 0 : regen(p, now, dt); if (g) { p.hp += g; this.cast({ t: 'hp', id: p.id, hp: p.hp, sh: p.sh, heal: true, regen: true }); } }
  }
  // نسخة اللعبة اللي على كل موبايل. القايمة بتتحدّث بالأرقام المطلقة بس، عشان main.js يكمّل زي ما هو.
  apply(m) {
    // mid: رقم الماتش عند الحَكَم. sync بـmid غير اللي أعرفه = فاتني ماتش (start أو end ضاعوا وأنا قاطع): بتتعامل كبداية ماتش جديد، أو كنهاية ليه لو خلص (kills وdeaths في القايمة هي النتيجة). صاحب غرفة 0.9.2 مابيبعتش mid فمفيش أثر
    if (!this.isHost && Number.isInteger(m.mid)) { const was = this.mid; if (m.mid < was) return; if (was === undefined || m.t !== 'lobby') this.mid = m.mid; if (m.t === 'sync' && was !== undefined && was !== m.mid) m = { ...m, t: m.phase === 'play' ? 'start' : m.mid === this.ended ? 'sync' : 'end', rejoin: true }; }
    // نتيجة الماتش مرة واحدة: end مكررة مابتوصلش للشاشة (عدّاد المكسب كان بيزيد مرتين، والشاشة بترجع للنتيجة)، والحالة والمسح بيتنفذوا عادي. الحَكَم مابيبعتش mid مع end (السلك زي 0.9.4)، فـended = رقم آخر نتيجة:
    // بلعب = رقم الماتش اللي بلعبه. مش بلعب (start ضاعت): نفس محتوى آخر نتيجة = مكررة، وغير كده ماتش جديد = اللي بعد آخر رقم. المحتوى هو الآمن لأن المكررة نفس الرسالة بالحرف، والغلط الوحيد: ماتش start بتاعته ضاعت وطلع بنفس القتلات والطلقات بالظبط.
    // ended تخمين، فمابتلمسش mid (رسايل اللوبي بتتساب لو رقمها أقل من mid)، وأي دليل إن فيه ماتش شغّال بيمسحها
    let dup = false; if (!this.isHost && (m.t === 'start' || m.phase === 'play')) this.ended = this.endKey = undefined; if (!this.isHost && (m.t === 'start' || m.t === 'sync' && m.phase === 'play')) this.goAt = tm() + (m.wait || 0) - (m.hold ? WAKE_WAIT : 0);   // goAt: الماتش بيبدأ عندي إمتى
   
    if (!this.isHost && m.t === 'end' && this.mid !== undefined) { const key = JSON.stringify([m.abort, m.players?.map(p => [p.id, p.kills, p.deaths, p.st])]), exact = Number.isInteger(m.mid) ? m.mid : this.phase === 'play' ? this.mid : null; dup = this.ended !== undefined && (exact === null ? key === this.endKey : exact === this.ended); if (!dup) { this.ended = exact ?? Math.max(this.mid, this.ended ?? 0) + 1; this.endKey = key; } }
    if (m.t === 'sig') { if (!validSig(m.sig)) return; m = { ...m, sig: sigPal(m.sig) }; (this.book[m.of] ||= Object.create(null))[m.by] = m.sig; }   // حَكَم خبيث: القارئ بيفحص pal بنفسه
    if (m.t === 'end' && !(KEEP_SIG.on && m.keep === 1)) this.book = Object.create(null);   // من غير keep (صاحب غرفة قديم أو مفتاحه مقفول) بتتمسح زي 0.9.4: لو احتفظنا لوحدنا الشاشة هتقول «اتصوّر» والغرفة مستنية
    if (KEEP_SIG.on) this.kept(m); else if (m.players) this.busy = Object.create(null);   // اتقفل والشاشة مفتوحة: مفيش «بيصوّر» عالقة
    if (m.t === 'end') this.guests = Object.create(null);   // PROTO 7: ألوان الضيف عمرها ماتش واحد
    if (m.t === 'guest' && net7() && typeof m.by === 'string' && (this.list ? this.list.some(p => p.id === m.by) : /^[a-z0-9]{1,16}$/.test(m.by))) { const pal = m.pal == null ? null : palOf(m.pal), G = this.guests ||= Object.create(null), b = Object.hasOwn(G, m.by) ? G[m.by] : (G[m.by] = Object.create(null)); if (pal) b[m.g] = pal; else if (pal === null) delete b[m.g]; }   // by لازم لاعب في القايمة (قبل أول lobby: شكل id بس، عشان اللي داخل متأخر بياخدها مع البصمات)، والكائنات من غير prototype (__proto__ مايلوّثش)   // كل قارئ بيفحص بـvalidPal: الشكل الغلط بيتساب
    if (m.t === 'left') { if (this.guests) delete this.guests[m.id]; delete this.book[m.id]; delete this.aims[m.id]; for (const k in this.book) delete this.book[k][m.id]; }
    if (m.t === 'sway') { const now = performance.now(); for (const [slot, hd, pt, rl, a, s] of m.l) { const q = this.list?.find(p => p.slot === slot); if (q) this.aims[q.id] = { hd, pt, rl, a, ads: !!(s & 1), reload: !!(s & 2), at: now }; } }
    if (m.players) for (const p of m.players) this.met.add(p.id);   // كل اللي دخلوا الغرفة وأنا فيها: الراجع لمكانه مش «داخل جديد» (js/rules/limits.js noteGuest)
    if (m.players) this.list = m.players.map(p => ({ ...seenAs(p), sigs: this.book[p.id] ||= Object.create(null) })); if (m.mode) this.mode = m.mode; if (!this.isHost) { if (typeof m.duel === 'boolean') this.duel = m.duel; if (m.phase || m.t === 'start' || m.t === 'end') this.phase = m.phase || (m.t === 'start' ? 'play' : 'lobby'); } if (PLACES.includes(m.place)) this.place = m.place; if (AREAS.includes(m.area)) this.area = m.area; if (m.rules && !this.isHost) this.rules = m.rules; if (m.players) this.beam = m.beam === true; if (m.cams) this.crew = m.cams;
    const q = this.list?.find(p => p.id === m.id);
    if (m.t === 'rec' && !q) { const c = this.crew?.find(c => c.id === m.id); if (c) c.rec = m.on; }   // مصوّر
    if (q) { if (m.t === 'away') q.away = m.on; else if (m.t === 'rec') q.rec = m.on; else if (m.t === 'hp') { q.hp = m.hp; q.sh = m.sh ?? q.sh; if (m.pop) q.helm = false; } else if (m.t === 'gun') q.gun = m.w; else if (m.t === 'kit') q.kit = cleanKit(m.kit || {}) || q.kit; else if (m.t === 'ready') q.ready = m.on; else if (m.t === 'revived') Object.assign(q, { alive: true, hp: m.hp, sh: m.sh }); else if (m.t === 'spawn') { q.alive = true; q.hp = m.hp ?? 100; q.sh = m.sh ?? q.sh; q.kit = cleanKit(m.kit || {}) || q.kit || DEF_KIT; q.helm = q.kit.helmet; q.gun = q.kit.main; } }
    const k = m.t === 'kill' && this.list?.find(p => p.id === m.from); if (k) k.streak = m.streak;
    if (!dup) this.on(m);
  }
  kept(m) {
    if (m.t === 'sigdrop' && m.of === this.id && this.tagNext) { this.retag(this.tagNext); this.tagNext = null; }
    if (m.t === 'sigdrop' && this.list?.some(p => p.id === m.of)) { const p = this.list.find(p => p.id === m.of); p.sigs = this.book[m.of] = Object.create(null); }
    if (m.t === 'scanning' && [m.by, m.of].every(id => this.list?.some(p => p.id === id))) { if (m.on) this.busy[m.by] = m.of; else delete this.busy[m.by]; }
    if (m.t === 'sync' || m.t === 'start' || m.t === 'end') this.busy = Object.create(null); if (m.t === 'start' || m.phase === 'play') { clearInterval(this.scT); this.scT = 0; this.scOf = null; }
    if (m.t === 'lobby' && m.players) for (const L = m.players.map(p => p.id), K2 = Object.keys(this.book); K2.length;) { const k = K2.pop(); if (!L.includes(k)) delete this.book[k]; else for (const by in this.book[k]) if (!L.includes(by)) delete this.book[k][by]; }   // اللي خرج وسط ماتش الفرق مابيتبعتلوش left
  }
  // اتجاه موبايل لاعب تاني دلوقتي { hd, pt, rl, a, ads, reload }، أو null لو وقف من أكتر من نص ثانية
  aim(id) { const a = this.aims[id]; return a && performance.now() - a.at < 600 ? a : null; }
  // بصمة اللاعب: الأولوية لتصويري أنا، وبعدها تصوير أي حد تاني
  // والسليمة (ألوانها validPal) قبل اللي ألوانها ناقصة أو اتشالت: من غير ألوان العين مابتعرفش هو مين. كلهم من غير ألوان = الأولى زي زمان
  sigOf(p) { const L = [p.sigs[this.id], ...Object.values(p.sigs)].filter(Boolean); return L.find(s => validPal(s.pal)) || L[0] || null; }
}
