// القرد (SHIP 3.8): لمسات عشوائية ببذرة ثابتة على كل شاشة. الشروط في كل خطوة: مفيش خطأ كونسول، الصفحة بترد (rAF خلال ثانيتين)،
// ومفيش «شاشة ميّتة» (15 ثانية من غير أي عنصر ظاهر بيتلمس، إلا شاشة «لف الموبايل» بالطول).
//   node tests/monkey.mjs [url=http://127.0.0.1:8080]
//   SEED=رقم (بيتطبع)   MIN=1 دقايق لكل شاشة (10 للتشغيل الكامل، 0.2 للتجربة)   SCREENS=home,loadout,settings,solo,lobby1,lobby2,duel,done
//   STEPS=N بيقف عند الخطوة N (لإعادة وقوع)   BROWSER=webkit   PORT=9931 (سيرفر الغرف المحلي)
// الإعادة: نفس SEED وSCREENS. الأفعال بتتسحب بعدد ثابت من الأرقام العشوائية في كل خطوة، فالتسلسل واحد لو الشاشة اتصرفت بنفس الشكل (التوقيت مش مضمون)
import { launch, ctx, page, probe, rafOk, ready, sleep, tapSel, host, join, duel, till, scr, OUT } from './chaoslib.mjs';
import { unexpected } from './lib.mjs';
import { PeerServer } from 'peer';
const base = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), BR = process.env.BROWSER || 'chromium', MIN = +(process.env.MIN || 1), PORT = +(process.env.PORT || 9931);
const SEED = process.env.SEED !== undefined ? +process.env.SEED >>> 0 : (Math.random() * 2 ** 32) >>> 0, STEPS = +(process.env.STEPS || 0) || Infinity, DEAD_MS = 15000;
const ALL = ['home', 'loadout', 'settings', 'solo', 'lobby1', 'lobby2', 'duel', 'done'], SCREENS = (process.env.SCREENS || ALL.join(',')).split(',');
const mulberry = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = s => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const TEXTS = ['', 'سلمى', 'اسم طويل جدا '.repeat(30), '😀🔥👾🇪🇬👨‍👩‍👧', '١٢٣٤٥', '<b>x</b>"\'`${1}', 'a\u202eb\u200f\u200d', 'ا'.repeat(500), '99999', '-1', '   ', 'ي\u064b\u064b\u064b\u064b\u064b\u064b'];
const SIZES = [[915, 412], [412, 915], [320, 568], [568, 320], [1024, 768], [360, 640], [844, 390], [390, 844], [700, 300], [280, 280], [915, 412]];
const KINDS = [['tap-el', 30], ['tap-pt', 14], ['tap-edge', 9], ['dtap', 8], ['long', 7], ['drag', 8], ['two', 6], ['type', 7], ['back', 2], ['resize', 4], ['vis', 3], ['idle', 2]];
const pickKind = r => { let t = r * KINDS.reduce((s, k) => s + k[1], 0); for (const [k, w] of KINDS) if ((t -= w) < 0) return k; return 'idle'; };
const results = [], fails = [];
let MIN_OVERRIDE = false, sv; try { sv = PeerServer({ port: PORT, path: '/', host: '127.0.0.1' }); } catch (e) { console.log('تحذير: سيرفر الغرف ما اشتغلش', e.message); }
const Q = `/?debug&ps=127.0.0.1:${PORT}`;

