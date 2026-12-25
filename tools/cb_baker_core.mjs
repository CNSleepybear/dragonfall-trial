// Full-body ground-pinned combat clip baker for Silver Girls (runs in browser with Three rig).
// Fixes legacy cb_* baking flaws:
//  - uses real source hip Euler (row 0..2) & chest-relative-to-hip Euler (row 3..5) from sword-frames
//  - converts chest-local arm direction vectors back to character root space via Q_chestRel
//  - two-vector orientation + pole-plane IK preserving bone lengths & elbow hinge plane
//  - foot-pinned two-bone leg IK into grounded lunge stances (no static lifted-knee hop, no hip Z rubber-band)
//  - weapon-class tip trajectories (rapier/blade vs staff/scepter sweep vs gearsaw) and mage vertical-ward guard
//  - exact loop closure and non-loop start/end pose == combat guard pose for seamless follow-on blending

import { a1 as Quaternion, V as Vector, ar as Euler, f as Matrix4 } from '../l-BkoRo2O1y41P.js'
import { clips as SRC } from '../actors/sword-frames.js'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }
const smoothRange = (a, b, x) => smooth((x - a) / (b - a))

const GUARD_SRC_IDX = 0 // Sword_Block ready reference frame (matches all source clips neutral start/end stance)
const SRC_MAP = { slash1: 'cut', slash2: 'back', slash3: 'finish', heavy: 'cleave', thrust: 'dash', guard: 'guard', hit: 'recoil', down: 'guard' }

// Bake durations (s), source contact marker phase in NEW clip (chosen near sim hit fractions for ~1:1 natural speed),
// grounded lunge parameters (lead foot forward step, back foot brace, hip drop in metres).
export const CB_SPECS = [
  { name: 'cb_idle', label: '持械戒备（呼吸循环）', key: 'idle', dur: 2.4, loop: true, marker: 0.34, lead: 'L', stepFwd: 0.06, stepBack: 0.04, drop: 0.035, note: '全角色统一战斗戒备站姿，轻微重心呼吸循环。' },
  { name: 'cb_slash1', label: '星刃横斩', key: 'slash1', dur: 0.50, loop: false, marker: 0.34, lead: 'L', stepFwd: 0.27, stepBack: 0.12, drop: 0.09, note: '右起横扫，左脚跨步弓步承重，髋胸同向发力。' },
  { name: 'cb_slash2', label: '回身反斩', key: 'slash2', dur: 0.48, loop: false, marker: 0.34, lead: 'R', stepFwd: 0.26, stepBack: 0.12, drop: 0.095, note: '换右脚跨步回身反斩，骨盆反转衔接第一刀。' },
  { name: 'cb_slash3', label: '星辉终结斩', key: 'slash3', dur: 0.64, loop: false, marker: 0.355, lead: 'L', stepFwd: 0.31, stepBack: 0.14, drop: 0.12, note: '高举过顶蓄力下劈，深弓步震地终结。' },
  { name: 'cb_heavy', label: '蓄力碎星重劈', key: 'heavy', dur: 0.92, loop: false, marker: 0.47, lead: 'L', stepFwd: 0.33, stepBack: 0.16, drop: 0.13, note: '充分后仰抬剑蓄力后重心猛沉砸地。' },
  { name: 'cb_thrust', label: '银誓突进刺', key: 'thrust', dur: 0.66, loop: false, marker: 0.32, lead: 'L', stepFwd: 0.36, stepBack: 0.18, drop: 0.13, note: '低重心大弓步直线穿刺，后腿蹬直、膝髋伸展。' },
  { name: 'cb_guard', label: '星盾格挡', key: 'guard', dur: 0.44, loop: false, marker: 0.28, lead: 'L', stepFwd: 0.13, stepBack: 0.1, drop: 0.075, note: '刃器竖架面前；长杖/圣杖竖杖于身前形成魔障。' },
  { name: 'cb_hit', label: '受击后仰', key: 'hit', dur: 0.34, loop: false, marker: 0.2, lead: 'L', stepFwd: -0.08, stepBack: -0.12, drop: 0.04, note: '胸腹瞬间收缩后仰、骨盆后坐，末段回戒备。' },
  { name: 'cb_down', label: '力竭跪地', key: 'down', dur: 1.1, loop: false, marker: 0.85, lead: 'L', stepFwd: 0.1, stepBack: 0.0, drop: 0.25, note: '力竭单膝跪地支撑，骨盆落地保持跪姿。' }
]

