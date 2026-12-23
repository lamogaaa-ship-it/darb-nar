// فوضى الجهاز (SHIP 3.8): كل حالة ليها نهاية واضحة مكتوبة ومتفحّصة. محاكاة على المتصفح، مش موبايل حقيقي.
//   node tests/devchaos.mjs [url=http://127.0.0.1:8080]     CASES=a,b1,g (فلتر بالحرف)   BROWSER=webkit   PORT=9941 (سيرفر الغرف)
// النتيجة: OK | FAIL | KNOWN-BUG <رقم> (خطأ حقيقي في اللعبة، سايبينه واقع ومعلّم) | SKIP (سبب). الخروج 1 لو أي FAIL أو KNOWN-BUG.
// «عند aud-ui»: حالات اتغطّت في .claude/run/ship/aud-ui.md (A1 لـA4: كاميرا معلّقة أو اتسحبت، ورجوع) فمابتتعادش هنا.
import { launch, ctx, page, probe, rafOk, sleep, tapSel, host, join, duel, till, scr, intoHud, fireN, shots, quitToHome, OUT } from './chaoslib.mjs';
import { unexpected } from './lib.mjs';
import { PeerServer } from 'peer';
const base = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''), BR = process.env.BROWSER || 'chromium', PORT = +(process.env.PORT || 9941), ONLY = process.env.CASES?.split(',');
const Q = `/?debug&ps=127.0.0.1:${PORT}`, sv = PeerServer({ port: PORT, path: '/', host: '127.0.0.1' });
const KNOWN = {};   // D1 اتصلّح في js/errlog.js: ضياع WebGL على الرئيسية بيطلّع كارت «الصورة وقفت» بعد دخول الماتش
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const rows = [];
const B = await launch(BR);
// ---- حقن ----
const SKEW = () => { const pn = performance.now.bind(performance), dn = Date.now, raf = window.requestAnimationFrame.bind(window), q = []; window.__skew = 0; window.__dskew = 0; window.__frozen = false;
  performance.now = () => pn() + window.__skew; Date.now = () => dn() + window.__skew + window.__dskew;
  window.requestAnimationFrame = cb => { if (window.__frozen) { q.push(cb); return -q.length; } return raf(t => cb(t + window.__skew)); };
  window.__thaw = () => { window.__frozen = false; for (const cb of q.splice(0)) raf(t => cb(t + window.__skew)); }; };
