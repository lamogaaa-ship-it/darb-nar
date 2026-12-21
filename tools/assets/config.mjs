// إعدادات كل سلاح: الفريمات متراجعة بالعين من strips (review.mjs)، مش من صفحات المصدر. 30 فريم/ث.
// clips: مقاطع [من, إلى] بتتلزق في بعض، وx = عدد الفريمات اللي بتدوب بين المقطعين.
const hot = '#ff5a1f';
export const SRC = process.env.DN_ASSETS || `${process.env.HOME}/Projects/darb-nar-assets`;
export const GUNS = {
  // بندقية Cransh. skip = الكاتم اتشال. furn وdrop = قطع بعدد مثلثاتها في الأصل (الرملي: الكعب والجسم التحتاني والدرع الأمامي. المتشال: إزاز المنظار). portRaw وsightRaw بإحداثيات الأصل
  kaser: {
    src: 'new/rifle_kaser_cransh.glb', skinned: true, auto: true, level: true, root: 'ACRRifle_058', parts: { Body: 'ACRRifle_058', Bolt: 'Rif_059', Trigger: 'Trigger_060', Mag: 'Pmag_061' }, mag: 'Mag', bolt: 'Bolt', brass: [], skip: ['Silencer'],
    furn: { Rifle: [1410, 1114, 866] }, drop: { Scope: [4, 2] }, atlas: { size: [1536, 1024], at: { Rifle: [0, 0, 1024], Scope: [1024, 0, 512], Pmag: [1024, 512, 512] } }, portRaw: [-.085, .147, .325], sightRaw: [-.0525, .2315, .286],
    anim: { idle: 'Armature|Arms_FPS_Anim_Idle', fire: 'Armature|Arms_FPS_Anim_Shoot', reload: 'Armature|Arms_FPS_Anim_Reload_Fast', reloadFull: 'Armature|Arms_FPS_Anim_Reload_Fast', draw: 'Armature|Arms_FPS_Anim_Draw', inspect: 'Armature|Arms_FPS_Anim_rifle_inspect', run: 'Armature|Arms_FPS_Anim_Run' },
    clips: { idle: [[0, 39]], fire: [[0, 9]], reload: [[0, 49]], reloadFull: { seg: [[0, 41]], rack: { fade: 5, open: 1.2, rot: [1.6, -.4, -1], hook: [-.004, 0, -.02], pull: .085, tilt: -.16 } }, draw: [[0, 17]], hide: 'drop', inspect: [[0, 79]], run: [[0, 19]] }, rate: { fire: 60 },
    metal: { to: '#33373c', k: 1 }, wood: { to: '#8f774e', k: .7 },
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
    src: 'new/pistol_ladgha_cransh.glb', skinned: true, auto: true, level: true, tris: 9000, root: 'PBody_058', parts: { Body: 'PBody_058', Bolt: 'Rif_059', Mag: 'Pmag_061' }, mag: 'Mag', bolt: 'Bolt', brass: [],
    anim: { idle: 'Armature|FPS_Pistol_Idle', fire: 'Armature|FPS_Pistol_Fire', reload: 'Armature|FPS_Pistol_Reload_easy', reloadFull: 'Armature|FPS_Pistol_Reload_full', run: 'Armature|FPS_Pistol_Walk' },
    clips: { idle: [[0, 39]], fire: [[0, 14]], reload: [[0, 39]], reloadFull: [[0, 48]], draw: 'rise', hide: 'drop' }, rate: { fire: 60 },
    red: true, portAt: [.016, .084, -.034], metal: { to: '#4a4f55', k: 1 }, wood: { to: hot, k: 1 },
  },
  saqr: {
    src: 'sniper_saqr_source.glb', skinned: true, root: 'Body_057', parts: { Body: 'Body_057', Trigger: 'Trigger_058', Bolt: 'Bolt_059', Mag: 'Mag_060' }, mag: 'Mag', bolt: 'Bolt', brass: [],
    anim: { idle: 'Rig|SRifle_Idle', fire: 'Rig|SRifle_Shot_nosight', reload: 'Rig|SRifle_Reload', reloadFull: 'Rig|SRifle_Reload_Full' },
    clips: { idle: [[0, 90]], fire: [[0, 50]], reload: [[0, 95]], reloadFull: [[0, 142]], draw: 'rise', hide: 'drop' },
    metal: { to: '#373c40', k: 1 }, wood: { to: '#5f6a45', k: .55 }, tris: 11500,
  },
};
// النادرين (ت6): بيتبنوا بـ`node tools/assets/build.mjs rare` لـmanifest لوحده (js/viewmodel/manifest-rare.js). أرقامهم في js/weapons.js LOOT_GUNS، وgun.js بيحمّلهم من اللوت بس
export const RARE = {
  sahm: { // M4. خط زمني واحد، وكل حركة ليها وقتها فيه
    src: 'new/rifle_m4_barcodegames.glb', q: 79, level: true, even: true, auto: true, root: 'Main_j_049', parts: { Body: 'Main', Bolt: 'Bolt', Catch: 'BoltCatch', Trigger: 'Trigger', Safety: 'Safety', Mag: 'Mag1' }, mag: 'Mag', bolt: 'Bolt', brass: [],
    atlas: { size: [1280, 1024], at: { M4_D: [0, 0, 1024], Bullet5_56x45mm_D: [1024, 0, 256] } },
    anim: { idle: 'Draw', fire: 'Fire', reload: 'Reload', reloadFull: 'Reload_Empty', draw: 'Draw', hide: 'Holster' },
    clips: { idle: [[300, 300]], fire: [[226, 250]], reload: [[1, 110]], reloadFull: [[111, 225]], draw: [[269, 300]], hide: [[251, 268]] },
    metal: { to: '#272b30', k: 1 }, wood: { to: '#8f774e', k: .7 },
  },
  zelzal: { // AK-74M
    src: 'new/rifle_ak74m_lokitoblu.glb', q: 79, sightMid: true, without: ['Round'], skinned: true, even: true, level: true, auto: true, arms: /^Object_[0-2]$/, root: 'Gun_56', parts: { Body: 'Gun_56', Mag: 'Magazine_51', Trigger: 'Shot_52', Bolt: 'Slide_53', Rear: 'Movement_54', Round: 'Bullet_single_55' }, mag: 'Mag', bolt: 'Bolt', brass: ['Round'], tris: 11500,
    anim: { idle: 'Idle', fire: 'Shot', reload: 'Reload_Fast', reloadFull: 'Reload_Complete', draw: 'Draw', hide: 'Not_Draw' },
    clips: { idle: [[0, 80]], fire: [[0, 15]], reload: [[0, 53]], reloadFull: [[0, 85]], draw: [[0, 15]], hide: [[0, 10]] }, rate: { fire: 60 },
    metal: { to: '#33373c', k: 1 }, wood: { to: '#6e3a22', k: .7 },
  },
};
export const NADE_SRC = 'new/grenade_frag_firewarden.glb';
export const THROW = { src: 'arms_throw_source.glb', clips: { throw: [[0, 30]] } };
export const ARMS = { src: 'new/rifle_kaser_cransh.glb', tris: 7000 };  // الإيدين الموحّدة لكل الأسلحة: جوانتي وكُم Cransh الخاكي
export const SIZE = .1425;     // مقاس الكف بالمتر (عقلتين الوسطى + عرض الكف). كل سلاح بيتكبّر لحد ما كفّه يبقى كده، فالمقياس واحد
export const HOT = hot;
