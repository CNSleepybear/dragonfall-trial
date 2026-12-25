// Focused retargeting regression: neutral rigs and rotated, anatomically sized rigs.
import assert from 'node:assert/strict'
import {G as Group} from '../l-BkoRo2O1y41P.js'
import {swordMotion,toggleSword} from '../actors/sword.js'

const actions=[
  ['light',0,false],['light',1,false],['light',2,false],
  ['heavy',0,false],['heavy',0,true],['parry',0,false],['hurt',0,false]
]
let globalMax=0,globalLabel='',maxShoulder=0
for(let hero=0;hero<4;hero++)for(const articulated of [false,true]){
  let heroMax=0
  for(const [state,combo,reverse] of actions){
    const hip=new Group(),chest=new Group(),head=new Group()
    const arms=[-1,1].map(side=>{
      const upper=new Group(),lower=new Group(),hand=new Group()
      if(articulated){
        upper.position.set(side*.17,.04,0)
        lower.position.set(0,-.28,.015)
        hand.position.set(0,-.24,0)
        upper.rotation.set(.08,side*.04,side*-.16)
        lower.rotation.set(-.32,0,side*.04)
        hand.rotation.set(.04,0,side*.03)
      }
      return {upper,lower,hand}
    })
    const joints=[hip,chest,head,...arms.flatMap(arm=>[arm.upper,arm.lower,arm.hand])]
    const rest=joints.map(joint=>joint.quaternion.clone())
    const restY=arms.map(arm=>arm.upper.position.y)
    const apply=swordMotion(hero,hip,chest,head,arms)
    let last
    for(let frame=0;frame<=120;frame++){
      joints.forEach((joint,index)=>joint.quaternion.copy(rest[index]))
      apply({state,combo,attack:{reverse},phase:frame/120},.38)
      arms.forEach((arm,index)=>{
        const offset=Math.abs(arm.upper.position.y-restY[index])
        maxShoulder=Math.max(maxShoulder,offset)
        assert.ok(offset<=.0120001,`Virtual clavicle limit: ${offset}`)
        if(frame===0||frame===120)assert.ok(offset<1e-6,'Clavicle endpoint restore')
      })
      joints.forEach((joint,index)=>{
        assert.ok(Number.isFinite(joint.quaternion.x+joint.quaternion.y+joint.quaternion.z+joint.quaternion.w))
        assert.ok(Math.abs(joint.quaternion.length()-1)<1e-5,'Normalized quaternion')
        if(frame===0||frame===120){
          assert.ok(joint.quaternion.angleTo(rest[index])<1e-5,`${state} endpoint joint ${index}`)
        }
        if(last){
          const angle=joint.quaternion.angleTo(last[index])
          const label=`hero ${hero} ${articulated?'articulated':'neutral'} ${state}/${combo} frame ${frame} joint ${index}`
          assert.ok(angle<.38,`${label}: ${angle}`)
          if(angle>heroMax)heroMax=angle
          if(angle>globalMax){globalMax=angle;globalLabel=label}
        }
      })
      last=joints.map(joint=>joint.quaternion.clone())
    }
    apply({state:'idle',combo:0,attack:{},phase:0},.38)
    arms.forEach((arm,index)=>assert.ok(Math.abs(arm.upper.position.y-restY[index])<1e-6,'Neutral clavicle restore'))
  }
  console.log(`Hero ${hero} ${articulated?'articulated':'neutral'} max joint step: ${heroMax.toFixed(4)} rad`)
}
assert.ok(maxShoulder>.001,'Virtual clavicle was exercised')
{
  const hip=new Group(),chest=new Group(),head=new Group()
  const arms=[{upper:new Group(),lower:new Group(),hand:new Group()},{upper:new Group(),lower:new Group(),hand:new Group()}]
  arms.forEach((arm,index)=>{arm.lower.position.set(0,-.28,0);arm.hand.position.set(0,-.24,0);arm.upper.position.y=.04+index*.01})
  const restY=arms.map(arm=>arm.upper.position.y),apply=swordMotion(2,hip,chest,head,arms)
  apply({state:'heavy',combo:0,attack:{},phase:.5},.38)
  assert.equal(toggleSword(),0)
  apply({state:'heavy',combo:0,attack:{},phase:.5},.38)
  arms.forEach((arm,index)=>assert.ok(Math.abs(arm.upper.position.y-restY[index])<1e-6,'V39 clavicle restore'))
  assert.equal(toggleSword(),1)
  apply({state:'heavy',combo:0,attack:{},phase:.5},.38)
  arms.forEach((arm,index)=>assert.ok(Math.abs(arm.upper.position.y-restY[index])<1e-6,'V40 clavicle restore'))
  assert.equal(toggleSword(),2)
}
console.log(`Sword retarget endpoints, bind offsets and continuity passed. Worst: ${globalMax.toFixed(4)} rad (${globalLabel}). Max clavicle: ${maxShoulder.toFixed(4)} m.`)