const AUDIO = () => { for (const n of ['AudioContext', 'webkitAudioContext']) { const A = window[n]; if (!A) continue; window[n] = class extends A { constructor(...a) { super(...a); (window.__ac ||= []).push(this); } }; } };
const BLOCK = () => { for (const k of ['localStorage', 'sessionStorage', 'indexedDB']) Object.defineProperty(window, k, { configurable: true, get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } }); };
const QUOTA = () => { Storage.prototype.setItem = function () { throw new DOMException('quota', 'QuotaExceededError'); }; };
const NOCAM = mode => { if (typeof MediaDevices === 'undefined') return; const err = n => Object.assign(new DOMException('x', n), {}); MediaDevices.prototype.getUserMedia = async () => { throw err(mode); }; };
const NOMOTION = mode => { for (const n of ['DeviceMotionEvent', 'DeviceOrientationEvent']) { const D = window[n]; if (!D) continue; D.requestPermission = mode === 'throw' ? async () => { throw new DOMException('no', 'NotAllowedError'); } : async () => 'denied'; } };
const note = []; // سطور تفصيل الحالة الحالية
async function mk(opts = {}) { const c = await ctx(B, { tag: opts.tag || 'devchaos', ...opts }); const p = await page(c, base + Q); return { c, p }; }
async function solo(p) { if (!await intoHud(p)) throw new Error('التدريب ماابتداش: ' + JSON.stringify(await scr(p))); }
async function shoots(p, n = 3) { const a = await shots(p); await fireN(p, n); const b = await shots(p); if (!(b > a)) throw new Error(`الضرب مابيشتغلش (طلقات ${a}→${b})`); }
const cleanErr = base0 => { if (unexpected.length > base0) throw new Error('خطأ كونسول: ' + unexpected.slice(base0, base0 + 3).join(' ; ')); };
const frames = p => p.evaluate(() => __dn.gun.r.info.render.frame);
const glAll = (p, f) => p.evaluate(f => { const out = []; for (const cv of document.querySelectorAll('canvas')) { let gl = null; try { gl = cv.getContext('webgl2') || cv.getContext('webgl'); } catch { } if (!gl) continue; const e = gl.getExtension('WEBGL_lose_context'); if (e) out.push(f === 'lose' ? (e.loseContext(), cv.id) : (e.restoreContext(), cv.id)); } return out; }, f);
const lost = p => p.evaluate(() => [...document.querySelectorAll('canvas')].map(cv => { try { const g = cv.getContext('webgl2') || cv.getContext('webgl'); return g ? g.isContextLost() : null; } catch { return null; } }).filter(x => x !== null));
const msgShown = p => p.evaluate(() => { const v = e => e && !e.hidden && e.getBoundingClientRect().width > 4 && getComputedStyle(e).display !== 'none'; const t = document.getElementById('toast'); return (t?.classList.contains('on') ? t.textContent : '') || [...document.querySelectorAll('#dn-crash,#noboot,#cut,#load.on,#turn')].filter(v).map(e => e.textContent.slice(0, 60)).join('|') || document.getElementById('banner')?.textContent || ''; });
const tappable = async p => (await probe(p)).n;

const CASES = [];
const add = (id, name, expected, fn) => CASES.push({ id, name, expected, fn });

