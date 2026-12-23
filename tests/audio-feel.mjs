// اختبار «إحساس الصوت» (SHIP 3.6): اتجاه ومسافة صوت الخصم، ميزان الصوت (الإصابة فوق الباقي ومفيش clipping)، جدول الهزّة، sfx.ui، ورخص الملفات.
// node tests/audio-feel.mjs [url] [--mod=/js/audio.js] [--mix]    (--mix: قياس الميزان بس ويطبع أرقام، للمقارنة قبل وبعد على نسخة قديمة)
// صمت تام: كل القياسات بـOfflineAudioContext (مفيش سماعات)، وChromium بـ--mute-audio. WebKit فك وتشغيل أوفلاين بس.
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { open } from './lib.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), bad = [], ok = (v, m) => { if (!v) bad.push(m); };
const args = process.argv.slice(2), flag = k => args.find(a => a.startsWith('--' + k))?.split('=')[1] ?? (args.includes('--' + k) ? true : null);
const mod = flag('mod') || '/js/audio.js', mixOnly = !!flag('mix'), port = flag('port') || '8097';
let srv = null, url = args.find(a => /^https?:/.test(a))?.replace(/\/$/, '');
if (!url) {
  srv = spawn('python3', ['tools/serve.py', port], { cwd: root, stdio: 'ignore' }); url = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 40; i++) { try { if ((await fetch(url + '/tests/audio-blank.html')).ok) break; } catch { } await new Promise(r => setTimeout(r, 150)); }
}
const man = JSON.parse(readFileSync(join(root, 'assets/audio/manifest.json'), 'utf8'));

