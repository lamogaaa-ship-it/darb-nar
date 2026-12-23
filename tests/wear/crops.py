# مسار (د) التقاط اللون: قصّات المجموعة (tests/data، 17 شخص) زي ما اللعبة بتقصّ في grab، والماسكين عليها، تحت تغيير نور بالحساب.
# محلي بس: المخرجات في tests/data/wear/ (git-ignored). مفيش صورة بتطلع برّه الماك.
#   tests/data/.venv/bin/python -I tests/wear/crops.py <root>
# لكل (شخص، كادر، نور): القصّة 256×256 قبل التفتيح (RGB)، ماسك «لبس+حاجات» (1 ناقص خلفية وشعر وجلد) من الكبير على القصّة المتفتّحة زي eye-core lift،
# والماسك الصغير، ونور الأوضة (كادر 48 عرض). الـGT من نفس الكادر في النور العادي بس (الماسك الأوثق)، فاللون في النور المتغيّر بيتقارن ببكسلات اللبس الحقيقية نفسها.
import sys, os, json, struct
import numpy as np
from PIL import Image
import mediapipe as mp
from mediapipe.tasks.python import vision, BaseOptions

root = sys.argv[1]
D = os.path.join(root, 'tests/data'); W = os.path.join(root, 'assets/models'); OUT = os.path.join(D, 'wear'); os.makedirs(OUT, exist_ok=True)
man = json.load(open(os.path.join(D, 'manifest.json')))
mk = lambda f: vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(base_options=BaseOptions(model_asset_path=os.path.join(W, f)), output_confidence_masks=True, output_category_mask=False, running_mode=vision.RunningMode.IMAGE))
MUL, SEL = mk('selfie_multiclass_256x256.tflite'), mk('selfie_segmenter.tflite')
rng = np.random.default_rng(5)
lin = lambda v: np.power(v / 255.0, 2.2); srgb = lambda v: np.clip(np.round(np.power(np.clip(v, 0, None), 1 / 2.2) * 255), 0, 255)
# النور: ضرب لكل قناة (في الخطي)، وضوضاء (sRGB، σ)، والقصّ الأبيض بييجي من الضرب فوق 1
LIGHTS = {
  'normal': ([1, 1, 1], 0),
  'warmlite': ([.85 * 1.1, .85, .85 * .85], 0),  # دافي خفيف (لمبة عادية بالليل): النجاح بيتقاس هنا وفي العادي
  'warm': ([.45 * 1.25, .45, .45 * .7], 0),      # دافي وأضلم (لمبة صفرا)
  'cool': ([1.6 * .85, 1.6, 1.6 * 1.2], 0),      # بارد وأفتح (شباك نهار، فيه قصّ)
  'quarter': ([.25 * 1.1, .25, .25 * .9], 0),    # ربع النور
  'noise': ([.5, .5, .5], 6),                    # نص النور وحبيبات (ISO عالي)
  'clip': ([2.4, 2.4, 2.4], 0),                  # تعريض زيادة: الفاتح بيتقص أبيض
}
def light(img, k):
  g, s = LIGHTS[k]; x = lin(img.astype(np.float64)) * np.array(g)
  y = srgb(x)
  if s: y = np.clip(np.round(y + rng.normal(0, s, y.shape)), 0, 255)
  return y.astype(np.uint8)
def crop(frame, box):   # grab: الصندوق + هامش (torso×0.25 ≈ 7.5% من الطول)، bodyCut: مربع 1.25× أكبر ضلع حوالين النص، padded: تكرار الحافة
  x, y, w, h = box; e = .075 * h; b = [x - e, y - e, x + w + e, y + h + e]
  s = max(b[2] - b[0], b[3] - b[1]) * 1.25; cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2; H, Wd = frame.shape[:2]
  sx, sy = cx - s / 2, cy - s / 2; k = s / 256
  ys = np.clip(np.round(sy + (np.arange(256) + .5) * k - .5).astype(int), 0, H - 1); xs = np.clip(np.round(sx + (np.arange(256) + .5) * k - .5).astype(int), 0, Wd - 1)
  # متوسط بسيط بدل أقرب بكسل لما القصّة بتصغّر (زي drawImage)
  img = Image.fromarray(frame).crop((int(round(sx)), int(round(sy)), int(round(sx + s)), int(round(sy + s)))).resize((256, 256), Image.BILINEAR)
  return np.array(img), {'sx': sx, 'sy': sy, 'k': k}, b
def lift(c):   # eye-core lift: القصّة اللي رايحة للماسكين بتتفتّح لو الضلمة
  l = (c[..., 0] * .3 + c[..., 1] * .6 + c[..., 2] * .1).reshape(-1)[::97].mean(); k = min(5, 105 / max(4, l))
  return c if k < 1.5 else np.clip(c.astype(np.float64) * k, 0, 255).astype(np.uint8)
def seg(c):
  im = mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(c))
  m = MUL.segment(im).confidence_masks; s = SEL.segment(im).confidence_masks
  a = [q.numpy_view().astype(np.float32) for q in m]; cloth = 1 - a[0] - a[1] - a[2] - a[3]
  return (np.clip(cloth, 0, 1) * 255 + .5).astype(np.uint8), (np.clip(s[0].numpy_view(), 0, 1) * 255 + .5).astype(np.uint8)
# بيكمّل من مكان ما وقف (الماك مشترك والطابور ممكن يقطع): crops.json فيه اللي خلص، والنور العادي الأول لكل الكوادر
J, B = os.path.join(OUT, 'crops.json'), os.path.join(OUT, 'crops.bin')
idx = json.load(open(J)) if os.path.exists(J) and os.path.exists(B) else []
done = {(r['i'], r['light']) for r in idx}
end = max([r['off'] + 256 * 256 * 5 + r['sw'] * r['sh'] * 3 for r in idx], default=0)
with open(B, 'r+b' if idx else 'wb') as f:
  f.truncate(end); f.seek(end)
  for k in LIGHTS:
    for i, e in enumerate(man):
      if (i, k) in done: continue
      fr = np.array(Image.open(os.path.join(D, 'frames', e['file'])).convert('RGB')); H, Wd = fr.shape[:2]
      L = light(fr, k); c, m, b = crop(L, e['box']); cl, se = seg(lift(c))
      small = np.array(Image.fromarray(L).resize((48, max(8, round(48 * H / Wd))), Image.BILINEAR))
      off = f.tell(); f.write(c.tobytes()); f.write(cl.tobytes()); f.write(se.tobytes()); f.write(small.tobytes())
      idx.append({'i': i, 'file': e['file'], 'person': e['person'], 'light': k, 'off': off, 'map': m, 'box': b, 'pbox': [e['box'][0], e['box'][1], e['box'][0] + e['box'][2], e['box'][1] + e['box'][3]], 'vw': Wd, 'vh': H, 'sw': 48, 'sh': small.shape[0]})
      if len(idx) % 20 == 0: f.flush(); json.dump(idx, open(J, 'w')); print(k, i, len(idx), flush=True)
    f.flush(); json.dump(idx, open(J, 'w')); print('light done', k, flush=True)
print('done', len(idx))
