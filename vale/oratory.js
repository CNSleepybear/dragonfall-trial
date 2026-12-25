import {G as Group,B as Geometry,o as Float,c as Mesh,M as Metal,g as Light,C as Color,D as Both} from '../l-BkoRo2O1y41P.js'
import {lanterns} from './lanterns.js'
import {bearing,shrinePoint,pillars,rng,votive,smooth} from './land.js'

const {PI,sin,cos}=Math,turn=PI*2
const bronze=0xe6b166,stone=0xbbc4c3,dark=0x56535a

// The western aisle straddles the diagonal crossing. Its arch springs well
// above a rider's head. Both broken apses stand outside the path.
function chapel(place){
  const rand=rng(331)
  function set(key,u,h,w,sx,sy,sz,tint=stone,angle=0,roll=0,reach=96){
    const [x,z]=shrinePoint(u,w)
    place(key,x,6+h,z,sx,sy,sz,tint,bearing+angle,roll,reach)
  }
  const heights=[9.38,9.38,6.55,3.64,10.2,10.2]
  for(const [i,[u,w,r]] of pillars.entries()){
    const s=Math.sign(u),h=heights[i]
    const front=i<2
    set('ashlar',u,.07,w,2*r,1.22,2*r,dark)
    set('Capital',u,.61,w,r*.75,.79,r*.75)
    set('Shaft',u,.52,w,r*.58,(h-.51)/8.25,r*.58)
    set('Capital',u,h,w,r*.74,.8,r*.74)
    for(const level of [.41,.9,1.22,h-.61,h+.16]){
      set('ashlar',u,level,w,2.12*r,.112,2.12*r,level===.9?bronze:dark)
      set('ashlar',u,level+.075,w,2.08*r,.047,2.08*r,bronze)
    }
    for(const side of [-1,1]){
      set('Shaft',u+side*.56*r,.78,w+.61*r,.22,(h-.79)/8.23,.22)
      set('Capital',u+side*.56*r,h-.14,w+.61*r,.25,.43,.25,bronze)
    }
    if(front){
      set('Reliquary niche',u,1.06,w+.79,1.04,1.53,.77)
      set('Lancet',u,4.21,w+.84,.72,.91,.8)
      set('Shaft',u,h,w,.61,.42,.61)
      set('Capital',u,h+3.42,w,.68,.88,.68)
      set('Crocket',u,h+3.62,w,1.42,s>0?1.77:1.29,1.42)
      for(const k of [-1,1])set('Crocket',u+k,h,w+.77,.51,.77,.51)
    }else if(i!==3)set('Crocket',u,h+.1,w,.9,.91,.9)
    for(let j=0;j<6;j++){
      set('Ivy',u+rand()*1.82-.91,h+.21,w+r,1,.23+rand()*1.1,1,0x6d8973,0,0,56)
      if(front)set('Ivy',u+rand()*1.35-.65,4.46,w+1.01,.71,.32+rand()*.61,1,0x688478,0,0,56)
    }
    if(!front){
      for(let j=0;j<8;j++){
        const a=turn*j/8
        set('Schist',u+sin(a)*1.1,-.15,w+cos(a)*1.1,.41+rand()*.7,.34+rand()*.51,.81,stone,a,.32*rand(),53)
      }
    }
  }
  set('VaultRib',0,9.12,0,5.67,3.78,6.7)
  set('VaultRib',0,8.96,.85,5.52,3.78,1.49,bronze)
  set('Ruined vault',0,9.26,-.65,.99,.86,.44)
  set('Crocket',0,16.13,.27,1.07,1.13,1.07,bronze)
  set('VaultRib',0,10.18,-7,6.96,5.41,4.5)
  // Collapsed galleries, one surviving tracery window on the far side.
  for(const s of [-1,1]){
    const a=-s*Math.atan2(5.8,5.15)
    if(s<0)set('VaultRib',s*8.225,6.56,2.9,3.88,3.12,3.3,stone,a)
    const b=s*Math.atan2(7,1.3)
    set('VaultRib',s*6.3,9.32,-3.5,3.58,2.39,3.71,stone,b)
    // Votive chains hung between the columns and the crown.
    for(let j=0;j<=38;j++){
      const t=j/38
      const y=15.56-6.1*t-2.82*sin(PI*t)
      set('link',s*5.59*t,y,.93,.166,.076,.068,bronze,j%2?1.18:0,Math.atan((-6.1-2.82*PI*cos(PI*t))/5.59)*s,57)
      if(j%8===4){
        const length=.72+rand()*1.5
        set('post',s*5.59*t,y-length*.5,.93,.011,length,.011,bronze)
        set('Requiem',s*5.59*t,y-length,.93,.116,.137,.116,bronze,0,s*.1,52)
      }
    }
  }
}

