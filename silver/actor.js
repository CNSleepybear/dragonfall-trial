// SilverActor: wraps one rigged Silver Girl GLB with ClipPlayer, a fitted hand weapon,
// team ground ring, and a procedural upper-body action layer (works on top of run/idle).
import * as T from '../l-BkoRo2O1y41P.js'
import { loadStaticGlb } from '../actors/glb-static.js'
import { ClipPlayer } from '../actors/anim-player.js'
import { BattlePlayer, BodyMotion } from '../actors/silver-body.js'
import { GAIT_STRIDE } from '../actors/silver-action-math.js'
import { GAIT_SPEC } from './roster.js'
import { BladeTrail } from './vfx.js'

function lerp(a, b, t) { return a + (b - a) * t }
function smooth(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t) }
function keyCurve(u, keys) {
  // keys: [[pos, val], ...] sorted ascending in [0,1]
  if (u <= keys[0][0]) return keys[0][1]
  for (let i = 1; i < keys.length; i++) {
    if (u <= keys[i][0]) {
      const t = smooth((u - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0] || 1))
      return lerp(keys[i - 1][1], keys[i][1], t)
    }
  }
  return keys[keys.length - 1][1]
}

function mat(color, opts = {}) {
  return new T.M({
    color, roughness: opts.roughness ?? 0.38, metalness: opts.metalness ?? 0.55,
    emissive: opts.emissive || 0x000000, emissiveIntensity: opts.emissiveIntensity ?? 0,
    side: opts.doubleSide ? 2 : 0
  })
}

function buildWeaponMesh(kind, accentHex) {
  const g = new T.G()
  const gold = mat(0xd8b878, { metalness: 0.8, roughness: 0.28 })
  const silver = mat(0xe8edf7, { metalness: 0.85, roughness: 0.22 })
  const dark = mat(0x2b2333, { metalness: 0.3, roughness: 0.7 })
  const accent = mat(accentHex, { emissive: accentHex, emissiveIntensity: 0.55, metalness: 0.2, roughness: 0.3 })
  const glow = mat(0xffffff, { emissive: accentHex, emissiveIntensity: 1.8, roughness: 0.2 })
  const add = (geo, m, x = 0, y = 0, z = 0) => {
    const o = new T.c(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o
  }
  let spinner = null
  if (kind === 'rapier') {
    add(new T.k(0.007, 0.016, 0.72, 8), silver, 0, 0.46, 0)
    add(new T.u(0.007, 0.09, 8), silver, 0, 0.86, 0)
    add(new T.k(0.012, 0.012, 0.24, 8), gold, 0, 0.075, 0).rotation.z = Math.PI / 2
    add(new T.aa(0.085, 0.008, 8, 24), gold, 0.04, 0.01, 0).rotation.y = Math.PI / 2
    add(new T.k(0.017, 0.019, 0.15, 10), dark, 0, -0.01, 0)
    add(new T.ab(0.028, 12, 10), gold, 0, -0.095, 0)
    add(new T.ab(0.018, 10, 8), glow, 0, 0.078, 0.018)
  } else if (kind === 'staff') {
    add(new T.k(0.014, 0.016, 1.06, 10), mat(0xf3ead8, { roughness: 0.55, metalness: 0.1 }), 0, 0.14, 0)
    add(new T.k(0.022, 0.022, 0.06, 10), gold, 0, -0.38, 0)
    add(new T.aa(0.095, 0.012, 10, 32), gold, 0, 0.77, 0)
    add(new T.a8(0.058, 0), glow, 0, 0.77, 0)
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4
      const prong = add(new T.u(0.016, 0.075, 6), gold, Math.cos(a) * 0.108, 0.77 + Math.sin(a) * 0.108, 0)
      prong.rotation.z = -a - Math.PI / 2
    }
    add(new T.ab(0.021, 10, 8), gold, 0, 0.65, 0)
  } else if (kind === 'roseblade') {
    add(new T.k(0.008, 0.019, 0.74, 6), mat(0x3a2f42, { metalness: 0.8, roughness: 0.25 }), 0, 0.47, 0)
    add(new T.u(0.008, 0.09, 6), silver, 0, 0.88, 0)
    add(new T.k(0.013, 0.013, 0.22, 8), gold, 0, 0.075, 0).rotation.z = Math.PI / 2
    add(new T.ab(0.036, 8, 6), mat(0x9e1835, { roughness: 0.5, metalness: 0.2 }), 0, 0.085, 0.03)
    add(new T.k(0.017, 0.019, 0.16, 10), mat(0x6e1024, { roughness: 0.7 }), 0, -0.01, 0)
    add(new T.a8(0.028, 0), gold, 0, -0.1, 0)
  } else if (kind === 'gearsaw') {
    add(new T.t(0.075, 0.56, 0.018), mat(0xc9d3dc, { metalness: 0.85, roughness: 0.28 }), 0, 0.36, 0)
    add(new T.u(0.05, 0.1, 4), silver, 0, 0.68, 0).rotation.z = Math.PI / 4
    spinner = new T.G(); spinner.position.set(0, 0.09, 0); g.add(spinner)
    const ring = new T.c(new T.aa(0.068, 0.016, 8, 18), gold); ring.rotation.x = Math.PI / 2; spinner.add(ring)
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4
      const tooth = new T.c(new T.t(0.022, 0.024, 0.018), gold)
      tooth.position.set(Math.cos(a) * 0.078, 0, Math.sin(a) * 0.078)
      tooth.rotation.y = -a; spinner.add(tooth)
    }
    add(new T.k(0.018, 0.02, 0.16, 10), mat(0x6a4a2a, { roughness: 0.5, metalness: 0.5 }), 0, -0.02, 0)
    add(new T.ab(0.022, 10, 8), glow, 0, -0.1, 0)
  } else {
    // scepter (Moon Sister)
    add(new T.k(0.013, 0.016, 1.28, 10), mat(0xd9d2f2, { metalness: 0.6, roughness: 0.3 }), 0, 0.2, 0)
    const cres = add(new T.aa(0.115, 0.017, 10, 32, Math.PI * 1.42), silver, 0, 0.92, 0)
    cres.rotation.z = Math.PI * 0.79
    add(new T.ab(0.046, 16, 12), glow, 0, 0.92, 0)
    add(new T.ab(0.02, 10, 8), gold, 0, 0.76, 0)
    add(new T.a8(0.026, 0), accent, 0, -0.44, 0)
  }
  // Last blade vertex or luminous staff centre, measured from the grip.
  const tipY = { rapier: 0.905, roseblade: 0.925, gearsaw: 0.73, staff: 0.77, scepter: 0.92 }[kind] || 0.90
  return { group: g, spinner, glowMat: glow, tipY }
}

