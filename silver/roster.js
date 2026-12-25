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
  run: '元气奔跑原地闭环，含发丝随动与防翻转双轴对齐。',
  wave: '右手五指张开挥手回应，三节指链保持自然分离。',
  heart: '双臂在胸前合拢比出爱心，手腕蕾丝细带独立跟随。',
  bow: '提裙鞠躬礼节，骨盆前倾与裙摆提手权重隔离互不拉扯。',
  dance: '甜酷摇摆舞，节拍重心切换与手臂律动。',
  magic: '星轨魔法施法动作，抬手结印与法杖/手部星辉契合。',
  jump: '原地欢快起跳与轻盈落地缓冲。',
  spin: '圆舞曲旋转一周，检验蒙皮扭转与长裙摆跟随。',
  peace: '招牌比耶 V 字：食指与中指伸直分开，其余三指蜷曲压住。',
  pose: '优雅展示定格姿势，适合作为合影收势。',
  st_idle: 'Stride 标准中立待机，循环闭环，重心自然呼吸。',
  st_walk: 'Stride 标准步行，实测单周期步幅 1.456 m（步速 1.25 m/s）。',
  st_run: 'Stride 标准奔跑，实测单周期步幅 3.236 m（跑速 4.3 m/s）。',
  st_sprint: 'Stride 疾速冲刺，实测单周期步幅 3.956 m（冲刺 6.4 m/s）。',
  st_jump: 'Stride 标准跳跃循环段，离地腾空与落地屈膝缓冲。',
  st_crouchDown: '下蹲过渡（一次性），演完保持下蹲姿势。',
  st_crouchIdle: '蹲姿待机循环，双膝弯曲、重心下沉。',
  st_crouchWalk: '蹲姿行走循环，低重心步态与髋部稳定。',
  st_standUp: '由蹲姿起身恢复站立（一次性），末端与待机衔接。',
  st_turn_l45: '原地左转 45°（绕 +Y 正向偏航），已校验方向无镜像翻转。',
  st_turn_r45: '原地右转 45°（绕 +Y 负向偏航）。',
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
  cb_idle: '源自 Quaternius Sword_Block 戒备段，双手持械身前戒备站姿，循环呼吸（实战中静止自动进入）。',
  cb_slash1: '源自 Quaternius Sword_Regular_A，约 30% 相位剑锋命中，附跨步突进与握拳扣柄。',
  cb_slash2: '源自 Quaternius Sword_Regular_B 回身反斩，接触点约 29% 相位。',
  cb_slash3: '源自 Quaternius Sword_Regular_C 终结下劈，接触点约 34% 相位。',
  cb_heavy: '源自 Quaternius Sword_Heavy_Combo 重劈，高举蓄力后下砸，接触点约 42% 相位。',
  cb_thrust: '源自 Quaternius Sword_Dash 突进斩刺，大幅前压跨步。',
  cb_guard: '源自 Quaternius Sword_Block 架剑格挡，用于弹反窗口。',
  cb_hit: '源自 Quaternius Hit_Knockback 受击后仰硬直。',
  cb_down: '力竭单膝跪地并持于末帧，倒地状态专用，起身时衔接 st_standUp。'
})

Object.assign(CLIP_NOTES, {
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
