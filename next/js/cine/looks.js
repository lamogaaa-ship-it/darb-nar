// الأشكال الخمسة: أرقام بتاعتنا، والجدول 32³ بيتحسب منها هنا بالكود. مفيش أي LUT جاهز من برّه.
// contrast تباين حوالين pivot، toe رفعة السواد، sat تشبّع، vib زيادة للألوان الباهتة بس،
// lo وhi لون الظلال والإضاءات (إضافة خفيفة)، wb دفا الأبيض، vig تعتيم الأطراف، grain الحبيبات، sharp حدّة الكاميرا.
// cap: الإضاءات بس بتنزل والظلال مكانها («ليل»). أقل من .85 الخصم بيضيع قدام شباك أو شارع منوّر. pivot في «معركة»: أعلى من .37 الخصم نفسه بيغمق في الأوضة الضلمة. الحد: فرق الإضاءة بين الخصم واللي وراه 80% من «طبيعي» أو أكتر، والشكل الافتراضي 90% (tests/cine.mjs ‏ONLY=night). css تقريب للجودة الخفيفة: [brightness, contrast, saturate, sepia, hue-rotate بالدرجات]
export const LOOKS = {
  natural: { name: 'طبيعي', contrast: 1.06, pivot: .45, toe: .006, sat: 1.02, vib: .14, lo: [0, .002, .006], hi: [.004, .002, -.002], wb: [1, 1, 1], vig: .1, grain: .016, sharp: .45, css: [1, 1.05, 1.07, 0, 0] },
  cinema: { name: 'سينما', contrast: 1.24, pivot: .42, toe: .016, sat: .95, vib: .2, lo: [-.028, .007, .04], hi: [.042, .014, -.036], wb: [1.012, 1, .985], vig: .24, grain: .03, sharp: .5, css: [1, 1.14, 1.04, .07, 0] },
  battle: { name: 'معركة', contrast: 1.34, pivot: .37, toe: .016, sat: .62, vib: .06, lo: [-.006, .004, .002], hi: [.02, .012, -.014], wb: [1.01, 1.002, .98], vig: .32, grain: .044, sharp: .7, css: [1.02, 1.11, .68, .06, 0] },
  night: { name: 'ليل', contrast: 1.06, pivot: .36, toe: .009, sat: .68, vib: .1, cap: .88, lo: [-.016, .004, .05], hi: [-.04, 0, .035], wb: [.95, 1.01, 1.09], vig: .28, grain: .036, sharp: .5, css: [.94, 1.04, .68, 0, -8] },
  sunset: { name: 'غروب', contrast: 1.14, pivot: .42, toe: .018, sat: 1.06, vib: .18, lo: [.012, -.006, .026], hi: [.05, .012, -.05], wb: [1.06, .995, .91], vig: .22, grain: .026, sharp: .45, css: [1, 1.1, 1.12, .16, 0] },
};
export const IDS = Object.keys(LOOKS), BASE = 'cinema', N = 32;

const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// لون واحد 0..1 (زي ما بيتعرض) ← بعد الشكل. نفس الدالة للجدول وللاختبار
export function grade(c, L, out = [0, 0, 0]) {
  const E = 1 / (L.cap ?? 1) - 1, k = [c[0], c[1], c[2]];
  for (let i = 0; i < 3; i++) {
    let v = clamp(k[i] * L.wb[i]); v = v / (1 + E * v * v);
    v = v < L.pivot ? L.pivot * Math.pow(v / L.pivot, L.contrast) : 1 - (1 - L.pivot) * Math.pow(clamp((1 - v) / (1 - L.pivot)), L.contrast); // منحنى S: بينعّم الأبيض لوحده ومابيخرجش برّه 0..1
    k[i] = L.toe + v * (1 - L.toe);
  }
  const y = .2126 * k[0] + .7152 * k[1] + .0722 * k[2]; const mx = Math.max(...k), mn = Math.min(...k), s = mx > 0 ? (mx - mn) / mx : 0;
  // التشبّع الذكي: الباهت بيزيد أكتر من القوي، والبشرة وألوان الخشب (برتقالي هادي) بتزيد أقل
  const warm = k[0] >= k[1] && k[1] >= k[2] ? .5 : 1, S = L.sat * (1 + L.vib * (1 - s) * (1 - s) * warm), lo = (1 - step(.02, .55, y)) * step(0, .17, y), hi = step(.45, .95, y) * (1 - step(.985, 1, mn)); // الأسود يفضل أسود (حوالين السكوب)، والأبيض الصافي أبيض (الفلاش)
  for (let i = 0; i < 3; i++) out[i] = clamp(y + (k[i] - y) * S + L.lo[i] * lo + L.hi[i] * hi);
  return out;
}
// قد إيه الشكل بيكبّر فرق النور بين حاجة غامقة وحاجة أفتح (رمادي، نور خطي). المؤثرات بتترسم مضروبة في الرقم ده، فوميضها بعد التلوين قد قبله
export function soft(L) {
  const Y = v => { const o = grade([v, v, v], L); return .2126 * o[0] ** 2.2 + .7152 * o[1] ** 2.2 + .0722 * o[2] ** 2.2; }; let top = 1; for (let a = 0; a < .9; a += .05) for (let b = a + .05; b <= 1; b += .05) { const d = b ** 2.2 - a ** 2.2; if (d > .08) top = Math.max(top, (Y(b) - Y(a)) / d); } return top ** (-1 / 2.2);
}
// الجدول كله RGBA8، الأحمر أسرع محور (زي ما texImage3D مستني)
export function bake(L, out = new Uint8Array(N * N * N * 4)) {
  const c = [0, 0, 0], o = [0, 0, 0]; let i = 0;
  for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++, i += 4) { c[0] = r / (N - 1); c[1] = g / (N - 1); c[2] = b / (N - 1); grade(c, L, o); out[i] = o[0] * 255 + .5; out[i + 1] = o[1] * 255 + .5; out[i + 2] = o[2] * 255 + .5; out[i + 3] = 255; }
  return out;
}
