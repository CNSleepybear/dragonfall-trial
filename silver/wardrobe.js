// The portrait requires no GL context. Only the full length inspection borrows
// an actor from the same pool as the city, once the player stops switching.
import * as T from '../l-BkoRo2O1y41P.js'
import {preloadSilverHeroes,createSilverGameHero} from '../actors/silver-hero-actor.js'

export async function wardrobe(stage,index,rotation,alive){
  await preloadSilverHeroes([index])
  if(!alive())return
  const canvas=document.createElement('canvas')
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true})
  if(!gl)return
  const view=new T.a2({canvas,context:gl,alpha:true,antialias:true})
  const scene=new T.a4(),camera=new T.y(29,1,.1,20)
  scene.add(new T.ah(0xe0ecff,0x494459,1.38))
  for(const [color,power,x,y,z] of [[0xffe5d2,2.28,4,5,4],[0x849fff,2.6,-4,2,-3],[0xffc47c,3.25,2,4,-4]]){
    const light=new T.ac(color,power)
    light.position.set(x,y,z)
    scene.add(light)
  }
  const hero=createSilverGameHero(index,scene)
  const position=hero.root.position.clone(),orientation=hero.root.quaternion.clone()
  hero.root.rotation.set(0,0,0)
  hero.root.position.set(0,0,0)
  hero.sa.setWeaponVisible(false)
  hero.sa.player.play('idle',0)
  scene.add(hero.root)
  canvas.className='df-live'
  canvas.setAttribute('aria-hidden','true')
  stage.appendChild(canvas)
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
  let raf,prev=0,angle=NaN,closed=false
  function close(){
    if(closed)return
    closed=true
    cancelAnimationFrame(raf)
    stage.classList.remove('df-loaded')
    scene.remove(hero.root)
    hero.sa.setWeaponVisible(true)
    hero.root.quaternion.copy(orientation)
    hero.root.position.copy(position)
    hero.sa.player.play('cb_idle',0)
    hero.dispose()
    view.dispose()
    canvas.remove()
    view.forceContextLoss()
  }
  function tick(now){
    if(closed)return
    if(!alive()||gl.isContextLost()){close();return}
    raf=requestAnimationFrame(tick)
    const next=rotation()*Math.PI/48
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const scale=Math.min(devicePixelRatio||1,1.6,1250/h)
    const width=Math.floor(scale*w),height=Math.floor(scale*h)
    const resize=canvas.width!==width||canvas.height!==height
    if(!resize&&angle===next&&(reduced||now-prev<33))return
    if(resize){
      view.setSize(width,height,false)
      camera.aspect=w/h;camera.updateProjectionMatrix()
    }
    hero.sa.update(reduced?.016:Math.min(.05,(now-prev)/1000),true)
    prev=now;angle=next
    const d=4.42
    camera.position.set(-Math.sin(angle)*d,1.14,Math.cos(angle)*d)
    camera.lookAt(0,.83,0)
    view.render(scene,camera)
    stage.classList.add('df-loaded')
  }
  canvas.addEventListener('webglcontextlost',close,{once:true})
  tick(performance.now())
  return close
}
