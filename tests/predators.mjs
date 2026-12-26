import assert from 'node:assert/strict'
import * as T from '../l-BkoRo2O1y41P.js'
import { SilverGame } from '../silver/game.js'
import { insideLane, nextThreat } from '../silver/duel.js'
import { SILVER_ROSTER } from '../silver/roster.js'
import { camps, ground, constrain } from '../pilgrimage/land44-ground.js'
import { SPECIES, dressPredator, predatorMove, ecoStep, stepPredator } from '../pilgrimage/predators.js'

// Keep Silver's actors, status effects, timing, hit sectors and active parry.
// Stub the canvas texture painter and non-combat UI, as in tests/lords.mjs.
const noop=()=>{}
const silent=new Proxy({},{get:()=>noop})
const paint=new Proxy({},{get:()=>()=>silent})
globalThis.document={createElement:()=>({getContext:()=>paint}),getElementById:()=>null}
globalThis.window={}
const g=Object.create(SilverGame.prototype)
const u={
  hp:118,maxHp:118,sta:100,maxSta:110,x:0,z:-68,yaw:Math.PI,inv:0,onField:true,isPlayer:true,
  idx:0,profile:SILVER_ROSTER[0],actor:{player:{has:()=>true,clips:{cb_guard:{},cb_hit:{}}},playClip:noop,triggerUpper:noop}
}
Object.assign(g,{scene:new T.a4(),vfx:silent,sfx:silent,addFloat:noop,toast:noop,
  units:[u],activeIdx:0,hero:u,mode:'playing',deployed:[0],stats:{parries:0},enemies:[],score:0,
  pendingSkills:[],comboHits:0,comboTimer:0,world:{lamps:camps,constrain,ground},shakeT:0,shakeMag:0,
  time:0,_lordMove:predatorMove})
