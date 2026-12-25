from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'stills'/'jinyu-vitality-contact.jpg'
W,H=1500,1120
canvas=Image.new('RGB',(W,H),(8,14,22));draw=ImageDraw.Draw(canvas)
title=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',34)
label=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',23)
small=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',18)
draw.text((28,22),'烬羽 · 呼吸、表情与真实触摸',font=title,fill=(255,229,184))
draw.text((30,70),'同一实时 3D 模型｜修改前待机 / 修改后待机 / 移动端长按 / 移动端抚摸',font=small,fill=(183,199,211))
items=[
 ('01  修改前 · 待机',ROOT/'tests'/'.face'/'before-hero2-idle.png'),
 ('02  修改后 · 待机',ROOT/'tests'/'.combat'/'combat-hero2-idle.png'),
 ('03  真实触屏 · 按住',ROOT/'tests'/'.contact'/'mobile-hold.png'),
 ('04  真实触屏 · 抚摸',ROOT/'tests'/'.contact'/'mobile-pat.png')]
cellW,cellH=716,438
for i,(name,path) in enumerate(items):
 x=24+(i%2)*734;y=112+(i//2)*466
 draw.rounded_rectangle((x,y,x+cellW,y+cellH),radius=8,fill=(13,22,31),outline=(83,91,96),width=1)
 image=Image.open(path).convert('RGB');thumb=ImageOps.contain(image,(cellW-16,cellH-54),Image.Resampling.LANCZOS)
 canvas.paste(thumb,(x+(cellW-thumb.width)//2,y+42+(cellH-54-thumb.height)//2))
 draw.text((x+14,y+10),name,font=label,fill=(244,215,165))
draw.text((28,1054),'四名 NPC：四相呼吸 + 非固定眨眼　｜　点触 / 按住 / 抚摸均来自真实指针与触屏输入',font=small,fill=(202,214,215))
canvas.save(OUT,quality=94,subsampling=0);print(OUT)
