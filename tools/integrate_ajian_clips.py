#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Wire the 10 baked Ajian Motion (MIT) full-body `aj_*` clips into Silver Codex,
Star Sanctum trial drawer, credits and tests (GLB injection done by tools/ajian_retarget.py)."""

# 1. roster.js metadata
p = 'silver/roster.js'
s = open(p, encoding='utf-8').read()
if 'AJIAN_CLIP_GROUP' not in s:
    aj_group = """
export const AJIAN_CLIP_GROUP = [
  'Ajian 程序化全身动作', 'Ajian Motion · MIT 全身 IK 重定向 · 10 套扩展', [
    ['aj_step_fwd', '向前迈步'], ['aj_step_back', '向后退步'], ['aj_step_side', '侧向迈步'],
    ['aj_turn_look', '转身回看'], ['aj_wave_turn', '转身招手'], ['aj_run_wave', '小跑招手'],
    ['aj_pickup', '俯身拾物'], ['aj_offer', '左迈献礼'], ['aj_wrist_flurry', '腕部疾切'], ['aj_sword_salute', '骑士持剑礼']
  ]
]
"""
    s = s.replace("export const ALL_CLIP_GROUPS = [...CLIP_GROUPS_ORIGINAL, ...STRIDE_GROUPS]",
                  aj_group + "\nexport const ALL_CLIP_GROUPS = [...CLIP_GROUPS_ORIGINAL, ...STRIDE_GROUPS]")
    s = s.replace("for (const [, , items] of [...ALL_CLIP_GROUPS, BATTLE_CLIP_GROUP])",
                  "for (const [, , items] of [...ALL_CLIP_GROUPS, BATTLE_CLIP_GROUP, AJIAN_CLIP_GROUP])")
    s = s.replace("// Battle clip contact timing (phase fraction of duration where hit lands)",
"""Object.assign(CLIP_NOTES, {
  aj_step_fwd: 'Ajian forward 全身迈步轨迹：真实单步前跨与重心转移（约 0.5 m 位移，重播自动归位）。',
  aj_step_back: 'Ajian back 后撤步轨迹：重心后移与退步支撑脚切换（含小幅位移）。',
  aj_step_side: 'Ajian left 侧向迈步轨迹：横向跨步与骨盆侧倾配合。',
  aj_turn_look: 'Ajian open 全身转身回看：髋、胸、颈、头依次拧转回视，脚步随重心 pivot。',
  aj_wave_turn: 'Ajian 12 号 06-wave 回头招手：转身后自然抬手挥手，肩肘腕连贯传递，张手手指预设。',
  aj_run_wave: 'Ajian run-hello 经线性位移扣除转化的原地小跑招手循环：跑步腿部倒腾与单手挥动全身协调。',
  aj_pickup: 'Ajian raise-cup 动作本体段（裁去走近桌面前导并归零净漂移）：屈膝下蹲拾取与起身还原。',
  aj_offer: 'Ajian 21 号 offer-left 左迈双手献礼：迈左步配合上身双手前递的礼仪动作。',
  aj_wrist_flurry: 'Ajian 35 号 chop-wrist 手腕主导快速下切的最密集 2.9 秒核心段（自动按腕部速度裁取）。',
  aj_sword_salute: '使用 Ajian 事件场景引擎（bow+arm+look+nod）编排并经其膝 IK 求解的骑士持剑礼，刃尖精确瞄准上扬。'
})

// Battle clip contact timing (phase fraction of duration where hit lands)""")
    open(p, 'w', encoding='utf-8').write(s)

# 2. codex.js
p = 'silver/codex.js'
s = open(p, encoding='utf-8').read()
def rep(old, new):
    global s
    assert old in s, f'codex NOT FOUND: {old[:80]}'
    s = s.replace(old, new, 1)

rep("import { SILVER_ROSTER, ALL_CLIP_GROUPS, BATTLE_CLIP_GROUP, BATTLE_TIMING, CLIP_LABEL, CLIP_NOTES } from './roster.js'",
    "import { SILVER_ROSTER, ALL_CLIP_GROUPS, BATTLE_CLIP_GROUP, AJIAN_CLIP_GROUP, BATTLE_TIMING, CLIP_LABEL, CLIP_NOTES } from './roster.js'")

rep("    if (!name.startsWith('cb_') && opts.markSeen !== false) {",
    "    if (!name.startsWith('cb_') && !name.startsWith('aj_') && opts.markSeen !== false) {")
