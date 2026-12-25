// Export Stride's standard motion set from official StrideCore.js (MIT, https://patch.gg/jakey/stride)
// into a compact JSON of per-frame world bone positions/quaternions + rest pose + clip manifest.
// Retargeting onto the Silver Girls rigs is done by tools/stride_mocap.py (two-axis basis alignment).
//
// Usage:
//   node tools/export_stride_sources.mjs --stride <path/to/StrideCore.mjs> --out <path/to/stride_export.json>
// Note: StrideCore.mjs imports 'three'; place it in a folder whose node_modules resolves three.
// Official raw source (commit 26beb5d3061a98e4934db0aeba6e97ba8f402299, MIT, Copyright (c) 2026 jakey):
// https://git.patch.gg/jakey/stride/raw/26beb5d3061a98e4934db0aeba6e97ba8f402299/StrideCore.js
// Download and save with .mjs extension (ESM). Keep third_party/stride notices when shipping derived data.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const argv = process.argv.slice(2)
const argVal = (flag, def) => {
  const i = argv.indexOf(flag)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : def
}
const stridePath = argVal('--stride', '.stride-work/StrideCore.mjs')
const outPath = argVal('--out', '.stride-work/stride_export.json')

const S = await import(pathToFileURL(path.resolve(stridePath)).href)
const lib = S.createMotionRig()

const FPS = 30
const bonesNames = [
  'Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
  'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase',
  'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase',
]

// Fresh unanimated actor for rest world pose
const actorRest = lib.actor({ style: {} })
actorRest.root.updateMatrixWorld(true)
const rest_pos = bonesNames.map(nm => actorRest.byName[nm].getWorldPosition(actorRest.byName[nm].position.clone()).toArray())
const rest_quat = bonesNames.map(nm => actorRest.byName[nm].getWorldQuaternion(actorRest.byName[nm].quaternion.clone()).toArray())
const n_dispose = actorRest.dispose?.() // motion rig actor may not need dispose

// Source-clip sampler identical to gaitClip's clock logic (for Stride source 'Jump' take)
function sourceClipSampler(actor, key) {
  const c = actor.clips.find(c => c.key === key)
  const n = c.travel.length - 1
  const seconds = new Float64Array(n + 1)
  for (let i = 1; i <= n; i++) seconds[i] = seconds[i - 1] + 1 / (c.rate * actor.clipRate(c, (i - 0.5) / c.rate))
  const duration = seconds[n]
  function sample(t) {
    const time = Math.min(1, Math.max(0, t)) * duration
    let l = 0, r = n
    while (r > l + 1) { const m = (l + r) >> 1; if (seconds[m] <= time) l = m; else r = m }
    const f = l + (time - seconds[l]) / (seconds[r] - seconds[l])
    actor.seek(key, f / c.rate)
    return { phase: key, holds: [], load: [1, 1] }
  }
  return { sample, plan: { kind: 'gait', key, loop: true, duration, scale: actor.scale, landing: { x: 0, y: 0, z: 0 }, origin: { x: 0, y: 0, z: 0 } } }
}

// Build the official standard set: gaitTakes (4) + standardClips (24) + Jump (1) = 29 clips
const requests = []
const groupMeta = {}
const addReq = (name, label, group, req) => { requests.push({ name, label, group, req }) }

addReq('st_idle', '标准待机', 'gaits', { kind: 'gait', clip: 'Idle' })
addReq('st_walk', '标准步行', 'gaits', { kind: 'gait', clip: 'Walk' })
addReq('st_run', '标准奔跑', 'gaits', { kind: 'gait', clip: 'Run' })
addReq('st_sprint', '疾速冲刺', 'gaits', { kind: 'gait', clip: 'Sprint' })

addReq('st_jump', '标准跳跃', 'jumpCrouch', { sourceKey: 'Jump' })
addReq('st_crouchDown', '下蹲', 'jumpCrouch', { kind: 'crouchDown', crouch: 0.72 })
addReq('st_crouchIdle', '蹲姿待机', 'jumpCrouch', { kind: 'crouchIdle', crouch: 0.72 })
addReq('st_crouchWalk', '蹲姿行走', 'jumpCrouch', { kind: 'crouchWalk', crouch: 0.72 })
addReq('st_standUp', '起身', 'jumpCrouch', { kind: 'standUp', crouch: 0.72 })

