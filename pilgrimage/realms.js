// Three outposts of the night watch. Distances in metres. In-game north is +Z.
import * as T from '../l-BkoRo2O1y41P.js'
import { ARENA_INFO } from '../silver/roster.js'
import { getSoftDotTexture } from '../silver/vfx.js'
import { foliage } from './realm45-grove.js'
import { crags, masonry, vapour } from './realm45-surface.js'
import { firmament, paving } from './land-light.js'

const tau=2*Math.PI, {sin,cos}=Math
const palettes=[
  [0xb4cbd9,0xe1eaff,0x3a425c,0xffe1b6,0x98b4e1,0xffeecc,0x657995,0xe0a388],
  [0xb45153,0xffdddf,0x4c2539,0xffb385,0xaaa7ff,0xff603c,0x643d6b,0x8d233d],
  [0x43508c,0xbdd3ff,0x47326c,0xc6ebff,0xc793ff,0x78d6ff,0x6b68ae,0x694088]
]

// Each local reference frame places directly into a matrix/color batch. Nothing
// here is generated, merged, or resampled during combat.
function atelier(root,id,clock){
  const unit={
    block:new T.t(1,1,1), post:new T.k(1,1,1,10), taper:new T.k(.62,1,1,7),
    leaves:new T.n(1,1), roof:new T.k(.41,1,1,4,1,false,Math.PI/4),
    shard:new T.a8(1,0), bough:new T.a8(1,1), halo:new T.aa(1,.018,5,64)
  }
  const lights=[]
  const stone=masonry(id), emit=new T.g(), batches=new Map()
  const leaf=id!==2?foliage(id,clock):null
  function frame(x=0,y=0,z=0,yaw=0,scale=1,roll=0){
    const place=new T.O()
    place.position.set(x,y,z);place.rotation.set(0,yaw,roll,'YXZ');place.scale.setScalar(scale)
    place.updateMatrix()
    // In the flowering shrine, cull each sector of the canopy independently.
    const sector=id===1?Math.floor((Math.atan2(x,z)+Math.PI)*8/tau)%8:''
    const part=new T.O(), up=new T.V(0,1,0)
    function put(shape,color,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,glow=false){
      const name=shape+(glow?'#':shape==='leaves'||shape==='bough'||shape==='shard'?sector:'')
      if(!batches.has(name))batches.set(name,{shape,glow,items:[]})
      part.position.set(x,y,z);part.scale.set(sx,sy,sz)
      if(rx?.isQuaternion)part.quaternion.copy(rx)
      else part.rotation.set(rx,ry,rz,'YXZ')
      part.updateMatrix()
      batches.get(name).items.push([part.matrix.clone().premultiply(place.matrix),new T.C(color)])
    }
    const block=(...a)=>put('block',...a)
    const post=(color,x,y,z,w,h)=>put('post',color,x,y,z,w,h,w)
    function beam(c,a,b,w){
      const d=new T.V(...b).sub(new T.V(...a)),l=d.length()
      put('taper',c,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,w,l,w,new T.a1().setFromUnitVectors(up,d.normalize()))
    }
    function lamp(x,y,z,s=1,c=0xffb745){
      const at=new T.V(x,y,z).applyMatrix4(place.matrix)
      lights.push(at.x,at.y,at.z)
      put('bough',c,x,y,z,.25*s,.39*s,.25*s,0,0,0,true)
      for(const j of [-1,1])post(0x392332,x,y+j*.33*s,z,.19*s,.105*s)
      post(0xb32e24,x,y-.51*s,z,.043*s,.31*s)
    }
    return {put,beam,block,post,lamp}
  }
  function bake(){
    for(const {shape,glow,items} of batches.values()){
      const mesh=new T.h(unit[shape],shape==='leaves'?leaf:glow?emit:stone,items.length)
      items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
      mesh.computeBoundingSphere();root.add(mesh)
    }
    batches.clear()
    if(lights.length){
      const geo=new T.B()
      geo.setAttribute('position',new T.o(lights,3))
      const glow=new T.j({
        transparent:true,depthWrite:false,blending:T.A,
        vertexShader:`void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*p;
          gl_PointSize=clamp(3860./max(-p.z,1.),2.,202.);
        }`,
        fragmentShader:`void main(){
          float d=length(gl_PointCoord-.5)*2.;
          gl_FragColor=vec4(1.,.29,.059,.72*pow(max(1.-d,0.),3.3)+.26*pow(max(1.-d,0.),9.));
        }`
      })
      root.add(new T.P(geo,glow))
    }
  }
  return {frame,bake}
}

