// الواجهة بالعرض: لقطات لكل الشاشات، «لف الموبايل» بتظهر وتختفي، الصباعين مع بعض، الشكر، والنسخة.
// KIND=webkit بيشغّل الشاشات والرئيسية والتجهيز على WebKit (Safari). محتاج سطور الربط في main.js (docs/patches/home-p5.patch). الصوت مكتوم والكاميرا وهمية.
import { open } from './lib.mjs';
const base = process.argv[2] || 'http://127.0.0.1:8080', out = process.env.OUT; let bad = 0;
const ok = (cond, msg) => { if (!cond) bad++; console.log(cond ? 'OK  ' : 'FAIL', msg); return cond; };
const LAND = [[568, 320], [667, 375], [740, 360], [812, 375], [844, 390], [932, 430]], PORT = [[320, 568], [375, 667], [390, 844], [430, 932]];
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const errs = []; const watch = p => { p.on('pageerror', e => errs.push(e.message)); return p; };

// ---------- 1) كل الشاشات اللي قبل اللعب وبعده ----------
const SCREENS = {
  home: () => { window.__sheet(); document.body.dataset.screen = 'home'; },
  'home-full': () => { window.__sheet(); localStorage.setItem('dn-nick', 'محمد عبدالرحمن'); localStorage.setItem('dn-best', '12840'); localStorage.setItem('dn-won', '27'); __dn.ui.menu.ended({ title: 'الفريق البرتقالي كسب', big: '10 - 8' }); __dn.ui.menu.invite('48213'); document.body.dataset.screen = 'home'; },
  'home-play': () => { window.__sheet(); document.getElementById('play').hidden = false; },
  'home-me': () => { window.__sheet(); document.getElementById('me-sheet').hidden = false; },
  ...Object.fromEntries(['main', 'side', 'kit', 'vest'].map(k => ['loadout-' + k, `() => { window.__sheet(); __dn.ui.loadout.open('${k}'); }`])),
  warn: () => { document.body.dataset.screen = 'warn'; },
  // اللوبي بغرفة وهمية مرسومة بالكود الحقيقي: 8 فرق، 8 لوحدهم، دويل، الضيف، الاقتراح وهو أطول سطر، ومن غير «نوع المكان»، والنت قاطع
  ...Object.fromEntries(Object.entries({ room: { n: 8, mode: 'teams' }, ffa: { n: 8 }, duel: { n: 2, duel: true }, one: { n: 1, duel: true }, host: { n: 5, mode: 'teams', place: 'private' }, hint: { n: 2, duel: true, hint: true }, guest: { n: 8, mode: 'teams', guest: true }, off: { n: 4, mode: 'teams', off: true }, rules: { n: 4, mode: 'teams', sheet: 'rules' }, 'rules-guest': { n: 8, guest: true, sheet: 'rules' }, north: { n: 1, mode: 'teams', north: true }, northduel: { n: 1, duel: true, north: true }, rec: { n: 8, mode: 'teams', rec: true }, recffa: { n: 8, rec: true }, away: { n: 4, mode: 'teams', away: true }, awayduel: { n: 2, duel: true, away: true }, cut: { n: 4, mode: 'teams', guest: true, cut: true } }).map(([k, o]) => ['lobby-' + k, `() => window.__lob(${JSON.stringify(o)})`])),
  scan: () => { document.getElementById('scname').textContent = 'سعيد'; document.body.dataset.screen = 'scan'; },
  done: () => { document.getElementById('dtitle').textContent = 'كسبت'; document.getElementById('dbig').textContent = '10'; document.getElementById('dlist').innerHTML = ['أنا', 'سعيد', 'منى', 'كريم'].map((n, i) => `<li><span>${n}</span><b>${10 - i * 3}</b></li>`).join(''); document.body.dataset.screen = 'done'; },
  credits: () => { document.body.dataset.screen = 'credits'; },
};
// الأزرار اللي لازم تفضل باينة كاملة من غير سكرول في العرض
const HOME = ['go', 'go-duel', 'go-teams', 'go-ffa', 'go-solo', 'go-set', 'me-card', 'show', 'strip'], LOAD = ['ld-ok', 'ld-back', 'ld-tabs', 'ld-pick', 'ld-card'];
const LOB = ['lb-back', 'copy', 'share', 'qr', 'lb-kit'];
const MUST = { home: HOME, 'home-full': [...HOME, 'last'], 'home-play': ['mk', 'nick', 'rc', 'play-x'], 'home-me': ['me-in', 'me-marks', 'me-x'], 'loadout-main': LOAD, 'loadout-side': LOAD, 'loadout-kit': LOAD, 'loadout-vest': LOAD, warn: ['okwarn'], 'lobby-room': [...LOB, 'start', 'lb-move', 'lb-lock'], 'lobby-ffa': [...LOB, 'start'], 'lobby-duel': [...LOB, 'start'], 'lobby-one': [...LOB, 'start'], 'lobby-host': [...LOB, 'start', 'place', 'place-n'], 'lobby-hint': [...LOB, 'start', 'place', 'place-n'], 'lobby-guest': [...LOB, 'ready', 'place', 'place-t', 'place-n'], 'lobby-off': [...LOB, 'start'], 'lobby-rules': ['lb-pop-x'], 'lobby-rules-guest': ['lb-pop-x'], 'lobby-north': [...LOB, 'start', 'lb-north', 'place-n'], 'lobby-northduel': [...LOB, 'start', 'lb-north', 'place-n'], 'lobby-rec': [...LOB, 'start'], 'lobby-recffa': [...LOB, 'start'], 'lobby-away': [...LOB, 'start'], 'lobby-awayduel': [...LOB, 'start'], 'lobby-cut': ['cut-x', 'cut-s'], scan: ['sccancel'], done: ['again', 'dhome'], credits: ['crback'] };
{
  const { b, c } = await open(process.env.KIND || 'chromium', { w: 568, h: 320 }), p = watch(await c.newPage());
  await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun);
  await p.evaluate(async () => { const { spotOf } = await import(new URL('js/ui/hall.js', location.href).href); window.__pod = (W, H) => spotOf('loadout', W, H).pod; window.__sheet = () => { for (const i of ['play', 'me-sheet']) document.getElementById(i).hidden = true; localStorage.removeItem('dn-last'); __dn.ui.menu.invite(''); __dn.ui.lobby.hide(); };
    const { EYE2 } = await import(new URL('js/eye/flags.js', location.href).href), { placeUI } = await import(new URL('js/ui/place.js', location.href).href), N = ['سلمى', 'عبدالرحمن المصري', 'Maximilian Smith', '🔥ملك النار🔥🇪🇬', 'نور', 'كريم', 'منى', 'يوسف'], G = ['kaser', 'saqr', 'dabbour', 'hoga'];
    window.__lob = async o => {
      window.__sheet(); EYE2.place = !o.off; const list = N.slice(0, o.n).map((name, i) => ({ id: i ? 'p' + i : 'host', name, slot: i, team: i % 2, mark: '', ready: i % 3 !== 2, away: o.away && i === Math.min(2, o.n - 1) ? Date.now() : 0, rec: !!o.rec && i === 1, sigs: {}, kit: { main: G[i % 4], side: 'ladgha', kit: 'smoke', vest: 'mid', helmet: true } }));
      const r = { list, id: o.guest ? 'p1' : 'host', isHost: !o.guest, up: !o.cut, left: o.cut ? { ms: 60000, at: Date.now() } : null, code: '48213', phase: 'lobby', mode: o.mode || 'ffa', duel: !!o.duel, place: o.place || (o.n > 2 ? 'public' : 'private'), rules: { swap: true }, players: {}, sigOf: () => null, send() { } };
      document.getElementById('room').hidden = false; __dn.ui.lobby.link('https://example.com/?r=48213', () => { }); const C = __dn.compass; C.on = !!o.north; C.acc = o.north ? 10 : undefined; C.sum = 1; C.odd = 1; __dn.ui.lobby.draw(r); if (o.sheet) document.getElementById('goal').click(); if (o.hint) { for (let i = 0; i < 8; i++) placeUI.crowd([{ torso: 40 }, { torso: 40 }], r); __dn.ui.lobby.draw(r); } document.body.dataset.screen = 'lobby'; await new Promise(f => requestAnimationFrame(f));
    }; });
  for (const [name, land] of [['العرض', LAND], ['الطول', PORT]]) for (const [w, h] of land) {
    await p.setViewportSize({ width: w, height: h }); const bad0 = bad;
    for (const [sn, fn] of Object.entries(SCREENS)) { if (process.env.SN && !new RegExp(process.env.SN).test(sn)) continue;
      await (typeof fn === 'string' ? p.evaluate(`(${fn})()`) : p.evaluate(fn)); await p.waitForTimeout(60); await p.evaluate(() => { for (const a of document.getAnimations()) try { a.finish(); } catch { } });   // الأماكن النهائية، من غير حركة الدخول
      const r = await p.evaluate(({ must, sn, land }) => {
        const o = [], W = innerWidth, H = innerHeight, sc = document.scrollingElement;
        if (sc.scrollWidth > W + 1) o.push('سكرول أفقي');
        const scr = document.getElementById(sn.split('-')[0]);
        if (scr && scr.scrollWidth > scr.clientWidth + 1) o.push('محتوى أعرض من الشاشة');
        // الرئيسية والتجهيز من غير أي سكرول، والعناصر مش راكبة على بعض ولا الكلام مقطوع
        if (/^(home|loadout)/.test(sn)) {
          const box = sel => [...document.querySelectorAll(sel)].map(e => [e.id, e.getBoundingClientRect()]).filter(([, r]) => r.width), L = box(sn.startsWith('home') ? '#home>header,#me-card,#go-set,#show,#go,#go-duel,#go-teams,#go-ffa,#go-solo,#last,#reels,#strip,#go-inv:not(:empty)' : '#loadout>header,#loadout>.logo,#ld-tabs,#ld-stage,#ld-card,#ld-card .ld-i,#ld-pick,#ld-ok');
          if (scr.scrollHeight > scr.clientHeight + 1) o.push(`سكرول رأسي ${scr.scrollHeight - scr.clientHeight}`); for (const [id, r] of L) if (r.top < -.5 || r.left < -.5 || r.right > W + .5 || r.bottom > H + .5) o.push((id || 'العنوان') + ' برّه الشاشة');
          L.forEach(([a, r], i) => { for (const [b, q] of L.slice(i + 1)) if (r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1) o.push(`${a || 'العنوان'}×${b || 'العنوان'}`); });
          const c = document.getElementById('ld-card'), cr = c.getBoundingClientRect(); if (cr.width) { if (c.scrollHeight > c.clientHeight + 1) o.push(`كارت السلاح مقطوع ${c.scrollHeight - c.clientHeight}`); for (const e of c.querySelectorAll('dd,dt,h3')) { let w = e.parentElement; while (getComputedStyle(w).display === 'contents') w = w.parentElement; const r = e.getBoundingClientRect(), q = w.getBoundingClientRect(); if (r.left < q.left - .5 || r.right > q.right + .5) o.push('كلام طالع برّه مكانه في الكارت: ' + e.textContent); } const big = document.getElementById('ld-big').firstElementChild?.getBoundingClientRect(), st = document.getElementById('ld-stage').getBoundingClientRect(); if (big?.height && (big.top < st.top - 1 || big.bottom > st.bottom + 1)) o.push('الرسمة أكبر من مكانها'); const i = c.querySelector('.ld-i'); if (i.clientHeight && (i.scrollHeight > i.clientHeight + 1 || i.scrollWidth > i.clientWidth + 1)) o.push('وصف السلاح مقطوع'); const pod = land && W >= 844 && window.__pod(W, H); if (pod && pod.y + pod.b > c.querySelector('.ld-g').getBoundingClientRect().top + 1) o.push('القاعدة متغطية باللوحة'); }
          const sh = document.getElementById(sn.startsWith('home') ? 'show' : 'ld-stage').getBoundingClientRect(); if (sh.height < 56 || sh.width < 180) o.push(`مكان السلاح صغير ${Math.round(sh.width)}x${Math.round(sh.height)}`);
          for (const e of document.querySelectorAll('.paper:not([hidden]) :is(button,input),#home button,#loadout button')) { const r = e.getBoundingClientRect(); if (r.width && Math.min(r.width, r.height) < 43.5) o.push(`${e.id || e.textContent.trim()} أصغر من 44px (${Math.round(Math.min(r.width, r.height))})`); }
          for (const e of document.querySelectorAll('.paper:not([hidden])')) if (land && e.scrollHeight > e.clientHeight + 1) o.push(`${e.id} فيها سكرول`);
        }
        // اللوبي بالعرض: كل الكروت باينة من غير سحب، ومفيش حاجة راكبة على حاجة ولا كارت كلامه طالع منه
        if (land && sn.startsWith('lobby') && W > H) {
          const L = [...document.querySelectorAll('#lb-back,#lobby h2,#lobby>.logo,#lb-host,#lb-mid,#plist li,#plist .slot,#lb-kit,#tip,#lb-north')].map(e => [e.id || e.textContent.trim().slice(0, 12), e.getBoundingClientRect(), e]).filter(([, r]) => r.width); for (const [id, r, e] of L) { if (r.top < -.5 || r.left < -.5 || r.right > W + .5 || r.bottom > H + .5) o.push(id + ' برّه الشاشة'); if (e.matches('.lp')) for (const x of e.querySelectorAll('.av,.nm,.say,.scan,.gn,.rdy')) { const q = x.getBoundingClientRect(); if (q.width && q.height && (q.top < r.top - 1 || q.bottom > r.bottom + 1 || q.left < r.left - 1 || q.right > r.right + 1)) o.push(`${id} ${x.className}: طالع من كارته ${[r.top - q.top, q.bottom - r.bottom, r.left - q.left, q.right - r.right].map(Math.round)}`); } }
          if (H > 350) L.forEach(([a, r], i) => { for (const [b, q] of L.slice(i + 1)) if (r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1) o.push(`${a}×${b}`); });
          for (const e of document.querySelectorAll('#plist .nm bdi')) { const r = document.createRange(); r.selectNodeContents(e); if (W >= 667 && r.getBoundingClientRect().width > e.closest('.nm').clientWidth + 1) o.push('اسم مقصوص ' + e.textContent); }
        }
        for (const id of must) { const e = document.getElementById(id), r = e.getBoundingClientRect(); if (!r.width) { o.push(id + ' مش باين'); continue; } if (land && (r.top < -.5 || r.left < -.5 || r.right > W + .5 || r.bottom > H + .5)) o.push(id + ' بيقطع برّه الشاشة'); if (e.tagName === 'BUTTON' && Math.min(r.width, r.height) < 44) o.push(id + ' أصغر من 44px'); }
        for (const e of document.querySelectorAll('.screen button')) { const r = e.getBoundingClientRect(); if (r.width && e.scrollWidth > e.clientWidth + 2) o.push('نص بيفيض في زرار ' + (e.id || e.textContent.trim().slice(0, 10))); }
        return o;
      }, { must: MUST[sn], sn, land: name === 'العرض' || !sn.startsWith('lobby') && !['credits', 'home-play', 'home-me'].includes(sn) });
      // «ابدأ» في اللوبي بـ4 لاعبين لازم تبقى باينة من غير سكرول حتى بالطول (sticky)
      const ss = sn.startsWith('lobby') ? await p.evaluate(() => { const r = document.querySelector('#start:not([hidden]),#ready:not([hidden])').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + .5 && r.height > 40; }) : true;
      if (!ss) r.push('زرار ابدأ مقطوع');
      if (r.length) bad++; if (r.length || (out && w === 568) || (out && w === 844)) console.log(r.length ? 'FAIL' : 'OK  ', `${name} ${w}x${h} ${sn}`, r.join('، '));
      if (out) await p.screenshot({ path: `${out}/${sn}_${w}x${h}.png` });
    }
    console.log(bad === bad0 ? 'OK  ' : 'FAIL', `كل الشاشات ${name} ${w}x${h}`);
  }
  await b.close();
}

