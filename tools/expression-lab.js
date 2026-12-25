import {makeView} from '../l-MxOZSDh5AYPn-v39.js'
import {c as game} from '../l-jxrfwNPrmWvy-v39.js'
import {i as realm} from '../l-B6C_lui8DnNv.js'
import {startSilk} from '../silk/trial.js'

const hero=Math.max(0,Math.min(3,Number(new URLSearchParams(location.search).get('hero'))||0))
const canvas=document.querySelector('canvas')
const view=makeView(canvas,{quality:'high',stats:false,shake:false,traceWater:true,taa:true,msaa:true,film:true,detail:true},()=>{})
await Promise.all([view.ready,view.loadCast([hero],false)])
const save=realm([hero]);save.realm.seenVista=true;save.realm.lever=true
const level=startSilk(game,save,()=>{},false),d=level.silk,p=level.players[0]
d.active=false;d.stage=0
Object.assign(d.boss,{hp:0,state:'dead',aggro:false,attack:null})
d.onLens=cam=>{
  const yaw=p.yaw||0,dead=p.state==='dead'
  cam.position.set(p.x+Math.sin(yaw)*(dead?-.8:2.1)+Math.cos(yaw)*(dead?2.8:.45),dead?4.35:4.82,p.z+Math.cos(yaw)*(dead?-.8:2.1)-Math.sin(yaw)*(dead?2.8:.45))
  cam.lookAt(p.x,dead?3.55:4.62,p.z);cam.fov=dead?34:27
}
view.bind(level)
const light=view.courtLighting();await light.ready
function render(state){
  Object.assign(p,{state,phase:state==='hurt'?.08:state==='dead'?.72:0,realPhase:state==='hurt'?.08:state==='dead'?.72:0,duration:.9,hp:state==='dead'?0:p.maxHp,age:state==='dead'?1.2:.08})
  for(let i=0;i<16;i++)view.render(1/60,level,1/60)
  view.resetHistory();view.render(0,level,0)
  window.__captureReady=state
}
window.setExpressionState=render
window.__labReady=true
render('hurt')
