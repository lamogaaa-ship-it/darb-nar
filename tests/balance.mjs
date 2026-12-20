// توازن الأسلحة على الورق: كام طلقة ووقت القتل لكل سلاح ومسافة ومنطقة، من js/weapons.js نفسه. node tests/balance.mjs [--all]
// الورق بيفترض إن كل طلقة بتصيب. في اللعب الحقيقي الإيد بتهتز، فالوقت أطول.
import { WEAPONS, damage, bars, BARS } from '../js/weapons.js';
import { absorb } from '../js/rules/referee.js';
const HP = 100, SH = 50, DIST = [2, 5, 8, 12, 18, 30], all = process.argv.includes('--all'), SEC = 60;
// Pump Shotgun: نسبة الرشّ اللي بيقع على جسم (عرض 0.46م، طول الجذع والراس 0.9م) لو العلامة في نص الصدر. 4000 رشّة موزّعة بانتظام على الدايرة
const fit = (w, d) => { if (!w.pellets) return 1; let n = 0; const N = 4000; for (let i = 0; i < N; i++) { const r = w.spread * Math.sqrt((i + .5) / N) * d, a = i * 2.399963; if (Math.abs(r * Math.cos(a)) < .23 && Math.abs(r * Math.sin(a)) < .45) n++; } return n / N; };
export function kill(w, zone, d, shield = SH) {
  const pel = w.pellets ? Math.round(w.pellets * fit(w, d)) : 1; if (!pel) return { shots: Infinity, t: Infinity, dmg: 0 };
  const one = damage(w, zone, d, pel), q = { hp: HP, sh: shield }; let n = 0;
  while (q.hp > 0 && n < 99) { n++; absorb(q, one, w.shieldK); }  // نفس دالة الحكم
  return { shots: n, t: (n - 1) * SEC / w.rpm, dmg: one };
}
// الهدف من PLAY_PLAN 3.3 (جسم، 100 دم و50 درع). رقم = ثواني، {shots} = عدد طلقات، 'weak' = أبطأ من أحسن سلاح في المسافة بمرة ونص على الأقل
const GOAL = { kaser: [.8, .8, 1.2], dabbour: [.7, 1.2, 'weak'], hoga: [{ shots: 2 }, 'weak', 'weak'], gabbar: [.9, .85, 1.1], saqr: [{ shots: 2 }, { shots: 2 }, { shots: 2 }], ladgha: [1, 1.3, 'weak'] };
const BAND = [['قريب', [2, 5]], ['متوسط', [8, 12]], ['بعيد', [18, 30]]], TOL = .15, f = t => t === Infinity ? '  -  ' : t.toFixed(2).padStart(5);
for (const [name, zone, sh] of [['جسم + درع', 'body', SH], ...(all ? [['جسم من غير درع', 'body', 0], ['راس + درع', 'head', SH], ['راس من غير درع', 'head', 0], ['أطراف + درع', 'limb', SH]] : [])]) {
  console.log(`\n${name}: ثواني (طلقات)\n${'المسافة'.padEnd(9)}${DIST.map(d => (d + 'م').padStart(11)).join('')}`);
  for (const w of WEAPONS) console.log(w.id.padEnd(9) + DIST.map(d => { const k = kill(w, zone, d, sh); return `${f(k.t)} (${k.shots === Infinity ? '-' : k.shots})`.padStart(11); }).join(''));
}
let bad = 0; console.log('\nقصاد الهدف (متوسط المسافتين في كل نطاق):');
for (const [i, [label, ds]] of BAND.entries()) {
  const avg = w => ds.reduce((s, d) => s + kill(w, 'body', d).t, 0) / ds.length, best = Math.min(...WEAPONS.filter(w => w.id !== 'saqr' && GOAL[w.id][i] !== 'weak').map(avg));
  for (const w of WEAPONS) {
    const g = GOAL[w.id][i], t = avg(w), ok = g === 'weak' ? t >= best * 1.5 : g.shots ? ds.every(d => kill(w, 'body', d).shots === g.shots) : Math.abs(t - g) <= g * TOL + 1e-9;
    if (!ok) bad++; console.log(`${ok ? 'OK  ' : 'برّه'} ${label.padEnd(6)} ${w.id.padEnd(8)} ${f(t)}ث  الهدف ${g === 'weak' ? `ضعيف (≥${(best * 1.5).toFixed(2)})` : g.shots ? g.shots + ' طلقات' : g + 'ث'}`);
  }
}
// مفيش سلاح كسبان في كل المسافات
const top = DIST.map(d => WEAPONS.map(w => [w.id, kill(w, 'body', d).t]).sort((a, b) => a[1] - b[1])[0][0]); console.log('\nالأسرع في كل مسافة:', DIST.map((d, i) => `${d}م ${top[i]}`).join('، ')); if (new Set(top).size < 3) { bad++; console.log('برّه  سلاح واحد أو اتنين كسبانين في كل المسافات'); }
console.log('\nالشرايط: ' + BARS.join(' / ')); for (const w of WEAPONS) console.log('  ' + w.id.padEnd(9) + bars(w).join(' / '));
console.log(bad ? `\n${bad} برّه الهدف` : '\nكل الأسلحة جوه الهدف'); process.exit(bad ? 1 : 0);
