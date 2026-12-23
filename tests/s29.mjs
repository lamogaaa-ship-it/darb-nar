// صف «جودة الرسم» في الإعدادات (SHIP 3.9): تلقائي / عالية / متوسطة / خفيفة. محاكاة Chromium على الجهاز، مش موبايل حقيقي.
//   node tests/s29.mjs [url]     SIZE=WxH,... (الافتراضي مقاسات البوابة الخمسة)
// الاختيار بيثبّت درجة المنظّم (js/cine/gov.js pin) فبيغيّر body.dataset.q فورًا (حتى وسط التدريب) ويتحفظ في dn-q، و«تلقائي» بيرجّع المنظّم، وقيمة تالفة = تلقائي.
import { open } from './lib.mjs';
const base = (process.argv[2] || 'http://127.0.0.1:8080').replace(/\/$/, ''); let bad = 0;
const ok = (c, m, v) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', m, c || v === undefined ? '' : JSON.stringify(v)); return c; };
const SIZES = (process.env.SIZE || '568x320,667x375,844x390,910x390,932x430').split(',').map(s => s.split('x').map(Number));
const { b, c } = await open('chromium', { w: 844, h: 390, ui: 'clean' });
const go = async (store = {}, size = [844, 390]) => { const p = await c.newPage(); p.setDefaultTimeout(60000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message.slice(0, 140))); await p.setViewportSize({ width: size[0], height: size[1] }); await p.addInitScript(S => { if (sessionStorage.getItem('s29')) return; try { for (const k in S) localStorage.setItem(k, S[k]); } catch { } sessionStorage.setItem('s29', '1'); }, store); await p.goto(base + '/?debug', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__dn?.pc && document.documentElement.classList.contains('ready'), null, { timeout: 90000 }); await p.waitForTimeout(500); return p; };
const row = p => p.evaluate(() => { const r = document.getElementById('st-q'); if (!r) return null; const row = r.closest('.st-row'), seg = row.lastElementChild, btns = [...seg.children]; return { labels: btns.map(x => x.textContent.trim()), vals: btns.map(x => x.dataset.val), on: btns.filter(x => x.getAttribute('aria-checked') === 'true').map(x => x.dataset.val), note: row.querySelector('small')?.textContent || '' }; });
const q = p => p.evaluate(() => ({ q: document.body.dataset.q, pinned: __dn.pc.pinned, level: __dn.pc.level, stored: localStorage.getItem('dn-q') }));
const openSet = async p => { await p.evaluate(() => __dn.ui.settings.open()); await p.waitForTimeout(250); };
const pick = async (p, val) => { await p.evaluate(v => document.querySelector(`#st-q`).closest('.st-row').querySelector(`[data-val="${v}"]`).click(), val); await p.waitForTimeout(400); };

// ---------- 1) الشكل: ترتيب، تسميات، سطر الشرح ----------
{
  const p = await go(); await openSet(p); const r = await row(p);
  ok(!!r && r.vals.join() === 'auto,2,1,0' && r.labels.join() === 'تلقائي,عالية,متوسطة,خفيفة', '1) صف «جودة الرسم»: تلقائي / عالية / متوسطة / خفيفة بالترتيب ده', r);
  ok(!!r && r.on.join() === 'auto' && /تلقائي: اللعبة بتنزّل الجودة لوحدها لو الموبايل تقل/.test(r.note), '1) الافتراضي «تلقائي» وتحته سطر الشرح', r);
  await p.close();
}

