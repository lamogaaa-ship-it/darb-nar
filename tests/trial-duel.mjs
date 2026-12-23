// لوحة التجربة جوه دويل خاص بموبايلين (محاكاة: Chromium ضد Chromium، أو صاحب الغرفة WebKit والضيف Chromium).
//   node tests/trial-duel.mjs            HOSTB=chromium|webkit  GUESTB=chromium|webkit  PORT=9951 (سيرفر الغرف)  WEB=9952 (سيرفر الصفحات)
// بيشوف: الزرار ظاهر عند الاتنين، ≥ 44px، مش راكب على أي عنصر HUD في الدويل، على 568×320 و844×390 ← يفتح الورقة ← الحالة 1 ← طلقتين ← 2/10 ← «انسخ» فيها duel/private ومفيهاش اسم لاعب.
// WebKit مع WebKit مابيوصّلوش (ICE في Playwright): لو الاتنين webkit الضيف مابيدخلش، ده من الأداة. js/next.js بيتقدّم بـNEXT=true وقوايمه الحقيقية.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open } from './lib.mjs';
import { PeerServer } from 'peer';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), PORT = +(process.env.PORT || 9951), WEB = +(process.env.WEB || 9952), HB = process.env.HOSTB || 'chromium', GB = process.env.GUESTB || 'chromium';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
let bad = 0; const ok = (c, m, v) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', m, v === undefined ? '' : JSON.stringify(v).slice(0, 400)); return c; };
const web = createServer(async (q, r) => {
  let u = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (u.endsWith('/')) u += 'index.html';
  try { let b = await readFile(join(root, u)); if (u === '/js/next.js') { const s = b.toString('utf8'); if (!/export const NEXT = false;/.test(s)) throw new Error('next.js اتغيّر'); b = Buffer.from(s.replace('export const NEXT = false;', 'export const NEXT = true;')); }
    r.writeHead(200, { 'content-type': MIME[extname(u)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
}).listen(WEB);
const sv = PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }), base = `http://127.0.0.1:${WEB}`, errs = [];
const look = o => `window.__paint = ${JSON.stringify(o)}; import(new URL('js/eye-core.js', location.href).href).then(m => window.__scene = (x, W, H) => m.mannequin(x, W, H, window.__paint)).catch(() => { });`;
const A = await open(HB, { w: 568, h: 320 }), B = await open(GB, { w: 568, h: 320 });
const NAMES = ['سلمى', 'نور'];
const mk = async ({ c }, n, sees) => { await c.addInitScript(`if (location.protocol.startsWith('http')) { ${look(sees)} } localStorage.setItem('dn-nick', '${n}');`); const p = await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', e => errs.push(n + ': ' + e.message)); return p; };
// عناصر الـHUD اللي الزرار ماينفعش يركب عليها (بطاقة الخصم، الدم، الذخيرة، زرار الضرب والتصويب والتبديل، كبسولة فوق)
const HUD = '#fire,#aim,#rel,#swp,#life,#top #pill,#top #sub,#cards > *,#feed > *,#vit,#bodyfig,#wear';
const geo = p => p.evaluate(sel => {
  const b = document.getElementById('tr-btn'), vis = e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0 && r.width > 0 && r.height > 0; };
  if (!b) return { none: true }; const r = b.getBoundingClientRect(), o = []; let n = 0;
  for (const e of document.querySelectorAll('#hud ' + sel.split(',').join(',#hud '))) { if (e === b || b.contains(e) || !vis(e)) continue; n++; const q = e.getBoundingClientRect(); const w = Math.min(r.right, q.right) - Math.max(r.left, q.left), h = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top); if (w > 1 && h > 1) o.push((e.id || e.className || e.tagName) + ':' + Math.round(w) + 'x' + Math.round(h)); }
  return { vis: vis(b), w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y), inView: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, over: o, n, top: (() => { const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return t === b || b.contains(t); })(), mode: document.body.dataset.mode, vp: innerWidth + 'x' + innerHeight };
}, HUD);
let code = 0;
try {
  const a = await mk(A, NAMES[0], { shirt: '#c22f2f', jean: '#d8d2c4' }), b = await mk(B, NAMES[1], { shirt: '#2f5f9e', jean: '#2b2f3a' }), q = `?debug&ps=127.0.0.1:${PORT}`;
  console.log(`صاحب الغرفة ${HB}، الضيف ${GB} (محاكاة، مش موبايل حقيقي)`);
  await a.goto(`${base}/${q}`); await a.tap('#go-duel'); await a.tap('#mk'); await a.waitForFunction(() => __dn.room?.code && document.getElementById('code').textContent); const rc = await a.evaluate(() => __dn.room.code);
  await b.goto(`${base}/${q}&r=${rc}`); await b.tap('#go-duel'); await b.tap('#jf button'); await b.waitForFunction(() => __dn.room?.list?.length === 2); await a.waitForFunction(() => __dn.room.list.length === 2);
  // EYE2.wear (مفتوح عن طريق NEXT): التصوير بيخلص بكارت «تمام / صوّر تاني» والبصمة بتتبعت بعد «تمام» (نفس معالجة tests/duel.mjs)
  const got = () => Object.keys(__dn.room.list.find(x => x.id !== __dn.room.id).sigs).length > 0, card = () => { const k = document.getElementById('scok'); return !!k && !k.hidden; };
  for (const p of [a, b]) { await p.tap('#plist button'); await p.waitForFunction(`(${got})() || (${card})()`); if (await p.evaluate(card)) { await p.tap('#scok-y'); await p.waitForFunction(got); } }
  await b.tap('#ready'); await a.waitForFunction(() => !document.getElementById('start').disabled); await a.tap('#start');
  for (const p of [a, b]) await p.waitForFunction(() => __dn.S.live && __dn.S.mode === 'duel', null, { timeout: 90000 });
  ok(await a.evaluate(() => __dn.room.place) === 'private', 'الغرفة خاصة (اتنين لاعيبة)', await a.evaluate(() => __dn.room.place));
  // 1) الزرار ظاهر ≥44px ومش راكب على الـHUD، على المقاسين
  for (const [w, h] of [[568, 320], [844, 390]]) {
    for (const p of [a, b]) await p.setViewportSize({ width: w, height: h }); await a.waitForTimeout(500);
    for (const [n, p] of [['صاحب الغرفة', a], ['الضيف', b]]) { await p.waitForSelector('#tr-btn', { state: 'attached', timeout: 30000 }); const g = await geo(p);
      if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/duel-${HB}-${n === 'الضيف' ? 'guest' : 'host'}-${w}x${h}.png` });
      ok(g.mode === 'duel' && g.vis && g.w >= 44 && g.h >= 44 && g.inView, `${w}×${h} ${n}: الزرار ظاهر في الدويل ≥ 44px جوه الشاشة`, g);
      ok(g.over?.length === 0 && g.n >= 4 && g.top === true, `${w}×${h} ${n}: مش راكب على أي عنصر HUD (اتقارن مع ${g.n} عنصر) ومفيش حاجة فوقه`, g.over); }
  }
  // 2) ورقة التجربة والحالة 1 وطلقتين على كل موبايل
  for (const [n, p] of [['صاحب الغرفة', a], ['الضيف', b]]) {
    await p.setViewportSize({ width: 568, height: 320 }); await p.waitForTimeout(300);
    await p.tap('#tr-btn'); await p.waitForSelector('#tr-sheet:not([hidden])'); ok(await p.locator('#tr-sheet .tr-case').count() === 8, `${n}: الورقة اتفتحت وفيها 8 حالات`);
    await p.tap('#tr-sheet .tr-case:nth-child(1)'); await p.waitForSelector('#tr-sheet', { state: 'hidden' });
    for (let i = 0; i < 12 && (await p.evaluate(() => __trial.D().cur?.n || 0)) < 2; i++) { await p.evaluate(() => { __dn.S.next = 0; }); await p.tap('#fire'); await p.waitForTimeout(900); }
    await p.waitForFunction(() => __trial.D().cur?.n >= 2, null, { timeout: 30000 }).catch(() => { });
    const st = await p.evaluate(() => ({ n: __trial.D().cur?.n, ok: __trial.D().cur?.ok, no: __trial.D().cur?.no, mode: __dn.S.mode, btn: document.getElementById('tr-btn').textContent.replace(/\s+/g, ' ') }));
    ok(st.n === 2 && st.ok + st.no === 2 && /2\/10/.test(st.btn), `${n}: طلقتين في الدويل والعدّاد 2/10 (اتحسبت ${st.ok}، ماتحسبتش ${st.no})`, st);
    const txt = await p.evaluate(() => __trial.text()), lines = txt.split('\n');
    ok(/الوضع duel\/private/.test(txt), `${n}: «انسخ» فيها الوضع duel/private`, lines[1]);
    ok(!NAMES.some(x => txt.includes(x)) && !/data:|blob:|base64|<img/i.test(txt), `${n}: النص من غير أي اسم لاعب ومن غير صور`);
    ok(!(await p.evaluate(() => localStorage.getItem('dn.next.trial'))).match(/سلمى|نور/), `${n}: التخزين مفيهوش اسم لاعب`);
  }
} catch (e) { code = 1; console.log('FAIL', e.message.split('\n')[0], /trial-duel\.mjs:\d+:\d+/.exec(e.stack)?.[0]); for (const { c } of [A, B]) for (const p of c.pages()) console.log(await p.evaluate(() => JSON.stringify({ scr: __dn.S.screen, mode: __dn.S.mode, live: __dn.S.live, tr: !!document.getElementById('tr-btn') })).catch(() => 'no page')); }
const real = errs.filter(x => !/Failed to load resource|peerjs|net::/.test(x)); ok(!real.length, 'مفيش pageerror', real.slice(0, 3));
for (const x of [A, B]) await x.b.close().catch(() => { }); sv.close?.(); web.close();
console.log(code || bad ? `FAIL ${bad}` : 'OK   لوحة التجربة في الدويل'); process.exit(code || bad ? 1 : 0);
