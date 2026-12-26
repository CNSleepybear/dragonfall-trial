// Hit events arrive after collision resolution. No timers mutate game state.
import {B as Geometry,b as Attribute,c as Mesh,j as Shader,V as V,D as Double} from '../l-BkoRo2O1y41P.js'
const {min,max,exp,sin,cos,PI}=Math
const white=[1,.88,.62],gold=[1,.47,.091],red=[1,.082,.022],blue=[.33,.76,1.]
export function classify(e){
 if(e.type!=='hit')return ''
 if(e.target?.hero!=null)return 'hurt'
 if(e.kind==='parry')return 'parry'
 if((e.actor?.attack?.execution||e.actor?.attack?.fold)&&e.actor.attack.confirmed)return 'return'
 if(e.actor?.hero===0&&e.kind==='skill'&&!e.breaking&&e.actor.attack?.index<4)return 'cut'
 if(e.breaking)return 'break'
 if(e.kind==='heavy'||e.finisher)return 'heavy'
 return e.kind==='skill'?'skill':'light'
}
export function pause39(e,base){
 if(e.type==='parry')return .088
 const label=classify(e)
 const times={cut:.017,parry:.098,return:.116,break:.101,heavy:.079,light:.029,skill:.061,hurt:.056}
 return times[label]?min(.122,.32*base+.68*times[label]):base
}
export function makeImpact(scene,high){
 const capacity=high?720:320
 const points=new Float32Array(capacity*18),colors=new Float32Array(points.length)
 const geo=new Geometry()
 const pos=new Attribute(points,3),col=new Attribute(colors,3)
 geo.setAttribute('position',pos);geo.setAttribute('energy',col)
 const mat=new Shader({blending:2,transparent:true,depthWrite:false,depthTest:true,side:Double,
   vertexShader:`attribute vec3 energy; varying vec3 fire;
    void main(){fire=energy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 fire;
    void main(){gl_FragColor=vec4(fire,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`})
 mat.forceSinglePass=true
 const mesh=new Mesh(geo,mat);mesh.name='余烬 · 触点';mesh.visible=false
 mesh.frustumCulled=false;mesh.renderOrder=8;scene.add(mesh)
 const queue=[],eye=new V(),axis=new V(),sight=new V(),cross=new V(),a=new V(),b=new V()
 let count=0,pulse=0,amount=0,hand=1
 function vert(v,k,color,gain){
   const i=count*3
   points[i]=v.x+cross.x*k;points[i+1]=v.y+cross.y*k;points[i+2]=v.z+cross.z*k
   colors[i]=gain*color[0];colors[i+1]=gain*color[1];colors[i+2]=gain*color[2]
   count++
 }
 function stroke(p,q,r,color,gain,thin=.12){
   if(count+6>points.length/3||gain<.015||r<.00012)return
   axis.subVectors(q,p);sight.subVectors(eye,p);cross.crossVectors(axis,sight).normalize().multiplyScalar(r)
   vert(p,1,color,gain);vert(p,-1,color,gain);vert(q,thin,color,gain*.14)
   vert(q,thin,color,gain*.14);vert(p,-1,color,gain);vert(q,-thin,color,gain*.14)
 }
 function emit(e,point){
    const kind=classify(e)
    if(!kind)return
    const guard=kind==='parry',counter=kind==='return',hurt=kind==='hurt'
    const amount39=guard?1.02:counter?1.15:kind==='break'?1.04:hurt?.78:(kind==='light'||kind==='cut')?.41:kind==='skill'?.73:.87
    let yaw=Math.atan2(e.target.x-e.actor.x,e.target.z-e.actor.z)
    const sign=e.actor.combo===1?-1:1
    let seed=(Math.floor(point.x*1007)+Math.floor(point.z*541)+43557)>>>0
    function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    const center=point.clone()
    if(guard){
       center.x=e.actor.x*.52+e.target.x*.48
       center.z=e.actor.z*.52+e.target.z*.48
       center.y-=.57
    }
    const line=guard?.31:counter?1.24:kind==='heavy'?1.47:kind==='light'?-.42*sign:.56
    const tint=hurt?red:guard?blue:gold
    const sparks=[],N=Math.round((high?37:19)*amount39)
    for(let i=0;i<N;i++){
       const f=rand(),angle=line+(rand()-.5)*(i%3?1.16:4.99)+(i%2?PI:0)
       const width=.004+.012*rand(),k=(2.8+f*6.1)*amount39
       const normal=-.6+rand()*1.11
       const x=cos(angle)*k,z=k*normal
       sparks.push({v:new V(x*cos(yaw)+z*sin(yaw),sin(angle)*k+.92,z*cos(yaw)-x*sin(yaw)),
         width,life:.104+rand()*.198,delay:rand()*.034,c:i%4?tint:white})
    }
    if(queue.length>=6)queue.shift()
    queue.push({center,sparks,tint,age:0,kind,line,yaw,power:amount39})
    if(amount39>amount*exp(-pulse*13)){amount=amount39;pulse=0;hand=sign*(hurt?-1:1)}
 }
 function tick(cam,dt,shake){
    eye.copy(cam.position);count=0
    if(shake&&pulse<.235&&amount>0){
      const t=pulse,w=amount*exp(-16*t),kick=sin(52*t+.27)*w
      cam.rotateX(-.0074*kick);cam.rotateZ(.0096*kick*hand)
      cam.fov-=.91*w*cos(35*t)
      cam.updateProjectionMatrix()
    }
    pulse+=dt
    for(let i=queue.length-1;i>=0;i--){
       const shot=queue[i],{center:o,tint,age,power,line,yaw,kind}=shot
       if(age>.354){queue.splice(i,1);continue}
       const u=age+.008
       const burst=exp(-22*u)*power
       for(let j=0;j<4;j++){
          const angle=line+j*PI*.5,proj=j%2?.44:1
          const r=cos(angle),dist=burst*proj*(kind==='return'?1.91:1.48)
          b.set(o.x+dist*r*cos(yaw),o.y+sin(angle)*dist,o.z-dist*r*sin(yaw))
          stroke(o,b,.085*burst,tint,.65*burst)
          stroke(o,b,.021*burst,white,4.3*burst)
       }
       if((kind==='parry'||kind==='return')&&age<.194){
          const t=age/.194,alpha=(1-t)**2,rad=.125+(.93+.18*power)*(1-(1-t)**3)
          for(let j=0;j<36;j++){
             if(j%9>=7)continue
             for(let k=0;k<2;k++){
                const ang=(j+k)*PI/18+line+.44*t,x=rad*cos(ang),z=.34*rad*sin(ang)
                ;(k?b:a).set(o.x+x*cos(yaw)+z*sin(yaw),o.y+rad*sin(ang),o.z-x*sin(yaw)+z*cos(yaw))
             }
             stroke(a,b,.014*alpha+.002,tint,1.68*alpha,.98)
          }
       }
       for(const m of shot.sparks){
          const t=u-m.delay
          if(t<0||t>m.life)continue
          const v=1-t/m.life
          const end=t+.013,trail=max(0,end-v*.036)
          a.copy(o).addScaledVector(m.v,end*(1-.84*end));a.y-=5.4*end*end
          b.copy(o).addScaledVector(m.v,trail*(1-.84*trail));b.y-=5.4*trail*trail
          stroke(a,b,m.width*(.44+.74*v),m.c,v*(1.4+power))
       }
       shot.age+=max(0,min(.066,dt))
    }
    geo.setDrawRange(0,count);mesh.visible=count>0
    if(count)for(const x of [pos,col]){x.clearUpdateRanges();x.addUpdateRange(0,count*3);x.needsUpdate=true}
 }
 return {tick,emit,reset(){queue.length=count=pulse=amount=0;mesh.visible=false}}
}
