import { renderCamp } from './camp.js'
import { book, clock, model, startRun, startChain, equip } from './chronicle.js'
import { openForge } from './forge-ui.js'
const save=book()
let pick={...save.read().pick},day
function draw(message=''){
  const m=model(save.read(),pick)
  day=m.day;pick.depth=m.depth
  renderCamp({...m,message,volatile:save.volatile},act)
}
function act(type,i){
  const d=save.read()
  if(type==='home'){location.href='./index.html';return}
  if(type==='wild'){
    d.pick={...pick}
    if(!save.write(d))return draw('记录已更新，请重试')
    location.href='./silver-play.html?wild=1'
    return
  }
  if(type==='forge')return openForge({hero:pick.hero,read:save.read,write:save.write,close:()=>draw('新配装将在下次出发时生效')})
  if(type==='daily'){
    const c=clock()
    Object.assign(pick,{zone:c.zone,mode:c.mode,depth:1})
  }
  if(['zone','mode','hero','depth'].includes(type))pick[type]=i
  if(type==='start'||type==='resume'||type==='chain'){
    if(type==='resume'&&!d.run)return draw('之前的战斗已经结束')
    if(type!=='resume'){
      if(d.run&&!confirm('新巡礼会覆盖原来的战前存档和随身余烬。确定重新出发？'))return
      if(type==='chain')startChain(d,pick.hero)
      else startRun(d,pick)
      if(!save.write(d))return draw('记录已更新，请重试')
    }
    const query=save.localOnly?'#guest='+[d.run.zone,d.run.mode,d.run.hero].join('-'):''
    location.href='./silver-play.html?night='+d.run.id+query
    return
  }
  const message=type==='relic'?equip(d,i):''
  d.pick={...pick}
  if(!save.write(d))return draw('记录已更新，请重试')
  draw(message)
}
window.addEventListener('pageshow',e=>{if(e.persisted){pick={...save.read().pick};draw()}})
window.addEventListener('storage',()=>draw())
setInterval(()=>{if(day!==clock().day)draw('新一日的委托已经送达')},1000)
draw()
