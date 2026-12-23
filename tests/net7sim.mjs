// محاكي الأدلة على الشبكة (PROTO 7، هـ8): node tests/net7sim.mjs [--n=40] [--json=out.json]
// كل سيناريو: أماكن عشوائية في أوضة، والضارب Z بيضرب شخص. كل موبايل تاني «بيشوف» Z لو باصص ناحيته وبيبعت sight بأخطاء حساسات (ميل وبُعد وبوصلة).
// عين Z هنا بديل بسيط لـbelief.js (القرار الحقيقي عند ج-عين): لو مش عارف مين، بيستنى شهادة لحد 1200ms ويختار بـtwo.js (witnesses/pick)، ويبعت 'see'.
// الحَكَم Room الحقيقي على netmock (تأخير وفقد). النتيجة لكل طلقة: صح / لاعب غلط / مش متأكد (ضاعت من غير ضرر).
// «قبل»: 0.9.2 (البصمة بتختار الأعلى: التوأم بالقرعة، والغريب في الخاص بيتحسب لاعب، والإيد لوحدها «مش معانا») وهـ2 من غير شهادة (اللي مش واضح معلّق ثم «مش متأكد»).
// أرقام محاكاة على الماك، مش موبايل: دقة البوصلة وانحراف الميل الحقيقيين مايتعرفوش غير بموبايلين.
import { Peer, reg, net, seeded } from './netmock.mjs';
import * as N from '../js/net.js';
import { EYE2 } from '../js/eye/flags.js';
import { SEE, witnesses, pick, pixOk, judge, judgeRow } from '../js/rules/two.js';
globalThis.Peer = Peer;
const arg = k => process.argv.find(a => a.startsWith('--' + k + '='))?.split('=')[1];
const NSHOT = +(arg('n') || 40), rnd = seeded(+(arg('seed') || 11)), gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return (u - 3) / Math.sqrt(.5); };
const sleep = ms => new Promise(r => setTimeout(r, ms)), pnow = () => performance.now();
const D = 180 / Math.PI, brg = (a, b) => ((Math.atan2(b.x - a.x, b.y - a.y) * D) % 360 + 360) % 360, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), turn = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
// أخطاء الحساسات (بداية مننا، مش مقاسة على موبايل): الميل ±2° من الجاذبية، el من الصندوق ±4°، البُعد ±20%، البوصلة جوه البيت ±15° و30% من الموبايلات مالهاش بوصلة سليمة
const ERR = { pt: 2, el: 4, d: .2, az: 15, noAz: .3, id: .95, azb: 0, ncMiss: 0, ncFalse: 0 };
// --real (طلب المدير): البُعد ±30%، والبوصلة منحرفة لكل موبايل لحد ±20° فوق ±15°، و30% مالهاش، وnc بيغلط في الاتجاهين (بيفوّت حد 10%، وبيزوّد واحد وهمي 5%). بداية مننا
// ncTol: العين بتعتبر «نفس البُعد» في nc بضعف سماح الحَكَم (--sens: بـ×1 التوأم 7 لـ9% لاعب غلط لأن البُعدين متقدّرين بغلط، وبـ×2 من 1 لـ3%). --nctol=1 يرجّعه
if (process.argv.includes('--real')) Object.assign(ERR, { d: .3, azb: 20, ncMiss: .1, ncFalse: .05, ncTol: +(arg('nctol') || 2) });

