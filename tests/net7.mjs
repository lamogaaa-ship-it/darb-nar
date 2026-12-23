// PROTO 7 (هـ4 وهـ8، js/rules/two.js) من غير متصفح: node tests/net7.mjs   (--write: يكتب لقطة PROTO 6 من الكود القديم في tests/net7/p6.json)
// 1) المفاتيح مقفولة = بايتات PROTO 6 بالحرف: نفس السيناريو بالكود ده وبكود p8/int (ddc265d من git، أو اللقطة المحفوظة لو git مش متاح)، والرسايل على السلك في الاتجاهين متطابقة
// 2) 6 و7 مايدخلوش غرفة واحدة، والرفض بـversion في الاتجاهين. 3) قواعد two.js. 4) الحَكَم بـnet7: الشهادة، الرفض بأسبابه، الحدود، والحقول الاختيارية، وألوان الضيف
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
const execSync0 = c => execSync(c, { cwd: new URL('..', import.meta.url).pathname, stdio: ['ignore', 'pipe', 'ignore'] });   // القاعدة بتتحدّث: NET7_BASE أو merge-base مع الجذع (زي holdoff)، ولو مفيش git: '0cf4fd0'
import { Peer, reg, net, seeded } from './netmock.mjs';
import { unpack } from '../js/rules/pulse.js';
import * as N from '../js/net.js';
import { EYE2 } from '../js/eye/flags.js';
const { DEV, palette } = await import('../js/eye/who.js');   // who.js بيسحب Math.random مرة وهو بيتحمّل (DEV): يتحمّل هنا قبل أي fix(seed) عشان السلك يفضل ثابت (net.js بيحمّله مع two.js)
import { cleanLock } from '../js/rules/light.js';
import { SEE, SEE_V, band, judgeRow, witnesses, pick, seeWhy, judge, clearlyNot, cleanTwo, dupK, recLine, cleanView, near, memWhy, pixOk } from '../js/rules/two.js';
globalThis.Peer = Peer;
let bad = 0; const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const rw = Date.now.bind(Date), sleep = ms => new Promise(r => setTimeout(r, ms)), until = async (f, ms = 3000) => { const t = rw(); while (!f()) { if (rw() - t > ms) return false; await sleep(3); } return true; };
let T = 1.7e12; Date.now = () => T;   // ساعة واقفة بتتحرّك بإيدينا: كل المدد في الرسايل ثابتة
const BASE = process.env.NET7_BASE || (() => { try { return execSync0('git merge-base HEAD p8/int').toString().trim().slice(0, 12); } catch { return '0cf4fd0'; } })(), FIX = new URL('./net7/p6.json', import.meta.url).pathname, WRITE = process.argv.includes('--write');
const ROOT = new URL('..', import.meta.url).pathname;
const R0 = Math.random, C0 = globalThis.crypto.getRandomValues.bind(globalThis.crypto);
const fix = seed => { const r = seeded(seed); Math.random = r; globalThis.crypto.getRandomValues = a => { for (let i = 0; i < a.length; i++) a[i] = Math.floor(r() * 256); return a; }; };
const unfix = () => { Math.random = R0; globalThis.crypto.getRandomValues = C0; };

