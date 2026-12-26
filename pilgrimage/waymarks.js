import * as T from '../l-BkoRo2O1y41P.js'
import {joint,inlay} from './lords.js'
import {ground,camps,sites} from './land44-ground.js'
import {SPECIES} from './predators.js'
import {eligible,inscription} from './frontier.js'
import {gap} from './omens.js'

const radiance=[0xff7942,0x64ffe4,0xbda7ff]
const names=['枫铃残碑','潮痕残碑','鸣雷残碑','枫社遗匣','船工秘匣','雷庭封匣','无声刻盘']
const tales=[
  '逐鹿的孩子把铜铃系在枝头。鹿将还守着那声铃，等一个不会回来的人。',
  '沉船上有三百只停摆的怀表。船长独自拖着锚，想把那一刻从水底捞回来。',
  '掌钟人将最后一声雷锁进塔里，想让王忘记天明。北坡的石门从此无声。'
]
const cacheHints=['沿听枫台旁的石路往林深处走。','沿泊潮亭外的河岸寻旧船道。','雷塔另一侧的山路通往高处。']
export const regions=['赤枫旧社','沉船滩','引雷塔','蚀月台']
const pin=(type,i,x,z,name,color,desc)=>({type,i,key:type+i,x,z,name,color,desc})
export const markers=[
  ...camps.map(({x,z,name},i)=>pin('camp',i,x,z,name,0xffdf86,
    ['完美闪避令战技冷却缩短 2 秒。','弹反获得至少 20 点护盾。','击破韧性回复 8 点生命。'][i])),
  ...sites.slice(0,7).map(([x,z],j)=>pin(j<3?'clue':j<6?'cache':'gate',j%3,x,z,names[j],
    j<3?radiance[j]:0xffdc83,j<3?tales[j]:j<6?cacheHints[j-3]:'三枚守印压住了刻盘。读过三块残碑，按初、次、终的顺序叩响它。')),
  ...SPECIES.map(({x,z,name,color,desc},i)=>pin(i===3?'boss':'elite',i,x,z,name,color,desc))
]
export const findPin=key=>markers.find(p=>p.key===key)
export const lostPin=w=>w.drop&&pin('recover',0,w.drop.x,w.drop.z,'遗落余烬',0x82fff2,'上一次倒下留下的 '+w.drop.amount+' 余烬。再次倒下将被覆盖。')
export function cleared(w,p){
  return p.type==='camp'?w.camps.includes(p.i):p.type==='clue'?w.clues.includes(p.i):
    p.type==='cache'?w.caches.includes(p.i):p.type==='elite'?w.slain.includes(p.i):
    p.type==='gate'?w.gate:p.type==='boss'?w.won:false
}
export function known(w,p){
  return p.type==='cache'?w.seen.includes(p.i)||cleared(w,p):
    p.type==='gate'?w.clues.length>=2||w.slain.length===3:p.type==='boss'?w.gate:true
}
export function pinText(w,p){
  const done=cleared(w,p)
  if(p.type==='clue')return done?inscription(w,p.i)+'　'+p.desc:'刻着守印次序的残碑。近身按 E 拓印，获得锻砂。'
  if(p.type==='camp')return (done?'已点亮。':'点亮后可传送。')+p.desc+' 在此休息可补药并寄存余烬。'
  if(p.type==='elite'||p.type==='boss')return p.desc+SPECIES[p.i].tip
  if(p.type==='gate'&&w.gate)return w.won?'触碰刻盘可再战烬冕。':'封印已解。沿坡道往北，直到日蚀之下。'
  return p.desc
}
export function destination(g){
  const w=g.wild,dead=lostPin(w)
  if(g.hunt)return findPin('elite'+g.hunt.id)
  if(g.track==='recover0'&&dead)return dead
  const selected=findPin(g.track)
  if(selected&&known(w,selected)&&(selected.type==='camp'||selected.type==='elite'||!cleared(w,selected)||selected.type==='gate'&&w.won))return selected
  if(g.rematch)return findPin('boss3')
  if(dead)return dead
  if(w.won)return findPin('camp'+w.rest)
  if(w.gate)return findPin('boss3')
  if(eligible(w))return findPin('gate0')
  const list=markers.filter(p=>['elite','clue'].includes(p.type)&&!cleared(w,p))
  return list.sort((a,b)=>gap(g.hero,a)-gap(g.hero,b))[0]
}
export function landmarks(scene){
  const brass=0xb57632,wood=0x462432,stone=0x313345
  const mat=new T.M({vertexColors:true,roughness:.56,metalness:.32,emissiveIntensity:0})
  const glow=new T.g({vertexColors:true,side:2})
  const mounts=[]
  for(const p of markers.filter(p=>['clue','cache','gate','elite'].includes(p.type)).concat(pin('recover',0,0,0,'',0x7ffff4,''))){
    const base=joint(scene,p.x,ground(p.x,p.z),p.z)
    base.rotation.y=p.i*.46
    const hunt=p.type==='elite',gate=p.type==='gate',loot=p.type==='cache',death=p.type==='recover'
    const lid=joint(base,0,.63,.36)
    if(!death)inlay(base,mat,put=>{
      put(new T.k(.72,.91,.21,8),stone,0,.09)
      if(hunt){
        for(const sign of [-1,1]){
          const a=sign*.42
          put(new T.t(.13,1.92,.075),0xbababd,.18*sign,1.04,0,a)
          put(new T.t(.68,.094,.13),brass,-.185*sign,1.78,0,a)
          put(new T.t(.1,.51,.1),wood,-.295*sign,2.05,0,a)
        }
      }else if(loot){
        put(new T.t(1.25,.48,.78),wood,0,.42)
        for(const x of [-.48,.48])put(new T.t(.068,.52,.82),brass,x,.43)
        put(new T.t(.22,.25,.86),brass,0,.53)
      }else if(gate){
        put(new T.k(1.38,1.55,.28,16),stone,0,.18)
        put(new T.k(.65,.77,.76,8),brass,0,.67)
        put(new T.k(.94,.81,.13,32),wood,0,1.08)
        for(let i=0;i<12;i++)put(new T.k(.035,.067,i%3?.19:.53,4),brass,Math.sin(i*.524)*.86,1.18,Math.cos(i*.524)*.86)
      }else{
        put(new T.t(.91,1.97,.4),stone,0,1.15)
        put(new T.k(.41,.76,.25,4,1,false,.785),brass,0,2.18)
        for(const x of [-.4,.4])put(new T.t(.08,1.89,.49),brass,x,1.16)
        put(new T.k(.61,.76,.33,4,1,false,.785),wood,0,.36)
      }
    })
    if(loot)inlay(lid,mat,put=>{
      put(new T.t(1.31,.23,.84),wood,0,.13,-.36)
      for(const x of [-.48,.48])put(new T.t(.078,.26,.89),brass,x,.13,-.36)
    })
    const light=joint(base),h=death?.97:loot?1.52:gate?2.28:2.92
    const jewel=joint(light,0,h)
    inlay(jewel,glow,put=>{
      put(new T.a8(.154),p.color,0,0,0,0,0,.8,2,.8)
      put(new T.aa(.38,.016,5,32),p.color)
      put(new T.aa(.53,.009,4,32),0xffdb86,0,0,0,0,1.02)
      for(let k=0;k<4;k++)put(new T.a8(.052),0xfff9ce,.38*Math.sin(k*1.57),.38*Math.cos(k*1.57))
    })
    inlay(light,glow,put=>{
      if(p.type==='clue')for(const k of [-1,1]){
        for(let i=0;i<4;i++)put(new T.t(.045,.2,.03),p.color,0,.83+i*.32,.21*k,i%2?.5:-.5)
      }
      if(gate)for(let k=0;k<3;k++)put(new T.a8(.17),radiance[k],Math.sin(k*2.094)*.65,1.26,Math.cos(k*2.094)*.65)
      put(new T.aa(1.02,.017,4,42),p.color,0,.23,0,0,Math.PI/2)
    })
    mounts.push({p,base,lid,jewel,h,light})
  }
  return (w,t,dt,active)=>{
    for(const {p,base,lid,jewel,h,light} of mounts){
      if(p.type==='recover'){
        base.visible=!!w.drop
        if(!w.drop)continue
        const {x,z}=w.drop
        base.position.set(x,ground(x,z),z)
      }
      const done=cleared(w,p)
      if(p.type==='elite')base.visible=done&&active!==p.i
      light.visible=!done||p.type==='gate'||p.type==='elite'
      if(p.type==='cache')lid.rotation.x+=((done?1.92:0)-lid.rotation.x)*(1-Math.exp(-dt*6))
      jewel.rotation.y=t*1.7+p.i
      jewel.position.y=h+.13*Math.sin(t*2+p.i)
    }
  }
}