// الأوضة: Z في (0,0). P: لاعبين { id, x, y, h (ارتفاع الموبايل)، face (اتجاه نظره)، aim: مين بينشّن عليه }، وT الهدف (لاعب أو 'S' غريب)
const SCEN = {
  door: () => { const A = { k: 'A', x: (rnd() - .5) * 2, y: 3 + rnd() * 3, h: 1.4 }, B = { k: 'B', x: (rnd() - .5) * 6, y: 1 + rnd() * 5, h: 1.3 }; A.face = brg(A, Z0) + gauss() * 3; A.aim = 'Z'; B.face = rnd() * 360; return { P: [A, B], T: 'A', twin: false, seen: 'part', px: rnd() < .5 ? 2 : 1, pm: 50 + rnd() * 50 }; },   // طلّة من ورا باب: إيد وموبايل باينين، والمستخبي باصص على Z
  twins: () => { const y = 2.5 + rnd() * 3, x = (rnd() - .5) * 2, A = { k: 'A', x: x - .5, y, h: 1.4 }, B = { k: 'B', x: x + .5, y: y + (rnd() - .5) * .4, h: 1.35 }, aimA = rnd() < .5, aimB = rnd() < .5; A.face = brg(A, Z0) + gauss() * 5; B.face = brg(B, Z0) + gauss() * 5 + (aimB ? 0 : 20); A.aim = aimA ? 'Z' : null; B.aim = aimB ? 'Z' : null; return { P: [A, B], T: rnd() < .5 ? 'A' : 'B', twin: true, seen: 'body', px: 2, pm: 90 }; },   // اتنين لابسين زي بعض جنب بعض (متر بينهم)
  twinsfar: () => { const A = { k: 'A', x: (rnd() - .5) * 2, y: 2 + rnd(), h: 1.4 }, B = { k: 'B', x: (rnd() - .5) * 4, y: 5 + rnd() * 2, h: 1.4 }; A.face = brg(A, Z0) + gauss() * 5; B.face = brg(B, Z0) + gauss() * 5; A.aim = rnd() < .5 ? 'Z' : null; B.aim = rnd() < .5 ? 'Z' : null; return { P: [A, B], T: rnd() < .5 ? 'A' : 'B', twin: true, seen: 'body', px: 2, pm: 90 }; },   // نفس اللبس، واحد قريب وواحد بعيد
  duel: () => { const A = { k: 'A', x: (rnd() - .5) * 6, y: 1.5 + rnd() * 6.5, h: 1.2 + rnd() * .4 }; A.face = rnd() < .85 ? brg(A, Z0) + gauss() * 10 : rnd() * 360; A.aim = turn(A.face, brg(A, Z0)) < 10 && rnd() < .6 ? 'Z' : null; return { P: [A], T: 'A', twin: false, seen: 'body', px: rnd() < .7 ? 2 : 1, pm: 40 + rnd() * 60, duel: true }; },   // دويل عادي: لاعبين اتنين، A غالبًا باصص على Z (85%) ومش دايمًا بينشّن
  duelS: () => { const A = { k: 'A', x: (rnd() - .5) * 6, y: 1.5 + rnd() * 6.5, h: 1.2 + rnd() * .4 }, S = { k: 'S', x: (rnd() - .5) * 3, y: 2 + rnd() * 4 }; A.face = rnd() < .85 ? brg(A, Z0) + gauss() * 10 : rnd() * 360; A.aim = turn(A.face, brg(A, Z0)) < 10 && rnd() < .6 ? 'Z' : null; return { P: [A, S], T: 'S', twin: false, seen: 'body', px: 2, pm: 90, duel: true }; },   // دويل وغريب معدّي واتضرب
  stranger: () => { const S = { k: 'S', x: (rnd() - .5) * 3, y: 2 + rnd() * 4 }, A = { k: 'A', x: (rnd() - .5) * 6, y: 1 + rnd() * 5, h: 1.4 }, B = { k: 'B', x: (rnd() - .5) * 6, y: 1 + rnd() * 5, h: 1.4 }; for (const q of [A, B]) { q.face = rnd() < .6 ? brg(q, Z0) + gauss() * 8 : rnd() * 360; q.aim = turn(q.face, brg(q, Z0)) < 8 ? 'Z' : null; } return { P: [A, B, S], T: 'S', twin: false, seen: 'body', px: 2, pm: 90 }; },   // حد مش بيلعب معدّي (مكان خاص)
};
const Z0 = { x: 0, y: 0, h: 1.4 };
// الحكم «قبل» على نفس الطلقة: 0.9.2 وهـ2
function before(sc) {
  const t = sc.T, other = sc.P.find(q => q.k !== t && q.k !== 'S')?.k;
  const v092 = sc.T === 'S' ? 'wrong' : sc.seen === 'part' ? 'lost' : sc.twin ? (rnd() < .5 ? 'ok' : 'wrong') : 'ok';   // التوأم بالقرعة، والغريب في الخاص بيتحسب أعلى لاعب، والإيد لوحدها «مش معانا»
  const h2 = sc.T === 'S' ? 'lost' : sc.seen === 'part' ? 'lost' : sc.twin ? 'lost' : 'ok';   // مش واضح = معلّقة ثم «مش متأكد» (اللون ساكت، مفيش ذاكرة في السيناريو)
  return { v092, h2, other };
}
// موبايل O بيشوف Z؟ باصص ناحيته (±32°، نص زاوية الكاميرا) وعلى أقل من 8م، وعينه بتتعرّف عليه بنسبة ERR.id
function sightOf(O) {
  if (!O.h || turn(O.face, brg(O, Z0)) > 32 || dist(O, Z0) > 8 || rnd() > ERR.id) return null; const d = dist(O, Z0);
  return { el: Math.atan2(Z0.h - O.h, d) * D + gauss() * ERR.el, az: rnd() < ERR.noAz ? null : (brg(O, Z0) + gauss() * ERR.az + (rnd() - .5) * 2 * ERR.azb + 720) % 360, d: d * (1 + gauss() * ERR.d) };
}
// عين الضارب: كام شخص مش متعرّف عليه في الكادر (±32°) وبُعده قريب من بُعد الهدف، بأخطاء الكاشف
function ncOf(sc, T, sd) {
  // بُعد الشخص التاني بتقدير العين (نفس غلط البُعد)، والسماح «نفس البُعد» = سماح الحَكَم × ERR.ncTol
  const fov = brg(Z0, T), k = ERR.ncTol || 1; let n = 1; for (const q of sc.P) { if (q === T || turn(brg(Z0, q), fov) > 32) continue; const e = dist(Z0, q) * (1 + gauss() * ERR.d); if (Math.abs(e - sd) <= k * Math.max(SEE.near, SEE.part * Math.max(e, sd)) && rnd() >= ERR.ncMiss) n++; }
  return n + (rnd() < ERR.ncFalse ? 1 : 0);
}

