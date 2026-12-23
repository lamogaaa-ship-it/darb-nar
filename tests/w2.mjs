// بوابة الموجة 2: ماتش حقيقي بين متصفحين (كاميرا وهمية، 844x390) للكارت والدرع والقتل والوقعة والشبح والرجوع،
// ماتش فرق بـ3، تتبع الكارت للراس بالبكسل، معرض المؤثرات، الخروج في نص كارت الوقعة، وزمن الفريم في أسوأ لحظة. محاكاة، مش موبايل حقيقي.
// node tests/w2.mjs [url]   PART=match,follow,teams,gallery,flow,frame   OUT=فولدر اللقطات   PORT=بورت PeerServer   FRAME_URLS=رابط1,رابط2
import { mkdirSync } from 'node:fs';
import { open, quit, settled } from './lib.mjs';
import { PeerServer } from 'peer';
const base = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), out = process.env.OUT, parts = (process.env.PART || 'match,follow,teams,gallery,flow').split(','), PORT = +(process.env.PORT || 9162), res = {}, bad = [];
if (out) mkdirSync(out, { recursive: true });
const W = 844, H = 390, ok = (v, m) => { if (!v) bad.push(m); return v; }, sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = async (p, n) => { if (!out) return; try { await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 55 }); } catch (e) { bad.push('shot ' + n + ': ' + e.message.split('\n')[0]); } };
const look = o => `window.__paint = ${JSON.stringify(o)}; import(location.origin + '/js/eye-core.js').then(m => window.__scene = (x, W, H) => m.mannequin(x, W, H, window.__paint)).catch(() => { });`;
const LOOKS = { a: { shirt: '#2f9e4a', jean: '#2b2f3a' }, b: { shirt: '#c22f2f', jean: '#d8d2c4' }, c: { shirt: '#2f5f9e', jean: '#6b4a2a' } };
const see = (p, k) => p.evaluate(o => { window.__paint = o; }, LOOKS[k]);
const watch = (p, n) => { p.setDefaultTimeout(40000); p.on('pageerror', e => bad.push(`${n} pageerror: ${e.message}`)); p.on('console', m => { if (m.type() === 'error' && !/^INFO:/.test(m.text())) bad.push(`${n} console.error: ${m.text().slice(0, 140)}`); }); return p; };
const vis = p => p.evaluate(() => [...document.querySelectorAll('#cards .pc')].filter(e => e.style.display !== 'none').map(e => { const q = s => e.querySelector(s), r = q({ open: '.pc-cap', mini: '.pc-mini', far: '.pc-far', ring: '.pc-ring' }[e.dataset.s] || '.pc-cap').getBoundingClientRect(); return { cls: e.className, s: e.dataset.s, name: q('.pc-n')?.textContent, x: +(r.x + r.width / 2).toFixed(1), y: +r.y.toFixed(1), bottom: +r.bottom.toFixed(1), w: +r.width.toFixed(1), op: +getComputedStyle(e).opacity, f: q('.pc-ln .f')?.style.transform, shb: q('.pc-ln .s')?.style.transform, gun: q('.pc-gi use')?.getAttribute('href'), col: getComputedStyle(q('.pc-d')).backgroundColor }; }));
const kb = p => p.evaluate(() => { const k = document.getElementById('kb'); return { text: k?.textContent.trim().replace(/\s+/g, ' '), guns: [...(k?.querySelectorAll('use') || [])].map(u => u.getAttribute('href')), medals: [...(k?.querySelectorAll('.md') || [])].map(m => m.textContent) }; });
const dc = p => p.evaluate(() => { const d = document.getElementById('dc'); return { shown: !d.hidden && !!d.textContent, text: d.textContent.trim().replace(/\s+/g, ' ').slice(0, 120), dead: document.getElementById('hud').classList.contains('dead') }; });
const pl = (p, id) => p.evaluate(id => { const q = __dn.room.players[id]; return q && { hp: q.hp, sh: q.sh, alive: q.alive, kills: q.kills }; }, id);
const until = async (p, fn, arg, timeout = 15000) => p.waitForFunction(fn, arg, { timeout }).then(() => true, () => false);
// الحالة بتتقرا بالاستنى مش مرة واحدة: العين تحت الحمل بتتأخر. المهلة ثانية بعد ما الحالة الأساسية ثبتت، وبعدها بيقع لأنه عيب حقيقي. بيرجّع آخر قراية.
const MS = +(process.env.SETTLE_MS || 1000);
const waitVis = async (p, pred, ms = MS) => { const t0 = Date.now(); let v; for (;;) { v = await vis(p); if (pred(v) || Date.now() - t0 >= ms) return v; await sleep(80); } };
const tap = (p, hold = 70) => p.tap('#fire', { timeout: 5000 }).catch(() => { }); void 0;

