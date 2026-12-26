// V46. A separate foreground layer for the wet surfaces. Only the player,
// the carried weapon and the nearest lord enter this target. The existing
// distant, baked environment and the real opaque depth test remain in charge.
import * as T from '../l-BkoRo2O1y41P.js'

const flat=()=>0
const smooth=(a,b,n)=>{const t=Math.min(1,Math.max(0,(n-a)/(b-a)));return t*t*(3-2*t)}

// Local tangent plane n.xyz . P + n.w = 0. Terrain and character are
// measured from the exact same collision surface. A flooded bank clips the
// submerged part of the model at the water line, not at the river bed.
export function mirrorPlane(out,x,z,ground=flat){
  const h=ground(x,z)
  if(ground!==flat&&h<=.034)return out.set(0,1,0,-.034)
  const dx=(ground(x+.25,z)-ground(x-.25,z))*2
  const dz=(ground(x,z+.25)-ground(x,z-.25))*2
  const inv=1/Math.hypot(dx,1,dz)
  return out.set(-dx*inv,inv,-dz*inv,(x*dx+z*dz-h)*inv)
}

// Vertex clustering in bind space, retaining one skin weight set per cell.
// Only the small reflection mesh is decimated. The skeleton, gait phase,
// current joint transforms and colour texture come from the active actor.
export function reflectionGeometry(source){
  const {position:P,uv:U,skinIndex:I,skinWeight:W}=source.attributes
  if(!source.boundingBox)source.computeBoundingBox()
  const cell=49/Math.max(.0001,source.boundingBox.max.y-source.boundingBox.min.y)
  const map=new Map(), remap=new Uint32Array(P.count)
  const pos=[],indices=[],uv=[],joints=[],weights=[]
  const corner=source.boundingBox.min
  for(let i=0;i<P.count;i++){
    const a=P.getX(i),b=P.getY(i),c=P.getZ(i)
    const key=Math.floor((a-corner.x)*cell)+256*Math.floor((b-corner.y)*cell)+65536*Math.floor((c-corner.z)*cell)
    let k=map.get(key)
    if(k===undefined){
      k=map.size;map.set(key,k)
      pos.push(a,b,c);uv.push(U.getX(i),U.getY(i))
      joints.push(I.getX(i),I.getY(i),I.getZ(i),I.getW(i))
      weights.push(W.getX(i),W.getY(i),W.getZ(i),W.getW(i))
    }
    remap[i]=k
  }
  // Several atlas islands and the two sides of folded cloth can collapse to
  // the same face. The mirror material renders both sides in one draw.
  const src=source.index?.array,seen=new Set(),span=map.size
  for(let i=0,n=src?.length||P.count;i<n;i+=3){
    const a=remap[src?src[i]:i],b=remap[src?src[i+1]:i+1],c=remap[src?src[i+2]:i+2]
    if(a===b||a===c||b===c)continue
    const low=Math.min(a,b,c),hi=Math.max(a,b,c)
    const key=low+span*(a+b+c-low-hi+span*hi)
    if(!seen.has(key)){indices.push(a,b,c);seen.add(key)}
  }
  const geometry=new T.B()
  geometry.setAttribute('position',new T.o(pos,3))
  geometry.setAttribute('uv',new T.o(uv,2))
  geometry.setAttribute('skinIndex',new T.b(new Uint16Array(joints),4))
  geometry.setAttribute('skinWeight',new T.o(weights,4))
  geometry.setIndex(indices)
  geometry.computeBoundingSphere()
  return geometry
}

