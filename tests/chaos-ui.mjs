// فوضى الشبكة على الشاشات (SHIP 3.8): لعبتين حقيقيتين في متصفح، بتأخير 50 لـ800ms وفقد على قناة WebRTC نفسها، والتبويب نايم.
// الشرط: كل لحظة اللاعب فيها إما الشاشة بتتحرك أو فيه زرار ظاهر وشغّال، ومفيش خطأ في الصفحة. الحدود الزمنية مكتوبة جنب كل فحص.
//   node tests/chaos-ui.mjs [url=http://127.0.0.1:8080]    LOSS=0.15 (نسبة الفقد، إعادة إرسال)   PORT=9331 (سيرفر الغرف المحلي)
// الفقد في قناة موثوقة = تأخير (إعادة إرسال)، فبنحاكيه تأخير زيادة. الموبايل النايم = الصفحة واقفة تمامًا (حلقة مشغولة)، والشبكة بتتقطع من تحت: محاكاة مش موبايل.
import { open, fakeCam } from './lib.mjs';
import { PeerServer } from 'peer';
const base = process.argv[2] || 'http://127.0.0.1:8080', PORT = +(process.env.PORT || 9331), LOSS = +(process.env.LOSS || .15);
const sv = PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }), errs = []; let bad = 0, total = 0;
const check = (n, ok, v) => { total++; if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); return ok; };
const till = (p, fn, arg, ms = 9000) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
// تأخير وفقد على كل RTCDataChannel.send في الصفحة: الترتيب محفوظ (قناة موثوقة)، والفقد = إعادة إرسال بتكلّف 200ms على الأقل
const chaos = ({ lo, hi, loss }) => {
  const send = RTCDataChannel.prototype.send; window.__net = { on: true, lo, hi, loss, sent: 0, retx: 0 };
  RTCDataChannel.prototype.send = function (d) {
    const n = window.__net; if (!n.on) return send.call(this, d);
    let delay = n.lo + Math.random() * (n.hi - n.lo); for (let k = 0; k < 6 && Math.random() < n.loss; k++) { delay += 200 + delay; n.retx++; } n.sent++;
    const at = this.__due = Math.max(this.__due || 0, performance.now() + delay), ch = this; setTimeout(() => { try { send.call(ch, d); } catch { } }, Math.max(0, at - performance.now()));
  };
};
const B = await open('chromium'), pages = [];
async function player(name) {
  const c = await B.b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }); await c.addInitScript(fakeCam); await c.addInitScript(chaos, { lo: 50, hi: 800, loss: LOSS }); await c.addInitScript(`try { localStorage.setItem('dn-nick', ${JSON.stringify(name)}); localStorage.setItem('dn-warned', '1'); } catch { }`);
  const p = await c.newPage(); p.setDefaultTimeout(40000); p.on('pageerror', e => errs.push(name + ': ' + e.message)); p.on('console', m => m.type() === 'error' && !/WebSocket|ERR_|Failed to load resource|favicon|^INFO:/.test(m.text()) && errs.push(name + ' console: ' + m.text())); pages.push(p); return p;
}
const Q = `?debug&ps=127.0.0.1:${PORT}`, scr = p => p.evaluate(() => ({ scr: __dn.S.screen, mode: __dn.S.mode, room: !!__dn.room, n: __dn.room?.list?.length, toast: document.getElementById('toast').classList.contains('on') ? document.getElementById('toast').textContent : '', cut: !document.getElementById('cut').hidden }));
const go = async p => { await p.goto(base + '/' + Q); await p.waitForFunction(() => window.__dn && document.documentElement.classList.contains('ready')); };
const nap = (p, ms) => p.evaluate(ms => { const t = Date.now() + ms; while (Date.now() < t); }, ms);
// «مفيش شاشة واقفة»: بعد الحدث، خلال الحد، إما الشاشة اتغيّرت عن الأولى أو فيه زرار ظاهر وشغّال يرجّع اللاعب. بترجّع { ok, ...}
const live = (p, ms) => till(p, () => { const vis = e => { if (!e || e.hidden) return false; const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && !e.disabled; }; return [...document.querySelectorAll('button')].some(vis); }, null, ms);
const t0 = Date.now(), sec = () => Math.round((Date.now() - t0) / 1000);