const REALPAL = dev => ({ v: 1, dev, all: [[52.113, -3.402, 11.871, .412], [18.06, 2.5, -7.25, .331], [80.5, 0, 1.2, .257]], up: [[52.1, -3.4, 11.9, .6], [18.1, 2.5, -7.3, .4]], low: [[80.5, 0, 1.2, 1]], rgb: [[131, 120, 101, .412], [40, 44, 52, .331], [205, 203, 199, .257]], n: 1843, k: 5 });   // شكل who.js palette بالظبط
// ---- 1) سيناريو ثابت: صاحب غرفة وضيفين، لوبي، ماتش، ضرب وكل الأنواع، ونهاية. بيرجّع كل رسالة طلعت على كل وصلة (مفكوكة)، مترتبة
async function script(M, seed = 42, dev = 2 ** 30 - 1, t0 = 1.7e12, k7 = false) {
  fix(seed); T = t0; reg.clear(); net.conns = 0; const wires = [];
  const realConnect = Peer.prototype.connect; Peer.prototype.connect = function (id) { const a = realConnect.call(this, id); wires.push(a); return a; };
  const h = new M.Room(() => { }), code = await h.host('حكم', 'red'); const a = new M.Room(() => { }), b = new M.Room(() => { });
  await a.join(code, 'أحمد', 'blue'); await b.join(code, 'بسمة'); await until(() => a.list?.length === 3 && b.list?.length === 3);
  const size = () => wires.reduce((n, w) => n + w.log.length + w.other.log.length, 0);
  const go = async () => { for (let n = -1, k = 0; k < 40 && n !== size(); k++) { n = size(); await sleep(40); } };   // لحد ما السلك يسكت: كل خطوة بعد اللي قبلها، فالترتيب ثابت (الماك تحت حمل)
  a.send({ t: 'kit', main: 'kaser', side: 'ladgha', kit: 'flash', vest: 'heavy', helmet: true }); await go(); b.send({ t: 'ready', on: true }); await go(); h.send({ t: 'rules', near: true, sway: true }); await go();
  a.send({ t: 'sig', target: 'host', sig: { up: Array(46).fill(.1), mid: Array(46).fill(.2), low: null } }); await go();
  b.send({ t: 'sig', target: a.id, sig: { up: Array(46).fill(.3), mid: Array(46).fill(.1), low: null, pal: REALPAL(dev) } }); await go();   // بصمة فيها ألوان حقيقية (dev من who.js): لازم تعدّي زي ما هي بالبايت h.send({ t: 'mode', mode: 'ffa' }); await go();
  const jump = ms => { T += ms; h.tt = T; for (const id in h.seen) h.seen[id] = T; a.heard = b.heard = T; a.lap = b.lap = T; };   // الساعة بتتنط: محدش يتعلّم «بعيد» حسب مين سبق التاني
  h.send({ t: 'start' }); await until(() => a.phase === 'play' && b.phase === 'play'); jump(5000); await go();
  a.send({ t: 'gun', w: 'kaser' }); await go(); b.send({ t: 'gun', w: 'dabbour' }); await go();
  a.send({ t: 'see', ids: ['host', b.id] }); await go(); h.send({ t: 'see', ids: [a.id] }); await go(); b.send({ t: 'sway', hd: 90, pt: -3, rl: 1, a: 5, s: 1 }); await go(); jump(120); h.beat(); a.alive(); b.alive(); await go();
  a.send({ t: 'shot', w: 'kaser', hd: 12 }); await go(); a.send({ t: 'hit', target: 'host', w: 'kaser', zone: 'body', part: 'chest', n: 1, dist: 4, hd: 12, last: false, ads: true, lock: 'place' }); await go(); a.send({ t: 'hit', target: 'host', w: 'kaser', zone: 'head', part: 'head', n: 1, dist: 4, hd: 12, last: false, ads: true }); await go(); b.send({ t: 'hit', target: a.id, w: 'dabbour', zone: 'limb', part: 'legL', n: 1, dist: 6, hd: 3 }); await go();
  a.send({ t: 'hit', target: b.id, w: 'kaser', zone: 'head', part: 'head', n: 1, dist: 3, hd: 15, lock: 'see', pt: -2, px: 2, pm: 90, age: 100, ...k7 && { two: { pt: -2, px: 2, pm: 90, nc: 1, k: 987654321, age: 100 } } }); await go();   // 'see' في PROTO 6 = مرفوضة (lock)
  b.send({ t: 'near', target: a.id, miss: .3, hd: 200, side: -1 }); await go(); b.send({ t: 'smoke' }); await go(); b.send({ t: 'unsmoke' }); await go();
  b.send({ t: 'view', l: [[1, 2, 3, 4]] }); await go(); b.send({ t: 'guest', g: 0, pal: null }); await go();   // أنواع PROTO 7: الحَكَم 6 بيتجاهلها
  jump(300); h.beat(); await go(); h.end(); await go();
  await go();
  Peer.prototype.connect = realConnect; const out = {};
  const flat = L => L.flatMap(m => unpack(m)).filter(m => m && !(m.t === 'pulse')).map(m => JSON.stringify(m));   // النبضة الفاضية (ثانية سكوت) توقيت مش محتوى
  wires.forEach((w, i) => { out['c' + i + '>'] = flat(w.log); out['c' + i + '<'] = flat(w.other.log); });
  for (const r of [h, a, b]) r.close(); await sleep(300); unfix(); return { out, bad: [a.bad, b.bad], hp: h.players[a.id]?.st?.deny, dev };
}
// كل رسالة مختلفة طلعت على كل اتجاه (من غير تكرار: عدد نبضات الحالة بيتبع مؤقّتات حقيقية)، بالبايت
const same = (x, y) => { const k = [...new Set([...Object.keys(x), ...Object.keys(y)])]; const d = []; for (const c of k) { const A = [...new Set(x[c] || [])].sort(), B = [...new Set(y[c] || [])].sort(); if (A.length !== B.length || A.some((v, i) => v !== B[i])) d.push([c, A.length, B.length, A.find((v, i) => v !== B[i])?.slice(0, 160)]); } return d; };
let old = null, oldDir = null;
try { const { execSync } = await import('node:child_process'), { mkdtempSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path'); oldDir = mkdtempSync(join(tmpdir(), 'dn-p6-')); execSync(`git archive ${BASE} js vendor | tar x -C ${oldDir}`, { cwd: ROOT, stdio: 'pipe' }); old = await import(oldDir + '/js/net.js'); } catch { old = null; }
{
  check('المفاتيح مقفولة: sense وtwo false، وproto() = 6', !EYE2.sense && !EYE2.two && N.proto() === 6 && N.PROTO === 6, [EYE2.sense, EYE2.two, N.proto()]);
  const mine = await script(N); let ref = null, from = '';
  if (old) { ref = (await script(old)).out; from = 'p8/int ' + BASE; if (WRITE) { mkdirSync(new URL('./net7/', import.meta.url).pathname, { recursive: true }); writeFileSync(FIX, JSON.stringify(ref)); console.log('اتكتبت', FIX); } }
  else if (existsSync(FIX)) { ref = JSON.parse(readFileSync(FIX, 'utf8')); from = 'اللقطة المحفوظة'; }
  if (!ref) console.log('SKIP لقطة PROTO 6: مفيش git ولا لقطة');
  else { const d = same(mine.out, ref), n = Object.values(ref).reduce((s, l) => s + l.length, 0), bytes = Object.values(ref).reduce((s, l) => s + l.reduce((t, m) => t + m.length, 0), 0); check(`PROTO 6 بالحرف: ${n} رسالة (${bytes} بايت) على ${Object.keys(ref).length / 2} وصلة زي ${from}`, !d.length && n > 40, d.slice(0, 3)); }
  if (old && existsSync(FIX) && !WRITE) { const d = same(JSON.parse(readFileSync(FIX, 'utf8')), (await script(old)).out); check('واللقطة المحفوظة لسه زي الكود القديم', !d.length, d.slice(0, 2)); }
  check('ومفيش رسالة اتشالت عند الضيوف', mine.bad.every(x => !x), mine.bad);
  // two.js ماتحمّلش (نت بيقطع): الجلسة دي PROTO 6 بالحرف، مش 7 من غير قواعد (مراجعة 644a027 بند 1)
  N.twoTest(() => Promise.reject(new Error('import'))); EYE2.two = true; const fail = await script(N); const off = N.proto(), told = N.twoFailed(); EYE2.two = false; N.twoTest();
  if (ref) { const d = same(fail.out, ref); check('two.js ماتحمّلش: السلك = لقطة PROTO 6 بالحرف، وproto() = 6، وtwoFailed', !d.length && off === 6 && told, { d: d.slice(0, 2), off, told }); }
  check('two.js ماتحمّلش: ولا رسالة اتشالت، والضيوف اتقبلوا كلاعبين 6', fail.bad.every(x => !x), fail.bad);
  // بيانات من المصدر الحقيقي: ماتش كامل من Room الحقيقي (حَكَم + عميلين)، 3 بذور، two مقفول ومفتوح، pal بـDEV الحقيقي من who.js، Date.now حقيقي وperformance.now من 2e6.
  // كل رسالة من الحَكَم للعملاء بتعدّي على guest.js الجديد وجذع BASE: صفر رفض وصفر فرق
  if (old) { const G1 = await import('../js/rules/guest.js'), G0 = await import(oldDir + '/js/rules/guest.js'), P0 = performance.now, pt0 = 2e6, rows = []; let n = 0, rej = [], diff = [];
    for (const two of [false, true]) for (const seed of [42, 7, 1234]) { EYE2.two = two; const t0 = rw(); performance.now = () => pt0 + (T - t0); const r = await script(N, seed, DEV, t0, two); performance.now = P0; EYE2.two = false;
      for (const [w, L] of Object.entries(r.out)) if (w.endsWith('<')) for (const j of L) { const m = JSON.parse(j); n++; const x = G1.heardOk(m), y = G0.heardOk(m); if (!x) rej.push([seed, two, m.t, j.slice(0, 120)]); if (x !== y) diff.push([seed, two, m.t]); }
      rows.push(r.bad.every(x => !x)); }
    check(`المصدر الحقيقي: ${n} رسالة من الحَكَم (3 بذور × two مقفول/مفتوح، dev ${DEV}، Date.now حقيقي، performance.now من 2e6): صفر رفض وصفر فرق قصاد ${BASE}، وولا رسالة اتشالت عند الضيوف`, n > 100 && !rej.length && !diff.length && rows.every(Boolean), { rej: rej.slice(0, 3), diff: diff.slice(0, 3), rows }); }
  // palSane (PROTO 6 والقارئ): 2000 بصمة ألوان حقيقية من who.js palette بـdev الحقيقي بتعدّي بالبايت عند الحَكَم والقارئ (نفس فحص المراجع لـpalOf)
  { const rnd = seeded(2026), pals = []; for (let q = 0; q < 2000; q++) { const nc = 2 + Math.floor(rnd() * 3), base = Array.from({ length: nc }, () => [rnd() * 100, rnd() * 120 - 60, rnd() * 120 - 60]), shots = [];
      for (let s = 0; s < 3; s++) { const m = 400, F = new Float32Array(m * 3), Z = new Uint8Array(m), idx = new Uint32Array(m), rgb = new Uint8Array(m * 3); for (let i = 0; i < m; i++) { const c = base[Math.floor(rnd() * nc)]; for (let d = 0; d < 3; d++) { F[i * 3 + d] = c[d] + (rnd() - .5) * 6; rgb[i * 3 + d] = Math.floor(rnd() * 256); } Z[i] = i < m / 2 ? 1 : 2; idx[i] = i; } shots.push({ F, Z, idx, w: { rgb }, n: 1500 + Math.floor(rnd() * 900) }); }
      const p = palette(shots, q === 0 ? DEV : q === 1 ? 2 ** 30 - 1 : Math.floor(rnd() * 2 ** 30)); if (p) pals.push(p); }
    const Rh = new N.Room(() => { }); let lost = []; for (const p of pals) { const sig = { up: Array(46).fill(.1), mid: Array(46).fill(.2), low: null, pal: p }; Rh.apply({ t: 'sig', of: 'x', by: 'y', sig }); if (JSON.stringify(Rh.book.x.y) !== JSON.stringify(sig)) lost.push(p.dev); }
    Rh.close?.(); check(`palSane: ${pals.length} بصمة ألوان حقيقية (who.js palette، dev الحقيقي ${DEV} و2^30−1 وعشوائي) بتعدّي بالبايت`, pals.length === 2000 && !lost.length, { n: pals.length, lost: lost.slice(0, 3) }); }
  // PROTO 6 (two مقفول، الرابط الأساسي ورابط التجربة النهارده): بصمة بألوان مسمومة (وزن ×50 أو سالب، dev برّه المدى، رقم 1e308) بتوصل من غير pal = كأنها ماتصوّرتش (مش حصانة)، والسليمة بالبايت
  { reg.clear(); const h = new N.Room(() => { }), code = await h.host('حكم'), a = new N.Room(() => { }), b = new N.Room(() => { }); await a.join(code, 'أ'); await b.join(code, 'ب'); await until(() => a.list?.length === 3 && b.list?.length === 3);
    const P0 = REALPAL(2 ** 30 - 1), W = (k, f) => ({ ...P0, [k]: P0[k].map(f) }), cases = [['سليمة', P0], ['وزن ×50', W('all', c => [c[0], c[1], c[2], c[3] * 50])], ['وزن سالب', W('all', c => [c[0], c[1], c[2], -c[3]])], ['rgb وزن 2', W('rgb', c => [c[0], c[1], c[2], 2])], ['dev 2^31+1', { ...P0, dev: 2 ** 31 + 1 }], ['dev كسر', { ...P0, dev: 1.5 }], ['رقم 1e308', W('up', c => [1e308, c[1], c[2], c[3]])], ['مجموع 1.2', { ...P0, low: [[80.5, 0, 1.2, .6], [20, 0, 0, .6]] }], ['خامة 1e308', { ...P0, tx: { v: 1, a: [1e308, 0, 0, 0], c: [null, null, null] } }]];
    // T += 150 لكل بصمة: 9 بصمات ورا بعض، وحد sig عند العميل 8/ث
    const got = []; for (const [nm, pal] of cases) { const sig = { up: Array(46).fill(.1), mid: Array(46).fill(.2), low: null, pal }; delete b.book?.host?.[a.id]; T += 150; a.send({ t: 'sig', target: 'host', sig }); await until(() => b.book?.host?.[a.id] && JSON.stringify(b.book.host[a.id].up) === JSON.stringify(sig.up) && (b.book.host[a.id].pal !== undefined || nm !== 'سليمة'), 5000); await until(() => b.book.host[a.id] !== got.at(-1)?.[1], 3000); got.push([nm, b.book.host[a.id], h.players.host.sigs[a.id]]); }
    check('PROTO 6: البصمة السليمة (ألوان حقيقية) وصلت بالبايت عند الحَكَم والقارئ', JSON.stringify(got[0][1].pal) === JSON.stringify(P0) && JSON.stringify(got[0][2].pal) === JSON.stringify(P0));
    const tx = got.pop(); check('PROTO 6: خامة مسمومة (1e308) بتتشال لوحدها والألوان بالبايت، عند الحَكَم والقارئ', JSON.stringify(tx[1].pal) === JSON.stringify(P0) && JSON.stringify(tx[2].pal) === JSON.stringify(P0), [tx[1].pal?.tx, tx[2].pal?.tx]);
    const goodTx = { ...P0, tx: { v: 1, a: [.5, .25, 0, 1], c: [[.1, .2, .3, .4], null, [0, 0, 0, 0]] } }; b.apply({ t: 'sig', of: 'host', by: a.id, sig: { up: Array(46).fill(.1), mid: Array(46).fill(.2), low: null, pal: goodTx } }); check('PROTO 6: خامة سليمة بتعدّي بالبايت عند القارئ', JSON.stringify(b.book.host[a.id].pal) === JSON.stringify(goodTx));
    check('PROTO 6: بصمة بألوان مسمومة بتوصل من غير pal عند الحَكَم وعند القارئ (وزن ×50، سالب، rgb 2، dev برّه، dev كسر، 1e308، مجموع 1.2)', got.slice(1).every(([, r, hh]) => r && !('pal' in r) && !('pal' in hh)), got.slice(1).map(([n, r]) => [n, !!r?.pal]));
    // حَكَم خبيث: القارئ بيفحص بنفسه
    b.apply({ t: 'sig', of: 'host', by: a.id, sig: { up: Array(46).fill(.1), mid: Array(46).fill(.2), low: null, pal: W('all', c => [c[0], c[1], c[2], c[3] * 50]) } });
    check('PROTO 6: القارئ بيشيل pal المسموم حتى لو جاي من الحَكَم (البصمة نفسها بتفضل)', !!b.book.host[a.id] && !('pal' in b.book.host[a.id]));
    for (const r of [h, a, b]) r.close(); await sleep(100); }
}

// ---- 2) 6 قصاد 7: الرفض في الاتجاهين، و7 مع 7 بيدخلوا ----
const join = async (H, G, on7h, on7g) => {
  reg.clear(); const hostOn = () => { EYE2.two = on7h; }, guestOn = () => { EYE2.two = on7g; };
  hostOn(); const h = new H.Room(() => { }); const code = await h.host('حكم'); const g = new G.Room(() => { }); let err = null;
  guestOn(); const p = g.join(code, 'ضيف').catch(e => { err = e; }); hostOn();
  // الاتنين في نفس العملية: المفتاح لازم يبقى بتاع كل واحد وقت ما بيتكلم. الضيف بيبعت hello أول ما الوصلة تفتح، فبنقلبه بعد ما يتبعت
  await until(() => err || g.id, 3000); await p; const r = { err: err?.message, v: err?.v, id: g.id, n: Object.keys(h.players).length }; h.close(); g.close(); EYE2.two = false; await sleep(50); return r;
};
if (!old) console.log('SKIP 6 قصاد 7: مفيش كود p8/int');
else {
  // الكود القديم ليه flags.js لوحده، فهو 6 دايمًا. الجديد بنفتحله two
  let r = await join(N, old, true, false); check('حَكَم 7 + ضيف 6 (الرابط الأساسي): مرفوض version وv = 7، ومادخلش', r.err === 'version' && r.v === 7 && r.n === 1 && !r.id, r);
  EYE2.two = true; const h6 = new old.Room(() => { }); reg.clear(); const code = await h6.host('حكم'); const g7 = new N.Room(() => { }); let e7 = null; await g7.join(code, 'ضيف').catch(e => { e7 = e; }); EYE2.two = false;
  check('حَكَم 6 + ضيف 7 (نسخة التجربة): مرفوض version وv = 6', e7?.message === 'version' && e7.v === 6 && Object.keys(h6.players).length === 1, [e7?.message, e7?.v]); h6.close(); g7.close(); await sleep(50);
}
{ EYE2.two = true; reg.clear(); const h = new N.Room(() => { }), code = await h.host('حكم'), g = new N.Room(() => { }); await g.join(code, 'ضيف'); check('7 + 7: بيدخلوا، وwelcome v = 7', g.id && N.proto() === 7, [g.id, N.proto()]); h.close(); g.close(); EYE2.two = false; await sleep(50); }
{ EYE2.sense = true; check('sense لوحده برضه = 7 (الاتنين نفس الحزمة)', N.proto() === 7); EYE2.sense = false; }
{ EYE2.two = true; reg.clear(); const h = new N.Room(() => { }), code = await h.host('حكم'), g = new N.Room(() => { }); g.rv = () => ({ rv: SEE_V + 1 }); let e = null; await g.join(code, 'ضيف').catch(x => { e = x; });
  check('7 + 7 بقواعد SEE مختلفة (rv): مرفوض version، وrv الحَكَم راجع في الرسالة', e?.message === 'version' && e.v === 7 && e.rv === SEE_V && Object.keys(h.players).length === 1, [e?.message, e?.v, e?.rv]); h.close(); g.close(); EYE2.two = false; await sleep(50); }
{ const src = readFileSync(ROOT + 'js/net.js', 'utf8') + readFileSync(ROOT + 'js/rules/light.js', 'utf8'); check('two.js مش مستورد ثابت (بيتحمّل بـimport() ورا المفتاح بس، بند 7)', !/^\s*import[^(]*from\s*['"][^'"]*two\.js['"]/m.test(src) && /import\('\.\/rules\/two\.js'\)/.test(src)); }

// ---- 3) قواعد two.js ----
{
  const [lo, hi] = band(0, 3); check('band: نفس الارتفاع على 3م = من -28° لـ+9.5°', Math.abs(lo + 28.07) < .1 && Math.abs(hi - 9.46) < .1, [lo, hi]);
  const [lo2, hi2] = band(10, 3); check('band: الضارب أعلى بـ10° = الجسم كله تحت', hi2 < 1 && lo2 < -35, [lo2, hi2]);
  const row = { el: 0, az: 90, d: 3, a: true }, shot = { pt: -8, hd: 270, dist: 3.2, px: 2, pm: 80, nc: 1 };
  check('judgeRow: كله سليم، بينشّن عليّ وبوصلتين عكس = ×4', judgeRow(shot, row).w === 4, judgeRow(shot, row));
  check('judgeRow: من غير بوصلة عند واحد = ×2 (الحقل اختياري)', judgeRow({ ...shot, hd: null }, row).w === 2 && judgeRow(shot, { ...row, az: null }).w === 2);
  check('judgeRow: البوصلتين مش عكس (60°) = hd', judgeRow({ ...shot, hd: 330 }, row).why === 'hd');
  check('judgeRow: الميل فوق راسه = pitch، وتحت رجليه = pitch', judgeRow({ ...shot, pt: 25 }, row).why === 'pitch' && judgeRow({ ...shot, pt: -40 }, row).why === 'pitch');
  check('judgeRow: البُعد 3 قصاد 5 = dist، و3 قصاد 3.7 (0.8م) يعدّي', judgeRow({ ...shot, dist: 5 }, row).why === 'dist' && judgeRow({ ...shot, dist: 3.7 }, row).w > 0);
  check('judgeRow: dq (صندوق ناقص، بند 5) = بُعد الضارب مش بيتحسب: 3 قصاد 7 يعدّي بالميل', judgeRow({ ...shot, dist: 7, dq: true }, row).w > 0);
  check('judgeRow: من غير pt = data', judgeRow({ ...shot, pt: null }, row).why === 'data');
  check('dir: من غير بوصلة ومش بينشّن على الضارب = hd، ودويل يعدّي', judgeRow({ ...shot, hd: null }, { ...row, a: null }).why === 'hd' && judgeRow({ ...shot, hd: null, duel: true }, { ...row, a: null }).w === 1);
  check('ربط هندسي (link، مقفول): لما يتفتح لازم البوصلتين جوه السماح', (SEE.link = 20, judgeRow({ ...shot, hd: null }, row).why === 'hd' && judgeRow({ ...shot, hd: 270 }, { ...row, az: 92 }).w > 0) && (SEE.link = 0, true));
  const L = witnesses(shot, [{ id: 'M', ...row }, { id: 'N', ...row, a: null }]); check('pick بالوزن (عند العين بس): M بينشّن عليّ وN لأ = M', pick(L, undefined, false).id === 'M' && pick(L).why === 'twin', L);
  check('pixOk', pixOk(2, 0) && pixOk(1, 50) && !pixOk(1, 49) && !pixOk(0, 100) && !pixOk(null, null));
  // judge (الحَكَم، بنود 2 و3)
  const J = (rows, ctx, x = {}) => judge({ ...shot, ...x }, 'M', rows, ctx), m = { id: 'M', ...row };
  check('judge: M لوحده بيعدّي = M', J([m]).id === 'M');
  check('judge: px وnc وdata', J([m], {}, { px: 0 }).why === 'px' && J([m], {}, { nc: 2 }).why === 'crowd' && J([m], {}, { nc: null }).why === 'data');
  check('judge: M ماقالش = nosee، وM ميت = nosee', J([{ ...m, id: 'N' }]).why === 'nosee' && J([{ ...m, dead: true }]).why === 'nosee');
  check('judge حدّين: N وقع من الحد الضيّق (4.6م، نسبة 1.4) بس مش مخالف بوضوح = twin', J([m, { id: 'N', ...row, d: 4.6 }]).why === 'twin' && J([m, { id: 'N', ...row, d: 4.6 }]).by === 'N');
  check('judge حدّين: N على 7م (نسبة > 2) أو بوصلته فرقها > 70° = مخالف بوضوح = M', J([m, { id: 'N', ...row, d: 7 }]).id === 'M' && J([m, { id: 'N', ...row, az: 180 }]).id === 'M');
  check('judge: N ميت واقف بنفس الشكل = twin (الميت منافس)', J([m, { id: 'N', ...row, dead: true }]).why === 'twin');
  check('judge: N في view الضارب نفسه وa مش عليه (known) = مش منافس = M', J([m, { id: 'N', ...row }], { known: new Set(['N']) }).id === 'M');
  check('judge: الهدف نفسه known = known', J([m], { known: new Set(['M']) }).why === 'known');
  check('judge alt: N شبيه مالوش سطر (ضهره) = twin، وسطره مخالف بوضوح = M', J([m], { alt: ['N'] }).why === 'twin' && J([m, { id: 'N', ...row, d: 8 }], { alt: ['N'] }).id === 'M');
  check('judge dq: بُعد الضارب مايستبعدش N (7م) = twin', J([m, { id: 'N', ...row, d: 7 }], {}, { dq: true }).why === 'twin');
  check('clearlyNot: سطر مش موجود = مش مخالف', !clearlyNot(shot, null) && clearlyNot(shot, { ...row, d: 7 }));
  check('seeWhy (توافق): null = مقبولة', seeWhy(shot, 'M', [m]) === null && seeWhy(shot, 'M', []) === 'nosee');
  check('memWhy: العام pub، وقديم old، وفيه شبيه twin (بند 4)، وخاص وقريب مقبولة', memWhy('public', 100, 200) === 'pub' && memWhy('private', 0, 3500) === 'old' && memWhy('private', 1000, 3000, ['N']) === 'twin' && memWhy('private', 1000, 3000) === null);
  const c = cleanTwo({ pt: -3.21, px: 2, pm: 70, nc: 1, k: 5, age: 400, dq: 1, alt: [3, 3, 'x', 120, 2] }); check('cleanTwo: مفتاح واحد، alt من غير تكرار ولا برّه المدى، وage', c.pt === -3.21 && c.dq && c.age === 400 && c.alt.join() === '3,2' && cleanTwo(null) === null && cleanTwo([1]) === null && cleanTwo({}).alt.length === 0, c);
  { const o = cleanTwo({ alt: [1, 2, 3, 4, 5, 6, 7, 8] }), b = cleanTwo({ alt: Array(40).fill(1) }), ok = cleanTwo({ alt: [1, 2, 3, 4, 5, 6, 7] });
    check('cleanTwo: alt أطول من 7 = over (الحَكَم crowd) ومقصوص 7، و7 بالظبط عادي', o.over === true && o.alt.length === 7 && b.over === true && !ok.over && ok.alt.length === 7); }
  { const e = cleanTwo({ pt: 1.2, px: 1, pm: 63, nc: 1, k: 5, age: 1200, dq: 1, alt: [2, 3] }), f = cleanTwo({ pt: null, px: 0, pm: 0, nc: 12, k: 6, age: 0 });   // شكل twoOf بالظبط (js/eye/tell.js في e/alike@746d420)
    check('iface v5: two بتاع tell.js بيتقرا زي ما هو (dq رقم 1، age 1200، alt خانات)، وpt null = data وnc 12 بيتقص 9 = crowd', e.pt === 1.2 && e.px === 1 && e.pm === 63 && e.nc === 1 && e.age === 1200 && e.dq === true && e.alt.join() === '2,3' && cleanTwo({ dq: true }).dq === false && f.pt === null && f.nc === 9 && judge({ ...f, hd: 1, dist: 3 }, 'M', []).why === 'data' && judge({ ...f, pt: 0, px: 2, pm: 90, hd: 1, dist: 3 }, 'M', []).why === 'crowd'); }
  { const { heardOk } = await import('../js/rules/guest.js'), pl = [{ id: 'host', name: 'x', hp: 100, kills: 0, deaths: 0, alive: true, team: 0 }];
    const ok = heardOk({ t: 'start', wait: 4000, len: 180, goal: 10, players: pl }), inf = [['start len 1e308', { t: 'start', wait: 4000, len: 1e308, goal: 10, players: pl }], ['sync len 1e308', { t: 'sync', phase: 'play', len: 1e308, players: pl }], ['sync wait 1e308', { t: 'sync', phase: 'play', wait: 1e308, players: pl }], ['smoke ms 1e308', { t: 'smoke', id: 'host', ms: 1e308 }], ['flash ms', { t: 'flash', id: 'host', power: 1, ms: 1e308 }], ['kill wait', { t: 'kill', from: 'a', to: 'b', kills: 1, wait: 1e308 }], ['spawn shield', { t: 'spawn', id: 'host', shield: 1e308 }], ['لاعب shield', { t: 'lobby', players: [{ ...pl[0], shield: 1e308 }] }], ['streak ms', { t: 'streak', id: 'host', kind: 'raid', ms: 1e308 }], ['open ms', { t: 'open', id: 'a1', by: 'host', on: true, ms: 1e308 }]].filter(([, m]) => heardOk(m)).map(([n]) => n);
    const big = [['hp كبير', { t: 'hp', id: 'host', hp: 2 ** 40 }], ['goal كبير', { t: 'start', wait: 4000, len: 180, goal: 1e12, players: pl }], ['seen n كبير', { t: 'seen', id: 'host', n: 1.7e12 }], ['nope k 9e8', { t: 'nope', k: 9e8, why: 'rec' }], ['لاعب kills كبير', { t: 'lobby', players: [{ ...pl[0], kills: 3e9 }] }]].filter(([, m]) => !heardOk(m)).map(([n]) => n);
    check('حدود بالاسم (fuzz 3000/7: start len 1e308 = Infinity عند الشاشة): len ثواني ≤ ساعة، wait/ms/shield مللي ≤ ساعة', ok && !inf.length, inf);
    check('ومفيش حد عام: حقل مالوش سقف معروف (hp، goal، n، k، kills) بيعدّي أي رقم محدود', !big.length, big); }
  const ks = []; check('dupK: نفس k مرتين = تكرار، وk فاضي مش بيتعدّ', !dupK(ks, 1) && dupK(ks, 1) && !dupK(ks, 2) && !dupK(ks, null) && !dupK(ks, null));
  check('recLine: أرقام وخانات بس', recLine({ t: 1.2, k: 3, by: 0, tg: 1, lk: 'see', v: 'twin', x: 2, s: [-8, 270, 3, 2, 90, 1, 0], alt: [2], r: [[1, 0, 90, 3.1, 1, 0, -20]] }) === '1.2 k3 0>1 see twin/2 [-8,270,3,2,90,1,0] alt[2] (1,0,90,3.1,1,0,-20)');
  const sl = { 1: 'A', 2: 'B' }, v = cleanView({ a: 2, l: [[1, 4.44, 361, 3.33, 50], [2, 'x', 1, 2], [9, 1, 1, 1], [1, 2, 3, 4], [2, -5, null, 61]] }, s => sl[s] || null);
  check('cleanView: السطر السليم بس', v.a === 'B' && v.rows.size === 1 && v.rows.get('A').el === 4.4 && v.rows.get('A').az === null && v.rows.get('A').d === 3.3, [...v.rows]);
  check('cleanView: أكتر من 7 سطور = مرفوضة كلها', cleanView({ l: Array(8).fill([1, 1, 1, 1]) }, () => 'A') === null);
  const H = [{ t: 1000 }, { t: 1200 }, { t: 1400 }]; check('near: أقرب واحدة في النافذة، وبرّه = late', near(H, 1250).v.t === 1200 && near(H, 2000).late && !near(H, 2000).v && !near([], 0).late);
  check('SEE.accept مقفول في الكود (وضع التسجيل)، والانتظار 600', SEE.accept === false && SEE.wait === 600);
  check('cleanLock: two.age بيتاخد لـsee/mem بس، وplace/look/track = 0 زي النهارده', cleanLock({ lock: 'place', two: { age: 1500 } }, false, true).age === 0 && cleanLock({ two: { age: 900 } }, false, true).age === 0 && cleanLock({ lock: 'see', two: { age: 900 } }, false, true).age === 900 && cleanLock({ lock: 'look', two: { age: 900 } }, true, true).age === 0);
}

// ---- 4) الحَكَم بـnet7 على Room حقيقي: Z بيضرب M، وN جنبه ----
EYE2.two = true; reg.clear(); fix(9); T = 1.8e12;
const ev = { h: [], z: [], m: [], n: [] }, H = new N.Room(e => ev.h.push(e)), code = await H.host('حكم'); const Z = new N.Room(e => ev.z.push(e)), M = new N.Room(e => ev.m.push(e)), Nn = new N.Room(e => ev.n.push(e));
await Z.join(code, 'ضارب'); await M.join(code, 'مضروب'); await Nn.join(code, 'جنبه'); await until(() => [Z, M, Nn].every(r => r.list?.length === 4));
const slot = id => H.players[id].slot, P = id => H.players[id];
const PAL = { v: 1, dev: 5, all: [[.1, .2, .3, .5]], up: [], low: [], rgb: [[10, 20, 30, .5]], n: 900, k: 6 };
// ألوان الضيف في اللوبي (في المكان الخاص بس)
H.send({ t: 'place', place: 'private' }); await until(() => H.where() === 'private' && [Z, M, Nn].every(r => r.place === 'private'), 5000);
Z.guest(0, { ...PAL, tx: { v: 1, a: [1, 2, 3, 4], c: [null] } }); M.guest(1, { ...PAL, tx: [[1, 2]] }); M.guest(2, { v: 2 }); Nn.guest(9, PAL); await until(() => Object.keys(Nn.guests || {}).length === 2);   // tx بشكل tex.js (validTex)
check('ضيف: ألوان Z وM وصلت للكل، وtx السليم فضل والغلط اتشال، والـpal الغلط وg برّه المدى اترفضوا', Nn.guests[Z.id]?.[0]?.tx?.a?.length === 4 && Nn.guests[M.id]?.[1] && !('tx' in Nn.guests[M.id][1]) && !Nn.guests[M.id][2] && !Object.hasOwn(Nn.guests, Nn.id), Nn.guests);
{ const late = new N.Room(() => { }); await late.join(code, 'متأخر'); await until(() => Object.keys(late.guests || {}).length === 2); check('ضيف: اللي دخل بعدها خد الألوان مع البصمات', late.guests[Z.id]?.[0] && late.guests[M.id]?.[1]); late.send({ t: 'bye' }); late.close(); check('ضيف: الخروج للرئيسية (close) بيمسحها', !Object.keys(late.guests).length); await until(() => Object.keys(H.players).length === 4); }
{ const n0 = Object.keys(Nn.guests[Z.id] || {}).length; Nn.apply?.({ t: 'guest', by: Z.id, g: 3, pal: { v: 2 } }); check('ضيف: القارئ بيرفض pal مش validPal حتى لو جاي من الحَكَم', !Nn.guests[Z.id]?.[3] && Object.keys(Nn.guests[Z.id] || {}).length === n0); }
{ for (const by of ['__proto__', 'constructor', 'toString', 'مش موجود']) Nn.apply({ t: 'guest', by, g: 0, pal: PAL }); check('ضيف: حَكَم خبيث بـby = __proto__ أو constructor مابيلوّثش (by لازم لاعب، ومن غير prototype)', ({}).hasOwnProperty('0') === false && Object.prototype[0] === undefined && !Object.hasOwn(Nn.guests, 'constructor') && !Object.hasOwn(Nn.guests, 'مش موجود') && Object.getPrototypeOf(Nn.guests) === null); }
// ألوان حقيقية (مراجعة Fable على 6fe2d3c، بند 1): dev من who.js نفسه (floor(random × 2^30)) ومن طرف لطرف: بصمة وضيف بـRoom الحقيقي. الاختبارات اللي قبل كده كانت dev: 5
{ const { DEV } = await import('../js/eye/who.js'), real = dev => ({ v: 1, dev, all: [[52.113, -3.402, 11.871, .412], [18.06, 2.5, -7.25, .331], [80.5, 0, 1.2, .257]], up: [[52.1, -3.4, 11.9, .6], [18.1, 2.5, -7.3, .4]], low: [[80.5, 0, 1.2, 1]], rgb: [[131, 120, 101, .412], [40, 44, 52, .331], [205, 203, 199, .257]], n: 1843, k: 5 });
  for (const dev of [DEV, 2 ** 30 - 1]) {
    Nn.send({ t: 'sig', target: M.id, sig: { up: Array(46).fill(.1), mid: Array(46).fill(.2), low: null, pal: real(dev) } }); await until(() => Z.book?.[M.id]?.[Nn.id], 5000);
    check(`ألوان حقيقية (dev ${dev}): البصمة وصلت الحَكَم وZ ومعاها pal`, !!H.players[M.id].sigs[Nn.id]?.pal && Z.book[M.id][Nn.id].pal?.dev === dev, Z.book[M.id][Nn.id]?.pal?.dev);
    delete H.players[M.id].sigs[Nn.id]; delete Z.book[M.id][Nn.id];
    const w = H.onGuest(P(M.id), { t: 'guest', g: 3, pal: { ...real(dev), all: [[30, 40, -20, .5], [60, -30, 10, .5]], rgb: [[20, 90, 200, 1]] } }); check(`ألوان حقيقية (dev ${dev}): ضيف بيتقبل`, w === undefined, w); H.onGuest(P(M.id), { t: 'guest', g: 3, pal: null });
  }
  // بند 2: الأوزان (العنصر الرابع) من 0 لـ1 ومجموع كل قايمة ≤ 1.05. ×50 أو سالب = shape
  const W = (f, k = 'all') => ({ ...PAL, [k]: f(PAL[k]) });
  const bad = [W(a => a.map(c => [c[0], c[1], c[2], c[3] * 50])), W(a => a.map(c => [c[0], c[1], c[2], -c[3]])), W(a => [...a, [.9, .9, .9, .7]]), W(a => a.map(c => [c[0], c[1], c[2], 2]), 'rgb')].map(pal => H.onGuest(P(M.id), { t: 'guest', g: 3, pal }));
  check('الأوزان: ×50 وسالب ومجموع 1.2 ووزن rgb = 2 = shape (مش ضيف تقيل بيخلّي كل ضربة pend)', bad.every(w => w === 'shape'), bad);
  Nn.send({ t: 'sig', target: M.id, sig: { up: Array(46).fill(.1), mid: Array(46).fill(.2), low: null, pal: W(a => a.map(c => [c[0], c[1], c[2], c[3] * 50])) } }); await until(() => Z.book?.[M.id]?.[Nn.id], 5000);
  check('الأوزان: بصمة بوزن ×50 بتوصل من غير pal', !!Z.book[M.id][Nn.id] && !Z.book[M.id][Nn.id].pal); delete H.players[M.id].sigs[Nn.id]; delete Z.book[M.id][Nn.id];
  // بند 3: الحَكَم بيقيس الشبه بسماح أوسع من تفسير العين للضيف (PAL.tol × WHO.wide) بـ×1.5: نسخة مزحزحة 0.081 لـ0.12 مابتعدّيش
  const LP = { v: 1, dev: 7, all: [[.30, .10, .20, .55], [-.20, .25, -.10, .45]], up: [], low: [], rgb: [[100, 100, 100, .55], [100, 100, 100, .45]], n: 2000, k: 6 };
  P(M.id).sigs[Z.id] = { pal: LP }; const sh = [.081, .09, .1, .12].map(d => H.onGuest(P(Nn.id), { t: 'guest', g: 3, pal: { ...LP, dev: 9, all: LP.all.map(c => [c[0] + d, c[1], c[2], c[3]]) } })); delete P(M.id).sigs[Z.id];
  check('السماح: ضيف مزحزح 0.081 و0.09 و0.1 و0.12 عن لاعب متصوّر = alike', sh.every(w => w === 'alike'), sh); for (const w of sh) if (w === undefined) H.onGuest(P(Nn.id), { t: 'guest', g: 3, pal: null });
  // بند 6: two مقفول عند القارئ = guest من الحَكَم (حتى لو خبيث) مابتملاش room.guests
  { const n0 = JSON.stringify(Nn.guests); EYE2.two = false; Nn.apply({ t: 'guest', by: Z.id, g: 3, pal: PAL }); EYE2.two = true; check('two مقفول: رسالة guest من الحَكَم مابتملاش room.guests (eye.netGuests مايبقاش حي)', JSON.stringify(Nn.guests) === n0); }
}
// ضد الغش في ألوان الضيف عند الحَكَم: العام، 2 لكل لاعب، 4 في الغرفة، by مش لاعب، الحجم والمفاتيح، وشبه لاعب متصوّر
{ const G = (id, g, pal = PAL) => H.onGuest(P(id), { t: 'guest', g, pal }), cnt = () => Object.values(H.players).reduce((s, q) => s + Object.keys(q.guests || {}).length, 0);
  H.placePick = 'public'; check('ضيف: في المكان العام بيترفض (pub)، والمسح مسموح', G(Nn.id, 0) === 'pub' && !P(Nn.id).guests?.[0]); H.placePick = 'private';
  check('ضيف: لاعب بيضيف 2 بالكتير (mine)، وتغيير واحد موجود مسموح', G(Z.id, 1) === undefined && G(Z.id, 2) === 'mine' && G(Z.id, 0) === undefined && Object.keys(P(Z.id).guests).length === 2);
  check('ضيف: الغرفة 4 بالكتير (room)', G(Nn.id, 0) === undefined && cnt() === 4 && G(M.id, 3) === 'room' && cnt() === 4, cnt());
  check('ضيف: by مش لاعب في الغرفة بيترفض (by)', H.onGuest({ id: 'غريب', guests: {} }, { t: 'guest', g: 0, pal: PAL }) === 'by');
  { const bad = [1e306, -1e306, NaN, '5'].map(x => G(Nn.id, 0, { ...PAL, all: [[x, .2, .3, .5]] })), bad2 = [1e306, '5'].map(x => G(Nn.id, 0, { ...PAL, n: x }));
    check('ضيف: أرقام برّه المدى (1e306 و-1e306) أو NaN أو "5" = shape (مش Infinity → null)', [...bad, ...bad2].every(w => w === 'shape'), [...bad, ...bad2]); }
  check('ضيف: g برّه 0..3 أو pal غلط = shape، ومسح حاجة مش موجودة = none', G(Nn.id, 7) === 'shape' && G(Nn.id, 1, { v: 2 }) === 'shape' && H.onGuest(P(Nn.id), { t: 'guest', g: 3, pal: null }) === 'none');
  const big = { ...PAL, junk: 'x'.repeat(5000), all: [[.1234567, .2, .3, .5]] }; G(Nn.id, 0, big); await until(() => Nn.guests[Nn.id]?.[0]?.all?.[0]?.[0] === .123);
  check('ضيف: المفاتيح الزيادة بتتشال والأرقام مقرّبة 3 علامات', !('junk' in Nn.guests[Nn.id][0]) && Nn.guests[Nn.id][0].all[0][0] === .123, Nn.guests[Nn.id]?.[0]);
  const s0 = N.GUEST.size; N.GUEST.size = 60; check('ضيف: أكبر من GUEST.size بعد التنضيف بيترفض (shape)', G(Nn.id, 0) === 'shape'); N.GUEST.size = s0;
  const LOOK = { v: 1, dev: 5, all: [[60, 10, 10, .4], [20, 0, 0, .3]], up: [], low: [], rgb: [[200, 30, 30, .7]], n: 900, k: 6 };
  P(M.id).sigs[Z.id] = { pal: LOOK }; check('ضيف: ألوان شبه لاعب متصوّر بتترفض (alike)، حتى لو الأوزان مجموعها أقل من 1', H.onGuest(P(Nn.id), { t: 'guest', g: 0, pal: { ...LOOK, all: [[60.02, 10, 10, .2]] } }) === 'alike'); delete P(M.id).sigs[Z.id];
  H.onGuest(P(Z.id), { t: 'guest', g: 1, pal: null }); await until(() => !Nn.guests[Z.id]?.[1]); check('ضيف: المسح وصل للكل وفضّى مكان', !Nn.guests[Z.id]?.[1] && cnt() === 3 && G(Nn.id, 1, LOOK) === undefined, cnt());
  await until(() => Nn.guests[Nn.id]?.[1]); P(M.id).sigs[Z.id] = { pal: LOOK };   // البصمة اتاخدت بعد الضيف: بيتمسح أول الماتش
}
// حد المعدّل: العميل بيبعت واحدة في الثانية (آخر قيمة لكل g)، والحَكَم بيقبل 2/ث بالكتير
{ await sleep(1100); const sent = () => (Nn.up.log || []).filter(m => m?.t === 'guest').length, s0 = sent();
  Nn.guest(2, PAL); Nn.guest(3, PAL); Nn.guest(2, null); const s1 = sent() - s0; await until(() => sent() - s0 >= 2, 4000); const s2 = sent() - s0;   // الأولى بتطلع على طول (raw → up.send متزامن)، والباقي بطابور
  await until(() => sent() - s0 >= 3, 3000); const last = Nn.up.log.filter(m => m?.t === 'guest').slice(-3); check('ضيف: العميل 1/ث: 3 نداءات = واحدة على طول وكل واحدة بعدها بثانية، وg=2 بآخر قيمة (null)', s1 === 1 && s2 === 2 && last.map(m => m.g).join() === '2,3,2' && last[2].pal === null, [s1, s2, last.map(m => m.g)]); Nn.guest(3, null); await until(() => sent() - s0 >= 4, 3000);
  T += 1100; const o = H.onGuest; let n = 0; H.onGuest = () => { n++; }; for (let i = 0; i < 6; i++) H.handle(Nn.id, { t: 'guest', g: 3, pal: null }); H.onGuest = o; check('ضيف: الحَكَم بيقبل 2/ث بالكتير (6 ورا بعض)', n === 2, n); }
// لاعب بيسجّل ألوانه هو كضيف قبل ما حد يصوّره: بيتقبل، وأول ما بصمة بألوانه توصل الحَكَم بيمسحه عند الكل على طول
{ await until(() => !Nn.gt && !Nn.gq?.size, 5000); const before = Object.keys(P(M.id).guests || {}).length; const ME = { v: 1, dev: 5, all: [[30, 40, 50, .5]], up: [], low: [], rgb: [[90, 90, 90, .5]], n: 900, k: 6 };
  H.onGuest(P(M.id), { t: 'guest', g: 1, pal: null });   // مكان في الغرفة (4 بالكتير)
  const w = H.onGuest(P(M.id), { t: 'guest', g: 2, pal: ME }); await until(() => Nn.guests[M.id]?.[2]);
  Nn.send({ t: 'sig', target: M.id, sig: { up: Array(46).fill(.1), mid: Array(46).fill(.2), low: null, pal: { ...ME, all: [[30.01, 40, 50, .9]] } } }); await until(() => !Nn.guests[M.id]?.[2], 3000);
  check('ضيف قبل ما حد يتصوّر: اتقبل، وبصمة بنفس الألوان مسحته عند الحَكَم وعند الكل', w === undefined && !P(M.id).guests[2] && !Nn.guests[M.id]?.[2], w); delete P(M.id).sigs[Nn.id]; }
// main.js بيقرا room.guests (eye.netGuests ورا EYE2.alike): الكاتب الوحيد apply بعد onGuest عند الحَكَم. رسالة guest من عميل بـby مش بتاعه أو مش لاعب أو فوق الحدود = ولا عميل تاني بيتغيّر عنده حاجة
{ const full = () => Object.values(H.players).reduce((s, q) => s + Object.keys(q.guests || {}).length, 0) >= 4; for (const g of Object.keys(P(Nn.id).guests || {}).slice(1)) H.onGuest(P(Nn.id), { t: 'guest', g: +g, pal: null }); for (const q of [M, Z, Nn]) for (let g = 0; g < 4 && !full(); g++) H.onGuest(P(q.id), { t: 'guest', g, pal: PAL });   // الغرفة مليانة (4)، وNn عنده أقل من 2: اللي بيمنعه حد الغرفة مش حده هو
  const tot = () => Object.values(H.players).reduce((s, q) => s + Object.keys(q.guests || {}).length, 0), seen = r => Object.values(r.guests || {}).reduce((s, G) => s + Object.keys(G).length, 0);
  await until(() => [Z, M, Nn].every(r => seen(r) === tot()), 8000); const snap = () => JSON.stringify([Z, M, Nn].map(r => Object.entries(r.guests || {}).map(([b, G]) => [b, Object.keys(G).sort()]).sort())), s0 = snap(), h0 = JSON.stringify(Object.values(H.players).map(p => Object.keys(p.guests || {}).sort()));
  T += 3000; for (const m of [{ t: 'guest', by: Z.id, g: 3, pal: PAL }, { t: 'guest', by: 'غريب', g: 3, pal: PAL }, { t: 'guest', g: 3, pal: PAL }]) { Nn.raw(m); T += 1100; }
  const own = { ...PAL, all: [[70, 5, 5, .5]] }; Nn.raw({ t: 'guest', by: M.id, g: [0, 1, 2, 3].find(g => !Nn.guests[Nn.id]?.[g]), pal: own });   // خانة جديدة (تغيير خانة موجودة مسموح)
  Nn.send({ t: 'ready', on: true }); await until(() => [Z, M, Nn].every(r => r.list?.find(p => p.id === Nn.id)?.ready), 8000);   // علامة: ready بعد الرسايل دي على نفس الوصلة، والحَكَم بيبثّها للكل بعد أي guest. الغياب بيتأكد بعد ما وصلت للكل
  check('room.guests عند العملاء بيتغيّر من الحَكَم بس: by متزوّر أو غريب أو الغرفة مليانة = ولا عميل اتغيّر', full() && Object.keys(P(Nn.id).guests || {}).length < 2 && snap() === s0 && JSON.stringify(Object.values(H.players).map(p => Object.keys(p.guests || {}).sort())) === h0 && ![Z, M].some(r => JSON.stringify(r.guests).includes('70')), [s0, snap()]);
  check('والعميل اللي بعت مابيكتبش في room.guests بتاعه لوحده', !JSON.stringify(Nn.guests).includes('70')); }
H.send({ t: 'start' }); await until(() => [Z, M, Nn].every(r => r.phase === 'play')); T += 5000;
Z.send({ t: 'gun', w: 'kaser' }); await until(() => P(Z.id).gun === 'kaser');
{ await until(() => !Nn.guests[Nn.id]?.[1]); check('ضيف: أول الماتش، الضيف اللي بقى شبه لاعب اتصوّر بعده اتمسح عند الكل، والباقي فضل', !P(Nn.id).guests[1] && !Nn.guests[Nn.id]?.[1] && !!Nn.guests[Nn.id]?.[0] && !!Nn.guests[Z.id]?.[0], Nn.guests); }
check('عدّاد الضيوف للسجل (بند 5): خانة:أول الماتش/اتبعت لكل لاعب معاه ضيوف', /^(\d+:\d+\/\d+ ?)+$/.test(H.guestSum || '') && H.guestSum.includes(slot(Nn.id) + ':'), H.guestSum);
const nope = () => ev.z.filter(e => e.t === 'nope'), hpOn = id => ev.z.filter(e => e.t === 'hp' && e.id === id && e.from === Z.id), deny = () => P(Z.id).st.deny?.lock || 0;
let K = 0; const TW = (x = {}) => ({ pt: -8, px: 2, pm: 90, nc: 1, k: ++K, ...x });
// شكل main.js الكامل (main.js:197: عشرة مفاتيح ومعاهم last وads) + lock + two = 12 مفتاح (sane بيرمي فوق 16، بند 1)
const hit = (target, x = {}, lock = 'see') => (H.players[target] && Object.assign(H.players[target], { hp: 100, sh: 0, alive: true }), Z.send({ t: 'hit', target, w: 'kaser', zone: 'body', part: 'chest', n: 1, dist: 3, hd: 270, last: false, ads: true, ...lock && { lock }, two: TW(x) }));
const probe = (target, x = {}, lock = 'see') => Z.send({ t: 'probe', target, lock, dist: 3, hd: 270, two: TW(x) });
const step = async (ms = 210) => { T += ms; await sleep(15); };
const see = async (who, a, row, n) => { who.sight({ a, l: [{ id: Z.id, el: 0, az: 90, d: 3.1, ms: 40, ...row }] }); await step(); who.alive(); await until(() => P(who.id).vh?.length === n); };
// كذا موبايل بيبعتوا view في نفس اللحظة: [room, a, row أو l كاملة]
const views = async L => { const n = L.map(([r]) => P(r.id).vh?.length || 0); for (const [r, a, row] of L) r.sight({ a, l: Array.isArray(row) ? row : [{ id: Z.id, el: 0, az: 90, d: 3.1, ms: 40, ...row }] }); await step(); for (const [r] of L) r.alive(); await until(() => L.every(([r], i) => (P(r.id).vh?.length || 0) > n[i])); };
// ---- وضع التسجيل (SEE.accept = false، التسليم الأول) ----
{ const m = { t: 'hit', target: M.id, w: 'kaser', zone: 'body', part: 'chest', n: 1, dist: 3, hd: 270, last: false, ads: true, lock: 'place', two: TW() }; check('بند 1: ضربة بشكل main.js الكامل + two = 12 مفتاح (≤ 16)', Object.keys(m).length === 12, Object.keys(m).length); }
probe(M.id); await until(() => nope().length === 1); check('تسجيل: probe من غير شهادة = nope nosee، ومفيش ضرر ولا deny', nope()[0]?.why === 'nosee' && nope()[0].k === K && !hpOn(M.id).length && !P(Z.id).st.deny?.lock, nope()[0]);
await see(M, Z.id, {}, 1);
probe(M.id); await until(() => nope().length === 2); check('تسجيل: probe بشهادة سليمة = nope rec (كان هيتقبل)، ومفيش ضرر', nope()[1]?.why === 'rec' && !hpOn(M.id).length, nope()[1]);
hit(M.id, {}, 'place'); await until(() => hpOn(M.id).length === 1); check('تسجيل: ضربة place فيها two = الضرر زي النهارده، والحكم اتكتب', hpOn(M.id).length === 1 && H.twoLog.at(-1)?.lk === 'place' && H.twoLog.at(-1)?.v === 'ok', H.twoLog.at(-1));
await step(150); hit(M.id); await until(() => nope().length === 3); check('تسجيل: hit بقفل see = مابيغيّرش ضرر (nope rec + deny lock)', nope()[2]?.why === 'rec' && hpOn(M.id).length === 1 && deny() === 1, nope()[2]);
probe(M.id, { k: K }); await until(() => nope().length === 4); check('k مكرر في probe = dup (بند 6)', nope()[3]?.why === 'dup', nope()[3]);
const evMark = ev.z.length;   // الضربات الزيادة هنا بتتشال من ev.z في الآخر عشان عدّادات القبول تحت تفضل زي ما هي
{ await step(150); const kp = K + 1; probe(M.id); await until(() => nope().length === 5); const n0 = hpOn(M.id).length; await step(150); Z.send({ t: 'hit', target: M.id, w: 'kaser', zone: 'body', part: 'chest', n: 1, dist: 3, hd: 270, last: false, ads: true, lock: 'place', two: { pt: -8, px: 2, pm: 90, nc: 1, k: kp } }); await until(() => hpOn(M.id).length === n0 + 1);
  check('probe وبعدها ضربة place بنفس k: الضربة اتحسبت (التكرار بيرفض see/mem بس)، واتكتب +dup', hpOn(M.id).length === n0 + 1 && H.twoLog.at(-1)?.lk === 'place+dup', H.twoLog.at(-1)?.lk); }
// تسلسل ضربات عادية: two (حتى بـage كبير) مابيغيّرش الضرر ولا القبول قصاد نفس الضربة من غيره
{ const dmg = []; for (let i = 0; i < 6; i++) { await step(260); const n0 = hpOn(M.id).length, base = { t: 'hit', target: M.id, w: 'kaser', zone: i % 3 ? 'body' : 'head', part: i % 3 ? 'chest' : 'head', n: 1, dist: 2 + i, hd: 270, last: false, ads: true, lock: i % 2 ? 'place' : 'look' }; P(M.id).hp = 100; P(M.id).sh = 0; Z.send(i < 3 ? base : { ...base, two: { pt: -8, px: 2, pm: 90, nc: 1, k: 900 + i, age: 1400 } }); await until(() => hpOn(M.id).length === n0 + 1); dmg.push(hpOn(M.id).at(-1)?.dmg); }
  check('تسلسل: 3 ضربات من غير two و3 بـtwo (age 1400): كلهم اتحسبوا ونفس الضرر لنفس الشكل', dmg.length === 6 && dmg.every(Number.isFinite) && dmg[3] === dmg[0] && dmg[4] === dmg[1] && dmg[5] === dmg[2], dmg); }
for (let i = ev.z.length - 1; i >= evMark; i--) if (ev.z[i].t === 'hp' || ev.z[i].t === 'nope') ev.z.splice(i, 1);
{ const t = H.twoText(); check('«انسخ النتيجة»: سطر لكل حكم، أرقام وخانات بس', t.split('\n').length === H.twoLog.length + 1 && /^الحَكَم PROTO 7 rv\d+ تسجيل بس/.test(t) && !t.includes(M.id) && !t.includes('مضروب'), t.split('\n').slice(0, 3)); console.log(t.split('\n').slice(0, 4).join('\n')); }
check('مفيش eyes على السلك (برّه التسليم، بند 8)', ![Z, M, Nn].some(r => r.up.other.log.some(m => m.t === 'eyes' || m.t === 'pulse' && (m.m || []).some(x => x?.t === 'eyes'))));
// ---- القبول (SEE.accept = true): نفس القاعدة اللي بتتسجّل ----
SEE.accept = true;
await step(); await see(M, Z.id, {}, P(M.id).vh.length + 1);
hit(M.id); await until(() => hpOn(M.id).length === 2); check('قبول: see بشهادة سليمة اتحسبت على M', hpOn(M.id).length === 2);
await step(150); hit(M.id, { pt: 30 }); await until(() => nope().length === 5); check('قبول: الميل برّه جسمه = pitch', nope()[4]?.why === 'pitch');
await step(150); hit(M.id, { px: 1, pm: 20 }); await until(() => nope().length === 6); check('قبول: دليل بكسل ضعيف = px', nope()[5]?.why === 'px');
await step(150); Z.send({ t: 'hit', target: M.id, w: 'kaser', zone: 'body', part: 'chest', n: 1, dist: 3, hd: 270, lock: 'see' }); probe(M.id, { k: 9e8 + 1 }); await until(() => nope().some(n => n.k === 9e8 + 1), 8000); { const i = ev.z.findIndex(e => e.t === 'nope' && e.k === 9e8 + 1); if (i >= 0) ev.z.splice(i, 1); }   // علامة probe بعدها: الغياب بيتأكد بعد ما ردّها رجع
check('قبول: see من غير two = shape', nope().length === 6 && P(Z.id).st.deny?.shape >= 1, nope().length);
await step(); await views([[M, Z.id, {}], [Nn, Z.id, { az: 85, d: 3.2 }]]);
hit(M.id); await until(() => nope().length === 7); check('قبول: N كمان شايف Z بنفس الشكل = twin', nope()[6]?.why === 'twin' && hpOn(M.id).length === 2, nope()[6]);
await step(); await views([[M, Z.id, {}], [Nn, M.id, { d: 4.6 }]]);
hit(M.id); await until(() => nope().length === 8); check('قبول حدّين: N على 4.6م وبينشّن على M (وقع من الضيّق بس مش مخالف بوضوح) = twin', nope()[7]?.why === 'twin', nope()[7]);
await step(); await views([[M, Z.id, {}], [Nn, M.id, { d: 7 }]]);
hit(M.id); await until(() => hpOn(M.id).length === 3); check('قبول: N على 7م (نسبة > 2) = مخالف بوضوح = M', hpOn(M.id).length === 3);
await step(150); hit(M.id, { alt: [slot(Nn.id)] }); await until(() => hpOn(M.id).length === 4 || nope().length === 9); check('قبول alt: N شبيه وسطره مخالف بوضوح = M', hpOn(M.id).length === 4, nope().at(-1));
await step(500); await views([[M, Z.id, {}]]);
hit(M.id, { alt: [slot(Nn.id)] }); await until(() => nope().length === 9); check('قبول alt: N شبيه ومالوش سطر وقتها (ضهره) = twin (بند 3)', nope()[8]?.why === 'twin', nope()[8]);
// known: Z نفسه شايف N (متعرّف عليه) وبينشّن على M: N مش منافس
await step(); await views([[Z, M.id, [{ id: Nn.id, el: 0, az: 270, d: 3.3, ms: 30 }]], [M, Z.id, {}], [Nn, Z.id, { az: 85, d: 3.2 }]]);
hit(M.id); await until(() => hpOn(M.id).length === 5 || nope().length === 10); check('قبول known: N في view الضارب وa مش عليه = مش منافس = M (بند 2-ب)', hpOn(M.id).length === 5, nope().at(-1));
hit(Nn.id); await until(() => nope().length === 10); check('قبول known: ولو الضارب قال N = known', nope()[9]?.why === 'known', nope()[9]);
// الميت الواقف بيبعت view وبيبقى منافس
await step(); P(Nn.id).alive = false; await views([[M, Z.id, {}], [Nn, Z.id, { az: 85, d: 3.2 }], [Z, null, []]]); hit(M.id); await until(() => nope().length === 11); check('قبول: N ميت واقف بنفس الشكل = twin (الميت بيبعت view)', nope()[10]?.why === 'twin', nope()[10]); P(Nn.id).alive = true;
// الضربة المعلّقة
await step(700); await views([[M, Z.id, {}], [Z, null, []]]); await step(1200);   // بعيد عن سطر N الميت (أكتر من 450)
hit(M.id, { age: 1150 }); await until(() => hpOn(M.id).length === 6 || nope().length === 12); check('معلّقة (age 1150): الشهادة اللي كانت وقت الطلقة بتتحسب', hpOn(M.id).length === 6, nope().at(-1));
await step(400); hit(M.id, { age: 0 }); await until(() => nope().length === 12); check('ومن غير age بعدها بثانية ونص: late', nope()[11]?.why === 'late', nope()[11]);
hit(M.id, { age: 1700 }); probe(M.id, { k: 9e8 }); await until(() => nope().some(n => n.k === 9e8), 8000);   // علامة: probe بعدها على نفس الوصلة، ردّها بيوصل بعد أي رد على الضربة. الغياب بيتأكد بعد ما العلامة رجعت، مش بعد وقت
{ const i = ev.z.findIndex(e => e.t === 'nope' && e.k === 9e8); if (i >= 0) ev.z.splice(i, 1); } check('age فوق 1500: مرفوضة من الشكل', nope().length === 12, nope().length);
// mem
Z.send({ t: 'see', ids: [M.id] }); await until(() => P(Z.id).sees?.includes(M.id)); await step(300); hit(M.id, { pt: undefined, px: 0 }, 'mem'); await until(() => hpOn(M.id).length === 7); check('mem: Z شايف M في الخاص = اتحسبت', hpOn(M.id).length === 7);
await step(300); hit(M.id, { alt: [slot(Nn.id)] }, 'mem'); await until(() => nope().length === 13); check('mem وalt مش فاضية = twin (بند 4)', nope()[12]?.why === 'twin', nope()[12]);
const n4 = hpOn(M.id).length, nn4 = nope().length; await step(300); const kk = ++K; Z.send({ t: 'hit', target: M.id, w: 'kaser', zone: 'body', part: 'chest', n: 1, dist: 3, hd: 270, lock: 'mem', two: { k: kk, age: 200, nc: 1, pt: 0 } }); Z.send({ t: 'hit', target: M.id, w: 'kaser', zone: 'body', part: 'chest', n: 1, dist: 3, hd: 270, lock: 'mem', two: { k: kk, age: 200, nc: 1, pt: 0 } }); await until(() => nope().at(-1)?.why === 'dup' && hpOn(M.id).length > n4, 8000);   // الساعة T واقفة، والانتظار على وصول الاتنين مش على وقت حقيقي (وقع تحت حمل 39)
check('نفس الطلقة المعلّقة مرتين (نفس k): مرة واحدة، والتانية dup', hpOn(M.id).length === n4 + 1 && nope().at(-1)?.why === 'dup', hpOn(M.id).length - n4);
// حدود view
{ const before = P(Nn.id).vh.length; for (let i = 0; i < 30; i++) H.handle(Nn.id, { t: 'view', l: [[slot(Z.id), 0, 1, 3]] }); check('view: الحَكَم بيقبل 8/ث بالكتير', P(Nn.id).vh.length - before <= 8, P(Nn.id).vh.length - before); }
{ for (let i = 0; i < 6; i++) Nn.sight({ a: Z.id, l: [{ id: Z.id, el: 0, d: 3 }] }); const n0 = Nn.up.log.filter(m => m.t === 'view').length; for (let i = 0; i < 12; i++) { Nn.sight({ l: [{ id: Z.id, el: i, d: 3 }] }); T += 20; Nn.alive(); } const n1 = Nn.up.log.filter(m => m.t === 'view').length - n0; check('view على السلك من العميل: 5/ث بالكتير (12 نداء في 240ms = 2)', n1 <= 2, n1); }
{ const sz = Nn.up.log.filter(m => m.t === 'view').map(m => JSON.stringify(m).length); check('view أقل من 120 بايت بسطرين', Math.max(...sz) < 120, Math.max(...sz)); }
{ await step(300); const n0 = nope().length; hit(M.id, { alt: [1, 2, 3, 4, 5, 6, 7, 8, 9] }); await until(() => nope().length > n0); check('alt أطول من 7 على السلك = crowd (مش بيتقبل بعد ما يرمي الشبيهين)', nope().at(-1)?.why === 'crowd', nope().at(-1)); }
{ H.place = 'public'; await step(300); hit(M.id, {}, 'mem'); await until(() => nope().some(n => n.why === 'pub')); check('mem في مكان عام: pub', nope().at(-1)?.why === 'pub'); const n0 = nope().length; await step(300); hit(M.id); await until(() => nope().length > n0); check('see في مكان عام: pub', nope().at(-1)?.why === 'pub'); H.place = 'private'; }
SEE.accept = false;
const nlog = H.twoLog.length; H.end(); await until(() => [Z, M, Nn].every(r => r.phase === 'lobby')); check('end: ألوان الضيف والشهادة اتمسحت، والسجل فضل لـ«انسخ النتيجة» آخر الماتش', !Object.keys(Nn.guests).length && Object.values(H.players).every(p => !p.vh?.length && !Object.keys(p.guests || {}).length) && H.twoLog.length === nlog && nlog > 10, nlog);
check('مفيش رسالة اتشالت عند الضيوف (nope وguest شكلهم سليم)', [Z, M, Nn].every(r => !r.bad), [Z.bad, M.bad, Nn.bad]);
// سقف n بالاسم (PAL_N = 65536×4) في palOf (مسار 7) وpalSane (مسار 6 والقارئ): الحد بالظبط بيعدّي، وبعده بواحد أو كسر بيترفض. k عدد صحيح
{ const L = N.PAL_N, cases = [[65536, true], [L, true], [L + 1, false], [2000.5, false], [-1, false]], got7 = [], got6 = [];
  for (const [n, want] of cases) { Nn.apply({ t: 'guest', by: Z.id, g: 0, pal: { ...PAL, n } }); got7.push(!!Nn.guests[Z.id]?.[0] && Nn.guests[Z.id][0].n === n); delete Nn.guests[Z.id]?.[0];
    EYE2.two = false; const sig = { up: Array(46).fill(.1), mid: Array(46).fill(.2), low: null, pal: { ...PAL, n } }; Nn.apply({ t: 'sig', of: 'q', by: 'w', sig }); got6.push(JSON.stringify(Nn.book.q.w) === JSON.stringify(sig)); EYE2.two = true; }
  Nn.apply({ t: 'guest', by: Z.id, g: 0, pal: { ...PAL, k: 6.5 } }); const k7 = !Nn.guests[Z.id]?.[0];
  check(`سقف n بالاسم ${L} (65536×4): 65536 والحد بيعدّوا، ${L + 1} وكسر وسالب بيترفضوا، في palOf (7) وpalSane (6)، وk كسر بيترفض`, cases.every(([, w], i) => got7[i] === w && got6[i] === w) && k7, { got7, got6, k7 }); }
// هـ10 (ج-عين): الخامة tx بشكل tex.js texPal/validTex { v: 1, a: [4 أرقام], c: [صف أو null لكل لون من pal.all] } بتعدّي الحَكَم زي ما هي (مقرّبة)، والشكل الغلط بيتشال من غير ما يوقّع الألوان
{ const { validTex } = await import('../js/eye/tex.js'), tx = { v: 1, a: [.0312, .41, .05, .9], c: [[.02, .3, .1, 1.2]] };
  Nn.apply({ t: 'guest', by: Z.id, g: 1, pal: { ...PAL, tx } }); const got = Nn.guests[Z.id]?.[1];
  check('خامة tex.js بتعدّي الحَكَم (validTex بعدها)', !!got && validTex(got.tx, got) && got.tx.a[0] === .031, got?.tx);
  for (const [name, bad] of [['مصفوفة', [[1, 2, 3, 4]]], ['c أطول من الألوان', { v: 1, a: [0, 0, 0, 0], c: [null, null] }], ['رقم كبير', { v: 1, a: [0, 0, 0, 99], c: [null] }], ['v غلط', { v: 2, a: [0, 0, 0, 0], c: [null] }]]) {
    Nn.apply({ t: 'guest', by: Z.id, g: 2, pal: { ...PAL, tx: bad } }); const g = Nn.guests[Z.id]?.[2]; check('خامة شكلها غلط (' + name + ') بتتشال والألوان بتفضل', !!g && g.tx === undefined, g); } }
check('مفيش صورة على الشبكة: كل اللي طلع أرقام ونصوص قصيرة', [Z, M, Nn].every(r => r.up.log.every(m => !JSON.stringify(m).match(/data:|blob:|base64/))));
for (const r of [H, Z, M, Nn]) r.close(); EYE2.two = false; unfix();
console.log(bad ? `FAIL ${bad}` : 'كله تمام'); setTimeout(() => process.exit(bad ? 1 : 0), 300);
