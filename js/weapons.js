// أسلحة «ضرب نار»: كل الأرقام هنا، أي تعديل توازن يبقى من الملف ده بس.
// len = طول السلاح على الشاشة، paint = ألوان أجزاء الموديل بالترتيب.
// grip/hold/magAt = مسكة إيد الزناد والإيد الساندة ومكان الخزنة، مقاسة من الموديل (الشرح في hands.js). شكل بس، مالهاش دعوة بالتوازن.
export const WEAPONS = [
  { id: 'kaser', name: 'كاسر', kind: 'بندقية هجومية', dmg: 19, rpm: 600, auto: true, mag: 30, reload: 1.9, reloadFull: 2.4, spread: .010, range: 22, zoom: 1.6, kick: .9, len: .78,
    paint: ['#c9a46a', '#2b2f33', '#17191c'], snd: { body: 170, crack: 2600, len: .16, boom: .75 }, bars: [62, 72, 70],
    grip: { p: [-.01, .011], t: 22, hw: .013, hd: .038, s: 1.28, k: 95, w: [.04, -.03, .115], e: [.16, -.36, .6], tr: [.05, -.082], th: [15, .1] },
    hold: { p: [.058, -.421], t: 0, hw: .025, hd: .026, s: 1.15, k: 106, w: [-.055, .02, -.33], e: [-.26, -.36, .3], th: [15, .1] }, magAt: [0, -.04, .136] },
  { id: 'dabbour', name: 'دبّور', kind: 'رشاش خفيف', dmg: 13, rpm: 850, auto: true, mag: 32, reload: 1.6, reloadFull: 2.1, spread: .020, range: 11, zoom: 1.4, kick: .55, len: .6,
    paint: ['#1b1d20', '#1b1d20', '#e2b21b', '#33373b'], snd: { body: 230, crack: 3400, len: .1, boom: .45 }, bars: [42, 95, 36],
    grip: { p: [-.015, .007], t: 20, hw: .015, hd: .022, s: 1, k: 95, w: [.025, -.035, .085], e: [.14, -.36, .55], tr: [.022, -.056], th: [15, .1] },
    hold: { p: [.09, -.22], t: 90, hw: .024, hd: .033, s: 1, k: 200, w: [-.07, .02, -.15], e: [-.26, -.36, .4], th: [108, .1], tu: -.016 }, magAt: [0, -.09, -.125] },
  { id: 'hoga', name: 'هوجة', kind: 'شوتجن', dmg: 11, pellets: 8, rpm: 75, auto: false, mag: 6, reload: 2.4, reloadFull: 2.6, spread: .060, range: 6, zoom: 1.25, kick: 2.2, len: .95,
    paint: ['#1c1e20', '#4b5055', '#8a3b1c', '#a5522a'], snd: { body: 105, crack: 1700, len: .34, boom: 1.25 }, bars: [94, 18, 20],
    grip: { p: [-.01, -.01], t: 55, hw: .014, hd: .027, s: .95, k: 95, w: [.035, -.02, .09], e: [.16, -.36, .55], tr: [-.03, -.07], th: [15, .1] },
    hold: { p: [.011, -.345], t: 90, hw: .019, hd: .034, s: 1, k: 200, w: [-.07, -.06, -.28], e: [-.28, -.42, .3], th: [108, .1], tu: -.016 }, magAt: [0, -.04, -.14] },
  { id: 'saqr', name: 'صقر', kind: 'قناصة', dmg: 75, rpm: 45, auto: false, mag: 5, reload: 2.8, reloadFull: 3.6, spread: .002, range: 70, zoom: 4, scope: true, kick: 2.6, len: 1.12,
    paint: ['#3a3f44', '#7fd0ff', '#24272a', '#1a1c1e', '#6f7a55'], snd: { body: 85, crack: 2100, len: .5, boom: 1.4 }, bars: [100, 10, 100],
    grip: { p: [-.022, .004], t: 8, hw: .013, hd: .018, s: .95, k: 95, w: [.052, -.045, .085], e: [.16, -.36, .55], tr: [.002, -.044], th: [20, .1] },
    hold: { p: [.045, -.33], t: 90, hw: .012, hd: .027, s: 1, k: 200, w: [-.07, -.03, -.27], e: [-.28, -.42, .3], th: [108, .1], tu: -.016 }, magAt: [0, -.03, -.13] },
  { id: 'gabbar', name: 'جبّار', kind: 'رشاش تقيل', dmg: 17, rpm: 680, auto: true, mag: 75, reload: 3.9, reloadFull: 4.6, spread: .018, range: 24, zoom: 1.5, kick: 1.15, heat: .022, drum: true, len: .95,
    paint: ['#565d63', '#1a1c1f', '#7c2f22'], snd: { body: 130, crack: 2000, len: .18, boom: 1 }, bars: [58, 80, 74],
    grip: { p: [.008, -.003], t: 32, hw: .022, hd: .027, s: 1.05, k: 106, w: [.025, -.02, .09], e: [.14, -.36, .6], tr: [.055, -.068], th: [15, .1] },
    hold: { p: [.117, -.315], t: 90, hw: .027, hd: .026, s: 1.05, k: 186, w: [-.09, .05, -.25], e: [-.3, -.36, .3], th: [108, .1], tu: -.016 }, magAt: [0, -.12, -.16] },
  { id: 'ladgha', name: 'لدغة', kind: 'مسدس', dmg: 22, rpm: 320, auto: false, mag: 14, reload: 1.1, reloadFull: 1.6, spread: .007, range: 16, zoom: 1.3, kick: 1.1, len: .33,
    paint: ['#b9bec3', '#1a1c1e', '#2c3034', '#b3261a'], snd: { body: 210, crack: 3000, len: .12, boom: .6 }, bars: [50, 45, 46], side: true,
    grip: { p: [-.012, .002], t: 18, hw: .028, hd: .039, s: 1.08, k: 88, pa: 66, w: [.012, -.035, .115], e: [.14, -.38, .55], tr: [.036, -.074], th: [10, .1] },
    hold: { p: [-.036, .01], t: 18, hw: .047, hd: .055, s: 1.08, k: 100, w: [-.066, -.075, .1], e: [-.2, -.42, .5], th: [66, .1, 1], tu: .006 }, magAt: [0, -.09, .03] },
];
export const byId = Object.fromEntries(WEAPONS.map(w => [w.id, w]));
export const SIDEARM = 'ladgha';
export const ZONE = { head: 1.8, body: 1, limb: .75 };

// نفس الحسبة بتشتغل عند صاحب الغرفة وفي التدريب
export function damage(w, zone, dist, pellets = 1) {
  const far = dist <= w.range ? 1 : Math.max(.35, 1 - (dist - w.range) / (w.range * 1.6));
  return Math.max(1, Math.round(w.dmg * Math.min(pellets, w.pellets || 1) * (ZONE[zone] || 1) * far));
}
