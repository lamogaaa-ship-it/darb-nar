// القصّات الكسولة (خ3): الكشف العادي مالقاش حد تحت العلامة لحظة الضغط؟ ناخد من نفس اللحظة قصّة صغيرة حوالين العلامة (كأن الشخص على 12 متر)،
// ولو لسه مفيش حد قصّة أوسع (3 متر)، ونعيد الحكم على نفس الطلقة بنفس التشتيت.
// الملف ده بيتحمّل لما EYE2.cue يبقى true بس. القصّات بتعدّي على نفس الـworker بالدور، ومحسوبة من ميزانية وقت فالكشف العادي مايقعش.
import { CW, focalOf, within } from '../lens.js';
import { score, decide } from '../look.js';
import { EYE2 } from './flags.js';

export const CUE = {
  at: [12, 3], fit: 1.25,            // مسافة كل قصّة بالمتر، وطول الشخص فيها
  close: -1, min: 2.5, gap: .8, own: 2, teams: false, // هوية اللي القصّة بس لقته: أشد من RULE. own: أقل درجة للقصّة نفسها لو كان متتبّع. close: أقل شبه بالخصم في مكان خاص لاتنين، للي القصّة بس لقته (القصّة الضيقة بتتخيّل ناس). teams: ينفع يتحسب في الفرق من غير تتبّع؟
  keep: 700, fresh: 400, join: 160,  // مللي: ذاكرة التتبّع، وعمر نتيجة القصّة، والطلقة اللي بتلحق قصّة شغالة
  share: .06, burst: 2, stuck: 900,   // جزء من الوقت للقصّات، ورصيد البداية (عدد قصّات)، وأقصى انتظار للطلقة
  retry: 10000, retryMax: 60000,      // بعد رميتين worker ورا بعض: 0.8 لمدة retry، وبعدها محاولة (طلقة أو تسخين). فشلت = الضعف لحد retryMax، نجحت = رجوع
};
// قصّة مربعة على نص الكادر (العلامة دايمًا في النص) تكفّي شخص على بُعد d
export const cut = (d, vw, vh) => { const s = Math.min(vw, vh, focalOf(vw, vh) * CUE.fit / d); return { sx: (vw - s) / 2, sy: (vh - s) / 2, w: s, h: s, k: s / CW, H: CW, vw, vh }; };
// مكان الشخص ومقاسه ببكسل الكادر
export const place = o => ({ x: o.m.sx + (o.sh.x + o.hip.x) / 2 * o.m.k, y: o.m.sy + (o.sh.y + o.hip.y) / 2 * o.m.k, size: o.torso * o.m.k });
export const twin = (a, b) => { const r = a.size / b.size; return r > .5 && r < 2 && Math.hypot(a.x - b.x, a.y - b.y) < Math.max(a.size, b.size) * .5; };
const now = () => performance.now();
// حكم الطلقة بيروح لـmain: لو رمى ماياخدش معاه باقي الطلقات اللي على نفس القصّة/الماسك، ولا يتحسب رمية worker (aud-eye 3)
export const safe = (f, h) => { try { f(h); } catch (e) { (globalThis.reportError || console.warn)(e); } };

export class Cue {
  constructor(det, rule = CUE) { this.det = det; this.rule = rule; this.past = []; this.jobs = []; this.tank = null; this.t = 0; this.ms = 0; this.bad = 0; this.stat = { shots: 0, jobs: 0, crops: 0, full: 0, reuse: 0, late: [] }; }

