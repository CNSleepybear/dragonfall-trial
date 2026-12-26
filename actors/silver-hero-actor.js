// Playable Silver Girl hero adapter for Dragonfall's main game view (l-MxOZ...).
// Implements the exact actor contract expected by makeView for player nodes:
//   { root, animate(dt, time, playerState, camPos, players), blades?, dispose() }
// Action polish: crossfaded phase-locked combat clips, exact strike-to-hit phase retiming
// from live s.attack.hits, true dodgeYaw direction mapping, lock-on directional locomotion
// with stride-matched & foot-phase-preserving cadence, st_standUp on revive, procedural
// potion-drink + glowing flask on heal, strike-window-only trail emission.

import * as T from '../l-BkoRo2O1y41P.js'
import { SilverActor } from '../silver/actor.js'
import { SILVER_ROSTER } from '../silver/roster.js'
import {
  wrap01, clamp01, phasePlanFor, locomotionPlan, healEnvelopes, hitLeanPlan, STANDUP_DURATION, AUTO_LAND_DURATION
} from './silver-action-math.js'
import { installExtraClips } from './extra-clips.js'

// Main game hero index (0..4) -> manifest Silver Girl id:
// 0 薇尔拉 (girl1), 1 露克丝 (girl2), 2 赤璃 (girl3), 3 月眠 (girl5), 4 青栀 (girl4)
export const GAME_HERO_GIRL_ID = [1, 2, 3, 5, 4]

const HERO_PROFILES = [
  { id: 1, color: 0x9db8ff, skillClip: 'cb_slash3' },
  { id: 2, color: 0xc58cff, skillClip: 'magic' },
  { id: 3, color: 0xff6b85, skillClip: 'cb_heavy' },
  { id: 5, color: 0xd2ccff, skillClip: 'magic' },
  { id: 4, color: 0x5fd3c7, skillClip: 'spin' }
]

const pool = [] // one reusable actor per hero index (2P hero indices are always distinct in game)
let sharedSetup = null
const pending = new Map()

async function fetchManifest() {
  const r = await fetch('./assets/silver-girls/manifest.json')
  if (!r.ok) throw new Error('Silver manifest fetch failed: ' + r.status)
  return r.json()
}

// Load only the deployed party. Standalone model tools may request all five.
// Concurrent scenes reuse in-flight decodes and a failed import remains retryable.
export async function preloadSilverHeroes(team = HERO_PROFILES.map((_,i) => i)) {
  sharedSetup ??= Promise.all([fetchManifest(), import('./npr-material.js')])
    .then(([manifest, {createSharedNPRUniforms}]) => {
      const npr = createSharedNPRUniforms()
      npr.uRim.value = 1.15
      npr.uSceneLight.value = 1
      return {manifest, npr}
    }).catch(err => {sharedSetup = null; throw err})
  const {manifest, npr} = await sharedSetup
  const party = new Set(team.map(i => HERO_PROFILES[i] ? Number(i) : 0))
  if (!party.size) party.add(0)
  await Promise.all([...party].map(heroIdx => {
    if (pool[heroIdx]) return
    if (pending.has(heroIdx)) return pending.get(heroIdx)
    const load = (async () => {
      const hp = HERO_PROFILES[heroIdx]
      const meta = manifest.characters.find(c => c.id === hp.id)
      const profile = { ...SILVER_ROSTER.find(r => r.id === hp.id) }
      const sa = new SilverActor(meta, profile, await loadGlbRes(meta.glb, npr), {
        ring: false, combatMotion: true, startClip: 'cb_idle'
      })
      installExtraClips(sa.player)
      sa.setNPR(npr, 1.0, 0.45, 0.0, 1.15)
      pool[heroIdx] = new SilverMainHero(heroIdx, sa, profile, hp)
    })().finally(() => pending.delete(heroIdx))
    pending.set(heroIdx, load)
    return load
  }))
  return true
}

