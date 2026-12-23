// صفحة معمل المكان (space.html، WHO_PLAN 12 م0)، للتطبيق بس. بتنده إضافة darb-space (ARCore على أندرويد، ARKit على الآيفون)،
// واللعبة نفسها مابتنادهاش. الإضافة بتبعت أرقام بس (مكان واتجاه وحالة)، ومفيش ولا بكسل كاميرا بيوصل هنا أو للشبكة.
// موبايل واحد: الحالة، والمكان، والعلامة اتشافت ولا لأ، وانحراف العلامة بعد اللف، ونقط بالمتر الشريط.
// موبايلين: وصلة PeerJS (نفس اللعبة)، وكل واحد بيبعت مكانه على الخريطة المشتركة 15 مرة في الثانية، والمسافة بينهم قصاد الشريط.
// window.__spaceSource بيبدّل الإضافة بمحاكاة (الاختبارات بس: tests/space.mjs).
import { VERSION } from '../ui/version.js';
import { dist, driftOf, frameOf, gateOf, median, mm, toShared, toSharedQ, vmm } from './space-math.js';

const $ = id => document.getElementById(id), show = (id, on = true) => { $(id).hidden = !on; };
const cap = globalThis.Capacitor, app = !!cap?.isNativePlatform?.(), os = app ? cap.getPlatform() : 'web';
const src = globalThis.__spaceSource || (app ? cap.Plugins?.DarbSpace : null) || null;
const plug = n => (app && cap.Plugins?.[n]) || null;
const cm = v => Number.isFinite(v) ? Math.round(v * 100) : '؟', m2 = v => Number.isFinite(v) ? v.toFixed(2) : '؟';
const clock = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// ---------- علامة البداية: نفس الصورة بالظبط على كل موبايل (QR + أشكال من بذرة ثابتة، عشان ARCore وARKit يلاقوا تفاصيل كفاية) ----------
export const MARK_TEXT = 'darb-nar:space:1';
const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function drawMarker(c) {
  const x = c.getContext('2d'), S = c.width, B = Math.round(S * .055), q = globalThis.qrcode(0, 'M'); q.addData(MARK_TEXT); q.make();
  x.fillStyle = '#000'; x.fillRect(0, 0, S, S); x.fillStyle = '#fff'; x.fillRect(B, B, S - 2 * B, S - 2 * B);
  const n = q.getModuleCount(), cell = Math.floor(S * .44 / n), qs = cell * n, q0 = Math.round((S - qs) / 2), lo = q0 - 3 * cell, hi = q0 + qs + 3 * cell;
  x.fillStyle = '#000'; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(q0 + k * cell, q0 + r * cell, cell, cell);
  const R = rng(1729), put = [], pad = B + 14;
  for (let i = 0; i < 4000 && put.length < 72; i++) {
    const s = 26 + R() * 70, cx = pad + s / 2 + R() * (S - 2 * pad - s), cy = pad + s / 2 + R() * (S - 2 * pad - s), kind = Math.floor(R() * 4), rot = R() * Math.PI;
    if (cx + s / 2 > lo && cx - s / 2 < hi && cy + s / 2 > lo && cy - s / 2 < hi) continue;
    if (put.some(o => Math.hypot(o.cx - cx, o.cy - cy) < (o.s + s) / 2 + 8)) continue;
    put.push({ cx, cy, s }); x.save(); x.translate(cx, cy); x.rotate(rot); x.beginPath(); const h = s / 2;
    if (kind === 0) { x.moveTo(0, -h); x.lineTo(h * .9, h * .7); x.lineTo(-h * .9, h * .7); x.closePath(); x.fill(); }
    else if (kind === 1) { x.arc(0, 0, h, 0, 2 * Math.PI); x.fill(); }
    else if (kind === 2) x.fillRect(-h, -h * .55, s, s * .55);
    else { x.arc(0, 0, h, 0, 2 * Math.PI); x.arc(0, 0, h * .5, 0, 2 * Math.PI, true); x.fill(); }
    x.restore();
  }
  return c;
}
const marker = drawMarker($('mk')); drawMarker($('mk-big')); drawMarker($('mk-print'));
const width = () => { const v = +$('mw').value; return Number.isFinite(v) && v >= 3 && v <= 100 ? v / 100 : .18; };
$('show').onclick = () => show('full'); $('full').onclick = () => show('full', false); $('prn').onclick = () => print();
$('prn').hidden = app; // الطباعة من المتصفح بس (الـWebView مابيطبعش)