let SV; async function duel(url, { gunA = 'kaser', gunB = 'hoga', third = false, mode, place } = {}) {
  SV ||= PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }); const q = '?debug&ps=127.0.0.1:' + PORT, names = ['سلمى', 'نور', 'جو'], OP = [], pages = [];
  for (let i = 0; i < (third ? 3 : 2); i++) {
    const o = await open('chromium', { w: W, h: H }); OP.push(o); const k = 'abc'[i], g = [gunA, gunB, 'kaser'][i];
    await o.c.addInitScript(`if (location.protocol.startsWith('http')) { ${look(i === 0 ? LOOKS.b : LOOKS.a)} localStorage.setItem('dn-nick', '${names[i]}'); localStorage.setItem('dn-gun', '${g}'); }`);
    pages.push(watch(await o.c.newPage(), names[i]));
  }
  const [a, b, c] = pages; await a.goto(`${url}/${q}`); await a.tap('#go-duel'); await a.tap('#mk'); await a.waitForFunction(() => __dn.room?.code && document.getElementById('code').textContent); const rc = await a.evaluate(() => __dn.room.code);
  for (const [p, n] of [[b, 2], [c, 3]]) { if (!p) continue; await p.goto(`${url}/${q}&r=${rc}`); await p.tap('#go-duel'); await p.tap('#jf button'); await p.waitForFunction(n => __dn.room?.list?.length === n, n); }
  await a.waitForFunction(n => __dn.room.list.length === n, pages.length);
  const ids = { a: 'host', b: await b.evaluate(() => __dn.room.id), c: c && await c.evaluate(() => __dn.room.id) };
  if (!third) { for (const p of [a, b]) { await p.tap('#plist button'); await p.waitForFunction(() => Object.keys(__dn.room.list.find(x => x.id !== __dn.room.id).sigs).length > 0); } }
  else {
    // كل واحد يصوّر التانيين (لبس مختلف لكل واحد)، زي gear.mjs
    const own = { a: 'a', b: 'b', c: 'c' }; void own;
    const P = { a, b, c }; await Promise.all(['a', 'b', 'c'].map(async me => { for (const o of ['a', 'b', 'c']) if (o !== me) { await see(P[me], o); await P[me].waitForTimeout(500); await P[me].tap(`#plist [data-pid="${ids[o]}"] .scan`); await P[me].waitForFunction(([id, m]) => __dn.S.screen === 'lobby' && __dn.room.list.find(x => x.id === id)?.sigs[m], [ids[o], ids[me]]); } }));
  }
  if (mode) { await a.tap('#mode'); await a.tap(`#lb-opts [data-m=${mode}]`); await b.waitForFunction(m => __dn.room.mode === m, mode); }
  if (place) { await a.tap('#place'); await a.tap(`#lb-opts [data-p=${place}]`); await b.waitForFunction(w => __dn.room.place === w, place); }
  for (const p of pages.slice(1)) await p.tap('#ready');
  await a.waitForFunction(() => !document.getElementById('start').disabled); await a.tap('#start'); for (const p of pages) await p.waitForFunction(() => __dn.S.live); for (const p of pages) await settled(p);   // الحكم بالبكسل: التركيب بيوقّف العين لحظة، والاختبار ده بتاع الكروت والماتش
  return { a, b, c, ids, pages, close: async () => { for (const o of OP) await o.b.close().catch(() => { }); } };
}

