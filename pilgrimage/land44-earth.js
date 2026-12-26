import * as T from '../l-BkoRo2O1y41P.js'
import { EDGE,N,heights,roads,arenas,solids,trees,ground,rng,ease } from './land44-ground.js'

import {meadow} from './land45-meadow.js'
import {shadowGLSL} from './land45-surfaces.js'

const noise=`
float hash(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.107,.1019));
  q+=dot(q,q.yzx+31.32);
  return fract((q.x+q.y)*q.z);
}
float grain(vec2 p){
  vec2 a=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(a),hash(a+vec2(1.,0.)),f.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),f.x),f.y);
}
float wash(vec2 p){return .58*grain(p)+.27*grain(2.73*p)+.15*grain(6.2*p);}
`

export function sky(root,clock,dusk,storm){
  const sky=new T.c(new T.ab(310,48,24),new T.j({
    side:1,depthWrite:false,uniforms:{clock,dusk,storm},
    vertexShader:`varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
      }`,
    fragmentShader:noise+`
    varying vec3 ray;
    uniform float clock,dusk,storm;
    void main(){
      vec3 d=normalize(ray);
      float h=max(.0,d.y);
      vec2 p=d.xz/(.125+h)*vec2(1.24,2.95)+clock*.009;
      float spiral=wash(p*1.6+clock*.004);
      float cloud=wash(p+spiral*.78);
      float fringe=wash(p*4.3+spiral*1.5);
      cloud=cloud*.81+fringe*.19;
      vec3 sun=normalize(vec3(-.526,.196,1.));
      vec3 flame=mix(vec3(1.,.58,.27),vec3(.8,.32,.54),dusk);
      vec3 top=mix(vec3(.033,.094,.187),vec3(.047,.018,.136),dusk);
      vec3 low=mix(vec3(.84,.59,.44),vec3(.39,.24,.42),dusk);
      float v=length(d-sun),e=exp(-4.*h);
      vec3 col=mix(top,low,e);
      col+=flame*smoothstep(.29,.54,cloud)*e*.42;
      col=mix(col,top*.4,smoothstep(.48,.75,cloud)*(.52+.21*storm));
      float gap=abs(v-.095);
      vec3 ring=(d-sun)/max(.0001,v);
      float tendrils=wash(ring.xy*vec2(8.,9.)+clock*.031);
      float flare=exp(-gap*(32.-tendrils*22.));
      col+=flame*(.83*exp(-v*4.)+(.3+1.16*tendrils)*flare);
      col+=flame*.57*exp(-abs(cloud-.49)*18.)*exp(-v*3.8);
      col+=flame*.78*exp(-gap*(237.-192.*tendrils));
      col+=flame*(3.4*exp(-abs(v-.093)*340.));
      vec3 umbra=mix(vec3(.013,.012,.023),vec3(.109,.034,.046),smoothstep(.039,.092,v)*(.48+tendrils));
      col=mix(col,umbra,1.-smoothstep(.089,.092,v));
      col=mix(col,mix(low,top,.42),smoothstep(.46,.76,cloud)*exp(-v*3.6)*.72);
      vec2 stars=d.xy/max(.42,abs(d.z));
      if(abs(d.x)>abs(d.z))stars=d.zy/max(.42,abs(d.x));
      if(h>.65)stars=d.xz/h;
      float star=hash(floor(stars*323.));
      col+=smoothstep(.095,.096,v)*(.09+.77*dusk)*pow(star,358.)*(.6+.27*cos(clock*2.2+star*976.))*smoothstep(.1,.46,h);
      col+=vec3(.22,.38,.68)*storm*pow(max(0.,cos(clock*.93)),144.);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
  }))
  sky.name='蚀日 • 云海'
  sky.frustumCulled=false
  sky.renderOrder=-200
  root.add(sky)
}

// Truncate any opaque foreground inside a narrow cone between the hero and
// camera. Shadow maps use the complete silhouette, including the clipped side.
export function nearClip(mat){
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying float eye;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      eye=-mvPosition.z;
    `)
    s.fragmentShader='varying float eye;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if(eye<2.04)discard;
    `)
  }
  return mat
}

export function sightline(mat,depth){
  const before=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>key+'-wildland'
  mat.onBeforeCompile=(s,r)=>{
    before.call(mat,s,r)
    s.uniforms.eyeDepth=depth
    s.fragmentShader='uniform float eyeDepth;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if(vViewPosition.z<eyeDepth &&
        dot(vViewPosition.xy,vViewPosition.xy)<pow(.85+vViewPosition.z*.21,2.))discard;
    `)
  }
  return mat
}

