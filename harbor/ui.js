import {CF_HERO_GIRL_ID} from '../silver/coverflow.js'
import {opening, LINK_WINDOW} from '../actors/combat-flow.js'
import {X,Z,best,medal,limit} from './dock.js'
const classes=['时计速斩','紫晶霜潮','蔷薇破韧','月华圣杖','齿轮风暴']
const labels=['薇尔拉','露克丝','赤璃','月眠','青栀']
const clock=s=>Math.ceil(s*10)/10
const routes='<div class="hRoutes"><div><b>西　吊桥</b>循金灯过桥，途中有巡守</div><div><b>东　水闸</b>青灯旁开闸，水落时穿渠</div></div>'
export function menu(panel,btn,cast){
 return panel('沉钟船坞','夜渡　 /　单人挑战',
 '<div class="tidalText">第二声钟响前，击退北岸禁卫，取下铜舌，回南岸登舟。<br>首次移动或出招后开始计时，共 84 秒。</div>'+routes+
 '<p class="tideHint">选择角色出发　·　最快返航</p><div class="members">'+[0,1,2,3,4].map(i=>btn('dock-'+i,`<img src="./art/silver-portraits/g${CF_HERO_GIRL_ID[i]}.webp" alt=""><b style="color:${cast[i].color}">${cast[i].name}</b><small>${classes[i]}</small><small>${medal(i)?'◆ ':''}${best(i)?best(i).toFixed(2)+' 秒':'尚未返航'}</small>`)).join('')+
 '</div><div class="tidalText">首次成功解锁「听潮」，下次提前一秒预警。<br>首声钟前走不同路线往返，可获「双渡」印记。</div><div class="trailNav">'+btn('home','返回标题')+'</div>','tidePanel dockPanel')
}
export function guide(panel,btn,g){
 const d=g.dock
 return panel('夜渡令','沉钟船坞　 /　'+(d.best?'听潮已启':'初渡'),
 '<div class="tidalText">先去北岸「钟」处，打败守钟禁卫，靠近铜舌按 E。返回南岸「舟」处，在金环内按 E 登舟。</div>'+routes+
 '<div class="tidalText">两岸都有青色绞盘。按 E 放水，吊桥升起，水渠最多开放 16 秒。再按 E 可合闸放桥。每 42 秒一次大潮会提前关闸。水线转红时尽快离开水渠，被冲回会损失 18 点生命，铜舌也会落回原处。<br><br>金闪时按 F 弹反，趁对手破势在近处按 K 使出「回锋」。命中原目标返还 12 耐力。第二声钟响后只能空手返航。</div>'+
 '<p class="tideHint">当前路线　'+(d.steps.join(' → ')||'尚未渡水')+'　·　警示提前 '+d.warning+' 秒</p><div class="trailNav">'+btn('back','继续','btn primary')+'</div>','tidePanel dockPanel')
}
export function result(panel,btn,g){
 const d=g.dock,success=d.result==='clear'
 return panel(success?'铜舌归舟':d.result==='lost'?'沉入潮中':'空舟返航','沉钟船坞　 /　'+labels[g.players[0].hero],
 '<div class="shoreScore">'+(success?'返航':'用时')+'<strong>'+d.clock.toFixed(2)+'</strong>秒</div><div class="tidalText">'+
 (success?(d.double?'◆ 双渡达成　·　':'')+(d.newBest?(d.recorded?'最快纪录已更新':'纪录仅在本场有效'):'平安返航'):'未带回铜舌，可再次挑战。')+
 '<br>路线　'+(d.steps.join(' → ')||'未渡水')+'　 /　开闸 '+d.uses+' 次　 /　被冲回 '+d.floods+' 次'+
 (success?'<br>听潮　·　此角色下次提前 6 秒收到涨潮预警':'')+'</div><div class="trailNav">'+btn('tide-retry','再渡一次','btn primary')+btn('dock','选择角色')+btn('home','返回标题')+'</div>','tidePanel'+(success?' ashore':''))
}
let board,dial,tip,bar,word,icon,position,low,span,mark,rip
export function removeDock(){board?.remove();board=null;rip?.remove();rip=null;document.body.classList.remove('inDock')}
export function counter(g){
 const hud=document.getElementById('hud')
 const choices=g.players.map(p=>{
   if(!p.hp || p.down || g.status!=='playing' || p.sta<29) return null
   if(p.reversal>0) return ['瞬隙','返月',p.reversal/1.52]
   if(p.reprisal>0) {
     const tgt=g.enemies.find(e=>e.id===p.reprisalId)
     if(tgt?.hp>0 && tgt.state==='stun' && (!p.lock || p.lock===tgt) && Math.hypot(tgt.x-p.x,tgt.z-p.z)<=3.95)
       return ['破势','回锋',p.reprisal/.98]
   }
   if(opening(p,g.enemies)) return ['连中','折月',p.linkLeft/LINK_WINDOW]
   return null
 })
 if(!choices.some(Boolean)){if(rip)rip.hidden=true;return}
 if(!rip?.isConnected){
   rip=document.createElement('div')
   rip.id='returnCut'
   rip.innerHTML='<span><b></b><em></em><i></i></span>'.repeat(2)
   hud.append(rip)
 }
 rip.hidden=false
 for(const [i,slot] of Array.from(rip.children).entries()){
   const c=choices[i]
   slot.hidden=!c
   if(!c)continue
   const [label,action,remaining]=c
   const key=i===1?'2':matchMedia('(pointer: coarse)').matches?'重击':'K'
   const title=(g.players.length>1?(i+1)+'P · ':'')+label
   const text=key+'　'+action
   if(slot.children[0].textContent!==title)slot.children[0].textContent=title
   if(slot.children[1].textContent!==text)slot.children[1].textContent=text
   slot.children[2].style.transform='scaleX('+Math.min(1,remaining)+')'
 }
}
export function hud(g,view){
 const d=g.dock,p=g.players[0]
 if(!board?.isConnected){
    board=document.createElement('section');board.id='dockLog'
    board.innerHTML=`<div><div class="timer"><b>沉钟船坞</b><span></span></div><article></article><div class="htrack"><i></i></div><small></small></div>
    <svg id="dockMap" viewBox="-12 -14 21 28" aria-label="北岸为钟楼，南岸为渡船"><rect x="-9" y="-11" width="14" height="5.5"/><rect x="-9" y="5.5" width="14" height="5.5"/>
    <path class="sky" d="M-6.35 -5.6V5.6" stroke="#f6ca79"/><path class="cut" d="M.2 -5.6V5.6" stroke="#72f3e4"/>
    <circle cx="3.37" cy="7.18" r="1.08" fill="#71e6dd"/><circle cx="3.37" cy="-7.18" r="1.08" fill="#71e6dd"/>
    <circle id="goalD" cx="-1.6" cy="-9.2" r="1.45" fill="#ffcc6a"/>
    <path id="youD" d="M0 -2 L1.35 1.35 0 .84 -1.35 1.35Z" stroke="#040a11" stroke-width=".28" fill="#fff"/></svg>`
    document.getElementById('hud').appendChild(board)
    document.body.classList.add('undertide','inDock')
    ;[dial,word,bar,tip,span,low,mark,position]=board.querySelectorAll('span,article,i,small,.sky,.cut,#goalD,#youD')
 }
 const x=p.x-X,z=p.z-Z,goal=d.carry||d.expired
 const urgent=d.open>0&&d.open<=d.warning,warning=d.expired||urgent||limit-d.clock<=10
 position.setAttribute('transform',`translate(${x.toFixed(2)} ${z.toFixed(2)}) rotate(${(view.yaw*57.29578).toFixed(2)})`)
 mark.setAttribute('cy',goal?9.05:-9.2)
 span.style.opacity=d.lift>.018?.12:1
 low.style.opacity=d.lift>.76?1:.12
 board.classList.toggle('alarm',warning)
 const put=(el,text)=>{if(el.textContent!==text)el.textContent=text}
 put(dial,d.expired?'钟期已过':d.started?clock(limit-d.clock).toFixed(1)+' 秒':'待出发')
 const action=d.expired?'回南岸空手登舟':d.carry?'铜舌在身 · 回南岸登舟':!d.guarded?'按 E 取铜舌':z<-4.9?'击退守钟禁卫':'北岸取铜舌'
 put(word,d.show>0?d.msg:action)
 put(tip,d.expired?'沿西桥回到金环':d.open>0?(urgent?'即将合闸  ':'水渠通行  ')+clock(d.open).toFixed(1)+' 秒　·　M 规则':d.lift>0?'西桥落下中…':'西桥通行　·　东闸 E 放水　·　M 规则')
 bar.style.transform='scaleX('+Math.max(0,d.open>0?d.open/16:d.meter/42)+')'
}
