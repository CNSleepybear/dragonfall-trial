#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Integrate the five Silver Girls as Dragonfall's playable companions (hero 0..4),
and place the original four companions into city/vale scenes as NPCs.

Idempotent-friendly: keeps a pre-integration backup of touched bundles in
tools/.bundle_backup_main/ and always applies edits to the clean original bundle text.
"""
import os
import json
import shutil
import hashlib
import base64

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
BAK = os.path.join(ROOT, 'tools', '.bundle_backup_main')
os.makedirs(BAK, exist_ok=True)


def load_clean(rel):
    bak = os.path.join(BAK, rel.replace('/', '__'))
    cur = os.path.join(ROOT, rel)
    if not os.path.exists(bak):
        shutil.copyfile(cur, bak)
    return open(bak, encoding='utf-8').read()


def save(rel, text):
    open(os.path.join(ROOT, rel), 'w', encoding='utf-8').write(text)


def rep_once(s, old, new, label=''):
    cnt = s.count(old)
    assert cnt == 1, f'expected 1 occurrence of {label or old[:60]}, found {cnt}'
    return s.replace(old, new, 1)


# 1. Simulation hero metadata u + skill table M + skill4 invuln
sim = load_clean('l-jxrfwNPrmWvy-v39.js')
i0 = sim.find('const u=[')
i1 = sim.find(',d=Math.PI', i0)
assert i0 > 0 and i1 > i0
heroes5 = [
    {"name": "薇尔拉", "title": "时计侦探", "skill": "时隙斩", "desc": "三段时计连斩，起手瞬间免伤。", "color": "#9db8ff", "hp": 118, "sta": 112, "cd": 8, "damage": 32, "tempo": 0.92},
    {"name": "露克丝", "title": "紫金贵女", "skill": "紫晶霜潮", "desc": "向前放出紫晶寒潮，冻结路径上的敌人。", "color": "#c58cff", "hp": 110, "sta": 106, "cd": 9, "damage": 35, "tempo": 1.0},
    {"name": "赤璃", "title": "蔷薇剑姬", "skill": "蔷薇重绽", "desc": "重击震裂地面，重创周围敌人的韧性。", "color": "#ff6b85", "hp": 126, "sta": 116, "cd": 10, "damage": 42, "tempo": 1.05},
    {"name": "月眠", "title": "月光修女", "skill": "月华圣咏", "desc": "击退近身敌人，为同伴和自己恢复生命；弹反时间更长。", "color": "#d2ccff", "hp": 132, "sta": 108, "cd": 11, "damage": 34, "tempo": 1.0},
    {"name": "青栀", "title": "机巧少女", "skill": "齿轮风暴", "desc": "释放四段机巧齿轮连斩，起手瞬间免伤。", "color": "#5fd3c7", "hp": 114, "sta": 120, "cd": 8, "damage": 32, "tempo": 0.88}
]
u_js = json.dumps(heroes5, ensure_ascii=False, separators=(',', ':'))
sim = sim[:i0] + 'const u=' + u_js + sim[i1:]
old_M = 'const M=[{hits:[.105,.285,.49],duration:.76,range:4.1,arc:p,dmg:42,brk:16,push:2},{hits:[.37],duration:.83,range:8.4,arc:2.25,dmg:105,brk:50,push:4},{hits:[.55],duration:1,range:5.1,arc:p,dmg:158,brk:110,push:10},{hits:[.26],duration:.71,range:4.4,arc:p,dmg:92,brk:60,push:18}]'
new_M = old_M[:-1] + ',{hits:[.12,.24,.36,.5],duration:.78,range:4.6,arc:p*1.8,dmg:36,brk:22,push:2.6}]'
sim = rep_once(sim, old_M, new_M, 'skill table M')
sim = rep_once(sim, '0===e.hero&&(e.inv=.42)', '(0===e.hero||4===e.hero)&&(e.inv=.42)', 'skill invuln')
save('l-jxrfwNPrmWvy-v39.js', sim)

# 2. Main view (l-MxOZ): silver hero factory, preload in ready, NPC manager hook
mv = load_clean('l-MxOZSDh5AYPn-v39.js')
mv = ("import { createSilverGameHero, preloadSilverHeroes, beginSilverHeroSession } from './actors/silver-hero-actor.js'\n"
      "import { installSilverNPCs } from './actors/silver-npcs.js'\n") + mv
mv = rep_once(mv, '}(t.type):u(t.hero),', '}(t.type):createSilverGameHero(t.hero, s),', 'ie player factory')
mv = rep_once(
    mv,
    'ready:Promise.all([g.ready,duskSurfaces.ready,dfShrines.ready,O.load().catch(t=>{}),ce(s,a).then(t=>{X=t,O.attach(t)}).catch(t=>{})])',
    'ready:Promise.all([g.ready,duskSurfaces.ready,dfShrines.ready,O.load().catch(t=>{}),ce(s,a).then(t=>{X=t,O.attach(t)}).catch(t=>{}),preloadSilverHeroes()])',
    'ready preload'
)
mv = rep_once(mv, 'const contact39=makeImpact(s,a),', 'const silverNPCs=(beginSilverHeroSession(),installSilverNPCs(s,Pt)),contact39=makeImpact(s,a),', 'npc manager init')
mv = rep_once(mv, 'for(const t of et){const e=La(t,', 'silverNPCs.update(t,u,n,p);for(const t of et){const e=La(t,', 'npc update hook')
mv = rep_once(mv, 'dispose:function(){const t=new Set;', 'dispose:function(){silverNPCs.dispose();const t=new Set;', 'view dispose npc cleanup')
save('l-MxOZSDh5AYPn-v39.js', mv)

# 3. Main UI (l-DPLZU): portraits, 5 cards, lore lines, hero 4 safe skill icon, prepare NPC outfits
ui = load_clean('l-DPLZU-zM_u1o-v39.js')
old_F = 'function F(e){return`<i aria-hidden="true" class="portrait" style="background-position:${e%2*100}% ${e>1?100:0}%"></i>`}'
new_F = ('function F(e){const gid=[1,2,3,5,4][e]||1;return`<i aria-hidden="true" class="portrait silver-portrait" style="background:url(\'./art/silver-portraits/g${gid}.webp\') center 20%/cover no-repeat"></i>`}\n'
         'function CARD_ART(a){const gid=[1,2,3,5,4][a]||1;return`<i aria-hidden="true" class="portrait card-art" style="background:url(\'./assets/silver-girls/concepts/girl${gid}-front.jpg\') center 18%/cover no-repeat"></i>`}')
ui = rep_once(ui, old_F, new_F, 'F portrait')
old_card = '${F(a)}<i class="mists"></i><span class="role">${t.title}</span><strong>${t.name}</strong><span class="roleTag">${["双刃 · 速攻","霜剑 · 控制","重剑 · 破韧","玉剑 · 回复"][a]}</span>'
new_card = '${CARD_ART(a)}<i class="mists"></i><span class="role">${t.title}</span><strong>${t.name}</strong><span class="roleTag">${["时计双刃 · 速攻","紫晶魔导 · 控制","蔷薇重剑 · 破韧","月华圣杖 · 回复","机巧齿轮 · 连击"][a]}</span>'
ui = rep_once(ui, old_card, new_card, 'select card template')
i_t0 = ui.find('const Tt=[')
i_t1 = ui.find('];function At(', i_t0)
assert i_t0 > 0 and i_t1 > i_t0
lore5 = [
    '出身白银城贵族侦探世家的大小姐，斜戴深蓝小礼帽，腰间银色怀表藏着家族最后的秘密。',
    '香槟金罗马卷与金线刺绣蓬蓬裙。腰间紫水晶钥匙，传说能打开白银塔最深处的密室。',
    '蔷薇茶馆的神秘少女，裙摆蝴蝶结下系着未寄出的情书，以及一段见不得光的秘密。',
    '银雾圣堂钟楼的月光修女，记得每一位信徒祈愿时的名字，也听得见白银低语。',
    '白银城最年轻的机械师，护目镜推上额头时，连铜管都会在阳光下发亮。'
]
ui = ui[:i_t0] + 'const Tt=' + json.dumps(lore5, ensure_ascii=False, separators=(',', ':')) + ui[i_t1 + 1:]
ui = rep_once(ui, 'he[s[0].hero]', 'he[s[0].hero%he.length]', 'skill icon modulo')
ui = rep_once(ui, 'const t=e?.realm?.active?We:[...We,4]', 'const t=[0,1,2,3]', 'prepare NPC wardrobes')
assert ui.count('<a href="./cast.html">同行者图鉴</a>') >= 1
ui = ui.replace('<a href="./cast.html">同行者图鉴</a>', '<a href="./cast.html">故人图鉴</a>')
save('l-DPLZU-zM_u1o-v39.js', ui)

# SRI for main entry + card 5-column CSS override
idx = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
import re
sri_main = 'sha384-' + base64.b64encode(hashlib.sha384(open(os.path.join(ROOT, 'l-DPLZU-zM_u1o-v39.js'), 'rb').read()).digest()).decode()
idx = re.sub(r'integrity="sha384-[^"]+" src="l-DPLZU-zM_u1o-v39\.js"', 'integrity="' + sri_main + '" src="l-DPLZU-zM_u1o-v39.js"', idx)
extra_css = ('<style id="silver-five-ui">'
             '.choose .cards{grid-template-columns:repeat(5,minmax(0,1fr));max-width:min(1200px,92vw);margin-left:auto;margin-right:auto;gap:min(1.2vw,2vh)}'
             '.choose .card{aspect-ratio:1/1.32}'
             '.card .card-art{position:absolute;top:0;left:0;width:100%;aspect-ratio:1/1.32;z-index:-2;filter:saturate(1.05) brightness(.92)}'
             '.choose .card .roleTag{font-size:clamp(9px,1.15vh,12px)}'
             '.silver-portrait{background-size:cover!important;background-position:center 20%!important}'
             '</style></head>')
if 'id="silver-five-ui"' not in idx:
    idx = idx.replace('</head>', extra_css, 1)
open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8').write(idx)

# 4. Keep legacy cast.html archive & studio on LEGACY_HEROES (the original 4 NPCs)
for rel, alias in [('l-B3xyq1-dn29P-v39.js', 't'), ('l-0R9eNuuFOutG-v39.js', 'M')]:
    s = load_clean(rel)
    # Note: B3xyq1 & l-0R9e were not edited earlier except l-B3xyq1 wasn't touched; clean backup == current
    old_imp = f'import{{H as {alias}}}from"./l-jxrfwNPrmWvy-v39.js"'
    new_imp = f'import{{LEGACY_HEROES as {alias}}}from"./actors/legacy-heroes.js"'
    s = rep_once(s, old_imp, new_imp, f'legacy H import {rel}')
    save(rel, s)

# cast.html SRI + title to 故人图鉴 (keep Silver Codex link added earlier)
ch_path = os.path.join(ROOT, 'cast.html')
ch = open(ch_path, encoding='utf-8').read()
# also ensure link to Silver Codex present even if cast.html restored? (we didn't overwrite cast.html from backup)
if './silver-codex.html' not in ch:
    ch = ch.replace('<div><a href="./reel.html">宣传片</a>', '<div><a href="./reel.html">宣传片</a><a href="./silver-codex.html" style="color:#f0d398">白银图鉴</a>', 1)
sri_cast = 'sha384-' + base64.b64encode(hashlib.sha384(open(os.path.join(ROOT, 'l-B3xyq1-dn29P-v39.js'), 'rb').read()).digest()).decode()
ch = re.sub(r'integrity="sha384-[^"]+" src="l-B3xyq1-dn29P-v39\.js"', 'integrity="' + sri_cast + '" src="l-B3xyq1-dn29P-v39.js"', ch)
ch = ch.replace('<h1>同行者图鉴</h1>', '<h1>故人图鉴</h1>').replace('同行者图鉴 · 龙城逆月', '故人图鉴 · 原同行者')
open(ch_path, 'w', encoding='utf-8').write(ch)

# 5. Challenge mode labels (dynamic modules, no SRI)
hu_path = os.path.join(ROOT, 'harbor', 'ui.js')
hu = open(hu_path, encoding='utf-8').read()
hu = hu.replace("const classes=['双影快步','轻身凝霜','沉肩蓄势','沉稳架势']", "const classes=['时计速斩','紫晶霜潮','蔷薇破韧','月华圣杖','齿轮风暴']")
hu = hu.replace("const labels=['绫夜','白凛','烬羽','沧衡']", "const labels=['薇尔拉','露克丝','赤璃','月眠','青栀']")
open(hu_path, 'w', encoding='utf-8').write(hu)

su_path = os.path.join(ROOT, 'silk', 'ui.js')
su = open(su_path, encoding='utf-8').read()
su = su.replace("const names=['绫夜','白凛','烬羽','沧衡']", "const names=['薇尔拉','露克丝','赤璃','月眠','青栀']")
open(su_path, 'w', encoding='utf-8').write(su)

print('Main-game Silver Five integration patches applied. Main SRI:', sri_main, 'Cast SRI:', sri_cast)