// (أ) WebGL: three نفسه بيعمل preventDefault على webglcontextlost، فالرجوع ممكن بـrestoreContext() (loseContext() لوحده مابيرجعش أبدًا في المواصفة)
// كل كانفس WebGL ليه renderer: السلاح (gun.r) والـfx والأوضة (cine.room.r) والمعرض (ui.armory.r). بنجمعهم من __dn ونتجاهل اللي مش موجود
const GLS = () => { const L = []; const add = (n, r) => { const cv = r?.domElement; if (cv && !L.some(x => x.cv === cv)) L.push({ n, cv, r }); }; const d = window.__dn; add('gun', d.gun?.r); add('fx', d.fx?.r); add('room', d.cine?.room?.r); add('armory', d.ui?.armory?.r); window.__gls = L; return L.map(x => x.n); };
const glWatch = p => p.evaluate(GLS).then(names => p.evaluate(() => { window.__ev = {}; for (const x of window.__gls) { x.ext = x.r.getContext().getExtension('WEBGL_lose_context'); const e = window.__ev[x.n] = { lost: 0, restored: 0, prevented: null }; x.cv.addEventListener('webglcontextlost', ev => { e.lost++; e.prevented = ev.defaultPrevented; }); x.cv.addEventListener('webglcontextrestored', () => e.restored++); } return true; }).then(() => names));
const glDo = (p, what) => p.evaluate(what => { const out = {}; for (const x of window.__gls) { const e = x.ext; if (!e) { out[x.n] = 'no-ext'; continue; } try { what === 'lose' ? e.loseContext() : e.restoreContext(); out[x.n] = 'ok'; } catch (er) { out[x.n] = er.message; } } return out; }, what);
const glState = p => p.evaluate(() => ({ lost: Object.fromEntries(window.__gls.map(x => [x.n, x.r.getContext().isContextLost()])), ev: window.__ev, frame: window.__gls.map(x => x.n + ':' + x.r.info.render.frame).join(' '), calls: window.__gls.map(x => x.n + ':' + x.r.info.render.calls).join(' '), tex: window.__gls.map(x => x.n + ':' + x.r.info.memory.textures).join(' '), card: (() => { const e = document.getElementById('dn-crash'); return e && e.getBoundingClientRect().width > 4 ? e.textContent.slice(0, 40) : ''; })() }));
const glCheck = async (p, where, needFrames) => {
  const ids = await glWatch(p); note.push('renderers: ' + ids.join(',')); const before = await glState(p); await glDo(p, 'lose'); await sleep(1200); const mid = await glState(p); if (!Object.values(mid.lost).some(Boolean)) throw new Error('loseContext ما اشتغلش: ' + JSON.stringify(mid.lost));
  await glDo(p, 'restore'); await sleep(3000); const a = await glState(p); await sleep(1000); const b = await glState(p); note.push(`${where}: أحداث=${JSON.stringify(a.ev)} tex ${before.tex} → ${b.tex} frames ${a.frame} → ${b.frame} calls ${b.calls} كارت="${b.card}"`);
  for (const n of ids) { const e = a.ev[n]; if (e.lost !== 1 || e.prevented !== true) throw new Error(`${n}: webglcontextlost اتبعت ${e.lost} مرة وdefaultPrevented=${e.prevented}`); if (e.restored !== 1) throw new Error(`${n}: webglcontextrestored ما وصلش (${e.restored})`); if (a.lost[n]) throw new Error(`${n}: لسه ضايع بعد الاسترجاع`); }
  if (b.card) throw new Error('كارت «الصورة وقفت» لسه ظاهر بعد الاسترجاع: ' + b.card);
  if (needFrames) { const fa = +/gun:(\d+)/.exec(a.frame)[1], fb = +/gun:(\d+)/.exec(b.frame)[1]; if (!(fb > fa)) throw new Error(`رسم السلاح واقف بعد الاسترجاع (frame ${fa}→${fb})`); if (!(+/gun:(\d+)/.exec(b.calls)[1] > 0)) throw new Error('renderer.info.render.calls = 0 بعد الاسترجاع (مفيش رسم)'); if (+/gun:(\d+)/.exec(b.tex)[1] < +/gun:(\d+)/.exec(before.tex)[1] / 2) throw new Error(`الخامات ما رجعتش (قبل ${before.tex} بعد ${b.tex})`); }
};
add('a1', 'أ) webglcontextlost ثم restoreContext وسط الماتش (كل الـrenderers)', 'lost مرة واحدة بـpreventDefault، restored وصل، الرسم ماشي (frames وcalls>0) والخامات رجعت، الكارت اختفى، والضرب شغّال', async () => {
  const { c, p } = await mk(); await solo(p); await shoots(p, 2); const b0 = unexpected.length; await glCheck(p, 'ماتش', true); await shoots(p, 2); cleanErr(b0); await c.close(); });
add('a2', 'أ) نفس الحاجة وسط القايمة (الرئيسية)، وبعدها ماتش', 'بعد الاسترجاع الرئيسية بتتحرك والتدريب بيشتغل ويرسم', async () => {
  const { c, p } = await mk(); const b0 = unexpected.length; await glCheck(p, 'رئيسية', false); if (!await rafOk(p)) throw new Error('الصفحة ما بترّدش'); if (!await tappable(p)) throw new Error('مفيش زرار بيتلمس بعد الاسترجاع'); await solo(p); await sleep(1500); const f = await glState(p); await sleep(800); const g = await glState(p); const fa = +/gun:(\d+)/.exec(f.frame)[1], fb = +/gun:(\d+)/.exec(g.frame)[1]; if (!(fb > fa)) throw new Error('الماتش اشتغل بس الرسم واقف'); await shoots(p, 2); cleanErr(b0); await c.close(); });
add('a3', 'أ) webglcontextlost وسط الماتش من غير رجوع (الموبايل قطع الرسم)', 'بعد ثانيتين رسالة «الصورة وقفت» وفيها زرار يرجّع للرئيسية', async () => {
  const { c, p } = await mk(); await solo(p); const b0 = unexpected.length; await glWatch(p); await glDo(p, 'lose'); await sleep(3500); const st = await glState(p); note.push('كارت="' + st.card + '"'); if (!st.card) throw new Error('السياق ضاع من غير رجوع ومفيش رسالة'); if (!await tappable(p)) throw new Error('الرسالة ظاهرة ومفيش زرار'); cleanErr(b0); await c.close(); });
