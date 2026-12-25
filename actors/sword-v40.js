// V40 compatibility sampler retained only for synchronized before/after review.
// The short Dragonfall rig has no clavicles. Match the direction of each segment
// in chest space, leaving roll, grips and all world-space blade targets intact.
import {a1 as Quaternion,V as Vector} from '../l-BkoRo2O1y41P.js'
import {clips} from './sword-frames.js'

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const smooth=x=>(x=clamp(x,0,1))*x*(3-2*x)
const light=[clips.cut,clips.back,clips.finish]
const styles=[.81,.9,1,.94]

export function legacySwordMotion(id,hip,chest,head,arms){
  const target=new Vector(),axis=new Vector(),rot=new Quaternion(),local=new Quaternion()
  const row=new Float32Array(20)
  function steer(joint,offset,weight){
    target.fromArray(row,offset).normalize()
    axis.set(0,-1,0).applyQuaternion(joint.quaternion)
    const angle=axis.angleTo(target)
    if(angle<.0001)return
    rot.setFromUnitVectors(axis,target).multiply(joint.quaternion)
    // At opposed directions there is no unique swing axis. Leave that part
    // to the authored pose instead of snapping to the opposite side.
    joint.quaternion.slerp(rot,weight*Math.min(1,1.53/angle)*smooth((Math.PI-angle)/1.4))
  }
  return function(a,hit){
    const {state,combo=0}=a
    const hurt=state==='hurt',block=state==='parry'
    const clip=hurt?clips.recoil:block?clips.guard:state==='light'?light[combo]:
      state==='heavy'?a.attack?.reverse?clips.dash:clips.cleave:null
    if(!clip)return

    const phase=clamp(a.realPhase??a.phase??0,0,1)
    const marker=block?.2:hurt?.32:clamp(hit,.1,.9)
    const u=(phase-marker)/(phase<marker?marker:1-marker)
    const f=clip.frames
    const index=clip.hit+(u<0?u*clip.hit:(f.length-1-clip.hit)*u*(.54+.46*u))
    const k=Math.min(f.length-2,Math.floor(index))
    for(let j=0;j<row.length;j++){
      row[j]=(f[k][j]+(f[k+1][j]-f[k][j])*(index-k))*.001
    }
    const w=styles[id]*smooth(phase/(hurt?.13:.22))*smooth((1-phase)/.29)
    const body=w*(hurt?.21:block?.36:.43)
    const oldYaw=hip.rotation.y+chest.rotation.y
    hip.rotation.x+=body*clamp(row[0],-.55,.58)*.53
    hip.rotation.y+=body*(clamp(row[1],-1.15,1.15)-hip.rotation.y)
    hip.rotation.z+=body*row[2]*.66
    chest.rotation.x+=body*(row[3]-.33-chest.rotation.x*.45)
    chest.rotation.y+=body*(row[4]-chest.rotation.y)*.65
    chest.rotation.z+=body*row[5]
    head.rotation.y-=.72*(hip.rotation.y+chest.rotation.y-oldYaw)
    head.rotation.x-=body*(row[3]-.33)*.48
    for(let i=0;i<2;i++){
      const {upper,lower}=arms[i],offset=6+7*i
      const alpha=w*(hurt?.38:block?.55:id===0&&i===1?.33:.64)
      steer(upper,offset,alpha)
      lower.rotation.x+=(-row[offset+6]-lower.rotation.x)*alpha
      local.copy(lower.quaternion)
      lower.quaternion.premultiply(upper.quaternion)
      steer(lower,offset+3,alpha*.66)
      lower.quaternion.premultiply(rot.copy(upper.quaternion).invert())
      // Limit out-of-plane motion of the hinge on short, tightly bent arms.
      lower.quaternion.slerp(local,.42)
    }
  }
}
