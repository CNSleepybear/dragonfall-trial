// Shared portrait stage. Roster indices in the city and star gate differ for
// Luna and Cyan. The model id, not the collection index, identifies the art.
const LAST_HERO_KEY='dragonfall.lastSelectedHero.v1'
export const CF_HERO_GIRL_ID=[1,2,3,5,4]
export const CF_TURN_FRAMES=96,CF_SHEET_COLS=12,CF_CELL_W=360,CF_CELL_H=400,CF_FOOT_Y=346
export function getLastHero(){
  try {const n=Number(localStorage.getItem(LAST_HERO_KEY));return Number.isInteger(n)&&n>=0&&n<5?n:0}
  catch{return 0}
}
export function setLastHero(i){try{localStorage.setItem(LAST_HERO_KEY,String(i))}catch{}}

const EN=['VIOLA','LUX','AKARI','LUNA','CYAN']
const roles=['速攻　·　无伤起手','控场　·　远距冻结','重击　·　近身破韧','回复　·　团队守护','连击　·　无伤起手']
const lines=['钟停过一次。那一分钟，只有我还记得。','门后的秘密，就交给我来解开。','我会守住这条街，直到茶馆的灯再亮起来。','你不必许第二次愿，我听见了。','差一颗齿轮？借我一枚铜币就好。']
const glyph=`<svg class="df-halo" viewBox="-300 -300 600 600" fill="none" stroke="currentColor" stroke-width=".8" aria-hidden="true">
 <circle r="259"/><circle r="250" stroke-width="3" stroke-dasharray="1 6.48"/><circle r="240"/><circle r="213" stroke-dasharray="30 8 2 8"/>
 ${Array.from({length:12},(_,k)=>`<g transform="rotate(${k*30})"><path d="M0-286 9-248 0-215 -9-248Z M0-281V-194 M-61-231Q-25-229 0-255Q25-229 61-231"/><path d="M0-261 4-246 0-230 -4-246Z" fill="currentColor"/></g>`).join('')}
 </svg>`
export function portraitStage(){
  return `<div class="df-figure">${glyph}<div class="df-paint"></div></div>
    <div class="df-lore" aria-live="polite"></div>`
}
export function paintPortrait(root,gid,name,title,color,role,skill,description,trial=false){
  const i=CF_HERO_GIRL_ID.indexOf(gid)
  const stage=root.querySelector('.df-paint')
  if(stage.dataset.gid===String(gid))return
  stage.dataset.gid=gid
  root.style.setProperty('--aura',color)
  const portrait=new Image()
  portrait.alt=name
  portrait.src='./art/companions/'+i+'.webp'
  portrait.onerror=()=>{portrait.onerror=null;portrait.src='./art/silver-portraits/g'+gid+'.webp'}
  stage.replaceChildren(portrait)
  root.querySelector('.df-lore').innerHTML=`<div class="df-byline"><b></b>${title}　 /　 ${EN[i]}</div>
   <h2>${name}</h2>
   ${trial?'':`<p class="df-quote">「${lines[i]}」</p>`}
   <div class="df-skill"><div><span>战技</span><strong>${skill}</strong><i>${role}</i></div>
   <p>${description}</p></div>`
}
export function portraitKeys(data,trial=false){
  return data.map((p,i)=>{
    const id=trial?p.id:CF_HERO_GIRL_ID[i]
    return `<button class="cf-card" ${trial?'data-pick':'data-cf-idx'}="${i}" aria-label="${p.name}" style="--hue:${p.accent||p.color}">
    <img src="./art/silver-portraits/g${id}.webp" alt="" draggable="false"><span class="cf-name">${p.name}</span><b></b></button>`
  }).join('')
}

