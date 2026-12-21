// الحكم بالبكسل في اللعبة نفسها: التركيب في اللوبي، والخروج في النص، والتدريب، و?pixel=0. محاكاة على Chromium بعروسة مرسومة.
//   node tests/pixon.mjs [url]   PORT=بورت PeerServer
import { open } from './lib.mjs'; import { PeerServer } from 'peer';
const url = process.argv.find(a => a.startsWith('http')) || 'http://127.0.0.1:8080', PORT = +(process.env.PORT || 9187); PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }); let bad = 0;
const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
// كل رسالة للـworker بوقتها، وكل طلب لملف موديل أو لملفات الحكم بالبكسل
const spy = () => { const W = window.Worker; window.__msg = []; window.Worker = class extends W { constructor(...a) { super(...a); const pm = this.postMessage.bind(this); this.postMessage = (m, t) => { __msg.push([m?.t, performance.now(), m?.pixel]); return pm(m, t); }; } }; };
async function page(q = '', slow = 0) {
  const { b, c } = await open('chromium', { w: 844, h: 390, ui: 'clean' }); await c.addInitScript(spy); await c.addInitScript(() => localStorage.setItem('dn-nick', 'سلمى'));
  const got = [], errs = []; c.on('request', r => /\.tflite|eye\/(sharp|models|pixel)\.js/.test(r.url()) && got.push(r.url().split('/').pop().split('?')[0]));
  if (slow) await c.route('**/*.tflite', async r => { await new Promise(k => setTimeout(k, slow)); r.continue().catch(() => { }); });
  const p = await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 160)));
  await p.goto(`${url}/?debug&ps=127.0.0.1:${PORT}${q}`); return { b, p, got, errs };
}
// نفس foe() في lib.mjs من بعد اللوبي: p1 بيتضاف، والماتش بيبدأ، والعين بتعرفه من لون لبسه
const match = async p => { await p.evaluate(() => { const r = __dn.room; r.add('p1', 'كريم'); r.players.p1.gun = 'kaser'; r.handle('host', { t: 'start' }); }); await p.waitForFunction(() => __dn.S.mode === 'duel' && __dn.eye.people[0]?.sig?.up);
  await p.evaluate(() => { const r = __dn.room, sig = JSON.parse(JSON.stringify(__dn.eye.people[0].sig)); for (const q of [r.players.p1, r.list.find(q => q.id === 'p1')]) q.sigs.host = sig; __dn.eye.roster = [{ id: 'p1', name: 'كريم', sig }]; }); await p.waitForFunction(() => __dn.S.live && __dn.seenNow[0]?.id === 'p1'); };
const lobby = async p => { await p.tap('#go-duel'); await p.tap('#mk'); await p.waitForFunction(() => __dn.room?.list?.length === 1 && __dn.S.screen === 'lobby' && __dn.eye.cue); };

// 1) لوبي أطول من التركيب: كله بيخلص فيه، والماتش مافيهوش تركيب، والعين مابتقفش
{ const { b, p, got, errs } = await page(); await lobby(p); const t0 = Date.now(); await p.waitForFunction(() => __dn.eye.cue.ready?.() && !__dn.eye.cue.fitting, null, { timeout: 90000 }); const lob = Date.now() - t0;
  const fit = await p.evaluate(() => ({ fit: __dn.eye.cue.stat.fit, mode: __dn.S.mode, n: __msg.filter(m => m[0] === 'model').length }));
  ok('اللوبي: الموديلات التلاتة اتركّبت قبل الماتش (' + lob + ' مللي)', fit.n === 3 && Object.keys(fit.fit).length === 3 && fit.mode === '', fit);
  const start = await p.evaluate(() => performance.now()); await match(p);
  const m = await p.evaluate(s => new Promise(end => { const E = __dn.eye; let gap = 0, on = 0, n = 0; const t0 = performance.now(), id = setInterval(() => { gap = Math.max(gap, performance.now() - E.at); n++; on += !!E.cue.on; if (performance.now() - t0 > 5000) { clearInterval(id); end({ after: __msg.filter(m => m[0] === 'model' && m[1] > s).length, gap: Math.round(gap), on: on / n, tier: E.cue.tier, seen: __dn.seenNow.length }); } }, 50); }), start);
  ok('الماتش: مفيش ولا تركيب، والحكم بالبكسل جاهز طول الوقت، والعين مابتقفش (أطول فجوة كشف)', m.after === 0 && m.on === 1 && m.gap < 600, m);
  ok('ومفيش تنزيل تاني لنفس الموديل', got.filter(f => f.endsWith('.tflite')).length === 3, got); ok('من غير أخطاء', !errs.length, errs.slice(0, 3)); await b.close(); }

