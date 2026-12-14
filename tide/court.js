// The stage lives on the far side of the old shoreline, in the game's renderer.
import {B as Geometry,o as F,G as Group,c as Mesh,M as Standard,g as Basic,a7 as Texture,T as Loader,S as SRGB,k as Cylinder,
 aa as Torus,t as Box,n as Plane,a9 as Ring,ab as Sphere,q as Disc,C as Color,V as V,D as Double,l as Sprite,m as SpriteMaterial,j as Shader,P as Points,i as PointMat} from '../l-BkoRo2O1y41P.js'
import {X,Z,lamps,refuge,period} from './trial.js'
const {sin,cos,PI,max,min,abs}=Math,TAU=PI*2
function add(parent,geometry,material,x=0,y=0,z=0){
 const mesh=new Mesh(geometry,material);mesh.position.set(x,y,z);parent.add(mesh)
 return mesh
}
function paint(size,draw){
 const c=document.createElement('canvas');c.width=c.height=size
 draw(c.getContext('2d'),size)
 const m=new Texture(c);m.colorSpace=SRGB;return m
}
function soft(){
 return paint(96,(c,n)=>{
   const r=n/2,g=c.createRadialGradient(r,r,0,r,r,r)
   for(const [t,s] of [[0,'#ffffffff'],[.16,'#ffffff8a'],[.48,'#ffffff2f'],[1,'#ffffff00']])g.addColorStop(t,s)
   c.fillStyle=g;c.fillRect(0,0,n,n)
 })
}
function annulus(root,r,w,y,material,x=0,z=0){
 const m=add(root,new Ring(r-w,r+w,144),material,x,y,z);m.rotation.x=-PI/2;return m
}
const flat=(color,opt={})=>new Basic({color,...opt})
function glow(root,map,color,x,y,z,size,opacity=.6){
 const m=new Sprite(new SpriteMaterial({map,color,blending:2,opacity,transparent:true,depthWrite:false}))
 m.position.set(x,y,z);m.scale.set(size,size,1);root.add(m);return m
}
// Batch the static architectural layers by material, sharing the actual
// transformed normals. Each layer has one draw call independent of lamp count.
function layer(parent,material,name,shadow=true){
 const pos=[],idx=[],col=[],norm=[],uv=[]
 const n=new V()
 function shape(g,color,x,y,z,rx=0,ry=0,rz=0){
   if(rz)g.rotateZ(rz);if(rx)g.rotateX(rx);if(ry)g.rotateY(ry)
   const a=g.attributes,c=new Color(color),start=pos.length/3
   for(let i=0;i<a.position.count;i++){
      n.fromBufferAttribute(a.position,i);pos.push(n.x+x,n.y+y,n.z+z)
      uv.push(a.uv.getX(i),a.uv.getY(i))
      n.fromBufferAttribute(a.normal,i);norm.push(n.x,n.y,n.z);col.push(c.r,c.g,c.b)
   }
   for(let i=0;i<(g.index?g.index.count:a.position.count);i++)idx.push((g.index?g.index.getX(i):i)+start)
   g.dispose()
 }
 function pillar(x,z,y,base,top,h,c,sides=12){shape(new Cylinder(top,base,h,sides),c,x,y+h/2,z,0,PI/sides)}
 function beam(x,z,y,w,d,h,c,yaw=0,roll=0){shape(new Box(w,h,d),c,x,y,z,0,yaw,roll)}
 function flush(){
   const g=new Geometry()
   for(const [k,v,m] of [['position',pos,3],['color',col,3],['normal',norm,3],['uv',uv,2]])g.setAttribute(k,new F(v,m))
   g.setIndex(idx)
   const o=add(parent,g,material);o.name=name;o.receiveShadow=true;o.castShadow=shadow
   return o
 }
 return {shape,pillar,beam,flush}
}
function stoneMaterial(){
 const mat=new Standard({vertexColors:true,roughness:.51,metalness:.22})
 // Reuse the original game's packed scan (normal RG, albedo B, roughness A).
 const scan=new Loader().load(new URL('../dusk/rock_01.png',import.meta.url).href)
 scan.wrapS=scan.wrapT=1000;scan.anisotropy=4
 mat.customProgramCacheKey=()=> 'tide31-scan'
 mat.onBeforeCompile=s=>{
    s.uniforms.rock31={value:scan}
    s.vertexShader='varying vec3 stoneP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstoneP=position;')
    s.fragmentShader='varying vec3 stoneP;uniform sampler2D rock31;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 st=stoneP.xz*.68+stoneP.y*vec2(.29,.43);
    vec2 cell=floor(st*.49),b=fract(st*.49);b=b*b*(3.-2.*b);
    vec4 rock=mix(mix(texture2D(rock31,st+cell*.73),texture2D(rock31,st+(cell+vec2(1,0))*.73),b.x),
     mix(texture2D(rock31,st+(cell+vec2(0,1))*.73),texture2D(rock31,st+(cell+1.)*.73),b.x),b.y);
    diffuseColor.rgb*=clamp(.96+3.32*(rock.b-.427),.34,1.62);
    `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec2 bump31=(rock.rg-.466)*.88;
    normal=normalize(normal+mat3(viewMatrix)*vec3(bump31.x,0.,-bump31.y));
    roughnessFactor=clamp(.46+(rock.a-.515)*2.77,.28,.85);
    `)
 }
 return {mat,scan}
}
const gold=0xb48043,brass=0xe4ae62,iron=0x243337,wood=0x54242a,slate=0x334650
function floorArt(root,rock,metal,lit){
 rock.pillar(0,0,-1.04,9.6,9.6,.986,0x142632,96)
 // Individual voussoirs, with bevels and a dark joint at each radial seam.
 let a=0
 for(const [r,N] of [[1.34,12],[2.45,16],[3.53,20],[4.87,24],[6.04,32],[7.4,32],[8.8,40],[9.49,48]]){
    for(let k=0;k<N;k++){
      const d=TAU/N,t=(k+(N%3)*.25)*d
      const patch=new Ring(a+.008,r-.009,7,1,t+.002,d-.004)
      rock.shape(patch,[0x556266,0x485659,0x3a5057,0x455c65,0x465962][(k*19+N)%5],0,0,0,-PI/2)
    }
    a=r
 }
 for(const r of [1.29,1.38,2.44,4.84,4.92,7.36,8.69,8.81,9.48]){
    metal.shape(new Torus(r,.013,5,148),r===8.81?brass:gold,0,.002,0,PI/2)
 }
 for(let j=0;j<64;j++){
    const t=TAU*j/64,x=sin(t),z=cos(t)
    metal.beam(x*8.29,z*8.29,.006,.024,.15+(j%4===0?.4:0),.012,gold,t)
    if(j%4===0){
      for(const s of [-1,1])metal.beam(x*2.04+s*z*.077,z*2.04-s*x*.077,.007,.026,.43,.015,brass,t+s*.35)
      lit.beam(x*9.05,z*9.05,.02,.16,.046,.015,0xffb94d,t)
    }
 }
 for(let k=0;k<8;k++){
   const t=k*PI/4
   for(let i of [-1,1]){
      const g=new Ring(1.343,1.37,42,1,.53,2.35)
      metal.shape(g,gold,sin(t)*3.23,.008,cos(t)*3.23,-PI/2,t+i*.38)
   }
 }
}
function silhouette(x,z,h,d,stone,metal,lamp){
 stone.pillar(x,z,-1,d*1.2,d*1.2,1+h*.13,slate,8)
 stone.pillar(x,z,h*.13,d,d*.64,h*.6,iron,8)
 metal.pillar(x,z,h*.15,d,d,.13,gold,8)
 for(let j=0;j<3;j++){
    const y=h*(.45+j*.174),r=d*(1-.16*j)
    lamp.pillar(x,z,y,r*.713,r*.632,h*.102,0xff9c40,8)
    for(let i=0;i<8;i++){
       const a=TAU*i/8;metal.pillar(x+.69*r*sin(a),z+.69*r*cos(a),y,.052*r,.058*r,h*.11,iron,6)
    }
    metal.pillar(x,z,y+.097*h,1.34*r,1.35*r,.064,gold,8)
    metal.pillar(x,z,y+.097*h+.06,1.41*r,.41*r,h*.09,iron,8)
    for(let i=0;i<8;i++){
       const t=i*PI/4
       metal.pillar(x+1.27*r*sin(t),z+1.27*r*cos(t),y+.103*h,.085*r,.004,.25*r,brass,5)
    }
 }
 metal.pillar(x,z,.934*h,d*.15,.015,.132*h,brass)
}
function palace(root,stone,metal,lit,softMap){
 const Z0=-16.8,cy=5.95
 for(const [r,w,c] of [[6.22,.36,iron],[6.47,.075,gold],[5.84,.116,gold],[5.67,.035,brass],[5.26,.05,iron],[4.96,.047,brass]]){
    metal.shape(new Torus(r,w,10,144),c,0,cy,Z0)
 }
 for(let i=0;i<72;i++){
    const a=i*PI/36,x=cos(a),y=sin(a)
    metal.beam(5.48*x,Z0,cy+5.48*y,i%6?.27:.77,.08,i%6?.057:.134,brass,0,a)
    if(i%6===0){
      metal.shape(new Box(.69,.69,.24),gold,x*6.26,cy+y*6.26,Z0+.27,0,0,a+PI/4)
      lit.shape(new Box(.36,.36,.07),0xffda6e,x*6.26,cy+y*6.26,Z0+.441,0,0,a+PI/4)
    }
 }
 // A crescent aperture with a bright inner edge, echoing the trial's compass.
 const moon=new Shader({transparent:true,depthWrite:false,side:Double,
 vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec2 v; void main(){
   float d=length(v),cut=length(v-vec2(.25,.21));float core=1.-smoothstep(.742,.748,d);
   float cres=core*smoothstep(.681,.688,cut);
   float rim=exp(-43.*abs(cut-.686))*core;
   vec3 hue=mix(vec3(.548,.194,.062),vec3(1.97,1.33,.59),smoothstep(-.9,.16,v.y));
   vec3 glow=vec3(1.,.56,.18)*(.48*rim+.68*exp(-17.*abs(d-.747)));
   gl_FragColor=vec4(hue*cres+vec3(.032,.073,.103)*(core-cres)+glow,max(core,.59*exp(-14.*abs(d-.745))));
   #include <colorspace_fragment>
 }`})
 add(root,new Plane(12.6,12.6),moon,0,cy,Z0-.5)
 for(const s of [-1,1]){
   silhouette(s*8.4,Z0,9.5,1.52,stone,metal,lit)
   silhouette(s*13.2,Z0-3.2,13,1.83,stone,metal,lit)
   silhouette(s*22,Z0-15,17,2.9,stone,metal,lit)
   for(let j=0;j<6;j++)silhouette(s*(15+10*sin(.71*j)),(j-2)*8,4+(j*7%9),1.12,stone,metal,lit)
   for(const z of [-10.7,10.7])for(const x of [5.4,10.7]){
      const h=x<6?5.77:3.6
      stone.pillar(x*s,z,-.8,.89,.71,1.25,slate,8)
      metal.pillar(x*s,z,.45,.49,.38,h,wood,10)
      for(let l of [.47,.72,h-.62,h-.42,h+.12])metal.pillar(x*s,z,l,.53,.53,.104,gold,10)
      metal.pillar(x*s,z,h+.44,.71,.11,.73,iron,8)
      metal.pillar(x*s,z,h+1.18,.17,0,.56,brass,8)
      const px=s*(x-.92)
      metal.beam(s*x,z,h-.32,2.66,.22,.19,iron,0,.04*s)
      metal.pillar(px,z,h-1.24,.024,.024,.91,gold,6)
      lit.pillar(px,z,h-1.76,.295,.284,.7,0xff8c31,10)
      for(const y of [h-1.78,h-1.11])metal.pillar(px,z,y,.35,.35,.08,iron,10)
      metal.pillar(px,z,h-2.35,.017,.067,.63,wood,6)
      glow(root,softMap,0xff6228,px,h-1.42,z,2.4,.62)
   }
 }
 // Processional lamps around the balustrade and over open water.
 for(let i=0;i<32;i++){
    const t=i*TAU/32,x=9.48*sin(t),z=9.48*cos(t)
    stone.pillar(x,z,-.38,.243,.197,.76,slate,8)
    metal.pillar(x,z,.38,.211,.189,.11,gold,8)
    lit.pillar(x,z,.49,.122,.105,.2,0xffb653,8)
    metal.pillar(x,z,.69,.18,.02,.105,iron,8)
    if(i%4!==0){
      const q=t-PI/32;metal.beam(sin(q)*9.4,cos(q)*9.4,.235,1.81,.106,.091,iron,q)
    }
 }
 for(let i=0;i<135;i++){
   const a=i*2.399963,r=11+((i*17)%43)*.46
   const x=r*cos(a),z=r*sin(a),h=.47+(i%11===0?3.9:(i%7)*.029)
   metal.pillar(x,z,h-.34,.193,.208,.08,wood,6)
   lit.pillar(x,z,h-.26,.126,.18,.364,0xff9c36,6)
   metal.pillar(x,z,h+.106,.16,.141,.025,iron,6)
 }
}
function makeBeacon(root,m,map,id){
 const x=m.x-X,z=m.z-Z,h=m.hue
 const g=new Group();g.position.set(x,0,z);root.add(g)
 const bronze=layer(g,new Standard({vertexColors:true,metalness:.59,roughness:.34}),'Ashore / '+m.name)
 function tier(y,r,t,height,c,n=8){bronze.pillar(0,0,y,r,t,height,c,n)}
 for(const part of [[.014,.64,.59,.117,iron],[.13,.5,.47,.074,gold],[.21,.431,.262,.328,slate],[.53,.28,.327,.074,brass],[.61,.25,.22,.27,iron],[.877,.26,.478,.195,wood],[1.07,.515,.48,.079,brass],[1.15,.43,.32,.072,iron],[1.79,.43,.54,.063,brass],[1.85,.618,.35,.127,iron],[1.965,.34,.08,.248,wood],[2.19,.103,.012,.18,brass]])tier(...part)
 for(let j=0;j<8;j++){
   const a=TAU*j/8+PI/8
   bronze.pillar(.353*sin(a),.353*cos(a),1.19,.026,.033,.621,brass,6)
   bronze.pillar(.533*sin(a),.533*cos(a),1.86,.07,.002,.209,gold,5)
 }
 bronze.flush()
 const fire=add(g,new Cylinder(.293,.31,.62,8),flat(h),0,1.5,0)
 const form=add(g,new Torus(.414,.035,6,44),flat(h),0,2.98,0)
 const coin=add(g,new Disc(.393,48),flat(0x121e25),0,2.98,0)
 const rune=paint(192,(c,n)=>{
    c.fillStyle='#fff2c5';c.font='bold 126px "Noto Serif CJK SC","SimSun",serif';c.textAlign='center';c.textBaseline='middle';c.fillText(m.mark,96,96)
 })
 const name=add(g,new Plane(.768,.768),flat(0xffffff,{map:rune,transparent:true,depthWrite:false}),0,2.98,0)
 const halo=glow(g,map,h,0,1.51,.02,2.62,.66)
 const safe=annulus(g,refuge,.033,.025,flat(h)),inner=annulus(g,1.02,.017,.024,flat(h))
 const housing=[...g.children].filter(n=>n!==safe&&n!==inner)
 return (state,t,cam,actor)=>{
   const dx=actor.x-cam.position.x,dz=actor.z-cam.position.z
   const cx=m.x-cam.position.x,cz=m.z-cam.position.z
   const u=(cx*dx+cz*dz)/max(.01,dx*dx+dz*dz)
   // Keep a lamp from covering the player when orbiting or backing away.
   const occluded=u>0&&u<1&&cam.position.y*(1-u)+1.1*u<2.89&&Math.hypot(cx-u*dx,cz-u*dz)<.74
   for(const node of housing)node.visible=!occluded
   const lit=state.order.includes(id),active=state.active===id,focus=state.active<0||active
   safe.visible=active
   safe.material.color.set(state.timer<2.25?0xffe89f:h).multiplyScalar(1.9)
   fire.material.color.set(lit?0xffc065:h).multiplyScalar(lit?2.2:active?2:.69)
   halo.material.opacity=(lit?.93:active?.85:.41)+.1*sin(t*3.9+id)
   inner.visible=focus&&!lit
   form.visible=coin.visible=name.visible=!occluded&&!lit&&focus
   for(const node of [form,coin,name]){
     node.quaternion.copy(cam.quaternion)
     node.position.y=2.93+.061*sin(2.5*t+id)
   }
   name.position.x=0;name.position.z=0;name.translateZ(.014)
   form.material.color.set(h).multiplyScalar(active?2.1:1.25)
 }
}
export function makeCourt(scene,high){
 const root=new Group();root.name='归潮台 · The Returning Tide';root.position.set(X,0,Z)
 scene.add(root)
 const map=soft(),{mat,scan}=stoneMaterial()
 const waves=sea(root,scan)
 const stone=layer(root,mat,'Stone / scan')
 const metal=layer(root,new Standard({vertexColors:true,metalness:.57,roughness:.416}),'Bronze / watchtowers')
 const lit=layer(root,flat(0xffffff,{vertexColors:true}),'Floating lights',false)
 floorArt(root,stone,metal,lit);palace(root,stone,metal,lit,map)
 stone.flush();metal.flush();lit.flush()
 const lampsOn=lamps.map((l,i)=>makeBeacon(root,l,map,i))
 const center=annulus(root,1.63,.028,.021,flat(0xffcf68))
 const guide=annulus(root,1.9,.019,.019,flat(0xf9dc91))
 const tide=annulus(root,1,.018,.024,flat(0xff7357,{transparent:true,depthWrite:false}))
 const flare=annulus(root,1,.047,.028,flat(0xff9c47,{transparent:true,depthWrite:false,blending:2}))
 // An orbiting field of floating embers. No particle is allocated per frame.
 const motes=new Geometry(),buf=[]
 for(let k=0;k<(high?330:135);k++)buf.push(sin(k*2.39)*(2+k%15),.09+(k%31)*.15,cos(k*2.39)*(2+k%15))
 motes.setAttribute('position',new F(buf,3))
 const fireflies=new Points(motes,new PointMat({size:.139,map,color:0xffb24b,blending:2,transparent:true,opacity:.88,depthWrite:false}))
 root.add(fireflies)
 const shadows=Array.from({length:4},()=>add(root,new Plane(1.69,1.18),flat(0x040b14,{map,transparent:true,depthWrite:false,opacity:.93})))
 for(const m of shadows)m.rotation.x=-PI/2
 const dark=lamps.map(l=>{const o=add(root,new Plane(3.5,3.5),flat(0x030912,{map,transparent:true,depthWrite:false,opacity:.92}),l.x-X,.013,l.z-Z);o.rotation.x=-PI/2;return o})
 return {tick(game,t,cam,actors){
    waves.value=t
    const state=game.tide
    for(const update of lampsOn)update(state,t,cam,game.players[0])
    center.visible=guide.visible=state.order.length>0&&state.active<0
    guide.scale.setScalar(1+.068*sin(t*3))
    tide.visible=state.active>=0&&state.timer<2.45
    tide.scale.setScalar(max(.01,9.48*state.timer/2.45))
    tide.material.opacity=.68+.25*sin(15*t)
    flare.visible=state.pulse>0;flare.scale.setScalar(.02+10.8*(1-state.pulse/.84));flare.material.opacity=state.pulse
    fireflies.rotation.y=t*.041;fireflies.position.y=.18*sin(.79*t)
    actors.slice(0,4).forEach(({a},i)=>{
       shadows[i].visible=a.hp>0;shadows[i].position.set(a.x-X,.016,a.z-Z)
    })
 },dispose(){map.dispose();scan.dispose()}}
}
// The sea uses two scroll rates of the same packed rock scan as the terraces.
// Blurred streaks in the direction of the watchtowers track the moving camera.
function sea(root,scan){
 const mat=new Shader({
   transparent:true,depthWrite:false,
   uniforms:{clock:{value:0},surface:{value:scan}},
   vertexShader:`varying vec2 field;
   void main(){field=vec2(position.x,-position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 field;
   uniform sampler2D surface;
   uniform float clock;
   void main(){
     vec2 eye=cameraPosition.xz-vec2(${root.position.x.toFixed(1)},-4.);
     vec2 delta=field-eye;
     float d=length(delta);
     vec2 dir=delta/max(.01,d);
     vec2 ripple=texture2D(surface,field*vec2(.13,.43)+clock*vec2(.036,.022)).rg-.5;
     vec2 r2=texture2D(surface,field.yx*vec2(.17,.086)+clock*vec2(-.031,.02)).gr-.5;
     float dy=(ripple.y+r2.y*.78);
     vec2 warp=normalize(dir+.28*ripple+.12*r2);
     float shine=pow(max(0.,dot(warp,normalize(vec2(0.,-14.5)-eye))),78.);
     float warm=pow(.5+.5*cos(atan(warp.y,warp.x)*26.),6.);
     float crest=smoothstep(.035,.26,abs(dy));
     float range=smoothstep(12.,57.,d);
     vec3 col=mix(vec3(.008,.032,.05),vec3(.148,.249,.262),range+.19*dy);
     col+=vec3(.32,.45,.49)*crest*.23;
     col+=vec3(1.,.52,.163)*(.18*warm+.76*shine)*(.13+crest);
     gl_FragColor=vec4(col,1.-smoothstep(26.,75.,length(field)));
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`})
 const mesh=add(root,new Plane(151,151),mat,0,-.094,0)
 mesh.renderOrder=-3;mesh.rotation.x=-PI/2
 mat.uniforms.clock.surface=mesh;return mat.uniforms.clock
}

export {add,layer,flat,annulus,glow,paint,soft,sea,stoneMaterial}
