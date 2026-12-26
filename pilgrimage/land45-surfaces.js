import * as T from '../l-BkoRo2O1y41P.js'
import {ground,trees,rng,EDGE} from './land44-ground.js'

// Same mineral scan and channel convention as Wind Vale. Until it arrives,
// use a flat texel so a failed optional texture never blocks entry or combat.
export function materials(clock,focus,rich){
  const rock=new T.r(new Uint8Array([133,133,105,135]),1,1)
  rock.needsUpdate=true
  const mineral={value:rock}
  const ready=rich&&typeof document.createElementNS==='function'?
    new T.T().loadAsync(new URL('../dusk/mossy_rock.png',import.meta.url).href).then(t=>{
      t.wrapS=t.wrapT=T.K
      t.anisotropy=4
      t.needsUpdate=true
      mineral.value=t
      rock.dispose()
    },()=>{}):Promise.resolve()
  const shade=shadowBake(rich)
  return {mineral,ready,clock,focus,rich,shade}
}

// The key is fixed with respect to the field. Project roofs, beams, trunks
// and canopies into a stable texture once; sample it from both ground and
// foliage. The dynamic shadow camera stays free for actors and monsters.
function shadowBake(rich){
  const side=rich?1536:768
  const mask=document.createElement('canvas')
  mask.width=mask.height=side
  const c=mask.getContext('2d')
  c.scale(side/(2*EDGE),side/(2*EDGE))
  c.translate(EDGE,EDGE)
  c.fillStyle='#fff'
  c.fillRect(-EDGE,-EDGE,2*EDGE,2*EDGE)
  const rand=rng(442701)
  c.fillStyle='rgba(0,19,36,.18)'
  for(const [x,z,s] of trees){
    for(let j=0;j<43;j++){
      const dx=rand()*6-3,dz=rand()*6-3
      const h=6+rand()*1.44
      c.beginPath()
      c.ellipse(x+s*(dx+.64*h),z+s*(dz-.81*h),s*(.66+rand()),s*(.46+rand()*1.8),.52,0,7)
      c.fill()
    }
  }
  const point=new T.V(),origin=new T.V()
  // Only solid geometry near the walkable surface casts onto this layer.
  function bake(shape,m){
    if(['halo','spray','spire'].includes(shape))return
    origin.setFromMatrixPosition(m)
    const base=ground(origin.x,origin.z),alt=origin.y-base
    if(alt>29||alt< -1.8)return
    const points=[]
    for(let i=0;i<8;i++){
      const f=shape==='block'?.5:.78
      point.set(i&1?f:-f,i&2?.5:-.5,i&4?f:-f).applyMatrix4(m)
      const h=Math.max(0,point.y-base)
      const y=Math.max(0,point.y-ground(point.x+.64*h,point.z-.81*h))
      points.push([point.x+.64*y,point.z-.81*y])
    }
    points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
    const half=()=>{
      const h=[]
      for(const p of points){
        while(h.length>1){
          const a=h[h.length-2],b=h[h.length-1]
          if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]))break
          h.pop()
        }
        h.push(p)
      }
      return h
    }
    const hull=half()
    points.reverse()
    hull.push(...half())
    c.fillStyle='rgba(0,13,30,.75)'
    c.beginPath()
    for(const p of hull)c.lineTo(...p)
    c.fill()
  }
  const tex=new T.a7(mask)
  tex.flipY=false
  return {bake,texture:{value:tex}}
}

export const shadowGLSL=`
uniform sampler2D wildShade;
float wildSun(vec2 p) {
  vec2 uv=p/${(2*EDGE).toFixed(1)}+.5;
  vec2 d=vec2(.00068,.00037);
  return .25*(texture2D(wildShade,uv+d).r+texture2D(wildShade,uv-d).r+
    texture2D(wildShade,uv+vec2(d.y,-d.x)).r+texture2D(wildShade,uv-vec2(d.y,-d.x)).r);
}`

// Use a world-metre projection for all the different instance scales.
// Gold trims, dark slabs and red timber share a draw, with separate wear.
export function relicSurface(mat,ctx){
  const clip=mat.onBeforeCompile
  mat.customProgramCacheKey=()=>'wild-relief-45'
  mat.onBeforeCompile=(s,r)=>{
    clip(s,r)
    s.uniforms.wildMineral=ctx.mineral
    s.vertexShader='varying vec3 patina; varying vec2 wear;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      patina=(instanceMatrix*vec4(position,1.)).xyz;
      wear=vec2(position.y+.5,step(length(instanceMatrix[1].xyz),max(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz))));
    `)
    s.fragmentShader='varying vec3 patina; varying vec2 wear; uniform sampler2D wildMineral;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 axis=abs(vec3(vec4(normalize(vNormal),0.)*viewMatrix));
        bool up=axis.y>max(axis.x,axis.z);
        vec2 coord=up?patina.xz:vec2(axis.x>axis.z?patina.z:patina.x,patina.y);
        vec4 chips=texture2D(wildMineral,coord*.63);
        vec4 mineral=texture2D(wildMineral,coord*.177+chips.rg*.045);
        float nearWear=1.-smoothstep(19.,81.,vViewPosition.z);
        float timber=step(diffuseColor.b*1.6,diffuseColor.r)*step(diffuseColor.g*3.4,diffuseColor.r);
        float brass=step(.36,diffuseColor.r)*step(.11,diffuseColor.g);
        vec2 grainUV=mix(coord,coord.yx,wear.y);
        float pores=texture2D(wildMineral,grainUV*vec2(2.7,.23)+mineral.rg*.18).b;
        float pale=smoothstep(.42,.56,mineral.b+.21*(chips.b-.41));
        vec2 relief=((chips.rg-.522)*1.39+(mineral.rg-.522)*.54)*nearWear;
        float patinaValue=mix(chips.b,pores,timber*.62)*.7+mineral.b*.3;
        float textureValue=clamp(1.+(patinaValue-.41)*5.6,.22,1.84);
        diffuseColor.rgb*=mix(.9,textureValue,.24+.76*nearWear);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.095,.101,.059),pale*.27*(1.-brass));
        diffuseColor.rgb*=mix(.55,1.,smoothstep(.0,.48,wear.x));
        diffuseColor.rgb+=vec3(.028,.022,.017)*nearWear*smoothstep(.45,.58,chips.b);
      `)
      .replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        vec3 offset=up?vec3(relief.x,0.,relief.y):(axis.x>axis.z?vec3(0.,relief.y,relief.x):vec3(relief,0.));
        normal=normalize(normal+mat3(viewMatrix)*offset);
      `)
      .replace('#include <opaque_fragment>',`
        vec3 n=normal*mat3(viewMatrix);
        vec3 viewDir=normalize(cameraPosition-patina);
        float edge=pow(1.-clamp(dot(n,viewDir),0.,1.),3.);
        float glint=pow(max(0.,dot(normalize(viewDir+vec3(-.42,.56,.72)),n)),29.);
        outgoingLight+=vec3(1.,.68,.36)*(glint+.14*edge)*(.12+.48*brass+.18*timber);
        outgoingLight+=vec3(.078,.084,.107)*edge*(1.-timber*.55);
        #include <opaque_fragment>
      `)
  }
}
