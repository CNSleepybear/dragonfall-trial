import * as T from '../l-BkoRo2O1y41P.js'
import {ground,trees,rocks,towers,shrines,wrecks,pillars,gates,bridges,stream,rng} from './land44-ground.js'
import {sightline,nearClip} from './land44-earth.js'
import {relicSurface} from './land45-surfaces.js'
import {ridges,orrery} from './land46-ranges.js'
const {sin,cos,PI}=Math,tau=PI*2

// As in the three watch realms, bake these reference frames into instances
// once. Quadrants let the camera cull dense distant groves independently.
export function atelier(root,depth,ctx){
  const {clock}=ctx
  const unit={
    block:new T.t(1,1,1), post:new T.k(1,1,1,10), taper:new T.k(.62,1,1,6),
    spire:new T.u(1,1,6), roof:new T.k(.41,1,1,4,1,false,Math.PI/4),
    shard:new T.a8(1,0), bough:new T.a8(1,1), halo:new T.aa(1,.022,4,40)
  }
  const lights=[]
  const stone=sightline(new T.z(),depth), emit=nearClip(new T.g()), batches=new Map()
  const leaves=leafMaterial(clock,depth,ctx.rich)
  relicSurface(stone,ctx)
  // Bend the outline into each crown. A small bowl of foliage presents
  // a continuous silhouette even at grazing angles.
  unit.spray=ctx.rich?crownSpray():new T.n(2,2)
  unit.limb=new T.k(.51,1,1,5,1,true)
  unit.canvas=new T.n(1,1,8,3)
  unit.silk=new T.n(1,1,7,16)
  const silk=silkMaterial(clock,depth), sail=sailMaterial(clock,depth)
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
      put(c===bark?'limb':'taper',c,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,w,l,w,new T.a1().setFromUnitVectors(up,d.normalize()))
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
      const mesh=new T.h(unit[shape],glow?emit:shape==='spray'?leaves:shape==='silk'?silk:shape==='canvas'?sail:stone,items.length)
      items.forEach(([m,c],i)=>{
        mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)
        if(!glow)ctx.shade.bake(shape,m)
      })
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

