// شاشة «شكر»: كل مكتبة وخط وموديل وصوت اتستخدم، باسم صاحبه ورخصته.
// الحقول: what الاسم والاستخدام، by صاحبه، url الرابط، license الرخصة، changed هل اتعدّل في اللعبة، label نص الرابط لو غير العنوان.
import { KIT } from '../viewmodel/manifest-kit.js';
export const CREDITS = [
  // موديلات الأسلحة الجديدة (CC BY: الاسم والتعديل مطلوبين)
  { what: 'سلاح ACR وإيدين كل الأسلحة: Animated FPS hands (rifle animation pack)', by: 'Cransh (السلاح: doomsentinel، الإيدين: bumstrum/DJMaesen)', url: 'https://sketchfab.com/3d-models/animated-fps-hands-rifle-animation-pack-5f2d0ed780a94724b36ab505f7564057', license: 'CC BY 4.0', changed: true },
  { what: 'سلاح Bolt-Action: FPS animations sniper rifle', by: 'Cransh (السلاح: Oleg Anufriev، الإيدين: DJMaesen)', url: 'https://sketchfab.com/3d-models/fps-animations-sniper-rifle-c15ae8393d824f5b929e3f69691cdd31', license: 'CC BY 4.0', changed: true },
  { what: 'سلاح XD Mod.2: FPS pistol animations', by: 'Cransh (السلاح: raimeiyonke، الإيدين: bumstrum/DJMaesen)', url: 'https://sketchfab.com/3d-models/fps-pistol-animations-0d7a343dcb6f401197a73c91aee93f6d', license: 'CC BY 4.0', changed: true },
  { what: 'سلاح SMG: smg animated', by: 'DJMaesen', url: 'https://sketchfab.com/3d-models/smg-animated-d5309f6b1e364ff7a7dd2e266756e722', license: 'CC BY 4.0', changed: true },
  { what: 'سلاح Pump Shotgun: shotgun animated', by: 'DJMaesen', url: 'https://sketchfab.com/3d-models/shotgun-animated-c3d3cf425869463a84d650c15e3af0d2', license: 'CC BY 4.0', changed: true },
  { what: 'سلاح LMG: LMG animated', by: 'DJMaesen', url: 'https://sketchfab.com/3d-models/lmg-animated-50d67a9e586148a49c086fe3127e7abb', license: 'CC BY 4.0', changed: true },
  { what: 'سلاح M4: M4 - FPS Weapon Animations Pack (v.1)، سلاح نادر من اللوت', by: 'BarcodeGames', url: 'https://sketchfab.com/3d-models/m4-fps-weapon-animations-pack-v1-662fc74dda2646cfb48fc610705768ef', license: 'CC BY 4.0', changed: true },
  { what: 'سلاح AK-74M: AK-74M Animations (BLENDER)، سلاح نادر من اللوت', by: 'LokitoBlu (السلاح: FJH)', url: 'https://sketchfab.com/3d-models/ak-74m-animations-blender-effd52406532433eaac9454740572c57', license: 'CC BY 4.0', changed: true },
  { what: 'القنبلة اليدوية: M67', by: 'Firewarden', url: 'https://sketchfab.com/3d-models/m67-52dc34ff97984927b0322326e3171467', license: 'CC BY 4.0', changed: true },
  { what: 'مسكة الصوابع على القنبلة: Fps Arms throwing', by: 'DJMaesen', url: 'https://sketchfab.com/3d-models/fps-arms-throwing-99ff0b0e5b144cbfbf67cb34f8ce83bb', license: 'CC BY 4.0', changed: true },
  { what: 'موديلات الأسلحة الحالية: Ultimate Guns Pack', by: 'Quaternius', url: 'https://quaternius.com', license: 'CC0 1.0', changed: true },
  // مؤثرات
  // أصوات
  { what: 'أصوات الضرب: Gunshot Sounds', by: 'Vincent Sevedge', url: 'https://opengameart.org/content/gunshot-sounds', license: 'CC BY 3.0', changed: true },
  { what: 'أصوات التعمير وسحب أجزاء السلاح، وطقّة أصوات الإصابة', by: 'SpringySpringo وzer0_sol', url: 'https://opengameart.org', license: 'CC0 1.0', changed: true },
  // مكتبات
  { what: 'three.js 0.170', by: 'three.js authors', url: 'https://threejs.org', license: 'MIT', changed: false },
  { what: 'meshoptimizer 1.3 (فك ضغط الموديلات)', by: 'Arseny Kapoulkine', url: 'https://github.com/zeux/meshoptimizer', license: 'MIT', changed: false },
  { what: 'PeerJS 1.5.4', by: 'PeerJS', url: 'https://peerjs.com', license: 'MIT', changed: false },
  { what: 'qrcode-generator 1.4.4', by: 'Kazuhiko Arase', url: 'https://github.com/kazuhikoarase/qrcode-generator', license: 'MIT', changed: false },
  { what: 'MediaPipe Tasks Vision 0.10.21 وموديل Pose Landmarker Lite', by: 'Google', url: 'https://ai.google.dev/edge/mediapipe', license: 'Apache 2.0', changed: false },
  { what: 'موديل EfficientDet-Lite0 (الحكم الدقيق في اللعب وصفحة قياس الزمن models.html)', by: 'Google (MediaPipe)', url: 'https://huggingface.co/litert-community/MediaPipe-ObjectDetector-EfficientDet-Lite0', license: 'Apache 2.0', changed: false },
  { what: 'موديل Selfie Segmenter (الحكم الدقيق في اللعب وصفحة قياس الزمن)', by: 'Google (MediaPipe)', url: 'https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Selfie-Square', license: 'Apache 2.0', changed: false },
  { what: 'موديل Selfie Multiclass 256×256 (الحكم الدقيق في اللعب وصفحة قياس الزمن)', by: 'Google (MediaPipe)', url: 'https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Selfie-Multiclass', license: 'Apache 2.0', changed: false },
  // خطوط
  { what: 'خط Lalezar', by: 'The Lalezar Project Authors', url: 'https://github.com/BornaIz/Lalezar', license: 'OFL 1.1', changed: false },
  { what: 'خط Readex Pro', by: 'The Readex Pro Project Authors', url: 'https://github.com/ThomasJockin/readexpro', license: 'OFL 1.1', changed: false },
  { what: 'مؤثرات النار والدخان والشرر: Brackeys VFX Bundle', by: 'Picster وKenney وThomas Iche وCodeManu', url: 'https://brackeysgames.itch.io/brackeys-vfx-bundle', license: 'CC0 1.0', changed: true },
  { what: 'خلفيات القوايم (الرئيسية واختيار السلاح)', by: 'صاحب اللعبة', url: 'https://github.com/lamogaaa-ship-it/darb-nar', license: 'ملك اللعبة', changed: true },
  ...(KIT ? [{ license: 'رخصة الصانع', ...KIT.credit }] : []), // ملحقات التطبيق. في الرابط مش موجودة
  // ARCore جوه تطبيق أندرويد بس (إضافة darb-space لمعمل space.html). شروطه بتطلب الإفصاح ده للاعب، بالنص الإنجليزي كمان
  ...(globalThis.Capacitor?.getPlatform?.() === 'android' ? [{ what: 'معمل المكان (space.html) بيشتغل على Google Play Services for AR (ARCore) من Google، واستخدامه خاضع لشروط Google (policies.google.com/terms) وسياسة خصوصيتها (policies.google.com/privacy). This application runs on Google Play Services for AR (ARCore), which is provided by Google and governed by the Google Privacy Policy.', by: 'Google (مكتبة ARCore 1.58 لأندرويد)', url: 'https://developers.google.com/ar/develop/terms', label: 'ARCore Additional Terms of Service', license: 'ARCore Additional Terms', changed: false }] : []),
];

