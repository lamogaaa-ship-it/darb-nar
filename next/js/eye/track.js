// تتبّع الناس في التقاطع (EYE2.sure، detect.js follow). مقفول = follow القديم بالحرف. حسابات بس، من غير متصفح
// 1) الربط: لكل تتبّع مكان متوقّع (آخر مكان + لفّة الموبايل + سرعته المتينة)، والهياكل بتختار الأول وبعدها الصناديق، والاختيار على الكل مرة واحدة (أقل مجموع) مش واحد واحد.
//    التتبّع اللي مااتشافش بيستنى keep مللي ويفضل ماشي بسرعته، فاللي غاب ورا حد بيرجع بنفس رقمه
// 2) mix/mixWhy على التتبّع: آخر وقت هويته بقت مش مضمونة (cross تقاطع، jump نطّة، size مقاس، gap غياب، swap لبسه اتغيّر أو الربط نفسه محتار). مابيقولش مين ده: القفل (belief.js) بيستنى لون واضح بعده
// الأفكار من تتبّع الأجسام المعروف (SORT وByteTrack وOC-SORT وHybrid-SORT): حركة ومقاس، وألوان اللبس الخام اللي اللعبة بتحسبها أصلًا. مفيش وش ولا بصمة متعلّمة
import { similar } from '../look.js';
export const TRACK = {
  keep: 700,       // التتبّع الغايب بيستنى قد إيه (مللي)
  coast: 400,      // بيمشي بسرعته لحد إمتى وهو غايب
  hue: .8,         // وزن اختلاف اللبس في الربط (بأحجام الجذع)
  side: .75,       // تقاطع: المركزين أقرب من كده (أحجام جذع، أفقي)، ورأسي tall
  tall: 1.5,
  jump: .3, accel: 4, blind: 1.5,   // نطّة: بعيد عن المتوقّع أكتر من jump + accel × الثواني (blind: من غير جيرو، ومن غير توقّع)
  far: 1,          // سقف النطّة مهما الغياب طال: اللاعب لوحده وهو بيقلب اتجاهه وبيغيب 0.9 بالكتير (محاكاة)
  size: .4,        // |لوغاريتم| تغيّر المقاس في كشف واحد
  gap: 400,        // غياب من غير هيكل ولا صندوق جديد (مللي)
  odd: .35,        // اللبس بقى شبه نفسه أقل من كده (similar، 0..1)
  undo: 2500, turn: .8,   // رجوع الأرقام بعد التقاطع: لحد إمتى (مللي)، وفرق شبه اللبس المطلوب (من 2)
  near: .25,       // الربط محتار: التوزيعة اللي بعد الأحسن أغلى بأقل من كده
};
const hue = (a, b) => a?.up && b?.up ? 1 - similar(a, b) : null;
// مكان التتبّع q المتوقّع وقت at. on = الجيرو موجود. raw = من غير سرعته
export function ahead(det, q, at) { const p = det.pan(q.at, at), dt = Math.max(0, Math.min(TRACK.coast, at - q.at)), v = q.rv || { x: q.vx || 0, y: q.vy || 0 }, x = q.x + p.x, y = q.y + p.y; return { rx: x, ry: y, x: x + v.x * dt, y: y + v.y * dt }; }
// أقل مجموع على كل التوزيعات (لحد 6 ناس قصاد 8 تتبّعات، وفوق كده الأقرب للأقرب). اللي مايتربطش بيدفع حده. بيرجّع الأحسن وفرقه عن أقرب توزيعة بتدّي حد رقم مختلف
export function assign(C, gate) {
  const n = C.length, m = n ? C[0].length : 0, best = { v: Infinity, a: [] }, all = []; if (!n) return { a: [], second: Infinity };
  if (n > 6 || m > 8) { const P = []; C.forEach((r, i) => r.forEach((c, j) => { if (c < gate) P.push([c, i, j]); })); P.sort((p, q) => p[0] - q[0]); const a = Array(n).fill(-1), u = new Set(); for (const [, i, j] of P) if (a[i] < 0 && !u.has(j)) { a[i] = j; u.add(j); } return { a, second: Infinity }; }
  const a = Array(n).fill(-1), used = Array(m).fill(false), go = (i, v) => { if (i === n) { all.push([v, a.slice()]); if (v < best.v) { best.v = v; best.a = a.slice(); } return; } if (v > best.v + TRACK.near) return; for (let j = 0; j < m; j++) if (!used[j] && C[i][j] < gate) { used[j] = true; a[i] = j; go(i + 1, v + C[i][j]); used[j] = false; } a[i] = -1; go(i + 1, v + gate); };
  go(0, 0); let second = Infinity; for (const [v, b] of all) if (b.some((j, i) => j >= 0 && best.a[i] >= 0 && j !== best.a[i]) && v - best.v < second) second = v - best.v; return { a: best.a, second };
}
// now: ناس الكشف ده [{ o, x, y, size }]، وold: التتبّعات (ومعاها الغايبين). بيرجّع Map: رقم الشخص → { q, mx, my } زي follow
export function link(det, now, old, at, reach) {
  const out = new Map(), left = new Set(old), F = new Map(old.map(q => [q, ahead(det, q, at)]));
  for (const boxed of [false, true]) { const I = now.map((n, i) => i).filter(i => !!now[i].o.boxed === boxed), Q = [...left].filter(q => boxed || !q.ghost); if (!I.length || !Q.length) continue;
    // الحد على المكان والمقاس بس (geo). اللبس بيرجّح بين اتنين ومابيمنعش الربط، ومابيتقريش واللي جنبه لازق فيه (البكسلات ممكن تكون بتاعته)
    const G = reach, C = I.map(i => { const n = now[i], alone = !boxed && !now.some((p, j) => j !== i && !(p.o.boxed && p.o.bid === n.o.bid) && Math.abs(p.x - n.x) < TRACK.side * Math.max(p.size, n.size)); return Q.map(q => { const f = F.get(q), big = Math.max(n.size, q.size), h = alone ? hue(q.ref, n.o.sig) : null, geo = Math.min(Math.hypot(n.x - f.x, n.y - f.y), Math.hypot(n.x - f.rx, n.y - f.ry) + .3 * big) / big + Math.abs(Math.log(n.size / q.size)); return geo >= G || q.ghost && n.o.bid !== q.bid ? Infinity : geo + (h == null ? 0 : h * TRACK.hue) + (n.o.bid != null && n.o.bid === q.bid ? 0 : .1); }); }), { a, second } = assign(C, G + TRACK.hue + .1);
    I.forEach((i, k) => { if (a[k] < 0) return; const q = Q[a[k]], f = F.get(q), n = now[i]; left.delete(q); out.set(i, { q, mx: n.x - f.rx, my: n.y - f.ry, dim: second < TRACK.near }); }); }
  return out;
}
// صندوق b هو نفسه t: مكان t وقت ما الصندوق اتشاف كان جوّه الصندوق (الصندوق أقدم من الهيكل، فصاحبه ممكن يكون مشي منه). b بمكانه وقت كشفه
function own(det, t, b) { const P = [...t.trail || []].filter(p => Math.abs(p[0] - b.at) <= 250).sort((p, q) => Math.abs(p[0] - b.at) - Math.abs(q[0] - b.at))[0]; if (!P) return false; const d = det.pan(P[0], b.at), x = P[1] + d.x, y = P[2] + d.y; return x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1; }
// بعد الربط: tracks الجديدة، وM نتيجة link، وlost الغايبين. بيحط mix/mixWhy وref وtrail
export function mark(det, tracks, M, lost) {
  const at = det.at, on = at0 => { const d = det.drift?.(at0, at); return !!d && d.z < -.5; };
  tracks.forEach((t, i) => { const { q, dim } = M.get(i) || {}, o = t.o, b = o.boxed || o.bid != null ? det.boxes.find(b => b.id === o.bid) : null; t.ev = o.boxed ? Math.max(q?.ev ?? 0, b?.at ?? 0) : at; t.mix = q?.mix; t.mixWhy = q?.mixWhy; t.ref = q?.ref; t.odd = 0; t.trail = [...(q?.trail || []).filter(p => at - p[0] < 1000), ...o.boxed ? [] : [[at, t.x, t.y]]]; if (!q) return;
    const hit = why => { t.mix = at; t.mixWhy = why; }, f = ahead(det, q, at), last = q.trail?.length ? q.trail[q.trail.length - 1][0] : q.at, dt = (at - (q.o.boxed ? last : q.at)) / 1000, big = Math.max(t.size, q.size), gyro = on(q.at), e = Math.min(Math.hypot(t.x - f.x, t.y - f.y), Math.hypot(t.x - f.rx, t.y - f.ry)) / big;
    if (dim) hit('swap'); if (t.ev - (q.ev ?? q.at) > TRACK.gap) hit('gap');
    if (!o.boxed && !q.o.boxed && Math.abs(Math.log(t.size / q.size)) > TRACK.size) hit('size');
    if (e > Math.min(TRACK.far, TRACK.jump + (gyro ? TRACK.accel : TRACK.blind) * dt)) hit('jump'); });
  // شبح: صندوق أقدم من هيكل صاحبه، وصاحبه مشي منه وهيكله باين. مش حد تاني، فمابيعملش تقاطع ومابيدخلش في ربط الهياكل
  for (const t of tracks) { const b = t.o.boxed && det.boxes.find(b => b.id === t.o.bid); if (!b) { t.ghost = false; continue; } const q = M.get(tracks.indexOf(t))?.q; t.gAt = b.at; t.ghost = q?.ghost && q.gAt === b.at || !(q && !q.o.boxed) && tracks.filter(k => !k.o.boxed && own(det, k, b)).length === 1; }   // نفس كشف الصندوق = نفس الحكم (مفيش دليل جديد)
  // تقاطع: مع أي تتبّع تاني (الغايب بمكانه المتوقّع)، أو صندوق مش بتاعه
  const near = (t, x, y, s) => { const big = Math.max(t.size, s); return Math.abs(t.x - x) < TRACK.side * big && Math.abs(t.y - y) < TRACK.tall * big; }, L = lost.map(q => { const f = ahead(det, q, at); return { q, x: f.x, y: f.y }; });
  const free = []; for (const t of tracks) { const boxOf = q => q.o.boxed ? det.boxes.find(b => b.id === q.o.bid) : null, mineB = b => b && (own(det, t, b) && !tracks.some(q => q !== t && !q.o.boxed && own(det, q, b)));
    const c = tracks.some(q => q !== t && !q.ghost && !t.ghost && near(t, q.x, q.y, q.size)) || L.some(({ q, x, y }) => !q.ghost && near(t, x, y, q.size) && !(q.o.boxed && mineB(boxOf(q)))) || det.boxes.some(b => b.id !== t.o.bid && at - b.at < 700 && near(t, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, t.size) && !mineB(b) && !tracks.some(q => q.o.bid === b.id));
    if (c) { t.mix = at; t.mixWhy = 'cross'; }
    // اللبس: ref = آخر لبس وهو لوحده. مرتين ورا بعض مش شبهه = حد تاني مكانه
    if (!t.o.boxed && t.o.sig?.up && !c) free.push(t); }
  // الاتنين بعدوا عن بعض ولبس كل واحد شبه التاني قبل التقاطع أكتر من نفسه: الأرقام اتبدّلت، فبترجع. mix فاضل زي ما هو (الترجيح مش إثبات)
  for (const a of free) for (const b of free) { if (a.tid >= b.tid || a.mixWhy == null || b.mixWhy == null || at - a.mix > TRACK.undo || at - b.mix > TRACK.undo || !a.ref || !b.ref) continue; const keep = hue(a.ref, a.o.sig) + hue(b.ref, b.o.sig), turn = hue(a.ref, b.o.sig) + hue(b.ref, a.o.sig); if (keep - turn > TRACK.turn) { for (const k of ['tid', 'ref', 'sum', 'w']) [a[k], b[k]] = [b[k], a[k]]; a.mix = b.mix = at; a.mixWhy = b.mixWhy = 'swap'; } }
  for (const t of free) { const h = hue(t.ref, t.o.sig); if (h != null && 1 - h < TRACK.odd) { const q = M.get(tracks.indexOf(t))?.q; t.odd = (q?.odd || 0) + 1; t.mix = at; t.mixWhy = 'swap'; if (t.odd >= 2) t.ref = t.o.sig; } else t.ref = t.o.sig; }
}