const vertex=/* glsl */`
uniform vec4 surface;
varying vec3 pigment;
varying float height46;
#ifdef USE_SKINNING
 #include <skinning_pars_vertex>
 uniform sampler2D portrait;
#else
 uniform mat4 joints46[80];
 attribute float part;
 attribute vec3 rgb46;
#endif
void main(){
  #ifdef USE_SKINNING
    vec3 transformed=position;
    #include <skinbase_vertex>
    #include <skinning_vertex>
    vec4 actual=modelMatrix*vec4(transformed,1.);
    // Sample at the vertices so collapsing a UV seam won't stretch a
    // strip of the atlas across an entire reflected triangle.
    pigment=textureLod(portrait,uv,2.5).rgb;
  #else
    vec4 actual=joints46[int(part)]*vec4(position,1.);
    pigment=rgb46;
  #endif
  height46=dot(surface,actual);
  actual.xyz-=2.*height46*surface.xyz;
  gl_Position=projectionMatrix*viewMatrix*actual;
}`
const fragment=/* glsl */`
varying vec3 pigment;
varying float height46;
uniform float intensity;
void main(){
  if(height46<-.015)discard;
  float a=intensity*(1.-.6*smoothstep(.32,3.45,height46));
  vec3 dye=.011+min(vec3(.89),pigment)*.58;
  gl_FragColor=vec4(dye*a,a);
}`
function layer(geometry,params,skin){
  const material=new T.j({uniforms:params,vertexShader:vertex,fragmentShader:fragment,side:2,toneMapped:false})
  const mesh=skin?new T.N(geometry,material):new T.c(geometry,material)
  mesh.frustumCulled=false
  if(skin){
    mesh.boundingSphere=geometry.boundingSphere
    mesh.skeleton=skin.skeleton
    mesh.bindMatrix=skin.bindMatrix
    mesh.bindMatrixInverse=skin.bindMatrixInverse
    mesh.matrixWorld=skin.matrixWorld
  }
  return mesh
}

// Rigid armour, blade segments, the crown and shoulder attachments are
// jointed groups, not a skin. Batch them into a single palette draw.
function equipment(root,params){
  if(!root)return
  const pieces=[],pos=[],colors=[],parts=[],idx=[]
  const C=new T.C()
  root.traverseVisible(o=>{
    if(!o.isMesh||o.isSkinnedMesh||o.material.transparent||!o.material.color||!o.geometry.attributes.position)return
    const g=o.geometry
    if(!g.boundingSphere)g.computeBoundingSphere()
    if(g.boundingSphere.radius>.085||g.attributes.color)pieces.push(o)
  })
  pieces.sort((a,b)=>b.geometry.boundingSphere.radius-a.geometry.boundingSphere.radius)
  pieces.length=Math.min(80,pieces.length)
  if(!pieces.length)return
  for(let k=0;k<pieces.length;k++){
    const o=pieces[k],g=o.geometry,P=g.attributes.position,c=g.attributes.color,base=parts.length
    C.copy(o.material.color)
    if(o.material.emissive)C.add(o.material.emissive)
    for(let j=0;j<P.count;j++){
      pos.push(P.getX(j),P.getY(j),P.getZ(j))
      parts.push(k)
      if(c)colors.push(c.getX(j),c.getY(j),c.getZ(j))
      else colors.push(C.r,C.g,C.b)
      if(!g.index)idx.push(base+j)
    }
    if(g.index)for(const id of g.index.array)idx.push(id+base)
  }
  const g=new T.B()
  g.setAttribute('position',new T.o(pos,3));g.setAttribute('part',new T.o(parts,1))
  g.setAttribute('rgb46',new T.o(colors,3));g.setIndex(idx)
  const palette=pieces.map(o=>o.matrixWorld)
  while(palette.length<80)palette.push(palette[0])
  return layer(g,{...params,joints46:{value:palette}})
}

function mirrorActor(actor,plane,skin){
  const power={value:1},params={surface:plane,intensity:power}
  const rig=skin?actor.outer:actor
  const weapon=equipment(skin?actor.weaponInfo?.group:actor,params)
  const meshes=weapon?[weapon]:[]
  if(skin)for(const m of actor.res.skinnedMeshes){
    if(m.material.map)meshes.push(layer(reflectionGeometry(m.geometry),{...params,portrait:{value:m.material.map}},m))
  }
  return {rig,power,meshes}
}

// Deliberately sample the actual support vertices already chosen by BodyMotion.
// A foot off the ground softens and disappears independently of the other foot.
const point=new T.V()
export function soleContact(out,samples,ground=flat){
  let x=0,z=0,sum=0,lowest=1e5
  for(const p of samples||[]){
    p.mesh.getVertexPosition(p.i,point).applyMatrix4(p.mesh.matrixWorld)
    const h=point.y-ground(point.x,point.z)
    const k=1/(.025+Math.max(h,0))
    x+=point.x*k;z+=point.z*k;sum+=k;lowest=Math.min(lowest,h)
  }
  return out.set(x/(sum||1),z/(sum||1),1-smooth(.018,.218,lowest),Math.min(.26,.118+Math.max(lowest,0)*.72))
}

