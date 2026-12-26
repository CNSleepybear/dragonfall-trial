// Offline production-rig tests. Skip only texture decoding and drawing.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { elevation } from '../vale/land.js'
import { V as Vec3 } from '../l-BkoRo2O1y41P.js'
import { createSilverGameHero, preloadSilverHeroes } from '../actors/silver-hero-actor.js'
import { strikeTime } from '../actors/silver-body.js'
import { GIRL_ATTACK_MARKERS } from '../actors/silver-clip-markers.js'

for (const row of Object.values(GIRL_ATTACK_MARKERS)) {
  for (const m of Object.values(row)) {
    const f = u => strikeTime(u, m, 0.29)
    assert.equal(f(0), 0)
    assert.equal(f(m), m)
    assert.equal(f(1), 1)
    for (let i = 0; i < 500; i++) assert.ok(f((i + 1) / 500) > f(i / 500))
    const h = 0.00001
    assert.ok(Math.abs(f(m + h) + f(m - h) - 2 * m) < h * 0.001)
  }
}
const requested = []
globalThis.fetch = async path => {
  if (String(path).endsWith('.glb')) requested.push(String(path))
  return new Response(await readFile(new URL('../' + path, import.meta.url)))
}
globalThis.Image = class { set src(value) { this.onload() } }
globalThis.document = { createElement: () => ({ getContext: () => ({ drawImage() {} }) }) }
await Promise.all([preloadSilverHeroes([4]),preloadSilverHeroes([4,4])])
assert.equal(requested.length,1)
assert.match(requested[0],/girl4\.glb$/)
await preloadSilverHeroes([0,4])
assert.equal(requested.length,2)
await preloadSilverHeroes()
assert.equal(requested.length,5)

