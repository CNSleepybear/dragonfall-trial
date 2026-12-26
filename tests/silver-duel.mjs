// Run with node tests/silver-duel.mjs. Exercise the production combat step without a WebGL renderer.
import assert from 'node:assert/strict'
import * as T from '../l-BkoRo2O1y41P.js'
import { SilverGame } from '../silver/game.js'
import { ECLIPSE, MOVES, GOLD_WINDOW, insideLane, nextThreat, knightPose, untilHit, lungeDelta } from '../silver/duel.js'
import { SILVER_ROSTER, ARENA_INFO } from '../silver/roster.js'

const noop = () => {}
const silent = new Proxy({}, {get: () => noop})
globalThis.window = {}
globalThis.document = { getElementById: () => null }
function fixture(move, kind = 'boss') {
  const g = Object.create(SilverGame.prototype)
  const u = {
    x: 0, z: 2, yaw: Math.PI, idx: 0, hp: 118, maxHp: 118, sta: 100, maxSta: 108, shield: 0, inv: 0, isPlayer: true, onField: true,
    parryT: 0, parryCd: 0, buffReprisal: 0, buffParry: 0, dodgeT: 0, overrideTimer: 0, lockMove: 0, skillCd: 5,
    profile: SILVER_ROSTER[0], actor: { player: { has: () => true, clips: {cb_guard: {}, cb_slash1: {}, cb_heavy: {}, cb_thrust: {}} },
      playClip: noop, activeRing: {}, lockTimer: 0 }
  }
  const e = {
    x: 0, z: 0, yaw: 0, age: 0, state: 'windup', target: u, move, windupDur: move.windup, kind,
    hp: 1400, maxHp: 1400, poise: 210, maxPoise: 210, attackCd: 0, radius: 0.85,
    burnT: 0, slowT: 0, model: { height: 2 }, moveCycle: 0, walkAmt: 0
  }
  Object.assign(g, {units:[u], enemies:[e], activeIdx:0, mode:'playing', scene:new T.a4(), sfx:silent, vfx:silent, stats:{parries:0,perfectDodges:0},
    score:0, comboHits:0, comboTimer:0, shakeT:0, shakeMag:0, keys:new Set(), camYaw:Math.PI, pendingSkills:[], endTimer:0,
    world:{lamps:[0,1,2].map(i=>({x:14,z:14+i,lit:true}))}, _buildPartyBar:noop, toast:noop })
  g._makeTelegraphs(e,move)
  return {g,e,u}
}
const [cross, triple] = MOVES.boss

for (const kind of Object.keys(MOVES)) {
  for (const move of MOVES[kind]) {
    const {g,e} = fixture(move,kind)
    e.yaw = 2.71
    g._syncTelegraphs(e)
    e.teleGroup.updateMatrixWorld(true)
    for (const {field,lane} of e.teleItems) {
      // Actual Three.js edge vertices and damage bounds agree, including across +/-PI.
      for (let i=1;i<field.geometry.attributes.position.count;i++) {
        const p = new T.V().fromBufferAttribute(field.geometry.attributes.position,i).applyMatrix4(field.matrixWorld)
        assert.ok(insideLane(e,{x:p.x*0.99999,z:p.z*0.99999},lane),move.name)
        assert.ok(!insideLane(e,{x:p.x*1.001,z:p.z*1.001},lane),move.name)
      }
    }
    for (const lane of move.lanes) {
      e.state = 'strike'; e.age = lane.time
      const pose = knightPose(e)
      assert.ok(pose.strike > 0.96, 'weapon extended on hit')
      if (move.line) assert.ok(Math.abs(pose.aim-lane.off)<1e-6)
    }
    e.age = move.duration
    assert.ok(knightPose(e).w < 1e-6, 'settled before recovery')
    g._removeTelegraphs(e)
    assert.equal(g.scene.children.length,0)
  }
}