add('a4', 'أ) السياق ضاع على الرئيسية ومارجعش، واللاعب دخل ماتش', 'رسالة «الصورة وقفت» (أو الماتش مايفتحش) بدل كانفس ميّت من غير كلام', async () => {
  const { c, p } = await mk(); const b0 = unexpected.length; await glWatch(p); await glDo(p, 'lose'); await sleep(1200); await solo(p); await sleep(3500); const st = await glState(p); note.push('كارت="' + st.card + '" lost=' + JSON.stringify(st.lost)); if (Object.values(st.lost).some(Boolean) && !st.card) throw new Error('الصورة واقفة (WebGL ضايع من الرئيسية) واللاعب دخل ماتش من غير أي رسالة'); cleanErr(b0); await c.close(); });

// (ب) تخزين مقفول
add('b', 'ب) localStorage/sessionStorage/indexedDB بيرموا من الـgetter', 'اللعبة بتفتح وبتتلعب تدريب كامل (ضرب، خروج، وماتش تاني)', null);
CASES.find(x => x.id === 'b').fn = async () => {
  const { fakeCam } = await import('./lib.mjs'); const c = await ctx(B, { plain: true, tag: 'devchaos/b', init: [BLOCK, fakeCam] }); const p = await page(c, base + Q); const b0 = unexpected.length;
  const t = await p.evaluate(() => { try { localStorage.getItem('x'); return 'ما رماش'; } catch (e) { return e.name; } }); note.push('getter: ' + t); if (t === 'ما رماش') throw new Error('الحقن ما اشتغلش');
  await solo(p); await shoots(p, 3); if (!await quitToHome(p)) throw new Error('الخروج للرئيسية وقع'); await solo(p); await shoots(p, 2); cleanErr(b0); await c.close(); };

// (ج) كوتا مليانة
add('c', 'ج) setItem بيرمي QuotaExceededError', 'مفيش خطأ، والإعدادات بتتغيّر وتفضل طول الجلسة، والتدريب بيشتغل', async () => {
  const { c, p } = await mk({ init: [QUOTA] }); const b0 = unexpected.length; await tapSel(p, '#go-set'); await p.waitForFunction(() => !document.getElementById('settings').hidden);
  const pick = await p.evaluate(() => { for (const row of document.querySelectorAll('.st-row[data-k]')) { const bs = [...row.querySelectorAll('button[data-val]')], cur = bs.find(b => b.getAttribute('aria-checked') === 'true' || b.classList.contains('on')), o = bs.find(b => b !== cur); if (o) { const r = o.getBoundingClientRect(); if (r.width > 4) return { k: row.dataset.k, val: o.dataset.val, x: r.left + r.width / 2, y: r.top + r.height / 2 }; } } return null; });
  if (!pick) throw new Error('مالقيتش زرار إعداد أبدّله'); await p.touchscreen.tap(pick.x, pick.y); await sleep(400); const v1 = await p.evaluate(k => String(__dn.ui.settings.v[k]), pick.k); note.push(`${pick.k}=${pick.val} ← ${v1}`); if (v1 !== String(pick.val)) throw new Error(`الإعداد ماتغيّرش في الجلسة (${pick.k}: ${v1} ≠ ${pick.val})`);
  await tapSel(p, '#st-close'); await sleep(300); await solo(p); const v2 = await p.evaluate(k => String(__dn.ui.settings.v[k]), pick.k); if (v2 !== v1) throw new Error(`الإعداد رجع بعد الماتش ${v1}→${v2}`); await shoots(p, 2); cleanErr(b0); await c.close(); });