rep("    const actor = this.actors[this.charIdx]\n    if (actor && !this.lineup) {\n      actor.playClip(name, opts.fade ?? 0.24, this.speedMul, false)",
    "    const actor = this.actors[this.charIdx]\n    if (actor && !this.lineup) {\n      actor.outer.position.set(0, 0, 0) // reset root-motion offset when replaying\n      actor.playClip(name, opts.fade ?? 0.24, this.speedMul, false)")

rep("""    const isBattle = k.startsWith('cb_')
    const isOrig = CLIP_GROUP_NAME[k] === '原创定制动作'
    if (this.filter === 'battle' && !isBattle) return false
    if (isBattle && ['original', 'stride', 'unseen'].includes(this.filter)) return false""",
    """    const isBattle = k.startsWith('cb_')
    const isAjian = k.startsWith('aj_')
    const isOrig = CLIP_GROUP_NAME[k] === '原创定制动作'
    if (this.filter === 'battle' && !isBattle) return false
    if (this.filter === 'ajian' && !isAjian) return false
    if (isBattle && ['original', 'stride', 'unseen', 'ajian'].includes(this.filter)) return false
    if (isAjian && ['original', 'stride', 'unseen', 'battle'].includes(this.filter)) return false""")

rep("""        <button data-f="battle" class="${this.filter === 'battle' ? 'active' : ''}">实战剑术 9</button>""",
    """        <button data-f="battle" class="${this.filter === 'battle' ? 'active' : ''}">实战剑术 9</button>
        <button data-f="ajian" class="${this.filter === 'ajian' ? 'active' : ''}">Ajian 全身 10</button>""")

rep("""    const groups = this.filter === 'battle' ? [BATTLE_CLIP_GROUP] : (this.filter === 'all' || this.search) ? [...ALL_CLIP_GROUPS, BATTLE_CLIP_GROUP] : ALL_CLIP_GROUPS""",
    """    const groups = this.filter === 'battle' ? [BATTLE_CLIP_GROUP] : this.filter === 'ajian' ? [AJIAN_CLIP_GROUP] : (this.filter === 'all' || this.search) ? [...ALL_CLIP_GROUPS, BATTLE_CLIP_GROUP, AJIAN_CLIP_GROUP] : ALL_CLIP_GROUPS""")

rep("""      const isB = items[0][0].startsWith('cb_')""",
    """      const isB = items[0][0].startsWith('cb_') || items[0][0].startsWith('aj_')""")

rep("""          const battle = k.startsWith('cb_')
          return `<button class="clip-btn ${battle ? 'battle' : ''} ${k === this.currentClip ? 'active' : ''} ${!battle && seen ? 'seen' : ''}" data-clip="${k}" title="${k}">
            ${battle ? '' : `<span class="star">✦</span>`}${label}<span class="lp ${battle ? '' : loop ? '' : 'hold'}">${battle ? '战' : loop ? '循' : '定'}</span>""",
    """          const battle = k.startsWith('cb_'), ajian = k.startsWith('aj_'), isExt = battle || ajian
          return `<button class="clip-btn ${battle ? 'battle' : ''} ${ajian ? 'ajian' : ''} ${k === this.currentClip ? 'active' : ''} ${!isExt && seen ? 'seen' : ''}" data-clip="${k}" title="${k}">
            ${isExt ? '' : `<span class="star">✦</span>`}${label}<span class="lp ${battle ? '' : loop ? '' : 'hold'}">${battle ? '战' : ajian ? (loop ? '循' : '礼') : loop ? '循' : '定'}</span>""")

rep("    const src = k.startsWith('cb_') ? 'Quaternius UAL2 剑术（CC0 1.0）· 双轴方向对齐 + 刃尖瞄准烘焙' : CLIP_GROUP_NAME[k] === '原创定制动作' ? '原创定制动作' : 'Stride 标准动作（MIT License, jakey）· 双轴对齐重定向'",
    "    const src = k.startsWith('cb_') ? 'Quaternius UAL2 剑术（CC0 1.0）· 双轴方向对齐 + 刃尖瞄准烘焙' : k.startsWith('aj_') ? 'Ajian Motion（MIT License, Ajian-Motion）· 全身脚踝 IK 重定向（不含阿笺人物资产）' : CLIP_GROUP_NAME[k] === '原创定制动作' ? '原创定制动作' : 'Stride 标准动作（MIT License, jakey）· 双轴对齐重定向'")