function terrain(root,ctx){
  const geo=new T.B(), verts=[],idx=[],colors=[],mask=[]
  const c=new T.C(),red=new T.C(0x7e4338),gold=new T.C(0x847148),sand=new T.C(0x516962)
  const stone=new T.C(0x575876),basalt=new T.C(0x3e425a),paving=new T.C(0x6e6e75)
  const ao=new Float32Array(N*N).fill(1)
  for(const {x,z,r} of solids){
    const size=r*1.5+2.8
    for(let a=Math.floor(x-size);a<=x+size;a++)for(let b=Math.floor(z-size);b<=z+size;b++){
      const k=(b+EDGE)*N+a+EDGE
      ao[k]=Math.min(ao[k],.48+.52*ease(r*.43,size,Math.hypot(a-x,b-z)))
    }
  }
  // Broad, stable shadows under each crown. The player shadow pass can
  // stay tightly cropped without rows of nearby trees popping in and out.
  for(const [x,z,s] of trees){
    for(let a=-4;a<=9;a++)for(let b=-10;b<=3;b++){
      const i=Math.round(x+a),j=Math.round(z+b)
      if(Math.abs(i)>EDGE||Math.abs(j)>EDGE)continue
      const d=Math.hypot(i-x-2.26*s,j-z+3.15*s)
      const mottled=.62+.11*Math.sin(i*3.7+j*4.5)
      ao[(j+EDGE)*N+i+EDGE]*=1-(1-mottled)*ease(5.2*s,s,d)
    }
  }
  for(let k=0;k<heights.length;k++){
    const i=k%N,j=Math.floor(k/N),x=i-EDGE,z=j-EDGE,h=heights[k]
    const w=Math.sin(x*.39+z*.18)+Math.cos(x*.23-z*.4)+.31*Math.cos(x*1.2+z)
    const path=1-ease(1.05,3.18,roads[k]+.25*w)
    const field=ease(-8,-37,x)*ease(31,-11,z),beach=ease(15,47,x)*ease(41,3,z)
    c.set(0x56634b).lerp(gold,ease(-16,-48,z)).lerp(red,field).lerp(sand,beach)
    c.lerp(stone,ease(32,69,z)).lerp(basalt,ease(8,17,h))
    let yard=0
    for(const [u,v,r] of arenas)yard=Math.max(yard,1-ease(r-2,r+3,Math.hypot(x-u,z-v)))
    c.lerp(paving,.6*yard*(1-beach))
    c.multiplyScalar(ao[k]*(.96+w*.097))
    colors.push(c.r,c.g,c.b)
    mask.push(path*(1-yard),yard,ao[k])
    verts.push(x,h,z)
    if(i&&j)idx.push(k-N-1,k-1,k-N,k-N,k-1,k)
  }
  geo.setAttribute('position',new T.o(verts,3))
  geo.setAttribute('color',new T.o(colors,3))
  geo.setAttribute('field',new T.o(mask,3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const mat=new T.M({vertexColors:true,roughness:.79})
  mat.onBeforeCompile=s=>{
    s.vertexShader='attribute vec3 field; varying vec3 land,trail;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      land=position; trail=field;
    `)
    s.uniforms.clock=ctx.clock
    s.uniforms.wildMineral=ctx.mineral
    s.uniforms.wildShade=ctx.shade.texture
    s.fragmentShader=shadowGLSL+'\nuniform sampler2D wildMineral; uniform float clock; varying vec3 land,trail;\n'+noise+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=land.xz;
      vec4 chips=texture2D(wildMineral,p*.66);
      vec4 grit=texture2D(wildMineral,p*1.97+vec2(.13,.017));
      vec4 beds=texture2D(wildMineral,p*.171);
      float fine=1.-smoothstep(17.,48.,length(vViewPosition));
      float m=wash(p*.81),dust=mix(grit.b,chips.b,.61);
      float road=smoothstep(.28,.71,trail.x+(m-.55)*.96+.62*(beds.b-.41));
      float old=wash(p*.44+1.);
      vec3 lane=mix(vec3(.064,.056,.048),vec3(.35,.28,.21),old)*trail.z;
      float ruin=smoothstep(.39,.62,trail.y)*smoothstep(.19,.24,land.y);
      vec2 tile=p*vec2(.86,1.63)+(chips.rg-.52)*.058+(beds.rg-.52)*.083;
      tile.x+=hash(vec2(floor(tile.y),.17))*.77;
      vec2 joints=fract(tile)-.5;
      vec2 joint=abs(joints);
      float bevel=max(joint.x,joint.y)+.022*smoothstep(.76,.95,joint.x+joint.y);
      float footprint=min(.22,fwidth(bevel));
      float gap=1.-smoothstep(.445,.498+footprint,bevel);
      float slab=hash(floor(tile));
      float pock=grain(p*15.)*.13;
      float paved=max(ruin,road)*smoothstep(.14,.34,old+.51*slab-.16);
      float weed=smoothstep(.55,.71,beds.b+.19*(m-.52));
      float sun=wildSun(p);
      float wet=smoothstep(.494,.613,old*.52+.45*m+.14*(chips.b-.41)+.051*(.56-beds.a));
      wet*=.35+.65*paved;
      wet*=smoothstep(.04,.26,land.y);
      float jointsAO=.21+gap*(.54+slab*.49);
      vec3 stones=mix(vec3(.085,.091,.098),vec3(.29,.25,.21),old);
      diffuseColor.rgb=mix(diffuseColor.rgb,lane,road);
      diffuseColor.rgb=mix(diffuseColor.rgb,stones*trail.z*jointsAO,paved);
      diffuseColor.rgb*=mix(1.,clamp(.98+3.8*(dust-.414),.32,1.68),fine);
      diffuseColor.rgb*=.24+.86*m+.49*beds.b+pock;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.051,.073,.036),weed*.66*(1.-gap*paved));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.37,.48,.61),wet);
      diffuseColor.rgb*=.53+.47*smoothstep(.0,.56,abs(land.y));
      vec2 slopeRelief=(chips.rg-.522)*1.52+(grit.rg-.522)*.42;
      vec2 edgeDir=joint.x>joint.y?vec2(sign(joints.x),0.):vec2(0.,sign(joints.y));
      float rim=smoothstep(.389,.466,bevel)*(1.-smoothstep(.466,.496,bevel));
      vec2 surfaceSlope=(slopeRelief*(1.-wet*.85)+edgeDir*paved*rim*.44)*fine;
      if(land.y<.58&&p.x>25.){
        vec2 tide=p*vec2(.88,6.);
        float ripple=grain(tide+vec2(clock*.56,0.));
        float pool=1.-smoothstep(.38,.64,old*.59+m*.22+ripple*.182);
        float sheen=pow(1.-abs(normalize(cameraPosition-land).y),3.);
        vec3 puddle=mix(vec3(.018,.086,.11),vec3(.25,.47,.57),sheen);
        puddle+=vec3(1.,.71,.43)*pow(ripple,7.)*sheen;
        float foam=grain(p*vec2(2.14,17.2)+ripple*.78);
        puddle+=vec3(.32,.44,.51)*smoothstep(.68,.83,foam)*pool*sheen;
        wet=max(wet,.97*pool);surfaceSlope*=.25;
        diffuseColor.rgb=mix(diffuseColor.rgb,puddle,pool*(1.-smoothstep(.2,.55,land.y)));
      }
      if(trail.y>.0&&land.y>1.){
        vec2 rel=p.y>59.?p-vec2(0.,84.):(p.y>9.?p-vec2(0.,36.):p-vec2(-58.,-22.));
        float r=length(rel);
        float angle=atan(rel.y,rel.x);
        float radius=p.y>59.?13.8:10.2;
        float band=abs(r-radius);
        float line=1.-smoothstep(.027,.07,min(band,abs(band-.41)));
        float tick=(1.-smoothstep(.41,.65,band))*step(.973,cos(48.*angle));
        float ink=max(line,tick)*smoothstep(.16,.54,m)*trail.y;
        vec3 bronze=p.y>59.?vec3(1.02,.49,.17):(p.y>9.?vec3(.32,.63,.97):vec3(.91,.411,.11));
        diffuseColor.rgb=mix(diffuseColor.rgb,bronze,.64*ink);
      }
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.84,.21,wet);
    `).replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal=normalize(normal+mat3(viewMatrix)*vec3(surfaceSlope.x,0.,surfaceSlope.y));
    `).replace('#include <opaque_fragment>',`
      vec3 worldN=normal*mat3(viewMatrix);
      vec3 viewRay=normalize(cameraPosition-land);
      vec3 bounced=reflect(-viewRay,worldN);
      float sky=pow(1.-max(0.,dot(worldN,viewRay)),3.);
      float sparkle=pow(max(.0,dot(bounced,normalize(vec3(-.49,.22,1.)))),29.);
      vec3 reflection=mix(vec3(.33,.44,.59),vec3(.97,.76,.52),sparkle);
      outgoingLight+=reflection*sky*(.023+wet*wet*1.41)*(.35+.65*gap);
      outgoingLight*=mix(vec3(.21,.32,.51),vec3(1.),sun);
      #include <opaque_fragment>
    `)
  }
  // Keep one shared vertex/normal buffer so chunks meet without lighting
  // seams. Each chunk has its own index list and conservative culling sphere.
  const width=(N-1)/3
  geo.computeBoundingSphere()
  for(let a=0;a<3;a++)for(let b=0;b<3;b++){
    const part=new T.B(),ids=[]
    for(const [name,attribute] of Object.entries(geo.attributes))part.setAttribute(name,attribute)
    for(let j=b*width;j<(b+1)*width;j++){
      const start=6*(j*(N-1)+a*width)
      ids.push(...idx.slice(start,start+6*width))
    }
    part.setIndex(ids)
    part.boundingSphere=geo.boundingSphere.clone()
    part.boundingSphere.center.set((a-1)*width,13,(b-1)*width)
    part.boundingSphere.radius=Math.hypot(width*.5,width*.5,18)
    const floor=new T.c(part,mat)
    floor.name='烬潮原 • 古道'
    floor.receiveShadow=true
    root.add(floor)
  }
}

function water(root,clock){
  const plane=new T.c(new T.n(222,136),new T.j({
    uniforms:{clock},
    vertexShader:`varying vec3 point;
      void main(){
        point=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:noise+`
      varying vec3 point;
      uniform float clock;
      void main(){
        vec2 p=point.xz;
        vec2 q=p*vec2(.92,5.2);
        float flow=wash(q+vec2(clock*.61,-clock*.78));
        float rip=grain(q*vec2(1.7,2.9)+clock*.8+flow);
        vec3 dir=normalize(point-cameraPosition);
        vec3 deep=vec3(.027,.18,.21);
        float surf=pow(1.-abs(dir.y),4.);
        vec3 col=mix(deep,vec3(.46,.655,.702),surf*.82+flow*.25);
        float sparkle=pow(max(0.,1.-abs(dir.x+.526)),4.)*smoothstep(.49,.76,flow+.21*rip);
        col+=vec3(1.,.56,.26)*sparkle*1.41*surf;
        col+=vec3(.51,.74,.73)*(smoothstep(.68,.8,flow)*smoothstep(.56,.75,rip));
        gl_FragColor=vec4(mix(col,vec3(.56,.53,.62),smoothstep(30.,164.,distance(point,cameraPosition))),1.);
        #include <colorspace_fragment>
      }`
  }))
  plane.name='折潮河'
  plane.rotation.x=-Math.PI/2
  plane.position.set(0,.034,-38)
  root.add(plane)
}