// أوضاع الرئيسية: لمسة بتختار وتفتح، و«العب» بيكرر المختار، والاختيار محفوظ
async function modes(p, ok) {
  const got = []; for (const [k, t] of [['teams', /فرق/], ['ffa', /الكل/], ['duel', /دويل/]]) { await p.tap('#go-' + k); got.push(await p.evaluate(([k, t]) => __dn.ui.menu.mode === k && localStorage.getItem('dn-mode') === k && document.querySelectorAll('#home nav .on').length === 1 && document.getElementById('go-' + k).classList.contains('on') && !document.getElementById('play').hidden && new RegExp(t).test(document.getElementById('play-t').textContent), [k, t.source])); await p.tap('#play-x'); }
  await p.tap('#go'); got.push(await p.evaluate(() => !document.getElementById('play').hidden)); await p.tap('#play-x'); ok(got.every(Boolean), 'الأوضاع: كل واحد بيتختار ويتحفظ ويفتح ورقته، و«العب» بيفتح آخر واحد ' + got);
}
// أطول أسامي (Pump Shotgun وBolt-Action) في كل مكان بيتكتب فيه اسم السلاح: كاملة وجوه مكانها، على أضيق المقاسات
async function names(p) {
  return p.evaluate(async () => {
    const { WEAPONS } = await import(new URL('js/weapons.js', location.href).href), L = __dn.ui.loadout, G = WEAPONS.filter(w => !w.side), was = G.map(w => w.name), keep = L.v.main, o = []; G.forEach((w, i) => { w.name = i % 2 ? 'Pump Shotgun' : 'Bolt-Action'; });
    const look = (sel, n) => { for (const e of document.querySelectorAll(sel)) { const r = e.getBoundingClientRect(), q = (e.closest('button,#strip>*') || document.getElementById('loadout')).getBoundingClientRect(); if (r.width && (e.scrollWidth > e.clientWidth + 1 || getComputedStyle(e).overflow !== 'visible' && e.scrollHeight > e.clientHeight + 2 || r.left < q.left - 1 || r.right > q.right + 1 || r.top < q.top - 1 || r.bottom > q.bottom + 1)) o.push(`${n} ${innerWidth}: ${e.textContent} ${e.scrollWidth}/${e.clientWidth} ${Math.round(r.top - q.top)},${Math.round(q.bottom - r.bottom)}`); } };
    for (const w of G.slice(0, 3)) { L.open('main'); L.set('main', w.id); await new Promise(requestAnimationFrame); look('#ld-pick button>span', 'الصف'); look('#ld-tabs b', 'الخانة'); look('#ld-card h3', 'العنوان'); document.getElementById('ld-ok').click(); await new Promise(requestAnimationFrame); look('#strip b', 'الرئيسية'); const h = document.querySelector('#home footer').getBoundingClientRect(), n = document.querySelector('#home nav').getBoundingClientRect(); if (h.left < 0 || innerWidth > innerHeight && h.left < n.right) o.push('شريط السلاح راكب على الأوضاع ' + innerWidth); }
    const room = document.getElementById('room'), hid = room.hidden; room.hidden = false; document.body.dataset.screen = 'lobby'; await new Promise(requestAnimationFrame); look('#lb-kit b', 'اللوبي'); if (!document.querySelector('#lb-kit b').getBoundingClientRect().width) o.push('تجهيز اللوبي مش باين'); const k = document.getElementById('lb-kit').getBoundingClientRect(); if (k.height > 60 && innerWidth > innerHeight) o.push('تجهيز اللوبي طويل ' + k.height); room.hidden = hid; document.body.dataset.screen = 'home';
    G.forEach((w, i) => { w.name = was[i]; }); L.set('main', G.find(w => w.id !== keep && w.id !== L.v.main).id); L.set('main', keep); return o;
  });
}
// السلاح بالإيد: السهمين، واللف بصباع، ولمستين، وكارت السلاح النادر مقفول
async function hands(p, ok) {
  await p.evaluate(() => __dn.ui.loadout.set('main', 'kaser')); const at = () => p.evaluate(() => ({ id: __dn.ui.loadout.slot === 'side' ? __dn.ui.loadout.v.side : __dn.ui.loadout.v.main, h: document.querySelector('#ld-card h3').textContent, on: document.querySelectorAll('#ld-pick .on').length })), ids = await p.evaluate(() => [...document.querySelectorAll('#ld-pick button')].map(b => b.dataset.gun)), seen = []; for (let i = 0; i < ids.length; i++) { await p.tap('#ld-next'); seen.push((await at()).id); } ok(ids.length === 6 && seen.join() === [...ids.slice(1), ids[0]].join() && (await at()).on === 1, 'السهم بيلفّ على الستة ويرجع للأول ' + seen);
  await p.tap('#ld-prev'); await p.tap('#ld-prev'); ok((await at()).id === ids[4], 'وسهم الرجوع');
  ok(await p.evaluate(() => { const L = [...document.querySelectorAll('#ld-pick .lk')]; return L.length === 2 && L.every(e => e.tagName !== 'BUTTON' && /مقفول/.test(e.getAttribute('aria-label'))); }), 'السلاحين النادرين باينين ومقفولين');
  const spin = await p.evaluate(async () => { const a = __dn.ui.armory, st = document.getElementById('ld-stage'), r = st.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, ev = (t, X, e = st) => e.dispatchEvent(new PointerEvent(t, { pointerId: 7, clientX: X, clientY: y, bubbles: true, pointerType: 'touch' })); const y0 = a.yaw; ev('pointerdown', x); for (let i = 1; i < 9; i++) ev('pointermove', x + i * 12, window); const dy = a.yaw - y0; ev('pointerup', x + 96, window); for (let i = 0; i < 2; i++) { ev('pointerdown', x); ev('pointerup', x, window); } const back = a.back0; return { dy, back }; }); ok(spin.dy > .2 && spin.back === true, 'سحب الصباع بيلفّ السلاح، ولمستين بيرجّعوه ' + JSON.stringify(spin));
  // الرفعة ماوصلتش (التاب اتبدّل، التليفون رنّ، أو اللمسة اتسحبت): مفيش صباع عالق
  const stuck = await p.evaluate(() => { const a = __dn.ui.armory, st = document.getElementById('ld-stage'), r = st.getBoundingClientRect(), o = { pointerId: 9, clientX: r.x + 200, clientY: r.y + 40, bubbles: true, pointerType: 'touch' }, out = []; for (const go of [() => window.dispatchEvent(new Event('blur')), () => st.dispatchEvent(new PointerEvent('lostpointercapture', o)), () => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }]) { st.dispatchEvent(new PointerEvent('pointerdown', o)); const held = a.hands.size; go(); out.push([held, a.hands.size]); a.hands.clear(); } return out; }); ok(stuck.every(([a, b]) => a === 1 && b === 0), 'صباع نازل والرفعة ماوصلتش (blur، سحب اللمسة، التاب اتخبّى): مابيفضلش عالق ' + JSON.stringify(stuck));
  // «حركة أقل» بترسم عند التغيير بس: الفيديو بعت resize والمقاس زي ما هو، والكانفاس اتمسح، فلازم يترسم تاني لوحده
  const blank = await p.evaluate(async () => { const a = __dn.ui.armory, raf = () => new Promise(requestAnimationFrame), had = document.body.classList.contains('calm'); document.body.classList.add('calm'); a.touched = performance.now(); for (let i = 0; i < 400 && (a.live || a.dirty); i++) await raf(); await raf(); const n = a.drawn; await raf(); await raf(); const still = a.drawn === n; document.getElementById('cam').dispatchEvent(new Event('resize')); await raf(); await raf(); const after = a.drawn - n; if (!had) document.body.classList.remove('calm'); return { still, after }; }); ok(blank.still && blank.after > 0, 'المقاس اتعاد من حدث الفيديو وهو ساكن: السلاح بيترسم تاني ' + JSON.stringify(blank));
}

