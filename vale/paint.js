// Orthographic sprites in the original perspective canvas use W for their
// contact points. Project terrain through W too, so feet stay on the slopes.
import {edge,trees,gates,aqueduct,lake,trailDistance,pillars,shrinePoint,votive,smooth} from './land.js'

const objects=trees.map(t=>({x:t.x,z:t.z,size:t.scale,flip:1,key:t.red?'Autumn oak':'Old yew'}))
for(const [x,z,r] of gates)for(const flip of [-1,1]){
  objects.push({key:'Shaft',size:r/5,flip,x:x+r*flip,z})
  objects.push({key:'oriflamme',size:r*.38,flip,x:x+r*flip,z:z+.5})
}
for(const [x,z] of aqueduct)objects.push({key:'Archive tower',x,z,size:1.23,flip:1})
for(let x=-8;x>-97;x-=5)for(const z of [-56.4,-50.6])objects.push({key:'brazier',x,z,size:.67,flip:1})
for(const [u,w,r] of pillars){
  const [x,z]=shrinePoint(u,w)
  objects.push({key:'Shaft',size:r*(w>0?.72:.95),flip:1,x,z})
}
const [mx,mz]=shrinePoint(0,0)
objects.push({key:'lunarDial',size:1,flip:1,x:mx,z:mz})
for(let i=0;i<32;i++){
  const x=-150+Math.cos(i*2.4)*(5+i%13),z=-112+Math.sin(i*2.4)*(4+i%8)
  if(lake(x,z)<.86&&Math.abs(x-votive.x)>1.9)objects.push({key:'paperLamp',size:.21,x,z,seed:i})
}

export function votives(ctx,o,game){
  if(o.key!=='lunarDial'&&o.key!=='paperLamp')return false
  const age=game.lamps[votive.id].lit?game.time-(game.homecoming?.start??-60):-1
  if(o.key==='paperLamp'){
    const up=o.seed%3?Math.max(0,age-.12*(o.seed%22)):0
    if(up>9)return true
    ctx.translate(0,-.22-up*smooth(0,1.6,up)*1.35)
    ctx.rotate(.08*Math.sin(game.time*3+o.seed))
    ctx.fillStyle='#d75118'
    ctx.fillRect(-.17,-.34,.34,.39)
    ctx.fillStyle='#ffeb9f'
    ctx.fillRect(-.176,-.28,.352,.26)
    ctx.fillStyle='#ffffff'
    ctx.fillRect(-.062,-.23,.124,.16)
    return true
  }
  ctx.translate(0,-5.82)
  ctx.rotate(.17+Math.PI*2*smooth(.32,5.82,age))
  ctx.strokeStyle='#ae874a'
  ctx.lineWidth=.19
  ctx.beginPath();ctx.arc(0,0,4.34,0,Math.PI*2);ctx.stroke()
  ctx.strokeStyle='#ffeab5';ctx.lineWidth=.045;ctx.stroke()
  ctx.lineWidth=.39;ctx.beginPath();ctx.arc(0,0,3.64,.13,3.01);ctx.stroke()
  ctx.fillStyle='#a8eded'
  for(let i=0;i<48;i++){
    ctx.rotate(Math.PI/24)
    ctx.fillRect(-.042,4.11,.084,i%4===0?.58:.22)
  }
  ctx.fillStyle='#fff6cc'
  for(let i=0;i<8;i++){
    ctx.rotate(Math.PI/4)
    ctx.beginPath();ctx.moveTo(-.21,0);ctx.lineTo(0,i%2?.97:1.94);ctx.lineTo(.21,0);ctx.fill()
  }
  return true
}
export function decor(place){
  for(const prop of objects)place(prop)
}


