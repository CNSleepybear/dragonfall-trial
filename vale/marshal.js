import {B as Geometry,o as Float,c as Mesh,C as Color,D as Both,M as Surface,V as Vector} from '../l-BkoRo2O1y41P.js'
import {smooth} from './land.js'

const {sin,cos,PI,min,max,abs}=Math
const rigs=new WeakMap()
const gold=0xf9b851,brass=0x94512c,vermilion=0xbd2119,wine=0x5d0818
const ivory=0xffeab2,jade=0x56d7c3

// The extra trim belongs only to the marshal. The underlying knight meshes
// are shared with the two gatekeepers and must never be recoloured in place.
function sheet(parent,name,heat){
  const p=[],rgb=[],glow=[],idx=[],c=new Color()
  const add=(x,y,z,tint,h=.03,k=1)=>{
    p.push(x,y,z);c.set(tint).multiplyScalar(k)
    rgb.push(c.r,c.g,c.b);glow.push(h)
    return glow.length-1
  }
  const quad=(a,b,c,d)=>idx.push(a,b,c,b,d,c)
  function spike(x,y,z,dx,dy,dz,w,tint,hot){
    const a=add(x,y,z,brass,.08),b=add(x+dx,y+dy,z+dz,ivory,hot)
    const n=w/Math.max(.001,Math.hypot(dx,dy))
    for(const [u,v] of [[-1,0],[0,1],[1,0],[0,-1]]){
      add(x+dx*.34-dy*n*u,y+dy*.34+dx*n*u,z+dz*.34+w*v,tint,v<0?hot:.077,v>0?.46:1)
    }
    for(let j=0;j<4;j++)quad(a,b+1+j,b+1+(j+1)%4,b)
  }
  function finish(){
    const g=new Geometry()
    g.setAttribute('position',new Float(p,3));g.setAttribute('color',new Float(rgb,3))
    g.setAttribute('shine',new Float(glow,1))
    g.setIndex(idx);g.computeVertexNormals()
    const mat=new Surface({side:Both,vertexColors:true,metalness:.39,roughness:.385})
    mat.onBeforeCompile=s=>{
      s.uniforms.marshalHeat=heat
      s.vertexShader='attribute float shine;varying float edgeLight;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nedgeLight=shine;')
      s.fragmentShader='uniform float marshalHeat;varying float edgeLight;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
        outgoingLight+=diffuseColor.rgb*(.16+edge*.52+edgeLight*(1.+marshalHeat*2.4));
        outgoingLight+=edgeLight*marshalHeat*vec3(.48,.082,.006);
        #include <opaque_fragment>`)
    }
    const mesh=new Mesh(g,mat)
    mesh.name=name
    mesh.frustumCulled=false
    parent.add(mesh)
    return mesh
  }
  return {add,quad,spike,finish}
}

function ornaments(head,chest,heat){
  const crown=sheet(head,'断鸢侯 · 凤翎冠',heat)
  for(let i=0;i<=48;i++){
    const t=i*PI/24,x=sin(t),z=-cos(t)
    for(const [j,[r,h,tint]] of [[.194,.112,gold],[.198,.126,wine],[.179,.181,brass],[.175,.198,gold]].entries()){
      const v=crown.add(r*x,h-.016*cos(2*t),r*z*1.14,tint,j===0?.63:.18)
      if(i&&j)crown.quad(v-5,v-4,v-1,v)
    }
    if(i<48&&i%4===0){
      const f=i%8===0?.284:.163
      crown.spike(.163*x,.156,.18*z,.102*x,f,.1*z,.041,gold,.63)
    }
  }
  for(const side of [-1,1]){
    for(let j=0;j<4;j++)crown.spike(side*.146,.064+j*.039,-.033,side*(.146+j*.021),.088+j*.072,.175,.044,gold,.33)
    crown.spike(0,.08,-.212,.134*side,.035,.038,.02,gold,.61)
  }
  crown.spike(0,.03,-.224,0,.225,0,.032,jade,1.81)
  const gorget=sheet(chest,'断鸢侯 · 鹰领',heat)
  for(const side of [-1,1]){
    for(let j=0;j<5;j++){
      gorget.spike(.048*side,.097+j*.039,-.222,.291*side,.064+j*.027,.113,.038,j%2?brass:gold,.23)
      gorget.spike(.211*side,.312,.012,(.31-j*.037)*side,.052+j*.061,.114,.06,j%2?wine:gold,.33)
    }
    for(let i=0;i<15;i++){
      const u=i/14
      gorget.spike(u*.284*side,.205-.074*sin(PI*u)+.081*u,-.231+.089*u*u,0,.021,0,.009,ivory,.44)
    }
  }
  gorget.spike(0,.006,-.245,0,.239,-.01,.073,gold,.59)
  gorget.spike(0,.052,-.306,0,.128,0,.03,jade,1.7)
  return [crown.finish(),gorget.finish()]
}

