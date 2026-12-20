// زراير اللعب (بالعرض بس): مفيش تراكب، مفيش زرار فوق العلامة أو برّه الشاشة، كل زرار ≥44px،
// ومفيش حاجة داخلة في النوتش يمين أو شمال. مقاسات من 568x320 لـ932x430.
import { open } from './lib.mjs';
const base = process.argv[2] || 'http://127.0.0.1:8080', out = process.env.OUT; let bad = 0;
const SIZES = [[568, 320], [640, 360], [667, 375], [740, 360], [812, 375], [844, 390], [896, 414], [932, 430]];
const NOTCH = [['', ''], ['شمال', ':root{--l:47px!important;--b:21px!important}'], ['يمين', ':root{--r:47px!important;--b:21px!important}'], ['الاتنين', ':root{--l:47px!important;--r:47px!important;--b:21px!important}']];
const { b, c } = await open('chromium', { w: 568, h: 320 }), p = await c.newPage(); p.on('pageerror', e => { console.log('FAIL pageerror', e.message); bad++; });
await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun); await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.live);
// حالة ماتش حقيقي: 4 لاعبين في النتيجة وتلات أسطر في الفيد، عشان نتأكد إنهم مايغطوش الزراير
await p.evaluate(() => {
  document.body.dataset.mode = 'duel'; document.getElementById('score').innerHTML = ['أنا 3', 'سعيد 2', 'منى 1', 'كريم 0'].map(t => `<div>${t}</div>`).join('');
  document.getElementById('clock').textContent = '2:41'; document.getElementById('sub').textContent = 'أول واحد يوصل 10';
  const f = document.getElementById('feed'); f.style.display = 'grid'; f.innerHTML = ['سعيد وقّع منى بـكاسر في الراس', 'أنا وقّعت كريم', 'منى رمى قنبلة', 'كريم خرج'].map(t => `<li style="animation:none">${t}</li>`).join('');
});
let st; const mark = (cond, msg) => { if (!cond) bad++; return cond ? null : msg; };
for (const [nl, css] of NOTCH) {
  if (st) await st.evaluate(e => e.remove()); st = css ? await p.addStyleTag({ content: css }).then(h => h.evaluateHandle(e => e)) : null;
  for (const [w, h] of SIZES) {
    if (nl && w < 740) continue; // نوتش وشريط تحت بيجوا مع موبايلات عرضها 740 وأكتر
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(120);
    const hit = await p.evaluate(() => {
      const cs = getComputedStyle(document.documentElement), L = parseFloat(cs.getPropertyValue('--l')) || 0, Rr = parseFloat(cs.getPropertyValue('--r')) || 0, B = parseFloat(cs.getPropertyValue('--b')) || 0;
      const get = (id, round) => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return { id, r, round: round ? r.width / 2 : 0, btn: e.tagName === 'BUTTON', cx: r.x + r.width / 2, cy: r.y + r.height / 2, vis: !!(r.width && r.height) }; };
      const R = [...['fire', 'aim', 'rel', 'swp', 'med', 'frag', 'smk'].map(i => get(i, 1)), get('quit'), get('life'), get('score'), get('feed'), get('mid')].filter(x => x.vis), o = [];
      const gap = (a, b) => a.round && b.round ? Math.hypot(a.cx - b.cx, a.cy - b.cy) - a.round - b.round : Math.max(Math.max(a.r.left - b.r.right, b.r.left - a.r.right), Math.max(a.r.top - b.r.bottom, b.r.top - a.r.bottom));
      for (let i = 0; i < R.length; i++) {
        const a = R[i]; if (a.r.left < L - .5 || a.r.top < 0 || a.r.right > innerWidth - Rr + .5 || a.r.bottom > innerHeight - B + .5) o.push(a.id + ' برّه المساحة الآمنة');
        if (a.btn && Math.min(a.r.width, a.r.height) < 44) o.push(a.id + ' أصغر من 44px');
        if (!['mid', 'feed', 'score'].includes(a.id) || a.id === 'feed') { const hx = Math.max(a.r.left - innerWidth / 2, innerWidth / 2 - a.r.right, 0), hy = Math.max(a.r.top - innerHeight / 2, innerHeight / 2 - a.r.bottom, 0); if (Math.hypot(hx, hy) < 28 && a.id !== 'life') o.push(a.id + ' على العلامة'); }
        for (let j = i + 1; j < R.length; j++) { const g = gap(a, R[j]); if (g < 6) o.push(`${a.id}×${R[j].id} ${Math.round(g)}`); }
      }
      return o;
    });
    const msg = hit.length ? hit.join('، ') : ''; if (hit.length) bad++;
    console.log(hit.length ? 'FAIL' : 'OK  ', `${w}x${h}`, nl ? 'نوتش ' + nl : '', msg); if (out && !nl) await p.screenshot({ path: `${out}/l_${w}x${h}.png` });
  }
}
await b.close(); process.exit(bad ? 1 : 0);