// ---------- 2) الاختيار بيغيّر الدرجة فعلًا، وبيتحفظ، وبيفضل بعد reload ----------
{
  const p = await go({ 'dn-warned': '1' }); await openSet(p);
  const s0 = await q(p); await pick(p, '0'); const s1 = await q(p);
  ok(s1.q === '0' && s1.pinned === 0 && s1.stored === '0' && s0.stored === null, '2) «خفيفة»: body.dataset.q بقى 0 والمنظّم مثبّت والتخزين dn-q=0', { s0, s1 });
  await pick(p, '1'); const s2 = await q(p); ok(s2.q === '1' && s2.stored === '1', '2) «متوسطة»: q=1', s2);
  await pick(p, '2'); const s3 = await q(p); ok(s3.q === '2' && s3.stored === '2', '2) «عالية»: q=2', s3);
  await pick(p, '1'); await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__dn?.pc && document.documentElement.classList.contains('ready'), null, { timeout: 90000 }); await p.waitForTimeout(600);
  const s4 = await q(p); await openSet(p); const r4 = await row(p);
  ok(s4.q === '1' && s4.pinned === 1 && r4?.on.join() === '1', '2) بعد reload: لسه «متوسطة» (الدرجة والصف)', { s4, on: r4?.on });
  // «تلقائي»: التثبيت بيتشال والمنظّم يرجع يتحكم (المنظّم واقف في المتصفح اللي بيسوقه اختبار، فبنشغّله عشان نشوف auto)
  await pick(p, 'auto'); const s5 = await q(p); const auto = await p.evaluate(() => { __dn.pc.off = false; return __dn.pc.auto; });
  ok(s5.pinned === null && s5.stored === null && auto === true, '2) «تلقائي»: التثبيت اتشال، dn-q اتمسح، والمنظّم بقى بيتحكم', { s5, auto });
  await p.close();
}

// ---------- 3) وسط التدريب: بيتطبّق فورًا ----------
{
  const p = await go({ 'dn-warned': '1', 'dn-primed-cam': '1', 'dn-primed-motion': '1', 'dn-tutor': '1' });
  await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.mode === 'solo' && __dn.S.screen === 'hud' && __dn.S.live, null, { timeout: 90000 });
  await p.evaluate(() => __dn.ui.hud.pause(true)); await p.evaluate(() => document.getElementById('set').click()); await p.waitForTimeout(300);
  const before = await q(p); await pick(p, '0'); const after = await q(p);
  ok(after.q === '0' && before.q !== '0' && after.stored === '0', '3) وسط التدريب: «خفيفة» اتطبّقت فورًا من غير ما نخرج', { before, after });
  await p.close();
}

// ---------- 4) قيمة تالفة في dn-q = تلقائي ومايوقّعش ----------
for (const v of ['abc', '5', '-1', '1.5', '__proto__', '{}', '', 'NaN', 'undefined']) {
  const p = await go({ 'dn-q': v }); await openSet(p); const s = await q(p), r = await row(p);
  ok(!p.errs.length && s.pinned === null && s.q === '2' && r?.on.join() === 'auto', `4) dn-q=${JSON.stringify(v).slice(0, 12)}: تلقائي ومن غير خطأ`, { s, on: r?.on, errs: p.errs }); await p.close();
}

// ---------- 5) الصف على مقاسات البوابة: ظاهر ومش مقصوص ومقاس اللمس 44 ----------
for (const [w, h] of SIZES) {
  const p = await go({}, [w, h]); await openSet(p);
  const r = await p.evaluate(() => { const row = document.getElementById('st-q')?.closest('.st-row'); if (!row) return null; row.scrollIntoView({ block: 'center' }); const panel = document.querySelector('#settings > div').getBoundingClientRect(), bs = [...row.lastElementChild.children].map(x => { const r = x.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height), clip: x.scrollWidth > x.clientWidth + 1 }; }), rr = row.getBoundingClientRect(), note = row.querySelector('small'); return { bs, inside: bs.every(x => x.l >= panel.left - 1 && x.r <= panel.right + 1), minH: Math.min(...bs.map(x => x.h)), clip: bs.some(x => x.clip) || (note ? note.scrollWidth > note.clientWidth + 1 : false), rowRight: Math.round(rr.right), panelRight: Math.round(panel.right) }; });
  ok(!!r && r.inside && r.minH >= 44 && !r.clip, `5) ${w}x${h}: الصف جوه اللوحة، الزراير ≥44px ومفيش قص`, r); await p.close();
}
await b.close(); console.log(bad ? `${bad} فشل` : 'كله تمام'); process.exit(bad ? 1 : 0);
