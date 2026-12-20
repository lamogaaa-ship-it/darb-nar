// إضاءة المكان من الكاميرا: صورة 16×9 مرة كل ثلثين ثانية، فمفيش قراية بكسلات كل فريم. level حوالين 1، وtint لون خفيف.
import { Color } from 'three';
export class RoomLight {
  constructor(video) { this.v = video; this.level = 1; this.tint = new Color(1, 1, 1); this.goal = [1, 1, 1, 1]; this.at = 0; this.c = document.createElement('canvas'); this.c.width = 16; this.c.height = 9; this.x = this.c.getContext('2d', { willReadFrequently: true }); }
  step(now, dt) {
    const v = this.v; if (now - this.at > 660 && v?.readyState > 1 && v.videoWidth && !v.paused) {
      this.at = now; try {
        this.x.drawImage(v, 0, 0, 16, 9); const d = this.x.getImageData(0, 0, 16, 9).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += (d[i + k] / 255) ** 2.2; const n = d.length / 4, [r, g, b] = s.map(x => x / n + .002), y = .3 * r + .6 * g + .1 * b;
        // أوضة عادية حوالي .18. الجذر عشان الفرق يبان من غير ما السلاح يختفي في الضلمة
        this.goal = [Math.max(.38, Math.min(1.35, Math.sqrt(y / .2))), ...[r, g, b].map(c => Math.max(.75, Math.min(1.25, 1 + (c / y - 1) * .35)))];
      } catch { }
    }
    const m = 1 - Math.exp(-3 * dt), [l, r, g, b] = this.goal, t = this.tint; this.level += (l - this.level) * m; t.r += (r - t.r) * m; t.g += (g - t.g) * m; t.b += (b - t.b) * m; return this;
  }
  reset() { this.goal = [1, 1, 1, 1]; }
}
