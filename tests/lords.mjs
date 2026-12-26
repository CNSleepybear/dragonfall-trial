// Keep the production knight, red sectors, HP, iframes, parry and combat clocks.
import assert from 'node:assert/strict'
import * as T from '../l-BkoRo2O1y41P.js'
import { SilverGame } from '../silver/game.js'
import { insideLane, nextThreat } from '../silver/duel.js'
import { SILVER_ROSTER, ARENA_INFO } from '../silver/roster.js'
import { LORDS, dressLord, stepLord, lordMove } from '../pilgrimage/lords.js'
const noop = () => {}
const silent = new Proxy({}, {get:()=>noop})
const paint = new Proxy({}, {get:()=>()=>silent})
globalThis.document = {createElement:()=>({getContext:()=>paint}),getElementById:()=>null}
globalThis.window = {}
const game = Object.create(SilverGame.prototype)
const u = {
  hp:118, maxHp:118, sta:100, maxSta:110, x:0, z:2, yaw:Math.PI, inv:0, onField:true, isPlayer:true,
  idx:0, profile:SILVER_ROSTER[0], actor:{ player:{has:()=>true,clips:{cb_guard:{},cb_hit:{}}},playClip:noop,triggerUpper:noop }
}
Object.assign(game, {scene:new T.a4(),sfx:silent,vfx:silent,toast:noop,addFloat:noop,
  units:[u],activeIdx:0,mode:'playing',deployed:[0],stats:{parries:0},enemies:[],score:0,
  pendingSkills:[],comboHits:0,comboTimer:0,world:{lamps:ARENA_INFO.lamps},shakeT:0,shakeMag:0})
const names = new Set(), silhouettes = new Set()
for (const [id, def] of LORDS.entries()) {
  for(const kind of ['knight','shade']){
    const mob = dressLord(game._spawnEnemy(kind,2,2),id)
    assert.equal(mob.lordId,undefined)
    assert.equal(mob.model.glowMat.color.getHex(),def.color)
    assert.ok(!names.has(mob.name)); names.add(mob.name)
  }
  game._clearEnemies()
  const e = dressLord(game._spawnEnemy('boss',0,0),id)
  assert.equal(e.name,def.name)
  let vertices = 0
  e.model.group.traverse(m=>{
    if(!m.geometry)return
    const a=m.geometry.getAttribute('position')
    vertices+=a.count
    for(const attr of Object.values(m.geometry.attributes))assert.ok(attr.array.every(Number.isFinite))
    if(m.geometry.index)for(const i of m.geometry.index.array)assert.ok(i<a.count)
  })
  silhouettes.add(vertices)
  e.state='chase'; e.yaw=0
  const windup = move=>{
    e.move=move; e.windupDur=move.windup; e.target=u; e.state='windup'; e.age=0
    game._makeTelegraphs(e,move)
  }
  for(let i=0;i<3;i++) {
    e.moveCycle=i
    const mv=lordMove(e,id,3)
    assert.ok(!names.has(mv.name)); names.add(mv.name)
    assert.ok(mv.windup>=1 && mv.recover>=1 && mv.trigger<=mv.radius)
    windup(mv)
    assert.equal(stepLord(e,id,1/60),false)
    game._removeTelegraphs(e)
  }
  // Threshold during a windup must not teleport/replace the current telegraph.
  const committed = e.move
  e.hp=e.maxHp*.48
  assert.equal(stepLord(e,id,1/60),true)
  assert.equal(stepLord(e,id,1/60),false)
  assert.equal(e.move,committed)
  const move=lordMove(e,id,3)
  assert.equal(move.name,def.title)
  windup(move)
  e.moveCycle++
  stepLord(e,id,1/60)
  assert.notEqual(lordMove(e,id,3),move)
  e.moveCycle+=2
  assert.equal(lordMove(e,id,3),move)
  e.yaw=2.92
  game._syncTelegraphs(e)
  e.teleGroup.updateMatrixWorld(true)
  for(const {field,lane} of e.teleItems){
    for(let i=1;i<field.geometry.attributes.position.count;i++){
      const point=new T.V().fromBufferAttribute(field.geometry.attributes.position,i).applyMatrix4(field.matrixWorld)
      assert.ok(insideLane(e,{x:point.x*.999,z:point.z*.999},lane))
      assert.ok(!insideLane(e,{x:point.x*1.001,z:point.z*1.001},lane))
    }
  }
  e.yaw=0
  const hits=[], damage=game.damageUnit
  game.damageUnit=()=>{hits.push(e.age)}
  for(const hz of [20,60,120]){
    const dt=1/hz
    hits.length=0; windup(move)
    for(let f=0; f<hz*5 && e.state!=='recover';f++){
      const lane=move.lanes[e.nextLane]
      if(lane){
        const ang=e.yaw+lane.off
        u.x=Math.sin(ang)*2;u.z=Math.cos(ang)*2
        const shown=e.teleItems.filter(x=>x.field.visible)
        assert.ok(shown.length && shown.every(x=>x.lane.time===lane.time))
        if(lane.time>0){
          const safe=id===0 ? {x:0,z:6} : {x:2*Math.sin(id===2&&lane.time>1?Math.PI/5:0),z:2*Math.cos(id===2&&lane.time>1?Math.PI/5:0)}
          if(id===1&&lane.time>1){safe.x=2;safe.z=0}
          assert.equal(nextThreat([e],safe),undefined,'counterplay '+def.title)
        }
      }
      game._stepEnemy(e,dt)
      game._animateEnemyModel(e,dt)
    }
    assert.equal(hits.length,3)
    hits.forEach((t,i)=>assert.ok(Math.abs(t-i*.92)<=dt+1e-6))
    assert.equal(e.teleGroup,null)
    e.model.group.updateMatrixWorld(true)
    e.model.group.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
  }
  game.damageUnit=damage
  // Even if the first blow would have been fatal, a parry cancels all three.
  u.x=0;u.z=2;u.hp=1;u.parryCd=0;u.lockMove=0;u.inv=0;u.buffReprisal=0
  windup(move);e.age=e.windupDur-.18
  assert.equal(game.tryParry(u),true)
  for(let i=0;i<16;i++)game._stepEnemy(e,1/60)
  assert.equal(u.hp,1)
  assert.equal(e.state,'recover')
  assert.equal(e.teleGroup,null)
  game._clearEnemies()
  assert.equal(game.scene.children.length,0)
}
assert.equal(silhouettes.size,3)
assert.equal(game.stats.parries,3)
console.log('Pilgrimage lords passed: three regalia, nine openers, three signatures, 20/60/120 Hz, safe gaps, phase commitment and parry cancellation.')

