// 烬潮原 · 同一个物品可列入多位同行者的方案，分解前必须全部卸下。
// Save only IDs, rolled affixes and chosen nodes. No DOM, model or clock dependency.
export const BAG_LIMIT = 36
export const NODE_LIMIT = 5
export const SLOTS = ['刃饰', '护符', '指环']
export const TIERS = ['青铜','秘银','辉金']
export const FAMILIES = [
  {name:'焚枫',ink:'#f5a582',bonus:{heavy:.09,breakHeal:3},hint:'赤麓'},
  {name:'归潮',ink:'#86d8e6',bonus:{counter:.14,dodgeCd:.7},hint:'沉钩'},
  {name:'霆光',ink:'#c6b2ff',bonus:{haste:.1,light:.08},hint:'玄枢'}
]
// Key, caption, maximum, mode. Percentages use decimal fractions in combat.
export const PROPERTIES = [
  ['hp','生命上限',50,''],['sta','耐力上限',44,''],['atk','伤害',.25,'%'],
  ['light','轻击伤害',.52,'%'],['heavy','重击伤害',.54,'%'],['poise','破韧',.56,'%'],
  ['counter','突刺与断契',.68,'%'],['haste','战技冷却速度',.45,'%'],
  ['guard','承伤减免',.24,'%'],['stagger','对失衡敌人增伤',.6,'%'],['low','低于半血增伤',.62,'%'],
  ['parryHeal','弹反回血',16,''],['dodgeCd','完美闪避减冷却',2.8,'秒'],['breakHeal','破韧回血',15,'']
]
const zero=Object.fromEntries(PROPERTIES.map(([k])=>[k,0]))
const node=(name,stats,desc='')=>({name,stats,desc})
const signature=(name,desc)=>node(name,{awaken:1},desc)
// Each tree reads from the centre out: origin, two parallel choices, their
// advancements, then one finishing art. Slot five allows a cross-branch dip.
export const TREES = [
  [
    node('起针',{sta:9}),
    node('听摆',{dodgeCd:.7}),node('错拍',{light:.09}),
    node('残秒',{counter:.18}),node('急弦',{haste:.13}),
    signature('逆转时隙','完美闪避时，让七米内的敌人陷入两秒时滞。'),
    node('末刻连刺',{light:.21,stagger:.16,hp:-9},'以生命上限换取连续压制。')
  ],[
    node('开晶',{hp:8}),
    node('棱镜',{parryHeal:4}),node('折射',{atk:.05}),
    node('镜壁',{guard:.075}),node('碎星',{poise:.14}),
    signature('紫晶王冠','弹反成功时，将护盾补至至少 32 点。'),
    node('星陨裂隙',{stagger:.27,heavy:.18,sta:-10},'以耐力上限换取破阵爆发。')
  ],[
    node('起棘',{poise:.08}),
    node('刺骨',{heavy:.08}),node('染血',{low:.13}),
    node('裂甲',{poise:.14}),node('夺心',{counter:.17}),
    signature('血蔷薇','击破敌人韧性时，使目标和周围五米内的敌人燃烧 3.4 秒。'),
    node('绯色断头台',{low:.24,stagger:.22,hp:-10},'以生命上限换取残血翻盘的机会。')
  ],[
    node('上弦',{haste:.07}),
    node('啮合',{light:.08}),node('飞轮',{sta:12}),
    node('追风',{dodgeCd:.9}),node('逆齿',{poise:.15}),
    signature('机匣过载','每次发动齿轮风暴，额外射出四枚追击齿轮。'),
    node('裂轮回斩',{light:.15,heavy:.21,hp:-8},'牺牲生命上限，让近战斩击更凌厉。')
  ],[
    node('静心',{hp:10}),
    node('祈灯',{guard:.045}),node('月影',{counter:.1}),
    node('赎身',{breakHeal:5}),node('垂辉',{parryHeal:5}),
    signature('满月之誓','成功饮药后，将护盾补至至少 26 点。'),
    node('审罪圣裁',{counter:.27,poise:.15,sta:-9},'以耐力上限换取反击与断契伤害。')
  ]
].map(nodes=>nodes.map((n,i)=>({...n,cost:[2,4,4,6,6,10,10][i],parent:[-1,0,0,1,2,3,4][i],cap:i>=5})))
export const PATHS = [
  ['时滞','连刺'],['晶盾','碎星'],['灼烧','背水'],['弹幕','斩击'],['庇护','审罪']
]
export const qualityColor=['#d2b996','#a3d9ff','#ffd076']