// Explicit strike-arc tip vectors in character root space (+Z forward, +X left, +Y up).
// [guard, windup, strike, follow]; strike phase is spec.marker so strike vector hits at exact strike frame.
const TIP_ARCS_BLADE = {
  idle: [[-0.22, 0.78, 0.6], [-0.5, 0.62, 0.4], [-0.1, 0.78, 0.62], [-0.4, 0.62, 0.45]],
  slash1: [[-0.22, 0.78, 0.6], [-0.74, 0.4, 0.4], [0.56, 0.12, 0.82], [0.88, 0.06, 0.46]],
  slash2: [[-0.22, 0.78, 0.6], [0.7, 0.4, 0.42], [-0.58, 0.1, 0.8], [-0.88, 0.06, 0.45]],
  slash3: [[-0.22, 0.78, 0.6], [-0.04, 0.98, 0.16], [0.06, -0.4, 0.91], [0.08, -0.48, 0.87]],
  heavy: [[-0.22, 0.78, 0.6], [-0.08, 1.0, 0.12], [0.03, -0.54, 0.84], [0.05, -0.46, 0.89]],
  thrust: [[-0.22, 0.78, 0.6], [-0.14, 0.1, 0.98], [0.0, 0.02, 1.0], [0.0, 0.04, 1.0]],
  guard: [[-0.22, 0.78, 0.6], [-0.14, 0.9, 0.42], [-0.1, 0.94, 0.34], [-0.12, 0.92, 0.38]],
  hit: [[-0.22, 0.78, 0.6], [-0.5, 0.3, 0.8], [-0.38, 0.34, 0.86], [-0.3, 0.5, 0.8]],
  down: [[-0.22, 0.78, 0.6], [-0.15, 0.3, 0.94], [-0.12, -0.35, 0.92], [-0.12, -0.35, 0.92]]
}
const TIP_ARCS_STAFF = {
  idle: [[0.12, 0.88, 0.46], [0.2, 0.85, 0.48], [0.1, 0.88, 0.46], [0.18, 0.86, 0.46]],
  slash1: [[0.12, 0.88, 0.46], [-0.58, 0.5, 0.62], [0.62, 0.14, 0.77], [0.9, 0.1, 0.42]],
  slash2: [[0.12, 0.88, 0.46], [0.58, 0.5, 0.62], [-0.62, 0.12, 0.78], [-0.88, 0.08, 0.45]],
  slash3: [[0.12, 0.88, 0.46], [-0.04, 0.98, 0.14], [0.08, -0.36, 0.93], [0.1, -0.42, 0.9]],
  heavy: [[0.12, 0.88, 0.46], [-0.08, 1.0, 0.1], [0.05, -0.48, 0.88], [0.06, -0.4, 0.91]],
  thrust: [[0.12, 0.88, 0.46], [-0.06, 0.38, 0.92], [0.02, 0.14, 0.99], [0.02, 0.16, 0.99]],
  guard: [[0.12, 0.88, 0.46], [-0.06, 0.98, 0.2], [-0.04, 0.98, 0.2], [-0.05, 0.97, 0.23]],
  hit: [[0.12, 0.88, 0.46], [-0.38, 0.5, 0.78], [-0.3, 0.52, 0.8], [-0.2, 0.65, 0.74]],
  down: [[0.12, 0.88, 0.46], [-0.1, 0.2, 0.97], [-0.08, -0.2, 0.97], [-0.08, -0.2, 0.97]]
}

function lerpArr(a, b, t) { return a.map((v, i) => v + (b[i] - v) * t) }
function normArr(a) { const n = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / n, a[1] / n, a[2] / n] }

function rowAt(clip, frameIdx) {
  const f = clip.frames
  const x = clamp(frameIdx, 0, f.length - 1.001)
  const i0 = Math.floor(x), i1 = Math.min(f.length - 1, i0 + 1), u = x - i0
  const out = new Array(f[0].length)
  for (let j = 0; j < out.length; j++) out[j] = (f[i0][j] + (f[i1][j] - f[i0][j]) * u) * 0.001
  return out
}

function sampleSourceRow(key, p, markerP) {
  const clip = SRC[SRC_MAP[key]]
  const n = clip.frames.length
  const hit = clip.hit
  let pos
  if (p <= markerP) pos = (p / markerP) * hit
  else {
    const u = (p - markerP) / (1 - markerP)
    pos = hit + (n - 1 - hit) * (u * 0.85 + 0.15 * u * u) // slight follow-through momentum, eased end
  }
  return rowAt(clip, pos)
}

function sampleTipKeys(keys, p) {
  for (let i = 1; i < keys.length; i++) {
    if (p <= keys[i][0]) {
      const a = new Vector(...keys[i - 1][1]).normalize(), b = new Vector(...keys[i][1]).normalize()
      const t = smoothRange(keys[i - 1][0], keys[i][0], p)
      // slerp between unit directions via quaternion for constant angular speed
      const q = new Quaternion().setFromUnitVectors(a, b)
      const qs = new Quaternion().slerp(q, t)
      return a.applyQuaternion(qs).normalize()
    }
  }
  return new Vector(...keys[keys.length - 1][1]).normalize()
}


function tipTargetInterpLinear(keys, p) {
  for (let i = 1; i < keys.length; i++) {
    if (p <= keys[i][0]) {
      const a = new Vector(...keys[i - 1][1]).normalize(), b = new Vector(...keys[i][1]).normalize()
      const q = new Quaternion().setFromUnitVectors(a, b)
      return a.applyQuaternion(new Quaternion().slerp(q, smoothRange(keys[i - 1][0], keys[i][0], p))).normalize()
    }
  }
  return new Vector(...keys[keys.length - 1][1]).normalize()
}

// Strike-shaped slerp along a piecewise direction arc whose angular speed peaks exactly at strikeP:
//   guard -> windup (smooth coil, rests by strikeP-0.065) -> strike (quadratic ease-in, vmax AT strikeP)
//   -> follow (ease-out decay) -> guard (smooth settle to 0 speed at p=1).
export function sampleTipStrikeArc(guardDir, windupDir, strikeDir, followDir, strikeP, p, windupSpan = 0.18) {
  const g = guardDir.clone().normalize(), w = windupDir.clone().normalize(), h = strikeDir.clone().normalize(), f = followDir.clone().normalize()
  const wEnd = Math.max(0.04, strikeP - 0.065)
  const slerpAB = (a, b, t) => {
    const q = new Quaternion().setFromUnitVectors(a, b)
    return a.clone().applyQuaternion(new Quaternion().slerp(q, t)).normalize()
  }
  if (p <= wEnd) return slerpAB(g, w, smooth(p / wEnd))
  if (p <= strikeP) { const u = (p - wEnd) / Math.max(0.01, strikeP - wEnd); return slerpAB(w, h, u * u) }
  const fEnd = Math.min(0.88, strikeP + (1 - strikeP) * 0.28)
  if (p <= fEnd) { const u = (p - strikeP) / (fEnd - strikeP); return slerpAB(h, f, 1 - (1 - u) * (1 - u)) }
  return slerpAB(f, g, smooth((p - fEnd) / (1 - fEnd)))
}

