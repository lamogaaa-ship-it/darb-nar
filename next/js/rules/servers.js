// قايمة سيرفرات التوصيل (SHIP 3.10). دوال صافية من غير DOM ولا شبكة: net.js هو اللي بيستخدمها.
// المفتاح مقفول (SERVERS.on = false): سيرفر PeerJS الافتراضي بس، وnet.js بيتصرف زي ما كان بالظبط (من غير مهلة ولا رجوع).
// مفتوح: القايمة بترتيبها، وكل سيرفر ليه مهلة، وأول واحد شغّال هو اللي بنستخدمه. لو كلهم وقعوا: رسالة «التوصيل مش متاح دلوقتي».
// القايمة الثابتة فيها الافتراضي بس. السيرفرات الزيادة بتيجي من flags.json (data بس، مش كود) بعد ما إسلام يشغّل واحد (app/server/README.md).
// ملاحظة: كود الغرفة بيتسجّل على سيرفر واحد. اللاعب بيجرّب السيرفرات بالترتيب لحد ما يلاقي الغرفة، فلو صاحب الغرفة اضطر ينزل لسيرفر تاني، اللاعب بيوصله بعد مهلة سيرفر واحد على الأكتر.
import { isNum } from './limits.js';
import { NEXT, NEXT_NET } from '../next.js';

export const SERVERS = { on: false };
export const OPEN_MS = 6000;        // سيرفر ماردّش بـopen في المدة دي = وقع
export const MAX_SERVERS = 4;
export const UNREACHABLE = 'unreachable';
export const UNREACHABLE_TEXT = 'التوصيل مش متاح دلوقتي، جرّب تاني';   // main.js NETERR.unreachable
export const DEFAULT_SERVER = null;  // null = إعدادات PeerJS الافتراضية (0.peerjs.com:443، وSTUN وTURN بتوعها)
// أخطاء Peer اللي معناها «السيرفر ده مش شغّال»، مش «الغرفة مش موجودة» (peer-unavailable) ولا «الاسم محجوز» (unavailable-id)
export const DOWN = ['network', 'server-error', 'socket-error', 'socket-closed', 'timeout'];
export const isDown = e => !!e && DOWN.includes(e.type);

