import {flyaways} from './wisps39.js'
import {switch37} from './optics37.js'
import {makeWeight} from './weight39.js'
import {swordMotion} from './sword.js'
import {contactPass} from './support37.js'
import {makeMotion} from '../harbor/motion.js'
import {bodyAccent} from '../tide/accent.js'
import {balance} from './plant.js'
import {performanceRig} from './jinyu.js'
import {breathAt,contactFor,advanceContact} from './vitality.js'
// The simulation owns positions, state transitions, facing, hit markers and stamina.
// The model follows them. One cycle is a pair of footfalls. All distances are metres.
import {V as Vec,a1 as Quat,ar as Euler} from '../l-BkoRo2O1y41P.js'
import {makeTrain} from './tailoring.js'
const {sin,cos,abs,atan2,sqrt,acos,min,max,exp,hypot,PI}=Math, TAU=PI*2
const clamp=(x,a=0,b=1)=>min(b,max(a,x))
const mix=(a,b,f)=>a+(b-a)*f
const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
const range=(a,b,x)=>ease((x-a)/(b-a))
const profiles=[
 // free hip displacement, torso attitude, stride frequency, vertical drop, arm swing, extension
 {bias:-.044,twist:.265,rate:1.062,sink:.034,pump:.77,reach:.096},
 {bias:.045,twist:-.152,rate:.993,sink:.021,pump:.65,reach:.12},
 {bias:-.056,twist:.316,rate:.954,sink:.065,pump:.84,reach:.153},
 {bias:.035,twist:.215,rate:.933,sink:.033,pump:.63,reach:.134}
]
const A=hypot(.414,.005), B=hypot(.403,.005)
const kneeRest=atan2(.005,.414)+atan2(.005,.403)
const sole=new Vec(0,-.096,.025)
function footState(side){
 return {side,planted:false,last:new Vec(),from:new Vec(),support:false,fromPitch:0,fromYaw:0,stop:new Vec(),target:new Vec(),lock:new Vec(),pitch:0,turn:0,stopAngle:0}
}
export function perform(id,root,body,hip,chest,head,legs,arms,events,skin){
 const style=profiles[id], scale=body.scale.x
 const feet=[footState(-1),footState(1)]
 const transfer=makeWeight(id,root,body,hip,chest,head,feet,style)
 const sword=swordMotion(id,hip,chest,head,arms)
 const turnStep=balance(root,hip,chest,head,legs,feet,style)
 const grounded37=contactPass(id,root,body,hip,chest,head,feet,style)
 const motion=makeMotion(id,root,body,hip,chest,head,arms,legs,feet)
 const accent=bodyAccent(id,hip,chest,head,arms)
 let combat=0,finishStrike=false,wasHurt=false,prevMove="",prevCombo=-1,release=1,prevPhase=0
 const interaction=contactFor(root)
 const restAnkles=legs.map(leg=>leg.ankle.quaternion.clone())
 const jy=id===2&&skin?performanceRig(root,body,hip,chest,head,legs,arms,skin,interaction):null
 const loose=flyaways(id,head,skin,switch37)
 const train=skin&&!jy?.cloth?makeTrain(id,body,hip,chest,legs):null
 const local=new Vec(),pos=new Vec(),rot=new Quat(),q0=new Quat(),q1=new Quat(),euler=new Euler()
 const prop=arms.map(()=>new Quat()),authoredProp=arms.map(()=>new Quat());let currentFollow=0
 let has=false,prevX=0,prevZ=0,px=0,pz=0,dx=0,dz=1,phase=0,cadence=2.21,speed=0,side=0,fwd=1
 let redirect=1,launch=-1,stationary=true,correctFeet=false
 let running=false,go=0,stop=1,brake=0,lead=1,load=0,contact=.32,lastTurn=0,spin=0,start=.2
 function track(dt,a,sprint,requested){
   const oldX=px,oldZ=pz,oldYaw=lastTurn,yaw=root.rotation.y,now=root.position,cc=cos(yaw),ss=sin(yaw)
   let vx=now.x-prevX,vz=now.z-prevZ
   const lost=!has||dt>.14||hypot(vx,vz)>1.55
   if(!has){lastTurn=yaw;has=true}
   prevX=now.x;prevZ=now.z
   if(a.preview){
     const rate=requested?(sprint?7.7:4.85):0
     vx=dt*rate*(a.moveSide||0);vz=dt*rate*(a.moveForward??1)
     px+=vx/scale;pz+=vz/scale
   }else{px=now.x/scale;pz=now.z/scale}
   if(dt<=0)return {phase,step:0,rate:cadence*TAU}
   const measured=lost?(requested?(sprint?7.7:4.85)*clamp((a.speed??.79)/(sprint?1:.79)):0):hypot(vx,vz)/dt
   const was=running
   running=requested&&measured>.09
   if(lost){for(const f of feet)f.planted=false}
   const delta=yaw-lastTurn
   spin=mix(spin,clamp(atan2(sin(delta),cos(delta))/dt,-7,7),1-exp(-16*dt));lastTurn=yaw
   if(running){
     const n=hypot(vx,vz)
     if(n>.00001){
       // Starting a run or reversing the stick swaps the sign of the whole foot arc. Transfer
       // support through a short step instead of mirroring the swing in one tick.
       if(!lost&&(!was||(vx*dx+vz*dz)<.61*n)){
         redirect=0
         const support=!was?(style.bias<0?0:1):feet[0].last.y<=feet[1].last.y?0:1
         for(let i=0;i<feet.length;i++){
           const f=feet[i]
           f.from.copy(f.last);f.fromPitch=f.pitch;f.fromYaw=f.turn
           f.support=i===support;f.planted=false;f.slipX=f.slipZ=0
         }
       }
       dx=vx/n;dz=vz/n
     }
     if(!was||lost){speed=measured;start=0;phase=style.bias<0?.47:.97}
     speed=mix(speed,clamp(measured,0,7.8),1-exp(-23*dt))
     fwd=mix(fwd,dx*ss+dz*cc,!was?1:1-exp(-21*dt))
     side=mix(side,dx*cc-dz*ss,!was?1:1-exp(-21*dt))
     const walk=range(.9,3.95,speed),dash=range(4.7,7.7,speed)
     cadence=(mix(.69+.275*min(2.5,speed),2.04,walk)+dash*.41)*style.rate
     contact=mix(.598,.328,walk)-.076*dash+(id===0?.030*dash:0)
     // Keep the support polygon open during a side step. Shorter stance, higher cadence.
     cadence+=abs(side)*.38*walk
     contact=min(contact,(.818-.28*abs(side))*cadence*scale/max(.01,speed))
     redirect=lost?1:min(1,redirect+dt)
     start+=dt
     if(!was)for(const f of feet)f.planted=false
     if(!was&&stationary&&!lost&&speed>.45){
       // Choose the foot already ahead of the centre of mass. Initialise the
       // phase from its signed distance so the first push ends on the actual pose.
       function forward(f){return f.last.x*side+f.last.z*fwd}
       launch=forward(feet[0])-feet[0].last.y>forward(feet[1])-feet[1].last.y?0:1
       const f=feet[launch],x=f.last.x,z=f.last.z
       const u=clamp(.5*contact-forward(f)*scale*cadence/max(.1,speed),.01,contact*.64)
       phase=(launch===0?.5:0)+u
       const ca=cos(oldYaw),sa=sin(oldYaw)
       f.lock.set(oldX+ca*x+sa*z,0,oldZ-sa*x+ca*z)
       f.planted=true;f.worldToe=f.turn+oldYaw
       redirect=1
     }else if(!was||lost||start>.24||redirect<.183)launch=-1
   }
   if(was&&!running&&(a.state==='idle'||requested)){
     stop=0;brake=clamp(speed/5.2,.27,1)
     lead=feet[0].last.y<=feet[1].last.y?-1:1
     for(const f of feet){f.stop.copy(f.last);f.stopAngle=f.pitch;f.restYaw=f.turn}
   }else if(a.state!=='idle'&&(running||!requested))stop=1
   stationary=a.state==='idle'&&!running
   stop=min(1,stop+dt)
   go=mix(go,running?1:0,1-exp(-(running?23:16)*dt))
   const step=running?cadence*dt:0
   phase=(phase+step)%1
   return {phase,step,rate:cadence*TAU}
 }
 // Solve one measured two-link chain in Body space. Hip yaw/roll are factored out
 // before the solution is written back, so pelvis motion cannot drag the sole.
 function solve(f,i,weight){
   const {thigh,calf,ankle}=legs[i]
   rot.setFromEuler(euler.set(f.pitch,f.turn,0,'YXZ'))
   local.copy(sole).applyQuaternion(rot)
   pos.copy(thigh.position).applyQuaternion(hip.quaternion).add(hip.position)
   local.add(pos).sub(f.target).multiplyScalar(-1)
   const yaw=f.turn*.66,c=cos(yaw),s=sin(yaw),x=c*local.x-s*local.z,z=s*local.x+c*local.z
   const r=hypot(x,local.y)
   const knee=acos(clamp((r*r+z*z-A*A-B*B)/(2*A*B),-.96,.99975))
   const pitch=-atan2(z,r)-atan2(B*sin(knee),A+B*cos(knee))+atan2(.005,.414)
   q0.setFromEuler(euler.set(pitch,yaw,atan2(x,-local.y),'YZX'))
   q1.copy(hip.quaternion).invert().multiply(q0)
   thigh.quaternion.slerp(q1,weight)
   q1.setFromEuler(euler.set(knee-kneeRest,0,0,'XYZ'))
   calf.quaternion.slerp(q1,weight)
   q0.multiply(q1).invert().multiply(rot)
   ankle.quaternion.slerp(q0,weight)
   f.last.copy(f.target)
 }
 function stride(f,i,clock){
    const s=f.side,angle=root.rotation.y,cc=cos(angle),ss=sin(angle)
    const step=(phase+(i===0?.5:0))%1
    const walk=range(.95,3.92,speed),dash=range(4.78,7.68,speed)
    const lateral=abs(side),length=speed/(cadence*scale),span=length*contact
    const open=.095+.152*lateral+.015*(1-walk)
    const front=clamp(fwd,-1,1)
    const turn=s*(.095-.062*walk)+.21*side
    const u=clamp((step-contact)/(1-contact)),swing=sin(PI*u)
    const grounded=step<contact
    const reach=span*(grounded?.5-step/contact:ease(u)-.5)
    const extra=grounded?0:-sin(TAU*u)*length*(1-contact)/TAU*(1-.41*walk)
    const stride=reach+extra
    const ox=s*open,oz=-s*side*.105
    let X=px+cc*ox+ss*oz+dx*stride,Z=pz-ss*ox+cc*oz+dz*stride
    const land=grounded&&!f.planted
    events[i].plant=land&&start>.034
    if(land){f.lock.set(X,0,Z)}
    if(grounded||u<.27){
      const q=grounded?1:1-range(0,.27,u)
      const ax=f.lock.x-px,az=f.lock.z-pz
      if(grounded&&hypot(ax,az)<.58){X=f.lock.x;Z=f.lock.z}
      else if(grounded){f.lock.set(X,0,Z)}
      if(!grounded&&f.planted){f.slipX=clamp(f.lock.x-X,-.067,.067);f.slipZ=clamp(f.lock.z-Z,-.067,.067)}
      if(!grounded){X+=(f.slipX||0)*q;Z+=(f.slipZ||0)*q}
    }
    f.planted=grounded
    f.turn=turn
    const roll=(.26+.43*walk+.24*dash)*swing*swing*(1-range(.23,.68,u))
    f.pitch=roll*front-(.11+.11*walk)*sin(PI*range(.53,1,u))*front
    const clearance=swing*swing*(.096+.197*walk+.067*dash)*(1+.47*sin(TAU*u))*(1-.59*lateral)
    f.target.set((X-px)*cc-(Z-pz)*ss,.002+clearance+max(.121*sin(f.pitch),-.054*sin(f.pitch)),(Z-pz)*cc+(X-px)*ss)
    if(redirect<.19){
      const t=range(0,f.support?.133:.19,redirect)
      f.target.lerp(f.from,1-t)
      f.target.y+=sin(PI*t)*(f.support?.017:.069)
      f.pitch=mix(f.fromPitch,f.pitch,t)
      f.turn=mix(f.fromYaw,turn,t)
      if(t<.72)events[i].plant=false
    }
    if(launch>=0&&start<.22){
      if(i===launch){
        const d=f.worldToe-angle
        const w=range(0,.32,u)
        if(step<.44){
          f.turn=mix(atan2(sin(d),cos(d)),turn,w)
          f.pitch=mix(f.fromPitch,f.pitch,w)
        }
      }else{
        // The trailing shoe leaves the ground before its forward swing.
        const span=clamp(.308/cadence,.094,.18),t=clamp(start/span),w=ease(t)
        const recoil=min(.045,speed*start*.5)
        f.target.x=mix(f.from.x-side*recoil,f.target.x,w)
        f.target.z=mix(f.from.z-fwd*recoil,f.target.z,w)
        f.target.y=mix(f.from.y,f.target.y,w)+.099*sin(PI*t)
        f.pitch=mix(f.fromPitch,f.pitch,w)+.12*sin(PI*t)
        f.turn=mix(f.fromYaw,turn,w)
      }
    }else if(start<.103&&!grounded){
      const w=range(.015,.103,start)
      f.target.x=mix(s*.13,f.target.x,w);f.target.z=mix(-s*.101,f.target.z,w)
      f.target.y*=w;f.pitch*=w
    }
 }
 function posture(dt,time,a,hit,action,bend,turn,energy){
   advanceContact(interaction,dt)
   const key=a.state,neutral=key==='idle'||key==='run'||key==='sprint'
   const newMove=key!==prevMove||prevCombo!==a.combo||prevPhase>(a.phase||0)+.19
   prevMove=key;prevCombo=a.combo;prevPhase=a.phase||0
   if(finishStrike&&neutral&&!running){
     release=0
     for(const f of feet){
        f.out=f.last.clone();f.outTurn=f.turn;f.outPitch=f.pitch
     }
   }
   if(!neutral||running)release=1
   const strike=key==='light'||key==='heavy'
   const angle=root.rotation.y
   motion.roll(a)
   // Preserve the authored prop orientation through the additive torso and arm pass.
   for(let j=0;j<2;j++){
     const arm=arms[j];if(!arm.sword)continue
     prop[j].copy(hip.quaternion).multiply(chest.quaternion).multiply(arm.upper.quaternion).multiply(arm.lower.quaternion).multiply(arm.hand.quaternion).multiply(arm.sword.quaternion);authoredProp[j].copy(prop[j])
   }
   const breathe=breathAt(time,id),breathGain=1+.28*interaction.hold+.22*interaction.afterglow
   interaction.breath=breathe
   const sway=sin(time*1.13+id), idle=1-go,run=range(1.3,4.64,speed),dash=range(4.84,7.67,speed)
   const cycle=TAU*phase, beat=cos(cycle-PI*contact),drive=cos(cycle+.085),fall=cos(2*(cycle-PI*contact))
   const recoil=brake*sin(PI*range(0,.26,stop))**2
   const settle=brake*sin(PI*range(.15,.48,stop))**2
   const force=go*clamp(speed/4.85,.08,1),lean=spin*.018*force
   let poseWeight=neutral?1:0
   if(neutral){
     const idleHeight=.902-style.sink*.34+.0022*breathe
     const base=mix(.892,.801,run)-.018*dash
     const apex=mix(.012,.032,run)+.004*dash
     const push=range(.146,.005,start)*force
     hip.position.set(
       (style.bias+.008*sway)*idle+(.046-.023*run)*beat*go+.014*recoil*lead,
       mix(idleHeight,base-apex*fall,go)-.058*recoil-.012*settle-.023*push,
       -.014*idle+.019*force+.052*recoil*fwd-.018*settle)
     hip.rotation.set(.009+.023*force,style.twist*idle-(.163+.018*id)*drive*force*fwd+.08*side*go,
       style.bias*.64*idle+.035*beat*go-.54*lean,'YXZ')
     chest.position.y=.054+.0068*breathe*breathGain*(1-.47*go)
     const pitch=mix([.079,.022,.063,.026][id],.087+.173*run+.131*dash,go)
     chest.rotation.set(pitch*(1-.79*go*(1-fwd))+.067*push+.195*recoil-.063*settle+.016*breathe*breathGain+.013*fall*force,
       (-1.46*style.twist+.026*sway)*idle+.341*drive*force*fwd-.123*force+.145*turn,
       -.95*style.bias*idle-.047*sin(cycle-.22)*force-.125*side*go-.76*lean,'YXZ')
     head.rotation.set(-chest.rotation.x*.96+[.025,-.027,.012,-.041][id]+.012*sin(time*1.48)+.018*fall*force,
       -.92*(hip.rotation.y+chest.rotation.y)+.084*sin(.93*time+.7*id)*idle+.32*turn,
       -.78*(chest.rotation.z+hip.rotation.z)+.021*sin(time*1.43+id)+.013*idle,'YXZ')
     for(let i=0;i<2;i++){
       const f=feet[i],s=f.side
       if(running)stride(f,i,time)
       else{
          events[i].plant=false;f.planted=false
          const support=s===lead
          const settleLeg=range(support?.158:0,support?.344:.156,stop)
          // Lift the sole before swinging it horizontally. Finish yaw before
          // the shoe returns, so higher sample rates do not reveal a last skid.
          const w=clamp((settleLeg-.052)/.896)
          f.turn=s*[.122,.19,.206,.143][id]+style.twist*.26
          f.pitch=mix(f.stopAngle,0,w)
          if(stop<.344&&f.restYaw!=null)f.turn=mix(f.restYaw,f.turn,w)
          f.target.set(s*[.132,.105,.156,.146][id],.002,-s*style.reach)
          f.target.lerp(f.stop,1-w)
          if(support&&stop<.344){
            // When braking during flight, complete the nearer landing first.
            const land=range(0,.068,stop),span=hypot(f.stop.x,f.stop.z)
            f.target.y=.002+(f.stop.y-.002)*(1-land)
            f.pitch=mix(f.stopAngle,0,land)
            if(span>.31&&f.stop.y>.034){
              const trim=(1-w)*(1-.31/span)*range(0,.037,stop)
              f.target.x-=f.stop.x*trim;f.target.z-=f.stop.z*trim
            }
          }
          f.target.y+=sin(PI*settleLeg)*(.047+.024*brake)
       }
       const arm=arms[i],dual=id===0,free=i===1&&!dual
       const lag=cos(cycle-.24),amp=style.pump*(.31+.69*run+.095*dash)
       const armTravel=amp*s*lag*fwd*(free?1:.66)
       const low=free?[0,.32,.48,.17][id]:i===0?[.22,.06,.08,.15][id]:.54
       const rest=free?[0,-.52,-.76,-.46][id]:i===0?[-.421,-.37,-.465,-.49][id]:-.5
       const relax=sin(time*1.73+s*.844)
       const roll=(free?.19:.264)+.024*relax
       arm.upper.rotation.set(mix(low+.038*relax,(free?.322:.51)+armTravel+.1*dash+.12*side*s,go)+.27*recoil*s*lead-.104*settle,
         s*mix(free?-.092:.085,free?-.26:.078,go)-.068*lag*force,
         s*(roll+.012*max(0,breathe)*idle+.063*go+.111*recoil+.098*abs(side)*force+.072*abs(lean)),'YXZ')
       arm.lower.rotation.set(mix(rest+.028*breathe,free?-1.34+.24*lag*fwd:-.693+.18*s*lag*fwd,go)-.226*recoil,
         0,s*(free?-.087:.047)*idle,'XYZ')
       arm.hand.rotation.set(.008,.019*s,-s*(.079+.018*breathe+.06*force))
     }
   }else{
     for(const f of feet)f.planted=false
     if(strike){
       const u=a.phase||0,heavy=key==='heavy',side=a.combo===1&& !heavy?-1:1
       const amount=heavy?1:a.combo===2?.8:.61
       const charge=range(0,hit*.66,u)*(1-range(hit*.62,hit+.014,u))
       const carry=range(hit-.097,hit+.086,u)*(1-range(hit+.09,.935,u))
       const recover=range(hit+.041,hit+.24,u)*(1-range(.71,1,u))
       const hold=range(0,.14,u)*(1-range(.73,1,u))
       const weight=amount*(charge+carry*.85)
       const shift=side*(carry-.72*charge)*amount
       hip.position.x+=.039*shift
       hip.position.y+=.074*charge*amount-.034*carry*amount-.026*recover
       hip.position.z+=.032*carry-.021*recover
       hip.rotation.z-=.055*shift
       chest.rotation.y+=.153*shift
       chest.rotation.x+=amount*(-.045*charge+.103*carry-.056*recover)
       chest.rotation.z+=.066*shift
       head.rotation.y-=.24*shift+.135*bend
       head.rotation.x-=.069*carry
       arms[1].lower.rotation.x-=id!==0?.44*weight:0
       arms[1].upper.rotation.z-=id!==0?.21*charge:0
       poseWeight=1
       for(const f of feet){
         const front=f.side===side
         // A single supporting leg through the crossover. Move the trailing
         // shoe back first; release the other only after support has transferred.
         // Start a new step from the interrupted pose, including chained cuts.
         if(newMove){
           f.carry=finishStrike
           f.entry=f.last.clone();f.entryTurn=f.turn;f.entryPitch=f.pitch
         }
         const plant=front?range(.014,hit*.91,u):range(hit*.925,hit+.176,u)
         const reset=front?range(.786,.994,u):range(hit+.177,.781,u)
         const travel=plant*(1-reset),rise=sin(PI*plant)+.65*sin(PI*reset)
         const z=mix(-f.side*style.reach,front?.27+amount*.062:-.23,travel)
         f.turn=f.side*mix([.122,.19,.206,.143][id],front?.206:.357,travel)
         f.pitch=(front?.14:.18)*rise
         f.target.set(f.side*mix([.132,.105,.156,.146][id],.196,travel),.003+rise*(front?.096:.066),z)
         if(f.carry&&plant<1){
            f.target.x+= (f.entry.x-f.side*[.132,.105,.156,.146][id])*(1-plant)
            f.target.z+= (f.entry.z+f.side*style.reach)*(1-plant)
            f.target.y+= (f.entry.y-.003)*(1-range(0,.12,u))
            f.turn+= (f.entryTurn-f.side*[.122,.19,.206,.143][id])*(1-plant)
            f.pitch+= f.entryPitch*(1-range(0,.12,u))
         }
       }
     }
   }
   if(release<1){
      release=min(1,release+dt/.122)
      const t=ease(release)
      for(const f of feet){
        f.target.lerp(f.out,1-t)
        f.turn=mix(f.outTurn,f.turn,t);f.pitch=mix(f.outPitch,f.pitch,t)
        if(f.out.y<.006&&f.side===1)f.target.y+=.026*sin(PI*t)*clamp(abs(f.out.z+style.reach)/.076)
      }
   }
   accent(dt,a,hit)
   if(key==='hurt'){
      // Capture the interrupted stance once. The rear step absorbs displacement
      // while the other leg carries the weight of the recoil.
      const t=clamp(a.phase||0)
      for(const f of feet){
         if(!wasHurt){f.beforeHurt=f.last.clone();f.oldTurn=f.turn;f.oldPitch=f.pitch}
         const release=f.side===1,advance=range(0,release?.56:.32,t)
         const reach=release?-.228:.136
         f.target.set(f.side*(release?.195:.149),.0035,reach)
         f.target.lerp(f.beforeHurt,1-advance)
         f.target.y=.0035+(release?.056*sin(PI*advance):0)
         f.turn=mix(f.oldTurn,f.side*.195,advance)
         f.pitch=(release?.117*sin(PI*advance):0)
      }
      poseWeight=1
   }
   wasHurt=key==='hurt'
   jy?.pose(dt,time,a,hit,go,speed,phase,spin,brake,stop)
   const alive=key==='dead'?0:key==='hurt'?.25:1,touchPose=alive*(neutral?1:.24)
   const press=interaction.press,poke=interaction.poke,pat=max(interaction.pat,interaction.afterglow)
   if(touchPose>0&&press+poke+pat>.0001){
      head.rotation.y+=touchPose*(.10*press+.065*poke+.045*pat)*interaction.side
      head.rotation.x+=touchPose*(.035*poke-.026*pat+.050*interaction.vertical*press)
      head.rotation.z+=touchPose*(.026*poke-.045*pat)*interaction.side
      chest.rotation.y+=touchPose*.035*press*interaction.side
      chest.position.y+=touchPose*(.003*pat-.004*poke)
   }
   turnStep(dt,key,running,spin,stop,brake,go,phase,speed,fwd,neutral)
   motion.shift(dt,a,side,fwd,phase,stop,brake,go,spin,speed,running)
   // The parry crouch used to lower the entire rig, driving the heels into the floor.
   // Give the right leg the load while the other shoe widens the stance, then reverse.
   if(key==='parry'){
      const u=clamp(a.phase||0),open=range(.0,.2,u),close=range(.68,.96,u),hold=open-close
      hip.position.x-=.019*range(0,.13,u)*(1-range(.42,.8,u))
      for(const f of feet){
         const spread=[.132,.105,.156,.146][id],toe=f.side>0
         const step=toe?.031*sin(PI*hold):0
         f.target.set(f.side*(spread+(toe?.045*hold:0)),.003+step,
            -f.side*style.reach+(toe?.069*hold:0))
         f.turn=f.side*([.122,.19,.206,.143][id]+(toe?.083*hold:0))
         f.pitch=step*2.5
      }
      poseWeight=1
   }
   sword(a,hit)
   grounded37(dt,a,hit,newMove)
   transfer.drive(dt,a,hit,newMove,speed,brake,stop,go,side,fwd,phase,running,spin)
   finishStrike=strike||wasHurt
   combat=finishStrike?.12:max(0,combat-dt)
   correctFeet=key==='parry'||neutral&&(combat>0||((launch>=0&&start<.19&&running)||(!running&&stop<.11)))
   if(poseWeight){
      place(poseWeight)
   }
   if(key==='dead'){
     const settle=ease((clamp(a.realPhase??a.phase??0)-.25)/.55)
     for(const leg of legs)leg.ankle.quaternion.slerp(restAnkles[legs.indexOf(leg)],.90*settle)
   }
   currentFollow=key==='heavy'?(id===3?.36:.20):0;correctProps()
 }
 function correctProps(){
   for(let j=0;j<2;j++){
     const arm=arms[j];if(!arm.sword)continue
     q0.copy(hip.quaternion).multiply(chest.quaternion).multiply(arm.upper.quaternion).multiply(arm.lower.quaternion).multiply(arm.hand.quaternion)
     if(currentFollow){q1.copy(arm.sword.quaternion).premultiply(q0);prop[j].copy(authoredProp[j]).slerp(q1,currentFollow)}
     arm.sword.quaternion.copy(q0.invert().multiply(prop[j]))
   }
 }
 function place(weight){
      let height=hip.position.y
      for(let i=0;i<2;i++){
        const f=feet[i];if(running&&!f.planted){
          // A free ankle follows a reachable arc. Do not lower the entire pelvis
          // when the trailing leg extends at toe-off.
          rot.setFromEuler(euler.set(f.pitch,f.turn,0,'YXZ'))
          local.copy(sole).applyQuaternion(rot)
          pos.copy(legs[i].thigh.position).applyQuaternion(hip.quaternion)
          const dx=f.target.x-local.x-pos.x-hip.position.x
          const dz=f.target.z-local.z-pos.z-hip.position.z
          const floor=height+pos.y+local.y-sqrt(max(.256,.814**2-dx*dx-dz*dz))
          f.target.y=max(f.target.y,min(floor,.232))
          continue
        }
        pos.copy(legs[i].thigh.position).applyQuaternion(hip.quaternion)
        const x=f.target.x-pos.x-hip.position.x,z=f.target.z-pos.z-hip.position.z-.025
        const limit=.096+f.target.y-pos.y+sqrt(max(.344,.8138**2-x*x-z*z))
        const support=running?1:1-range(.012,.088,f.target.y)
        height-=max(0,height-limit)*support
      }
      hip.position.y=height
      for(let i=0;i<2;i++)solve(feet[i],i,weight)
 }
 return {track,posture,correctProps,finish(){
    transfer.finish()
    if(correctFeet||finishStrike||motion.plant)place(1)
    motion.finish()
    transfer.remember()
 },tick:(dt,clock,a)=>{loose?.tick(dt,clock,a,go,speed,spin);train?.tick(dt,clock,a,go,speed,spin,phase);jy?.after(dt,clock,a,go,speed,spin,phase)},dispose:()=>{loose?.dispose();train?.dispose();jy?.dispose()}}
}