const turnSpecs = [
  ['l45', '左转45°', 'left', 45], ['r45', '右转45°', 'right', 45],
  ['l90', '左转90°', 'left', 90], ['r90', '右转90°', 'right', 90],
  ['l180', '左转180°', 'left', 180], ['r180', '右转180°', 'right', 180],
]
for (const [key, label, side, deg] of turnSpecs) {
  // Official Stride standardActions(): positive angle for 'left', negative for 'right'
  addReq(`st_turn_${key}`, label, 'footwork', { kind: 'turn', side, angle: (side === 'left' ? 1 : -1) * deg * Math.PI / 180 })
}
addReq('st_sidestep_L', '侧移·左', 'footwork', { kind: 'sidestep', side: 'left' })
addReq('st_sidestep_R', '侧移·右', 'footwork', { kind: 'sidestep', side: 'right' })
addReq('st_backstep_L', '后撤·左', 'footwork', { kind: 'backstep', side: 'left' })
addReq('st_backstep_R', '后撤·右', 'footwork', { kind: 'backstep', side: 'right' })

const travSpecs = [
  ['vault', '翻越'], ['climb', '攀爬'], ['stepUp', '上台阶'], ['stepDown', '下台阶'], ['drop', '边缘下落'],
]
for (const [kind, zh] of travSpecs) {
  addReq(`st_${kind}_L`, `${zh}·左`, 'traverse', { kind, side: 'left' })
  addReq(`st_${kind}_R`, `${zh}·右`, 'traverse', { kind, side: 'right' })
}

const actor = lib.actor({ style: {} })
const clips = []
const manifest = []

for (const item of requests) {
  actor.reset()
  actor.position.set(0, 0, 0)
  actor.root.position.set(0, 0, 0)
  actor.root.quaternion.identity()
  actor.root.updateMatrixWorld(true)

  const { req } = item
  const posture = req.sourceKey ? sourceClipSampler(actor, req.sourceKey)
    : (S.gaitClip(actor, req) ?? S.postureClip(actor, req))
  let ok = !!posture
  if (!posture) ok = actor.perform(req)
  if (!ok) throw new Error('Cannot perform Stride action ' + item.name)

  const plan = posture ? posture.plan : actor.action.plan
  const loop = plan.loop !== false && (req.kind === 'gait' || !!req.sourceKey || item.name === 'st_crouchIdle' || item.name === 'st_crouchWalk' || item.name === 'st_jump')
  const dur = Number(plan.duration)
  let times, count
  if (loop) {
    const nPer = Math.max(24, Math.round(dur * FPS))
    count = nPer + 1
    times = Array.from({ length: count }, (_, k) => dur * k / nPer)
  } else {
    count = Math.ceil(FPS * dur) + 1
    times = Array.from({ length: count }, (_, k) => dur * k / (count - 1))
  }

  const pos = [], quat = []
  for (let f = 0; f < count; f++) {
    if (posture) posture.sample(f / (count - 1))
    else if (f) actor.step(times[f] - times[f - 1])
    actor.root.updateMatrixWorld(true)
    const pf = [], qf = []
    for (const nm of bonesNames) {
      const b = actor.byName[nm]
      const vp = b.getWorldPosition(b.position.clone())
      const vq = b.getWorldQuaternion(b.quaternion.clone())
      pf.push([vp.x, vp.y, vp.z])
      qf.push([vq.x, vq.y, vq.z, vq.w])
    }
    pos.push(pf)
    quat.push(qf)
  }
  const platY = plan.landing && plan.origin ? Number(plan.landing.y) - Number(plan.origin.y) : 0
  manifest.push({
    name: item.name, label: item.label, group: item.group, strideKey: plan.key, kind: plan.kind,
    loop: !!loop, duration: dur, platform_dy: Number.isFinite(platY) ? platY : 0,
  })
  clips.push({ name: item.name, times, pos, quat })
  console.log(`exported ${item.name.padEnd(16)} ${item.label} frames=${count} dur=${dur.toFixed(3)} loop=${loop} platDy=${(platY || 0).toFixed(3)}`)
}

fs.mkdirSync(path.dirname(outPath), { recursive: true })
fs.writeFileSync(outPath, JSON.stringify({ joints: bonesNames, rest_pos, rest_quat, fps: FPS, manifest, clips }), 'utf-8')
console.log('wrote', outPath, 'clips:', clips.length)
