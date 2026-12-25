// Costume trims: fixed woven gorgets on two of the sculpts and two spring-driven
// panels hanging from the belt. All additions use the same lit material family.
import {B as Geometry,o as Attribute,c as Mesh,M as Standard,V as Vec,D as DoubleSide,C as Color} from '../l-BkoRo2O1y41P.js'
const {sin,cos,PI,abs,min,max,exp}=Math,TAU=PI*2
const clamp=x=>min(1,max(0,x))
const smooth=x=>(x=clamp(x))*x*(3-2*x)
const segment=new Vec(),offset=new Vec(),nearest=new Vec()
function capsule(point,a,b,r,behind){
 segment.subVectors(b,a);const t=clamp(offset.subVectors(point,a).dot(segment)/max(1e-7,segment.lengthSq()))
 nearest.copy(a).addScaledVector(segment,t);offset.subVectors(point,nearest)
 const length=offset.length();if(length<r){if(length<1e-5)offset.copy(behind);point.copy(nearest).addScaledVector(offset.normalize(),r)}
}
const suit=[
 // lengths, top and lower widths, spread, palette, helm trim
 [.54,.445,.029,.046,.22,'#39253d','#935071','#efbc88'],
 [.68,.59,.04,.06,.239,'#415f9e','#b5e0f8','#f6e9bc'],
 [.724,.546,.056,.100,.227,'#541129','#d43323','#ffb955'],
 [.62,.742,.028,.049,.156,'#103332','#21716b','#cca166']
]
function gorget(id,chest){
 if(id!==1&&id!==3)return null
 const geo=new Geometry(),vs=[],cs=[],ix=[],N=64, king=id===3
 const brass=king?'#c18c4b':'#e7e7ea',dark=king?'#17252a':'#374873',line=king?'#33494b':'#839fd6'
 const a=king?.070:.047,b=king?.406:.386,height=king?.042:.033
 function put(x,y,z,col){vs.push(x,y,z);cs.push(...new Color(col).toArray())}
 const rings=[[0,1.21,dark],[.072,1.166,brass],[.106,1.139,brass],[.128,1.114,dark],[.195,1.09,line],[.694,1.013,dark],[.725,1.02,brass],[.747,1.02,brass],[.765,1.01,dark],[.913,1.004,dark],[.945,1.024,brass],[1,1.021,brass],[.997,.966,line],[.94,.895,dark],[.78,.757,dark]]
 for(const [i,[t,m,c]] of rings.entries()){
   for(let j=0;j<N;j++){
     const k=TAU*j/N,f=cos(k),r=a*m
     const y=b+t*height-(king?.044:.008)*Math.pow(max(0,f),6)+.002*sin(k*4+.5)
     put(r*sin(k),y,(king?.013:.001)+r*f*(king?1.094:1.022),c)
     const n=i*N+j,p=i*N+(j+1)%N
     if(i)ix.push(n-N,p-N,n,n,p-N,p)
   }
 }
 const top=vs.length/3,h=king?.425:.397,z=king?.104:.063,d=king?.016:.011
 for(let i=0;i<3;i++)for(let j=0;j<4;j++){
   const r=d*[1,.72,.56][i],k=j*PI/2
   put(sin(k)*r,h+cos(k)*r*1.4,z-.012+.003*i,[brass,line,king?'#449485':'#3f78ad'][i])
   const n=top+4*i+j,p=top+4*i+(j+1)%4
   if(i)ix.push(n-4,n,p,p,p-4,n-4)
 }
 put(0,h+d*.24,z+.001,king?'#95dac2':'#c9fbff')
 for(let j=0;j<4;j++)ix.push(top+8+j,top+12,top+8+(j+1)%4)
 geo.setAttribute('position',new Attribute(vs,3));geo.setAttribute('color',new Attribute(cs,3));geo.setIndex(ix);geo.computeVertexNormals()
 const mat=new Standard({vertexColors:true,metalness:.33,roughness:.39,side:DoubleSide})
 const item=new Mesh(geo,mat);item.name='Woven collar';item.receiveShadow=true;chest.add(item)
 return item
}
const embroidery=/*glsl*/`
  vec2 t=seal;
  float u=abs(t.x),v=t.y;
  float w=clamp(fwidth(u)+fwidth(v),.004,.35);
  float bound=smoothstep(.846-w,.873+w,u)*(1.-smoothstep(.945-w,.98+w,u));
  float piping=1.-smoothstep(.008,.012+w,abs(u-.744));
  float strip=abs(v-.757);
  float arrow=abs(strip*11.+u*1.68-1.);
  float mark=1.-smoothstep(.03,.057+2.*w,arrow);
  float repeatY=fract(7.5*v);
  float brocade=abs(abs(repeatY-.5)+.73*u-.55);
  float stitch=(1.-smoothstep(.009,.028+w,brocade))*(1.-smoothstep(.36,.68,v));
  float barb=abs(fract(v*12.+u*.815)-.5);
  float quill=(1.-smoothstep(.012,.067+w,barb))*smoothstep(.33,.71,v)*(1.-smoothstep(.6,.76,v))*(1.-smoothstep(.61,.8,u));
  float feather=(1.-smoothstep(.025,.05+w,u))*smoothstep(.16,.56,v)*(1.-smoothstep(.72,.80,v));
  float hem=1.-smoothstep(.004,.008+.11*w,abs(v-.952));
  float enameled=1.-smoothstep(.25,.29+w,u+strip*5.);
  float cutoff=1.-smoothstep(.09,.34,w);
  float gold=clamp(bound+cutoff*(piping*.87+mark+feather*.76+hem+.64*quill+stitch*.21),0.,1.);
  diffuseColor.rgb=mix(threadA,threadB,.14+.75*v*v+.085*sin(11.*t.x+v*4.));
  diffuseColor.rgb=mix(diffuseColor.rgb,edgeColor,gold);
  diffuseColor.rgb+=enameled*edgeColor*.59;
  totalEmissiveRadiance+=gold*edgeColor*.125+diffuseColor.rgb*.073;
`
export function makeTrain(id,body,hip,chest,legs){
  const collar=gorget(id,chest)
  const [long,short,w0,w1,spread,A,B,C]=suit[id]
  const geo=new Geometry(),N=23,M=10,uv=[],idx=[]
  const panels=[]
  for(const sign of [-1,1]){
    const off=uv.length/2
    const links=[]
    for(let i=0;i<=N;i++){
      links.push({th:.36,tw:0,w:0,dw:0})
      for(let j=0;j<=M;j++){
        const n=off+i*(M+1)+j
        uv.push(j*2/M-1,i/N)
        if(j&&i)idx.push(n-M-2,n-M-1,n,n-M-2,n,n-1)
      }
    }
    panels.push({sign,links,length:sign<0?long:short})
  }
  const attr=new Attribute(new Float32Array(uv.length*3/2),3)
  geo.setAttribute('position',attr);geo.setAttribute('uv',new Attribute(uv,2));geo.setIndex(idx)
  const mat=new Standard({roughness:.64,metalness:.09,side:DoubleSide})
  mat.customProgramCacheKey=()=> 'v28-jacquard'
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{threadA:{value:new Color(A)},threadB:{value:new Color(B)},edgeColor:{value:new Color(C)}})
    s.vertexShader='varying vec2 seal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nseal=uv;')
    s.fragmentShader='varying vec2 seal; uniform vec3 threadA,threadB,edgeColor;\n'+s.fragmentShader.replace('#include <color_fragment>',embroidery)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.657,.34,gold);')
  }
  const mesh=new Mesh(geo,mat);mesh.name='Court silk';mesh.frustumCulled=false;mesh.receiveShadow=true;body.add(mesh)
  const p=new Vec(),vertex=new Vec(),behind=new Vec(0,0,-1)
  const localLegs=legs?.map(leg=>[new Vec(),new Vec(),new Vec()])
  let settle=false
  function tick(dt,time,a,go,speed,spin,phase){
    if(dt<=0&&settle)return
    if(collar&&id===3){
      const phase=clamp(a.phase||0),attack=['heavy','light','skill'].includes(a.state)?sin(phase*PI)**2:0
      const hurt=a.state==='hurt'?sin(phase*PI)**2:0,roll=a.state==='dodge'?sin(phase*PI)**2:0,clear=max(attack,hurt,.75*roll)
      collar.position.z=.034*clear;collar.position.y=-.018*clear
    }
    const swing=go*clamp(speed/6.25),act=['heavy','light','skill'].includes(a.state)?sin((a.phase||0)*PI)**2:0
    const stow=['dodge'].includes(a.state)?smooth((a.phase||0)*5)*smooth((1-(a.phase||0))*5):0
    const dead=a.state==='dead'?smooth((a.phase||0)*2):0
    const steps=max(1,Math.ceil(min(.075,dt)*100)),h=min(.075,dt)/steps
    if(localLegs&&id===3&&dead>.2){
      body.updateWorldMatrix(true,true)
      for(let k=0;k<legs.length;k++)for(const [index,bone] of [legs[k].thigh,legs[k].calf,legs[k].ankle].entries()){
        vertex.setFromMatrixPosition(bone.matrixWorld);localLegs[k][index].copy(body.worldToLocal(vertex))
      }
    }
    let n=0
    for(const {sign:s,links,length} of panels){
      const yaw=hip.rotation.y
      p.set(s*(id===2?.068:.092),.059,-.063).applyQuaternion(hip.quaternion).add(hip.position)
      const rootX=p.x
      for(let i=0;i<=N;i++){
        const f=i/N,m=links[i],wave=time*2.53+s*1.56-4.85*f
        const draft=swing*(.91+.058*sin(phase*TAU+wave))
        const rear=.113+.062*sin(wave)+.78*exp(-f*9.1)+draft+.196*act
        const cross=-.105*spin+.087*sin(wave*1.27)+.084*sin(wave+phase*TAU)*swing-.24*yaw*act
        const k=31-18*f
        for(let j=0;j<steps;j++){
          if(!settle){m.th=rear;m.tw=cross}
          m.w+=(k*k*(rear-m.th)-1.38*k*m.w)*h;m.th+=h*m.w
          m.dw+=(k*k*(cross-m.tw)-1.18*k*m.dw)*h;m.tw+=h*m.dw
        }
        if(i){
          const sz=length/N*(1-.67*stow)
          p.z-=sz*sin(m.th);p.y-=sz*cos(m.th);p.z-=.16*dead*f
          if(p.y<.056)p.y=.056
          if(stow<.1)p.z=min(p.z,hip.position.z-.059-.123*smooth(f*4))
          p.x+=sz*sin(m.tw)*.68
        }
        const rail=s*(.015+spread*(1-exp(-2.08*f))-.055*smooth(1.7*f))
        const center=p.x+rail+.014*sin(8*f+wave)*f
        const width=(w0+(w1-w0)*sin(f*PI*.83))*(1-.67*smooth((f-.76)/.24))
        const twist=.26*s+.26*f*sin(wave)+.29*m.tw
        for(let j=0;j<=M;j++){
          const u=2*j/M-1
          const fold=(.005+.008*f)*sin(5.92*u+3.6*f+wave*.42)
          const z=fold+width*sin(twist)*u+.021*u*u
          const cut=.057*(1-abs(u-.13*s))*smooth((f-.82)/.18)
          const height=max(.045,p.y-sin(m.th)*z-cut*cos(m.th))
          vertex.set(center+width*u*cos(twist),height,p.z+cos(m.th)*z-cut*sin(m.th))
          if(localLegs&&dead>.2)for(const leg of localLegs){
            capsule(vertex,leg[0],leg[1],.096,behind);capsule(vertex,leg[1],leg[2],.076,behind)
          }
          attr.setXYZ(n++,vertex.x,vertex.y,vertex.z)
        }
      }
    }
    attr.needsUpdate=true;geo.computeVertexNormals();settle=true
  }
  return {tick,dispose(){for(const item of [mesh,collar])if(item){item.removeFromParent();item.material.dispose();item.geometry.dispose()}}}
}