// ---------- لمس: tap حقيقي من touchscreen، وباقي الإيماءات CDP في Chromium أو PointerEvent مصنوع في WebKit ----------
async function touch(P, type, pts) {
  if (P.cdp) return P.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : pts.map((q, i) => ({ x: q[0], y: q[1], id: i + 1 })) }).catch(() => { });
  await P.p.evaluate(([type, pts]) => { const S = (window.__syn ||= {}); const kind = { touchStart: 'pointerdown', touchMove: 'pointermove', touchEnd: 'pointerup' }[type]; const ids = type === 'touchEnd' ? Object.keys(S) : pts.map((_, i) => i);
    for (const i of ids) { const q = pts[i] || S[i]?.at || [0, 0], t = kind === 'pointerdown' ? document.elementFromPoint(q[0], q[1]) : S[i]?.t || document.elementFromPoint(q[0], q[1]); if (!t) continue; if (kind === 'pointerdown') S[i] = { t, at: q }; else if (S[i]) S[i].at = q;
      t.dispatchEvent(new PointerEvent(kind, { pointerId: 100 + +i, pointerType: 'touch', isPrimary: +i === 0, clientX: q[0], clientY: q[1], bubbles: true, cancelable: true, composed: true })); if (kind === 'pointerup') delete S[i]; } }, [type, pts]).catch(() => { });
}
async function perform(P, k, d, pr) {
  const { p } = P, vw = P.vw, vh = P.vh, pt = () => [d[1] * vw, d[2] * vh], el = () => pr.els.length ? pr.els[Math.floor(d[3] * pr.els.length)] : null;
  const where = () => { const e = el(); return e ? [e.x, e.y, e.id] : [...pt(), 'pt']; };
  switch (k) {
    case 'tap-el': { const [x, y, id] = where(); P.say(`tap ${id} (${x | 0},${y | 0})`); return p.touchscreen.tap(x, y); }
    case 'tap-pt': { const [x, y] = pt(); P.say(`tap pt (${x | 0},${y | 0})`); return p.touchscreen.tap(x, y); }
    case 'tap-edge': { const E = [[0, 0], [vw - 1, 0], [0, vh - 1], [vw - 1, vh - 1], [vw / 2, 0], [vw / 2, vh - 1], [0, vh / 2], [vw - 1, vh / 2], [1, 1], [vw - 2, vh - 2]], [x, y] = E[Math.floor(d[4] * E.length)]; P.say(`tap edge (${x | 0},${y | 0})`); return p.touchscreen.tap(x, y); }
    case 'dtap': { const [x, y, id] = where(); P.say(`dtap ${id}`); await p.touchscreen.tap(x, y); await sleep(40 + d[5] * 160); return p.touchscreen.tap(x, y); }
    case 'long': { const [x, y, id] = where(); P.say(`long ${id}`); await touch(P, 'touchStart', [[x, y]]); await sleep(500 + d[5] * 500); return touch(P, 'touchEnd', []); }
    case 'drag': { const a = where(), b = [d[4] * vw, d[5] * vh]; P.say(`drag ${a[2]} → (${b[0] | 0},${b[1] | 0})`); await touch(P, 'touchStart', [[a[0], a[1]]]); for (let i = 1; i <= 6; i++) { await touch(P, 'touchMove', [[a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6]]); await sleep(16); } return touch(P, 'touchEnd', []); }
    case 'two': { const a = pt(), b = [d[4] * vw, d[5] * vh], pinch = d[6] < .5; P.say(`two-fingers ${pinch ? 'pinch' : 'tap'}`); await touch(P, 'touchStart', [a, b]); if (pinch) for (let i = 1; i <= 5; i++) { const f = 1 - i * .15; await touch(P, 'touchMove', [[a[0] + (b[0] - a[0]) * (1 - f) / 2, a[1] + (b[1] - a[1]) * (1 - f) / 2], [b[0] - (b[0] - a[0]) * (1 - f) / 2, b[1] - (b[1] - a[1]) * (1 - f) / 2]]); await sleep(16); } else await sleep(80); return touch(P, 'touchEnd', []); }
    case 'type': { const inp = pr.els.filter(e => e.input), e = inp.length ? inp[Math.floor(d[3] * inp.length)] : null, s = TEXTS[Math.floor(d[6] * TEXTS.length)]; if (!e) { P.say('type: مفيش خانة نص ظاهرة'); return; } P.say(`type ${e.id} ${JSON.stringify(s.slice(0, 24))}(${s.length})`); await p.touchscreen.tap(e.x, e.y); await sleep(60); if (d[7] < .3) await p.keyboard.press('Control+A').catch(() => { }); if (d[7] > .85) return p.keyboard.press('Enter').catch(() => { }); return p.keyboard.insertText(s).catch(() => { }); }
    case 'back': P.say('history.back()'); return p.evaluate(() => history.back());
    case 'resize': { const [w, h] = SIZES[Math.floor(d[4] * SIZES.length)]; P.say(`resize ${w}x${h}`); await p.setViewportSize({ width: w, height: h }); P.vw = w; P.vh = h; return; }
    case 'vis': P.say('visibilitychange hidden'); P.visBack = P.step + 1 + Math.floor(d[5] * 3); return p.evaluate(() => { for (const k of ['hidden', 'visibilityState']) Object.defineProperty(document, k, { configurable: true, get: () => k === 'hidden' ? true : 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
    default: P.say('idle'); return sleep(100 + d[1] * 400);
  }
}
const unhide = p => p.evaluate(() => { delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); }).catch(() => { });

// ---------- الشاشات: enter بيفتح الشاشة ويرجّع الصفحات، is بتقول إننا لسه فيها ----------
const home = async c => { const p = await page(c, base + Q); return [p]; };
const SC = {
  // lobby2 على WebKit: الضيف ما بيدخلش أبدًا (اتجرّب 2 من 2 + تجربة منفردة): «الغرفة مش بترد» بعد ~15 ثانية والصفحة بترجع للرئيسية برسالة. اتصال WebRTC بين سياقين في Playwright WebKit، مش مثبت إنه من اللعبة. على WebKit ضيف lobby2 بيتفتح في Chromium (WebKit مع WebKit مابيتوصلش: حد في Playwright، اتأكد بـtests/again.mjs HOSTB=webkit GUESTB=webkit)
  // (مكانها تحت)
  home: { enter: async c => home(c), is: s => s.screen === 'home' },
  loadout: { enter: async c => { const [p] = await home(c); await tapSel(p, '#show'); await p.waitForFunction(() => __dn.S.screen === 'loadout'); return [p]; }, is: s => s.screen === 'loadout' },
  settings: { enter: async c => { const [p] = await home(c); await tapSel(p, '#go-set'); await p.waitForFunction(() => !document.getElementById('settings').hidden); return [p]; }, is: s => !s.settingsHidden },
  solo: { enter: async c => { const [p] = await home(c); await tapSel(p, '#go-solo'); await p.waitForFunction(() => __dn.S.mode === 'solo' && __dn.S.screen === 'hud' && __dn.S.live, null, { timeout: 60000 }); return [p]; }, is: s => s.screen === 'hud' && s.mode === 'solo' },
  lobby1: { enter: async c => { const [p] = await home(c); await host(p); return [p]; }, is: s => s.screen === 'lobby' },
  lobby2: { enter: async c => { const [p] = await home(c); const code = await host(p), g = await page(c.guest, base + Q); g.name = 'ضيف'; if (!await join(g, code)) throw new Error('الضيف ما دخلش اللوبي'); await till(p, () => __dn.room.list.length === 2, null, 30000); return [p, g]; }, is: s => s.screen === 'lobby' },
  duel: { enter: async c => { const [p] = await home(c); await host(p); if (!await duel(p)) throw new Error('الدويل ما بدأش: ' + JSON.stringify(await scr(p).catch(e => e.message)) + ' phase=' + await p.evaluate(() => __dn.room?.phase).catch(() => '?')); return [p]; }, is: s => s.screen === 'hud' && s.mode === 'duel' },
  done: { enter: async c => { const [p] = await home(c); await host(p); if (!await duel(p)) throw new Error('الدويل ما بدأش: ' + JSON.stringify(await scr(p).catch(e => e.message)) + ' phase=' + await p.evaluate(() => __dn.room?.phase).catch(() => '?')); await p.evaluate(() => __dn.room.end()); await p.waitForFunction(() => __dn.S.screen === 'done', null, { timeout: 30000 }); return [p]; }, is: s => s.screen === 'done' },
};
const st = p => p.evaluate(() => ({ screen: __dn.S.screen, mode: __dn.S.mode, settingsHidden: document.getElementById('settings').hidden })).catch(() => ({}));

async function run(name, mut) {
  const rng = mulberry(SEED ^ hash(name)), t0 = Date.now(), B = await launch(BR), GB = name === 'lobby2' && BR === 'webkit' ? await launch('chromium') : B, tag = name; let steps = 0, resets = 0, backLeft = 0, failed = null, ended = false;
  const mkc = async () => { const c = await ctx(B, { tag, init: mut ? [mut.init] : [] }); c.guest = name === 'lobby2' ? await ctx(GB, { tag: tag + '/ضيف', nick: 'كريم' }) : null; return c; };
  let C = await mkc(), Ps = [], log = [];
  const wrap = async (p, i) => { const P = { p, name: i ? 'ضيف' : 'مضيف', vw: 844, vh: 390, step: 0, noBtn: 0, sig: '', sigAt: 0, visBack: 0, cdp: BR === 'chromium' ? await p.context().newCDPSession(p).catch(() => null) : null, say: s => log.push(`#${steps} [${i ? 'ضيف' : 'مضيف'}] ${s}`) }; p.on('crash', () => { failed ||= { why: 'الصفحة وقعت (crash)', P }; }); p.context().on('page', q => { if (q !== p && !Ps.some(x => x.p === q)) q.close().catch(() => { }); }); return P; };
  const enter = async () => { Ps = await Promise.all((await SC[name].enter(C)).map(wrap)); };
  const fail = async (why, P, extra = '') => { const shot = `${OUT}${BR}-${name}-seed${SEED}-step${steps}.png`; await Promise.race([P.p.screenshot({ path: shot }).catch(() => { }), sleep(4000)]); failed = { why, P, shot, extra }; };
  try { await enter(); } catch (e) { failed = { why: 'التجهيز وقع: ' + e.message.split('\n')[0], P: { p: null }, shot: '' }; }
  const end = t0 + (mut ? 60000 : MIN * 60000); let base0 = unexpected.length, drift = 0;
  while (!failed && Date.now() < end && steps < STEPS) {
    steps++; const d = Array.from({ length: 9 }, rng), P = Ps.length > 1 && d[8] < .3 ? Ps[1] : Ps[0], k = pickKind(d[0]); P.step = steps;
    const pr0 = await probe(P.p).catch(() => null); if (!pr0) { await fail('probe فشل (الصفحة اتقفلت أو اتنقلت)', P); break; }
    try { await perform(P, k, d, pr0); } catch (e) { P.say('خطأ في الفعل: ' + e.message.split('\n')[0]); if (/closed|crash/i.test(e.message)) { await fail('الصفحة اتقفلت: ' + e.message.split('\n')[0], P); break; } }
    if (P.visBack && steps >= P.visBack) { P.visBack = 0; P.say('visibilitychange visible'); await unhide(P.p); }
    await sleep(30 + d[7] * 120);
    if (!P.p.url().startsWith(base)) { backLeft++; P.say('خرجنا برّه اللعبة بـback: رجّعنا'); try { await P.p.goto(base + Q); await ready(P.p); } catch { } continue; }
    if (unexpected.length > base0) { await fail('خطأ كونسول', P, unexpected.slice(base0).join('\n')); break; }
    for (const Q of Ps) {
      if (!await rafOk(Q.p) && !await rafOk(Q.p, 3000)) { await fail(`الصفحة (${Q.name}) ما بترّدش: rAF ما عدّاش خلال ثانيتين`, Q); break; }
      const pr = await probe(Q.p).catch(() => null); if (!pr) continue; const now = Date.now();
      if (pr.n > 0 || (pr.turn && pr.portrait)) Q.noBtn = 0; else if (!Q.noBtn) { Q.noBtn = now; Q.sig = pr.sig; Q.sigAt = now; } else { if (pr.sig !== Q.sig) { Q.sig = pr.sig; Q.sigAt = now; } if (now - Q.noBtn > DEAD_MS) { await fail(`شاشة ميّتة (${pr.scr}): ${DEAD_MS / 1000} ثانية من غير أي عنصر بيتلمس` + (now - Q.sigAt > DEAD_MS ? ' ولا تغيّر في DOM' : ' (الـDOM بيتحرّك بس مفيش زرار)'), Q); break; } }
    }
    if (failed) break;
    const s = await st(Ps[0].p); drift = SC[name].is(s) ? 0 : drift + 1;
    if (drift >= 8) { drift = 0; resets++; log.push(`#${steps} RESET: رجّعنا الشاشة (خرجنا منها بالعشوائي)`); await C.close().catch(() => { }); await C.guest?.close().catch(() => { }); C = await mkc(); try { await enter(); base0 = unexpected.length; } catch (e) { failed = { why: 'إعادة التجهيز وقعت: ' + e.message.split('\n')[0], P: { p: null }, shot: '' }; } }
  }
  const row = { name, steps, resets, backLeft, sec: Math.round((Date.now() - t0) / 1000), ok: !failed };
  if (mut) { row.why = failed?.why; row.caught = !!failed && mut.expect.test(failed.why); console.log(`${row.caught ? 'OK  ' : 'FAIL'} SELFTEST ${mut.name}: ${failed ? 'اتمسك: ' + failed.why : 'ما اتمسكش!'}`); if (!row.caught) fails.push(row); results.push(row); await B.close().catch(() => { }); if (GB !== B) await GB.close().catch(() => { }); return; }
  if (failed) { row.why = failed.why; fails.push(row); console.log(`\nFAIL ${name}: ${failed.why}\n  للإعادة: SEED=${SEED} SCREENS=${name} STEPS=${steps} BROWSER=${BR} node tests/monkey.mjs ${base}\n  الخطوة ${steps}، آخر 20 فعل:\n    ` + log.slice(-20).join('\n    ') + (failed.extra ? '\n  ' + failed.extra : '') + (failed.shot ? `\n  لقطة: ${failed.shot}` : '')); }
  else console.log(`OK   ${name}: ${steps} خطوة، ${resets} رجوع للشاشة، ${backLeft} خروج بـback، ${row.sec} ثانية`);
  results.push(row); await B.close().catch(() => { }); if (GB !== B) await GB.close().catch(() => { }); ended = true;
}

// SELFTEST=1: اختبار الاختبار. 3 طفرات جوه الاختبار نفسه (مش في كود اللعبة)، ولازم القرد يمسك التلاتة وإلا هو اللي واقع
const MUTS = [
  { name: 'طبقة شفافة بتبلع اللمس ← شاشة ميّتة', expect: /شاشة ميّتة/, init: () => { addEventListener('DOMContentLoaded', () => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:transparent'; document.body.append(d); }); } },
  { name: 'throw من handler لمسة ← خطأ كونسول', expect: /خطأ كونسول/, init: () => { addEventListener('pointerdown', () => { throw new Error('selftest-boom'); }, true); } },
  { name: 'حلقة rAF واقفة ← الصفحة مابتردّش', expect: /ما بترّدش/, init: () => { addEventListener('DOMContentLoaded', () => setTimeout(() => { window.requestAnimationFrame = () => 0; }, 2500)); } },
];
console.log(`القرد: SEED=${SEED} MIN=${MIN} BROWSER=${BR} SCREENS=${SCREENS.join(',')}${STEPS < Infinity ? ' STEPS=' + STEPS : ''}`);
if (process.env.SELFTEST) { MIN_OVERRIDE = true; for (const m of MUTS) { const t = unexpected.length; await run('home', m); unexpected.length = t; } console.log(`\nSELFTEST: ${results.filter(r => r.caught).length}/${MUTS.length} اتمسكوا`); sv?.close?.(); process.exit(fails.length ? 1 : 0); }
for (const n of SCREENS) { if (!SC[n]) { console.log('شاشة مجهولة', n); continue; } try { await run(n); } catch (e) { fails.push({ name: n, why: 'استثناء في الاختبار: ' + e.message }); console.log('FAIL', n, e.stack?.split('\n').slice(0, 3).join(' | ')); } }
console.log(`\n${results.length - fails.length}/${SCREENS.length} شاشة بلا وقوع، SEED=${SEED}`); sv?.close?.(); process.exit(fails.length ? 1 : 0);
