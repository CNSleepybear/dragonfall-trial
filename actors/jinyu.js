import {ornaments} from './feather.js'
import {makeSilk} from './silk.js'
import {animation} from './acting.js'
import {freeHand} from './glove.js'
import {expression} from './expression.js'
export function performanceRig(root,body,hip,chest,head,legs,arms,skin,contact){
 const ornament=ornaments(head)
 const train=makeSilk(body,hip,legs,root)
 const act=animation(hip,chest,head,arms)
 const face=expression(skin,contact),curl=freeHand(body,skin,arms)
 return {
   pose(dt,t,a,hit,go,speed,phase,spin,brake,stop){face.update(dt,t,a,hit,go,speed,phase,spin);curl(dt,t,a,face.state.A,go);act(t,a,hit,go,speed,phase,spin,brake,stop)},
   cloth:true,
   after(dt,t,a,g,v,r,p){train.tick(dt,t,a,g,v,r,p);ornament.tick(dt,t,a,g,v,r)},
   dispose(){train.dispose();ornament.dispose()}
 }
}