async function browserSide({ mod, mixOnly }) {
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, R = { errors: [] };
  let n = 0;
  const fresh = async (secs = 3, ids = ['kaser']) => {
    const ctx = new OAC(2, 44100 * secs, 44100), m = await import(mod + '?i=' + (++n)); m.useContext(ctx); await m.sfx.load(ids); return { ctx, m, s: m.sfx };
  };
  // أحداث على خط زمن: suspend/resume. الأوقات بالثانية، وكل حدث في ربع 128 عينة لوحده (بنزقّها لو اتصادمت)
  const run = async (ctx, ev) => {
    const used = new Set(), q = 128 / 44100;
    for (const [t0, fn] of [...ev].sort((a, b) => a[0] - b[0])) {
      let k = Math.max(1, Math.round(t0 / q)); while (used.has(k)) k++; used.add(k);
      ctx.suspend(k * q).then(() => { try { fn(); } catch (e) { R.errors.push(String(e && e.message || e)); } ctx.resume(); });
    }
    return ctx.startRendering();
  };
  // مرشّح RBJ عالي (للقياس في نطاق الحضور 1.2k وفوق)
  const hp = (x, fc, sr = 44100) => {
    const w = 2 * Math.PI * fc / sr, c = Math.cos(w), a = Math.sin(w) / (2 * .707), b0 = (1 + c) / 2, b1 = -(1 + c), b2 = b0, a0 = 1 + a, a1 = -2 * c, a2 = 1 - a, y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; y[i] = v; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; } return y;
  };
  const rms = (b, t0, t1, fc = 0) => {
    let s = 0, k = 0; for (let ch = 0; ch < 2; ch++) { let x = b.getChannelData(ch); if (fc) x = hp(x, fc); for (let i = Math.round(t0 * 44100); i < Math.min(x.length, Math.round(t1 * 44100)); i++) { s += x[i] * x[i]; k++; } }
    return Math.sqrt(s / Math.max(1, k));
  };
  const db = (a, b) => 20 * Math.log10(Math.max(a, 1e-9) / Math.max(b, 1e-9));
  const stats = b => { let pk = 0, hot = 0, clip = 0, nan = 0, N = 0; for (let ch = 0; ch < 2; ch++) { const x = b.getChannelData(ch); for (const v of x) { const a = Math.abs(v); if (a !== a) nan++; if (a > pk) pk = a; if (a > .9) hot++; if (a >= .999) clip++; N++; } } return { pk, hot: hot / N, clip, nan }; };

  // ---------- الميزان ----------
  // أسوأ تزامن واقعي: رشّة 19 طلقة (كل 70ms) + 4 طلقات خصوم + انفجار قريب + صندوق نادر بيتاخد، والإصابة في ثانية 1.0. مفيش موسيقى في اللعبة.
  const bed = (s, hitAt) => [
    [.15, () => s.loot.take('epic')],
    ...Array.from({ length: 19 }, (_, i) => [.30 + i * .07, () => s.gun('kaser')]),
    ...[.35, .62, .95, 1.2].map((t, i) => [t, () => s.gun('kaser', { own: false, dist: 5 + i * 2, pan: i % 2 ? .6 : -.6 })]),
    [.9, () => s.explosion(8, .3)], [hitAt + .02, () => s.whizz(.5)],
  ];
  const HIT = { head: s => s.head(), body: s => s.hit(), kill: s => s.killShot('kaser'), crack: s => s.crack() };
  R.mix = {};
  for (const [name, fn] of Object.entries(HIT)) {
    const A = await fresh(2.2), B = await fresh(2.2), H = await fresh(2.2);
    const bA = await run(A.ctx, [...bed(A.s, 1), [1, () => { A.s.duck ? A.s.duck(name) : 0; }]]);   // نفس الخلفية والـduck من غير صوت الإصابة
    const bB = await run(B.ctx, [...bed(B.s, 1), [1, () => fn(B.s)]]);
    const bH = await run(H.ctx, [[1, () => fn(H.s)]]);
    const w0 = 1.05, w1 = 1.13;   // أول 80ms من صوت الإصابة (بتبدأ بعد 45ms من النداء)
    R.mix[name] = { full: db(rms(bB, w0, w1), rms(bA, w0, w1)), pres: db(rms(bB, w0, w1, 1200), rms(bA, w0, w1, 1200)), hitAlone: rms(bH, w0, w1), bedRms: rms(bA, w0, w1), errs: R.errors.length };
  }
  { const W = await fresh(3);    // أسوأ تزامن كله مع بعض + إصابة + قتل + هزّة فلاش
    const ev = [...bed(W.s, 1), [1, () => W.s.head()], [1.1, () => W.s.killShot('kaser')], [1.15, () => W.s.hurt(-.5)], [1.3, () => W.s.flashbang()], [1.4, () => W.s.crack()], [1.6, () => W.s.dead()]];
    R.worst = stats(await run(W.ctx, ev)); }
  if (mixOnly) return R;

  // ---------- الاتجاه والمسافة ----------
  const side = async (o, secs = 1.5) => { const f = await fresh(secs); f.s.gun('kaser', { own: false, ...o }); const b = await f.ctx.startRendering(); const l = rms({ getChannelData: () => b.getChannelData(0), }, 0, secs), r = rms({ getChannelData: () => b.getChannelData(1) }, 0, secs); return { l, r, tot: rms(b, 0, secs) }; };
  const fm = await import(mod + '?i=sp'); R.hasSpatial = typeof fm.spatial === 'function';
  if (R.hasSpatial) {
    R.sp = {}; for (const [k, a] of Object.entries({ ahead: -Math.PI / 2, right: 0, left: Math.PI, behind: Math.PI / 2 })) R.sp[k] = fm.spatial(a, 6);
    R.sp.none = fm.spatial(null, null); R.sp.near = fm.spatial(0, 3); R.sp.far = fm.spatial(0, 12);
  }
  R.dir = {};
  for (const [k, a] of Object.entries({ right: 0, left: Math.PI, ahead: -Math.PI / 2, behind: Math.PI / 2, front45: -Math.PI / 4, right45: Math.PI / 4 })) R.dir[k] = await side({ ang: a, dist: 6 });
  R.dist = { d3: await side({ ang: -Math.PI / 2, dist: 3 }), d12: await side({ ang: -Math.PI / 2, dist: 12 }) };
  // الحدّة: ورا أنعم من قدّام (بقيس الحدّة من الخرج)
  { const sharp = async o => { const f = await fresh(1.5); f.s.gun('kaser', { own: false, ...o }); const b = await f.ctx.startRendering(); return rms(b, 0, 1.5, 3000) / Math.max(1e-9, rms(b, 0, 1.5)); };
    R.sharp = { front: await sharp({ ang: -Math.PI / 2, dist: 6 }), behind: await sharp({ ang: Math.PI / 2, dist: 6 }) }; }
  // ذاكرة المدى: sfx.range(id, d) بتأثّر على طلقة من غير dist
  if (typeof (await import(mod + '?i=sp')).sfx.range === 'function') {
    const s1 = await fresh(1.5), s2 = await fresh(1.5); s1.s.range('x1', 3); s2.s.range('x1', 20);
    s1.s.gun('kaser', { own: false, who: 'x1', ang: -Math.PI / 2 }); s2.s.gun('kaser', { own: false, who: 'x1', ang: -Math.PI / 2 });
    R.range = { near: rms(await s1.ctx.startRendering(), 0, 1.5), far: rms(await s2.ctx.startRendering(), 0, 1.5) };
  }
  if (typeof (await import(mod + '?i=sp')).sfx.range === 'function') {
    const rr = async (fn) => { const f = await fresh(1.5); fn(f.s); f.s.gun('kaser', { own: false, who: 'x1', ang: -Math.PI / 2 }); return rms(await f.ctx.startRendering(), 0, 1.5); };
    const base = await rr(() => { }), far = await rr(s => s.range('x1', 40)), cleared = await rr(s => { s.range('x1', 40); s.rangeClear?.('x1'); }), all = await rr(s => { s.range('x1', 40); s.rangeClear?.(); });
    R.rangeClear = { base, far, cleared, all, has: typeof (await import(mod + '?i=sp')).sfx.rangeClear === 'function' };
  }
  // ---------- sfx.ui ----------
  R.ui = {};
  for (const k of ['tap', 'back', 'ready', 'error', 'countdown', 'go']) {
    const f = await fresh(1.2); try { f.s.ui(k); f.s.ui(k); } catch (e) { R.errors.push('ui ' + k + ': ' + e.message); } const b = await f.ctx.startRendering(); R.ui[k] = { ...stats(b), rms: rms(b, 0, 1.2) };
  }
  { const f = await fresh(1); R.uiBad = [f.s.ui('nope'), f.s.ui(undefined), f.s.ui(null), f.s.ui('__proto__'), f.s.ui('constructor')]; await f.ctx.startRendering(); }
  { const m0 = await import(mod + '?i=pre'); try { m0.sfx.ui('tap'); m0.sfx.ui('go'); R.uiPre = true; } catch (e) { R.uiPre = String(e.message); } }
  // ---------- الهزّة ----------
  { const m = await import(mod + '?i=hz'), calls = []; const real = navigator.vibrate; navigator.vibrate = p => { calls.push([performance.now(), p]); return true; };
    try {
      R.hz = { has: typeof m.haptic === 'function', table: m.HAPTIC ? JSON.parse(JSON.stringify(m.HAPTIC)) : null };
      if (R.hz.has) {
        const ret = {}; for (const k of ['shot', 'hit', 'limb', 'head', 'shield', 'broke', 'kill', 'hurt', 'hurtShield', 'dead', 'dry', 'empty', 'whizz', 'respawn', 'heal', 'blast']) { m.haptic._reset?.(); ret[k] = JSON.stringify(m.haptic(k, 'kaser')); }
        R.hz.ret = ret; R.hz.nope = [m.haptic('nope'), m.haptic(undefined), m.haptic('__proto__')];
        // رشّة: 3 ثواني كل 16ms من كل الأنواع (60 طلقة/ث)، أقصى ما يتعدّ في أي ثانية
        m.haptic._reset?.(); calls.length = 0; const kinds = ['shot', 'hit', 'head', 'hurt', 'kill', 'shot', 'limb', 'broke'], t0 = performance.now(); let i = 0;
        while (performance.now() - t0 < 2600) { m.haptic(kinds[i++ % kinds.length], 'kaser'); await new Promise(r => setTimeout(r, 8)); }
        let worst = 0; for (const [t] of calls) worst = Math.max(worst, calls.filter(([u]) => u >= t && u < t + 1000).length);
        R.hz.perSec = worst; R.hz.n = calls.length;
        // طلقة وإصابة في نفس اللحظة (shoot بتنده الاتنين متزامن): الإصابة لازم توصل، وهزّة الطلقة اللي قبلها تتبدّل
        R.hz.confirm = {}; for (const k of ['hit', 'limb', 'head', 'shield', 'broke']) { m.haptic._reset?.(); calls.length = 0; m.haptic('shot', 'kaser'); m.haptic(k); R.hz.confirm[k] = [JSON.stringify(m.HAPTIC[k]), calls.length ? JSON.stringify(calls.at(-1)[1]) : null]; }
        // سقف 10/ث: بعد رشّة طلقات وإصابات، kill وhurt وdead لسه بيوصلوا (محجوز لهم)
        m.haptic._reset?.(); calls.length = 0; { const t1 = performance.now(); let j = 0; while (performance.now() - t1 < 800) { m.haptic('shot', 'dabbour'); m.haptic(j++ % 2 ? 'hit' : 'head'); await new Promise(r => setTimeout(r, 4)); } }
        R.hz.reserve = ['kill', 'hurt', 'dead'].map(k => m.haptic(k) !== false); { let w = 0; for (const [t] of calls) w = Math.max(w, calls.filter(([u]) => u >= t && u < t + 1000).length); R.hz.reserveMax = w; }
        // قفل الاهتزاز
        document.body.dataset.buzz = '0'; calls.length = 0; m.haptic._reset?.(); m.haptic('kill'); m.haptic('hurt'); R.hz.lockedCalls = calls.length; delete document.body.dataset.buzz;
        // كل سلاح ليه نمط، وأنماط الأسلحة مش كلها واحد
        R.hz.perWeapon = {}; for (const id of ['kaser', 'dabbour', 'hoga', 'saqr', 'gabbar', 'ladgha', 'sahm', 'zelzal']) { m.haptic._reset?.(); R.hz.perWeapon[id] = JSON.stringify(m.haptic('shot', id)); }
      }
    } finally { navigator.vibrate = real; } }
  return R;
}

