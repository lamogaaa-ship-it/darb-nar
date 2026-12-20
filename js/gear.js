// القنابل والفرق: كل أرقامهم هنا.
export const FRAG = { name: 'قنبلة', r: 4.5, dmg: 120, fuse: 1.2, far: 6 };   // far: بتقع على كام متر لو مفيش حد تحت العلامة
export const SMOKE = { name: 'دخان', ms: 8000 };
export const FLASH = { name: 'فلاش', r: 7, ms: 2600, fuse: .9, far: 6 };
export const KITS = ['smoke', 'flash'];                                         // المعدّة اللي بيختارها مع القنبلة
export const STOCK = { duel: { frag: 1, smoke: 1, flash: 1 }, solo: { frag: 2, smoke: 1, flash: 2 } };  // بترجع كاملة بعد كل وقعة
export const TEAMS = [{ name: 'برتقالي', color: '#ff5a1f' }, { name: 'أزرق', color: '#1f6fff' }];
export const blast = d => d >= FRAG.r ? 0 : Math.max(0, Math.min(90, Math.round(FRAG.dmg * (1 - d / FRAG.r))));
export const dazzle = d => d >= FLASH.r ? 0 : Math.max(.25, Math.min(1, 1.15 - d / FLASH.r));       // قوة الفلاش 0..1 حسب المسافة
