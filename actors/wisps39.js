import {V as V,B as Geometry,b as Attribute,c as Mesh,j as Shader,D as Double} from '../l-BkoRo2O1y41P.js'
// Sampled comb curves in the bind pose, 1/32 mm. Keep one small mesh per head.
export function flyaways(id,head,skin,switch37){
 const data=skin?.geometry?.userData.surface39?.guides,sk=skin?.skeleton
 if(!data||!sk||data.length%51)return
 const matrix=sk.boneInverses[sk.bones.indexOf(head)]
 if(!matrix)return
 const xyz=[],uv=[],tangent=[],indices=[],point=new V(),delta=new V()
 const palette=[[.57,.426,.48],[.33,.37,.68],[.345,.028,.031],[.042,.033,.05]]
 for(let start=0,lock=0;start<data.length;start+=51,lock++){
   const pts=[]
   for(let j=start;j<start+51;j+=3){
      point.set(data[j]/32000,1.5+data[j+1]/32000,data[j+2]/32000).applyMatrix4(matrix)
      pts.push(point.clone())
   }
   for(let j=0;j<17;j++){
     delta.subVectors(pts[Math.min(16,j+1)],pts[Math.max(0,j-1)]).normalize()
     const idx=xyz.length/3
     for(const side of [-1,1]){
       xyz.push(...pts[j].toArray());tangent.push(...delta.toArray());uv.push(j/16,side,lock)
     }
     if(j)indices.push(idx-2,idx-1,idx,idx,idx-1,idx+1)
   }
 }
 const geo=new Geometry(),wind=new Float32Array(3)
 for(const [key,values] of [['position',xyz],['along',tangent],['track',uv]])geo.setAttribute(key,new Attribute(new Float32Array(values),3))
 geo.setIndex(indices);geo.computeBoundingSphere()
 const mat=new Shader({
    transparent:true,depthWrite:false,side:Double,
    uniforms:{wind:{value:wind},pigment:{value:new V(...palette[id])},beauty:switch37},
    vertexShader:`uniform vec3 wind,pigment; uniform float beauty;
     attribute vec3 track,along;
     varying vec4 color39; varying float coord39;
     void main(){
       float t=track.x,id=track.z;
       vec3 P=position;
       float weight=t*t;
       P.x+=weight*(wind.x*.0065+.00093*sin(wind.z*2.88+t*3.4+id*1.137));
       P.y+=weight*.0007*sin(wind.z*1.85-t*2.3+.45*id);
       P.z-=weight*.008*wind.y;
       vec4 v=modelViewMatrix*vec4(P,1.);
       vec3 T=normalize(mat3(modelViewMatrix)*along);
       vec3 eye=normalize(-v.xyz);
       vec3 side=cross(eye,T); side*=inversesqrt(.00001+dot(side,side));
       float taper=(1.-smoothstep(.6,1.,t))*smoothstep(0.,.19,t);
       float size=.00032+.000145*cos(43.11*id);
       float width=max(.00017*abs(v.z),size*(.24+.76*taper));
       v.xyz+=track.y*side*width;
       gl_Position=projectionMatrix*v;
       vec3 key=normalize(mat3(viewMatrix)*vec3(-.32,.79,-.42));
       float lobe=dot(normalize(eye+key),T);
       float glint=exp(-73.*lobe*lobe);
       vec3 rgb=pigment*(.49+.22*sin(id*2.)+.13*sin(4.*t+id))+
          glint*(vec3(.107,.139,.19)+sqrt(pigment)*.3)+.019;
       color39=vec4(rgb,beauty*taper*(.71+.13*cos(7.43*id))*(1.-smoothstep(1.15,3.8,-v.z)));
       coord39=track.y;
     }`,
    fragmentShader:`varying vec4 color39;varying float coord39;
    void main(){
       gl_FragColor=vec4(color39.rgb,color39.a*(1.-smoothstep(.36,1.,abs(coord39))));
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
    }`})
 mat.forceSinglePass=true
 const m=new Mesh(geo,mat)
 m.name='发梢 · 散丝';m.renderOrder=1;m.visible=false;head.add(m)
 let dx=0,dz=0
 return {tick(dt,clock,a,go,speed,spin){
    const active=['heavy','light','dodge','skill'].includes(a.state)?Math.sin(Math.PI*(a.phase||0))**2:0
    const lean=Math.max(-1,Math.min(1,spin*.083+active*.35))
    if(dt>.13){wind.fill(0);dx=dz=0}
    const num=Math.max(1,Math.ceil(Math.min(dt,.09)*100)),h=Math.min(dt,.09)/num
    for(let j=0;j<num;j++){
      dx+=(237*(lean-wind[0])-18*dx)*h;wind[0]+=dx*h
      dz+=(216*(go*Math.min(speed/6,1)+.56*active-wind[1])-15*dz)*h;wind[1]+=dz*h
    }
    wind[2]=clock
 },dispose(){m.removeFromParent();geo.dispose();mat.dispose()}}
}