function mountains(frame,id,r,root){
  // Three radial strips, each with a separate ridgeline, shadowed valley
  // facets and, in the north, patchy snow over the sunlit faces.
  for(let band=0;band<3;band++){
    const positions=[],colors=[],indices=[]
    const radius=64+band*33, N=470, rows=9
    for(let i=0;i<=N;i++){
      const a=tau*i/N, v=a+band*1.12
      const height=(.33+.16*sin(7*v)+.068*cos(19*v)+.051*sin(53*v)+.027*cos(v*88)+.039*r())
      const valley=Math.min(1,Math.abs(sin(a-(id===0?.18:0)))*(id===2?2.1:2.64))
      const top=height*radius*(.06+.96*valley**1.85)*(id===2?.72:1)
      const shade=r()
      for(let j=0;j<rows;j++){
        const f=j/(rows-1), q=radius-.31*radius*(1.-f)+r()*1.1+sin(v*21)*4+sin(v*63+f)*1.82
        const a1=a+.048*sin(v*13)*(1-f)
        positions.push(q*sin(a1),-3+(top+3)*f,q*cos(a1))
        const color=new T.C([0x344359,0x301127,0x151431][id])
        color.multiplyScalar(.65+shade*.49+.29*f)
        colors.push(color.r,color.g,color.b)
        if(i>0&&j>0){
          const u=i*rows+j;indices.push(u-rows-1,u-rows,u,u,u-1,u-rows-1)
        }
      }
    }
    const geo=new T.B()
    geo.setAttribute('position',new T.o(positions,3));geo.setAttribute('color',new T.o(colors,3))
    geo.setIndex(indices)
    root.add(new T.c(geo,crags(id,band)))
  }
  for(let i=0;i<130;i++){
    const a=i*tau/130,d=35+r()*19,w=1+r()*4
    if(Math.abs(sin(a))<.32||(id===1&&Math.abs(cos(a))<.26))continue
    const h=.42+(1+Math.abs(sin(a))*4.5)*r()
    const {put}=frame(sin(a)*d,0,cos(a)*d,a)
    put('bough',[0x3b4960,0x211a2d,0x141831][id],0,0,0,w,h,w,r()*.33,a)
    if(!id)put('bough',0xcbe0ec,0,h*.71,0,w*.91,h*.39,w*.88,.07,a)
  }
}

