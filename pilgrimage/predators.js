// The open field uses the same hit and parry timeline as the Silver duels.
// Pack movement ends at commitment. A phase change never replaces a red sector.
import * as T from '../l-BkoRo2O1y41P.js'
import { approachAngle, clampAngle } from '../silver/roster.js'
import { GOLD_WINDOW, smooth, untilHit } from '../silver/duel.js'
import { inlay, joint } from './lords.js'

export const SPECIES = [
  {
    name:'朱枫鹿将「赤麓」', title:'踏枫逐影', x:-58, z:-22, color:0xff6444,
    desc:'两只猎影沿枫林夹击，听见鹿铃就会回援。',
    tip:'鹿角先挑后扫。滚向鹿将背后，斩将可惊散猎影。',
    pack:[['shade',-5,-2],['shade',5,-2]], follower:'逐枫猎影',
    steel:0x874442, robe:0xab2026, trim:0xffc077
  },
  {
    name:'断锚船长「沉钩」', title:'断缆回钩', x:58, z:-22, color:0x4ff4d3,
    desc:'船卫拦在船长身前，独守甲板的船长会连出回钩。',
    tip:'侧滚避开锚尖，再回到中线躲双钩。留意船卫截路。',
    pack:[['knight',-4,-3]], follower:'铁舵船卫',
    steel:0x387273, robe:0x124657, trim:0xdf9e5c
  },
  {
    name:'引雷司「玄枢」', title:'镇雷八门', x:0, z:36, color:0xa193ff,
    desc:'雷仆靠近引雷司时会传导电流，为他恢复韧性。',
    tip:'先斩雷仆断开供能，贴近雷司，在落雷间隙换位。',
    pack:[['shade',-5,-1],['shade',5,-1]], follower:'导雷仆',
    steel:0x555393, robe:0x27184e, trim:0xa4c7ed
  },
  {
    name:'无晷之王 · 烬冕', title:'无昼回轮', x:0, z:84, color:0xffbc55,
    desc:'无人再为他报时。越接近长夜，逆行的指针扫过越多刻。',
    tip:'贴近王座，随白针移入缺口。末段指针折返，金光时弹反可中断连扫。',
    pack:[], steel:0x49415e, robe:0x451a36, trim:0xffce78
  }
]

const PI = Math.PI, TAU = PI * 2
function attack(name, windup, dmg, recover, radius, trigger, beats, flags={}) {
  const lanes=beats.flatMap((beat,i)=>beat.map(([off,arc,r=radius])=>({off,arc,time:i*.92,radius:r})))
  return {name,windup,dmg,recover,radius,trigger,range:radius,
    echo:beats.length>1, duration:lanes.at(-1).time+.3, lanes, ...flags}
}
const pairs = (off,width) => [[-off,width],[off,width]]
const prongs = turn => Array.from({length:4},(_,i)=>[turn+i*PI/2,.78])
const deer = [
  attack('角突',1.1,26,1.12,6.6,5.85,[[[0,.82]]],{line:true,dash:2.1}),
  attack('折枝扫',1.21,29,1.28,4.4,3.9,[[[.36,3.6]]]),
  attack(SPECIES[0].title,1.34,26,1.58,6.3,5.7,[[[0,1.12]],[[0,4.38,5.1]]])
]
const hook = attack(SPECIES[1].title,1.36,29,1.65,8.3,7.5,[[[0,.72]],pairs(1.63,2.13)],{line:true})
const captain = [
  hook, attack('沉锚震',1.54,34,1.56,4.45,4,[[[0,TAU]]],{circle:true}),
  attack('破舷重斩',1.21,31,1.32,5.05,4.5,[[[-.34,2.92]]])
]
const storm = [
  attack('穿云电',1.24,27,1.2,8.5,7.8,[[[0,.55],...pairs(1.07,.48)]]),
  attack(SPECIES[2].title,1.5,24,1.62,7.7,6.9,[prongs(0),prongs(PI/4)]),
  attack('雷池',1.4,33,1.49,4.6,4.1,[[[0,TAU]]],{circle:true})
]
const minions = [
  attack('扑影',1.08,15,1.42,3.6,3.1,[[[0,1.45]]],{line:true,dash:1}),
  attack('铁舵拦截',1.17,21,1.55,4.22,3.8,[[[0,2.3]]]),
  attack('引电',1.27,14,1.6,6.95,6.25,[[[0,.56]]],{line:true})
]
// Each sweep leaves a single doorway. The crown's white hand points towards
// that doorway in local +Z space. Staying closer reduces the distance to walk.
const hours = [[1.04,0],[1.04,0,-1.04],[1.04,0,-1.04,.23]].map((gaps,i)=>
  attack(['迟针','逆拨',SPECIES[3].title][i],1.65,27+i,1.8+i*.15,8.55,7.9,
    gaps.map(angle=>[[clampAngle(angle+PI),TAU-1.64]]),{gaps}))
