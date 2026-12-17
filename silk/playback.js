// Replay the QA controller's unmodified inputs. No serialized character poses or renders.
import tape from './route.js'
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
const cuts=[0,231,436,753,871,1118]
export function playback(level,view,bar,clock){
 const d=level.silk
 let cue=null
 let frame=0,bucket=0,muted=true,cut=-1,playing=false
 const size=tape.length
 bar.max=size
 function apply(end,seek){
   if(seek&&end!==frame+1)view.clearContact?.()
   if(end<frame){
      d.restart();frame=0;cut=-1
   }
   while(frame<end&&!d.result){
      muted=seek&&frame<end-1
      level.update(1/60,[tape[frame++]])
   }
   muted=true
   let next=cuts.length-1;while(next>0&&cuts[next]>frame)next--
   if(next!==cut||seek)view.resetHistory()
   cut=next
   bar.value=frame
   clock.textContent=(frame/60).toFixed(2)+' s　/　'+(d.result==='clear'?'破阵':d.stage===2?'焚翼':d.active?'守心':'入廊')+'　·　回锋 '+d.counters
   return frame>=size||!!d.result
 }
 function lens(cam){
   const p=level.players[0],b=d.boss
   const dx=b.x-p.x,dz=b.z-p.z,n=Math.max(.02,Math.hypot(dx,dz)),u=dx/n,v=dz/n
   const f=(frame-cuts[cut])/((cuts[cut+1]||size)-cuts[cut])
   if(cut===0){
      cam.position.set(p.x+.47-1.24*f,5.39+.23*f,p.z+4.38)
      cam.lookAt(p.x+.05,4.51,p.z-3.6);cam.fov=52
      return
   }
   // Local coordinates relative to the line between the two actors.
   const [far,x,y,ay,zoom]=cut===1?[4.91,2.47-f,5.14,4.68,55]:
     cut===2?[4.36+.46*f,-3.56+.3*f,5.37+.38*f,4.61,46]:
     cut===3?[5.1+f,2.65-.64*f,4.72+.58*f,4.99,55]:
     cut===4?[4.7-.7*f,2.52+f,5.47,4.73,54]:
     [2.79+f,-4.21-f,4.53+.65*f,4.61,51]
   cam.position.set(p.x-u*far-v*x,y,p.z-v*far+u*x)
   cam.lookAt(p.x+.61*dx,ay,p.z+.61*dz);cam.fov=zoom
 }
 return {
    get active(){return playing},
    get finished(){return frame>=size||!!d.result},
    setCue(fn){cue=fn},
    emit(e){if(playing&&!muted&&e.type==='hit')cue?.(e);if(playing&&!muted&&!['toast','save'].includes(e.type))view.emit(e)},
    start(){view.clearContact?.();playing=true;d.restart();frame=bucket=0;cut=-1;apply(0,true)},
    stop(){if(playing){playing=false;d.restart();frame=bucket=0}},
    seek(t){bucket=0;return apply(clamp(Math.round(t),0,size),true)},
    advance(dt){
       bucket+=dt*60;const count=Math.floor(bucket+1e-8)
       bucket-=count;return apply(Math.min(frame+count,size),false)
    },
    lens
 }
}