const RULE = { final: { strict: true, dir: true, cand: true, duel: true, aim: 2 }, weighted: { strict: false, dir: false, cand: false, duel: false, aim: 6 } };   // final = الحَكَم دلوقتي. weighted = الاقتراح الأول (×6 يحسم، من غير nc ولا اتجاه)
async function run(name, model, rn) {
  const rule = RULE[rn]; reg.clear(); Object.assign(net, model); EYE2.two = true; const keepSEE = { ...SEE }; Object.assign(SEE, { strict: rule.strict, dir: rule.dir, nc: rule.cand ? 1 : 9, duel: rule.duel, aim: rule.aim, link: 0 });
  const H = new N.Room(() => { }), code = await H.host('Z'), duel = name.startsWith('duel'); const G = duel ? { A: new N.Room(() => { }) } : { A: new N.Room(() => { }), B: new N.Room(() => { }) };   // الدويل: لاعبين اتنين بس في الغرفة
  for (const [k, g] of Object.entries(G)) await g.join(code, k); const idOf = { Z: 'host', A: G.A.id, B: G.B?.id };
  await sleep(300); H.send({ t: 'place', place: 'private' }); await sleep(100); H.begin(); await sleep(300); H.t0 = H.tw = Date.now() - 1; H.send({ t: 'gun', w: 'kaser' });
  const out = { ok: 0, wrong: 0, lost: 0, why: {}, b092: { ok: 0, wrong: 0, lost: 0 }, h2: { ok: 0, wrong: 0, lost: 0 } }, ev = [];
  H.on = m => { if (m.t === 'hp' && m.from === 'host' && !m.heal) ev.push(m); if (m.t === 'nope') ev.push(m); };
  for (let i = 0; i < NSHOT; i++) {
    const sc = SCEN[name](), b = before(sc); out.b092[b.v092]++; out.h2[b.h2]++;
    for (const p of Object.values(H.players)) Object.assign(p, { hp: 100, sh: 0, alive: true, safe: 0, hidden: 0 });   // كل طلقة من الأول
    // الشهود: كل لاعب بيبعت اللي شايفه 5/ث لحد ما الطلقة تخلص
    const W = sc.P.filter(q => q.h), seen = Object.fromEntries(W.map(q => [q.k, sightOf(q)]));
    let live = true; const tick = async () => { while (live) { for (const q of W) { const s = seen[q.k], g = G[q.k]; g.sight({ a: q.aim ? idOf[q.aim] : null, l: s ? [{ id: 'host', ...s, ms: 60 }] : [] }); g.alive(); } await sleep(200); } }; tick();
    await sleep(250 + rnd() * 200);
    // الطلقة: Z بيقيس الهدف بأخطائه
    const T = sc.P.find(q => q.k === sc.T), d = dist(Z0, T), shot = { pt: Math.atan2((T.h ?? 1.5) - .2 - Z0.h, d) * D + gauss() * ERR.pt, hd: rnd() < ERR.noAz ? null : (brg(Z0, T) + gauss() * ERR.az + (rnd() - .5) * 2 * ERR.azb + 720) % 360, dist: +(d * (1 + gauss() * ERR.d)).toFixed(1), px: sc.px, pm: Math.round(sc.pm) };
    shot.nc = ncOf(sc, T, shot.dist);   // عين الضارب: كام شخص مش متعرّف عليه في الكادر وبُعده قريب، بأخطاء الكاشف
    const t0 = pnow(); let id = null, why = 'nosee';
    while (pnow() - t0 < 1200) {   // الضربة المعلّقة: بيستنى شهادة حوالين وقت الطلقة
      const rows = H.eyes(t0).map(e => ({ id: e.id, el: e.el, az: e.az, d: e.d, a: e.a })); if (!pixOk(shot.px, shot.pm)) { why = 'px'; break; } if (shot.nc > SEE.nc) { why = 'crowd'; break; }
      const p = pick(witnesses(shot, rows), () => false, rule.strict); if (p.id) { id = p.id; break; } why = p.why; if (p.why === 'twin') break; await sleep(60);
    }
    const n0 = ev.length; if (id) { H.send({ t: 'hit', target: id, w: 'kaser', zone: 'body', part: 'chest', n: 1, dist: shot.dist, hd: shot.hd == null ? null : Math.round(shot.hd), lock: 'see', pt: +shot.pt.toFixed(1), px: shot.px, pm: shot.pm, nc: shot.nc, age: Math.round(pnow() - t0), k: i }); await sleep(30); }
    live = false; await sleep(250);
    const got = ev.slice(n0).find(m => m.t === 'hp'), no = ev.slice(n0).find(m => m.t === 'nope');
    const truth = sc.T === 'S' ? null : idOf[sc.T];
    if (got) { if (got.id === truth) out.ok++; else out.wrong++; } else { out.lost++; const k = no ? 'ref:' + no.why : 'eye:' + why; out.why[k] = (out.why[k] || 0) + 1; }
    H.last = {};
  }
  for (const r of [H, ...Object.values(G)]) r.close(); await sleep(200); EYE2.two = false; Object.assign(SEE, keepSEE); return out;
}
// الحجم: 4 لاعبين في ماتش 3 ثواني، كل واحد شايف التلاتة التانيين (7: sight 5/ث) قصاد 6 (sway بس)
async function bytes(on) {
  reg.clear(); Object.assign(net, { delay: [1, 1], loss: 0 }); EYE2.two = on; const wires = [], rc = Peer.prototype.connect; Peer.prototype.connect = function (id) { const a = rc.call(this, id); wires.push(a); return a; };
  const H = new N.Room(() => { }), code = await H.host('h'), L = [H]; for (const n of ['a', 'b', 'c']) { const g = new N.Room(() => { }); await g.join(code, n); L.push(g); } await sleep(300); H.rules.sway = true; H.begin(); await sleep(100); H.t0 = H.tw = Date.now() - 1; await sleep(300);   // من غير العدّ التنازلي
  const sz = () => wires.reduce((s, w) => [s[0] + w.log.reduce((t, m) => t + JSON.stringify(m).length, 0), s[1] + w.other.log.reduce((t, m) => t + JSON.stringify(m).length, 0)], [0, 0]);
  // log بيسجّل الرسايل مفكوكة من up بس: الحجم هنا لكل رسالة. الغلاف ({"t":"pulse","m":[]}) حوالي 20 بايت لكل نبضة زيادة على الاتنين
  const s0 = sz(), t0 = Date.now(); while (Date.now() - t0 < 3000) { for (const r of L) { r.send({ t: 'sway', hd: 100, pt: -3, rl: 2, a: 10, s: 1 }); if (on) r.sight({ a: L[(L.indexOf(r) + 1) % 4].id, l: L.filter(x => x !== r).map(x => ({ id: x.id, el: -2.3, az: 123, d: 3.4, ms: 50 })) }); } await sleep(50); }
  const s1 = sz(), sec = (Date.now() - t0) / 1000; Peer.prototype.connect = rc; for (const r of L) r.close(); await sleep(200); EYE2.two = false;
  return { up: Math.round((s1[0] - s0[0]) / sec / 3), down: Math.round((s1[1] - s0[1]) / sec / 3) };   // بايت/ث لكل وصلة ضيف
}

