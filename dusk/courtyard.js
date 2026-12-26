// One dynamic draw: disturbed ground litter, ember trails at a shoe plant,
// and distant rooks wheeling across the gap in the broken aqueduct.
import {B as Geometry,b as Attribute,c as Mesh,j as Shader,V as Vector,D as Double} from '../l-BkoRo2O1y41P.js'
import {inVale} from '../vale/land.js'
const {sin,cos,abs,hypot,exp,PI}=Math
const clamp=u=>Math.max(0,Math.min(1,u))
const ease=u=>{u=clamp(u);return u*u*(3-2*u)}
const colours=[[1.08,.56,.094],[.57,.20,.053],[.94,.76,.39],[.95,.39,.048]]
const getRand=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)

// A continuous response to acceleration, weapon load and braking, before
// obstacle resolution. No yaw rotation, roll or cursor displacement on input.
export function followThrough(){
  let leadX=0,leadZ=0,tuck=0,lift=0
  function reset(){leadX=leadZ=tuck=lift=0}
  return {
    reset,
    frame(hero,dt,aim,enabled){
      if(!enabled||hero.down||!Number.isFinite(dt)){reset();return 0}
      const k=1-exp(-12*Math.min(.12,dt))
      const forward=hero.moveForward||0,side=hero.moveSide||0
      const soft=hero.lock?.hp>0?.25:1
      const stride=hero.groundSpeed>0?Math.min(.60,hero.groundSpeed*.071)*soft:0
      const x=sin(hero.yaw),z=cos(hero.yaw)
      const attack=hero.attack, heavy=hero.state==='heavy'
      const t=attack?.hits?.[0]||1
      const u=hero.age/t
      const drive=heavy&&attack?ease(u/.65)*(1-ease((u-.68)/.52)):0
      const recovery=heavy&&attack?ease((u-.72)/.3)*(1-ease((u-1.04)/.7)):0
      const rush=hero.state==='dodge'?.24*sin(PI*hero.phase):0
      const follow=hero.state==='light'&&attack?.landed?.078*(1-ease((u-1)/1.3)):0
      const push=.18*recovery-.06*drive+follow
      leadX+=((x*forward+z*side)*stride+x*push+sin(hero.dodgeYaw||0)*rush-leadX)*k
      leadZ+=((z*forward-x*side)*stride+z*push+cos(hero.dodgeYaw||0)*rush-leadZ)*k
      tuck+=(-1.6*drive+1.55*recovery-tuck)*k
      lift+=(-.09*drive+.07*recovery-.18*rush-lift)*k
      aim.x+=leadX;aim.z+=leadZ;aim.y+=lift
      return tuck
    }
  }
}
export function buildCourtyard(scene,high,floor){
  const geom=new Geometry(), pos=new Float32Array(4096*3), light=new Float32Array(4096*4)
  const points=new Attribute(pos,3), tint=new Attribute(light,4)
  geom.setAttribute('position',points);geom.setAttribute('ink',tint)
  const mat=new Shader({
    transparent:true,depthTest:true,depthWrite:false,side:Double,
    vertexShader:`attribute vec4 ink; varying vec4 vInk;
     void main(){vInk=ink;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec4 vInk;
      void main(){gl_FragColor=vInk;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  mat.forceSinglePass=true
  const mesh=new Mesh(geom,mat)
  mesh.name='落星庭 · 风过残叶';mesh.frustumCulled=false;mesh.renderOrder=2
  mesh.visible=false;scene.add(mesh)
  let cursor=0, lastTime=-1, previous=null
  const rng=getRand(84251), stepState=new Map(), foot=new Vector(), motes=[]
  const litter=Array.from({length:high?258:76},(_,i)=>{
    const x=(rng()-.5)*(i%3?16:48),z=24-rng()*38
    return {x,z,y:floor(x,z)+.053,angle:rng()*6.28,size:.031+.071*rng(),col:colours[i%4],
      vx:0,vz:0,h:0,vy:0,age:0}
  })
  function vertex(x,y,z,c,a,gain=1){
    let i=cursor*3;pos[i]=x;pos[i+1]=y;pos[i+2]=z
    i=cursor*4;light[i]=c[0]*gain;light[i+1]=c[1]*gain;light[i+2]=c[2]*gain;light[i+3]=a;cursor++
  }
  function leaf(x,y,z,theta,flap,r,c,opacity){
    const dx=cos(theta)*r,dz=sin(theta)*r,w=.38*cos(flap),b=.54*r*sin(flap)
    vertex(x-dx,y,z-dz,c,opacity,.6);vertex(x+w*dz,y+b,z-w*dx,c,opacity,1.28);vertex(x+dx,y,z+dz,c,opacity)
    vertex(x-dx,y,z-dz,c,opacity,.6);vertex(x-w*dz,y-b*.45,z+w*dx,c,opacity,.56);vertex(x+dx,y,z+dz,c,opacity)
  }
  function scatter(x,y,z,yaw,power){
    const n=Math.ceil(power*(high?10:4))
    for(let j=0;j<n;j++){
      const angle=yaw+PI+(rng()-.5)*2.4, v=power*(.44+1.38*rng())
      if(motes.length>=88)motes.shift()
      motes.push({x,y:y+.054,z,vx:v*sin(angle),vz:v*cos(angle),dy:.48+v*.67,t:0,
        end:.21+.24*rng(),r:.018+.036*rng(),angle,c:colours[j%4]})
    }
  }
  function sampleFeet(nodes){
    for(const {a:p,node} of nodes){
      if(p.type||!node.sa)continue
      let prev=stepState.get(p.id)
      if(!prev){prev={x:p.x,z:p.z,h:[0,0],timer:0};stepState.set(p.id,prev)}
      const moved=hypot(p.x-prev.x,p.z-prev.z)
      const run=p.groundSpeed>1.3,slide=p.state==='dodge'
      const yaw=slide?p.dodgeYaw:Math.atan2(p.x-prev.x,p.z-prev.z)
      for(let j=0;j<2;j++){
        const b=node.sa.boneByName[j?'Foot_R':'Foot_L']
        if(!b)continue
        foot.setFromMatrixPosition(b.matrixWorld)
        const height=foot.y-node.root.position.y
        if(moved>.002&&moved<1.7&&prev.timer<=0&&
          ((run&&height<.118&&prev.h[j]>=.118)||(slide&&p.phase<.81&&height<.16))){
          scatter(foot.x,node.root.position.y,foot.z,yaw,slide?1.08:p.state==='sprint'?.78:.49)
          prev.timer=slide?.062:.126
        }
        prev.h[j]=height
      }
      prev.x=p.x;prev.z=p.z
    }
  }
  const soot=[.033,.029,.034],edge=[.19,.125,.082]
  function birds(time,alpha){
    for(let i=0;i<19;i++){
      const a= time*(.154+.004*(i%3))+i*.178+1.94
      const cx=sin(a)*15.9-3+.88*sin(i*137.6),cy=9.8+1.64*sin(i*47)+sin(.62*time+i)+.75*cos(a*2),cz=-22+6*cos(a)-.33*i
      const flap=sin(time*(5.3+(i%4)*.68)+i*1.4)*(.34+.66*ease(sin(a*3+i)))
      const size=.235+(i%7)*.028
      const x=cos(a)*size,z=-sin(a)*size
      for(const sign of [-1,1]){
        const wx=sign*z,wz=-sign*x,y=cy+size*(flap*.46+.17)
        vertex(cx+x*.46,cy,cz+z*.46,edge,alpha)
        vertex(cx+wx*.62,y,cz+wz*.62,soot,alpha)
        vertex(cx-x*.36,cy,cz-z*.36,soot,alpha)
        vertex(cx+wx*.62,y,cz+wz*.62,soot,alpha)
        vertex(cx+wx*1.32-x*.64,cy+flap*size,cz+wz*1.32-z*.64,soot,alpha)
        vertex(cx-x*.24+wx*.21,cy,cz-z*.24+wz*.21,soot,alpha)
      }
    }
  }
  function reset(){
    lastTime=-1;motes.length=0;stepState.clear();mesh.visible=false
  }
  return {reset,frame(game,nodes,hero,time){
    if(previous!==game||time<lastTime){reset();previous=game}
    const dt=lastTime<0?0:Math.min(.085,Math.max(0,time-lastTime));lastTime=time
    cursor=0
    const city=!game.tide&&!game.realm.active&&!inVale(hero)
    if(city&&hero.z>-16){
      if(high)birds(time,.77*ease((hero.z+16)/13))
      for(const m of litter){
        const dist=hypot(hero.x-m.x,hero.z-m.z)
        if(dist>21)continue
        let best=1.35
        for(const p of game.players){
          const d=hypot(p.x-m.x,p.z-m.z)
          const power=p.state==='dodge'?1.8:p.groundSpeed>0?.15*p.groundSpeed:0
          if(d<best&&power>0&&m.age<=0&&d>.01&&dt>0){
            m.vx=(m.x-p.x)/d*power; m.vz=(m.z-p.z)/d*power
            m.vy=power*(.84+.66*rng());m.age=.72;best=d
          }
        }
        if(m.age>0){
          m.age-=dt;m.h=Math.max(0,m.h+m.vy*dt);m.vy-=6.2*dt
          const k=exp(-(m.h>0?2.4:12)*dt)
          m.vx*=k;m.vz*=k;m.x+=dt*m.vx;m.z+=dt*m.vz
          m.y=floor(m.x,m.z)+.053;m.angle+=dt*(m.vx+2*m.vz)
        }
        const wind=sin(1.66*time+.76*m.x+.46*m.z)
        leaf(m.x,m.y+m.h,m.z,m.angle+.07*wind,.26+.21*wind+m.h*11,m.size,m.col,.83*ease((21-dist)/8))
      }
    }
    if(dt>0&&!inVale(hero)&&!game.tide){
      for(const v of stepState.values())v.timer-=dt
      sampleFeet(nodes)
    }
    for(let i=motes.length-1;i>=0;i--){
      const m=motes[i],u=m.t+=dt
      if(u>=m.end){motes.splice(i,1);continue}
      const k=u/m.end
      leaf(m.x+m.vx*u,m.y+Math.max(0,m.dy*u-2.8*u*u),m.z+m.vz*u,m.angle+u*8,u*12,m.r*(1-.72*k),m.c,(1-k)*.94)
    }
    mesh.visible=cursor>0;geom.setDrawRange(0,cursor)
    if(cursor)for(const a of [points,tint]){
      a.clearUpdateRanges();a.addUpdateRange(0,cursor*a.itemSize);a.needsUpdate=true
    }
  }}
}
