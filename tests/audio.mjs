// اختبار الصوت: ملفات assets/audio بتتفك في Chromium وWebKit، واجهة sfx كاملة وماترميش error، القمم مش مكسّرة، الحجم في الميزانية.
// node tests/audio.mjs [url]     (من غير url بيشغّل python3 tools/serve.py على 8094 ويقفله بالـPID في الآخر)
// صمت تام: Chromium بـ--mute-audio (tests/lib.mjs)، وكل القياسات بـOfflineAudioContext (مفيش سماعات).
// WebKit مابنفتحش فيه AudioContext حقيقي أبدًا، فك وتشغيل أوفلاين بس.
import { readFileSync, statSync, readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { open } from './lib.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), bad = [], ok = (v, m) => { if (!v) bad.push(m); };
const man = JSON.parse(readFileSync(join(root, 'assets/audio/manifest.json'), 'utf8')), ids = Object.keys(man.weapons);
const rareIds = ids.filter(i => man.weapons[i].rare), nonRare = Object.keys(man.files).filter(f => !rareIds.some(i => f.startsWith(`weapons/${i}_`))).length;   // النادرين مش في التحميل الأول
const arg = process.argv[2];
let srv = null, url = arg && arg.replace(/\/$/, '');
if (!url) {
  srv = spawn('python3', ['tools/serve.py', '8094'], { cwd: root, stdio: 'ignore' }); url = 'http://127.0.0.1:8094';
  for (let i = 0; i < 40; i++) { try { if ((await fetch(url + '/tests/audio-blank.html')).ok) break; } catch { } await new Promise(r => setTimeout(r, 150)); }
}

// ---- 1) الحجم والبنية (من القرص) ----
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
const disk = walk(join(root, 'assets/audio')).filter(f => /\.(mp3|ogg|m4a|wav)$/.test(f)), total = disk.reduce((s, f) => s + statSync(f).size, 0);
ok(total <= 1.5 * 1024 * 1024, `الحجم ${total} بايت عدّى 1.5MB`);
ok(disk.length === Object.keys(man.files).length, `ملفات على القرص ${disk.length} غير اللي في manifest ${Object.keys(man.files).length}`);
ok(!disk.some(f => /\.wav$/.test(f)), 'wav خام في assets/audio');
for (const id of ids) {
  const w = man.weapons[id];
  ok(w.shot.length >= 3 && w.shot.length <= 5, `${id}: عدد التنويعات ${w.shot.length} (المطلوب 3..5)`);
  ok(w.tail && w.mech.magOut && w.mech.magIn && w.mech.bolt && w.mech.pump, `${id}: ناقص ذيل أو ميكانيكا`);
  for (const p of [...w.shot, w.tail, ...Object.values(w.mech)]) ok(man.files[p]?.license && man.files[p]?.by, `${p}: مفيش مصدر أو رخصة`);
}

// ---- 2) داخل المتصفح ----
async function inPage(kind) {
  const { b, c } = await open(kind), p = await c.newPage(); p.setDefaultTimeout(90000);
  p.on('pageerror', e => bad.push(`${kind} page: ${e.message}`));
  try {
    await p.goto(url + '/tests/audio-blank.html');
    return await p.evaluate(browserSide, { paths: Object.keys(man.files), ids, real: kind === 'chromium', rareIds });
  } catch (e) { bad.push(`${kind}: ${e.message.split('\n')[0]}`); return null; }
  finally { await b.close(); }
}

async function browserSide({ paths, ids, real, rareIds }) {
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, R = { files: {}, errors: [], calls: 0 };
  // أ) فك كل ملف وقياس القمة وبداية الصوت
  const dec = new OAC(1, 44100, 44100);
  for (const f of paths) {
    try {
      const ab = await (await fetch('/assets/audio/' + f)).arrayBuffer();
      const buf = await new Promise((res, rej) => { const q = dec.decodeAudioData(ab, res, rej); q && q.catch && q.catch(rej); });
      const x = buf.getChannelData(0); let pk = 0, nan = 0, run = 0, maxRun = 0, sum = 0;
      for (const v of x) { const a = Math.abs(v); if (a > pk) pk = a; if (v !== v) nan++; if (a >= .999) { run++; maxRun = Math.max(maxRun, run); } else run = 0; sum += v * v; }
      let on = 0; while (on < x.length && Math.abs(x[on]) < pk * .1) on++;
      let sc = 0, den = 0; for (let i = 1; i < Math.min(x.length, 4410); i++) { const d = x[i] - x[i - 1]; sc += d * d; den += x[i] * x[i]; }
      R.files[f] = { dur: buf.duration, ch: buf.numberOfChannels, sr: buf.sampleRate, pk, nan, maxRun, rms: Math.sqrt(sum / x.length), onsetMs: on / buf.sampleRate * 1000, hf: sc / Math.max(den, 1e-9) };
    } catch (e) { R.files[f] = { err: String(e && e.message || e) }; }
  }
  // ب) تشغيل أوفلاين للواجهة كلها
  let n = 0;
  const fresh = async (load = true, secs = 3) => {
    const ctx = new OAC(2, 44100 * secs, 44100), m = await import('/js/audio.js?i=' + (++n)); m.useContext(ctx);
    if (load) { const st = await m.sfx.load(['kaser']); R.loadState = st; }
    return { ctx, m, s: m.sfx };
  };
  const meas = async ctx => {
    const b = await ctx.startRendering(), L = b.getChannelData(0), Rr = b.getChannelData(1); let pk = 0, nan = 0, el = 0, er = 0, hf = 0, tot = 0, clip = 0, last = 0;
    for (let i = 0; i < L.length; i++) {
      const a = Math.max(Math.abs(L[i]), Math.abs(Rr[i])); if (a > pk) pk = a; if (a >= .999) clip++; if (a > .004) last = i; if (L[i] !== L[i] || Rr[i] !== Rr[i]) nan++;
      el += L[i] * L[i]; er += Rr[i] * Rr[i]; if (i) { const d = L[i] - L[i - 1] + Rr[i] - Rr[i - 1]; hf += d * d; } tot += L[i] * L[i] + Rr[i] * Rr[i];
    }
    return { pk, nan, clip, l: Math.sqrt(el / L.length), r: Math.sqrt(er / L.length), hf: hf / Math.max(tot, 1e-9), tot: Math.sqrt(tot / L.length), end: last / 44100 };
  };
  const call = (name, fn) => { try { R.calls++; fn(); } catch (e) { R.errors.push(name + ': ' + (e && e.message || e)); } };
  const API = ['load', 'gun', 'cue', 'shield', 'killShot', 'respawn', 'whizz', 'flashbang', 'heart', 'muffle', 'unlock'];
  const OLD = ['shot', 'dry', 'magOut', 'magIn', 'bolt', 'swap', 'hit', 'head', 'kill', 'hurt', 'dead', 'heal', 'wave', 'charge', 'bolt2', 'boom', 'beep', 'pin', 'blast', 'hiss'];
  const LOOT = ['beacon', 'thrust', 'land', 'near', 'open', 'take', 'lost', 'leave', 'stop'];
  const mod0 = await import('/js/audio.js?i=api');
  R.missing = [...API.filter(k => k !== 'unlock' && typeof mod0.sfx[k] !== 'function'), ...OLD.filter(k => typeof mod0.sfx[k] !== 'function'),
    ...LOOT.filter(k => typeof mod0.sfx.loot?.[k] !== 'function').map(k => 'loot.' + k),
    ...['unlock', 'buzz'].filter(k => typeof mod0[k] !== 'function')];
  // قبل unlock: كل حاجة لازم تتجاهل من غير error
  for (const k of [...API, ...OLD]) if (k !== 'unlock' && k !== 'load' && k !== 'heart') call('قبل unlock ' + k, () => mod0.sfx[k](...(k === 'gun' || k === 'cue' ? ['kaser', 'bolt'] : []), ...(k === 'shot' ? [{ body: 170, crack: 2600, len: .16, boom: .75 }] : [])));
  for (const k of LOOT) call('قبل unlock loot.' + k, () => mod0.sfx.loot[k]('epic'));
  call('buzz', () => mod0.buzz(30)); call('buzz نمط', () => mod0.buzz([20, 10, 20]));

  for (const mode of ['ملفات', 'متولّد']) {
    const { ctx, s } = await fresh(mode === 'ملفات');
    if (mode === 'ملفات') { R.loaded = s.stats(); R.rareOk = await s.loadRare(rareIds); R.loadedRare = s.stats(); }
    for (const id of ids) {
      call(`${mode} gun ${id}`, () => s.gun(id)); call(`${mode} gun بعيد ${id}`, () => s.gun(id, { own: false, dist: 40, pan: -.6 }));
      for (const c of ['magOut', 'magIn', 'bolt', 'pump']) call(`${mode} cue ${id}/${c}`, () => s.cue(id, c));
    }
    for (const k of OLD) call(`${mode} قديم ${k}`, () => s[k](...(k === 'shot' ? [{ body: 170, crack: 2600, len: .16, boom: .75 }] : [])));
    call('shield', () => s.shield()); call('killShot id', () => s.killShot('saqr')); call('killShot obj', () => s.killShot({ id: 'hoga' })); call('killShot فاضي', () => s.killShot());
    call('respawn', () => s.respawn()); call('whizz', () => { s.whizz(-.7); s.whizz(.7); s.whizz(); }); call('flashbang', () => s.flashbang());
    call('heart', () => { s.heart(true); s.heart(true, 1.8); s.heart(false); }); call('muffle', () => { s.muffle(0); s.muffle(1); s.muffle(.5); s.muffle(0); }); call('explosion', () => s.explosion(30, .4));
    for (const t of ['common', 'rare', 'epic', 'constructor', '__proto__', undefined, null, 7, {}]) call(`${mode} loot tier ${String(t)}`, () => { const L = s.loot; L.beacon(t); L.land(t); L.take(t); });
    call(`${mode} loot قيم غريبة`, () => { const L = s.loot; L.beacon('rare', { dist: NaN, pan: 9 }); L.beacon('rare', { dist: -5, pan: -9 }); L.beacon('epic', { dist: 1e6 }); L.beacon('epic', null); L.beacon('epic', 5); for (const v of [NaN, -1, 5, undefined, 'x', .5, 1, 1]) L.open(v); L.thrust(true); L.thrust(true); L.thrust(false); L.thrust(false); L.near(); L.near(); L.lost(); L.leave(); L.stop(); L.stop(); });
    call('gun سلاح مجهول', () => s.gun('nope')); call('cue سلاح مجهول', () => s.cue('nope', 'magIn')); call('cue اسم مجهول', () => s.cue('kaser', 'xx'));
    call('gun قيم غريبة', () => { s.gun('kaser', { dist: NaN, pan: 9 }); s.gun('kaser', { own: false, dist: -5, pan: -9 }); s.gun('kaser', { own: false, dist: 1e6 }); });
    R[mode] = await meas(ctx); R[mode].stats = s.stats();
  }
  // ج) حد الأصوات المتزامنة: 80 طلقة ورا بعض ماتعدّيش السقف
  { const { ctx, s } = await fresh(true, 2); for (let i = 0; i < 80; i++) { s.gun('dabbour'); s.gun('gabbar', { own: false, dist: 8, pan: i % 2 ? .5 : -.5 }); } R.burst = { ...(await meas(ctx)), ...s.stats() }; }
  // د) لكل سلاح: قمة طلقة قريبة ومدة وحدّة، عشان الهوية والمستوى
  R.per = {};
  for (const id of ids) { const { ctx, s } = await fresh(true, 2); await s.loadRare(rareIds); s.gun(id); R.per[id] = await meas(ctx); }
  // هـ) مسافة واتجاه: نفس السلاح قريب وبعيد، يمين وشمال
  // ز) loadRare من غير معاملات = كل النادرين (كل ملفاتهم)، والشبكة واقعة: 20 طلقة = fetch واحد بس لكل ملف، ومفيش إعادة قبل 15 ثانية
  { const { s } = await fresh(true, 1); R.rareAll = await s.loadRare(); R.rareAllBuf = s.stats().buffers; }
  { const realFetch = window.fetch; let n = 0; window.fetch = (u, ...a) => { if (/weapons\/(sahm|zelzal)_/.test(String(u))) { n++; return Promise.reject(new Error('offline')); } return realFetch(u, ...a); };
    const { s } = await fresh(true, 1); n = 0; for (let i = 0; i < 20; i++) { s.gun('sahm'); await new Promise(r => setTimeout(r, 15)); } await new Promise(r => setTimeout(r, 400)); R.rareNet = n; window.fetch = realFetch; }
  { const near = await fresh(true, 3); near.s.gun('kaser', { own: false, dist: 3 }); const fa = await fresh(true, 3); fa.s.gun('kaser', { own: false, dist: 60 });
    const pl = await fresh(true, 2); pl.s.gun('kaser', { own: false, dist: 5, pan: -1 }); const pr = await fresh(true, 2); pr.s.gun('kaser', { own: false, dist: 5, pan: 1 });
    R.near = await meas(near.ctx); R.far = await meas(fa.ctx); R.panL = await meas(pl.ctx); R.panR = await meas(pr.ctx); }
  // ح) صندوق اللوت: كل صوت لوحده في سياق أوفلاين (مفيش سماعات)
  R.loot = {};
  { const one = async (name, secs, fn) => {
      const { ctx, s } = await fresh(false, secs);
      try { await fn(s.loot, ctx, s); R.calls++; } catch (e) { R.errors.push('loot ' + name + ': ' + (e && e.message || e)); }
      const m = await meas(ctx); R.loot[name] = { pk: m.pk, nan: m.nan, clip: m.clip, tot: m.tot, l: m.l, r: m.r, end: m.end };
    };
    for (const t of ['common', 'rare', 'epic']) { await one('beacon-' + t, 3, L => L.beacon(t)); await one('land-' + t, 3, L => L.land(t)); await one('take-' + t, 4, L => L.take(t)); }
    await one('beacon-far', 3, L => L.beacon('rare', { dist: 120, pan: .9 })); await one('beacon-L', 3, L => L.beacon('rare', { dist: 5, pan: -1 })); await one('beacon-R', 3, L => L.beacon('rare', { dist: 5, pan: 1 }));
    await one('beacon-near', 3, L => L.beacon('rare', { dist: 2 }));
    await one('thrust', 4, L => L.thrust(true));
    await one('thrust-cut', 4, (L, ctx) => { L.thrust(true); ctx.suspend(.3).then(() => { L.thrust(false); ctx.resume(); }); });
    await one('near', 3, L => L.near()); await one('lost', 3, L => L.lost()); await one('leave', 3, L => L.leave());
    await one('open', 4, (L, ctx) => { L.open(.05); for (let i = 1; i <= 10; i++) ctx.suspend(i * .15).then(() => { L.open(i / 10); ctx.resume(); }); });
    await one('open-cut', 4, (L, ctx) => { L.open(.5); ctx.suspend(.3).then(() => { L.open(0); ctx.resume(); }); });
    await one('mix', 3, (L, ctx, s) => { L.take('epic'); L.leave(); s.gun('kaser'); });
  }
  // و) تشغيل حقيقي (Chromium المكتوم بس): أول لمسة، والرجوع بعد ما يتوقف
  if (real) {
    const m = await import('/js/audio.js?i=real'); m.unlock(); R.real = { first: m.sfx.stats().state };
    m.sfx.gun('kaser'); await new Promise(r => setTimeout(r, 2500)); R.real.after = m.sfx.stats().state; R.real.tap = m.sfx.tap(); R.real.autoload = m.sfx.stats().load; R.real.buffers = m.sfx.stats().buffers;
    m.sfx.loot.thrust(true); m.sfx.loot.take('epic'); await new Promise(r => setTimeout(r, 300)); R.real.lootTap = m.sfx.tap(); m.sfx.loot.stop();
    m.unlock(); m.unlock(); R.real.again = m.sfx.stats().state;
  }
  return R;
}

const pretty = o => JSON.stringify(o, (k, v) => typeof v === 'number' ? +v.toFixed(4) : v);
for (const kind of ['chromium', 'webkit']) {
  const R = await inPage(kind); if (!R) continue;
  const fs = Object.entries(R.files), delays = []; let worst = { pk: 0 };
  for (const [f, v] of fs) {
    if (v.err) { ok(false, `${kind}: ${f} ماتفكّش: ${v.err}`); continue; }
    const m = man.files[f];
    ok(Math.abs(v.dur - m.dur) < .06, `${kind}: ${f} مدة ${v.dur.toFixed(3)} غير ${m.dur}`);
    ok(v.pk <= 1 && v.pk > .12, `${kind}: ${f} قمة ${v.pk.toFixed(3)}`); ok(!v.nan, `${kind}: ${f} فيه NaN`); ok(v.maxRun < 3, `${kind}: ${f} قصّ (${v.maxRun} عينة ورا بعض عند القمة)`);
    ok(v.ch === 1, `${kind}: ${f} قنوات ${v.ch}`);
    // تأخير الـMP3 (encoder delay) لازم المتصفح يعوّضه: بداية الصوت بعد الفك قريبة من اللي قاسه build.py على الأصل
    const dl = v.onsetMs - m.onset_ms; delays.push(dl); ok(Math.abs(dl) < 20, `${kind}: ${f} بداية الصوت اتزحزحت ${dl.toFixed(1)}ms بعد الفك`);
    if (m.kind === 'shot') ok(v.onsetMs < 20, `${kind}: ${f} بداية الطلقة بعد ${v.onsetMs.toFixed(1)}ms`);
    if (v.pk > worst.pk) worst = { f, pk: v.pk };
  }
  if (delays.length) console.log(`${kind}: إزاحة بداية الصوت بعد فك MP3 (ms): أقل ${Math.min(...delays).toFixed(1)}، أكبر ${Math.max(...delays).toFixed(1)}`);
  ok(fs.length === Object.keys(man.files).length, `${kind}: فكّيت ${fs.length} ملف بس`);
  ok(!R.missing.length, `${kind}: دوال ناقصة: ${R.missing}`);
  ok(!R.errors.length, `${kind}: errors: ${R.errors.slice(0, 5).join(' | ')}`);
  ok(R.loadState === 'ready', `${kind}: sfx.load رجّع ${R.loadState}`);
  ok(R.loaded?.buffers === nonRare, `${kind}: اتحمّل ${R.loaded?.buffers} والمتوقع ${nonRare} (من غير النادرين)`);
  ok(R.rareAll && R.rareAllBuf === Object.keys(man.files).length, `${kind}: loadRare() من غير معاملات رجّع ${R.rareAll} واتحمّل ${R.rareAllBuf} من ${Object.keys(man.files).length}`);
  ok(R.rareNet >= 1 && R.rareNet <= 9, `${kind}: الشبكة واقعة و20 طلقة عملوا ${R.rareNet} fetch (أقصى 9 = ملفات sahm مرة واحدة، من غير 20 ضعف)`);
  ok(R.rareOk && R.loadedRare?.buffers === Object.keys(man.files).length, `${kind}: loadRare رجّع ${R.rareOk} واتحمّل ${R.loadedRare?.buffers} من ${Object.keys(man.files).length}`);
  for (const mode of ['ملفات', 'متولّد']) {
    const m = R[mode]; ok(m.pk > .05, `${kind}/${mode}: صامت (قمة ${m.pk.toFixed(3)})`); ok(m.pk <= 1, `${kind}/${mode}: القمة ${m.pk.toFixed(3)} فوق 1`); ok(!m.nan, `${kind}/${mode}: NaN في الخرج`);
    ok(m.clip / (3 * 44100) < .01, `${kind}/${mode}: قصّ ${m.clip} عينة`);
  }
  ok(R.burst.pk <= 1 && !R.burst.nan, `${kind}: 160 طلقة: قمة ${R.burst.pk.toFixed(3)}`); ok(R.burst.peakVoices <= 28, `${kind}: أقصى أصوات متزامنة ${R.burst.peakVoices} (السقف 28)`);
  for (const id of ids) { const v = R.per[id]; ok(v.pk > .1 && v.pk <= 1 && !v.nan, `${kind}: ${id} قمة الطلقة ${v.pk.toFixed(3)}`); }
  { const Lt = R.loot, g = R.per.kaser.pk;
    for (const [k, v] of Object.entries(Lt)) { ok(v.pk > .03 && v.pk <= 1 && !v.nan, `${kind}: loot ${k} قمة ${v.pk.toFixed(3)}`); ok(v.clip / (3 * 44100) < .005, `${kind}: loot ${k} قصّ ${v.clip}`); if (k !== 'mix') ok(v.pk < g * .85, `${kind}: loot ${k} (${v.pk.toFixed(3)}) مش أهدى من طلقة kaser (${g.toFixed(3)})`); }
    ok(Lt['take-epic'].end > Lt['take-rare'].end && Lt['take-rare'].end > Lt['take-common'].end, `${kind}: مدد الاستلام مش بتكبر مع الدرجة (${['common', 'rare', 'epic'].map(t => Lt['take-' + t].end.toFixed(2))})`);
    ok(Lt['take-epic'].tot > Lt['take-common'].tot * 1.8 && Lt['take-epic'].pk >= Lt['take-rare'].pk * .9, `${kind}: الأسطوري مش أفخم (${Lt['take-epic'].tot.toFixed(4)} مقابل ${Lt['take-common'].tot.toFixed(4)})`);
    ok(Lt['beacon-far'].tot < Lt['beacon-near'].tot * .5, `${kind}: إشارة بعيدة مش أهدى (${Lt['beacon-far'].tot.toFixed(4)} مقابل ${Lt['beacon-near'].tot.toFixed(4)})`);
    ok(Lt['beacon-L'].l > Lt['beacon-L'].r * 3 && Lt['beacon-R'].r > Lt['beacon-R'].l * 3, `${kind}: اتجاه الإشارة (L ${Lt['beacon-L'].l.toFixed(4)}/${Lt['beacon-L'].r.toFixed(4)} R ${Lt['beacon-R'].l.toFixed(4)}/${Lt['beacon-R'].r.toFixed(4)})`);
    ok(Lt.thrust.end > 1.2 && Lt.thrust.end < 2.4, `${kind}: الدفع مدته ${Lt.thrust.end.toFixed(2)} (المطلوب 1.2..2.4)`); ok(Lt['thrust-cut'].end < .9, `${kind}: thrust(false) ماوقفش الدفع (${Lt['thrust-cut'].end.toFixed(2)})`);
    ok(Lt.open.end > 1.3, `${kind}: الفتح خلص بدري (${Lt.open.end.toFixed(2)})`); ok(Lt['open-cut'].end < .9, `${kind}: open(0) ماوقفش (${Lt['open-cut'].end.toFixed(2)})`);
    ok(Lt['land-epic'].end < 1.2 && Lt.near.end < .8 && Lt.lost.end < 1.1 && Lt.leave.end > .9 && Lt.leave.end < 2.2, `${kind}: مدد land/near/lost/leave خارج المتوقع`);
    console.log('لوت (مدة ثانية | قمة):', Object.entries(Lt).map(([k, v]) => `${k} ${v.end.toFixed(2)}|${v.pk.toFixed(2)}`).join('  ')); }
  ok(R.far.tot < R.near.tot * .6, `${kind}: البعيد (${R.far.tot.toFixed(4)}) مش أخف من القريب (${R.near.tot.toFixed(4)})`);
  ok(R.far.hf < R.near.hf * .6, `${kind}: البعيد مش مكتوم (حدّة ${R.far.hf.toFixed(3)} مقابل ${R.near.hf.toFixed(3)})`);
  ok(R.panL.l > R.panL.r * 3, `${kind}: pan شمال l=${R.panL.l.toFixed(4)} r=${R.panL.r.toFixed(4)}`); ok(R.panR.r > R.panR.l * 3, `${kind}: pan يمين l=${R.panR.l.toFixed(4)} r=${R.panR.r.toFixed(4)}`);
  if (kind === 'chromium') { ok(R.real.after === 'running' || R.real.first === 'running', `chromium: AudioContext الحقيقي ماشتغلش (${pretty(R.real)})`); ok(R.real.again === 'running', 'chromium: unlock المتكرر وقّفه'); ok(R.real.autoload === 'ready' && R.real.buffers === nonRare, `chromium: التحميل المتأخر بعد unlock ماكملش (${pretty(R.real)})`); }
  console.log(`\n== ${kind} ==  ملفات متفكّكة: ${fs.length}، أعلى قمة: ${worst.f} ${worst.pk.toFixed(3)}، نداءات واجهة: ${R.calls}، أخطاء: ${R.errors.length}`);
  console.log('قمة/خرج (ملفات | متولّد | 160 طلقة):', R['ملفات'].pk.toFixed(3), R['متولّد'].pk.toFixed(3), R.burst.pk.toFixed(3), '| أقصى أصوات:', R.burst.peakVoices);
  console.log('قريب/بعيد (RMS):', R.near.tot.toFixed(4), R.far.tot.toFixed(4), '| حدّة:', R.near.hf.toFixed(3), R.far.hf.toFixed(3), '| pan L/R:', R.panL.l.toFixed(4), R.panL.r.toFixed(4), R.panR.l.toFixed(4), R.panR.r.toFixed(4));
  if (R.real) console.log('AudioContext حقيقي (مكتوم):', pretty(R.real));
  if (kind === 'chromium') { console.log('\nسلاح   متغيرات  ثانية(طلقة1)  KB     قمة dB'); for (const id of ids) { const w = man.weapons[id], f = man.files[w.shot[0]], kb = [...w.shot, w.tail, ...new Set(Object.values(w.mech))].reduce((s, p) => s + man.files[p].bytes, 0) / 1024; console.log(`${id.padEnd(8)}${String(w.shot.length).padEnd(9)}${String(f.dur).padEnd(14)}${kb.toFixed(1).padEnd(7)}${R.per[id].pk > 0 ? (20 * Math.log10(R.per[id].pk)).toFixed(1) : '-'}`); } }
}
// هوية: كل سلاح ليه (مدة، حدّة) مختلفين عن التاني
{ const w = ids.map(id => ({ id, d: man.files[man.weapons[id].shot[0]].dur, c: man.files[man.weapons[id].shot[0]].rms_db }));
  for (let i = 0; i < w.length; i++) for (let j = i + 1; j < w.length; j++) if (Math.abs(Math.log(w[i].d / w[j].d)) < .05 && Math.abs(w[i].c - w[j].c) < .3) bad.push(`هوية: ${w[i].id} و${w[j].id} متطابقين في المدة والمستوى`); }

if (srv) srv.kill();
console.log(`\nالحجم الكلي: ${(total / 1024).toFixed(0)} KB من 1536 KB، ${disk.length} ملف`);
if (bad.length) { console.log('\nفشل:\n- ' + bad.join('\n- ')); process.exit(1); }
console.log('\nOK: audio'); process.exit(0);