function crownSpray(){
  const geo=new T.B(),positions=[0,0,.38],uv=[.5,.5],indices=[]
  // A radial fan avoids the conspicuous diagonal fold through a square grid.
  for(let j=0;j<12;j++){
    const a=j*tau/12,x=1.09*cos(a),y=1.09*sin(a)
    positions.push(x,y,-.12+.09*sin(3*a)+.06*cos(5*a))
    uv.push(.5+.5*x,.5+.5*y)
    indices.push(0,j+1,(j+1)%12+1)
  }
  geo.setAttribute('position',new T.o(positions,3))
  geo.setAttribute('uv',new T.o(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// Draw individual serrated leaves onto a spray. The visible edge stays porous
// against the sky rather than forming the silhouette of a solid polyhedron.
function leafMaterial(clock,depth,rich){
  const canvas=document.createElement('canvas'),rand=rng(511)
  canvas.width=canvas.height=rich?512:256
  const ctx=canvas.getContext('2d')
  if(!rich)ctx.scale(.5,.5)
  ctx.translate(256,256)
  for(let i=0;i<59;i++){
    const a=i*2.4,l=133+rand()*93
    ctx.save();ctx.rotate(a)
    for(let j=0;j<54;j++){
      const u=Math.sqrt(rand()),v=rand()-.5
      ctx.save()
      ctx.translate(l*u,v*60+Math.sin(u*5)*11)
      ctx.rotate(v*3.2)
      const size=.43+rand()*.64
      ctx.scale(size,size)
      const bright=Math.round(62+u*80+rand()*112)
      ctx.fillStyle='rgb('+[bright,bright,bright].join(',')+')'
      ctx.beginPath()
      ctx.moveTo(-4,0);ctx.lineTo(3,-7);ctx.lineTo(6,-2)
      ctx.lineTo(12,-5);ctx.lineTo(8,-1);ctx.lineTo(16,0)
      ctx.lineTo(9,2);ctx.lineTo(12,5);ctx.lineTo(2,4);ctx.fill()
      ctx.restore()
    }
    ctx.restore()
  }
  const mat=new T.z({map:new T.a7(canvas),alphaTest:.34,side:T.D})
  mat.onBeforeCompile=s=>{
    s.uniforms.clock=clock
    s.vertexShader='uniform float clock;varying vec2 crown;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 branch=(instanceMatrix*vec4(position,1.)).xyz;
      float wave=sin(branch.x*.52+branch.z*.63-clock*2.4);
      float loose=dot(position.xy,position.xy)*.5;
      transformed.x+=(.018+.055*loose)*wave;
      transformed.y+=.043*loose*cos(clock*3.+branch.y);
      crown=vec2(branch.y-instanceMatrix[3].y,branch.x*.47+branch.z*.92);
    `)
    s.fragmentShader='varying vec2 crown;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float warm=smoothstep(-.68,.96,crown.x+.29*sin(crown.y));
      float fringe=smoothstep(.2,.48,length(vMapUv-.5));
      vec3 scatter=vec3(1.45,1.14,.7)*diffuseColor.rgb;
      outgoingLight=outgoingLight*.36+scatter*(.27+warm*.71+fringe*.36);
      outgoingLight+=vec3(.98,.54,.19)*fringe*warm*diffuseColor.r*.43;
      #include <opaque_fragment>
    `)
  }
  return sightline(mat,depth)
}

function sailMaterial(clock,depth){
  const mat=new T.z({side:T.D})
  mat.customProgramCacheKey=()=>'sail-folds-45'
  mat.onBeforeCompile=s=>{
    s.uniforms.wind=clock
    s.vertexShader='uniform float wind;varying vec2 woven;varying float fold;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      woven=uv;
      float billow=sin(uv.y*3.14159);
      float breath=sin(wind*1.81+instanceMatrix[3].z*.42);
      float crease=cos(uv.x*37.+uv.y*2.8);
      fold=.81+.15*crease+.12*billow;
      transformed.z+=billow*(.149+.071*breath+.057*crease);
    `)
    s.fragmentShader='varying vec2 woven;varying float fold;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float seam=abs(woven.x-.5);
        float tear=fract(sin(floor(woven.y*19.))*318.);
        if(seam>.465+.035*tear)discard;
        if(min(abs(seam-.39),seam)<.015)diffuseColor.rgb=vec3(.34,.061,.034);
        float fleck=fract(sin(dot(floor(woven*vec2(280.,83.)),vec2(.23,.51)))*433.4);
        diffuseColor.rgb*=fold*(.79+fleck*.38)*(.43+.57*smoothstep(.0,.16,woven.y));
      `)
  }
  return sightline(mat,depth)
}

// Cloth is pinned along the top seam, so both the hem and its projected
// folds can stream independently from either side of the lintel.
function silkMaterial(clock,depth){
  const mat=new T.z({side:T.D})
  mat.customProgramCacheKey=()=>'silk-votive-45'
  mat.onBeforeCompile=s=>{
    s.uniforms.hour=clock
    s.vertexShader='uniform float hour;varying vec2 weave;varying float drape;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      weave=uv;
      float wind=hour*2.6+instanceMatrix[3].x*2.24+instanceMatrix[3].z*.5;
      float loose=pow(1.-uv.y,1.78);
      float crest=sin(uv.y*7.+wind);
      float pleat=uv.x*16.+sin(uv.y*6.+wind);
      drape=.76+.27*cos(pleat+.51)+.13*crest;
      transformed.x+=loose*(.52+.36*crest);
      transformed.z+=.069*sin(pleat)+loose*(.51+.23*cos(uv.y*9.+wind));
      transformed.y+=.04*loose*sin(uv.x*6.+wind);
    `)
    s.fragmentShader='varying vec2 weave;varying float drape;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float grain=fract(sin(dot(floor(weave*vec2(94.,332.)),vec2(72.1,43.7)))*4151.84);
        float fray=fract(sin(floor(weave.x*37.)*7.9)*45.1);
        if(weave.y<.19*fray*fray+.03*grain)discard;
        vec2 uvSeal=vec2(abs(weave.x-.5),abs(weave.y-.61)*4.4);
        float diamond=uvSeal.x+uvSeal.y;
        float band=min(abs(uvSeal.x-.422),abs(uvSeal.x-.366)*1.63);
        float seam=min(abs(diamond-.34),abs(diamond-.24)*2.);
        float crest=min(abs(length(uvSeal)-.11),min(uvSeal.x,uvSeal.y)+smoothstep(.11,.38,diamond));
        float stamp=1.-smoothstep(.007,.026,min(band,min(seam,crest)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.51,.128),stamp*(.74+.25*grain));
        diffuseColor.rgb*=drape*(.8+.43*grain)*(.35+.65*smoothstep(.03,.4,weave.y));
      `)
  }
  return sightline(mat,depth)
}

