import {B as Geometry,o as Float,a7 as Texture,M as Standard,D as Both} from '../l-BkoRo2O1y41P.js'
import {relic} from '../l-Cl8zLxguv3_p.js'
import {rng} from './land.js'

const {cos,sin,hypot}=Math
// Fan clusters with separate lower and upper facets. The leaves grow in
// sprays along the twigs. Gaps in those sprays project dappled shadows.
function sprays(){
  const canvas=document.createElement('canvas'),rand=rng(198)
  canvas.width=canvas.height=384
  const ctx=canvas.getContext('2d')
  ctx.translate(192,192)
  for(let branch=0;branch<34;branch++){
    const a=branch*2.399,r=60+103*rand(),bend=rand()-.5
    ctx.save()
    ctx.rotate(a)
    ctx.strokeStyle='#564338'
    ctx.lineWidth=1.7
    ctx.beginPath()
    ctx.moveTo(0,0)
    ctx.quadraticCurveTo(r*.59,0,r,r*bend*.46)
    ctx.stroke()
    for(let i=0;i<36;i++){
      const u=rand(),x=r*u,y=r*bend*.46*u*u+(rand()-.5)*39
      ctx.save()
      ctx.translate(x,y)
      ctx.rotate((rand()-.5)*3)
      const s=rand()*.68+.68
      ctx.scale(s,s)
      const bright=75+u*106+rand()*73
      ctx.fillStyle='rgb('+bright+','+(bright*.87)+','+(bright*.76)+')'
      ctx.beginPath()
      ctx.moveTo(-5,0)
      ctx.lineTo(1,-6);ctx.lineTo(3,-3);ctx.lineTo(12,-5)
      ctx.lineTo(9,-2);ctx.lineTo(16,0);ctx.lineTo(5,3)
      ctx.lineTo(8,6);ctx.lineTo(0,4)
      ctx.fill()
      ctx.restore()
    }
    ctx.restore()
  }
  return new Texture(canvas)
}

function crown(key){
  const src=relic(key).attributes.position,rand=rng(448)
  const xyz=[],uv=[],faces=[],colors=[],centres=[]
  // Sample in the same local space as the branches, so the placement
  // transform works for both a twig and all the leaves it carries.
  for(let i=0;i<800&&centres.length<56;i++){
    const j=Math.floor(rand()*src.count)
    const x=src.getX(j),y=src.getY(j),z=src.getZ(j)
    if(y<4.45||centres.some(t=>hypot(t.x-x,t.y-y,t.z-z)<1.13))continue
    centres.push({x,y,z})
    const width=1.09+rand()*.87,light=.48+.086*(y-5)+.32*rand()
    for(let k=0;k<3;k++){
      const angle=k*2.094+rand()*.45
      const tilt=(k?rand()*.64+.36:.16)*(rand()<.5?1:-1)
      const offset=xyz.length/3
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
        const w=b*width,d=a*width*cos(tilt)
        const h=a*width*sin(tilt)-.41*(a*a+b*b)+.25+.44*(rand()-.5)
        xyz.push(x+cos(angle)*w-sin(angle)*d,y+h,z+sin(angle)*w+cos(angle)*d)
        uv.push(.5+.5*a,.5+.5*b)
        const tint=light*(1.+h*.29)*(.83+.29*rand())
        colors.push(tint,tint*(.75+y*.026),tint)
        const index=offset+(a+1)*3+b+1
        if(a>-1&&b>-1)faces.push(index-4,index-1,index,index-4,index,index-3)
      }
    }
  }
  const geo=new Geometry()
  geo.setAttribute('position',new Float(xyz,3))
  geo.setAttribute('uv',new Float(uv,2))
  geo.setAttribute('color',new Float(colors,3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return geo
}

// Clear the small volume between the chase camera and the fighter.
// Clip in view space only, so the shadow caster stays intact.
export function sightline(material,depth){
  const decorate=material.onBeforeCompile,key=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>key+'-sightline'
  material.onBeforeCompile=function(s,renderer){
    decorate.call(this,s,renderer)
    s.uniforms.travellerDepth=depth
    s.fragmentShader='uniform float travellerDepth;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
      float d=vViewPosition.z;
      float clearance=min(d-2.84,max(d-travellerDepth+.22,length(vViewPosition.xy)-1.42));
      if(clearance<.0)discard;
      if(clearance<.12){
        float threshold=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        if(threshold*.12>clearance)discard;
      }
    `)
  }
  return material
}

export function grove(clock,depth){
  const material=new Standard({map:sprays(),side:Both,vertexColors:true,alphaTest:.39,roughness:1})
  material.onBeforeCompile=s=>{
    s.uniforms.valeTime=clock
    s.vertexShader='uniform float valeTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 branch=(instanceMatrix*vec4(position,1.)).xyz;
      float wind=sin(branch.x*.52+branch.z*.63-valeTime*2.9);
      transformed.y+=.068*wind+.029*cos(valeTime*4.2+branch.x*5.);
      transformed.x+=.09*wind;`)
    s.fragmentShader=s.fragmentShader
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(normal*.51+viewMatrix[1].xyz);')
      .replace('#include <opaque_fragment>',`
        vec3 dir=normalize(vec3(vec4(vViewPosition,0.)*viewMatrix));
        float rim=pow(max(0.,dot(dir,normalize(vec3(.32,-.26,1.)))),4.);
        outgoingLight+=diffuseColor.rgb*(.24+.81*rim)*vec3(1.,.91,.64);
        #include <opaque_fragment>`)
  }
  sightline(material,depth)
  return {material,oak:crown('Autumn oak'),yew:crown('Old yew')}
}

