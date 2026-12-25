// Final local-space continuity guard, followed by the caller's weapon correction.
export function jointContinuity(arms){
 const previous=arms.map(arm=>({upper:arm.upper.quaternion.clone(),lower:arm.lower.quaternion.clone()}));let ready=false
 return dt=>{
  if(!(dt>0))return;if(dt>.14)ready=false
  for(let i=0;i<arms.length;i++){const arm=arms[i],last=previous[i]
   if(ready)for(const part of['upper','lower']){const joint=arm[part],prior=last[part],step=joint.quaternion.angleTo(prior);if(step>.34)joint.quaternion.rotateTowards(prior,step-.34)}
   last.upper.copy(arm.upper.quaternion);last.lower.copy(arm.lower.quaternion)
  }
  ready=true
 }
}
