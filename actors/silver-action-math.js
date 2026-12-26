// Pure action-mapping & contact-phase retiming math for Silver playable heroes.
// No Three.js dependency — unit-testable offline in Node.
import { timeCuts } from './combat-flow.js'
import { GIRL_ATTACK_MARKERS } from './silver-clip-markers.js'
//
// Coordinate conventions verified against sim (l-jxrf) & rig baker (inject_battle_clips.py):
//   Character local space: +Z forward, -X right, +X left.
//   Sim yaw theta faces world (sin(theta), cos(theta)) in (x, z).
//   s.dodgeYaw is world displacement direction; rel = wrapPi(dodgeYaw - yaw) > 0 => moving toward local +X (LEFT).

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
export const clamp01 = v => clamp(Number(v) || 0, 0, 1)
export const wrap01 = v => ((v % 1) + 1) % 1
export const wrapPi = a => {
  let r = (Number(a) || 0) % (Math.PI * 2)
  if (r > Math.PI) r -= Math.PI * 2
  if (r < -Math.PI) r += Math.PI * 2
  return r
}
export const smooth01 = t => { t = clamp01(t); return t * t * (3 - 2 * t) }

// Strike anchor phases: attack clips use empirically measured PEAK BLADE-TIP LINEAR SPEED phase
// (measured at 400 samples/clip on both rapier and greatsword rigs), not aim-key end-of-swing poses.
// Guard/hit/magic are pose-timing markers used by their custom envelopes.
export const CLIP_MARKERS = {
  cb_slash1: 0.265, cb_slash2: 0.258, cb_slash3: 0.315,
  cb_heavy: 0.393, cb_thrust: 0.30,
  cb_guard: 0.28, cb_hit: 0.30, magic: 0.17 // measured peak staff raise (Hand_R height 1.46m) on staff rigs
}

export const LIGHT_CLIPS = ['cb_slash1', 'cb_slash2', 'cb_slash3']
export const SKILL0_FLURRY_CLIPS = ['cb_slash1', 'cb_slash2', 'cb_thrust', 'cb_slash3']

// Gameplay rigs are scaled to 1.72 m. Calibrate against the stance foot
// (not full leg extension) on the five skinned rigs, in metres per cycle.
export const GAIT_STRIDE = { st_walk: 1.20, st_run: 2.66, st_sprint: 3.32 }
export const stepBlend = speed => smooth01((speed - 1.65) / 1.7)
export const stepRate = speed => clamp(speed / (GAIT_STRIDE.st_walk +
  (GAIT_STRIDE.st_run - GAIT_STRIDE.st_walk) * stepBlend(speed)), 0, 2.4)
export const STANDUP_DURATION = 1.15
export const AUTO_LAND_DURATION = 0.42
export const HERO_GIRL_ID = [1, 2, 3, 5, 4]
export const JUMP_AIR_DURATION = 0.68
export const JUMP_LAND_DURATION = 0.32
export const JUMP_TOTAL_DURATION = JUMP_AIR_DURATION + JUMP_LAND_DURATION

// Per-character measured blade/staff-tip velocity peak phase (from packed GLB)
export function markerFor(heroIndex, clipName) {
  const gid = HERO_GIRL_ID[heroIndex] || 1
  return GIRL_ATTACK_MARKERS[gid]?.[clipName] ?? CLIP_MARKERS[clipName] ?? 0.3
}

// Monotonic phase warp with slower progression near mid-air apex (u=0.5)
export function jumpHangTimeWarp(u) {
  const x = clamp01(u)
  return x + (0.42 * Math.sin(2 * Math.PI * x)) / (2 * Math.PI)
}

export function landClipPhase(p) {
  const u = clamp01(p)
  if (u <= 0.6) return 0.06 + 0.58 * smooth01(u / 0.6)
  return 0.64 - 0.14 * smooth01((u - 0.6) / 0.4)
}

