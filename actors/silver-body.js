// Gameplay-only motion for the five Silver rigs. Keep codex scrubbing and rebaking
// on the original ClipPlayer. No changes to the simulation clock, root or hit boxes.
import { V as Vec3, a1 as Quat } from '../l-BkoRo2O1y41P.js'
import { ClipPlayer } from './anim-player.js'
import { GIRL_ATTACK_MARKERS } from './silver-clip-markers.js'
import { clamp, smooth01, wrapPi } from './silver-action-math.js'

const GROUND = new Set(['cb_idle', 'cb_guard', 'cb_hit', 'ual_consume', 'ual_stagger',
  'ual_slide', 'ual_land', 'st_crouchIdle', 'st_idle', 'st_standUp'])
const GAIT = new Set(['st_walk', 'st_run', 'st_sprint', 'st_crouchWalk', 'st_sidestep_L',
  'st_sidestep_R', 'st_backstep_L', 'st_backstep_R'])
const STROKE = { cb_slash1: 1, cb_slash2: -1, cb_slash3: 0.5, cb_heavy: 0.32, cb_thrust: -0.2 }
const mixRate = (rate, dt) => 1 - Math.exp(-rate * dt)

// Hermite ease on both sides of a measured impact. At u=0, marker and 1
// the clock is unchanged, and both sides meet with derivative 1 + amount.
export function strikeTime(u, marker, amount) {
  if (u <= 0 || u >= 1) return u
  if (u <= marker) {
    const t = u / marker
    return u - amount * marker * t * t * (1 - t)
  }
  const t = (u - marker) / (1 - marker)
  return u + amount * (1 - marker) * t * (1 - t) * (1 - t)
}

export class BattlePlayer extends ClipPlayer {
  constructor(bones, clips, profile) {
    super(bones, clips)
    this.markers = GIRL_ATTACK_MARKERS[profile.id]
    this.hips = bones.findIndex(b => b.name === 'Hips')
    this.grip = []
    if (!this.has('cb_idle')) return
    // Blend *target* tracks before crossfade. The snapshot already contains the
    // outgoing grip. Blending the final pose each frame would double that bias.
    super._sampleInto(this.clips.cb_idle, 0)
    const wand = profile.weapon === 'staff' || profile.weapon === 'scepter'
    const weights = { UpperArm_R: wand ? 0.49 : 0.73, LowerArm_R: wand ? 0.59 : 0.8, Hand_R: 0.93 }
    for (let i = 0; i < bones.length; i++) {
      const name = bones[i].name
      const weight = weights[name] ?? (/^(Thumb|Index|Middle|Ring|Pinky)\d_R$/.test(name) ? 1 : 0)
      if (weight) this.grip.push({ offset: i * 4, q: new Quat().fromArray(this.targetQ, i * 4), weight })
    }
    this.tmp = new Quat()
  }

  _sampleInto(clip, time) {
    const marker = this.markers?.[clip.name]
    const u = time / clip.duration
    this.strokePhase = marker ? strikeTime(u, marker, clip.name === 'cb_heavy' ? 0.29 : 0.19) : u
    super._sampleInto(clip, marker ? this.strokePhase * clip.duration : time)
    // The two sidesteps are authored one-shots. When looping under lock-on,
    // remove only their net hip displacement (~16 cm across a cycle). Keep
    // their lateral sway and leave the original one-shot dodges untouched.
    if (this.loopStrafe && (clip.name === 'st_sidestep_L' || clip.name === 'st_sidestep_R')) {
      const v = clip._byBone.get(this.hips)?.translation?.values
      if (v) this.targetP[this.hips * 3] -= (v[v.length - 3] - v[0]) * (smooth01(u) - 0.5)
    }
    // Stride is unarmed. Preserve the free arm, reduce the right arm swing
    // and carry the blade clear of the knees/ground, including crouch-walk.
    if (!GAIT.has(clip.name) && clip.name !== 'st_crouchIdle') return
    for (const g of this.grip) {
      this.tmp.fromArray(this.targetQ, g.offset).slerp(g.q, g.weight).toArray(this.targetQ, g.offset)
    }
  }
}

