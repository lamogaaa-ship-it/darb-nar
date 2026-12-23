// قايمة سيرفرات التوصيل (SHIP 3.10): js/rules/servers.js وjs/net.js على Peer وهمي بسيرفرات بتقع وبتعلّق. node من غير متصفح.   node tests/servers.mjs
// المفتاح (SERVERS.on) مقفول افتراضيًا: السلوك القديم بالظبط. هنا بنفتحه جوه الاختبار بس.
import { readFileSync } from 'node:fs';
import { Room } from '../js/net.js';
import { SERVERS, OPEN_MS, DEFAULT_SERVER, cleanServer, listOf, orderOf, peerOpts, isDown, unreachable } from '../js/rules/servers.js';
import { setServers, psOf, localHost } from '../js/net.js';
import { ALLOWED_HOSTS, reset as resetFlags } from '../js/flags.js';   // flags.json بيعدّي من js/flags.js: النطاق لازم يكون في القايمة الثابتة (فاضية في الإنتاج)
import { install, net, clock, wait, until } from './netmock.mjs';
const clk = clock(5); install();
let bad = 0, total = 0; const check = (n, ok, v) => { total++; if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); return ok; };
const rooms = [], mk = () => { const r = new Room(m => r.ev.push(m)); r.ev = []; rooms.push(r); return r; }, at = async f => { const t = Date.now(); const v = await f().then(x => ({ ok: x }), e => ({ err: e })); return { ...v, took: Date.now() - t }; };
const A = { host: 'a.example.test', port: 443, path: '/', secure: true }, B = { host: 'b.example.test', port: 443 };

// ---- 1) دوال صافية ----
check('1) مفتاح مقفول: القايمة الافتراضي بس مهما كانت flags', JSON.stringify(listOf({ servers: [A] }, false)) === '[null]');
check('1) مفتاح مفتوح من غير flags: الافتراضي بس', JSON.stringify(listOf(null, true)) === '[null]' && JSON.stringify(listOf({}, true)) === '[null]' && JSON.stringify(listOf({ servers: 'x' }, true)) === '[null]');
{ const L = listOf({ servers: [A, B, A, { host: 'c.test', port: 1 }, { host: 'd.test', port: 2 }, { host: 'e.test', port: 3 }] }, true); check('1) الافتراضي أولًا، من غير تكرار، 4 بالكتير', L.length === 4 && L[0] === null && L[1].host === 'a.example.test' && L[2].host === 'b.example.test' && L[2].path === '/' && L[2].secure === true, L); }
for (const [n, s] of [['من غير host', { port: 1 }], ['host فيه مسافة', { host: 'a b', port: 1 }], ['host بروتوكول', { host: 'http://x.com', port: 1 }], ['port نص', { host: 'a.test', port: '443' }], ['port صفر', { host: 'a.test', port: 0 }], ['port كبير', { host: 'a.test', port: 70000 }], ['null', null], ['نص', 'a.test'], ['host طويل', { host: 'a'.repeat(300) + '.test', port: 1 }], ['host __proto__', { host: '__proto__', port: 1, path: '/' }]])
  { const r = cleanServer(s); check(`1) سيرفر باظ (${n}): ${n === 'host __proto__' ? 'مقبول كاسم عادي بس مايلوّثش' : 'بيتشال'}`, n === 'host __proto__' ? ({}).polluted === undefined : r === null, r); }
check('1) path غلط بيرجع /، وice بتتنضّف (urls وusername وcredential بس)', cleanServer({ host: 'a.test', port: 1, path: 'x y', ice: [{ urls: 'turn:t.test:3478', username: 'u', credential: 'p', evil: 1 }] }).path === '/' && !('evil' in cleanServer({ host: 'a.test', port: 1, ice: [{ urls: 'turn:t.test:3478', evil: 1 }] }).ice[0]));
check('1) ice باظ (بروتوكول مش stun/turn) بتتشال والسيرفر بيفضل', cleanServer({ host: 'a.test', port: 1, ice: [{ urls: 'http://x' }] })?.ice === undefined);
check('1) peerOpts: الافتراضي {debug:1} زي ما كان بالظبط', JSON.stringify(peerOpts(null)) === '{"debug":1}' && peerOpts(cleanServer(A)).host === 'a.example.test');
check('1) orderOf: من آخر سيرفر شغّال، وقيمة باظة = من الأول', JSON.stringify(orderOf(3, 1)) === '[1,2,0]' && JSON.stringify(orderOf(3, NaN)) === '[0,1,2]' && JSON.stringify(orderOf(1, 5)) === '[0]');
check('1) isDown: network وserver-error وtimeout أيوه، peer-unavailable وunavailable-id لأ', isDown({ type: 'network' }) && isDown({ type: 'timeout' }) && !isDown({ type: 'peer-unavailable' }) && !isDown({ type: 'unavailable-id' }) && !isDown(null));

