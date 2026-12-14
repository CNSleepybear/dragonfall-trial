import {timing} from './timings.js'
import {V as Vector,a1 as Quaternion} from '../l-BkoRo2O1y41P.js'
const {sin,cos,max,min,abs,PI,exp,atan2}=Math
const sat=t=>min(1,max(0,t)),mix=(a,b,x)=>a+(b-a)*x
function curve(v,x){x=sat(x)*200;const i=min(199,x|0);return mix(v[i],v[i+1],x-i)}
function ramp(a,b,u){const t=sat((u-a)/(b-a));return t*t*(3-2*t)}
// Clip-space rotations are applied on the actual rig. Roll axis is the
// horizontal normal to movement, independent from target facing.
export function makeMotion(id,root,body,hip,chest,head,arms,legs,feet){
 const axis=new Vector(),q=new Quaternion(),v=new Vector()
 const [curl,bank,lower,guard,weight]=[[.92,.19,.059,.84,.81],[.9,.145,.039,.64,.77],[1,.21,.073,.94,1],[1.08,.24,.091,1.13,1.15]][id]
 let u=1,rolling=false,cover=0,exchange=0,was=0,brace=0,sideLag=0
 const api={
 plant:false,
 roll(a){
   rolling=a.state==='dodge'
   if(!rolling)return
   u=sat(a.phase||0)
   const yaw=(a.dodgeYaw??root.rotation.y)-root.rotation.y
   const x=sin(yaw),z=cos(yaw),roll=timing.roll,tuck=curve(roll.tuck,u)
   const turn=curve(roll.travel,u+.067*max(0,-z)*sin(PI*u)**2),twist=x*.33+(1-abs(x))*.12
   axis.set(z,0,-x)
   q.setFromAxisAngle(axis,2*PI*turn)
   hip.rotation.y+=twist*tuck
   hip.rotation.z+=x*.08*tuck
   hip.rotation.x+=.134*curl*tuck
   hip.quaternion.premultiply(q)
   hip.position.y-=curve(roll.sink,u)
   chest.rotation.x+=(.226+.102*abs(x))*curl*tuck
   chest.rotation.z-=x*.216*tuck
   head.rotation.x+=.13*curl*tuck
   head.rotation.y-=.24*x*tuck
   for(let j=0;j<2;j++){
      const arm=arms[j],leg=legs[j],sg=j?1:-1
      arm.upper.rotation.z-=sg*(.095+.115*x*sg)*tuck
      arm.lower.rotation.x-=.197*tuck
      leg.thigh.rotation.x-=tuck*(.11+sg*.13*x)
      leg.calf.rotation.x+=tuck*(.186+.08*sg*z)
   }
 },
 shift(dt,a,side,fwd,cycle,stop,brake,go,spin,speed,running){
   const neutral=a.state==='idle'||running
   const flank=running&&a.lock?side:0
   sideLag+=(flank-sideLag)*(1-exp(-dt*13))
   const cross=abs(flank)>.46&&was*flank<-.25
   if(cross)exchange=1
   if(abs(flank)>.46)was=flank
   if(!running)was=0
   exchange=max(0,exchange-dt*4.28)
   brace+=(min(1,abs(spin)*.18)*go-brace)*(1-exp(-dt*18))
   cover+=((a.lock&&neutral?1:0)-cover)*(1-exp(-dt*12))
   if(!neutral){cover=0;sideLag=0;exchange=0}
   api.plant=!!(neutral&&(cover>.12||stop<.38||brace>.15))
   if(neutral){
      const lean=sideLag*bank,low=cover*lower
      const push=sin(PI*exchange),load=low+push*.066
      const sink=sin(PI*ramp(0,.33,stop))*brake
      hip.position.y-=load+.044*brace+.025*sink
      const twist=max(-1,min(1,spin/5.8))*brace
      hip.position.x+=lean*.217-.046*twist
      hip.rotation.y-=twist*.16;chest.rotation.y+=twist*.244
      head.rotation.y+=twist*.173;head.rotation.z-=twist*.067
      hip.position.z+=.061*sink*fwd
      chest.rotation.x+=.052*weight*sink
      for(const arm of arms)arm.upper.rotation.x-=.109*sink
      hip.rotation.z-=lean*.37;chest.rotation.z-=lean*.59;head.rotation.z+=lean*.83
      hip.rotation.y+=lean*.57;chest.rotation.y-=lean*.32;head.rotation.y-=lean*.29
      chest.rotation.x+=low+.059*sink;head.rotation.x-=low+.048*sink
      if(cover>.01){
        for(let j=0;j<2;j++){
          const arm=arms[j],f=feet[j],sg=f.side
          const hold=guard*cover*(1-.26*abs(fwd)*go)
          arm.upper.rotation.x-=hold*(j?.17:.25)
          arm.lower.rotation.x-=hold*(j?.35:.42)
          arm.upper.rotation.z+=sg*hold*.113
          if(running){
             const lateral=abs(flank)*cover
             f.target.x=sg*max(.075*lateral,f.target.x*sg)
             f.target.z+=sg*sideLag*.082
             f.turn+=sideLag*.25
          }else if(stop>.3){
             f.target.x+=sg*low*.36*ramp(.3,.5,stop)
          }
        }
      }
   }
   if(a.state==='parry'){
      const t=sat(a.phase||0),pressure=sin(PI*ramp(0,.84,t))*guard
      hip.position.y-=.027*pressure
      chest.rotation.y+=.11*pressure
      head.rotation.y-=.094*pressure
   }
   if(a.attack?.execution&&a.state==='heavy'){
      const t=sat(a.realPhase??a.phase??0),h=a.attack.hits[0]/a.duration
      const f=t<=h?.5*t/h:.5+.5*(t-h)/(1-h)
      const v=curve(timing.return.tilt,f)*weight,l=curve(timing.return.brace,f)*weight
      hip.position.y-=.069*l
      hip.rotation.y+=.34*v;chest.rotation.y+=.22*v
      chest.rotation.x+=.137*l;head.rotation.x-=.125*l
      head.rotation.y-=.31*v;arms[1].upper.rotation.z+=.31*l
   }
 },
 finish(){
   if(!rolling)return
   // Probe anatomical support points after the inertial transition. Matrix
   // probes instead of an animation-height table also work at diagonal angles.
   hip.updateWorldMatrix(true,false)
   chest.updateWorldMatrix(false,false);head.updateWorldMatrix(false,false)
   const y0=root.matrixWorld.elements[13],scale=body.scale.y
   function foot(n,x,y,z){const m=n.matrixWorld.elements;return (m[1]*x+m[5]*y+m[9]*z+m[13]-y0)/scale}
   let floor=min(foot(head,0,0,0)-.231,foot(hip,0,0,0)-.157,foot(chest,0,.22,0)-.152)
   for(let j=0;j<2;j++){
      const arm=arms[j],leg=legs[j]
      arm.upper.updateWorldMatrix(false,false);arm.lower.updateWorldMatrix(false,false);arm.hand.updateWorldMatrix(false,false)
      leg.thigh.updateWorldMatrix(false,false);leg.calf.updateWorldMatrix(false,false);leg.ankle.updateWorldMatrix(false,false)
      floor=min(floor,foot(arm.upper,0,0,0)-.108,foot(arm.lower,0,0,0)-.063,foot(arm.hand,0,-.035,0)-.055,
        foot(leg.calf,0,0,0)-.075,foot(leg.ankle,0,-.097,.144),foot(leg.ankle,0,-.097,-.056),foot(leg.ankle,.042,-.094,.10),foot(leg.ankle,-.042,-.094,.10),foot(leg.ankle,.038,-.094,-.04),foot(leg.ankle,-.038,-.094,-.04),foot(leg.ankle,0,0,0)-.065)
   }
   const target=.004+.042*sin(PI*ramp(.096,.39,u))+.024*sin(PI*ramp(.55,.79,u))
   hip.position.y+=max(-.36,target-floor)
 }
 }
 return api
}
