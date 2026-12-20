// نوع المكان في اللوبي (HIT_PLAN 4.1): صاحب الغرفة بيختار، والباقي يشوفوه مكتوب. مخفي طول ما EYE2.place مقفول، لأن الاختيار ساعتها مالوش أثر.
//   placeUI.draw(room)            مع كل رسمة للوبي
//   placeUI.crowd(people, room)   كل كشف وإنت بتصوّر. true = الاقتراح اتغيّر، ارسم تاني. عند الموبايل ده بس، ومابيغيّرش الاختيار
import { EYE2 } from '../eye/flags.js';
export const PLACE = { private: 'مكان خاص، كلنا لاعبين', public: 'مكان فيه ناس' };
export const WARN = 'أي حد في الكاميرا هيتحسب خصم، حتى لو مش بيلعب أو على تلفزيون.';
const SAFE = 'بيتحسب اللي لبسه متصوّر بس.', SEEN = 'الكاميرا شايفة ناس أكتر من اللاعبين، وكلهم هيتحسبوا خصوم. ', ASK = { true: 'الأحسن «مكان فيه ناس».', false: 'قول لصاحب الغرفة يختار «مكان فيه ناس».' };
const NEED = 6, TOP = 10, $ = id => document.getElementById(id); let of = null, n = 0, on = false;
const reset = room => { of = room; n = 0; on = false; };

export const placeUI = {
  draw(room) {
    const el = $('place'); if (!el) return; if (of !== room) reset(room); el.hidden = !EYE2.place; if (el.hidden) return; const now = PLACE[room.place] ? room.place : 'public', host = !!room.isHost, hint = on && now === 'private';
    el.classList.toggle('guest', !host); $('place-t').textContent = host ? '' : PLACE[now];
    for (const b of el.querySelectorAll('button')) { const k = b.dataset.p; b.hidden = !host; b.textContent = PLACE[k]; b.classList.toggle('on', k === now); b.classList.toggle('hint', hint && k === 'public'); b.setAttribute('aria-pressed', k === now); b.onclick = () => { n = 0; on = false; room.send({ t: 'place', place: k }); }; }
    const t = $('place-n'); t.textContent = hint ? SEEN + ASK[host] : now === 'private' ? WARN : SAFE; t.classList.toggle('hint', hint);
  },
  // أنا ورا الكاميرا، فاللي المفروض يبانوا هما الباقيين. لازم 6 كشوف زيادة عن اللي مش زيادة، عشان كشف واحد غلط مايقترحش
  crowd(people, room) {
    if (!EYE2.place) return false; if (of !== room) reset(room); const clear = people.filter(o => o.torso > 20).length, was = on;
    n = Math.max(0, Math.min(TOP, n + (clear > room.list.length - 1 ? 1 : -1))); if (n >= NEED) on = true; return on !== was;
  },
};