const king = [
  attack('日蚀断头台',1.24,37,1.29,5.1,4.6,[[[0,2.55]]]),
  attack('焚时',1.42,36,1.26,9.15,8.3,[[[0,.64],...pairs(1.38,.9)]],{line:true}),
  attack('长夜落幕',1.45,34,1.48,6.7,6.1,[[[0,TAU,4.1]],[[PI,4.3]]])
]
const phase = e => e.hp*3 <= e.maxHp ? 2 : e.hp*3 <= e.maxHp*2 ? 1 : 0
export function predatorMove(e,dist) {
  const {id,role,isolated,lastHour,hourPhase}=e.eco
  const n=e.moveCycle
  if(role==='minion')return minions[id]
  switch(id) {
    case 0: return deer[n%3]
    case 1: return isolated && !(n%2) ? hook : captain[n%3]
    case 2: return storm[n%3]
    case 3: {
      const p=phase(e)
      if(hourPhase!==p || n-lastHour>=3)return hours[p]
      if(n-lastHour===1)return king[0]
      return king[dist>6 || !p ? 1 : 2]
    }
  }
}

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const alive=u=>u && u.hp>0 && !u.down
function patrol(g,e,dt,x,z,speed) {
  // Only roaming chase states come here. Keep combat status effects ticking
  // even when a burning scout is fleeing or retreating to its territory.
  e.age+=dt
  e.attackCd=Math.max(0,e.attackCd-dt)
  e.slowT=Math.max(0,e.slowT-dt)
  e.burnT=Math.max(0,e.burnT-dt)
  if(e.burnT>0 && (e.burnTick-=dt)<=0){
    e.burnTick=.85
    g._damageEnemy(e,22,0,e.burnOwner,0xff6b7a)
    if(e.hp<=0)return true
  }
  if(e.knockX!==undefined){
    const f=1-Math.exp(-17*dt)
    e.x+=e.knockX*f; e.z+=e.knockZ*f
    e.knockX*=1-f; e.knockZ*=1-f
  }
  const d=Math.hypot(x-e.x,z-e.z)
  if(d>.15){
    const angle=Math.atan2(x-e.x,z-e.z)
    e.yaw=approachAngle(e.yaw,angle,dt*5.8)
    const stride=Math.min(d,dt*speed*(e.slowT>0?.34:1))*Math.max(0,Math.cos(angle-e.yaw))
    e.x+=Math.sin(e.yaw)*stride; e.z+=Math.cos(e.yaw)*stride
  }
  e.walkAmt=approachAngle(e.walkAmt,d>.2?Math.min(speed/2,1):0,dt*5)
  g.world.constrain(e)
  return true
}

function recharge(g,e,chief,dt) {
  const a=e.eco
  if(chief.state==='stagger' || e.state==='stagger' || distance(e,chief)>8)return
  a.pulse-=dt
  if(a.pulse>0 || chief.poise>=chief.maxPoise)return
  const color=SPECIES[2].color
  a.pulse=5
  chief.poise=Math.min(chief.maxPoise,chief.poise+22)
  g.vfx.ring(e.x,e.z,1.7,color,.5)
  g.vfx.ring(chief.x,chief.z,2.2,color,.58)
  g.addFloat?.(chief.x,chief.model.height,chief.z,'引雷 · 回韧','#c5baff')
}

