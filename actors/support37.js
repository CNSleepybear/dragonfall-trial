import {timing} from './load37.js'
const {min,max,sin,cos,hypot,PI}=Math
const sat=x=>min(1,max(0,x))
function ramp(a,b,t){const x=sat((t-a)/(b-a));return x*x*(3-2*x)}
function blend(a,b,u){return a+(b-a)*u}
function sample(v,x){const i=min(199,x|0);return blend(v[i],v[i+1],x-i)}
// The simulation owns displacement, stamina, hit activation and camera impulses.
// The two contacts are stored in ground space. Do not integrate delta from a
// previous frame while seeking the replay or when a cut crosses the origin.
export function contactPass(id,root,body,hip,chest,head,feet,style){
 const factor=[.8,.74,1,.91][id]
 return (dt,a,hit,newMove)=>{
    const heavy=a.state==='heavy'
    if(!(heavy||a.state==='light'))return
    const u=sat(a.phase||0),h=min(.86,max(.1,hit||.47))
    const t=100*(u<h?u/h:1+(u-h)/(1-h))
    const side=(!heavy&&a.combo===1)?-1:1
    const d=timing[heavy?'heavy':'light'],phase=k=>sample(d[k],t)*factor
    const wind=phase('wind')*side,lean=phase('chest')
    hip.position.x+=side*phase('cross')
    hip.position.y-=phase('down')
    hip.position.z+=phase('fore')
    hip.rotation.y+=wind
    chest.rotation.y+=phase('lag')*side
    chest.rotation.x+=lean
    chest.rotation.z-=phase('cross')*side*.62
    head.rotation.x-=lean*.72
    head.rotation.y-=(wind+phase('lag')*side)*.64
 }
}