async function loadGlbRes(url, sharedNPR) {
  const { loadStaticGlb } = await import('./glb-static.js')
  return loadStaticGlb(url, { metalness: 0.05, roughness: 0.88, npr: true, nprShared: sharedNPR, outline: true })
}

export function beginSilverHeroSession() {
  for (const inst of pool) {
    if (!inst) continue
    inst.inUse = false
    inst.sa.trail?.clear()
    inst.sa.outer.visible = false
    if (inst.bottle) inst.bottle.visible = false
  }
}

export function createSilverGameHero(heroIdx, scene, floor = null) {
  const idx = Math.max(0, Math.min(4, Number(heroIdx) || 0))
  let inst = pool[idx]
  if (!inst) inst = pool.find(Boolean)
  inst.inUse = true
  inst.resetState()
  if (inst.sa.motion) inst.sa.motion.floor = floor
  installExtraClips(inst.sa.player)
  inst.attachScene(scene)
  inst.sa.player.paused = false
  inst.sa.player.play('cb_idle', 0)
  inst.sa.outer.visible = true
  return inst
}

class SilverMainHero {
  constructor(heroIndex, sa, profile, heroProfile) {
    this.heroIndex = heroIndex
    this.sa = sa
    this.root = sa.outer
    this.root.name = 'SilverPlayable_' + heroIndex
    this.profile = profile
    this.heroProfile = heroProfile
    this.inUse = false
    this.scene = null
    this._trailScene = null
    this.sa.setWeaponVisible(true)

    const wg = sa.weaponInfo.group
    if (wg) {
      const anchor = new T.G()
      anchor.name = 'BladeTrailAnchor'
      wg.add(anchor)
      anchor.userData.tip = new T.V(0, sa.weaponInfo.tipY, 0)
      this.blades = [{ sword: anchor, a: -1 }]
    } else {
      this.blades = []
    }
    this.contacts = []
    this.cloth = null
    this.wisps = null
    this.expression = null

    // Glowing potion flask held in right hand (visible only during drink window)
    this.bottle = null
    this._bottleMat = null
    // Flask goes in LEFT hand: native UAL2 Consume raises left hand to lips while right hand keeps weapon low
    const hand = sa.boneByName.Hand_L
    if (hand) {
      sa.outer.updateMatrixWorld(true)
      const bg = new T.G()
      const glass = new T.M({
        color: 0x7ce8ff, emissive: 0x35b6ff, emissiveIntensity: 1.25,
        roughness: 0.18, metalness: 0.08, transparent: true, opacity: 0.92
      })
      const rim = new T.M({ color: 0xe2c17c, roughness: 0.35, metalness: 0.7 })
      const body = new T.c(new T.ab(0.026, 12, 10), glass)
      body.scale.set(1, 1.2, 1)
      bg.add(body)
      const neck = new T.c(new T.k(0.008, 0.012, 0.035, 8), glass)
      neck.position.y = 0.034
      bg.add(neck)
      const lip = new T.c(new T.k(0.011, 0.011, 0.006, 8), rim)
      lip.position.y = 0.052
      bg.add(lip)
      bg.position.set(0, 0.03, 0.045)
      bg.rotation.set(0.5, 0, 0)
      const s = hand.getWorldScale(new T.V()).x || 1
      bg.scale.setScalar(1 / Math.max(1e-4, s))
      bg.visible = false
      hand.add(bg)
      this.bottle = bg
      this._bottleMat = glass
      this._qTmp = new (hand.quaternion.constructor)()
      this._eTmp = new (hand.rotation.constructor)()
      // Capture right-hand weapon grip quats from startClip so flask sits inside curled fingers
      this._rGrip = new Map()
      sa.boneByName.Hand_L.traverse(o => {
        if (o !== hand && /^(Thumb|Index|Middle|Ring|Pinky)\d+_L$/.test(o.name)) this._rGrip.set(o.name, o.quaternion.clone())
      })
    }
    this.resetState()
  }