// 2) خرج من الغرفة والتنزيل لسه شغّال: بيتلغى بهدوء، ومفيش تركيب بعدها
{ const { b, p, got, errs } = await page('', 4000); await lobby(p); await p.waitForFunction(() => __dn.eye.cue.loading?.size > 0); await p.evaluate(() => __dn.home()); await p.waitForTimeout(6000);
  const r = await p.evaluate(() => ({ loading: __dn.eye.cue.loading.size, got: Object.keys(__dn.eye.cue.got), models: __msg.filter(m => m[0] === 'model').length, tick: !!__dn.eye.cue.tick, screen: __dn.S.screen }));
  ok('خرج في نص التنزيل: اتلغى، ومفيش موديل مستني ولا تركيب، والحلقة وقفت', !r.loading && !r.got.length && !r.models && !r.tick && r.screen === 'home', r); ok('ومن غير أخطاء', !errs.length, errs.slice(0, 3)); await b.close(); }

// 3) التدريب لوحده: مفيش أي حاجة من الحكم بالبكسل بتنزل
{ const { b, p, got, errs } = await page(); await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.live); await p.waitForTimeout(5000);
  ok('التدريب: مفيش تنزيل موديلات ولا رسالة model، ولا sharp.js ولا pixel.js اتحمّلوا', !got.length && !(await p.evaluate(() => __msg.some(m => m[0] === 'model'))) && await p.evaluate(() => __dn.eye.cue?.constructor.name !== 'Sharp'), got); ok('من غير أخطاء', !errs.length, errs.slice(0, 3)); await b.close(); }

// 4) ?pixel=0: زي المقفول. لا sharp ولا pixel ولا models ولا موديلات، والـworker نفسه بيرفض
{ const { b, p, got, errs } = await page('&pixel=0'); await lobby(p); await match(p); await p.waitForTimeout(3000);
  const r = await p.evaluate(async () => { const E = __dn.eye, load = __msg.find(m => m[0] === 'load'); let refused = ''; try { await E.ask({ t: 'model', name: 'sel', buf: new ArrayBuffer(8), v: '' }); } catch (e) { refused = e.message; } return { cue: E.cue?.constructor.name, have: 'have' in (E.cue || {}), load: load?.[2], refused, flag: (await import('/js/eye/flags.js')).EYE2.pixel }; });
  ok('?pixel=0: الحكم بالبكسل مقفول للجلسة دي، وCue بس زي المقفول', r.cue === 'Cue' && !r.have && r.flag === false, r); ok('?pixel=0: ولا ملف من الحكم بالبكسل نزل', !got.length, got);
  ok('?pixel=0: الـworker أخد القرار في رسالة load وبيرفض model', r.load === false && r.refused === 'pixel off', r);
  const h = await p.evaluate(async () => { const { byId } = await import('/js/weapons.js'), D = __dn, R = D.room, out = []; const send = R.send.bind(R); R.send = m => { if (m.t === 'hit') out.push(m.zone); return send(m); }; D.S.main = D.S.cur = 'kaser'; await D.gun.set(byId.kaser); for (let i = 0; i < 3; i++) { D.S.next = 0; D.S.ammo.kaser = 30; dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); await new Promise(r => setTimeout(r, 300)); } return out; });
  ok('?pixel=0: الطلقة بتتحسب فورًا من الكشف العادي (زي 0.9)', h.length === 3, h); ok('من غير أخطاء', !errs.length, errs.slice(0, 3)); await b.close(); }
// والمستودع زي ما هو: من غير الرابط الحكم مفتوح (الجزء 1 فوق)
process.exit(bad ? 1 : 0);
