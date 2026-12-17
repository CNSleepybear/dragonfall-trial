// One-time joins into the original hall batches. Distances in metres.
import {B as Geo,o as Attr} from '../l-BkoRo2O1y41P.js'
import {H} from './trial.js'
const {sin,cos,PI}=Math
export function detail38(M,W,L,rod,lamps,high){
 const iron=0x25232a,brass=0x9e693a,bronze=0x4c3327,edge=0xe3ad61,wood=0x391f25
 const wire=(a,b,r,c)=>rod(M,...a,...b,r,c,5)
 for(const [x,y,z,p,r] of lamps){
   if(r<.26){
      const k=r/.198,h=y+.267*k
      M.pillar(x,z,h,.083*k,.074*k,.024*k,edge,8)
      M.pillar(x,z,h+.024*k,.046*k,.016*k,.077*k,iron,8)
      const s=x<0?-1:1
      if(z>6||Math.abs(x)>8){
         W.beam(x,z,H-.061,.586,.481,.154,wood)
         M.beam(x,z,H-.022,.538,.446,.022,brass)
         rod(W,x-.41*s,H-.68,z,x+.17*s,H-.092,z,.093,wood,6)
      }
      if(!high)continue
      for(let j=0;j<8;j++){
         const a=(j+.5)*PI/4
         const loc=(u,h,r)=>[x+k*(sin(a)*r+cos(a)*u),y+h*k,z+k*(cos(a)*r-sin(a)*u)]
         wire(loc(0,.25,.076),loc(0,.147,.239),.008*k,edge)
         if(j%2===1)continue
         for(let side of [-1,1])for(let v of [-1,1])
           wire(loc(0,v*.072,.134),loc(side*.039,0,.134),.004*k,bronze)
      }
   }else if(r<.46&&high){
      const k=r/.36
      for(let j=0;j<8;j++){
        const a=j*PI/4
        const loc=(h,r)=>[x+sin(a)*k*r,y+h*k,z+cos(a)*k*r]
        for(let s of [-1,1]){
          wire(loc(.0,.278),loc(.129*s,.259),.006*k,bronze)
          wire(loc(.129*s,.259),loc(.233*s,.213),.006*k,bronze)
        }
      }
   }
 }
 for(const sign of [-1,1]){
   for(const [rail,a,b] of [[4.084,6.11,21.92],[8.344,-9.94,6.02]]){
      const x=sign*rail
      W.beam(x,(a+b)/2,H-.29,.49,b-a+.65,.431,wood)
      M.beam(x,(a+b)/2,H-.138,.51,b-a+.71,.045,brass)
      M.beam(x,(a+b)/2,H+.936,.15,b-a,.025,brass)
      for(let i=0;i<=12;i++){
         const z=a+i*(b-a)/12
         M.pillar(x,z,H+.94,.124,.12,.04,brass,8)
         M.pillar(x,z,H+1.11,.078,.039,.051,brass,8)
         if(i%2===0)W.pillar(x,z,H-3.45,.223,.188,3.1,wood,8)
         if(i===12||!high)continue
         const mid=z+(b-a)/24
         for(const s of [-1,1]){
            W.beam(x,mid+s*.39,H+.51,.055,.069,.84,iron)
            M.beam(x,mid+s*.39,H+.793,.075,.082,.045,edge)
            wire([x,mid,H+.186],[x,mid+s*.377,H+.421],.022,brass)
            wire([x,mid,H+.862],[x,mid+s*.377,H+.713],.021,brass)
         }
      }
   }
 }
 if(!high)return
 // Small split fans of ginkgo caught at steps and along wind lines.
 let state=11882
 function u(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
 const tones=[0xe68827,0xc54e19,0xd89834,0x8d3d1d,0xdc6e17,0xf8bb48,0xb93d11]
 for(let i=0;i<47;i++){
    const z0=-9.25+30*u(),w=z0>6?3.63:8.18
    const x0=(u()<.5?-1:1)*(w-(i%5===0?w*u():u()*.92))
    const count=6+Math.round(21*u())
    for(let j=0;j<count;j++){
      const x=x0+(u()+u()-1)*1.93,z=z0+(u()+u()-1)*2.24
      if(Math.abs(x)>(z>6?3.73:8.32)||z< -9.84||z>21.66)continue
      if(z<6&&Math.abs(x)<4.3&&u()<.73)continue
      const angle=u()*6.28,k=.044+.075*u(),curl=.06+.16*u()
      let f=new Geo(),v=[0,.0035,0],ix=[]
      for(let q=0;q<7;q++){
         const b=(q-3)*.322,len=(q===3?.69:.87+.13*u())*k
         v.push(len*sin(b),.005+k*(curl*(q-3)**2/9+.095*u()),-len*cos(b))
         if(q>0)ix.push(0,q,q+1)
      }
      v.push(-.018*k,.005,.03*k,.023*k,.005,.03*k,.007*k,.004,.48*k)
      ix.push(8,9,10)
      f.setAttribute('position',new Attr(v,3));f.setAttribute('uv',new Attr(new Float32Array(v.length/3*2),2))
      f.setIndex(ix);f.computeVertexNormals()
      W.shape(f,tones[Math.floor(u()*tones.length)],x,H,z,0,angle)
    }
 }
}
