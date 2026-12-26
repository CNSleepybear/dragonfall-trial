import {B as Geometry,o as Attribute,c as Mesh,M as Material,C as Color,D as Both} from '../l-BkoRo2O1y41P.js'
import {edge,lake,trailDistance,smooth,elevation,sites,lamps,gates,aqueduct} from './land.js'

import {noise,ford} from './ford.js'
import {bounce} from './stone.js'
import {prairie} from './prairie.js'
const {sin,cos,hypot,abs}=Math
export function meadow(scene,rich,random,clock,trees,uniforms,dusk){
  const positions=[],colors=[],indices=[],wetness=[]
  const c=new Color(),dry=new Color(0x765938),grassland=new Color(0x47553a)
  const path=new Color(0x5d534a),floor=new Color(0x235055),rock=new Color(0x484944)
  const gap=rich?.61:1.1
  const rows=Math.ceil(184/gap),cols=Math.ceil(172/gap)
  const step=cols+1
  const columns=[...aqueduct,...gates.flatMap(([x,z,r])=>[[x-r,z],[x+r,z]])]
  const clear=[...lamps.map(([,x,z])=>({x,z})),...sites]
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const x=i*gap-245,z=j*gap-197,d=edge(x,z)
    const index=i+j*step
    let y=elevation(x,z)
    const road=trailDistance(x,z),water=lake(x,z)
    const detail=sin(x*2.3-z)*cos(z*1.88+x)*.11+sin(x*.78+z*.51)*.15
    const dirt=1-smooth(1.05,2.86,road+detail*2)
    const out=smooth(.3,8,d)
    const connection=x>-104?1-smooth(2.2,4.3,Math.abs(z+53.5)):0
    y+=detail*.31*smooth(1,5,road)*smooth(.98,1.34,water)
    y-=out*(y+6)*(1-connection)+connection*(.12+smooth(-90,-82,x)*6)
    positions.push(x,y,z)
    if(i&&j&&d<10)indices.push(index-step-1,index-1,index,index-step-1,index,index-step)
    const golden=.44+.28*sin(.14*x+.17*z)+.18*cos(.27*z-.15*x)+detail
    c.copy(grassland).lerp(dry,golden).lerp(path,dirt).lerp(floor,1-smooth(.81,1.18,water)).lerp(rock,out)
    let shade=.95+.11*sin(x*1.3)*cos(z*.68)+detail*.37+random()*.11
    for(const t of trees){
      if(Math.abs(t.x-x)<6&&Math.abs(t.z-z)<6)shade*=.28+.72*smooth(.2,5,hypot(t.x-x,t.z-z))
    }
    for(const [a,b] of columns){
      if(abs(a-x)<3&&abs(b-z)<3)shade*=.24+.76*smooth(.7,2.94,hypot(a-x,b-z))
    }
    const damp=Math.max(.62*dirt,1-smooth(1,1.18,water+detail*.19))
    wetness.push(damp)
    c.multiplyScalar(shade*(1-damp*.32))
    colors.push(c.r,c.g,c.b)

  }
  const geo=new Geometry()
  geo.setAttribute('position',new Attribute(positions,3))
  geo.setAttribute('color',new Attribute(colors,3))
  geo.setAttribute('damp',new Attribute(wetness,1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mat=new Material({vertexColors:true,roughness:.94,side:Both})
  const land=new Mesh(geo,mat)
  land.name='风鸣原 · 山路'
  land.receiveShadow=true
  scene.add(land)
  mat.onBeforeCompile=s=>{
    const scan=!!dusk.valleyStone?.value
    if(scan)Object.assign(s.uniforms,{moss:dusk.valleyStone,soles:{value:dusk.soles}})
    s.vertexShader='varying vec3 soil;attribute float damp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsoil=vec3(position.xz,damp);')
    s.fragmentShader=noise+'varying vec3 soil;\n'+(scan?'uniform sampler2D moss;uniform vec4 soles[4];\n':'')+
      s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 uvSoil=soil.xy;
      float broken=grain(uvSoil*1.86)+.65*grain(uvSoil*6.4)+.45*grain(uvSoil*31.);
      float closeEnough=1.-smoothstep(8.,39.,length(vViewPosition));
      float wet=smoothstep(.16,.79,soil.z+(.98-broken)*.73);
      diffuseColor.rgb*=.51+broken*.46;
      vec2 slope=vec2(0.);
      ${scan?`
        vec4 grit=texture2D(moss,uvSoil*.37+vec2(.12,.36));
        vec4 dust=texture2D(moss,mat2(.71,-.78,.78,.71)*uvSoil*1.9);
        vec4 rock=mix(grit,dust,.3);
        diffuseColor.rgb*=1.+closeEnough*clamp((rock.b-.414)*3.5,-.64,.72);
        slope=(rock.rg-.522)*closeEnough*(1.87-wet*1.01);
        for(int j=0;j<4;j++){
          vec2 delta=uvSoil-soles[j].xz;
          diffuseColor.rgb*=1.-.65*soles[j].w*exp(-88.*dot(delta,delta));
        }`:''}
      diffuseColor.rgb*=mix(vec3(1.),vec3(.46,.74,.79),wet);
      `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.88,.24,wet);')
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));')
    bounce(s,dusk,true)
  }
  const grass=prairie(scene,rich,clock,clear)
  const {water,step:footfalls}=ford(scene,clock,uniforms)
  return {water,update(p,camera,game){
    grass(p,camera,game.players)
    footfalls(game)
  }}
}
