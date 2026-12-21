// التأخير من الضغط لحد رقم الضرر (HIT_PLAN 3.1): الحكم بالبكسل مفتوح (مفتاح المستودع) ومقفول (نفس الكود وpixel: false) بالتبادل. محاكاة على Chromium.
// الكاميرا الوهمية بتعرض صورة حقيقية من tests/data/coco (محلية ومابتترفعش، ومفيش لقطة شاشة) والعلامة على جذع الشخص. الحكم بييجي من verdict بتاع main.js زي اللعب بالظبط:
// report.add بيتنده بعد حكم كل طلقة ومعاه وقت الضغط، والرقم بيطلع في نفس اللحظة (feel.fire) ويتشاف في أول فريم بعدها.
//   python3 .claude/slot.py timing node tests/lag.mjs [url]
//   MODES=off,on (fast = الحكم بالبكسل والعين السريعة EYE2.fast). الفريمات (frame_p95 وفوق 25 و33) بتتقاس في الدويل نفسه وقت الطلقات الفردي
//   SLOW=4 إبطاء معالج الصفحة (CDP مابيبطّأش الـworker: الكشف والحكم بيفضلوا بسرعة الكمبيوتر)، WAIT=0 مللي زيادة على كل رد من الـworker (يقلّد worker أبطأ زي cuelive)، RUNS=2 لكل وضع، N=30 طلقة فردي لكل مرة، GAP=700 مللي بينهم، SPRAY=2000 مللي رش في الآخر (0 = من غيره)، IMG و AT=x,y (مكان العلامة في الصورة) و H (طول الصورة على الكادر)
import { open, foe, settled } from './lib.mjs'; import { PeerServer } from 'peer'; import { readFileSync, existsSync } from 'node:fs'; import { execSync } from 'node:child_process'; import { dirname } from 'node:path';
const url = process.argv.find(a => a.startsWith('http')) || 'http://127.0.0.1:8080', E = (k, d) => process.env[k] ?? d, PORT = +E('PORT', 9179);
const F = 'tests/data/coco/img/000000328601.jpg', home = (() => { try { return dirname(execSync('git rev-parse --path-format=absolute --git-common-dir', { cwd: new URL('.', import.meta.url).pathname }).toString().trim()); } catch { return '.'; } })();   // worktree: الداتا في المستودع الرئيسي بس
const IMG = E('IMG', [new URL('../' + F, import.meta.url).pathname, home + '/' + F].find(existsSync) || F), [AX, AY] = E('AT', '245,270').split(',').map(Number), H = +E('H', 900);
if (!existsSync(IMG)) { console.log('FAIL الصورة مش موجودة (tests/data محلية):', IMG); process.exit(1); }
const pic = 'data:image/jpeg;base64,' + readFileSync(IMG).toString('base64'), sv = PeerServer({ port: PORT, path: '/', host: '127.0.0.1' });
const FLAGS = { off: "export const EYE2 = { cue: 'duel', beam: false, sense: false, place: true, pixel: false };", fast: "export const EYE2 = { cue: 'duel', beam: false, sense: false, place: true, pixel: true, fast: true };" }, MODES = E('MODES', 'off,on').split(',');
const q = (a, p) => a.length ? Math.round([...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))]) : null; let bad = 0;
const scene = ([pic, AX, AY, H]) => { const im = new Image(); im.src = pic; window.__scene = (x, W, Hc) => { x.fillStyle = '#8a9096'; x.fillRect(0, 0, W, Hc); if (!im.complete || !im.naturalHeight) return; const k = H / im.naturalHeight; x.drawImage(im, W / 2 - AX * k, Hc / 2 - AY * k, im.naturalWidth * k, H); }; };