// Directional hit lean in character-local axes (pitch about +X, rollZ about +Z)
export function hitLeanPlan(s = {}) {
  const yaw = Number.isFinite(s.yaw) ? s.yaw : 0
  const ky = Number.isFinite(s.knockYaw) ? s.knockYaw : yaw + Math.PI
  const rel = wrapPi(ky - yaw)
  let pushFwd = Math.cos(rel), pushLeft = Math.sin(rel)
  if (!Number.isFinite(s.knockYaw) && Number(s.hitSide)) pushLeft = -(Number(s.hitSide) > 0 ? 0.85 : -0.85)
  const st = s.state || 'idle'
  if (st === 'hurt') {
    const age = Number.isFinite(s.reactionAge) ? s.reactionAge : (Number.isFinite(s.age) ? s.age : (s.phase || 0) * (s.duration || 0.3))
    const env = smooth01(age / 0.04) * (1 - smooth01((age - 0.05) / 0.25))
    const force = clamp(0.7 + 0.45 * (Number(s.hitForce) || 0.5), 0.6, 1.5)
    return { pitch: pushFwd * 0.38 * force * env, rollZ: -pushLeft * 0.42 * force * env, weight: env, armored: false }
  }
  if ((st === 'light' || st === 'heavy' || st === 'skill') && Number.isFinite(s.reactionAge) && s.reactionAge >= 0 && s.reactionAge < 0.32) {
    const ra = s.reactionAge
    const env = smooth01(ra / 0.022) * Math.exp(-ra * 9)
    return { pitch: pushFwd * 0.15 * env, rollZ: -pushLeft * 0.17 * env, weight: env, armored: true }
  }
  return { pitch: 0, rollZ: 0, weight: 0, armored: false }
}

// Piecewise-linear phase warp: phase === hitPhase maps exactly to clipMarker.
// Windup/recovery segments stretch or compress smoothly without discontinuities (C0 continuous).
export function warpPhase(phase, hitPhase, clipMarker) {
  const p = clamp01(phase)
  const t = clamp(hitPhase, 0.02, 0.98)
  const m = clamp(clipMarker, 0.02, 0.98)
  if (p <= t) return m * (p / t)
  return m + (1 - m) * ((p - t) / (1 - t))
}

export function fallbackHitPhases(state, combo = 0, heroIndex = 0, attack = null) {
  if (state === 'light') {
    const c = clamp(Math.round(combo || 0), 0, 2)
    return [c === 2 ? 0.24 / 0.67 : 0.155 / 0.455]
  }
  if (state === 'heavy') {
    if (attack?.fold) return [.238 / .65]
    if (attack?.reverse) return [0.205 / 0.64]
    if (attack?.execution) return [0.326 / 0.785]
    return [0.45 / 0.95]
  }
  if (state === 'skill') {
    if (heroIndex === 0) return timeCuts.hits.map(t => t / timeCuts.duration)
    if (heroIndex === 4) return [0.12, 0.24, 0.36, 0.5].map(t => t / 0.78)
    if (heroIndex === 1) return [0.37 / 0.83]
    if (heroIndex === 2) return [0.55 / 1.0]
    return [0.26 / 0.71] // hero 3
  }
  return [0.3]
}

export function hitPhasesFor(s = {}, heroIndex = s.hero ?? 0) {
  const dur = Number(s.duration) > 0 ? Number(s.duration) : (s.attack?.duration || 1)
  const hits = s.attack && Array.isArray(s.attack.hits) && s.attack.hits.length ? s.attack.hits : null
  if (hits) return hits.map(t => clamp(Number(t) / dur, 0.03, 0.97))
  return fallbackHitPhases(s.state, s.combo, heroIndex, s.attack)
}

export function strikeWindowActive(age, hitPhases, duration, pre = 0.055, post = 0.115) {
  if (!Number.isFinite(age) || !hitPhases?.length) return false
  const dur = Number(duration) > 0 ? Number(duration) : 1
  for (let i = 0; i < hitPhases.length; i++) {
    const ht = hitPhases[i] * dur
    if (age >= ht - pre && age <= ht + post) return true
  }
  return false
}

// Map dodge direction from actual displacement vector vs character facing (never use moveSide).
export function dodgePlan(s = {}) {
  const yaw = Number.isFinite(s.yaw) ? s.yaw : 0
  const dy = Number.isFinite(s.dodgeYaw) ? s.dodgeYaw : yaw
  const rel = wrapPi(dy - yaw) // + => local left (+X)
  if (Math.abs(rel) >= 2.3) {
    const clip = rel >= 0 ? 'st_backstep_L' : 'st_backstep_R'
    return { clip, rel, segment: [0.03, 0.96], crossfade: 0.1 }
  }
  if (rel > 0.62) return { clip: 'st_sidestep_L', rel, segment: [0.04, 0.94], crossfade: 0.1 }
  if (rel < -0.62) return { clip: 'st_sidestep_R', rel, segment: [0.04, 0.94], crossfade: 0.1 }
  // Forward dash: airborne flight segment of st_jump [0.17 launch -> 0.475 apex -> 0.80 landing absorb]
  return { clip: 'st_jump', rel, segment: [0.17, 0.80], crossfade: 0.09 }
}