// Hand_R bone-origin offsets (in metres, root space +X left / +Y up / +Z forward) relative to natural st_idle hand pos:
// key format [phase, [dx, dy, dz]]; endpoints are [0,0,0] so start/end match cb_idle exactly.
const HAND_OFFSETS_BLADE = {
  idle: [[0, [0, 0, 0]], [1, [0, 0, 0]]],
  slash1: [[0, [0, 0, 0]], [0.18, [-0.24, 0.16, -0.1]], [0.34, [0.14, 0.06, 0.5]], [0.46, [0.34, -0.02, 0.44]], [0.68, [0.22, 0.02, 0.32]], [1, [0, 0, 0]]],
  slash2: [[0, [0, 0, 0]], [0.19, [0.24, 0.16, -0.08]], [0.34, [-0.14, 0.06, 0.52]], [0.46, [-0.34, -0.02, 0.42]], [0.68, [-0.2, 0.02, 0.3]], [1, [0, 0, 0]]],
  slash3: [[0, [0, 0, 0]], [0.22, [-0.06, 0.46, -0.04]], [0.355, [0.06, -0.24, 0.6]], [0.52, [0.1, -0.28, 0.52]], [0.7, [0.06, -0.14, 0.3]], [1, [0, 0, 0]]],
  heavy: [[0, [0, 0, 0]], [0.32, [-0.08, 0.5, -0.08]], [0.47, [0.06, -0.3, 0.62]], [0.66, [0.08, -0.26, 0.52]], [1, [0, 0, 0]]],
  thrust: [[0, [0, 0, 0]], [0.18, [-0.08, -0.02, -0.18]], [0.32, [0.03, 0.06, 0.66]], [0.5, [0.03, 0.06, 0.58]], [0.7, [0.02, 0.03, 0.26]], [1, [0, 0, 0]]],
  guard: [[0, [0, 0, 0]], [0.22, [0.1, 0.16, 0.12]], [0.78, [0.1, 0.16, 0.12]], [1, [0, 0, 0]]],
  hit: [[0, [0, 0, 0]], [0.18, [-0.1, 0.06, -0.16]], [0.45, [-0.06, 0.02, -0.12]], [1, [0, 0, 0]]],
  down: [[0, [0, 0, 0]], [0.85, [0.05, -0.22, 0.18]], [1, [0.05, -0.22, 0.18]]]
}
const HAND_OFFSETS_STAFF = {
  idle: [[0, [0, 0, 0]], [1, [0, 0, 0]]],
  slash1: [[0, [0, 0, 0]], [0.19, [-0.18, 0.08, -0.06]], [0.34, [0.16, -0.02, 0.42]], [0.46, [0.28, -0.06, 0.34]], [0.68, [0.16, -0.02, 0.22]], [1, [0, 0, 0]]],
  slash2: [[0, [0, 0, 0]], [0.2, [0.2, 0.1, -0.04]], [0.34, [-0.16, -0.02, 0.42]], [0.46, [-0.26, -0.06, 0.32]], [0.68, [-0.14, -0.02, 0.2]], [1, [0, 0, 0]]],
  slash3: [[0, [0, 0, 0]], [0.21, [-0.04, 0.36, 0.0]], [0.34, [0.08, -0.2, 0.46]], [0.52, [0.1, -0.24, 0.38]], [1, [0, 0, 0]]],
  heavy: [[0, [0, 0, 0]], [0.3, [-0.06, 0.38, -0.02]], [0.4, [0.06, -0.22, 0.5]], [0.6, [0.06, -0.22, 0.42]], [1, [0, 0, 0]]],
  thrust: [[0, [0, 0, 0]], [0.18, [-0.06, 0.02, -0.14]], [0.3, [0.04, 0.08, 0.52]], [0.5, [0.04, 0.08, 0.46]], [0.7, [0.02, 0.04, 0.2]], [1, [0, 0, 0]]],
  guard: [[0, [0, 0, 0]], [0.22, [0.12, 0.06, 0.2]], [0.8, [0.12, 0.06, 0.2]], [1, [0, 0, 0]]],
  hit: [[0, [0, 0, 0]], [0.18, [-0.08, 0.04, -0.14]], [0.45, [-0.05, 0.02, -0.1]], [1, [0, 0, 0]]],
  down: [[0, [0, 0, 0]], [0.85, [0.06, -0.2, 0.16]], [1, [0.06, -0.2, 0.16]]]
}

function sampleHandOffset(keys, p) {
  // Use eased segments except approach into the strike key (2nd non-endpoint peak) -> peak hand speed at strike key
  if (p <= 0) return keys[0][1].slice()
  if (p >= 1) return keys[keys.length - 1][1].slice()
  let idx = 1
  while (idx < keys.length - 1 && p > keys[idx][0]) idx++
  const [p0, a] = keys[idx - 1], [p1, b] = keys[idx]
  const u = clamp((p - p0) / Math.max(1e-5, p1 - p0), 0, 1)
  // Accelerate into strike segment (between windup idx 1 and strike idx 2), smooth elsewhere
  const t = (idx === 2 && keys.length > 4) ? (u * u * (3 - 2 * u) * 0.35 + u * u * 0.65) : smooth(u)
  return lerpArr(a, b, t)
}