// ---------- 1) ماتش حقيقي: كارت، دم بينقص، كسر الدرع، قتلة بـ3 أسلحة، وقع وشبح، رجوع وحماية، كارت الوقعة، دم قليل ----------
async function match() {
  const r = res.match = { seq: [] }, M = await duel(base, { gunA: 'kaser', gunB: 'hoga' }), { a, b, ids } = M;
  try {
    await a.waitForFunction(() => __dn.eye.aim?.who); await b.waitForFunction(() => __dn.eye.aim?.who); await sleep(900); for (let k = 0; k < 40 && !(await vis(a)).length; k++) await sleep(250);   // الكارت بيستنى الكشف يلاقي الخصم: على الماك المزحوم ممكن ياخد ثواني
    r.cardFull = await vis(a); ok(r.cardFull.length === 1, 'match: كارت الخصم مش ظاهر عند صاحب الغرفة ' + JSON.stringify(r.cardFull)); ok(r.cardFull[0]?.name === 'نور', 'match: اسم الكارت ' + r.cardFull[0]?.name);
    r.cardFullB = await vis(b); ok(r.cardFullB.length === 1, 'match: كارت الخصم مش ظاهر عند الضيف'); await shot(a, 'm01_card_full_a'); await shot(b, 'm01_card_full_b');
    const hp = await pl(a, ids.b); ok(hp.hp === 100 && hp.sh === 50, 'match: الدم والدرع مش كاملين في البداية ' + JSON.stringify(hp));
    // ضرب بالطلقة الواحدة وتسجيل الكارت بعد كل ضربة
    let seenShield = false, seenBreak = false, seenLow = false, lastSh = 50;
    for (let i = 0; i < 40; i++) {
      await tap(a); await sleep(260); const s = await pl(a, ids.b); if (!s.alive) break; const tot = s.hp + s.sh; let c = (await vis(a))[0]; for (let k = 0; k < 10 && !c && s.hp > 0; k++) { await sleep(200); c = (await vis(a))[0]; }   // الكشف بيفقد الخصم لحظة والماك مزحوم: نستنى الكارت يرجع بدل ما نحكم على undefined
      r.seq.push([s.sh, s.hp, c?.shb, c?.f, c?.cls?.includes('lo') ? 'lo' : '']);
      if (!seenShield && s.sh < 50 && s.sh > 0) { seenShield = true; await shot(a, 'm02_shield_hit_a'); await shot(b, 'm02_shield_hit_b'); }
      if (!seenBreak && s.sh === 0 && lastSh > 0) { seenBreak = true; await shot(a, 'm03_shield_break_a'); await shot(b, 'm03_shield_break_b'); }
      if (!seenLow && s.hp < 30 && s.hp > 0) { seenLow = true; await shot(a, 'm04_low_a'); await shot(b, 'm04_low_b'); for (let k = 0; k < 10 && !c?.cls?.includes('lo'); k++) { await sleep(200); c = (await vis(a))[0] ?? c; } r.low = c?.cls; ok(c?.cls?.includes('lo'), 'match: الكارت ماعلّمش دم قليل ' + c?.cls); }
      lastSh = s.sh; if (tot <= 0) break;
    }
    ok(seenShield && seenBreak, 'match: ماشفتش كسر الدرع على الكارت: ' + JSON.stringify({ seenShield, seenBreak }));
    // أول قتلة (ACR)
    ok(await until(a, () => /وقّعت/.test(document.getElementById('kb')?.textContent || ''), null, 8000), 'match: بانر القتل ماظهرش عند القاتل');
    r.kb1 = await kb(a); await shot(a, 'm05_kill_banner_a');
    ok(await until(b, () => !document.getElementById('dc').hidden), 'match: كارت الوقعة ماظهرش عند الميت'); await sleep(250); r.dc1 = await dc(b); await shot(b, 'm06_death_card_b'); await shot(a, 'm06_down_a');
    r.downCard = await vis(a); ok(r.downCard.some(x => x.cls.includes('dn')), 'match: كارت الميت مابقاش «وقع» عند القاتل ' + JSON.stringify(r.downCard.map(x => x.cls)));
    await sleep(1400); await shot(a, 'm07_ghost_a'); await shot(b, 'm07_dead_b'); r.dc1b = await dc(b);
    // الرجوع والحماية
    ok(await until(b, () => __dn.S.alive && __dn.S.hp > 0, null, 12000), 'match: الميت مارجعش'); await shot(b, 'm08_respawn_b'); await shot(a, 'm08_respawn_a'); r.afterRespawn = await vis(a); r.dcAfter = await dc(b);
    ok(!r.dcAfter.shown && !r.dcAfter.dead, 'match: كارت الوقعة فاضل بعد الرجوع ' + JSON.stringify(r.dcAfter));
    await tap(a); await sleep(500); const safe = await pl(a, ids.b); r.safe = safe; ok(safe.hp === 100 && safe.sh === 50, 'match: الحماية بعد الرجوع ماشتغلتش ' + JSON.stringify(safe));
    // القتلة التانية: نور بـPump Shotgun تقتل سلمى (سلاح مختلف)
    await see(b, 'a'); await b.waitForFunction(() => __dn.eye.aim?.who); await sleep(2200);
    r.hogaLog = []; for (let i = 0; i < 10; i++) { await tap(b, 100); await sleep(950); const s = await pl(a, ids.a); r.hogaLog.push([s.sh, s.hp, await b.evaluate(() => [__dn.S.ammo.hoga, __dn.S.cur, !!__dn.eye.aim?.who, __dn.eye.aim?.who?.id].join('/'))]); if (!s.alive) break; }
    ok(await until(b, () => /وقّعت/.test(document.getElementById('kb')?.textContent || ''), null, 8000), 'match: بانر القتل التاني ماظهرش'); r.kb2 = await kb(b); await shot(b, 'm09_kill_banner_hoga_b');
    ok(await until(a, () => !document.getElementById('dc').hidden), 'match: كارت وقعة التاني ماظهرش'); await sleep(250); r.dc2 = await dc(a); await shot(a, 'm10_death_card_a');
    ok(await until(a, () => __dn.S.alive && __dn.S.hp > 0, null, 12000), 'match: سلمى مارجعتش'); await sleep(2300);
    // قتلة تالتة: سلمى بـXD Mod.2
    await a.tap('#swp'); await until(a, () => __dn.S.cur === 'ladgha', null, 3000); await sleep(500);
    await a.waitForFunction(() => __dn.eye.aim?.who); for (let i = 0; i < 25; i++) { await tap(a); await sleep(420); const s = await pl(a, ids.b); if (!s.alive) break; }
    ok(await until(a, () => /وقّعت/.test(document.getElementById('kb')?.textContent || ''), null, 8000), 'match: بانر القتل التالت ماظهرش'); r.kb3 = await kb(a); await shot(a, 'm11_kill_banner_ladgha_a');
    const guns = new Set([...r.kb1.guns, ...r.kb2.guns, ...r.kb3.guns]); r.killGuns = [...guns]; ok(guns.size >= 2, 'match: القتلات مش بسلاحين مختلفين ' + [...guns]);
    r.medals = [r.kb1.medals, r.kb2.medals, r.kb3.medals];
    // كارت الخصم مايفضلش بعد ما اللاعب يخرج
    await quit(b); await b.waitForFunction(() => document.body.dataset.screen === 'home'); await sleep(2500); r.afterGuestQuit = { cards: (await vis(a)).length, screen: await a.evaluate(() => __dn.S.screen) }; ok(r.afterGuestQuit.cards === 0, 'match: كارت فاضل بعد خروج الضيف');
  } catch (e) { bad.push('match: ' + e.message.split('\n')[0]); for (const p of [a, b]) bad.push('  حالة: ' + await p.evaluate(() => JSON.stringify({ scr: __dn.S.screen, live: __dn.S.live, alive: __dn.S.alive, who: __dn.eye.aim?.who?.id })).catch(() => '?')); await shot(a, 'm_fail_a'); await shot(b, 'm_fail_b'); }
  finally { await M.close(); }
}

