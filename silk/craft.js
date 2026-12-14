// Fixed joinery, fittings and inlaid stone. All positions are in local court space.
import {B as Geo,o as Attr,aa as Torus,ab as Sphere} from '../l-BkoRo2O1y41P.js'
import {H,shrines} from './trial.js'
const pi=Math.PI,tau=2*pi,{sin,cos,pow,abs}=Math
const gold=0xbb8444, brass=0x745032,wood=0x521e1c, iron=0x18242d, jade=0x42575b, ivory=0xffcc74, slate=0x373947
// Flat centre with a two-step bevel. Each shoulder has its own normals.
export function slab(layer,x,z,w,d,c){
 const g=new Geo(),v=[],uv=[],id=[]
 const rect=(r,h)=>[[-w*.5+r,h,-d*.5+r],[w*.5-r,h,-d*.5+r],[w*.5-r,h,d*.5-r],[-w*.5+r,h,d*.5-r]]
 function quad(a,b,c,d){
    let i=v.length/3
    for(const p of [a,b,c,d]){v.push(...p);uv.push(p[0],p[2])}
    id.push(i,i+1,i+2,i+2,i+3,i)
 }
 let a=rect(.019,0)
 quad(a[0],a[3],a[2],a[1])
 for(const b of [rect(.006,-.005),rect(0,-.014),rect(0,-.108)]){
    for(let j=0;j<4;j++)quad(a[j],a[(j+1)%4],b[(j+1)%4],b[j])
    a=b
 }
 g.setAttribute('position',new Attr(v,3));g.setAttribute('uv',new Attr(uv,2));g.setIndex(id);g.computeVertexNormals()
 layer.shape(g,c,x,H,z)
}
export function relief(M,W,L,rod){
 const tube=(a,b,r,c,layer=M,sides=6)=>rod(layer,...a,...b,r,c,sides)
 const bead=(x,y,z,r,c)=>M.shape(new Sphere(r,7,5),c,x,y,z)
 const ring=(r,s,x,y,z,c)=>M.shape(new Torus(r,s,6,24),c,x,y,z,pi/2)
 // Lattice guards, returning footings and carved spandrels.
 for(const sign of [-1,1]){
   for(const [x0,top,zs] of [[4.18,6.16,[6.56,11.52,16.44,21.44]],[8.51,6.96,[-9.92,-4,2,5.97]]]){
     const x=x0*sign
     for(const z of zs){
       W.beam(x,z,H-.22,1.39,1.39,.424,iron)
       M.beam(x,z,H-.046,1.30,1.30,.072,brass)
       W.pillar(x,z,H-.03,.698,.634,.19,slate,8)
       M.pillar(x,z,H+.16,.623,.508,.147,jade,8)
       for(const [r,y,s] of [[.58,.194,.021],[.413,.436,.022],[.365,.58,.017],[.364,.809,.019],[.335,1.03,.018],[.346,top-1.1,.025]])ring(r,s,x,H+y,z,gold)
       for(let q=0;q<12;q++){
          let a=q*tau/12
          bead(x+.364*sin(a),H+.683,z+.364*cos(a),.036,gold)
       }
       for(const span of [-1,1]){
         const y=H+top
         W.beam(x-sign*.18,z+.72*span,y-.21,.34,1.83,.268,iron)
         W.beam(x-sign*.21,z+.51*span,y-.473,.28,1.442,.19,wood)
         M.beam(x-sign*.17,z+.492*span,y-.582,.42,1.201,.038,gold)
         tube([x-sign*.182,y-1.28,z],[x-sign*.182,y-.24,z+span*1.52],.103,wood,W,8)
         tube([x-sign*.299,y-1.31,z],[x-sign*.299,y-.27,z+span*1.52],.017,gold)
         tube([x,y-1.11,z], [x-sign*1.055,y-.135,z],.106,wood,W)
       }
     }
     const start=zs[0],len=zs[3]-start,rail=x-sign*(x0===4.18?.14:.17)
     for(let i=0;i<24;i++){
        const z=start+len*(i+.5)/24
        for(const dir of [-1,1])
          tube([rail,H+.48,z-.234*dir],[rail,H+.787,z+.234*dir],.018,brass)
        bead(rail-sign*.037,H+.626,z,.053,gold)
     }
     M.beam(rail,(start+zs[3])*.5,H+.846,.135,len,.024,brass)
   }
   // A suspended comb of deep eaves, open over the middle of the crossing.
   for(let j=0;j<23;j++){
      let z=6.6+j*.663
      W.beam(sign*3.32,z,H+5.92,2.97,.084,.196,j%3?wood:iron)
      M.beam(sign*1.84,z,H+5.924,.073,.128,.151,brass)
   }
   W.beam(sign*2.05,13.98,H+6.059,.19,15.8,.221,wood)
   for(let i=0;i<10;i++){
      const z=7.08+1.49*i, x=sign*3.689
      for(const s of [-1,1])tube([x,H+.823,z+s*.235],[x,H+1.053,z],.016,brass)
   }
 }
 // Three concentric returns in the bronze moon gate. Lotus petal ribs catch the rim light.
 for(const z of [-10.74,-10.57]){
    M.shape(new Torus(4.39,.117,9,120),jade,0,H+4.61,z)
    M.shape(new Torus(4.24,.032,6,120),gold,0,H+4.61,z)
 }
 const circle=(u,r,z)=>[r*sin(u),H+4.61+r*cos(u),z]
 for(let i=0;i<48;i++){
    const a=i*tau/48
    tube(circle(a,4.36,-10.76),circle(a,4.36,-10.19),.029,brass)
    const k=i%4===0?5.39:4.98
    for(const s of [-1,1]){
       const f=(u)=>circle(a+s*.055*pow(1-u,.82),4.69+(k-4.69)*u,-10.15-.069*sin(pi*u))
       tube(f(0),f(.58),.024,brass);tube(f(.58),f(1),.016,gold)
    }
    if(i%4===0){
       bead(...circle(a,5.38,-10.15),.074,gold)
       M.beam(4.435*sin(a),-10.19,H+4.61+4.435*cos(a),.317,.26,.32,brass,0,pi/4-a)
    }
 }
 for(const {x,z}of shrines){
    for(const [r,y,w] of [[.59,.114,.023],[.49,.337,.017],[.46,.87,.023],[.53,1.146,.021],[.576,1.35,.026],[.61,1.573,.019]])
       ring(r,w,x,H+y,z,gold)
    for(let j=0;j<16;j++){
       const a=j*pi/8
       const f=(r,h,s=0)=>[x+r*sin(a+s),H+h,z+r*cos(a+s)]
       for(const v of [-1,1]){
         tube(f(.463,.35),f(.418,.682,v*.121),.016,brass)
         tube(f(.439,.78),f(.504,.921,v*.15),.013,gold)
         tube(f(.514,1.27,v*.196),f(.632,1.56),.016,brass)
       }
       bead(...f(.47,.426),.035,gold)
       if(j%2===0)L.shape(new Sphere(.026,5,4),ivory,...f(.51,1.13))
    }
 }
 for(let i=0;i<15;i++){
    let z=6.67+i*1.012
    if(z>21.44)break
    for(let s of [-1,1]){
       M.beam(s*.523,z,H+.006,.016,1.01,.009,brass)
       M.beam(s*.575,z,H+.006,.025,1.01,.009,gold)
       for(let v of [-1,1])tube([s*.439,H+.012,z],[s*.183,H+.012,z+.241*v],.012,brass)
    }
    M.beam(0,z,H+.008,.073,.073,.016,gold,pi/4)
 }
}