// ---------- الحالة ----------
const S = { sup: null, run: null, t0: 0, last: null, frames: 0, ok: 0, why: {}, ms: [], fps: [], depthN: 0, full: 0, origin: null, frame: null, lock: null, points: [], drifts: [], meas: [], err: '', peer: null, conn: null, code: '', role: '', other: null, dists: [], sent: 0, got: 0, rtt: [], seq: 0 };
window.__space = { S, MARK_TEXT, text: () => text(), fileData: () => fileData() }; // للاختبار
const WHY = { light: 'ضلمة', motion: 'حركة سريعة', features: 'مفيش تفاصيل كفاية قدام الكاميرا', camera: 'الكاميرا مشغولة', init: 'بيبدأ', reloc: 'بيرجع يلاقي مكانه', state: '' };
const me = () => S.frame && S.last?.track === 'tracking' && S.last.p ? toShared(S.frame, S.last.p) : null;

function onFrame(f) {
  const now = performance.now(); S.frames++; S.last = f; S.fps.push(now); if (S.fps.length > 40) S.fps.shift();
  if (f.track === 'tracking') S.ok++; else { const k = f.why || f.track; S.why[k] = (S.why[k] || 0) + 1; }
  if (Number.isFinite(f.ms)) { S.ms.push(f.ms); if (S.ms.length > 900) S.ms.shift(); }
  if (Number.isFinite(f.d)) S.depthN++;
  S.full = f.m?.full ? S.full + 1 : 0;
  if (f.o) { S.origin = f.o; S.frame = frameOf(f.o); }
  if (S.peer && S.other?.ok) { const a = me(); if (a) { S.dists.push({ t: now, d: dist(a, S.other.s) }); while (S.dists.length && now - S.dists[0].t > 3000) S.dists.shift(); } }
  if (!S.painting) { S.painting = true; setTimeout(paint, 100); }
}
function paint() {
  S.painting = false; const f = S.last; if (!f) return; const tile = (id, txt, cls) => { $(id).className = cls; $(id).querySelector('b').textContent = txt; };
  tile('b-track', f.track === 'tracking' ? 'شغّال' : f.track === 'paused' ? 'بيدوّر' : 'واقف', f.track === 'tracking' ? 'g' : f.track === 'paused' ? 'y' : 'r');
  tile('b-mark', f.m?.full ? 'شايفها' : f.m ? 'آخر مكان' : 'مش شايفها', f.m?.full ? 'g' : f.m ? 'y' : 'r');
  const sp = S.fps.length > 2 ? (S.fps.length - 1) * 1000 / (S.fps.at(-1) - S.fps[0]) : 0; tile('b-fps', sp.toFixed(0), sp >= 20 ? 'g' : 'y');
  const p = me(), w = f.track === 'tracking' && f.p;
  $('pos').textContent = p ? `مكانك من العلامة: يمين ${m2(p[0])} · فوق ${m2(p[1])} · قدام ${m2(p[2])} م` : w ? `مكانك من أول ما بدأت: ${m2(f.p[0])} · ${m2(f.p[1])} · ${m2(f.p[2])} م (العلامة لسه ماتثبّتتش)` : `مش عارف مكانه دلوقتي${WHY[f.why] ? ': ' + WHY[f.why] : ''}. حرّك الموبايل شوية.`;
  $('extra').textContent = [`أرضيات وحيطان: ${f.n ?? 0}`, S.run?.depth ? `العمق عند نص الشاشة: ${Number.isFinite(f.d) ? m2(f.d) + ' م' : '—'}` : 'العمق: الموبايل مابيدعمهوش', Number.isFinite(f.ms) ? `الحساب ${f.ms} ms للكادر` : ''].filter(Boolean).join(' · ');
  $('lock').disabled = S.full < 8;
  if (S.lock && f.m?.full && S.origin) { const d = driftOf(S.origin, f.m); S.driftNow = d; show('drift-say'); show('drift'); $('drift-say').className = 'say ' + (d.cm <= 15 ? 'ok' : 'no'); $('drift-say').textContent = `العلامة دلوقتي بعيدة عن مكانها المتثبّت ${cm(d.cm / 100)} سم و${d.deg.toFixed(1)}° (بعد ${clock((performance.now() - S.lock.at) / 1000)} من التثبيت)`; }
  else S.driftNow = null;
  if (S.peer) paintPair();
}