const hostOk = h => typeof h === 'string' && h.length <= 253 && /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i.test(h);
const iceOk = a => Array.isArray(a) && a.length > 0 && a.length <= 6 && a.every(x => x && typeof x === 'object' && (typeof x.urls === 'string' ? x.urls : Array.isArray(x.urls) && x.urls.every(u => typeof u === 'string')) && /^(stun|turn)s?:/.test([].concat(x.urls)[0]) && ['username', 'credential'].every(k => x[k] === undefined || typeof x[k] === 'string' && x[k].length <= 256));
// سيرفر واحد من flags.json: { host, port, path, secure, key?, ice? }. أي غلط = بيتشال. بيرجّع كائن نضيف أو null
export function cleanServer(s) {
  if (!s || typeof s !== 'object' || !hostOk(s.host)) return null; const port = s.port; if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  const path = typeof s.path === 'string' && /^\/[\w./-]{0,64}$/.test(s.path) ? s.path : '/', secure = s.secure !== false;
  const key = typeof s.key === 'string' && /^[\w-]{1,32}$/.test(s.key) ? s.key : undefined;
  return { host: s.host.toLowerCase(), port, path, secure, ...key && { key }, ...iceOk(s.ice) && { ice: s.ice.map(({ urls, username, credential }) => ({ urls, ...username && { username }, ...credential && { credential } })) } };
}
// القايمة: الافتراضي أولًا دايمًا، وبعده اللي في flags.json (من غير تكرار، 4 بالكتير). مفتاح مقفول أو مفيش flags: [الافتراضي] وبس
export function listOf(flags, on = SERVERS.on) {
  if (!on) return [DEFAULT_SERVER]; const out = [DEFAULT_SERVER], seen = new Set();
  for (const raw of Array.isArray(flags?.servers) ? flags.servers.slice(0, MAX_SERVERS * 2) : []) { const s = cleanServer(raw); const k = s && `${s.host}:${s.port}${s.path}`; if (s && !seen.has(k)) { seen.add(k); out.push(s); } if (out.length >= MAX_SERVERS) break; }
  return out;
}
// خيارات new Peer(...) لسيرفر: null = زي ما كان (debug بس). ice: قايمة ICE لو المفتاح مفتوح، وice بتاعة السيرفر نفسه بتغلبها
const conf = ice => ice ? { config: { iceServers: ice, sdpSemantics: 'unified-plan' } } : {};
export const peerOpts = (sv, ice) => sv ? { host: sv.host, port: sv.port, path: sv.path, secure: sv.secure, ...sv.key && { key: sv.key }, ...sv.ice ? { config: { iceServers: sv.ice } } : conf(ice), debug: 1 } : { debug: 1, ...conf(ice) };
// ICE (STUN/TURN). مقفول = إعدادات PeerJS الافتراضية زي 0.9.4 (وفيها TURN ميت: eu-0/us-0.turn.peerjs.com مالهمش DNS من 12/2023).
// مفتوح: STUN صريح، ومعاه TURN بأرقام مؤقتة لو فيه رابط (ICE.url، أو ice في flags.json). شكل الرد: { ttl بالثواني, iceServers } (tools/turn-worker)
export const ICE = { on: NEXT && NEXT_NET.includes('ice'), url: '' };
// tell: ليه الدخول فشل (nopath)، وhello بتتعدّ من فتح الوصلة، وسطر التشخيص. مقفول = 0.9.4 بالحرف
export const LINK = { tell: NEXT && NEXT_NET.includes('tell') };
// KEEP_SIG: بصمات اللبس تعيش لحد قفل الغرفة بدل آخر الماتش، والخارج يرجع لبصماته 5 دقايق، و«غيّرت لبسي»، و«بيتصوّر دلوقتي». مقفول = كل بصمة عمرها ماتش واحد زي 0.9.4 بالحرف
// مفتوح في /next/ بس. مدة الاحتفاظ حد خصوصية مكتوب (docs/CONTRACTS.md)، وصاحب اللعبة وافق عليها 24/12
export const KEEP_SIG = { on: NEXT && NEXT_NET.includes('keep') };
// HOST_SLEEP: موبايل صاحب الغرفة نام وسط الماتش (docs/standards/host-sleep.md): الضيف بيستنى بعدّاد، والماتش واقف، والرجوع بنفس الحالة، ولو مارجعش نتيجة بآخر حالة. مقفول = خروج بعد 23 ث زي 0.9.4
export const HOST_SLEEP = { on: NEXT && NEXT_NET.includes('sleep') };
export const STUN = [{ urls: 'stun:stun.l.google.com:19302' }];
export const ICE_MS = 3000, iceMs = ms => Math.min(ICE_MS, ms * .2);   // اللاعب بيستنى الرد قد إيه: 3 ث من 15 للدخول، و1 ث من 5 للرجوع
const ICE_GIVE = 8000, URL_OK = /^turns?:[a-z0-9.-]+(:\d{1,5})?(\?transport=(udp|tcp))?$/i, WANT = [/^turn:(?!.*=tcp$)/i, /^turn:.*:(80|443)\?transport=tcp$/i, /^turns:.*:443(\?|$)/i];
// TURN على udp: البورتات دي بس (3478 الرسمي؛ 53 المتصفحات بتمنعه، وأي بورت تاني مايدخلش حتى لو مفيش غيره). tcp وtls زي ما هم. القايمة ثابتة في الكود، والاختبار بس بيزوّد بورت سيرفره المحلي
export const UDP_PORTS = [3478]; const udpOk = u => /=tcp$/i.test(u) || /^turns:/i.test(u) && !/=udp$/i.test(u) || UDP_PORTS.includes(+(/:(\d+)(\?|$)/.exec(u)?.[1] || 3478));
// رد المزوّد ← جوجل STUN + 3 عناوين TURN بالكتير (udp، tcp على بورت مفتوح، tls على 443). مفيش TURN سليم = null
export function cleanIce(j) {
  const all = (Array.isArray(j?.iceServers) ? j.iceServers.slice(0, 8) : []).flatMap(s => ['username', 'credential'].every(k => typeof s?.[k] === 'string' && s[k] && s[k].length <= 512) ? [].concat(s.urls).slice(0, 16).filter(u => typeof u === 'string' && u.length <= 300 && URL_OK.test(u) && udpOk(u)).map(urls => ({ urls, username: s.username, credential: s.credential })) : []);
  let L = WANT.map(r => all.find(x => r.test(x.urls))).filter(Boolean); if (!L.length) L = all.slice(0, 3); return L.length ? { list: [...STUN, ...L], ttl: Math.min(172800, Math.max(60, isNum(j.ttl) ? j.ttl : 0)) * 1000 } : null;
}
// مصدر واحد للقايمة: now() فورًا (كاش صالح أو STUN)، load(ms) بيستنى لحد ms. في الذاكرة بس. الرد المتأخر بيفضل للمحاولة الجاية
export function iceSource({ url, fetchFn = (...a) => globalThis.fetch(...a), perf = () => performance.now(), date = () => Date.now() }) {
  let c = null, go = null; const late = (ms, f) => { const t = setTimeout(f, ms); t.unref?.(); return t; };
  const age = () => Math.max(perf() - c.p, date() - c.d), left = () => c ? c.ttl - age() : 0, ok = () => !!c && left() > Math.min(600000, c.ttl / 4);   // الأكبر من الساعتين: performance بتقف والموبايل نايم
  const get = async (p, d) => { const u = await url(); if (!u) return; const r = await fetchFn(u, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout?.(ICE_GIVE) }), t = r.ok ? await r.text() : ''; if (!t || t.length > 8000) return; const x = cleanIce(JSON.parse(t)); if (x) c = { ...x, p, d }; };
  const now = () => ok() ? c.list : STUN;
  return { now, load(ms = ICE_MS) {
    if (!c || left() < c.ttl / 2) go ||= Promise.race([get(perf(), date()), new Promise(f => late(ICE_GIVE, f))]).catch(() => { }).then(() => { go = null; });
    if (ok()) return Promise.resolve(c.list); let t = 0; return Promise.race([go, new Promise(f => { t = setTimeout(f, ms); })]).then(() => { clearTimeout(t); return now(); });
  } };
}
// ترتيب التجربة: من السيرفر اللي شغّلنا عليه آخر مرة، وبعده الباقي بالترتيب
export const orderOf = (n, start = 0) => Array.from({ length: n }, (_, i) => (((isNum(start) ? start : 0) % n) + i) % n);
// الخطأ اللي يطلع لـmain.js لما كل السيرفرات وقعت: type بيترجم لـNETERR.unreachable
export const unreachable = last => Object.assign(new Error(UNREACHABLE), { type: UNREACHABLE, last: last?.type });
