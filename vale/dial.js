import {B as Geometry,o as Float,M as Standard,c as Mesh,C as Color,D as Both} from '../l-BkoRo2O1y41P.js'
import {elevation,sites,rng} from './land.js'
import {weather} from './stone.js'

const {sin,cos,PI}=Math
const {x,z}=sites[2]

// Stone voussoirs around the axis of the great bell. Radial joints line
// up every twelfth turn, between the brass hour marks. Follow the grade
// at the outer edge of the arena instead of stacking a flat disc on it.
function face(root,dusk){
  const pos=[],idx=[],rgb=[],rand=rng(89),color=new Color()
  function wedge(r0,r1,a,b,stone,h,steps){
    const start=pos.length/3
    for(let j=0;j<=steps;j++)for(let k=0;k<2;k++){
      const t=a+(b-a)*j/steps,r=k?r1:r0
      const px=x+r*sin(t),pz=z+r*cos(t)
      pos.push(px,elevation(px,pz)+h,pz)
      const edge=j===0||j===steps
      color.set(stone).multiplyScalar(edge?.76:1)
      rgb.push(color.r,color.g,color.b)
      if(k&&j){
        const n=start+j*2
        idx.push(n-2,n,n-1,n,n+1,n-1)
      }
    }
  }
  const rings=[.04,1.09,1.21,2.05,2.86,3.71,4.49,4.59,5.13,5.23,6.19,7.13,8.24,8.38,9.32,10.03]
  for(let j=1;j<rings.length;j++){
    const brass=[2,7,9,13].includes(j),count=j<3?12:j<6?24:48
    const a=rings[j-1],b=rings[j],step=PI*2/count
    for(let k=0;k<count;k++){
      if(j>=14&&rand()<(j===14?.19:.53))continue
      const t=step*(k+.5*(j%2))
      const block=[0x525459,0x555b5c,0x616565,0x615e5a][Math.floor(rand()*4)]
      const tone=brass?0xc4a16a:j===8?0x2e3336:block
      wedge(a+.011,b-.011,t+.008/b,t+step-.008/b,tone,.026+rand()*.01,5)
    }
  }
  for(let j=0;j<48;j++){
    const a=j*PI/24
    wedge(4.62,j%4?4.79:5.1,a-.006,a+.006,0xecc78d,.042,2)
    if(j%4===0){
      wedge(1.3,4.47,a-.004,a+.004,0xa98755,.042,2)
      wedge(5.26,8.18,a-.003,a+.003,0xa98755,.044,2)
    }
  }
  const geo=new Geometry()
  geo.setAttribute('position',new Float(pos,3))
  geo.setAttribute('color',new Float(rgb,3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const mesh=new Mesh(geo,weather(new Standard({vertexColors:true,side:Both}),dusk,false,true))
  mesh.name='悬月关 · 石晷'
  mesh.receiveShadow=true
  root.add(mesh)
}

export function sanctuary(root,place,dusk){
  face(root,dusk)
  const grey=0xabb3b3,basalt=0x454552,gold=0xc39454
  // Abutments sit beyond the walkable lip. The high window continues
  // the circular motif of the inlaid paving without blocking dodge lanes.
  for(const sign of [-1,1]){
    for(let i=0;i<4;i++){
      const a=x+sign*(5.7+i*7.33),b=z-20.8+i*.46
      const height=[32,43,56,34][i]+(sign===1?i*1.7:0)
      place('ashlar',a,height*.5,b,5.16,height,5.6,basalt)
      for(const dx of [-2.32,2.32]){
        place('Shaft',a+dx,14,b+2.74,.61,(height-14)/8.25,.63,grey)
        place('Crocket',a+dx,height,b+2.74,.97,1.03,.97,grey)
      }
      place('Capital',a,height,b,1.94,1.2,1.94,grey)
      place('Crocket',a,height,b,1.82,i===1?3.5:2.1,1.82,grey)
      place('Lancet',a,height-11,b+2.92,1.7,1.61,1.7,grey)
      place('Diamond lights',a,height-11,b+3.05,1.61,1.56,1.34,gold)
      place('Reliquary niche',a,15.6,b+3.07,2.48,2.64,1.94,grey)
      if(i)place('VaultRib',a-sign*4.15,height-14.5,b,4.14,3.9,6.2,grey)
    }
  }
  place('Crossing',x,23,z-21,1.04,1.3,.85,grey)
  place('VaultRib',x,22.58,z-17.85,5.86,5.72,5.1,grey)
  place('Gate',x,17.23,z-18.41,1.43,1.25,1.72,gold)
  place('Requiem',x,24.69,z-17.1,1.04,1.12,1.04,gold)
}
