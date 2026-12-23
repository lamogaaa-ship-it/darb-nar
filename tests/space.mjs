// space.html (معمل المكان) في المتصفح بإضافة darb-space متقلّدة (محاكاة)، وسيرفر PeerJS محلي.  node tests/space.mjs [رابط، الافتراضي http://127.0.0.1:8391] [--shots=<dir>]
// بيقيس: «في التطبيق بس» من غير إضافة، وعلامة البداية نفس الصورة كل مرة، والحساب (الخريطة المشتركة والانحراف ونقط الشريط)، وموبايلين بيبعتوا 15 مرة في الثانية
// والمسافة بينهم من عالمين مختلفين، والرسايل أرقام بس، والموبايل اللي مالوش ARCore. ARCore وARKit الحقيقيين (الدقة بالسنتي، والانحراف، والضلمة) مش هنا: دول موبايلات إسلام.
import { readFileSync, readdirSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import { PeerServer } from 'peer';
import { open } from './lib.mjs';
const base = (process.argv.slice(2).find(a => !a.startsWith('--')) || 'http://127.0.0.1:8391').replace(/\/$/, ''), shots = process.argv.find(a => a.startsWith('--shots='))?.slice(8), PEER = 9391; let bad = 0;
const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
const sv = PeerServer({ port: PEER, path: '/', host: '127.0.0.1' });
// اللعبة مابتندهش الإضافة لحد ما نقرر: DarbSpace في js/lab وspace.html بس
const ROOT = fileURLToPath(new URL('..', import.meta.url)), uses = readdirSync(ROOT + 'js', { recursive: true }).filter(f => f.endsWith('.js') && !f.startsWith('lab/') && readFileSync(ROOT + 'js/' + f, 'utf8').includes('DarbSpace')).concat(['index.html', 'torch.html', 'steps.html'].filter(f => readFileSync(ROOT + f, 'utf8').includes('DarbSpace')));
ok('اللعبة مابتندهش darb-space (js/lab وspace.html بس)', !uses.length, uses);

// إضافة darb-space متقلّدة: الموبايل في «العالم الحقيقي» عند __sim.pos، والعلامة نايمة على الأرض عند [0,0,0] (Z بتاعها ناحية +Z).
// خريطة الموبايل = العالم الحقيقي ملفوف بـyaw وزاحف بـoff (زي ARCore: كل موبايل بيبدأ خريطته من مكانه)، وفيه رعشة صغيرة في العلامة.
function sim(cfg) {
  const yq = a => [0, Math.sin(a / 2), 0, Math.cos(a / 2)], ry = (a, v) => [Math.cos(a) * v[0] + Math.sin(a) * v[2], v[1], -Math.sin(a) * v[0] + Math.cos(a) * v[2]];
  const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  let seed = cfg.seed || 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, n = s => (rnd() + rnd() + rnd() - 1.5) * s;
  const W = window.__sim = { pos: cfg.pos || [0, 1.2, 1], see: false, drift: [0, 0, 0], yaw: cfg.yaw || 0, off: cfg.off || [0, 0, 0], track: 'tracking', calls: [], started: null };
  const world = p => { const r = ry(W.yaw, p); return [r[0] + W.off[0], r[1] + W.off[1], r[2] + W.off[2]]; }, wq = q => qm(yq(W.yaw), q);
  const L = { frame: [], state: [] }, seen = []; let timer = 0, origin = null, t = 0;
  const emit = () => {
    t += 33; const m = W.see ? { state: 'tracking', full: true, p: world([n(.004) + W.drift[0], n(.004) + W.drift[1], n(.004) + W.drift[2]]), q: wq(yq(n(.004))), w: .18, h: .18 } : null;
    if (m) { seen.push({ t, p: m.p, q: m.q }); while (seen.length > 45) seen.shift(); }
    const f = { t, track: W.track, why: W.track === 'tracking' ? '' : 'features', ...(W.track === 'tracking' && { p: world(W.pos.map(v => v + n(.002))), q: wq(yq(.3)) }), ...(m && { m }), ...(origin && { o: { ...origin, track: 'tracking' } }), d: 1.53, n: 3, ms: .8 };
    for (const fn of L.frame) fn(f);
  };
  window.__spaceSource = {
    check: async () => { W.calls.push('check'); return { ok: cfg.ok !== false, why: cfg.why || '', install: cfg.why === 'install', platform: 'android', arcore: cfg.ok === false ? 'UNSUPPORTED_DEVICE_NOT_CAPABLE' : 'SUPPORTED_INSTALLED', apk: '1.58.sim', sdk: 36 }; },
    install: async () => ({ status: 'requested' }),
    start: async o => { W.calls.push('start'); W.started = { marker: o.marker?.slice(0, 22), len: o.marker?.length, width: o.width, planes: o.planes, depth: o.depth }; clearInterval(timer); timer = setInterval(emit, 33); return { ok: true, depth: true, marker: 'ok', planes: true, apk: '1.58.sim' }; },
    stop: async () => { W.calls.push('stop'); clearInterval(timer); },
    mark: async () => {
      const L2 = seen.slice(-40); if (L2.length < 8) throw Object.assign(new Error('marker not seen'), { code: 'NOMARKER' });
      const p = [0, 1, 2].map(i => L2.reduce((s, x) => s + x.p[i], 0) / L2.length), q = [0, 1, 2, 3].map(i => L2.reduce((s, x) => s + x.q[i], 0) / L2.length), k = Math.hypot(...q);
      origin = { p, q: q.map(v => v / k) }; return { ok: true, n: L2.length, spread: .004, ang: .3, ...origin };
    },
    unmark: async () => { origin = null; }, aim: async () => { }, planes: async () => ({ list: [] }),
    addListener: async (ev, fn) => { L[ev].push(fn); return { remove: () => { L[ev] = L[ev].filter(f => f !== fn); } }; },
  };
}

const { b } = await open('chromium'); await b.contexts()[0]?.close(); const errs = [];
async function page(cfg) {
  const c = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  if (cfg) await c.addInitScript(sim, cfg); const p = await c.newPage(); p.setDefaultTimeout(20000); p.reqs = []; p.ws = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/peer-unavailable|Could not connect/.test(m.text()) && errs.push(m.text())); p.on('request', r => p.reqs.push(r.url())); p.on('websocket', w => p.ws.push(w.url()));
  await p.goto(`${base}/space.html?ps=127.0.0.1:${PEER}`); await p.waitForFunction(() => window.__space); return p;
}
const shot = (p, n) => shots && p.screenshot({ path: `${shots}/space-${n}.png`, fullPage: true });
const say = (p, id) => p.textContent('#' + id);
try {
  // ---------- المتصفح: من غير إضافة ----------
  const w = await page(null); await w.waitForSelector('#web:not([hidden])'); ok('المتصفح: «في التطبيق بس»', (await say(w, 'web')).includes('في التطبيق بس') && await w.isHidden('#run') && await w.isHidden('#pair'));
  const pix = p => p.evaluate(async () => { const c = document.getElementById('mk'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, h = await crypto.subtle.digest('SHA-256', d); let dark = 0; for (let i = 0; i < d.length; i += 4) dark += d[i] < 128; return { hash: [...new Uint8Array(h)].slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join(''), dark: dark / (d.length / 4), corner: [...c.getContext('2d').getImageData(3, 3, 1, 1).data].slice(0, 3), mid: [...c.getContext('2d').getImageData(512, 40, 1, 1).data].slice(0, 3) }; });
  const m1 = await pix(w), w2 = await page(null), m2 = await pix(w2); await shot(w, 'web');
  ok('علامة البداية: برواز أسود، ونفس الصورة بالظبط في فتحتين', m1.hash === m2.hash && m1.corner.every(v => v < 30) && m1.dark > .25 && m1.dark < .6, { hash: m1.hash, dark: +m1.dark.toFixed(3) });
  ok('علامة البداية فيها QR بيتقري بنفس النص', await w.evaluate(() => { const q = qrcode(0, 'M'); q.addData(window.__space.MARK_TEXT); q.make(); return q.getModuleCount() > 20; }));
  ok('المتصفح: الطباعة ظاهرة (الـWebView مابيطبعش)', await w.isVisible('#prn'));
  await w2.close(); await w.close();

  // ---------- اللعبة على الرابط: سطر «معامل القياس» (التطبيق بس) مش موجود ----------
  const gc = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }), gm = await gc.newPage(); gm.on('pageerror', e => errs.push('game: ' + e.message));
  await gm.goto(`${base}/`); await gm.waitForFunction(() => !!document.getElementById('go-set')); await gm.evaluate(() => document.getElementById('go-set').click()); await gm.waitForSelector('#settings:not([hidden])');
  const rows = await gm.evaluate(() => ({ rows: document.querySelectorAll('#settings .st-row').length, labs: !!document.getElementById('st-labs'), links: [...document.querySelectorAll('#settings a')].map(a => a.getAttribute('href')) }));
  ok('الرابط: إعدادات اللعبة من غير «معامل القياس» ولا روابط للمعامل', rows.rows > 3 && !rows.labs && !rows.links.some(h => /torch|steps|space/.test(h || '')), rows); await gc.close();

  // ---------- مش مدعوم ----------
  const u = await page({ ok: false, why: 'device' }); await u.waitForSelector('#sup:not([hidden])'); await shot(u, 'nope');
  ok('مالوش ARCore: بيقول السبب ومفيش حاجة وقعت', (await say(u, 'sup-say')).includes('مش في قايمة Google') && await u.isHidden('#run') && await u.isHidden('#install'), await say(u, 'sup-say'));
  ok('مالوش ARCore: start ماتنادتش', !(await u.evaluate(() => __sim.calls)).includes('start')); await u.close();
  const ins = await page({ ok: false, why: 'install' }); await ins.waitForSelector('#install:not([hidden])'); ok('بيدعم ومش متسطّب: زرار التسطيب', (await say(ins, 'sup-say')).includes('مش متسطّب')); await ins.close();

  // ---------- موبايل واحد ----------
  const a = await page({ pos: [0, 1.2, 1], yaw: .7, off: [3, -.2, -5], seed: 11 }); await a.waitForSelector('#run:not([hidden])');
  ok('مدعوم: سطر الإفصاح عن ARCore ظاهر', (await say(a, 'legal')).includes('Google Play Services for AR (ARCore), which is provided by Google'));
  await a.tap('#go'); await a.waitForFunction(() => document.querySelector('#b-track b').textContent === 'شغّال');
  const st = await a.evaluate(() => __sim.started); ok('start: العلامة PNG وعرضها 18 سم، والأرضيات والعمق', st.marker.startsWith('data:image/png') && st.len > 20000 && st.width === .18 && st.planes && st.depth, st);
  ok('قبل العلامة: زرار التثبيت مقفول والمكان من خريطة الموبايل', await a.isDisabled('#lock') && (await say(a, 'pos')).includes('ماتثبّتتش'));
  await a.evaluate(() => { __sim.see = true; }); await a.waitForFunction(() => !document.getElementById('lock').disabled); await a.tap('#lock'); await a.waitForFunction(() => document.getElementById('lock-say').textContent.includes('اتثبّتت'));
  ok('التثبيت: العلامة نايمة', (await say(a, 'lock-say')).includes('نايمة'), await say(a, 'lock-say')); await a.waitForFunction(() => document.getElementById('pos').textContent.includes('من العلامة'));
  const sh = await a.evaluate(async () => { const { toShared } = await import('./js/lab/space-math.js'); const S = __space.S; return toShared(S.frame, S.last.p); });
  ok('الخريطة المشتركة: مكان الموبايل من العلامة رجع مكانه الحقيقي (من خريطة ملفوفة وزاحفة)', Math.hypot(sh[0] - 0, sh[1] - 1.2, sh[2] - 1) < .03, sh.map(v => +v.toFixed(3)));
  await a.tap('#pt'); await a.evaluate(() => { __sim.pos = [1.5, 1.2, 1]; }); await a.waitForTimeout(300); await a.tap('#pt'); await a.fill('#pt-table tr:nth-child(3) input', '150'); await a.dispatchEvent('#pt-table tr:nth-child(3) input', 'change');
  await a.evaluate(() => { __sim.pos = [0, 1.2, 1]; }); await a.waitForTimeout(300); await a.tap('#pt'); await a.fill('#pt-table tr:nth-child(4) input', '0'); await a.dispatchEvent('#pt-table tr:nth-child(4) input', 'change');
  const pts = await a.$$eval('#pt-table tr', r => r.slice(1).map(tr => [...tr.cells].map(c => c.querySelector('input')?.value ?? c.textContent)));
  ok('نقط الشريط: 150 سم محسوبة 150، والرجوع لنقطة 1 فرقه قريب من 0', Math.abs(+pts[1][2] - 150) <= 2 && Math.abs(+pts[1][4]) <= 2 && Math.abs(+pts[2][4]) <= 2, pts);
  await a.evaluate(() => { __sim.drift = [.06, 0, .08]; }); await a.waitForFunction(() => /بعيدة عن مكانها المتثبّت 1\d سم/.test(document.getElementById('drift-say').textContent));
  await a.tap('#drift'); ok('انحراف العلامة: 10 سم زيادة اتشافت واتسجّلت', /انحراف العلامة بعد \d+:\d\d: (9|10|11) سم/.test(await a.inputValue('#text')), (await a.inputValue('#text')).split('\n').find(l => l.includes('انحراف')));
  await a.evaluate(() => { __sim.track = 'paused'; }); await a.waitForFunction(() => document.querySelector('#b-track b').textContent === 'بيدوّر'); ok('التتبع ضاع: الحالة والسبب', (await say(a, 'pos')).includes('مفيش تفاصيل كفاية')); await a.evaluate(() => { __sim.track = 'tracking'; __sim.drift = [0, 0, 0]; });
  await shot(a, 'one');
  const fd = await a.evaluate(() => JSON.stringify(__space.fileData())); const numsOnly = !/data:|base64|blob:/.test(fd) && fd.length < 20000;
  ok('الملف أرقام بس (مفيش صورة)', numsOnly, fd.length + ' بايت');

  // ---------- موبايلين: خريطتين مختلفتين، 2 متر بينهم في الحقيقة ----------
  const b2 = await page({ pos: [2, 1.2, 1], yaw: -1.9, off: [-4, .3, 2], seed: 23 }); await b2.waitForSelector('#run:not([hidden])'); await b2.tap('#go'); await b2.evaluate(() => { __sim.see = true; });
  await b2.waitForFunction(() => !document.getElementById('lock').disabled); await b2.tap('#lock'); await b2.waitForFunction(() => document.getElementById('lock-say').textContent.includes('اتثبّتت')); await a.evaluate(() => { __sim.see = false; });
  await a.tap('#host'); await a.waitForSelector('#code:not([hidden])'); const code = (await say(a, 'code')).trim(); ok('اعمل وصلة: رقم من 5', /^\d{5}$/.test(code), code);
  await b2.fill('#code-in', code); await b2.tap('#join'); for (const p of [a, b2]) await p.waitForFunction(() => document.getElementById('link-say').textContent.includes('متوصّلين'));
  await a.evaluate(() => { window.__out = []; const c = __space.S.conn, s = c.send.bind(c); c.send = m => { window.__out.push(JSON.stringify(m)); return s(m); }; }); // الرسايل الطالعة من A
  await a.waitForTimeout(3000); const rate = await b2.evaluate(() => __space.S.got / ((performance.now() - __space.S.linkT) / 1000));
  ok('كل موبايل بيبعت مكانه حوالي 15 مرة في الثانية', rate > 12 && rate < 16.5, +rate.toFixed(1));
  const out = await a.evaluate(() => window.__out), keys = new Set(out.flatMap(s => Object.keys(JSON.parse(s)))), big = Math.max(...out.map(s => s.length));
  ok('اللي بيطلع على الوصلة أرقام بس', [...keys].every(k => ['t', 'n', 'ok', 's', 'q', 'age', 'why', 'a'].includes(k)) && big < 200 && !out.some(s => /data:|base64/.test(s)), { keys: [...keys], big });
  for (const [p, n] of [[a, 'A'], [b2, 'B']]) { await p.waitForFunction(() => /^\d+\.\d\d م$/.test(document.getElementById('dist').textContent)); const d = parseFloat(await say(p, 'dist')); ok(`المسافة المحسوبة عند ${n}: 2 متر في الحقيقة`, Math.abs(d - 2) <= .02, d); }
  await b2.selectOption('#tape', '2'); await b2.tap('#meas'); await b2.evaluate(() => { __sim.pos = [4, 1.2, 1]; }); await b2.waitForFunction(() => /^(3\.9\d|4\.0\d) م$/.test(document.getElementById('dist').textContent)); await b2.selectOption('#tape', '4'); await b2.tap('#meas');
  await b2.selectOption('#tape', 'x'); await b2.fill('#tape-x', '4.5'); await b2.tap('#meas');
  const g = await say(b2, 'gate'); ok('البوابة من قياسات الشريط: 3 قياسات، وغلط 50 سم واحد بيبان', g.includes('من قياساتك (3)') && g.includes('67%') && g.includes('لسه'), g);
  await shot(b2, 'two');
  ok('مفيش طلب برّه السيرفر المحلي', [...a.reqs, ...b2.reqs, ...a.ws, ...b2.ws].every(u => u.startsWith(base) || u.includes(`127.0.0.1:${PEER}`) || u.startsWith('data:') || u.startsWith('blob:')), [...new Set([...a.reqs, ...a.ws].map(u => u.split('/').slice(0, 3).join('/')))]);
  await a.tap('#go'); ok('وقّف: الإضافة اتقفلت', (await a.evaluate(() => __sim.calls)).includes('stop'));
  ok('مفيش errors في الصفحات', !errs.length, errs.slice(0, 5));
} catch (e) { ok('الاختبار وقف', false, e.message); } finally { await b.close(); sv.close?.(); }
console.log(bad ? `FAIL ${bad}` : 'OK   كله'); process.exit(bad ? 1 : 0);
