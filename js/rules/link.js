// الوصلة بعد القطع القصير: الأرقام والمفتاح. القرار نفسه في net.js.
export const MUTE = 4000;         // مفيش ولا نبضة 4 ثواني (النبضة الفاضية كل ثانية): الوصلة مقطوعة
export const AWAY_PLAY = 20000;   // بيستنوه قد إيه في الماتش
export const AWAY_LOBBY = 8000;   // وفي اللوبي
export const AWAY_SUM = 60000;    // ومجموع غيابه في الماتش الواحد، عشان القطع مايبقاش مخبأ
export const BACK_SAFE = 1500;    // حماية لحظة الرجوع، لحد ما يشوف قدامه
export const TRY = 5000, AGAIN = 700;   // كل محاولة رجوع، والفاصل بينهم
// مفتاح سري لكل لاعب، بيعرفه هو والحَكَم بس. من غيره محدش يقدر ياخد مكان حد بمعرّفه (المعرّف بيوصل للكل)
export function newKey() { const a = new Uint8Array(12); globalThis.crypto.getRandomValues(a); return Array.from(a, v => v.toString(16).padStart(2, '0')).join(''); }
export const keyOk = (p, k) => typeof k === 'string' && k.length === 24 && p.key === k;
export const tooLong = (p, now, play) => { const t = now - p.away; return t > (play ? AWAY_PLAY : AWAY_LOBBY) || (play && (p.gone || 0) + t > AWAY_SUM); };
