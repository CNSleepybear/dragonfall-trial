// Offline unit tests for pure Silver hero action mapping & contact-phase math.
import assert from 'node:assert/strict'
import {
  CLIP_MARKERS, GAIT_STRIDE, STANDUP_DURATION,
  wrapPi, wrap01, warpPhase, hitPhasesFor, strikeWindowActive,
  dodgePlan, locomotionPlan, phasePlanFor, healEnvelopes,
  markerFor, hitLeanPlan, jumpHangTimeWarp, landClipPhase
} from '../actors/silver-action-math.js'

// 1. Angle & wrap helpers
assert.ok(Math.abs(wrapPi(Math.PI * 3) - Math.PI) < 1e-9)
assert.ok(Math.abs(wrapPi(-Math.PI * 3) + Math.PI) < 1e-9)
assert.equal(wrap01(1.25), 0.25)
assert.ok(Math.abs(wrap01(-0.2) - 0.8) < 1e-12)

// 2. Piecewise warp hits marker exactly and is monotonic with endpoints 0->0, 1->1
for (const [clip, marker] of Object.entries(CLIP_MARKERS)) {
  for (const target of [0.12, 0.34, 0.474, 0.55, 0.64]) {
    assert.ok(Math.abs(warpPhase(0, target, marker) - 0) < 1e-12)
    assert.ok(Math.abs(warpPhase(1, target, marker) - 1) < 1e-12)
    assert.ok(Math.abs(warpPhase(target, target, marker) - marker) < 1e-12, `${clip} marker exact at target`)
    let prev = -1
    for (let i = 0; i <= 200; i++) {
      const v = warpPhase(i / 200, target, marker)
      assert.ok(v >= prev - 1e-12, `${clip} warp monotonic`)
      prev = v
    }
  }
}

// 3. Live sim attack.hits drive exact strike phase for all 5 heroes & combo counts
for (let hero = 0; hero < 5; hero++) {
  for (const combo of [0, 1, 2]) {
    const tempo = [0.92, 1.0, 1.05, 1.0, 0.88][hero]
    const is3 = combo === 2
    const duration = (is3 ? 0.67 : 0.455) * tempo
    const hit0 = (is3 ? 0.24 : 0.155) * tempo
    const s = { state: 'light', hero, combo, duration, age: hit0, phase: hit0 / duration, attack: { hits: [hit0], duration } }
    const plan = phasePlanFor(s, hero)
    assert.equal(plan.clip, `cb_slash${combo + 1}`)
    assert.ok(Math.abs(plan.clipPhase - markerFor(hero, plan.clip)) < 1e-9, `light c${combo} hero ${hero} strike aligned`)
    assert.ok(strikeWindowActive(hit0, plan.hitPhases, duration), 'trail active at hit tick')
    assert.ok(!strikeWindowActive(duration * 0.99, plan.hitPhases, duration), 'trail inactive in late recovery')
  }
}

// Heavy normal, reverse riposte & execution
for (const [attack, clip] of [
  [{ hits: [0.45], duration: 0.95 }, 'cb_heavy'],
  [{ reverse: true, hits: [0.205], duration: 0.64 }, 'cb_thrust'],
  [{ execution: true, hits: [0.326], duration: 0.785 }, 'cb_heavy']
]) {
  const dur = attack.duration
  const s = { state: 'heavy', hero: 2, duration: dur, age: attack.hits[0], phase: attack.hits[0] / dur, attack }
  const plan = phasePlanFor(s, 2)
  assert.equal(plan.clip, clip)
  assert.ok(Math.abs(plan.clipPhase - markerFor(2, clip)) < 1e-9, `${clip} heavy variant strike aligned`)
}

