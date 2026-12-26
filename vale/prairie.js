import {B as Geometry,o as Float,M as Standard,D as Both,h as Instances,O as Transform,C as Color,a7 as Texture,v as Vector4} from '../l-BkoRo2O1y41P.js'
import {rng,lake,edge,elevation,trailDistance,smooth} from './land.js'

const {cos,sin,abs,hypot}=Math
// The tuft is three intersecting, curved strips. Variable strokes leave
// holes all the way down to the roots rather than drawing solid wedges.
function seedHeads(reed){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const ctx=canvas.getContext('2d'),rand=rng(reed?849:881)
  for(let i=0;i<(reed?23:44);i++){
    const x=rand()*167+30,dx=rand()*114-49,h=56+rand()*143
    const head=reed&&i%6===0
    const y=head?44+rand()*33:242-h
    const pale=rand()*55
    const paint=ctx.createLinearGradient(x,256,x+dx,y)
    paint.addColorStop(0,'#392b21')
    paint.addColorStop(.58,'rgb('+(123+pale)+','+(133+pale)+',88)')
    paint.addColorStop(1,'#fff6d0')
    ctx.fillStyle=paint
    ctx.beginPath()
    ctx.moveTo(x,256)
    ctx.quadraticCurveTo(x+dx*.33-3,y+(256-y)*.23,x+dx,y)
    ctx.quadraticCurveTo(x+dx*.33+2,y+(256-y)*.35,x+4,256)
    ctx.fill()
    if(!head)continue
    ctx.fillStyle='#fff7e2'
    ctx.save()
    ctx.translate(x+dx,y+4)
    ctx.rotate(.25+dx*.006)
    for(let n=0;n<45;n++){
      ctx.beginPath()
      ctx.ellipse((rand()-.5)*4,-rand()*36,1.1,4.5,(rand()-.5)*.82,0,6.29)
      ctx.fill()
    }
    ctx.restore()
  }
  return new Texture(canvas)
}
function clump(reed,clock,travellers){
  const g=new Geometry(),pos=[],uv=[],idx=[]
  for(let d=0;d<3;d++)for(let j=0;j<=2;j++)for(const side of [-1,1]){
    const a=d*2.094,h=j*.5,i=pos.length/3
    const width=side*(reed?.42:.54)
    pos.push(width*cos(a)+.16*h*h,h,width*sin(a)+.125*h*h)
    uv.push((side+1)/2,h)
    if(side>0&&j)idx.push(i-3,i-2,i,i-3,i,i-1)
  }
  g.setAttribute('position',new Float(pos,3))
  g.setAttribute('uv',new Float(uv,2))
  g.setIndex(idx)
  g.computeVertexNormals()
  const m=new Standard({map:seedHeads(reed),side:Both,roughness:1,alphaTest:.41})
  m.onBeforeCompile=s=>{
    s.uniforms.valeTime=clock
    s.uniforms.travellers=travellers
    s.vertexShader='uniform float valeTime;uniform vec4 travellers[2];varying float shoot;varying float swell;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 base=instanceMatrix[3].xyz;
      float dist=distance(cameraPosition,base);
      float fade=(1.-smoothstep(26.,40.,dist))*smoothstep(1.2,3.9,dist);
      float gust=sin(base.x*.49+base.z*.71-valeTime*2.95);
      float surge=.5+.5*sin(base.x*.216+base.z*.165-valeTime*1.54);
      shoot=uv.y;
      swell=surge;
      // Displace the tips along world-space wind. The clumps themselves
      // have random rotations, so local X would turn a gust into flicker.
      vec2 bend=vec2(.78,.53)*(.035+(.061+.146*surge)*gust+.047*cos(6.*valeTime+base.z*2.));
      float press=0.;
      for(int slot=0;slot<2;slot++){
        vec4 mover=travellers[slot];
        vec2 q=base.xz-mover.xy;
        float r2=dot(q,q);
        float push=mover.z*(1.-smoothstep(.032,.49+mover.w,r2));
        press=max(press,push);
        bend+=q*inversesqrt(.021+r2)*push*.42;
      }
      vec3 axes=vec3(bend.x,0.,bend.y);
      vec2 localBend=vec2(dot(axes,instanceMatrix[0].xyz),dot(axes,instanceMatrix[2].xyz));
      transformed.xz+=shoot*shoot*localBend/max(.1,dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz));
      transformed.y*=fade*(1.-.46*press*shoot);`)
    s.fragmentShader='varying float shoot;varying float swell;\n'+s.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal=normalize(normal*.14+viewMatrix[1].xyz);')
      .replace('#include <opaque_fragment>',`
        outgoingLight+=vec3(.45,.34,.152)*smoothstep(.42,.96,shoot)*diffuseColor.rgb*(.72+1.02*swell*swell);
        #include <opaque_fragment>`)
  }
  return {g,m}
}
export function prairie(scene,rich,clock,clear){
  const rand=rng(229),object=new Transform(),color=new Color()
  const yellow=new Color(0xeeb04a),green=new Color(0x81922f),ivory=new Color(0xffecbc)
  const tiles=new Map()
  const spacing=rich?.48:.72
  for(let i=-232;i<-81;i+=spacing)for(let j=-187;j<-28;j+=spacing){
    const x=i+rand()*spacing,z=j+rand()*spacing
    if(edge(x,z)>-.2||x>-101&&abs(z+53.5)<4)continue
    const shore=lake(x,z)
    if(shore<.93)continue
    const road=trailDistance(x,z)
    const mass=.55+.26*cos(x*.63+z*.79)+.22*sin(z*1.4-x*.6)
    if(road<1.29||rand()>smooth(1.29,2.68,road)*(.62+mass)||
      clear.some(s=>hypot(x-s.x,z-s.z)<(s.id==='spire'?9.2:s.id?4.9:2.1)))continue
    const reed=(shore<1.21||x>-122&&z<-85)&&mass>.35
    const size=(.78+rand()*.72)*(reed?.78:.38)*(.65+mass*.58)
    object.position.set(x,elevation(x,z)-.08,z)
    object.rotation.y=rand()*6.28
    const scale=(rich?.95:1.26)*(.78+rand()*.6)
    object.scale.set(scale,size,scale)
    object.updateMatrix()
    const u=Math.floor(x/12),v=Math.floor(z/12),key=u+'/'+v+'/'+reed
    if(!tiles.has(key))tiles.set(key,{x:u*12+6,z:v*12+6,reed,plants:[]})
    color.copy(green).lerp(yellow,.57+.21*cos(x*.42+z*.19)+.21*sin(x*.54-z*.34))
    if(reed)color.lerp(ivory,.71)
    color.multiplyScalar(.61+rand()*.51)
    tiles.get(key).plants.push({matrix:object.matrix.clone(),color:color.clone()})
  }
  const travellers={value:[new Vector4(),new Vector4()]}
  const dry=clump(false,clock,travellers),wet=clump(true,clock,travellers)
  for(const tile of tiles.values()){
    const {plants,reed}=tile,{g,m}=reed?wet:dry
    const mesh=new Instances(g,m,plants.length)
    mesh.name=reed?'白芒渡 · 芦花':'风鸣原 · 金草'
    plants.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
    mesh.receiveShadow=true
    scene.add(mesh)
    tile.mesh=mesh
    delete tile.plants
  }
  return (p,{position},players=[])=>{
    for(let i=0;i<2;i++){
      const a=players[i]
      const moving=a?Math.min(1,Math.max(0,(a.speed||0)/6)):0
      travellers.value[i].set(a?.x??0,a?.z??0,a?.hp>0?.64+.36*moving:0,moving*.39)
    }
    for(const {x,z,mesh} of tiles.values())mesh.visible=(x-position.x)**2+(z-position.z)**2<(rich?47:36)**2
  }
}