const _qWorld = new T.a1(), _qAxis = new T.a1(), _qDelta = new T.a1(), _vAxis = new T.V(), _mBasis = new T.f()

export class SilverActor {
  constructor(meta, profile, res, opts = {}) {
    this.meta = meta
    this.profile = profile
    this.res = res
    this.showWeapon = opts.weapon !== false
    this.ringColor = profile.color

    this.rawH = res.size.y || 1.1
    this.scale = 1.72 / this.rawH
    this.outer = new T.G()
    this.outer.name = 'silver-outer-' + profile.id
    this.holder = new T.G()
    res.group.scale.setScalar(this.scale)
    res.group.position.set(-res.center.x * this.scale, -res.min.y * this.scale, -res.center.z * this.scale)
    this.holder.add(res.group)
    this.outer.add(this.holder)

    // Main game and trial opt in, codex and offline clip measurement stay raw.
    const combat = opts.combatMotion ?? !!opts.ring
    this.player = combat ? new BattlePlayer(res.bones, res.clips, profile) : new ClipPlayer(res.bones, res.clips)
    this.boneByName = res.boneByName
    this.outlineMeshes = res.outlineMeshes || []
    this.nprShared = opts.nprShared || res.nprShared

    // Weapon attachment in Hand_R local frame (computed from rest finger geometry)
    const hand = this.boneByName.Hand_R
    this.weaponInfo = { group: null, spinner: null, glowMat: null }
    if (hand) {
      this.outer.updateMatrixWorld(true)
      const invRootQ = new T.a1()
      // Compute basis in res.group local space (uniform scale => directions match world up to rotation)
      res.group.getWorldQuaternion(invRootQ)
      invRootQ.invert()
      const localPos = b => b ? res.group.worldToLocal(b.getWorldPosition(new T.V())) : null
      const hp = localPos(hand)
      const mid = localPos(this.boneByName.Middle1_R) || hp.clone().add(new T.V(0, -0.1, 0))
      const idx = localPos(this.boneByName.Index1_R) || mid
      const pk = localPos(this.boneByName.Pinky1_R) || mid
      const forearmBone = this.boneByName.LowerArm_R
      const forearm = forearmBone ? hp.clone().sub(localPos(forearmBone)).normalize() : mid.clone().sub(hp).normalize()
      const fDir = mid.clone().sub(hp).normalize()
      // Blade axis roughly collinear with forearm (wrist angle ~25 deg): hangs down naturally, points forward on raise
      const yAxis = forearm.multiplyScalar(0.68).addScaledVector(fDir, 0.32).normalize()
      if (profile.weapon === 'staff' || profile.weapon === 'scepter') yAxis.negate() // crown-up carry for staves/scepters
      const kRaw = idx.clone().sub(pk)
      kRaw.addScaledVector(yAxis, -kRaw.dot(yAxis))
      const xAxis = kRaw.lengthSq() > 1e-6 ? kRaw.normalize() : new T.V(1, 0, 0)
      const zOrtho = new T.V().crossVectors(xAxis, yAxis).normalize()
      xAxis.crossVectors(yAxis, zOrtho).normalize()
      _mBasis.makeBasis(xAxis, yAxis, zOrtho)
      const qBladeWorld = new T.a1().setFromRotationMatrix(_mBasis) // in res.group local space (ignoring outer yaw=0)
      const qHandLocal = hand.getWorldQuaternion(new T.a1())
      // Convert hand world quaternion into res.group local space:
      const qGroupWorld = res.group.getWorldQuaternion(new T.a1())
      qHandLocal.premultiply(qGroupWorld.clone().invert())
      const qLocal = qHandLocal.clone().invert().multiply(qBladeWorld)

      const built = buildWeaponMesh(profile.weapon, profile.color)
      const wg = built.group
      // Compute bone-uniform world scale so weapon geometry authored in metres appears life-sized
      const parentScale = new T.V().setFromMatrixScale(hand.matrixWorld).x
      wg.scale.setScalar(1 / Math.max(1e-4, parentScale))
      wg.quaternion.copy(qLocal)
      // Place grip slightly inside palm along palm normal
      const palmOffset = mid.clone().sub(hp).multiplyScalar(0.28)
      wg.position.copy(palmOffset).applyQuaternion(qHandLocal.clone().invert())
      wg.visible = this.showWeapon
      hand.add(wg)
      this.weaponInfo = built
    }

    // Ground indicator ring (in metres, added to outer)
    this.ring = new T.c(new T.a9(0.43, 0.52, 48), new T.g({ color: new T.C(profile.color), transparent: true, opacity: 0.55, depthWrite: false }))
    this.ring.rotation.x = -Math.PI / 2
    this.ring.position.y = 0.018
    this.ring.visible = !!opts.ring
    this.outer.add(this.ring)
    this.activeRing = new T.c(new T.a9(0.56, 0.64, 48), new T.g({ color: new T.C(profile.accent || profile.color), transparent: true, opacity: 0.9, depthWrite: false }))
    this.activeRing.rotation.x = -Math.PI / 2
    this.activeRing.position.y = 0.022
    this.activeRing.visible = false
    this.outer.add(this.activeRing)

    this.trail = null
    this.motion = combat ? new BodyMotion(this) : null
    this.player.play(opts.startClip || 'idle', 0)
    this.overlay = null
    this.overlayWeight = 0
    this.lockTimer = 0
    this.lockClip = null
    this.weaponSpin = 0
    this.auraTime = 0
    this.hitFlash = 0
    this._origColors = []
    res.materials.forEach(m => { if (m.emissive) this._origColors.push([m, m.emissive.clone()]) })
    this.player.onFinish = () => {
      if (this.lockClip) { this.lockTimer = 0; this.lockClip = null; this.onLockEnd && this.onLockEnd() }
    }
  }

