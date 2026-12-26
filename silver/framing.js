// Keep input axes stable during lock-on. Offset the lens, never the simulation,
// so a close opponent stays visible to the right of the player's silhouette.
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
const blend=(a,b,dt,k)=>a+(b-a)*-Math.expm1(-k*dt)
export const shortArc=a=>Math.atan2(Math.sin(a),Math.cos(a))
export const validFoe=e=>!!e&&e.hp>0&&e.state!=='dead'&&(!e.eco||e.eco.engaged)

export function chooseFoe(g,dir=0){
  const hero=g.hero
  if(!hero||hero.down||!g.waveActive)return null
  if(!dir||!validFoe(g.lock)){
    let nearest=null,range=Infinity
    for(const e of g.enemies){
      if(!validFoe(e))continue
      const distance=(hero.x-e.x)**2+(hero.z-e.z)**2
      if(distance<range){range=distance;nearest=e}
    }
    return nearest
  }
  // Establish an actual circular order on manual input, including groups
  // standing on exactly the same bearing. Stable sorting breaks equal ties.
  const bearing=e=>Math.atan2(hero.x-e.x,hero.z-e.z)
  const distance=e=>(hero.x-e.x)**2+(hero.z-e.z)**2
  const ring=g.enemies.filter(validFoe).sort((a,b)=>bearing(b)-bearing(a)||distance(a)-distance(b))
  const i=ring.indexOf(g.lock)
  return i<0?chooseFoe(g):ring[(i+Math.sign(dir)+ring.length)%ring.length]

}

export function lockView(g,dt){
  const u=g.hero
  if(g.mode!=='playing'||!g.autoLock||!g.waveActive||!u||u.down){
    g.orbitVelocity=0
    return
  }
  if(!validFoe(g.lock))g.lock=chooseFoe(g)
  const target=g.lock
  if(!target||dt<=0)return
  const x=u.x-target.x,z=u.z-target.z,d=Math.hypot(x,z)
  // Cap acceleration on target changes and avoid looking backwards when
  // the two collision centres coincide for a frame.
  if(d>.38){
    const error=shortArc(Math.atan2(x,z)-g.camYaw)
    const limit=g.calmView?3.35:d<3?5.7:4.2
    const aim=clamp(error*10.6,-limit,limit)
    g.orbitVelocity=blend(g.orbitVelocity||0,aim,dt,26)
    const delta=clamp(g.orbitVelocity*dt,-Math.abs(error),Math.abs(error))
    g.camYaw+=delta
  }
  const ground=g.world.ground
  const incline=ground?Math.atan2(ground(target.x,target.z)-ground(u.x,u.z),Math.max(2,d)):0
  const high=clamp((target.model?.height||2)-2,0,2)
  const pitch=clamp(.135+.255*Math.min(1,4/Math.max(1,d))+.198*(g.crowding||0)-.38*incline-.025*high,.095,.64)
  g.camPitch=blend(g.camPitch,pitch,dt,4)
}

export function frameLens(g,u,dt){
  const f=g.lens46??={weight:0,boom:0,lift:0,range:0,drive:0,roll:0}
  const target=g.autoLock&&g.waveActive&&validFoe(g.lock)?g.lock:null
  const d=target?Math.hypot(target.x-u.x,target.z-u.z):0
  const weight=target?clamp((18-d)/6,0,1):0
  const aspect=clamp((g.camera.aspect-.3)/1.15,.14,1)
  f.weight=blend(f.weight,weight,dt,6.8)
  f.range=blend(f.range,Math.min(1.18,d*.35),dt,7.5)
  const dz=target&&g.world.ground?g.world.ground(target.x,target.z)-g.world.ground(u.x,u.z):0
  const lift=target?clamp((target.model?.height-1.8||0)*.13+.23*dz,-.38,.69):0
  f.lift=blend(f.lift,lift+Math.min(.34,(u.jumpHeight||0)*.33),dt,7)
  const pressure=target?clamp((4.35-d)*.46,0,1):0
  // Rotate a constant-length boom out of the line of fire. Keep yaw (and
  // therefore combat-relative movement) independent of the lens offset.
  const flank=.17+pressure*(.23+.17*(g.crowding||0))
  f.boom=blend(f.boom,flank*aspect,dt,7.4)
  const running=u.speed>5&&!target&&!u.atk&&!u.dodgeT&&!g.calmView
  f.drive=blend(f.drive,running?1:0,dt,running?3.2:5.2)
  const move=u.atk
  const focus=move?.execute&&!g.calmView?Math.sin(Math.PI*clamp(move.t/Math.max(.01,move.dur),0,1)):0
  const base=g.baseFov??(g.baseFov=g.camera.fov)
  const fov=base+f.drive*2.25+(1-aspect)*5*f.weight-6.8*focus
  if(Math.abs(g.camera.fov-fov)>.008){
    g.camera.fov=blend(g.camera.fov,fov,dt,12)
    g.camera.updateProjectionMatrix()
  }
  const impulse=g.hit46
  f.kick=f.pitch=f.roll=0
  if(impulse&&!g.calmView){
    impulse.age+=dt
    const t=impulse.age
    if(t>.36)g.hit46=null
    else{
      const damp=Math.exp(-13*t)*impulse.scale
      f.kick=damp*(Math.cos(34*t)-.18*Math.sin(66*t))
      f.pitch=.36*damp*Math.sin(t*39)
      f.roll=impulse.side*.082*damp*Math.sin(t*33)
    }
  }
  return f
}