  resetState() {
    this.sa.motion?.reset()
    this._prevDown = false
    this._standUpAge = -1
    this._idleTime = 0.35
    this._locoPhase = 0
    this._locoCycleRate = 0
    this._glowBoost = 0
    this._landAge = -1
    this._lastRootY = null
    this._groundY = null
    this._vySmooth = 0
    this._airDropTime = 0
    if (this.bottle) this.bottle.visible = false
    this.lastActionInfo = { state: 'idle', kind: 'idle', clip: 'cb_idle', clipTime: 0, fadeDur: 0, trailActive: false }
  }

  attachScene(scene) {
    if (!scene) return
    this.scene = scene
    if (this.sa.weaponInfo.group && this._trailScene !== scene) {
      this.sa.initTrail(scene, this.heroProfile.color)
      this._trailScene = scene
    }
  }

  _findBoneByName(name) {
    return this.sa.player.bones.find(b => b.name === name)
  }

  _addLocalRot(bone, x, y, z) {
    if (!bone || (!x && !y && !z)) return
    this._qTmp.setFromEuler(this._eTmp.set(x, y, z))
    bone.quaternion.multiply(this._qTmp)
  }

  // Rotate bone by angle about an axis expressed in character-root local space (works for any bind quat)
  _addCharAxisRot(bone, axX, axY, axZ, rad) {
    if (!bone || Math.abs(rad) < 1e-5) return
    const V = bone.position.constructor, Q = bone.quaternion.constructor
    if (!this._qCharP) { this._qCharP = new Q(); this._qCharInv = new Q(); this._qCharOuter = new Q(); this._vCharAxis = new V() }
    this.sa.outer.getWorldQuaternion(this._qCharOuter)
    bone.parent.getWorldQuaternion(this._qCharP)
    this._qCharInv.copy(this._qCharP).invert()
    this._vCharAxis.set(axX, axY, axZ).normalize().applyQuaternion(this._qCharOuter).applyQuaternion(this._qCharInv).normalize()
    this._qTmp.setFromAxisAngle(this._vCharAxis, rad)
    bone.quaternion.premultiply(this._qTmp)
  }

  // Closed-form CCD single-bone aim: rotate bone in parent space to bring effectorWorld toward targetWorld
  _ccdAimBone(bone, effectorW, targetW, weight) {
    if (!bone || weight <= 1e-4) return
    const Q = bone.quaternion.constructor
    if (!this._ccdTmp) {
      const V = bone.position.constructor
      this._ccdTmp = { P: new V(), v1: new V(), v2: new V(), qw: new Q(), p: new Q(), pi: new Q(), qParent: new Q(), qOut: new Q(), ql: new Q() }
    }
    const t = this._ccdTmp
    bone.getWorldPosition(t.P)
    t.v1.copy(effectorW).sub(t.P)
    t.v2.copy(targetW).sub(t.P)
    if (t.v1.lengthSq() < 1e-8 || t.v2.lengthSq() < 1e-8) return
    t.v1.normalize(); t.v2.normalize()
    t.qw.setFromUnitVectors(t.v1, t.v2)
    t.qOut.identity().slerp(t.qw, Math.max(0, Math.min(1, weight)))
    // Convert world-frame rotation delta into parent-local premultiplied rotation
    bone.parent.getWorldQuaternion(t.p)
    t.pi.copy(t.p).invert()
    // q_local_delta = inv(parentQ) * q_world_delta * parentQ
    t.ql.copy(t.pi).multiply(t.qOut).multiply(t.p).normalize()
    bone.quaternion.premultiply(t.ql).normalize()
    bone.updateMatrixWorld(true)
    this.sa.outer.updateMatrixWorld(true)
  }