  initTrail(scene, colorHex) {
    if (!this.weaponInfo.group || !scene) return
    if (this.trail) { this.trail.dispose() }
    // Narrow ribbon near the blade tip (~0.2 m wide) so trail traces travel arc, not the whole sword face
    const tipY = this.weaponInfo.tipY
    const baseY = tipY - 0.2
    this.trail = new BladeTrail(scene, this.weaponInfo.group, baseY, tipY)
    this.trail.setColor(colorHex || this.profile.accent || this.profile.color)
  }

  emitTrail(duration = 0.3, colorHex = null) {
    if (!this.trail) return
    if (colorHex) this.trail.setColor(colorHex)
    this.trail.emit(duration)
  }

  setWeaponVisible(v) {
    this.showWeapon = !!v
    if (this.weaponInfo.group) this.weaponInfo.group.visible = this.showWeapon
  }

  setNPR(shared, mix, sharp, outline, rim) {
    shared.uNprMix.value = mix
    shared.uSharp.value = sharp
    shared.uOutline.value = outline
    shared.uRim.value = rim
    for (const om of this.outlineMeshes) om.visible = outline > 0.05 && mix > 0.5
  }

  // Pose a specific normalized phase of a clip with crossfade; time advances only via external calls.
  // Caller calls this.update(dt) right after, which advances fadeT and applies blended pose while paused.
  poseSegment(name, clipPhase, fade = 0.12) {
    if (!this.player.has(name)) return false
    if (this.player.current?.name !== name || this.player.loopStrafe) { this.player.play(name, fade); this.trail?.breakChain?.() }
    this.player.paused = true
    this.player.speed = 1
    const dur = this.player.current.duration || 1
    this.player.time = Math.max(0, Math.min(dur * 0.9995, Math.max(0, Math.min(1, clipPhase)) * dur))
    return true
  }

