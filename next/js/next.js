// نسخة التجربة /next/: tools/next.mjs بيقلب السطر ده لـtrue في شجرة /next/ بس. الرابط الأساسي false دايمًا (tests/nextflag.mjs)
export const NEXT = !/[?&]safe=1\b/.test(globalThis.location?.search ?? '');
// المفاتيح اللي نسخة التجربة بتفتحها (قرار المدير). المفتاح الجديد بيتضاف هنا في commit تسليم مساره (بعد المراجعة والقياس) مش قبل كده:
// مفتاح مفتوح وكوده نص متدمج = نسخة تجربة مكسورة (مثال: face/hand/big كانوا هيطلبوا موديلات لسه مش في الشجرة). beam برّه: مستني معمل الكشّاف من إسلام
export const NEXT_EYE = ['fast', 'who', 'aim', 'part', 'pair', 'zoom', 'alike', 'hold'];
export const NEXT_CAM = ['hd', 'fast', 'tune', 'lock', 'tip', 'panel', 'crisp', 'crop'];
