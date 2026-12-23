// أيقونات الواجهة من رسمنا: خيال الأسلحة الستة، ورسمة الجسم اللي بتنوّر مكان الإصابة، وأيقونات صغيرة.
// الكل SVG بـcurrentColor (بيتلوّن من CSS). الحجم كله أقل من 10KB. مفيش صور خارجية ولا ماركات.
// الأسلحة بالماسورة ناحية الشمال والكعب ناحية اليمين، viewBox 64x24.

export const GUN_SHAPES = {
  // ACR: بندقية هجومية بخزنة منحنية وكعب
  kaser: '<rect x="1" y="8.6" width="14" height="1.8"/><rect x="1" y="7.8" width="3" height="3.4"/><path d="M11 8.6h1.6V6.2h-1z"/><rect x="14" y="7.6" width="16" height="4.6" rx="1"/><rect x="14" y="6.4" width="14" height="1.2"/><rect x="30" y="6.4" width="17" height="6.8" rx="1"/><rect x="33" y="4.6" width="12" height="1.8"/><path d="M47 7.4h15l1 8.2-16-2.8z"/><path d="M43 13h5l-1.6 8h-4.4z"/><path d="M31 12.6h6l2.6 8.2-4.8 1.4z"/>',
  // SMG: رشاش خفيف بخزنة طويلة مستقيمة وكعب سلك
  dabbour: '<rect x="1" y="9" width="5.4" height="1.8"/><rect x="6" y="7" width="34" height="5.6" rx="1"/><rect x="10" y="5.4" width="22" height="1.6"/><rect x="22" y="12.2" width="4.6" height="10.6" rx=".6"/><path d="M33 12.2h4.4L36 20h-4.6z"/><rect x="40" y="7.4" width="22" height="1.6"/><rect x="40" y="13.4" width="22" height="1.6"/><rect x="60.4" y="7.4" width="1.8" height="7.6"/>',
  // Pump Shotgun: شوتجن بماسورة طويلة وأنبوبة دبش وكعب خشب
  hoga: '<rect x="1" y="7.4" width="37" height="1.9"/><rect x="5" y="10.2" width="32" height="1.6"/><rect x="16" y="9.4" width="12" height="3.6" rx="1.2"/><rect x="37" y="6" width="12" height="7" rx="1"/><path d="M49 6.6l13 2 1 7.4-14-3.4z"/><path d="M43.6 13h4.4l-1.6 6.6H42z"/>',
  // Bolt-Action: قناصة بعدسة فوقها وماسورة طويلة وعمود ثنائي
  saqr: '<rect x="0" y="10.4" width="23" height="1.4"/><rect x="0" y="9.4" width="3.6" height="3.4"/><rect x="22" y="8.4" width="24" height="5" rx="1"/><rect x="17" y="3.6" width="26" height="3.4" rx="1.7"/><rect x="15" y="3" width="3" height="4.8" rx=".8"/><rect x="41" y="2.6" width="3.8" height="5.4" rx=".8"/><rect x="23" y="6.8" width="2" height="1.8"/><rect x="36" y="6.8" width="2" height="1.8"/><path d="M46 8.4l16 1.2v6.9l-16-3.1z"/><rect x="30" y="13.4" width="5" height="5" rx=".6"/><path d="M40 13.4h4.4L42.6 20H39z"/><path d="M8 11.8h1.6l-3.2 7.8H4.8zM12 11.8h1.6l3.2 7.8h-1.6z"/>',
  // LMG: رشاش تقيل بطبلة دايرية وماسورة بحاجز
  gabbar: '<rect x="1" y="9" width="12" height="1.8"/><rect x="10" y="7.4" width="16" height="4.8" rx="1"/><rect x="26" y="6.6" width="19" height="6.6" rx="1"/><rect x="28" y="4.4" width="12" height="1.8" rx=".9"/><path d="M45 7l17 1 1 7-18-2.4z"/><path d="M44 13h4.4L47 20h-4z"/><path fill-rule="evenodd" d="M33 9.8a6.2 6.2 0 1 0 0 12.4 6.2 6.2 0 0 0 0-12.4zM33 13.8a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4z"/>',
  // M4: كاربين قصير: سكة مسطّحة فوق، كمامة، ماسورة بخيال حارس، خزنة مستقيمة مايلة، وكعب قصير قابل للطي
  sahm: '<rect x="1" y="8.2" width="2.2" height="3"/><rect x="3.8" y="8.2" width="2.2" height="3"/><rect x="5.6" y="9" width="8" height="1.6"/><path d="M12.6 9V5.4h1.8V9z"/><rect x="13.4" y="7.6" width="16" height="5" rx="1.2"/><rect x="16" y="12.6" width="11" height="1.4" rx=".6"/><rect x="29" y="6.4" width="19" height="6.8" rx="1"/><rect x="22" y="5.4" width="26" height="1.2" rx=".5"/><path d="M38 5.4V3.4h7.4v2z"/><path d="M33 13.2h6l1.8 8.8h-6z"/><path d="M43.6 13.2h4.4l-1.8 7.2h-3.8z"/><rect x="48" y="7.8" width="6" height="3" rx=".6"/><path d="M54 7.4h6.2l3 1.4-.8 5.6-1.6 1H54z"/><rect x="62" y="8.6" width="1.6" height="5.8" rx=".5"/>',
  // AK-74M: بماسورة وكاتم لهب، ومسمار الشعيرة، وأنبوبة غاز فوق المقدّمة، وخزنة مقوّسة كبيرة بتنحني لقدّام، وكعب بوليمر رفيع
  zelzal: '<rect x="1" y="7.8" width="1.8" height="4"/><rect x="3.4" y="7.8" width="1.8" height="4"/><rect x="5" y="9" width="12" height="1.6"/><path d="M14.6 11.6V7.2h2.6v4.4z"/><path d="M15.4 7.2V4.8h1.2v2.4z"/><rect x="17" y="6.2" width="18" height="2.4" rx="1.2"/><rect x="19" y="8.6" width="15" height="4.4" rx="1"/><rect x="34" y="6.4" width="17" height="6.8" rx="1"/><rect x="36" y="5" width="12" height="1.6" rx=".6"/><path d="M41 13.2h6l-.2 3.2c-.2 2.2-1.4 3.8-3.4 5l-4.2 1.8-1.2-2.2 3-1.6c1.4-.9 2.2-1.9 2.4-3.4z"/><path d="M49.6 13.2h3.8l2 7.4h-4.2z"/><path d="M51 7.8h7.4l4.8 1v1.6l-3.4 5.4H55.6l-4.6-3.6z"/>',
  // XD Mod.2: مسدس
  ladgha: '<rect x="16" y="5.8" width="32" height="5.2" rx="1.2"/><rect x="12.6" y="7.2" width="4.6" height="2.8" rx=".6"/><path d="M45 4.4h2.4v1.6H45zM17 4.6h2v1.4h-2z"/><path d="M22 11h24v2h-6l1.8 9.6H35l-3-8h-4.6v2H24l-2-2.6z"/>',
};
export const GUN_IDS = Object.keys(GUN_SHAPES);

