// لوحة «قبل | بعد» لكارت اللوبي من أرقام measure.mjs --json (ألوان بس: مفيش صورة لشخص). محاكاة على الماك، مش موبايل.
//   python3 .claude/slot.py heavy node tests/wear/board.mjs <measure.json> <out.png> [person]
// الصفوف: «المنشور (0.9.2)» oklab(up)/oklab(low)، و«رابط التجربة (palette.rgb)»، و«wear»، وفوقهم «اللي الكاميرا شافته» (أوضاع بكسلات اللبس). جنب كل واحد ΔE أول مربع.
import { readFileSync } from 'node:fs';
import { open } from '../lib.mjs';
const [J, OUT, who] = process.argv.slice(2), { rows } = JSON.parse(readFileSync(J, 'utf8'));
const N = rows.filter(r => r.L === 'normal' && r.e?.old != null && r.e?.new != null);
// الشخص: اللي اتسمّى، وإلا أكتر واحد القديم غلط فيه والجديد صح (الشكوى نفسها)
const R = who ? N.find(r => r.p === who) : N.filter(r => r.e.old > .05 && r.e.new <= .05).sort((a, b) => (b.e.old - b.e.new) - (a.e.old - a.e.new))[0] || N[0];
const rgb = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`, okl = c => `oklab(${c[0]} ${c[1]} ${c[2]})`;
const bar = (L, f, w) => `<div class="sw">${L.map(c => `<i style="background:${f(c)};flex-grow:${w ? Math.max(.4, (c[3] ?? 1) * 4) : 1}"></i>`).join('')}</div>`;
const e = v => v == null ? '—' : `ΔE ${v.toFixed(3)} ${v <= .05 ? '✓' : '✗'}`;
const row = (t, sub, html, v) => `<div class="row"><div class="t"><b>${t}</b><small>${sub}</small></div>${html}<div class="e ${v != null && v <= .05 ? 'ok' : 'no'}">${e(v)}</div></div>`;
const html = `<!doctype html><html dir="rtl" lang="ar"><meta charset="utf-8"><style>
body{margin:0;background:#14161a;color:#fff;font:600 18px system-ui,sans-serif;padding:20px 24px;width:900px}
h1{font-size:22px;margin:0 0 4px}p{margin:0 0 14px;color:#aab;font-size:13px;font-weight:500}
.row{display:grid;grid-template-columns:230px 1fr 130px;align-items:center;gap:16px;padding:10px 14px;margin:8px 0;border-radius:14px;background:#ffffff12;border:1px solid #ffffff22}
.t b{display:block}.t small{color:#aab;font-weight:500;font-size:12px}.sw{display:flex;height:56px;border-radius:10px;overflow:hidden;border:2px solid #fff}.sw i{flex:1 1 0}
.e{font-size:16px;direction:ltr;text-align:center}.ok{color:#7fe08a}.no{color:#ff8a6a}.cam .sw{height:30px;border-width:1px}</style>
<h1>ألوان اللبس في كارت اللوبي: قبل | بعد</h1><p>شخص ${R.p} من tests/data، نور عادي، 12 لقطة. ΔE في OKLab لأول مربع قصاد أقرب لون لبس الكاميرا شافته (≤ 0.05 = صح). محاكاة على الماك، مش موبايل. ألوان بس: مفيش صورة.</p>
<div class="cam">${row('اللي الكاميرا شافته', 'أوضاع بكسلات اللبس (المرجع)', bar(R.cam, okl, true), null).replace('<div class="e no">—</div>', '<div class="e">المرجع</div>')}</div>
${row('قبل: الرابط الأساسي', '0.9.2: مربعين من نقط الهيكل', bar(R.old || [], okl), R.e.old)}
${row('بعد: رابط التجربة', 'palette.rgb (who مفتوح)', bar(R.new || [], rgb, true), R.e.new)}
${row('wear', 'بكسلات اللبس (المسار د)', bar(R.wear || [], rgb, true), R.e.wear)}
</html>`;
const { b, c } = await open('chromium', { w: 948, h: 520 }), p = await c.newPage();
await p.setContent(html); await p.screenshot({ path: OUT, fullPage: true }); await b.close();
console.log('OK', R.p, JSON.stringify(R.e));