  // بعد كل كشف عادي: نفتكر مين كان فين لمدة قصيرة
  seen() { const d = this.det; this.past = [...this.past.filter(t => t.at > d.at - CUE.keep && t.at < d.at), ...d.tracks.map(t => ({ x: t.x, y: t.y, size: t.size, at: t.at, sum: t.sum, w: t.w, id: this.idOf(t.o), ...EYE2.drop && { o: t.o } }))]; }
  idOf(o) { const v = this.det.identify(o); return (v.who || v.ally)?.id ?? null; }
  // العلامة اتحركت قد إيه (بكسل الكادر) من وقت t لحد دلوقتي
  off(t) { const m = this.det.map, f = focalOf(m.vw, m.vh), d = this.det.drift?.(t); return d && d.z < -.5 ? { x: f * d.x / -d.z, y: -f * d.y / -d.z } : { x: 0, y: 0 }; }
  // اللي الكشف العادي عارفه لحظة الضغط، بمكانه في كادر اللحظة دي
  snap() {
    const d = this.det, b = this.off(d.at), move = (p, o) => ({ ...p, x: p.x - o.x, y: p.y - o.y });
    return { on: d.people.map(o => ({ ...move(place(o), b), id: this.idOf(o) })), lost: this.past.filter(t => t.at < d.at && d.at - t.at < CUE.keep).sort((a, b) => b.at - a.at).map(t => move(t, this.off(t.at))) };
  }

  // الحكم على طلقة واحدة. people: اللي القصّات لقتهم. o: إزاحة العلامة عن نص القصّة (بكسل الكادر)
  judge(people, snap, w, spread, o = { x: 0, y: 0 }) {
    const d = this.det; let best = null; const mine = [];
    for (const q of people) {
      if (d.close() && d.odd(q)) continue;
      const p = place(q), here = { ...p, x: p.x - o.x, y: p.y - o.y }; if (snap.on.some(t => twin(t, here)) || mine.some(t => twin(t, here))) continue; mine.push(here); // الكشف العادي شايفه: حكمه هو اللي ماشي
      const x = (q.m.vw / 2 + o.x - q.m.sx) / q.m.k, y = (q.m.vh / 2 + o.y - q.m.sy) / q.m.k; if (d.zoneAt(q, x, y, q.torso * .03) && (!best || q.dist < best.q.dist)) best = { q, here, x, y };
    }
    if (!best) return null; const h = d.pellets(best.q, best.x, best.y, focalOf(best.q.m.vw, best.q.m.vh) / best.q.m.k, w, spread); if (!h) return { miss: true };
    const v = this.who(best.q, best.here, snap); return { who: v.who, ally: v.ally, status: v.status, zone: h.zone, hits: h.hits, dist: best.q.dist, cue: true, ...d.hitAt(h, best.q.m.k), ...v.lock && { lock: v.lock } };
  }
  // مين ده؟ اللي كان متتبّع من لحظة ومعروف: نفس قاعدة الكشف العادي على متوسط درجاته. غير كده: أشد قاعدة.
  // واللاعب اللي الكشف العادي شايفه دلوقتي في مكان تاني ماينفعش يكون هنا كمان.
  who(o, here, snap) {
    const d = this.det, all = d.known(), t = snap.lost.find(t => twin(t, here)), old = t?.id != null ? t : null;
    const S = all.map(r => { const s = score(o.sig, r.sig), q = old?.sum[r.id]; return { id: r.id, self: r.self, s: q?.sig === r.sig ? q.s + (s - q.s) / (old.w + 1) : s }; }), room = d.close();
    // مكان خاص: نفس سؤال «أنهي لاعب». اتنين بس: أي حد. أكتر من كده: اللي باين في مكان تاني مايبقاش هنا، وفي الفرق من غير تتبّع مفيش ضرر
    if (room) { const v = d.which(o, S, room); if (!v.who) return v; if (d.roster.length + room.down.length < 2) return !old && (S.find(q => q.id === v.id)?.s ?? 0) < this.rule.close ? { ...v, who: undefined, status: 'unsure' } : v; return snap.on.some(q => q.id === v.id) || (!old && !this.rule.teams && d.roster.some(r => r.ally)) ? { ...v, who: undefined, status: 'unsure' } : v; }
    const v = decide(S, old ? undefined : this.rule);
    if (v.status !== 'enemy') return v; if (old && score(o.sig, all.find(r => r.id === v.id).sig) < this.rule.own) return { ...v, status: 'unsure' }; if (snap.on.some(q => q.id === v.id)) return { ...v, status: 'stranger' };
    const r = d.roster.find(r => r.id === v.id); if (r?.ally) return { ...v, status: 'ally', ally: r };
    if (!old && !this.rule.teams && d.roster.some(r => r.ally)) return { ...v, status: 'unsure' }; return { ...v, who: r };
  }

