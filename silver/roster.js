// Shared metadata for the five Silver Girls: codex profiles, combat kit and 41-action library.
export const CLIP_GROUPS_ORIGINAL = [
  ['原创定制动作', 'Original · 12 套', [
    ['idle', '甜美待机'], ['walk', '轻盈漫步'], ['run', '元气奔跑'],
    ['wave', '挥手卖萌'], ['heart', '双手比心'], ['bow', '提裙鞠躬'],
    ['dance', '甜酷摇摆舞'], ['magic', '星轨魔法'], ['jump', '欢快起跳'],
    ['spin', '圆舞曲转圈'], ['peace', '比耶定格'], ['pose', '优雅展示']
  ]]
]

export const STRIDE_GROUPS = [
  ['步态循环', 'Gaits · 原地闭环', [
    ['st_idle', '标准待机'], ['st_walk', '标准步行'], ['st_run', '标准奔跑'], ['st_sprint', '疾速冲刺']
  ]],
  ['跳跃与蹲姿', 'Jump & Crouch', [
    ['st_jump', '标准跳跃'], ['st_crouchDown', '下蹲'], ['st_crouchIdle', '蹲姿待机'],
    ['st_crouchWalk', '蹲姿行走'], ['st_standUp', '起身']
  ]],
  ['转向与步法', 'Turn & Footwork · 演完定格', [
    ['st_turn_l45', '左转45°'], ['st_turn_r45', '右转45°'], ['st_turn_l90', '左转90°'], ['st_turn_r90', '右转90°'],
    ['st_turn_l180', '左转180°'], ['st_turn_r180', '右转180°'],
    ['st_sidestep_L', '侧移·左'], ['st_sidestep_R', '侧移·右'], ['st_backstep_L', '后撤·左'], ['st_backstep_R', '后撤·右']
  ]],
  ['翻越与上下台', 'Traversal · 演完定格', [
    ['st_vault_L', '翻越·左'], ['st_vault_R', '翻越·右'], ['st_climb_L', '攀爬·左'], ['st_climb_R', '攀爬·右'],
    ['st_stepUp_L', '上台阶·左'], ['st_stepUp_R', '上台阶·右'], ['st_stepDown_L', '下台·左'], ['st_stepDown_R', '下台·右'],
    ['st_drop_L', '下落·左'], ['st_drop_R', '下落·右']
  ]]
]


export const BATTLE_CLIP_GROUP = [
  '星庭剑术 · 实战动作', 'CC0 Sword · 重定向烘焙 · 实战扩展 9 套', [
    ['cb_idle', '持剑戒备'], ['cb_slash1', '星刃横斩'], ['cb_slash2', '回身反斩'], ['cb_slash3', '星辉终结斩'],
    ['cb_heavy', '蓄力碎星重劈'], ['cb_thrust', '银誓突进刺'], ['cb_guard', '星盾格挡'], ['cb_hit', '受击后仰'], ['cb_down', '力竭跪地']
  ]
]


export const AJIAN_CLIP_GROUP = [
  'Ajian 程序化全身动作', 'Ajian Motion · MIT 全身 IK 重定向 · 10 套扩展', [
    ['aj_step_fwd', '向前迈步'], ['aj_step_back', '向后退步'], ['aj_step_side', '侧向迈步'],
    ['aj_turn_look', '转身回看'], ['aj_wave_turn', '转身招手'], ['aj_run_wave', '小跑招手'],
    ['aj_pickup', '俯身拾物'], ['aj_offer', '左迈献礼'], ['aj_wrist_flurry', '腕部疾切'], ['aj_sword_salute', '骑士持剑礼']
  ]
]

export const ALL_CLIP_GROUPS = [...CLIP_GROUPS_ORIGINAL, ...STRIDE_GROUPS]
export const CLIP_LABEL = {}
for (const [, , items] of [...ALL_CLIP_GROUPS, BATTLE_CLIP_GROUP, AJIAN_CLIP_GROUP]) for (const [k, label] of items) CLIP_LABEL[k] = label

