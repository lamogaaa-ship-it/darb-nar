# بيجهّز ناس حقيقيين بشكل جسمهم المرسوم بالإيد من COCO val2017 لـtests/hit.mjs.
# الـannotations: CC BY 4.0 (COCO Consortium). الصور للقياس المحلي بس: بتفضل في tests/data/coco ومابتترفعش ومش في اللعبة.
# tests/data/.venv/bin/python -I tests/hit-data.py tests/data/coco
# الفئات الجديدة (باين منه جزء، قاعد، عفش لازق، ساتر مصنوع...): tests/data/.venv/bin/python -I tests/hit-data.py tests/data/coco --pixel   (بيكتب في tests/data/coco/pixel بس)
# لازم قبلها: person_keypoints_val2017.json وinstances_val2017.json في نفس الفولدر (من annotations_trainval2017.zip).
import json, sys, os, random, urllib.request, concurrent.futures as cf
import numpy as np, cv2
D = sys.argv[1]
if '--pixel' in sys.argv:                                        # الميدان الجديد (HIT_PLAN 6): الفئات والطلقات بتتجهّز من cases.json الموجود، وبتتكتب في D/pixel بس
    import runpy; runpy.run_path(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hit-pixel-data.py'), run_name='__main__'); sys.exit(0)
N = int(sys.argv[2]) if len(sys.argv) > 2 else 360
kp = json.load(open(D + '/person_keypoints_val2017.json')); ins = json.load(open(D + '/instances_val2017.json'))
PHONE = next(c['id'] for c in ins['categories'] if c['name'] == 'cell phone')
imgs = {i['id']: i for i in kp['images']}; by = {}; ph = {}
for a in kp['annotations']: by.setdefault(a['image_id'], []).append(a)
for a in ins['annotations']:
    if a['category_id'] == PHONE and not a['iscrowd']: ph.setdefault(a['image_id'], []).append(a)
def raster(a, h, w):
    m = np.zeros((h, w), np.uint8)
    for s in a['segmentation']: cv2.fillPoly(m, [np.round(np.array(s).reshape(-1, 2)).astype(np.int32)], 1)
    return m
out = []
for i in sorted(by):
    A = by[i]; im = imgs[i]; h, w = im['height'], im['width']
    if any(a['iscrowd'] for a in A) or len(A) > 6: continue          # زحمة يعني ناس مش متعلّم عليهم، فالغلط مايتقاسش
    lab = np.zeros((h, w), np.uint8); P = []
    for n, a in enumerate(sorted(A, key=lambda a: -a['area']), 1):
        m = raster(a, h, w); lab[(m > 0)] = n; k = a['keypoints']; v = [k[j * 3 + 2] for j in range(17)]
        sh = v[5] > 0 and v[6] > 0; hip = v[11] > 0 and v[12] > 0
        P.append(dict(n=n, box=[round(x, 1) for x in a['bbox']], k=k, good=bool(sh and hip and a['num_keypoints'] >= 9 and a['bbox'][3] >= 110)))
    phone = False
    for j, a in enumerate(ph.get(i, [])):
        m = raster(a, h, w); grown = cv2.dilate(m, np.ones((13, 13), np.uint8)); ids = [int(x) for x in np.unique(lab[grown > 0]) if 0 < x < 100]
        if ids: lab[m > 0] = 100 + ids[0]; phone = True; [p.setdefault('phone', True) for p in P if p['n'] == ids[0]]
        else: lab[m > 0] = 255                                         # موبايل مش في إيد حد: مابيتحسبش لا إصابة ولا غلط
    for p in P: # طول الجسم بالبكسل لكل متر من الجذع (كتف لوسط = 0.52م)
        k = p['k']; sx, sy = (k[15] + k[18]) / 2, (k[16] + k[19]) / 2; hx, hy = (k[33] + k[36]) / 2, (k[34] + k[37]) / 2; p['torso'] = round(float(np.hypot(sx - hx, sy - hy)), 1)
        if p['torso'] < 28: p['good'] = False
    if any(p['good'] for p in P): out.append(dict(id=i, file=f'{i:012d}.jpg', w=w, h=h, license=im['license'], phone=phone, people=P, lab=lab))
random.seed(4); held = [o for o in out if any(p.get('phone') and p['good'] for p in o['people'])]; rest = [o for o in out if o not in held]; random.shuffle(rest)
pick = held + rest[:max(0, N - len(held))]; pick.sort(key=lambda o: o['id'])
os.makedirs(D + '/img', exist_ok=True); os.makedirs(D + '/lab', exist_ok=True)
def get(o):
    f = f"{D}/img/{o['file']}"
    for k in range(6):                                                  # النت بيقطع: إعادة بمهلة قصيرة، واللي نزل مايتعادش
        if os.path.exists(f): break
        try: d = urllib.request.urlopen('http://images.cocodataset.org/val2017/' + o['file'], timeout=15).read(); open(f, 'wb').write(d)
        except OSError:
            if k == 5: raise
    cv2.imwrite(f"{D}/lab/{o['id']:012d}.png", o.pop('lab')); return os.path.getsize(f)
with cf.ThreadPoolExecutor(12) as ex: size = sum(ex.map(get, pick))
for n, o in enumerate(pick): o['set'] = 'tune' if n % 2 == 0 else 'test'
json.dump(pick, open(D + '/cases.json', 'w'))
print('صور', len(pick), 'من', len(out), '| ماسكين موبايل', len(held), '| ناس صالحين', sum(p['good'] for o in pick for p in o['people']), '| MB', round(size / 1e6, 1))
