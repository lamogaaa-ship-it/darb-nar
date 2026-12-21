// شاشة السلاح والقاعة في Node (من غير متصفح): الأعمدة وسطر «أحسن في إيه» من js/weapons.js، ومكان السلاح من إحداثيات الصورة، وملفات القوايم. node tests/stats.mjs
import { createHash } from 'crypto'; import { existsSync, readFileSync, statSync } from 'fs';
import { WEAPONS, bars, damage } from '../js/weapons.js'; import { stats, kill, best, line, rank, CLAIMS, BAND } from '../js/ui/gunstats.js'; import { spotOf, SLACK, IMG } from '../js/ui/hall.js'; import { Pace } from '../js/ui/pace.js'; import { RARE } from '../js/viewmodel/manifest-rare.js'; import { GUNS } from '../js/viewmodel/manifest.js'; import { absorb } from '../js/rules/referee.js';
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', m); }, R = new URL('../', import.meta.url).pathname, by = k => w => stats(w).find(s => s.key === k).v;
// ---------- الأعمدة ----------
ok(WEAPONS.every(w => { const s = stats(w); return s.length === 6 && s.every(x => Number.isInteger(x.v) && x.v >= 5 && x.v <= 100 && x.label && x.raw); }), '6 أعمدة لكل سلاح، من 5 لـ100');
const order = (k, f, less) => WEAPONS.every(a => WEAPONS.every(b => !(less ? f(a) < f(b) : f(a) > f(b)) || by(k)(a) >= by(k)(b)));
ok(order('mag', w => w.mag) && order('load', w => w.reload, true) && order('rate', w => w.rpm) && order('hand', w => w.adsMs, true), 'ترتيب الأعمدة هو ترتيب الأرقام الحقيقية (خزنة، تعمير، سرعة، خفة)');
ok(['mag', 'load', 'rate', 'hand', 'dmg', 'range'].every(k => Math.max(...WEAPONS.map(by(k))) === 100), 'أحسن سلاح في كل عمود = 100');
ok(WEAPONS.every(w => { const b = bars(w), s = Object.fromEntries(stats(w).map(x => [x.key, x.v])); return s.dmg === b[0] && s.rate === b[1] && s.range === b[2] && s.hand === b[5]; }), 'الضرر والسرعة والمدى والخفة هما شرايط weapons.js');
// ---------- أحسن في إيه: بيتحسب هنا من الأول بطريقة لوحده ----------
const ttk = (w, d) => { let pel = 1; if (w.pellets) { let n = 0; for (let i = 0; i < 4000; i++) { const r = w.spread * Math.sqrt((i + .5) / 4000) * d, a = i * 2.399963; n += Math.abs(r * Math.cos(a)) < .23 && Math.abs(r * Math.sin(a)) < .45; } pel = Math.round(w.pellets * n / 4000); if (!pel) return Infinity; } const q = { hp: 100, sh: 50 }, x = damage(w, 'body', d, pel); let n = 0; while (q.hp > 0 && n < 99) { absorb(q, x, w.shieldK); n++; } return (n - 1) * 60 / w.rpm; };
const band = k => w => -BAND[k].reduce((s, d) => s + ttk(w, d), 0), truth = { near: band('near'), mid: band('mid'), far: band('far'), range: w => w.fall[0], dmg: w => w.dmg * (w.pellets || 1), mag: w => w.mag, load: w => -w.reload, hand: w => -w.adsMs };
const wrong = []; for (const w of WEAPONS) for (const k of best(w)) if (WEAPONS.some(o => o !== w && truth[k](o) >= truth[k](w))) wrong.push(w.id + ' ' + k); ok(!wrong.length && CLAIMS.every(([k]) => truth[k]), 'كل «أحسن في إيه» صح ومفيهوش تعادل ' + wrong);
ok(WEAPONS.every(w => line(w).length && line(w).every(t => t.length < 34)) && new Set(WEAPONS.map(w => line(w)[0])).size === WEAPONS.length, 'كل سلاح ليه سطر مختلف: ' + WEAPONS.map(w => `${w.id} «${line(w).join('، و')}»`).join('  '));
const twin = { ...WEAPONS[0], id: 'twin' }; WEAPONS.push(twin); ok(CLAIMS.every(([, f]) => rank(WEAPONS[0], f) > 1), 'سلاحين متعادلين: محدش فيهم بيتقال عليه «الأول»'); WEAPONS.pop();
ok(kill(WEAPONS[0], 'body', 2).shots > kill(WEAPONS[0], 'head', 2).shots, 'الراس بتخلّص أسرع من الجسم');
// ---------- المكان ----------
for (const [n, W, H] of [['667x375', 667, 375], ['844x390', 844, 390], ['21:9', 910, 390], ['تابلت', 1024, 768], ['568x320', 568, 320], ['932x430', 932, 430], ['390x844', 390, 844]]) for (const room of ['home', 'loadout']) {
  const s = spotOf(room, W, H), i = s.img, land = W > H, e = [];
  if (i.x > -SLACK + .01 || i.y > -SLACK + .01 || i.x + i.w < W + SLACK - .01 || i.y + i.h < H + SLACK - .01) e.push('الصورة مش مغطية'); if (Math.abs(i.w / i.h - IMG.w / IMG.h) > .001) e.push('الصورة ممطوطة'); if (s.cx - s.w / 2 < 0 || s.cx + s.w / 2 > W) e.push('السلاح أعرض من الشاشة'); if (s.cy <= 0 || s.cy >= s.floor) e.push('السلاح مش فوق الأرض');
  if (room === 'home') { const r = s.ring; if (Math.abs(r.y + r.r - s.floor) > r.r * .03) e.push('الدايرة مش واقفة على الأرض'); if (r.y - r.r < -4) e.push('الدايرة مقصوصة من فوق'); if (land && s.cx - s.w / 2 < W * .24) e.push('السلاح داخل على الأوضاع'); if (Math.abs(s.floor - (i.y + .802 * i.h)) > .5) e.push('الأرض مش أرض الصورة'); if (land && s.w < W * .5) e.push('السلاح صغير'); }
  else { if (Math.abs(s.pod.x - s.cx) > 1 || Math.abs(s.pod.y - (i.y + .5845 * i.h)) > .5) e.push('القاعدة مش تحت السلاح'); if (land && (s.floor < H * .38 || s.floor > H * .56)) e.push('القاعدة برّه مكانها ' + Math.round(s.floor)); }
  ok(!e.length, `${room} ${n}: سلاح ${Math.round(s.w)} عند ${Math.round(s.cx)},${Math.round(s.cy)} وأرض ${Math.round(s.floor)} ${e.join('، ')}`);
}
// ---------- الملفات ----------
const kb = f => statSync(R + 'assets/ui/' + f).size / 1024, css = readFileSync(R + 'css/home.css', 'utf8'), sha = f => createHash('sha1').update(readFileSync(f)).digest('hex').slice(0, 12);
ok(['home', 'loadout'].every(k => kb(k + '.webp') < 350 && new RegExp(`\\[data-room=${k}\\]\\{background-image:url\\(data:image/webp`).test(css)), `الخلفيات أقل من 350KB والمموّهة جوه الـCSS: ${['home', 'loadout'].map(k => Math.round(kb(k + '.webp')) + 'KB').join('، ')}`);
const T = JSON.parse(readFileSync(R + 'assets/ui/thumbs.json')), all = { ...GUNS, ...RARE }, old = Object.keys(T).filter(k => sha(R + (all[k]?.url || `assets/weapons/v2/${k}.glb`)) !== T[k]), need = [...WEAPONS.map(w => w.id), ...Object.keys(RARE)].filter(id => !T[id] || !existsSync(`${R}assets/ui/gun-${id}.webp`));
ok(!old.length && !need.length, 'الصور المصغّرة من الموديلات الحالية (لو وقعت: node tools/ui/thumbs.mjs) ' + [...old, ...need]);
// ---------- حكم السرعة (js/ui/pace.js): شاشة بتتحاكى فريم بفريم. cost(t, level) = تمن الرسم بالمللي ----------
{
  const sim = (hz, cost, sec, busy = () => false) => { const p = new Pace(), T = 1000 / hz, log = [0]; let t = 1000, at = 0, drew = false, off = 0; const end = t + sec * 1000; while (t < end) { const go = p.step(t, busy(t - 1000), drew); drew = go && !(p.level && t - at < 28); if (!go) off++; if (drew) at = t; if (p.level !== log.at(-1)) log.push(p.level); t += Math.max(1, Math.ceil((drew ? cost(t - 1000, p.level) : 1) / T - .01)) * T; } return { level: p.level, log, off }; };
  const heavy = (t, l) => l < 2 ? 25 : 12, a = sim(60, () => 5, 30), b = sim(30, () => 5, 60), c = sim(60, heavy, 6), d = sim(60, t => t < 4000 ? 60 : 5, 20, t => t < 4000), e = sim(60, (t, l) => t < 10000 ? heavy(t, l) : 5, 40), f = sim(60, heavy, 120), g = sim(30, (t, l) => l < 2 ? 50 : 12, 8), h = sim(120, () => 5, 20);
  ok(a.level === 0 && a.log.length === 1 && h.log.length === 1, 'السرعة: شاشة 60 و120 عادية بتفضل كاملة');
  ok(b.log.length === 1 && b.off <= 6, `السرعة: توفير الطاقة (30 ثابتة) مابيشيلش حاجة، وبيقيس مرة واحدة بس (${b.off} فريمات في دقيقة)`);
  ok(c.level === 2 && g.level === 2, 'السرعة: رسم تقيل فعلًا بيخفّ، على شاشة 60 وعلى 30'); ok(d.log.length === 1, 'السرعة: زحمة التحميل مابتتحسبش');
  ok(e.log.includes(2) && e.level === 0, 'السرعة: لما التقل يروح الانعكاس بيرجع ' + e.log); ok(f.log.length <= 14, `السرعة: موبايل تقيل دايمًا مابيتقلّبش كتير (${f.log.length - 1} تغيير في دقيقتين)`);
}
console.log(bad ? `\n${bad} وقعوا` : '\nكله تمام'); process.exit(bad ? 1 : 0);
