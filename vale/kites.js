import {B as Geometry,b as Attribute,c as Mesh,g as Basic,C as Color,D as Both} from '../l-BkoRo2O1y41P.js'
import {rng,sites,elevation,shrinePoint,bearing,smooth} from './land.js'

// A paper kite catches on the southern marker. Each bell sets a flight loose.
// All wings and streamers update in a single dynamic mesh.
export function kites(scene){
  const {sin,cos}=Math,random=rng(989)
  const cloth=[0xffe9ac,0xf89a5b,0xfdedd0,0xcf3f18,0x8ed9e8].map(hex=>new Color(hex).multiplyScalar(1.65))
  const flock=Array.from({length:40},(_,i)=>({
    site:sites[i%3],phase:random()*6.28,r:9+random()*31,lift:random()*11,scale:.46+.66*random()
  }))
  const geo=new Geometry()
  const position=new Attribute(new Float32Array(41*18*3),3)
  const tint=new Attribute(new Float32Array(position.array.length),3)
  geo.setAttribute('position',position)
  geo.setAttribute('color',tint)
  const mesh=new Mesh(geo,new Basic({vertexColors:true,side:Both}))
  mesh.name='长风 · 纸鸢'
  mesh.frustumCulled=false
  scene.add(mesh)
  let at=0
  function draw(x,y,z,a,tilt,scale,i){
    const dx=cos(a)*scale,dz=sin(a)*scale
    function vertex(u,v,w,k){
      position.setXYZ(at,x+dx*u-dz*w,y+scale*(v+u*tilt),z+dz*u+dx*w)
      const c=cloth[k]
      tint.setXYZ(at++,c.r,c.g,c.b)
    }
    for(const s of [-1,1]){
      const k=(i+(s>0?1:0))%5
      vertex(0,.78,0,0);vertex(s*.65,.17,0,k);vertex(0,-.74,.21,k)
      vertex(0,-.67,.2,0);vertex(.085*s,-.71,.2,3);vertex(.28*s+tilt,-1.36,.57,k)
      vertex(.28*s+tilt,-1.36,.57,k);vertex(.28*s+tilt+.12,-1.32,.53,3);vertex(.43*s,-1.64,1.26+tilt,k)
    }
  }
  return (game,time)=>{
    at=0
    const marker=sites[3]
    if(!game.realm.kite)draw(marker.x,elevation(marker.x,marker.z)+1.84,marker.z-.8,.31,.14*sin(time*3),.78,2)
    // The same piece of paper caught on the marker crosses the eye of
    // the moon. It and the unopened marker use the same slot in the batch.
    if(game.realm.kite&&game.homecoming){
      const t=game.time-game.homecoming.start
      if(t>0&&t<8){
        const f=smooth(.16,5.3,t),sway=sin(t*1.64)
        const [x,z]=shrinePoint(2.26*sway*sin(f*Math.PI)-.81*Math.max(t-5,0),5.8-8.3*f)
        const y=7.24+7.56*f+Math.max(0,t-4)*2.09+.22*sway
        draw(x,y,z,-bearing+.48*sin(t*1.6),.34*cos(4*t),.81*smooth(.12,.86,t)*(1-smooth(6,8,t)),2)
      }
    }
    for(const [i,k] of flock.entries()){
      if(i>3&&!game.realm[k.site.id]&&!game.realm.spire)continue
      const t=k.phase+time*(.14+.02*(i%4))
      draw(k.site.x+cos(t)*k.r,28+k.lift+3*sin(2*t),k.site.z+sin(t)*k.r,
        .57*cos(t),.46*sin(5*t),k.scale,i)
    }
    geo.setDrawRange(0,at)
    position.needsUpdate=tint.needsUpdate=true
  }
}