  playClip(name, fade = 0.2, speed = 1, lock = false) {
    if (!this.player.has(name)) return false
    if (this.player.current?.name !== name || this.player.loopStrafe) this.trail?.breakChain?.()
    this.player.play(name, fade)
    this.player.speed = speed
    this.player.paused = false
    if (lock) {
      const c = this.player.clips[name]
      this.lockClip = name
      this.lockTimer = (c ? c.duration : 1.5) / Math.max(0.05, speed)
    }
    return true
  }

  // loco = { clip, speed } when idle/moving, ignored while locked by oneshot full-body clip
  setLocomotion(clip, speed = 1, fade = 0.18) {
    if (this.lockTimer > 0) return
    const travel = !!this.motion && this.player.isStep(clip)
    if (this.player.current?.name !== clip || !!this.player.loopStrafe !== travel) {
      // Preserve the supporting foot across lock-on, unlock and gait changes.
      const prev = this.player.current
      const fromStride = GAIT_STRIDE[prev?.name] || this.player.loopStrafe
      let phase = fromStride && (GAIT_STRIDE[clip] || travel) ? this.player.time / prev.duration : 0
      if (this.player.loopStrafe) phase = this.player.travelPhase(phase)
      this.player.play(clip, fade, travel)
      if (phase) this.player.time = (travel && this.player.reverse ? 1 - phase : phase) * this.player.current.duration
      this.trail?.breakChain?.()
    }
    this.player.speed = speed
    this.player.paused = false
  }

  triggerUpper(kind, dur) {
    const defs = { slash1: 0.42, slash2: 0.40, slash3: 0.56, heavy: 0.66, parry: 0.40, hurt: 0.30 }
    this.overlay = { kind, dur: dur || defs[kind] || 0.42, t: 0 }
  }

  _rotBoneLocal(boneName, ax, ay, az, angle) {
    if (!angle || Math.abs(angle) < 1e-5) return
    const b = this.boneByName[boneName]
    if (!b) return
    b.getWorldQuaternion(_qWorld)
    _vAxis.set(ax, ay, az).normalize().applyQuaternion(this.outer.quaternion).applyQuaternion(_qWorld.invert()).normalize()
    _qDelta.setFromAxisAngle(_vAxis, angle)
    b.quaternion.multiply(_qDelta)
  }

