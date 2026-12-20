// التجهيز عند الحَكَم: سلاح أساسي وجانبي ومعدّة وسترة وخوذة. نفس شكل loadout.v في الواجهة. الأرقام من weapons.js وgear.js.
import { WEAPONS } from '../weapons.js';
import { KITS, STOCK, VESTS } from '../gear.js';
import { flag, oneOf } from './limits.js';
import { RARE } from './slots.js';

const MAINS = WEAPONS.filter(w => !w.side).map(w => w.id), SIDES = WEAPONS.filter(w => w.side).map(w => w.id), WEAR = Object.keys(VESTS);
export const DEF_KIT = Object.freeze({ main: 'kaser', side: 'ladgha', kit: 'smoke', vest: 'mid', helmet: false });   // لحد ما اللاعب يبعت تجهيزه

// تجهيز جاي من لاعب: نضيف وكامل، أو null لو أي خانة فيه غلط. مفيش نص تجهيز
export function cleanKit(m) {
  const k = { main: oneOf(m.main, MAINS), side: oneOf(m.side, SIDES), kit: oneOf(m.kit, KITS), vest: oneOf(m.vest, WEAR), helmet: flag(m.helmet) };
  return Object.values(k).includes(null) ? null : k;
}
export const owns = (p, id) => id === p.kit.main || id === p.kit.side || (RARE.includes(id) && p.rare === id);

// معاه من النوع ده؟ القنبلة من عددها، والدخان أو الفلاش بس لو ده اللي اختاره في تجهيزه (خانة واحدة، PLAY_PLAN 3.1)
export const stocked = (p, kind) => kind === 'frag' ? p.frag > 0 : p.kit.kit === kind && p.tac > 0;
// اللي اللاعب بيبدأ بيه كل حياة: الدرع من السترة، والخوذة، والقنابل. tac عدد المعدّة اللي اختارها
export const outfit = k => ({ sh: VESTS[k.vest].sh, helm: k.helmet, gun: k.main, frag: STOCK.duel.frag, tac: STOCK.duel[k.kit] });
