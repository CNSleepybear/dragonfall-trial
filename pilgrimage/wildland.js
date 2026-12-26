import * as T from '../l-BkoRo2O1y41P.js'
import {camps,ground,constrain} from './land44-ground.js'
import {atelier,architecture} from './land44-masonry.js'
import {preferences} from '../silver/finish.js'
import {materials} from './land45-surfaces.js'
import {sky,earth,weather,nearClip} from './land44-earth.js'
export {ground,constrain,routes,camps,stream} from './land44-ground.js'
const {sin}=Math

function campfires(root,frame) {
  return camps.map((l,idx)=>{
    const {post,put}=frame(l.x,ground(l.x,l.z),l.z)
    const trim=[0x9d7051,0xac6933,0xbc9160][idx]
    const base=[0x324659,0x452334,0x273957][idx]
    post(base,0,.11,0,1.12,.22);post(trim,0,.24,0,.91,.074)
    put('taper',base,0,.73,0,.76,.96,.76)
    post(trim,0,1.24,0,.71,.13)
    post(base,0,1.31,0,.58,.064)
    const group=new T.G()
    group.position.set(l.x,ground(l.x,l.z),l.z);root.add(group)
    const coreMat=nearClip(new T.g({color:0x7e889c}))
    const core=new T.c(new T.a8(.32,0),coreMat)
    core.position.y=1.95;core.scale.y=1.49
    const gilding=nearClip(new T.M({color:0xf7c586,metalness:.48,roughness:.39}))
    const r1=new T.c(new T.aa(.56,.028,6,40),gilding)
    const r2=new T.c(new T.aa(.69,.023,6,40),gilding)
    r1.position.y=r2.position.y=1.95
    r1.rotation.x=1.1;r2.rotation.z=.34
    const light=new T.a6(l.color,0,12,2)
    light.position.y=2.25
    const groundRing=new T.c(new T.a9(1.68,1.76,72),new T.g({color:l.color,transparent:true,opacity:.36,depthWrite:false}))
    groundRing.rotation.x=-Math.PI/2;groundRing.position.y=.025
    group.add(core,r1,r2,light,groundRing)
    return {...l,idx,group,core,coreMat,r1,r2,light,groundRing,lit:false,healCooldown:0}
  })
}

export function buildWildland(scene){
  const root=new T.G()
  root.name='烬潮原'
  scene.add(root)
  scene.background=new T.C(0xe3c8be)
  scene.fog=new T.a5(0xb1abae,.0115)
  const hemi=new T.ah(0xd0dcff,0x68546a,1.02)
  const keyLight=new T.ac(0xffdfb4,2.24)
  keyLight.castShadow=true
  keyLight.shadow.mapSize.set(1024,1024)
  Object.assign(keyLight.shadow.camera,{near:2,far:82,left:-18,right:18,top:18,bottom:-18})
  keyLight.shadow.camera.updateProjectionMatrix()
  keyLight.shadow.bias=-.00036
  keyLight.shadow.normalBias=.026
  const fill=new T.ac(0xbcd7ff,.72)
  fill.position.set(12,15,-8)
  const rim=new T.ac(0xffdfab,.76)
  rim.position.set(-2,8,15)
  root.add(hemi,keyLight,keyLight.target,fill,rim)
  const clock={value:0},depth={value:5.1},dusk={value:0},storm={value:0},steps=[]
  sky(root,clock,dusk,storm)
  const focusAt={value:new T.V()}
  const limited=typeof navigator!=='undefined'&&navigator.deviceMemory>0&&navigator.deviceMemory<4
  const rich=!limited&&!['low','flat'].includes(preferences().quality)
  const ctx=materials(clock,focusAt,rich)
  earth(root,ctx)
  weather(root,clock,steps)
  const {frame,bake}=atelier(root,depth,ctx)
  architecture(root,frame,steps,{...ctx,dusk})
  const lamps=campfires(root,frame)
  bake()
  const morning=new T.C(0xb1abae),night=new T.C(0x696885)
  const flame=new T.C(0xffdfab),moon=new T.C(0xb9b6ff)
  let act=0
  const world={
    root,lamps,ready:ctx.ready,sightDepth:depth,columns:[],keyLight,hemi,fill,rim,ground,constrain,
    setAct(i){act=Math.max(0,Math.min(1,i/3))},
    setLampLit(i,on){
      const l=lamps[i]
      if(!l)return
      l.lit=!!on;l.coreMat.color.set(on?l.color:0x7e889c)
      l.light.intensity=on?17:0;l.groundRing.material.opacity=on?.94:.36
    },
    resetLamps(){
      lamps.forEach((l,i)=>{l.healCooldown=0;world.setLampLit(i,false)})
      act=dusk.value=0
    },
    update(dt,focus){
      const t=clock.value+=dt
      const x=focus?.x||0,z=focus?.z??-63,y=ground(x,z)
      focusAt.value.set(x,y,z)
      const weather=1-Math.exp(-1.27*dt)
      const overcast=Math.max(0,Math.min(1,(z-11)/44))
      storm.value+=(overcast-storm.value)*weather
      dusk.value+=(Math.min(1,act*.38+overcast*.82)-dusk.value)*weather
      scene.fog.color.copy(morning).lerp(night,dusk.value)
      rim.color.copy(flame).lerp(moon,dusk.value)
      rim.intensity=.76+storm.value*1.04*Math.pow(Math.max(0,Math.cos(t*.93)),144)
      keyLight.position.set(x-16,y+25,z+20.25)
      keyLight.target.position.set(x,y,z)
      for(const l of lamps){
        l.core.rotation.y+=dt*(l.lit?1.75:.55)
        l.core.position.y=1.95+.089*sin(t*2+l.idx)
        l.r1.rotation.y+=dt*(l.lit?1.6:.43)
        l.r2.rotation.y-=dt*(l.lit?1.3:.3)
        if(l.lit)l.light.intensity=17+2.7*sin(t*4+l.idx)
      }
      for(const step of steps)step(t,dt,x,y,z)
    }
  }
  world.update(0)
  return world
}