export function earth(root,ctx){
  terrain(root,ctx)
  water(root,ctx.clock)
  meadow(root,ctx)
}

// A single stationary cloud of seeds is wrapped around the player in shader
// space. It drifts across region borders without reshuffling on each footstep.
export function weather(root,clock,steps){
  const rand=rng(82978),pts=[],base={value:new T.V()}
  for(let j=0;j<480;j++)pts.push(rand(),rand(),rand())
  const geo=new T.B()
  geo.setAttribute('position',new T.o(pts,3))
  const mat=new T.j({
    transparent:true,depthWrite:false,uniforms:{clock,base},
    vertexShader:`
      uniform float clock;
      uniform vec3 base;
      varying vec4 tint;
      varying vec2 shape;
      void main(){
        float leaf=smoothstep(9.,45.,-base.x)*(1.-smoothstep(13.,32.,base.z));
        float rain=smoothstep(21.,52.,base.x)*(1.-smoothstep(11.,34.,base.z));
        float snow=smoothstep(16.,43.,base.z);
        float t=clock*(.91+.22*position.y);
        vec3 speed=vec3(1.31+.4*leaf, mix(-.63,-10.,rain),.61);
        vec3 size=vec3(42.,13.,42.);
        vec3 p=mod(position*size+t*speed-base+size*.5,size)-size*.5;
        p+=vec3(sin(3.*t+position.x*156.),.7*sin(t*1.4+position.z*98.),cos(2.*t+position.y))*(1.-rain);
        vec4 mv=viewMatrix*vec4(base+vec3(0.,4.,0.)+p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((24.+leaf*42.+rain*77.)/max(1.,-mv.z),1.,17.);
        vec3 warm=mix(vec3(1.,.83,.49),vec3(1.,.31,.13),leaf);
        vec3 cool=mix(vec3(.76,.73,1.),vec3(.66,.91,1.),rain);
        float alpha=smoothstep(1.6,5.,-mv.z)*(1.-smoothstep(12.,22.,length(p)));
        tint=vec4(mix(warm,cool,max(rain,snow)),(.39+.48*leaf+.18*snow)*alpha);
        shape=vec2(mix(t*2.+position.z*16.,.19,rain),mix(1.6,9.,rain));
      }`,
    fragmentShader:`
      varying vec4 tint;
      varying vec2 shape;
      void main(){
        float c=cos(shape.x),s=sin(shape.x);
        vec2 p=mat2(c,-s,s,c)*(gl_PointCoord-.5);
        float d=abs(p.x)*shape.y+abs(p.y);
        gl_FragColor=vec4(tint.rgb,tint.a*(1.-smoothstep(.14,.51,d)));
      }`
  })
  const motes=new T.P(geo,mat)
  motes.frustumCulled=false
  motes.name='流火 • 枫雨 • 霜尘'
  root.add(motes)
  steps.push((t,dt,x,y,z)=>base.value.set(x,y,z))
}
