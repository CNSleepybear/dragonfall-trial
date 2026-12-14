// Isolated side story. All movement, targeting, stamina, hit resolution, AI and
// recovery stay in the game's existing simulation. Positions are world metres.
export const X=86,Z=-4,R=9.25,shore={x:X,z:Z},period=6.4,refuge=2.85
export const lamps=[
 {name:'烬灯',mark:'烬',x:X-5.86,z:Z+.6,hue:0xff9850,perk:'共鸣升两级，后续伤害提高'},
 {name:'泉灯',mark:'泉',x:X,z:Z-6.45,hue:0x8be9ef,perk:'恢复四成生命，补一瓶药'},
 {name:'岚灯',mark:'岚',x:X+5.86,z:Z+.6,hue:0xb9c5ff,perk:'耐力上限 +24，战技立即就绪'}
]
const near=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const halls=[100,180,320]
const stamp=hero=>'dragonfall.trial.tide.v1.'+hero
export function bestOf(hero){
 try {const record=JSON.parse(localStorage.getItem(stamp(hero)))
      return Number.isInteger(record?.score)&&record.score>=0&&record.score<=1200? record.score:0}
 catch{return 0}
}
export function constrain(a,r){
 for(const lamp of lamps){
   const gap=near(a,lamp),limit=r+.395
   if(gap<limit){
     a.x=lamp.x+(gap<.0001?0:(a.x-lamp.x)*limit/gap)
     a.z=lamp.z+(gap<.0001?limit:(a.z-lamp.z)*limit/gap)
   }
 }
 const d=near(a,shore)
 if(d>R-r){a.x=X+(a.x-X)*(R-r)/d;a.z=Z+(a.z-Z)*(R-r)/d}
}
export function startTrial(game,save,emit){
 const hero=save.heroes[0]
 const state={best:bestOf(hero)}
 const toast=text=>emit({type:'toast',text})
 let level
 function event(e){
    if(e.type==='save'||e.type==='lamp'||e.type==='toast')return
    if(state.active>=0){
       if(e.type==='slip'||e.type==='parry'){
         state.shell=true
         if(state.flourish<2){state.flourish++;state.points+=15}
         state.flash=1.2;state.message='听潮 · 获得一层潮盾'
       }
       if(e.type==='hit'&&e.target===level.players[0])state.clean=false
    }
    emit(e)
 }
 level=game({heroes:[hero],save:{...save,tide:true,fallen:[],won:false,realm:{...save.realm,active:true,seenVista:true}},constrain,emit:event})
 const p=level.players[0],foes=level.enemies.filter(v=>v!==level.boss)
 const update=level.update.bind(level),reset=level.restart.bind(level)
 const bases=foes.map(e=>({...e,home:{...e.home}}))
 const initial={sta:p.maxSta,level:level.level,hp:p.maxHp}
 function initialize(){
    Object.assign(state,{points:0,order:[],active:-1,timer:0,runTime:0,clean:true,pulse:0,flash:0,message:'',shell:false,result:'',recorded:false,improved:false,nearby:-1,protected:false,incoming:false})
    level.status='playing';level.time=0;level.dust=0;level.grave=null;level.level=initial.level
    Object.assign(p,{x:X,z:Z+6.4,yaw:Math.PI,hp:initial.hp,maxHp:initial.hp,maxSta:initial.sta,sta:initial.sta,flasks:2,inv:1.25,lock:null})
    for(const e of level.enemies)Object.assign(e,{hp:0,aggro:false,attack:null,state:'dead',age:3,phase:1})
    hints()
 }
 function finish(why){
    if(state.result)return
    state.result=why;state.active=-1;p.lock=null
    if(why==='lost')return
    level.status='ashore'
    if(state.points>state.best){
      state.best=state.points;state.improved=true
      try {localStorage.setItem(stamp(hero),JSON.stringify({score:state.points,route:state.order,seconds:Math.round(state.runTime)}));state.recorded=true}catch{}
    }
 }
 function begin(id){
    const index=state.order.length,base=lamps[id]
    const angle=Math.atan2(base.x-X,base.z-Z)+Math.PI
    const ids=[[0],[0,1],[2,1]][index]
    state.incoming=index===2
    ids.forEach((k,j)=>{
       const e=foes[k],a=angle+(ids.length===1?0:(j?1:-1)*.87)
       const x=X+Math.sin(a)*3.4,z=Z+Math.cos(a)*3.4
       Object.assign(e,bases[k],{x,z,home:{x:X,z:Z},prev:{x,z},yaw:Math.atan2(p.x-x,p.z-z),aggro:true,wait:.65+j*.76,inv:0})
       e.maxPoise=e.poise=Math.round(e.maxPoise*[1,1.26,1.41][index])
       e.maxHp=e.hp=Math.round(e.hp*[2.44,2.83,2.72][index])
    })
    state.active=id;state.timer=period;state.clean=true;state.flourish=0;state.shell=false;state.flash=0;state.pulse=0
    emit({type:'ignite',actor:p,x:base.x,z:base.z})
    toast('第' +['一','二','三'][index]+'渡 · '+base.name+'　潮来时回灯下')
 }
 function clear(){
    const i=state.active,l=lamps[i],index=state.order.length
    const score=halls[index]+(state.clean?40:0)
    state.points+=score;state.order.push(i);state.active=-1
    p.lock=null;state.timer=0;state.pulse=0;state.flash=0;state.shell=false
    if(i===0)level.level+=2
    if(i===1){
      const hp=p.hp
      p.hp=Math.min(p.maxHp,p.hp+Math.round(p.maxHp*.40));p.flasks=Math.min(p.maxFlasks,p.flasks+1)
      if(p.hp>hp)emit({type:'heal',actor:p,x:p.x,z:p.z,value:p.hp-hp})
    }
    if(i===2){p.maxSta+=24;p.cd=0}
    p.sta=p.maxSta

    emit({type:'collect',actor:p,x:l.x,z:l.z})
    toast(l.name+'已明　+'+score+(state.clean?'（无伤）':'')+'　'+l.perk)
 }
 function tide(){
    const arrived=state.incoming
    if(arrived){
       state.incoming=false
       const e=foes[0],x=X+(X-p.x)*.62,z=Z+(Z-p.z)*.62
       Object.assign(e,bases[0],{x,z,home:{x:X,z:Z},prev:{x,z},yaw:Math.atan2(p.x-x,p.z-z),aggro:true,wait:.98,inv:0})
       e.maxHp=e.hp=213
    }
    if(state.protected){state.message='灯照潮退'}
    else if(state.shell){state.shell=false;state.message='潮盾消散'}
    else if(p.inv>0||p.state==='dodge'){state.message='踏浪避潮'}
    else{
       state.clean=false;p.hp=Math.max(1,p.hp-12);p.sta=Math.max(0,p.sta-18)
       p.flash=.67;state.message='潮蚀　生命 −12 · 耐力 −18'
    }
    if(arrived)state.message+=' · 残影上岸'
    state.pulse=.84;state.flash=1.5;state.timer+=period
 }
 function hints(){
    const id=lamps.findIndex((l,i)=>!state.order.includes(i)&&near(p,l)<2.04)
    const port=state.order.length>0&&near(p,shore)<2.04
    state.nearby=id>=0?id:port?3:-1
    state.protected=state.active>=0&&near(p,lamps[state.active])<=refuge
    level.prompt=state.active>=0||state.result?'':port?'收灯归岸 · 带走 '+state.points+' 分':id>=0?'点亮'+lamps[id].name+' · '+lamps[id].perk:''
    level.promptPlayer=0
    level.objective=state.active>=0?'击退残影，涨潮时回到灯下':state.order.length===3?'回到台心，收灯归岸':'靠近一盏未燃的灯'
    level.currentLamp=null
 }
 state.restart=()=>{level.level=initial.level;p.maxSta=initial.sta;reset();initialize()}
 level.tide=state
 level.update=(dt,input=[],stop)=>{
    if(level.status!=='playing'||dt<=0)return 0
    hints()
    if(input[0]?.interact&&state.active<0){
       if(state.nearby===3){finish(state.order.length===3?'whole':'bank');return 0}
       if(state.nearby>=0)begin(state.nearby)
    }
    const used=update(dt,[{...input[0],interact:false}],stop)||0
    state.runTime+=used
    state.flash=Math.max(0,state.flash-used);state.pulse=Math.max(0,state.pulse-used)
    hints()
    if(level.status==='dead')finish('lost')
    else if(state.active>=0){
       if(!state.incoming&&!foes.some(e=>e.hp>0))clear()
       else{state.timer-=used;if(state.timer<=0)tide()}
    }
    hints()
    return used
 }
 initialize()
 return level
}
