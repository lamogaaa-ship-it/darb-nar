// كارت الماتش آخر الماتش (GAME ل8): الأحسن، أبعد طلقة، أكتر راس، ورقمك إنت، وزرار «شارك».
// الأرقام من end.players[].st (statsOf عند الحَكَم) وkills وdeaths. بيتحمّل مع الغرفة (roomKit في main.js)، مش مع فتح الصفحة.
//   matchCard.show(players, me, { title })   players: m.players زي ما جت في end. بيرجّع false لو مفيش أرقام
//   matchCard.hide()
//   matchCard.png() -> Promise<Blob>         صورة المشاركة: canvas مرسومة من الأرقام والأسامي بس. مفيش كاميرا ولا قراية بكسل من أي حاجة
//   pick(players, me)                         الحسبة لوحدها (للاختبار)
// المشاركة: Web Share بملف PNG لو المتصفح بيشارك ملفات، وإلا تنزيل.
import { VERSION } from './version.js';
import { MARKS, icon, markSVG } from './icons.js';

// n: رقم سليم بسقف (max)، عشان صاحب غرفة باظ أو غشّاش مايبعتش 1e308 والكارت nowrap يتّسع. المسافة 500 متر، والباقي 9999
const FAR = 500, MANY = 9999;
const $ = id => document.getElementById(id), n = (v, max = MANY) => typeof v === 'number' && isFinite(v) && v > 0 ? Math.min(v, max) : 0, name = p => typeof p?.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 24) : 'لاعب';
const top = (L, f) => { let b = null, v = 0; for (const p of L) { const x = f(p); if (x > v) { v = x; b = p; } } return b && { p: b, v }; };   // أول واحد بأعلى رقم (L مترتبة)، ولو كلهم صفر null

export function pick(players, me) {
  const L = (Array.isArray(players) ? players : []).filter(p => p && typeof p === 'object').slice().sort((a, b) => n(b.kills) - n(a.kills) || n(a.deaths) - n(b.deaths)); if (!L.length) return null;
  const mine = L.find(p => p.id === me), st = mine?.st || {}, shots = Math.round(n(st.shots)), hits = Math.min(shots, Math.round(n(st.hits)));
  return {
    best: n(L[0].kills) ? { name: name(L[0]), v: Math.round(n(L[0].kills)), me: L[0].id === me } : null,
    far: (f => f && { name: name(f.p), v: Math.round(f.v), me: f.p.id === me })(top(L, p => n(p.st?.far, FAR))),
    head: (f => f && { name: name(f.p), v: Math.round(f.v), me: f.p.id === me })(top(L, p => n(p.st?.heads))),
    mine: mine ? { kills: Math.round(n(mine.kills)), deaths: Math.round(n(mine.deaths)), shots, hits, pct: shots ? Math.round(hits / shots * 100) : 0, heads: Math.round(n(st.heads)), streak: Math.round(n(st.best)) } : null,
  };
}
// سطور الكارت: [مفتاح، أيقونة، العنوان، الاسم، الرقم]
const rows = d => [
  ['best', 'crown', 'الأحسن', d.best ? d.best.name : '—', d.best ? `${d.best.v} قتلة` : ''],
  ['far', 'aim', 'أبعد طلقة', d.far ? d.far.name : '—', d.far ? `${d.far.v} متر` : ''],
  ['head', 'target', 'أكتر راس', d.head ? d.head.name : '—', d.head ? `${d.head.v} راس` : ''],
  ['me', 'flame', 'رقمك', d.mine ? `${d.mine.kills} قتلة، ${d.mine.deaths} وقعة` : '—', d.mine ? `${d.mine.hits} من ${d.mine.shots} (${d.mine.pct}%)` : ''],
];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
let data = null, title = '';

export const matchCard = {
  hide() { const b = $('mcard'); if (b) { b.hidden = true; b.textContent = ''; } $('done')?.classList.remove('mc'); data = null; },
  show(players, me, opt = {}) {
    const b = $('mcard'), d = pick(players, me); if (!b) return false; if (!d) { this.hide(); return false; } data = d; title = String(opt.title || '').slice(0, 30); b.textContent = '';
    const ul = el('ul', 'mc-list');
    for (const [k, ic, t, who, v] of rows(d)) { const li = el('li', 'mc-row'); li.dataset.k = k; if (d[k]?.me && k !== 'me') li.classList.add('mine'); const i = el('i'); i.innerHTML = Object.hasOwn(MARKS, ic) ? markSVG(ic, 'ic') : icon(ic, 'ic'); /* التاج واللهب من علامات اللاعبين */ const tx = el('span', 'mc-t'); tx.append(el('small', '', t), el('b', '', who)); li.append(i, tx, el('span', 'mc-v', v)); ul.append(li); }
    const sh = el('button', 'glass'); sh.id = 'mcshare'; sh.type = 'button'; sh.innerHTML = icon('share', 'ic'); const lb = el('span', '', 'شارك'); sh.append(lb); b.append(ul, sh);
    sh.onclick = async () => { sh.disabled = true; const r = await this.share().catch(() => 'no'); lb.textContent = r === 'no' ? 'ماتعملتش' : r === 'saved' ? 'اتنزّلت' : 'شارك'; sh.disabled = false; if (r !== 'shared') setTimeout(() => { lb.textContent = 'شارك'; }, 1800); };
    b.hidden = false; $('done')?.classList.add('mc'); return true;   // .mc: شاشة النهاية بالعرض بتبقى 3 أعمدة (css/style.css)
  },
  async png() { if (!data) throw new Error('no card'); const c = await paint(data, title); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('png')), 'image/png')); },
  // 'shared' أو 'saved' أو 'no'. إلغاء اللاعب = shared (مش فشل)
  async share() {
    const blob = await this.png(), file = `darb-nar-${Date.now()}.png`;
    try { const f = new File([blob], file, { type: 'image/png' }); if (navigator.canShare?.({ files: [f] }) && navigator.share) { await navigator.share({ files: [f], title: 'ضرب نار' }); return 'shared'; } } catch (e) { if (e?.name === 'AbortError') return 'shared'; }
    const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = file; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); return 'saved';
  },
};