// ---------- 1ب) الرئيسية والتجهيز: الاختيار بيوصل للّعب وبيتحفظ، الأرقام من weapons.js، والأسامي كلام بس ----------
{
  const { b, c } = await open(process.env.KIND || 'chromium', { w: 667, h: 375, ui: 'clean' }), p = watch(await c.newPage()); await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun);
  // الـcanvas عليه كمان الدايرة المنوّرة والقاعدة، فمكان السلاح بنقط الموديل نفسه بعد آخر فريم، وبالبكسل إنه مرسوم جواه فعلًا
  const shown = async () => { await p.evaluate(() => __dn.ui.armory.home()); await p.waitForFunction(() => { const a = __dn.ui.armory; a.touched = performance.now(); return a.cur?.t === 1 && !a.back0 && !a.moving && !a.old.length; }); return p.evaluate(() => { __dn.frame(performance.now()); const b = __dn.ui.armory.bounds(), g = __dn.gun.r.domElement, k = g.width / innerWidth, w = Math.round((b.r - b.l) / 4), h = Math.round((b.b - b.t) / 4), x = document.createElement('canvas'); x.width = w; x.height = h; const q = x.getContext('2d'); q.drawImage(g, b.l * k, b.t * k, (b.r - b.l) * k, (b.b - b.t) * k, 0, 0, w, h); const d = q.getImageData(0, 0, w, h).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 200; return n > w * h * .2 ? b : null; }); };
  const inside = (g, sel) => p.evaluate(([g, sel]) => { const r = document.querySelector(sel).getBoundingClientRect(); return !!g && g.l > r.left - 8 && g.r < r.right + 8 && g.t > r.top - 10 && g.b < r.bottom + 10 && g.r - g.l > r.width * .4; }, [g, sel]);
  await p.waitForFunction(() => document.body.classList.contains('gun3d')); ok(await inside(await shown(), '#show'), 'الرئيسية: السلاح مرسوم جوه مكانه'); ok(await p.evaluate(() => document.getElementById('last').hidden && document.getElementById('reels').hidden), '«آخر ماتش» و«لقطاتك» مخفيين وهما فاضيين');
  await p.tap('#show'); await p.waitForFunction(() => __dn.S.screen === 'loadout'); ok(await inside(await shown(), '#ld-stage'), 'التجهيز: السلاح مرسوم جوه مكانه');
  const { WEAPONS, rows, sniper } = await p.evaluate(async () => {
    const { WEAPONS, bars, damage } = await import('./js/weapons.js'), { VESTS } = await import('./js/gear.js'), { absorb } = await import('./js/rules/referee.js'), { killShots, shotsWord } = await import('./js/ui/loadout.js'), { stats, line } = await import('./js/ui/gunstats.js'), rows = [];
    for (const w of WEAPONS) { __dn.ui.loadout.open(w.side ? 'side' : 'main'); if (!w.side) __dn.ui.loadout.set('main', w.id); const t = document.getElementById('ld-card'), n = z => { const q = { hp: 100, sh: 50 }; let k = 0; while (q.hp > 0) { absorb(q, damage(w, z, 0, w.pellets || 1), w.shieldK); k++; } return k; }, B = bars(w), T = stats(w), V = [...t.querySelectorAll('.ld-b>div')], num = V.map(e => +e.querySelector('b').textContent), raw = V.map(e => e.querySelector('small').textContent); rows.push([w.id, t.querySelector('h3').textContent === w.name && t.querySelector('.tag').textContent === w.kind && t.querySelector('.ld-h p').textContent === line(w).join('، و'), V.length === 6 && V.every((e, i) => num[i] === T[i].v && e.querySelector('i').style.transform === `scaleX(${num[i] / 100})`) && num[0] === B[0] && num[2] === B[1] && num[4] === B[2] && num[3] === B[5], raw[1].startsWith(w.mag + ' ') && raw[5] === w.reload + ' ث' && raw[2].startsWith(w.rpm + '/'), killShots(w) === n('body') && killShots(w, 'head') === n('head') && t.querySelector('.ld-k').textContent === (n('body') === n('head') ? `من قريب: ${shotsWord(n('body'))}، في الجسم أو الراس` : `من قريب: ${shotsWord(n('body'))} في الجسم، أو ${shotsWord(n('head'))} في الراس`)]); }
    __dn.ui.loadout.open('vest'); for (const k in VESTS) { __dn.ui.loadout.set('vest', k); rows.push([k, document.querySelector('#ld-card .ld-n dd').textContent === String(VESTS[k].sh)]); } return { WEAPONS: WEAPONS.length, rows, sniper: WEAPONS.find(w => w.id === 'saqr').name };
  }); const off = rows.filter(r => r.includes(false)); ok(WEAPONS === 6 && !off.length, 'كروت الـ6 أسلحة والـ3 سترات: الاسم والشرايط و«في كام طلقة» زي weapons.js وgear.js وحسبة الحكم ' + JSON.stringify(off));
  { const o = []; for (const [w, h] of [[568, 320], [667, 375], [844, 390], [320, 568], [390, 844]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(60); o.push(...await names(p)); } await p.setViewportSize({ width: 667, height: 375 }); ok(!o.length, 'أطول أسامي الأسلحة كاملة في الصف والخانة والعنوان والرئيسية واللوبي ' + [...new Set(o)].join('، ')); }
  await p.evaluate(() => __dn.ui.loadout.open('main')); await hands(p, ok); await p.tap('#ld-pick button:nth-child(4)'); await p.tap('#ld-tabs [data-slot=kit]'); await p.tap('#ld-pick button:nth-child(2)'); await p.tap('#ld-tabs [data-slot=vest]'); await p.tap('#ld-pick button:nth-child(3)'); await p.tap('#ld-pick [role=switch]'); await p.tap('#ld-ok'); ok(await p.evaluate(() => document.body.dataset.screen === 'home'), '«تأكيد» بترجّع للرئيسية');
  const want = JSON.stringify({ main: 'saqr', side: 'ladgha', kit: 'flash', vest: 'heavy', helmet: false }); ok(await p.evaluate(() => JSON.stringify(__dn.ui.loadout.v)) === want, 'الاختيار باللمس اتسجّل'); await p.reload(); await p.waitForFunction(() => window.__dn?.gun.gun); ok(await p.evaluate(() => JSON.stringify(__dn.ui.loadout.v)) === want && await p.evaluate(n => document.querySelector('#strip [data-slot=main] b').textContent === n, sniper), 'ومحفوظ بعد قفل الصفحة وفتحها');
  // أسامي فيها HTML، والكارت
  await p.tap('#go-set'); await p.tap('#st-me'); await p.fill('#me-in', '<b id=x>هك</b>'.slice(0, 14)); await p.tap('#me-marks button:nth-child(5)'); await p.tap('#me-form .big'); await p.evaluate(() => __dn.ui.menu.ended({ title: '<img src=x onerror=1> كسب', big: '7', won: true })); ok(await p.evaluate(() => !document.querySelector('#home #x,#home img:not(.gp)') && document.getElementById('me-name').textContent.startsWith('<b id=x>') && document.getElementById('last-t').textContent.startsWith('<img') && !document.getElementById('last').hidden && document.getElementById('me-best').textContent.includes('كسبت 1') && localStorage.getItem('dn-mark') === 'crown'), 'الاسم والشعار وآخر ماتش: بيتحفظوا، وأي HTML في الاسم بيتكتب كلام');
  // ورقة «العب»
  await p.tap('#go-duel'); ok(await p.evaluate(() => !document.getElementById('play').hidden && document.getElementById('nick').value.startsWith('<b')), '«العب» بتفتح الورقة وفيها اسمك'); await p.fill('#nick', ''); await p.tap('#mk'); await p.waitForTimeout(150); ok(await p.evaluate(() => document.body.dataset.screen === 'home' && !document.getElementById('play').hidden && /اسمك/.test(document.getElementById('toast').textContent)), 'من غير اسم: بيقولك اكتبه ومابيطلبش كاميرا'); await p.tap('#play-x'); await modes(p, ok);
  await p.goto(base + '/?debug&r=48213'); await p.waitForFunction(() => window.__dn?.gun.gun); ok(await p.evaluate(() => document.getElementById('rc').value === '48213' && /مستنيك/.test(document.getElementById('go').textContent)), 'رابط دعوة: الرقم مكتوب، وباين على زرار «العب»'); await p.evaluate(() => localStorage.setItem('dn-mode', 'solo')); await p.reload(); await p.waitForFunction(() => window.__dn?.gun.gun && document.documentElement.classList.contains('ready')); await p.tap('#go'); ok(await p.evaluate(() => !document.getElementById('play').hidden && document.body.dataset.screen === 'home'), 'رابط دعوة وآخر وضع تدريب: «العب» بيفتح ورقة الدخول مش التدريب');
  // أحجام ملفات العين المكتوبة في eyefiles.js هي الحقيقية، عشان النسبة تبقى حقيقية
  const sz = await p.evaluate(async () => { const { FILES } = await import('./js/ui/eyefiles.js'), o = []; for (const [f, n] of FILES) { const k = (await (await fetch('./' + f)).arrayBuffer()).byteLength; if (k !== n) o.push(`${f}: ${k} مش ${n}`); } return o; }); ok(!sz.length, 'أحجام ملفات العين مظبوطة ' + sz.join('، ')); await b.close();
}

