// «ورا ساتر» والقريب اللي مالي الكادر، بالموديلات الحقيقية جوه worker اللعبة، على العروسة المرسومة. محاكاة على الماك، مش موبايل.
//   node tests/cover.mjs http://127.0.0.1:8191 [chromium|webkit]
import { open, lab } from './lib.mjs';
const url = process.argv[2] || 'http://127.0.0.1:8080', kinds = process.argv[3] ? [process.argv[3]] : ['chromium', 'webkit']; let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'OK  ' : 'FAIL', n, JSON.stringify(x)); };
const flags = r => r.fulfill({ contentType: 'text/javascript', body: "export const EYE2 = { cue: 'duel', beam: false, sense: false, place: true, pixel: true };" });
// tall طول العروسة من الكادر، cy أنهي ارتفاع فيها تحت العلامة، dx إزاحتها بالبكسل، cover ساتر من النسبة دي لتحت، want: اللي لازم يطلع. open = إصابة أو مفيش، بس ممنوع «ساتر»: الماسك الكبير متدرّب على صور ناس وبيشوف أجزاء الرسمة المسطّحة خلفية، والإصابة على الصور الحقيقية متقاسة في hit.mjs game
const CASES = { 'الباين فوق الساتر': { tall: .5, cy: .35, cover: .55, want: 'open' }, 'ورا ساتر (بطنه)': { tall: .5, cy: .45, cover: .38, want: 'cover' }, 'على الساتر جنبه 2 درجة': { tall: .5, cy: .45, dx: 150, cover: .38, want: 'none' }, 'في الهوا جنبه 2 درجة': { tall: .5, cy: .4, dx: 150, want: 'none' }, 'مفيش حد': { tall: 0, want: 'none' }, 'مالي الكادر: صدره': { tall: 1, cy: .4, want: 'hit' }, 'أقرب من الكادر: صدره': { tall: 1.5, cy: .4, want: 'open' }, 'أقرب من الكادر: جنبه': { tall: 1, cy: .3, dx: 230, want: 'none' } };
const scene = `if (location.protocol.startsWith('http')) import(location.origin + '/js/eye-core.js').then(({ mannequin }) => { const c = document.createElement('canvas'); c.width = 400; c.height = 768; mannequin(c.getContext('2d'), 400, 768); window.__c = { tall: .5, cy: .4 };
 window.__scene = (x, W, H) => { const o = window.__c; x.fillStyle = '#b9c4c9'; x.fillRect(0, 0, W, H); if (!o.tall) return; const h = H * o.tall, w = h * 400 / 768, X = W / 2 - w / 2 + (o.dx || 0), Y = H / 2 - h * o.cy; x.drawImage(c, 90, 20, 220, 700, X + w * 90 / 400, Y + h * 20 / 768, w * 220 / 400, h * 700 / 768); if (o.cover) { x.fillStyle = '#6b4a2c'; x.fillRect(0, Y + h * o.cover, W, h * (1 - o.cover) + 40); } }; });`;
for (const k of kinds) {
  const t0 = Date.now(), { b, c } = await open(k); try {
    await c.addInitScript(scene); await c.route('**/js/eye/flags.js*', flags); const p = await lab(c, url); await p.waitForFunction(() => __dn.eye.people.length); const t1 = Date.now() - t0; await p.evaluate(() => __dn.eye.cue.start()); await p.waitForFunction(() => __dn.eye.cue.have.mul, null, { timeout: 45000 }); console.log('    ', k, 'أول شخص بعد', t1, 'والموديلات بعد', Date.now() - t0, 'مللي');
    for (const n in CASES) {
      const o = CASES[n]; await p.evaluate(o => { window.__c = o; }, o); await p.waitForTimeout(1300);
      const out = await p.evaluate(async () => { const L = []; for (let i = 0; i < 5; i++) { const h = await new Promise(ok => __dn.eye.cue.fire({ id: 't' }, .0003, ok)); L.push([h ? h.why === 'cover' ? 'cover' : 'hit' : 'none', h?.zone, h?.by, h?.who?.id]); await new Promise(r => setTimeout(r, 450)); } return L; });
      const good = out.filter(x => o.want === 'open' ? x[0] !== 'cover' : x[0] === o.want).length; ok(`${k}: ${n} = ${o.want}`, good >= (o.want === 'none' || o.want === 'open' ? 5 : 4) && (o.want !== 'cover' || out.every(x => !x[3])), [good + '/5', ...out.map(x => x.slice(0, 3).join('/'))]);
    }
    ok(`${k}: مفيش أخطاء صفحة`, !p.errs.length, p.errs);
  } catch (e) { ok(`${k}: ${e.message.slice(0, 300)}`, false, Date.now() - t0); } finally { await b.close(); }
}
console.log(bad ? 'FAIL ' + bad : 'كله تمام'); process.exit(+!!bad);