// ---------- صورة المشاركة: 1200×630 بنفس الهوية (البرتقالي الناري وLalezar) ----------
// أيقونات الكارت كـPath2D من نفس الرسم في icons.js، مش صور
const PATH = { crown: 'M3 7.5l4.6 3.6L12 4l4.4 7.1L21 7.5 19 19H5z', flame: 'M12.6 2c.6 3.4 5.9 5.6 5.9 11.4A6.5 6.5 0 0 1 12 21.5a6.5 6.5 0 0 1-6.5-7.3c0-3.3 1.7-5 2.8-7.1.5 1.4 1 2.2 1.9 2.7C10 7 10.7 4.2 12.6 2z' };
function glyph(x, k, cx, cy, s, col) {
  x.save(); x.translate(cx - 12 * s, cy - 12 * s); x.scale(s, s); x.fillStyle = x.strokeStyle = col; x.lineCap = x.lineJoin = 'round';
  if (PATH[k]) x.fill(new Path2D(PATH[k]));
  else if (k === 'target') { x.lineWidth = 2.6; x.beginPath(); x.arc(12, 12, 7.5, 0, 7); x.stroke(); x.beginPath(); x.arc(12, 12, 2.4, 0, 7); x.fill(); }
  else { x.lineWidth = 2.2; x.beginPath(); x.arc(12, 12, 6.5, 0, 7); x.stroke(); x.stroke(new Path2D('M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5')); }
  x.restore();
}
const fit = (x, t, max) => { let s = t; while (s.length > 1 && x.measureText(s).width > max) s = s.slice(0, -1); return s === t ? t : s.trimEnd() + '…'; };
async function paint(d, head) {
  try { await Promise.all(['64px Lalezar', '600 28px Readex', '400 22px Readex'].map(f => document.fonts.load(f, 'ضرب نار 0'))); } catch { }
  const W = 1200, H = 630, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.direction = 'rtl';
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#ff7a2e'); g.addColorStop(1, '#e8400f'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalAlpha = .1; x.fillStyle = '#17120e'; glyph(x, 'flame', 1050, 470, 17, '#17120e'); x.globalAlpha = 1;   // لهب كبير باهت في الخلفية
  x.fillStyle = '#17120e'; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.font = '84px Lalezar, sans-serif'; x.fillText('ضرب نار', W - 64, 128);
  x.font = '600 28px Readex, sans-serif'; x.fillStyle = 'rgba(23,18,14,.72)'; x.fillText(fit(x, head || 'كارت الماتش', 560), W - 64, 176);
  x.textAlign = 'left'; x.direction = 'ltr'; x.font = '400 22px Readex, sans-serif'; x.fillText(VERSION, 64, 112); x.direction = 'rtl';
  const R = rows(d), cw = (W - 64 * 2 - 24) / 2, ch = 168;
  R.forEach(([k, ic, t, who, v0], i) => {
    const v = v0.replace(/\((\d+)%\)/, '\u2066($1%)\u2069');   // النسبة معزولة شمال-ليمين، وإلا الـcanvas بالعربي بيقلبها «(%44)»
    const col = i % 2, row = i / 2 | 0, X1 = W - 64 - col * (cw + 24), X0 = X1 - cw, Y = 222 + row * (ch + 22), mine = k === 'me' || d[k]?.me;
    x.fillStyle = mine ? '#17120e' : 'rgba(255,240,222,.34)'; x.strokeStyle = mine ? '#17120e' : 'rgba(255,255,255,.6)'; x.lineWidth = 2; x.beginPath(); x.roundRect(X0, Y, cw, ch, 22); x.fill(); x.stroke();
    const ink = mine ? '#fff' : '#17120e', dim = mine ? 'rgba(255,255,255,.72)' : 'rgba(23,18,14,.7)';
    glyph(x, ic, X1 - 46, Y + 50, 1.5, mine ? '#ffc42e' : '#17120e'); x.textAlign = 'right';
    x.fillStyle = dim; x.font = '600 26px Readex, sans-serif'; x.fillText(t, X1 - 84, Y + 60); const tw = x.measureText(t).width;   // العنوان يمين والرقم شمال في نفس السطر، والاسم كبير تحتهم
    if (v) { x.textAlign = 'left'; x.fillStyle = mine ? '#ffc42e' : '#17120e'; x.fillText(fit(x, v, cw - 84 - tw - 54), X0 + 30, Y + 60); x.textAlign = 'right'; }
    x.fillStyle = ink; x.font = '58px Lalezar, sans-serif'; x.fillText(fit(x, who, cw - 60), X1 - 30, Y + 136);
  });
  return c;
}
