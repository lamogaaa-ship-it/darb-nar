// أسلحة «ضرب نار»: كل الأرقام هنا، أي تعديل توازن يبقى من الملف ده بس.
// len = طول السلاح على الشاشة، paint = ألوان أجزاء الموديل بالترتيب.
export const WEAPONS = [
  { id: 'kaser', name: 'كاسر', kind: 'بندقية هجومية', dmg: 19, rpm: 600, auto: true, mag: 30, reload: 1.9, spread: .010, range: 22, zoom: 1.6, kick: .9, len: .78,
    paint: ['#c9a46a', '#2b2f33', '#17191c'], snd: { body: 170, crack: 2600, len: .16, boom: .75 }, bars: [62, 72, 70] },
  { id: 'dabbour', name: 'دبّور', kind: 'رشاش خفيف', dmg: 13, rpm: 850, auto: true, mag: 32, reload: 1.6, spread: .020, range: 11, zoom: 1.4, kick: .55, len: .6,
    paint: ['#1b1d20', '#1b1d20', '#e2b21b', '#33373b'], snd: { body: 230, crack: 3400, len: .1, boom: .45 }, bars: [42, 95, 36] },
  { id: 'hoga', name: 'هوجة', kind: 'شوتجن', dmg: 11, pellets: 8, rpm: 75, auto: false, mag: 6, reload: 2.4, spread: .060, range: 6, zoom: 1.25, kick: 2.2, len: .95,
    paint: ['#1c1e20', '#4b5055', '#8a3b1c', '#a5522a'], snd: { body: 105, crack: 1700, len: .34, boom: 1.25 }, bars: [94, 18, 20] },
  { id: 'saqr', name: 'صقر', kind: 'قناصة', dmg: 75, rpm: 45, auto: false, mag: 5, reload: 2.8, spread: .002, range: 70, zoom: 4, scope: true, kick: 2.6, len: 1.12,
    paint: ['#3a3f44', '#7fd0ff', '#24272a', '#1a1c1e', '#6f7a55'], snd: { body: 85, crack: 2100, len: .5, boom: 1.4 }, bars: [100, 10, 100] },
  { id: 'gabbar', name: 'جبّار', kind: 'رشاش تقيل', dmg: 17, rpm: 680, auto: true, mag: 75, reload: 3.9, spread: .018, range: 24, zoom: 1.5, kick: 1.15, heat: .022, drum: true, len: .95,
    paint: ['#565d63', '#1a1c1f', '#7c2f22'], snd: { body: 130, crack: 2000, len: .18, boom: 1 }, bars: [58, 80, 74] },
  { id: 'ladgha', name: 'لدغة', kind: 'مسدس', dmg: 22, rpm: 320, auto: false, mag: 14, reload: 1.1, spread: .007, range: 16, zoom: 1.3, kick: 1.1, len: .33,
    paint: ['#b9bec3', '#1a1c1e', '#2c3034', '#b3261a'], snd: { body: 210, crack: 3000, len: .12, boom: .6 }, bars: [50, 45, 46], side: true },
];
export const byId = Object.fromEntries(WEAPONS.map(w => [w.id, w]));
export const SIDEARM = 'ladgha';
export const ZONE = { head: 1.8, body: 1, limb: .75 };

// نفس الحسبة بتشتغل عند صاحب الغرفة وفي التدريب
export function damage(w, zone, dist, pellets = 1) {
  const far = dist <= w.range ? 1 : Math.max(.35, 1 - (dist - w.range) / (w.range * 1.6));
  return Math.max(1, Math.round(w.dmg * Math.min(pellets, w.pellets || 1) * (ZONE[zone] || 1) * far));
}
