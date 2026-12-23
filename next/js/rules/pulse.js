// النبضة المجمّعة: كل الرسايل اللي رايحة لنفس الوصلة بتتلم وتطلع مع بعض، بدل رسالة لكل حدث. من غير DOM ولا شبكة.
// أول حدث بعد هدوء بيطلع على طول، واللي وراه بيستنى لحد gap. hot (ضربة تخصه هو، أو قتلة) بيستنى نص المدة بس.
export const PULSE = 100, HOT = 50;   // مللي بين نبضتين لنفس اللاعب
export const IDLE = 1000;             // ساكت ثانية: نبضة فاضية، عشان الناحية التانية تعرف إن الوصلة عايشة
export const FULL_PIPE = 32768;       // بايت مستنية في الوصلة: النت عنده بطيء، فالاتجاهات بتتشال من النبضة والأحداث بس اللي بتعدّي
export class Box {
  // out: الإرسال الفعلي. state(now): حالة بتركب مع النبضة (آخر قيمة بس)، أو null. clock: ساعة الغرفة (net.js tm): نفس الساعة اللي beat(now) بيتنده بيها، وإلا قفزة ساعة الجهاز تفتح معدّل النبضات
  constructor(out, state = () => null, gap = PULSE, hot = HOT, wrap = 'pulse', clock = () => Date.now()) { Object.assign(this, { out, state, gap, hot, wrap, clock, q: [], at: -Infinity, due: Infinity, timer: 0 }); }
  push(m, hot = false) {
    this.q.push(m); const now = this.clock(); if (now < this.at) this.at = -Infinity;      // الساعة رجعت لورا
    const due = Math.max(now, this.at + (hot ? this.hot : this.gap)); if (due >= this.due) return;
    this.due = due; clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), due - now);
  }
  // بتتنده كل gap من مؤقّت واحد للغرفة كلها
  beat(now = this.clock()) { if (now < this.at) this.at = -Infinity; if (now - this.at >= this.gap * .6) this.flush(now, now - this.at >= IDLE); }
  flush(now = this.clock(), idle = false) {
    clearTimeout(this.timer); this.due = Infinity; const s = this.state(now); if (Array.isArray(s)) this.q.push(...s); else if (s) this.q.push(s); if (!this.q.length && !idle) return;   // state: حالة واحدة أو قايمة (PROTO 7: الاتجاه وشايف مين)
    const q = this.q; this.q = []; this.at = now; this.out(q.length === 1 ? q[0] : { t: this.wrap, m: q });
  }
  stop() { clearTimeout(this.timer); this.due = Infinity; this.q = []; }
}
// بتفك النبضة لرسايلها بالترتيب. رسالة لوحدها بترجع زي ما هي، ونبضة جوه نبضة بتتتجاهل
export const unpack = (m, wrap = 'pulse', max = 400) => m?.t !== wrap ? [m] : Array.isArray(m.m) ? m.m.slice(0, max).filter(x => x && typeof x === 'object' && x.t !== wrap) : [];