export function canEngage(g,e){
  const hero=g.hero,p=SPECIES[e.eco.id],leash=e.eco.role==='boss'?16:21
  // Beyond the flat terraces the same XZ point can be a ford or a cliff.
  // Keep the entire pack on its side of the river, clear of the three camps.
  const floor=g.world.ground
  return alive(hero) && distance(hero,p)<=leash &&
    (!floor || (Math.abs(floor(hero.x,hero.z)-floor(p.x,p.z))<1.85 &&
                Math.abs(floor(hero.x,hero.z)-floor(e.x,e.z))<1.85))
}

// Returns true only if the roaming AI consumed this step. The parent duelling
// controller owns all spawn/death, attack, recovery, stagger and damage frames.
export function ecoStep(g,e,dt) {
  const a=e.eco
  if(!a || !alive(e) || e.state==='spawn')return false
  const {id,role,side}=a, p=SPECIES[id], hero=g.hero
  const minion=role==='minion', boss=role==='boss'
  const pack=g.enemies.filter(o=>o.eco?.id===id && alive(o))
  const chief=pack.find(o=>o.eco.role!=='minion')
  const loose=e.state==='idle'||e.state==='chase'
  a.isolated=pack.length===1
  if(boss && e.state==='windup' && e.move.gaps && a.lastHour!==e.moveCycle-1){
    a.lastHour=e.moveCycle-1
    a.hourPhase=hours.indexOf(e.move)
  }
  if(boss && a.phase!==phase(e)){
    a.phase=phase(e)
    g.toast(a.phase===1?'逆拨 · 第三刻再转一步':'无昼回轮 · 第四刻白针折返',2.15)
    g.vfx.ring(e.x,e.z,3.6,p.color,.68)
  }
  if(minion && id===2 && chief && a.engaged)recharge(g,e,chief,dt)
  if(!loose)return false
  if(minion && !chief && id!==1){
    a.engaged=false
    a.flee=true
    return patrol(g,e,dt,p.x+side*13,p.z+7,4.3)
  }
  const t=g.time, home=distance(e,p), leash=boss?16:21
  const permitted=canEngage(g,e)
  if(!permitted || home>leash+1)a.engaged=false
  else if(!a.engaged && (boss || pack.some(o=>o.eco.engaged || o.flash>0 || distance(o,hero)<o.eco.access))){
    a.engaged=true
  }
  if(!a.engaged){
    if(boss)return patrol(g,e,dt,p.x,p.z,2.6)
    const angle=t*.23+id*1.35
    const dx=(id===1?4.3:6.3)*Math.sin(angle)+a.dx
    const dz=3.1*Math.sin(angle*(id===0?2:1)+1.57)+a.dz
    return patrol(g,e,dt,p.x+dx,p.z+dz,home>12?3.35:1.58)
  }
  if(!minion || !chief)return false
  const dist=distance(e,hero)
  const ang=Math.atan2(hero.x-chief.x,hero.z-chief.z)
  const intercept=id===1 && distance(chief,hero)>4.6
  const guarding=pack.some(o=>o!==e && (o.state==='windup'||o.state==='strike'))
  if(!guarding && e.attackCd<=0 && dist<=minions[id].trigger)return false
  // Hunters approach from opposite sides. The guard stays between captain
  // and intruder. Conduits keep a triangle around the lightning priest.
  if(id===0)return patrol(g,e,dt,hero.x+side*2.5*Math.cos(ang),hero.z-side*2.5*Math.sin(ang),3.45)
  if(id===1 && intercept)return patrol(g,e,dt,hero.x-2.5*Math.sin(ang),hero.z-2.5*Math.cos(ang),3.1)
  if(id===2){
    const x=chief.x+3.6*side*Math.cos(ang),z=chief.z-3.6*side*Math.sin(ang)
    return patrol(g,e,dt,x,z,2.7)
  }
  if(guarding)return patrol(g,e,dt,chief.x+2.4*Math.cos(ang),chief.z-2.4*Math.sin(ang),2.85)
  return false
}