// A stable world grid prevents a two-metre jump whenever the camera
// crosses an integer. Clip individual cells at the road and waterline.
const grid=new Map()
function point(x,z){
  const key=x*1024+z
  if(grid.has(key))return grid.get(key)
  const n=Math.sin(x*3.1-z*1.2)
  const sample={x,z,road:trailDistance(x,z)-1.97+n*.18,water:lake(x,z)-1}
  grid.set(key,sample)
  return sample
}
function clip(corners,field){
  const shape=[]
  let a=corners[3]
  for(const b of corners){
    if((a[field]<0)!==(b[field]<0)){
      const t=a[field]/(a[field]-b[field])
      shape.push({x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z)})
    }
    if(b[field]<0)shape.push(b)
    a=b
  }
  return shape
}
export function paint(ctx,project,cx,cz){
  ctx.save()
  const start=2*Math.floor(cx/2),bottom=2*Math.floor(cz/2)
  const polygon=(points,color)=>{
    if(!points.length)return
    ctx.beginPath()
    for(const v of points){
      const p=project(v.x,0,v.z)
      ctx.lineTo(p.x,p.y)
    }
    ctx.closePath()
    ctx.fillStyle=ctx.strokeStyle=color
    ctx.fill();ctx.stroke()
  }
  ctx.lineWidth=1.12
  for(let z=bottom-60;z<=bottom+10;z+=2){
    const extent=2*Math.ceil((bottom-z)*.75+9)
    const alpha=Math.min(1,1.19-(cz-z)/60)
    for(let x=start-extent;x<=start+extent;x+=2){
      const bridge=x>=-100&&x<-6&&z>=-56&&z<-50
      if(!bridge&&edge(x+1,z+1)>0)continue
      const a=project(x,0,z),b=project(x+2,0,z)
      if(a.d<=2.1||b.x<0||a.x>innerWidth)continue
      const corners=[point(x,z),point(x+2,z),point(x+2,z+2),point(x,z+2)]
      ctx.globalAlpha=alpha
      if(bridge){
        polygon(corners,'#86614a')
        ctx.strokeStyle='#473326'
        for(let i=0;i<8;i++){
          const start=project(x+i*.25,0,z),end=project(x+i*.25,0,z+2)
          ctx.beginPath();ctx.moveTo(start.x,start.y);ctx.lineTo(end.x,end.y);ctx.stroke()
        }
        continue
      }
      const n=Math.round(6*Math.sin(.3*x-.7*z)+7*Math.cos(x*.29+z*.22))
      const grass='rgb('+(122+n)+','+(115+n)+','+(55+n)+')'
      polygon(corners,grass)
      const path=clip(corners,'road'),water=clip(corners,'water')
      polygon(path,'#aa8457')
      polygon(water,'#40767b')
      const wet=water.length>2
      ctx.globalAlpha=alpha*.71
      const count=Math.ceil((wet?8:path.length===4?9:35)*Math.min(1,a.s/58))
      for(let i=1;i<=count;i++){
        const u=.5+.49*Math.sin(i*23+x*17+z),v=.5+.49*Math.cos(i*6.712+z*11-x*.32)
        const p=project(x+u*2,0,z+v*2)
        const blend=k=>(corners[0][k]*(1-u)+corners[1][k]*u)*(1-v)+(corners[3][k]*(1-u)+corners[2][k]*u)*v
        if(wet&&blend('water')<0){
          ctx.fillStyle=i%3?'#c7d5b4':'#83adb4'
          ctx.fillRect(p.x,p.y,p.s*(.06+.25*v),p.s*.014)
        }else if(path.length&&blend('road')<0){
          ctx.fillStyle=i%4?'#775438':'#f5c374'
          ctx.fillRect(p.x,p.y,p.s*.062,p.s*.015)
        }else{
          ctx.fillStyle=i%3?'#d3a444':'#fbe2a2'
          ctx.beginPath();ctx.moveTo(p.x,p.y)
          ctx.lineTo(p.x+p.s*.035,p.y)
          ctx.lineTo(p.x+p.s*.068,p.y-p.s*(.035+.19*u));ctx.fill()
        }
      }
    }
  }
  ctx.restore()
}