// 4. Hero 0 four-hit skill visits 4 real slash segments aligned to 4 sim hit ticks
{
  const dur = 0.78 * 0.92
  const rawHits = [0.12, 0.24, 0.36, 0.5].map(v => v * 0.92)
  const s = { state: 'skill', hero: 0, duration: dur, attack: { hits: rawHits, duration: dur } }
  const visited = []
  const segs = []
  for (let i = 0; i <= 100; i++) {
    const t = (i / 100) * dur
    s.age = t; s.phase = t / dur
    const p = phasePlanFor(s, 0)
    if (!visited.length || visited[visited.length - 1] !== p.clip) visited.push(p.clip)
    if (segs[segs.length - 1] !== p.seg) segs.push(p.seg)
    // At each exact hit tick, active sub-clip's phase must equal its strike marker
  }
  assert.deepEqual(visited, ['cb_slash1', 'cb_slash2', 'cb_thrust', 'cb_slash3'], `4-skill flurry visits 4 slash clips: ${visited}`)
  assert.deepEqual(segs, [0, 1, 2, 3])
  for (let k = 0; k < 4; k++) {
    s.phase = rawHits[k] / dur; s.age = rawHits[k]
    const p = phasePlanFor(s, 0)
    assert.ok(Math.abs(p.clipPhase - markerFor(0, p.clip)) < 1e-9, `skill0 hit ${k} aligned to marker`)
  }
}

// Other heroes' signature skill clips
assert.equal(phasePlanFor({ state: 'skill', phase: 0.5, duration: 1 }, 1).clip, 'magic')
assert.equal(phasePlanFor({ state: 'skill', phase: 0.5, duration: 1 }, 2).clip, 'cb_heavy')
assert.equal(phasePlanFor({ state: 'skill', phase: 0.5, duration: 1 }, 3).clip, 'magic')
assert.equal(phasePlanFor({ state: 'skill', phase: 0.5, duration: 1 }, 4).clip, 'spin')

// 5. Dodge mapping by relative dodgeYaw vs yaw at non-zero yaw (world-to-local verified)
{
  const yaw = 1.37
  assert.equal(dodgePlan({ yaw, dodgeYaw: yaw + 0.02 }).clip, 'st_jump', 'forward dodge leaps forward')
  assert.equal(dodgePlan({ yaw, dodgeYaw: yaw + Math.PI / 2 }).clip, 'st_sidestep_L', 'left dodge uses left sidestep')
  assert.equal(dodgePlan({ yaw, dodgeYaw: yaw - Math.PI / 2 }).clip, 'st_sidestep_R', 'right dodge uses right sidestep')
  assert.ok(dodgePlan({ yaw, dodgeYaw: yaw + Math.PI }).clip.startsWith('st_backstep'), 'back dodge uses backstep')
  assert.equal(phasePlanFor({ state: 'dodge', yaw, dodgeYaw: yaw, phase: 0.3, duration: 0.4 }, 0).clip, 'ual_slide', 'forward dodge phase plan uses UAL2 low-body slide')
}

// 6. Locomotion direction & stride-matched cadence
{
  assert.equal(locomotionPlan({ state: 'run', moveForward: 0, moveSide: 1 }).clip, 'st_sidestep_L', 'moveSide>0 (left) -> sidestep_L')
  assert.equal(locomotionPlan({ state: 'run', moveForward: 0, moveSide: -1 }).clip, 'st_sidestep_R', 'moveSide<0 (right) -> sidestep_R')
  assert.ok(locomotionPlan({ state: 'run', moveForward: -1, moveSide: 0 }).cycleRate < 0, 'backpedal uses reversed cycle')
  const run = locomotionPlan({ state: 'run', moveForward: 1, moveSide: 0 })
  assert.equal(run.clip, 'st_run')
  assert.ok(Math.abs(run.cycleRate - 4.85 / GAIT_STRIDE.st_run) < 1e-9)
  assert.equal(locomotionPlan({ state: 'sprint', moveForward: 1, moveSide: 0 }).clip, 'st_sprint')
  assert.equal(locomotionPlan({ state: 'run', moveForward: 0.3, moveSide: 0 }).clip, 'st_walk', 'slow analog input walks')
  assert.equal(locomotionPlan({ state: 'idle' }).kind, 'idle')
}