// ---------- الموبايل بيدعم؟ ----------
async function check() {
  if (!src) { show(app ? 'old' : 'web'); return; }
  let r; try { r = await src.check(); } catch (e) { r = { ok: false, why: 'error', arcore: String(e?.message || e) }; }
  S.sup = r; show('sup'); show('legal', os === 'android'); const say = $('sup-say');
  if (r.ok) { say.className = 'say ok'; say.textContent = r.platform === 'ios' ? `ARKit شغّال${r.depth ? '، وفيه LiDAR (عمق)' : ''}` : `ARCore شغّال${r.apk ? ` (Google Play Services for AR ${r.apk})` : ''}`; show('install', false); show('run'); return; }
  say.className = 'say no'; show('install', !!r.install);
  say.textContent = { device: 'موبايلك مش في قايمة Google للموبايلات اللي بتدعم ARCore. ده عادي: اللعبة شغّالة عليه زي ما هي، والمعمل ده بس اللي مش هيشتغل.', install: 'الموبايل بيدعم ARCore، بس «Google Play Services for AR» مش متسطّب. دوس الزرار تحت، وارجع هنا بعد التسطيب.', update: '«Google Play Services for AR» قديم. دوس الزرار تحت وحدّثه، وارجع هنا.', unknown: 'مش قادر أعرف إذا كان موبايلك بيدعم ARCore: أول مرة محتاج نت وGoogle Play على الموبايل. جرّب تاني بعد شوية. اللعبة نفسها شغّالة عادي.' }[r.why] || `مش شغّال (${r.why || ''} ${r.arcore || ''}). اللعبة نفسها شغّالة عادي.`;
}
$('install').onclick = async () => { try { await src.install(); } catch (e) { $('sup-say').textContent = e?.code === 'DEVICE' ? 'Google بتقول الموبايل ده مش مدعوم.' : 'التسطيب اتلغى.'; } };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.sup && !S.sup.ok && !S.run) check(); }); // راجع من المتجر بعد التسطيب

// ---------- الجلسة ----------
let subs = [];
const ERR = { DENIED: 'إذن الكاميرا مرفوض. افتح إعدادات التطبيق واسمح بالكاميرا.', INSTALL: '«Google Play Services for AR» مش متسطّب.', UPDATE: '«Google Play Services for AR» محتاج تحديث.', DEVICE: 'الموبايل مش مدعوم.', SDK: 'نسخة ARCore في التطبيق أقدم من اللي على الموبايل. محتاج APK أحدث.', CAMERA: 'الكاميرا مشغولة (تطبيق تاني أو مكالمة). اقفله وجرّب تاني.', CONFIG: 'ARCore رفض الإعدادات.', GL: 'مشكلة في كارت الشاشة.' };
async function start() {
  $('go').disabled = true; const say = $('lock-say');
  try {
    subs = [await src.addListener('frame', onFrame), await src.addListener('state', e => { S.err = e?.state || ''; say.hidden = false; say.className = 'say no'; say.textContent = /^camera/.test(S.err) ? 'الكاميرا وقفت (مكالمة أو تطبيق تاني). دوس «وقّف» وبعدها «ابدأ».' : S.err === 'weak' ? 'العلامة ضعيفة في التفاصيل ومش هتتشاف. اطبعها أكبر وأوضح.' : 'حصلت مشكلة: ' + S.err; })];
    S.run = await src.start({ marker: marker.toDataURL('image/png'), width: width(), planes: true, depth: true }); S.t0 = performance.now();
  } catch (e) { for (const s of subs) s?.remove?.(); subs = []; say.hidden = false; say.className = 'say no'; say.textContent = ERR[e?.code] || 'ماشتغلش: ' + (e?.message || e); $('go').disabled = false; return; }
  plug('KeepAwake')?.keepAwake?.().catch(() => { }); // 5 دقايق قياس: الشاشة ماتطفيش
  show('live'); show('pts'); show('pair'); show('res'); $('go').textContent = 'وقّف'; $('go').className = 'stop'; $('go').disabled = false; $('go').onclick = stop; $('mw').disabled = true;
  if (S.run.marker !== 'ok') { say.hidden = false; say.className = 'say no'; say.textContent = S.run.marker === 'weak' ? 'ARCore شايف العلامة فقيرة في التفاصيل ومش هيدوّر عليها. التتبع شغّال من غيرها.' : 'العلامة ماوصلتش للإضافة. التتبع شغّال من غيرها.'; }
  draw();
}
async function stop() {
  for (const s of subs) s?.remove?.(); subs = []; try { await src.stop(); } catch { } plug('KeepAwake')?.allowSleep?.().catch(() => { });
  S.run = null; $('go').textContent = 'ابدأ'; $('go').className = ''; $('go').onclick = start; $('mw').disabled = false; draw();
}
$('go').onclick = start;
addEventListener('pagehide', () => { if (S.run) src.stop().catch(() => { }); });

