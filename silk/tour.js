import {accent39} from '../actors/sound39.js'
// The interactive tour and unranked input replay share the shipping render pipeline.
import {playback} from './playback.js'
import {toggleSword} from '../actors/sword.js'
import {makeView} from '../l-MxOZSDh5AYPn-v39.js'
import {c as game} from '../l-jxrfwNPrmWvy-v39.js'
import {i as realm} from '../l-B6C_lui8DnNv.js'
import {startSilk,X,Z} from './trial.js'
const stations=[
 ['入廊望月',-1.51,10.2,[1.2,5.28,14.8],[0,5.58,-6],53],
 ['绸幔之间',.76,13.7,[-1.54,4.47,18.27],[.34,5.54,1.47],61],
 ['双誓灯前',-2.36,3.7,[-3.93,5.12,7.5],[.2,5.36,-6.92],56],
 ['照夜展翼',-1.47,-1.28,[.55,4.6,4.28],[-.31,4.76,-4.4],47],
 ['灯座近景',-1.5,2.3,[-2.31,3.82,3.64],[-5.47,3.54,.6],55],
 ['沿栏低望',-1.12,11.3,[2.68,4.13,16.14],[3.17,3.87,12.08],49],
 ['月台回望',-1.29,1.46,[4.82,4.47,3.75],[-1.61,5.85,-4],62],
 ['檐下仰视',0,15.93,[-2.3,6.4,20.28],[-3.58,7.48,16.31],53],
 ['烬羽命灯',.51,2.01,[1.21,4.97,.56],[.403,4.69,1.95],29]]