// رسمة الجسم من ورا (يمين الشخص على يمين الصورة). لكل جزء اسم زي اللي في الحَكَم، وphone الموبايل في إيده.
const FIG = {
  head: '<circle data-p="head" cx="20" cy="9.5" r="7"/>',
  chest: '<path data-p="chest" d="M11.5 19.5h17a2.5 2.5 0 0 1 2.5 2.5v14.5H9V22a2.5 2.5 0 0 1 2.5-2.5z"/>',
  belly: '<path data-p="belly" d="M9.6 38h20.8v8.4a3 3 0 0 1-3 3H12.6a3 3 0 0 1-3-3z"/>',
  armL: '<path data-p="armL" d="M2.5 21.5a2.5 2.5 0 0 1 5 0V45a2.5 2.5 0 0 1-5 0z"/>',
  armR: '<path data-p="armR" d="M32.5 21.5a2.5 2.5 0 0 1 5 0V45a2.5 2.5 0 0 1-5 0z"/>',
  legL: '<path data-p="legL" d="M11 52h8v22.5a3 3 0 0 1-3 3h-2a3 3 0 0 1-3-3z"/>',
  legR: '<path data-p="legR" d="M21 52h8v22.5a3 3 0 0 1-3 3h-2a3 3 0 0 1-3-3z"/>',
  phone: '<rect data-p="phone" x="15" y="26" width="10" height="16" rx="2"/>',
};
// الجزء اللي بيتنوّر لو الحَكَم بعت zone بس من غير part
export const ZONE_PARTS = { head: ['head'], body: ['chest', 'belly', 'phone'], limb: ['armL', 'armR', 'legL', 'legR'] };
export const PART_NAMES = { head: 'الراس', chest: 'الصدر', belly: 'البطن', armL: 'الدراع الشمال', armR: 'الدراع اليمين', legL: 'الرجل الشمال', legR: 'الرجل اليمين', phone: 'الموبايل' };
export const bodySVG = cls => `<svg class="${cls || 'fig'}" viewBox="0 0 40 80" aria-hidden="true" focusable="false">${Object.values(FIG).join('')}</svg>`;

