from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'tests' / '.face'
OUT = ROOT / 'stills'
SIZE = (560, 580)
FONT = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 24)
SMALL = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 19)
GOLD = (255, 225, 176)
BG = (9, 15, 24)


def fit(path, crop=None, size=SIZE):
    image = Image.open(path).convert('RGB')
    if crop:
        image = image.crop(crop)
    return ImageOps.fit(image, size, Image.Resampling.LANCZOS, centering=(.5, .43))


crops = {
    0: (35, 30, 585, 600),
    1: (650, 25, 1210, 600),
    3: (660, 660, 1210, 1200),
}
names = {0: '绫夜 · 冷银双马尾', 1: '白凛 · 冰蓝高马尾', 3: '沧衡 · 深青分束'}
canvas = Image.new('RGB', (1680, 70 + 3 * 610), BG)
draw = ImageDraw.Draw(canvas)
for column, title in enumerate(('各自艺术图', '修复前', '修复后')):
    draw.text((column * 560 + 18, 15), title, font=FONT, fill=GOLD)
for row, hero in enumerate((0, 1, 3)):
    y = 70 + row * 610
    images = [
        fit(ROOT / 'art' / 'cast.webp', crops[hero]),
        fit(SOURCE / f'cast-profile-before-hero{hero}-side.png'),
        fit(SOURCE / f'cast-after-hero{hero}-side.png'),
    ]
    for column, image in enumerate(images):
        canvas.paste(image, (column * 560, y))
    draw.text((18, y + 582), names[hero], font=SMALL, fill=GOLD)
canvas.save(OUT / 'cast-profile-before-after.jpg', quality=94, subsampling=0)

# Keep the four-character overview in sync with the final meshes.
canvas = Image.new('RGB', (1080, 820), BG)
draw = ImageDraw.Draw(canvas)
entries = [
    ('profile-fixed-4.png', '烬羽 · 红瞳与薄片发束'),
    ('cast-after-hero0-front.png', '绫夜 · 冷银双马尾'),
    ('cast-after-hero1-front.png', '白凛 · 冰蓝高马尾'),
    ('cast-after-hero3-front.png', '沧衡 · 深青分束'),
]
for index, (file, title) in enumerate(entries):
    x, y = (index % 2) * 540, (index // 2) * 410
    image = fit(SOURCE / file, size=(540, 360))
    canvas.paste(image, (x, y))
    draw.text((x + 18, y + 374), title, font=SMALL, fill=GOLD)
canvas.save(OUT / 'cast-face-restored.jpg', quality=93, subsampling=0)
print(OUT / 'cast-profile-before-after.jpg')
print(OUT / 'cast-face-restored.jpg')
