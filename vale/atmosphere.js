import {r as DataTexture,C as Color,L as LinearFilter,v as Vector4} from '../l-BkoRo2O1y41P.js'
import {elevation,trees,lake,smooth,clamp} from './land.js'

// Orthographic field, 0.875 metres per sample. Red stores height, green
// stores skylight under the crowns, blue holds the basin's damp air, and
// alpha is the noise used in the second octave of the moving mist.
function topography(){
  const data=new Uint8Array(256*256*4)
  for(let j=0;j<256;j++)for(let i=0;i<256;i++){
    const x=(i+.5)*.875-252,z=(j+.5)*.875-208
    const h=elevation(x,z),index=4*(j*256+i)
    data[index]=Math.round(255*clamp(h/32))
    data[index+1]=255
    data[index+2]=Math.round(255*(1-smooth(.83,1.85,lake(x,z))))
    data[index+3]=Math.floor(128+127*Math.sin(x*21.333+Math.cos(z*36.37)*76.7))
  }
  for(const {x,z,scale:s} of trees){
    const u=(252+x)/.875,v=(208+z)/.875
    for(let j=Math.floor(v)-8;j<v+8;j++)for(let i=Math.floor(u)-8;i<u+8;i++){
      const index=4*(j*256+i)
      data[index+1]*=.34+.66*smooth(.82,6.8*s,Math.hypot(i-u,j-v))
    }
  }
  const tex=new DataTexture(data,256,256)
  tex.minFilter=tex.magFilter=LinearFilter
  tex.needsUpdate=true
  return tex
}

// Integrate the sun shafts at half resolution. Eye rays end at the
// resolved scene depth. The field follows the actual hills, so a climb
// above the lake lets the viewer look down into the mist.
const air=/* glsl */`
  vec4 valleyAir=vec4(0.);
  if(valeStrength>.0){
    vec3 D=normalize(ray);
    float span=min(length(ray)*z,63.);
    float dt=span/22.;
    float xi=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    float shaft=0.,trans=1.;
    for(int i=0;i<22;i++){
      float t=(float(i)+.22+.56*xi)*dt;
      vec3 pos=eye+D*t;
      vec4 hill=textureLod(valeHill,(pos.xz+vec2(252.,208.))/224.,0.);
      float h=max(0.,pos.y-hill.r*32.);
      vec2 q=pos.xz*vec2(.046,.079)+vec2(-.013,.004)*clock;
      float curl=textureLod(field,q+pos.y*vec2(-.012,.056),2.44).a;
      float eddy=textureLod(field,q*2.81+curl*.25+vec2(.0,.016*clock),2.2).b*.84+hill.a*.16;
      float pocket=smoothstep(.26,.74,curl*.61+eddy*.39);
      float low=exp(-h*.91)*(.19+pocket*1.45)*(.052+hill.b*.047);
      float rho=(.006+.009*pocket+low)*dt*smoothstep(2.9,10.8,t);
      float tau=1.-exp(-rho);
      vec3 uv=(fromSun*vec4(pos,1.)).xyz;
      vec2 rim=min(uv.xy,1.-uv.xy);
      float shadow=texture(sunZ,vec3(clamp(uv.xy,.002,.998),uv.z-.00024));
      float light=mix(.19*hill.g,shadow,smoothstep(.0,.055,min(rim.x,rim.y)));
      shaft+=tau*trans*light*(.43+.87*pocket);
      trans*=1.-tau;
    }
    valleyAir=vec4(shaft,1.-trans,min(1.,z/32.),keyVisibility(vec3((v*2.-1.)*focal,-1.)*z,xi));
    if(valeStrength>=1.){gl_FragColor=valleyAir;return;}
  }
`