export const CLIP_NOTES = {
  idle: '甜美站姿待机，带自然呼吸起伏与微表情重心转移。',
  walk: '轻盈漫步原地循环，裙摆与长发随步伐轻摆。',
  run: '用轻快的跑步穿过街市，身后的发梢随步伐扬起。',
  wave: '她抬起右手，朝城门外的旅人打了个招呼。',
  heart: '双手在胸前比出爱心，悄悄给身边的人打气。',
  bow: '提起裙角，向远行归来的同伴俯身致意。',
  dance: '甜酷摇摆舞，节拍重心切换与手臂律动。',
  magic: '星轨魔法施法动作，抬手结印与法杖/手部星辉契合。',
  jump: '原地欢快起跳与轻盈落地缓冲。',
  spin: '借着裙摆的弧度转一圈，停在舞步的最后一拍。',
  peace: '抬手比个胜利的手势，把凯旋的样子留在画里。',
  pose: '优雅展示定格姿势，适合作为合影收势。',
  st_idle: '双脚站稳，平复呼吸，留意周围的动静。',
  st_walk: '放慢步子，细听脚下石板传回的回声。',
  st_run: '向前迈开步子，跟上队伍的脚步。',
  st_sprint: '身体前倾，加快摆臂，从敌人的包围中冲出去。',
  st_jump: '双脚蹬地跃起，落地时屈膝稳住身形。',
  st_crouchDown: '下蹲过渡（一次性），演完保持下蹲姿势。',
  st_crouchIdle: '蹲姿待机循环，双膝弯曲、重心下沉。',
  st_crouchWalk: '蹲姿行走循环，低重心步态与髋部稳定。',
  st_standUp: '由蹲姿起身恢复站立（一次性），末端与待机衔接。',
  st_turn_l45: '原地向左转过半个身位，留意身侧的脚步。',
  st_turn_r45: '原地向右转过半个身位，确认右侧的来路。',
  st_turn_l90: '原地左转 90°，支撑脚与摆腿重心切换干净。',
  st_turn_r90: '原地右转 90°，膝盖与脚尖朝向一致不内扣。',
  st_turn_l180: '原地左转 180° 大步转身。',
  st_turn_r180: '原地右转 180° 大步转身。',
  st_sidestep_L: '向左侧移步法（一次性），适合战斗侧闪位移。',
  st_sidestep_R: '向右侧移步法（一次性），适合战斗侧闪位移。',
  st_backstep_L: '向左后方撤步，拉开与敌人距离。',
  st_backstep_R: '向右后方撤步，脱离攻击预警圈。',
  st_vault_L: '左手支撑翻越障碍动作（原地演完定格）。',
  st_vault_R: '右手支撑翻越障碍动作（原地演完定格）。',
  st_climb_L: '左脚先上的高台攀爬动作。',
  st_climb_R: '右脚先上的高台攀爬动作。',
  st_stepUp_L: '左脚踏上台阶并起身。',
  st_stepUp_R: '右脚踏上台阶并起身。',
  st_stepDown_L: '左脚下台阶重心下放。',
  st_stepDown_R: '右脚下台阶重心下放。',
  st_drop_L: '从平台边缘向左下落着地缓冲。',
  st_drop_R: '从平台边缘向右下落着地缓冲。'
}

Object.assign(CLIP_NOTES, {
  cb_idle: '双手持剑守在身前，等待对手先出招。',
  cb_slash1: '向前踏出一步，横斩起手，给下一剑留出回旋的余地。',
  cb_slash2: '借回身的力道反手斩向同一目标。',
  cb_slash3: '压下剑锋，以一记下劈为三连斩收势。',
  cb_heavy: '将剑高举过头，趁敌人收招的空隙劈下。',
  cb_thrust: '压低身体跨步刺出，追上向后踉跄的敌人。',
  cb_guard: '架剑迎击，等敌人出手的金闪再按 F 弹反。',
  cb_hit: '受击后身体后仰，下一步先稳住脚跟。',
  cb_down: '力竭时单膝跪地，等待同伴的援手。'
})

