// شاشة الانتظار: عنوان، شريط، ونسبة حقيقية لملفات عين اللعبة. ولو النت قطع: رسالة و«جرّب تاني».
//   loading.show(title) / title(t) / hide()
//   await loading.run(title, fn)               → true، أو false لو اللاعب رجع بعد ما فشلت
//   await loading.eye({ camera, load })        → 'ok' | 'camera' (مرفوضة) | 'back' | 'broken' (المتصفح مش بيعرف)
//   await loading.idle                         لحد ما شاشة العين تخلص، لأي تنزيل يقدر يستنى (الأصوات)
import { eyeFiles } from './eyefiles.js';

const $ = id => document.getElementById(id), mb = n => (n / 1e6).toFixed(1), MIN = 60;
let timer = 0, back = null, waiting = null;
const left = s => s < 8 ? 'ثواني وتخلص' : s < MIN ? `فاضل حوالي ${Math.ceil(s / 5) * 5} ثانية` : s < 1.5 * MIN ? 'فاضل حوالي دقيقة' : s < 2.5 * MIN ? 'فاضل حوالي دقيقتين' : `فاضل حوالي ${Math.round(s / MIN)} دقايق`;

function bar(p) {   // null = من غير نسبة (حركة بس)
  const b = $('lo-bar'); b.classList.toggle('any', p == null); $('lo-pct').textContent = p == null ? '' : Math.floor(p * 100) + '%'; b.firstElementChild.style.transform = p == null ? '' : `scaleX(${p})`;
  if (p == null) b.removeAttribute('aria-valuenow'); else b.setAttribute('aria-valuenow', Math.floor(p * 100));
}
function stop() { clearInterval(timer); timer = 0; }
// النسبة من البايتات اللي وصلت فعلًا، والوقت من سرعة آخر كام ثانية
function follow() {
  stop(); const log = []; const t0 = performance.now(); const step = () => {
    const now = performance.now(), got = eyeFiles.got; log.push([now, got]); while (log.length > 2 && now - log[0][0] > 6000) log.shift(); bar(eyeFiles.pct);
    const v = (got - log[0][1]) / Math.max(1, now - log[0][0]), s = (eyeFiles.total - got) / v / 1000; $('lo-note').textContent = `${mb(got)} من ${mb(eyeFiles.total)} ميجا` + (now - t0 > 2500 && v > 0 ? ' · ' + left(s) : ' · بتنزل أول مرة بس');
  }; step(); timer = setInterval(step, 200);
}
const choice = () => new Promise(ok => {
  const done = v => { removeEventListener('online', on); $('lo-again').onclick = null; ok(v); }, on = () => done('again');
  addEventListener('online', on); $('lo-again').onclick = on; back = () => done('back');
});

export const loading = {
  get on() { return $('load').classList.contains('on'); }, get idle() { return waiting || Promise.resolve(); },
  show(t) { stop(); back = null; const l = $('load'); l.classList.add('on'); l.classList.remove('bad'); $('lo-again').hidden = $('lo-back').hidden = true; $('lo-note').textContent = ''; bar(null); if (t) this.title(t); },
  title(t) { $('lo-t').textContent = t; },
  hide() { stop(); back = null; $('load').classList.remove('on', 'bad'); },
  // النت قطع. بيكمّل لوحده لو النت رجع
  async fail(note) { stop(); $('load').classList.add('on', 'bad'); this.title('النت قطع'); $('lo-note').textContent = note || 'شوف النت ودوس «جرّب تاني»'; $('lo-again').hidden = $('lo-back').hidden = false; return choice(); },
  async run(title, fn) {
    for (;;) { this.show(title); try { await fn(); this.hide(); return true; } catch (e) { console.warn(e); } if (await this.fail() === 'back') { this.hide(); return false; } }
  },
  async eye(o) { let free; waiting = new Promise(ok => { free = ok; }); try { return await this.wait(o); } finally { waiting = null; free(); } },
  async wait({ camera, load }) {
    const TITLE = 'بننزّل عين اللعبة', get = () => { if (eyeFiles.done) return Promise.resolve(); this.show(TITLE); follow(); const p = eyeFiles.need(); p.catch(() => { }); return p; };
    this.show('بنشغّل عين اللعبة'); let files = get(); if (!await camera()) { this.hide(); return 'camera'; }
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
