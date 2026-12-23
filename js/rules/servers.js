// قايمة سيرفرات التوصيل (SHIP 3.10). دوال صافية من غير DOM ولا شبكة: net.js هو اللي بيستخدمها.
// المفتاح مقفول (SERVERS.on = false): سيرفر PeerJS الافتراضي بس، وnet.js بيتصرف زي ما كان بالظبط (من غير مهلة ولا رجوع).
// مفتوح: القايمة بترتيبها، وكل سيرفر ليه مهلة، وأول واحد شغّال هو اللي بنستخدمه. لو كلهم وقعوا: رسالة «التوصيل مش متاح دلوقتي».
// القايمة الثابتة فيها الافتراضي بس. السيرفرات الزيادة بتيجي من flags.json (data بس، مش كود) بعد ما إسلام يشغّل واحد (app/server/README.md).
// ملاحظة: كود الغرفة بيتسجّل على سيرفر واحد. اللاعب بيجرّب السيرفرات بالترتيب لحد ما يلاقي الغرفة، فلو صاحب الغرفة اضطر ينزل لسيرفر تاني، اللاعب بيوصله بعد مهلة سيرفر واحد على الأكتر.
import { isNum } from './limits.js';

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
// خيارات new Peer(...) لسيرفر: null = زي ما كان (debug بس)
export const peerOpts = sv => sv ? { host: sv.host, port: sv.port, path: sv.path, secure: sv.secure, ...sv.key && { key: sv.key }, ...sv.ice && { config: { iceServers: sv.ice } }, debug: 1 } : { debug: 1 };
// ترتيب التجربة: من السيرفر اللي شغّلنا عليه آخر مرة، وبعده الباقي بالترتيب
export const orderOf = (n, start = 0) => Array.from({ length: n }, (_, i) => (((isNum(start) ? start : 0) % n) + i) % n);
// الخطأ اللي يطلع لـmain.js لما كل السيرفرات وقعت: type بيترجم لـNETERR.unreachable
export const unreachable = last => Object.assign(new Error(UNREACHABLE), { type: UNREACHABLE, last: last?.type });
