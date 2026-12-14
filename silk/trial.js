// The silk court is isolated from the campaign. State advances only with game time.
export const X=150,Z=-4,H=3.18
export const shrines=[{x:-5.67,z:.86,word:'守',name:'守心'},{x:5.67,z:.86,word:'燃',name:'燃魂'}]
export const start={x:0,z:20.4},nest={x:0,z:-4.76}
const {min,max,abs,sin,cos,hypot,atan2,PI}=Math
const clamp=(v,a,b)=>min(b,max(a,v))
const dist=(e,v)=>hypot(e.x-X-v.x,e.z-Z-v.z)
const key=h=>'dragonfall.silk.1.'+h
export function record(h){
 try{const q=JSON.parse(localStorage.getItem(key(h)))
  return q&&q.time>0&&Number.isFinite(q.time)&&q.time<1e5&&[0,1].includes(q.path)?q:null
 }catch{return null}
}
function bound(e,r,d){
 const x=e.x-X,z=e.z-Z
 let best=Infinity
 const rect=(x0,z0,x1,z1)=>{
   let a=clamp(x,x0+r,x1-r),b=clamp(z,z0+r,z1-r)
   let t=(a-x)**2+(b-z)**2
   if(t<best){best=t;e.x=X+a;e.z=Z+b}
 }
 rect(-8.28,-9.83,8.28,5.81)
 if(!d.active)rect(-3.72,4.06,3.72,21.42)
 for(const s of shrines){
    const dx=e.x-X-s.x,dz=e.z-Z-s.z,m=hypot(dx,dz),k=r+.487
    if(m<k){e.x=X+s.x+(m>.0001?dx*k/m:k);e.z=Z+s.z+(m>.0001?dz*k/m:0)}
 }
}
// Durations include the visible hold. The contact tick is at the end of the tell.
// The renderer stretches each design around that same contact tick.
export const forms=[
  {name:'曳绸',kind:'slash', range:4.35,arc:3.55,windup:1.05,recovery:.88,damage:23,step:.34,track:.47},
  {name:'迟月',kind:'thrust',range:6.31,arc:1.19,windup:1.48,recovery:1.07,damage:31,step:1.18,track:.63},
  {name:'断风',kind:'slash',range:4.79,arc:4.07,windup:.8,recovery:.58,damage:20,step:.41,track:.42},
  {name:'万灯坠',kind:'ring',range:5.38,arc:PI*2,windup:1.41,recovery:1.23,damage:34,step:0,track:0},
  {name:'回翎',kind:'slash',range:4.19,arc:3.45,windup:.69,recovery:.94,damage:19,step:.31,track:.34}
]
const FIRST=[0,1,0,2,1],LAST=[3,2,4,1,2,4,3,1]
export function startSilk(game,save,emit,ranked=true){
 const hero=save.heroes[0],d={best:record(hero)},permit={...save,fallen:[],won:false,tide:true,realm:{...save.realm,active:true,seenVista:true}}
 let g,p,b,ready=false
 function inform(t,s=1.6){d.msg=t;d.msgTime=s}
 function glow(n){d.light=clamp(d.light+n,0,100)}
 function event(ev){
    if(!ready||['save','lamp','toast'].includes(ev.type))return
    if(ev.type==='parry'||ev.type==='slip'){
       glow(ev.type==='parry'?14:9);d.reads++;d.impact=.22
       inform(ev.type==='parry'?'破势　/　K 回锋　·　灯火 +14':'擦身　·　灯火 +9',1)
    }
    if(ev.type==='riposte'&&ev.verdict)d.cut=.84
    if(ev.type==='verdict'){d.counters++;d.impact=.29;inform('回锋命中　·　回气',1.03)}
    if(ev.type==='hit'){
       if(ev.target===p){glow(-9);d.hits++;d.hurt=.26}
       if(ev.target===b){d.impact=max(d.impact,ev.breaking?.17:.075);if(ev.breaking)d.cracks++}
    }
    emit(ev)
 }
 g=game({heroes:[hero],save:permit,emit:event,constrain:(e,r)=>bound(e,r,d)})
 p=g.players[0];b=g.enemies[2]
 const step=g.update.bind(g),reset=g.restart.bind(g)
 const base={...b}
 // Reuse the production boss armature in a local slot. The campaign boss remains absent.
 const tell=(ev,actor=b)=>event({type:ev,actor,x:actor.x,z:actor.z})
 function resetRun(){
   Object.assign(d,{active:false,started:false,clock:0,elapsed:0,light:100,boss:b,path:-1,
      side:-1,gustIn:2.65,gustMax:2.65,gust:0,wind:0,safe:false,misses:0,shield:0,
      casts:0,refill:0,hits:0,cracks:0,reads:0,counters:0,impact:0,hurt:0,cut:0,curtain:0,
      stage:0,stages:0,msgTime:0,msg:'',action:'',near:-1,recorded:false,improved:false,result:'',
      changed:false,serial:(d.serial||0)+1,finish:0})
   g.status='playing';g.dust=0;g.grave=null;g.time=0
   Object.assign(p,{x:X+start.x,z:Z+start.z,yaw:PI,lock:null,hp:p.maxHp,sta:p.maxSta,inv:.92,flasks:2,queue:null,reprisal:0})
   for(const f of g.enemies)Object.assign(f,{hp:0,aggro:false,state:'dead',phase:1,age:4,attack:null,inv:0})
   Object.assign(b,base,{x:X,z:Z+nest.z,home:{x:X,z:Z+nest.z},prev:{x:X,z:Z+nest.z},type:'boss',name:'照夜侯 · 晏翳',
      hp:0,maxHp:2190,maxPoise:163,poise:163,guard:0,radius:.97,stage:1,aggro:false,attack:null,
      state:'dead',phase:1,age:4,seq:0,halo:true,inv:0,reward:0,ai33:think,stageChange,form:-1,arc33:0,power33:1})
   d.boss=b;g.tide=g.silk=d;ready=true;hint()
 }
 function begin(path){
    d.active=true;d.path=path;d.stage=1;d.gustIn=6.6;d.gustMax=6.6;d.side=path===0?-1:1
    d.shield=path===0?1:0;d.curtain=1.22
    if(path===0)glow(28);else glow(-min(18,max(0,d.light-1)))
    Object.assign(b,{hp:b.maxHp,state:'idle',phase:0,age:0,duration:1,wait:1.06,aggro:true,
      power33:path===1?1.18:1,yaw:atan2(p.x-b.x,p.z-b.z)})
    p.lock=b;p.yaw=atan2(b.x-p.x,b.z-p.z)
    tell('ignite',p);inform(path===0?'守心　·　挡一次风袭':'燃魂　·　伤害提高 18%',2.2)
 }
 function stageChange(){
    if(b.stage===2)return
    b.stage=2;b.seq=0;b.form=-1;b.attack=null;b.poise=b.maxPoise;b.impulse=0;b.wait=.24
    b.state='unfurl';b.age=0;b.phase=0;b.duration=1.36;b.inv=1.36
    p.reprisal=0;p.reprisalId=null
    d.stage=2;d.curtain=1.36;d.stages++;d.changed=true;d.refill=0;d.gust=0
    d.gustIn=d.gustMax=4.7;d.side=p.x>X?-1:1
    if(!d.path)d.shield=1
    tell('phase');inform('焚翼　·　风势加快，灯座已恢复',2.2)
 }
 function end(result){
    if(d.result)return
    d.result=result;d.action='';g.prompt='';p.lock=null;d.cut=0;d.finish=1
    if(result!=='lost')g.status='ashore'
    if(result==='clear'){
       let run={time:+d.clock.toFixed(2),light:Math.round(d.light),path:d.path,clean:d.hits===0&&d.misses===0}
       if(ranked&&(!d.best||run.time<d.best.time)){
          d.improved=true;d.best=run
          try{localStorage.setItem(key(hero),JSON.stringify(run));d.recorded=true}catch{}
       }
       tell('collect',p)
    }
 }
 // Uses the normal damage, parry, invincibility, stamina and event paths.
 function think(e,t,S,j,P,W,T,ve){
    S(e,t);e.wait=max(0,e.wait-t);e.poiseDelay=max(0,e.poiseDelay-t)
    const gap=hypot(p.x-e.x,p.z-e.z),face=atan2(p.x-e.x,p.z-e.z),phase=e.phase
    const turn=rate=>{const a=face-e.yaw;e.yaw+=clamp(atan2(sin(a),cos(a)),-t*rate,t*rate)}
    if(e.state==='unfurl'){
       turn(2.9)
       if(phase>=1){j(e,'idle');e.inv=0}
       return
    }
    if(e.state==='stun'||e.state==='hurt'){
       e.attack=null
       if(phase<1)return
       e.poise=e.maxPoise;e.wait=.28;j(e,'idle')
    }
    if(e.poiseDelay<=0)e.poise=min(e.maxPoise,e.poise+t*9)
    if(e.state==='windup'){
       const a=e.attack
       if(phase<a.track)turn(4.4)
       if(phase>=1){
          j(e,a.kind==='ring'?'skill':a.kind==='thrust'?'heavy':'light',a.recovery)
          e.wait=a.recovery+(e.stage===1?.29:e.form===2?.025:.14)
          W('swing',e,{kind:a.kind,range:a.range,arc:a.arc})
          if(T(e,p,a.range,a.arc)){
             if(p.state==='dodge'&&p.inv>0&&p.age<=.176&&!p.slipped){
               p.slipped=true;p.reversal=1.52;p.cd=max(0,p.cd-1.5);p.sta=min(p.maxSta,p.sta+22);W('slip',p,{target:e})
             }else if(p.inv<=0)ve(e,p,a)
          }
       }
       return
    }
    if(e.attack){
       if(phase<1){
          if(e.age<.22&&gap>1.89)P(e,e.yaw,min(gap-1.89,e.attack.step*t/.22))
          return
       }
       e.attack=null;j(e,'idle')
    }
    const seq=e.stage===1?FIRST:LAST,k=seq[e.seq%seq.length],a=forms[k]
    turn(4)
    if(gap<a.range-.46&&e.wait<=0&&cos(e.yaw-face)>.68){
       e.attack={...a};e.seq++;e.form=k;e.victim=p;e.combo=k%3;d.casts++
       j(e,'windup',a.windup)
    }else if(gap>min(3.48,a.range-.67)){
       const speed=(e.stage===1?2.69:3.59)*(e.wait>.3?.36:1)
       e.state='run';e.speed=speed/4.5;P(e,e.yaw,min(speed*t,gap-2.6))
    }else if(e.state!=='idle')j(e,'idle')
 }
 function hint(){
    d.action='';g.prompt='';g.promptPlayer=0;g.currentLamp=null
    d.safe=((p.x-X)*d.side>=.72)
    d.near=shrines.findIndex(s=>dist(p,s)<2.26)
    if(d.result)return
    if(d.near>=0){
       let a=shrines[d.near]
       if(!d.active){d.action='choose';g.prompt='点亮'+a.name+'灯　·　'+(d.near?'耗灯增伤':'护灯挡风')}
       else if(d.refill<=0&&d.light<100){d.action='restore';g.prompt='借火　·　灯火 +36'}
    }
    g.objective=!d.active?'通过绸廊，择一盏灯点亮':'保住灯火，击败照夜侯'
 }
 function weather(t){
    d.gustIn-=t
    if(d.gustIn<=0){
       d.gust=.74;d.wind=-d.side;d.blocked=d.safe||d.shield>0
       if(!d.safe){
          if(d.shield){d.shield=0;inform('守心　·　挡住风袭',1.15)}
          else{d.misses++;glow(d.stage===2?-26:-21);d.hurt=.36;inform('风袭　·　灯火受损',1.1)}
       }else{glow(6);inform('避风　·　灯火 +6',.82)}
       d.gustMax=d.stage===2?5.35:d.active?7.2:4.57
       d.gustIn+=d.gustMax;d.side*=-1
    }
    if(d.gust>0&&!p.inv&&!d.blocked){
       p.x+=d.wind*t*(d.stage===2?2.45:1.65)*(d.gust/.74)
       bound(p,p.radius,d)
    }
 }
 d.restart=()=>{ready=false;reset();resetRun()}
 g.update=(dt,inputs=[],stop)=>{
    if(g.status!=='playing'||!(dt>0))return 0
    const a=inputs[0]||{}
    if(!d.started&&(hypot(a.x||0,a.z||0)>.08||a.dodge||a.light||a.heavy||a.skill||a.interact))d.started=true
    hint()
    if(a.interact&&d.action==='choose')begin(d.near)
    else if(a.interact&&d.action==='restore'){d.refill=14;glow(36);inform('借火　·　灯火 +36');tell('rest',p)}
    const t=step(dt,[{...a,interact:false}],stop)||0
    if(g.status==='dead'){end('lost');return t}
    if(d.started)d.clock+=t
    if(d.active)d.elapsed+=t
    for(const k of ['msgTime','gust','refill','curtain','impact','hurt','cut'])d[k]=max(0,d[k]-t)
    hint()
    if(d.active&&b.hp<=0)end('clear')
    else if(d.started){weather(t);if(d.light<=0)end('dark')}
    hint()
    return t
 }
 resetRun();return g
}