// One draw per rigid ornament; inlay bakes these coloured pieces together.
// All joints belong to the source model, including their disposal on unload.
const sides=[-1,1], ivory=0xfff1ce
const shard=(put,c,x,y,z,w,h,a=0,thick=w*.55)=>put(new T.a8(1,0),c,x,y,z,a,0,w,h,thick)
const band=(r,t=.012)=>new T.aa(r,t,5,40)
function rod(put,c,z,x,y,u,v,r,b=r){
  put(new T.k(b,r,Math.hypot(u-x,v-y),7),c,(x+u)/2,(y+v)/2,z,Math.atan2(x-u,v-y))
}
function leaf(put,x,y,z,s,c) {
  for(let i=-2;i<=2;i++){
    const a=i*.59, h=(3-Math.abs(i)*.6)*s
    shard(put,c,x+Math.sin(a)*h,y+Math.cos(a)*h,z,.84*s,h,-a)
  }
}
function antlers(k,m,p) {
  inlay(m.head,k.metal,put=>{
    for(const s of sides){
      const branch=(x,y,u,v,r,b)=>rod(put,ivory,-.04,s*x,y,s*u,v,r,b)
      branch(.11,.14,.3,.36,.053,.039)
      branch(.3,.36,.59,.49,.041,.036)
      branch(.59,.49,.67,.8,.035,.004)
      branch(.56,.47,.85,.66,.029,.002)
      branch(.41,.42,.42,.61,.031,.019)
      branch(.42,.61,.32,.79,.022,.001)
      branch(.42,.57,.55,.73,.02,.001)
      branch(.25,.31,.19,.61,.024,.001)
      shard(put,p.trim,s*.102,.16,.139,.061,.151,-s*.46)
      leaf(put,s*.3,.3,.02,.034,0xf64521)
    }
    shard(put,ivory,0,.069,.15,.085,.206)
    shard(put,0x771c24,0,.23,.163,.058,.118)
  })
  inlay(m.torso,k.metal,put=>{
    for(const s of sides)for(let n=0;n<5;n++){
      const x=s*(.32+n*.089), y=.67-.036*n
      shard(put,n%2?p.robe:0xe65522,x,y,-.15,.132,.325,-s*(.68+n*.24))
      leaf(put,x,y-.07,.084-n*.022,.054-n*.004,n%2?0xe92e13:0xff8a28)
    }
  })
  inlay(m.sword,k.metal,put=>{
    for(const s of sides){
      shard(put,ivory,s*.124,-.98,0,.082,.468,-s*.178)
      shard(put,p.trim,s*.082,-.661,0,.056,.244,s*.43)
    }
  })
  k.charm=joint(m.elbowL,.05,-.27,.09)
  inlay(k.charm,k.metal,put=>{
    for(const s of sides){
      rod(put,p.robe,0,0,0,.11*s,-.24,.017)
      put(new T.ab(.105,10,7),p.trim,s*.11,-.297,0)
      put(band(.104,.013),p.steel,s*.11,-.318,0,0,PI/2)
      shard(put,p.robe,s*.11,-.49,0,.043,.15)
    }
  })
}

function anchor(k,m,p){
  inlay(m.head,k.metal,put=>{
    put(new T.k(.208,.255,.224,8),p.robe,0,.287,0)
    put(new T.k(.211,.232,.042,8),p.trim,0,.388,0)
    for(const s of sides){
      shard(put,0x102a37,s*.272,.316,.038,.157,.448,-s*.988)
      shard(put,p.trim,s*.326,.281,.084,.036,.402,-s*.99)
      shard(put,p.robe,s*.376,.402,-.095,.117,.359,-s*.77)
    }
    shard(put,p.trim,0,.273,.24,.092,.135)
  })
  // A ship's wheel instead of the forearm shield.
  k.wheel=joint(m.elbowL,.125,-.142,.15)
  inlay(k.wheel,k.metal,put=>{
    put(band(.33,.039),0x5c2c1c)
    put(band(.331,.009),p.trim,0,0,.039)
    for(let n=0;n<8;n++){
      const a=n*PI/4,x=Math.sin(a),y=Math.cos(a)
      rod(put,p.trim,0,0,0,x*.467,y*.467,.029,.021)
      shard(put,p.trim,x*.444,y*.444,0,.05,.085,-a)
    }
    put(new T.ab(.12,10,7),p.steel)
  })
  inlay(k.wheel,k.light,put=>put(band(.11,.018),ivory,0,0,.06))
  inlay(m.sword,k.metal,put=>{
    put(new T.k(.083,.069,1.45,7),0x365859,0,-.84,0)
    for(const s of sides){
      rod(put,p.trim,0,0,-1.485,s*.34,-1.327,.099,.066)
      rod(put,p.steel,0,s*.34,-1.327,s*.49,-1.081,.076,.044)
      shard(put,p.trim,s*.49,-1.079,0,.121,.217,-s*.4)
    }
    put(band(.165,.032),p.trim,0,.294,0)
    put(new T.t(.69,.083,.11),p.trim,0,-.344,0)
  })
  inlay(m.torso,k.metal,put=>{
    for(const s of sides)for(let i=0;i<10;i++){
      put(band(.046,.014),p.trim,s*(.045+i*.053),.315+i*.041,.232-i*.016,
        -s, i%2?.86:0,1,1.51,1)
      if(i<4)shard(put,i%2?p.steel:p.robe,s*(.35+i*.038),.55-i*.06,.04,.099,.299,-s*1.16)
    }
  })
}

