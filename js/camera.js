// الكاميرا: العدسة الأساسية، والرجوع لوحدها بعد مكالمة أو خروج من المتصفح.
import { first, opened } from './cine/cam.js';
const ASK = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };
// الرفض ده مش بسبب المقاس: مفيش داعي نجرّب مقاس تاني
const HARD = new Set(['NotAllowedError', 'SecurityError', 'NotFoundError', 'TypeError']);
export class Camera {
  constructor(video, store) { this.v = video; this.store = store; this.want = false; }
  get live() { const t = this.v.srcObject?.getVideoTracks()[0]; return !!t && t.readyState === 'live'; }
  // CAM2 مقفول: طلب واحد بـASK زي 0.9 بالحرف. مفتوح: المقاس اللي CAM2 هيطلبه حسب q من أول الفتح (js/cine/cam.js first)، ولو الموبايل رفضه يرجع لـ720 على 30.
  // getUserMedia بينجح مرة واحدة بس في كل فتح، والرفض مابيفتحش الكاميرا. نفس الطريق في الرجوع من الخلفية وتغيير العدسة
  async ask(video) {
    const L = first(document.body?.dataset.q ?? 2) || [{ c: ASK }]; let err;
    for (const r of L) {
      try { const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { ...r.c, ...video } }); opened(s.getVideoTracks()[0], r.tag); return s; }
      catch (e) { err = e; if (HARD.has(e.name) || e.constraint === 'deviceId') throw e; }
    }
    throw err;
  }
  async start() {
    this.want = true; if (this.live) { this.play(); return true; }
    return this.opening ||= this.open().finally(() => this.opening = null);
  }
  async open() {
    try {
      const id = this.store.get('cam'); let s = null;
      if (id) s = await this.ask({ deviceId: { exact: id } }).catch(e => { if (e.name === 'NotAllowedError') throw e; this.store.set('cam', ''); return null; });
      s ||= await this.main(await this.ask({ facingMode: { ideal: 'environment' } }));
      if (!this.want) { s.getTracks().forEach(t => t.stop()); return false; }
      const t = s.getVideoTracks()[0]; t.onended = () => this.revive(); t.onmute = () => setTimeout(() => t.muted && this.revive(true), 2500);
      if (t.getCapabilities?.().focusMode?.includes('continuous')) t.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => { });
      this.v.srcObject = s; await this.play(); return true;
    } catch (e) { console.warn(e); this.error = e.name; return false; }
  }
  // أندرويد ساعات بيفتح العدسة الواسعة أو الزووم. «camera2 0» هي الأساسية.
  async main(s) {
    const now = s.getVideoTracks()[0], n = +(/camera2? (\d+), facing back/.exec(now.label)?.[1] ?? 0); if (!n) return s;
    const best = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).find(d => d.kind === 'videoinput' && /camera2? 0, facing back/.test(d.label)); if (!best) return s;
    now.stop();
    try { const r = await this.ask({ deviceId: { exact: best.deviceId } }); this.store.set('cam', best.deviceId); return r; } catch { return this.ask({ facingMode: { ideal: 'environment' } }); }
  }
  // الكاميرات الخلفية بس. الأسامي على iPhone بلغة الموبايل، فبنعتمد على facingMode مش على الاسم.
  async lenses() {
    const all = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(d => d.kind === 'videoinput' && d.deviceId);
    const back = all.filter(d => { const f = d.getCapabilities?.().facingMode; return f?.length ? f.includes('environment') : /back|rear|خلفي/i.test(d.label); }); return back.length ? back : all;
  }
  async nextLens() {
    const L = await this.lenses(); if (L.length < 2) return null; const id = this.v.srcObject?.getVideoTracks()[0]?.getSettings().deviceId, n = L[(L.findIndex(d => d.deviceId === id) + 1) % L.length];
    this.store.set('cam', n.deviceId); this.drop(); return await this.start() ? n.label : null;
  }
  // كشّاف الموبايل. بترجع دايمًا { ok, why, name, set } ومابترميش error. why: 'camera' مقفولة، 'api' المتصفح قديم، 'capability' الجهاز مابيظهّرش الكشّاف، 'refused' الأمر اترفض وname اسم الرفض
  // مابتدخلش أي constraint تاني مع torch: Chrome بيرفض الخلط. وset مش دليل إنه نوّر: Safari كان بيرجّع قيمة قديمة
  async torch(on) {
    const t = this.v.srcObject?.getVideoTracks()[0]; if (t?.readyState !== 'live') return { ok: false, why: 'camera' }; if (!t.getCapabilities) return { ok: false, why: 'api' };
    const has = () => { const c = t.getCapabilities().torch; return Array.isArray(c) ? c.includes(true) : !!c; };
    if (on) { for (let i = 0; i < 4 && !has(); i++) await new Promise(r => setTimeout(r, 250)); if (!has()) return { ok: false, why: 'capability' }; } // فيه أجهزة بتظهّره بعد نص ثانية من فتح الكاميرا
    try { await t.applyConstraints({ advanced: [{ torch: !!on }] }); return { ok: true, why: null, set: t.getSettings?.().torch }; } catch (e) { return { ok: false, why: 'refused', name: e.name }; }
  }
  play() { return this.v.play().catch(() => { }); }
  // بترجع الكاميرا لو وقفت. force لما الصورة متجمدة والـtrack لسه عايش.
  async revive(force) {
    if (!this.want || document.hidden) return; const t = this.v.srcObject?.getVideoTracks()[0];
    if (this.live && !force && !t.muted) return this.play();
    this.drop(); return this.start();
  }
  drop() { this.v.srcObject?.getTracks().forEach(t => { t.onended = t.onmute = null; t.stop(); }); this.v.srcObject = null; }
  stop() { this.want = false; this.drop(); }
}
