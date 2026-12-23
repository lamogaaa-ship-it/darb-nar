// السلاح النادر من اللوت (ARSENAL ت6) في اللعبة كاملة: حَكَم حقيقي في الصفحة وخصم مرسوم في الكاميرا، والصندوق بيتفتح من الحَكَم نفسه. محاكاة في Chromium، مش موبايل.
//   1) اللوت مقفول: ماتش كامل وولا ملف نادر بيتطلب.
//   2) اللوت مفتوح: لحد ما صندوق نادر ينزل مفيش ملف نادر. أول ما ينزل ملفات النادرين بتنزل (من غير نسخ الخصم). اللي ياخده بيبدّل الأساسي بالنادر بموديله وإيديه،
//      والحَكَم بيقبل تبديله وبيحسب ضربه بأرقامه (طلقة حقيقية من زرار الضرب على الخصم المرسوم، والرسالة نفسها لو الكشف ماصابش). لما يقع بيرجع الأساسي.
// node tests/rare.mjs [url]   (OUT=فولدر صور قبل وبعد على 844×390)
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PeerServer } from 'peer';
import { open } from './lib.mjs';
const url = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), out = process.env.OUT, bad = [], info = {}, fig = fileURLToPath(new URL('./figure.js', import.meta.url)); if (out) mkdirSync(out, { recursive: true });
const ok = (v, m) => { if (!v) bad.push(m); }, RAREFILES = /manifest-rare\.js|weapons\/v2\/(sahm|zelzal)(-low)?\.glb/;

// ماتش بخصم مرسوم (زي foe في lib.mjs) واللوت مفتوح أو لأ
async function match(p, loot) {
  await p.tap('#go-duel'); await p.tap('#mk'); await p.waitForFunction(() => __dn.room?.list?.length === 1);
  await p.evaluate(loot => { const r = __dn.room; r.add('p1', 'كريم', null, { rare: 1 }); r.players.p1.gun = 'kaser'; if (loot) r.handle('host', { t: 'rules', loot: true }); r.handle('host', { t: 'start' }); }, loot);
  await p.waitForFunction(() => __dn.S.mode === 'duel' && __dn.eye.people[0]?.sig?.up);
  await p.evaluate(() => { const r = __dn.room, sig = JSON.parse(JSON.stringify(__dn.eye.people[0].sig)); for (const q of [r.players.p1, r.list.find(q => q.id === 'p1')]) q.sigs.host = sig; __dn.eye.roster = [{ id: 'p1', name: 'كريم', sig }]; });
  await p.waitForFunction(() => __dn.S.live && __dn.seenNow[0]?.id === 'p1' && __dn.seenNow[0].fade > .9); await p.evaluate(() => __dn.room.handle('p1', { t: 'gun', w: 'kaser' }));
}
async function page(c, port) {
  const p = await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', e => bad.push('page: ' + e.message)); p.files = []; p.on('request', r => RAREFILES.test(r.url()) && p.files.push(r.url().replace(/^.*\//, '').replace(/\?.*$/, '')));
  await p.goto(`${url}/?debug&ps=127.0.0.1:${port}`); await p.waitForFunction(() => window.__dn?.gun.gun); return p;
}
const shot = async (p, name) => { if (!out) return; await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await p.screenshot({ path: `${out}/${name}.png` }); };

async function closed(port) {
  const { b, c } = await open('chromium', { w: 844, h: 390 }); try {
    await c.addInitScript({ path: fig }); await c.addInitScript(() => { localStorage.setItem('dn-nick', 'سلمى'); window.__fig = [{ pose: 'two' }]; });
    const p = await page(c, port); await match(p, false); await p.waitForTimeout(3000);
    await p.evaluate(() => { const r = __dn.room; r.players.p1.safe = 0; r.hurt(r.players.p1, r.players.host, 500, 'kaser', 'body', Date.now(), { part: 'chest', dist: 4 }); }); await p.waitForFunction(() => !__dn.S.alive); await p.waitForFunction(() => __dn.S.alive, { timeout: 15000 });
    ok(!p.files.length, 'اللوت مقفول: ملفات نادرة اتطلبت ' + p.files); ok(await p.evaluate(() => !__dn.room.lootD && __dn.S.cur === 'kaser'), 'اللوت مقفول: فيه صندوق أو السلاح اتغيّر'); info.closed = p.files.length;
  } catch (e) { bad.push('closed: ' + e.message); } finally { await b.close(); }
}

