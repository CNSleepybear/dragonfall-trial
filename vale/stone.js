import {projectWind} from './wind.js'
import {noise} from './ford.js'

// Local colour bleeding from lit braziers and the shallow ford. Same
// attenuation for mineral, paving and dirt at their shared seam.
export function bounce(s,dusk,ground=false){
  s.uniforms.valeLights=dusk.lit
  s.uniforms.valeFire=dusk.fire
  s.uniforms.valeClock=dusk.clock
  s.fragmentShader='uniform vec4 valeLights;uniform vec3 valeFire[2];uniform float valeClock;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 place=cameraPosition-vec3(vec4(vViewPosition,0.)*viewMatrix);
    vec3 axis=vec3(vec4(normal,0.)*viewMatrix);
    float heat=0.;
    ${lamps.map(([,x,z],j)=>`{
      vec3 toLamp=vec3(${x.toFixed(2)},${(elevation(x,z)+1.51).toFixed(2)},${z.toFixed(2)})-place;
      heat+=valeLights[${j}]*max(.12,dot(normalize(toLamp),axis))*max(0.,1.-length(toLamp)*.17)/(1.+dot(toLamp,toLamp)*.26);
    }`).join('')}
    vec3 eyeRay=normalize(cameraPosition-place);
    float sparks=0.;
    for(int j=0;j<2;j++){
      vec3 toFire=valeFire[j]+vec3(.0,.34,.0)-place;
      float range=length(toFire);
      vec3 ray=toFire/max(.001,range);
      float energy=(1.-smoothstep(3.7,7.,range))*(1.+.067*sin(valeClock*7.+place.z))/(1.+range*range);
      float incidence=max(0.,dot(axis,ray));
      heat+=energy*(3.21*incidence+.47);
      sparks+=energy*pow(max(.0,dot(axis,normalize(eyeRay+ray))),42.)*incidence;
    }
    vec3 reflectedRay=reflect(-eyeRay,axis);
    float shine=.72*pow(max(0.,dot(reflectedRay,normalize(vec3(-.16,.22,-1.)))),17.);
    float sheen=(.034+pow(1.-max(.0,dot(axis,eyeRay)),4.))*(1.-smoothstep(.22,.64,roughnessFactor));
    outgoingLight+=sheen*(vec3(.095,.174,.24)+vec3(.93,.78,.56)*shine)*max(.0,axis.y);
    outgoingLight+=vec3(1.,.38,.064)*sparks*3.8;
    float cool=(1.-smoothstep(.95,1.38,bank(place.xz)))*(1.-smoothstep(1.,5.,abs(place.y-6.)));
    // Light reflected off the two bronze plinths below the guardians.
    vec3 alcove=vec3(abs(place.x+121.)-7.15,place.y-9.,place.z+65.65);
    float facing=max(.0,dot(axis,normalize(-alcove*vec3(sign(place.x+121.),1.,1.))));
    float lantern=(.34+facing*3.5)*max(0.,1.-length(alcove)/12.)/(1.+dot(alcove,alcove)*.35);
    heat+=lantern*(.87+.034*sin(valeClock*3.91));
    // A pale grazing source across the relief above the votives.
    float sanctuary=1.-smoothstep(2.8,5.8,length(alcove-vec3(.0,6.,-2.4)));
    vec3 key=normalize(vec3(-sign(place.x+121.),.55,.42));
    outgoingLight+=sanctuary*diffuseColor.rgb*vec3(.38,.52,.63)*max(0.,dot(axis,key));
    outgoingLight+=diffuseColor.rgb*(heat*vec3(2.5,1.04,.26)+cool*vec3(.03,.19,.21));
    #include <opaque_fragment>`)
  if(ground)projectWind(s,dusk.wind)
}

