// هل السلاح في القوايم تقيل على الموبايل ده؟ level: 0 كل حاجة، 1 نص الفريمات، 2 ومن غير انعكاس. من غير three، فبيتفحص في Node (tests/stats.mjs).
//   step(now, busy, drew)  كل فريم. busy: لسه بيحمّل أو بيتنقل. drew: الفريم اللي فات اترسم. بيرجّع false لو الفريم ده للقياس (مايترسمش)
// فريم متأخر لوحده مش دليل: شاشة على توفير الطاقة بتمشي 30 ثابتة. فلما يشك بيسيب 6 فريمات من غير رسم: لو سرّعت يبقى الرسم هو التقيل، ولو فضلت زي ما هي يبقى دي سرعة الشاشة.
const LATE = 23, N = 40, PROBE = 6, SETTLE = 900, mid = a => [...a].sort((x, y) => x - y)[a.length >> 1];
export class Pace {
  level = 0; cap = 0; seen = 0; calmAt = 0; gaps = []; probe = null; was = 0; again = 0; wait = 6000;
  step(now, busy, drew) {
    const gap = now - this.seen; this.seen = now; if (busy || gap > 200) { this.gaps = []; this.probe = null; this.calmAt = now; return true; }
    if (now - this.calmAt < SETTLE) return true;
    if (this.probe) {
      this.probe.push(gap); if (this.probe.length < PROBE) return false; const free = mid(this.probe.slice(2)); this.probe = null; this.gaps = [];
      if (free < this.was * .75) { this.level++; this.again = now + this.wait; this.wait = Math.min(60000, this.wait * 2); } else this.cap = free; return true;
    }
    if (!drew) return true; this.gaps.push(gap); if (this.gaps.length < N) return true;
    const m = mid(this.gaps); if (m < this.cap * .75) this.cap = 0; const bar = Math.max(LATE, this.cap * 1.4), late = this.gaps.filter(g => g > bar).length; this.gaps = [];
    if (late > N * .45) { if (this.level < 2) { this.was = m; this.probe = []; return false; } }
    else if (this.level && late < 4 && now > this.again) { this.level--; this.again = now + 3000; }   // بقى خفيف: يجرّب يرجّع اللي شاله، ولو تقل تاني بيستنى ضعف المدة
    return true;
  }
}
