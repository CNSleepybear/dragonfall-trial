const {min,max,exp}=Math
const sat=x=>min(1,max(0,x))
const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
const damp=(value,target,rate,dt)=>value+(target-value)*(1-exp(-rate*dt))
// A four-phase breath: inhale, quiet hold, long exhale, release.
// The phase and period differ per companion without moving the feet.
export function breathAt(t,id=0){
 const index=Math.max(0,min(3,id|0)),period=[4.6,4.15,4.35,4.85][id|0]||4.4
 const u=((t/period+[0,.19,.37,.53][index])%1+1)%1
 const value=u<.34?smooth(0,.34,u):u<.45?1:u<.9?1-smooth(.45,.9,u):0
 return 2*value-1
}
function makeContact(){
 return {active:false,pointerId:null,region:'',side:0,vertical:0,press:0,hold:0,pat:0,poke:0,afterglow:0,motion:0,travel:0,age:0,x:0,y:0,taps:0,holds:0,pats:0,breath:0}
}
export function contactFor(root){
 return root.userData.contact??=makeContact()
}
export function beginContact(state,hit,pointerId){
 Object.assign(state,{active:true,pointerId,region:hit.region,side:hit.side,vertical:hit.vertical,travel:0,age:0,x:hit.x,y:hit.y,motion:0})
 state.poke=max(state.poke,.16)
}
export function moveContact(state,hit,x,y){
 if(!state.active)return
 const distance=Math.hypot(x-state.x,y-state.y)
 state.travel+=distance;state.motion=sat(state.motion+distance/30)
 if(hit){state.region=hit.region;state.side=hit.side;state.vertical=hit.vertical}
 state.x=x;state.y=y
}
export function endContact(state,cancel=false){
 if(!state.active)return false
 if(!cancel){
   if(state.travel<9&&state.age<.6){state.poke=1;state.taps++}
   else if(state.region==='head'&&state.travel>=12){state.afterglow=1;state.pats++}
   else if(state.hold>.25){state.afterglow=max(state.afterglow,.55);state.holds++}
 }
 state.active=false;state.pointerId=null
 return true
}
export function advanceContact(state,dt){
 if(!(dt>0))return state
 const step=min(dt,.12)
 state.age=state.active?state.age+dt:0
 const holdTarget=state.active&&state.travel<9?smooth(.24,.62,state.age):0
 const patTarget=state.active&&state.region==='head'&&state.travel>=12?.55+.45*state.motion:0
 state.press=damp(state.press,state.active?1:0,state.active?18:10,step)
 state.hold=damp(state.hold,holdTarget,holdTarget>state.hold?10:5,step)
 state.pat=damp(state.pat,patTarget,patTarget>state.pat?14:4.5,step)
 state.poke*=exp(-4.2*dt);state.afterglow*=exp(-1.35*dt);state.motion*=exp(-6*dt)
 if(!state.active){state.side*=exp(-2.4*dt);state.vertical*=exp(-2.4*dt)}
 if(state.poke<.0001)state.poke=0;if(state.afterglow<.0001)state.afterglow=0
 return state
}
export function contactBusy(state){
 return !!state&&(state.active||state.press>.005||state.hold>.005||state.pat>.005||state.poke>.005||state.afterglow>.005)
}