import {look37,toggle37} from '../actors/optics37.js'
const studies=[["灯下凝眸", 0.51, 2.01, [0.919, 4.796, 1.393], [0.513, 4.702, 2.005], 25, 2.62], ["瞳中映月", 0.51, 2.01, [0.756, 4.76, 1.584], [0.49, 4.723, 2.015], 22, 2.62], ["逆光发束", 0.51, 2.01, [1.192, 4.773, 1.909], [0.508, 4.703, 2.018], 26, 2.62], ["廊下侧影", 0.51, 2.01, [1.074, 4.909, 1.089], [0.412, 4.676, 1.947], 28, 2.62], ["檐下回眸", 0.15, 9.02, [0.232, 4.801, 8.224], [0.187, 4.704, 9.056], 25, 2.18]]
let study=-1
const $=id=>document.getElementById(id),canvas=document.querySelector('canvas')
const params=new URLSearchParams(location.search)
const power=params.get('quality')==='low'?'low':'high'
const high=power==='high',key=new Set()
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
let eye,yaw,pitch,fov,current=0,last=0,paused=false,dirty=true,capture=false,hold=null
const fail=e=>{$('cover').hidden=false;$('loading').textContent='载入失败。请确认完整解压、使用本地服务器，并启用 WebGL 2。';console.error(e)}
async function init(){
 const view=makeView(canvas,{quality:high?'high':'low',stats:false,shake:false,traceWater:true,taa:true,msaa:high,film:true,detail:true},()=>{})
 await Promise.all([view.ready,view.loadCast([2],false)])
 const save=realm([2]);save.realm.seenVista=true;save.realm.lever=true
 let reel=null,speed=1,seekStep=0,ctx39=null,volume39=null,sound39=false
 const level=startSilk(game,save,e=>reel?.emit(e),false),d=level.silk,boss=d.boss
 reel=playback(level,view,$('timeline'),$('clock'))
 reel.setCue(ev=>{if(sound39&&ctx39?.state==='running')accent39(ctx39,volume39,ev,.61)})
 const button39=$('cue39')
 const sword=$('sword40')
 sword.onclick=()=>{
   const version=toggleSword(),label=['V39 原版','V40 旧版','V41 新版'][version]
   sword.textContent='剑势 · '+label
   sword.dataset.version=version
   sword.setAttribute('aria-pressed',version>0)
   view.resetHistory()
   dirty=true
 }
 button39.onclick=async()=>{
   try{
     if(!ctx39){
        const AC=window.AudioContext||window.webkitAudioContext
        ctx39=new AC({latencyHint:'interactive'})
        volume39=ctx39.createGain();volume39.connect(ctx39.destination)
     }
     if(ctx39.state!=='running')await ctx39.resume()
     sound39=!sound39;volume39.gain.value=sound39?1:0
     button39.textContent=sound39?'击音 · 开':'击音 · 关'
     button39.setAttribute('aria-pressed',sound39)
   }catch{button39.textContent='击音不可用'}
 }
 d.onLens=cam=>{
    const framed=()=>{if(cam.aspect<1.28)cam.fov=Math.min(96,360/Math.PI*Math.atan(Math.tan(cam.fov*Math.PI/360)*Math.min(1.97,1.28/cam.aspect)))}
    if(reel.active){
       reel.lens(cam)
       if(params.get('motion')==='1'){
          // Front three-quarter study for synchronized V40/V41 captures.
          // It is query-scoped and never changes the normal replay camera.
          const p=level.players[0],b=d.boss,dx=b.x-p.x,dz=b.z-p.z,n=Math.max(.02,Math.hypot(dx,dz)),u=dx/n,v=dz/n
          cam.position.set(p.x-v*3.6+u*.65,4.85,p.z+u*3.6+v*.65)
          cam.lookAt(p.x,4.45,p.z);cam.fov=40
       }
       framed();return
    }
    const [x,y,z]=eye,s=Math.cos(pitch)
    cam.position.set(X+x,y,Z+z)
    cam.lookAt(X+x+s*Math.sin(yaw),y+Math.sin(pitch),Z+z-s*Math.cos(yaw))
    cam.fov=fov;framed()
 }
 view.bind(level)
 $('loading').textContent='正在载入地面光照与立体探针…'
 const light=view.courtLighting()
 await light.ready
 const testLevels=[100,29,28]
 let testIndex=0
 function panel(open){
   $('lighting').hidden=!open
   $('controls').setAttribute('aria-expanded',open)
 }
 $('controls').onclick=()=>panel($('lighting').hidden)
 $('gi').onclick=()=>{light.bounce();sync();dirty=true}
 $('meter').onclick=()=>{light.meter();sync();dirty=true}
 $('lamp').onclick=()=>{
    if(reel.active)return
    testIndex=(testIndex+1)%testLevels.length
    d.light=testLevels[testIndex];view.resetHistory();sync();dirty=true
 }
 function sync(){
   const s=light.status()
   const on=s.transport&&s.enabled
   $('gi').disabled=!on
   $('gi').textContent=on?'反弹 · '+(s.indirect?'开':'关'):s.transport?'请开烘焙':'基础烘焙'
   $('gi').setAttribute('aria-pressed',on&&s.indirect)
   $('meter').disabled=!high||!s.finish
   $('meter').textContent=!high||!s.finish?'基础曝光':s.manual?'固定 0 EV':'局部曝光'
   $('meter').setAttribute('aria-pressed',!!(high&&s.finish&&s.manual))
   $('lamp').disabled=reel.active
   $('lamp').textContent=reel.active?'跟随回放':'命灯 · '+testLevels[testIndex]
   $('lamp').setAttribute('aria-pressed',!reel.active&&testIndex===2)
   $('skin').textContent=look37()?'角色精修':'原版材质'
   $('skin').setAttribute('aria-pressed',look37())
   $('bake').textContent=s.error?'实时照明':s.enabled?'烘焙 · 开':'烘焙 · 关'
   $('bake').setAttribute('aria-pressed',s.enabled)
   $('detail').textContent=s.dynamic?'动态 · 开':'动态 · 关'
   $('detail').setAttribute('aria-pressed',s.dynamic)
   $('grade').textContent=s.finish?'光影增强':'基础光影'
   $('grade').setAttribute('aria-pressed',s.finish)
   $('bake').disabled=!!s.error
 }
 function pause(on){
    paused=on;$('pause').textContent=paused?'继续':'定格'
    $('pause').setAttribute('aria-pressed',paused);last=0
 }
 function movie(on){
    seekStep=0;$('track').hidden=!on
    document.body.classList.toggle('movie',on)
    $('play').setAttribute('aria-pressed',on)
    $('play').textContent=on?'退出回放':'实战回放'
    $('reset').textContent=on?'重播':'归位'
    $('quality').href='?quality='+(high?'low':'high')+(on?'&play=1':'&shot='+(current+1))
    if(on){
       $('study').setAttribute('aria-pressed',false)
       $('name').textContent='护灯回放'
       testIndex=0;reel.start();pause(false);dirty=true;key.clear();sync()
    }else if(reel.active){
       reel.stop()
       // Discard the previous take's skeletal blend, particles and weapon trails.
       // Rebind just the cast. The hall and loaded lightmaps are retained by makeView.
       view.bind(level);pause(false);dirty=true;sync()
    }
 }
 function setStation(i,detail=-1){
    movie(false)
    current=(i+stations.length)%stations.length
    study=detail
    $('study').setAttribute('aria-pressed',study>=0)
    const [title,x,z,fr,at,lens,angle]=studies[study]||stations[current]
    $('name').textContent=title
    Array.from($('views').children).forEach((c,k)=>c.setAttribute('aria-pressed',k===current&&study<0))
    $('quality').textContent=high?'切至流畅':'切至精致'
    $('quality').href='?quality='+(high?'low':'high')+'&shot='+(current+1)+(study>=0?'&portrait='+(study+1):'')
    eye=fr.slice();fov=lens
    yaw=Math.atan2(at[0]-fr[0],fr[2]-at[2])
    pitch=Math.atan2(at[1]-fr[1],Math.hypot(at[0]-fr[0],at[2]-fr[2]))
    Object.assign(level.players[0],{x:x+X,z:z+Z,yaw:angle??(current===8?2.62:current===3?3.23:Math.PI)})
    const bossView=current===3
    d.active=bossView;d.stage=boss.stage=bossView?2:0
    Object.assign(boss,{hp:bossView?boss.maxHp:0,state:bossView?'idle':'dead',age:.55,phase:bossView?0:1,attack:null,aggro:bossView,yaw:0,form:0,inv:0})
    view.resetHistory();dirty=true
 }
 stations.forEach(([name],i)=>{
    const btn=document.createElement('button')
    btn.innerHTML='<i>0'+(i+1)+'</i>'+name
    btn.onclick=()=>setStation(i);$('views').append(btn)
 })
 const first=clamp(parseInt(params.get('portrait'))||0,0,studies.length)-1
 setStation(first>=0?8:clamp(parseInt(params.get('shot'))||1,1,stations.length)-1,first)
 $('study').onclick=()=>setStation(8,(study+1)%studies.length)
 $('skin').onclick=()=>{toggle37();view.resetHistory();sync();dirty=true}
 if(params.get('play')==='1'){
   movie(true)
   if(params.get('test')==='1'){reel.seek(525);speed=.5;$('speed').textContent='0.5×'}
 }
 $('grade').onclick=()=>{light.finish();sync();dirty=true}
 $('detail').onclick=()=>{light.detail();sync();dirty=true}
 $('play').onclick=()=>{if(reel.active)setStation(current,study);else movie(true)}
 $('timeline').oninput=e=>{pause(true);seekStep=1/20;reel.seek(+e.target.value);dirty=true}
 $('speed').onclick=()=>{speed=speed===1?.5:speed===.5?.25:1;$('speed').textContent=speed+'×'}
 $('advance').onclick=()=>{pause(true);seekStep=1/60;reel.seek(1+Number($('timeline').value));dirty=true}
 $('bake').onclick=()=>{light.toggle();sync();dirty=true}
 $('snap').onclick=()=>{capture=dirty=true}
 $('reset').onclick=()=>reel.active?movie(true):setStation(current,study)
 $('hide').onclick=$('restore').onclick=()=>document.body.classList.toggle('clean')
 $('pause').onclick=()=>reel.active&&reel.finished?movie(true):pause(!paused)
 canvas.onpointerdown=e=>{if(reel.active)return;hold=[e.clientX,e.clientY,e.pointerId];canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{
    if(!reel.active&&hold&&e.pointerId===hold[2]){
       yaw-=(e.clientX-hold[0])*fov*.000064
       pitch=clamp(pitch+(e.clientY-hold[1])*fov*.000064,-1.45,1.45)
       hold=[e.clientX,e.clientY,e.pointerId];dirty=true
    }
 }
 canvas.onlostpointercapture=canvas.onpointercancel=()=>{hold=null}
 canvas.onwheel=e=>{e.preventDefault();if(reel.active)return;fov=clamp(fov+e.deltaY*.035,17,86);dirty=true}
 window.addEventListener('keydown',e=>{
   if(e.metaKey||e.altKey||e.ctrlKey)return
   const c=e.code
   if(e.target===$('timeline')&&c.startsWith('Arrow'))return
   key.add(c)
   if(c==='Space'||c==='ArrowLeft'||c==='ArrowRight')e.preventDefault()
   if(e.repeat)return
   if(/^Digit[1-9]$/.test(c))setStation(Number(c.at(-1))-1)
   if(c==='ArrowLeft'||c==='ArrowRight')setStation(current+(c==='ArrowLeft'?-1:1))
   if(c==='KeyP')$('study').click()
    if(c==='KeyB'&&reel.active){button39.click();return}
    if(c==='KeyT'&&reel.active){sword.click();return}
   if(c==='F7')view.resetHistory()
   if(c==='Digit0')$('play').click()
   if(c==='Period'&&reel.active)$('advance').click()
   if(c==='F7'||c==='F8'||c==='F9'||c==='F10'){sync();dirty=true}
   if(c==='Escape'){document.body.classList.remove('clean');panel(false)}
   if(['KeyG','KeyL','KeyN'].includes(c)){
      const btn=$({KeyG:'gi',KeyL:'meter',KeyN:'lamp'}[c])
      if(!btn.disabled)btn.click()
      if(!document.body.classList.contains('clean'))panel(true)
   }
   const shortcut={KeyR:'reset',Space:'pause',KeyH:'hide',KeyC:'snap'}[c]
   if(shortcut)$(shortcut).click()
 })
 window.addEventListener('keyup',e=>key.delete(e.code))
 window.addEventListener('blur',()=>{key.clear();hold=null})
 let width=innerWidth,height=innerHeight
 function resize(){
    if(width===innerWidth&&height===innerHeight)return
    width=innerWidth;height=innerHeight
    view.resize();view.resetHistory();dirty=true
 }
 window.addEventListener('resize',resize)
 function tick(t){
    resize()
    const dt=last?clamp((t-last)/1000,.001,.075):1/60;last=t
    const v=dt*(key.has('ShiftLeft')?7.1:3.8)
    const f=(key.has('KeyW')-key.has('KeyS'))*v,h=(key.has('KeyD')-key.has('KeyA'))*v
    const up=(key.has('KeyE')-key.has('KeyQ'))*v
    if(!reel.active&&(f||h||up)){
       const x=eye[0]+Math.sin(yaw)*f+Math.cos(yaw)*h
       const z=clamp(eye[2]-Math.cos(yaw)*f+Math.sin(yaw)*h,-9.74,22.66)
       const radius=z>6.1?3.71:8.08
       eye=[clamp(x,-radius,radius),clamp(eye[1]+up,3.43,9.16),z];dirty=true
    }
    if(dirty||!paused){
       const elapsed=paused?seekStep:dt*(reel.active?speed:1)
       seekStep=0
       if(reel.active&&!paused&&reel.advance(elapsed))pause(true)
       view.render(elapsed,level,elapsed)
       dirty=false
       if(capture){
          capture=false
          const a=document.createElement('a')
          a.download='龙城逆月_V39_'+(reel.active?'回放_'+$('timeline').value:$('name').textContent)+(light.status().indirect?'_反弹':'_无反弹')+(light.status().manual?'_锁曝光':'')+(reel.active?'':'_命灯'+d.light)+(look37()?'_精修':'_原材质')+(light.status().finish?'_增强':'_基础')+(light.status().dynamic?'_动态':'')+(light.status().enabled?'_烘焙':'_实时')+'.png'
          a.href=canvas.toDataURL('image/png');a.click()
       }
    }
    requestAnimationFrame(tick)
 }
 if(params.get('light')==='1'){panel(true);if(high&&!light.status().manual)light.meter()}
 sync();tick(performance.now());$('cover').hidden=true
}
init().catch(fail)
