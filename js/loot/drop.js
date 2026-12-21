// الإنزال عند اللاعب (PLAY_PLAN 5.1): اتجاه الصندوق، عدّاد الخطوات اللي فاضلة، والفتح ثانيتين واتقطاعه. منطق بس، من غير رسم ولا DOM.
// المؤثرات (عمود الضوء والصندوق والفتح) والواجهة (السهم والخطوات وشريط الفتح وسطر الأحداث) بيسمعوا الأحداث دي ويرسموا:
//   loot.on('drop',  { id, hd, steps, tier, first })   صندوق نزل. first: أول واحد في الماتش، فالواجهة تقول «بص حواليك»
//   loot.on('step',  { id, left, walked, ok, off })     خطوة اتعدّت (ok) أو اتمشت بعيد عن الاتجاه (ok:false). off: الفرق بالدرجات أو null من غير بوصلة
//   loot.on('here',  { id })                            وصل: يثبّت العلامة على الصندوق عشان يفتحه
//   loot.on('run',   { on })                            بيجري: العدّاد واقف لحد ما يمشي عادي
//   loot.on('open',  { id, by, on, mine, ms, why })     حد بدأ يفتح أو وقف. why لما on:false: stop, hit, shot, away, taken, gone (اتاخد أو صندوق جديد نزل), far, fast
//   loot.on('taken', { id, by, what, mine, ms })        اتاخد. ms مدة القوة المؤقتة (double, scout, mask) أو 0
// الحالة كل فريم: loot.view() → { id, hd, tier, steps, left, walked, state:'walk'|'here'|'open'|'taken', open:0..1, run, dir } أو null
// اللي بيوصّل (main.js): loot.hear(m) لكل رسالة من الغرفة، loot.listen() بعد إذن الحركة، loot.hold(true/false) لما العلامة تثبت على الصندوق أو تسيبه، loot.view() كل فريم
// الاتجاه والخطوات تقريبيين: جوه البيت البوصلة بتغلط جنب الحديد. من غير بوصلة الخطوة بتتعد في أي اتجاه (dir:null) والواجهة تقول كده.
import { DROPS, POWERS, BOXES } from '../gear.js';
import { Steps } from './steps.js';

const turn = (a, b) => ((a - b) % 360 + 540) % 360 - 180;   // زي heading.js، من غير three
export const WHY = ['stop', 'hit', 'shot', 'away', 'taken', 'gone', 'far', 'fast'];

