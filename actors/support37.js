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
 const factor=[.8,.74,1,.91][id],scale=body.scale.x
 const spread=[.132,.105,.156,.146][id],turn=[.122,.19,.206,.143][id]
 const anchors=feet.map(()=>({x:0,z:0,yaw:0,seed:false}))
 let prev=0,was=false,px=0,pz=0,origin=0,angle=0
 return (dt,a,hit,newMove)=>{
    const heavy=a.state==='heavy'
    if(!(heavy||a.state==='light')){was=false;return}
    const u=sat(a.phase||0),h=min(.86,max(.1,hit||.47))
    const t=100*(u<h?u/h:1+(u-h)/(1-h))
    const side=(!heavy&&a.combo===1)?-1:1
    const yaw=root.rotation.y,c=cos(yaw),s=sin(yaw)
    const X=root.position.x/scale,Z=root.position.z/scale
    const moved=hypot(X-px,Z-pz)
    const reset=!was||newMove||t<prev-.01||moved>1.48||dt>.145
    if(reset){
       origin=X*s+Z*c;angle=yaw
       for(const p of anchors)p.seed=false
    }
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
    const offset=X*sin(angle)+Z*cos(angle)-origin
    // Body space preview clips with no root advance still receive the pose layer.
    if(!a.preview){
       for(let j=0;j<2;j++){
          const foot=feet[j],point=anchors[j],front=foot.side===side,V=foot.target
          const hold=()=>{
             point.x=X+c*V.x+s*V.z;point.z=Z-s*V.x+c*V.z
             point.yaw=yaw+foot.turn;point.seed=true
          }
          const compensate=weight=>{
             if(!point.seed)return
             const dx=point.x-X,dz=point.z-Z
             const ax=dx*c-dz*s,az=dx*s+dz*c
             const gap=hypot(ax-V.x,az-V.z)
             const use=weight*(1-ramp(.64,.98,gap))
             V.x=blend(V.x,ax,use);V.z=blend(V.z,az,use)
             foot.turn+=use*Math.atan2(sin(point.yaw-yaw-foot.turn),cos(point.yaw-yaw-foot.turn))
          }
          if(!front){
             if(reset&&t<16)hold()
             const start=heavy?57:46,leave=heavy?76:89
             const takeoff=max(ramp(start,leave,t),ramp(.365,.585,offset))
             const air=ramp(start-8,leave-7,t)*(1-ramp(98,139,t))*(.67+.33*sin(PI*ramp(start,135,t)))
             // Roll off the toe. The old stance cannot follow a 1.2 m lunge.
             const trail=heavy?-.335:-.262
             if(t<166){
                V.z=blend(trail,-.209,ramp(95,134,t))
                V.x=foot.side*blend(.165,.194,ramp(55,117,t))
                V.y=.003+air*(heavy?.137:.097)
                foot.pitch=.43*air
                foot.turn=foot.side*(.158+.13*ramp(67,128,t))
                compensate(1-takeoff)
                // Sweep back to the ready stance with a single lifted heel.
                const release=ramp(heavy?130:125,166,t)
                V.z=blend(V.z,-foot.side*style.reach,release)
                V.x=blend(V.x,foot.side*spread,release)
                V.y=blend(V.y,.003,release)+.047*sin(PI*release)
                foot.turn=blend(foot.turn,foot.side*turn,release)
                foot.pitch=blend(foot.pitch,0,release)+.105*sin(PI*release)
             }
          }else{
             const catchAt=heavy?86:101
             // Begin the step earlier so the peak speed precedes the plant.
             const advance=heavy?.124*ramp(3,54,t)-.049*ramp(73,86,t)
                                :.069*ramp(4,44,t)-.065*ramp(44,101,t)
             V.z+=advance*(1-ramp(132,156,t))
             V.y=max(V.y,(heavy?.124:.102)*sin(PI*ramp(4,catchAt,t))+.003)
             if(!point.seed&&t>=catchAt&&t<149)hold()
             if(point.seed){
                const release=ramp(heavy?156:164,199,t)
                if(release>0){
                   V.z=-foot.side*style.reach
                   V.x=foot.side*spread
                   foot.turn=foot.side*turn
                   V.y=.003+.071*sin(PI*release)
                   foot.pitch=.17*sin(PI*release)
                }
                compensate(1-release)
             }
          }
       }
    }
    was=true;prev=t;px=X;pz=Z
 }
}