function ferry(frame,r){
  const dark=0x332837, gold=0xba7f49, snow=0xdbe9ff
  // The bell hangs over the unbroken portion of the old dock.
  const {post,put,block,beam,lamp}=frame(-3,0,46,-.08)
  for(let i=0;i<18;i++)block(i%2?0x58474b:0x61505a,0,i*.08,-18+i,6.6,.48,.96)
  for(let i=0;i<2;i++)block(0x383843,0,i*.7+.35,0,14-i,.72,10-i)
  for(let x of [-5,5])for(let z of [-3,3]){
    post(dark,x,6,z,.55,10)
    for(const y of [1.6,2.3,7.9,9.6])post(gold,x,y,z,.61,.26)
    beam(dark,[x,7,z],[x*.47,10,z],.31)
    lamp(x,7,z-.84,1.9)
  }
  block(dark,0,10,0,13,1,8.4)
  for(let k=0;k<2;k++){
    put('roof',dark,0,11+k*2.8,0,12-k*4,2.65,9-k*3)
    put('roof',snow,0,11.38+k*2.8,0,12.3-k*4,2.55,9.2-k*3)
  }
  // Verge tiles, bracketing and projecting eaves catch the last sun.
  for(let tier=0;tier<2;tier++){
    const y=9.95+tier*2.8, w=8.2-tier*2.72, d=6.28-tier*2.12
    for(const side of [-1,1]){
      for(let k=-11;k<=11;k++){
        const f=k/11, x=w*f, up=.51*f**6
        beam(0x765643,[x,y+up,d*side],[x*.4,y+2.34,d*side*.4],.105)
        block(gold,x,y-.11+up,d*side,w/10,.093,.135,0,0,.38*f**5)
        if(k%3===0)block(dark,x*.93,y-.45,d*.83*side,.37,.49,1.78)
      }
      for(const e of [-1,1]){
        beam(dark,[e*w*.82,y,d*side],[e*w*1.18,y+1.13,d*side*1.05],.21)
        beam(snow,[e*w*.82,y+.23,d*side],[e*w*1.18,y+1.29,d*side*1.05],.14)
        post(gold,e*w*1.12,y+.25,d*side,.038,1.12)
        put('taper',gold,e*w*1.12,y-.32,d*side,.21,.34,.21)
      }
    }
  }
  for(const x of [-1,1]){
    for(let k=0;k<9;k++){
      const z=-18+k*2,y=k*.16
      post(dark,3.27*x,y+.8,z,.153,1.42)
      post(snow,3.27*x,y+1.56,z,.19,.11)
      if(k<8)beam(gold,[3.27*x,y+1.18,z],[3.27*x,y+1.34,z+2],.09)
      if(k%4===0)lamp(3.27*x,y+1.91,z,1.06)
    }
  }
  post(gold,0,16,0,.18,4)
  put('shard',gold,0,16.1,0,.73,1.24,.73)
  // Hammered bronze bell, moulding, rivets, pull rope.
  post(dark,0,9,0,.17,2)
  put('bough',0x594632,0,7.24,0,2.32,1.51,2.32)
  post(0x695137,0,5.96,0,2.2,3.29)
  put('taper',0x665236,0,4.53,0,2.8,1.23,2.8)
  for(const y of [4,4.26,5.1,7.1,7.38])post(gold,0,y,0,y<5?2.8:2.31,.12)
  for(let k=0;k<22;k++)put('shard',gold,2.17*sin(k*tau/22),6.13,2.17*cos(k*tau/22),.19,.33,.19)
  post(0xa33e34,0,3,0,.115,2)
  // Two half-sunk ferries with ragged sails.
  for(const side of [-1,1]){
    let f=frame(side*17,-.36,29,side*.4,side<0?1.18:.91,side*.13)
    for(let j=-5;j<=5;j++){
      const y=j*j*.069
      f.block(dark,j*1.1,y,0,1.15,1.33,3.7-.09*j*j,0,0,.12*j)
      f.block(snow,j*1.1,y+.71,0,1.15,.13,3.7-.09*j*j,0,0,.12*j)
    }
    f.beam(dark,[0,0,0],[-2,10,0],.16);f.beam(dark,[-5,7,0],[1,8,0],.095)
    f.beam(0x553931,[-1.92,9.67,0],[5,2,0],.043)
    f.beam(0x553931,[-1.92,9.67,0],[-5.4,2.2,0],.051)
    for(let k=0;k<31;k++){
      const j=-5+k*.187,h=3.14+.68*cos(j*2)+.59*r()+1.38*r()**7
      const y=8+j*.17
      f.block(k%2?0x9d3436:0x873038,j,y-h*.5,.19*sin(k*.32),.204,h,.04,0,-.08,-.033)
      f.block(0xceb082,j,y-.39,.19*sin(k*.32)-.049,.204,.087,.036)
      if(k%5===0)f.beam(gold,[j,y,0],[j-.08,y-h-.63,.19*sin(k*.32)],.025)
    }
    f.lamp(3,2,0,1.7)
  }
  for(let i=0;i<106;i++){
    const a=.69+r()*(tau-1.38),d=31+r()*38
    const tree=frame(sin(a)*d,0,cos(a)*d,a,.36+r()*1.42)
    for(let k=0;k<3;k++)tree.put('leaves',0xffffff,0,5,0,5.7,10.5,1,0,k*1.047,.013)
  }
  for(let i=0;i<300;i++){
    const a=.32+i*(tau-.64)/300, d=48+r()*36
    const sapling=frame(d*sin(a),.7,d*cos(a),a,.19+r()*.94)
    sapling.put('leaves',0xbeccdf,0,3.4,0,4.2,8,1)
    sapling.put('leaves',0xbeccdf,0,3.4,0,4.2,8,1,0,1.44)
  }
  for(let k=0;k<210;k++){
    const a=k*tau/210,d=24.2+r()*8
    if(Math.abs(sin(a))<.14&&cos(a)>0)continue
    const {put}=frame(sin(a)*d,-.25,cos(a)*d,a)
    const w=.4+r()*1.6,h=.5+1.52*r()**4,dz=.9+r(),rx=.32*r(),rz=.65*(r()-.5)
    put('bough',k%3?0x8daabe:0x638fa4,0,0,0,w,h,dz,rx,0,rz)
    put('bough',snow,0,h*.68,0,.87*w,.39*h,.85*dz,rx,0,rz)
  }
}

