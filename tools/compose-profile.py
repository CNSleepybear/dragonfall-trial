from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'tests' / '.face'
OUT = ROOT / 'stills' / 'jinyu-profile-before-after.jpg'
SIZE = (560, 580)
FONT = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 25)
SMALL = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 19)
GOLD = (255, 225, 176)
BG = (9, 15, 24)


def fit(path, crop=None):
    image = Image.open(path).convert('RGB')
    if crop:
        image = image.crop(crop)
    return ImageOps.fit(image, SIZE, Image.Resampling.LANCZOS, centering=(.5, .43))


canvas = Image.new('RGB', (1680, 70 + 3 * 610), BG)
draw = ImageDraw.Draw(canvas)
for column, title in enumerate(('艺术图基准', '本轮修复前', '鼻线与发束修复后')):
    draw.text((column * 560 + 18, 15), title, font=FONT, fill=GOLD)
art = fit(ROOT / 'art' / 'cast.webp', (45, 660, 600, 1170))
for row, (shot, caption) in enumerate(((1, '前额与刘海'), (3, '鼻线与侧发'), (5, '侧面轮廓'))):
    y = 70 + row * 610
    images = [art, fit(SOURCE / f'profile-before-{shot}.png'), fit(SOURCE / f'profile-after-{shot}.png')]
    for column, image in enumerate(images):
        canvas.paste(image, (column * 560, y))
    draw.text((18, y + 582), caption, font=SMALL, fill=GOLD)
canvas.save(OUT, quality=94, subsampling=0)
print(OUT)