Object.assign(CLIP_NOTES, {
  aj_step_fwd: '向前迈出一步，稳稳地把重心移向前脚。',
  aj_step_back: '脚尖轻点，向身后让出一步。',
  aj_step_side: '往侧面跨开一步，让出迎面而来的道路。',
  aj_turn_look: '听见身后的脚步，她转身望向来人。',
  aj_wave_turn: '回身挥手，示意落在队尾的同伴跟上。',
  aj_run_wave: '小跑着赶过来，远远就抬手打了个招呼。',
  aj_pickup: '屈膝拾起地上的小物件，再慢慢站起。',
  aj_offer: '左脚迈出一步，双手将礼物递向来客。',
  aj_wrist_flurry: '手腕带动刀锋，接连几次向下疾切。',
  aj_sword_salute: '提剑致礼，向即将交锋的对手致敬。'
})

// Battle clip contact timing (phase fraction of duration where hit lands)
export const BATTLE_TIMING = {
  cb_slash1: { dur: 0.48, hitFrac: 0.24 },
  cb_slash2: { dur: 0.46, hitFrac: 0.292 },
  cb_slash3: { dur: 0.62, hitFrac: 0.33 },
  cb_heavy: { dur: 0.90, hitFrac: 0.46 },
  cb_thrust: { dur: 0.64, hitFrac: 0.3 },
  cb_guard: { dur: 0.40, hitFrac: 0.25 },
  cb_hit: { dur: 0.32, hitFrac: 0.3 },
  cb_down: { dur: 1.0, hitFrac: 1.0 }
}

// Stride measured stride lengths per cycle (metres), for foot-slip-free locomotion
export const GAIT_SPEC = {
  walk: { clip: 'st_walk', stride: 1.456, speed: 1.3 },
  run: { clip: 'st_run', stride: 3.236, speed: 4.35 },
  sprint: { clip: 'st_sprint', stride: 3.956, speed: 6.4 },
  cwalk: { clip: 'st_crouchWalk', stride: 1.241, speed: 0.98 }
}