// الملف المثال في app/server بيتقبل كما هو: الافتراضي + السيرفر الخاص بـICE فيها STUN وTURN
{ const L = listOf(JSON.parse(readFileSync(new URL('../app/server/flags.example.json', import.meta.url), 'utf8')), true); check('1) app/server/flags.example.json بيتقبل: الافتراضي + خاص بـ2 ICE (stun وturn)', L.length === 2 && L[1].host === 'peer.example.com' && L[1].ice.length === 2 && peerOpts(L[1]).config.iceServers[1].urls.length === 2, L[1]); }
// ---- 2) flags.json بتتحمّل لما المفتاح يفتح ----
{ SERVERS.on = true; ALLOWED_HOSTS.push('example.test'); resetFlags(); let calls = 0; globalThis.fetch = async u => { calls++; const b = { v: 1, servers: [A] }; return { ok: true, json: async () => b, text: async () => JSON.stringify(b) }; };
  net.servers = { default: 'down' }; delete net.servers['a.example.test']; const h = mk(); const r = await at(() => h.host('سلمى'));
  check('2) المفتاح مفتوح: flags.json اتحمّلت مرة واحدة، والافتراضي وقع فالغرفة اتسجّلت على السيرفر التاني', calls === 1 && r.ok && h.sv === 1, { calls, sv: h.sv, took: r.took }); h.close(); }

// ---- 3) المفتاح مقفول: زي ما كان بالظبط (سيرفر وقع = خطأ فورًا بنوعه الأصلي، وسيرفر معلّق = مستني من غير مهلة جديدة) ----
{ SERVERS.on = false; setServers(null); net.servers = { default: 'down' }; const h = mk(); const r = await at(() => h.host('سلمى')); check('3) مقفول والسيرفر وقع: بيفشل فورًا بنوع network (مش unreachable)', r.err?.type === 'network' && r.took < 1000, { type: r.err?.type, took: r.took });
  net.servers = { default: 'hang' }; const h2 = mk(); let settled = false; h2.host('سلمى').then(() => settled = true, () => settled = true); await wait(OPEN_MS * 3); check('3) مقفول والسيرفر معلّق: مفيش مهلة جديدة (زي ما كان)، لسه مستني بعد 18 ثانية', !settled); h2.closed = true; }

// ---- 4) المفتاح مفتوح والقايمة فيها سيرفر واحد: زي مقفول بالظبط ----
{ SERVERS.on = true; setServers({ servers: [] }); net.servers = { default: 'hang' }; const h = mk(); let settled = false; h.host('سلمى').then(() => settled = true, () => settled = true); await wait(OPEN_MS * 3); check('4) قايمة من سيرفر واحد والمفتاح مفتوح: نفس السلوك القديم (مفيش مهلة)', !settled); h.closed = true;
  net.servers = { default: 'down' }; const h2 = mk(); const r = await at(() => h2.host('سلمى')); check('4) وسيرفر واحد وقع: الخطأ الأصلي network', r.err?.type === 'network', r.err?.type); }

// ---- 5) سيرفر أول ميّت ← التاني بيشتغل (الاختبار المطلوب) ----
for (const [mode, label] of [['down', 'بيرجّع error'], ['hang', 'معلّق من غير رد']]) {
  SERVERS.on = true; setServers({ servers: [A, B] }); net.servers = { default: mode }; const h = mk(); const r = await at(() => h.host('سلمى'));
  check(`5) السيرفر الأول ${label}: صاحب الغرفة بيتسجّل على التاني (sv=1)${mode === 'hang' ? ' بعد مهلة ' + OPEN_MS / 1000 + ' ثواني' : ' فورًا'}`, r.ok && h.sv === 1 && (mode === 'hang' ? r.took >= OPEN_MS - 200 && r.took < OPEN_MS + 2500 : r.took < 1500), { sv: h.sv, took: r.took });
  const g = mk(); const j = await at(() => g.join(h.code, 'نور')); check(`5) واللاعب بيلاقي الغرفة على السيرفر التاني (السيرفر الأول ${label})`, j.ok === h.code && g.id && h.players[g.id] && g.sv === 1, { took: j.took, err: j.err?.message });
  await until(() => g.list?.length === 2, 3000); g.up.close(); const back = await until(() => g.ev.some(m => m.t === 'sync') && !h.players[g.id]?.away, 30000);
  check(`5) قطع ورجوع: اللاعب بيرجع لنفس المكان على نفس السيرفر (من غير ما يرجع للميّت)`, back && g.sv === 1 && !g.ev.some(m => m.t === 'lost'), { sv: g.sv }); h.close(); g.close();
}

