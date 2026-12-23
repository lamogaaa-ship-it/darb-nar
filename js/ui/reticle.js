// العلامة: 3 حالات من eye.aim.state، علامات «الموبايل» و«قريبة»، سبب قصير تحتها، وخزنتها وهي بتخلص أو بتتعمّر.
// علامات الجسم والراس والدرع والقتل بيرسمها js/fx (fx.hit)، وهنا المكمّل بس عشان مايبقاش في علامتين فوق بعض.
//   reticle.aim(eye.aim, { live, note })   كل نتيجة كشف. note: كلام بدل الاسم («جوه الدخان»، «واقع»)
//   reticle.shown()                          { sure: null|'seen'|'count', at, up } اللي معروض على الشاشة فعلًا (مش اللي العين قالته)، at وقت آخر تغيير (performance.now، 0 = ماتغيّرش)، up وقت آخر إشعال (طلوع) -1e9 لو ماحصلش. بيتفضّى لوحده لو آخر aim() أقدم من 450 مللي. القياس بتاع كسر العقد بيقرا منها
//   reticle.fired(t)                         طلقة اتضربت: count تنزل seen فورًا ومفيش طلوع لها قبل 340 مللي (680 calm) من t. من غير sure معروضة: بيحدّث up بس
//   reticle.mark('phone' | 'near', side)    side: ناحية الخصم من العلامة، -1 شمال و1 يمين
//   reticle.why(code)                       سبب إن الطلقة ماتحسبتش
//   reticle.mag(0..1, reloading)
//   reticle.gap(px)                          فتحة الخطوط الأربعة = نص قطر مساحة الضرب بالبكسل (js/cone.js coneR، نفس اللي الطلقة بتقرا منه). SHIP 3.3 R9
//   reticle.setStyle({ color, thick, extra, dot }) / getStyle()   شكل العلامة من غير واجهة، بيتحفظ في localStorage[STYLE_KEY]:
//     color '#rrggbb' (لون العلامة وهي فاضية، العدو والزميل بلونهم)، thick سُمك الخط 1.5–5 بكسل، extra فتحة زيادة 0–20 بكسل فوق الحقيقية، dot النقطة في النص
//     أي قيمة بايظة بترجع للأصل (STYLE0) من غير ما توقّع. reticle.load() بيقرا التخزين تاني
// أي حقل ناقص في eye.aim بيتحسب من القديم (status وwho)، فبتشتغل مع العين القديمة والجديدة.
import { EYE2 } from '../eye/flags.js';
export const WHY = { away: 'النت قطع عنده', none: 'مش شايف حد', lost: 'ضاع من الكاميرا', far: 'قرّب', dark: 'الدنيا ضلمة', ally: 'ده معاك', stranger: 'مش معانا', mirror: 'دي صورتك', unsure: 'مش واضح مين', blind: 'مش شايف قدامي', smoke: 'مستخبي', unscanned: 'لسه ماصوّرتوش بعض', down: 'واقع', cover: 'ورا ساتر', safe: 'محمي', alike: 'مش متأكد مين: لبسهم زي بعض', coin: 'مش متأكد مين', busy: 'مش متأكد مين' };   // EYE2.alike بس (من العين، js/eye/belief.js): alike = شبه بعض ومفيش دليل تاني، coin = مفيش دليل يرجّح حد، busy = اللون على لاعب باين في مكان تاني. coin وbusy من غير «لبسهم زي بعض» (مش سبب صحيح). unsure من غير why = «مش واضح مين» زي ما هي
// WHO_PLAN 6 (EYE2.who، قرار المدير: الحكم الجديد بس هو اللي يقول كده): «مش معانا» بقت «مش لاعب» (بتبان بس مع «ولا واحد» أو ضيف متصوّر)
if (EYE2.who) WHY.stranger = 'مش لاعب';
const $ = id => globalThis.document?.getElementById(id), num = v => typeof v === 'number' && isFinite(v);
const STATES = ['none', 'person', 'locked'], RANK = { '': 0, 'sure-seen': 1, 'sure-count': 2 }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const STYLE_KEY = 'dn-reticle', STYLE0 = Object.freeze({ color: '#ffffff', thick: 2.5, extra: 0, dot: true });
const clean = v => { const o = { ...STYLE0 }; if (!v || typeof v !== 'object') return o; if (typeof v.color === 'string' && /^#[0-9a-f]{6}$/i.test(v.color)) o.color = v.color.toLowerCase(); if (num(v.thick)) o.thick = clamp(v.thick, 1.5, 5); if (num(v.extra)) o.extra = clamp(v.extra, 0, 20); if (typeof v.dot === 'boolean') o.dot = v.dot; return o; };
let style = { ...STYLE0 }, gapV = -1, tint = ''; let last = { state: '', cls: '', text: '', sure: '', at: 0, up: -1e9 }, whyT = 0, whyAt = -1e9, whyCode = '', markT = 0, magV = -1, magR = null;
// حلقة العين السريعة (css/hud.css): --rt (السُمك) بيتكتب على #cross وهي ظاهرة بس، وبيتشال معاها: من غير sure الـDOM زي النهارده بالحرف.
// انتهاء الصلاحية: aim() بتتنادى من eye.onresult بس. لو النتايج وقفت (HUD اتخبّى، السكوب، الكاميرا وقفت) وآخر نتيجة أقدم من EXPIRE (= FAST.count بتاع العين، 450 مللي) الحلقة تنزل لوحدها: مفيش «هتتحسب» منوّرة والعين ساكتة
const EXPIRE = 450; let fresh = 0, expT = 0;
const rt = c => { if (last.sure) c.style.setProperty('--rt', style.thick + 'px'); else c.style.removeProperty('--rt'); };
const arm = () => { if (expT) return; expT = setTimeout(function tick() { expT = 0; const c = $('cross'); if (!c || !last.sure) return; const age = performance.now() - fresh; if (age >= EXPIRE) { c.classList.remove(last.sure); last.sure = ''; last.at = performance.now(); rt(c); } else expT = setTimeout(tick, EXPIRE - age + 5); }, EXPIRE); };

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
  aim(a, { live = true, note, now } = {}) {
    const c = $('cross'); if (!c) return; const s = stateOf(a), cls = s === 'locked' ? (a.ally && !a.who || a.status === 'ally' ? 'ally' : 'enemy') : s === 'person' ? 'person' : ''; if (cls !== last.cls) { if (last.cls) c.classList.remove(last.cls); if (cls) c.classList.add(cls); last.cls = cls; this.paint(); }
    if (s !== last.state) { c.dataset.state = s; last.state = s; }
    // العين السريعة (EYE2.fast): «شايف شخص» (sure-seen) و«هتتحسب» (sure-count): الشكل في css/hud.css (حلقة مقطّعة ثم مصمتة).
    // التحديد غير متماثل: الإطفاء (أي نزول: count ← seen أو ← لا حاجة، أو seen ← لا حاجة) فوري في نفس النداء، عشان العلامة ماتفضلش بتوعد بعد ما العين قالت لأ.
    // الإشعال (أي طلوع) بس هو المتحدّد: 340 مللي من آخر إشعال (680 في «وميض أقل»)، يعني مفيش أكتر من 3 إشعالات في الثانية (1.5 في calm). now اختياري للاختبار.
    const u = a?.sure === 'seen' || a?.sure === 'count' ? 'sure-' + a.sure : '', T = now ?? performance.now();
    if (u !== last.sure) { const up = RANK[u] > RANK[last.sure]; if (!up || T - last.up >= (globalThis.document?.body?.classList.contains('calm') ? 680 : 340)) { if (last.sure) c.classList.remove(last.sure); if (u) c.classList.add(u); last.sure = u; last.at = T; if (up) last.up = T; rt(c); } }
    fresh = performance.now(); if (last.sure) arm();
    const t = live ? note || labelOf(a) : ''; if (t !== last.text) { last.text = t; $('tag').textContent = t; }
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
  // الفتحة بالبكسل (+ الزيادة من الشكل). بتتكتب بس لما تتغيّر عُشر بكسل
  gap(px) { const c = $('cross'); if (!c) return; const v = Math.round((Math.max(0, +px || 0) + style.extra) * 10) / 10; if (v === gapV) return; gapV = v; c.style.setProperty('--g', v + 'px'); },
  // طلقة اتضربت (main.js مع EYE2.hold): وعد «هتتحسب» لأول طلقة بس (الرشّاش مايبقاش ليزر). لو count معروضة تنزل seen فورًا (نفس نزول aim)، وup = t في كل الحالات: مفيش طلوع لـcount قبل 340 مللي من الطلقة (680 في calm)، بنفس قاعدة aim (الطلوع لما T − up ≥ المدة). من غير sure معروضة: up بس، مفيش لمس للـDOM
  fired(t = performance.now()) {
    const c = $('cross'); if (c && last.sure === 'sure-count') { c.classList.remove('sure-count'); c.classList.add('sure-seen'); last.sure = 'sure-seen'; last.at = t; rt(c); } last.up = t;
  },
  shown() { return { sure: last.sure ? last.sure.slice(5) : null, at: last.at, up: last.up }; },
  getStyle() { return { ...style }; },
  setStyle(o) { style = clean({ ...style, ...o }); try { localStorage.setItem(STYLE_KEY, JSON.stringify(style)); } catch { } gapV = -1; this.paint(); },
  load() { let v = null; try { v = JSON.parse(localStorage.getItem(STYLE_KEY) || 'null'); } catch { } style = clean(v); gapV = -1; this.paint(); },
  // السُمك والنقطة واللون على العناصر نفسها (inline): اللون بس وهي فاضية، عشان لون العدو والزميل يفضل
  paint() {
    const c = $('cross'); if (!c) return; const t = style.thick, [a, b, h1, h2] = c.querySelectorAll(':scope>i'), u = c.querySelector(':scope>u'); rt(c);
    for (const e of [a, b]) if (e) { e.style.width = t + 'px'; e.style.left = -t / 2 + 'px'; } for (const e of [h1, h2]) if (e) { e.style.height = t + 'px'; e.style.top = -t / 2 + 'px'; }
    if (u) u.style.display = style.dot ? '' : 'none'; const k = last.cls || style.color === STYLE0.color ? '' : style.color; if (k !== tint) { tint = k; c.style.color = k; }
  },
  clear() { this.aim(null); clearTimeout(whyT); clearTimeout(markT); $('why')?.classList.remove('on'); if ($('mark')) $('mark').className = ''; },
};

reticle.load();
