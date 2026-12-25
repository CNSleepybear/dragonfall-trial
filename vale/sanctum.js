import {B as Geometry,o as Float,c as Mesh,j as Shader,D as Both,A as Add} from '../l-BkoRo2O1y41P.js'
import {gates,rng,elevation,sites,trailDistance} from './land.js'

const {sin,cos,PI}=Math
const brass=0xbb8641,iron=0x4e463f,limestone=0xc3c6be
export const fires=[]
for(const [x,z,r] of gates){
  for(const side of [-1,1]){
    const a=x+side*(r-.7)
    fires.push([a,elevation(a,z+1.62)+1.52,z+1.62,.78])
  }
}
for(const {x,z,id} of sites){
  if(id==='kite')continue
  for(const side of [-1,1]){
    const a=x+side*(id==='spire'?7:4.52)
    fires.push([a,elevation(a,z-3)+1.52,z-3,1.03])
  }
}

// Actual depth in the walls, a broken return on each side, stepped
// buttresses behind the jambs and miniature shrines under the statues.
export function abbey(place){
  const rand=rng(664832)
  const block=(...args)=>place('ashlar',...args)
  for(const [x,z,r] of gates){
    const spring=elevation(x,z)+r*1.4
    const entry=x===-121,pass=x===-157
    const top=spring+2*r*.64
    for(const s of [-1,1]){
      const a=x+s*r,b=x+s*(r+3.4),y=elevation(a,z)
      const crest=spring+1.65+(s<0?1.6:0)
      block(a,(y+crest-1)*.5,z,1.83,crest-y+1,2.24,0x767068)
      for(const side of [-1,1]){
        for(const off of [-.64,.64]){
          place('Shaft',a+off,y-.68,z+side,.26,(spring-y+.69)/8.24,.26,0xb2b6ad)
          place('Capital',a+off,spring,z+side,.26,.41,.26,brass)
        }
        place('Coursed wall',a,y-.4,z+side*1.13,.31,(spring-y+.41)/3,.59,limestone)
        place('Reliquary niche',a,y+.21,z+side*1.28,.63,.81,.72,limestone,side>0?0:PI)
        place('Lancet',a,spring+.16,z+side*1.13,.63,(crest-spring)/6.25,.54,limestone)
      }
      for(const v of [y+.05,spring-.42,spring,crest]){
        block(a,v,z,2.22,.22,2.69,0x83837e)
        block(a,v+.12,z,2.08,.048,2.6,brass)
      }
      place('Crocket',a,crest,z,.65,.75,.65,limestone)
      place('Shaft',a,spring+.03,z,.52,(crest-spring)/8.21,.52,limestone)
      const rim=elevation(b,z)+2.22
      const scale=entry?1:pass?1.31:.74
      block(b,rim-2.14,z,4.94*scale,3.61,3.37*scale,0x635f5a)
      place('Coursed wall',b,rim-3.33,z+1.73*scale,.825*scale,1.1,.93,limestone)
      place('Choir screen',b,rim-2.11,z+1.82*scale,.82*scale,.93,1,limestone)
      block(b,rim-.13,z,5.34*scale,.35,4.15*scale,0x968979)
      block(b,rim+.044,z,5.07*scale,.083,4.04*scale,brass)
      if(entry){
        place(s<0?'Vigil':'Lament',b,rim,z,.94,1.09,.94,0xb9bbc0,-s*.42,0,43)
      }else{
        const rise=(pass?12.44:6.42)+(s<0?1.6:0)
        block(b,rim+rise*.5,z-1,3.4*scale,rise,2.28*scale,0x474c4c)
        place('Shaft',b,rim,z,.9,rise/8.25,.84,limestone)
        place('Capital',b,rim+rise,z,1.25,.94,1.24,limestone)
        place('Crocket',b,rim+rise,z,1.31,1.32,1.31,limestone)
        place('Reliquary niche',b,rim,z+1.13,1.69,1.91,1.31,limestone)
        for(const n of [-1,1])place('Lancet',b+1.38*n*scale,rim,z+.65,.57,rise/6.12,.95,limestone)
      }
      for(let i=0;i<9;i++){
        const xx=b+(rand()-.5)*4.57*scale
        place('Ivy',xx,rim+.17,z+2.04*scale,1,.23+rand()*.88,1,0x809776,0,0,44)
      }
      for(let k=0;k<5;k++){
        const xx=a+(rand()-.5)*2
        place('Ivy',xx,spring+.19,z+1.29,.87,.25+rand()*.92,1,0x7b8a73,0,0,48)
      }
      for(let i=0;i<31;i++){
        const xx=b+(rand()-.5)*6.37,zz=z+1.8+rand()*1.96
        if(trailDistance(xx,zz)<2.2)continue
        const w=.29+rand()**2*.93
        place('Schist',xx,elevation(xx,zz),zz,w,w*.83,w*.84,0xb5b9af,rand()*6.28,rand()-.5,43)
      }
      // A scalloped tension chain, with pendants at the low points.
      const count=26
      for(let k=0;k<=count;k++){
        const u=k/count,y=top+.68+(crest-top+.81)*u-1.6*sin(PI*u)
        const xx=x+s*r*u
        const tilt=Math.atan((crest-top+.81-1.6*PI*cos(PI*u))/r)*s
        place('link',xx,y,z+1.59,.133*r/4,.072*r/4,.081,iron,k%2?.4:0,tilt,72)
        if(k%5===0)block(xx,y-.18,z+1.59,.049,.41,.047,brass)
      }
    }
    for(const depth of [-1.01,1.01]){
      place('VaultRib',x,spring,z+depth,r,r*.63,2.75,limestone)
      place('VaultRib',x,spring,z+depth*1.14,r*.945,r*.585,1.46,brass)
    }
    place('Crossing',x,spring-.21,z,r/5.7,r*.153,.36,0xa5a098)
    place('Radiance',x,top+.61,z+.15,.237,.237,.48,brass)
  }
  for(const [x,y,z,s] of fires){
    place('Shaft',x,y-1.94,z,.24,.213,.24,0xc0b9a7)
    place('Capital',x,y-.18,z,.255,.27,.255,brass)
    place('Votive stand',x,y-1.4,z,.95,1.12,.95,iron)
    for(let j=0;j<6;j++){
      const t=j*PI/3
      place('post',x+sin(t)*.31,y+.09,z+cos(t)*.31,.018,.52,.018,iron)
    }
  }
}