const bark=0x3e3036,gilt=0xd09c57,lacquer=0x752e27,ink=0x302e39,
  tile=0x3a3749,light=0xffbc54,slate=0x514860,cyan=0x94efff
function woodland(frame,rand){
  for(const [x,z,s,a] of trees){
    const {beam,put}=frame(x,ground(x,z),z,a,s)
    const maple=x<0&&z<23
    const leaf=maple?[0x7c2925,0xcd4624,0xcd672c,0x9d3528]:
      z<0?[0xbc852f,0xa85a26,0xce9439,0xb06c35]:[0x3f625e,0x719272,0x54777a,0x6aa17c]
    beam(bark,[0,-.44,0],[.35,3.3,.2],.38)
    beam(bark,[.35,3.3,.2],[-.41,5.5,0],.245)
    for(let k=0;k<3;k++){
      const dir=a+k*tau/3
      beam(bark,[.09,.91,0],[cos(dir)*1.16,-.17,sin(dir)*1.16],.17)
    }
    for(let j=0;j<7;j++){
      const u=j*2.4,L=2.15+rand(),dx=cos(u)*L,dz=sin(u)*L
      const h=j*.46+3.55+.86*rand()
      const fork=[dx*.64,h-.93,dz*.64],end=[dx*.98,h-.06,dz*.98]
      beam(bark,[.23-.08*j,1.91+j*.49,.11],fork,.145)
      beam(bark,fork,end,.088)
      beam(bark,fork,[dx*.87+.27*dz,h+.03,dz*.87-.27*dx],.059)
      for(let n=0;n<4;n++){
        const f=[.48,.87,1.09,.86][n],w=[.02,-.24,.08,.29][n]
        const L=[1.83,1.63,1.38,1.51][n]
        const tilt=[-.92,-.45,-.78,-.36][n]
        const tint=leaf[Math.floor(rand()*4)]
        put('spray',tint,dx*f+dz*w,h+.13*n-.17,dz*f-dx*w,L*1.21,L,1.22,tilt,u+n*1.68,sin(j+n)*.4)
      }
    }
  }
  for(const [x,z,r,a] of rocks){
    const {put}=frame(x,ground(x,z)-.18,z,a,r)
    put('bough',z>25?0x4d495c:0x6b6060,0,.22,0,1.18,1.1,.96,.29,a,.21)
    put('shard',z>25?0x68657a:0x827361,.68,.57,.12,.88,.69,.89,.14,1,.31)
  }

}
export function architecture(root,frame,steps,ctx){
  const rand=rng(84119)
  ridges(root,ctx)
  woodland(frame,rand)
  portals(frame)
  palace(frame)
  fleet(frame,rand)
  sanctum(root,frame,steps,rand)
  orrery(root,steps,ctx)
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
    // Bracket consoles, bronze ridge hinges and pierced railings.
    block(gilt,d*r*.74,y-.38,k*r*.74,1.13,.11,.63)
    block(lacquer,d*r*.74,y-.52,k*r*.74,.56,.19,.92)
    block(gilt,d*r*.74,y-.65,k*r*.74,.34,.11,.45)
    block(ink,d*r*.92,y-.23,k*r*.92,.26,.84,.26,0,0,d*.58)
    block(gilt,d*r*.92,y-.56,k*r*.92,.24,.28,.24,0,0,.74)
    for(let j=0;j<4;j++){
      const off=(.18+.21*j)*r
      block(slate,d*off,y-.12,k*r*.97,.13,.19,.36)
      block(slate,d*r*.97,y-.12,k*off,.36,.19,.13)
    }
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
      post(slate,h,.08,0,.64,.28)
      post(gilt,h,.29,0,.522,.061)
      post(slate,h,.74,0,.526,.18)
      post(gilt,h,1.22,0,.384,.074)
      post(ink,h,1.04,0,.373,.28)
      for(let j=0;j<8;j++){
        const angle=j*tau/8
        block(gilt,h+.381*sin(angle),1.04,.381*cos(angle),.073,.094,.038,0,angle,.78)
      }
      block(gilt,h,5.75,-.336,.03,.57,.04)
      block(finish,5.12*k,5.78,0,2.36,.16,.32,0,0,.08*k)
      block(gilt,5.87*k,5.85,0,.085,.24,.4)
      put('silk',k>0?0x922b21:0x802723,5.17*k,3.48,-.061,.94,4.46,1)
      put('silk',0x782023,5.86*k,4.13,-.083,.237,3.23,.42)
      for(let j=0;j<4;j++){
        const u=4.92+j*.36
        block(gilt,u*k,6.76+.083*j,-.422,.054,.27,.068,0,0,k*.16)
      }
      for(let j=0;j<3;j++){
        block(j===1?gilt:ink,h,5.92+.19*j,0,.86+j*.41,.14,.86+j*.1)
        block(finish,h,5.66+.32*j,0,.3,.18,1.54+j*.16)
        block(gilt,h,5.66+.32*j,-.78-j*.08,.15,.1,.072)
      }
      block(gilt,h,2.83,-.334,.27,.055,.05)
      block(gilt,h,3.21,-.334,.03,.76,.05)
      block(gilt,h,3.57,-.334,.13,.13,.05,0,0,.785)
      put('halo',gilt,h,3.57,-.332,.22,.22,.65)
      block(gilt,k*6.27,7.22,0,.18,.97,.19,0,0,-k*.63)
      post(gilt,k*6.59,7.58,0,.117,.53)
      put('shard',light,k*6.59,7.92,0,.086,.22,.095,0,0,0,true)
      for(const y of [.74,1,4.96,6.1,6.43])post(gilt,h,y,0,.382,.104)
      block(finish,h,5.21,0,.41,2.57,.41,0,0,-k*.76)
      beam(ink,[3*k,6.1,0],[3*k,4.47,0],.038)
      lamp(3*k,4.19,0,1.52)
      for(let j=-1;j<=1;j++)post(gilt,3*k,4.19+j*.19,0,.384,.022)
      for(let j=-1;j<=1;j++)beam(0xa73220,[3*k,3.53,0],[3*k+.08*j,2.88+j*.13,.075],.032)
      for(let j=0;j<12;j++){
        const u=k*(j+.5)*.31
        block(gilt,u,6.22,-.29,.058,.43,.06,0,0,.55*k)
        block(ink,u,6.79,-.59,.141,.18,.38)
      }
      for(const j of [0,1]){
        const y=6.54+.32*j
        block(j?ink:finish,5.07*k,y+.225,0,2.67,.28+.15*j,.74+.51*j,0,0,k*.18)
        post(gilt,6.35*k,y+.49,0,.167,.39)
      }
    }
    block(finish,0,5.12,0,10.54,.34,.43)
    block(finish,0,6.54,0,7.96,.37,.74)
    block(ink,0,6.91,0,7.99,.44,1.25)
    for(const h of [5.03,5.19])block(gilt,0,h,-.228,9.74,.037,.048)
    block(gilt,0,6.63,-.38,7.9,.047,.059)
    block(gilt,0,7.12,-.42,8,.049,.12)
    block(gilt,0,5.93,-.27,1.05,1.45,.35)
    for(const sign of [-1,1]){
      block(gilt,.38*sign,5.96,-.54,.029,1.17,.044)
      block(gilt,0,5.96+.566*sign,-.54,.76,.03,.044)
      block(gilt,.91*sign,5.77,0,.93,.076,.073,0,0,sign*.66)
    }
    put('halo',gilt,0,5.98,-.55,.337,.337,.67)
    put('halo',gilt,0,7.51,0,.49,.49,1)
    put('shard',light,0,7.51,0,.112,.31,.124,0,0,0,true)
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
        put('canvas',a<0?0x883833:0xd7b788,cx+slide*.062,y+t*.5,z,w*(torn?1.53:1.9),t+.01,.91,0,0,-slide*.042)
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
  // The last arena is framed with paired votive pillars.
  for(const [x,z,a,h] of pillars){
    const {post,put}=frame(x,ground(x,z),z,a)
    post(ink,0,-.87,0,1.18,3.2)
    put('taper',slate,0,h*.5,0,.87,h,.87)
    post(gilt,0,h-.28,0,.66,.16)
    for(const u of [.43,1.05,h-.73]){
      post(ink,0,u,0,u<1.11?1.18:.84,.21)
      post(gilt,0,u+.13,0,u<1.11?1.08:.78,.068)
    }
    put('halo',gilt,0,h+.46,0,1.04,1.04,1.65)
    for(const k of [-1,1]){
      put('block',gilt,k*.28,h*.49,-.624,.053,h*.42,.072)
      put('block',cyan,k*.28,h*.48,-.697,.038,h*.18,.071,0,0,0,true)
    }
    put('shard',cyan,0,h+.44,0,.38,.97,.38,0,0,0,true)
  }
}
