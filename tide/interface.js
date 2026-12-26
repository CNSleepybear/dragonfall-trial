import {CF_HERO_GIRL_ID} from '../silver/coverflow.js'
import {lamps,bestOf,period,X,Z} from './trial.js'
const color=l=>'#'+l.hue.toString(16).padStart(6,'0')
const verses=['共鸣升两级','回四成血，补一药','加耐力，重置战技']
const route=s=>s.order.map(k=>lamps[k].mark).join('　→　')||'未点亮'
const strip=()=>'<div class="gates">'+lamps.map((l,i)=>`<div style="--ink:${color(l)}"><b>${l.mark}</b><span>${verses[i]}</span></div>`).join('')+'</div>'
export function trialMenu(panel,btn,cast){
 return panel('归潮台','三灯试炼　 /　单人',
   '<div class="tidalText">任选一盏灯，击退灯下残影。每过一渡，可回台心收分，也可继续点灯。<br>倒下会失去本轮分数。各角色独立记分，主线存档照旧。</div>'+strip()+
   '<p class="tideHint">选择角色出战　·　最高分</p><div class="members">'+
   [0,1,2,3,4].map(i=>btn('tide-'+i,`<img src="./art/silver-portraits/g${CF_HERO_GIRL_ID[i]}.webp" alt=""><b style="color:${cast[i].color}">${cast[i].name}</b><small>${cast[i].skill}</small><small>${bestOf(i)?bestOf(i)+' 分':'尚未收分'}</small>`,'btn')).join('')+
   '</div><div class="trailNav">'+btn('home','返回标题')+'</div>','tidePanel')
}
export function trialGuide(panel,btn,level){
 const s=level.tide
 return panel('渡潮诀','归潮台　 /　'+route(s),
   '<div class="tidalText">靠近未燃的灯按 E。守住一盏灯，就能取得相应的祝福。每渡结束，可到台心金环按 E 收分。</div>'+strip()+
   '<div class="tidalText">每 6.4 秒涨潮，回到本渡的灯圈内，或在潮来时闪避。精准闪避或弹反可得一层潮盾，抵消一次潮蚀。潮蚀消耗 12 生命和 18 耐力，至少保留 1 点生命。<br><br>第三渡首次涨潮时会有增援。三渡各值 100、180、320 分。无伤多得 40 分，每次精准闪避或弹反加 15 分，每渡最多计两次。倒下则本轮作废。</div>'+
   '<p class="tideHint">J 轻击　K 重击　F 弹反　空格 闪避　Q 战技　R 饮药</p><div class="trailNav">'+btn('back','返回','btn primary')+'</div>','tidePanel')
}
export function trialEnd(panel,btn,level){
 const s=level.tide,failed=s.result==='lost'
 return panel(failed?'灯火沉海':s.result==='whole'?'三灯同明':'收灯归岸','归潮台　 /　'+route(s),
    '<div class="shoreScore">'+(failed?'未带回':'带回')+'<strong>'+s.points+'</strong>分</div><div class="tidalText">'+
    (failed?'本轮分数已失去。':s.improved?(s.recorded?'已刷新角色纪录。':'浏览器存储不可用，本次纪录仅在本场有效。'):'已平安归岸。')+
    '　最高 '+s.best+' 分　·　'+Math.floor(s.runTime)+' 秒</div><div class="trailNav">'+btn('tide-retry','再次挑战','btn primary')+btn('tide','更换角色')+btn('home','返回标题')+'</div>','tidePanel'+(failed?'':' ashore'))
}
let board,label,score,row,copy,bar,last,compass,me,marks
export function removeTide(){board?.remove();board=null;document.body.classList.remove('undertide')}
export function showTide(game,view){
 if(!board||!board.isConnected){
   document.body.classList.add('undertide')
   board=document.createElement('div');board.id='seaLog'
   board.innerHTML='<div><b></b><em></em></div><section></section><div class="ebb"><i></i></div><p></p>'
   document.getElementById('hud').appendChild(board)
   compass=document.createElementNS('http://www.w3.org/2000/svg','svg')
   compass.id='seaMap';compass.setAttribute('viewBox','-11 -11 22 22')
   compass.innerHTML='<circle r="9.25" fill="#0a1723cc" stroke="#c8ac79" stroke-width=".24"/><circle r="1.65" fill="none" stroke="#ffdc8c" stroke-width=".21"/>'+lamps.map(l=>`<g transform="translate(${l.x-X} ${l.z-Z})"><circle r="1.15" fill="${color(l)}"/><circle r="2.85" fill="none" stroke="${color(l)}" stroke-width=".25"/></g>`).join('')+'<path d="M0 -2.25L1.3 1.2 0 .65 -1.3 1.2Z" fill="white" stroke="#182027" stroke-width=".24"/>'
   marks=compass.querySelectorAll('g')
   me=compass.lastChild;board.appendChild(compass)
   ;[label,score,row,bar,copy]=board.querySelectorAll('b,em,section,i,p');last=''
 }
 const s=game.tide,active=s.active>=0,n=s.order.length
 const p=game.players[0]
 me.setAttribute('transform',`translate(${p.x-X} ${p.z-Z}) rotate(${view.yaw*57.29578})`)
 const key=JSON.stringify([s.active,s.incoming,n,s.points,s.protected,s.shell,s.order,s.flash>0,s.message,Math.ceil(s.timer*10)])
 if(key===last)return
 last=key
 marks.forEach((g,i)=>{g.style.opacity=s.order.includes(i)?'.21':'1';g.lastChild.style.display=s.active===i?'':'none'})
 compass.children[1].style.opacity=n>0&&!active?1:.24
 const wave=['一','二','三'][n],warn=s.timer<=2.45&&!s.protected&&!s.shell
 label.textContent=active?'第'+wave+'渡　·　'+lamps[s.active].name:'归潮台　·　'+n+' / 3'
 score.textContent=s.points+' 分'
 const strip=lamps.map((l,i)=>`<span style="--ink:${color(l)}" class="${s.active===i?'live':s.order.includes(i)?'done':''}">${s.order.includes(i)?'◆ ':''}${l.mark}</span>`).join('')+
    (active?`<strong>${s.shell?'潮盾　':''}${s.protected?'灯下　':''}${(Math.ceil(s.timer*10)/10).toFixed(1)} s</strong>`:'<strong>M　渡潮诀</strong>')
 if(row.dataset.stamp!==strip){row.dataset.stamp=strip;row.innerHTML=strip}
 board.classList.toggle('fight',active)
 board.classList.toggle('danger',active&&warn)
 bar.style.transform='scaleX('+Math.max(0,s.timer/period)+')'
 copy.textContent=s.flash>0?s.message:active?(s.incoming&&!warn?'潮至增援 · 留意身后':warn?'潮水将至 · 回灯圈或闪避':s.protected?'灯圈护身 · 击退残影':'击退残影 · 涨潮时回灯圈'):n===0?'走近任一盏灯，按 E 点亮':n<3?'台心收分，或点下一盏灯':'回台心金环，按 E 归岸'
}
