// All attack geometry uses +Z forward. One timeline drives poses, previews, AI & hit tests.
import { clampAngle } from './roster.js'

export const smooth = x => { x = Math.max(0, Math.min(1, x)); return x*x*(3-2*x) }
export const GOLD_WINDOW = 0.3
export const LOCK_PHASE = 0.64

function pattern(spec, lanes) {
  const radius = spec.radius ?? spec.range
  return Object.freeze({ ...spec, radius,
    lanes: lanes.map(([off, arc, time = 0]) => ({off, arc, time, radius})),
    duration: lanes.at(-1)[2] ? lanes.at(-1)[2] + 0.30 : 0.30 })
}

export const MOVES = {
  shade: [
    pattern({ name: '影爪斜斩', windup: 0.92, range: 2.9, dmg: 20, recover: 0.85, trigger: 2.3 }, [[0, 2]]),
  ],
  knight: [
    pattern({ name: '银刃重劈', windup: 1.12, range: 3.5, dmg: 28, recover: 1.05, trigger: 2.9 }, [[0, 2.2]]),
    pattern({ name: '誓约突刺', windup: 1.28, range: 6.6, dmg: 32, dash: 2.55, recover: 1.25, trigger: 5.4, line: true }, [[0, 0.46]]),
  ],
  boss: [
    pattern({ name: '四方断风', windup: 1.45, radius: 7.0, recover: 1.35, trigger: 7.2, dmg: 42 },
      [[0, 1.04], [Math.PI, 1.04], [Math.PI/2, 0.9], [-Math.PI/2, 0.9]]),
    pattern({ name: '银棘三叉突', windup: 1.22, range: 7.6, dmg: 25, recover: 1.2, trigger: 6.2, line: true },
      [[0, 0.5], [-0.64, 0.5, 0.42], [0.64, 0.5, 0.84]]),
    pattern({ name: '坠星重踏', windup: 1.38, circle: true, radius: 5.4, dmg: 46, recover: 1.35, trigger: 4.4 },
      [[0, Math.PI*2]]),
  ]
}

// Below half health the safe diagonal of the first cross becomes the second strike.
// The two patterns never overlap visually. Parrying either wave cancels the attack.
const cross = MOVES.boss[0]
const cardinal = cross.lanes.map(l => [l.off, l.arc])
export const ECLIPSE = pattern({ ...cross, name: '断风回响', echo: true, recover: 1.6, dmg: 36 },
  [...cardinal, ...cardinal.map(([angle]) => [angle + Math.PI / 4, 0.86, 0.92])])

export function visibleLane(e, lane) {
  return !e.move.echo || lane.time === e.move.lanes[e.nextLane]?.time
}

export function insideLane(e, u, lane) {
  const dx = u.x - e.x, dz = u.z - e.z
  return dx*dx + dz*dz <= lane.radius ** 2 + 1e-6 &&
    Math.abs(clampAngle(Math.atan2(dx, dz) - e.yaw - lane.off)) <= lane.arc / 2 + 1e-6
}

export function untilHit(e, lane) {
  if (e.state === 'windup') {
    const remaining = Math.max(0, e.windupDur - e.age)
    // A slow may expire during the tell. Gold always means real time left to impact.
    return remaining + Math.min(e.slowT || 0, remaining / 0.42) * 0.58 + lane.time
  }
  return lane.time - e.age
}

export function nextThreat(enemies, u) {
  let best
  for (const e of enemies) {
    if (e.state !== 'windup' && e.state !== 'strike') continue
    for (let i = e.nextLane; i < e.move.lanes.length; i++) {
      const lane = e.move.lanes[i]
      if (!visibleLane(e,lane)) continue
      const remaining = untilHit(e, lane)
      if ((!best || remaining < best.remaining) && insideLane(e, u, lane)) best = {e, lane, remaining}
    }
  }
  return best
}

// Attack step is integrated from an absolute curve so a 30 Hz capture travels as far as a 120 Hz one.
export function lungeDelta(a, prev, now) {
  const contact = a.hits[0]
  const curve = t => smooth((t / contact - 0.16) / 1.08)
  return a.step * (curve(now) - curve(prev))
}

// The weapon is already extended on contact. Every follow-up uses the same release curve.
// Return to the resting pose before entering recovery; compensate head turn under the helmet.
export function knightPose(e) {
  const mv = e.move
  const windup = e.state === 'windup'
  const t = windup ? e.age - e.windupDur : e.age
  const prep = windup ? smooth(e.age / (0.65 * e.windupDur)) : 1
  let release = 0, aim = 0
  const end = mv.lanes.at(-1).time
  const exit = 1 - smooth((t - end - 0.06) / 0.24)
  for (const lane of mv.lanes) {
    const d = t - lane.time
    release = Math.max(release, smooth((d + 0.135) / 0.146) * (1 - smooth((d - 0.042) / 0.18)))
    if (lane.time && mv.line) aim += lane.off * smooth((d + 0.33) / 0.24) * (1 - smooth((d - 0.05) / 0.22))
  }
  if (mv.echo) aim = Math.PI / 4 * smooth((t - 0.1) / 0.44) * exit
  const w = prep * exit
  const open = w * (1 - release)
  const strike = w * release
  const low = mv.circle ? 0.98 : 0.64
  const load = low * open + (mv.circle ? 1.24 : 0.44) * strike
  return {
    w, open, strike, aim,
    bend: load,
    chest: -0.16 * open + (mv.circle ? 0.6 : 0.32) * strike,
    twist: (mv.line ? 0.38 : 0.73) * open - (mv.line ? 0.27 : 0.65) * strike,
    arm: (mv.line ? -0.28 : -1.98) * open - (mv.circle ? 0.68 : 1.5) * strike,
    elbow: (mv.line ? -1.58 : -1.1) * open - 0.24 * strike,
    blade: -0.50 * open - (mv.circle ? 0.22 : mv.line ? 0.16 : -0.17) * strike
  }
}
