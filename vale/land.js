// Same coordinates for the simulation, the 3D ground, and both maps. The spur
// overlaps the western lip of Wangyue Ford. The low centre is a ford on foot.
const {abs,sin,cos,hypot,min,max}=Math
export const clamp=x=>max(0,min(x,1))
export function smooth(a,b,x){
  const t=clamp((x-a)/(b-a))
  return t*t*(3-2*t)
}
export const fields=[[-157,-111,76],[-115,-59,31]]
export const bridge=[-100,-5,-56.5,-50.5]
// Append the new checkpoint so the old ten lamp IDs never change.
export const votive={name:'归灯祠',x:-148,z:-115,id:10}
export const lamps=[['听风驿',-123,-57],['雁回坡',-177,-139],['白芒渡',-111,-109],[votive.name,votive.x,votive.z]]
export const sites=[
  {id:'reed',name:'芦雪铃',x:-107,z:-132,color:'#98f4f1',line:'「渡船走后，我在芦苇间挂了铃。风一吹，就像有人靠岸。」'},
  {id:'maple',name:'丹枫铃',x:-202,z:-97,color:'#ff9865',line:'「那天山风向北。枫叶越过关口，比归人先到家。」'},
  {id:'spire',name:'天风古钟',x:-157,z:-169,color:'#ffdf82',line:'十二载未曾吹过的风穿过月轮，万千纸鸢飞向龙城。获得 360 月尘。',reward:360},
  {id:'kite',name:'断线纸鸢',x:-175,z:-58,color:'#ffeccc',line:'背面只写着一行小字。「娘，我在山的另一边。」带去镜草泽的归灯祠。药瓶已补满。',verb:'拾取',reward:120}
]
export const patrols=[
  ['shade',-126,-79],['shade',-132,-83],['knight',-158,-84],
  ['shade',-181,-86],['knight',-201,-94,'maple'],
  ['shade',-103,-96],['shade',-114,-120],['knight',-106,-130,'reed'],
  ['shade',-132,-144],['knight',-145,-150],['shade',-190,-126],
  ['knight',-157,-166,'spire']
]
export const keepers={
  maple:{name:'巡山使 · 枫狩',hp:335,poise:96,attacks:[
    ['slash',3.4,3.7,.82,.46,21,.7],['slash',3.5,4,.62,.59,19,.68],['thrust',5.3,1.32,1,1.17,29,2.6]]},
  reed:{name:'渡水使 · 芦隐',hp:316,poise:82,attacks:[
    ['thrust',5.7,1.32,.94,.48,24,2.7],['ring',3.65,Math.PI*2,1.14,1.23,31,0],['thrust',5,1.15,.76,1,23,2.28]]},
  spire:{name:'断鸢侯 · 长风',hp:864,poise:142,attacks:[
    ['thrust',5.8,1.3,.91,.41,23,2.7],['slash',3.4,3.7,.67,.62,24,.72],['ring',4.64,Math.PI*2,1.21,1.11,36,0],
    ['slash',3.65,3.74,.81,.36,23,.67],['thrust',5.3,1.18,.74,1.34,27,2.45]]}
}
export const routes=[
  [[-92,-53.5],[-120,-54],[-121,-69],[-133,-84],[-158,-84],[-181,-86],[-202,-97],[-191,-125],[-177,-139],[-171,-149],[-157,-155],[-157,-158],[-157,-169]],
  [[-121,-69],[-104,-94],[-110,-109],[-107,-132],[-131,-143],[-143,-149],[-157,-155],[-157,-158]],
  [[-158,-84],[-168,-67],[-175,-58]],
  [[-133,-84],[-151,-109],[-177,-139]]
]
export function trailDistance(x,z){
  let d=1e6
  for(const path of routes)for(let i=1;i<path.length;i++){
    const [ax,az]=path[i-1],[bx,bz]=path[i],u=bx-ax,v=bz-az
    const t=clamp(((x-ax)*u+(z-az)*v)/(u*u+v*v))
    d=min(d,(x-ax-u*t)**2+(z-az-v*t)**2)
  }
  return Math.sqrt(d)
}
export const edge=(x,z)=>min(hypot(x+157,z+111)-76,hypot(x+115,z+59)-31)
export const lake=(x,z)=>hypot((x+150)/24,(z+112)/16)+.065*sin(.37*x+.31*z)+.04*cos(.46*z)
export const inVale=({x,z})=>x < -79 || x < -8 && abs(z+53.5)<3.2
export const deck=x=>6.5*smooth(-10,-87,x)
export function elevation(x,z){
  if(x>-82)return deck(x)
  const d=lake(x,z)
  let h=6.5+smooth(-119,-169,z)*12+smooth(-166,-204,x)*7
    +1.65*sin(.105*x+.071*z)+1.17*cos(.139*z-.052*x)+.38*cos(.26*x+.18*z)
  h=6.5+(h-6.5)*smooth(-88,-122,x)
  h=5.82+(h-5.82)*smooth(.84,1.88,d)
  for(const {x:cx,z:cz,id} of sites){
    const y={spire:19,reed:8,maple:13,kite:6.8}[id]
    h=y+(h-y)*smooth(8,22,hypot(x-cx,z-cz))
  }
  return h
}
export function area(p){
  if(p.x>-84)return ['西风长桥','越过长风，便是城外']
  if(p.z<-154)return ['悬月关','月轮缺处，归雁穿云']
  if(p.z>-74)return p.x<-149?['纸鸢丘','线断了，风还记得']:['听风驿','一条旧路，两声风铃']
  if(hypot(p.x-votive.x,p.z-votive.z)<8)return [votive.name,'旧纸作灯，替远行人报平安']
  if(lake(p.x,p.z)<1.18)return ['镜草泽','涉水而过，天光在足下']
  if(p.x>-126)return ['白芒渡','芦花如雪，潮落无舟']
  if(p.x<-181&&p.z>-127)return ['丹枫林','山火已息，红叶照路']
  return p.z<-128?['雁回坡','风起北关，雁过长天']:['风鸣原','循两道山路，寻风中的铃声']
}
export function destination(p,realm){
  if(p.x>-86)return {x:-102,z:-54,name:'听风驿'}
  if(realm.followKite)return realm.kite?votive:sites[3]
  if(realm.spire)return null
  if(realm.maple&&realm.reed)return sites[2]
  const [east,west]=sites
  return realm.reed?west:realm.maple?east:
    hypot(p.x-east.x,p.z-east.z)<hypot(p.x-west.x,p.z-west.z)?east:west
}
export function objective(p,realm){
  if(p.x>-86)return '沿西风长桥，前往风鸣原'
  if(realm.followKite)return realm.kite?'归灯 · 到镜草泽寄放纸鸢':'归灯 · 到南坡拾取断线纸鸢'
  if(realm.spire)return realm.kite?'天风已归 · 循灯返回王城':'天风已归 · 南坡尚有纸鸢'
  if(realm.maple&&realm.reed)return '北上悬月关，敲响天风古钟'
  if(!realm.maple&&!realm.reed)return '西林、东渡 · 敲响双铃　0 / 2'
  return (realm.maple?'东行白芒渡':'西行丹枫林')+' · 敲响余铃　1 / 2'
}
// One-off trial. The app uses its existing write-disabled preview mode.
export function offeringPreview(base){
  const save=departure(base)
  save.realm.kite=save.realm.followKite=true
  return save
}
export function landAtFord(hero,view,flat){
  const x=flat?votive.x:-140,z=-99
  const yaw=Math.atan2(votive.x-x,z-votive.z)
  Object.assign(hero,{x,z,yaw:Math.PI-yaw})
  view.center?.()
  if(!flat)view.orbit(yaw/.005,0)
}
export function departure(save){
  return {...save,vale:true,lit:[true,true,true,true,true,false,false,true],
    checkpoint:7,realm:{active:true,seenVista:true}}
}

