// واجهة التسجيل (js/cine/clip.js): زراير «سجّل» و«احفظ اللقطة» و«صورة» جوه #hud، و«لقطاتك» على شاشة النهاية (#done).
// بتتبني من هنا بس لما المفتاح مفتوح، والـCSS جوه الملف (مفيش ملف زيادة بيتحمّل). مكانها مؤقت لحد ما ui-engineer يحطها في ترتيب الشاشة.
// مفيش وميض: النقطة الحمرا ثابتة، والرسايل بتظهر وتختفي في 160 مللي.
import { platform } from '../platform.js';
const CSS = `
#clipbar{position:absolute;left:calc(10px + var(--l, 0px));top:calc(70px + var(--t, 0px));display:flex;flex-wrap:wrap;align-items:center;gap:6px;z-index:6;direction:ltr;max-width:150px}
#clipbar #cl-note{flex-basis:100%}
#clipbar[hidden],#clipbar [hidden]{display:none}
#hud #clipbar button{position:relative;min-width:34px;height:34px;padding:0 9px;font-weight:600;font-size:12px;line-height:1;color:#fff;display:flex;align-items:center;justify-content:center;gap:5px;white-space:nowrap}
#hud #clipbar button svg{width:16px;height:16px;flex:none;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#clipbar #cl-rec i{width:12px;height:12px;border-radius:50%;border:2px solid #ff3b30;flex:none}
#clipbar.on #cl-rec i{background:#ff3b30}
#clipbar #cl-rec b{font-variant-numeric:tabular-nums;font-weight:600}
#clipbar #cl-rec b:empty{display:none}
#cl-note{font-weight:600;font-size:11px;line-height:1.3;color:#fff;text-shadow:0 1px 2px #000;opacity:0;transition:opacity .16s;max-width:40vw;display:flex;align-items:center;gap:5px}
#cl-note.on{opacity:1}
#cl-note u{width:8px;height:8px;border-radius:50%;background:#ff3b30;text-decoration:none;flex:none}
#clips{width:100%;min-width:0;box-sizing:border-box;padding:8px 10px;text-align:start}
#clips[hidden]{display:none}
#clips>b{display:block;font-size:14px;margin-bottom:6px}
#clips ol{list-style:none;margin:0;padding:0;display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory}
#clips li{flex:none;width:150px;display:grid;gap:4px;scroll-snap-align:start}
#clips li video,#clips li img{width:150px;height:84px;object-fit:cover;border-radius:8px;background:#000;display:block}
#clips li span{font-size:12px;display:flex;justify-content:space-between;gap:4px}
#clips li span small{opacity:.75;font-variant-numeric:tabular-nums}
#clips li button{height:30px;border-radius:15px;font-weight:600;font-size:12px}
#clips li.wait{opacity:.6}
`;
// قبل ما الـblob URL يتقفل: الفيديو والصورة يسيبوه، عشان مايحاولوش يحمّلوه تاني
const mute = el => { for (const m of el.querySelectorAll('video,img')) { m.removeAttribute('src'); if (m.load) m.load(); } };
const $ = id => document.getElementById(id), mmss = s => `${s / 60 | 0}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class ClipUI {
  constructor(clip, { rec, back }) {
    this.k = clip; this.shown = null; this.txt = ''; this.state = ''; document.head.appendChild(Object.assign(document.createElement('style'), { id: 'clip-css', textContent: CSS }));
    const bar = this.bar = document.createElement('div'); bar.id = 'clipbar'; bar.hidden = true;
    // أيقونات بس (مرسومة هنا): دايرة حمرا للتسجيل، سهم في دايرة لـ«احفظ اللقطة»، وكاميرا للصورة. الاسم في aria-label
    bar.innerHTML = `<button id="cl-rec" class="glass round" aria-label="سجّل كليب"${rec ? '' : ' hidden'}><i aria-hidden="true"></i><b></b></button><button id="cl-save" class="glass round" aria-label="احفظ آخر 15 ثانية" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4M12 8v5l3 2"/></svg></button><button id="cl-shot" class="glass round" aria-label="صورة"${rec ? '' : ' hidden'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></button><small id="cl-note" role="status" aria-live="polite"></small>`;
    ($('hud') || document.body).appendChild(bar); this.back = back;
    // المكان: تحت كارت النتيجة (#tl) على طول، وطوله بيتغيّر مع عدد اللاعبين. بيتحسب لما المقاس يتغيّر بس، مش كل فريم
    const place = () => { const t = $('tl')?.getBoundingClientRect(), h = $('hud')?.getBoundingClientRect(); if (!t?.height || !h) return; bar.style.top = Math.round(t.bottom - h.top + 6) + 'px'; bar.style.left = Math.round(t.left - h.left) + 'px'; };
    this.place = place; addEventListener('resize', place); if (window.ResizeObserver && $('tl')) new ResizeObserver(place).observe($('tl'));
    const tap = (id, f) => bar.querySelector('#' + id).addEventListener('click', e => { e.stopPropagation(); f(); });
    tap('cl-rec', () => clip.toggle()); tap('cl-save', () => { if (clip.save('save')) this.note('بنحفظ آخر 15 ثانية'); }); tap('cl-shot', () => clip.shoot());
    for (const t of ['pointerdown', 'touchstart']) bar.addEventListener(t, e => e.stopPropagation(), { passive: true }); // الضغطة على الزرار مش طلقة
  }
  // بيتنده كل فريم: بيكتب في الصفحة بس لما حاجة تتغيّر
  tick(now, live) {
    const k = this.k, b = this.bar; if (this.shown !== live) { this.shown = live; b.hidden = !live; if (live) this.place(); } if (!live && !k.man) return;
    const m = k.man, st = m ? 'rec' : k.cur ? 'back' : ''; if (st !== this.state) { this.state = st; b.classList.toggle('on', !!m); $('cl-save').hidden = !(k.cur && this.back); $('cl-rec').setAttribute('aria-label', m ? 'وقّف التسجيل' : 'سجّل كليب'); if (!m) this.set(''); if (!this.hold) this.status(); }
    if (m) this.set(mmss(Math.max(0, now - m.t0 - m.paused - (m.r.state === 'paused' ? now - m.pz : 0)) / 1000));
    if (this.hold && now > this.hold) { this.hold = 0; this.status(); }
  }
  set(t) { if (t !== this.txt) { this.txt = t; $('cl-rec').querySelector('b').textContent = t; } }
  // حالتي أنا: بتسجّل ولا آخر 15 ثانية شغّال (اللي قدامي بيشوفوها في الكبسولة واللوبي)
  status() { const n = $('cl-note'), st = this.state; n.innerHTML = st ? `<u aria-hidden="true"></u>${st === 'rec' ? 'بتسجّل' : 'آخر 15 ثانية'}` : ''; n.classList.toggle('on', !!st); }
  note(t) { const n = $('cl-note'); n.textContent = t; n.classList.add('on'); this.hold = performance.now() + 2200; }
  gone(it) { const li = this.list?.querySelector(`[data-n="${globalThis.CSS.escape(it.name)}"]`); if (li) { mute(li); li.remove(); } }
  saved(it) { this.note(it.kind === 'photo' ? 'الصورة في لقطاتك' : `اتحفظت: ${it.label}`); if (this.list) this.add(it); }

  // «لقطاتك» تحت النتيجة. wait: لقطات لسه بتتقفل، بتنزل أول ما تخلص
  shelf(items, wait) {
    this.watch?.disconnect(); this.watch = null; const old = $('clips'); if (old) { mute(old); old.remove(); } this.list = null; if (!items) return; const d = $('done'); if (!d) return;
    // اللاعب ساب شاشة النهاية (الرئيسية أو الغرفة): اللقطات والـblob URLs بتتمسح على طول
    this.watch = new MutationObserver(() => { if (document.body.dataset.screen !== 'done') this.k.drop(); }); this.watch.observe(document.body, { attributes: true, attributeFilter: ['data-screen'] });
    const box = document.createElement('div'); box.id = 'clips'; box.className = 'glass light'; box.innerHTML = '<b>لقطاتك</b><ol></ol>'; this.list = box.querySelector('ol');
    (d.querySelector('#dres') || d).append(box); for (const it of items) this.add(it); // آخر حاجة جوه النتيجة (العمود اللي بيتسكرول)، فمابتركبش على كارت الماتش ولا الزراير
    if (wait) { const p = document.createElement('li'); p.className = 'wait'; p.innerHTML = '<span>بنجهّز اللقطات...</span>'; this.list.append(p); wait.finally(() => { p.remove(); if (!this.list?.children.length) box.hidden = true; }); } else if (!items.length) box.hidden = true;
  }
  add(it) {
    if (!this.list || this.list.querySelector(`[data-n="${globalThis.CSS.escape(it.name)}"]`)) return; const li = document.createElement('li'); li.dataset.n = it.name;
    const m = it.video ? Object.assign(document.createElement('video'), { src: it.url, muted: true, playsInline: true, preload: 'metadata', controls: true }) : Object.assign(document.createElement('img'), { src: it.url, alt: it.label });
    const s = document.createElement('span'); s.textContent = it.label; if (it.video) { const t = document.createElement('small'); t.textContent = mmss(Math.round(it.dur)); s.append(t); }
    const can = !!navigator.canShare?.({ files: [new File([it.blob], it.name, { type: it.blob.type })] }), b = document.createElement('button'); b.className = 'glass'; b.textContent = can ? 'شارك' : 'نزّل';
    b.addEventListener('click', async () => { const r = await this.k.share(it); if (r === 'saved') b.textContent = 'اتنزّلت'; });
    li.append(m, s); if (can || !platform.saves) li.append(b); // جوه التطبيق «نزّل» مالوش مكان يروحله (الـWebView مابينزّلش)، فـ«احفظ في الصور» بداله
    if (platform.saves) { // التطبيق بس: من js/platform.js، وفي المتصفح الزرار مابيتعملش
      const k = document.createElement('button'); k.className = 'glass'; k.textContent = 'احفظ في الصور';
      k.addEventListener('click', async () => { if (k.disabled) return; k.disabled = true; k.textContent = 'بنحفظ...'; const r = await platform.save(it.blob, it.name); k.textContent = r === 'saved' ? 'في الصور' : r === 'denied' ? 'محتاج إذن الصور' : 'ماتحفظتش، جرّب تاني'; k.disabled = r === 'saved'; });
      li.append(k);
    }
    this.list.querySelector('.wait') ? this.list.querySelector('.wait').before(li) : this.list.append(li); this.list.parentElement.hidden = false;
  }
}