export const NOTE = 'الموديلات والأصوات اتعدّلت عشان تناسب اللعبة: اتقصّت واتقسّمت واتلوّنت واتجمّعت، وبعضها اتبدّلت أجزاؤه. التعديلات من عندنا، والحقوق الأصلية لأصحابها.';

const LICENSE_URL = {
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/', 'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
  'CC0 1.0': 'https://creativecommons.org/publicdomain/zero/1.0/', 'MIT': 'https://opensource.org/license/mit',
  'Apache 2.0': 'https://www.apache.org/licenses/LICENSE-2.0', 'OFL 1.1': 'https://openfontlicense.org', 'ARCore Additional Terms': 'https://developers.google.com/ar/develop/terms',
};

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const link = (href, text) => { const a = el('a', null, text || href); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.dir = 'ltr'; return a; };

export function renderCredits(list = document.getElementById('crlist'), note = document.getElementById('crnote')) {
  if (note) note.textContent = NOTE;
  if (!list) return;
  list.replaceChildren(...CREDITS.map(c => {
    const li = el('li'), top = el('div', 'crtop');
    const lic = LICENSE_URL[c.license] ? link(LICENSE_URL[c.license], c.license) : el('span', null, c.license); lic.className = 'crlic';
    top.append(el('b', null, c.what), lic);
    const by = el('div', 'crby', 'من: ' + c.by + (c.changed ? ' · اتعدّل في اللعبة' : ''));
    li.append(top, by, link(c.url, c.label || c.url.replace(/^https?:\/\/(www\.)?/, '')));
    return li;
  }));
}

// الزرار في الرئيسية. بيشتغل من غير ما main.js يعرف عنه حاجة (الشاشة بتتغيّر من data-screen).
const go = n => { document.body.dataset.screen = n; if (n === 'credits') document.getElementById('credits')?.scrollTo?.(0, 0); };
renderCredits();
document.getElementById('go-credits')?.addEventListener('click', () => go('credits'));
document.getElementById('crback')?.addEventListener('click', () => go('home'));