const h = await player('سلمى'), g = await player('كريم'); await go(h); await go(g);
await h.tap('#go-duel'); await h.tap('#mk'); await h.waitForFunction(() => __dn.room?.code && __dn.S.screen === 'lobby'); const code = await h.evaluate(() => __dn.room.code);
await g.tap('#go-duel'); await g.fill('#rc', code); const T1 = Date.now(); await g.tap('#jf button');
const joined = await till(g, () => __dn.S.screen === 'lobby' && __dn.room?.list?.length === 2, null, 40000), both = joined && await till(h, () => __dn.room.list.length === 2, null, 20000);
check(`1) تأخير 50-800ms وفقد ${LOSS * 100}%: الضيف دخل اللوبي والاتنين شايفين بعض (حد 40 ثانية، وفيها تحميل العين)`, both, { ثواني: Math.round((Date.now() - T1) / 1000), ...await scr(g) });
// جاهز، وابدأ من صاحب الغرفة
await g.evaluate(() => document.getElementById('ready').click()); const ready = await till(h, () => __dn.room.list.find(p => p.id !== 'host')?.ready, null, 20000);
check('2) «جاهز» من الضيف وصل لصاحب الغرفة (حد 20 ثانية)', ready);
await h.evaluate(() => __dn.room.send({ t: 'start' })); const hudH = await till(h, () => __dn.S.mode === 'duel' && __dn.S.screen === 'hud', null, 30000), hudG = await till(g, () => __dn.S.mode === 'duel' && __dn.S.screen === 'hud', null, 30000);
check('3) الماتش بدأ عند الاتنين (حد 30 ثانية)', hudH && hudG, { h: (await scr(h)).scr, g: (await scr(g)).scr });
// الضرب: ضيف بيضرب صاحب الغرفة عبر الحَكَم، والنتيجة بتوصل للاتنين
await h.evaluate(() => { const r = __dn.room; r.players[r.list.find(p => p.id !== 'host').id].safe = 0; r.players.host.safe = 0; r.players.host.hp = 5; r.players.host.sh = 0; });
await g.evaluate(() => { __dn.room.send({ t: 'hit', target: 'host', w: __dn.room.list.find(p => p.id === __dn.room.id).kit.main, dist: 3, part: 'head' }); }); await g.waitForTimeout(2500);
// صاحب الغرفة نام 8 ثواني (قفل شاشة/مكالمة): الضيف لازم يشوف رسالة أو شاشة تتغيّر، وبعد الصحيان يرجع
const sleepy = nap(h, 8000); const cutShown = await till(g, () => !document.getElementById('cut').hidden || __dn.S.screen !== 'hud' || /قطع/.test(document.getElementById('banner')?.textContent || ''), null, 15000); await sleepy;
check('4) صاحب الغرفة نام 8 ثواني: الضيف شاف حاجة (بانر رجوع أو شاشة اتغيّرت) في 15 ثانية، وفيه زرار شغّال', cutShown && await live(g, 3000), await scr(g));
const back = await till(g, () => __dn.room?.up && __dn.S.mode === 'duel', null, 40000); check('5) بعد الصحيان: الضيف لسه في الماتش (أو رجع لنفس المكان) في 40 ثانية', back, await scr(g));
// النهاية
await h.evaluate(() => __dn.room.end()); const doneG = await till(g, () => __dn.S.screen === 'done', null, 40000), doneH = await till(h, () => __dn.S.screen === 'done', null, 20000);
check('6) النتيجة ظهرت عند الاتنين بعد النهاية (حد 40 ثانية)', doneG && doneH, { g: (await scr(g)).scr, h: (await scr(h)).scr });
check('7) في شاشة النتيجة فيه زرار شغّال عند الاتنين', await live(g, 2000) && await live(h, 2000));
await g.evaluate(() => document.getElementById('again')?.click()); await h.evaluate(() => document.getElementById('again')?.click());
check('8) «ارجع للغرفة»: الاتنين في اللوبي بنفس العدد (حد 30 ثانية)', await till(g, () => __dn.S.screen === 'lobby' && __dn.room?.list?.length === 2, null, 30000) && await till(h, () => __dn.S.screen === 'lobby' && __dn.room?.list?.length === 2, null, 30000), { g: await scr(g), h: await scr(h) });
const nets = await Promise.all(pages.map(p => p.evaluate(() => ({ sent: window.__net.sent, retx: window.__net.retx }))));
check('9) مفيش خطأ في الصفحتين (pageerror أو console.error)', !errs.length, errs.slice(0, 5)); console.log('الشبكة المحاكاة (رسايل، إعادة إرسال):', JSON.stringify(nets), '، الوقت', sec(), 'ثانية');
console.log(`\n${total - bad}/${total} نجحوا${bad ? '، ' + bad + ' وقعوا' : ''}`); await B.b.close(); sv.close?.(); process.exit(bad ? 1 : 0);