  _applyHealOverlay(phase) {
    const b = this.sa.boneByName
    const { raise, drink } = healEnvelopes(phase)
    const V = b.Head.position.constructor
    if (!this._healV) this._healV = { up: new V(), fwd: new V(), head: new V(), mouth: new V(), eff: new V(), oq: new b.Head.quaternion.constructor() }
    const hv = this._healV

    // Consume native clip already performs a drinking motion: apply gentle head tilt + light CCD only so
    // the authored arm arc dominates while the glowing bottle opening meets the lips.
    this._addCharAxisRot(b.Head, 1, 0, 0, -0.14 * drink)
    this.sa.outer.getWorldQuaternion(hv.oq)
    hv.up.set(0, 1, 0).applyQuaternion(hv.oq)
    hv.fwd.set(0, 0, 1).applyQuaternion(hv.oq)
    b.Head.getWorldPosition(hv.head)
    hv.mouth.copy(hv.head).addScaledVector(hv.up, 0.075).addScaledVector(hv.fwd, 0.075)
    this.sa.outer.updateMatrixWorld(true)

    if (this.bottle) this.bottle.visible = phase > 0.1 && phase < 0.9
    const lipTarget = this.bottle || b.Hand_L
    const lipLocalY = this.bottle ? 0.054 : 0
    if (this._rGrip) {
      const wG = Math.min(1, raise * 1.2)
      for (const [nm, q] of this._rGrip) { const fb = b[nm] || this._findBoneByName(nm); if (fb) fb.quaternion.slerp(q, wG) }
    }
    this.sa.outer.updateMatrixWorld(true)
    for (let pass = 0; pass < 4; pass++) {
      this.sa.outer.updateMatrixWorld(true)
      lipTarget.localToWorld(hv.eff.set(0, lipLocalY, 0))
      this._ccdAimBone(b.UpperArm_L, hv.eff, hv.mouth, 0.85 * raise)
      lipTarget.localToWorld(hv.eff.set(0, lipLocalY, 0))
      this._ccdAimBone(b.LowerArm_L, hv.eff, hv.mouth, 0.95 * raise)
      if (raise < 0.01) break
    }

    if (this.bottle) {
      lipTarget.localToWorld(hv.eff.set(0, lipLocalY, 0))
      this._bottleMouthDist = hv.eff.distanceTo(hv.mouth)
      const tickPulse = Math.exp(-Math.pow((phase - 0.55) / 0.07, 2))
      this._bottleMat.emissiveIntensity = 1.1 + 2.2 * tickPulse
      this.sa.outer.updateMatrixWorld(true)
    }
  }

