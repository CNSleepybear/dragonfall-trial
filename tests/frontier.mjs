import assert from 'node:assert/strict'
import { book, normalize, clock, startRun, checkpoint, settle } from '../pilgrimage/chronicle.js'
import { claim, fall, recover, unlock, nextCycle, huntReward, echoReward, normalizeWild, order } from '../pilgrimage/frontier.js'
import { forgeAction, statsFor } from '../pilgrimage/forge.js'
import { Wild } from '../pilgrimage/wild.js'
import { Watch } from '../pilgrimage/watch.js'
import { ground } from '../pilgrimage/land44-ground.js'
import { SILVER_ROSTER } from '../silver/roster.js'

const then=Date.UTC(2026,11,26,19,59,59),a=clock(then),b=clock(then+1000)
assert.notEqual(a.day,b.day)
const two=normalizeWild({drop:{x:-999,z:0,amount:100},slain:[0,0,1,2,3,'x'],gate:true,won:true,hunts:[]})
assert.deepEqual(two.slain,[0,1,2])
assert.ok(!two.drop&&!two.gate&&!two.won)
const d=normalize({pick:{hero:2},forge:{dust:500}})
for(let hero=0;hero<5;hero++){
  for(const n of [0,2,4,6])assert.ok(forgeAction(d,hero,'learn',n).ok)
  const kit=statsFor(d,hero)
  const r=structuredClone(startRun(d,{hero,mode:0,zone:1},then))
  assert.deepEqual(r.kit,kit)
  assert.ok(forgeAction(d,hero,'reset').ok)
  assert.deepEqual(normalize(d).run.kit,kit)
  r.route.push(0)
  assert.ok(checkpoint(d,r))
  assert.deepEqual(d.run.kit,kit)
}
const pending=structuredClone(d.run)
assert.equal(claim(d,'boss',3,0),'')
for(let i=0;i<3;i++){
  for(const source of ['clue','cache','elite']){
    assert.ok(claim(d,source,i,1))
    assert.ok(!claim(d,source,i,1))
  }
  for(const day of [a.day,b.day]){
    const c={id:i,slot:2-i,oath:true}
    assert.ok(huntReward(d,day,0,c))
    const f=structuredClone(d.forge),loot=f.bag.at(-1)
    assert.deepEqual([loot.family,loot.slot,loot.tier],[i,2-i,2])
    huntReward(d,day,1,c)
    assert.deepEqual(d.forge,f)
  }
}
assert.ok(unlock(d.wild,order(d.wild)))
assert.ok(claim(d,'boss',3,1))
assert.ok(echoReward(d,a.day,1,17))
const initial=d.forge.dust
echoReward(d,a.day,2,9)
assert.equal(d.wild.record,900)
assert.equal(d.forge.dust,initial)
echoReward(d,b.day,2,10)
assert.equal(d.forge.dust,initial+12)
assert.ok(nextCycle(d))
assert.deepEqual(d.wild.hunts,[b.day,b.day,b.day])
assert.equal(d.wild.lastEcho,b.day)
assert.deepEqual(d.run,pending)
settle(d,pending,'leave')
assert.equal(d.wild.cycle,2)
d.wild.carried=19
const spot={x:85,z:21}
fall(d.wild,spot)
assert.equal(recover(d.wild,{x:7,z:4}),false)
assert.ok(recover(d.wild,spot))
assert.equal(recover(d.wild,spot),false)
fall(d.wild,spot)
fall(d.wild,{x:4,z:3})
assert.equal(d.wild.drop,null)

// Same-day actions on stale pages may not overwrite the newer expedition.
const save=book(),old=Object.assign(Object.create(Wild.prototype),{save,wild:save.read().wild,run:{ash:0},runTime:1,keys:new Set()})
const current=save.read();current.wild.mark++;save.write(current)
let closed=false
globalThis.document={getElementById:id=>({close:()=>{if(id==='field-book')closed=true}})}
assert.ok(!old.change(data=>claim(data,'clue',0,1)))
assert.ok(closed&&old.mode==='stale')
assert.deepEqual(save.read().wild.clues,[])

const noop=()=>{},fx=new Proxy({},{get:()=>noop})
function awakened(i){
  const data=normalize({forge:{dust:100}})
  for(const n of [0,1,3,5])assert.ok(forgeAction(data,i,'learn',n).ok)
  const run=startRun(data,{hero:i},then)
  const u={idx:i,x:0,z:0,profile:SILVER_ROSTER[i],onField:true,isPlayer:true,actor:fx,sta:50,maxSta:100,
    buffParry:0,buffReprisal:0,inv:0,hp:47,maxHp:100,skillCd:6,flasks:1,shield:0}
  const e={hp:90,poise:5,maxPoise:100,x:1,z:0,slowT:0,state:'chase',kind:'knight',model:{height:1}}
  const g=Object.assign(Object.create(Watch.prototype),{units:[u],activeIdx:0,run,kit:run.kit,
    mode:'playing',enemies:[e],stats:{parries:0,perfectDodges:0},vfx:fx,sfx:fx,addFloat:noop,
    _impact:noop,world:{lamps:[{},{},{}]},pendingSkills:[],gearVolleys:[]})
  return {g,u,e}
}
{
  const {g,u,e}=awakened(0)
  u.inv=.28;u.dodgeT=.31;g.damageUnit(u,10)
  assert.equal(e.slowT,2);assert.ok(u.skillCd<6)
}
{
  const {g,u}=awakened(1)
  u.parryT=.14;g.damageUnit(u,10)
  assert.equal(u.shield,32);assert.equal(u.hp,51)
}
{
  const {g,u,e}=awakened(2)
  const nearby={...e,x:4},outside={...e,x:8}
  g.enemies.push(nearby,outside)
  g._damageEnemy(e,10,20,u)
  assert.equal(nearby.burnOwner,u);assert.equal(nearby.burnT,3.4)
  assert.ok(!outside.burnT)
}
{
  const {g,u}=awakened(3)
  g.enemies=[]
  g._castSkillBurst(u,1)
  assert.equal(g.gearVolleys[0].left,16)
}
{
  const {g,u}=awakened(4)
  assert.ok(g.tryPotion(u))
  assert.equal(u.shield,26)
}
{
  const {g,u,e}=awakened(3)
  Object.setPrototypeOf(g,Wild.prototype)
  g.world.ground=ground
  Object.assign(u,{x:-75,z:-31})
  Object.assign(e,{x:-63,z:-26,eco:{id:0,role:'elite',engaged:false}})
  g._damageEnemy(e,38,14,u)
  assert.equal(e.hp,90,'no damage from out-of-bounds high ground')
}
console.log('Field saves, rollover, targeted hunt drops, death marks, tab conflict and all five awakening effects passed.')
