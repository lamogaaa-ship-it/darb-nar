// تقرير الضرب آخر الماتش (EYE_PLAN 6، والعقد 2). عدّاد على الطلقة بس: مفيش شغل كل فريم، ومفيش صور ولا قصّات ولا بصمات، ومفيش حاجة بتطلع على الشبكة.
//   report.add(h, why, w, at)   بعد حكم كل طلقة في الماتش. h: نتيجة eye.shoot أو القصّة (أو null)، why: سبب إنها ماتحسبتش ('near' = قريبة، null = اتحسبت)
//                               w: رقم السلاح، at: وقت الضغط (performance.now). الاتنين للمسجّل بس
//   report.summary()            { shots, hits, head, body, limb, phone, near, why:{...}, other:{...}, lock:{...}, text:[...] }
//   report.judge(st)            مع end: st بتاعي من الحَكَم. بيضيف ref:{hits,shots,deny} وسطر «الحَكَم قبل X من Y» وتحته «رفض: ...» (عرض بس). st باظ = مفيش ref
//   report.clear()              أول الماتش وآخره. clear(t0) وadd(..., seen): main.js بيعيد بيهم الطلقات اللي اتضربت قبل ما الملف ده يتحمّل (early) بوقتها الحقيقي
//   report.button(el)           ?debug بس: زرار «نزّل الأرقام» جوه el، بينزّل كل طلقة JSON على الموبايل نفسه (EYE_PLAN 7.5)
// why فيها مفاتيح WHY اللي في js/ui/shotreport.js بس. أي سبب تاني بيتعدّ في other ومابيترسمش، لحد ما الواجهة يبقى ليها كلام ليه.
import { judged } from '../rules/extras.js';
import { WHERE } from './where.js';   // المكان وعدد الخصوم وقت كل طلقة (detect.js بيحدّثه)، للتقرير بس
// أسباب رفض الحَكَم (DENY في js/rules/extras.js) بالكلام اللي بيطلع في سطر «رفض:»
export const DENIED = { down: 'واقع', safe: 'محمي', fast: 'سريع', smoke: 'دخان', away: 'النت قاطع', gun: 'سلاح تاني', shape: 'مسافة أو شكل', lock: 'القفل', mate: 'زميل', dead: 'إنت واقع', who: 'مش موجود', off: 'برّه الماتش', flood: 'رسايل كتير' };
export const denyLine = d => { const L = Object.entries(d || {}).filter(([k, v]) => DENIED[k] && v > 0).sort((a, b) => b[1] - a[1]); return L.length ? 'رفض: ' + L.map(([k, v]) => `${DENIED[k]} ${v}`).join('، ') : ''; };
export const KNOWN = ['none', 'lost', 'far', 'dark', 'ally', 'stranger', 'mirror', 'unsure', 'blind', 'smoke', 'away', 'unscanned', 'down', 'ghost', 'safe'];
const ZONES = ['head', 'body', 'limb'], CAP = 4000;   // المسجّل: آخر 4000 طلقة بالكتير (حوالي 500KB)
const DEBUG = (() => { try { return new URLSearchParams(globalThis.location?.search || '').has('debug'); } catch { return false; } })();
const now = () => (globalThis.performance || Date).now();
const bump = (o, k) => { o[k] = (o[k] || 0) + 1; };

