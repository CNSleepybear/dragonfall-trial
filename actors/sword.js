// Retarget the CC0 source rig without copying its bind pose onto the actors.
// Segment directions and the elbow plane live in chest space. Both arm joints
// are blended in that same space, so the shoulder cannot twist the forearm's
// reference frame between samples. Weapon targets remain owned by movement.
import {a1 as Quaternion,V as Vector,ar as Euler,f as Matrix4} from '../l-BkoRo2O1y41P.js'
import {clips} from './sword-frames.js'
import {legacySwordMotion} from './sword-v40.js'

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const smooth=x=>(x=clamp(x,0,1))*x*(3-2*x)
const light=[clips.cut,clips.back,clips.finish]
const styles=[.81,.9,1,.94]
let version=2
// Local to the replay page: V39 authored pose → V40 sampler → V41 retargeter.
// This never changes a save or playback inputs.
export function toggleSword(){
  version=(version+1)%3
  return version
}

// Analytic wrist-target/pole-plane IK. The solver only changes directions;
// segment lengths and the downstream weapon correction remain authoritative.
const ikWrist=new Vector(),ikDirection=new Vector(),ikPlane=new Vector(),ikBend=new Vector(),ikElbow=new Vector()
export function solveTwoBone(target,hint,upperLength,lowerLength,state,upper=new Vector(),lower=new Vector()){
 const wrist=ikWrist.copy(target).multiplyScalar(upperLength).addScaledVector(hint,lowerLength),raw=wrist.length()
 const minReach=Math.abs(upperLength-lowerLength)+.001*(upperLength+lowerLength),maxReach=(upperLength+lowerLength)*.992
 let distance=clamp(raw,minReach,maxReach)
 const direction=ikDirection.copy(raw>1e-8?wrist:target).normalize()
 wrist.copy(direction).multiplyScalar(distance)
 distance=wrist.length();direction.copy(wrist).normalize()
 ikPlane.crossVectors(target,hint)
 if(ikPlane.lengthSq()<1e-8){
   if(state.ikValid)ikPlane.copy(state.ikPole)
   else{ikPlane.set(0,0,1).addScaledVector(direction,-direction.z);if(ikPlane.lengthSq()<1e-8)ikPlane.set(1,0,0)}
 }
 ikPlane.normalize();if(state.ikValid&&ikPlane.dot(state.ikPole)<0)ikPlane.negate()
 if(state.poleFilter&&state.ikValid)ikPlane.lerp(state.ikPole,state.poleFilter).normalize()
 state.ikPole.copy(ikPlane);state.ikValid=true
 ikBend.crossVectors(direction,ikPlane).normalize();if(ikBend.dot(target)<0)ikBend.negate()
 const angle=Math.acos(clamp((upperLength*upperLength+distance*distance-lowerLength*lowerLength)/(2*upperLength*distance),-1,1))
 upper.copy(direction).multiplyScalar(Math.cos(angle)).addScaledVector(ikBend,Math.sin(angle)).normalize()
 ikElbow.copy(upper).multiplyScalar(upperLength);lower.copy(wrist).sub(ikElbow).normalize()
 return {upper,lower,wrist,pole:state.ikPole}
}
function refinedSwordMotion(id,hip,chest,head,arms){
  const target=new Vector(),hint=new Vector(),a=new Vector(),b=new Vector()
  const swing=new Quaternion(),twist=new Quaternion(),delta=new Quaternion()
  const euler=new Euler(),row=new Float32Array(20)
  const restFrame=new Matrix4(),currentFrame=new Matrix4(),frameX=new Vector(),frameY=new Vector(),frameZ=new Vector()
  const headRest=head.quaternion.clone(),headDelta=new Quaternion(),headTarget=new Quaternion()
  const chestRest=chest.quaternion.clone(),chestDelta=new Quaternion(),chestTarget=new Quaternion()
  // Capture bind directions in the same chest frame as the baked source data.
  // Tests and lightweight rigs can omit concrete bone lengths; their traditional
  // down-axis is a safe fallback and keeps the retargeter independently testable.
  const rigs=arms.map(arm=>{
    const upper=arm.upper.quaternion.clone(),lower=arm.lower.quaternion.clone()
    const u=arm.lower.position.lengthSq()>1e-8?arm.lower.position.clone():new Vector(0,-1,0)
    const l=arm.hand?.position.lengthSq()>1e-8?arm.hand.position.clone():new Vector(0,-1,0)
    const upperLength=arm.lower.position.lengthSq()>1e-8?arm.lower.position.length():.28
    const lowerLength=arm.hand?.position.lengthSq()>1e-8?arm.hand.position.length():.24
    const localUpper=u.normalize(),localLower=l.normalize()
    return {
      upper:upper.clone(),lower:upper.clone().multiply(lower),restLower:lower.clone(),localUpper,localLower,upperLength,lowerLength,restHand:arm.hand?.quaternion.clone()||new Quaternion(),
      upperDir:localUpper.clone().applyQuaternion(upper).normalize(),
      lowerDir:localLower.clone().applyQuaternion(lower).applyQuaternion(upper).normalize()
    }
  })
  const poses=arms.map(()=>({
    upper:new Quaternion(),lower:new Quaternion(),baseUpper:new Quaternion(),
    baseLower:new Quaternion(),blendUpper:new Quaternion(),blendLower:new Quaternion(),
    previousUpper:new Quaternion(),previousLower:new Quaternion(),ikUpper:new Vector(),ikLower:new Vector(),
    previousBaseUpper:new Quaternion(),previousBaseLower:new Quaternion(),previousBlendUpper:new Quaternion(),previousBlendLower:new Quaternion(),valid:false,settled:false,ikValid:false,ikPole:new Vector(),
    previousLocalUpper:new Quaternion(),previousLocalLower:new Quaternion(),localValid:false,
    shoulder:0,lastY:NaN
  }))
  function flip(q){q.set(-q.x,-q.y,-q.z,-q.w)}
  function align(q,reference){if(q.dot(reference)<0)flip(q)}
  function nlerp(base,target,weight,out){
    out.set(base.x+(target.x-base.x)*weight,base.y+(target.y-base.y)*weight,
      base.z+(target.z-base.z)*weight,base.w+(target.w-base.w)*weight).normalize()
  }
  // Map both the segment and the bend plane. A single swing rotation leaves the
  // elbow roll underdetermined; the second vector removes that ambiguity. Near
  // full extension the plane is ill-defined, so retain the stable swing only.
  function frame(main,hint,out){
    frameY.copy(main).normalize();frameX.copy(hint).addScaledVector(frameY,-frameX.dot(frameY))
    if(frameX.lengthSq()<1e-8){frameX.set(0,0,1).addScaledVector(frameY,-frameY.z);if(frameX.lengthSq()<1e-8)frameX.set(1,0,0)}
    frameX.normalize();frameZ.crossVectors(frameX,frameY).normalize()
    return out.makeBasis(frameX,frameY,frameZ)
  }
  function orient(restMain,restHint,restRotation,main,plane,confidence,out){
    swing.setFromUnitVectors(restMain,main)
    a.copy(restHint).applyQuaternion(swing);a.addScaledVector(main,-a.dot(main))
    b.copy(plane).addScaledVector(main,-plane.dot(main))
    if(a.lengthSq()>=1e-6&&b.lengthSq()>=1e-6){a.normalize();b.normalize();b.lerp(a,1-confidence).normalize()}
    frame(restMain,restHint,restFrame);frame(main,b,currentFrame)
    restFrame.invert();currentFrame.multiply(restFrame)
    return out.setFromRotationMatrix(currentFrame).multiply(restRotation)
  }
  function restore(){
    for(let i=0;i<arms.length;i++){
      const pose=poses[i],upper=arms[i].upper
      if(pose.shoulder&&Math.abs(upper.position.y-pose.lastY)<1e-6)upper.position.y-=pose.shoulder
      pose.shoulder=0;pose.lastY=NaN
    }
  }
  const apply=function(action,hit){
    const {state,combo=0}=action
    const hurt=state==='hurt',block=state==='parry'
    const clip=hurt?clips.recoil:block?clips.guard:state==='light'?light[combo]:
      state==='heavy'?action.attack?.reverse?clips.dash:clips.cleave:null
    if(!clip){restore();if(state==='dead'){
      const settle=smooth((clamp(action.realPhase??action.phase??0,0,1)-.10)/.50)
      for(let i=0;i<arms.length;i++){arms[i].upper.quaternion.slerp(rigs[i].upper,settle);arms[i].lower.quaternion.slerp(rigs[i].restLower,settle)}
    }return}

    // Match contact in simulation time. The source recovery decelerates after
    // the hit instead of being played at one constant, mechanically linear rate.
    const phase=clamp(action.realPhase??action.phase??0,0,1)
    const marker=block?.2:hurt?.32:clamp(hit,.1,.9)
    const u=(phase-marker)/(phase<marker?marker:1-marker)
    const f=clip.frames
    const index=clip.hit+(u<0?u*clip.hit:(f.length-1-clip.hit)*u*(.54+.46*u))
    const k=Math.min(f.length-2,Math.floor(index))
    // Preserve the proven contact timing. Curve resampling was also tested,
    // but its extra shoulder speed at the heavy contact was not shippable.
    for(let j=0;j<row.length;j++)row[j]=(f[k][j]+(f[k+1][j]-f[k][j])*(index-k))*.001
    const w=styles[id]*smooth(phase/(hurt?.13:.22))*smooth((1-phase)/.29)
    const body=w*(hurt?.21:block?.36:.43)*(id===1&&state==='heavy'?.45:1)

    // Pelvis and rib cage remain additive to foot placement and combat weight.
    // Quaternion composition avoids changing Euler order halfway through a cut.
    const oldYaw=hip.rotation.y+chest.rotation.y
    delta.setFromEuler(euler.set(clamp(row[0],-.55,.58)*.53,clamp(row[1],-1.15,1.15),row[2]*.66,'YXZ'))
    hip.quaternion.slerp(delta.multiply(hip.quaternion),body)
    delta.setFromEuler(euler.set(row[3]-.33,row[4],row[5],'YXZ'))
    chest.quaternion.slerp(delta.multiply(chest.quaternion),body*.65)
    head.rotation.y-=.72*(hip.rotation.y+chest.rotation.y-oldYaw)
    head.rotation.x-=body*(row[3]-.33)*.48

    for(let i=0;i<2;i++){
      const {upper,lower}=arms[i],offset=6+7*i,rig=rigs[i],pose=poses[i]
      const currentY=upper.position.y
      const baseY=Math.abs(currentY-pose.lastY)<1e-6?currentY-pose.shoulder:currentY
      const alpha=w*(hurt?.38:block?.55:id===0&&i===1?.33:id===3&&state==='heavy'?.94:.72)
      target.fromArray(row,offset).normalize()
      hint.fromArray(row,offset+3).normalize()
      if(state==='heavy'&&(id===0||id===1)){
        target.y=Math.min(target.y,id===1?.56:.72);hint.y=Math.min(hint.y,id===1?.68:.82)
        target.normalize();hint.normalize()
      }
      if(id===3&&state==='heavy'&&i===0){target.y=Math.max(target.y,.72);hint.y=Math.max(hint.y,.42);target.x-=.18;hint.x-=.16;target.z-=.34;hint.z-=.38;target.normalize();hint.normalize()}
      const confidence=smooth((row[offset+6]-.06)/.22)
      pose.poleFilter=id===1&&state==='heavy'?.82:0
      solveTwoBone(target,hint,rig.upperLength,rig.lowerLength,pose,pose.ikUpper,pose.ikLower)
      target.copy(pose.ikUpper);hint.copy(pose.ikLower)
      orient(rig.upperDir,rig.lowerDir,rig.upper,target,hint,confidence,pose.upper)
      orient(rig.lowerDir,rig.upperDir,rig.lower,hint,target,confidence,pose.lower)
      pose.baseUpper.copy(upper.quaternion)
      pose.baseLower.copy(upper.quaternion).multiply(lower.quaternion)
      // There is no stable minimal swing axis at a fully opposed direction.
      // Fade that authored roll near the singularity instead of snapping the
      // shoulder through pi; away from it, retain the complete two-vector pose.
      a.copy(rig.localUpper).applyQuaternion(pose.baseUpper)
      b.copy(rig.localLower).applyQuaternion(pose.baseLower)
      const upperAngle=a.angleTo(target),lowerAngle=b.angleTo(hint)
      const angle=Math.max(upperAngle,lowerAngle)
      const weight=alpha*Math.min(1,1.58/angle)*smooth((Math.PI-angle)/1.4)
      // A short virtual clavicle follows arm elevation without changing bone
      // lengths. The offset is removed before V39/V40 or a neutral state.
      const raise=clamp(target.y-rig.upperDir.y,-.3,1)
      pose.shoulder=weight*(id===0?.008:.006)*raise
      upper.position.y=baseY+pose.shoulder;pose.lastY=upper.position.y
      // A fresh shortest-path slerp can exchange branches when base and target
      // pass through 90 degrees. Preserve both quaternion hemispheres across
      // samples, then nlerp: q and -q are equal poses, but not equal blend paths.
      if(pose.valid){
        align(pose.baseUpper,pose.previousBaseUpper);align(pose.baseLower,pose.previousBaseLower)
        align(pose.upper,pose.previousUpper);align(pose.lower,pose.previousLower)
      }else{
        align(pose.upper,pose.baseUpper);align(pose.lower,pose.baseLower)
        pose.valid=true
      }
      pose.previousBaseUpper.copy(pose.baseUpper);pose.previousBaseLower.copy(pose.baseLower)
      pose.previousUpper.copy(pose.upper);pose.previousLower.copy(pose.lower)
      nlerp(pose.baseUpper,pose.upper,weight,pose.blendUpper)
      nlerp(pose.baseLower,pose.lower,weight,pose.blendLower)
      if(pose.settled){
        align(pose.blendUpper,pose.previousBlendUpper);align(pose.blendLower,pose.previousBlendLower)
        const upperStep=pose.blendUpper.angleTo(pose.previousBlendUpper),lowerStep=pose.blendLower.angleTo(pose.previousBlendLower)
        if(upperStep>.34)pose.blendUpper.slerp(pose.previousBlendUpper,1-.34/upperStep)
        if(lowerStep>.34)pose.blendLower.slerp(pose.previousBlendLower,1-.34/lowerStep)
      }else pose.settled=true
      pose.previousBlendUpper.copy(pose.blendUpper);pose.previousBlendLower.copy(pose.blendLower)
      upper.quaternion.copy(pose.blendUpper)
      lower.quaternion.copy(pose.blendUpper).invert().multiply(pose.blendLower)
      if(id===0&&state==='heavy'&&i===0&&arms[i].hand)arms[i].hand.quaternion.slerp(rig.restHand,.82*smooth(phase/.16)*smooth((1-phase)/.24))
      if(pose.localValid){
        const upperStep=upper.quaternion.angleTo(pose.previousLocalUpper),lowerStep=lower.quaternion.angleTo(pose.previousLocalLower)
        if(upperStep>.32)upper.quaternion.slerp(pose.previousLocalUpper,1-.32/upperStep)
        if(lowerStep>.32)lower.quaternion.slerp(pose.previousLocalLower,1-.32/lowerStep)
      }else pose.localValid=true
      pose.previousLocalUpper.copy(upper.quaternion);pose.previousLocalLower.copy(lower.quaternion)
    }
    const guard=smooth(phase/.14)*smooth((1-phase)/.2)
    // Keep the rib cage reachable before constraining the head it carries.
    chestDelta.copy(chestRest).invert().multiply(chest.quaternion)
    euler.setFromQuaternion(chestDelta,'YXZ')
    const pitch=id===1?[-.22,.26]:[-.48,.52],yaw=id===1?.28:.58,roll=id===1?.18:.38
    euler.set(clamp(euler.x,pitch[0],pitch[1]),clamp(euler.y,-yaw,yaw),clamp(euler.z,-roll,roll),'YXZ')
    chestTarget.copy(chestRest).multiply(chestDelta.setFromEuler(euler))
    chest.quaternion.slerp(chestTarget,guard)
    // The rig has no Neck bone. Constrain Head in its Chest-local, rest-relative frame.
    headDelta.copy(headRest).invert().multiply(head.quaternion)
    euler.setFromQuaternion(headDelta,'YXZ')
    const headPitch=id===1?[-.24,.28]:[-.50,.58],headYaw=id===1?.32:.66,headRoll=id===1?.20:.42
    euler.set(clamp(euler.x,headPitch[0],headPitch[1]),clamp(euler.y,-headYaw,headYaw),clamp(euler.z,-headRoll,headRoll),'YXZ')
    headTarget.copy(headRest).multiply(headDelta.setFromEuler(euler))
    head.quaternion.slerp(headTarget,guard)
    if(id===0&&(state==='light'||state==='heavy')){
      const tuck=smooth(phase/.16)*smooth((1-phase)/.24)
      chest.rotation.x+=.065*tuck;head.rotation.x+=.105*tuck
    }
  }
  apply.restore=restore
  return apply
}

export function swordMotion(id,hip,chest,head,arms){
  const previous=legacySwordMotion(id,hip,chest,head,arms)
  const refined=refinedSwordMotion(id,hip,chest,head,arms)
  return function(action,hit){
    if(version===2){refined(action,hit);return}
    refined.restore()
    if(version===1)previous(action,hit)
  }
}
