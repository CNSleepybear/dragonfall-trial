import {M as Surface,B as Geometry,o as Float,c as Mesh,v as Vector4} from '../l-BkoRo2O1y41P.js'

import {votive} from './land.js'

export const noise=/* glsl */`
  float valeHash(vec2 p){
    vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
  }
  float grain(vec2 p){
    vec2 f=fract(p),i=floor(p); f=f*f*(3.-2.*f);
    return mix(mix(valeHash(i),valeHash(i+vec2(1,0)),f.x),
      mix(valeHash(i+vec2(0,1)),valeHash(i+1.),f.x),f.y);
  }
  float bank(vec2 x){
    return length((x+vec2(150.,112.))/vec2(24.,16.))
      +.065*sin(.37*x.x+.31*x.y)+.04*cos(.46*x.y);
  }
`

// Four short-lived wave sources per traveller. Coordinates stay in the
// world when the player leaves a footfall behind or the camera turns.
export function ford(scene,clock,shared){
  const pulse={value:-1}
  const wakes=Array.from({length:8},()=>new Vector4(0,0,-100,0))
  // Travel direction and speed are stored with each disturbance.
  // An older wake must not pivot when its owner turns to parry.
  const tracks=Array.from({length:8},()=>new Vector4(0,1,0,0))
  const geo=new Geometry()
  geo.setAttribute('position',new Float([-179,5.995,-134,-179,5.995,-90,-121,5.995,-90,-121,5.995,-134],3))
  geo.setIndex([0,1,2,0,2,3])
  geo.computeVertexNormals()
  const mat=new Surface({color:0x398784,transparent:true,opacity:.92,roughness:.29,depthWrite:false})
  const water=new Mesh(geo,mat)
  water.name='镜草泽 · 浅水'
  water.receiveShadow=true
  scene.add(water)
  mat.onBeforeCompile=s=>{
    const {waterScene,waterProjection,reflectionY,hasMirror}=shared
    Object.assign(s.uniforms,{waterScene,waterProjection,reflectionY,hasMirror,valeTime:clock,releaseAge:pulse,wakes:{value:wakes},tracks:{value:tracks}})
    s.vertexShader='varying vec2 pond;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npond=position.xz;')
    s.fragmentShader=noise+`
      uniform float valeTime,hasMirror,reflectionY,releaseAge;
      uniform mat4 waterProjection;
      uniform sampler2D waterScene;
      uniform vec4 wakes[8],tracks[8];
      varying vec2 pond;
    `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float r=bank(pond);
      if(r>1.13)discard;
      float t=valeTime;
      vec2 drift=vec2(t*.48,t*.21);
      float swell=grain(pond*vec2(.79,1.93)-drift);
      float chop=grain(pond*vec2(2.7,7.4)+swell*.83+drift.yx);
      float fine=grain(pond*vec2(6.,16.)-drift*1.8);
      vec2 slope=vec2(swell+fine*.38-.69,chop+fine*.44-.72);
      float breaking=0.;
      for(int i=0;i<8;i++){
        float age=t-wakes[i].z;
        if(age<0.||age>1.07)continue;
        vec4 track=tracks[i];
        vec2 d=pond-wakes[i].xy+track.xy*(.48*age*track.z);
        float along=dot(d,track.xy);
        d-=track.xy*along*(.31*track.z);
        float radius=length(d),crest=radius-1.34*age;
        float amp=wakes[i].w*max(0.,1.-age*.94)*exp(-16.*crest*crest);
        amp*=1.+track.z*(.22+.24*cos(radius*8.+along));
        slope+=d/max(.041,radius)*sin(crest*25.)*amp;
        breaking+=amp*exp(-230.*crest*crest);
      }
      // The bell sends a train of three ripples across the shallow water.
      float echo=0.;
      if(releaseAge>0.&&releaseAge<8.){
        vec2 axis=pond-vec2(${votive.x.toFixed(2)},${votive.z.toFixed(2)});
        float r0=length(axis);
        float wave=r0-3.15*releaseAge+.9+chop*.095;
        float amp=exp(-.72*wave*wave)*smoothstep(.2,1.2,r0)*(1.-smoothstep(10.,21.,r0));
        slope+=axis/max(.01,r0)*.73*amp*sin(wave*10.);
        echo=amp*pow(.5+.5*cos(10.*wave),5.);
      }
      float rim=smoothstep(.76,1.06,r);
      diffuseColor.rgb=mix(vec3(.015,.094,.102),vec3(.085,.245,.18),rim);
      diffuseColor.a=.92-rim*.23;
    `).replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
      normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y)*.14);
    `).replace('#include <opaque_fragment>',`
      vec4 clip=waterProjection*vec4(pond.x,5.995,pond.y,1.);
      vec2 uv=.5+.5*clip.xy/max(clip.w,.001)+slope*vec2(.022,.047);
      vec2 margin=min(uv,1.-uv);
      float valid=hasMirror*smoothstep(.005,.074,min(margin.x,margin.y))
        *(1.-smoothstep(.01,.14,abs(reflectionY-5.995)));
      vec3 sky=mix(vec3(.095,.21,.25),vec3(.68,.59,.34),swell*.64+fine*.16);
      vec3 image=mix(sky,texture2D(waterScene,clamp(uv,.001,.999)).rgb,valid);
      float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),.0,1.);
      float fresnel=.21+.71*pow(grazing,3.);
      outgoingLight=mix(outgoingLight*.76,image*vec3(.91,.98,1.),fresnel);
      outgoingLight+=vec3(1.34,.72,.21)*echo;
      // Narrow sunlit shoals and interrupted streaks of the golden
      // moon dial stay reflected even with planar reflections disabled.
      vec2 altar=pond-vec2(${votive.x.toFixed(2)},${votive.z.toFixed(2)});
      vec2 local=vec2(dot(altar,vec2(.929,-.371)),dot(altar,vec2(.371,.929)));
      float stripe=local.x+(swell-.5)*2.48+(chop-.5)*1.24;
      float path=exp(-.22*stripe*stripe)*smoothstep(-3.,3.,local.y)*(1.-smoothstep(8.,18.,local.y));
      float flicker=smoothstep(.54,.91,chop*.36+fine*.64);
      outgoingLight+=vec3(.78,.36,.061)*path*(.064+flicker*1.41)*(.77+.23*cos(t*.74));
      float shoal=smoothstep(.39,.82,r)*(1.-smoothstep(.98,1.11,r));
      float web=abs(swell-.54+(.5-chop)*.52)+.032;
      outgoingLight+=vec3(.11,.33,.31)*shoal*exp(-web*14.)*(.89-.59*grazing);
      float foam=smoothstep(.91,1.03,r+.068*(swell-.5))*smoothstep(.53,.84,chop*.54+fine*.46);
      outgoingLight+=vec3(.68,.94,.87)*(.57*foam+.57*breaking+.45*smoothstep(.84,.96,chop*.66+.34*fine));
      #include <opaque_fragment>`)
  }
  const cursor=[0,0]
  return {water,step(game){
    const {players,homecoming,time}=game
    pulse.value=homecoming?time-homecoming.start:-1
    for(const p of players){
      if(p.id>1||p.hp<=0||Math.abs(p.x+150)>27||Math.abs(p.z+112)>19)continue
      const i=p.id,last=wakes[i*4+cursor[i]]
      const d=Math.hypot(p.x-last.x,p.z-last.y),elapsed=clock.value-last.z
      if(elapsed<0){
        for(let j=0;j<4;j++)wakes[i*4+j].set(0,0,-100,0)
      }else if(d<.39||elapsed<.15)continue
      cursor[i]=(cursor[i]+1)%4
      const slot=i*4+cursor[i],walking=elapsed>0&&elapsed<.8&&d<=2
      const speed=walking?Math.min(1,d/(elapsed*6)):0
      const dx=walking?(p.x-last.x)/d:0,dz=walking?(p.z-last.y)/d:1
      tracks[slot].set(dx,dz,speed,0)
      const side=walking?(cursor[i]%2?.107:-.107):0
      wakes[slot].set(p.x+side*dz,p.z-side*dx,clock.value,walking?.42+.21*speed:.16)
    }
  }}
}