const L = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
export const ICONS = {
  shield: '<path d="M12 2.5 20 5.5v6.2c0 5-3.3 8.6-8 10.3-4.7-1.7-8-5.3-8-10.3V5.5z"/>',
  target: '<circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="2.6"/><circle cx="12" cy="12" r="2.4"/>',
  pin: '<path d="M12 2.5 21.5 12 12 21.5 2.5 12z" fill="none" stroke="currentColor" stroke-width="2.8"/>',
  arrow: '<path d="M12 2 20 18l-8-3.6L4 18z"/>',
  // التحكم
  fire: '<path d="M8.5 20.5V11c0-3.6 1.5-6.3 3.5-8 2 1.7 3.5 4.4 3.5 8v9.5z"/><path d="M8 22h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  aim: `<g ${L}><circle cx="12" cy="12" r="6.5"/><path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5"/></g>`,
  reload: `<g ${L}><path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5"/><path d="M20 3v4.5h-4.5"/></g>`,
  swap: `<g ${L}><path d="M4 8.5h14.5M15 5l3.5 3.5L15 12M20 15.5H5.5M9 12l-3.5 3.5L9 19"/></g>`,
  frag: '<path d="M9.6 2.5h4.6v2.2h3.3a2 2 0 0 1 2 2v3.8h-1.9V6.8h-3.4v1.1h-4.6z"/><path d="M11.9 8.8c3.9 0 6.3 2.8 6.3 6.5s-2.5 6.6-6.3 6.6-6.3-2.9-6.3-6.6 2.4-6.5 6.3-6.5z"/>',
  smoke: '<path d="M6.4 19.8a4.3 4.3 0 0 1-.6-8.5A5.1 5.1 0 0 1 15 8.6a4 4 0 0 1 4 6.2 2.9 2.9 0 0 1-1.4 5z"/><path d="M7 4.6c1.2-1.6 2.8-1.6 4 0s2.8 1.6 4 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  flash: '<path d="M12 1.8l2 5.6 5.4-2.6-2.6 5.4 5.6 2-5.6 2 2.6 5.4-5.4-2.6-2 5.6-2-5.6-5.4 2.6 2.6-5.4-5.6-2 5.6-2-2.6-5.4L10 7.4z"/>',
  med: '<path d="M9.2 3.5h5.6v5.7h5.7v5.6h-5.7v5.7H9.2v-5.7H3.5V9.2h5.7z"/>',
  // الشاشات
  pause: '<rect x="6" y="4.5" width="4.2" height="15" rx="1.5"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.5"/>',
  play: '<path d="M7.5 4.2c0-.8.9-1.3 1.6-.9l11 7.8c.6.4.6 1.3 0 1.7l-11 7.8c-.7.4-1.6-.1-1.6-.9z"/>',
  sliders: `<g ${L}><path d="M4 7h8M18 7h2M4 17h2M12 17h8"/><circle cx="15" cy="7" r="2.6"/><circle cx="9" cy="17" r="2.6"/></g>`,
  exit: `<g ${L}><path d="M14 4.5H7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h7M11 12h9M17 8.5l3.5 3.5-3.5 3.5"/></g>`,
  close: `<path ${L} d="M6 6l12 12M18 6 6 18"/>`,
  copy: `<g ${L}><rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 5.5a1.5 1.5 0 0 0-1.5-1.5H6A2 2 0 0 0 4 6v8a1.5 1.5 0 0 0 1.5 1.5"/></g>`,
  // الرئيسية والتجهيز
  vest: '<path fill-rule="evenodd" d="M7.4 2.6 4.8 5.2v5.2c0 1.1-.5 2-1.4 2.5v6.3c0 1.2.9 2.1 2.1 2.1h13c1.2 0 2.1-.9 2.1-2.1v-6.3c-.9-.5-1.4-1.4-1.4-2.5V5.2l-2.6-2.6C16.3 5.4 14.5 7.2 12 7.2S7.7 5.4 7.4 2.6zM3.4 11.6h17.2v1.3H3.4zm0 4.1h17.2V17H3.4z"/>',
  helmet: '<path d="M12 3.4c-5.2 0-8.9 3.7-8.9 8.9v2.9h5.3l1.5-2.7h8.6l2.5 1.2v-1.4c0-5.2-3.8-8.9-9-8.9z"/><path d="M3.3 16.7h6l-1.1 3.6c-2.8.2-4.7-1.2-4.9-3.6z"/>',
  check: `<path ${L} d="M5 12.5l4.5 4.5L19 7.5"/>`,
  gear: '<path fill-rule="evenodd" d="M10.2 2h3.6l.5 2.7 1.9.8L18.4 4 21 6.6l-1.5 2.2.8 1.9 2.7.5v1.6l-2.7.5-.8 1.9 1.5 2.2L18.4 20l-2.2-1.5-1.9.8-.5 2.7h-3.6l-.5-2.7-1.9-.8L5.6 20 3 17.4l1.5-2.2-.8-1.9L1 12.8v-1.6l2.7-.5.8-1.9L3 6.6 5.6 4l2.2 1.5 1.9-.8zM12 8.3a3.7 3.7 0 1 0 0 7.4 3.7 3.7 0 0 0 0-7.4z"/>',
  lock: `<path d="M6.5 10.5h11a1.5 1.5 0 0 1 1.5 1.5v7.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5V12a1.5 1.5 0 0 1 1.5-1.5z"/><path ${L} d="M8.3 10V7.2a3.7 3.7 0 0 1 7.4 0V10"/>`,
  next: `<path ${L} d="M15 4.5 7.5 12l7.5 7.5"/>`, back: `<path ${L} d="M9 4.5 16.5 12 9 19.5"/>`,
  // أوضاع اللعب: سيفين (دويل)، تلاتة (فرق)، علامة (الكل ضد الكل)، وشاخص (تدريب)
  'm-duel': '<path d="M3 2.5 8.2 4l8.4 8.8 1.7-1.7 1.3 1.3-2.3 2.7 4 4.2-2 2-4.2-4-2.7 2.3-1.3-1.3 1.7-1.7L4.5 8.2z"/><path d="M21 2.5 15.8 4l-2.6 2.7 3 3.1 3.3-1.6zM10.1 10l-2.7 2.8-1.7-1.7-1.3 1.3 2.3 2.7-4 4.2 2 2 4.2-4 2.7 2.3 1.3-1.3-1.7-1.7 2-2.1z"/>',
  'm-teams': '<circle cx="12" cy="7" r="3.2"/><path d="M6.7 18.5v-2.3a5.3 5.3 0 0 1 10.6 0v2.3z"/><circle cx="4.9" cy="9" r="2.3"/><circle cx="19.1" cy="9" r="2.3"/><path d="M1 17.5v-1.7a3.9 3.9 0 0 1 5-3.7 7 7 0 0 0-1.7 4.1v1.3zM23 17.5v-1.7a3.9 3.9 0 0 0-5-3.7 7 7 0 0 1 1.7 4.1v1.3z"/>',
  'm-ffa': `<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="7.3"/><path d="M12 1.8v6.2M12 16v6.2M1.8 12H8M16 12h6.2"/></g><circle cx="12" cy="12" r="1.3"/>`,
  'm-solo': '<path fill-rule="evenodd" d="M12 1.5a3.6 3.6 0 0 1 3.6 3.6c0 1.4-.7 2.5-1.6 3.2 3.8.5 6 2.6 6 5.7v8.5H4V14c0-3.1 2.2-5.2 6-5.7-.900-.700-1.6-1.8-1.6-3.2A3.6 3.6 0 0 1 12 1.5zm0 9.3a4.7 4.7 0 1 0 0 9.4 4.7 4.7 0 0 0 0-9.4zm0 2a2.7 2.7 0 1 1 0 5.4 2.7 2.7 0 0 1 0-5.4z"/><circle cx="12" cy="15.5" r="1.2"/>',
  // اللوبي
  cam: `<g ${L}><path d="M4.500 7.800h3l1.500-2.300h6l1.500 2.300h3a1.500 1.500 0 0 1 1.500 1.500v8.700a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 18V9.300a1.500 1.500 0 0 1 1.500-1.500z"/><circle cx="12" cy="13.300" r="3.400"/></g>`,
  share: `<g ${L}><path d="M12 15V3.500M8 7.200l4-3.700 4 3.700"/><path d="M7 11H5.500v9.500h13V11H17"/></g>`,
  plus: `<path ${L} d="M12 5v14M5 12h14"/>`, clock: `<g ${L}><circle cx="12" cy="13" r="8"/><path d="M12 8.500V13l3 2M9.500 2.500h5"/></g>`,
  cup: `<g ${L}><path d="M7.500 3.500h9v6a4.500 4.500 0 0 1-9 0zM7.500 5H4v1.500a3.500 3.500 0 0 0 3.800 3.500M16.500 5H20v1.500a3.500 3.500 0 0 1-3.800 3.500M12 14v4M8 20.500h8"/></g>`,
  compass: `<g ${L}><circle cx="12" cy="12" r="9"/><path d="M15.500 8.500 13.500 13.500 8.500 15.500 10.500 10.500z"/></g>`,
  house: `<g ${L}><path d="M3.500 11.500 12 4l8.500 7.500M6 10v9.500h12V10"/><path d="M10 19.500v-5h4v5"/></g>`, people: '<circle cx="8.500" cy="8" r="3.200"/><path d="M2 19v-1.200a6.500 6.500 0 0 1 13 0V19z"/><circle cx="17" cy="9" r="2.500"/><path d="M15.300 12.700A5.200 5.200 0 0 1 22 17.700V19h-5.200v-1.200c0-2-.500-3.700-1.500-5.100z"/>',
  unlock: `<path d="M6.500 10.500h11a1.500 1.500 0 0 1 1.500 1.500v7.500a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 19.500V12a1.500 1.500 0 0 1 1.500-1.500z"/><path ${L} d="M8.300 10V6.700a3.700 3.700 0 0 1 7-1.700"/>`,
  move: `<path ${L} d="M12 3v18M3 12h18M9.5 5.5 12 3l2.5 2.5M9.5 18.5 12 21l2.5-2.5M5.5 9.5 3 12l2.5 2.5M18.5 9.5 21 12l-2.5 2.5"/>`,
};
// شعارات اللاعب (بيختار واحد لكارته). رسمنا، من غير أي شبه بشعار حقيقي
export const MARKS = {
  flame: '<path d="M12.6 2c.6 3.4 5.9 5.6 5.9 11.4A6.5 6.5 0 0 1 12 21.5a6.5 6.5 0 0 1-6.5-7.3c0-3.3 1.7-5 2.8-7.1.5 1.4 1 2.2 1.9 2.7C10 7 10.7 4.2 12.6 2z"/>',
  bolt: '<path d="M13.5 1.8 4.6 13.6h5.9L9.4 22.2 19 9.6h-6.2z"/>',
  claw: '<path d="M5 3c3 4.5 3.6 11 1.6 18C4.4 15.6 4 8.6 5 3zM11.3 2.4c3 5 3.6 12 1.6 19.4-2.2-5.6-2.6-13.4-1.6-19.4zM17.6 3c3 4.5 3.6 11 1.6 18-2.2-5.4-2.6-12.4-1.6-18z"/>',
  moon: '<path d="M15.8 2.6a9.6 9.6 0 1 0 5.4 13.6A8.4 8.4 0 0 1 15.8 2.6z"/>',
  crown: '<path d="M3 7.5l4.6 3.6L12 4l4.4 7.1L21 7.5 19 19H5z"/>',
  eye: '<path fill-rule="evenodd" d="M12 5.2c4.8 0 8.4 3.5 10 6.8-1.6 3.3-5.2 6.8-10 6.8S3.6 15.3 2 12c1.6-3.3 5.2-6.8 10-6.8zM12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2z"/>',
  star: '<path d="M12 2l2.9 6.6 7.1.7-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.3l7.1-.7z"/>',
  rank: '<path d="M12 3l8.5 8v4.6L12 8l-8.5 7.6V11z"/><path d="M12 11l8.5 8v2.6L12 14.4l-8.5 7.2V19z"/>',
};
export const markSVG = (id, cls) => `<svg class="${cls || 'ic'}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${Object.hasOwn(MARKS, id) ? MARKS[id] : MARKS.flame}</svg>`;
export const icon = (name, cls) => `<svg class="${cls || 'ic'}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;
// علامة تجهيز (خوذة، سترة): نصين فوق بعض مقسومين بخط متعرّج، عشان تتشرخ وتتكسر من غير رسمة تانية. الشكل في css/combat.css (.gm)
export const gearMark = (name, cls) => `<span class="gm ${cls || ''}" aria-hidden="true">${icon(name, 'h1')}${icon(name, 'h2')}<i></i></span>`;
// on: true لسه عليه، false راحت (بتتكسر وتختفي لو كانت باينة)، null مش معروفة: من غير علامة ولا مكان. cut: اتشرخت. rank: الدرجة 1..3، و0 مش معروفة
// keep (الشارة فوق الراس، REVIEW 47): لما تروح بتتشرخ لحظة وتفضل باينة مكسورة (.br) لحد ما ترجع، بدل ما تقع. في «وميض أقل» الشرخ ثابت من غير حركة.
//   الحركة: نطّة واحدة ونور واحد في 520ms (أقل من 3 وميض في الثانية)، وكلها transform وfilter على عنصر 9px، فعرض الشارة مابيتغيّرش
export function setMark(e, on, cut = false, rank = 0, keep = false) {
  const was = e.dn; if (was === on && e.cut === cut && e.rank === rank) return; e.dn = on; e.cut = cut; e.rank = rank;
  const br = on === false && keep && e.classList.contains('k');
  if (on) e.classList.add('k'); else if (on == null) e.classList.remove('k'); e.classList.toggle('on', !!on); e.classList.toggle('cut', !!on && cut); e.classList.toggle('br', br); if (rank) e.dataset.r = rank; else delete e.dataset.r;
  if (was && on === false && e.animate) {
    const calm = document.body.classList.contains('calm'), d = [-1, 1];
    if (br) { if (calm) return; const t = 520, h = [e.children[0], e.children[1]], from = i => was && e.classList.contains('cut') ? `translate(${d[i] * 6}%,${i ? 4 : 1}%) rotate(${d[i] * (i ? 6 : 5)}deg)` : 'none';
      e.animate([{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(1.35)', filter: 'brightness(1.9)', offset: .2 }, { transform: 'scale(1)', filter: 'brightness(1)' }], { duration: t, easing: 'ease-out' });
      h.forEach((x, i) => x.animate([{ transform: from(i) }, { transform: `translate(${d[i] * 26}%,${i ? 9 : 3}%) rotate(${d[i] * 20}deg)`, offset: .3, easing: 'ease-out' }, { transform: `translate(${d[i] * 14}%,${i ? 7 : 2}%) rotate(${d[i] * 12}deg)` }], { duration: t, easing: 'ease-in-out' }));
      return; }
    const t = 700, k = calm ? .4 : 1; e.animate([{ opacity: 1 }, { opacity: 1, offset: .55 }, { opacity: 0 }], t);
    [e.children[0], e.children[1]].forEach((h, i) => h.animate([{ transform: 'none' }, { transform: `translate(${d[i] * 8 * k}%,2%) rotate(${d[i] * 7 * k}deg)`, offset: .28, easing: 'ease-in' }, { transform: `translate(${d[i] * 42 * k}%,${70 * k}%) rotate(${d[i] * 48 * k}deg)` }], { duration: t, easing: 'ease-out' }));
  }
}
export const gunSVG = (id, cls) => `<svg class="${cls || 'gi'}" viewBox="0 0 64 24" aria-hidden="true" focusable="false"><use href="#gi-${GUN_SHAPES[id] ? id : 'kaser'}"/></svg>`;
// اللي قتل: سلاح أو قنبلة
export const weaponSVG = id => id === 'frag' ? icon('frag', 'gi sq') : gunSVG(id, 'gi');

// السبرايت بيتحط في الصفحة مرة واحدة، وكل أيقونة بعد كده <use>
export function installIcons() {
  if (typeof document === 'undefined' || document.getElementById('gi-sprite')) return;
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.id = 'gi-sprite'; s.setAttribute('aria-hidden', 'true'); s.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  s.innerHTML = Object.entries(GUN_SHAPES).map(([k, d]) => `<symbol id="gi-${k}" viewBox="0 0 64 24"><g fill="currentColor">${d}</g></symbol>`).join('');
  document.body.prepend(s);
}
