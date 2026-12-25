// شاشة الانتظار: عنوان، شريط، ونسبة حقيقية لملفات عين اللعبة. ولو النت قطع: رسالة و«جرّب تاني».
//   loading.show(title) / title(t) / hide()
//   loading.leave(fn)                         «رجوع» على الشاشة نفسها وهي مستنية (الغرفة مابتردّش)
//   await loading.hang(promise, { skip })      كاميرا (أو أي وعد) مابترجعش لا قبول ولا رفض: بعد 8 ثواني «رجوع» (و«كمّل من غير كاميرا» لو skip). → قيمة الوعد، أو 'back' أو 'skip'
//   await loading.run(title, fn)               → true، أو false لو اللاعب رجع بعد ما فشلت
//   await loading.files(promise, src)          نسبة حقيقية من src ({ got, total, pct, done } بالبايت) و«رجوع» من أول لحظة. → قيمة الوعد أو 'back'. بيرمي لو الوعد وقع (run بيعرض «النت قطع»)
//   loading.follow(src)                        النسبة بس، من غير ما يلمس «رجوع». null = وقّفها
//   await loading.eye({ camera, load })        → 'ok' | 'camera' (مرفوضة) | 'back' | 'broken' (المتصفح مش بيعرف)
import { eyeFiles } from './eyefiles.js';

const $ = id => document.getElementById(id), mb = (n, of = n) => (n / 1e6).toFixed(of < 2e6 ? 2 : 1) /* مجموع صغير: خانتين، عشان الرقم يفضل يتحرك */, MIN = 60;
let timer = 0, back = null;
const left = s => s < 8 ? 'ثواني وتخلص' : s < MIN ? `فاضل حوالي ${Math.ceil(s / 5) * 5} ثانية` : s < 1.5 * MIN ? 'فاضل حوالي دقيقة' : s < 2.5 * MIN ? 'فاضل حوالي دقيقتين' : `فاضل حوالي ${Math.round(s / MIN)} دقايق`;

function bar(p) {   // null = من غير نسبة (حركة بس)
  const b = $('lo-bar'); b.classList.toggle('any', p == null); $('lo-pct').textContent = p == null ? '' : Math.floor(p * 100) + '%'; b.firstElementChild.style.transform = p == null ? '' : `scaleX(${p})`;
  if (p == null) b.removeAttribute('aria-valuenow'); else b.setAttribute('aria-valuenow', Math.floor(p * 100));
}
function stop() { clearInterval(timer); timer = 0; }
// النسبة من البايتات اللي وصلت فعلًا، والوقت من سرعة آخر كام ثانية
function follow(src = eyeFiles) {
  stop(); if (!src) { bar(null); $('lo-note').textContent = ''; return; } const log = []; const t0 = performance.now(); const step = () => {
    const now = performance.now(), got = src.got; log.push([now, got]); while (log.length > 2 && now - log[0][0] > 6000) log.shift(); bar(src.pct);
    const v = (got - log[0][1]) / Math.max(1, now - log[0][0]), s = (src.total - got) / v / 1000; $('lo-note').textContent = src.done ? 'نزل كله، بيتجهّز' : `${mb(got, src.total)} من ${mb(src.total)} ميجا` + (now - t0 > 2500 && v > 0 ? ' · ' + left(s) : ' · بتنزل أول مرة بس');
  }; step(); timer = setInterval(step, 200);
}
const choice = () => new Promise(ok => {
  const done = v => { removeEventListener('online', on); $('lo-again').onclick = null; ok(v); }, on = () => done('again');
  addEventListener('online', on); $('lo-again').onclick = on; back = () => done('back');
});

export const loading = {
  get on() { return $('load').classList.contains('on'); },
  show(t) { stop(); back = null; const l = $('load'); l.classList.add('on'); l.classList.remove('bad'); $('lo-again').hidden = $('lo-back').hidden = true; if ($('lo-skip')) $('lo-skip').hidden = true; $('lo-note').textContent = ''; bar(null); if (t) this.title(t); },
  title(t) { $('lo-t').textContent = t; },
  follow,
  async files(p, src) {
    let go = null; const leave = new Promise(ok => { go = () => ok('back'); }); p.catch(() => { }); back = go; $('lo-back').hidden = false; follow(src);
    try { return await Promise.race([p, leave]); } finally { if (back === go) { stop(); back = null; } }
  },
  leave(fn) { $('lo-back').hidden = false; back = () => { this.hide(); fn(); }; },
  hang(p, { skip = false, ms = 8000 } = {}) {
    return new Promise(res => {
      let done = false; const fin = v => { if (done) return; done = true; clearTimeout(t); $('lo-back').hidden = true; if ($('lo-skip')) $('lo-skip').hidden = true; back = null; res(v); };
      const t = setTimeout(() => { $('lo-note').textContent = 'الكاميرا مابتردّش. ممكن تكون مفتوحة في تطبيق تاني'; $('lo-back').hidden = false; back = () => fin('back'); if (skip && $('lo-skip')) { $('lo-skip').hidden = false; $('lo-skip').onclick = () => fin('skip'); } }, ms);
      p.then(fin, () => fin(false));
    });
  },
  hide() { stop(); back = null; $('load').classList.remove('on', 'bad'); },
  // النت قطع. بيكمّل لوحده لو النت رجع
  async fail(note) { stop(); $('load').classList.add('on', 'bad'); this.title('النت قطع'); $('lo-note').textContent = note || 'شوف النت ودوس «جرّب تاني»'; $('lo-again').hidden = $('lo-back').hidden = false; return choice(); },
  async run(title, fn) {
    for (;;) { this.show(title); try { await fn(); this.hide(); return true; } catch (e) { console.warn(e); } if (await this.fail() === 'back') { this.hide(); return false; } }
  },
  async eye({ camera, load }) {
    const TITLE = 'بننزّل عين اللعبة', get = () => { if (eyeFiles.done) return Promise.resolve(); this.show(TITLE); follow(); const p = eyeFiles.need(); p.catch(() => { }); return p; };
    this.show('بنشغّل عين اللعبة'); let files = get(); { const c = await this.hang(camera()); if (c === 'back') { this.hide(); return 'back'; } if (!c) { this.hide(); return 'camera'; } }
    for (let again = false; ;) {
      let gone = false; const leave = new Promise(ok => { back = () => { gone = true; ok(); }; }); if (!eyeFiles.done) $('lo-back').hidden = false;
      try {
        await Promise.race([files, leave]); if (gone) { this.hide(); return 'back'; }
        this.show('بنشغّل عين اللعبة'); try { await load(); this.hide(); return 'ok'; } catch (e) {
          if (!await eyeFiles.reachable()) throw e; if (again) { console.error(e); this.hide(); return 'broken'; } again = true; console.warn('eye load failed, trying once more', e); continue;   // ممكن تكون زنقة ذاكرة أو كارت الشاشة لحظتها
        }
      } catch (e) { console.warn(e); const p = Math.floor(eyeFiles.pct * 100); if (await this.fail(p > 0 && !eyeFiles.done ? `${p}% نزل واتحفظ. شوف النت ودوس «جرّب تاني»` : '') === 'back') { this.hide(); return 'back'; } files = get(); }
    }
  },
};
$('lo-back')?.addEventListener('click', () => back?.());
