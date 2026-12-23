// تسخين الرسم قبل «اضرب!» (s24، SHIP 3.9). اختبار عدّ حتمي مش قياس زمن: محاكاة على الماك (Chromium وكاميرا وهمية وعروسة مرسومة)، مش موبايل.
//   python3 .claude/slot.py heavy node tests/glwarm.mjs [url]     SLOW=4 (خنق المعالج: للنافذة، عشان أطول حتة في التسخين)  GUN=kaser  CASES=0,5,lean (الافتراضي؛ وimg = الذاكرة مش معروفة زي Safari؛ كل حالة في متصفح؛ أو LOBBY=ثواني لحالة واحدة)  LIVE=30  PORT=9241  SHOW=1 (كل حدث بمكانه)
// بيعدّ على WebGL نفسه (حقن على الـprototype قبل ما three يتحمّل): كل compileShader وlinkProgram، وأول رفع لكل texture (texImage2D/texStorage2D/compressed/3D)، وكل createBuffer.
// الماتش: خصم مرسوم (p1) والحَكَم الحقيقي، وبعد «اضرب!» سيناريو ثابت بيعدّي على كل حاجة بتتشاف في أول 30 ثانية: ضرب وإصابة وقتل، تصويب، تبديل للمسدس، تعمير،
// قنبلة وانفجار، دخان وفلاش، الخصم بيضربني لحد ما أقع وأرجع، رمية وانفجار منه، دخانه، صفير طلقة، والدرجات q1 وq0 وq2 (المنظّم ممكن يغيّرها في أول الماتش).
// الشرط: التسخين خلص قبل «اضرب!»، وصفر program وصفر texture جديدة بعده برّه القايمة المبرّرة (ALLOW تحت). الـbuffers بتتكتب للمعلومة.
// lean (جهاز ضعيف): صفر texture من التسخين في اللوبي، واللي بعد «اضرب!» بيتكتب للمعلومة (بيترفع أول استعمال زي 0.9.2).
import { open, foe } from './lib.mjs';
import { PeerServer } from 'peer';
const url = (process.argv.find(a => a.startsWith('http')) || 'http://127.0.0.1:8080').replace(/\/$/, ''), E = (k, d) => process.env[k] ?? d;
const SLOW = +E('SLOW', 1), GUN = E('GUN', 'kaser'), LOBBY = +E('LOBBY', 0), LIVE = +E('LIVE', 30), PORT = +E('PORT', 9241), SHOW = E('SHOW', '') === '1';
// مبرّر: حاجات بتترفع بعد «اضرب!» لأنها لازم تتعمل ساعتها، مش «أول مرة» ممكن تتسخّن. كل سطر بسببه
const ALLOW = [
  [/^(tex|shader|program).*@ cine\/warm\.js/, 'التسخين نفسه مالحقش قبل «اضرب!» وكمّل بعدها بالراحة (حتة في الفريم). اللي اللعبة رسمته قبله كان هيتعدّ تحت'],
  [/^tex:empty/, 'render target بيتعمل أو بيتغيّر مقاسه مع الدقة (التنزيل والطلوع بيغيّروا الدقة). مفيش بيانات بتترفع، والمقاس الجديد مايتعرفش قبلها'],
];
// الحقن: قبل أي سكربت في الصفحة
const SPY = () => { Error.stackTraceLimit = 80;
  const L = window.__gl = [], seen = new WeakSet(), kinds = new WeakMap(), kind = s => s == null ? 'empty' : ArrayBuffer.isView(s) ? 'data' : typeof HTMLVideoElement !== 'undefined' && s instanceof HTMLVideoElement ? 'video' : typeof VideoFrame !== 'undefined' && s instanceof VideoFrame ? 'video' : typeof HTMLCanvasElement !== 'undefined' && s instanceof HTMLCanvasElement || typeof OffscreenCanvas !== 'undefined' && s instanceof OffscreenCanvas ? 'canvas' : 'image';
  const where = () => (new Error().stack || '').split('\n').slice(3).map(l => (l.match(/\/(js\/[^?:)]+|vendor\/[^?:)]+)(?:\?[^:)]*)?:(\d+)/) || [])).filter(m => m[1]).map(m => m[1].replace(/^js\//, '') + ':' + m[2]).filter(s => !/^vendor\/three/.test(s)).slice(0, 4).join(' < ');
  const BIND = { 3553: 32873, 34067: 34068, 32879: 32874, 35866: 35869 }; // TEXTURE_2D, CUBE_MAP, 3D, 2D_ARRAY → binding
  const tgt = t => t >= 34069 && t <= 34074 ? 34067 : t;
  for (const C of [globalThis.WebGL2RenderingContext, globalThis.WebGLRenderingContext]) {
    if (!C) continue; const P = C.prototype, wrap = (k, f) => { const o = P[k]; if (!o) return; P[k] = function (...a) { try { f.call(this, a); } catch { } return o.apply(this, a); }; };
    const cs = P.createShader; if (cs) P.createShader = function (t) { const s = cs.call(this, t); if (s) kinds.set(s, t === this.VERTEX_SHADER ? 'v' : 'f'); return s; };   // النوع من createShader: getShaderParameter ممكن يستنى الكارت ويزوّد زمن التسخين نفسه
    wrap('compileShader', function ([s]) { const src = this.getShaderSource(s) || '', n = (src.match(/#define SHADER_NAME (.*)/) || [])[1] || '?', ty = kinds.get(s) || '?'; L.push([performance.now(), 'shader', `${ty}:${n}:${src.length}`, where()]); });
    wrap('linkProgram', function () { L.push([performance.now(), 'program', '', where()]); });
    wrap('createBuffer', function () { L.push([performance.now(), 'buffer', '', where()]); });
    const up = (name, sizeOf, srcOf) => wrap(name, function (a) { const tx = this.getParameter(BIND[tgt(a[0])]); if (!tx || seen.has(tx)) return; seen.add(tx); const s = srcOf(a), z = sizeOf(a, s); L.push([performance.now(), 'tex', `${name === 'texStorage2D' || name === 'texStorage3D' ? 'alloc' : kind(s)} ${z}`, where()]); });
    const dim = (a, s) => a.length >= 9 || typeof a[3] === 'number' && typeof a[4] === 'number' && a.length !== 6 ? `${a[3]}x${a[4]}` : `${s?.videoWidth || s?.naturalWidth || s?.width || '?'}x${s?.videoHeight || s?.naturalHeight || s?.height || '?'}`;
    up('texImage2D', dim, a => a.length === 6 ? a[5] : a[8]);
    up('texStorage2D', a => `${a[3]}x${a[4]}`, () => null);
    up('texStorage3D', a => `${a[3]}x${a[4]}x${a[5]}`, () => null);
    up('compressedTexImage2D', a => `${a[3]}x${a[4]}`, a => a[6]);
    up('texImage3D', a => `${a[3]}x${a[4]}x${a[5]}`, a => a[9]);
    // texStorage بيحجز من غير بيانات: أول texSubImage بعده بيقول نوعه
    wrap('texSubImage2D', function (a) { const tx = this.getParameter(BIND[tgt(a[0])]); if (!tx || tx.__k) return; tx.__k = 1; const e = [...L].reverse().find(e => e[4] === tx); if (e && /^alloc/.test(e[2])) e[2] = e[2].replace('alloc', kind(a.length === 7 ? a[6] : a[8])); });
    const o = P.texStorage2D; if (o) P.texStorage2D = function (...a) { const r = o.apply(this, a); const tx = this.getParameter(BIND[tgt(a[0])]); const e = L[L.length - 1]; if (e && e[1] === 'tex' && !e[4]) e[4] = tx; return r; };
  }
  window.__go = 0; const iv = setInterval(() => { if (window.__dn?.S?.live) { window.__go = performance.now(); const p = window.__dn.cine.primer; window.__goWarm = p ? { busy: p.busy, left: p.jobs.length, ...p.stats } : null; clearInterval(iv); } }, 5);
};

// السيناريو بعد «اضرب!»: نفس اللي لاعب بيشوفه في أول 30 ثانية. كل خطوة بمسار اللعبة نفسه (الكيبورد ورسايل الحَكَم)
const PLAY = async ({ live }) => {
  const D = __dn, r = D.room, me = r.id, key = (code, up) => dispatchEvent(new KeyboardEvent(up ? 'keyup' : 'keydown', { code })), wait = ms => new Promise(k => setTimeout(k, ms)), on = m => r.on(m), step = [];
  const t0 = performance.now(), at = s => wait(Math.max(0, t0 + s * 1000 - performance.now())), log = n => step.push([+((performance.now() - t0) / 1000).toFixed(1), n]);
  await at(1); log('ضرب'); key('Space'); await wait(1500); key('Space', 1);
  await at(3); log('تصويب'); key('KeyF'); await wait(400); key('Space'); await wait(500); key('Space', 1); key('KeyF');
  await at(4.5); log('تبديل'); key('KeyQ'); await wait(600); key('Space'); await wait(400); key('Space', 1); key('KeyQ');
  await at(6); log('تعمير'); key('KeyR');
  await at(8.5); log('قنبلة'); key('KeyG');
  await at(10); log('دخان'); D.S.kit = 'smoke'; D.S.smk = Math.max(1, D.S.smk); key('KeyH');
  await at(11); log('فلاش'); D.S.kit = 'flash'; D.S.smk = Math.max(1, D.S.smk); key('KeyH');
  await at(13); log('الخصم بيضربني'); on({ t: 'near', id: 'p1', target: me, miss: .3, side: 1, hd: null });
  for (const [hp, sh, zone] of [[100, 20, 'body'], [70, 0, 'head'], [25, 0, 'body']]) { on({ t: 'hp', id: me, hp, sh, from: 'p1', dmg: 30, sdmg: sh ? 30 : 0, zone, hd: null, w: 'kaser', dist: 6 }); await wait(500); }
  await at(15); log('وقعت'); on({ t: 'kill', from: 'p1', to: me, w: 'kaser', zone: 'head', kills: 1, streak: 1, dist: 6, hits: 3, left: 0, wait: 2500, hd: null });
  await at(18); log('رجعت'); on({ t: 'spawn', id: me, hp: 100, sh: 50, shield: 2000 });
  await at(19); log('دخان وقنبلة الخصم'); on({ t: 'smoke', id: 'p1', ms: 2000 }); on({ t: 'toss', id: 'p1', kind: 'frag', d: 3, hd: null }); await wait(1600); on({ t: 'boom', id: 'p1', kind: 'frag', ids: [] }); on({ t: 'flash', id: me, power: .6, ms: 900 });
  await at(22); log('ضرب تاني'); key('Space'); await wait(1200); key('Space', 1);
  await at(24); log('q1'); D.pc.pin(1); await at(25.5); log('q0'); D.pc.pin(0); await at(27); log('q2'); D.pc.pin(2);
  await at(live); return step;
};

const PS = PeerServer({ port: PORT, path: '/', host: '127.0.0.1' });
let bad = 0; const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v)); return ok; };
// CASES: كل حالة في متصفح جديد. «0»: ماتش على طول (اللوبي لحظة)، «5»: 5 ثواني في اللوبي ثم الرئيسية (التسخين بيتلغي) ثم غرفة جديدة،
// «lean»: جهاز ضعيف (deviceMemory 2) و5 ثواني في اللوبي: programs للسلاح المختار بس، ومفيش texture من التسخين
// «img»: deviceMemory مش معروف (Safari/iOS وFirefox): programs للكل (صفر بعد «اضرب!»)، وصور المسدس بتترفع عند أول تبديل زي 0.9.2 (للمعلومة)
const CASES = E('CASES', process.env.LOBBY ? String(LOBBY) : '0,5,lean').split(',');
for (const k of CASES) await one(k === 'lean' || k === 'img' ? 5 : +k, /^\d+$/.test(k) ? 'full' : k);
try { PS.close?.(); } catch { }
console.log(bad ? `FAIL ${bad}` : 'كله تمام'); process.exit(bad ? 1 : 0);

async function one(LOBBY, kind) {
  const lean = kind === 'lean', img = kind === 'img';
  console.log(`\n## LOBBY=${LOBBY}${lean ? ' · lean (deviceMemory 2)' : img ? ' · img (deviceMemory مش معروف)' : ''}`);
  const { b, c } = await open('chromium', { w: 844, h: 390, ui: 'clean' }); await c.addInitScript(SPY); if (lean || img) await c.addInitScript(m => Object.defineProperty(Navigator.prototype, 'deviceMemory', { configurable: true, get: () => m ?? undefined }), lean ? 2 : null); await c.addInitScript(`localStorage.setItem('dn-nick', 'سلمى'); localStorage.setItem('dn-gun', '${GUN}');`);
  const p = await c.newPage(); p.setDefaultTimeout(120000); const errs = []; p.on('pageerror', e => errs.push('page: ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/^INFO: Created TensorFlow Lite/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
  try {
    await p.goto(`${url}/?debug&ps=127.0.0.1:${PORT}`); await p.waitForFunction(() => window.__dn); if (SLOW > 1) await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: SLOW });   // للنافذة بس: أزمنة الحتت تحت خنق المعالج
    if (LOBBY > 0) { await p.tap('#go-duel'); await p.tap('#mk'); await p.waitForFunction(() => __dn.room?.list?.length === 1); await p.waitForTimeout(LOBBY * 1000); await p.evaluate(() => { __dn.home(); }); }
    await foe(p);   // ماتش بخصم مرسوم: البداية من غير لوبي (زي s12)، ولو LOBBY: اللوبي اتفتح الأول وقعد فيه (الملفات والتسخين اتعملوا) وبعدها غرفة جديدة
    await p.evaluate(gun => { const D = __dn; D.room.rules.heal = false; for (const q of [D.room.players.p1, D.room.list.find(q => q.id === 'p1')]) q.hp = 1e6; return gun; }, GUN);
    const go = await p.evaluate(() => __go), steps = await p.evaluate(PLAY, { live: LIVE });
    const R = await p.evaluate(() => ({ L: __gl.map(e => e.slice(0, 4)), go: __go, warm: __goWarm, end: __dn.cine.primer && { ...__dn.cine.primer.stats, busy: __dn.cine.primer.busy }, programs: __dn.gun.r.info.programs?.length, tex: __dn.gun.r.info.memory.textures, geo: __dn.gun.r.info.memory.geometries, q: document.body.dataset.q }));
    const before = R.L.filter(e => e[0] < R.go), after = R.L.filter(e => e[0] >= R.go && e[0] < R.go + LIVE * 1000 + 500), n = (L, k) => L.filter(e => e[1] === k).length;
    console.log('# قبل «اضرب!»:', JSON.stringify({ shaders: n(before, 'shader'), programs: n(before, 'program'), textures: n(before, 'tex'), buffers: n(before, 'buffer') }), '· three عند الآخر:', JSON.stringify({ programs: R.programs, textures: R.tex, geometries: R.geo, q: R.q }));
    console.log('# بعد «اضرب!» (أول', LIVE, 'ث):', JSON.stringify({ shaders: n(after, 'shader'), programs: n(after, 'program'), textures: n(after, 'tex'), buffers: n(after, 'buffer') }));
    const W = R.end; if (W) console.log('# التسخين (js/cine/warm.js):', JSON.stringify({ عند_اضرب: R.warm && { خلص: !R.warm.busy, باقي: R.warm.left }, حتت: W.jobs, أطول_حتة_مللي: +W.max.toFixed(1), مجموع_مللي: +W.ms.toFixed(0), أطول_مهمة_مللي: +(W.task || 0).toFixed(1), أطول: W.top, programs: W.programs, textures: W.textures, MB: +(W.bytes / 2 ** 20).toFixed(1), السلاح: W.guns }), '(الأزمنة: ماك عليه حمل، معلومة مش حكم)');
    console.log('# السيناريو:', steps.map(([t, s]) => `${t}ث ${s}`).join(' · '));
    const step = t => { const s = (t - go) / 1000; let k = '-'; for (const [a, x] of steps) if (a <= s) k = x; return k; };
    const rows = after.filter(e => e[1] !== 'buffer').map(e => ({ t: +((e[0] - R.go) / 1000).toFixed(2), what: e[1] === 'tex' ? 'tex:' + e[2] : e[1] + (e[2] ? ':' + e[2] : ''), at: e[3], step: step(e[0]) }));
    const why = r => ALLOW.find(([re]) => re.test(`${r.what} @ ${r.at}`))?.[1], hard = rows.filter(r => !why(r)), ok = rows.filter(r => why(r));
    const group = L => Object.entries(L.reduce((a, r) => { const k = `${r.what.replace(/:\d+$/, '')} @ ${r.at} [${r.step}]`; a[k] = (a[k] || 0) + 1; return a; }, {})).map(([k, v]) => `${v}× ${k}`);
    for (const l of group(ok)) console.log('     مبرّر:', l);
    const bufs = after.filter(e => e[1] === 'buffer'); if (bufs.length) for (const l of group(bufs.map(e => ({ what: 'buffer', at: e[3], step: step(e[0]) })))) console.log('     (معلومة)', l);
    if (SHOW) for (const r of rows) console.log('    ', JSON.stringify(r));
    const wtex = before.filter(e => e[1] === 'tex' && /cine\/warm\.js/.test(e[3] || '')).length;
    check('التسخين خلص قبل «اضرب!» (مفيش حتت باقية)', R.warm && !R.warm.busy, R.warm && { busy: R.warm.busy, left: R.warm.left });
    if (lean) check('lean: صفر texture من التسخين قبل «اضرب!» (زي من غير تسخين، بتترفع أول استعمال زي 0.9.2)', wtex === 0, { wtex });
    if (!lean) check(`صفر program بيتجمّع بعد «اضرب!» في أول ${LIVE}ث`, !hard.some(r => /^(shader|program)/.test(r.what)), group(hard.filter(r => /^(shader|program)/.test(r.what))));
    if (!lean && !img) check(`صفر texture بتترفع لأول مرة بعد «اضرب!» في أول ${LIVE}ث (برّه المبرّر)`, !hard.some(r => /^tex/.test(r.what)), group(hard.filter(r => /^tex/.test(r.what))));
    // الشكل زي ما هو: كل خامة ظاهرة في السلاح اللي في الإيد بترجع تترسم بنفس الـprogram بالظبط بعد ما التسخين يعدّي عليها بكل حالاته، والـnormalMap والإضاءة رجعوا
    const same = await p.evaluate(async () => { const D = __dn, P = D.cine.primer, R = D.gun.r, ms = [], shown = o => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; }; D.gun.gun.traverse(o => o.isMesh && shown(o) && ms.push(o));
      const prog = () => ms.map(o => R.properties.get(o.material).currentProgram), before = prog(); for (const o of ms) for (const env of [D.gun.env, D.cine.env()]) for (const n of [true, false]) P.variant(o, [o.material], env, n);
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))); const after = prog();
      return { meshes: ms.length, q: document.body.dataset.q, same: before.every((x, i) => x && x === after[i]), nrm: ms.every(o => !o.material.userData.nrm || o.material.normalMap === o.material.userData.nrm), env: D.gun.scene.environment === (D.cine.mode === 2 ? D.cine.env() : D.gun.env) }; });
    check('الشكل ماتغيّرش: السلاح الظاهر بيترسم بنفس الـprograms بعد التسخين بكل حالاته، والـnormalMap والإضاءة رجعوا', same.meshes > 0 && same.same && same.nrm && same.env, same);
    check('مفيش أخطاء في الصفحة', !errs.length, errs.slice(0, 5));
  } catch (e) { check('الاختبار كمّل', false, e.message.split('\n')[0]); }
  finally { await b.close(); }
}