async function run(mode) {
  const { b, c } = await open('chromium', { w: 844, h: 390, ui: 'clean' }); await c.addInitScript(scene, [pic, AX, AY, H]); await c.addInitScript(() => { localStorage.setItem('dn-nick', 'سلمى'); localStorage.setItem('dn-gun', 'kaser'); });
  if (FLAGS[mode]) await c.route('**/js/eye/flags.js*', r => r.fulfill({ contentType: 'text/javascript', body: FLAGS[mode] })); const p = await c.newPage(); p.setDefaultTimeout(60000); const errs = []; p.on('pageerror', e => errs.push(e.message));
  try {
    await p.goto(`${url}/?debug&ps=127.0.0.1:${PORT}`); await foe(p); const tier = await settled(p, 90000);
    await p.evaluate(async () => {
      const D = __dn, R = D.room, { byId } = await import('/js/weapons.js'), { report } = await import('/js/eye/report.js'); R.rules.heal = false; window.log = [];
      const add = report.add.bind(report); report.add = (h, why, w, at) => { const t = performance.now(), e = { ms: t - at, hit: !!h?.who && !why, why: why || null, by: h?.by || (h ? 'fast' : null) }; log.push(e); requestAnimationFrame(() => e.paint = performance.now() - at); return add(h, why, w, at); };
      window.reset = () => { for (const q of [R.players.p1, R.list.find(q => q.id === 'p1')]) Object.assign(q, { hp: 100, sh: 0, helm: false, alive: true, safe: 0, safeUntil: 0 }); D.S.ammo.kaser = 30; D.S.reloading = 0; D.S.next = 0; D.S.heat = 0; D.S.overheated = false; };
      D.S.main = D.S.cur = 'kaser'; await D.gun.set(byId.kaser); reset();
    });
    const s = await c.newCDPSession(p); await s.send('Emulation.setCPUThrottlingRate', { rate: +E('SLOW', 4) }); if (+E('WAIT', 0)) await p.evaluate(x => { const e = __dn.eye, o = e.ask.bind(e); e.ask = async (m, t) => { const r = await o(m, t); await new Promise(k => setTimeout(k, x)); return r; }; }, +E('WAIT', 0)); await p.waitForTimeout(1500);
    await p.evaluate(() => { window.gaps = []; let last = performance.now(); (function f() { const t = performance.now(); if (window.gaps) { gaps.push(t - last); last = t; requestAnimationFrame(f); } })(); });
    const one = await p.evaluate(async ([n, gap]) => { const out = []; for (let i = 0; i < n; i++) { reset(); await new Promise(r => setTimeout(r, gap)); const k = log.length; dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); const t = performance.now(); while (log.length === k && performance.now() - t < 3000) await new Promise(r => setTimeout(r, 4)); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); out.push(log[k] || { ms: null }); } return out; }, [+E('N', 30), +E('GAP', 700)]);
    const gaps = await p.evaluate(() => { const g = window.gaps; window.gaps = null; return g.slice(1); });
    const spray = +E('SPRAY', 2000) ? await p.evaluate(async ms => { const k = log.length; reset(); const id = setInterval(reset, 120); dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); await new Promise(r => setTimeout(r, ms)); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); clearInterval(id); await new Promise(r => setTimeout(r, 1500)); return log.slice(k); }, +E('SPRAY', 2000)) : [];
    const st = await p.evaluate(() => { const c = __dn.eye.cue; return c?.have ? { by: c.stat.by, back: c.stat.back, jobs: c.stat.jobs, reuse: c.stat.reuse, joined: c.stat.joined, fit: c.stat.fit, judge_ms: Math.round(c.ms), detect_ms: Math.round(__dn.eye.ms), ready: c.stat.ready || 0, warm: c.stat.warm, fast: __dn.eye.fastOn ?? null, scan_ms: Math.round(__dn.eye.scanMs || 0), boxes: __dn.eye.boxes?.length ?? null } : { detect_ms: Math.round(__dn.eye.ms) }; });
    if (errs.length) { bad++; console.log('FAIL errors', mode, errs.slice(0, 3)); } return { mode, tier, one, spray, st, gaps };
  } finally { await b.close(); }
}
const R = Object.fromEntries(MODES.map(m => [m, []])); for (let i = 0; i < +E('RUNS', 2); i++) for (const m of i % 2 ? [...MODES].reverse() : MODES) { const r = await run(m); R[m].push(r); console.log(m, i, 'tier', r.tier, JSON.stringify(r.st)); }
const row = L => { const one = L.flatMap(r => r.one), sp = L.flatMap(r => r.spray), ok = one.filter(x => x.ms != null), hit = ok.filter(x => x.hit), sh = sp.filter(x => x.hit), by = {}; for (const x of ok) by[x.by || 'none'] = (by[x.by || 'none'] || 0) + 1;
  return { shots: one.length, judged: ok.length, hits: hit.length, by, verdict_p50: q(ok.map(x => x.ms), .5), verdict_p95: q(ok.map(x => x.ms), .95), number_p50: q(hit.map(x => x.ms), .5), number_p95: q(hit.map(x => x.ms), .95), paint_p50: q(hit.map(x => x.paint), .5), paint_p95: q(hit.map(x => x.paint), .95), max: q(hit.map(x => x.ms), 1),
    frame_p95: (g => g.length ? +g[Math.floor(g.length * .95)].toFixed(1) : null)(L.flatMap(r => r.gaps).sort((a, b) => a - b)), over25: L.flatMap(r => r.gaps).filter(x => x > 25).length, over33: L.flatMap(r => r.gaps).filter(x => x > 33).length, frames: L.flatMap(r => r.gaps).length,
    spray: { shots: sp.length, hits: sh.length, number_p50: q(sh.map(x => x.ms), .5), number_p95: q(sh.map(x => x.ms), .95), paint_p95: q(sh.map(x => x.paint), .95) } }; };
const T = Object.fromEntries(MODES.map(m => [m, row(R[m])])); console.log(JSON.stringify({ slow: +E('SLOW', 4), wait: +E('WAIT', 0), img: IMG.split('/').pop(), ...T, ...T.on && T.off && { extra_p50: T.on.number_p50 - T.off.number_p50, extra_p95: T.on.number_p95 - T.off.number_p95 } }, null, 1));
if (MODES.some(m => !T[m].hits)) { bad++; console.log('FAIL مفيش إصابات في وضع من الاتنين: الصورة مش متشافة'); } try { sv.close?.(); } catch { } process.exit(bad ? 1 : 0);
