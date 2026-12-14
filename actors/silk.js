import {B as Geometry,o as Attribute,c as Mesh,M as Standard,V as V,D as DoubleSide} from '../l-BkoRo2O1y41P.js'
import {brocade} from './brocade.js'
const {sin,cos,exp,min,max,abs,hypot,PI}=Math
const clamp=x=>min(1,max(0,x))
const fade=x=>(x=clamp(x))*x*(3-2*x)
// Warp, weft, bias and bend constraints. Every render vertex is a particle.
// Intrinsic lengths stay constant during dodges, including along the embroidered edges.
const N=18,M=6,R=M+1,SCALE=1/120
function panel(s,L){
  const p=[],edges=[]
  function add(i,j,alpha){
    const a=p[i],b=p[j]
    edges.push({a,b,tether:alpha===1.7e-6,len:a.rest.distanceTo(b.rest),alpha,lambda:0})
  }
  for(let i=0;i<=N;i++)for(let j=0;j<=M;j++){
    const u=i/N,r=(j-M*.5)/(M*.5),k=p.length
    const width=.047+.036*sin(PI*u*.91)-.012*fade((u-.774)/.226)
    const fall=L*u+.063*(1.-abs(r-.14*s))*fade((u-.765)/.235)
    const rest=new V(r*width,-fall,.011*sin(4.62*r+u*1.43*s)*(.33+.67*u))
    p.push({u,r,rest,x:new V(),old:new V(),pin:new V(),last:new V(),aim:new V(),mass:i?(i===N?.76:1):0})
    if(j)add(k-1,k,1.5e-7)
    if(i)add(k-R,k,2.5e-8)
    if(i&&j){add(k-R-1,k,1.55e-6);add(k-R,k-1,1.55e-6)}
    if(i>1)add(k-2*R,k,6.2e-5)
    if(j>1)add(k-2,k,8.1e-5)
  }
  // Coarse tethers transmit tension from the waistband down the full length.
  for(let i=3;i<=N;i++)for(let j=0;j<R;j++)add(j,i*R+j,1.7e-6)
  return {s,p,edges,L}
}
const delta=new V(),direction=new V(),seg=new V(),q=new V()
function collide(v,a,b,ra,rb,behind){
   seg.subVectors(b,a)
   const u=clamp(q.subVectors(v,a).dot(seg)/max(1e-7,seg.lengthSq()))
   q.addScaledVector(seg,-u)
   const radius=ra+(rb-ra)*u,len=q.lengthSq()
   if(len<radius*radius){
      if(len<1.e-10)q.copy(behind)
      v.copy(a).addScaledVector(seg,u).addScaledVector(q,radius/max(.0001,q.length()))
      return 1
   }
   return 0
}
export function makeSilk(body,hip,legs,root){
 const strips=[panel(-1,.718),panel(1,.60)],geo=new Geometry(),idx=[],uv=[]
 const joints=legs.map(()=>[new V(),new V(),new V()])
 for(const tab of strips){
   const start=uv.length/2
   for(let i=0;i<=N;i++)for(let j=0;j<=M;j++){
     const k=start+i*(M+1)+j
     uv.push(tab.s>0?j/M:1-j/M,i/N)
     if(i&&j)idx.push(k-M-2,k-M-1,k,k-M-2,k,k-1)
   }
 }
 const attr=new Attribute(new Float32Array(uv.length/2*3),3)
 geo.setAttribute('position',attr);geo.setAttribute('uv',new Attribute(uv,2));geo.setIndex(idx)
 const map=brocade()
 const mat=new Standard({map,roughness:.59,metalness:.084,side:DoubleSide})
 mat.customProgramCacheKey=()=> 'jy-embroidered-silk'
 mat.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float goldThread=smoothstep(.09,.43,diffuseColor.g);
    float fine=sin(vMapUv.y*1749.+vMapUv.x*28.);
    float rib=1.-smoothstep(.26,3.12,fwidth(vMapUv.y)*1749.);
    diffuseColor.rgb*=1.+.119*fine*rib;
    totalEmissiveRadiance+=diffuseColor.rgb*(.08+.154*goldThread);
  `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.641,.325,goldThread);')
    .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(.05,.415,goldThread);')
 }
 const mesh=new Mesh(geo,mat);mesh.name='Court silk';mesh.receiveShadow=true;mesh.frustumCulled=false;body.add(mesh)
 const local=body.matrixWorld.clone(),origin=new V(),past=new V(),belt=new V(),vel=new V(),move=new V()
 const out=new V(),up=new V(),behind=new V(),rootPoint=new V(),tmp=new V(),blow=new V()
 const previous=legs.map(()=>[new V(),new V(),new V()])
 const sampled=legs.map(()=>[new V(),new V(),new V()])
 let warm=false,priorH=SCALE,clock=0
 const record=mesh.userData.solver37={particles:strips.length*R*(N+1),contacts:0,strain:0,steps:0}
 function tick(dt,t,a,go,speed,spin,phase){
   body.updateWorldMatrix(true,true)
   local.copy(body.matrixWorld).invert()
   origin.setFromMatrixPosition(body.matrixWorld)
   if(dt<=0&&warm&&origin.distanceToSquared(past)<1.e-8)return
   const reset=!warm||dt>.13||t<clock||origin.distanceToSquared(past)>1.21
   if(reset)past.copy(origin)
   const frame=dt>0?min(.0833333,dt):1/60,steps=max(1,Math.ceil(frame/SCALE-1.e-6)),h=frame/steps
   record.steps=steps;record.contacts=0;record.strain=0
   const scale=body.matrixWorld.getMaxScaleOnAxis()
   const floor=rootPoint.setFromMatrixPosition(root.matrixWorld).y+.022
   out.set(1,0,0).transformDirection(body.matrixWorld)
   behind.set(0,0,-1).transformDirection(body.matrixWorld)
   up.set(0,1,0).transformDirection(body.matrixWorld)
   vel.subVectors(origin,past).multiplyScalar(1/frame).clampLength(0,8.3)
   move.subVectors(origin,past).multiplyScalar(1/steps)
   for(let k=0;k<legs.length;k++){
     const leg=legs[k]
     joints[k][0].setFromMatrixPosition(leg.thigh.matrixWorld)
     joints[k][1].setFromMatrixPosition(leg.calf.matrixWorld)
     joints[k][2].setFromMatrixPosition(leg.ankle.matrixWorld)
     if(reset)for(let l=0;l<3;l++)previous[k][l].copy(joints[k][l])
   }
   const fast=go*clamp(speed/7.5),roll=a.state==='dodge'?sin(PI*clamp(a.phase||0)):0
   const lift=.36+.61*fast+.45*roll
   const wind=sin(2.28*t)+.49*sin(4.81*t+.44)
   const impulse=clamp(vel.length()/6.7)
   for(const panel of strips){
      const {s,p}=panel
      belt.set(s*.088,.064,-.116).applyQuaternion(hip.quaternion).add(hip.position).applyMatrix4(body.matrixWorld)
      for(const point of p){
        const {u,rest,pin}=point
        const fan=sin(u*2.03),wave=sin(3.41*t-4.72*u+s*2.6)
        const twist=s*.23+.23*wave*u-.048*spin*u
        const spread=s*(.148*fan+.023*fade(6*u))-.025*spin*fan
        pin.copy(belt)
          .addScaledVector(out,scale*(spread+rest.x*cos(twist)-.063*hip.rotation.y*fan))
          .addScaledVector(up,scale*rest.y*cos(lift))
          .addScaledVector(behind,scale*(.036*fade(u*4)-rest.y*sin(lift)+rest.z+rest.x*sin(twist)))
        pin.y=max(floor,pin.y)
        if(reset){point.last.copy(pin);point.x.copy(pin);point.old.copy(pin)}
      }
   }
   for(let sub=0;sub<steps;sub++){
      const f=(sub+1)/steps
      for(let k=0;k<2;k++)for(let l=0;l<3;l++)sampled[k][l].lerpVectors(previous[k][l],joints[k][l],f)
      for(const {s,p,edges} of strips){
        blow.copy(behind).multiplyScalar(.39+2.52*fast+1.29*wind)
            .addScaledVector(out,.64*wind+.39*s-.55*spin)
            .addScaledVector(vel,-1.23)
        for(const point of p){
           const {u,x,old,pin,last,mass,aim}=point
           aim.lerpVectors(last,pin,f)
           if(!mass){x.copy(aim);old.copy(x);continue}
           // Retain the cloth's world-space momentum and couple slow draping to the belt.
           const drag=exp(-h*(4.6+u*1.49))
           delta.subVectors(x,old).multiplyScalar(h/(sub?h:priorH)).clampLength(0,10.4*h)
           old.copy(x)
           x.addScaledVector(delta,drag).addScaledVector(move,(1.-drag)*(.84-.42*u))
           const spring=16.6+155*(1.-u)**4+fast*8.3+roll*18
           x.addScaledVector(direction.subVectors(aim,x),h*h*spring)
           x.y-=h*h*(9.22-5.7*fast-2.85*impulse)
           x.addScaledVector(blow,h*h*(.36+u*.85))
        }
        for(const edge of edges)edge.lambda=0
        for(let pass=0;pass<7;pass++){
           for(let j=0;j<edges.length;j++){
              const edge=edges[(pass&1)?edges.length-1-j:j],{a,b,len,alpha}=edge
              if(!(a.mass+b.mass))continue
              const l=delta.subVectors(a.x,b.x).length()
              if(edge.tether&&l<len*scale){edge.lambda=0;continue}
              const compliance=alpha/(h*h)
              const dl=(len*scale-l-edge.lambda*compliance)/(a.mass+b.mass+compliance)
              edge.lambda+=dl
              delta.multiplyScalar(dl/max(.00001,l))
              if(a.mass)a.x.addScaledVector(delta,a.mass)
              if(b.mass)b.x.addScaledVector(delta,-b.mass)
           }
           if(pass===1||pass===3||pass===5){
              for(const {x,aim,u,mass} of p){
                if(!mass)continue
                const side=direction.subVectors(x,origin).dot(out)*s
                const flex=fade(u/.32)
                const limit=(.005-.13*roll)*scale
                if(side<limit)x.addScaledVector(out,s*(limit-side)*flex)
                // Avoid wrapping round the front when a camera cut reverses yaw.
                const back=direction.subVectors(x,aim).dot(behind)
                if(back<-.13-.39*u)x.addScaledVector(behind,-.13-.39*u-back)
                const r=scale*(.21+.79*flex)
                for(const [thigh,calf,foot] of sampled){
                   record.contacts+=collide(x,thigh,calf,.117*r,.094*r,behind)
                   record.contacts+=collide(x,calf,foot,.094*r,.077*r,behind)
                }
                x.y=max(floor,x.y)
              }
           }
        }
        // Limit local strain after collision, from the fixed seam toward the tips.
        for(let pass=0;pass<5;pass++){
           for(const e of edges){
              const {a,b,len}=e
              if(e.tether||e.alpha>3e-6||!a.mass&&!b.mass)continue
              const lim=len*scale*1.028
              const l=delta.subVectors(a.x,b.x).lengthSq()
              if(l<=lim*lim)continue
              // Under tension the seam is the load-bearing end. A forward sweep
              // carries residual strain down the panel instead of into the pins.
              const ma=a.mass*(a.u<b.u?(pass>=3?.035:.42):1.)
              const mb=b.mass
              const f=(1.-lim/Math.sqrt(l))/(ma+mb)
              if(ma)a.x.addScaledVector(delta,-f*ma)
              if(mb)b.x.addScaledVector(delta,f*mb)
           }
        }
        for(const point of p){
            const {x,old}=point
            x.y=max(x.y,floor)
            if(x.y<floor+.0001){old.lerp(x,.42);old.y=x.y}
            else old.lerp(x,.016)
        }
      }
   }
   let k=0
   for(const {p,edges} of strips){
      for(const {x,pin,last} of p){
        last.copy(pin)
        q.copy(x).applyMatrix4(local)
        attr.setXYZ(k++,q.x,q.y,q.z)
      }
      for(const {a,b,len,tether,alpha}of edges){
         if(tether||alpha>3e-6)continue
         const strain=a.x.distanceTo(b.x)/max(.0001,len*scale)-1
         if(strain>record.strain){record.strain=strain;record.zone=[a.u,a.r,b.u,b.r]}
      }
   }
   for(let j=0;j<2;j++)for(let k=0;k<3;k++)previous[j][k].copy(joints[j][k])
   attr.needsUpdate=true;geo.computeVertexNormals()
   past.copy(origin);warm=true;priorH=h;clock=t
 }
 return {tick,dispose(){mesh.removeFromParent();geo.dispose();mat.dispose();map.dispose()}}
}