  _applyOverlay(dt) {
    if (this.overlay) {
      this.overlay.t += dt
      if (this.overlay.t >= this.overlay.dur) this.overlay = null
    }
    const targetW = this.overlay ? 1 : 0
    this.overlayWeight += (targetW - this.overlayWeight) * Math.min(1, 14 * dt)
    if (this.overlayWeight < 0.005) return

    const o = this.overlay || { kind: 'slash1', dur: 0.42, t: 0.42 }
    const u = Math.max(0, Math.min(1, o.t / o.dur))
    const w = this.overlayWeight
    let rSwing = 0, rRoll = 0, rElbow = 0, lSwing = 0, lRoll = 0, lElbow = 0, cYaw = 0, cPitch = 0, headPitch = 0

    if (o.kind === 'slash1') {
      // Right-to-left cross slash
      rSwing = keyCurve(u, [[0, 0.4], [0.24, 1.95], [0.48, 1.15], [1, 0]])
      rRoll = keyCurve(u, [[0, 0.1], [0.24, -0.75], [0.5, 1.15], [1, 0]]) // around +Z moves right arm inward (+X)
      rElbow = keyCurve(u, [[0, 0.5], [0.24, 1.15], [0.5, 0.3], [1, 0]])
      cYaw = keyCurve(u, [[0, 0], [0.24, -0.42], [0.52, 0.5], [1, 0]]) // twist torso
      cPitch = keyCurve(u, [[0, 0], [0.24, -0.1], [0.5, 0.14], [1, 0]])
      lSwing = 0.35 * (1 - u)
    } else if (o.kind === 'slash2') {
      // Left-to-right backhand slash
      rSwing = keyCurve(u, [[0, 1.3], [0.22, 1.45], [0.5, 1.0], [1, 0]])
      rRoll = keyCurve(u, [[0, 0.4], [0.22, 1.25], [0.5, -0.55], [1, 0]])
      rElbow = keyCurve(u, [[0, 0.4], [0.22, 0.95], [0.5, 0.35], [1, 0]])
      cYaw = keyCurve(u, [[0, 0], [0.22, 0.45], [0.5, -0.5], [1, 0]])
      cPitch = keyCurve(u, [[0, 0], [0.5, 0.1], [1, 0]])
      lSwing = 0.3 * (1 - u)
    } else if (o.kind === 'slash3') {
      // Overhead finishing cleave
      rSwing = keyCurve(u, [[0, 0.5], [0.3, 2.65], [0.56, 0.65], [1, 0]])
      rRoll = keyCurve(u, [[0, 0.3], [0.3, 0.15], [0.56, 0.25], [1, 0]])
      rElbow = keyCurve(u, [[0, 0.4], [0.3, 0.9], [0.56, 0.12], [1, 0]])
      lSwing = keyCurve(u, [[0, 0.3], [0.3, 1.9], [0.56, 0.7], [1, 0]])
      lElbow = 0.45
      cYaw = keyCurve(u, [[0, 0], [0.3, -0.25], [0.56, 0.2], [1, 0]])
      cPitch = keyCurve(u, [[0, 0], [0.3, -0.22], [0.56, 0.32], [1, 0]])
    } else if (o.kind === 'heavy') {
      rSwing = keyCurve(u, [[0, 0.6], [0.38, 2.85], [0.62, 0.45], [1, 0]])
      rRoll = keyCurve(u, [[0, 0.2], [0.38, 0.05], [0.62, 0.2], [1, 0]])
      rElbow = keyCurve(u, [[0, 0.3], [0.38, 1.05], [0.62, 0.1], [1, 0]])
      lSwing = keyCurve(u, [[0, 0.5], [0.38, 2.4], [0.62, 0.55], [1, 0]])
      lElbow = 0.35
      cPitch = keyCurve(u, [[0, 0], [0.38, -0.28], [0.62, 0.38], [1, 0]])
    } else if (o.kind === 'parry') {
      rSwing = keyCurve(u, [[0, 0.6], [0.22, 1.25], [0.8, 1.2], [1, 0]])
      rRoll = keyCurve(u, [[0, 0.3], [0.22, 0.75], [0.8, 0.7], [1, 0]])
      rElbow = keyCurve(u, [[0, 0.4], [0.22, 1.35], [0.8, 1.25], [1, 0]])
      lSwing = keyCurve(u, [[0, 0.2], [0.25, 1.05], [0.8, 1.0], [1, 0]])
      lRoll = -0.35
      lElbow = 0.95
      cYaw = 0.22
      headPitch = -0.08
    } else if (o.kind === 'hurt') {
      cPitch = keyCurve(u, [[0, 0], [0.25, -0.35], [1, 0]])
      headPitch = keyCurve(u, [[0, 0], [0.25, -0.3], [1, 0]])
      rSwing = 0.45; lSwing = 0.45
    }

    // Apply in character space:
    // swing forward = rotate around (-1,0,0)
    // inward roll for right arm = around (0,0,1); outward for left arm = around (0,0,1) mirrored by negative value
    const rRollSigned = -rRoll // rRoll>0 (sweep leftward +X) => rotate around -Z? verified: around -Z positive moves (-X) arm to -Y? use +Z for +X move
    // Explicit axis math: around (0,0,1) by +θ maps (-x) to (-x cosθ, -x sinθ): for x_arm=-L => x'=-L cosθ, y'=+L sinθ (raises inward!)
    // So inward sweep for right arm (to +X side) is around (0,0,-1) negative? Simpler: rotate around (0,0,1) by rRoll maps (x=-L,y=0) -> (-L cosθ, -L sinθ): θ<0 lifts hand inward/up.
    this._rotBoneLocal('UpperArm_R', -1, 0, 0, rSwing * w)
    this._rotBoneLocal('UpperArm_R', 0, 0, 1, -rRoll * w)
    this._rotBoneLocal('LowerArm_R', -1, 0, 0, rElbow * w)
    this._rotBoneLocal('UpperArm_L', -1, 0, 0, lSwing * w)
    this._rotBoneLocal('UpperArm_L', 0, 0, 1, lRoll * w)
    this._rotBoneLocal('LowerArm_L', -1, 0, 0, lElbow * w)
    this._rotBoneLocal('Chest', 0, 1, 0, cYaw * w)
    this._rotBoneLocal('Chest', -1, 0, 0, cPitch * w)
    this._rotBoneLocal('Head', -1, 0, 0, headPitch * w)
  }

