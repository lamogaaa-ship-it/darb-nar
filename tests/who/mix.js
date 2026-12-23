// لخبطة ترتيب الروستر بذرة ثابتة لكل طلقة (WHO_PLAN 8: الهدف كان أول واحد، فأي تعادل بترتيب ثابت كان بيكسب ببلاش).
// الذرة: الشخص|اللقطة|الجزء|النور|عدد اللاعبين|المكان. نفس الطلقة = نفس الترتيب دايمًا، فالنتايج بتتعاد بالظبط.
export const seedOf = (...k) => { let h = 2166136261; for (const c of k.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function mixIds(ids, ...key) { const r = mulberry(seedOf(...key)), L = [...ids]; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; }