// ---------- 2) لعب حقيقي: لف الموبايل، قفل التطبيق، تنبيه iPhone، الصباعين ----------
async function play(kind, { ua, app } = {}) {
  const { b, c } = await open('chromium', { w: 844, h: 390, ua });
  if (app) await c.addInitScript(() => { window.__locks = []; window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { ScreenOrientation: { lock: async o => window.__locks.push(o.orientation), unlock: async () => window.__locks.push('free') }, KeepAwake: { keepAwake: async () => { }, allowSleep: async () => { } }, Haptics: { impact: async () => { }, vibrate: async () => { } } } }; });
  const p = watch(await c.newPage()); await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun); await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.live); return { b, c, p };
}
const turn = p => p.evaluate(() => { const e = document.getElementById('turn'), s = getComputedStyle(e); return s.display !== 'none' && e.getBoundingClientRect().width > 0; });
{ // متصفح عادي (مفيش قفل): بالطول تظهر، بالعرض تختفي، والماتش مكمّل
  const { b, p } = await play();
  ok(!await turn(p), 'بالعرض: شاشة «لف الموبايل» مش ظاهرة');
  const w0 = await p.evaluate(() => __dn.drones.wave + ':' + __dn.S.live);
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(250);
  ok(await turn(p), 'بالطول وقت اللعب: «لف الموبايل» ظاهرة');
  const top = await p.evaluate(() => { const r = document.getElementById('fire').getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('#turn') !== null; });
  ok(top, 'الشاشة بتغطي الزراير بالطول (مفيش ضرب بالغلط)');
  ok(await p.evaluate(() => __dn.S.live && __dn.drones.run && __dn.S.mode === 'solo'), 'الماتش مكمّل تحتها');
  ok(await p.evaluate(() => document.getElementById('turnhint').hidden), 'التنبيه الصغير لسه مخفي قبل 4 ثواني');
  await p.waitForTimeout(4200); ok(await p.evaluate(() => !document.getElementById('turnhint').hidden && /الدوران/.test(document.getElementById('turnhint').textContent)), 'بعد 4 ثواني من غير لف: تنبيه قفل الدوران');
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(250);
  ok(!await turn(p), 'بعد اللف: اختفت لوحدها'); ok(await p.evaluate(() => document.getElementById('turnhint').hidden), 'والتنبيه اختفى معاها');
  ok(await p.evaluate(() => __dn.S.mode === 'solo' && __dn.S.live && __dn.drones.run), 'والماتش لسه شغّال');
  await b.close();
}
{ // iPhone: نفس الشاشة، والتنبيه بيتكلم عن مركز التحكم
  const { b, p } = await play('ios', { ua: IPHONE });
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(4300);
  ok(await p.evaluate(() => /مركز التحكم/.test(document.getElementById('turnhint').textContent)), 'iPhone: التنبيه بيقول مركز التحكم'); await b.close();
}
{ // تطبيق (Capacitor وهمي): القفل نجح فمفيش شاشة «لف الموبايل»، ولو القفل ماشتغلش فعلًا بتظهر بعد ثانيتين
  const { b, p } = await play('app', { app: true });
  ok(await p.evaluate(() => __locks.includes('landscape')), 'التطبيق: اتطلب قفل بالعرض من platform');
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(600);
  ok(!await turn(p), 'التطبيق والقفل نجح: مفيش شاشة «لف الموبايل»');
  await p.waitForTimeout(1900); ok(await turn(p), 'لو فضل بالطول أكتر من ثانيتين برغم القفل: بتظهر'); await b.close();
}
{ // صباعين مع بعض (CDP): ضرب + تصويب، وضرب + تعمير، من غير ما واحد يفك التاني
  const { b, c, p } = await play(); const cdp = await c.newCDPSession(p);
  const at = id => p.evaluate(id => { const r = document.getElementById(id).getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; }, id);
  const pt = (id, o) => ({ ...o, id, radiusX: 8, radiusY: 8, force: 1 }); const F = await at('fire'), A = await at('aim'), R = await at('rel'), G = await at('frag');
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  await send('touchStart', [pt(1, F)]); await p.waitForTimeout(80); ok(await p.evaluate(() => __dn.S.hold), 'صباع على «اضرب»: بيضرب');
  await send('touchStart', [pt(1, F), pt(2, A)]); await p.waitForTimeout(80);
  ok(await p.evaluate(() => __dn.S.hold && __dn.S.ads), 'صباع تاني على «تصويب» والضرب شغّال');
  await send('touchEnd', [pt(1, F)]); await p.waitForTimeout(80); ok(await p.evaluate(() => !__dn.S.hold && __dn.S.ads), 'فكّينا الضرب والتصويب فضل');
  await send('touchEnd', []); await send('touchStart', [pt(1, F)]); await send('touchStart', [pt(1, F), pt(2, R)]); await p.waitForTimeout(100);
  ok(await p.evaluate(() => __dn.S.hold && __dn.S.reloading > 0), 'ضرب وتعمير في نفس الوقت من غير تعطيل');
  const n0 = await p.evaluate(() => __dn.S.frag); await send('touchStart', [pt(1, F), pt(2, R), pt(3, G)]); await p.waitForTimeout(80); await send('touchEnd', [pt(3, G)]); await p.waitForTimeout(80); // القنبلة بتترمي لما الصباع يترفع
  ok(await p.evaluate(n => __dn.S.frag === n - 1 && __dn.S.hold, n0), '3 صباع: قنبلة وإنت ماسك الضرب');
  await send('touchEnd', []); await p.waitForTimeout(100);
  ok(await p.evaluate(() => !__dn.S.hold && ![...document.querySelectorAll('#hud button.down')].length), 'كل الصباع اترفعت: مفيش زرار فاضل مضغوط');
  // مسح الإحساس: سحب الصباع بره الزرار وهو ماسكه مايفكّش الضرب
  await send('touchStart', [pt(1, F)]); await send('touchMove', [pt(1, { x: F.x - 200, y: F.y - 100 })]); await p.waitForTimeout(80); ok(await p.evaluate(() => __dn.S.hold), 'سحب الصباع بره الزرار والضرب فاضل'); await send('touchEnd', []);
  await b.close();
}