// ---------- 2) الكارت بيتبع الراس بالبكسل + مش على اللي مش في الغرفة + بيختفي في الدخان ----------
async function follow() {
  const r = res.follow = {}, /* مكان فيه ناس: اللي مش بيلعب مالوش كارت. المكان الخاص في tests/place.mjs */ M = await duel(base, { gunA: 'kaser', gunB: 'kaser', place: 'public' }), { a, b, ids } = M;
  try {
    await a.waitForFunction(() => __dn.eye.aim?.who); await sleep(800);
    // العروسة أصغر (عشان الراس تبان) وبتتحرك. الحقيقة: الشعر لونه #2a1d16 في الصورة، من غير الـHUD
    const pose = (dx, s, dy = 230) => a.evaluate(([dx, s, dy]) => { window.__scene = (x, W, H) => { import('/js/eye-core.js').then(() => 0); x.fillStyle = '#b9c4c9'; x.fillRect(0, 0, W, H); x.save(); x.translate(W * (1 - s) / 2 + dx, H * (1 - s) / 2 + dy); x.scale(s, s); window.__man(x, W, H, window.__paint); x.restore(); }; }, [dx, s, dy]);
    await a.evaluate(async () => { window.__man = (await import('/js/eye-core.js')).mannequin; });
    const probe1 = async n => {
      const card = (await vis(a))[0]; const hs = await a.evaluate(() => { const p = __dn.seenNow?.[0]?.pts?.head; return p && { x: p.x, y: p.y, r: p.r }; });
      await a.addStyleTag({ content: '#hud{visibility:hidden!important}' }).then(async h => { await a.evaluate(() => { const c = __dn.cine; if (c) { c.begin = o => Object.getPrototypeOf(c).begin.call(c, { ...o, on: false }); } }); await sleep(160); const png = (await a.screenshot()).toString('base64'); await a.evaluate(() => { if (__dn.cine) delete __dn.cine.begin; }); await h.evaluate(e => e.remove()); // الشعر بيتلقي بلون الفيديو الخام، فالقياس من غير تلوين js/cine
        const hair = await a.evaluate(async b64 => { const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()), c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext('2d'); g.drawImage(bm, 0, 0); const d = g.getImageData(0, 0, bm.width, bm.height).data, k = bm.width / innerWidth; let sx = 0, n = 0, top = 1e9, bot = -1; for (let y = 0; y < bm.height; y++) for (let x = 0; x < bm.width; x++) { const i = (y * bm.width + x) * 4; if (Math.hypot(d[i] - 42, d[i + 1] - 29, d[i + 2] - 22) < 16) { sx += x; n++; if (y < top) top = y; if (y > bot) bot = y; } } return n > 30 ? { x: sx / n / k, top: top / k, bot: bot / k, n } : null; }, png);
        r[n] = { card: card && { x: card.x, y: card.y, bottom: card.bottom, op: card.op }, anchorHead: hs, hair, dx_card_vs_hair: card && hair ? +(card.x - hair.x).toFixed(1) : null, dy_cardbottom_vs_hairtop: card && hair ? +(hair.top - card.bottom).toFixed(1) : null }; });
      await shot(a, 'f_' + n);
    };
    // القياس بيتعاد لحد ما الشعر والكارت يبانوا الاتنين (ثانية بالكتير)، وبعدها «ماقدرتش أقيس» عيب حقيقي
    const probe = async n => { const t0 = Date.now(); do { await probe1(n); if (r[n]?.hair && r[n]?.card) return; } while (Date.now() - t0 < MS); };
    await pose(0, .6); await sleep(1800); await probe('mid'); await pose(-110, .6); await sleep(1800); await probe('left'); await pose(110, .6); await sleep(1800); await probe('right'); await pose(0, .6, 300); await sleep(1800); await probe('mid_low'); await pose(0, .6, 360); await sleep(1800); await probe('mid_lower');
    const d = ['left', 'mid_low', 'mid_lower', 'right'].map(k => r[k]?.dx_card_vs_hair); r.dx_values = d; r.dx_spread = d.every(Number.isFinite) ? +(Math.max(...d) - Math.min(...d)).toFixed(1) : null;
    const dy = ['left', 'mid_low', 'mid_lower', 'right'].map(k => r[k]?.dy_cardbottom_vs_hairtop); r.dy_values = dy;
    ok(r.dx_spread !== null, 'follow: ماقدرتش أقيس (الشعر أو الكارت مش ظاهرين) ' + JSON.stringify(r)); r.shiftOfHead = r.left?.hair && r.right?.hair ? +(r.right.hair.x - r.left.hair.x).toFixed(1) : null; r.shiftOfCard = r.left?.card && r.right?.card ? +(r.right.card.x - r.left.card.x).toFixed(1) : null;
    await a.evaluate(() => { window.__scene = (x, W, H) => window.__man(x, W, H, window.__paint); });
    // لبس مش بتاع حد في الغرفة: ما يبقاش في كارت باسم
    await a.evaluate(() => { window.__paint = { shirt: '#e0c020', jean: '#552288', skin: '#8d5a3c' }; }); await sleep(2500); r.stranger = await vis(a); await shot(a, 'f_stranger'); ok(r.stranger.length === 0, 'follow: كارت على حد مش في الغرفة ' + JSON.stringify(r.stranger));
    await see(a, 'b'); await a.waitForFunction(() => __dn.eye.aim?.who); ok((await waitVis(a, v => v.length === 1)).length === 1, 'follow: الكارت مارجعش لما اللاعب رجع');
    // دخان: نور يرمي دخان، الكارت يختفي عند سلمى
    await b.tap('#smk'); ok(await until(a, id => __dn.hidden[id] > performance.now(), ids.b, 6000), 'follow: الدخان ماوصلش'); await sleep(900); r.inSmoke = await vis(a); await shot(a, 'f_smoke_a'); await shot(b, 'f_smoke_b'); ok(r.inSmoke.length === 0, 'follow: الكارت ظاهر جوه الدخان ' + JSON.stringify(r.inSmoke));
    ok(await until(a, id => !(__dn.hidden[id] > performance.now()), ids.b, 9000), 'follow: الدخان ماخلصش'); r.afterSmoke = (await waitVis(a, v => v.length === 1)).length; ok(r.afterSmoke === 1, 'follow: الكارت مارجعش بعد الدخان');
  } catch (e) { bad.push('follow: ' + e.message.split('\n')[0]); await shot(a, 'f_fail'); } finally { await M.close(); }
}

