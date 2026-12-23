// aud-fx: حكم بند «ERR_FILE_NOT_FOUND لـblob:» المكتوم في tests/lib.mjs ALLOW. هل بيحصل من كود اللعبة (clip.js/clipui.js) ولا من فيديو فحص بيسيبه الاختبار؟
//   node tests/aud-fx-blob.mjs http://127.0.0.1:8711     (متصفح: chromium بس، واحد في المرة)
// A: اللعبة لوحدها: كليب «سجّل» ← آخر الماتش ← صور تفوّت السقف (الكليب بيتشال وURL بيتقفل وهو في «لقطاتك») ← الخروج من شاشة النهاية (drop). المتوقع: صفر ERR_FILE_NOT_FOUND.
// B: (معلومة بس، مش حكم) نفس الخطوات + <video> فحص شايل src الكليب زي meta() في tests/clip.mjs. اتجرّبت وماطلّعتش السطر، فسبب السطر في tests/clip.mjs لسه مش معزول.
import { open } from './lib.mjs';
import { PeerServer } from 'peer';
const url = process.argv[2] || 'http://127.0.0.1:8711', PORT = +(process.env.PORT || 9751); let bad = 0;
const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v)); };
const sv = PeerServer({ port: PORT, path: '/', host: '127.0.0.1' });
async function run(probe) {
  const { b, c } = await open('chromium'), p = await c.newPage(); p.setDefaultTimeout(60000); const errs = [];
  p.on('console', m => { if (m.type() === 'error' && /ERR_FILE_NOT_FOUND/.test(m.text() + (m.location().url || ''))) errs.push(m.text().slice(0, 120)); });
  await p.addInitScript(`localStorage.setItem('dn-nick', 'سلمى'); localStorage.setItem('dn-gun', 'kaser');`); await p.goto(`${url}/?debug&ps=127.0.0.1:${PORT}&clip=1`);
  await p.tap('#go-duel'); await p.tap('#mk'); await p.waitForFunction(() => __dn.room?.code && __dn.room.players?.host);
  await p.evaluate(() => { const r = __dn.room; r.add('p1', 'كريم'); r.players.p1.gun = 'kaser'; r.handle('host', { t: 'start' }); });
  await p.waitForFunction(() => __dn.S.mode === 'duel' && __dn.S.screen === 'hud' && __dn.cine.mode === 2 && __dn.cine.show === 1);
  await p.waitForFunction(() => __dn.cine.clip); await p.evaluate(() => { __dn.cine.clip.guard = false; });
  await p.tap('#cl-rec'); await p.waitForFunction(() => __dn.cine.clip.man); await p.waitForTimeout(2500); await p.tap('#cl-rec');
  await p.waitForFunction(() => __dn.cine.clip.items.some(i => i.kind === 'clip'), null, { timeout: 20000 });
  await p.evaluate(() => __dn.room.end()); await p.waitForFunction(() => __dn.S.screen === 'done'); await p.waitForFunction(() => document.querySelectorAll('#clips li video').length >= 1 && !document.querySelector('#clips li.wait'), null, { timeout: 20000 });
  await p.waitForTimeout(1500); // الفيديو في الرف يحمّل الميتاداتا
  if (probe) await p.evaluate(() => { const it = __dn.cine.clip.items.find(i => i.kind === 'clip'); const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = it.url; window.__probe = v; });
  await p.waitForTimeout(800);
  const n = await p.evaluate(() => { const k = __dn.cine.clip, cap = k.cap; k.cap = { n: 2, mb: 1 }; try { for (let i = 0; i < 3; i++) k.keep({ kind: 'photo', blob: new Blob([new Uint8Array(4e5)], { type: 'image/jpeg' }), dur: 0 }); } finally { k.cap = cap; } return { kinds: k.items.map(i => i.kind), li: document.querySelectorAll('#clips li video').length }; });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { document.body.dataset.screen = 'home'; }); await p.waitForTimeout(1500);
  const left = await p.evaluate(() => ({ items: __dn.cine.clip.items.length, li: document.querySelectorAll('#clips').length }));
  await b.close(); return { errs, n, left };
}
const A = await run(false), B = await run(true);
check('A: اللعبة لوحدها (سقف + خروج من شاشة النهاية): مفيش ERR_FILE_NOT_FOUND', A.errs.length === 0 && !A.n.kinds.includes('clip'), A);
console.log('INFO B (فيديو فحص شايل الـURL):', JSON.stringify(B.errs));
sv.close?.(); console.log(bad ? `فشل ${bad}` : 'كله نجح'); process.exit(bad ? 1 : 0);