{
  const {g,e,u} = fixture(ECLIPSE)
  e.age = e.windupDur * 0.71
  u.x = 2
  assert.equal(nextThreat([e],u), undefined, 'safe diagonal during the first wave')
  assert.equal(e.teleItems.filter(it => it.field.visible).length,4)
  for (let i=0;i<27;i++) g._stepEnemy(e,1/60)
  assert.ok(nextThreat([e],u)?.remaining > 0.8, 'echo warns before damaging new lane')
  assert.equal(e.teleItems.filter(it => it.field.visible).length,4)
  assert.equal(u.hp,118)
  u.x = 0
  for (let i=0;i<60;i++) g._stepEnemy(e,1/60)
  assert.equal(u.hp,118,'return to cardinal gap')
  assert.equal(e.nextLane,8)
}
for (const hz of [20,30,60,120]) {
  const {g,e,u} = fixture(triple)
  const hits = []
  const dt = 1/hz
  g.damageUnit = () => { hits.push([e.nextLane, e.age]) }
  for (let n=0;n<3*hz && e.state!=='recover';n++) {
    const a = triple.lanes[e.nextLane]?.off || 0
    u.x=2*Math.sin(a); u.z=2*Math.cos(a)
    g._stepEnemy(e,dt)
  }
  assert.deepEqual(hits.map(h=>h[0]),[1,2,3])
  hits.forEach(([,t],i)=>assert.ok(Math.abs(t-triple.lanes[i].time)<=dt+1e-6))
  assert.equal(e.teleGroup,null)
  assert.equal(e.state,'recover')
  const a={hits:[0.217],step:0.945}
  let d=0
  for(let i=0;i<hz;i++) d+=lungeDelta(a,i/hz,(i+1)/hz)
  assert.ok(Math.abs(d-a.step)<1e-6)
}

{
  const {g,e,u}=fixture(cross)
  e.age=e.windupDur-0.2; e.slowT=0.5
  assert.ok(untilHit(e,cross.lanes[0]) > GOLD_WINDOW)
  e.slowT=0
  assert.ok(untilHit(e,cross.lanes[0]) <= GOLD_WINDOW)
  u.x=2
  for(let i=0;i<13;i++) g._stepEnemy(e,1/60)
  assert.equal(e.yaw,0,'locked yaw')
  assert.equal(u.hp,118,'diagonal gap safe')
}
{
  const {g,e,u}=fixture(cross)
  e.age=e.windupDur-0.1
  const ally = {...u, idx:1, isPlayer:false}
  g.units.unshift(ally)
  g.activeIdx = 1
  u.x=-2; u.z=0
  assert.ok(g.tryParry(u))
  for (let i=0;i<10;i++) g._stepEnemy(e,1/60)
  assert.equal(g.stats.parries,1)
  assert.equal(ally.hp,118,'parry on the last arm protects the first arm')
  assert.equal(ally.shield,20)
  assert.equal(e.state,'recover')
}
{
  const {g,e,u}=fixture(triple)
  e.age=e.windupDur-0.14
  e.poise=100
  assert.ok(g.tryParry(u))
  for(let i=0;i<16;i++) g._stepEnemy(e,1/60)
  assert.equal(g.stats.parries,1)
  assert.equal(e.state,'stagger','parry must not overwrite poise break')
  assert.equal(e.teleGroup,null)
  assert.equal(u.shield,20)
  assert.ok(g.tryHeavy(u))
  assert.equal(u.atk.clipName,'cb_thrust')
}
{
  const {g,e,u}=fixture(cross)
  for(let n=0;n<2;n++) {
    u.dodgeT=0
    assert.ok(g.tryDodge(u))
    g.damageUnit(u,20,e)
    g.damageUnit(u,20,e)
    assert.equal(g.stats.perfectDodges,n+1)
  }
  assert.equal(u.skillCd,1)
  assert.equal(u.hp,118)
}
{
  const {g,e,u} = fixture(cross)
  e.z=6
  const z = u.z
  assert.ok(g.tryLight(u))
  assert.equal(u.z,z,'magnetism never teleports on input')
  for(let i=0;i<18;i++) g._stepPlayer(u,1/60)
  g.tryHeavy(u)
  for(let i=0;i<21;i++) g._stepPlayer(u,1/60)
  assert.equal(u.atk.kind,'heavy')
  const ally={...u,idx:1,isPlayer:false,aiPendingHit:{t:0.1},actor:{...u.actor,activeRing:{}}}
  g.units.push(ally)
  assert.equal(g.switchTo(1),true)
  assert.equal(u.atk,null)
  assert.equal(ally.aiPendingHit,null)
}
console.log('Silver Trial passed: mesh/strike agreement, triple at 20–120 Hz, guard break, gold timing, dodge reset, blessings, combo and switching.')