// A pair of draw calls for raised bronze and inlaid metal. All curves are
// sampled directly in the plane of the moon, including the bevelled horns.
function inlay(root,name,lit){
  const pos=[],rgb=[],tri=[],tint=new Color()
  function v(x,y,z,color,k=1){
    pos.push(x,y,z)
    tint.set(color).multiplyScalar(k)
    rgb.push(tint.r,tint.g,tint.b)
    return pos.length/3-1
  }
  const join=(a,b,c,d)=>tri.push(a,b,c,c,b,d)
  function band(fn,n,thickness,color,k=1){
    let last
    for(let i=0;i<=n;i++){
      const t=i/n,[x,y,z]=fn(t)
      const [a,b]=fn(i===n?1:t+.0001),[u,w]=fn(i===0?0:t-.0001)
      const l=thickness/Math.max(.00001,Math.hypot(a-u,b-w))
      const dx=(b-w)*l,dy=(u-a)*l
      const j=v(x+dx,y+dy,z,color,k)
      v(x-dx,y-dy,z,color,k)
      if(i)join(last,last+1,j,j+1)
      last=j
    }
  }
  function circle(x,y,z,r,thickness,color,k=1,n=96){
    band(t=>[x+r*cos(t*turn),y+r*sin(t*turn),z],n,thickness,color,k)
  }
  function gem(x,y,z,a,s,h,color,k=1){
    const j=v(x,y,z+h*.16,color,k*1.7)
    for(const [u,w] of [[0,h],[-s,0],[0,-h],[s,0]])v(x+u*cos(a)-w*sin(a),y+u*sin(a)+w*cos(a),z,color,k)
    for(let i=0;i<4;i++)tri.push(j,j+i+1,j+(i+1)%4+1)
  }
  function finish(){
    const geo=new Geometry()
    geo.setAttribute('position',new Float(pos,3))
    geo.setAttribute('color',new Float(rgb,3))
    geo.setIndex(tri)
    if(!lit)geo.computeVertexNormals()
    const mat=lit?new Light({vertexColors:true,side:Both}):new Metal({vertexColors:true,side:Both,metalness:.52,roughness:.37})
    const mesh=new Mesh(geo,mat)
    mesh.name=name
    mesh.receiveShadow=!lit
    root.add(mesh)
    return mesh
  }
  return {v,join,band,circle,gem,finish}
}

