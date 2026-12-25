from pathlib import Path
import sys
LABEL = next((arg.split('=', 1)[1] for arg in sys.argv if arg.startswith('--label=')), 'critical')
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'tests' / '.combat'
OUT = ROOT / 'stills' / 'combat-expression-critical.jpg'
STATES = [('roll', '翻滚收势 · 16f+24f'), ('hurt', '受击 · 8%'), ('dead', '死亡 · 72%')]
HEROES = ['绫夜', '白凛', '烬羽', '沧衡']
CELL = (400, 200)
FONT = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 23)
SMALL = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 18)
GOLD = (255, 225, 176)
BG = (9, 15, 24)
canvas = Image.new('RGB', (CELL[0] * len(STATES), 70 + CELL[1] * len(HEROES) + 30 * len(HEROES)), BG)
draw = ImageDraw.Draw(canvas)
for column, (_, title) in enumerate(STATES):
    draw.text((column * CELL[0] + 18, 17), title, font=FONT, fill=GOLD)
for row, name in enumerate(HEROES):
    y = 70 + row * (CELL[1] + 30)
    for column, (state, _) in enumerate(STATES):
        image = Image.open(SOURCE / f'{LABEL}-hero{row}-{state}.png').convert('RGB')
        image = ImageOps.fit(image, CELL, Image.Resampling.LANCZOS, centering=(.5, .43))
        canvas.paste(image, (column * CELL[0], y))
    draw.text((18, y + CELL[1] + 3), name, font=SMALL, fill=GOLD)
canvas.save(OUT, quality=94, subsampling=0)
print(OUT)
