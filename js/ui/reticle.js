// العلامة: 3 حالات من eye.aim.state، علامات «الموبايل» و«قريبة»، سبب قصير تحتها، وخزنتها وهي بتخلص أو بتتعمّر.
// علامات الجسم والراس والدرع والقتل بيرسمها js/fx (fx.hit)، وهنا المكمّل بس عشان مايبقاش في علامتين فوق بعض.
//   reticle.aim(eye.aim, { live, note })   كل نتيجة كشف. note: كلام بدل الاسم («جوه الدخان»، «واقع»)
//   reticle.mark('phone' | 'near', side)    side: ناحية الخصم من العلامة، -1 شمال و1 يمين
//   reticle.why(code)                       سبب إن الطلقة ماتحسبتش
//   reticle.mag(0..1, reloading)
// أي حقل ناقص في eye.aim بيتحسب من القديم (status وwho)، فبتشتغل مع العين القديمة والجديدة.
export const WHY = { away: 'النت قطع عنده', none: 'مش شايف حد', lost: 'ضاع من الكاميرا', far: 'قرّب', dark: 'الدنيا ضلمة', ally: 'ده معاك', stranger: 'مش معانا', mirror: 'دي صورتك', unsure: 'مش واضح مين', blind: 'مش شايف قدامي', smoke: 'مستخبي', unscanned: 'لسه ماصوّرتوش بعض', down: 'واقع', cover: 'ورا ساتر', safe: 'محمي' };
const $ = id => document.getElementById(id), num = v => typeof v === 'number' && isFinite(v);
const STATES = ['none', 'person', 'locked']; let last = { state: '', cls: '', text: '', sure: '', at: -1e9 }, whyT = 0, whyAt = -1e9, whyCode = '', markT = 0, magV = -1, magR = null;

export function stateOf(a) {
  if (!a) return 'none'; if (STATES.includes(a.state)) return a.state;
  return a.who || a.ally ? 'locked' : 'person';
}
// الاسم والمسافة لما تبقى قافلة. 'ally' بيتكتب «معاك»
export function labelOf(a) {
  if (stateOf(a) !== 'locked') return ''; const d = num(a.dist) ? ` ${Math.max(1, Math.round(a.dist))}م` : '';
  if (a.ally?.name) return a.ally.name + ' معاك'; return a.who?.name ? a.who.name + d : '';
}
export const reticle = {
  aim(a, { live = true, note } = {}) {
    const c = $('cross'); if (!c) return; const s = stateOf(a), cls = s === 'locked' ? (a.ally && !a.who || a.status === 'ally' ? 'ally' : 'enemy') : s === 'person' ? 'person' : ''; if (cls !== last.cls) { if (last.cls) c.classList.remove(last.cls); if (cls) c.classList.add(cls); last.cls = cls; }
    if (s !== last.state) { c.dataset.state = s; last.state = s; }
    // العين السريعة (EYE2.fast): «شايف شخص» (sure-seen) و«هتتحسب» (sure-count)، class بس والشكل في ض7. تغيير واحد كل 340 مللي بالكتير: مفيش وميض أكتر من 3 في الثانية
    const u = a?.sure ? 'sure-' + a.sure : '', T = performance.now(); if (u !== last.sure && T - last.at >= 340) { if (last.sure) c.classList.remove(last.sure); if (u) c.classList.add(u); last.sure = u; last.at = T; } const t = live ? note || labelOf(a) : ''; if (t !== last.text) { last.text = t; $('tag').textContent = t; }
  },
  mark(kind, side = 0) {
    const m = $('mark'); if (!m) return; m.className = ''; m.dataset.side = side < 0 ? 'l' : side > 0 ? 'r' : ''; void m.offsetWidth; m.className = kind; clearTimeout(markT); markT = setTimeout(() => { m.className = ''; }, 520); if (kind === 'near') this.why('near');
  },
  why(code) {
    const t = code === 'near' ? 'قريبة' : WHY[code]; if (!t) return; const now = performance.now(), el = $('why'); if (!el || code === whyCode && now - whyAt < 900) { clearTimeout(whyT); whyT = setTimeout(() => el?.classList.remove('on'), 1100); return; }
    whyCode = code; whyAt = now; el.textContent = t; el.className = code === 'near' ? 'near on' : 'on'; clearTimeout(whyT); whyT = setTimeout(() => el.classList.remove('on'), 1100);
  },
  // قوس حوالين العلامة: بيبان بس لما الخزنة تقل عن الربع أو وإنت بتعمّر
  mag(f, reloading = false) {
    const e = $('magarc'); if (!e) return; f = Math.max(0, Math.min(1, +f || 0)); const v = Math.round(f * 100); if (v === magV && reloading === magR) return; magV = v; magR = reloading; e.style.strokeDashoffset = 100 - v; e.parentNode.classList.toggle('show', reloading || f <= .25); e.parentNode.classList.toggle('rl', reloading);
  },
  clear() { this.aim(null); clearTimeout(whyT); clearTimeout(markT); $('why')?.classList.remove('on'); if ($('mark')) $('mark').className = ''; },
};
