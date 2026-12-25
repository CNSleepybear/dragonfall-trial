import {B as Geometry,o as Float,M as Standard,D as Both,h as Instances,O as Transform,C as Color,a7 as Texture} from '../l-BkoRo2O1y41P.js'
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
function clump(reed,clock){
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
    s.vertexShader='uniform float valeTime;varying float shoot;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 base=instanceMatrix[3].xyz;
      float dist=distance(cameraPosition,base);
      float fade=(1.-smoothstep(26.,40.,dist))*smoothstep(1.2,3.9,dist);
      float gust=sin(base.x*.49+base.z*.71-valeTime*2.95);
      shoot=uv.y;
      transformed.x+=uv.y*uv.y*(.171*gust+.065*cos(6.*valeTime+base.z*2.));
      transformed.y*=fade;`)
    s.fragmentShader='varying float shoot;\n'+s.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal=normalize(normal*.14+viewMatrix[1].xyz);')
      .replace('#include <opaque_fragment>',`
        outgoingLight+=vec3(.38,.26,.095)*smoothstep(.48,.96,shoot)*diffuseColor.rgb;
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
  const dry=clump(false,clock),wet=clump(true,clock)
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
  return (p,{position})=>{
    for(const {x,z,mesh} of tiles.values())mesh.visible=(x-position.x)**2+(z-position.z)**2<(rich?47:36)**2
  }
}
