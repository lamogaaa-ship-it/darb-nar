// الواجهة بالعرض: لقطات لكل الشاشات، «لف الموبايل» بتظهر وتختفي، الصباعين مع بعض، الشكر، والنسخة.
// KIND=webkit بيشغّل لقطات الشاشات على WebKit (Safari). محتاج سطور الربط في main.js (docs/patches/ui-w1.patch). الصوت مكتوم والكاميرا وهمية.
import { open } from './lib.mjs';
const base = process.argv[2] || 'http://127.0.0.1:8080', out = process.env.OUT; let bad = 0;
const ok = (cond, msg) => { if (!cond) bad++; console.log(cond ? 'OK  ' : 'FAIL', msg); return cond; };
const LAND = [[568, 320], [667, 375], [740, 360], [812, 375], [844, 390], [932, 430]], PORT = [[320, 568], [375, 667], [390, 844], [430, 932]];
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const errs = []; const watch = p => { p.on('pageerror', e => errs.push(e.message)); return p; };

// ---------- 1) كل الشاشات اللي قبل اللعب وبعده ----------
const SCREENS = {
  home: () => { document.body.dataset.screen = 'home'; },
  warn: () => { document.body.dataset.screen = 'warn'; },
  'lobby-enter': () => { document.getElementById('enter').hidden = false; document.getElementById('room').hidden = true; document.body.dataset.screen = 'lobby'; },
  'lobby-room': () => {
    document.getElementById('enter').hidden = true; document.getElementById('room').hidden = false; document.getElementById('code').textContent = '48213'; document.getElementById('qr').innerHTML = '<svg viewBox="0 0 10 10"><path d="M0 0h10v10H0z M2 2h2v2H2z M6 6h2v2H6z" fill="#17120e" fill-rule="evenodd"/></svg>';
    document.getElementById('tip').textContent = 'كل واحد يصوّر لبس التانيين، عشان اللعبة تعرفكم من الغُرب.'; document.querySelector('#mode button').classList.add('on');
    document.getElementById('plist').innerHTML = ['أنا (إنت)', 'سعيد', 'منى', 'كريم'].map((n, i) => `<li><span class="sw"><i style="background:oklab(.6 .1 .05)"></i><i style="background:oklab(.3 0 0)"></i></span><div><span>${n}</span><small>${i ? 'لسه ماصوّرتوش' : 'لبسك متسجّل'}</small></div><div class="act">${i ? '<button>صوّره</button>' : ''}</div></li>`).join('');
    const s = document.getElementById('start'); s.hidden = false; document.body.dataset.screen = 'lobby';
  },
  scan: () => { document.getElementById('scname').textContent = 'سعيد'; document.body.dataset.screen = 'scan'; },
  done: () => { document.getElementById('dtitle').textContent = 'كسبت'; document.getElementById('dbig').textContent = '10'; document.getElementById('dlist').innerHTML = ['أنا', 'سعيد', 'منى', 'كريم'].map((n, i) => `<li><span>${n}</span><b>${10 - i * 3}</b></li>`).join(''); document.body.dataset.screen = 'done'; },
  credits: () => { document.body.dataset.screen = 'credits'; },
};
// الأزرار اللي لازم تفضل باينة كاملة من غير سكرول في العرض
const MUST = { home: ['go-duel', 'go-solo', 'go-lab', 'go-credits', 'prev', 'next'], warn: ['okwarn'], 'lobby-enter': ['mk', 'nick', 'rc'], 'lobby-room': ['start', 'share'], scan: ['sccancel'], done: ['again', 'dhome'], credits: ['crback'] };
{
  const { b, c } = await open(process.env.KIND || 'chromium', { w: 568, h: 320 }), p = watch(await c.newPage());
  await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun);
  for (const [name, land] of [['العرض', LAND], ['الطول', PORT]]) for (const [w, h] of land) {
    await p.setViewportSize({ width: w, height: h }); const bad0 = bad;
    for (const [sn, fn] of Object.entries(SCREENS)) {
      await p.evaluate(fn); await p.waitForTimeout(60);
      const r = await p.evaluate(({ must, sn, land }) => {
        const o = [], W = innerWidth, H = innerHeight, sc = document.scrollingElement;
        if (sc.scrollWidth > W + 1) o.push('سكرول أفقي');
        const scr = document.querySelector('.screen[style],#' + (sn.split('-')[0] === 'lobby' ? 'lobby' : sn)) || document.getElementById(sn.split('-')[0]);
        if (scr && scr.scrollWidth > scr.clientWidth + 1) o.push('محتوى أعرض من الشاشة');
        for (const id of must) { const e = document.getElementById(id), r = e.getBoundingClientRect(); if (!r.width) { o.push(id + ' مش باين'); continue; } if (land && (r.top < -.5 || r.left < -.5 || r.right > W + .5 || r.bottom > H + .5)) o.push(id + ' بيقطع برّه الشاشة'); if (e.tagName === 'BUTTON' && Math.min(r.width, r.height) < 44 && id !== 'prev' && id !== 'next') o.push(id + ' أصغر من 44px'); }
        for (const e of document.querySelectorAll('.screen button')) { const r = e.getBoundingClientRect(); if (r.width && e.scrollWidth > e.clientWidth + 2) o.push('نص بيفيض في زرار ' + (e.id || e.textContent.trim().slice(0, 10))); }
        return o;
      }, { must: MUST[sn], sn, land: name === 'العرض' || sn !== 'lobby-room' && sn !== 'credits' });
      // «ابدأ» في اللوبي بـ4 لاعبين لازم تبقى باينة من غير سكرول حتى بالطول (sticky)
      const ss = sn === 'lobby-room' ? await p.evaluate(() => { const r = document.getElementById('start').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + .5 && r.height > 40; }) : true;
      if (!ss) r.push('زرار ابدأ مقطوع');
      if (r.length) bad++; if (r.length || (out && w === 568) || (out && w === 844)) console.log(r.length ? 'FAIL' : 'OK  ', `${name} ${w}x${h} ${sn}`, r.join('، '));
      if (out) await p.screenshot({ path: `${out}/${sn}_${w}x${h}.png` });
    }
    console.log(bad === bad0 ? 'OK  ' : 'FAIL', `كل الشاشات ${name} ${w}x${h}`);
  }
  await b.close();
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