function lightning(k,m,p){
  inlay(m.head,k.metal,put=>{
    for(const s of sides){
      shard(put,p.trim,.119*s,.28,.082,.069,.36,-s*.12)
      shard(put,p.robe,.179*s,.309,.017,.074,.311,-s*.39)
    }
    shard(put,p.steel,0,.318,.061,.123,.426)
  })
  k.coil=joint(m.torso,0,.515,-.342)
  inlay(k.coil,k.metal,put=>{
    for(const s of sides)for(let i=0;i<3;i++){
      const x=s*(.54+i*.146),y=.56-i*.316
      rod(put,p.trim,0,s*.19,0,x,y,.027,.045)
      put(band(.174,.032),p.steel,x,y,0)
      put(band(.195,.01),p.trim,x,y,0)
      put(new T.ab(.128,10,7),0x2c2158,x,y,0)
    }
  })
  inlay(k.coil,k.light,put=>{
    for(const s of sides)for(let i=0;i<3;i++){
      const x=s*(.54+i*.146),y=.56-i*.316
      put(band(.136,.021),ivory,x,y,.052)
      shard(put,ivory,x,y,.118,.057,.103,-s*.54)
    }
  })
  inlay(m.sword,k.metal,put=>{
    for(const s of sides){
      shard(put,p.steel,s*.129,-.536,0,.081,.47,-s*.23)
      shard(put,p.trim,s*.123,-1.061,0,.065,.418,-s*.274)
    }
  })
  inlay(m.sword,k.light,put=>{
    rod(put,ivory,.058,0,-.11,.176,-.87,.026,.049)
    rod(put,ivory,.058,.178,-.87,-.123,-.692,.034)
    rod(put,ivory,.058,-.123,-.692,0,-1.53,.052,.006)
  })
  inlay(m.elbowL,k.metal,put=>{
    for(const s of sides)shard(put,p.trim,s*.1,-.21,.124,.063,.289,s*.56)
    shard(put,p.steel,0,-.3,.147,.105,.241)
  })
  inlay(m.elbowL,k.light,put=>shard(put,ivory,0,-.29,.196,.06,.201))
}

