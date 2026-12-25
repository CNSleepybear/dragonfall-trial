import {B as Geometry,o as Float,c as Mesh,h as Instances,O as Transform,g as Basic,M as Surface,C as Color,D as Both,j as Shader,A as Add} from '../l-BkoRo2O1y41P.js'
import {lake,pillars,shrinePoint,rng,smooth} from './land.js'

const {sin,cos,hypot,PI,min,max}=Math,tau=2*PI
function geometry(xyz,colors,indices){
  const g=new Geometry()
  g.setAttribute('position',new Float(xyz,3))
  g.setAttribute('color',new Float(colors,3))
  g.setIndex(indices)
  return g
}

// Eight paper panels fold around bamboo ribs. Narrow seams and the four
// pointed mark on each panel stay legible at the water's edge.
function lantern(){
  const xyz=[],rgb=[],idx=[]
  const profile=[[0,.166],[.054,.211],[.084,.204],[.12,.209],[.28,.24],[.48,.229],[.507,.228],[.53,.218]]
  const shades=[0x3e1811,0x9c3817,0x913319,0xff9949,0xffdd83,0xee6826,0x5b2119,0xd18c37].map(hex=>new Color(hex))
  for(let k=0;k<8;k++){
    const t=k*tau/8,x=cos(t),z=sin(t),a=cos(t+PI/4)-x,b=sin(t+PI/4)-z
    for(let i=0;i<profile.length;i++){
      const [y,r]=profile[i],c=shades[i]
      for(const [j,u] of [0,.042,.5,.958,1].entries()){
        const n=xyz.length/3
        xyz.push(r*(x+a*u),y,r*(z+b*u))
        const v=(j===0||j===4?.12:j===2?1:.72)*(i===4?4.82:i===3?3.71:i===5?2.08:.43)
        rgb.push(c.r*v,c.g*v,c.b*v)
        if(i&&j)idx.push(n-6,n-5,n,n-6,n,n-1)
      }
    }
    const n=xyz.length/3
    for(const [u,y] of [[.5,.204],[.68,.283],[.5,.362],[.32,.283]]){
      xyz.push(.243*(x+a*u),y,.243*(z+b*u))
      rgb.push(1.66,.31,.035)
    }
    idx.push(n,n+1,n+2,n,n+2,n+3)
  }
  return geometry(xyz,rgb,idx)
}

// Notched leaves in loose patches. Keep open lanes between the clumps so
// both the moon and the rising lights are readable in the reflection.
function lilies(root,rich){
  const xyz=[],rgb=[],idx=[],rand=rng(685)
  const greens=[0x445a40,0x1c3b3c,0x365754,0x615f3c].map(n=>new Color(n))
  const pink=new Color(0xffc8b2),ivory=new Color(0xffebcb)
  for(let k=0;k<(rich?86:45);k++){
    const a=k*2.4,r=rand()*.53+.42
    const x=-150+r*23*cos(a),z=-112+r*16*sin(a)
    if(hypot(x+148,z+115)<5.1)continue
    for(let j=0;j<13;j++){
      const u=x+rand()*3-1.5,w=z+rand()*2.6-1.3
      if(lake(u,w)>.824)continue
      const radius=.085+rand()*.24,angle=rand()*tau,y=6.004+rand()*.019
      const s=xyz.length/3,tint=greens[j%4]
      xyz.push(u,y,w)
      rgb.push(tint.r*.58,tint.g*.58,tint.b*.58)
      for(let i=0;i<=12;i++){
        const t=angle+i*.49,d=radius*(.92+rand()*.14)
        xyz.push(u+d*sin(t),y+.025*rand(),w+d*cos(t))
        rgb.push(tint.r,tint.g,tint.b)
        if(i)idx.push(s,s+i,s+i+1)
      }
      if(j!==4||k%3===0)continue
      for(let i=0;i<14;i++){
        const t=i*2.4,h=i<8?.12:.17,d=i<8?.16:.096
        const p=xyz.length/3
        for(const [offset,dist,rise] of [[0,0,0],[-.05,d*.65,h*.27],[0,d,h],[.05,d*.65,h*.27]]){
          xyz.push(u+sin(t)*dist+cos(t)*offset,y+.044+rise,w+cos(t)*dist-sin(t)*offset)
          const c=rise===h?ivory:pink
          rgb.push(c.r,c.g,c.b)
        }
        idx.push(p,p+1,p+2,p,p+2,p+3)
      }
    }
  }
  const geo=geometry(xyz,rgb,idx)
  geo.computeVertexNormals()
  const mesh=new Mesh(geo,new Surface({vertexColors:true,roughness:.36,side:Both}))
  mesh.name='镜草泽 · 睡莲'
  mesh.receiveShadow=true
  root.add(mesh)
}

