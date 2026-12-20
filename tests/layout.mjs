// زراير اللعب مابتتراكبش ولا بتغطي العلامة، على مقاسات موبايلات مختلفة.
import { open } from './lib.mjs';
const base = process.argv[2] || 'http://127.0.0.1:8080', out = process.env.OUT; let bad = 0;
const { b, c } = await open('chromium'), p = await c.newPage(); await p.goto(base + '/?debug'); await p.waitForFunction(() => window.__dn?.gun.gun); await p.tap('#go-solo'); await p.waitForFunction(() => __dn.S.live);
for (const [w, h] of [[320, 568], [360, 640], [375, 667], [390, 844], [412, 915], [568, 320], [667, 375], [844, 390], [915, 412]]) {
  await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(150);
  const hit = await p.evaluate(() => { const R = ['fire', 'aim', 'rel', 'swp', 'med', 'frag', 'smk', 'quit', 'life'].map(id => { const e = document.getElementById(id), r = e.getBoundingClientRect(), round = ['quit', 'life'].includes(id) ? 0 : r.width / 2; return { id, r, round, cx: r.x + r.width / 2, cy: r.y + r.height / 2 }; }), o = [];
    const gap = (a, b) => a.round && b.round ? Math.hypot(a.cx - b.cx, a.cy - b.cy) - a.round - b.round : (() => { const dx = Math.max(a.r.left - b.r.right, b.r.left - a.r.right), dy = Math.max(a.r.top - b.r.bottom, b.r.top - a.r.bottom); return Math.max(dx, dy); })();
    for (let i = 0; i < R.length; i++) { const a = R[i]; if (a.r.left < 0 || a.r.top < 0 || a.r.right > innerWidth || a.r.bottom > innerHeight) o.push(a.id + ' برّه الشاشة'); if (Math.hypot(a.cx - innerWidth / 2, a.cy - innerHeight / 2) < a.r.width / 2 + 24) o.push(a.id + ' على العلامة'); for (let j = i + 1; j < R.length; j++) { const g = gap(a, R[j]); if (g < 2) o.push(`${a.id}×${R[j].id} ${Math.round(g)}`); } } return o; });
  if (hit.length) bad++; console.log(hit.length ? 'FAIL' : 'OK  ', `${w}x${h}`, hit.join('، ')); if (out) await p.screenshot({ path: `${out}/l_${w}x${h}.png` });
}
await b.close(); process.exit(bad ? 1 : 0);