  // الطلقة اللي الكشف العادي مالقاش ليها حد. true = استنى النتيجة في done(نتيجة أو null)، وfalse = مفيش قصّة والحكم العادي ماشي
  // العين دي واقعة دلوقتي؟ (رميتين ورا بعض، ولسه مافاتش وقت المحاولة الجاية)
  sick(t = now()) { return this.bad > 1 && t - (this.badAt ?? -1e9) < Math.min(CUE.retryMax, CUE.retry * 2 ** (this.bad - 2)); }
  fire(w, spread, done) {
    const d = this.det, t = now(); if (!d.w || !d.map || this.sick(t) || t - d.at > CUE.fresh || d.look()) return false; this.stat.shots++;
    const shot = { w, spread, snap: this.snap(), t, done: h => { this.stat.late.push(now() - t); if (this.stat.late.length > 200) this.stat.late.shift(); safe(done, h?.miss ? null : h); } };
    this.jobs = this.jobs.filter(j => !j.end || t - j.at < CUE.fresh);
    for (const j of [...this.jobs].reverse()) if (j.end) { const h = this.judge(j.people, shot.snap, w, spread, this.off(j.at)); if (h) { this.stat.reuse++; shot.done(h); return true; } }
    const live = this.jobs.find(j => !j.end && t - j.at < CUE.join); if (live) { live.shots.push({ ...shot, o: this.off(live.at) }); return true; }
    if (!this.pay(t)) { this.stat.full++; return false; }
    const v = d.v, maps = CUE.at.map(z => cut(z, v.videoWidth, v.videoHeight)), grab = m => createImageBitmap(v, m.sx, m.sy, m.w, m.h, { resizeWidth: CW, resizeHeight: CW }).catch(() => createImageBitmap(v, m.sx, m.sy, m.w, m.h)), pics = maps.map(grab); for (const p of pics) p.catch(() => { });
    this.stat.jobs++; this.jobs.push({ at: t, maps, pics, people: [], end: false, shots: [{ ...shot, o: { x: 0, y: 0 } }] }); this.pump(); return true;
  }
  // الميزانية: share من الوقت، ورصيد صغير للطلقة الفردية. قصّة جديدة بس لما الرصيد موجب
  pay(t) { const full = this.rule.burst * (this.ms || this.det.ms); this.tank = this.tank === null ? full : Math.min(full, this.tank + (t - this.t) * this.rule.share); this.t = t; return this.tank > 0; }
  // بعد كل كشف عادي (أو فورًا لو الـworker فاضي)
  async pump() {
    const d = this.det, j = this.jobs.find(j => !j.end); if (!j || d.busy || d.checking) return; d.busy = true;
    try {
      for (let i = 0; i < j.maps.length && j.shots.length && now() - j.at < CUE.stuck; i++) {
        const bmp = await within(j.pics[i]).catch(() => null); if (!bmp) break; // الفيديو مش جاهز (راجع من الخلفية): مش غلطة worker
        const t = now(), res = await d.ask({ t: 'run', bmp, map: j.maps[i] }, [bmp], 4000, 'cue stuck'), ms = now() - t; j.pics[i] = null;
        this.ms = this.ms ? this.ms * .8 + ms * .2 : ms; this.tank -= ms; this.stat.crops++; j.people.push(...res.people);
        j.shots = j.shots.filter(s => { const h = this.judge(j.people, s.snap, s.w, s.spread, s.o); if (h) s.done(h); return !h; });
      }
      this.bad = 0;   // رميات ورا بعض بس (aud-eye 1)
    } catch (e) { console.warn(e); this.bad++; this.badAt = now(); setTimeout(() => d.check()); } // الـworker علّق: نفس كشف السلامة بتاع الكشف العادي
    d.busy = false; j.end = true; for (const p of j.pics) p?.then(b => b.close(), () => { }); for (const s of j.shots.splice(0)) s.done(null);
  }
}