// ---------- علامة البداية: التثبيت والانحراف ----------
$('lock').onclick = async () => {
  const say = $('lock-say'); say.hidden = false;
  try {
    const r = await src.mark(), f = frameOf(r); S.lock = { ...r, at: performance.now(), tilt: f.tilt, flat: f.flat }; S.origin = { p: r.p, q: r.q }; S.frame = f; S.drifts = [];
    say.className = 'say ' + (r.spread <= .02 && (f.tilt < 25 || f.tilt > 65) ? 'ok' : 'no');
    say.textContent = `اتثبّتت من ${r.n} كادر: الفرق جواهم ${cm(r.spread)} سم و${(+r.ang).toFixed(1)}°. العلامة ${f.flat ? 'نايمة' : 'واقفة'} (ميلها ${f.tilt.toFixed(0)}°).` + (r.spread > .02 ? ' الفرق كبير: قرّب وثبّت إيدك وثبّت تاني.' : '') + (f.tilt >= 25 && f.tilt <= 65 ? ' العلامة مايلة: خليها نايمة على الأرض أو واقفة على حيطة.' : '');
  } catch (e) { say.className = 'say no'; say.textContent = e?.code === 'NOMARKER' ? 'العلامة مش باينة كفاية. وجّه الموبايل عليها من نص متر وثبّت إيدك ثانية.' : 'ماتثبّتتش: ' + (e?.message || e); }
  draw();
};
$('drift').onclick = () => { const d = S.driftNow; if (!d || !S.lock) return; S.drifts.push({ at: (performance.now() - S.lock.at) / 1000, cm: d.cm, deg: d.deg }); draw(); };

// ---------- نقط بالشريط (موبايل واحد) ----------
$('pt').onclick = () => {
  const f = S.last; if (f?.track !== 'tracking' || !f.p) { $('pt').textContent = 'مش عارف مكانه دلوقتي. حرّكه شوية وجرّب'; setTimeout(() => { $('pt').textContent = 'سجّل نقطة'; }, 2500); return; }
  const shared = !!S.frame, p = shared ? toShared(S.frame, f.p) : f.p.slice(); S.points.push({ at: (performance.now() - S.t0) / 1000, p, shared, tape: null }); navigator.vibrate?.(40); drawPoints(); draw();
};
function drawPoints() {
  const t = document.createElement('table'), P = S.points, row = (cells, tag) => { const tr = t.insertRow(); for (const c of cells) { const d = document.createElement(tag); if (c instanceof Node) d.append(c); else d.textContent = c; tr.append(d); } return tr; };
  row(['#', 'الوقت', 'محسوب من 1 (سم)', 'بالشريط من 1 (سم)', 'الفرق'], 'th');
  P.forEach((x, i) => {
    const calc = dist(x.p, P[0].p), inp = document.createElement('input'); inp.type = 'number'; inp.inputMode = 'decimal'; inp.min = 0; inp.value = i === 0 ? 0 : x.tape ?? ''; inp.disabled = i === 0; inp.setAttribute('aria-label', `مسافة النقطة ${i + 1} بالشريط`);
    const tr = row([String(i + 1), clock(x.at), String(cm(calc)), inp, x.tape == null || i === 0 ? '' : String(cm(calc - x.tape / 100))], 'td'); if (x.tape != null && i) tr.cells[4].className = Math.abs(calc - x.tape / 100) <= .15 ? 'g' : 'r';
    inp.onchange = () => { const v = parseFloat(inp.value); x.tape = Number.isFinite(v) && v >= 0 ? v : null; drawPoints(); draw(); };
  });
  $('pt-table').replaceChildren(t);
}

