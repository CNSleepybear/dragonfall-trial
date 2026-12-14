// Foot headings are kept in world space. The rig can turn under the head without
// spinning two planted soles. All lengths below are in unscaled bind metres.
const {PI,min,max,abs,sin,cos,atan2,exp}=Math
const sat=x=>min(1,max(0,x)),smooth=x=>(x=sat(x))*x*(3-2*x)
const shortest=x=>atan2(sin(x),cos(x))
const clamp=(x,lim)=>min(lim,max(-lim,x))
export function balance(root,hip,chest,head,legs,feet,style){
  let last=0,bearing=0,initial=true,current=-1,elapsed=0,period=0,from=0,next=0
  let mass=0,counter=0,roll=0,rate=0,anticipate=0
  const locks=[0,0]
  function reset(angle){
    last=bearing=locks[0]=locks[1]=angle;current=-1;next=0;elapsed=0;rate=0;initial=false
  }
  return function(dt,state,running,spin,stop,brake,go,phase,speed,direction,stance){
    const angle=root.rotation.y
    const diff=shortest(angle-last);last=angle
    if(initial||dt>.14||abs(diff)>1.75){reset(angle);mass=roll=counter=anticipate=0}
    else bearing+=diff
    const still=state==='idle'&&stop>.35
    const decay=1-exp(-dt*19)
    let shift=0,twist=0,press=0,lead=0
    if(!still){
       reset(angle)
    }else{
      rate+=(clamp(diff/max(dt,.001),7)-rate)*decay
      // Lead the eyes and shoulder before releasing the trailing heel.
      const gaps=[bearing-locks[0],bearing-locks[1]]
      let which=abs(gaps[1])>abs(gaps[0])?1:0
      if(abs(gaps[0]-gaps[1])<.01)which=rate>0?1:0
      const pending=max(abs(gaps[0]),abs(gaps[1]))
      if(current<0&&pending>(abs(rate)>.32?.098:.16)){
        current=which;from=locks[which];elapsed=0
        period=.234-.066*sat(abs(rate)/5)-.016*sat(pending/1.2)
      }
      let lift=0,arc=0
      if(current>=0){
        elapsed+=dt
        const t=sat(elapsed/period)
        const w=smooth((t-.084)/.804)
        // Predict only during swing. Both ends of the arc have zero horizontal velocity.
        const goal=from+clamp(bearing-from+rate*.038*(1-w),1.58)
        if(t<.88||elapsed===dt)next=goal
        locks[current]=from+(next-from)*w
        arc=sin(PI*t)
        const magnitude=sat(abs(next-from)*1.35)
        lift=(.036+.069*magnitude)*arc**1.38
        shift=(current===0?1:-1)*(.036+.019*magnitude)*arc
        press=.033*arc*arc
      }
      for(let i=0;i<2;i++){
        const f=feet[i],turn=shortest(locks[i]-bearing)
        const x=f.target.x,z=f.target.z,cc=cos(turn),ss=sin(turn)
        f.target.x=cc*x+ss*z
        f.target.z=cc*z-ss*x
        f.turn+=turn
        if(i===current){
           const u=sat(elapsed/period)
           f.target.x+=f.side*.032*arc**3
           f.target.y+=lift
           f.pitch=.135*sin(2*PI*u)*arc*arc
        }
      }
      const offset=shortest(.5*(locks[0]+locks[1])-bearing)
      twist=clamp(offset*.85,.99)
      lead=clamp(.057*rate,.29)
      if(elapsed>=period)current=-1
    }
    if(running){
      // The existing cadence and step events are retained. Bank into a bend,
      // with a delayed pelvis and counter-rotation above the rib cage.
      const effort=go*sat(speed/5.8)
      twist=-clamp(spin*.038,.165)*effort
      lead=clamp(spin*.053,.265)*effort
      shift=clamp(.006*spin,.04)*effort
    }
    mass+=(shift-mass)*(1-exp(-dt*25))
    roll+=(press-roll)*(1-exp(-dt*25))
    counter+=(twist-counter)*(1-exp(-dt*31))
    anticipate+=(lead-anticipate)*(1-exp(-dt*17))
    if(stance){
      hip.position.x+=mass;hip.position.y-=roll
      hip.rotation.y+=counter;hip.rotation.z-=.72*mass
      chest.rotation.y+=-.48*counter+.36*anticipate
      chest.rotation.z+=.92*mass
      head.rotation.y+=-.52*counter+.64*anticipate
      head.rotation.z-=.41*mass
    }
    if(state==='idle'&&stop<.46&&brake>0){
       const w=sin(PI*sat(stop/.46))
       hip.position.z+=.025*w*w*brake*direction
       chest.rotation.x+=.063*w*brake*direction
       head.rotation.x-=.057*w*brake*direction
    }
  }
}
