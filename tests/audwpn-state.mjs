// audwpn: fuzz حتمي لـHits (أرقام الضرر) وLoot (الإنزال عند اللاعب): تسلسلات عشوائية، مفيش استثناء، والأحجام ثابتة، والأرقام محدودة.
// node tests/audwpn-state.mjs   (AUDWPN_OPEN=1 بيخلّيه يقع بدل ما يطبع «مفتوح: N»)
import { Hits, MAX } from '../js/fx/hits.js';
import { Loot } from '../js/loot/drop.js';
import { WEAPONS, LOOT_GUNS } from '../js/weapons.js';
const bad = [], rnd = (() => { let s = 7; return () => (s = s * 1664525 + 1013904223 >>> 0) / 4294967296; })(), pick = a => a[Math.floor(rnd() * a.length)];
const ids = [...WEAPONS, ...LOOT_GUNS].map(w => w.id), parts = [null, 'head', 'chest', 'armL', 'legR', 'phone'], keys = ['a', 'b', 'c', 'x', 7];
const H = new Hits(), L0 = H.slots.length, P0 = H.pend.length; let now = 1000;
try {
  for (let i = 0; i < 20000; i++) {
    now += pick([0, 5, 16, 100, 900, 3000]); const k = pick(keys), w = pick(ids), op = Math.floor(rnd() * 6), dist = pick([0, 3, 8.5, 40, 1e3, NaN, -4]);
    if (op === 0) H.fire(k, { hp: pick([100, 1, 0, undefined]), sh: pick([0, 25, undefined]), helm: rnd() < .3 }, { w, zone: pick(['head', 'body', 'limb']), dist, n: pick([1, 3, 99, 0, NaN]), part: pick(parts) }, now, rnd() < .3);
    else if (op === 1) H.confirm(k, { w, dist, dmg: pick([0, 18, NaN, 500, -5]), sdmg: pick([0, 10, NaN]), part: pick(parts), zone: 'head' }, now);
    else if (op === 2) H.add(k, pick([0, 20, 1e6]), pick([0, 5]), rnd() < .5, now);
    else if (op === 3) H.kill(k, now); else if (op === 4) H.step(now); else if (rnd() < .05) H.clear();
    if (H.slots.length !== L0 || H.pend.length !== P0) { bad.push('أحجام Hits اتغيّرت'); break; }
    for (const s of H.slots) if (s.on && !(Number.isFinite(s.hp) && Number.isFinite(s.sh))) { bad.push(`Hits slot غير محدود hp=${s.hp} sh=${s.sh} بعد op ${op} i=${i}`); i = 1e9; break; }
    if (H.slots.filter(s => s.on).length > MAX) { bad.push('Hits أكتر من MAX خانة'); break; }
  }
} catch (e) { bad.push('Hits استثناء: ' + e.message); }
// Loot: رسايل من الشبكة بشكل الحَكَم الحقيقي (steps وhd أرقام دايمًا من rules/loot.js)، بنوع وtier وwhat غريبين
const sent = [], clock = () => now, lt = new Loot({ send: m => sent.push(m), me: () => 'me', heading: () => ({ ok: true, deg: 10 }), clock, mark: () => null });
try {
  for (let i = 0; i < 5000; i++) {
    now += 50; const id = pick(['d1', 'd2']), t = pick(['drop', 'open', 'taken', 'hp', 'start', 'end', 'lost', 'zzz']);
    lt.hear({ t, id, hd: pick([0, 90, 359.5]), steps: pick([4, 0, 15]), tier: pick(['common', 'rare', 'epic', '__proto__', 5]), by: pick(['me', 'o']), on: rnd() < .5, ms: pick([0, 2000, undefined]), what: pick(['ammo', 'plate', 'toString', 'double']), why: pick(['stop', 'zzz', undefined]), heal: rnd() < .3 });
    lt.motion(now, { x: rnd() * 4, y: rnd() * 4, z: 9.8 + rnd() }, { alpha: 0, beta: 0, gamma: 0 }); lt.hold(rnd() < .5); lt.facing(); const v = lt.view();
    if (v && (!Number.isFinite(v.near) || Number.isNaN(v.left) || !Number.isFinite(v.open))) { bad.push(`Loot.view غير محدود near=${v.near} left=${v.left} open=${v.open} (drop steps=${lt.d.steps} hd=${lt.d.hd}) i=${i}`); break; }
  }
} catch (e) { bad.push('Loot استثناء: ' + e.message); }
if (process.env.AUDWPN_OPEN !== '1') { console.log(`مفتوح: ${bad.length}`); for (const b of bad) console.log(' -', b); process.exit(0); }
console.log(bad.length ? 'FAIL ' + bad.length + '\n' + bad.join('\n') : 'PASS audwpn-state'); process.exit(bad.length ? 1 : 0);