export class Loot {
  // send(m): room.send. me(): معرّفي. heading(): { ok, deg } من Compass. clock(): مللي (performance.now)
  constructor({ send, me, heading, clock = () => performance.now() }) { Object.assign(this, { send, me, heading, clock, fns: {}, steps: new Steps(), d: null, first: true, running: false }); }
  on(name, fn) { (this.fns[name] ||= []).push(fn); return this; }
  emit(name, e) { for (const f of this.fns[name] || []) try { f(e); } catch (x) { console.error(x); } }
  reset() { this.d = null; this.first = true; this.running = false; }
  // رسالة من الغرفة (بعد فك النبضة)
  hear(m) {
    const me = this.me(), d = this.d;
    if (m.t === 'start' || m.t === 'end' || m.t === 'lost') return this.reset();
    if (m.t === 'drop') {
      if (d && d.id === m.id) { d.steps = m.steps; if (d.state === 'open' || d.state === 'here' || d.state === 'walk') { d.state = d.walked >= d.steps ? 'here' : 'walk'; d.holding = false; } return; }   // نفس الصندوق بعد الرجوع: الخطوات محفوظة، والفتح اتقطع وهو بعيد
      const tier = typeof m.tier === 'string' && Object.hasOwn(BOXES, m.tier) ? m.tier : 'common';   // جاية من الشبكة: أي حاجة تانية = عادي
      this.d = { id: m.id, hd: m.hd, tier, steps: m.steps, walked: 0, state: 'walk', at: 0, ms: 0, holding: false };
      this.emit('drop', { id: m.id, hd: m.hd, steps: m.steps, tier, first: this.first }); this.first = false; return;
    }
    if (!d || m.id !== d.id) { if (m.t === 'hp' && m.id === me && !m.heal && d?.state === 'open') this.cut('hit'); return; }
    if (m.t === 'open') {
      const mine = m.by === me; this.emit('open', { id: m.id, by: m.by, on: m.on, mine, ms: m.ms || 0, why: m.on ? null : WHY.includes(m.why) ? m.why : 'stop' });
      if (!mine) return; if (m.on) { d.state = 'open'; d.at = this.clock(); d.ms = m.ms || DROPS.open; } else if (d.state !== 'taken') { d.state = d.walked >= d.steps ? 'here' : 'walk'; d.holding = false; d.wait = this.clock() + 1000; }   // مرفوض أو اتقطع: ثانية قبل المحاولة الجاية
    }
    if (m.t === 'taken') { if (d.state === 'taken') return; d.state = 'taken';   // نفس الصندوق وصل مرتين (رجوع أو sync): الهدية مرة واحدة
      d.holding = false; this.emit('taken', { id: m.id, by: m.by, what: m.what, mine: m.by === me, ms: POWERS[m.what]?.ms || 0 }); }
  }
  // قراية واحدة من الحساس. بيرجع الخطوات اللي اتعدّت للصندوق
  motion(t, a, r) {
    if (!a) return 0; const n = this.steps.push(t, a.x, a.y, a.z, r), run = this.steps.state === 'run';
    if (run !== this.running) { this.running = run; this.emit('run', { on: run }); }
    const d = this.d; if (!n || !d || d.state !== 'walk') return 0;
    const h = this.heading?.(), off = h?.ok ? Math.abs(turn(h.deg, d.hd)) : null, ok = off === null || off <= DROPS.cone; let got = 0;
    for (let i = 0; i < n && d.walked < d.steps; i++) if (ok) { d.walked++; got++; }
    this.emit('step', { id: d.id, left: d.steps - d.walked, walked: d.walked, ok, off: off === null ? null : Math.round(off) });
    if (d.walked >= d.steps) { d.state = 'here'; this.emit('here', { id: d.id }); }
    return got;
  }
  // العلامة ثبتت على الصندوق (on) أو سابته. الفتح بيبدأ لما الحَكَم يرد
  hold(on) {
    const d = this.d; if (!d || d.state === 'taken' || on === d.holding) return; if (on && d.state !== 'here') return;
    if (on && this.clock() < (d.wait || 0)) return; d.holding = on; this.send({ t: 'open', id: d.id, steps: d.walked, on });
  }
  // الفتح اتقطع من عندي (اتضربت قبل ما الحَكَم يرد). الحَكَم بيقطعه هو كمان
  cut(why) { const d = this.d; if (!d || d.state !== 'open') return; d.state = 'here'; d.holding = false; d.wait = this.clock() + 1000; this.emit('open', { id: d.id, by: this.me(), on: false, mine: true, ms: 0, why }); }
  // العلامة على الصندوق؟ اتجاه موبايلي في حدود aim من اتجاه الصندوق. من غير بوصلة: لأ (الواجهة تدّي زرار بدالها)
  facing() { const d = this.d, h = this.heading?.(); return !!(d && h?.ok && Math.abs(turn(h.deg, d.hd)) <= DROPS.aim); }
  view() {
    const d = this.d; if (!d) return null; const h = this.heading?.();
    return { id: d.id, hd: d.hd, tier: d.tier, steps: d.steps, left: d.steps - d.walked, walked: d.walked, state: d.state, run: this.running, dir: h?.ok ? Math.round(turn(d.hd, h.deg)) : null,
      open: d.state === 'open' ? Math.min(1, (this.clock() - d.at) / d.ms) : d.state === 'taken' ? 1 : 0 };
  }
  // المتصفح: قرايات الحركة. إذن iPhone نفسه بييجي من askMotion() جوه اللمسة
  listen() { if (this.l || typeof addEventListener !== 'function') return; this.l = e => this.motion(e.timeStamp, e.accelerationIncludingGravity, e.rotationRate); addEventListener('devicemotion', this.l); }
  stop() { if (this.l) removeEventListener('devicemotion', this.l); this.l = null; }
}
// لازم تتنده من جوه اللمسة قبل أي await (شرط Safari). على iPhone إذن الحركة والاتجاه واحد، بس الطلب لكل نوع لوحده
export async function askMotion() { const D = globalThis.DeviceMotionEvent; if (!D) return false; try { return !D.requestPermission || await D.requestPermission() === 'granted'; } catch { return false; } }