const attacks = [
  ['light', 0.455, 0.155, 0], ['light', 0.455, 0.155, 1], ['light', 0.67, 0.24, 2],
  ['heavy', 0.95, 0.45, 0], ['heavy', 0.64, 0.205, 0, true], ['dodge', 0.54, 0, 0]
]
const position = new Vec3()
let strideFrames = 0, hipSum = 0, handPeak = 0, transitions = 0
const strideSpeeds = [0, 0]
let slopeError = 0, slopeSamples = 0
let samples = 0, raw = 0, corrected = 0, peakError = 0, minBlade = Infinity
for (let id = 0; id < 5; id++) {
  const actor = createSilverGameHero(id), { sa, root } = actor
  const tick = (s, dt = 1 / 60) => {
    actor.animate(dt, 0, s)
    root.updateMatrixWorld(true)
    const p = sa.holder.position
    assert.ok(Math.hypot(p.x, p.z) <= 0.06801 && Math.abs(p.y) <= 0.176)
  }
  const blade = actor.blades[0].sword
  const tip = () => blade.localToWorld(blade.userData.tip.clone())
  const idle = () => { for (let k = 0; k < 24; k++) tick({ state: 'idle' }) }
  // Independently re-skin *all* low bind vertices, rather than using the
  // runtime contact estimator. The actor starts at the world origin.
  const boots = []
  for (const mesh of sa.res.skinnedMeshes) {
    const pos = mesh.geometry.attributes.position
    for (let i = 0; i < pos.count; i++) {
      if (position.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).y < 0.08) boots.push({ mesh, i })
    }
  }
  assert.ok(boots.length > 100)
  const clearance = () => {
    let h = Infinity
    for (const { mesh, i } of boots) {
      mesh.getVertexPosition(i, position).applyMatrix4(mesh.matrixWorld)
      h = Math.min(h, position.y)
    }
    return h
  }
  for (const [state, duration, hit, combo, reverse] of attacks) {
    idle()
    let speed = 0, peak = 0, last = tip()
    const N = 200
    for (let k = 0; k <= N; k++) {
      const phase = k / N, age = phase * duration
      tick({ state, duration, age, phase, combo, attack: { hits: [hit], reverse } }, duration / N)
      const p = tip(), delta = p.distanceTo(last)
      if (k > 20 && delta > speed) { speed = delta; peak = age }
      last = p
      if (k === 130 || k === 160 || k === 190) {
        const y = clearance()
        assert.ok(Math.abs(y) < 0.025, 'Sole clearance ' + [id, state, combo, reverse, k, y])
        corrected += Math.abs(y)
        raw += Math.abs(y - sa.holder.position.y)
        samples++
      }
    }
    if (hit) peakError = Math.max(peakError, Math.abs(peak - hit))
    assert.deepEqual(root.position.toArray(), [0, 0, 0])
  }
  // Walkable samples on the live valley terrain. Evaluate all shoe vertices,
  // not the four lookups used to estimate the slope.
  sa.motion.floor = elevation
  for (const [x,z] of [[-121,-70],[-144,-133],[-166,-142],[-202,-104],[-157,-156]]) {
    root.position.set(x,elevation(x,z),z)
    root.rotation.y = .43*id
    idle()
    let gap = Infinity
    for(const {mesh,i} of boots){
      mesh.getVertexPosition(i,position).applyMatrix4(mesh.matrixWorld)
      gap = Math.min(gap,position.y-elevation(position.x,position.z))
    }
    assert.ok(Math.abs(gap)<.07,'valley ground '+[id,x,z,gap])
    slopeError += Math.abs(gap);slopeSamples++
  }
  sa.motion.floor=null
  root.position.set(0,0,0);root.rotation.y=0;idle()
  // Traverse, brake, turn, sprint, change gait and return to idle.
  for (const [state, moveForward, moveSide] of [
    ['run', 0.35, 0], ['run', 1, 0], ['run', 0, 1], ['run', -1, 0], ['sprint', 1, 0]
  ]) {
    for (let k = 0; k < 85; k++) {
      const step = (state === 'sprint' ? 7.7 : 4.85) / 60
      root.position.z += step * moveForward
      root.position.x += step * moveSide
      tick({ state, moveForward, moveSide })
      if (k >= 15) minBlade = Math.min(minBlade, tip().y)
    }
  }
  for (let k = 0; k < 12; k++) {
    root.rotation.y += 0.08
    tick({ state: 'idle' })
  }
  assert.ok(sa.motion.turn > 1)
  idle(); idle()
  assert.ok(Math.abs(sa.motion.turn) < 0.01 && Math.abs(sa.motion.lag) < 0.01)
  const stable = tip()
  for (let i = 0; i < 24; i++) tick({ state: 'idle' }, 0)
  assert.ok(stable.distanceTo(tip()) < 0.0001, 'paused motion drifts')
  // The unlooped sidestep has a net side displacement. It should never
  // appear as one frame of travel in the opposite direction at loop wrap.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 15; i++) tick({ state: 'run', moveForward: 0, moveSide: side })
    const xAt = phase => {
      sa.player.setPhase(phase)
      return sa.boneByName.Hips.position.x * sa.scale
    }
    assert.ok(Math.abs(xAt(0.99999) - xAt(0)) < 0.001)
    tick({ state: 'dodge', phase: 0.5, yaw: 0, dodgeYaw: side * Math.PI / 2 })
    assert.ok(Math.abs(xAt(0.99999) - xAt(0)) > 0.09)
  }
  // Trial uses free playback and the same actor, switching walk to run should
  // change only cadence, not which foot is planted.
  sa.setLocomotion('st_walk')
  sa.update(0.08)
  const phase = sa.player.time / sa.player.current.duration
  sa.setLocomotion('st_run')
  assert.ok(Math.abs(phase - sa.player.time / sa.player.current.duration) < 1e-6)
  root.position.set(20, 1, -30)
  sa.update(1 / 60)
  assert.equal(sa.motion.lag, 0)
  assert.equal(sa.motion.turn, 0)
  // Trial and Watch move the root before free playback. At 4.5 m/s, a
  // clamped one-shot used to leave both feet frozen after ~0.61 seconds.
  root.position.set(0,0,0)
  root.rotation.y = 0
  const bone = name => sa.boneByName[name].getWorldPosition(new Vec3())
  for (const [clip,dx,dz] of [
    ['st_sidestep_L',1,0], ['st_sidestep_R',-1,0],
    ['st_backstep_L',0,-1], ['st_backstep_R',0,-1]
  ]) {
    let previous, lastTime = 0, cycles = 0, contacts = 0, drift = 0
    for (let k = 0; k < 180; k++) {
      sa.setLocomotion(clip, 1.48, .15)
      root.position.x += 4.5 * dx / 60
      root.position.z += 4.5 * dz / 60
      sa.update(1/60)
      root.updateMatrixWorld(true)
      const toes = [bone('Toe_L'), bone('Toe_R')]
      if (k >= 60) {
        assert.notEqual(sa.player.time, lastTime, 'frozen stride ' + [id, clip, k])
        if (sa.player.time < lastTime) cycles++
        const heights = [sa.motion.soleHeight(0,0), sa.motion.soleHeight(1,0)]
        const foot = heights[0] < heights[1] ? 0 : 1
        if (heights[foot] < .02) {
          contacts++
          drift += toes[foot].distanceTo(previous[foot]) * 60
        }
        strideFrames++
      }
      lastTime = sa.player.time
      previous = toes
    }
    assert.ok(cycles >= 3 && contacts >= 30 && drift / contacts < 1.7, [id,clip,cycles,contacts,drift/contacts])
    assert.equal(sa.player.current.loop, false, 'authored one-shot must stay intact')
    strideSpeeds[dx ? 0 : 1] += drift / contacts
    const frozen = bone('Hand_R')
    for (let k = 0; k < 10; k++) sa.update(0)
    assert.ok(frozen.distanceTo(bone('Hand_R')) < .0001)
    sa.playClip(clip, .09, 2.2)
    assert.ok(!sa.player.loopStrafe && sa.player.time === 0)
    sa.update(1/60)
    assert.ok(bone('Hand_R').distanceTo(frozen) < .10, 'stale dodge snapshot')
  }
  // In the campaign, side run and dodge share a clip name but change how it
  // is sampled. Compare first-frame deltas relative to the moving root.
  const relative = name => bone(name).sub(root.position)
  for (const side of [-1,1]) for (let j = 0; j < 20; j++) {
    for (let k = 0; k < 15; k++) {
      root.position.x += side * 4.85 / 60
      tick({state:'run', moveForward:0, moveSide:side})
    }
    const hip = relative('Hips'), hand = relative('Hand_R')
    root.position.x += side * 10 / 60
    tick({state:'dodge', duration:.4, age:.012, phase:.03, yaw:0, dodgeYaw:side*Math.PI/2})
    const jump = hip.distanceTo(relative('Hips'))
    assert.ok(jump < .06)
    hipSum += jump
    handPeak = Math.max(handPeak, hand.distanceTo(relative('Hand_R')))
    transitions++
  }
}
assert.ok(peakError < 0.012, 'blade velocity peak drift ' + peakError)
assert.ok(corrected < raw * 0.2)
assert.ok(minBlade > 0.5, 'weapon clearance ' + minBlade)
console.log('Silver body • 5 rigs / 25 strikes • max peak error', (peakError * 1000).toFixed(2),
  'ms •', samples, 'shoe samples, mean absolute clearance without / with render correction',
  (raw / samples * 1000).toFixed(2), '/', (corrected / samples * 1000).toFixed(2),
  'mm • min gait blade height', minBlade.toFixed(3), 'm')

console.log('Vale standing contact:',slopeSamples,'samples, mean absolute error',(slopeError/slopeSamples*1000).toFixed(2),'mm')

assert.ok(handPeak < .085 && hipSum / transitions < .025)
console.log('Lock-on:', strideFrames, 'moving frames, lateral / reverse toe speed at ground contact',
  ...strideSpeeds.map(v => (v / 10).toFixed(2)), 'm/s •', transitions, 'same-side dodges, hip mean / hand max delta',
  (hipSum / transitions * 100).toFixed(2), '/', (handPeak * 100).toFixed(2), 'cm')
