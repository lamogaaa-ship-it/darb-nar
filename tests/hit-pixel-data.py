# تجهيز طلقات ميدان الضرب الجديد (HIT_PLAN 6). بيتنده من hit-data.py --pixel. بيقرا cases.json والعلامات الموجودة ومابيكتبش فيهم: الناتج كله في D/pixel.
# طلقة = [نوع، x، y بإحداثيات الصورة]، والمتصفح بيحط الصورة في كادر 1280×720 والعلامة في النص.
#   body صح (على جسمه) · phone صح (على الموبايل في إيده) · ring غلط (0.7 لـ2° برّه كل الناس) · far غلط (أكتر من 4°)
#   furn عفش لازق (كرسي كنبة سرير دكة ترابيزة جنب الشخص ≤1°): المطلوب مايتحسبش · carry حاجته اللي شايلها (شنطة كيس شمسية): لوحدها، مش غلط ولا صح
#   vis ساتر مصنوع: على الجزء الباين (صح) · occ على الساتر نفسه فوق مكان الشخص (غلط)
# الفئات: all (صالح) · sit قاعد · touch جنبه حد لازق · hidden نقط جسمه مستخبية · part باين منه جزء بس · phone ماسك موبايل
import json, sys, os, math, random
import numpy as np, cv2
ONLY = next((set(a[7:].split(',')) for a in sys.argv if a.startswith('--only=')), None); TAG = next((a[6:] for a in sys.argv if a.startswith('--tag=')), '')   # --only=furn,occ,vis --tag=v2: الأنواع دي بس، في cases-v2.json
want = lambda k: ONLY is None or k in ONLY
D = sys.argv[1]; OUT = D + '/pixel'; os.makedirs(OUT + '/lab', exist_ok=True)
LENS = 65 * math.pi / 180; F = 1280 / 2 / math.tan(LENS / 2); DIST = (3, 6, 11); FRAC = (.3, .5, .7, .9)
ins = json.load(open(D + '/instances_val2017.json')); cat = {c['name']: c['id'] for c in ins['categories']}
FURN = {cat[n] for n in ('chair', 'couch', 'bed', 'bench', 'dining table')}; CARRY = {cat[n] for n in ('backpack', 'umbrella', 'handbag', 'suitcase')}
cases = json.load(open(D + '/cases.json')); ids = {o['id'] for o in cases}; by = {}
for a in ins['annotations']:
    if a['image_id'] in ids and not a['iscrowd'] and a['category_id'] in FURN | CARRY: by.setdefault(a['image_id'], []).append(a)
def raster(a, h, w):
    m = np.zeros((h, w), np.uint8)
    for s in a['segmentation']: cv2.fillPoly(m, [np.round(np.array(s).reshape(-1, 2)).astype(np.int32)], 1)
    return m
def pick(rng, pts, n):
    if len(pts) <= n: return list(pts)
    return [pts[i] for i in rng.sample(range(len(pts)), n)]
