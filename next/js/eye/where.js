// المكان وعدد الخصوم زي ما العين شايفاهم (لتقرير الضرب بس، أرقام ونص، مفيش حاجة على الشبكة).
//   noteWhere(det)   detect.js step: بيسجّل آخر حالة. place = القواعد اللي العين شغّالة بيها فعلًا (det.close() = 'private'، غيرها 'public')،
//                    pick = اللي الغرفة اختارته (room.place)، وfoes = الخصوم الأحياء (مش زملاء) + الواقعين في الدويل. من غير غرفة = مفيش تسجيل
//   WHERE            { place, pick, foes } آخر حالة، أو place null قبل أي غرفة
export const WHERE = { place: null, pick: null, foes: 0 };
export function noteWhere(det) {
  const r = det?.room?.(); if (!r) return;
  WHERE.place = det.close?.() ? 'private' : 'public'; WHERE.pick = r.place === 'private' || r.place === 'public' ? r.place : null;
  WHERE.foes = (det.roster || []).filter(p => !p.ally).length + (Array.isArray(r.down) ? r.down.filter(p => !p.ally).length : 0);
}