// Trees and ruined supports are generated once, also on clients using the
// painted renderer. Keep the open trail, checkpoint spawns and arenas clear.
export function rng(seed){
  return ()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
}
export const gates=[[-121,-68,3.75],[-157,-156,6.5],[-201,-104,4.5],[-107,-139,4.5]]
export const aqueduct=Array.from({length:9},(_,i)=>[-206+14*i,-149])
export const towers=[[-219,-105,2.15],[-92,-134,2.05],[-188,-188,3.5],[-124,-190,2.58],[-233,-144,2.4],[-94,-163,2.51],[-220,-55,1.67]]
export const trees=[]
// The portal faces the road from Tingfeng. Pillar colliders and meshes are
// placed in the same frame, with an open centre over the diagonal path.
export const bearing=.38
export function shrinePoint(u,w){
  return [votive.x+u*cos(bearing)+(w-5.8)*sin(bearing),votive.z-u*sin(bearing)+(w-5.8)*cos(bearing)]
}
export const pillars=[[-5.65,0,1.17],[5.65,0,1.17],[-10.8,5.8,.93],[10.8,5.8,.93],[-6.95,-7,.88],[6.95,-7,.88]]
const walls=[]
for(const [x,z,r] of gates)for(const side of [-1,1])walls.push([x+r*side,z,.95])
for(const [x,z] of aqueduct)walls.push([x,z,1.5])
{
  const rand=rng(9217)
  for(let i=0;i<360;i++){
    let x=-234+rand()*151,z=-184+rand()*152
    const d=edge(x,z)
    if(d>-3||trailDistance(x,z)<4||lake(x,z)<1.12||
      sites.some(s=>hypot(x-s.x,z-s.z)<11)||
      lamps.some(([,a,b])=>hypot(x-a,z-b)<5)||
      walls.some(([a,b])=>hypot(x-a,z-b)<5.3))continue
    const scale=.55+rand()*.67
    const red=x<-180||rand()<.24
    if(abs(x+157)<4&&z<-143&&z>-158)continue
    // Frame the pair of guardians without hiding the arch from the shrine.
    if(z<-59&&z>-64&&abs(x+121)<9)x+=x<-121?-4.15:4.15
    if(z>-101&&z<-90&&abs(x+121)<2.2)continue
    if(z<-173&&abs(x+157)<6)continue
    trees.push({x,z,scale,red})
    walls.push([x,z,.34*scale])
  }
}
export function pushOut(p,r){
  for(const [x,z,size] of walls){
    const dx=p.x-x,dz=p.z-z
    if(abs(dx)>size+r||abs(dz)>size+r)continue
    const d=hypot(dx,dz)
    if(d<size+r){
      p.x=x+(d?dx/d:1)*(size+r)
      p.z=z+(d?dz/d:0)*(size+r)
    }
  }
}
for(const [u,w,r] of pillars)walls.push([...shrinePoint(u,w),r])
for(const [x,z,s] of towers)walls.push([x,z,s*2.46])
for(const [x,z,r] of gates)for(const side of [-1,1]){
  const w=x===-157?3.18:2.4
  const b=x+side*(r+3.4)
  for(const d of [-.85,.85])walls.push([b+d,z,w-.47])
  for(const d of [-.62,.62])walls.push([x+side*r,z+d,.99])
  walls.push([x+side*(r-.7),z+1.62,.34])
}
