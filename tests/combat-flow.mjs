import assert from 'node:assert/strict'
import { c as create } from '../l-jxrfwNPrmWvy-v39.js'
import { dodgeArc, opening, strikeArc } from '../actors/combat-flow.js'
import { phasePlanFor, locomotionPlan, markerFor } from '../actors/silver-action-math.js'
import { departure } from '../vale/land.js'
import { i as start } from '../l-B6C_lui8DnNv.js'

function arena(hero=0, team=false, fps=60) {
  const events=[]
  const g=create({heroes:team?[hero,4]:[hero],emit:e=>events.push(e)})
  const p=g.players[0], target=g.enemies[0]
  Object.assign(p,{x:0,z:18,yaw:Math.PI})
  Object.assign(target,{x:0,z:16,hp:3000,maxHp:3000,poise:1000,maxPoise:1000,wait:4,home:{x:0,z:16}})
  for (const e of g.enemies.slice(1))e.hp=0
  const step=(input={})=>g.update(1/fps,[input])
  function until(check,input) {
    for(let i=0;i<fps*2;i++){if(check())return; step(i===0?input:{})}
    assert.ok(check(),'timed out '+[p.state,p.phase,p.combo,p.attack?.index,target.hp])
  }
  const pair=()=>{
    step({light:true})
    until(()=>p.attack?.landed)
    step({light:true})
    until(()=>p.combo===1&&p.attack?.landed)
  }
  return {g,p,target,step,events,pair,until}
}

for(const rate of [30,60,120,144]){
  const {p,target,step,events}=arena(0,false,rate)
  step({skill:true})
  const clips=new Set()
  for(let i=0;i<rate;i++){
    if(p.state==='skill'){
      const plan=phasePlanFor(p,0)
      clips.add(plan.clip)
      for(const hit of p.attack.hits){
        const h=phasePlanFor({...p,age:hit,phase:hit/p.duration},0)
        assert.ok(Math.abs(h.clipPhase-markerFor(0,h.clip))<1e-7)
      }
    }
    step()
  }
  assert.deepEqual([...clips],['cb_slash1','cb_slash2','cb_thrust','cb_slash3'])
  assert.deepEqual(events.filter(e=>e.type==='hit').map(e=>e.value),[26,28,31,41])
  assert.equal(target.hp,3000-126)
  assert.equal(target.poise,952)
  for(const curve of [dodgeArc,t=>strikeArc(t,{},0),t=>strikeArc(t,{fold:true},2)]){
    let sum=0
    for(let f=0;f<rate;f++){
      const dv=curve((f+1)/rate)-curve(f/rate)
      assert.ok(dv>=-1e-9);sum+=dv
    }
    assert.ok(Math.abs(sum-1)<1e-7)
  }
  const move=arena(0,false,rate)
  move.step({x:1,dodge:true})
  move.until(()=>move.p.state==='idle')
  assert.ok(Math.abs(move.p.x-3.42)<1e-6,move.p.x)
  for(let hero=0;hero<5;hero++){
    const {g,p,target,step,events,pair,until}=arena(hero,true,rate)
    pair()
    assert.equal(opening(p,g.enemies),target)
    assert.equal(opening(g.players[1],g.enemies),null)
    const saved=g.save()
    assert.ok(!JSON.stringify(saved).includes('linkLeft'))
    p.cd=6
    step({heavy:true})
    until(()=>p.state==='heavy')
    assert.equal(p.attack.fold,true)
    assert.equal(phasePlanFor(p,hero).clip,'cb_thrust')
    assert.equal(opening(p,g.enemies),null)
    const sta=p.sta,cd=p.cd
    until(()=>p.attack?.landed)
    assert.equal(p.sta,sta+10)
    assert.ok(cd-p.cd>1.5)
    assert.equal(events.filter(e=>e.type==='fold').length,1)
    assert.equal(target.poise,1000-36-74)
    assert.ok(!opening(create({save:saved}).players[0],g.enemies))
  }
}

for(const mode of ['third','late','dead','miss','dodged','switch','out','restart','whiff']) {
  const {g,p,target,step,events,pair,until}=arena(2)
  if(mode==='whiff'){
    target.x=target.home.x=10
    step({light:true})
    until(()=>p.attack?.index===1)
    target.x=target.home.x=0
    step({light:true})
    until(()=>p.combo===1&&p.attack?.landed)
    assert.equal(opening(p,g.enemies),null)
    continue
  }
  pair()
  if(mode==='third'){
    step({light:true})
    until(()=>p.combo===2&&p.attack?.landed)
  }
  if(mode==='late')for(let i=0;i<55;i++)step()
  if(mode==='dead')target.hp=0
  if(mode==='switch')p.lock=g.enemies[1]
  if(mode==='out')target.z=8
  if(mode==='restart')g.restart()
  if(mode==='dodged'){
    step({heavy:true,dodge:true,x:1})
    until(()=>p.state==='dodge')
  }
  if(mode==='miss'){
    step({heavy:true});until(()=>p.state==='heavy')
    target.z=target.home.z=9
    until(()=>p.state==='idle')
  }
  assert.equal(opening(p,g.enemies),null,mode)
  assert.ok(!events.some(e=>e.type==='fold'),mode)
}
const g=create({save:departure(start([0]))})
g.update(1/60,[{sprint:true,z:-1}])
const p=g.players[0]
assert.equal(p.groundSpeed,9.35)
assert.equal(locomotionPlan(p).groundSpeed,9.35)
console.log('Main combat: four real contacts, all five branches at 30/60/120/144 Hz, cancellation, co-op ownership, sprint and save/reset passed.')