  update(dt, deferTrail = false) {
    if (this.lockTimer > 0) {
      this.lockTimer -= dt
      if (this.lockTimer <= 0) { this.lockTimer = 0; this.lockClip = null; this.onLockEnd && this.onLockEnd() }
    }
    this.motion?.steerStep(dt)
    this.player.update(dt)
    this._applyOverlay(dt)
    this.motion?.update(Math.min(0.1, Math.max(0, dt || 0)))
    if (!deferTrail && this.trail) this.trail.update(dt)
    if (this.weaponInfo.spinner) {
      this.weaponSpin += dt * (this.overlay ? 18 : 3)
      this.weaponInfo.spinner.rotation.y = this.weaponSpin
    }
    if (this.weaponInfo.glowMat) {
      const base = this.lockTimer > 0 ? 2.8 : 0.6
      this.weaponInfo.glowMat.emissiveIntensity += (base + Math.sin(performance.now() * 0.005) * 0.2 - this.weaponInfo.glowMat.emissiveIntensity) * Math.min(1, 8 * dt)
    }
    if (this.ring) {
      this.auraTime += dt
      const s = 1 + Math.sin(this.auraTime * 4) * 0.06
      this.activeRing.scale.set(s, s, 1)
    }
  }

  // Compute gait playback speed so feet don't slide
  gaitClipAndSpeed(speed) {
    let spec = GAIT_SPEC.run
    if (speed < 0.15) return { clip: 'st_idle', speed: 1, label: '待机' }
    if (speed < 2.2) spec = GAIT_SPEC.walk
    else if (speed < 5.2) spec = GAIT_SPEC.run
    else spec = GAIT_SPEC.sprint
    const dur = this.player.clips[spec.clip]?.duration || 1
    const stride = this.motion ? GAIT_STRIDE[spec.clip] : spec.stride
    return { clip: spec.clip, speed: Math.min(this.motion ? 2.4 : 1.7, Math.max(0.45, speed * dur / stride)), label: spec === GAIT_SPEC.walk ? '慢走' : spec === GAIT_SPEC.sprint ? '疾跑' : '奔跑' }
  }

  dispose(scene) {
    scene?.remove(this.outer)
    this.outer.traverse(o => {
      if (o.geometry) o.geometry.dispose?.()
    })
    this.res.materials.forEach(m => { m.map?.dispose?.(); m.dispose?.() })
  }
}

export async function createSilverActor(meta, profile, opts = {}) {
  const res = await loadStaticGlb(meta.glb, {
    metalness: 0.05, roughness: 0.88, npr: true,
    nprShared: opts.nprShared, outline: true
  })
  return new SilverActor(meta, profile, res, opts)
}
