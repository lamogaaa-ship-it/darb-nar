// جزء المتصفح بتاع tests/whostatic.mjs: كود اللعبة نفسه (Detector وSharp وCue وlook.js من js/) على صور ثابتة. مفيش نموذج هنا، ومفيش تعديل في js/.
// الصفحة بتتفتح من السيرفر وبتعمل import('/tests/whostatic.page.js'). كله على الماك مش موبايل.
//
// طريقة التسمية (--who): 'old' = look.js زي 0.9.1 (signature وscore وdecide وamong من غير ما نلمس حاجة). أي مسار تاني (مثلًا /tests/who/new.js) بيتعمله import، وبيصدّر:
//   export async function install(env)            env = { det, cue, X, SHARP, EYE2, Cue, average, gun }: يركّب نفسه على det.identify أو det.which أو Cue.prototype.who حسب ما يحتاج
//   export async function enroll(shots, env)       اختياري: shots = [{ people, o }] لقطات اللوبي (o: الشخص اللي في نص الكادر بعد الكشف). بيرجّع الموديل اللي هيتحط في roster[i].sig
//   export function before(cfg, env, scene)        اختياري: قبل كل طلقة، cfg = { role, N, place, ids, me }، وscene = { q, f, part, light }
//   export async function shot(o, env)             اختياري: في التصوير، والكادر لسه موجود (o الشخص اللي في النص). اللي بترجّعه بيتحط في shots[i].x لـenroll
//   export function after(row, cfg, env)           اختياري: بعد كل طلقة. اللي بترجّعه (object) بيتضاف على صف النتيجة (للتظبيط من غير ما نعيد)
// الباقي (الصور، الحكم بالبكسل، اللقطات، القياس) نفس الكود لأي طريقة، فالأرقام قابلة للمقارنة.

import { mixIds } from '/tests/who/mix.js';
const VW = 1280, VH = 720, DIST = 3, TALL = 1.7, CURTAIN = '#5b4a3a';

// الأجزاء: R الجزء الباين من الصندوق (نسب من الصندوق)، vis نسبة المساحة الباينة، aim مكان العلامة
export const PARTS = {
  full: { vis: 1 },
  head: { vis: .3 },     // راس وكتاف: أول 30% من الصندوق من فوق
  lower: { vis: .5 },    // نص تحتاني
  arm: { vis: .25 },     // دراع: ربع العرض من ناحية واحدة
};
export const LIGHTS = ['same', 'warm', 'cool', 'x0.5', 'x0.25', 'noise', 'clip', 'night'];   // night: ضلمة حقيقية (×0.08 وضوضاء): اللعبة بترجع فيها لـ0.8 (luma تحت 55)

const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const LIN = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2));