// Directional locomotion using lock-on-aware moveForward/moveSide.
// ms > 0 is movement toward character's local left (+X).
export function locomotionPlan(s = {}) {
  const st = s.state || 'idle'
  const mf = Number.isFinite(s.moveForward) ? s.moveForward : (st === 'idle' ? 0 : 1)
  const ms = Number.isFinite(s.moveSide) ? s.moveSide : 0
  const n = Math.hypot(mf, ms)
  if (st === 'idle' || n < 0.07) {
    return { kind: 'idle', clip: 'cb_idle', cycleRate: 0, crossfade: 0.2, groundSpeed: 0 }
  }
  const mag = clamp01(n)
  const groundSpeed = s.groundSpeed > 0 ? s.groundSpeed : mag * (st === 'sprint' ? 7.7 : 4.85)

  // Backward-dominant: reverse run/walk cycle (negative cycleRate) so feet step backward instead of moonwalking forward
  if (mf < -0.35 && mf * mf >= ms * ms * 0.85) {
    const clip = groundSpeed < 2.4 ? 'st_walk' : 'st_run'
    return { kind: 'loco', clip, cycleRate: -Math.min(2.4, groundSpeed / GAIT_STRIDE[clip]), crossfade: 0.16, groundSpeed }
  }

  // Strafe-dominant (sidestep clips loop via manual normalized phase accumulator in adapter)
  if (Math.abs(ms) > Math.abs(mf) * 1.08 && Math.abs(ms) > 0.2) {
    const clip = ms > 0 ? 'st_sidestep_L' : 'st_sidestep_R'
    const rate = stepRate(groundSpeed)
    return { kind: 'loco', clip, cycleRate: rate, crossfade: 0.16, groundSpeed }
  }

  // Forward-dominant: stride-length matched cycle frequency (feet do not slide at 4.85 / 7.7 m/s)
  const clip = groundSpeed < 2.35 ? 'st_walk' : (groundSpeed < 5.5 ? 'st_run' : 'st_sprint')
  const rate = clamp(groundSpeed / GAIT_STRIDE[clip], 0.6, 2.4)
  return { kind: 'loco', clip, cycleRate: rate, crossfade: 0.16, groundSpeed }
}