// ---------- 3) الشكر والنسخة ----------
{
  const { b, c } = await open('chromium', { w: 844, h: 390 }), p = watch(await c.newPage()); await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun);
  const { VERSION } = await p.evaluate(() => import('./js/ui/version.js'));
  ok(await p.evaluate(v => document.getElementById('ver').textContent === 'نسخة ' + v, VERSION), `#ver بيقرا من version.js (${VERSION})`);
  await p.tap('#go-credits'); await p.waitForTimeout(100); ok(await p.evaluate(() => document.body.dataset.screen === 'credits'), 'زرار الشكر بيفتح الشاشة');
  const t = await p.evaluate(() => ({ n: document.querySelectorAll('#crlist li').length, txt: document.getElementById('credits').textContent, bad: [...document.querySelectorAll('#crlist a')].filter(a => !/^https:/.test(a.href) || a.rel !== 'noopener noreferrer').length }));
  const { CREDITS } = await p.evaluate(() => import('./js/ui/credits.js'));
  ok(t.n === CREDITS.length && t.n > 0, `كل ${CREDITS.length} مصدر ظاهر`); ok(['DJMaesen', 'Cransh', 'Vincent Sevedge', 'Quaternius', 'three.js', 'MediaPipe', 'Lalezar', 'Readex', 'CC BY 4.0', 'CC BY 3.0', 'اتعدّلت'].every(s => t.txt.includes(s)), 'الأسامي والرخص وجملة التعديل موجودة');
  ok(CREDITS.every(x => x.what && x.by && x.url && x.license && typeof x.changed === 'boolean'), 'بيانات الشكر حسب العقد'); ok(t.bad === 0, 'كل الروابط https وrel=noopener');
  await p.tap('#crback'); await p.waitForTimeout(100); ok(await p.evaluate(() => document.body.dataset.screen === 'home'), 'رجوع من الشكر للرئيسية');
  await b.close();
}
ok(errs.length === 0, 'مفيش pageerror' + (errs.length ? ': ' + errs.join(' | ') : ''));
process.exit(bad ? 1 : 0);
