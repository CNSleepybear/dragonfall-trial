import * as T from '../l-BkoRo2O1y41P.js'
import {ground,rng} from './land44-ground.js'

const {sin,cos,abs,max}=Math,tau=2*Math.PI

// A tapering trunk with swept, broken branch fans. Cross the two planes at
// the same root so the nearest trees remain solid when viewed along the rim.
function pines(root,rich){
  const canvas=document.createElement('canvas'),rand=rng(35942)
  canvas.width=rich?256:128;canvas.height=canvas.width*2
  const c=canvas.getContext('2d'),k=canvas.width/256
  c.scale(k,k)
  c.fillStyle='#b8bfcd'
  c.beginPath();c.moveTo(120,512);c.lineTo(128,8);c.lineTo(136,512);c.fill()
  for(let j=0;j<116;j++){
    const t=rand(),y=12+405*t,dx=(j%2?1:-1)*(.22+.78*rand())*(9+100*t**.67)
    c.save()
    c.translate(128,y)
    c.scale(Math.sign(dx),1)
    c.rotate(.21+rand()*.39)
    const L=abs(dx)
    const light=Math.round((1.04-.46*t)*(.56+rand()*.45)*255)
    c.fillStyle='rgb('+[light,light,light].join(',')+')'
    c.beginPath();c.moveTo(0,0)
    for(let i=1;i<21;i++)c.lineTo(i*L*.05,-rand()*10-(i/20)**3*L*.23)
    for(let i=20;i>=0;i--)c.lineTo(i*L*.05,(rand()*14+12)*(1-i/20)-(i/20)**3*L*.23)
    c.fill()
    c.restore()
  }
  const positions=[],uv=[],colors=[],idx=[],tint=new T.C()
  for(let i=0;i<1110;i++){
    const a=rand()*tau
    const r=(106.4+rand()*4)/max(abs(cos(a)),abs(sin(a)))
    const x=cos(a)*r,z=sin(a)*r
    if(z>99&&abs(x)<42||abs(z)<6)continue
    const y=ground(x,z)-1.35
    const h=2.4+(5+rand()*7.4)*(.67+.27*sin(a*25)+.26*cos(a*13))
    tint.set(z>18?0x324259:0x304548).multiplyScalar(.79+.83*rand())
    for(let layer=0;layer<(rich?2:1);layer++){
      const b=a+layer*1.53,w=h*(.21+.108*rand())
      const dx=sin(b)*w,dz=-cos(b)*w,n=positions.length/3
      for(const s of [-1,1])for(const u of [0,1]){
        positions.push(x+dx*s,y+h*u,z+dz*s)
        uv.push(.5+.5*s,u)
        const l=.61+1.19*u
        colors.push(tint.r*l,tint.g*l,tint.b*l)
      }
      idx.push(n,n+1,n+2,n+2,n+1,n+3)
    }
  }
  const geo=new T.B()
  geo.setAttribute('position',new T.o(positions,3))
  geo.setAttribute('uv',new T.o(uv,2))
  geo.setAttribute('color',new T.o(colors,3))
  geo.setIndex(idx)
  const belt=new T.c(geo,new T.g({side:T.D,vertexColors:true,map:new T.a7(canvas),alphaTest:.33}))
  belt.name='暮岚 • 松界'
  root.add(belt)
}