function shrine(frame,r){
  const red=0xc33321, wood=0x241321, gilt=0xda902f
  // Ascending shrine gates. Outturned tips, struts and knotted offerings.
  for(const a of [0,1.57,3.14,4.71]){
    for(let k=0;k<5;k++){
      const d=32+k*7
      const {block,post,beam,lamp}=frame(sin(a)*d,.47*k,cos(a)*d,a,1.22-k*.099)
      block(wood,0,-.15,0,10,.4,11)
      for(let i of [-1,1]){
        post(red,i*3.9,4,0,.39,8.2)
        post(wood,i*3.9,.81,0,.5,1.63);post(gilt,i*3.9,1.65,0,.51,.13)
        post(gilt,i*3.9,7.54,0,.47,.19)
        block(wood,5.95*i,8.63,0,2.4,.46,1.32,0,0,i*.25)
        block(red,5.74*i,8.18,0,2.56,.45,1,0,0,i*.22)
        lamp(5.25*i,5.38,0,1.86)
        beam(gilt,[i*3.91,5.75,0],[0,5.2,0],.065)
        for(let j=1;j<=3;j++)block(0xfce6c9,j*i,5+j*.15,0,.14,.66,.07,0,0,i*.19)
      }
      block(red,0,6.17,0,11.6,.4,.47)
      block(red,0,7.95,0,10,.5,1)
      block(wood,0,8.35,0,10,.47,1.32)
      block(gilt,0,6.94,-.35,1.03,1.71,.21)
      block(wood,0,6.94,-.48,.93,1.55,.15)
      lamp(0,6.93,-.63,.95)
    }
  }
  // Curved trunks split into rising boughs and painted blossom clusters.
  for(let i=0;i<15;i++){
    const a=(i+.5)*tau/15,d=33+r()*12
    if(Math.abs(sin(a*2))<.34)continue
    const {beam,put,lamp}=frame(sin(a)*d,0,cos(a)*d,a,.8+r()*.84)
    const stem=[1.5,4,-1]
    beam(wood,[0,-1,0],stem,1.7);beam(wood,stem,[-.43,8,0],1.25)
    put('bough',wood,...stem,1.17,1.37,1.16)
    put('bough',wood,-.43,8,0,.85,.9,.89)
    for(let j=0;j<8;j++){
      const a=tau*j/8
      beam(wood,[.43,1,0],[3.74*sin(a),-.28,3.16*cos(a)],.45)
    }
    for(let j=0;j<9;j++){
      const an=j*tau/9
      const elbow=[cos(an)*4,6+r()*5,sin(an)*4]
      const tip=[cos(an)*8,elbow[1]+1+r()*3,sin(an)*7]
      beam(wood,j%2?stem:[-.43,8,0],elbow,.63)
      beam(wood,elbow,tip,.34)
      put('bough',wood,...elbow,.42,.47,.41)
      if(j%2===0)lamp(elbow[0],elbow[1]-1.1,elbow[2],1.85)
      for(let k=0;k<22;k++){
        const t=r(),x=elbow[0]+t*(tip[0]-elbow[0])+r()*4-2
        const z=elbow[2]+t*(tip[2]-elbow[2])+r()*4-2
        const y=elbow[1]+t*(tip[1]-elbow[1])+r()*2.4
        const c=[0x8f5773,0xc57c91,0xf3aeac,0xffdbbf,0xfff2f0][Math.floor(r()*5)]
        const s=.84+r()*3.2, tipAngle=.44*(r()-.5)
        put('leaves',c,x,y,z,s*1.36,s*.87,1,.42*r(),r()-.5,tipAngle)
        put('leaves',c,x,y,z,s,s*.72,1,.9,1.57+r()-.5,tipAngle)
        if(k%3===0)beam(wood,elbow,[x,y-.25,z],.095)
        if(k%2===0)put('leaves',0xffcac2,x,y-.8-r(),z-.5,.67,.52,1,.32,r(),tipAngle)
      }
    }
  }
  for(let i=0;i<60;i++){
    const a=(i+.5)*tau/60, d=25.8
    if(Math.abs(sin(a*2))<.175)continue
    const f=frame(d*sin(a),0,d*cos(a),a)
    f.post(wood,0,.73,0,.148,1.52);f.block(red,0,.97,0,2.8,.14,.21)
    f.block(wood,0,.5,0,2.8,.12,.12)
    if(i%2===0){
      f.lamp(0,1.98,0,1.56)
      f.put('roof',wood,0,2.76,0,.97,.53,.97)
      f.post(gilt,0,3.1,0,.067,.39)
      f.block(wood,0,1.48,0,1.11,.14,.94)
      f.block(gilt,0,1.39,0,.79,.061,.73)
      for(const sign of [-1,1]){
        f.block(gilt,sign*.334,2,-.242,.055,1.14,.08)
        f.block(wood,sign*.453,2,0,.118,1.14,.12)
      }
      f.block(wood,0,2.48,0,1.43,.12,1.03)
      f.block(gilt,0,2.56,-.46,1.32,.04,.36)
    }
  }
}

