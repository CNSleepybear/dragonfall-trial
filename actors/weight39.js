// Contacts use real simulation time. Pose time can be warped independently.
// All floor anchors are stored in world space, including their bearing.
const {sin,cos,max,min,exp,atan2,hypot,PI}=Math
const sat=x=>min(1,max(0,x))
function smooth(a,b,x){const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
const mix=(a,b,t)=>a+(b-a)*t
const diff=(x,y)=>atan2(sin(x-y),cos(x-y))
export function makeWeight(id,root,body,hip,chest,head,feet,style){
 const scale=body.scale.x,spread=[.132,.105,.156,.146][id],turn=[.122,.19,.206,.143][id]
 const anchors=feet.map(()=>({})),last=feet.map(()=>({valid:false}))
 let prev=0,px=0,pz=0,yaw=0,active=false,clock=1
 let lastHeight=0,vy=0,lastX=0,lastZ=0
 let frameDt=0,filter=false,resetMotion=true
 function drive(dt,a,marker,newMove,speed,brake,stop,go,side,fwd,cycle,run,spin){
   const heavy=a.state==='heavy',strike=heavy||a.state==='light'
   const raw=sat(a.realPhase??a.phase??0),h=max(.08,min(.91,marker||.47))
   const t=raw<h?raw/h:1+(raw-h)/(1-h)
   const y=root.rotation.y,s=sin(y),c=cos(y),X=root.position.x/scale,Z=root.position.z/scale
   const cut=hypot(px-X,pz-Z)>1.45||Math.abs(diff(y,yaw))>1.32||dt>.141
   const reset=!active||newMove||cut||t<prev-.001
   frameDt=dt;resetMotion=cut
   const engaged=strike||a.state==='parry'||a.state==='hurt'
   if(engaged)clock=0
   else clock+=dt
   const free=a.state==='idle'||run
   filter=engaged||free&&(clock<.24||stop<.44)
   if(strike){
     const right=(!heavy&&a.combo===1)?-1:1
     const force=(heavy?1:a.combo===2?.8:.61)*[.86,.83,1,.96][id]
     const load=smooth(0,.43,t)*(1-smooth(.48,.85,t))
     const push=smooth(.38,.91,t)*(1-smooth(1.06,1.51,t))
     const brace=smooth(.82,1.095,t)*(1-smooth(1.12,1.58,t))
     const returnStep=smooth(1.35,1.84,t)*(1-smooth(1.84,2,t))
     const impulse=(a.attack?.landed&&t>1)?min(1.25,a.contact||.38):0
     const age=max(0,(raw-h)*a.duration)
     const echo=impulse*sin(min(PI,age*23))*exp(-10*age)
     const torso=force*(.092*push-.081*load-.066*brace)-.062*echo
     hip.position.x=mix(hip.position.x,right*(-.116*load+.119*push+.05*brace-.055*returnStep),.40*smooth(0,.3,t)*(1-smooth(1.62,2,t)))
     hip.position.y-=.028*force*brace+.022*echo+.017*returnStep
     hip.position.z+=force*(.041*push-.023*load-.025*brace)-.032*echo
     hip.rotation.y+=right*torso
     chest.rotation.x+=.074*force*(push-.48*load-.31*brace)-.094*echo
     chest.rotation.y-=right*(torso*.57+.038*force*brace)
     head.rotation.x-=.058*force*push-.062*echo
     head.rotation.y-=right*torso*.48
     if(!a.preview){
       for(let i=0;i<2;i++){
         const f=feet[i],prior=last[i],lock=anchors[i],v=f.target,sg=f.side,front=sg===right
         if(reset){
           const use=prior.valid&&!cut&&t<.38
           lock.x=use?prior.x:X+c*sg*spread-s*sg*style.reach
           lock.z=use?prior.z:Z-s*sg*spread-c*sg*style.reach
           lock.y=use?prior.y:.003
           lock.turn=use?prior.turn:y+sg*turn
           lock.pitch=use?prior.pitch:0
           lock.down=false
         }
         const pin=w=>{
           const dx=lock.x-X,dz=lock.z-Z
           const ax=dx*c-dz*s,az=dx*s+dz*c
           const weight=w*(1-smooth(.56,.89,hypot(ax-v.x,az-v.z)))
           v.x=mix(v.x,ax,weight);v.z=mix(v.z,az,weight)
           f.turn+=diff(lock.turn,y+f.turn)*weight
         }
         const home=sg*spread,bearing=sg*turn
         if(front){
           const at=heavy?.765:.786
           const swing=smooth(.064,at,t),up=sin(PI*swing)
           const lift=smooth(1.59,1.976,t)
           const travel=swing*(1-lift)
           const step=heavy?.498:.446
           v.x=mix(home,sg*.185,travel)
           v.z=mix(-sg*style.reach,step,travel)
           v.y=.003+up*(heavy?.111:.079)+.070*sin(PI*lift)
           f.turn=mix(bearing,sg*.163,travel)
           f.pitch=up*(.24-.41*swing)+.115*sin(PI*lift)
           if(t<(heavy?.698:.69)){
             pin(1-smooth(.012,.99,swing))
             v.y+=max(0,lock.y-.003)*(1-smooth(0,.39,t))
             f.pitch+=lock.pitch*(1-smooth(0,.39,t))
           }else{
             if(!lock.down){
                lock.down=true
                if(t<1.65){
                   const correction=heavy?.305:.24
                   const progress=smooth(at,1.045,t)
                   const place=mix(step,correction,progress)
                   lock.x=X+c*v.x+s*place;lock.z=Z-s*v.x+c*place;lock.turn=y+f.turn
                }
             }
             if(t<1.976)pin(1-smooth(.022,.97,lift))
           }
         }else{
           const roll=smooth(heavy?.555:.542,.824,t),step=smooth(.69,1.09,t)
           const swing=smooth(.934,1.48,t),air=sin(PI*smooth(.69,1.545,t))
           const reach=mix(heavy?-.307:-.224,-sg*style.reach,swing)
           v.x=mix(sg*.177,home,swing);v.z=reach
           v.y=.003+max(0,lock.y-.003)*(1-smooth(0,.27,t))+.038*roll*(1-step)+air*.077
           f.turn=mix(sg*.246,bearing,swing)
           f.pitch=.29*roll*(1-step)+.214*air+.13*sin(PI*swing)+lock.pitch*(1-smooth(0,.29,t))
           pin(1-smooth(heavy?.642:.63,.962,t))
         }
       }
     }
   }else if(a.state==='parry'){
     const brace=smooth(.01,.26,raw)*(1-smooth(.39,.87,raw))
     const counter=a.counter?smooth(.03,.31,raw)*(1-smooth(.32,.84,raw)):0
     hip.position.y-=.029*brace;hip.position.z+=.024*brace-.042*counter
     chest.rotation.x+=.059*brace-.127*counter;chest.rotation.y-=.11*counter
     head.rotation.x+=.083*counter-.04*brace
     for(let i=0;i<2;i++){
       const f=feet[i],r=last[i]
       if(newMove&&r.valid&&!cut)Object.assign(anchors[i],r)
       if(newMove&&(!r.valid||cut))anchors[i].valid=false
       const anchor=anchors[i],w=1-smooth(.005,.26,raw)
       if(w&&anchor.valid){
         const x=anchor.x-X,z=anchor.z-Z
         f.target.x=mix(f.target.x,x*c-z*s,w);f.target.z=mix(f.target.z,x*s+z*c,w)
         f.target.y+=max(0,anchor.y-.003)*w
         f.turn+=diff(anchor.turn,y+f.turn)*w
       }
     }
   }else if(free){
     const decel=brake*sin(PI*smooth(0,.32,stop))
     const bank=go*Math.min(1,speed/5)
     const sway=sin((cycle+.09)*2*PI)
     hip.position.x+=.019*bank*sway+.021*decel*side
     hip.position.z+=.018*decel*fwd
     hip.position.y-=.027*decel+.011*bank*(1+cos(4*PI*cycle-.86))
     chest.rotation.z+=.034*decel*side-.025*bank*sway
     chest.rotation.x+=.056*decel*fwd
     head.rotation.x-=.042*decel*fwd
     head.rotation.z+=.014*bank*sway
   }
   if(dt>0)for(let i=0;i<2;i++){
      const f=feet[i],v=f.target,r=last[i]
      r.valid=free||strike||a.state==='parry';r.x=X+c*v.x+s*v.z;r.z=Z-s*v.x+c*v.z
      r.y=v.y;r.pitch=f.pitch;r.turn=y+f.turn
   }
   prev=t;active=strike;px=X;pz=Z;yaw=y
 }
 // Capped vertical speed absorbs the discontinuity between authoring clips.
 // Final two-bone IK may lower the hip further to protect a loaded ankle.
 function finish(){
   const p=hip.position,dt=frameDt
   if(dt<=0)return
   if(filter&&!resetMotion&&lastHeight>.15){
     const v=max(-1.48,min(1.34,(p.y-lastHeight)*35))
     vy+= (v-vy)*(1-exp(-dt*43))
     p.y=lastHeight+vy*min(dt,.026)
     p.x=mix(lastX,p.x,1-exp(-dt*70));p.z=mix(lastZ,p.z,1-exp(-dt*60))
   }else vy=0
 }
 function remember(){lastHeight=hip.position.y;lastX=hip.position.x;lastZ=hip.position.z}
 return {drive,finish,remember}
}
