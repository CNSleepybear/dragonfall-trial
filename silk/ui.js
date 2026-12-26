import {CF_HERO_GIRL_ID} from '../silver/coverflow.js'
import {record,forms,X} from './trial.js'
const names=['薇尔拉','露克丝','赤璃','月眠','青栀'],paths=['守心','燃魂']
const choices='<div class="vows"><section><b>守　 /　守心</b>回 28 灯火，每阶段抵挡一次风袭</section><section><b>燃　 /　燃魂</b>献出最多 18 灯火，伤害提高 18%</section></div>'
export function menu(panel,btn,cast){
 const cards=[0,1,2,3,4].map(i=>{
   const run=record(i)
   return btn('silk-'+i,'<img src="./art/silver-portraits/g'+CF_HERO_GIRL_ID[i]+'.webp" alt=""><b style="color:'+cast[i].color+'">'+cast[i].name+'</b><small>'+(run?(run.clean?'◆ ':'')+run.time.toFixed(2)+' 秒':'尚未破阵')+'</small>')
 }).join('')
 return panel('悬火绸廊','第三试　 /　照夜侯',
 '<div class="tidalText">穿过长廊，风起前进入金色区域。<br>在尽头任选一盏灯按 E，护着灯火击败照夜侯。</div>'+choices+
 '<p class="tideHint">独立挑战　·　选择出战角色</p><div class="members">'+cards+'</div><div class="trailNav">'+btn('home','返回标题')+'</div>','tidePanel silkPanel')
}
export function guide(panel,btn,g){
 return panel('护灯诀','悬火绸廊　 /　单人挑战',
 '<div class="tidalText">风袭前约两秒，地面出现一片金光。站在金光里可回 6 灯火，否则会损失 21 灯火并被推开。第二阶段每次损失 26。灯灭或倒下都会失败。</div>'+choices+
 '<div class="tidalText">任一灯座旁按 E 可借火 36 点，两座共用 14 秒冷却。弹反回 14，精准闪避回 9，受击损失 9。<br>金光闪现时按 F，趁对方失衡按 K 回锋。迟月会停顿，万灯坠覆盖一圈。转阶段暂时无法伤到照夜侯。</div><div class="trailNav">'+btn('back','继续','btn primary')+'</div>','tidePanel silkPanel')
}
export function result(panel,btn,g){
 const d=g.silk,ok=d.result==='clear',clean=ok&&!d.misses&&!d.hits
 const who=names[g.players[0].hero]
 const title=ok?'天灯未熄':d.result==='dark'?'灯尽长廊':'羽落绸廊'
 const note=ok?(clean?'◆ 无瑕　·　全程未受击，也未被风卷走':'照夜侯已退　·　灯火尚存'):(d.result==='dark'?'风来时进入金色区域，灯座旁按 E 借火。':'迟月有一次假动作，等金光闪现再弹反。')
 return panel(title,'悬火绸廊　 /　'+who+'　·　'+(paths[d.path]||'未点灯'),
 '<div class="shoreScore">用时<strong>'+d.clock.toFixed(2)+'</strong>秒</div><div class="tidalText">'+note+
 '<br>灯火 '+Math.ceil(d.light)+'　 /　回锋 '+d.counters+'　 /　化解 '+d.reads+'　 /　失守 '+d.misses+
 (ok?'<br>'+(d.improved?(d.recorded?'个人最快纪录已更新':'本轮纪录仅在当前场次有效'):'个人最快　'+d.best.time.toFixed(2)+' 秒'):'')+
 '</div><div class="trailNav">'+btn('tide-retry','再入长廊','btn primary')+btn('silk','更换角色')+btn('home','返回标题')+'</div>','tidePanel silkPanel'+(ok?' ashore':''))
}
let box,enemy,integrity,stamp,fill,time,progress,advice,tag,wind,forecast,name,rhythm,meter
const put=(el,text)=>{if(el.textContent!==text)el.textContent=text}
export function clear(){box?.remove();box=null;document.body.classList.remove('silkHUD')}
export function hud(g,view){
 const p=g.players[0],d=g.silk,b=d.boss
 if(!box?.isConnected){
    document.body.classList.add('undertide','silkHUD')
    box=document.createElement('div');box.id='silkStatus'
    box.innerHTML=`<section class="flame"><header><b>命 灯</b><span></span><time></time></header><div class="wick"><i></i></div><small></small></section>
    <section class="master"><header><em></em><strong></strong><span></span></header><div class="hp"><i></i></div><div class="poise"><i></i></div><small></small></section>
    <div class="gale"><b></b><span></span></div><div class="message"></div>`
    document.getElementById('hud').append(box)
    ;[integrity,time,fill,stamp]=box.querySelectorAll('.flame span,.flame time,.wick i,.flame small')
    enemy=box.querySelector('.master')
    ;[tag,name,meter,progress,rhythm,advice]=enemy.querySelectorAll('em,strong,span,i,small')
    wind=box.querySelector('.gale');forecast=box.querySelector('.message')
    box.querySelector('.flame').append(wind,forecast)
 }
 const pct=b.hp/b.maxHp,stage=d.stage
 enemy.hidden=!d.active
 if(d.active){
    put(name,'照 夜 侯　·　晏 翳')
    put(meter,Math.ceil(pct*100)+'%')
    put(tag,stage===1?'壹　敛羽':'贰　焚翼')
    progress.style.transform='scaleX('+pct+')'
    rhythm.style.transform='scaleX('+b.poise/b.maxPoise+')'
    let tell=b.state==='windup'&&b.attack
    enemy.classList.toggle('second',stage===2)
    enemy.classList.toggle('react',!!tell&&b.duration-b.age<.207)
    put(advice,tell?forms[b.form].name+(b.form===1&&b.phase>.39&&b.phase<.72?'　·　迟拍':''):
      b.state==='unfurl'?'焚翼　·　暂避':b.state==='stun'?'破势':'')
 }
 put(integrity,Math.ceil(d.light)+' / 100')
 put(time,d.clock.toFixed(1)+' s')
 fill.style.transform='scaleX('+d.light/100+')'
 box.classList.toggle('waning',d.light<29)
 put(stamp,!d.active?'择灯迎战　·　M 规则':paths[d.path]+(d.shield?' ◆':'')+'　/　'+(d.refill>0?'借火 '+Math.ceil(d.refill)+' 秒':'可借火')+'　/　M 规则')
 const soon=d.started&&d.gustIn<2.38
 wind.hidden=!soon;wind.classList.toggle('safe',d.safe)
 if(soon){
    const side=d.side*(d.lens?.right??Math.cos(Number.isFinite(view?.yaw)?view.yaw:0))
    put(wind.firstElementChild,d.safe?'已入金光':absSide(side))
    put(wind.lastElementChild,'风袭　'+(Math.ceil(d.gustIn*10)/10).toFixed(1)+' s')
 }
 let note=d.msgTime>0?d.msg:!d.active&&d.near<0?(p.z>3.2?'穿过长廊，风起前移入金光':'靠近灯座按 E　·　守心或燃魂'):''
 forecast.hidden=!note||soon;put(forecast,note)
}
function absSide(s){return Math.abs(s)<.36?'移入金光':s<0?'‹　左侧金光':'右侧金光　›'}