// ---------- موبايلين (PeerJS زي اللعبة: ?ps=host:port لسيرفر تعارف محلي، وإلا 0.peerjs.com) ----------
const PREFIX = 'darb-space-v1-';
const opts = () => { const q = new URLSearchParams(location.search).get('ps'); if (!q) return { debug: 1 }; const [host, port] = q.split(':'); return { host, port: +port, path: '/', secure: false, debug: 1, config: { iceServers: [] } }; };
const linkSay = (t, cls = '') => { show('link-say'); $('link-say').className = 'say ' + cls; $('link-say').textContent = t; };
function closeLink() { clearInterval(S.tx); clearInterval(S.ping); try { S.conn?.close(); } catch { } try { S.peer?.destroy(); } catch { } S.peer = S.conn = S.other = null; S.dists = []; }
$('host').onclick = () => {
  closeLink(); S.role = 'host'; S.code = String(10000 + Math.floor(Math.random() * 90000)); linkSay('بجهّز الوصلة...');
  const p = S.peer = new Peer(PREFIX + S.code, opts());
  p.on('open', () => { show('code'); $('code').textContent = S.code; linkSay('اكتب الرقم ده في الموبايل التاني ودوس «ادخل».'); });
  p.on('connection', c => { if (S.conn) { c.close(); return; } wire(c); });
  p.on('error', e => linkSay('الوصلة ماشتغلتش: ' + (e?.type || e), 'no'));
};
$('join').onclick = () => {
  const code = String($('code-in').value || '').trim(); if (!/^\d{5}$/.test(code)) { linkSay('اكتب الرقم اللي ظاهر على الموبايل التاني (5 أرقام).', 'no'); return; }
  closeLink(); S.role = 'join'; S.code = code; linkSay('بدوّر على الموبايل التاني...');
  const p = S.peer = new Peer(opts());
  p.on('open', () => wire(p.connect(PREFIX + code, { reliable: true, serialization: 'json' })));
  p.on('error', e => linkSay(e?.type === 'peer-unavailable' ? 'مالقيتش وصلة بالرقم ده.' : 'الوصلة ماشتغلتش: ' + (e?.type || e), 'no'));
};
function wire(c) {
  S.conn = c;
  c.on('open', () => {
    linkSay('متوصّلين ✓', 'ok'); show('code', false); show('dist-box'); S.linkT = performance.now(); S.got = 0;
    S.tx = setInterval(tx, 1000 / 15); S.ping = setInterval(() => c.open && c.send({ t: 'ping', a: performance.now() }), 1000);
  });
  c.on('data', m => {
    if (!m || typeof m !== 'object') return;
    if (m.t === 's') { S.got++; S.other = { ok: !!m.ok && Array.isArray(m.s) && m.s.length === 3 && m.s.every(Number.isFinite), s: m.s, age: m.age, n: m.n, at: performance.now() }; }
    else if (m.t === 'ping') c.send({ t: 'pong', a: m.a });
    else if (m.t === 'pong' && Number.isFinite(m.a)) { S.rtt.push(performance.now() - m.a); if (S.rtt.length > 30) S.rtt.shift(); }
  });
  c.on('close', () => { if (S.conn === c) { linkSay('الوصلة قفلت.', 'no'); clearInterval(S.tx); clearInterval(S.ping); S.conn = null; } });
  c.on('error', () => linkSay('الوصلة فيها مشكلة.', 'no'));
}
// 15 مرة في الثانية: مكاني على الخريطة المشتركة (بالمتر، لأقرب مللي) واتجاهي، أو «مش عارف» لو مش متتبّع أو مش متثبّت
function tx() {
  const c = S.conn; if (!c?.open) return; const a = me(), f = S.last; S.sent++;
  c.send(a ? { t: 's', n: ++S.seq, ok: true, s: vmm(a), q: f.q ? toSharedQ(S.frame, f.q).map(v => Math.round(v * 1e4) / 1e4) : null, age: S.lock ? Math.round((performance.now() - S.lock.at) / 100) / 10 : null } : { t: 's', n: ++S.seq, ok: false, why: !S.frame ? 'nolock' : f?.why || f?.track || 'none' });
}
const recent = (ms = 1000) => { const now = performance.now(); return S.dists.filter(x => now - x.t <= ms).map(x => x.d); };
function paintPair() {
  if (!S.conn) return; const o = S.other, now = performance.now(), d = recent(), late = o ? now - o.at : Infinity;
  $('dist').textContent = d.length && late < 1000 ? m2(median(d)) + ' م' : '—';
  const rate = S.linkT && now - S.linkT > 500 ? S.got / ((now - S.linkT) / 1000) : 0;
  $('dist-say').textContent = !me() ? 'ثبّت العلامة على موبايلك الأول.' : !o ? 'مستني أرقام من الموبايل التاني...' : !o.ok ? 'الموبايل التاني لسه ماثبّتش العلامة أو مش متتبّع.' : `آخر رسالة من ${Math.round(late)}ms · بيوصل ${rate.toFixed(0)} في الثانية · ping ${S.rtt.length ? Math.round(median(S.rtt)) : '—'}ms`;
}
$('tape').onchange = () => show('tape-x', $('tape').value === 'x');
$('meas').onclick = () => {
  const d = recent(), tape = $('tape').value === 'x' ? parseFloat($('tape-x').value) : +$('tape').value;
  if (d.length < 5 || !S.lock) { $('meas').textContent = 'مفيش أرقام كفاية من الموبايلين دلوقتي'; setTimeout(() => { $('meas').textContent = 'سجّل قياس'; }, 2500); return; }
  if (!(tape > 0)) { $('meas').textContent = 'اكتب المسافة بالشريط'; setTimeout(() => { $('meas').textContent = 'سجّل قياس'; }, 2500); return; }
  const calc = median(d); S.meas.push({ at: (performance.now() - S.lock.at) / 1000, peerAge: S.other?.age ?? null, tape, calc, err: calc - tape, n: d.length, spread: Math.max(...d) - Math.min(...d) }); navigator.vibrate?.(40); drawMeas(); draw();
};
function drawMeas() {
  const t = document.createElement('table'), row = (cells, tag, cls = []) => { const tr = t.insertRow(); cells.forEach((v, i) => { const c = document.createElement(tag); c.textContent = v; if (cls[i]) c.className = cls[i]; tr.append(c); }); };
  row(['من التثبيت', 'الشريط', 'المحسوب', 'الفرق (سم)'], 'th');
  for (const r of S.meas) row([clock(r.at), m2(r.tape) + ' م', m2(r.calc) + ' م', String(cm(r.err))], 'td', ['', '', '', Math.abs(r.err) <= .15 ? 'g' : Math.abs(r.err) < .3 ? '' : 'r']);
  $('m-table').replaceChildren(t);
  const g = gateOf(S.meas.map(r => r.err)); show('gate', g.n > 0); $('gate').className = 'say ' + (g.ok ? 'ok' : 'no');
  $('gate').textContent = `من قياساتك (${g.n}): الوسيط ${cm(g.median)} سم، و${Math.round(g.under * 100)}% تحت 30 سم. المطلوب: الوسيط 15 سم أو أقل، و90% تحت 30. ${g.ok ? 'كده عدّت.' : 'لسه.'}` + (g.n < 12 ? ' (الحكم بعد 2 و4 و8 متر، بعد دقيقة وبعد 5)' : '');
}