// One bloom batch for the lanterns and the sparks streaming into the vault.
function glints(scene,n){
  const g=new Geometry(),idx=[],uv=[]
  for(let i=0;i<n;i++){
    const j=i*4
    idx.push(j,j+1,j+2,j,j+2,j+3)
    uv.push(-1,-1,1,-1,1,1,-1,1)
  }
  const centers=new Float(new Float32Array(n*12),3),size=new Float(new Float32Array(n*4),1)
  g.setAttribute('position',centers);g.setAttribute('uv',new Float(uv,2))
  g.setAttribute('span',size);g.setIndex(idx)
  const m=new Shader({transparent:true,depthWrite:false,blending:Add,side:Both,
    vertexShader:`
      attribute float span;
      varying vec2 st;
      varying float hot;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        st=uv;
        hot=span;
        p.xy+=abs(span)*uv;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float hot;
      void main(){
        float d=dot(st,st);
        vec3 color=hot>0.?vec3(1.,.293,.042):vec3(.33,.87,1.);
        float strength=abs(hot)<.18?4.:.47;
        gl_FragColor=vec4(color*strength*exp(-4.6*sqrt(d))*(1.-smoothstep(.35,1.,d)),1.);
      }`})
  const mesh=new Mesh(g,m)
  mesh.name='归灯祠 · 萤火'
  mesh.frustumCulled=false
  mesh.renderOrder=3
  scene.add(mesh)
  let j=0
  return {
    point(x,y,z,s){
      for(let i=0;i<4;i++){
        centers.setXYZ(j,x,y,z)
        size.setX(j++,s)
      }
    },
    commit(){
      g.setDrawRange(0,j*1.5);j=0
      centers.needsUpdate=size.needsUpdate=true
    }
  }
}

export function lanterns(root,rich){
  lilies(root,rich)
  const rand=rng(3972),obj=new Transform(),fire=new Color()
  const lights=[]
  for(let i=0;i<540&&lights.length<(rich?88:44);i++){
    const a=rand()*tau,d=2.7+rand()**.81*17.7
    const u=sin(a)*d,w=5.8+cos(a)*d*.76
    const [x,z]=shrinePoint(u,w)
    if(lake(x,z)>.87||pillars.some(([v,b,r])=>hypot(u-v,w-b)<r+.61))continue
    if(lights.some(l=>hypot(l.x-x,l.z-z)<1.14))continue
    if(Math.abs(u)<1.8&&w>6)continue
    lights.push({x,z,delay:.21+rand()*2.92,scale:.54+rand()*.51,speed:1.5+rand()*1.18,seed:rand()*tau})
  }
  const mesh=new Instances(lantern(),new Basic({vertexColors:true,side:Both}),lights.length)
  mesh.name='归灯祠 · 河灯'
  mesh.frustumCulled=false
  root.add(mesh)
  const count=rich?151:61,sparks=glints(root,lights.length+count)
  const update=(time,age,lit)=>{
    const burst=smooth(.1,1.3,age)*(1-smooth(6,11,age))
    let n=0
    for(const [i,l] of lights.entries()){
      const t=time+l.seed
      const released=lit&&i%3!==0
      const fly=released?max(0,age-l.delay):0
      // Lift first, then drift with the wind. Lamps still on the lake
      // keep the route visible when returning to this checkpoint later.
      const up=fly*l.speed*smooth(0,1.65,fly)
      const size=l.scale*(1-smooth(15,22,up))
      if(size<.02)continue
      const x=l.x+.16*sin(t*.81)+up*(.21+.046*cos(t*1.16))
      const z=l.z+.14*cos(t*.77)-up*(.16+.078*sin(t))
      const y=5.992+.014*sin(t*2.47)+up
      obj.position.set(x,y,z)
      obj.scale.set(size,size*(.77+.27*smooth(.08,1.5,fly)),size)
      obj.rotation.set(.052*sin(t*1.7),l.seed+.19*cos(t*.5),.082*cos(t*2.3)+.083*smooth(0,3,fly))
      obj.updateMatrix()
      mesh.setMatrixAt(n,obj.matrix)
      const flame=.86+.09*sin(9*t)+.073*cos(13*t)+burst*.45
      fire.setScalar(flame)
      mesh.setColorAt(n++,fire)
      sparks.point(x,y+size*.22,z,size*1.17)
    }
    mesh.count=n
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    for(let i=0;i<count;i++){
      const t=i*4.161
      const u=(time*(.13+.056*cos(t))+i*.31887)%1
      const a=t+u*1.72+burst*1.2
      const r=(1.9+3.7*(1+cos(t*.72)))*(1.-.61*burst*u)
      const [x,z]=shrinePoint(sin(a)*r,(1-u)*5+cos(a)*r*.72)
      const y=6.11+u*(4.6+3.4*sin(t)+burst*8.)
      const s=(lit?.066:.043)*sin(u*PI)*(.9+.41*sin(time*4.+i))
      sparks.point(x,y,z,i%5&&!lit?-s:s)
    }
    sparks.commit()
  }
  return update
}
