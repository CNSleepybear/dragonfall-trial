import {clock,timeText} from './chronicle.js'
import {camps,routes,ground,stream} from './land44-ground.js'
import {markers,findPin,lostPin,destination,cleared,known,pinText,regions} from './waymarks.js'
import {eligible,inscription,seals} from './frontier.js'
import {FAMILIES,SLOTS} from './forge.js'
import {gap} from './omens.js'

const $=id=>document.getElementById(id)
export function notice(g,kind,p,reward){
  if(g.notices)return g.notices(kind,p,reward)
  showNotice(g,kind,p,reward)
}
export { setupField,bindField,atlas,closeBook,mini,fieldLabels,fieldHUD }
const ink=n=>'#'+n.toString(16).padStart(6,'0')
const draw=(el,s)=>{if(el.dataset.html!==s){el.dataset.html=s;el.innerHTML=s}}
const cap=(n,a,b)=>Math.min(b,Math.max(a,n))
const icons={
  clue:'M5 21h14M7 19V5l5-3 5 3v14M12 7v8m-2-4h4',
  cache:'M3 10l2-5h14l2 5v9H3zM3 10h18M11 10v4h2v-4',
  camp:'M12 2v4M4 8l8-3 8 3H4zm2 1l2 8h8l2-8m-6 0v6m0 2v4m-4 0h8',
  elite:'M3 21L19 3l1 4L7 20zM4 4l3 1 4 5m4 4 6 6M3 13l7 7m4 0 7-7',
  boss:'M4 18L2 7l6 4 4-8 4 8 6-4-2 11H4zm2 3h12',
  gate:'M12 1v4m0 14v4m-11-11h4m14 0h4M12 4a8 8 0 1 1-.01 0M9 9l3 3 4-6',
  recover:'M12 2Q16 9 13 12L19 8Q24 21 12 21Q2 20 6 10L8 14Z'
}
const glyph=type=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[type]+'"/></svg>'
const label={clue:'残碑',cache:'秘匣',camp:'驿灯',elite:'守印者',boss:'隐王',gate:'刻盘',recover:'青火'}
const button=(key,text,main=false,disabled=false)=>'<button data-field="'+key+'" class="'+(main?'sun':'')+'" '+(disabled?'disabled':'')+'>'+text+'</button>'
function setupField(){
  document.body.classList.add('wild')
  document.title='烬潮原 · 龙城逆月'
  const css=document.createElement('link');css.rel='stylesheet';css.href='./pilgrimage/wild.css';document.head.append(css)
  document.querySelector('.load-box h1').textContent='烬潮原'
  document.querySelector('.load-box p').textContent='循着残碑的刻痕，寻找掌管昼夜的人。'
  $('hud-btns').insertAdjacentHTML('afterbegin','<button id="atlas">舆图 M</button><button id="smith">铸器 B</button>')
  const panel=$('pause-screen').firstElementChild
  panel.querySelector('h2').textContent='烬潮原'
  panel.querySelector('small').textContent='龙 城　/　野 外 行 记'
  const lines=panel.querySelectorAll('p')
  lines[0].textContent='M 查看地图和追踪目标，B 打开铸器坊。轻击两次接重击可折月突刺，金光时 F 弹反。破韧后靠近按 E 断契。'
  lines[1].textContent='驿灯可存余烬、补药、传送。倒下后回到最后休息的驿灯，青火可拾回失去的余烬。'
  lines[2].id='field-kit'
  if(!panel.lastElementChild.textContent.includes('临时'))panel.lastElementChild.textContent='探索发现与战利品会自动保存。再次进入从驿灯出发。'
  $('returnCamp').textContent='返回巡礼地图 · 更换角色'
  document.body.insertAdjacentHTML('beforeend','<dialog id="field-book" aria-label="烬潮原行记"></dialog>')
  $('minimap').title='打开舆图'
}
function bindField(g){
  $('atlas').onclick=$('minimap').onclick=()=>atlas(g)
  $('smith').onclick=()=>g.toggleActionDrawer()
  $('prompt').onclick=()=>g.interact()
  $('field-book').oncancel=e=>{e.preventDefault();closeBook(g)}
  window.addEventListener('keydown',e=>{
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return
    if(e.code==='KeyM'){
      if(g.mode==='fieldbook')closeBook(g)
      else if(g.mode==='playing')atlas(g)
    }
    if(e.code==='KeyT'&&g.mode==='playing'&&!g.hero.down){
      const p=destination(g)
      if(!g.waveActive&&p)g.camYaw=Math.atan2(g.hero.x-p.x,g.hero.z-p.z)
    }
  })
}
function bookPage(g,kind,content,action){
  const d=$('field-book')
  g.mode='fieldbook';g.keys.clear();g.stick=g.touchAxis=g.padMove=null;g._gpSprint=false
  d.className=kind
  d.innerHTML=content
  d.onclick=e=>{
    const b=e.target.closest('button')
    if(!b||b.disabled)return
    if(b.dataset.field==='close')closeBook(g)
    else action(b.dataset.field)
  }
  if(!d.open)d.showModal()
  d.scrollTop=0
}
function closeBook(g){
  if(g.mode!=='fieldbook')return
  $('field-book').close()
  if(g.hero.down)return g.start({charIdx:g.run.hero,allyCount:0})
  g.mode='playing';g.keys.clear()
}
function showNotice(g,kind,p,reward){
  const w=g.wild
  const again=w.won&&w.lastEcho<clock().day
  let head='烬 潮 原',title=p?.name,copy='',sub='',actions='',input=[]
  const leave=button('close','继续探索')
  if(kind==='clue'||kind==='cache'){
    head=kind==='clue'?inscription(w,p.i):'秘 匣 开 启'
    copy=kind==='clue'?p.desc:'随附的纸签早已褪色，金属上还留着匠人的刻痕。'
    sub=reward
    actions=button('close','收入行囊',true)+(kind==='cache'?button('forge','查看装备'):button('map','查看拓印'))
  }else if(kind==='camp'){
    head='驿 灯　/　'+w.camps.length+' · 3'
    copy='生命、耐力与药瓶已补满，寄存余烬 '+reward+'。未击败的敌人已重整。'
    sub=p.desc
    actions=button('map','舆图 · 传送',true)+button('forge','铸器坊')+leave+(w.won?button('renew','开启新周目'):'')
  }else if(kind==='hunt'){
    const available=w.hunts[p.i]<clock().day
    head='回 猎　/　'+regions[p.i]
    title=FAMILIES[p.i].name+' · 双剑'
    copy='再次召来守印者与随从。敌人生命提高 25%，守印者移动更快。离开领地可撤退，失败不消耗领奖机会。'
    sub=available?'今日首胜可指定部位。普通回猎至少秘银，立断药誓后不能饮药，首胜必得辉金。':'今日此地已领赏，可免费练习。北京时间 04:00 刷新。'
    actions=(available?SLOTS.map((s,i)=>button('slot'+i,s)).join('')+'<br>':'')+
      button('normal',available?'普通回猎':'练习',true)+button('oath','立断药誓')+button('close','离开')
  }else if(kind==='death'){
    title='灯火将熄';head='第 '+w.deaths+' 次倒下'
    copy=w.drop?'遗落 '+w.drop.amount+' 余烬。循青火回到倒下处，按 E 拾回。再次倒下会失去这批余烬。':'没有遗落余烬。已取得的守印、拓印和装备全部保留。'
    sub=g.oldBattle>=0?pinText(w,findPin(g.oldBattle===3?'boss3':'elite'+g.oldBattle)):'驿灯会补满药瓶。'
    actions=button('close','在'+camps[w.rest].name+'醒来',true)+button('home','回营换人')
  }else if(kind==='renew'){
    head='第 '+(w.cycle+1)+' 周目';title='再入烬潮'
    copy='保留武器、装备、锻砂和营地余烬。重置驿灯、守印、宝匣、遗落余烬与碑文次序。敌人强度最高升至第五周目。'
    sub='本轮尚有 '+(3-w.caches.length)+' 只秘匣未开。'
    actions=button('yes','确认开启',true)+button('close','留在本周目')
  }else{
    title='无声刻盘'
    if(!eligible(w)){
      copy='找齐三份拓印与三枚守印，石盘才会回应。'
      sub='拓印 '+w.clues.length+' / 3　·　守印 '+w.slain.length+' / 3'
      actions=button('map','寻路',true)+leave
    }else if(!w.gate){
      copy='按初刻、次刻、终刻的次序叩响刻盘。'
      sub=w.clues.map(i=>inscription(w,i)).join('　 / 　')+'<div id="runes" aria-live="polite">◇　◇　◇</div>'
      actions=seals.map((s,i)=>button('seal'+i,s,true)).join('')+button('close','离开')
    }else if(!w.won||g.rematch){
      copy='沿石阶北行。到达日蚀之下，寻找白针留出的缺口。'
      actions=button('close','前往蚀月台',true)
    }else{
      title='残响 · 无晷之王'
      copy='挑战生命更高的烬冕。进入蚀月台交战时开始计时，倒下或传送后需重新叩盘。每日首次击败残响可领装备与锻砂。'
      sub=(again?'今日奖励可领':'今日已领，仍可挑战')+'　·　最快 '+(w.record?(w.record/100).toFixed(2)+' 秒':'—')
      actions=button('echo','叩盘再战',true)+leave
    }
  }
  const content='<article><small>'+head+'</small><h2>'+title+'</h2><p>'+copy+'</p>'+(sub?'<div class="journal">'+sub+'</div>':'')+'<footer>'+actions+'</footer></article>'
  let slot=0
  const selectSlot=i=>{
    slot=i
    for(const b of $('field-book').querySelectorAll('button[data-field^=slot]'))
      b.setAttribute('aria-pressed',String(b.dataset.field==='slot'+slot))
  }
  bookPage(g,'story',content,k=>{
    if(k.startsWith('slot'))return selectSlot(+k.slice(-1))
    if(k==='normal'||k==='oath'){
      closeBook(g)
      return g.challenge(p.i,slot,k==='oath')
    }
    if(k.startsWith('seal')){
      input.push(Number(k.slice(-1)))
      $('runes').textContent=input.map(i=>seals[i]).concat(Array(3-input.length).fill('◇')).join('　')
      if(input.length<3)return
      if(g.openGate(input))return closeBook(g)
      if(g.mode==='fieldbook'){input=[];$('runes').textContent='余音消散 · 再试一次'}
      return
    }
    if(k==='home')return location.replace('./pilgrimage.html')
    if(k==='renew')return showNotice(g,'renew')
    closeBook(g)
    if(k==='forge')g.toggleActionDrawer()
    if(k==='map')atlas(g)
    if(k==='yes')g.renew()
    if(k==='echo')g.duelAgain()
  })
  if(kind==='hunt')selectSlot(0)
}
// North is +Z. Viewed from the southern pass, +X is screen left.
const percent=v=>50-v/2.2
const place=p=>'left:'+percent(p.x)+'%;top:'+percent(p.z)+'%'
const all=w=>w.drop?[lostPin(w),...markers]:markers
const playerHeading=g=>Math.atan2(Math.sin(g.camYaw),-Math.cos(g.camYaw))
let chart
function cartography(){
  if(chart)return chart
  const c=chart=document.createElement('canvas')
  c.width=c.height=660
  const ctx=c.getContext('2d'),raw=ctx.createImageData(660,660)
  for(let j=0;j<660;j++)for(let i=0;i<660;i++){
    const x=110-i/3,z=110-j/3,h=ground(x,z),n=4*(j*660+i)
    const ridge=ground(x-1,z-1)-ground(x+1,z+1)
    const level=15+Math.sin(x*721.1-z*911.4)*3+cap(ridge*8,-19,25)+h*1.4+(Math.abs(h/1.7-Math.round(h/1.7))<.027?11:0)
    const tree=cap(1-Math.hypot(x+60,z+18)/53,0,1)
    raw.data[n]=11+level+56*tree;raw.data[n+1]=24+level;raw.data[n+2]=33+level-6*tree;raw.data[n+3]=255
  }
  ctx.putImageData(raw,0,0)
  ctx.translate(330,330);ctx.scale(-3,-3)
  ctx.strokeStyle='#c9c5a115';ctx.lineWidth=.21
  for(let i=-100;i<=100;i+=20){ctx.beginPath();ctx.moveTo(i,-110);ctx.lineTo(i,110);ctx.moveTo(-110,i);ctx.lineTo(110,i);ctx.stroke()}
  ctx.beginPath();for(let x=-110;x<=110;x++)ctx.lineTo(x,stream(x))
  ctx.lineWidth=7;ctx.strokeStyle='#87b2b555';ctx.stroke()
  ctx.lineWidth=4;ctx.strokeStyle='#0f2534';ctx.stroke()
  ctx.lineCap=ctx.lineJoin='round'
  for(const r of routes){
    ctx.beginPath();for(const [x,z] of r)ctx.lineTo(x,z)
    ctx.lineWidth=2.7;ctx.strokeStyle='#2119176b';ctx.stroke()
    ctx.lineWidth=.67;ctx.strokeStyle='#e0c78baf';ctx.stroke()
  }
  for(const [x,z,r] of [[0,84,20.6],[0,36,14],[58,-22,14],[-58,-22,14]]){
    ctx.beginPath();ctx.arc(x,z,r,0,Math.PI*2);ctx.strokeStyle='#f4b99452';ctx.stroke()
  }
  return chart
}
function atlas(g){
  if(g.mode!=='playing'||g.hero.down)return
  const w=g.wild,h=g.hero
  const points=all(w).filter(p=>known(w,p))
  let chosen=destination(g)
  const pins=points.map(p=>'<button data-field="'+p.key+'" style="'+place(p)+';--c:'+ink(p.color)+'" title="'+p.name+'" aria-label="'+p.name+'" class="pin '+(cleared(w,p)?'visited':'')+'">'+glyph(p.type)+'</button>').join('')
  const labels=[[-60,-37],[60,-37],[0,22],[1,99]].map(([x,z],i)=>'<span class="place" style="'+place({x,z})+'">'+(i===3&&!w.gate?'失 录':regions[i])+'</span>').join('')
  const page='<div class="paper"><div class="survey"><span class="north">北</span>'+labels+pins+
    '<i class="self" style="'+place(h)+';transform:translate(-50%,-50%) rotate('+playerHeading(g)+'rad)"></i></div></div>'+
    '<article><small>野 外 行 记　 /　第 '+w.cycle+' 周目</small><h2>烬潮原</h2>'+
    '<div class="facts">拓印 '+w.clues.length+' / 3　守印 '+w.slain.length+' / 3　秘匣 '+w.caches.length+' / 3</div>'+
    '<div class="imprints">'+seals.map((s,i)=>'<span>'+(w.clues.includes(i)?inscription(w,i):'未拓 · '+s)+'</span>').join('')+'</div>'+
    '<p class="aim">'+(w.won?'在驿灯开启新周目，或到刻盘挑战残响。':w.gate?'刻盘已开，往北前往蚀月台。':eligible(w)?'双印皆全 · 北坡叩响刻盘。':'调查残碑、击败守印者。秘匣在靠近后显现。')+'</p>'+
    '<section id="pininfo" aria-live="polite"></section>'+
    '<div class="legend">'+['camp','clue','elite','cache'].map(t=>'<span>'+glyph(t)+label[t]+'</span>').join('')+'</div>'+
    '<footer>'+button('close','收起舆图　M')+button('forge','铸器坊',false,!g.safe)+'</footer></article>'
  function select(p){
    chosen=p
    for(const b of $('field-book').querySelectorAll('.pin'))b.setAttribute('aria-pressed',String(b.dataset.field===p.key))
    const done=cleared(w,p),canWarp=p.type==='camp'&&done,hunt=done&&p.type==='elite'
    const details=hunt?FAMILIES[p.i].name+'套装 · 在双剑前按 E 回猎。'+(w.hunts[p.i]<clock().day?'今日首胜可指定装备部位。':'已领今日首胜奖励。'):pinText(w,p)
    $('pininfo').innerHTML='<small>'+label[p.type]+'　·　'+Math.round(gap(p,h))+' 米'+(done?'　/　已完成':'')+'</small><h3>'+p.name+'</h3><p>'+details+'</p><footer>'+
      (canWarp?button('warp',g.safe?'传送并休息':'脱战后传送',true,!g.safe):'')+
      ((!done||canWarp||hunt||p.type==='gate'&&w.won)?button('track','追踪此处',!canWarp):'')+'</footer>'
  }
  bookPage(g,'atlas',page,k=>{
    if(k==='warp'){
      if(g.travel(chosen.i))closeBook(g)
    }else if(k==='track'){
      g.track=chosen.key;closeBook(g);g.toast('追踪 · '+chosen.name+'　按 T 朝向目标')
    }else if(k==='forge'){
      closeBook(g);g.toggleActionDrawer()
    }else select(points.find(p=>p.key===k))
  })
  $('field-book').querySelector('.survey').prepend(cartography())
  select(chosen)
}
function mini(g,u,target){
  const c=$('minimap'),ctx=c.getContext('2d'),w=g.wild
  if(g.runTime<g.nextMap)return
  g.nextMap=g.runTime+.067
  const r=c.width/2,k=r/43
  ctx.save()
  ctx.fillStyle='#101619';ctx.fillRect(0,0,c.width,c.height)
  ctx.translate(r,r)
  ctx.drawImage(cartography(),(u.x-110)*k,(u.z-110)*k,220*k,220*k)
  const dot=(x,z,s,color,edge=false)=>{
    const d=Math.max(1,Math.hypot(x-u.x,z-u.z)/38)
    if(!edge&&d>1)return
    ctx.beginPath();ctx.arc((u.x-x)*k/d,(u.z-z)*k/d,s,0,Math.PI*2)
    ctx.fillStyle=color;ctx.fill();ctx.lineWidth=1.8;ctx.strokeStyle='#160e0f';ctx.stroke()
  }
  for(const p of all(w))if(known(w,p)&&(!cleared(w,p)||p.type==='camp'))dot(p.x,p.z,4,ink(p.color))
  if(target)dot(target.x,target.z,5.4,'#ffdb75',true)
  for(const e of g.enemies)if(e.hp>0)dot(e.x,e.z,3.2,'#ff5757')
  ctx.rotate(playerHeading(g))
  ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(7,8);ctx.lineTo(0,4);ctx.lineTo(-7,8);ctx.closePath()
  ctx.fillStyle='#fff3bf';ctx.fill();ctx.stroke()
  ctx.restore()
}
function fieldHUD(g){
  const w=g.wild,u=g.hero,p=destination(g)
  const area=u.z>61?'蚀月台':u.z>20?'引雷塔':u.x<-28?'赤枫旧社':u.x>28?'沉船滩':'照野坡'
  draw($('wave-info'),'<b>'+area+'</b><span>烬潮原　/　'+w.cycle+'</span>')
  $('wave-info').hidden=g.waveActive
  draw($('score-box'),'<b>'+g.run.ash+'</b><span>随身余烬</span><span>'+timeText(g.runTime)+'</span>')
  const angle=Math.atan2(u.x-p.x,p.z-u.z)-playerHeading(g)
  const arrow='↑↗→↘↓↙←↖'[(Math.round(angle*4/Math.PI)+8)%8]
  const info=g.hunt?.oath?'断药誓 · 禁止饮药':g.link?.ready?'K 折月突刺':g.waveActive?'破韧后靠近 · E 断契':
    arrow+'　'+p.name+'　'+Math.round(gap(p,u))+' 米'
  draw($('questNight'),'<b>拓印 '+w.clues.length+'/3  ·  守印 '+w.slain.length+'/3  ·  秘匣 '+w.caches.length+'/3</b><strong>'+info+'</strong><small>'+
    (g.waveActive?'Tab 切换锁定':'T 朝向目标　·　M 追踪或传送')+'</small>')
  draw($('lock'),g.autoLock?g.lock?.hp?'锁定中':'自动锁定':'自由视角')
  const pos=g.lock?.hp&&g._project(g.lock.x,g.lock.model.height*.64,g.lock.z)
  $('reticle').hidden=!pos
  if(pos)$('reticle').style.transform='translate('+pos.x+'px,'+pos.y+'px) translate(-50%,-50%) rotate(45deg)'
}
function fieldLabels(g,u){
  const a=g.nearby(),prompt=$('prompt'),w=g.wild,dest=destination(g)
  const s=!a||u.down?'':a.type==='finish'?'E　断契 · 近身处决':a.type==='camp'?'E　'+a.name+' · 休息寄存':
    a.type==='recover'?'E　拾回 '+w.drop.amount+' 余烬':'E　'+a.name
  draw(prompt,s);prompt.style.opacity=s?'1':'0';prompt.style.pointerEvents=s?'auto':'none'
  const layer=$('sigils')
  let n=0
  if(!g.waveActive&&!u.down)for(const p of all(w)){
    const target=dest.key===p.key,d=gap(u,p)
    if(d<3.3||d>(target?70:22)||(!target&&cleared(w,p)&&!['elite','camp'].includes(p.type))||!known(w,p))continue
    const xy=g._project(p.x,p.type==='cache'?2.5:3.75,p.z)
    if(!xy||xy.y<innerHeight*.16||xy.x<35||xy.x>innerWidth-35)continue
    const el=layer.children[n++]||layer.appendChild(document.createElement('i'))
    draw(el,(target?'◇ ':'')+(p.type==='elite'&&cleared(w,p)?'双剑 · 回猎':p.name)+'　'+Math.round(d)+'m')
    el.style.color=ink(target?0xffe4a3:p.color)
    el.style.transform='translate('+xy.x+'px,'+xy.y+'px) translate(-50%,-100%)'
  }
  while(layer.children.length>n)layer.lastChild.remove()
}
