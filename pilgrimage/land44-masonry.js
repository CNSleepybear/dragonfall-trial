import * as T from '../l-BkoRo2O1y41P.js'
import {ground,trees,rocks,towers,shrines,wrecks,pillars,gates,bridges,stream,rng} from './land44-ground.js'
import {sightline,nearClip} from './land44-earth.js'
const {sin,cos,PI}=Math,tau=PI*2

// As in the three watch realms, bake these reference frames into instances
// once. Quadrants let the camera cull dense distant groves independently.
export function atelier(root,depth,clock){
  const unit={
    block:new T.t(1,1,1), post:new T.k(1,1,1,10), taper:new T.k(.62,1,1,7),
    spire:new T.u(1,1,6), roof:new T.k(.41,1,1,4,1,false,Math.PI/4),
    shard:new T.a8(1,0), bough:new T.a8(1,1), halo:new T.aa(1,.018,5,64)
  }
  const lights=[]
  const stone=sightline(new T.z(),depth), emit=nearClip(new T.g()), batches=new Map()
  const leaves=leafMaterial(clock,depth)
  const clip=stone.onBeforeCompile
  stone.onBeforeCompile=(s,r)=>{
    clip(s,r)
    s.vertexShader='varying vec3 patina;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      patina=(instanceMatrix*vec4(position,1.)).xyz;
    `)
    s.fragmentShader='varying vec3 patina;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=patina.xz+vec2(.71,.29)*patina.y;
      float worn=sin(17.*p.x)*cos(18.*p.y)+sin(35.*p.x+3.*sin(8.*p.y));
      float streak=sin(4.2*p.x+sin(3.*p.y))*sin(2.1*p.y);
      diffuseColor.rgb*=.95+worn*.033+streak*.1;
    `)
  }
  unit.spray=new T.n(2,2)
  function frame(x=0,y=0,z=0,yaw=0,scale=1,roll=0){
    const place=new T.O()
    place.position.set(x,y,z);place.rotation.set(0,yaw,roll,'YXZ');place.scale.setScalar(scale)
    place.updateMatrix()
    const sector=(x>0?1:0)+(z>0?2:0)
    const part=new T.O(), up=new T.V(0,1,0)
    function put(shape,color,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,glow=false){
      const name=shape+(glow?'#':['bough','shard','taper','spray','block'].includes(shape)?sector:'')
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
      const mesh=new T.h(unit[shape],glow?emit:shape==='spray'?leaves:stone,items.length)
      items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
      mesh.receiveShadow=!glow
      mesh.computeBoundingSphere()
      root.add(mesh)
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
          gl_PointSize=clamp(2400./max(-p.z,1.),2.,144.);
          if(-p.z<2.04)gl_Position=vec4(2.,2.,2.,1.);
        }`,
        fragmentShader:`void main(){
          float d=length(gl_PointCoord-.5)*2.;
          gl_FragColor=vec4(1.,.26,.05,.61*pow(max(1.-d,0.),3.));
        }`
      })
      root.add(new T.P(geo,glow))
    }
  }
  return {frame,bake}
}

// Draw individual serrated leaves onto a spray. The visible edge stays porous
// against the sky rather than forming the silhouette of a solid polyhedron.
function leafMaterial(clock,depth){
  const canvas=document.createElement('canvas'),rand=rng(511)
  canvas.width=canvas.height=256
  const ctx=canvas.getContext('2d')
  ctx.translate(128,128)
  for(let i=0;i<32;i++){
    const a=i*2.4,l=55+rand()*57
    ctx.rotate(a)
    for(let j=0;j<21;j++){
      const u=rand(),v=rand()-.5
      ctx.save()
      ctx.translate(l*u,v*33)
      ctx.rotate(v*3)
      const brightness=100+Math.round(u*84+rand()*71)
      ctx.fillStyle='rgb('+brightness+','+brightness+','+brightness+')'
      ctx.beginPath()
      ctx.moveTo(-4,0);ctx.lineTo(3,-5);ctx.lineTo(6,-2)
      ctx.lineTo(12,-4);ctx.lineTo(8,-1);ctx.lineTo(16,0)
      ctx.lineTo(9,2);ctx.lineTo(12,5);ctx.lineTo(2,4);ctx.fill()
      ctx.restore()
    }
  }
  const mat=new T.z({map:new T.a7(canvas),alphaTest:.46,side:T.D})
  mat.onBeforeCompile=s=>{
    s.uniforms.clock=clock
    s.vertexShader='uniform float clock;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 branch=(instanceMatrix*vec4(position,1.)).xyz;
      float wave=sin(branch.x*.52+branch.z*.63-clock*2.4);
      transformed.x+=.052*wave;
      transformed.y+=.034*cos(clock*3.+branch.y);
    `)
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*vec3(.49,.33,.17);
      #include <opaque_fragment>
    `)
  }
  return sightline(mat,depth)
}

const bark=0x452d34,gilt=0xcd863c,lacquer=0x91241d,ink=0x282639,
  tile=0x3a3749,light=0xffbc54,slate=0x514860,cyan=0x94efff
function woodland(frame,rand){
  for(const [x,z,s,a] of trees){
    const {beam,put}=frame(x,ground(x,z),z,a,s)
    const maple=x<0&&z<23
    const leaf=maple?[0x992020,0xf84419,0xec621e,0xcf321a]:
      z<0?[0xd4831c,0xca5a19,0xf8ac28,0xbc6527]:[0x3f625e,0x719272,0x54777a,0x6aa17c]
    beam(bark,[0,-.44,0],[.35,3.3,.2],.38)
    beam(bark,[.35,3.3,.2],[-.41,5.5,0],.245)
    for(let j=0;j<7;j++){
      const u=j*2.4,L=2.15+rand(),dx=cos(u)*L,dz=sin(u)*L
      const h=j*.46+3.55+.86*rand()
      const top=[dx,h,dz]
      beam(bark,[.1,1.72+j*.5,0],[dx*.69,h-1,dz*.69],.146)
      beam(bark,[dx*.69,h-1,dz*.69],top,.094)
      for(let n=0;n<4;n++){
        const f=n%2?1:.64
        put('spray',leaf[Math.floor(rand()*4)],dx*f,h+n*.138,dz*f,2.53,2.44,1,.54+n*.43,u+n*1.1,.1)
      }
    }
  }
  for(const [x,z,r,a] of rocks){
    const {put}=frame(x,ground(x,z)-.18,z,a,r)
    put('bough',z>25?0x4d495c:0x6b6060,0,.22,0,1.18,1.1,.96,.29,a,.21)
    put('shard',z>25?0x68657a:0x827361,.68,.57,.12,.88,.69,.89,.14,1,.31)
  }

}
export function architecture(root,frame,steps){
  const rand=rng(84119)
  ridges(root,rand)
  woodland(frame,rand)
  portals(frame)
  palace(frame)
  fleet(frame,rand)
  sanctum(root,frame,steps,rand)
}

// Curved eaves made from overlapping hips and upswept corner rafters.
function roof(f,y,r,color=tile){
  const {put,beam,block}=f
  put('roof',color,0,y+.71,0,r*1.414,1.63,r*1.414)
  block(lacquer,0,y-.24,0,r*1.88,.3,r*1.88)
  block(gilt,0,y-.07,0,r*2.01,.084,r*2.01)
  block(ink,0,y+.053,0,r*2.04,.118,r*2.04)
  for(const d of [-1,1])for(const k of [-1,1]){
    const p=[d*r*.55,y+.04,k*r],q=[d*r*1.11,y+.69,k*r*1.11]
    beam(ink,p,q,.19)
    beam(ink,[d*r,y+.04,k*r*.55],q,.19)
    beam(gilt,q,[d*r*1.15,y+1,k*r*1.14],.091)
    beam(slate,[d*r*.42,y+1.48,k*r*.42],q,.113)
  }
}
function palace(frame){
  for(const [x,z,s] of shrines){
    const f=frame(x,ground(x,z)-.35,z,(x+58)*-.072,s)
    const {put,block,post,beam,lamp}=f
    block(tile,0,-2.21,0,8.66,3.35,8.66)
    for(let i=0;i<4;i++)block(i%2?slate:tile,0,.3*i-.56,0,8.8-i*.6,1,8.8-i*.6)
    const count=x===-58?3:2
    for(let i=0;i<count;i++){
      const y=i*4.46+.79,d=3.18-i*.58
      block(ink,0,y+2,0,d*1.81,3.86,d*1.81)
      for(const side of [-1,1]){
        for(let j=-2;j<=2;j++){
          if(x===-39&&side<0&&j>0)continue
          const u=j*d/2
          post(lacquer,u,y+1.8,d*side,.14,3.6)
          post(lacquer,side*d,y+1.8,u,.14,3.6)
          post(gilt,u,y+3.1,d*side,.175,.24)
          if(j<2){
            const target=u+d*.25
            block(0xf1984b,target,y+2,d*side*.916,d*.36,1.38,.05,0,0,0,true)
            block(0xf1984b,d*side*.916,y+2,target,.05,1.38,d*.36,0,0,0,true)
            block(ink,target,y+2,d*side*.94,.077,1.44,.06)
          }
        }
        for(const v of [1.75,2.29]){
          block(ink,0,y+v,d*side*.941,d*1.91,.081,.08)
          block(ink,d*side*.941,y+v,0,.08,.081,d*1.91)
        }
        if(!i)lamp(side*(d+.27),y+2.67,-d-.68,1.31)
      }
      roof(f,y+3.62,d+1.09)
    }
    const top=count*4.46+1.31
    put('spire',gilt,0,top+1.55,0,.21,3.2,.21)
    for(let k=0;k<6;k++)post(gilt,0,top+.38*k,0,.74-.095*k,.12)
    // Broken stone screen behind the temple, well outside the duel ring.
    if(x===-58)for(const side of [-1,1])for(let j=0;j<6;j++){
      const v=(5+j*1.15)*side
      block(slate,v,.07,0,1.12,2.12,1,0,0,side*.1*j)
      beam(lacquer,[v,1,0],[v+.4,1.52+j%3,0],.12)
    }
  }
}
function portals(frame){
  for(const [x,z,yaw,s] of gates){
    const f=frame(x,ground(x,z),z,yaw,s)
    const {block,put,post,lamp,beam}=f
    const finish=z>50?slate:lacquer
    for(const k of [-1,1]){
      const h=4*k
      post(finish,h,2.62,0,.34,8.46)
      post(ink,h,.18,0,.48,1.27)
      for(const y of [.74,1,4.96,6.1,6.43])post(gilt,h,y,0,.382,.104)
      block(finish,h,5.21,0,.41,2.57,.41,0,0,-k*.76)
      beam(ink,[3*k,6.1,0],[3*k,4.47,0],.038)
      lamp(3*k,4.19,0,1.52)
      for(const j of [0,1]){
        const y=6.54+.32*j
        block(j?ink:finish,5.07*k,y+.225,0,2.67,.28+.15*j,.74+.51*j,0,0,k*.18)
        post(gilt,6.35*k,y+.49,0,.167,.39)
      }
    }
    block(finish,0,5.12,0,10.54,.34,.43)
    block(finish,0,6.54,0,7.96,.37,.74)
    block(ink,0,6.91,0,7.99,.44,1.25)
    block(gilt,0,5.93,-.27,1.05,1.45,.35)
    block(ink,0,5.93,-.46,.95,1.32,.13)
    put('block',light,0,5.98,-.54,.34,.34,.041,0,0,PI/4,true)
    for(let j=-8;j<8;j++){
      const y=i=>4.11+.79*(i/8)**2
      beam(gilt,[j*.5,y(j),-.17],[(j+1)*.5,y(j+1),-.17],.046)
      if(j%2)block(0xffdcb0,j*.5,y(j)-.17,-.18,.081,.46,.062,0,0,.33)
    }
  }
  for(const x of bridges){
    const z=Math.round(stream(x))
    // Each plank meets the exact collision triangle under its centre.
    for(let j=-6;j<=6;j++){
      const f=frame(x,ground(x,z+j),z+j)
      const slope=(ground(x,z+j+1)-ground(x,z+j-1))*.5
      for(let k=0;k<3;k++)f.block(k===0?0x804132:0x935438,0,.018+(k-1)*slope/3,(k-1)/3,4.12,.094,.312,-Math.atan(slope))
      for(const side of [-1,1]){
        const u=2.02*side
        f.block(lacquer,u,-.18,0,.22,.62,1.21)
        if(j<6){
          const rise=ground(x,z+j+1)-ground(x,z+j)
          f.beam(lacquer,[u,.85,0],[u,.85+rise,1],.083)
          f.beam(lacquer,[u,.42,0],[u,.42+rise,1],.063)
        }
        if(j%2===0){
          f.post(lacquer,u,-.08,0,.134,2.31)
          f.post(gilt,u,1,0,.177,.19)
          if(j%6===0)f.lamp(u,1.32,0,.81)
        }
      }
    }
  }
}
function fleet(frame,rand){
  for(const [x,z,a,s] of wrecks){
    const {put,block,beam,lamp}=frame(x,.09,z,a,s,a*.089+.064)
    const plank=0x644035,old=0x3c3032
    for(let i=-7;i<=7;i++){
      const w=2.59-i*i*.024,y=1.58+i*i*.034
      block(old,i,y*.5-.6,0,1.04,y+1,2*w-.34,0,0,i*.059)
      block(plank,i,y,0,1.06,.16,w*2,0,0,i*.059)
      for(const side of [-1,1]){
        for(let j=0;j<4;j++)block(j===3?gilt:j%2?old:plank,i,y-.87+j*.34,w*side,1.06,.31,.16,0,.03*i*side,i*.059)
        if(i%2&&rand()>.32)block(old,i,y+.36,w*side,.13,.76,.18)
      }
    }
    beam(old,[-5,2.2,0],[-10,5.6,0],.26)
    lamp(6,4.6,-1.13,1.35)
    for(const i of [-1,1]){
      const h=(i===1?12:8.7)*(a<0?.62:1)
      const slide=i*(a<0?3.4:1.42)
      const mast=[i*3+slide,h+2,0]
      beam(old,[i*3,1,0],mast,.206)
      for(const k of [-1,1]){
        beam(old,[i*6.8,3,k*1.05],mast,.029)
        beam(old,[i*2,1,k*2.3],mast,.031)
      }
      for(let j=0;j<=7;j++){
        const u=j/7,w=2.72-.29*u,cx=i*3+u*slide,y=3.48+u*(h-2.27)
        const z=.14+.65*sin(u*PI)
        beam(old,[cx-w-.28,y,z],[cx+w+.28,y,z],.067)
        if(j===7)continue
        const t=(h-2.27)/7
        const torn=rand()>.78
        block(a<0?0x883833:0xd7b788,cx+slide*.062,y+t*.5,z,w*(torn?1.53:1.9),t+.01,.092,0,0,-slide*.042)
        block(0xb44329,cx+slide*.062,y+t*.5,z-.073,.134,t+.06,.067)
      }
      block(0xbd3728,mast[0]-1.25,h+1.71,0,2.76,.46,.088,0,0,-.06)
      put('shard',light,mast[0],h+2,0,.18,.32,.18,0,0,0,true)
    }
  }
}
function sanctum(root,frame,steps,rand){
  for(const [x,z,s] of towers){
    const f=frame(x,ground(x,z),z,.38,s)
    const {post,put,block,beam}=f
    post(ink,0,-.46,0,4.16,7.1)
    for(let i=0;i<5;i++){
      const y=2.7+i*4.5,r=3.32-.37*i
      put('taper',tile,0,y+2.26,0,r,5,r)
      post(i%2?gilt:ink,0,y+.12,0,r*1.27,.63)
      post(0x5360a1,0,y-.24,0,r*1.25,.15)
      for(let j=0;j<8;j++){
        const a=tau*j/8,b=a+.58
        const p=[r*sin(a),y,r*cos(a)],q=[r*.88*sin(b),y+4.44,r*.88*cos(b)]
        beam(slate,p,q,.31)
        put('block',cyan,p[0],y+1,p[2],.16,1.45,.16,0,a,0,true)
      }
      if(i%2===0)roof(f,y+4,r+.78,0x333b5b)
    }
    post(ink,0,26.12,0,.66,2.1)
    for(let j=0;j<6;j++){
      const a=tau*j/6
      beam(gilt,[sin(a),25,cos(a)],[3*sin(a),30,3*cos(a)],.24)
    }
    put('shard',cyan,0,29,0,1.14,3.55,1.14,0,0,0,true)
    for(let j=0;j<2;j++)put('halo',cyan,0,29,0,3+j,3+j,3+j,.93+j*.78,.32,0,true)
  }
  const y=ground(15,50)
  const lightning=new T.G()
  root.add(lightning)
  const bolt=new T.g({color:0xc7faff})
  const mesh=new T.h(new T.k(.045,.13,1,4),bolt,37),unit=new T.O()
  const up=new T.V(0,1,0),a=new T.V(15,y+29,50),b=new T.V()
  for(let j=0;j<37;j++){
    if(j===25)a.set(15,y+29,50)
    b.copy(a)
    b.x+=rand()*5-2
    b.y+=rand()*2+.72
    b.z+=rand()*3-1
    unit.position.copy(a).lerp(b,.5)
    unit.scale.y=b.distanceTo(a)
    unit.quaternion.setFromUnitVectors(up,new T.V().subVectors(b,a).normalize())
    unit.updateMatrix()
    mesh.setMatrixAt(j,unit.matrix)
    a.copy(b)
  }
  lightning.add(mesh)
  steps.push(t=>{
    const u=cos(t*.93)
    lightning.visible=u>.984&&sin(t*63)>.04
  })
  // The eclipse in the sky is at infinity. Its shattered, touchable echo
  // stands on the cliff behind the final arena, with debris moving in depth.
  for(const [x,z,a,h] of pillars){
    const {post,put}=frame(x,ground(x,z),z,a)
    post(ink,0,-.87,0,1.18,3.2)
    put('taper',slate,0,h*.5,0,.87,h,.87)
    post(gilt,0,h-.28,0,.66,.16)
    put('shard',cyan,0,h+.44,0,.38,.97,.38,0,0,0,true)
  }
  const orbit=new T.G()
  orbit.position.set(0,36,111)
  orbit.rotation.y=-.09
  root.add(orbit)
  const shards=new T.h(new T.t(1,1,1),new T.z(),112)
  const sigils=new T.h(new T.t(1,1,1),new T.g({color:0xffbe7f}),112)
  orbit.add(shards,sigils)
  for(let j=0;j<112;j++){
    const i=j%56,k=j<56?0:1,a=tau*i/56+.16*k
    const broken=(i>10&&i<16)||(i>32&&i<39)||i%13===0
    const d=broken?rand()*6:0
    const r=12+k*3+d
    unit.position.set(r*cos(a),r*sin(a),k*1.61+d)
    unit.rotation.set(d*.47,d*.43,a+.16*d)
    unit.scale.set(k?.71:1.7,broken?.46:1.21+k*.41,1.23+k*.62)
    unit.updateMatrix()
    shards.setMatrixAt(j,unit.matrix)
    shards.setColorAt(j,new T.C(j%4===0?gilt:tile))
    unit.scale.set(j%7===0?3:.29,k?.97:.56,2.04)
    unit.updateMatrix()
    sigils.setMatrixAt(j,unit.matrix)
  }
  for(let i=0;i<21;i++){
    const a=i*2.4,r=22+rand()*18
    const f=frame(r*cos(a),24+rand()*17,109+sin(a)*9,a,.77+rand()*1.49,.58-rand())
    f.put('shard',slate,0,0,0,1.12,2.36,1.25,0,0,a)
    f.block(ink,0,1.12,0,2.42,.69,2.24)
    f.block(gilt,0,1.39,0,2.43,.082,2.25)
  }
  steps.push(t=>{
    orbit.position.y=36+.72*sin(t*.51)
    orbit.rotation.z=t*.023
    orbit.rotation.x=sin(t*.31)*.16
  })
}

// Two continuous ridgelines, built as perturbed contours rather than a row
// of individual peaks. Keep a saddle open above the far side of the plateau.
function ridges(root,rand){
  const xyz=[],rgb=[],indices=[],n=256
  const c=new T.C(),base=new T.C(0x36314b),cliff=new T.C(0x554a64),ridge=new T.C(0x96818a)
  for(let layer=0;layer<2;layer++){
    const start=xyz.length/3
    for(let j=0;j<n;j++){
      const a=j*tau/n,v=a+.72*layer
      const horizon=1-.72*Math.max(0,cos(a),cos(a+.71))**16
      const h=(29+16*layer+7*cos(8*v)+7*cos(19*v)+5*sin(41*v)+rand()*4)*horizon
      const foot=121+layer*36+sin(v*8)*6
      for(let k=0;k<=6;k++){
        const step=k/6
        const d=foot+step*(24+7*sin(a*27))+rand()*4
        const b=a+(1-step)*.041*sin(v*6)
        const y=-3+(h+4)*step+3.4*sin(26*v+k*.92)
        xyz.push(sin(b)*d,y,cos(b)*d)
        c.copy(base).lerp(cliff,step).lerp(ridge,Math.max(0,(step-.65)*2.2))
        c.multiplyScalar(.75+.6*rand())
        rgb.push(c.r,c.g,c.b)
        if(k){
          const prev=start+j*7+k,next=start+((j+1)%n)*7+k
          indices.push(prev-1,prev,next,next,next-1,prev-1)
        }
      }
    }
  }
  const geo=new T.B()
  geo.setAttribute('position',new T.o(xyz,3))
  geo.setAttribute('color',new T.o(rgb,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mesh=new T.c(geo,new T.z({vertexColors:true,side:T.D,flatShading:true}))
  mesh.name='叠嶂'
  root.add(mesh)
}