// Find actual shoe support points once in bind pose. A low vertex in multiple
// directions covers both heel and toe roll, including the five different heels.
// During play only these few vertices are skinned. No fixed ankle height or
// leg IK: shortening these rigs' calves would fold the knees on deep lunges.
function findSoles(meshes) {
  const directions = [[0, 0], [0, 1.4], [0, -1.4], [0.5, 0], [-0.5, 0],
    [0.35, 0.4], [0.35, -0.4], [-0.35, 0.4], [-0.35, -0.4]]
  const bins = [[], []], v = new Vec3()
  for (const mesh of meshes) {
    const pos = mesh.geometry.attributes.position
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)
      if (v.y > 0.065) continue
      const bin = bins[v.x < 0 ? 1 : 0]
      for (let j = 0; j < directions.length; j++) {
        const d = directions[j], score = v.y + d[0] * v.x + d[1] * v.z
        if (!bin[j] || score < bin[j].score) bin[j] = { mesh, i, score }
      }
    }
  }
  return bins.map(bin => bin.filter((p, i) => bin.findIndex(q => q.i === p.i && q.mesh === p.mesh) === i))
}

export class BodyMotion {
  constructor(actor) {
    this.a = actor
    this.soles = findSoles(actor.res.skinnedMeshes)
    this.point = new Vec3()
    this.feet = [actor.boneByName.Foot_L, actor.boneByName.Foot_R]
    this.lastFoot = [new Vec3(), new Vec3()]
    this.offset = new Vec3()
    this.last = new Vec3()
    this.reset()
  }

  reset() {
    this.ready = false
    this.forward = this.side = this.turn = this.lag = this.sway = 0
    this.slopeX = this.slopeZ = 0
    this.offset.set(0, 0, 0)
    this.a.holder.position.set(0, 0, 0)
  }

  soleHeight(side, rootY) {
    let y = Infinity
    for (const p of this.soles[side]) {
      p.mesh.getVertexPosition(p.i, this.point).applyMatrix4(p.mesh.matrixWorld)
      // Project the sole samples onto the local tangent. Limit the effect
      // near stair edges, so a single lifted toe can't pop the whole rig.
      const root = this.a.outer.position
      const rise = (this.point.x-root.x)*this.slopeX + (this.point.z-root.z)*this.slopeZ
      y = Math.min(y, this.point.y - rootY - clamp(rise,-0.16,0.16))
    }
    return y
  }