// 7. Parry raise before active window, hurt early impact, heal envelope aligned to .55 tick
{
  const parry = phasePlanFor({ state: 'parry', hero: 0, phase: 0.28 / 0.59, duration: 0.59 }, 0)
  assert.ok(Math.abs(parry.clipPhase - 0.28 / 0.59) < 1e-9, 'parry plays authored linear guard curve')
  const hurt = phasePlanFor({ state: 'hurt', phase: 0.12, duration: 0.305 }, 0)
  assert.ok(Math.abs(hurt.clipPhase - 0.12) < 1e-9, 'hurt plays authored linear recoil curve')
  const e55 = healEnvelopes(0.55)
  const e05 = healEnvelopes(0.05)
  assert.ok(e55.raise > 0.98 && e55.drink > 0.95, `heal fully raised & drinking at sim heal tick: ${JSON.stringify(e55)}`)
  assert.ok(e05.raise === 0, 'bottle starts down at heal start')
  assert.ok(STANDUP_DURATION > 0.5)
  assert.equal(phasePlanFor({ state: 'idle' }, 0), null)
  assert.equal(locomotionPlan({ state: 'idle' }).kind, 'idle')
}


// 8. Directional hit lean: push direction signs produce lean-along-push pitch/roll
{
  const pushForward = hitLeanPlan({ state: 'hurt', yaw: 0.4, knockYaw: 0.4, age: 0.06, reactionAge: 0.06, hitForce: 0.8 })
  assert.ok(pushForward.pitch > 0.1 && Math.abs(pushForward.rollZ) < 1e-6, `push forward leans forward: ${JSON.stringify(pushForward)}`)
  const pushBack = hitLeanPlan({ state: 'hurt', yaw: 0.4, knockYaw: 0.4 + Math.PI, age: 0.06, reactionAge: 0.06, hitForce: 0.8 })
  assert.ok(pushBack.pitch < -0.1, `frontal hit leans back: ${JSON.stringify(pushBack)}`)
  const pushLeft = hitLeanPlan({ state: 'hurt', yaw: 0.4, knockYaw: 0.4 + Math.PI / 2, age: 0.06, reactionAge: 0.06, hitForce: 0.8 })
  const pushRight = hitLeanPlan({ state: 'hurt', yaw: 0.4, knockYaw: 0.4 - Math.PI / 2, age: 0.06, reactionAge: 0.06, hitForce: 0.8 })
  assert.ok(pushLeft.rollZ < -0.1 && pushRight.rollZ > 0.1, 'side pushes lean torso in push direction (left vs right opposite)')
  const arm = hitLeanPlan({ state: 'heavy', yaw: 0, knockYaw: Math.PI / 2, reactionAge: 0.05, phase: 0.3 })
  assert.ok(arm.armored && arm.weight > 0.2 && Math.abs(arm.rollZ) < 0.14, 'armored hit shudder subtle & non-interrupting')

  assert.ok(Math.abs(jumpHangTimeWarp(0)) < 1e-12 && Math.abs(jumpHangTimeWarp(1) - 1) < 1e-12)
  let prevJ = -1
  for (let i = 0; i <= 100; i++) { const v = jumpHangTimeWarp(i / 100); assert.ok(v >= prevJ - 1e-12); prevJ = v }
  const slopeApex = (jumpHangTimeWarp(0.505) - jumpHangTimeWarp(0.495)) / 0.01
  const slopeEdge = (jumpHangTimeWarp(0.055) - jumpHangTimeWarp(0.045)) / 0.01
  assert.ok(slopeApex < slopeEdge * 0.7, `hang-time slows clip around apex (apex slope ${slopeApex.toFixed(2)} vs launch ${slopeEdge.toFixed(2)})`)
  const jp = phasePlanFor({ state: 'jump', phase: 0.5, duration: 0.68 }, 0)
  assert.equal(jp.clip, 'ual_jump_start')
  assert.equal(jp.jumpOverlay, 'air')
  const ap = phasePlanFor({ state: 'air', phase: 0.5, duration: 1 }, 0)
  assert.equal(ap.clip, 'ual_jump_air')
  assert.equal(ap.airLoop, true)
  const lp = phasePlanFor({ state: 'land', phase: 0.6, duration: 0.24 }, 0)
  assert.equal(lp.clip, 'ual_land')
  assert.equal(phasePlanFor({}, 0, true).clip, 'ual_getup')
  assert.equal(phasePlanFor({ state: 'heal', phase: 0.5 }, 0).clip, 'ual_consume')
}
console.log('Directional hit lean & jump hang/land pure checks passed.')

console.log('All Silver action math & phase-alignment offline checks passed.')
