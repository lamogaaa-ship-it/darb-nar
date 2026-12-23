// ترتيب نزول الكاميرا مع المنظّم (js/camera.js pick، مراجعة التصميم 8): node tests/campick.mjs
// من غير تعريض قصير متأكد منه: 1080 ينزل الأول و60 يفضل (60 هو اللي ماسك التعريض ≤ 16.7). متأكد: 60 ينزل الأول (القديم). المفاتيح مقفولة: first() = null (0.9 بالحرف)
globalThis.location = { search: '' };
const C = await import(new URL('../js/camera.js', import.meta.url)); let bad = 0; const ok = (n, c, v = '') => { console.log(c ? 'OK  ' : 'FAIL', n, v === '' ? '' : JSON.stringify(v)); if (!c) bad++; };
const S = g => `${g.W}x${g.H}@${g.fps}`, L = (sure, ceil = 2) => [2, 1, 0].map(q => S(C.pick(q, ceil, sure)));
ok('المفاتيح مقفولة: first() = null', C.first(2) === null && C.first(0) === null);
C.CAM2.hd = C.CAM2.fast = true;
ok('مش متأكد: q2 1080@60، q1 720@60، q0 720@30', L(false).join() === '1920x1080@60,1280x720@60,1280x720@30', L(false));
ok('متأكد: q2 1080@60، q1 1080@30، q0 720@30 (القديم)', L(true).join() === '1920x1080@60,1920x1080@30,1280x720@30', L(true));
ok('السقف في الماتش (ceil 1) بيغلب: q2 = نفس q1', S(C.pick(2, 1, false)) === '1280x720@60' && S(C.pick(2, 1, true)) === '1920x1080@30');
ok('الافتراضي من غير expo = مش متأكد', S(C.pick(1, 2)) === '1280x720@60');
C.CAM2.fast = false; ok('hd لوحده: 1080 على q2 بس', L(false).join() === '1920x1080@30,1280x720@30,1280x720@30', L(false));
C.CAM2.hd = false; C.CAM2.fast = true; ok('fast لوحده: 60 على q2 وq1', L(false).join() === '1280x720@60,1280x720@60,1280x720@30', L(false));
console.log(bad ? 'FAIL ' + bad : 'ALL OK'); process.exit(+!!bad);