// The cool term is diffuse light from the cloud deck. The warmer forward
// lobe follows the real light and the shadowed volume, including foliage.
const grade=/* glsl */`
uniform float valeStrength;
uniform vec4 valeDistrict;
vec3 valePrint(vec3 radiance,vec3 p,float z,vec3 raw){
  vec3 dir=mat3(eyeWorld)*normalize(p);
  float distanceM=length(p);
  vec3 volume=integrated(z);
  float sky=smoothstep(161.,208.,z);
  float back=max(0.,dot(dir,normalize(vec3(-.185,.292,-1.))));
  float silver=pow(back,7.);
  float sun=pow(max(0.,dot(dir,normalize(vec3(.0,.184,-1.)))),32.);
  float gold=smoothstep(.065,.7,raw.r-raw.b);
  float luminance=dot(radiance,vec3(.2126,.7152,.0722));
  float occluded=(1.-volume.z)*(1.-smoothstep(.19,.8,luminance));
  vec3 base=mix(radiance,raw,sky)*(1.-occluded*.43);
  base*=mix(vec3(.72,.86,.98),vec3(1.13,1.03,.94),gold);
  float shade=1.-smoothstep(.022,.25,luminance);
  base=mix(base,vec3(dot(base,vec3(.23,.63,.14))),.16*shade);
  // Distant silhouettes keep their midtones. Let the reed banks,
  // maple wood, shallow ford and high pass each colour the haze.
  vec3 reed=vec3(.77,1.09,1.16),maple=vec3(1.42,.87,.69);
  vec3 basin=vec3(.64,1.11,1.04),pass=vec3(.78,.89,1.15);
  vec3 tint=mix(vec3(1.),reed,valeDistrict.x);
  tint=mix(tint,maple,valeDistrict.y);
  tint=mix(tint,basin,valeDistrict.z);
  tint=mix(tint,pass,valeDistrict.w);
  float mid=smoothstep(3.9,14.,distanceM);
  base*=mix(vec3(1.),tint,.23*mid*(1.-gold));
  float farAir=smoothstep(28.,131.,distanceM)*.34;
  float veil=1.-(1.-volume.g)*(1.-farAir);
  float side=smoothstep(-.23,.12,dir.y);
  vec3 fog=vec3(.069,.132,.192)*(.53+.66*side);
  fog+=vec3(.112,.135,.149)*silver+vec3(.36,.256,.123)*sun;
  fog*=tint;
  float diffuseHaze=veil*(.67+.28*mid)*(1.-.83*sky);
  vec3 c=mix(base,fog,diffuseHaze);
  vec3 rays=vec3(.071,.12,.157)*tint+vec3(.41,.425,.4)*silver+vec3(.49,.402,.28)*sun;
  c+=volume.r*rays*(.88+.12*mid);
  // The old forward lobe flattened the aqueduct against a white sky.
  // Compress the excess in bright air only. Sparks and blades stay HDR.
  float day=smoothstep(.36,1.6,dot(c,vec3(.22,.68,.10)));
  c*=1.-.23*day*mid*(1.-gold);
  vec3 halo=texture2D(wide,v).rgb;
  c+=texture2D(glow,v).rgb*.161+halo*.129;
  float intensity=dot(c,vec3(.213,.715,.072));
  float a=smoothstep(.06,.41,intensity);
  c=mix(vec3(intensity),c,.87+.08*a);
  // Preserve detail on the near side of a silhouette without lifting
  // distant blacks or reducing the contrast of the fog.
  c*=1.+.42*shade*(1.-smoothstep(6.,17.,distanceM));
  float r=dot(v-.5,v-.5);
  c*=1.11-.93*r-1.12*r*r;
  c+=hit*vec3(.154,.082,.032)*r*2.;
  return print36(max(vec3(.0),c));
}
`

function splice(source,token,addition){
  if(!source.includes(token))throw Error('Missing atmosphere hook '+token)
  return source.replace(token,addition+token)
}

export function installVale(scene,airPass,finish){
  const strength={value:0},hill={value:null}
  const district={value:new Vector4(0,0,0,0)}
  scene.userData.vale={strength,hill,district}
  finish.uniforms.valeDistrict=district
  airPass.uniforms.valeStrength=finish.uniforms.valeStrength=strength
  airPass.uniforms.valeHill=hill
  airPass.fragmentShader='uniform float valeStrength;uniform sampler2D valeHill;\n'+
    splice(airPass.fragmentShader,'if(hallPrint36>.5)',air).replace(/}\s*$/,
      'gl_FragColor=mix(gl_FragColor,valleyAir,valeStrength);\n}')
  let s=splice(finish.fragmentShader,'void main(){',grade)
  s=splice(s,'if(hallPrint36>.5)', 'vec3 valleyInput=c;\n  ')
  finish.fragmentShader=splice(s,'float lum=dot(c,vec3(.2126,.7152,.0722));',
    'if(valeStrength>0.) c=mix(c,valePrint(valleyInput,p,z,raw),valeStrength);\n  ')
}

export function lighting(scene,rich=true){
  const state=scene.userData.vale
  const rig=scene.children.filter(o=>o.isDirectionalLight||o.isHemisphereLight)
  const fixtures=rig.map(o=>{
    const sky=o.isHemisphereLight,main=!sky&&o.intensity>2
    // Without a shadow map, reduce direct light on exposed ground and foliage.
    const power=rich?(sky?.68:main?5.36:.72):(sky?.5:main?1.64:.58)
    const tint=sky?0xbdd7ff:main?(rich?0xffe3b3:0xe0eeff):0x9abbec
    return {o,base:o.color.clone(),intensity:o.intensity,end:new Color(tint),power}
  })
  const ground=rig.find(o=>o.isHemisphereLight)
  const below=ground?.groundColor.clone(),cool=new Color(0x786664)
  const env=scene.environmentIntensity
  let prior=0
  return (blend,p)=>{
    if(state?.district&&blend>0&&p){
      const {x,z}=p
      state.district.value.set(
        smooth(-137,-110,x)*smooth(-71,-101,z),
        smooth(-165,-196,x)*smooth(-147,-110,z),
        1-smooth(.84,1.65,lake(x,z)),
        smooth(-132,-161,z))
    }
    if(prior===blend)return
    prior=blend
    if(state){
      if(blend>0&&!state.hill.value)state.hill.value=topography()
      state.strength.value=blend
    }
    for(const f of fixtures){
      f.o.color.copy(f.base).lerp(f.end,blend)
      f.o.intensity=f.intensity+(f.power-f.intensity)*blend
    }
    if(ground)ground.groundColor.copy(below).lerp(cool,blend)
    scene.environmentIntensity=env+((rich?.38:.24)-env)*blend
  }
}
