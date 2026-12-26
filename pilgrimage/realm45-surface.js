// A common seamless relief field for masonry, rock strata and the three arenas.
// R = height, GB = signed surface slopes, A = small chips. Filter as data.
import * as T from '../l-BkoRo2O1y41P.js'

let grain
function relief(){
  if(grain)return grain
  const n=256, h=new Float32Array(n*n), data=new Uint8Array(n*n*4)
  let seed=8109
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let size=4;size<=n;size*=2){
    const cell=Float32Array.from({length:size*size},rnd)
    const gain=.325*Math.pow(4/size,.52)
    for(let y=0;y<n;y++){
      const sy=y*size/n, y0=Math.floor(sy), y1=(y0+1)%size, f=sy-y0, v=f*f*(3-2*f)
      for(let x=0;x<n;x++){
        const sx=x*size/n, x0=Math.floor(sx), x1=(x0+1)%size, g=sx-x0, u=g*g*(3-2*g)
        const a=cell[y0*size+x0]*(1-u)+cell[y0*size+x1]*u
        const b=cell[y1*size+x0]*(1-u)+cell[y1*size+x1]*u
        h[y*n+x]+=gain*(a*(1-v)+b*v)
      }
    }
  }
  const at=(x,y)=>h[(x&255)+(y&255)*n]
  const byte=v=>Math.min(255,Math.max(0,v*255))
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x
    data[4*i]=byte(h[i])
    data[4*i+1]=byte(.5+6*(at(x+1,y)-at(x-1,y)))
    data[4*i+2]=byte(.5+6*(at(x,y+1)-at(x,y-1)))
    data[4*i+3]=byte(rnd())
  }
  grain=new T.r(data,n,n)
  grain.wrapS=grain.wrapT=T.K
  grain.magFilter=T.L
  grain.minFilter=T.s // LinearMipmapLinearFilter
  grain.generateMipmaps=true
  grain.needsUpdate=true
  return grain
}

function worldCoordinates(shader,instanced){
  shader.uniforms.relief45={value:relief()}
  shader.vertexShader='varying vec3 wp45;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    wp45=(modelMatrix*${instanced?'instanceMatrix*':''}vec4(position,1.)).xyz;
  `)
  shader.fragmentShader='varying vec3 wp45;uniform sampler2D relief45;\n'+shader.fragmentShader
}

// Surface weathering in metres, not instance UVs, keeps veins continuous
// across broken colonnades and prevents stretching on long beams.
export function masonry(id){
  const m=new T.M({roughness:.79,metalness:.065})
  m.customProgramCacheKey=()=>'watch-masonry-'+id
  m.onBeforeCompile=s=>{
    worldCoordinates(s,true)
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 st45=wp45.xy+vec2(.68,.27)*wp45.z;
      vec4 fissure45=texture2D(relief45,st45*vec2(.26,.134));
      vec4 patina45=texture2D(relief45,st45*.061);
      float grain45=smoothstep(.18,.63,fissure45.r);
      float edge45=.45+smoothstep(.14,1.6,wp45.y+fissure45.r*.48)*.55;
      diffuseColor.rgb*=edge45*(.3+.83*grain45+.53*patina45.r);
      diffuseColor.rgb+=vec3(.16,.114,.085)*smoothstep(.54,.71,patina45.r+.16*fissure45.b)*grain45*edge45;
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal=normalize(normal+mat3(viewMatrix)*vec3(fissure45.g-.5,fissure45.b-.5,0.)*.51);
    `)
  }
  return m
}