// Ranges stand outside the *square* walkable terrain. The ridges, spurs and
// hanging valleys share a periodic height field, including across the seam.
export function ridges(root,ctx){
  const xyz=[],uv=[],indices=[],n=ctx.rich?768:424,rows=4
  for(let layer=0;layer<2;layer++){
    const start=xyz.length/3
    for(let j=0;j<n;j++){
      const a=j*tau/n,v=a+.72*layer
      const horizon=1-.71*max(0,cos(a),cos(a+.61))**14
      const shoulder=9*cos(7*v)+6*cos(15*v)+3.2*sin(26*v)
      const fold=sin(37*v+.52*sin(12*v))+sin(67*v)*.59+.26*cos(144*v)+.14*sin(v*238)
      const h=6+(27+layer*19+shoulder+fold*3.4)*horizon
      for(let k=0;k<=rows;k++){
        const t=k/rows
        const b=a+(1-t)*(.073*sin(v*5)+.024*cos(v*22))
        const radius=110/max(abs(cos(b)),abs(sin(b)))+layer*43
        const d=radius+t*(33+8*sin(9*v)+fold*5+5*cos(18*v+t*2))
        const y=-6+t*(h+6)+sin(t*Math.PI)*(2.7*sin(21*v+t*3)+fold*2.4)
        xyz.push(sin(b)*d,y,cos(b)*d)
        uv.push(t,layer)
        if(k){
          const p=start+j*(rows+1)+k,q=start+((j+1)%n)*(rows+1)+k
          indices.push(p-1,p,q,q,p-1,q-1)
        }
      }
    }
  }
  const geo=new T.B()
  geo.setAttribute('position',new T.o(xyz,3))
  geo.setAttribute('uv',new T.o(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mat=new T.j({
    side:T.D,
    uniforms:{dusk:ctx.dusk,minute:ctx.clock,ore:ctx.mineral},
    vertexShader:`
      varying vec3 world,face;
      varying vec2 relief;
      void main(){
        relief=uv; world=position; face=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 world,face;
      varying vec2 relief;
      uniform float dusk,minute;
      uniform sampler2D ore;
      void main(){
        float h=world.y;
        vec2 plane=vec2(atan(world.x,world.z)*151.,h);
        vec2 uv=plane+vec2(h*.17,0.);
        vec4 strata=texture2D(ore,uv*vec2(.028,.011));
        vec4 cuts=texture2D(ore,uv*vec2(.12,.051)+strata.rg*.22);
        vec3 w=normalize(face+vec3(strata.x-.52,cuts.y-.52,strata.y-.52)*1.17);
        float light=smoothstep(-.3,.84,dot(w,normalize(vec3(-.71,.58,.38))));
        float grit=clamp((strata.b+cuts.b-.82)*3.,-.33,.28);
        float snow=smoothstep(.50,.76,w.y+.2*grit)*smoothstep(28.,50.,h+12.*grit);
        vec3 rock=mix(vec3(.042,.054,.091),vec3(.195,.163,.179),light);
        rock=mix(rock,mix(vec3(.265,.298,.372),vec3(.55,.47,.43),light),snow);
        rock*=1.+grit;
        float z=length(cameraPosition-world);
        float fold=texture2D(ore,plane*vec2(.007,.042)+minute*.0015).b-.41;
        float cloud=exp(-abs(h-17.-3.*sin(plane.x*.086)-18.*fold)*.133);
        float fog=.14+.37*smoothstep(30.,160.,z)+.24*relief.y+.25*cloud;
        vec3 mist=mix(vec3(.43,.386,.402),vec3(.163,.134,.229),dusk);
        vec3 color=mix(rock*(1.-dusk*.58),mist,min(.94,fog));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.c(geo,mat)
  mesh.name='叠嶂'
  root.add(mesh)
  pines(root,ctx.rich)
}

// The meridian, equator and rim are physical bronze hoops. The inner dial is
// translucent, depth tested, and fades when viewed across the map.
export function orrery(root,steps,ctx){
  const orbit=new T.G(),unit=new T.O()
  orbit.name='天衡 • 蚀日仪'
  orbit.position.set(0,30.9,116)
  orbit.rotation.y=-.1
  root.add(orbit)
  const hoops=new T.h(new T.aa(1,.014,6,96),new T.M({metalness:.47,roughness:.35}),5)
  const fins=new T.h(new T.a8(1,0),new T.M({metalness:.34,roughness:.47}),144)
  orbit.add(hoops,fins)
  const bronze=new T.C(0xe4a252),deep=new T.C(0x463852),steel=new T.C(0x706076)
  for(let i=0;i<5;i++){
    const radius=[12.49,13.4,14.1,13.74,12.12][i]
    unit.scale.set(radius,radius,radius*1.7)
    unit.rotation.set(i===3?.23:0,i===4?.41:0,i*.71)
    unit.updateMatrix()
    hoops.setMatrixAt(i,unit.matrix)
    hoops.setColorAt(i,i===1?deep:bronze)
  }
  for(let i=0;i<144;i++){
    const j=i%72,outer=i>=72,a=tau*j/72
    const d=j%9===0?3.52:j%3===0?1.51:.73
    const r=outer?13.01+d*.65:13.05
    unit.position.set(r*cos(a),r*sin(a),outer?0:-.23)
    unit.rotation.set(outer?.27:0,0,a)
    unit.scale.set(outer?d:1.14,outer?.43:.73,outer?.45:.68)
    unit.updateMatrix()
    fins.setMatrixAt(i,unit.matrix)
    fins.setColorAt(i,outer?bronze:j%3?deep:steel)
  }
  const dial=new T.c(new T.n(39,39),new T.j({
    side:T.D,transparent:true,depthWrite:false,uniforms:{time:ctx.clock},
    vertexShader:`
      varying vec2 p;
      varying float dist;
      void main(){
        p=position.xy;
        vec4 eye=modelViewMatrix*vec4(position,1.);
        dist=-eye.z;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 p;
      varying float dist;
      uniform float time;
      float ink(float d,float width){return 1.-smoothstep(width,width+.08,abs(d));}
      void main(){
        float r=length(p);
        if(r>18.6)discard;
        float a=atan(p.y,p.x);
        float t=time*.096;
        float arc=a*12.+t;
        float polar=cos(arc);
        float corona=abs(r-6.3-.17*cos(arc+1.1*r)-.07*sin(a*32.-4.*t));
        float flare=exp(-corona*.75)*(.47+.39*pow(abs(cos(5.*a+t)),8.));
        float edge=ink(corona,.067)+ink(r-6.92,.013)+ink(r-11.83,.05);
        float scales=ink(r-9.41,.026)+ink(r-9.21,.013);
        float marks=ink(r-10.63,.21+.26*step(.98,polar))*ink(1.-cos(120.*a+10.*t),.07);
        float hands=ink(abs(polar)*1.63-abs(r-8.42),.017)*step(6.72,r);
        float gem=length(vec2(4.*sin(arc*.5),r-10.42));
        float sigil=ink(gem-.71,.024)+ink(gem,.16);
        float spark=pow(max(0.,cos(arc)),31.)*exp(-abs(r-13.62)*.9);
        float shine=flare+.63*spark+.19*exp(-abs(r-12.9)*.66);
        float map=max(0.,edge+.81*scales+marks+hands*.64+sigil);
        vec3 hot=vec3(1.,.41,.12)*(1.+map)+vec3(1.,.66,.28)*spark;
        vec3 core=mix(vec3(.021,.009,.058),vec3(.21,.069,.156),pow(min(1.,r/6.5),3.));
        float cover=1.-smoothstep(5.96,6.54,r);
        vec3 col=mix(hot,core,cover*(1.-min(1.,map)));
        col+=vec3(1.,.46,.22)*shine+.32*map;
        float alpha=max(.91*cover,min(1.,shine+map))*(1.-.8*smoothstep(62.,218.,dist));
        gl_FragColor=vec4(col,alpha);
        #include <colorspace_fragment>
      }`
  }))
  dial.position.z=-1.03
  orbit.add(dial)
  steps.push(t=>{
    orbit.position.y=30.9+.59*sin(t*.51)
    orbit.rotation.z=t*.027
    orbit.rotation.x=sin(t*.31)*.17
    hoops.rotation.z=-t*.069
  })
}