if (process.argv.includes('--bytes')) { const b6 = await bytes(false), b7 = await bytes(true); console.log(JSON.stringify({ p6: b6, p7: b7 })); process.exit(0); }
// --gate (مراجعة Fable بند 9): الحَكَم دلوقتي (judge: حدّين وknown وalt والميت الواقف) قصاد نسخة 2 (بالوزن ×6) ونسخة 3 (صارم+nc+اتجاه) على كل السيناريوهات، بأخطاء --real.
// العين هنا: بتعرف اللي في كادرها ولونه مختلف (known، 90%)، وبتعرف الشبيه (alt = كل اللي لابسين زي الهدف)، وبتقترح الهدف بأعلى وزن (pick بالوزن)، والحَكَم بيحكم.
// nc: المش متعرّف عليهم بس (تعريف واحد مع الواجهة، بند 3-ج)، و«نفس البُعد» ×ncTol. الطلّة: صندوق ناقص = بُعد الضارب ×2..2.5، والعين بتعلّم dq في 90% منها (بند 5). البوابة: لاعب غلط ≤ 1% في كل سيناريو
if (process.argv.includes('--gate')) {
  const GUEST = +(arg('guest') || 0), M = +(arg('m') || 6000), miss = arg('miss') != null ? +arg('miss') : ERR.ncMiss; Object.assign(ERR, { ncMiss: miss });
  const twin = f => () => { const c = f(); for (const q of c.P) if (q.k !== 'S') q.alike = true; return c; };
  const G = {
    door: () => ({ ...SCEN.door(), part: true }),
    doorAim: () => { const c = SCEN.door(), C = { k: 'C', x: (rnd() - .5) * 6, y: 1 + rnd() * 5, h: 1.4 }; C.face = brg(C, Z0) + gauss() * 5; C.aim = 'Z'; c.P.push(C); return { ...c, part: true }; },   // طلّة ولاعب تالت بينشّن على الضارب
    twins: twin(SCEN.twins), twinsfar: twin(SCEN.twinsfar),
    twinBack: () => { const A = { k: 'A', x: (rnd() - .5) * 2, y: 2.5 + rnd() * 3, h: 1.4, alike: true }, B = { k: 'B', h: 1.4, alike: true }; const b = brg(Z0, A) + (rnd() < .5 ? -1 : 1) * (40 + rnd() * 40), r = 2 + rnd() * 4; B.x = Math.sin(b / D) * r; B.y = Math.cos(b / D) * r; A.face = brg(A, Z0) + 180; B.face = brg(B, Z0) + gauss() * 5; B.aim = 'Z'; return { P: [A, B], T: 'A', twin: true, seen: 'body', px: 2, pm: 90 }; },   // الهدف ضهره للضارب، وأخوه برّه الكادر بينشّن عليه
    twinDead: () => { const c = twin(SCEN.twins)(); c.T = 'A'; c.P.find(q => q.k === 'B').dead = true; return c; },   // أخوه ميت واقف جنبه (الميت بيبعت view)
    duel: SCEN.duel, duelS: SCEN.duelS, stranger: SCEN.stranger,
  };
  const inFov = (T, q) => turn(brg(Z0, q), brg(Z0, T)) <= 32;
  const one = (c, rule) => {
    const T = c.P.find(q => q.k === c.T), d = dist(Z0, T), zb = (rnd() - .5) * 2 * ERR.azb, dq = !!c.part && rnd() < .9;
    const shot = { pt: Math.atan2((T.h ?? 1.5) - .2 - Z0.h, d) * D + gauss() * ERR.pt, hd: rnd() < ERR.noAz ? null : (brg(Z0, T) + gauss() * ERR.az + zb + 720) % 360, dist: d * (c.part ? 2 + rnd() * .5 : 1 + gauss() * ERR.d), px: c.px, pm: c.pm, duel: !!c.duel, dq };
    const known = new Set(c.P.filter(q => q !== T && q.h && !q.alike && !q.dead && inFov(T, q) && rnd() < .9).map(q => q.k)), alt = c.P.filter(q => q.alike).map(q => q.k);   // العين مابتعرفش مين فيهم الهدف: كل الشبيهين
    const fov = brg(Z0, T), k = ERR.ncTol || 1; let nc = 1; for (const q of c.P) { if (q === T || known.has(q.k) || !inFov(T, q)) continue; const e = dist(Z0, q) * (1 + gauss() * ERR.d); if ((dq || Math.abs(e - shot.dist) <= k * Math.max(SEE.near, SEE.part * Math.max(e, shot.dist))) && rnd() >= ERR.ncMiss) nc++; } shot.nc = nc + (rnd() < ERR.ncFalse ? 1 : 0);
    const rows = c.P.filter(q => q.h).map(q => { const v = sightOf(q); return v && rnd() < .95 ? { id: q.k, ...v, a: q.aim === 'Z' ? true : null, dead: !!q.dead } : null; }).filter(Boolean);
    if (!pixOk(shot.px, shot.pm)) return 'lost'; if (c.T === 'S' && GUEST && rnd() < GUEST) return 'lost';   // --guest: الضيف اتصوّر والعين بتعرفه (مسار د) فمابتبعتش
    if (rule !== 'now') shot.dq = false;   // النسخ القديمة مافيهاش dq
    if (rule === 'v2') { Object.assign(SEE, { aim: 6, dir: false, duel: false }); const p = pick(witnesses(shot, rows.filter(r => !r.dead)), () => false, false); Object.assign(SEE, { aim: 2, dir: true, duel: true }); return !p.id ? 'lost' : p.id === c.T ? 'ok' : 'wrong'; }
    if (rule === 'v3') { if (shot.nc > 1) return 'lost'; const L = witnesses(shot, rows.filter(r => !r.dead)).filter(x => x.w > 0); return L.length !== 1 ? 'lost' : L[0].id === c.T ? 'ok' : 'wrong'; }
    const prop = witnesses(shot, rows.filter(r => !r.dead && !known.has(r.id))).find(x => x.w > 0)?.id; if (!prop) return 'lost';   // العين بتقترح، والحَكَم بيحكم
    const v = judge(shot, prop, rows, { known, alt }); return !v.id ? 'lost' : v.id === c.T ? 'ok' : 'wrong';
  };
  const cols = { v2: 'نسخة 2 (بالوزن ×6)', v3: 'نسخة 3 (صارم+nc+اتجاه)', now: 'الحَكَم دلوقتي (judge)' };
  console.log(`--gate: ${M} طلقة لكل خانة، أخطاء ${JSON.stringify(ERR)}. صح/غلط/ضاع %. البوابة: غلط ≤ 1% (عمود الحَكَم دلوقتي). محاكاة على الماك، مش موبايل`);
  console.log('| السيناريو | ' + Object.values(cols).join(' | ') + ' | البوابة |'); console.log('|---|---|---|---|---|');
  let fail = 0;
  for (const [n, f] of Object.entries(G)) {
    const row = []; let w = 0;
    for (const r of Object.keys(cols)) { const o = { ok: 0, wrong: 0, lost: 0 }; for (let i = 0; i < M; i++) o[one(f(), r)]++; row.push(`${(100 * o.ok / M).toFixed(1)}/${(100 * o.wrong / M).toFixed(1)}/${(100 * o.lost / M).toFixed(1)}`); if (r === 'now') w = 100 * o.wrong / M; }
    if (w > 1) fail++; console.log(`| ${n} | ${row.join(' | ')} | ${w <= 1 ? 'عدّى' : 'وقع'} |`);
  }
  console.log(fail ? `البوابة: ${fail} سيناريو فوق 1%` : 'البوابة: كله ≤ 1%'); process.exit(0);
}
// --sens: حساسية «لاعب غلط» لأخطاء nc (تفويت × شبح)، بالحَكَم الحالي وباقي الأخطاء الواقعية. offline
if (process.argv.includes('--sens')) {
  const M = +(arg('m') || 8000), miss = [.1, .05, .02, .01, 0], ghost = [.05, .02, 0], sc = (arg('only') || 'twins,stranger,door').split(',');
  Object.assign(ERR, { d: .3, azb: 20 }); console.log(`حساسية nc: ${M} طلقة لكل خانة، الحَكَم الحالي، أخطاء واقعية. الخانة: لاعب غلط % (صح %). محاكاة على الماك، مش موبايل`);
  for (const s of sc) {
    console.log(`\n${s}\n| تفويت nc \\ شبح | ` + ghost.map(g => g * 100 + '%').join(' | ') + ' |\n|---' + '|---'.repeat(ghost.length) + '|');
    for (const m of miss) {
      const row = [];
      for (const g of ghost) {
        Object.assign(ERR, { ncMiss: m, ncFalse: g }); const o = { ok: 0, wrong: 0 };
        for (let i = 0; i < M; i++) {
          const c = SCEN[s](), T = c.P.find(q => q.k === c.T), d = dist(Z0, T), zb = (rnd() - .5) * 2 * ERR.azb;
          const shot = { pt: Math.atan2((T.h ?? 1.5) - .2 - Z0.h, d) * D + gauss() * ERR.pt, hd: rnd() < ERR.noAz ? null : (brg(Z0, T) + gauss() * ERR.az + zb + 720) % 360, dist: d * (1 + gauss() * ERR.d), px: c.px, pm: c.pm, duel: !!c.duel };
          shot.nc = ncOf(c, T, shot.dist);
          const rows = c.P.filter(q => q.h).map(q => { const v = sightOf(q); return v && rnd() < .95 ? { id: q.k, ...v, a: q.aim === 'Z' ? true : null } : null; }).filter(Boolean);
          const p = pixOk(shot.px, shot.pm) && shot.nc <= SEE.nc ? pick(witnesses(shot, rows), () => false) : {}; if (p.id === c.T) o.ok++; else if (p.id) o.wrong++;
        }
        row.push(`${(100 * o.wrong / M).toFixed(1)} (${(100 * o.ok / M).toFixed(1)})`);
      }
      console.log(`| ${m * 100}% | ${row.join(' | ')} |`);
    }
  }
  console.log(`\ntwins: سماح «نفس البُعد» في nc (× سماح الحَكَم) قصاد التفويت، شبح 2%. لاعب غلط % (صح %)\n| تفويت \\ السماح | ×1 | ×1.5 | ×2 |\n|---|---|---|---|`);
  for (const m of miss) { const row = []; for (const k of [1, 1.5, 2]) { Object.assign(ERR, { ncMiss: m, ncFalse: .02, ncTol: k }); const o = { ok: 0, wrong: 0 };
    for (let i = 0; i < M; i++) { const c = SCEN.twins(), T = c.P.find(q => q.k === c.T), d = dist(Z0, T), zb = (rnd() - .5) * 2 * ERR.azb; const shot = { pt: Math.atan2(T.h - .2 - Z0.h, d) * D + gauss() * ERR.pt, hd: rnd() < ERR.noAz ? null : (brg(Z0, T) + gauss() * ERR.az + zb + 720) % 360, dist: d * (1 + gauss() * ERR.d), px: c.px, pm: c.pm }; shot.nc = ncOf(c, T, shot.dist);
      const rows = c.P.map(q => { const v = sightOf(q); return v && rnd() < .95 ? { id: q.k, ...v, a: q.aim === 'Z' ? true : null } : null; }).filter(Boolean); const p = shot.nc <= SEE.nc ? pick(witnesses(shot, rows), () => false) : {}; if (p.id === c.T) o.ok++; else if (p.id) o.wrong++; }
    row.push(`${(100 * o.wrong / M).toFixed(1)} (${(100 * o.ok / M).toFixed(1)})`); } console.log(`| ${m * 100}% | ${row.join(' | ')} |`); }
  ERR.ncTol = 1; process.exit(0);
}
// --offline: نفس السيناريوهات والحساسات من غير شبكة، بقواعد two.js الحقيقية (SEE بيتغيّر لكل عمود)، على آلاف الطلقات
if (process.argv.includes('--offline')) {
  const M = +(arg('m') || 4000), base = { strict: true, dir: true, nc: 1, link: 0, duel: true, face: 35, aim: 2 };
  const rules = { 'بالوزن ×6 (نسخة 2)': { strict: false, dir: false, nc: 9, duel: false, aim: 6 }, 'صارم+nc+اتجاه، من غير إرخا الدويل': { duel: false }, 'الحَكَم دلوقتي (+دويل مرخي)': {}, 'ربط ±35°': { dir: false, nc: 9, link: 35 }, 'ربط ±20°': { dir: false, nc: 9, link: 20 }, 'ربط ±20°+nc': { dir: false, link: 20 } };
  const keepSEE = { ...SEE }, pc = o => `${(100 * o.ok / M).toFixed(1)}/${(100 * o.wrong / M).toFixed(1)}/${(100 * o.lost / M).toFixed(1)}`;
  console.log(`offline${process.argv.includes('--real') ? ' (أخطاء واقعية --real)' : ''}: ${M} طلقة لكل خانة. صح/غلط/ضاع %. ERR ${JSON.stringify(ERR)}. محاكاة على الماك، مش موبايل`);
  console.log('| السيناريو | 0.9.2 | هـ2 من غير شهادة | ' + Object.keys(rules).join(' | ') + ' |'); console.log('|---|---|---' + '|---'.repeat(Object.keys(rules).length) + '|');
  for (const s of Object.keys(SCEN)) {
    const row = [], B = { v092: { ok: 0, wrong: 0, lost: 0 }, h2: { ok: 0, wrong: 0, lost: 0 } }; for (let i = 0; i < M; i++) { const b = before(SCEN[s]()); B.v092[b.v092]++; B.h2[b.h2]++; }
    row.push(pc(B.v092), pc(B.h2));
    for (const r of Object.values(rules)) {
      Object.assign(SEE, base, r); const o = { ok: 0, wrong: 0, lost: 0 };
      for (let i = 0; i < M; i++) {
        const sc = SCEN[s](), T = sc.P.find(q => q.k === sc.T), d = dist(Z0, T), zb = (rnd() - .5) * 2 * ERR.azb;
        const shot = { pt: Math.atan2((T.h ?? 1.5) - .2 - Z0.h, d) * D + gauss() * ERR.pt, hd: rnd() < ERR.noAz ? null : (brg(Z0, T) + gauss() * ERR.az + zb + 720) % 360, dist: d * (1 + gauss() * ERR.d), px: sc.px, pm: sc.pm, duel: !!sc.duel };
        shot.nc = ncOf(sc, T, shot.dist);
        const rows = sc.P.filter(q => q.h).map(q => { const v = sightOf(q); return v && rnd() < .95 ? { id: q.k, ...v, a: q.aim === 'Z' ? true : null } : null; }).filter(Boolean);
        const p = pixOk(shot.px, shot.pm) && shot.nc <= SEE.nc ? pick(witnesses(shot, rows), () => false) : {}; if (!p.id) o.lost++; else if (p.id === sc.T) o.ok++; else o.wrong++;
      }
      row.push(pc(o));
    }
    console.log(`| ${s} | ${row.join(' | ')} |`);
  }
  Object.assign(SEE, keepSEE); process.exit(0);
}
const nets = { lan: { delay: [20, 40], loss: 0, model: 'reliable' }, slow: { delay: [150, 250], loss: .15, model: 'reliable' } };
const R = {}; console.log(`محاكاة على الماك، مش موبايل. ${NSHOT} طلقة لكل خانة. أخطاء الحساسات: ${JSON.stringify(ERR)}`);
console.log('| السيناريو | النت | 0.9.2 صح/غلط/ضاع | هـ2 من غير شهادة | PROTO 7 (الحَكَم دلوقتي) | PROTO 7 بالوزن (×6، الاقتراح الأول) | أسباب «مش متأكد» |'); console.log('|---|---|---|---|---|---|---|');
const f = o => `${o.ok}/${o.wrong}/${o.lost}`;
const ONLY = arg('only')?.split(','), NETS = arg('nets')?.split(',');
for (const s of Object.keys(SCEN).filter(k => !ONLY || ONLY.includes(k))) for (const n of Object.keys(nets).filter(k => !NETS || NETS.includes(k))) {
  const a = await run(s, nets[n], 'final'), b = await run(s, nets[n], 'weighted'); R[s + '/' + n] = { strict: a, weighted: b };
  console.log(`| ${s} | ${n} | ${f(a.b092)} | ${f(a.h2)} | ${f(a)} | ${f(b)} | ${Object.entries(a.why).map(([k, v]) => k + ' ' + v).join('، ')} |`);
}
const b6 = await bytes(false), b7 = await bytes(true); R.bytes = { p6: b6, p7: b7 };
console.log(`الحجم لكل وصلة ضيف (4 لاعبين، بايت/ث، محتوى الرسايل): PROTO 6 طالع ${b6.up} نازل ${b6.down} · PROTO 7 طالع ${b7.up} نازل ${b7.down} (زيادة ${b7.up - b6.up + b7.down - b6.down})`);
if (arg('json')) (await import('node:fs')).writeFileSync(arg('json'), JSON.stringify(R, null, 1));
setTimeout(() => process.exit(0), 100);