open(p, 'w', encoding='utf-8').write(s)

# 3. codex.css ajian button tint
c = open('silver/codex.css', encoding='utf-8').read()
if '.clip-btn.ajian' not in c:
    c += """
.clip-btn.ajian { border-color: rgba(95, 211, 199, 0.28); background: rgba(95, 211, 199, 0.05); }
.clip-btn.ajian.active { border-color: #8ef2e8; background: rgba(95, 211, 199, 0.16); }
.clip-btn.ajian .lp { color: #7fe6dc; }
"""
    open('silver/codex.css', 'w', encoding='utf-8').write(c)

# 4. game.js drawer & emote lock break + silver-play.html copy
g = open('silver/game.js', encoding='utf-8').read()
g = g.replace("import { SILVER_ROSTER, ARENA_INFO, ALL_CLIP_GROUPS, BATTLE_CLIP_GROUP, BATTLE_TIMING, CLIP_LABEL, approachAngle, clampAngle } from './roster.js'",
              "import { SILVER_ROSTER, ARENA_INFO, ALL_CLIP_GROUPS, BATTLE_CLIP_GROUP, AJIAN_CLIP_GROUP, BATTLE_TIMING, CLIP_LABEL, approachAngle, clampAngle } from './roster.js'")
g = g.replace("星庭动作试演库 · 50 套（含 9 套剑术）", "星庭动作试演库 · 60 套（含剑术与 Ajian 全身动作）")
g = g.replace("<div class=\"ad-groups\">${[BATTLE_CLIP_GROUP, ...ALL_CLIP_GROUPS]", "<div class=\"ad-groups\">${[BATTLE_CLIP_GROUP, AJIAN_CLIP_GROUP, ...ALL_CLIP_GROUPS]")
g = g.replace("    if (clipName.startsWith('cb_') && !['cb_idle', 'cb_guard', 'cb_hit', 'cb_down'].includes(clipName)) u.actor.emitTrail(0.4)",
              "    if ((clipName.startsWith('cb_') && !['cb_idle', 'cb_guard', 'cb_hit', 'cb_down'].includes(clipName)) || clipName === 'aj_wrist_flurry') u.actor.emitTrail(0.4)")
# Break non-combat emote lock on WASD movement input
old_lock = """    // Skill cast / stand-up / emote lock window: immobilize briefly
    if (u.actor.lockTimer > 0 || u.lockMove > 0) {
      u.speed = 0
      return
    }"""
new_lock = """    // Skill cast lock stays committal; emote/step locks can be cancelled immediately by movement input
    if (input.len > 0.05 && u.actor.lockTimer > 0 && u.actor.lockClip !== 'magic' && !u.atk) {
      u.actor.lockTimer = 0; u.actor.lockClip = null; u.lockMove = 0; u.emote = null
    }
    // Skill cast / stand-up lock window: immobilize briefly
    if (u.actor.lockTimer > 0 || u.lockMove > 0) {
      u.speed = 0
      return
    }"""
assert old_lock in g
g = g.replace(old_lock, new_lock)
open('silver/game.js', 'w', encoding='utf-8').write(g)

h = open('silver-play.html', encoding='utf-8').read()
h = h.replace('41+9 套动作驱动', '60 套动作驱动').replace('<span><kbd>B</kbd> 50动作库</span>', '<span><kbd>B</kbd> 60动作库</span>')
open('silver-play.html', 'w', encoding='utf-8').write(h)

# 5. credits.html Ajian Motion MIT attribution
c = open('credits.html', encoding='utf-8').read()
if 'AJIAN-LICENSE.txt' not in c:
    aj_credit = ('<p><a href="https://github.com/Ajian-Motion/ajian-motion">Ajian Motion</a>（fork 参考：CNSleepybear/ajian-motion）· '
                 '<a href="./vendor/AJIAN-LICENSE.txt">MIT License</a>（许可说明见 <a href="./vendor/AJIAN-NOTICE.md">NOTICE</a>）。'
                 '五位白银少女的 10 套 <code>aj_*</code> 全身动作由该引擎的示例轨迹与场景事件合成器生成并经全身膝 IK 重定向烘焙；'
                 '遵循其许可划分，仅使用 MIT 引擎与动作数据，未使用、未加载阿笺（Ajian AC02）角色模型或人物资产。</p>\n')
    anchor = '<h2>场景材质</h2>'
    assert anchor in c
    c = c.replace(anchor, aj_credit + anchor, 1)
    open('credits.html', 'w', encoding='utf-8').write(c)