export async function run(cfg) {
  const FL = await import('/js/eye/flags.js'), { EYE2 } = FL; EYE2.pixel = true; EYE2.fast = FL.eyeWant.fast = false; EYE2.part = FL.eyeWant.part = !!cfg.part;   /* eyeWant: بقايمة EYE_PRIVATE مليانة eyeRoom بيفتح fast/part في الخاص، والاختبار عايز القيم دي بالظبط */ EYE2.pair = !!cfg.pair; EYE2.zoom = !!cfg.zoom; EYE2.aim = !!cfg.aimon;
  const { score } = await import('/js/look.js'), { Detector, average } = await import('/js/detect.js'), { focalOf, CW } = await import('/js/lens.js'), X = await import('/js/eye/pixel.js'), { SHARP } = await import('/js/eye/sharp.js'), { Cue } = await import('/js/eye/cue.js'), { byId } = await import('/js/weapons.js');
  const F = focalOf(VW, VH), gun = byId.kaser, random = Math.random, rnd = mulberry(7), post = cfg.post || (l => window.__save(l));
  const canvas = (w, h, o) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', o)]; };
  const [V, x] = canvas(VW, VH, { willReadFrequently: true }); V.videoWidth = VW; V.videoHeight = VH;

  // ---------- الصورة: الشخص على 3 متر، العلامة في النص، الجزء المخفي ستارة، والنور بالحساب ----------
  function relight(name, seed) {
    if (name === 'same') return; const d = x.getImageData(0, 0, VW, VH), a = d.data, r = mulberry(seed);
    const G = { warm: [1.25, 1, .72], cool: [.76, 1, 1.28], 'x0.5': [.5, .5, .5], 'x0.25': [.25, .25, .25], night: [.08, .08, .08], noise: [1, 1, 1], clip: [2.4, 2.4, 2.4] }[name], K = 1 / 2.2;
    for (let i = 0; i < a.length; i += 4) for (let c = 0; c < 3; c++) {
      let v = Math.pow(Math.min(1, LIN[a[i + c]] * G[c]), K) * 255;
      if (name === 'noise') v += (r() + r() + r() - 1.5) * 2 * 17;          // ضوضاء حساسية عالية: انحراف قياسي حوالي 17 على 255
      else if (name === 'x0.25') v += (r() + r() + r() - 1.5) * 2 * 4;
      else if (name === 'night') v += (r() + r() + r() - 1.5) * 2 * 8;      // الضلمة بتجيب معاها ضوضاء صغيرة
      a[i + c] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
    x.putImageData(d, 0, 0);
  }
  function paint(im, box, part, light, seed, side = 1) {
    const [bx, by, bw, bh] = box, s = TALL * F / DIST / bh, cx = bx + bw / 2; let ax = cx, ay = by + bh * .4; const hide = [], m = Math.max(4, bw * .04);
    if (part === 'head') { ay = by + bh * .07; hide.push([bx - m, by + bh * .3, bw + 2 * m, bh * .7 + m]); }
    else if (part === 'lower') { ay = by + bh * .72; hide.push([bx - m, by - m, bw + 2 * m, bh * .5 + m]); }
    else if (part === 'arm') { const w = bw * .25; ax = side > 0 ? bx + bw - w * .45 : bx + w * .45; ay = by + bh * .42; hide.push(side > 0 ? [bx - m, by - m, bw - w + m, bh + 2 * m] : [bx + w, by - m, bw - w + m, bh + 2 * m]); }
    const w = im.width, h = im.height, a = VW / 2 - ax * s, b = VH / 2 - ay * s, ww = w * s, hh = h * s;
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.imageSmoothingQuality = 'high'; x.fillStyle = '#808080'; x.fillRect(0, 0, VW, VH);
    if (a > 0) x.drawImage(im, 0, 0, 1, h, 0, b, a, hh); if (a + ww < VW) x.drawImage(im, w - 1, 0, 1, h, a + ww, b, VW - a - ww, hh); if (b > 0) x.drawImage(im, 0, 0, w, 1, a, 0, ww, b); if (b + hh < VH) x.drawImage(im, 0, h - 1, w, 1, a, b + hh, ww, VH - b - hh);
    for (const [sx, sy, dx, dy, dw, dh] of [[0, 0, 0, 0, a, b], [w - 1, 0, a + ww, 0, VW - a - ww, b], [0, h - 1, 0, b + hh, a, VH - b - hh], [w - 1, h - 1, a + ww, b + hh, VW - a - ww, VH - b - hh]]) if (dw > 0 && dh > 0) x.drawImage(im, sx, sy, 1, 1, dx, dy, dw, dh);
    x.drawImage(im, a, b, ww, hh);
    for (const [hx, hy, hw, hhh] of hide) { x.fillStyle = CURTAIN; x.fillRect(a + hx * s, b + hy * s, hw * s, hhh * s); x.fillStyle = '#7a6550'; x.fillRect(a + hx * s, b + hy * s, hw * s, Math.max(2, 3 * s)); }
    relight(light, seed);
  }

  // ---------- اللعبة: Detector واحد، والموديلات كلها (أو من غير multiclass للدرجة الخفيفة) ----------
  SHARP.warm = SHARP.quiet = 1e9; SHARP.hold = 0; SHARP.every = 4000; X.PIX.limit = X.PIX.slow = 1e9;
  const det = new Detector(V); await det.load(); const cue = await det.pix(); if (!cue?.start) throw new Error('sharp مااتحمّلش');
  if (cfg.tier === 'light') cue.ban.add('mul');
  det.early(); cue.start(); det.room = () => ({ place: 'private', down: [] }); det.roster = []; const v08 = new Cue(det);
  for (const t = performance.now(); !(cue.have.det && cue.have.sel && (cue.have.mul || cfg.tier === 'light'));) { if (performance.now() - t > 120000 || [...cue.ban].some(n => n !== 'mul' || cfg.tier !== 'light')) throw new Error('الموديلات: ' + [...cue.ban]); cue.pump(); await new Promise(r => setTimeout(r, 30)); }
  console.log('# موديلات ' + JSON.stringify(Object.values(cue.have).map(h => [h.name, h.delegate, Math.round(h.ms)])) + ' tier=' + cue.tier);
  const env = { det, cue, X, SHARP, EYE2, Cue, average, gun };
  const ad = cfg.who && cfg.who !== 'old' ? await import(cfg.who) : null; if (ad?.install) await ad.install(env);

  const wipe = () => { Object.assign(cue, { plate: null, lastBig: null, jobs: [], tank: null, dwell: null, lastJob: -1e9, scanAt: -1e9 }); if (cue.v08) Object.assign(cue.v08, { jobs: [], tank: null, past: [...(cue.past || [])], bad: 0 }); };
  const fresh = () => { const t = performance.now(), d = t - det.at; det.at = t; for (const k of det.tracks) k.at += d; for (const k of cue.past || []) k.at += d; };
  const settleScene = async turns => {
    while (det.busy) await new Promise(r => setTimeout(r, 2));
    Object.assign(det, { people: [], tracks: [], aim: null, at: 0, ci: 0, miss: 0, times: [], boxes: [], scanAt: -1e9, lost: 0 }); cue.past = []; wipe(); Object.assign(cue, { pre: null, preAt: -1e9, bareAt: null }); det.drift = null;   // السؤال المقدّم (s16) لكل صورة، مش لكل طلقة
    for (let fr = 0; fr < turns; fr++) { det.last = -1e9; await det.step(performance.now()); }
  };
  const fire = async () => {
    for (let i = 0; !cue.on && cfg.tier !== 'old' || det.busy || det.checking; i++) { if (i > 3000) throw new Error('الحكم مش جاهز: ' + JSON.stringify([cue.tier, [...cue.ban], det.busy, det.checking, cue.bad])); cue.pump(); await new Promise(r => setTimeout(r, 10)); }
    return new Promise((ok, no) => {
      const dog = setTimeout(() => no(new Error('طلقة من غير رد: ' + JSON.stringify([cue.tier, cue.jobs.length, det.busy, det.checking, cue.bad]))), 20000), t = performance.now(), Q = [0, 0]; Math.random = () => Q.length ? Q.shift() : 0;
      const res = h => { clearTimeout(dog); Math.random = random; const st = !h ? 'air' : h.why === 'cover' ? 'cover' : h.who ? 'hit' : h.status || 'none'; ok({ st, id: h?.who?.id ?? null, zone: h?.zone ?? null, by: h?.by ?? null, ms: Math.round(performance.now() - t), ...(st === 'air' ? { air: airOf() } : {}) }); };
      if (!cue.fire(gun, 0, res)) res(null); Math.random = random;
    });
  };
  // الحكم بالبكسل ماشافش شخص: كان فيه صندوق شخص (من الكاشف) على العلامة والماسك ماشافهوش ('mask')، ولا الكاشف لقى صناديق مش على العلامة ('box')، ولا الكاشف مالقاش ولا شخص في القصّة ('none': الحكم مالوش box، sharp.js مابيحطّش boxes)
  const airOf = () => { const P = cue.plate; if (!P?.boxes) return 'none'; const x = P.vw / 2, y = P.vh / 2; return P.boxes.some(b => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) ? 'mask' : 'box'; };
  // 0.8 على الدرجة الأضعف (tier=old): الكشف العادي ثم قصّتين Cue، زي hit-game
  const oldFire = async () => {
    const t = performance.now(); let n = 0; Math.random = () => 0; try {
      Object.assign(v08, { jobs: [], tank: null, past: [...(cue.past || [])], bad: 0 }); fresh(); let h = det.shoot(gun, 0);
      if (!h) { while (det.busy || det.checking) await new Promise(r => setTimeout(r, 2)); fresh(); h = await new Promise((ok, no) => { const i = setInterval(() => v08.pump(), 15), T = setTimeout(() => { clearInterval(i); no(new Error('قصّة 0.8 علّقت')); }, 10000), end = v => { clearInterval(i); clearTimeout(T); ok(v); }; if (!v08.fire(gun, 0, end)) end(null); }); }
      return { st: !h ? 'air' : h.why === 'cover' ? 'cover' : h.who ? 'hit' : h.status || 'none', id: h?.who?.id ?? null, zone: h?.zone ?? null, by: 'old', ms: Math.round(performance.now() - t) };
    } finally { Math.random = random; }
  };

  // ---------- الصور ----------
  const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`السيرفر رجّع ${r.status} لـ${u}`); return createImageBitmap(await r.blob()); };
  const sigs = {}, ALL = cfg.persons.map(p => p.id);
  const lobby = async p => {   // التصوير في اللوبي: لقطات كاملة بنور الأوضة، والكارت بياخد اللي في نص الكادر (main.js scanStep)، والمتوسط بيتبعت
    const shots = [];
    for (const e of p.enroll) {
      const im = await get(cfg.img + '/' + e.file); paint(im, e.box, 'full', 'same', 1); im.close(); await settleScene(4);
      const o = det.people.filter(q => q.torso > 26).sort((a, b) => Math.abs((a.sh.x + a.hip.x) / 2 - CW / 2) - Math.abs((b.sh.x + b.hip.x) / 2 - CW / 2))[0];
      if (o?.sig?.up) shots.push({ people: det.people, o, sig: o.sig, ...ad?.shot && { x: await ad.shot(o, env) } });
    }
    if (ad?.enroll) return ad.enroll(shots, env); return shots.length ? average(shots.map(s => s.sig)) : null;
  };
  for (const p of cfg.persons) { sigs[p.id] = await lobby(p); if (!sigs[p.id]) console.warn('# مفيش بصمة لـ' + p.id); }
  console.log('# بصمات ' + ALL.filter(i => sigs[i]).length + '/' + ALL.length);
  const rosterOf = ids => ids.filter(i => sigs[i]).map(id => ({ id, name: id, sig: sigs[id], ally: false }));

  // ---------- المشاهد ----------
  let n = 0;
  for (const sc of cfg.scenes) {
    const im = await get(cfg.img + '/' + sc.file), rows = [];
    for (const part of sc.parts) {
      const side = hash(sc.q + sc.file) % 2 ? 1 : -1;
      for (const light of sc.lights) {
        paint(im, sc.box, part, light, hash(sc.q + sc.file + part + light)); if (cfg.shots && n === 0) await window.__shot(`${sc.q}-${part}-${light}`, V.toDataURL('image/jpeg', .7));   // --shots=مجلد: لقطات المشهد الأول بس، للفحص بالعين
        // الكشف العادي بيدور على الروستر الكامل (التتبّع بيحسب درجة كل لاعب)، وبعدها كل إعداد بروستره هو
        det.roster = rosterOf(ALL); det.me = { sig: sigs[sc.cfgs[0].me] }; det.room = () => ({ place: 'private', down: [] });
        await settleScene(6);
        // درجة look.js الخام للشخص اللي تحت العلامة قصاد بصمة الهدف وأعلى بصمة تانية (الحد 0.8): ده اللي بيتقارن بجدول who-pilot/README
        const lk = det.look?.(); if (lk?.sig?.up && sigs[sc.q]) { const S = ALL.filter(i => sigs[i]).map(i => [i, score(lk.sig, sigs[i])]); rows.push({ q: sc.q, f: sc.file, part, light, role: 'score', sq: +score(lk.sig, sigs[sc.q]).toFixed(2), top: +Math.max(...S.filter(a => a[0] !== sc.q).map(a => a[1])).toFixed(2), z: lk.zone }); }
        let k = 0;
        for (const c of sc.cfgs) {
          det.roster = rosterOf(cfg.mix === false ? c.ids : mixIds(c.ids, sc.q, sc.file, part, light, c.N, c.place)); det.me = { sig: sigs[c.me] }; det.room = () => ({ place: c.place, down: [] }); ad?.before?.(c, env, { q: sc.q, f: sc.file, part, light });
          if (k++ === 0) wipe(); fresh();
          const r = cfg.tier === 'old' ? await oldFire() : await fire();
          rows.push({ q: sc.q, f: sc.file, part, light, role: c.role, N: c.N, place: c.place, ...r, tier: cue.tier, ...ad?.after?.(r, c, env), ...r.ms > 20 && { jt: Math.round(cue.times[cue.tier === 'full' ? 'full' : 'light'].at(-1) ?? -1), luma: Math.round(det.luma ?? -1) } });   // jt: زمن الحكم في الـworker زي ما اللعبة قاسته (ده اللي بيقرر المستوى)
        }
      }
    }
    im.close(); n += rows.length; await post(JSON.stringify(rows));
    if (n % 40 < rows.length) console.log(`# ${n} طلقة`);
  }
  return n;
}