const cap=(v,min,max)=>Math.max(min,Math.min(max,Number.isFinite(v)?v:0))
const uint=(v,max=9999999)=>Math.floor(cap(v,0,max))
const intIn=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max
const groupId=n=>intIn(n,4)?n:0
const add=(obj,base)=>{for(const k in base)obj[k]=(obj[k]||0)+base[k];return obj}
const affixPools=[
  ['atk','heavy','light','poise','stagger','counter','low'],
  ['hp','guard','sta','parryHeal','breakHeal','poise','low'],
  ['haste','counter','dodgeCd','parryHeal','light','atk','guard','stagger']
]
const affinity=[['poise','heavy','breakHeal'],['counter','parryHeal','dodgeCd'],['haste','light','sta']]
const ranges={haste:[4,9],hp:[6,13],sta:[6,12],atk:[3,6],heavy:[4,10],light:[4,10],guard:[2,6],poise:[5,11],
  counter:[6,14],stagger:[6,14],low:[7,15],parryHeal:[2,5],dodgeCd:[3,8],breakHeal:[2,5]}
const divisor=k=>k==='dodgeCd'?10:PROPERTIES.find(p=>p[0]===k)?.[3]==='%'?100:1
const samples=[
  {id:1,tier:0,family:0,slot:0,bonus:{poise:.05}},
  {id:2,tier:0,family:1,slot:1,bonus:{hp:6}},
  {id:3,tier:0,family:2,slot:2,bonus:{haste:.04}}
]

