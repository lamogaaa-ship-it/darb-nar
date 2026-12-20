// إعدادات كل سلاح: الفريمات متراجعة بالعين من strips (review.mjs)، مش من صفحات المصدر. 30 فريم/ث.
// clips: مقاطع [من, إلى] بتتلزق في بعض، وx = عدد الفريمات اللي بتدوب بين المقطعين.
const hot = '#ff5a1f';
export const SRC = process.env.DN_ASSETS || `${process.env.HOME}/Projects/darb-nar-assets`;
export const GUNS = {
  kaser: {
    src: 'rifle_kaser_source.glb', root: 'rifle', mat: 'rifle', mag: 'clip', bolt: 'bolt', brass: ['shell', 'bullet'],
    clips: { idle: [[0, 0]], fire: [[0, 9]], reload: [[9, 58], [88, 100]], reloadFull: [[9, 100]], draw: [[111, 149]], hide: [[101, 111]] }, x: { reload: 7 },
    metal: { to: '#3c4147', k: 1 }, wood: { to: '#8f774e', k: .7 },
  },
  dabbour: {
    src: 'smg_dabbour_source.glb', root: 'smg', mat: 'material', mag: 'mag', bolt: 'bolt', brass: ['bullet'],
    clips: { idle: [[208, 238]], fire: [[0, 8]], reload: [[88, 148]], reloadFull: [[8, 88]], draw: [[160, 206]], hide: [[148, 160]] },
    metal: { to: '#33373c', k: 1 }, wood: { to: '#d9a01c', k: .7 },
  },
  hoga: {
    src: 'shotgun_hoga_source.glb', root: 'shotgun', mat: 'shotgun', mag: 'slug', bolt: 'pump', pump: true, cue: { reload: { magIn: [.296, .634] }, reloadFull: { magIn: [.25, .535] } }, brass: ['slug'],
    clips: { idle: [[102, 124]], fire: [[0, 26]], reload: [[26, 59], [36, 73]], reloadFull: [[26, 59], [36, 72], [10, 26]], draw: [[82, 102]], hide: [[74, 82]] }, x: { reloadFull: [0, 4] },
    metal: { to: '#3a3e42', k: 1 }, wood: { to: '#8c2f16', k: .8 },
  },
  gabbar: {
    cue: { reload: { bolt: [.13, .9] }, reloadFull: { bolt: [.13, .9] } }, src: 'lmg_gabbar_source.glb', root: 'LMG', mat: 'material', mag: 'mag', bolt: 'handle', brass: ['bullet'], small: ['bulletholder', 220],
    clips: { idle: [[378, 425]], fire: [[0, 10]], reload: [[11, 164]], reloadFull: [[165, 318]], draw: [[331, 377]], hide: [[319, 330]] },
    metal: { to: '#4b525a', k: 1 }, wood: { to: '#1d2023', k: .6 }, box: { to: '#7a2c20', k: .45 }, gabbar: true,
  },
  ladgha: {
    src: 'pistol_ladgha_source.glb', root: 'pistol1', mat: 'pistol1', mag: 'clip', bolt: 'bolt', brass: ['bullet'],
    clips: { idle: [[168, 192]], fire: [[0, 10]], reload: [[10, 57]], reloadFull: [[66, 126]], draw: [[138, 168]], hide: [[126, 138]] },
    metal: { to: '#83888e', k: 1 }, wood: { to: '#a3241a', k: .75 },
  },
  saqr: {
    src: 'sniper_saqr_source.glb', skinned: true, root: 'Body_057', parts: { Body: 'Body_057', Trigger: 'Trigger_058', Bolt: 'Bolt_059', Mag: 'Mag_060' }, mag: 'Mag', bolt: 'Bolt', brass: [],
    anim: { idle: 'Rig|SRifle_Idle', fire: 'Rig|SRifle_Shot_nosight', reload: 'Rig|SRifle_Reload', reloadFull: 'Rig|SRifle_Reload_Full' },
    clips: { idle: [[0, 90]], fire: [[0, 50]], reload: [[0, 95]], reloadFull: [[0, 142]], draw: 'rise', hide: 'drop' },
    metal: { to: '#373c40', k: 1 }, wood: { to: '#5f6a45', k: .55 }, tris: 11500,
  },
};
export const THROW = { src: 'arms_throw_source.glb', clips: { throw: [[0, 30]] } };
export const ARMS = { src: 'new/rifle_kaser_cransh.glb', tris: 7000 };  // الإيدين الموحّدة لكل الأسلحة: جوانتي وكُم Cransh الخاكي
export const SIZE = .1425;     // مقاس الكف بالمتر (عقلتين الوسطى + عرض الكف). كل سلاح بيتكبّر لحد ما كفّه يبقى كده، فالمقياس واحد
export const HOT = hot;