// Full non-locomotion phase plan (attacks, dodge, parry, hurt, skill, heal, down).
// Returns { kind, clip, clipPhase, fade, trailActive, hitPhases, seg, healOverlay, spinBoost }
export function phasePlanFor(s = {}, heroIndex = 0, standUp = false) {
  const st = s.state || 'idle'
  const phase = clamp01(s.phase)
  const dur = Number(s.duration) > 0 ? Number(s.duration) : 1
  const age = Number.isFinite(s.age) ? Number(s.age) : phase * dur

  if (standUp) {
    return { kind: 'phase', clip: 'ual_getup', clipPhase: clamp01(phase), fade: 0.16, trailActive: false, hitPhases: [], standUp: true }
  }
  if (s.down || st === 'dead') {
    return { kind: 'phase', clip: 'cb_down', clipPhase: phase, fade: 0.16, trailActive: false, hitPhases: [] }
  }
  if (st === 'light') {
    const combo = clamp(Math.round(s.combo || 0), 0, 2)
    const clip = LIGHT_CLIPS[combo]
    const hitPhases = hitPhasesFor(s, heroIndex)
    return {
      kind: 'phase', clip, clipPhase: warpPhase(phase, hitPhases[0], markerFor(heroIndex, clip)),
      fade: 0.075, trailActive: strikeWindowActive(age, hitPhases, dur, 0.05, 0.11),
      hitPhases, combo, glowLock: strikeWindowActive(age, hitPhases, dur, 0.06, 0.14)
    }
  }
  if (st === 'heavy') {
    const clip = (s.attack?.reverse || s.attack?.fold) ? 'cb_thrust' : 'cb_heavy'
    const hitPhases = hitPhasesFor(s, heroIndex)
    return {
      kind: 'phase', clip, clipPhase: warpPhase(phase, hitPhases[0], markerFor(heroIndex, clip)),
      fade: 0.09, trailActive: strikeWindowActive(age, hitPhases, dur, 0.06, 0.14),
      hitPhases, glowLock: strikeWindowActive(age, hitPhases, dur, 0.07, 0.18)
    }
  }
  if (st === 'skill') {
    const hitPhases = hitPhasesFor(s, heroIndex)
    if (heroIndex === 0) {
      // Viola 时隙斩: 4 rapid real sword slashes, each strike frame aligned to one sim hit tick
      const n = Math.max(1, hitPhases.length)
      const bounds = [0]
      for (let i = 0; i < n - 1; i++) bounds.push((hitPhases[i] + hitPhases[i + 1]) * 0.5)
      bounds.push(1)
      let seg = n - 1
      for (let i = 0; i < n; i++) { if (phase < bounds[i + 1] || i === n - 1) { seg = i; break } }
      const a = bounds[seg], b = Math.max(a + 0.02, bounds[seg + 1])
      const u = clamp01((phase - a) / (b - a))
      const tLocal = clamp((hitPhases[seg] - a) / (b - a), 0.08, 0.86)
      const clip = SKILL0_FLURRY_CLIPS[seg % SKILL0_FLURRY_CLIPS.length]
      const clipPhase = warpPhase(u, tLocal, markerFor(heroIndex, clip))
      return {
        kind: 'phase', clip, clipPhase, fade: 0.04,
        trailActive: strikeWindowActive(age, hitPhases, dur, 0.04, 0.085),
        hitPhases, seg, glowLock: strikeWindowActive(age, hitPhases, dur, 0.05, 0.11)
      }
    }
    const clip = heroIndex === 2 ? 'cb_heavy' : (heroIndex === 4 ? 'spin' : 'magic')
    const clipPhase = clip === 'spin' ? phase : warpPhase(phase, hitPhases[0], clip === 'magic' ? CLIP_MARKERS.magic : markerFor(heroIndex, clip))
    return {
      kind: 'phase', clip, clipPhase, fade: 0.09,
      trailActive: strikeWindowActive(age, hitPhases, dur, 0.045, 0.12),
      hitPhases, glowLock: strikeWindowActive(age, hitPhases, dur, 0.05, 0.16)
    }
  }
  if (st === 'dodge') {
    const dp = dodgePlan(s)
    if (dp.clip === 'st_jump') {
      // Forward dash: dedicated UAL2 low-body ground slide instead of a vertical hop
      return { kind: 'phase', clip: 'ual_slide', clipPhase: phase, fade: 0.09, trailActive: false, hitPhases: [], dodgeRel: dp.rel }
    }
    const [a, b] = dp.segment
    return { kind: 'phase', clip: dp.clip, clipPhase: a + (b - a) * phase, fade: dp.crossfade, trailActive: false, hitPhases: [], dodgeRel: dp.rel }
  }
  if (st === 'jump') {
    return { kind: 'phase', clip: 'ual_jump_start', clipPhase: phase, fade: 0.1, trailActive: false, hitPhases: [], jumpOverlay: 'air', hangEnv: Math.exp(-Math.pow((phase - 0.7) / 0.25, 2)) * 0.6 }
  }
  if (st === 'air') {
    return { kind: 'phase', clip: 'ual_jump_air', clipPhase: wrap01(phase), fade: 0.16, trailActive: false, hitPhases: [], jumpOverlay: 'air', airLoop: true, hangEnv: 0.4 }
  }
  if (st === 'land') {
    return { kind: 'phase', clip: 'ual_land', clipPhase: phase, fade: 0.1, trailActive: false, hitPhases: [], landOverlay: true }
  }
  if (st === 'parry') {
    // Authentic UAL2 Sword_Block segment has its own authored raise -> hold -> recover curve
    return { kind: 'phase', clip: 'cb_guard', clipPhase: phase, fade: 0.075, trailActive: !!s.counter && phase < 0.45, hitPhases: [] }
  }
  if (st === 'hurt') {
    // Authentic UAL2 Hit_Knockback impact segment played linearly (crossfade handles entry)
    return { kind: 'phase', clip: 'cb_hit', clipPhase: phase, fade: 0.065, trailActive: false, hitPhases: [0.1] }
  }
  if (st === 'stun') {
    return { kind: 'phase', clip: 'ual_stagger', clipPhase: phase, fade: 0.15, trailActive: false, hitPhases: [] }
  }
  if (st === 'heal') {
    // Authentic UAL2 Consume full-body drinking clip; CCD bottle gently seats flask opening on lips
    return { kind: 'phase', clip: 'ual_consume', clipPhase: phase, fade: 0.15, trailActive: false, hitPhases: [], healOverlay: true, consumeClip: true }
  }
  return null
}

// Potion raise/drink envelopes (return values in [0,1])
export function healEnvelopes(phase) {
  const u = clamp01(phase)
  const raise = smooth01((u - 0.06) / 0.24) * (1 - smooth01((u - 0.66) / 0.28))
  const drink = smooth01((u - 0.26) / 0.18) * (1 - smooth01((u - 0.58) / 0.2))
  return { raise, drink }
}
