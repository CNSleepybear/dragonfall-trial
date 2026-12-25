// Dusk • scene-relative materials. Existing light probes stay live on top of the bake.
import {T as TextureLoader,p as Vector2,v as Vector4,V as Vector3} from '../l-BkoRo2O1y41P.js';
const scans = /* glsl */`
uniform sampler2D dfMineral;
vec2 dfOffset(vec2 id){
  vec3 p=fract(id.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.xx+p.yz)*p.zy);
}
// Triangular lattice with a stable translation per vertex. Derivatives must be
// those of the undisturbed UV so a tile boundary cannot select a coarser mip.
vec4 dfScan(vec2 uv){
  vec2 grid=mat2(1.,0.,-.57735027,1.15470054)*uv*.76;
  vec2 cell=floor(grid), f=fract(grid);
  float other=step(1.,f.x+f.y);
  vec3 w=abs(vec3(1.-f.x-f.y,f.x-other,f.y-other));
  w*=w;w/=dot(w,vec3(1.));
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  return textureGrad(dfMineral,uv+dfOffset(cell+other),dx,dy)*w.x
       + textureGrad(dfMineral,uv+dfOffset(cell+vec2(1,0)),dx,dy)*w.y
       + textureGrad(dfMineral,uv+dfOffset(cell+vec2(0,1)),dx,dy)*w.z;
}
`;
const ground=/* glsl */`
uniform sampler2D dfFerry;
uniform vec4 dfSoles[4];
uniform vec2 dfAxis[2];
float dfFoot(vec3 point,vec4 sole,vec2 axis){
  vec2 q=point.xz-sole.xz;
  float along=dot(q,axis);
  float shape=pow(max(0.,abs(along)-.055),2.)*235.+max(0.,dot(q,q)-along*along)*325.;
  return exp(-shape)*sole.w*(1.-smoothstep(.048,.16,abs(point.y-sole.y)));
}
`;
const floorIn=/* glsl */`
  vec4 dfRock=dfScan(vec2(rockP.x,-rockP.z)*.78+quarryOffset*.04);
  float dfClose=(1.-smoothstep(6.,23.,length(vViewPosition)))*w.y;
  vec2 dfSlope=(dfRock.rg-vec2(.466))*vec2(1.,-1.);
  float dfLuma=clamp((dfRock.b-.424)*3.15,-.51,.48);
  float dfRough=clamp((dfRock.a-.513)*5.,-.52,.48);
  diffuseColor.rgb*=1.+dfLuma*dfClose;
  bump.xz=mix(bump.xz,bump.xz*.57+dfSlope*1.39,dfClose*(1.-.42*wet));
  wet=clamp(wet-dfRough*dfClose*.52,.0,1.);
  vec2 dfUV=(rockP.xz+vec2(10.,76.))/vec2(20.,32.);
  vec2 dfBorder=min(dfUV,1.-dfUV)*vec2(20.,32.);
  float dfBlend=smoothstep(.08,1.4,min(dfBorder.x,dfBorder.y))*max(0.,nWorld.y);
  vec3 dfLight=texture2D(dfFerry,dfUV).rgb;
  float dfAO=mix(1.,dfLight.r,dfBlend);
  float dfKey=mix(1.,dfLight.g,dfBlend);
  float dfShade=0.;
  for(int j=0;j<4;j++)dfShade=max(dfShade,dfFoot(rockP,dfSoles[j],dfAxis[j/2]));
  contact*=1.-.57*dfShade*w.y;
`;
const floorOut=/* glsl */`
  // Leave the live directional shadow on the direct term. Restrict the offline
  // key to reflected sky and soft penumbra, to avoid multiplying shadows twice.
  float dfFilm=wet*max(0.,nWorld.y);
  outgoingLight*=mix(.19,1.,pow(max(.001,dfAO),1.38));
  outgoingLight*=mix(vec3(.90,.957,1.025),vec3(1.),dfKey);
  outgoingLight+=vec3(.60,.224,.042)*dfBlend*dfLight.b*(.37+dfFilm*.52)*dfAO;
`;
const townIn=/* glsl */`
  vec4 dfBlock=dfScan(uvStone*.43);
  float dfPower=(1.-smoothstep(9.,28.,d))*(1.-step(1.5,craft));
  patina*=1.+dfPower*clamp((dfBlock.b-.415)*2.41,-.48,.49);
  grit.xy+=dfPower*(dfBlock.rg-.522)*1.21;
  gloss=clamp(gloss+dfPower*(dfBlock.a-.805)*.65,.10,.97);
`;
const abbeyIn=/* glsl */`
  vec2 dfUv=an.y>.6?stoneP.xz:vec2(an.x>an.z?stoneP.z:stoneP.x,stoneP.y);
  vec4 dfAsh=dfScan(dfUv*.6);
  float dfMix=1.-smoothstep(5.,22.,length(vViewPosition));
  colour*=1.+dfMix*clamp((dfAsh.b-.414)*2.32,-.46,.48);
  chips+=dfMix*(dfAsh.rgr-.522)*.72;
`;
function adapt(material,tag,uniforms,change){
  const prior=material.onBeforeCompile, key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'|dusk-v27-'+tag;
  material.onBeforeCompile=function(shader,renderer){
    prior.call(this,shader,renderer);
    Object.assign(shader.uniforms,uniforms);
    shader.fragmentShader=change(shader.fragmentShader);
  };
  material.needsUpdate=true;
}
export function makeSurfaces(scene,high){
  if(!high)return {ready:Promise.resolve(),update(){},dispose(){}};
  let dead=false;
  const valleyStone={value:null},maps=[],texLoader=new TextureLoader(),soles=Array.from({length:4},()=>new Vector4(0,0,0,0));
  const dir=[new Vector2(0,1),new Vector2(0,1)],step=new Vector3();
  async function data(name,repeat){
    const t=await texLoader.loadAsync(new URL(name+'.png',import.meta.url).href);
    if(dead){t.dispose();return null;}
    t.flipY=repeat;
    if(repeat)t.wrapS=t.wrapT=1000; // THREE.RepeatWrapping
    t.anisotropy=repeat?4:2;
    t.needsUpdate=true;maps.push(t);return t;
  }
  async function install(){
    const maps=await Promise.allSettled([data('rock_01',true),data('mossy_rock',true),data('ferry',false)]);
    if(dead)return;
    const [stone,masonry,light]=maps.map(x=>x.value);
    valleyStone.value=masonry??stone??null;
    const visited=new Set();
    scene.traverse(node=>{
      const m=node.material;
      if(!m?.isMeshStandardMaterial||visited.has(m))return;
      visited.add(m);
      const key=m.customProgramCacheKey();
      if(stone&&light&&/^(wet-stone|nine-bells)-v8/.test(key)&&!m.name.startsWith('The Nine')){
        adapt(m,'paving',{dfMineral:{value:stone},dfFerry:{value:light},dfSoles:{value:soles},dfAxis:{value:dir}},
          src=>scans+ground+src.replace('diffuseColor.rgb*=bed*contact',floorIn+'\n diffuseColor.rgb*=bed*contact')
          .replace('outgoingLight*=.84+.16*contact;',floorOut+'\n outgoingLight*=.84+.16*contact;'));
       }else if(stone&&m.name==='Gilt bronze'){
        adapt(m,'relic',{dfMineral:{value:stone}},src=>scans+src.replace('#include <color_fragment>',`#include <color_fragment>
          vec3 dfPatina=cameraPosition-vec3(vec4(vViewPosition,0.)*viewMatrix);
          vec4 metalScan=dfScan((dfPatina.xy+vec2(.75,-.34)*dfPatina.z)*2.85);
          vec3 oxidized=vec3(.032,.103,.084);
          float tarnished=(1.-smoothstep(.262,.375,metalScan.b))*.57;
          diffuseColor.rgb=mix(diffuseColor.rgb*clamp(.32+metalScan.b*1.6,.58,1.25),oxidized,tarnished);
          `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
            roughnessFactor=clamp(roughnessFactor+tarnished*.54+(metalScan.a-.51)*.88,.24,.87);
          `));
      }else if(masonry&&key.startsWith('town-surfaces')){
        adapt(m,'masonry',{dfMineral:{value:masonry}},src=>scans+src.replace('vec3 original=patina;',townIn+'\n vec3 original=patina;'));
      }else if(masonry&&/^Abbey \/ stone/.test(m.name)){
        adapt(m,'abbey',{dfMineral:{value:masonry}},src=>scans+src.replace('diffuseColor.rgb=colour*',abbeyIn+'\n diffuseColor.rgb=colour*'));
      }
    });
  }
  return {
    ready:install(),valleyStone,soles,
    update(actors,wild){
      for(const s of soles)s.w=0;
      for(const {a,node} of actors){
        if(a.type||a.hp<=0||!node.root.visible||a.id>1||!node.contacts)continue;
        const ang=node.root.rotation.y,s=Math.sin(ang),c=Math.cos(ang);
        dir[a.id].set(s,c);
        for(let j=0;j<2;j++){
          const foot=node.contacts[j]?.foot;if(!foot)continue;
          step.set(0,-.092,.038);foot.localToWorld(step);
          const h=wild.ground(step.x,step.z);
          soles[a.id*2+j].set(step.x,h,step.z,Math.max(0,1-8*Math.max(0,step.y-h-.025)));
        }
      }
    },
    dispose(){dead=true;maps.forEach(t=>t.dispose());}
  };
}
