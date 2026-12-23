// مسار (د): لوبي ← التقاط ← جاهز ← ابدأ بين متصفحين (Chromium ضد Chromium، PeerJS محلي، كاميرا وهمية = عروسة mannequin). محاكاة على الماك، مش موبايل.
//   python3 .claude/slot.py heavy node tests/wear/lobby.mjs <base> [WEAR=0|1] [OUT=فولدر] [HOSTB=webkit GUESTB=chromium]
// WebKit مع WebKit مابيوصّلوش (ICE في Playwright، زي tests/trial-duel.mjs): لـWebKit خلّي صاحب الغرفة webkit والضيف chromium
// base: رابط الصفحة (مثلًا http://127.0.0.1:8093 أو الشجرة المبنية /darb-nar/next). WEAR: يقفل/يفتح EYE2.wear بعد التحميل (للمقارنة)، من غيره المفاتيح زي ما هي في الشجرة.
// بيسجّل كل نص ثانية بعد الضغط على كارت الخصم: نص الزرار ومقفول ولا لأ، والشاشة، وجملة التوجيه، وكارت التأكيد، وsigs، والماسكات.
import { open } from '../lib.mjs';
import { PeerServer } from 'peer';
const base = process.argv[2] || 'http://127.0.0.1:8093', OUT = process.env.OUT, WEAR = process.env.WEAR, PORT = +(process.env.PORT || 9177);
const sv = PeerServer({ port: PORT, path: '/', host: '127.0.0.1' });
const look = o => `window.__paint = ${JSON.stringify(o)}; import(new URL('js/eye-core.js', location.href).href).then(m => window.__scene = (x, W, H) => m.mannequin(x, W, H, window.__paint)).catch(() => { });`;
let bad = 0; const check = (n, c, v) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const HB = process.env.HOSTB || 'chromium', GB = process.env.GUESTB || 'chromium', A = await open(HB), B = await open(GB), q = '?debug&ps=127.0.0.1:' + PORT;
const mk = async ({ c }, n, sees) => { await c.addInitScript(`if (location.protocol.startsWith('http')) { ${look(sees)} } localStorage.setItem('dn-nick', '${n}');`); const p = await c.newPage(); p.setDefaultTimeout(40000); p.on('pageerror', e => console.log('pageerror', n, e.message)); return p; };
const flag = p => WEAR == null ? null : p.evaluate(on => import(new URL('js/eye/flags.js', location.href).href).then(m => { m.EYE2.wear = on; return m.EYE2.wear; }), WEAR === '1');
try {
  const a = await mk(A, 'سلمى', { shirt: '#c22f2f', jean: '#d8d2c4' }), b = await mk(B, 'نور', { shirt: '#2f5f9e', jean: '#2b2f3a' });
  await a.goto(`${base}/${q}`); await flag(a); await a.tap('#go-duel'); await a.tap('#mk'); await a.waitForFunction(() => __dn.room?.code && document.getElementById('code').textContent); const rc = await a.evaluate(() => __dn.room.code);
  await b.goto(`${base}/${q}&r=${rc}`); await flag(b); await b.tap('#go-duel'); await b.tap('#jf button'); await b.waitForFunction(() => __dn.room?.list?.length === 2); await a.waitForFunction(() => __dn.room.list.length === 2);
  console.log('# متصفحات', HB, GB, '# wear', await a.evaluate(() => import(new URL('js/eye/flags.js', location.href).href).then(m => m.EYE2.wear)));
  for (const [k, p] of [['a', a], ['b', b]]) {
    const t0 = Date.now(), seen = []; let tapped = false, ok = false, conf = 0;
    for (let i = 0; i < 120 && !ok; i++) {
      const s = await p.evaluate(() => { const b = document.querySelector('#plist button.scan, #plist button'), $ = id => document.getElementById(id), r = __dn.room, o = r.list.find(x => x.id !== r.id);
        return { btn: b?.textContent.trim().slice(0, 30), dis: !!b?.disabled, scr: document.body.dataset.screen, say: $('scsay')?.textContent || '', card: $('scok') ? !$('scok').hidden : false, yes: $('scok-y') && !$('scok-y').hidden ? $('scok-y').textContent : '', sigs: Object.keys(o?.sigs || {}).length, sel: !!__dn.eye?.cue?.have?.sel, mul: !!__dn.eye?.cue?.have?.mul, w: !!__dn.eye?.w }; });
      const key = JSON.stringify({ ...s, say: s.say }); if (seen[seen.length - 1]?.k !== key) { seen.push({ k: key }); console.log(k, ((Date.now() - t0) / 1000).toFixed(1) + 's', key); }
      if (s.sigs > 0 && s.scr !== 'scan') { ok = true; break; }
      if (!tapped && !s.dis) { await p.tap('#plist button'); tapped = true; if (OUT) setTimeout(() => p.screenshot({ path: `${OUT}/lobby_${k}_scan.png` }).catch(() => { }), 3000); }
      if (s.card && s.yes) { await p.tap('#scok-y'); conf++; }
      await p.waitForTimeout(500);
    }
    if (OUT) await p.screenshot({ path: `${OUT}/lobby_${k}_after.png` });
    check(`${k}: الالتقاط كتب sigs للخصم (${((Date.now() - t0) / 1000).toFixed(1)} ث، تأكيد ${conf})`, ok);
  }
  await b.tap('#ready'); await a.waitForFunction(() => !document.getElementById('start').disabled, null, { timeout: 20000 }).then(() => check('«ابدأ» اتفتح', true), () => check('«ابدأ» اتفتح', false));
  await a.tap('#start'); await Promise.all([a, b].map(p => p.waitForFunction(() => __dn.S.live, null, { timeout: 20000 }))).then(() => check('الماتش بدأ عند الاتنين', true), () => check('الماتش بدأ عند الاتنين', false));
} finally { await A.b.close(); await B.b.close(); sv.close?.(); }
console.log(bad ? `\n${bad} وقعوا` : '\nكله تمام'); process.exit(bad ? 1 : 0);