function tick(e,dt){
  if(!ecoStep(g,e,dt))g._stepEnemy(e,dt)
  g._animateEnemyModel(e,dt)
  stepPredator(e,dt)
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const pose=(e,angle)=>{
  u.x=e.x+Math.sin(e.yaw+angle)*2
  u.z=e.z+Math.cos(e.yaw+angle)*2
}
const shapes=new Set()
const realDamage=g.damageUnit
for(const [id,p] of SPECIES.entries()){
  const boss=id===3
  const chief=dressPredator(g._spawnEnemy('boss',p.x,p.z),id,boss?'boss':'elite')
  const guards=p.pack.map(([kind,x,z])=>dressPredator(g._spawnEnemy(kind,p.x+x,p.z+z),id,'minion'))
  const pack=[chief,...guards]
  let size=0
  for(const e of pack){
    assert.equal(e.model.glowMat.color.getHex(),p.color)
    e.model.group.traverse(o=>{
      if(!o.geometry)return
      const {position}=o.geometry.attributes
      if(e===chief)size+=position.count
      for(const a of Object.values(o.geometry.attributes))assert.ok(a.array.every(Number.isFinite))
      if(o.geometry.index)for(const n of o.geometry.index.array)assert.ok(n<position.count)
    })
  }
  shapes.add(size)
  function run(seconds){
    for(let i=0;i<seconds*60;i++){
      g.time+=1/60
      for(const e of pack)tick(e,1/60)
    }
  }
  u.x=0; u.z=-68
  run(5)
  assert.ok(pack.every(e=>!e.eco.engaged && e.state==='chase'))
  if(!boss)assert.ok(distance(chief,p)>.2)
  if(guards.length){
    // A distant scout alerts the whole group even outside the chief's vision.
    u.x=p.x; u.z=p.z-17
    chief.x=p.x; chief.z=p.z
    guards[0].flash=.15
    run(.1)
    assert.ok(pack.every(e=>e.eco.engaged))
    chief.hp-=40
    const hurt=chief.hp
    u.x=camps[id].x; u.z=camps[id].z
    run(.4)
    assert.ok(pack.every(e=>!e.eco.engaged))
    assert.equal(chief.hp,hurt)
    g.world.ground=(x,z)=>ground(x,z)+(z===u.z?6:0)
    u.x=p.x;u.z=p.z-4
    run(.25)
    assert.ok(pack.every(e=>!e.eco.engaged))
    g.world.ground=ground
    if(id===2){
      const guard=guards[0]
      Object.assign(guard,{x:chief.x-4,z:chief.z})
      guard.eco.engaged=true
      guard.eco.pulse=0
      chief.poise=30
      chief.state='stagger'
      tick(guard,1/60)
      assert.equal(chief.poise,30)
      chief.state='chase'
      tick(guard,1/60)
      assert.equal(chief.poise,52)
      tick(guard,1/60)
      assert.equal(chief.poise,52)
    }
    // Keep the intruder in place. At least one real pack attack must land.
    chief.x=p.x; chief.z=p.z
    let blows=0
    g.damageUnit=()=>{blows++}
    run(12)
    assert.ok(blows>0 && guards.some(o=>o.moveCycle>0),p.name)
    g.damageUnit=realDamage
    for(const e of pack)g._removeTelegraphs(e)
    if(id===1){
      guards[0].hp=0;guards[0].state='dead';chief.state='chase'
      chief.moveCycle=2;chief.attackCd=2
      tick(chief,1/60)
      assert.equal(predatorMove(chief,5).name,p.title)
    }else{
      chief.hp=0;chief.state='dead'
      run(6)
      assert.ok(guards.every(e=>e.eco.flee&&!e.eco.engaged&&distance(e,p)>7))
    }
  }else{
    // Use the live windup clock and hit resolution. At every phase and rate
    // there is one safe doorway, and each visible sector causes one hit.
    const e=chief
    for(const hz of [20,60,120])for(let phase=0;phase<3;phase++){
      const dt=1/hz
      e.hp=e.maxHp*[1,.6,.3][phase]
      Object.assign(e,{state:'chase',attackCd:0,moveCycle:0,age:0,yaw:0})
      Object.assign(e.eco,{lastHour:-3,hourPhase:-1})
      pose(e,0)
      tick(e,dt)
      const committed=e.move
      assert.equal(committed.gaps.length,phase+2)
      const hits=[]
      g.damageUnit=()=>hits.push(e.age)
      for(let f=0;f<hz*7 && e.state!=='recover';f++){
        const lane=e.move.lanes[e.nextLane]
        if(lane){
          const shown=e.teleItems.filter(x=>x.field.visible)
          assert.equal(shown.length,1)
          assert.equal(shown[0].lane,lane)
          pose(e,committed.gaps[e.nextLane])
          assert.equal(nextThreat([e],u),undefined)
          pose(e,lane.off)
          assert.ok(insideLane(e,u,lane))
          assert.ok(nextThreat([e],u))
        }
        tick(e,dt)
        assert.equal(e.move,committed)
      }
      assert.equal(hits.length,phase+2)
      hits.forEach((age,i)=>assert.ok(Math.abs(age-i*.92)<dt+1e-5))
      assert.equal(e.teleGroup,null)
      assert.equal(predatorMove(e,3).gaps,undefined)
      e.model.group.updateMatrixWorld(true)
      e.model.group.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
    }
    g.damageUnit=realDamage
    // Threshold during a committed windup. The old move completes unless
    // parried, then the next selection uses the new phase.
    Object.assign(e,{state:'chase',hp:e.maxHp,attackCd:0,age:0,yaw:0})
    pose(e,0)
    tick(e,1/60)
    const first=e.move
    assert.equal(first.gaps.length,2)
    e.hp=e.maxHp*.32
    tick(e,1/60)
    assert.equal(e.move,first)
    assert.equal(predatorMove(e,3).gaps.length,4)
    pose(e,first.lanes[0].off)
    e.age=e.windupDur-.18
    Object.assign(u,{hp:1,parryCd:0,lockMove:0,inv:0,buffReprisal:0})
    assert.ok(g.tryParry(u))
    run(.3)
    assert.equal(u.hp,1)
    assert.equal(g.stats.parries,1)
    assert.equal(e.state,'recover')
    assert.equal(e.teleGroup,null)
  }
  g._clearEnemies()
  assert.equal(g.scene.children.length,0)
}
assert.equal(shapes.size,4)
console.log('Predators passed: four silhouettes, patrol, alert, leash, height, support, fleeing, three clock phases, 20/60/120 Hz, safe openings, interrupt and cleanup.')