// ---------- النتيجة: أرقام بس ----------
const ua = navigator.userAgent, phone = (/Android [\d.]+; ([^;)]+)/.exec(ua)?.[1] || (/(iPhone|iPad)/.exec(ua)?.[1]) || '').trim();
function text() {
  const L = [`معمل المكان · ضرب نار ${VERSION}`, `الموبايل: ${phone || '؟'} · ${os}${S.sup ? ` · ${S.sup.platform === 'ios' ? 'ARKit' : 'ARCore'} ${S.sup.ok ? 'شغّال' : 'مش شغّال (' + (S.sup.why || '') + ')'}${S.sup.apk ? ' ' + S.sup.apk : ''}` : ''}`];
  if (S.frames) L.push(`التتبع: ${Math.round(S.ok / S.frames * 100)}% من ${S.frames} كادر${Object.keys(S.why).length ? ' · المشاكل: ' + Object.entries(S.why).map(([k, v]) => `${WHY[k] || k} ${v}`).join('، ') : ''} · الحساب ${Number.isFinite(median(S.ms)) ? median(S.ms) : '؟'} ms · العمق ${S.run?.depth ? S.depthN + ' كادر' : 'مش مدعوم'}`);
  L.push(`العلامة: ${m2(width() * 100)} سم${S.run ? ' · ' + (S.run.marker === 'ok' ? 'اتقبلت' : S.run.marker) : ''}${S.lock ? ` · اتثبّتت من ${S.lock.n} كادر (فرق ${cm(S.lock.spread)} سم و${(+S.lock.ang).toFixed(1)}°، ${S.lock.flat ? 'نايمة' : 'واقفة'} ${S.lock.tilt.toFixed(0)}°)` : ' · ماتثبّتتش'}`);
  for (const d of S.drifts) L.push(`انحراف العلامة بعد ${clock(d.at)}: ${cm(d.cm / 100)} سم و${d.deg.toFixed(1)}°`);
  S.points.forEach((x, i) => { if (!i) return; const c = dist(x.p, S.points[0].p); L.push(`نقطة ${i + 1} (${clock(x.at)}): محسوب ${cm(c)} سم من 1${x.tape != null ? ` · الشريط ${x.tape} · الفرق ${cm(c - x.tape / 100)} سم` : ''}`); });
  for (const r of S.meas) L.push(`موبايلين بعد ${clock(r.at)}: الشريط ${m2(r.tape)} م · المحسوب ${m2(r.calc)} م · الفرق ${cm(r.err)} سم`);
  if (S.meas.length) { const g = gateOf(S.meas.map(r => r.err)); L.push(`البوابة (من القياسات دي): الوسيط ${cm(g.median)} سم · تحت 30 سم ${Math.round(g.under * 100)}% · ${g.ok ? 'عدّت' : 'لسه'}`); }
  return L.join('\n');
}
function fileData() {
  return {
    v: 1, app: 'darb-space', build: VERSION, at: new Date().toISOString(), ua, os, sup: S.sup, run: S.run, width: width(),
    track: { frames: S.frames, ok: S.ok, why: S.why, ms: Number.isFinite(median(S.ms)) ? median(S.ms) : null, depth: S.depthN },
    lock: S.lock && { n: S.lock.n, spread: S.lock.spread, ang: S.lock.ang, tilt: mm(S.lock.tilt), flat: S.lock.flat },
    drifts: S.drifts.map(d => ({ at: mm(d.at), cm: mm(d.cm), deg: mm(d.deg) })),
    points: S.points.map(x => ({ at: mm(x.at), p: vmm(x.p), shared: x.shared, tape: x.tape })),
    meas: S.meas.map(r => ({ at: mm(r.at), peerAge: r.peerAge, tape: r.tape, calc: mm(r.calc), err: mm(r.err), n: r.n, spread: mm(r.spread) })),
    link: S.code ? { role: S.role, sent: S.sent, got: S.got, rtt: Number.isFinite(median(S.rtt)) ? Math.round(median(S.rtt)) : null } : null,
  };
}
function draw() { $('text').value = text(); }
$('copy').onclick = async () => {
  draw(); let ok = false; try { await navigator.clipboard.writeText($('text').value); ok = true; } catch { $('text').focus(); $('text').select(); try { ok = document.execCommand('copy'); } catch { } }
  $('copy').textContent = ok ? 'اتنسخت. ابعتها في رسالة' : 'علّم على الكلام وانسخه بإيدك'; setTimeout(() => { $('copy').textContent = 'انسخ النتيجة'; }, 3000);
};
// في التطبيق: قايمة المشاركة بتاعة الموبايل (نص JSON، أرقام بس). في المتصفح: ملف
$('send').onclick = async () => {
  const say = $('send-say'); say.hidden = false; say.className = 'say'; const json = JSON.stringify(fileData()), name = `space-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-')}.json`;
  const share = plug('Share');
  if (share) { try { await share.share({ title: name, text: json, dialogTitle: 'ابعت أرقام معمل المكان' }); say.className = 'say ok'; say.textContent = `اتبعت (${Math.max(1, Math.round(json.length / 1024))} ك.ب)`; } catch { say.textContent = 'اتلغى. دوس تاني، أو استخدم «انسخ النتيجة».'; } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  say.className = 'say ok'; say.textContent = `نزل الملف ${name}`;
};

check();