export function mountSilverCoverflow({root,M,We,isCoop,initialSlot,destination,enter,canSwitch,onSlotChange,playSound,unlockAudio}){
  let slot=initialSlot,frame=0,full=false,drag=null,destroyed=false
  const events=new AbortController(),signal=events.signal
  root.innerHTML=`
   <header class="df-cast-header"><button data-action="back" aria-label="返回标题">‹</button><div>选择同行者<small>${destination}</small></div></header>
   ${portraitStage()}
   <div class="df-slots">${isCoop?We.map((_,i)=>`<button data-cf-slot="${i}"></button>`).join(''):''}
   ${canSwitch?`<button data-action="party">${isCoop?'切换单人':'双人同行'}</button>`:''}</div>
   <div class="df-strip">${portraitKeys(M)}</div>
   <div class="df-act"><button class="df-enter" data-action="enter">${enter}<i>➝</i></button><button class="df-look">查看全身</button></div>
   <div class="df-help">${isCoop?'Q / E　切换玩家　　':''}← →　选择　　Enter　确认</div>`
  const stage=root.querySelector('.df-figure'),look=root.querySelector('.df-look')
  const cv=document.createElement('canvas')
  cv.width=360;cv.height=400;cv.className='df-spin';cv.hidden=true;stage.appendChild(cv)
  const ctx=cv.getContext('2d'),sheets=new Map()
  const cards=[...root.querySelectorAll('.cf-card')],slots=[...root.querySelectorAll('[data-cf-slot]')]
  let revision=0,timer,closeViewer
  function inspect(){
    revision++
    clearTimeout(timer);closeViewer?.();closeViewer=null
    if(!full||destroyed)return
    try{if(['low','flat'].includes(JSON.parse(localStorage.getItem('dragonfall-trial-settings'))?.quality))return}catch{}
    const request=revision,active=()=>request===revision&&!destroyed
    timer=setTimeout(async()=>{
      try{
        const {wardrobe}=await import('./wardrobe.js')
        if(!active())return
        const close=await wardrobe(stage,We[slot],()=>frame,active)
        if(active())closeViewer=close
        else close?.()
      }catch{ /* The turntable remains usable without a hardware context. */ }
    },400)
  }
  function draw(){
    const i=We[slot]
    if(!full||destroyed)return
    let sheet=sheets.get(i)
    if(!sheet){
      sheet=new Image()
      sheet.onload=draw
      sheet.onerror=()=>{if(We[slot]===i&&full)toggle()}
      sheet.src='./art/silver-turntables/g'+CF_HERO_GIRL_ID[i]+'.webp'
      sheets.set(i,sheet)
      if(sheets.size>2)sheets.delete(sheets.keys().next().value)
    }
    if(!sheet.naturalWidth)return
    const f=(Math.round(frame)%96+96)%96
    ctx.clearRect(0,0,360,400)
    ctx.drawImage(sheet,f%12*360,Math.floor(f/12)*400,360,400,0,0,360,400)
    cv.hidden=false
    root.classList.add('df-full')
  }
  function toggle(){
    full=!full
    frame=0;cv.hidden=true;root.classList.remove('df-full')
    look.textContent=full?'返回近景':'查看全身'
    draw();inspect()
  }
  function refresh(){
    const i=We[slot],p=M[i]
    paintPortrait(root,CF_HERO_GIRL_ID[i],p.name,p.title,p.color,roles[i],p.skill,p.desc.replace('；','，'))
    cards.forEach((c,k)=>{
      c.classList.toggle('cf-center',k===i)
      c.classList.toggle('picked',We.includes(k))
      c.setAttribute('aria-pressed',String(k===i))
      c.querySelector('b').textContent=isCoop&&We.includes(k)?(We.indexOf(k)+1)+'P':''
    })
    slots.forEach((b,k)=>{
      b.textContent=(k+1)+'P　'+M[We[k]].name
      b.setAttribute('aria-pressed',String(slot===k))
    })
    cv.hidden=true;root.classList.remove('df-full')
    frame=0;draw();inspect()
  }
  function choose(i){
    i=(i+M.length)%M.length
    if(i===We[slot])return
    if(isCoop&&We[1-slot]===i)We[1-slot]=We[slot]
    We[slot]=i;setLastHero(We[0]);refresh();playSound('hover')
  }
  function switchSlot(n){if(isCoop){slot=n;onSlotChange(n);refresh();playSound('select')}}
  const step=d=>choose(We[slot]+d)
  cards.forEach((c,k)=>c.onclick=()=>choose(k))
  slots.forEach((b,k)=>b.onclick=()=>switchSlot(k))
  root.querySelector('[data-action=enter]').onclick=()=>setLastHero(We[0])
  look.onclick=toggle
  stage.onpointerdown=e=>{stage.setPointerCapture(e.pointerId);drag={x:e.clientX,start:frame}}
  stage.onpointermove=e=>{if(drag&&full){frame=drag.start+(e.clientX-drag.x)*.26;draw()}}
  stage.onpointerup=e=>{if(drag&&!full&&Math.abs(e.clientX-drag.x)>34)step(e.clientX<drag.x?1:-1);drag=null}
  stage.onpointercancel=()=>{drag=null}
  let wheelAt=-300
  root.addEventListener('wheel',e=>{
    if(performance.now()-wheelAt>195&&Math.abs(e.deltaY)>4){step(Math.sign(e.deltaY));wheelAt=performance.now()}
  },{signal})
  let usingTab=false
  root.addEventListener('pointerdown',()=>{usingTab=false},{signal})
  document.addEventListener('keydown',e=>{
    if(e.code==='Tab'){usingTab=true;return}
    if(!['Enter','Space','NumpadEnter'].includes(e.code))usingTab=false
    if(e.ctrlKey||e.metaKey||e.altKey)return
    const key=e.code
    let action
    if(['ArrowLeft','KeyA','ArrowUp'].includes(key))action=()=>step(-1)
    if(['ArrowRight','KeyD','ArrowDown'].includes(key))action=()=>step(1)
    if(['KeyQ','KeyE'].includes(key)&&isCoop)action=()=>switchSlot(1-slot)
    if(key==='Home'||key==='End')action=()=>choose(key==='Home'?0:M.length-1)
    if(key==='KeyR')action=toggle
    if(key==='Escape'&&full)action=toggle
    if(['Enter','NumpadEnter','Space'].includes(key))action=()=>{
      if(usingTab&&e.target.matches?.('button:focus-visible'))e.target.click()
      else root.querySelector('[data-action=enter]').click()
    }
    if(!action)return
    e.preventDefault();e.stopImmediatePropagation()
    if(e.repeat)return
    unlockAudio();action()
  },{capture:true,signal})
  refresh()
  let last=0,repeatAt=0
  return {
    stepFromMenu:step,
    ignoreHover:()=>true,
    pollGamepad(pads){
      const pad=pads?.[0];if(!pad)return
      const press=pad.pressed||[],down=pad.held||[],axis=pad.axes?.[0]||0
      const dir=(down[15]||axis>.55?1:0)-(down[14]||axis<-.55?1:0)
      if(dir&&(dir!==last||performance.now()>repeatAt)){
        step(dir);repeatAt=performance.now()+(last===dir?185:370)
      }
      last=dir
      if(press[0])root.querySelector('[data-action=enter]').click()
      else if(press[1])full?toggle():root.querySelector('[data-action=back]').click()
      else if(press[2])switchSlot(1-slot)
      else if(press[3])toggle()
      else if(press[4]||press[5])root.querySelector('[data-action=party]')?.click()
      if(full&&Math.abs(pad.axes?.[2]||0)>.2){frame+=pad.axes[2];draw()}
    },
    destroy(){destroyed=true;inspect();events.abort();sheets.clear()}
  }
}