  update(dt) {
    const { outer, holder, player } = this.a
    const clip = player.current?.name
    const marker = player.markers?.[clip]
    const gait = GAIT.has(clip)
    const idle = clip === 'cb_idle' || clip === 'st_idle'
    const active = gait || marker || GROUND.has(clip)
    const root = outer.position, yaw = outer.rotation.y
    const c = Math.cos(yaw), s = Math.sin(yaw)
    if (!active) {
      // Do not pin airborne, knock-down, get-up, emote or spell clips.
      this.ready = false
      this.forward = this.side = this.turn = this.lag = this.sway = 0
      const off = this.offset.multiplyScalar(Math.exp(-30 * dt))
      holder.position.set(off.x * c - off.z * s, off.y, off.x * s + off.z * c)
      return
    }
    const u = player.strokePhase
    const fade = player.fadeDur > 0 ? smooth01(player.fadeT / player.fadeDur) : 1
    const dx = root.x - this.last.x, dz = root.z - this.last.z
    const discontinuity = Math.hypot(dx, dz) > Math.max(0.85, 16 * dt) || Math.abs(root.y - this.last.y) > 0.55
    if (discontinuity) this.reset()
    if (dt > 0 && this.ready) {
      const speedZ = clamp((dx * s + dz * c) / dt, -10, 10)
      const speedX = clamp((dx * c - dz * s) / dt, -10, 10)
      const follow = mixRate(11, dt)
      // High-pass velocity gives a short push at launch and opposite braking
      // impulse after release. A second filter prevents a one-frame head snap.
      const move = gait || idle
      this.lag += ((move ? speedZ - this.forward : 0) - this.lag) * mixRate(21, dt)
      this.sway += ((move ? speedX - this.side : 0) - this.sway) * mixRate(21, dt)
      this.forward += (speedZ - this.forward) * follow
      this.side += (speedX - this.side) * follow
      this.turn += (clamp(wrapPi(yaw - this.yaw) / dt, -8, 8) - this.turn) * follow
    }
    this.last.copy(root)
    this.yaw = yaw
    // All rotations are additive to this frame's sampled pose, about character
    // axes. The incoming envelope follows the player's own crossfade.
    const a = this.a
    let pitch = 0, bank = 0, twist = 0, hair = 0, arm = 0
    if (gait || idle) {
      pitch = clamp(this.lag * 0.034, -0.16, 0.18)
      bank = clamp(-this.turn * 0.017 - this.sway * 0.021, -0.17, 0.17)
      twist = this.turn * 0.014
      hair = -pitch * 0.8
    } else if (marker) {
      // Lead the shoulders with the spine, then let the arm and hair settle
      // in sequence. Release is normalized to each clip's real contact marker.
      const r = u < marker ? (u - marker) / marker : (u - marker) / (1 - marker)
      const load = smooth01((r + 1) / 0.55) * (1 - smooth01((r + 0.45) / 0.43))
      const drive = smooth01((r + 0.38) / 0.41) * (1 - smooth01((r - 0.08) / 0.53))
      const release = smooth01((r - 0.02) / 0.19) * (1 - smooth01((r - 0.21) / 0.79))
      const force = clip === 'cb_heavy' ? 1.36 : clip === 'cb_thrust' ? 1.1 : 1
      pitch = (-0.07 * load + 0.082 * drive - 0.056 * release) * force
      twist = (-0.112 * load + 0.112 * drive + 0.037 * release) * STROKE[clip]
      arm = (0.035 * load - 0.043 * drive + 0.079 * release) * force
      hair = (0.055 * load - 0.085 * drive + 0.12 * release) * force
    }
    a._rotBoneLocal('Spine', 1, 0, 0, pitch * fade * 0.56)
    a._rotBoneLocal('Chest', 1, 0, 0, pitch * fade * 0.44)
    a._rotBoneLocal('Spine', 0, 0, 1, bank * fade)
    a._rotBoneLocal('Chest', 0, 1, 0, twist * fade)
    a._rotBoneLocal('Head', 0, 1, 0, (marker ? -0.5 : 0.85) * twist * fade)
    a._rotBoneLocal('Head', 1, 0, 0, -0.64 * pitch * fade)
    a._rotBoneLocal('UpperArm_R', 1, 0, 0, arm * fade)
    a._rotBoneLocal('Hair_Back_0', 1, 0, 0, hair * fade)
    a._rotBoneLocal('Hair_Back_1', 0, 0, 1, (bank - twist) * fade * 0.8)

    // Solve a single bounded render translation, never pulling feet apart.
    holder.position.set(0, 0, 0)
    outer.updateMatrixWorld(true)
    if (this.floor) {
      const d = .21, floor = this.floor
      this.slopeX = clamp((floor(root.x+d,root.z)-floor(root.x-d,root.z))/(2*d),-.72,.72)
      this.slopeZ = clamp((floor(root.x,root.z+d)-floor(root.x,root.z-d))/(2*d),-.72,.72)
    } else this.slopeX = this.slopeZ = 0
    const left = this.soleHeight(0, root.y), right = this.soleHeight(1, root.y)
    const low = Math.min(left, right)
    const support = left < right ? 0 : 1
    const running = clip === 'st_run' || clip === 'st_sprint'
    const jumping = clip === 'cb_slash3' && u < 0.25
    const off = this.offset
    // Retain authored flight intervals during runs and the opening leap.
    const depth = jumping ? 0 : running ? 0.014 : 0.175
    const incline = Math.min(.068,.13 * Math.hypot(this.slopeX,this.slopeZ))
    const lift = clamp(0.003 - low, -depth, 0.105 + incline)
    off.y += (lift - off.y) * mixRate(46, dt)
    // Only a real penetration may override damping. The switch to a
    // running/leaping pose must never snap the previous correction to zero.
    off.y = Math.max(off.y, Math.min(0.096 + incline, -low - 0.006))
    // Damped, limited plant on the supporting foot. Fade out on lift-off,
    // fast slides, teleports and clip changes, so the root cannot drift.
    const drag = Math.exp(-(gait ? 11 : 7) * dt)
    off.x *= drag
    off.z *= drag
    for (let i = 0; i < 2; i++) {
      const p = this.point.setFromMatrixPosition(this.feet[i].matrixWorld)
      const prev = this.lastFoot[i]
      if (this.ready && dt > 0 && i === support && clip !== 'ual_slide') {
        const x = p.x - prev.x, z = p.z - prev.z
        const speed = Math.hypot(x, z) / dt
        const grip = fade * (1 - smooth01((low + off.y - 0.01) / 0.045)) * (1 - smooth01((speed - 1.2) / 3.4))
        off.x -= x * grip
        off.z -= z * grip
      }
      prev.copy(p)
    }
    const radius = Math.hypot(off.x, off.z)
    if (radius > 0.068) { off.x *= 0.068 / radius; off.z *= 0.068 / radius }
    holder.position.set(off.x * c - off.z * s, off.y, off.x * s + off.z * c)
    this.ready = true
  }
}
