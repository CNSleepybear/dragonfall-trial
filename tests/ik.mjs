import assert from 'node:assert/strict'
import {V as Vec} from '../l-BkoRo2O1y41P.js'
import {solveTwoBone} from '../actors/sword.js'
const lengths=[[.28,.24],[.277,.242],[.26,.24],[.29,.25]]
for(const[upperLength,lowerLength]of lengths){
 const state={ikPole:new Vec(),ikValid:false}
 for(const[target,hint]of[[[0,-1,0],[0,-1,0]],[[0,-.8,-.2],[0,-.35,-.94]],[[.35,-.8,.2],[-.2,-.6,.77]]]){
  const targetV=new Vec(...target).normalize(),hintV=new Vec(...hint).normalize(),upper=new Vec(),lower=new Vec()
  const out=solveTwoBone(targetV,hintV,upperLength,lowerLength,state,upper,lower)
  const elbow=upper.clone().multiplyScalar(upperLength),wrist=elbow.clone().addScaledVector(lower,lowerLength)
  assert.ok(wrist.distanceTo(out.wrist)<1e-8,'Solved wrist matches the two measured segments')
  assert.ok(Math.abs(upper.length()-1)<1e-8&&Math.abs(lower.length()-1)<1e-8,'Normalized segment directions')
  assert.ok(Number.isFinite(out.wrist.x+out.wrist.y+out.wrist.z),'Finite wrist target')
  const reach=out.wrist.length();assert.ok(reach<=(upperLength+lowerLength)*.992+1e-8,'No hyperextended unreachable wrist')
  assert.ok(Math.abs(elbow.length()-upperLength)<1e-8,'Upper segment keeps its measured length')
 }
 const upper=new Vec(),lower=new Vec(),full=solveTwoBone(new Vec(0,-1,0),new Vec(0,-1,0),upperLength,lowerLength,state,upper,lower)
 assert.ok(Math.abs(full.wrist.length()-(upperLength+lowerLength)*.992)<1e-8,'Full extension is capped before the singular straight chain')
 assert.ok(upper.dot(lower)<.9999,'Elbow retains a physical bend at maximum reach')
}
const state={ikPole:new Vec(),ikValid:false};let previous=null
for(let i=0;i<24;i++){
 const target=new Vec(.2,-1,.1).normalize(),hint=new Vec(.1,-.7,.2+i*.003).normalize(),out=solveTwoBone(target,hint,.28,.24,state)
 if(previous)assert.ok(out.pole.dot(previous)>.98,'Pole plane cannot flip between neighbouring frames')
 previous=out.pole.clone()
}
console.log('Two-bone wrist reach, measured lengths, elbow bend and pole continuity passed for all four rigs.')