for (const kind of mixOnly ? ['chromium'] : ['chromium', 'webkit']) {
  const { b, c } = await open(kind), p = await c.newPage(); p.setDefaultTimeout(180000); p.on('pageerror', e => bad.push(`${kind} page: ${e.message}`));
  let R; try { await p.goto(url + '/tests/audio-blank.html'); R = await p.evaluate(browserSide, { mod, mixOnly }); } catch (e) { bad.push(`${kind}: ${e.message.split('\n')[0]}`); } finally { await b.close(); }
  if (!R) continue;
  const f2 = v => typeof v === 'number' ? +v.toFixed(2) : v;
  console.log(`\n== ${kind} ==`); if (flag('v')) console.log(JSON.stringify(R.mix)); console.log('ميزان (dB فوق الخلفية: كامل | حضور>1.2k):', Object.entries(R.mix).map(([k, v]) => `${k} ${f2(v.full)}|${f2(v.pres)}`).join('  '), '| أسوأ تزامن:', JSON.stringify(R.worst, (k, v) => typeof v === 'number' ? +v.toFixed(4) : v));
  ok(!R.errors.length, `${kind}: errors: ${R.errors.slice(0, 4).join(' | ')}`);
  for (const [k, v] of Object.entries(R.mix)) { ok(v.pres >= 6, `${kind}: إصابة ${k} فوق الخلفية بـ${f2(v.pres)}dB في نطاق الحضور (المطلوب 6)`); ok(v.full >= 3, `${kind}: إصابة ${k} فوق الخلفية بـ${f2(v.full)}dB كامل (المطلوب 3)`); }
  ok(R.worst.pk <= .98 && !R.worst.nan && R.worst.clip === 0, `${kind}: أسوأ تزامن: قمة ${R.worst.pk.toFixed(3)} قصّ ${R.worst.clip} NaN ${R.worst.nan}`);
  ok(R.worst.hot < .02, `${kind}: أسوأ تزامن: ${(R.worst.hot * 100).toFixed(2)}% من العينات فوق 0.9 (الحد 2%)`);
  if (mixOnly) continue;
  const d = R.dir, dB = (a, b) => 20 * Math.log10(Math.max(a, 1e-9) / Math.max(b, 1e-9));
  console.log('اتجاه (l/r RMS):', Object.entries(d).map(([k, v]) => `${k} ${v.l.toFixed(4)}/${v.r.toFixed(4)}`).join('  '), '| مسافة 3م/12م:', R.dist.d3.tot.toFixed(4), R.dist.d12.tot.toFixed(4), '| حدّة قدام/ورا:', R.sharp.front.toFixed(3), R.sharp.behind.toFixed(3), '| مدى:', JSON.stringify(R.range));
  ok(R.hasSpatial, `${kind}: مفيش spatial()`);
  ok(dB(d.right.r, d.right.l) >= 10, `${kind}: خصم على 90° يمين: يمين أعلى بـ${dB(d.right.r, d.right.l).toFixed(1)}dB (المطلوب 10)`);
  ok(dB(d.left.l, d.left.r) >= 10, `${kind}: خصم على 90° شمال: شمال أعلى بـ${dB(d.left.l, d.left.r).toFixed(1)}dB (المطلوب 10)`);
  ok(Math.abs(dB(d.ahead.l, d.ahead.r)) < 1.5, `${kind}: قدام بالظبط مش في النص (${dB(d.ahead.l, d.ahead.r).toFixed(1)}dB)`);
  ok(Math.abs(dB(d.behind.l, d.behind.r)) < 1.5, `${kind}: ورا بالظبط مش في النص (${dB(d.behind.l, d.behind.r).toFixed(1)}dB)`);
  ok(d.right45.r > d.right45.l && d.right45.r < d.right.r * 1.05 && dB(d.right45.r, d.right45.l) < dB(d.right.r, d.right.l), `${kind}: pan مش متصل مع الزاوية (45°: ${dB(d.right45.r, d.right45.l).toFixed(1)}dB، 90°: ${dB(d.right.r, d.right.l).toFixed(1)}dB)`);
  ok(R.sharp.behind < R.sharp.front * .88, `${kind}: اللي ورا مش أنعم من اللي قدام (حدّة ${R.sharp.behind.toFixed(3)} مقابل ${R.sharp.front.toFixed(3)})`);
  ok(dB(d.behind.tot, d.ahead.tot) < -1.5 && dB(d.behind.tot, d.ahead.tot) > -9, `${kind}: مستوى ورا قصاد قدام ${dB(d.behind.tot, d.ahead.tot).toFixed(1)}dB (المتوقع بين -1.5 و-9)`);
  ok(dB(R.dist.d12.tot, R.dist.d3.tot) <= -5, `${kind}: 12م أهدى من 3م بـ${(-dB(R.dist.d12.tot, R.dist.d3.tot)).toFixed(1)}dB بس (المطلوب 5)`);
  if (R.range) ok(dB(R.range.far, R.range.near) <= -4, `${kind}: sfx.range مابيأثّرش (${dB(R.range.far, R.range.near).toFixed(1)}dB)`); else ok(false, `${kind}: مفيش sfx.range`);
  for (const [k, v] of Object.entries(R.ui)) { ok(v.rms > .002 && v.pk <= .6 && !v.nan, `${kind}: ui.${k} صامت أو عالي (RMS ${v.rms.toFixed(4)} قمة ${v.pk.toFixed(3)})`); }
  ok(R.uiBad?.every(x => x === false), `${kind}: ui لنوع مجهول لازم يرجّع false: ${JSON.stringify(R.uiBad)}`); ok(R.uiPre === true, `${kind}: ui قبل unlock رمى: ${R.uiPre}`);
  { const rc = R.rangeClear, dB2 = (a, b) => 20 * Math.log10(a / b);
    ok(rc?.has, `${kind}: مفيش sfx.rangeClear`); if (rc) { ok(dB2(rc.far, rc.base) < -3, `${kind}: مدى 40م مابيأثّرش (${dB2(rc.far, rc.base).toFixed(1)}dB)`); ok(Math.abs(dB2(rc.cleared, rc.base)) < 2 && Math.abs(dB2(rc.all, rc.base)) < 2, `${kind}: rangeClear مابيمسحش المدى (مسح واحد ${dB2(rc.cleared, rc.base).toFixed(1)}dB، الكل ${dB2(rc.all, rc.base).toFixed(1)}dB عن الافتراضي)`); } }
  const h = R.hz; ok(h.has && h.table, `${kind}: مفيش haptic/HAPTIC`);
  if (h.has && h.table) {
    console.log('هزّة:', JSON.stringify(h.ret), '| أقصى نداءات في ثانية:', h.perSec, 'من', h.n, '| قفل:', h.lockedCalls, '| أسلحة:', JSON.stringify(h.perWeapon));
    ok(h.perSec <= 10 && h.n >= 8, `${kind}: هزّة: أقصى ${h.perSec} في الثانية (الحد 10) من ${h.n}`); ok(h.lockedCalls === 0, `${kind}: القفل مابيمنعش (${h.lockedCalls})`);
    for (const [k, [want, got]] of Object.entries(h.confirm || {})) ok(got === want, `${kind}: طلقة وإصابة ${k} في نفس اللحظة: وصل ${got} والمتوقع ${want}`);
    ok(h.reserve?.every(Boolean) && h.reserveMax <= 10, `${kind}: kill/hurt/dead بعد رشّة: ${JSON.stringify(h.reserve)} وأقصى ${h.reserveMax} في الثانية`);
    ok(h.nope.every(x => x === false), `${kind}: haptic لنوع مجهول: ${JSON.stringify(h.nope)}`);
    const kinds = ['hit', 'limb', 'head', 'shield', 'broke', 'kill', 'hurt', 'dead'], pats = kinds.map(k => h.ret[k]); ok(new Set(pats).size === kinds.length, `${kind}: أنماط مكرّرة بين الأحداث: ${pats}`);
    ok(new Set(Object.values(h.perWeapon)).size >= 6, `${kind}: أنماط الأسلحة قليلة التنوّع: ${JSON.stringify(h.perWeapon)}`);
    for (const [k, v] of Object.entries(h.ret)) ok(v !== 'false', `${kind}: haptic(${k}) رجّع false`);
    for (const [k, v] of Object.entries(h.table)) { const flat = JSON.stringify(v).match(/\d+/g).map(Number); ok(flat.every(x => x >= 4 && x <= 260), `${kind}: HAPTIC.${k} فيه مدة خارج 4..260ms`); }
  }
}
// رخص كل ملف: مصدر ورخصة تجارية معروفة وكل ملف في SOURCES.md
{ const ALLOW = new Set(['CC0', 'CC BY 3.0']), src = readFileSync(join(root, 'assets/audio/SOURCES.md'), 'utf8');
  for (const [f, v] of Object.entries(man.files)) { ok(ALLOW.has(v.license), `${f}: رخصة ${v.license} مش في المسموح`); ok(v.by, `${f}: مفيش صاحب`); ok(src.includes(f), `${f}: مش مذكور في SOURCES.md`); } }
if (srv) srv.kill();
if (bad.length) { console.log('\nفشل:'); for (const m of bad) console.log(' -', m); process.exit(1); }
console.log('\nكل اختبارات إحساس الصوت نجحت');
