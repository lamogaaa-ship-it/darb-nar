// أماكن ملحقات التطبيق على كل سلاح: أرقام بس، بالمتر في مساحة السلاح (الماسورة -z، فوق +y، نفس manifest.js). kit.mjs بيكتبها في الـmanifest الخاص.
import { GUNS } from '../../js/viewmodel/manifest.js';
export const NAMES = { far: 'منظار بعيد', holo: 'منظار هولو', comp: 'موازن', crown: 'تاج', brake: 'كابح', mute: 'كاتم قصير', long: 'كاتم طويل', laser: 'ليزر', torch: 'كشاف', bear: 'دبدوب', chip: 'جهاز صغير', star: 'نجمة' };
export const CREDIT = { what: 'ملحقات الأسلحة: Accessory Kit', by: 'CuiGames (@GodTrigger0)', url: 'https://cuigames.itch.io/accessory-kit', changed: true };
const L = Math.PI / 2, at = (id, z, dy = 0) => { const m = GUNS[id].muzzle; return [m[0], +(m[1] + dy).toFixed(4), +(m[2] + z).toFixed(4)]; }, ends = (id, z, only) => Object.fromEntries(only.map(k => [k, { at: at(id, z) }]));
// الخانات: sight منظار، muzzle فوهة، side جنب، charm تعليقة. base = المتركّب لوحده في التطبيق من غير اختيار
// drop: [x0,x1,y0,y1,z0,z1] أي قطعة متصلة من السلاح ليها نقطة جوه الصندوق ده بتتشال (المنظار الأصلي). axis: محور العين وآخر المنظار من ناحيتها
export const FIT = {
  saqr: { base: { sight: 'far' }, sight: { far: { at: [-.005, .0905, -.095], s: .92, drop: [-.06, .06, .105, .2, -.2, .06] } }, side: { laser: { at: [-.031, .068, -.25], rot: [0, 0, L], s: .62 }, torch: { at: [-.031, .068, -.25], rot: [0, 0, L], s: .62 } } },
  kaser: { base: {}, sight: { holo: { at: [0, .1516, -.1], s: 1.12, drop: [-.06, .06, .156, .25, -.2, 0] } }, muzzle: ends('kaser', .012, ['comp', 'crown', 'brake', 'mute', 'long']), side: { laser: { at: [-.028, .11, -.44], rot: [0, 0, L], s: .62 }, torch: { at: [-.028, .11, -.43], rot: [0, 0, L], s: .62 } } },
  dabbour: { base: {}, muzzle: ends('dabbour', .086, ['mute']) },
  hoga: { base: {}, muzzle: ends('hoga', .108, ['mute']) },
  gabbar: { base: {}, muzzle: ends('gabbar', .012, ['comp', 'crown', 'brake', 'mute', 'long']) },
  ladgha: { base: {}, muzzle: ends('ladgha', .003, ['mute', 'long']) },
};
// التعليقة: من حلقة على شمال السلاح (ناحية اللاعب). len طول الحبل لحد نص الوزن، للبندول
for (const [id, p] of Object.entries({ saqr: [-.026, .05, -.09], kaser: [-.028, .075, -.2], dabbour: [-.026, .06, -.12], hoga: [-.024, .03, -.1], gabbar: [-.046, .1, -.07], ladgha: [-.024, .05, -.15] })) FIT[id].charm = Object.fromEntries(['bear', 'chip', 'star'].map(k => [k, { at: p, s: id === 'ladgha' ? 1 : 1.35 }]));
