import {V as Vec} from '../l-BkoRo2O1y41P.js'
import {contactFor,beginContact,moveContact,endContact,contactBusy} from './vitality.js'
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
// Hit zones are anchored to the animated bones, not to a static screenshot.
// The face is tested before the chest; outside both, the gesture orbits the camera.
export function createStudioContact(canvas,camera,getActor){
 let signature=''
 function state(){const actor=getActor();return actor?contactFor(actor.root):null}
 function project(point){
   const p=point.project(camera),rect=canvas.getBoundingClientRect()
   return {x:rect.left+(p.x*.5+.5)*rect.width,y:rect.top+(-p.y*.5+.5)*rect.height,visible:p.z>=-1&&p.z<=1}
 }
 function zone(root,name,boneName,offset,rx,ry,minimum){
   const bone=root.getObjectByName(boneName);if(!bone)return null
   const [x,y,z]=offset,center=project(bone.localToWorld(new Vec(x,y,z)))
   if(!center.visible)return null
   const horizontal=project(bone.localToWorld(new Vec(x+rx,y,z))),vertical=project(bone.localToWorld(new Vec(x,y+ry,z)))
   return {region:name,cx:center.x,cy:center.y,rx:Math.max(minimum,Math.abs(horizontal.x-center.x)),ry:Math.max(minimum,Math.abs(vertical.y-center.y))}
 }
 function hit(event){
   const actor=getActor();if(!actor)return null
   const root=actor.root,coarse=event.pointerType==='touch'||event.pointerType==='pen'
   const zones=[zone(root,'head','Head',[0,-.045,.03],.13,.145,coarse?30:22),zone(root,'body','Chest',[0,.055,.025],.23,.25,coarse?34:26)]
   for(const area of zones){
     if(!area)continue
     const dx=(event.clientX-area.cx)/area.rx,dy=(event.clientY-area.cy)/area.ry
     if(dx*dx+dy*dy<=1)return {region:area.region,side:clamp(dx,-1,1),vertical:clamp(-dy,-1,1),x:event.clientX,y:event.clientY}
   }
   return null
 }
 function publish(){
   const value=state(),snapshot=value?{active:value.active,region:value.region,press:+value.press.toFixed(2),hold:+value.hold.toFixed(2),pat:+value.pat.toFixed(2),poke:+value.poke.toFixed(2),afterglow:+value.afterglow.toFixed(2),taps:value.taps,holds:value.holds,pats:value.pats,breath:+value.breath.toFixed(2),busy:contactBusy(value)}:{active:false,busy:false}
   const next=JSON.stringify(snapshot);if(next!==signature){signature=next;canvas.dataset.contact=next}
 }
 return {
   down(event){
     if(event.pointerType==='mouse'&&event.button!==0)return false
     const current=state();if(!current)return false
     if(current.active)return true
     const target=hit(event);if(!target)return false
     beginContact(current,target,event.pointerId);publish();return true
   },
   move(event){
     const current=state();if(!current?.active||current.pointerId!==event.pointerId)return false
     moveContact(current,hit(event),event.clientX,event.clientY);publish();return true
   },
   up(event,cancel=false){
     const current=state();if(!current?.active||current.pointerId!==event.pointerId)return false
     endContact(current,cancel);publish();return true
   },
   cancel(){const current=state();if(current?.active)endContact(current,true);publish()},
   hover(event){return !!hit(event)},
   busy(){return contactBusy(state())},
   publish
 }
}