// (د) الأذونات
const permCase = (id, name, expected, init, ua) => add(id, name, expected, async () => {
  const { c, p } = await mk({ init, ua, expect: [/NotAllowed|permission|denied/i] }); const b0 = unexpected.length; await tapSel(p, '#go-solo'); const t0 = Date.now(); let st = 'timeout';
  while (Date.now() - t0 < 40000) { const s = await scr(p); if (s.screen === 'hud' && s.live) { st = 'hud'; break; } const prime = await p.evaluate(() => { const e = document.getElementById('prime'); return e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 4; }); if (prime) { st = 'prime'; break; }
    for (const sel of ['#okwarn', '#pr-go']) if (await p.evaluate(s => { const e = document.querySelector(s); return e && !e.hidden && e.getBoundingClientRect().width > 4; }, sel)) { await tapSel(p, sel); break; } await sleep(300); }
  note.push('وصلنا: ' + st); if (st === 'timeout') throw new Error('عالقين: ' + JSON.stringify(await scr(p)) + ' tappable=' + await tappable(p));
  if (st === 'prime') { await tapSel(p, '#pr-alt'); await sleep(500); if (!await intoHud(p, { tap: null, ms: 30000 })) { if (!(await tappable(p))) throw new Error('بعد «كمّل من غير» مفيش شاشة ولا زرار'); note.push('بعد التخطّي ما دخلش HUD'); await c.close(); return; } }
  await shoots(p, 2); await p.touchscreen.tap(300, 200); const ms = await p.evaluate(() => ({ w: __dn.mo?.on, cam: __dn.cam?.live, err: __dn.cam?.error })); note.push(JSON.stringify(ms)); cleanErr(b0); if (!await quitToHome(p)) throw new Error('الخروج وقع'); await c.close(); });
permCase('d1', 'د) رفض إذن الكاميرا (NotAllowedError)', 'اللعب بيكمّل على خلفية سادة أو شاشة «اتقفل الإذن» فيها زرار، والضرب شغّال', [[NOCAM, 'NotAllowedError']]);
permCase('d2', 'د) رفض إذن الحركة (iOS: بيرجع denied)', 'الماتش بيبدأ والتصويب باللمس شغّال', [[NOMOTION, 'deny']], IPHONE);
permCase('d3', 'د) إذن الحركة بيرمي (iOS)', 'نفس d2 من غير خطأ', [[NOMOTION, 'throw']], IPHONE);
permCase('d4', 'د) رفض الكاميرا والحركة مع بعض (iOS)', 'نفس d1 ومعاه التصويب باللمس', [[NOCAM, 'NotAllowedError'], [NOMOTION, 'deny']], IPHONE);

// (هـ) الكاميرا بتقف: عند aud-ui A3
add('e', 'هـ) الكاميرا بتقف في النص (track.stop + ended)', 'عند aud-ui (A3: الكاميرا اتسحبت في نص الماتش)', async () => { throw Object.assign(new Error('عند aud-ui A3'), { skip: true }); });

// (و) الصوت
const audioCase = (id, name, kind) => add(id, name, 'الماتش بيكمّل، الضرب شغّال قبل وبعد، ومفيش خطأ. الصوت يرجع لما الحالة ترجع', async () => {
  const { c, p } = await mk({ init: [AUDIO] }); await solo(p); await shoots(p, 2); const b0 = unexpected.length, n = await p.evaluate(() => (window.__ac || []).length); note.push('AudioContext: ' + n); if (!n) note.push('مفيش AudioContext اتعمل لحد دلوقتي: الحالة بتتفحص على غياب الصوت بس');
  await p.evaluate(kind => { for (const ac of window.__ac || []) { Object.defineProperty(ac, 'state', { configurable: true, get: () => kind === 'interrupted' ? 'interrupted' : 'suspended' }); if (kind === 'reject') ac.resume = () => Promise.reject(new DOMException('x', 'InvalidStateError')); ac.dispatchEvent(new Event('statechange')); ac.onstatechange?.(); } }, kind === 'reject' ? 'suspended' : kind);
  await sleep(700); await shoots(p, 3); await p.evaluate(() => { for (const ac of window.__ac || []) { delete ac.state; ac.dispatchEvent(new Event('statechange')); ac.resume?.(); } document.dispatchEvent(new Event('visibilitychange')); }); await sleep(800); await shoots(p, 2);
  const states = await p.evaluate(() => (window.__ac || []).map(a => a.state)); note.push('بعد الرجوع: ' + states.join(',')); if (kind !== 'reject' && states.some(s => s !== 'running')) throw new Error('الصوت ما رجعش running: ' + states.join(',')); cleanErr(b0); await c.close(); });