deg = lambda d, s: math.degrees(math.atan(d * s / F))
out = []; stat = {}
for o in cases:
    h, w = o['h'], o['w']; lab = cv2.imread(f"{D}/lab/{o['id']:012d}.png", cv2.IMREAD_UNCHANGED)
    if lab is None: continue
    lab = lab.astype(np.int32); L = lab.copy()
    for a in by.get(o['id'], []):                                  # العفش الأول وبعده الحاجة المشالة فوقه. الناس والموبايلات بتغلب الاتنين
        m = raster(a, h, w) > 0; L[m & (lab == 0) & (a['category_id'] in FURN)] = 201; L[m & (lab == 0) & (a['category_id'] in CARRY) & (L != 202)] = 202
    if not TAG: cv2.imwrite(f"{OUT}/lab/{o['id']:012d}.png", L.astype(np.uint8))
    rng = random.Random(o['id']); people = []; shots = []
    anyp = ((L >= 1) & (L < 100)) | ((L > 100) & (L < 200))
    for p in o['people']:
        n = p['n']; m = L == n; area = int(m.sum()); k = p['k']; v = [k[j * 3 + 2] for j in range(17)]
        if area < 900 or p['box'][3] < 40: continue
        good = bool(p['good']); part = (not good) and area >= 1500 and p['box'][3] >= 60
        sit = False
        if v[5] > 0 and v[6] > 0 and v[11] > 0 and v[12] > 0 and v[13] > 0 and v[14] > 0:
            sy = (k[16] + k[19]) / 2; hy = (k[34] + k[37]) / 2; ky = (k[40] + k[43]) / 2; sx = (k[15] + k[18]) / 2; hx = (k[33] + k[36]) / 2; t = math.hypot(sx - hx, sy - hy)
            sit = t > 20 and (ky - hy) < .55 * t
        others = ((L >= 1) & (L < 100) & (L != n)) | ((L > 100) & (L < 200) & (L != 100 + n))
        touch = bool((cv2.dilate(m.astype(np.uint8), np.ones((19, 19), np.uint8)) > 0)[others].any())
        hidden = good and sum(1 for j in range(5, 17) if v[j] > 0) < 12
        cats = (['all'] if good else []) + (['sit'] if sit and good else []) + (['touch'] if touch and good else []) + (['hidden'] if hidden else []) + (['part'] if part else []) + (['phone'] if p.get('phone') and good else [])
        # الناس اللي مش صالحين ومش «باين منه جزء» (صغير جدًا) مالهمش شغل. الفئة تتحسب بس لو ليه واحدة
        if not cats: continue
        people.append(dict(n=n, cats=cats, good=good, area=area, T=p['torso'], box=p['box']))
        # كل مسافة: مقياس الصورة. الصالح 3 و6 و11 م (بحد 3 مرات تكبير)، والباين منه جزء بتكبير 1.5 وبس
        scales = [(d, F * .52 / d / p['torso']) for d in DIST if p['torso'] > 0 and F * .52 / d / p['torso'] <= 3] if good else [(0, 1.5)]
        other = ((L > 0) & (L < 100) & (L != n)) | ((L > 100) & (L < 200) & (L != 100 + n)); near = None
        # بُعد كل بكسل عن الشخص ده (وعن موبايله)، وعن أي حد (للحلقة)
        own = ((L == n) | (L == 100 + n)).astype(np.uint8); dn = cv2.distanceTransform(1 - own, cv2.DIST_L2, 3); da = cv2.distanceTransform((~anyp).astype(np.uint8), cv2.DIST_L2, 3)
        body = [(int(x), int(y)) for y, x in zip(*np.where(m))]; phone = [(int(x), int(y)) for y, x in zip(*np.where(L == 100 + n))]
        bodyS = pick(rng, body, 5); phoneS = pick(rng, phone, 3)
        for d, s in scales:
            def add(kind, pts, **kw):
                if want(kind): shots.extend(dict(n=n, k=kind, x=x, y=y, d=d, s=round(s, 4), **kw) for x, y in pts)
            add('body', bodyS); add('phone', phoneS) if good else None  # ملحوظة: العفش والساتر برّه سماح المغناطيس (0.45°) بس، وإلا الحكم عليهم «إصابة» صح
            ok = lambda xx, yy: True
            # حلقة: خلفية صافية 0.7 لـ2° من أي جسم. وبعيد: أكتر من 4° من أي حد
            e = np.degrees(np.arctan(da * s / F)); bg = (L == 0)
            ring = np.argwhere(bg & (e >= .7) & (e <= 2) & (dn * s > 0)); far = np.argwhere(bg & (e > 4))
            add('ring', [(int(x), int(y)) for y, x in pick(rng, ring.tolist(), 2)], deg=0) if len(ring) else None
            add('far', [(int(x), int(y)) for y, x in pick(rng, far.tolist(), 1)]) if len(far) else None
            en = np.degrees(np.arctan(dn * s / F))
            fu = np.argwhere((L == 201) & (en >= .5) & (en <= 1.5)); ca = np.argwhere((L == 202) & (en <= 1.0))
            if len(fu): add('furn', [(int(x), int(y)) for y, x in pick(rng, fu.tolist(), 3)])
            if len(ca): add('carry', [(int(x), int(y)) for y, x in pick(rng, ca.tolist(), 3)])
        # ساتر مصنوع: صالح بس، على 6 م، 4 نسب. بيتقطع من تحت (زي ترابيزة) أو من الجنب (زي باب). بنسبة من مساحة الجسم الباينة
        if good and (want('occ') or want('vis')) and 6 in [d for d, _ in scales]:
            s6 = dict(scales)[6]; ys, xs = np.where(m); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max(); side = n % 2 == 0
            for f in FRAC:
                if side: cs = [x for x in range(x0, x1 + 1)]; cover = lambda c: m[:, c:].sum() / area; c = min(range(x0, x1 + 1), key=lambda c: abs(cover(c) - f)); r = [c, max(0, y0 - 8), min(w, x1 + 24), min(h, y1 + 8)]; rm = np.zeros_like(m); rm[r[1]:r[3], r[0]:r[2]] = True
                else: cover = lambda c: m[c:, :].sum() / area; c = min(range(y0, y1 + 1), key=lambda c: abs(cover(c) - f)); r = [max(0, x0 - 24), c, min(w, x1 + 24), min(h, y1 + 24)]; rm = np.zeros_like(m); rm[r[1]:r[3], r[0]:r[2]] = True
                vm = m & ~rm; dv = cv2.distanceTransform((~vm).astype(np.uint8), cv2.DIST_L2, 3); vis = np.argwhere(vm); occ = np.argwhere(m & rm & (np.degrees(np.arctan(dv * s6 / F)) >= .5))
                if len(vis) < 20 or len(occ) < 20: continue
                real = round(float((m & rm).sum() / area), 2)
                for kind, pts in (('vis', vis), ('occ', occ)): shots.extend(dict(n=n, k=kind, x=int(x), y=int(y), d=6, s=round(s6, 4), frac=f, real=real, rect=[int(v) for v in r]) for y, x in pick(rng, pts.tolist(), 2))
    if people: out.append(dict(id=o['id'], file=o['file'], w=w, h=h, set=o['set'], people=people, shots=shots))
json.dump(out, open(OUT + (f'/cases-{TAG}.json' if TAG else '/cases.json'), 'w'))
from collections import Counter
C = Counter(); K = Counter()
for o in out:
    for s in o['shots']: K[(o['set'], s['k'])] += 1
    for p in o['people']:
        for c in p['cats']: C[(o['set'], c)] += 1
print('صور', len(out), 'أشخاص', sum(len(o['people']) for o in out), 'طلقات', sum(len(o['shots']) for o in out)); print('فئات الأشخاص', dict(sorted(C.items()))); print('أنواع الطلقات', dict(sorted(K.items())))