// ---------- 3) فرق بـ3: كارت الزميل لونه مختلف ومايتضربش ----------
async function teams() {
  const r = res.teams = {}, M = await duel(base, { third: true, mode: 'teams', gunA: 'kaser', gunB: 'kaser' }), { a, b, c, ids } = M;
  try {
    const t = await a.evaluate(() => __dn.room.list.map(p => p.team)); r.teams = t.join(''); ok(r.teams === '010', 'teams: توزيع الفرق ' + r.teams); await sleep(1100);
    await see(a, 'c'); await a.waitForFunction(() => __dn.eye.aim?.status === 'ally'); const ally = await waitVis(a, v => v.length === 1 && v[0].cls.includes('ally')); r.ally = ally; await shot(a, 't_ally_a');
    ok(ally.length === 1 && ally[0].cls.includes('ally'), 'teams: كارت الزميل مش متعلّم ally ' + JSON.stringify(ally.map(x => x.cls)));
    for (let i = 0; i < 6; i++) { await tap(a, 120); await sleep(300); } const hc = await pl(a, ids.c); r.allyHp = hc; ok(hc.hp === 100 && hc.sh === 50, 'teams: الزميل اتضرب ' + JSON.stringify(hc));
    await see(a, 'b'); await a.waitForFunction(() => __dn.eye.aim?.who && __dn.eye.aim.status !== 'ally'); const en = await waitVis(a, v => v.length === 1 && !v[0].cls.includes('ally') && v[0].col !== ally[0]?.col); r.enemy = en; await shot(a, 't_enemy_a');
    ok(en.length === 1 && !en[0].cls.includes('ally'), 'teams: كارت الخصم طلع ally ' + JSON.stringify(en.map(x => x.cls)));
    r.colorAlly = ally[0]?.col; r.colorEnemy = en[0]?.col; ok(r.colorAlly && r.colorEnemy && r.colorAlly !== r.colorEnemy, 'teams: لون شريط الدم نفسه للزميل والخصم ' + r.colorAlly + ' / ' + r.colorEnemy);
    // الألوان المحسوبة للإطار/الاسم
    r.allyStyle = await a.evaluate(() => { const e = document.querySelector('#cards .pc.ally'); return e && { border: getComputedStyle(e).borderColor, name: getComputedStyle(e.querySelector('.pc-n')).color, bg: getComputedStyle(e).backgroundColor }; });
  } catch (e) { bad.push('teams: ' + e.message.split('\n')[0]); await shot(a, 't_fail'); } finally { await M.close(); }
}