// ---- 6) الغرفة على التاني والأول شغّال (اتسجّلت وهو واقع، ورجع): اللاعب بيلاقيها بعد انتظار الأول ----
{ SERVERS.on = true; setServers({ servers: [A] }); net.expire = 5000; net.servers = { default: 'down' }; const h = mk(); await h.host('سلمى'); net.servers = {}; const g = mk(); const j = await at(() => g.join(h.code, 'نور'));
  check('6) السيرفر الأول رجع شغّال بس الغرفة على التاني: اللاعب بيلاقيها بعد مهلة peer-unavailable (حوالي 5 ثواني) مش بيقول «مفيش غرفة»', j.ok === h.code && g.sv === 1 && j.took >= 4000 && j.took < 12000, { took: j.took, sv: g.sv, err: j.err?.message }); net.expire = 1; h.close(); g.close(); }

// ---- 7) كلهم وقعوا: رسالة واضحة، مش انتظار ----
{ SERVERS.on = true; setServers({ servers: [A, B] }); for (const mode of ['down', 'hang']) {
    net.servers = { default: mode, 'a.example.test': mode, 'b.example.test': mode }; const h = mk(); const r = await at(() => h.host('سلمى'));
    check(`7) كل السيرفرات (${mode}): صاحب الغرفة بيرجع unreachable في ${mode === 'hang' ? 'أقل من ' + (OPEN_MS * 3 / 1000 + 2) + ' ثانية' : 'ثانية'}`, r.err?.type === 'unreachable' && r.took < OPEN_MS * 3 + 2000, { type: r.err?.type, took: r.took });
    const g = mk(); const j = await at(() => g.join('12345', 'نور')); check(`7) واللاعب (${mode}): unreachable برضه، في أقل من ${OPEN_MS * 4 / 1000} ثانية`, j.err?.type === 'unreachable' && j.took < OPEN_MS * 4, { type: j.err?.type, msg: j.err?.message, took: j.took }); h.close(); g.close(); }
  net.servers = { default: 'down' }; const g = mk(); const j = await at(() => g.join('12345', 'نور')); check('7) واحد وقع والتاني شغّال ومفيش الغرفة: peer-unavailable فيها ولا unreachable بتتحول (واحد وقع = مش متأكدين إن الغرفة مش موجودة)', j.err?.type === 'unreachable', j.err?.type);
  net.servers = {}; const g2 = mk(); const j2 = await at(() => g2.join('12345', 'نور')); check('7) كلهم شغّالين والغرفة مش موجودة على ولا واحد: peer-unavailable (الشاشة: «مفيش غرفة بالرقم ده»)', j2.err?.type === 'peer-unavailable', j2.err?.type); }

// ---- 8) ?ps= بيغلب القايمة ----
{ globalThis.location = { search: '?ps=127.0.0.1:9000' }; SERVERS.on = true; setServers({ servers: [A, B] }); net.servers = { '127.0.0.1': 'down' }; const h = mk(); const r = await at(() => h.host('سلمى')); check('8) ?ps= بيغلب القايمة: سيرفر واحد، والخطأ الأصلي network', r.err?.type === 'network', r.err?.type); delete globalThis.location; }

// ---- ?ps=host:port: localhost وعناوين الشبكة المحلية بس، وغير كده لازم يكون في ALLOWED_HOSTS ----
check('ps) localhost وعناوين محلية بتعدّي', ['127.0.0.1:9000', 'localhost:9000', '192.168.1.5:9000', '10.0.0.7:80', '172.20.1.1:81', 'mac.local:9000'].every(q => psOf(q)?.port > 0));
check('ps) نطاق من برّه (evil.example وIP عام وغلطات الشكل) بيتهمل', ['evil.example:443', '8.8.8.8:9000', '172.32.0.1:9', '127.0.0.1', ':9000', '127.0.0.1:0', '127.0.0.1:99999', '127.0.0.1:abc', null, 7, 'evil.example:9000@127.0.0.1:1'].every(q => psOf(q) === null));
{ ALLOWED_HOSTS.push('ok.example'); const r = psOf('peer.ok.example:443'); ALLOWED_HOSTS.pop(); check('ps) نطاق في ALLOWED_HOSTS بيعدّي', r?.host === 'peer.ok.example' && r.port === 443 && psOf('peer.ok.example:443') === null); }
check('ps) localHost: 127.0.0.1 صح و127.0.0.1.evil.com لأ', localHost('127.0.0.1') && !localHost('127.0.0.1.evil.com') && !localHost('localhost.evil.com'));

console.log(`\n${total - bad}/${total} نجحوا${bad ? '، ' + bad + ' وقعوا' : ''}`); for (const r of rooms) try { r.close(); } catch { } process.exit(bad ? 1 : 0);