audioCase('f1', 'و) AudioContext بيبقى suspended وسط الماتش ثم يرجع (مكالمة)', 'suspended');
audioCase('f2', 'و) AudioContext بيبقى interrupted (iOS) ثم يرجع', 'interrupted');
audioCase('f3', 'و) resume() بيرفض (الصوت مش راجع)', 'reject');

// (ز) قفل الشاشة/الخلفية 30 ثانية
const bgCase = (id, mode) => add(id, `ز) قفل الشاشة 30 ثانية وسط ${mode === 'solo' ? 'التدريب' : 'الدويل'} ثم رجوع (الساعة قفزت 30 ثانية والـrAF واقف)`, 'الماتش بيكمّل أو بينتهي بنتيجة، من غير قيم NaN (كاميرا، صحة)، والضرب شغّال، ومفيش خطأ', async () => {
  const { c, p } = await mk({ init: [SKEW] }); if (mode === 'solo') await solo(p); else { await host(p); if (!await duel(p)) throw new Error('الدويل ما بدأش'); }
  if (mode === 'solo') await shoots(p, 1); const b0 = unexpected.length;
  await p.evaluate(() => { window.__frozen = true; for (const k of ['hidden', 'visibilityState']) Object.defineProperty(document, k, { configurable: true, get: () => k === 'hidden' ? true : 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pagehide')); });
  await sleep(1500); await p.evaluate(() => { window.__skew += 30000; delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pageshow')); window.__thaw(); }); await sleep(2500);
  const s = await scr(p), fin = await p.evaluate(() => { const q = __dn.fx.cam.position, z = __dn.fx.cam.quaternion; return { hp: __dn.S.hp, pos: [q.x, q.y, q.z, z.x, z.y, z.z, z.w].every(Number.isFinite), bad: document.body.innerText.match(/NaN|undefined|Infinity/)?.[0] }; }); note.push(JSON.stringify({ ...s, ...fin }));
  if (!fin.pos || (fin.hp !== undefined && !Number.isFinite(fin.hp)) || fin.bad) throw new Error('قيمة بايظة بعد الرجوع: ' + JSON.stringify(fin));
  if (s.screen === 'hud' && s.live && mode === 'solo') await shoots(p, 2); else if (!(await tappable(p))) throw new Error('بعد الرجوع مفيش حاجة تتلمس: ' + JSON.stringify(s)); cleanErr(b0); await c.close(); });
bgCase('g1', 'solo'); bgCase('g2', 'duel');

// (ح) تدوير الشاشة للطول وسط كل شاشة
const rotCase = (id, name, enter, want) => add(id, 'ح) تدوير للطول وسط ' + name, want ? 'بيظهر «لف الموبايل» وبعد اللفّ الراجع الشاشة والماتش زي ما كانوا' : 'مفيش شاشة ميّتة بالطول، وبعد الرجوع الشاشة زي ما كانت', async () => {
  const { c, p } = await mk(); await enter(p); const b0 = unexpected.length, before = await scr(p); await p.setViewportSize({ width: 390, height: 844 }); await sleep(2600); const mid = await scr(p), pr = await probe(p); note.push(`بالطول: turn=${mid.turn} tappable=${pr.n}`);
  if (want && !mid.turn) throw new Error('الماتش بالطول ومفيش رسالة «لف الموبايل»'); if (!want && !pr.n) throw new Error('بالطول مفيش زرار بيتلمس');
  await p.setViewportSize({ width: 844, height: 390 }); await sleep(1200); const after = await scr(p); if (after.screen !== before.screen || after.mode !== before.mode) throw new Error(`الشاشة اتغيّرت بعد اللفّ: ${before.screen}/${before.mode} → ${after.screen}/${after.mode}`); if (after.turn) throw new Error('«لف الموبايل» فاضلة بعد الرجوع بالعرض');
  if (want) { if (after.mode === 'solo') await shoots(p, 2); else if (!after.live) throw new Error('الماتش مش live بعد الرجوع: ' + JSON.stringify(after)); } cleanErr(b0); await c.close(); });
rotCase('h1', 'الرئيسية', async () => { }, false);
rotCase('h2', 'اختيار السلاح', async p => { await tapSel(p, '#show'); await p.waitForFunction(() => __dn.S.screen === 'loadout'); }, false);
rotCase('h3', 'الإعدادات', async p => { await tapSel(p, '#go-set'); await p.waitForFunction(() => !document.getElementById('settings').hidden); }, false);
rotCase('h4', 'التدريب (HUD)', async p => { await solo(p); }, true);
rotCase('h5', 'اللوبي', async p => { await host(p); }, false);
rotCase('h6', 'الدويل', async p => { await host(p); if (!await duel(p)) throw new Error('الدويل ما بدأش'); if (!await till(p, () => __dn.S.live, null, 30000)) throw new Error('الماتش ما بقاش live'); }, true);
rotCase('h7', 'شاشة النتيجة', async p => { await host(p); if (!await duel(p)) throw new Error('الدويل ما بدأش'); await p.evaluate(() => __dn.room.end()); await p.waitForFunction(() => __dn.S.screen === 'done', null, { timeout: 30000 }); }, false);

// (ط) النت بيقع وسط كل مرحلة ثم يرجع
const OFF = [/WebKit encountered an internal error|ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED|ERR_CONNECTION|WebSocket|Failed to load resource/i];
const offCase = (id, name, enter) => add(id, 'ط) النت بيقع وسط ' + name + ' ثم يرجع', 'مفيش شاشة ميّتة أثناء القطع (فيه زرار أو رسالة)، وبعد الرجوع اللاعب بيكمّل أو بيرجع للرئيسية بزرار', async () => {
  const { c, p } = await mk({ expect: OFF }); await enter(p); const b0 = unexpected.length; await c.setOffline(true); await sleep(3500);
  if (!await rafOk(p)) throw new Error('الصفحة ما بترّدش وهي offline'); const off = await scr(p), n1 = await tappable(p); note.push(`offline: ${off.screen}/${off.mode} tappable=${n1} cut=${off.cut}`); if (!n1) throw new Error('offline ومفيش أي زرار بيتلمس: ' + JSON.stringify(off));
  await c.setOffline(false); await sleep(5000); const on = await scr(p), n2 = await tappable(p); note.push(`online: ${on.screen}/${on.mode} tappable=${n2} cut=${on.cut}`); if (!n2) throw new Error('بعد رجوع النت مفيش زرار: ' + JSON.stringify(on));
  if (on.screen === 'hud' && on.mode === 'solo') await shoots(p, 2); void b0; await c.close(); });
offCase('i1', 'الرئيسية', async () => { });
offCase('i2', 'التدريب', async p => { await solo(p); });
offCase('i3', 'اللوبي', async p => { await host(p); });
offCase('i4', 'الدويل', async p => { await host(p); if (!await duel(p)) throw new Error('الدويل ما بدأش'); });
offCase('i5', 'شاشة النتيجة', async p => { await host(p); if (!await duel(p)) throw new Error('الدويل ما بدأش'); await p.evaluate(() => __dn.room.end()); await p.waitForFunction(() => __dn.S.screen === 'done', null, { timeout: 30000 }); });
add('i6', 'ط) بدء التدريب والنت مقطوع من الأول', 'التدريب بيبدأ (الملفات محلية) أو شاشة فيها «جرّب تاني/رجوع». مفيش وقفة من غير زرار', async () => {
  const { c, p } = await mk({ expect: OFF }); await c.setOffline(true); await tapSel(p, '#go-solo'); await sleep(8000); const s = await scr(p), n = await tappable(p); note.push(JSON.stringify(s) + ' tappable=' + n); if (!n) throw new Error('النت مقطوع والتحميل واقف من غير زرار: ' + JSON.stringify(s)); await c.close(); });

// (ي) ساعة النظام بتقفز
const clockCase = (id, mode, ms) => add(id, `ي) ساعة النظام بتقفز ${ms > 0 ? 'ساعة لقدّام' : 'ساعة لورا'} وسط ${mode === 'solo' ? 'التدريب' : 'الدويل'}`, 'الماتش بيكمّل أو بينتهي بنتيجة، من غير قيم بايظة، ومفيش خطأ', async () => {
  const { c, p } = await mk({ init: [SKEW] }); if (mode === 'solo') await solo(p); else { await host(p); if (!await duel(p)) throw new Error('الدويل ما بدأش'); } if (!await till(p, () => __dn.S.live, null, 30000)) throw new Error('الماتش ما بقاش live'); const b0 = unexpected.length;
  await p.evaluate(ms => { window.__dskew += ms; }, ms); await sleep(3000); const s = await scr(p), fin = await p.evaluate(() => ({ hp: __dn.S.hp, bad: document.body.innerText.match(/NaN|Infinity|undefined/)?.[0], clock: document.getElementById('clock')?.textContent })); note.push(JSON.stringify({ ...s, ...fin }));
  if (fin.bad || (fin.hp !== undefined && !Number.isFinite(fin.hp))) throw new Error('قيمة بايظة: ' + JSON.stringify(fin)); if (mode === 'solo' && s.screen === 'hud') await shoots(p, 2); else if (!await tappable(p)) throw new Error('مفيش زرار: ' + JSON.stringify(s));
  await p.evaluate(ms => { window.__dskew -= ms; }, ms); await sleep(1500); if (!await rafOk(p)) throw new Error('الصفحة وقفت بعد رجوع الساعة'); cleanErr(b0); await c.close(); });
clockCase('j1', 'solo', 3600000); clockCase('j2', 'solo', -3600000); clockCase('j3', 'duel', 3600000); clockCase('j4', 'duel', -3600000);

// ---- تشغيل ----
let bad = 0;
for (const k of CASES) {
  if (ONLY && !ONLY.some(o => k.id === o || k.id.startsWith(o))) continue; note.length = 0; const t0 = Date.now(), base0 = unexpected.length; let status = 'OK', detail = '';
  try { await k.fn(); const extra = unexpected.slice(base0); if (extra.length) throw new Error('خطأ كونسول: ' + extra.slice(0, 2).join(' ; ')); }
  catch (e) { if (e.skip) { status = 'SKIP'; detail = e.message; } else { status = KNOWN[k.id] ? 'KNOWN-BUG ' + KNOWN[k.id].no : 'FAIL'; detail = String(e.message).split('\n')[0].slice(0, 400); bad++; unexpected.length = base0; /* الخطأ اتسجّل كوقوع هنا، مش بيتعدّ مرتين في خروج lib */ } }
  rows.push({ id: k.id, name: k.name, expected: k.expected, status, detail, note: note.join(' | '), s: Math.round((Date.now() - t0) / 1000) }); console.log(`${status.padEnd(12)} ${k.id} ${k.name}${detail ? '\n             ← ' + detail : ''}${note.length ? '\n             · ' + note.join(' | ') : ''}`);
}
console.log(`\n${rows.filter(r => r.status === 'OK').length}/${rows.length} OK، ${bad} وقعوا، ${rows.filter(r => r.status === 'SKIP').length} متجاهلين (عند aud-ui)`); await B.close().catch(() => { }); sv.close?.(); process.exit(bad ? 1 : 0);
