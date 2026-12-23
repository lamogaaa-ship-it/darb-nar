// أدوات القرد وفوضى الجهاز (tests/monkey.mjs وtests/devchaos.mjs). ماتتشغّلش لوحدها.
// بتفتح متصفح (Chromium أو WebKit) وسياقات بنفس إعدادات lib.mjs، وكل خطأ كونسول بيتسجّل في unexpected بتاع lib.mjs (فبيوقّع التشغيلة).
import { fakeCam, unexpected, ALLOW } from './lib.mjs';
import { mkdirSync } from 'node:fs';
const pw = await import('playwright');
const ALLOW_REQ = [/peerjs|0\.peerjs\.com|peer\.js|:\d+\/peerjs/, /fonts\.googleapis|fonts\.gstatic|google-analytics|stun:/];
export const OUT = new URL('../.claude/run/chaos/', import.meta.url).pathname; mkdirSync(OUT, { recursive: true });
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export const launch = kind => kind === 'webkit' ? pw.webkit.launch() : pw.chromium.launch({ channel: 'chromium', args: ['--mute-audio', '--disable-features=WebRtcHideLocalIpsWithMdns', '--use-angle=metal', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
// نفس watch بتاع lib.mjs. بيرجّع عدد الأخطاء الحالي عشان الفحص يعرف الجديد: hits() = قايمة المتسجّل من بعد mark
function watch(c, tag) {
  const add = (what, text, url) => { if (ALLOW.some(([r]) => r.test(text + ' @ ' + url)) || (c.__allow || []).some(r => r.test(text) || r.test(url || ''))) return; unexpected.push(`${tag} ${what}: ${String(text).slice(0, 220)}${url ? ' @ ' + url : ''}`); };
  c.on('weberror', e => add('pageerror', (e.error()?.message ?? e.error()) + ' | ' + String(e.error()?.stack || '').split('\n').slice(1, 3).map(x => x.trim()).join(' ; '), e.page()?.url()));
  c.on('console', m => { if (m.type() === 'error') add('console.error', m.text(), m.location()?.url); });
  c.on('requestfailed', r => { const u = r.url(), f = r.failure()?.errorText || ''; if (/ERR_ABORTED|cancelled/i.test(f) || ALLOW_REQ.some(x => x.test(u))) return; add('requestfailed', `${f} ${r.method()}`, u); });
  c.on('response', r => { if (r.status() >= 400 && !ALLOW_REQ.some(x => x.test(r.url())) && !/favicon\.ico/.test(r.url())) add('http' + r.status(), r.request().method(), r.url()); });
}
// سياق جديد بإعدادات lib.open(). init: سكربتات إضافية (دوال أو نصوص) بتتحقن بعد fakeCam. expect: أخطاء متوقعة (regex) لسياق الاختبار ده بس
export async function ctx(b, { w = 844, h = 390, nick = 'سلمى', init = [], expect = [], tag = 'ctx', plain = false, ua } = {}) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, serviceWorkers: 'block', userAgent: ua }); c.__allow = [...expect]; watch(c, tag);
  if (!plain) { await c.addInitScript(fakeCam); await c.addInitScript(([nick]) => { try { if (!localStorage.getItem('dn-ui')) localStorage.setItem('dn-ui', JSON.stringify({ level: 'full' })); if (!localStorage.getItem('dn-hints')) localStorage.setItem('dn-hints', 'all'); if (nick && !localStorage.getItem('dn-nick')) localStorage.setItem('dn-nick', nick); } catch { } }, [nick]); }
  for (const s of init) await (Array.isArray(s) ? c.addInitScript(s[0], s[1]) : c.addInitScript(s));
  c.on('page', pg => pg.on('dialog', d => d.dismiss().catch(() => { })));
  return c;
}
export async function page(c, url, { dialogs = true } = {}) {
  const p = await c.newPage(); p.setDefaultTimeout(60000); p.on('dialog', d => d.dismiss().catch(() => { })); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  if (url) { await p.goto(url); await p.waitForFunction(() => window.__dn && document.documentElement.classList.contains('ready')); }
  return p;
}
export const ready = p => p.waitForFunction(() => window.__dn && document.documentElement.classList.contains('ready'));
// عناصر قابلة للمس فعلًا الآن (ظاهرة، pointer-events شغّال، مش مغطّاة). بتتنفّذ جوه الصفحة
export const probe = p => p.evaluate(() => {
  const out = [], vw = innerWidth, vh = innerHeight;
  for (const e of document.querySelectorAll('button,a[href],input,textarea,select,[role=button],summary')) {
    if (e.disabled || e.hidden) continue; const r = e.getBoundingClientRect(); if (r.width < 6 || r.height < 6 || r.right <= 0 || r.left >= vw || r.bottom <= 0 || r.top >= vh) continue;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || cs.pointerEvents === 'none' || +cs.opacity < .05) continue;
    const x = Math.min(vw - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(vh - 1, Math.max(0, r.top + r.height / 2)), t = document.elementFromPoint(x, y); if (!t || !(t === e || e.contains(t))) continue;
    out.push({ id: e.id || (e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 18)), x, y, input: /INPUT|TEXTAREA/.test(e.tagName) });
  }
  return { n: out.length, els: out.slice(0, 80), scr: document.body.dataset.screen, turn: document.body.classList.contains('turn'), portrait: vh > vw, sig: document.body.dataset.screen + '|' + document.body.className + '|' + document.getElementsByTagName('*').length + '|' + document.body.innerText.length };
});
export const rafOk = async (p, ms = 2000) => { const r = await Promise.race([p.evaluate(() => new Promise(r => requestAnimationFrame(() => r(true)))).catch(() => 'err'), sleep(ms).then(() => false)]); return r === true; };
export const scr = p => p.evaluate(() => ({ screen: __dn.S.screen, mode: __dn.S.mode, live: !!__dn.S.live, room: !!__dn.room, n: __dn.room?.list?.length, toast: document.getElementById('toast').classList.contains('on') ? document.getElementById('toast').textContent : '', load: document.getElementById('load').classList.contains('on') ? document.getElementById('lo-t').textContent + ' | ' + document.getElementById('lo-note').textContent : '', cut: !document.getElementById('cut').hidden, turn: document.body.classList.contains('turn') }));
export const till = (p, fn, arg, ms = 20000) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
const vis = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); if (!e || e.hidden) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 4 && r.height > 4 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.disabled; }, sel);
export async function tapSel(p, sel) { const b = await p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel); if (!b) return false; await p.touchscreen.tap(b.x, b.y); return true; }
// من الرئيسية لحد ما الـHUD يتفتح: بيعدّي على «قبل ما تضرب» وإذن الكاميرا والحركة والشرح لو ظهروا (لما التخزين مقفول مفيش علامات «اتشافت»)
export async function intoHud(p, { ms = 60000, tap = '#go-solo' } = {}) {
  if (tap) await tapSel(p, tap); const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const s = await scr(p).catch(() => null); if (s?.screen === 'hud' && s.live) return true;
    for (const sel of ['#okwarn', '#pr-go', '#tut-skip']) if (await vis(p, sel)) { await tapSel(p, sel); break; }
    await sleep(300);
  }
  return false;
}
export const fireN = async (p, n) => { const b = await p.evaluate(() => { const r = document.getElementById('fire').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }); for (let i = 0; i < n; i++) { await p.touchscreen.tap(b.x, b.y); await sleep(260); } };
export const shots = p => p.evaluate(() => __dn.drones?.nShots || 0);
export async function quitToHome(p) { await p.evaluate(() => document.getElementById('pause').click()); await sleep(250); await p.evaluate(() => document.getElementById('quit').click()); return till(p, () => __dn.S.screen === 'home', null, 15000); }
// غرفة: صاحبها من الرئيسية. بيرجّع الكود
export async function host(p) { await tapSel(p, '#go-duel'); await tapSel(p, '#mk'); await p.waitForFunction(() => __dn.room?.code && __dn.room.id === 'host' && __dn.room.players?.host && __dn.S.screen === 'lobby', null, { timeout: 60000 }); return p.evaluate(() => __dn.room.code); }   // room.code بيتحط أول host() قبل ما الـpeer يفتح؛ لاعب 'host' بيتضاف في open (net.js:61). من غير الانتظار ده start بيتنادى قبل ما صاحب الغرفة يتسجّل فـenough() false (وقع القرد done على WebKit)
export async function join(p, code) { await tapSel(p, '#go-duel'); await p.fill('#rc', code); await tapSel(p, '#jf button'); return till(p, () => __dn.S.screen === 'lobby' && __dn.room?.list?.length === 2, null, 60000); }
// ماتش دويل من غير شبكة: لاعب وهمي p1 عند صاحب الغرفة (زي foe() في lib بدون العين). بيستنى HUD
export async function duel(p) { await till(p, () => __dn.room?.players?.host, null, 30000); await p.evaluate(() => { const r = __dn.room; r.add('p1', 'كريم'); r.players.p1.gun = 'kaser'; r.handle('host', { t: 'start' }); }); return till(p, () => __dn.S.mode === 'duel' && __dn.S.screen === 'hud', null, 60000); }