// ---------- 4) معرض المؤثرات: كل زرار ----------
async function gallery() {
  const { b, c } = await open('chromium', { w: W, h: H }), r = res.gallery = {};
  try {
    const p = watch(await c.newPage(), 'gallery'); await p.goto(`${base}/?debug`); await p.waitForFunction(() => window.__dn); await p.tap('#go-set'); await p.tap('#go-lab'); await p.waitForFunction(() => __dn.S.mode === 'lab' && __dn.eye.at > 0); await sleep(600);
    await shot(p, 'g_lab'); await p.tap('#labfx'); await p.waitForFunction(() => __dn.gallery.on); await sleep(500); await shot(p, 'g_open');
    const names = await p.evaluate(() => [...document.querySelectorAll('#fxgal .sc button')].map(x => x.textContent)); r.buttons = names.length; ok(names.length >= 30, 'gallery: عدد الزراير ' + names.length);
    let i = 0; const shots = new Set(['ضربة نار', 'كسر الدرع', 'قتل', 'شبح', 'رجوع', 'في الراس', 'على الدرع', 'دم قليل', 'موت', 'انفجار', 'دخان']);
    for (const n of names) { const h = await p.evaluateHandle(n => [...document.querySelectorAll('#fxgal .sc button')].find(x => x.textContent === n), n); await h.asElement().evaluate(e => e.click()); await sleep(shots.has(n) ? 420 : 120); if (shots.has(n) && out) { await shot(p, `g_${String(++i).padStart(2, '0')}_${n.replace(/\s/g, '_')}`); } if (n === 'دم قليل' || n === 'موت' || n === 'شبح') await h.asElement().evaluate(e => e.click()); }
    r.afterAll = await p.evaluate(() => ({ on: __dn.gallery.on, canv: !!document.getElementById('fxman') })); await sleep(300);
    await p.evaluate(() => document.querySelector('#fxgal .x').click()); await sleep(400); r.closed = await p.evaluate(() => !__dn.gallery.on && !document.body.classList.contains('fxgal')); ok(r.closed, 'gallery: القفل مانضّفش');
    for (const q of ['خفيف', 'متوسط', 'عالي']) { await p.evaluate(() => __dn.gallery.open()); await sleep(200); await p.evaluate(q => [...document.querySelectorAll('#fxgal .sc button')].find(x => x.textContent === q).click(), q); await sleep(300); await p.evaluate(() => document.querySelector('#fxgal .x').click()); }
  } catch (e) { bad.push('gallery: ' + e.message.split('\n')[0]); } finally { await b.close(); }
}

