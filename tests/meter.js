// عدّاد الوميض من البكسلات (WCAG 2.3.1)، مشترك بين tests/fx.mjs وtests/cine.mjs. بيشتغل جوه الصفحة: meter(gl) بعد ما مقاس الـcanvas يثبت.
// الشاشة خلايا 19px. الطلوع أو النزول بيتحسب لو الإضاءة النسبية اتغيّرت .1 والأغمق تحت .8. الوميضة = عكسين ورا بعض على ربع الشاشة أو أكتر. الأحمر المشبّع لوحده
export function meter(g) {
  const w = g.drawingBufferWidth, h = g.drawingBufferHeight, d = new Uint8Array(w * h * 4), C = 19, nx = Math.floor(w / C), ny = Math.floor(h / C), cells = nx * ny, lin = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }), L = new Float32Array(cells), D = new Float32Array(cells), sat = new Uint8Array(cells);
  const grab = bg => { g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, d); for (let c = 0; c < cells; c++) { const x0 = c % nx * C, y0 = (c / nx | 0) * C; let R = 0, G = 0, B = 0; for (let y = 1; y < C; y += 4) for (let x = 1; x < C; x += 4) { const i = ((y0 + y) * w + x0 + x) * 4, a = (255 - d[i + 3]) * bg; R += lin[Math.min(255, d[i] + a | 0)]; G += lin[Math.min(255, d[i + 1] + a | 0)]; B += lin[Math.min(255, d[i + 2] + a | 0)]; } R /= 25; G /= 25; B /= 25; L[c] = .2126 * R + .7152 * G + .0722 * B; D[c] = Math.max(0, R - G - B); sat[c] = R > .02 && R / (R + G + B) >= .8 ? 1 : 0; } };
  // وميضة الخلية: تغيّر ووراه عكسه في أقل من ثانية. وميضة الشاشة: ربع الخلايا وميضتهم بدأت في نفس الـ100ms (البداية = آخر فريم قبل التغيّر، فالبهتان البطيء وميضة واحدة). شرر بيتنقل من مكان لمكان مش وميضة
  class Meter {
    constructor(step, red) { const f = () => new Float32Array(cells); this.step = step; this.red = red; this.lo = f(); this.hi = f(); this.tl = f(); this.th = f(); this.dir = new Int8Array(cells); this.s = new Uint8Array(cells); this.log = Array.from({ length: cells }, () => []); this.i = 0; }
    add(v) {
      const { lo, hi, tl, th, dir, s, step, red, i } = this, near = step * .1; // حبيبات الفيلم بتهزّ الرقم شعرة: البداية = آخر فريم قريب من القاع أو القمة، مش أول مرة لمسهم
      for (let c = 0; c < cells; c++) {
        const x = v[c]; if (red) s[c] |= sat[c]; if (!i) { lo[c] = hi[c] = x; continue; } let go = -1;
        if (dir[c] <= 0) if (x <= lo[c] + near) { if (x < lo[c]) lo[c] = x; tl[c] = i; } else if (x - lo[c] >= step && (red ? s[c] : lo[c] < .8)) go = 1;
        if (go < 0 && dir[c] >= 0) if (x >= hi[c] - near) { if (x > hi[c]) hi[c] = x; th[c] = i; } else if (hi[c] - x >= step && (red ? s[c] : x < .8)) go = 0;
        if (go < 0) continue; this.log[c].push((go ? tl[c] : th[c]) * 2 + go); dir[c] = go ? 1 : -1; lo[c] = hi[c] = x; tl[c] = th[c] = i; s[c] = red ? sat[c] : 0;
      }
      this.i++; }
    // أكتر عدد وميضات في أي ثانية: ربع الخلايا كل واحدة لوحدها، أو على مستوى الشاشة. الوميضة زوج، فلازم تبان من ناحية الطلوع ومن ناحية النزول (min):
    // نور واحد بيبهت في أماكن بعد أماكن نزولات كتير بس طلوع واحد. وأكبر مساحة ومضت مع بعض
    read() { let area = 0, one = 0; const ways = []; const most = a => { let m = 0; for (let i = 0, j = 0; i < a.length; i++) { while (a[i] - a[j] >= 60) j++; m = Math.max(m, i - j + 1); } return m; };
      for (const way of [0, 1]) { const at = Array.from({ length: this.i }, () => []), each = this.log.map((l, c) => { const t = []; for (let j = 0; j + 1 < l.length; j++) if ((l[j] & 1) === way && (l[j + 1] >> 1) - (l[j] >> 1) < 60) { t.push(l[j] >> 1); at[l[j] >> 1].push(c); } return most(t); }).sort((a, b) => b - a), ev = []; let last = -9; for (let i = 0; i < at.length; i++) { const s = new Set(); for (let j = Math.max(0, i - 5, last + 6); j <= i; j++) for (const c of at[j]) s.add(c); area = Math.max(area, s.size / cells); if (s.size >= cells / 4) { ev.push(i); last = i; } } one = Math.max(one, each[Math.ceil(cells / 4) - 1]); ways.push(most(ev)); } return [Math.max(one, Math.min(...ways)), area]; }
  }
  return { grab, Meter, L, D };
}