// ---------- 2ب) «عدّل الأزرار»: حجم وشفافية لكل زرار، قوالب، وإعدادات قديمة أو بايظة ما توقّعش الشاشة ----------
{
  // إعدادات محفوظة قديمة (من غير btn، وnums بوليان)، وبايظة (قيم برّه المدى، نوع غلط، أسامي مش موجودة)، ونص مش JSON
  const OLD = { level: 'full', hand: 'right', size: 1.2, nums: true, pos: { full: { fire: { x: .02, y: -.03 } } } };
  const BAD = { level: 'full', size: 'ضخم', btn: { full: { constructor: { s: 2, a: 2 }, toString: { s: 0, a: 0 }, hasOwnProperty: { s: 2, a: 2 }, fire: { s: 9, a: 'x' }, nope: { s: 0, a: 0 }, aim: null, rel: { s: 2, a: 0 }, swp: 'x' }, clean: 'zzz' }, pos: { full: 'x', clean: { gear: { x: NaN, y: 5 } } } };
  for (const [name, raw] of [['قديمة', OLD], ['بايظة', BAD], ['نص مش JSON', '{{{'], ['null', 'null'], ['مصفوفة', '[1,2]']]) {
    const { b, c } = await open(process.env.KIND || 'chromium', { w: 844, h: 390, ui: 'full' }); await c.addInitScript(r => { try { localStorage.setItem('dn-ui', r); } catch { } }, typeof raw === 'string' ? raw : JSON.stringify(raw));
    const p = watch(await c.newPage()), pe = errs.length; await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun); await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.live || document.body.dataset.screen === 'warn');
    const r = await p.evaluate(() => { const v = __dn.ui.settings.v, f = document.getElementById('fire').getBoundingClientRect(), rl = document.getElementById('rel'); return { v: JSON.stringify(v.btn), level: v.level, size: v.size, nums: v.nums, pos: JSON.stringify(v.pos), fire: f.width > 40 && f.right <= innerWidth && f.bottom <= innerHeight, ks: rl.style.getPropertyValue('--ks'), am: rl.style.getPropertyValue('--am') }; });
    if (name === 'قديمة') ok(r.level === 'full' && r.size === 1.2 && r.nums === 'on' && r.v === '{}' && r.pos.includes('"fire"') && r.fire, 'إعدادات قديمة (من غير btn): شغّالة، والمكان والحجم العام زي ما هم ' + JSON.stringify(r));
    else if (name === 'بايظة') ok(r.v === JSON.stringify({ full: { rel: { s: 2, a: 0 } } }) && r.size === 1 && r.pos === '{}' && r.ks === '1.12' && r.am === '0.6' && r.fire, 'إعدادات بايظة: القيم الصح بس هي اللي اتقبلت، والباقي رجع للأصل ' + JSON.stringify(r));
    else ok(r.level === 'clean' && r.v === '{}' && r.pos === '{}', `تخزين «${name}»: الافتراضي، والشاشة اشتغلت ` + JSON.stringify(r));
    await b.close();
  }
  // الشاشة: اختيار زرار، حجمه وشفافيته، القوالب، الحفظ، «رجّع الأصلي»
  for (const [level, w, h, tap] of [['clean', 844, 390, 'rel'], ['full', 568, 320, 'swp']]) {
    const { b, c } = await open(process.env.KIND || 'chromium', { w, h, ui: level }), p = watch(await c.newPage()); await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun); await p.tap('#go-set'); await p.tap('#st-move'); await p.waitForTimeout(150);
    const bar = () => p.evaluate(() => { const r = document.getElementById('editbar').getBoundingClientRect(), o = []; for (const id of ['fire', 'aim', 'rel', 'swp', 'frag', 'smk', 'med', 'ping', 'gear']) { const e = document.getElementById(id), q = e.getBoundingClientRect(); if (!q.width || getComputedStyle(e).display === 'none') continue; const f = getComputedStyle(e, '::before'), cx = q.x + q.width / 2, cy = q.y + q.height / 2, fw = f.content !== 'none' ? parseFloat(f.width) : q.width; if (cx + fw / 2 > r.left && cx - fw / 2 < r.right && cy + fw / 2 > r.top && cy - fw / 2 < r.bottom) o.push(id); } return { o, top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: innerWidth, h: innerHeight, hidden: document.getElementById('editbar').hidden }; });
    const bb = await bar(); ok(!bb.hidden && bb.left >= 0 && bb.right <= bb.w && bb.top >= 0 && bb.bottom < bb.h * .6, `${level} ${w}×${h}: شريط «عدّل الأزرار» جوه الشاشة وفي النص الفوقاني ` + JSON.stringify(bb)); ok(!bb.o.length, `${level} ${w}×${h}: الشريط مابيغطّيش أي زرار ` + bb.o.join('،'));
    ok(await p.evaluate(() => [...document.querySelectorAll('#editbar button')].every(b => b.getBoundingClientRect().height >= 43.5)), `${level}: كل أزرار الشريط 44px أو أكتر`);
    ok(await p.evaluate(() => document.querySelectorAll('#ed-tpl [data-t]').length === 3 && !!document.getElementById('ed-reset')), `${level}: 3 قوالب وزرار «رجّع الأصلي»`);
    await p.tap('#' + tap); ok(await p.evaluate(() => document.getElementById('ed-name').textContent !== 'المس زرار'), `${level}: لمسة على زرار بتختاره`);
    await p.tap('#editbar [data-k=s] button:nth-child(3)'); await p.tap('#editbar [data-k=a] button:nth-child(1)');
    const st = () => p.evaluate(id => { const e = document.getElementById(id); return { ks: e.style.getPropertyValue('--ks'), am: e.style.getPropertyValue('--am') }; }, tap);
    let r = await st(); ok(r.ks === '1.12' && r.am === '0.6', `${level}: حجم «كبير» وشفافية «خفيف» لزرار واحد ` + JSON.stringify(r));
    ok(await p.evaluate(id => [...document.querySelectorAll('#hud .hb')].filter(e => e.id !== id && (e.style.getPropertyValue('--ks') || e.style.getPropertyValue('--am'))).length === 0, tap), `${level}: باقي الزراير ماتغيّرتش`);
    await p.tap('#editbar [data-t=big]'); r = await p.evaluate(ids => ids.map(i => document.getElementById(i).style.getPropertyValue('--ks')), level === 'full' ? ['fire', 'aim', 'rel', 'swp', 'frag', 'smk', 'med', 'ping'] : ['gear', 'rel', 'med', 'ping']); ok(r.every(x => x === '1.12'), `${level}: قالب «إبهام كبير»: كل الزراير 1.12 ` + r.join());
    await p.tap('#editbar [data-t=light]'); r = await p.evaluate(() => [...document.querySelectorAll('#hud .hb')].map(e => e.style.getPropertyValue('--am')).filter(Boolean)); ok(r.length >= 3 && r.every(x => x === '0.6'), `${level}: قالب «خفيف»: الشفافية 0.6 ` + r.join());
    await p.tap('#editbar [data-t=big]'); await p.tap('#ed-ok'); await p.waitForTimeout(100);
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('dn-ui-btn')) || {}); ok(Object.keys(saved[level] || {}).length >= 3 && Object.values(saved[level]).every(x => x.s === 2 && x.a === 1), `${level}: القالب اتحفظ ` + JSON.stringify(saved));   // الأحجام في dn-ui-btn (0.9.2 بتعيد حفظ dn-ui من غيرها)
    ok(await p.evaluate(() => !('btn' in JSON.parse(localStorage.getItem('dn-ui')))), `${level}: dn-ui مافيهوش btn بعد الحفظ`);
    await p.reload(); await p.waitForFunction(() => window.__dn?.gun.gun); ok(await p.evaluate(id => document.getElementById(id).style.getPropertyValue('--ks') === '1.12', tap), `${level}: بعد إعادة التحميل لسه شغّال`);
    await p.tap('#go-set'); await p.tap('#st-move'); await p.waitForTimeout(100); await p.tap('#ed-reset'); await p.tap('#ed-ok'); await p.waitForTimeout(100);
    ok(await p.evaluate(() => { const v = { btn: JSON.parse(localStorage.getItem('dn-ui-btn')) || {} }; return !Object.keys(v.btn[document.body.dataset.ui] || {}).length && ![...document.querySelectorAll('#hud .hb')].some(e => e.style.getPropertyValue('--ks')); }), `${level}: «رجّع الأصلي» رجّعت كل الأحجام`);
    await b.close();
  }
}