export function bakeSilverCombatClips(sa) {
  const player = sa.player
  const bones = player.bones
  const nb = bones.length
  const boneIdx = name => bones.findIndex(b => b.name === name)
  const bi = {
    Hips: boneIdx('Hips'), Spine: boneIdx('Spine'), Chest: boneIdx('Chest'), Neck: boneIdx('Neck'), Head: boneIdx('Head'),
    UpperArm_R: boneIdx('UpperArm_R'), LowerArm_R: boneIdx('LowerArm_R'), Hand_R: boneIdx('Hand_R'),
    UpperArm_L: boneIdx('UpperArm_L'), LowerArm_L: boneIdx('LowerArm_L'), Hand_L: boneIdx('Hand_L'),
    UpperLeg_L: boneIdx('UpperLeg_L'), LowerLeg_L: boneIdx('LowerLeg_L'), Foot_L: boneIdx('Foot_L'),
    UpperLeg_R: boneIdx('UpperLeg_R'), LowerLeg_R: boneIdx('LowerLeg_R'), Foot_R: boneIdx('Foot_R'),
    Toe_L: boneIdx('Toe_L'), Toe_R: boneIdx('Toe_R')
  }
  const weaponKind = sa.profile.weapon || 'rapier'
  const isStaff = weaponKind === 'staff' || weaponKind === 'scepter'

  // Reset rig to bind pose and capture bind data in outer(root) space
  sa.outer.position.set(0, 0, 0); sa.outer.rotation.set(0, 0, 0); sa.outer.scale.set(1, 1, 1)
  for (let i = 0; i < nb; i++) {
    bones[i].quaternion.fromArray(player.restQ, i * 4)
    bones[i].position.fromArray(player.restP, i * 3)
  }
  sa.outer.updateMatrixWorld(true)

  const restLocalQ = bones.map(b => b.quaternion.clone())
  const restLocalP = bones.map(b => b.position.clone())
  const restRootQ = bones.map(b => b.getWorldQuaternion(new Quaternion()))
  const rootPos = bones.map(b => sa.outer.worldToLocal(b.getWorldPosition(new Vector())))
  const parentIdx = bones.map(b => bones.indexOf(b.parent))

  // Topological order (parents before children)
  const topo = []
  const seen = new Set()
  const visit = i => {
    if (seen.has(i) || i < 0) return
    if (parentIdx[i] >= 0 && !seen.has(parentIdx[i])) visit(parentIdx[i])
    seen.add(i); topo.push(i)
  }
  for (let i = 0; i < nb; i++) visit(i)

  // Blade tip axis in Hand_R local space (weapon group's +Y points toward blade tip / staff crystal)
  const vBladeHand = new Vector(0, 1, 0).applyQuaternion(sa.weaponInfo.group.quaternion).normalize()

  // Leg IK constants in root space (rest geometry)
  function legGeom(side) {
    const u = bi['UpperLeg_' + side], l = bi['LowerLeg_' + side], f = bi['Foot_' + side]
    const hipP = rootPos[u], kneeP = rootPos[l], ankleP = rootPos[f]
    const L1 = kneeP.distanceTo(hipP), L2 = ankleP.distanceTo(kneeP)
    const restU = kneeP.clone().sub(hipP).normalize()
    const restL = ankleP.clone().sub(kneeP).normalize()
    const poleHint = restL.clone().addScaledVector(restU, -restL.dot(restU)).normalize()
    return { u, l, f, L1, L2, restU, restL, restAnkle: ankleP.clone(), restKnee: kneeP.clone(), poleHint }
  }
  const legL = legGeom('L'), legR = legGeom('R')
  const restHipRootP = rootPos[bi.Hips].clone()
  const restHandRootR = rootPos[bi.Hand_R].clone(), restHandRootL = rootPos[bi.Hand_L].clone()
  const restHipLocalP = restLocalP[bi.Hips].clone()
  const hipsParent = bones[bi.Hips].parent

  // Arm two-vector orientation (exact sword.js orient math in root space)
  function armRest(side) {
    const u = bi['UpperArm_' + side], l = bi['LowerArm_' + side]
    const pU = rootPos[u], pL = rootPos[l], pH = rootPos[bi['Hand_' + side]]
    const uDir = pL.clone().sub(pU).normalize()
    const lDir = pH.clone().sub(pL).normalize()
    return {
      u, l, hand: bi['Hand_' + side], uDir, lDir,
      hintU: lDir.clone().addScaledVector(uDir, -lDir.dot(uDir)).normalize()
    }
  }
  const armR = armRest('R'), armL = armRest('L')

  const _mA = new Matrix4(), _mB = new Matrix4()
  const _x = new Vector(), _y = new Vector(), _z = new Vector(), _a = new Vector(), _b = new Vector()
  function frameBasis(main, hint, out) {
    _y.copy(main).normalize()
    _x.copy(hint).addScaledVector(_y, -hint.dot(_y))
    if (_x.lengthSq() < 1e-8) { _x.set(0, 0, 1).addScaledVector(_y, -_y.z); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0) }
    _x.normalize(); _z.crossVectors(_x, _y).normalize()
    return out.makeBasis(_x, _y, _z)
  }
  function orientBone(restMain, restHint, restRootQBone, main, plane, outQ) {
    const swing = new Quaternion().setFromUnitVectors(restMain, main)
    _a.copy(restHint).applyQuaternion(swing); _a.addScaledVector(main, -_a.dot(main))
    _b.copy(plane).addScaledVector(main, -plane.dot(main))
    if (_a.lengthSq() > 1e-6 && _b.lengthSq() > 1e-6) { _a.normalize(); _b.normalize() }
    frameBasis(restMain, restHint, _mA).invert()
    frameBasis(main, _b.lengthSq() > 1e-6 ? _b : main, _mB)
    _mB.multiply(_mA)
    return outQ.setFromRotationMatrix(_mB).multiply(restRootQBone)
  }

  // Capture finger grip poses from existing GLB's cb tracks (already tuned to rig axes)
  const fingerIndices = bones.map((b, i) => ({ b, i })).filter(o => /^(Thumb|Index|Middle|Ring|Pinky)/.test(o.b.name)).map(o => o.i)
  const gripR = new Map(), gripL = new Map()
  if (player.has('cb_slash1')) {
    const d = player.clips.cb_slash1.duration
    player.play('cb_slash1', 0); player.paused = true; player.time = d * 0.34; player._apply()
    for (const i of fingerIndices) {
      const q = bones[i].quaternion.clone()
      if (bones[i].name.endsWith('_R')) gripR.set(i, q); else gripL.set(i, q)
    }
  }
  if (player.has('cb_heavy')) {
    const d = player.clips.cb_heavy.duration
    player.play('cb_heavy', 0); player.paused = true; player.time = d * 0.4; player._apply()
    for (const i of fingerIndices) {
      if (bones[i].name.endsWith('_L')) gripL.set(i, bones[i].quaternion.clone())
    }
  }

  // Natural relaxed base local pose from st_idle (clean spine/arm rest reference)
  const idleLocalQ = bones.map(b => b.quaternion.clone())
  const idleHandRootR = rootPos[bi.Hand_R].clone(), idleHandRootL = rootPos[bi.Hand_L].clone()
  const idleHipsRootY = rootPos[bi.Hips].y
  if (player.has('st_idle')) {
    const d = player.clips.st_idle.duration
    player.play('st_idle', 0); player.paused = true; player.time = d * 0.17; player._apply()
    for (let i = 0; i < nb; i++) idleLocalQ[i].copy(bones[i].quaternion)
    sa.outer.updateMatrixWorld(true)
    idleHandRootR.copy(sa.outer.worldToLocal(bones[bi.Hand_R].getWorldPosition(new Vector())))
    idleHandRootL.copy(sa.outer.worldToLocal(bones[bi.Hand_L].getWorldPosition(new Vector())))
    for (let i = 0; i < nb; i++) { bones[i].quaternion.copy(restLocalQ[i]); bones[i].position.copy(restLocalP[i]) }
    sa.outer.updateMatrixWorld(true)
  }

  // Base guard row from Sword_Block neutral ready reference frame
  const guardRow = rowAt(SRC.guard, GUARD_SRC_IDX)

  // Helpers for setting local quats in world-of-parent frame (outer is identity)
  const _qp = new Quaternion(), _qw = new Quaternion(), _v = new Vector()
  function setLocalQForRoot(bone, rootQDesired) {
    bone.parent.getWorldQuaternion(_qp).invert()
    bone.quaternion.copy(_qp).multiply(rootQDesired).normalize()
  }
  function setHipsRootPos(rootPDesired) {
    const b = bones[bi.Hips]
    b.parent.updateWorldMatrix(true, false)
    _v.copy(rootPDesired).applyMatrix4(_mA.copy(b.parent.matrixWorld).invert())
    b.position.copy(_v)
  }

  const qTmp = new Quaternion(), qTmp2 = new Quaternion()
  function localFromEuler(x, y, z) { return new Quaternion().setFromEuler(new Euler(x, y, z, 'YXZ')) }

  function poseFrame(spec, p, storeLocal) {
    const key = spec.key
    const isIdle = key === 'idle', isDown = key === 'down'
    const wAct = isIdle ? 1 : (isDown ? smoothRange(0, 0.08, p) : smoothRange(0, 0.14, p) * (1 - smoothRange(0.84, 1.0, p)))

    let row
    if (isIdle) {
      row = guardRow.slice()
      const w = 2 * Math.PI * p // pure harmonics: zero perturbation at p=0 and p=1
      row[3] += 0.018 * Math.sin(w); row[4] += 0.016 * Math.sin(w)
      row[7] += 0.012 * Math.sin(w); row[10] += 0.012 * Math.sin(w)
    } else if (isDown) {
      row = guardRow.slice()
    } else {
      const sRow = sampleSourceRow(key, p, spec.marker)
      row = guardRow.slice()
      for (const j of [0, 1, 2, 3, 4, 5, 12, 19]) row[j] = guardRow[j] + (sRow[j] - guardRow[j]) * wAct
      for (const off of [6, 9, 13, 16]) {
        const n = normArr(lerpArr(guardRow.slice(off, off + 3), sRow.slice(off, off + 3), wAct))
        row[off] = n[0]; row[off + 1] = n[1]; row[off + 2] = n[2]
      }
    }

    // Relative Euler deltas from neutral guard reference -> natural local rotations on st_idle base
    let dHx = clamp(row[0] - guardRow[0], -0.4, 0.4) * (isIdle ? 0.4 : 0.55)
    const dHy = clamp(row[1] - guardRow[1], -1.2, 1.2) * (isIdle ? 0.4 : 0.5)
    const dHz = clamp(row[2] - guardRow[2], -0.4, 0.4) * 0.45
    let dCx = clamp(row[3] - guardRow[3], -0.6, 0.85) * (isIdle ? 0.6 : 0.68)
    const dCy = clamp(row[4] - guardRow[4], -1.4, 1.4) * (isIdle ? 0.6 : 0.72)
    const dCz = clamp(row[5] - guardRow[5], -0.5, 0.5) * 0.5

    // Animation principle of anticipation: coil torso slightly BACK during windup, whip forward into strike
    if (key === 'slash1' || key === 'slash2' || key === 'slash3' || key === 'heavy' || key === 'thrust') {
      const anti = Math.sin(Math.PI * clamp(p / Math.max(0.08, spec.marker * 0.92), 0, 1))
      const drive = Math.exp(-Math.pow((p - spec.marker) / 0.09, 2))
      dHx -= 0.07 * anti
      dCx += -0.2 * anti + 0.14 * drive
    }

    // Reset to st_idle natural local base for all bones first
    for (let i = 0; i < nb; i++) { bones[i].quaternion.copy(idleLocalQ[i]); bones[i].position.copy(restLocalP[i]) }

    bones[bi.Hips].quaternion.copy(idleLocalQ[bi.Hips]).multiply(localFromEuler(dHx, dHy, dHz))

    let stanceW
    if (isIdle) stanceW = 0.45 + 0.15 * Math.sin(2 * Math.PI * p)
    else if (isDown) stanceW = smoothRange(0.04, 0.86, p)
    else if (key === 'guard') stanceW = 0.85 * smoothRange(0, 0.16, p) * (1 - smoothRange(0.82, 1.0, p)) + 0.15
    else if (key === 'hit') stanceW = 0.6 * Math.pow(Math.sin(Math.PI * clamp(p / 0.95, 0, 1)), 1.3)
    else stanceW = smoothRange(0.02, spec.marker * 0.85, p) * (1 - smoothRange(0.85, 1.0, p))

    const hipDropM = isDown ? (0.34 * stanceW) : (spec.drop * stanceW)
    const parentScaleY = new Vector().setFromMatrixScale(hipsParent.matrixWorld).y || 1
    bones[bi.Hips].position.copy(restLocalP[bi.Hips])
    bones[bi.Hips].position.y -= hipDropM / parentScaleY
    sa.outer.updateMatrixWorld(true)

    // Legs via foot-pinned two-bone IK
    const solveLeg = (g, isLeft) => {
      const ankleT = g.restAnkle.clone()
      if (isDown) {
        if (isLeft) { ankleT.z += 0.25 * stanceW; ankleT.x += 0.04 * stanceW }
        else { ankleT.z -= 0.32 * stanceW; ankleT.x -= 0.03 * stanceW; ankleT.y += 0.025 * stanceW }
      } else {
        const leadIsThis = isLeft === (spec.lead === 'L')
        ankleT.z = g.restAnkle.z + (leadIsThis ? spec.stepFwd : -spec.stepBack) * stanceW
        ankleT.x = g.restAnkle.x + (isLeft ? 1 : -1) * 0.045 * Math.max(0, stanceW)
      }
      const hipJointP = sa.outer.worldToLocal(bones[g.u].getWorldPosition(new Vector()))
      const toAnkle = ankleT.clone().sub(hipJointP)
      const maxReach = (g.L1 + g.L2) * 0.985, minReach = Math.abs(g.L1 - g.L2) + 0.01
      const clampedDist = clamp(toAnkle.length(), minReach, maxReach)
      const dirAT = toAnkle.clone().normalize()
      const pole = (isDown && !isLeft) ? new Vector(-0.12, -0.45, 0.9).normalize() : new Vector(isLeft ? 0.16 : -0.16, 0.05, 1).normalize()
      const bendDir = pole.clone().addScaledVector(dirAT, -pole.dot(dirAT))
      if (bendDir.lengthSq() < 1e-6) bendDir.set(0, 0, 1); else bendDir.normalize()
      const cosA = clamp((g.L1 * g.L1 + clampedDist * clampedDist - g.L2 * g.L2) / (2 * g.L1 * clampedDist), -1, 1)
      const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA))
      const uDir = dirAT.clone().multiplyScalar(cosA).addScaledVector(bendDir, sinA).normalize()
      const kneeRootP = hipJointP.clone().addScaledVector(uDir, g.L1)
      const endRootP = hipJointP.clone().addScaledVector(dirAT, clampedDist)
      const lDir = endRootP.clone().sub(kneeRootP).normalize()

      setLocalQForRoot(bones[g.u], orientBone(g.restU, g.poleHint, restRootQ[g.u], uDir, lDir, qTmp))
      sa.outer.updateMatrixWorld(true)
      setLocalQForRoot(bones[g.l], orientBone(g.restL, g.restU, restRootQ[g.l], lDir, uDir, qTmp2))
      sa.outer.updateMatrixWorld(true)
      const turnout = isLeft ? 0.06 * stanceW : -0.24 * Math.max(0, stanceW)
      const footRootQ = new Quaternion().setFromEuler(new Euler(0, turnout, 0, 'YXZ')).multiply(restRootQ[g.f])
      setLocalQForRoot(bones[g.f], footRootQ)
      sa.outer.updateMatrixWorld(true)
    }
    solveLeg(legL, true)
    solveLeg(legR, false)

    // Spine / Chest / Head local composition on natural idle base
    bones[bi.Spine].quaternion.copy(idleLocalQ[bi.Spine]).multiply(localFromEuler(dCx * 0.36, dCy * 0.36, dCz * 0.36))
    let cxTotal = dCx, cyTotal = dCy, czTotal = dCz
    if (isDown) { cxTotal = 0.34 * stanceW; cyTotal *= 0.2; czTotal *= 0.2 }
    bones[bi.Chest].quaternion.copy(idleLocalQ[bi.Chest]).multiply(localFromEuler(cxTotal * 0.64, cyTotal * 0.64, czTotal * 0.64))
    let headPitch = -cxTotal * 0.18, headYaw = -cyTotal * 0.55
    if (isDown) headPitch += 0.3 * stanceW
    if (key === 'heavy' || key === 'slash3') headPitch += 0.1 * Math.sin(Math.PI * p)
    bones[bi.Head].quaternion.copy(idleLocalQ[bi.Head]).multiply(localFromEuler(clamp(headPitch, -0.35, 0.4), clamp(headYaw, -0.65, 0.65), 0))
    sa.outer.updateMatrixWorld(true)

    // Arms: wrist-position 2-bone IK choreography + weapon-class tip direction strike arc
    const handOffKeys = (isStaff ? HAND_OFFSETS_STAFF : HAND_OFFSETS_BLADE)[key] || HAND_OFFSETS_BLADE.slash1
    const arcSet = isStaff ? TIP_ARCS_STAFF : TIP_ARCS_BLADE
    const arcArr = arcSet[key] || arcSet.slash1
    const [gDir, wDir, sDir, fDir] = arcArr.map(a => new Vector(...a).normalize())
    let dTipFinal
    if (isIdle) {
      dTipFinal = sampleTipStrikeArc(gDir, wDir, sDir, fDir, 0.5, p)
    } else if (key === 'down') {
      dTipFinal = gDir.clone().lerp(wDir, smoothRange(0.05, 0.85, p)).normalize()
    } else {
      dTipFinal = sampleTipStrikeArc(gDir, wDir, sDir, fDir, spec.marker, p)
    }

    // Left hand balance offset (opposes right hand during strikes for torso balance silhouette)
    const balW = isIdle ? 0.2 + 0.1 * Math.sin(2 * Math.PI * p) : wAct
    const leftTargetOffset = isStaff
      ? new Vector(0.14 * balW, 0.14 * balW, 0.18 * balW) // raised spell-ward palm beside body
      : new Vector(0.26 * balW, 0.1 * balW, (key === 'slash2' ? -0.12 : 0.1) * balW)

    for (const side of ['R', 'L']) {
      const ag = side === 'R' ? armR : armL
      const isR = side === 'R'
      const baseHandRoot = isR ? idleHandRootR : idleHandRootL
      const handRootTarget = baseHandRoot.clone()
      if (isR) {
        const off = sampleHandOffset(handOffKeys, p)
        handRootTarget.x += off[0]; handRootTarget.y += off[1]; handRootTarget.z += off[2]
      } else {
        handRootTarget.add(leftTargetOffset)
      }

      const shoulderP = sa.outer.worldToLocal(bones[ag.u].getWorldPosition(new Vector()))
      const toHand = handRootTarget.clone().sub(shoulderP)
      const LU = rootPos[ag.l].distanceTo(rootPos[ag.u]), LF = rootPos[ag.hand].distanceTo(rootPos[ag.l])
      const dHand = clamp(toHand.length(), Math.abs(LU - LF) + 0.01, (LU + LF) * 0.985)
      const dirSH = toHand.normalize()
      // Elbow pole: outward & slightly down (natural arm bend away from face/chest)
      const pole = new Vector(isR ? -0.85 : 0.85, -0.45, -0.12).normalize()
      const bendDir = pole.clone().addScaledVector(dirSH, -pole.dot(dirSH))
      if (bendDir.lengthSq() < 1e-6) bendDir.set(isR ? -1 : 1, 0, 0); else bendDir.normalize()
      const cosA = clamp((LU * LU + dHand * dHand - LF * LF) / (2 * LU * dHand), -1, 1)
      const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA))
      const uDir = dirSH.clone().multiplyScalar(cosA).addScaledVector(bendDir, sinA).normalize()
      const elbowRootP = shoulderP.clone().addScaledVector(uDir, LU)
      const wristRootP = shoulderP.clone().addScaledVector(dirSH, dHand)
      const lDir = wristRootP.clone().sub(elbowRootP).normalize()

      setLocalQForRoot(bones[ag.u], orientBone(ag.uDir, ag.hintU, restRootQ[ag.u], uDir, lDir, new Quaternion()))
      sa.outer.updateMatrixWorld(true)
      setLocalQForRoot(bones[ag.l], orientBone(ag.lDir, ag.uDir, restRootQ[ag.l], lDir, uDir, new Quaternion()))
      sa.outer.updateMatrixWorld(true)

      const handBone = bones[ag.hand]
      const qHandNatRoot = bones[ag.l].getWorldQuaternion(new Quaternion()).multiply(restLocalQ[ag.hand])
      let qHandDesired = qHandNatRoot
      // Right hand aligns blade/staff crown; at endpoints p=0 and p=1 both wAim and dTip equal guard constants -> matches cb_idle
      const wAim = isR ? 0.92 : 0
      if (wAim > 0.001) {
        const dCurBlade = vBladeHand.clone().applyQuaternion(qHandNatRoot).normalize()
        const qCorr = new Quaternion().setFromUnitVectors(dCurBlade, dTipFinal)
        qHandDesired = new Quaternion().slerp(qCorr, wAim).multiply(qHandNatRoot).normalize()
      }
      setLocalQForRoot(handBone, qHandDesired)
      sa.outer.updateMatrixWorld(true)

      const wGripL = isStaff ? 0.35 : (key === 'heavy' || key === 'thrust' || key === 'guard' ? 0.72 : 0.25)
      for (const fi of fingerIndices) {
        const b = bones[fi]
        b.quaternion.copy(idleLocalQ[fi])
        if (b.name.endsWith('_R') && gripR.has(fi)) b.quaternion.slerp(gripR.get(fi), 1)
        else if (b.name.endsWith('_L') && gripL.has(fi)) b.quaternion.slerp(gripL.get(fi), wGripL)
      }
      sa.outer.updateMatrixWorld(true)
    }

    // Ground safety: toes never below standing toe reference
    const toeIds = [bi.Toe_L, bi.Toe_R].filter(i => i >= 0)
    const soleFloorY = toeIds.length ? Math.min(...toeIds.map(i => rootPos[i].y)) - 0.008 : -999
    let minToeY = Infinity
    for (const ti of toeIds) minToeY = Math.min(minToeY, sa.outer.worldToLocal(bones[ti].getWorldPosition(new Vector())).y)
    if (toeIds.length && minToeY < soleFloorY) {
      bones[bi.Hips].position.y += (soleFloorY - minToeY) / parentScaleY
      sa.outer.updateMatrixWorld(true)
    }

    for (let i = 0; i < nb; i++) {
      storeLocal.q[i * 4] = bones[i].quaternion.x
      storeLocal.q[i * 4 + 1] = bones[i].quaternion.y
      storeLocal.q[i * 4 + 2] = bones[i].quaternion.z
      storeLocal.q[i * 4 + 3] = bones[i].quaternion.w
    }
    const hp = bones[bi.Hips].position
    storeLocal.hips[0] = hp.x; storeLocal.hips[1] = hp.y; storeLocal.hips[2] = hp.z
  }

  // Bake all specs into compact track structures
  const outClips = []
  const nFramesSpec = specDur => Math.max(8, Math.round(specDur * 30))
  for (const spec of CB_SPECS) {
    const nInt = nFramesSpec(spec.dur)
    const nKeys = spec.loop ? nInt : (nInt + 1)
    const times = new Float32Array(nKeys)
    const qFlat = new Float32Array(nb * 4 * nKeys)
    const hFlat = new Float32Array(3 * nKeys)
    let prevQ = new Float32Array(nb * 4)
    const scratch = { q: new Float32Array(nb * 4), hips: new Float32Array(3) }

    for (let k = 0; k < nKeys; k++) {
      const p = spec.loop ? k / nInt : k / nInt
      times[k] = spec.loop ? (k / nInt) * spec.dur : (k / nInt) * spec.dur
      poseFrame(spec, p, scratch)
      const curQ = new Float32Array(scratch.q)
      // Hemisphere align sequentially
      for (let i = 0; i < nb; i++) {
        const o = i * 4
        if (k > 0) {
          const dot = curQ[o] * prevQ[o] + curQ[o + 1] * prevQ[o + 1] + curQ[o + 2] * prevQ[o + 2] + curQ[o + 3] * prevQ[o + 3]
          if (dot < 0) { curQ[o] *= -1; curQ[o + 1] *= -1; curQ[o + 2] *= -1; curQ[o + 3] *= -1 }
        }
      }
      prevQ = curQ
      qFlat.set(curQ, k * nb * 4)
      hFlat.set(scratch.hips, k * 3)
    }

    if (spec.loop) {
      // Exact loop closure: overwrite last stored slot by sampling first keyframe pose (nKeys uses nInt frames -> add closure key at t=dur)
      // Rebuild arrays with nInt+1 keys where last = first
      const timesL = new Float32Array(nInt + 1)
      const qFlatL = new Float32Array(nb * 4 * (nInt + 1))
      const hFlatL = new Float32Array(3 * (nInt + 1))
      for (let k = 0; k <= nInt; k++) {
        const srcK = k === nInt ? 0 : k
        timesL[k] = (k / nInt) * spec.dur
        for (let j = 0; j < nb * 4; j++) {
          let v = qFlat[srcK * nb * 4 + j]
          if (k === nInt) {
            // align closure hemisphere with previous frame
            const prevV = qFlatL[(nInt - 1) * nb * 4 + j]
            // handled per-quat below
          }
          qFlatL[k * nb * 4 + j] = v
        }
        for (let j = 0; j < 3; j++) hFlatL[k * 3 + j] = hFlat[srcK * 3 + j]
      }
      for (let i = 0; i < nb; i++) {
        const o0 = nInt * nb * 4 + i * 4, op = (nInt - 1) * nb * 4 + i * 4
        const dot = qFlatL[o0] * qFlatL[op] + qFlatL[o0 + 1] * qFlatL[op + 1] + qFlatL[o0 + 2] * qFlatL[op + 2] + qFlatL[o0 + 3] * qFlatL[op + 3]
        if (dot < 0) { qFlatL[o0] *= -1; qFlatL[o0 + 1] *= -1; qFlatL[o0 + 2] *= -1; qFlatL[o0 + 3] *= -1 }
      }
      outClips.push(packClipTracks(spec, bones, bi.Hips, timesL, qFlatL, hFlatL, nb))
    } else {
      outClips.push(packClipTracks(spec, bones, bi.Hips, times, qFlat, hFlat, nb))
    }
  }

  // Restore clean idle
  for (let i = 0; i < nb; i++) { bones[i].quaternion.copy(restLocalQ[i]); bones[i].position.copy(restLocalP[i]) }
  sa.outer.updateMatrixWorld(true)
  player.play('cb_idle', 0)
  return outClips
}

