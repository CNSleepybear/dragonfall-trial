from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'tests' / '.face'
OUT = ROOT / 'stills'
OUT.mkdir(exist_ok=True)
FONT = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 26)
SMALL = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 20)
GOLD = (255, 225, 176)
BG = (9, 15, 24)


def version_image(version, shot):
    path = SOURCE / f'{version}-{shot}.png'
    if version == 'before' and not path.is_file():
        return SOURCE / f'profile-before-{shot}.png'
    return path


def fitted(path, size, crop=None):
    image = Image.open(path).convert('RGB')
    if crop:
        image = image.crop(crop)
    return ImageOps.fit(image, size, Image.Resampling.LANCZOS, centering=(.5, .43))


def header(draw, x, y, text, small=False):
    draw.text((x + 18, y + 14), text, font=SMALL if small else FONT, fill=GOLD)


# Approved art, the previous model, and the restored model at the same review size.
size = (560, 650)
canvas = Image.new('RGB', (1680, 720), BG)
draw = ImageDraw.Draw(canvas)
for column, title in enumerate(('艺术图基准', '修复前', '修复后')):
    header(draw, column * 560, 0, title)
art = fitted(ROOT / 'art' / 'cast.webp', size, (45, 660, 600, 1170))
before = fitted(version_image('before', 1), size, (100, 0, 800, 800))
after = fitted(SOURCE / 'after-1.png', size, (100, 0, 800, 800))
for column, image in enumerate((art, before, after)):
    canvas.paste(image, (column * 560, 70))
canvas.save(OUT / 'face-art-before-after.jpg', quality=94, subsampling=0)

# Five unchanged camera stations, before on the left and after on the right.
shots = ['灯下凝眸', '瞳中映月', '逆光发束', '廊下侧影', '檐下回眸']
size = (640, 400)
canvas = Image.new('RGB', (1280, 70 + len(shots) * 430), BG)
draw = ImageDraw.Draw(canvas)
header(draw, 0, 0, '修复前')
header(draw, 640, 0, '修复后')
for row, title in enumerate(shots):
    y = 70 + row * 430
    for column, version in enumerate(('before', 'after')):
        image = fitted(version_image(version, row + 1), size)
        canvas.paste(image, (column * 640, y))
    draw.text((18, y + 398), f'{row + 1:02d}  {title}', font=SMALL, fill=GOLD)
canvas.save(OUT / 'face-before-after-sequence.jpg', quality=93, subsampling=0)

# Final four-character review.
canvas = Image.new('RGB', (1080, 820), BG)
draw = ImageDraw.Draw(canvas)
entries = [
    ('after-4.png', '烬羽 · 红瞳与收紧下颌'),
    ('hero0.png', '绫夜 · 冷色狭眼'),
    ('hero1.png', '白凛 · 冰蓝虹膜'),
    ('hero3.png', '沧衡 · 独立眼形'),
]
for index, (file, title) in enumerate(entries):
    x, y = (index % 2) * 540, (index // 2) * 410
    image = fitted(SOURCE / file, (540, 360))
    canvas.paste(image, (x, y))
    header(draw, x, y + 360, title, small=True)
canvas.save(OUT / 'cast-face-restored.jpg', quality=93, subsampling=0)
print(OUT / 'face-art-before-after.jpg')
print(OUT / 'face-before-after-sequence.jpg')
print(OUT / 'cast-face-restored.jpg')