// ---------- 5) خروج في نص كارت الوقعة، ونهاية الماتش وإنت واقع، وبعدها تدريب ----------
async function flow() {
  const r = res.flow = {};
  const clean = async (p, n) => { const st = await p.evaluate(() => { const d = document.getElementById('dc'), c = document.querySelector('#cards'); return { screen: document.body.dataset.screen, dcHidden: d.hidden && !d.textContent, dead: document.getElementById('hud').classList.contains('dead'), cards: [...document.querySelectorAll('#cards .pc,#cards .pm')].filter(e => e.style.display !== 'none').length, kb: document.getElementById('kb')?.textContent.trim(), streak: !document.getElementById('streak')?.hidden, bodyCls: document.body.className, bodyFilter: getComputedStyle(document.body).filter, stageFilter: getComputedStyle(document.getElementById('stage')).filter, fxgal: document.body.classList.contains('fxgal'), tag: document.getElementById('tag')?.textContent, tagOn: document.getElementById('tag')?.className, roster: __dn.eye.roster?.length, mode: __dn.S.mode }; });
    r[n] = st; ok(st.dcHidden && !st.dead && st.cards === 0 && !st.kb, `flow ${n}: فاضل من الماتش ${JSON.stringify(st)}`); if (/training/.test(n)) ok(!st.tag || st.mode !== 'solo', `flow ${n}: اسم لاعب باقي في التدريب: ${st.tag} (roster ${st.roster})`); ok(!st.fxgal && st.bodyFilter === 'none' && st.stageFilter === 'none', `flow ${n}: فلتر/معرض باقي ${JSON.stringify(st)}`); return st; };
  const gray = async (p, n) => { // متوسط التشبع في الصورة: شاشة رمادي = قريب من صفر
    const png = (await p.screenshot()).toString('base64'); const s = await p.evaluate(async b64 => { const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()), c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext('2d'); g.drawImage(bm, 0, 0); const d = g.getImageData(0, 0, bm.width, bm.height).data; let t = 0, k = 0; for (let i = 0; i < d.length; i += 40) { const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); t += mx ? (mx - mn) / mx : 0; k++; } return t / k; }, png); r[n + '_sat'] = +s.toFixed(3); return s; };
  // أ) خروج في نص كارت الوقعة
  { const M = await duel(base, { gunA: 'kaser', gunB: 'kaser' }), { a, b, ids } = M;
    try {
      await see(b, 'a'); await b.waitForFunction(() => __dn.eye.aim?.who); await a.waitForTimeout(2300);
      for (let i = 0; i < 40; i++) { await tap(b); await sleep(260); const s = await pl(a, ids.a); if (!s.alive) break; }
      ok(await until(a, () => !document.getElementById('dc').hidden), 'flow: كارت الوقعة ماظهرش'); await sleep(700); await shot(a, 'x01_dead_card'); await quit(a); await a.waitForFunction(() => document.body.dataset.screen === 'home'); await sleep(900); await shot(a, 'x02_home_after_quit'); await clean(a, 'afterQuitMidDeath'); await gray(a, 'home1');
      await a.tap('#go-solo'); await a.waitForFunction(() => __dn.S.live); await sleep(1500); await shot(a, 'x03_training_after'); await clean(a, 'trainingAfterQuit'); const sat = await gray(a, 'training1'); ok(sat > .12, 'flow: التدريب رمادي بعد الخروج ' + sat);
      ok(await a.evaluate(() => __dn.S.alive && __dn.S.hp === 100 && __dn.drones.run), 'flow: حالة التدريب مش سليمة بعد الخروج'); await a.tap('#fire'); await sleep(300);
    } catch (e) { bad.push('flow A: ' + e.message.split('\n')[0]); await shot(a, 'x_failA'); } finally { await M.close(); } }
  // ب) نهاية الماتش وأنا واقع
  { const M = await duel(base, { gunA: 'kaser', gunB: 'kaser' }), { a, b, ids } = M;
    try {
      await see(b, 'a'); await b.waitForFunction(() => __dn.eye.aim?.who); await a.evaluate(id => { __dn.room.players[id].kills = 14; }, ids.b); await sleep(2300);
      for (let i = 0; i < 40; i++) { await tap(b); await sleep(260); if (await a.evaluate(() => __dn.S.screen === 'done')) break; }
      ok(await until(a, () => __dn.S.screen === 'done', null, 10000), 'flow: الماتش ماخلصش'); await sleep(900); await shot(a, 'x04_done_while_dead'); r.done = await a.evaluate(() => ({ title: document.getElementById('dtitle').textContent, dead: document.getElementById('hud').classList.contains('dead'), dcHidden: document.getElementById('dc').hidden }));
      await gray(a, 'done'); await a.tap('#dhome'); await a.waitForFunction(() => document.body.dataset.screen === 'home'); await sleep(700); await clean(a, 'afterDoneHome');
      await a.tap('#go-solo'); await a.waitForFunction(() => __dn.S.live); await sleep(1500); await shot(a, 'x05_training_after_done'); await clean(a, 'trainingAfterDone'); const sat = await gray(a, 'training2'); ok(sat > .12, 'flow: التدريب رمادي بعد نهاية الماتش ' + sat);
      ok(await a.evaluate(() => __dn.S.alive && __dn.S.hp === 100), 'flow: حالة التدريب بعد نهاية الماتش'); await a.tap('#fire'); await sleep(300);
      // ودخول التدريب تاني من غير ما نرجع للرئيسية (زي «العب تاني»)
    } catch (e) { bad.push('flow B: ' + e.message.split('\n')[0]); await shot(a, 'x_failB'); } finally { await M.close(); } }
}