function eclipse(k,m,p){
  const black=0x171229
  inlay(m.head,k.metal,put=>{
    for(let n=-3;n<=3;n++){
      const x=.087*n
      shard(put,p.trim,x,.35,.154-x*x*2,.068,n%2?.297:.397,-x*1.7)
      shard(put,black,x,.336,.169-x*x*2,.058,n%2?.266:.35,-x*1.7)
    }
    shard(put,ivory,0,.235,.215,.043,.161)
  })
  inlay(m.torso,k.metal,put=>{
    for(const s of sides)for(let n=0;n<6;n++){
      const x=s*(.327+n*.037), y=.65-.062*n, a=-s*(.89+n*.22)
      shard(put,black,x,y,-.075,.131,.379,a)
      shard(put,p.trim,x,y,.016,.035,.369,a)
      shard(put,p.robe,s*(.23+n*.025),.41-.035*n,.122,.062,.161,s*.48)
    }
  })
  // The dial faces the intruder. Its axes do not follow the swinging torso.
  k.dial=joint(m.group,0,1.58,-.541)
  k.crown=joint(k.dial)
  inlay(k.crown,k.metal,put=>{
    put(band(.985,.036),black)
    for(let i=0;i<12;i++){
      const a=i*PI/6,x=Math.sin(a),y=Math.cos(a)
      put(new T.aa(.921,.042,5,12,.42),p.trim,0,0,.015,a+.045)
      shard(put,black,x*1.058,y*1.058,0,.117,i%3?.161:.333,-a)
      shard(put,p.trim,x*1.058,y*1.058,.034,.051,i%3?.145:.272,-a)
    }
  })
  inlay(k.crown,k.light,put=>{
    put(band(.818,.014),ivory)
    for(let n=0;n<36;n++){
      const a=n*PI/18
      shard(put,ivory,.821*Math.sin(a),.821*Math.cos(a),.044,.015,n%3?.038:.085,-a)
    }
  })
  k.hand=joint(k.dial,0,0,.075)
  const white=new T.g({color:0xffffff,vertexColors:true})
  inlay(k.hand,white,put=>{
    rod(put,ivory,0,0,-.22,0,1.152,.032,.019)
    shard(put,0xffffff,0,1.214,0,.092,.217)
    shard(put,ivory,0,-.35,0,.069,.175)
  })
  k.minute=joint(k.dial,0,0,.065)
  inlay(k.minute,k.light,put=>shard(put,ivory,0,.486,0,.066,.537))
  inlay(m.sword,k.metal,put=>{
    put(new T.k(.04,.037,2.05,8),p.trim,0,-.55,0)
    for(let i=0;i<7;i++){
      const a=i*.229,x=.143-.932*Math.sin(a),y=-.577-.923*Math.cos(a)
      shard(put,black,x,y,0,.17-.014*i,.203,PI*.5-a)
      shard(put,p.trim,x,y,.066,.058-.005*i,.202,PI*.5-a)
    }
    put(band(.124,.026),p.trim,0,.45,0)
  })
  inlay(m.elbowL,k.metal,put=>put(new T.ab(.207,18,12),black,.085,-.25,.163))
  inlay(m.elbowL,k.light,put=>put(band(.23,.027),ivory,.085,-.25,.163,0,.49))
}

export function dressPredator(e,id,role){
  if(e.eco)return e
  const p=SPECIES[id], m=e.model, minion=role==='minion'
  e.name=minion?p.follower:p.name
  e.lordId=id
  const dx=e.x-p.x,dz=e.z-p.z
  e.eco={id,role,dx,dz,side:dx<0?-1:1,engaged:false,access:minion?10:13,
    pulse:dx<0?2:4,phase:0,hourPhase:-1,lastHour:-3}
  m.glowMat.color.setHex(p.color)
  m.glowMat.emissive.setHex(p.color)
  m.group.traverse(o=>{
    if(!o.isMesh || !o.material.isMeshStandardMaterial || o.material===m.glowMat)return
    const a=o.material
    if(a.map?.image?.height===512){
      a.color.setHex(a.map.image.width===256?p.robe:a.roughness<.42?p.steel:0x48445b)
    }else if(a.roughness===.32)a.color.setHex(p.trim)
  })
  const k=e.eco.rig={time:0,metal:new T.M({vertexColors:true,side:2,roughness:.42,metalness:.39,emissiveIntensity:0})}
  if(minion){
    inlay(m.head,k.metal,put=>{
      if(id===0)leaf(put,0,.22,.13,.057,0xff5322)
      if(id===1)put(band(.122,.022),p.trim,0,.316,.015)
      if(id===2)for(const s of sides)shard(put,p.trim,s*.118,.288,.01,.056,.245,-s*.33)
    })
    return e
  }
  for(const o of m.head.children)if(o.position.y>.18)o.visible=false
  for(const o of m.elbowL.children)if(o.isGroup && o.children.length)o.visible=false
  m.capePivot.scale.set(1.32,1.15,1.08)
  k.light=new T.g({vertexColors:true,color:p.color,side:2})
  inlay(m.torso,k.metal,put=>{
    for(const s of sides)for(let i=0;i<3;i++){
      const x=s*(.107+i*.065),y=.046-i*.031
      shard(put,i%2?p.steel:p.robe,x,y-.22,.184-i*.034,.107,.338,s*(.14+i*.21))
      shard(put,p.trim,x,y-.22,.22-i*.034,.019,.312,s*(.14+i*.21))
    }
  })
  ;[antlers,anchor,lightning,eclipse][id](k,m,p)
  return e
}

