// أرقام شاشة السلاح: كلها محسوبة من js/weapons.js، ومفيش رقم توازن ولا اسم سلاح مكتوب هنا. من غير DOM، فبتشتغل في Node (tests/stats.mjs).
//   stats(w)        [{ key, label, v, raw }]   الأعمدة الستة: v من 0 لـ100 بنفس الحسبة لكل الأسلحة، وraw الرقم الحقيقي
//   kill(w, zone, d, shield)   { shots, t, dmg }   كام طلقة وكام ثانية لحد ما الخصم يقع، بدالة الحَكَم نفسها. tests/balance.mjs بيستخدمها هي هي
//   best(w)         ['near', ...]   السلاح ده الأول في إيه بين الكل      line(w)   نفس الكلام في حتتين بالكتير: [الأولى، التانية]
import { WEAPONS, bars, damage } from '../weapons.js';
import { absorb } from '../rules/referee.js';

export const HP = 100, SH = 50, SEC = 60;
// Pump Shotgun: نسبة الرشّ اللي بيقع على جسم (عرض 0.46م، طول الجذع والراس 0.9م) لو العلامة في نص الصدر. 4000 رشّة موزّعة بانتظام على الدايرة
export const fit = (w, d) => { if (!w.pellets) return 1; let n = 0; const N = 4000; for (let i = 0; i < N; i++) { const r = w.spread * Math.sqrt((i + .5) / N) * d, a = i * 2.399963; if (Math.abs(r * Math.cos(a)) < .23 && Math.abs(r * Math.sin(a)) < .45) n++; } return n / N; };
export function kill(w, zone, d, shield = SH) {
  const pel = w.pellets ? Math.round(w.pellets * fit(w, d)) : 1; if (!pel) return { shots: Infinity, t: Infinity, dmg: 0 };
  const one = damage(w, zone, d, pel), q = { hp: HP, sh: shield }; let n = 0;
  while (q.hp > 0 && n < 99) { n++; absorb(q, one, w.shieldK); }  // نفس دالة الحكم
  return { shots: n, t: (n - 1) * SEC / w.rpm, dmg: one };
}

// ---------- الأعمدة ----------
const top = f => Math.max(...WEAPONS.map(f)), MAG = top(w => w.mag), FAST = Math.min(...WEAPONS.map(w => w.reload)), pct = x => Math.round(Math.max(.05, Math.min(1, x)) * 100);
export function stats(w) {
  const [dmg, rate, range, , , hand] = bars(w);   // نفس شرايط weapons.js للأربعة دول، وزيادة الخزنة والتعمير
  return [
    { key: 'dmg', label: 'الضرر', v: dmg, raw: w.pellets ? `${w.pellets}×${w.dmg}` : String(w.dmg) },
    { key: 'mag', label: 'الخزنة', v: pct(Math.sqrt(w.mag / MAG)), raw: `${w.mag} طلقة` },
    { key: 'rate', label: 'سرعة الضرب', v: rate, raw: `${w.rpm}/د` },
    { key: 'hand', label: 'الخفة', v: hand, raw: `${+(w.adsMs / 1000).toFixed(2)} ث` },
    { key: 'range', label: 'المدى', v: range, raw: `${w.fall[0]} م` },
    { key: 'load', label: 'سرعة التعمير', v: pct(FAST / w.reload), raw: `${w.reload} ث` },
  ];
}

// ---------- أحسن في إيه ----------
// المسافات بتاعة tests/balance.mjs. t = متوسط وقت القتل في النطاق (جسم، 100 دم ودرع 50). الأصغر أحسن
export const BAND = { near: [2, 5], mid: [8, 12], far: [18, 30] };
const avg = (w, k) => BAND[k].reduce((s, d) => s + kill(w, 'body', d).t, 0) / BAND[k].length, perShot = w => w.dmg * (w.pellets || 1);
// [المفتاح، القيمة (الأكبر أحسن)، الكلام لو الأول، وبعد كلمة «التاني» لو التاني]
export const CLAIMS = [
  ['near', w => -avg(w, 'near'), 'أسرع قتلة من قريب', 'من قريب'],
  ['mid', w => -avg(w, 'mid'), 'أسرع قتلة من المتوسط', 'من المتوسط'],
  ['far', w => -avg(w, 'far'), 'أسرع قتلة من بعيد', 'من بعيد'],
  ['range', w => w.fall[0], 'أبعد مدى', 'في المدى'],
  ['dmg', perShot, 'أقوى ضربة', 'في الضربة'],
  ['mag', w => w.mag, 'أكبر خزنة', 'في الخزنة'],
  ['load', w => -w.reload, 'أسرع تعمير', 'في التعمير'],
  ['hand', w => -w.adsMs, 'أخف سلاح في إيدك', 'في الخفة'],
];
// ترتيبه في الحاجة دي: 1 = لوحده في الأول. المتعادلين الاتنين بياخدوا الرقم الأكبر، فمفيش «أحسن» إلا لو فعلًا لوحده
export const rank = (w, f) => WEAPONS.filter(o => o !== w && f(o) >= f(w) - 1e-9).length + 1;
export const best = (w, n = 1) => CLAIMS.filter(([, f]) => rank(w, f) === n).map(([k]) => k);
const memo = new Map();
export function line(w) {
  if (!memo.has(w.id)) { const say = (n, i) => best(w, n).map(k => CLAIMS.find(c => c[0] === k)[i]), L = [...say(1, 2), ...say(2, 3).map(t => 'التاني ' + t)].slice(0, 2); memo.set(w.id, L.length ? L : ['متوازن في كل حاجة']); } return memo.get(w.id);
}
