import {zones,modes,modifiers,timeText,relics,startRun,startChain,blessings} from './chronicle.js'
import {hazardNames,gap} from './omens.js'
import {LORDS} from './lords.js'
const $=id=>document.getElementById(id)
const on=(id,fn)=>$(id).addEventListener('click',fn)
const home=()=>location.replace('./pilgrimage.html')
const button=(id,txt,main=false)=>'<button class="btn '+(main?'primary':'ghost')+'" id="'+id+'">'+txt+'</button>'
const toc=[['J','轻击'],['K','重击'],['F','弹反'],['Space','闪避'],['Q','战技'],['R','饮药'],['E','互动'],['X','跳跃'],['Tab','锁定'],['[ ]','换敌']]
export function setup(r,save){
  document.body.classList.add('night')
  const css=document.createElement('link');css.rel='stylesheet';css.href='./pilgrimage/watch.css';document.head.append(css)
  const area=zones[r.zone],mode=modes[r.mode],desc=r.mod>=0?'今日 · '+modifiers[r.mod].join('　'):''
  document.querySelector('.load-box h1').textContent=area.name+'　·　'+mode.name
  document.querySelector('.load-box p').textContent=mode.desc
  $('btn-next-wave-now').hidden=true
  $('top-left').insertAdjacentHTML('beforeend','<div id="questNight"></div><button id="exitAsh" hidden>G　携烬归营</button>')
  $('hud-btns').innerHTML=button('lock','锁定')+button('audio','音效')+button('pause','暂停')
  $('hud').insertAdjacentHTML('beforeend','<i id="reticle" hidden></i><div id="warning" hidden></div><div id="sigils"></div>')
  document.querySelector('.bottom-help').innerHTML='<span>WASD 移动</span><span>Shift 疾跑</span>'+toc.map(([k,t])=>'<span><kbd>'+k+'</kbd> '+t+'</span>').join('')
  $('pause-screen').innerHTML=`<div class="menu-box panel-gold shrine"><small class="eyebrow">长 夜 巡 礼　/　夜 深 ${r.depth}</small><h2>${area.name} · ${mode.name}</h2>
    <p>${mode.desc}</p><p>${area.contract}　${area.condition}</p><p>${desc}</p><p class="controls46">Tab 切换锁定　[ ] 或左右划动换敌　H 显隐按键提示</p>
    <div class="terms">${r.equipped.map(i=>relics[i].name+'　'+relics[i].desc).join('<br>')||'未佩戴遗物'}</div>
    <div class="stack">${button('continue','继续战斗　Esc',true)}${button('returnCamp','返回巡礼地图')}</div>
    <small>${save.volatile?'当前仅临时游玩，请开启本地存储。':'按战前进度续玩。返回地图会舍弃本战进展。'}</small></div>`
  document.body.insertAdjacentHTML('beforeend',`<section id="offering" class="overlay soft" hidden><div class="menu-box panel-gold shrine">
    <small class="eyebrow">献　灯　/　择　路</small><h2 id="gift"></h2><p id="terms"></p><div class="stack">
    ${button('rest','接受赐福 · 续行',true)}${button('blood','立下血誓 · 通关额外 +18 余烬')}${button('leave','携烬归营 · 提前结束')}${button('back','再看看别的灯')}</div></div></section>
    <section id="campfire" class="overlay soft" hidden><div class="menu-box panel-gold shrine">
    <small class="eyebrow">残 月 连 狩　/　渡 火</small><h2 id="fireTitle"></h2><p id="fireNote"></p>
    <p>在踏入下一境前，可以用随身余烬换一次补给。</p>
    <div class="stack">${button('brew','补一瓶药 · 10 余烬')}${button('blade','淬刃 · 后续伤害 +12% · 8 余烬')}${button('carry','保留余烬，直接迎战',true)}${button('returnLater','返回地图 · 保留进度')}</div></div></section>
    <section id="stale"  class="overlay soft" hidden><div class="menu-box panel-gold shrine"><h2>巡礼记录已变更</h2><p>另一页已经更新该记录。本次没有覆盖存档。</p>${button('reloadMap','查看最新进度',true)}</div></section>`)
  $('result-screen').innerHTML='<div class="menu-box panel-gold shrine" id="receipt"></div>'
  if(navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches){
    $('hud').insertAdjacentHTML('beforeend','<div id="pad"><i></i></div><div id="touchBar">'+toc.slice(0,8).map(([k,t])=>button('tap'+k,t)).join('')+'</div>')
    document.body.classList.add('coarse')
  }
}
export function bindWatch(g){
  on('returnLater',home)
  for(const k of ['brew','blade','carry'])on(k,()=>g.makeGift(k))
  on('continue',()=>g.togglePause(false))
  on('pause',()=>g.togglePause(true))
  on('lock',()=>g.toggleLock())
  on('returnCamp',home);on('reloadMap',home)
  on('exitAsh',()=>{if(g.waiting&&!g.resultShown&&g.mode==='playing')g.finish('leave')})
  on('audio',()=>{g.sfx.muted=!g.sfx.muted;$('audio').textContent=g.sfx.muted?'静音':'音效'})
  for(const choice of ['rest','blood','leave','back'])on(choice,()=>g.choose(choice))
  window.addEventListener('keydown',e=>{
    if(!e.repeat&&e.code==='KeyG'&&g.waiting&&g.mode==='playing'&&!g.resultShown)g.finish('leave')
    if(g.mode==='offering'&&e.code==='Escape')g.choose('back')
    if(g.mode==='playing'&&e.code==='Enter')e.preventDefault()
  })
  window.addEventListener('blur',()=>{if(g.mode==='playing'&&!g.resultShown)g.togglePause(true)})
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&g.mode==='playing')g.togglePause(true)
  })
  const pad=$('pad')
  if(!pad)return
  const point=e=>{
    const b=pad.getBoundingClientRect(),x=(e.clientX-b.left-b.width/2)/(b.width*.39),z=-(e.clientY-b.top-b.height/2)/(b.width*.39)
    const d=Math.hypot(x,z)||1
    g.touchAxis={x:x/d,z:z/d,len:Math.min(d,1)}
    pad.firstChild.style.transform='translate('+x/d*Math.min(d,1)*29+'px,'+-z/d*Math.min(d,1)*29+'px)'
  }
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);point(e)}
  pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))point(e)}
  pad.onlostpointercapture=()=>{g.touchAxis=g.stick=null;pad.firstChild.style.transform='none'}
  const acts=['tryLight','tryHeavy','tryParry','tryDodge','trySkill','tryPotion','interact','tryJump']
  acts.forEach((fn,i)=>$('tap'+toc[i][0]).onpointerdown=e=>{
    e.preventDefault()
    if(g.mode==='playing'){g.sfx.ensure();g[fn](g.hero)}
  })
}
export function touchStep(g){
  if(!g.touchAxis){g.stick=null;return}
  const {x,z,len}=g.touchAxis,s=Math.sin(g.camYaw),c=Math.cos(g.camYaw)
  g.stick={x:-s*z+c*x,z:-c*z-s*x,len}
  g._gpSprint=len>.92
}
export function banner(title,sub){
  const b=$('wave-banner')
  if(!b)return
  b.innerHTML='<h3>'+title+'</h3><p>'+sub+'</p>';b.classList.remove('show');void b.offsetWidth;b.classList.add('show')
}
const put=(e,s)=>{if(e.textContent!==s)e.textContent=s}
const paint=(e,s)=>{if(e.dataset.paint!==s){e.dataset.paint=s;e.innerHTML=s}}
export function present(g){
  const r=g.run,u=g.hero,z=zones[r.zone],a=g.enemies.filter(e=>e.hp>0).length
  const guard=r.mode===2
  const brief=g.finishLeft>0?'尘埃落定':g.waiting?'向未亮的灯靠近 · E 择路':!g.waveActive?'即将开战':guard?'灯火 '+Math.ceil(g.flame)+'%　·　余 '+Math.ceil(75-g.siege)+' 秒':r.mode===1?'问剑 · 夜深 '+r.depth:'第 '+(g.waves+1)+' 战　·　余敌 '+a
  paint($('wave-info'),'<b>'+z.name+'</b><span>'+brief+'</span>')
  paint($('score-box'),'<b>'+r.ash+'</b><span>随身余烬</span><span>'+timeText(g.runTime)+'</span>')
  const sub=g.waiting?'未点亮的灯各有赐福':guard?(g.intruders?'圈内侵入 '+g.intruders+' 人 · 灯火受损':'守住金圈 · 弹反修复灯火'):g.link?.ready?'K　折月突刺':g.infused?'鸣铁就绪 · 重击强化':r.risk?'血誓 · 承伤 +22%':''
  paint($('questNight'),'<b>'+(r.leg>=0?'连狩 '+(r.leg+1)+'/3':modes[r.mode].name)+'　/　夜深 '+r.depth+'</b>　'+(r.mod<0?'':modifiers[r.mod][0])+'<small>'+g.equippedText+'</small><strong>'+sub+'</strong>'+(g.drop?'<em>青焰 · 遗落 '+g.drop.amount+' 余烬</em>':''))
  $('exitAsh').hidden=!g.waiting||g.resultShown
  put($('lock'),g.autoLock?'锁定中':'自由视角')
  const h=g.omen.h,w=$('warning')
  w.hidden=!h
  if(h)put(w,hazardNames[r.zone]+'　'+g.omen.delay.toFixed(1)+'s')
  const p=g.lock?.hp&&g._project(g.lock.x,g.lock.model.height*.64,g.lock.z)
  const dot=$('reticle')
  dot.hidden=!p
  if(p)dot.style.transform='translate('+p.x+'px,'+p.y+'px) translate(-50%,-50%) rotate(45deg)'
}
export function prompts(g,u){
  const a=g.nearby()
  const text=a?.type==='finish'?'E　断契 · 近身处决':a?.type==='recover'?'E　拾回 '+g.drop.amount+' 余烬':a?'E　'+blessings[a.idx]+'　·　选择此灯':''
  put($('prompt'),text)
  $('prompt').style.opacity=text?'1':'0'
  const marks=[]
  if(g.drop)marks.push([g.drop,'拾回余烬','#88ffe3'])
  if(g.waiting)for(const l of g.world.lamps)if(!l.lit)marks.push([l,blessings[l.idx],'#ffdf9a'])
  const s=$('sigils')
  while(s.children.length>marks.length)s.lastChild.remove()
  marks.forEach(([l,t,c],i)=>{
    const el=s.children[i]||s.appendChild(document.createElement('i'))
    const p=g._project(l.x,2.95,l.z),distance=gap(u,l)
    el.hidden=distance<3.1
    if(el.hidden)return
    const angle=Math.atan2(l.x-u.x,l.z-u.z)-g.camYaw
    const dx=Math.sin(angle),dy=Math.cos(angle),W=innerWidth,H=innerHeight
    let x=p?.x,y=p?.y
    if(!p||x<64||x>W-64||y<60||y>H-75){
      const k=.37/Math.max(Math.abs(dx),Math.abs(dy),.01)
      x=W*(.5+dx*k);y=H*(.5+dy*k)
    }
    el.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)'
    el.style.color=c;put(el,t+'　'+Math.round(distance)+' m')
  })
}
export function mapExtras(g,u){
  const c=$('minimap'),ctx=c.getContext('2d'),mid=c.width/2,s=(mid-8)/25
  const circle=(x,z,r,col)=>{
    ctx.beginPath();ctx.arc(mid+s*x,mid+s*z,r,0,Math.PI*2)
    ctx.lineWidth=1.8;ctx.strokeStyle=col;ctx.stroke()
  }
  if(g.drop)circle(g.drop.x,g.drop.z,5,'#5affd8')
  if(g.waiting)for(const l of g.world.lamps)if(!l.lit)circle(l.x,l.z,5,'#ffe09a')
  if(g.run.mode===2)circle(0,0,s*5,g.intruders?'#ff8449':'#ffde94')
}
export function showEnd(g){
  const r=g.run,q=g.receipt,win=q.outcome==='win',left=q.outcome==='leave'
  g.mode=win?'won':'lost'
  $('hud').hidden=true
  const root=$('receipt')
  if(q.next){
    root.innerHTML=`<small class="eyebrow">残月连狩　/　${r.leg+1} · 3</small><h2>首领已伏</h2>
      <p>下一境　${zones[q.zone].name} · ${zones[q.zone].boss}</p><div class="terms">余烬 ${r.ash}　药瓶 ${r.flasks}　生命 ${Math.ceil(r.hp)}</div>
      <p>下一境可用余烬换药或强化剑刃。当前进度已记录，死亡将结束整场连狩。</p>
      <div class="stack">${button('onward','前往'+zones[q.zone].name,true)}${button('toMap','回营地 · 保留进度')}</div>`
    $('result-screen').hidden=false
    on('toMap',home);on('onward',()=>location.replace('./silver-play.html?night='+q.next))
    return
  }
  const desc=win?(q.story||'余烬已送回营地。换一位同行者，试试新的剑路。'):left?'本次携带的余烬已入库，尚未完成本区挑战。':(g.failure==='灯芯熄灭'?'敌人在金圈内会蚕食灯火。靠近拦截，成功弹反可修复 8 点。':LORDS[r.zone].tip)
  const list=win?[q.daily&&'今日巡令 +'+q.daily,q.weekly&&(r.leg>=0?'连狩周首胜 +':'每周巡境 +')+q.weekly,q.depth&&'夜深 '+q.depth+' 已开放',q.veteran&&'历练达成 · 生命上限 +8',q.record&&'本阶新纪录'].filter(Boolean).join('　·　'):''
  root.innerHTML=`<small class="eyebrow">${zones[r.zone].name}　/　${modes[r.mode].name}　/　夜深 ${r.depth}</small>
    <h2>${win?'长夜破晓':left?'携烬归营':g.failure||'力竭'}</h2><p>${desc}</p><p class="controls46">Tab 切换锁定　[ ] 或左右划动换敌　H 显隐按键提示</p>
    <div class="terms">${timeText(r.time)}　击败 ${r.kills}　弹反 ${r.parries}　完美闪避 ${r.dodges}</div>
    <h3>${win||left?'入库 +'+q.banked+' 余烬':'遗落 '+q.dropped+' 余烬'}</h3>
    <p>${win||left?list:(q.dropped?'重入本地区，靠近青色魂火按 E 拾回。再次阵亡会覆盖旧魂火。':'仓库里的余烬不受影响。')}</p>
    <div class="stack">${button('toMap','返回巡礼地图',true)}${button('again','再战此地')}</div>
    <small>${g.save.volatile?'临时游玩 · 请启用本地存储以保留进度':'营地余烬　'+g.save.read().ash}</small>`
  $('result-screen').hidden=false
  on('toMap',home)
  on('again',()=>{
    const d=g.save.read()
    if(d.run||g.save.localOnly)return home()
    if(r.leg>=0)startChain(d,r.hero)
    else startRun(d,r)
    if(g.save.write(d))location.replace('./silver-play.html?night='+d.run.id)
    else home()
  })
}