function packClipTracks(spec, bones, hipsIdx, times, qFlat, hFlat, nb) {
  const nKeys = times.length
  // Rotate flat layout into per-bone contiguous tracks for GLB packing
  const tracks = []
  for (let i = 0; i < bones.length; i++) {
    const vals = new Float32Array(nKeys * 4)
    let used = false
    for (let k = 0; k < nKeys; k++) {
      const o = k * nb * 4 + i * 4
      vals[k * 4] = qFlat[o]; vals[k * 4 + 1] = qFlat[o + 1]; vals[k * 4 + 2] = qFlat[o + 2]; vals[k * 4 + 3] = qFlat[o + 3]
    }
    tracks.push({ nodeName: bones[i].name, path: 'rotation', values: vals })
  }
  tracks.push({ nodeName: bones[hipsIdx].name, path: 'translation', values: hFlat })
  return { name: spec.name, label: spec.label, note: spec.note, loop: spec.loop, duration: spec.dur, times, tracks }
}

// Serialize tracks to base64 Float32 payloads for compact transfer to Node
export function serializeBakedClips(clips) {
  const b64 = f32 => {
    const u8 = new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength)
    let s = ''
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000))
    return btoa(s)
  }
  return clips.map(c => ({
    name: c.name, label: c.label, note: c.note, loop: c.loop, duration: c.duration,
    timesB64: b64(c.times),
    tracks: c.tracks.map(t => ({ nodeName: t.nodeName, path: t.path, valuesB64: b64(t.values) }))
  }))
}