// The banners are folded kites. Rigid spars lead the opening, followed
// by the cloth edge, then the split tails. Anchor to the back between
// the shoulder blades so recoil moves the whole harness.
function plumage(root,heat){
  const cloth=sheet(root,'断鸢侯 · 赤鸢六旌',heat)
  const ribs=[]
  const grid=[-1,-.94,-.89,-.76,-.71,-.42,-.1,0,.1,.42,.71,.76,.89,.94,1]
  for(const s of [-1,1])for(let j=0;j<3;j++){
    const rows=[]
    for(let i=0;i<=38;i++){
      const t=i/38
      const width=.018+.375*(1-abs(t-.48)/(t<.48?.48:.52))**.82
      const start=[]
      for(let k=0;k<grid.length;k++){
        const u=grid[k],dist=abs(u),trim=dist>=.94||dist===.76||!u
        const pattern=abs(abs(t-.47)*4.7+dist-.81)<.078
        const gilt=trim||pattern
        const color=pattern||!u?ivory:gilt?gold:(i<8||i>28||dist>.76?wine:vermilion)
        const v=cloth.add(0,0,0,color,pattern?.62:gilt?.25:.047,.69+.24*cos(u*9.+t*2)+.23*u*s)
        if(k&&i)cloth.quad(v-grid.length-1,v-grid.length,v-1,v)
        start.push([v,u*width,.129*(1-dist)*sin(t*PI)+.02*sin(11*u+5*t)])
      }
      rows.push({t,start})
    }
    for(let i=0;i<=26;i++){
      const t=i/26
      const start=[]
      for(const [k,u] of [-1,-.72,0,.72,1].entries()){
        const v=cloth.add(0,0,0,k===0||k===4||i===24?gold:vermilion,k%4?.052:.24)
        if(k&&i)cloth.quad(v-6,v-5,v-1,v)
        start.push([v,u*.069*(1-.71*t),.022*(1-abs(u))])
      }
      rows.push({t,start,tail:true})
    }
    ribs.push({s,j,rows})
  }
  const mesh=cloth.finish(),geo=mesh.geometry,pos=geo.attributes.position
  return (t,a,dt,base,fury,wind,collapse)=>{
    const falling=a.state==='dead'?smooth(.01,.75,a.phase):0
    mesh.visible=falling<1
    if(!mesh.visible)return
    const load=wind*(a.attack?.kind==='gust'?1:.44)
    const recoil=Math.exp(-7*(a.reactionAge??1))*(a.hitForce||0)
    for(const rib of ribs){
      const {s,j,rows}=rib
      const flap=sin(t*2.91+j*.4+s*.17)
      const open=.21+fury*.29+load*.5-collapse*.46-falling
      const aim=.49-j*.54+open*.46+flap*.058+recoil*.2
      const weight=1-Math.exp(-dt*12)
      const angle=rib.angle=dt<=0?aim:(rib.angle??aim)*(1-weight)+aim*weight
      const width=(1.59+open*1.16)*(1-.153*j)
      const height=sin(angle)*width
      const span=cos(angle)*width
      const x0=base.x+s*.174
      let endX=0,endY=0,endZ=0
      for(const {t:u,start,tail} of rows){
        const sway=sin(6*t-5*u+j*.6+s*.46)
        let x,y,z,dx,dy
        if(tail){
          x=endX+s*(.23*u+.14*sway*u+.09*sin(u*7+t*5)*u)
          y=endY-u*(1.05+.36*j)+.054*sin(u*6+t*5)*u
          z=endZ-u*(.78+.56*open)+.17*u*cos(6*t-5*u)
          dx=s;dy=.26*cos(u*7+t*4)
        }else{
          x=x0+s*span*u
          y=base.y+height*u+.16*sin(PI*u)+u*u*.081*sway
          z=base.z-.28*j-.62*u-.27*sin(u*PI)+.138*u*sway
          endX=x;endY=y;endZ=z
          dx=-s*sin(angle);dy=cos(angle)
        }
        for(const [v,w,h] of start){
          const hem=max(.078,y+dy*w)
          pos.setXYZ(v,x+dx*w,hem*(1-falling),z+h-max(0,.078-y)*.83)
        }
      }
    }
    pos.needsUpdate=true
    geo.computeVertexNormals()
  }
}

function attire(node){
  const root=node.root
  const chest=root.getObjectByName('Chest'),head=root.getObjectByName('Head')
  const heat={value:0},base=new Vector()
  const trim=ornaments(head,chest,heat)
  const wave=plumage(root,heat)
  root.getObjectByName('Hip').parent.scale.multiplyScalar(1.105)
  const dispose=node.dispose
  node.dispose=()=>{
    root.traverse(o=>{
      if(o.name?.startsWith('断鸢侯 · ')){o.geometry.dispose();o.material.dispose()}
    })
    dispose()
  }
  return (a,dt,t,game)=>{
    const second=a.stage===2?smooth(0,.74,game.time-a.windStart):0
    const charge=a.state==='windup'?smooth(0,.74,a.phase):a.attack&&['skill','heavy','light'].includes(a.state)?1-smooth(.02,.64,a.phase):0
    const collapse=a.state==='stun'?sin(a.phase*PI):0
    heat.value=.2*second+charge*.72
    for(const m of trim)m.visible=a.state!=='dead'||a.phase<.36
    if(a.attack?.kind==='gust'){
      const swing=a.state==='skill'?sin(smooth(0,.68,a.phase)*PI):0
      chest.rotation.x+=.21*charge-.32*swing
      chest.rotation.y+=.24*charge-.37*swing
      head.rotation.x-=.15*charge
    }
    chest.updateWorldMatrix(true,false)
    base.set(0,.253,.209).applyMatrix4(chest.matrixWorld)
    root.worldToLocal(base)
    wave(t,a,dt,base,second,charge,collapse)
  }
}
export function marshal(node,actor,dt,t,game){
  if(!rigs.has(node))rigs.set(node,attire(node))
  rigs.get(node)(actor,dt,t,game)
}
