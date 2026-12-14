// Local pier coordinates. The camera, pilot and collision share deck().
export const X=108,Z=-4,deckY=2.12,bed=.44,west=-6.35,gutter=.2
export const quay={x:-1.85,z:9.05},bell={x:-1.6,z:-9.2}
export const gates=[{x:3.37,z:7.18},{x:3.37,z:-7.18}]
export const period=42,limit=84,ebb=16
const {min,max,hypot,sin,PI,abs}=Math
const clamp=(x,l,h)=>min(h,max(l,x))
export function deck(x,z){
 if(x<X-12||x>X+12||abs(z-Z)>12)return deckY
 return x-X<-3.32?deckY:bed+(deckY-bed)*clamp((abs(z-Z)-2.45)/3.05,0,1)
}
const dist=(e,t)=>hypot(e.x-X-t.x,e.z-Z-t.z)
const record=hero=>'dragonfall.dock.v1.'+hero
export function medal(hero){try{return localStorage.getItem(record(hero)+'.dual')==='1'}catch{return false}}
export function best(hero){
 try{
    const s=JSON.parse(localStorage.getItem(record(hero)))
    return s?.seconds>0&&s.seconds<=limit&&Number.isFinite(s.seconds)?s.seconds:0
 }catch{return 0}
}
// Closest point on the union of navigable regions. Expand transverse joins
// so diagonals, a dodging player and a retreating guard use the same surface.
function confine(e,r,D){
 const x=e.x-X,z=e.z-Z
 let d=Infinity,u=x,v=z
 function box(a,b,c,f){
   const i=clamp(x,a,b),j=clamp(z,c,f),dd=(i-x)**2+(j-z)**2
   if(dd<d){d=dd;u=i;v=j}
 }
 const edge=10.72-r,end=5.5+r
 const dock=(s)=>box(-9.08+r,5.08-r,s===1?end:-edge,s===1?edge:-end)
 if(e.zone32==='north')dock(-1)
 else if(e.zone32==='span'){
    if(D.lift>.018)box(-8.55+r,-4.52-r,-9.6,-6.6)
    else box(-8.55+r,-4.52-r,-9.6,8.1)
 }else{
    dock(1);dock(-1)
    if(D.lift<=.018)box(-8.55+r,-4.15-r,-7.5,7.5)
    if(D.open>0&&D.lift>.76)box(-2.15+r,2.55-r,-7.5,7.5)
 }
 e.x=X+u;e.z=Z+v
 for(const obj of [bell,...gates]){
    const m=dist(e,obj),gap=r+(obj===bell?1.19:.52)
    if(m<gap){
       e.x=X+obj.x+(m>.001?(u-obj.x)*gap/m:0)
       e.z=Z+obj.z+(m>.001?(v-obj.z)*gap/m:gap)
    }
 }
 e.z=Z+clamp(e.z-Z,-edge,edge)
}
export function startDock(game,save,emit){
 const hero=save.heroes[0],D={best:best(hero)}
 let g,live=false
 const notice=(text,sec=2.35)=>{D.msg=text;D.show=sec}
 function relay(e){
   if(!live||['save','toast','lamp'].includes(e.type))return
   if(e.type==='parry')notice('破势 · 趁金光按 K 追击',.98)
   if(e.type==='verdict')notice('回锋 · 命中回复 12 耐力',1.22)
   emit(e)
 }
 g=game({heroes:[hero],save:{...save,tide:true,fallen:[],won:false,realm:{...save.realm,active:true,seenVista:true}},emit:relay,constrain:(a,r)=>confine(a,r,D)})
 const p=g.players[0],foes=g.enemies
 const update=g.update.bind(g),reset=g.restart.bind(g)
 function chime(type,at){emit({type,actor:p,x:X+at.x,z:Z+at.z})}
 function initialize(){
    Object.assign(D,{clock:0,started:false,carry:false,expired:false,open:0,lift:0,uses:0,floods:0,warning:D.best?6:5,
      msg:'',show:0,action:'',result:'',double:false,newBest:false,recorded:false,ring:0,water:1.69,steps:[],lastBank:1,via:'',vent:0,meter:period,notice:false,turnBack:false})
    g.time=0;g.status='playing';g.dust=0;g.grave=null
    Object.assign(p,{x:X+quay.x,z:Z+quay.z,yaw:PI,lock:null,flasks:2,inv:1.2,sta:p.maxSta,hp:p.maxHp})
    for(const e of foes)Object.assign(e,{hp:0,state:'dead',phase:1,aggro:false,attack:null,age:3,zone32:null})
    function guard(e,zone,x,z){
       const hp=zone==='span'?212:335
       Object.assign(e,{x:X+x,z:Z+z,prev:{x:X+x,z:Z+z},home:{x:X+x,z:Z+z},hp,maxHp:hp,zone32:zone,
           wait:.58,age:0,state:'idle',phase:0,speed:0,inv:0,yaw:0,poise:e.maxPoise,impulse:0,guard:0,flash:0})
    }
    guard(foes[0],'span',west,-1.75);guard(foes[2],'north',.44,-7.54)
    live=true;hints()
 }
 function end(why){
    if(D.result)return
    D.result=why;D.action='';g.prompt='';p.lock=null
    if(why!=='lost')g.status='ashore'
    if(why==='clear'){
       D.double=D.clock<period&&new Set(D.steps).size===2
       if(D.double)try{localStorage.setItem(record(hero)+'.dual','1')}catch{}
       const s=+D.clock.toFixed(2)
       if(!D.best||s<D.best){
          D.best=s;D.newBest=true
          try{localStorage.setItem(record(hero),JSON.stringify({seconds:s,route:D.steps,floods:D.floods}));D.recorded=true}catch{}
       }
    }
 }
 function hints(){
    const x=p.x-X,z=p.z-Z,port=dist(p,quay)<2.12,gate=gates.findIndex(o=>dist(p,o)<2.22)
    const low=abs(z)<5.5&&x>-3.3
    D.meter=min(period-D.clock%period,limit-D.clock)
    D.inCut=low;D.action='';g.prompt=''
    const set=(key,text)=>{D.action=key;g.prompt=text}
    if(!D.result){
       if(port&&(D.carry||D.expired))set('leave',D.carry?'登舟 · 带回铜舌':'登舟 · 空手返航')
       else if(dist(p,bell)<2.96&&!D.expired&&!D.carry){
          if(foes[2].hp<=0)set('take','取下铜舌 · 返回南岸')
          else g.prompt='先击退守钟禁卫'
       }else if(gate>=0&&!D.expired){
          if(D.open>0)set('raise','合闸 · 放下西桥')
          else if(D.meter>4)set('lower','开闸放水 · 下层通行 '+Math.floor(min(ebb,D.meter))+' 秒')
          else g.prompt='大潮将至 · 稍后开闸'
       }
       if(abs(z)>5.94){
          const side=Math.sign(z)
          if(side!==D.lastBank){
            D.steps.push(D.via||'桥');D.lastBank=side
          }
       }else if(abs(z)<3.2)D.via=low?'渠':'桥'
    }
    D.guarded=foes[2].hp>0
    g.promptPlayer=0;g.currentLamp=null
    g.objective=D.expired?'错过钟期，返回南岸':D.carry?'返回南岸渡船':z<-5.45?(D.guarded?'击退守钟禁卫':'靠近沉钟取铜舌'):'西桥直行，或在东闸放水'
 }
 function use(){
   if(D.action==='leave'){end(D.carry?'clear':'empty');return}
   if(D.action==='take'){
      D.carry=true;D.turnBack=true;D.ring=1.75
      chime('collect',bell);notice('铜舌入手 · 回南岸金环登舟');return
   }
   if(D.action==='lower'){
      D.uses++;D.open=min(ebb,D.meter);D.notice=false;D.vent=1.1
      const w=foes[0]
      if(w.hp>0){w.x=X+west;w.z=Z-6.98;w.home.z=w.z;w.aggro=false;w.attack=null;w.state='idle';w.inv=.53;w.wait=.8}
      notice('西桥升起 · 沿青灯穿过水渠');chime('rest',gates[p.z>Z?0:1])
   }
   if(D.action==='raise'){
      D.open=0;notice('西桥落下 · 沿金灯过桥');chime('collect',gates[p.z>Z?0:1])
   }
 }
 function surge(){
   D.open=0;D.ring=1.2
   if(D.inCut){
      D.floods++
      const side=p.z>Z?1:-1
      Object.assign(p,{x:X+gutter,z:Z+7.34*side,inv:1.1,lock:null,impulse:0,queue:null,attack:null,state:'idle',speed:0,age:0,phase:0})
      // A forced relocation cannot earn a route mark, even across the midline.
      D.lastBank=side;D.via=''
      p.hp=max(1,p.hp-18)
      if(D.carry){D.carry=false;notice('被潮水冲回 · 铜舌落回钟下')}
      else notice('潮涌 · 已冲回最近的系缆桩')
   }else notice('潮水回涨 · 西桥即将落下')
   chime('rest',bell)
 }
 D.restart=()=>{live=false;reset();initialize()}
 g.tide=g.dock=D
 g.update=(dt,input=[],stop)=>{
   if(g.status!=='playing'||dt<=0)return 0
   hints()
   const a=input[0]||{}
   if(!D.started&&(Math.hypot(a.x||0,a.z||0)>.08||a.dodge||a.interact||a.lock||a.light||a.heavy||a.skill))D.started=true
   if(a.interact&&D.action)use()
   if(D.result)return 0
   const used=update(dt,[{...a,interact:false}],stop)||0
   if(g.status==='dead'){end('lost');return used}
   const before=D.clock
   if(D.started&&!D.expired)D.clock=min(limit,D.clock+used)
   D.show=max(0,D.show-used);D.ring=max(0,D.ring-used);D.vent=max(0,D.vent-used)
   hints()
   if(D.open>0){
      D.open=max(0,D.open-used)
      if(!D.notice&&D.open<=D.warning){D.notice=true;notice('水线转红 · 赶快离开水渠',1.8);chime('collect',bell)}
      if(D.open<=0)surge()
   }
   if(before<period&&D.clock>=period){if(D.open>0)surge();D.ring=1.5;chime('rest',bell);if(!D.show)notice('第一声钟 · 余下一轮潮汐')}
   if(!D.expired&&D.clock>=limit){
      if(D.open>0)surge();D.expired=true;D.carry=false;D.ring=2.2
      notice('第二声钟 · 请从西桥回到南岸',3.4);chime('rest',bell)
   }
   D.lift=clamp(D.lift+(D.open>0?1:-1)*used/.86,0,1)
   D.water=1.69-1.51*D.lift+.058*sin(g.time*2.31)
   hints()
   return used
 }
 initialize()
 return g
}
