// Jinyu's swept locks and the pin sit in Head space, measured in millimetres.
// Long shapes use a tapered elliptical section. Metal veins share the leaf curves.
import {B as Geometry,o as Attribute,M as Material,c as Mesh,D as Double,V as V,C as Color} from '../l-BkoRo2O1y41P.js'
const {sin,cos,max,min,pow,PI,abs}=Math
const dir=(...xyz)=>new V(...xyz).normalize()
function cubic(path,t){
 const s=1-t
 return new V(...path[0].map((v,k)=>s*s*s*v+3*s*s*t*path[1][k]+3*s*t*t*path[2][k]+t*t*t*path[3][k]))
}
function factory(){
 const xyz=[],pigment=[],tri=[],attr=[]
 function tube(path,normal,width,depth,palette,ctx={}){
    const {steps=18,n=10,lock=0,radius=()=>1,twist=0}=ctx
    const colors=palette.map(c=>new Color(c))
    let b=new V(),u=new V(),v=new V()
    for(let i=0;i<=steps;i++){
       const f=i/steps,m=cubic(path,f),t=cubic(path,min(1,f+.001)).sub(cubic(path,max(0,f-.001))).normalize()
       b.copy(normal).cross(t).normalize()
       u.copy(b).applyAxisAngle(t,twist*f)
       v.copy(t).cross(u)
       const lift=max(.009,radius(f)),h=f*(colors.length-1),j=min(colors.length-2,Math.floor(h))
       const c=colors[j].clone().lerp(colors[j+1],h-j)
       const start=xyz.length/3
       for(let k=0;k<n;k++){
          const a=2*PI*k/n,x=cos(a),z=sin(a)
          const p=m.clone().addScaledVector(u,width*x*lift).addScaledVector(v,depth*z*lift)
          xyz.push(.001*p.x,.001*p.y,.001*p.z)
          const lum=(.76+.24*z+.056*cos(17*x+4*f))*(lock>0?.83+.21*abs(x):1)
          pigment.push(lum*c.r,lum*c.g,lum*c.b)
          attr.push(lock?f*f:0,x,f,lock)
          if(i){const l=start+k,r=start+(k+1)%n;tri.push(l-n,r-n,l,l,r-n,r)}
       }
    }
 }
 function mesh(parent,name,metal,rough){
   const geo=new Geometry()
   for(const [k,data,m] of [['position',xyz,3],['color',pigment,3],['curl',attr,4]])geo.setAttribute(k,new Attribute(data,m))
   geo.setIndex(tri);geo.computeVertexNormals();geo.computeBoundingSphere()
   const mat=new Material({roughness:rough,metalness:metal,vertexColors:true,side:Double})
   const m=new Mesh(geo,mat);m.name=name;m.receiveShadow=true;parent.add(m)
   return m
 }
 return {mesh,tube}
}
function locks(parent,flow){
 const strands=factory()
 const swept=[
   [[-18,74,-48],[-50,45,-109],[-88,-64,-119],[-111,-73,-53]],
   [[8,70,-47],[-12,45,-145],[-67,-73,-140],[-94,-115,-64]],
   [[13,73,-45],[20,40,-159],[-30,-91,-152],[-63,-145,-75]],
   [[11,64,-47],[62,9,-157],[-17,-128,-136],[33,-156,-98]],
   [[43,59,-39],[101,18,-122],[57,-59,-147],[29,-122,-114]],
   [[55,52,-39],[101,11,-108],[106,-71,-95],[77,-122,-60]],
   [[-4,51,-84],[-43,16,-149],[8,-65,-139],[-58,-83,-132]],
   [[-35,45,-66],[-91,6,-114],[-79,-59,-122],[-129,-85,-77]],
   [[-64,42,-42],[-130,-25,-59],[-76,-74,-86],[-104,-123,-44]],
   [[58,31,-71],[100,-23,-110],[71,-80,-113],[106,-127,-53]],
   [[-31,-10,-89],[-52,-83,-147],[-5,-93,-131],[-24,-169,-102]],
   [[4,-6,-94],[-11,-57,-156],[44,-95,-142],[37,-170,-105]],
   [[19,-41,-110],[30,-69,-150],[89,-101,-112],[93,-134,-109]],
   [[-56,-6,-91],[-54,-46,-153],[-93,-96,-78],[-119,-98,-91]]
 ]
 const palette=[0x4a1019,0x7d1824,0xac2e32,0x78101e,0x530915]
 swept.forEach((path,i)=>{
    const s=i%3,w=i<6?10.4+s:4.3+s*.67,z=i===6?1.4:1
    const axis=dir(.0075*path[2][0],.06,-1)
    const shape=f=>pow(sin(PI*pow(f,.8)),.76)*(.67+.47*(1-f))
    strands.tube(path,axis,w,4.4*z,palette,{lock:i+1,twist:(s-1)*.81+.19,radius:shape,steps:23,n:12})
    const fine=path.map(([x,y,z],j)=>[x+(s-1)*[1,4,1,13][j],y+[0,9,-1,-8][j],z-[0,7,5,0][j]])
    strands.tube(fine,axis,1.22,.87,[0x550e1c,0xb73732,0x972132,0x6a0b17],{lock:i+1,steps:21,n:5,radius:shape})
 })
 const hair=strands.mesh(parent,'Nape · layered locks',.035,.51)
 hair.position.set(0,-.009,-.015);hair.scale.set(1.064,1.064,1.053)
 hair.material.customProgramCacheKey=()=> 'jinyu30-silk-hair'
 hair.material.onBeforeCompile=s=>{
   s.uniforms.ripple={value:flow}
   s.vertexShader='uniform vec4 ripple; attribute vec4 curl; varying vec3 strand;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float id=curl.w,u=curl.z;
    float wave=sin(ripple.w*3.6-3.9*u+id*1.345);
    float pace=mix(.67,1.,.5+.5*sin(8.1*id));
    transformed.x+=curl.x*pace*(.019*ripple.x+.0034*wave);
    transformed.z-=curl.x*pace*(.027*ripple.y+.003*wave+.006*ripple.z);
    transformed.y+=curl.x*pace*(.009*ripple.y+.002*wave+.005*ripple.z);
    strand=curl.yzw;
   `)
   s.fragmentShader='varying vec3 strand;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float w=strand.x, f=strand.y, p=strand.z;
     float stroke=86.*w+1.85*sin(3.1*f+1.3*p);
     float fiber=1.-smoothstep(.26,3.1,fwidth(stroke));
     float sheen=exp(-pow(abs(f-.39-.063*sin(w*2.+p))*13.,2.));
     diffuseColor.rgb*=1.+.16*fiber*cos(stroke)+.38*sheen;
     totalEmissiveRadiance+=.28*diffuseColor.rgb;
   `)
 }
 return hair
}
function pin(parent,flow){
 const metal=factory(),axis=dir(.92,.015,.62)
 const brass=[0x8a4321,0xf7cb79,0xffe3a1,0xb77539],lacquer=[0x4a1829,0xad2b25,0x611322],edge=[0xffecb4,0xe4a75f]
 // Feather paths on an oblique comb tucked behind the star at the left temple.
 const fan=[
 [[94,-10,-60],[107,4,-85],[107,50,-108],[103,73,-105]],
 [[96,-11,-62],[121,2,-77],[126,48,-106],[133,66,-120]],
 [[97,-12,-63],[111,-7,-91],[145,29,-97],[154,38,-128]],
 [[97,-12,-63],[117,-13,-80],[146,3,-99],[157,-1,-119]],
 [[97,-14,-61],[105,-26,-93],[141,-24,-84],[139,-34,-113]]
 ]
 const shape=t=>pow(sin(PI*pow(t,.69)),.79)
 fan.forEach((p,i)=>{
    const w=[6.6,9.85,9.2,7.6,5.4][i]
    metal.tube(p,axis,w,2.88,brass,{steps:18,radius:shape,twist:.2})
    const offset=k=>p.map(([x,y,z],j)=>[x+[1,k,k,0][j],y,z+[1,k*.66,k*.66,0][j]])
    metal.tube(offset(2.75),axis,w*.65,1.25,lacquer,{radius:shape,twist:.2})
    metal.tube(offset(4.4),axis,.83,.58,edge,{radius:shape,n:6})
    metal.tube(offset(-2.7),axis,w*.66,1.25,lacquer,{radius:shape,twist:.2})
    metal.tube(offset(-4.4),axis,.85,.61,edge,{radius:shape,n:6})
 })
 const point=(x,y,z,wide,high,color)=>{
   const q=[-1,-.29,.29,1].map(d=>[x,y+high*d,z])
   metal.tube(q,axis,wide,wide,color,{n:8,steps:6,radius:t=>1-abs(2*t-1)})
 }
 for(const [x,y,z,s] of [[106,-11,-66,1],[114,1,-81,.45],[110,-27,-71,.33]]){
    point(x,y,z,10*s,17*s,brass);point(x+6*s,y,z+4*s,7.6*s,13*s,[0x6e0f26,0xff6835,0x851827])
 }
 // Openwork outer scrolls frame the stone.
 for(const path of [
    [[96,3,-54],[148,31,-78],[144,-29,-118],[118,-20,-85]],
    [[112,-15,-65],[132,-12,-71],[121,22,-96],[115,14,-78]],
    [[109,-7,-68],[95,-8,-65],[92,-34,-52],[114,-49,-75]]
 ]){
    metal.tube(path,axis,1.84,1.46,brass,{radius:t=>.98-.92*t**4,steps:24,n:7})
 }
 // Short chain under the outer feather. The free end inherits head acceleration.
 metal.tube([[125,-24,-88],[128,-38,-91],[126,-49,-94],[123,-61,-90]],axis,1.2,1.2,brass,{steps:13,n:6})
 for(const [x,y,z,w,h,c] of [[126,-40,-91,3,4,edge],[125,-51,-92,2.6,3,edge],[123,-69,-90,5.8,13,brass],[123,-68,-90,6.1,9,lacquer],[123,-85,-89,2.1,4,edge]]){
    point(x,y,z,w,h,c)
 }
 const m=metal.mesh(parent,'Phoenix · comb',.32,.31)
 m.position.set(.031,.003,-.004)
 m.material.customProgramCacheKey=()=> 'jinyu30-brass'
 m.material.onBeforeCompile=s=>{
   s.uniforms.ripple={value:flow}
   s.vertexShader='uniform vec4 ripple;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float drop=smoothstep(.026,.073,-position.y)*smoothstep(.113,.122,position.x);
     transformed.x+=drop*(.008*ripple.x+.002*sin(ripple.w*3.6));
     transformed.z-=drop*(.014*ripple.y+.003*sin(ripple.w*3.6+.7)+.014*ripple.z);
     transformed.y+=drop*(.005*ripple.y+.009*ripple.z);
   `)
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   totalEmissiveRadiance+=.34*diffuseColor.rgb;
 `)}
 return m
}
export function ornaments(head){
 const flow=new Float32Array(4),hair=locks(head,flow),comb=pin(head,flow)
 const group=[hair,comb]
 let dx=0,dy=0,yaw=0
 return {
   tick(dt,clock,a,go,speed,spin){
      const turn=head.rotation.y
      if(dt<=0||dt>.11){yaw=turn;dx=dy=0;flow.fill(0)}
      const lag=min(2,max(-2,.12*spin+.06*(turn-yaw)/max(dt,.001)))
      yaw=turn
      const gait=go*min(1,speed/6)
      const drive=['heavy','light','dodge','skill'].includes(a.state)?sin(PI*(a.phase||0))**2:0
      const n=max(1,Math.ceil(dt*120)),h=min(dt,.1)/n
      for(let i=0;i<n;i++){
        dx+=(165*(lag-flow[0])-15*dx)*h;flow[0]+=dx*h
        dy+=(145*(gait+.52*drive-flow[1])-13*dy)*h;flow[1]+=dy*h
      }
      flow[2]=drive;flow[3]=clock
   },
   dispose(){for(const m of group){m.removeFromParent();m.geometry.dispose();m.material.dispose()}}
 }
}
