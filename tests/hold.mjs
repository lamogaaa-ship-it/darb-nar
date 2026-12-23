// المسار (هـ): عقد العلامة والهزّة، بكادرات حية (محاكاة على الماك، مش موبايل). كود اللعبة نفسه: Detector وSharp والـworker من js/.
// الفرق عن tests/hit-game.mjs: الكادرات بتتولّد بالوقت الحقيقي 30 فريم/ث قبل الضغطة وبعدها، والهزّة بتتغيّر من فريم لفريم والجيرو متسق معاها،
// فالعين (الكشف العادي والسريع والتسخين والعلامة) شغّالة زي الماتش.
//   node tests/hold.mjs rec [url] <فولدر> --set=tune --every=18 [--from= --to=] [--pages=2] --sc=still|tremor:P:f|swing:P:D [--keys=fast,part,pair,hold] [--pix=limit:-1] [--expo=33] [--lagerr=0] [--slow=1] [--tap=6] [--tag=]
//   node tests/hold.mjs judge <فولدر> --sc=... --keys=A [--vs=B]   (فرق مزدوج B − A بفترة 95% بالصورة)
// المشاهد (θ = إزاحة الكاميرا ببكسل الشاشة):
//   still: ثابت. track:P: الموبايل بيلف P بكسل/33 مللي ورا خصم ماشي بنفس السرعة (الشخص حاد وثابت في الشاشة والخلفية ممسوحة، مراجعة بند 5). tremor:P:f: رعشة على محورين (f وf×1.37 هرتز، التاني 0.8 من الأول)، أعلى سرعة للأول P بكسل في 33 مللي. swing:P:D: ثابت وبعدين لفّة ثابتة P بكسل/33 مللي بتبدأ D مللي قبل الضغطة
//   tap: نبضة اللمسة بعد الضغطة (بكسل، 60 مللي). expo: التعريض الحقيقي (مللي)، منفصل عن PIX.expo اللي اللعبة فاكراه. slow: رد الـworker أبطأ كام مرة (موبايل ضعيف)
//   lagerr: غلط توقيت الجيرو (مللي) حوالين الصفر الحقيقي = −expo/2 (الفريم = متوسط مساره)
// مراجعة Fable 2: go:P = الكاميرا ثابتة والشخص بيبدأ يمشي (P بكسل/33 مللي، يمين أو شمال) قبل الضغطة بـ0..300 مللي. --jit=0.02 = رعشة صناديق الكاشف (انحراف معياري نسبة من الجذع، لكل كشف).
//   --fov=1.1 = عدسة الموبايل أعرض من LENS بالنسبة دي (الجيرو بيتترجم بكسل غلط). --gun=hoga = تشتيت السلاح الحقيقي (من غير bloom) بدل صفر. track/go: مكان الشخص في الخلفية بيتملي من اللي حواليه (push-pull) مش رمادي
//   --keys: fast,part,pair,zoom,aim,who,hold (أعلام رابط التجربة: fast,part,pair,zoom,aim + hold)
// مراجعة Fable (design-review.md بند 8): الضغطة في وقت عشوائي بين رسمتين، والحقيقة (جسم/لازق/بعيد) من ماسك COCO عند نص الفريم المعروض لحظة الضغطة، مش النقطة المسمّاة.
// العقد: «وعد معروض» = sharp vowAt (hold.js، نفس قاعدة الريتيكل). من غير fast مفيش hot() فمفيش وعد.
// بند 10: lit = من الطلقات المحسوبة على الجسم بعد ≥ 500 مللي على النقطة، العلامة كانت منوّرة (الهدف ≥ 85%)، وfirst50 = زمن أول وعد (الهدف ≤ 300 مللي ماك)، وno = ليه hot() قالت لأ وقت الضغطة على الجسم
import { readFileSync, writeFileSync, appendFileSync, existsSync, readdirSync, rmSync, renameSync, mkdirSync } from 'fs';
const opts = a => (k, d) => a.find(x => x.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const stem = (a, o = opts(a)) => ['hold', o('set', 'tune'), o('sc', 'still').replace(/:/g, '_'), o('keys', 'off').replace(/,/g, '+'), o('pix', '') ? 'p' + o('pix').replace(/[:,]/g, '') : '', +o('lagerr', 0) ? 'e' + o('lagerr') : '', +o('expo', 33) !== 33 ? 'x' + o('expo') : '', +o('slow', 1) !== 1 ? 's' + o('slow') : '', o('tap', '6') !== '6' ? 'tap' + o('tap') : '', +o('jit', 0) ? 'j' + o('jit') : '', +o('fov', 1) !== 1 ? 'f' + o('fov') : '', o('gun', '') ? 'g' + o('gun') : '', o('tag', '')].filter(Boolean).join('-');

function load(a) {
  const o = opts(a), set = o('set', 'tune'), root = 'tests/data/coco', every = +o('every', 6), kinds = o('kinds', 'body,ring,far').split(','), seen = {};
  const L = JSON.parse(readFileSync(`${root}/pixel/cases.json`)).filter(c => c.set === set).map(c => ({ id: c.id, file: c.file, cats: Object.fromEntries(c.people.map(p => [p.n, p.cats || []])), shots: c.shots.filter(s => kinds.includes(s.k) && !s.rect).map(s => ({ n: s.n, k: s.k, x: s.x, y: s.y, s: s.s, d: s.d })) }));
  const skip = +o('skip', 0); for (const c of L) c.shots = c.shots.filter(s => { const i = seen[s.k + s.d] = (seen[s.k + s.d] ?? -1) + 1; return i % every === 0 && !(skip && i % skip === 0); });   /* --skip=16: أماكن جديدة بس (من غير اللي سجّلها --every=16 قبل كده) */
  return L.filter(c => c.shots.length).slice(+o('from', 0), +o('to', 1e9));
}

async function rec(a) {
  const url = a.find(x => x.startsWith('http')) || 'http://127.0.0.1:8187', dir = a.find(x => x !== 'rec' && !x.startsWith('http') && !x.startsWith('--')), o = opts(a), pages = +o('pages', 2), file = `${dir}/${stem(a)}.json`;
  if (existsSync(file)) { console.log('موجود', file); return; } mkdirSync(dir, { recursive: true }); const part = file + '.part'; rmSync(part, { force: true });
  const cases = load(a), [kind, P1 = 0, P2 = 0] = o('sc', 'still').split(':'), keys = o('keys', '').split(',').filter(Boolean), pix = Object.fromEntries(o('pix', '').split(',').filter(Boolean).map(k => k.split(':')).map(([k, v]) => [k, +v]));
  const { open } = await import('./lib.mjs'), t0 = Date.now();
  const shard = async i => {
    const { b, c } = await open('chromium', { w: 800, h: 800 }), p = await c.newPage(); await p.exposeFunction('__save', l => appendFileSync(part, l + '\n')); await p.exposeFunction('__snap', (k, u) => writeFileSync(`${dir}/snap-${k}.png`, Buffer.from(u.split(',')[1], 'base64'))); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => (/^#/.test(m.text()) || m.type() === 'error') && console.log(i, m.text().slice(0, 200), ((Date.now() - t0) / 1000).toFixed(0) + 's')); await p.goto(url + '/css/style.css');
    await p.evaluate(async ({ cases, kind, P1, P2, keys, pix, lagerr, expo, slow, tap, both, jit, fov, gunId, snap }) => {
      const { EYE2 } = await import('/js/eye/flags.js'); EYE2.pixel = true; for (const k of ['fast', 'part', 'pair', 'zoom', 'aim', 'who', 'hold']) EYE2[k] = keys.includes(k);
      const { Detector } = await import('/js/detect.js'), { focalOf } = await import('/js/lens.js'), X = await import('/js/eye/pixel.js'), { SHARP } = await import('/js/eye/sharp.js'), { HOLD } = await import('/js/eye/hold.js'), { byId } = await import('/js/weapons.js');
      const VW = 1280, VH = 720, F = focalOf(VW, VH), gun = byId[gunId] || byId.kaser, SPR = gunId ? gun.spread : 0, E = expo, FR = 33, DEG = Math.PI / 180; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const canvas = (w, h, o) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', o)]; }, [V, x] = canvas(VW, VH), [T, tx] = canvas(VW, VH); V.videoWidth = VW; V.videoHeight = VH;
      const [G, gx] = canvas(VW, VH), [N, nx] = canvas(512, 512), nd = nx.createImageData(512, 512); for (let k = 0; k < nd.data.length; k += 4) { for (let q = 0; q < 3; q++) nd.data[k + q] = 128 + (rnd() + rnd() - 1) * 127; nd.data[k + 3] = 255; } nx.putImageData(nd, 0, 0); const NS = .03;
      // نفس كادر hit-game (من غير ساتر ولا موبايل مرسوم). المسحة: خط من (bx,by) متمركز على نقطة الرسم
      function paint(im, s, Xc, Yc, bx, by, over) {
        const w = im.width, h = im.height, a = VW / 2 - Xc * s, b = VH / 2 - Yc * s, ww = w * s, hh = h * s; x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.imageSmoothingQuality = 'high'; x.fillStyle = '#808080'; x.fillRect(0, 0, VW, VH);
        if (a > 0) x.drawImage(im, 0, 0, 1, h, 0, b, a, hh); if (a + ww < VW) x.drawImage(im, w - 1, 0, 1, h, a + ww, b, VW - a - ww, hh); if (b > 0) x.drawImage(im, 0, 0, w, 1, a, 0, ww, b); if (b + hh < VH) x.drawImage(im, 0, h - 1, w, 1, a, b + hh, ww, VH - b - hh);
        for (const [sx, sy, dx, dy, dw, dh] of [[0, 0, 0, 0, a, b], [w - 1, 0, a + ww, 0, VW - a - ww, b], [0, h - 1, 0, b + hh, a, VH - b - hh], [w - 1, h - 1, a + ww, b + hh, VW - a - ww, VH - b - hh]]) if (dw > 0 && dh > 0) x.drawImage(im, sx, sy, 1, 1, dx, dy, dw, dh);
        x.drawImage(im, a, b, ww, hh); const blur = Math.hypot(bx, by);
        if (blur >= 1) { tx.clearRect(0, 0, VW, VH); tx.drawImage(V, 0, 0); x.clearRect(0, 0, VW, VH); const K = Math.max(6, Math.ceil(blur / 2.8) + 1); for (let q = 0; q < K; q++) { const g = q / (K - 1) - .5; x.globalAlpha = 1 / (q + 1); x.drawImage(T, g * bx, g * by); } x.globalAlpha = 1; }
        if (over) { const at = ([X0, Y0]) => [VW / 2 - X0 * s, VH / 2 - Y0 * s, over.c.width * s, over.c.height * s]; if (over.pts.length === 1) x.drawImage(over.c, ...at(over.pts[0])); else { gx.clearRect(0, 0, VW, VH); gx.globalCompositeOperation = 'lighter'; gx.globalAlpha = 1 / over.pts.length; for (const q of over.pts) gx.drawImage(over.c, ...at(q)); gx.globalAlpha = 1; gx.globalCompositeOperation = 'source-over'; x.drawImage(G, 0, 0); } }   /* track: الشخص حاد وثابت في الشاشة فوق خلفية ممسوحة. go: الشخص ماشي وممسوح بحركته هو (متوسط التعريض) */
        const off = [rnd() * 512 | 0, rnd() * 512 | 0]; x.globalCompositeOperation = 'lighter'; x.globalAlpha = NS; for (let p = -off[0]; p < VW; p += 512) for (let q = -off[1]; q < VH; q += 512) x.drawImage(N, p, q); x.globalAlpha = 1; const v = Math.round(128 * NS); x.globalCompositeOperation = 'difference'; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(0, 0, VW, VH); x.globalCompositeOperation = 'source-over';
      }
      // الحقيقة: ماسك الناس (lab: 1..99 شخص، 100+n موبايله، 200+ حاجة مش شخص) وبُعد كل بكسل عن أقرب شخص (chamfer 3-4 زي tests/hit.mjs)
      async function truth(o) {
        const im = await createImageBitmap(await (await fetch(`/tests/data/coco/pixel/lab/${String(o.id).padStart(12, '0')}.png`)).blob()), W = im.width, H = im.height, [, lx] = canvas(W, H, { willReadFrequently: true }); lx.drawImage(im, 0, 0); const D = lx.getImageData(0, 0, W, H).data, lab = new Uint8Array(W * H), d = new Float32Array(W * H).fill(1e6), R2 = Math.SQRT2; im.close();
        for (let j = 0; j < lab.length; j++) { lab[j] = D[j * 4]; const v = lab[j]; if (v >= 1 && v < 200 && v !== 100) d[j] = 0; }
        const g = (j, v) => { if (v < d[j]) d[j] = v; }; for (let y = 0; y < H; y++) for (let X0 = 0; X0 < W; X0++) { const j = y * W + X0; if (X0) g(j, d[j - 1] + 1); if (y) { g(j, d[j - W] + 1); if (X0) g(j, d[j - W - 1] + R2); if (X0 < W - 1) g(j, d[j - W + 1] + R2); } }
        for (let y = H - 1; y >= 0; y--) for (let X0 = W - 1; X0 >= 0; X0--) { const j = y * W + X0; if (X0 < W - 1) g(j, d[j + 1] + 1); if (y < H - 1) { g(j, d[j + W] + 1); if (X0) g(j, d[j + W - 1] + R2); if (X0 < W - 1) g(j, d[j + W + 1] + R2); } }
        return (X0, Y0, s) => { const i = Math.round(X0), j = Math.round(Y0); if (i < 0 || j < 0 || i >= W || j >= H) return ['out', null]; const v = lab[j * W + i], deg = Math.atan(d[j * W + i] * s / F) / DEG; return v >= 1 && v < 200 && v !== 100 ? ['body', 0] : v >= 200 ? ['thing', +deg.toFixed(2)] : [deg >= 4 ? 'far' : deg >= .7 && deg <= 2 ? 'ring' : 'gap', +deg.toFixed(2)]; };
      }
      SHARP.quiet = 1e9; SHARP.hold = 0; X.PIX.limit = X.PIX.slow = 1e9; for (const [k, v] of Object.entries(pix)) if (k in X.PIX) X.PIX[k] = v;
      const det = new Detector(V); await det.load(); const cue = await det.pix(); if (!cue?.start) throw new Error('sharp مااتحمّلش'); det.early(); cue.start(); det.room = () => ({ place: 'private', down: [] }); det.roster = [{ id: 'foe', name: 'foe', sig: null }];
      for (const t = performance.now(); !(cue.have.mul && cue.have.det && cue.have.sel);) { if (performance.now() - t > 90000 || cue.ban.size) throw new Error('الموديلات: ' + [...cue.ban]); cue.pump(); await new Promise(r => setTimeout(r, 30)); }
      const sleep = ms => new Promise(r => setTimeout(r, Math.max(0, ms))), PRE = 900;
      if (slow > 1) { const ask0 = det.ask.bind(det); det.ask = async (...a) => { const t = performance.now(), r = await ask0(...a); await sleep((slow - 1) * (performance.now() - t)); return r; }; }   // موبايل ضعيف: كل رد من الـworker أبطأ slow مرة
      let js = 1; const jr = () => (js = js * 16807 % 2147483647) / 2147483647;
      if (jit > 0) { const take0 = det.take.bind(det); det.take = (pp, m, shot, ms) => { const sz = pp[0] ? pp[0].torso * m.k : 0, g = () => (jr() + jr() + jr() - 1.5) * 2 * jit * sz; return take0(pp, { ...m, sx: m.sx + g(), sy: m.sy + g() }, shot, ms); }; }   // --jit: رعشة صناديق الكاشف (كل الناس مع بعض، انحراف معياري jit × الجذع)
      let done = 0, n = 0;
      for (const o of cases) {
        let im = await createImageBitmap(await (await fetch(`/tests/data/coco/img/${o.file}`)).blob()); const at = await truth(o), out = []; let lay = null;
        if (kind === 'track' || kind === 'go') {   // الشخص (lab 1..199 من غير 100) على طبقة لوحده، والخلفية من غيره: مكانه (ومعاه 3 بكسل حواليه) بيتملي من اللي حواليه (push-pull)، مش رمادي (الرمادي كان ظل على شكل الشخص بيتحرك مع الخلفية)
          const W = im.width, H = im.height, L = await createImageBitmap(await (await fetch(`/tests/data/coco/pixel/lab/${String(o.id).padStart(12, '0')}.png`)).blob()), [, lx] = canvas(W, H, { willReadFrequently: true }); lx.drawImage(L, 0, 0); const D = lx.getImageData(0, 0, W, H).data; L.close();
          const [pc, px] = canvas(W, H, { willReadFrequently: true }), [bc, bx2] = canvas(W, H, { willReadFrequently: true }); px.drawImage(im, 0, 0); bx2.drawImage(im, 0, 0); const P0 = px.getImageData(0, 0, W, H), B0 = bx2.getImageData(0, 0, W, H);
          let hole = new Uint8Array(W * H); for (let j = 0; j < W * H; j++) { const v = D[j * 4]; hole[j] = v >= 1 && v < 200 && v !== 100; if (!hole[j]) P0.data[j * 4 + 3] = 0; }
          for (let k = 0; k < 3; k++) { const h2 = hole.slice(); for (let y = 0; y < H; y++) for (let X0 = 0; X0 < W; X0++) { const j = y * W + X0; if (!hole[j] && (X0 && hole[j - 1] || X0 < W - 1 && hole[j + 1] || y && hole[j - W] || y < H - 1 && hole[j + W])) h2[j] = 1; } hole = h2; }
          for (let j = 0; j < W * H; j++) if (hole[j]) B0.data[j * 4 + 3] = 0; px.putImageData(P0, 0, 0); bx2.putImageData(B0, 0, 0);
          const lv = [bc]; for (let w = W, h = H; w > 4 && h > 4;) { w = Math.ceil(w / 2); h = Math.ceil(h / 2); const [c2, c2x] = canvas(w, h); c2x.imageSmoothingQuality = 'high'; c2x.drawImage(lv[lv.length - 1], 0, 0, w, h); lv.push(c2); }   // الهرم: التصغير بيتوسّط بالـalpha (premultiplied)
          for (let k = lv.length - 2; k >= 0; k--) { const c2x = lv[k].getContext('2d'); c2x.globalCompositeOperation = 'destination-over'; c2x.imageSmoothingQuality = 'high'; c2x.drawImage(lv[k + 1], 0, 0, lv[k].width, lv[k].height); c2x.globalCompositeOperation = 'source-over'; }
          bx2.globalCompositeOperation = 'destination-over'; bx2.fillStyle = '#808080'; bx2.fillRect(0, 0, W, H); bx2.globalCompositeOperation = 'source-over'; im.close(); im = await createImageBitmap(bc); lay = pc;
        }
        for (const s of o.shots) for (const B of both ? [false, true] : [null]) {   // --both=k: كل طلقة مرتين بنفس المشهد (k مقفول ثم مفتوح)، في متصفح واحد
          if (B !== null) { if (both === 'vwin') HOLD.vwin = B ? 5 : 1; else EYE2[both] = B; }   /* --both=vwin: hold مع السرعة الخام (1) قصاد المتينة (5) */
          seed = (o.id * 31 + s.x * 7 + s.y * 13 + (s.d * 10 | 0)) % 2147483646 + 1; for (let z = 0; z < 4; z++) rnd();
          const way = rnd() * Math.PI, ph1 = rnd() * 6.283, ph2 = rnd() * 6.283, lead = rnd() * 100, D = kind === 'swing' ? +P2 * (.5 + rnd()) : 0, tw = rnd() * 6.283, c = Math.cos(way), sn = Math.sin(way);
          const gdir = kind === 'go' ? (rnd() < .5 ? -1 : 1) : 0, g0 = kind === 'go' ? rnd() * 300 : 0; js = seed;   /* go: الاتجاه وإمتى بيبدأ يمشي قبل الضغطة */
          let tp = 0; const f1 = +P2, A1 = kind === 'tremor' ? +P1 / (2 * Math.PI * f1 * FR / 1000) : 0, A2 = A1 * .8, f2 = f1 * 1.37, vel = kind === 'swing' || kind === 'track' || kind === 'go' ? +P1 / FR : 0;
          // θ(t) = {x, y}: إزاحة الكاميرا ببكسل الشاشة، صفر لحظة الضغطة (قبل نبضة اللمسة)
          const th = t => { let u = 0, w2 = 0; if (kind === 'tremor') { const q = (t - tp) / 1000 * 2 * Math.PI; u = A1 * (Math.sin(f1 * q + ph1) - Math.sin(ph1)); w2 = A2 * (Math.sin(f2 * q + ph2) - Math.sin(ph2)); } else if (kind === 'swing') u = vel * (Math.max(t, tp - D) - tp); else if (kind === 'track') u = vel * (t - tp);   /* go: الكاميرا ثابتة (الشخص هو اللي بيمشي: pd) */ const k = tap && t > tp ? tap * (1 - Math.cos(Math.PI * Math.min(1, (t - tp) / 60))) / 2 : 0; return { x: u * c - w2 * sn + k * Math.cos(tw), y: u * sn + w2 * c + k * Math.sin(tw) }; };
          // الفريم وقت t: متوسط المسار في [t−E, t]، والمسحة من أوله لآخره. الجيرو: الصفر الحقيقي = −E/2 (نص التعريض)، وlagerr فوقه
          const pd = t => gdir * vel * Math.max(0, t - (tp - g0));   // go: إزاحة الشخص في الشاشة (بكسل، أفقي)
          const mean = t => { let mx = 0, my = 0; for (let k = 0; k < 5; k++) { const q = th(t - E + E * k / 4); mx += q.x; my += q.y; } return { x: mx / 5, y: my / 5 }; };
          const drift = (a, b = performance.now()) => { const e = lagerr - E / 2, A = th(a + e), B = th(b + e); return { x: (B.x - A.x) / F * fov, y: -(B.y - A.y) / F * fov, z: -1 }; };   /* fov: الجيرو صح بس اللعبة بتترجمه بـLENS والعدسة الحقيقية أعرض */
          Object.assign(det, { people: [], tracks: [], aim: null, at: 0, ci: 0, miss: 0, times: [], boxes: [], scanAt: -1e9, lost: 0, last: -1e9 }); det.belief?.wipe(); cue.past = [];
          cue.trace = true; Object.assign(cue, { plate: null, lastBig: null, jobs: [], tank: null, dwell: null, lastJob: -1e9, scanAt: -1e9, pre: null, preAt: -1e9, bareAt: null, ring: null, ri: -1, lit: null, vowAt: -1e9, shotAt: -1e9, prevShot: -1e9 }); if (cue.v08) Object.assign(cue.v08, { jobs: [], tank: null, past: [], bad: 0 });
          for (let i = 0; (det.busy || det.checking || cue.jobs.some(j => !j.end)) && i < 400; i++) { cue.pump(); await sleep(5); }
          det.drift = drift; const start = performance.now(), v0 = cue.stat.kept?.vow || 0, K0 = { ...cue.stat.kept }; tp = start + PRE + lead; const U = { sure: '', up: -1e9 }, RK = { '': 0, seen: 1, count: 2 }, ui = t => { const u = det.aim?.sure === 'seen' || det.aim?.sure === 'count' ? det.aim.sure : ''; if (u !== U.sure) { const up = RK[u] > RK[U.sure]; if (!up || t - U.up >= 340) { U.sure = u; if (up) U.up = t; } } };   // نسخة من قاعدة js/ui/reticle.js (e/reticle): المعروض فعلًا، وdet.shown بيقراه (زي eye.shown = reticle.shown في main)
          let uiAt = det.at; det.shown = () => ({ sure: U.sure || null, at: 0, up: U.up });
          let disp = null, res = null, fired = 0, late = null, shown = null, sm = null, fall = null, hon = 0, vowAge = null, nextPaint = start, first = null, no = null, lit = null;
          for (;;) {
            const t = performance.now();
            if (t >= nextPaint) { const m = mean(t), q0 = th(t - E), q1 = th(t); const ps = kind === 'go' ? [0, 1, 2, 3, 4].map(k => pd(t - E + E * k / 4)) : null, pm = ps ? ps.reduce((a, b) => a + b) / 5 : 0; paint(im, s.s, s.x + m.x / s.s, s.y + m.y / s.s, q1.x - q0.x, q1.y - q0.y, lay && { c: lay, pts: ps ? ps.map(v => [s.x + (m.x - v) / s.s, s.y + m.y / s.s]) : [[s.x, s.y]] }); shown = kind === 'track' ? { x: 0, y: 0 } : ps ? { x: m.x - pm, y: m.y } : m; /* track: الشخص ماشي مع الكاميرا، فالحقيقة عند نقطته. go: الحقيقة عند نقطة الشخص تحت نص الشاشة */ if (snap && n + out.length < snap && t >= tp - 40 && t < tp - 40 + FR) await window.__snap(o.id + '-' + s.k + (B ? '-on' : ''), V.toDataURL('image/png'));   /* --snap=N: فريم قبل الضغطة لأول N طلقة (محلي، صور COCO بس) */
            nextPaint += FR; if (!det.busy && !det.checking) det.step(t); else { if (cue.lower?.(t)) det.dimmed = t; cue.pump(); } if (det.at !== uiAt || det.dimmed === t) { uiAt = det.at; ui(t); } }   /* زي main: العلامة بتترسم مع نتيجة الكشف (onresult → aimUI) أو لما dim تغيّرها، مش كل فريم */
            if (first === null && cue.vowAt >= start) first = Math.round(cue.vowAt - start);   // زمن أول وعد معروض من أول المشهد (العلامة على النقطة من الأول)
            if (!fired && t >= tp) { fired = t; if (cue.lower?.(t)) ui(t); disp = U.sure; vowAge = Math.round(t - (cue.vowAt ?? -1e9)); lit = !!cue.lit?.on; no = cue.hot0() ? null : cue.no || 'rule'; sm = +cue.smear(t).toFixed(1); const h = cue.fire(gun, SPR, v => { res = v || null; late = performance.now() - fired; }); fall = cue.fallen ?? null; hon = (cue.stat.kept?.vow || 0) - v0; if (!h && late === null) { res = null; late = 0; } var seen = shown; }
            if (fired && late !== null) break; if (t - start > PRE + 4000) { res = { why: 'timeout' }; break; }
            await sleep(Math.min(nextPaint, fired ? Infinity : tp) - performance.now());
          }
          const w = res && (res.why === 'cover' ? 'cover' : res.who ? 'hit' : res.status || res.why || 'none'), [tk, deg] = at(s.x + seen.x / s.s, s.y + seen.y / s.s, s.s);
          out.push({ on: B, id: o.id, n: s.n, k: s.k, tk, deg, d: s.d, vis: (o.cats[s.n] || []).includes('all'), w: w || 'none', ms: Math.round(late), vow: vowAge <= 150, vowAge, hon, sm, fall, first, no, lit, disp, kn: (cue.stat.kept?.none || 0) - (K0.none || 0), kc: (cue.stat.kept?.clean || 0) - (K0.clean || 0), kd: Object.fromEntries(Object.entries(cue.stat.kept || {}).map(([k, v]) => [k, v - (K0[k] || 0)]).filter(([, v]) => v)), pre: Math.round(tp - start) });
          await sleep(30);   // رد متأخر من طلقة قبلها مايلخبطش اللي بعدها
        }
        im.close(); n += out.length; await window.__save(JSON.stringify(out)); if (++done % 5 === 0) console.log(`# ${done}/${cases.length} صور، ${n} طلقة`);
      }
    }, { cases: cases.filter((_, n) => n % pages === i), kind, P1, P2, keys, pix, lagerr: +o('lagerr', 0), expo: +o('expo', 33), slow: +o('slow', 1), tap: +o('tap', 6), both: o('both', ''), jit: +o('jit', 0), fov: +o('fov', 1), gunId: o('gun', ''), snap: +o('snap', 0) }); await b.close();
  };
  await Promise.all(Array.from({ length: pages }, (_, i) => shard(i))); const all = readFileSync(part, 'utf8').split('\n').filter(Boolean).flatMap(l => JSON.parse(l)), bo = o('both', ''); const put = (f, L) => { writeFileSync(f + '.tmp', JSON.stringify(L)); renameSync(f + '.tmp', f); };
  if (bo) { put(`${dir}/${stem(a)}.json`, all.filter(r => r.on === false)); put(`${dir}/${stem(a.filter(x => !x.startsWith('--keys=')).concat('--keys=' + [...o('keys', '').split(',').filter(Boolean), bo].join(',')))}.json`, all.filter(r => r.on === true)); } else put(file, all); rmSync(part, { force: true }); console.log(`# خلص في ${((Date.now() - t0) / 1000) | 0} ث، ${all.length} طلقة`);
}

const hit = r => r.w === 'hit' || r.w === 'unsure' || r.w === 'stranger' || r.w === 'ally';   // اتحسبت إصابة هندسيًا (الهوية مش هنا)
export function stats(R) {
  // الحقيقة tk عند نص الفريم المعروض لحظة الضغطة: body = على شخص (أو موبايله)، ring = 0.7..2° من أقرب شخص، far = 4° أو أكتر. «الباينين» = طلقات الجسم على ناس باينين كلهم (cats all) والحقيقة body
  const pc = (L, f) => L.length ? +(L.filter(f).length / L.length * 100).toFixed(1) : null, vis = R.filter(r => r.k === 'body' && r.vis && r.tk === 'body'), ring = R.filter(r => r.tk === 'ring'), far = R.filter(r => r.tk === 'far'), S = R.filter(r => r.vow), ms = R.filter(r => r.ms > 0).map(r => r.ms).sort((a, b) => a - b), fall = {};
  for (const r of R) fall[r.fall || '-'] = (fall[r.fall || '-'] || 0) + 1;
  const L5 = R.filter(r => r.tk === 'body' && r.pre >= 500 && hit(r)), fs = R.filter(r => r.tk === 'body' && r.first != null).map(r => r.first).sort((a, b) => a - b), no = {}; for (const r of R) if (r.tk === 'body' && r.no) no[r.no] = (no[r.no] || 0) + 1;
  const D = R.filter(r => r.disp === 'count'), DB = D.filter(r => r.tk === 'body'); 
  const kd = {}; for (const r of R) for (const [k, v] of Object.entries(r.kd || {})) kd[k] = (kd[k] || 0) + v;
  const up95 = (k, n) => { if (!n) return null; let lo = k / n, hi = 1; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; let c = 0, b = Math.pow(1 - m, n); for (let j = 0; j <= k; j++) { c += b; b *= (n - j) / (j + 1) * m / (1 - m); } c > .05 ? lo = m : hi = m; } return +(hi * 100).toFixed(1); };   // الحد الأعلى 95% (Clopper-Pearson من جنب واحد) لنسبة الكسر
  return { shown: D.length, brkShown: pc(D, r => !hit(r)), brkUp95: up95(D.filter(r => !hit(r)).length, D.length), brkShownN: D.filter(r => !hit(r)).length, brkShownBody: DB.filter(r => !hit(r)).length, brkShownOff: D.filter(r => r.tk !== 'body' && !hit(r)).length, kd, none: R.filter(r => r.kn).length, clean: R.filter(r => r.kc).length, lit: pc(L5, r => r.disp === 'count'), litOwn: pc(L5, r => r.lit || r.vow), nlit: L5.length, first50: fs[fs.length >> 1] ?? null, nfirst: fs.length, no, n: R.length, vis: pc(vis, hit), nvis: vis.length, ring: pc(ring, hit), nring: ring.length, far: pc(far, hit), nfar: far.length, vows: S.length, brk: pc(S, r => !hit(r)), brkN: S.filter(r => !hit(r)).length, vowWrong: S.filter(r => r.tk !== 'body' && hit(r)).length, hon: R.filter(r => r.hon).length, p50: ms[ms.length >> 1], p95: ms[ms.length * .95 | 0], fall };
}
function judge(a) {
  // judge <فولدر> --sc=.. --keys=A [--vs=B]: أرقام A، ولو vs: فرق مزدوج B ناقص A بفترة 95% (bootstrap بالصورة)
  const o = opts(a), dir = a.find(x => !x.startsWith('--')), get = k => { const f = `${dir}/${stem(a.filter(x => !x.startsWith('--keys=')).concat('--keys=' + k))}.json`; return existsSync(f) ? JSON.parse(readFileSync(f)) : null; }, A = get(o('keys', 'off'));
  if (!A) { console.log('مفيش تسجيل', stem(a)); return 1; } console.log(stem(a), JSON.stringify(stats(A))); if (!o('vs')) return 0;
  const B = get(o('vs')); if (!B) { console.log('مفيش تسجيل', o('vs')); return 1; } console.log('vs', o('vs'), JSON.stringify(stats(B)));
  const key = r => r.id + '/' + r.n + '/' + r.k + '/' + r.d + '/' + r.tk, mb = new Map(B.map(r => [key(r), r]));
  for (const [nm, f] of [['الباينين', r => r.k === 'body' && r.vis && r.tk === 'body'], ['اللازق', r => r.tk === 'ring'], ['البعيد', r => r.tk === 'far'], ['كسر العقد', r => r.vow]]) {
    const P = A.filter(f).filter(r => mb.has(key(r))).map(r => [+hit(r), +hit(mb.get(key(r))), r.id]), by = {}; for (const p of P) (by[p[2]] ||= []).push(p); const ids = Object.keys(by), d = L => L.reduce((s, p) => s + p[1] - p[0], 0) / (L.length || 1) * 100; let z = 99; const bs = [];
    for (let k = 0; k < 2000; k++) { const L = []; for (let j = 0; j < ids.length; j++) L.push(...by[ids[(z = z * 16807 % 2147483647) % ids.length]]); bs.push(d(L)); } bs.sort((x, y) => x - y);
    console.log(nm.padEnd(10), 'n', P.length, 'قبل', (P.filter(p => p[0]).length / (P.length || 1) * 100).toFixed(1), 'بعد', (P.filter(p => p[1]).length / (P.length || 1) * 100).toFixed(1), 'فرق', d(P).toFixed(1), `[${bs[50].toFixed(1)}, ${bs[1950].toFixed(1)}]`);
  }
  return 0;
}
if (process.argv[2] === 'rec') { await rec(process.argv.slice(3)); process.exit(0); }
if (process.argv[2] === 'judge') process.exit(judge(process.argv.slice(3)));
