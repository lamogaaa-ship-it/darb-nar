// «الكشّاف التكتيكي» (CAM2.torch، docs/standards/torch.md): نور ثابت وأنا بنشّن في الضلمة بس. المنطق هنا، والأمر نفسه Camera.torch (js/camera.js).
//   const t = new Torch({ cam, track, luma, say, warn, auto }); وفي كل فريم t.step(now, aiming)     بيتحمّل بـimport() من main.js لما المفتاح مفتوح بس
//   track(): الـtrack الحالي أو null.  luma(): { v, at } ضلمة كادر الهيكل قبل التفتيح ووقته (det.luma، −1 = لسه).  auto(): الإعداد «تلقائي».  say(سبب): جملة للّاعب، وtold: جملة أول مرة اتقالت قبل كده (متخزّنة).  warn(): تنبيه العلامة قبل ما يطفي
// مايرميش أبدًا، ومفيش صورة بتتقري هنا: رقم سطوع واحد من الكشف العادي.
/* الأرقام كلها بداية مننا وهتتظبط على موبايل حقيقي (مفيش مصدر بأرقام حرارة): */
export const TORCH = {
  dark: 45, lit: 55,          // الضلمة الشديدة بس: luma ≤ dark، ومابتتلغيش غير فوق lit. من منحنى لون اللبس (tests/wear/torchalt.mjs --amb): فوقها لونه من غير كشّاف أصدق من لونه تحت نوره. docs/standards/torch.md
  reads: 3,                   // كام قراية ورا بعض (وهو مطفي) تقلب الحكم: كادر واحد على لبس اسود مش ضلمة
  on: 1000, off: 1000,        // أقل مدة منوّر، وأقل مدة مطفي: مفيش وميض مهما اللاعب خبط على التصويب
  max: 30000, warn: 3000,     // أقصى تشغيل متواصل، والتنبيه قبله
  rest: 8000,                 // الراحة بعد max، أو لحد ما يسيب التصويب ويرجع
  settle: [300, 1500, 4],     // بعد التطفية: أقل مهلة قبل قراية الضلمة تاني، وأقصاها، وفرق قرايتين ورا بعض = التعريض هدي
  grace: 1500, look: 1000,    // بعد التنوير بكام نبدأ نسأل المتصفح لسه منوّر ولا لأ، وكل قد إيه
  block: 60000,               // النظام طفّاه (حرارة) أو رفض: مفيش محاولة تاني قبلها
  retry: [250, 500, 1000, 2000],   // التطفية فشلت: كل محاولة بعد كام، وبعد الأخيرة الكاميرا نفسها بتتقفل وتتفتح (الـtrack لما يقف الفلاش بيطفي)
  reply: [4000, 2000],        // المتصفح مابيردّش على الأمر: نستنى قد كده (تنوير، تطفية). التنوير بيستنى القدرات لحد ثانية (Camera.torch)
  edge: 300,                  // بعد الرد: كوادر لسه مش أكيد منوّرة ولا مطفية. من إرسال الأمر لحد هنا = انتقال، مفيش حكم لون (torchfix.js)
  redo: 10000,                // أمر تاني على الكاميرا طفّى الكشّاف: بينوّر تاني مرة، ولو اتكرر قبل كده يتحسب زي الحرارة
  find: 2500,                 // القدرات بتظهر متأخر بعد فتح الكاميرا (Chrome): نستنى قد كده قبل «مابيدعمش»
};
// iOS 17.4: الكشّاف موجود بس الكاميرا كانت بتقف معاه، واتصلّح في 17.5 (Safari 17.5 release notes 124434403)
export const okUA = ua => !/(?:iPhone|iPad|iPod).*? OS 17_4(?:_|\D)/.test(ua || '');
const has = t => { try { const c = t.getCapabilities?.().torch; return Array.isArray(c) ? c.includes(true) : !!c; } catch { return false; } };
export class Torch {
  constructor(o) {
    Object.assign(this, { say() { }, warn() { }, auto: () => true, ua: globalThis.navigator?.userAgent, doc: globalThis.document }, o);
    this.t = null; this.sup = null; this.lit = this.busy = this.want = this.dark = this.warned = false; this.worked = this.seen = false; this.litAt = this.offAt = this.restAt = this.blockAt = this.bornAt = this.lookAt = -1e9; this.n = 0; this.lumAt = -1; this.last = null; this.calm = true; this.refused = 0; this.ev = []; this.dousing = this.dead = false; this.seenAt = this.redoAt = -1e9; this.stat = { on: 0, ms: 0, cap: 0, sys: 0, refused: 0, ext: 0, stuck: 0 };
    this.doc?.addEventListener?.('visibilitychange', () => { if (this.doc.hidden) this.kill(); });
  }
  // false = الموبايل ده مابيدعمش (أو لسه مانعرفش): سطر الإعدادات بيستخبى
  get supported() { return this.sup === true; }
  // كادر الوقت ده كان منوّر؟ false / true / 'mid' = انتقال: من إرسال الأمر لحد الرد + edge، والنور في الوقت ده مش معروف. main.js بيدّيها للعين (eye.torchLit)
  phase(at) { let s = false; for (const e of this.ev) if (e[0] <= at) s = e[1]; return s; }
  note(at, s) { this.ev = [...this.ev.filter(e => e[0] < at), [at, s]].slice(-24); }
  fresh(t, now) { if (this.lit || this.phase(now) !== false) { this.note(now, 'mid'); this.note(now + TORCH.edge, false); } if (t) this.hook(t); this.dousing = false; this.t = t; this.sup = null; this.bornAt = now; this.lit = this.warned = this.worked = this.seen = false; this.offAt = now; this.calm = false; this.last = null; this.n = 0; this.refused = 0; }   // track جديد (عدسة، رجوع من الخلفية، حارس الفريمات) = كشّافه مطفي وقدراته تتسأل من الأول
  find(now) { if (this.sup !== null || !this.t) return; if (this.dead || !okUA(this.ua)) this.sup = false; else if (has(this.t)) this.sup = true; else if (now - this.bornAt > TORCH.find) this.sup = false; }
  // الضلمة بتتقاس والكشّاف مطفي بس وبعد ما التعريض يهدى، وإلا نوره بيطفّي نفسه
  read(now) {
    const L = this.luma(); if (this.lit || this.busy || this.dousing || !L || !(L.v >= 0) || L.at === this.lumAt) return; this.lumAt = L.at; const [lo, hi, d] = TORCH.settle, age = L.at - this.offAt;
    if (!this.calm) { const p = this.last; this.last = L.v; if (age < lo || age < hi && (p == null || Math.abs(L.v - p) > d)) return; this.calm = true; }
    const flip = this.dark ? L.v > TORCH.lit : L.v <= TORCH.dark; this.n = flip ? this.n + 1 : 0; if (this.n >= TORCH.reads) { this.dark = !this.dark; this.n = 0; }
  }
  step(now, aiming) {
    const t = this.track(); if (!t || t.readyState !== 'live') { if (this.t) this.fresh(null, now); return; } if (t !== this.t) this.fresh(t, now); this.find(now); if (this.sup !== true) return; this.read(now);
    if (!aiming) this.restAt = -1e9;   // ساب التصويب = الراحة خلصت (أقل مدة مطفي بتفضل)
    const ask = !!aiming && this.auto() && !this.doc?.hidden, free = now - this.restAt >= TORCH.rest && now - this.blockAt >= TORCH.block;
    if (this.dousing) return; if (this.lit && !this.busy) {
      const up = now - this.litAt; this.watch(now, up); if (!this.lit) return;
      if (up >= TORCH.max) { this.restAt = now; this.stat.cap++; this.say('rest'); return void this.douse(now); }
      if (ask && !this.warned && up >= TORCH.max - TORCH.warn) { this.warned = true; this.warn(); }
      if (!ask && up >= TORCH.on) return void this.douse(now);
    } else if (!this.lit && !this.busy && ask && free && this.dark && now - this.offAt >= TORCH.off) this.light(now);
  }
  // المتصفح لسه شايفه منوّر؟ getSettings().torch كان بيرجّع قيمة قديمة على iOS 18 (WebKit 280970): مابنصدّقش false غير لو نفس التشغيلة دي قالت true قبلها
  watch(now, up) {
    if (up < TORCH.grace || now - this.lookAt < TORCH.look) return; this.lookAt = now; const v = this.told0(); if (v === true) { this.seen = true; this.seenAt = now; } else if (v === false && this.seen) this.fell(now);
  }
  told0() { try { return this.t.getSettings?.().torch; } catch { } }
  // المتصفح نفسه قال إنه طفى (كان بيقول منوّر في نفس التشغيلة): ده الجهاز، مش الطلب. الأمر بعده تأكيد بس
  fell(now) { this.stat.sys++; this.dark0(now); this.hot(now); }
  dark0(now) { this.note(Math.min(now, Math.max(this.seenAt, this.litAt)), 'mid'); this.off(now); this.note(now + TORCH.edge, false); this.send(false); }
  hot(now) { this.blockAt = now; this.say('hot'); }
  off(now) { if (this.lit) this.stat.ms += now - this.litAt; this.lit = this.seen = this.warned = false; this.offAt = now; this.calm = false; this.last = null; this.n = 0; }
  // أمر تاني على نفس الـtrack (الأبيض، التركيز، المقاس) ممكن يطفّي الكشّاف في بعض المتصفحات (مش متأكدين، محتاج موبايل). بيتراقب بس، ومن غير ما يتغيّر
  hook(t) {
    const f = t.applyConstraints; if (typeof f !== 'function' || this.hooked === t) return; this.hooked = t;
    try { t.applyConstraints = c => { const mine = !c?.advanced?.some(a => 'torch' in a) && t === this.t && this.lit && !this.busy && !this.dousing, had = mine && this.told0() === true, p = f.call(t, c); if (mine) this.other(t, p, had); return p; }; } catch { }
  }
  async other(t, p, had) {
    const a = performance.now(); this.note(a, 'mid'); try { await p; } catch { } await this.wait(TORCH.edge); if (t !== this.t || !this.lit || this.busy || this.dousing) return; const now = performance.now();
    if (!had || this.told0() !== false) return this.note(now, true); this.stat.ext++; this.seenAt = a; this.dark0(now); if (now - this.redoAt < TORCH.redo) this.hot(now); this.redoAt = now;   // step بينوّره تاني بعد أقل مدة مطفي
  }
  wait(ms) { return new Promise(r => setTimeout(r, ms)); }
  send(on) { const p = this.sent = (async () => this.cam.torch(on))().catch(() => ({ ok: false })); return Promise.race([p, this.wait(TORCH.reply[on ? 0 : 1]).then(() => ({ ok: false, why: 'timeout' }))]); }
  async light(now) {
    if (this.busy || this.dousing) return; this.busy = true; this.note(now, 'mid'); const t = this.t, t0 = performance.now(), r = await this.send(true); this.busy = false; const at = now + performance.now() - t0; if (t !== this.t) return;
    if (r?.ok || r?.why === 'timeout' || this.told0() === true) { this.lit = true; this.litAt = this.lookAt = at; this.warned = this.seen = false; this.refused = 0; this.note(at + TORCH.edge, true); }
    if (r?.why === 'timeout') this.sent.then(q => { if (q?.ok && t === this.t && !this.busy) { const a = performance.now(); if (!this.lit) { this.lit = true; this.litAt = a; } this.douse(a); } });   // ردّ بعد ما استسلمنا: ممكن يكون نوّر دلوقتي
    if (!r?.ok && this.lit) { this.stat.refused++; this.blockAt = at; return void this.douse(at); }   // ماردّش، أو رفض وهو منوّر فعلًا: يتطفّى
    if (r?.ok) { this.stat.on++; if (!this.told) this.say('first'); this.told = this.worked = true; if (this.doc?.hidden) this.kill(); return; }
    this.note(at + TORCH.edge, false); this.stat.refused++; this.offAt = this.blockAt = at; if (this.worked) this.say('hot'); else if (++this.refused >= 2) this.sup = false;   // عمره ما نوّر واترفض مرتين = زي اللي مابيدعمش: من غير كلام
  }
  // التطفية: lit بيفضل true لحد ما الجهاز يطفي فعلًا. فشلت = محاولات بمهلة بتزيد (بالمؤقت، مش بالفريمات)، وبعدها الكاميرا بتتقفل وتتفتح، والكشّاف بيقف لباقي الجلسة
  async douse(now) {
    if (this.busy || this.dousing) return; this.dousing = true; const t = this.t, t0 = performance.now(), clock = () => now + performance.now() - t0;
    for (let i = 0; ; i++) {
      const was = this.seen; this.note(clock(), 'mid'); const r = await this.send(false), at = clock(); if (t !== this.t) return;   // track جديد: fresh صفّر كل حاجة
      if (r?.ok || was && this.told0() === false) { this.off(at); this.note(at + TORCH.edge, false); this.dousing = false; return; }
      this.note(at + TORCH.edge, true); if (this.doc?.hidden || i >= TORCH.retry.length) return this.stuck(at); await this.wait(TORCH.retry[i]); if (t !== this.t) return;
    }
  }
  stuck(at) {
    const bg = !!this.doc?.hidden, t = this.t; this.stat.stuck++; if (!bg) { this.dead = true; this.sup = false; }   // في الخلفية الرفض عادي: بنقفل الكاميرا بس، وترجع مع الصفحة
    try { this.cam.drop?.(); } catch { } try { if (t?.readyState === 'live') t.stop(); } catch { }
    this.note(at, 'mid'); this.off(at); this.note(at + TORCH.edge, false); this.dousing = false; if (bg) return; this.say('stuck'); try { Promise.resolve(this.cam.revive?.()).catch(() => { }); } catch { }
  }
  kill() { if (this.lit) this.douse(performance.now()); }   // الصفحة اتخبّت: فورًا
  // سطر التجربة: أرقام بس
  line() { const s = this.stat; return this.sup === true ? `الكشّاف: ${s.on} مرة، ${Math.round(s.ms / 1000)}ث، راحة ${s.cap}، النظام طفّاه ${s.sys}، رفض ${s.refused}${s.ext ? `، أمر تاني طفّاه ${s.ext}` : ''}${s.stuck ? `، علّق ${s.stuck}` : ''}` : ''; }
}
export const SAY = {
  first: 'المكان ضلمة، فالكشّاف بينوّر وإنت بتنشّن. النور بيبان للّي قدامك. تقفله من الإعدادات',
  rest: 'الكشّاف بيريّح عشان الموبايل مايسخنش. سيب التصويب وارجع تنوّر تاني', hot: 'الموبايل طفّى الكشّاف (غالبًا سخن). هيرجع بعد دقيقة', warn: 'الكشّاف هيطفي',
  stuck: 'الكشّاف علّق، فبنفتح الكاميرا من جديد عشان يطفي. مش هينوّر تاني لحد ما تفتح اللعبة من الأول',
};
