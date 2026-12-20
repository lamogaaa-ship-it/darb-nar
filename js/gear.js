// القنابل والفرق: كل أرقامهم هنا.
export const FRAG = { name: 'قنبلة', r: 4.5, dmg: 120, fuse: 1.2, far: 6 };   // far: بتقع على كام متر لو مفيش حد تحت العلامة
export const SMOKE = { name: 'دخان', ms: 6000 };
export const STOCK = { duel: { frag: 1, smoke: 1 }, solo: { frag: 2, smoke: 1 } };  // بترجع كاملة بعد كل وقعة
export const TEAMS = [{ name: 'برتقالي', color: '#ff5a1f' }, { name: 'أزرق', color: '#1f6fff' }];
export const blast = d => d >= FRAG.r ? 0 : Math.max(0, Math.min(90, Math.round(FRAG.dmg * (1 - d / FRAG.r))));