// The knight's rigid sabaton (silver/knight.js) is attached to its knee.
function sabaton(out,knee,ground){
  if(!knee)return out.set(0,0,0,1)
  point.set(0,-.475,.05).applyMatrix4(knee.matrixWorld)
  const alt=point.y-ground(point.x,point.z)
  return out.set(point.x,point.z,1-smooth(.035,.30,alt),.175)
}

const surfaceShader=/* glsl */`
uniform vec4 heelL46,heelR46,step46,lord46,shoeL46,shoeR46;
float boot46(vec2 delta,vec4 sole,vec2 dir){
  vec2 d=delta-sole.xy;
  vec2 q=vec2(dot(d,dir)*.78,dot(d,vec2(-dir.y,dir.x))*1.44)/sole.w;
  return sole.z*exp2(-dot(q,q)*1.31);
}
float grounded46(vec2 p){
  vec2 d=p-step46.xy;
  float base=0.;
  if(dot(d,d)<2.25){
    base=.34*exp2(-dot(d,d)*4.6)*(.34+.66*max(heelL46.z,heelR46.z));
    base+=.57*max(boot46(p,heelL46,step46.zw),boot46(p,heelR46,step46.zw));
  }
  vec2 boss=p-lord46.xy;
  if(lord46.z>0.&&dot(boss,boss)<3.24){
    vec2 dir=vec2(sin(lord46.w),cos(lord46.w));
    float boots=max(boot46(p,shoeL46,dir),boot46(p,shoeR46,dir));
    base+=lord46.z*(.36*exp2(-dot(boss,boss)*2.1)+.53*boots);
  }
  return 1.-min(.84,base);
}
`
const wetShader=/* glsl */`
uniform sampler2D echo46;
uniform mat4 projected46;
uniform vec4 ground46,bossGround46;
uniform vec2 texel46;
vec3 mirror46(vec3 light,vec3 p,vec2 slope,float wetness){
  if(wetness<.025)return light;
  // Reject the distant ground before taking the five local texture taps.
  vec2 d=p.xz-step46.xy,b=p.xz-lord46.xy;
  if(dot(d,d)>49.&&(lord46.z<=0.||dot(b,b)>256.))return light;
  vec4 planePoint=vec4(p,1.);
  float planeError=min(abs(dot(ground46,planePoint)),abs(dot(bossGround46,planePoint)));
  if(planeError>.42)return light;
  vec4 xy=projected46*planePoint;
  vec2 q=xy.xy/xy.w*.5+.5;
  float rim=min(min(q.x,q.y),min(1.-q.x,1.-q.y));
  float edge=smoothstep(.0,.02,rim);
  vec2 offset=clamp(slope,vec2(-.04),vec2(.04))*.14;
  q+=offset;
  vec2 dx=texel46*vec2(.86,.32),dy=texel46*vec2(-.38,.84);
  vec4 reflected=.4*texture2D(echo46,q)+.15*(texture2D(echo46,q+dx)+texture2D(echo46,q-dx)+
    texture2D(echo46,q+dy)+texture2D(echo46,q-dy));
  float grazing=1.-abs(normalize(cameraPosition-p).y);
  float w=edge*wetness*(.43+.46*grazing)*(1.-smoothstep(.08,.42,planeError));
  return light*(1.-w*reflected.a)+reflected.rgb*vec3(.93,.97,1.05)*w;
}
`
function bindSurface(mat,kind,params,rich){
  const before=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>key+'-foot46-'+kind+'-'+rich
  mat.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer)
    Object.assign(shader.uniforms,params)
    let fs=shader.fragmentShader
    const [anchor,col,pos,slope,wet]=kind==='court'?
      ['#include <opaque_fragment>','outgoingLight','wp45','slope45','(.59+.41*pooled45)']:
      kind==='river'?['#include <colorspace_fragment>','gl_FragColor.rgb','point','vec2(flow-.5,rip-.5)*.077','.91']:
      ['#include <opaque_fragment>','outgoingLight','land','surfaceSlope','wet*(.54+.46*gap)']
    const reflection=rich?`${col}=mirror46(${col},${pos},${slope},${wet});`:''
    shader.fragmentShader=surfaceShader+(rich?wetShader:'')+fs.replace(anchor,
      `\n${reflection}\n${col}*=grounded46(${pos}.xz);\n${anchor}`)
  }
  mat.needsUpdate=true
}