export class Report {
  constructor({ debug = DEBUG } = {}) { this.debug = debug; this.clear(); }
  clear(t0 = now()) { this.s = { shots: 0, hits: 0, head: 0, body: 0, limb: 0, phone: 0, near: 0, why: {}, other: {}, lock: {}, ref: null, where: null }; this.log = this.debug ? [] : null; this.t0 = t0; }
  add(h, why, w, at, seen) {
    const s = this.s, ok = !why && !!h?.who; s.shots++;
    if (WHERE.place) { const w = { place: WHERE.place, pick: WHERE.pick !== WHERE.place ? WHERE.pick : null, foes: WHERE.foes }, o = s.where; s.where = { ...w, moved: !!o && (o.moved || o.place !== w.place || o.pick !== w.pick || o.foes !== w.foes) }; }   // آخر حالة، وmoved لو اتغيّرت في الماتش
    if (ok) { s.hits++; if (ZONES.includes(h.zone)) s[h.zone]++; if (h.part === 'phone') s.phone++; if (h.lock) bump(s.lock, h.lock); }
    else if (why === 'near') s.near++;
    else { const k = why || 'none'; bump(KNOWN.includes(k) ? s.why : s.other, k); }
    if (this.log && this.log.length >= CAP) this.log.shift();   // آخر CAP طلقة: القديمة بتقع
    if (this.log) this.log.push({
      t: Math.round((at ?? now()) - this.t0), w: w ?? null, ok: +ok, why: ok ? null : why || 'none', zone: h?.zone ?? null, part: h?.part ?? null, n: h?.hits ?? 0,
      dist: typeof h?.dist === 'number' ? +h.dist.toFixed(1) : null, status: h?.status ?? null, lock: h?.lock ?? null, cue: h?.cue ? 1 : 0, late: at == null ? null : Math.round((seen ?? now()) - at),
    });
  }
  // ref.hits: اللي الحَكَم قبله ومايعدّيش طلقاتي هنا. ref.shots: الطلقات اللي وصلت الحَكَم (shot بتشيل المؤجّل في n)، والفرق عن طلقاتي = اللي لسه في السكة لما الماتش خلص. المقارنة بطلقاتي هنا
  judge(st) { this.s.ref = judged(st, this.s.shots); return this.s.ref; }
  summary() {
    const s = this.s, pc = s.shots ? Math.round(s.hits / s.shots * 100) : 0, text = [];
    if (!s.shots) text.push('ماضربتش ولا طلقة');
    else {
      text.push(`ضربت ${s.shots} طلقة، اتحسب منهم ${s.hits} (${pc}%)`);
      if (s.hits) text.push(`راس ${s.head}، جسم ${s.body}، أطراف ${s.limb}${s.phone ? `، ومنهم ${s.phone} على الموبايل` : ''}`);
      if (s.ref) { text.push(`الحَكَم قبل ${s.ref.hits} من ${s.shots}`); const d = denyLine(s.ref.deny); if (d) text.push(d); }
      if (s.near) text.push(`قريبة من الخصم: ${s.near}`);
    }
    return { ...s, where: s.where && { ...s.where }, why: { ...s.why }, other: { ...s.other }, lock: { ...s.lock }, ref: s.ref && { ...s.ref, deny: { ...s.ref.deny } }, text };
  }
  // نسخة ثابتة من الأرقام وقت الزرار ما اتعمل: الماتش اللي بعده بيبدأ من الصفر ومايغيّرهاش
  dump(extra = {}) { return { kind: 'darb-nar-shots', v: 1, ...extra, summary: this.summary(), shots: this.log ? this.log.slice() : [] }; }
  button(el, extra) {
    if (!this.debug || !el || typeof document === 'undefined') return null;
    const data = JSON.stringify(this.dump({ at: new Date().toISOString(), ...extra })), b = document.createElement('button'); b.type = 'button'; b.className = 'glass'; b.id = 'repsave'; b.textContent = 'نزّل الأرقام';
    // جوه التطبيق (WKWebView وAndroid WebView) a.download على blob مابيشتغلش: لو المتصفح بيشارك ملفات، «مشاركة» بالملف. غير كده تنزيل عادي
    b.onclick = async () => {
      const name = `darb-nar-shots-${Date.now()}.json`, blob = new Blob([data], { type: 'application/json' });
      try { const f = new File([blob], name, { type: 'application/json' }); if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: name }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
      const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    };
    el.append(b); return b;
  }
}
export const report = new Report();
