import {chooseLamps,flameColor,fieldGL} from './transport38.js'
import {gallerySpec,finishSurface} from './specular.js'
import {echoes,reduce} from './echo.js'
// Linear court lighting. See bake.py for atlas layout. No ray tracing at runtime.
import {V as V,v as V4,f as Matrix,a4 as Scene,y as Cam,W as Target,b as Attr,B as Geometry,a7 as Texture,c as Mesh,g as Flat,D as Both,a6 as Bulb,C as Color} from '../l-BkoRo2O1y41P.js'
import {X,H,Z} from './trial.js'
const ctl=(value)=>({value})
const positionCode='varying vec3 hallP;\n'
const head=positionCode+`
uniform float hallOn,hallDynamic,hallFinish;
uniform vec4 hallKeyLamp[7];
uniform vec3 hallHue[7];
uniform sampler2D hallVolume;
${fieldGL}
vec4 dfSlice(vec2 f,float k){
 vec2 tile=vec2(mod(k,8.),floor(k*.125));
 vec2 ij=clamp(f*vec2(96.,168.),vec2(.5),vec2(95.5,167.5));
 return texture2D(hallVolume,(tile*vec2(96.,168.)+ij)/vec2(768.,1176.));
}
vec4 dfProbe(vec3 p){
 vec2 f=(p.xz+vec2(10.,12.))/vec2(20.,35.);
 float layer=clamp((p.y-3.253)*4.8,0.,54.999);
 vec4 g=mix(dfSlice(f,floor(layer)),dfSlice(f,floor(layer)+1.),fract(layer));
 g.a=9.*g.a*g.a;
 return g;
}
`
const floorHead=`
uniform sampler2D hallDiffuse,hallDir,hallMineral,hallGlass,hallStone38;
uniform mat4 hallView;
uniform vec4 hallFeet[4],hallSoles[4];
uniform vec4 hallCast[2],hallWave[5];
uniform vec3 hallCarry;
uniform float hallMirror,storm38;
vec2 randomCell(vec2 p){
 vec3 k=fract(p.xyx*vec3(.1031,.103,.0973));
 k+=dot(k,k.yzx+33.33);
 return fract((k.xx+k.yz)*k.zy);
}
vec4 hallStone(vec2 uv){
 vec2 cell=mat2(1.,0.,-.5773503,1.1547005)*uv*.735;
 vec2 g=floor(cell),w=fract(cell);float b=step(1.,w.x+w.y);
 vec3 z=abs(vec3(1.-w.x-w.y,w.x-b,w.y-b));
 z*=z;z/=dot(z,vec3(1.));
 vec2 dx=dFdx(uv),dy=dFdy(uv);
 return textureGrad(hallMineral,uv+randomCell(g+b),dx,dy)*z.x+
 textureGrad(hallMineral,uv+randomCell(g+vec2(1,0)),dx,dy)*z.y+
 textureGrad(hallMineral,uv+randomCell(g+vec2(0,1)),dx,dy)*z.z;
}
`
const basaltIn=`
 vec4 vein=hallStone(hallP.xz*vec2(.614,-.614)+hallP.y*.12);
 vec4 pat=texture2D(hallMineral,hallP.xz*vec2(.161,-.192)+.24);
 float inHall=step(6.,hallP.z);
 vec2 slabSize=mix(vec2(1.4,16./14.),vec2(.96,15.8/18.),inHall);
 vec2 unitPos=(hallP.xz+mix(vec2(8.4,10.),vec2(3.84,-6.),inHall))/slabSize;
 vec2 gap38=(.5-abs(fract(unitPos)-.5))*slabSize;
 float border38=min(gap38.x,gap38.y);
 float footprint38=clamp(fwidth(border38),.001,.064);
 float tile38=smoothstep(.012,.039+footprint38,border38);
 float pocket38=randomCell(floor(unitPos)).y;
 vec4 rain38=texture2D(hallMineral,hallP.xz*vec2(.094,.128)+vec2(.348,.491));
 float lay38=.45*pat.b+.43*rain38.b+.12*vein.b+.038*(pocket38-.5);
 float wet=smoothstep(.352,.472,lay38)*(.31+.69*tile38);
 float water38=smoothstep(.413,.475,lay38+.012*(vein.a-.52))*tile38;
 float lip38=4.*water38*(1.-water38)*tile38;
 float tone=clamp((vein.b-.424)*4.13+(pat.b-.42)*1.3,-.58,.67);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.057,.07,.095),.45)*(.89+tone)*mix(1.29,.51,wet);
 diffuseColor.rgb*=mix(.36,1.,tile38)*(.91+.15*pocket38);
 diffuseColor.rgb+=vec3(.012,.013,.019)*lip38;
 
`
const basaltNormal=`
 vec2 tiny=(vein.rg-.465)*vec2(.92,-.92)+(pat.rg-.465)*vec2(.24,-.24);
 tiny*=mix(1.27,.174,water38);
 tiny+=vec2(rain38.r-.465,.465-rain38.g)*(.137+.39*lip38);
 // Occasional drips under the eaves. The ring cannot reach an adjacent cell.
 if(storm38>0.&&water38>.03&&abs(hallP.x)>1.23){
    vec2 dropUv=hallP.xz*1.13;
    vec2 keyDrop=floor(dropUv);
    vec2 seed38=randomCell(keyDrop+vec2(43.,17.));
    float ageDrop=fract(storm38*.32+seed38.x*11.);
    vec2 toDrop=fract(dropUv)-(.32+.36*seed38);
    float rd=length(toDrop),offset38=(rd-ageDrop*.735)*55.;
    float front38=exp(-offset38*offset38*.13)*sin(offset38*1.61);
    tiny+=water38*toDrop*(front38*.029*(1.-smoothstep(.072,.38,ageDrop))/max(.01,rd));
 }
 // A local perturbation of the real reflected image, restricted to wet stone.
 if(hallDynamic>.5&&wet>.01){
   for(int k=0;k<5;k++){
      vec4 w=hallWave[k];
      vec2 dr=hallP.xz-w.xy;
      if(w.w>.0&&dot(dr,dr)<1.44){
         float r=max(.009,length(dr)),phase=r-w.z*(.92+w.w*.24);
         float g=phase/(.057+.021*w.w);
         float pulse=g*exp(-g*g)+.16*sin(49.*phase)*exp(-g*g*.17);
         tiny+=dr*(pulse*wet*.134*w.w*(1.-smoothstep(.05,.67,w.z))/r);
      }
   }
 }
 normal=normalize(normal+mat3(viewMatrix)*vec3(tiny.x,0.,tiny.y));
 roughnessFactor=clamp(.671-.27*wet-.248*water38+(vein.a-.516)*2.32,.13,.88);
`
const paving=`
 vec2 st=(hallP.xz+vec2(10.,12.))/vec2(20.,35.);
 vec4 rad=texture2D(hallDiffuse,st),bake=texture2D(hallDir,st);
 vec3 courtIrradiance=rad.rgb*rad.rgb*5.;
 vec3 indirectFloor=vec3(0.);
 if(fieldReady38>.5){
    vec2 atlas=clamp(st,vec2(.0016),vec2(.9984))*vec2(.5,1.);
    vec3 sd38=texture2D(hallStone38,atlas).rgb;
    vec3 gi38=texture2D(hallStone38,atlas+vec2(.5,0.)).rgb;
    courtIrradiance=sd38*sd38*5.;
    indirectFloor=gi38*gi38*indirect38;
 }
 vec3 nw=inverseTransformDirection(normal,viewMatrix);
 vec3 eye=normalize(cameraPosition-vec3(150.,0.,-4.)-hallP);
 vec2 tilt=bake.ba*2.-1.;
 vec3 dominant=normalize(vec3(tilt.x,sqrt(max(.015,1.-dot(tilt,tilt))),tilt.y));
 float detail=clamp(1.+1.88*dot(nw-vec3(0,1,0),dominant),.48,1.48);
 float occ=mix(.115,1.,pow(max(.001,bake.r),1.91));
 vec3 key=normalize(vec3(-22,32,-44));
 float keyOpen=1.;
 #if defined(USE_SHADOWMAP) && (NUM_DIR_LIGHT_SHADOWS > 0)
    DirectionalLightShadow shadowDef=directionalLightShadows[0];
    keyOpen=getShadow(directionalShadowMap[0],shadowDef.shadowMapSize,shadowDef.shadowIntensity,shadowDef.shadowBias,shadowDef.shadowRadius,vDirectionalShadowCoord[0]);
 #endif
 keyOpen=mix(1.,keyOpen,hallDynamic);
 float ember=max(0.,courtIrradiance.r-.47*courtIrradiance.b);
 vec3 bounce=(courtIrradiance*vec3(.98,.96,1.18)+vec3(2.74,1.253,.174)*ember*ember/(.92+ember))*detail;
 vec3 moon=keyOpen*vec3(.81,1.27,1.98)*bake.g*max(0.,dot(nw,key))*1.47;
 if(fieldReady38>.5){
   bounce=detail*(courtIrradiance*vec3(1.21,1.13,1.04)+indirectFloor*vec3(3.07,3.34,3.44));
 }
 vec3 baked=diffuseColor.rgb*(bounce+moon*.92+vec3(.021,.039,.071))*.86;
 vec3 halfMoon=normalize(eye+key);
 float rim=pow(max(0.,dot(nw,halfMoon)),62.);
 baked+=keyOpen*rim*bake.g*vec3(.096,.154,.236)*(.26+wet);
 // Live specular highlights preserve the flash of a parry.
 vec3 live=reflectedLight.directSpecular*.31+reflectedLight.indirectSpecular*.14;
 live=live/(1.+live*.37);
 vec3 raw=outgoingLight;
 outgoingLight=mix(raw,baked+live+outgoingLight*.115,hallOn);
 float contact=0.;
 for(int j=0;j<2;j++){
   vec4 a=hallCast[j];vec2 q=hallP.xz-a.xy;
   vec2 dir=normalize(vec2(22.,44.));float along=clamp(dot(q,dir),0.,a.z*1.6);
   float d=length(q-dir*along)/max(.1,a.z);
   float ca=.65*exp(-2.3*dot(q,q)/(a.z*a.z+.01))+.35*exp(-d*d*4.)*(1.-.49*along/a.z);
   contact=max(contact,a.w*ca*mix(1.,.68,hallDynamic));
 }
 for(int j=0;j<4;j++){
    vec4 foot=hallFeet[j];vec2 q=hallP.xz-foot.xy;
    vec4 sole=hallSoles[j];
    float e=dot(q,sole.xy),crossQ=q.x*sole.y-q.y*sole.x;
    float heel=exp(-(crossQ*crossQ*1.62+(e+.043)*(e+.043))*sole.z);
    float toe=exp(-(crossQ*crossQ*1.51+(e-.108)*(e-.108)*.68)*sole.z);
    float weight=min(1.,heel*foot.w+toe*sole.w);
    contact=max(contact,mix(foot.w*exp(-dot(q,q)*foot.z),weight,hallDynamic));
 }
 vec2 cq=hallP.xz-hallCarry.xy;
 outgoingLight+=hallHue[0]*.151*hallCarry.z*exp(-1.12*dot(cq,cq));
 float gloss=pow(clamp(1.-dot(nw,eye),0.,1.),4.);
 float coat38=mix(.022,.062,wet)+(1.-.062)*gloss;
 float polished38=tile38*(.055+.53*wet+.49*water38);
 if(hallMirror>0.){
    vec4 mp=hallView*vec4(hallP,1.);
    vec2 uv=mp.xy/max(mp.w,.01)*.5+.5;
    float edge=smoothstep(.0,.042,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
    uv+=tiny*mix(vec2(.081,.281),vec2(.041,.145),hallDynamic)*(.74+wet);
    vec4 mirrorData=textureLod(hallGlass,uv,clamp(5.9*roughnessFactor+.59*lip38+.16*abs(tone)-.71*water38,.18,4.42));
    float outline=(1.-mirrorData.a)*hallDynamic;
    vec3 spec=mirrorData.rgb;
    spec=mix(spec,spec*.75,smoothstep(.35,.93,spec.b));
    float filterWeight=edge*smoothstep(.002,.2,mp.w)*(.039+polished38*(.274+.475*coat38));
    outgoingLight*=1.-.33*coat38*water38;
    outgoingLight*=1.-outline*tile38*(.16+.42*wet+.24*gloss);
    outgoingLight+=min(spec,vec3(2.2))*filterWeight*vec3(.84,.91,1.)*(1.+.54*outline);
 }
 outgoingLight*=(1.-.89*contact)*mix(1.,occ,hallOn)*(.78+.22*max(nw.y,0.));
`
const rough=`
uniform sampler2D hallMineral;
`
const architecture=`
 vec3 nn=inverseTransformDirection(normal,viewMatrix);
 vec4 probed=dfProbe(hallP+.164*nn);
 float nearScene=(1.-smoothstep(9.1,12.6,abs(hallP.x)))*(1.-smoothstep(12.4,15.,abs(hallP.z-4.)-4.));
 float falloff=1.-smoothstep(21.,47.,length(vViewPosition));
 float ambient=probed.r*(.24+.81*probed.b);
 float goldEdge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
 float heat=probed.a/(1.+.405*probed.a);
 vec3 local=vec3(1.27,.389,.108)*heat;
 vec3 glint=vec3(.23,.38,.67)*probed.g*.34;
 vec3 dyed=diffuseColor.rgb*(local+vec3(.27,.47,.79)*ambient+glint)*.62;
 vec3 flash=(local*vec3(.092,.085,.051)+vec3(.058,.086,.15)*ambient)*goldEdge;
 vec3 gi=return38(hallP,nn)+lampPatch38(hallP,nn);
 vec2 oath38=vec2(abs(hallP.x)-5.67,hallP.z-.86);
 float brazier38=exp(-dot(oath38,oath38)*.44-abs(hallP.y-4.66)*1.46);
 vec3 ember38=mix(vec3(.85,.365,.063),vec3(.975,.115,.023),step(0.,hallP.x));

 vec3 shade=outgoingLight*(.315+.17*probed.g)+dyed*.83+flash*.78;
 shade+=gi*(2.43*diffuseColor.rgb+.108)*(1.04-.28*goldEdge);
 shade+=brazier38*ember38*(.078+.23*goldEdge+diffuseColor.rgb*.61);
 outgoingLight=mix(outgoingLight,shade*(.33+.67*probed.r),hallOn*nearScene*falloff);
`
const actors=`
 vec4 room=dfProbe(hallP);
 float goldHeat=room.a/(1.+.64*room.a);
 vec3 goldWash=vec3(1.,.331,.093)*goldHeat*diffuseColor.rgb;
 outgoingLight=mix(outgoingLight,outgoingLight*(.91+.12*room.g)+goldWash*.68,hallOn);
 vec3 n38=inverseTransformDirection(normal,viewMatrix);
 vec3 albedo38=sqrt(clamp(diffuseColor.rgb,.003,1.));
 vec3 back38=return38(hallP,n38)*(.82-.29*n38.y)+lampPatch38(hallP,n38);
 outgoingLight+=back38*(.058+.74*albedo38);
 if(hallDynamic>.5){
    vec3 dN=inverseTransformDirection(normal,viewMatrix);
    vec3 dEye=normalize(cameraPosition-hallP-vec3(150.,0.,-4.));
    float edge35=1.-clamp(dot(dN,dEye),0.,1.);
    float rim35=edge35*edge35;
    float up35=max(0.,dot(dN,normalize(vec3(-.55,.61,-.97))));
    vec3 spectral=vec3(.24,.43,.66)*(.22+.78*room.b)*(.12+up35*1.46)*rim35;
    vec3 lit35=vec3(0.);
    for(int j=0;j<7;j++){
       if(hallKeyLamp[j].w<=.00001)continue;
       vec3 delta=hallKeyLamp[j].xyz-hallP;
       float atten=hallKeyLamp[j].w/(.59+dot(delta,delta));
       vec3 ll=normalize(delta);
       float facing=clamp((dot(dN,ll)+.23)*.84,0.,1.);
       float hl=pow(max(0.,dot(dN,normalize(ll+dEye))),35.);
       lit35+=hallHue[j]*atten*(facing*(.22+.49*rim35)+.42*hl)*(j==0?1.45:1.);
    }
    vec3 tint35=sqrt(clamp(diffuseColor.rgb,.003,1.));
    float conf=mix(.70,.34+.57*room.r,hallOn);
    outgoingLight+=spectral*(.25+.4*tint35)+lit35*conf*(.14+.67*tint35);
    outgoingLight+=vec3(.024,.039,.058)*tint35*(.67+.33*dN.y);
 }
`
function bind(material,type,uniforms){
 const previous=material.onBeforeCompile.bind(material),key=material.customProgramCacheKey()
 material.customProgramCacheKey=()=>key+'-nocturne34-'+type
 material.onBeforeCompile=(s,r)=>{
    previous(s,r)
    Object.assign(s.uniforms,uniforms)
    s.vertexShader=positionCode+s.vertexShader.replace('#include <project_vertex>',`
        hallP=(modelMatrix*vec4(transformed,1.)).xyz-vec3(150.,0.,-4.);
        #include <project_vertex>`)
    let common=head,body=architecture
    if(type==='basalt'){
       common+=floorHead;body=paving
       s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+basaltIn)
           .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+basaltNormal)
    }else if(type==='cast'){body=actors;common='#define DF_COURT37\n'+common}
    else if(type==='drape')body=architecture.replace('diffuseColor.rgb*(local+', 'diffuseColor.rgb*(.38*local+').replace('dyed*.83+flash*.78','dyed*.61+flash*.48')
    else if(type!=='drape'){
       common+=rough
       s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          vec3 gn=abs(inverseTransformDirection(normal,viewMatrix));
          vec2 archUv=(gn.y>.71?hallP.xz:gn.x>gn.z?hallP.zy:hallP.xy);
          vec4 archGrain=texture2D(hallMineral,archUv*vec2(.92,.68));
          float pit=clamp(4.64*(archGrain.b-.43),-.49,.56);
          vec4 trail38=texture2D(hallMineral,archUv*vec2(.564,.088)+.83);
          float age38=(1.-smoothstep(3.21,4.83,hallP.y))*(1.-gn.y);
          float oxide38=smoothstep(.421,.536,trail38.b*.55+.45*archGrain.b);
          float rivet38=smoothstep(.027,.14,diffuseColor.r-diffuseColor.b);
          diffuseColor.rgb*=1.-.47*age38*(.43+.57*oxide38);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.034,.082,.086),.48*oxide38*age38*rivet38);
          roughnessFactor=clamp(roughnessFactor+pit*.28+age38*.061,.24,.91);
          normal=normalize(normal+vec3(archGrain.rg-.466,0.)*(.34+hallFinish*.47));
          diffuseColor.rgb*=.93+pit*.64;`)
    }
    const extra=finishSurface(s,material,type)
    if(extra){body+=extra;common+=gallerySpec}
    s.fragmentShader=common+s.fragmentShader.replace('#include <opaque_fragment>',body+'\n#include <opaque_fragment>')
 }
 material.needsUpdate=true
}
function lights(m){
 const key=m.customProgramCacheKey()
 m.customProgramCacheKey=()=>key+'-lantern34'
 m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 shadePos,shadeN;\n'+s.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       shadePos=position;shadeN=normalize(normalMatrix*normal);`)
    s.fragmentShader='varying vec3 shadePos,shadeN;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
       float middle=pow(abs(shadeN.z),1.6);
       float q=.9+.10*sin(105.*shadePos.y+2.*shadePos.x);
       float red=1.-smoothstep(.14,.29,diffuseColor.g);
       vec3 glow=mix(vec3(2.46,1.26,.293),vec3(1.46,.117,.012),red);
       glow+=vec3(1.74,.81,.164)*middle;
       outgoingLight=glow*q*(.37+.89*middle);
       #include <opaque_fragment>`)
 }
}
function reflection(root,geo,u){
 // Render above-floor surfaces and bound figure LODs into a single reduced HDR target.
 const world=new Scene(),cam=new Cam(),atts=[],up=new V(),look=new V()
 world.background=new Color(0x132137)
 const echo=echoes(root,world)
 let target
 let count=0
 for(const obj of [...geo.slice(1),root.getObjectByName('Silk canopy'),root.getObjectByName('Night vault')]){
   if(!obj)continue
   const simple=obj.name==='Night vault'?obj.material:new Flat({vertexColors:true,color:obj===geo[3]?0xffffff:0x493c36,side:Both})
   if(obj===geo[3])lights(simple)
   if(simple!==obj.material)atts.push(simple)
   let g=obj.geometry
   // The entire plinth is batched with the gilding. Mirror only objects above the water line.
   if(obj===geo[1]||obj===geo[2]){
      const filtered=new Geometry(),faces=[],a=g.attributes.position,ix=g.index
      for(let i=0;i<(ix?ix.count:a.count);i+=3){
         const p=ix?ix.getX(i):i,q=ix?ix.getX(i+1):i+1,r=ix?ix.getX(i+2):i+2
         if(Math.max(a.getY(p),a.getY(q),a.getY(r))>H+.082)faces.push(p,q,r)
      }
      filtered.setAttribute('position',a);filtered.setAttribute('color',g.attributes.color)
      filtered.setIndex(faces);atts.push(filtered)
      g=reduce(filtered,.077)
      if(g!==filtered)atts.push(g)
   }
   const m=new Mesh(g,simple);m.position.copy(obj.position);m.rotation.copy(obj.rotation);m.scale.copy(obj.scale)
   m.frustumCulled=false;world.add(m)
 }
 let primary=null
 return {
 set(list){
    // A tour cut may rebind the cast using the same array. Drop references to
    // detached skeletons and their proxy meshes before mirroring the next set.
    const actor=list[0]?.node
    if(primary&&actor!==primary)echo.dispose()
    primary=actor
    echo.set(list)
 },stats(){return echo.stats()},
 render(renderer,camera,active){
    if(!active){u.hallMirror.value=0;return}
    echo.update(!!u.hallDynamic.value)
    const cap=renderer.domElement.width
    const w=cap>=1680?960:cap>=1100?768:512,h=Math.max(144,Math.min(900,Math.round(w/camera.aspect)))
    if(!target){
       target=new Target(w,h,{depthBuffer:true,type:renderer.extensions.has('EXT_color_buffer_float')?1016:1009,generateMipmaps:true,minFilter:1008})
       target.texture.name='绸廊 · 镜面';u.hallGlass.value=target.texture
    }else if(target.width!==w||target.height!==h)target.setSize(w,h)
    camera.getWorldDirection(look);look.y*=-1
    up.set(0,1,0).applyQuaternion(camera.quaternion);up.y*=-1;cam.up.copy(up)
    cam.position.copy(camera.position).sub(root.position);cam.position.y=2*H-cam.position.y
    cam.lookAt(look.add(cam.position));cam.projectionMatrix.copy(camera.projectionMatrix);cam.updateMatrixWorld(true)
    u.hallView.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    const saved=renderer.getRenderTarget()
    try{renderer.setRenderTarget(target);renderer.clear();renderer.render(world,cam);count++;u.hallMirror.value=1}
    finally{renderer.setRenderTarget(saved)}
 },get frames(){return count},dispose(){echo.dispose();target?.dispose();for(const a of atts)a.dispose()}
 }
}
export function illumination(scene,root,geo,scan,high,reset){
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
 const select=chooseLamps(root.userData.emitters,X,Z,H)
 const u={hallField38:ctl(null),hallStone38:ctl(null),fieldReady38:ctl(0),indirect38:ctl(1),manualEV:ctl(0),hallEnv:ctl(null),ready36:ctl(0),hallFinish:ctl(1),hallDynamic:ctl(1),hallKeyLamp:ctl(Array.from({length:7},()=>new V4(0,0,0,0))),hallHue:ctl(Array.from({length:7},()=>new V())),hallSoles:ctl(Array.from({length:4},()=>new V4(0,0,0,0))),hallOn:ctl(0),hallVolume:ctl(null),hallDir:ctl(null),hallDiffuse:ctl(null),hallMineral:ctl(scan),
   hallMirror:ctl(0),storm38:ctl(0),hallView:ctl(new Matrix()),hallGlass:ctl(null),
   hallWave:ctl(Array.from({length:5},()=>new V4(0,0,0,0))),
   hallFeet:ctl(Array.from({length:4},()=>new V4(0,0,0,0))),
   hallCast:ctl([new V4(0,0,.7,0),new V4(0,0,1.46,0)]),hallCarry:ctl(new V())}
 const film=scene.silkFinish={manual:u.manualEV,on:u.hallFinish,light:u.hallVolume,baked:u.hallOn,focus:0}
 const gear=new WeakSet(),maps=[],step=new V()
 const floor=geo[0].material
 floor.onBeforeCompile=()=>{};floor.customProgramCacheKey=()=>'volcanic-tile'
 bind(floor,'basalt',u);bind(geo[1].material,'metal',u);bind(geo[2].material,'wood',u)
 bind(root.getObjectByName('Silk canopy').material,'drape',u);lights(geo[3].material)
 const mirror=high?reflection(root,geo,u):null
 // Reduce the depth pass for cast trim. Retain high-resolution geometry for the main camera.
 const simplified=[]
 if(high&&!root.userData.exportOnly){
    const g=geo[1].geometry,coarse=reduce(g,.057)
    if(coarse!==g){
       const src=g.index.array,ix=coarse.index.array,bind=new Uint32Array(src.length+ix.length)
       bind.set(src);bind.set(ix,src.length);g.setIndex(new Attr(bind,1));g.setDrawRange(0,src.length)
       geo[1].onBeforeShadow=()=>g.setDrawRange(src.length,ix.length)
       geo[1].onAfterShadow=()=>g.setDrawRange(0,src.length)
       simplified.push(coarse)
    }
    geo[0].castShadow=false
 }
 let loaded=false,dead=false,wanted=true,err='',toast,timer
 const carry=new Bulb(0xff944b,1.18,3.65,1.82);root.add(carry)
 function notice(msg){
    if(!toast){
       toast=document.createElement('div')
       toast.style.cssText='position:fixed;z-index:100;top:16%;right:3%;font:15px serif;color:#ffe4b6;background:#0d1118e0;padding:10px 16px;border-left:2px solid #daa763;pointer-events:none'
       document.body.append(toast)
    }
    toast.textContent=msg;toast.hidden=false
    clearTimeout(timer);timer=setTimeout(()=>{if(toast)toast.hidden=true},2100)
 }
 const activate=()=>{u.hallOn.value=loaded&&wanted?1:0;reset()}
 const toggle=()=>{wanted=!wanted;activate();notice('绸廊烘焙　·　'+(err?'载入失败':!loaded?'载入中':wanted?'已开启':'已关闭'));return !!u.hallOn.value}
 const detail=()=>{u.hallDynamic.value=1-u.hallDynamic.value;reset();notice('动态光影　·　'+(u.hallDynamic.value?'已开启':'已关闭'))}
 const finish=()=>{u.hallFinish.value=1-u.hallFinish.value;reset();notice('光影增强　·　'+(u.hallFinish.value?'已开启':'已关闭'))}
 const key=e=>{if(!e.repeat&&e.code==='F10'){e.preventDefault();finish()}else if(!e.repeat&&e.code==='F8'){e.preventDefault();toggle()}else if(!e.repeat&&e.code==='F9'){e.preventDefault();detail()}}
 window.addEventListener('keydown',key)
 const abort=new AbortController()
 async function load(k,file){
   const resp=await fetch(new URL('./maps/'+file+'.png',import.meta.url),{signal:abort.signal})
   if(!resp.ok)throw Error('Light map '+file+' '+resp.status)
   // Alpha is data (sky, direction or intensity). Never premultiply or sRGB decode it.
   const pic=await createImageBitmap(await resp.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none',imageOrientation:'none'})
   if(dead){pic.close();return}
   const t=new Texture(pic);t.flipY=false;t.colorSpace='';t.generateMipmaps=k!=='hallVolume'&&k!=='hallEnv'&&k!=='hallField38';t.minFilter=t.generateMipmaps?1008:1006
   if(k==='hallStone38'&&(pic.width!==1280||pic.height!==1120)||k==='hallField38'&&(pic.width!==512||pic.height!==560)){pic.close();throw Error('Atlas dimensions')}
   t.anisotropy=t.generateMipmaps?4:1;t.needsUpdate=true;maps.push(t);u[k].value=t
 }
 const mapsReady=root.userData.exportOnly?Promise.resolve():Promise.all([load('hallDiffuse','radiance'),load('hallDir','direction'),load('hallVolume','probes')])
 .then(()=>{if(!dead){loaded=true;activate()}}).catch(e=>{if(!dead){err=String(e);console.warn(err);notice('绸廊光照载入失败，已使用实时灯光')}})
 const envReady=root.userData.exportOnly?Promise.resolve():load('hallEnv','specular')
   .then(()=>{if(!dead){u.ready36.value=1;reset()}})
   .catch(e=>{if(!dead)console.warn('绸廊环境反射图缺失，继续使用基础光照',e)})
 const transport=root.userData.exportOnly?Promise.resolve():Promise.all([
   load('hallStone38','stone38'),load('hallField38','field38')
 ]).then(()=>{if(!dead){u.fieldReady38.value=1;reset()}})
   .catch(e=>{if(!dead)console.warn('已回退至原有光照图',e)})
 const ready=Promise.all([mapsReady,envReady,transport])
 function bounce(){u.indirect38.value=1-u.indirect38.value;reset()}
 function meter(){u.manualEV.value=1-u.manualEV.value;reset()}
 let clock=-1,serial=-1,impact=0,plants=0
 const stance=[false,false,false,false]
 const status=()=>({transport:!!u.fieldReady38.value,indirect:!!u.indirect38.value,manual:!!u.manualEV.value,
    color:u.hallHue.value[0].toArray(),finish:!!u.hallFinish.value,focus:film.focus,enabled:!!u.hallOn.value,loaded,error:err,textures:maps.length-u.ready36.value,specular:!!u.ready36.value,dynamic:!!u.hallDynamic.value,plants,echo:mirror?.stats(),mirror:mirror?.frames||0})
 function tick(game,t,cam,cast){
    mirror?.set(cast);u.storm38.value=high?t:0
    const hero=game.players[0],distance=Math.hypot(cam.position.x-hero.x,cam.position.z-hero.z)
    const portrait=game.silk.onLens||location.pathname.endsWith('/_review')
    film.focus=portrait&&!game.silk.active&&distance<3.12&&cam.fov<44?Math.max(1.,distance-.054):0
    const d=game.silk,dt=t-clock,reset=dt<0||dt>.27||!d.started||serial!==d.serial
    clock=t;serial=d.serial
    if(reset){stance.fill(false);plants=0}
    for(const wave of u.hallWave.value)if(reset||(wave.z+=dt)>.69)wave.w=0
    if(!reset&&d.impact>impact+.02){
       const p=game.players[0]
       u.hallWave.value[4].set(p.x-X,p.z-Z,0,1.44)
    }
    impact=d.impact
    const lamps=root.userData.emitters,{ids,weight}=select(cast)
    for(let j=0;j<6;j++){
      const l=lamps[ids[j]],a=u.hallKeyLamp.value[j+1]
      if(l&&weight[j]>0){
        a.set(l[0],l[1],l[2],l[3]*.89*weight[j])
        u.hallHue.value[j+1].set(l[6],l[7],l[8])
      }else a.w=0
    }
    for(const a of u.hallFeet.value)a.w=0
    for(const a of u.hallSoles.value)a.w=0
    for(const a of u.hallCast.value)a.w=0
    for(const {node,a}of cast){
       if(!node.root.visible||a.hp<=0||a.type&&!a.halo)continue
       const i=a.type?1:0
       if(!gear.has(node)){
          gear.add(node)
          node.root.traverse(o=>{
             const m=o.material
             if(!m||gear.has(m)||!(m.isMeshPhongMaterial||m.isMeshStandardMaterial))return
             bind(m,'cast',u);gear.add(m)
          })
       }
       u.hallCast.value[i].set(a.x-X,a.z-Z,i?1.45:.648,i?.92:1)
       for(let j=0;j<2;j++){
          const foot=node.contacts?.[j]?.foot||node.root.getObjectByName(j?'Foot.L':'Foot.R')
          if(foot){
             step.set(0,i?-.056:-.092,.038);foot.localToWorld(step)
             const x=step.x,z=step.z
             const y=step.y-H
             const slot=2*i+j,planted=node.contacts?.[j]?.plant??(y<.072)
             if(!reset&&dt>0&&planted&&!stance[slot]&&a.state!=='idle'){
                u.hallWave.value[slot].set(x-X,z-Z,0,i?1.32:a.state==='sprint'?1.12:.81)
                plants++
             }
             stance[slot]=planted
             u.hallFeet.value[2*i+j].set(x-X,z-Z,i?21:59,clamp(1.10-4.3*y))
             step.set(0,i?-.056:-.092,.178);foot.localToWorld(step)
             const sx=step.x-x,sz=step.z-z,n=1/Math.max(.001,Math.hypot(sx,sz))
             u.hallSoles.value[2*i+j].set(sx*n,sz*n,i?49:118,clamp(1.09-4.8*(step.y-H)))
          }
       }
    }
    const a=root.getObjectByName('命灯').position
    carry.position.set(a.x,a.y,a.z);const hue=flameColor(game.silk.light);carry.color.setRGB(...hue);carry.intensity=(.772+.087*Math.sin(14.31*t))*(.44+.0056*game.silk.light)
    u.hallCarry.value.set(a.x,a.z,carry.intensity)
    u.hallKeyLamp.value[0].set(a.x,a.y,a.z,carry.intensity*.31)
    u.hallHue.value[0].set(...hue)
 }
 const api={ready,toggle,detail,finish,status,tick,bounce,meter,mirror:(r,c,on)=>mirror?.render(r,c,on!==false),
    dispose(){dead=true;if(scene.silkFinish===film)delete scene.silkFinish;abort.abort();clearTimeout(timer);toast?.remove();window.removeEventListener('keydown',key)
       mirror?.dispose();for(const g of simplified)g.dispose();for(const m of maps){m.dispose();m.image.close()}
       if(window.silkLight===api)delete window.silkLight
    }}
 if(location.pathname.endsWith('/_review'))window.silkLight=api
 return api
}
