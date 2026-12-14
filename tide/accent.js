// Artist channels sampled from Blender at 201 points. Index 100 is contact,
// not half the clip. Attacks keep their actual simulation time and duration.
import {timing} from './timings.js'
const {min,max,abs,sin,PI,exp}=Math
const sat=x=>min(1,max(0,x)),mix=(x,y,t)=>x+(y-x)*t
function sample(values,x){
 x=sat(x/200)*200
 const i=min(199,x|0)
 return mix(values[i],values[i+1],x-i)
}
function impact(a){
 const h=a.attack?.hits?.[0]
 return h>0&&a.duration>h?h/a.duration:a.state==='heavy'?.45/.95:a.combo===2?.24/.67:.155/.455
}
function key(t,h){return t<=h?100*t/h:100+100*(t-h)/(1-h)}
export function retime(a,id){
 if(a.state!=='heavy'&&a.state!=='light')return a
 const h=impact(a),u=sat(a.phase||0),f=sample(timing[a.state].clock,key(u,h))
 const phase=mix(u,f<=100?h*f/100:h+(1-h)*(f-100)/100,[.71,.81,1,.92][id])
 return {...a,phase,realPhase:u}
}
export function bodyAccent(id,hip,chest,head,arms){
 let kick=0,lag=0,age=1,amount=0,previous='',serial=-1,seen=0
 const scale=[.72,.87,1,1.06][id]
 return function(dt,a,h){
   const state=a.state,raw=a.realPhase??a.phase??0
   if(dt>.14||state==='dead'||state==='dodge'){kick=lag=0;age=1;amount=0}
   if(state!==previous||serial!==a.combo||raw<seen-.18){age=1;amount=0}
   previous=state;serial=a.combo;seen=raw
   const strike=state==='heavy'||state==='light'
   if(strike&&raw>=h&&age>=1&&!amount&&(a.attack?.landed||a.contact>.03)){
     age=0;amount=min(1.16,max(a.contact||0,state==='heavy'?.85:.33))
   }
   let drive=0,side=(a.combo===1&&state==='light')?-1:1
   if(strike){
      const curve=timing[state],t=key(raw,h),force=scale*(state==='heavy'?1:a.combo===2?.87:a.combo===1?.62:.52)
      const load=sample(curve.load,t)*force,settle=sample(curve.settle,t)*force
      const w=side*(load-.68*settle),power=amount*exp(-age*19)
      hip.position.y-=.052*load+.016*settle
      hip.position.z+=-.030*load+.052*settle
      hip.rotation.y-=.083*w
      chest.rotation.x+=.112*load+.109*settle-.118*power
      chest.rotation.y+=.215*w
      chest.rotation.z+=side*(.064*load-.104*settle)
      head.rotation.x-=.099*load+.085*settle
      head.rotation.y-=.146*w
      arms[1].upper.rotation.z-=.106*load
      arms[1].lower.rotation.x+=.103*settle
      drive=.095*settle-.17*power
      age+=dt
   }else if(state==='hurt'||a.hitForce>0&&a.reactionAge<.17){
      const t=200*(state==='hurt'?raw:a.reactionAge/.17),curves=timing.hurt
      const s=a.hitSide||-1,weight=(a.hitForce||.85)*scale
      const c=sample(curves.chest,t)*weight,n=sample(curves.head,t)*weight,p=sample(curves.hip,t)*weight
      hip.position.y-=.084*p;hip.position.z-=.055*p
      hip.rotation.y+=s*.104*p;hip.rotation.z+=s*.052*p
      chest.rotation.x+=.224*c
      chest.rotation.z+=s*.19*c;chest.rotation.y+=s*.23*c
      head.rotation.x+=.19*n-.175*c
      head.rotation.y-=s*.21*n;head.rotation.z-=s*.12*n
      arms[1].upper.rotation.z-=s*.16*n
      arms[1].lower.rotation.x-=.29*p
      drive=.14*n
   }else if(state==='parry'&&a.counter){
      drive=-.11*sin(PI*raw);hip.position.y+=drive*.27
   }
   // Stable at 30/60/120 Hz. Frozen animation time also holds follow-through.
   const n=max(1,Math.ceil(min(.1,dt)*120)),d=min(.1,dt)/n
   for(let i=0;i<n;i++){lag+=(drive*258-258*kick-22*lag)*d;kick+=lag*d}
   if(abs(kick)>.00004){chest.rotation.x+=kick;head.rotation.x-=.76*kick;arms[1].upper.rotation.x+=.82*kick}
 }
}