function palace(frame,r,root,steps){
  const pale=0x7a90b9, dark=0x252947, gilt=0xc89968, gleam=0x8eeaff
  for(let i=0;i<28;i++){
    const a=(i+.5)*tau/28,d=33.7
    if(Math.abs(sin(a))<.19)continue
    const ruined=i%4===2
    const {put,post,block}=frame(d*sin(a),-.42,d*cos(a),a,1,ruined?.28:0)
    block(dark,0,.55,0,3,1.1,3)
    for(let j=0;j<8;j++){
      if(ruined && j>3)break
      post(j%2?pale:0x7587a8,0,1.83+j*1.41,0,.98-.033*j,1.4)
      if(j===0||j===7)post(gilt,0,1.47+j*1.41,0,1.052,.24)
      if(j%3===0)post(gleam,0,1.13+j*1.41,0,1,.045)
    }
    for(let j=0;j<10;j++){
      const b=j*tau/10
      post(pale,.75*sin(b),ruined?4.03:6.49,.75*cos(b),.12,ruined?4.7:9.5)
    }
    if(!ruined){
      post(gilt,0,12.1,0,1.42,.35)
      block(pale,0,12.73,0,3.1,1,3.12)
      block(dark,0,13.76,0,7.64,1.12,2.9)
      block(gilt,0,13.22,0,7.67,.15,2.94)
      put('shard',gleam,0,15.94,0,.58,1.44,.58,0,0,0,true)
    }
    for(let j=0;j<8;j++){
      const t=tau*j/8, x=sin(t), z=cos(t)
      put('shard',gilt,x,1.77,z,.21,.58,.21)
      if(!ruined)put('shard',gilt,.89*x,11.6,.89*z,.25,1.11,.25)
    }
    for(const sign of [-1,1]){
      block(gilt,sign*.24,3.18,-1.06,.044,2.61,.09,0,0,-.12*sign)
      block(gilt,sign*.68,1.16,-1.29,.15,1.36,.49,0,0,-.62*sign)
    }
    put('shard',gleam,0,3.18,-1.02,.18,1.17,.18,0,0,0,true)
  }
  // Armillary of the drowned court. Tilted celestial arcs and drifting remains.
  for(const z of [-49,49]){
    const wheel=new T.G()
    wheel.position.set(0,9.2,z)
    root.add(wheel)
    for(let i=0;i<3;i++){
      const arc=new T.c(new T.aa(9+i*1.36,i===1?.18:.07,6,96),
        new T.g({color:i===1?gilt:gleam}))
      arc.rotation.x=i===0?.2:i===1?-.4:1.31
      arc.rotation.y=i===0?-.76:i*.09
      wheel.add(arc)
    }
    steps.push(t=>{wheel.rotation.z=.14*sin(.29*t);wheel.rotation.y=.25*cos(.21*t)})
    for(let i=0;i<38;i++){
      const a=tau*i/38
      const f=frame(13*cos(a),10.5+13*sin(a),z,0,1,a)
      f.block(i%4?dark:gilt,0,0,0,1+r()*2,1.85,2.1,0,.25*r(),.24*r())
      const front=-Math.sign(z)
      for(let i=-2;i<=2;i++)f.block(gilt,-1,i*.31,front*1.19,i===0?1.12:.43,.059,.093)
      f.block(gilt,0,.84,front*1.12,2.64,.089,.086)
      f.block(gleam,-1.5,0,front*1.1,.7,.083,.25,0,0,0,true)
      f.put('shard',i%4?gilt:gleam,.12,0,front*1.34,.37,.62,.36,0,0,0,i%4===0)
    }
  }
  // Beyond the water gate, terraces of votive towers rise through mist.
  for(let i=0;i<110;i++){
    const a=tau*i/110, d=63+19*r()
    if(Math.abs(sin(a))<.099)continue
    const f=frame(d*sin(a),0,d*cos(a),a,.42+.94*r())
    const h=5+r()*16
    f.post(0x161831,0,h/2,0,2,h)
    for(const y of [.31,.63,.89])f.post(0x595274,0,y*h,0,2.21,.23)
    f.put('taper',0x222044,0,h+1.8,0,1.97,3.6,1.97)
    f.put('shard',gilt,0,h+3.9,0,.79,3.41,.79)
    for(let k=0;k<5;k++)f.block(gleam,.22*sin(k),h*(.14+.17*k),-2,.14,.71,.15,0,0,0,true)
  }
  for(let i=0;i<165;i++){
    const a=tau*i/165,d=36+r()*55,h=3+24*r()
    if(Math.abs(sin(a))<.15)continue
    const f=frame(sin(a)*d,h,cos(a)*d,a,1,r()-.4)
    const w=.5+r()*2
    f.block(dark,0,0,0,w,w*1.6,w,.23,a)
    f.block(gilt,0,w*.52,0,w+.06,.14,w+.03,.23,a)
    if(i%3===1)f.put('shard',gleam,0,-w,0,.27,1.75,.29,0,0,0,true)
  }
  for(let i=0;i<24;i++){
    const a=tau*i/24,d=26.3
    const f=frame(d*sin(a),-.59,d*cos(a),a)
    f.block(dark,0,.46,0,6.8,.62,5.7)
    f.block(pale,0,.85,0,6.83,.17,5.43)
    f.block(gilt,0,.9,-2.62,6.8,.14,.18)
    f.put('shard',gleam,0,.97,-2.53,.27,.73,.27,0,0,0,true)
  }
  // Thin shafts of waterlight. Oriented away from the play space.
  const mat=new T.j({
    transparent:true,blending:T.A,depthWrite:false,side:2,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;void main(){float k=1.-abs(v.x*2.-1.);
    gl_FragColor=vec4(.26,.75,1.,k*k*(1.-v.y)*smoothstep(.0,.25,v.y)*.23);}`
  })
  const beams=new T.G()
  root.add(beams)
  const sheet=new T.n(1,1)
  for(let i=0;i<14;i++){
    const a=tau*i/14
    const beam=new T.c(sheet,mat)
    beam.position.set(30*sin(a),11,30*cos(a))
    beam.rotation.set(0,a,.31,'YXZ')
    beam.scale.set(2+r()*5,27,1); beams.add(beam)
  }
  steps.push(t=>{beams.rotation.y=.084*sin(t*.23)})
}

function drifts(root,id,r,steps){
  const count=[1600,810,940][id]
  const pos=new Float32Array(count*3)
  for(let i=0;i<count;i++){
    pos[i*3]=r()*64-32;pos[i*3+1]=r()*19;pos[i*3+2]=r()*64-32
  }
  const geo=new T.B(); geo.setAttribute('position',new T.b(pos,3))
  const mat=new T.i({color:[0xebfaff,0xff958f,0xb5f9ff][id],map:getSoftDotTexture(),
    size:[.098,.16,.117][id],transparent:true,opacity:.83,depthWrite:false,blending:T.A})
  const dust=new T.P(geo,mat);dust.frustumCulled=false;root.add(dust)
  steps.push((time,dt)=>{
    if(!dt)return
    for(let i=0;i<count;i++){
      const k=i*3
      pos[k]+=dt*(.29+.46*cos(time+i*7.11))
      pos[k+1]+=dt*([-.84,-.65,.4][id]-.023*(i%8))
      pos[k+2]+=dt*.35*sin(i+time*2)
      if(pos[k]>32)pos[k]=-32
      if(pos[k+1]<0)pos[k+1]=19
      if(pos[k+1]>19)pos[k+1]=0
    }
    geo.attributes.position.needsUpdate=true
  })
  if(id===1){
    const petals=new T.h(new T.a8(),new T.g({color:0xffb6ab}),260)
    petals.frustumCulled=false
    const part=new T.O();root.add(petals)
    steps.push(t=>{
      for(let i=0;i<petals.count;i++){
        const k=i*3
        part.position.fromArray(pos,k)
        part.scale.set(.031,.009,.063)
        part.rotation.set(i+t*1.12,.75*t,4*i+t)
        part.updateMatrix(); petals.setMatrixAt(i,part.matrix)
      }
      petals.instanceMatrix.needsUpdate=true
    })
  }
}

function shrines(root,id,frame) {
  return ARENA_INFO.lamps.map((l,idx)=>{
    const {post,put}=frame(l.x,0,l.z)
    const trim=[0x9d7051,0xac6933,0xbc9160][id]
    const base=[0x324659,0x452334,0x273957][id]
    post(base,0,.11,0,1.12,.22);post(trim,0,.24,0,.91,.074)
    put('taper',base,0,.73,0,.76,.96,.76)
    post(trim,0,1.24,0,.71,.13)
    post(base,0,1.31,0,.58,.064)
    const group=new T.G()
    group.position.set(l.x,0,l.z);root.add(group)
    const coreMat=new T.g({color:0x7e889c})
    const core=new T.c(new T.a8(.32,0),coreMat)
    core.position.y=1.95;core.scale.y=1.49
    const gilding=new T.M({color:0xf7c586,metalness:.48,roughness:.39})
    const r1=new T.c(new T.aa(.56,.028,6,40),gilding)
    const r2=new T.c(new T.aa(.69,.023,6,40),gilding)
    r1.position.y=r2.position.y=1.95
    r1.rotation.x=1.1;r2.rotation.z=.34
    const light=new T.a6(l.color,0,12,2)
    light.position.y=2.25
    const groundRing=new T.c(new T.a9(1.68,1.76,72),new T.g({color:l.color,transparent:true,opacity:.36,depthWrite:false}))
    groundRing.rotation.x=-Math.PI/2;groundRing.position.y=.025
    group.add(core,r1,r2,light,groundRing)
    return {...l,idx,group,core,coreMat,r1,r2,light,groundRing,lit:false,healCooldown:0}
  })
}

export function buildRealm(scene,id) {
  if(![0,1,2].includes(id))throw new RangeError('Unknown pilgrimage region')
  let seed=34843+id
  const r=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const root=new T.G(), [fog,sky,bounce,sun,ambient,edge,storm,blood]=palettes[id]
  root.name=['霜钟渡','焚樱社','沉星宫'][id]
  scene.add(root)
  scene.background=new T.C(fog)
  scene.fog=new T.a5(fog,[.0109,.013,.0116][id])
  const hemi=new T.ah(sky,bounce,1.17)
  const key=new T.ac(sun,id===2?1.97:2.23)
  key.castShadow=true
  key.shadow.mapSize.set(1536,1536)
  Object.assign(key.shadow.camera,{near:1,far:86,left:-24,right:24,top:24,bottom:-24})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.bias=-.00042
  key.shadow.normalBias=.025
  const fill=new T.ac(ambient,.87); fill.position.set(-16,18,-10)
  const rim=new T.ac(edge,1.32); rim.position.set(13,8,21)
  root.add(hemi,key,key.target,fill,rim)
  const clock={value:0}, steps=[]
  firmament(root,id,clock)
  paving(root,id,r,ARENA_INFO.lamps,clock)
  const {frame,bake}=atelier(root,id,clock)
  mountains(frame,id,r,root)
  ;[ferry,shrine,palace][id](frame,r,root,steps)
  const lamps=shrines(root,id,frame)
  for(let i=0;i<80;i++){
    const a=tau*i/80
    const f=frame(22.82*sin(a),-.095,22.82*cos(a),a)
    f.block([0x748699,0x523033,0x506084][id],0,0,0,1.76,.21,.58)
    f.block(0xc79965,0,.106,-.25,1.75,.022,.038)
    if(i%4===0)f.put('shard',[0xb0f8ff,0xffb467,0x98e7ff][id],0,.13,0,.21,.12,.21,0,0,0,true)
  }
  bake();vapour(root,id,clock);drifts(root,id,r,steps)
  const fogDay=new T.C(fog),fogNight=new T.C(storm)
  const rimDay=new T.C(edge),rimNight=new T.C(blood)
  let act=0,mix=0
  const world={
    root, lamps, columns:[], keyLight:key, hemi, fill, rim,
    setAct(index){act=Math.max(0,Math.min(1,index/3))},
    setLampLit(i,on){
      const l=lamps[i]
      if(!l)return
      l.lit=!!on;l.coreMat.color.set(on?l.color:0x7e889c)
      l.light.intensity=on?17:0;l.groundRing.material.opacity=on?.94:.36
    },
    resetLamps(){lamps.forEach((l,i)=>{l.healCooldown=0;world.setLampLit(i,false)});act=mix=0},
    update(dt,focus){
      const t=clock.value+=dt
      mix+=(act-mix)*(1-Math.exp(-1.35*dt))
      scene.fog.color.copy(fogDay).lerp(fogNight,mix*.67)
      rim.color.copy(rimDay).lerp(rimNight,mix)
      const x=focus?.x||0,z=focus?.z||0
      key.position.set(x+(id===1?-16:11),25,z+18)
      key.target.position.set(x,0,z)
      for(const l of lamps){
        l.core.rotation.y+=dt*(l.lit?1.75:.55)
        l.core.position.y=1.95+.089*sin(t*2+l.idx)
        l.r1.rotation.y+=dt*(l.lit?1.6:.43)
        l.r2.rotation.y-=dt*(l.lit?1.3:.3)
        if(l.lit)l.light.intensity=17+2.7*sin(t*4+l.idx)
      }
      for(const step of steps)step(t,dt)
    }
  }
  world.update(0)
  return world
}
