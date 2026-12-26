import * as T from '../l-BkoRo2O1y41P.js'
import { EDGE,N,heights,roads,arenas,solids,trees,ground,roadside,rng,ease,stream } from './land44-ground.js'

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
      float cloud=wash(p+wash(p*1.6)*.7);
      vec3 sun=normalize(vec3(-.526,.196,1.));
      vec3 flame=mix(vec3(1.,.58,.27),vec3(.8,.32,.54),dusk);
      vec3 top=mix(vec3(.06,.19,.37),vec3(.047,.018,.136),dusk);
      vec3 low=mix(vec3(.98,.67,.49),vec3(.58,.39,.61),dusk);
      float v=length(d-sun),e=exp(-4.*h);
      vec3 col=mix(top,low,e);
      col+=flame*smoothstep(.29,.54,cloud)*e*.42;
      col=mix(col,top*.4,smoothstep(.48,.75,cloud)*(.52+.21*storm));
      col+=flame*(.83*exp(-v*4.)+1.8*exp(-abs(v-.095)*47.));
      col+=flame*(3.4*exp(-abs(v-.093)*340.));
      col=mix(col,mix(top*.6,vec3(.18,.052,.067),.74),1.-smoothstep(.089,.092,v));
      vec2 stars=d.xy/max(.42,abs(d.z));
      if(abs(d.x)>abs(d.z))stars=d.zy/max(.42,abs(d.x));
      if(h>.65)stars=d.xz/h;
      float star=hash(floor(stars*323.));
      col+=smoothstep(.095,.096,v)*pow(star,211.)*(.6+.27*cos(clock*2.2+star*976.))*smoothstep(.1,.46,h);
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

function terrain(root,clock){
  const geo=new T.B(), verts=[],idx=[],colors=[],mask=[]
  const c=new T.C(),red=new T.C(0x954339),gold=new T.C(0xb49c59),sand=new T.C(0x689186)
  const stone=new T.C(0x575876),basalt=new T.C(0x3e425a),paving=new T.C(0x7f7773)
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
    c.set(0x728861).lerp(gold,ease(-16,-48,z)).lerp(red,field).lerp(sand,beach)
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
  const mat=new T.z({vertexColors:true})
  mat.onBeforeCompile=s=>{
    s.vertexShader='attribute vec3 field; varying vec3 land,trail;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      land=position; trail=field;
    `)
    s.uniforms.clock=clock
    s.fragmentShader='uniform float clock; varying vec3 land,trail;\n'+noise+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=land.xz;
      float m=wash(p*1.8),dust=grain(p*26.);
      float road=smoothstep(.31,.76,trail.x+(m-.55)*.96);
      float old=wash(p*.59+1.);
      vec3 lane=mix(vec3(.21,.145,.114),vec3(.565,.448,.31),old)*trail.z;
      float ruin=smoothstep(.39,.62,trail.y)*smoothstep(.19,.24,land.y);
      vec2 tile=p*vec2(.76,1.34)+.021*m;
      tile.x+=mod(floor(tile.y),2.)*.5;
      vec2 joint=abs(fract(tile)-.5);
      float grout=max(joint.x,joint.y);
      float gap=1.-smoothstep(.434,.499+min(.24,fwidth(grout)),grout);
      float slab=hash(floor(tile));
      float paved=max(ruin,road)*smoothstep(.21,.38,old+.51*slab-.16);
      diffuseColor.rgb=mix(diffuseColor.rgb,lane,road);
      diffuseColor.rgb*=mix(1.,.43+gap*(.53+slab*.47),paved);
      diffuseColor.rgb*=.49+.78*m+.27*dust;
      float lichen=smoothstep(.57,.78,m)*smoothstep(.53,.72,old);
      diffuseColor.rgb+=vec3(.064,.053,.018)*lichen;
      diffuseColor.rgb*=.74+.26*smoothstep(.0,.56,abs(land.y));
      if(land.y<.58&&p.x>25.){
        vec2 tide=p*vec2(.88,6.);
        float ripple=grain(tide+vec2(clock*.56,0.));
        float pool=1.-smoothstep(.33,.62,old*.69+m*.22+ripple*.079);
        float sheen=pow(1.-abs(normalize(cameraPosition-land).y),3.);
        vec3 puddle=mix(vec3(.032,.165,.179),vec3(.36,.64,.74),sheen);
        puddle+=vec3(1.,.71,.43)*pow(ripple,9.)*sheen;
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

// Low clumps of stylized blades, grouped by quadrant. Every tip reads the
// same world-space wind as the trees so gusts cross paths continuously.
function meadow(root,clock){
  const rand=rng(64439)
  const mat=new T.g({vertexColors:true,side:T.D})
  mat.onBeforeCompile=s=>{
    s.uniforms.weatherTime=clock
    s.vertexShader='attribute float bend;uniform float weatherTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float wave=sin(.52*position.x+.63*position.z-weatherTime*2.4);
      transformed.x+=bend*(.21+.28*wave+.072*cos(position.x*3.+weatherTime*4.));
    `)
  }
  const c=new T.C()
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    const pts=[],rgb=[],bends=[]
    for(let n=0;n<850;n++){
      const x=(i-2+rand())*51,z=(j-2+rand())*52
      const h=ground(x,z),d=roadside(x,z)
      if(h<.015||d<1.85||z>64||arenas.some(([cx,cz,r])=>(cx-x)**2+(cz-z)**2<r*r))continue
      const bank=Math.abs(z-stream(x))<7,red=x<-21&&z<22,wet=x>25&&z<34
      const grass=bank?0x8fb79d:red?0xb24222:wet?0x6c9b82:z>29?0x9c91c5:z<-32?0xd3a147:0x91a050
      const color=rand()<.15?(wet?0xe0f5ec:red?0xf99528:0xffdf88):grass
      const tall=(.25+.43*rand())*(bank?1.58:1)*ease(1.68,3.5,d)
      const blades=n%3===0?11:6
      for(let b=0;b<blades;b++){
        const X=x+1.48*rand()-.74,Z=z+.94*rand()-.47,Y=ground(X,Z)-.038
        const w=.04+.067*rand(),h=tall*(.6+.69*rand()),a=rand()*3.14
        const dx=Math.cos(a)*w,dz=Math.sin(a)*w
        pts.push(X-dx,Y,Z-dz,X+dx,Y,Z+dz,X+(rand()-.5)*h,Y+h,Z+(rand()-.5)*h)
        c.set(color).multiplyScalar(.6+.48*rand())
        rgb.push(c.r*.26,c.g*.29,c.b*.39,c.r*.27,c.g*.3,c.b*.4,c.r*1.3,c.g*1.15,c.b)
        bends.push(0,0,h)
      }
    }
    const geo=new T.B()
    geo.setAttribute('position',new T.o(pts,3))
    geo.setAttribute('color',new T.o(rgb,3))
    geo.setAttribute('bend',new T.o(bends,1))
    const m=new T.c(geo,mat)
    m.name='浮芒'
    root.add(m)
  }
}
export function earth(root,clock){
  terrain(root,clock)
  water(root,clock)
  meadow(root,clock)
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
