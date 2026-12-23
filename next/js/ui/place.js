// نوع المكان في اللوبي (HIT_PLAN 4.1): صاحب الغرفة بيختار من شريحة «المكان»، والباقي يشوفوه مكتوب. مخفي طول ما EYE2.place مقفول، لأن الاختيار ساعتها مالوش أثر.
//   placeUI.draw(room)            مع كل رسمة للوبي: الشريحة وسطر التحذير
//   placeUI.note(kind)            سطر الشرح لكل اختيار (ورقة الاختيار في lobby.js)
//   placeUI.crowd(people, room)   كل كشف وإنت بتصوّر. true = الاقتراح اتغيّر، ارسم تاني. عند الموبايل ده بس، ومابيغيّرش الاختيار
import { EYE2 } from '../eye/flags.js';
import { icon } from './icons.js';
export const PLACE = { private: 'مكان خاص، كلنا لاعبين', public: 'مكان فيه ناس' }, SHORT = { private: 'خاص', public: 'فيه ناس' };
export const WARN = 'أي حد في الكاميرا هيتحسب خصم، حتى لو مش بيلعب أو على تلفزيون.';
const SAFE = 'بيتحسب اللي لبسه متصوّر بس.', SEEN = 'الكاميرا شايفة ناس أكتر من اللاعبين، وكلهم هيتحسبوا خصوم. ', ASK = { true: 'الأحسن «مكان فيه ناس».', false: 'قول لصاحب الغرفة يختار «مكان فيه ناس».' };
const NEED = 6, TOP = 10, $ = id => document.getElementById(id); let of = null, n = 0, on = false, was = '';
const reset = room => { of = room; n = 0; on = false; };

export const placeUI = {
  note: k => k === 'private' ? WARN : SAFE,
  draw(room) {
    const el = $('place'); if (!el) return; if (of !== room) reset(room); const t = $('place-n'); el.hidden = t.hidden = !EYE2.place; if (el.hidden) return; const now = PLACE[room.place] ? room.place : 'public'; if (now !== 'private') { n = 0; on = false; }
    const hint = on, text = hint ? SEEN + ASK[!!room.isHost] : this.note(now), key = now + hint + text; if (key === was && t.textContent === text) return; was = key;
    el.firstElementChild.innerHTML = icon(now === 'private' ? 'house' : 'people'); $('place-t').textContent = SHORT[now]; el.setAttribute('aria-label', 'نوع المكان: ' + PLACE[now]); el.dataset.p = now; el.classList.toggle('hint', hint); t.textContent = text; t.classList.toggle('hint', hint); t.classList.toggle('warn', now === 'private');
  },
  // أنا ورا الكاميرا، فاللي المفروض يبانوا هما الباقيين. لازم 6 كشوف زيادة عن اللي مش زيادة، عشان كشف واحد غلط مايقترحش
  crowd(people, room) {
    if (!EYE2.place || room.place !== 'private') return false; if (of !== room) reset(room); const clear = people.filter(o => o.torso > 20).length, was = on;
    n = Math.max(0, Math.min(TOP, n + (clear > room.list.length - 1 ? 1 : -1))); if (n >= NEED) on = true; return on !== was;
  },
};
