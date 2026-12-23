// ألوان الخصم والزميل والدرع: مكان واحد لكل الرسم. setColors(اسم) بيغيّرهم في ساعتها (عمى الألوان)،
// وبيكتبهم كمان متغيّرات CSS (--foe --mate --shield) عشان الشارة والواجهة ياخدوا نفس الألوان.
// الفرق بين الخصم والزميل مش باللون بس: الخصم خط متصل ومنوّر، والزميل خط متقطّع وهادي.
import { ZONES } from './recipes.js';

export const PALETTES = {
  normal: { name: 'عادي', foe: [1, .28, .12], mate: [.36, 1, .61], shield: [.36, .80, 1] },
  redgreen: { name: 'أحمر وأخضر', foe: [1, .56, 0], mate: [.22, .52, 1], shield: [.93, .97, 1] },
  blueyellow: { name: 'أزرق وأصفر', foe: [1, .16, .38], mate: [.10, .86, .78], shield: [.96, .96, 1] },
};
// نفس المصفوفات بتفضل هي هي، فاللي ماسك reference بيشوف التغيير لوحده
export const COLORS = { name: '', foe: [0, 0, 0], mate: [0, 0, 0], shield: ZONES.shield };
export function setColors(name) {
  const p = PALETTES[name] || PALETTES.normal; COLORS.name = PALETTES[name] ? name : 'normal'; const st = globalThis.document?.documentElement.style;
  for (const k of ['foe', 'mate', 'shield']) { for (let i = 0; i < 3; i++) COLORS[k][i] = p[k][i]; st?.setProperty('--' + k, `rgb(${p[k].map(v => Math.round(v * 255)).join(' ')})`); }
  return COLORS.name;
}
setColors('normal');
