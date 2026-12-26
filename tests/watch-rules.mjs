import assert from 'node:assert/strict'
import { Omens, inside, mark } from '../pilgrimage/omens.js'
import { book, startChain, normalize, blessing, settle, chainZone, clock, model } from '../pilgrimage/chronicle.js'
import { Watch } from '../pilgrimage/watch.js'
import * as T from '../l-BkoRo2O1y41P.js'
const zero={x:0,z:0,yaw:0}
for(let z=0;z<3;z++){
  for(const pos of [zero,{x:-21,z:1,yaw:.42},{x:0,z:19,yaw:-.87}]){
    for(let turn=0;turn<3;turn++){
      const h=mark(z,pos,turn)
      assert.ok(inside(h,pos))
      if(z===0){
        assert.ok(!inside(h,{...pos,jumpHeight:.24}))
        assert.ok(!inside(h,{x:h.x+2.01*Math.cos(h.a),z:h.z-2.01*Math.sin(h.a)}))
      }
      if(z===1)assert.ok(!inside(h,{x:h.x,z:h.z-3.26}))
      if(z===2){
        assert.ok(!inside(h,{...h,x:h.x+2.79}))
        assert.ok(!inside(h,{...h,x:h.x-6.81}))
      }
    }
  }
  for(const hz of [20,60,120]){
    const scene=new T.a4(),o=new Omens(scene,{zone:z,depth:3,mod:3,mode:2},{zone:z,x:0,z:5})
    const noop=()=>{}
    let hits=0,foe=0
    const g={enemies:[{...zero,hp:1},{x:13,z:-3,hp:1}],flame:99,drop:{},sfx:{ui:noop,heavy:noop},vfx:{ring:noop,sparks:noop},damageUnit(){hits++},_damageEnemy(){foe++}}
    for(let k=0;k<hz*8;k++)o.tick(g,zero,1/hz,true)
    assert.equal(hits,0)
    assert.equal(o.sigil.visible,true)
    for(let k=0;k<hz*3;k++)o.tick(g,zero,1/hz,true)
    assert.equal(hits,1)
    assert.equal(foe,z===1?1:0)
    o.tick(g,zero,.1,false)
    assert.equal(o.h,null)
  }
}
{
  const d=normalize({}),t=Date.UTC(2026,11,27)
  function clear(week,bonus){
    const now=t+7*86400000*week
    const s=startChain(d,2,now)
    assert.equal(s.leg,0)
    assert.equal(s.mod,-1)
    assert.deepEqual([s.zone,chainZone(s.week,1),chainZone(s.week,2)],model(d,d.pick,now).chain.zones)
    let r=settle(d,{...s,time:10,hp:24,flasks:0,revived:true,ash:12},'win')
    assert.ok(r.next);assert.equal(r.banked,0)
    assert.equal(settle(d,s,'win'),null)
    assert.equal(settle(d,d.run,'win'),null)
    assert.equal(blessing(d,s.id,'brew'),false)
    assert.ok(blessing(d,r.next,'brew'))
    assert.equal(blessing(d,r.next,'brew'),false)
    assert.equal(d.run.flasks,1)
    assert.equal(d.run.ash,2)
    assert.equal(d.run.hp,24)
    assert.equal(d.run.revived,true)
    r=settle(d,{...d.run,time:30,ash:14},'win')
    assert.ok(blessing(d,r.next,'carry'))
    assert.equal(d.run.ash,14)
    r=settle(d,{...d.run,time:60,ash:26},'win')
    assert.equal(r.weekly,bonus)
    assert.equal(r.banked,91+bonus)
    assert.equal(d.chainWeek,clock(now).week)
    assert.equal(d.chainBest,60)
    assert.equal(d.run,null)
  }
  clear(0,90);clear(0,0);clear(1,90)
  assert.equal(d.chainCount,3)
  assert.equal(d.lastDaily,'')
  assert.deepEqual(d.weekZones,[])
  const r=startChain(d,1,t)
  assert.equal(settle(d,{...r,ash:19},'death').dropped,19)
  assert.equal(d.run,null)
  assert.equal(d.lost.zone,r.zone)
}
{
  const g=Object.create(Watch.prototype)
  const hero={...zero,hp:100}
  Object.assign(g,{units:[hero],activeIdx:0,run:{mode:2,equipped:[3]},enemies:[{...zero,hp:1}],flame:1,siege:4,nextSiege:10,
    waveActive:true,finishLeft:0,toast:()=>{},omen:{tick(){}},finish(v){this.finished=v}})
  g._advanceEncounter(.5)
  assert.equal(g.finished,'death')
  assert.equal(g.failure,'灯芯熄灭')
  hero.hp=0;g._lastStand(hero);assert.equal(hero.hp,1)
  hero.hp=0;g._lastStand(hero);assert.equal(hero.hp,0)
}
console.log('All hazard boundaries, omen clocks, flame failure, one-life charm, chained checkpoints and week exclusivity passed.')
