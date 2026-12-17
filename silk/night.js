// Long exposure moon, layered cloud mask and the existing project's sky fresco.
import {T as Loader,ab as Sphere,j as Shader,c as Mesh,D as Both,C as Color,V as Vector,a5 as Fog,G as Group,B as Geo,o as Attr,P as Points,i as Dust,g as Flat} from '../l-BkoRo2O1y41P.js'
import {layer,add,glow} from '../tide/court.js'
import {H} from './trial.js'
const {sin,cos,PI,max,min,abs}=Math
function vista(root,high){
 const shade=new Flat({vertexColors:true,side:Both}),light=new Flat({vertexColors:true})
 const silhouettes=layer(root,shade,'九重楼 · 远景',false),lit=layer(root,light,'城灯 · 远景',false)
 const slate=0x121c29,gray=0x243342
 function spire(x,z,y,k,n,phase){
   const w=1.06*k
   silhouettes.pillar(x,z,-7,1.85*k,w,y+7,slate,8)
   for(let i=0;i<n;i++){
     const r=k*(1.32-i*.074),h=y+i*1.13*k
     silhouettes.pillar(x,z,h,r*.739,r*.716,.818*k,slate,8)
     silhouettes.pillar(x,z,h+.76*k,r*1.264,r*1.279,.086*k,slate,8)
     silhouettes.pillar(x,z,h+.84*k,r*1.246,r*.668,.337*k,gray,8)
     for(let j=0;j<8;j++){
        let a=j*PI/4
        silhouettes.beam(x+r*1.196*sin(a),z+r*1.196*cos(a),h+.92*k,.069*k,.17*k,.39*k,slate,a,.33)
        if((j+phase+i)%4!==0)lit.beam(x+r*.691*sin(a),z+r*.691*cos(a),h+.42*k,.199*k,.085*k,.339*k,0xffbf75,a)
     }
   }
   const h=y+n*1.13*k
   silhouettes.pillar(x,z,h,.845*k,.128*k,1.11*k,gray,8)
   silhouettes.pillar(x,z,h+1.09*k,.08*k,.018*k,1.08*k,slate,6)
   lit.pillar(x,z,h+1.89*k,.099*k,.1*k,.142*k,0xffc37d,6)
 }
 for(const sign of [-1,1]){
   spire(sign*7.3,-24.1,sign<0?1.75:2.81,.943,sign>0?4:3,1)
   spire(sign*11.63,-30.66,sign<0?5.24:2.3,1.12,sign<0?6:5,3)
   spire(sign*16.53,-15.9,3.4,.75,5,7)
   for(let i=0;i<(high?12:7);i++){
     const x=(2.37+i*1.66)*sign,z=-29.44-5.62*cos(i*2.9+sign)
     const y=2.87+.128*abs(x)+1.056*sin(x*.77)
     silhouettes.beam(x,z,y*.5-2.21,1.713,1.89,y+4.6,slate)
     silhouettes.pillar(x,z,y,1.521,.467,.84,gray,4)
     for(let j=-2;j<=2;j++)if((j+i+1)%3)lit.beam(x+j*.26,z+1,y-.8,.08,.086,.263,0xf3ae69)
   }
 }
 // Roofs beyond the side galleries are visible on the return walk.
 if(high)for(let side of [-1,1]){
    for(let j=0;j<12;j++){
       const x=side*(15.3+(j*3.785)%11),z=-15+j*3.67;
       let k=.78+.27*cos(j*4.83),y=-.3+2.1*sin(j*1.49+side);
       if(j%3===1)spire(x,z,y,k,4+j%4,j);
       else{
          silhouettes.beam(x,z,y-3.4,3.91,4.37,6.8,slate);
          for(let i=0;i<3;i++){
             const w=2.04-i*.44
             silhouettes.beam(x,z,y+.37*i,w*2,4.86,.43,gray);
             silhouettes.beam(x,z,y+.37*i-.18,2*w+.14,4.94,.065,slate)
          }
          for(let s of [-1,1])for(let n=0;n<7;n++){
             if((j+n+s)%3)lit.beam(x-s*1.97,z+(n-3)*.39,y-.78,.04,.235,.68,0xeea34e)
          }
       }
    }
    for(let i=0;i<23;i++){
      const z=-24.3+.37*(i%3),x=side*(1.84+i*.55)
      const t=2.21+1.27*Math.abs(sin(i*.78+side))
      silhouettes.beam(x,z,t*.5-2.35,.69,.63,t+4.7,slate)
      silhouettes.pillar(x,z,t,.72,.083,.772,gray,4)
      if((i+side)%3)lit.beam(x,z+.337,t-.28,.082,.05,.273,0xeea773)
    }
 }
 silhouettes.flush();lit.flush()
}
export function afterDark(scene,root,scan,soft,high){
 if(scene.userData.exportOnly)return {tick(){},dispose(){}}
 const oldFog=scene.fog,oldEnv=scene.environmentIntensity
 scene.fog=new Fog(0x455f77,.0232);scene.environmentIntensity=.219
 const sources=[]
 scene.traverse(l=>{
    if(!l.isLight)return
    if(l.isDirectionalLight||l.isHemisphereLight){
       sources.push([l,l.intensity,l.color.clone(),l.groundColor?.clone()])
       if(l.isHemisphereLight){l.intensity=.469;l.color.setHex(0xc4daff);l.groundColor.setHex(0x967c82)}
       else if(l.intensity>1){l.color.setHex(0xc1deff);l.intensity=1.83}
       else{l.color.setHex(0xffdfc7);l.intensity=.47}
    }
 })
 const base=scene.children.find(o=>o.material?.uniforms?.worldMap)?.material.uniforms.worldMap.value
 const sky=base||new Loader().load(new URL('../art/sky.webp',import.meta.url).href)
 const time={value:0}
 const m=new Shader({side:Both,depthWrite:true,uniforms:{fresco:{value:sky},strata:{value:scan},season:time},
 vertexShader:`varying vec3 arc;
 void main(){
    arc=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
 fragmentShader:`varying vec3 arc;uniform sampler2D fresco,strata;uniform float season;
 void main(){
   vec3 dir=normalize(arc);
   float ang=atan(dir.x,-dir.z);
   vec2 uv=vec2(.5+ang*.309,.24+.986*asin(clamp(dir.y,-.999,.999)));
   float stripe=abs(fract(uv.x*.5)*2.-1.);
   vec3 mural=texture2D(fresco,vec2(1.-stripe,clamp(uv.y,.008,.993))).rgb;
   float luma=dot(mural,vec3(.26,.617,.123));
   vec2 q=(arc.xy-vec2(-.78,9.47))/7.27;
   float r=length(q)+step(0.,arc.z)*24.;
   float spread=exp(-.86*r*r);
   
   vec3 sky=mix(vec3(.014,.036,.068),vec3(.28,.529,.797),pow(luma,2.6));
   sky+=.74*vec3(.71,.54,.407)*spread*pow(luma,1.9);
   sky*=1.-.76*smoothstep(.31,.85,dir.y);
   float face=1.-smoothstep(.992,1.008,r);
   if(r<1.06){
      vec2 s=q*.421;
      float cr=texture2D(strata,s).b*.72+texture2D(strata,s*2.37).b*.28;
      float mare=clamp((cr-.319)*3.49,.0,.64);
      float veil=smoothstep(.28,.82,luma);
      float edge=1.-smoothstep(.82,1.,r);
      vec3 disc=mix(vec3(.87,.732,.526),vec3(1.66,1.56,1.315),edge);
      float limb=pow(max(.0,1.-r*r),.36);
      disc*=.72+.36*limb;
      disc+=vec3(.44,.39,.31)*exp(-abs(r-.93)*54.);
      disc*=1.04-mare*.98;
      sky=mix(sky,disc*(.55+.75*veil),face);
   }
   sky+=vec3(.223,.194,.153)*exp(-3.7*abs(1.-r));
   vec2 nuv=vec2(ang*.221+season*.0011,dir.y*1.33+.63);
   float cloud=texture2D(strata,nuv).b+.39*texture2D(strata,nuv*2.36+vec2(.043,-.34)).b;
   float veil38=smoothstep(.513,.728,cloud)*exp(-5.1*abs(dir.y-.137));
   sky=mix(sky,vec3(.064,.113,.197)+spread*vec3(.23,.22,.19),veil38*.52);
   sky=mix(vec3(.056,.121,.191),sky,smoothstep(-.14,.116,dir.y));
   float fogBand=exp(-abs(dir.y-.038)*12.);
   float cirrus=texture2D(strata,vec2(ang*.528+season*.0029,dir.y*4.2)).b;
   sky+=vec3(.147,.219,.326)*fogBand*(.19+cirrus);
   gl_FragColor=vec4(sky,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`})
 const dome=add(root,new Sphere(46.5,92,52),m,0,H,2.46);dome.name='Night vault';dome.renderOrder=-34;dome.frustumCulled=false
 vista(root,high)
 // Mist in separate planes gives parallax across the valley, well behind the fighting area.
 const mist=[]
 for(const s of [-1,1])for(let j=0;j<4;j++){
    const f=glow(root,soft,0x719ab8,s*(2.71+j*3.2),H+.36+.67*sin(j*9.15),-17.44-j*3,16,.22)
    f.scale.y=2.53+j*.31
    mist.push([f,f.position.x,j+s])
 }
 // A small number of slow, close, unscreened sparks. The foreground remains legible.
 const seeds=[],v=[]
 for(let i=0;i<(high?155:71);i++){
   const x=sin(i*74.63)*7.8,y=H+.446+(i*1.749)%6.16,z=i*4.933%31.8-10
   seeds.push(x,y,z);v.push(x,y,z)
 }
 const g=new Geo(),p=new Attr(v,3)
 g.setAttribute('position',p)
 const ash=new Points(g,new Dust({size:.056,map:soft,color:0xffb870,blending:2,depthWrite:false,transparent:true,opacity:.79}))
 ash.frustumCulled=false;root.add(ash)
 return {tick(t){
    time.value=t
    for(const [f,x,j]of mist)f.position.x=x+.64*sin(t*.23+j)
    for(let j=0;j<seeds.length;j+=3)p.setXYZ(j/3,seeds[j]+.36*sin(.68*t+j),H+.12+(seeds[j+1]+t*(.13+.043*cos(j)))%6.14,seeds[j+2]+.25*cos(.52*t+j))
    p.needsUpdate=true
 },dispose(){
    for(const [l,val,c,ground]of sources){l.color.copy(c);l.intensity=val;if(ground)l.groundColor.copy(ground)}
    scene.fog=oldFog;scene.environmentIntensity=oldEnv
    if(!base)sky.dispose()
 }}
}
