// شكل كل سلاح: نار الماسورة، خط الطلقة، وطريقة التفتّت. تأثير مختلف لكل واحد، وكله متألّف هنا.
// stop: الوقفة بالمللي. الباقي معاملات التفتّت في shaders.js (السرعات بالبكسل لجسم طوله حوالي 330px).
export const RECIPE = {
  // ACR: زجاج دهبي بيتخبط وبيطير مع الطلقة
  kaser: { stop: 95, col: [1, .58, .16], hot: [1, .93, .74], along: .72, speed: 640, spread: .6, drag: 2.3, grav: 420, size: 1.15, wave: .17, life: .8, flash: { size: 1, star: 'starA', side: 'muzzleA', smoke: .5 }, trace: { w: 5, len: .5, life: .085, col: [1, .78, .4] } },
  // SMG: رشة شرر صفرا بتلف زي السرب
  dabbour: { stop: 90, col: [1, .78, .06], hot: [1, .98, .6], along: .3, speed: 470, spread: 1.1, drag: 1.5, grav: -90, swirl: 5.5, size: .62, wave: .24, life: 1.05, flash: { size: .72, star: 'starB', side: 'muzzleC', smoke: .3 }, trace: { w: 3.5, len: .36, life: .07, col: [1, .9, .35] } },
  // Pump Shotgun: انفجار عريض قطعه كبيرة
  hoga: { stop: 115, col: [1, .34, .08], hot: [1, .86, .5], along: .28, speed: 1250, spread: .9, drag: 3.1, grav: 760, size: 1.75, wave: .05, life: .85, flash: { size: 1.75, star: 'starC', side: 'muzzleB', smoke: 1, fire: 1 }, trace: { w: 3, len: .3, life: .075, col: [1, .7, .35], fan: 6 } },
  // Bolt-Action: خط اختراق طويل، والجسم بيتشد شرايط رفيعة وراه
  saqr: { stop: 120, col: [.36, .80, 1], hot: [.95, 1, 1], along: 1, speed: 2300, spread: .1, drag: 2.7, stretch: 7.5, size: .72, wave: .2, life: .7, flash: { size: 1.5, star: 'starB', side: 'muzzleA', smoke: .8, brake: 1 }, trace: { w: 8, len: .85, life: .3, col: [.62, .92, 1], wake: 1 } },
  // LMG: بيتهدّ من فوق لتحت زي حيطة سخنة
  gabbar: { stop: 110, col: [1, .44, .2], hot: [1, .82, .62], along: .2, speed: 210, spread: 1, drag: .7, grav: 1350, size: 1.4, wave: .42, top: 1, life: .95, flash: { size: 1.3, star: 'starC', side: 'muzzleB', smoke: .9, fire: 1 }, trace: { w: 6.5, len: .5, life: .09, col: [1, .55, .22] } },
  // XD Mod.2: الجسم بيتسحب لنقطة السم وبعدين بيفرقع
  ladgha: { stop: 90, col: [.56, 1, .28], hot: [.96, 1, .8], implode: 1, speed: 760, spread: .3, drag: 2.6, grav: 260, size: .95, wave: .1, life: .95, flash: { size: .7, star: 'starA', side: 'muzzleC', smoke: .25 }, trace: { w: 3.5, len: .34, life: .07, col: [.84, 1, .55] } },
};
RECIPE.frag = { ...RECIPE.hoga, col: [1, .5, .1] };
export const recipe = w => RECIPE[w] || RECIPE.kaser;
export const ZONES = { head: [1, .24, .1], body: [1, .95, .86], limb: [.86, .9, .94], shield: [.2, .95, .86] };
