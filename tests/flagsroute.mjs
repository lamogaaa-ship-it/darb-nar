// بديل js/eye/flags.js للاختبارات اللي محتاجة مفاتيح معيّنة: بيتبني من الملف الحقيقي (route.fetch) وبيضيف في آخره override بس،
// فأي تصدير جديد (eyeRoom وغيره) يفضل موجود من غير ما الاختبار يتعدّل. fast = false وEYE_PRIVATE فاضية قبل الـoverride: الاختبار مقيس على العين من غير الافتراضي الخاص (الـoverride نفسه ممكن يفتح fast).
// الاستعمال: await c.route('**/js/eye/flags.js*', flagsRoute({ cue: true, place: false }))
export const flagsRoute = over => async r => {
  const res = await r.fetch(), src = await res.text();
  await r.fulfill({ response: res, contentType: 'text/javascript', body: src + `\n;EYE_PRIVATE.length = 0; EYE2.fast = false; Object.assign(EYE2, ${JSON.stringify(over)});\n` });
};
