// القنابل والفرق: كل أرقامهم هنا.
export const FRAG = { name: 'M67', r: 4.5, dmg: 120, fuse: 1.2, far: 6 };   // far: بتقع على كام متر لو مفيش حد تحت العلامة
export const SMOKE = { name: 'دخان', ms: 8000 };
export const FLASH = { name: 'فلاش', r: 7, ms: 2600, fuse: .9, far: 6 };
export const KITS = ['smoke', 'flash'];                                         // المعدّة اللي بيختارها مع القنبلة
export const STOCK = { duel: { frag: 1, smoke: 1, flash: 1 }, solo: { frag: 2, smoke: 1, flash: 2 } };  // بترجع كاملة بعد كل وقعة
// الحماية ليها تمن: ads مضاعف وقت التصويب، وsway مضاعف التمايل. لحد المرحلة 6 الكل لابس mid
export const VESTS = { light: { name: 'خفيفة', sh: 25, ads: .88, sway: .85 }, mid: { name: 'متوسطة', sh: 50, ads: 1, sway: 1 }, heavy: { name: 'تقيلة', sh: 75, ads: 1.2, sway: 1.3 } };
export const TEAMS = [{ name: 'برتقالي', color: '#ff5a1f' }, { name: 'أزرق', color: '#1f6fff' }];
export const blast = d => d >= FRAG.r ? 0 : Math.max(0, Math.min(90, Math.round(FRAG.dmg * (1 - d / FRAG.r))));
export const dazzle = d => d >= FLASH.r ? 0 : Math.max(.25, Math.min(1, 1.15 - d / FLASH.r));       // قوة الفلاش 0..1 حسب المسافة
// اللوت (PLAY_PLAN 5.1 و5.4): الإنزال والصناديق والقوى المؤقتة. أرقام بداية، والتجربة على موبايل حقيقي هي الحكم. الحَكَم بيقراها، والواجهة والمؤثرات كمان
// areas: أقصى خطوات حسب المكان اللي صاحب الغرفة اختاره (الافتراضي room)، والإنزال بين نصّه وآخره. behind: الفريق المتأخر أقرب بخطوتين، وmin أقل حاجة
// first وevery: إمتى الصندوق الجاي (مللي، بين رقمين). cone: درجات حوالين الاتجاه الخطوة فيها بتتحسب. open: تثبيت العلامة عشان يتفتح. rate: أقصى خطوات في الثانية عند الحَكَم
export const DROPS = { areas: { room: 4, flat: 8, open: 15 }, area: 'room', behind: 2, min: 2, first: [40000, 55000], every: [60000, 90000], cone: 35, aim: 20, open: 2000, rate: 3, slack: 1500 };
// الصناديق: وزن كل درجة ندرة واللي ممكن يبقى جواها. السلاح النادر مابيطلعش غير لما يبقى في weapons.js
export const BOXES = { common: { w: 60, has: ['ammo', 'plate', 'med'] }, rare: { w: 30, has: ['nades', 'scout', 'plate'] }, epic: { w: 10, has: ['double', 'mask', 'sahm', 'zelzal'] } };
// اللي بيتدّي: plate درع زيادة لحد سترته، med إسعاف، nades قنبلة ومعدّة. القوى المؤقتة بالمللي، وdouble مضاعف ضرر السلاح
export const GIFTS = { plate: 25, med: 1, frag: 1, tac: 1 };
export const POWERS = { double: { ms: 15000, k: 2 }, scout: { ms: 8000 }, mask: { ms: 6000 } };
