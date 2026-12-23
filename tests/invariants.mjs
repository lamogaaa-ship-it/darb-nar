// القواعد الثابتة للماتش (SHIP 3.8): بتتفحص كل 50 مللي جوه الصفحة اللي فيها الغرفة، وعلى كل رسالة hp وkill عند صاحب الغرفة، من غير ما الاختبار يعرف عنها.
//   import { install, report, compare } from './invariants.mjs';   await install(page);  ...  const r = await report(page);  r.bad = قايمة العيوب
//   node tests/invariants.mjs   = اختبار الاختبار: حالات سليمة ما توقّعش، وكل قاعدة بتتكسر عمدًا لازم تتمسك.
// القواعد: (1) الصحة والدرع بين 0 وحدّهم (2) مجموع القتلات = مجموع الوقعات عند صاحب الغرفة (3) محدش بيتصاب وهو واقع أو محمي (4) النتيجة واحدة عند كل الموبايلات آخر الماتش
// (5) مفيش لاعب في فريقين (id مكرر، أو فريق بيتغيّر وسط الماتش، أو فريق مش 0/1 في الفرق) (6) الذخيرة مابتبقاش سالب.
// check() دالة صرفة: بتتحوّل لنص وتتحقن في الصفحة، فالنسخة اللي في الاختبار الذاتي هي نفسها اللي بتشتغل في المتصفح.
export const MAXHP = 100, MAXSH = 100;
export function check(s, memo) {
  const bad = [], L = s.list || [], add = (r, t) => bad.push(`${r}: ${t}`);
  const seen = new Set(); for (const p of L) { if (seen.has(p.id)) add('فريقين', `id مكرر ${p.id}`); seen.add(p.id); }
  for (const p of L) {
    if (!(p.hp >= 0 && p.hp <= MAXHP)) add('صحة', `${p.id} hp=${p.hp}`);
    if (p.sh !== undefined && p.sh !== null && !(p.sh >= 0 && p.sh <= MAXSH)) add('درع', `${p.id} sh=${p.sh}`);
    if (s.mode === 'teams' && p.team !== 0 && p.team !== 1) add('فريقين', `${p.id} team=${p.team}`);
    if (!Number.isInteger(p.kills) || !Number.isInteger(p.deaths) || p.kills < 0 || p.deaths < 0) add('نتيجة', `${p.id} kills=${p.kills} deaths=${p.deaths}`);
    if (s.play) { const t = memo.team ||= {}; if (p.id in t && t[p.id] !== p.team) add('فريقين', `${p.id} غيّر فريقه وسط الماتش ${t[p.id]}→${p.team}`); t[p.id] = p.team; } else memo.team = {};
  }
  if (s.host && s.play) { const k = L.reduce((a, p) => a + p.kills, 0), d = L.reduce((a, p) => a + p.deaths, 0); if (k !== d) add('قتلات', `مجموع القتلات ${k} ≠ مجموع الوقعات ${d}`); }
  for (const a of s.ammo || []) if (!(a.n >= 0)) add('ذخيرة', `${a.id}=${a.n}`);
  return bad;
}
// رسالة hp واحدة عند صاحب الغرفة: before = حالة المصاب قبل الإذاعة. المصاب لازم يكون حي ومش محمي، ودمه بعد الضربة بين 0 وحده
export function checkHit(m, q, now) {
  const bad = []; if (!q) return bad; if (m.heal) return bad;
  if (q.alive === false) bad.push(`إصابة واقع: ${q.id}`); if (q.safe > now) bad.push(`إصابة محمي: ${q.id} (باقي ${Math.round(q.safe - now)}ms)`);
  if (!(m.hp >= 0 && m.hp <= MAXHP)) bad.push(`hp في الرسالة ${m.hp}`); if (m.sh !== undefined && !(m.sh >= 0 && m.sh <= MAXSH)) bad.push(`sh في الرسالة ${m.sh}`); return bad;
}
// نفس النتيجة عند الكل: finals = [{id, list:[{id,kills,deaths}]}] واحدة لكل موبايل
export function compare(finals) {
  const bad = [], key = l => JSON.stringify([...l].map(p => [p.id, p.kills, p.deaths]).sort((a, b) => a[0] < b[0] ? -1 : 1)), ref = finals[0]; if (!ref) return bad;
  for (const f of finals.slice(1)) if (key(f.list) !== key(ref.list)) bad.push(`نتيجة مختلفة بين ${ref.id} و${f.id}: ${key(ref.list)} ≠ ${key(f.list)}`); return bad;
}
const SRC = `(() => {
  if (window.__inv) return; const check = ${check.toString()}, checkHit = ${checkHit.toString()}, MAXHP = ${MAXHP}, MAXSH = ${MAXSH}; const I = window.__inv = { bad: [], n: 0, hits: 0, memo: {} }, put = (r, from) => { if (I.bad.length < 40 && !I.bad.includes(r)) I.bad.push(r); };
  const snap = () => { const r = window.__dn?.room; if (!r) return null; const S = __dn.S; return { list: Object.values(r.isHost ? r.players : {}).length ? Object.values(r.players).map(p => ({ id: p.id, hp: p.hp, sh: p.sh, team: p.team, kills: p.kills, deaths: p.deaths })) : (r.list || []).map(p => ({ id: p.id, hp: p.hp, sh: p.sh, team: p.team, kills: p.kills, deaths: p.deaths })), mode: r.mode, play: r.phase === 'play', host: !!r.isHost, ammo: S?.ammo ? Object.entries(S.ammo).map(([id, n]) => ({ id, n })) : [] }; };
  setInterval(() => { try { const s = snap(); if (!s) return; I.n++; for (const b of check(s, I.memo)) put(b); } catch (e) { put('خطأ في الفاحص: ' + e.message); } }, 50);
  const hook = () => { const r = window.__dn?.room; if (!r || r.__invHook) return false; r.__invHook = 1; const cast = r.cast?.bind(r); if (!cast || !r.isHost) { r.__invHook = 0; return false; } r.cast = (m, ...x) => { try { if (m?.t === 'hp' && !m.heal) { const q = r.players[m.id]; I.hits++; for (const b of checkHit(m, q, Date.now())) put(b); } } catch (e) { put('خطأ في الفاحص: ' + e.message); } return cast(m, ...x); }; return true; };
  setInterval(hook, 100);
})()`;
export const install = async p => { await p.evaluate(SRC); };
export const report = p => p.evaluate(() => ({ bad: window.__inv?.bad || ['الفاحص مش متركّب'], checks: window.__inv?.n || 0, hits: window.__inv?.hits || 0 }));
export const final = p => p.evaluate(() => { const r = __dn.room; return { id: r.id, list: (r.isHost ? Object.values(r.players) : r.list).map(x => ({ id: x.id, kills: x.kills, deaths: x.deaths })) }; });

