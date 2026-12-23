// خانات في البروتوكول لمراحل جاية: التسجيل، العلامة للفريق، واللوت. النوع والمدى والمعدّل بس، من غير واجهة ولا منطق لعب.
import { WEAPONS } from '../weapons.js';
import { flag, heading, int, oneOf } from './limits.js';

// السلاحين النادرين من اللوت: المعرّف مقبول من أول PROTO 6، وأرقامهم في weapons.js LOOT_GUNS (من 0.9.2). الحَكَم بيدّيهم للاعب (p.rare، rules/loot.js)
export const RARE = ['sahm', 'zelzal'], GUN_IDS = [...new Set([...WEAPONS.map(w => w.id), ...RARE])];
export const MARKS = ['foe', 'go', 'help'];
export const cleanMark = m => { const hd = heading(m.hd), kind = m.kind === undefined ? 'foe' : oneOf(m.kind, MARKS); return hd === null || !kind ? null : { hd, kind }; };
export const LOOT = ['ammo', 'plate', 'med', 'nades', 'double', 'scout', 'mask', ...RARE], TIERS = ['common', 'rare', 'epic'];
const ID = v => typeof v === 'string' && /^[a-z0-9]{1,8}$/.test(v) ? v : null;
// drop: صندوق نزل (اتجاه وعدد خطوات). open: لاعب بيفتحه. taken: اتاخد
export const cleanDrop = m => { const o = { id: ID(m.id), hd: heading(m.hd), steps: int(m.steps, 1, 15), tier: oneOf(m.tier, TIERS) }; return Object.values(o).includes(null) ? null : o; };
export const cleanOpen = m => { const o = { id: ID(m.id), steps: int(m.steps, 0, 60), on: flag(m.on) }; return Object.values(o).includes(null) ? null : o; };
export const cleanTaken = m => { const o = { id: ID(m.id), by: ID(m.by), what: oneOf(m.what, LOOT) }; return Object.values(o).includes(null) ? null : o; };