// Additive tongues and embers share one batch. The halo is depth tested
// at each brazier, so a pillar or a passing actor occludes the source.
export function braziers(root,clock){
  const pos=[],uv=[],scale=[],indices=[]
  const candles=[]
  const rand=rng(124)
  for(const side of [-1,1]){
    const x=-121+7.15*side
    for(let i=0;i<14;i++){
      const y=elevation(x,-68)+2.43
      candles.push([x+rand()*4.43-2.22,y,-66.2,.19+rand()*.21])
    }
  }
  for(const [x,y,z,s] of [...fires,...candles])for(const side of [-1,1])for(const up of [-1,1]){
    const idx=pos.length/3
    pos.push(x,y+.27*s,z)
    uv.push(side,up)
    scale.push(s)
    if(side>0&&up>0)indices.push(idx-3,idx-2,idx-1,idx-1,idx-2,idx)
  }
  const geo=new Geometry()
  geo.setAttribute('position',new Float(pos,3))
  geo.setAttribute('uv',new Float(uv,2))
  geo.setAttribute('span',new Float(scale,1))
  geo.setIndex(indices)
  const mesh=new Mesh(geo,new Shader({
    uniforms:{flameClock:clock},
    side:Both,transparent:true,depthWrite:false,blending:Add,
    vertexShader:`
      varying vec2 st;
      attribute float span;
      varying float seed;
      void main(){
        seed=position.x*1.499+position.z;
        st=uv*1.49;
        vec4 p=modelViewMatrix*vec4(position,1.);
        p.xy+=st*span;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float flameClock;
      varying vec2 st;
      varying float seed;
      void main(){
        float t=flameClock*7.+seed;
        vec2 p=st;
        float along=smoothstep(-.29,.42,p.y);
        p.x-=along*(.12+.062*sin(10.*p.y-t)+.054*cos(t*2.-p.y*19.));
        float flicker=.47+.068*sin(t)+.044*sin(2.53*t-7.*p.x);
        float base=smoothstep(-.34,-.22,p.y);
        float halo=exp(-3.38*length(st))*(1.-smoothstep(.96,1.45,length(st)));
        float fire=base*(1.-smoothstep(.72,1.,length(p/vec2(.31-.23*along,flicker))));
        float spark=0.;
        for(int i=0;i<5;i++){
          float f=float(i);
          float y=fract(t*(.12+.016*f)+f*.61);
          vec2 a=vec2(.22*sin(f*14.+y*4.)+.21*y,y*1.27-.05);
          spark+=exp(-5300.*dot(st-a,st-a))*(1.-y);
        }
        gl_FragColor=vec4(vec3(1.,.298,.034)*(halo*.99+spark*6.)+vec3(9.,3.3,.49)*fire,1.);
      }`
  }))
  mesh.name='守夜火'
  mesh.frustumCulled=false
  root.add(mesh)
}