// ---------- اختبار الاختبار ----------
if (import.meta.url === `file://${process.argv[1]}`) {
  let bad = 0; const t = (n, ok, v) => { if (!ok) bad++; console.log(ok ? 'OK  ' : 'FAIL', n, v === undefined ? '' : JSON.stringify(v)); };
  const P = (id, o = {}) => ({ id, hp: 100, sh: 0, team: 0, kills: 0, deaths: 0, ...o }), good = { list: [P('a', { kills: 2 }), P('b', { deaths: 2, hp: 0 })], mode: 'ffa', play: true, host: true, ammo: [{ id: 'kaser', n: 0 }] };
  t('حالة سليمة: مفيش عيوب', check(good, {}).length === 0);
  const brk = (n, rule, s) => t(`تتمسك: ${n}`, check(s, {}).some(b => b.startsWith(rule)), check(s, {}));
  brk('صحة تحت الصفر', 'صحة', { ...good, list: [P('a', { hp: -5 })] }); brk('صحة فوق الحد', 'صحة', { ...good, list: [P('a', { hp: 101 })] }); brk('صحة NaN', 'صحة', { ...good, list: [P('a', { hp: NaN })] }); brk('درع فوق الحد', 'درع', { ...good, list: [P('a', { sh: 140 })] });
  brk('قتلات ≠ وقعات', 'قتلات', { ...good, list: [P('a', { kills: 3 }), P('b', { deaths: 2 })] }); brk('ذخيرة سالبة', 'ذخيرة', { ...good, ammo: [{ id: 'kaser', n: -1 }] });
  brk('لاعب مكرر', 'فريقين', { ...good, list: [P('a'), P('a')] }); brk('فريق 2 في الفرق', 'فريقين', { ...good, mode: 'teams', list: [P('a', { team: 2 })] });
  { const m = {}; check({ ...good, list: [P('a', { team: 0 })] }, m); t('تتمسك: فريق بيتغيّر وسط الماتش', check({ ...good, list: [P('a', { team: 1 })] }, m).some(b => b.startsWith('فريقين'))); const m2 = {}; check({ ...good, play: false, list: [P('a', { team: 0 })] }, m2); t('بين الماتشات تغيير الفريق عادي', !check({ ...good, play: false, list: [P('a', { team: 1 })] }, m2).length); }
  t('إصابة واقع تتمسك', checkHit({ t: 'hp', id: 'b', hp: 10 }, { id: 'b', alive: false, safe: 0 }, 1000).length === 1); t('إصابة محمي تتمسك', checkHit({ t: 'hp', id: 'b', hp: 10 }, { id: 'b', alive: true, safe: 5000 }, 1000).length === 1);
  t('إصابة سليمة ما توقّعش', !checkHit({ t: 'hp', id: 'b', hp: 10, sh: 0 }, { id: 'b', alive: true, safe: 0 }, 1000).length); t('hp بالسالب في الرسالة تتمسك', checkHit({ t: 'hp', id: 'b', hp: -1 }, { id: 'b', alive: true, safe: 0 }, 1000).length === 1);
  t('نتيجتين مختلفتين بين موبايلين تتمسك', compare([{ id: 'a', list: [{ id: 'x', kills: 1, deaths: 0 }] }, { id: 'b', list: [{ id: 'x', kills: 2, deaths: 0 }] }]).length === 1); t('نفس النتيجة بترتيب مختلف ما توقّعش', !compare([{ id: 'a', list: [{ id: 'x', kills: 1, deaths: 0 }, { id: 'y', kills: 0, deaths: 1 }] }, { id: 'b', list: [{ id: 'y', kills: 0, deaths: 1 }, { id: 'x', kills: 1, deaths: 0 }] }]).length);
  process.exit(bad ? 1 : 0);
}