async function rare(port) {
  const { b, c } = await open('chromium', { w: 844, h: 390 }); try {
    await c.addInitScript({ path: fig }); await c.addInitScript(() => { localStorage.setItem('dn-nick', 'سلمى'); window.__fig = [{ pose: 'two' }]; });
    const p = await page(c, port); await match(p, true); await p.waitForTimeout(1500);
    ok(!p.files.length, 'قبل أي صندوق: ملفات نادرة اتطلبت ' + p.files);
    // الضربات اللي وصلت الحَكَم: السلاح والمنطقة والمسافة والضرر
    await p.evaluate(() => { const r = __dn.room, h = r.hurt; window.__hits = []; r.hurt = function (p, q, dmg, w, zone, now, x = {}) { if (p.id === 'host') __hits.push({ w, zone, dist: x.dist, n: x.n, dmg, gun: p.gun }); return h.apply(this, arguments); }; });
    const take = async (id, n) => {
      // صندوق أسطوري ينزل (العشوائي ثابت للحظة دي بس)، واللي جواه id
      const d = await p.evaluate(async () => { const r = __dn.room, R = Math.random; await (await import(new URL('js/net.js', location.href).href)).lootKit(); while (Date.now() < r.t0) await new Promise(f => setTimeout(f, 50));   // ملف اللوت بيوصل async والعدّ 3-2-1 قبل الضرب: tick قبلهم مابيولّدش صندوق (lootTick بيرجع)
        Math.random = () => .95; r.lootAt = Date.now() - 1000; r.tick();   // ساعة الحَكَم (MONO) ممكن تتأخر ميلّي ثانية عن Date.now: lootAt=الآن بالظبط كان بيخلّي الصندوق مايتولّدش أحيانًا
         Math.random = R; return { id: r.lootD.id, tier: r.lootD.tier, need: r.lootD.need[0] }; });
      ok(d.tier === 'epic', `${n}: الصندوق مش أسطوري ${d.tier}`); await p.evaluate(id => { __dn.room.lootD.what = id; }, id);
      if (n === 1) { await p.waitForFunction(() => performance.getEntriesByType('resource').filter(e => /v2\/(sahm|zelzal)\.glb/.test(e.name) && e.responseEnd > 0).length >= 2, { timeout: 20000 }).catch(() => null); ok(['manifest-rare.js', 'sahm.glb', 'zelzal.glb'].every(f => p.files.includes(f)) && !p.files.some(f => f.includes('-low')), 'صندوق نادر نزل: ملفات النادرين مانزلتش من قبل الفتح ' + p.files); info.warm = [...p.files]; }
      await shot(p, `${id}_before`); const before = await p.evaluate(() => __dn.S.cur); await p.waitForTimeout(d.need / 3 * 1000 + 400);
      await p.evaluate(d => __dn.room.handle('host', { t: 'open', id: d.id, steps: d.need, on: true }), d); const t0 = Date.now();
      await p.waitForFunction(id => __dn.S.cur === id && __dn.gun.gun?.userData.w.id === id && __dn.room.players.host.gun === id, id, { timeout: 20000 }); info[id] = { swapMs: Date.now() - t0, before };
      const s = await p.evaluate(async id => { const { byId } = await import('/js/weapons.js'), u = __dn.gun.gun.userData, h = __dn.room.players.host; return { model: !!u.act && !!u.rig, hands: u.hands.visible, rare: h.rare, main: __dn.S.main, ammo: __dn.S.ammo[id], mag: byId[id].mag, swap: document.getElementById('swp').textContent }; }, id);
      ok(s.model && s.hands, `${id}: مش بالموديل الجديد بإيديه ${JSON.stringify(s)}`); ok(s.rare === id && s.main === id && s.ammo === s.mag, `${id}: الحَكَم أو الأساسي أو الخزنة ${JSON.stringify(s)}`); ok(s.swap.includes('XD Mod.2'), `${id}: زرار التبديل مش للمسدس ${s.swap}`);
      await p.waitForTimeout(900); await shot(p, `${id}_after`);
      // طلقة حقيقية من الكيبورد (Space) على الخصم المرسوم، وبعدها نفس رسالة العميل لو الكشف ماصابش
      await p.evaluate(() => { __hits.length = 0; const P = __dn.room.players.p1; P.hp = 1000; P.sh = 50; P.safe = 0; });   // دم كتير عشان مايقعش في النص
      for (let i = 0; i < 6; i++) { await p.keyboard.down('Space'); await p.waitForTimeout(120); await p.keyboard.up('Space'); await p.waitForTimeout(150); }
      const real = await p.evaluate(() => __hits.filter(h => h.w !== 'frag')); info[id].realHits = real.length; info[id].fired = 30 - await p.evaluate(id => __dn.S.ammo[id], id); ok(info[id].fired > 0, id + ': زرار الضرب ماضربش');
      await p.evaluate(id => { const P = __dn.room.players.p1; P.hp = 1000; P.sh = 0; P.safe = 0; __hits.length = 0; __dn.room.send({ t: 'hit', target: 'p1', w: __dn.S.cur, zone: 'body', part: 'chest', n: 1, dist: 4, hd: 0 }); }, id); await p.waitForFunction(() => __hits.length);
      const all = [...real, ...await p.evaluate(() => __hits)], want = await p.evaluate(async L => { const { byId, damage } = await import('/js/weapons.js'); return L.map(h => damage(byId[h.w], h.zone, h.dist, h.n || 1)); }, all);
      ok(all.length && all.every((h, i) => h.w === id && h.gun === id && h.dmg === want[i]), `${id}: الحَكَم ماحسبش بأرقام النادر ${JSON.stringify(all)} ${want}`); info[id].dmg = all.map(h => `${h.zone}@${h.dist}:${h.dmg}`).join(' ');
      await p.keyboard.press('KeyF'); await p.waitForTimeout(900); await shot(p, `${id}_ads`); await p.keyboard.press('KeyF'); await p.waitForTimeout(400);   // التصويب بالنيشان
      // التبديل للمسدس وبالعكس: الأساسي هو النادر
      await p.keyboard.press('KeyQ'); await p.waitForFunction(() => __dn.S.cur === 'ladgha'); await p.keyboard.press('KeyQ'); await p.waitForFunction(id => __dn.S.cur === id && __dn.room.players.host.gun === id, id);
      // وقع: النادر راح، ورجع بالأساسي بتاع التجهيز
      await p.evaluate(() => { const r = __dn.room; r.players.p1.safe = 0; r.hurt(r.players.p1, r.players.host, 500, 'kaser', 'body', Date.now(), { part: 'chest', dist: 4 }); }); await p.waitForFunction(() => !__dn.S.alive);
      ok(await p.evaluate(() => !__dn.room.players.host.rare && __dn.S.main === 'kaser'), id + ': بعد الوقعة النادر لسه معاه'); await p.waitForFunction(() => __dn.S.alive && __dn.S.cur === 'kaser' && __dn.room.players.host.gun === 'kaser', { timeout: 15000 });
      await p.waitForFunction(() => __dn.S.live && !__dn.room.players.host.open, { timeout: 15000 });
    };
    await take('sahm', 1); await take('zelzal', 2);
    // رجع بعد قطع: sync فيها rare (السلاح اللي الحَكَم شايله) بيلبّسه، ومن غيرها بيرجع للأساسي. نفس دالة الرسايل في main.js (room.on)
    await p.evaluate(() => { const r = __dn.room; r.on({ ...r.snap(Date.now()), rare: 'sahm' }); }); ok(await p.waitForFunction(() => __dn.S.cur === 'sahm' && __dn.gun.gun?.userData.w.id === 'sahm' && __dn.S.main === 'sahm', null, { timeout: 15000 }).catch(() => null), 'sync فيها rare: مالبسش النادر');
    await p.evaluate(() => { const r = __dn.room; r.on(r.snap(Date.now())); }); ok(await p.waitForFunction(() => __dn.S.cur === 'kaser' && __dn.S.main === 'kaser' && !__dn.S.rare, null, { timeout: 15000 }).catch(() => null), 'sync من غير rare: مارجعش للأساسي');
    await p.evaluate(() => { const r = __dn.room; r.on({ ...r.snap(Date.now()), rare: '__proto__' }); }); await p.waitForTimeout(500); ok(await p.evaluate(() => __dn.S.cur === 'kaser' && !__dn.S.rare), 'sync بـrare باظ غيّر السلاح');
    // ذاكرة الرسم: بعد ما النادر راح، الموديل لسه في الكاش (اللعبة الجاية preload بتفضّي صوره)
    info.files = p.files;
  } catch (e) { bad.push('rare: ' + e.message); } finally { await b.close(); }
}

const port = 9460 + Math.floor(Math.random() * 200), sv = PeerServer({ port, path: '/', host: '127.0.0.1' });
try { await closed(port); await rare(port); } finally { sv.close?.(); }
console.log(JSON.stringify(info, null, 1)); console.log(bad.length ? 'FAIL\n' + bad.join('\n') : 'كله تمام'); process.exit(bad.length ? 1 : 0);