// ---------- 3) الشكر والنسخة ----------
{
  const { b, c } = await open('chromium', { w: 844, h: 390 }), p = watch(await c.newPage()); await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun);
  ok(await p.evaluate(() => { const t = document.getElementById('toast'); t.style.transition = 'none'; t.classList.add('on'); const c = getComputedStyle(t).color; t.classList.remove('on'); t.style.transition = ''; return c === 'rgb(255, 255, 255)'; }), 'الرسالة السريعة برّه الماتش كلامها فاتح على غامق');
  await p.tap('#go-set'); const { VERSION } = await p.evaluate(() => import('./js/ui/version.js'));
  ok(await p.evaluate(v => document.getElementById('ver').textContent === 'نسخة ' + v, VERSION), `#ver بيقرا من version.js (${VERSION})`);
  await p.tap('#go-credits'); await p.waitForTimeout(100); ok(await p.evaluate(() => document.body.dataset.screen === 'credits' && document.getElementById('settings').hidden), 'زرار الشكر في الإعدادات بيفتح الشاشة');
  const t = await p.evaluate(() => ({ n: document.querySelectorAll('#crlist li').length, txt: document.getElementById('credits').textContent, bad: [...document.querySelectorAll('#crlist a')].filter(a => !/^https:/.test(a.href) || a.rel !== 'noopener noreferrer').length }));
  const { CREDITS } = await p.evaluate(() => import('./js/ui/credits.js'));
  ok(t.n === CREDITS.length && t.n > 0, `كل ${CREDITS.length} مصدر ظاهر`); ok(['DJMaesen', 'Cransh', 'Vincent Sevedge', 'Quaternius', 'three.js', 'MediaPipe', 'Lalezar', 'Readex', 'CC BY 4.0', 'CC BY 3.0', 'اتعدّلت'].every(s => t.txt.includes(s)), 'الأسامي والرخص وجملة التعديل موجودة');
  ok(CREDITS.every(x => x.what && x.by && x.url && x.license && typeof x.changed === 'boolean'), 'بيانات الشكر حسب العقد'); ok(t.bad === 0, 'كل الروابط https وrel=noopener');
  await p.tap('#crback'); await p.waitForTimeout(100); ok(await p.evaluate(() => document.body.dataset.screen === 'home'), 'رجوع من الشكر للرئيسية');
  await b.close();
}
ok(errs.length === 0, 'مفيش pageerror' + (errs.length ? ': ' + errs.join(' | ') : ''));
process.exit(bad ? 1 : 0);