// A deterministic single-player run through all four acts. Keep contact, HP, movement,
// stagger, attack timers and AI live. Only canvas pixels, sound and the avatar rig are stubbed.
{
  const originalRandom = Math.random
  let seed = 114
  Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
  const canvas = new Proxy({}, { get: () => () => silent })
  globalThis.document.createElement = () => ({ getContext: () => canvas })
  const {g,e,u} = fixture(cross)
  g._removeTelegraphs(e); g.enemies = []
  g.waveIdx = -1; g.deployed = [0]; g.pickups = []
  g.world.setAct = noop
  g.world.lamps = ARENA_INFO.lamps.map(L=>({...L, lit:false, healCooldown:0}))
  g.stats.kills = 0; g.stats.comboMax = 0; g.stats.skills = 0
  u.profile = SILVER_ROSTER[2]
  u.hp = u.maxHp = u.profile.hp
  u.sta = u.maxSta = u.profile.sta
  u.skillCd = 0; u.flasks = 3; u.jumpT = 0; u.dodgeT = 0
  u.actor.emitTrail = noop
  u.actor.player.clips.magic = {}
  const dt=1/60
  let total = 0
  for (let wave=0;wave<4;wave++) {
    g._startNextWave()
    for (let i=0; i<60*100 && g.enemies.some(enemy=>enemy.hp > 0); i++) {
      total += dt
      const target = g._nearestEnemy(u.x,u.z)
      const d = Math.hypot(target.x-u.x,target.z-u.z)
      g.camYaw = Math.atan2(u.x-target.x,u.z-target.z)
      g.keys.clear()
      if (d>3.45) g.keys.add('KeyW')
      const danger = nextThreat(g.enemies,u)
      if (danger?.remaining <= 0.23 && u.parryCd <= 0) g.tryParry(u)
      else if (u.parryT <= 0 && u.lockMove <= 0) {
        if (u.hp < u.maxHp*0.58 && u.flasks>0 && !u.atk) g.tryPotion(u)
        else if (d<4 && !u.atk && u.skillCd<=0) g.trySkill(u)
        else if (d<3.9 && !u.atk) g.tryHeavy(u)
      }
      g._stepPlayer(u,dt)
      for (const foe of g.enemies) {
        g._stepEnemy(foe,dt)
        g._animateEnemyModel(foe,dt)
        assert.ok(Number.isFinite(foe.model.torso.rotation.x))
      }
      g._resolveBodySeparation()
      g._updateZonesAndPickups(dt)
      assert.ok(u.hp>0,`defeat in act ${wave+1}`)
    }
    assert.ok(g.enemies.every(enemy=>enemy.hp<=0),`act ${wave+1} timed out`)
    g._clearEnemies()
  }
  Math.random = originalRandom
  assert.equal(g.stats.kills,24)
  assert.ok(g.stats.parries > 0)
  console.log(`Four solo acts passed in ${total.toFixed(1)} simulated combat seconds, ${g.stats.kills} enemies, ${g.stats.parries} parries, ${u.hp} HP left.`)
}