function moonDial(root){
  const disk=new Group()
  root.add(disk)
  disk.position.set(0,6.51,.31)
  const metal=inlay(disk,'归灯祠 · 铜月',false),gold=inlay(disk,'归灯祠 · 金错',true)
  const jade=0x85ebee,lit=0xffc165
  // Offset circular sections meet at the tips of the crescent.
  function face(t,u,z){
    const a=(t-.5)*4.37
    const outer=4.08,depth=1.36
    const dy=depth*(cos(a)-cos(2.185))/(1-cos(2.185))
    return [(outer-u*dy*.49)*sin(a),-outer*cos(a)+u*dy,z]
  }
  const profile=[[0,-.25],[0,.21],[.047,.32],[.127,.34],[.165,.22],[.837,.22],[.88,.34],[.963,.34],[1,.21],[1,-.22],[.88,-.31],[.12,-.31],[0,-.25]]
  for(let i=0;i<=132;i++){
    const t=i/132
    for(const [j,[u,z]] of profile.entries()){
      const k=metal.v(...face(t,u,z*(.08+.92*sin(PI*t)**.47)),j===4||j===5?0x384753:j<2||j>8?0x87623f:0xffce82)
      if(i&&j)metal.join(k-profile.length-1,k-profile.length,k-1,k)
    }
  }
  for(const u of [.072,.91])gold.band(t=>face(t,u,.35),128,.022,lit,2.13)
  for(const side of [-1,1])for(let j=0;j<2;j++){
    gold.band(t=>face(t,.5+side*(j?.215:.29)*cos(t*PI*26),.246),436,.012,lit,j?.82:1.56)
  }
  for(let i=1;i<26;i++){
    const t=i/26,[x,y,z]=face(t,.5,.263),s=sin(PI*t)
    gold.gem(x,y,z,(t-.5)*4.37,.078*s,.184*s,jade,2.97)
  }
  for(const r of [4.21,4.43,4.6])metal.circle(0,0,0,r,r===4.43?.105:.042,bronze)
  gold.circle(0,0,.118,4.43,.013,lit,2.65)
  for(let i=0;i<96;i++){
    const a=turn*i/96
    const x=-sin(a),y=cos(a)
    const major=i%8===0
    metal.gem(4.53*x,4.53*y,.03,a,major?.21:.054,major?.69:.22,bronze)
    gold.gem(4.52*x,4.52*y,.19,a,major?.087:.019,major?.34:.087,major?jade:lit,1.88)
  }
  metal.finish()
  const glow=gold.finish()
  const iris=new Group()
  disk.add(iris)
  const eye=inlay(iris,'归灯祠 · 星芒',true)
  for(let i=0;i<8;i++)eye.gem(0,.34,.4,PI*i/8,i===0?.165:.083,i===0?2.56:i===4?1.51:i%2?.47:.93,i%2?lit:jade,3.88)
  eye.circle(0,.34,.35,1.17,.012,jade,1.91)
  eye.circle(0,.34,.35,1.26,.018,lit,1.17)
  for(let i=0;i<32;i++){
    const a=i*turn/32
    eye.gem(sin(a)*1.4,.34+cos(a)*1.4,.33,-a,.044,i%4?.078:.21,lit,2.2)
  }
  eye.finish()
  return (time,merit)=>{
    disk.position.y=6.51+.082*sin(time*.57)+.35*merit
    disk.rotation.z=.16+.037*sin(time*.31)+merit*turn
    glow.material.color.setScalar(.91+.16*sin(time*1.5)+.83*merit)
    iris.position.y=.12*sin(time*.91)
    iris.rotation.y=.29*sin(time*.59)+.61*sin(merit*turn)
  }
}

export function oratory(scene,place,rich,clock){
  chapel(place)
  const root=new Group()
  const [x,z]=shrinePoint(0,0)
  root.position.set(x,6,z)
  root.rotation.y=bearing
  scene.add(root)
  const turnMoon=moonDial(root)
  const pond=new Group()
  scene.add(pond)
  const release=lanterns(pond,rich)
  return (game,p)=>{
    const lit=game.lamps[votive.id]?.lit
    const t=clock.value
    const age=lit?game.time-(game.homecoming?.start??-60):-1
    pond.visible=Math.hypot(p.x+150,p.z+112)<(rich?52:40)
    if(pond.visible)release(t,age,lit)
    root.visible=Math.hypot(p.x-x,p.z-z)<(rich?92:65)
    if(!root.visible)return
    turnMoon(t,smooth(.32,5.82,age))
  }
}

// Move the view only for the live offering. The animation keeps running
// after camera input, and loading a lit checkpoint never replays the shot.
export function homecoming(){
  let shot=null,cut=null
  return {
    cancel(){if(shot&&cut===null)cut=shot.time},
    frame(game,p,photo){
      const scene=game.homecoming
      if(!scene||!game.lamps[votive.id]?.lit)return null
      const t=game.time-scene.start
      if(t<0||t>8.1)return null
      if(shot?.scene!==scene){shot={scene,time:0};cut=null}
      shot.time=t
      let distance=0
      for(const a of game.players){
        const origin=scene.party[a.id]
        distance=Math.max(distance,Math.hypot(a.x-origin.x,a.z-origin.z))
      }
      if(photo||distance>5||game.status!=='playing'){cut=-1;return null}
      if(cut===null&&(distance>.18||game.players.some(a=>a.state!=='idle')||game.enemies.some(e=>e.hp&&e.aggro&&Math.hypot(e.x-p.x,e.z-p.z)<14)))cut=t
      const mix=smooth(.09,1.74,t)*(1-smooth(6.24,8.1,t))*(cut===null?1:1-smooth(cut,cut+.42,t))
      if(!mix)return null
      const k=smooth(0,7.4,t),d=16.6+k*4.7,u=-3.5+4.6*k
      const [x,z]=shrinePoint(u,d)
      return {x,y:7.54+k*1.24,z,yaw:-bearing-Math.atan2(u,d),pitch:.149+.017*k,fov:54,mix}
    }
  }
}
