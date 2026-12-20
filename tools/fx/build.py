# بيجمّع صور المؤثرات المختارة في atlas واحد WebP، ويولّد js/fx/atlas.js بأماكن الفريمات.
#   python3 tools/fx/build.py <flip_dir> <part_dir>
# flip_dir: vfx_flipbooks.zip بعد الفك، part_dir: vfx_particles.zip بعد الفك. الخام مايدخلش المستودع.
import os, sys, site
sys.path.append(site.getusersitepackages())
from PIL import Image, ImageChops

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FLIP, PART = (os.path.join(p, 'brackeys_vfx_bundle') for p in sys.argv[1:3])
W, H, QUALITY = 2048, 1024, 80


def one(name):
    return [Image.open(f'{PART}/particles/alpha/{name}_a.png').convert('RGBA')]


def keyed(im):  # خلفية سودا: الشفافية من أعلى قناة
    r, g, b = im.convert('RGB').split()
    out = im.convert('RGB').convert('RGBA')
    out.putalpha(ImageChops.lighter(ImageChops.lighter(r, g), b))
    return out


def cells(im, cols, rows, pick):
    w, h = im.width / cols, im.height / rows
    return [im.crop((round(i % cols * w), round(i // cols * h), round(i % cols * w + w), round(i // cols * h + h))) for i in pick]


# grid: الشبكة الحقيقية. ملفات الانفجار اسمها 8x8 والفريمات جوه 5x5 فعلًا.
def book(name, pick, grid=(8, 8)):
    im = Image.open(f'{FLIP}/flipbooks/{name}_8x8.tga')
    return cells(im if im.mode == 'RGBA' else keyed(im), *grid, pick)


def drawn(file, pick):  # رمادي عشان يتلوّن في اللعبة. الشبكة 6x5 حتى لو اسم الملف بيقول غير كده
    out = []
    for f in cells(Image.open(f'{PART}/predrawn/{file}.png').convert('RGBA'), 6, 5, pick):
        l = f.convert('L').point(lambda v: min(255, int(v * 1.35)))
        out.append(Image.merge('RGBA', (l, l, l, f.getchannel('A'))))
    return out


BIG = [(k, one(v)) for k, v in dict(muzzleA='muzzle_01', muzzleB='muzzle_03', muzzleC='muzzle_05', starA='scorch_01', starB='scorch_02', starC='scorch_03', arcs='spark_01', dirt='dirt_03').items()]
SMALL = [
    ('fire', book('fire_02', range(0, 64, 4))),
    ('boom', book('explosion_01', range(16), (5, 5))),
    ('wisp', book('wispy_smoke_02', range(0, 64, 4))),
    ('dust', book('explosion_smoke_01', [round(i * 24 / 15) for i in range(16)], (5, 5))),
    ('pop', drawn('big_hit_6x5', range(2, 10))),
    ('prick', drawn('impact_white_6x4', range(2, 10))),
] + [(k, one(v)) for k, v in dict(dot='circle_05', chips='dirt_01', arcsB='spark_02', arcsC='spark_04', star='star_07', glow='star_05', puff='smoke_04', donut='smoke_10', flare='flare_01', twirl='twirl_02', trace='trace_05', rays='effect_02').items()]



def centered(f):  # الانفجار مرسوم في نص الخلية اللي تحت، فأي لفّة كانت بتنقله من مكانه
    b = f.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    out = Image.new('RGBA', f.size, (0, 0, 0, 0))
    out.paste(f, (round(f.width / 2 - (b[0] + b[2]) / 2), round(f.height / 2 - (b[1] + b[3]) / 2)))
    return out


SMALL = [(k, [centered(f) for f in v] if k in ('boom', 'dust', 'fire') else v) for k, v in SMALL]
atlas, table = Image.new('RGBA', (W, H), (0, 0, 0, 0)), {}


def place(items, cell, y):
    x = 0
    for name, frames in items:
        if x + len(frames) * cell > W:
            x, y = 0, y + cell
        table[name] = [x, y, cell, len(frames)]
        for f in frames:
            atlas.paste(f.resize((cell - 4, cell - 4), Image.LANCZOS), (x + 2, y + 2))
            x += cell
    return y + cell


end = place(SMALL, 128, place(BIG, 256, 0))
assert end <= H, end
mask = atlas.getchannel('A').point(lambda v: 255 if v > 2 else 0)
atlas = Image.composite(atlas, Image.new('RGBA', (W, H), (0, 0, 0, 0)), mask)
out = f'{ROOT}/assets/fx/fx.webp'
atlas.save(out, 'WEBP', quality=QUALITY, method=6, alpha_quality=85)
with open(f'{ROOT}/js/fx/atlas.js', 'w') as f:
    f.write('// متولّد من tools/fx/build.py، ماتعدّلوش بإيدك. اسم: [x, y, حجم الخلية, عدد الفريمات] بالبكسل.\n')
    f.write(f"export const ATLAS = {{ url: new URL('../../assets/fx/fx.webp', import.meta.url).href, w: {W}, h: {H} }};\nexport const SPR = {{\n")
    f.writelines(f'  {k}: {v},\n' for k, v in table.items())
    f.write('};\n')
print(len(table), 'asset', os.path.getsize(out) // 1024, 'KB, rows end', end)
