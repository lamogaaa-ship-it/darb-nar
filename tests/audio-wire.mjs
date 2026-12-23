// ربط الصوت والهزّة في اللعبة نفسها (SHIP 3.6): ضربة خصم من 90° يمين تنادي sfx.gun بالزاوية الصح وpan يمين، والمدى بيتحفظ، وكل حدث بينادي نوع الهزّة الصح. محاكاة، الصوت مكتوم.
//   node tests/audio-wire.mjs [url]   (من غير url بيشغّل python3 tools/serve.py على 8098)
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { open, foe } from './lib.mjs'; import { PeerServer } from 'peer';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), PORT = +(process.env.PORT || 9851); PeerServer({ port: PORT, path: '/', host: '127.0.0.1' });
let srv = null, base = process.argv[2]?.replace(/\/$/, ''), bad = 0;
if (!base) { srv = spawn('python3', ['tools/serve.py', '8098'], { cwd: root, stdio: 'ignore' }); base = 'http://127.0.0.1:8098'; for (let i = 0; i < 40; i++) { try { if ((await fetch(base + '/index.html')).ok) break; } catch { } await new Promise(r => setTimeout(r, 150)); } }
const check = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
const { b, c } = await open(process.env.ENGINE || 'chromium', { w: 844, h: 390, ui: 'clean' }), errs = [];
await c.addInitScript(() => localStorage.setItem('dn-nick', 'سلمى')); const p = await c.newPage(); p.setDefaultTimeout(60000);
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/^INFO/.test(m.text()) && errs.push(m.text()));
try {
  await p.goto(`${base}/?debug&ps=127.0.0.1:${PORT}`); await foe(p);
  const r = await p.evaluate(async () => {
    const D = __dn, R = D.room, A = await import('/js/audio.js'), out = {}, vib = []; navigator.vibrate = x => (vib.push(JSON.stringify(x)), true);
    const nap = ms => new Promise(r => setTimeout(r, ms)), take = async fn => { A.haptic._reset(); vib.length = 0; await fn(); await nap(30); return [...vib]; };
    D.eye.heading = () => ({ ok: true, deg: 0 });   // أنا باصص شمال (0)
    const calls = [], gun = D.sfx.gun; D.sfx.gun = (id, o) => { calls.push({ id, ...o }); return gun.call(D.sfx, id, o); };
    const ranges = [], rg = D.sfx.range; D.sfx.range = (id, d) => { ranges.push([id, d]); return rg.call(D.sfx, id, d); };
    // 1) الخصم على 90° يمين: كاميرته باصّة ناحيتي، يعني hd = اتجاهي + 90 + 180 = 270 (من عندي هو على يميني)
    R.cast({ t: 'shot', id: 'p1', w: 'kaser', hd: 270 }); await nap(30);
    const c1 = calls.at(-1); out.right = c1 && { ang: +c1.ang.toFixed(3), who: c1.who, own: c1.own, pan: +A.spatial(c1.ang, 6).pan.toFixed(2) };
    R.cast({ t: 'shot', id: 'p1', w: 'kaser', hd: 90 }); await nap(30); const c2 = calls.at(-1); out.left = { pan: +A.spatial(c2.ang, 6).pan.toFixed(2) };
    R.cast({ t: 'shot', id: 'p1', w: 'kaser', hd: 180 }); await nap(30); const c3 = calls.at(-1); out.ahead = { pan: +A.spatial(c3.ang, 6).pan.toFixed(2), rear: +A.spatial(c3.ang, 6).rear.toFixed(2) };
    R.cast({ t: 'shot', id: 'p1', w: 'kaser' }); await nap(30); out.noHd = { ang: calls.at(-1).ang };
    // 2) المدى من hp (من الخصم عليّا)
    const hpm = { t: 'hp', id: R.id, from: 'p1', dist: 7.5, hp: 90, sh: 0, dmg: 10, zone: 'body', w: 'kaser', hd: 270 }; R.cast(hpm); await nap(30); out.range = ranges.at(-1);
    // 3) الهزّة
    out.hz = {};
    out.hz.shot = await take(async () => { D.S.ammo.kaser = 20; D.S.next = 0; D.S.hold = false; dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); });
    out.hz.dry = await take(async () => { D.S.ammo.kaser = 0; D.S.next = 0; dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); });
    out.hz.whizz = await take(async () => R.cast({ t: 'near', target: 'host', miss: .2, hd: 30, side: 1 }));
    out.hz.hurt = await take(async () => R.cast({ ...hpm, hp: 80 }));
    // طلقة حقيقية بتصيب: الإصابة هي اللي توصل مش هزّة الطلقة (shoot بينده haptic('shot') وبعده على طول feel → haptic(zone))
    { let zone = null, inCue = false; const was = D.eye.shoot.bind(D.eye), pin = z => ({ who: D.eye.roster[0], status: 'enemy', zone: z, hits: 1, dist: 8 }), C = D.eye.cue, cf = C?.have ? C.fire : null;
      D.eye.shoot = (w, sp, r) => !inCue && zone ? pin(zone) : was(w, sp, r);
      if (cf) { const fire = cf.bind(C); C.fire = (w, s, done) => { inCue = true; try { return fire(w, s, zone ? h => done({ ...pin(zone), ...h?.at && { at: h.at }, cue: true }) : done); } finally { inCue = false; } }; }
      out.live = {}; out.sent = []; out.cue = !!cf; const sd = R.send.bind(R); R.send = m => (m.t === 'hit' && out.sent.push(m), sd(m)); out.snd = []; for (const k of ['hit', 'head']) { const f = D.sfx[k]; D.sfx[k] = (...a) => (out.snd.push(k), f.apply(D.sfx, a)); }
      for (const z of ['head', 'limb']) { zone = z; D.fx.clear(); D.fx.mark.t = 9; R.players.p1.hp = 100; R.players.p1.sh = 0; const L = R.list.find(q => q.id === 'p1'); R.players.p1.safeUntil = 0; if (L) { L.hp = 100; L.alive = true; L.safeUntil = 0; L.away = 0; L.sh = 0; L.helm = false; } D.S.stop = 0; await nap(80); out.live[z] = await take(async () => { D.S.reloading = 0; D.S.ammo.kaser = 20; D.S.next = 0; D.S.hold = false; D.S.alive = true; D.S.live = true; dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); await nap(250); }); }
      zone = null; D.eye.shoot = was; if (cf) C.fire = cf; }
    // Feel: كل منطقة وكسر الدرع بيمرّوا على haptic بأسمائهم
    { const { cleanHit } = await import('/js/rules/referee.js'), { byId } = await import('/js/weapons.js'); out.ch = out.sent.map(m => [cleanHit(m, byId[m.w]), m.part, m.dist, m.hd]); }
    out.fh = D.fx.hits.fire('p1', R.players.p1, out.sent[0], D.fx.now) ? 'ok' : 'null'; out.pl = JSON.stringify(R.players.p1).slice(0, 200); out.pend = D.fx.hits.pend.filter(p => p.on).map(p => [p.key, p.hp]);
    const { Feel } = await import('/js/fx/feel.js'), log = [], F = new Feel({ fx: { hit() { } }, sfx: { hit() { }, head() { }, shield() { }, crack() { } }, buzz() { }, haptic: k => log.push(k), phone() { }, nudge() { } });
    for (const z of ['body', 'limb', 'head']) F.land({ zone: z }); F.land({ zone: 'body', sdmg: 5 }); out.feel = log;
    const old = [], F2 = new Feel({ fx: { hit() { } }, sfx: { hit() { }, head() { }, shield() { } }, buzz: v => old.push(v), phone() { }, nudge() { } }); F2.land({ zone: 'head' }); out.feelOld = old;
    return out;
  });
  console.log(JSON.stringify(r));
  check('ضربة من 90° يمين: الزاوية 0 وpan يمين قوي وبهوية الضارب', r.right && Math.abs(r.right.ang) < .05 && r.right.who === 'p1' && r.right.own === false && r.right.pan > .8, r.right);
  check('90° شمال: pan شمال', r.left.pan < -.8, r.left); check('قدام: pan 0 ومن غير ورا', Math.abs(r.ahead.pan) < .05 && r.ahead.rear === 0, r.ahead);
  check('من غير hd: الزاوية null (مفيش اتجاه، مش غلط)', r.noHd.ang == null, r.noHd);
  check('المدى من hp اتحفظ للضارب', r.range && r.range[0] === 'p1' && r.range[1] === 7.5, r.range);
  check('طلقتي: هزّة السلاح 18', r.hz.shot.includes('18'), r.hz.shot); check('خزنة فاضية: نمط dry', r.hz.dry.includes('[8,40,8]'), r.hz.dry);
  check('صفير الطلقة: 20', r.hz.whizz.includes('20'), r.hz.whizz); check('اتصبت: [70,30,50]', r.hz.hurt.includes('[70,30,50]'), r.hz.hurt);
  check('طلقة بتصيب راس: آخر هزّة وصلت هي نمط الراس (بتلغي هزّة الطلقة)', r.live.head.at(-1) === '[20,24,26]', r.live.head); check('طلقة بتصيب طرف: آخر هزّة هي الطرف (14)', r.live.limb.at(-1) === '14', r.live.limb);
  check('Feel: body→hit وlimb وhead وbroke/shield بأسمائهم', JSON.stringify(r.feel) === JSON.stringify(['hit', 'limb', 'head', 'shield']), r.feel); check('Feel من غير haptic: نفس الأرقام القديمة (رجوع)', JSON.stringify(r.feelOld) === '[[20,24,26]]', r.feelOld);
  check('مفيش أخطاء كونسول/صفحة', !errs.length, errs.slice(0, 3));
} catch (e) { bad++; console.log('FAIL', e.stack.split('\n').slice(0, 3).join(' ')); }
await b.close(); srv?.kill(); console.log(bad ? 'فشل: ' + bad : 'OK: audio-wire'); process.exit(bad ? 1 : 0);
