from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import io
import os
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'tests' / '.motion' / 'compare'
PROBE = '--probe' in sys.argv
FRAMES = [578] if PROBE else list(range(548, 633))
SIZE = (900, 650)
CROP = (220, 100, 1120, 750)
FONT_PATH = Path('C:/Windows/Fonts/msyh.ttc')
FONT = ImageFont.truetype(str(FONT_PATH), 24)
SMALL = ImageFont.truetype(str(FONT_PATH), 15)


def action(frame):
    if frame < 560:
        return '弹反 · 迎击'
    if frame < 592:
        return '重击 · 蓄势与接触'
    return '轻击 · 收势'


def label(canvas, column, version, frame):
    draw = ImageDraw.Draw(canvas)
    x = column * SIZE[0] + 22
    draw.rounded_rectangle((x, 20, x + (310 if version == 41 else 142), 60), radius=5,
                           fill=(7, 16, 29), outline=(174, 145, 96), width=1)
    text = 'V40 旧版' if version == 40 else 'V41 新版 · 肩峰联动'
    draw.text((x + 12, 25), text, font=FONT, fill=(255, 227, 174))
    draw.text((x + 2, 68), f'同一回放帧 {frame} · 0.5× 慢放', font=SMALL, fill=(228, 233, 239))
    draw.text((x + 2, SIZE[1] - 34), action(frame), font=SMALL, fill=(228, 233, 239))


def compose(frame):
    canvas = Image.new('RGB', (SIZE[0] * 2, SIZE[1]), '#07101d')
    for column, version in enumerate((40, 41)):
        name = f'probe-{frame}.jpg' if PROBE else f'{frame}.jpg'
        image = Image.open(SOURCE / f'v{version}' / name).convert('RGB')
        image = image.crop(CROP).resize(SIZE, Image.Resampling.LANCZOS)
        canvas.paste(image, (column * SIZE[0], 0))
        label(canvas, column, version, frame)
    draw = ImageDraw.Draw(canvas)
    draw.line((SIZE[0], 0, SIZE[0], SIZE[1]), fill=(174, 145, 96), width=2)
    return canvas


if PROBE:
    output = SOURCE / 'probe.jpg'
    compose(578).save(output, quality=94, subsampling=0)
    print(output)
    raise SystemExit(0)

output_dir = ROOT / 'stills'
output_dir.mkdir(exist_ok=True)
poster = output_dir / 'motion-v40-v41.jpg'
compose(578).save(poster, quality=94, subsampling=0)
sequence = Image.new('RGB', (SIZE[0] * 2, SIZE[1] * 3), '#07101d')
for row, frame in enumerate((556, 578, 612)):
    sequence.paste(compose(frame), (0, row * SIZE[1]))
sequence_path = output_dir / 'motion-v40-v41-sequence.jpg'
sequence.save(sequence_path, quality=93, subsampling=0)
print(poster)
print(sequence_path)

ffmpeg = os.environ.get('FFMPEG_PATH')
if not ffmpeg:
    candidate = Path(os.environ.get('LOCALAPPDATA', '')) / 'ms-playwright' / 'ffmpeg-1011' / 'ffmpeg-win64.exe'
    ffmpeg = str(candidate) if candidate.is_file() else 'ffmpeg'
video = output_dir / 'motion-v40-v41.webm'
command = [
    ffmpeg, '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '30', '-i', 'pipe:0',
    '-c:v', 'libvpx', '-b:v', '2M', '-crf', '30', '-pix_fmt', 'yuv420p',
    '-threads', '4', '-an', str(video)
]
process = subprocess.Popen(command, stdin=subprocess.PIPE)
try:
    for frame in FRAMES:
        buffer = io.BytesIO()
        compose(frame).save(buffer, format='JPEG', quality=91, subsampling=0)
        process.stdin.write(buffer.getvalue())
finally:
    if process.stdin:
        process.stdin.close()
result = process.wait()
if result:
    raise SystemExit(result)
print(video)