// The high preset refreshes at up to 30 Hz. Reproject the old capture at the
// current ground point between captures so a panning camera never drags the
// water image across the stones. No reflection texture or pass in low mode.
export function prepareReflections(renderer,game,rich){
  const root=game?.world?.root
  const floor=root?.getObjectByName('pilgrimage-floor')||root?.getObjectByName('烬潮原 • 古道')
  if(!floor)return ()=>{}
  const water=root.getObjectByName('折潮河')
  const terrain=game.world.ground||flat
  const vec=()=>({value:new T.v()})
  const u={heelL46:vec(),heelR46:vec(),step46:vec(),lord46:vec(),shoeL46:vec(),shoeR46:vec(),
    ground46:vec(),bossGround46:vec(),
    projected46:{value:new T.f()},texel46:{value:new T.p()}}
  const target=rich?new T.W(1,1):null
  if(target)u.echo46={value:target.texture}
  bindSurface(floor.material,water?'field':'court',u,rich)
  if(water)bindSurface(water.material,'river',u,rich)
  const stage=new T.a4(),clear=new T.C()
  // All joint transforms belong to the source graph, never mutate this
  // hierarchy or recalculate the shared bind matrices in the mirror pass.
  stage.matrixWorldAutoUpdate=false
  let player,lord,last=-1,oldBoss
  function swap(previous,next){
    if(previous)for(const mesh of previous.meshes){
      stage.remove(mesh);mesh.geometry.dispose();mesh.material.dispose()
    }
    if(next)for(const mesh of next.meshes)stage.add(mesh)
    return next
  }
  floor.material.addEventListener('dispose',()=>{
    player=swap(player,null)
    lord=swap(lord,null)
    target?.dispose()
  })
  return (view,w,h)=>{
    const unit=game.hero
    if(!unit?.actor)return
    const actor=unit.actor,rig=actor.outer
    rig.updateMatrixWorld(true)
    const x=rig.position.x,z=rig.position.z
    const l=soleContact(u.heelL46.value,actor.motion?.soles[0],terrain)
    const r=soleContact(u.heelR46.value,actor.motion?.soles[1],terrain)
    if(unit.down||!rig.visible){l.z=0;r.z=0}
    u.step46.value.set(x,z,Math.sin(unit.yaw),Math.cos(unit.yaw))
    if(game.contact)game.contact.visible=false
    let boss=null,limit=19**2
    for(const e of game.enemies){
      if(e.kind!=='boss'||e.hp<=0||!e.model?.group?.visible)continue
      const d=(x-e.x)**2+(z-e.z)**2
      if(d<limit){boss=e;limit=d}
    }
    if(oldBoss!==boss){
      if(oldBoss?.model?.shadow)oldBoss.model.shadow.visible=true
      oldBoss=boss
    }
    const fade=boss?1-smooth(14,19,Math.sqrt(limit)):0
    u.lord46.value.set(boss?.x||0,boss?.z||0,fade,boss?.yaw||0)
    if(boss){
      boss.model.group.updateMatrixWorld(true)
      sabaton(u.shoeL46.value,boss.model.kneeL,terrain)
      sabaton(u.shoeR46.value,boss.model.kneeR,terrain)
    }
    if(boss?.model.shadow)boss.model.shadow.visible=fade<.5
    if(!target)return
    const now=performance.now()
    const changed=player?.rig!==rig||lord?.rig!==boss?.model.group
    if(!changed&&now-last<32)return
    last=now
    if(player?.rig!==rig)player=swap(player,mirrorActor(actor,u.ground46,true))
    for(const mesh of player.meshes)mesh.visible=rig.visible
    if(lord?.rig!==boss?.model.group)lord=swap(lord,boss?mirrorActor(boss.model.group,u.bossGround46,false):null)
    const plane=mirrorPlane(u.ground46.value,x,z,terrain)
    if(lord){
      mirrorPlane(u.bossGround46.value,boss.x,boss.z,terrain)
      lord.power.value=fade
    }else u.bossGround46.value.copy(plane)
    const scale=Math.min(.5,680/w,430/h)
    target.setSize(Math.max(1,Math.floor(w*scale)),Math.max(1,Math.floor(h*scale)))
    u.texel46.value.set(1/target.width,1/target.height)
    view.updateMatrixWorld()
    u.projected46.value.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse)
    const old=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
    renderer.getClearColor(clear)
    try{
      renderer.setClearColor(0,0)
      renderer.setRenderTarget(target)
      renderer.render(stage,view)
    }finally{
      renderer.setRenderTarget(old)
      renderer.setClearColor(clear,alpha)
    }
  }
}