export function stepPredator(e,dt){
  if(!e.eco || e.state==='dead')return
  const {id,role,rig:k,phase:p}=e.eco, m=e.model
  const t=k.time+=dt
  if(role==='minion'){
    if(e.eco.flee)m.torso.rotation.x+=.25
    return
  }
  const lane=e.teleGroup && e.move.lanes[e.nextLane]
  const left=lane?untilHit(e,lane):Infinity
  const charge=smooth(1-left/.85)
  k.light.color.setHex(left<=GOLD_WINDOW?0xffe687:SPECIES[id].color)
  const carry=e.state==='windup'?1-smooth(e.age/.46):
    e.state==='strike'?smooth((e.age-e.move.duration+.23)/.23):1
  m.sword.rotation.z=-.51*carry
  m.sword.rotation.x+=.33*carry
  m.armR.rotation.z-=.22*carry
  if(id===0){
    k.charm.rotation.z=.36*Math.sin(t*3.7+e.walkAmt*1.1)+.46*charge
    m.head.rotation.x+=.39*charge
  }else if(id===1){
    k.wheel.rotation.z+=dt*(.34+charge*6)
    m.armL.rotation.z+=.26+.33*charge
  }else if(id===2){
    k.coil.position.y=.515+.045*Math.sin(t*2.3)+.105*charge
    k.coil.rotation.z=.095*Math.sin(t*1.46)
    m.armL.rotation.z+=.36+.96*charge
  }else{
    k.crown.rotation.z+=dt*(.103+.196*p+.374*charge)
    k.dial.position.y=1.58+.046*Math.sin(t*1.89)
    k.dial.scale.setScalar(1+p*.081+charge*.095)
    k.minute.rotation.z-=dt*(.84+1.4*p+2.3*charge)
    const gap=lane && e.move.gaps?.[Math.round(lane.time/.92)]
    k.hand.rotation.z=gap!=null?approachAngle(k.hand.rotation.z,-gap,dt*8):k.hand.rotation.z+dt*.4
    m.armL.rotation.z+=.37+charge*.62
    m.elbowL.rotation.x-=.37*charge
  }
  // The base echo pose assumes a diagonal cross. Face along this move's
  // actual sweeping arc, then settle back on the original bearing.
  if(e.state==='strike' && e.move.echo){
    const ease=smooth((e.move.duration-e.age)/.26)
    m.body.rotation.y=e.move.gaps ? -.62*Math.sin(e.age*PI/.92)*ease :
      (id===1?-.58:.62)*smooth((e.age-.11)/.47)*ease
  }
}

// Dither only fragments that cross the line from the lens to the player's
// silhouette. The opponent's outline, weapon, full shadow and hitbox remain.
export function keepHeroVisible(e,focus){
  const materials=new Set()
  e.model.group.traverse(o=>{if(o.isMesh&&o.material&&!o.material.transparent)materials.add(o.material)})
  for(const mat of materials){
    const key=mat.customProgramCacheKey(),before=mat.onBeforeCompile
    mat.customProgramCacheKey=()=>key+'-front-row'
    mat.onBeforeCompile=(shader,renderer)=>{
      before.call(mat,shader,renderer)
      shader.uniforms.fieldFocus=focus
      shader.vertexShader='varying vec3 fieldPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        fieldPoint = mvPosition.xyz;
      `)
      shader.fragmentShader='uniform vec3 fieldFocus; varying vec3 fieldPoint;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        float front=fieldPoint.z-fieldFocus.z;
        if(front>.12){
          vec2 rel=(fieldPoint.xy*(fieldFocus.z/min(-.01,fieldPoint.z))-fieldFocus.xy)/vec2(.67,1.18);
          float fade=(1.-smoothstep(.235,1.06,dot(rel,rel)))*smoothstep(.12,.69,front);
          float dotMask=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
          if(dotMask<fade*.88)discard;
        }
      `)
    }
  }
}