// ---------- 6) زمن الفريم في أسوأ لحظة: قتلة Pump Shotgun + كارت + ضرب مستمر. معالج أبطأ 4 مرات ----------
async function frame() {
  const urls = (process.env.FRAME_URLS || base).split(','), g = {}, q = (a, p) => +a[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(1);
  for (let rnd = 0; rnd < 2; rnd++) for (const u of urls) {
    const M = await duel(u, { gunA: 'hoga', gunB: 'kaser' }), { a } = M;
    try {
      await a.waitForFunction(() => __dn.eye.aim?.who); await sleep(1000); const s = await a.context().newCDPSession(a); await s.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await sleep(600);
      const k0 = await a.evaluate(() => Object.values(__dn.room.players).reduce((n, p) => n + p.kills, 0)); let go = true; const loop = (async () => { while (go) { await a.tap('#fire', { timeout: 3000 }).catch(() => { }); await sleep(850); } })();
      const m = await a.evaluate(() => new Promise(ok => { const x = []; let last = performance.now(); const t0 = last; (function f() { const n = performance.now(); x.push(n - last); last = n; n - t0 < 12000 ? requestAnimationFrame(f) : ok(x); })(); }));
      go = false; await loop; const k1 = await a.evaluate(() => Object.values(__dn.room.players).reduce((n, p) => n + p.kills, 0)); const cards = (await vis(a)).length;
      (g[u] ||= { x: [], kills: 0, cards: 0 }).x.push(...m); g[u].kills += k1 - k0; g[u].cards = Math.max(g[u].cards, cards);
    } catch (e) { bad.push('frame: ' + e.message.split('\n')[0]); } finally { await M.close(); }
  }
  res.frame = Object.fromEntries(Object.entries(g).map(([k, v]) => { const a = v.x.sort((x, y) => x - y); return [k, { p50: q(a, .5), p95: q(a, .95), p99: q(a, .99), max: +a[a.length - 1].toFixed(1), over33_pct: +(a.filter(x => x > 33).length / a.length * 100).toFixed(1), over25_pct: +(a.filter(x => x > 25).length / a.length * 100).toFixed(1), kills: v.kills, cards: v.cards, n: a.length }]; }));
}

for (const [n, f] of [['match', match], ['follow', follow], ['teams', teams], ['gallery', gallery], ['flow', flow], ['frame', frame]]) if (parts.includes(n)) { try { await f(); } catch (e) { bad.push(n + ' وقع: ' + e.message.split('\n')[0]); } }
console.log(JSON.stringify({ res, bad }, null, 1)); process.exit(bad.length ? 1 : 0);
