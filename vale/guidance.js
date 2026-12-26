// The same junctions as the map. Measure steps along the road so a beacon
// never directs the party straight through a gate post or across a ravine.
import {B as Geometry,o as Float,c as Mesh,j as Shader,A as Add,D as Both,C as Color} from '../l-BkoRo2O1y41P.js'
import {clamp,smooth,routes,elevation,lake,sites,destination,votive} from './land.js'

const {hypot,max,min}=Math
const graphs=new WeakMap()
function layout(target){
  const nodes=new Map(),edges=[]
  function junction([x,z]){
    const key=x+','+z
    if(!nodes.has(key))nodes.set(key,{x,z,d:Infinity,links:[]})
    return nodes.get(key)
  }
  // The diagonal crossing passes just south of the paper shrine. A short
  // final branch leads into the basin, not through the supporting columns.
  for(const road of [...routes,[routes[3][1],[votive.x,votive.z]]]){
    let a=junction(road[0])
    for(const xy of road.slice(1)){
      const b=junction(xy)
      if(!a.links.includes(b)){
        edges.push({a,b,dx:b.x-a.x,dz:b.z-a.z,length:hypot(b.x-a.x,b.z-a.z)})
        a.links.push(b)
        b.links.push(a)
      }
      a=b
    }
  }
  const goal=nodes.get(target.x+','+target.z)
  if(!goal)return null
  goal.d=0
  const left=new Set(nodes.values())
  while(left.size){
    let n=null
    for(const p of left)if(!n||p.d<n.d)n=p
    left.delete(n)
    for(const p of n.links){
      const d=n.d+hypot(p.x-n.x,p.z-n.z)
      if(d<p.d){p.d=d;p.next=n}
    }
  }
  return edges
}

// Called only after moving or changing the compass target. Return the
// remaining distance too, to anchor the little moving lights to the world.
export function roadAhead(p,target){
  if(!target||typeof target!=="object")return null
  if(!graphs.has(target))graphs.set(target,layout(target))
  const edges=graphs.get(target)
  if(!edges)return null
  let closest=null,score=Infinity
  for(const {a,b,dx,dz,length} of edges){
    const u=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(length*length))
    const x=a.x+dx*u,z=a.z+dz*u
    const off=hypot(p.x-x,p.z-z)
    const da=a.d+length*u,db=b.d+length*(1-u)
    const d=min(da,db)
    // At a fork prefer the road that leads away toward the objective.
    const weight=off+d*.08
    if(weight<score){
      closest={x,z,off,d,next:da<db?a:b}
      score=weight
    }
  }
  return closest
}

// Clusters of little gilded seeds run along one verge. Sample the surface
// once per stride and animate the individual flights entirely on the GPU.
export function guides(root,clock,rich){
  const count=rich?112:54,geom=new Geometry(),indices=[],uv=[]
  const center=new Float(new Float32Array(count*12),3),lane=new Float(new Float32Array(count*16),4)
  for(let i=0;i<count;i++){
    const n=i*4
    indices.push(n,n+1,n+2,n,n+2,n+3)
    uv.push(-1,-1,1,-1,1,1,-1,1)
  }
  geom.setIndex(indices)
  geom.setAttribute('position',center)
  geom.setAttribute('lane',lane)
  geom.setAttribute('uv',new Float(uv,2))
  const dye={value:new Color()},intensity={value:0}
  const mat=new Shader({
    transparent:true,depthWrite:false,side:Both,forceSinglePass:true,blending:Add,
    uniforms:{clock,dye,intensity},
    vertexShader:`
      attribute vec4 lane;
      uniform float clock;
      uniform float intensity;
      varying vec2 st;
      varying float hot;
      void main(){
        float f=fract(sin(lane.w*6.041)*49.37),t=clock*3.35;
        float h=fract(.265*t+f);
        float along=(h-.5)*3.4;
        float wave=cos(.59*(lane.w+t-along)+1.7*f);
        vec3 p=position+along*lane.xyz;
        p.xz+=vec2(lane.z,-lane.x)*(.21*sin(t+f*14.)+.59*f);
        p.y+=.18+f*.57+.12*sin(h*6.283+f*4.);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        float reach=length(eye.xyz);
        hot=intensity*smoothstep(2.6,5.2,reach)*(1.-smoothstep(20.,29.,reach));
        hot*=smoothstep(0.,.21,h)*(1.-smoothstep(.77,1.,h))*(.04+1.8*smoothstep(.32,.99,wave));
        st=uv;
        eye.xy+=st*vec2(.12,.169)*(.76+.5*f);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform vec3 dye;
      varying vec2 st;
      varying float hot;
      void main(){
        float d=dot(st,st);
        vec2 q=abs(st);
        float spark=1.-smoothstep(.07,.27,q.x+q.y*.64);
        float glow=exp(-5.*d);
        gl_FragColor=vec4(hot*(dye*(.31*glow+3.6*spark)+vec3(1.,.78,.44)*spark),1.);
      }`
  })
  const mesh=new Mesh(geom,mat)
  mesh.name='风鸣原 · 风引'
  mesh.frustumCulled=false
  mesh.visible=false
  root.add(mesh)
  let x=Infinity,z=Infinity,prior=null,power=0,previousTime=-1
  return (game,p)=>{
    const focus=destination(p,game.realm)
    const delta=clock.value-previousTime
    previousTime=clock.value
    const quiet=game.status==='playing' && !game.enemies.some(e=>e.hp>0&&e.aggro&&hypot(e.x-p.x,e.z-p.z)<12)
    const tracked=focus===votive||sites.includes(focus)
    const goal=tracked&&quiet&&hypot(focus.x-p.x,focus.z-p.z)>4
    const k=goal?1:0
    power+=((delta<0||delta>.6)?1:1-Math.exp(-delta*(goal?3:10)))*(k-power)
    intensity.value=power
    if(!tracked||power<.012){mesh.visible=false;prior=null;return}
    if(focus===prior&&hypot(x-p.x,z-p.z)<.84)return
    x=p.x;z=p.z;prior=focus
    let start=roadAhead(p,focus)
    if(!start||start.off>11||start.d<2){mesh.visible=false;return}
    dye.value.set(focus.color??0xffd57d)
    let n=0
    const step=rich?.209:.37
    const end=max(1.15,start.d-(rich?23:18))
    for(;start.next&&n<count&&start.d>end;start=start.next){
      const {next}=start,L=start.d-next.d
      if(L<.001)continue
      const dx=(next.x-start.x)/L,dz=(next.z-start.z)/L
      for(let s=next.d+step*Math.ceil((start.d-next.d)/step)-step;s>max(end,next.d)&&n<count;s-=step){
        const a=next.x-dx*(s-next.d)+dz*.93,b=next.z-dz*(s-next.d)-dx*.93
        // Keep the arena entirely free of guidance effects and avoid
        // suggesting any particular gap during Fourfold Wind.
        if(hypot(a+157,b+169)<10.5)continue
        const y=elevation(a,b),wet=lake(a,b)<1.07
        const slope=wet?0:(elevation(a+dx,b+dz)-elevation(a-dx,b-dz))*.5
        for(let j=0;j<4;j++){
          center.setXYZ(n*4+j,a,wet?max(6,y):y,b)
          lane.setXYZW(n*4+j,dx,slope,dz,s)
        }
        n++
      }
    }
    center.needsUpdate=lane.needsUpdate=true
    geom.setDrawRange(0,n*6)
    mesh.visible=n>0
  }
}