// Orient the scan in world space so tall vaults, short blocks and the
// footway retain the same grain size. Rain gathers on upward faces.
export function weather(mat,dusk,wood=false,ground=false){
  mat.customProgramCacheKey=()=>wood?'vale-oak':ground?'vale-floor':'vale-stone'
  mat.onBeforeCompile=s=>{
    const scan=!!dusk.valleyStone?.value
    if(scan)s.uniforms.mineral=dusk.valleyStone
    s.fragmentShader=noise+(scan?'uniform sampler2D mineral;\n':'')+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 loc=cameraPosition-vec3(vec4(vViewPosition,0.)*viewMatrix);
        vec3 face=abs(vec3(vec4(vNormal,0.)*viewMatrix));
        vec2 uvRock=face.y>max(face.x,face.z)?loc.xz:vec2(face.z>face.x?loc.x:loc.z,loc.y);
        float distanceMask=1.-smoothstep(17.,58.,length(vViewPosition));
        vec2 flake=vec2(0.);
        float damp=0.;
        ${wood?`
          float knot=grain(uvRock*vec2(3.1,.7));
          float fiber=grain(vec2(uvRock.x*73.+knot*1.9,uvRock.y*1.72));
          float seam=grain(vec2(uvRock.x*113.+fiber,uvRock.y*4.3));
          float stain=grain(uvRock*vec2(1.27,2.41));
          float scuff=grain(uvRock*vec2(7.1,12.27));
          diffuseColor.rgb*=.11+.47*fiber+.34*knot+.28*seam+.48*stain+.21*scuff;
          damp=smoothstep(.12,.87,stain*.74+scuff*.26)*face.y;
          flake=vec2((fiber-.5)*.28,(knot-.5)*.093);
          ${scan?`
            vec4 scratches=texture2D(mineral,uvRock*.96);
            diffuseColor.rgb*=clamp(1.+(scratches.b-.414)*1.73,.53,1.4);
            flake+=(scratches.rg-.52)*.71;
          `:''}
        `:`
          float grit=grain(uvRock*1.37)+.44*grain(uvRock*6.9);
          diffuseColor.rgb*=.54+.59*grit;
          float runnel=grain(uvRock*.95)*.56+grain(uvRock*3.14)*.31+grain(uvRock*17.)*.13;
          damp=max(smoothstep(.34,.67,runnel),1.-smoothstep(1.01,1.26,bank(loc.xz)))*face.y;
          float rot=smoothstep(.55,.83,runnel)*smoothstep(.88,1.26,grit);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.49,.85,.54),rot*.89);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.48,.63,.72),damp);
          ${scan?`
            vec4 fleck=mix(texture2D(mineral,uvRock*.52),texture2D(mineral,uvRock*2.84),.27);
            diffuseColor.rgb*=1.+distanceMask*clamp((fleck.b-.414)*2.8,-.59,.54);
            flake=(fleck.rg-.522)*(1.46-.79*damp);
            damp=clamp(damp*.79+(.53-fleck.a)*3.5,.0,1.);
            diffuseColor.rgb*=1.+distanceMask*clamp((fleck.b-.41)*1.85,-.37,.38);
          `:''}
        `}
        ${scan?`
          for(int j=0;j<4;j++){
            vec2 q=loc.xz-soles[j].xz;
            float amt=soles[j].w*(1.-smoothstep(.075,.19,abs(loc.y-soles[j].y)));
            diffuseColor.rgb*=1.-.62*amt*exp(-84.*dot(q,q));
          }`:''}
      `)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.82,.246,damp);')
      .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
        vec3 offset=face.y>max(face.x,face.z)?vec3(flake.x,0.,flake.y):
          (face.x>face.z?vec3(0.,flake.y,flake.x):vec3(flake,0.));
        normal=normalize(normal+mat3(viewMatrix)*offset*distanceMask);
      `)
    if(wood)s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      if(abs(loc.z+53.5)<4.2&&loc.x< -6.&&loc.x> -101.){
        vec3 n=vec3(vec4(normal,0.)*viewMatrix);
        vec3 V=normalize(vViewPosition);
        vec3 ray=reflect(-V,n);
        float dx=mod(loc.x+13.5,12.)-6.;
        float shade=smoothstep(.0,.63,2.8-abs(loc.z+53.5));
        outgoingLight*=.51+.49*shade;
        float glow=0.;
        for(int j=0;j<2;j++){
          vec3 d=vec3(-dx,2.65,2.98*(float(j)*2.-1.)-loc.z-53.5);
          float dist=dot(d,d);
          float spec=pow(max(.0,dot(ray,normalize(d))),34.);
          float k=max(.0,dot(n,normalize(d)));
          glow+=k*max(0.,1.-dist/46.)*(1.3+spec*8.)/(1.+dist);
        }
        outgoingLight+=vec3(1.,.43,.115)*glow*(.24+diffuseColor.rgb*1.76);
        outgoingLight+=vec3(.064,.089,.112)*damp*pow(1.-max(0.,dot(V,n)),2.);
      }
      #include <opaque_fragment>`)
    else bounce(s,dusk,ground)
    if(scan){
      s.uniforms.soles={value:dusk.soles}
      s.fragmentShader='uniform vec4 soles[4];\n'+s.fragmentShader
    }
  }
  return mat
}

