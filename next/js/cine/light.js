// حكم النور من عيّنة صغيرة من الكادر (32×18 RGBA): دالة من غير حالة ومن غير DOM، عشان أي شاشة (التصوير في اللوبي، لوحة «الكاميرا») تعملها import() من غير ما تحمّل js/cine/cam.js.
// متوسطات بس: مفيش كشف ولا حفظ ولا إرسال. k: 'back' النور في وش الكاميرا، 'dark' المكان ضلمة، 'burnt' حتت محروقة كتير (من غير جملة لسه)، '' كويس.
// النص واحد لكل الشاشات (SAY)، وصاحب الشاشة اللي مفتوحة هو اللي بيقوله: #camtip بتاع cam.js بيسكت في شاشة التصوير (scan) وأي عنصر ظاهر عليه data-light-owner.
export const DARK = 45, BURN = 245;   // متوسط الإضاءة (0–255، نفس حساب luma في eye-core.js) تحته المكان ضلمة. البكسل فوق BURN محروق
export const SAY = { dark: 'المكان ضلمة، ولّع نور', back: 'النور في وش الكاميرا، لِف' };
// الجملة لـk: dark وback بس. burnt و'' = مفيش جملة (مش undefined)
export const sayOf = k => SAY[k] || '';
export function lightOf(d, W = 32, H = 18) {
  const Y = []; let s = 0, burn = 0, mid = 0, nm = 0, x0 = W / 4, x1 = W * 3 / 4, y0 = H * 2 / 9, y1 = H * 7 / 9;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) { const y = d[i] * .3 + d[i + 1] * .6 + d[i + 2] * .1, x = p % W, r = p / W | 0; Y.push(y); s += y; if (y >= BURN) burn++; if (x >= x0 && x < x1 && r >= y0 && r < y1) { mid += y; nm++; } }
  Y.sort((a, b) => a - b); const n = Y.length, m = Math.max(1, Math.round(n * .1)), top = Y.slice(-m).reduce((a, b) => a + b, 0) / m, L = { mean: Math.round(s / n), burn: +(burn / n).toFixed(3), mid: Math.round(mid / Math.max(1, nm)), top: Math.round(top) };
  const back = L.burn >= .05 && L.mid < 110 && L.top - L.mid > 110, dark = !back && L.mean < DARK; L.k = back ? 'back' : dark ? 'dark' : L.burn >= .12 ? 'burnt' : ''; return L;
}