export function crags(id,band){
  const m=new T.g({vertexColors:true,side:2})
  m.customProgramCacheKey=()=>'watch-crags-'+id+'-'+band
  m.onBeforeCompile=s=>{
    worldCoordinates(s,false)
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 q45=vec2(wp45.x*.63+wp45.z*.73,wp45.y);
      vec4 rock45=texture2D(relief45,q45*vec2(.029,.022));
      vec4 seam45=texture2D(relief45,q45*vec2(.186,.063)+rock45.r*.21);
      float vein45=seam45.r*.4+rock45.r*.6;
      vec3 face45=normalize(cross(dFdx(wp45),dFdy(wp45)));
      float lit45=dot(face45,normalize(vec3(.84,.49,.21)))*.5+.5;
      float snow45=smoothstep(.53,.69,vein45+.31*face45.y+.18*(wp45.y/${(24+band*11).toFixed(1)}));
      diffuseColor.rgb*=(.22+vein45*1.41)*(.5+lit45*.94);
      #if ${id} == 0
        vec3 ice45=mix(vec3(.18,.24,.35),vec3(1.05,.98,.87),lit45*lit45);
        diffuseColor.rgb=mix(diffuseColor.rgb,ice45*(.52+vein45),snow45);
      #endif
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${['.48,.54,.68','.31,.047,.084','.071,.11,.26'][id]}),
        .69*(1.-smoothstep(0.,12.,wp45.y)));
    `)
  }
  return m
}

// Four horizontal 90° views baked at the centre of each court, horizon to
// zenith. Reproject the reflected sightline onto the ring of architecture
// (radius ~35 m) before sampling. No extra world pass per frame.
function probe(id,ready){
  if(typeof document.createElementNS!=='function')return new T.r(new Uint8Array(4),1,1)
  const url=new URL('./realm45-'+id+'.webp',import.meta.url)
  const tex=new T.T().load(url.href,()=>{ready.value=1})
  tex.colorSpace=T.S
  return tex
}

export function lacquer(mat,id,clock){
  const ready={value:0}, atlas=probe(id,ready), previous=mat.onBeforeCompile
  mat.onBeforeCompile=(s,renderer)=>{
    previous(s,renderer)
    worldCoordinates(s,false)
    s.uniforms.court45={value:atlas}
    s.uniforms.ready45=ready
    s.uniforms.clock45=clock
    s.fragmentShader='uniform sampler2D court45;uniform float ready45,clock45;\n'+s.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        vec2 slab45=wp45.xz;
        vec4 chip45=texture2D(relief45,slab45*.24);
        vec4 swell45=texture2D(relief45,slab45*.072);
        vec4 lobe45=texture2D(relief45,slab45*.67);
        float pooled45=smoothstep(.305,.56,swell45.r+chip45.r*.18);
        float reliefAmt45=chip45.r*.82+swell45.r*.4;
        diffuseColor.rgb*=.47+.91*reliefAmt45+.23*(lobe45.a-.5);
        roughnessFactor=clamp(roughnessFactor-.13*pooled45+.23*(chip45.r-.5),.3,.91);
        vec2 slope45=(chip45.gb-.5)*.058+(lobe45.gb-.5)*.036+(swell45.gb-.5)*.15;
        #if ${id} == 2
          vec4 water45=texture2D(relief45,slab45*vec2(.073,.241)+clock45*vec2(-.023,.017));
          slope45+=vec2(water45.g-.5,water45.r-.43)*vec2(.047,.16);
        #endif
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=normalize(normal+mat3(viewMatrix)*vec3(slope45.x,0.,slope45.y)*1.9);
      `).replace('#include <opaque_fragment>',`
        vec3 sight45=normalize(wp45-cameraPosition);
        vec3 mirror45=reflect(sight45,normalize(vec3(slope45.x*.41,1.,slope45.y*.65)));
        float b45=dot(slab45,mirror45.xz);
        float r45=max(.001,dot(mirror45.xz,mirror45.xz));
        float d45=(sqrt(b45*b45+r45*(1225.-dot(slab45,slab45)))-b45)/r45;
        vec3 point45=(wp45+d45*mirror45)/35.;
        float width45=max(abs(point45.x),abs(point45.z));
        point45/=width45;
        float y45=point45.y;
        bool x45=abs(point45.x)>abs(point45.z);
        float face45=x45?(point45.x>0.?1.:3.):(point45.z>0.?0.:2.);
        float u45=x45?point45.z*sign(point45.x):-point45.x*sign(point45.z);
        vec2 uv45=vec2(.25*(face45+.5+u45*.487),clamp(y45,.014,.978));
        vec3 reflection45=textureLod(court45,uv45,2.05+1.94*(1.-pooled45)).rgb;
        float grazing45=pow(max(0.,1.+sight45.y),2.);
        float mask45=(1.-smoothstep(.63,1.,y45))*smoothstep(.0,.056,y45);
        float weight45=ready45*(.06+.86*grazing45)*mask45*(.23+.77*pooled45);
        vec3 sheen45=reflection45*vec3(${['1.22,1.3,1.35','1.63,1.31,1.12','.87,1.05,1.32'][id]});
        outgoingLight=mix(outgoingLight,sheen45+outgoingLight*.32,weight45*${[.76,.69,.68][id]});
        #include <opaque_fragment>
      `)
  }
  mat.customProgramCacheKey=()=>'wet-court-'+id
  mat.addEventListener('dispose',()=>atlas.dispose())
}

// Two low ribbons of moving haze outside the combat radius. Their feet sit
// below the quay so the waterline stays soft, even from an elevated camera.
export function vapour(root,id,clock){
  const color=[0xe3e8f0,0xf19281,0x68b3ec][id]
  for(const layer of [0,1]){
    const radius=layer?52:28, height=layer?12:5.7
    const mat=new T.j({
      uniforms:{t45:clock,field45:{value:relief()},tint45:{value:new T.C(color)},layer45:{value:layer}},
      transparent:true,depthWrite:false,side:1,
      vertexShader:`varying vec2 p;
        void main(){
          p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`uniform sampler2D field45;
        uniform vec3 tint45;
        uniform float layer45,t45;
        varying vec2 p;
        void main(){
          float a=layer45*1.21+t45*.014;
          float v=texture2D(field45,vec2(p.x*12.+a,p.y*.39+a*.08)).r;
          float n=texture2D(field45,vec2(p.x*34.+a*1.5,p.y*.95+v*.39)).r;
          float opacity=smoothstep(.23,.72,v*.68+n*.44);
          opacity*=1.-smoothstep(.21,.93,p.y);
          gl_FragColor=vec4(tint45,opacity*(.46+.27*layer45));
          #include <colorspace_fragment>
        }`
    })
    const ribbon=new T.c(new T.k(radius,radius,height,96,1,true),mat)
    ribbon.position.y=height*.34
    root.add(ribbon)
  }
}