import {M as Standard,c as Mesh,B as Geometry,o as Float,C as Color} from '../l-BkoRo2O1y41P.js'
import {rng,routes,elevation,lake,lamps} from './land.js'

// Lay each slab in trail coordinates. Sample its chipped rim against the
// actual hill so an uphill row never hangs above the ground.
export function path(scene,dusk){
  const rand=rng(750),xyz=[],rgb=[],indices=[]
  const c=new Color(),ochre=new Color(0x8c8376)
  for(const road of routes)for(let j=1;j<road.length;j++){
    const [x,z]=road[j-1],[a,b]=road[j],length=Math.hypot(a-x,b-z)
    const dx=(a-x)/length,dz=(b-z)/length
    let row=0
    for(let r=.1;r<length-.2;row++){
      const step=Math.min(length-r,.51+rand()*.42)
      const center=r+step*.5
      r+=step+.019
      const px=x+center*dx,pz=z+center*dz
      if(px>-101||lake(px,pz)<1.045||Math.hypot(px+157,pz+169)<8.9)continue
      const wear=.105+.14*Math.cos(px*.47+pz*.62)+.14*Math.sin(pz*.24-px*.63)
      const cols=row%2?4:3
      const joints=Array.from({length:cols+1},(_,k)=>(k/cols-.5)*3.32+(rand()-.5)*.38)
      for(let col=0;col<cols;col++){
        const margin=col===0||col===cols-1
        if(rand()<wear+(margin?.12:0))continue
        const halfWidth=(joints[col+1]-joints[col])*.5-.014,halfLength=step*.5
        const off=(joints[col+1]+joints[col])*.5
        const y=.021+rand()*.022+(margin?-.01:0)
        const base=xyz.length/3
        c.set(0x55585a).lerp(ochre,rand()*.78).multiplyScalar(.71+rand()*.48)
        const corners=[]
        for(const [u,v] of [[-1,-.68],[-.78,-1],[.67,-1],[1,-.73],[1,.7],[.68,1],[-.76,1],[-1,.72]]){
          const cut=1-rand()**4*(margin?.29:.087)
          corners.push([halfWidth*u*cut,halfLength*v*cut])
        }
        for(const s of [1,.973,.89]){
          const bright=s===1?.15:s>.9?.49:1
          for(const [u,v] of corners){
            const tx=px+dz*(off+u*s)+dx*v*s,tz=pz-dx*(off+u*s)+dz*v*s
            xyz.push(tx,elevation(tx,tz)+(s===1?-.12:s>.9?y-.019:y),tz)
            rgb.push(c.r*bright,c.g*bright,c.b*bright)
          }
        }
        for(let k=0;k<16;k++){
          const i=base+k,n=i+(k%8===7?-7:1)
          indices.push(i,i+8,n,n,i+8,n+8)
        }
        for(let k=1;k<7;k++)indices.push(base+16,base+17+k,base+16+k)
      }
    }
  }
  const geo=new Geometry()
  geo.setAttribute('position',new Float(xyz,3))
  geo.setAttribute('color',new Float(rgb,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mesh=new Mesh(geo,weather(new Standard({vertexColors:true,roughness:.8}),dusk,false,true))
  mesh.receiveShadow=true
  mesh.name='风鸣原 · 残驿道'
  scene.add(mesh)
}
