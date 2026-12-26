// Coordinates are metres, +Z points towards the eclipse. This module deliberately
// has no renderer, so saves, path probes, and combat see exactly the same map.
export const camps=[
  {x:0,z:-68,name:'照野驿',color:0xffc26b,idx:0},
  {x:54,z:12,name:'泊潮亭',color:0x6ce2ff,idx:1},
  {x:-56,z:15,name:'听枫台',color:0xff8051,idx:2}
]
export const routes=[
  [[0,-68],[0,-46],[-3,-26],[0,-10],[0,7],[-4,20],[0,36],[-6,49],[-12,62],[-7,74],[0,84]],
  [[0,-46],[-16,-48],[-33,-45],[-46,-38],[-58,-22],[-55,-11],[-55,6],[-56,15],[-68,16],[-83,5]],
  [[0,-46],[15,-50],[36,-43],[46,-34],[58,-22],[54,-11],[54,12],[72,11],[85,19]],
  [[-56,15],[-41,21],[-28,33],[-17,37],[0,36],[17,30],[35,23],[54,12]],
  [[-58,-22],[-39,-16],[-14,-23],[-3,-26],[15,-21],[32,-25],[58,-22]],
  [[-28,33],[-26,49],[-12,62]],
  [[17,30],[22,43],[32,54]],
]
export const arenas=[[-58,-22,13,2.3],[58,-22,13,.19],[0,36,13,8.3],[0,84,17,15.4]]
export const sites=[[-33,-45],[36,-43],[-28,33],[-83,5],[85,19],[32,54],[-12,62],[0,-63]]
export const bridges=[-55,0,54]
export const stream=x=>-1.65+1.8*Math.sin(.114*x)+1.2*Math.sin(.064*x)
export function rng(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
const {floor,min,max,sin,cos,abs,sqrt}=Math
const mix=(a,b,t)=>a+(b-a)*t
export function ease(a,b,x){
  const t=max(0,min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
const segments=routes.flatMap(points=>points.slice(1).map(([b,d],i)=>{
  const [x,z]=points[i],dx=b-x,dz=d-z
  return {x,z,dx,dz,inv:1/(dx*dx+dz*dz)}
}))
export function road(x,z){
  let near=1e6
  for(const s of segments){
    const a=x-s.x,b=z-s.z,t=min(1,max(0,(a*s.dx+b*s.dz)*s.inv))
    const u=a-t*s.dx,v=b-t*s.dz
    near=min(near,u*u+v*v)
  }
  return sqrt(near)
}
// Shared vertices for the terrain mesh and the collision height field. The
// diagonal is NW–SE, so interpolating these two triangles also works on ramps.
export const EDGE=111, N=2*EDGE+1
export const heights=new Float32Array(N*N), roads=new Float32Array(N*N)
function relief(x,z,d){
  const wave=sin(.112*x+.063*z)*1.1+cos(.12*z-.041*x)*1.35+.29*sin(.253*z+.34*x)
  const far=ease(2,13,d)
  let y=1.12+3.15*ease(-24,-68,z)+6.9*ease(2,35,z)+7.4*ease(41,78,z)
  y+=(.3+far)*wave+3.45*far*ease(4,26,d)
  // Except at the fords, the eastern strand is awash up to ankle depth.
  const coast=ease(21,57,x)*ease(-64,-30,z)*ease(26,0,z)
  y=mix(y,.06+.17*wave,coast)
  const basin=abs(z-stream(x))
  y=mix(-.13+.043*sin(x*.51+z),y,ease(3.65,10.5,basin))
  for(const bx of bridges){
    const h=1.35-.013*(z-stream(bx))**2
    y=mix(y,h,ease(5,2,abs(x-bx))*ease(9,6,abs(z-stream(bx))))
  }
  for(const [ax,az,r,h] of arenas){
    const dist=sqrt((x-ax)**2+(z-az)**2)
    y=mix(y,h,ease(r+11,r+1,dist))
  }
  for(const c of camps){
    const dist=sqrt((x-c.x)**2+(z-c.z)**2)
    y=mix(y,[4.55,2.48,3.94][c.idx],ease(8,2.8,dist))
  }
  // Keep the rim visible from the playable area, beyond the collision limit.
  return y+ease(96,113,max(abs(x),abs(z)-2))*(6+wave)*max(ease(22,54,abs(x)),ease(99,71,z))
}
for(let i=0;i<N*N;i++){
  const x=i%N-EDGE,z=floor(i/N)-EDGE
  roads[i]=road(x,z)
  heights[i]=relief(x,z,roads[i])
}
function sample(grid,x,z){
  x=min(2*EDGE-.0001,max(0,x+EDGE))
  z=min(2*EDGE-.0001,max(0,z+EDGE))
  const i=floor(x)+N*floor(z),u=x-floor(x),v=z-floor(z)
  return u+v<=1 ? grid[i]*(1-u-v)+grid[i+1]*u+grid[i+N]*v :
    grid[i+N+1]*(u+v-1)+grid[i+1]*(1-v)+grid[i+N]*(1-u)
}
export const ground=(x,z)=>sample(heights,x,z)
export const roadside=(x,z)=>sample(roads,x,z)
export const rocks=[],trees=[],solids=[]
// Single placement registry shared between drawing, contact shading and
// collision. Large buildings use several circles along their hull/foundation.
export const shrines=[[-58,-41,1.1],[-78,-19,.91],[-39,-26,.68]]
export const wrecks=[[67,-4,.1,1.1],[78,-22,1.28,1.42],[41,-12,-.62,.79],[79,2,-.88,.8]]
export const towers=[[15,50,1],[-19,45,.54],[-22,82,.7],[23,92,.85]]
export const gates=[[0,-53,0,1],[-44,-39,-.74,1],[-55,9,0,.84],[-12,62,-.13,1.22]]
export const pillars=[]
function wall(x,z,r){solids.push({x,z,r})}
for(const [x,z,s] of [...shrines,...towers])wall(x,z,s*4.15)
for(const [x,z,a,s] of wrecks){
  for(let i=-7;i<=7;i+=3.5)wall(x+i*cos(a)*s,z-i*sin(a)*s,(2.83-abs(i)*.15)*s)
}
for(const [x,z,a,s] of gates)for(const k of [-4,4])wall(x+k*cos(a)*s,z-k*sin(a)*s,.62*s)
for(let j=0;j<20;j++){
  if([8,10,11,12].includes(j))continue
  const a=j*Math.PI/10,x=20.6*sin(a),z=84+20.6*cos(a)
  pillars.push([x,z,a,j%3===0?10:3.3+j%4])
  wall(x,z,1.05)
}
for(const c of camps)wall(c.x,c.z,1.07)

const random=rng(449)
function open(x,z,r){
  if(road(x,z)<r+3.3||abs(z-stream(x))<5||ground(x,z)<.06)return false
  if(arenas.some(([u,v,k])=>(u-x)**2+(v-z)**2<(k+r+1)**2))return false
  if(sites.some(([u,v])=>(u-x)**2+(v-z)**2<(4+r)**2))return false
  return !solids.some(c=>(c.x-x)**2+(c.z-z)**2<(r+c.r+2.6)**2)
}
for(let j=0;j<560;j++){
  const x=202*random()-101,z=204*random()-102
  const s=.6+random()*.85,tree=j<215&&x<49&&z<51
  const r=tree?.41*s:(.8+random()*1.24)*s
  if(!open(x,z,r))continue
  if(tree)trees.push([x,z,s,random()*6.28])
  else rocks.push([x,z,r,random()*6.28])
  wall(x,z,r)
}
// Agents can query this on every movement tick without scanning the map.
const buckets=new Map()
for(const c of solids){
  const pad=c.r+1.6
  for(let x=floor((c.x-pad)/8);x<=floor((c.x+pad)/8);x++)
    for(let z=floor((c.z-pad)/8);z<=floor((c.z+pad)/8);z++){
      const key=x*64+z
      if(!buckets.has(key))buckets.set(key,[])
      buckets.get(key).push(c)
    }
}
export function constrain(u){
  for(let loop=0;loop<10;loop++){
    u.x=min(102,max(-102,u.x))
    u.z=min(104,max(-104,u.z))
    const list=buckets.get(floor(u.x/8)*64+floor(u.z/8))
    if(!list)break
    let pushed=false
    for(const c of list){
      const dx=u.x-c.x,dz=u.z-c.z,d=dx*dx+dz*dz,r=c.r+.37
      if(d>=r*r-1e-8)continue
      const k=d?r/sqrt(d):1
      u.x=c.x+(d?dx*k:r)
      u.z=c.z+dz*k
      // Where the projection crosses a map edge, use the nearest point
      // along that edge on the solid boundary. A second clamp alone can
      // leave a unit wedged inside the last two stones on the rim.
      if(abs(u.x)>102){
        u.x=Math.sign(u.x)*102
        u.z=c.z+(dz>=0?1:-1)*sqrt(max(0,r*r-(u.x-c.x)**2))
      }
      if(abs(u.z)>104){
        u.z=Math.sign(u.z)*104
        u.x=c.x+(dx>=0?1:-1)*sqrt(max(0,r*r-(u.z-c.z)**2))
      }
      pushed=true
    }
    if(!pushed)break
  }
  u.x=min(102,max(-102,u.x))
  u.z=min(104,max(-104,u.z))
  return u
}