export const SILVER_ROSTER = [
  {
    index: 0, id: 1, name: '薇尔拉', en: 'Viola',
    role: '时计双刃 · 速攻', archetype: '速攻 / 时滞控制',
    color: '#6f7ec9', accent: '#bcd0ff',
    weapon: 'rapier', weaponName: '银怀表细剑',
    hp: 118, sta: 112, atk: 1.06, speed: 4.45, parry: 0.34, cd: 8.5,
    skillName: '时隙定格', skillDesc: '拨动银怀表展开时滞星盘，对半径 7.5 m 内敌人造成 145 点星芒伤害，并使其动作迟缓 65%，持续 5 秒。',
    combatLore: '她把贵族礼帽压低半寸，银色细剑比怀表指针更快。敌人还没看清剑光，就已经被凝固在时滞星盘里。',
    stats: { 生命: 72, 攻击: 78, 速度: 86, 防御: 58, 技巧: 92 }
  },
  {
    index: 1, id: 2, name: '露克丝', en: 'Lux',
    role: '紫晶魔导 · 星辉贵女', archetype: '爆发 / 晶盾护体',
    color: '#b57edc', accent: '#f0c9ff',
    weapon: 'staff', weaponName: '紫晶星钥杖',
    hp: 110, sta: 106, atk: 1.02, speed: 4.2, parry: 0.34, cd: 10,
    skillName: '紫晶星辉', skillDesc: '解开腰间紫水晶密钥，引爆半径 7 m 的星辉冲击，造成 180 点奥术伤害，并为自身与周围队友附加 40 点紫晶护盾。',
    combatLore: '蓬蓬裙旋转时金线刺绣会亮起星图。没人知道她权杖顶端的那颗紫水晶，正是打开白银塔密室的钥匙。',
    stats: { 生命: 66, 攻击: 94, 速度: 68, 防御: 62, 技巧: 88 }
  },
  {
    index: 2, id: 3, name: '赤璃', en: 'Akari',
    role: '绯红荆棘 · 蔷薇破韧', archetype: '破韧 / 蔷薇灼烧',
    color: '#e04862', accent: '#ffb3c0',
    weapon: 'roseblade', weaponName: '黑蔷薇刺剑',
    hp: 126, sta: 116, atk: 1.14, speed: 4.5, parry: 0.34, cd: 9,
    skillName: '蔷薇夜宴', skillDesc: '脚下绽放黑蔷薇法阵，对半径 6.5 m 内敌人造成 160 点破韧重击、击退并附加 3 段绯红灼烧。',
    combatLore: '蔷薇茶馆的午夜从不打烊。她剑柄上的黑蔷薇每盛开一次，就有一个失誓者永远留在了茶会里。',
    stats: { 生命: 80, 攻击: 88, 速度: 82, 防御: 66, 技巧: 80 }
  },
  {
    index: 3, id: 4, name: '青栀', en: 'Cyan',
    role: '机巧齿轮 · 弹幕工坊', archetype: '弹幕 / 高频连击',
    color: '#5fd3c7', accent: '#c8fff6',
    weapon: 'gearsaw', weaponName: '机巧齿轮刃',
    hp: 114, sta: 122, atk: 0.98, speed: 4.65, parry: 0.32, cd: 7.5,
    skillName: '机巧齿轮风暴', skillDesc: '释放 12 枚液态白银齿轮环绕自身高速旋转并弹射追击附近敌人，持续 5.5 秒，每枚命中造成 32 点伤害。',
    combatLore: '护目镜往下一拉，黄铜齿轮就开始嗡嗡作响。她的齿轮刃是白银城下城区精度最高的工艺品。',
    stats: { 生命: 68, 攻击: 76, 速度: 94, 防御: 60, 技巧: 96 }
  },
  {
    index: 4, id: 5, name: '月眠', en: 'Luna',
    role: '月华圣歌 · 银雾修女', archetype: '治愈 / 团队守护',
    color: '#c9c2ee', accent: '#e6fffb',
    weapon: 'scepter', weaponName: '银雾月冕杖',
    hp: 134, sta: 108, atk: 0.95, speed: 4.1, parry: 0.44, cd: 11,
    skillName: '月华圣咏', skillDesc: '吟唱月华冲击波对半径 8 m 敌人造成 135 点圣光伤害，为周围队友恢复 42% 最大生命并复苏倒地同伴（弹反窗口更长）。',
    combatLore: '她记得每一位信徒的名字，也听得见月下白银的叹息。月光落在她的蕾丝头纱上，化作治愈同伴的清辉。',
    stats: { 生命: 88, 攻击: 70, 速度: 62, 防御: 84, 技巧: 85 }
  }
]

export const ARENA_INFO = {
  title: '白银星庭 · 星门试炼',
  subtitle: 'SILVER SANCTUM · 星纹遗灯守卫战',
  radius: 23.5,
  softRadius: 21.8,
  lamps: [
    { name: '银怀表遗灯', x: -14, z: -10, color: 0x8ea8ff },
    { name: '紫晶星辉灯', x: 14, z: -10, color: 0xd89cff },
    { name: '月光蔷薇灯', x: 0, z: 16.5, color: 0xffb8d0 }
  ]
}

export function clampAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}
export function approachAngle(cur, target, maxStep) {
  const d = clampAngle(target - cur)
  if (Math.abs(d) <= maxStep) return target
  return cur + Math.sign(d) * maxStep
}