function validItem(i){
  if(!i||!intIn(i.slot,2)||!intIn(i.family,2)||!intIn(i.tier,2)||!intIn(i.id,1e9)||!i.id)return
  const bonus={}
  for(const k of affixPools[i.slot]){
    if(!Number.isFinite(i.bonus?.[k])||i.bonus[k]<=0)continue
    const scale=divisor(k),[lo,hi]=ranges[k]
    bonus[k]=Math.round(cap(i.bonus[k]*scale,lo,hi))/scale
    if(Object.keys(bonus).length>=i.tier+1)break
  }
  if(Object.keys(bonus).length!==i.tier+1)return
  return {id:i.id,slot:i.slot,family:i.family,tier:i.tier,bonus}
}
function legalNodes(hero,raw){
  const nodes=[]
  for(const [idx,node] of TREES[hero].entries()){
    if(!Array.isArray(raw)||!raw.includes(idx)||nodes.length===NODE_LIMIT)continue
    if(node.parent>=0&&!nodes.includes(node.parent))continue
    if(node.cap&&nodes.some(i=>i>=5))continue
    nodes.push(idx)
  }
  return nodes
}
export function normalizeForge(raw){
  const pool=Array.isArray(raw?.bag)?raw.bag:samples
  const bag=[],map=new Map()
  for(const record of pool){
    const i=validItem(record)
    if(!i||map.has(i.id))continue
    map.set(i.id,i)
    bag.push(i)
    if(bag.length===BAG_LIMIT)break
  }
  const builds=TREES.map((_,hero)=>{
    const b=raw?.builds?.[hero]
    return {nodes:legalNodes(hero,b?.nodes),slots:SLOTS.map((_,k)=>{
      const id=b?.slots?.[k];return map.get(id)?.slot===k?id:0
    })}
  })
  return {dust:raw?.dust==null?4:uint(raw.dust),bag,
    next:Math.max(1,uint(raw?.next,1e9),...bag.map(i=>i.id+1)),builds}
}
export function getSet(f,hero){
  const slots=f.builds[groupId(hero)].slots
  const byFamily=FAMILIES.map((_,j)=>slots.filter(id=>f.bag.some(i=>i.id===id&&i.family===j)).length)
  return byFamily.findIndex(n=>n>=2)
}
export function statsFor(d,hero){
  const f=normalizeForge(d?.forge),h=groupId(hero),b=f.builds[h]
  const s={...zero,awaken:0}
  b.nodes.forEach(n=>add(s,TREES[h][n].stats))
  for(const slot of b.slots){const item=f.bag.find(i=>i.id===slot);if(item)add(s,item.bonus)}
  const family=getSet(f,h)
  if(family>=0)add(s,FAMILIES[family].bonus)
  for(const [k,,max] of PROPERTIES)s[k]=Math.min(max,Math.round(s[k]*1000)/1000)
  return s
}
export function linesFor(stats){
  const out=[]
  for(const [k,label,,unit] of PROPERTIES){
    if(!stats?.[k])continue
    const v=Number((stats[k]*(unit==='%'?100:1)).toFixed(1))
    if(v)out.push({key:k,label,value:v,text:(v>0?'+':'−')+Math.abs(v)+unit})
  }
  return out
}
export const describeStats=s=>[...linesFor(s).map(x=>x.label+x.text),...(s?.awaken?['奥义觉醒']:[])].join(' · ')||'无额外加成'
export const itemName=i=>FAMILIES[i.family].name+' · '+[['棘穗','桨心','流电'],['烬叶','听澜','引雷'],['夕照','月汐','霁光']][i.slot][i.family]
export const wearers=(f,id)=>f.builds.flatMap((b,i)=>b.slots.includes(id)?[i]:[])
export const salvageValue=i=>[2,4,8][i.tier]
const loot={clue:3,elite:6,cache:4,boss:12}
const weights={cache:[52,40,8],elite:[0,76,24],boss:[0,0,100]}
export function rollItem(kind,id,hero,seed,serial=1,contract=null){
  if(!Object.hasOwn(weights,kind))return null
  let state=((seed|0)^Math.imul((id|0)+17,0x9e3779b1)^Math.imul(groupId(hero)+1,0x85ebca6b))>>>0
  // A cache and its local elite share a landmark id and seed, not their slot.
  if(kind==='elite')state^=0x27d4eb2d
  // Decouple adjacent map seeds so successive chests do not share a rarity band.
  state=Math.imul(state^(state>>>16),0x45d9f3b)
  state^=state>>>16
  const random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}
  const pick=values=>values[Math.floor(random()*values.length)]
  const [c,s]=weights[kind],v=random()*100
  const chosen=kind==='elite'&&intIn(contract?.slot,2)
  const tier=chosen&&contract.oath?2:v<c?0:v<c+s?1:2
  const slot=chosen?contract.slot:pick([0,1,2])
  const family=kind==='elite'&&intIn(id,2)?id:pick([0,1,2])
  const pool=affixPools[slot],bonus={}
  for(let i=0;i<=tier;i++){
    const remaining=pool.filter(k=>!(k in bonus))
    const k=pick(remaining.concat(remaining.filter(k=>affinity[family].includes(k))))
    const [low,high]=ranges[k]
    const min=low+Math.floor((high-low)*tier*.25)
    bonus[k]=(min+Math.floor(random()*(high-min+1)))/divisor(k)
  }
  return {id:serial,tier,family,slot,bonus}
}
export function awardForge(d,kind,id,hero,seed,contract=null){
  if(!Object.hasOwn(loot,kind))return ''
  const f=d.forge=normalizeForge(d.forge)
  if(f.next>1e9){
    f.next=1
    while(f.bag.some(i=>i.id===f.next))f.next++
  }
  const item=rollItem(kind,id,hero,seed,f.next,contract)
  const reward=loot[kind]
  f.dust+=reward
  if(!item)return '锻砂 +'+reward
  if(f.bag.length>=BAG_LIMIT){
    f.dust+=salvageValue(item)
    return '行囊已满，'+TIERS[item.tier]+SLOTS[item.slot]+'已熔解 · 锻砂 +'+(reward+salvageValue(item))
  }
  f.bag.push(item);f.next++
  return TIERS[item.tier]+SLOTS[item.slot]+'「'+itemName(item)+'」 · 锻砂 +'+reward
}
export function nodeState(f,hero,id){
  const b=f.builds[hero],n=TREES[hero]?.[id]
  if(!n||!b)return '无此技艺'
  if(b.nodes.includes(id))return '已经习得'
  if(n.cap&&b.nodes.some(x=>x>=5))return '另一奥义已生效，重修后可换'
  if(n.parent>=0&&!b.nodes.includes(n.parent))return '先习得「'+TREES[hero][n.parent].name+'」'
  if(b.nodes.length>=NODE_LIMIT)return '已达五式上限，请先重修'
  if(n.cost>f.dust)return '还差 '+(n.cost-f.dust)+' 锻砂'
  return ''
}
export const refund=(f,hero)=>f.builds[hero].nodes.reduce((s,n)=>s+TREES[hero][n].cost,0)
// Pure command boundaries used by the overlays. The caller persists only ok results.
export function forgeAction(d,hero,action,id){
  const f=normalizeForge(d.forge),b=f.builds[hero]
  const fail=message=>({ok:false,message})
  if(!b||!intIn(hero,4))return fail('出战角色不可用')
  let message=''
  if(action==='learn'){
    if(!intIn(id,6))return fail('无此技艺')
    const stop=nodeState(f,hero,id)
    if(stop)return fail(stop)
    const n=TREES[hero][id]
    f.dust-=n.cost;b.nodes.push(id);b.nodes.sort((a,b)=>a-b)
    message='习得「'+n.name+'」'
  }else if(action==='reset'){
    const back=refund(f,hero)
    if(!back)return fail('尚未习得招式')
    f.dust+=back;b.nodes=[];message='已重修 · 返还 '+back+' 锻砂'
  }else{
    const i=f.bag.find(o=>o.id===id)
    if(!i)return fail('物品已不在行囊')
    if(action==='equip'){
      const on=b.slots[i.slot]===id
      b.slots[i.slot]=on?0:id
      message=(on?'卸下':'装上')+'「'+itemName(i)+'」'
    }else if(action==='salvage'){
      if(wearers(f,id).length)return fail('请先在所有使用它的角色处卸下')
      f.dust+=salvageValue(i);f.bag=f.bag.filter(o=>o.id!==id)
      message='熔解成功 · 锻砂 +'+salvageValue(i)
    }else return fail('无此操作')
  }
  d.forge=f
  return {ok:true,message}
}