# 6. tests/silver.mjs updates
t = open('tests/silver.mjs', encoding='utf-8').read()
t = t.replace("const { SILVER_ROSTER, ALL_CLIP_GROUPS, BATTLE_CLIP_GROUP, CLIP_LABEL, CLIP_NOTES, GAIT_SPEC, ARENA_INFO } = rosterMod",
              "const { SILVER_ROSTER, ALL_CLIP_GROUPS, BATTLE_CLIP_GROUP, AJIAN_CLIP_GROUP, CLIP_LABEL, CLIP_NOTES, GAIT_SPEC, ARENA_INFO } = rosterMod")
t = t.replace("const allBakedKeys = [...keys, ...battleKeys]",
              "const ajianKeys = AJIAN_CLIP_GROUP[2].map(([k]) => k)\nassert.equal(ajianKeys.length, 10, 'expected 10 Ajian full-body clips')\nfor (const [k, label] of AJIAN_CLIP_GROUP[2]) assert.ok(CLIP_LABEL[k] === label && CLIP_NOTES[k]?.length >= 8, `ajian label/note ${k}`)\nconst allBakedKeys = [...keys, ...battleKeys, ...ajianKeys]")
t = t.replace("assert.equal(anims.length, 50, `girl${p.id} should have 50 clips (41 + 9 battle)`)",
              "assert.equal(anims.length, 60, `girl${p.id} should have 60 clips (41 + 9 battle + 10 ajian)`)")
t = t.replace("    if (a.name.startsWith('cb_')) assert.ok(a.extras?.source?.includes('Quaternius'), `battle source tag ${a.name}`)",
              "    if (a.name.startsWith('cb_')) assert.ok(a.extras?.source?.includes('Quaternius'), `battle source tag ${a.name}`)\n    else if (a.name.startsWith('aj_')) { assert.ok(a.extras?.source?.includes('Ajian'), `ajian source tag ${a.name}`); assert.equal(!!a.extras?.loop, a.name === 'aj_run_wave', `ajian loop flag ${a.name}`) }")
t = t.replace("for (const f of ['vendor/STRIDE-LICENSE.txt', 'vendor/MOTION-LAB-LICENSE.txt', 'vendor/STRIDE-NOTICES.md']) {",
              "for (const f of ['vendor/STRIDE-LICENSE.txt', 'vendor/MOTION-LAB-LICENSE.txt', 'vendor/STRIDE-NOTICES.md', 'vendor/AJIAN-LICENSE.txt', 'vendor/AJIAN-NOTICE.md']) {")
t = t.replace("console.log('Silver Five integration passed: 5 characters, 41+9=50 clips each,",
              "console.log('Silver Five integration passed: 5 characters, 60 clips each (41+9+10),")
open('tests/silver.mjs', 'w', encoding='utf-8').write(t)

# 7. Add Ajian browser checks into tests/silver-browser.mjs
b = open('tests/silver-browser.mjs', encoding='utf-8').read()
if "data-f=\"ajian\"" not in b:
    old_anchor = "  // Wallpaper download works"
    aj_test = """  // Ajian 10 full-body clips group & playback (excluded from 41 core progress)
  await page.click('[data-f="ajian"]')
  assert.equal(await page.locator('#panel-actions [data-clip]').count(), 10, 'Ajian filter shows 10 clips')
  await page.click('[data-clip="aj_sword_salute"]')
  await page.waitForTimeout(350)
  assert.equal((await page.evaluate(() => window.__codex.state())).clip, 'aj_sword_salute')
  assert.equal((await page.evaluate(() => window.__codex.state())).seenClips.length, 41, 'Ajian preview does not alter 41 core progress')
  await page.click('[data-cam="threeq"]')
  await page.waitForTimeout(150)
  await page.screenshot({ path: 'stills/silver-codex-ajian.jpg', type: 'jpeg', quality: 90 })

"""
    assert old_anchor in b
    b = b.replace(old_anchor, aj_test + old_anchor, 1)
open('tests/silver-browser.mjs', 'w', encoding='utf-8').write(b)

print('Ajian integration into UI & tests completed')