import {h as Instances,g as Basic,C as Color,O as Transform} from '../l-BkoRo2O1y41P.js'
import {trees,elevation} from './land.js'

// Reuse the small folded leaf mesh. Every arc starts in a canopy, follows
// the prevailing wind, then slows and tumbles above the landing point.
export function drift(scene,clock,rich){
  const n=rich?14:6,rand=rng(133),seed=new Transform(),color=new Color()
  const mat=new Basic({vertexColors:true,side:Both})
  mat.onBeforeCompile=s=>{
    s.uniforms.valeTime=clock
    s.vertexShader='uniform float valeTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 b=instanceMatrix[3].xyz;
      float phase=dot(b.xz,vec2(7.31,2.19));
      float u=fract(phase+valeTime*(.12+.03*cos(phase)));
      float size=smoothstep(.0,.11,u)*(1.-smoothstep(.84,1.,u));
      float flutter=phase+18.*u;
      mat2 tilt=mat2(cos(flutter),-sin(flutter),sin(flutter),cos(flutter));
      transformed.xy=tilt*transformed.xy;
      transformed*=size*(1.-smoothstep(21.,40.,distance(cameraPosition,b)));
      transformed+=vec3(4.6*u+sin(flutter*.6),5.6-5.4*u+.29*sin(flutter),sin(flutter*.46))/length(instanceMatrix[0].xyz);
    `)
  }
  const mesh=new Instances(relic('Spent leaf'),mat,n*trees.length)
  let i=0
  for(const {x,z,red} of trees)for(let j=0;j<n;j++){
    const px=x+rand()*8-5,pz=z+rand()*8-4
    seed.position.set(px,elevation(px,pz)+rand()*.5,pz)
    seed.scale.setScalar(.77+.82*rand())
    seed.updateMatrix()
    mesh.setMatrixAt(i,seed.matrix)
    color.set(red?(j%2?0xff762b:0xec351b):0xffcf51).multiplyScalar(1.4+rand()*2.4)
    mesh.setColorAt(i++,color)
  }
  mesh.name='风鸣原 · 飞叶'
  mesh.frustumCulled=false
  scene.add(mesh)
}