// Single combat, default boss HP, no relics, potions or blessings. Only the
// view, sound and player rig are stubbed. Use the same controls across fights.
const random=Math.random
try {
  let seed = 118
  Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  game._lordMove=(e,d)=>lordMove(e,e.lordId,d)
  game.world.lamps=ARENA_INFO.lamps.map(l=>({...l,healCooldown:0,lit:false}))
  game.stats={kills:0,comboMax:0,parries:0}
  game.keys=new Set()
  game.pickups=[]
  const profile = SILVER_ROSTER[2]
  for(let id=0;id<LORDS.length;id++){
    Object.assign(u,{profile,hp:profile.hp,maxHp:profile.hp,sta:profile.sta,maxSta:profile.sta,
      x:0,z:8,yaw:Math.PI,parryT:0,parryCd:0,buffReprisal:0,buffParry:0,dodgeT:0,
      down:false,inv:0,atk:null,lockMove:0,overrideTimer:0,skillCd:0,jumpT:0,shield:0})
    Object.assign(u.actor.player.clips,{cb_heavy:{},cb_thrust:{}})
    const e=dressLord(game._spawnEnemy('boss',0,-5),id)
    let time=0, phaseCount=0
    const dt=1/60
    while(e.hp>0 && u.hp>0 && time<70){
      const dist=Math.hypot(u.x-e.x,u.z-e.z)
      game.camYaw=Math.atan2(u.x-e.x,u.z-e.z)
      game.keys.clear()
      if(dist>3.45)game.keys.add('KeyW')
      const threat=nextThreat(game.enemies,u)
      if(threat?.remaining<=.22 && u.parryCd<=0)game.tryParry(u)
      else if(u.parryT<=0 && !u.atk && dist<3.9)game.tryHeavy(u)
      game._stepPlayer(u,dt)
      game._stepEnemy(e,dt)
      game._resolveBodySeparation()
      game._updateZonesAndPickups(dt)
      game._animateEnemyModel(e,dt)
      if(stepLord(e,id,dt))phaseCount++
      time+=dt
    }
    assert.equal(phaseCount,1)
    assert.equal(e.hp,0,LORDS[id].name+' can be beaten solo')
    assert.ok(u.hp>0)
    console.log(e.name+' solo cleared in '+time.toFixed(1)+' simulated seconds, HP '+u.hp)
    game._clearEnemies()
    game._clearPickups()
  }
  assert.equal(game.stats.kills,3)
} finally { Math.random=random }
