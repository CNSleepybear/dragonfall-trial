// Main campaign. All timers are advanced by the simulation, including in local co-op.
// No screen-space queries, wall clocks or retained entity references.
export const LINK_WINDOW = .76
const clamp = v => Math.max(0, Math.min(1, v))
const ease = v => (v = clamp(v), v * v * (3 - 2 * v))
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export function clearLink(p) {
  p.firstId = p.linkId = null
  p.linkLeft = 0
}
export function stepLink(p, dt) {
  p.groundSpeed = 0
  p.linkLeft = Math.max(0, (p.linkLeft || 0) - dt)
  if (!p.linkLeft) p.linkId = null
  if (!p.hp || p.state === 'hurt' || p.state === 'dead') clearLink(p)
}
// A sweeping attack can hit several enemies. Give the intended contact priority,
// and never grant multiple refunds for hitting a crowd.
export function onContact(p, target, emit) {
  const a = p.attack
  if (!a || target.state === 'unfurl') return
  if (a.fold && a.aimId === target.id && !a.confirmed) {
    a.confirmed = true
    p.sta = Math.min(p.maxSta, p.sta + 10)
    p.cd = Math.max(0, p.cd - 1.5)
    emit('fold', p, {target})
  }
  if (a.kind !== 'light') return
  if (p.combo === 0 && (p.firstId == null || a.aimId === target.id)) p.firstId = target.id
  if (p.combo === 1 && p.firstId === target.id) {
    p.linkId = target.id
    p.linkLeft = LINK_WINDOW
  }
}
export function opening(p, enemies) {
  if (!(p.linkLeft > 0) || p.hp <= 0 || p.down || p.reprisal > 0 || p.reversal > 0) return null
  const target = enemies.find(e => e.id === p.linkId)
  if (target?.hp > 0 && target.state !== 'unfurl' && (!p.lock || p.lock === target) && dist(p, target) <= 4.35) return target
  return null
}
// Allow the player to buffer the branch as soon as cut II connects.
// Guard and dodge still take priority through the normal input queue.
export function canBranch(p, enemies) {
  return p.queue === 'heavy' && p.state === 'light' && p.combo === 1 &&
    p.phase >= .62 && !!opening(p, enemies)
}
export function directAttack(p, target, move, spec, enemies, canReach) {
  if (move !== 'heavy') return target
  const t = p.reprisal > 0 ? enemies.find(e => e.id === p.reprisalId && e.hp > 0 &&
    e.state === 'stun' && dist(e,p) <= 3.95) : opening(p, enemies)
  return t && (!p.lock || p.lock === t) && canReach(p, t, spec) ? t : target
}
export function prepareStrike(p, t, move, spec, enemies, hero) {
  const fold = move === 'heavy' && t && t === opening(p, enemies)
  if (move !== 'light' || p.combo !== 1) clearLink(p)
  if (!fold) return spec
  p.chainTime = 0
  return {
    ...spec, fold:true, duration:.65*hero.tempo, hits:[.238*hero.tempo],
    approach:Math.min(1.52, Math.max(0, dist(p,t) - 1.68)),
    range:3.25, arc:1.62, dmg:1.82*hero.damage, brk:74, push:6.5
  }
}
// Give the foot time to load, then let the leading foot catch the body.
// The integral of the curve, rather than a velocity sampled per frame, fixes range.
export function dodgeArc(u) {
  u = clamp(u)
  return .77 * ease((u + .054) / .59) + .23 * ease((u - .14) / .86) -
    .77 * ease(.054/.59) * (1 - ease(u/.5))
}
export function strikeArc(u, attack, combo) {
  const load = attack.fold || attack.execution ? .13 : combo === 2 ? .16 : .07
  return .12 * ease(u/.47) + .88 * ease((u-load)/(1-load))
}
// Shared source of truth for UI and real (not preview) casts. Keep the previous
// 126 damage and 48 poise budget, with a larger final beat.
export const timeCuts = {
  duration:.82, hits:[.115,.265,.424,.608], damageByHit:[26,28,31,41],
  dmg:31.5, brk:12, range:4.1, arc:Math.PI*2, push:1.5
}