  animate(dt, time, s = {}, camPos = null, players = null) {
    const safeDt = Math.max(0, Math.min(0.1, Number(dt) || 0))
    const st = s.state || 'idle'
    const player = this.sa.player
    this.sa.lockTimer = 0
    this.sa.lockClip = null

    // Automatic terrain-drop landing cushion in locomotion (bridge/cliff drops tracked from root Y velocity)
    const isLocoState = st === 'idle' || st === 'run' || st === 'sprint'
    const rootY = this.root.position.y
    const ground = this.sa.motion?.floor?.(this.root.position.x, this.root.position.z) ?? 0
    // Following a continuous slope is not a fall. A checkpoint warp must not
    // prime the landing clip for the first stride after it.
    if (this._lastRootY !== null && Math.abs(rootY - this._lastRootY) > Math.max(.68, 11*safeDt)) {
      this._landAge = -1
      this._airDropTime = this._vySmooth = 0
    } else if (this._lastRootY !== null && safeDt > 1e-4 && isLocoState) {
      const travel = ground - (this._groundY ?? ground)
      const vy = (rootY - this._lastRootY - (Math.abs(travel) < .25 ? travel : 0)) / safeDt
      this._vySmooth += (vy - this._vySmooth) * (1 - Math.exp(-14 * safeDt))
      if (this._vySmooth < -1.9) this._airDropTime += safeDt
      else if (this._airDropTime > 0) {
        if (this._airDropTime >= 0.07 && this._vySmooth > -1.0) this._landAge = 0
        if (this._vySmooth > -0.4) this._airDropTime = 0
      }
    } else { this._vySmooth = 0; this._airDropTime = 0 }
    this._lastRootY = rootY
    this._groundY = ground

    // Revive detection -> dedicated st_standUp transition (cancelable by any non-idle intent)
    if (s.down || st === 'dead') {
      this._prevDown = true
      this._standUpAge = -1
    } else if (this._prevDown) {
      this._prevDown = false
      if (st === 'idle' && player.has('ual_getup')) this._standUpAge = 0
    }

    let plan = null
    if (this._standUpAge >= 0) {
      if (st !== 'idle') this._standUpAge = -1
      else {
        this._standUpAge += safeDt
        if (this._standUpAge >= STANDUP_DURATION) this._standUpAge = -1
        else {
          const u = this._standUpAge / STANDUP_DURATION
          plan = { kind: 'phase', clip: 'ual_getup', clipPhase: u, fade: 0.16, trailActive: false, standUp: true }
        }
      }
    }

    if (!plan) {
      plan = phasePlanFor(s, this.heroIndex, false)
      if (!plan) {
        const lp = locomotionPlan(s)
        plan = { ...lp, fade: lp.crossfade, trailActive: false }
      }
    }

    // Terrain-drop landing absorb overlay (cancellable immediately by any combat intent)
    if (this._landAge >= 0) {
      if (plan.kind !== 'loco' && plan.kind !== 'idle') this._landAge = -1
      else {
        this._landAge += safeDt
        if (this._landAge >= AUTO_LAND_DURATION) this._landAge = -1
        else {
          const lp = this._landAge / AUTO_LAND_DURATION
          plan = { kind: 'phase', clip: 'ual_land', clipPhase: lp, fade: 0.12, trailActive: false, landOverlay: true, land: true, landU: lp }
        }
      }
    }

    const travel = plan.kind === 'loco' && player.isStep(plan.clip)
    const clipObj = player.clips[plan.clip]
    const dur = clipObj?.duration || 1
    if (!clipObj) return
    if (player.current !== clipObj || player.loopStrafe !== travel) {
      if (player.loopStrafe) this._locoPhase = player.travelPhase(this._locoPhase)
      player.play(plan.clip, plan.fade, travel)
      this.sa.trail?.breakChain?.()
    }

    let clipTime = 0
    if (plan.airLoop) {
      this._idleTime = (this._idleTime + safeDt) % dur
      clipTime = this._idleTime
      player.time = clipTime
    } else if (plan.kind === 'phase') {
      clipTime = Math.min(dur * 0.9995, Math.max(0, plan.clipPhase) * dur)
      player.time = clipTime
    } else if (plan.kind === 'idle') {
      this._idleTime = (this._idleTime + safeDt) % dur
      clipTime = this._idleTime
      player.time = clipTime
    } else {
      // Locomotion: smooth signed cycle rate + shared gait phase accumulator across gait clips
      // Crossfade handles pose entry. Do not spend the first 100 ms skating
      // at the stale cycle rate from the last dash or backward step.
      const k = this.lastActionInfo.kind === 'loco' && this._locoCycleRate * plan.cycleRate > 0
        ? 1 - Math.exp(-19 * safeDt) : 1
      this._locoCycleRate += ((plan.cycleRate || 0) - this._locoCycleRate) * k
      this._locoPhase = wrap01(this._locoPhase + safeDt * this._locoCycleRate)
      clipTime = this._locoPhase * dur
      player.time = clipTime
    }

    player.paused = true
    player.speed = 1

    if (plan.trailActive) this.sa.emitTrail(0.06, this.heroProfile.color)
    this.sa.update(safeDt, true)

    // Smooth weapon emissive boost synced to strike windows (no glow pop)
    const targetGlow = plan.glowLock || plan.trailActive ? 1 : 0
    this._glowBoost += (targetGlow - this._glowBoost) * (1 - Math.exp(-16 * safeDt))
    if (this.sa.weaponInfo.glowMat) {
      this.sa.weaponInfo.glowMat.emissiveIntensity = 0.58 + 2.5 * this._glowBoost
    }

    if (plan.healOverlay) this._applyHealOverlay(Math.max(0, Math.min(1, Number(s.phase) || 0)))
    else if (this.bottle && this.bottle.visible) this.bottle.visible = false

    // Directional hit lean / armored shudder (pitch about char +X, roll about char +Z)
    const hl = hitLeanPlan(s)
    if (hl.weight > 0.001) {
      const b = this.sa.boneByName
      this._addCharAxisRot(b.Spine, 1, 0, 0, hl.pitch * 0.36)
      this._addCharAxisRot(b.Spine, 0, 0, 1, hl.rollZ * 0.36)
      this._addCharAxisRot(b.Chest, 1, 0, 0, hl.pitch * 0.64)
      this._addCharAxisRot(b.Chest, 0, 0, 1, hl.rollZ * 0.64)
      this._addCharAxisRot(b.Head, 1, 0, 0, hl.pitch * 0.25)
      this._addCharAxisRot(b.Head, 0, 0, 1, hl.rollZ * 0.25)
    }

    // Airborne weightless chest-open accent at jump hang apex
    if (plan.jumpOverlay === 'air' && plan.hangEnv > 0.01) {
      const b = this.sa.boneByName
      this._addCharAxisRot(b.Chest, 1, 0, 0, -0.08 * plan.hangEnv)
      this._addCharAxisRot(b.Head, 1, 0, 0, -0.1 * plan.hangEnv)
    }

    // Landing torso compression accent (clip supplies knee bend & hip drop)
    if (plan.landOverlay) {
      const lu = clamp01(Number.isFinite(plan.landU) ? plan.landU : (Number(s.phase) || 0))
      const compress = Math.sin(Math.PI * clamp01(lu * 1.25))
      this._addCharAxisRot(this.sa.boneByName.Chest, 1, 0, 0, 0.18 * compress)
      this._addCharAxisRot(this.sa.boneByName.Spine, 1, 0, 0, 0.12 * compress)
    }
    if (hl.weight > 0.001 || plan.jumpOverlay || plan.landOverlay) this.sa.outer.updateMatrixWorld(true)

    if (plan.clip === 'spin' && st === 'skill' && this.sa.weaponInfo.spinner) {
      this.sa.weaponInfo.spinner.rotation.y += safeDt * 16 // gearsaw blade spins up during whirlwind skill
    }

    // Sample after armor recoil and all rig adjustments, on the final blade.
    this.sa.trail?.update(safeDt)
    this.root.visible = true
    this.lastActionInfo = {
      state: st, kind: plan.kind, clip: plan.clip, clipTime: +clipTime.toFixed(4),
      clipDur: +dur.toFixed(4), phase: +(clipTime / dur).toFixed(4),
      fadeDur: player.fadeDur, fadeT: player.fadeT,
      trailActive: !!plan.trailActive, trailEnergy: this.sa.trail ? +this.sa.trail.active.toFixed(3) : 0,
      locoCycleRate: +(this._locoCycleRate || 0).toFixed(3),
      standUp: !!plan.standUp, healOverlay: !!plan.healOverlay, seg: plan.seg ?? -1,
      hitLeanWeight: +hl.weight.toFixed(3), armoredHit: hl.armored,
      bottleMouthDist: +(+this._bottleMouthDist || 0).toFixed(4),
      jumpAir: plan.jumpOverlay === 'air', land: !!(plan.land || plan.landOverlay), vySmooth: +this._vySmooth.toFixed(2)
    }
  }

  getActionState() { return { ...this.lastActionInfo } }

  dispose() {
    this.inUse = false
    if (this.bottle) this.bottle.visible = false
    this.sa.trail?.clear()
    this.root.visible = false
  }
}
